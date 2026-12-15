// Perfil individual de un integrante (sin datos privados: nunca muestra
// contraseñas, códigos ni asignaciones)
import { getPerson } from "../lib/api.js";
import { esc, fmtDate } from "../lib/ui.js";
import { avatarHtml, avatarInfo } from "../art/avatars.js";
import { wishCardsHtml } from "./parts/wish.js";

const UUID = /^[0-9a-f-]{36}$/i;

export default {
  title: "Perfil",
  async render({ params, state }) {
    if (!UUID.test(params.id)) throw new Error("Perfil no encontrado.");
    const p = await getPerson(params.id);
    if (!p) throw new Error("Ese perfil no existe.");
    this.title = p.name;
    const a = avatarInfo(p.avatar);
    const isMe = state.me?.id === p.id;
    return `
      <div class="container">
        <a href="#/familia" class="btn btn--ghost btn--sm" style="margin-bottom:16px">← Nuestra familia</a>
        <section class="panel panel--glow profile-hero" style="--s1:${a.s1};--s2:${a.s2}" data-reveal>
          <div class="profile-hero__bg" aria-hidden="true"></div>
          ${avatarHtml(p.avatar, { cls: "avatar--xl", label: p.name })}
          <div>
            <span class="eyebrow">${esc(a.label)}</span>
            <h1 class="gold-text">${esc(p.name)}</h1>
            <div class="profile-facts">
              ${p.registered ? `<span class="badge badge--ok"><span class="dot"></span>Registrado</span>` : `<span class="badge badge--wait"><span class="dot"></span>Todavía no se registró</span>`}
              ${p.birthday ? `<span class="fact">🎂 ${esc(fmtDate(p.birthday, { day: "numeric", month: "long" }))}</span>` : ""}
              ${p.favorite_tradition ? `<span class="fact">🎄 ${esc(p.favorite_tradition)}</span>` : ""}
            </div>
            ${p.bio ? `<p style="margin:14px 0 0;white-space:pre-wrap">${esc(p.bio)}</p>` : `<p class="muted" style="margin:14px 0 0">Todavía no escribió nada sobre sí.</p>`}
            ${isMe ? `<div class="btn-row" style="margin-top:16px"><a class="btn btn--gold btn--sm" href="#/perfil">Editar mi perfil</a><a class="btn btn--ghost btn--sm" href="#/deseos">Editar mis deseos</a></div>` : ""}
          </div>
        </section>
        <div class="divider">LISTA DE DESEOS</div>
        ${wishCardsHtml(p.wishlist)}
      </div>`;
  },
};
