// ═══════════════════════════════════════════════════════════════
// Tech & Chic — Administración de usuarios (Fase A: roles)
// Solo para cuentas con rol Admin. Busca por nombre, usuario o correo
// y cambia el rol (Usuario, Vendedor, Admin). El servidor valida todo:
// esta pantalla solo oculta lo que no corresponde.
// ═══════════════════════════════════════════════════════════════
import { api, getSession } from '../api.js';
import { escapeHtml, toast } from '../modals.js';
import { icon } from '../icons.js';
import { parseHash } from '../route.js';
import { renderAdminProductos } from './admin-productos.js';
import { renderAdminPrecios } from './admin-precios.js';
import { renderAdminCatalogo } from './admin-catalogo.js';

const ROLES = ['Usuario', 'Vendedor', 'Admin'];
const ROL_DESCRIPCION = {
  Usuario: 'Compra y comenta productos de sus pedidos entregados.',
  Vendedor: 'Hace pedidos para sus clientes, descarga el catálogo y ve sus ventas.',
  Admin: 'Administra productos, precios, ventas y roles de todos.',
};

export async function renderAdmin(view) {
  const user = getSession()?.user;
  document.title = 'Administrar usuarios — Tech & Chic';

  if (!user) {
    view.innerHTML = noAccesoHtml('Iniciá sesión para continuar.');
    return;
  }
  if (user.rol !== 'Admin') {
    view.innerHTML = noAccesoHtml('Esta sección es solo para administradores.');
    return;
  }

  const seccion = parseHash().args[0];
  if (seccion === 'productos') { await renderAdminProductos(view); return; }
  if (seccion === 'precios') { await renderAdminPrecios(view); return; }
  if (seccion === 'catalogo') { await renderAdminCatalogo(view); return; }

  view.innerHTML = `
    <div class="tc-fade-in">
      ${menuAdmin('usuarios')}
      <h1 class="tc-section-title">Administrador</h1>
      <div class="tc-title-rule mt-2"></div>
      <p class="mt-4 text-sm text-neutral-300">Buscá una cuenta por nombre, usuario o correo para cambiar su rol. Toda cuenta nueva empieza como Usuario.</p>

      <label class="tc-label mt-6" for="admBuscar">Buscar cuenta</label>
      <input id="admBuscar" type="search" class="tc-input" autocomplete="off"
        placeholder="Nombre, usuario o correo" aria-describedby="admAyuda">
      <p id="admAyuda" class="mt-1.5 text-xs text-neutral-400">Escribí al menos 2 letras.</p>

      <div id="admMensaje" class="mt-4" role="status" aria-live="polite"></div>
      <ul id="admResultados" class="mt-4 space-y-3" aria-label="Resultados de la búsqueda"></ul>
    </div>`;

  const input = view.querySelector('#admBuscar');
  const lista = view.querySelector('#admResultados');
  const mensaje = view.querySelector('#admMensaje');
  let turno = 0;
  let temporizador = null;

  const buscar = async () => {
    const q = input.value.trim();
    const mio = ++turno;
    if (q.length < 2) {
      lista.innerHTML = '';
      mensaje.innerHTML = '';
      return;
    }
    mensaje.innerHTML = '<span class="tc-spinner"></span>';
    try {
      const out = await api('webBuscarUsuarios', { q });
      if (mio !== turno) return;   // llegó una búsqueda más nueva
      mensaje.innerHTML = out.usuarios.length
        ? `<p class="text-xs text-neutral-400">${out.usuarios.length} resultado(s)${out.usuarios.length >= out.limite ? ` (se muestran los primeros ${out.limite}: afiná la búsqueda)` : ''}.</p>`
        : '<p class="text-sm text-neutral-300">No encontramos cuentas con esa búsqueda.</p>';
      lista.innerHTML = out.usuarios.map(tarjeta).join('');
    } catch (err) {
      if (mio !== turno) return;
      lista.innerHTML = '';
      mensaje.innerHTML = `<p class="text-sm text-red-300">${escapeHtml(err.message)}</p>`;
    }
  };

  input.addEventListener('input', () => {
    clearTimeout(temporizador);
    temporizador = setTimeout(buscar, 300);
  });

  lista.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-rol]');
    if (!sel) return;
    const fila = sel.closest('[data-usuario]');
    const boton = fila.querySelector('[data-guardar]');
    const cambio = sel.value !== sel.dataset.actual;
    boton.disabled = !cambio;
    fila.querySelector('[data-descripcion]').textContent = ROL_DESCRIPCION[sel.value];
  });

  lista.addEventListener('click', async (e) => {
    const boton = e.target.closest('[data-guardar]');
    if (!boton) return;
    const fila = boton.closest('[data-usuario]');
    const sel = fila.querySelector('[data-rol]');
    const nuevo = sel.value;
    const nombre = fila.dataset.nombre;
    if (nuevo === 'Admin' || sel.dataset.actual === 'Admin') {
      if (!confirm(`¿Confirmás el cambio de rol de ${nombre} a ${nuevo}?`)) return;
    }
    boton.disabled = true;
    boton.innerHTML = '<span class="tc-spinner"></span>';
    try {
      const out = await api('webCambiarRol', { userId: fila.dataset.usuario, rol: nuevo });
      if (out.cambio) toast(`${nombre} ahora es ${nuevo}.`, 'success');
      else toast('Ese usuario ya tenía ese rol.', 'info');
      sel.dataset.actual = nuevo;
      fila.querySelector('[data-rol-actual]').textContent = nuevo;
      boton.innerHTML = 'Guardar rol';
      boton.disabled = true;
    } catch (err) {
      toast(err.message, 'error');
      boton.innerHTML = 'Guardar rol';
      boton.disabled = false;
    }
  });

  input.focus();
}

function tarjeta(u) {
  const opciones = ROLES.map(r => `<option value="${r}" ${r === u.rol ? 'selected' : ''}>${r}</option>`).join('');
  return `
    <li class="tc-panel p-4" data-usuario="${escapeHtml(u.id)}" data-nombre="${escapeHtml(u.nombre)}">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0">
          <p class="font-semibold text-neutral-100 truncate">${escapeHtml(u.nombre)}</p>
          <p class="text-sm text-neutral-300 truncate">@${escapeHtml(u.usuario)} · ${escapeHtml(u.email)}</p>
        </div>
        <span class="inline-flex items-center gap-1 rounded-full border border-violet-500/30 px-2.5 py-1 text-xs font-semibold text-violet-200" data-rol-actual>${escapeHtml(u.rol)}</span>
      </div>
      <div class="mt-3 flex flex-wrap items-end gap-2">
        <div class="min-w-0 flex-1">
          <label class="tc-label" for="rol-${escapeHtml(u.id)}">Rol</label>
          <select id="rol-${escapeHtml(u.id)}" class="tc-input tc-select" data-rol data-actual="${escapeHtml(u.rol)}">${opciones}</select>
        </div>
        <button type="button" class="tc-btn-secondary !py-2 !text-sm" data-guardar disabled>Guardar rol</button>
      </div>
      <p class="mt-2 text-xs text-neutral-400" data-descripcion>${escapeHtml(ROL_DESCRIPCION[u.rol])}</p>
    </li>`;
}

/** Pestañas del área de administración. */
export function menuAdmin(activa) {
  const item = (id, href, texto) => `<a href="${href}" class="tc-chip ${activa === id ? 'selected' : ''}" ${activa === id ? 'aria-current="page"' : ''}>${texto}</a>`;
  return `<nav class="mb-5 flex flex-wrap gap-2" aria-label="Administración">
    ${item('usuarios', '#/admin', 'Usuarios')}
    ${item('productos', '#/admin/productos', 'Productos')}
    ${item('precios', '#/admin/precios', 'Precios')}
    ${item('catalogo', '#/admin/catalogo', 'Catálogo')}
  </nav>`;
}

function noAccesoHtml(texto) {
  return `
    <div class="text-center py-20">
      <p class="mb-3 flex justify-center text-violet-300">${icon('alert', 'h-10 w-10')}</p>
      <p class="text-neutral-300 font-medium">${escapeHtml(texto)}</p>
      <a href="#/inicio" class="tc-btn-secondary mt-5 inline-flex">Volver al inicio</a>
    </div>`;
}
