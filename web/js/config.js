// =====================================================================
// Configuración pública del frontend.
// Completá SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY con los datos de TU
// proyecto (Supabase → Project Settings → API Keys).
//
// ✅ La clave "publishable" (sb_publishable_...) — o la legacy "anon" — es
//    PÚBLICA por diseño: está protegida por las políticas RLS.
// ⛔ NUNCA pongas aquí la clave secreta (sb_secret_...) ni la service_role.
// =====================================================================
export const CONFIG = Object.freeze({
  SUPABASE_URL: "",              // ej: "https://abcdefghijkl.supabase.co"
  SUPABASE_PUBLISHABLE_KEY: "",  // ej: "sb_publishable_xxxxxxxxxxxxxxxx"

  // Dominio interno de las cuentas (no se envían correos). Debe coincidir
  // con AUTH_EMAIL_DOMAIN en supabase/functions/_shared/supabase.ts
  AUTH_EMAIL_DOMAIN: "familia-aliano.app",

  APP_NAME: "AMIGO INVISIBLE NAVIDAD 2026 FAMILIA ALIANO",
  // Hora local del dispositivo
  CHRISTMAS: new Date(2026, 11, 25, 0, 0, 0),
});

export const isConfigured = () =>
  /^https:\/\/.+/.test(CONFIG.SUPABASE_URL) && CONFIG.SUPABASE_PUBLISHABLE_KEY.length > 20;
