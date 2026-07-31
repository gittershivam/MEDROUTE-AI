import { useState, useEffect } from 'react'
import type { CustomWeights } from '../services/api'
import { SPECIALIZATIONS } from '../types'

interface Props {
  onDispatch: (data: {
    patientName: string
    bloodGroup: string
    severity: string
    requiredSpecialization: string
    customWeights: CustomWeights
  }) => void
  onSpecializationChange: (spec: string) => void
  onSeverityChange: (severity: string) => void
  onWeightsChange: (weights: CustomWeights) => void
  patientLocation: [number, number] | null
  isDispatching: boolean
  isDispatched: boolean
  onMCIDispatch: (specializations: string[], severity: string) => void
}

const DEFAULT_WEIGHTS: CustomWeights = {
  travelTime: 0.4,
  bedAvailability: 0.3,
  specialization: 0.2,
  icuAvailable: 0.1,
}

const SEVERITY_WEIGHTS: Record<string, CustomWeights> = {
  critical: { travelTime: 0.6, bedAvailability: 0.1, specialization: 0.2, icuAvailable: 0.1 },
  moderate: { travelTime: 0.4, bedAvailability: 0.3, specialization: 0.2, icuAvailable: 0.1 },
  mild: { travelTime: 0.2, bedAvailability: 0.4, specialization: 0.3, icuAvailable: 0.1 },
}

export default function DispatchForm({
  onDispatch,
  onSpecializationChange,
  onSeverityChange,
  onWeightsChange,
  patientLocation,
  isDispatching,
  isDispatched,
  onMCIDispatch,
}: Props) {
  const [patientName, setPatientName] = useState('')
  const [bloodGroup, setBloodGroup] = useState('O+')
  const severity = 'moderate'
  const [specialization, setSpecialization] = useState('cardiac')
  const [weights, setWeights] = useState<CustomWeights>(DEFAULT_WEIGHTS)
  const [showWeights, setShowWeights] = useState(false)
  const [mciMode, setMciMode] = useState(false)
  const [mciSpecs, setMciSpecs] = useState(['cardiac', 'trauma', 'general'])
  const [thinkingStep, setThinkingStep] = useState(0)

  const THINKING_STEPS = [
    'Analyzing 15 hospitals...',
    'Calculating optimal routes...',
    'Running scoring engine...',
    'Decision made.',
  ]

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>
    if (isDispatching) {
      setThinkingStep(0)
      interval = setInterval(() => {
        setThinkingStep((prev) => Math.min(prev + 1, THINKING_STEPS.length - 1))
      }, 400)
    }
    return () => clearInterval(interval)
  }, [isDispatching])

  // Auto-update weights when severity changes
  useEffect(() => {
    if (severity && SEVERITY_WEIGHTS[severity]) {
      const newWeights = SEVERITY_WEIGHTS[severity]
      setWeights(newWeights)
      onWeightsChange(newWeights)
    }
    onSeverityChange(severity)
  }, [severity])

  useEffect(() => {
    onSpecializationChange(specialization)
  }, [specialization])

  function handleWeightChange(key: keyof CustomWeights, value: number) {
    const newWeights = { ...weights, [key]: value / 100 }
    setWeights(newWeights)
    onWeightsChange(newWeights)
  }

  function handleDispatch() {
    if (!patientLocation || !patientName) return
    onDispatch({
      patientName,
      bloodGroup,
      severity: severity || 'moderate',
      requiredSpecialization: specialization || 'general',
      customWeights: weights,
    })
  }

  function handleMCIDispatch() {
    if (!patientLocation) return
    onMCIDispatch(mciSpecs, severity)
  }

  const canDispatch = patientLocation && patientName && !isDispatched

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 space-y-4">
      {/* Header with MCI toggle */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-400" />
          <span className="text-xs font-mono font-bold text-slate-300 tracking-wider">
            {mciMode ? 'MCI DISPATCH MODE' : 'AUTOMATED SOS DISPATCH'}
          </span>
        </div>
        <button
          onClick={() => setMciMode(!mciMode)}
          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border transition-colors ${
            mciMode
              ? 'bg-red-500/20 text-red-400 border-red-500/40'
              : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
          }`}
        >
          {mciMode ? 'SINGLE MODE' : 'MCI MODE'}
        </button>
      </div>

      {!mciMode ? (
        <>
          {/* Patient name & SOS Blood Group */}
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="text-slate-500 text-xs font-mono mb-1 block">PATIENT NAME</label>
              <input
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Enter patient name..."
                disabled={isDispatched}
                className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:border-blue-500 disabled:opacity-50"
              />
            </div>
            <div>
              <label className="text-slate-500 text-xs font-mono mb-1 block">SOS BLOOD</label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                disabled={isDispatched}
                className="w-full bg-slate-800 border border-slate-600 rounded px-2 py-2 text-amber-400 font-bold text-sm focus:outline-none focus:border-blue-500 disabled:opacity-50 font-mono"
              >
                <option value="O+">O+</option>
                <option value="A+">A+</option>
                <option value="B+">B+</option>
                <option value="AB+">AB+</option>
                <option value="O-">O-</option>
                <option value="A-">A-</option>
                <option value="B-">B-</option>
                <option value="AB-">AB-</option>
              </select>
            </div>
          </div>

          {/* Suspected Emergency Condition */}
          <div>
            <label className="text-slate-500 text-xs font-mono mb-1 block">SUSPECTED EMERGENCY TYPE</label>
            <select
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              disabled={isDispatched}
              className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-slate-200 text-xs focus:outline-none focus:border-blue-500 disabled:opacity-50 font-mono"
            >
              <option value="cardiac">❤️ Cardiac / Heart Attack</option>
              <option value="trauma">🩸 Severe Trauma / Accident</option>
              <option value="neurology">🧠 Neurology / Stroke</option>
              <option value="general">🚑 General Emergency</option>
              <option value="orthopedic">🦴 Orthopedic Injury</option>
              <option value="pediatric">👶 Pediatric Emergency</option>
            </select>
          </div>

          {/* Patient location */}
          <div className="bg-slate-800/50 border border-slate-700 rounded px-3 py-2">
            <span className="text-slate-500 text-xs font-mono">PATIENT LOCATION</span>
            {patientLocation ? (
              <div className="text-green-400 text-xs font-mono mt-1">
                ✓ {patientLocation[0].toFixed(4)}, {patientLocation[1].toFixed(4)}
              </div>
            ) : (
              <div className="text-slate-600 text-xs mt-1">Click on map to set location...</div>
            )}
          </div>

          {/* Weight configurator */}
          <div>
            <button
              onClick={() => setShowWeights(!showWeights)}
              className="flex items-center gap-2 text-slate-500 text-xs font-mono hover:text-slate-300 transition-colors"
            >
              <span>{showWeights ? '▼' : '▶'}</span>
              <span>SCORING WEIGHTS CONFIGURATOR</span>
              <span className="text-slate-600">(click to {showWeights ? 'collapse' : 'expand'})</span>
            </button>

            {showWeights && (
              <div className="mt-2 bg-slate-800/50 border border-slate-700 rounded p-3 space-y-3">
                <p className="text-slate-600 text-xs">Adjust weights — auto-set by severity, override manually</p>
                {[
                  { key: 'travelTime' as const, label: 'Travel Time', color: '#3b82f6' },
                  { key: 'bedAvailability' as const, label: 'Bed Availability', color: '#22c55e' },
                  { key: 'specialization' as const, label: 'Specialization', color: '#a855f7' },
                  { key: 'icuAvailable' as const, label: 'ICU Available', color: '#f59e0b' },
                ].map(({ key, label, color }) => (
                  <div key={key}>
                    <div className="flex justify-between mb-1">
                      <span className="text-xs" style={{ color }}>{label}</span>
                      <span className="text-xs font-mono text-slate-300">
                        {Math.round(weights[key] * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(weights[key] * 100)}
                      onChange={(e) => handleWeightChange(key, parseInt(e.target.value))}
                      className="w-full h-1 rounded-full appearance-none cursor-pointer"
                      style={{ accentColor: color }}
                    />
                  </div>
                ))}
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Total weight:</span>
                  <span className={`font-mono ${
                    Math.abs(Object.values(weights).reduce((a, b) => a + b, 0) - 1) < 0.01
                      ? 'text-green-400'
                      : 'text-red-400'
                  }`}>
                    {Math.round(Object.values(weights).reduce((a, b) => a + b, 0) * 100)}%
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Thinking animation */}
          {isDispatching && (
            <div className="bg-blue-500/10 border border-blue-500/30 rounded px-3 py-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                <span className="text-blue-400 text-xs font-mono">
                  {THINKING_STEPS[thinkingStep]}
                </span>
              </div>
            </div>
          )}

          {/* Dispatch button */}
          <button
            onClick={handleDispatch}
            disabled={!canDispatch || isDispatching}
            className={`w-full py-3 rounded font-bold text-sm tracking-widest font-mono transition-all ${
              canDispatch && !isDispatching
                ? 'bg-red-500 hover:bg-red-400 text-white shadow-[0_0_20px_#ef444444]'
                : 'bg-slate-700 text-slate-500 cursor-not-allowed'
            }`}
          >
            {isDispatching ? 'DISPATCHING...' : isDispatched ? 'DISPATCHED ✓' : 'DISPATCH'}
          </button>
        </>
      ) : (
        /* MCI Mode */
        <div className="space-y-3">
          <div className="bg-red-500/10 border border-red-500/30 rounded p-3">
            <p className="text-red-400 text-xs font-mono mb-2">⚠ MASS CASUALTY MODE</p>
            <p className="text-slate-400 text-xs">Dispatches 3 ambulances to incident zone, distributed across separate hospitals</p>
          </div>

          {mciSpecs.map((spec, i) => (
            <div key={i}>
              <label className="text-slate-500 text-xs font-mono mb-1 block">PATIENT {i + 1} SPECIALIZATION</label>
              <select
                value={spec}
                onChange={(e) => {
                  const updated = [...mciSpecs]
                  updated[i] = e.target.value
                  setMciSpecs(updated)
                }}
                className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-slate-200 text-sm focus:outline-none focus:border-red-500"
              >
                {SPECIALIZATIONS.map((s) => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>
          ))}

          <div className="bg-slate-800/50 border border-slate-700 rounded px-3 py-2">
            <span className="text-slate-500 text-xs font-mono">INCIDENT LOCATION</span>
            {patientLocation ? (
              <div className="text-green-400 text-xs font-mono mt-1">
                ✓ {patientLocation[0].toFixed(4)}, {patientLocation[1].toFixed(4)}
              </div>
            ) : (
              <div className="text-slate-600 text-xs mt-1">Click on map to set location...</div>
            )}
          </div>

          <button
            onClick={handleMCIDispatch}
            disabled={!patientLocation}
            className={`w-full py-3 rounded font-bold text-sm tracking-widest font-mono transition-all ${
              patientLocation
                ? 'bg-red-600 hover:bg-red-500 text-white shadow-[0_0_20px_#ef444466]'
                : 'bg-slate-700 text-slate-500 cursor-not-allowed'
            }`}
          >
            MCI DISPATCH — 3 AMBULANCES
          </button>
        </div>
      )}
    </div>
  )
}