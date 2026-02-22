import { motion } from 'framer-motion'
import { useGameStore } from '../stores/gameStore'

export default function ComboShield() {
  const { comboProgress, shieldActive } = useGameStore()

  const circumference = 2 * Math.PI * 18
  const strokeDashoffset = circumference - (comboProgress / 100) * circumference

  return (
    <div className="relative w-12 h-12">
      {/* Background circle */}
      <svg className="w-full h-full -rotate-90">
        <circle
          cx="24"
          cy="24"
          r="18"
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="3"
        />
        {/* Progress arc */}
        <motion.circle
          cx="24"
          cy="24"
          r="18"
          fill="none"
          stroke={shieldActive ? '#30d158' : '#0a84ff'}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
        />
      </svg>

      {/* Shield icon */}
      <motion.div
        className="absolute inset-0 flex items-center justify-center"
        animate={{
          scale: shieldActive ? [1, 1.15, 1] : 1,
          filter: shieldActive ? 'drop-shadow(0 0 8px rgba(48, 209, 88, 0.6))' : 'none'
        }}
        transition={{
          scale: { duration: 0.8, repeat: shieldActive ? Infinity : 0, ease: 'easeInOut' }
        }}
      >
        <svg
          viewBox="0 0 24 24"
          className={`w-5 h-5 transition-colors duration-300 ${
            shieldActive ? 'fill-success-green' : 'fill-white/40'
          }`}
        >
          <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z" />
        </svg>
      </motion.div>

      {/* Shield active glow */}
      {shieldActive && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: [0.4, 0.2, 0.4], scale: 1 }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute inset-0 rounded-full bg-success-green/20 blur-lg -z-10"
        />
      )}
    </div>
  )
}
