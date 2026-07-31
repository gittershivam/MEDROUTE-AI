import { useEffect, useState } from 'react'
import type { Hospital, Ambulance } from '../services/api'

interface Props {
  hospitals: Hospital[]
  ambulances: Ambulance[]
  activeIncidents: number
}

export default function StatsBar({ hospitals, ambulances, activeIncidents }: Props) {
  const [time, setTime] = useState(new Date())

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  const availableAmbulances = ambulances.filter((a) => a.status === 'available').length
  const hospitalsOnline = hospitals.length
  const hospitalsWithBeds = hospitals.filter((h) => h.availableBeds > 0).length

  return (
    <div className="w-full bg-slate-900 border-b border-slate-700 px-6 py-2 flex items-center justify-between text-xs font-mono">
      {/* Left — system status */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-green-400 font-bold tracking-widest">SYSTEM ONLINE</span>
        </div>
        <span className="text-slate-500">|</span>
        <span className="text-slate-400">MedRoute AI v1.0</span>
      </div>

      {/* Center — live stats */}
      <div className="flex items-center gap-8">
        <div className="flex items-center gap-2">
          <span className="text-slate-500">AMBULANCES</span>
          <span className="text-blue-400 font-bold text-sm">{availableAmbulances}</span>
          <span className="text-slate-600">/ {ambulances.length}</span>
          <span className="text-slate-500">AVAILABLE</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-500">ACTIVE INCIDENTS</span>
          <span className={`font-bold text-sm ${activeIncidents > 0 ? 'text-red-400' : 'text-green-400'}`}>
            {activeIncidents}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-500">HOSPITALS</span>
          <span className="text-green-400 font-bold text-sm">{hospitalsWithBeds}</span>
          <span className="text-slate-600">/ {hospitalsOnline}</span>
          <span className="text-slate-500">WITH BEDS</span>
        </div>
      </div>

      {/* Right — clock */}
      <div className="flex items-center gap-3">
        <span className="text-slate-500">
          {time.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
        </span>
        <span className="text-white font-bold text-sm tracking-widest">
          {time.toLocaleTimeString('en-IN', { hour12: false })}
        </span>
      </div>
    </div>
  )
}