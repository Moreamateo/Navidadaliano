// Se muestra cuando todavía no se configuró Supabase en js/config.js
export default {
  title: "Configuración pendiente",
  render() {
    return `
      <div class="container container--narrow setup">
        <div class="panel panel--glow">
          <div class="center"><div class="empty__ico">🔧</div>
          <h1 class="gold-text">Falta conectar la base de datos</h1></div>
          <p>La aplicación está lista, pero todavía no se configuró el proyecto de Supabase.
          El administrador tiene que completar el archivo <span class="kbd">web/js/config.js</span>:</p>
          <pre>SUPABASE_URL: "https://TU-PROYECTO.supabase.co",
SUPABASE_PUBLISHABLE_KEY: "sb_publishable_..."</pre>
          <p class="muted">Los pasos completos están en el archivo <b>README.md</b> del proyecto
          (crear tablas, políticas RLS, Edge Functions, administrador y códigos).</p>
          <div class="callout callout--red"><span aria-hidden="true">⛔</span>
          <div>Nunca pongas la clave secreta (<span class="kbd">sb_secret_…</span> o <span class="kbd">service_role</span>) en el frontend.</div></div>
          <div class="btn-row btn-row--center" style="margin-top:20px"><a class="btn btn--ghost" href="#/">← Volver</a></div>
        </div>
      </div>`;
  },
};
