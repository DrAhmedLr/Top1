import { Suspense } from 'react';
import type { Metadata } from 'next';
import LoginForm from './LoginForm';

export const metadata: Metadata = {
  title: 'Member login · TOP1',
  description: 'Sign in with your accepted TOP1 athlete account.',
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#000000' }} />}>
      <LoginForm />
    </Suspense>
  );
}
