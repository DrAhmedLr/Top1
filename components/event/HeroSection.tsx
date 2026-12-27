'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { EVENT_CONFIG, type OutdoorMetricId } from '@/lib/eventConfig';
import type { EventCopy } from '@/lib/eventCopy';
import ChronographDial from './ChronographDial';
import s from './event.module.css';

interface HeroSectionProps {
  copy: EventCopy;
  applicantCount: number;
  acceptedCount: number;
  activeStationId: OutdoorMetricId;
  onSelectStation: (id: OutdoorMetricId) => void;
}

interface TimeParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  started: boolean;
}

function computeCountdown(targetMs: number): TimeParts {
  const diff = Math.max(0, targetMs - Date.now());
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, started: true };
  }
  const totalSec = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
    started: false,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export default function HeroSection({
  copy,
  applicantCount,
  acceptedCount,
  activeStationId,
  onSelectStation,
}: HeroSectionProps) {
  const targetMs = Date.parse(EVENT_CONFIG.isoStart);
  const [countdown, setCountdown] = useState<TimeParts | null>(null);

  useEffect(() => {
    setCountdown(computeCountdown(targetMs));
    const id = window.setInterval(() => {
      setCountdown(computeCountdown(targetMs));
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetMs]);

  const acceptedPct = Math.min(100, Math.round((acceptedCount / EVENT_CONFIG.cap) * 100));

  return (
    <section className={s.hero}>
      <div className={`${s.container} ${s.heroGrid}`}>
        <div className={s.heroCopy}>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={s.heroMetaLine}
          >
            <span className={s.heroMetaPlace}>{copy.heroLocation}</span>
            <span className={s.mono}>{copy.heroDate}</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className={s.heroTitle}
          >
            {copy.heroTitle}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className={s.heroLead}
          >
            {copy.heroLead}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={s.heroActions}
          >
            <a href="#apply" className={s.primaryBtn}>
              {copy.heroCta}
            </a>
            <Link href="/login" className={s.secondaryBtn}>
              {copy.heroSecondary}
            </Link>
          </motion.div>

          <div className={s.telemetryRow}>
            {countdown && countdown.started ? (
              <div className={s.countdownCell}>
                <span className={`${s.countdownValue} ${s.mono}`}>08:00</span>
                <span className={s.countdownLabel}>{copy.eventLiveLabel}</span>
              </div>
            ) : (
              <div className={s.countdown} aria-live="off">
                <div className={s.countdownCell}>
                  <span className={`${s.countdownValue} ${s.mono}`}>
                    {countdown ? pad2(countdown.days) : '--'}
                  </span>
                  <span className={s.countdownLabel}>{copy.countdownLabels.days}</span>
                </div>
                <div className={s.countdownCell}>
                  <span className={`${s.countdownValue} ${s.mono}`}>
                    {countdown ? pad2(countdown.hours) : '--'}
                  </span>
                  <span className={s.countdownLabel}>{copy.countdownLabels.hours}</span>
                </div>
                <div className={s.countdownCell}>
                  <span className={`${s.countdownValue} ${s.mono}`}>
                    {countdown ? pad2(countdown.minutes) : '--'}
                  </span>
                  <span className={s.countdownLabel}>{copy.countdownLabels.minutes}</span>
                </div>
                <div className={s.countdownCell}>
                  <span className={`${s.countdownValue} ${s.mono}`}>
                    {countdown ? pad2(countdown.seconds) : '--'}
                  </span>
                  <span className={s.countdownLabel}>{copy.countdownLabels.seconds}</span>
                </div>
              </div>
            )}

            <div className={s.capacityBlock}>
              <div className={s.capacityText}>
                <span>{copy.capacityLabel}</span>
                <strong className={s.mono}>
                  {acceptedCount}/{EVENT_CONFIG.cap}
                </strong>
              </div>
              <div className={s.capacityTrack}>
                <motion.div
                  className={s.capacityFill}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(acceptedPct, applicantCount > 0 ? 6 : 2)}%` }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <span className={s.capacityText}>
                <span>
                  <strong className={s.mono}>{applicantCount}</strong> {copy.appliedSuffix}
                </span>
              </span>
            </div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        >
          <ChronographDial
            activeId={activeStationId}
            onSelect={onSelectStation}
            copy={copy}
          />
        </motion.div>
      </div>
    </section>
  );
}
