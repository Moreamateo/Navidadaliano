// Pantalla de bienvenida
import { treeSvg, floatingGifts } from "../art/scenery.js";
import { countdownHtml, startCountdown } from "./parts/countdown.js";
import { burstConfetti } from "../fx/canvas.js";
import { sfx, unlockAudio } from "../fx/audio.js";
import { state } from "../lib/store.js";

export default {
  title: "Bienvenida",
  render() {
    return `
      <div class="welcome">
        <div class="welcome__text">
          <span class="eyebrow">Familia Aliano presenta</span>
          <h1 class="welcome__title">
            <span class="l1 gold-text">AMIGO INVISIBLE</span>
            <span class="l2">NAVIDAD 2026</span>
            <span class="l3">FAMILIA ALIANO</span>
          </h1>
          <p class="welcome__subtitle">«Una Navidad, muchos regalos y una sorpresa».</p>
          <div class="welcome__count">
            <div class="welcome__count-title">Faltan para Navidad</div>
            ${countdownHtml()}
          </div>
          <div class="welcome__cta">
            <button class="btn btn--gold btn--xl btn--pulse" id="start-btn">COMENZAR ✦</button>
          </div>
        </div>
        <div class="welcome__scene" aria-hidden="false">
          <div class="halo"></div>
          <div class="welcome__ground"></div>
          ${treeSvg()}
          ${floatingGifts([
            [2, 62, 20, -8, 5.2, 0], [76, 66, 22, 6, 6, 0.8], [-4, 18, 13, -12, 4.6, 1.4],
            [84, 14, 14, 10, 5.4, 0.4], [20, 80, 15, 4, 4.8, 1.1], [62, 84, 13, -6, 5.6, 2],
          ])}
        </div>
      </div>`;
  },
  mount(root, { navigate }) {
    const stop = startCountdown(root);
    root.querySelector("#start-btn").addEventListener("click", (e) => {
      unlockAudio();
      sfx("sparkle");
      const r = e.currentTarget.getBoundingClientRect();
      burstConfetti({ x: r.left + r.width / 2, y: r.top, count: 90, power: 0.8 });
      const flash = document.createElement("div");
      flash.className = "page-flash";
      flash.style.setProperty("--x", r.left + r.width / 2 + "px");
      flash.style.setProperty("--y", r.top + "px");
      document.body.append(flash);
      setTimeout(() => flash.remove(), 800);
      setTimeout(() => navigate(state.session ? "/inicio" : "/ingresar"), 380);
    });
    return stop;
  },
};
