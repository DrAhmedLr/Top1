'use client';

import { motion } from 'motion/react';
import {
  EVENT_CONFIG,
  OUTDOOR_STATIONS,
  formatStationValue,
  stationThresholdReadings,
  type OutdoorMetricId,
} from '@/lib/eventConfig';
import type { EventCopy } from '@/lib/eventCopy';
import s from './event.module.css';

interface ChronographDialProps {
  activeId: OutdoorMetricId;
  onSelect: (id: OutdoorMetricId) => void;
  copy: EventCopy;
}

const CX = 200;
const CY = 200;
const R_OUTER = 176;
const R_STATION = 148;

function polar(angleDeg: number, radius: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) };
}

export default function ChronographDial({ activeId, onSelect, copy }: ChronographDialProps) {
  const activeStation = OUTDOOR_STATIONS.find((st) => st.id === activeId) ?? OUTDOOR_STATIONS[0];
  const top1 = stationThresholdReadings(activeStation.id, 'male').find((r) => r.topPercent === 1);
  const ticks = Array.from({ length: 56 }, (_, idx) => {
    const angle = (idx / 56) * 360;
    const major = idx % 8 === 0;
    const p1 = polar(angle, major ? R_OUTER - 14 : R_OUTER - 8);
    const p2 = polar(angle, R_OUTER);
    return { idx, major, p1, p2 };
  });

  return (
    <div className={s.dialShell}>
      <div className={s.dialSvgWrap}>
        <svg viewBox="0 0 400 400" className={s.dialSvg} role="img" aria-label={copy.dialCaption}>
          <circle cx={CX} cy={CY} r={R_OUTER} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <circle cx={CX} cy={CY} r={R_STATION} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1" strokeDasharray="2 5" />
          <circle cx={CX} cy={CY} r="108" fill="rgba(9,12,17,0.72)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

          {ticks.map((t) => (
            <line
              key={t.idx}
              x1={t.p1.x}
              y1={t.p1.y}
              x2={t.p2.x}
              y2={t.p2.y}
              stroke={t.major ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.14)'}
              strokeWidth={t.major ? 1.5 : 1}
            />
          ))}

          {/* Animated spring needle */}
          <motion.g
            initial={false}
            animate={{ rotate: activeStation.angleDeg }}
            transition={{ type: 'spring', stiffness: 190, damping: 24, mass: 0.9 }}
            style={{ transformOrigin: `${CX}px ${CY}px` }}
          >
            <line
              x1={CX}
              y1={CY - 108}
              x2={CX}
              y2={CY - R_STATION}
              stroke="#0A84FF"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx={CX} cy={CY - R_STATION} r="9" fill="rgba(10,132,255,0.22)" />
            <circle cx={CX} cy={CY - R_STATION} r="4.5" fill="#0A84FF" />
          </motion.g>

          {/* Clickable station nodes */}
          {OUTDOOR_STATIONS.map((station) => {
            const p = polar(station.angleDeg, R_STATION);
            const active = station.id === activeStation.id;
            return (
              <g
                key={station.id}
                onClick={() => onSelect(station.id)}
                style={{ cursor: 'pointer' }}
                role="button"
                tabIndex={0}
                aria-label={copy.stations[station.id].name}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(station.id);
                  }
                }}
              >
                <circle cx={p.x} cy={p.y} r="18" fill="transparent" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={active ? 5.5 : 3.5}
                  fill={active ? '#0A84FF' : 'rgba(245,247,250,0.52)'}
                />
              </g>
            );
          })}
        </svg>

        <div className={s.dialCenter}>
          <span className={`${s.dialCoords} ${s.mono}`}>{EVENT_CONFIG.coordinates}</span>
          <motion.span
            key={activeStation.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className={s.dialActiveName}
          >
            {copy.stations[activeStation.id].name}
          </motion.span>
          {top1 && (
            <span className={`${s.dialActiveTarget} ${s.mono}`}>
              {copy.topLabel} 1% · {formatStationValue(activeStation.id, top1.value)}
            </span>
          )}
          <span className={s.dialTag}>{copy.stations[activeStation.id].unitLabel}</span>
        </div>
      </div>

      <div className={s.dialButtons} role="tablist" aria-label={copy.stationsTitle}>
        {OUTDOOR_STATIONS.map((station) => {
          const active = station.id === activeStation.id;
          return (
            <button
              key={station.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(station.id)}
              className={`${s.dialChip} ${active ? s.dialChipActive : ''}`}
            >
              {copy.stations[station.id].shortName}
            </button>
          );
        })}
      </div>
    </div>
  );
}
