import type { RankTier } from '@top1/shared/client';

/**
 * Unified heat-to-apex anatomical SVG bodygraph gradients aligned 1:1 with PERCENT_BAND_GRADIENTS.
 * Slate (baseline) → Sky (50%) → Emerald (25%) → Gold (10%) → Crimson (3%) → Cyan (1%).
 */
export const RANK_BODYGRAPH_GRADIENTS: Record<RankTier, [string, string]> = {
  Olympian: ['#00D4FF', '#A8F6FF'],
  Titan: ['#FF453A', '#FF6961'],
  Champion: ['#FF453A', '#FF6961'],
  Elite: ['#FF9F0A', '#FFD60A'],
  Veteran: ['#FF9F0A', '#FFD60A'],
  Intermediate: ['#28CD41', '#63E6BE'],
  Enthusiast: ['#0A84FF', '#5AC8FA'],
  Novice: ['#5B6472', '#8E99A8'],
  Rookie: ['#5B6472', '#8E99A8'],
  Unranked: ['#252730', '#343742'],
};
