// ═══════════════════════════════════════════════════════════════
// Tech & Chic — cliente del backend (Google Apps Script)
// Si TC_CONFIG.appsScriptUrl está vacío se activa un MODO DEMO
// local (todo se guarda en este navegador) para poder probar la
// página completá sin infraestructura.
// ═══════════════════════════════════════════════════════════════
import { isDemoBackend } from './demo.js';
export { isDemoBackend };
import { TC_CONFIG } from './tc-config.js';
import { loadCatalog } from './catalog.js';
import { computeOperationalCost, discountedPrice } from './pricing.js';

export const ORDER_STATUSES = [
  'Pendiente de confirmación',
  'Solicitando al almacén',
  'Recibiendo Productos',
  'Coordinando Envío o Retirada',
  'Entrega Completada',
];

export const STATUS_NOTES = {
  'Pendiente de confirmación': 'Recibimos tu orden. Te confirmaremos por WhatsApp o Instagram.',
  'Solicitando al almacén': 'Estamos verificando la disponibilidad de cada producto con el almacén.',
  'Recibiendo Productos': 'Productos solicitados. Este paso puede tardar entre 1 y 2 días.',
  'Coordinando Envío o Retirada': 'Estamos coordinando contigo la mejor hora y forma de entrega.',
  'Entrega Completada': '¡Entregado! Gracias por comprar en Tech & Chic.',
};

// ── Sesión ──────────────────────────────────────────────────────
const SESSION_KEY = 'tc_session';

export function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
  catch { return null; }
}
export function setSession(token, user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ token, user }));
  window.dispatchEvent(new CustomEvent('tc:auth-changed', { detail: { user } }));
}
export function updateSessionUser(user) {
  const s = getSession();
  if (s) setSession(s.token, user);
}
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new CustomEvent('tc:auth-changed', { detail: { user: null } }));
}


// ── Llamada genérica ────────────────────────────────────────────
export async function api(action, data = {}) {
  if (isDemoBackend()) return mockApi(action, data);

  const session = getSession();
  let res;
  try {
    res = await fetch(TC_CONFIG.appsScriptUrl, {
      method: 'POST',
      // text/plain evita el preflight CORS con Apps Script
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: session?.token || '', data }),
    });
  } catch {
    throw new Error('No pudimos conectar. Revisá tu internet e intenta de nuevo.');
  }
  if (!res.ok) throw new Error('Algo salió mal de nuestro lado. Intenta de nuevo en unos minutos.');
  const out = await res.json().catch(() => null);
  if (!out || out.ok !== true) throw new Error(out?.error || 'Algo salió mal de nuestro lado. Intenta de nuevo en unos minutos.');
  // Al entrar o registrarse, el servidor devuelve el token y el usuario: se guardan aquí.
  if ((action === 'login' || action === 'register') && out.token && out.user) {
    setSession(out.token, out.user);
  }
  return out;
}

// ═══════════════════════════════════════════════════════════════
// MODO DEMO (sin Apps Script): simula el backend en localStorage.
// La lógica replica lo que hará el Apps Script real.
// ═══════════════════════════════════════════════════════════════

const DB_ORDERS = 'tc_demo_orders';
const DB_USERS = 'tc_demo_users';
const DB_REVIEWS = 'tc_demo_reviews';

const dbRead = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch { return {}; } };
const dbWrite = (k, v) => localStorage.setItem(k, JSON.stringify(v));

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function randCode(len = 6) {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  const rnd = crypto.getRandomValues(new Uint8Array(len));
  for (let i = 0; i < len; i++) out += chars[rnd[i] % chars.length];
  return out;
}

/** Precio efectivo (con descuento) y diferencia de un producto del catálogo. */
function priceInfo(prod) {
  const price = discountedPrice(prod.price, prod.discountPct);
  // `almacen` solo existe en el catálogo demo; en producción esto lo sabe el servidor.
  const almacen = typeof prod.almacen === 'number' ? prod.almacen : null;
  return { price, dif: almacen == null ? null : Math.max(0, price - almacen) };
}

/** Vendedores de la demo (código → userId). El de producción vive en la hoja Vendedores. */
// La demo tiene una sola cuenta admin (demo-tester); LUIS y VANESSA apuntan a ella para probar.
const DEMO_VENDEDORES = { CARLA: 'demo-vendedora', LUIS: 'demo-tester', VANESSA: 'demo-tester' };
/** Valida el código de vendedor de la demo. Devuelve su userId o lanza error. */
function demoVendedor(codigo) {
  const c = String(codigo || '').trim().toUpperCase();
  if (!c) return null;
  const id = DEMO_VENDEDORES[c];
  if (!id) throw new Error('Ese código de vendedor no existe o ya no está activo.');
  return id;
}

async function resolveItems(items, conCodigo = false) {
  const cat = await loadCatalog();
  const out = [];
  for (const it of items || []) {
    const prod = cat.products.find(p => p.code === it.code);
    if (!prod) continue;
    const { price: precio, dif } = priceInfo(prod);
    const price = conCodigo ? Math.round(precio * 0.95) : precio;
    out.push({
      code: prod.code,
      name: prod.name,
      color: it.color || '',
      qty: Math.max(1, Math.min(99, it.qty || 1)),
      unitPrice: price,
      dif,
    });
  }
  return out;
}

function quoteFromItems(items) {
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const difs = items.map(i => i.dif);
  const difTotal = difs.some(d => d == null)
    ? null
    : items.reduce((s, i) => s + i.dif * i.qty, 0);
  const opCost = difTotal == null ? null : computeOperationalCost(difTotal);
  return { subtotal, opCost, total: opCost == null ? subtotal : subtotal + opCost };
}

/** Busca el usuario de la sesión DENTRO del mapa dado (misma referencia que se persiste). */
function currentMockUser(users) {
  const s = getSession();
  if (!s?.token) return null;
  return Object.values(users).find(u => u.token === s.token) || null;
}

function publicUser(u) {
  return {
    id: u.id, usuario: u.usuario, nombre: u.nombre, email: u.email,
    direccion: u.direccion || '', fotoUrl: u.fotoUrl || '',
    rol: rolOf(u),
  };
}

// ── Roles (Fase A, réplica en demo de Roles.gs del servidor) ──
const ROLES = ['Usuario', 'Vendedor', 'Admin'];
const DB_ROLES_LOG = 'tc_demo_roles_log';
const normTxt = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
function rolOf(u) { return ROLES.includes(u?.rol) ? u.rol : 'Usuario'; }
function requireDemoRol(users, roles) {
  const actor = currentMockUser(users);
  if (!actor) throw new Error('Tu sesión venció. Iniciá sesión de nuevo para seguir.');
  if (!roles.includes(rolOf(actor))) throw new Error('No tenés permiso para esta acción.');
  return actor;
}

async function mockApi(action, data) {
  // pequeña latencia para que la UX (spinners) sea realista
  await new Promise(r => setTimeout(r, 220));
  const users = dbRead(DB_USERS);
  const orders = dbRead(DB_ORDERS);
  const reviews = dbRead(DB_REVIEWS);

  switch (action) {
    // ── Carrito / órdenes ──
    case 'quoteCart': {
      const vendedorId = demoVendedor(data.codigo);
      const items = await resolveItems(data.items, !!vendedorId);
      return { ok: true, items, codigoAplicado: !!vendedorId, descuentoCodigo: vendedorId ? 5 : 0, ...quoteFromItems(items) };
    }

    case 'createOrder': {
      const vendedorId = demoVendedor(data.codigo);
      const items = await resolveItems(data.items, !!vendedorId);
      if (!items.length) throw new Error('Tu carrito está vacío. Agregá productos para ordenar.');
      const q = quoteFromItems(items);
      let code;
      do { code = 'TC-' + randCode(6); } while (orders[code]);
      const user = currentMockUser(users);
      const order = {
        code,
        codigoVendedor: vendedorId ? String(data.codigo).trim().toUpperCase() : '',
        createdAt: new Date().toISOString(),
        canal: data.canal || 'WhatsApp',
        buyer: {
          nombre: data.buyer?.nombre || user?.nombre || '',
          direccion: data.buyer?.direccion || user?.direccion || '',
          userId: user?.id || '',
        },
        items: items.map(i => ({
          code: i.code, name: i.name, color: i.color, qty: i.qty,
          unitPrice: i.unitPrice, subEstado: '',
        })),
        subtotal: q.subtotal,
        opCost: q.opCost,
        total: q.total,
        status: ORDER_STATUSES[0],
        history: [{ status: ORDER_STATUSES[0], at: new Date().toISOString() }],
      };
      orders[code] = order;
      dbWrite(DB_ORDERS, orders);
      return { ok: true, code, order };
    }

    case 'getOrder': {
      const code = String(data.code || '').trim().toUpperCase();
      const order = orders[code];
      if (!order) throw new Error('No encontramos una compra con ese código. Revisá que esté completo, por ejemplo TC-A1B2C3.');
      return { ok: true, order };
    }

    case 'getMyOrders': {
      const user = currentMockUser(users);
      if (!user) throw new Error('Tu sesión venció. Iniciá sesión de nuevo para seguir.');
      const mine = Object.values(orders)
        .filter(o => o.buyer?.userId === user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { ok: true, orders: mine };
    }

    // ── Cuentas ──
    case 'register': {
      const { usuario, nombre, email, password } = data;
      if (!usuario || !nombre || !email || !password) throw new Error('Faltan datos: completá nombre, usuario, correo y contraseña.');
      if (password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
      const uNorm = usuario.trim().toLowerCase();
      const eNorm = email.trim().toLowerCase();
      if (Object.values(users).some(u => u.usuario.toLowerCase() === uNorm)) throw new Error('Ese nombre de usuario ya está en uso. Prueba con otro.');
      if (Object.values(users).some(u => u.email.toLowerCase() === eNorm)) throw new Error('Ya hay una cuenta con ese correo. ¿Querés iniciar sesión?');
      const id = 'U' + Date.now().toString(36);
      const salt = randCode(8);
      const user = {
        id, usuario: usuario.trim(), nombre: nombre.trim(), email: email.trim(),
        direccion: data.direccion || '', fotoUrl: '',
        salt, hash: await sha256(salt + password),
        token: 'tok_' + randCode(20),
        createdAt: new Date().toISOString(),
        cart: [],
      };
      users[id] = user;
      dbWrite(DB_USERS, users);
      setSession(user.token, publicUser(user));
      return { ok: true, token: user.token, user: publicUser(user) };
    }

    case 'login': {
      const idNorm = String(data.id || '').trim().toLowerCase();
      const user = Object.values(users).find(u =>
        u.email.toLowerCase() === idNorm || u.usuario.toLowerCase() === idNorm);
      if (!user) throw new Error('Revisá tu usuario o correo y tu contraseña.');
      const hash = await sha256(user.salt + (data.password || ''));
      if (hash !== user.hash) throw new Error('Revisá tu usuario o correo y tu contraseña.');
      user.token = 'tok_' + randCode(20);
      dbWrite(DB_USERS, users);
      setSession(user.token, publicUser(user));
      return { ok: true, token: user.token, user: publicUser(user) };
    }

    case 'logout': {
      const user = currentMockUser(users);
      if (user) { user.token = ''; dbWrite(DB_USERS, users); }
      clearSession();
      return { ok: true };
    }

    case 'updateProfile': {
      const user = currentMockUser(users);
      if (!user) throw new Error('Tu sesión venció. Iniciá sesión de nuevo para seguir.');
      const { field, value } = data;
      if (field === 'usuario') {
        const v = String(value || '').trim();
        if (!v) throw new Error('El nombre de usuario no puede estar vacío.');
        if (Object.values(users).some(u => u.id !== user.id && u.usuario.toLowerCase() === v.toLowerCase()))
          throw new Error('Ese nombre de usuario ya está en uso. Prueba con otro.');
        user.usuario = v;
      } else if (field === 'nombre') {
        if (!String(value || '').trim()) throw new Error('El nombre no puede estar vacío.');
        user.nombre = String(value).trim();
      } else if (field === 'email') {
        const v = String(value || '').trim();
        if (!/.+@.+\..+/.test(v)) throw new Error('Escribí un correo válido, por ejemplo nombre@correo.com.');
        if (Object.values(users).some(u => u.id !== user.id && u.email.toLowerCase() === v.toLowerCase()))
          throw new Error('Ya hay una cuenta con ese correo. ¿Querés iniciar sesión?');
        user.email = v;
      } else if (field === 'direccion') {
        user.direccion = String(value || '').trim();
      } else if (field === 'fotoUrl') {
        user.fotoUrl = String(value || '').trim();
      } else {
        throw new Error('Campo desconocido.');
      }
      dbWrite(DB_USERS, users);
      updateSessionUser(publicUser(user));
      return { ok: true, user: publicUser(user) };
    }

    case 'changePassword': {
      const user = currentMockUser(users);
      if (!user) throw new Error('Tu sesión venció. Iniciá sesión de nuevo para seguir.');
      const curHash = await sha256(user.salt + (data.current || ''));
      if (curHash !== user.hash) throw new Error('La contraseña actual no es correcta.');
      if (!data.next || data.next.length < 6) throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
      user.salt = randCode(8);
      user.hash = await sha256(user.salt + data.next);
      dbWrite(DB_USERS, users);
      return { ok: true };
    }

    // ── Carrito en servidor ──
    case 'saveCart': {
      const user = currentMockUser(users);
      if (!user) return { ok: true }; // sin sesión no aplica
      user.cart = data.items || [];
      dbWrite(DB_USERS, users);
      return { ok: true };
    }

    case 'getCart': {
      const user = currentMockUser(users);
      if (!user) throw new Error('Tu sesión venció. Iniciá sesión de nuevo para seguir.');
      return { ok: true, items: user.cart || [] };
    }

    // ── Reseñas ──
    case 'addReview': {
      const user = currentMockUser(users);
      if (!user) throw new Error('Iniciá sesión para comentar. Solo comentan clientes con un pedido entregado.');
      const stars = Math.max(1, Math.min(5, Number(data.stars) || 0));
      const list = reviews[data.productCode] || [];
      const existing = list.find(r => r.userId === user.id);
      const rev = {
        userId: user.id, usuario: user.usuario, stars,
        text: String(data.text || '').slice(0, 600),
        at: new Date().toISOString(),
      };
      if (existing) Object.assign(existing, rev);
      else list.push(rev);
      reviews[data.productCode] = list;
      dbWrite(DB_REVIEWS, reviews);
      return { ok: true, reviews: list };
    }

    case 'getReviews': {
      return { ok: true, reviews: reviews[data.productCode] || [] };
    }

    case 'webBuscarUsuarios': {
      requireDemoRol(users, ['Admin']);
      const q = normTxt(data.q);
      if (!q) return { ok: true, usuarios: [], limite: 50 };
      const list = Object.values(users)
        .filter(u => [u.nombre, u.usuario, u.email].some(x => normTxt(x).includes(q)))
        .slice(0, 50)
        .map(u => ({ id: u.id, usuario: u.usuario, nombre: u.nombre, email: u.email, rol: rolOf(u), createdAt: u.createdAt || '' }));
      return { ok: true, usuarios: list, limite: 50 };
    }

    case 'webCambiarRol': {
      const actor = requireDemoRol(users, ['Admin']);
      const nuevo = String(data.rol || '');
      const target = Object.values(users).find(u => String(u.id) === String(data.userId));
      if (!ROLES.includes(nuevo)) throw new Error('Rol inválido: ' + nuevo);
      if (!target) throw new Error('Ese usuario ya no existe.');
      if (target.id === actor.id && nuevo !== 'Admin') throw new Error('No podés quitarte tu propio rol de Admin. Pedíselo a otro Admin.');
      const cantAdmins = Object.values(users).filter(u => rolOf(u) === 'Admin').length;
      if (rolOf(target) === 'Admin' && nuevo !== 'Admin' && cantAdmins <= 1) throw new Error('No se puede quitar el último Admin del sistema.');
      const anterior = rolOf(target);
      if (anterior === nuevo) return { ok: true, userId: target.id, rol: nuevo, cambio: false };
      target.rol = nuevo;
      dbWrite(DB_USERS, users);
      const log = dbRead(DB_ROLES_LOG);
      const lista = Array.isArray(log.items) ? log.items : [];
      lista.push({ at: new Date().toISOString(), byUserId: actor.id, userId: target.id, from: anterior, to: nuevo });
      dbWrite(DB_ROLES_LOG, { items: lista });
      return { ok: true, userId: target.id, rol: nuevo, cambio: true };
    }

    case 'webListarProductos': {
      requireDemoRol(users, ['Admin']);
      const tramos = DEFAULT_OPCOST_TIERS_DEMO;
      const productos = (await demoProductosLista()).map(p => ({ ...p, ...demoCalcular(p, tramos) }));
      return { ok: true, productos, categorias: ['Tecnología', 'Moda', 'Hogar', 'Belleza'] };
    }
    case 'webGuardarProducto': {
      requireDemoRol(users, ['Admin']);
      const prods = await demoProductosLista();
      const err = demoValidarProducto(data);
      if (err) throw new Error(err);
      const almacen = Number(data.almacen);
      const registro = {
        name: String(data.name).trim(), brand: String(data.brand || '').trim(), category: String(data.category || ''),
        subcategory: String(data.subcategory || ''), desc: String(data.desc || ''), specs: Array.isArray(data.specs) ? data.specs : [],
        price: (data.category === 'Combos' && prods.find(p => p.code === data.code)?.price) || demoPrecioVenta(almacen), almacen, discountPct: Number(data.discountPct || 0), hot: !!data.hot,
        img: String(data.img || ''), colors: Array.isArray(data.colors) ? data.colors : [],
        almacenCode: String(data.almacenCode || ''), almacenUrl: String(data.almacenUrl || ''),
        agotado: !!data.agotado, agotadoAt: data.agotado ? new Date().toISOString() : '',
      };
      registro.publico = !registro.agotado && ['Tecnología', 'Moda', 'Hogar', 'Belleza'].includes(registro.category) && almacen > 0;
      const existente = data.code ? prods.find(p => p.code === data.code) : null;
      if (existente) {
        Object.assign(existente, registro);
        dbWrite(DB_PRODUCTS, prods);
        return { ok: true, code: existente.code, producto: existente, creado: false };
      }
      const code = Array.from(crypto.getRandomValues(new Uint8Array(4))).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      const nuevo = { code, ...registro };
      prods.unshift(nuevo);
      dbWrite(DB_PRODUCTS, prods);
      return { ok: true, code, producto: nuevo, creado: true };
    }
    case 'webAgotado': {
      requireDemoRol(users, ['Admin']);
      const prods = await demoProductosLista();
      const p = prods.find(x => x.code === data.code);
      if (!p) throw new Error('Ese producto ya no existe.');
      p.agotado = !!data.agotado;
      p.agotadoAt = p.agotado ? new Date().toISOString() : '';
      p.publico = !p.agotado && ['Tecnología', 'Moda', 'Hogar', 'Belleza'].includes(p.category) && p.almacen > 0;
      dbWrite(DB_PRODUCTS, prods);
      return { ok: true, code: p.code, agotado: p.agotado, publico: p.publico };
    }
    case 'webObtenerConfigPrecios': {
      requireDemoRol(users, ['Admin']);
      return { ok: true, config: dbRead(DB_PRECIOS_CFG) && dbRead(DB_PRECIOS_CFG).markupMode ? dbRead(DB_PRECIOS_CFG) : demoPreciosDefecto() };
    }
    case 'webGuardarConfigPrecios': {
      requireDemoRol(users, ['Admin']);
      const cfg = { markupMode: data.markupMode, pricingCurve: data.pricingCurve, markupTiers: data.markupTiers, roundStep: Number(data.roundStep), opCostTiers: data.opCostTiers };
      dbWrite(DB_PRECIOS_CFG, cfg);
      const prods = await demoProductosLista();
      prods.forEach(p => { p.price = demoPrecioConCfg(p.almacen, cfg); });
      dbWrite(DB_PRODUCTS, prods);
      return { ok: true, recalculados: prods.length, publicado: true, productos: prods.filter(p => p.publico && !p.agotado).length, errorPublicacion: '' };
    }
    case 'webPublicarCatalogo': {
      requireDemoRol(users, ['Admin']);
      const prods = await demoProductosLista();
      const publicables = prods.filter(p => p.publico && !p.agotado).length;
      return { ok: true, productos: publicables, ocultos: prods.length - publicables, avisos: [], commit: '', fecha: new Date().toISOString(), demo: true };
    }
    case 'webSync': {
      requireDemoRol(users, ['Admin']);
      // la demo no consulta NEOS: simula dos pasos y un resultado
      const KEY = 'tc_demo_sync';
      const guardado = dbRead(KEY);
      let sync = guardado?.estado ? guardado : null;
      if (data.accion === 'iniciar') sync = { estado: 'corriendo', modo: data.modo, origen: 'panel', hechos: 0, total: 80, inicio: new Date().toISOString() };
      else if (data.accion === 'cancelar') sync = { estado: 'error', mensaje: 'Cancelada. No se cambió nada.', inicio: new Date().toISOString() };
      else if (sync?.estado === 'corriendo') {
        sync.hechos += 40;
        if (sync.hechos >= sync.total) Object.assign(sync, { estado: 'listo', fin: new Date().toISOString(), resumen: {
          revisados: 80, precios: 3, agotados: 2, reactivados: 1, totalRetenidos: 1, retenidos: [{ name: 'Producto de prueba', antes: 1000, ahora: 1500 }],
          avisos: [], pausa: '', publicado: sync.modo === 'aplicar' ? 79 : 0, errorPublicacion: '' } });
      }
      dbWrite(KEY, sync);
      return { ok: true, sync, sesionDesde: new Date().toISOString() };
    }
    case 'webMarcas': {
      requireDemoRol(users, ['Admin']);
      const prods = await demoProductosLista();
      const revertir = data.modo === 'revertir';
      const cambios = prods.filter(p => revertir ? p.marcaAnterior !== undefined : p.brand === 'COACH')
        .map(p => ({ code: p.code, name: p.name, desde: p.brand, hacia: revertir ? p.marcaAnterior : 'GENERICA' }));
      if (data.modo !== 'revisar') {
        cambios.forEach(c => {
          const p = prods.find(x => x.code === c.code);
          if (revertir) delete p.marcaAnterior; else p.marcaAnterior = p.brand;
          p.brand = c.hacia;
        });
        dbWrite(DB_PRODUCTS, prods);
      }
      return { ok: true, cambios };
    }
    case 'webPreciosTienda': {
      const actor = currentMockUser(users);
      const rol = actor ? rolOf(actor) : '';
      if (rol !== 'Admin' && rol !== 'Vendedor') throw new Error('No tenés permiso para ver estos precios.');
      const precios = {};
      for (const p of await demoProductosLista()) {
        const c = demoCalcular(p, DEFAULT_OPCOST_TIERS_DEMO);
        precios[p.code] = rol === 'Admin'
          ? { venta: c.ventaFinal, comision: c.comision, ganancia: c.ganancia, gananciaCodigo: c.gananciaCodigo }
          : { venta: c.ventaFinal, comision: c.comision };
      }
      return { ok: true, rol, precios };
    }
    case 'webPreciosProducto': {
      const actor = currentMockUser(users);
      const rol = actor ? rolOf(actor) : '';
      if (rol !== 'Admin' && rol !== 'Vendedor') throw new Error('No tenés permiso para ver estos precios.');
      const p = (await demoProductosLista()).find(x => x.code === data.code);
      if (!p) throw new Error('Ese producto ya no existe.');
      const c = demoCalcular(p, DEFAULT_OPCOST_TIERS_DEMO);
      const out = { ok: true, code: p.code, venta: c.ventaFinal, comision: c.comision };
      if (rol === 'Admin') Object.assign(out, { almacen: p.almacen, goaUnidad: c.goaUnidad, ganancia: c.ganancia, gananciaCodigo: c.gananciaCodigo });
      return out;
    }
    case 'webEliminarProducto': {
      requireDemoRol(users, ['Admin']);
      const prods = await demoProductosLista();
      const idx = prods.findIndex(x => x.code === data.code);
      if (idx < 0) throw new Error('Ese producto ya no existe.');
      prods.splice(idx, 1);
      dbWrite(DB_PRODUCTS, prods);
      return { ok: true, code: data.code, eliminado: true };
    }

    default:
      throw new Error(`Acción desconocida: ${action}`);
  }
}



const DB_PRECIOS_CFG = 'tc_demo_precios';
const DEFAULT_OPCOST_TIERS_DEMO = [
  { difMin: 0, difMax: 1000, costo: 3000 }, { difMin: 1001, difMax: 1500, costo: 2800 },
  { difMin: 1501, difMax: 2000, costo: 2600 }, { difMin: 2001, difMax: 2500, costo: 2400 },
  { difMin: 2501, difMax: 3000, costo: 2200 }, { difMin: 3001, difMax: 3500, costo: 2000 },
  { difMin: 3501, difMax: 4000, costo: 1800 }, { difMin: 4001, difMax: 4500, costo: 1600 },
  { difMin: 4501, difMax: 5000, costo: 1400 }, { difMin: 5001, difMax: 5500, costo: 1200 },
  { difMin: 5501, difMax: 6000, costo: 1000 }, { difMin: 6001, difMax: 7000, costo: 500 },
  { difMin: 7001, difMax: 999999999, costo: 0 },
];
/** Ganancia, GOA y comisión de un producto (réplica de Productos.gs, solo para la demo). */
function demoCalcular(p, tramos) {
  const pct = Math.min(95, Math.max(0, Number(p.discountPct) || 0));
  const venta = Math.round((Number(p.price) || 0) * (1 - pct / 100));
  const almacen = Number(p.almacen) || 0;
  const dif = Math.max(0, Math.round(venta - almacen));
  const tramo = tramos.find(t => dif >= t.difMin && dif <= t.difMax);
  const gov = tramo ? tramo.costo : 0;
  const goa = Math.max(0, tramos[0].costo - gov);
  const ganancia = venta - almacen - goa;
  // Comisión: mitad de la ganancia con el 5 % del código ya restado del precio.
  const ventaCodigo = Math.round(venta * 0.95);
  const difCodigo = Math.max(0, Math.round(ventaCodigo - almacen));
  const tramoCodigo = tramos.find(t => difCodigo >= t.difMin && difCodigo <= t.difMax);
  const gananciaCodigo = ventaCodigo - almacen - Math.max(0, tramos[0].costo - (tramoCodigo ? tramoCodigo.costo : 0));
  return { ventaFinal: venta, goaUnidad: goa, ganancia, gananciaCodigo, comision: gananciaCodigo > 0 ? Math.round(gananciaCodigo / 2) : 0 };
}
function demoPreciosDefecto() {
  return {
    markupMode: 'curva',
    pricingCurve: { p1: { x: 300, y: 500 }, p2: { x: 10000, y: 62 }, p3: { x: 800000, y: 5 }, minPct: 3, maxPct: 900 },
    markupTiers: [{ min: 0, max: 300, markup: 4 }, { min: 301, max: 307, markup: 3.95 }, { min: 308, max: 314, markup: 3.9 }, { min: 315, max: 321, markup: 3.85 }],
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
}
function demoPrecioConCfg(costo, cfg) {
  const c = Math.max(0, Number(costo) || 0);
  let pct;
  if (cfg.markupMode === 'rangos') {
    const t = cfg.markupTiers.find(x => c >= x.min && c <= x.max) || cfg.markupTiers[cfg.markupTiers.length - 1];
    pct = t.markup * 100;
  } else {
    const pts = [cfg.pricingCurve.p1, cfg.pricingCurve.p2, cfg.pricingCurve.p3];
    const u = pts.map(p => Math.log(p.x)), v = pts.map(p => Math.log(p.y));
    const M = u.map(x => [1, x, x * x]);
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M);
    const sub = (col) => det(M.map((row, i) => row.map((val, j) => (j === col ? v[i] : val)))) / D;
    const a = sub(0), b = sub(1), cc = sub(2);
    pct = Math.exp(a + b * Math.log(Math.max(1, c)) + cc * Math.log(Math.max(1, c)) ** 2);
    pct = Math.min(Math.max(pct, cfg.pricingCurve.minPct), cfg.pricingCurve.maxPct || 1e9);
  }
  const base = c + c * pct / 100;
  const paso = Number(cfg.roundStep) || 0;
  return paso > 0 ? Math.ceil((base - Math.max(1e-6, base * 1e-9)) / paso) * paso : Math.round(base);
}

// ── Productos en modo demo (muestra del catálogo; el costo es inventado, solo para probar) ──
const DB_PRODUCTS = 'tc_demo_productos';
const DEMO_CURVA = { a: null };
function demoPrecioVenta(costo) {
  const c = Math.max(0, Number(costo) || 0);
  const CURVA = { p1: { x: 300, y: 500 }, p2: { x: 10000, y: 62 }, p3: { x: 800000, y: 5 } };
  const pts = [CURVA.p1, CURVA.p2, CURVA.p3];
  const u = pts.map(p => Math.log(p.x)), v = pts.map(p => Math.log(p.y));
  const M = u.map(x => [1, x, x * x]);
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(M);
  const sub = (col) => det(M.map((row, i) => row.map((val, j) => (j === col ? v[i] : val)))) / D;
  const a = sub(0), b = sub(1), cc = sub(2);
  let pct = Math.exp(a + b * Math.log(Math.max(1, c)) + cc * Math.log(Math.max(1, c)) ** 2);
  pct = Math.max(3, Math.min(900, pct));
  const base = c + c * pct / 100;
  return Math.ceil((base - Math.max(1e-6, Math.abs(base) * 1e-9)) / 100) * 100;
}
function demoValidarProducto(d) {
  if (!String(d.name || '').trim()) return 'El nombre es obligatorio.';
  if (!(Number(d.almacen) > 0)) return 'El precio de almacén tiene que ser mayor que 0.';
  if (!(Number(d.discountPct || 0) >= 0 && Number(d.discountPct || 0) <= 95)) return 'El descuento tiene que estar entre 0 y 95%.';
  return null;
}
async function demoProductosLista() {
  let prods = dbRead(DB_PRODUCTS);
  if (!Array.isArray(prods) || !prods.length) {
    const cat = await loadCatalog();
    prods = cat.products.slice(0, 80).map(p => ({
      code: p.code, name: p.name, brand: p.brand || '', category: p.category || '', subcategory: p.subcategory || '',
      desc: p.desc || '', specs: p.specs || [], price: p.price, almacen: Math.round(p.price * 0.6 / 10) * 10,
      discountPct: p.discountPct || 0, hot: !!p.hot, img: p.img || '', colors: p.colors || [],
      almacenCode: '', almacenUrl: 'https://neoscr.com/', agotado: false, agotadoAt: '', publico: true,
    }));
    if (cat.products.length > 2) prods[1].agotado = true, prods[1].publico = false;
    dbWrite(DB_PRODUCTS, prods);
  }
  return prods;
}

// ═══════════════════════════════════════════════════════════════
// Datos de demostración (solo modo demo). Un cliente de prueba con
// 5 pedidos en distintos estados, y reseñas de ejemplo.
// No es una cuenta real ni se guarda en ningún servidor.
// ═══════════════════════════════════════════════════════════════
const DEMO_SEED_KEY = 'tc_demo_seed_v2';
const DEMO_TOKEN = 'demo-token-tester';

/** Siembra los datos de demo una sola vez y deja la sesión simulada iniciada. */
export async function seedDemoData() {
  if (!isDemoBackend() || localStorage.getItem(DEMO_SEED_KEY)) return;
  const now = Date.now();
  const day = 86400000;
  const iso = (d) => new Date(now - d * day).toISOString();
  const tester = {
    id: 'demo-tester', usuario: 'tester', nombre: 'Cliente de prueba',
    email: 'prueba@demo.local', direccion: 'San José, Costa Rica (demo)',
    token: DEMO_TOKEN, hash: await sha256('demo'), cart: [], rol: 'Admin',
    createdAt: new Date(now - 30 * day).toISOString(),
  };
  const users = {
    'demo-tester': tester,
    'demo-vendedora': { id: 'demo-vendedora', usuario: 'vendedora', nombre: 'Carla Mora', email: 'carla@demo.local', direccion: '', token: 'demo-token-carla', hash: await sha256('demo'), cart: [], rol: 'Vendedor', createdAt: new Date(now - 20 * day).toISOString() },
    'demo-ana': { id: 'demo-ana', usuario: 'ana', nombre: 'Ana Solís', email: 'ana.solis@demo.local', direccion: '', token: 'demo-token-ana', hash: await sha256('demo'), cart: [], createdAt: new Date(now - 10 * day).toISOString() },
  };

  const plan = [
    { code: 'TC-DEM001', dias: 1, status: 'Pendiente de confirmación', items: [{ code: 'A3F91C02', color: 'Negro', qty: 1 }] },
    { code: 'TC-DEM002', dias: 3, status: 'Recibiendo Productos', items: [{ code: 'B7D204E8', color: '', qty: 2 }, { code: '6A5B30D1', color: '', qty: 1 }] },
    { code: 'TC-DEM003', dias: 5, status: 'Coordinando Envío o Retirada', items: [{ code: 'E2C7A934', color: '', qty: 1 }] },
    { code: 'TC-DEM004', dias: 9, status: 'Entrega Completada', items: [{ code: 'A3F91C02', color: 'Violeta', qty: 1 }, { code: 'C15A88F0', color: '', qty: 2 }] },
    { code: 'TC-DEM005', dias: 14, status: 'Entrega Completada', items: [{ code: '1B8E57A9', color: '', qty: 1 }] },
  ];
  const orders = {};
  for (const p of plan) {
    const items = await resolveItems(p.items);
    const q = quoteFromItems(items.map(i => ({ ...i, dif: null })));
    const stIdx = ORDER_STATUSES.indexOf(p.status);
    orders[p.code] = {
      code: p.code,
      createdAt: iso(p.dias),
      canal: 'WhatsApp',
      buyer: { nombre: tester.nombre, direccion: tester.direccion, userId: tester.id },
      items: items.map(i => ({ code: i.code, name: i.name, color: i.color, qty: i.qty, unitPrice: i.unitPrice, subEstado: '' })),
      subtotal: q.subtotal,
      opCost: null,
      total: q.subtotal,
      status: p.status,
      history: ORDER_STATUSES.slice(0, stIdx + 1).map((st, k) => ({ status: st, at: iso(p.dias - k * 0.5) })),
    };
  }

  const reviews = {
    A3F91C02: [{
      id: 'demo-r1', userId: 'demo-ana', usuario: 'Ana V.', stars: 5, at: iso(6),
      text: 'Los compré para la oficina y me cambiaron la forma de trabajar. La cancelación de ruido es muy buena en el metro y en el bus, y la batería me ha durado varios días con uso diario. El estuche es compacto y el micrófono se escucha claro en las llamadas. Lo único que extraño es un poco más de graves, pero para el precio no me quejo.',
    }],
    B7D204E8: [{
      id: 'demo-r2', userId: 'demo-luis', usuario: 'Luis C.', stars: 4, at: iso(2),
      text: 'Buena calidad, llegó bien empacado.',
    }],
  };

  dbWrite(DB_USERS, users);
  dbWrite(DB_ORDERS, orders);
  dbWrite(DB_REVIEWS, reviews);
  localStorage.setItem(DEMO_SEED_KEY, '1');
  if (!getSession()) setSession(DEMO_TOKEN, publicUser(tester));
}

/** ¿Hay sesión de demo activa? (la usá el aviso visible). */
export function isDemoSession() { return getSession()?.token === DEMO_TOKEN; }
