// Inicio — panel personal de cada familiar
import { getSettings, getWishlist, WISH_FIELDS } from "../lib/api.js";
import { esc, fmtDate, fmtMoney } from "../lib/ui.js";
import { avatarHtml } from "../art/avatars.js";
import { countdownHtml, startCountdown } from "./parts/countdown.js";

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? "¡Buenas noches" : h < 13 ? "¡Buen día" : h < 20 ? "¡Buenas tardes" : "¡Buenas noches";
}

export default {
  title: "Inicio",
  async render({ state }) {
    const [settings, wishlist] = await Promise.all([
      getSettings(),
      state.me ? getWishlist(state.me.id) : Promise.resolve({}),
    ]);
    const filled = WISH_FIELDS.filter((f) => (wishlist[f] || "").trim()).length;
    const pct = Math.round((filled / WISH_FIELDS.length) * 100);
    const drawn = settings?.status === "completed";
    const name = state.me?.name ?? "Administrador";

    return `
      <div class="container">
        <section class="panel panel--glow hello" data-reveal>
          ${avatarHtml(state.me?.avatar ?? "star")}
          <div>
            <span class="script">${greeting()},</span>
            <h1 class="gold-text">${esc(name)}!</h1>
            <p class="muted" style="margin:0">${drawn
              ? "¡El sorteo ya se hizo! Tu amigo invisible te está esperando dentro del regalo. 🎁"
              : "El sorteo todavía no se realizó. Mientras tanto, completá tu perfil y tu lista de deseos."}</p>
          </div>
        </section>

        <div class="info-strip">
          <div class="stat" data-reveal><b>${esc(fmtMoney(settings?.budget_amount, settings?.budget_currency || "ARS"))}</b><span>Presupuesto por regalo</span></div>
          <div class="stat" data-reveal><b>${esc(fmtDate(settings?.exchange_date, { day: "numeric", month: "short" }))}</b><span>Día del intercambio</span></div>
          <div class="stat" data-reveal><b>${drawn ? "✅ Hecho" : "⏳ Pendiente"}</b><span>Estado del sorteo</span></div>
          ${state.me ? `<div class="stat" data-reveal><b>${pct}%</b><span>Tu lista de deseos</span><div class="progress" style="margin-top:8px"><i style="--w:${pct}%"></i></div></div>` : ""}
        </div>

        ${settings?.message ? `<div class="callout" style="margin-top:18px" data-reveal><span aria-hidden="true">📣</span><div><b>Mensaje del organizador</b><br>${esc(settings.message)}</div></div>` : ""}

        <section class="panel center" style="margin-top:22px" data-reveal>
          <span class="eyebrow">Cuenta regresiva</span>
          <h2 style="margin-top:8px">Faltan para Navidad</h2>
          ${countdownHtml()}
        </section>

        ${state.me ? `
        <div class="grid grid--2 home-cards">
          <a class="feature feature--red" href="#/amigo" data-tilt="8" data-reveal>
            <span class="feature__ico">🎁</span><h3>Descubrí tu amigo invisible</h3>
            <p>${drawn ? "Abrí tu regalo y descubrí a quién le regalás esta Navidad." : "Cuando el administrador haga el sorteo, acá vas a abrir tu regalo."}</p>
            <span class="feature__go">Ir ahora →</span>
          </a>
          <a class="feature feature--green" href="#/deseos" data-tilt="8" data-reveal>
            <span class="feature__ico">📜</span><h3>Mi lista de deseos</h3>
            <p>Contale a tu amigo invisible qué te gusta, tus talles y tus colores favoritos.</p>
            <span class="feature__go">Completar (${filled}/${WISH_FIELDS.length}) →</span>
          </a>
          <a class="feature feature--gold" href="#/familia" data-tilt="8" data-reveal>
            <span class="feature__ico">❤️</span><h3>Nuestra familia</h3>
            <p>Conocé a los integrantes, sus perfiles y sus listas de deseos.</p>
            <span class="feature__go">Ver familia →</span>
          </a>
          <a class="feature feature--night" href="#/perfil" data-tilt="8" data-reveal>
            <span class="feature__ico">🎅</span><h3>Mi perfil</h3>
            <p>Elegí tu personaje navideño y contá algo sobre vos.</p>
            <span class="feature__go">Editar perfil →</span>
          </a>
        </div>` : `
        <div class="callout" style="margin-top:22px" data-reveal><span aria-hidden="true">🛠️</span>
          <div>Ingresaste con una cuenta de administrador que no es un participante. Desde el
          <a href="#/admin">panel de administración</a> podés gestionar todo el amigo invisible.</div></div>`}
      </div>`;
  },
  mount(root) {
    return startCountdown(root);
  },
};
