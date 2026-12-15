// [PRUEBA] Capa de datos simulada en memoria — solo para revisar la interfaz.
import { supabase } from "./mock-supabase.js";

export class ApiError extends Error {
  constructor(code, message, extra = {}) { super(message); this.code = code; this.extra = extra; }
}
export const WISH_FIELDS = ["likes", "dislikes", "gift_ideas", "clothing_sizes", "favorite_colors", "hobbies", "preferences", "extra_info"];
const AV = ["santa", "reindeer", "nutcracker", "mrs_claus", "angel", "snowman", "owl", "elf", "penguin", "gingerbread", "fox", "polar_bear", "star"];
const NAMES = ["Mateo", "Dani", "Roberto", "Karina", "Flor", "Fede", "Josefa", "Macarena", "Marina", "Pri", "Melanie", "Alfredo", "Sofi", "Leila", "Silvana", "Juan", "Germán", "Juli", "Martín", "Sergio", "Nacho"];
const id = (i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));

const db = {
  people: NAMES.map((name, i) => ({
    id: id(i), name, avatar: AV[i % AV.length], sort_order: i + 1, user_id: i % 3 !== 2 ? "u" + i : null,
    bio: i === 4 ? "Amo la Navidad, el pan dulce y las reuniones largas en familia." : "", birthday: i === 4 ? "1990-03-12" : null,
    favorite_tradition: i === 4 ? "Armar el arbolito el 8 de diciembre" : "", registered_at: "2026-12-10T20:00:00Z",
  })),
  wishes: {},
  settings: { status: "open", budget_amount: 20000, budget_currency: "ARS", exchange_date: "2026-12-24", message: "¡Nos vemos el 24 a las 21 h en lo de la abuela!", drawn_at: null },
  restrictions: [],
  pairs: [],
};
db.wishes[id(4)] = {
  likes: "Las plantas, el café de especialidad y los libros de misterio.", dislikes: "Perfumes muy fuertes.",
  gift_ideas: "Una maceta linda\nUn libro de Agatha Christie\nUna taza grande", clothing_sizes: "Remera M · Pantalón 38 · Calzado 37",
  favorite_colors: "Verde salvia y terracota", hobbies: "Jardinería y yoga", preferences: "Prefiero cosas útiles", extra_info: "", updated_at: "2026-12-12T18:00:00Z",
};
const wl = (pid) => (db.wishes[pid] ??= Object.fromEntries(WISH_FIELDS.map((f) => [f, ""])));

export const participantEmail = (x) => `p-${x}@familia-aliano.app`;
export async function publicParticipants() { await wait(); return db.people.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, sort_order: p.sort_order, is_registered: !!p.user_id })); }
export async function register({ participantId, code }) {
  await wait(600);
  if (code.toUpperCase() !== "NAV-TEST-2026") throw new ApiError("INVALID_CODE", "El código de invitación no es válido para esta persona");
  const p = db.people.find((x) => x.id === participantId); p.user_id = "u-new"; return { ok: true, name: p.name };
}
export async function login(pid, pw) { await wait(500); if (pw !== "navidad2026") throw new ApiError("INVALID_LOGIN", "Contraseña incorrecta (o todavía no te registraste)."); supabase.auth._signIn(pid); }
export async function loginAdmin() { await wait(); supabase.auth._signIn(id(0)); }
export async function logout() { await supabase.auth.signOut(); }
export async function changePassword() { await wait(); }
export async function getSession() { return (await supabase.auth.getSession()).data.session; }
export async function loadIdentity(userId) {
  const me = db.people.find((p) => p.id === userId) ?? null;
  return { me: me && { ...me }, isAdmin: userId === id(0) };
}
export async function listFamily() {
  await wait();
  return db.people.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, registered: !!p.user_id, wishFilled: WISH_FIELDS.filter((f) => (wl(p.id)[f] || "").trim()).length, wishTotal: 8 }));
}
export async function getPerson(pid) { await wait(); const p = db.people.find((x) => x.id === pid); return p ? { ...p, registered: !!p.user_id, wishlist: wl(pid) } : null; }
export async function updateMyProfile(pid, f) { await wait(); Object.assign(db.people.find((x) => x.id === pid), f); }
export async function getWishlist(pid) { await wait(); return wl(pid); }
export async function updateMyWishlist(pid, f) { await wait(); Object.assign(wl(pid), f, { updated_at: new Date().toISOString() }); }
export async function getSettings() { await wait(); return { ...db.settings }; }

export async function myAssignment(action) {
  const me = db.people.find((p) => p.id === (JSON.parse(sessionStorage.getItem("arnes-sesion"))?.user.id));
  await wait(400);
  if (db.settings.status !== "completed") return { drawn: false, revealed: false, settings: db.settings };
  const pair = db.pairs.find((x) => x.giver === me.id);
  if (action === "status") return { drawn: true, revealed: !!pair.revealed_at, settings: db.settings };
  const r = db.people.find((p) => p.id === pair.receiver);
  const first = !pair.revealed_at; pair.revealed_at ??= new Date().toISOString();
  return { drawn: true, revealed: true, first_time: first, receiver: r, wishlist: wl(r.id), settings: db.settings };
}

export async function admin(action, body = {}) {
  await wait(350);
  const P = db.people;
  switch (action) {
    case "overview":
      return {
        participants: P.map((p) => {
          const pair = db.pairs.find((x) => x.giver === p.id);
          const filled = WISH_FIELDS.filter((f) => (wl(p.id)[f] || "").trim()).length;
          return { id: p.id, name: p.name, avatar: p.avatar, registered: !!p.user_id, registered_at: p.user_id ? p.registered_at : null, has_code: !p.user_id && p.sort_order % 2 === 0, code_created_at: "2026-12-11T10:00:00Z", wishlist_filled: filled, wishlist_total: 8, profile_complete: filled >= 4, has_assignment: !!pair, revealed: !!pair?.revealed_at, revealed_at: pair?.revealed_at ?? null };
        }),
        restrictions: db.restrictions, settings: db.settings,
        feasibility: { feasible: true, message: `Existe al menos una combinación válida para los ${P.length} participantes.`, blocked: [] },
        audit: [{ action: "participant_registered", details: {}, created_at: "2026-12-14T21:00:00Z" }, { action: "codes_generated", details: { count: 21 }, created_at: "2026-12-10T10:00:00Z" }],
      };
    case "codes_generate": {
      const targets = P.filter((p) => !p.user_id && (!body.ids || body.ids.includes(p.id)));
      return { ok: true, codes: targets.map((p) => ({ id: p.id, name: p.name, code: "NAV-" + Math.random().toString(36).slice(2, 6).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase() })) };
    }
    case "restriction_add": db.restrictions.push({ id: crypto.randomUUID(), giver_id: body.giver_id, receiver_id: body.receiver_id, reciprocal: body.reciprocal, note: body.note }); return { ok: true, feasibility: { feasible: true } };
    case "restriction_delete": db.restrictions = db.restrictions.filter((r) => r.id !== body.id); return { ok: true };
    case "settings_update": Object.assign(db.settings, { budget_amount: body.budget_amount, budget_currency: body.budget_currency, exchange_date: body.exchange_date, message: body.message }); return { ok: true };
    case "draw_check": return { ok: true, feasibility: { feasible: true, message: "Existe al menos una combinación válida." } };
    case "draw_run": {
      const order = [...P].sort(() => Math.random() - 0.5);
      db.pairs = order.map((p, i) => ({ giver: p.id, receiver: order[(i + 1) % order.length].id, revealed_at: null }));
      db.settings.status = "completed"; db.settings.drawn_at = new Date().toISOString();
      return { ok: true, participants: P.length };
    }
    case "draw_reset": db.pairs = []; db.settings.status = "open"; return { ok: true };
    case "results": {
      const n = (x) => P.find((p) => p.id === x).name;
      return { ok: true, status: db.settings.status, verification: { valid: true, errors: [], total_participants: P.length, total_pairs: db.pairs.length }, pairs: db.pairs.map((x) => ({ giver: n(x.giver), receiver: n(x.receiver), revealed_at: x.revealed_at })) };
    }
    default: return { ok: true };
  }
}
