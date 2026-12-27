'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from '@/components/providers/LocaleProvider';
import { getEventCopy } from '@/lib/eventCopy';
import s from '@/components/event/event.module.css';

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/home';
  if (raw === '/login') return '/home';
  return raw;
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

export default function LoginForm() {
  const { locale } = useTranslations();
  const copy = getEventCopy(locale);
  const searchParams = useSearchParams();
  const nextPath = safeNext(searchParams.get('next'));

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; user?: unknown };
      if (!res.ok) {
        setError(data.error || copy.login.invalidError);
        return;
      }
      if (data.user) hydrateLocalAuthStore(data.user);
      window.location.assign(nextPath);
    } catch {
      setError(copy.login.invalidError);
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

        <div>
          <h1 className={s.authTitle}>{copy.login.title}</h1>
          <p className={s.authLead}>{copy.login.lead}</p>
        </div>

        <form onSubmit={handleSubmit} className={s.authForm}>
          <label className={s.field}>
            <span className={s.fieldLabel}>{copy.login.identifier}</span>
            <input
              className={s.input}
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </label>

          <label className={s.field}>
            <span className={s.fieldLabel}>{copy.login.password}</span>
            <input
              className={s.input}
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {error && (
            <p role="alert" className={s.errorBox}>
              {error}
            </p>
          )}

          <button type="submit" className={s.primaryBtn} disabled={submitting}>
            {submitting ? copy.login.submitting : copy.login.submit}
          </button>
        </form>

        <div className={s.authMetaRow}>
          <Link href="/forgot-password" className={s.authLink}>
            {copy.login.forgot}
          </Link>
        </div>

        <div className={s.authDivider}>
          <span>{copy.login.inviteOnly}</span>
          <Link href="/" className={s.authLink}>
            {copy.login.backHome}
          </Link>
        </div>
      </section>
    </main>
  );
}
