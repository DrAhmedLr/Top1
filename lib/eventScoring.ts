import { valid } from './engine';
import { OUTDOOR_STATIONS, type OutdoorMetricId } from './eventConfig';
import { overallPerformance } from './overallPerformance';
import { performanceGamePercent } from './performanceRules';
import { performanceTier } from './performanceTiers';
import { activeMetrics, type Values } from './registry';

export interface OutdoorApplicationInput {
  sex: 'male' | 'female';
  age: number;
  bodyweightKg: number;
  benchmarks: Partial<Record<OutdoorMetricId, number | undefined | null>>;
}

export interface ScoredStation {
  id: OutdoorMetricId;
  value: number;
  topPercent: number;
  tier: string;
}

export interface OutdoorApplicationScore {
  selfReported: true;
  stationsScored: number;
  sanitizedBenchmarks: Partial<Record<OutdoorMetricId, number>>;
  stationScores: ScoredStation[];
  estimatedTopPercent: number | null;
  estimatedTier: string;
  limitedByWeakest: boolean;
}

const metricsById = new Map(activeMetrics.map((m) => [m.id, m]));

export function scoreOutdoorApplication(input: OutdoorApplicationInput): OutdoorApplicationScore {
  const safeAge = Number.isInteger(input.age) && input.age >= 18 && input.age <= 120 ? input.age : 24;
  const safeWeight =
    Number.isFinite(input.bodyweightKg) && input.bodyweightKg >= 30 && input.bodyweightKg <= 250
      ? Number(input.bodyweightKg.toFixed(1))
      : 75;

  const profile = {
    age: safeAge,
    sex: input.sex,
    weight: safeWeight,
  };

  const sanitizedBenchmarks: Partial<Record<OutdoorMetricId, number>> = {};
  const values: Values = {};
  const details: Record<string, { method: 'manual' }> = {};
  const stationScores: ScoredStation[] = [];

  for (const station of OUTDOOR_STATIONS) {
    const raw = input.benchmarks[station.id];
    if (raw === undefined || raw === null || raw === 0 || !Number.isFinite(raw)) continue;
    const metric = metricsById.get(station.id);
    const normalized = station.integer ? Math.round(raw) : Number(raw.toFixed(2));
    if (!metric || !valid(metric, normalized)) continue;

    const topPercent = performanceGamePercent(station.id, normalized, profile);
    if (topPercent === null || !Number.isFinite(topPercent)) continue;

    sanitizedBenchmarks[station.id] = normalized;
    values[station.id] = normalized;
    details[station.id] = { method: 'manual' };
    stationScores.push({
      id: station.id,
      value: normalized,
      topPercent: Number(topPercent.toFixed(2)),
      tier: performanceTier(topPercent),
    });
  }

  if (stationScores.length === 0) {
    return {
      selfReported: true,
      stationsScored: 0,
      sanitizedBenchmarks,
      stationScores,
      estimatedTopPercent: null,
      estimatedTier: 'Unranked',
      limitedByWeakest: false,
    };
  }

  const overall = overallPerformance(values, details, profile);
  const estimatedTopPercent = overall.overall
    ? Number(overall.overall.percent.toFixed(2))
    : stationScores.reduce((best, s) => (s.topPercent < best ? s.topPercent : best), 100);

  return {
    selfReported: true,
    stationsScored: stationScores.length,
    sanitizedBenchmarks,
    stationScores,
    estimatedTopPercent,
    estimatedTier: overall.overall ? overall.overall.tier : performanceTier(estimatedTopPercent),
    limitedByWeakest: overall.overall?.limitedByWeakest ?? false,
  };
}

/**
 * Normalizes Moroccan local numbers (06..., 07..., +212...) and international phone
 * numbers into digits-only format suitable for https://wa.me/<digits>.
 */
export function normalizePhoneForWhatsApp(rawPhone: string): string {
  const cleaned = rawPhone.trim();
  const hasPlus = cleaned.startsWith('+');
  let digits = cleaned.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (!hasPlus && /^0[567]\d{8}$/.test(digits)) {
    digits = `212${digits.slice(1)}`;
  } else if (!hasPlus && /^[567]\d{8}$/.test(digits)) {
    digits = `212${digits}`;
  }
  return digits;
}

export function formatTopPercentLabel(topPercent: number | null): string {
  if (topPercent === null || !Number.isFinite(topPercent)) return '—';
  if (topPercent < 1) return `${topPercent.toFixed(2)}%`;
  if (topPercent < 10) return `${topPercent.toFixed(1)}%`;
  return `${Math.round(topPercent)}%`;
}
