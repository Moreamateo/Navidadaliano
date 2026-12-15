-- =====================================================================
-- AMIGO INVISIBLE NAVIDAD 2026 FAMILIA ALIANO
-- 01 · Esquema de base de datos (tablas, relaciones, índices, triggers)
-- Ejecutar en orden: 0100 → 0200 → 0300 → 0400
-- =====================================================================

-- gen_random_uuid() es nativo desde PostgreSQL 13: no requiere extensiones.

-- ---------------------------------------------------------------------
-- Participantes (los 21 integrantes de la familia)
-- ---------------------------------------------------------------------
create table if not exists public.participants (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null
                     check (char_length(name) between 1 and 40 and name = btrim(name)),
  avatar             text not null default 'santa'
                     check (avatar ~ '^[a-z0-9_-]{1,30}$'),
  bio                text not null default '' check (char_length(bio) <= 600),
  birthday           date,
  favorite_tradition text not null default '' check (char_length(favorite_tradition) <= 300),
  sort_order         integer not null default 0,
  user_id            uuid unique references auth.users (id) on delete set null,
  registered_at      timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- No se permiten nombres duplicados (sin importar mayúsculas/minúsculas)
create unique index if not exists participants_name_unique_ci
  on public.participants (lower(name));
create index if not exists participants_sort_idx on public.participants (sort_order, name);

-- ---------------------------------------------------------------------
-- Códigos de invitación (solo se guarda el HASH HMAC, nunca el código)
-- ---------------------------------------------------------------------
create table if not exists public.invitations (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  code_hash      text not null check (char_length(code_hash) = 64),
  created_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) on delete set null
);

-- ---------------------------------------------------------------------
-- Lista de deseos (una por participante)
-- ---------------------------------------------------------------------
create table if not exists public.wishlists (
  participant_id  uuid primary key references public.participants (id) on delete cascade,
  likes           text not null default '' check (char_length(likes) <= 1500),
  dislikes        text not null default '' check (char_length(dislikes) <= 1500),
  gift_ideas      text not null default '' check (char_length(gift_ideas) <= 1500),
  clothing_sizes  text not null default '' check (char_length(clothing_sizes) <= 1500),
  favorite_colors text not null default '' check (char_length(favorite_colors) <= 1500),
  hobbies         text not null default '' check (char_length(hobbies) <= 1500),
  preferences     text not null default '' check (char_length(preferences) <= 1500),
  extra_info      text not null default '' check (char_length(extra_info) <= 1500),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Configuración del sorteo (una sola fila)
-- ---------------------------------------------------------------------
create table if not exists public.draw_settings (
  id              boolean primary key default true check (id),
  status          text not null default 'open' check (status in ('open', 'completed')),
  budget_amount   numeric(12, 2) check (budget_amount is null or budget_amount >= 0),
  budget_currency text not null default 'ARS' check (budget_currency ~ '^[A-Z]{3}$'),
  exchange_date   date default date '2026-12-24',
  message         text not null default '' check (char_length(message) <= 500),
  drawn_at        timestamptz,
  drawn_by        uuid references auth.users (id) on delete set null,
  draw_count      integer not null default 0,
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Restricciones: giver_id NO puede regalarle a receiver_id.
-- reciprocal = true → tampoco receiver_id a giver_id.
-- ---------------------------------------------------------------------
create table if not exists public.draw_restrictions (
  id          uuid primary key default gen_random_uuid(),
  giver_id    uuid not null references public.participants (id) on delete cascade,
  receiver_id uuid not null references public.participants (id) on delete cascade,
  reciprocal  boolean not null default true,
  note        text not null default '' check (char_length(note) <= 200),
  created_at  timestamptz not null default now(),
  constraint draw_restrictions_not_self check (giver_id <> receiver_id),
  constraint draw_restrictions_unique unique (giver_id, receiver_id)
);
create index if not exists draw_restrictions_receiver_idx on public.draw_restrictions (receiver_id);

-- ---------------------------------------------------------------------
-- Asignaciones (RESULTADO SECRETO del sorteo)
-- Unicidad de dador y de receptor = permutación; check = sin puntos fijos.
-- ---------------------------------------------------------------------
create table if not exists public.assignments (
  id          uuid primary key default gen_random_uuid(),
  giver_id    uuid not null unique references public.participants (id) on delete restrict,
  receiver_id uuid not null unique references public.participants (id) on delete restrict,
  created_at  timestamptz not null default now(),
  revealed_at timestamptz,
  constraint assignments_not_self check (giver_id <> receiver_id)
);

-- ---------------------------------------------------------------------
-- Administradores
-- ---------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  note       text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Límite de intentos (registro) y auditoría
-- ---------------------------------------------------------------------
create table if not exists public.rate_limits (
  id         bigint generated always as identity primary key,
  bucket     text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limits_bucket_idx on public.rate_limits (bucket, created_at desc);

create table if not exists public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid,
  action     text not null,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

-- =====================================================================
-- Triggers
-- =====================================================================

create or replace function public.tg_set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists participants_updated_at on public.participants;
create trigger participants_updated_at before update on public.participants
  for each row execute function public.tg_set_updated_at();

drop trigger if exists wishlists_updated_at on public.wishlists;
create trigger wishlists_updated_at before update on public.wishlists
  for each row execute function public.tg_set_updated_at();

drop trigger if exists draw_settings_updated_at on public.draw_settings;
create trigger draw_settings_updated_at before update on public.draw_settings
  for each row execute function public.tg_set_updated_at();

-- Cada participante nuevo recibe automáticamente su lista de deseos vacía
create or replace function public.tg_participant_create_wishlist()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.wishlists (participant_id) values (new.id)
  on conflict (participant_id) do nothing;
  return new;
end $$;

drop trigger if exists participants_create_wishlist on public.participants;
create trigger participants_create_wishlist after insert on public.participants
  for each row execute function public.tg_participant_create_wishlist();

-- Si se desvincula la cuenta, se limpia la fecha de registro
create or replace function public.tg_participant_registration()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.user_id is null then
    new.registered_at := null;
  elsif old.user_id is distinct from new.user_id then
    new.registered_at := coalesce(new.registered_at, now());
  end if;
  return new;
end $$;

drop trigger if exists participants_registration on public.participants;
create trigger participants_registration before update of user_id on public.participants
  for each row execute function public.tg_participant_registration();

-- Una vez realizado el sorteo no se pueden agregar/eliminar participantes
-- ni modificar restricciones (hay que reiniciar el sorteo primero).
create or replace function public.tg_lock_after_draw()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.draw_settings where status = 'completed') then
    raise exception 'DRAW_LOCKED: el sorteo ya fue realizado' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists participants_lock_insert_delete on public.participants;
create trigger participants_lock_insert_delete before insert or delete on public.participants
  for each row execute function public.tg_lock_after_draw();

drop trigger if exists restrictions_lock on public.draw_restrictions;
create trigger restrictions_lock before insert or update or delete on public.draw_restrictions
  for each row execute function public.tg_lock_after_draw();
