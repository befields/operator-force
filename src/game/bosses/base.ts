import * as THREE from 'three';
import { toWorld } from '../../core/scaler';
import { disposeTree } from '../../render/dispose';
import { Part } from '../enemies1';
import type { BossController, Enemy, EnemyDef, PickupKind, World } from '../world';

export interface PartSpec { name: string; hp: number; r: number; score?: number; explode?: number; beamOnly?: boolean; armor?: 'patch' | 'bomb'; immune?: boolean; air?: boolean; count?: boolean }
const _v = new THREE.Vector3();

/**
 * Shared plumbing for the Phase 6 bosses and mid-bosses: a visual root, invisible hit parts
 * positioned by the controller, HP bar totals, a death burst with drops, and an exit path.
 */
export abstract class BossBase implements BossController {
  done = false; message = '';
  x = 0; y = 0; t = 0;
  protected parts: Enemy[] = []; private counted = new Set<Enemy>(); private total = 0;
  constructor(public name: string, protected root: THREE.Object3D, w: World) { w.scene.add(root); }
  protected part(w: World, s: PartSpec, onDeath?: (e: Enemy) => void): Enemy {
    const def: EnemyDef = { ...Part, name: s.name, score: s.score ?? 0, explode: s.explode ?? 1, beamOnly: s.beamOnly, armor: s.armor, air: s.air ?? false };
    const e = w.spawnEnemy(def, this.x, this.y); if (!e) throw new Error('enemy pool exhausted');
    e.hp = s.hp; e.r = s.r; e.boss = true; e.immune = s.immune ?? false;
    if (onDeath) e.onDeath = onDeath;
    this.parts.push(e); if (s.count !== false) { this.counted.add(e); this.total += s.hp; }
    return e;
  }
  hp() { let s = 0; for (const e of this.counted) if (!e.dead) s += Math.max(0, e.hp); return s; }
  maxHp() { return Math.max(1, this.total); }
  dispose(w: World) { this.finish(w, false); }
  abstract update(w: World, dt: number): void;
  abstract sync(w: World): void;
  abstract weakPoint(): { x: number; y: number };
  /** Death burst (n explosions over `spread` units), drops, then remove everything. */
  protected finish(w: World, killed: boolean, spread = 3, drops: PickupKind[] = []) {
    if (this.done) return;
    this.done = true;
    if (killed) {
      for (let i = 0; i < 9; i++) { toWorld(w.geom, this.x + (w.rnd() - 0.5) * spread, this.y + (w.rnd() - 0.5) * spread * 0.7, _v, 0.4); w.boom.spawn(_v, 1 + w.rnd()); }
      drops.forEach((k, i) => w.spawnPickup(k, this.x + (i - (drops.length - 1) / 2) * 0.6, this.y));
      w.emit({ type: 'explosion', size: 3 });
      w.emit({ type: 'bossDown', name: this.name });
    }
    this.root.visible = false; w.scene.remove(this.root); disposeTree(this.root, w.scene.environment);
    for (const e of this.parts) e.dead = true;
  }
}
