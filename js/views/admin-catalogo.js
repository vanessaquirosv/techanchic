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

      <section class="mt-6" aria-labelledby="catMarcas">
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
