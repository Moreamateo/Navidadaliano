export default {
  title: "Página no encontrada",
  render({ state }) {
    return `
      <div class="notfound">
        <div class="notfound__big gold-text">404</div>
        <h2>¡Este regalo se perdió en el trineo! 🛷</h2>
        <p class="muted">La página que buscás no existe.</p>
        <a class="btn btn--gold" href="#${state.session ? "/inicio" : "/"}">Volver al inicio</a>
      </div>`;
  },
};
