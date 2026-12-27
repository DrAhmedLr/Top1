import { EVENT_LEADERS, EVENT_SPONSORS } from '@/lib/eventConfig';
import type { EventCopy } from '@/lib/eventCopy';
import s from './event.module.css';

export default function PrestigeStrip({ copy }: { copy: EventCopy }) {
  return (
    <section className={s.prestigeBand} aria-label={copy.prestigeLeadersLabel}>
      <div className={`${s.container} ${s.prestigeGrid}`}>
        <div>
          <span className={s.bandLabel}>{copy.prestigeLeadersLabel}</span>
          <div className={s.leadersRow}>
            {EVENT_LEADERS.map((leader) => {
              const reachUnit =
                leader.roleKey === 'boost'
                  ? copy.leaderReachUnits.boost
                  : leader.roleKey === 'coleader_zakaria'
                    ? copy.leaderReachUnits.coleader_zakaria
                    : null;
              return (
                <div key={leader.id} className={s.leaderCard}>
                  <span className={s.leaderName}>{leader.name}</span>
                  <span className={s.leaderSub}>{copy.leaderRoles[leader.roleKey]}</span>
                  {leader.reach && reachUnit && (
                    <span className={`${s.leaderStat} ${s.mono}`}>
                      {leader.reach} {reachUnit}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className={s.sponsorsWrap}>
          <span className={s.bandLabel}>{copy.prestigeSponsorsLabel}</span>
          <div className={s.sponsorsRow}>
            {EVENT_SPONSORS.map((sponsor) => (
              <a
                key={sponsor.id}
                href={sponsor.url}
                target="_blank"
                rel="noreferrer"
                className={s.sponsorLink}
              >
                {sponsor.domain}
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
