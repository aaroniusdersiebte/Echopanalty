import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore, Session } from '../stores/gameStore'

export default function SessionSelector() {
  const { sessions, activeSession, setActiveSession, addSession, deleteSession, updateSession } = useGameStore()
  const [isOpen, setIsOpen] = useState(false)
  const [isEditing, setIsEditing] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<Partial<Session>>({})

  const openEditModal = (session: Session) => {
    setEditForm({ ...session })
    setIsEditing(session.id)
  }

  const saveEdit = () => {
    if (isEditing && editForm) {
      updateSession(isEditing, editForm)
      setIsEditing(null)
      setEditForm({})
    }
  }

  const createNewSession = () => {
    const newSession: Session = {
      id: Date.now().toString(),
      name: `Session ${sessions.length + 1}`,
      bannedWords: [],
      punishments: ['10 Liegestuetze', '20 Kniebeugen'],
      modules: { hearts: true, challengeWheel: true, comboShield: true },
      maxLives: 3,
      comboTimeSeconds: 120
    }
    addSession(newSession)
    openEditModal(newSession)
  }

  return (
    <div className="relative">
      {/* Trigger Button */}
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setIsOpen(!isOpen)}
        className="glass px-4 py-2 rounded-lg flex items-center gap-2 text-white/90 hover:bg-white/5 transition-colors"
      >
        <span className="text-sm font-medium">{activeSession?.name || 'Session'}</span>
        <svg className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </motion.button>

      {/* Dropdown */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="absolute top-full left-0 mt-2 w-64 glass rounded-xl overflow-hidden z-50"
          >
            <div className="p-2 space-y-1">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 cursor-pointer transition-colors ${
                    activeSession?.id === session.id ? 'bg-sf-blue/20 text-sf-blue' : 'hover:bg-white/5 text-white/80'
                  }`}
                >
                  <span
                    onClick={() => {
                      setActiveSession(session.id)
                      setIsOpen(false)
                    }}
                    className="flex-1 text-sm"
                  >
                    {session.name}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(session)}
                      className="p-1 hover:bg-white/10 rounded transition-colors"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                    {sessions.length > 1 && (
                      <button
                        onClick={() => deleteSession(session.id)}
                        className="p-1 hover:bg-fail-red/20 hover:text-fail-red rounded transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-white/5 p-2">
              <button
                onClick={createNewSession}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sf-blue hover:bg-sf-blue/10 transition-colors text-sm"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Neue Session
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Modal */}
      <AnimatePresence>
        {isEditing && (
          <SessionEditModal
            session={editForm}
            onChange={setEditForm}
            onSave={saveEdit}
            onClose={() => setIsEditing(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function SessionEditModal({
  session,
  onChange,
  onSave,
  onClose
}: {
  session: Partial<Session>
  onChange: (s: Partial<Session>) => void
  onSave: () => void
  onClose: () => void
}) {
  const [newWord, setNewWord] = useState('')
  const [newPunishment, setNewPunishment] = useState('')

  const addWord = () => {
    if (newWord.trim()) {
      onChange({ ...session, bannedWords: [...(session.bannedWords || []), newWord.trim()] })
      setNewWord('')
    }
  }

  const removeWord = (word: string) => {
    onChange({ ...session, bannedWords: session.bannedWords?.filter(w => w !== word) })
  }

  const addPunishment = () => {
    if (newPunishment.trim()) {
      onChange({ ...session, punishments: [...(session.punishments || []), newPunishment.trim()] })
      setNewPunishment('')
    }
  }

  const removePunishment = (p: string) => {
    onChange({ ...session, punishments: session.punishments?.filter(x => x !== p) })
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        onClick={e => e.stopPropagation()}
        className="glass rounded-2xl w-full max-w-lg max-h-[80vh] overflow-hidden flex flex-col"
      >
        <div className="px-6 py-4 border-b border-white/5">
          <h2 className="text-lg font-semibold text-white">Session bearbeiten</h2>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Name */}
          <div>
            <label className="block text-white/60 text-sm mb-2">Name</label>
            <input
              type="text"
              value={session.name || ''}
              onChange={e => onChange({ ...session, name: e.target.value })}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-sf-blue transition-colors"
            />
          </div>

          {/* Banned Words */}
          <div>
            <label className="block text-white/60 text-sm mb-2">Verbotene Woerter</label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={newWord}
                onChange={e => setNewWord(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addWord()}
                placeholder="Wort eingeben..."
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:border-sf-blue transition-colors"
              />
              <button onClick={addWord} className="px-4 py-2 bg-sf-blue/20 text-sf-blue rounded-lg hover:bg-sf-blue/30 transition-colors">
                +
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {session.bannedWords?.map(word => (
                <span key={word} className="inline-flex items-center gap-1 px-3 py-1 bg-fail-red/20 text-fail-red rounded-full text-sm">
                  {word}
                  <button onClick={() => removeWord(word)} className="hover:text-white">&times;</button>
                </span>
              ))}
            </div>
          </div>

          {/* Punishments */}
          <div>
            <label className="block text-white/60 text-sm mb-2">Bestrafungen</label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={newPunishment}
                onChange={e => setNewPunishment(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addPunishment()}
                placeholder="Bestrafung eingeben..."
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:border-sf-blue transition-colors"
              />
              <button onClick={addPunishment} className="px-4 py-2 bg-sf-blue/20 text-sf-blue rounded-lg hover:bg-sf-blue/30 transition-colors">
                +
              </button>
            </div>
            <div className="space-y-1">
              {session.punishments?.map(p => (
                <div key={p} className="flex items-center justify-between px-3 py-2 bg-white/5 rounded-lg text-sm text-white/80">
                  {p}
                  <button onClick={() => removePunishment(p)} className="text-white/40 hover:text-fail-red">&times;</button>
                </div>
              ))}
            </div>
          </div>

          {/* Modules */}
          <div>
            <label className="block text-white/60 text-sm mb-2">Module</label>
            <div className="space-y-2">
              {[
                { key: 'hearts', label: 'Herzen-Modus' },
                { key: 'challengeWheel', label: 'Challenge Wheel' },
                { key: 'comboShield', label: 'Combo-Schild' }
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={session.modules?.[key as keyof typeof session.modules] || false}
                    onChange={e => onChange({
                      ...session,
                      modules: { ...session.modules!, [key]: e.target.checked }
                    })}
                    className="w-4 h-4 rounded bg-white/10 border-white/20 text-sf-blue focus:ring-sf-blue"
                  />
                  <span className="text-white/80 text-sm">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Max Lives */}
          <div>
            <label className="block text-white/60 text-sm mb-2">Max. Leben: {session.maxLives}</label>
            <input
              type="range"
              min="1"
              max="10"
              value={session.maxLives || 3}
              onChange={e => onChange({ ...session, maxLives: parseInt(e.target.value) })}
              className="w-full accent-sf-blue"
            />
          </div>

          {/* Shield Regen Time */}
          {session.modules?.comboShield && (
            <div>
              <label className="block text-white/60 text-sm mb-2">Schild-Regeneration</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  value={Math.floor((session.comboTimeSeconds || 120) / 60)}
                  onChange={e => {
                    const mins = Math.max(0, parseInt(e.target.value) || 0)
                    const secs = (session.comboTimeSeconds || 120) % 60
                    onChange({ ...session, comboTimeSeconds: mins * 60 + secs })
                  }}
                  className="w-16 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-center focus:outline-none focus:border-cyan-400 transition-colors"
                />
                <span className="text-white/40">min</span>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={(session.comboTimeSeconds || 120) % 60}
                  onChange={e => {
                    const mins = Math.floor((session.comboTimeSeconds || 120) / 60)
                    const secs = Math.min(59, Math.max(0, parseInt(e.target.value) || 0))
                    onChange({ ...session, comboTimeSeconds: mins * 60 + secs })
                  }}
                  className="w-16 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-center focus:outline-none focus:border-cyan-400 transition-colors"
                />
                <span className="text-white/40">sek</span>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/5 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-white/60 hover:text-white transition-colors"
          >
            Abbrechen
          </button>
          <button
            onClick={onSave}
            className="px-6 py-2 bg-sf-blue text-white rounded-lg hover:bg-sf-blue/80 transition-colors"
          >
            Speichern
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
