import mongoose, { Document, Schema } from 'mongoose';

export interface IHospital extends Document {
  name: string;
  lat: number;
  lng: number;
  address: string;
  specializations: string[];
  totalBeds: number;
  availableBeds: number;
  icuAvailable: boolean;
  contactNumber: string;
}

const HospitalSchema = new Schema<IHospital>(
  {
    name: { type: String, required: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    address: { type: String, required: true },
    specializations: { type: [String], default: [] },
    totalBeds: { type: Number, required: true },
    availableBeds: { type: Number, required: true },
    icuAvailable: { type: Boolean, default: false },
    contactNumber: { type: String, required: true },
  },
  { timestamps: true }
);

export default mongoose.model<IHospital>('Hospital', HospitalSchema);
