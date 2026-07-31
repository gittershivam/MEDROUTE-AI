import { Router, Request, Response } from 'express';
import Hospital from '../models/Hospital';
import { emitHospitalUpdated } from '../sockets';

const router = Router();

// POST /api/admin/update-beds — change hospital bed count live during demo
router.post('/update-beds', async (req: Request, res: Response) => {
  try {
    const { hospitalId, availableBeds, icuAvailable } = req.body;

    if (!hospitalId || availableBeds === undefined) {
      return res.status(400).json({ error: 'hospitalId and availableBeds required' });
    }

    const hospital = await Hospital.findByIdAndUpdate(
      hospitalId,
      {
        availableBeds,
        ...(icuAvailable !== undefined && { icuAvailable }),
      },
      { new: true }
    );

    if (!hospital) return res.status(404).json({ error: 'Hospital not found' });

    // Notify all connected clients so map markers update in real time
    emitHospitalUpdated(
      hospitalId,
      hospital.availableBeds,
      hospital.icuAvailable
    );

    res.json({
      success: true,
      hospital: {
        id: hospital._id,
        name: hospital.name,
        availableBeds: hospital.availableBeds,
        icuAvailable: hospital.icuAvailable,
      },
    });
  } catch (err: any) {
    console.error('Admin update error:', err.message);
    res.status(500).json({ error: 'Update failed', detail: err.message });
  }
});

// POST /api/admin/reset-ambulances — reset all ambulances to available status
router.post('/reset-ambulances', async (_req: Request, res: Response) => {
  try {
    const Ambulance = (await import('../models/Ambulance')).default;
    await Ambulance.updateMany({}, { status: 'available', currentRequestId: null });
    const ambulances = await Ambulance.find();
    res.json({ success: true, message: 'All ambulances reset to available', ambulances });
  } catch (err: any) {
    console.error('Reset ambulances error:', err.message);
    res.status(500).json({ error: 'Reset failed', detail: err.message });
  }
});

export default router;
