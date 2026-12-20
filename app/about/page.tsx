import LanguageToggle from '@/components/LanguageToggle';
import {SUPPORT_EMAIL,SUPPORT_HREF} from '@/lib/site';
import {getTranslations} from '@/lib/localeServer';
import Link from 'next/link';
export const metadata={title:'What TOP1 measures',description:'Record your own measurements, follow comparable progress and understand the limits of experimental capacity comparisons.',alternates:{canonical:'https://top1.fit/about'}};
export default async function About(){
 const {t:tr}=await getTranslations();
return <main className="privacy-page"><div className="page-language"><LanguageToggle/></div><Link className="brand" href="/">{tr("TOP1")}</Link><h1>{tr("Know your exact level.")}</h1><section className="card"><h2>{tr("Simple, private tracking")}</h2><p>{tr("Log your bodyweight, check a single benchmark, and follow your real progression privately.")}</p></section><section className="card"><h2>{tr("Clear standards")}</h2><p>{tr("TOP1 focuses on 13 challenge benchmarks plus 3 published adult references (VO₂ max, Grip Strength, and Countermovement Jump). Adult norms are never applied under age 18.")}</p></section><section className="card"><h2>{tr("Control your data")}</h2><p>{tr("Export or delete your data anytime in Settings.")}</p><Link href="/privacy">{tr("Privacy policy")}</Link></section><Link href="/" className="primary-button">{tr("Get Started")}</Link><section className="card"><h2>{tr("Support")}</h2><p><a href={SUPPORT_HREF}>{SUPPORT_EMAIL}</a></p></section></main>;}
