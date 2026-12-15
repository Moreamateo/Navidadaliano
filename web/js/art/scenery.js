// =====================================================================
// Escenografía SVG: árbol de Navidad animado y regalos decorativos
// =====================================================================

/** Árbol con guirnaldas, adornos y luces que titilan, y estrella giratoria. */
export function treeSvg() {
  const lights = [];
  const colors = ["#ff3b55", "#ffd24a", "#4fe0a0", "#6fd0ff", "#ffffff", "#ff9a3d"];
  // Luces distribuidas sobre las guirnaldas (curvas)
  const rows = [
    { y: 92, x1: 104, x2: 156, n: 4 },
    { y: 142, x1: 86, x2: 178, n: 6 },
    { y: 196, x1: 66, x2: 196, n: 8 },
    { y: 252, x1: 48, x2: 214, n: 9 },
    { y: 306, x1: 34, x2: 228, n: 10 },
  ];
  let k = 0;
  for (const r of rows) {
    for (let i = 0; i < r.n; i++) {
      const t = (i + 0.5) / r.n;
      const x = r.x1 + (r.x2 - r.x1) * t;
      const y = r.y + Math.sin(t * Math.PI) * 14;
      const c = colors[k % colors.length];
      lights.push(`<circle class="tl" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="${c}" style="--d:${((k * 0.29) % 2).toFixed(2)}s;--c:${c}"/>`);
      k++;
    }
  }
  const ornaments = [
    [118, 118, "#e02b43"], [150, 168, "#f6c453"], [96, 222, "#f6c453"], [170, 232, "#e02b43"],
    [130, 276, "#4fc3ff"], [70, 286, "#e02b43"], [200, 290, "#f6c453"], [128, 196, "#ffffff"],
  ].map(([x, y, c], i) => `
    <g class="orn" style="--d:${i * 0.4}s">
      <line x1="${x}" y1="${y - 12}" x2="${x}" y2="${y - 7}" stroke="#c9932c" stroke-width="1.5"/>
      <circle cx="${x}" cy="${y}" r="8" fill="${c}"/>
      <circle cx="${x - 2.6}" cy="${y - 2.6}" r="2.4" fill="#fff" opacity=".7"/>
    </g>`).join("");

  return `
  <svg class="tree-svg" viewBox="0 0 262 400" role="img" aria-label="Árbol de Navidad animado">
    <defs>
      <linearGradient id="tg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f8f5c"/><stop offset="1" stop-color="#08452c"/></linearGradient>
      <linearGradient id="tg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#23a067"/><stop offset="1" stop-color="#0a5234"/></linearGradient>
      <radialGradient id="starGlow"><stop offset="0" stop-color="#fff6c8" stop-opacity="1"/><stop offset="1" stop-color="#ffd24a" stop-opacity="0"/></radialGradient>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <rect x="114" y="330" width="34" height="44" rx="4" fill="#6b3d1c"/>
    <rect x="114" y="330" width="12" height="44" fill="#7d4a24"/>
    <path d="M131 52 L60 150 L92 150 L40 226 L76 226 L22 312 L240 312 L186 226 L222 226 L170 150 L202 150 Z" fill="url(#tg1)"/>
    <path d="M131 52 L60 150 L92 150 L40 226 L76 226 L22 312 L131 312 Z" fill="url(#tg2)" opacity=".7"/>
    <g fill="none" stroke="#f6c453" stroke-width="2.5" opacity=".85" stroke-linecap="round">
      <path d="M104 92 Q130 112 156 92"/><path d="M86 142 Q132 170 178 142"/>
      <path d="M66 196 Q131 230 196 196"/><path d="M48 252 Q131 290 214 252"/><path d="M34 306 Q131 340 228 306"/>
    </g>
    ${ornaments}
    <g filter="url(#glow)">${lights.join("")}</g>
    <g class="tree-star" transform="translate(131 44)">
      <circle r="34" fill="url(#starGlow)" class="star-halo"/>
      <g class="star-rays" stroke="#ffe28a" stroke-width="2" opacity=".7">
        <line y1="-30" y2="-44"/><line y1="30" y2="44"/><line x1="-30" x2="-44"/><line x1="30" x2="44"/>
        <line x1="-22" y1="-22" x2="-31" y2="-31"/><line x1="22" y1="22" x2="31" y2="31"/>
        <line x1="22" y1="-22" x2="31" y2="-31"/><line x1="-22" y1="22" x2="-31" y2="31"/>
      </g>
      <path d="M0 -22 L6.5 -7 L22 -6.5 L10 4 L14 20 L0 11 L-14 20 L-10 4 L-22 -6.5 L-6.5 -7Z" fill="#ffd24a" stroke="#fff3c4" stroke-width="1.5"/>
    </g>
    <style>
      .tree-svg .tl { animation: tl 1.8s ease-in-out infinite; animation-delay: var(--d); }
      @keyframes tl { 0%,100% { opacity: 1; } 50% { opacity: .25; } }
      .tree-svg .orn { transform-box: fill-box; transform-origin: 50% 0; animation: orn 3.4s ease-in-out infinite; animation-delay: var(--d); }
      @keyframes orn { 0%,100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg); } }
      .tree-svg .star-rays { animation: rays-spin 12s linear infinite; }
      @keyframes rays-spin { to { transform: rotate(360deg); } }
      .tree-svg .star-halo { animation: halo 2.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
      @keyframes halo { 0%,100% { transform: scale(1); opacity: .9; } 50% { transform: scale(1.25); opacity: .5; } }
    </style>
  </svg>`;
}

/** Regalo decorativo SVG. */
export function giftSvg(box = "#e02b43", ribbon = "#f6c453", shade = "#9e1027") {
  return `
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <rect x="12" y="40" width="76" height="54" rx="6" fill="${box}"/>
    <rect x="12" y="40" width="76" height="54" rx="6" fill="${shade}" opacity=".35" clip-path="inset(0 0 0 50%)"/>
    <rect x="6" y="30" width="88" height="16" rx="5" fill="${box}"/>
    <rect x="44" y="30" width="12" height="64" fill="${ribbon}"/>
    <path d="M50 30 Q30 8 24 20 Q20 30 50 30Z M50 30 Q70 8 76 20 Q80 30 50 30Z" fill="${ribbon}"/>
    <circle cx="50" cy="30" r="5" fill="${ribbon}"/>
    <rect x="14" y="48" width="8" height="40" rx="4" fill="#fff" opacity=".18"/>
  </svg>`;
}

/** Regalos flotantes alrededor de una escena. */
export function floatingGifts(layout) {
  const palette = [
    ["#e02b43", "#f6c453", "#9e1027"], ["#14704a", "#ffd97a", "#08452c"], ["#f6c453", "#e02b43", "#b8841f"],
    ["#2b5fd9", "#ffffff", "#163a8c"], ["#ffffff", "#e02b43", "#d9d9d9"], ["#8a2be2", "#f6c453", "#5a1a96"],
  ];
  return layout.map(([left, top, size, rot, dur, delay], i) => {
    const [a, b, c] = palette[i % palette.length];
    return `<div class="float" style="left:${left}%;top:${top}%;width:${size}%;--r:${rot}deg;--t:${dur}s;--dl:${delay}s">${giftSvg(a, b, c)}</div>`;
  }).join("");
}
