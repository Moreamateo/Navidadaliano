// =====================================================================
// Pruebas de la BASE DE DATOS sobre un PostgreSQL real (PGlite, Postgres
// compilado a WebAssembly). Ejecuta las 4 migraciones tal cual y verifica:
// seed, RLS, privilegios, vinculación de cuentas, sorteo atómico, bloqueo
// de doble sorteo, restricciones, reinicio y límite de intentos.
//
//   cd tests/db && npm install && npm test
// =====================================================================
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { generateAssignment, validateAssignment } from "../../supabase/functions/_shared/draw.ts";

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, "../../supabase/migrations");
const FAMILY = [
  "Mateo", "Dani", "Roberto", "Karina", "Flor", "Fede", "Josefa", "Macarena", "Marina", "Pri",
  "Melanie", "Alfredo", "Sofi", "Leila", "Silvana", "Juan", "Germán", "Juli", "Martín", "Sergio", "Nacho",
];

let db: PGlite;
const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const STRANGER = "33333333-3333-4333-8333-333333333333";
const ADMIN = "44444444-4444-4444-8444-444444444444";

// Entorno mínimo equivalente al de Supabase (roles, auth.users, auth.uid())
const SUPABASE_PRELUDE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

async function as<T>(role: "anon" | "authenticated" | "service_role", uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${role}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? ""]);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role`);
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}
const q = async (sql: string, params: unknown[] = []) => (await db.query<any>(sql, params)).rows;
const denied = async (p: Promise<unknown>, re = /permission denied/) => assert.rejects(p, re);
const ids = async () => (await q(`select id from public.participants order by sort_order`)).map((r) => r.id as string);

before(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_PRELUDE);
  for (const f of readdirSync(migrationsDir).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(migrationsDir, f), "utf8"));
  }
  await q(`insert into auth.users (id, email) values ($1,'a@x'),($2,'b@x'),($3,'c@x'),($4,'admin@x')`, [U1, U2, STRANGER, ADMIN]);
  await q(`insert into public.admin_users (user_id) values ($1)`, [ADMIN]);
});

test("seed: exactamente los 21 integrantes, sin duplicados, con su lista de deseos", async () => {
  const rows = await q(`select name from public.participants order by sort_order`);
  assert.deepEqual(rows.map((r) => r.name), FAMILY);
  // idempotente
  await db.exec(readFileSync(join(migrationsDir, "20261215000400_seed_participants.sql"), "utf8"));
  assert.equal((await q(`select count(*)::int c from public.participants`))[0].c, 21);
  assert.equal((await q(`select count(*)::int c from public.wishlists`))[0].c, 21);
  await assert.rejects(q(`insert into public.participants (name) values ('mateo')`), /duplicate key/);
});

test("anon: no lee tablas, solo la lista mínima pública", async () => {
  await as("anon", null, async () => {
    await denied(q(`select * from public.participants`));
    await denied(q(`select * from public.assignments`));
    await denied(q(`select * from public.wishlists`));
    await denied(q(`select * from public.invitations`));
    const pub = await q(`select * from public.public_participants()`);
    assert.equal(pub.length, 21);
    assert.deepEqual(Object.keys(pub[0]).sort(), ["avatar", "id", "is_registered", "name", "sort_order"]);
    await denied(q(`select public.perform_draw('[]'::jsonb, null)`));
    await denied(q(`select public.link_participant_account(gen_random_uuid(), gen_random_uuid())`));
  });
});

test("vinculación de cuentas: una persona = una cuenta, sin duplicados", async () => {
  const [p1, p2] = await ids();
  await as("service_role", null, async () => {
    assert.equal((await q(`select public.link_participant_account($1,$2) ok`, [p1, U1]))[0].ok, true);
    assert.equal((await q(`select public.link_participant_account($1,$2) ok`, [p1, U2]))[0].ok, false, "p1 ya tiene cuenta");
    assert.equal((await q(`select public.link_participant_account($1,$2) ok`, [p2, U1]))[0].ok, false, "U1 ya está vinculado");
    assert.equal((await q(`select public.link_participant_account($1,$2) ok`, [p2, U2]))[0].ok, true);
  });
  const reg = await q(`select name, registered_at from public.participants where user_id is not null order by sort_order`);
  assert.deepEqual(reg.map((r) => r.name), ["Mateo", "Dani"]);
  assert.ok(reg[0].registered_at);
});

test("cuenta suelta (no es de la familia): no ve nada", async () => {
  await as("authenticated", STRANGER, async () => {
    assert.equal((await q(`select * from public.participants`)).length, 0);
    assert.equal((await q(`select * from public.wishlists`)).length, 0);
    assert.equal((await q(`select * from public.draw_settings`)).length, 0);
  });
});

test("participante: ve la familia, edita SOLO lo suyo y no toca nada sensible", async () => {
  const [p1, p2] = await ids();
  await as("authenticated", U1, async () => {
    assert.equal((await q(`select id from public.participants`)).length, 21);
    assert.equal((await q(`select public.my_participant_id() id`))[0].id, p1);
    assert.equal((await q(`select public.is_admin() a`))[0].a, false);

    assert.equal((await q(`update public.participants set bio='Hola' where id=$1 returning id`, [p1])).length, 1);
    assert.equal((await q(`update public.participants set bio='hackeo' where id=$1 returning id`, [p2])).length, 0, "no edita a otro");
    await denied(q(`update public.participants set name='Otro' where id=$1`, [p1]));
    await denied(q(`update public.participants set user_id=$2 where id=$1`, [p2, U1]));
    await denied(q(`insert into public.participants (name) values ('Intruso')`));
    await denied(q(`delete from public.participants where id=$1`, [p2]));

    assert.equal((await q(`update public.wishlists set likes='chocolate' where participant_id=$1 returning 1`, [p1])).length, 1);
    assert.equal((await q(`update public.wishlists set likes='x' where participant_id=$1 returning 1`, [p2])).length, 0);
    assert.equal((await q(`select * from public.wishlists`)).length, 21, "las listas de deseos se pueden consultar");

    await denied(q(`select * from public.assignments`));
    await denied(q(`select * from public.invitations`));
    await denied(q(`select * from public.draw_restrictions`));
    await denied(q(`select * from public.audit_log`));
    await denied(q(`update public.draw_settings set status='completed'`));
    await denied(q(`select public.perform_draw('[]'::jsonb, null)`));
    await denied(q(`select public.reset_draw(null)`));
    await denied(q(`select public.check_rate_limit('x', 1, 60)`));
    assert.equal((await q(`select * from public.admin_users`)).length, 0, "no ve la lista de administradores");
  });
  assert.equal((await q(`select bio from public.participants where id=$1`, [p2]))[0].bio, "");
});

test("administrador: is_admin() verdadero y ve su fila", async () => {
  await as("authenticated", ADMIN, async () => {
    assert.equal((await q(`select public.is_admin() a`))[0].a, true);
    assert.equal((await q(`select * from public.admin_users`)).length, 1);
    await denied(q(`select * from public.assignments`)); // ni el admin por la API: solo por la Edge Function
  });
});

const perform = (pairs: unknown) =>
  as("service_role", null, () => q(`select public.perform_draw($1::jsonb, null) r`, [JSON.stringify(pairs)]));
const count = async () => (await q(`select count(*)::int c from public.assignments`))[0].c;

test("sorteo inválido: la base lo rechaza y no guarda NADA", async () => {
  const people = await ids();
  const ok = generateAssignment(people, []);
  const self = ok.map((p, i) => (i === 0 ? { giver_id: p.giver_id, receiver_id: p.giver_id } : p));
  const dupReceiver = ok.map((p, i) => (i === 1 ? { ...p, receiver_id: ok[0].receiver_id } : p));
  const missing = ok.slice(1);

  await assert.rejects(perform(self), /SELF_ASSIGNMENT|NOT_A_PERMUTATION/);
  await assert.rejects(perform(dupReceiver), /NOT_A_PERMUTATION/);
  await assert.rejects(perform(missing), /PAIR_COUNT_MISMATCH/);
  await assert.rejects(perform({ hola: 1 }), /INVALID_PAIRS/);
  assert.equal(await count(), 0);

  // restricción recíproca violada
  const v = ok[0];
  await q(`insert into public.draw_restrictions (giver_id, receiver_id, reciprocal) values ($1,$2,true)`, [v.receiver_id, v.giver_id]);
  await assert.rejects(perform(ok), /RESTRICTION_VIOLATED/);
  assert.equal(await count(), 0);
  assert.equal((await q(`select status from public.draw_settings`))[0].status, "open");
  await q(`delete from public.draw_restrictions`);
});

test("sorteo válido de los 21: atómico, permanente y no se puede repetir", async () => {
  const people = await ids();
  await q(`insert into public.draw_restrictions (giver_id, receiver_id, reciprocal) values ($1,$2,true)`, [people[0], people[4]]);
  const restrictions = (await q(`select giver_id, receiver_id, reciprocal from public.draw_restrictions`)) as any[];
  const pairs = generateAssignment(people, restrictions);
  const res = await perform(pairs);
  assert.equal(res[0].r.participants, 21);

  const saved = (await q(`select giver_id, receiver_id from public.assignments`)) as any[];
  assert.equal(saved.length, 21);
  assert.equal(validateAssignment(people, restrictions, saved).valid, true);
  assert.equal(new Set(saved.map((s) => s.receiver_id)).size, 21, "nadie recibe dos regalos");
  assert.ok(saved.every((s) => s.giver_id !== s.receiver_id), "nadie se regala a sí mismo");
  assert.equal((await q(`select status from public.draw_settings`))[0].status, "completed");

  // segundo sorteo (doble clic, otra pestaña, otro admin…) → rechazado
  await assert.rejects(perform(generateAssignment(people, restrictions)), /DRAW_ALREADY_DONE/);
  assert.equal(await count(), 21);

  // después del sorteo: participantes y restricciones bloqueados
  await assert.rejects(q(`insert into public.participants (name) values ('Nuevo')`), /DRAW_LOCKED/);
  await assert.rejects(q(`delete from public.participants where id=$1`, [people[3]]), /DRAW_LOCKED/);
  await assert.rejects(q(`delete from public.draw_restrictions`), /DRAW_LOCKED/);
  // la tabla impide duplicados aunque alguien saltee la función
  await assert.rejects(q(`insert into public.assignments (giver_id, receiver_id) values ($1,$2)`, [people[0], people[1]]), /duplicate key/);
});

test("reinicio: borra asignaciones, reabre y permite un sorteo nuevo", async () => {
  const r = await as("service_role", null, () => q(`select public.reset_draw(null) r`));
  assert.equal(r[0].r.deleted, 21);
  assert.equal(await count(), 0);
  assert.equal((await q(`select status from public.draw_settings`))[0].status, "open");
  await q(`insert into public.participants (name) values ('Prueba Temporal')`);
  await q(`delete from public.participants where name='Prueba Temporal'`);
  const people = await ids();
  const restrictions = (await q(`select giver_id, receiver_id, reciprocal from public.draw_restrictions`)) as any[];
  await perform(generateAssignment(people, restrictions));
  assert.equal(await count(), 21);
  await as("service_role", null, () => q(`select public.reset_draw(null)`));
});

test("sorteos con distintas cantidades de participantes (3 a 25)", async () => {
  await q(`delete from public.draw_restrictions`);
  for (const n of [3, 4, 7, 12, 21, 25]) {
    // Cada tamaño se prueba dentro de una transacción que luego se revierte
    await db.exec("begin");
    const all = await ids();
    if (n < 21) await q(`delete from public.participants where id = any($1::uuid[])`, [all.slice(n)]);
    for (let i = 21; i < n; i++) await q(`insert into public.participants (name, sort_order) values ($1, $2)`, [`Extra ${i}`, 100 + i]);
    const people = await ids();
    assert.equal(people.length, n);
    await perform(generateAssignment(people, []));
    const saved = (await q(`select giver_id, receiver_id from public.assignments`)) as any[];
    assert.equal(saved.length, n);
    assert.equal(validateAssignment(people, [], saved).valid, true);
    await db.exec("rollback");
  }
  assert.equal((await q(`select count(*)::int c from public.participants`))[0].c, 21);
  assert.equal(await count(), 0);
});

test("límite de intentos de registro", async () => {
  await as("service_role", null, async () => {
    const results: boolean[] = [];
    for (let i = 0; i < 5; i++) results.push((await q(`select public.check_rate_limit('register:test', 3, 900) ok`))[0].ok);
    assert.deepEqual(results, [true, true, true, false, false]);
  });
});
