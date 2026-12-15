// =====================================================================
// Personajes navideños ilustrados en SVG (originales, sin archivos externos)
// Cada uno trae sus colores de fondo para tarjetas y perfiles.
// =====================================================================

const SKIN = "#f6cfae";
const SKIN_SHADE = "#e9b48f";

const eyes = (y = 52, dx = 9, cx = 50, r = 3.4) => `
  <ellipse cx="${cx - dx}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="#2a1a12"/>
  <ellipse cx="${cx + dx}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="#2a1a12"/>
  <circle cx="${cx - dx + 1.1}" cy="${y - 1.3}" r="1.1" fill="#fff"/>
  <circle cx="${cx + dx + 1.1}" cy="${y - 1.3}" r="1.1" fill="#fff"/>`;
const cheeks = (y = 60, dx = 15, cx = 50) => `
  <ellipse cx="${cx - dx}" cy="${y}" rx="4.2" ry="2.8" fill="#ff7b8c" opacity=".55"/>
  <ellipse cx="${cx + dx}" cy="${y}" rx="4.2" ry="2.8" fill="#ff7b8c" opacity=".55"/>`;
const smile = (y = 61, w = 6, cx = 50, color = "#7a2a1f") =>
  `<path d="M${cx - w} ${y} Q${cx} ${y + w * 0.9} ${cx + w} ${y}" stroke="${color}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;

export const AVATARS = {
  santa: {
    label: "Papá Noel", a1: "#c81d36", a2: "#5c0715", s1: "#c81d36", s2: "#3b0510",
    svg: `
      <path d="M22 44 Q30 14 58 16 Q80 18 86 40 L90 46 Z" fill="#d61f3a"/>
      <path d="M58 16 Q82 10 88 30" stroke="#b0142b" stroke-width="6" fill="none"/>
      <circle cx="88" cy="32" r="7" fill="#fff"/>
      <circle cx="50" cy="56" r="21" fill="${SKIN}"/>
      <path d="M24 60 Q22 90 50 94 Q78 90 76 60 Q70 76 50 76 Q30 76 24 60Z" fill="#fff"/>
      <path d="M36 70 Q43 64 50 69 Q57 64 64 70 Q57 74 50 71 Q43 74 36 70Z" fill="#f2f2f2"/>
      <rect x="20" y="38" width="62" height="12" rx="6" fill="#fff"/>
      ${eyes(54)} ${cheeks(62, 14)}
      <circle cx="50" cy="61" r="3.6" fill="#f09a8a"/>`,
  },
  mrs_claus: {
    label: "Mamá Noel", a1: "#e0566b", a2: "#6d0b1c", s1: "#ff8fa0", s2: "#7a1023",
    svg: `
      <circle cx="30" cy="34" r="11" fill="#f4f4f4"/><circle cx="70" cy="34" r="11" fill="#f4f4f4"/>
      <circle cx="50" cy="55" r="23" fill="${SKIN}"/>
      <path d="M27 50 Q28 26 50 26 Q72 26 73 50 Q64 36 50 37 Q36 36 27 50Z" fill="#f4f4f4"/>
      <path d="M33 30 Q50 14 67 30 Q50 25 33 30Z" fill="#d61f3a"/>
      <circle cx="50" cy="20" r="4.5" fill="#fff"/>
      <circle cx="41" cy="54" r="6.5" fill="none" stroke="#c9932c" stroke-width="2"/>
      <circle cx="59" cy="54" r="6.5" fill="none" stroke="#c9932c" stroke-width="2"/>
      <path d="M47.5 54 h5" stroke="#c9932c" stroke-width="2"/>
      ${eyes(54, 9, 50, 2.6)} ${cheeks(64, 15)} ${smile(66, 6)}`,
  },
  reindeer: {
    label: "Reno", a1: "#2b7a57", a2: "#0a2e1f", s1: "#3a8f68", s2: "#0b3324",
    svg: `
      <path d="M32 34 L22 14 M26 24 L14 20 M24 18 L28 8" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path d="M68 34 L78 14 M74 24 L86 20 M76 18 L72 8" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round" fill="none"/>
      <ellipse cx="27" cy="44" rx="9" ry="5" fill="#a86f3c" transform="rotate(-25 27 44)"/>
      <ellipse cx="73" cy="44" rx="9" ry="5" fill="#a86f3c" transform="rotate(25 73 44)"/>
      <ellipse cx="50" cy="56" rx="22" ry="25" fill="#b97a43"/>
      <ellipse cx="50" cy="70" rx="15" ry="11" fill="#e8c095"/>
      ${eyes(52, 9)}
      <circle cx="50" cy="66" r="7" fill="#e3162f"/><circle cx="48" cy="64" r="2.2" fill="#fff" opacity=".8"/>
      ${smile(75, 5, 50, "#6b3a16")}`,
  },
  snowman: {
    label: "Muñeco de nieve", a1: "#3d6f9e", a2: "#0d2238", s1: "#5b8fc2", s2: "#0f2a45",
    svg: `
      <circle cx="50" cy="60" r="25" fill="#fdfdfd"/>
      <ellipse cx="44" cy="52" rx="15" ry="12" fill="#fff" opacity=".9"/>
      <rect x="30" y="31" width="40" height="6" rx="3" fill="#1b1b1b"/>
      <rect x="36" y="10" width="28" height="23" rx="3" fill="#1b1b1b"/>
      <rect x="36" y="25" width="28" height="5" fill="#d61f3a"/>
      <circle cx="41" cy="54" r="3" fill="#1b1b1b"/><circle cx="59" cy="54" r="3" fill="#1b1b1b"/>
      <path d="M50 59 L66 63 L50 64Z" fill="#ff8a2a"/>
      <circle cx="40" cy="70" r="1.8" fill="#1b1b1b"/><circle cx="45" cy="73" r="1.8" fill="#1b1b1b"/>
      <circle cx="50" cy="74" r="1.8" fill="#1b1b1b"/><circle cx="55" cy="73" r="1.8" fill="#1b1b1b"/><circle cx="60" cy="70" r="1.8" fill="#1b1b1b"/>
      <path d="M26 84 Q50 92 74 84 L74 96 L26 96Z" fill="#2fae72"/>`,
  },
  elf: {
    label: "Duende", a1: "#33a36b", a2: "#0b3d2a", s1: "#4cc98a", s2: "#0b3d2a",
    svg: `
      <path d="M22 54 L10 40 L28 48Z" fill="${SKIN_SHADE}"/><path d="M78 54 L90 40 L72 48Z" fill="${SKIN_SHADE}"/>
      <circle cx="50" cy="58" r="22" fill="${SKIN}"/>
      <path d="M26 46 Q40 4 80 12 Q60 18 74 46Z" fill="#1f9a5c"/>
      <circle cx="82" cy="12" r="6" fill="#f6c453"/>
      <rect x="24" y="42" width="52" height="9" rx="4.5" fill="#d61f3a"/>
      <path d="M38 33 l3 4 l3 -4 M52 28 l3 4 l3 -4" stroke="#f6c453" stroke-width="2" fill="none"/>
      ${eyes(58)} ${cheeks(66, 14)} ${smile(67, 7)}`,
  },
  gingerbread: {
    label: "Galletita de jengibre", a1: "#b0662c", a2: "#4a2208", s1: "#c9853f", s2: "#4a2208",
    svg: `
      <circle cx="50" cy="52" r="30" fill="#b86a2c"/>
      <circle cx="50" cy="52" r="26" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="5 4" opacity=".95"/>
      <circle cx="40" cy="47" r="4" fill="#fff"/><circle cx="60" cy="47" r="4" fill="#fff"/>
      <circle cx="40" cy="47" r="2.2" fill="#2a1408"/><circle cx="60" cy="47" r="2.2" fill="#2a1408"/>
      <ellipse cx="33" cy="58" rx="4.5" ry="3" fill="#ff6b7d" opacity=".8"/><ellipse cx="67" cy="58" rx="4.5" ry="3" fill="#ff6b7d" opacity=".8"/>
      <path d="M40 60 Q50 70 60 60" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="50" cy="88" r="3.4" fill="#e02b43"/>
      <path d="M44 20 Q50 14 56 20" stroke="#2fae72" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  },
  penguin: {
    label: "Pingüino", a1: "#2e5d8c", a2: "#0a1a2c", s1: "#4f86bd", s2: "#0a1a2c",
    svg: `
      <ellipse cx="50" cy="58" rx="27" ry="29" fill="#1e2530"/>
      <path d="M50 44 Q34 34 30 54 Q30 78 50 82 Q70 78 70 54 Q66 34 50 44Z" fill="#fff"/>
      <path d="M26 34 Q50 6 74 34 Z" fill="#d61f3a"/>
      <rect x="24" y="30" width="52" height="9" rx="4.5" fill="#fff"/>
      <circle cx="50" cy="10" r="6" fill="#fff"/>
      ${eyes(55, 8, 50, 3)}
      <path d="M44 62 L56 62 L50 70Z" fill="#ff9d2a"/>
      ${cheeks(64, 15)}`,
  },
  polar_bear: {
    label: "Oso polar", a1: "#5ea3c7", a2: "#0e2c3d", s1: "#8cc7e6", s2: "#123a4f",
    svg: `
      <circle cx="28" cy="32" r="10" fill="#f3f6f8"/><circle cx="72" cy="32" r="10" fill="#f3f6f8"/>
      <circle cx="28" cy="32" r="5" fill="#dde6ec"/><circle cx="72" cy="32" r="5" fill="#dde6ec"/>
      <circle cx="50" cy="56" r="27" fill="#f8fafc"/>
      <ellipse cx="50" cy="66" rx="13" ry="10" fill="#e9eef2"/>
      ${eyes(52, 10, 50, 3)}
      <ellipse cx="50" cy="62" rx="5.5" ry="4" fill="#1d1d1d"/>
      ${smile(70, 5, 50, "#333")}
      <path d="M24 84 Q50 94 76 84 L78 98 L22 98Z" fill="#d61f3a"/>
      <path d="M30 86 L30 98 M40 89 L40 98 M60 89 L60 98 M70 86 L70 98" stroke="#fff" stroke-width="2" opacity=".7"/>`,
  },
  angel: {
    label: "Ángel", a1: "#d9b45a", a2: "#5a3f0c", s1: "#ffe7a3", s2: "#6b4a10",
    svg: `
      <path d="M22 60 Q4 40 14 26 Q24 40 34 50Z" fill="#fff" opacity=".9"/>
      <path d="M78 60 Q96 40 86 26 Q76 40 66 50Z" fill="#fff" opacity=".9"/>
      <ellipse cx="50" cy="17" rx="17" ry="5" fill="none" stroke="#ffd24a" stroke-width="3.5"/>
      <circle cx="50" cy="56" r="22" fill="${SKIN}"/>
      <path d="M27 56 Q24 30 50 30 Q76 30 73 56 Q72 42 60 40 Q50 46 40 40 Q28 42 27 56Z" fill="#f2c14e"/>
      ${eyes(56, 8, 50, 2.8)} ${cheeks(63, 13)} ${smile(65, 5)}`,
  },
  owl: {
    label: "Búho", a1: "#7a5634", a2: "#2b1a0b", s1: "#9b7048", s2: "#2b1a0b",
    svg: `
      <ellipse cx="50" cy="60" rx="30" ry="30" fill="#8a5f38"/>
      <path d="M22 40 L28 22 L38 36Z M78 40 L72 22 L62 36Z" fill="#8a5f38"/>
      <circle cx="38" cy="54" r="12" fill="#f3e3c3"/><circle cx="62" cy="54" r="12" fill="#f3e3c3"/>
      <circle cx="38" cy="54" r="7" fill="#f6c453"/><circle cx="62" cy="54" r="7" fill="#f6c453"/>
      <circle cx="38" cy="54" r="4" fill="#1d1208"/><circle cx="62" cy="54" r="4" fill="#1d1208"/>
      <circle cx="39.5" cy="52.5" r="1.4" fill="#fff"/><circle cx="63.5" cy="52.5" r="1.4" fill="#fff"/>
      <path d="M46 64 L54 64 L50 72Z" fill="#ff9d2a"/>
      <path d="M34 78 q4 -4 8 0 q4 -4 8 0 q4 -4 8 0 q4 -4 8 0" stroke="#6b4527" stroke-width="2" fill="none"/>
      <path d="M30 26 Q50 2 72 24Z" fill="#d61f3a"/><rect x="28" y="22" width="46" height="7" rx="3.5" fill="#fff"/>`,
  },
  fox: {
    label: "Zorrito", a1: "#d86a28", a2: "#5a2306", s1: "#f0893f", s2: "#5a2306",
    svg: `
      <path d="M20 22 L36 40 L26 50Z M80 22 L64 40 L74 50Z" fill="#e2702b"/>
      <path d="M24 30 L33 41 L28 46Z M76 30 L67 41 L72 46Z" fill="#2a1408"/>
      <path d="M50 88 Q20 70 22 46 Q34 32 50 34 Q66 32 78 46 Q80 70 50 88Z" fill="#ef7f34"/>
      <path d="M50 88 Q30 76 28 60 Q40 66 50 62 Q60 66 72 60 Q70 76 50 88Z" fill="#fff6ea"/>
      ${eyes(54, 11, 50, 3)}
      <ellipse cx="50" cy="70" rx="4.5" ry="3.4" fill="#2a1408"/>
      <path d="M30 86 Q50 98 70 86 L72 98 L28 98Z" fill="#2fae72"/>`,
  },
  nutcracker: {
    label: "Cascanueces", a1: "#2147a8", a2: "#0a1640", s1: "#3b67d6", s2: "#0a1640",
    svg: `
      <rect x="30" y="6" width="40" height="30" rx="4" fill="#d61f3a"/>
      <rect x="30" y="28" width="40" height="6" fill="#f6c453"/>
      <path d="M44 6 L50 0 L56 6" fill="#f6c453"/>
      <rect x="32" y="34" width="36" height="40" rx="8" fill="${SKIN}"/>
      <path d="M30 40 Q26 62 32 70 L32 40Z M70 40 Q74 62 68 70 L68 40Z" fill="#1d1d1d"/>
      ${eyes(48, 8, 50, 2.8)}
      <ellipse cx="38" cy="56" rx="4" ry="2.6" fill="#ff7b8c" opacity=".7"/><ellipse cx="62" cy="56" rx="4" ry="2.6" fill="#ff7b8c" opacity=".7"/>
      <path d="M36 60 Q43 55 50 60 Q57 55 64 60 Q57 64 50 62 Q43 64 36 60Z" fill="#fff"/>
      <rect x="40" y="64" width="20" height="8" rx="2" fill="#fff"/><path d="M45 64 v8 M50 64 v8 M55 64 v8" stroke="#ccc"/>
      <rect x="28" y="76" width="44" height="24" rx="6" fill="#d61f3a"/>
      <path d="M50 76 V100" stroke="#f6c453" stroke-width="3"/>`,
  },
  star: {
    label: "Estrellita", a1: "#3a2a7a", a2: "#0e0826", s1: "#5b45b8", s2: "#0e0826",
    svg: `
      <path d="M50 8 L61 37 L92 38 L68 57 L77 88 L50 70 L23 88 L32 57 L8 38 L39 37Z" fill="#ffd24a" stroke="#e6a817" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M50 14 L58 37 L50 33Z" fill="#fff" opacity=".45"/>
      ${eyes(50, 8, 50, 3)} ${cheeks(58, 13)} ${smile(59, 5)}`,
  },
};

export const AVATAR_KEYS = Object.keys(AVATARS);

export function avatarInfo(key) {
  return AVATARS[key] ?? AVATARS.santa;
}

/** HTML de un avatar circular. `size` es una clase opcional (avatar--xl / --sm). */
export function avatarHtml(key, { cls = "", label = "" } = {}) {
  const a = avatarInfo(key);
  const aria = String(label || a.label).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<span class="avatar ${cls}" style="--a1:${a.a1};--a2:${a.a2}" role="img" aria-label="${aria}">
    <svg viewBox="0 0 100 100" aria-hidden="true">${a.svg}</svg></span>`;
}
