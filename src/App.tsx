import { useEffect } from 'react'
import TitleBar from './components/TitleBar'
import HeartsDisplay from './components/HeartsDisplay'
import FailCounter from './components/FailCounter'
import SessionSelector from './components/SessionSelector'
import OBSOverlay from './components/OBSOverlay'
import { useGameStore } from './stores/gameStore'
import { useWhisper } from './hooks/useWhisper'

function App() {
  const { activeSession, shieldActive, incrementCombo, isPaused, sessionStartTime, startSession, pauseSession, resumeSession, wheelState, stopWheel } = useGameStore()
  const modules = activeSession?.modules
  const bannedWords = activeSession?.bannedWords || []

  // Check if overlay mode via URL parameter
  const isOverlay = new URLSearchParams(window.location.search).get('overlay') === 'true'

  // Auto-stop wheel after animation duration (5s = 4.5s tween + buffer)
  useEffect(() => {
    if (!wheelState.isSpinning || !wheelState.targetPunishment) return
    const timer = setTimeout(() => {
      stopWheel(wheelState.targetPunishment!)
    }, 5000)
    return () => clearTimeout(timer)
  }, [wheelState.isSpinning])

  // Combo Shield Timer - zeitbasiert
  useEffect(() => {
    if (isOverlay || !modules?.comboShield || shieldActive) return

    const comboTimeSeconds = activeSession?.comboTimeSeconds || 120
    const incrementPerSecond = 100 / comboTimeSeconds

    const timer = setInterval(() => {
      incrementCombo(incrementPerSecond)
    }, 1000)

    return () => clearInterval(timer)
  }, [isOverlay, modules?.comboShield, shieldActive, activeSession?.comboTimeSeconds, incrementCombo])

  // Connect to Whisper server (only in Control Panel mode, not Overlay)
  useWhisper(!isOverlay)

  // OBS Overlay Mode
  if (isOverlay) {
    return <OBSOverlay />
  }

  // Normal Control Panel Mode
  return (
    <div className="h-screen flex flex-col bg-[#1c1c1e] rounded-xl overflow-hidden">
      <TitleBar />

      <main className="flex-1 flex flex-col p-4 gap-4 overflow-hidden">
        {/* Status Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <SessionSelector />

            {/* Session Control */}
            {sessionStartTime === null && isPaused ? (
              <button
                onClick={startSession}
                className="px-3 py-1.5 text-sm font-medium rounded-lg transition-all flex items-center gap-2 bg-blue-500/20 text-blue-400 border border-blue-500/30 hover:bg-blue-500/30"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                </svg>
                Start
              </button>
            ) : isPaused ? (
              <button
                onClick={resumeSession}
                className="px-3 py-1.5 text-sm font-medium rounded-lg transition-all flex items-center gap-2 bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                </svg>
                Weiter
              </button>
            ) : (
              <button
                onClick={pauseSession}
                className="px-3 py-1.5 text-sm font-medium rounded-lg transition-all flex items-center gap-2 bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                Stop
              </button>
            )}
          </div>

          <div className="flex items-center gap-4">
            {bannedWords.length > 0 && (
              <div className="flex gap-1.5">
                {bannedWords.map(word => (
                  <span
                    key={word}
                    className="px-2 py-0.5 bg-fail-red/20 text-fail-red text-xs font-medium rounded-full border border-fail-red/30"
                  >
                    {word}
                  </span>
                ))}
              </div>
            )}
            {modules?.hearts ? <HeartsDisplay /> : <FailCounter />}
          </div>
        </div>

        {/* Dashboard Content */}
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <p className="text-white/30 text-sm">Bereit — Wheel und Transcript laufen im OBS-Overlay</p>
        </div>
      </main>
    </div>
  )
}

export default App
