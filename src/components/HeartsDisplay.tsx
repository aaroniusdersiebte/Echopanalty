import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore } from '../stores/gameStore'

export default function HeartsDisplay() {
  const { lives, activeSession, shieldActive, comboProgress } = useGameStore()
  const maxLives = activeSession?.maxLives || 3
  const comboShieldEnabled = activeSession?.modules?.comboShield ?? false

  // Das gefährdete Herz ist das letzte aktive (Index = lives - 1)
  const endangeredIndex = lives - 1

  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: maxLives }).map((_, i) => {
        const isAlive = i < lives
        const isEndangered = i === endangeredIndex && isAlive && comboShieldEnabled

        return (
          <AnimatePresence key={i} mode="wait">
            {isAlive ? (
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{
                  scale: [1, 1.3, 0],
                  rotate: [0, 15, -15, 0],
                  filter: ['blur(0px)', 'blur(2px)', 'blur(4px)'],
                  opacity: [1, 0.8, 0]
                }}
                transition={{
                  type: 'spring',
                  stiffness: 300,
                  damping: 20,
                  exit: { duration: 0.5, ease: 'easeOut' }
                }}
                className="relative"
              >
                {/* Shield Ring um gefährdetes Herz */}
                {isEndangered && (
                  <ShieldRing progress={comboProgress} active={shieldActive} />
                )}

                <svg
                  viewBox="0 0 24 24"
                  className="w-7 h-7 fill-fail-red drop-shadow-[0_0_8px_rgba(255,69,58,0.5)]"
                >
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>

                {/* Pulse glow */}
                <motion.div
                  animate={{
                    scale: [1, 1.2, 1],
                    opacity: [0.3, 0.1, 0.3]
                  }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    ease: 'easeInOut'
                  }}
                  className="absolute inset-0 rounded-full bg-fail-red/30 blur-md -z-10"
                />
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-7 h-7 fill-white/20"
                >
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </motion.div>
            )}
          </AnimatePresence>
        )
      })}
    </div>
  )
}

function ShieldRing({ progress, active }: { progress: number; active: boolean }) {
  const radius = 16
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
            className="absolute -inset-1 w-9 h-9 -rotate-90"
            style={{ left: '-4px', top: '-4px' }}
          >
            <circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="rgba(10, 132, 255, 0.2)"
              strokeWidth="2"
            />
            <motion.circle
              cx="18"
              cy="18"
              r={radius}
              fill="none"
              stroke="#0a84ff"
              strokeWidth="2"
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
              scale: [1, 1.05, 1],
              opacity: 1
            }}
            exit={{ scale: 1.3, opacity: 0 }}
            transition={{
              scale: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' },
              opacity: { duration: 0.3 },
              exit: { duration: 0.4 }
            }}
            className="absolute -inset-1.5 rounded-full border-2 border-cyan-400 bg-cyan-400/20"
            style={{
              boxShadow: '0 0 12px rgba(6, 182, 212, 0.6), inset 0 0 8px rgba(6, 182, 212, 0.3)'
            }}
          />
        )}
      </AnimatePresence>
    </>
  )
}
