/* =========================================================================
 * city3D.js — Ana menüdeki etkileşimli 3D şehir (yüzen ada)
 *
 * - Her bölgenin kendi şehri vardır; bölge değişince şehir dönüşür.
 * - Bölgede tamamlanan aşamalara göre 3 kademede büyür.
 * - Binalara dokunulunca ilgili bölüm açılır (Kahramanlar, Yükseltme,
 *   Bulmaca, Harita). Sürükleyerek döndürülebilir.
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});
  let T;

  const CITIES = {
    forest:     { city: 'Ay Işığı Korusu',   sky: ['#0c0b20', '#2a2058', '#5a3a8a'], fog: 0x1a1640, ground: 0x1c2e22, rock: 0x2a2440, road: 0x6a6488, wall: 0xd8d0e8, roof: 0x5a4fc0, accent: 0xb07aff, lamp: 0xd8ff7a, tree: 0x2e2a5e, particles: 0xd8ff7a, sunC: 0xd6c8ff, hemi: 0.4 },
    frontier:   { city: 'Sınır Kalesi Kasabası', sky: ['#2a1608', '#a05a2a', '#ffcf8a'], fog: 0x9a6a3a, ground: 0x7a6a3a, rock: 0x5a4426, road: 0xc8b088, wall: 0xe3cf9f, roof: 0x9a3b2a, accent: 0xffb050, lamp: 0xffd080, tree: 0x3a5a2a, particles: 0xfff0cf, sunC: 0xffe0b0, hemi: 0.45 },
    molten:     { city: 'Demirocak Şehri',   sky: ['#050101', '#2a0805', '#7a200a'], fog: 0x1a0604, ground: 0x1a0d0a, rock: 0x1e0e0a, road: 0x2a1c18, wall: 0x3a302c, roof: 0x2a1410, accent: 0xff5a1a, lamp: 0xff8a2a, tree: 0x2a1a14, particles: 0xff7a2a, sunC: 0xffa070, hemi: 0.2 },
    everwinter: { city: 'Kırağı Köyü',       sky: ['#5a7a9a', '#a8c4dc', '#e8f2fa'], fog: 0xc8dcec, ground: 0xe6eef5, rock: 0x8aa4bc, road: 0xb8c8d8, wall: 0xf4f0ea, roof: 0x3a5a7a, accent: 0x7fd8ff, lamp: 0xffe0a0, tree: 0x2e5a50, particles: 0xffffff, sunC: 0xeaf6ff, hemi: 0.5 },
    stronghold: { city: 'Buz Tacı Kalesi',   sky: ['#040818', '#101a44', '#2a3a7a'], fog: 0x0c1430, ground: 0x2a3a6a, rock: 0x18224a, road: 0x4a5a8a, wall: 0x9fc8ff, roof: 0xcfe2ff, accent: 0xc9b8ff, lamp: 0x9fdcff, tree: 0x1a2a4a, particles: 0xcfe6ff, sunC: 0xc9dcff, hemi: 0.35 },
    // ---- Sihir Diyarı ----
    crystal:    { city: 'Işıltaş Mağarakenti', sky: ['#020a10', '#0a2a3a', '#1a5a6a'], fog: 0x0a2232, ground: 0x1a3a48, rock: 0x14283a, road: 0x4a7a8a, wall: 0xb8e6ef, roof: 0x3a7a9a, accent: 0x5fe3ff, lamp: 0x9ff6ff, tree: 0x9a7bff, particles: 0x7ff0ff, sunC: 0xc8f6ff, hemi: 0.35 },
    isles:      { city: 'Bulutbaşı Limanı',   sky: ['#5ab0d8', '#9ad6e8', '#f4fbff'], fog: 0xc6e8f2, ground: 0x5aa86a, rock: 0x6d5a72, road: 0xd8d0b8, wall: 0xf4efe2, roof: 0x2a8a7a, accent: 0x7af0c4, lamp: 0xfff0b0, tree: 0x2e6a4a, particles: 0xffffff, sunC: 0xfff6dc, hemi: 0.55 },
    academy:    { city: 'Yıldızkubbe Akademisi', sky: ['#0a0618', '#2a1a48', '#7a5a8a'], fog: 0x241a3c, ground: 0x3a2e4a, rock: 0x2a1f3a, road: 0xc8b890, wall: 0xe8dcc0, roof: 0x4a2a7a, accent: 0xffd36a, lamp: 0xffe6a0, tree: 0x3a5a4a, particles: 0xffd36a, sunC: 0xffe6b8, hemi: 0.4 },
    shadow:     { city: 'Alacakaranlık Sığınağı', sky: ['#020104', '#120822', '#3a1a5a'], fog: 0x120a20, ground: 0x1a1226, rock: 0x0e0818, road: 0x3a2a4a, wall: 0x4a3a5a, roof: 0x1c1028, accent: 0xb07aff, lamp: 0xd9b8ff, tree: 0x1c1028, particles: 0xb07aff, sunC: 0xc9a8ff, hemi: 0.25 },
    archmage:   { city: 'Azrakel Kulesi',     sky: ['#08020c', '#2a0a30', '#7a2a6a'], fog: 0x260a30, ground: 0x3a1a48, rock: 0x200a28, road: 0x6a3a7a, wall: 0xe6c8e8, roof: 0x7a2a8a, accent: 0xff6ad5, lamp: 0xffb3ee, tree: 0x4a1a5a, particles: 0xff8ae0, sunC: 0xffd0f4, hemi: 0.35 },
  };
  const MAGIC_KEYS = ['crystal', 'isles', 'academy', 'shadow', 'archmage'];

  let R, scene, camera, el, canvas, raf = 0, running = false, onPick = null;
  let isle, pickables = [], twinkles = [], spinners = [], flames = [], ptsObj = null;
  let az = 0.6, autoRot = true, drag = null, hoverObj = null, tipEl = null;
  const clockT = { t0: performance.now() };

  /* ---------------------------- yardımcılar ---------------------------- */
  const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.6, metalness: o.m ?? 0.1, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 1, transparent: !!o.t, opacity: o.op ?? 1, flatShading: !!o.f, side: o.ds ? T.DoubleSide : T.FrontSide });
  function M(geo, mat, x = 0, y = 0, z = 0, p) { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (p) p.add(o); return o; }
  function rng(seed) { let s = seed; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
  function skyTex(stops) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256);
    stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
    x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    const t = new T.CanvasTexture(c); if ('encoding' in t) t.encoding = T.sRGBEncoding; return t;
  }
  let DOT;
  function dotTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  }
  function flame(parent, x, y, z, s = 1) {
    const g = new T.Group(); g.position.set(x, y, z);
    [0xff4a10, 0xff9a20, 0xffe070].forEach((col, i) => {
      const f = new T.Mesh(new T.ConeGeometry(0.18 * s * (1 - i * 0.25), 0.7 * s * (1 - i * 0.2), 10), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }));
      f.position.y = 0.3 * s; g.add(f); flames.push({ f, ph: Math.random() * 9 });
    });
    const gl = new T.Sprite(new T.SpriteMaterial({ map: DOT, color: 0xff7a2a, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false }));
    gl.scale.setScalar(2.2 * s); gl.position.y = 0.4 * s; g.add(gl);
    parent.add(g);
  }
  /** Tıklanabilir bina kaydı: grubun tüm meshleri aynı hedefi gösterir */
  function pickable(group, label, action) {
    group.userData.pick = { label, action };
    group.traverse((o) => { if (o.isMesh) o.userData.pickRoot = group; });
    pickables.push(group);
  }

  /* ----------------------------- yapı türleri --------------------------- */
  function house(C, key, x, z, s, rot) {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
    const wall = std(C.wall, { r: 0.8, f: true }), roof = std(C.roof, { r: 0.6, f: true }), lamp = std(C.lamp, { e: C.lamp, ei: 2.2 });
    if (key === 'forest') { M(new T.CylinderGeometry(0.5 * s, 0.55 * s, 0.9 * s, 10), wall, 0, 0.45 * s, 0, g); M(new T.ConeGeometry(0.75 * s, 0.9 * s, 10), roof, 0, 1.3 * s, 0, g); }
    else if (key === 'molten') { M(new T.BoxGeometry(1.1 * s, 0.9 * s, 0.9 * s), wall, 0, 0.45 * s, 0, g); M(new T.BoxGeometry(1.2 * s, 0.15 * s, 1 * s), roof, 0, 0.95 * s, 0, g); M(new T.CylinderGeometry(0.12 * s, 0.14 * s, 0.7 * s, 8), roof, 0.35 * s, 1.3 * s, 0, g); M(new T.SphereGeometry(0.12 * s, 8, 6), std(0xff6a20, { e: 0xff4a10, ei: 2 }), 0.35 * s, 1.68 * s, 0, g); }
    else if (key === 'crystal') { M(new T.CylinderGeometry(0.5 * s, 0.6 * s, 0.7 * s, 6), wall, 0, 0.35 * s, 0, g); M(new T.ConeGeometry(0.35 * s, 1.3 * s, 6), std(C.accent, { e: C.accent, ei: 0.6, t: true, op: 0.85, f: true }), 0, 1.35 * s, 0, g); }
    else if (key === 'isles') { M(new T.CylinderGeometry(0.5 * s, 0.5 * s, 0.8 * s, 12), wall, 0, 0.4 * s, 0, g); M(new T.SphereGeometry(0.55 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), roof, 0, 0.8 * s, 0, g); }
    else if (key === 'academy') { M(new T.BoxGeometry(0.9 * s, 1.1 * s, 0.8 * s), wall, 0, 0.55 * s, 0, g); M(new T.ConeGeometry(0.35 * s, 1 * s, 8), roof, 0.25 * s, 1.6 * s, 0, g); M(new T.CylinderGeometry(0.2 * s, 0.2 * s, 0.6 * s, 8), wall, 0.25 * s, 1.1 * s, 0, g); }
    else if (key === 'shadow') { M(new T.CylinderGeometry(0.35 * s, 0.6 * s, 1.1 * s, 5), wall, 0, 0.55 * s, 0, g); M(new T.ConeGeometry(0.45 * s, 1.2 * s, 5), roof, 0, 1.7 * s, 0, g); }
    else if (key === 'archmage') { M(new T.CylinderGeometry(0.4 * s, 0.5 * s, 1.3 * s, 8), wall, 0, 0.65 * s, 0, g); M(new T.ConeGeometry(0.55 * s, 1.1 * s, 8), roof, 0, 1.85 * s, 0, g); M(new T.TorusGeometry(0.5 * s, 0.03 * s, 6, 20), std(C.accent, { e: C.accent, ei: 1.2 }), 0, 1.3 * s, 0, g).rotation.x = Math.PI / 2; }
    else if (key === 'stronghold') { M(new T.CylinderGeometry(0.45 * s, 0.55 * s, 1.2 * s, 6), std(C.wall, { t: true, op: 0.85, f: true, e: 0x2a4a9a, ei: 0.4 }), 0, 0.6 * s, 0, g); M(new T.ConeGeometry(0.6 * s, 0.9 * s, 6), roof, 0, 1.65 * s, 0, g); }
    else {
      M(new T.BoxGeometry(1 * s, 0.8 * s, 0.9 * s), wall, 0, 0.4 * s, 0, g);
      const rf = M(new T.ConeGeometry(0.82 * s, 0.6 * s, 4), roof, 0, 1.1 * s, 0, g); rf.rotation.y = Math.PI / 4;
      if (key === 'everwinter') { const sn = M(new T.ConeGeometry(0.84 * s, 0.25 * s, 4), std(0xffffff, { f: true }), 0, 1.33 * s, 0, g); sn.rotation.y = Math.PI / 4; }
    }
    M(new T.BoxGeometry(0.18 * s, 0.22 * s, 0.02), lamp, 0, 0.45 * s, 0.47 * s, g);
    return g;
  }

  function centerpiece(C, key, level, r) {
    const g = new T.Group();
    const wall = std(C.wall, { r: 0.8, f: true }), roof = std(C.roof, { r: 0.6, f: true }), acc = std(C.accent, { e: C.accent, ei: 1.4, r: 0.3 }), lamp = std(C.lamp, { e: C.lamp, ei: 2 });
    if (key === 'forest') { // dev ışık ağacı
      const h = 3 + level * 0.8;
      M(new T.CylinderGeometry(0.35, 0.7, h, 10), std(0x4a3a5a, { f: true }), 0, h / 2, 0, g);
      for (let i = 0; i < 5 + level * 3; i++) { const a = r() * 6.28, d = r() * 1.4; M(new T.IcosahedronGeometry(0.8 + r() * 0.7, 1), std(0x6a4fd0, { f: true, e: 0x3a2a9a, ei: 0.35 }), Math.cos(a) * d, h + r() * 1.2, Math.sin(a) * d, g); }
      for (let i = 0; i < 8 + level * 6; i++) { const a = r() * 6.28, d = 0.8 + r() * 1.6; const l = M(new T.SphereGeometry(0.06, 8, 6), lamp.clone(), Math.cos(a) * d, h - 0.4 + r() * 1.6, Math.sin(a) * d, g); twinkles.push({ m: l, ph: r() * 9 }); }
    } else if (key === 'frontier') { // ahşap kale
      M(new T.BoxGeometry(2, 1.6 + level * 0.4, 2), wall, 0, (1.6 + level * 0.4) / 2, 0, g);
      const top = 1.6 + level * 0.4;
      for (let i = 0; i < 8; i++) M(new T.BoxGeometry(0.3, 0.3, 0.3), wall, -0.85 + (i % 4) * 0.57, top + 0.15, i < 4 ? 0.85 : -0.85, g);
      for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]].slice(0, 1 + level)) { M(new T.CylinderGeometry(0.35, 0.4, top + 1, 8), std(0x7a5530, { f: true }), x, (top + 1) / 2, z, g); M(new T.ConeGeometry(0.5, 0.8, 8), roof, x, top + 1.4, z, g); }
      const pole = M(new T.CylinderGeometry(0.03, 0.03, 1.4, 6), std(0x5a3f22), 0, top + 0.7, 0, g);
      const flag = M(new T.PlaneGeometry(0.7, 0.4), std(C.accent, { ds: true }), 0.36, top + 1.2, 0, g); flag.userData.flag = 1; void pole;
    } else if (key === 'molten') { // dev demirci ocağı
      const h = 1.6 + level * 0.4;
      M(new T.CylinderGeometry(1.4, 1.7, h, 8), wall, 0, h / 2, 0, g);
      for (let i = 0; i < level + 1; i++) { const a = (i / (level + 1)) * 6.28; const ch = 3 + level * 0.7; M(new T.CylinderGeometry(0.25, 0.32, ch, 8), std(0x2a1a14, { f: true }), Math.cos(a) * 0.9, ch / 2, Math.sin(a) * 0.9, g); flame(g, Math.cos(a) * 0.9, ch, Math.sin(a) * 0.9, 0.6); }
      M(new T.TorusGeometry(1.45, 0.12, 8, 24), acc, 0, h, 0, g).rotation.x = Math.PI / 2;
    } else if (key === 'everwinter') { // buz kristalli köy meydanı
      M(new T.CylinderGeometry(1.2, 1.4, 0.4, 12), std(0xd0dce8, { f: true }), 0, 0.2, 0, g);
      const cr = M(new T.OctahedronGeometry(0.7 + level * 0.2), std(C.accent, { e: C.accent, ei: 0.7, t: true, op: 0.85, f: true }), 0, 1.6 + level * 0.3, 0, g); cr.scale.y = 1.8; spinners.push(cr);
      for (let i = 0; i < level * 3; i++) { const a = (i / (level * 3)) * 6.28; const c2 = M(new T.ConeGeometry(0.15, 0.9, 5), std(C.accent, { e: C.accent, ei: 0.5, f: true }), Math.cos(a) * 1.1, 0.8, Math.sin(a) * 1.1, g); c2.rotation.z = Math.cos(a) * 0.3; }
    } else if (key === 'crystal') { // dev kristal küme
      M(new T.CylinderGeometry(1.3, 1.5, 0.5, 6), std(C.rock, { f: true }), 0, 0.25, 0, g);
      const h = 2.6 + level * 0.8;
      const main = M(new T.ConeGeometry(0.75, h, 6), std(C.accent, { e: C.accent, ei: 0.7, t: true, op: 0.88, f: true, r: 0.1 }), 0, 0.5 + h / 2, 0, g); void main;
      for (let i = 0; i < 3 + level * 2; i++) { const a = (i / (3 + level * 2)) * 6.28, ch = 1 + r() * 1.4; const c = M(new T.ConeGeometry(0.28, ch, 6), std(i % 2 ? 0x9a7bff : C.accent, { e: i % 2 ? 0x6a4aff : C.accent, ei: 0.6, t: true, op: 0.85, f: true }), Math.cos(a) * 1.1, 0.5 + ch / 2, Math.sin(a) * 1.1, g); c.rotation.z = Math.cos(a) * 0.35; c.rotation.x = Math.sin(a) * 0.35; }
      const o = M(new T.OctahedronGeometry(0.3), std(0xffffff, { e: C.accent, ei: 1.8 }), 0, h + 1.2, 0, g); spinners.push(o);
    } else if (key === 'isles') { // yüzen saray
      const h = 1.4 + level * 0.4;
      M(new T.CylinderGeometry(1.6, 1.4, 0.4, 12), std(C.ground, { f: true }), 0, 1.4, 0, g);
      M(new T.ConeGeometry(1.5, 1.6, 12), std(C.rock, { f: true }), 0, 0.4, 0, g).rotation.x = Math.PI;
      M(new T.CylinderGeometry(0.8, 0.9, h, 12), wall, 0, 1.6 + h / 2, 0, g);
      M(new T.SphereGeometry(0.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), roof, 0, 1.6 + h, 0, g);
      for (let i = 0; i < level + 1; i++) { const a = (i / (level + 1)) * 6.28; M(new T.CylinderGeometry(0.2, 0.25, h + 0.6, 8), wall, Math.cos(a) * 1.2, 1.6 + (h + 0.6) / 2, Math.sin(a) * 1.2, g); M(new T.ConeGeometry(0.3, 0.6, 8), roof, Math.cos(a) * 1.2, 1.6 + h + 0.9, Math.sin(a) * 1.2, g); }
      g.userData.bob = 1;
    } else if (key === 'academy') { // gözlemevi kubbesi
      const h = 1.8 + level * 0.5;
      M(new T.CylinderGeometry(1.5, 1.6, h, 16), wall, 0, h / 2, 0, g);
      M(new T.SphereGeometry(1.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), roof, 0, h, 0, g);
      M(new T.CylinderGeometry(0.15, 0.2, 1.4, 8), std(0xb8862a, { m: 0.7, r: 0.3 }), 0.5, h + 1.3, 0, g).rotation.z = -0.6;
      for (let i = 0; i < level; i++) { const ring = M(new T.TorusGeometry(2 + i * 0.4, 0.04, 6, 40), acc, 0, h + 1 + i * 0.5, 0, g); ring.rotation.x = Math.PI / 2 + i * 0.4; spinners.push(ring); }
    } else if (key === 'shadow') { // gölge katedrali
      const h = 2.4 + level * 0.7;
      M(new T.BoxGeometry(2, h, 1.6), wall, 0, h / 2, 0, g);
      for (const x of [-0.8, 0.8]) M(new T.ConeGeometry(0.35, 2 + level * 0.4, 5), roof, x, h + 1 + level * 0.2, 0.6, g);
      M(new T.ConeGeometry(0.9, 2.4 + level * 0.5, 5), roof, 0, h + 1.2 + level * 0.25, 0, g);
      const eye = M(new T.SphereGeometry(0.3, 12, 10), std(C.accent, { e: C.accent, ei: 2 }), 0, h * 0.7, 0.82, g); twinkles.push({ m: eye, ph: 0 });
    } else if (key === 'archmage') { // Başbüyücü'nün kulesi
      const h = 4 + level * 1.1;
      M(new T.CylinderGeometry(0.7, 1.2, h, 10), wall, 0, h / 2, 0, g);
      M(new T.ConeGeometry(1.0, 2.2, 10), roof, 0, h + 1.1, 0, g);
      for (let i = 0; i < 1 + level; i++) { const ring = M(new T.TorusGeometry(1.4 + i * 0.35, 0.05, 6, 40), acc, 0, h * (0.45 + i * 0.15), 0, g); ring.rotation.x = Math.PI / 2 + (i % 2 ? 0.3 : -0.3); spinners.push(ring); }
      const o = M(new T.OctahedronGeometry(0.4), std(0xffffff, { e: C.accent, ei: 2 }), 0, h + 2.8, 0, g); spinners.push(o);
    } else { // buz tacı kalesi
      const ice = std(C.wall, { t: true, op: 0.82, f: true, r: 0.15, e: 0x2a4a9a, ei: 0.45 });
      const h = 2.6 + level * 0.8;
      M(new T.CylinderGeometry(0.9, 1.3, h, 8), ice, 0, h / 2, 0, g);
      M(new T.ConeGeometry(1.1, 1.8, 8), std(C.roof, { f: true }), 0, h + 0.9, 0, g);
      for (let i = 0; i < 2 + level; i++) { const a = (i / (2 + level)) * 6.28; const th = h * 0.7; M(new T.CylinderGeometry(0.35, 0.45, th, 8), ice, Math.cos(a) * 1.5, th / 2, Math.sin(a) * 1.5, g); M(new T.ConeGeometry(0.5, 0.9, 8), std(C.roof, { f: true }), Math.cos(a) * 1.5, th + 0.45, Math.sin(a) * 1.5, g); }
      const o = M(new T.OctahedronGeometry(0.3), std(C.accent, { e: C.accent, ei: 1.6 }), 0, h + 2.1, 0, g); spinners.push(o);
    }
    return g;
  }

  function heroHall(C) {
    const g = new T.Group();
    const wall = std(C.wall, { r: 0.8, f: true }), roof = std(C.roof, { r: 0.6, f: true });
    M(new T.BoxGeometry(1.8, 1.1, 1.2), wall, 0, 0.55, 0, g);
    const rf = M(new T.CylinderGeometry(0.01, 1.1, 0.8, 4), roof, 0, 1.5, 0, g); rf.rotation.y = Math.PI / 4; rf.scale.set(1.2, 1, 0.8);
    for (let i = 0; i < 4; i++) M(new T.CylinderGeometry(0.08, 0.08, 1.1, 8), std(0xe8e0d0), -0.6 + i * 0.4, 0.55, 0.65, g);
    M(new T.BoxGeometry(0.4, 0.4, 0.05), std(C.accent, { e: C.accent, ei: 1 }), 0, 1.25, 0.62, g);
    return g;
  }
  function magicTower(C) {
    const g = new T.Group();
    M(new T.CylinderGeometry(0.42, 0.55, 3.2, 10), std(C.wall, { f: true }), 0, 1.6, 0, g);
    M(new T.ConeGeometry(0.62, 1.2, 10), std(C.roof, { f: true }), 0, 3.8, 0, g);
    const o = M(new T.OctahedronGeometry(0.25), std(C.accent, { e: C.accent, ei: 1.8 }), 0, 4.7, 0, g); spinners.push(o);
    return g;
  }
  function library(C) {
    const g = new T.Group();
    M(new T.CylinderGeometry(0.9, 0.9, 1.1, 16, 1, false, 0, Math.PI), std(C.wall, { f: true }), 0, 0.55, 0, g);
    M(new T.SphereGeometry(0.9, 16, 8, 0, Math.PI, 0, Math.PI / 2), std(C.roof, { f: true }), 0, 1.1, 0, g);
    M(new T.BoxGeometry(0.5, 0.6, 0.05), std(C.lamp, { e: C.lamp, ei: 1.6 }), 0, 0.4, 0.05, g).rotation.y = 0;
    return g;
  }

  /* ------------------------------ şehir kurulumu ------------------------ */
  function clearScene() {
    if (!scene) return;
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
    pickables = []; twinkles = []; spinners = []; flames = []; ptsObj = null; hoverObj = null;
  }

  function build(key, level, labels) {
    clearScene();
    const C = CITIES[key] || CITIES.forest;
    scene = new T.Scene();
    scene.background = skyTex(C.sky.slice().reverse().reverse());
    scene.fog = new T.FogExp2(C.fog, 0.028);
    scene.add(new T.HemisphereLight(0xffffff, 0x221122, C.hemi));
    const sun = new T.DirectionalLight(C.sunC, 1.0);
    sun.position.set(6, 10, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
    scene.add(sun);
    const r = rng(key.length * 31 + level * 7);

    isle = new T.Group(); scene.add(isle);
    M(new T.CylinderGeometry(7, 7.2, 0.6, 48), std(C.ground, { r: 1 }), 0, -0.3, 0, isle);
    const rk = M(new T.ConeGeometry(7, 6, 16, 3), std(C.rock, { f: true, r: 1 }), 0, -3.6, 0, isle); rk.rotation.x = Math.PI;
    for (let i = 0; i < 10; i++) { const a = r() * 6.28; M(new T.DodecahedronGeometry(0.5 + r() * 0.8), std(C.rock, { f: true }), Math.cos(a) * 6.4, -0.5 - r() * 2, Math.sin(a) * 6.4, isle); }
    const road = std(C.road, { r: 1 });
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const p = M(new T.BoxGeometry(0.9, 0.05, 5.2), road, Math.sin(a) * 3.1, 0.02, Math.cos(a) * 3.1, isle); p.rotation.y = a; }
    M(new T.CylinderGeometry(1.5, 1.5, 0.06, 32), road, 0, 0.03, 0, isle);

    // Ana bina → Harita
    const cp = centerpiece(C, key, level, r); isle.add(cp);
    pickable(cp, labels.center, 'map');

    // Ev halkaları (seviye başına bir halka)
    for (let ring = 0; ring < level; ring++) {
      const n = 6 + ring * 4, rad = 2.6 + ring * 1.25;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + ring * 0.3;
        if (Math.abs(Math.sin(a)) < 0.14 || Math.abs(Math.cos(a)) < 0.14) continue; // yolları boş bırak
        const near = (x, z) => Math.hypot(Math.cos(a) * rad - x, Math.sin(a) * rad - z) < 1.4;
        if (near(2.5, -2.2) || near(-2.6, -2.4) || near(2.4, 2.4)) continue; // özel binalar
        isle.add(house(C, key, Math.cos(a) * rad, Math.sin(a) * rad, 0.8 + r() * 0.35, -a));
      }
    }
    // Özel binalar
    const hall = heroHall(C); hall.position.set(2.5, 0, -2.2); hall.rotation.y = -0.6; isle.add(hall); pickable(hall, '🛡 Kahramanlar Salonu', 'heroes');
    const lib = library(C); lib.position.set(2.4, 0, 2.4); lib.rotation.y = -2.3; isle.add(lib); pickable(lib, '📜 Bulmaca Kütüphanesi', 'puzzles');
    if (level >= 2) { const tw = magicTower(C); tw.position.set(-2.6, 0, -2.4); isle.add(tw); pickable(tw, '🔮 Büyü Kulesi', 'upgrade'); }
    // Surlar (seviye 3)
    if (level >= 3) {
      const wall = std(C.wall, { r: 0.8, f: true }), roof = std(C.roof, { f: true });
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * 6.28;
        if (i % 7 === 0) { M(new T.CylinderGeometry(0.35, 0.4, 1.6, 10), wall, Math.cos(a) * 6.3, 0.8, Math.sin(a) * 6.3, isle); M(new T.ConeGeometry(0.48, 0.6, 10), roof, Math.cos(a) * 6.3, 1.9, Math.sin(a) * 6.3, isle); }
        else { const w = M(new T.BoxGeometry(1.4, 0.7, 0.3), wall, Math.cos(a) * 6.3, 0.35, Math.sin(a) * 6.3, isle); w.rotation.y = -a + Math.PI / 2; }
      }
    }
    // Çevre: ağaçlar / lav / kristaller
    for (let i = 0; i < 14; i++) {
      const a = r() * 6.28, d = 5.2 + r() * 1.2;
      if (key === 'molten') M(new T.ConeGeometry(0.2, 0.9, 5), std(0x2a1a14, { f: true }), Math.cos(a) * d, 0.45, Math.sin(a) * d, isle);
      else if (key === 'crystal') { const c = M(new T.ConeGeometry(0.18, 1 + r() * 0.8, 6), std(i % 2 ? 0x9a7bff : C.accent, { e: i % 2 ? 0x6a4aff : C.accent, ei: 0.7, t: true, op: 0.85, f: true }), Math.cos(a) * d, 0.5, Math.sin(a) * d, isle); c.rotation.z = (r() - 0.5) * 0.5; }
      else if (key === 'academy' || key === 'archmage') { const o = M(new T.OctahedronGeometry(0.16), std(C.accent, { e: C.accent, ei: 1.4 }), Math.cos(a) * d, 1 + r(), Math.sin(a) * d, isle); spinners.push(o); }
      else if (key === 'shadow') { const sp = M(new T.ConeGeometry(0.22, 1.6, 5), std(0x0e0818, { f: true }), Math.cos(a) * d, 0.8, Math.sin(a) * d, isle); sp.rotation.z = (r() - 0.5) * 0.4; }
      else if (key === 'stronghold') M(new T.ConeGeometry(0.16, 1.1, 5), std(C.accent, { e: 0x6a5aff, ei: 0.6, f: true }), Math.cos(a) * d, 0.55, Math.sin(a) * d, isle);
      else {
        M(new T.ConeGeometry(0.45, 1.4, 7), std(C.tree, { f: true }), Math.cos(a) * d, 0.7, Math.sin(a) * d, isle);
        if (key === 'everwinter') M(new T.ConeGeometry(0.28, 0.5, 7), std(0xffffff, { f: true }), Math.cos(a) * d, 1.2, Math.sin(a) * d, isle);
      }
    }
    if (key === 'isles') for (let i = 0; i < 5; i++) { // çevrede minik yüzen adacıklar
      const a = r() * 6.28, d = 9 + r() * 3, sm = new T.Group();
      M(new T.CylinderGeometry(0.9, 0.8, 0.25, 9), std(C.ground, { f: true }), 0, 0, 0, sm);
      M(new T.ConeGeometry(0.8, 1.3, 9), std(C.rock, { f: true }), 0, -0.75, 0, sm).rotation.x = Math.PI;
      M(new T.ConeGeometry(0.3, 0.9, 7), std(C.tree, { f: true }), 0.1, 0.55, 0, sm);
      sm.position.set(Math.cos(a) * d, 1 + r() * 2.5, Math.sin(a) * d); sm.userData.bob = 1; sm.userData.ph = r() * 6; scene.add(sm);
    }
    if (MAGIC_KEYS.includes(key)) { // zeminde parlayan rün halkası
      const rr = M(new T.RingGeometry(1.7, 1.85, 48), std(C.accent, { e: C.accent, ei: 1.6, ds: true }), 0, 0.07, 0, isle); rr.rotation.x = -Math.PI / 2; rr.receiveShadow = false;
    }
    if (key === 'molten') for (let i = 0; i < 4; i++) { const c = M(new T.BoxGeometry(0.3, 0.03, 2.2), std(0xff4a00, { e: 0xff3a00, ei: 2 }), 0, 0.05, 0, isle); c.position.set(Math.cos(i * 1.57 + 0.78) * 4.2, 0.05, Math.sin(i * 1.57 + 0.78) * 4.2); c.rotation.y = -i * 1.57 - 0.78; }

    // Parçacıklar
    const n = key === 'everwinter' || key === 'stronghold' ? 260 : MAGIC_KEYS.includes(key) ? 200 : 160;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 16; pos[i * 3 + 1] = Math.random() * 8; pos[i * 3 + 2] = (Math.random() - 0.5) * 16; }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
    ptsObj = new T.Points(pg, new T.PointsMaterial({ color: C.particles, map: DOT, size: 0.16, transparent: true, depthWrite: false, blending: key === 'everwinter' ? T.NormalBlending : T.AdditiveBlending }));
    ptsObj.userData.fall = key === 'everwinter' || key === 'stronghold';
    scene.add(ptsObj);
  }

  /* ------------------------------ girdi --------------------------------- */
  function hit(e) {
    const rect = canvas.getBoundingClientRect();
    const v = new T.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new T.Raycaster(); ray.setFromCamera(v, camera);
    const hits = ray.intersectObjects(pickables, true);
    return hits.length ? hits[0].object.userData.pickRoot : null;
  }
  function setHover(obj, e) {
    if (hoverObj && hoverObj !== obj) hoverObj.scale.setScalar(1);
    hoverObj = obj;
    canvas.style.cursor = obj ? 'pointer' : 'grab';
    if (!tipEl) return;
    if (obj) {
      const rect = el.getBoundingClientRect();
      tipEl.textContent = obj.userData.pick.label;
      tipEl.style.left = e.clientX - rect.left + 'px';
      tipEl.style.top = e.clientY - rect.top - 14 + 'px';
      tipEl.classList.add('show');
    } else tipEl.classList.remove('show');
  }
  function bindInput() {
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, az, moved: false }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (drag) {
        const dx = e.clientX - drag.x;
        if (Math.abs(dx) > 5) { drag.moved = true; autoRot = false; }
        if (drag.moved) { az = drag.az - dx * 0.008; setHover(null); return; }
      }
      setHover(hit(e), e);
    });
    canvas.addEventListener('pointerup', (e) => {
      const wasDrag = drag && drag.moved; drag = null;
      if (wasDrag) { setTimeout(() => (autoRot = true), 4000); return; }
      const o = hit(e);
      if (o && onPick) { AC.Audio && AC.Audio.play('click'); onPick(o.userData.pick.action); }
    });
    canvas.addEventListener('pointerleave', () => setHover(null));
  }

  /* ------------------------------ döngü ---------------------------------- */
  function resize() {
    if (!el || !R) return;
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    R.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 52 : 40;
    camera.updateProjectionMatrix();
  }
  function loop() {
    if (!running || !scene) return;
    raf = requestAnimationFrame(loop);
    const t = (performance.now() - clockT.t0) / 1000;
    if (autoRot) az += 0.0015;
    const d = camera.aspect < 0.8 ? 21 : 17;
    camera.position.set(Math.sin(az) * d, 9.5, Math.cos(az) * d);
    camera.lookAt(0, 1.6, 0);
    if (isle) isle.position.y = Math.sin(t * 0.8) * 0.12;
    twinkles.forEach((o) => (o.m.material.emissiveIntensity = 1.5 + Math.sin(t * 3 + o.ph)));
    spinners.forEach((o) => (o.rotation.y = t * 1.2));
    flames.forEach((o) => { const s = 1 + Math.sin(t * 12 + o.ph) * 0.15; o.f.scale.set(s, 1 + Math.sin(t * 9 + o.ph) * 0.25, s); });
    if (hoverObj) hoverObj.scale.setScalar(1.06 + Math.sin(t * 6) * 0.02);
    scene.traverse((o) => {
      if (o.userData.flag) o.rotation.y = Math.sin(t * 3) * 0.3;
      if (o.userData.bob) { if (o.userData.by === undefined) o.userData.by = o.position.y; o.position.y = o.userData.by + Math.sin(t * 1.1 + (o.userData.ph || 0)) * 0.18; }
    });
    if (ptsObj) {
      const a = ptsObj.geometry.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) {
        if (ptsObj.userData.fall) { a[i + 1] -= 0.02; if (a[i + 1] < 0) a[i + 1] = 8; }
        else { a[i + 1] += 0.012; a[i] += Math.sin(t + i) * 0.004; if (a[i + 1] > 8) a[i + 1] = 0; }
      }
      ptsObj.geometry.attributes.position.needsUpdate = true;
    }
    R.render(scene, camera);
  }

  /* ------------------------------ API ------------------------------------ */
  const City = {
    CITIES,
    init(container, pickHandler) {
      T = window.THREE;
      el = container; onPick = pickHandler;
      DOT = dotTex();
      R = new T.WebGLRenderer({ antialias: true, alpha: false });
      R.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
      if ('outputEncoding' in R) R.outputEncoding = T.sRGBEncoding;
      R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.95;
      canvas = R.domElement; canvas.className = 'city-canvas'; canvas.style.cursor = 'grab';
      el.prepend(canvas);
      tipEl = document.createElement('div'); tipEl.className = 'city-tip'; el.appendChild(tipEl);
      camera = new T.PerspectiveCamera(40, 1, 0.1, 200);
      bindInput();
      new ResizeObserver(resize).observe(el);
    },
    /** Şehri bölge ve seviyeye göre (yeniden) kurar */
    show(key, level, centerLabel) {
      if (!R) return false;
      build(key, Math.max(1, Math.min(3, level)), { center: centerLabel || '🗺 Ana Bina → Harita' });
      resize();
      return true;
    },
    start() { if (running || !R) return; running = true; resize(); loop(); },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
  AC.City = City;
})();
