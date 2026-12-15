// =====================================================================
// Utilidades de interfaz: escape HTML, toasts, modales, botones, fechas
// =====================================================================
import { sfx } from "../fx/audio.js";

/** Escapa SIEMPRE el contenido escrito por usuarios antes de insertarlo. */
export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function toast(message, type = "info", ms = 4200) {
  const icons = { info: "🔔", ok: "🎁", error: "⚠️" };
  const el = document.createElement("div");
  el.className = `toast toast--${type}`;
  el.innerHTML = `<span class="toast__ico" aria-hidden="true">${icons[type] ?? "🔔"}</span><div>${esc(message)}</div>`;
  $("#toasts").append(el);
  if (type === "ok") sfx("success");
  else if (type === "error") sfx("error");
  setTimeout(() => {
    el.classList.add("is-out");
    setTimeout(() => el.remove(), 380);
  }, ms);
}

/** Marca un botón como "ocupado" mientras corre una promesa. */
export async function busy(button, fn) {
  if (!button) return fn();
  if (button.classList.contains("is-busy")) return;
  button.classList.add("is-busy");
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  try {
    return await fn();
  } finally {
    button.classList.remove("is-busy");
    button.disabled = false;
    button.removeAttribute("aria-busy");
  }
}

/**
 * Modal accesible. `html` es contenido ya escapado.
 * Devuelve una promesa con el valor pasado a close().
 */
export function modal({ html, wide = false, onMount }) {
  return new Promise((resolve) => {
    const root = $("#modal-root");
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.innerHTML = `<div class="modal ${wide ? "modal--wide" : ""}" role="dialog" aria-modal="true">${html}</div>`;
    root.append(backdrop);
    const box = backdrop.firstElementChild;
    const previouslyFocused = document.activeElement;
    let done = false;

    const close = (value) => {
      if (done) return;
      done = true;
      box.classList.add("is-out");
      document.removeEventListener("keydown", onKey);
      setTimeout(() => {
        backdrop.remove();
        previouslyFocused?.focus?.();
      }, 240);
      resolve(value);
    };
    const onKey = (e) => {
      if (e.key === "Escape") close(null);
      if (e.key === "Tab") {
        const f = $$("button, [href], input, select, textarea", box).filter((x) => !x.disabled);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
        else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) close(null); });
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-close]");
      if (b) close(b.dataset.close === "true" ? true : b.dataset.close === "false" ? null : b.dataset.close);
    });
    onMount?.(box, close);
    setTimeout(() => ($("[autofocus]", box) ?? $("input, select, textarea, button", box))?.focus(), 60);
    sfx("whoosh");
  });
}

export function confirmDialog({ title, text, confirmLabel = "Confirmar", danger = false, requireText = "" }) {
  return modal({
    html: `
      <h2>${esc(title)}</h2>
      <p class="muted">${esc(text)}</p>
      ${requireText ? `<div class="field"><label for="confirm-input">Escribí <span class="kbd">${esc(requireText)}</span> para confirmar</label><input id="confirm-input" class="input" autocomplete="off" autofocus /></div>` : ""}
      <div class="btn-row" style="justify-content:flex-end;margin-top:18px">
        <button class="btn btn--ghost btn--sm" data-close="false">Cancelar</button>
        <button class="btn ${danger ? "btn--danger" : "btn--gold"} btn--sm" data-ok ${requireText ? "disabled" : ""}>${esc(confirmLabel)}</button>
      </div>`,
    onMount(box, close) {
      const ok = $("[data-ok]", box);
      const input = $("#confirm-input", box);
      input?.addEventListener("input", () => { ok.disabled = input.value.trim().toUpperCase() !== requireText; });
      ok.addEventListener("click", () => close(requireText ? input.value.trim().toUpperCase() : true));
    },
  });
}

export function fmtDate(value, opts = { day: "numeric", month: "long", year: "numeric" }) {
  if (!value) return "—";
  const d = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + "T12:00:00") : new Date(value);
  return isNaN(d) ? "—" : d.toLocaleDateString("es-AR", opts);
}

export function fmtDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  return isNaN(d) ? "—" : d.toLocaleString("es-AR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function fmtMoney(amount, currency = "ARS") {
  if (amount === null || amount === undefined || amount === "") return "A definir";
  if (Number(amount) === 0) return "¡Sin límite!"; // 0 = presupuesto sin límite (se marca en el panel)
  try {
    return new Intl.NumberFormat("es-AR", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export function passwordStrength(pw) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-záéíóúñ]/.test(pw) && /[A-ZÁÉÍÓÚÑ]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9áéíóúñÁÉÍÓÚÑ]/.test(pw)) s++;
  const levels = [
    ["Muy débil", "#e02b43"], ["Débil", "#ff7a45"], ["Aceptable", "#f6c453"], ["Buena", "#9be15d"], ["Excelente", "#2fae72"], ["Excelente", "#2fae72"],
  ];
  return { score: s, label: levels[s][0], color: levels[s][1], pct: Math.max(8, s * 20) };
}

/** Descarga un CSV (con BOM para Excel). */
export function downloadCsv(filename, rows) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copiado al portapapeles", "ok", 2000);
  } catch {
    toast("No se pudo copiar automáticamente. Seleccioná el texto y copialo.", "error");
  }
}

/** Interruptor accesible tipo switch. */
export function switchHtml(id, checked, label) {
  return `<button type="button" class="switch" role="switch" id="${esc(id)}" aria-checked="${checked ? "true" : "false"}" aria-label="${esc(label)}"></button>`;
}
