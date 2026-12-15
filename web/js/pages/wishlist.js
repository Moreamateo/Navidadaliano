// Mi lista de deseos — cada uno edita SOLO la suya (lo garantiza RLS)
import { getWishlist, updateMyWishlist } from "../lib/api.js";
import { esc, busy, toast, fmtDateTime, $, $$ } from "../lib/ui.js";
import { WISH_META } from "./parts/wish.js";
import { notParticipant } from "./profile.js";
import { burstConfetti } from "../fx/canvas.js";

export default {
  title: "Mi lista de deseos",
  async render({ state }) {
    if (!state.me) return notParticipant;
    const wl = await getWishlist(state.me.id);
    return `
      <div class="container container--narrow">
        <header class="section-head">
          <span class="eyebrow">Querida Navidad…</span>
          <h1 class="gold-text">Mi lista de deseos 📜</h1>
          <p>Tu amigo invisible va a leer esto para elegir tu regalo. ¡Cuantas más pistas, mejor!</p>
          ${wl.updated_at ? `<small class="muted">Última actualización: ${esc(fmtDateTime(wl.updated_at))}</small>` : ""}
        </header>
        <div class="panel" style="margin-bottom:18px;padding:16px 20px" data-reveal>
          <div style="display:flex;justify-content:space-between;font-weight:800;margin-bottom:8px"><span>Completado</span><span id="wish-pct">0%</span></div>
          <div class="progress"><i id="wish-bar" style="--w:0%"></i></div>
        </div>
        <form id="wish-form" class="wish-form grid" novalidate>
          ${WISH_META.map((m) => `
            <div class="field" data-reveal>
              <label for="w-${m.key}"><span aria-hidden="true">${m.ico}</span>${esc(m.label)}</label>
              <small>${esc(m.hint)}</small>
              <textarea class="textarea" id="w-${m.key}" name="${m.key}" maxlength="1500">${esc(wl[m.key] || "")}</textarea>
              <span class="counter" data-count="${m.key}"></span>
            </div>`).join("")}
          <div class="sticky-save"><button class="btn btn--gold btn--xl" type="submit">Guardar mis deseos ✨</button></div>
        </form>
      </div>`;
  },
  mount(root, { state }) {
    if (!state.me) return;
    const form = $("#wish-form", root);
    let dirty = false;
    const update = () => {
      const areas = $$("textarea", form);
      const filled = areas.filter((t) => t.value.trim()).length;
      const pct = Math.round((filled / areas.length) * 100);
      $("#wish-pct", root).textContent = pct + "%";
      $("#wish-bar", root).style.setProperty("--w", pct + "%");
      areas.forEach((t) => { $(`[data-count="${t.name}"]`, form).textContent = `${t.value.length}/1500`; });
    };
    form.addEventListener("input", () => { dirty = true; update(); });
    update();

    const beforeUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", beforeUnload);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const btn = $("button[type=submit]", form);
      busy(btn, async () => {
        try {
          const fields = {};
          $$("textarea", form).forEach((t) => (fields[t.name] = t.value.trim()));
          await updateMyWishlist(state.me.id, fields);
          dirty = false;
          toast("¡Lista de deseos guardada! Tu amigo invisible te lo agradece 🎁", "ok");
          const r = btn.getBoundingClientRect();
          burstConfetti({ x: r.left + r.width / 2, y: r.top, count: 70, power: 0.7 });
        } catch (err) {
          toast(err.message, "error");
        }
      });
    });
    return () => window.removeEventListener("beforeunload", beforeUnload);
  },
};
