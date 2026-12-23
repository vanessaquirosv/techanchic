// ═══════════════════════════════════════════════════════════════
// Tech & Chic — herramientas del catálogo (solo Admin)
// Revisar, corregir y deshacer marcas, y publicar el catálogo.
// El servidor valida el rol: esta pantalla solo muestra los botones.
// ═══════════════════════════════════════════════════════════════
import { api, getSession } from '../api.js';
import { escapeHtml, toast } from '../modals.js';
import { menuAdmin } from './admin.js';

const MODOS = {
  revisar: { titulo: n => n ? `Cambiarían ${n} producto(s).` : 'No hay marcas por corregir.' },
  corregir: { titulo: n => `Se corrigieron ${n} marca(s). Falta publicar el catálogo.`,
    pregunta: '¿Corregir las marcas ahora? Podés deshacerlo después.' },
  revertir: { titulo: n => `Se devolvieron ${n} marca(s) a como estaban. Falta publicar el catálogo.`,
    pregunta: '¿Devolver las marcas a como estaban antes de la corrección?' },
};

const fecha = iso => iso ? new Date(iso).toLocaleString('es-CR', { dateStyle: 'medium', timeStyle: 'short' }) : '';

/** Texto y lista del estado de la actualización desde el almacén. */
function estadoAlmacenHtml({ sync: s, sesionDesde }) {
  const sesion = sesionDesde
    ? `<p class="mt-2 text-xs text-neutral-400">Sesión de NEOS guardada el ${fecha(sesionDesde)}</p>`
    : '<p class="mt-2 text-xs text-neutral-400">Todavía no hay sesión de NEOS: corré renovar-sesion.cmd en la computadora.</p>';
  if (!s) return `<p>Aún no se ha actualizado desde aquí.</p>${sesion}`;
  if (s.estado === 'corriendo') {
    return `<p class="font-medium">Revisando NEOS: ${s.hechos} de ${s.total}…</p>
      <progress class="mt-2 w-full" max="${s.total}" value="${s.hechos}" aria-label="Avance"></progress>${sesion}`;
  }
  if (s.estado === 'error') return `<p class="text-red-300">${escapeHtml(s.mensaje)}</p><p class="text-xs text-neutral-400">${fecha(s.inicio)}</p>${sesion}`;
  const r = s.resumen;
  const titulo = r.pausa ? `Pausado: ${r.pausa} No se cambió nada.`
    : s.modo === 'simular' ? 'Revisión terminada. No se cambió nada.'
    : r.errorPublicacion ? `Se guardaron los cambios, pero no se publicó: ${r.errorPublicacion}`
    : r.publicado ? 'Tienda actualizada y publicada.' : 'No había nada que cambiar.';
  return `<p class="font-medium ${r.pausa || r.errorPublicacion ? 'text-red-300' : ''}">${escapeHtml(titulo)}</p>
    <p class="text-xs text-neutral-400">${fecha(s.fin)}${s.origen === 'diaria' ? ' · automática' : ''}</p>
    <ul class="mt-2 space-y-1">
      <li>Productos revisados: ${r.revisados}</li>
      <li>Costos que cambian: ${r.precios}</li>
      <li>Se agotan: ${r.agotados}</li>
      <li>Vuelven a estar disponibles: ${r.reactivados}</li>
      <li>Sin aplicar por cambiar más de 25 %: ${r.totalRetenidos}</li>
    </ul>
    ${r.retenidos.length ? `<ul class="mt-2 max-h-64 overflow-y-auto space-y-2 break-words">${r.retenidos.map(p =>
      `<li>${escapeHtml(p.name)}<br><span class="text-neutral-400">costo ${p.antes} → ${p.ahora}</span></li>`).join('')}</ul>` : ''}
    ${r.avisos.map(a => `<p class="mt-1 text-red-300">${escapeHtml(a)}</p>`).join('')}${sesion}`;
}

function iniciarAlmacen(view) {
  const caja = view.querySelector('#catSync');
  const botones = [...view.querySelectorAll('[data-sync]')];
  const cancelar = view.querySelector('[data-cancelar]');
  let espera = null;

  const pedir = async (datos) => {
    clearTimeout(espera);
    try {
      const out = await api('webSync', datos);
      if (!caja.isConnected) return;          // se cambió de pantalla
      const corriendo = out.sync?.estado === 'corriendo';
      caja.innerHTML = estadoAlmacenHtml(out);
      botones.forEach(b => { b.disabled = corriendo; });
      cancelar.hidden = !corriendo;
      if (corriendo) espera = setTimeout(() => pedir({ accion: 'estado' }), 10000);
    } catch (err) {
      if (!caja.isConnected) return;
      caja.innerHTML = `<p class="text-red-300">${escapeHtml(err.message)}</p>`;
      botones.forEach(b => { b.disabled = false; });
    }
  };

  botones.forEach(b => b.addEventListener('click', () => {
    if (b.dataset.sync === 'aplicar' && !confirm('¿Actualizar precios y agotados y publicar la tienda?')) return;
    botones.forEach(x => { x.disabled = true; });
    caja.innerHTML = '<span class="tc-spinner"></span>';
    pedir({ accion: 'iniciar', modo: b.dataset.sync });
  }));
  cancelar.addEventListener('click', () => pedir({ accion: 'cancelar' }));
  pedir({ accion: 'estado' });
}

export async function renderAdminCatalogo(view) {
  document.title = 'Catálogo — Tech & Chic';
  if (getSession()?.user?.rol !== 'Admin') {
    view.innerHTML = '<div class="text-center py-20"><p class="text-neutral-300 font-medium">Esta sección es solo para administradores.</p></div>';
    return;
  }
  view.innerHTML = `
    <div class="tc-fade-in">
      ${menuAdmin('catalogo')}
      <h1 class="tc-section-title">Administrador</h1>
      <div class="tc-title-rule mt-2"></div>

      <section class="mt-6" aria-labelledby="catAlmacen">
        <h2 id="catAlmacen" class="text-lg font-bold">Almacén</h2>
        <p class="mt-1 text-sm text-neutral-300">Actualiza precios y agotados contra NEOS. Tarda unos 15 minutos y sigue aunque cerrés la página. También corre solo cada mañana.</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <button type="button" class="tc-btn-secondary !py-2 !text-sm" data-sync="aplicar">Actualizar desde el almacén</button>
          <button type="button" class="tc-btn-secondary !py-2 !text-sm" data-sync="simular">Revisar sin cambiar</button>
          <button type="button" class="tc-btn-secondary !py-2 !text-sm" data-cancelar hidden>Cancelar</button>
        </div>
        <div id="catSync" class="mt-4 text-sm" role="status" aria-live="polite"><span class="tc-spinner"></span></div>
      </section>

      <section class="mt-8" aria-labelledby="catMarcas">
        <h2 id="catMarcas" class="text-lg font-bold">Marcas</h2>
        <p class="mt-1 text-sm text-neutral-300">Corrige las marcas mal puestas de una lista ya revisada. Primero revisá; nada cambia hasta que toqués “Corregir”.</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <button type="button" class="tc-btn-secondary !py-2 !text-sm" data-modo="revisar">Revisar marcas</button>
          <button type="button" class="tc-btn-secondary !py-2 !text-sm" data-modo="corregir">Corregir marcas</button>
          <button type="button" class="tc-btn-secondary !py-2 !text-sm" data-modo="revertir">Deshacer corrección</button>
        </div>
        <div id="catResultado" class="mt-4" role="status" aria-live="polite"></div>
      </section>

      <section class="mt-8" aria-labelledby="catPublicar">
        <h2 id="catPublicar" class="text-lg font-bold">Publicar en la tienda</h2>
        <p class="mt-1 text-sm text-neutral-300">Los cambios se ven en la tienda hasta que publiqués.</p>
        <p id="catUltima" class="mt-1 text-sm text-neutral-300"></p>
        <button type="button" id="catBtnPublicar" class="tc-btn-secondary mt-3 !py-2 !text-sm">Publicar catálogo</button>
        <div id="catPublicado" class="mt-3 text-sm" role="status" aria-live="polite"></div>
      </section>
    </div>`;

  const resultado = view.querySelector('#catResultado');
  const botones = [...view.querySelectorAll('[data-modo]')];

  // fecha de lo que la tienda tiene publicado (sin caché)
  fetch('data/catalog.json', { cache: 'no-store' })
    .then(r => r.json())
    .then(c => {
      const ultima = view.querySelector('#catUltima');
      if (ultima && c.updatedAt) ultima.textContent = `La tienda muestra el catálogo del ${new Date(c.updatedAt).toLocaleString('es-CR', { dateStyle: 'medium', timeStyle: 'short' })}`;
    })
    .catch(() => {});

  iniciarAlmacen(view);

  botones.forEach(b => b.addEventListener('click', async () => {
    const modo = b.dataset.modo;
    if (MODOS[modo].pregunta && !confirm(MODOS[modo].pregunta)) return;
    botones.forEach(x => { x.disabled = true; });
    resultado.innerHTML = '<span class="tc-spinner"></span>';
    try {
      const out = await api('webMarcas', { modo });
      resultado.innerHTML = `<p class="text-sm font-medium">${MODOS[modo].titulo(out.cambios.length)}</p>
        <ul class="mt-2 max-h-96 overflow-y-auto space-y-2 text-sm">
          ${out.cambios.map(c => `<li class="break-words"><span class="text-neutral-400">${escapeHtml(c.desde || '(vacía)')} → </span><strong>${escapeHtml(c.hacia || '(vacía)')}</strong><br><span class="text-neutral-300">${escapeHtml(c.name)}</span></li>`).join('')}
        </ul>`;
    } catch (err) {
      resultado.innerHTML = `<p class="text-sm text-red-300">${escapeHtml(err.message)}</p>`;
    } finally {
      botones.forEach(x => { x.disabled = false; });
    }
  }));

  view.querySelector('#catBtnPublicar').addEventListener('click', async (e) => {
    if (!confirm('¿Publicar el catálogo ahora?')) return;
    const boton = e.currentTarget;
    const aviso = view.querySelector('#catPublicado');
    boton.disabled = true;
    aviso.innerHTML = '<span class="tc-spinner"></span> Publicando…';
    try {
      const out = await api('webPublicarCatalogo', {});
      aviso.textContent = `Catálogo publicado: ${out.productos} productos. Se ve en la tienda en uno o dos minutos.`;
      toast('Catálogo publicado.', 'success');
    } catch (err) {
      // queda escrito en la pantalla, para que no se pierda como un aviso corto
      aviso.innerHTML = `<p class="text-red-300">No se publicó: ${escapeHtml(err.message)}</p>`;
    } finally {
      boton.disabled = false;
    }
  });
}
