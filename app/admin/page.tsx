import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import AlgorithmExplorer from './AlgorithmExplorer';
import AdminSignOutButton from './AdminSignOutButton';
import ExpoFunnelPanel from './ExpoFunnelPanel';
import WaitlistPanel from './WaitlistPanel';
import { loadExpoFunnelSummary } from '@/lib/expoFunnel';
import { getOperator } from './access';
import s from './page.module.css';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Admin · TOP1',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
};

function ArrowUpRightIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17 17 7" />
      <path d="M7 7h10v10" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3v18h18" />
      <path d="m7 15 4-4 4 4 5-6" />
    </svg>
  );
}

function SlidersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="21" x2="14" y1="4" y2="4" />
      <line x1="10" x2="3" y1="4" y2="4" />
      <line x1="21" x2="12" y1="12" y2="12" />
      <line x1="8" x2="3" y1="12" y2="12" />
      <line x1="21" x2="16" y1="20" y2="20" />
      <line x1="12" x2="3" y1="20" y2="20" />
      <line x1="14" x2="14" y1="2" y2="6" />
      <line x1="8" x2="8" y1="10" y2="14" />
      <line x1="16" x2="16" y1="18" y2="22" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

const tabs = [
  {
    id: 'waitlist',
    title: 'Waitlist & invites',
    icon: UsersIcon,
    description: 'TOP1 Challenge Edition 01 (Ain Diab, 50 athletes): review applicants, accept manually, and send invites.',
  },
  {
    id: 'expo',
    title: 'Expo funnel & cron',
    icon: ChartIcon,
    description: 'Main TOP1.Fit app (libSQL): opt-in anonymous retention funnel & cron execution health.',
  },
  {
    id: 'algorithms',
    title: 'Algorithms',
    icon: SlidersIcon,
    description: 'Explore the thresholds behind a result and how a programme learns from training.',
  },
] as const;

type Tab = (typeof tabs)[number]['id'];

function viewUrl(tab: Tab, days: number) {
  const params = new URLSearchParams({ tab });
  if (tab === 'expo') params.set('days', String(days));
  return '/admin?' + params.toString();
}

async function Report({ tab, days }: { tab: Tab; days: number }) {
  if (tab === 'waitlist') return <WaitlistPanel />;
  if (tab === 'algorithms') return <AlgorithmExplorer />;
  try {
    const summary = await loadExpoFunnelSummary(days);
    return <ExpoFunnelPanel summary={summary} />;
  } catch {
    return <ExpoFunnelPanel summary={null} />;
  }
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; days?: string }>;
}) {
  const [params, access] = await Promise.all([searchParams, getOperator()]);
  if (access.state === 'signed-out') {
    const tab = tabs.find((item) => item.id === params.tab);
    const next = tab ? '/admin?tab=' + tab.id : '/admin';
    redirect('/admin/login?next=' + encodeURIComponent(next));
  }
  if (access.state === 'denied') notFound();
  if (access.state === 'unavailable') {
    return (
      <main className={s.page} dir="ltr" lang="en">
        <h1>Admin unavailable</h1>
        <p>Reload to reconnect to the admin panel.</p>
      </main>
    );
  }

  const active = tabs.find((item) => item.id === params.tab) ?? tabs[0];
  const days = params.days === '7' ? 7 : params.days === '90' ? 90 : 30;

  return (
    <main className={s.page} dir="ltr" lang="en" id="main-content">
      <header className={s.top}>
        <div className={s.brand}>
          <b>
            TOP<span>1</span>
          </b>
          <i aria-hidden="true" />
          <span>Admin</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Link href="/" className={s.appLink}>
            Back to app <ArrowUpRightIcon />
          </Link>
          <AdminSignOutButton />
        </div>
      </header>
      <nav aria-label="Admin sections" className={s.tabs}>
        {tabs.map(({ id, title, icon: Icon }) => (
          <Link key={id} href={viewUrl(id, days)} prefetch={false} aria-current={id === active.id ? 'page' : undefined}>
            <Icon />
            {title}
          </Link>
        ))}
      </nav>
      <div className={s.head}>
        <div>
          <h1>{active.title}</h1>
          <p>{active.description}</p>
        </div>
        {active.id === 'expo' && (
          <nav aria-label="Reporting period" className={s.period}>
            {[7, 30, 90].map((d) => (
              <Link prefetch={false} key={d} href={viewUrl(active.id, d)} aria-current={d === days ? 'page' : undefined}>
                {d} days
              </Link>
            ))}
          </nav>
        )}
      </div>
      <Report tab={active.id} days={days} />
    </main>
  );
}
