// ═══════════════════════════════════════════════════════════════
// Tech & Chic — tarjeta de producto reutilizable (Inicio, Tienda,
// relacionados). Toda la tarjeta lleva a la página del producto.
// Una sola acción: "Agregar" (o "Elegir opciones" si hay varios
// colores). La cantidad se elige en la ficha o en el carrito.
// ═══════════════════════════════════════════════════════════════
import { addToCart } from './cart-state.js';
import { toast, priceHtml, productImg, imgOrPlaceholder, escapeHtml } from './modals.js';
import { productHref } from './route.js';
import { icon } from './icons.js';
import { cajaPrecioRol } from './role-prices.js';

/**
 * Crea el elemento de una tarjeta de producto. Imagen cuadrada fija,
 * marca, nombre (máximo 2 líneas), precio y una acción. Solo una
 * insignia: -X% tiene prioridad sobre HOT.
 */
export function productCard(prod) {
  const card = document.createElement('article');
  card.className = 'tc-card tc-fade-in';
  const colors = prod.colors || [];
  const href = productHref(prod.code);
  const hasOptions = colors.length > 1;

  const badge = prod.discountPct > 0
    ? `<span class="tc-badge-promo">-${prod.discountPct}%</span>`
    : prod.hot ? `<span class="tc-badge-hot">${icon('flame', 'h-3 w-3')}Hot</span>` : '';

  card.innerHTML = `
    <div class="relative aspect-square overflow-hidden bg-[#0c0b0e]">
      ${badge}
      ${imgOrPlaceholder(productImg(prod), 'h-full w-full object-cover', prod.name)}
    </div>
    <div class="flex flex-1 flex-col gap-1 p-3 sm:p-4">
      <p class="truncate text-xs uppercase tracking-wider text-violet-300">${escapeHtml(prod.brand || '')}</p>
      <a href="${href}" class="tc-card-link line-clamp-2 text-sm font-semibold leading-snug text-neutral-100 transition-colors hover:text-fuchsia-300">${escapeHtml(prod.name)}</a>
      ${hasOptions ? `
        <div class="mt-1 flex items-center gap-1" aria-label="Colores disponibles">
          ${colors.slice(0, 5).map(c => `<span class="inline-block h-3 w-3 rounded-full border border-white/20" title="${escapeHtml(c.name)}" style="background:${c.hex || '#666'}"></span>`).join('')}
          ${colors.length > 5 ? `<span class="text-xs text-neutral-400">+${colors.length - 5}</span>` : ''}
        </div>` : ''}
      <div class="mt-1 whitespace-nowrap">${priceHtml(prod, { size: 'text-base sm:text-lg' })}</div>
      <div class="mt-auto pt-2">
        <button type="button" data-add class="tc-btn-primary relative z-10 w-full !py-2 !text-sm">
          ${hasOptions ? 'Elegir opciones' : `${icon('cart', 'h-4 w-4')}Agregar`}
        </button>
      </div>
    </div>`;

  card.querySelector('[data-add]').parentElement.before(cajaPrecioRol(prod.code));

  card.querySelector('[data-add]').addEventListener('click', () => {
    // con varios colores, se elige en la página del producto
    if (hasOptions) { location.hash = href; return; }
    addToCart(prod.code, 1, colors[0]?.name || '');
    toast(`${prod.name} agregado al carrito`, 'success');
  });

  return card;
}
