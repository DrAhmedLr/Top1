'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { EVENT_CONFIG } from '@/lib/eventConfig';
import type { EventCopy } from '@/lib/eventCopy';
import s from './event.module.css';

interface HeroSectionProps {
  copy: EventCopy;
  applicantCount: number;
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

export default function HeroSection({ copy, applicantCount }: HeroSectionProps) {
  const targetMs = Date.parse(EVENT_CONFIG.isoStart);
  const [countdown, setCountdown] = useState<TimeParts | null>(null);

  useEffect(() => {
    setCountdown(computeCountdown(targetMs));
    const id = window.setInterval(() => {
      setCountdown(computeCountdown(targetMs));
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetMs]);

  return (
    <section className={s.hero}>
      <div className={s.heroMedia} aria-hidden="true">
        <img
          src="/images/challenge-hero.webp"
          alt=""
          className={s.heroImg}
          fetchPriority="high"
        />
        <div className={s.heroScrim} />
      </div>

      <div className={s.container}>
        <div className={s.heroContent}>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={s.heroMeta}
          >
            <span className={s.liveDot} aria-hidden="true" />
            <span>{copy.heroMeta}</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className={s.heroTitle}
          >
            {copy.heroTitle}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className={s.heroLead}
          >
            {copy.heroLead}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={s.heroActionRow}
          >
            <a href="#apply" className={s.primaryBtn}>
              {copy.heroCta}
            </a>
            <span className={s.heroScarcity}>
              {applicantCount >= 15
                ? `${applicantCount} ${copy.appliedCountSuffix} · ${copy.heroScarcity}`
                : copy.heroScarcity}
            </span>
          </motion.div>

          <div className={s.heroCountdownBar}>
            {countdown && countdown.started ? (
              <span className={`${s.countdownVal} ${s.mono}`}>{copy.eventLiveLabel}</span>
            ) : (
              <div className={s.countdown} aria-live="off">
                <div className={s.countdownItem}>
                  <span className={`${s.countdownVal} ${s.mono}`}>
                    {countdown ? pad2(countdown.days) : '--'}
                  </span>
                  <span className={s.countdownUnit}>{copy.countdownLabels.days}</span>
                </div>
                <div className={s.countdownItem}>
                  <span className={`${s.countdownVal} ${s.mono}`}>
                    {countdown ? pad2(countdown.hours) : '--'}
                  </span>
                  <span className={s.countdownUnit}>{copy.countdownLabels.hours}</span>
                </div>
                <div className={s.countdownItem}>
                  <span className={`${s.countdownVal} ${s.mono}`}>
                    {countdown ? pad2(countdown.minutes) : '--'}
                  </span>
                  <span className={s.countdownUnit}>{copy.countdownLabels.minutes}</span>
                </div>
                <div className={s.countdownItem}>
                  <span className={`${s.countdownVal} ${s.mono}`}>
                    {countdown ? pad2(countdown.seconds) : '--'}
                  </span>
                  <span className={s.countdownUnit}>{copy.countdownLabels.seconds}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
