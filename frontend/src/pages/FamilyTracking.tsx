import { useEffect, useState, useRef } from 'react'
import { useParams } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { getSocket } from '../hooks/useSocket'
import { getTrackingDetails } from '../services/api'

export default function FamilyTracking() {
  const { requestId } = useParams<{ requestId: string }>()
  const mapRef = useRef<L.Map | null>(null)
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const ambulanceMarkerRef = useRef<L.Marker | null>(null)
  const hospitalMarkerRef = useRef<L.Marker | null>(null)
  const routeLayerRef = useRef<L.Polyline | null>(null)
  const [eta, setEta] = useState(0)
  const [hospitalName, setHospitalName] = useState('')
  const [ambulanceNumber, setAmbulanceNumber] = useState('')
  const [driverName, setDriverName] = useState('')
  const [assistantPhone, setAssistantPhone] = useState('')
  const [status, setStatus] = useState<'waiting' | 'dispatched' | 'rerouted' | 'arriving' | 'completed'>('dispatched')
  const [toast, setToast] = useState<string | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)

  useEffect(() => {
    if (secondsLeft <= 0 || status === 'completed') return
    const interval = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1))
      if (secondsLeft < 180) setStatus('arriving')
    }, 1000)
    return () => clearInterval(interval)
  }, [secondsLeft, status])

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0')
    const s = (secs % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  }

  // Init map
  useEffect(() => {
    if (mapRef.current || !mapContainerRef.current) return
    const map = L.map(mapContainerRef.current, {
      center: [23.2599, 77.4126],
      zoom: 13,
      zoomControl: false,
    })
    L.tileLayer(
      'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png',
      { attribution: '© Stadia Maps © OpenStreetMap', maxZoom: 18 }
    ).addTo(map)
    mapRef.current = map
  }, [])

  // Initial API fetch for immediate data display
  useEffect(() => {
    if (!requestId) return
    getTrackingDetails(requestId)
      .then((res) => {
        const data = res.data
        if (data.assignedHospital) setHospitalName(data.assignedHospital.name)
        if (data.assignedAmbulance) {
          setAmbulanceNumber(data.assignedAmbulance.vehicleNumber)
          setDriverName(data.assignedAmbulance.driverName)
          setAssistantPhone(data.assignedAmbulance.contactNumber || '+91 98260 12345')
        }
        if (data.estimatedArrival) {
          setEta(data.estimatedArrival)
          setSecondsLeft(data.estimatedArrival * 60)
        }
        if (data.status === 'completed') {
          setStatus('completed')
          setSecondsLeft(0)
        } else {
          setStatus('dispatched')
        }
        if (data.routePolyline && data.routePolyline.length > 0 && mapRef.current) {
          if (routeLayerRef.current) routeLayerRef.current.remove()
          routeLayerRef.current = L.polyline(data.routePolyline, {
            color: '#f97316',
            weight: 4,
            dashArray: '8,4',
          }).addTo(mapRef.current)
        }
      })
      .catch((err) => {
        console.error('Failed to load tracking details:', err)
      })
  }, [requestId])

  // Socket
  useEffect(() => {
    if (!requestId) return
    const socket = getSocket()
    socket.emit('join:request', { requestId })

    socket.on('notification:family', (data: any) => {
      if (data.hospitalName) setHospitalName(data.hospitalName)
      if (data.ambulanceNumber) setAmbulanceNumber(data.ambulanceNumber)
      if (data.assistantPhone) setAssistantPhone(data.assistantPhone)
      if (data.eta) {
        setEta(data.eta)
        setSecondsLeft(data.eta * 60)
      }
      setStatus('dispatched')
    })

    socket.on('ambulance:position', (data: any) => {
      if (!mapRef.current) return
      const pos: [number, number] = [data.lat, data.lng]

      if (data.remainingPolyline && data.remainingPolyline.length > 0) {
        if (routeLayerRef.current) routeLayerRef.current.remove()
        routeLayerRef.current = L.polyline(data.remainingPolyline, {
          color: '#f97316',
          weight: 4,
          dashArray: '8,4',
        }).addTo(mapRef.current)
      }

      if (ambulanceMarkerRef.current) {
        ambulanceMarkerRef.current.setLatLng(pos)
      } else {
        ambulanceMarkerRef.current = L.marker(pos, {
          icon: L.divIcon({
            className: '',
            html: `<div style="width:36px;height:36px;background:#f97316;border:3px solid #fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 0 12px #f9731688;">🚑</div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 18],
          }),
        }).addTo(mapRef.current)
      }
      mapRef.current.panTo(pos)
    })

    socket.on('dispatch:completed', (data: any) => {
      setStatus('completed')
      setSecondsLeft(0)
      setToast('Ambulance has reached the hospital! Patient delivered safely.')
      if (data?.hospitalName) setHospitalName(data.hospitalName)
      if (routeLayerRef.current) {
        routeLayerRef.current.remove()
        routeLayerRef.current = null
      }
    })

    socket.on('dispatch:rerouted', (data: any) => {
      setStatus('rerouted')
      if (data.newHospitalName) setHospitalName(data.newHospitalName)
      if (data.newEta) {
        setEta(data.newEta)
        setSecondsLeft(data.newEta * 60)
      }
      setToast(data.reason || `Ambulance Rerouted to ${data.newHospitalName || 'Specialty Hospital'}`)
      setTimeout(() => setToast(null), 5000)

      if (data.newRoute && data.newRoute.length > 0 && mapRef.current) {
        if (routeLayerRef.current) routeLayerRef.current.remove()
        routeLayerRef.current = L.polyline(data.newRoute, {
          color: '#f97316',
          weight: 4,
          dashArray: '8,4',
        }).addTo(mapRef.current)
      }

      if (data.newHospitalLat && data.newHospitalLng && mapRef.current) {
        const hospitalPos: [number, number] = [data.newHospitalLat, data.newHospitalLng]
        if (hospitalMarkerRef.current) {
          hospitalMarkerRef.current.setLatLng(hospitalPos)
        } else {
          hospitalMarkerRef.current = L.marker(hospitalPos, {
            icon: L.divIcon({
              className: '',
              html: `<div style="width:32px;height:32px;background:#22c55e;border:3px solid #fff;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 0 12px #22c55e88;">🏥</div>`,
              iconSize: [32, 32],
              iconAnchor: [16, 16],
            }),
          }).addTo(mapRef.current)
        }
      }
    })

    return () => {
      socket.off('notification:family')
      socket.off('ambulance:position')
      socket.off('dispatch:completed')
      socket.off('dispatch:rerouted')
    }
  }, [requestId])

  const statusConfig = {
    waiting: { color: 'text-slate-400', label: 'Connecting to dispatch...', bg: 'border-slate-600' },
    dispatched: { color: 'text-blue-400', label: 'Ambulance Dispatched — En Route', bg: 'border-blue-500/50' },
    rerouted: { color: 'text-amber-400', label: 'Route Updated Due to Traffic', bg: 'border-amber-500/50' },
    arriving: { color: 'text-green-400', label: 'Ambulance Arriving Soon!', bg: 'border-green-500/50' },
    completed: { color: 'text-green-400', label: '✓ Hospital Reached — Patient Delivered Safely', bg: 'border-green-500/80 bg-green-500/10' },
  }

  const current = statusConfig[status]

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Header */}
      <div className="bg-slate-900 border-b border-slate-700 px-6 py-4">
        <div className="flex items-center gap-3 mb-1">
          <div className={`w-2 h-2 rounded-full ${status === 'completed' ? 'bg-green-400' : 'bg-blue-400'} animate-pulse`} />
          <span className="text-xs font-mono text-slate-400 tracking-widest">MEDROUTE AI — LIVE FAMILY TRACKING</span>
        </div>
        <h1 className="text-xl font-bold">Your loved one is in safe hands</h1>
      </div>

      {/* Toast */}
      {toast && (
        <div className="mx-6 mt-4 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-amber-400">⚠</span>
            <span className="text-amber-400 text-sm font-mono">{toast}</span>
          </div>
        </div>
      )}

      {/* Status banner */}
      <div className={`mx-6 mt-4 border rounded-lg px-4 py-3 ${current.bg}`}>
        <p className={`text-sm font-mono font-bold ${current.color}`}>{current.label}</p>
      </div>

      {/* Info cards - 4 Grid Layout for immediate details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mx-6 mt-4">
        {/* TIME LEFT / ETA */}
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 text-center">
          <div className="text-slate-500 text-xs font-mono mb-1">TIME REMAINING</div>
          <div className={`text-2xl font-bold font-mono ${status === 'completed' ? 'text-green-400' : secondsLeft < 180 ? 'text-red-400 animate-pulse' : 'text-white'}`}>
            {status === 'completed' ? '00:00' : formatTime(secondsLeft)}
          </div>
          {eta > 0 && <div className="text-slate-500 text-[10px] font-mono mt-1">({eta} min estimated total)</div>}
        </div>

        {/* AMBULANCE & DRIVER */}
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 text-center">
          <div className="text-slate-500 text-xs font-mono mb-1">AMBULANCE VEHICLE</div>
          <div className="text-blue-400 font-bold font-mono text-base truncate">{ambulanceNumber || 'MP04-AB-0011'}</div>
          {driverName && <div className="text-slate-400 text-[11px] font-mono mt-0.5">Driver: {driverName}</div>}
        </div>

        {/* ASSISTANT / DRIVER CONTACT */}
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 text-center flex flex-col justify-between">
          <div>
            <div className="text-slate-500 text-xs font-mono mb-1">ASSISTANT CONTACT</div>
            <div className="text-amber-400 font-bold font-mono text-sm truncate">{assistantPhone || '+91 98260 12345'}</div>
          </div>
          {assistantPhone && (
            <a
              href={`tel:${assistantPhone.replace(/\s+/g, '')}`}
              className="mt-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-amber-400 text-xs font-mono py-1 px-2 rounded block transition-colors"
            >
              📞 Call Assistant
            </a>
          )}
        </div>

        {/* DESTINATION HOSPITAL */}
        <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 text-center">
          <div className="text-slate-500 text-xs font-mono mb-1">DESTINATION HOSPITAL</div>
          <div className="text-green-400 font-bold font-mono text-xs truncate max-w-full">{hospitalName || 'Hamidia Hospital'}</div>
          <div className="text-slate-500 text-[10px] font-mono mt-1">Direct Emergency Admission</div>
        </div>
      </div>

      {/* Map */}
      <div className="flex-1 mx-6 mt-4 mb-6 rounded-lg overflow-hidden border border-slate-700 min-h-96">
        <div ref={mapContainerRef} style={{ width: '100%', height: '100%', minHeight: '400px' }} />
      </div>
    </div>
  )
}