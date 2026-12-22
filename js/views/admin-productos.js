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

      <div class="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_12rem]">
        <input id="prBuscar" type="search" class="tc-input" placeholder="Buscar por nombre, marca o código" aria-label="Buscar productos">
        <select id="prCategoria" class="tc-input tc-select" aria-label="Filtrar por categoría">
          <option value="">Todas las categorías</option>
          ${CATEGORIAS.map(c => `<option value="${c}">${c}</option>`).join('')}
          <option value="__sin">Sin categoría</option>
        </select>
      </div>
      <p id="prContador" class="mt-3 text-xs text-neutral-400" aria-live="polite"></p>
      <div id="prLista" class="mt-3 space-y-3"><span class="tc-spinner"></span></div>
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

  const pintar = () => {
    const q = view.querySelector('#prBuscar').value.trim().toLowerCase();
    const cat = view.querySelector('#prCategoria').value;
    const filtrados = productos.filter(p => {
      if (cat === '__sin' && p.category) return false;
      if (cat && cat !== '__sin' && p.category !== cat) return false;
      if (q && ![p.name, p.brand, p.code].some(x => String(x).toLowerCase().includes(q))) return false;
      return true;
    });
    contador.textContent = `${filtrados.length} de ${productos.length} productos`;
    lista.innerHTML = filtrados.slice(0, 200).map(fila).join('') ||
      (productos.length === 0
        ? '<div class="py-10 text-center"><p class="text-sm font-medium text-neutral-200">Todavía no hay productos en la hoja.</p><p class="mt-1 text-xs text-neutral-400">Creá el primero con Nuevo producto.</p></div>'
        : '<div class="py-10 text-center"><p class="text-sm font-medium text-neutral-200">No hay productos con esos criterios.</p><p class="mt-1 text-xs text-neutral-400">Probá otra búsqueda o cambiá la categoría.</p></div>');
    if (filtrados.length > 200) {
      lista.insertAdjacentHTML('beforeend', '<p class="text-xs text-neutral-400 text-center">Se muestran los primeros 200. Afiná la búsqueda.</p>');
    }
  };

  view.querySelector('#prBuscar').addEventListener('input', pintar);
  view.querySelector('#prCategoria').addEventListener('change', pintar);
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
          <p class="truncate text-xs text-neutral-400">${escapeHtml(p.brand || 'Sin marca')} · ${escapeHtml(p.category || 'Sin categoría')} · <span class="font-mono">${escapeHtml(p.code)}</span></p>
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
              ${CATEGORIAS.map(c => `<option value="${c}" ${c === d.category ? 'selected' : ''}>${c}</option>`).join('')}
            </select></div>
          <div><label class="tc-label" for="prDescuento">Descuento %</label><input id="prDescuento" type="number" min="0" max="95" class="tc-input" value="${escapeHtml(d.discountPct)}"></div>
        </div>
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
      const venta = precioVentaPreview(costo);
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
