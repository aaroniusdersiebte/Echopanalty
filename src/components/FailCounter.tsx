import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore } from '../stores/gameStore'

export default function FailCounter() {
  const { fails } = useGameStore()

  return (
    <div className="glass px-4 py-2 rounded-full flex items-center gap-2">
      <span className="text-white/60 text-sm font-light">Fails:</span>
      <AnimatePresence mode="popLayout">
        <motion.span
          key={fails}
          initial={{ y: -20, opacity: 0, scale: 0.8 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 20, opacity: 0, scale: 0.8 }}
          transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          className="text-fail-red text-lg font-semibold tabular-nums min-w-[2ch] text-center"
        >
          {fails.toString().padStart(2, '0')}
        </motion.span>
      </AnimatePresence>
    </div>
  )
}
