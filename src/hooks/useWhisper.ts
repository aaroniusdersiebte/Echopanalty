import { useEffect, useRef, useCallback } from 'react'
import { useGameStore } from '../stores/gameStore'
import { playSound } from '../utils/sounds'

const WEBSOCKET_URL = 'ws://localhost:8765'

export function useWhisper(enabled: boolean = true) {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimeoutRef = useRef<number>()
  const lastTextRef = useRef<{ text: string; time: number } | null>(null)

  const {
    activeSession,
    addTranscript,
    triggerFail,
    incrementCombo
  } = useGameStore()

  // Send game state to Python server
  const sendGameState = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const state = useGameStore.getState()
      wsRef.current.send(JSON.stringify({
        type: 'game_state',
        state: {
          lives: state.lives,
          fails: state.fails,
          shieldActive: state.shieldActive,
          comboProgress: state.comboProgress,
          wheelState: state.wheelState,
          currentPunishment: state.currentPunishment,
          transcript: state.transcript.slice(-10), // Only last 10 entries
          activeSession: state.activeSession
        }
      }))
    }
  }, [])

  const checkForTriggers = useCallback((text: string): string | null => {
    if (!activeSession?.bannedWords.length) return null

    const lowerText = text.toLowerCase()
    for (const word of activeSession.bannedWords) {
      if (lowerText.includes(word.toLowerCase())) {
        return word
      }
    }
    return null
  }, [activeSession?.bannedWords])

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    console.log('Connecting to Whisper server...')
    wsRef.current = new WebSocket(WEBSOCKET_URL)

    wsRef.current.onopen = () => {
      console.log('Connected to Whisper server')
      // Send initial state
      sendGameState()
    }

    wsRef.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)

        if (data.type === 'transcript') {
          // Check if paused
          const isPaused = useGameStore.getState().isPaused
          if (isPaused) return

          const { text, is_final } = data

          if (is_final && text.trim()) {
            // Dedup: same text within 1s ignorieren (Schutz vor Doppelverbindungen)
            const now = Date.now()
            if (
              lastTextRef.current &&
              lastTextRef.current.text === text &&
              now - lastTextRef.current.time < 1000
            ) return
            lastTextRef.current = { text, time: now }

            const triggered = checkForTriggers(text)

            if (triggered) {
              addTranscript(text, triggered)
              triggerFail(triggered)
              playSound('fail')
            } else {
              addTranscript(text)
              incrementCombo()
            }
          }
        }
      } catch (e) {
        console.error('Failed to parse WebSocket message:', e)
      }
    }

    wsRef.current.onclose = () => {
      console.log('Disconnected from Whisper server')
      // Reconnect after delay
      reconnectTimeoutRef.current = window.setTimeout(connect, 3000)
    }

    wsRef.current.onerror = (error) => {
      console.error('WebSocket error:', error)
    }
  }, [checkForTriggers, addTranscript, triggerFail, incrementCombo, sendGameState])

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
    }
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
  }, [])

  // Connect on mount
  useEffect(() => {
    if (enabled) {
      connect()
      return () => disconnect()
    }
  }, [enabled, connect, disconnect])

  // Subscribe to store changes and send to Python server
  useEffect(() => {
    if (!enabled) return

    const unsubscribe = useGameStore.subscribe(() => {
      sendGameState()
    })

    return () => unsubscribe()
  }, [enabled, sendGameState])

  return { connect, disconnect, enabled }
}
