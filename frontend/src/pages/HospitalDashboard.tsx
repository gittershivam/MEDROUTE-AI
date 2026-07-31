import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getHospitals, getIncomingPatients } from '../services/api'
import type { Hospital } from '../services/api'
import { getSocket } from '../hooks/useSocket'
import { SPEC_COLORS, SEVERITY_COLORS } from '../types'

interface VitalsData {
  heartRate: number
  bp: string
  bodyTemp: number
  bloodGroup: string
}

interface IncomingPatient {
  requestId: string
  patientName: string
  bloodGroup?: string
  severity: string
  requiredSpecialization: string
  ambulanceNumber: string
  driverName: string
  assistantPhone: string
  eta: number
  vitals?: VitalsData
}

function VitalSign({ label, value, unit, color }: { label: string; value: string; unit: string; color: string }) {
  return (
    <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-5 text-center flex flex-col justify-between shadow-md">
      <div className="text-slate-400 text-xs font-mono tracking-wider font-bold mb-2">{label}</div>
      <div className="font-extrabold font-mono text-4xl tracking-tight my-1" style={{ color }}>{value}</div>
      <div className="text-slate-500 text-xs font-mono mt-1">{unit}</div>
    </div>
  )
}

export default function HospitalDashboard() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [hospital, setHospital] = useState<Hospital | null>(null)
  const [allHospitals, setAllHospitals] = useState<Hospital[]>([])
  const [patient, setPatient] = useState<IncomingPatient | null>(null)
  const [vitals, setVitals] = useState<VitalsData | null>(null)
  const [isArrived, setIsArrived] = useState(false)
  const [time, setTime] = useState(new Date())
  const [etaSeconds, setEtaSeconds] = useState(0)

  // Fetch all hospitals and find target or fallback
  useEffect(() => {
    getHospitals().then((r) => {
      setAllHospitals(r.data)
      const found = r.data.find((h) => h._id === id)
      if (found) {
        setHospital(found)
      } else if (r.data.length > 0) {
        setHospital(r.data[0])
      }
    }).catch((err) => {
      console.error('Failed to fetch hospitals list', err)
    })
  }, [id])

  // Fetch active incoming patient for current hospital
  useEffect(() => {
    const targetId = hospital?._id || id
    if (!targetId) return
    getIncomingPatients(targetId).then((r) => {
      if (r.data && r.data.length > 0) {
        const active = r.data[0]
        const amb = active.assignedAmbulanceId
        setPatient({
          requestId: active._id,
          patientName: active.patientName || 'Emergency Patient',
          bloodGroup: active.bloodGroup || 'O+',
          severity: active.severity || 'critical',
          requiredSpecialization: active.requiredSpecialization || 'cardiac',
          ambulanceNumber: amb ? amb.vehicleNumber : 'MP04-AB-0011',
          driverName: amb ? amb.driverName : 'Paramedic Crew',
          assistantPhone: amb?.contactNumber || '+91 98260 12345',
          eta: active.estimatedArrival || 8,
          vitals: active.vitals,
        })
        if (active.vitals) {
          setVitals(active.vitals)
        }
        setEtaSeconds((active.estimatedArrival || 8) * 60)
      } else {
        setPatient(null)
        setVitals(null)
      }
    }).catch((err) => {
      console.error('Failed to fetch incoming patients', err)
    })
  }, [id, hospital])

  // Clock
  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  // ETA countdown
  useEffect(() => {
    if (etaSeconds <= 0 || isArrived) return
    const interval = setInterval(() => {
      setEtaSeconds((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => clearInterval(interval)
  }, [etaSeconds, isArrived])

  // Socket setup
  useEffect(() => {
    const targetId = hospital?._id || id
    if (!targetId) return
    const socket = getSocket()
    socket.emit('join:hospital', { hospitalId: targetId })

    socket.on('hospital:updated', (data: any) => {
      if (data.hospitalId === targetId) {
        setHospital((prev) => prev ? { ...prev, availableBeds: data.availableBeds, icuAvailable: data.icuAvailable } : prev)
      }
    })

    socket.on('hospital:incoming', (data: any) => {
      setPatient({
        requestId: data.requestId || '',
        patientName: data.patientName || 'Emergency Patient',
        bloodGroup: data.bloodGroup || 'O+',
        severity: data.severity || 'critical',
        requiredSpecialization: data.requiredSpecialization || 'cardiac',
        ambulanceNumber: data.ambulanceNumber || 'MP04-AB-0011',
        driverName: data.driverName || 'Paramedic Unit',
        assistantPhone: data.assistantPhone || '+91 98260 12345',
        eta: data.eta || 8,
      })
      setEtaSeconds((data.eta || 8) * 60)
      setIsArrived(false)
    })

    socket.on('vitals:updated', (data: any) => {
      if (data.vitals) {
        setVitals(data.vitals)
      }
      if (data.severity || data.requiredSpecialization) {
        setPatient((prev) =>
          prev
            ? {
                ...prev,
                severity: data.severity || prev.severity,
                requiredSpecialization: data.requiredSpecialization || prev.requiredSpecialization,
              }
            : prev
        )
      }
    })

    socket.on('hospital:arrival', ({ requestId }: any) => {
      if (patient && (patient.requestId === requestId || !patient.requestId)) {
        setIsArrived(true)
        setEtaSeconds(0)
      }
    })

    socket.on('hospital:rerouted-away', ({ requestId }: any) => {
      setPatient((prev) => (prev && (prev.requestId === requestId || !requestId) ? null : prev))
      setVitals(null)
    })

    return () => {
      socket.off('hospital:updated')
      socket.off('hospital:incoming')
      socket.off('vitals:updated')
      socket.off('hospital:arrival')
      socket.off('hospital:rerouted-away')
    }
  }, [id, hospital, patient])

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0')
    const s = (secs % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  }

  if (!hospital) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center space-y-4">
        <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
        <div className="text-slate-400 font-mono text-sm">Connecting to Hospital Command Network...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 flex flex-col space-y-6">
      {/* Top Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-2.5 h-2.5 rounded-full bg-green-400 animate-pulse shadow-sm shadow-green-400" />
            <span className="text-green-400 text-xs font-mono tracking-widest font-bold">EMERGENCY ROOM COMMAND CENTER</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">{hospital.name}</h1>
          <p className="text-slate-400 text-xs font-mono mt-0.5">{hospital.address}</p>
        </div>

        {/* Hospital Switcher Dropdown & Clock */}
        <div className="flex items-center gap-6">
          {allHospitals.length > 0 && (
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
              <span className="text-slate-400 text-xs font-mono">SWITCH HOSPITAL:</span>
              <select
                value={hospital._id}
                onChange={(e) => navigate(`/hospital/${e.target.value}`)}
                className="bg-transparent text-xs font-mono text-green-400 font-bold outline-none cursor-pointer"
              >
                {allHospitals.map((h) => (
                  <option key={h._id} value={h._id} className="bg-slate-900 text-white">
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="text-right">
            <div className="text-white font-mono text-2xl font-extrabold tracking-widest">
              {time.toLocaleTimeString('en-IN', { hour12: false })}
            </div>
            <div className="text-slate-500 text-xs font-mono">
              {time.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Left Hospital Specs & Incoming Patient | Right Submitted Live Vitals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">

        {/* LEFT COLUMN: Hospital Status & Patient Profile (5 Cols) */}
        <div className="lg:col-span-5 space-y-5 flex flex-col justify-between">

          {/* Hospital Bed & ICU Capacity */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-md">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-4 bg-blue-500 rounded-full" />
                <span className="text-slate-200 text-sm font-bold tracking-wide">BED & ICU CAPACITY</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 text-center">
                <div className="text-slate-500 text-[10px] font-mono mb-1">AVAILABLE BEDS</div>
                <div className={`text-3xl font-black font-mono ${hospital.availableBeds > 5 ? 'text-green-400' : hospital.availableBeds > 0 ? 'text-amber-400' : 'text-red-400'}`}>
                  {hospital.availableBeds}
                </div>
                <div className="text-slate-600 text-[10px] font-mono mt-0.5">/ {hospital.totalBeds} Total Beds</div>
              </div>

              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 text-center">
                <div className="text-slate-500 text-[10px] font-mono mb-1">ICU BAY STATUS</div>
                <div className={`text-3xl font-black font-mono ${hospital.icuAvailable ? 'text-green-400' : 'text-red-400'}`}>
                  {hospital.icuAvailable ? 'ACTIVE' : 'FULL'}
                </div>
                <div className="text-slate-600 text-[10px] font-mono mt-0.5">{hospital.icuAvailable ? 'Trauma ICU Ready' : 'No ICU Beds'}</div>
              </div>
            </div>

            {/* Occupancy Progress Bar */}
            <div className="mt-4">
              <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                <span>OCCUPANCY RATE</span>
                <span>{Math.round(((hospital.totalBeds - hospital.availableBeds) / hospital.totalBeds) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${hospital.availableBeds > 5 ? 'bg-green-400' : hospital.availableBeds > 0 ? 'bg-amber-400' : 'bg-red-400'}`}
                  style={{ width: `${((hospital.totalBeds - hospital.availableBeds) / hospital.totalBeds) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Active Specializations */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-md">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-1.5 h-4 bg-purple-500 rounded-full" />
              <span className="text-slate-200 text-sm font-bold tracking-wide">ACTIVE SPECIALTIES</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {hospital.specializations.map((s) => (
                <span
                  key={s}
                  className={`text-xs px-3 py-1 rounded-md border font-mono font-bold ${SPEC_COLORS[s] || 'bg-slate-800 text-slate-300 border-slate-700'}`}
                >
                  {s.toUpperCase()}
                </span>
              ))}
            </div>
          </div>

          {/* Incoming Patient Summary */}
          {patient ? (
            <div className={`border rounded-xl p-5 shadow-md flex-1 flex flex-col justify-between transition-all ${isArrived ? 'bg-green-500/10 border-green-500/50' : 'bg-red-500/10 border-red-500/40'}`}>
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${isArrived ? 'bg-green-400' : 'bg-red-400 animate-pulse'}`} />
                    <span className={`${isArrived ? 'text-green-400' : 'text-red-400'} text-xs font-mono font-bold tracking-widest`}>
                      {isArrived ? 'PATIENT ARRIVED AT ER BAY ✓' : 'INCOMING AMBULANCE DISPATCH'}
                    </span>
                  </div>
                  <span className={`text-xs px-2.5 py-0.5 rounded font-mono font-bold border ${SEVERITY_COLORS[patient.severity as keyof typeof SEVERITY_COLORS] || SEVERITY_COLORS.critical}`}>
                    {patient.severity.toUpperCase()}
                  </span>
                </div>

                <div className="space-y-2.5 bg-slate-950/70 rounded-lg p-4 border border-slate-800">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-400">PATIENT NAME & BLOOD GROUP</span>
                    <span className="text-white font-bold">
                      {patient.patientName} <span className="text-amber-400 font-mono font-black ml-1">({patient.bloodGroup || 'O+'})</span>
                    </span>
                  </div>
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-400">ASSIGNED VEHICLE</span>
                    <span className="text-blue-400 font-bold">{patient.ambulanceNumber}</span>
                  </div>
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-400 font-mono">ASSISTANT CONTACT</span>
                    <a href={`tel:${patient.assistantPhone.replace(/\s+/g, '')}`} className="text-amber-400 hover:underline font-bold">
                      📞 {patient.assistantPhone}
                    </a>
                  </div>
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-400">ESTIMATED ARRIVAL</span>
                    <span className={`font-bold text-sm ${isArrived ? 'text-green-400' : etaSeconds < 180 ? 'text-red-400 animate-pulse' : 'text-white'}`}>
                      {isArrived ? 'ARRIVED ✓' : `${formatTime(etaSeconds)} min`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center flex-1 flex flex-col justify-center items-center">
              <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mb-3">
                <span className="text-2xl">🚑</span>
              </div>
              <h3 className="text-slate-300 font-bold text-sm font-mono">NO INCOMING EMERGENCY PATIENTS</h3>
              <p className="text-slate-500 text-xs font-mono mt-1 max-w-xs">
                Emergency room command center is on standby. Dispatched ambulances will appear here in real time.
              </p>
            </div>
          )}

        </div>

        {/* RIGHT COLUMN: Live Assistant-Submitted Vitals (7 Cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-md flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-4 bg-green-500 rounded-full" />
                <span className="text-slate-100 font-bold text-base tracking-wide">LIVE PATIENT VITALS TELEMETRY</span>
              </div>
              <div className="flex items-center gap-2 bg-slate-950 px-3 py-1 rounded-full border border-slate-800">
                <div className={`w-2 h-2 rounded-full ${vitals ? 'bg-green-400 animate-pulse' : 'bg-slate-600'}`} />
                <span className="text-xs font-mono text-slate-400">{vitals ? 'TELEMETRY RECEIVED' : 'AWAITING ASSISTANT ENTRY'}</span>
              </div>
            </div>

            {patient ? (
              vitals ? (
                <div className="space-y-6 py-2">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-green-400 text-base">✓</span>
                      <span className="text-xs font-mono font-bold text-slate-200">
                        PARAMEDIC TRIAGE & TELEMETRY TRANSMITTED
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono">
                      <span className={`text-xs px-2.5 py-1 rounded font-bold border ${SEVERITY_COLORS[patient.severity as keyof typeof SEVERITY_COLORS] || SEVERITY_COLORS.critical}`}>
                        SEVERITY: {patient.severity.toUpperCase()}
                      </span>
                      <span className={`text-xs px-2.5 py-1 rounded font-bold border ${SPEC_COLORS[patient.requiredSpecialization] || 'bg-purple-500/20 text-purple-400 border-purple-500/40'}`}>
                        SPECIALTY: {patient.requiredSpecialization.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* 4 Requested Vitals Grid */}
                  <div className="grid grid-cols-2 gap-4">
                    <VitalSign
                      label="HEART RATE"
                      value={`${vitals.heartRate}`}
                      unit="BPM"
                      color={vitals.heartRate > 110 ? '#ef4444' : '#22c55e'}
                    />
                    <VitalSign
                      label="BLOOD PRESSURE"
                      value={vitals.bp}
                      unit="mmHg"
                      color="#a855f7"
                    />
                    <VitalSign
                      label="BODY TEMPERATURE"
                      value={`${vitals.bodyTemp}°C`}
                      unit="CELSIUS"
                      color={vitals.bodyTemp > 38.0 ? '#f59e0b' : '#10b981'}
                    />
                    <VitalSign
                      label="BLOOD GROUP"
                      value={vitals.bloodGroup}
                      unit="DONOR TYPE"
                      color="#f43f5e"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-center py-20 flex flex-col items-center justify-center space-y-3">
                  <div className="w-16 h-16 rounded-full bg-slate-950 border border-amber-500/30 flex items-center justify-center mb-1 shadow-inner">
                    <span className="text-3xl animate-pulse">⏳</span>
                  </div>
                  <h4 className="text-amber-400 text-sm font-bold font-mono tracking-wider">
                    WAITING FOR PARAMEDIC VITALS TRANSMISSION...
                  </h4>
                  <p className="text-slate-400 text-xs font-mono max-w-md leading-relaxed">
                    Ambulance unit is currently en route to the patient location. Live telemetry (Heart Rate, Blood Pressure, Body Temp) will appear here automatically once the paramedic picks up the patient and transmits vitals.
                  </p>
                  <div className="mt-2 bg-slate-950 px-3 py-1.5 rounded border border-slate-800 text-[11px] font-mono text-slate-500">
                    SOS Blood Group Recorded: <span className="text-amber-400 font-bold">{patient.bloodGroup || 'O+'}</span>
                  </div>
                </div>
              )
            ) : (
              <div className="text-center py-24 flex flex-col items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-slate-950 border border-slate-800 flex items-center justify-center mb-4">
                  <span className="text-3xl text-slate-600">📡</span>
                </div>
                <h4 className="text-slate-300 text-sm font-bold font-mono font-bold">TELEMETRY SYSTEM STANDBY</h4>
                <p className="text-slate-500 text-xs font-mono mt-1 max-w-sm">
                  Live vitals (Heart Rate, BP, Body Temp, Blood Group) will display here as soon as the ambulance assistant submits the form.
                </p>
              </div>
            )}
          </div>

          {/* Footer note */}
          <div className="mt-4 pt-4 border-t border-slate-800 flex justify-between items-center text-[10px] font-mono text-slate-500">
            <span>MedRoute AI Telemetry Engine</span>
            <span>Encrypted Direct Pipeline</span>
          </div>
        </div>

      </div>
    </div>
  )
}