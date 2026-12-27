'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  EDITION_01_STATIONS,
  EVENT_SPONSORS,
  type OutdoorMetricId,
} from '@/lib/eventConfig';
import type { EventCopy } from '@/lib/eventCopy';
import { formatTopPercentLabel, scoreOutdoorApplication } from '@/lib/eventScoring';
import type { Discipline } from './RankTestScreen';
import s from './event.module.css';

export interface SubmittedPass {
  applicantNumber: number;
  fullName: string;
  city: string;
  estimatedTopPercent: number | null;
  estimatedTier: string;
}

interface ClaimSpotScreenProps {
  copy: EventCopy;
  age: string;
  bodyweightKg: string;
  discipline: Discipline;
  benchmarks: Partial<Record<OutdoorMetricId, string>>;
  submittedPass: SubmittedPass | null;
  onEditStats: () => void;
  onSubmitted: (pass: SubmittedPass) => void;
  onRestart: () => void;
}

function inferExperience(topPercent: number | null): 'beginner' | 'intermediate' | 'advanced' | 'competitive' {
  if (topPercent === null) return 'intermediate';
  if (topPercent <= 5) return 'competitive';
  if (topPercent <= 15) return 'advanced';
  if (topPercent <= 40) return 'intermediate';
  return 'beginner';
}

export default function ClaimSpotScreen({
  copy,
  age,
  bodyweightKg,
  discipline,
  benchmarks,
  submittedPass,
  onEditStats,
  onSubmitted,
  onRestart,
}: ClaimSpotScreenProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Casablanca');
  const [instagram, setInstagram] = useState('');
  const [canAttendSunday, setCanAttendSunday] = useState(false);
  const [filmingConsent, setFilmingConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const score = useMemo(() => {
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

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2 || !email.includes('@') || phone.replace(/\D/g, '').length < 7) {
      setError(copy.claim.contactError);
      return;
    }
    if (!canAttendSunday || !filmingConsent) {
      setError(copy.claim.consentError);
      return;
    }

    const parsedAge = Number(age) || 24;
    const parsedWeight = Number(bodyweightKg) || 75;
    setSubmitting(true);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          city: city.trim() || 'Casablanca',
          instagram: instagram.trim(),
          discipline,
          experienceLevel: inferExperience(score.estimatedTopPercent),
          sex: 'male',
          age: Math.max(18, Math.min(120, Math.round(parsedAge))),
          bodyweightKg: Math.max(30, Math.min(250, parsedWeight)),
          benchmarks: score.sanitizedBenchmarks,
          canAttendSunday: true,
          filmingConsent: true,
          notes: '',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        code?: string;
        error?: string;
        applicantNumber?: number;
        estimatedTopPercent?: number | null;
        estimatedTier?: string;
      };

      if (res.status === 409 && data.code === 'ALREADY_APPLIED') {
        setError(copy.claim.duplicateError);
        return;
      }
      if (!res.ok) {
        setError(data.error || copy.genericError);
        return;
      }

      onSubmitted({
        applicantNumber: data.applicantNumber ?? 1,
        fullName: fullName.trim(),
        city: city.trim() || 'Casablanca',
        estimatedTopPercent: data.estimatedTopPercent ?? null,
        estimatedTier: data.estimatedTier ?? 'Unranked',
      });
    } catch {
      setError(copy.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={s.stageScreen}>
      <div className={`${s.container} ${s.claimInner}`}>
        {submittedPass ? (
          <motion.div
            key="pass-view"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            className={s.passWrap}
          >
            <article className={s.passCard}>
              <div className={s.passHeader}>
                <div>
                  <span className={s.passEyebrow}>{copy.claim.passEyebrow}</span>
                  <h1 className={s.passTitle}>{submittedPass.fullName}</h1>
                  <span className={s.passCity}>{submittedPass.city}</span>
                </div>
                <span className={`${s.passNumber} ${s.mono}`}>
                  #{String(submittedPass.applicantNumber).padStart(2, '0')}
                </span>
              </div>

              <div className={s.passMeta}>
                <span className={s.passStatusPill}>{copy.claim.passStatus}</span>
                {submittedPass.estimatedTopPercent !== null && (
                  <span className={s.passSeedBadge}>
                    <span>{copy.claim.passSeedLabel}:</span>{' '}
                    <strong className={s.mono}>
                      {copy.rankTest.topLabel} {formatTopPercentLabel(submittedPass.estimatedTopPercent)}
                    </strong>
                  </span>
                )}
              </div>

              <p className={s.passDetailsLine}>{copy.claim.passDetailsLine}</p>
              <p className={s.passBody}>{copy.claim.passBody}</p>

              <div className={s.passSponsors}>
                {EVENT_SPONSORS.map((sp) => (
                  <span key={sp.id}>{sp.domain}</span>
                ))}
              </div>
            </article>

            <div className={s.passActions}>
              <button
                key="btn-restart"
                type="button"
                className={s.secondaryBtn}
                onClick={onRestart}
              >
                {copy.claim.restartBtn}
              </button>
              <div className={s.portalMicroLinks}>
                <Link href="/about">{copy.footerAbout}</Link>
                <Link href="/privacy">{copy.footerPrivacy}</Link>
              </div>
            </div>
          </motion.div>
        ) : (
          <div className={s.claimWrap}>
            <div className={s.stageHeader}>
              <h1 className={s.stageTitle}>{copy.claim.title}</h1>
              <p className={s.stageLead}>{copy.claim.lead}</p>
            </div>

            <div className={s.summaryBar}>
              <div className={s.summaryInfo}>
                <span>
                  {copy.claim.summaryMale} · {copy.disciplines[discipline]}
                </span>
                <span className={s.mono}>
                  {Number(age) || 24}y · {Number(bodyweightKg) || 75}kg
                </span>
                {score.estimatedTopPercent !== null && (
                  <span className={s.summarySeed}>
                    {copy.claim.summarySeedPrefix}:{' '}
                    <strong className={s.mono}>
                      {copy.rankTest.topLabel} {formatTopPercentLabel(score.estimatedTopPercent)}
                    </strong>
                  </span>
                )}
              </div>
              <button
                key="btn-summary-edit"
                type="button"
                className={s.summaryEditBtn}
                onClick={onEditStats}
              >
                {copy.claim.summaryEdit}
              </button>
            </div>

            <form onSubmit={handleSubmit} className={s.formShell} noValidate>
              <div className={s.fieldGrid}>
                <label className={`${s.field} ${s.fieldFull}`}>
                  <span className={s.fieldLabel}>{copy.fields.fullName}</span>
                  <input
                    className={s.input}
                    type="text"
                    required
                    autoComplete="name"
                    placeholder={copy.fields.fullNamePlaceholder}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </label>

                <label className={s.field}>
                  <span className={s.fieldLabel}>{copy.fields.phone}</span>
                  <input
                    className={`${s.input} ${s.mono}`}
                    type="tel"
                    required
                    autoComplete="tel"
                    placeholder="06 12 34 56 78"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </label>

                <label className={s.field}>
                  <span className={s.fieldLabel}>{copy.fields.email}</span>
                  <input
                    className={s.input}
                    type="email"
                    required
                    autoComplete="email"
                    placeholder={copy.fields.emailPlaceholder}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>

                <label className={s.field}>
                  <span className={s.fieldLabel}>{copy.fields.city}</span>
                  <input
                    className={s.input}
                    type="text"
                    placeholder={copy.fields.cityPlaceholder}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </label>

                <label className={s.field}>
                  <span className={s.fieldLabel}>
                    {copy.fields.instagram}{' '}
                    <span className={s.fieldOptional}>({copy.fields.optional})</span>
                  </span>
                  <input
                    className={s.input}
                    type="text"
                    placeholder="@handle"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                  />
                  <span className={s.fieldHint}>{copy.claim.instagramHint}</span>
                </label>
              </div>

              <div className={s.consentStack}>
                <label className={s.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={canAttendSunday}
                    onChange={(e) => setCanAttendSunday(e.target.checked)}
                  />
                  <span>{copy.claim.attendanceConsent}</span>
                </label>

                <label className={s.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={filmingConsent}
                    onChange={(e) => setFilmingConsent(e.target.checked)}
                  />
                  <span>{copy.claim.filmingConsent}</span>
                </label>
              </div>

              {error && (
                <p role="alert" className={s.errorBox}>
                  {error}
                </p>
              )}

              <div className={s.claimSubmitRow}>
                <button
                  key="btn-submit-waitlist"
                  type="submit"
                  className={`${s.primaryBtn} ${s.submitFull}`}
                  disabled={submitting}
                >
                  {submitting ? copy.claim.submittingBtn : copy.claim.submitBtn}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
