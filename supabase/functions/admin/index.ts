// =====================================================================
// Edge Function: admin
// Todas las operaciones del panel de administración. Cada petición:
//   1. verifica el JWT del usuario contra Supabase Auth
//   2. comprueba que esté en admin_users (en el servidor)
//   3. valida todos los datos recibidos
// =====================================================================
import { bool, HttpError, serve, str, uuid } from "../_shared/http.ts";
import {
  adminClient,
  audit,
  generateInviteCode,
  hashInviteCode,
  isAdminUser,
  requireAdmin,
} from "../_shared/supabase.ts";
import { checkFeasibility, generateAssignment, type Restriction, validateAssignment } from "../_shared/draw.ts";

const AVATARS = [
  "santa", "mrs_claus", "reindeer", "snowman", "elf", "gingerbread",
  "penguin", "polar_bear", "angel", "owl", "fox", "nutcracker", "star",
];
const WISH_FIELDS = [
  "likes", "dislikes", "gift_ideas", "clothing_sizes", "favorite_colors", "hobbies", "preferences", "extra_info",
] as const;
const RESET_PHRASE = "REINICIAR SORTEO";

const REASONS: Record<string, string> = {
  NOT_ENOUGH_PARTICIPANTS: "Se necesitan al menos 3 participantes.",
  DUPLICATE_PARTICIPANTS: "Hay participantes duplicados.",
  PARTICIPANT_WITHOUT_OPTIONS: "Hay personas que, por las restricciones, no pueden regalar o recibir de nadie.",
  NO_VALID_COMBINATION: "Con las restricciones actuales no existe ninguna combinación válida.",
};

type Db = ReturnType<typeof adminClient>;

async function getStatus(db: Db): Promise<string> {
  const { data, error } = await db.from("draw_settings").select("status").maybeSingle();
  if (error) throw error;
  return data?.status ?? "open";
}

async function requireOpen(db: Db) {
  if ((await getStatus(db)) !== "open") {
    throw new HttpError(409, "DRAW_LOCKED", "El sorteo ya se realizó. Para hacer este cambio primero hay que reiniciarlo.");
  }
}

async function loadDrawInput(db: Db) {
  const [{ data: participants, error: pErr }, { data: restrictions, error: rErr }] = await Promise.all([
    db.from("participants").select("id, name").order("sort_order").order("name"),
    db.from("draw_restrictions").select("giver_id, receiver_id, reciprocal"),
  ]);
  if (pErr) throw pErr;
  if (rErr) throw rErr;
  return { participants: participants ?? [], restrictions: (restrictions ?? []) as Restriction[] };
}

function feasibilityReport(participants: { id: string; name: string }[], restrictions: Restriction[]) {
  const res = checkFeasibility(participants.map((p) => p.id), restrictions);
  const names = new Map(participants.map((p) => [p.id, p.name]));
  return {
    feasible: res.feasible,
    reason: res.reason ?? null,
    message: res.feasible
      ? `Existe al menos una combinación válida para los ${participants.length} participantes.`
      : REASONS[res.reason ?? "NO_VALID_COMBINATION"],
    blocked: (res.blocked ?? []).map((id) => names.get(id) ?? id),
    participants: participants.length,
  };
}

function cleanName(value: unknown): string {
  const name = str(value, "name", { min: 1, max: 40 });
  if (!/^[\p{L}\p{M}0-9 .'’-]+$/u.test(name)) {
    throw new HttpError(400, "INVALID_INPUT", "El nombre solo puede tener letras, números, espacios, punto, guion o apóstrofo");
  }
  return name;
}

function pgError(err: { code?: string; message?: string }): never {
  if (err.code === "23505") throw new HttpError(409, "DUPLICATE", "Ya existe un registro igual (nombre o restricción duplicada)");
  if (err.message?.includes("DRAW_LOCKED")) throw new HttpError(409, "DRAW_LOCKED", "El sorteo ya se realizó. Primero hay que reiniciarlo.");
  throw err;
}

// ---------------------------------------------------------------------

const actions: Record<string, (db: Db, body: Record<string, unknown>, actorId: string) => Promise<unknown>> = {
  // Panorama completo para el panel (sin revelar a quién le tocó quién)
  async overview(db) {
    const [p, inv, w, a, r, s, logs] = await Promise.all([
      db.from("participants").select("id, name, avatar, sort_order, user_id, registered_at, bio, birthday, favorite_tradition, updated_at").order("sort_order").order("name"),
      db.from("invitations").select("participant_id, created_at"),
      db.from("wishlists").select("*"),
      db.from("assignments").select("giver_id, revealed_at"),
      db.from("draw_restrictions").select("id, giver_id, receiver_id, reciprocal, note, created_at").order("created_at"),
      db.from("draw_settings").select("*").maybeSingle(),
      db.from("audit_log").select("action, details, created_at").order("created_at", { ascending: false }).limit(40),
    ]);
    for (const res of [p, inv, w, a, r, s, logs]) if (res.error) throw res.error;

    const invites = new Map((inv.data ?? []).map((i) => [i.participant_id, i.created_at]));
    const wishes = new Map((w.data ?? []).map((x) => [x.participant_id, x]));
    const assigned = new Map((a.data ?? []).map((x) => [x.giver_id, x.revealed_at]));

    const participants = (p.data ?? []).map((x) => {
      const wl = wishes.get(x.id) ?? {};
      const filled = WISH_FIELDS.filter((f) => String((wl as Record<string, unknown>)[f] ?? "").trim().length > 0).length;
      const profileFilled = [x.bio, x.favorite_tradition, x.birthday].filter((v) => v && String(v).trim()).length;
      return {
        id: x.id,
        name: x.name,
        avatar: x.avatar,
        sort_order: x.sort_order,
        registered: !!x.user_id,
        registered_at: x.registered_at,
        has_code: invites.has(x.id),
        code_created_at: invites.get(x.id) ?? null,
        wishlist_filled: filled,
        wishlist_total: WISH_FIELDS.length,
        profile_filled: profileFilled,
        profile_complete: filled >= 4,
        has_assignment: assigned.has(x.id),
        revealed: !!assigned.get(x.id),
        revealed_at: assigned.get(x.id) ?? null,
      };
    });

    return {
      participants,
      restrictions: r.data ?? [],
      settings: s.data,
      feasibility: feasibilityReport(
        (p.data ?? []).map((x) => ({ id: x.id, name: x.name })),
        (r.data ?? []) as Restriction[],
      ),
      audit: logs.data ?? [],
    };
  },

  async participant_add(db, body, actor) {
    await requireOpen(db);
    const name = cleanName(body.name);
    const { data: last } = await db.from("participants").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const order = (last?.sort_order ?? 0) + 1;
    const avatar = typeof body.avatar === "string" && AVATARS.includes(body.avatar) ? body.avatar : AVATARS[order % AVATARS.length];
    const { data, error } = await db.from("participants").insert({ name, avatar, sort_order: order }).select("id, name").single();
    if (error) pgError(error);
    await audit(actor, "participant_added", { id: data.id, name });
    return { ok: true, participant: data };
  },

  async participant_update(db, body, actor) {
    const id = uuid(body.id, "id");
    const patch: Record<string, unknown> = {};
    if (body.name !== undefined) patch.name = cleanName(body.name);
    if (body.avatar !== undefined) {
      if (typeof body.avatar !== "string" || !AVATARS.includes(body.avatar)) throw new HttpError(400, "INVALID_INPUT", "Avatar inválido");
      patch.avatar = body.avatar;
    }
    if (body.sort_order !== undefined) {
      const n = Number(body.sort_order);
      if (!Number.isInteger(n) || n < 0 || n > 10000) throw new HttpError(400, "INVALID_INPUT", "Orden inválido");
      patch.sort_order = n;
    }
    if (Object.keys(patch).length === 0) throw new HttpError(400, "INVALID_INPUT", "No hay cambios");
    const { data, error } = await db.from("participants").update(patch).eq("id", id).select("id, name").maybeSingle();
    if (error) pgError(error);
    if (!data) throw new HttpError(404, "NOT_FOUND", "Participante no encontrado");
    await audit(actor, "participant_updated", { id, ...patch });
    return { ok: true, participant: data };
  },

  async participant_delete(db, body, actor) {
    await requireOpen(db);
    const id = uuid(body.id, "id");
    if (body.confirm !== true) throw new HttpError(400, "CONFIRM_REQUIRED", "Falta la confirmación");
    const { data: p, error } = await db.from("participants").select("id, name, user_id").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!p) throw new HttpError(404, "NOT_FOUND", "Participante no encontrado");
    const { error: dErr } = await db.from("participants").delete().eq("id", id);
    if (dErr) pgError(dErr);
    if (p.user_id && !(await isAdminUser(p.user_id))) await db.auth.admin.deleteUser(p.user_id);
    await audit(actor, "participant_deleted", { id, name: p.name });
    return { ok: true };
  },

  // Para quien olvidó su contraseña: se borra su cuenta y puede registrarse de nuevo con un código nuevo
  async participant_reset_access(db, body, actor) {
    const id = uuid(body.id, "id");
    if (body.confirm !== true) throw new HttpError(400, "CONFIRM_REQUIRED", "Falta la confirmación");
    const { data: p, error } = await db.from("participants").select("id, name, user_id").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!p) throw new HttpError(404, "NOT_FOUND", "Participante no encontrado");
    if (!p.user_id) throw new HttpError(409, "NOT_REGISTERED", `${p.name} todavía no está registrado`);
    if (await isAdminUser(p.user_id)) {
      throw new HttpError(409, "IS_ADMIN", "No se puede restablecer la cuenta de un administrador desde aquí");
    }
    const { error: uErr } = await db.from("participants").update({ user_id: null }).eq("id", id);
    if (uErr) throw uErr;
    await db.auth.admin.deleteUser(p.user_id);
    await audit(actor, "participant_access_reset", { id, name: p.name });
    return { ok: true };
  },

  // Genera códigos nuevos. El código en claro se devuelve UNA sola vez.
  async codes_generate(db, body, actor) {
    let ids: string[] | null = null;
    if (Array.isArray(body.ids)) {
      if (body.ids.length === 0 || body.ids.length > 200) throw new HttpError(400, "INVALID_INPUT", "Lista de participantes inválida");
      ids = body.ids.map((x, i) => uuid(x, `ids[${i}]`));
    }
    let q = db.from("participants").select("id, name, user_id").order("sort_order").order("name");
    if (ids) q = q.in("id", ids);
    const { data, error } = await q;
    if (error) throw error;
    const targets = (data ?? []).filter((p) => !p.user_id);
    if (targets.length === 0) throw new HttpError(409, "NOTHING_TO_DO", "Todos los seleccionados ya están registrados");

    const codes: { id: string; name: string; code: string }[] = [];
    const rows = [];
    for (const p of targets) {
      const code = generateInviteCode();
      codes.push({ id: p.id, name: p.name, code });
      rows.push({ participant_id: p.id, code_hash: await hashInviteCode(p.id, code), created_at: new Date().toISOString(), created_by: actor });
    }
    const { error: upErr } = await db.from("invitations").upsert(rows, { onConflict: "participant_id" });
    if (upErr) throw upErr;
    await audit(actor, "codes_generated", { count: codes.length });
    return { ok: true, codes };
  },

  async restriction_add(db, body, actor) {
    await requireOpen(db);
    const giver = uuid(body.giver_id, "giver_id");
    const receiver = uuid(body.receiver_id, "receiver_id");
    if (giver === receiver) throw new HttpError(400, "INVALID_INPUT", "Elegí dos personas distintas");
    const reciprocal = bool(body.reciprocal, true);
    const note = str(body.note, "note", { max: 200, optional: true });
    const { data: dup } = await db.from("draw_restrictions").select("id")
      .or(`and(giver_id.eq.${giver},receiver_id.eq.${receiver}),and(giver_id.eq.${receiver},receiver_id.eq.${giver})`);
    if (dup && dup.length > 0) throw new HttpError(409, "DUPLICATE", "Ya existe una restricción entre esas dos personas. Editala.");
    const { data, error } = await db.from("draw_restrictions").insert({ giver_id: giver, receiver_id: receiver, reciprocal, note }).select("id").single();
    if (error) pgError(error);
    await audit(actor, "restriction_added", { id: data.id });
    const input = await loadDrawInput(db);
    return { ok: true, id: data.id, feasibility: feasibilityReport(input.participants, input.restrictions) };
  },

  async restriction_update(db, body, actor) {
    await requireOpen(db);
    const id = uuid(body.id, "id");
    const patch: Record<string, unknown> = {};
    if (body.reciprocal !== undefined) patch.reciprocal = bool(body.reciprocal, true);
    if (body.note !== undefined) patch.note = str(body.note, "note", { max: 200, optional: true });
    if (body.giver_id !== undefined) patch.giver_id = uuid(body.giver_id, "giver_id");
    if (body.receiver_id !== undefined) patch.receiver_id = uuid(body.receiver_id, "receiver_id");
    if (patch.giver_id && patch.giver_id === patch.receiver_id) throw new HttpError(400, "INVALID_INPUT", "Elegí dos personas distintas");
    const { data, error } = await db.from("draw_restrictions").update(patch).eq("id", id).select("id").maybeSingle();
    if (error) {
      if (error.code === "23514") throw new HttpError(400, "INVALID_INPUT", "Elegí dos personas distintas");
      pgError(error);
    }
    if (!data) throw new HttpError(404, "NOT_FOUND", "Restricción no encontrada");
    await audit(actor, "restriction_updated", { id });
    const input = await loadDrawInput(db);
    return { ok: true, feasibility: feasibilityReport(input.participants, input.restrictions) };
  },

  async restriction_delete(db, body, actor) {
    await requireOpen(db);
    const id = uuid(body.id, "id");
    const { error } = await db.from("draw_restrictions").delete().eq("id", id);
    if (error) pgError(error);
    await audit(actor, "restriction_deleted", { id });
    const input = await loadDrawInput(db);
    return { ok: true, feasibility: feasibilityReport(input.participants, input.restrictions) };
  },

  async settings_update(db, body, actor) {
    const patch: Record<string, unknown> = {};
    if (body.budget_amount !== undefined) {
      if (body.budget_amount === null || body.budget_amount === "") patch.budget_amount = null;
      else {
        const n = Number(body.budget_amount);
        if (!Number.isFinite(n) || n < 0 || n > 1e9) throw new HttpError(400, "INVALID_INPUT", "Presupuesto inválido");
        patch.budget_amount = Math.round(n * 100) / 100;
      }
    }
    if (body.budget_currency !== undefined) {
      const c = str(body.budget_currency, "budget_currency", { min: 3, max: 3 }).toUpperCase();
      if (!/^[A-Z]{3}$/.test(c)) throw new HttpError(400, "INVALID_INPUT", "Moneda inválida");
      patch.budget_currency = c;
    }
    if (body.exchange_date !== undefined) {
      if (body.exchange_date === null || body.exchange_date === "") patch.exchange_date = null;
      else {
        const d = str(body.exchange_date, "exchange_date", { min: 10, max: 10 });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d))) throw new HttpError(400, "INVALID_INPUT", "Fecha inválida");
        patch.exchange_date = d;
      }
    }
    if (body.message !== undefined) patch.message = str(body.message, "message", { max: 500, optional: true });
    if (Object.keys(patch).length === 0) throw new HttpError(400, "INVALID_INPUT", "No hay cambios");
    const { error } = await db.from("draw_settings").update(patch).eq("id", true);
    if (error) throw error;
    await audit(actor, "settings_updated", patch);
    return { ok: true };
  },

  async draw_check(db) {
    const input = await loadDrawInput(db);
    return { ok: true, status: await getStatus(db), feasibility: feasibilityReport(input.participants, input.restrictions) };
  },

  async draw_run(db, body, actor) {
    if (body.confirm !== true) throw new HttpError(400, "CONFIRM_REQUIRED", "Falta la confirmación explícita del administrador");
    await requireOpen(db);
    const input = await loadDrawInput(db);
    const report = feasibilityReport(input.participants, input.restrictions);
    if (!report.feasible) throw new HttpError(422, report.reason ?? "NO_VALID_COMBINATION", report.message, { feasibility: report });

    const ids = input.participants.map((p) => p.id);
    const pairs = generateAssignment(ids, input.restrictions);
    const check = validateAssignment(ids, input.restrictions, pairs);
    if (!check.valid) throw new HttpError(500, "INTERNAL_VALIDATION_FAILED", "La validación interna falló; no se guardó nada.");

    // Guardado atómico con bloqueo y validación repetida en la base de datos
    const { data, error } = await db.rpc("perform_draw", { p_pairs: pairs, p_actor: actor });
    if (error) {
      const m = error.message ?? "";
      if (m.includes("DRAW_ALREADY_DONE")) throw new HttpError(409, "DRAW_ALREADY_DONE", "El sorteo ya fue realizado (no se puede ejecutar dos veces).");
      for (const code of ["PAIR_COUNT_MISMATCH", "NOT_A_PERMUTATION", "SELF_ASSIGNMENT", "RESTRICTION_VIOLATED", "NOT_ENOUGH_PARTICIPANTS"]) {
        if (m.includes(code)) throw new HttpError(409, code, "Los datos cambiaron durante el sorteo y la base lo rechazó. No se guardó nada; volvé a intentarlo.");
      }
      throw error;
    }
    return { ok: true, participants: data?.participants ?? ids.length };
  },

  async draw_reset(db, body, actor) {
    const phrase = typeof body.confirm_text === "string" ? body.confirm_text.trim().toUpperCase() : "";
    if (phrase !== RESET_PHRASE) {
      throw new HttpError(400, "CONFIRM_REQUIRED", `Para reiniciar escribí exactamente: ${RESET_PHRASE}`);
    }
    const { data, error } = await db.rpc("reset_draw", { p_actor: actor });
    if (error) throw error;
    return { ok: true, deleted: data?.deleted ?? 0 };
  },

  // Resultados completos (solo admin) + verificación independiente
  async results(db, _body, actor) {
    const [{ data: pairs, error: aErr }, input] = await Promise.all([
      db.from("assignments").select("giver_id, receiver_id, revealed_at, created_at"),
      loadDrawInput(db),
    ]);
    if (aErr) throw aErr;
    const names = new Map(input.participants.map((p) => [p.id, p.name]));
    const ids = input.participants.map((p) => p.id);
    const check = (pairs ?? []).length > 0
      ? validateAssignment(ids, input.restrictions, pairs ?? [])
      : { valid: false, errors: ["Todavía no se realizó el sorteo"] };
    await audit(actor, "results_viewed", {});
    return {
      ok: true,
      status: await getStatus(db),
      verification: {
        valid: check.valid,
        errors: check.errors.map((e) => e.replace(/[0-9a-f-]{36}/gi, (id) => names.get(id) ?? id)),
        total_participants: ids.length,
        total_pairs: (pairs ?? []).length,
      },
      pairs: (pairs ?? [])
        .map((p) => ({
          giver: names.get(p.giver_id) ?? "¿?",
          receiver: names.get(p.receiver_id) ?? "¿?",
          revealed_at: p.revealed_at,
        }))
        .sort((x, y) => x.giver.localeCompare(y.giver, "es")),
    };
  },
};

serve(async (req, body) => {
  const user = await requireAdmin(req);
  const action = typeof body.action === "string" ? body.action : "";
  const fn = Object.prototype.hasOwnProperty.call(actions, action) ? actions[action] : undefined;
  if (!fn) throw new HttpError(400, "UNKNOWN_ACTION", "Acción desconocida");
  return await fn(adminClient(), body, user.id);
});
