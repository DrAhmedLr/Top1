import type { RankTier } from '@apexlift/shared';

/**
 * Anatomical SVG bodygraph gradient stops for each capability band.
 */
export const RANK_BODYGRAPH_GRADIENTS: Record<RankTier, [string, string]> = {
  Olympian: ['#00BEFF', '#A1E7FF'],
  Titan: ['#A01911', '#FF1D1D'],
  Champion: ['#BA55D3', '#FDAEFF'],
  Elite: ['#6C6CE9', '#C6C2FF'],
  Veteran: ['#45BAB3', '#78F0E9'],
  Intermediate: ['#E6AE08', '#FFE37E'],
  Enthusiast: ['#7B8B91', '#A5BBC3'],
  Novice: ['#D3834B', '#FFAD73'],
  Rookie: ['#743B00', '#C47017'],
  Unranked: ['#2C2E36', '#3A3D47'],
};
