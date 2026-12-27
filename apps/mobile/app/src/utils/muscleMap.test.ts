import { describe, expect, it } from 'vitest';
import { buildCumulativeMuscleMap } from './muscleMap';
import type { LocalePick } from './tierPresentation';

const pick: LocalePick = (en) => en;

describe('buildCumulativeMuscleMap', () => {
  it('retains the best (lowest) topPercent per muscle across multiple checks', () => {
    const res = buildCumulativeMuscleMap(
      [
        { metricId: 'pushups', topPercent: 30 },
        { metricId: 'bench_1rm', topPercent: 5 },
      ],
      null,
      pick
    );

    expect(res.coveredCount).toBeGreaterThan(0);
    expect(res.bestMuscle).not.toBeNull();
    expect(res.bestMuscle!.topPercent).toBe(5);
  });

  it('applies activePreview only when its metricId is not already saved', () => {
    const ignored = buildCumulativeMuscleMap(
      [{ metricId: 'pushups', topPercent: 10 }],
      { metricId: 'pushups', topPercent: 45 },
      pick
    );
    expect(ignored.bestMuscle?.topPercent).toBe(10);

    const applied = buildCumulativeMuscleMap(
      [{ metricId: 'pushups', topPercent: 20 }],
      { metricId: 'pullups', topPercent: 4 },
      pick
    );
    expect(applied.bestMuscle?.topPercent).toBe(4);
    expect(applied.weakestMuscle?.topPercent).toBe(20);
    // overallTopPercent reflects savedChecks only
    expect(applied.overallTopPercent).toBe(20);
  });

  it('ignores invalid, non-positive, NaN, and unknown metric inputs', () => {
    const res = buildCumulativeMuscleMap(
      [
        { metricId: 'pushups', topPercent: 0 },
        { metricId: 'pullups', topPercent: Number.NaN },
        { metricId: 'nonexistent_metric', topPercent: 10 },
      ],
      null,
      pick
    );

    expect(res.coveredCount).toBe(0);
    expect(res.bestMuscle).toBeNull();
    expect(res.weakestMuscle).toBeNull();
    expect(res.overallTopPercent).toBeNull();
  });

  it('computes geometric mean overallTopPercent across valid savedChecks', () => {
    const res = buildCumulativeMuscleMap(
      [
        { metricId: 'pushups', topPercent: 4 },
        { metricId: 'pullups', topPercent: 16 },
      ],
      null,
      pick
    );

    expect(res.overallTopPercent).toBe(8);
  });
});
