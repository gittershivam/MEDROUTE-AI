import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const API_KEY = process.env.GEOAPIFY_API_KEY;
const BASE_URL = 'https://api.geoapify.com';

const ORIGIN = { lat: 23.2599, lng: 77.4126 };
const DESTINATIONS = [
  { lat: 23.2686, lng: 77.3998, name: 'Hamidia Hospital' },
  { lat: 23.2156, lng: 77.4354, name: 'Bansal Hospital' },
];

async function testGeoapify() {
  if (!API_KEY) {
    console.error('ERROR: GEOAPIFY_API_KEY not set in .env');
    process.exit(1);
  }

  console.log('Testing Geoapify Routing API...\n');

  try {
    const body = {
      mode: 'drive',
      sources: [{ location: [ORIGIN.lng, ORIGIN.lat] }],
      targets: DESTINATIONS.map((d) => ({ location: [d.lng, d.lat] })),
    };

    const response = await axios.post(
      `${BASE_URL}/v1/routematrix?apiKey=${API_KEY}`,
      body,
      { headers: { 'Content-Type': 'application/json' } }
    );

    const row = response.data.sources_to_targets[0];
    console.log('Geoapify API is WORKING\n');

    DESTINATIONS.forEach((dest, i) => {
      const mins = Math.round(row[i].time / 60);
      console.log(`${dest.name}: ~${mins} min travel time`);
    });

    console.log('\nAll good — run: npm run seed');
  } catch (err: any) {
    console.error('Error:', err.response?.data || err.message);
    process.exit(1);
  }
}

testGeoapify();