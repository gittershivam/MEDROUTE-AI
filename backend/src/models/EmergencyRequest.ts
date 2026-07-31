import mongoose, { Document, Schema } from 'mongoose';

export type Severity = 'critical' | 'moderate' | 'mild';
export type RequestStatus = 'pending' | 'assigned' | 'in-transit' | 'completed';

export interface IScoringBreakdown {
  hospitalId: string;
  hospitalName: string;
  travelTimeScore: number;
  bedScore: number;
  specializationScore: number;
  icuScore: number;
  finalScore: number;
  travelTimeMinutes: number;
}

export interface IVitals {
  heartRate: number;
  bp: string;
  bodyTemp: number;
  bloodGroup: string;
  updatedAt?: Date;
}

export interface IEmergencyRequest extends Document {
  patientName: string;
  bloodGroup: string;
  patientLat: number;
  patientLng: number;
  severity: Severity;
  requiredSpecialization: string;
  status: RequestStatus;
  assignedAmbulanceId: mongoose.Types.ObjectId | null;
  assignedHospitalId: mongoose.Types.ObjectId | null;
  scoringBreakdown: IScoringBreakdown[];
  estimatedArrival: number;
  routePolyline: [number, number][];
  vitals?: IVitals;
}

const VitalsSchema = new Schema<IVitals>(
  {
    heartRate: { type: Number },
    bp: { type: String },
    bodyTemp: { type: Number },
    bloodGroup: { type: String },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ScoringBreakdownSchema = new Schema<IScoringBreakdown>(
  {
    hospitalId: String,
    hospitalName: String,
    travelTimeScore: Number,
    bedScore: Number,
    specializationScore: Number,
    icuScore: Number,
    finalScore: Number,
    travelTimeMinutes: Number,
  },
  { _id: false }
);

const EmergencyRequestSchema = new Schema<IEmergencyRequest>(
  {
    patientName: { type: String, required: true },
    bloodGroup: { type: String, default: 'O+' },
    patientLat: { type: Number, required: true },
    patientLng: { type: Number, required: true },
    severity: {
      type: String,
      enum: ['critical', 'moderate', 'mild'],
      required: true,
    },
    requiredSpecialization: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'assigned', 'in-transit', 'completed'],
      default: 'pending',
    },
    assignedAmbulanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ambulance',
      default: null,
    },
    assignedHospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
      default: null,
    },
    scoringBreakdown: { type: [ScoringBreakdownSchema], default: [] },
    estimatedArrival: { type: Number, default: 0 },
    routePolyline: { type: [[Number]], default: [] },
    vitals: { type: VitalsSchema, default: null },
  },
  { timestamps: true }
);

export default mongoose.model<IEmergencyRequest>(
  'EmergencyRequest',
  EmergencyRequestSchema
);
