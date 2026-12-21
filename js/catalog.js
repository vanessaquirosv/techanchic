// ═══════════════════════════════════════════════════════════════
// Tech & Chic — carga del catálogo
// Fuente: data/catalog.json (publicado en GitHub Pages). Se actualiza
// con un push al repo. Si no se puede leer, usa el catálogo demo local.
// El catálogo público NUNCA lleva el campo `almacen` (costo).
// ═══════════════════════════════════════════════════════════════
import { TC_CONFIG } from './tc-config.js';

let _catalog = null;
let _loading = null;

/** Devuelve el catálogo (cachea en memoria durante la sesión). */
export function loadCatalog() {
  if (_catalog) return Promise.resolve(_catalog);
  if (_loading) return _loading;
  _loading = doLoad().then(cat => { _catalog = cat; _loading = null; return cat; });
  return _loading;
}

export function getCatalog() { return _catalog; }

export function getProduct(code) {
  const c = String(code || '').toUpperCase();
  return _catalog?.products.find(p => p.code === c) || null;
}

async function doLoad() {
  try {
    const res = await fetch(TC_CONFIG.catalogUrl, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`catalog HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data.products)) throw new Error('catalog sin products');
    return data;
  } catch (err) {
    console.warn('[Tech & Chic] catálogo remoto no disponible, uso demo local:', err);
    const { SEED_CATALOG } = await import('./seed-catalog.js');
    return SEED_CATALOG;
  }
}

/** Categorías presentes (usa la lista publicada; completa con las de productos). */
export function catalogCategories(cat) {
  const list = (cat.categories || []).map(c => ({ name: c.name, subs: [...(c.subs || [])] }));
  const byName = new Map(list.map(c => [c.name, c]));
  for (const prod of cat.products) {
    if (!prod.category) continue;
    let entry = byName.get(prod.category);
    if (!entry) { entry = { name: prod.category, subs: [] }; byName.set(prod.category, entry); list.push(entry); }
    if (prod.subcategory && !entry.subs.includes(prod.subcategory)) entry.subs.push(prod.subcategory);
  }
  return list;
}

/** Marcas presentes en el catálogo (sin contar combos). */
export function catalogBrands(cat) {
  return [...new Set(cat.products.filter(p => !p.combo).map(p => p.brand).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'es'));
}

/** Producto agotado que el admin publicó como referencia (sin precio). */
export function unavailableProduct(cat, code) {
  const c = String(code || '').toUpperCase();
  return (cat.unavailable || []).find(p => String(p.code).toUpperCase() === c) || null;
}

// Ícono de cada departamento (por nombre normalizado; los nuevos usan el genérico).
const DEPT_ICONS = [
  [/hogar/, '🏠'], [/electr/, '🔌'], [/tecnolog/, '📱'], [/inform|comput/, '💻'], [/oficina/, '🗂️'],
  [/videojuego|gamer|gaming/, '🎮'], [/juguete/, '🧸'], [/belleza|cuidado/, '💄'],
  [/moda|accesorio/, '👜'], [/deporte|aire libre/, '🏃'], [/carro|moto|auto/, '🚗'],
  [/mascota/, '🐾'], [/beb/, '🍼'], [/cocina/, '🍳'], [/audio|sonido/, '🎧'],
];

export function deptIcon(name) {
  const n = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return DEPT_ICONS.find(([re]) => re.test(n))?.[1] || '🛍️';
}
