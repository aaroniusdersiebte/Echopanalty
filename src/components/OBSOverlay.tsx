import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useMotionValue, animate } from 'framer-motion'
import { playSound } from '../utils/sounds'

// Types (duplicated to avoid importing from store)
interface Session {
  id: string
  name: string
  bannedWords: string[]
  punishments: string[]
  modules: {
    hearts: boolean
    challengeWheel: boolean
    comboShield: boolean
  }
  maxLives: number
}

interface TranscriptEntry {
  id: string
  text: string
  timestamp: number
  triggered?: string
}

interface WheelState {
  isSpinning: boolean
  targetPunishment: string | null
  targetIndex: number | null
}

interface GameState {
  lives: number
  fails: number
  shieldActive: boolean
  comboProgress: number
  wheelState: WheelState
  currentPunishment: string | null
  transcript: TranscriptEntry[]
  activeSession: Session | null
  _timestamp?: number
}

const HTTP_STATE_URL = 'http://localhost:8766/state'
const POLL_INTERVAL = 100 // 100ms
const TEXT_HIDE_DELAY = 5000
const PUNISHMENT_HIDE_DELAY = 8000

// Read state from Python HTTP server
async function fetchGameState(): Promise<GameState | null> {
  try {
    const response = await fetch(HTTP_STATE_URL)
    if (response.ok) {
      return await response.json()
    }
  } catch (e) {
    // Server might not be running yet, ignore
  }
  return null
}

export default function OBSOverlay() {
  // Local state that gets updated from HTTP polling
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [activeSession, setActiveSession] = useState<Session | null>(null)
  const lastTimestampRef = useRef<number>(0)
  const lastTranscriptIdRef = useRef<string | null>(null)

  // Visible transcript with auto-hide
  const [visibleTranscript, setVisibleTranscript] = useState<TranscriptEntry | null>(null)
  const transcriptTimerRef = useRef<number>()

  // Visible punishment with auto-hide
  const [visiblePunishment, setVisiblePunishment] = useState<string | null>(null)
  const punishmentTimerRef = useRef<number>()

  // Poll HTTP endpoint for state changes
  useEffect(() => {
    let isMounted = true

    const poll = async () => {
      const state = await fetchGameState()
      if (!isMounted) return

      if (state && state._timestamp !== lastTimestampRef.current) {
        lastTimestampRef.current = state._timestamp || 0
        setGameState(state)
        setActiveSession(state.activeSession)
      }
    }

    // Initial read
    poll()

    // Start polling
    const interval = setInterval(poll, POLL_INTERVAL)
    return () => {
      isMounted = false
      clearInterval(interval)
    }
  }, [])

  // Handle transcript changes - show with auto-hide
  useEffect(() => {
    if (gameState?.transcript?.length) {
      const lastEntry = gameState.transcript[gameState.transcript.length - 1]
      // Nur anzeigen wenn es wirklich ein neues Transcript ist (nicht nur State-Update)
      if (lastEntry && lastEntry.id !== lastTranscriptIdRef.current) {
        lastTranscriptIdRef.current = lastEntry.id
        setVisibleTranscript(lastEntry)

        // Clear existing timer
        if (transcriptTimerRef.current) {
          clearTimeout(transcriptTimerRef.current)
        }

        // Set auto-hide timer
        transcriptTimerRef.current = window.setTimeout(() => {
          setVisibleTranscript(null)
        }, TEXT_HIDE_DELAY)
      }
    }
  }, [gameState?.transcript])

  // Handle punishment changes - show with auto-hide
  useEffect(() => {
    const punishment = gameState?.currentPunishment
    const isSpinning = gameState?.wheelState?.isSpinning

    if (punishment && !isSpinning) {
      setVisiblePunishment(punishment)

      // Clear existing timer
      if (punishmentTimerRef.current) {
        clearTimeout(punishmentTimerRef.current)
      }

      // Set auto-hide timer
      punishmentTimerRef.current = window.setTimeout(() => {
        setVisiblePunishment(null)
      }, PUNISHMENT_HIDE_DELAY)
    }
  }, [gameState?.currentPunishment, gameState?.wheelState?.isSpinning])

  // Cleanup timers
  useEffect(() => {
    return () => {
      if (transcriptTimerRef.current) clearTimeout(transcriptTimerRef.current)
      if (punishmentTimerRef.current) clearTimeout(punishmentTimerRef.current)
    }
  }, [])

  const modules = activeSession?.modules
  const bannedWords = activeSession?.bannedWords || []
  const maxLives = activeSession?.maxLives || 3
  const lives = gameState?.lives ?? maxLives
  const fails = gameState?.fails ?? 0
  const shieldActive = gameState?.shieldActive ?? false
  const comboProgress = gameState?.comboProgress ?? 0
  const wheelState = gameState?.wheelState
  const showWheel = wheelState?.isSpinning || visiblePunishment

  return (
    <div className="h-screen w-screen flex flex-col justify-end items-center p-8">
      {/* Challenge Wheel */}
      <AnimatePresence>
        {showWheel && modules?.challengeWheel && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-none"
          >
            <OverlayWheel
              wheelState={wheelState}
              punishments={activeSession?.punishments || []}
              visiblePunishment={visiblePunishment}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Transcript */}
      <div className="mb-6 max-w-2xl w-full">
        <AnimatePresence mode="wait">
          {visibleTranscript && (
            <motion.div
              key={visibleTranscript.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="text-center"
            >
              <p className={`text-2xl font-medium drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] ${
                visibleTranscript.triggered ? 'text-fail-red' : 'text-white'
              }`}>
                {visibleTranscript.triggered ? (
                  <HighlightWord text={visibleTranscript.text} word={visibleTranscript.triggered} />
                ) : (
                  visibleTranscript.text
                )}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Bar */}
      <div className="flex items-center gap-6">
        {modules?.hearts ? (
          <OverlayHearts
            current={lives}
            max={maxLives}
            shieldActive={shieldActive}
            comboProgress={comboProgress}
            comboShieldEnabled={modules?.comboShield ?? false}
          />
        ) : (
          <OverlayCounter fails={fails} />
        )}

        {bannedWords.length > 0 && (
          <div className="flex gap-2 ml-2">
            {bannedWords.slice(0, 5).map(word => (
              <span
                key={word}
                className="px-3 py-1.5 bg-fail-red/90 text-white text-sm font-bold rounded-full shadow-lg"
              >
                {word}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function HighlightWord({ text, word }: { text: string; word: string }) {
  const regex = new RegExp(`(${word})`, 'gi')
  const parts = text.split(regex)

  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === word.toLowerCase() ? (
          <span key={i} className="text-fail-red font-bold underline decoration-2">{part}</span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  )
}

interface OverlayHeartsProps {
  current: number
  max: number
  shieldActive: boolean
  comboProgress: number
  comboShieldEnabled: boolean
}

function OverlayHearts({ current, max, shieldActive, comboProgress, comboShieldEnabled }: OverlayHeartsProps) {
  const endangeredIndex = current - 1

  return (
    <div className="flex gap-3">
      {Array.from({ length: max }).map((_, i) => {
        const isActive = i < current
        const isEndangered = i === endangeredIndex && isActive && comboShieldEnabled

        return (
          <motion.div
            key={i}
            animate={{ scale: isActive ? 1 : 0.7, opacity: isActive ? 1 : 0.3 }}
            transition={{ type: 'spring', stiffness: 300 }}
            className="relative"
          >
            {/* Shield Ring um gefährdetes Herz */}
            {isEndangered && (
              <OverlayShieldRing progress={comboProgress} active={shieldActive} />
            )}

            <svg
              viewBox="0 0 24 24"
              className={`w-12 h-12 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] ${
                isActive ? 'fill-fail-red' : 'fill-white/30'
              }`}
            >
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </motion.div>
        )
      })}
    </div>
  )
}

function OverlayShieldRing({ progress, active }: { progress: number; active: boolean }) {
  const radius = 28
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (progress / 100) * circumference
  const showRing = !active && progress > 0

  return (
    <>
      {/* Blauer Lade-Ring */}
      <AnimatePresence>
        {showRing && (
          <motion.svg
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.2 }}
            transition={{ duration: 0.3 }}
            className="absolute -inset-2 w-16 h-16 -rotate-90"
            style={{ left: '-8px', top: '-8px' }}
          >
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="rgba(10, 132, 255, 0.2)"
              strokeWidth="3"
            />
            <motion.circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="#0a84ff"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={circumference}
              animate={{ strokeDashoffset }}
              transition={{ type: 'spring', stiffness: 100, damping: 20 }}
            />
          </motion.svg>
        )}
      </AnimatePresence>

      {/* Shield Bubble wenn aktiv */}
      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{
              scale: [1, 1.08, 1],
              opacity: 1
            }}
            exit={{ scale: 1.3, opacity: 0 }}
            transition={{
              scale: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' },
              opacity: { duration: 0.3 },
              exit: { duration: 0.4 }
            }}
            className="absolute -inset-3 rounded-full border-3 border-cyan-400 bg-cyan-400/25"
            style={{
              boxShadow: '0 0 20px rgba(6, 182, 212, 0.7), inset 0 0 12px rgba(6, 182, 212, 0.4)'
            }}
          />
        )}
      </AnimatePresence>
    </>
  )
}

function OverlayCounter({ fails }: { fails: number }) {
  return (
    <div className="px-6 py-3 bg-black/60 backdrop-blur-sm rounded-full shadow-lg">
      <span className="text-white/70 text-xl">Fails: </span>
      <span className="text-fail-red text-3xl font-bold">{String(fails).padStart(2, '0')}</span>
    </div>
  )
}

interface OverlayWheelProps {
  wheelState: WheelState | undefined
  punishments: string[]
  visiblePunishment: string | null
}

function OverlayWheel({ wheelState, punishments, visiblePunishment }: OverlayWheelProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const [displayedItemIndex, setDisplayedItemIndex] = useState<number | null>(null)
  const hasAnimatedRef = useRef<number | null>(null)
  const [localPunishment, setLocalPunishment] = useState<string | null>(null)

  const ITEM_WIDTH = 220
  const GAP = 12
  const ITEM_TOTAL_WIDTH = ITEM_WIDTH + GAP
  const ITEMS_COUNT = punishments.length
  const REPEAT_COUNT = 30

  const repeatedPunishments = Array.from({ length: REPEAT_COUNT }, () => punishments).flat()

  // Handle wheel animation
  useEffect(() => {
    if (!wheelState?.isSpinning || ITEMS_COUNT === 0 || wheelState.targetIndex === null) return

    // Prevent re-animating same target
    if (hasAnimatedRef.current === wheelState.targetIndex) return
    hasAnimatedRef.current = wheelState.targetIndex

    const middleRepeat = Math.floor(REPEAT_COUNT / 2)
    const targetItemIndex = middleRepeat * ITEMS_COUNT + wheelState.targetIndex

    const containerWidth = containerRef.current?.offsetWidth || 800
    const centerOffset = containerWidth / 2 - ITEM_WIDTH / 2
    const targetPosition = -(targetItemIndex * ITEM_TOTAL_WIDTH - centerOffset)

    playSound('wheel-spin')

    animate(x, targetPosition, {
      type: 'spring',
      stiffness: 18,
      damping: 15,
      mass: 1.2,
      velocity: -3000,
      restDelta: 0.5,
      restSpeed: 0.5,
      onComplete: () => {
        setDisplayedItemIndex(targetItemIndex)
        playSound('wheel-stop')
        if (wheelState.targetPunishment) {
          setLocalPunishment(wheelState.targetPunishment)
        }
      }
    })
  }, [wheelState?.isSpinning, wheelState?.targetIndex, ITEMS_COUNT])

  // Reset when wheel clears
  useEffect(() => {
    if (!wheelState?.isSpinning && !visiblePunishment) {
      x.set(0)
      setDisplayedItemIndex(null)
      setLocalPunishment(null)
      hasAnimatedRef.current = null
    }
  }, [wheelState?.isSpinning, visiblePunishment])

  // Use visiblePunishment or localPunishment
  const shownPunishment = visiblePunishment || localPunishment

  if (ITEMS_COUNT === 0) return null

  return (
    <div className="w-full max-w-4xl bg-black/80 backdrop-blur-md rounded-2xl p-6 overflow-hidden shadow-2xl">
      <div className="relative">
        {/* Center marker */}
        <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-fail-red z-10 transform -translate-x-1/2">
          <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[14px] border-transparent border-t-fail-red" />
        </div>

        <div ref={containerRef} className="overflow-hidden py-4">
          <motion.div style={{ x }} className="flex gap-3">
            {repeatedPunishments.map((punishment, i) => {
              const isSelected = displayedItemIndex === i && !wheelState?.isSpinning

              return (
                <div
                  key={i}
                  className={`flex-shrink-0 w-[220px] px-4 py-8 rounded-xl text-center border-2 transition-all duration-300 ${
                    isSelected
                      ? 'bg-fail-red/30 border-fail-red scale-105'
                      : 'bg-white/10 border-white/20'
                  }`}
                >
                  <span className={`text-lg font-semibold ${isSelected ? 'text-fail-red' : 'text-white/90'}`}>
                    {punishment}
                  </span>
                </div>
              )
            })}
          </motion.div>
        </div>

        {/* Gradient fades */}
        <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-black/80 to-transparent pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-black/80 to-transparent pointer-events-none" />
      </div>

      {/* Result - feste Höhe um Springen zu vermeiden */}
      <div className="mt-6 text-center h-20">
        <AnimatePresence>
          {shownPunishment && !wheelState?.isSpinning && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <span className="text-white/50 text-sm uppercase tracking-widest">Bestrafung</span>
              <p className="text-fail-red text-3xl font-bold mt-2">{shownPunishment}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
