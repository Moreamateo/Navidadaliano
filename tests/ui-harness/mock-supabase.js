// [PRUEBA] Cliente de Supabase simulado (sesión guardada en sessionStorage)
const KEY = "arnes-sesion";
const listeners = [];
export const supabase = {
  auth: {
    async getSession() {
      const s = sessionStorage.getItem(KEY);
      return { data: { session: s ? JSON.parse(s) : null } };
    },
    onAuthStateChange(fn) { listeners.push(fn); return { data: { subscription: { unsubscribe() {} } } }; },
    async signOut() { sessionStorage.removeItem(KEY); listeners.forEach((f) => f("SIGNED_OUT", null)); },
    _signIn(userId) {
      const session = { access_token: "x", user: { id: userId, email: "arnes@prueba" } };
      sessionStorage.setItem(KEY, JSON.stringify(session));
      listeners.forEach((f) => f("SIGNED_IN", session));
    },
  },
};
