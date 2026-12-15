// Configuración: música, sonidos, efectos, contraseña y sesión
import { changePassword } from "../lib/api.js";
import { esc, busy, toast, passwordStrength, switchHtml, $, $$ } from "../lib/ui.js";
import { prefs, setPref, onPrefs } from "../fx/prefs.js";
import { unlockAudio, sfx } from "../fx/audio.js";

const SWITCHES = [
  ["music", "🎵 Música navideña", "Melodía suave de fondo (sintetizada en tu dispositivo)."],
  ["sfx", "🔔 Efectos de sonido", "Campanitas al tocar botones, redoble en el sorteo, etc."],
  ["effects", "✨ Efectos visuales", "Nieve, partículas, confeti y animaciones. Desactivalo si tu celular va lento."],
];

export default {
  title: "Configuración",
  render({ state }) {
    return `
      <div class="container container--narrow">
        <header class="section-head">
          <span class="eyebrow">Ajustes</span>
          <h1 class="gold-text">Configuración ⚙️</h1>
          <p>Estas preferencias se guardan en este dispositivo.</p>
        </header>
        <section class="panel panel--glow" data-reveal>
          <h2>🎛️ Experiencia</h2>
          ${SWITCHES.map(([k, t, d]) => `
            <div class="switch-row">
              <div><b>${t}</b><small>${d}</small></div>
              ${switchHtml("sw-" + k, prefs[k], t)}
            </div>`).join("")}
        </section>
        <section class="panel" data-reveal>
          <h2>🔐 Cambiar contraseña</h2>
          <form id="pw-form" novalidate>
            <div class="field"><label for="pw1">Nueva contraseña</label><input class="input" type="password" id="pw1" autocomplete="new-password" minlength="8" maxlength="72" /></div>
            <div class="strength" aria-hidden="true"><i></i></div>
            <small class="muted" id="pw-label">Mínimo 8 caracteres, con letras y números.</small>
            <div style="height:12px"></div>
            <div class="field"><label for="pw2">Repetí la nueva contraseña</label><input class="input" type="password" id="pw2" autocomplete="new-password" maxlength="72" /></div>
            <button class="btn btn--gold" type="submit">Actualizar contraseña</button>
          </form>
        </section>
        <section class="panel" data-reveal>
          <h2>👤 Mi cuenta</h2>
          <p class="muted">Sesión iniciada como <b>${esc(state.me?.name ?? state.user?.email ?? "")}</b>${state.isAdmin ? " · Administrador" : ""}.</p>
          <p class="muted" style="font-size:.88rem">Si olvidás tu contraseña, pedile al administrador que restablezca tu acceso: te va a dar un código nuevo para registrarte otra vez (tu perfil y tus deseos se conservan).</p>
          <button class="btn btn--danger" type="button" data-logout>🚪 Cerrar sesión</button>
        </section>
      </div>`;
  },
  mount(root) {
    const sync = () => $$(".switch", root).forEach((s) => s.setAttribute("aria-checked", String(!!prefs[s.id.slice(3)])));
    $$(".switch", root).forEach((s) => s.addEventListener("click", () => {
      unlockAudio();
      const key = s.id.slice(3);
      setPref(key, !prefs[key]);
      if (key === "sfx" && prefs.sfx) sfx("sparkle");
    }));
    const off = onPrefs(sync);

    const pw1 = $("#pw1", root);
    pw1.addEventListener("input", () => {
      const s = passwordStrength(pw1.value);
      const bar = $(".strength i", root);
      bar.style.setProperty("--w", pw1.value ? s.pct + "%" : "0%");
      bar.style.setProperty("--c", s.color);
      $("#pw-label", root).textContent = pw1.value ? `Seguridad: ${s.label}` : "Mínimo 8 caracteres, con letras y números.";
    });
    $("#pw-form", root).addEventListener("submit", (e) => {
      e.preventDefault();
      const a = pw1.value, b = $("#pw2", root).value;
      if (a.length < 8 || !/\d/.test(a) || !/[a-záéíóúñ]/i.test(a)) return toast("La contraseña debe tener al menos 8 caracteres, con letras y números.", "error");
      if (a !== b) return toast("Las contraseñas no coinciden.", "error");
      busy($("button[type=submit]", e.currentTarget), async () => {
        try {
          await changePassword(a);
          e.target.reset();
          toast("¡Contraseña actualizada!", "ok");
        } catch (err) {
          toast(err.message, "error");
        }
      });
    });
    return off;
  },
};
