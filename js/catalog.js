// ═══════════════════════════════════════════════════════════════
// Tech & Chic — carga del catálogo
// Fuente: data/catalog.json (publicado en GitHub Pages). Se actualiza
// con un push al repo. Si no se puede leer, usa el catálogo demo local.
// El catálogo público NUNCA lleva el campo `almacen` (costo).
// ═══════════════════════════════════════════════════════════════
import { TC_CONFIG } from './tc-config.js';
import { icon } from './icons.js';
import { isDemoBackend } from './demo.js';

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

// Descuentos de PRUEBA solo en modo demo (en memoria, nunca en el catálogo publicado).
// Sirven para revisar la sección de promociones en local.
const DEMO_PROMOS = { C15A88F0: 20, E2C7A934: 15, '0A9C43D5': 10, '4E7D62F8': 25 };
function applyDemoPromos(data) {
  if (!isDemoBackend()) return data;
  for (const p of data.products) {
    if (DEMO_PROMOS[p.code]) p.discountPct = DEMO_PROMOS[p.code];
  }
  data.home = { ...(data.home || {}), promos: Object.keys(DEMO_PROMOS) };
  return data;
}

async function doLoad() {
  try {
    const res = await fetch(TC_CONFIG.catalogUrl, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`catalog HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data.products)) throw new Error('catalog sin products');
    return applyDemoPromos(data);
  } catch (err) {
    console.warn('[Tech & Chic] catálogo no disponible:', err);
    // Solo en modo demo se usa el catálogo de prueba. En el sitio real NUNCA
    // se muestran productos de demostración: se avisa que el catálogo no cargó.
    if (isDemoBackend()) {
      const { SEED_CATALOG } = await import('./seed-catalog.js');
      return applyDemoPromos(SEED_CATALOG);
    }
    return { products: [], categories: [], home: {}, unavailable: [], catalogError: true };
  }
}

/** Categorías presentes (usa la lista publicada; completa con las de productos). */
export function catalogCategories(cat) {
  const list = (cat.categories || []).map(c => ({ name: c.name, subs: [...(c.subs || [])] }));
  const byName = new Map(list.map(c => [c.name, c]));
  for (const prod of cat.products) {
    if (!prod.category || prod.combo) continue;   // los combos no son departamento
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
  [/hogar/, 'home'], [/electr|tecnolog|inform|comput|audio|sonido|celular/, 'tech'],
  [/belleza|cuidado/, 'beauty'], [/moda|accesorio/, 'fashion'],
];

export function deptIcon(name, cls) {
  const n = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return icon(DEPT_ICONS.find(([re]) => re.test(n))?.[1] || 'tag', cls);
}
