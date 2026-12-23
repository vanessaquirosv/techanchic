// ═══════════════════════════════════════════════════════════════
// Tech & Chic — ganancia y comisión en las tarjetas (solo Admin y
// Vendedor). El servidor decide qué datos ve cada rol; acá solo se
// pintan. Una sola consulta para todo el catálogo, con caché corta.
// ═══════════════════════════════════════════════════════════════
import { api, getSession } from './api.js';
import { fmtCRC } from './tc-config.js';

const VIGENCIA = 5 * 60 * 1000;
let cache = null;   // { token, hasta, promesa }

function rolActual() {
  const rol = getSession()?.user?.rol;
  return rol === 'Admin' || rol === 'Vendedor' ? rol : '';
}

function cargar() {
  const token = getSession()?.token || '';
  if (!cache || cache.token !== token || Date.now() > cache.hasta) {
    const nueva = { token, hasta: Date.now() + VIGENCIA, promesa: api('webPreciosTienda', {}) };
    // si falla, se reintenta en un minuto (no una consulta por tarjeta)
    nueva.promesa.catch(() => { nueva.hasta = Date.now() + 60 * 1000; });
    cache = nueva;
  }
  return cache.promesa;
}

async function pintar(caja) {
  const rol = rolActual();
  caja.innerHTML = '';
  if (!rol) return;
  const linea = (texto, valor, clase = 'text-neutral-100') =>
    `<span class="flex justify-between gap-2"><span class="text-neutral-400">${texto}</span><span class="tabular-nums font-semibold ${clase}">${fmtCRC(valor)}</span></span>`;
  const marco = (html) =>
    `<span class="mt-2 block rounded-lg border border-violet-500/25 bg-violet-500/5 px-2 py-1.5 text-xs">${html}</span>`;
  try {
    const d = await cargar();
    const p = d.precios?.[caja.dataset.rolPrecio];
    if (!p || rolActual() !== rol) return;
    caja.innerHTML = marco(rol === 'Admin'
      ? linea('Ganancia', p.ganancia, p.ganancia > 0 ? 'text-emerald-300' : 'text-red-300') +
        linea('Con código', p.gananciaCodigo, p.gananciaCodigo > 0 ? 'text-emerald-300' : 'text-red-300') +
        linea('Comisión', p.comision, 'text-violet-200')
      : linea('Tu comisión', p.comision, 'text-violet-200'));
  } catch {
    caja.innerHTML = marco('<span class="text-amber-300">No se pudo cargar la ganancia.</span>');
  }
}

/** Espacio para los precios de un producto. Queda vacío para clientes. */
export function cajaPrecioRol(code) {
  const caja = document.createElement('div');
  caja.dataset.rolPrecio = String(code || '');
  pintar(caja);
  return caja;
}

// al iniciar o cerrar sesión se actualizan las tarjetas ya visibles
window.addEventListener('tc:auth-changed', () => {
  cache = null;
  document.querySelectorAll('[data-rol-precio]').forEach(pintar);
});
