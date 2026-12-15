// NUESTRA FAMILIA ALIANO ❤️
import { listFamily } from "../lib/api.js";
import { esc } from "../lib/ui.js";
import { avatarHtml, avatarInfo } from "../art/avatars.js";

export default {
  title: "Nuestra familia",
  async render({ state }) {
    const family = await listFamily();
    const registered = family.filter((p) => p.registered).length;
    return `
      <div class="container">
        <header class="section-head">
          <span class="eyebrow">Navidad 2026</span>
          <h1 class="family-title gold-text">NUESTRA FAMILIA ALIANO <span class="heart">❤️</span></h1>
          <p>${family.length} integrantes, una sola gran mesa navideña. Tocá una tarjeta para ver su perfil y su lista de deseos.</p>
        </header>
        <div class="family-stats">
          <span class="badge badge--ok"><span class="dot"></span>${registered} registrados</span>
          <span class="badge badge--wait"><span class="dot"></span>${family.length - registered} por registrarse</span>
        </div>
        <div class="family-grid">
          ${family.map((p, i) => {
            const a = avatarInfo(p.avatar);
            const pct = Math.round((p.wishFilled / p.wishTotal) * 100);
            const isMe = state.me?.id === p.id;
            return `
            <a class="member ${isMe ? "is-me" : ""}" href="#/familia/${esc(p.id)}" data-tilt="12" data-reveal style="--s1:${a.s1};--s2:${a.s2};--delay:${Math.min(i, 14) * 55}ms" aria-label="Ver perfil de ${esc(p.name)}">
              <div class="member__scene" aria-hidden="true"></div>
              ${avatarHtml(p.avatar)}
              <div class="member__name">${esc(p.name)}</div>
              ${p.registered ? `<span class="badge badge--ok"><span class="dot"></span>Registrado</span>` : `<span class="badge badge--wait"><span class="dot"></span>Sin registrarse</span>`}
              <div class="member__wish">Lista de deseos ${p.wishFilled}/${p.wishTotal}<div class="progress"><i style="--w:${pct}%"></i></div></div>
              <span class="member__shine" aria-hidden="true"></span>
            </a>`;
          }).join("")}
        </div>
      </div>`;
  },
};
