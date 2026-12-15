-- =====================================================================
-- AMIGO INVISIBLE NAVIDAD 2026 FAMILIA ALIANO
-- 04 · Datos iniciales: configuración del sorteo + los 21 participantes
-- Es idempotente: se puede ejecutar más de una vez sin duplicar nada.
-- =====================================================================

insert into public.draw_settings (id, status, budget_currency, exchange_date)
values (true, 'open', 'ARS', date '2026-12-24')
on conflict (id) do nothing;

insert into public.participants (name, avatar, sort_order)
select v.name, v.avatar, v.sort_order
from (values
  ('Mateo',    'santa',       1),
  ('Dani',     'reindeer',    2),
  ('Roberto',  'nutcracker',  3),
  ('Karina',   'mrs_claus',   4),
  ('Flor',     'angel',       5),
  ('Fede',     'snowman',     6),
  ('Josefa',   'owl',         7),
  ('Macarena', 'elf',         8),
  ('Marina',   'penguin',     9),
  ('Pri',      'gingerbread', 10),
  ('Melanie',  'fox',         11),
  ('Alfredo',  'polar_bear',  12),
  ('Sofi',     'star',        13),
  ('Leila',    'reindeer',    14),
  ('Silvana',  'angel',       15),
  ('Juan',     'snowman',     16),
  ('Germán',   'nutcracker',  17),
  ('Juli',     'penguin',     18),
  ('Martín',   'elf',         19),
  ('Sergio',   'santa',       20),
  ('Nacho',    'gingerbread', 21)
) as v(name, avatar, sort_order)
where not exists (select 1 from public.participants p where lower(p.name) = lower(v.name));

-- Verificación rápida (debe devolver 21)
-- select count(*) from public.participants;
