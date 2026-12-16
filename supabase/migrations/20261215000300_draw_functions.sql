-- =====================================================================
-- AMIGO INVISIBLE NAVIDAD 2026 FAMILIA ALIANO
-- 03 · Funciones de negocio (solo ejecutables por el backend / service_role)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Límite de intentos: devuelve false si se superó el máximo en la ventana
-- ---------------------------------------------------------------------
create or replace function public.check_rate_limit(p_bucket text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  -- limpieza oportunista
  delete from public.rate_limits where created_at < now() - interval '1 day';

  select count(*) into v_count
  from public.rate_limits
  where bucket = p_bucket
    and created_at > now() - make_interval(secs => p_window_seconds);

  if v_count >= p_max then
    return false;
  end if;

  insert into public.rate_limits (bucket) values (p_bucket);
  return true;
end $$;

-- ---------------------------------------------------------------------
-- Vincula de forma atómica una cuenta de Auth con un participante.
-- Falla (false) si el participante ya tenía cuenta. El código se invalida.
-- ---------------------------------------------------------------------
create or replace function public.link_participant_account(p_participant uuid, p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.participants where user_id = p_user) then
    return false;
  end if;

  update public.participants
     set user_id = p_user, registered_at = now()
   where id = p_participant
     and user_id is null;

  if not found then
    return false;
  end if;

  delete from public.invitations where participant_id = p_participant;

  insert into public.audit_log (actor_id, action, details)
  values (p_user, 'participant_registered', jsonb_build_object('participant_id', p_participant));

  return true;
end $$;

-- ---------------------------------------------------------------------
-- Guarda el sorteo de forma ATÓMICA, validando TODO otra vez en la base:
--  · bloqueo exclusivo (evita ejecuciones simultáneas)
--  · el sorteo debe estar abierto y sin asignaciones previas
--  · exactamente un par por participante, sin dadores ni receptores repetidos
--  · nadie se regala a sí mismo
--  · se respetan todas las restricciones
-- Si cualquier validación falla se lanza una excepción y NO se guarda nada.
-- ---------------------------------------------------------------------
create or replace function public.perform_draw(p_pairs jsonb, p_actor uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_status      text;
  v_total       integer;
  v_givers      integer;
  v_receivers   integer;
begin
  -- 1) Un solo sorteo a la vez (las llamadas concurrentes esperan aquí)
  perform pg_advisory_xact_lock(hashtext('aliano_navidad_2026_draw'));

  select status into v_status from public.draw_settings where id for update;
  if v_status is null then
    raise exception 'DRAW_SETTINGS_MISSING';
  end if;
  if v_status <> 'open' or exists (select 1 from public.assignments) then
    raise exception 'DRAW_ALREADY_DONE';
  end if;

  -- 2) Estructura de la entrada
  if p_pairs is null or jsonb_typeof(p_pairs) <> 'array' then
    raise exception 'INVALID_PAIRS';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_pairs) e
    where jsonb_typeof(e) <> 'object'
       or coalesce(e->>'giver_id', '') = '' or coalesce(e->>'receiver_id', '') = ''
  ) then
    raise exception 'INVALID_PAIRS';
  end if;

  select count(*) into v_total from public.participants;
  if v_total < 3 then
    raise exception 'NOT_ENOUGH_PARTICIPANTS';
  end if;
  if jsonb_array_length(p_pairs) <> v_total then
    raise exception 'PAIR_COUNT_MISMATCH';
  end if;

  -- 3) Todos los participantes son dadores exactamente una vez
  select count(distinct p.id) into v_givers
  from jsonb_array_elements(p_pairs) e
  join public.participants p on p.id = (e->>'giver_id')::uuid;

  -- 4) Todos los participantes son receptores exactamente una vez
  select count(distinct p.id) into v_receivers
  from jsonb_array_elements(p_pairs) e
  join public.participants p on p.id = (e->>'receiver_id')::uuid;

  if v_givers <> v_total or v_receivers <> v_total then
    raise exception 'NOT_A_PERMUTATION';
  end if;

  -- 5) Nadie se regala a sí mismo
  if exists (select 1 from jsonb_array_elements(p_pairs) e
             where (e->>'giver_id')::uuid = (e->>'receiver_id')::uuid) then
    raise exception 'SELF_ASSIGNMENT';
  end if;

  -- 6) Restricciones (directas y recíprocas)
  if exists (
    select 1
    from jsonb_array_elements(p_pairs) e
    join public.draw_restrictions r
      on (r.giver_id = (e->>'giver_id')::uuid and r.receiver_id = (e->>'receiver_id')::uuid)
      or (r.reciprocal and r.giver_id = (e->>'receiver_id')::uuid and r.receiver_id = (e->>'giver_id')::uuid)
  ) then
    raise exception 'RESTRICTION_VIOLATED';
  end if;

  -- 7) Guardado (las restricciones UNIQUE de la tabla son la última barrera)
  insert into public.assignments (giver_id, receiver_id)
  select (e->>'giver_id')::uuid, (e->>'receiver_id')::uuid
  from jsonb_array_elements(p_pairs) e;

  update public.draw_settings
     set status = 'completed', drawn_at = now(), drawn_by = p_actor, draw_count = draw_count + 1
   where id;

  insert into public.audit_log (actor_id, action, details)
  values (p_actor, 'draw_performed', jsonb_build_object('participants', v_total));

  return jsonb_build_object('ok', true, 'participants', v_total);
end $$;

-- ---------------------------------------------------------------------
-- Reinicia el sorteo (borra asignaciones y reabre). Solo backend admin.
-- ---------------------------------------------------------------------
create or replace function public.reset_draw(p_actor uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_deleted integer;
begin
  perform pg_advisory_xact_lock(hashtext('aliano_navidad_2026_draw'));
  perform 1 from public.draw_settings where id for update;

  delete from public.assignments where true; -- safeupdate de Supabase exige WHERE
  get diagnostics v_deleted = row_count;

  update public.draw_settings set status = 'open', drawn_at = null, drawn_by = null where id;

  insert into public.audit_log (actor_id, action, details)
  values (p_actor, 'draw_reset', jsonb_build_object('deleted_assignments', v_deleted));

  return jsonb_build_object('ok', true, 'deleted', v_deleted);
end $$;

-- Solo el backend puede ejecutarlas
revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.link_participant_account(uuid, uuid)     from public, anon, authenticated;
revoke all on function public.perform_draw(jsonb, uuid)                from public, anon, authenticated;
revoke all on function public.reset_draw(uuid)                         from public, anon, authenticated;

grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
grant execute on function public.link_participant_account(uuid, uuid)     to service_role;
grant execute on function public.perform_draw(jsonb, uuid)                to service_role;
grant execute on function public.reset_draw(uuid)                         to service_role;
