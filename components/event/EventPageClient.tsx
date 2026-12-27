'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useTranslations } from '@/components/providers/LocaleProvider';
import type { OutdoorMetricId } from '@/lib/eventConfig';
import { getEventCopy } from '@/lib/eventCopy';
import type { Locale } from '@/lib/i18n';
import BriefingScreen from './BriefingScreen';
import ClaimSpotScreen, { type SubmittedPass } from './ClaimSpotScreen';
import PortalScreen from './PortalScreen';
import RankTestScreen, { type Discipline } from './RankTestScreen';
import s from './event.module.css';

interface EventPageClientProps {
  initialApplicantCount: number;
  initialAcceptedCount: number;
}

type Stage = 0 | 1 | 2 | 3;

const LOCALES: ReadonlyArray<{ code: Locale; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'fr', label: 'FR' },
  { code: 'ar', label: 'AR' },
];

const STAGES: readonly Stage[] = [0, 1, 2, 3];

export default function EventPageClient({
  initialApplicantCount,
}: EventPageClientProps) {
  const { locale, setLocale } = useTranslations();
  const copy = getEventCopy(locale);
  const isRtl = locale === 'ar';

  const [stage, setStage] = useState<Stage>(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [applicantCount, setApplicantCount] = useState(initialApplicantCount);

  const [age, setAge] = useState('24');
  const [bodyweightKg, setBodyweightKg] = useState('75');
  const [discipline, setDiscipline] = useState<Discipline>('hybrid');
  const [benchmarks, setBenchmarks] = useState<Partial<Record<OutdoorMetricId, string>>>({});
  const [rankRevealed, setRankRevealed] = useState(false);
  const [submittedPass, setSubmittedPass] = useState<SubmittedPass | null>(null);

  function goToStage(next: Stage) {
    if (next === stage) return;
    setDirection(next > stage ? 1 : -1);
    setStage(next);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleBack() {
    if (stage === 2 && rankRevealed) {
      setRankRevealed(false);
      return;
    }
    if (stage > 0) {
      goToStage((stage - 1) as Stage);
    }
  }

  function handleRestart() {
    setSubmittedPass(null);
    setRankRevealed(false);
    goToStage(0);
  }

  const slideFactor = isRtl ? -1 : 1;

  return (
    <MotionConfig reducedMotion="user">
      <div className={s.root} dir={isRtl ? 'rtl' : 'ltr'}>
        <header className={`${s.nav} ${stage === 0 ? s.navOverlay : ''}`}>
          <div className={`${s.container} ${s.navInner}`}>
            <div className={s.navLeft}>
              <button
                type="button"
                className={s.wordmarkBtn}
                onClick={() => (submittedPass ? handleRestart() : goToStage(0))}
                aria-label="TOP1"
              >
                <span className={s.wordmark}>
                  <span>TOP</span>
                  <span className={s.wordmarkAccent}>1</span>
                </span>
              </button>

              {stage > 0 && !submittedPass && (
                <div className={s.navStepGroup}>
                  <button
                    type="button"
                    className={s.navBackBtn}
                    onClick={handleBack}
                    aria-label={copy.navBack}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-hidden="true"
                      className={s.navBackIcon}
                    >
                      <path
                        d="M10 3L5 8l5 5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span className={s.navBackLabel}>{copy.navBack}</span>
                  </button>

                  <div className={s.progressSegments} aria-label={`${stage + 1} / 4`}>
                    {STAGES.map((item) => (
                      <span
                        key={item}
                        className={`${s.progressSeg} ${item <= stage ? s.progressSegActive : ''}`}
                      />
                    ))}
                  </div>
                </div>
              )}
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
            </nav>
          </div>
        </header>

        <main className={s.viewportMain}>
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={stage}
              custom={direction}
              initial={{ opacity: 0, x: direction * slideFactor * 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * slideFactor * -28 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className={s.stageFrame}
            >
              {stage === 0 && (
                <PortalScreen
                  copy={copy}
                  applicantCount={applicantCount}
                  onEnter={() => goToStage(1)}
                />
              )}
              {stage === 1 && (
                <BriefingScreen
                  copy={copy}
                  onContinue={() => goToStage(2)}
                />
              )}
              {stage === 2 && (
                <RankTestScreen
                  copy={copy}
                  age={age}
                  bodyweightKg={bodyweightKg}
                  discipline={discipline}
                  benchmarks={benchmarks}
                  revealed={rankRevealed}
                  onAgeChange={setAge}
                  onBodyweightChange={setBodyweightKg}
                  onDisciplineChange={setDiscipline}
                  onBenchmarkChange={(id, val) =>
                    setBenchmarks((prev) => ({ ...prev, [id]: val }))
                  }
                  onRevealChange={setRankRevealed}
                  onClaim={() => goToStage(3)}
                  onSkip={() => {
                    setRankRevealed(false);
                    goToStage(3);
                  }}
                />
              )}
              {stage === 3 && (
                <ClaimSpotScreen
                  copy={copy}
                  age={age}
                  bodyweightKg={bodyweightKg}
                  discipline={discipline}
                  benchmarks={benchmarks}
                  submittedPass={submittedPass}
                  onEditStats={() => {
                    setRankRevealed(false);
                    goToStage(2);
                  }}
                  onSubmitted={(pass) => {
                    setSubmittedPass(pass);
                    setApplicantCount((prev) => prev + 1);
                  }}
                  onRestart={handleRestart}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}
