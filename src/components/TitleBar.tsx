import { motion } from 'framer-motion'

declare global {
  interface Window {
    electronAPI?: {
      minimize: () => void
      maximize: () => void
      close: () => void
    }
  }
}

export default function TitleBar() {
  const isElectron = typeof window !== 'undefined' && window.electronAPI

  return (
    <div className="titlebar-drag h-10 flex items-center justify-between px-4 glass-light rounded-t-xl">
      <div className="flex items-center gap-2">
        <span className="text-white/90 text-sm font-medium tracking-wide">EchoPenalty</span>
      </div>

      {isElectron && (
        <div className="titlebar-no-drag flex items-center gap-1">
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => window.electronAPI?.minimize()}
            className="w-3 h-3 rounded-full bg-warning-yellow hover:brightness-110 transition-all"
          />
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => window.electronAPI?.maximize()}
            className="w-3 h-3 rounded-full bg-success-green hover:brightness-110 transition-all"
          />
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => window.electronAPI?.close()}
            className="w-3 h-3 rounded-full bg-fail-red hover:brightness-110 transition-all"
          />
        </div>
      )}
    </div>
  )
}
