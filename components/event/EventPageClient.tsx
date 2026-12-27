'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MotionConfig, motion } from 'motion/react';
import { useTranslations } from '@/components/providers/LocaleProvider';
import type { OutdoorMetricId } from '@/lib/eventConfig';
import { getEventCopy } from '@/lib/eventCopy';
import type { Locale } from '@/lib/i18n';
import HeroSection from './HeroSection';
import { ScheduleAndLeaders, SponsorsStrip } from './SponsorsAndLeaders';
import StationsShowcase from './StationsShowcase';
import WaitlistQualifier from './WaitlistQualifier';
import s from './event.module.css';

interface EventPageClientProps {
  initialApplicantCount: number;
  initialAcceptedCount: number;
}

const LOCALES: ReadonlyArray<{ code: Locale; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'fr', label: 'FR' },
  { code: 'ar', label: 'AR' },
];

export default function EventPageClient({
  initialApplicantCount,
  initialAcceptedCount,
}: EventPageClientProps) {
  const { locale, setLocale } = useTranslations();
  const copy = getEventCopy(locale);
  const [activeStationId, setActiveStationId] = useState<OutdoorMetricId>('pullups');
  const [applicantCount, setApplicantCount] = useState(initialApplicantCount);

  return (
    <MotionConfig reducedMotion="user">
      <div className={s.root} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
        <header className={s.nav}>
          <div className={`${s.container} ${s.navInner}`}>
            <div className={s.brandGroup}>
              <Link href="/" className={s.wordmark}>
                <span>TOP</span>
                <span className={s.wordmarkAccent}>1</span>
              </Link>
              <span className={s.editionPill}>
                <span className={s.liveDot} aria-hidden="true" />
                {copy.navEdition}
              </span>
            </div>

            <nav className={s.navActions} aria-label="Primary">
              <div className={s.langGroup} role="group" aria-label="Language">
                {LOCALES.map((item) => {
                  const active = locale === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setLocale(item.code)}
                      className={`${s.langBtn} ${active ? s.langBtnActive : ''}`}
                      aria-pressed={active}
                    >
                      {active && (
                        <motion.span
                          layoutId="event-lang-pill"
                          className={s.langPillBg}
                          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                        />
                      )}
                      <span className={s.langBtnLabel}>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <Link href="/login" className={s.navLogin}>
                {copy.navLogin}
              </Link>
              <a href="#apply" className={s.navApply}>
                {copy.navApply}
              </a>
            </nav>
          </div>
        </header>

        <main>
          <HeroSection
            copy={copy}
            applicantCount={applicantCount}
            acceptedCount={initialAcceptedCount}
            activeStationId={activeStationId}
            onSelectStation={setActiveStationId}
          />
          <SponsorsStrip copy={copy} />
          <StationsShowcase
            copy={copy}
            activeStationId={activeStationId}
            onSelectStation={setActiveStationId}
          />
          <ScheduleAndLeaders copy={copy} />
          <WaitlistQualifier
            copy={copy}
            onSubmitted={() => setApplicantCount((prev) => prev + 1)}
          />
        </main>

        <footer className={s.footer}>
          <div className={`${s.container} ${s.footerInner}`}>
            <span>{copy.footerNote}</span>
            <div className={s.footerLinks}>
              <Link href="/about">{copy.footerAbout}</Link>
              <Link href="/privacy">{copy.footerPrivacy}</Link>
              <Link href="/login">{copy.navLogin}</Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
