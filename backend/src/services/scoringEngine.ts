import { IHospital } from '../models/Hospital';
import { IScoringBreakdown } from '../models/EmergencyRequest';

export interface ScoredHospital {
  hospital: IHospital;
  breakdown: IScoringBreakdown;
}

export interface ScoringWeights {
  travelTime: number;
  bedAvailability: number;
  specialization: number;
  icuAvailable: number;
}

// Dynamic presets by severity
export function getWeightsBySeverity(severity: string): ScoringWeights {
  switch (severity) {
    case 'critical':
      return { travelTime: 0.6, bedAvailability: 0.1, specialization: 0.2, icuAvailable: 0.1 };
    case 'moderate':
      return { travelTime: 0.4, bedAvailability: 0.3, specialization: 0.2, icuAvailable: 0.1 };
    case 'mild':
      return { travelTime: 0.2, bedAvailability: 0.4, specialization: 0.3, icuAvailable: 0.1 };
    default:
      return { travelTime: 0.4, bedAvailability: 0.3, specialization: 0.2, icuAvailable: 0.1 };
  }
}

export function scoreHospitals(
  requiredSpecialization: string,
  hospitals: IHospital[],
  travelTimesMinutes: number[],
  severity: string = 'moderate',
  customWeights?: ScoringWeights  // from frontend sliders
): ScoredHospital[] {
  if (hospitals.length === 0) return [];

  // Use custom weights if provided, otherwise use severity presets
  const weights = customWeights || getWeightsBySeverity(severity);

  const viable = hospitals.filter((h, i) =>
    h.availableBeds > 0 && travelTimesMinutes[i] !== Infinity
  );

  const list = viable.length > 0 ? viable : hospitals;
  const times = list.map((h) => {
    const idx = hospitals.findIndex((o) => o._id.toString() === h._id.toString());
    return travelTimesMinutes[idx];
  });

  return scoreList(list, times, requiredSpecialization, weights);
}

function scoreList(
  hospitals: IHospital[],
  travelTimes: number[],
  requiredSpecialization: string,
  weights: ScoringWeights
): ScoredHospital[] {
  const validTimes = travelTimes.filter((t) => t !== Infinity);
  const minTime = Math.min(...validTimes);
  const maxTime = Math.max(...validTimes);
  const timeRange = maxTime - minTime || 1;

  const scored: ScoredHospital[] = hospitals.map((hospital, i) => {
    const travelTime = travelTimes[i];
    const travelTimeScore = travelTime === Infinity ? 0 : 1 - (travelTime - minTime) / timeRange;
    const bedScore = hospital.totalBeds > 0 ? hospital.availableBeds / hospital.totalBeds : 0;
    const specializationScore = hospital.specializations
      .map((s) => s.toLowerCase())
      .includes(requiredSpecialization.toLowerCase()) ? 1 : 0;
    const icuScore = hospital.icuAvailable ? 1 : 0;

    const finalScore =
      weights.travelTime * travelTimeScore +
      weights.bedAvailability * bedScore +
      weights.specialization * specializationScore +
      weights.icuAvailable * icuScore;

    const breakdown: IScoringBreakdown = {
      hospitalId: hospital._id.toString(),
      hospitalName: hospital.name,
      travelTimeScore: parseFloat(travelTimeScore.toFixed(3)),
      bedScore: parseFloat(bedScore.toFixed(3)),
      specializationScore,
      icuScore,
      finalScore: parseFloat(finalScore.toFixed(3)),
      travelTimeMinutes: travelTime,
    };

    return { hospital, breakdown };
  });

  return scored.sort((a, b) => b.breakdown.finalScore - a.breakdown.finalScore);
}