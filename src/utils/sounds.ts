/**
 * Sound System using Web Audio API
 * Generates synthetic sounds for game events
 */

let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new AudioContext()
  }
  return audioContext
}

type SoundType = 'fail' | 'shield-break' | 'shield-gain' | 'wheel-spin' | 'wheel-stop' | 'heart-lost'

export function playSound(type: SoundType) {
  const ctx = getAudioContext()

  switch (type) {
    case 'fail':
      playFailSound(ctx)
      break
    case 'heart-lost':
      playHeartLostSound(ctx)
      break
    case 'shield-break':
      playShieldBreakSound(ctx)
      break
    case 'shield-gain':
      playShieldGainSound(ctx)
      break
    case 'wheel-spin':
      playWheelSpinSound(ctx)
      break
    case 'wheel-stop':
      playWheelStopSound(ctx)
      break
  }
}

function playFailSound(ctx: AudioContext) {
  // Deep warning sound
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(200, ctx.currentTime)
  osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.3)

  gain.gain.setValueAtTime(0.3, ctx.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4)

  osc.start(ctx.currentTime)
  osc.stop(ctx.currentTime + 0.4)
}

function playHeartLostSound(ctx: AudioContext) {
  // Dramatic descending tone
  const osc1 = ctx.createOscillator()
  const osc2 = ctx.createOscillator()
  const gain = ctx.createGain()

  osc1.connect(gain)
  osc2.connect(gain)
  gain.connect(ctx.destination)

  osc1.type = 'sine'
  osc1.frequency.setValueAtTime(440, ctx.currentTime)
  osc1.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.5)

  osc2.type = 'triangle'
  osc2.frequency.setValueAtTime(880, ctx.currentTime)
  osc2.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.5)

  gain.gain.setValueAtTime(0.25, ctx.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5)

  osc1.start(ctx.currentTime)
  osc2.start(ctx.currentTime)
  osc1.stop(ctx.currentTime + 0.5)
  osc2.stop(ctx.currentTime + 0.5)
}

function playShieldBreakSound(ctx: AudioContext) {
  // Glass breaking effect
  for (let i = 0; i < 5; i++) {
    setTimeout(() => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.type = 'square'
      osc.frequency.setValueAtTime(2000 + Math.random() * 3000, ctx.currentTime)

      gain.gain.setValueAtTime(0.1, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1)

      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.1)
    }, i * 20)
  }
}

function playShieldGainSound(ctx: AudioContext) {
  // Ascending magical sound
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.type = 'sine'
  osc.frequency.setValueAtTime(300, ctx.currentTime)
  osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.4)

  gain.gain.setValueAtTime(0.2, ctx.currentTime)
  gain.gain.setValueAtTime(0.2, ctx.currentTime + 0.3)
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5)

  osc.start(ctx.currentTime)
  osc.stop(ctx.currentTime + 0.5)
}

function playWheelSpinSound(ctx: AudioContext) {
  // Spinning ticker sound - rapid clicks
  const duration = 3
  const startInterval = 30
  const endInterval = 300

  let elapsed = 0
  const playTick = () => {
    if (elapsed >= duration * 1000) return

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.type = 'square'
    osc.frequency.setValueAtTime(800 + Math.random() * 200, ctx.currentTime)

    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03)

    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.03)

    // Calculate next interval (exponential slowdown)
    const progress = elapsed / (duration * 1000)
    const interval = startInterval + (endInterval - startInterval) * Math.pow(progress, 2)

    elapsed += interval
    setTimeout(playTick, interval)
  }

  playTick()
}

function playWheelStopSound(ctx: AudioContext) {
  // Victory/selection sound
  const notes = [523.25, 659.25, 783.99] // C5, E5, G5

  notes.forEach((freq, i) => {
    setTimeout(() => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, ctx.currentTime)

      gain.gain.setValueAtTime(0.2, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3)

      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.3)
    }, i * 100)
  })
}

// Initialize audio context on first user interaction
export function initAudio() {
  const ctx = getAudioContext()
  if (ctx.state === 'suspended') {
    ctx.resume()
  }
}
