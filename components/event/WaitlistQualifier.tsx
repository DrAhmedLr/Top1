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
  fullName: string;
  estimatedTopPercent: number | null;
  estimatedTier: string;
}

export default function WaitlistQualifier({ copy, onSubmitted }: WaitlistQualifierProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Casablanca');
  const [instagram, setInstagram] = useState('');
  const [sex, setSex] = useState<'male' | 'female'>('male');
  const [age, setAge] = useState('24');
  const [bodyweightKg, setBodyweightKg] = useState('75');
  const [discipline, setDiscipline] = useState<'calisthenics' | 'lifter' | 'runner' | 'hybrid'>('hybrid');
  const [experienceLevel, setExperienceLevel] = useState<'beginner' | 'intermediate' | 'advanced' | 'competitive'>('intermediate');
  const [selectedStats, setSelectedStats] = useState<OutdoorMetricId[]>([]);
  const [benchmarks, setBenchmarks] = useState<Partial<Record<OutdoorMetricId, string>>>({});
  const [consent, setConsent] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pass, setPass] = useState<SubmittedPass | null>(null);

  const liveScore = useMemo(() => {
    const numeric: Partial<Record<OutdoorMetricId, number>> = {};
    for (const id of selectedStats) {
      const raw = benchmarks[id];
      if (!raw || !raw.trim()) continue;
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) numeric[id] = n;
    }
    return scoreOutdoorApplication({
      sex,
      age: Number(age) || 24,
      bodyweightKg: Number(bodyweightKg) || 75,
      benchmarks: numeric,
    });
  }, [sex, age, bodyweightKg, selectedStats, benchmarks]);

  function toggleStat(id: OutdoorMetricId) {
    setSelectedStats((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function advanceToStep2() {
    setError(null);
    if (fullName.trim().length < 2 || !email.includes('@') || phone.replace(/\D/g, '').length < 7) {
      setError(copy.genericError);
      return;
    }
    setStep(2);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step === 1) {
      advanceToStep2();
      return;
    }
    setError(null);
    const parsedAge = Number(age);
    const parsedWeight = Number(bodyweightKg);
    if (
      !consent ||
      !Number.isInteger(parsedAge) ||
      parsedAge < 18 ||
      parsedAge > 120 ||
      !Number.isFinite(parsedWeight) ||
      parsedWeight < 30 ||
      parsedWeight > 250
    ) {
      setError(copy.genericError);
      return;
    }

    setSubmitting(true);
    try {
      const payloadBenchmarks: Partial<Record<OutdoorMetricId, number>> = {};
      for (const id of selectedStats) {
        const raw = benchmarks[id];
        if (!raw || !raw.trim()) continue;
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) payloadBenchmarks[id] = n;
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
          age: parsedAge,
          bodyweightKg: parsedWeight,
          benchmarks: payloadBenchmarks,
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
        setError(copy.duplicateError);
        return;
      }
      if (!res.ok) {
        setError(data.error || copy.genericError);
        return;
      }

      setPass({
        applicantNumber: data.applicantNumber ?? 1,
        fullName: fullName.trim(),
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
    <section className={s.applySection} id="apply">
      <div className={`${s.container} ${s.applyInner}`}>
        <div className={s.applyHeader}>
          <h2 className={s.applyTitle}>{copy.applyTitle}</h2>
          <p className={s.applyLead}>{copy.applyLead}</p>
        </div>

        {pass ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            className={s.passCard}
          >
            <div className={s.passHeader}>
              <div>
                <span className={s.passEyebrow}>{copy.passEyebrow}</span>
                <h3 className={s.passTitle}>{pass.fullName}</h3>
              </div>
              <span className={`${s.passNumber} ${s.mono}`}>
                #{String(pass.applicantNumber).padStart(2, '0')}
              </span>
            </div>
            <div className={s.passMeta}>
              <span className={s.passStatusPill}>{copy.passStatus}</span>
              {pass.estimatedTopPercent !== null && (
                <span className={`${s.seedTier} ${s.mono}`}>
                  {copy.passSeedLabel}: {formatTopPercentLabel(pass.estimatedTopPercent)} ({pass.estimatedTier})
                </span>
              )}
            </div>
            <p className={s.passBody}>{copy.passBody}</p>
          </motion.div>
        ) : (
          <form onSubmit={handleSubmit} className={s.formShell} noValidate>
            <div className={s.stepBar}>
              {copy.steps.map((label, idx) => {
                const num = (idx + 1) as 1 | 2;
                const active = step >= num;
                return (
                  <div
                    key={label}
                    className={`${s.stepItem} ${step === num ? s.stepItemActive : ''}`}
                  >
                    <span>
                      <span className={s.mono}>{num}.</span> {label}
                    </span>
                    <div className={s.stepTrack}>
                      <motion.div
                        className={s.stepFill}
                        initial={false}
                        animate={{ width: active ? '100%' : '0%' }}
                        transition={{ duration: 0.25 }}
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
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.18 }}
                  className={s.fieldGrid}
                >
                  <label className={`${s.field} ${s.fieldFull}`}>
                    <span className={s.fieldLabel}>{copy.fields.fullName}</span>
                    <input
                      className={s.input}
                      type="text"
                      required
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
                  </label>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.18 }}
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

                  <div className={s.benchPicker}>
                    <span className={s.fieldHint}>{copy.fields.benchTapHint}</span>
                    <div className={s.benchChips}>
                      {OUTDOOR_STATIONS.map((station) => {
                        const active = selectedStats.includes(station.id);
                        return (
                          <button
                            key={station.id}
                            type="button"
                            onClick={() => toggleStat(station.id)}
                            aria-pressed={active}
                            className={`${s.benchChip} ${active ? s.benchChipActive : ''}`}
                          >
                            {copy.stations[station.id].shortName}
                          </button>
                        );
                      })}
                    </div>

                    {selectedStats.length > 0 && (
                      <div className={s.benchInputs}>
                        {selectedStats.map((id) => {
                          const station = OUTDOOR_STATIONS.find((st) => st.id === id);
                          if (!station) return null;
                          return (
                            <label key={id} className={s.field}>
                              <span className={s.fieldLabel}>
                                {copy.stations[id].shortName}{' '}
                                <span className={s.fieldOptional}>
                                  ({copy.stations[id].unitLabel})
                                </span>
                              </span>
                              <input
                                className={`${s.input} ${s.mono}`}
                                type="number"
                                min={station.min}
                                max={station.max}
                                step={station.step}
                                placeholder={station.placeholder}
                                value={benchmarks[id] ?? ''}
                                onChange={(e) =>
                                  setBenchmarks((prev) => ({ ...prev, [id]: e.target.value }))
                                }
                              />
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {liveScore.estimatedTopPercent !== null && (
                    <div className={s.seedPill} aria-live="polite">
                      <span>
                        {copy.seedInlinePrefix}{' '}
                        <strong className={s.mono}>
                          {copy.topLabel} {formatTopPercentLabel(liveScore.estimatedTopPercent)}
                        </strong>
                      </span>
                      <span className={s.seedTier}>{copy.seedInlineSuffix}</span>
                    </div>
                  )}

                  <label className={s.checkboxRow}>
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    <span>{copy.fields.combinedConsent}</span>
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
              {step === 2 && (
                <button type="button" className={s.secondaryBtn} onClick={() => setStep(1)}>
                  {copy.backBtn}
                </button>
              )}
              {step === 1 ? (
                <button
                  key="btn-next"
                  type="button"
                  className={`${s.primaryBtn} ${s.formActionsFull}`}
                  onClick={advanceToStep2}
                >
                  {copy.nextBtn}
                </button>
              ) : (
                <button
                  key="btn-submit"
                  type="submit"
                  className={`${s.primaryBtn} ${s.formActionsFull}`}
                  disabled={submitting}
                >
                  {submitting ? copy.submittingBtn : copy.submitBtn}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
