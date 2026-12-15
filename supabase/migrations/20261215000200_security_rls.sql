-- =====================================================================
-- AMIGO INVISIBLE NAVIDAD 2026 FAMILIA ALIANO
-- 02 · Seguridad: funciones auxiliares, privilegios y políticas RLS
-- =====================================================================

-- ---------------------------------------------------------------------
-- Funciones auxiliares (security definer, search_path fijo)
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()));
$$;

create or replace function public.my_participant_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.participants where user_id = (select auth.uid());
$$;

-- Solo cuentas vinculadas a un participante (o administradores) ven datos.
-- Así, aunque alguien lograra crear una cuenta suelta, no vería nada.
create or replace function public.is_family_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.participants where user_id = (select auth.uid()))
      or exists (select 1 from public.admin_users where user_id = (select auth.uid()));
$$;

-- Lista mínima y pública para las pantallas de ingreso/registro:
-- solo id, nombre, avatar, orden y si ya está registrado. Nada más.
create or replace function public.public_participants()
returns table (id uuid, name text, avatar text, sort_order integer, is_registered boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.avatar, p.sort_order, (p.user_id is not null)
  from public.participants p
  order by p.sort_order, p.name;
$$;

-- ---------------------------------------------------------------------
-- Privilegios: se parte de CERO y se concede solo lo necesario
-- ---------------------------------------------------------------------
revoke all on table
  public.participants, public.invitations, public.wishlists, public.draw_settings,
  public.draw_restrictions, public.assignments, public.admin_users,
  public.rate_limits, public.audit_log
from anon, authenticated;

grant all on table
  public.participants, public.invitations, public.wishlists, public.draw_settings,
  public.draw_restrictions, public.assignments, public.admin_users,
  public.rate_limits, public.audit_log
to service_role;

-- participants: lectura para la familia; cada uno edita SOLO sus campos personales
grant select on public.participants to authenticated;
grant update (avatar, bio, birthday, favorite_tradition) on public.participants to authenticated;

-- wishlists: lectura para la familia; cada uno edita SOLO la suya
grant select on public.wishlists to authenticated;
grant update (likes, dislikes, gift_ideas, clothing_sizes, favorite_colors,
              hobbies, preferences, extra_info) on public.wishlists to authenticated;

-- draw_settings: lectura (presupuesto, fecha, estado)
grant select on public.draw_settings to authenticated;

-- admin_users: cada uno puede ver solo si él mismo es admin
grant select on public.admin_users to authenticated;

-- assignments, invitations, draw_restrictions, rate_limits, audit_log:
-- SIN privilegios para anon/authenticated. Solo el backend (service_role).

-- Funciones
revoke all on function public.is_admin(), public.my_participant_id(),
  public.is_family_member(), public.public_participants() from public;
grant execute on function public.is_admin(), public.my_participant_id(),
  public.is_family_member() to authenticated, service_role;
grant execute on function public.public_participants() to anon, authenticated, service_role;

revoke all on function public.tg_set_updated_at(), public.tg_participant_create_wishlist(),
  public.tg_participant_registration(), public.tg_lock_after_draw() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- RLS activado en TODAS las tablas
-- ---------------------------------------------------------------------
alter table public.participants      enable row level security;
alter table public.invitations       enable row level security;
alter table public.wishlists         enable row level security;
alter table public.draw_settings     enable row level security;
alter table public.draw_restrictions enable row level security;
alter table public.assignments       enable row level security;
alter table public.admin_users       enable row level security;
alter table public.rate_limits       enable row level security;
alter table public.audit_log         enable row level security;

-- participants
drop policy if exists participants_select_family on public.participants;
create policy participants_select_family on public.participants
  for select to authenticated
  using ((select public.is_family_member()));

drop policy if exists participants_update_own on public.participants;
create policy participants_update_own on public.participants
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- wishlists
drop policy if exists wishlists_select_family on public.wishlists;
create policy wishlists_select_family on public.wishlists
  for select to authenticated
  using ((select public.is_family_member()));

drop policy if exists wishlists_update_own on public.wishlists;
create policy wishlists_update_own on public.wishlists
  for update to authenticated
  using (participant_id = (select public.my_participant_id()))
  with check (participant_id = (select public.my_participant_id()));

-- draw_settings
drop policy if exists draw_settings_select_family on public.draw_settings;
create policy draw_settings_select_family on public.draw_settings
  for select to authenticated
  using ((select public.is_family_member()));

-- admin_users: solo la propia fila
drop policy if exists admin_users_select_self on public.admin_users;
create policy admin_users_select_self on public.admin_users
  for select to authenticated
  using (user_id = (select auth.uid()));

-- assignments / invitations / draw_restrictions / rate_limits / audit_log:
-- RLS activo y NINGUNA política → acceso denegado para anon y authenticated.
