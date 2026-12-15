// Definición y presentación de los campos de la lista de deseos
import { esc } from "../../lib/ui.js";

export const WISH_META = [
  { key: "gift_ideas", ico: "🎁", label: "Ideas de regalos", hint: "Cosas que te encantaría recibir (una por línea)." },
  { key: "likes", ico: "💚", label: "Cosas que me gustan", hint: "Comidas, marcas, estilos, temas que te encantan…" },
  { key: "dislikes", ico: "🚫", label: "Cosas que NO me gustan", hint: "Para que nadie se equivoque 😉" },
  { key: "clothing_sizes", ico: "👕", label: "Talles de ropa", hint: "Remera, pantalón, calzado, etc." },
  { key: "favorite_colors", ico: "🎨", label: "Colores favoritos", hint: "Los que más usás o te gustan." },
  { key: "hobbies", ico: "🎸", label: "Hobbies", hint: "Lo que hacés en tu tiempo libre." },
  { key: "preferences", ico: "⭐", label: "Preferencias", hint: "Alergias, estilo, lo que preferís (experiencias, cosas útiles…)." },
  { key: "extra_info", ico: "📝", label: "Información adicional", hint: "Cualquier otra pista para tu amigo invisible." },
];

export function wishCardsHtml(wishlist = {}) {
  return `<div class="wish-grid">
    ${WISH_META.map((m, i) => {
      const v = (wishlist[m.key] || "").trim();
      return `<article class="wish-card" data-reveal style="--delay:${i * 50}ms">
        <h3><span aria-hidden="true">${m.ico}</span>${esc(m.label)}</h3>
        <p class="${v ? "" : "is-empty"}">${v ? esc(v) : "Todavía no completó esta parte."}</p>
      </article>`;
    }).join("")}
  </div>`;
}
