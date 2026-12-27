'use client';

import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  EDITION_01_STATIONS,
  formatStationValue,
  maleTop1Target,
  type OutdoorMetricId,
} from '@/lib/eventConfig';
import type { EventCopy } from '@/lib/eventCopy';
import { formatTopPercentLabel, scoreOutdoorApplication } from '@/lib/eventScoring';
import s from './event.module.css';

export type Discipline = 'calisthenics' | 'lifter' | 'runner' | 'hybrid';

interface RankTestScreenProps {
  copy: EventCopy;
  age: string;
  bodyweightKg: string;
  discipline: Discipline;
  benchmarks: Partial<Record<OutdoorMetricId, string>>;
  revealed: boolean;
  onAgeChange: (val: string) => void;
  onBodyweightChange: (val: string) => void;
  onDisciplineChange: (val: Discipline) => void;
  onBenchmarkChange: (id: OutdoorMetricId, val: string) => void;
  onRevealChange: (revealed: boolean) => void;
  onClaim: () => void;
  onSkip: () => void;
}

const DISCIPLINES: readonly Discipline[] = ['calisthenics', 'lifter', 'runner', 'hybrid'];
const ARC_RADIUS = 80;
const ARC_CIRCUMFERENCE = 2 * Math.PI * ARC_RADIUS;

function tierLabelForPercent(topPercent: number, copy: EventCopy): string {
  if (topPercent <= 1) return copy.rankTest.tierNames.elite;
  if (topPercent <= 5) return copy.rankTest.tierNames.podium;
  if (topPercent <= 15) return copy.rankTest.tierNames.challenger;
  if (topPercent <= 35) return copy.rankTest.tierNames.solid;
  return copy.rankTest.tierNames.rising;
}

function arcFillRatio(topPercent: number): number {
  const clamped = Math.max(0.5, Math.min(95, topPercent));
  const score = 1 - Math.log(clamped + 1) / Math.log(96);
  return Math.max(0.14, Math.min(0.98, score));
}

export default function RankTestScreen({
  copy,
  age,
  bodyweightKg,
  discipline,
  benchmarks,
  revealed,
  onAgeChange,
  onBodyweightChange,
  onDisciplineChange,
  onBenchmarkChange,
  onRevealChange,
  onClaim,
  onSkip,
}: RankTestScreenProps) {
  const liveScore = useMemo(() => {
    const numeric: Partial<Record<OutdoorMetricId, number>> = {};
    for (const station of EDITION_01_STATIONS) {
      const raw = benchmarks[station.id];
      if (!raw || !raw.trim()) continue;
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) numeric[station.id] = n;
    }
    return scoreOutdoorApplication({
      sex: 'male',
      age: Number(age) || 24,
      bodyweightKg: Number(bodyweightKg) || 75,
      benchmarks: numeric,
    });
  }, [age, bodyweightKg, benchmarks]);

  const sortedStations = useMemo(
    () => [...liveScore.stationScores].sort((a, b) => a.topPercent - b.topPercent),
    [liveScore.stationScores],
  );

  const strongest = sortedStations[0] ?? null;
  const weakest = sortedStations.length >= 2 ? sortedStations[sortedStations.length - 1] : null;
  const canReveal = liveScore.stationsScored > 0 && liveScore.estimatedTopPercent !== null;

  const estimated = liveScore.estimatedTopPercent ?? 50;
  const fill = arcFillRatio(estimated);
  const targetDashOffset = ARC_CIRCUMFERENCE * (1 - fill);

  return (
    <section className={s.stageScreen}>
      <div className={`${s.container} ${s.stageInner}`}>
        <AnimatePresence mode="wait">
          {!revealed || !canReveal ? (
            <motion.div
              key="rank-input"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
              className={s.rankInputWrap}
            >
              <div className={s.stageHeader}>
                <h1 className={s.stageTitle}>{copy.rankTest.title}</h1>
                <p className={s.stageLead}>{copy.rankTest.lead}</p>
              </div>

              <div className={s.profileBar}>
                <label className={s.profileField}>
                  <span className={s.fieldLabel}>{copy.fields.age}</span>
                  <input
                    className={`${s.input} ${s.mono}`}
                    type="number"
                    min={18}
                    max={120}
                    inputMode="numeric"
                    value={age}
                    onChange={(e) => onAgeChange(e.target.value)}
                  />
                </label>

                <label className={s.profileField}>
                  <span className={s.fieldLabel}>{copy.fields.bodyweight}</span>
                  <input
                    className={`${s.input} ${s.mono}`}
                    type="number"
                    min={30}
                    max={250}
                    step="0.5"
                    inputMode="decimal"
                    value={bodyweightKg}
                    onChange={(e) => onBodyweightChange(e.target.value)}
                  />
                </label>

                <div className={s.profileDiscipline}>
                  <span className={s.fieldLabel}>{copy.fields.discipline}</span>
                  <div className={s.disciplineGroup} role="group" aria-label={copy.fields.discipline}>
                    {DISCIPLINES.map((item) => {
                      const active = discipline === item;
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => onDisciplineChange(item)}
                          aria-pressed={active}
                          className={`${s.disciplineBtn} ${active ? s.disciplineBtnActive : ''}`}
                        >
                          {copy.disciplines[item]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className={s.stationGrid}>
                {EDITION_01_STATIONS.map((station) => {
                  const raw = benchmarks[station.id] ?? '';
                  const scored = liveScore.stationScores.find((st) => st.id === station.id);
                  const isActive = Boolean(scored);
                  const stCopy = copy.stations[station.id];
                  const top1Ref = maleTop1Target(station.id);

                  return (
                    <label
                      key={station.id}
                      className={`${s.stationTile} ${isActive ? s.stationTileActive : ''}`}
                    >
                      <div className={s.stationTileTop}>
                        <span className={s.stationName}>{stCopy.name}</span>
                        <span className={`${s.stationRef} ${s.mono}`}>
                          {copy.rankTest.top1Label}: {top1Ref}
                        </span>
                      </div>

                      <div className={s.stationInputRow}>
                        <input
                          className={`${s.stationInput} ${s.mono}`}
                          type="number"
                          min={station.min}
                          max={station.max}
                          step={station.step}
                          inputMode={station.integer ? 'numeric' : 'decimal'}
                          placeholder={station.placeholder}
                          value={raw}
                          onChange={(e) => onBenchmarkChange(station.id, e.target.value)}
                        />
                        <span className={s.stationUnit}>{stCopy.unitLabel}</span>
                      </div>

                      <span className={s.stationProtocol}>{stCopy.protocol}</span>
                    </label>
                  );
                })}
              </div>

              <div className={s.stageFooter}>
                <button
                  key="btn-reveal-rank"
                  type="button"
                  className={s.primaryBtn}
                  disabled={!canReveal}
                  onClick={() => onRevealChange(true)}
                >
                  {copy.rankTest.cta}
                </button>

                <div className={s.rankFooterMeta}>
                  {liveScore.stationsScored > 0 && (
                    <span className={`${s.enteredCount} ${s.mono}`}>
                      {liveScore.stationsScored}/{EDITION_01_STATIONS.length} {copy.rankTest.enteredSuffix}
                    </span>
                  )}
                  <button
                    key="btn-skip-stats"
                    type="button"
                    className={s.textBtn}
                    onClick={onSkip}
                  >
                    {copy.rankTest.skipCta}
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="rank-reveal"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className={s.revealWrap}
            >
              <div className={s.revealGrid}>
                <div className={s.gaugePanel}>
                  <span className={s.colLabel}>{copy.rankTest.revealCaption}</span>
                  <div className={s.gaugeBox}>
                    <svg className={s.gaugeSvg} viewBox="0 0 200 200" aria-hidden="true">
                      <circle
                        cx="100"
                        cy="100"
                        r={ARC_RADIUS}
                        className={s.gaugeTrack}
                      />
                      <motion.circle
                        cx="100"
                        cy="100"
                        r={ARC_RADIUS}
                        className={s.gaugeArc}
                        strokeDasharray={ARC_CIRCUMFERENCE}
                        initial={{ strokeDashoffset: ARC_CIRCUMFERENCE }}
                        animate={{ strokeDashoffset: targetDashOffset }}
                        transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </svg>
                    <div className={s.gaugeCenter}>
                      <span className={s.gaugePrefix}>{copy.rankTest.topLabel}</span>
                      <span className={`${s.gaugeValue} ${s.mono}`}>
                        {formatTopPercentLabel(liveScore.estimatedTopPercent)}
                      </span>
                      <span className={s.gaugeTier}>
                        {tierLabelForPercent(estimated, copy)}
                      </span>
                    </div>
                  </div>
                  <p className={s.estimateNote}>{copy.rankTest.estimateNote}</p>
                </div>

                <div className={s.insightsPanel}>
                  <div className={s.insightPair}>
                    {strongest && (
                      <div className={`${s.insightCard} ${s.insightCardEdge}`}>
                        <span className={s.insightLabel}>{copy.rankTest.edgeLabel}</span>
                        <strong className={s.insightStation}>
                          {copy.stations[strongest.id].shortName}
                        </strong>
                        <span className={`${s.insightStat} ${s.mono}`}>
                          {formatStationValue(strongest.id, strongest.value)} · {copy.rankTest.topLabel}{' '}
                          {formatTopPercentLabel(strongest.topPercent)}
                        </span>
                      </div>
                    )}
                    {weakest && (
                      <div className={s.insightCard}>
                        <span className={s.insightLabel}>{copy.rankTest.focusLabel}</span>
                        <strong className={s.insightStation}>
                          {copy.stations[weakest.id].shortName}
                        </strong>
                        <span className={`${s.insightStat} ${s.mono}`}>
                          {formatStationValue(weakest.id, weakest.value)} · {copy.rankTest.topLabel}{' '}
                          {formatTopPercentLabel(weakest.topPercent)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className={s.breakdownBox}>
                    <span className={s.colLabel}>{copy.rankTest.breakdownTitle}</span>
                    <ul className={s.breakdownList}>
                      {sortedStations.map((st) => {
                        const pct = Math.round(arcFillRatio(st.topPercent) * 100);
                        return (
                          <li key={st.id} className={s.breakdownRow}>
                            <div className={s.breakdownMeta}>
                              <span className={s.breakdownName}>
                                {copy.stations[st.id].shortName}
                              </span>
                              <span className={`${s.breakdownVals} ${s.mono}`}>
                                {formatStationValue(st.id, st.value)} · {copy.rankTest.topLabel}{' '}
                                {formatTopPercentLabel(st.topPercent)}
                              </span>
                            </div>
                            <div className={s.breakdownTrack}>
                              <motion.div
                                className={s.breakdownFill}
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>

              <div className={s.stageFooter}>
                <button
                  key="btn-edit-numbers"
                  type="button"
                  className={s.secondaryBtn}
                  onClick={() => onRevealChange(false)}
                >
                  {copy.rankTest.editBtn}
                </button>
                <button
                  key="btn-claim-spot"
                  type="button"
                  className={s.primaryBtn}
                  onClick={onClaim}
                >
                  {copy.rankTest.claimCta}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
