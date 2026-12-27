import LanguageToggle from '@/components/LanguageToggle';
import { SUPPORT_EMAIL, SUPPORT_HREF } from '@/lib/site';
import { getTranslations } from '@/lib/localeServer';
import Link from 'next/link';

export const metadata = {
  title: 'Data & privacy · TOP1%',
  description: 'How TOP1% stores workouts, accounts, notes, and optional telemetry.',
  alternates: { canonical: 'https://top1.fit/privacy' },
};

export default async function Privacy() {
  const { t: tr } = await getTranslations();
  return (
    <main className="privacy-page">
      <div className="page-language"><LanguageToggle /></div>
      <Link href="/" className="brand">{tr('TOP1%')}</Link>
      <h1>{tr('Data & privacy.')}</h1>

      <section className="card">
        <h2>{tr('On your device')}</h2>
        <p>
          {tr('Before signing up, your Day-1 benchmark check, optional guest workout, and setup draft are saved locally in this browser (never passwords). Demo examples are explicitly marked and never saved as personal records. Signing in stores session tokens locally so you can return without re-entering credentials.')}
        </p>
      </section>

      <section className="card">
        <h2>{tr('Main TOP1% app service (tRPC & libSQL)')}</h2>
        <p>
          {tr('The main TOP1% experience at / and its app routes stores accounts, workouts, sets, exercise ranks, observations, and preferences in a libSQL/Turso database accessed via tRPC. Passwords are stored exclusively as salted scrypt cryptographic hashes. Password reset emails are sent through Resend (auth.top1.fit) with single-use hashed tokens that expire after 30 minutes and revoke existing sessions upon password change.')}
        </p>
      </section>

      <section className="card">
        <h2>{tr('Retired /classic view')}</h2>
        <p>
          {tr('The legacy /classic dashboard has been retired in favor of the single unified TOP1.Fit app at / backed by tRPC and libSQL.')}
        </p>
      </section>

      <section className="card">
        <h2>{tr('Private notes & workouts')}</h2>
        <p>
          {tr('TOP1.Fit is built around a clean 3-tab experience (Today, Train, Progress). Workout sessions, training notes, and per-exercise notes are private by default and accessible only to your account. Public social feeds and sharing features are not active in the current app interface.')}
        </p>
      </section>

      <section className="card">
        <h2>{tr('Export, correction & deletion')}</h2>
        <p>
          {tr('From your Profile you can download a complete JSON archive including nested workout sets, template exercises, ranks, observations, training ledger events, and settings (excluding device-only web photos). Deleting a workout permanently removes it, tombstones its ledger entry, clears synced estimates, and recalculates your stats and exercise ranks. Deleting your account requires password confirmation and removes your profile, workouts, and custom exercises.')}
        </p>
      </section>

      <section className="card">
        <h2>{tr('TOP1 Challenge waitlist & filmed events')}</h2>
        <p>
          {tr('When you apply for a live TOP1 Challenge edition, we collect your name, email, phone/WhatsApp number, city, optional Instagram handle, discipline, age, bodyweight, self-reported benchmark stats, and optional notes. This data is used solely for manual athlete selection, event check-in, and sending your personal single-use invite link via WhatsApp or email. Explicit filming consent is collected before submission for live event video and photo production.')}
        </p>
      </section>

      <section className="card">
        <h2>{tr('Optional anonymous funnel analytics')}</h2>
        <p>
          {tr('Product improvement analytics are strictly opt-in and pseudonymous. When enabled, TOP1% records only journey step milestones (landing, first result, signup, workout completion, retest), onboarding variant, client surface, and local date — never email addresses, notes, bodyweight, or raw measurements. You can withdraw consent and delete your anonymous event history at any time in Profile settings.')}
        </p>
      </section>

      <section className="card">
        <h2>{tr('Measurement limits & evidence')}</h2>
        <p>
          {tr('TOP1% separates personal records, TOP1 product challenge tiers (not population percentiles), and published cohort references (currently VO2 max, Grip Strength, and Countermovement Jump under adult cohort and protocol rules). For athletes under 18, adult population norms are not applied; personal progression and workouts remain available.')}
        </p>
      </section>

      <Link href="/" className="primary-button">{tr('Back to TOP1% →')}</Link>

      <section className="card">
        <h2>{tr('Support & data requests')}</h2>
        <p>
          {tr('For account help or a data request, email ')}
          <a href={SUPPORT_HREF}>{SUPPORT_EMAIL}</a>
          {tr('. Please do not send passwords, lab reports, or medical details.')}
        </p>
      </section>
    </main>
  );
}
