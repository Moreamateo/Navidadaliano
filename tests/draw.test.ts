// Pruebas del algoritmo de sorteo. Ejecutar:  node --test tests/
// (Node 22.18+ ejecuta TypeScript directamente.)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkFeasibility,
  cryptoRandomInt,
  generateAssignment,
  validateAssignment,
  type Restriction,
} from "../supabase/functions/_shared/draw.ts";

const FAMILY = [
  "Mateo", "Dani", "Roberto", "Karina", "Flor", "Fede", "Josefa", "Macarena", "Marina", "Pri",
  "Melanie", "Alfredo", "Sofi", "Leila", "Silvana", "Juan", "Germán", "Juli", "Martín", "Sergio", "Nacho",
];
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const R = (g: string, r: string, reciprocal = true): Restriction => ({ giver_id: g, receiver_id: r, reciprocal });

function assertValid(people: string[], restrictions: Restriction[]) {
  const pairs = generateAssignment(people, restrictions);
  const v = validateAssignment(people, restrictions, pairs);
  assert.equal(v.valid, true, v.errors.join("\n"));
  // comprobaciones explícitas
  assert.equal(pairs.length, people.length, "todos tienen destinatario");
  assert.equal(new Set(pairs.map((p) => p.giver_id)).size, people.length, "dadores únicos");
  assert.equal(new Set(pairs.map((p) => p.receiver_id)).size, people.length, "nadie recibe dos regalos");
  for (const p of pairs) assert.notEqual(p.giver_id, p.receiver_id, "nadie se regala a sí mismo");
  for (const id of people) assert.ok(pairs.some((p) => p.receiver_id === id), `${id} recibe un regalo`);
  return pairs;
}

test("los 21 integrantes de la familia: 5000 sorteos válidos", () => {
  for (let i = 0; i < 5000; i++) assertValid(FAMILY, []);
});

test("cantidades de 3 a 80 participantes, 300 sorteos cada una", () => {
  for (let n = 3; n <= 80; n++) for (let i = 0; i < 300; i++) assertValid(ids(n), []);
});

test("menos de 3 participantes no se permite", () => {
  assert.equal(checkFeasibility([], []).reason, "NOT_ENOUGH_PARTICIPANTS");
  assert.equal(checkFeasibility(["a"], []).reason, "NOT_ENOUGH_PARTICIPANTS");
  assert.equal(checkFeasibility(["a", "b"], []).reason, "NOT_ENOUGH_PARTICIPANTS");
  assert.throws(() => generateAssignment(["a", "b"], []), /NOT_ENOUGH_PARTICIPANTS/);
});

test("ids duplicados se rechazan", () => {
  assert.equal(checkFeasibility(["a", "b", "a"], []).reason, "DUPLICATE_PARTICIPANTS");
});

test("restricciones recíprocas y unidireccionales se respetan siempre", () => {
  const restrictions = [
    R("Mateo", "Flor"), R("Karina", "Roberto"), R("Dani", "Fede", false), R("Juan", "Juli"),
    R("Martín", "Sergio"), R("Nacho", "Germán", false), R("Sofi", "Leila"), R("Pri", "Melanie"),
  ];
  for (let i = 0; i < 3000; i++) {
    const pairs = assertValid(FAMILY, restrictions);
    const has = (g: string, r: string) => pairs.some((p) => p.giver_id === g && p.receiver_id === r);
    assert.equal(has("Mateo", "Flor"), false);
    assert.equal(has("Flor", "Mateo"), false);
    assert.equal(has("Dani", "Fede"), false);
  }
});

test("una restricción unidireccional sí permite el sentido contrario", () => {
  let reverseSeen = false;
  for (let i = 0; i < 3000 && !reverseSeen; i++) {
    const pairs = assertValid(ids(4), [R("p1", "p2", false)]);
    reverseSeen = pairs.some((p) => p.giver_id === "p2" && p.receiver_id === "p1");
  }
  assert.equal(reverseSeen, true);
});

test("muchas restricciones (cada uno solo puede regalar a 2 personas) siguen resolviéndose", () => {
  const people = ids(21);
  const restrictions: Restriction[] = [];
  for (let i = 0; i < 21; i++) {
    for (let j = 0; j < 21; j++) {
      if (i === j) continue;
      const allowed = j === (i + 1) % 21 || j === (i + 5) % 21;
      if (!allowed) restrictions.push(R(people[i], people[j], false));
    }
  }
  for (let i = 0; i < 50; i++) assertValid(people, restrictions);
});

test("sin combinación válida: se informa y no se genera nada", () => {
  // Con 3 personas, p1 no puede regalar ni a p2 ni a p3
  const blocked = checkFeasibility(ids(3), [R("p1", "p2", false), R("p1", "p3", false)]);
  assert.equal(blocked.feasible, false);
  assert.equal(blocked.reason, "PARTICIPANT_WITHOUT_OPTIONS");
  assert.deepEqual(blocked.blocked, ["p1"]);

  // Grafo sin emparejamiento perfecto: p1 y p2 solo pueden regalarle a p3
  const people = ids(4);
  const r = [R("p1", "p2", false), R("p1", "p4", false), R("p2", "p1", false), R("p2", "p4", false)];
  const res = checkFeasibility(people, r);
  assert.equal(res.feasible, false);
  assert.equal(res.reason, "NO_VALID_COMBINATION");
  assert.throws(() => generateAssignment(people, r), /NO_VALID_COMBINATION/);

  // 3 personas con una restricción recíproca: imposible
  assert.equal(checkFeasibility(ids(3), [R("p1", "p2")]).feasible, false);
});

test("distribución uniforme: con 4 personas aparecen los 9 desarreglos por igual", () => {
  const counts = new Map<string, number>();
  const N = 45000;
  for (let i = 0; i < N; i++) {
    const key = generateAssignment(ids(4), []).map((p) => p.receiver_id).join(",");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  assert.equal(counts.size, 9, "existen exactamente 9 desarreglos de 4 elementos");
  for (const c of counts.values()) {
    assert.ok(Math.abs(c / N - 1 / 9) < 0.01, `frecuencia ${c / N} lejos de 1/9`);
  }
});

test("el validador detecta asignaciones incorrectas", () => {
  const p = ids(3);
  assert.equal(validateAssignment(p, [], [
    { giver_id: "p1", receiver_id: "p1" }, { giver_id: "p2", receiver_id: "p3" }, { giver_id: "p3", receiver_id: "p2" },
  ]).valid, false);
  assert.equal(validateAssignment(p, [], [
    { giver_id: "p1", receiver_id: "p2" }, { giver_id: "p2", receiver_id: "p2" }, { giver_id: "p3", receiver_id: "p1" },
  ]).valid, false);
  assert.equal(validateAssignment(p, [], [
    { giver_id: "p1", receiver_id: "p2" }, { giver_id: "p2", receiver_id: "p3" },
  ]).valid, false);
  assert.equal(validateAssignment(p, [R("p1", "p2")], [
    { giver_id: "p1", receiver_id: "p2" }, { giver_id: "p2", receiver_id: "p3" }, { giver_id: "p3", receiver_id: "p1" },
  ]).valid, false);
});

test("cryptoRandomInt queda dentro del rango", () => {
  for (let i = 0; i < 10000; i++) {
    const v = cryptoRandomInt(7);
    assert.ok(v >= 0 && v < 7 && Number.isInteger(v));
  }
});
