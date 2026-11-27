/* SmartCook – icons and food illustrations (inline SVG, no external assets). */
window.SC = window.SC || {};

(function () {
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.3-4.3"/>',
    heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7 7-7Z"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.5 2"/><path d="M9.5 2.5h5"/><path d="m18.5 6 1.5-1.5"/>',
    mic: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M18.5 10.5v.5a6.5 6.5 0 0 1-13 0v-.5"/><path d="M12 17.5V21"/>',
    micOff: '<path d="m3 3 18 18"/><path d="M9 9v2a3 3 0 0 0 5.1 2.1"/><path d="M15 9.3V5.5a3 3 0 0 0-5.7-1.3"/><path d="M18.5 10.5v.5c0 1.2-.3 2.3-.9 3.3"/><path d="M5.5 10.5v.5a6.5 6.5 0 0 0 10 5.5"/><path d="M12 17.5V21"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    volume: '<path d="M11 5 6 9H2.5v6H6l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9.5 9.5 0 0 1 0 13"/>',
    volumeOff: '<path d="M11 5 6 9H2.5v6H6l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>',
    help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9.2a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.6-2.8 2.6"/><path d="M12 17h.01" stroke-width="3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    play: '<path d="M7 4.5v15l12-7.5-12-7.5Z" fill="currentColor"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    repeat: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/>',
    prev: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1.5 14h5M9.5 8h5M17.5 16h5"/>',
    star: '<path d="m12 2.5 2.9 5.9 6.6 1-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-1L12 2.5Z"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/>',
    steps: '<path d="M10 6h11M10 12h11M10 18h11"/><path d="M4 4.5h1.5V9M4 9h3M7 19.5H4c0-1.2 3-2 3-3.5 0-1-1-1.5-2-1.5s-1.5.5-1.5.5"/>',
    basket: '<path d="m5 11 4-7M19 11l-4-7M2 11h20M3.5 11l1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.6-7.4"/><path d="M9.5 15v2M14.5 15v2"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    chef: '<path d="M17 21.5H7"/><path d="M6.5 13.9A4 4 0 0 1 7.7 6.1a5 5 0 0 1 8.6 0 4 4 0 0 1 1.2 7.8V18h-11v-4.1Z"/>',
    sparkle: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    ear: '<path d="M6 8.5a6 6 0 1 1 12 0c0 6-6 6-6 10a3 3 0 0 1-6 0"/><path d="M15 8.5a3 3 0 1 0-6 0"/>'
  };

  SC.icon = function (name, size, extra) {
    const s = size || 24;
    return '<svg class="ic ' + (extra || '') + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  };

  /* ---------- Food illustrations (viewBox 160 x 120) ---------- */
  const plate = (r1, r2, inner) =>
    '<ellipse cx="80" cy="66" rx="' + (r1 + 6) + '" ry="' + (r1 * 0.78) + '" fill="#000" opacity=".07"/>' +
    '<circle cx="80" cy="60" r="' + r1 + '" fill="#fff"/><circle cx="80" cy="60" r="' + r2 + '" fill="' + (inner || '#F7F1EA') + '"/>';

  const A = {
    pasta:
      plate(50, 40) +
      '<g fill="none" stroke="#EFC15A" stroke-width="5" stroke-linecap="round">' +
      '<path d="M50 52c8-9 16 9 24 0s16 9 24 0 12 7 14 3"/><path d="M48 64c8-9 16 9 24 0s16 9 24 0 12 7 16 2"/>' +
      '<path d="M54 76c8-8 14 8 22 0s16 8 24 0"/><path d="M60 42c6-6 12 6 18 0s12 6 20 1"/></g>' +
      '<path d="M64 52c9-10 30-10 37 0 6 9-2 18-16 18s-28-5-21-18Z" fill="#D9472B"/>' +
      '<path d="M70 54c5-4 14-5 20-1" stroke="#F07052" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="88" cy="50" rx="8" ry="4.5" fill="#3E9A4F" transform="rotate(-30 88 50)"/>' +
      '<ellipse cx="78" cy="49" rx="7" ry="4" fill="#57B565" transform="rotate(25 78 49)"/>' +
      '<circle cx="72" cy="61" r="1.6" fill="#FFF7E0"/><circle cx="92" cy="62" r="1.6" fill="#FFF7E0"/><circle cx="84" cy="66" r="1.6" fill="#FFF7E0"/>',
    soup:
      plate(50, 41, '#F3B347') +
      '<circle cx="80" cy="60" r="41" fill="url(#brothG)"/>' +
      '<g fill="none" stroke="#FFE6A6" stroke-width="3.5" stroke-linecap="round"><path d="M50 58c7-6 13 6 20 0s13 6 20 0 12 5 18 1"/><path d="M56 70c7-6 13 6 20 0s13 6 20 0"/><path d="M58 46c6-5 11 5 17 0s11 5 18 0"/></g>' +
      '<g><circle cx="66" cy="52" r="6" fill="#F07B2C"/><circle cx="66" cy="52" r="3" fill="#F9A55B"/>' +
      '<circle cx="96" cy="66" r="6" fill="#F07B2C"/><circle cx="96" cy="66" r="3" fill="#F9A55B"/>' +
      '<circle cx="84" cy="44" r="5" fill="#F07B2C"/><circle cx="84" cy="44" r="2.5" fill="#F9A55B"/></g>' +
      '<rect x="72" y="62" width="12" height="8" rx="3" fill="#FBEBD3"/><rect x="92" y="48" width="10" height="7" rx="3" fill="#FBEBD3"/><rect x="58" y="66" width="10" height="7" rx="3" fill="#FBEBD3"/>' +
      '<g fill="#3E9A4F"><circle cx="76" cy="54" r="2"/><circle cx="90" cy="58" r="2"/><circle cx="70" cy="74" r="2"/><circle cx="100" cy="56" r="1.8"/></g>' +
      '<defs><radialGradient id="brothG"><stop offset="0" stop-color="#F9C766"/><stop offset="1" stop-color="#E9A23A"/></radialGradient></defs>',
    salad:
      plate(50, 41, '#EEF5E6') +
      '<g><ellipse cx="66" cy="50" rx="13" ry="8" fill="#5DAE4B" transform="rotate(-25 66 50)"/><ellipse cx="94" cy="48" rx="13" ry="8" fill="#76C25E" transform="rotate(20 94 48)"/>' +
      '<ellipse cx="60" cy="68" rx="12" ry="7" fill="#76C25E" transform="rotate(30 60 68)"/><ellipse cx="98" cy="70" rx="12" ry="7" fill="#5DAE4B" transform="rotate(-30 98 70)"/><ellipse cx="80" cy="76" rx="12" ry="7" fill="#4C9A3D"/></g>' +
      '<g><circle cx="76" cy="54" r="8" fill="#E2453C"/><circle cx="74" cy="52" r="2.5" fill="#F27D73"/><circle cx="96" cy="60" r="7" fill="#E2453C"/><circle cx="62" cy="60" r="6.5" fill="#E2453C"/></g>' +
      '<g><circle cx="86" cy="70" r="6" fill="#C9E6A6" stroke="#5FA33F" stroke-width="2"/><circle cx="70" cy="68" r="5.5" fill="#C9E6A6" stroke="#5FA33F" stroke-width="2"/></g>' +
      '<g fill="#FFFDF5" stroke="#EDE6D6"><rect x="80" y="40" width="11" height="9" rx="2" transform="rotate(12 85 44)"/><rect x="84" y="56" width="10" height="9" rx="2" transform="rotate(-10 89 60)"/><rect x="66" y="40" width="9" height="8" rx="2"/></g>' +
      '<g fill="#3A2A3F"><ellipse cx="104" cy="56" rx="3.5" ry="2.6"/><ellipse cx="58" cy="52" rx="3.5" ry="2.6"/><ellipse cx="78" cy="64" rx="3.2" ry="2.4"/></g>',
    pancakes:
      '<ellipse cx="80" cy="90" rx="58" ry="16" fill="#000" opacity=".07"/><ellipse cx="80" cy="84" rx="56" ry="15" fill="#fff"/>' +
      '<g><ellipse cx="80" cy="78" rx="38" ry="11" fill="#C98536"/><ellipse cx="80" cy="74" rx="38" ry="11" fill="#E7A84E"/>' +
      '<ellipse cx="80" cy="66" rx="38" ry="11" fill="#C98536"/><ellipse cx="80" cy="62" rx="38" ry="11" fill="#E7A84E"/>' +
      '<ellipse cx="80" cy="54" rx="38" ry="11" fill="#C98536"/><ellipse cx="80" cy="50" rx="38" ry="11" fill="#F0BE6B"/></g>' +
      '<path d="M58 48c6-6 36-6 44 0 3 3-2 6-6 6-2 0-3 4-3 9 0 3-4 3-4 0 0-5-4-6-9-6-8 0-11 4-11 9 0 3-4 3-4 0 0-6-11-14-7-18Z" fill="#9C4F12" opacity=".9"/>' +
      '<rect x="72" y="38" width="16" height="10" rx="2.5" fill="#FFE68A"/><rect x="74" y="39" width="7" height="3" rx="1.5" fill="#FFF4C2"/>' +
      '<g fill="#3B4CA8"><circle cx="108" cy="80" r="4"/><circle cx="116" cy="84" r="4"/><circle cx="50" cy="82" r="4"/></g><g fill="#D23B4D"><circle cx="112" cy="77" r="4"/><circle cx="44" cy="85" r="4"/></g>',
    friedrice:
      plate(50, 41, '#FFF4DA') +
      '<g fill="#F7E7C0">' + Array.from({ length: 34 }, (_, i) => { const a = i * 2.39, r = 6 + (i * 37 % 31); return '<ellipse cx="' + (80 + Math.cos(a) * r).toFixed(1) + '" cy="' + (60 + Math.sin(a) * r).toFixed(1) + '" rx="3.2" ry="1.7" transform="rotate(' + (i * 47 % 180) + ' ' + (80 + Math.cos(a) * r).toFixed(1) + ' ' + (60 + Math.sin(a) * r).toFixed(1) + ')"/>'; }).join('') + '</g>' +
      '<g fill="#6DBB4A"><circle cx="64" cy="54" r="3.4"/><circle cx="92" cy="50" r="3.4"/><circle cx="98" cy="70" r="3.4"/><circle cx="72" cy="74" r="3.4"/><circle cx="84" cy="62" r="3.4"/><circle cx="58" cy="66" r="3.2"/></g>' +
      '<g fill="#F08A2E"><rect x="74" y="46" width="6" height="6" rx="1.5"/><rect x="100" y="58" width="6" height="6" rx="1.5"/><rect x="62" y="62" width="6" height="6" rx="1.5"/><rect x="86" y="74" width="6" height="6" rx="1.5"/></g>' +
      '<g fill="#FFD23F"><path d="M84 52c4-3 10-1 9 3s-8 4-10 1Z"/><path d="M66 70c3-3 9-2 8 2s-7 4-9 1Z"/><path d="M90 66c3-2 8 0 7 3s-6 3-8 0Z"/></g>' +
      '<g fill="none" stroke="#3E9A4F" stroke-width="2"><circle cx="78" cy="58" r="2.6"/><circle cx="96" cy="78" r="2.4"/><circle cx="60" cy="50" r="2.4"/></g>',
    curry:
      plate(50, 41, '#E39A33') +
      '<circle cx="80" cy="60" r="41" fill="url(#curryG)"/>' +
      '<path d="M58 56c10-10 30 6 44-4" stroke="#FFF3DE" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>' +
      '<g fill="#F5D99A" stroke="#D3AE62" stroke-width="1.5">' +
      [[66, 50], [76, 46], [94, 52], [100, 64], [70, 66], [84, 70], [62, 60], [90, 76], [78, 58], [72, 78]].map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.6"/>').join('') + '</g>' +
      '<g fill="#2F7D3A"><path d="M88 58c6-6 14-2 12 4-3 5-10 3-12-4Z"/><path d="M58 70c5-5 12-2 10 3-2 5-9 3-10-3Z"/></g>' +
      '<g fill="#5CB85C"><circle cx="82" cy="50" r="2.2"/><circle cx="96" cy="70" r="2.2"/><circle cx="68" cy="56" r="2.2"/></g>' +
      '<defs><radialGradient id="curryG"><stop offset="0" stop-color="#F2B850"/><stop offset="1" stop-color="#D98A28"/></radialGradient></defs>',
    plov:
      '<ellipse cx="80" cy="70" rx="64" ry="42" fill="#000" opacity=".07"/><ellipse cx="80" cy="64" rx="62" ry="42" fill="#fff"/><ellipse cx="80" cy="64" rx="52" ry="34" fill="#F4ECE0"/>' +
      '<ellipse cx="80" cy="62" rx="44" ry="27" fill="#F2C766"/>' +
      '<g fill="#FBE3A0">' + Array.from({ length: 30 }, (_, i) => { const a = i * 2.39, r = 4 + (i * 29 % 36); return '<ellipse cx="' + (80 + Math.cos(a) * r).toFixed(1) + '" cy="' + (62 + Math.sin(a) * r * 0.6).toFixed(1) + '" rx="3" ry="1.5"/>'; }).join('') + '</g>' +
      '<g stroke="#EE7A22" stroke-width="3.2" stroke-linecap="round"><path d="M50 60l10 3"/><path d="M58 72l9-4"/><path d="M98 52l10 4"/><path d="M100 70l9-3"/><path d="M66 48l8 3"/><path d="M86 76l9 1"/></g>' +
      '<g fill="#8B4A2B"><rect x="54" y="50" width="10" height="8" rx="3"/><rect x="96" y="60" width="11" height="8" rx="3"/><rect x="70" y="70" width="10" height="8" rx="3"/><rect x="88" y="44" width="9" height="7" rx="3"/></g>' +
      '<g><path d="M80 46c-8 0-11 7-10 12 1 4 5 6 10 6s9-2 10-6c1-5-2-12-10-12Z" fill="#FFF6E6" stroke="#E6D3B3" stroke-width="1.5"/><path d="M80 46v18M74 49c-1 4-1 9 1 14M86 49c1 4 1 9-1 14" stroke="#E6D3B3" stroke-width="1.3" fill="none"/></g>',
    toast:
      '<ellipse cx="80" cy="94" rx="56" ry="12" fill="#000" opacity=".07"/>' +
      '<path d="M36 46c0-18 18-24 30-20 6-8 22-8 28 0 12-4 30 2 30 20 0 6-4 8-6 9v32c0 4-3 6-6 6H48c-3 0-6-2-6-6V55c-2-1-6-3-6-9Z" fill="#B8783A"/>' +
      '<path d="M43 47c0-13 13-18 23-14 6-7 18-7 24 0 10-4 24 1 24 14 0 5-3 6-5 7v31c0 2-1 3-3 3H51c-2 0-3-1-3-3V54c-2-1-5-2-5-7Z" fill="#E9B46A"/>' +
      '<path d="M48 50c6-10 20-8 26-4 8-6 24-6 32 4 2 6-2 10-2 18 0 8 2 12-2 16-10 4-40 4-52 0-4-6 0-12-1-18 0-6-3-10-1-16Z" fill="#9BC65A"/>' +
      '<g fill="#7FAE3E"><circle cx="62" cy="58" r="5"/><circle cx="84" cy="64" r="6"/><circle cx="96" cy="54" r="4"/><circle cx="70" cy="76" r="5"/><circle cx="94" cy="76" r="4"/></g>' +
      '<g fill="#C6E08C"><circle cx="74" cy="56" r="3"/><circle cx="100" cy="66" r="3"/><circle cx="58" cy="70" r="3"/></g>' +
      '<g fill="#D8352A"><rect x="66" y="64" width="3" height="2" rx="1"/><rect x="88" y="58" width="3" height="2" rx="1" transform="rotate(30 89 59)"/><rect x="78" y="74" width="3" height="2" rx="1"/><rect x="60" y="54" width="3" height="2" rx="1"/><rect x="100" y="72" width="3" height="2" rx="1"/></g>' +
      '<g fill="#2B2118"><circle cx="80" cy="54" r="1"/><circle cx="72" cy="68" r="1"/><circle cx="90" cy="70" r="1"/><circle cx="64" cy="62" r="1"/></g>' +
      '<path d="M118 78a14 14 0 0 1 22 8h-22Z" fill="#FFE15A" stroke="#F2C230" stroke-width="2"/>'
  };

  SC.art = function (recipe, cls) {
    const g = recipe.bg;
    return '<div class="art ' + (cls || '') + '" style="background:linear-gradient(140deg,' + g[0] + ',' + g[1] + ')" role="img" aria-label="' + recipe.title + '">' +
      '<svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid meet">' + (A[recipe.id] || '') + '</svg></div>';
  };
})();
