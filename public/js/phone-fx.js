// Phone juice: a light particle layer, pops, shakes and confetti. Kept cheap for older phones.
const cv = document.createElement('canvas');
cv.id = 'pfx';
document.body.appendChild(cv);
const x = cv.getContext('2d');
let W = 0, H = 0, dpr = 1;
const fit = () => { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); };
fit(); addEventListener('resize', fit);

const parts = [];
let raf = 0, last = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
  x.clearRect(0, 0, W, H);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.vx *= p.drag; p.vy = p.vy * p.drag + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    const a = Math.min(1, p.life / p.fade);
    x.globalAlpha = a;
    if (p.k === 'spark') { x.strokeStyle = p.c; x.lineWidth = p.s; x.lineCap = 'round'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); x.stroke(); }
    else if (p.k === 'conf') { x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.scale(1, Math.sin(p.rot * 3)); x.fillStyle = p.c; x.fillRect(-p.s, -p.s / 2, p.s * 2, p.s); x.restore(); }
    else if (p.k === 'ring') { const k = 1 - p.life / p.max; x.strokeStyle = p.c; x.lineWidth = p.s * (1 - k) + 1; x.beginPath(); x.arc(p.x, p.y, p.r * (0.2 + k), 0, 7); x.stroke(); }
    else if (p.k === 'text') { const k = 1 - p.life / p.max; const sc = k < 0.15 ? 0.4 + k * 5 : 1; x.save(); x.translate(p.x, p.y); x.scale(sc, sc); x.font = `${p.s}px Bungee`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = '#0b0620'; x.strokeText(p.text, 0, 0); x.fillStyle = p.c; x.shadowColor = p.c; x.shadowBlur = 16; x.fillText(p.text, 0, 0); x.restore(); }
    else { x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.s, 0, 7); x.fill(); }
  }
  x.globalAlpha = 1;
  raf = parts.length ? requestAnimationFrame(loop) : 0;
  if (!raf) last = 0;
}
const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
const add = (p) => { if (parts.length > 400) parts.shift(); parts.push({ vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, fade: 0.3, ...p, max: p.life }); kick(); };

export const fx = {
  burst(px, py, { n = 14, colors = ['#fff'], speed = 420, size = 3, life = 0.45, g = 900, k = 'spark' } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.65);
      add({ k, x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.2, g, drag: 0.96, s: size * (0.6 + Math.random() * 0.8), c: colors[i % colors.length], life: life * (0.6 + Math.random() * 0.6), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 18 });
    }
  },
  ring(px, py, c = '#fff', r = 90, life = 0.4, s = 6) { add({ k: 'ring', x: px, y: py, c, r, s, life, fade: life }); },
  pop(text, px = W / 2, py = H * 0.4, c = '#fff', s = 40, life = 1.1) { add({ k: 'text', text, x: px, y: py, vy: -60, c, s, life, fade: 0.35 }); },
  confetti(n = 90, colors = ['#FF2E88', '#00E5FF', '#FFE600', '#B6FF00', '#A259FF', '#fff']) {
    for (let i = 0; i < n; i++) add({ k: 'conf', x: Math.random() * W, y: -20 - Math.random() * H * 0.4, vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 260, g: 160, drag: 0.995, s: 4 + Math.random() * 4, c: colors[i % colors.length], life: 2.4 + Math.random() * 1.6, fade: 0.6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 });
  },
  fountain(px, py, n = 60, colors) { fx.burst(px, py, { n, colors: colors || ['#FFE600', '#fff', '#FF2E88', '#00E5FF'], speed: 900, size: 5, life: 1.6, g: 1100, k: 'conf' }); },
  get w() { return W; }, get h() { return H; },
};

export function shake(el = document.getElementById('root'), amp = 8, ms = 320) {
  el.animate([0, 1, 2, 3, 4, 5].map((i) => ({ transform: i === 5 ? 'none' : `translate(${(Math.random() - 0.5) * amp * 2}px,${(Math.random() - 0.5) * amp * 2}px) rotate(${(Math.random() - 0.5) * amp * 0.3}deg)` })), { duration: ms });
}

// Counts a number up inside an element, ticking as it goes.
export function countUp(el, to, ms = 1100, from = 0, onTick) {
  const t0 = performance.now(); let lastV = -1;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3), v = Math.round(from + (to - from) * e);
    if (v !== lastV) { el.textContent = v; lastV = v; onTick?.(k); }
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Tap speed meter: taps per second over a short window.
export function speedo() {
  const ts = [];
  return {
    hit() { const n = performance.now(); ts.push(n); while (ts.length && n - ts[0] > 1000) ts.shift(); },
    get rate() { const n = performance.now(); while (ts.length && n - ts[0] > 1000) ts.shift(); return ts.length; },
  };
}
