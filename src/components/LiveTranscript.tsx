import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore } from '../stores/gameStore'

export default function LiveTranscript() {
  const { transcript } = useGameStore()
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [transcript])

  return (
    <div className="glass rounded-xl h-full flex flex-col overflow-hidden">
      <div className="px-4 py-2 border-b border-white/5">
        <span className="text-white/40 text-xs uppercase tracking-wider">Live Transcript</span>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-2"
      >
        <AnimatePresence initial={false}>
          {transcript.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-white/30 text-sm text-center py-8"
            >
              Warte auf Spracheingabe...
            </motion.div>
          ) : (
            transcript.map((entry) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="flex items-start gap-2"
              >
                <span className="text-white/20 text-xs tabular-nums shrink-0 pt-0.5">
                  {formatTime(entry.timestamp)}
                </span>
                <p className="text-white/80 text-sm leading-relaxed">
                  {entry.triggered ? (
                    <HighlightedText text={entry.text} trigger={entry.triggered} />
                  ) : (
                    entry.text
                  )}
                </p>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function HighlightedText({ text, trigger }: { text: string; trigger: string }) {
  const regex = new RegExp(`(${escapeRegex(trigger)})`, 'gi')
  const parts = text.split(regex)

  return (
    <>
      {parts.map((part, i) => {
        const isMatch = part.toLowerCase() === trigger.toLowerCase()
        return isMatch ? (
          <motion.span
            key={i}
            initial={{ backgroundColor: 'rgba(255, 69, 58, 0)' }}
            animate={{ backgroundColor: ['rgba(255, 69, 58, 0.4)', 'rgba(255, 69, 58, 0.2)'] }}
            transition={{ duration: 0.5, repeat: 2 }}
            className="text-fail-red font-semibold px-1 rounded"
          >
            {part}
          </motion.span>
        ) : (
          <span key={i}>{part}</span>
        )
      })}
    </>
  )
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  return date.toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

function escapeRegex(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
