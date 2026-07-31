import { useEffect, useState } from 'react'
import type { DispatchResponse } from '../services/api'
import { SEVERITY_COLORS, SEVERITY_LABELS } from '../types'
import { getSocket } from '../hooks/useSocket'

interface Props {
  dispatch: DispatchResponse | null
  severity: string
  onSimulateIncident: () => void
  isRerouting: boolean
  rerouteReason: string | null
  isCompleted?: boolean
}

export default function ActiveIncidentCard({
  dispatch,
  severity,
  onSimulateIncident,
  isRerouting,
  rerouteReason,
  isCompleted = false,
}: Props) {
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [isPatientReached, setIsPatientReached] = useState(false)

  useEffect(() => {
    if (!dispatch) return
    setSecondsLeft(dispatch.estimatedArrival * 60)
    setIsPatientReached(false)
  }, [dispatch])

  useEffect(() => {
    if (!dispatch?.requestId) return
    const socket = getSocket()
    socket.emit('join:request', { requestId: dispatch.requestId })

    socket.on('ambulance:patient-reached', () => {
      setIsPatientReached(true)
    })

    return () => {
      socket.off('ambulance:patient-reached')
    }
  }, [dispatch?.requestId])

  useEffect(() => {
    if (isCompleted) {
      setSecondsLeft(0)
      setIsPatientReached(true)
      return
    }
    if (secondsLeft <= 0) return
    const interval = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => clearInterval(interval)
  }, [secondsLeft, isCompleted])

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0')
    const s = (secs % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  }

  if (!dispatch) return null

  const isUrgent = secondsLeft < 180 && !isCompleted
  const severityColor = SEVERITY_COLORS[severity as keyof typeof SEVERITY_COLORS] || SEVERITY_COLORS.moderate
  const severityLabel = SEVERITY_LABELS[severity as keyof typeof SEVERITY_LABELS] || severity.toUpperCase()

  return (
    <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4 space-y-3">

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isCompleted ? 'bg-green-400' : 'bg-red-400 animate-pulse'}`} />
          <span className={`${isCompleted ? 'text-green-400' : 'text-red-400'} text-xs font-mono tracking-widest`}>
            {isCompleted ? 'INCIDENT COMPLETED' : 'ACTIVE INCIDENT'}
          </span>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded border font-mono font-bold ${severityColor}`}>
          {severityLabel}
        </span>
      </div>

      <div className="text-center py-2">
        <div className="text-slate-500 text-xs font-mono mb-1">
          {isCompleted ? 'STATUS' : 'ESTIMATED ARRIVAL'}
        </div>
        {isCompleted ? (
          <div className="bg-green-500/10 border border-green-500/30 rounded py-2 text-green-400 text-sm font-mono font-bold tracking-wider">
            ✓ HOSPITAL REACHED — PATIENT DELIVERED
          </div>
        ) : (
          <>
            <div className={`text-4xl font-bold font-mono tracking-widest ${isUrgent ? 'text-red-400 animate-pulse' : 'text-white'}`}>
              {formatTime(secondsLeft)}
            </div>
            {isUrgent && (
              <div className="text-red-400 text-xs font-mono mt-1 animate-pulse">
                ARRIVING SOON
              </div>
            )}
          </>
        )}
      </div>

      <div className="space-y-2 bg-slate-900/50 rounded p-3">
        <div className="flex justify-between text-xs">
          <span className="text-slate-500 font-mono">PATIENT NAME</span>
          <span className="text-white font-mono font-bold">
            {dispatch.patientName || 'Emergency Patient'}
          </span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-slate-500 font-mono">SOS BLOOD GROUP</span>
          <span className="text-amber-400 font-mono font-bold">
            {dispatch.bloodGroup || 'O+'}
          </span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-slate-500 font-mono">AMBULANCE</span>
          <span className="text-blue-400 font-mono font-bold">
            {dispatch.assignedAmbulance.vehicleNumber}
          </span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-slate-500 font-mono">DRIVER</span>
          <span className="text-slate-300 font-mono">
            {dispatch.assignedAmbulance.driverName}
          </span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-slate-500 font-mono">HOSPITAL</span>
          <span className="text-green-400 font-mono font-bold text-right max-w-40 truncate">
            {dispatch.assignedHospital.name}
          </span>
        </div>
      </div>

      {rerouteReason && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded px-3 py-2">
          <div className="flex items-center gap-2">
            <span className="text-amber-400 text-xs">!</span>
            <span className="text-amber-400 text-xs font-mono">{rerouteReason}</span>
          </div>
        </div>
      )}

      <button
        onClick={onSimulateIncident}
        disabled={isRerouting}
        className={`w-full py-2 rounded border text-xs font-mono font-bold tracking-widest transition-all ${
          isRerouting
            ? 'bg-slate-700 border-slate-600 text-slate-500 cursor-not-allowed'
            : 'bg-amber-500/10 border-amber-500/40 text-amber-400 hover:bg-amber-500/20'
        }`}
      >
        {isRerouting ? 'REROUTING...' : 'SIMULATE TRAFFIC INCIDENT'}
      </button>

      <a
        href={`/track/${dispatch.requestId}`}
        target="_blank"
        rel="noreferrer"
        className="block text-center text-xs text-slate-500 hover:text-slate-300 font-mono underline transition-colors"
      >
        Open family tracking link
      </a>

      {/* Send Vitals Section */}
      {!isCompleted && (
        <VitalsMiniForm
          requestId={dispatch.requestId}
          bloodGroup={dispatch.bloodGroup || 'O+'}
          isPatientReached={isPatientReached}
        />
      )}
    </div>
  )
}

function VitalsMiniForm({
  requestId,
  bloodGroup,
  isPatientReached,
}: {
  requestId: string
  bloodGroup: string
  isPatientReached: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [heartRate, setHeartRate] = useState('108')
  const [bp, setBp] = useState('120/80')
  const [temp, setTemp] = useState('38.2')
  const [severity, setSeverity] = useState('critical')
  const [specialization, setSpecialization] = useState('cardiac')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    try {
      const { updateVitals } = await import('../services/api')
      await updateVitals({
        requestId,
        heartRate: Number(heartRate) || 90,
        bp: bp || '120/80',
        bodyTemp: Number(temp) || 37.0,
        bloodGroup,
        severity,
        requiredSpecialization: specialization,
      })
      setSuccessMsg('✓ Vitals & ER Triage Transmitted!')
      setTimeout(() => setSuccessMsg(null), 4000)
    } catch (err) {
      console.error('Failed to submit vitals', err)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="border-t border-slate-700/60 pt-3">
      <button
        onClick={() => isPatientReached && setIsOpen((prev) => !prev)}
        disabled={!isPatientReached}
        className={`w-full py-2.5 px-3 rounded text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all border ${
          !isPatientReached
            ? 'bg-slate-800/80 border-slate-700 text-slate-500 cursor-not-allowed'
            : 'bg-blue-600/20 hover:bg-blue-600/30 border-blue-500/50 text-blue-400 cursor-pointer shadow-md'
        }`}
      >
        <span>🩺</span>
        <span>
          {!isPatientReached
            ? '⏳ WAITING FOR AMBULANCE TO REACH PATIENT...'
            : isOpen
            ? 'CLOSE TRIAGE FORM'
            : 'SEND VITALS & TRIAGE TO HOSPITAL'}
        </span>
      </button>

      {successMsg && (
        <div className="mt-2 bg-green-500/10 border border-green-500/30 rounded p-2 text-center text-green-400 text-xs font-mono font-bold">
          {successMsg}
        </div>
      )}

      {isOpen && isPatientReached && (
        <form onSubmit={handleSubmit} className="mt-3 bg-slate-900/90 border border-slate-700 rounded-lg p-3 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-mono border-b border-slate-800 pb-1">
            <span className="text-slate-300 font-bold tracking-wider">PARAMEDIC ON-SITE TRIAGE</span>
            <span className="text-amber-400 font-bold">SOS BLOOD: {bloodGroup}</span>
          </div>

          {/* Vitals inputs */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">HEART RATE</label>
              <input
                type="number"
                value={heartRate}
                onChange={(e) => setHeartRate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white outline-none focus:border-blue-500"
                placeholder="108 BPM"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">BP (mmHg)</label>
              <input
                type="text"
                value={bp}
                onChange={(e) => setBp(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white outline-none focus:border-blue-500"
                placeholder="120/80"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">BODY TEMP</label>
              <input
                type="number"
                step="0.1"
                value={temp}
                onChange={(e) => setTemp(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white outline-none focus:border-blue-500"
                placeholder="38.2°C"
                required
              />
            </div>
          </div>

          {/* Triage inputs: Severity & Specialty */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">TRIAGE SEVERITY</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-red-400 font-bold outline-none focus:border-blue-500"
              >
                <option value="critical">CRITICAL</option>
                <option value="moderate">MODERATE</option>
                <option value="mild">MILD</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">SPECIALTY NEEDED</label>
              <select
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-purple-400 font-bold outline-none focus:border-blue-500"
              >
                <option value="cardiac">Cardiac</option>
                <option value="trauma">Trauma</option>
                <option value="neurology">Neurology</option>
                <option value="orthopedic">Orthopedic</option>
                <option value="pediatric">Pediatric</option>
                <option value="general">General</option>
                <option value="burn">Burn Unit</option>
                <option value="icu">ICU Specialist</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2 bg-green-600 hover:bg-green-500 text-white rounded text-xs font-mono font-bold tracking-wider transition-colors shadow"
          >
            {isSubmitting ? 'TRANSMITTING...' : 'SUBMIT VITALS & ER TRIAGE'}
          </button>
        </form>
      )}
    </div>
  )
}