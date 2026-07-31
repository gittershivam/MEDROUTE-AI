import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const API_KEY = process.env.GEOAPIFY_API_KEY!;
const BASE_URL = 'https://api.geoapify.com';

/**
 * Get travel times from ONE origin to MULTIPLE destinations.
 * Uses Geoapify Route Matrix API (free, no credit card needed).
 * Returns array of travel times in minutes (same index as destinations[]).
 */
export async function getTravelTimes(
  originLat: number,
  originLng: number,
  destinations: { lat: number; lng: number }[]
): Promise<number[]> {
  try {
    const body = {
      mode: 'drive',
      sources: [{ location: [originLng, originLat] }],
      targets: destinations.map((d) => ({ location: [d.lng, d.lat] })),
    };

    const response = await axios.post(
      `${BASE_URL}/v1/routematrix?apiKey=${API_KEY}`,
      body,
      { headers: { 'Content-Type': 'application/json' } }
    );

    const row = response.data.sources_to_targets[0];
    return row.map((entry: any) => {
      if (!entry || entry.time === null) return Infinity;
      return Math.round(entry.time / 60);
    });
  } catch (err: any) {
    console.error('Geoapify Matrix error:', err.response?.data || err.message);
    console.warn('Falling back to haversine estimates');
    return destinations.map((d) => {
      const dist = haversineKm(originLat, originLng, d.lat, d.lng);
      return Math.round((dist / 30) * 60);
    });
  }
}

/**
 * Get travel times from MULTIPLE origins to ONE destination.
 * Uses Geoapify Route Matrix API.
 * Returns array of travel times in minutes (same index as origins[]).
 */
export async function getTravelTimesFromOrigins(
  origins: { lat: number; lng: number }[],
  destLat: number,
  destLng: number
): Promise<number[]> {
  try {
    const body = {
      mode: 'drive',
      sources: origins.map((o) => ({ location: [o.lng, o.lat] })),
      targets: [{ location: [destLng, destLat] }],
    };

    const response = await axios.post(
      `${BASE_URL}/v1/routematrix?apiKey=${API_KEY}`,
      body,
      { headers: { 'Content-Type': 'application/json' } }
    );

    const sources = response.data.sources_to_targets;
    return sources.map((row: any) => {
      const entry = row?.[0];
      if (!entry || entry.time === null) return Infinity;
      return Math.round(entry.time / 60);
    });
  } catch (err: any) {
    console.error('Geoapify Matrix error:', err.response?.data || err.message);
    console.warn('Falling back to haversine estimates');
    return origins.map((o) => {
      const dist = haversineKm(o.lat, o.lng, destLat, destLng);
      return Math.round((dist / 30) * 60);
    });
  }
}

/**
 * Get real road route polyline from origin to destination.
 * Uses Geoapify Routing API — returns actual road-following coordinates.
 * Returns array of [lat, lng] pairs for ambulance animation.
 */
export async function getRoutePolyline(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): Promise<[number, number][]> {
  try {
    const url = `${BASE_URL}/v1/routing?waypoints=${originLat},${originLng}|${destLat},${destLng}&mode=drive&apiKey=${API_KEY}`;
    const response = await axios.get(url);

    const feature = response.data?.features?.[0];
    if (!feature || !feature.geometry || !feature.geometry.coordinates) {
      throw new Error('Invalid Geoapify routing response structure');
    }

    const { type, coordinates } = feature.geometry;
    let rawPoints: [number, number][] = [];

    if (type === 'LineString') {
      rawPoints = coordinates;
    } else if (type === 'MultiLineString') {
      rawPoints = coordinates.flat(1);
    } else {
      throw new Error(`Unsupported geometry type: ${type}`);
    }

    const result = rawPoints
      .filter((p) => Array.isArray(p) && p.length >= 2 && typeof p[0] === 'number' && typeof p[1] === 'number' && !isNaN(p[0]) && !isNaN(p[1]))
      .map(([lng, lat]) => [lat, lng] as [number, number]);

    if (!result.length) {
      throw new Error('Parsed polyline is empty');
    }

    return result;
  } catch (err: any) {
    console.error('Geoapify Routing error:', err.response?.data || err.message);
    console.warn('Falling back to straight-line polyline');
    return generateStraightLine(originLat, originLng, destLat, destLng);
  }
}

function haversineKm(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function generateStraightLine(
  originLat: number, originLng: number,
  destLat: number, destLng: number,
  steps = 30
): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    points.push([
      originLat + (destLat - originLat) * t,
      originLng + (destLng - originLng) * t,
    ]);
  }
  return points;
}