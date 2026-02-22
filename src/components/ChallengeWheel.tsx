import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, animate } from 'framer-motion'
import { useGameStore } from '../stores/gameStore'
import { playSound } from '../utils/sounds'

export default function ChallengeWheel() {
  const { wheelState, activeSession, stopWheel, currentPunishment } = useGameStore()
  const punishments = activeSession?.punishments || []
  const containerRef = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const [displayedItemIndex, setDisplayedItemIndex] = useState<number | null>(null)
  const hasAnimatedRef = useRef<string | null>(null)

  const ITEM_WIDTH = 200
  const GAP = 8
  const ITEM_TOTAL_WIDTH = ITEM_WIDTH + GAP
  const ITEMS_COUNT = punishments.length
  const REPEAT_COUNT = 20

  const repeatedPunishments = Array.from({ length: REPEAT_COUNT }, () => punishments).flat()

  useEffect(() => {
    if (!wheelState.isSpinning || ITEMS_COUNT === 0 || wheelState.targetIndex === null) return

    // Prevent re-animating the same spin
    const spinId = `${wheelState.targetIndex}-${Date.now()}`
    if (hasAnimatedRef.current === spinId) return
    hasAnimatedRef.current = spinId

    const middleRepeat = Math.floor(REPEAT_COUNT / 2)
    const targetItemIndex = middleRepeat * ITEMS_COUNT + wheelState.targetIndex

    const containerWidth = containerRef.current?.offsetWidth || 600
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
          stopWheel(wheelState.targetPunishment)
        }
      }
    })
  }, [wheelState.isSpinning, wheelState.targetIndex])

  // Reset when wheel state clears
  useEffect(() => {
    if (!wheelState.isSpinning && !currentPunishment) {
      x.set(0)
      setDisplayedItemIndex(null)
      hasAnimatedRef.current = null
    }
  }, [wheelState.isSpinning, currentPunishment])

  if (ITEMS_COUNT === 0) {
    return (
      <div className="glass rounded-xl p-4 text-center text-white/40">
        Keine Bestrafungen konfiguriert
      </div>
    )
  }

  return (
    <div className="glass rounded-xl p-4 overflow-hidden">
      <div className="relative">
        <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-fail-red z-10 transform -translate-x-1/2">
          <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-[8px] border-r-[8px] border-t-[10px] border-transparent border-t-fail-red" />
        </div>

        <div ref={containerRef} className="overflow-hidden py-2">
          <motion.div style={{ x }} className="flex gap-2">
            {repeatedPunishments.map((punishment, i) => {
              const isSelected = displayedItemIndex === i && !wheelState.isSpinning

              return (
                <motion.div
                  key={i}
                  animate={{
                    scale: isSelected ? 1.05 : 1,
                    borderColor: isSelected ? 'rgba(255, 69, 58, 0.8)' : 'rgba(255, 255, 255, 0.1)'
                  }}
                  className="flex-shrink-0 w-[200px] glass-light rounded-lg px-4 py-6 text-center border-2 transition-colors"
                >
                  <span className={`text-sm font-medium ${isSelected ? 'text-fail-red' : 'text-white/80'}`}>
                    {punishment}
                  </span>
                </motion.div>
              )
            })}
          </motion.div>
        </div>

        <div className="absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-apple-dark/90 to-transparent pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-apple-dark/90 to-transparent pointer-events-none" />
      </div>

      {/* Feste Höhe für Result um Springen zu vermeiden */}
      <div className="mt-4 text-center h-14">
        {currentPunishment && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <span className="text-white/50 text-xs uppercase tracking-wider">Bestrafung</span>
            <p className="text-fail-red text-xl font-semibold mt-1">{currentPunishment}</p>
          </motion.div>
        )}
      </div>
    </div>
  )
}
