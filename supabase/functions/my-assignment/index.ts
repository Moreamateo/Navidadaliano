// =====================================================================
// Edge Function: my-assignment
// Devuelve ÚNICAMENTE la asignación de quien hace la petición.
// No recibe ningún id: el participante se deduce del JWT verificado,
// así que no hay URL, id ni parámetro que permita ver la de otra persona.
//   { action: "status" } → si ya hay sorteo y si ya lo descubrió
//   { action: "reveal" } → nombre + lista de deseos de su amigo invisible
// =====================================================================
import { HttpError, serve } from "../_shared/http.ts";
import { adminClient, requireUser } from "../_shared/supabase.ts";

serve(async (req, body) => {
  const user = await requireUser(req);
  const action = body.action === "reveal" ? "reveal" : "status";
  const db = adminClient();

  const { data: me, error: meErr } = await db
    .from("participants")
    .select("id, name")
    .eq("user_id", user.id)
    .maybeSingle();
  if (meErr) throw meErr;
  if (!me) throw new HttpError(404, "NOT_A_PARTICIPANT", "Tu cuenta no está vinculada a ningún participante");

  const { data: settings, error: sErr } = await db
    .from("draw_settings")
    .select("status, budget_amount, budget_currency, exchange_date, message")
    .maybeSingle();
  if (sErr) throw sErr;

  const { data: assignment, error: aErr } = await db
    .from("assignments")
    .select("id, receiver_id, revealed_at")
    .eq("giver_id", me.id)
    .maybeSingle();
  if (aErr) throw aErr;

  if (!settings || settings.status !== "completed" || !assignment) {
    return { drawn: false, revealed: false, settings };
  }

  if (action === "status") {
    return { drawn: true, revealed: !!assignment.revealed_at, settings };
  }

  const [{ data: receiver, error: rErr }, { data: wishlist, error: wErr }] = await Promise.all([
    db.from("participants")
      .select("id, name, avatar, bio, favorite_tradition")
      .eq("id", assignment.receiver_id)
      .single(),
    db.from("wishlists")
      .select("likes, dislikes, gift_ideas, clothing_sizes, favorite_colors, hobbies, preferences, extra_info, updated_at")
      .eq("participant_id", assignment.receiver_id)
      .maybeSingle(),
  ]);
  if (rErr) throw rErr;
  if (wErr) throw wErr;

  const firstTime = !assignment.revealed_at;
  if (firstTime) {
    await db.from("assignments").update({ revealed_at: new Date().toISOString() }).eq("id", assignment.id).is("revealed_at", null);
  }

  return { drawn: true, revealed: true, first_time: firstTime, receiver, wishlist, settings };
});
