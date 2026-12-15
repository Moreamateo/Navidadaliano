// Cliente de Supabase con privilegios de servidor + autenticación del llamador.
// La clave secreta SOLO existe aquí (variables del servidor). Nunca en el frontend.
import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2";
import { HttpError } from "./http.ts";

/** Dominio interno para las cuentas. Debe coincidir con web/js/config.js. */
export const AUTH_EMAIL_DOMAIN = "familia-aliano.app";

export function participantEmail(participantId: string): string {
  return `p-${participantId.toLowerCase()}@${AUTH_EMAIL_DOMAIN}`;
}

function serverKey(): string {
  // Claves nuevas (sb_secret_...) — inyectadas por Supabase como JSON
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw) as Record<string, string>;
      const k = keys["default"] ?? Object.values(keys)[0];
      if (k) return k;
    } catch {
      /* continuar con la clave legacy */
    }
  }
  // Clave legacy service_role (válida hasta su retiro)
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  throw new Error("No hay clave secreta de servidor configurada");
}

let cached: SupabaseClient | null = null;
export function adminClient(): SupabaseClient {
  if (!cached) {
    cached = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return cached;
}

/** Verifica el JWT del usuario contra Supabase Auth (no se confía en el navegador). */
export async function requireUser(req: Request): Promise<User> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  // Las claves publicables/legacy anon no son sesiones de usuario
  if (!token || token.startsWith("sb_")) {
    throw new HttpError(401, "UNAUTHENTICATED", "Tenés que iniciar sesión");
  }
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data?.user) throw new HttpError(401, "UNAUTHENTICATED", "Sesión inválida o vencida. Volvé a ingresar.");
  return data.user;
}

export async function isAdminUser(userId: string): Promise<boolean> {
  const { data, error } = await adminClient().from("admin_users").select("user_id").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return !!data;
}

export async function requireAdmin(req: Request): Promise<User> {
  const user = await requireUser(req);
  if (!(await isAdminUser(user.id))) {
    throw new HttpError(403, "FORBIDDEN", "Esta acción es exclusiva del administrador");
  }
  return user;
}

// ---------------- códigos de invitación ----------------

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // sin 0/O/1/I

export function normalizeCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Código tipo NAV-7K3P-9QX2 (8 caracteres aleatorios ≈ 40 bits). */
export function generateInviteCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join(""); // 256 % 32 = 0 → sin sesgo
  return `NAV-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

function pepper(): string {
  const p = Deno.env.get("INVITE_CODE_PEPPER");
  if (!p || p.length < 16) throw new Error("Falta el secreto INVITE_CODE_PEPPER (mínimo 16 caracteres)");
  return p;
}

/** HMAC-SHA256(pepper, participante:código) en hexadecimal. */
export async function hashInviteCode(participantId: string, code: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pepper()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${participantId}:${normalizeCode(code)}`));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function audit(actorId: string | null, action: string, details: Record<string, unknown> = {}) {
  const { error } = await adminClient().from("audit_log").insert({ actor_id: actorId, action, details });
  if (error) console.error("audit_log", error);
}
