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

interface StationsShowcaseProps {
  copy: EventCopy;
  activeStationId: OutdoorMetricId;
  onSelectStation: (id: OutdoorMetricId) => void;
}

const BAR_WIDTHS: Record<20 | 10 | 5 | 1, number> = {
  20: 44,
  10: 64,
  5: 82,
  1: 100,
};

export default function StationsShowcase({
  copy,
  activeStationId,
  onSelectStation,
}: StationsShowcaseProps) {
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const activeStation = OUTDOOR_STATIONS.find((st) => st.id === activeStationId) ?? OUTDOOR_STATIONS[0];
  const thresholds = stationThresholdReadings(activeStation.id, sex);

  return (
    <section className={s.section} id="stations">
      <div className={s.container}>
        <div className={s.sectionHeader}>
          <h2 className={s.sectionTitle}>{copy.stationsTitle}</h2>
          <p className={s.sectionLead}>{copy.stationsLead}</p>
        </div>

        <div className={s.stationsSplit}>
          <div className={s.stationList} role="tablist" aria-label={copy.stationsTitle}>
            {OUTDOOR_STATIONS.map((station) => {
              const active = station.id === activeStation.id;
              return (
                <button
                  key={station.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectStation(station.id)}
                  className={`${s.stationRow} ${active ? s.stationRowActive : ''}`}
                >
                  {active && (
                    <motion.span
                      layoutId="active-station-bar"
                      className={s.stationActiveBar}
                      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                    />
                  )}
                  <span>
                    <span className={s.stationRowTitle}>{copy.stations[station.id].name}</span>
                    <span className={s.stationRowArea}>{copy.areaLabels[station.area]}</span>
                  </span>
                  <span className={`${s.stationRowUnit} ${s.mono}`}>
                    {copy.stations[station.id].unitLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className={s.stationInspector}>
            <div className={s.inspectorTop}>
              <h3 className={s.inspectorName}>{copy.stations[activeStation.id].name}</h3>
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
                          layoutId="station-sex-pill"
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

            <p className={s.inspectorProtocol}>{copy.stations[activeStation.id].protocol}</p>

            <div className={s.thresholdList}>
              {thresholds.map((item) => {
                const elite = item.topPercent === 1;
                return (
                  <div key={item.topPercent} className={s.thresholdRow}>
                    <span className={`${s.thresholdLabel} ${elite ? s.thresholdLabelElite : ''}`}>
                      {copy.topLabel} {item.topPercent}%
                    </span>
                    <div className={s.thresholdTrack}>
                      <motion.div
                        key={`${activeStation.id}-${sex}-${item.topPercent}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${BAR_WIDTHS[item.topPercent]}%` }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                        className={`${s.thresholdBar} ${elite ? s.thresholdBarElite : ''}`}
                      />
                    </div>
                    <span className={`${s.thresholdValue} ${s.mono}`}>
                      {formatStationValue(activeStation.id, item.value)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
