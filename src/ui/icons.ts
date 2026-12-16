/** Small HUD glyphs drawn on canvas (data URLs). Generic shapes, not the Red Hat logo. */
const cache = new Map<string, string>();
function make(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const hit = cache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; draw(g);
  const url = c.toDataURL('image/png'); cache.set(key, url); return url;
}
/** Generic fedora silhouette (life icon): tall pinched crown, dark band, wide flat brim. */
export const fedoraIcon = (color = '#ee0000') => make('fedora' + color, 64, 40, (g) => {
  g.fillStyle = color;
  g.beginPath(); g.ellipse(32, 31, 30, 7, 0, 0, Math.PI * 2); g.fill();          // brim
  g.beginPath(); g.moveTo(14, 29); g.lineTo(18, 9); g.quadraticCurveTo(25, 4, 32, 9); g.quadraticCurveTo(39, 4, 46, 9); g.lineTo(50, 29); g.closePath(); g.fill(); // crown with center pinch
  g.fillStyle = '#1a1a1a'; g.fillRect(15.5, 22, 33, 5);                             // band
});
/** Small fighter silhouette, top view (helper icon). */
export const planeIcon = (color: string) => make('plane' + color, 48, 40, (g) => {
  g.fillStyle = color; g.beginPath();
  g.moveTo(24, 2); g.lineTo(27, 14); g.lineTo(46, 24); g.lineTo(46, 27); g.lineTo(27, 23); g.lineTo(26, 32); g.lineTo(32, 37); g.lineTo(32, 39);
  g.lineTo(16, 39); g.lineTo(16, 37); g.lineTo(22, 32); g.lineTo(21, 23); g.lineTo(2, 27); g.lineTo(2, 24); g.lineTo(21, 14); g.closePath(); g.fill();
});
/** Playbook card glyph. */
export const playbookIcon = (color = '#ee0000') => make('book' + color, 40, 44, (g) => {
  g.strokeStyle = color; g.lineWidth = 3; g.strokeRect(5, 4, 30, 36);
  g.fillStyle = color; for (let i = 0; i < 4; i++) g.fillRect(11, 12 + i * 7, i % 2 ? 12 : 18, 3);
});
