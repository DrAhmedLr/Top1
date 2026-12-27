'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useTranslations } from '@/components/providers/LocaleProvider';
import { getEventCopy } from '@/lib/eventCopy';
import { formatTopPercentLabel } from '@/lib/eventScoring';
import s from '@/components/event/event.module.css';

interface InvitePreview {
  fullName: string;
  email: string;
  city: string;
  estimatedTier: string;
  estimatedTopPercent: number | null;
}

function hydrateLocalAuthStore(user: unknown) {
  try {
    const raw = window.localStorage.getItem('top1-auth-store');
    const parsed = raw ? (JSON.parse(raw) as { state?: Record<string, unknown>; version?: number }) : {};
    const prevState = parsed.state && typeof parsed.state === 'object' ? parsed.state : {};
    window.localStorage.setItem(
      'top1-auth-store',
      JSON.stringify({
        state: {
          ...prevState,
          user,
          isAuthenticated: true,
        },
        version: typeof parsed.version === 'number' ? parsed.version : 0,
      }),
    );
  } catch {
    // Web refresh cookie still authorizes the session
  }
}

export default function InviteRedeemForm({ token }: { token: string }) {
  const { locale } = useTranslations();
  const copy = getEventCopy(locale);

  const [state, setState] = useState<'loading' | 'invalid' | 'ready' | 'done'>('loading');
  const [invite, setInvite] = useState<InvitePreview | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/auth/redeem-invite?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          valid?: boolean;
          fullName?: string;
          email?: string;
          city?: string;
          estimatedTier?: string;
          estimatedTopPercent?: number | null;
        };
        if (!active) return;
        if (!res.ok || !data.valid) {
          setState('invalid');
          return;
        }
        setInvite({
          fullName: data.fullName ?? '',
          email: data.email ?? '',
          city: data.city ?? 'Casablanca',
          estimatedTier: data.estimatedTier ?? 'Unranked',
          estimatedTopPercent: data.estimatedTopPercent ?? null,
        });
        setState('ready');
      })
      .catch(() => {
        if (active) setState('invalid');
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError(copy.invite.passwordHint);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/redeem-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          password,
          ...(username.trim() ? { username: username.trim().toLowerCase() } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; user?: unknown };
      if (!res.ok) {
        setError(data.error || copy.genericError);
        return;
      }
      if (data.user) hydrateLocalAuthStore(data.user);
      setState('done');
      window.location.assign('/home');
    } catch {
      setError(copy.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={s.authPage} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <section className={s.authCard}>
        <div className={s.authTop}>
          <Link href="/" className={s.wordmark}>
            <span>TOP</span>
            <span className={s.wordmarkAccent}>1</span>
          </Link>
          <span className={s.editionPill}>
            <span className={s.liveDot} aria-hidden="true" />
            {copy.navEdition}
          </span>
        </div>

        {state === 'loading' && <p className={s.authLead}>{copy.invite.loading}</p>}

        {state === 'invalid' && (
          <>
            <h1 className={s.authTitle}>{copy.invite.invalidTitle}</h1>
            <p className={s.authLead}>{copy.invite.invalidBody}</p>
            <Link href="/" className={s.secondaryBtn}>
              {copy.login.backHome}
            </Link>
          </>
        )}

        {state === 'done' && (
          <>
            <h1 className={s.authTitle}>{copy.invite.successTitle}</h1>
            <p className={s.authLead}>{copy.invite.successBody}</p>
          </>
        )}

        {state === 'ready' && invite && (
          <>
            <div>
              <h1 className={s.authTitle}>{copy.invite.title}</h1>
              <p className={s.authLead}>{copy.invite.lead}</p>
            </div>

            <div className={s.checkboxRow} style={{ flexDirection: 'column', gap: '4px', cursor: 'default' }}>
              <strong>{invite.fullName}</strong>
              <span className={s.fieldHint}>{invite.email}</span>
              {invite.estimatedTopPercent !== null && (
                <span className={`${s.seedTier} ${s.mono}`}>
                  {copy.dialUnverified}: {formatTopPercentLabel(invite.estimatedTopPercent)} ({invite.estimatedTier})
                </span>
              )}
            </div>

            <form onSubmit={handleSubmit} className={s.authForm}>
              <label className={s.field}>
                <span className={s.fieldLabel}>
                  {copy.invite.username}{' '}
                  <span className={s.fieldOptional}>({copy.fields.optional})</span>
                </span>
                <input
                  className={s.input}
                  type="text"
                  autoComplete="username"
                  placeholder="athlete_casa"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
                <span className={s.fieldHint}>{copy.invite.usernameHint}</span>
              </label>

              <label className={s.field}>
                <span className={s.fieldLabel}>{copy.invite.password}</span>
                <input
                  className={s.input}
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <span className={s.fieldHint}>{copy.invite.passwordHint}</span>
              </label>

              {error && (
                <p role="alert" className={s.errorBox}>
                  {error}
                </p>
              )}

              <button type="submit" className={s.primaryBtn} disabled={submitting}>
                {submitting ? copy.invite.submitting : copy.invite.submit}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
