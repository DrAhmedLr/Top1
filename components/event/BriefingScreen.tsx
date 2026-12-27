'use client';

import type { EventCopy } from '@/lib/eventCopy';
import s from './event.module.css';

interface BriefingScreenProps {
  copy: EventCopy;
  onContinue: () => void;
}

export default function BriefingScreen({ copy, onContinue }: BriefingScreenProps) {
  return (
    <section className={s.stageScreen}>
      <div className={`${s.container} ${s.stageInner}`}>
        <div className={s.stageHeader}>
          <h1 className={s.stageTitle}>{copy.briefing.title}</h1>
          <p className={s.stageLead}>{copy.briefing.lead}</p>
        </div>

        <div className={s.briefingGrid}>
          <div className={s.briefingCol}>
            <span className={s.colLabel}>{copy.briefing.programTitle}</span>
            <ol className={s.timeline}>
              {copy.briefing.programBlocks.map((block, index) => (
                <li key={block.time} className={s.timelineRow}>
                  <div className={s.timelineRail} aria-hidden="true">
                    <span
                      className={`${s.timelineDot} ${
                        index === copy.briefing.programBlocks.length - 1 ? s.timelineDotFinal : ''
                      }`}
                    />
                    {index < copy.briefing.programBlocks.length - 1 && (
                      <span className={s.timelineLine} />
                    )}
                  </div>
                  <div className={s.timelineContent}>
                    <span className={`${s.timelineTime} ${s.mono}`}>{block.time}</span>
                    <h2 className={s.timelineTitle}>{block.title}</h2>
                    <p className={s.timelineDetail}>{block.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className={s.briefingCol}>
            <span className={s.colLabel}>{copy.briefing.stakesTitle}</span>
            <div className={s.stakesList}>
              {copy.briefing.stakes.map((stake, idx) => (
                <div
                  key={stake.title}
                  className={`${s.stakeCard} ${idx === 0 ? s.stakeCardAccent : ''}`}
                >
                  <h2 className={s.stakeTitle}>{stake.title}</h2>
                  <p className={s.stakeDetail}>{stake.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={s.stageFooter}>
          <button
            key="btn-briefing-continue"
            type="button"
            className={s.primaryBtn}
            onClick={onContinue}
          >
            {copy.briefing.cta}
          </button>
        </div>
      </div>
    </section>
  );
}
