export type WeightUnit = 'lbs' | 'kg';
export type MeasureUnit = 'in' | 'cm';

const KG_TO_LBS = 2.2046226218;
const CM_TO_IN = 0.3937007874;

export function kgToLbs(kg: number): number {
  return Number((kg * KG_TO_LBS).toFixed(1));
}

export function lbsToKg(lbs: number): number {
  return Number((lbs / KG_TO_LBS).toFixed(2));
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  const value = unit === 'lbs' ? kgToLbs(kg) : Number(kg.toFixed(1));
  return `${value} ${unit}`;
}

export function cmToIn(cm: number): number {
  return Number((cm * CM_TO_IN).toFixed(1));
}

export function inToCm(inches: number): number {
  return Number((inches / CM_TO_IN).toFixed(1));
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseLocaleNumber(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/[\s\u00A0\u202F]/g, '');
  if (!cleaned) return null;
  if (!/^[+-]?[0-9.,]+$/.test(cleaned)) return null;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  let normalized = cleaned;

  if (hasComma && !hasDot) {
    // Reject multiple commas like "1,2,3"
    if ((cleaned.match(/,/g) ?? []).length > 1) return null;
    normalized = cleaned.replace(',', '.');
  } else if (hasDot && !hasComma) {
    if ((cleaned.match(/\./g) ?? []).length > 1) return null;
  } else if (hasComma && hasDot) {
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      // European "1.234,5"
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US/UK "1,234.5"
      normalized = cleaned.replace(/,/g, '');
    }
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function xpToLevel(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(Math.sqrt(safeXp / 150)) + 1;
  const floorXp = 150 * Math.pow(level - 1, 2);
  const nextXp = 150 * Math.pow(level, 2);
  const span = Math.max(1, nextXp - floorXp);
  return {
    level,
    currentLevelXp: safeXp - floorXp,
    nextLevelXp: span,
    progress: Number(Math.min(1, (safeXp - floorXp) / span).toFixed(3)),
  };
}
