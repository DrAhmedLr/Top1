import { PERFORMANCE_RULES, performanceAdjustment } from './performanceRules';
import { activeMetrics } from './registry';

export type OutdoorMetricId =
  | 'pushups'
  | 'pullups'
  | 'dips'
  | 'dead_hang'
  | 'broad_jump'
  | 'sprint_400m'
  | 'run_5k';

export const EVENT_CONFIG = {
  slug: 'casablanca-01',
  name: 'TOP1 Challenge',
  edition: '01',
  locationShort: 'Ain Diab, Casablanca',
  coordinates: '33.595° N, 7.665° W',
  isoStart: '2027-01-03T08:00:00+01:00',
  cap: 50,
  inviteExpiryDays: 14,
} as const;

export interface EventSponsor {
  id: string;
  name: string;
  domain: string;
  url: string;
}

export const EVENT_SPONSORS: readonly EventSponsor[] = [
  { id: 'nootropic', name: 'Nootropic', domain: 'nootropic.ma', url: 'https://nootropic.ma' },
  { id: 'scorpionx', name: 'ScorpionX', domain: 'scorpionx.ma', url: 'https://scorpionx.ma' },
  { id: 'fluent', name: 'Fluent', domain: 'fluent.ma', url: 'https://fluent.ma' },
];

export interface EventLeader {
  id: string;
  name: string;
  reach: string | null;
  roleKey: 'boost' | 'coleader_zakaria' | 'coleader_ahmed';
}

export const EVENT_LEADERS: readonly EventLeader[] = [
  { id: 'zaid', name: 'Zaid Frigui', reach: '1.4M', roleKey: 'boost' },
  { id: 'zakaria', name: 'Zakaria Frigui', reach: '14K', roleKey: 'coleader_zakaria' },
  { id: 'ahmed', name: 'Dr. Laroui Ahmed', reach: null, roleKey: 'coleader_ahmed' },
];

export interface OutdoorStation {
  id: OutdoorMetricId;
  area: 'push' | 'pull' | 'lower' | 'running';
  unit: string;
  step: number;
  min: number;
  max: number;
  integer: boolean;
  polarity: 1 | -1;
  placeholder: string;
  angleDeg: number;
  exerciseId: string;
}

const metricsById = new Map(activeMetrics.map((m) => [m.id, m]));

function boundsFor(id: OutdoorMetricId): { min: number; max: number; unit: string; polarity: 1 | -1 } {
  const m = metricsById.get(id);
  if (!m) {
    throw new Error(`Missing registry metric: ${id}`);
  }
  return { min: m.min, max: m.max, unit: m.unit, polarity: m.polarity };
}

export const OUTDOOR_STATIONS: readonly OutdoorStation[] = [
  {
    id: 'pushups',
    area: 'push',
    ...boundsFor('pushups'),
    step: 1,
    integer: true,
    placeholder: '40',
    angleDeg: 0,
    exerciseId: 'ex_push_ups',
  },
  {
    id: 'pullups',
    area: 'pull',
    ...boundsFor('pullups'),
    step: 1,
    integer: true,
    placeholder: '14',
    angleDeg: 51.4,
    exerciseId: 'ex_pull_ups',
  },
  {
    id: 'dips',
    area: 'push',
    ...boundsFor('dips'),
    step: 1,
    integer: true,
    placeholder: '20',
    angleDeg: 102.8,
    exerciseId: 'ex_dips',
  },
  {
    id: 'dead_hang',
    area: 'pull',
    ...boundsFor('dead_hang'),
    step: 5,
    integer: true,
    placeholder: '95',
    angleDeg: 154.2,
    exerciseId: 'ex_dead_hang',
  },
  {
    id: 'broad_jump',
    area: 'lower',
    ...boundsFor('broad_jump'),
    step: 0.05,
    integer: false,
    placeholder: '2.35',
    angleDeg: 205.7,
    exerciseId: 'ex_broad_jump',
  },
  {
    id: 'sprint_400m',
    area: 'running',
    ...boundsFor('sprint_400m'),
    step: 0.5,
    integer: false,
    placeholder: '64',
    angleDeg: 257.1,
    exerciseId: 'ex_sprint_400m',
  },
  {
    id: 'run_5k',
    area: 'running',
    ...boundsFor('run_5k'),
    step: 0.5,
    integer: false,
    placeholder: '23',
    angleDeg: 308.5,
    exerciseId: 'ex_run_5k',
  },
];

export const OUTDOOR_STATION_MAP = new Map<OutdoorMetricId, OutdoorStation>(
  OUTDOOR_STATIONS.map((s) => [s.id, s]),
);

export const EDITION_01_STATION_IDS = [
  'pullups',
  'dips',
  'pushups',
  'dead_hang',
  'broad_jump',
  'sprint_400m',
] as const satisfies readonly OutdoorMetricId[];

export const EDITION_01_STATIONS: readonly OutdoorStation[] = EDITION_01_STATION_IDS.map((id) => {
  const station = OUTDOOR_STATION_MAP.get(id);
  if (!station) {
    throw new Error(`Missing Edition 01 station: ${id}`);
  }
  return station;
});

/**
 * Invert PERFORMANCE_RULES anchors to compute exact benchmark readings for
 * Top 20%, Top 10%, Top 5%, and Top 1% for a reference athlete profile.
 */
export function stationThresholdReadings(
  id: OutdoorMetricId,
  sex: 'male' | 'female',
): Array<{ topPercent: 20 | 10 | 5 | 1; value: number }> {
  const rule = PERFORMANCE_RULES[id];
  const station = OUTDOOR_STATION_MAP.get(id);
  if (!rule || !station) return [];

  const { factor } = performanceAdjustment(rule, {
    sex,
    age: 25,
    weight: sex === 'female' ? 62 : 75,
  });

  const targets: ReadonlyArray<20 | 10 | 5 | 1> = [20, 10, 5, 1];
  const anchors = rule.anchors;

  return targets.map((targetPct) => {
    let adjusted = anchors[anchors.length - 1][0];
    for (let i = 1; i < anchors.length; i++) {
      const [vPrev, pPrev] = anchors[i - 1];
      const [vCur, pCur] = anchors[i];
      if (targetPct <= pPrev && targetPct >= pCur) {
        const frac = Math.log(targetPct / pPrev) / Math.log(pCur / pPrev);
        adjusted = vPrev + frac * (vCur - vPrev);
        break;
      }
    }
    const raw = station.polarity === 1 ? adjusted / factor : adjusted * factor;
    const rounded = station.integer
      ? Math.round(raw)
      : station.id === 'broad_jump'
        ? Number(raw.toFixed(2))
        : Number(raw.toFixed(1));
    return { topPercent: targetPct, value: Math.max(station.min, Math.min(station.max, rounded)) };
  });
}

export function formatStationValue(id: OutdoorMetricId, value: number): string {
  const station = OUTDOOR_STATION_MAP.get(id);
  if (!station) return String(value);
  if (id === 'dead_hang' || id === 'sprint_400m') return `${Math.round(value)}s`;
  if (id === 'broad_jump') return `${value.toFixed(2)}m`;
  if (id === 'run_5k') {
    const mins = Math.floor(value);
    const secs = Math.round((value - mins) * 60);
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }
  return `${Math.round(value)}`;
}

export function maleTop1Target(id: OutdoorMetricId): string {
  const top1 = stationThresholdReadings(id, 'male').find((r) => r.topPercent === 1);
  return top1 ? formatStationValue(id, top1.value) : '—';
}
