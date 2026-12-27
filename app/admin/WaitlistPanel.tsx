'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatTopPercentLabel, normalizePhoneForWhatsApp } from '@/lib/eventScoring';
import s from './page.module.css';

interface WaitlistEntry {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  instagram: string;
  discipline: string;
  experienceLevel: string;
  sex: string;
  age: number;
  bodyweightKg: number;
  benchmarksJson: string;
  estimatedTopPercent: number | null;
  estimatedTier: string;
  notes: string;
  status: string;
  inviteUsedAt: string | null;
  createdAt: string;
}

interface WaitlistResponse {
  cap: number;
  counts: {
    total: number;
    pending: number;
    accepted: number;
    waitlisted: number;
    declined: number;
    redeemed: number;
  };
  entries: WaitlistEntry[];
}

interface InviteResult {
  entryId: string;
  name: string;
  inviteUrl: string;
  whatsappUrl: string;
  emailSent: boolean;
}

export default function WaitlistPanel() {
  const [data, setData] = useState<WaitlistResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'accepted' | 'waitlisted' | 'declined'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'seed'>('newest');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lastInvite, setLastInvite] = useState<InviteResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function copyInviteLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function exportCsv() {
    const csvEscape = (value: unknown) => {
      const str = String(value ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const header = [
      'fullName',
      'email',
      'phone',
      'city',
      'instagram',
      'discipline',
      'experienceLevel',
      'sex',
      'age',
      'bodyweightKg',
      'estimatedTopPercent',
      'estimatedTier',
      'status',
      'notes',
      'benchmarks',
    ].join(',');
    const lines = rows.map((entry) =>
      [
        entry.fullName,
        entry.email,
        entry.phone,
        entry.city,
        entry.instagram,
        entry.discipline,
        entry.experienceLevel,
        entry.sex,
        entry.age,
        entry.bodyweightKg,
        entry.estimatedTopPercent ?? '',
        entry.estimatedTier,
        entry.status,
        entry.notes,
        entry.benchmarksJson,
      ]
        .map(csvEscape)
        .join(','),
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `top1-casablanca-waitlist-${filter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/waitlist', { cache: 'no-store' });
      if (!res.ok) {
        setError('Unable to load waitlist applications.');
        return;
      }
      const json = (await res.json()) as WaitlistResponse;
      setData(json);
      setError(null);
    } catch {
      setError('Network error while loading waitlist.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(() => {
    if (!data) return [];
    const filtered = filter === 'all' ? data.entries : data.entries.filter((e) => e.status === filter);
    return [...filtered].sort((a, b) => {
      if (sortBy === 'seed') {
        const av = a.estimatedTopPercent ?? 999;
        const bv = b.estimatedTopPercent ?? 999;
        return av - bv;
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [data, filter, sortBy]);

  async function mutate(entry: WaitlistEntry, action: 'accept' | 'waitlist' | 'decline' | 'regenerate_invite') {
    setBusyId(entry.id);
    setError(null);
    try {
      const res = await fetch('/api/admin/waitlist', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: entry.id, action }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        inviteUrl?: string;
        whatsappUrl?: string;
        emailSent?: boolean;
      };
      if (!res.ok) {
        setError(json.error || 'Could not update applicant.');
        return;
      }
      if (json.inviteUrl) {
        setLastInvite({
          entryId: entry.id,
          name: entry.fullName,
          inviteUrl: json.inviteUrl,
          whatsappUrl: json.whatsappUrl ?? '',
          emailSent: Boolean(json.emailSent),
        });
        try {
          await navigator.clipboard.writeText(json.inviteUrl);
        } catch {
          // Clipboard may require explicit gesture
        }
      }
      await load();
    } catch {
      setError('Network error updating applicant.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '18px' }}>
      {error && (
        <section className={s.panel} role="alert">
          <p>{error}</p>
        </section>
      )}

      {data && (
        <section className={s.panel}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px' }}>
              <div><small>Total</small><div style={{ fontSize: '24px', fontWeight: 700 }}>{data.counts.total}</div></div>
              <div><small>Pending</small><div style={{ fontSize: '24px', fontWeight: 700 }}>{data.counts.pending}</div></div>
              <div><small>Accepted / {data.cap}</small><div style={{ fontSize: '24px', fontWeight: 700, color: '#0A84FF' }}>{data.counts.accepted}</div></div>
              <div><small>Redeemed</small><div style={{ fontSize: '24px', fontWeight: 700 }}>{data.counts.redeemed}</div></div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              {(['all', 'pending', 'accepted', 'waitlisted', 'declined'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  className={s.utility}
                  onClick={() => setFilter(status)}
                  style={{
                    fontWeight: filter === status ? 700 : 400,
                    borderColor: filter === status ? '#0A84FF' : undefined,
                  }}
                >
                  {status}
                </button>
              ))}
              <button
                type="button"
                className={s.utility}
                onClick={() => setSortBy((prev) => (prev === 'newest' ? 'seed' : 'newest'))}
              >
                Sort: {sortBy === 'newest' ? 'Newest' : 'Top %'}
              </button>
              <button
                type="button"
                className={s.utility}
                onClick={exportCsv}
                disabled={rows.length === 0}
              >
                Export CSV
              </button>
            </div>
          </div>
        </section>
      )}

      {lastInvite && (
        <section className={s.panel} style={{ borderColor: '#0A84FF' }}>
          <h2 style={{ marginBottom: '8px' }}>Invite ready for {lastInvite.name}</h2>
          <p style={{ wordBreak: 'break-all', marginBottom: '12px' }}>
            <code>{lastInvite.inviteUrl}</code>
          </p>
          <p style={{ fontSize: '13px', marginBottom: '12px' }}>
            {lastInvite.emailSent
              ? 'Email sent via Resend. You can also send directly on WhatsApp.'
              : 'RESEND_API_KEY not configured — share this single-use link directly via WhatsApp or email.'}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            <button
              type="button"
              className={s.utility}
              onClick={() => void copyInviteLink(lastInvite.inviteUrl)}
            >
              {copied ? 'Copied' : 'Copy link'}
            </button>
            {lastInvite.whatsappUrl && (
              <a
                href={lastInvite.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className={s.appLink}
              >
                Send invite via WhatsApp
              </a>
            )}
            <button type="button" className={s.utility} onClick={() => setLastInvite(null)}>
              Dismiss
            </button>
          </div>
        </section>
      )}

      <section className={s.panel}>
        <div className={s.tableWrap}>
          <table>
            <thead>
              <tr>
                <th scope="col" style={{ textAlign: 'left' }}>Athlete</th>
                <th scope="col" style={{ textAlign: 'left' }}>Contact</th>
                <th scope="col" style={{ textAlign: 'left' }}>Profile</th>
                <th scope="col">Pre-seed</th>
                <th scope="col" style={{ textAlign: 'left' }}>Status</th>
                <th scope="col" style={{ textAlign: 'left' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6}>No waitlist applications yet.</td>
                </tr>
              )}
              {rows.map((entry) => {
                const waDigits = normalizePhoneForWhatsApp(entry.phone);
                const busy = busyId === entry.id;
                let benchSummary = '—';
                try {
                  const parsed = JSON.parse(entry.benchmarksJson || '{}') as Record<string, number>;
                  const parts = Object.entries(parsed).map(([k, v]) => `${k}:${v}`);
                  if (parts.length > 0) benchSummary = parts.join(' · ');
                } catch {
                  benchSummary = '—';
                }
                return (
                  <tr key={entry.id}>
                    <td style={{ textAlign: 'left' }}>
                      <strong>{entry.fullName}</strong>
                      <div style={{ fontSize: '12px', opacity: 0.7 }}>
                        {entry.city}
                        {entry.instagram ? ` · @${entry.instagram}` : ''}
                      </div>
                    </td>
                    <td style={{ textAlign: 'left' }}>
                      <div style={{ fontSize: '13px' }}>{entry.email}</div>
                      <div style={{ fontSize: '12px' }}>
                        {waDigits ? (
                          <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer">
                            {entry.phone}
                          </a>
                        ) : (
                          entry.phone
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'left' }}>
                      <div style={{ fontSize: '13px' }}>
                        {entry.discipline} · {entry.experienceLevel}
                      </div>
                      <div style={{ fontSize: '12px', opacity: 0.7 }}>
                        {entry.sex}, {entry.age}y, {entry.bodyweightKg}kg
                      </div>
                      <div style={{ fontSize: '11px', opacity: 0.65 }}>{benchSummary}</div>
                      {entry.notes && (
                        <div style={{ fontSize: '11px', opacity: 0.75, marginTop: '3px', maxWidth: '28ch', overflowWrap: 'anywhere' }}>
                          Note: {entry.notes}
                        </div>
                      )}
                    </td>
                    <td>
                      <strong>{formatTopPercentLabel(entry.estimatedTopPercent)}</strong>
                      <div style={{ fontSize: '12px', opacity: 0.75 }}>{entry.estimatedTier}</div>
                    </td>
                    <td style={{ textAlign: 'left' }}>
                      {entry.status}
                      {entry.inviteUsedAt ? ' (joined)' : ''}
                    </td>
                    <td style={{ textAlign: 'left' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {!entry.inviteUsedAt && entry.status !== 'accepted' && (
                          <button
                            type="button"
                            className={s.utility}
                            disabled={busy}
                            onClick={() => void mutate(entry, 'accept')}
                          >
                            Accept &amp; invite
                          </button>
                        )}
                        {!entry.inviteUsedAt && entry.status === 'accepted' && (
                          <button
                            type="button"
                            className={s.utility}
                            disabled={busy}
                            onClick={() => void mutate(entry, 'regenerate_invite')}
                          >
                            New invite
                          </button>
                        )}
                        {entry.status !== 'waitlisted' && !entry.inviteUsedAt && (
                          <button
                            type="button"
                            className={s.utility}
                            disabled={busy}
                            onClick={() => void mutate(entry, 'waitlist')}
                          >
                            Waitlist
                          </button>
                        )}
                        {entry.status !== 'declined' && !entry.inviteUsedAt && (
                          <button
                            type="button"
                            className={s.utility}
                            disabled={busy}
                            onClick={() => void mutate(entry, 'decline')}
                          >
                            Decline
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
