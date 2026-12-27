import { EVENT_LEADERS, EVENT_SPONSORS } from '@/lib/eventConfig';
import type { EventCopy } from '@/lib/eventCopy';
import s from './event.module.css';

export function SponsorsStrip({ copy }: { copy: EventCopy }) {
  return (
    <section className={s.sponsorStrip} aria-label={copy.partnersHeading}>
      <div className={`${s.container} ${s.sponsorInner}`}>
        <span className={s.sponsorLabel}>{copy.partnersHeading}</span>
        <div className={s.sponsorLinks}>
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
    </section>
  );
}

export function ScheduleAndLeaders({ copy }: { copy: EventCopy }) {
  return (
    <section className={s.section}>
      <div className={`${s.container} ${s.infoSplit}`}>
        <div>
          <h2 className={s.subHeading}>{copy.scheduleTitle}</h2>
          <div className={s.timeline}>
            {copy.schedule.map((item) => (
              <div key={item.time} className={s.timelineItem}>
                <span className={`${s.timelineTime} ${s.mono}`}>{item.time}</span>
                <div>
                  <div className={s.timelineTitle}>{item.title}</div>
                  <p className={s.timelineDetail}>{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className={s.subHeading}>{copy.leadersHeading}</h2>
          <div className={s.leadersList}>
            {EVENT_LEADERS.map((leader) => (
              <div key={leader.id} className={s.leaderRow}>
                <div>
                  <div className={s.leaderName}>{leader.name}</div>
                  <div className={s.leaderRole}>{copy.leaderRoles[leader.roleKey]}</div>
                </div>
                {leader.reach && (
                  <span className={`${s.leaderReach} ${s.mono}`}>{leader.reach}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
