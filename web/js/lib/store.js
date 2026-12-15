// Estado global de la sesión
import { supabase } from "./supabase.js";
import { loadIdentity } from "./api.js";

export const state = {
  session: null,
  user: null,
  me: null,        // participante vinculado (o null si es solo administrador)
  isAdmin: false,
};

export async function refreshIdentity() {
  if (!supabase) return state;
  const { data } = await supabase.auth.getSession();
  state.session = data.session;
  state.user = data.session?.user ?? null;
  if (state.user) {
    const { me, isAdmin } = await loadIdentity(state.user.id);
    state.me = me;
    state.isAdmin = isAdmin;
  } else {
    state.me = null;
    state.isAdmin = false;
  }
  return state;
}

export function clearIdentity() {
  state.session = null;
  state.user = null;
  state.me = null;
  state.isAdmin = false;
}
