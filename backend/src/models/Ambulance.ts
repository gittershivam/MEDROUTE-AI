import mongoose, { Document, Schema } from 'mongoose';

export type AmbulanceStatus = 'available' | 'dispatched' | 'returning';

export interface IAmbulance extends Document {
  vehicleNumber: string;
  driverName: string;
  contactNumber: string;
  lat: number;
  lng: number;
  status: AmbulanceStatus;
  currentRequestId: mongoose.Types.ObjectId | null;
}

const AmbulanceSchema = new Schema<IAmbulance>(
  {
    vehicleNumber: { type: String, required: true, unique: true },
    driverName: { type: String, required: true },
    contactNumber: { type: String, default: '+91 98260 12345' },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    status: {
      type: String,
      enum: ['available', 'dispatched', 'returning'],
      default: 'available',
    },
    currentRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyRequest',
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model<IAmbulance>('Ambulance', AmbulanceSchema);
