import type { Metadata } from 'next';
import InviteRedeemForm from './InviteRedeemForm';

export const metadata: Metadata = {
  title: 'Activate invite · TOP1 Challenge',
  robots: { index: false, follow: false },
};

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <InviteRedeemForm token={token} />;
}
