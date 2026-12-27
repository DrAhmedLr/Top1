'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import {
  OUTDOOR_STATIONS,
  formatStationValue,
  stationThresholdReadings,
  type OutdoorMetricId,
} from '@/lib/eventConfig';
import type { EventCopy } from '@/lib/eventCopy';
import s from './event.module.css';

export default function EventFlowAndStandards({ copy }: { copy: EventCopy }) {
  const [activeId, setActiveId] = useState<OutdoorMetricId>('pullups');
  const [sex, setSex] = useState<'male' | 'female'>('male');

  const thresholds = stationThresholdReadings(activeId, sex).filter(
    (t) => t.topPercent === 10 || t.topPercent === 5 || t.topPercent === 1,
  );

  return (
    <section className={s.section} id="event">
      <div className={s.container}>
        <h2 className={s.sectionTitle}>{copy.flowTitle}</h2>

        <div className={s.flowGrid}>
          {copy.flowSteps.map((step, idx) => (
            <div
              key={step.time}
              className={`${s.flowCard} ${idx === 2 ? s.flowCardAccent : ''}`}
            >
              <span className={`${s.flowTime} ${s.mono}`}>{step.time}</span>
              <h3 className={s.flowHeading}>{step.title}</h3>
              <p className={s.flowDetail}>{step.detail}</p>
            </div>
          ))}
        </div>

        <div className={s.standardsBox}>
          <div className={s.standardsHeader}>
            <h3 className={s.standardsTitle}>{copy.standardsTitle}</h3>
            <div className={s.sexToggle} role="group" aria-label={copy.fields.sex}>
              {(['male', 'female'] as const).map((option) => {
                const selected = sex === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSex(option)}
                    className={`${s.sexBtn} ${selected ? s.sexBtnActive : ''}`}
                    aria-pressed={selected}
                  >
                    {selected && (
                      <motion.span
                        layoutId="standards-sex-pill"
                        className={s.langPillBg}
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      />
                    )}
                    <span className={s.langBtnLabel}>
                      {option === 'male' ? copy.maleLabel : copy.femaleLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={s.stationTabs} role="tablist" aria-label={copy.standardsTitle}>
            {OUTDOOR_STATIONS.map((station) => {
              const active = station.id === activeId;
              return (
                <button
                  key={station.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveId(station.id)}
                  className={`${s.stationTab} ${active ? s.stationTabActive : ''}`}
                >
                  {copy.stations[station.id].shortName}
                </button>
              );
            })}
          </div>

          <div className={s.standardsResult}>
            <p className={s.standardsProtocol}>{copy.stations[activeId].protocol}</p>
            {thresholds.map((item) => {
              const elite = item.topPercent === 1;
              return (
                <motion.div
                  key={`${activeId}-${sex}-${item.topPercent}`}
                  initial={{ opacity: 0.4, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`${s.statBlock} ${elite ? s.statBlockElite : ''}`}
                >
                  <span className={s.statLabel}>
                    {copy.topLabel} {item.topPercent}%
                  </span>
                  <span className={`${s.statVal} ${s.mono}`}>
                    {formatStationValue(activeId, item.value)}
                  </span>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
