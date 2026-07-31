import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Hospital from '../models/Hospital';
import Ambulance from '../models/Ambulance';

dotenv.config();

const hospitals = [
  {
    name: 'Hamidia Hospital',
    lat: 23.2686,
    lng: 77.3998,
    address: 'Royal Market, Sultania Road, Bhopal',
    specializations: ['cardiac', 'trauma', 'neuro', 'general', 'ortho'],
    totalBeds: 80,
    availableBeds: 12,
    icuAvailable: true,
    contactNumber: '0755-2540222',
  },
  {
    name: 'Bansal Hospital',
    lat: 23.2156,
    lng: 77.4354,
    address: 'C Sector, Shahpura, Bhopal',
    specializations: ['cardiac', 'general', 'maternity'],
    totalBeds: 60,
    availableBeds: 8,
    icuAvailable: true,
    contactNumber: '0755-4000000',
  },
  {
    name: 'AIIMS Bhopal',
    lat: 23.1994,
    lng: 77.3351,
    address: 'Saket Nagar, Bhopal',
    specializations: ['cardiac', 'trauma', 'neuro', 'oncology', 'ortho', 'general'],
    totalBeds: 100,
    availableBeds: 5,
    icuAvailable: true,
    contactNumber: '0755-2672355',
  },
  {
    name: 'Chirayu Medical College Hospital',
    lat: 23.2917,
    lng: 77.3495,
    address: 'Bawadiya Kalan, Bhopal',
    specializations: ['general', 'ortho', 'maternity', 'trauma'],
    totalBeds: 70,
    availableBeds: 20,
    icuAvailable: true,
    contactNumber: '0755-6677000',
  },
  {
    name: 'Peoples Hospital',
    lat: 23.2334,
    lng: 77.4028,
    address: 'Narmadapuram Road, Bhopal',
    specializations: ['cardiac', 'neuro', 'general', 'maternity'],
    totalBeds: 55,
    availableBeds: 14,
    icuAvailable: true,
    contactNumber: '0755-4073000',
  },
  {
    name: 'LBS Hospital',
    lat: 23.2745,
    lng: 77.4089,
    address: 'Shivaji Nagar, Bhopal',
    specializations: ['general', 'maternity', 'pediatric'],
    totalBeds: 45,
    availableBeds: 18,
    icuAvailable: false,
    contactNumber: '0755-2550101',
  },
  {
    name: 'Narmada Trauma Centre',
    lat: 23.2501,
    lng: 77.4523,
    address: 'Hoshangabad Road, Bhopal',
    specializations: ['trauma', 'ortho', 'general'],
    totalBeds: 35,
    availableBeds: 10,
    icuAvailable: true,
    contactNumber: '0755-4055555',
  },
  {
    name: 'Shyam Hospital',
    lat: 23.2623,
    lng: 77.4312,
    address: 'New Market, Bhopal',
    specializations: ['general', 'maternity', 'pediatric'],
    totalBeds: 30,
    availableBeds: 7,
    icuAvailable: false,
    contactNumber: '0755-2554321',
  },
  {
    name: 'Bhopal Memorial Hospital',
    lat: 23.2812,
    lng: 77.3611,
    address: 'Raisen Bypass Road, Bhopal',
    specializations: ['general', 'trauma', 'ortho', 'neuro'],
    totalBeds: 65,
    availableBeds: 22,
    icuAvailable: true,
    contactNumber: '0755-2730600',
  },
  {
    name: 'Apollo Sage Hospital',
    lat: 23.2276,
    lng: 77.4714,
    address: 'Batasia, Bhopal',
    specializations: ['cardiac', 'oncology', 'neuro', 'general'],
    totalBeds: 75,
    availableBeds: 9,
    icuAvailable: true,
    contactNumber: '0755-6611111',
  },
  {
    name: 'Jawaharlal Nehru Cancer Hospital',
    lat: 23.2398,
    lng: 77.3899,
    address: 'Idgah Hills, Bhopal',
    specializations: ['oncology', 'general'],
    totalBeds: 40,
    availableBeds: 6,
    icuAvailable: true,
    contactNumber: '0755-2558005',
  },
  {
    name: 'Obaidullah Hospital',
    lat: 23.2698,
    lng: 77.4201,
    address: 'Itwara, Bhopal',
    specializations: ['general', 'maternity', 'pediatric'],
    totalBeds: 28,
    availableBeds: 11,
    icuAvailable: false,
    contactNumber: '0755-2730800',
  },
  {
    name: 'Sanjivani Hospital',
    lat: 23.2455,
    lng: 77.3788,
    address: 'Kolar Road, Bhopal',
    specializations: ['general', 'ortho', 'maternity'],
    totalBeds: 32,
    availableBeds: 16,
    icuAvailable: false,
    contactNumber: '0755-4082000',
  },
  {
    name: 'CHL Hospital',
    lat: 23.2067,
    lng: 77.4611,
    address: 'AB Road, Indrapuri, Bhopal',
    specializations: ['cardiac', 'general', 'trauma', 'ortho'],
    totalBeds: 58,
    availableBeds: 13,
    icuAvailable: true,
    contactNumber: '0755-6622000',
  },
  {
    name: 'Kamla Nehru Hospital',
    lat: 23.2781,
    lng: 77.4044,
    address: 'Sultania Road, Bhopal',
    specializations: ['maternity', 'pediatric', 'general'],
    totalBeds: 38,
    availableBeds: 15,
    icuAvailable: false,
    contactNumber: '0755-2540890',
  },
];

const ambulances = [
  {
    vehicleNumber: 'MP04-AB-0011',
    driverName: 'Raju Sharma',
    contactNumber: '+91 98260 11111',
    lat: 23.2599,
    lng: 77.4126,
    status: 'available',
    currentRequestId: null,
  },
  {
    vehicleNumber: 'MP04-AB-0022',
    driverName: 'Suresh Yadav',
    contactNumber: '+91 98260 22222',
    lat: 23.2456,
    lng: 77.3988,
    status: 'available',
    currentRequestId: null,
  },
  {
    vehicleNumber: 'MP04-AB-0033',
    driverName: 'Mohan Patel',
    contactNumber: '+91 98260 33333',
    lat: 23.2712,
    lng: 77.4389,
    status: 'available',
    currentRequestId: null,
  },
  {
    vehicleNumber: 'MP04-AB-0044',
    driverName: 'Dinesh Kumar',
    contactNumber: '+91 98260 44444',
    lat: 23.2189,
    lng: 77.4501,
    status: 'available',
    currentRequestId: null,
  },
  {
    vehicleNumber: 'MP04-AB-0055',
    driverName: 'Amit Singh',
    contactNumber: '+91 98260 55555',
    lat: 23.2334,
    lng: 77.3712,
    status: 'available',
    currentRequestId: null,
  },
  {
    vehicleNumber: 'MP04-AB-0066',
    driverName: 'Prakash Verma',
    contactNumber: '+91 98260 66666',
    lat: 23.2901,
    lng: 77.4023,
    status: 'available',
    currentRequestId: null,
  },
];

async function seed() {
  try {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('MONGODB_URI not set in .env');

    await mongoose.connect(uri);
    console.log('Connected to MongoDB');

    // Wipe existing data
    await Hospital.deleteMany({});
    await Ambulance.deleteMany({});
    console.log('Cleared existing data');

    // Insert fresh data
    await Hospital.insertMany(hospitals);
    console.log(`Inserted ${hospitals.length} hospitals`);

    await Ambulance.insertMany(ambulances);
    console.log(`Inserted ${ambulances.length} ambulances`);

    console.log('\nSeed complete. Ready to go.');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

seed();
