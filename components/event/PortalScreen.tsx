'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { EVENT_CONFIG, EVENT_SPONSORS } from '@/lib/eventConfig';
import type { EventCopy } from '@/lib/eventCopy';
import s from './event.module.css';

interface PortalScreenProps {
  copy: EventCopy;
  applicantCount: number;
  onEnter: () => void;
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

export default function PortalScreen({ copy, applicantCount, onEnter }: PortalScreenProps) {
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
    <section className={s.portal}>
      <div className={s.portalMedia} aria-hidden="true">
        <div className={s.portalImgWrap}>
          <motion.img
            src="/images/challenge-hero.webp"
            alt=""
            className={s.portalImg}
            fetchPriority="high"
            initial={{ scale: 1.045 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
        <div className={s.portalScrim} />
      </div>

      <div className={`${s.container} ${s.portalBody}`}>
        <div className={s.portalMain}>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={s.portalDateRow}
          >
            <span className={s.liveDot} aria-hidden="true" />
            <span>{copy.portal.dateLocation}</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className={s.portalTitle}
          >
            {copy.portal.title}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className={s.portalLead}
          >
            {copy.portal.lead}
          </motion.p>

          <motion.ul
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={s.portalBeats}
          >
            {copy.portal.beats.map((beat) => (
              <li key={beat} className={s.portalBeat}>
                <span className={s.portalBeatTick} aria-hidden="true" />
                <span>{beat}</span>
              </li>
            ))}
          </motion.ul>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className={s.countdownDock}
            aria-live="off"
          >
            {countdown && countdown.started ? (
              <span className={`${s.countdownLive} ${s.mono}`}>{copy.portal.eventLiveLabel}</span>
            ) : (
              <div className={s.countdownGrid}>
                {(
                  [
                    ['days', countdown ? pad2(countdown.days) : '--'],
                    ['hours', countdown ? pad2(countdown.hours) : '--'],
                    ['minutes', countdown ? pad2(countdown.minutes) : '--'],
                    ['seconds', countdown ? pad2(countdown.seconds) : '--'],
                  ] as const
                ).map(([key, value]) => (
                  <div key={key} className={s.countdownCell}>
                    <span className={`${s.countdownVal} ${s.mono}`}>{value}</span>
                    <span className={s.countdownLabel}>{copy.portal.countdownLabels[key]}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className={s.portalActionRow}
          >
            <button
              key="btn-enter-challenge"
              type="button"
              className={s.primaryBtn}
              onClick={onEnter}
            >
              {copy.portal.cta}
            </button>
            <span className={s.portalScarcity}>
              {applicantCount >= 15
                ? `${applicantCount} ${copy.portal.appliedSuffix} · ${copy.portal.scarcity}`
                : copy.portal.scarcity}
            </span>
          </motion.div>
        </div>

        <footer className={s.portalSponsorsBar}>
          <div className={s.portalSponsorsGroup}>
            <span className={s.sponsorsLabel}>{copy.portal.sponsorsLabel}</span>
            <div className={s.sponsorsRow}>
              {EVENT_SPONSORS.map((sponsor) => (
                <a
                  key={sponsor.id}
                  href={sponsor.url}
                  target="_blank"
                  rel="noreferrer"
                  className={s.sponsorLink}
                >
                  {sponsor.domain}
                </a>
              ))}
            </div>
          </div>

          <div className={s.portalMicroLinks}>
            <Link href="/about">{copy.footerAbout}</Link>
            <Link href="/privacy">{copy.footerPrivacy}</Link>
          </div>
        </footer>
      </div>
    </section>
  );
}
