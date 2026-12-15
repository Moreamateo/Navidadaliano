// =====================================================================
// Acceso a datos. Lo público va por RLS; lo sensible por Edge Functions.
// =====================================================================
import { supabase } from "./supabase.js";
import { CONFIG } from "../config.js";

export class ApiError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.code = code;
    this.extra = extra;
  }
}

const WISH_FIELDS = ["likes", "dislikes", "gift_ideas", "clothing_sizes", "favorite_colors", "hobbies", "preferences", "extra_info"];
const PROFILE_FIELDS = ["avatar", "bio", "birthday", "favorite_tradition"];

function fail(error, fallback = "Ocurrió un error. Probá de nuevo.") {
  if (!error) return;
  console.error(error);
  const msg = (error.message || "").toLowerCase();
  if (msg.includes("failed to fetch") || msg.includes("network")) {
    throw new ApiError("NETWORK", "No hay conexión con el servidor. Revisá tu internet.");
  }
  if (error.code === "PGRST301" || msg.includes("jwt")) {
    throw new ApiError("UNAUTHENTICATED", "Tu sesión venció. Volvé a ingresar.");
  }
  throw new ApiError(error.code || "ERROR", fallback);
}

async function callFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (!error) return data;
  // Errores HTTP de la función: leer el JSON { error, message }
  let payload = null;
  try {
    if (error.context && typeof error.context.json === "function") payload = await error.context.json();
  } catch { /* sin cuerpo */ }
  if (payload?.error) throw new ApiError(payload.error, payload.message || "Error", payload);
  if ((error.message || "").toLowerCase().includes("fetch")) {
    throw new ApiError("NETWORK", "No se pudo contactar al servidor. Revisá tu conexión.");
  }
  throw new ApiError("FUNCTION_ERROR", "El servidor no respondió correctamente. Probá de nuevo en un momento.");
}

export const participantEmail = (id) => `p-${String(id).toLowerCase()}@${CONFIG.AUTH_EMAIL_DOMAIN}`;

// ---------------- público ----------------
export async function publicParticipants() {
  const { data, error } = await supabase.rpc("public_participants");
  fail(error, "No se pudo cargar la lista de participantes.");
  return data ?? [];
}

// ---------------- autenticación ----------------
export async function register({ participantId, code, password }) {
  return callFunction("register", { participant_id: participantId, invite_code: code, password });
}

export async function login(participantId, password) {
  const { error } = await supabase.auth.signInWithPassword({ email: participantEmail(participantId), password });
  if (error) {
    const m = (error.message || "").toLowerCase();
    if (error.status === 429 || m.includes("rate")) throw new ApiError("TOO_MANY_ATTEMPTS", "Demasiados intentos. Esperá unos minutos.");
    if (m.includes("invalid")) throw new ApiError("INVALID_LOGIN", "Contraseña incorrecta (o todavía no te registraste).");
    fail(error, "No se pudo iniciar sesión.");
  }
}

export async function loginAdmin(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === 429) throw new ApiError("TOO_MANY_ATTEMPTS", "Demasiados intentos. Esperá unos minutos.");
    throw new ApiError("INVALID_LOGIN", "Correo o contraseña incorrectos.");
  }
}

export async function logout() {
  await supabase.auth.signOut();
}

export async function changePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const m = (error.message || "").toLowerCase();
    if (m.includes("different")) throw new ApiError("SAME_PASSWORD", "La contraseña nueva tiene que ser distinta de la anterior.");
    if (m.includes("reauth")) throw new ApiError("REAUTH", "Por seguridad, cerrá sesión, volvé a ingresar y probá otra vez.");
    fail(error, "No se pudo cambiar la contraseña.");
  }
}

export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/** Participante vinculado a la cuenta actual + si es administrador. */
export async function loadIdentity(userId) {
  const [me, admin] = await Promise.all([
    supabase.from("participants")
      .select("id, name, avatar, bio, birthday, favorite_tradition, registered_at")
      .eq("user_id", userId).maybeSingle(),
    supabase.from("admin_users").select("user_id").eq("user_id", userId).maybeSingle(),
  ]);
  fail(me.error, "No se pudo cargar tu perfil.");
  fail(admin.error, "No se pudo verificar tus permisos.");
  return { me: me.data, isAdmin: !!admin.data };
}

// ---------------- familia ----------------
export async function listFamily() {
  const [p, w] = await Promise.all([
    supabase.from("participants").select("id, name, avatar, sort_order, user_id, bio").order("sort_order").order("name"),
    supabase.from("wishlists").select(WISH_FIELDS.concat("participant_id").join(", ")),
  ]);
  fail(p.error, "No se pudo cargar la familia.");
  fail(w.error, "No se pudieron cargar las listas de deseos.");
  const wishes = new Map((w.data ?? []).map((x) => [x.participant_id, x]));
  return (p.data ?? []).map((x) => {
    const wl = wishes.get(x.id) ?? {};
    const filled = WISH_FIELDS.filter((f) => (wl[f] || "").trim()).length;
    return { id: x.id, name: x.name, avatar: x.avatar, registered: !!x.user_id, wishFilled: filled, wishTotal: WISH_FIELDS.length };
  });
}

export async function getPerson(id) {
  const [p, w] = await Promise.all([
    supabase.from("participants").select("id, name, avatar, bio, birthday, favorite_tradition, user_id").eq("id", id).maybeSingle(),
    supabase.from("wishlists").select(WISH_FIELDS.concat("updated_at").join(", ")).eq("participant_id", id).maybeSingle(),
  ]);
  fail(p.error, "No se pudo cargar el perfil.");
  fail(w.error, "No se pudo cargar la lista de deseos.");
  if (!p.data) return null;
  const { user_id, ...rest } = p.data;
  return { ...rest, registered: !!user_id, wishlist: w.data ?? {} };
}

export async function updateMyProfile(participantId, fields) {
  const patch = {};
  for (const k of PROFILE_FIELDS) if (k in fields) patch[k] = fields[k];
  const { data, error } = await supabase.from("participants").update(patch).eq("id", participantId).select("id").maybeSingle();
  fail(error, "No se pudo guardar tu perfil.");
  if (!data) throw new ApiError("FORBIDDEN", "Solo podés editar tu propio perfil.");
}

export async function getWishlist(participantId) {
  const { data, error } = await supabase.from("wishlists").select(WISH_FIELDS.concat("updated_at").join(", ")).eq("participant_id", participantId).maybeSingle();
  fail(error, "No se pudo cargar tu lista de deseos.");
  return data ?? {};
}

export async function updateMyWishlist(participantId, fields) {
  const patch = {};
  for (const k of WISH_FIELDS) if (k in fields) patch[k] = String(fields[k] ?? "").slice(0, 1500);
  const { data, error } = await supabase.from("wishlists").update(patch).eq("participant_id", participantId).select("participant_id").maybeSingle();
  fail(error, "No se pudo guardar tu lista de deseos.");
  if (!data) throw new ApiError("FORBIDDEN", "Solo podés editar tu propia lista de deseos.");
}

export async function getSettings() {
  const { data, error } = await supabase.from("draw_settings").select("status, budget_amount, budget_currency, exchange_date, message, drawn_at").maybeSingle();
  fail(error, "No se pudo cargar la configuración del sorteo.");
  return data;
}

// ---------------- amigo invisible (privado) ----------------
export const myAssignment = (action = "status") => callFunction("my-assignment", { action });

// ---------------- administración ----------------
export const admin = (action, payload = {}) => callFunction("admin", { action, ...payload });

export { WISH_FIELDS };
