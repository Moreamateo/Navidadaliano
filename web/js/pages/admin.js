// =====================================================================
// Panel de administración — cada acción se valida en el servidor
// (Edge Function "admin" comprueba que el usuario esté en admin_users).
// =====================================================================
import { admin } from "../lib/api.js";
import { esc, busy, toast, modal, confirmDialog, fmtDateTime, fmtMoney, downloadCsv, copyText, $, $$ } from "../lib/ui.js";
import { avatarHtml, AVATARS, AVATAR_KEYS } from "../art/avatars.js";
import { burstConfetti, rainConfetti } from "../fx/canvas.js";
import { sfx, drumroll } from "../fx/audio.js";

const TABS = [
  ["summary", "📊 Resumen"],
  ["people", "👨‍👩‍👧‍👦 Participantes"],
  ["codes", "🔑 Códigos"],
  ["rules", "🚧 Restricciones"],
  ["draw", "🎰 Sorteo"],
  ["results", "📋 Resultados"],
];

const ACTION_LABELS = {
  participant_registered: "Se registró un participante",
  register_failed_code: "Intento de registro con código inválido",
  participant_added: "Participante agregado",
  participant_updated: "Participante editado",
  participant_deleted: "Participante eliminado",
  participant_access_reset: "Acceso restablecido",
  codes_generated: "Códigos generados",
  restriction_added: "Restricción agregada",
  restriction_updated: "Restricción editada",
  restriction_deleted: "Restricción eliminada",
  settings_updated: "Configuración actualizada",
  draw_performed: "🎉 Sorteo realizado",
  draw_reset: "Sorteo reiniciado",
  results_viewed: "Resultados consultados",
};

let data = null;
let tab = "summary";
let root = null;

const yes = (v) => (v ? "✅" : "—");
const nameOf = (id) => data.participants.find((p) => p.id === id)?.name ?? "¿?";
const isOpen = () => data.settings?.status !== "completed";

// ---------------------------------------------------------------------
// Vistas de cada pestaña
// ---------------------------------------------------------------------
function summaryView() {
  const ps = data.participants;
  const reg = ps.filter((p) => p.registered).length;
  const complete = ps.filter((p) => p.profile_complete).length;
  const revealed = ps.filter((p) => p.revealed).length;
  const assigned = ps.filter((p) => p.has_assignment).length;
  return `
    <div class="admin-stats">
      <div class="stat"><b>${ps.length}</b><span>Participantes</span></div>
      <div class="stat"><b>${reg}</b><span>Registrados</span></div>
      <div class="stat"><b>${ps.length - reg}</b><span>Sin registrarse</span></div>
      <div class="stat"><b>${complete}</b><span>Perfil completo*</span></div>
      <div class="stat"><b>${assigned}/${ps.length}</b><span>Con destinatario</span></div>
      <div class="stat"><b>${revealed}</b><span>Descubrieron</span></div>
    </div>
    <div class="admin-toolbar">
      <input class="input" id="filter" placeholder="🔎 Buscar participante…" />
      <div class="btn-row">
        <button class="btn btn--ghost btn--sm" data-action="export">⬇️ Exportar participantes (CSV)</button>
        <button class="btn btn--ghost btn--sm" data-action="reload">🔄 Actualizar</button>
      </div>
    </div>
    <div class="table-wrap">
      <table class="table" id="summary-table">
        <thead><tr><th>Participante</th><th>Registro</th><th>Código</th><th>Lista de deseos</th><th>Sorteo</th><th>Descubrió</th></tr></thead>
        <tbody>
          ${ps.map((p) => `
            <tr data-name="${esc(p.name.toLowerCase())}">
              <td><div class="person-cell">${avatarHtml(p.avatar, { cls: "avatar--sm" })}${esc(p.name)}</div></td>
              <td>${p.registered ? `<span class="badge badge--ok">Registrado</span><br><small class="muted">${esc(fmtDateTime(p.registered_at))}</small>` : `<span class="badge badge--wait">Pendiente</span>`}</td>
              <td>${p.registered ? `<span class="muted">Usado</span>` : p.has_code ? `<span class="badge badge--ok">Generado</span><br><small class="muted">${esc(fmtDateTime(p.code_created_at))}</small>` : `<span class="badge badge--red">Sin código</span>`}</td>
              <td>${p.wishlist_filled}/${p.wishlist_total} ${p.profile_complete ? "✅" : ""}</td>
              <td>${yes(p.has_assignment)}</td>
              <td>${p.revealed ? `✅ <small class="muted">${esc(fmtDateTime(p.revealed_at))}</small>` : "—"}</td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>
    <p class="muted" style="font-size:.8rem;margin-top:8px">* Perfil completo = al menos 4 de los 8 campos de la lista de deseos.</p>
    <section class="panel" style="margin-top:18px">
      <h2>🕰️ Actividad reciente</h2>
      ${data.audit.length ? `<ul class="audit-list">${data.audit.map((a) => `<li><span>${esc(ACTION_LABELS[a.action] ?? a.action)}${a.details?.name ? ` · ${esc(a.details.name)}` : ""}${a.details?.count ? ` · ${esc(a.details.count)}` : ""}</span><time>${esc(fmtDateTime(a.created_at))}</time></li>`).join("")}</ul>` : `<p class="muted">Sin actividad todavía.</p>`}
    </section>`;
}

function peopleView() {
  return `
    ${isOpen() ? `
    <form class="panel inline-form" id="add-form" style="margin-bottom:16px">
      <div class="field"><label for="new-name">Agregar participante</label><input class="input" id="new-name" maxlength="40" placeholder="Nombre" required /></div>
      <button class="btn btn--gold" type="submit">➕ Agregar</button>
    </form>` : `<div class="callout" style="margin-bottom:16px"><span>🔒</span><div>El sorteo ya se realizó: no se pueden agregar ni eliminar participantes (sí corregir nombres). Para hacerlo, primero reiniciá el sorteo.</div></div>`}
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>#</th><th>Participante</th><th>Estado</th><th style="text-align:right">Acciones</th></tr></thead>
        <tbody>
          ${data.participants.map((p, i) => `
            <tr>
              <td>${i + 1}</td>
              <td><div class="person-cell">${avatarHtml(p.avatar, { cls: "avatar--sm" })}${esc(p.name)}</div></td>
              <td>${p.registered ? `<span class="badge badge--ok">Registrado</span>` : `<span class="badge badge--wait">Pendiente</span>`}</td>
              <td><div class="row-actions">
                <button class="btn btn--ghost btn--sm" data-action="edit" data-id="${esc(p.id)}">✏️ Editar</button>
                ${p.registered ? `<button class="btn btn--ghost btn--sm" data-action="reset-access" data-id="${esc(p.id)}">♻️ Restablecer acceso</button>` : ""}
                ${isOpen() ? `<button class="btn btn--danger btn--sm" data-action="delete" data-id="${esc(p.id)}">🗑️</button>` : ""}
              </div></td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

function codesView() {
  const pending = data.participants.filter((p) => !p.registered);
  return `
    <section class="panel">
      <h2>🔑 Códigos de invitación</h2>
      <p class="muted">Cada código es personal, sirve una sola vez y solo para esa persona. Por seguridad se guarda cifrado:
      <b>solo se muestra en el momento de generarlo</b>. Si alguien lo pierde, generá uno nuevo (el anterior deja de funcionar).</p>
      ${pending.length ? `<button class="btn btn--gold" data-action="codes-all">✨ Generar códigos para los ${pending.length} pendientes</button>` : `<div class="callout callout--green"><span>🎉</span><div>¡Todos están registrados!</div></div>`}
    </section>
    ${pending.length ? `
    <div class="table-wrap" style="margin-top:16px">
      <table class="table">
        <thead><tr><th>Participante</th><th>Código actual</th><th style="text-align:right">Acción</th></tr></thead>
        <tbody>${pending.map((p) => `
          <tr><td><div class="person-cell">${avatarHtml(p.avatar, { cls: "avatar--sm" })}${esc(p.name)}</div></td>
          <td>${p.has_code ? `Generado ${esc(fmtDateTime(p.code_created_at))}` : `<span class="badge badge--red">Sin código</span>`}</td>
          <td><div class="row-actions"><button class="btn btn--ghost btn--sm" data-action="code-one" data-id="${esc(p.id)}">${p.has_code ? "🔁 Regenerar" : "🔑 Generar"}</button></div></td></tr>`).join("")}
        </tbody>
      </table>
    </div>` : ""}`;
}

function rulesView() {
  const opts = (sel) => data.participants.map((p) => `<option value="${esc(p.id)}" ${p.id === sel ? "selected" : ""}>${esc(p.name)}</option>`).join("");
  const f = data.feasibility;
  return `
    ${feasibilityHtml(f)}
    ${isOpen() ? `
    <form class="panel" id="rule-form" style="margin:16px 0">
      <h2>🚧 Nueva restricción</h2>
      <div class="inline-form">
        <div class="field"><label for="r-giver">Quien regala</label><select class="select" id="r-giver" required><option value="">Elegí…</option>${opts()}</select></div>
        <div class="field"><label for="r-receiver">NO puede regalarle a</label><select class="select" id="r-receiver" required><option value="">Elegí…</option>${opts()}</select></div>
      </div>
      <div class="inline-form" style="margin-top:12px">
        <div class="field"><label for="r-note">Nota (opcional)</label><input class="input" id="r-note" maxlength="200" placeholder="Ej: son pareja" /></div>
        <label class="check" style="flex:0 0 auto"><input type="checkbox" id="r-recip" checked /> Recíproca (tampoco al revés)</label>
        <button class="btn btn--gold" type="submit">➕ Agregar</button>
      </div>
    </form>` : `<div class="callout" style="margin:16px 0"><span>🔒</span><div>El sorteo ya se realizó: las restricciones están bloqueadas.</div></div>`}
    <section class="panel">
      <h2>Restricciones configuradas (${data.restrictions.length})</h2>
      ${data.restrictions.length ? data.restrictions.map((r) => `
        <div class="restriction-item">
          <b>${esc(nameOf(r.giver_id))}</b><span class="arrow">${r.reciprocal ? "⇎" : "↛"}</span><b>${esc(nameOf(r.receiver_id))}</b>
          <span class="badge ${r.reciprocal ? "badge--wait" : "badge--off"}">${r.reciprocal ? "Recíproca" : "Solo en ese sentido"}</span>
          <span class="note">${esc(r.note)}</span>
          ${isOpen() ? `<div class="row-actions"><button class="btn btn--ghost btn--sm" data-action="rule-edit" data-id="${esc(r.id)}">✏️</button><button class="btn btn--danger btn--sm" data-action="rule-delete" data-id="${esc(r.id)}">🗑️</button></div>` : ""}
        </div>`).join("") : `<p class="muted">No hay restricciones. Cualquiera puede tocarle a cualquiera (excepto a sí mismo).</p>`}
    </section>`;
}

function feasibilityHtml(f) {
  if (!f) return "";
  return f.feasible
    ? `<div class="callout callout--green"><span>✅</span><div><b>Sorteo posible.</b> ${esc(f.message)}</div></div>`
    : `<div class="callout callout--red"><span>⛔</span><div><b>No se puede sortear.</b> ${esc(f.message)} ${f.blocked?.length ? `<br>Revisá: <b>${esc(f.blocked.join(", "))}</b>` : ""}</div></div>`;
}

function drawView() {
  const s = data.settings || {};
  const done = s.status === "completed";
  const reg = data.participants.filter((p) => p.registered).length;
  return `
    <div class="grid grid--2">
      <section class="panel">
        <h2>💰 Presupuesto y fecha</h2>
        <form id="settings-form">
          <div class="inline-form">
            <div class="field"><label for="s-amount">Presupuesto por regalo</label><input class="input" id="s-amount" type="number" min="0" step="100" inputmode="decimal" value="${esc(Number(s.budget_amount) === 0 ? "" : s.budget_amount ?? "")}" placeholder="Ej: 20000"${Number(s.budget_amount) === 0 && s.budget_amount !== null ? " disabled" : ""} /></div>
            <div class="field" style="flex:0 1 110px"><label for="s-cur">Moneda</label><input class="input" id="s-cur" maxlength="3" value="${esc(s.budget_currency || "ARS")}" /></div>
          </div>
          <label class="check" style="display:flex;gap:10px;align-items:center;margin-top:10px;cursor:pointer"><input type="checkbox" id="s-unlimited"${s.budget_amount !== null && s.budget_amount !== undefined && Number(s.budget_amount) === 0 ? " checked" : ""} /> <span>♾️ Presupuesto <b>sin límite</b></span></label>
          <div class="field" style="margin-top:12px"><label for="s-date">Día del intercambio</label><input class="input" id="s-date" type="date" value="${esc(s.exchange_date || "")}" /></div>
          <div class="field"><label for="s-msg">Mensaje para la familia (opcional)</label><textarea class="textarea" id="s-msg" maxlength="500">${esc(s.message || "")}</textarea></div>
          <button class="btn btn--gold" type="submit">Guardar</button>
        </form>
      </section>
      <section class="panel draw-box">
        <div class="draw-machine" id="machine" aria-hidden="true">${done ? "🎁" : "🎰"}</div>
        <h2 style="justify-content:center">${done ? "¡Sorteo realizado!" : "Sorteo del amigo invisible"}</h2>
        ${done
          ? `<p class="muted">Realizado el ${esc(fmtDateTime(s.drawn_at))}. Cada participante ya puede descubrir a quién le regala.</p>
             <div class="btn-row btn-row--center"><button class="btn btn--ghost" data-tab="results">📋 Ver verificación</button></div>
             <div class="divider">ZONA PELIGROSA</div>
             <p class="muted" style="font-size:.88rem">Reiniciar borra TODAS las asignaciones. Quienes ya descubrieron a su amigo invisible tendrán uno nuevo.</p>
             <button class="btn btn--danger btn--sm" data-action="draw-reset">♻️ Reiniciar sorteo</button>`
          : `<p class="muted">Se generará UNA asignación global sin repeticiones: nadie se regala a sí mismo, todos dan y reciben exactamente un regalo y se respetan las ${data.restrictions.length} restricciones.</p>
             ${feasibilityHtml(data.feasibility)}
             ${reg < data.participants.length ? `<div class="callout" style="margin-top:10px"><span>ℹ️</span><div>${data.participants.length - reg} participantes todavía no se registraron. Igual entran en el sorteo y verán su resultado al registrarse.</div></div>` : ""}
             <div class="btn-row btn-row--center" style="margin-top:18px">
               <button class="btn btn--ghost btn--sm" data-action="draw-check">🔍 Comprobar</button>
               <button class="btn btn--gold btn--xl ${data.feasibility?.feasible ? "btn--pulse" : ""}" data-action="draw-run" ${data.feasibility?.feasible ? "" : "disabled"}>REALIZAR SORTEO</button>
             </div>`}
      </section>
    </div>`;
}

function resultsView() {
  if (isOpen()) return `<div class="panel center"><div class="empty__ico">🎰</div><h2>Todavía no hay resultados</h2><p class="muted">Primero realizá el sorteo.</p></div>`;
  return `
    <section class="panel center" id="results-gate">
      <div class="empty__ico">🙈</div>
      <h2>Resultados completos</h2>
      <p class="muted">Si también participás del amigo invisible, mirar esto te arruina la sorpresa. ¿Seguro?</p>
      <button class="btn btn--gold" data-action="results-show">Mostrar resultados y verificación</button>
    </section>
    <div id="results-body"></div>`;
}

const VIEWS = { summary: summaryView, people: peopleView, codes: codesView, rules: rulesView, draw: drawView, results: resultsView };

// ---------------------------------------------------------------------
function paint() {
  $("#admin-tabs", root).innerHTML = TABS.map(([k, l]) => `<button class="tab" role="tab" aria-selected="${k === tab}" data-tab="${k}">${l}</button>`).join("");
  $("#admin-body", root).innerHTML = `<div class="admin-section">${VIEWS[tab]()}</div>`;
  $("#admin-status", root).innerHTML = isOpen()
    ? `<span class="badge badge--wait"><span class="dot"></span>Sorteo abierto</span>`
    : `<span class="badge badge--ok"><span class="dot"></span>Sorteo realizado</span>`;
}

async function reload() {
  data = await admin("overview");
  paint();
  const cur = root?.querySelector("#budget-now");
  if (cur) cur.textContent = fmtMoney(data.settings?.budget_amount, data.settings?.budget_currency || "ARS");
}

function showCodes(codes) {
  const url = location.href.split("#")[0];
  const msg = (c) => `¡Hola ${c.name}! 🎄 Te invito al AMIGO INVISIBLE NAVIDAD 2026 FAMILIA ALIANO.\nEntrá a ${url}\nTocá "Registrarme", elegí tu nombre y usá tu código personal: ${c.code}\n(Es solo para vos, no lo compartas 🤫)`;
  return modal({
    wide: true,
    html: `
      <h2>🔑 Códigos generados</h2>
      <div class="callout callout--red"><span>⚠️</span><div><b>Guardalos ahora:</b> por seguridad no se vuelven a mostrar. Mandale a cada uno SOLO el suyo, por privado.</div></div>
      <div class="codes-list">
        ${codes.map((c, i) => `
          <div class="code-row">
            <b>${esc(c.name)}</b><span class="kbd">${esc(c.code)}</span>
            <div class="row-actions">
              <button class="btn btn--ghost btn--sm" data-copy="${i}">📋 Copiar mensaje</button>
              <a class="btn btn--ghost btn--sm" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(msg(c))}">💬 WhatsApp</a>
            </div>
          </div>`).join("")}
      </div>
      <div class="btn-row" style="justify-content:flex-end">
        <button class="btn btn--ghost btn--sm" data-csv>⬇️ Descargar CSV</button>
        <button class="btn btn--gold btn--sm" data-close="true">Listo, ya los guardé</button>
      </div>`,
    onMount(box) {
      box.addEventListener("click", (e) => {
        const c = e.target.closest("[data-copy]");
        if (c) copyText(msg(codes[Number(c.dataset.copy)]));
        if (e.target.closest("[data-csv]")) {
          downloadCsv(`codigos-amigo-invisible-${new Date().toISOString().slice(0, 10)}.csv`, [["Participante", "Código"], ...codes.map((x) => [x.name, x.code])]);
        }
      });
    },
  });
}

async function editParticipant(id) {
  const p = data.participants.find((x) => x.id === id);
  let avatar = p.avatar;
  const res = await modal({
    html: `
      <h2>✏️ Editar participante</h2>
      <div class="field"><label for="e-name">Nombre</label><input class="input" id="e-name" maxlength="40" value="${esc(p.name)}" autofocus /></div>
      <div class="field"><span class="label">Personaje</span>
        <div class="avatar-picker" role="radiogroup">${AVATAR_KEYS.map((k) => `<button type="button" class="avatar-opt" role="radio" aria-checked="${k === p.avatar}" data-avatar="${k}">${avatarHtml(k)}<span>${esc(AVATARS[k].label)}</span></button>`).join("")}</div>
      </div>
      <div class="btn-row" style="justify-content:flex-end"><button class="btn btn--ghost btn--sm" data-close="false">Cancelar</button><button class="btn btn--gold btn--sm" data-save>Guardar</button></div>`,
    onMount(box, close) {
      box.addEventListener("click", (e) => {
        const o = e.target.closest("[data-avatar]");
        if (o) { avatar = o.dataset.avatar; $$("[data-avatar]", box).forEach((x) => x.setAttribute("aria-checked", String(x === o))); }
        if (e.target.closest("[data-save]")) close({ name: $("#e-name", box).value.trim(), avatar });
      });
    },
  });
  if (!res) return;
  try {
    await admin("participant_update", { id, name: res.name, avatar: res.avatar });
    toast("Participante actualizado", "ok");
    await reload();
  } catch (err) { toast(err.message, "error"); }
}

async function editRule(id) {
  const r = data.restrictions.find((x) => x.id === id);
  const res = await modal({
    html: `
      <h2>✏️ Editar restricción</h2>
      <p><b>${esc(nameOf(r.giver_id))}</b> no puede regalarle a <b>${esc(nameOf(r.receiver_id))}</b></p>
      <label class="check" style="margin-bottom:14px"><input type="checkbox" id="e-recip" ${r.reciprocal ? "checked" : ""}/> Recíproca (tampoco al revés)</label>
      <div class="field"><label for="e-note">Nota</label><input class="input" id="e-note" maxlength="200" value="${esc(r.note)}" /></div>
      <div class="btn-row" style="justify-content:flex-end"><button class="btn btn--ghost btn--sm" data-close="false">Cancelar</button><button class="btn btn--gold btn--sm" data-save>Guardar</button></div>`,
    onMount(box, close) {
      $("[data-save]", box).addEventListener("click", () => close({ reciprocal: $("#e-recip", box).checked, note: $("#e-note", box).value }));
    },
  });
  if (!res) return;
  try {
    await admin("restriction_update", { id, ...res });
    toast("Restricción actualizada", "ok");
    await reload();
  } catch (err) { toast(err.message, "error"); }
}

async function runDraw(btn) {
  const ok = await confirmDialog({
    title: "¿Realizar el sorteo ahora?",
    text: `Se sortearán los ${data.participants.length} participantes. Una vez hecho, los resultados quedan guardados de forma permanente y cada uno podrá descubrir su amigo invisible.`,
    confirmLabel: "Sí, sortear",
    requireText: "SORTEAR",
  });
  if (!ok) return;
  const machine = $("#machine", root);
  machine.classList.add("is-spinning");
  const stopRoll = drumroll(2.5);
  await busy(btn, async () => {
    try {
      const [res] = await Promise.all([admin("draw_run", { confirm: true }), new Promise((r) => setTimeout(r, 2500))]);
      machine.classList.remove("is-spinning");
      sfx("tada");
      const rect = machine.getBoundingClientRect();
      burstConfetti({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, count: 200 });
      rainConfetti(3);
      toast(`¡Sorteo realizado! ${res.participants} participantes con su amigo invisible asignado. 🎉`, "ok", 6000);
      await reload();
    } catch (err) {
      stopRoll();
      machine.classList.remove("is-spinning");
      toast(err.message, "error", 7000);
      await reload();
    }
  });
}

async function showResults(btn) {
  await busy(btn, async () => {
    try {
      const r = await admin("results");
      const v = r.verification;
      $("#results-gate", root).hidden = true;
      $("#results-body", root).innerHTML = `
        <div class="callout ${v.valid ? "callout--green" : "callout--red"}" style="margin-bottom:16px">
          <span>${v.valid ? "✅" : "⛔"}</span>
          <div>${v.valid
            ? `<b>Verificación correcta:</b> ${v.total_participants} participantes, ${v.total_pairs} asignaciones. Todos tienen exactamente un destinatario, nadie recibe dos regalos, nadie se regala a sí mismo y se respetan todas las restricciones.`
            : `<b>Problemas detectados:</b><br>${v.errors.map(esc).join("<br>")}`}</div>
        </div>
        <div class="admin-toolbar"><span class="muted">${r.pairs.filter((p) => p.revealed_at).length} de ${r.pairs.length} ya descubrieron su asignación.</span>
          <button class="btn btn--ghost btn--sm" id="csv-results">⬇️ Exportar resultados (CSV)</button></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Regala</th><th></th><th>Recibe</th><th>¿Lo descubrió?</th></tr></thead>
          <tbody>${r.pairs.map((p) => `<tr><td><b>${esc(p.giver)}</b></td><td>🎁 →</td><td>${esc(p.receiver)}</td><td>${p.revealed_at ? `✅ ${esc(fmtDateTime(p.revealed_at))}` : "—"}</td></tr>`).join("")}</tbody>
        </table></div>`;
      $("#csv-results", root).addEventListener("click", () =>
        downloadCsv("resultados-amigo-invisible-2026.csv", [["Regala", "Recibe", "Descubrió"], ...r.pairs.map((p) => [p.giver, p.receiver, p.revealed_at ? fmtDateTime(p.revealed_at) : "No"])]));
    } catch (err) { toast(err.message, "error"); }
  });
}

// ---------------------------------------------------------------------
export default {
  title: "Administración",
  async render() {
    data = await admin("overview");
    return `
      <div class="container">
        <div class="admin-head">
          <h1 class="gold-text"><span class="gear">⚙️</span> Panel de administración</h1>
          <div id="admin-status"></div>
        </div>
        <p class="muted" style="margin-top:-6px">Presupuesto actual: <b id="budget-now">${esc(fmtMoney(data.settings?.budget_amount, data.settings?.budget_currency || "ARS"))}</b></p>
        <div class="tabs" role="tablist" id="admin-tabs"></div>
        <div id="admin-body"></div>
      </div>`;
  },
  mount(el) {
    root = el;
    paint();

    root.addEventListener("change", (e) => {
      if (e.target.id === "s-unlimited") {
        const amount = $("#s-amount", root);
        amount.disabled = e.target.checked;
        if (e.target.checked) amount.value = "";
      }
    });

    root.addEventListener("input", (e) => {
      if (e.target.id === "filter") {
        const q = e.target.value.trim().toLowerCase();
        $$("#summary-table tbody tr", root).forEach((tr) => (tr.hidden = q && !tr.dataset.name.includes(q)));
      }
    });

    root.addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      const btn = $("button[type=submit]", form);
      await busy(btn, async () => {
        try {
          if (form.id === "add-form") {
            const name = $("#new-name", form).value.trim();
            if (!name) return toast("Escribí un nombre", "error");
            await admin("participant_add", { name });
            toast(`${name} fue agregado/a`, "ok");
          } else if (form.id === "rule-form") {
            const giver_id = $("#r-giver", form).value, receiver_id = $("#r-receiver", form).value;
            if (!giver_id || !receiver_id) return toast("Elegí las dos personas", "error");
            if (giver_id === receiver_id) return toast("Elegí dos personas distintas", "error");
            const res = await admin("restriction_add", { giver_id, receiver_id, reciprocal: $("#r-recip", form).checked, note: $("#r-note", form).value });
            toast(res.feasibility?.feasible ? "Restricción agregada" : "Restricción agregada, pero ahora el sorteo NO es posible", res.feasibility?.feasible ? "ok" : "error");
          } else if (form.id === "settings-form") {
            await admin("settings_update", {
              budget_amount: $("#s-unlimited", form).checked ? 0 : $("#s-amount", form).value,
              budget_currency: $("#s-cur", form).value.trim().toUpperCase() || "ARS",
              exchange_date: $("#s-date", form).value,
              message: $("#s-msg", form).value,
            });
            toast("Configuración guardada", "ok");
          }
          await reload();
        } catch (err) { toast(err.message, "error"); }
      });
    });

    root.addEventListener("click", async (e) => {
      const t = e.target.closest("[data-tab]");
      if (t) { tab = t.dataset.tab; paint(); sfx("tap"); return; }
      const a = e.target.closest("[data-action]");
      if (!a) return;
      const id = a.dataset.id;
      const p = id ? data.participants.find((x) => x.id === id) : null;
      try {
        switch (a.dataset.action) {
          case "reload": await busy(a, reload); break;
          case "export":
            downloadCsv(`participantes-amigo-invisible-2026.csv`, [
              ["Participante", "Registrado", "Fecha de registro", "Código generado", "Deseos completados", "Perfil completo", "Tiene destinatario", "Descubrió"],
              ...data.participants.map((x) => [x.name, x.registered ? "Sí" : "No", x.registered_at ? fmtDateTime(x.registered_at) : "", x.has_code ? "Sí" : "No", `${x.wishlist_filled}/${x.wishlist_total}`, x.profile_complete ? "Sí" : "No", x.has_assignment ? "Sí" : "No", x.revealed ? "Sí" : "No"]),
            ]);
            break;
          case "edit": await editParticipant(id); break;
          case "delete":
            if (await confirmDialog({ title: `¿Eliminar a ${p.name}?`, text: "Se borran su perfil, su lista de deseos, sus restricciones y su cuenta. No se puede deshacer.", confirmLabel: "Eliminar", danger: true })) {
              await busy(a, () => admin("participant_delete", { id, confirm: true }));
              toast(`${p.name} fue eliminado/a`, "ok");
              await reload();
            }
            break;
          case "reset-access":
            if (await confirmDialog({ title: `¿Restablecer el acceso de ${p.name}?`, text: "Se borra su cuenta (no su perfil ni sus deseos) para que pueda registrarse de nuevo con un código nuevo. Útil si olvidó su contraseña.", confirmLabel: "Restablecer", danger: true })) {
              await busy(a, () => admin("participant_reset_access", { id, confirm: true }));
              toast(`Listo. Ahora generá un código nuevo para ${p.name}.`, "ok");
              await reload();
            }
            break;
          case "codes-all": {
            const res = await busy(a, () => admin("codes_generate", {}));
            if (res) { await reload(); await showCodes(res.codes); }
            break;
          }
          case "code-one": {
            if (p.has_code && !(await confirmDialog({ title: `¿Regenerar el código de ${p.name}?`, text: "El código anterior dejará de funcionar.", confirmLabel: "Regenerar" }))) break;
            const res = await busy(a, () => admin("codes_generate", { ids: [id] }));
            if (res) { await reload(); await showCodes(res.codes); }
            break;
          }
          case "rule-edit": await editRule(id); break;
          case "rule-delete":
            if (await confirmDialog({ title: "¿Eliminar esta restricción?", text: "Podrás volver a crearla cuando quieras.", confirmLabel: "Eliminar", danger: true })) {
              await busy(a, () => admin("restriction_delete", { id }));
              toast("Restricción eliminada", "ok");
              await reload();
            }
            break;
          case "draw-check": {
            const res = await busy(a, () => admin("draw_check"));
            if (res) { data.feasibility = res.feasibility; paint(); toast(res.feasibility.message, res.feasibility.feasible ? "ok" : "error"); }
            break;
          }
          case "draw-run": await runDraw(a); break;
          case "draw-reset": {
            const phrase = await confirmDialog({ title: "⚠️ Reiniciar el sorteo", text: "Se borrarán TODAS las asignaciones de forma permanente. Después tendrás que volver a sortear.", confirmLabel: "Reiniciar", danger: true, requireText: "REINICIAR SORTEO" });
            if (phrase) {
              await busy(a, () => admin("draw_reset", { confirm_text: phrase }));
              toast("Sorteo reiniciado. Ya podés modificar participantes y restricciones.", "ok");
              await reload();
            }
            break;
          }
          case "results-show": await showResults(a); break;
        }
      } catch (err) {
        toast(err.message, "error");
      }
    });
  },
};
