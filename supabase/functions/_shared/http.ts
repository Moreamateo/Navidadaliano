// Utilidades HTTP compartidas por las Edge Functions.

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "*")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowOrigin = ALLOWED_ORIGINS.includes("*")
    ? "*"
    : ALLOWED_ORIGINS.includes(origin)
    ? origin
    : ALLOWED_ORIGINS[0] ?? "null";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

export class HttpError extends Error {
  status: number;
  code: string;
  extra?: Record<string, unknown>;
  constructor(status: number, code: string, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function json(req: Request, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(req),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Envuelve un handler: CORS, solo POST, JSON y manejo uniforme de errores. */
export function serve(handler: (req: Request, body: Record<string, unknown>) => Promise<unknown>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
    if (req.method !== "POST") return json(req, { error: "METHOD_NOT_ALLOWED", message: "Método no permitido" }, 405);
    try {
      const text = await req.text();
      if (text.length > 50_000) throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Petición demasiado grande");
      let body: Record<string, unknown> = {};
      if (text) {
        try {
          const parsed = JSON.parse(text);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed;
          else throw new Error();
        } catch {
          throw new HttpError(400, "INVALID_JSON", "El cuerpo de la petición no es JSON válido");
        }
      }
      const result = await handler(req, body);
      return json(req, result ?? { ok: true });
    } catch (err) {
      if (err instanceof HttpError) {
        return json(req, { error: err.code, message: err.message, ...(err.extra ?? {}) }, err.status);
      }
      console.error("Unhandled error:", err);
      return json(req, { error: "INTERNAL_ERROR", message: "Error interno del servidor" }, 500);
    }
  });
}

// ---------------- validación de datos ----------------

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuid(value: unknown, field: string): string {
  if (typeof value !== "string" || !UUID_RE.test(value)) {
    throw new HttpError(400, "INVALID_INPUT", `Campo inválido: ${field}`);
  }
  return value.toLowerCase();
}

export function str(value: unknown, field: string, opts: { min?: number; max: number; trim?: boolean; optional?: boolean }): string {
  if (value === undefined || value === null) {
    if (opts.optional) return "";
    throw new HttpError(400, "INVALID_INPUT", `Falta el campo: ${field}`);
  }
  if (typeof value !== "string") throw new HttpError(400, "INVALID_INPUT", `Campo inválido: ${field}`);
  const v = opts.trim === false ? value : value.trim().replace(/\s+/g, " ");
  if (v.length < (opts.min ?? 0) || v.length > opts.max) {
    throw new HttpError(400, "INVALID_INPUT", `Longitud inválida en ${field} (entre ${opts.min ?? 0} y ${opts.max} caracteres)`);
  }
  return v;
}

export function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  ).slice(0, 64);
}
