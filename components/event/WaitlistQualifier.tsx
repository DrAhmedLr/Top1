'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { OUTDOOR_STATIONS, type OutdoorMetricId } from '@/lib/eventConfig';
import type { EventCopy } from '@/lib/eventCopy';
import { formatTopPercentLabel, scoreOutdoorApplication } from '@/lib/eventScoring';
import s from './event.module.css';

interface WaitlistQualifierProps {
  copy: EventCopy;
  onSubmitted: () => void;
}

interface SubmittedPass {
  applicantNumber: number;
  estimatedTopPercent: number | null;
  estimatedTier: string;
}

const RING_RADIUS = 76;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function WaitlistQualifier({ copy, onSubmitted }: WaitlistQualifierProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Casablanca');
  const [instagram, setInstagram] = useState('');
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const [age, setAge] = useState('24');
  const [bodyweightKg, setBodyweightKg] = useState('75');
  const [discipline, setDiscipline] = useState<'calisthenics' | 'lifter' | 'runner' | 'hybrid'>('hybrid');
  const [experienceLevel, setExperienceLevel] = useState<'beginner' | 'intermediate' | 'advanced' | 'competitive'>('intermediate');
  const [benchmarks, setBenchmarks] = useState<Partial<Record<OutdoorMetricId, string>>>({});
  const [notes, setNotes] = useState('');
  const [canAttendSunday, setCanAttendSunday] = useState(true);
  const [filmingConsent, setFilmingConsent] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pass, setPass] = useState<SubmittedPass | null>(null);

  const liveScore = useMemo(() => {
    const numeric: Partial<Record<OutdoorMetricId, number>> = {};
    for (const station of OUTDOOR_STATIONS) {
      const raw = benchmarks[station.id];
      if (!raw || !raw.trim()) continue;
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) numeric[station.id] = n;
    }
    return scoreOutdoorApplication({
      sex,
      age: Number(age) || 24,
      bodyweightKg: Number(bodyweightKg) || 75,
      benchmarks: numeric,
    });
  }, [sex, age, bodyweightKg, benchmarks]);

  const ringProgress = useMemo(() => {
    if (liveScore.estimatedTopPercent === null) return 0.08;
    const strength = 1 - Math.log10(Math.max(1, liveScore.estimatedTopPercent)) / 2;
    return Math.max(0.12, Math.min(1, strength));
  }, [liveScore.estimatedTopPercent]);

  function handleNextFromStep1() {
    setError(null);
    if (fullName.trim().length < 2 || !email.includes('@') || phone.replace(/\D/g, '').length < 7) {
      setError(copy.genericError);
      return;
    }
    setStep(2);
  }

  function handleNextFromStep2() {
    setError(null);
    const parsedAge = Number(age);
    const parsedWeight = Number(bodyweightKg);
    if (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 120) {
      setError(copy.genericError);
      return;
    }
    if (!Number.isFinite(parsedWeight) || parsedWeight < 30 || parsedWeight > 250) {
      setError(copy.genericError);
      return;
    }
    setStep(3);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step === 1) {
      handleNextFromStep1();
      return;
    }
    if (step === 2) {
      handleNextFromStep2();
      return;
    }
    setError(null);
    if (!canAttendSunday || !filmingConsent) {
      setError(copy.genericError);
      return;
    }
    setSubmitting(true);
    try {
      const payloadBenchmarks: Partial<Record<OutdoorMetricId, number>> = {};
      for (const station of OUTDOOR_STATIONS) {
        const raw = benchmarks[station.id];
        if (!raw || !raw.trim()) continue;
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) payloadBenchmarks[station.id] = n;
      }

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
          experienceLevel,
          sex,
          age: Number(age),
          bodyweightKg: Number(bodyweightKg),
          benchmarks: payloadBenchmarks,
          notes: notes.trim(),
          canAttendSunday,
          filmingConsent,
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
        setError(copy.duplicateError);
        return;
      }
      if (!res.ok) {
        setError(data.error || copy.genericError);
        return;
      }

      setPass({
        applicantNumber: data.applicantNumber ?? 1,
        estimatedTopPercent: data.estimatedTopPercent ?? null,
        estimatedTier: data.estimatedTier ?? 'Unranked',
      });
      onSubmitted();
    } catch {
      setError(copy.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={s.section} id="apply">
      <div className={s.container}>
        <div className={s.sectionHeader}>
          <h2 className={s.sectionTitle}>{copy.applyTitle}</h2>
          <p className={s.sectionLead}>{copy.applyLead}</p>
        </div>

        <div className={s.qualifierGrid}>
          {pass ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 24 }}
              className={s.passCard}
            >
              <div className={s.passHeader}>
                <div>
                  <span className={s.fieldHint}>{copy.passApplicant}</span>
                  <h3 className={s.passTitle}>{copy.passTitle}</h3>
                </div>
                <span className={`${s.passNumber} ${s.mono}`}>
                  #{String(pass.applicantNumber).padStart(2, '0')}
                </span>
              </div>
              <span className={s.passStatusPill}>{copy.passStatus}</span>
              <p className={s.sectionLead}>{copy.passBody}</p>
              <p className={s.fieldHint}>{copy.passNote}</p>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className={s.formShell} noValidate>
              <div className={s.stepBar}>
                {copy.steps.map((label, idx) => {
                  const num = (idx + 1) as 1 | 2 | 3;
                  const active = step >= num;
                  return (
                    <div key={label} className={`${s.stepItem} ${step === num ? s.stepItemActive : ''}`}>
                      <span>
                        <span className={s.mono}>{num}.</span> {label}
                      </span>
                      <div className={s.stepTrack}>
                        <motion.div
                          className={s.stepFill}
                          initial={false}
                          animate={{ width: active ? '100%' : '0%' }}
                          transition={{ duration: 0.28 }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                {step === 1 && (
                  <motion.div
                    key="step-1"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.2 }}
                    className={s.fieldGrid}
                  >
                    <label className={`${s.field} ${s.fieldFull}`}>
                      <span className={s.fieldLabel}>{copy.fields.fullName}</span>
                      <input
                        className={s.input}
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </label>
                    <label className={s.field}>
                      <span className={s.fieldLabel}>{copy.fields.email}</span>
                      <input
                        className={s.input}
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </label>
                    <label className={s.field}>
                      <span className={s.fieldLabel}>{copy.fields.phone}</span>
                      <input
                        className={`${s.input} ${s.mono}`}
                        type="tel"
                        required
                        placeholder="06 12 34 56 78"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                      <span className={s.fieldHint}>{copy.fields.phoneHint}</span>
                    </label>
                    <label className={s.field}>
                      <span className={s.fieldLabel}>{copy.fields.city}</span>
                      <input
                        className={s.input}
                        type="text"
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
                    </label>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.div
                    key="step-2"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className={s.fieldGrid}>
                      <label className={s.field}>
                        <span className={s.fieldLabel}>{copy.fields.sex}</span>
                        <select
                          className={s.select}
                          value={sex}
                          onChange={(e) => setSex(e.target.value as 'male' | 'female')}
                        >
                          <option value="male">{copy.maleLabel}</option>
                          <option value="female">{copy.femaleLabel}</option>
                        </select>
                      </label>
                      <label className={s.field}>
                        <span className={s.fieldLabel}>{copy.fields.discipline}</span>
                        <select
                          className={s.select}
                          value={discipline}
                          onChange={(e) =>
                            setDiscipline(e.target.value as 'calisthenics' | 'lifter' | 'runner' | 'hybrid')
                          }
                        >
                          {(['calisthenics', 'lifter', 'runner', 'hybrid'] as const).map((d) => (
                            <option key={d} value={d}>
                              {copy.disciplines[d]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className={s.field}>
                        <span className={s.fieldLabel}>{copy.fields.age}</span>
                        <input
                          className={`${s.input} ${s.mono}`}
                          type="number"
                          min={18}
                          max={120}
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                        />
                      </label>
                      <label className={s.field}>
                        <span className={s.fieldLabel}>{copy.fields.bodyweight}</span>
                        <input
                          className={`${s.input} ${s.mono}`}
                          type="number"
                          min={30}
                          max={250}
                          step="0.5"
                          value={bodyweightKg}
                          onChange={(e) => setBodyweightKg(e.target.value)}
                        />
                      </label>
                      <label className={`${s.field} ${s.fieldFull}`}>
                        <span className={s.fieldLabel}>{copy.fields.experience}</span>
                        <select
                          className={s.select}
                          value={experienceLevel}
                          onChange={(e) =>
                            setExperienceLevel(
                              e.target.value as 'beginner' | 'intermediate' | 'advanced' | 'competitive',
                            )
                          }
                        >
                          {(['beginner', 'intermediate', 'advanced', 'competitive'] as const).map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {copy.experiences[lvl]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className={s.benchGrid}>
                      {OUTDOOR_STATIONS.map((station) => (
                        <label key={station.id} className={s.field}>
                          <span className={s.fieldLabel}>
                            {copy.stations[station.id].shortName}{' '}
                            <span className={s.fieldOptional}>
                              ({copy.stations[station.id].unitLabel})
                            </span>
                          </span>
                          <input
                            className={`${s.input} ${s.mono}`}
                            type="number"
                            min={station.min}
                            max={station.max}
                            step={station.step}
                            placeholder={station.placeholder}
                            value={benchmarks[station.id] ?? ''}
                            onChange={(e) =>
                              setBenchmarks((prev) => ({ ...prev, [station.id]: e.target.value }))
                            }
                          />
                        </label>
                      ))}
                    </div>
                  </motion.div>
                )}

                {step === 3 && (
                  <motion.div
                    key="step-3"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.2 }}
                    className={s.authForm}
                  >
                    <label className={s.field}>
                      <span className={s.fieldLabel}>
                        {copy.fields.notes}{' '}
                        <span className={s.fieldOptional}>({copy.fields.optional})</span>
                      </span>
                      <textarea
                        className={s.textarea}
                        placeholder={copy.fields.notesPlaceholder}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </label>
                    <label className={s.checkboxRow}>
                      <input
                        type="checkbox"
                        checked={canAttendSunday}
                        onChange={(e) => setCanAttendSunday(e.target.checked)}
                      />
                      <span>{copy.fields.attendConfirm}</span>
                    </label>
                    <label className={s.checkboxRow}>
                      <input
                        type="checkbox"
                        checked={filmingConsent}
                        onChange={(e) => setFilmingConsent(e.target.checked)}
                      />
                      <span>{copy.fields.filmingConfirm}</span>
                    </label>
                  </motion.div>
                )}
              </AnimatePresence>

              {error && (
                <p role="alert" className={s.errorBox}>
                  {error}
                </p>
              )}

              <div className={s.formActions}>
                {step > 1 ? (
                  <button
                    type="button"
                    className={s.secondaryBtn}
                    onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
                  >
                    {copy.backBtn}
                  </button>
                ) : (
                  <span />
                )}

                {step === 1 && (
                  <button type="button" className={s.primaryBtn} onClick={handleNextFromStep1}>
                    {copy.nextBtn}
                  </button>
                )}
                {step === 2 && (
                  <button type="button" className={s.primaryBtn} onClick={handleNextFromStep2}>
                    {copy.nextBtn}
                  </button>
                )}
                {step === 3 && (
                  <button type="submit" className={s.primaryBtn} disabled={submitting}>
                    {submitting ? copy.submittingBtn : copy.submitBtn}
                  </button>
                )}
              </div>
            </form>
          )}

          <aside className={s.seedPanel} aria-live="polite">
            <span className={s.fieldLabel}>{copy.seedTitle}</span>
            <div className={s.seedRingWrap}>
              <svg viewBox="0 0 180 180" width="180" height="180" aria-hidden="true">
                <circle
                  cx="90"
                  cy="90"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="8"
                />
                <motion.circle
                  cx="90"
                  cy="90"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#0A84FF"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  initial={false}
                  animate={{ strokeDashoffset: RING_CIRCUMFERENCE * (1 - ringProgress) }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                  transform="rotate(-90 90 90)"
                />
              </svg>
              <div className={s.seedRingCenter}>
                <span className={`${s.seedPercent} ${s.mono}`}>
                  {formatTopPercentLabel(liveScore.estimatedTopPercent)}
                </span>
                <span className={s.seedTier}>
                  {liveScore.stationsScored > 0 ? liveScore.estimatedTier : copy.dialUnverified}
                </span>
              </div>
            </div>
            <span className={s.seedBadge}>{copy.seedBadge}</span>
            <p className={s.seedHint}>
              {liveScore.stationsScored > 0 ? copy.seedHint : copy.seedEmpty}
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
