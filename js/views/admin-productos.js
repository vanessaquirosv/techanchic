// ═══════════════════════════════════════════════════════════════
// Tech & Chic — Administración de productos (Fase B)
// Solo para Admin. Lista, buscá, filtra y edita productos.
// Muestra precio de almacén, precio de venta y ganancia del producto.
// El servidor volvé a validar todo y calcula el precio de venta.
// ═══════════════════════════════════════════════════════════════
import { api, getSession } from '../api.js';
import { escapeHtml, toast, imgOrPlaceholder } from '../modals.js';
import { icon } from '../icons.js';

const CATEGORIAS = ['Tecnología', 'Moda', 'Hogar', 'Belleza'];
const CURVA = { p1: { x: 300, y: 500 }, p2: { x: 10000, y: 62 }, p3: { x: 800000, y: 5 }, minPct: 3, maxPct: 900 };
const PASO = 100;

// ── Precio de venta (solo para la vista previa; el servidor es quien decide) ──
function coefCurva(c) {
  const pts = [c.p1, c.p2, c.p3];
  const u = pts.map(p => Math.log(p.x));
  const v = pts.map(p => Math.log(p.y));
  const M = u.map(x => [1, x, x * x]);
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(M);
  const sub = (col) => det(M.map((row, i) => row.map((val, j) => (j === col ? v[i] : val)))) / D;
  return { a: sub(0), b: sub(1), c: sub(2) };
}
const COEF = coefCurva(CURVA);
export function precioVentaPreview(costo) {
  const c = Math.max(0, Number(costo) || 0);
  let pct = Math.exp(COEF.a + COEF.b * Math.log(Math.max(1, c)) + COEF.c * Math.log(Math.max(1, c)) ** 2);
  pct = Math.max(CURVA.minPct, Math.min(CURVA.maxPct, pct));
  const base = c + c * pct / 100;
  return Math.ceil((base - Math.max(1e-6, Math.abs(base) * 1e-9)) / PASO) * PASO;
}
// Tabla de costos operativos (misma que el servidor): para la vista previa del formulario.
const TRAMOS_GO = [
  { difMin: 0, difMax: 1000, costo: 3000 }, { difMin: 1001, difMax: 1500, costo: 2800 },
  { difMin: 1501, difMax: 2000, costo: 2600 }, { difMin: 2001, difMax: 2500, costo: 2400 },
  { difMin: 2501, difMax: 3000, costo: 2200 }, { difMin: 3001, difMax: 3500, costo: 2000 },
  { difMin: 3501, difMax: 4000, costo: 1800 }, { difMin: 4001, difMax: 4500, costo: 1600 },
  { difMin: 4501, difMax: 5000, costo: 1400 }, { difMin: 5001, difMax: 5500, costo: 1200 },
  { difMin: 5501, difMax: 6000, costo: 1000 }, { difMin: 6001, difMax: 7000, costo: 500 },
  { difMin: 7001, difMax: 999999999, costo: 0 },
];
function gananciaVistaPrevia(venta, almacen) {
  const dif = Math.max(0, Math.round(venta - almacen));
  const t = TRAMOS_GO.find(x => dif >= x.difMin && dif <= x.difMax);
  return venta - almacen - Math.max(0, TRAMOS_GO[0].costo - (t ? t.costo : 0));
}

const colones = (n) => '₡' + Math.round(Number(n) || 0).toLocaleString('es-CR').replace(/,/g, ' ');

// ── Filtros (se conservan mientras la página siga abierta) ──────
const SIN = '__sin';
const POR_PAGINA = 50;
const FILTROS_VACIOS = { q: '', cat: '', sub: '', marca: '', estado: '', revisar: '', orden: 'nombre' };
let filtros = { ...FILTROS_VACIOS };

const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const gananciaDe = (p) => p.ganancia ?? (p.price - p.almacen - (p.goaUnidad || 0));
const ventaDe = (p) => p.ventaFinal ?? p.price;

const ESTADOS = [
  ['publicado', 'Publicados', p => p.publico && !p.agotado],
  ['oculto', 'Ocultos', p => !p.publico && !p.agotado],
  ['agotado', 'Agotados', p => p.agotado],
  ['hot', 'Hot', p => p.hot],
  ['descuento', 'Con descuento', p => Number(p.discountPct) > 0],
];
const REVISAR = [
  ['imagen', 'Sin imagen', p => !p.img],
  ['categoria', 'Sin categoría', p => !p.category],
  ['subcategoria', 'Sin subcategoría', p => !p.subcategory],
  ['marca', 'Sin marca o genérica', p => !p.brand || normalizar(p.brand) === 'generica'],
  ['descripcion', 'Sin descripción', p => !p.desc],
  ['enlace', 'Sin enlace de almacén', p => !p.almacenUrl],
  ['ganancia', 'Sin ganancia', p => gananciaDe(p) <= 0],
];
const ORDENES = [
  ['nombre', 'Nombre (A a Z)', (a, b) => String(a.name).localeCompare(String(b.name), 'es')],
  ['ganancia-desc', 'Mayor ganancia', (a, b) => gananciaDe(b) - gananciaDe(a)],
  ['ganancia-asc', 'Menor ganancia', (a, b) => gananciaDe(a) - gananciaDe(b)],
  ['comision-desc', 'Mayor comisión', (a, b) => (b.comision || 0) - (a.comision || 0)],
  ['venta-asc', 'Precio: menor a mayor', (a, b) => ventaDe(a) - ventaDe(b)],
  ['venta-desc', 'Precio: mayor a menor', (a, b) => ventaDe(b) - ventaDe(a)],
];

/** ¿El producto pasa los filtros? `omitir` sirve para contar las opciones de un filtro. */
function pasa(p, omitir = '') {
  if (omitir !== 'q' && filtros.q) {
    const texto = normalizar([p.name, p.brand, p.code, p.almacenCode, p.category, p.subcategory].join(' '));
    if (!normalizar(filtros.q).split(/\s+/).every(palabra => texto.includes(palabra))) return false;
  }
  for (const [clave, campo] of [['cat', 'category'], ['sub', 'subcategory'], ['marca', 'brand']]) {
    const v = filtros[clave];
    if (omitir === clave || !v) continue;
    if (v === SIN ? !!p[campo] : normalizar(p[campo]) !== v) return false;
  }
  if (omitir !== 'estado' && filtros.estado && !ESTADOS.find(e => e[0] === filtros.estado)?.[2](p)) return false;
  if (omitir !== 'revisar' && filtros.revisar && !REVISAR.find(e => e[0] === filtros.revisar)?.[2](p)) return false;
  return true;
}

/** Opciones de categoría, subcategoría o marca, con cuántos productos hay en cada una. */
function opcionesDe(productos, clave, campo, todas) {
  const cuenta = new Map();
  for (const p of productos) {
    if (!pasa(p, clave)) continue;
    const valor = p[campo] ? normalizar(p[campo]) : SIN;
    const item = cuenta.get(valor) || { texto: p[campo] || 'Sin dato', n: 0 };
    item.n++;
    cuenta.set(valor, item);
  }
  if (filtros[clave] && !cuenta.has(filtros[clave])) cuenta.set(filtros[clave], { texto: filtros[clave] === SIN ? 'Sin dato' : filtros[clave], n: 0 });
  const orden = [...cuenta].sort((a, b) => a[1].texto.localeCompare(b[1].texto, 'es'));
  return `<option value="">${todas}</option>` +
    orden.map(([v, x]) => `<option value="${escapeHtml(v)}">${escapeHtml(x.texto)} (${x.n})</option>`).join('');
}

const opcionesFijas = (lista, todas) =>
  (todas ? `<option value="">${todas}</option>` : '') + lista.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');

// ── Vista ───────────────────────────────────────────────────────
export async function renderAdminProductos(view) {
  const user = getSession()?.user;
  document.title = 'Productos — Tech & Chic';
  if (user?.rol !== 'Admin') {
    view.innerHTML = '<div class="text-center py-20"><p class="text-neutral-300 font-medium">Esta sección es solo para administradores.</p></div>';
    return;
  }

  view.innerHTML = `
    <div class="tc-fade-in">
      <nav class="mb-5 flex flex-wrap gap-2" aria-label="Administración">
        <a href="#/admin" class="tc-chip">Usuarios</a>
        <a href="#/admin/productos" class="tc-chip selected" aria-current="page">Productos</a>
        <a href="#/admin/precios" class="tc-chip">Precios</a>
      </nav>
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="tc-section-title">Administrador</h1>
          <div class="tc-title-rule mt-2"></div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" id="prPublicar" class="tc-btn-secondary">Publicar catálogo</button>
          <button type="button" id="prNuevo" class="tc-btn-primary">Nuevo producto</button>
        </div>
      </div>

      <div class="mt-6">
        <input id="prBuscar" type="search" class="tc-input" placeholder="Buscar por nombre, marca, código o subcategoría" aria-label="Buscar productos" value="${escapeHtml(filtros.q)}">
      </div>
      <details id="prFiltros" class="mt-3 rounded-xl border border-violet-500/20 bg-violet-500/5" ${window.matchMedia('(min-width: 640px)').matches ? 'open' : ''}>
        <summary class="flex min-h-[44px] cursor-pointer items-center px-4 text-sm font-semibold text-violet-200"><span id="prResumen">Filtros y orden</span></summary>
        <div class="grid grid-cols-2 gap-3 px-4 pb-4 lg:grid-cols-3">
          <label class="text-xs text-neutral-400">Categoría<select id="prCategoria" class="tc-input tc-select mt-1" data-filtro="cat"></select></label>
          <label class="text-xs text-neutral-400">Subcategoría<select id="prSub" class="tc-input tc-select mt-1" data-filtro="sub"></select></label>
          <label class="text-xs text-neutral-400">Marca<select id="prMarcaF" class="tc-input tc-select mt-1" data-filtro="marca"></select></label>
          <label class="text-xs text-neutral-400">Estado<select class="tc-input tc-select mt-1" data-filtro="estado">${opcionesFijas(ESTADOS, 'Todos')}</select></label>
          <label class="text-xs text-neutral-400">Por revisar<select class="tc-input tc-select mt-1" data-filtro="revisar">${opcionesFijas(REVISAR, 'Nada en particular')}</select></label>
          <label class="text-xs text-neutral-400">Ordenar por<select class="tc-input tc-select mt-1" data-filtro="orden">${opcionesFijas(ORDENES)}</select></label>
        </div>
      </details>
      <div class="mt-2 flex min-h-[44px] items-center justify-between gap-3">
        <p id="prContador" class="text-xs text-neutral-400" aria-live="polite"></p>
        <button type="button" id="prLimpiar" class="tc-btn-ghost !text-xs hidden">Limpiar filtros</button>
      </div>
      <div id="prLista" class="space-y-3"><span class="tc-spinner"></span></div>
    </div>`;

  let productos = [];
  try {
    const out = await api('webListarProductos', {});
    productos = out.productos;
  } catch (err) {
    view.querySelector('#prLista').innerHTML = `<p class="text-sm text-red-300">${escapeHtml(err.message)}</p>`;
    return;
  }

  const lista = view.querySelector('#prLista');
  const contador = view.querySelector('#prContador');

  let visibles = POR_PAGINA;
  const pintar = () => {
    const selects = view.querySelectorAll('[data-filtro]');
    view.querySelector('#prCategoria').innerHTML = opcionesDe(productos, 'cat', 'category', 'Todas');
    view.querySelector('#prSub').innerHTML = opcionesDe(productos, 'sub', 'subcategory', 'Todas');
    view.querySelector('#prMarcaF').innerHTML = opcionesDe(productos, 'marca', 'brand', 'Todas');
    selects.forEach(sel => { sel.value = filtros[sel.dataset.filtro]; });

    const comparar = (ORDENES.find(o => o[0] === filtros.orden) || ORDENES[0])[2];
    const filtrados = productos.filter(p => pasa(p)).sort(comparar);
    const activos = ['cat', 'sub', 'marca', 'estado', 'revisar'].filter(k => filtros[k]).length;
    view.querySelector('#prResumen').textContent = activos ? `Filtros y orden (${activos} activos)` : 'Filtros y orden';
    view.querySelector('#prLimpiar').classList.toggle('hidden', !activos && !filtros.q);
    contador.textContent = `${filtrados.length} de ${productos.length} productos`;
    lista.innerHTML = filtrados.slice(0, visibles).map(fila).join('') ||
      (productos.length === 0
        ? '<div class="py-10 text-center"><p class="text-sm font-medium text-neutral-200">Todavía no hay productos en la hoja.</p><p class="mt-1 text-xs text-neutral-400">Creá el primero con Nuevo producto.</p></div>'
        : '<div class="py-10 text-center"><p class="text-sm font-medium text-neutral-200">No hay productos con esos criterios.</p><p class="mt-1 text-xs text-neutral-400">Probá otra búsqueda o limpiá los filtros.</p></div>');
    if (filtrados.length > visibles) {
      lista.insertAdjacentHTML('beforeend', `<button type="button" class="tc-btn-secondary w-full" data-mas>Ver más (quedan ${filtrados.length - visibles})</button>`);
    }
  };
  const refiltrar = () => { visibles = POR_PAGINA; pintar(); };

  view.querySelector('#prBuscar').addEventListener('input', (e) => { filtros.q = e.target.value; refiltrar(); });
  view.querySelectorAll('[data-filtro]').forEach(sel => sel.addEventListener('change', () => {
    filtros[sel.dataset.filtro] = sel.value;
    if (sel.dataset.filtro === 'cat') { filtros.sub = ''; filtros.marca = ''; }
    refiltrar();
  }));
  view.querySelector('#prLimpiar').addEventListener('click', () => {
    filtros = { ...FILTROS_VACIOS, orden: filtros.orden };
    view.querySelector('#prBuscar').value = '';
    refiltrar();
  });
  pintar();

  view.querySelector('#prNuevo').addEventListener('click', () => abrirFormulario(view, null, productos, pintar));

  view.querySelector('#prPublicar').addEventListener('click', async () => {
    const publicables = productos.filter(p => p.publico && !p.agotado).length;
    const ocultos = productos.length - publicables;
    const sinImagen = productos.filter(p => p.publico && !p.img).length;
    const texto = `Se publican ${publicables} productos en la tienda y quedan ${ocultos} ocultos.` +
      (sinImagen ? `\n${sinImagen} producto(s) sin imagen.` : '') +
      '\n\n¿Publicar el catálogo ahora?';
    if (!confirm(texto)) return;
    const boton = view.querySelector('#prPublicar');
    boton.disabled = true;
    boton.innerHTML = '<span class="tc-spinner"></span> Publicando…';
    try {
      const out = await api('webPublicarCatalogo', {});
      toast(`Catálogo publicado: ${out.productos} productos. Se ve en la tienda en uno o dos minutos.`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      boton.disabled = false;
      boton.textContent = 'Publicar catálogo';
    }
  });

  lista.addEventListener('click', async (e) => {
    if (e.target.closest('[data-mas]')) { visibles += POR_PAGINA; pintar(); return; }
    const card = e.target.closest('[data-code]');
    if (!card) return;
    const p = productos.find(x => x.code === card.dataset.code);
    if (!p) return;
    if (e.target.closest('[data-editar]')) abrirFormulario(view, p, productos, pintar);
    if (e.target.closest('[data-agotado]')) {
      try {
        const out = await api('webAgotado', { code: p.code, agotado: !p.agotado });
        p.agotado = out.agotado; p.publico = out.publico;
        toast(out.agotado ? `${p.name} marcado como agotado.` : `${p.name} reactivado.`, 'success');
        pintar();
      } catch (err) { toast(err.message, 'error'); }
    }
    if (e.target.closest('[data-eliminar]')) {
      if (!confirm(`¿Borrar "${p.name}"? No se puede deshacer desde el panel.`)) return;
      try {
        await api('webEliminarProducto', { code: p.code });
        productos = productos.filter(x => x.code !== p.code);
        toast('Producto borrado.', 'success');
        pintar();
      } catch (err) { toast(err.message, 'error'); }
    }
  });
}

function fila(p) {
  // Ganancia, GOA y comisión vienen calculados del servidor (son datos privados).
  const ganancia = p.ganancia ?? (p.price - p.almacen - (p.goaUnidad || 0));
  const comision = p.comision ?? 0;
  const estado = p.agotado ? ['Agotado', 'text-red-300 border-red-400/40']
    : p.publico ? ['Publicado', 'text-emerald-300 border-emerald-400/40']
    : ['Oculto', 'text-amber-300 border-amber-400/40'];
  return `
    <article class="tc-panel p-3 sm:p-4" data-code="${escapeHtml(p.code)}">
      <div class="flex gap-3">
        <div class="h-16 w-16 shrink-0 overflow-hidden rounded-xl">${imgOrPlaceholder(p.img, 'h-full w-full object-cover', p.name)}</div>
        <div class="min-w-0 flex-1">
          <p class="truncate font-semibold text-neutral-100">${escapeHtml(p.name)}</p>
          <p class="truncate text-xs text-neutral-400">${escapeHtml(p.brand || 'Sin marca')} · ${escapeHtml(p.category || 'Sin categoría')}${p.subcategory ? ` › ${escapeHtml(p.subcategory)}` : ''} · <span class="font-mono">${escapeHtml(p.code)}</span></p>
          <div class="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div><p class="text-neutral-400">Almacén</p><p class="font-semibold text-neutral-200">${colones(p.almacen)}</p></div>
            <div><p class="text-neutral-400">Venta</p><p class="font-semibold text-neutral-200">${colones(p.ventaFinal ?? p.price)}</p></div>
            <div><p class="text-neutral-400">Ganancia</p><p class="font-semibold ${ganancia > 0 ? 'text-emerald-300' : 'text-red-300'}">${colones(ganancia)}</p><p class="text-[11px] text-neutral-500">Con código: ${colones(p.gananciaCodigo ?? 0)} · GOA: ${colones(p.goaUnidad || 0)}</p></div>
            <div><p class="text-neutral-400">Comisión vendedor</p><p class="font-semibold text-violet-200">${colones(comision)}</p></div>
          </div>
        </div>
        <span class="shrink-0 self-start rounded-full border px-2 py-0.5 text-xs font-semibold ${estado[1]}">${estado[0]}</span>
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        ${p.almacenUrl
          ? `<a href="${escapeHtml(p.almacenUrl)}" target="_blank" rel="noopener noreferrer" class="tc-btn-ghost !py-1.5 !text-sm text-violet-200">Ver en almacén ↗</a>${p.almacenCode ? `<span class="text-xs text-neutral-400 font-mono">${escapeHtml(p.almacenCode)}</span>` : ''}`
          : '<span class="text-xs text-amber-300">Sin enlace de almacén: agregalo en Editar</span>'}
      </div>
      <div class="mt-2 flex flex-wrap gap-2">
        <button type="button" class="tc-btn-secondary !py-1.5 !text-sm" data-editar>Editar</button>
        <button type="button" class="tc-btn-ghost !py-1.5 !text-sm" data-agotado>${p.agotado ? 'Reactivar' : 'Marcar agotado'}</button>
        <button type="button" class="tc-btn-ghost !py-1.5 !text-sm text-red-300" data-eliminar>Borrar</button>
      </div>
    </article>`;
}

function abrirFormulario(view, p, productos, pintar) {
  const nuevo = !p;
  const d = p || { name: '', brand: '', category: '', subcategory: '', desc: '', almacen: '', discountPct: 0, hot: false, img: '', agotado: false };
  const categorias = d.category && !CATEGORIAS.includes(d.category) ? [...CATEGORIAS, d.category] : CATEGORIAS;
  const esCombo = d.category === 'Combos';
  const subcategorias = [...new Set(productos.map(x => x.subcategory).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const overlay = document.createElement('div');
  overlay.className = 'tc-modal-overlay';
  overlay.innerHTML = `
    <div class="tc-modal" role="dialog" aria-modal="true" aria-label="${nuevo ? 'Nuevo producto' : 'Editar producto'}">
      <div class="flex items-center justify-between gap-3 p-5 pb-0">
        <h2 class="font-serif text-xl font-semibold text-white">${nuevo ? 'Nuevo producto' : 'Editar producto'}</h2>
        <button type="button" class="tc-drawer-x" data-cerrar aria-label="Cerrar">${icon('x', 'h-5 w-5')}</button>
      </div>
      <form id="prForm" class="p-5 space-y-3" novalidate>
        <label class="tc-label" for="prNombre">Nombre *</label>
        <input id="prNombre" class="tc-input" maxlength="150" value="${escapeHtml(d.name)}" required>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="tc-label" for="prMarca">Marca</label><input id="prMarca" class="tc-input" value="${escapeHtml(d.brand)}"></div>
          <div><label class="tc-label" for="prAlmacen">Precio de almacén *</label><input id="prAlmacen" type="number" min="1" class="tc-input" value="${escapeHtml(d.almacen)}"></div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="tc-label" for="prCat">Categoría</label>
            <select id="prCat" class="tc-input tc-select">
              <option value="">Sin categoría</option>
              ${categorias.map(c => `<option value="${escapeHtml(c)}" ${c === d.category ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
            </select></div>
          <div><label class="tc-label" for="prDescuento">Descuento %</label><input id="prDescuento" type="number" min="0" max="95" class="tc-input" value="${escapeHtml(d.discountPct)}"></div>
        </div>
        <div><label class="tc-label" for="prSubcat">Subcategoría</label>
          <input id="prSubcat" class="tc-input" list="prSubcats" value="${escapeHtml(d.subcategory || '')}">
          <datalist id="prSubcats">${subcategorias.map(x => `<option value="${escapeHtml(x)}">`).join('')}</datalist></div>
        <div class="rounded-xl border border-violet-500/20 bg-violet-500/5 p-3 text-sm">
          <p class="text-neutral-300">Precio de venta (calculado): <span id="prVenta" class="font-semibold text-white">—</span></p>
          <p class="text-neutral-300">Ganancia por unidad: <span id="prGanancia" class="font-semibold text-white">—</span></p>
        </div>
        <label class="tc-label" for="prDescripcion">Descripción</label>
        <textarea id="prDescripcion" rows="3" maxlength="600" class="tc-input">${escapeHtml(d.desc)}</textarea>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label class="tc-label" for="prAlmacenCodigo">Código en el almacén</label><input id="prAlmacenCodigo" class="tc-input" value="${escapeHtml(d.almacenCode || '')}"></div>
          <div><label class="tc-label" for="prAlmacenUrl">Enlace en el almacén</label><input id="prAlmacenUrl" class="tc-input" placeholder="https://..." value="${escapeHtml(d.almacenUrl || '')}"></div>
        </div>
        <label class="tc-label" for="prImg">Imagen (enlace o ID de Drive)</label>
        <input id="prImg" class="tc-input" value="${escapeHtml(d.img)}">
        <div class="flex flex-wrap gap-5 text-sm text-neutral-200">
          <label class="flex items-center gap-2"><input id="prHot" type="checkbox" ${d.hot ? 'checked' : ''}> Hot</label>
          <label class="flex items-center gap-2"><input id="prAgotado" type="checkbox" ${d.agotado ? 'checked' : ''}> Agotado</label>
        </div>
        <p id="prError" class="hidden text-sm text-red-300" role="alert"></p>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="tc-btn-ghost" data-cerrar>Cancelar</button>
          <button type="submit" class="tc-btn-primary" id="prGuardar">Guardar</button>
        </div>
      </form>
    </div>`;
  document.body.appendChild(overlay);

  const $ = (sel) => overlay.querySelector(sel);
  const actualizarVista = () => {
    const costo = Number($('#prAlmacen').value);
    if (costo > 0) {
      const venta = esCombo ? Number(d.price) : precioVentaPreview(costo);   // el combo tiene precio fijo
      $('#prVenta').textContent = colones(venta);
      $('#prGanancia').textContent = colones(gananciaVistaPrevia(venta, costo));
    } else {
      $('#prVenta').textContent = '—';
      $('#prGanancia').textContent = '—';
    }
  };
  $('#prAlmacen').addEventListener('input', actualizarVista);
  actualizarVista();

  const cerrar = () => overlay.remove();
  overlay.addEventListener('click', (e) => { if (e.target === overlay || e.target.closest('[data-cerrar]')) cerrar(); });
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { cerrar(); document.removeEventListener('keydown', esc); } });

  $('#prForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = {
      code: p?.code || '',
      name: $('#prNombre').value.trim(),
      brand: $('#prMarca').value.trim(),
      category: $('#prCat').value,
      subcategory: $('#prSubcat').value.trim(),
      specs: p?.specs || [],
      colors: p?.colors || [],
      agotadoAt: p?.agotadoAt || '',
      desc: $('#prDescripcion').value,
      almacen: $('#prAlmacen').value,
      discountPct: $('#prDescuento').value || 0,
      hot: $('#prHot').checked,
      img: $('#prImg').value.trim(),
      almacenCode: $('#prAlmacenCodigo').value.trim(),
      almacenUrl: $('#prAlmacenUrl').value.trim(),
      agotado: $('#prAgotado').checked,
    };
    const error = validar(datos);
    if (error) { $('#prError').textContent = error; $('#prError').classList.remove('hidden'); return; }
    $('#prGuardar').disabled = true;
    try {
      const out = await api('webGuardarProducto', datos);
      if (out.creado) productos.unshift(out.producto);
      else Object.assign(p, out.producto);
      toast(out.creado ? 'Producto creado.' : 'Cambios guardados.', 'success');
      cerrar();
      pintar();
    } catch (err) {
      $('#prError').textContent = err.message;
      $('#prError').classList.remove('hidden');
      $('#prGuardar').disabled = false;
    }
  });
  $('#prNombre').focus();
}

function validar(d) {
  if (!d.name) return 'Escribí el nombre del producto.';
  if (!(Number(d.almacen) > 0)) return 'El precio de almacén tiene que ser mayor que 0.';
  if (!(Number(d.discountPct) >= 0 && Number(d.discountPct) <= 95)) return 'El descuento tiene que estar entre 0 y 95%.';
  if (d.img && !/^https?:\/\//.test(d.img) && !/^[A-Za-z0-9_-]{20,}$/.test(d.img)) return 'La imagen tiene que ser un enlace (http o https) o un ID de Drive.';
  if (d.almacenUrl && !/^https?:\/\//.test(d.almacenUrl)) return 'El enlace del almacén tiene que empezar con http:// o https://.';
  return null;
}
