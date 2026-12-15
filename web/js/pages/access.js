// Ingreso y registro obligatorio de cada familiar
import { publicParticipants, register, login, loginAdmin } from "../lib/api.js";
import { refreshIdentity, state } from "../lib/store.js";
import { esc, busy, toast, passwordStrength, $ } from "../lib/ui.js";
import { avatarHtml } from "../art/avatars.js";
import { burstConfetti } from "../fx/canvas.js";
import { sfx } from "../fx/audio.js";

let people = [];

function options(list, placeholder) {
  return `<option value="">${esc(placeholder)}</option>` +
    list.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
}

function passwordField(id, label, autocomplete) {
  return `<div class="field">
    <label for="${id}">${label}</label>
    <div class="pass-wrap">
      <input class="input" id="${id}" name="${id}" type="password" autocomplete="${autocomplete}" required minlength="8" maxlength="72" />
      <button type="button" class="pass-toggle" data-toggle="${id}" aria-label="Mostrar u ocultar contraseña">👁️</button>
    </div>
  </div>`;
}

export default {
  title: "Ingresar",
  async render() {
    people = await publicParticipants();
    const registered = people.filter((p) => p.is_registered);
    const pending = people.filter((p) => !p.is_registered);
    return `
      <div class="access">
        <div class="access__head">
          <span class="bell" aria-hidden="true">🔔</span>
          <h1 class="gold-text">¡Bienvenido a casa!</h1>
          <p class="muted">La primera vez tenés que registrarte con tu código de invitación. Después, solo ingresás con tu contraseña.</p>
        </div>
        <div class="tabs" role="tablist">
          <button class="tab" role="tab" id="tab-login" aria-selected="true" aria-controls="pane-login">🔑 Ingresar</button>
          <button class="tab" role="tab" id="tab-register" aria-selected="false" aria-controls="pane-register">✨ Registrarme</button>
        </div>

        <section class="panel panel--glow" id="pane-login" role="tabpanel" aria-labelledby="tab-login">
          <form id="login-form" novalidate>
            <div class="form-msg"></div>
            <div class="field">
              <label for="login-who">¿Quién sos?</label>
              <select class="select" id="login-who" required>${options(registered, registered.length ? "Elegí tu nombre…" : "Todavía nadie se registró")}</select>
              ${pending.length ? `<small>¿No aparecés? Primero tenés que <a href="#" data-goto="register">registrarte</a>.</small>` : ""}
            </div>
            <div class="who-picked" id="login-picked" hidden></div>
            ${passwordField("login-pass", "Contraseña", "current-password")}
            <button class="btn btn--block" type="submit">Ingresar 🎄</button>
          </form>
        </section>

        <section class="panel panel--glow" id="pane-register" role="tabpanel" aria-labelledby="tab-register" hidden>
          <form id="register-form" novalidate>
            <div class="form-msg"></div>
            <div class="field">
              <label for="reg-who">Tu nombre</label>
              <select class="select" id="reg-who" required>${options(pending, pending.length ? "Elegí tu nombre…" : "¡Ya se registraron todos!")}</select>
            </div>
            <div class="who-picked" id="reg-picked" hidden></div>
            <div class="field">
              <label for="reg-code">Código de invitación</label>
              <input class="input input--code" id="reg-code" autocomplete="one-time-code" placeholder="NAV-XXXX-XXXX" maxlength="40" required autocapitalize="characters" spellcheck="false" />
              <small>Es personal: te lo da el administrador. Solo sirve para tu nombre y una única vez.</small>
            </div>
            ${passwordField("reg-pass", "Creá tu contraseña", "new-password")}
            <div class="strength" aria-hidden="true"><i></i></div>
            <small class="muted" id="strength-label">Mínimo 8 caracteres, con letras y números.</small>
            <div style="height:12px"></div>
            ${passwordField("reg-pass2", "Repetí la contraseña", "new-password")}
            <button class="btn btn--gold btn--block" type="submit">Crear mi cuenta ✨</button>
          </form>
        </section>

        <div class="access__alt"><button type="button" id="admin-toggle">Soy el administrador (ingresar con correo)</button></div>

        <section class="panel" id="pane-admin" hidden style="margin-top:16px">
          <form id="admin-form" novalidate>
            <h3>🛠️ Acceso del administrador</h3>
            <div class="form-msg"></div>
            <div class="field"><label for="adm-email">Correo</label><input class="input" id="adm-email" type="email" autocomplete="username" required /></div>
            ${passwordField("adm-pass", "Contraseña", "current-password")}
            <button class="btn btn--ghost btn--block" type="submit">Ingresar como administrador</button>
          </form>
        </section>
      </div>`;
  },

  mount(root, { navigate }) {
    const showMsg = (form, text, type = "error") => {
      const box = $(".form-msg", form);
      box.innerHTML = text ? `<div class="${type === "error" ? "form-error" : "form-ok"}">${type === "error" ? "⚠️" : "🎉"} <span>${esc(text)}</span></div>` : "";
      if (text && type === "error") sfx("error");
    };

    const setTab = (which) => {
      for (const t of ["login", "register"]) {
        $(`#tab-${t}`, root).setAttribute("aria-selected", String(t === which));
        $(`#pane-${t}`, root).hidden = t !== which;
      }
    };
    $("#tab-login", root).addEventListener("click", () => setTab("login"));
    $("#tab-register", root).addEventListener("click", () => setTab("register"));
    root.addEventListener("click", (e) => {
      const g = e.target.closest("[data-goto]");
      if (g) { e.preventDefault(); setTab(g.dataset.goto); }
      const t = e.target.closest("[data-toggle]");
      if (t) {
        const input = $("#" + t.dataset.toggle, root);
        input.type = input.type === "password" ? "text" : "password";
        t.textContent = input.type === "password" ? "👁️" : "🙈";
      }
    });
    $("#admin-toggle", root).addEventListener("click", () => {
      const pane = $("#pane-admin", root);
      pane.hidden = !pane.hidden;
      if (!pane.hidden) $("#adm-email", root).focus();
    });

    const showPicked = (select, box) => {
      const p = people.find((x) => x.id === select.value);
      box.hidden = !p;
      if (p) box.innerHTML = `${avatarHtml(p.avatar)}<div><b>¡Hola, ${esc(p.name)}!</b><br><small class="muted">${p.is_registered ? "Ingresá tu contraseña" : "Completá tu registro"}</small></div>`;
    };
    $("#login-who", root).addEventListener("change", (e) => showPicked(e.target, $("#login-picked", root)));
    $("#reg-who", root).addEventListener("change", (e) => showPicked(e.target, $("#reg-picked", root)));

    const pass = $("#reg-pass", root);
    pass.addEventListener("input", () => {
      const s = passwordStrength(pass.value);
      const bar = $(".strength i", root);
      bar.style.setProperty("--w", pass.value ? s.pct + "%" : "0%");
      bar.style.setProperty("--c", s.color);
      $("#strength-label", root).textContent = pass.value ? `Seguridad: ${s.label}` : "Mínimo 8 caracteres, con letras y números.";
    });

    const success = async (btn, message) => {
      await refreshIdentity();
      const r = btn.getBoundingClientRect();
      burstConfetti({ x: r.left + r.width / 2, y: r.top, count: 160 });
      sfx("tada");
      toast(message, "ok");
      navigate("/inicio");
    };

    // ---- Ingresar ----
    $("#login-form", root).addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const btn = $("button[type=submit]", form);
      const who = $("#login-who", root).value;
      const pw = $("#login-pass", root).value;
      showMsg(form, "");
      if (!who) return showMsg(form, "Elegí tu nombre de la lista.");
      if (!pw) return showMsg(form, "Escribí tu contraseña.");
      busy(btn, async () => {
        try {
          await login(who, pw);
          await success(btn, `¡Hola de nuevo, ${people.find((p) => p.id === who)?.name ?? ""}! 🎄`);
        } catch (err) {
          showMsg(form, err.message);
        }
      });
    });

    // ---- Registrarme ----
    $("#register-form", root).addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const btn = $("button[type=submit]", form);
      const who = $("#reg-who", root).value;
      const code = $("#reg-code", root).value.trim();
      const pw = $("#reg-pass", root).value;
      const pw2 = $("#reg-pass2", root).value;
      showMsg(form, "");
      if (!who) return showMsg(form, "Elegí tu nombre de la lista.");
      if (code.length < 6) return showMsg(form, "Escribí el código de invitación que te dio el administrador.");
      if (pw.length < 8 || !/\d/.test(pw) || !/[a-záéíóúñ]/i.test(pw)) return showMsg(form, "La contraseña debe tener al menos 8 caracteres, con letras y números.");
      if (pw !== pw2) return showMsg(form, "Las contraseñas no coinciden.");
      busy(btn, async () => {
        try {
          const res = await register({ participantId: who, code, password: pw });
          showMsg(form, `¡Registro exitoso, ${res.name}! Entrando…`, "ok");
          await login(who, pw);
          await success(btn, `¡Bienvenido/a, ${res.name}! Tu cuenta quedó creada 🎁`);
        } catch (err) {
          showMsg(form, err.message);
          if (err.code === "ALREADY_REGISTERED") setTimeout(() => setTab("login"), 1600);
        }
      });
    });

    // ---- Administrador ----
    $("#admin-form", root).addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const btn = $("button[type=submit]", form);
      const email = $("#adm-email", root).value.trim();
      const pw = $("#adm-pass", root).value;
      showMsg(form, "");
      if (!email || !pw) return showMsg(form, "Completá correo y contraseña.");
      busy(btn, async () => {
        try {
          await loginAdmin(email, pw);
          await refreshIdentity();
          if (!state.isAdmin && !state.me) {
            const { logout } = await import("../lib/api.js");
            await logout();
            return showMsg(form, "Esa cuenta no es de administrador.");
          }
          await success(btn, "Ingresaste como administrador 🛠️");
        } catch (err) {
          showMsg(form, err.message);
        }
      });
    });
  },
};
