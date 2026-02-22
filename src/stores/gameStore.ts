import { create } from 'zustand'

export interface Session {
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
  comboTimeSeconds: number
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
  // Sessions
  sessions: Session[]
  activeSession: Session | null

  // Runtime State (resets on app restart)
  lives: number
  fails: number
  comboProgress: number
  shieldActive: boolean
  wheelState: WheelState
  currentPunishment: string | null
  transcript: TranscriptEntry[]
  isPaused: boolean
  totalWordCount: number
  sessionStartTime: number | null
  sessionElapsed: number // Akkumulierte Zeit in ms (für Pause)

  // Actions - Sessions
  loadSessions: () => void
  saveSessions: () => void
  addSession: (session: Session) => void
  updateSession: (id: string, updates: Partial<Session>) => void
  deleteSession: (id: string) => void
  setActiveSession: (id: string | null) => void

  // Actions - Game
  triggerFail: (word: string) => void
  addTranscript: (text: string, triggered?: string) => void
  clearTranscript: () => void
  incrementCombo: (amount?: number) => void
  resetCombo: () => void
  consumeShield: () => void
  generateShield: () => void
  spinWheel: () => void
  stopWheel: (punishment: string) => void
  clearPunishment: () => void
  resetGame: () => void
  startSession: () => void
  pauseSession: () => void
  resumeSession: () => void

  // Sync
  _syncState: (state: Partial<SyncableState>) => void
}

// State that gets synced between tabs
interface SyncableState {
  lives: number
  fails: number
  comboProgress: number
  shieldActive: boolean
  wheelState: WheelState
  currentPunishment: string | null
  transcript: TranscriptEntry[]
  activeSession: Session | null
  isPaused: boolean
  totalWordCount: number
  sessionStartTime: number | null
  sessionElapsed: number
}

const DEFAULT_SESSION: Session = {
  id: 'default',
  name: 'Standard',
  bannedWords: [],
  punishments: ['10 Liegestuetze', '20 Kniebeugen', 'Wasserglas trinken', '30 Sekunden Plank'],
  modules: {
    hearts: true,
    challengeWheel: true,
    comboShield: true
  },
  maxLives: 3,
  comboTimeSeconds: 120
}

// BroadcastChannel for cross-tab sync (Chrome/Firefox)
let channel: BroadcastChannel | null = null
if (typeof window !== 'undefined') {
  try {
    channel = new BroadcastChannel('echopanalty-sync')
  } catch (e) {
    console.log('BroadcastChannel not supported')
  }
}

// Sync state to localStorage (for OBS Browser Source compatibility)
const GAME_STATE_KEY = 'echopanalty-game-state'

function syncToStorage(state: Partial<SyncableState>) {
  try {
    const current = localStorage.getItem(GAME_STATE_KEY)
    const parsed = current ? JSON.parse(current) : {}
    const merged = { ...parsed, ...state, _timestamp: Date.now() }
    localStorage.setItem(GAME_STATE_KEY, JSON.stringify(merged))
  } catch (e) {
    console.error('Failed to sync to storage:', e)
  }
}

// Broadcast state changes to other tabs + localStorage
function broadcast(state: Partial<SyncableState>) {
  channel?.postMessage({ type: 'sync', state })
  syncToStorage(state)
}

export const useGameStore = create<GameState>((set, get) => ({
  // Initial State
  sessions: [DEFAULT_SESSION],
  activeSession: DEFAULT_SESSION,
  lives: 3,
  fails: 0,
  comboProgress: 0,
  shieldActive: false,
  wheelState: {
    isSpinning: false,
    targetPunishment: null,
    targetIndex: null
  },
  currentPunishment: null,
  transcript: [],
  isPaused: true, // Startet pausiert (nicht gestartet)
  totalWordCount: 0,
  sessionStartTime: null,
  sessionElapsed: 0,

  // Sync state from other tabs
  _syncState: (state) => {
    set(state)
  },

  // Session Actions
  loadSessions: () => {
    try {
      const saved = localStorage.getItem('echopanalty-sessions')
      if (saved) {
        const sessions = JSON.parse(saved) as Session[]
        const activeId = localStorage.getItem('echopanalty-active-session')
        const activeSession = sessions.find(s => s.id === activeId) || sessions[0] || null
        set({
          sessions,
          activeSession,
          lives: activeSession?.maxLives || 3
        })
      }
    } catch (e) {
      console.error('Failed to load sessions:', e)
    }
  },

  saveSessions: () => {
    const { sessions, activeSession } = get()
    localStorage.setItem('echopanalty-sessions', JSON.stringify(sessions))
    if (activeSession) {
      localStorage.setItem('echopanalty-active-session', activeSession.id)
    }
  },

  addSession: (session) => {
    set(state => {
      const newSessions = [...state.sessions, session]
      localStorage.setItem('echopanalty-sessions', JSON.stringify(newSessions))
      return { sessions: newSessions }
    })
  },

  updateSession: (id, updates) => {
    set(state => {
      const newSessions = state.sessions.map(s =>
        s.id === id ? { ...s, ...updates } : s
      )
      const newActive = state.activeSession?.id === id
        ? { ...state.activeSession, ...updates }
        : state.activeSession
      localStorage.setItem('echopanalty-sessions', JSON.stringify(newSessions))
      broadcast({ activeSession: newActive })
      return { sessions: newSessions, activeSession: newActive }
    })
  },

  deleteSession: (id) => {
    set(state => {
      const newSessions = state.sessions.filter(s => s.id !== id)
      const newActive = state.activeSession?.id === id
        ? newSessions[0] || null
        : state.activeSession
      localStorage.setItem('echopanalty-sessions', JSON.stringify(newSessions))
      return { sessions: newSessions, activeSession: newActive }
    })
  },

  setActiveSession: (id) => {
    set(state => {
      const session = state.sessions.find(s => s.id === id) || null
      if (session) {
        localStorage.setItem('echopanalty-active-session', session.id)
      }
      const newState = {
        activeSession: session,
        lives: session?.maxLives || 3,
        fails: 0,
        comboProgress: 0,
        shieldActive: false
      }
      broadcast(newState)
      return newState
    })
  },

  // Game Actions
  triggerFail: (_word) => {
    const state = get()

    // Shield absorbs the fail
    if (state.shieldActive) {
      const newState = { shieldActive: false, comboProgress: 0 }
      set(newState)
      broadcast(newState)
      return
    }

    // Decrement lives if hearts mode
    let newLives = state.lives
    let newFails = state.fails
    if (state.activeSession?.modules.hearts) {
      newLives = Math.max(0, state.lives - 1)
    } else {
      newFails = state.fails + 1
    }

    set({ lives: newLives, fails: newFails, comboProgress: 0 })
    broadcast({ lives: newLives, fails: newFails, comboProgress: 0 })

    // Spin wheel if active
    if (state.activeSession?.modules.challengeWheel) {
      get().spinWheel()
    }
  },

  addTranscript: (text, triggered) => {
    const entry: TranscriptEntry = {
      id: Date.now().toString(),
      text,
      timestamp: Date.now(),
      triggered
    }
    const wordCount = text.trim().split(/\s+/).filter(w => w.length > 0).length
    set(state => {
      const newTranscript = [...state.transcript.slice(-50), entry]
      const newTotalWordCount = state.totalWordCount + wordCount
      broadcast({ transcript: newTranscript, totalWordCount: newTotalWordCount })
      return { transcript: newTranscript, totalWordCount: newTotalWordCount }
    })
  },

  clearTranscript: () => {
    set({ transcript: [] })
    broadcast({ transcript: [] })
  },

  incrementCombo: (amount = 1) => {
    set(state => {
      const newProgress = Math.min(100, state.comboProgress + amount)
      if (newProgress >= 100 && !state.shieldActive) {
        const newState = { comboProgress: 0, shieldActive: true }
        broadcast(newState)
        return newState
      }
      broadcast({ comboProgress: newProgress })
      return { comboProgress: newProgress }
    })
  },

  resetCombo: () => {
    set({ comboProgress: 0 })
    broadcast({ comboProgress: 0 })
  },

  consumeShield: () => {
    const newState = { shieldActive: false, comboProgress: 0 }
    set(newState)
    broadcast(newState)
  },

  generateShield: () => {
    const newState = { shieldActive: true, comboProgress: 0 }
    set(newState)
    broadcast(newState)
  },

  spinWheel: () => {
    const state = get()
    const punishments = state.activeSession?.punishments || []
    if (punishments.length === 0) return

    // Calculate target ONCE in the store, share with all tabs
    const targetIndex = Math.floor(Math.random() * punishments.length)
    const targetPunishment = punishments[targetIndex]

    const newWheelState: WheelState = {
      isSpinning: true,
      targetPunishment,
      targetIndex
    }

    set({ wheelState: newWheelState, currentPunishment: null })
    broadcast({ wheelState: newWheelState, currentPunishment: null })
  },

  stopWheel: (punishment) => {
    const newWheelState: WheelState = {
      isSpinning: false,
      targetPunishment: null,
      targetIndex: null
    }
    set({ wheelState: newWheelState, currentPunishment: punishment })
    broadcast({ wheelState: newWheelState, currentPunishment: punishment })
  },

  clearPunishment: () => {
    set({ currentPunishment: null })
    broadcast({ currentPunishment: null })
  },

  resetGame: () => {
    const activeSession = get().activeSession
    const newState = {
      lives: activeSession?.maxLives || 3,
      fails: 0,
      comboProgress: 0,
      shieldActive: false,
      wheelState: { isSpinning: false, targetPunishment: null, targetIndex: null } as WheelState,
      currentPunishment: null,
      transcript: [] as TranscriptEntry[],
      totalWordCount: 0,
      sessionStartTime: null,
      sessionElapsed: 0,
      isPaused: true
    }
    set(newState)
    broadcast(newState)
  },

  startSession: () => {
    const newState = {
      sessionStartTime: Date.now(),
      sessionElapsed: 0,
      isPaused: false
    }
    set(newState)
    broadcast(newState)
  },

  pauseSession: () => {
    const state = get()
    if (!state.sessionStartTime || state.isPaused) return

    // Akkumuliere vergangene Zeit
    const elapsed = state.sessionElapsed + (Date.now() - state.sessionStartTime)
    const newState = {
      isPaused: true,
      sessionElapsed: elapsed,
      sessionStartTime: null
    }
    set(newState)
    broadcast(newState)
  },

  resumeSession: () => {
    const state = get()
    if (!state.isPaused) return

    const newState = {
      isPaused: false,
      sessionStartTime: Date.now()
    }
    set(newState)
    broadcast(newState)
  }
}))

// Listen for sync messages from other tabs
if (typeof window !== 'undefined' && channel) {
  channel.onmessage = (event) => {
    if (event.data.type === 'sync') {
      useGameStore.getState()._syncState(event.data.state)
    }
  }
}

// Load sessions on startup
if (typeof window !== 'undefined') {
  useGameStore.getState().loadSessions()
}
