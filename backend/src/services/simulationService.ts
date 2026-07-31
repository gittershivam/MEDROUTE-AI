import Ambulance from '../models/Ambulance';
import { emitAmbulancePosition } from '../sockets';

// Track active simulations so we can stop/reset on reroute
const activeSimulations = new Map<string, NodeJS.Timeout>();

/**
 * Starts moving an ambulance along a route polyline.
 * Emits ambulance:position every 1.5 seconds.
 * Automatically stops and resets ambulance status when destination reached.
 */
export function startAmbulanceSimulation(
  requestId: string,
  ambulanceId: string,
  polyline: [number, number][],
  pickupStepCount?: number
) {
  // Stop any existing simulation for this request
  stopSimulation(requestId);

  if (!polyline.length) return;

  let step = 0;
  const targetPickupStep = pickupStepCount && pickupStepCount > 0
    ? pickupStepCount
    : Math.max(1, Math.floor(polyline.length / 2));

  // Move every 1.5 seconds — covers the route in polyline.length * 1.5 seconds
  const INTERVAL_MS = 1500;

  const interval = setInterval(async () => {
    if (step >= polyline.length) {
      // Reached hospital destination
      stopSimulation(requestId);
      await Ambulance.findByIdAndUpdate(ambulanceId, {
        status: 'returning',
        currentRequestId: null,
        lat: polyline[polyline.length - 1][0],
        lng: polyline[polyline.length - 1][1],
      });

      try {
        const EmergencyRequest = (await import('../models/EmergencyRequest')).default;
        const Hospital = (await import('../models/Hospital')).default;
        const { emitDispatchCompleted, emitHospitalArrival } = await import('../sockets');

        const request = await EmergencyRequest.findByIdAndUpdate(
          requestId,
          { status: 'completed' },
          { new: true }
        );

        let hospitalName = 'Hospital';
        if (request && request.assignedHospitalId) {
          const hospital = await Hospital.findById(request.assignedHospitalId);
          if (hospital) hospitalName = hospital.name;
          emitHospitalArrival(request.assignedHospitalId.toString(), requestId);
        }

        emitDispatchCompleted(requestId, ambulanceId, hospitalName);
      } catch (err: any) {
        console.error('Error completing emergency request:', err.message);
      }

      console.log(`Ambulance ${ambulanceId} reached destination for request ${requestId}. Returning to base...`);
      setTimeout(async () => {
        await Ambulance.findByIdAndUpdate(ambulanceId, { status: 'available' });
        console.log(`Ambulance ${ambulanceId} is now available again.`);
      }, 4000);
      return;
    }

    if (step === targetPickupStep) {
      try {
        const EmergencyRequest = (await import('../models/EmergencyRequest')).default;
        const request = await EmergencyRequest.findByIdAndUpdate(
          requestId,
          { status: 'in-transit' },
          { new: true }
        );
        const { getIO } = await import('../sockets');
        if (getIO()) {
          getIO().to(`request:${requestId}`).emit('ambulance:patient-reached', { requestId });
          if (request?.assignedHospitalId) {
            getIO().to(`hospital:${request.assignedHospitalId}`).emit('ambulance:patient-reached', { requestId });
          }
        }
        console.log(`Ambulance reached patient location at step ${step} for request ${requestId}. Patient picked up.`);
      } catch (err: any) {
        console.error('Error updating patient reached status:', err.message);
      }
    }

    const [lat, lng] = polyline[step];
    const remainingPolyline = polyline.slice(step);

    // Update ambulance position in DB
    await Ambulance.findByIdAndUpdate(ambulanceId, { lat, lng });

    // Emit to all clients watching this request with remaining polyline so trail vanishes behind ambulance
    emitAmbulancePosition(requestId, ambulanceId, lat, lng, remainingPolyline);

    step++;
  }, INTERVAL_MS);

  activeSimulations.set(requestId, interval);
  console.log(`Simulation started for request ${requestId} — ${polyline.length} steps`);
}

/**
 * Stop a simulation (called on reroute or completion).
 */
export function stopSimulation(requestId: string) {
  const existing = activeSimulations.get(requestId);
  if (existing) {
    clearInterval(existing);
    activeSimulations.delete(requestId);
    console.log(`Simulation stopped for request ${requestId}`);
  }
}

/**
 * Restart simulation along a new route (called after reroute).
 */
export function rerouteSimulation(
  requestId: string,
  ambulanceId: string,
  newPolyline: [number, number][]
) {
  console.log(`Rerouting simulation for request ${requestId}`);
  startAmbulanceSimulation(requestId, ambulanceId, newPolyline);
}
