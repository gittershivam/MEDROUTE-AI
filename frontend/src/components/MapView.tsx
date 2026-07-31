import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Hospital, Ambulance } from '../services/api'

interface Props {
  hospitals: Hospital[]
  ambulances: Ambulance[]
  patientLocation: [number, number] | null
  routePolyline: [number, number][]
  selectedSpecialization: string
  onMapClick: (lat: number, lng: number) => void
  ambulancePositions: Record<string, [number, number]>
  dispatchedAmbulanceId: string | null
  assignedHospitalId: string | null
}

const BHOPAL_CENTER: [number, number] = [23.2599, 77.4126]

const ambulanceIcon = (dispatched: boolean) =>
  L.divIcon({
    className: '',
    html: `<div style="
      width:32px;height:32px;
      background:${dispatched ? '#f97316' : '#3b82f6'};
      border:2px solid ${dispatched ? '#ea580c' : '#2563eb'};
      border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);
      display:flex;align-items:center;justify-content:center;
      box-shadow: 0 0 8px ${dispatched ? '#f97316' : '#3b82f6'}88;
    ">
      <span style="transform:rotate(45deg);font-size:14px;">🚑</span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
  })

const hospitalIcon = (available: boolean, selected: boolean, dimmed: boolean) =>
  L.divIcon({
    className: '',
    html: `<div style="
      width:28px;height:28px;
      background:${available ? '#22c55e' : '#ef4444'};
      border:2px solid ${selected ? '#ffffff' : available ? '#16a34a' : '#dc2626'};
      border-radius:4px;
      display:flex;align-items:center;justify-content:center;
      font-size:14px;
      opacity:${dimmed ? 0.3 : 1};
      box-shadow: 0 0 ${selected ? '12px' : '4px'} ${available ? '#22c55e' : '#ef4444'}88;
      transition: all 0.3s;
    ">🏥</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })

const patientIcon = () =>
  L.divIcon({
    className: '',
    html: `<div style="
      width:20px;height:20px;
      background:#ef4444;
      border:3px solid #ffffff;
      border-radius:50%;
      box-shadow: 0 0 12px #ef444488;
      animation: pulse 1s infinite;
    "></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  })

export default function MapView({
  hospitals,
  ambulances,
  patientLocation,
  routePolyline,
  selectedSpecialization,
  onMapClick,
  ambulancePositions,
  dispatchedAmbulanceId,
  assignedHospitalId,
}: Props) {
  const mapRef = useRef<L.Map | null>(null)
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const hospitalMarkersRef = useRef<Record<string, L.Marker>>({})
  const ambulanceMarkersRef = useRef<Record<string, L.Marker>>({})
  const patientMarkerRef = useRef<L.Marker | null>(null)
  const routeLayerRef = useRef<L.Polyline | null>(null)

  // Init map
  useEffect(() => {
    if (mapRef.current || !mapContainerRef.current) return

    const map = L.map(mapContainerRef.current, {
      center: BHOPAL_CENTER,
      zoom: 13,
      zoomControl: true,
    })

    // Dark map tiles from Stadia
    L.tileLayer(
      'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png',
      {
        attribution: '© Stadia Maps © OpenMapTiles © OpenStreetMap',
        maxZoom: 18,
      }
    ).addTo(map)

    map.on('click', (e) => {
      onMapClick(e.latlng.lat, e.latlng.lng)
    })

    mapRef.current = map
  }, [])

  // Update hospital markers
  useEffect(() => {
    if (!mapRef.current) return
    const map = mapRef.current

    // Remove old markers
    Object.values(hospitalMarkersRef.current).forEach((m) => m.remove())
    hospitalMarkersRef.current = {}

    hospitals.forEach((h) => {
      const hasSpec =
        !selectedSpecialization ||
        h.specializations.includes(selectedSpecialization)
      const isAssigned = h._id === assignedHospitalId
      const available = h.availableBeds > 0

      const marker = L.marker([h.lat, h.lng], {
        icon: hospitalIcon(available, isAssigned, !hasSpec && !!selectedSpecialization),
      })

      marker.bindPopup(`
        <div style="background:#1e293b;color:#f1f5f9;padding:12px;border-radius:8px;min-width:180px;">
          <div style="font-weight:bold;font-size:14px;margin-bottom:8px;">${h.name}</div>
          <div style="font-size:12px;margin-bottom:4px;">🛏 Beds: <b>${h.availableBeds}/${h.totalBeds}</b></div>
          <div style="font-size:12px;margin-bottom:4px;">🏥 ICU: <b>${h.icuAvailable ? '✅ Available' : '❌ Full'}</b></div>
          <div style="font-size:12px;margin-bottom:6px;">📍 ${h.address}</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${h.specializations.map((s) => `<span style="background:#334155;padding:2px 6px;border-radius:4px;font-size:10px;">${s}</span>`).join('')}
          </div>
        </div>
      `, { className: 'custom-popup' })

      marker.addTo(map)
      hospitalMarkersRef.current[h._id] = marker
    })
  }, [hospitals, selectedSpecialization, assignedHospitalId])

  // Update ambulance markers
  useEffect(() => {
    if (!mapRef.current) return

    ambulances.forEach((a) => {
      const position = ambulancePositions[a._id] || [a.lat, a.lng]
      const dispatched = a._id === dispatchedAmbulanceId

      if (ambulanceMarkersRef.current[a._id]) {
        ambulanceMarkersRef.current[a._id].setLatLng(position)
        ambulanceMarkersRef.current[a._id].setIcon(ambulanceIcon(dispatched))
      } else {
        const marker = L.marker(position, { icon: ambulanceIcon(dispatched) })
        marker.bindPopup(`
          <div style="background:#1e293b;color:#f1f5f9;padding:10px;border-radius:8px;">
            <div style="font-weight:bold;">${a.vehicleNumber}</div>
            <div style="font-size:12px;">Driver: ${a.driverName}</div>
            <div style="font-size:12px;">Status: ${a.status}</div>
          </div>
        `, { className: 'custom-popup' })
        marker.addTo(mapRef.current!)
        ambulanceMarkersRef.current[a._id] = marker
      }
    })
  }, [ambulances, ambulancePositions, dispatchedAmbulanceId])

  // Update patient marker
  useEffect(() => {
    if (!mapRef.current) return

    if (patientMarkerRef.current) {
      patientMarkerRef.current.remove()
      patientMarkerRef.current = null
    }

    if (patientLocation) {
      patientMarkerRef.current = L.marker(patientLocation, {
        icon: patientIcon(),
      })
        .bindPopup('<div style="background:#1e293b;color:#f1f5f9;padding:8px;border-radius:8px;">📍 Patient Location</div>')
        .addTo(mapRef.current)
    }
  }, [patientLocation])

  // Draw route polyline
  useEffect(() => {
    if (!mapRef.current) return

    if (routeLayerRef.current) {
      routeLayerRef.current.remove()
      routeLayerRef.current = null
    }

    if (routePolyline.length > 0) {
      routeLayerRef.current = L.polyline(routePolyline, {
        color: '#3b82f6',
        weight: 4,
        opacity: 0.8,
        dashArray: '8, 4',
      }).addTo(mapRef.current)
    }
  }, [routePolyline])

  return (
    <div
      ref={mapContainerRef}
      style={{ width: '100%', height: '100%', borderRadius: '8px' }}
    />
  )
}