// Cliente de Supabase para el navegador (clave PUBLICABLE, protegida por RLS).
// La librería se carga solo si el proyecto está configurado.
import { CONFIG, isConfigured } from "../config.js";

const SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

let client = null;
if (isConfigured()) {
  const { createClient } = await import(SUPABASE_JS);
  client = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: "aliano-navidad-2026-auth",
    },
  });
}

export const supabase = client;
