// Mi perfil — edición de datos personales opcionales y personaje
import { updateMyProfile } from "../lib/api.js";
import { refreshIdentity } from "../lib/store.js";
import { esc, busy, toast, $, $$ } from "../lib/ui.js";
import { AVATARS, AVATAR_KEYS, avatarHtml } from "../art/avatars.js";
import { sparkBurst } from "../fx/interactions.js";

export const notParticipant = `
  <div class="container container--narrow"><div class="panel center">
    <div class="empty__ico">🛠️</div><h2>Cuenta de administrador</h2>
    <p class="muted">Esta cuenta no está vinculada a un participante, así que no tiene perfil ni lista de deseos.</p>
    <a class="btn btn--gold" href="#/admin">Ir al panel de administración</a></div></div>`;

export default {
  title: "Mi perfil",
  render({ state }) {
    const me = state.me;
    if (!me) return notParticipant;
    return `
      <div class="container container--narrow">
        <header class="section-head">
          <span class="eyebrow">Mi perfil</span>
          <h1 class="gold-text">${esc(me.name)}</h1>
          <p>Elegí tu personaje navideño y, si querés, contá algo de vos. Todo es opcional.</p>
        </header>
        <form id="profile-form" class="panel panel--glow" novalidate>
          <div class="center" id="preview" style="display:grid;justify-items:center;margin-bottom:18px">${avatarHtml(me.avatar, { cls: "avatar--xl" })}</div>
          <div class="field">
            <span class="label">🎭 Mi personaje navideño</span>
            <div class="avatar-picker" role="radiogroup" aria-label="Personaje">
              ${AVATAR_KEYS.map((k) => `<button type="button" class="avatar-opt" role="radio" aria-checked="${k === me.avatar}" data-avatar="${k}">${avatarHtml(k)}<span>${esc(AVATARS[k].label)}</span></button>`).join("")}
            </div>
          </div>
          <div class="field">
            <label for="bio">📖 Sobre mí</label>
            <textarea class="textarea" id="bio" maxlength="600" placeholder="Algo que la familia debería saber de vos…">${esc(me.bio || "")}</textarea>
            <span class="counter" data-for="bio"></span>
          </div>
          <div class="grid grid--2">
            <div class="field">
              <label for="birthday">🎂 Cumpleaños</label>
              <input class="input" type="date" id="birthday" value="${esc(me.birthday || "")}" />
            </div>
            <div class="field">
              <label for="tradition">🎄 Mi tradición navideña favorita</label>
              <input class="input" id="tradition" maxlength="300" value="${esc(me.favorite_tradition || "")}" placeholder="Ej: el vitel toné de la abuela" />
            </div>
          </div>
          <div class="btn-row btn-row--center" style="margin-top:8px">
            <button class="btn btn--gold" type="submit">Guardar mi perfil ✦</button>
            <a class="btn btn--ghost" href="#/familia/${esc(me.id)}">Ver cómo lo ven los demás</a>
          </div>
        </form>
      </div>`;
  },
  mount(root, { state }) {
    const me = state.me;
    if (!me) return;
    let avatar = me.avatar;
    const counter = () => { const t = $("#bio", root); $('[data-for="bio"]', root).textContent = `${t.value.length}/600`; };
    $("#bio", root).addEventListener("input", counter);
    counter();

    $$(".avatar-opt", root).forEach((b) => b.addEventListener("click", (e) => {
      avatar = b.dataset.avatar;
      $$(".avatar-opt", root).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      $("#preview", root).innerHTML = avatarHtml(avatar, { cls: "avatar--xl" });
      $("#preview .avatar", root).style.animation = "pop-in .5s var(--ease-spring)";
      sparkBurst(e.clientX, e.clientY, 10);
    }));

    $("#profile-form", root).addEventListener("submit", (e) => {
      e.preventDefault();
      const btn = $("button[type=submit]", e.currentTarget);
      busy(btn, async () => {
        try {
          await updateMyProfile(me.id, {
            avatar,
            bio: $("#bio", root).value.trim().slice(0, 600),
            birthday: $("#birthday", root).value || null,
            favorite_tradition: $("#tradition", root).value.trim().slice(0, 300),
          });
          await refreshIdentity();
          toast("¡Perfil guardado!", "ok");
          const r = btn.getBoundingClientRect();
          sparkBurst(r.left + r.width / 2, r.top, 18);
        } catch (err) {
          toast(err.message, "error");
        }
      });
    });
  },
};
