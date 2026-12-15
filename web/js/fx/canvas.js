// =====================================================================
// Capa de canvas a pantalla completa:
//   · nieve continua con 3 planos de profundidad (parallax con el puntero)
//   · partículas doradas que ascienden y titilan
//   · confeti para celebraciones
// Optimizada: cantidad según tamaño de pantalla, DPR limitado, pausa en
// pestañas ocultas, y se apaga con el control "Efectos".
// =====================================================================
import { prefs, onPrefs } from "./prefs.js";

const canvas = document.getElementById("fx-canvas");
const ctx = canvas.getContext("2d");
let W = 0, H = 0, DPR = 1;
let flakes = [], golds = [], confetti = [];
let running = false, raf = 0, last = 0;
let px = 0, py = 0, tx = 0, ty = 0; // parallax

const CONFETTI_COLORS = ["#e02b43", "#f6c453", "#ffd97a", "#2fae72", "#ffffff", "#ff7a8a", "#14704a"];

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.75);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  seed();
}

function seed() {
  const area = W * H;
  const nSnow = Math.round(Math.min(220, Math.max(60, area / 9000)));
  const nGold = Math.round(Math.min(46, Math.max(14, area / 45000)));
  flakes = Array.from({ length: nSnow }, () => newFlake(true));
  golds = Array.from({ length: nGold }, () => newGold(true));
}

function newFlake(anywhere) {
  const depth = Math.random(); // 0 lejos … 1 cerca
  return {
    x: Math.random() * W,
    y: anywhere ? Math.random() * H : -10,
    r: 0.7 + depth * 2.8,
    vy: 18 + depth * 55,
    sway: Math.random() * Math.PI * 2,
    swaySpeed: 0.4 + Math.random() * 1.2,
    depth,
    alpha: 0.35 + depth * 0.6,
  };
}

function newGold(anywhere) {
  return {
    x: Math.random() * W,
    y: anywhere ? Math.random() * H : H + 10,
    r: 0.8 + Math.random() * 1.8,
    vy: -(6 + Math.random() * 18),
    phase: Math.random() * Math.PI * 2,
    tw: 1 + Math.random() * 3,
  };
}

function frame(now) {
  if (!running) return;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  px += (tx - px) * 0.04;
  py += (ty - py) * 0.04;
  ctx.clearRect(0, 0, W, H);

  // Partículas doradas (detrás)
  for (const g of golds) {
    g.y += g.vy * dt;
    g.phase += g.tw * dt;
    if (g.y < -10) Object.assign(g, newGold(false));
    const a = 0.25 + 0.75 * Math.abs(Math.sin(g.phase));
    const x = g.x + px * 6, y = g.y + py * 6;
    const grd = ctx.createRadialGradient(x, y, 0, x, y, g.r * 5);
    grd.addColorStop(0, `rgba(255, 228, 150, ${a})`);
    grd.addColorStop(1, "rgba(246, 196, 83, 0)");
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(x, y, g.r * 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nieve
  ctx.fillStyle = "#fff";
  for (const f of flakes) {
    f.y += f.vy * dt;
    f.sway += f.swaySpeed * dt;
    f.x += Math.sin(f.sway) * (8 + f.depth * 14) * dt;
    if (f.y > H + 10) Object.assign(f, newFlake(false));
    if (f.x > W + 10) f.x = -10;
    if (f.x < -10) f.x = W + 10;
    ctx.globalAlpha = f.alpha;
    ctx.beginPath();
    ctx.arc(f.x + px * 20 * f.depth, f.y + py * 12 * f.depth, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Confeti
  if (confetti.length) {
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.vy += 420 * dt;
      c.vx *= 0.99;
      c.vy *= 0.992;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
      if (c.y > H + 30 || c.life <= 0) { confetti.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.min(1, c.life * 1.5);
      ctx.fillStyle = c.color;
      if (c.shape === 0) ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * Math.abs(Math.cos(c.rot * 2)));
      else if (c.shape === 1) { ctx.beginPath(); ctx.arc(0, 0, c.w / 2, 0, Math.PI * 2); ctx.fill(); }
      else { star(c.w); }
      ctx.restore();
    }
  }

  raf = requestAnimationFrame(frame);
}

function star(size) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.4 : size;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

function start() {
  if (running || !prefs.effects || document.hidden) return;
  running = true;
  canvas.hidden = false;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}

function stop() {
  running = false;
  cancelAnimationFrame(raf);
  ctx.clearRect(0, 0, W, H);
  canvas.hidden = true;
}

/** Explosión de confeti desde (x, y) en píxeles de pantalla. */
export function burstConfetti({ x = W / 2, y = H / 2, count = 140, spread = 1, power = 1 } = {}) {
  if (!prefs.effects) return;
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4 * spread;
    const speed = (280 + Math.random() * 520) * power;
    confetti.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 14,
      w: 6 + Math.random() * 7,
      h: 8 + Math.random() * 8,
      color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
      shape: Math.random() < 0.6 ? 0 : Math.random() < 0.5 ? 1 : 2,
      life: 3.5 + Math.random() * 2,
    });
  }
  if (!running) start();
}

/** Lluvia de confeti desde arriba durante `seconds`. */
export function rainConfetti(seconds = 3) {
  if (!prefs.effects) return;
  const end = performance.now() + seconds * 1000;
  const tick = () => {
    for (let i = 0; i < 6; i++) {
      confetti.push({
        x: Math.random() * W, y: -20,
        vx: (Math.random() - 0.5) * 120, vy: 60 + Math.random() * 120,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 10,
        w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
        color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
        shape: Math.random() < 0.7 ? 0 : 2, life: 6,
      });
    }
    if (performance.now() < end) setTimeout(tick, 60);
  };
  tick();
}

export function initCanvas() {
  resize();
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 150); });
  window.addEventListener("pointermove", (e) => {
    tx = (e.clientX / W - 0.5) * 2;
    ty = (e.clientY / H - 0.5) * 2;
  }, { passive: true });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  onPrefs((p, key) => { if (key === "effects") (p.effects ? start() : stop()); });
  prefs.effects ? start() : stop();
}
