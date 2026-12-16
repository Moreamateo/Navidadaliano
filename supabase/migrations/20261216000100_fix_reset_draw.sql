-- Corrige "Reiniciar sorteo": Supabase activa safeupdate para las llamadas de la API,
-- que rechaza DELETE sin WHERE. Solo se reemplaza la función; no se toca ningún dato.
create or replace function public.reset_draw(p_actor uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_deleted integer;
begin
  perform pg_advisory_xact_lock(hashtext('aliano_navidad_2026_draw'));
  perform 1 from public.draw_settings where id for update;

  delete from public.assignments where true;
  get diagnostics v_deleted = row_count;

  update public.draw_settings set status = 'open', drawn_at = null, drawn_by = null where id;

  insert into public.audit_log (actor_id, action, details)
  values (p_actor, 'draw_reset', jsonb_build_object('deleted_assignments', v_deleted));

  return jsonb_build_object('ok', true, 'deleted', v_deleted);
end $$;

revoke all on function public.reset_draw(uuid) from public, anon, authenticated;
grant execute on function public.reset_draw(uuid) to service_role;
