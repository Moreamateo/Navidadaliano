-- =====================================================================
-- Verificaciones rápidas (Supabase → SQL Editor). Solo lectura.
-- =====================================================================

-- 1) Deben ser 21 participantes
select count(*) as participantes from public.participants;

-- 2) RLS activado en todas las tablas (rowsecurity = true en todas)
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;

-- 3) Ninguna política expone assignments, invitations ni draw_restrictions (debe dar 0 filas)
select tablename, policyname
from pg_policies
where schemaname = 'public'
  and tablename in ('assignments', 'invitations', 'draw_restrictions', 'rate_limits', 'audit_log');

-- 4) Privilegios de anon/authenticated sobre las tablas secretas (debe dar 0 filas)
select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('assignments', 'invitations', 'draw_restrictions', 'rate_limits', 'audit_log')
  and grantee in ('anon', 'authenticated');

-- 5) Estado del sorteo
select status, budget_amount, budget_currency, exchange_date, drawn_at from public.draw_settings;

-- 6) Después del sorteo: verificación matemática (todas deben dar TRUE)
select
  (select count(*) from public.assignments) = (select count(*) from public.participants)       as todos_tienen_destinatario,
  (select count(distinct receiver_id) from public.assignments) = (select count(*) from public.participants) as todos_reciben_uno,
  not exists (select 1 from public.assignments where giver_id = receiver_id)                    as nadie_se_regala_a_si_mismo,
  not exists (
    select 1 from public.assignments a join public.draw_restrictions r
      on (r.giver_id = a.giver_id and r.receiver_id = a.receiver_id)
      or (r.reciprocal and r.giver_id = a.receiver_id and r.receiver_id = a.giver_id)
  )                                                                                              as restricciones_respetadas;
