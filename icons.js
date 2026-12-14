const paths = {
  home:'<path d="m3 10 9-7.6 9 7.6v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  archive:'<rect x="2" y="3" width="20" height="5" rx="1.5"/><path d="M4 8v11q0 2 2 2h12q2 0 2-2V8M10 12h4"/>',
  heart:'<path d="M20.84 4.93a5.5 5.5 0 0 0-7.78 0L12 6l-1.06-1.07a5.5 5.5 0 0 0-7.78 7.78L12 21.5l8.84-8.79a5.5 5.5 0 0 0 0-7.78Z"/>',
  settings:'<circle cx="12" cy="12" r="3.3"/><path d="m10 2-.6 2.3-2.6 1.5-2.3-.6-2 3.5L4 10.4v3.2l-1.5 1.7 2 3.5 2.3-.6 2.6 1.5L10 22h4l.6-2.3 2.6-1.5 2.3.6 2-3.5-1.5-1.7v-3.2l1.5-1.7-2-3.5-2.3.6-2.6-1.5L14 2Z"/>',
  fire:'<path d="M12 22c5.4 0 9-4.1 8-9.2-.3-1.9-1.3-4-3-5-.2 1.6-.7 2.7-1.6 3.3C16 7.2 14 4 10.7 2c.4 5-5.8 7.3-6.6 12.2C3.5 19 7.2 22 12 22Z"/><path d="M10 21c-3-3.5 1.6-5.5 2-8 3.4 3.5 4 6 1.5 8"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/>',
  moon:'<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z"/>',
  flag:'<path d="M5 22V4c6-5 9 4 16-1v11c-7 5-10-4-16 1"/>',
  next:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  external:'<path d="M5 19 19 5M6 5h13v13"/>',
  back:'<path d="M20 12H4m7 7-7-7 7-7"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  book:'<path d="M12 6C8 3 5 3 2 4v15c3-1 6-1 10 2 4-3 7-3 10-2V4c-3-1-6-1-10 2Zm0 0v15"/>',
  idea:'<path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4"/>',
  person:'<circle cx="12" cy="8" r="5"/><path d="M3 22c0-10 18-10 18 0"/>',
  lab:'<path d="M8 3h8m-6 0v6L3 20q0 1 2 1h14q2 0 2-1L14 9V3M7 14h10"/>',
  practice:'<path d="M12 22C13 8 3 13 3 5q9 0 9 8c0-9 4-10 10-10 0 6-2 10-10 10"/>',
  refresh:'<path d="M21 4v6h-6m6 0a9 9 0 1 0 0 5"/>',
  share:'<circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><circle cx="6" cy="12" r="3"/><path d="M8.6 10.5 15.4 6.5m0 11-6.8-4"/>',
  bell:'<path d="M5 9a7 7 0 1 1 14 0c0 6 2 6 2 9H3c0-3 2-3 2-9m-4 12q-3 3-6 0"/>',
  lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 1 1 10 0v3m-5 4v3"/>',
  repeat:'<path d="M3 4v6h6m-6 0a9 9 0 1 1 0 5"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H3V3h13v2"/>',
  paper:'<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7Zm0 0v5h5M9 13h6m-6 4h4"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>'
}
export function icon(name, size=20) {
  return `<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`
}
