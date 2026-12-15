-- =====================================================================
-- Crear el ADMINISTRADOR (ejecutar en Supabase → SQL Editor)
--
-- Paso previo: Authentication → Users → "Add user" → "Create new user"
--   · Email: el correo del administrador
--   · Password: una contraseña fuerte
--   · Marcar "Auto Confirm User"
-- Luego reemplazá el correo de abajo y ejecutá este script.
-- =====================================================================

insert into public.admin_users (user_id, note)
select id, 'Administrador principal'
from auth.users
where email = 'CORREO-DEL-ADMIN@ejemplo.com'   -- ← CAMBIAR
on conflict (user_id) do nothing;

-- Verificación: debe devolver 1 fila
select u.email, a.created_at
from public.admin_users a
join auth.users u on u.id = a.user_id;

-- ---------------------------------------------------------------------
-- OPCIONAL: si el administrador TAMBIÉN participa (ej.: Mateo), primero
-- registrate como participante desde la página y después ejecutá esto
-- para darle permisos de administración a esa misma cuenta:
-- ---------------------------------------------------------------------
-- insert into public.admin_users (user_id, note)
-- select user_id, 'Participante y administrador'
-- from public.participants
-- where name = 'Mateo' and user_id is not null
-- on conflict (user_id) do nothing;
