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
import whisper

# Configuration
MODEL_SIZE = "small"  # tiny, base, small, medium, large
SAMPLE_RATE = 16000
CHUNK_DURATION = 3  # seconds per chunk
LANGUAGE = "de"  # German
WEBSOCKET_PORT = 8765
HTTP_PORT = 8766  # For OBS overlay polling

# Global state
audio_queue: queue.Queue = queue.Queue()
model: Optional[whisper.Whisper] = None
connected_clients: set = set()
selected_device: Optional[int] = None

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
    """Load Whisper model with CUDA if available"""
    global model
    print(f"Loading Whisper model '{MODEL_SIZE}'...", file=sys.stderr)

    import torch
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Using device: {device}", file=sys.stderr)

    model = whisper.load_model(MODEL_SIZE, device=device)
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

                # Transcribe
                result = model.transcribe(
                    audio_chunk,
                    language=LANGUAGE,
                    fp16=True,  # Use half precision for speed
                    task="transcribe"
                )

                text = result["text"].strip()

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
