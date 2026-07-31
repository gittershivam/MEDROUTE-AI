import { Router, Request, Response } from 'express';
import Hospital from '../models/Hospital';
import Ambulance from '../models/Ambulance';
import EmergencyRequest from '../models/EmergencyRequest';
import { getTravelTimes, getTravelTimesFromOrigins, getRoutePolyline } from '../services/mapsService';
import { scoreHospitals } from '../services/scoringEngine';
import {
  emitDispatchAssigned,
  emitFamilyNotification,
  emitDispatchRerouted,
  emitHospitalNotification,
  emitHospitalReroutedAway,
  emitVitalsUpdated,
} from '../sockets';
import { startAmbulanceSimulation } from '../services/simulationService';

const router = Router();


// POST /api/dispatch — main dispatch endpoint
router.post('/', async (req: Request, res: Response) => {
  try {
   const { patientName, bloodGroup, patientLat, patientLng, severity, requiredSpecialization, customWeights } = req.body;

    if (!patientName || !patientLat || !patientLng || !severity || !requiredSpecialization) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // 1. Find nearest available ambulance
    let availableAmbulances = await Ambulance.find({ status: 'available' });
    if (!availableAmbulances.length) {
      // Fallback: reset returning ambulances to available if fleet is empty
      await Ambulance.updateMany({ status: 'returning' }, { status: 'available' });
      availableAmbulances = await Ambulance.find({ status: 'available' });
    }
    if (!availableAmbulances.length) {
      // Emergency fallback for demo: reset all ambulances
      await Ambulance.updateMany({}, { status: 'available', currentRequestId: null });
      availableAmbulances = await Ambulance.find({ status: 'available' });
    }
    if (!availableAmbulances.length) {
      return res.status(503).json({ error: 'No ambulances available in fleet' });
    }

    // Pick best ambulance by driving travel time from Ambulance -> Patient
    const ambulanceTravelTimes = await getTravelTimesFromOrigins(
      availableAmbulances.map((a) => ({ lat: a.lat, lng: a.lng })),
      patientLat,
      patientLng
    );

    const bestAmbulanceIdx = ambulanceTravelTimes.reduce(
      (bestIdx, time, idx) => (time < ambulanceTravelTimes[bestIdx] ? idx : bestIdx),
      0
    );
    const bestAmbulance = availableAmbulances[bestAmbulanceIdx];
    const ambulanceToPatientTime = ambulanceTravelTimes[bestAmbulanceIdx] === Infinity ? 0 : ambulanceTravelTimes[bestAmbulanceIdx];

    // 2. Get all hospitals and travel times from Patient Location to hospitals
    const hospitals = await Hospital.find();
    if (!hospitals.length) {
      return res.status(503).json({ error: 'No hospitals in database' });
    }

    const patientToHospitalTimes = await getTravelTimes(
      patientLat,
      patientLng,
      hospitals.map((h) => ({ lat: h.lat, lng: h.lng }))
    );

    // Total journey time for patient = Pickup Time (Ambulance->Patient) + Transport Time (Patient->Hospital)
    const totalJourneyTimes = patientToHospitalTimes.map(
      (t) => (t === Infinity ? Infinity : t + ambulanceToPatientTime)
    );

    // 3. Run scoring engine based on total journey travel times & weighted criteria
    const scored = scoreHospitals(
      requiredSpecialization,
      hospitals,
      totalJourneyTimes,
      severity,
      customWeights
    );
    if (!scored.length) {
      return res.status(503).json({ error: 'No suitable hospitals found' });
    }

    const winner = scored[0];
    const winnerHospital = winner.hospital;
    const patientToHospitalTime = winner.breakdown.travelTimeMinutes;
    const estimatedArrival = ambulanceToPatientTime + patientToHospitalTime;

    // 4. Get two-leg route polyline: Ambulance -> Patient -> Hospital
    const pickupRoute = await getRoutePolyline(
      bestAmbulance.lat,
      bestAmbulance.lng,
      patientLat,
      patientLng
    );

    const transportRoute = await getRoutePolyline(
      patientLat,
      patientLng,
      winnerHospital.lat,
      winnerHospital.lng
    );

    const routePolyline = [...pickupRoute, ...transportRoute];

    // 5. Save emergency request to DB
    const emergencyRequest = await EmergencyRequest.create({
      patientName,
      bloodGroup: bloodGroup || 'O+',
      patientLat,
      patientLng,
      severity,
      requiredSpecialization,
      status: 'assigned',
      assignedAmbulanceId: bestAmbulance._id,
      assignedHospitalId: winnerHospital._id,
      scoringBreakdown: scored.map((s) => s.breakdown),
      estimatedArrival,
      routePolyline,
    });

    // 6. Update ambulance status
    await Ambulance.findByIdAndUpdate(bestAmbulance._id, {
      status: 'dispatched',
      currentRequestId: emergencyRequest._id,
    });

    // 7. Emit socket events
    emitDispatchAssigned(
      emergencyRequest._id.toString(),
      bestAmbulance._id.toString(),
      winnerHospital._id.toString(),
      estimatedArrival
    );

    emitFamilyNotification(
      emergencyRequest._id.toString(),
      `Ambulance dispatched — ETA ${estimatedArrival} minutes`,
      estimatedArrival,
      winnerHospital.name,
      bestAmbulance.vehicleNumber,
      bestAmbulance.contactNumber || '+91 98260 12345'
    );

    emitHospitalNotification(winnerHospital._id.toString(), {
      requestId: emergencyRequest._id,
      patientName,
      bloodGroup: bloodGroup || 'O+',
      severity,
      requiredSpecialization,
      ambulanceNumber: bestAmbulance.vehicleNumber,
      driverName: bestAmbulance.driverName,
      assistantPhone: bestAmbulance.contactNumber || '+91 98260 12345',
      eta: estimatedArrival,
      routePolyline,
    });

    // 8. Start ambulance simulation (moves marker along route)
    startAmbulanceSimulation(
      emergencyRequest._id.toString(),
      bestAmbulance._id.toString(),
      routePolyline,
      pickupRoute.length
    );

    // 9. Return full response
    res.json({
      requestId: emergencyRequest._id,
      patientName,
      bloodGroup: bloodGroup || 'O+',
      assignedAmbulance: {
        id: bestAmbulance._id,
        vehicleNumber: bestAmbulance.vehicleNumber,
        driverName: bestAmbulance.driverName,
      },
      assignedHospital: {
        id: winnerHospital._id,
        name: winnerHospital.name,
        lat: winnerHospital.lat,
        lng: winnerHospital.lng,
        address: winnerHospital.address,
      },
      estimatedArrival,
      scoringBreakdown: scored.map((s) => s.breakdown),
      routePolyline,
    });
  } catch (err: any) {
    console.error('Dispatch error:', err.message);
    res.status(500).json({ error: 'Dispatch failed', detail: err.message });
  }
});

// POST /api/dispatch/simulate-incident — re-routing demo trigger
router.post('/simulate-incident', async (req: Request, res: Response) => {
  try {
    const { requestId ,
  severity,
  customWeights } = req.body;
    if (!requestId) return res.status(400).json({ error: 'requestId required' });

    const request = await EmergencyRequest.findById(requestId);
    if (!request) return res.status(404).json({ error: 'Request not found' });

    const ambulance = await Ambulance.findById(request.assignedAmbulanceId);
    if (!ambulance) return res.status(404).json({ error: 'Ambulance not found' });

    const hospitals = await Hospital.find();

    // Get travel times from patient location to hospitals, inflate current hospital's time by 50%
    const travelTimes = await getTravelTimes(
      request.patientLat,
      request.patientLng,
      hospitals.map((h) => ({ lat: h.lat, lng: h.lng }))
    );

    const currentHospitalIdx = hospitals.findIndex(
      (h) => h._id.toString() === request.assignedHospitalId?.toString()
    );

    // Inflate current route time by 50%
    if (currentHospitalIdx !== -1) {
      travelTimes[currentHospitalIdx] = Math.round(travelTimes[currentHospitalIdx] * 1.5);
    }

    const rescored = scoreHospitals(request.requiredSpecialization, hospitals, travelTimes, severity, customWeights); 
    const newWinner = rescored[0];

    const isNewHospital =
      newWinner.hospital._id.toString() !== request.assignedHospitalId?.toString();

    // Get new route: Ambulance -> Patient -> New Hospital
    const pickupRoute = await getRoutePolyline(
      ambulance.lat,
      ambulance.lng,
      request.patientLat,
      request.patientLng
    );
    const transportRoute = await getRoutePolyline(
      request.patientLat,
      request.patientLng,
      newWinner.hospital.lat,
      newWinner.hospital.lng
    );
    const newRoute = [...pickupRoute, ...transportRoute];

    const newEta = newWinner.breakdown.travelTimeMinutes;

    const oldHospitalId = request.assignedHospitalId ? request.assignedHospitalId.toString() : null;

    // Update DB
    await EmergencyRequest.findByIdAndUpdate(requestId, {
      assignedHospitalId: newWinner.hospital._id,
      estimatedArrival: newEta,
      routePolyline: newRoute,
      scoringBreakdown: rescored.map((s) => s.breakdown),
    });

    // 8. Restart simulation loop with NEW route coordinates!
    startAmbulanceSimulation(
      requestId,
      ambulance._id.toString(),
      newRoute,
      pickupRoute.length
    );

    const reason = isNewHospital
      ? `Traffic incident detected — rerouted to ${newWinner.hospital.name} (saves ${Math.round((travelTimes[currentHospitalIdx] - newEta))} min)`
      : `Traffic incident detected — original route is still optimal`;

    emitDispatchRerouted(
      requestId,
      newWinner.hospital._id.toString(),
      newWinner.hospital.name,
      newWinner.hospital.lat,
      newWinner.hospital.lng,
      newRoute,
      newEta,
      reason
    );

    // Notify new hospital immediately!
    emitHospitalNotification(newWinner.hospital._id.toString(), {
      requestId: request._id,
      patientName: request.patientName,
      bloodGroup: request.bloodGroup,
      severity,
      requiredSpecialization: request.requiredSpecialization,
      ambulanceNumber: ambulance.vehicleNumber,
      driverName: ambulance.driverName,
      assistantPhone: ambulance.contactNumber || '+91 98260 12345',
      eta: newEta,
      routePolyline: newRoute,
      vitals: request.vitals,
    });

    // Notify old hospital to clear/update card if rerouted away!
    if (isNewHospital && oldHospitalId && oldHospitalId !== newWinner.hospital._id.toString()) {
      emitHospitalReroutedAway(oldHospitalId, requestId);
    }

    res.json({
      rerouted: isNewHospital,
      newHospital: { id: newWinner.hospital._id, name: newWinner.hospital.name },
      newEta,
      reason,
      scoringBreakdown: rescored.map((s) => s.breakdown),
    });
  } catch (err: any) {
    console.error('Simulate incident error:', err.message);
    res.status(500).json({ error: 'Simulation failed', detail: err.message });
  }
});

// POST /api/dispatch/mci — Mass Casualty Incident mode
// Dispatches multiple ambulances to one incident, distributes across different hospitals
router.post('/mci', async (req: Request, res: Response) => {
  try {
    const { patientLat, patientLng, requiredSpecializations, severity } = req.body;
    // requiredSpecializations: array e.g. ["cardiac", "trauma", "general"]

    const availableAmbulances = await Ambulance.find({ status: 'available' });
    if (availableAmbulances.length < requiredSpecializations.length) {
      return res.status(503).json({ error: 'Not enough ambulances available for MCI' });
    }

    const hospitals = await Hospital.find();
    const results = [];
    const usedHospitalIds = new Set<string>();
    const usedAmbulanceIds = new Set<string>();

    for (const specialization of requiredSpecializations) {
      // Get remaining available ambulances
      const remainingAmbulances = availableAmbulances.filter(
        (a) => !usedAmbulanceIds.has(a._id.toString())
      );

      // Pick best ambulance by travel time to patient
      const ambulanceTimes = await getTravelTimes(
        patientLat, patientLng,
        remainingAmbulances.map((a) => ({ lat: a.lat, lng: a.lng }))
      );
      const bestAmbIdx = ambulanceTimes.reduce(
        (best, t, i) => (t < ambulanceTimes[best] ? i : best), 0
      );
      const ambulance = remainingAmbulances[bestAmbIdx];
      usedAmbulanceIds.add(ambulance._id.toString());

      // Score hospitals based on Patient location, exclude already assigned ones
      const availableHospitals = hospitals.filter(
        (h) => !usedHospitalIds.has(h._id.toString())
      );
      const travelTimes = await getTravelTimes(
        patientLat, patientLng,
        availableHospitals.map((h) => ({ lat: h.lat, lng: h.lng }))
      );

      const scored = scoreHospitals(specialization, availableHospitals, travelTimes, severity);
      if (!scored.length) continue;

      const winner = scored[0].hospital;
      usedHospitalIds.add(winner._id.toString());

      const pickup = await getRoutePolyline(
        ambulance.lat, ambulance.lng,
        patientLat, patientLng
      );
      const transport = await getRoutePolyline(
        patientLat, patientLng,
        winner.lat, winner.lng
      );
      const polyline = [...pickup, ...transport];

      const request = await EmergencyRequest.create({
        patientName: `MCI Patient (${specialization})`,
        patientLat, patientLng,
        severity,
        requiredSpecialization: specialization,
        status: 'assigned',
        assignedAmbulanceId: ambulance._id,
        assignedHospitalId: winner._id,
        scoringBreakdown: scored.map((s) => s.breakdown),
        estimatedArrival: scored[0].breakdown.travelTimeMinutes,
        routePolyline: polyline,
      });

      await Ambulance.findByIdAndUpdate(ambulance._id, {
        status: 'dispatched',
        currentRequestId: request._id,
      });

      startAmbulanceSimulation(
        request._id.toString(),
        ambulance._id.toString(),
        polyline
      );

      results.push({
        requestId: request._id,
        specialization,
        assignedAmbulance: { id: ambulance._id, vehicleNumber: ambulance.vehicleNumber },
        assignedHospital: { id: winner._id, name: winner.name, lat: winner.lat, lng: winner.lng },
        estimatedArrival: scored[0].breakdown.travelTimeMinutes,
        routePolyline: polyline,
        scoringBreakdown: scored.map((s) => s.breakdown),
      });
    }

    res.json({ mciMode: true, dispatches: results });
  } catch (err: any) {
    console.error('MCI dispatch error:', err.message);
    res.status(500).json({ error: 'MCI dispatch failed', detail: err.message });
  }
});

// GET /api/dispatch/track/:requestId — get live tracking info for family
router.get('/track/:requestId', async (req: Request, res: Response) => {
  try {
    const { requestId } = req.params;
    const request = await EmergencyRequest.findById(requestId)
      .populate('assignedAmbulanceId')
      .populate('assignedHospitalId');

    if (!request) {
      return res.status(404).json({ error: 'Tracking request not found' });
    }

    const ambulance: any = request.assignedAmbulanceId;
    const hospital: any = request.assignedHospitalId;

    res.json({
      requestId: request._id,
      patientName: request.patientName,
      bloodGroup: request.bloodGroup || 'O+',
      severity: request.severity,
      requiredSpecialization: request.requiredSpecialization,
      status: request.status,
      estimatedArrival: request.estimatedArrival,
      routePolyline: request.routePolyline,
      assignedAmbulance: ambulance
        ? {
            id: ambulance._id,
            vehicleNumber: ambulance.vehicleNumber,
            driverName: ambulance.driverName,
            contactNumber: ambulance.contactNumber || '+91 98260 12345',
            lat: ambulance.lat,
            lng: ambulance.lng,
          }
        : null,
      assignedHospital: hospital
        ? {
            id: hospital._id,
            name: hospital.name,
            address: hospital.address,
            contactNumber: hospital.contactNumber,
            lat: hospital.lat,
            lng: hospital.lng,
          }
        : null,
    });
  } catch (err: any) {
    console.error('Tracking fetch error:', err.message);
    res.status(500).json({ error: 'Failed to fetch tracking info', detail: err.message });
  }
});

// POST /api/dispatch/update-vitals — assistant submits patient vitals & paramedic triage from ambulance
router.post('/update-vitals', async (req: Request, res: Response) => {
  try {
    const { requestId, heartRate, bp, bodyTemp, bloodGroup, severity, requiredSpecialization } = req.body;
    if (!requestId) {
      return res.status(400).json({ error: 'Missing requestId' });
    }

    const vitalsData = {
      heartRate: Number(heartRate) || 90,
      bp: bp || '120/80',
      bodyTemp: Number(bodyTemp) || 37.0,
      bloodGroup: bloodGroup || 'O+',
      updatedAt: new Date(),
    };

    const request = await EmergencyRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }

    const newSeverity = severity || request.severity;
    const newSpec = requiredSpecialization || request.requiredSpecialization;

    let rerouted = false;
    let newHospitalName = '';

    // If severity or specialty changed, re-score hospitals to find best match
    if ((severity && severity !== request.severity) || (requiredSpecialization && requiredSpecialization !== request.requiredSpecialization)) {
      const hospitals = await Hospital.find();
      const ambulance = request.assignedAmbulanceId
        ? await Ambulance.findById(request.assignedAmbulanceId)
        : null;

      const currentLat = ambulance ? ambulance.lat : request.patientLat;
      const currentLng = ambulance ? ambulance.lng : request.patientLng;

      const travelTimes = await getTravelTimes(
        currentLat, currentLng,
        hospitals.map((h) => ({ lat: h.lat, lng: h.lng }))
      );

      const rescored = scoreHospitals(newSpec, hospitals, travelTimes, newSeverity);

      if (rescored.length > 0) {
        const topHospital = rescored[0].hospital;
        const currentHospitalId = request.assignedHospitalId ? request.assignedHospitalId.toString() : '';

        if (topHospital._id.toString() !== currentHospitalId) {
          rerouted = true;
          newHospitalName = topHospital.name;

          const newRoute = await getRoutePolyline(
            currentLat, currentLng,
            topHospital.lat, topHospital.lng
          );
          const newEta = rescored[0].breakdown.travelTimeMinutes;

          request.assignedHospitalId = topHospital._id;
          request.estimatedArrival = newEta;
          request.routePolyline = newRoute;
          request.scoringBreakdown = rescored.map((s) => s.breakdown);

          // Restart simulation with new route to new hospital
          if (ambulance) {
            startAmbulanceSimulation(
              requestId,
              ambulance._id.toString(),
              newRoute
            );
          }

          const reason = `On-Site Triage (${newSeverity.toUpperCase()} ${newSpec.toUpperCase()}) — Rerouted to ${topHospital.name} (optimal specialty care)`;
          emitDispatchRerouted(
            requestId,
            topHospital._id.toString(),
            topHospital.name,
            topHospital.lat,
            topHospital.lng,
            newRoute,
            newEta,
            reason
          );

          emitHospitalNotification(topHospital._id.toString(), {
            requestId: request._id,
            patientName: request.patientName,
            bloodGroup: request.bloodGroup,
            severity: newSeverity,
            requiredSpecialization: newSpec,
            ambulanceNumber: ambulance ? ambulance.vehicleNumber : 'MP04-AB-0011',
            driverName: ambulance ? ambulance.driverName : 'Paramedic Crew',
            assistantPhone: ambulance?.contactNumber || '+91 98260 12345',
            eta: newEta,
            routePolyline: newRoute,
            vitals: vitalsData,
          });

          if (currentHospitalId && currentHospitalId !== topHospital._id.toString()) {
            emitHospitalReroutedAway(currentHospitalId, requestId);
          }
        }
      }
    }

    request.vitals = vitalsData;
    request.severity = newSeverity;
    request.requiredSpecialization = newSpec;
    await request.save();

    if (request.assignedHospitalId) {
      emitVitalsUpdated(request.assignedHospitalId.toString(), {
        requestId,
        vitals: vitalsData,
        severity: request.severity,
        requiredSpecialization: request.requiredSpecialization,
      });
    }

    res.json({
      success: true,
      vitals: vitalsData,
      severity: request.severity,
      requiredSpecialization: request.requiredSpecialization,
      rerouted,
      newHospitalName: rerouted ? newHospitalName : undefined,
    });
  } catch (err: any) {
    console.error('Update vitals error:', err.message);
    res.status(500).json({ error: 'Failed to update vitals', detail: err.message });
  }
});

export default router;
