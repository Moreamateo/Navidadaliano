// =====================================================================
// Micro-interacciones: ondas y chispas al hacer clic, inclinación 3D de
// tarjetas, aparición al hacer scroll y luces parpadeantes.
// =====================================================================
import { prefs } from "./prefs.js";
import { sfx } from "./audio.js";

const SPARK_COLORS = ["#ffd97a", "#f6c453", "#ff4d63", "#ffffff", "#2fae72"];
const finePointer = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;

export function sparkBurst(x, y, count = 12) {
  if (!prefs.effects) return;
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span");
    const isStar = Math.random() < 0.35;
    s.className = isStar ? "spark spark--star" : "spark";
    if (isStar) s.textContent = "✦";
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = 36 + Math.random() * 46;
    s.style.left = x + "px";
    s.style.top = y + "px";
    s.style.setProperty("--dx", Math.cos(angle) * dist + "px");
    s.style.setProperty("--dy", Math.sin(angle) * dist + "px");
    s.style.setProperty("--c", SPARK_COLORS[i % SPARK_COLORS.length]);
    document.body.append(s);
    setTimeout(() => s.remove(), 850);
  }
}

function ripple(btn, e) {
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const r = document.createElement("span");
  r.className = "ripple";
  r.style.width = r.style.height = size + "px";
  r.style.left = e.clientX - rect.left - size / 2 + "px";
  r.style.top = e.clientY - rect.top - size / 2 + "px";
  btn.append(r);
  setTimeout(() => r.remove(), 700);
}

export function initInteractions() {
  document.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest(".btn, .feature, .member, .tab, .fx-dock__btn, .avatar-opt, .nav a, .drawer a");
    if (!btn || btn.disabled) return;
    if (btn.classList.contains("btn")) ripple(btn, e);
    if (prefs.effects && (btn.classList.contains("btn") || btn.classList.contains("member") || btn.classList.contains("feature"))) {
      sparkBurst(e.clientX, e.clientY, btn.classList.contains("btn--xl") ? 20 : 10);
    }
    sfx(btn.classList.contains("btn") ? "click" : "tap");
  });

  // Inclinación 3D (solo con mouse)
  if (finePointer) {
    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest("[data-tilt]");
      if (!el || !prefs.effects) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      const max = Number(el.dataset.tilt) || 10;
      el.style.transform = `perspective(900px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translateY(-6px)`;
      el.style.setProperty("--mx", (x + 0.5) * 100 + "%");
      el.style.setProperty("--my", (y + 0.5) * 100 + "%");
    }, { passive: true });
    document.addEventListener("pointerout", (e) => {
      const el = e.target.closest("[data-tilt]");
      if (el && !el.contains(e.relatedTarget)) el.style.transform = "";
    });
  }
}

let observer = null;
/** Activa la aparición escalonada de los elementos [data-reveal] dentro de root. */
export function revealOnScroll(root) {
  observer?.disconnect();
  const els = root.querySelectorAll("[data-reveal]");
  if (!("IntersectionObserver" in window) || !prefs.effects) {
    els.forEach((el) => el.classList.add("is-visible"));
    return;
  }
  observer = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (en.isIntersecting) {
        const el = en.target;
        el.classList.add("is-visible");
        observer.unobserve(el);
        // Tras aparecer, sin demora para que el hover/tilt responda al instante
        const ms = parseFloat(el.style.getPropertyValue("--delay")) || 0;
        setTimeout(() => el.style.setProperty("--delay", "0s"), ms + 800);
      }
    }
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
  els.forEach((el, i) => {
    if (!el.style.getPropertyValue("--delay")) el.style.setProperty("--delay", Math.min(i, 12) * 60 + "ms");
    observer.observe(el);
  });
}

/** Guirnalda de luces en la parte superior. */
export function buildLights() {
  const host = document.getElementById("lights");
  const colors = ["#ff3b55", "#ffd24a", "#2fe08a", "#4fc3ff", "#ffffff", "#ff8a3d"];
  const n = Math.max(10, Math.min(34, Math.round(window.innerWidth / 46)));
  host.innerHTML = Array.from({ length: n }, (_, i) =>
    `<i class="bulb" style="--c:${colors[i % colors.length]};--d:${((i * 0.37) % 1.6).toFixed(2)}s"></i>`).join("");
}
