## Stack
- **Frontend:** Electron + React + Tailwind + Framer Motion + Zustand
- **Backend:** Python Whisper Server (WebSocket)
- **Kommunikation:** WebSocket auf `ws://localhost:8765`

## Kern-Dateien Map
| Datei | Funktion |
|-------|----------|
| `src/stores/gameStore.ts` | Zentrale Game-Logik, Session-Management |
| `src/hooks/useWhisper.ts` | WebSocket-Verbindung zum Python-Server |
| `src/components/ChallengeWheel.tsx` | CS:GO-Style Wheel Animation |
| `src/components/OBSOverlay.tsx` | Transparentes OBS Overlay |
| `src/utils/sounds.ts` | Web Audio API Sound-Generierung |
| `python/whisper_server.py` | Echtzeit Speech-to-Text |
| `electron/main.ts` | Electron Main Process |

## Sessions
- Gespeichert in `localStorage` als JSON
- Key: `echopanalty-sessions`
- Aktive Session: `echopanalty-active-session`

## Module (pro Session konfigurierbar)
1. **Hearts** - Leben-System mit visuellen Herzen
2. **Challenge Wheel** - Bestrafungs-Rad bei Fail
3. **Combo Shield** - Schutz nach X Minuten ohne Fail

## URLs
- `http://localhost:5173` - Control Panel
- `http://localhost:5173?overlay=true` - OBS Overlay (transparenter BG)
