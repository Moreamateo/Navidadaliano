// =====================================================================
// Algoritmo del sorteo — AMIGO INVISIBLE NAVIDAD 2026 FAMILIA ALIANO
//
// Genera UNA única asignación global que es una permutación sin puntos
// fijos (derangement) y que además respeta las restricciones:
//   · nadie se regala a sí mismo
//   · cada persona tiene exactamente un destinatario
//   · cada destinatario es único (nadie recibe dos regalos)
//   · todos reciben exactamente un regalo
//   · se respetan las restricciones (directas y recíprocas)
//
// Estrategia:
//   1. Factibilidad: se busca un emparejamiento perfecto en el grafo
//      bipartito dador → receptor permitido (algoritmo de Kuhn). Si no
//      existe, NO hay combinación válida y se informa.
//   2. Muestreo uniforme por rechazo: permutación aleatoria (Fisher–Yates
//      con crypto.getRandomValues) hasta encontrar una válida. Cada
//      asignación válida tiene exactamente la misma probabilidad.
//   3. Respaldo (si hay muchísimas restricciones): búsqueda aleatoria con
//      retroceso y heurística MRV, garantizada a terminar porque el paso 1
//      ya probó que existe solución.
//
// Este archivo es TypeScript "borrable" (solo anotaciones de tipos), así se
// ejecuta igual en Deno (Edge Functions) y en Node (pruebas automáticas).
// =====================================================================

export interface Restriction {
  giver_id: string;
  receiver_id: string;
  reciprocal: boolean;
}

export interface Pair {
  giver_id: string;
  receiver_id: string;
}

export interface Feasibility {
  feasible: boolean;
  reason?: "NOT_ENOUGH_PARTICIPANTS" | "DUPLICATE_PARTICIPANTS" | "PARTICIPANT_WITHOUT_OPTIONS" | "NO_VALID_COMBINATION";
  blocked?: string[];
}

export type RandomInt = (maxExclusive: number) => number;

export const MIN_PARTICIPANTS = 3;

/** Entero aleatorio criptográficamente seguro en [0, maxExclusive), sin sesgo. */
export function cryptoRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) throw new Error("maxExclusive inválido");
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % maxExclusive;
  }
}

function shuffle<T>(items: T[], rand: RandomInt): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

/** Conjunto de pares prohibidos "dador→receptor" (incluye la versión recíproca). */
export function forbiddenSet(restrictions: Restriction[]): Set<string> {
  const set = new Set<string>();
  for (const r of restrictions) {
    set.add(r.giver_id + ">" + r.receiver_id);
    if (r.reciprocal) set.add(r.receiver_id + ">" + r.giver_id);
  }
  return set;
}

export function isAllowed(giver: string, receiver: string, forbidden: Set<string>): boolean {
  return giver !== receiver && !forbidden.has(giver + ">" + receiver);
}

function allowedMap(ids: string[], forbidden: Set<string>): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const g of ids) map.set(g, ids.filter((r) => isAllowed(g, r, forbidden)));
  return map;
}

/** Emparejamiento perfecto (Kuhn). Devuelve dador→receptor o null si no existe. */
function perfectMatching(ids: string[], allowed: Map<string, string[]>, rand?: RandomInt): Map<string, string> | null {
  const receiverOwner = new Map<string, string>();
  const order = rand ? shuffle(ids, rand) : ids;

  const tryAssign = (giver: string, seen: Set<string>): boolean => {
    const options = rand ? shuffle(allowed.get(giver) ?? [], rand) : allowed.get(giver) ?? [];
    for (const r of options) {
      if (seen.has(r)) continue;
      seen.add(r);
      const owner = receiverOwner.get(r);
      if (owner === undefined || tryAssign(owner, seen)) {
        receiverOwner.set(r, giver);
        return true;
      }
    }
    return false;
  };

  for (const g of order) {
    if (!tryAssign(g, new Set<string>())) return null;
  }
  const result = new Map<string, string>();
  for (const [r, g] of receiverOwner) result.set(g, r);
  return result;
}

/** Comprueba si existe al menos una asignación válida. */
export function checkFeasibility(ids: string[], restrictions: Restriction[]): Feasibility {
  if (new Set(ids).size !== ids.length) return { feasible: false, reason: "DUPLICATE_PARTICIPANTS" };
  if (ids.length < MIN_PARTICIPANTS) return { feasible: false, reason: "NOT_ENOUGH_PARTICIPANTS" };
  const forbidden = forbiddenSet(restrictions);
  const allowed = allowedMap(ids, forbidden);

  const noGiveOptions = ids.filter((g) => (allowed.get(g) ?? []).length === 0);
  const noReceiveOptions = ids.filter((r) => !ids.some((g) => isAllowed(g, r, forbidden)));
  const blocked = Array.from(new Set([...noGiveOptions, ...noReceiveOptions]));
  if (blocked.length > 0) return { feasible: false, reason: "PARTICIPANT_WITHOUT_OPTIONS", blocked };

  if (!perfectMatching(ids, allowed)) return { feasible: false, reason: "NO_VALID_COMBINATION" };
  return { feasible: true };
}

/** Verificación independiente de una asignación completa. */
export function validateAssignment(ids: string[], restrictions: Restriction[], pairs: Pair[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const idSet = new Set(ids);
  const forbidden = forbiddenSet(restrictions);
  const givers = new Set<string>();
  const receivers = new Set<string>();

  if (pairs.length !== ids.length) errors.push(`Cantidad de pares (${pairs.length}) distinta de participantes (${ids.length})`);
  for (const p of pairs) {
    if (!idSet.has(p.giver_id)) errors.push(`Dador desconocido: ${p.giver_id}`);
    if (!idSet.has(p.receiver_id)) errors.push(`Receptor desconocido: ${p.receiver_id}`);
    if (givers.has(p.giver_id)) errors.push(`Dador repetido: ${p.giver_id}`);
    if (receivers.has(p.receiver_id)) errors.push(`Receptor repetido: ${p.receiver_id}`);
    if (p.giver_id === p.receiver_id) errors.push(`Autoasignación: ${p.giver_id}`);
    else if (forbidden.has(p.giver_id + ">" + p.receiver_id)) errors.push(`Restricción violada: ${p.giver_id} → ${p.receiver_id}`);
    givers.add(p.giver_id);
    receivers.add(p.receiver_id);
  }
  for (const id of ids) {
    if (!givers.has(id)) errors.push(`Sin destinatario: ${id}`);
    if (!receivers.has(id)) errors.push(`Sin regalo: ${id}`);
  }
  return { valid: errors.length === 0, errors };
}

function backtrack(ids: string[], allowed: Map<string, string[]>, rand: RandomInt, maxSteps: number): Map<string, string> | null {
  const used = new Set<string>();
  const result = new Map<string, string>();
  let steps = 0;

  const solve = (): boolean => {
    if (result.size === ids.length) return true;
    if (++steps > maxSteps) return false;
    // MRV: el dador con menos opciones libres primero
    let best: string | null = null;
    let bestOpts: string[] = [];
    for (const g of ids) {
      if (result.has(g)) continue;
      const opts = (allowed.get(g) ?? []).filter((r) => !used.has(r));
      if (best === null || opts.length < bestOpts.length) {
        best = g;
        bestOpts = opts;
        if (opts.length === 0) return false;
      }
    }
    for (const r of shuffle(bestOpts, rand)) {
      result.set(best as string, r);
      used.add(r);
      if (solve()) return true;
      result.delete(best as string);
      used.delete(r);
    }
    return false;
  };
  return solve() ? result : null;
}

/**
 * Genera la asignación global. Lanza un Error con el código de motivo si no
 * existe ninguna combinación válida (no se debe guardar nada en ese caso).
 */
export function generateAssignment(
  ids: string[],
  restrictions: Restriction[],
  rand: RandomInt = cryptoRandomInt,
  options: { maxRejectionTries?: number } = {},
): Pair[] {
  const feas = checkFeasibility(ids, restrictions);
  if (!feas.feasible) throw new Error(feas.reason ?? "NO_VALID_COMBINATION");

  const forbidden = forbiddenSet(restrictions);
  const maxTries = options.maxRejectionTries ?? 5000;
  let mapping: Map<string, string> | null = null;

  // 2) Muestreo uniforme por rechazo
  for (let t = 0; t < maxTries && !mapping; t++) {
    const perm = shuffle(ids, rand);
    let ok = true;
    for (let i = 0; i < ids.length; i++) {
      if (!isAllowed(ids[i], perm[i], forbidden)) { ok = false; break; }
    }
    if (ok) {
      mapping = new Map<string, string>();
      for (let i = 0; i < ids.length; i++) mapping.set(ids[i], perm[i]);
    }
  }

  // 3) Respaldo: retroceso aleatorio + emparejamiento aleatorio como último recurso
  if (!mapping) {
    const allowed = allowedMap(ids, forbidden);
    for (let attempt = 0; attempt < 20 && !mapping; attempt++) mapping = backtrack(ids, allowed, rand, 200000);
    if (!mapping) mapping = perfectMatching(ids, allowed, rand);
  }
  if (!mapping) throw new Error("NO_VALID_COMBINATION");

  const pairs: Pair[] = ids.map((g) => ({ giver_id: g, receiver_id: mapping!.get(g) as string }));
  const check = validateAssignment(ids, restrictions, pairs);
  if (!check.valid) throw new Error("INTERNAL_VALIDATION_FAILED: " + check.errors.join("; "));
  return pairs;
}
