import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EDITION_01_STATIONS,
  EVENT_CONFIG,
  EVENT_LEADERS,
  EVENT_SPONSORS,
  OUTDOOR_STATIONS,
  maleTop1Target,
  stationThresholdReadings,
} from './eventConfig';
import { normalizePhoneForWhatsApp, scoreOutdoorApplication } from './eventScoring';

test('event config preserves exact Edition 01 details, sponsors, leaders, and 7 outdoor stations', () => {
  assert.equal(EVENT_CONFIG.cap, 50);
  assert.equal(EVENT_CONFIG.locationShort, 'Ain Diab, Casablanca');
  assert.equal(EVENT_CONFIG.isoStart, '2027-01-03T08:00:00+01:00');
  assert.deepEqual(
    EVENT_SPONSORS.map((s) => s.domain),
    ['nootropic.ma', 'scorpionx.ma', 'fluent.ma'],
  );
  assert.deepEqual(
    EVENT_LEADERS.map((l) => l.name),
    ['Zaid Frigui', 'Zakaria Frigui', 'Dr. Laroui Ahmed'],
  );
  assert.equal(OUTDOOR_STATIONS.length, 7);
});

test('scoreOutdoorApplication computes pre-event seed and ignores out-of-range inputs', () => {
  const empty = scoreOutdoorApplication({
    sex: 'male',
    age: 25,
    bodyweightKg: 75,
    benchmarks: {},
  });
  assert.equal(empty.stationsScored, 0);
  assert.equal(empty.estimatedTopPercent, null);
  assert.equal(empty.estimatedTier, 'Unranked');

  const scored = scoreOutdoorApplication({
    sex: 'male',
    age: 26,
    bodyweightKg: 76,
    benchmarks: {
      pushups: 55,
      pullups: 18,
      sprint_400m: 58,
      run_5k: 21,
      broad_jump: 99, // invalid, should be ignored
    },
  });
  assert.equal(scored.stationsScored, 4);
  assert.equal(scored.sanitizedBenchmarks.broad_jump, undefined);
  assert.ok(scored.estimatedTopPercent !== null && scored.estimatedTopPercent > 0 && scored.estimatedTopPercent < 20);
  assert.equal(scored.selfReported, true);
});

test('stationThresholdReadings orders thresholds cleanly in each metric polarity', () => {
  const pushupsMale = stationThresholdReadings('pushups', 'male');
  assert.equal(pushupsMale.length, 4);
  assert.ok(pushupsMale[0].value < pushupsMale[3].value);

  const run5kFemale = stationThresholdReadings('run_5k', 'female');
  assert.equal(run5kFemale.length, 4);
  assert.ok(run5kFemale[0].value > run5kFemale[3].value);
});

test('normalizePhoneForWhatsApp formats Moroccan and international phone numbers', () => {
  assert.equal(normalizePhoneForWhatsApp('06 12 34 56 78'), '212612345678');
  assert.equal(normalizePhoneForWhatsApp('07-00-11-22-33'), '212700112233');
  assert.equal(normalizePhoneForWhatsApp('+212 6 12 34 56 78'), '212612345678');
  assert.equal(normalizePhoneForWhatsApp('0033 6 12 34 56 78'), '33612345678');
  assert.equal(normalizePhoneForWhatsApp('+1 (415) 555-0199'), '14155550199');
});

test('EDITION_01_STATIONS matches the live Sunday circuit order with formatted male Top 1% targets', () => {
  assert.deepEqual(
    EDITION_01_STATIONS.map((s) => s.id),
    ['pullups', 'dips', 'pushups', 'dead_hang', 'broad_jump', 'sprint_400m'],
  );
  for (const station of EDITION_01_STATIONS) {
    const target = maleTop1Target(station.id);
    assert.ok(target && target !== '—', `expected formatted target for ${station.id}`);
  }
  assert.match(maleTop1Target('sprint_400m'), /^\d+s$/);
  assert.match(maleTop1Target('broad_jump'), /^\d+\.\d{2}m$/);
  assert.match(maleTop1Target('dead_hang'), /^\d+s$/);
});
