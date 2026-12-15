// Contador regresivo hasta el 25 de diciembre de 2026
import { CONFIG } from "../../config.js";

const UNITS = [["d", "Días"], ["h", "Horas"], ["m", "Minutos"], ["s", "Segundos"]];

export function countdownHtml() {
  return `<div class="countdown" role="timer" aria-live="off">
    ${UNITS.map(([k, l]) => `<div class="countdown__cell"><span class="countdown__num" data-u="${k}">--</span><span class="countdown__lbl">${l}</span></div>`).join("")}
  </div>`;
}

export function startCountdown(root) {
  const el = root.querySelector(".countdown");
  if (!el) return () => {};
  const prev = {};
  let id = null;
  const tick = () => {
    const diff = CONFIG.CHRISTMAS.getTime() - Date.now();
    if (diff <= 0) {
      el.outerHTML = `<p class="script" style="font-size:2.4rem;margin:0">¡Feliz Navidad, familia! 🎄</p>`;
      if (id) clearInterval(id);
      id = -1;
      return;
    }
    const s = Math.floor(diff / 1000);
    const vals = { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
    for (const [k] of UNITS) {
      if (prev[k] === vals[k]) continue;
      prev[k] = vals[k];
      const n = el.querySelector(`[data-u="${k}"]`);
      if (!n) continue;
      n.textContent = String(vals[k]).padStart(2, "0");
      n.classList.remove("tick");
      void n.offsetWidth;
      n.classList.add("tick");
    }
  };
  tick();
  if (id === null) id = setInterval(tick, 1000);
  return () => clearInterval(id);
}
