// =====================================================================
// Router por hash (compatible con GitHub Pages) con protección de rutas
// y transiciones animadas entre páginas.
// =====================================================================
import { state } from "./store.js";
import { esc } from "./ui.js";
import { revealOnScroll } from "../fx/interactions.js";
import { sfx } from "../fx/audio.js";
import { prefs } from "../fx/prefs.js";
import { CONFIG } from "../config.js";

const routes = [];
let current = { cleanup: null, path: null };
let navToken = 0;
const listeners = new Set();

/** access: "public" | "guest" (solo sin sesión) | "auth" | "admin" */
export function route(pattern, loader, access = "public") {
  const keys = [];
  const re = new RegExp("^" + pattern.replace(/:[a-z]+/gi, (m) => { keys.push(m.slice(1)); return "([^/]+)"; }) + "/?$");
  routes.push({ pattern, re, keys, loader, access });
}

export function onRoute(fn) { listeners.add(fn); }

export function navigate(path, { replace = false } = {}) {
  const target = "#" + path;
  if (location.hash === target) return render();
  if (replace) { history.replaceState(null, "", target); render(); }
  else location.hash = target;
}

export const currentPath = () => decodeURI(location.hash.replace(/^#/, "") || "/");

function match(path) {
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) return { r, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
  }
  return null;
}

async function render() {
  const token = ++navToken;
  const path = currentPath();
  const found = match(path) ?? match("/404");

  // Protección de rutas (la seguridad real está en RLS y Edge Functions)
  const logged = !!state.session;
  if (found.r.access === "auth" && !logged) return navigate("/ingresar", { replace: true });
  if (found.r.access === "admin" && !logged) return navigate("/ingresar", { replace: true });
  if (found.r.access === "admin" && !state.isAdmin) return navigate("/inicio", { replace: true });
  if (found.r.access === "guest" && logged) return navigate("/inicio", { replace: true });

  const view = document.getElementById("view");
  const old = view.querySelector(".page");
  if (old) old.classList.add("is-leaving");
  current.cleanup?.();
  current.cleanup = null;

  const wait = old && prefs.effects ? new Promise((r) => setTimeout(r, 300)) : Promise.resolve();
  let page, html;
  try {
    const mod = await found.r.loader();
    page = mod.default;
    const ctx = { params: found.params, state, navigate };
    [html] = await Promise.all([page.render(ctx), wait]);
  } catch (err) {
    console.error(err);
    await wait;
    html = `<div class="container container--narrow"><div class="panel center">
      <div class="empty__ico">🧦</div><h2>Algo salió mal</h2>
      <p class="muted">${esc(err?.message || "No se pudo cargar esta sección.")}</p>
      <button class="btn btn--gold" data-reload>Reintentar</button></div></div>`;
    page = null;
  }
  if (token !== navToken) return; // llegó otra navegación mientras tanto

  view.innerHTML = `<section class="page page--${esc(found.r.pattern.split("/")[1] || "home")}">${html}</section>`;
  document.title = page?.title ? `${page.title} · ${CONFIG.APP_NAME}` : CONFIG.APP_NAME;
  document.body.classList.toggle("no-topbar", !logged);
  window.scrollTo({ top: 0, behavior: "instant" });
  view.focus({ preventScroll: true });

  if (page?.mount) {
    try {
      current.cleanup = (await page.mount(view.firstElementChild, { params: found.params, state, navigate })) || null;
    } catch (err) {
      console.error(err);
    }
  }
  revealOnScroll(view);
  current.path = path;
  listeners.forEach((fn) => fn(path));
  if (old) sfx("whoosh");
}

export function startRouter() {
  window.addEventListener("hashchange", render);
  return render();
}

export const rerender = () => render();
