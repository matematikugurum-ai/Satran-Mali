/* =========================================================================
 * cityArt.js — Resimli (illüstrasyon) şehir katmanı
 * Bölge + kademe başına bir resim; üzerinde tıklanabilir binalar,
 * canlı parçacık efektleri ve fareye duyarlı paralaks.
 * Resmi olmayan bölgelerde app.js 3D şehre (city3D.js) döner.
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});

  /* Sıcak noktalar resmin yüzdesi olarak (x, y). action → app.js onCityPick */
  const ART = {
    frontier: {
      fx: 'embers',
      spots: {
        1: [
          { x: 54.7, y: 27, action: 'map', label: '🏰 Kale → Harita' },
          { x: 27, y: 40, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
          { x: 79, y: 41, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        ],
        2: [
          { x: 51, y: 27, action: 'map', label: '🏰 Kale → Harita' },
          { x: 30, y: 39, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
          { x: 75, y: 40, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
          { x: 64, y: 21, action: 'upgrade', label: '🔮 Büyücü Kulesi → Yükseltme' },
        ],
        3: [
          { x: 51.5, y: 27, action: 'map', label: '🏰 Kale → Harita' },
          { x: 32, y: 38, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
          { x: 75.5, y: 42, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
          { x: 66.5, y: 20, action: 'upgrade', label: '🔮 Büyücü Kulesi → Yükseltme' },
        ],
      },
    },
    forest: {
      fx: 'fireflies',
      spots: {
        1: [
          { x: 50, y: 30, action: 'map', label: '🌳 Işık Ağacı → Harita' },
          { x: 28.5, y: 36, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
          { x: 69, y: 41, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        ],
        2: [
          { x: 49, y: 28, action: 'map', label: '🌳 Işık Ağacı → Harita' },
          { x: 26.5, y: 35, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
          { x: 75.5, y: 39, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
          { x: 66.5, y: 33, action: 'upgrade', label: '🔮 Büyü Kulesi → Yükseltme' },
        ],
        3: [
          { x: 47, y: 28, action: 'map', label: '🌳 Işık Ağacı → Harita' },
          { x: 26, y: 33, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
          { x: 80, y: 42, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
          { x: 65, y: 24, action: 'upgrade', label: '🔮 Büyü Kulesi → Yükseltme' },
        ],
      },
    },
    molten: { fx: 'embers', spots: {
      1: [
        { x: 50, y: 32, action: 'map', label: '🔥 Büyük Ocak → Harita' },
        { x: 26.5, y: 29, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 72.5, y: 33, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
      ],
      2: [
        { x: 50, y: 33, action: 'map', label: '🔥 Büyük Ocak → Harita' },
        { x: 26.5, y: 29, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 72.5, y: 33, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 61.3, y: 21, action: 'upgrade', label: '🔮 Büyücü Kulesi → Yükseltme' },
      ],
      3: [
        { x: 50.8, y: 33, action: 'map', label: '🔥 Büyük Ocak → Harita' },
        { x: 26, y: 30.5, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 72.5, y: 32, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 63.7, y: 22, action: 'upgrade', label: '🔮 Büyücü Kulesi → Yükseltme' },
      ],
    } },
    everwinter: { fx: 'snow', spots: {
      1: [
        { x: 50.4, y: 26, action: 'map', label: '❄ Buz Kristali → Harita' },
        { x: 31, y: 28, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 70.7, y: 30, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
      ],
      2: [
        { x: 50.8, y: 29, action: 'map', label: '❄ Buz Kristali → Harita' },
        { x: 28, y: 28, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 75.8, y: 32, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 58.2, y: 19.5, action: 'upgrade', label: '🔮 Ayaz Kulesi → Yükseltme' },
      ],
      3: [
        { x: 50, y: 26, action: 'map', label: '❄ Buz Kristali → Harita' },
        { x: 29.7, y: 27, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 73.8, y: 30.5, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 59.4, y: 19.5, action: 'upgrade', label: '🔮 Ayaz Kulesi → Yükseltme' },
      ],
    } },
    stronghold: { fx: 'snow', spots: {
      1: [
        { x: 50.4, y: 30.5, action: 'map', label: '👑 Buz Kalesi → Harita' },
        { x: 26.2, y: 34.7, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 73.8, y: 39, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
      ],
      2: [
        { x: 50, y: 28, action: 'map', label: '👑 Buz Kalesi → Harita' },
        { x: 25.8, y: 36.8, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 75.8, y: 40.3, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 64.5, y: 23.6, action: 'upgrade', label: '🔮 Buz Kulesi → Yükseltme' },
      ],
      3: [
        { x: 50.4, y: 28, action: 'map', label: '👑 Buz Kalesi → Harita' },
        { x: 25.8, y: 36, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 74.6, y: 41, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 69, y: 24, action: 'upgrade', label: '🔮 Buz Kulesi → Yükseltme' },
      ],
    } },
    // ---- Sihir Diyarı ----
    crystal: { fx: 'fireflies', spots: {
      1: [
        { x: 52, y: 22, action: 'map', label: '💎 Işıltaş Monoliti → Harita' },
        { x: 25, y: 30, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 74, y: 40, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
      ],
      2: [
        { x: 51, y: 22, action: 'map', label: '💎 Işıltaş Monoliti → Harita' },
        { x: 25, y: 30, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 76, y: 38, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 66, y: 18, action: 'upgrade', label: '🔮 Kristal Kule → Yükseltme' },
      ],
      3: [
        { x: 50, y: 22, action: 'map', label: '💎 Işıltaş Monoliti → Harita' },
        { x: 26, y: 34, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 77, y: 38, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 66, y: 14, action: 'upgrade', label: '🔮 Kristal Kule → Yükseltme' },
      ],
    } },
    isles: { fx: 'fireflies', spots: {
      1: [
        { x: 52, y: 18, action: 'map', label: '🏛 Gök Sarayı → Harita' },
        { x: 28, y: 30, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 74, y: 37, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
      ],
      2: [
        { x: 51, y: 20, action: 'map', label: '🏛 Gök Sarayı → Harita' },
        { x: 28, y: 30, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 75, y: 37, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 66, y: 14, action: 'upgrade', label: '🔮 Rüzgâr Kulesi → Yükseltme' },
      ],
      3: [
        { x: 51, y: 20, action: 'map', label: '🏛 Gök Sarayı → Harita' },
        { x: 27, y: 32, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 76, y: 37, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 67, y: 14, action: 'upgrade', label: '🔮 Rüzgâr Kulesi → Yükseltme' },
      ],
    } },
    academy: { fx: 'fireflies', spots: {
      1: [
        { x: 48, y: 20, action: 'map', label: '🔭 Gözlemevi → Harita' },
        { x: 23, y: 34, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 74, y: 38, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
      ],
      2: [
        { x: 51, y: 19, action: 'map', label: '🔭 Gözlemevi → Harita' },
        { x: 27, y: 30, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 74, y: 38, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 66, y: 14, action: 'upgrade', label: '🔮 Akademi Kulesi → Yükseltme' },
      ],
      3: [
        { x: 50, y: 20, action: 'map', label: '🔭 Gözlemevi → Harita' },
        { x: 25, y: 32, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 75, y: 38, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 68, y: 14, action: 'upgrade', label: '🔮 Akademi Kulesi → Yükseltme' },
      ],
    } },
    shadow: { fx: 'fireflies', spots: {
      1: [
        { x: 51, y: 25, action: 'map', label: '🌑 Gölge Katedrali → Harita' },
        { x: 28, y: 32, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 76, y: 40, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
      ],
      2: [
        { x: 49, y: 22, action: 'map', label: '🌑 Gölge Katedrali → Harita' },
        { x: 25, y: 32, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 74, y: 38, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 65, y: 20, action: 'upgrade', label: '🔮 Gölge Kulesi → Yükseltme' },
      ],
      3: [
        { x: 50, y: 22, action: 'map', label: '🌑 Gölge Katedrali → Harita' },
        { x: 24, y: 30, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 75, y: 38, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 64, y: 16, action: 'upgrade', label: '🔮 Gölge Kulesi → Yükseltme' },
      ],
    } },
    archmage: { fx: 'fireflies', spots: {
      1: [
        { x: 50, y: 25, action: 'map', label: '✨ Azrakel Kulesi → Harita' },
        { x: 26, y: 36, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 74, y: 42, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
      ],
      2: [
        { x: 50, y: 22, action: 'map', label: '✨ Azrakel Kulesi → Harita' },
        { x: 27, y: 30, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 74, y: 40, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 65, y: 20, action: 'upgrade', label: '🔮 Rün Kulesi → Yükseltme' },
      ],
      3: [
        { x: 50, y: 22, action: 'map', label: '✨ Azrakel Kulesi → Harita' },
        { x: 25, y: 30, action: 'heroes', label: '🛡 Kahramanlar Salonu' },
        { x: 76, y: 38, action: 'puzzles', label: '📜 Kütüphane → Bulmaca' },
        { x: 68, y: 16, action: 'upgrade', label: '🔮 Rün Kulesi → Yükseltme' },
      ],
    } },
  };
  // Kademe 2 ve 3, kendine özel liste yoksa 1'inkini kullanır + Büyü Kulesi
  const TOWER = { action: 'upgrade', label: '🔮 Büyü Kulesi → Yükseltme' };

  let el, layer, stage, imgs = [], front = 0, fxC, fxCtx, spotsEl, onPick, onFail;
  let running = false, raf = 0, fxKind = '', parts = [], key = '';
  let mx = 0, my = 0, px = 0, py = 0;
  // Panorama: resim kartın yüksekliğine oturur, yatayda sürüklenir
  const ASPECT = 16 / 9;
  let panX = 0.5, vel = 0, drag = null, idle = 0;
  function layout() {
    const W = el.clientWidth, H = el.clientHeight;
    let sw = H * ASPECT, sh = H;
    if (sw < W) { sw = W; sh = W / ASPECT; }
    stage.style.width = sw + 'px'; stage.style.height = sh + 'px';
    return { W, H, sw, sh };
  }
  function place() {
    const { W, H, sw, sh } = layout();
    const ox = -(sw - W) * panX, oy = -(sh - H) / 2;
    stage.style.transform = `translate(${ox + px * -14}px, ${oy + py * -10}px)`;
  }

  function spotsFor(k, lvl) {
    const s = ART[k].spots;
    let list = s[lvl] || s[1];
    if (lvl >= 2 && !list.some((p) => p.action === 'upgrade')) list = list.concat([Object.assign({ x: 64, y: 32 }, TOWER, ART[k].tower)]);
    return list;
  }

  function buildSpots(list) {
    spotsEl.innerHTML = '';
    list.forEach((p) => {
      const b = document.createElement('button');
      b.className = 'city-spot';
      b.style.left = p.x + '%'; b.style.top = p.y + '%';
      b.setAttribute('aria-label', p.label);
      b.innerHTML = `<i></i><span>${p.label}</span>`;
      b.onclick = (e) => { e.stopPropagation(); onPick && onPick(p.action); };
      spotsEl.appendChild(b);
    });
  }

  /* ----------------------------- parçacıklar ----------------------------- */
  function spawn(w, h, anywhere) {
    if (fxKind === 'snow') {
      return { x: Math.random() * w, y: anywhere ? Math.random() * h : -8, vx: (Math.random() - 0.5) * 0.3, vy: 0.4 + Math.random() * 1.1, r: 0.8 + Math.random() * 1.8, ph: Math.random() * 6.28, life: 1 };
    }
    if (fxKind === 'fireflies') {
      return { x: Math.random() * w, y: h * (0.3 + Math.random() * 0.65), vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.4, r: 1.2 + Math.random() * 2, ph: Math.random() * 6.28, life: 1 };
    }
    return { x: Math.random() * w, y: anywhere ? Math.random() * h : h + 8, vx: (Math.random() - 0.5) * 0.4, vy: 0.4 + Math.random() * 1.3, r: 0.8 + Math.random() * 1.8, ph: Math.random() * 500, life: 0.5 + Math.random() * 0.5 };
  }
  function fit() {
    const k = Math.min(window.devicePixelRatio || 1, 2);
    fxC.width = el.clientWidth * k; fxC.height = el.clientHeight * k;
  }
  function loop() {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    const t = performance.now() / 1000, w = fxC.width, h = fxC.height;
    // paralaks + panorama sürükleme ataleti + boştayken yavaş gezinme
    px += (mx - px) * 0.06; py += (my - py) * 0.06;
    if (!drag) {
      panX += vel; vel *= 0.92;
      if (++idle > 240) panX += Math.sin(t * 0.15) * 0.0006;
    }
    panX = Math.max(0, Math.min(1, panX));
    place();
    fxCtx.clearRect(0, 0, w, h);
    fxCtx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      let a, col;
      if (fxKind === 'snow') {
        p.y += p.vy; p.x += p.vx + Math.sin(t * 0.8 + p.ph) * 0.4;
        if (p.y > h + 8) Object.assign(p, spawn(w, h, false));
        a = 0.75; col = '235,245,255';
      } else if (fxKind === 'fireflies') {
        p.x += p.vx + Math.sin(t + p.ph) * 0.3; p.y += p.vy + Math.cos(t * 0.7 + p.ph) * 0.3;
        if (p.x < 0 || p.x > w || p.y < h * 0.2 || p.y > h) Object.assign(p, spawn(w, h, true));
        a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2 + p.ph)); col = '200,255,170';
      } else {
        p.y -= p.vy; p.x += Math.sin((p.y + p.ph) / 40) * 0.5 + p.vx; p.life -= 0.0025;
        if (p.y < -8 || p.life <= 0) Object.assign(p, spawn(w, h, false));
        a = p.life; col = '255,190,90';
      }
      const g = fxCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      fxCtx.fillStyle = g; fxCtx.beginPath(); fxCtx.arc(p.x, p.y, p.r * 3.2, 0, 6.29); fxCtx.fill();
    }
  }

  const CityArt = {
    has(k) { return !!layer && !!ART[k]; },
    init(container, pickHandler, failHandler) {
      el = container; onPick = pickHandler; onFail = failHandler;
      layer = document.createElement('div'); layer.className = 'city-art hidden';
      stage = document.createElement('div'); stage.className = 'city-stage';
      for (let i = 0; i < 2; i++) { const im = new Image(); im.className = 'city-img'; im.alt = ''; im.decoding = 'async'; im.draggable = false; imgs.push(im); stage.appendChild(im); }
      spotsEl = document.createElement('div'); spotsEl.className = 'city-spots';
      stage.appendChild(spotsEl);
      fxC = document.createElement('canvas'); fxC.className = 'city-fx'; fxCtx = fxC.getContext('2d');
      layer.append(stage, fxC);
      el.prepend(layer);
      layer.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.city-spot')) return;
        drag = { x: e.clientX, p: panX, last: e.clientX }; idle = 0; layer.setPointerCapture(e.pointerId); layer.classList.add('grabbing');
      });
      layer.addEventListener('pointermove', (e) => {
        const r = layer.getBoundingClientRect();
        mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5;
        if (drag) {
          const { W, sw } = layout(), span = Math.max(1, sw - W);
          panX = drag.p - (e.clientX - drag.x) / span;
          vel = -(e.clientX - drag.last) / span; drag.last = e.clientX; idle = 0;
        }
      });
      const end = () => { drag = null; layer.classList.remove('grabbing'); };
      layer.addEventListener('pointerup', end); layer.addEventListener('pointercancel', end);
      layer.addEventListener('pointerleave', () => { mx = 0; my = 0; });
      new ResizeObserver(() => { if (running) { fit(); place(); } }).observe(el);
    },
    /** Resmi gösterir; resim yüklenemezse failHandler çağrılır */
    show(k, lvl) {
      const nk = `${k}:${lvl}`;
      layer.classList.remove('hidden');
      if (nk === key) return;
      key = nk; panX = 0.5; vel = 0;
      const next = imgs[1 - front], prev = imgs[front];
      next.onload = () => {
        next.classList.add('on'); prev.classList.remove('on');
        front = 1 - front;
      };
      next.onerror = () => { key = ''; layer.classList.add('hidden'); onFail && onFail(k, lvl); };
      next.src = `assets/city/${k}-${lvl}.webp`;
      fxKind = ART[k].fx;
      buildSpots(spotsFor(k, lvl));
      if (running) { fit(); parts = Array.from({ length: fxKind === 'fireflies' ? 45 : 90 }, () => spawn(fxC.width, fxC.height, true)); }
    },
    hide() { if (!layer) return; layer.classList.add('hidden'); key = ''; this.stop(); },
    visible() { return !!layer && !layer.classList.contains('hidden'); },
    start() {
      if (running || !layer || layer.classList.contains('hidden')) return;
      running = true; fit();
      parts = Array.from({ length: fxKind === 'fireflies' ? 45 : 90 }, () => spawn(fxC.width, fxC.height, true));
      loop();
    },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
  AC.CityArt = CityArt;
})();
