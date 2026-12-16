/**
 * Stage medals (brief 9.1): gold / silver per stage for time, gold bars collected and
 * enemies destroyed. Thresholds are per stage; a medal is a gold if the player beat the
 * gold line, silver if they beat the silver line.
 */
export type Medal = 'gold' | 'silver' | 'none';
export interface StageMedals { list: { kind: 'time' | 'gold' | 'kills'; medal: Medal; value: number }[] }
type Th = { time: [number, number]; gold: [number, number]; kills: [number, number] };
/** [gold, silver]: time in seconds (lower is better), gold bars, share of spawned enemies destroyed (0..1). */
export const MEDAL_LINES: Record<string, Th> = {
  s1: { time: [120, 160], gold: [12, 6], kills: [0.75, 0.5] },
  s2: { time: [130, 175], gold: [6, 3], kills: [0.7, 0.45] },
  s3: { time: [130, 175], gold: [6, 3], kills: [0.7, 0.45] },
  s4: { time: [110, 160], gold: [4, 2], kills: [0.7, 0.45] },
  s5: { time: [130, 175], gold: [10, 5], kills: [0.7, 0.45] },
  s6: { time: [150, 200], gold: [6, 3], kills: [0.7, 0.45] },
};
export function medalsFor(id: string, seconds: number, stats: { gold: number; kills: number; spawned: number }): StageMedals {
  const th = MEDAL_LINES[id] ?? MEDAL_LINES.s1;
  const lo = (v: number, [g, s]: [number, number]): Medal => (v <= g ? 'gold' : v <= s ? 'silver' : 'none');
  const hi = (v: number, [g, s]: [number, number]): Medal => (v >= g ? 'gold' : v >= s ? 'silver' : 'none');
  const share = stats.spawned > 0 ? stats.kills / stats.spawned : 0;
  return { list: [
    { kind: 'time', medal: lo(seconds, th.time), value: seconds },
    { kind: 'gold', medal: hi(stats.gold, th.gold), value: stats.gold },
    { kind: 'kills', medal: hi(share, th.kills), value: share },
  ] };
}
