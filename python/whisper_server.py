#!/usr/bin/env python3
"""
EchoPenalty Whisper Server
Real-time speech-to-text using OpenAI Whisper (local)
Communicates with Electron app via WebSocket
Provides HTTP endpoint for OBS overlay state polling
"""

import asyncio
import json
import queue
import sys
import threading
from http.server import HTTPServer, BaseHTTPRequestHandler
from typing import Optional

import numpy as np
import sounddevice as sd
import websockets
from faster_whisper import WhisperModel

# Configuration
MODEL_SIZE = "small"  # small: ausreichend für Verbotswort-Erkennung auf Deutsch, deutlich weniger GPU als medium
SAMPLE_RATE = 16000
CHUNK_DURATION = 3  # seconds per chunk
LANGUAGE = "de"  # German
WEBSOCKET_PORT = 8765
HTTP_PORT = 8766  # For OBS overlay polling

# Global state
audio_queue: queue.Queue = queue.Queue()
model: Optional[WhisperModel] = None
connected_clients: set = set()
selected_device: Optional[int] = 2

# Game state (shared with OBS overlay via HTTP)
game_state = {
    "lives": 3,
    "fails": 0,
    "shieldActive": False,
    "comboProgress": 0,
    "wheelState": {
        "isSpinning": False,
        "targetPunishment": None,
        "targetIndex": None
    },
    "currentPunishment": None,
    "transcript": [],
    "activeSession": None,
    "_timestamp": 0
}
game_state_lock = threading.Lock()


def update_game_state(updates: dict):
    """Thread-safe update of game state"""
    global game_state
    with game_state_lock:
        game_state.update(updates)
        game_state["_timestamp"] = int(asyncio.get_event_loop().time() * 1000) if asyncio.get_event_loop().is_running() else 0


def get_game_state() -> dict:
    """Thread-safe read of game state"""
    with game_state_lock:
        return game_state.copy()


class StateHTTPHandler(BaseHTTPRequestHandler):
    """HTTP handler for serving game state to OBS overlay"""

    def log_message(self, format, *args):
        # Suppress HTTP logs
        pass

    def do_GET(self):
        if self.path == "/state":
            state = get_game_state()
            response = json.dumps(state)

            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(response.encode())
        else:
            self.send_response(404)
            self.end_headers()

    def do_OPTIONS(self):
        # CORS preflight
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.end_headers()


def run_http_server():
    """Run HTTP server in separate thread"""
    server = HTTPServer(("localhost", HTTP_PORT), StateHTTPHandler)
    print(f"HTTP State server running on http://localhost:{HTTP_PORT}/state", file=sys.stderr)
    server.serve_forever()


def list_audio_devices():
    """List all available audio input devices"""
    devices = sd.query_devices()
    input_devices = []
    for i, dev in enumerate(devices):
        if dev['max_input_channels'] > 0:
            input_devices.append({
                'id': i,
                'name': dev['name'],
                'channels': dev['max_input_channels'],
                'default': i == sd.default.device[0]
            })
    return input_devices


def print_devices():
    """Print available devices to console"""
    devices = list_audio_devices()
    print("\nVerfuegbare Mikrofone:", file=sys.stderr)
    for dev in devices:
        default_marker = " [DEFAULT]" if dev['default'] else ""
        print(f"  [{dev['id']}] {dev['name']}{default_marker}", file=sys.stderr)
    print("", file=sys.stderr)


def load_model():
    """Load Faster-Whisper model with CUDA if available"""
    global model
    print(f"Loading Faster-Whisper model '{MODEL_SIZE}'...", file=sys.stderr)

    import torch
    if torch.cuda.is_available():
        device = "cuda"
        compute_type = "int8_float16"  # quantisiert: ~40% schneller als float16
    else:
        device = "cpu"
        compute_type = "int8"

    print(f"Using device: {device}, compute_type: {compute_type}", file=sys.stderr)

    model = WhisperModel(MODEL_SIZE, device=device, compute_type=compute_type)
    print("Model loaded successfully!", file=sys.stderr)


def audio_callback(indata, frames, time, status):
    """Callback for sounddevice - adds audio chunks to queue"""
    if status:
        print(f"Audio status: {status}", file=sys.stderr)
    audio_queue.put(indata.copy())


def process_audio():
    """Process audio chunks and transcribe"""
    buffer = np.array([], dtype=np.float32)
    chunk_samples = int(SAMPLE_RATE * CHUNK_DURATION)

    while True:
        try:
            # Get audio from queue
            chunk = audio_queue.get(timeout=0.1)
            buffer = np.append(buffer, chunk.flatten())

            # Process when we have enough samples
            if len(buffer) >= chunk_samples:
                audio_chunk = buffer[:chunk_samples]
                buffer = buffer[chunk_samples:]

                # Skip silent chunks (energy check before hitting Whisper)
                rms = np.sqrt(np.mean(audio_chunk ** 2))
                if rms < 0.01:  # etwas aggressiver: mehr Stille-Chunks überspringen
                    continue

                # Transcribe with Faster-Whisper
                segments, info = model.transcribe(
                    audio_chunk,
                    language=LANGUAGE,
                    beam_size=1,  # greedy decoding: ~3x schneller, ausreichend für Worterkennung
                    vad_filter=True,
                    vad_parameters=dict(
                        min_silence_duration_ms=500,
                        threshold=0.5,
                        min_speech_duration_ms=250,
                    ),
                    no_speech_threshold=0.5,          # Halluzinations-Filter
                    condition_on_previous_text=False,  # Verhindert Halluzinations-Loops
                    compression_ratio_threshold=2.4,
                    log_prob_threshold=-1.0,
                )

                # Segments zusammenfügen, schlechte Segmente herausfiltern
                valid_texts = []
                for seg in segments:
                    if seg.no_speech_prob < 0.5 and seg.avg_logprob > -1.0:
                        valid_texts.append(seg.text)
                text = " ".join(valid_texts).strip()

                if text:
                    # Send to all connected clients
                    message = json.dumps({
                        "type": "transcript",
                        "text": text,
                        "is_final": True
                    })

                    asyncio.run(broadcast(message))

        except queue.Empty:
            continue
        except Exception as e:
            print(f"Processing error: {e}", file=sys.stderr)


async def broadcast(message: str):
    """Send message to all connected WebSocket clients"""
    if connected_clients:
        await asyncio.gather(
            *[client.send(message) for client in connected_clients],
            return_exceptions=True
        )


async def handle_client(websocket):
    """Handle WebSocket client connection"""
    global selected_device
    connected_clients.add(websocket)
    print(f"Client connected. Total clients: {len(connected_clients)}", file=sys.stderr)

    try:
        # Send welcome message with device list
        await websocket.send(json.dumps({
            "type": "status",
            "status": "connected",
            "model": MODEL_SIZE,
            "language": LANGUAGE,
            "devices": list_audio_devices(),
            "selectedDevice": selected_device
        }))

        # Keep connection alive
        async for message in websocket:
            try:
                data = json.loads(message)
                msg_type = data.get("type")

                if msg_type == "ping":
                    await websocket.send(json.dumps({"type": "pong"}))

                elif msg_type == "set_device":
                    device_id = data.get("deviceId")
                    selected_device = device_id
                    print(f"Mikrofon gewechselt zu Device {device_id}", file=sys.stderr)
                    await broadcast(json.dumps({
                        "type": "device_changed",
                        "deviceId": device_id
                    }))

                elif msg_type == "get_devices":
                    await websocket.send(json.dumps({
                        "type": "devices",
                        "devices": list_audio_devices(),
                        "selectedDevice": selected_device
                    }))

                elif msg_type == "game_state":
                    # Update game state from control panel
                    state_update = data.get("state", {})
                    update_game_state(state_update)

            except json.JSONDecodeError:
                pass

    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        connected_clients.discard(websocket)
        print(f"Client disconnected. Total clients: {len(connected_clients)}", file=sys.stderr)


async def start_server():
    """Start WebSocket server"""
    print(f"Starting WebSocket server on port {WEBSOCKET_PORT}...", file=sys.stderr)

    async with websockets.serve(handle_client, "localhost", WEBSOCKET_PORT):
        print(f"WebSocket server running on ws://localhost:{WEBSOCKET_PORT}", file=sys.stderr)
        await asyncio.Future()  # Run forever


def main():
    global selected_device

    # Load Whisper model
    load_model()

    # Show available devices
    print_devices()

    # Start HTTP server for OBS overlay (separate thread)
    http_thread = threading.Thread(target=run_http_server, daemon=True)
    http_thread.start()

    # Start audio processing thread
    process_thread = threading.Thread(target=process_audio, daemon=True)
    process_thread.start()

    # Start audio capture
    print("Starting audio capture...", file=sys.stderr)

    # Use selected device or default
    device_arg = selected_device if selected_device is not None else None

    with sd.InputStream(
        device=device_arg,
        samplerate=SAMPLE_RATE,
        channels=1,
        dtype=np.float32,
        callback=audio_callback,
        blocksize=int(SAMPLE_RATE * 0.1)  # 100ms blocks
    ):
        if device_arg is not None:
            print(f"Audio capture started on device {device_arg}. Listening...", file=sys.stderr)
        else:
            print("Audio capture started on default device. Listening...", file=sys.stderr)

        # Run WebSocket server
        asyncio.run(start_server())


if __name__ == "__main__":
    main()
