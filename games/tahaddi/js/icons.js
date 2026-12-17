/* مكتبة أيقونات SVG محلية (خطّية ذهبية/بيضاء) — بديل عن الإيموجي */
(function (G) {
  const LG = G.LG = G.LG || {};
  const P = {
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.8 2.8-1.5 4.4H9.7l-1.5-4.4z"/><path d="M12 3v4.5M15.8 10.3L20 9M14.3 14.7l2.6 3.6M9.7 14.7l-2.6 3.6M8.2 10.3L4 9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.2 3.8-6.5 8-6.5s7.4 2.3 8 6.5"/>',
    chart: '<path d="M4 20V4M4 20h16"/><rect x="7.5" y="12" width="3" height="5.5" rx=".6"/><rect x="12.5" y="8" width="3" height="9.5" rx=".6"/><rect x="17.5" y="5" width="2.6" height="12.5" rx=".6"/>',
    wallet: '<path d="M4 7.5A2.5 2.5 0 016.5 5H18v3"/><rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><circle cx="16.5" cy="13.5" r="1.3"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 5.5H5.2c0 3 1.2 4.6 3.3 5M16 5.5h2.8c0 3-1.2 4.6-3.3 5M12 13v4M8.5 20h7M10 17h4v3h-4z"/>',
    gamepad: '<rect x="2.5" y="7" width="19" height="10.5" rx="5"/><path d="M7.5 10.2v4M5.5 12.2h4"/><circle cx="15.5" cy="11.2" r=".9"/><circle cx="18" cy="13.2" r=".9"/>',
    medal: '<circle cx="12" cy="14" r="5.5"/><path d="M8.2 9.6L6 3h4l2 4.2M15.8 9.6L18 3h-4l-2 4.2"/><path d="M12 11.6l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z"/>',
    podium: '<rect x="9" y="9" width="6" height="11" rx="1"/><rect x="3" y="13" width="6" height="7" rx="1"/><rect x="15" y="15" width="6" height="5" rx="1"/><path d="M12 3.2l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2L9.1 5.3l2-.3z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8l1.4 2.2 2.5-.6.9 2.4 2.4.9-.6 2.5 2.2 1.4-2.2 1.4.6 2.5-2.4.9-.9 2.4-2.5-.6L12 21.2l-1.4-2.2-2.5.6-.9-2.4-2.4-.9.6-2.5L3.2 12l2.2-1.4-.6-2.5 2.4-.9.9-2.4 2.5.6z"/>',
    install: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M12 7v7M9 11.5l3 3 3-3M10.5 18.5h3"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/><path d="M12 12l7-7M17 3.5V7h3.5"/>',
    wing: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
    mid: '<circle cx="12" cy="12" r="3"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
    shield: '<path d="M12 3l7.5 2.7v5.8c0 4.4-3 8-7.5 9.5-4.5-1.5-7.5-5.1-7.5-9.5V5.7z"/><path d="M9 12l2.2 2.2L15.3 10"/>',
    dumbbell: '<path d="M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11"/>',
    steth: '<path d="M6 3v6a4 4 0 008 0V3M6 3H4.5M14 3h1.5"/><path d="M10 13v2a4.5 4.5 0 009 0v-1.5"/><circle cx="19" cy="12" r="1.8"/>',
    flame: '<path d="M12 21c4 0 6.5-2.7 6.5-6.2 0-3-2-4.8-3.4-7.3-.6 1.2-1.4 2-2.4 2.4.3-2.4-.5-5.2-3.2-7.4.2 3.4-4 5.6-4 10 0 3.7 2.5 8.5 6.5 8.5z"/>',
    brain: '<path d="M9.5 4A3 3 0 006.6 7 3.2 3.2 0 004.5 10a3 3 0 001.4 2.6A3.3 3.3 0 007 16a3 3 0 002.5 3 2.5 2.5 0 002.5-2V6.5A2.5 2.5 0 009.5 4zM14.5 4A3 3 0 0117.4 7a3.2 3.2 0 012.1 3 3 3 0 01-1.4 2.6A3.3 3.3 0 0117 16a3 3 0 01-2.5 3 2.5 2.5 0 01-2.5-2V6.5A2.5 2.5 0 0114.5 4z"/>',
    plane: '<path d="M21 3L3 10.5l6.5 2.5L12 20l2.3-5.5L21 3z"/><path d="M9.5 13l11.5-10"/>',
    home: '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5M10 20v-5.5h4V20"/>',
    handshake: '<path d="M2.5 12.5l4-4 4 1.5 3.5-2.5 4 1 3.5 4-3 3-2-1.5-2.5 2.5-3-1-2 1.5-3-2z"/><path d="M6.5 8.5L3.5 11M17.5 8.5l3 2.5"/>',
    chess: '<path d="M8 21h8M9 21l.8-6h4.4l.8 6M9.8 15l-1-4h6.4l-1 4"/><circle cx="12" cy="6.5" r="3"/><path d="M12 3.5V2M10.8 2.8h2.4"/>',
    sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>',
    crown: '<path d="M3.5 18.5l-1-11 5 4 4.5-7 4.5 7 5-4-1 11z"/><path d="M4 21h16"/>',
    cross: '<path d="M10 3.5h4v6.5h6.5v4H14v6.5h-4V14H3.5v-4H10z"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M7.8 12.4l3 3 5.6-6"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    fwd: '<path d="M4 5v14l8-7zM12 5v14l8-7z"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    pen: '<path d="M4 20l1-4L16.5 4.5a2 2 0 012.8 0l.2.2a2 2 0 010 2.8L8 19z"/><path d="M14.5 6.5l3 3"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    filter: '<path d="M3.5 5h17l-6.5 7.5V19l-4 1.5v-8z"/>',
    back: '<path d="M9 5l7 7-7 7"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r=".8"/><circle cx="4" cy="12" r=".8"/><circle cx="4" cy="18" r=".8"/>',
    down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'
  };
  const FOCI = { train: "dumbbell", rest: "steth", push: "flame", mind: "brain", abroad: "plane", home: "home", team: "handshake", tactics: "chess" };
  const POSI = { FW: "target", W: "wing", MF: "mid", DF: "shield" };
  function icon(n, cls) {
    return `<svg class="ico ${cls || ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;
  }
  LG.icon = icon; LG.FOCI = FOCI; LG.POSI = POSI;
})(typeof globalThis !== "undefined" ? globalThis : window);
