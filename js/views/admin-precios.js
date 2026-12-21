// ═══════════════════════════════════════════════════════════════
// Tech & Chic — Precios y costos operativos (Fase B, solo Admin)
// Misma disposición que la app de PC: redondeo, precio de venta
// (por rangos o por curva, con gráfica y tabla de ejemplo) y costos
// operativos. Al guardar, el servidor recalcula todos los precios
// y publica la tienda automáticamente.
// ═══════════════════════════════════════════════════════════════
import { api, getSession } from '../api.js';
import { escapeHtml, toast } from '../modals.js';
import { menuAdmin } from './admin.js';

export const DEFAULTS = {
  markupMode: 'curva',
  pricingCurve: { p1: { x: 300, y: 500 }, p2: { x: 10000, y: 62 }, p3: { x: 800000, y: 5 }, minPct: 3, maxPct: 900 },
  markupTiers: [
    { min: 0, max: 300, markup: 4 }, { min: 301, max: 307, markup: 3.95 },
    { min: 308, max: 314, markup: 3.9 }, { min: 315, max: 321, markup: 3.85 },
  ],
  roundStep: 100,
  opCostTiers: [
    { difMin: 0, difMax: 1000, costo: 3000 }, { difMin: 1001, difMax: 1500, costo: 2800 },
    { difMin: 1501, difMax: 2000, costo: 2600 }, { difMin: 2001, difMax: 2500, costo: 2400 },
    { difMin: 2501, difMax: 3000, costo: 2200 }, { difMin: 3001, difMax: 3500, costo: 2000 },
    { difMin: 3501, difMax: 4000, costo: 1800 }, { difMin: 4001, difMax: 4500, costo: 1600 },
    { difMin: 4501, difMax: 5000, costo: 1400 }, { difMin: 5001, difMax: 5500, costo: 1200 },
    { difMin: 5501, difMax: 6000, costo: 1000 }, { difMin: 6001, difMax: 7000, costo: 500 },
    { difMin: 7001, difMax: 999999999, costo: 0 },
  ],
};

const colones = (n) => '₡' + Math.round(Number(n) || 0).toLocaleString('es-CR').replace(/,/g, ' ');
const copia = (o) => JSON.parse(JSON.stringify(o));

// ── Cálculos (vista previa; el servidor es quien decide) ────────
function coefCurva(c) {
  const pts = [c.p1, c.p2, c.p3];
  const u = pts.map(p => Math.log(p.x)), v = pts.map(p => Math.log(p.y));
  const M = u.map(x => [1, x, x * x]);
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(M);
  const sub = (col) => det(M.map((row, i) => row.map((val, j) => (j === col ? v[i] : val)))) / D;
  return { a: sub(0), b: sub(1), c: sub(2) };
}
function gananciaCurva(costo, c) {
  const k = coefCurva(c);
  const lx = Math.log(Math.max(1, costo));
  let pct = Math.exp(k.a + k.b * lx + k.c * lx * lx);
  if (c.maxPct > 0) pct = Math.min(pct, c.maxPct);
  if (c.minPct > 0) pct = Math.max(pct, c.minPct);
  return pct;
}
function multiplicadorRangos(costo, rangos) {
  const tramo = rangos.find(t => costo >= t.min && costo <= t.max) || rangos[rangos.length - 1];
  return tramo ? tramo.markup : 0;
}
function gananciaPct(costo, cfg) {
  return cfg.markupMode === 'rangos' ? multiplicadorRangos(costo, cfg.markupTiers) * 100 : gananciaCurva(costo, cfg.pricingCurve);
}
function precioVenta(costo, cfg) {
  const c = Math.max(0, Number(costo) || 0);
  const base = c + c * gananciaPct(c, cfg) / 100;
  const paso = Number(cfg.roundStep) || 0;
  if (paso <= 0) return Math.round(base);
  return Math.ceil((base - Math.max(1e-6, base * 1e-9)) / paso) * paso;
}
export function costoOperativo(diferencia, tramos) {
  const d = Math.max(0, Math.round(Number(diferencia) || 0));
  const t = tramos.find(x => d >= x.difMin && d <= x.difMax);
  return t ? t.costo : 0;
}

/** Errores visibles antes de guardar. null si todo cuadra. */
function validarVista(cfg) {
  if (cfg.markupMode === 'curva') {
    const c = cfg.pricingCurve;
    const xs = [c.p1.x, c.p2.x, c.p3.x];
    if ([c.p1, c.p2, c.p3].some(p => !(p.x > 0) || !(p.y > 0))) return 'Los puntos de la curva tienen que ser mayores que 0.';
    if (xs[0] === xs[1] || xs[1] === xs[2] || xs[0] === xs[2]) return 'Los tres puntos tienen que tener precios distintos.';
    if (!(c.maxPct >= c.minPct)) return 'El tope mínimo no puede ser mayor que el máximo.';
  } else {
    const r = [...cfg.markupTiers].sort((a, b) => a.min - b.min);
    if (!r.length || r[0].min !== 0) return 'El primer rango tiene que empezar en 0.';
    for (let i = 1; i < r.length; i++) if (r[i].min !== r[i - 1].max + 1) return 'Los rangos tienen huecos o se traslapan.';
  }
  if (!(cfg.roundStep >= 0)) return 'El redondeo tiene que ser 0 o mayor.';
  return null;
}

// ── Vista ───────────────────────────────────────────────────────
export async function renderAdminPrecios(view) {
  const user = getSession()?.user;
  document.title = 'Precios — Tech & Chic';
  if (user?.rol !== 'Admin') {
    view.innerHTML = '<div class="text-center py-20"><p class="text-neutral-300 font-medium">Esta sección es solo para administradores.</p></div>';
    return;
  }
  view.innerHTML = `<div class="tc-fade-in">${menuAdmin('precios')}<h1 class="tc-section-title">Administrador</h1><div class="tc-title-rule mt-2"></div><div class="mt-6"><span class="tc-spinner"></span></div></div>`;

  let cfg;
  try {
    cfg = (await api('webObtenerConfigPrecios', {})).config;
  } catch (err) {
    view.innerHTML = `<div class="tc-fade-in">${menuAdmin('precios')}<p class="text-sm text-red-300">${escapeHtml(err.message)}</p></div>`;
    return;
  }
  cfg.pricingCurve = cfg.pricingCurve || copia(DEFAULTS.pricingCurve);
  cfg.markupTiers = cfg.markupTiers || copia(DEFAULTS.markupTiers);
  cfg.opCostTiers = cfg.opCostTiers || copia(DEFAULTS.opCostTiers);

  view.innerHTML = `
    <div class="tc-fade-in">
      ${menuAdmin('precios')}
      <h1 class="tc-section-title">Precios</h1>
      <div class="tc-title-rule mt-2"></div>

      <section class="tc-panel mt-6 p-5">
        <p class="text-xs font-semibold uppercase tracking-wider text-violet-300">Redondeo del precio de venta</p>
        <div class="mt-3 flex flex-wrap items-center gap-3">
          <label class="text-sm font-semibold text-neutral-100" for="pcRedondeo">Redondear siempre hacia arriba a múltiplos de (₡):</label>
          <input id="pcRedondeo" type="number" min="0" class="tc-input !w-32" value="${cfg.roundStep}">
          <span id="pcEjemploRedondeo" class="text-xs text-neutral-400"></span>
        </div>
        <p class="mt-2 text-xs text-neutral-400">Se aplica al precio que sale del <strong>precio de almacén</strong>. Los descuentos y los precios de los combos se respetan tal cual. Usá <strong>0</strong> para desactivar el redondeo.</p>
      </section>

      <div class="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section class="tc-panel p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs font-semibold uppercase tracking-wider text-violet-300">Precio de venta (margen degresivo)</p>
            <button type="button" id="pcDefecto" class="tc-btn-ghost !py-1 !text-xs">Puntos por defecto</button>
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Método de precios">
            <button type="button" data-modo="rangos" class="tc-chip">Por rangos</button>
            <button type="button" data-modo="curva" class="tc-chip">Por curva</button>
            <span class="text-xs text-neutral-400">La tabla de rangos queda guardada por si querés volver.</span>
          </div>
          <div id="pcMetodo" class="mt-4"></div>
        </section>

        <section class="tc-panel flex flex-col p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs font-semibold uppercase tracking-wider text-violet-300">Costos operativos (según diferencia del carrito)</p>
            <div class="flex gap-2">
              <button type="button" id="pcExportar" class="tc-btn-ghost !py-1 !text-xs">Descargar CSV</button>
              <label class="tc-btn-ghost !py-1 !text-xs cursor-pointer">Subir CSV<input type="file" id="pcImportar" accept=".csv,text/csv" class="sr-only"></label>
              <button type="button" id="pcAgregarTramo" class="tc-btn-ghost !py-1 !text-xs">+ Agregar regla</button>
            </div>
          </div>
          <div id="pcTramos" class="mt-4 space-y-2"></div>
          <p class="mt-2 text-xs text-neutral-400">Columnas del CSV: difMinima, difMaxima, costo.</p>
        </section>
      </div>

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" id="pcGuardar" class="tc-btn-primary">Guardar cambios de precios</button>
        <button type="button" id="pcRestaurar" class="tc-btn-ghost">Restaurar valores por defecto</button>
        <span class="text-xs text-neutral-400">Al guardar se recalculan todos los precios y la tienda se actualiza sola.</span>
      </div>

      <section class="tc-panel mt-6 p-5">
        <p class="text-xs font-semibold uppercase tracking-wider text-violet-300">Simulador</p>
        <div class="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div class="flex flex-wrap items-center gap-2">
            <label class="text-sm text-neutral-200" for="pcSimAlmacen">Precio de almacén:</label>
            <input id="pcSimAlmacen" type="number" min="0" class="tc-input !w-36" value="10000">
            <span id="pcSimVenta" class="text-sm font-semibold text-white"></span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <label class="text-sm text-neutral-200" for="pcSimDif">Diferencia del carrito:</label>
            <input id="pcSimDif" type="number" min="0" class="tc-input !w-36" value="4000">
            <span id="pcSimCosto" class="text-sm font-semibold text-white"></span>
          </div>
        </div>
      </section>
      <p id="pcError" class="mt-4 hidden text-sm text-red-300" role="alert"></p>
    </div>`;

  const $ = (sel) => view.querySelector(sel);
  let estado = cfg;

  const pintarMetodo = () => {
    view.querySelectorAll('[data-modo]').forEach(b => b.classList.toggle('selected', b.dataset.modo === estado.markupMode));
    $('#pcMetodo').innerHTML = estado.markupMode === 'curva' ? htmlCurva(estado) : htmlRangos(estado);
  };
  const pintarTramos = () => {
    $('#pcTramos').innerHTML = estado.opCostTiers.map((t, i) => `
      <div class="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2" data-tramo="${i}">
        <input class="tc-input" type="number" data-campo="difMin" value="${t.difMin}" aria-label="Diferencia mínima">
        <input class="tc-input" type="number" data-campo="difMax" value="${t.difMax}" aria-label="Diferencia máxima">
        <input class="tc-input" type="number" data-campo="costo" value="${t.costo}" aria-label="Costo a aplicar">
        <button type="button" class="tc-btn-ghost !px-2 text-red-300" data-borrar aria-label="Quitar regla">×</button>
      </div>`).join('') + '<div class="grid grid-cols-3 gap-2 text-xs text-neutral-400"><span>Dif. mínima (₡)</span><span>Dif. máxima (₡)</span><span>Costo a aplicar (₡)</span></div>';
  };
  const pintarSimulador = () => {
    $('#pcSimVenta').textContent = '→ venta: ' + colones(precioVenta(Number($('#pcSimAlmacen').value), estado));
    $('#pcSimCosto').textContent = '→ costo operativo: ' + colones(costoOperativo(Number($('#pcSimDif').value), estado.opCostTiers));
    $('#pcEjemploRedondeo').textContent = `Ej.: ₡10 235 → ${colones(redondeoEjemplo(estado.roundStep))}`;
  };
  const pintarSalida = () => { const salida = $('#pcSalida'); if (salida) salida.innerHTML = htmlSalidaCurva(estado); };
  const pintarTodo = () => { pintarMetodo(); pintarTramos(); pintarSimulador(); };

  // Métodos (los listeners van a esta vista, que se creá en cada entrada)
  const raiz = view.querySelector('.tc-fade-in');
  raiz.addEventListener('click', (e) => {
    const modo = e.target.closest('[data-modo]');
    if (modo) { estado.markupMode = modo.dataset.modo; pintarTodo(); }
    if (e.target.closest('#pcDefecto')) {
      estado.pricingCurve = copia(DEFAULTS.pricingCurve); pintarTodo();
      toast('Puntos de la curva restaurados (sin guardar todavía).', 'info');
    }
    const borrar = e.target.closest('[data-borrar]');
    if (borrar) { estado.opCostTiers.splice(Number(borrar.closest('[data-tramo]').dataset.tramo), 1); pintarTramos(); pintarSimulador(); }
    if (e.target.closest('#pcAgregarTramo')) {
      const ult = estado.opCostTiers[estado.opCostTiers.length - 1];
      const min = ult ? ult.difMax + 1 : 0;
      estado.opCostTiers.push({ difMin: min, difMax: min + 999, costo: 0 });
      pintarTramos();
    }
    if (e.target.closest('#pcRestaurar')) {
      if (!confirm('¿Volver a los valores por defecto? Todavía no se guarda hasta que toques Guardar.')) return;
      estado = { ...estado, markupMode: 'curva', pricingCurve: copia(DEFAULTS.pricingCurve), markupTiers: copia(DEFAULTS.markupTiers), roundStep: DEFAULTS.roundStep, opCostTiers: copia(DEFAULTS.opCostTiers) };
      $('#pcRedondeo').value = estado.roundStep;
      pintarTodo();
    }
  });

  // Cambios en campos
  raiz.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'pcRedondeo') estado.roundStep = Number(el.value);
    if (el.dataset.curva) {
      const [p, campo] = el.dataset.curva.split('.');
      estado.pricingCurve[p][campo] = Number(el.value);
      pintarSalida();
    }
    if (el.dataset.tiers) {
      const [i, campo] = el.dataset.tiers.split('.');
      estado.markupTiers[Number(i)][campo] = campo === 'markup' ? Number(el.value) / 100 : Number(el.value);
    }
    if (el.id === 'pcTopeMin') { estado.pricingCurve.minPct = Number(el.value); pintarSalida(); }
    if (el.id === 'pcTopeMax') { estado.pricingCurve.maxPct = Number(el.value); pintarSalida(); }
    const tramo = el.closest('[data-tramo]');
    if (tramo && el.dataset.campo) {
      const campo = el.dataset.campo;
      estado.opCostTiers[Number(tramo.dataset.tramo)][campo === 'difMin' ? 'difMin' : campo === 'difMax' ? 'difMax' : 'costo'] = Number(el.value);
    }
    pintarSimulador();
  });

  // CSV de costos operativos
  $('#pcExportar').addEventListener('click', () => {
    const csv = 'difMinima,difMaxima,costo\n' + estado.opCostTiers.map(t => `${t.difMin},${t.difMax},${t.costo}`).join('\n');
    descargar('costos-operativos.csv', csv);
  });
  $('#pcImportar').addEventListener('change', async (e) => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    const lineas = (await archivo.text()).trim().split(/\r?\n/).slice(1);
    const tramos = lineas.map(l => l.split(',').map(x => Number(String(x).replace(/[₡%\s.]/g, '').replace(',', '.'))))
      .filter(v => v.length === 3 && v.every(n => !Number.isNaN(n)))
      .map(([difMin, difMax, costo]) => ({ difMin, difMax, costo }));
    if (!tramos.length) { toast('El CSV no tiene tramos válidos.', 'error'); return; }
    if (!confirm(`¿Reemplazar los ${estado.opCostTiers.length} tramos actuales por ${tramos.length} del archivo?`)) return;
    estado.opCostTiers = tramos;
    pintarTramos(); pintarSimulador();
  });

  // Guardar
  $('#pcGuardar').addEventListener('click', async () => {
    const error = validarVista(estado);
    const errEl = $('#pcError');
    if (error) { errEl.textContent = error; errEl.classList.remove('hidden'); return; }
    errEl.classList.add('hidden');
    const boton = $('#pcGuardar');
    boton.disabled = true;
    boton.innerHTML = '<span class="tc-spinner"></span> Guardando…';
    try {
      const out = await api('webGuardarConfigPrecios', estado);
      toast(out.publicado
        ? `Precios guardados: ${out.recalculados} productos recalculados y tienda actualizada.`
        : `Precios guardados, pero la tienda no se actualizó: ${out.errorPublicacion}`, out.publicado ? 'success' : 'error');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      boton.disabled = false;
      boton.textContent = 'Guardar cambios de precios';
    }
  });

  $('#pcSimAlmacen').addEventListener('input', pintarSimulador);
  $('#pcSimDif').addEventListener('input', pintarSimulador);
  $('#pcRedondeo').value = estado.roundStep;
  pintarTodo();
}

function redondeoEjemplo(paso) {
  const v = 10235;
  if (!paso) return v;
  return Math.ceil(v / paso) * paso;
}

function htmlCurva(cfg) {
  const c = cfg.pricingCurve;
  const pts = [['Barato', c.p1], ['Medio', c.p2], ['Caro', c.p3]];
  return `
    <p class="text-xs text-neutral-400">Dale tres referencias —un producto barato, uno medio y uno caro— y la curva calcula sola el porcentaje de <strong>todos</strong> los precios intermedios. X = precio de almacén, Y = % de ganancia que se le suma.</p>
    <div class="mt-3 overflow-hidden rounded-xl border border-violet-500/15">
      <div class="grid grid-cols-[6rem_1fr_1fr] bg-violet-500/10 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
        <span>Punto</span><span>X · precio de almacén (₡)</span><span>Y · ganancia (%)</span>
      </div>
      ${pts.map(([nombre, p], i) => `
        <div class="grid grid-cols-[6rem_1fr_1fr] items-center gap-2 px-3 py-2">
          <span class="text-sm text-neutral-300">${nombre}</span>
          <input class="tc-input" type="number" min="1" data-curva="p${i + 1}.x" value="${p.x}" aria-label="${nombre}: precio de almacén">
          <input class="tc-input" type="number" min="1" data-curva="p${i + 1}.y" value="${p.y}" aria-label="${nombre}: ganancia %">
        </div>`).join('')}
    </div>
    <div class="mt-3 flex flex-wrap items-center gap-3 text-sm text-neutral-300">
      <label for="pcTopeMin">Ganancia mínima (%)</label><input id="pcTopeMin" type="number" min="0" class="tc-input !w-24" value="${c.minPct}">
      <label for="pcTopeMax">máxima (%)</label><input id="pcTopeMax" type="number" min="0" class="tc-input !w-24" value="${c.maxPct}">
      <span class="text-xs text-neutral-400">Topes de seguridad. 0 = sin tope.</span>
    </div>
    <div id="pcSalida">${htmlSalidaCurva(cfg)}</div>`;
}

function htmlSalidaCurva(cfg) {
  const muestra = [500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000];
  const error = validarVista(cfg);
  return `
    <p class="mt-3 text-sm ${error ? 'text-red-300' : 'text-emerald-300'}">${error ? '✕ ' + escapeHtml(error) : '✓ Curva válida: la ganancia baja parejo y el precio de venta siempre sube.'}</p>
    <div class="mt-3">${graficaCurva(cfg)}</div>
    <div class="mt-4 max-h-64 overflow-y-auto rounded-xl border border-violet-500/15">
      <div class="grid grid-cols-3 bg-violet-500/10 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
        <span>Precio de almacén</span><span class="text-right">Ganancia sobre almacén (%)</span><span class="text-right">Precio de venta</span>
      </div>
      ${muestra.map(m => `
        <div class="grid grid-cols-3 border-t border-violet-500/10 px-3 py-2 text-sm">
          <span>${colones(m)}</span><span class="text-right">${gananciaPct(m, cfg).toFixed(1)} %</span><span class="text-right font-semibold">${colones(precioVenta(m, cfg))}</span>
        </div>`).join('')}
    </div>`;
}

function htmlRangos(cfg) {
  return `
    <p class="text-xs text-neutral-400">Cada rango tiene una ganancia fija. Los rangos tienen que empezar en 0 y no pueden tener huecos.</p>
    <div class="mt-3 space-y-2">
      ${cfg.markupTiers.map((t, i) => `
        <div class="grid grid-cols-3 items-center gap-2">
          <input class="tc-input" type="number" value="${t.min}" data-tiers="${i}.min" aria-label="Desde">
          <input class="tc-input" type="number" value="${t.max}" data-tiers="${i}.max" aria-label="Hasta">
          <input class="tc-input" type="number" value="${Math.round(t.markup * 10000) / 100}" data-tiers="${i}.markup" aria-label="Ganancia %">
        </div>`).join('')}
    </div>`;
}

function graficaCurva(cfg) {
  const W = 600, H = 220, L = 40, R = 16, T = 16, B = 28;
  const xMin = Math.log(100), xMax = Math.log(2000000);
  const yMax = cfg.pricingCurve.maxPct > 0 ? cfg.pricingCurve.maxPct : 900;
  const px = (x) => L + (Math.log(x) - xMin) / (xMax - xMin) * (W - L - R);
  const py = (y) => T + (1 - Math.min(y, yMax) / yMax) * (H - T - B);
  const puntos = [];
  for (let i = 0; i <= 80; i++) {
    const x = Math.exp(xMin + (xMax - xMin) * i / 80);
    puntos.push(`${px(x).toFixed(1)},${py(gananciaCurva(x, cfg.pricingCurve)).toFixed(1)}`);
  }
  const marcas = [cfg.pricingCurve.p1, cfg.pricingCurve.p2, cfg.pricingCurve.p3]
    .map(p => `<circle cx="${px(p.x).toFixed(1)}" cy="${py(p.y).toFixed(1)}" r="4" fill="#e879f9"/>`).join('');
  return `
    <svg viewBox="0 0 ${W} ${H}" class="w-full rounded-xl bg-black/30" role="img" aria-label="Gráfica de la ganancia según el precio de almacén">
      <text x="6" y="${T + 10}" fill="#8b8b96" font-size="12">${yMax}%</text>
      <text x="${L}" y="${H - 8}" fill="#8b8b96" font-size="12">₡100</text>
      <text x="${W - R - 40}" y="${H - 8}" fill="#8b8b96" font-size="12">₡2M</text>
      <polyline points="${puntos.join(' ')}" fill="none" stroke="#a78bfa" stroke-width="2"/>
      ${marcas}
    </svg>`;
}

function descargar(nombre, texto) {
  const blob = new Blob(['\ufeff' + texto], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
  URL.revokeObjectURL(url);
}
