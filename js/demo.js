// ═══════════════════════════════════════════════════════════════
// Tech & Chic — modo demo (decisión central, sin dependencias).
// NUNCA se activa en el sitio real ni en los dominios de GitHub Pages,
// aunque la URL tenga ?demo=1. La lista de producción gana siempre.
// ═══════════════════════════════════════════════════════════════
import { TC_CONFIG } from './tc-config.js';

// Sitio real: NUNCA demo. Ni por parámetro ni por red.
const PRODUCTION_HOSTS = (h) => h === 'techanchic.com' || h.endsWith('.techanchic.com') || h.endsWith('github.io');
// Red local: localhost, 127.x, IPv6 local, y rangos privados (10.x, 172.16-31.x, 192.168.x)
const LOCAL_HOSTS = (h) => h === 'localhost' || h.endsWith('.localhost') || h === '127.0.0.1' || h === '[::1]'
  || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);

/**
 * Modo demo: simula el backend en localStorage y NO llama a Apps Script.
 * Se activa solo en red local o con ?demo=1 fuera del sitio real.
 */
export function isDemoBackend() {
  const h = location.hostname;
  if (PRODUCTION_HOSTS(h)) return false;
  const param = new URLSearchParams(location.search).has('demo');
  return LOCAL_HOSTS(h) || param || !TC_CONFIG.appsScriptUrl;
}
