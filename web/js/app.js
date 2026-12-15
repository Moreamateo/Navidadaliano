// =====================================================================
// AMIGO INVISIBLE NAVIDAD 2026 FAMILIA ALIANO — arranque de la aplicación
// =====================================================================
import { isConfigured } from "./config.js";
import { supabase } from "./lib/supabase.js";
import { state, refreshIdentity, clearIdentity } from "./lib/store.js";
import { route, startRouter, navigate, onRoute, currentPath } from "./lib/router.js";
import { esc, toast, $, $$ } from "./lib/ui.js";
import { logout } from "./lib/api.js";
import { avatarHtml } from "./art/avatars.js";
import { initCanvas } from "./fx/canvas.js";
import { initInteractions, buildLights } from "./fx/interactions.js";
import { prefs, setPref, onPrefs } from "./fx/prefs.js";
import { unlockAudio, startMusic, sfx } from "./fx/audio.js";

// ---------------- Rutas ----------------
const configured = isConfigured();
const p = (name) => () => import(`./pages/${name}.js`);

route("/", p("welcome"));
if (configured) {
  route("/ingresar", p("access"), "guest");
  route("/inicio", p("home"), "auth");
  route("/familia", p("family"), "auth");
  route("/familia/:id", p("person"), "auth");
  route("/perfil", p("profile"), "auth");
  route("/deseos", p("wishlist"), "auth");
  route("/amigo", p("reveal"), "auth");
  route("/configuracion", p("settings"), "auth");
  route("/admin", p("admin"), "admin");
} else {
  route("/ingresar", p("setup"));
  route("/setup", p("setup"));
}
route("/404", p("notfound"));

// ---------------- Menú ----------------
const NAV = [
  { href: "/inicio", ico: "🏠", label: "Inicio" },
  { href: "/familia", ico: "❤️", label: "Nuestra familia" },
  { href: "/perfil", ico: "🎅", label: "Mi perfil" },
  { href: "/deseos", ico: "📜", label: "Mi lista de deseos" },
  { href: "/amigo", ico: "🎁", label: "Mi amigo invisible" },
  { href: "/configuracion", ico: "⚙️", label: "Configuración" },
];

function renderChrome() {
  const logged = !!state.session;
  const topbar = $("#topbar");
  topbar.hidden = !logged;
  document.body.classList.toggle("has-topbar", logged);
  if (!logged) { closeDrawer(true); return; }

  const items = [...NAV];
  if (state.isAdmin) items.push({ href: "/admin", ico: "🛠️", label: "Administración", admin: true });

  const path = currentPath();
  const isActive = (href) => path === href || (href !== "/" && path.startsWith(href + "/"));

  $("#nav").innerHTML = items.map((it) =>
    `<a href="#${it.href}" class="${isActive(it.href) ? "is-active" : ""} ${it.admin ? "nav__admin" : ""}"><span class="nav__ico" aria-hidden="true">${it.ico}</span>${esc(it.label)}</a>`,
  ).join("") + `<button type="button" data-logout><span class="nav__ico" aria-hidden="true">🚪</span>Salir</button>`;

  const name = state.me?.name ?? "Administrador";
  $("#drawer").innerHTML = `
    <div class="drawer__head">
      ${avatarHtml(state.me?.avatar ?? "star")}
      <div><b>${esc(name)}</b><small>${state.isAdmin ? "Administrador ✦" : "Familia Aliano"}</small></div>
    </div>
    ${items.map((it, i) => `<a href="#${it.href}" style="--i:${i}" class="${isActive(it.href) ? "is-active" : ""}"><span class="nav__ico" aria-hidden="true">${it.ico}</span>${esc(it.label)}</a>`).join("")}
    <button type="button" class="drawer__item" data-logout style="--i:${items.length}"><span class="nav__ico" aria-hidden="true">🚪</span>Cerrar sesión</button>`;
}

function openDrawer() {
  const d = $("#drawer");
  d.hidden = false;
  d.classList.remove("is-closing");
  $("#drawer-backdrop").hidden = false;
  $("#burger").setAttribute("aria-expanded", "true");
  renderChrome();
  sfx("whoosh");
  setTimeout(() => $("a", d)?.focus(), 200);
}

function closeDrawer(instant = false) {
  const d = $("#drawer");
  if (d.hidden) return;
  $("#burger").setAttribute("aria-expanded", "false");
  $("#drawer-backdrop").hidden = true;
  if (instant || !prefs.effects) { d.hidden = true; return; }
  d.classList.add("is-closing");
  setTimeout(() => { d.hidden = true; d.classList.remove("is-closing"); }, 280);
}

async function doLogout() {
  closeDrawer(true);
  await logout();
  clearIdentity();
  renderChrome();
  toast("¡Hasta pronto! Cerraste sesión.", "ok");
  navigate("/");
}

// ---------------- Dock de efectos ----------------
function syncDock() {
  $$(".fx-dock__btn").forEach((b) => b.setAttribute("aria-pressed", String(!!prefs[b.dataset.fx])));
  document.body.classList.toggle("fx-off", !prefs.effects);
}

// ---------------- Arranque ----------------
async function boot() {
  initCanvas();
  initInteractions();
  buildLights();
  syncDock();
  onPrefs(syncDock);
  let lt;
  window.addEventListener("resize", () => { clearTimeout(lt); lt = setTimeout(buildLights, 200); });

  // Audio: los navegadores lo habilitan recién después de un gesto
  document.addEventListener("pointerdown", () => {
    unlockAudio();
    if (prefs.music) startMusic();
  }, { once: true });

  document.addEventListener("click", (e) => {
    const fxBtn = e.target.closest(".fx-dock__btn");
    if (fxBtn) {
      unlockAudio();
      const key = fxBtn.dataset.fx;
      setPref(key, !prefs[key]);
      if (key === "sfx" && prefs.sfx) sfx("sparkle");
      toast(`${{ music: "Música", sfx: "Sonidos", effects: "Efectos visuales" }[key]} ${prefs[key] ? "activados" : "desactivados"}`, "info", 1800);
      return;
    }
    if (e.target.closest("[data-logout]")) { e.preventDefault(); doLogout(); return; }
    if (e.target.closest("[data-reload]")) { location.reload(); return; }
    if (e.target.closest("#drawer a")) closeDrawer();
  });
  $("#burger").addEventListener("click", () => ($("#drawer").hidden ? openDrawer() : closeDrawer()));
  $("#drawer-backdrop").addEventListener("click", () => closeDrawer());
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });

  onRoute(() => { renderChrome(); });

  if (configured) {
    try {
      await refreshIdentity();
    } catch (err) {
      console.error(err);
      toast(err.message || "No se pudo verificar tu sesión", "error");
    }
    // Cuenta suelta (sin participante ni admin): no tiene acceso
    if (state.session && !state.me && !state.isAdmin) {
      await logout();
      clearIdentity();
      toast("Tu cuenta no está vinculada a ningún integrante. Pedile ayuda al administrador.", "error", 7000);
    }
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        clearIdentity();
        renderChrome();
        if (!["/", "/ingresar"].includes(currentPath())) navigate("/");
      } else if (session) {
        state.session = session;
        state.user = session.user;
      }
    });
  }

  renderChrome();
  document.body.classList.remove("is-loading");
  await startRouter();
}

boot().catch((err) => {
  console.error(err);
  $("#view").innerHTML = `<div class="container container--narrow"><div class="panel center"><h2>No se pudo iniciar la aplicación</h2><p class="muted">${esc(err.message)}</p><button class="btn btn--gold" data-reload>Reintentar</button></div></div>`;
  document.body.classList.remove("is-loading");
});
