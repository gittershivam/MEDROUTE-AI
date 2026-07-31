import { Router, Request, Response } from 'express';
import Ambulance from '../models/Ambulance';
import EmergencyRequest from '../models/EmergencyRequest';

const router = Router();

// GET /api/ambulances — all ambulances
router.get('/', async (_req: Request, res: Response) => {
  try {
    const ambulances = await Ambulance.find();
    res.json(ambulances);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch ambulances' });
  }
});

// GET /api/requests — all emergency requests
router.get('/requests', async (_req: Request, res: Response) => {
  try {
    const requests = await EmergencyRequest.find()
      .populate('assignedAmbulanceId')
      .populate('assignedHospitalId')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// GET /api/ambulances/requests/:id — single emergency request
router.get('/requests/:id', async (req: Request, res: Response) => {
  try {
    const request = await EmergencyRequest.findById(req.params.id)
      .populate('assignedAmbulanceId')
      .populate('assignedHospitalId');
    if (!request) return res.status(404).json({ error: 'Request not found' });
    res.json(request);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch request' });
  }
});

export default router;
