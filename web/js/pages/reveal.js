// =====================================================================
// DESCUBRÍ TU AMIGO INVISIBLE
// La asignación llega de la Edge Function "my-assignment", que deduce
// quién sos a partir de tu sesión: no existe ningún id ni URL para pedir
// la asignación de otra persona.
// =====================================================================
import { myAssignment } from "../lib/api.js";
import { esc, fmtMoney, fmtDate, toast, $ } from "../lib/ui.js";
import { avatarHtml } from "../art/avatars.js";
import { wishCardsHtml } from "./parts/wish.js";
import { notParticipant } from "./profile.js";
import { burstConfetti, rainConfetti } from "../fx/canvas.js";
import { sfx, drumroll, unlockAudio } from "../fx/audio.js";
import { prefs } from "../fx/prefs.js";
import { revealOnScroll } from "../fx/interactions.js";

const LIGHT_COLORS = ["#ff3b55", "#ffd24a", "#4fe0a0", "#6fd0ff", "#ffffff"];
const giftLights = () => Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2;
  const x = 50 + Math.cos(a) * 50, y = 50 + Math.sin(a) * 50;
  return `<i style="--x:${x.toFixed(1)}%;--y:${y.toFixed(1)}%;--c:${LIGHT_COLORS[i % LIGHT_COLORS.length]};--d:${(i * 0.17).toFixed(2)}s"></i>`;
}).join("");

const sleep = (ms) => new Promise((r) => setTimeout(r, prefs.effects ? ms : Math.min(ms, 150)));

export default {
  title: "Mi amigo invisible",
  async render({ state }) {
    if (!state.me) return notParticipant;
    const st = await myAssignment("status");
    if (!st.drawn) {
      return `
        <div class="reveal reveal__waiting">
          <span class="eyebrow">Mi amigo invisible</span>
          <h1 class="reveal__title gold-text">DESCUBRÍ TU AMIGO INVISIBLE</h1>
          <div class="panel center" style="max-width:560px;margin:20px auto 0">
            <div class="empty__ico">🎁💤</div>
            <h2>Tu regalo todavía está siendo envuelto…</h2>
            <p class="muted">El administrador todavía no realizó el sorteo. Cuando lo haga, vas a poder abrir tu regalo acá mismo.</p>
            <p class="muted">Mientras tanto, completá tu lista de deseos para ayudar a quien te toque.</p>
            <a class="btn btn--gold" href="#/deseos">Completar mi lista de deseos</a>
          </div>
        </div>`;
    }
    return `
      <div class="reveal" id="reveal">
        <span class="eyebrow">Solo para tus ojos 🤫</span>
        <h1 class="reveal__title gold-text">DESCUBRÍ TU AMIGO INVISIBLE</h1>
        <p class="muted reveal__intro" id="reveal-intro">${st.revealed
          ? "Ya descubriste tu amigo invisible, pero podés volver a abrir tu regalo cuando quieras. Asegurate de que nadie esté mirando tu pantalla."
          : "Asegurate de que nadie esté mirando tu pantalla. Cuando estés listo, abrí tu regalo."}</p>
        <div class="stage" aria-live="polite">
          <div class="stage__rays" aria-hidden="true"></div>
          <div class="stage__glow" aria-hidden="true"></div>
          <div class="gift" aria-hidden="true">
            <div class="gift__inner">
              <div class="gift__lights">${giftLights()}</div>
              <div class="gift__box"></div>
              <div class="gift__lid"><div class="gift__bow"></div><div class="gift__knot"></div></div>
            </div>
          </div>
          <div class="result" id="result"></div>
        </div>
        <button class="btn btn--gold btn--xl btn--pulse" id="open-btn">${st.revealed ? "VOLVER A ABRIR MI REGALO" : "ABRIR MI REGALO"} 🎁</button>
      </div>`;
  },

  mount(root, { state }) {
    const stage = $("#reveal", root);
    if (!stage) return;
    const btn = $("#open-btn", root);
    let cancelled = false;

    const reset = () => {
      stage.className = "reveal";
      $("#result", root).innerHTML = "";
      btn.hidden = false;
      $("#reveal-intro", root).hidden = false;
    };

    btn.addEventListener("click", async () => {
      unlockAudio();
      btn.hidden = true;
      $("#reveal-intro", root).hidden = true;
      sfx("sparkle");

      // 1) Suspenso + petición al servidor en paralelo
      stage.classList.add("is-suspense");
      const stopRoll = drumroll(3.4);
      const request = myAssignment("reveal");
      let data;
      try {
        await sleep(1700);
        stage.classList.add("is-intense");
        [data] = await Promise.all([request, sleep(1700)]);
      } catch (err) {
        stopRoll();
        reset();
        toast(err.message || "No se pudo abrir el regalo.", "error");
        return;
      }
      if (cancelled) return;

      // 2) La caja se abre
      stage.classList.remove("is-suspense", "is-intense");
      stage.classList.add("is-open");
      sfx("open");
      const g = $(".gift", root).getBoundingClientRect();
      burstConfetti({ x: g.left + g.width / 2, y: g.top + g.height * 0.3, count: 120, power: 0.9 });
      await sleep(1500);
      if (cancelled) return;

      // 3) Aparece el nombre
      const r = data.receiver;
      const s = data.settings || {};
      const letters = [...r.name].map((ch, i) =>
        ch === " " ? `<span class="ch sp" style="--i:${i}"> </span>` : `<span class="ch" style="--i:${i}">${esc(ch)}</span>`).join("");
      $("#result", root).innerHTML = `
        <p class="result__lead">¡ESTA NAVIDAD TE TOCA REGALARLE A...!</p>
        <div class="result__card">
          ${avatarHtml(r.avatar, { label: r.name })}
          <h2 class="result__name" aria-label="${esc(r.name)}">${letters}</h2>
          <p class="script" style="font-size:1.8rem;margin:0">¡Que sea un regalo inolvidable!</p>
          <div class="profile-facts" style="justify-content:center">
            <span class="fact">💰 Presupuesto: ${esc(fmtMoney(s.budget_amount, s.budget_currency || "ARS"))}</span>
            ${s.exchange_date ? `<span class="fact">📅 Intercambio: ${esc(fmtDate(s.exchange_date, { day: "numeric", month: "long" }))}</span>` : ""}
          </div>
          ${r.bio ? `<p class="muted" style="margin-top:14px;white-space:pre-wrap">${esc(r.bio)}</p>` : ""}
          <div class="btn-row btn-row--center" style="margin-top:18px">
            <a class="btn btn--sm" href="#/familia/${esc(r.id)}">Ver su perfil completo</a>
            <button class="btn btn--ghost btn--sm" id="hide-btn">🙈 Ocultar</button>
          </div>
        </div>
        <div class="result__wish">
          <div class="divider">SU LISTA DE DESEOS</div>
          ${wishCardsHtml(data.wishlist || {})}
          <p class="muted center" style="margin-top:16px;font-size:.85rem">🤫 Es un secreto: no se lo cuentes a nadie. ${data.first_time ? "" : `Lo descubriste por primera vez antes; podés volver cuando quieras.`}</p>
        </div>`;
      stage.classList.add("is-result");
      revealOnScroll(root);
      sfx("tada");
      burstConfetti({ x: window.innerWidth * 0.2, y: window.innerHeight * 0.7, count: 110, spread: 0.6 });
      burstConfetti({ x: window.innerWidth * 0.8, y: window.innerHeight * 0.7, count: 110, spread: 0.6 });
      rainConfetti(3.5);
      $("#hide-btn", root).addEventListener("click", reset);
    });

    return () => { cancelled = true; };
  },
};
