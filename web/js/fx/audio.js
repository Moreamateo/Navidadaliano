// =====================================================================
// Música y efectos de sonido SINTETIZADOS en el navegador (Web Audio API).
// No se descarga ningún archivo: cero peso, cero derechos de autor.
// Melodía: "Jingle Bells" (J. Pierpont, 1857 — dominio público).
// =====================================================================
import { prefs, onPrefs } from "./prefs.js";

let ctx = null;
let master, musicBus, sfxBus, reverb;
let musicTimer = null;

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);

  // "Reverb" sencillo con delays realimentados para un brillo de sala
  reverb = ctx.createGain();
  reverb.gain.value = 0.25;
  const d1 = ctx.createDelay(); d1.delayTime.value = 0.13;
  const d2 = ctx.createDelay(); d2.delayTime.value = 0.21;
  const fb = ctx.createGain(); fb.gain.value = 0.35;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3500;
  reverb.connect(d1); d1.connect(d2); d2.connect(lp); lp.connect(fb); fb.connect(d1); lp.connect(master);

  musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master); musicBus.connect(reverb);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.7; sfxBus.connect(master); sfxBus.connect(reverb);
  return ctx;
}

/** Los navegadores exigen un gesto del usuario para habilitar audio. */
export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === "suspended") c.resume();
}

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function bell(bus, midi, t, dur = 0.9, vol = 0.22) {
  const f = midiHz(midi);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(bus);
  // Síntesis tipo campana / celesta: fundamental + parciales inarmónicos
  [[1, 1], [2.0, 0.35], [3.01, 0.18], [4.2, 0.08]].forEach(([ratio, amp]) => {
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = ratio === 1 ? "triangle" : "sine";
    o.frequency.value = f * ratio;
    og.gain.value = amp;
    o.connect(og); og.connect(g);
    o.start(t); o.stop(t + dur + 0.05);
  });
}

function tone(bus, freq, t, dur, type = "sine", vol = 0.2, endFreq) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus);
  o.start(t); o.stop(t + dur + 0.05);
}

let noiseBuf = null;
function noise(bus, t, dur, { type = "highpass", freq = 6000, vol = 0.12, q = 0.8 } = {}) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter); filter.connect(g); g.connect(bus);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}

// ---------------- Música: Jingle Bells (estribillo) ----------------
// [nota MIDI, duración en negras]; acordes por compás
const C5 = 72, D5 = 74, E5 = 76, F5 = 77, G5 = 79;
const MELODY = [
  [E5, 1], [E5, 1], [E5, 2], [E5, 1], [E5, 1], [E5, 2], [E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5], [E5, 4],
  [F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5], [F5, 1], [E5, 1], [E5, 1], [E5, 0.5], [E5, 0.5], [E5, 1], [D5, 1], [D5, 1], [E5, 1], [D5, 2], [G5, 2],
  [E5, 1], [E5, 1], [E5, 2], [E5, 1], [E5, 1], [E5, 2], [E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5], [E5, 4],
  [F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5], [F5, 1], [E5, 1], [E5, 1], [E5, 0.5], [E5, 0.5], [G5, 1], [G5, 1], [F5, 1], [D5, 1], [C5, 4],
];
const CHORDS = ["C", "C", "C", "C", "F", "C", "G", "G", "C", "C", "C", "C", "F", "C", "G", "C"];
const CHORD_NOTES = { C: [48, 55, 64], F: [53, 57, 65], G: [43, 59, 62] };
const BPM = 118;
const BEAT = 60 / BPM;

let melIdx = 0, melTime = 0, beatIdx = 0, beatTime = 0;

function scheduleMusic() {
  const ahead = ctx.currentTime + 0.3;
  // Melodía (64 negras exactas, en sincronía con los acordes)
  while (melTime < ahead) {
    const [n, d] = MELODY[melIdx];
    bell(musicBus, n, melTime, Math.min(1.6, d * BEAT + 0.5), 0.16);
    melTime += d * BEAT;
    melIdx = (melIdx + 1) % MELODY.length;
  }
  // Acompañamiento: bajo en tiempos fuertes, acorde en los débiles, cascabeles a contratiempo
  while (beatTime < ahead) {
    const b = beatIdx % 64;
    const chord = CHORD_NOTES[CHORDS[Math.floor(b / 4)]];
    if (b % 2 === 0) tone(musicBus, midiHz(chord[0]), beatTime, BEAT * 1.8, "triangle", 0.09);
    else chord.slice(1).forEach((m) => tone(musicBus, midiHz(m), beatTime, BEAT * 0.9, "sine", 0.035));
    noise(musicBus, beatTime + BEAT / 2, 0.09, { freq: 7000, vol: 0.05 });
    beatTime += BEAT;
    beatIdx++;
  }
}

export function startMusic() {
  if (!ensureCtx()) return;
  unlockAudio();
  if (musicTimer) return;
  melIdx = 0; beatIdx = 0;
  melTime = beatTime = ctx.currentTime + 0.15;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setTargetAtTime(0.55, ctx.currentTime, 0.4);
  musicTimer = setInterval(scheduleMusic, 80);
  scheduleMusic();
}

export function stopMusic() {
  if (!ctx || !musicTimer) return;
  clearInterval(musicTimer);
  musicTimer = null;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
}

// ---------------- Efectos de sonido ----------------
const SFX = {
  click(t) { tone(sfxBus, 1250, t, 0.07, "sine", 0.12, 820); },
  tap(t) { bell(sfxBus, 88, t, 0.35, 0.08); },
  whoosh(t) { noise(sfxBus, t, 0.35, { type: "bandpass", freq: 1200, vol: 0.12, q: 0.6 }); },
  sparkle(t) { [88, 91, 95, 100].forEach((m, i) => bell(sfxBus, m, t + i * 0.06, 0.5, 0.07)); },
  success(t) { [72, 76, 79, 84].forEach((m, i) => bell(sfxBus, m, t + i * 0.08, 0.9, 0.12)); },
  error(t) { tone(sfxBus, 330, t, 0.18, "triangle", 0.14); tone(sfxBus, 247, t + 0.16, 0.3, "triangle", 0.14); },
  open(t) {
    noise(sfxBus, t, 0.6, { type: "bandpass", freq: 2500, vol: 0.12, q: 0.5 });
    [84, 88, 91, 96, 100].forEach((m, i) => bell(sfxBus, m, t + 0.1 + i * 0.07, 1.2, 0.1));
  },
  tada(t) {
    [[60, 64, 67, 72], [65, 69, 72, 77], [67, 71, 74, 79], [72, 76, 79, 84]].forEach((ch, i) =>
      ch.forEach((m) => bell(sfxBus, m, t + i * 0.16, i === 3 ? 2.2 : 0.5, 0.09)));
    noise(sfxBus, t + 0.48, 1.6, { freq: 5000, vol: 0.09 });
  },
};

export function sfx(name) {
  if (!prefs.sfx) return;
  if (!ensureCtx() || ctx.state !== "running") return;
  SFX[name]?.(ctx.currentTime + 0.01);
}

/** Redoble de tambor creciente; devuelve una función para detenerlo. */
export function drumroll(seconds = 3) {
  if (!prefs.sfx || !ensureCtx() || ctx.state !== "running") return () => {};
  const start = ctx.currentTime + 0.02;
  let t = start;
  let gap = 0.09;
  while (t < start + seconds) {
    const progress = (t - start) / seconds;
    noise(sfxBus, t, 0.07, { type: "bandpass", freq: 1800, vol: 0.06 + progress * 0.14, q: 0.7 });
    tone(sfxBus, 110 + progress * 60, t, 0.05, "triangle", 0.03 + progress * 0.05);
    t += gap;
    gap = Math.max(0.035, gap * 0.985);
  }
  const g = sfxBus;
  return () => {
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.setTargetAtTime(0.7, ctx.currentTime + 0.05, 0.02);
  };
}

// Sincronizar con las preferencias
onPrefs((p, key) => {
  if (key === "music") p.music ? startMusic() : stopMusic();
});
