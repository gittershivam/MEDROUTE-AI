import type { ScoringBreakdown } from '../services/api'

interface Props {
  scores: ScoringBreakdown[]
  selectedHospitalId: string | null
  isDispatched: boolean
  isLoading: boolean
}

const BAR_COLORS = {
  travel: '#3b82f6',
  beds: '#22c55e',
  specialization: '#a855f7',
  icu: '#f59e0b',
}

export default function ScoringPanel({ scores, selectedHospitalId, isDispatched, isLoading }: Props) {
  if (isLoading) {
    return (
      <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
          <span className="text-blue-400 text-xs font-mono tracking-widest">AI EVALUATING HOSPITALS...</span>
        </div>
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-slate-700/50 rounded animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (scores.length === 0) {
    return (
      <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-slate-500" />
          <span className="text-slate-500 text-xs font-mono tracking-widest">AI DECISION ENGINE</span>
        </div>
        <p className="text-slate-600 text-xs mt-2">
          Select a specialization to see live hospital scoring
        </p>
        {/* Legend */}
        <div className="flex flex-wrap gap-3 mt-4">
          {Object.entries(BAR_COLORS).map(([key, color]) => (
            <div key={key} className="flex items-center gap-1">
              <div className="w-3 h-2 rounded-sm" style={{ background: color }} />
              <span className="text-slate-500 text-xs capitalize">{key}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <div className={`w-2 h-2 rounded-full ${isDispatched ? 'bg-green-400' : 'bg-blue-400 animate-pulse'}`} />
        <span className={`text-xs font-mono tracking-widest ${isDispatched ? 'text-green-400' : 'text-blue-400'}`}>
          {isDispatched
            ? `AI SELECTED — ${scores[0]?.hospitalName}`
            : 'AI EVALUATING HOSPITALS...'}
        </span>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mb-3">
        {Object.entries(BAR_COLORS).map(([key, color]) => (
          <div key={key} className="flex items-center gap-1">
            <div className="w-3 h-2 rounded-sm" style={{ background: color }} />
            <span className="text-slate-500 text-xs capitalize">{key}</span>
          </div>
        ))}
      </div>

      {/* Hospital rows */}
      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
        {scores.map((s, idx) => {
          const isWinner = s.hospitalId === selectedHospitalId
          const isTop = idx === 0

          return (
            <div
              key={s.hospitalId}
              className={`rounded-lg p-3 border transition-all ${
                isWinner
                  ? 'border-green-400/50 bg-green-400/5 shadow-[0_0_12px_#22c55e22]'
                  : isTop && !isDispatched
                  ? 'border-blue-400/30 bg-blue-400/5'
                  : 'border-slate-700/50 bg-slate-800/30'
              }`}
            >
              {/* Hospital name + score */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  {isWinner && (
                    <span className="text-xs bg-green-400 text-slate-900 font-bold px-2 py-0.5 rounded font-mono">
                      SELECTED
                    </span>
                  )}
                  {!isWinner && idx === 0 && !isDispatched && (
                    <span className="text-xs bg-blue-400/20 text-blue-400 font-bold px-2 py-0.5 rounded font-mono">
                      TOP
                    </span>
                  )}
                  <span className="text-slate-200 text-xs font-medium truncate max-w-32">
                    {s.hospitalName}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 text-xs font-mono">
                    {s.travelTimeMinutes}min
                  </span>
                  <span
                    className={`text-sm font-bold font-mono ${
                      isWinner ? 'text-green-400' : 'text-slate-300'
                    }`}
                  >
                    {(s.finalScore * 100).toFixed(0)}%
                  </span>
                </div>
              </div>

              {/* Score bars */}
              <div className="space-y-1">
                {/* Travel time */}
                <div className="flex items-center gap-2">
                  <span className="text-slate-600 text-xs w-16">Travel</span>
                  <div className="flex-1 bg-slate-700 rounded-full h-1.5">
                    <div
                      className="h-1.5 rounded-full transition-all duration-500"
                      style={{
                        width: `${s.travelTimeScore * 100}%`,
                        background: BAR_COLORS.travel,
                      }}
                    />
                  </div>
                  <span className="text-slate-500 text-xs w-8 text-right">
                    {(s.travelTimeScore * 100).toFixed(0)}%
                  </span>
                </div>

                {/* Beds */}
                <div className="flex items-center gap-2">
                  <span className="text-slate-600 text-xs w-16">Beds</span>
                  <div className="flex-1 bg-slate-700 rounded-full h-1.5">
                    <div
                      className="h-1.5 rounded-full transition-all duration-500"
                      style={{
                        width: `${s.bedScore * 100}%`,
                        background: BAR_COLORS.beds,
                      }}
                    />
                  </div>
                  <span className="text-slate-500 text-xs w-8 text-right">
                    {(s.bedScore * 100).toFixed(0)}%
                  </span>
                </div>

                {/* Specialization */}
                <div className="flex items-center gap-2">
                  <span className="text-slate-600 text-xs w-16">Spec.</span>
                  <div className="flex-1 bg-slate-700 rounded-full h-1.5">
                    <div
                      className="h-1.5 rounded-full transition-all duration-500"
                      style={{
                        width: `${s.specializationScore * 100}%`,
                        background: BAR_COLORS.specialization,
                      }}
                    />
                  </div>
                  <span className="text-slate-500 text-xs w-8 text-right">
                    {s.specializationScore === 1 ? '✓' : '✗'}
                  </span>
                </div>

                {/* ICU */}
                <div className="flex items-center gap-2">
                  <span className="text-slate-600 text-xs w-16">ICU</span>
                  <div className="flex-1 bg-slate-700 rounded-full h-1.5">
                    <div
                      className="h-1.5 rounded-full transition-all duration-500"
                      style={{
                        width: `${s.icuScore * 100}%`,
                        background: BAR_COLORS.icu,
                      }}
                    />
                  </div>
                  <span className="text-slate-500 text-xs w-8 text-right">
                    {s.icuScore === 1 ? '✓' : '✗'}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}