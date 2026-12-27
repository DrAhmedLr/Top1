'use client';

import { Suspense, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

function resolveNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/admin') || raw.startsWith('//')) return '/admin';
  return raw;
}

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = resolveNextPath(searchParams.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error || 'Sign-in failed.');
        return;
      }
      router.replace(nextPath);
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      dir="ltr"
      lang="en"
      style={{
        minHeight: '100dvh',
        background: '#000000',
        color: '#f5f7fa',
        display: 'grid',
        placeItems: 'center',
        padding: '24px',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
    >
      <section
        style={{
          width: '100%',
          maxWidth: '400px',
          background: '#0d0f14',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '18px',
          padding: '28px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <strong style={{ fontSize: '20px', fontWeight: 850, fontStyle: 'italic', letterSpacing: '-0.06em' }}>
            TOP<span style={{ color: '#0A84FF' }}>1</span>
          </strong>
          <span style={{ fontSize: '12px', color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            Operator Access
          </span>
        </div>

        <h1 style={{ fontSize: '24px', fontWeight: 700, margin: '0 0 8px' }}>Admin sign in</h1>
        <p style={{ fontSize: '14px', color: '#94a3b8', margin: '0 0 20px' }}>
          Sign in with a libSQL operator account to view funnel telemetry and algorithms.
        </p>

        <form onSubmit={onSubmit} style={{ display: 'grid', gap: '14px' }}>
          <label style={{ display: 'grid', gap: '6px', fontSize: '13px', color: '#cbd5e1' }}>
            Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@top1.fit"
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.16)',
                background: '#050608',
                color: '#f5f7fa',
                fontSize: '14px',
              }}
            />
          </label>

          <label style={{ display: 'grid', gap: '6px', fontSize: '13px', color: '#cbd5e1' }}>
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.16)',
                background: '#050608',
                color: '#f5f7fa',
                fontSize: '14px',
              }}
            />
          </label>

          {error && (
            <p role="alert" style={{ margin: 0, fontSize: '13px', color: '#f87171' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            style={{
              marginTop: '4px',
              padding: '11px 16px',
              borderRadius: '10px',
              border: 0,
              background: '#0A84FF',
              color: '#ffffff',
              fontSize: '14px',
              fontWeight: 650,
              cursor: submitting ? 'wait' : 'pointer',
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div style={{ marginTop: '18px', fontSize: '13px' }}>
          <Link href="/" style={{ color: '#94a3b8', textDecoration: 'none' }}>
            ← Back to TOP1.Fit
          </Link>
        </div>
      </section>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#000000' }} />}>
      <AdminLoginForm />
    </Suspense>
  );
}
