import { useEffect, useState, useCallback } from 'react'
import {
  getHospitals,
  getAmbulances,
  dispatch as dispatchApi,
  scorePreview,
  simulateIncident,
  mciDispatch,
  resetAmbulances,
} from '../services/api'
import type {
  Hospital,
  Ambulance,
  DispatchResponse,
  CustomWeights,
  ScoringBreakdown,
} from '../services/api'
import { getSocket } from '../hooks/useSocket'
import StatsBar from '../components/StatsBar'
import MapView from '../components/MapView'
import DispatchForm from '../components/DispatchForm'
import ScoringPanel from '../components/ScoringPanel'
import ActiveIncidentCard from '../components/ActiveIncidentCard'

export default function DispatcherDashboard() {
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [ambulances, setAmbulances] = useState<Ambulance[]>([])
  const [patientLocation, setPatientLocation] = useState<[number, number] | null>(null)
  const [selectedSpecialization, setSelectedSpecialization] = useState('')
  const [selectedSeverity, setSelectedSeverity] = useState('moderate')
  const [customWeights, setCustomWeights] = useState<CustomWeights>({
    travelTime: 0.4,
    bedAvailability: 0.3,
    specialization: 0.2,
    icuAvailable: 0.1,
  })
  const [scores, setScores] = useState<ScoringBreakdown[]>([])
  const [isScoreLoading, setIsScoreLoading] = useState(false)
  const [isDispatching, setIsDispatching] = useState(false)
  const [isDispatched, setIsDispatched] = useState(false)
  const [dispatchResult, setDispatchResult] = useState<DispatchResponse | null>(null)
  const [routePolyline, setRoutePolyline] = useState<[number, number][]>([])
  const [ambulancePositions, setAmbulancePositions] = useState<Record<string, [number, number]>>({})
  const [dispatchedAmbulanceId, setDispatchedAmbulanceId] = useState<string | null>(null)
  const [assignedHospitalId, setAssignedHospitalId] = useState<string | null>(null)
  const [isRerouting, setIsRerouting] = useState(false)
  const [rerouteReason, setRerouteReason] = useState<string | null>(null)
  const [activeIncidents, setActiveIncidents] = useState(0)
  const [mciResults, setMciResults] = useState<any[]>([])

  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Load hospitals and ambulances
  useEffect(() => {
    getHospitals().then((r) => setHospitals(r.data)).catch(() => {})
    getAmbulances().then((r) => setAmbulances(r.data)).catch(() => {})
  }, [])

  const handleResetFleet = async () => {
    try {
      await resetAmbulances()
      const r = await getAmbulances()
      setAmbulances(r.data)
      setErrorMessage(null)
      setIsDispatched(false)
      setDispatchResult(null)
      setRoutePolyline([])
      setActiveIncidents(0)
    } catch (err: any) {
      console.error('Reset fleet failed', err)
    }
  }

  const [isHospitalReached, setIsHospitalReached] = useState(false)

  // Socket setup
  useEffect(() => {
    const socket = getSocket()

    socket.on('ambulance:position', ({ ambulanceId, lat, lng, remainingPolyline }: any) => {
      setAmbulancePositions((prev) => ({ ...prev, [ambulanceId]: [lat, lng] }))
      if (remainingPolyline) {
        setRoutePolyline(remainingPolyline)
      }
    })

    socket.on('dispatch:completed', () => {
      setRoutePolyline([])
      setIsHospitalReached(true)
      getAmbulances().then((r) => setAmbulances(r.data)).catch(() => {})
    })

    socket.on('dispatch:rerouted', ({ newHospitalId, newHospitalName, newHospitalLat, newHospitalLng, newRoute, newEta, reason }: any) => {
      setRoutePolyline(newRoute)
      setAssignedHospitalId(newHospitalId)
      setRerouteReason(reason)
      setIsRerouting(false)
      setDispatchResult((prev) =>
        prev
          ? {
              ...prev,
              assignedHospital: {
                id: newHospitalId,
                name: newHospitalName || prev.assignedHospital.name,
                lat: newHospitalLat || prev.assignedHospital.lat,
                lng: newHospitalLng || prev.assignedHospital.lng,
                address: prev.assignedHospital.address,
              },
              estimatedArrival: newEta || prev.estimatedArrival,
              routePolyline: newRoute,
            }
          : prev
      )
    })

    socket.on('hospital:updated', ({ hospitalId, availableBeds, icuAvailable }: any) => {
      setHospitals((prev) =>
        prev.map((h) =>
          h._id === hospitalId ? { ...h, availableBeds, icuAvailable } : h
        )
      )
    })

    return () => {
      socket.off('ambulance:position')
      socket.off('dispatch:completed')
      socket.off('dispatch:rerouted')
      socket.off('hospital:updated')
    }
  }, [])

  // Live score preview — fires when specialization or weights change
  useEffect(() => {
    if (!selectedSpecialization) {
      setScores([])
      return
    }

    setIsScoreLoading(true)
    const timeout = setTimeout(async () => {
      try {
        const res = await scorePreview({
          requiredSpecialization: selectedSpecialization,
          severity: selectedSeverity,
          customWeights,
        })
        setScores(res.data.scored)
      } catch (err) {
        console.error('Score preview failed', err)
      } finally {
        setIsScoreLoading(false)
      }
    }, 400) // debounce

    return () => clearTimeout(timeout)
  }, [selectedSpecialization, selectedSeverity, customWeights])

  const handleMapClick = useCallback((lat: number, lng: number) => {
    if (isDispatched) return
    setPatientLocation([lat, lng])
  }, [isDispatched])

  const handleDispatch = async (data: {
    patientName: string
    bloodGroup: string
    severity: string
    requiredSpecialization: string
    customWeights: CustomWeights
  }) => {
    if (!patientLocation) return

    setIsDispatching(true)
    setErrorMessage(null)

    // Thinking animation — wait 1.8 seconds before actual call
    await new Promise((r) => setTimeout(r, 1800))

    try {
      const res = await dispatchApi({
        patientName: data.patientName,
        bloodGroup: data.bloodGroup,
        patientLat: patientLocation[0],
        patientLng: patientLocation[1],
        severity: data.severity,
        requiredSpecialization: data.requiredSpecialization,
        customWeights: data.customWeights,
      })

      const result = res.data
      setDispatchResult(result)
      setRoutePolyline(result.routePolyline)
      setDispatchedAmbulanceId(result.assignedAmbulance.id)
      setAssignedHospitalId(result.assignedHospital.id)
      setScores(result.scoringBreakdown)
      setIsDispatched(true)
      setActiveIncidents((prev) => prev + 1)

      // Join socket room for this request
      const socket = getSocket()
      socket.emit('join:request', { requestId: result.requestId })

      // Update ambulances list
      getAmbulances().then((r) => setAmbulances(r.data))
    } catch (err: any) {
      console.error('Dispatch failed', err)
      const detail = err.response?.data?.detail || err.response?.data?.error || err.message || 'Dispatch failed'
      setErrorMessage(detail)
    } finally {
      setIsDispatching(false)
    }
  }

  const handleSimulateIncident = async () => {
    if (!dispatchResult) return
    setIsRerouting(true)
    try {
      const res = await simulateIncident(dispatchResult.requestId)
      if (res.data) {
        setRerouteReason(res.data.reason)
        if (res.data.rerouted && res.data.newHospital) {
          setAssignedHospitalId(res.data.newHospital.id)
        }
      }
    } catch (err) {
      console.error('Simulate incident failed', err)
    } finally {
      setIsRerouting(false)
    }
  }

  const handleMCIDispatch = async (specializations: string[], severity: string) => {
    if (!patientLocation) return
    setIsDispatching(true)
    setErrorMessage(null)
    try {
      const res = await mciDispatch({
        patientLat: patientLocation[0],
        patientLng: patientLocation[1],
        requiredSpecializations: specializations,
        severity,
      })
      setMciResults(res.data.dispatches)
      setActiveIncidents(res.data.dispatches.length)

      // Show all routes
      if (res.data.dispatches.length > 0) {
        setRoutePolyline(res.data.dispatches[0].routePolyline)
      }

      const socket = getSocket()
      res.data.dispatches.forEach((d: any) => {
        socket.emit('join:request', { requestId: d.requestId })
        setDispatchedAmbulanceId(d.assignedAmbulance.id)
      })

      getAmbulances().then((r) => setAmbulances(r.data))
    } catch (err: any) {
      console.error('MCI dispatch failed', err)
      const detail = err.response?.data?.detail || err.response?.data?.error || err.message || 'MCI Dispatch failed'
      setErrorMessage(detail)
    } finally {
      setIsDispatching(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Stats bar */}
      <StatsBar
        hospitals={hospitals}
        ambulances={ambulances}
        activeIncidents={activeIncidents}
      />

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left panel */}
        <div className="w-96 min-w-96 bg-slate-900 border-r border-slate-700 flex flex-col overflow-y-auto p-4 space-y-4">
          {errorMessage && (
            <div className="bg-red-500/10 border border-red-500/30 rounded p-3 text-red-400 text-xs font-mono flex items-center justify-between">
              <span>⚠ {errorMessage}</span>
              <button
                onClick={handleResetFleet}
                className="underline hover:text-red-300 ml-2 font-bold"
              >
                Reset Fleet
              </button>
            </div>
          )}
          {/* Dispatch form */}
          <DispatchForm
            onDispatch={handleDispatch}
            onSpecializationChange={setSelectedSpecialization}
            onSeverityChange={setSelectedSeverity}
            onWeightsChange={setCustomWeights}
            patientLocation={patientLocation}
            isDispatching={isDispatching}
            isDispatched={isDispatched}
            onMCIDispatch={handleMCIDispatch}
          />

          {/* Active incident card */}
          {dispatchResult && (
            <ActiveIncidentCard
              dispatch={dispatchResult}
              severity={selectedSeverity}
              onSimulateIncident={handleSimulateIncident}
              isRerouting={isRerouting}
              rerouteReason={rerouteReason}
              isCompleted={isHospitalReached}
            />
          )}

          {/* MCI results */}
          {mciResults.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 bg-red-400 rounded" />
                <span className="text-red-400 text-xs font-mono tracking-widest">MCI DISPATCHES</span>
              </div>
              {mciResults.map((d, i) => (
                <div key={i} className="bg-slate-800/50 border border-red-500/20 rounded p-3 text-xs font-mono space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">PATIENT {i + 1}</span>
                    <span className="text-red-400 uppercase">{d.specialization}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">AMBULANCE</span>
                    <span className="text-blue-400">{d.assignedAmbulance.vehicleNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">HOSPITAL</span>
                    <span className="text-green-400 truncate max-w-32">{d.assignedHospital.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">ETA</span>
                    <span className="text-white">{d.estimatedArrival} min</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Scoring panel */}
          <ScoringPanel
            scores={scores}
            selectedHospitalId={assignedHospitalId}
            isDispatched={isDispatched}
            isLoading={isScoreLoading}
          />
        </div>

        {/* Right panel — map */}
        <div className="flex-1 relative">
          <MapView
            hospitals={hospitals}
            ambulances={ambulances}
            patientLocation={patientLocation}
            routePolyline={routePolyline}
            selectedSpecialization={selectedSpecialization}
            onMapClick={handleMapClick}
            ambulancePositions={ambulancePositions}
            dispatchedAmbulanceId={dispatchedAmbulanceId}
            assignedHospitalId={assignedHospitalId}
          />

          {/* Map overlay hint */}
          {!patientLocation && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-slate-900/90 border border-slate-600 rounded-full px-4 py-2 text-xs text-slate-400 font-mono pointer-events-none">
              Click on the map to set patient location
            </div>
          )}
        </div>
      </div>
    </div>
  )
}