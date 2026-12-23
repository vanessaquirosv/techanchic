// ═══════════════════════════════════════════════════════════════
// Tech & Chic — sistema de modales, toasts y modal de producto
// ═══════════════════════════════════════════════════════════════
import { fmtCRC, driveImageUrl } from './tc-config.js';
import { discountedPrice } from './pricing.js';
import { api, getSession } from './api.js';
import { icon } from './icons.js';

const modalRoot = () => document.getElementById('modalRoot');
const toastRoot = () => document.getElementById('toastRoot');

// ── Modal genérico ──────────────────────────────────────────────
// En el celular los modales salen como hoja desde abajo (más fáciles
// de alcanzar con el pulgar); ver .tc-modal en tc.css.
export function openModal(contentHtml, { wide = false } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'tc-modal-overlay';
  overlay.innerHTML = `
    <div class="tc-modal ${wide ? 'tc-modal-wide' : ''}" role="dialog" aria-modal="true">
      <button type="button" data-close aria-label="Cerrar"
        class="sticky top-3 float-right mr-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-900/80 text-neutral-400 hover:text-white hover:bg-violet-600/40 transition-colors">
        <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
      <div class="clear-both px-6 pb-6 pt-2 sm:px-8 sm:pb-8">${contentHtml}</div>
    </div>`;
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', escHandler);
    if (!modalRoot().children.length) document.body.style.overflow = '';
  };
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('[data-close]')) close();
  });
  function escHandler(e) { if (e.key === 'Escape') close(); }
  document.addEventListener('keydown', escHandler);
  document.body.style.overflow = 'hidden';
  modalRoot().appendChild(overlay);
  return { overlay, close };
}

// ── Toast ───────────────────────────────────────────────────────
export function toast(message, type = 'info', ms = 3200, action = null) {
  const el = document.createElement('div');
  el.className = `tc-toast ${type}`;
  const glyph = type === 'success' ? icon('check') : type === 'error' ? icon('x') : icon('info');
  el.innerHTML = `<span class="${type === 'success' ? 'text-emerald-400' : type === 'error' ? 'text-red-400' : 'text-violet-300'}">${glyph}</span><span></span>`;
  el.querySelector('span:last-child').textContent = message;
  if (action) {
    // acción opcional (p. ej. "Ver carrito"): un enlace de al menos 44 px
    const a = document.createElement('a');
    a.href = action.href;
    a.textContent = action.label;
    a.className = 'ml-2 inline-flex min-h-[44px] items-center font-semibold text-violet-300 underline underline-offset-4';
    el.appendChild(a);
  }
  toastRoot().appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .3s ease, transform .3s ease';
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    setTimeout(() => el.remove(), 320);
  }, ms);
}

// ── Estrellas ───────────────────────────────────────────────────
export function starsHtml(value, { interactive = false, size = 'h-4 w-4' } = {}) {
  let html = `<span class="tc-stars" ${interactive ? 'data-stars-input' : ''}>`;
  for (let i = 1; i <= 5; i++) {
    html += `<svg data-star="${i}" class="tc-star ${size} ${i <= value ? 'filled' : ''} ${interactive ? 'interactive' : ''}"
      fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 00-.363 1.118l1.287 3.957c.3.922-.755 1.688-1.539 1.118l-3.367-2.446a1 1 0 00-1.176 0l-3.367 2.446c-.783.57-1.838-.196-1.539-1.118l1.287-3.957a1 1 0 00-.363-1.118L2.063 9.385c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69l1.286-3.958z"/></svg>`;
  }
  return html + '</span>';
}

// ── Precio con descuento ────────────────────────────────────────
export function priceHtml(prod, { size = 'text-lg' } = {}) {
  const final = discountedPrice(prod.price, prod.discountPct);
  if (prod.discountPct > 0) {
    return `<span class="${size} font-bold text-white tabular-nums">${fmtCRC(final)}</span>
      <span class="tc-price-old ml-1.5 tabular-nums">${fmtCRC(prod.price)}</span>`;
  }
  return `<span class="${size} font-bold text-white tabular-nums">${fmtCRC(final)}</span>`;
}

export function productImg(prod, colorName = '') {
  const color = (prod.colors || []).find(c => c.name === colorName);
  const src = color?.img || prod.img || '';
  return src ? driveImageUrl(src, 640) : '';
}

const IMG_FALLBACK_SVG = `
  <svg class="h-14 w-14" fill="none" stroke="currentColor" stroke-width="1.2" viewBox="0 0 24 24">
    <rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/>
    <path stroke-linecap="round" d="m5.5 17 4.2-4.2a1 1 0 0 1 1.4 0l2.4 2.4 2-2a1 1 0 0 1 1.4 0l2.6 2.6"/>
  </svg>`;

export function imgOrPlaceholder(src, cls, alt = '') {
  if (!src) return `<div class="${cls} tc-card-img-placeholder">${IMG_FALLBACK_SVG}</div>`;
  const safeAlt = alt.replace(/"/g, '&quot;');
  return `<img src="${src}" alt="${safeAlt}" loading="lazy" decoding="async" class="${cls} tc-card-img"
    onerror="this.outerHTML='<div class=&quot;${cls} tc-card-img-placeholder&quot;>${IMG_FALLBACK_SVG.replace(/"/g, '&quot;').replace(/\n/g, '')}</div>'">`;
}

// ═══════════════════════════════════════════════════════════════
// Reseñas de un producto (las usa la página de producto)
// root debe contener #pmRating, #pmReviewsList y #pmReviewForm.
// Regla (decidida por el dueño): solo clientes con cuenta que compraron
// el producto pueden comentar; los invitados ven las reseñas y un aviso.
// Esto decide solo qué se muestra. La verificación del servidor no cambia.
// ═══════════════════════════════════════════════════════════════
const REVIEW_TIMEOUT_MS = 8000;

/**
 * Normaliza una reseña antes de mostrarla: estrellas entre 0 y 5,
 * usuario y texto como cadenas con largo máximo. El texto siempre se
 * imprime con escapeHtml (nunca como HTML crudo).
 */
function sanitizeReview(r) {
  const stars = Math.max(0, Math.min(5, Math.round(Number(r?.stars) || 0)));
  return {
    ...r,
    stars,
    usuario: String(r?.usuario ?? '').slice(0, 60),
    text: String(r?.text ?? '').slice(0, 600),
  };
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

/** Cliente con cuenta que tiene un pedido del producto en estado "Entrega Completada". */
/** Selector de calificación accesible: 5 botones de 44px con etiqueta. */
function starPickerHtml(value) {
  const star = (i) => `<svg class="tc-star h-7 w-7 ${i <= value ? 'filled' : ''}" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.368 2.447a1 1 0 00-.363 1.118l1.287 3.957c.3.922-.755 1.688-1.539 1.118l-3.367-2.446a1 1 0 00-1.176 0l-3.367 2.446c-.783.57-1.838-.196-1.539-1.118l1.287-3.957a1 1 0 00-.363-1.118L2.063 9.385c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 00.95-.69l1.286-3.958z"/></svg>`;
  return `<div class="flex items-center gap-0.5" data-stars-input role="radiogroup" aria-label="Calificación de 1 a 5">
    ${[1, 2, 3, 4, 5].map(i => `<button type="button" data-star="${i}" role="radio" aria-checked="${i === value}" aria-label="${i} de 5 estrellas"
      class="grid h-11 w-11 place-items-center rounded-full hover:bg-violet-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-fuchsia-400">${star(i)}</button>`).join('')}
  </div>`;
}

async function canReviewProduct(code) {
  if (!getSession()?.user) return false;
  try {
    const out = await withTimeout(api('getMyOrders', {}), REVIEW_TIMEOUT_MS);
    return (out.orders || []).some(o =>
      o.status === 'Entrega Completada' && (o.items || []).some(i => i.code === code));
  } catch { return false; }
}

export async function loadReviews(prod, root) {
  const list = root.querySelector('#pmReviewsList');
  const formWrap = root.querySelector('#pmReviewForm');
  const ratingWrap = root.querySelector('#pmRating');

  let reviews = null;   // null = no se pudo cargar
  try {
    const out = await withTimeout(api('getReviews', { productCode: prod.code }), REVIEW_TIMEOUT_MS);
    reviews = (out.reviews || []).map(sanitizeReview);
  } catch { reviews = null; }
  if (!list.isConnected) return;

  if (reviews === null) {
    if (ratingWrap) ratingWrap.innerHTML = '';
    list.innerHTML = `
      <div class="tc-panel flex items-center justify-between gap-3 p-4">
        <p class="text-sm text-neutral-300">No pudimos cargar las reseñas ahora.</p>
        <button type="button" data-retry class="tc-btn-secondary !py-1.5 !text-sm">Reintentar</button>
      </div>`;
    list.querySelector('[data-retry]').addEventListener('click', () => {
      list.innerHTML = '<span class="tc-spinner"></span>';
      loadReviews(prod, root);
    });
    formWrap.innerHTML = '';
    return;
  }

  const avg = reviews.length ? reviews.reduce((s, r) => s + r.stars, 0) / reviews.length : 0;
  if (ratingWrap) {
    ratingWrap.innerHTML = reviews.length
      ? `${starsHtml(Math.round(avg))}<span class="text-sm text-neutral-300">${avg.toFixed(1)} · ${reviews.length} reseña${reviews.length === 1 ? '' : 's'}</span>`
      : '';
  }

  list.innerHTML = reviews.length
    ? reviews.slice().reverse().map(r => `
        <article class="border-b border-violet-500/10 py-4 last:border-0">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
            ${starsHtml(r.stars)}
            <span class="text-sm font-semibold text-neutral-100">${escapeHtml(r.usuario || 'Cliente')}</span>
            <span class="text-xs text-neutral-400">${new Date(r.at).toLocaleDateString('es-CR')}</span>
          </div>
          <p class="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-300">${icon('check', 'h-3 w-3')}Compra verificada</p>
          ${r.text ? `<p class="mt-1.5 text-sm leading-relaxed text-neutral-300">${escapeHtml(r.text)}</p>` : ''}
        </article>`).join('')
    : `<div class="py-6 text-center">
         <p class="text-sm text-neutral-200">Todavía no hay reseñas de este producto.</p>
         <p class="mt-1 text-xs text-neutral-400">Las reseñas son de clientes con cuenta que compraron este producto.</p>
       </div>`;

  // Formulario: solo para quien puede comentar
  const session = getSession();
  if (!session?.user) {
    formWrap.innerHTML = `<p class="text-sm text-neutral-300">Para comentar necesitas una cuenta y haber comprado este producto. Puedes seguir comprando como invitado.</p>`;
    return;
  }
  if (!(await canReviewProduct(prod.code))) {
    formWrap.innerHTML = `<p class="text-sm text-neutral-300">Podrás comentar este producto cuando tu compra esté entregada.</p>`;
    return;
  }
  let myStars = reviews.find(r => r.userId === session.user.id)?.stars || 0;
  formWrap.innerHTML = `
    <div class="tc-panel p-4">
      <p class="mb-2 text-sm font-medium text-neutral-100">Tu reseña</p>
      <div class="flex items-center gap-3">
        ${starPickerHtml(myStars)}
        <span id="rvStarsLabel" class="text-xs text-neutral-300">${myStars ? myStars + '/5' : 'Elegí tu calificación'}</span>
      </div>
      <textarea id="rvText" rows="2" maxlength="600" class="tc-input mt-3" placeholder="Contanos qué te pareció (opcional)"></textarea>
      <div class="mt-3 flex justify-end">
        <button type="button" id="rvSend" class="tc-btn-secondary">Publicar reseña</button>
      </div>
    </div>`;

  const starsInput = formWrap.querySelector('[data-stars-input]');
  starsInput.addEventListener('click', (e) => {
    const st = e.target.closest('[data-star]');
    if (!st) return;
    myStars = Number(st.dataset.star);
    starsInput.querySelectorAll('.tc-star').forEach((s, i) => s.classList.toggle('filled', i < myStars));
    starsInput.querySelectorAll('[data-star]').forEach(b => b.setAttribute('aria-checked', String(Number(b.dataset.star) === myStars)));
    formWrap.querySelector('#rvStarsLabel').textContent = myStars + '/5';
  });

  formWrap.querySelector('#rvSend').addEventListener('click', async (e) => {
    if (!myStars) { toast('Elegí una calificación de 1 a 5 estrellas.', 'error'); return; }
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await api('addReview', { productCode: prod.code, stars: myStars, text: formWrap.querySelector('#rvText').value });
      toast('¡Gracias por tu reseña!', 'success');
      loadReviews(prod, root);
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
    }
  });
}

export function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
