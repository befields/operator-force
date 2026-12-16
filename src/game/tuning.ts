import type { Orientation } from '../core/scaler';

/** Scale and speed rules from section 5 of the brief, in fractions of the playfield region. */
export const SCALE = {
  vertical: { ship: 0.14, enemySmall: 0.11, bolt: 0.02 },     // ship 13-15% of width, small enemies 0.6-1.0x ship, bullets 1.6-2.4%
  horizontal: { ship: 0.089, enemySmall: 0.07, bolt: 0.016 }, // ship 8-9% of width (top end: the swept model reads smaller than its bounds)
} as const;

export const SPEED: Record<Orientation, { ship: number; shot: number; scroll: number }> = {
  vertical: { ship: 7.5, shot: 30, scroll: 3.2 },
  horizontal: { ship: 10, shot: 38, scroll: 4.0 },
};

export type Difficulty = 'booth' | 'normal' | 'arcade';
export const DIFF: Record<Difficulty, { boltSpeed: number; playerHit: number; fireRate: number }> = {
  booth: { boltSpeed: 0.7, playerHit: 0.75, fireRate: 0.7 },
  normal: { boltSpeed: 1.0, playerHit: 1.0, fireRate: 1.0 },
  arcade: { boltSpeed: 1.25, playerHit: 1.0, fireRate: 1.3 },
};
