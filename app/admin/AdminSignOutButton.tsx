'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import s from './page.module.css';

export default function AdminSignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await fetch('/api/admin/session', { method: 'DELETE' });
    } finally {
      router.replace('/admin/login');
      router.refresh();
    }
  }

  return (
    <button type="button" onClick={signOut} disabled={busy} className={s.utility}>
      {busy ? 'Signing out…' : 'Sign out'}
    </button>
  );
}
