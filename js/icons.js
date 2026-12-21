// ═══════════════════════════════════════════════════════════════
// Tech & Chic — set único de íconos SVG (trazo 2, esquinas redondeadas).
// Reemplaza a los emojis de la interfaz. No cambia el mensaje de WhatsApp.
// ═══════════════════════════════════════════════════════════════

const PATHS = {
  all:     '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  tech:    '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  fashion: '<path d="M6 7h12l-1 13H7L6 7Z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
  home:    '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/>',
  beauty:  '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/>',
  tag:     '<path d="M3 12V3h9l9 9-9 9-9-9Z"/><circle cx="7.5" cy="7.5" r="1"/>',
  flame:   '<path d="M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8Z"/>',
  cart:    '<circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M3 4h2l2.4 11h11.2L21 7H6"/>',
  search:  '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  alert:   '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16h.01"/>',
  info:    '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  check:   '<path d="M5 12.5 10 17 19 7"/>',
  x:       '<path d="M6 6l12 12M18 6 6 18"/>',
  package: '<path d="M3 7l9-4 9 4-9 4-9-4Z"/><path d="M3 7v10l9 4 9-4V7"/>',
  user:    '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/>',
};

/** SVG inline de un ícono del set. aria-hidden: el texto de al lado es el que se lee. */
export function icon(name, cls = 'h-4 w-4') {
  const body = PATHS[name] || PATHS.tag;
  return `<svg class="${cls} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}
