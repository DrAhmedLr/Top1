import { describe, expect, it } from 'vitest';
import { computePercentUpgradeProtocol } from './percentOptimizer';
import type { LocalePick } from './tierPresentation';

const pick: LocalePick = (en) => en;

const basePrefs = {
  equipmentTier: 'gym' as const,
  daysPerWeek: 4 as const,
  includeNutrition: true,
  includeSupplements: true,
  bodyCompGoal: 'auto' as const,
  targetRpe: 8,
  sessionMinutes: 35 as const,
};

describe('computePercentUpgradeProtocol', () => {
  it('sorts bottlenecks weakest-first (highest topPercent) and caps at 3', () => {
    const res = computePercentUpgradeProtocol({
      bodyweightKg: 80,
      sex: 'Male',
      age: 26,
      unitWeight: 'kg',
      checks: [
        { metricId: 'bench_1rm', value: 1.2, topPercent: 8 },
        { metricId: 'pullups', value: 6, topPercent: 42 },
        { metricId: 'dead_hang', value: 45, topPercent: 28 },
        { metricId: 'pushups', value: 25, topPercent: 19 },
      ],
      prefs: basePrefs,
      l: pick,
    });

    expect(res.bottlenecks).toHaveLength(3);
    expect(res.bottlenecks.map((b) => b.metricId)).toEqual(['pullups', 'dead_hang', 'pushups']);
    expect(res.currentOverallPercent).not.toBeNull();
    expect(res.projectedOverallPercent!).toBeLessThan(res.currentOverallPercent!);
    expect(res.successProbability).toBeGreaterThanOrEqual(62);
    expect(res.successProbability).toBeLessThanOrEqual(91);
  });

  it('handles empty checks cleanly with a balanced base lever', () => {
    const res = computePercentUpgradeProtocol({
      bodyweightKg: 75,
      sex: 'Female',
      age: 24,
      unitWeight: 'kg',
      checks: [],
      prefs: basePrefs,
      l: pick,
    });

    expect(res.currentOverallPercent).toBeNull();
    expect(res.projectedOverallPercent).toBeNull();
    expect(res.bottlenecks).toHaveLength(0);
    expect(res.trainingLevers[0]?.id).toBe('train_base');
  });

  it('gates supplements strictly for athletes under 18', () => {
    const adult = computePercentUpgradeProtocol({
      bodyweightKg: 80,
      sex: 'Male',
      age: 18,
      unitWeight: 'kg',
      checks: [{ metricId: 'pushups', value: 30, topPercent: 20 }],
      prefs: basePrefs,
      l: pick,
    });
    expect(adult.supplementsAgeGated).toBe(false);
    expect(adult.supplementLevers.map((s) => s.id)).toEqual([
      'supp_creatine',
      'supp_caffeine',
      'supp_electrolytes',
      'supp_magnesium',
    ]);
    expect(adult.dailyActions.some((a) => a.id === 'daily_creatine')).toBe(true);

    const teen = computePercentUpgradeProtocol({
      bodyweightKg: 68,
      sex: 'Male',
      age: 17,
      unitWeight: 'kg',
      checks: [{ metricId: 'pushups', value: 30, topPercent: 20 }],
      prefs: basePrefs,
      l: pick,
    });
    expect(teen.supplementsAgeGated).toBe(true);
    expect(teen.supplementLevers).toHaveLength(0);
    expect(teen.dailyActions.some((a) => a.id === 'daily_creatine')).toBe(false);
  });

  it('resolves bodyCompGoal=auto to recomp for bodyweight metrics and lean_gain for 1RM lifts', () => {
    const bw = computePercentUpgradeProtocol({
      bodyweightKg: 78,
      sex: 'Male',
      age: 25,
      unitWeight: 'kg',
      checks: [{ metricId: 'pullups', value: 8, topPercent: 35 }],
      prefs: { ...basePrefs, bodyCompGoal: 'auto' },
      l: pick,
    });
    expect(bw.resolvedBodyComp).toBe('recomp');

    const lift = computePercentUpgradeProtocol({
      bodyweightKg: 78,
      sex: 'Male',
      age: 25,
      unitWeight: 'kg',
      checks: [{ metricId: 'bench_1rm', value: 1.0, topPercent: 30 }],
      prefs: { ...basePrefs, bodyCompGoal: 'auto' },
      l: pick,
    });
    expect(lift.resolvedBodyComp).toBe('lean_gain');
  });

  it('omits nutrition levers and daily protein when includeNutrition is false', () => {
    const res = computePercentUpgradeProtocol({
      bodyweightKg: 75,
      sex: 'Male',
      age: 28,
      unitWeight: 'kg',
      checks: [{ metricId: 'pushups', value: 25, topPercent: 25 }],
      prefs: { ...basePrefs, includeNutrition: false, includeSupplements: false },
      l: pick,
    });
    expect(res.nutritionLevers).toHaveLength(0);
    expect(res.supplementLevers).toHaveLength(0);
    expect(res.dailyActions.some((a) => a.id === 'daily_protein')).toBe(false);
  });
});
