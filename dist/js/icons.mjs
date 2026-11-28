const paths = {
  sunrise:
    '<path d="M2 19h3m14 0h3M7 19a5 5 0 0 1 10 0M12 6v4M4.4 10.5l2.8 2.7m12.4-2.7-2.8 2.7M1 15l2.2.8m19.8-.8-2.2.8"/>',
  book: '<path d="M3 5c3.2-1 6-.4 9 1.3C15 4.6 17.8 4 21 5v14c-3.3-.8-5.8-.3-9 1.3C8.8 18.7 6.3 18.2 3 19zM12 6.3v14"/>',
  bread:
    '<path d="M5.5 10a3.1 3.1 0 0 1-1.8-5.6c3.3-2.4 13.4-2.4 16.6 0a3.1 3.1 0 0 1-1.8 5.6v9.8h-13z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  left: '<path d="m14.5 5-7 7 7 7"/>',
  right: '<path d="m9.5 5 7 7-7 7"/>',
  sound: '<path d="M3 10h4l5-4v12l-5-4H3zM16 8c2 1.8 2 6.2 0 8m3-11c4 3.7 4 10.3 0 14"/>',
  mute: '<path d="M3 10h4l5-4v12l-5-4H3zM16 9l5 6m0-6-5 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  undo: '<path d="m8 3-5 5 5 5M3 8h11a6 6 0 0 1 0 12H9"/>',
  redo: '<path d="m16 3 5 5-5 5m5-5H10a6 6 0 0 0 0 12h5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  rotate: '<path d="M19 9a7.5 7.5 0 1 0 .1 6m.3-11v5.5H14"/>',
  up: '<path d="m4 10 8-5 8 5-8 5zM4 15l8 5 8-5"/>',
  down: '<path d="m4 9 8-5 8 5-8 5zm0 5 8 5 8-5"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H4v13h2"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  heart:
    '<path d="M12 20S2 13.7 2 8.8C2 3.8 8 2.4 12 7c4-4.6 10-3.2 10 1.8C22 13.7 12 20 12 20z"/>',
  music:
    '<path d="M9 17V6l11-2v11M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
  leaf: '<path d="M20 3C9 2 3 7 5 15c8 6 16-1 15-12zM4 21l12-13"/>',
  spark: '<path d="m12 2 1.9 7.9L22 12l-8.1 2.1L12 22l-2-7.9L2 12l8-2.1z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18"/>',
  hand: '<path d="M8 12V4a1.5 1.5 0 0 1 3 0v7-1.5a1.5 1.5 0 0 1 3 0v2-1.4a1.5 1.5 0 0 1 3 0V13v-.8a1.5 1.5 0 0 1 3 0v4c0 3.3-2.3 5.5-5.5 5.5H13c-2.4 0-4-1.2-5.8-3.4L3 13.5c-.8-1.3.8-3 2.2-2l2.8 2.2"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v5l3 2M9 2h6"/>',
};
export function icon(key, size = 20) {
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (paths[key] || '') +
    '</svg>'
  );
}
