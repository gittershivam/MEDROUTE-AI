import { Router, Request, Response } from 'express';
import Hospital from '../models/Hospital';
import { getTravelTimes } from '../services/mapsService';
import { scoreHospitals } from '../services/scoringEngine';

const router = Router();

// GET /api/hospitals — all hospitals
router.get('/', async (_req: Request, res: Response) => {
  try {
    const hospitals = await Hospital.find();
    res.json(hospitals);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch hospitals' });
  }
});

// GET /api/hospitals/:id — single hospital
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) return res.status(404).json({ error: 'Hospital not found' });
    res.json(hospital);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch hospital' });
  }
});

// GET /api/hospitals/:id/incoming — active incoming patients for hospital
router.get('/:id/incoming', async (req: Request, res: Response) => {
  try {
    const EmergencyRequest = (await import('../models/EmergencyRequest')).default;
    const { id } = req.params;
    const activeDispatches = await EmergencyRequest.find({
      assignedHospitalId: id,
      status: { $ne: 'completed' },
    }).populate('assignedAmbulanceId');

    res.json(activeDispatches);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch incoming patients', detail: err.message });
  }
});

// POST /api/hospitals/score-preview — score hospitals without dispatching (for live UI preview)
router.post('/score-preview', async (req: Request, res: Response) => {
  try {
    const { ambulanceLat, ambulanceLng, requiredSpecialization, severity, customWeights } = req.body;

    const hospitals = await Hospital.find();
    const travelTimes = await getTravelTimes(
      ambulanceLat || 23.2599,
      ambulanceLng || 77.4126,
      hospitals.map((h) => ({ lat: h.lat, lng: h.lng }))
    );

    const scored = scoreHospitals(
      requiredSpecialization || 'general',
      hospitals,
      travelTimes,
      severity || 'moderate',
      customWeights
    );

    res.json({ scored: scored.map((s) => s.breakdown) });
  } catch (err: any) {
    res.status(500).json({ error: 'Score preview failed' });
  }
});

export default router;
