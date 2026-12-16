import * as THREE from 'three';
import content from '../content/content.json';
import { brandIcon } from '../ui/brand';

type LabelDef = { text: string; icon?: string };
const DEFS = (content as unknown as { pickupLabels: Record<string, LabelDef> }).pickupLabels;
const H = 64; // canvas height in px (texture), drawn at a fixed on-screen height

interface Tex { tex: THREE.CanvasTexture; aspect: number }

/**
 * Billboard name tags for power-ups: a dark pill with the official product icon and a short
 * label ("SPEED · QUARKUS"), floating above each pickup. Also used for the rising
 * "collected" popup. Text comes from content.json (drawn with fillText, never markup).
 */
export class PickupLabels {
  private cache = new Map<string, Tex>();
  private pool: THREE.Sprite[] = [];
  private used = 0;
  private pops: { s: THREE.Sprite; t: number; p: THREE.Vector3 }[] = [];
  private up = new THREE.Vector3();
  constructor(private scene: THREE.Scene) {}
  static has(key: string) { return Object.prototype.hasOwnProperty.call(DEFS, key); }

  private texture(key: string): Tex | null {
    const hit = this.cache.get(key); if (hit) return hit;
    if (!PickupLabels.has(key)) return null;
    const d = DEFS[key];
    const c = document.createElement('canvas'); const g = c.getContext('2d'); if (!g) return null;
    const font = '700 34px "Red Hat Display", system-ui, sans-serif';
    g.font = font; const tw = Math.ceil(g.measureText(d.text).width);
    const iconUrl = brandIcon(d.icon); const iw = iconUrl ? 48 : 0;
    c.width = 24 + iw + (iw ? 10 : 0) + tw + 24; c.height = H;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter;
    let icon: HTMLImageElement | undefined;
    const draw = () => {
      const img = icon;
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(6,10,16,0.86)'; g.strokeStyle = '#5fe3ff'; g.lineWidth = 3;
      g.beginPath(); g.roundRect(2, 2, c.width - 4, H - 4, (H - 4) / 2); g.fill(); g.stroke();
      if (img) g.drawImage(img, 22, (H - 44) / 2, 44, 44);
      g.font = font; g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
      g.fillText(d.text, 24 + iw + (iw ? 10 : 0), H / 2 + 2);
      tex.needsUpdate = true;
    };
    draw();
    if (iconUrl) { const img = new Image(); img.onload = () => { icon = img; draw(); }; img.src = iconUrl; }
    document.fonts?.ready.then(() => draw()).catch(() => undefined);
    const t = { tex, aspect: c.width / H }; this.cache.set(key, t); return t;
  }

  private sprite(): THREE.Sprite {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    s.renderOrder = 26; s.visible = false; this.scene.add(s); return s;
  }
  private place(s: THREE.Sprite, key: string, pos: THREE.Vector3, cam: THREE.PerspectiveCamera, px: number, lift: number, avoid = false) {
    const t = this.texture(key); if (!t) { s.visible = false; return false; }
    const m = s.material as THREE.SpriteMaterial; if (m.map !== t.tex) { m.map = t.tex; m.needsUpdate = true; }
    const vh = Math.max(1, innerHeight); const d = cam.position.distanceTo(pos);
    const wpp = (2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / vh; // world units per screen px
    const h = px * wpp;
    s.scale.set(h * t.aspect, h, 1);
    this.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    s.position.copy(pos).addScaledVector(this.up, lift + h * 0.6);
    if (avoid) { // stack tags that would overlap (several pickups close together)
      this.right.set(1, 0, 0).applyQuaternion(cam.quaternion);
      for (let n = 0; n < 4; n++) {
        let bumped = false;
        for (const q of this.placed) {
          this.tmp.copy(s.position).sub(q.p);
          if (Math.abs(this.tmp.dot(this.right)) < (q.w + h * t.aspect) / 2 && Math.abs(this.tmp.dot(this.up)) < h * 1.05) { s.position.addScaledVector(this.up, h * 1.1); bumped = true; }
        }
        if (!bumped) break;
      }
      this.placed.push({ p: s.position.clone(), w: h * t.aspect });
    }
    s.visible = true; return true;
  }
  private placed: { p: THREE.Vector3; w: number }[] = [];
  private right = new THREE.Vector3(); private tmp = new THREE.Vector3();
  /** Tag height on screen: about 2.6% of the window height, 16 to 40 px. */
  static px() { return Math.max(16, Math.min(40, innerHeight * 0.026)); }

  begin() { this.used = 0; this.placed.length = 0; }
  add(key: string, pos: THREE.Vector3, cam: THREE.PerspectiveCamera, lift: number, visible: boolean) {
    if (!visible || !PickupLabels.has(key)) return;
    if (this.used >= this.pool.length) this.pool.push(this.sprite());
    const s = this.pool[this.used++]; (s.material as THREE.SpriteMaterial).opacity = 1;
    this.place(s, key, pos, cam, PickupLabels.px(), lift, true);
  }
  end() { for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false; }

  /** Rising, fading copy of the tag where a pickup was collected. */
  popup(key: string, pos: THREE.Vector3) {
    if (!PickupLabels.has(key)) return;
    let p = this.pops.find((x) => x.t >= 1);
    if (!p) { if (this.pops.length >= 8) p = this.pops[0]; else { p = { s: this.sprite(), t: 1, p: new THREE.Vector3() }; this.pops.push(p); } }
    p.t = 0; p.p.copy(pos); p.s.userData.key = key;
  }
  updatePopups(dt: number, cam: THREE.PerspectiveCamera, lift: number) {
    for (const p of this.pops) {
      if (p.t >= 1) { p.s.visible = false; continue; }
      p.t = Math.min(1, p.t + dt / 0.9);
      if (p.t >= 1) { p.s.visible = false; continue; }
      this.place(p.s, p.s.userData.key as string, p.p, cam, PickupLabels.px() * 1.15, lift * (1 + p.t * 2.2));
      (p.s.material as THREE.SpriteMaterial).opacity = 1 - p.t * p.t;
    }
  }
}
