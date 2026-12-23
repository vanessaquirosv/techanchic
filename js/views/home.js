// ═══════════════════════════════════════════════════════════════
// Tech & Chic — vista Inicio
// Guía de compra + artículos Hot + promociones (configurables
// desde el programa de administración vía catálogo publicado).
// ═══════════════════════════════════════════════════════════════
import { loadCatalog, catalogCategories, deptIcon } from '../catalog.js';
import { icon } from '../icons.js';
import { productCard } from '../product-card.js';
import { discountedPrice } from '../pricing.js';
import { fmtCRC } from '../tc-config.js';
import { escapeHtml, productImg, imgOrPlaceholder } from '../modals.js';
import { storeHref, productHref } from '../route.js';
import { syncInstallButtons } from '../pwa.js';
import { cajaPrecioRol } from '../role-prices.js';

const STEPS = [
  {
    icon: `<svg class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="m21 21-4.34-4.34M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"/></svg>`,
    title: '1 · Explora',
    text: 'Recorré los departamentos o usá el buscador y descubrí lo que te encanta.',
  },
  {
    icon: `<svg class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13 5.4 5M7 13l-2 5h14M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"/></svg>`,
    title: '2 · Agregá al carrito',
    text: 'Elegí color y cantidad. No necesitás crear una cuenta para comprar.',
  },
  {
    icon: `<svg class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 10h8m-8 4h5m-8.6 6.4L3 21l.6-3.4A9 9 0 1 1 7.4 20.4Z"/></svg>`,
    title: '3 · Ordená por WhatsApp o Instagram',
    text: 'Desde el carrito se genera tu mensaje automático con el código de tu compra.',
  },
  {
    icon: `<svg class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>`,
    title: '4 · Pagá por SINPE y recibí',
    text: 'Te confirmamos disponibilidad, te enviamos las instrucciones de SINPE y coordinamos la entrega en 1 a 2 días, sin contar domingos. Seguí tu compra con tu código en la pestaña Compras.',
  },
];

export async function renderHome(view) {
  view.innerHTML = `
    <div>
      <!-- Hero -->
      <section class="text-center pt-4 pb-6 sm:pt-6 sm:pb-8">
        <h1 class="font-serif text-3xl sm:text-5xl font-semibold leading-tight text-violet-300">
          Tecnología y accesorios, pagás por SINPE.
        </h1>
        <p class="mt-4 max-w-xl mx-auto text-neutral-300 leading-relaxed text-sm sm:text-base [text-wrap:balance]">
          Sin cuenta y sin tarjeta. Elegís lo que querés, nos escribís por WhatsApp o Instagram y pagás por SINPE.
        </p>
        <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a href="#/tienda" class="tc-btn-primary">Ver productos</a>
          <a href="#/compras" class="inline-flex min-h-[44px] items-center text-sm font-medium text-neutral-300 underline underline-offset-4 hover:text-fuchsia-300">Rastrear mi compra</a>
        </div>
      </section>

      <!-- Combos: protagonistas de Inicio -->
      <section id="homeCombos" class="pb-8 hidden">
        <div class="flex items-end justify-between gap-4">
          <div>
            <h2 class="tc-section-title flex items-center gap-2">${icon('sparkle', 'h-5 w-5')}<span>Combos de temporada</span></h2>
            <div class="tc-title-rule mt-2"></div>
          </div>
        </div>
        <p class="mt-3 text-sm text-neutral-400">Productos que van juntos, con precio de combo. Lo que ves es lo que pagás.</p>
        <div id="homeCombosGrid" class="mt-5 grid grid-cols-1 items-start gap-4 md:grid-cols-2"></div>
      </section>

      <!-- Barra de confianza (promesas confirmadas por el dueño) -->
      <section class="pb-8" aria-label="Cómo funciona la compra">
        <ul class="grid grid-cols-2 gap-2 text-sm font-medium text-neutral-200 sm:grid-cols-4 sm:gap-3">
          <li class="rounded-xl border border-violet-500/20 bg-violet-500/5 px-3 py-3 text-center"><span class="text-fuchsia-300" aria-hidden="true">✓ </span>Pagás por SINPE</li>
          <li class="rounded-xl border border-violet-500/20 bg-violet-500/5 px-3 py-3 text-center"><span class="text-fuchsia-300" aria-hidden="true">✓ </span>Sin cuenta para comprar</li>
          <li class="rounded-xl border border-violet-500/20 bg-violet-500/5 px-3 py-3 text-center"><span class="text-fuchsia-300" aria-hidden="true">✓ </span>Te confirmamos antes de cobrar</li>
          <li class="rounded-xl border border-violet-500/20 bg-violet-500/5 px-3 py-3 text-center"><span class="text-fuchsia-300" aria-hidden="true">✓ </span>Cambio si llega dañado</li>
        </ul>
      </section>

      <!-- Instalar como app (solo aparece si el teléfono lo permite) -->
      <section data-install class="hidden mb-6">
        <button type="button" class="tc-install-card w-full text-left">
          <img src="icons/icon-192.png" alt="" class="h-12 w-12 rounded-xl shrink-0" width="48" height="48">
          <span class="flex-1 min-w-0">
            <span class="block text-sm font-semibold text-white">Instalá Tech &amp; Chic en tu teléfono</span>
            <span class="block text-xs text-neutral-400 mt-0.5">Abrila como una app, directo desde tu pantalla de inicio.</span>
          </span>
          <span class="tc-btn-primary !px-4 !py-2 !text-xs shrink-0">Instalar</span>
        </button>
      </section>

      <!-- Departamentos -->
      <section id="homeDepts" class="py-4 hidden">
        <div class="flex items-end justify-between gap-4">
          <div>
            <h2 class="tc-section-title">Departamentos</h2>
            <div class="tc-title-rule mt-2"></div>
          </div>
          <a href="#/tienda" class="tc-btn-ghost inline-flex min-h-[44px] items-center shrink-0">Ver todo →</a>
        </div>
        <div id="homeDeptsGrid" class="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3"></div>
      </section>

      <!-- Hot -->
      <section id="homeHot" class="py-8 hidden">
        <div class="flex items-end justify-between gap-4">
          <div>
            <h2 class="tc-section-title flex items-center gap-2">${icon('flame', 'h-5 w-5')}<span>Lo más Hot</span></h2>
            <div class="tc-title-rule mt-2"></div>
          </div>
          <a href="#/tienda" class="tc-btn-ghost inline-flex min-h-[44px] items-center shrink-0">Ver todo →</a>
        </div>
        <div id="homeHotGrid" class="tc-rail mt-5 md:mt-6"></div>
      </section>

      <!-- Promociones -->
      <section id="homePromos" class="py-8 hidden">
        <div class="flex items-end justify-between gap-4">
          <div>
            <h2 class="tc-section-title">% Promociones</h2>
            <div class="tc-title-rule mt-2"></div>
          </div>
          <a href="#/tienda" class="tc-btn-ghost inline-flex min-h-[44px] items-center shrink-0">Ver todo →</a>
        </div>
        <div id="homePromosGrid" class="tc-rail mt-5 md:mt-6"></div>
      </section>

      <!-- Cómo comprar (compacto, al final) -->
      <section class="py-6">
        <h2 class="tc-section-title">¿Cómo comprar?</h2>
        <div class="tc-title-rule mt-2"></div>
        <ol class="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4">
          ${STEPS.map((s, i) => `
            <li class="flex gap-3">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-sm font-semibold text-violet-200" aria-hidden="true">${i + 1}</span>
              <div class="min-w-0">
                <h3 class="text-sm font-semibold leading-snug text-neutral-100">${s.title.replace(/^\d · /, '')}</h3>
                <p class="mt-1 text-xs leading-relaxed text-neutral-400">${s.text}</p>
              </div>
            </li>`).join('')}
        </ol>
        <div class="mt-6 rounded-xl border border-violet-500/20 bg-violet-500/5 p-4 text-sm leading-relaxed text-neutral-300">
          <p><span class="font-medium text-neutral-100">Dos formas de seguir tu compra:</span> rastreála con el código de tu compra, o creá una cuenta (opcional) para ver todas tus compras y comentar los productos que ya recibiste.</p>
        </div>
      </section>
    </div>`;

  syncInstallButtons(view);

  const cat = await loadCatalog();
  if (!view.isConnected) return;

  // Departamentos
  const depts = catalogCategories(cat);
  if (depts.length) {
    view.querySelector('#homeDepts').classList.remove('hidden');
    const count = (name) => cat.products.filter(p => !p.combo && p.category === name).length;
    view.querySelector('#homeDeptsGrid').innerHTML = depts.map(d => `
      <a href="${storeHref({ dep: d.name })}" class="tc-dept-tile tc-dept-row">
        <span class="tc-dept-icon" aria-hidden="true">${deptIcon(d.name, 'h-5 w-5')}</span>
        <span class="min-w-0">
          <span class="block truncate text-sm font-semibold leading-tight text-neutral-100">${escapeHtml(d.name)}</span>
          <span class="block text-xs text-neutral-400">${count(d.name)} ${count(d.name) === 1 ? 'producto' : 'productos'}</span>
        </span>
      </a>`).join('');
  }

  const byCode = (code) => cat.products.find(p => p.code === code);
  const home = cat.home || {};

  // Hot
  const hot = (home.hot || []).map(byCode).filter(Boolean);
  if (hot.length) {
    view.querySelector('#homeHot').classList.remove('hidden');
    const grid = view.querySelector('#homeHotGrid');
    hot.slice(0, 8).forEach(p => grid.appendChild(railItem(productCard(p))));
  }

  // Promos
  const promos = (home.promos || []).map(byCode).filter(p => p && p.discountPct > 0);
  if (promos.length) {
    view.querySelector('#homePromos').classList.remove('hidden');
    const grid = view.querySelector('#homePromosGrid');
    promos.slice(0, 8).forEach(p => grid.appendChild(railItem(productCard(p))));
  }

  // Combos (paquetes armados desde el admin)
  const combos = home.combos || [];
  if (combos.length) {
    view.querySelector('#homeCombos').classList.remove('hidden');
    const grid = view.querySelector('#homeCombosGrid');
    combos.forEach(combo => grid.appendChild(comboCard(combo, byCode)));
  }
}

/** Envuelve una tarjeta para el carrusel del celular (deslizable) y la cuadrícula del escritorio. */
function railItem(card) {
  const wrap = document.createElement('div');
  wrap.className = 'tc-rail-item';
  wrap.appendChild(card);
  return wrap;
}

/** Un producto dentro del combo: se despliega para ver foto, descripción y características. */
function comboItemHtml({ prod, qty }) {
  const desc = (prod.desc || '').trim();
  const specs = prod.specs || [];
  const brand = prod.brand && prod.brand.toUpperCase() !== 'GENERICA' ? prod.brand : '';
  return `
    <li>
      <details class="group rounded-lg border border-neutral-800 bg-neutral-950/40">
        <summary class="flex min-h-[44px] cursor-pointer list-none items-center gap-3 px-3 py-2.5 text-sm text-neutral-200">
          <span class="text-fuchsia-400" aria-hidden="true">▸</span>
          <span class="flex-1 min-w-0 leading-snug">${qty}× ${escapeHtml(prod.name)}</span>
          <span class="shrink-0 text-xs font-medium text-violet-300 group-open:hidden">Ver detalles</span>
          <span class="hidden shrink-0 text-xs font-medium text-violet-300 group-open:inline">Ocultar</span>
        </summary>
        <div class="space-y-3 border-t border-neutral-800 p-3 text-sm text-neutral-300">
          <div class="flex gap-3">
            <div class="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-neutral-900">
              ${imgOrPlaceholder(productImg(prod), 'h-full w-full object-contain p-1', prod.name)}
            </div>
            <div class="min-w-0">
              ${brand ? `<p class="text-xs uppercase tracking-wide text-neutral-400">${escapeHtml(brand)}</p>` : ''}
              ${desc ? `<p class="mt-1 leading-relaxed">${escapeHtml(desc)}</p>` : ''}
            </div>
          </div>
          ${specs.length ? `
            <ul class="space-y-1 text-xs text-neutral-400">
              ${specs.map(s => `<li class="flex gap-2"><span class="text-violet-300" aria-hidden="true">·</span><span>${escapeHtml(s)}</span></li>`).join('')}
            </ul>` : ''}
          <a href="${productHref(prod.code)}" class="inline-flex min-h-[44px] items-center text-xs font-medium text-violet-300 underline underline-offset-4 hover:text-fuchsia-300">Ver ficha completa →</a>
        </div>
      </details>
    </li>`;
}

/** Tarjeta de combo: paquete con precio especial (se ordena como un solo ítem). */
function comboCard(combo, byCode) {
  const el = document.createElement('article');
  el.className = 'tc-card tc-fade-in flex flex-col overflow-hidden';
  const items = (combo.items || []).map(i => ({ prod: byCode(i.code), qty: i.qty || 1 })).filter(x => x.prod);
  const regular = items.reduce((s, x) => s + discountedPrice(x.prod.price, x.prod.discountPct) * x.qty, 0);
  const precio = combo.price || regular;
  const ahorro = Math.max(0, regular - precio);

  el.innerHTML = `
    <div class="relative aspect-square w-full overflow-hidden bg-neutral-950">
      <img src="img/combos/${escapeHtml(combo.code || '')}.jpg" alt="${escapeHtml(combo.name || 'Combo especial')}, imagen ilustrativa" class="h-full w-full object-cover" loading="lazy" width="1024" height="1024">
      <span class="absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-0.5 text-xs text-neutral-100">Imagen ilustrativa</span>
    </div>
    <div class="flex flex-1 flex-col gap-3 p-5">
      <div class="flex items-start justify-between gap-3">
        <h3 class="font-serif text-xl font-semibold leading-snug text-white">${escapeHtml(combo.name || 'Combo especial')}</h3>
        ${ahorro > 0 ? `<span class="tc-badge-promo !static shrink-0">Ahorrás ${fmtCRC(ahorro)}</span>` : ''}
      </div>
      ${combo.desc ? `<p class="text-sm text-neutral-400">${escapeHtml(combo.desc)}</p>` : ''}
      <ul class="space-y-2">
        ${items.map(x => comboItemHtml(x)).join('')}
      </ul>
      <div class="mt-auto flex flex-wrap items-end justify-between gap-3 pt-2">
        <div>
          <p class="text-xs text-neutral-400">Precio del combo</p>
          <p class="flex items-baseline gap-2">
            <span class="text-2xl font-bold tabular-nums text-white">${fmtCRC(precio)}</span>
            ${ahorro > 0 ? `<span class="tc-price-old">${fmtCRC(regular)}</span>` : ''}
          </p>
        </div>
        <button type="button" class="tc-btn-primary !px-5 !py-3" data-combo-add>Agregar combo</button>
      </div>
    </div>`;

  el.querySelector('[data-combo-add]').parentElement.before(cajaPrecioRol(combo.code));

  el.querySelector('[data-combo-add]').addEventListener('click', async () => {
    const { addToCart } = await import('../cart-state.js');
    const { toast } = await import('../modals.js');
    // el combo existe como producto en el catálogo → una sola línea en el carrito con su precio especial
    if (combo.code && byCode(combo.code)) {
      addToCart(combo.code, 1, '');
    } else {
      items.forEach(x => addToCart(x.prod.code, x.qty, '')); // respaldo (catálogos viejos)
    }
    toast('Combo agregado al carrito', 'success', 5000, { label: 'Ver carrito', href: '#/carrito' });
  });

  return el;
}
