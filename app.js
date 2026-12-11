/* =========================================================================
 * app.js — Arayüz, ses (Web Audio), maç akışı ve yetenek kontrolü
 * ========================================================================= */
(function () {
  'use strict';
  const AC = window.AC;
  const { State, Engine, Abilities, WorldMap, Puzzles } = AC;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const GLYPH = { w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' }, b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' } };
  const NAMES = { k: 'Şah', q: 'Vezir', r: 'Kale', b: 'Fil', n: 'At', p: 'Piyon' };

  /* =========================== Ses (Web Audio) ========================== */
  const Audio = {
    ctx: null,
    ensure() {
      if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; this.ctx = new C(); }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(f, dur, type = 'sine', vol = 0.12, to = null, delay = 0) {
      const c = this.ctx, t = c.currentTime + delay;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise(dur, vol = 0.2, freq = 1200, type = 'lowpass', delay = 0) {
      const c = this.ctx, t = c.currentTime + delay;
      const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = c.createBufferSource(); s.buffer = buf;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
      const g = c.createGain(); g.gain.value = vol;
      s.connect(f).connect(g).connect(c.destination);
      s.start(t);
    },
    play(name) {
      if (!State.profile.settings.sound) return;
      if (!this.ensure()) return;
      switch (name) {
        case 'click': this.tone(700, 0.05, 'square', 0.04); break;
        case 'select': this.tone(520, 0.08, 'triangle', 0.08, 660); break;
        case 'move': this.tone(200, 0.12, 'triangle', 0.12, 150); this.noise(0.06, 0.08, 700); break;
        case 'hit': this.noise(0.08, 0.25, 3000, 'highpass'); this.tone(160, 0.1, 'sawtooth', 0.08, 90); break;
        case 'capture': this.noise(0.4, 0.35, 700); this.tone(110, 0.35, 'sine', 0.2, 40); break;
        case 'shield': [1300, 1700, 2200].forEach((f, i) => this.tone(f, 0.25, 'sine', 0.07, f * 0.6, i * 0.04)); this.noise(0.3, 0.15, 4000, 'highpass'); break;
        case 'spell': [392, 494, 622, 784].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.07, f * 1.5, i * 0.06)); this.noise(0.4, 0.08, 2500, 'highpass'); break;
        case 'ability': [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.09, null, i * 0.07)); break;
        case 'seal': this.tone(320, 0.4, 'square', 0.05, 140); this.tone(480, 0.3, 'sine', 0.06, 200, 0.05); break;
        case 'spawn': this.tone(200, 0.6, 'sawtooth', 0.05, 820); this.noise(0.5, 0.1, 1500); break;
        case 'check': this.tone(880, 0.12, 'square', 0.06); this.tone(660, 0.18, 'square', 0.06, null, 0.12); break;
        case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.11, null, i * 0.13)); break;
        case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.1, null, i * 0.16)); break;
        case 'error': this.tone(150, 0.16, 'square', 0.06); break;
        case 'coin': this.tone(1046, 0.08, 'square', 0.05); this.tone(1568, 0.16, 'square', 0.05, null, 0.07); break;
      }
    },
  };
  AC.Audio = Audio;

  /* ============================== UI yardımcıları ======================= */
  let toastTimer = null;
  function toast(msg, kind = '') {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show ' + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.className = 'toast'), kind === 'enemy' ? 3800 : 2600);
  }
  function openModal(html, onMount, opts = {}) {
    if (AC.Showcase) AC.Showcase.stop();
    $('.modal-card').classList.toggle('wide', !!opts.wide);
    $('#modalBody').innerHTML = html;
    $('#modal').classList.remove('hidden');
    if (onMount) onMount($('#modalBody'));
  }
  function closeModal() { $('#modal').classList.add('hidden'); if (AC.Showcase) AC.Showcase.stop(); }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- harita: sefer sekmeleri ---------- */
  let mapCamp = null; // oyuncunun seçtiği sefer (null: ilerlemeye göre otomatik)
  function renderMap() {
    if (mapCamp !== null && !WorldMap.campaignUnlocked(mapCamp)) mapCamp = null;
    const camp = mapCamp ?? WorldMap.campaignOf(State.profile.campaign.unlocked);
    const tabs = $('#mapTabs');
    if (tabs) {
      tabs.innerHTML = '';
      WorldMap.CAMPAIGNS.forEach((c) => {
        const open = WorldMap.campaignUnlocked(c.id);
        const b = document.createElement('button');
        b.className = 'map-tab' + (c.id === camp ? ' on' : '') + (c.id === 1 ? ' magic' : '');
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', c.id === camp ? 'true' : 'false');
        b.disabled = !open;
        b.textContent = (open ? '' : '🔒 ') + c.tab;
        b.title = open ? c.name : `${c.name} — Donmuş Kale'yi fethedince açılır`;
        b.onclick = () => { if (camp === c.id) return; mapCamp = c.id; Audio.play('click'); renderMap(); };
        tabs.appendChild(b);
      });
    }
    const hint = $('#mapHint');
    if (hint) hint.textContent = camp === 1
      ? 'Sihir Diyarı: her bölgenin rakibi kendi imza büyüsünü kullanır. Maç başında hangi büyünün geleceği söylenir.'
      : 'Açık bir aşamaya dokun. Her bölge arenanın zeminini, ışığını ve atmosferini değiştirir.';
    WorldMap.render($('#worldMap'), (st) => { Audio.play('click'); startArena(st.index); }, camp);
  }

  function showScreen(name) {
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-' + name));
    State.setSession({ screen: name }, 'screen');
    if (name === 'map') renderMap();
    if (name === 'game') requestAnimationFrame(() => AC.Scene.resize());
    document.body.classList.toggle('on-splash', name === 'splash');
    document.body.classList.toggle('on-home', name === 'home');
    if (name === 'splash') Splash.start(); else Splash.stop();
    if (AC.City) { if (name === 'home') renderHub(); else AC.City.stop(); }
    if (AC.CityArt && name !== 'home') AC.CityArt.stop();
    if (AC.Tour && (name === 'home' || name === 'map')) AC.Tour.auto(name, name === 'home' ? 900 : 600);
  }
  function tourNames() {
    const scr = State.session.screen;
    if (scr === 'game') return ['game', G.mode === 'arena' ? 'arena' : G.mode === 'puzzle' ? 'puzzle' : null, G.M && G.M.enemy ? 'magic' : null].filter(Boolean);
    return scr === 'home' || scr === 'map' ? [scr] : [];
  }

  /* ========================= Giriş ekranı efektleri ===================== */
  const Splash = {
    raf: 0, parts: [], fitted: false,
    start() {
      const c = $('#splashFx'); if (!c) return;
      const ctx = c.getContext('2d');
      const fit = () => { const k = Math.min(window.devicePixelRatio || 1, 2); c.width = c.clientWidth * k; c.height = c.clientHeight * k; };
      fit();
      if (!this.fitted) { window.addEventListener('resize', fit); this.fitted = true; }
      this.parts = Array.from({ length: 140 }, () => this.spawn(c, true));
      const step = () => {
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.globalCompositeOperation = 'lighter';
        for (const p of this.parts) {
          p.y -= p.vy; p.x += Math.sin((p.y + p.ph) / 40) * 0.6 + p.vx; p.life -= 0.003;
          if (p.y < -10 || p.life <= 0) Object.assign(p, this.spawn(c, false));
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3);
          g.addColorStop(0, `rgba(255,${180 + p.hue},90,${p.life})`);
          g.addColorStop(1, 'rgba(255,90,20,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2); ctx.fill();
        }
        this.raf = requestAnimationFrame(step);
      };
      cancelAnimationFrame(this.raf); step();
    },
    spawn(c, anywhere) {
      return { x: Math.random() * c.width, y: anywhere ? Math.random() * c.height : c.height + 10, vy: 0.6 + Math.random() * 1.8, vx: (Math.random() - 0.5) * 0.4, r: 1 + Math.random() * 2.4, ph: Math.random() * 500, hue: Math.floor(Math.random() * 60), life: 0.5 + Math.random() * 0.5 };
    },
    stop() { cancelAnimationFrame(this.raf); },
  };

  /* ============================ Ana menü (hub) ========================== */
  let cityRegion = null, lastRegion = -1;
  const artFailed = {}; // resmi yüklenemeyen şehirler 3D'ye döner
  function regionLevel(ri) {
    const done = [0, 1, 2].filter((k) => State.profile.campaign.completed['s' + (ri * 3 + k)]).length;
    return Math.max(1, done);
  }
  function currentRegionIndex() { return Math.floor(State.profile.campaign.unlocked / 3); }
  function renderHub() {
    const p = State.profile;
    const cur = currentRegionIndex();
    if (cityRegion === null || cityRegion > cur || cur !== lastRegion) cityRegion = cur; // yeni bölge açılınca şehir oraya geçer
    lastRegion = cur;
    const reg = WorldMap.REGIONS[cityRegion];
    const C = AC.City && AC.City.CITIES[reg.id];
    const lvl = regionLevel(cityRegion);
    $('#cityName').textContent = C ? C.city : reg.name;
    $('#cityMeta').textContent = `${reg.name} · Şehir seviyesi ${lvl}/3`;
    $('#cityStars').innerHTML = [1, 2, 3].map((i) => `<i class="${i <= lvl ? 'on' : ''}"></i>`).join('');
    const dots = $('#cityDots');
    dots.innerHTML = '';
    WorldMap.REGIONS.forEach((r, i) => {
      const b = document.createElement('button');
      b.className = i === cityRegion ? 'on' : '';
      b.disabled = i > cur;
      b.title = i > cur ? `${r.name} (kilitli)` : r.name;
      b.setAttribute('aria-label', b.title);
      b.onclick = () => { cityRegion = i; Audio.play('click'); renderHub(); };
      dots.appendChild(b);
    });
    const key = `${reg.id}:${lvl}`;
    const Art = AC.CityArt;
    if (Art && Art.has(reg.id) && !artFailed[key]) {
      Art.show(reg.id, lvl);
      if (AC.City) AC.City.stop();
      if (State.session.screen === 'home') Art.start();
    } else {
      if (Art) Art.hide();
      if (AC.City && AC.City._key !== key && AC.City.show(reg.id, lvl, `🏰 ${C ? C.city : reg.name} → Harita`)) AC.City._key = key;
      if (AC.City && State.session.screen === 'home') AC.City.start();
    }
    const st = WorldMap.stage(p.campaign.unlocked);
    $('#arenaSub').textContent = `${st.region.name} · Aşama ${st.label}`;
  }
  function onCityPick(action) {
    if (action === 'heroes') openHeroes();
    else if (action === 'upgrade') openUpgrades();
    else if (action === 'puzzles') openPuzzles();
    else { showScreen('map'); renderHUD(); }
  }

  /* ================================ HUD ================================== */
  let lastRes = { gold: null, potions: null };
  function renderHUD() {
    const p = State.profile;
    for (const k of ['gold', 'potions']) {
      const el = $('#' + k);
      if (lastRes[k] !== null && lastRes[k] !== p[k]) { el.parentElement.classList.remove('bump'); void el.offsetWidth; el.parentElement.classList.add('bump'); }
      el.textContent = p[k];
      const hub = $(k === 'gold' ? '#hubGold' : '#hubPotions');
      if (hub) {
        if (lastRes[k] !== null && lastRes[k] !== p[k]) { hub.parentElement.classList.remove('bump'); void hub.offsetWidth; hub.parentElement.classList.add('bump'); }
        hub.textContent = p[k];
      }
      lastRes[k] = p[k];
    }
    $('#btnSound').textContent = p.settings.sound ? '🔊' : '🔇';
    const s = State.session;
    let chip = 'Ana Menü';
    if (s.screen === 'map') chip = 'Arena Seferi · Harita';
    else if (s.screen === 'game') {
      if (s.mode === 'classic') chip = 'Klasik · ' + ['', 'Kolay', 'Orta', 'Zor'][s.difficulty];
      else if (s.mode === 'puzzle') { const pz = Puzzles.byId(s.puzzleId); chip = 'Bulmaca · ' + (pz ? pz.title : ''); }
      else if (s.mode === 'arena') { const st = WorldMap.stage(s.stageIndex); chip = `Arena · ${st.region.name} ${st.label}`; }
    }
    $('#modeChip').textContent = chip;
    $('#modeChip').hidden = s.screen === 'home';
    const solved = Object.keys(p.puzzles.solved).length;
    $('#puzzleProgress').textContent = `${solved} / ${Puzzles.LIST.length} çözüldü`;
    if (s.screen === 'home') renderHub();
  }

  /* ============================ Maç durumu =============================== */
  const G = {
    mode: null, over: false, busy: false, selected: null, legal: [],
    M: null,        // yetenek durumu (yalnız arena)
    run: null,      // bulmaca oturumu
    captured: { w: [], b: [] },
    ai: { depth: 2, noise: 30 },
    puzzleSnap: null,
    token: 0,       // maç kimliği: eski maçın gecikmeli işlemleri yeni maça karışmasın
  };
  const playerColor = 'w';
  const aiColor = 'b';
  const isArena = () => G.mode === 'arena';

  function playerFilter() { return isArena() ? Abilities.playerFilter(G.M) : null; }

  function beginMatch({ mode, fen, theme, sub = 0, title, ai, enemySpells = null }) {
    G.token++;
    G.mode = mode; G.over = false; G.busy = false; G.selected = null; G.legal = [];
    G.M = mode === 'arena' ? Abilities.createMatchState() : null;
    if (G.M && enemySpells) G.M.enemy = Abilities.createEnemyState(enemySpells, sub);
    G.captured = G.M ? G.M.captured : { w: [], b: [] };
    G.ai = ai || G.ai;
    Engine.newGame(fen);
    showScreen('game');
    const S = AC.Scene;
    S.setHeroes(State.profile.heroes.active);
    S.setTheme(theme, sub);
    S.resetFx();
    S.resetCamera();
    S.setupPieces(Engine.pieces());
    $('#gameTitle').textContent = title;
    $('#abilityBar').classList.toggle('hidden', mode !== 'arena');
    $('#puzzleBar').classList.toggle('hidden', mode !== 'puzzle');
    $('#picker').classList.add('hidden');
    showThinking(false);
    renderHUD();
    startPlayerTurn(true);
    if (AC.Tour) AC.Tour.auto(tourNames(), 900);
  }

  function startClassic(diff) {
    State.setSession({ mode: 'classic', difficulty: diff, stageIndex: null, puzzleId: null });
    const ai = { 1: { depth: 1, noise: 120 }, 2: { depth: 2, noise: 25 }, 3: { depth: 4, noise: 0, time: 2000 } }[diff];
    beginMatch({ mode: 'classic', theme: 'classic', title: 'Klasik Maç', ai });
  }
  function startArena(index) {
    const st = WorldMap.stage(index);
    mapCamp = st.camp; // haritaya dönünce bu seferin sekmesi açık olsun
    State.setSession({ mode: 'arena', stageIndex: index, puzzleId: null });
    const spells = st.region.spell.length ? st.region.spell : null;
    beginMatch({ mode: 'arena', theme: st.region.id, sub: st.sub, title: `${st.title} — ${st.region.enemy}`, ai: { depth: st.depth, noise: st.noise, time: st.time }, enemySpells: spells });
    if (spells) {
      const list = spells.map((id) => `${SPELL_INFO[id].icon} ${SPELL_INFO[id].name}`).join(', ');
      toast(`✨ ${st.region.tr}: ${st.region.enemy} büyü kullanacak → ${list}`, 'enemy');
    } else toast(`${st.region.name}: ${st.region.tr}. Yetenekler aktif!`);
  }
  function startPuzzle(id) {
    const pz = Puzzles.byId(id);
    State.setSession({ mode: 'puzzle', puzzleId: id, stageIndex: null });
    G.run = Puzzles.createRun(pz);
    beginMatch({ mode: 'puzzle', fen: pz.fen, theme: 'gallery', title: `${pz.tier}: ${pz.title}` });
    G.puzzleSnap = Engine.snapshot();
    updatePuzzleInfo();
  }

  /* ============================== Panel ================================== */
  function setStatus(txt, cls = '') { const s = $('#gameStatus'); s.textContent = txt; s.className = 'status ' + cls; }

  function renderMoves() {
    const m = State.session.match;
    const ol = $('#moveList');
    if (!m) { ol.innerHTML = ''; return; }
    let html = '';
    for (let i = 0; i < m.san.length; i += 2) html += `<li>${esc(m.san[i])}${m.san[i + 1] ? ' &nbsp;' + esc(m.san[i + 1]) : ''}</li>`;
    ol.innerHTML = html;
    ol.scrollTop = ol.scrollHeight;
  }
  function renderCaptured() {
    const line = (c) => G.captured[c].map((p) => GLYPH[c][p.type]).join('');
    $('#captured').innerHTML = `<span title="Senin kayıpların">${line('w') || '—'}</span><span title="Rakibin kayıpları">${line('b') || '—'}</span>`;
  }

  function renderAbilities() {
    if (!isArena()) return;
    const M = G.M;
    const ctx = abilityCtx();
    const bar = $('#abilityBar');
    bar.innerHTML = '';
    for (const id of State.ABILITY_IDS) {
      const c = Abilities.config(id);
      const chk = Abilities.canUse(M, id, ctx);
      const active = M.targeting === id;
      const b = document.createElement('button');
      b.className = 'ab' + (active ? ' active' : '');
      b.disabled = !active && !chk.ok;
      b.title = `${c.name}: ${c.desc}\nHak: ${M.uses[id]}/${c.uses} · Bekleme: ${c.cooldown || 'yok'} · Bedel: ${c.potion} 🧪` + (chk.ok || active ? '' : `\n⛔ ${chk.reason}`);
      b.setAttribute('aria-label', c.name);
      b.innerHTML = `<span class="ic">${c.icon}</span><span class="nm">${c.name}</span><span class="uses">${M.uses[id]}/${c.uses}</span>` + (M.cd[id] > 0 ? `<span class="cd">${M.cd[id]}</span>` : '');
      b.addEventListener('click', () => useAbility(id));
      bar.appendChild(b);
    }
  }
  const abilityCtx = () => ({ mode: G.mode, playerTurn: !G.over && !G.busy && Engine.turn() === playerColor && G.M.pendingDouble !== 2, playerColor });

  function refreshPanel() { renderAbilities(); renderEnemyMagic(); renderCaptured(); renderMoves(); }

  /* ============================ Tur akışı ================================ */
  function setCheckHighlight() {
    AC.Scene.setCheck(Engine.inCheck() ? Engine.kingSquare(Engine.turn()) : null);
  }

  function shatterSeals(reason) {
    if (!G.M || !G.M.seals.length) return;
    G.M.seals = [];
    AC.Scene.setSeals([]);
    toast(reason || 'Mühürler kırıldı: hamlesiz kalma önlendi.', 'ok');
    Audio.play('seal');
  }

  function startPlayerTurn(first = false) {
    if (isArena() && !first) {
      const expired = Abilities.onPlayerTurnStart(G.M);
      AC.Scene.setSeals(G.M.seals);
      AC.Scene.setArrows([]);
      if (expired.length) toast(`Mühür sona erdi: ${expired.join(', ')}`);
    }
    if (isArena() && Engine.legalMoves(playerFilter()).length === 0 && Engine.rawMoveCount() > 0) shatterSeals();
    setCheckHighlight();
    G.busy = false;
    if (Engine.inCheck()) { setStatus('Şah! Kralını koru.', 'warn'); Audio.play('check'); }
    else setStatus(G.mode === 'puzzle' ? `Beyaz oynar ve ${G.run.movesLeft} hamlede mat eder.` : 'Sıra sende.', 'turn-you');
    refreshPanel();
  }

  /** Terfi seçim penceresi: 'q'|'r'|'b'|'n' ya da vazgeçilirse null */
  function askPromotion() {
    const box = $('#promoPick');
    box.classList.remove('hidden');
    Audio.play('select');
    return new Promise((resolve) => {
      const done = (v) => {
        box.classList.add('hidden');
        box.querySelectorAll('[data-promo]').forEach((b) => (b.onclick = null));
        document.removeEventListener('keydown', onKey, true);
        resolve(v);
      };
      const onKey = (e) => {
        const k = { Escape: '', q: 'q', r: 'r', b: 'b', n: 'n', v: 'q', k: 'r', f: 'b', a: 'n' }[e.key];
        if (k === undefined) return;
        e.preventDefault(); e.stopPropagation(); done(k || null);
      };
      document.addEventListener('keydown', onKey, true);
      box.querySelectorAll('[data-promo]').forEach((b) => (b.onclick = () => { Audio.play('click'); done(b.dataset.promo || null); }));
    });
  }

  function deselect() { G.selected = null; G.legal = []; AC.Scene.clearMarkers(); }

  function onSquare(sq) {
    if (G.over || G.busy || Engine.turn() !== playerColor) return;
    Audio.ensure();
    if (G.M && G.M.targeting && G.M.targeting !== 'double') { handleTarget(sq); return; }

    const target = G.legal.find((m) => m.to === sq);
    if (G.selected && target) {
      if (!target.promotion) { doPlayerMove(target); return; }
      // Terfi: oyuncu taşı seçer (vezir, kale, fil, at)
      const options = G.legal.filter((m) => m.to === sq && m.promotion);
      askPromotion().then((t) => {
        const mv = t && options.find((m) => m.promotion === t);
        if (mv && !G.busy && !G.over) doPlayerMove(mv);
      });
      return;
    }

    const p = Engine.pieceAt(sq);
    if (p && p.color === playerColor) {
      const ms = Engine.legalMoves(playerFilter()).filter((m) => m.from === sq);
      G.selected = sq; G.legal = ms;
      AC.Scene.showSelection(sq, ms.map((m) => ({ sq: m.to })), G.M && G.M.pendingDouble ? 0xffd25a : 0x6ae3ff);
      if (!ms.length) toast(G.M && G.M.pendingDouble === 1 ? 'Çift Hamle: ilk hamle taş alamaz ve şah çekemez.' : 'Bu taşın yasal hamlesi yok.');
      Audio.play('select');
    } else deselect();
  }

  function recordCapture(ev) {
    if (!ev || !ev.captured) return;
    const c = ev.captured;
    G.captured[c.color].push({ id: c.id, type: c.type, color: c.color, home: c.home });
    if (G.M && G.M.shields[c.id]) delete G.M.shields[c.id];
  }

  async function doPlayerMove(m) {
    G.busy = true;
    deselect();
    AC.Scene.setArrows([]);
    AC.Scene.setHint(null);
    const M = G.M;
    const doubleFirst = M && M.pendingDouble === 1;
    if (doubleFirst) Abilities.consume(M, 'double');

    const tok = G.token;
    const eShield = M ? Abilities.isShieldedCapture(M, m) : null;
    if (eShield && eShield.color === aiColor) {
      if (!Engine.inCheck()) {
        // Rakibin Kristal Zırhı: saldırın engellenir, turun yanar
        const attacker = Engine.pieceAt(m.from);
        await AC.Scene.animateShieldBlock(attacker.id, m.from, eShield.id);
        if (tok !== G.token || G.over) return;
        delete M.shields[eShield.id];
        if (M.pendingDouble) { M.pendingDouble = 0; M.targeting = null; }
        Engine.passTurn();
        toast(`💠 ${enemyName()}: zırh ${NAMES[eShield.type]} taşını korudu! Turun yandı.`, 'enemy');
        refreshPanel();
        if (checkEnd()) return;
        aiTurn();
        return;
      }
      delete M.shields[eShield.id]; AC.Scene.setShield(eShield.id, false);
      toast('Rakibin zırhı kraliyet baskısına dayanamadı (şah altındaydın).');
    }
    const before = G.mode === 'puzzle' ? { snap: Engine.snapshot(), captured: JSON.parse(JSON.stringify(G.captured)) } : null;
    const ev = Engine.applyMove(m);
    if (!ev) { G.busy = false; return; }
    recordCapture(ev);
    AC.Scene.setLastMove(ev.move.from, ev.move.to);
    AC.Scene.setCheck(null);
    await AC.Scene.animateMove(ev);
    if (tok !== G.token || G.over) return;
    setCheckHighlight();
    refreshPanel();

    if (G.mode === 'puzzle') return puzzleAfterMove(ev, before);

    if (doubleFirst) {
      Engine.passTurn();
      M.pendingDouble = 2;
      G.busy = false;
      setStatus('⚡ Çift Hamle: ikinci hamleni yap (şah çekemez).', 'warn');
      if (Engine.legalMoves(playerFilter()).length === 0 && Engine.rawMoveCount() > 0) shatterSeals();
      refreshPanel();
      return;
    }
    if (M && M.pendingDouble === 2) { M.pendingDouble = 0; M.targeting = null; }

    if (checkEnd()) return;
    aiTurn();
  }

  /** Tahtanın üstünde "Rakip düşünüyor" göstergesi */
  function showThinking(on) {
    const el = $('#thinking'); if (!el) return;
    if (on) {
      const s = State.session;
      const who = G.mode === 'arena' && s.stageIndex != null ? WorldMap.stage(s.stageIndex).region.enemy : 'Rakip';
      el.querySelector('.th-text').textContent = `${who} düşünüyor`;
    }
    el.classList.toggle('show', !!on);
  }

  async function aiTurn() {
    const tok = G.token;
    const alive = () => tok === G.token && !G.over && Engine.turn() === aiColor;
    G.busy = true;
    setStatus('Rakip düşünüyor…');
    refreshPanel();
    await AC.Scene.wait(280);
    if (!alive()) return;
    const M = G.M;
    const E = M && M.enemy;
    if (isArena() && Engine.legalMoves(Abilities.aiFilter(M)).length === 0 && Engine.rawMoveCount() > 0) shatterSeals();
    showThinking(true);
    let spell = null;
    if (E) {
      Abilities.onEnemyTurnStart(E);
      spell = await enemyCast();
      if (!alive()) { showThinking(false); return; }
      refreshPanel();
    }
    if (spell === 'double') {
      // Çift Hamle: ilk hamle taş almaz ve şah çekmez, ikincisi şah çekmez
      if (!(await aiMove(quietRoot(true)))) return;
      Engine.passTurn();
      AC.Scene.setSeals(M.seals);
      if (Engine.legalMoves(Abilities.aiFilter(M)).length === 0 && Engine.rawMoveCount() > 0) shatterSeals();
      setStatus('⚡ Rakip ikinci hamlesini yapıyor…', 'warn');
      showThinking(true);
      await AC.Scene.wait(250);
      if (!alive()) { showThinking(false); return; }
      if (!(await aiMove(quietRoot(false)))) return;
    } else if (!(await aiMove(null))) return;
    if (checkEnd()) return;
    startPlayerTurn();
  }

  /** Çift Hamle kök filtresi: şah çekmeyen (ve istenirse taş almayan) hamleler */
  function quietRoot(noCapture) {
    return (moves, game) => moves.filter((m) => {
      if (noCapture && m.captured) return false;
      game.move(m);
      const chk = Engine.util.api.inCheck(game);
      game.undo();
      return !chk;
    });
  }

  /** AI'nin tek hamlesi (kalkan engeli dahil). Maç değiştiyse false döner. */
  async function aiMove(extraRoot) {
    const tok = G.token;
    const M = G.M;
    const baseRoot = isArena() ? Abilities.aiRootFilter(M) : null;
    const rootFilter = extraRoot ? (ms, g) => { const r = baseRoot ? baseRoot(ms, g) : ms; const f = extraRoot(r, g); return f.length ? f : r; } : baseRoot;
    showThinking(true);
    const best = (await Engine.bestMovesAsync({
      depth: G.ai.depth, noise: G.ai.noise, count: 1, timeLimit: G.ai.time,
      filter: isArena() ? Abilities.aiFilter(M) : null,
      blocked: isArena() ? M.seals.map((x) => x.sq) : null,
      rootFilter,
    }))[0];
    showThinking(false);
    const alive = () => tok === G.token && !G.over && Engine.turn() === aiColor;
    if (!alive()) return false;
    if (!best) { checkEnd(); return false; }
    const mv = best.move;

    const shielded = isArena() ? Abilities.isShieldedCapture(M, mv) : null;
    if (shielded && shielded.color === playerColor && !Engine.inCheck()) {
      // Kristal Zırh: saldırı engellenir, hamle uygulanmaz, sıra oyuncuya geçer
      const attacker = Engine.pieceAt(mv.from);
      await AC.Scene.animateShieldBlock(attacker.id, mv.from, shielded.id);
      if (!alive()) return false;
      delete M.shields[shielded.id];
      Engine.passTurn();
      toast(`💠 Kristal Zırh ${NAMES[shielded.type]} taşını korudu! Rakibin turu yandı.`, 'ok');
    } else {
      if (shielded) { delete M.shields[shielded.id]; AC.Scene.setShield(shielded.id, false); toast('Kalkan kraliyet baskısına dayanamadı (rakip şah altındaydı).'); }
      const ev = Engine.applyMove(mv);
      recordCapture(ev);
      AC.Scene.setLastMove(ev.move.from, ev.move.to);
      AC.Scene.setCheck(null);
      await AC.Scene.animateMove(ev);
      if (tok !== G.token || G.over) return false;
    }
    return true;
  }

  /* ======================= Rakip büyüleri (Sihir Diyarı) ======================= */
  const SPELL_INFO = {
    shield: { icon: '💠', name: 'Kristal Zırh' },
    seal: { icon: '🔒', name: 'Kare Mührü' },
    double: { icon: '⚡', name: 'Çift Hamle' },
    rebirth: { icon: '🔥', name: 'Yeniden Doğuş' },
  };
  const enemyName = () => WorldMap.stage(State.session.stageIndex).region.enemy;
  const VAL = Engine.util.VALUES;

  /** Oyuncunun şu an sırası olsaydı oynayacağı en güçlü hamle (rakibin "sezgisi") */
  async function playerThreat() {
    if (Engine.inCheck()) return null; // sıra çevrilirse geçersiz konum olur
    const parts = Engine.fen().split(' ');
    parts[1] = playerColor; parts[3] = '-';
    const res = await Engine.bestMovesAsync({
      fen: parts.join(' '), depth: 2, count: 1, timeLimit: 450,
      filter: Abilities.aiFilter(G.M), blocked: G.M.seals.map((x) => x.sq),
    });
    return res[0] || null;
  }

  /** Bu AI turunda büyü seçer ve uygular. Dönüş: yapılan büyü ya da null */
  async function enemyCast() {
    const M = G.M, E = M.enemy;
    const ready = (id) => Abilities.enemyReady(E, id);
    if (!['shield', 'seal', 'double', 'rebirth'].some(ready)) return null;
    const tok = G.token;

    let threat = null;
    if (ready('shield') || ready('seal')) {
      threat = await playerThreat();
      if (tok !== G.token || G.over) return null;
    }
    const tm = threat && threat.move;
    const capSq = tm && tm.captured ? (tm.flags.includes('e') ? tm.to[0] + tm.from[1] : tm.to) : null;
    const victim = capSq ? Engine.pieceAt(capSq) : null;
    const bigThreat = victim && victim.color === aiColor && VAL[victim.type] >= 300 && !M.shields[victim.id];
    const checkThreat = tm && /[+#]/.test(tm.san);

    // Öncelik: kalkan > yeniden doğuş > mühür > çift hamle
    if (ready('shield') && bigThreat) {
      Abilities.enemyConsume(E, 'shield');
      M.shields[victim.id] = true;
      AC.Scene.setShield(victim.id, true);
      Audio.play('shield');
      castToast('shield', `${NAMES[victim.type]} (${capSq}) kristal zırhla korundu`);
      await AC.Scene.wait(450);
      return 'shield';
    }
    if (ready('rebirth')) {
      const sealed = new Set(M.seals.map((x) => x.sq));
      const cands = Abilities.rebirthCandidates(M, aiColor).filter((p) => !sealed.has(p.home)).sort((a, b) => VAL[b.type] - VAL[a.type]);
      if (cands.length && (VAL[cands[0].type] >= 300 || Math.random() < 0.4)) {
        for (const p of cands) {
          if (!Engine.placePiece(p, p.home)) continue;
          Abilities.enemyConsume(E, 'rebirth');
          M.captured.b = M.captured.b.filter((x) => x.id !== p.id);
          Audio.play('spawn');
          castToast('rebirth', `${NAMES[p.type]} ${p.home} karesinde yeniden doğdu`);
          await AC.Scene.spawnPiece({ ...p, sq: p.home });
          return 'rebirth';
        }
      }
    }
    if (ready('seal') && tm && (bigThreat || checkThreat || (threat.score > 150))) {
      const sealed = new Set(M.seals.map((x) => x.sq));
      const path = Engine.util.pathSquares(tm).filter((sq) => !Engine.pieceAt(sq) && !sealed.has(sq));
      if (path.length) {
        const sq = path[path.length - 1]; // hedefe en yakın boş kare
        Abilities.enemyConsume(E, 'seal');
        M.seals.push({ sq, turns: Abilities.ENEMY.seal.duration });
        AC.Scene.setSeals(M.seals);
        Audio.play('seal');
        castToast('seal', `${sq} karesi mühürlendi (3 tur)`);
        await AC.Scene.wait(350);
        return 'seal';
      }
    }
    if (ready('double') && E.turn >= Abilities.ENEMY.double.minTurn && !Engine.inCheck() && Math.random() < Abilities.ENEMY.double.chance) {
      const quiet = Engine.legalMoves(Abilities.aiFilter(M));
      if (quietRoot(true)(quiet, Engine.game).length) {
        Abilities.enemyConsume(E, 'double');
        Audio.play('spell');
        castToast('double', 'art arda iki hamle yapacak');
        return 'double';
      }
    }
    return null;
  }

  function castToast(id, txt) {
    const i = SPELL_INFO[id];
    toast(`${i.icon} ${enemyName()} — ${i.name}: ${txt}!`, 'enemy');
    G.M.enemy.log.push(id);
  }

  /** Panelde rakibin büyüleri ve kalan hakları */
  function renderEnemyMagic() {
    const box = $('#enemyMagic');
    if (!box) return;
    const E = G.M && G.M.enemy;
    box.classList.toggle('hidden', !E);
    if (!E) return;
    box.innerHTML = `<h3>✨ Rakip büyüleri</h3><div class="em-row">` + E.spells.map((id) => {
      const i = SPELL_INFO[id];
      const cd = E.cd[id] > 0 ? `<span class="cd">${E.cd[id]}</span>` : '';
      return `<span class="em ${E.uses[id] ? '' : 'spent'}" title="${i.name}: ${E.uses[id]} hak${E.cd[id] ? ` · bekleme ${E.cd[id]}` : ''}"><span class="ic">${i.icon}</span>${i.name}<b>${E.uses[id]}</b>${cd}</span>`;
    }).join('') + '</div>';
  }

  function checkEnd() {
    const r = Engine.result();
    setCheckHighlight();
    if (!r) return false;
    G.over = true; G.busy = false;
    refreshPanel();
    const outcome = r.winner === playerColor ? 'win' : r.winner ? 'loss' : 'draw';
    const tok = G.token;
    const ctx = { mode: G.mode, stageIndex: State.session.stageIndex, difficulty: State.session.difficulty };
    // Maçtan çıkılmış olsa bile sonuç/ödül kaydedilir; sadece pencere gösterilmez
    setTimeout(() => endMatch(outcome, r.type, ctx, tok !== G.token), 650);
    return true;
  }

  function endMatch(outcome, how, ctx, silent = false) {
    const s = ctx;
    let reward = null, extra = '';
    State.update((p) => { if (outcome === 'win') p.stats.wins++; else if (outcome === 'loss') p.stats.losses++; else p.stats.draws++; }, 'stats');
    if (outcome === 'win') {
      if (s.mode === 'arena') {
        const st = WorldMap.stage(s.stageIndex);
        const firstTime = !State.profile.campaign.completed[st.id];
        reward = firstTime ? st.reward : { gold: Math.round(st.reward.gold / 4), potions: 0 };
        State.update((p) => {
          p.campaign.completed[st.id] = true;
          p.campaign.unlocked = Math.max(p.campaign.unlocked, Math.min(WorldMap.LAST, st.index + 1));
          p.gold += reward.gold; p.potions += reward.potions;
        }, 'reward');
        const nx = st.index < WorldMap.LAST ? WorldMap.stage(st.index + 1) : null;
        if (firstTime && nx && st.sub === 2 && nx.camp === st.camp) extra = `<p>Yeni bölge açıldı: <b>${esc(nx.region.name)}</b></p>`;
        if (firstTime && nx && nx.camp !== st.camp) {
          extra = '<p>👑 Donmuş Kale düştü! İlk seferi tamamladın.</p><p class="new-camp">✨ Yeni harita açıldı: <b>Sihir Diyarı</b><br><small>Buradaki rakipler de büyü kullanıyor!</small></p>';
          mapCamp = null; // harita yeni sefere geçsin
        }
        if (firstTime && !nx) extra = '<p>🌟 Başbüyücü Azrakel yenildi! Sihir Diyarı seferini de tamamladın.</p>';
      } else if (s.mode === 'classic') {
        reward = { gold: 10 * s.difficulty, potions: 0 };
        State.addReward(reward.gold, 0);
      }
      if (!silent) Audio.play('win');
    } else if (!silent) Audio.play(outcome === 'loss' ? 'lose' : 'click');
    if (silent) return;

    const icon = outcome === 'win' ? '🏆' : outcome === 'loss' ? '💀' : '🤝';
    const title = outcome === 'win' ? 'Zafer!' : outcome === 'loss' ? 'Yenilgi' : 'Berabere';
    const howTxt = { checkmate: 'Şah mat', stalemate: 'Pat', draw: 'Beraberlik kuralı', resign: 'Teslim' }[how] || '';
    const next = s.mode === 'arena' && outcome === 'win' && s.stageIndex < WorldMap.LAST;
    openModal(`<div class="result">
        <div class="big">${icon}</div><h2>${title}</h2><p class="sub">${howTxt}</p>
        ${reward ? `<div class="reward">+${reward.gold} 🪙 ${reward.potions ? ` · +${reward.potions} 🧪` : ''}</div>` : ''}
        ${extra}
        <div class="row">
          <button class="btn" data-act="again">Tekrar</button>
          ${next ? '<button class="btn primary" data-act="next">Sonraki Aşama</button>' : ''}
          <button class="btn ghost" data-act="back">${s.mode === 'arena' ? 'Haritaya Dön' : 'Menü'}</button>
        </div></div>`, (body) => {
      body.querySelector('[data-act=again]').onclick = () => { closeModal(); restart(); };
      const n = body.querySelector('[data-act=next]');
      if (n) n.onclick = () => { closeModal(); startArena(s.stageIndex + 1); };
      body.querySelector('[data-act=back]').onclick = () => { closeModal(); leave(); };
    });
    if (reward && reward.gold) Audio.play('coin');
  }

  function restart() {
    const s = State.session;
    if (G.mode === 'arena') startArena(s.stageIndex);
    else if (G.mode === 'classic') startClassic(s.difficulty);
    else if (G.mode === 'puzzle') startPuzzle(s.puzzleId);
  }
  function leave() {
    const wasArena = G.mode === 'arena';
    G.over = true;
    G.token++;
    State.setSession({ mode: null, match: null });
    showScreen(wasArena ? 'map' : 'home');
    renderHUD();
  }

  /* ============================ Yetenekler =============================== */
  async function useAbility(id) {
    const M = G.M;
    Audio.ensure();
    if (M.targeting === id) { cancelTargeting(); return; }
    const chk = Abilities.canUse(M, id, abilityCtx());
    if (!chk.ok) { toast(chk.reason, 'err'); Audio.play('error'); return; }
    cancelTargeting(true);
    deselect();
    const c = Abilities.config(id);
    switch (id) {
      case 'double':
        M.pendingDouble = 1; M.targeting = 'double';
        setStatus('⚡ Çift Hamle hazır: ilk hamleni yap (taş alamaz, şah çekemez). İptal için tekrar bas.', 'warn');
        break;
      case 'seal':
        M.targeting = 'seal';
        setStatus('🔒 Mühürlemek için boş bir kare seç.', 'warn');
        break;
      case 'shield': {
        M.targeting = 'shield';
        const targets = Engine.pieces().filter((p) => p.color === playerColor && p.type !== 'k' && !M.shields[p.id]).map((p) => ({ sq: p.sq, color: 0x7fe3ff }));
        AC.Scene.showSelection(null, targets, 0x7fe3ff);
        setStatus('💠 Kalkan verilecek dost taşı seç (Şah hariç).', 'warn');
        break;
      }
      case 'rebirth':
        M.targeting = 'rebirth';
        renderPicker();
        setStatus('🔥 Geri getirilecek taşı seç.', 'warn');
        break;
      case 'prophecy': {
        Abilities.consume(M, 'prophecy');
        const parts = Engine.fen().split(' '); parts[1] = aiColor; parts[3] = '-';
        const tok = G.token;
        G.busy = true;
        setStatus('👁 Kehanet görülüyor…', 'warn');
        const top = await Engine.bestMovesAsync({ fen: parts.join(' '), depth: Math.max(3, G.ai.depth), count: 2, timeLimit: 900, filter: Abilities.aiFilter(M), blocked: M.seals.map((x) => x.sq) });
        if (tok !== G.token) return;
        G.busy = false;
        M.prophecy = top.map((t) => ({ from: t.move.from, to: t.move.to }));
        AC.Scene.setArrows(M.prophecy);
        Audio.play('ability');
        setStatus(`👁 Kehanet: ${top.map((t) => t.move.san).join(' / ') || 'tehdit yok'}`, 'turn-you');
        break;
      }
    }
    void c;
    renderAbilities();
  }

  function cancelTargeting(silent) {
    const M = G.M; if (!M) return;
    if (M.targeting === 'double' && M.pendingDouble === 1) M.pendingDouble = 0;
    M.targeting = null;
    $('#picker').classList.add('hidden');
    AC.Scene.clearMarkers();
    if (!silent) { setStatus('Sıra sende.', 'turn-you'); renderAbilities(); }
  }

  function handleTarget(sq) {
    const M = G.M;
    const p = Engine.pieceAt(sq);
    if (M.targeting === 'seal') {
      if (p) { toast('Sadece boş kare mühürlenebilir.', 'err'); Audio.play('error'); return; }
      if (M.seals.some((s) => s.sq === sq)) { toast('Bu kare zaten mühürlü.', 'err'); return; }
      Abilities.consume(M, 'seal');
      M.seals.push({ sq, turns: Abilities.config('seal').duration });
      AC.Scene.setSeals(M.seals);
      Audio.play('seal');
      toast(`🔒 ${sq} karesi ${Abilities.config('seal').duration} tur mühürlendi.`);
      if (Engine.legalMoves(playerFilter()).length === 0 && Engine.rawMoveCount() > 0) shatterSeals();
    } else if (M.targeting === 'shield') {
      if (!p || p.color !== playerColor || p.type === 'k') { toast('Şah hariç bir dost taş seç.', 'err'); Audio.play('error'); return; }
      if (M.shields[p.id]) { toast('Bu taş zaten kalkanlı.', 'err'); return; }
      Abilities.consume(M, 'shield');
      M.shields[p.id] = true;
      AC.Scene.setShield(p.id, true);
      Audio.play('shield');
      toast(`💠 ${NAMES[p.type]} kristal zırhla korunuyor.`);
    } else return;
    M.targeting = null;
    AC.Scene.clearMarkers();
    setStatus('Sıra sende — yetenek kullanıldı, şimdi hamleni yap.', 'turn-you');
    renderAbilities();
  }

  function renderPicker() {
    const M = G.M;
    const el = $('#picker');
    const sealed = new Set(M.seals.map((s) => s.sq));
    const list = Abilities.rebirthCandidates(M, playerColor);
    el.innerHTML = '<div style="width:100%">Geri getir (başlangıç karesine):</div>';
    list.forEach((p) => {
      const b = document.createElement('button');
      b.className = 'pk';
      b.textContent = `${GLYPH.w[p.type]} ${NAMES[p.type]} → ${p.home}`;
      b.disabled = sealed.has(p.home);
      if (b.disabled) b.title = 'Başlangıç karesi mühürlü';
      b.onclick = () => doRebirth(p);
      el.appendChild(b);
    });
    const c = document.createElement('button');
    c.className = 'pk'; c.textContent = 'İptal';
    c.onclick = () => cancelTargeting();
    el.appendChild(c);
    el.classList.remove('hidden');
  }

  async function doRebirth(p) {
    const M = G.M;
    if (!Engine.placePiece(p, p.home)) { toast('Bu taş rakibe şah çekeceği için geri getirilemez.', 'err'); Audio.play('error'); return; }
    Abilities.consume(M, 'rebirth');
    M.captured.w = M.captured.w.filter((x) => x.id !== p.id);
    M.targeting = null;
    $('#picker').classList.add('hidden');
    G.busy = true;
    Audio.play('spawn');
    const tok = G.token;
    await AC.Scene.spawnPiece({ ...p, sq: p.home });
    if (tok !== G.token) return;
    G.busy = false;
    toast(`🔥 ${NAMES[p.type]} ${p.home} karesinde yeniden doğdu!`, 'ok');
    setStatus('Sıra sende — şimdi hamleni yap.', 'turn-you');
    refreshPanel();
  }

  /* ============================== Bulmaca ================================ */
  function updatePuzzleInfo() {
    const pz = G.run.puzzle;
    const done = !!State.profile.puzzles.solved[pz.id];
    $('#puzzleInfo').innerHTML = `Hedef: <b>${pz.mate} hamlede mat</b> · Ödül: ${pz.reward.gold} 🪙 + ${pz.reward.potions} 🧪 ${done ? '(çözüldü ✓)' : ''}`;
  }

  async function puzzleAfterMove(ev, before) {
    const uci = ev.move.from + ev.move.to + (ev.move.promotion || '');
    const tok = G.token;
    const res = Puzzles.judge(G.run, uci);
    if (res.status === 'wrong') {
      G.run.mistakes++;
      Audio.play('error');
      toast('Bu çözüm değil. Tekrar dene!', 'err');
      await AC.Scene.wait(500);
      if (tok !== G.token) return;
      Engine.restore(before.snap);
      G.captured = before.captured;
      AC.Scene.setupPieces(Engine.pieces());
      AC.Scene.setLastMove(null);
      startPlayerTurn();
      return;
    }
    if (res.status === 'solved') { puzzleSolved(); return; }
    await AC.Scene.wait(300);
    if (tok !== G.token) return;
    const rev = Engine.applyMove(res.reply);
    recordCapture(rev);
    AC.Scene.setLastMove(rev.move.from, rev.move.to);
    await AC.Scene.animateMove(rev);
    if (tok !== G.token) return;
    startPlayerTurn();
  }

  function puzzleSolved() {
    G.over = true;
    const pz = G.run.puzzle;
    const first = !State.profile.puzzles.solved[pz.id];
    if (first) State.update((p) => { p.puzzles.solved[pz.id] = true; p.gold += pz.reward.gold; p.potions += pz.reward.potions; }, 'reward');
    Audio.play('win');
    setCheckHighlight();
    refreshPanel();
    const idx = Puzzles.LIST.indexOf(pz);
    const next = Puzzles.LIST[idx + 1];
    setTimeout(() => openModal(`<div class="result"><div class="big">🧩</div><h2>Çözüldü!</h2>
      <p class="sub">${esc(pz.title)} · ${G.run.mistakes ? G.run.mistakes + ' hata' : 'hatasız'}</p>
      ${first ? `<div class="reward">+${pz.reward.gold} 🪙 · +${pz.reward.potions} 🧪</div>` : '<p class="sub">Ödül daha önce alındı.</p>'}
      <div class="row">${next ? '<button class="btn primary" data-act="next">Sonraki Bulmaca</button>' : ''}
      <button class="btn" data-act="list">Bulmaca Listesi</button><button class="btn ghost" data-act="menu">Menü</button></div></div>`, (b) => {
      const n = b.querySelector('[data-act=next]');
      if (n) n.onclick = () => { closeModal(); startPuzzle(next.id); };
      b.querySelector('[data-act=list]').onclick = () => { closeModal(); openPuzzles(); };
      b.querySelector('[data-act=menu]').onclick = () => { closeModal(); leave(); };
    }), 600);
    if (first) Audio.play('coin');
  }

  /* ============================== Modallar =============================== */
  function openPuzzles() {
    let html = '<h2>🧩 Gallery / Puzzles</h2><p class="sub">3 seviye, 30 bulmaca. Sırayla açılır; her seviye bir öncekinden zordur. İlk çözümde ödül kazanılır.</p>';
    let tier = '';
    Puzzles.LIST.forEach((pz, i) => {
      if (pz.tier !== tier) {
        tier = pz.tier;
        const lv = Puzzles.LEVELS[pz.level] || {};
        const done = Puzzles.LIST.filter((x) => x.level === pz.level && State.profile.puzzles.solved[x.id]).length;
        const total = Puzzles.LIST.filter((x) => x.level === pz.level).length;
        html += `<div class="tier lv${pz.level}"><b>${esc(tier)}</b> · ${esc(lv.name || '')}<span>${done}/${total}</span><small>${esc(lv.desc || '')}</small></div>`;
      }
      const solved = !!State.profile.puzzles.solved[pz.id];
      const open = Puzzles.isUnlocked(i);
      html += `<div class="item ${solved ? 'solved' : ''} ${open ? '' : 'locked'}">
        <div style="font-size:24px">${solved ? '✅' : open ? '♟' : '🔒'}</div>
        <div class="grow"><h4>${esc(pz.title)}</h4><p>${pz.mate} hamlede mat · ${pz.reward.gold} 🪙 + ${pz.reward.potions} 🧪</p></div>
        <button class="btn sm ${open ? 'primary' : ''}" data-pz="${pz.id}" ${open ? '' : 'disabled'}>${solved ? 'Tekrar' : 'Çöz'}</button></div>`;
    });
    openModal(html, (b) => b.querySelectorAll('[data-pz]').forEach((x) => (x.onclick = () => { closeModal(); startPuzzle(x.dataset.pz); })));
  }

  const HERO_TAG = { classic: 'Fildişi ve altın', ember: 'Volkan ve kor', frost: 'Buz ve kristal', arcane: 'Gölge ve büyü' };
  /** Lejyon asker illüstrasyonu olan kahramanlar (assets/heroes/soldier-{id}.webp) */
  const SOLDIER_ART = ['classic', 'ember', 'frost', 'arcane'];
  function openHeroes() {
    const H = AC.Scene.HEROES;
    const p = State.profile;
    const hex = (n) => '#' + n.toString(16).padStart(6, '0');
    let html = '<h2>🛡 Kahramanlar</h2><p class="sub">Ordunun görünümünü seç. "Tahtada" ile lejyonun taşlarını görüp sürükleyerek çevirebilirsin. Temalar yalnızca görseldir; oyun dengesini etkilemez.</p><div class="hero-grid">';
    for (const id of State.HERO_IDS) {
      const h = H[id];
      const owned = p.heroes.owned.includes(id);
      const active = p.heroes.active === id;
      const state = active ? '✓ Aktif' : owned ? 'Sahipsin' : `${h.price} 🪙`;
      html += `<div class="hero-card ${active ? 'active' : ''} ${owned ? '' : 'locked'} ${SOLDIER_ART.includes(id) ? '' : 'no-soldier show-board'}" data-card="${id}">
        <div class="hc-bg" style="background-image:url('assets/heroes/${id}.webp')"></div>
        <canvas class="hc-3d" aria-label="${esc(h.name)} 3D önizleme"></canvas>
        ${SOLDIER_ART.includes(id) ? `<img class="hc-soldier" src="assets/heroes/soldier-${id}.webp" alt="${esc(h.name)} askeri" draggable="false" />` : ''}
        <div class="hc-top"><h4>${esc(h.name)}</h4><p>${HERO_TAG[id] || ''}</p>
          <div class="swatches"><i style="background:${hex(h.w.main)}"></i><i style="background:${hex(h.w.acc)}"></i><i style="background:${hex(h.b.main)}"></i><i style="background:${hex(h.b.acc)}"></i></div></div>
        <button class="hc-view" type="button" data-view title="Asker ile tahtadaki taşlar arasında geç">♟ Tahtada</button>
        <div class="hc-rot" aria-hidden="true">⟲ Çevir</div>
        <div class="hc-foot"><span class="hc-state">${state}</span>
          <button class="btn sm ${active ? '' : 'primary'}" data-hero="${id}" ${active ? 'disabled' : ''}>${active ? 'Seçili' : owned ? 'Seç' : 'Satın Al'}</button></div>
      </div>`;
    }
    html += '</div>';
    openModal(html, (b) => {
      b.querySelectorAll('[data-hero]').forEach((x) => (x.onclick = () => {
        const id = x.dataset.hero;
        const owned = State.profile.heroes.owned.includes(id);
        if (!owned) {
          if (!State.spendGold(H[id].price)) { toast('Yeterli altın yok.', 'err'); Audio.play('error'); return; }
          State.update((pp) => pp.heroes.owned.push(id), 'heroes');
          Audio.play('coin');
        } else Audio.play('click');
        State.update((pp) => { pp.heroes.active = id; }, 'heroes');
        applyHeroes();
        openHeroes();
      }));
      b.querySelectorAll('.hero-card').forEach((c) => {
        const btn = c.querySelector('[data-view]');
        const setView = (board) => { c.classList.toggle('show-board', board); btn.textContent = board ? '⚔ Asker' : '♟ Tahtada'; };
        btn.onclick = () => { Audio.play('click'); setView(!c.classList.contains('show-board')); };
        const img = c.querySelector('.hc-soldier');
        if (img) img.onerror = () => { img.remove(); c.classList.add('no-soldier'); setView(true); };
      });
      if (AC.Showcase) {
        const ok = AC.Showcase.mount([...b.querySelectorAll('.hero-card')].map((c) => ({ canvas: c.querySelector('.hc-3d'), hero: c.dataset.card })));
        if (!ok) b.querySelectorAll('.hc-rot').forEach((r) => r.remove());
      }
    }, { wide: true });
  }

  function applyHeroes() {
    AC.Scene.setHeroes(State.profile.heroes.active);
    if (State.session.screen === 'game' && Engine.game) {
      AC.Scene.setupPieces(Engine.pieces());
      if (G.M) for (const id in G.M.shields) AC.Scene.setShield(id, true);
    }
  }

  function openUpgrades() {
    const p = State.profile;
    let html = '<h2>🔮 Yükseltmeler</h2><p class="sub">Kartı sürükleyerek çevir, arkasında ayrıntıları gör. Yükseltmeler yalnızca bekleme/süreyi iyileştirir; maç başı kullanım hakları sabittir.</p><div class="up-grid">';
    for (const id of State.ABILITY_IDS) {
      const d = Abilities.DEFS[id], u = Abilities.UPGRADES[id];
      const lvl = p.upgrades[id];
      const dots = u ? [0, 1].map((i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('') : '';
      let btn, info;
      if (!u) { info = 'Sabit: maçta 1 hak, bekleme yok (denge).'; btn = '<button class="btn sm" disabled>Sabit</button>'; }
      else if (lvl >= State.MAX_UPGRADE) { info = u.label(lvl) + ' · MAKS'; btn = '<button class="btn sm" disabled>Maks</button>'; }
      else { info = `Şimdi: ${u.label(lvl)}<br>Sonra: ${u.label(lvl + 1)}`; btn = `<button class="btn sm primary" data-up="${id}">Yükselt · ${u.cost[lvl]} 🪙</button>`; }
      html += `<div class="up-item">
        <div class="up-card" data-flip tabindex="0" role="button" aria-label="${esc(d.name)} kartını çevir">
          <div class="up-inner">
            <div class="up-face up-front" style="background-image:url('assets/upgrades/${id}.webp')">
              <div class="up-name"><span>${d.icon}</span>${esc(d.name)}</div>
              ${u ? `<div class="up-lvl">Seviye ${lvl}/${State.MAX_UPGRADE} <span class="lvl">${dots}</span></div>` : '<div class="up-lvl">Sabit yetenek</div>'}
            </div>
            <div class="up-face up-back" style="--art:url('assets/upgrades/${id}.webp')">
              <h4>${d.icon} ${esc(d.name)}</h4><p>${esc(d.desc)}</p><p class="up-info">${info}</p>
              <p class="up-meta">Maç başı ${d.uses} hak · ${d.potion} 🧪</p>
            </div>
          </div>
        </div>
        ${btn}
      </div>`;
    }
    html += '</div>';
    openModal(html, (b) => {
      b.querySelectorAll('[data-up]').forEach((x) => (x.onclick = () => {
        const id = x.dataset.up;
        const lvl = State.profile.upgrades[id];
        const cost = Abilities.UPGRADES[id].cost[lvl];
        if (!State.spendGold(cost)) { toast('Yeterli altın yok.', 'err'); Audio.play('error'); return; }
        State.update((pp) => { pp.upgrades[id] = Math.min(State.MAX_UPGRADE, lvl + 1); }, 'upgrade');
        Audio.play('ability');
        toast(`${Abilities.DEFS[id].name} yükseltildi!`, 'ok');
        openUpgrades();
        if (isArena()) renderAbilities();
      }));
      b.querySelectorAll('[data-flip]').forEach(flipCard);
    }, { wide: true });
  }

  /* Yükseltme kartı: sürükleyince 3D döner, bırakınca en yakın yüze oturur; dokununca çevrilir */
  function flipCard(card) {
    const inner = card.querySelector('.up-inner');
    let rot = 0, drag = false, x0 = 0, r0 = 0, moved = 0;
    const set = (r, anim) => { rot = r; inner.style.transition = anim ? 'transform .6s cubic-bezier(.2,.8,.2,1)' : 'none'; inner.style.transform = `rotateY(${r}deg)`; };
    const snap = () => set(Math.round(rot / 180) * 180, true);
    card.addEventListener('pointerdown', (e) => { drag = true; moved = 0; x0 = e.clientX; r0 = rot; card.setPointerCapture && card.setPointerCapture(e.pointerId); });
    card.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - x0; moved = Math.max(moved, Math.abs(dx)); if (moved > 4) set(r0 + dx * 0.9, false); });
    const end = () => { if (!drag) return; drag = false; if (moved <= 4) set(rot + 180, true); else snap(); Audio.play('click'); };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', () => { drag = false; snap(); });
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(rot + 180, true); } });
  }

  /* ============================ Yedekleme ================================ */
  function backup() {
    const blob = new Blob([State.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `shahrune-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Yedek indirildi.', 'ok');
  }
  function restore(file) {
    if (!file) return;
    if (file.size > 512 * 1024) { toast('Dosya çok büyük.', 'err'); return; }
    const r = new FileReader();
    r.onerror = () => toast('Dosya okunamadı.', 'err');
    r.onload = () => {
      const res = State.importJSON(String(r.result));
      if (!res.ok) { toast('Yükleme başarısız: ' + res.error, 'err'); Audio.play('error'); return; }
      applyHeroes();
      if (State.session.screen === 'map') renderMap();
      toast(res.warnings.length ? `Yüklendi (${res.warnings.length} alan onarıldı).` : 'Yedek başarıyla yüklendi.', 'ok');
      if (res.warnings.length) console.warn('Yedek uyarıları:', res.warnings);
      Audio.play('coin');
    };
    r.readAsText(file);
  }

  /* ============================== Başlat ================================= */
  function bind() {
    let diff = 2;
    $$('.seg-btn').forEach((b) => (b.onclick = () => { diff = +b.dataset.diff; $$('.seg-btn').forEach((x) => x.classList.toggle('active', x === b)); Audio.play('click'); }));
    $('#btnClassic').onclick = () => { Audio.play('click'); startClassic(diff); };
    $('#btnPuzzles').onclick = () => { Audio.play('click'); openPuzzles(); };
    $('#btnPlay').onclick = () => { Audio.ensure(); Audio.play('ability'); showScreen('home'); renderHUD(); };
    $('#arenaBanner').onclick = () => { Audio.play('click'); startArena(State.profile.campaign.unlocked); };
    $('#btnMap').onclick = () => { Audio.play('click'); showScreen('map'); renderHUD(); };
    $('#btnHeroes').onclick = () => { Audio.play('click'); openHeroes(); };
    $('#btnUpgrade').onclick = () => { Audio.play('click'); openUpgrades(); };
    $$('[data-go]').forEach((b) => (b.onclick = () => { showScreen(b.dataset.go); renderHUD(); }));
    $('#btnHome').onclick = () => {
      if (State.session.screen === 'game' && !G.over && !confirm('Maçtan çıkılsın mı? (Kayıp sayılmaz)')) return;
      G.over = true; G.token++; showScreen('home'); renderHUD();
    };
    $('#btnHelp').onclick = () => { const n = tourNames(); if (!n.length || !AC.Tour.start(n, true)) toast('Rehber ana menü, harita ve maç ekranlarında açılır.'); };
    $('#btnSound').onclick = () => { State.update((p) => { p.settings.sound = !p.settings.sound; }, 'settings'); Audio.play('click'); };
    $('#btnBackup').onclick = backup;
    $('#btnRestore').onclick = () => $('#fileInput').click();
    $('#fileInput').onchange = (e) => { restore(e.target.files[0]); e.target.value = ''; };
    $('#modalClose').onclick = closeModal;
    $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
    $('#btnCam').onclick = () => AC.Scene.resetCamera();
    $('#btnHint').onclick = () => {
      if (G.mode !== 'puzzle' || G.busy || G.over) return;
      const sq = Puzzles.hint(G.run);
      G.run.hintUsed = true;
      AC.Scene.setHint(sq);
      toast(sq ? `İpucu: ${sq} karesindeki taşa bak.` : 'İpucu bulunamadı.');
    };
    $('#btnRetry').onclick = () => { if (G.mode === 'puzzle' && !G.busy) startPuzzle(State.session.puzzleId); };
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if (!$('#modal').classList.contains('hidden')) closeModal(); else if (G.M && G.M.targeting) cancelTargeting(); else deselect(); }
    });
    State.subscribe((reason) => {
      if (reason === 'match') { if (State.session.screen === 'game') renderMoves(); return; }
      renderHUD();
    });
  }

  function boot() {
    State.load();
    bind();
    renderHUD();
    if (!window.Chess || !window.THREE) {
      toast('Kütüphaneler yüklenemedi (internet bağlantısını kontrol edin).', 'err');
      $$('#btnClassic, #arenaBanner').forEach((b) => (b.disabled = true));
      showScreen('splash');
      return;
    }
    try { AC.Scene.init($('#stage3d'), onSquare); }
    catch (e) { console.error(e); $('#glError').classList.remove('hidden'); }
    try { AC.City.init($('#cityCard'), onCityPick); }
    catch (e) { console.error('Şehir başlatılamadı', e); }
    if (AC.CityArt) AC.CityArt.init($('#cityCard'), onCityPick, (k, l) => { artFailed[`${k}:${l}`] = true; renderHub(); });
    showScreen('splash');
  }

  AC.App = { G, startClassic, startArena, startPuzzle, toast, onSquare, useAbility, showScreen, renderMap };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
