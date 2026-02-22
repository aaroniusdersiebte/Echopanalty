import { useMemo, useState, useEffect } from 'react'
import { useGameStore } from '../stores/gameStore'

export default function StatsView() {
  const { transcript, totalWordCount, sessionStartTime, sessionElapsed, isPaused } = useGameStore()
  const [now, setNow] = useState(Date.now())

  // Live-Update des Timers
  useEffect(() => {
    if (isPaused) return
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [isPaused])

  // Echte Session-Dauer in ms
  const realSessionDuration = useMemo(() => {
    if (sessionStartTime === null) {
      return sessionElapsed // Pausiert: zeige akkumulierte Zeit
    }
    return sessionElapsed + (now - sessionStartTime)
  }, [sessionStartTime, sessionElapsed, now])

  // Filter nur Fails (entries mit triggered)
  const fails = useMemo(() =>
    transcript.filter(e => e.triggered),
    [transcript]
  )

  // Session-Startzeit = erster Transcript-Eintrag
  const sessionStart = useMemo(() =>
    transcript.length > 0 ? transcript[0].timestamp : Date.now(),
    [transcript]
  )

  // Aktuelle Session-Dauer in Sekunden (min 30 min für Timeline)
  const sessionDuration = useMemo(() => {
    if (transcript.length === 0) return 30 * 60 // 30 min default
    const last = transcript[transcript.length - 1].timestamp
    const actualDuration = Math.ceil((last - sessionStart) / 1000)
    // Runde auf nächste 15 Min auf
    return Math.max(30 * 60, Math.ceil(actualDuration / (15 * 60)) * 15 * 60)
  }, [transcript, sessionStart])

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor((ms - sessionStart) / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  const formatMinutes = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    return `${minutes}:00`
  }

  // Formatiere Session-Dauer (mm:ss)
  const formatSessionTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  // Generiere Zeitmarkierungen (alle 15 Min Strich, alle 30 Min Label)
  const timeMarkers = useMemo(() => {
    const markers: { seconds: number; hasLabel: boolean }[] = []
    for (let s = 0; s <= sessionDuration; s += 15 * 60) {
      markers.push({ seconds: s, hasLabel: s % (30 * 60) === 0 })
    }
    return markers
  }, [sessionDuration])

  // Statistiken
  const wordCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    fails.forEach(f => {
      if (f.triggered) {
        counts[f.triggered] = (counts[f.triggered] || 0) + 1
      }
    })
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
  }, [fails])

  return (
    <div className="flex flex-col gap-6 h-full">
      {/* Header Stats */}
      <div className="flex gap-4 flex-wrap">
        <div className="bg-white/5 rounded-xl px-4 py-3 border border-white/10">
          <div className="text-xs text-white/50 uppercase tracking-wide">Fails</div>
          <div className="text-2xl font-bold text-fail-red">{fails.length}</div>
        </div>
        <div className="bg-white/5 rounded-xl px-4 py-3 border border-white/10">
          <div className="text-xs text-white/50 uppercase tracking-wide">Wörter gesamt</div>
          <div className="text-2xl font-bold text-white">{totalWordCount.toLocaleString()}</div>
        </div>
        <div className="bg-white/5 rounded-xl px-4 py-3 border border-white/10">
          <div className="text-xs text-white/50 uppercase tracking-wide">Session</div>
          <div className="text-2xl font-bold text-white">
            {formatSessionTime(realSessionDuration)}
            {isPaused && sessionElapsed > 0 && <span className="text-sm text-amber-400 ml-2">pausiert</span>}
            {sessionStartTime === null && sessionElapsed === 0 && <span className="text-sm text-white/30 ml-2">nicht gestartet</span>}
          </div>
        </div>
        {wordCounts.length > 0 && (
          <div className="bg-white/5 rounded-xl px-4 py-3 border border-white/10">
            <div className="text-xs text-white/50 uppercase tracking-wide">Häufigstes Wort</div>
            <div className="text-2xl font-bold text-fail-red">{wordCounts[0][0]} <span className="text-sm text-white/50">×{wordCounts[0][1]}</span></div>
          </div>
        )}
      </div>

      {/* Timeline */}
      <div className="flex-1 bg-white/5 rounded-xl p-4 border border-white/10 min-h-[200px]">
        <div className="text-xs text-white/50 uppercase tracking-wide mb-6">Zeitstrahl</div>

        <div className="relative pt-12 pb-8">
          {/* Timeline Line */}
          <div className="h-1 bg-white/10 rounded-full relative">
            {/* Time Markers - 15 Min Striche, 30 Min Labels */}
            {timeMarkers.map((marker) => {
              const position = (marker.seconds / sessionDuration) * 100
              return (
                <div
                  key={marker.seconds}
                  className="absolute transform -translate-x-1/2"
                  style={{ left: `${position}%` }}
                >
                  {/* Strich */}
                  <div className={`w-0.5 bg-white/30 ${marker.hasLabel ? 'h-3 -top-1' : 'h-2 -top-0.5'} absolute left-1/2 -translate-x-1/2`} />
                  {/* Label (nur alle 30 Min) */}
                  {marker.hasLabel && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 text-xs text-white/40 whitespace-nowrap">
                      {formatMinutes(marker.seconds)}
                    </div>
                  )}
                </div>
              )
            })}

            {/* Fail Points */}
            {fails.map((fail, i) => {
              const position = ((fail.timestamp - sessionStart) / (sessionDuration * 1000)) * 100
              return (
                <div
                  key={fail.id}
                  className="absolute -top-2 transform -translate-x-1/2 z-10"
                  style={{ left: `${Math.min(100, Math.max(0, position))}%` }}
                >
                  {/* Dot */}
                  <div className="w-5 h-5 bg-fail-red rounded-full border-2 border-white/20 shadow-lg shadow-fail-red/30 cursor-pointer transition-transform hover:scale-125" />

                  {/* Label */}
                  <div className={`absolute ${i % 2 === 0 ? '-top-12' : 'top-8'} left-1/2 -translate-x-1/2 whitespace-nowrap`}>
                    <div className="bg-fail-red/90 text-white text-xs px-2 py-1 rounded font-medium shadow-lg">
                      {fail.triggered}
                    </div>
                    <div className="text-[10px] text-white/40 text-center mt-0.5">
                      {formatTime(fail.timestamp)}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Keine Fails Message */}
          {fails.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center text-white/30 -mt-4">
              Noch keine Fails – weiter so!
            </div>
          )}
        </div>
      </div>

      {/* Word Breakdown */}
      {wordCounts.length > 0 && (
        <div className="bg-white/5 rounded-xl p-4 border border-white/10">
          <div className="text-xs text-white/50 uppercase tracking-wide mb-3">Wort-Verteilung</div>
          <div className="space-y-2">
            {wordCounts.map(([word, count]) => (
              <div key={word} className="flex items-center gap-3">
                <span className="text-sm text-white/70 w-20 truncate">{word}</span>
                <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-fail-red rounded-full transition-all"
                    style={{ width: `${(count / fails.length) * 100}%` }}
                  />
                </div>
                <span className="text-xs text-white/50 w-6 text-right">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
