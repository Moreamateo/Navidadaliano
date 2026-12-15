// =====================================================================
// Edge Function: register
// Registro obligatorio de cada familiar. Valida en el SERVIDOR:
//   · que el participante exista y no tenga cuenta
//   · su código de invitación individual (hash HMAC, comparación constante)
//   · límite de intentos por IP y por participante
// Crea la cuenta en Supabase Auth y la vincula de forma atómica.
// =====================================================================
import { clientIp, HttpError, serve, str, uuid } from "../_shared/http.ts";
import { adminClient, audit, hashInviteCode, participantEmail, timingSafeEqual } from "../_shared/supabase.ts";

const MAX_PER_PARTICIPANT = 6; // intentos cada 15 minutos
const MAX_PER_IP = 25;
const WINDOW_SECONDS = 15 * 60;

serve(async (req, body) => {
  const participantId = uuid(body.participant_id, "participant_id");
  const code = str(body.invite_code, "invite_code", { min: 6, max: 40 });
  const password = str(body.password, "password", { min: 8, max: 72, trim: false });

  if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(password) || !/[0-9]/.test(password)) {
    throw new HttpError(400, "WEAK_PASSWORD", "La contraseña debe tener al menos 8 caracteres, con letras y números");
  }

  const db = adminClient();

  // Límite de intentos
  for (const [bucket, max] of [
    [`register:ip:${clientIp(req)}`, MAX_PER_IP],
    [`register:participant:${participantId}`, MAX_PER_PARTICIPANT],
  ] as const) {
    const { data, error } = await db.rpc("check_rate_limit", {
      p_bucket: bucket,
      p_max: max,
      p_window_seconds: WINDOW_SECONDS,
    });
    if (error) throw error;
    if (data !== true) {
      throw new HttpError(429, "TOO_MANY_ATTEMPTS", "Demasiados intentos. Esperá 15 minutos y volvé a probar.");
    }
  }

  const { data: participant, error: pErr } = await db
    .from("participants")
    .select("id, name, user_id")
    .eq("id", participantId)
    .maybeSingle();
  if (pErr) throw pErr;
  if (!participant) throw new HttpError(404, "PARTICIPANT_NOT_FOUND", "Ese participante no existe");
  if (participant.user_id) {
    throw new HttpError(409, "ALREADY_REGISTERED", `${participant.name} ya tiene una cuenta. Usá "Ingresar".`);
  }

  const { data: invitation, error: iErr } = await db
    .from("invitations")
    .select("code_hash")
    .eq("participant_id", participantId)
    .maybeSingle();
  if (iErr) throw iErr;

  const providedHash = await hashInviteCode(participantId, code);
  // Se compara siempre (aunque no haya invitación) para no filtrar información por tiempos
  const expected = invitation?.code_hash ?? "0".repeat(64);
  if (!invitation || !timingSafeEqual(providedHash, expected)) {
    await audit(null, "register_failed_code", { participant_id: participantId });
    throw new HttpError(403, "INVALID_CODE", "El código de invitación no es válido para esta persona");
  }

  // Crear la cuenta (correo interno, confirmado; nunca se envían correos)
  const email = participantEmail(participantId);
  const { data: created, error: cErr } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { participant_id: participantId, name: participant.name },
  });
  if (cErr || !created?.user) {
    const msg = (cErr?.message ?? "").toLowerCase();
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      throw new HttpError(409, "ALREADY_REGISTERED", `${participant.name} ya tiene una cuenta. Usá "Ingresar".`);
    }
    if (msg.includes("password")) {
      throw new HttpError(400, "WEAK_PASSWORD", "La contraseña no cumple los requisitos de seguridad");
    }
    console.error("createUser", cErr);
    throw new HttpError(500, "SIGNUP_FAILED", "No se pudo crear la cuenta. Probá de nuevo.");
  }

  // Vincular de forma atómica; si falla, se elimina la cuenta recién creada
  const { data: linked, error: lErr } = await db.rpc("link_participant_account", {
    p_participant: participantId,
    p_user: created.user.id,
  });
  if (lErr || linked !== true) {
    await db.auth.admin.deleteUser(created.user.id);
    if (lErr) console.error("link_participant_account", lErr);
    throw new HttpError(409, "ALREADY_REGISTERED", `${participant.name} ya tiene una cuenta. Usá "Ingresar".`);
  }

  return { ok: true, email, name: participant.name };
});
