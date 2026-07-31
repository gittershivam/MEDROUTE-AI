import axios from 'axios'

const BASE_URL = 'http://localhost:5000/api'

export const api = axios.create({
  baseURL: BASE_URL,
})

// Types
export interface Hospital {
  _id: string
  name: string
  lat: number
  lng: number
  address: string
  specializations: string[]
  totalBeds: number
  availableBeds: number
  icuAvailable: boolean
  contactNumber: string
}

export interface Ambulance {
  _id: string
  vehicleNumber: string
  driverName: string
  lat: number
  lng: number
  status: 'available' | 'dispatched' | 'returning'
  currentRequestId: string | null
}

export interface ScoringBreakdown {
  hospitalId: string
  hospitalName: string
  travelTimeScore: number
  bedScore: number
  specializationScore: number
  icuScore: number
  finalScore: number
  travelTimeMinutes: number
}

export interface DispatchResponse {
  requestId: string
  patientName?: string
  bloodGroup?: string
  assignedAmbulance: { id: string; vehicleNumber: string; driverName: string }
  assignedHospital: { id: string; name: string; lat: number; lng: number; address: string }
  estimatedArrival: number
  scoringBreakdown: ScoringBreakdown[]
  routePolyline: [number, number][]
}

export interface CustomWeights {
  travelTime: number
  bedAvailability: number
  specialization: number
  icuAvailable: number
}

// API calls
export const getHospitals = () => api.get<Hospital[]>('/hospitals')
export const getAmbulances = () => api.get<Ambulance[]>('/ambulances')

export const dispatch = (data: {
  patientName: string
  bloodGroup?: string
  patientLat: number
  patientLng: number
  severity: string
  requiredSpecialization: string
  customWeights?: CustomWeights
}) => api.post<DispatchResponse>('/dispatch', data)

export const scorePreview = (data: {
  ambulanceLat?: number
  ambulanceLng?: number
  requiredSpecialization: string
  severity: string
  customWeights?: CustomWeights
}) => api.post<{ scored: ScoringBreakdown[] }>('/hospitals/score-preview', data)

export const simulateIncident = (requestId: string) =>
  api.post('/dispatch/simulate-incident', { requestId })

export const updateBeds = (hospitalId: string, availableBeds: number, icuAvailable: boolean) =>
  api.post('/admin/update-beds', { hospitalId, availableBeds, icuAvailable })

export const mciDispatch = (data: {
  patientLat: number
  patientLng: number
  requiredSpecializations: string[]
  severity: string
}) => api.post('/dispatch/mci', data)

export const resetAmbulances = () => api.post('/admin/reset-ambulances')

export const getTrackingDetails = (requestId: string) =>
  api.get<{
    requestId: string
    patientName: string
    severity: string
    requiredSpecialization: string
    status: string
    estimatedArrival: number
    routePolyline: [number, number][]
    assignedAmbulance: {
      id: string
      vehicleNumber: string
      driverName: string
      contactNumber: string
      lat: number
      lng: number
    } | null
    assignedHospital: {
      id: string
      name: string
      address: string
      contactNumber?: string
      lat: number
      lng: number
    } | null
  }>(`/dispatch/track/${requestId}`)

export const getIncomingPatients = (hospitalId: string) =>
  api.get<Array<{
    _id: string
    patientName: string
    bloodGroup?: string
    severity: string
    requiredSpecialization: string
    status: string
    estimatedArrival: number
    routePolyline: [number, number][]
    assignedAmbulanceId: {
      _id: string
      vehicleNumber: string
      driverName: string
      contactNumber?: string
      lat: number
      lng: number
    } | null
    vitals?: {
      heartRate: number
      bp: string
      bodyTemp: number
      bloodGroup: string
    }
  }>>(`/hospitals/${hospitalId}/incoming`)

export const updateVitals = (data: {
  requestId: string
  heartRate: number
  bp: string
  bodyTemp: number
  bloodGroup: string
  severity?: string
  requiredSpecialization?: string
}) => api.post('/dispatch/update-vitals', data)