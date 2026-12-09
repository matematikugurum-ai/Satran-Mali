/* =========================================================================
 * worldMap.js — Arena Seferi: 5 bölge × 3 aşama, SVG dünya haritası
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});
  const NS = 'http://www.w3.org/2000/svg';

  const REGIONS = [
    { id: 'forest',     name: 'Twilight Forest',   tr: 'Alacakaranlık Ormanı', color: '#8b7bff', dark: '#2b2a5a', center: [150, 430], enemy: 'Gölge Korucuları' },
    { id: 'frontier',   name: 'Frontier',          tr: 'Sınır Boyu',           color: '#e0b25e', dark: '#5a4320', center: [340, 220], enemy: 'Sınır Akıncıları' },
    { id: 'molten',     name: 'Molten Gate',       tr: 'Erimiş Kapı',          color: '#ff6a3d', dark: '#5a1a10', center: [520, 430], enemy: 'Magma Lejyonu' },
    { id: 'everwinter', name: 'Everwinter',        tr: 'Sonsuz Kış',           color: '#9fdcff', dark: '#24465e', center: [705, 220], enemy: 'Ayaz Muhafızları' },
    { id: 'stronghold', name: 'Frozen Stronghold', tr: 'Donmuş Kale',          color: '#c9b8ff', dark: '#1d2350', center: [845, 410], enemy: 'Buz Kralı' },
  ];

  // Aşama başına AI zorluğu: [arama derinliği, rastgelelik, süre (ms)]
  // Derinlik arttıkça ve rastgelelik azaldıkça rakip keskinleşir; her bölge
  // bir öncekinden güçlüdür. Süre bütçesi derin aramaların yavaş cihazlarda
  // da tamamlanabilmesi içindir (yetişmezse bir önceki derinlik kullanılır).
  const STAGE_AI = [
    [1, 160, 1200], [1, 90, 1200], [2, 110, 1200],
    [2, 70, 1400],  [2, 40, 1400], [3, 60, 1500],
    [3, 35, 1600],  [3, 20, 1600], [4, 40, 1800],
    [4, 20, 2000],  [4, 10, 2000], [5, 25, 2200],
    [5, 10, 2500],  [5, 4, 2500],  [6, 0, 3000],
  ];

  const OFFSETS = [[-70, 40], [0, -35], [70, 30]];

  function stage(i) {
    const r = Math.floor(i / 3), s = i % 3;
    const reg = REGIONS[r];
    const [depth, noise, time] = STAGE_AI[i];
    return {
      index: i, regionIndex: r, sub: s, region: reg,
      id: 's' + i,
      label: `${r + 1}-${s + 1}`,
      title: `${reg.name} ${s + 1}`,
      depth, noise, time,
      reward: { gold: 40 + r * 30 + s * 10, potions: s === 2 ? 2 : 1 },
      pos: [reg.center[0] + OFFSETS[s][0], reg.center[1] + OFFSETS[s][1]],
    };
  }
  const STAGES = Array.from({ length: 15 }, (_, i) => stage(i));

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* --- bölge dekorları (temiz, düz SVG) --- */
  function decor(g, reg) {
    const [cx, cy] = reg.center;
    const fill = reg.color;
    if (reg.id === 'forest') {
      for (const [dx, dy, s] of [[-95, -30, 1], [-50, -70, 0.8], [60, -60, 0.9], [100, 5, 1.1], [-110, 60, 0.85]]) {
        const x = cx + dx, y = cy + dy, h = 34 * s;
        el('polygon', { points: `${x},${y - h} ${x - h * 0.45},${y} ${x + h * 0.45},${y}`, fill: '#3f3a86', opacity: 0.9 }, g);
        el('polygon', { points: `${x},${y - h * 1.35} ${x - h * 0.35},${y - h * 0.45} ${x + h * 0.35},${y - h * 0.45}`, fill: '#5a4fc0', opacity: 0.9 }, g);
      }
    } else if (reg.id === 'frontier') {
      for (const [dx, dy] of [[-100, -10], [95, -40], [-40, 70], [90, 55]]) {
        const x = cx + dx, y = cy + dy;
        el('rect', { x: x - 2, y: y - 36, width: 4, height: 36, fill: '#6b4f22' }, g);
        el('polygon', { points: `${x + 2},${y - 36} ${x + 26},${y - 29} ${x + 2},${y - 22}`, fill }, g);
      }
      el('path', { d: `M${cx - 120},${cy + 95} q60,-25 120,0 t120,0`, stroke: '#8c6a33', 'stroke-width': 3, fill: 'none', opacity: 0.6 }, g);
    } else if (reg.id === 'molten') {
      const x = cx + 95, y = cy - 30;
      el('polygon', { points: `${x - 55},${y + 40} ${x - 15},${y - 30} ${x + 15},${y - 30} ${x + 55},${y + 40}`, fill: '#4a1a12' }, g);
      el('polygon', { points: `${x - 15},${y - 30} ${x},${y - 5} ${x + 15},${y - 30}`, fill: '#ff6a3d' }, g);
      el('path', { d: `M${cx - 130},${cy + 70} C${cx - 60},${cy + 40} ${cx - 20},${cy + 110} ${cx + 60},${cy + 80}`, stroke: '#ff8a3d', 'stroke-width': 6, fill: 'none', opacity: 0.75, 'stroke-linecap': 'round' }, g);
    } else if (reg.id === 'everwinter') {
      for (const [dx, dy] of [[-105, -20], [100, -50], [95, 60], [-80, 70]]) {
        const x = cx + dx, y = cy + dy;
        for (let a = 0; a < 3; a++) {
          const ang = (a * Math.PI) / 3;
          el('line', { x1: x - Math.cos(ang) * 12, y1: y - Math.sin(ang) * 12, x2: x + Math.cos(ang) * 12, y2: y + Math.sin(ang) * 12, stroke: '#dff4ff', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, g);
        }
      }
    } else if (reg.id === 'stronghold') {
      const x = cx + 15, y = cy - 85;
      el('rect', { x: x - 40, y: y, width: 80, height: 34, fill: '#39407a' }, g);
      for (let i = 0; i < 5; i++) el('rect', { x: x - 40 + i * 18, y: y - 9, width: 9, height: 9, fill: '#39407a' }, g);
      el('rect', { x: x - 54, y: y - 22, width: 18, height: 56, fill: '#4b54a0' }, g);
      el('rect', { x: x + 36, y: y - 22, width: 18, height: 56, fill: '#4b54a0' }, g);
      el('path', { d: `M${x - 9},${y + 34} v-16 a9,9 0 0 1 18,0 v16 z`, fill: '#c9b8ff' }, g);
    }
  }

  /* --- illüstrasyonlu harita (1280×720 resim koordinatları) --- */
  const ART = {
    src: 'assets/map/world.webp', w: 1280, h: 720,
    // her aşamanın resimdeki yol üzerindeki yeri
    pos: [
      [150, 425], [232, 368], [312, 350],
      [420, 268], [468, 196], [448, 132],
      [560, 345], [686, 412], [812, 418],
      [985, 310], [925, 242], [838, 162],
      [960, 432], [1060, 415], [1112, 318],
    ],
    // bölge etiketi ve kilit örtüsü merkezi
    label: [[150, 515], [440, 32], [690, 560], [1000, 60], [1125, 575]],
    shade: [[165, 390, 190, 175], [450, 170, 180, 150], [690, 440, 200, 170], [950, 170, 200, 150], [1110, 420, 170, 200]],
  };
  let artFailed = false;

  function renderArt(container, onSelect) {
    const p = AC.State.profile;
    const svg = el('svg', { viewBox: `0 0 ${ART.w} ${ART.h}`, class: 'world-svg art', role: 'img', 'aria-label': 'Arena Seferi haritası' });
    const defs = el('defs', {}, svg);
    const f = el('filter', { id: 'shadeBlur', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
    el('feGaussianBlur', { stdDeviation: 28 }, f);
    const img = el('image', { href: ART.src, x: 0, y: 0, width: ART.w, height: ART.h, preserveAspectRatio: 'xMidYMid slice' }, svg);
    img.addEventListener('error', () => { artFailed = true; render(container, onSelect); });

    // kilitli bölgeleri karart
    REGIONS.forEach((r, ri) => {
      if (p.campaign.unlocked >= ri * 3) return;
      const [cx, cy, rx, ry] = ART.shade[ri];
      el('ellipse', { cx, cy, rx, ry, class: 'art-shade', filter: 'url(#shadeBlur)' }, svg);
    });

    // bölge adları
    REGIONS.forEach((r, ri) => {
      const unlocked = p.campaign.unlocked >= ri * 3;
      const [x, y] = ART.label[ri];
      const g = el('g', { class: 'art-label' + (unlocked ? '' : ' locked') }, svg);
      const txt = `${ri + 1}. ${r.tr}`;
      const w = txt.length * 11 + 34;
      el('rect', { x: x - w / 2, y: y - 18, width: w, height: 34, rx: 17, class: 'art-label-bg', stroke: r.color }, g);
      const t = el('text', { x, y: y + 6, 'text-anchor': 'middle', class: 'art-label-text' }, g);
      t.textContent = (unlocked ? '' : '🔒 ') + txt;
    });

    // aşama düğümleri
    STAGES.forEach((s) => {
      const unlocked = s.index <= p.campaign.unlocked;
      const done = !!p.campaign.completed[s.id];
      const current = unlocked && !done;
      const g = el('g', { class: 'node art-node' + (unlocked ? ' open' : ' locked') + (done ? ' done' : '') + (current ? ' current' : ''), tabindex: unlocked ? 0 : -1, role: 'button', 'aria-label': `${s.title}${unlocked ? '' : ' (kilitli)'}` }, svg);
      const [x, y] = ART.pos[s.index];
      if (current) el('circle', { cx: x, cy: y, r: 30, class: 'node-halo', stroke: s.region.color }, g);
      el('circle', { cx: x, cy: y, r: 22, class: 'node-ring', stroke: done ? '#ffd56a' : unlocked ? s.region.color : '#5a5f78' }, g);
      el('circle', { cx: x, cy: y, r: 18, class: 'node-core' }, g);
      const t = el('text', { x, y: y + 5, 'text-anchor': 'middle', class: 'node-label' }, g);
      t.textContent = done ? '✓' : unlocked ? s.label : '🔒';
      if (unlocked) {
        const go = () => onSelect(s);
        g.addEventListener('click', go);
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      }
    });

    container.appendChild(svg);
    // telefonda harita yatay kayar: güncel aşamayı ortala
    requestAnimationFrame(() => {
      if (container.scrollWidth <= container.clientWidth) return;
      const cur = ART.pos[Math.min(p.campaign.unlocked, 14)][0] / ART.w;
      container.scrollLeft = Math.max(0, cur * container.scrollWidth - container.clientWidth / 2);
    });
  }

  function render(container, onSelect) {
    container.classList.toggle('has-art', !artFailed);
    if (!artFailed) { container.innerHTML = ''; return renderArt(container, onSelect); }
    container.innerHTML = '';
    const p = AC.State.profile;
    const svg = el('svg', { viewBox: '0 0 1000 600', class: 'world-svg', role: 'img', 'aria-label': 'Arena Seferi haritası' });

    const defs = el('defs', {}, svg);
    REGIONS.forEach((r) => {
      const gr = el('radialGradient', { id: 'rg-' + r.id, cx: '50%', cy: '50%', r: '60%' }, defs);
      el('stop', { offset: '0%', 'stop-color': r.color, 'stop-opacity': 0.55 }, gr);
      el('stop', { offset: '100%', 'stop-color': r.dark, 'stop-opacity': 0.15 }, gr);
    });

    el('rect', { x: 0, y: 0, width: 1000, height: 600, rx: 24, fill: '#0f1222' }, svg);

    // bölgeler
    REGIONS.forEach((r, ri) => {
      const unlocked = p.campaign.unlocked >= ri * 3;
      const g = el('g', { class: 'region' + (unlocked ? '' : ' locked') }, svg);
      const [cx, cy] = r.center;
      el('ellipse', { cx, cy, rx: 150, ry: 125, fill: `url(#rg-${r.id})`, stroke: r.color, 'stroke-opacity': 0.35, 'stroke-width': 2 }, g);
      decor(g, r);
      const t = el('text', { x: cx, y: cy + (ri % 2 ? -100 : 112), 'text-anchor': 'middle', class: 'region-name', fill: r.color }, g);
      t.textContent = `${ri + 1}. ${r.name}`;
    });

    // yol
    const d = STAGES.map((s, i) => (i ? 'L' : 'M') + s.pos[0] + ',' + s.pos[1]).join(' ');
    el('path', { d, class: 'map-path' }, svg);
    const doneUpTo = STAGES.filter((s) => p.campaign.completed[s.id]).length;
    if (doneUpTo > 0) {
      const d2 = STAGES.slice(0, Math.min(p.campaign.unlocked + 1, 15)).map((s, i) => (i ? 'L' : 'M') + s.pos[0] + ',' + s.pos[1]).join(' ');
      el('path', { d: d2, class: 'map-path done' }, svg);
    }

    // aşama düğümleri
    STAGES.forEach((s) => {
      const unlocked = s.index <= p.campaign.unlocked;
      const done = !!p.campaign.completed[s.id];
      const g = el('g', { class: 'node' + (unlocked ? ' open' : ' locked') + (done ? ' done' : ''), tabindex: unlocked ? 0 : -1, role: 'button', 'aria-label': `${s.title}${unlocked ? '' : ' (kilitli)'}` }, svg);
      const [x, y] = s.pos;
      el('circle', { cx: x, cy: y, r: 22, class: 'node-ring', stroke: s.region.color }, g);
      el('circle', { cx: x, cy: y, r: 16, class: 'node-core', fill: unlocked ? s.region.dark : '#1b1e2e' }, g);
      const t = el('text', { x, y: y + 5, 'text-anchor': 'middle', class: 'node-label' }, g);
      t.textContent = done ? '✓' : unlocked ? s.label : '🔒';
      if (unlocked) {
        const go = () => onSelect(s);
        g.addEventListener('click', go);
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      }
    });

    container.appendChild(svg);
  }

  AC.WorldMap = { REGIONS, STAGES, render, stage: (i) => STAGES[i] };
})();
