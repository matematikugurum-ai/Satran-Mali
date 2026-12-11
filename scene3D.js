/* =========================================================================
 * scene3D.js — Three.js arena: prosedürel savaşçı taşlar, temalar, animasyonlar
 *
 * Harici model/doku yoktur; her şey Three.js geometrileriyle üretilir.
 * Koordinat: kare (file x 0..7, rank y 0..7) → dünya X = x-3.5, Z = 3.5-y
 * Beyaz ordu oyuncuya yakın (+Z), siyah ordu karşıda (-Z).
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});
  let THREE;

  /* ------------------------------ Temalar -------------------------------- */
  const THEMES = {
    classic:    { bg: 0x1a1714, fog: 0x1a1714, fogD: 0.035, sky: 0xfff1d6, gnd: 0x3a2c22, hemi: 0.75, dir: 0xffe2b0, dirI: 1.1, light: 0xe9dcc3, dark: 0x6e5440, border: 0x3b2a1e, ground: 0x2a211b, particles: { type: 'dust', color: 0xffd9a0, count: 120 }, props: 'pillars' },
    gallery:    { bg: 0x0d1020, fog: 0x0d1020, fogD: 0.04, sky: 0xbfc8ff, gnd: 0x151830, hemi: 0.55, dir: 0xdfe4ff, dirI: 1.2, light: 0xcfd6e8, dark: 0x46506e, border: 0x1f2440, ground: 0x12152a, particles: { type: 'firefly', color: 0x9fb4ff, count: 60 }, props: 'crystals' },
    forest:     { bg: 0x1a1736, fog: 0x231d48, fogD: 0.045, sky: 0xa89bff, gnd: 0x18261d, hemi: 0.7, dir: 0xd6c8ff, dirI: 0.9, light: 0xa9c4a0, dark: 0x3c5a48, border: 0x2a2347, ground: 0x15241b, particles: { type: 'firefly', color: 0xd8ff7a, count: 90 }, props: 'forest' },
    frontier:   { bg: 0xd09a62, fog: 0xc98f5a, fogD: 0.03, sky: 0xffd9a6, gnd: 0x5c4426, hemi: 0.8, dir: 0xffe0b0, dirI: 1.25, light: 0xe3cf9f, dark: 0x8a6a3c, border: 0x4e3618, ground: 0x7a5b34, particles: { type: 'dust', color: 0xfff0cf, count: 140 }, props: 'frontier' },
    molten:     { bg: 0x1a0705, fog: 0x2a0b06, fogD: 0.05, sky: 0xff8a5a, gnd: 0x200805, hemi: 0.55, dir: 0xffb08a, dirI: 0.9, light: 0x6a5149, dark: 0x2c1c18, border: 0x3a0f08, ground: 0x160604, particles: { type: 'ember', color: 0xff7a2a, count: 160 }, props: 'molten' },
    everwinter: { bg: 0xbfd4e6, fog: 0xcfe0ee, fogD: 0.045, sky: 0xffffff, gnd: 0x9db4c8, hemi: 0.9, dir: 0xeaf6ff, dirI: 1.0, light: 0xcfdeea, dark: 0x6f8ca6, border: 0x5a7690, ground: 0xe6eef5, particles: { type: 'snow', color: 0xffffff, count: 260 }, props: 'winter' },
    stronghold: { bg: 0x0c1430, fog: 0x101a3c, fogD: 0.05, sky: 0x9fc4ff, gnd: 0x0d1330, hemi: 0.6, dir: 0xc9dcff, dirI: 1.0, light: 0xb7d2ea, dark: 0x2e4c6c, border: 0x18234a, ground: 0x1a2650, particles: { type: 'snow', color: 0xcfe6ff, count: 200 }, props: 'stronghold' },
    // ---- Sihir Diyarı ----
    crystal:    { bg: 0x071a26, fog: 0x0a2232, fogD: 0.045, sky: 0x9ff0ff, gnd: 0x071820, hemi: 0.6, dir: 0xc8f6ff, dirI: 1.0, light: 0xb8e6ef, dark: 0x2f6478, border: 0x0f3344, ground: 0x0b2028, particles: { type: 'firefly', color: 0x7ff0ff, count: 110 }, props: 'crystalCave' },
    isles:      { bg: 0x9ad6e8, fog: 0xb6e2ee, fogD: 0.03, sky: 0xffffff, gnd: 0x6aa8a0, hemi: 0.95, dir: 0xfff6dc, dirI: 1.2, light: 0xd8ecd2, dark: 0x5e8c7a, border: 0x3d6656, ground: 0x4f8a62, particles: { type: 'dust', color: 0xffffff, count: 120 }, props: 'isles' },
    academy:    { bg: 0x1c1430, fog: 0x241a3c, fogD: 0.04, sky: 0xffe2a6, gnd: 0x221832, hemi: 0.65, dir: 0xffe6b8, dirI: 1.1, light: 0xe8dcc0, dark: 0x5a4470, border: 0x3a2a14, ground: 0x2a1f3a, particles: { type: 'firefly', color: 0xffd36a, count: 100 }, props: 'academy' },
    shadow:     { bg: 0x08050f, fog: 0x120a20, fogD: 0.055, sky: 0xb07aff, gnd: 0x0a0612, hemi: 0.45, dir: 0xc9a8ff, dirI: 0.85, light: 0x8a7aa0, dark: 0x2a1c3a, border: 0x1a0f2a, ground: 0x0e0818, particles: { type: 'ember', color: 0xb07aff, count: 150 }, props: 'shadowRealm' },
    archmage:   { bg: 0x1a0620, fog: 0x260a30, fogD: 0.045, sky: 0xffb3ee, gnd: 0x1a0820, hemi: 0.6, dir: 0xffd0f4, dirI: 1.05, light: 0xe6c8e8, dark: 0x5a2a68, border: 0x3a0f40, ground: 0x200a28, particles: { type: 'firefly', color: 0xff8ae0, count: 140 }, props: 'spire' },
  };

  const HEROES = {
    classic: { name: 'Klasik Lejyon', price: 0,   w: { main: 0xe8e1cf, sec: 0xb9ac8c, acc: 0xd4a84a }, b: { main: 0x2d2f3a, sec: 0x4a4d5c, acc: 0x8f7cff } },
    ember:   { name: 'Kor Muhafızları', price: 250, w: { main: 0xf3c98b, sec: 0xc7743a, acc: 0xff7a2e }, b: { main: 0x4a1610, sec: 0x2a0d09, acc: 0xff4a1a } },
    frost:   { name: 'Buz Lejyonu',  price: 350, w: { main: 0xe6f6ff, sec: 0x9cc9e6, acc: 0x5fd4ff }, b: { main: 0x1d3550, sec: 0x0f2236, acc: 0x7fe3ff } },
    arcane:  { name: 'Gölge Tarikatı', price: 450, w: { main: 0xeadfff, sec: 0xb39ddb, acc: 0xc77dff }, b: { main: 0x24123b, sec: 0x3b1f5c, acc: 0xb14dff } },
  };

  /* ------------------------------ Durum ---------------------------------- */
  let renderer, scene, camera, root, boardGroup, envGroup, fxGroup, piecesGroup, overlayGroup;
  let hemi, dirLight, particles = null, particleType = 'dust', container, onClick;
  const tiles = [];           // 64 kare mesh
  const overlays = [];        // 64 vurgu mesh
  const pieceMeshes = {};     // id -> Group
  let markers = [], sealMeshes = [], arrowMeshes = [], hintMesh = null;
  const tweens = [], debris = [], flickers = [];
  let heroId = 'classic';
  let cam = { az: 0, pol: 0.88, dist: 12.5, targetAz: 0 };
  const clock = { t: 0, last: 0 };

  /* ------------------------------ Yardımcılar ---------------------------- */
  const sqToPos = (sq) => {
    const x = 'abcdefgh'.indexOf(sq[0]), y = parseInt(sq[1], 10) - 1;
    return new THREE.Vector3(x - 3.5, 0, 3.5 - y);
  };
  const ease = {
    inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    out: (t) => 1 - Math.pow(1 - t, 3),
    in: (t) => t * t * t,
  };
  function tween(ms, fn, e = ease.inOut) {
    return new Promise((res) => tweens.push({ t0: performance.now(), ms, fn, e, res }));
  }
  const wait = (ms) => tween(ms, () => {});

  function std(color, opt = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: opt.r ?? 0.55, metalness: opt.m ?? 0.15, emissive: opt.em ?? 0x000000, emissiveIntensity: opt.ei ?? 1, transparent: !!opt.tr, opacity: opt.op ?? 1, side: opt.ds ? THREE.DoubleSide : THREE.FrontSide, flatShading: !!opt.flat });
  }
  function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }

  /* ------------------------ Prosedürel savaşçılar ------------------------- */
  function heroMats(color) {
    const h = HEROES[heroId] || HEROES.classic;
    const c = color === 'w' ? h.w : h.b;
    return {
      main: std(c.main, { r: 0.45, m: 0.2 }),
      sec: std(c.sec, { r: 0.6, m: 0.35 }),
      metal: std(c.acc, { r: 0.3, m: 0.75 }),
      glow: std(c.acc, { em: c.acc, ei: 0.9, r: 0.3 }),
      skin: std(color === 'w' ? 0xe0b896 : 0x8a6a58, { r: 0.7 }),
      ring: std(color === 'w' ? 0xf4efe2 : 0x14151c, { r: 0.35, m: 0.4, em: c.acc, ei: 0.08 }),
    };
  }

  function base(g, M, r = 0.34) {
    mesh(new THREE.CylinderGeometry(r, r + 0.04, 0.08, 28), M.ring, 0, 0.04, 0, g);
    mesh(new THREE.TorusGeometry(r - 0.02, 0.018, 8, 32), M.glow, 0, 0.085, 0, g).rotation.x = Math.PI / 2;
  }
  function helmet(g, M, y, r = 0.11) {
    const h = mesh(new THREE.SphereGeometry(r, 16, 12, 0, Math.PI * 2, 0, Math.PI / 1.8), M.metal, 0, y, 0, g);
    mesh(new THREE.BoxGeometry(0.025, r * 1.1, 0.03), M.metal, 0, y - r * 0.35, r * 0.95, g);
    return h;
  }

  const BUILD = {
    // Piyon: kalkanlı piyade
    p(g, M) {
      base(g, M, 0.28);
      mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.22, 14), M.sec, 0, 0.2, 0, g);
      mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.24, 14), M.main, 0, 0.42, 0, g);
      mesh(new THREE.SphereGeometry(0.085, 14, 12), M.skin, 0, 0.62, 0, g);
      helmet(g, M, 0.64, 0.095);
      const sh = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 20), M.sec, -0.14, 0.4, 0.1, g);
      sh.rotation.z = Math.PI / 2; sh.rotation.y = Math.PI / 2 - 0.5;
      const rim = mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 24), M.metal, -0.15, 0.4, 0.11, g);
      rim.rotation.y = -0.5;
      mesh(new THREE.SphereGeometry(0.035, 10, 8), M.glow, -0.165, 0.4, 0.125, g);
      mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.75, 6), M.sec, 0.16, 0.45, 0.02, g);
      mesh(new THREE.ConeGeometry(0.035, 0.1, 6), M.metal, 0.16, 0.87, 0.02, g);
    },
    // Kale: kule golemi
    r(g, M) {
      base(g, M, 0.36);
      mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.3, 8), M.sec, 0, 0.23, 0, g);
      mesh(new THREE.BoxGeometry(0.42, 0.38, 0.34), M.main, 0, 0.55, 0, g);
      mesh(new THREE.BoxGeometry(0.3, 0.05, 0.06), M.glow, 0, 0.62, 0.17, g);
      for (const s of [-1, 1]) {
        mesh(new THREE.BoxGeometry(0.12, 0.3, 0.14), M.sec, s * 0.28, 0.52, 0, g);
        mesh(new THREE.SphereGeometry(0.08, 10, 8), M.metal, s * 0.29, 0.34, 0.02, g);
      }
      mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 8), M.main, 0, 0.81, 0, g);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        mesh(new THREE.BoxGeometry(0.09, 0.1, 0.09), M.sec, Math.cos(a) * 0.15, 0.93, Math.sin(a) * 0.15, g);
      }
    },
    // At: binicisiz savaş atı (önden bakınca piyondan net ayrılsın diye uzun boyun, yele ve kulaklar)
    n(g, M) {
      base(g, M, 0.34);
      // bacaklar ve toynaklar
      for (const [x, z] of [[-0.085, 0.13], [0.085, 0.13], [-0.085, -0.13], [0.085, -0.13]]) {
        mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.26, 7), M.sec, x, 0.21, z, g);
        mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.04, 7), M.metal, x, 0.09, z, g);
      }
      // gövde ve zırhlı eyer örtüsü
      const body = mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.12, 0.26, 6, 12) : new THREE.BoxGeometry(0.24, 0.22, 0.46), M.sec, 0, 0.42, 0, g);
      if (THREE.CapsuleGeometry) body.rotation.x = Math.PI / 2;
      mesh(new THREE.BoxGeometry(0.27, 0.06, 0.24), M.main, 0, 0.53, -0.02, g);
      mesh(new THREE.BoxGeometry(0.28, 0.025, 0.25), M.metal, 0, 0.56, -0.02, g);
      // boyun: yukarı ve öne
      const neck = mesh(new THREE.CylinderGeometry(0.065, 0.1, 0.36, 10), M.sec, 0, 0.66, 0.17, g); neck.rotation.x = 0.55;
      // baş: uzun burunlu
      const head = new THREE.Group(); head.position.set(0, 0.84, 0.27); head.rotation.x = 0.95; g.add(head);
      mesh(new THREE.BoxGeometry(0.11, 0.24, 0.13), M.sec, 0, -0.04, 0, head);
      mesh(new THREE.BoxGeometry(0.095, 0.1, 0.11), M.sec, 0, -0.18, 0.015, head);           // burun
      mesh(new THREE.BoxGeometry(0.115, 0.03, 0.14), M.metal, 0, 0.0, 0.0, head);             // dizgin bandı
      for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.018, 8, 6), M.glow, s * 0.058, -0.02, 0.04, head); // gözler
      for (const s of [-1, 1]) { const ear = mesh(new THREE.ConeGeometry(0.026, 0.09, 5), M.sec, s * 0.035, 0.11, -0.03, head); ear.rotation.x = -0.35; }
      // alın zırhı (şampron) ve tepelik
      mesh(new THREE.BoxGeometry(0.07, 0.14, 0.02), M.metal, 0, -0.05, 0.068, head);
      mesh(new THREE.ConeGeometry(0.02, 0.08, 6), M.glow, 0, 0.06, 0.07, head).rotation.x = 0.6;
      // yele: boyun boyunca
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const m = mesh(new THREE.BoxGeometry(0.035, 0.08, 0.05), M.metal, 0, 0.55 + t * 0.34, 0.07 + t * 0.19, g);
        m.rotation.x = 0.55;
      }
      // kuyruk
      const tail = mesh(new THREE.ConeGeometry(0.045, 0.26, 7), M.metal, 0, 0.38, -0.3, g); tail.rotation.x = -2.5;
    },
    // Fil: büyücü
    b(g, M) {
      base(g, M, 0.3);
      mesh(new THREE.ConeGeometry(0.24, 0.62, 18, 1, true), M.main, 0, 0.39, 0, g);
      mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 20), M.metal, 0, 0.5, 0, g).rotation.x = Math.PI / 2;
      mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 14), M.main, 0, 0.62, 0, g);
      mesh(new THREE.SphereGeometry(0.08, 14, 12), M.skin, 0, 0.77, 0, g);
      mesh(new THREE.ConeGeometry(0.05, 0.12, 8), std(0xdddddd, { r: 0.9 }), 0, 0.7, 0.05, g).rotation.x = Math.PI;
      mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 18), M.sec, 0, 0.83, 0, g);
      const hat = mesh(new THREE.ConeGeometry(0.1, 0.36, 14), M.sec, 0, 1.0, -0.02, g); hat.rotation.x = -0.18;
      mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.95, 6), M.sec, 0.2, 0.5, 0.05, g);
      const orb = mesh(new THREE.SphereGeometry(0.06, 14, 12), M.glow, 0.2, 1.0, 0.05, g);
      orb.userData.pulse = true;
    },
    // Vezir: taçlı/kanatlı başkomutan
    q(g, M) {
      base(g, M, 0.34);
      mesh(new THREE.ConeGeometry(0.26, 0.6, 20, 1, true), M.main, 0, 0.38, 0, g);
      mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.22, 16), M.main, 0, 0.72, 0, g);
      mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 20), M.metal, 0, 0.62, 0, g).rotation.x = Math.PI / 2;
      mesh(new THREE.SphereGeometry(0.085, 14, 12), M.skin, 0, 0.9, 0, g);
      mesh(new THREE.TorusGeometry(0.075, 0.02, 8, 20), M.metal, 0, 0.98, 0, g).rotation.x = Math.PI / 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        mesh(new THREE.ConeGeometry(0.018, 0.08, 5), M.metal, Math.cos(a) * 0.075, 1.04, Math.sin(a) * 0.075, g);
      }
      mesh(new THREE.SphereGeometry(0.03, 10, 8), M.glow, 0, 1.06, 0.075, g);
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.bezierCurveTo(0.15, 0.25, 0.35, 0.35, 0.45, 0.42);
      shape.lineTo(0.36, 0.28); shape.lineTo(0.4, 0.2); shape.lineTo(0.3, 0.14); shape.lineTo(0.32, 0.04);
      shape.bezierCurveTo(0.2, 0.0, 0.1, -0.05, 0, 0);
      const wingMat = std(HEROES[heroId][g.userData.color].acc, { tr: true, op: 0.65, ds: true, em: HEROES[heroId][g.userData.color].acc, ei: 0.35 });
      for (const s of [-1, 1]) {
        const w = mesh(new THREE.ShapeGeometry(shape), wingMat, s * 0.06, 0.66, -0.1, g);
        w.scale.set(s, 1, 1); w.rotation.y = s * 0.5; w.castShadow = false;
        w.userData.wing = s;
      }
      mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 6), M.metal, -0.2, 0.62, 0.08, g);
      mesh(new THREE.OctahedronGeometry(0.05), M.glow, -0.2, 0.95, 0.08, g).userData.pulse = true;
    },
    // Şah: zırhlı kral
    k(g, M) {
      base(g, M, 0.36);
      mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.45, 18), M.main, 0, 0.32, 0, g);
      mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.28, 18), M.sec, 0, 0.68, 0, g);
      mesh(new THREE.TorusGeometry(0.19, 0.025, 8, 24), M.metal, 0, 0.55, 0, g).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.1, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.metal, s * 0.2, 0.78, 0, g);
      const cape = mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.7, 18, 1, true, Math.PI * 0.7, Math.PI * 0.6), std(HEROES[heroId][g.userData.color].acc, { ds: true, r: 0.8 }), 0, 0.47, -0.02, g);
      cape.castShadow = false;
      mesh(new THREE.SphereGeometry(0.09, 14, 12), M.skin, 0, 0.92, 0, g);
      helmet(g, M, 0.95, 0.1);
      mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 16, 1, true), M.metal, 0, 1.04, 0, g);
      mesh(new THREE.BoxGeometry(0.035, 0.16, 0.035), M.glow, 0, 1.15, 0, g);
      mesh(new THREE.BoxGeometry(0.11, 0.035, 0.035), M.glow, 0, 1.17, 0, g);
      // kılıç
      mesh(new THREE.BoxGeometry(0.035, 0.5, 0.012), std(0xdfe6ee, { m: 0.9, r: 0.2 }), 0.2, 0.42, 0.18, g);
      mesh(new THREE.BoxGeometry(0.14, 0.03, 0.04), M.metal, 0.2, 0.68, 0.18, g);
      mesh(new THREE.SphereGeometry(0.025, 8, 8), M.glow, 0.2, 0.76, 0.18, g);
    },
  };

  function buildPiece(p) {
    const g = new THREE.Group();
    g.userData = { id: p.id, type: p.type, color: p.color };
    const M = heroMats(p.color);
    BUILD[p.type](g, M);
    g.traverse((o) => { if (o.isMesh) o.userData.pieceId = p.id; });
    g.rotation.y = p.color === 'w' ? Math.PI : 0; // beyaz -Z'ye, siyah +Z'ye bakar
    g.userData.baseRot = g.rotation.y;
    g.userData.phase = Math.random() * Math.PI * 2;
    return g;
  }

  /* --------------------------- Ortam (props) ----------------------------- */
  function pine(x, z, s, leaf, snow) {
    const g = new THREE.Group();
    mesh(new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 0.6 * s, 6), std(0x4a3222), 0, 0.3 * s, 0, g);
    for (let i = 0; i < 3; i++) {
      mesh(new THREE.ConeGeometry((0.75 - i * 0.18) * s, 0.9 * s, 8), std(leaf, { flat: true }), 0, (0.8 + i * 0.5) * s, 0, g);
      if (snow) mesh(new THREE.ConeGeometry((0.42 - i * 0.1) * s, 0.35 * s, 8), std(0xffffff, { flat: true }), 0, (1.1 + i * 0.5) * s, 0, g);
    }
    g.position.set(x, 0, z);
    return g;
  }
  function ringPositions(n, rMin, rMax, seed) {
    let s = seed;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.4;
      const r = rMin + rnd() * (rMax - rMin);
      out.push([Math.cos(a) * r, Math.sin(a) * r, 0.7 + rnd() * 0.7, rnd()]);
    }
    return out;
  }

  const PROPS = {
    pillars(g) {
      for (const [x, z] of ringPositions(10, 8, 8.5, 3)) {
        mesh(new THREE.CylinderGeometry(0.35, 0.4, 4, 12), std(0x5a4a3c), x, 2, z, g);
        mesh(new THREE.BoxGeometry(1, 0.25, 1), std(0x6b5a48), x, 4.1, z, g);
      }
    },
    crystals(g) {
      for (const [x, z, s] of ringPositions(9, 7, 10, 7)) {
        const c = mesh(new THREE.OctahedronGeometry(0.4 * s), std(0x8fa2ff, { em: 0x4a5cff, ei: 0.6, tr: true, op: 0.85, flat: true }), x, 1.6 + s, z, g);
        c.userData.float = s;
      }
    },
    forest(g, sub) {
      for (const [x, z, s] of ringPositions(18 + sub * 6, 7.5, 15, 11)) g.add(pine(x, z, s * 1.4, 0x2e2a5e));
      for (const [x, z, s] of ringPositions(10 + sub * 4, 6.5, 9, 5)) {
        mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 6), std(0xe8e0ff), x, 0.1, z, g);
        mesh(new THREE.SphereGeometry(0.13 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x9b7bff, { em: 0x7b5bff, ei: 0.9 }), x, 0.2, z, g);
      }
    },
    frontier(g, sub) {
      for (const [x, z, s] of ringPositions(26 + sub * 6, 7.2, 7.6, 13)) {
        mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.6 * s, 7), std(0x7a5530, { flat: true }), x, 0.8 * s, z, g);
        mesh(new THREE.ConeGeometry(0.15, 0.3, 7), std(0x7a5530, { flat: true }), x, 1.6 * s + 0.15, z, g);
      }
      for (const [x, z, s, r] of ringPositions(5 + sub, 10, 13, 17)) {
        mesh(new THREE.ConeGeometry(1.1 * s, 1.5 * s, 6), std(r > 0.5 ? 0xd8c49a : 0x9a3b2a, { flat: true }), x, 0.75 * s, z, g);
        mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5), std(0x5a3f22), x + 1.1, 1.2, z, g);
        const flag = mesh(new THREE.PlaneGeometry(0.6, 0.35), std(0xd04a2a, { ds: true }), x + 1.4, 2.2, z, g);
        flag.userData.flag = true;
      }
    },
    molten(g, sub) {
      const lava = mesh(new THREE.RingGeometry(6.6, 8.2, 48), std(0xff4a00, { em: 0xff3a00, ei: 1.4 }), 0, 0.02, 0, g);
      lava.rotation.x = -Math.PI / 2; lava.receiveShadow = false; lava.userData.lava = true;
      for (const [x, z, s] of ringPositions(16 + sub * 5, 9, 14, 23)) {
        const r = mesh(new THREE.DodecahedronGeometry(0.7 * s), std(0x2a1410, { flat: true, r: 0.9 }), x, 0.4 * s, z, g);
        r.rotation.set(s, s * 2, 0);
      }
      for (const [x, z] of ringPositions(4, 7.4, 7.4, 29)) {
        const pl = new THREE.PointLight(0xff5a1a, 1.4, 9);
        pl.position.set(x, 0.8, z);
        pl.userData.flicker = Math.random() * 10;
        g.add(pl); flickers.push(pl);
      }
    },
    winter(g, sub) {
      for (const [x, z, s] of ringPositions(18 + sub * 5, 7.5, 15, 31)) g.add(pine(x, z, s * 1.3, 0x2e5a50, true));
      for (const [x, z, s] of ringPositions(8 + sub * 3, 6.8, 10, 37)) {
        mesh(new THREE.IcosahedronGeometry(0.45 * s), std(0xbfe6ff, { tr: true, op: 0.8, flat: true, r: 0.1, m: 0.1 }), x, 0.3 * s, z, g);
      }
    },
    stronghold(g, sub) {
      const ice = std(0x9fc8ff, { tr: true, op: 0.78, flat: true, r: 0.15, em: 0x2a4a9a, ei: 0.35 });
      for (const [x, z, s] of ringPositions(6 + sub, 9, 10, 41)) {
        mesh(new THREE.CylinderGeometry(0.8, 1.0, 4 * s, 8), ice, x, 2 * s, z, g);
        mesh(new THREE.ConeGeometry(1.1, 1.6, 8), std(0xcfe2ff, { flat: true }), x, 4 * s + 0.8, z, g);
      }
      for (let i = 0; i < 4; i++) {
        const w = mesh(new THREE.BoxGeometry(12, 1.6, 0.6), ice, 0, 0.8, -8.5, g);
        w.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), (i * Math.PI) / 2);
        w.rotation.y = (i * Math.PI) / 2;
        if (i === 0) w.position.y = 0.8; // arka duvar
        if (i === 2) w.visible = false;   // kamera tarafı açık
      }
      for (const [x, z, s] of ringPositions(10 + sub * 3, 6.6, 8, 43)) {
        const c = mesh(new THREE.ConeGeometry(0.18 * s, 1.4 * s, 5), std(0xc9b8ff, { em: 0x6a5aff, ei: 0.6, flat: true }), x, 0.7 * s, z, g);
        c.rotation.z = (s - 1) * 0.4;
      }
    },
    /* ---------------- Sihir Diyarı ---------------- */
    crystalCave(g, sub) {
      const cols = [0x5fe3ff, 0x9a7bff, 0x7af0c4];
      for (const [x, z, s, r] of ringPositions(16 + sub * 5, 7.4, 14, 53)) {
        const col = cols[Math.floor(r * 3)];
        const c = mesh(new THREE.ConeGeometry(0.35 * s, 2.6 * s, 6), std(col, { em: col, ei: 0.55, tr: true, op: 0.85, flat: true, r: 0.1 }), x, 1.3 * s, z, g);
        c.rotation.z = (r - 0.5) * 0.5; c.rotation.x = (s - 1) * 0.3;
      }
      for (const [x, z, s] of ringPositions(7 + sub * 2, 6.8, 9, 59)) {
        const c = mesh(new THREE.OctahedronGeometry(0.3 * s), std(0xbff8ff, { em: 0x5fe3ff, ei: 0.8, tr: true, op: 0.9, flat: true }), x, 1.6 + s, z, g);
        c.userData.float = s; c.userData.spin = 0.6;
      }
      for (const [x, z] of ringPositions(3, 8, 8, 61)) {
        const pl = new THREE.PointLight(0x5fe3ff, 1.1, 10); pl.position.set(x, 1.2, z);
        pl.userData.flicker = Math.random() * 10; g.add(pl); flickers.push(pl);
      }
    },
    isles(g, sub) {
      const grass = std(0x5aa86a, { flat: true }), rock = std(0x6d5a72, { flat: true });
      for (const [x, z, s, r] of ringPositions(7 + sub * 2, 9, 15, 67)) {
        const isle = new THREE.Group();
        mesh(new THREE.CylinderGeometry(1.3 * s, 1.2 * s, 0.35, 9), grass, 0, 0, 0, isle);
        mesh(new THREE.ConeGeometry(1.2 * s, 2 * s, 9), rock, 0, -1.15 * s, 0, isle).rotation.x = Math.PI;
        if (r > 0.4) isle.add(pine(0.3, 0.2, s * 0.8, 0x2e6a4a));
        isle.position.set(x, 2 + r * 3, z);
        isle.userData.bob = { base: isle.position.y, ph: r * 6 };
        g.add(isle);
      }
      for (const [x, z, s] of ringPositions(8, 7, 9, 71)) {
        const cl = mesh(new THREE.SphereGeometry(0.6 * s, 10, 8), std(0xffffff, { tr: true, op: 0.7 }), x, -0.4, z, g);
        cl.scale.set(1.8, 0.5, 1); cl.receiveShadow = false;
      }
    },
    academy(g, sub) {
      const stone = std(0x6a5a80, { flat: true }), gold = std(0xffd36a, { em: 0xb8861a, ei: 0.4, m: 0.6, r: 0.3 });
      for (const [x, z] of ringPositions(8, 8.2, 8.4, 73)) {
        mesh(new THREE.CylinderGeometry(0.32, 0.38, 3.6, 10), stone, x, 1.8, z, g);
        mesh(new THREE.TorusGeometry(0.4, 0.06, 6, 16), gold, x, 3.7, z, g).rotation.x = Math.PI / 2;
        const orb = mesh(new THREE.SphereGeometry(0.22, 12, 10), std(0xfff3c4, { em: 0xffd36a, ei: 1.1 }), x, 4.1, z, g);
        orb.userData.bob = { base: 4.1, ph: x };
      }
      const books = [0x9a2a3a, 0x2a4a9a, 0x2a7a4a, 0x7a4a9a];
      for (const [x, z, s, r] of ringPositions(10 + sub * 4, 9.5, 13, 79)) {
        const b = mesh(new THREE.BoxGeometry(0.7 * s, 0.14, 0.5 * s), std(books[Math.floor(r * 4)], { flat: true }), x, 2 + r * 2.5, z, g);
        b.userData.float = r * 2; b.userData.spin = 0.3 + r * 0.5;
      }
      for (let i = 0; i < 2 + sub; i++) {
        const ring = mesh(new THREE.TorusGeometry(10 + i * 1.6, 0.05, 6, 64), std(0xffd36a, { em: 0xffb43a, ei: 1.0 }), 0, 0.05 + i * 0.02, 0, g);
        ring.rotation.x = -Math.PI / 2; ring.receiveShadow = false; ring.userData.spinZ = (i % 2 ? -1 : 1) * 0.08;
      }
    },
    shadowRealm(g, sub) {
      const dark = std(0x1c1028, { flat: true, r: 0.9 });
      for (const [x, z, s, r] of ringPositions(14 + sub * 4, 8, 15, 83)) {
        const sp = mesh(new THREE.ConeGeometry(0.5 * s, 4 * s, 5), dark, x, 2 * s, z, g);
        sp.rotation.z = (r - 0.5) * 0.35;
      }
      for (const [x, z, s] of ringPositions(9 + sub * 3, 6.8, 10, 89)) {
        const w = mesh(new THREE.SphereGeometry(0.16 * s, 10, 8), std(0xd9b8ff, { em: 0xb07aff, ei: 1.2 }), x, 1 + s, z, g);
        w.userData.bob = { base: 1 + s, ph: x * 3 }; w.receiveShadow = false;
      }
      const portal = mesh(new THREE.TorusGeometry(2.2, 0.18, 10, 40), std(0x6a3aaa, { em: 0xb07aff, ei: 0.9 }), 0, 2.6, -11, g);
      portal.userData.spinZ = 0.4;
      mesh(new THREE.CircleGeometry(2.05, 32), std(0x120822, { em: 0x3a1a6a, ei: 0.7, tr: true, op: 0.85 }), 0, 2.6, -11.05, g);
    },
    spire(g, sub) {
      const st = std(0x3a1a48, { flat: true }), trim = std(0xff6ad5, { em: 0xff3ac0, ei: 0.7 });
      for (const [x, z, s] of ringPositions(5 + sub, 9.5, 12, 97)) {
        mesh(new THREE.CylinderGeometry(0.6, 0.85, 5 * s, 8), st, x, 2.5 * s, z, g);
        mesh(new THREE.ConeGeometry(0.95, 2, 8), std(0x7a2a8a, { flat: true }), x, 5 * s + 1, z, g);
        const r = mesh(new THREE.TorusGeometry(1.2, 0.05, 6, 24), trim, x, 3.4 * s, z, g);
        r.rotation.x = Math.PI / 2; r.userData.spin = 0.9;
      }
      for (const [x, z, s] of ringPositions(10 + sub * 3, 6.8, 9.5, 101)) {
        const c = mesh(new THREE.OctahedronGeometry(0.28 * s), std(0xffb3ee, { em: 0xff6ad5, ei: 0.9, flat: true }), x, 1.6 + s, z, g);
        c.userData.float = s; c.userData.spin = 1.2;
      }
      const rune = mesh(new THREE.RingGeometry(6.4, 6.7, 64), std(0xff6ad5, { em: 0xff3ac0, ei: 1.3 }), 0, 0.03, 0, g);
      rune.rotation.x = -Math.PI / 2; rune.receiveShadow = false; rune.userData.lava = true; rune.userData.spinZ = 0.1;
    },
  };

  /* ---------------------------- Parçacıklar ------------------------------ */
  function makeParticles(cfg) {
    if (particles) { fxGroup.remove(particles); particles.geometry.dispose(); particles.material.dispose(); }
    const n = cfg.count;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 22;
      pos[i * 3 + 1] = Math.random() * 7;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 22;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: cfg.color, size: cfg.type === 'snow' ? 0.08 : 0.06, transparent: true, opacity: 0.85, depthWrite: false, blending: cfg.type === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending });
    particles = new THREE.Points(geo, mat);
    particleType = cfg.type;
    fxGroup.add(particles);
  }
  function updateParticles(dt, t) {
    if (!particles) return;
    const a = particles.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      if (particleType === 'snow') { a[i + 1] -= dt * 0.8; a[i] += Math.sin(t + i) * dt * 0.2; if (a[i + 1] < 0) a[i + 1] = 7; }
      else if (particleType === 'ember') { a[i + 1] += dt * (0.6 + (i % 7) * 0.08); a[i] += Math.sin(t * 2 + i) * dt * 0.15; if (a[i + 1] > 7) a[i + 1] = 0; }
      else if (particleType === 'firefly') { a[i] += Math.sin(t * 0.7 + i) * dt * 0.3; a[i + 1] += Math.cos(t * 0.9 + i * 0.3) * dt * 0.2; a[i + 2] += Math.cos(t * 0.6 + i) * dt * 0.3; }
      else { a[i] += dt * 0.15; if (a[i] > 11) a[i] = -11; }
    }
    particles.geometry.attributes.position.needsUpdate = true;
    if (particleType === 'firefly') particles.material.opacity = 0.6 + Math.sin(t * 3) * 0.3;
  }

  /* ------------------------------ Kurulum -------------------------------- */
  function init(el, clickHandler) {
    THREE = window.THREE;
    if (!THREE) throw new Error('Three.js yüklenemedi.');
    container = el;
    onClick = clickHandler;
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if ('outputEncoding' in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
    el.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    root = new THREE.Group(); scene.add(root);
    boardGroup = new THREE.Group(); envGroup = new THREE.Group(); fxGroup = new THREE.Group();
    piecesGroup = new THREE.Group(); overlayGroup = new THREE.Group();
    root.add(boardGroup, envGroup, overlayGroup, piecesGroup, fxGroup);

    hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.7);
    scene.add(hemi);
    dirLight = new THREE.DirectionalLight(0xffffff, 1);
    dirLight.position.set(5, 10, 6);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    Object.assign(dirLight.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
    dirLight.shadow.bias = -0.0008;
    scene.add(dirLight);

    buildBoard();
    setupInput();
    const ro = new ResizeObserver(resize); ro.observe(el);
    resize();
    clock.last = performance.now();
    renderer.setAnimationLoop(loop);
  }

  function buildBoard() {
    const tileGeo = new THREE.BoxGeometry(1, 0.2, 1);
    const ovGeo = new THREE.PlaneGeometry(0.96, 0.96);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const sq = 'abcdefgh'[x] + (y + 1);
      const t = mesh(tileGeo, std(0xffffff, { r: 0.7 }), x - 3.5, -0.1, 3.5 - y, boardGroup);
      t.castShadow = false;
      t.userData = { sq, dark: (x + y) % 2 === 0 };
      tiles.push(t);
      const o = new THREE.Mesh(ovGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      o.rotation.x = -Math.PI / 2;
      o.position.set(x - 3.5, 0.012, 3.5 - y);
      o.userData.sq = sq;
      overlayGroup.add(o);
      overlays.push(o);
    }
    const border = mesh(new THREE.BoxGeometry(8.7, 0.32, 8.7), std(0x333333, { r: 0.5, m: 0.3 }), 0, -0.2, 0, boardGroup);
    border.name = 'border';
    const ground = mesh(new THREE.CircleGeometry(40, 48), std(0x222222, { r: 1 }), 0, -0.36, 0, boardGroup);
    ground.rotation.x = -Math.PI / 2; ground.name = 'ground'; ground.castShadow = false;
    // koordinat etiketleri (canvas dokusu — harici dosya yok)
    const lbl = (txt, x, z) => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const ctx = c.getContext('2d'); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 40px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 32, 34);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, -0.03, z); boardGroup.add(m);
    };
    for (let i = 0; i < 8; i++) { lbl('abcdefgh'[i], i - 3.5, 4.18); lbl(String(i + 1), -4.18, 3.5 - i); }
  }

  function setTheme(key, sub = 0) {
    const th = THEMES[key] || THEMES.classic;
    const dim = 1 - sub * 0.1;
    scene.background = new THREE.Color(th.bg);
    scene.fog = new THREE.FogExp2(th.fog, th.fogD * (1 + sub * 0.18));
    hemi.color.setHex(th.sky); hemi.groundColor.setHex(th.gnd); hemi.intensity = th.hemi * dim;
    dirLight.color.setHex(th.dir); dirLight.intensity = th.dirI * dim;
    dirLight.position.set(5 - sub * 3, 10, 6);
    for (const t of tiles) t.material.color.setHex(t.userData.dark ? th.dark : th.light);
    boardGroup.getObjectByName('border').material.color.setHex(th.border);
    boardGroup.getObjectByName('ground').material.color.setHex(th.ground);
    // ortamı yeniden kur
    flickers.length = 0;
    envGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    envGroup.clear();
    (PROPS[th.props] || (() => {}))(envGroup, sub);
    makeParticles({ ...th.particles, count: Math.round(th.particles.count * (1 + sub * 0.25)) });
  }

  function setHeroes(id) { heroId = HEROES[id] ? id : 'classic'; }

  /* ------------------------------ Taşlar --------------------------------- */
  function clearPieces() {
    for (const id in pieceMeshes) { piecesGroup.remove(pieceMeshes[id]); delete pieceMeshes[id]; }
  }
  function setupPieces(list) {
    clearPieces();
    for (const p of list) addPiece(p);
  }
  function addPiece(p) {
    const g = buildPiece(p);
    g.position.copy(sqToPos(p.sq));
    g.userData.sq = p.sq;
    piecesGroup.add(g);
    pieceMeshes[p.id] = g;
    return g;
  }
  function rebuildPiece(id, type) {
    const old = pieceMeshes[id]; if (!old) return;
    const p = { id, type, color: old.userData.color, sq: old.userData.sq };
    const shield = old.getObjectByName('shield');
    piecesGroup.remove(old);
    const g = addPiece(p);
    g.position.copy(old.position);
    if (shield) setShield(id, true);
    return g;
  }

  /* ---------------------------- Animasyonlar ----------------------------- */
  async function slide(g, toSq, ms = 420, jump = false) {
    const from = g.position.clone();
    const to = sqToPos(toSq);
    const dist = from.distanceTo(to);
    const h = jump ? 0.9 : Math.min(0.25, dist * 0.06);
    g.userData.sq = toSq;
    await tween(ms, (k) => {
      g.position.lerpVectors(from, to, k);
      g.position.y = Math.sin(k * Math.PI) * h;
    });
  }
  function approachPoint(fromV, toV, gap) {
    const d = toV.clone().sub(fromV);
    const len = d.length();
    return fromV.clone().add(d.multiplyScalar(Math.max(0, (len - gap) / len)));
  }
  async function lunge(g, targetV) {
    const start = g.position.clone();
    const dir = targetV.clone().sub(start).setY(0).normalize();
    await tween(110, (k) => { g.position.copy(start).addScaledVector(dir, -0.12 * k); g.rotation.x = -0.25 * k; }, ease.out);
    await tween(120, (k) => { g.position.copy(start).addScaledVector(dir, -0.12 + 0.42 * k); g.rotation.x = -0.25 + 0.55 * k; }, ease.in);
  }
  function flash(g, color = 0xffffff) {
    const mats = [];
    g.traverse((o) => { if (o.isMesh && o.material.emissive) { mats.push([o.material, o.material.emissive.getHex(), o.material.emissiveIntensity]); } });
    // malzemeler taş başına özel olduğundan güvenle değiştirilebilir
    for (const [m] of mats) { m.emissive.setHex(color); m.emissiveIntensity = 1.2; }
    return tween(160, () => {}).then(() => { for (const [m, e, i] of mats) { m.emissive.setHex(e); m.emissiveIntensity = i; } });
  }
  function shatter(pos, color, count = 22, crystal = false) {
    const mat = std(color, { tr: true, op: 1, flat: true, em: crystal ? color : 0x000000, ei: crystal ? 0.8 : 1 });
    for (let i = 0; i < count; i++) {
      const s = 0.05 + Math.random() * 0.08;
      const geo = crystal ? new THREE.TetrahedronGeometry(s) : new THREE.BoxGeometry(s, s, s);
      const m = mesh(geo, mat, pos.x + (Math.random() - 0.5) * 0.3, pos.y + 0.2 + Math.random() * 0.6, pos.z + (Math.random() - 0.5) * 0.3, fxGroup);
      debris.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 3.2, 1.5 + Math.random() * 2.6, (Math.random() - 0.5) * 3.2), life: 1.1, spin: Math.random() * 8 });
    }
  }
  function ring(pos, color, maxR = 1.2, ms = 500) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.28, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.05, pos.z); fxGroup.add(m);
    return tween(ms, (k) => { m.scale.setScalar(1 + k * maxR * 3); m.material.opacity = 0.9 * (1 - k); }, ease.out).then(() => { fxGroup.remove(m); m.geometry.dispose(); });
  }

  /** Engine.applyMove olayını oynatır */
  async function animateMove(ev) {
    const m = ev.move;
    const g = pieceMeshes[ev.moverId];
    if (!g) return;
    const jump = m.piece === 'n';
    const tasks = [];
    if (ev.captured) {
      const tg = pieceMeshes[ev.captured.id];
      const tv = sqToPos(ev.captured.sq);
      const stop = approachPoint(g.position.clone().setY(0), tv, 0.55);
      const from = g.position.clone();
      await tween(jump ? 420 : 340, (k) => { g.position.lerpVectors(from, stop, k); g.position.y = Math.sin(k * Math.PI) * (jump ? 0.8 : 0.15); });
      await lunge(g, tv);
      AC.Audio && AC.Audio.play('hit');
      if (tg) {
        await flash(tg, 0xff3a2a);
        const colorHex = (HEROES[heroId][tg.userData.color] || {}).main || 0x888888;
        shatter(tv, colorHex, 24);
        ring(tv, 0xff6a3a);
        piecesGroup.remove(tg);
        delete pieceMeshes[ev.captured.id];
      }
      AC.Audio && AC.Audio.play('capture');
      tasks.push(tween(150, (k) => { g.rotation.x = 0.3 * (1 - k); }));
      tasks.push(slide(g, m.to, 260));
    } else {
      tasks.push(slide(g, m.to, jump ? 480 : 400, jump));
    }
    if (ev.rook) { const rg = pieceMeshes[ev.rook.id]; if (rg) tasks.push(slide(rg, ev.rook.to, 420)); }
    await Promise.all(tasks);
    g.rotation.x = 0;
    if (ev.promoted) {
      const ng = rebuildPiece(ev.moverId, ev.promoted);
      ring(sqToPos(m.to), 0xfff07a, 1.4, 700);
      if (ng) await flash(ng, 0xfff07a);
    }
    AC.Audio && !ev.captured && AC.Audio.play('move');
  }

  /** Kristal Zırh: saldırı engellenir, kalkan kırılır, saldıran geri çekilir */
  async function animateShieldBlock(attackerId, fromSq, targetId) {
    const g = pieceMeshes[attackerId], tg = pieceMeshes[targetId];
    if (!g || !tg) return;
    const tv = tg.position.clone().setY(0);
    const home = sqToPos(fromSq);
    const stop = approachPoint(home, tv, 0.7);
    await tween(360, (k) => { g.position.lerpVectors(home, stop, k); g.position.y = Math.sin(k * Math.PI) * 0.2; });
    await lunge(g, tv);
    AC.Audio && AC.Audio.play('shield');
    const sh = tg.getObjectByName('shield');
    if (sh) {
      sh.material.opacity = 0.95;
      await tween(140, (k) => sh.scale.setScalar(1 + 0.25 * k));
      tg.remove(sh);
    }
    shatter(tv.clone().setY(0.2), 0x7fe3ff, 30, true);
    ring(tv, 0x7fe3ff, 1.6, 600);
    const hit = g.position.clone();
    await tween(420, (k) => {
      g.position.lerpVectors(hit, home, k);
      g.position.y = Math.sin(k * Math.PI) * 0.45;
      g.rotation.x = 0.55 * (1 - k) - 0.0;
      tg.position.x = tv.x + Math.sin(k * 40) * 0.04 * (1 - k);
    }, ease.out);
    g.rotation.x = 0;
    tg.position.copy(tv);
    g.userData.sq = fromSq;
  }

  async function spawnPiece(p) {
    const g = addPiece(p);
    const target = g.position.clone();
    g.position.y = -1.2;
    ring(target, 0xffa23a, 1.3, 700);
    shatter(target, 0xffb347, 14, true);
    await tween(650, (k) => { g.position.y = -1.2 + 1.2 * k; g.rotation.y = g.userData.baseRot + (1 - k) * Math.PI * 2; }, ease.out);
    g.rotation.y = g.userData.baseRot;
  }

  /* ---------------------------- Vurgular --------------------------------- */
  function overlay(sq) { return overlays.find((o) => o.userData.sq === sq); }
  function clearOverlays(kind) {
    for (const o of overlays) if (!kind || o.userData.kind === kind) { o.material.opacity = 0; o.userData.kind = null; }
  }
  function paint(sq, color, op, kind) {
    const o = overlay(sq); if (!o) return;
    if (o.userData.kind === 'check' && kind !== 'check') return;
    o.material.color.setHex(color); o.material.opacity = op; o.userData.kind = kind;
  }
  function setLastMove(from, to) {
    clearOverlays('last');
    if (from) { paint(from, 0xffe27a, 0.28, 'last'); paint(to, 0xffe27a, 0.38, 'last'); }
  }
  function setCheck(sq) {
    clearOverlays('check');
    if (sq) paint(sq, 0xff2a2a, 0.55, 'check');
  }
  function clearMarkers() { for (const m of markers) { overlayGroup.remove(m); m.geometry.dispose(); } markers = []; clearOverlays('sel'); }
  function showSelection(sq, targets, color = 0x6ae3ff) {
    clearMarkers();
    if (sq) paint(sq, color, 0.45, 'sel');
    for (const t of targets) {
      const occupied = !!pieceAtSq(t.sq);
      const geo = occupied ? new THREE.RingGeometry(0.36, 0.46, 32) : new THREE.CircleGeometry(0.13, 20);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: t.color || (occupied ? 0xff5a4a : color), transparent: true, opacity: 0.8, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      const p = sqToPos(t.sq); m.position.set(p.x, 0.02, p.z);
      overlayGroup.add(m); markers.push(m);
    }
  }
  function pieceAtSq(sq) { for (const id in pieceMeshes) if (pieceMeshes[id].userData.sq === sq) return pieceMeshes[id]; return null; }

  function setSeals(list) {
    for (const m of sealMeshes) fxGroup.remove(m);
    sealMeshes = [];
    for (const s of list) {
      const g = new THREE.Group();
      const p = sqToPos(s.sq); g.position.set(p.x, 0, p.z);
      const runeMat = new THREE.MeshBasicMaterial({ color: 0xb48cff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
      const r1 = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 6), runeMat); r1.rotation.x = -Math.PI / 2; r1.position.y = 0.03; g.add(r1);
      const r2 = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 3), runeMat); r2.rotation.x = -Math.PI / 2; r2.position.y = 0.035; g.add(r2);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.6, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0x8a5cff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      pillar.position.y = 0.8; g.add(pillar);
      g.userData = { seal: true, r1, r2, turns: s.turns };
      fxGroup.add(g); sealMeshes.push(g);
    }
  }

  function setShield(id, on) {
    const g = pieceMeshes[id]; if (!g) return;
    const old = g.getObjectByName('shield');
    if (old) g.remove(old);
    if (!on) return;
    const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshStandardMaterial({ color: 0x8fe8ff, emissive: 0x3ac8ff, emissiveIntensity: 0.5, transparent: true, opacity: 0.32, flatShading: true, depthWrite: false, roughness: 0.1, metalness: 0.2 }));
    sh.position.y = 0.5; sh.name = 'shield';
    g.add(sh);
  }

  function setArrows(list) {
    for (const m of arrowMeshes) { fxGroup.remove(m); }
    arrowMeshes = [];
    list.forEach((a, i) => {
      const from = sqToPos(a.from), to = sqToPos(a.to);
      const color = i === 0 ? 0xff3a6a : 0xffa23a;
      const mid = from.clone().lerp(to, 0.5); mid.y = 1.2 + from.distanceTo(to) * 0.12;
      const start = from.clone().setY(0.4), end = to.clone().setY(0.35);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, i === 0 ? 0.06 : 0.045, 8, false), mat);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 12), mat);
      const tan = curve.getTangent(1);
      head.position.copy(end);
      head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
      const g = new THREE.Group(); g.add(tube, head); g.userData.arrow = i;
      fxGroup.add(g); arrowMeshes.push(g);
    });
  }

  function setHint(sq) {
    if (hintMesh) { fxGroup.remove(hintMesh); hintMesh = null; }
    if (!sq) return;
    hintMesh = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.48, 32), new THREE.MeshBasicMaterial({ color: 0x7aff9a, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    hintMesh.rotation.x = -Math.PI / 2;
    const p = sqToPos(sq); hintMesh.position.set(p.x, 0.03, p.z);
    fxGroup.add(hintMesh);
  }

  function resetFx() { clearMarkers(); clearOverlays(); setSeals([]); setArrows([]); setHint(null); }

  /* ------------------------------ Girdi ---------------------------------- */
  function setupInput() {
    const ray = new THREE.Raycaster();
    const v = new THREE.Vector2();
    const el = renderer.domElement;
    let down = null, dragging = false;
    el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, az: cam.az, pol: cam.pol }; dragging = false; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!dragging && Math.hypot(dx, dy) > 6) dragging = true;
      if (dragging) {
        cam.az = down.az - dx * 0.006;
        cam.pol = Math.min(1.25, Math.max(0.35, down.pol - dy * 0.004));
      }
    });
    el.addEventListener('pointerup', (e) => {
      if (down && !dragging) {
        const r = el.getBoundingClientRect();
        v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(v, camera);
        const hits = ray.intersectObjects([...piecesGroup.children, ...tiles], true);
        for (const h of hits) {
          if (h.object.name === 'shield') continue;
          let sq = null;
          if (h.object.userData.pieceId) { const g = pieceMeshes[h.object.userData.pieceId]; sq = g && g.userData.sq; }
          else if (h.object.userData.sq) sq = h.object.userData.sq;
          if (sq) { onClick && onClick(sq); break; }
        }
      }
      down = null;
    });
    el.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = Math.min(20, Math.max(7, cam.dist + e.deltaY * 0.01)); }, { passive: false });
  }
  function resetCamera() { cam.az = 0; cam.pol = 0.88; }

  function resize() {
    if (!container) return;
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 56 : 42;
    camera.updateProjectionMatrix();
  }

  /* ------------------------------ Döngü ---------------------------------- */
  function loop(now) {
    const dt = Math.min(0.05, (now - clock.last) / 1000);
    clock.last = now; clock.t += dt;
    const t = clock.t;

    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      const k = Math.min(1, (now - tw.t0) / tw.ms);
      tw.fn(tw.e(k));
      if (k >= 1) { tweens.splice(i, 1); tw.res(); }
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.v.y -= 7 * dt;
      d.m.position.addScaledVector(d.v, dt);
      if (d.m.position.y < 0.04) { d.m.position.y = 0.04; d.v.y *= -0.3; d.v.x *= 0.7; d.v.z *= 0.7; }
      d.m.rotation.x += d.spin * dt; d.m.rotation.y += d.spin * dt;
      d.life -= dt;
      d.m.material.opacity = Math.max(0, Math.min(1, d.life * 1.5));
      if (d.life <= 0) { fxGroup.remove(d.m); d.m.geometry.dispose(); debris.splice(i, 1); }
    }
    // canlı detaylar
    for (const id in pieceMeshes) {
      const g = pieceMeshes[id];
      g.children.forEach((c) => {
        if (c.userData.pulse) c.scale.setScalar(1 + Math.sin(t * 3 + g.userData.phase) * 0.15);
        if (c.userData.wing) c.rotation.y = c.userData.wing * (0.5 + Math.sin(t * 2 + g.userData.phase) * 0.15);
        if (c.name === 'shield') { c.rotation.y += dt * 0.8; c.material.opacity = 0.26 + Math.sin(t * 3) * 0.06; }
      });
    }
    for (const s of sealMeshes) { s.userData.r1.rotation.z += dt * 0.8; s.userData.r2.rotation.z -= dt * 1.4; }
    for (const a of arrowMeshes) a.position.y = Math.sin(t * 3 + a.userData.arrow) * 0.05;
    if (hintMesh) hintMesh.material.opacity = 0.5 + Math.sin(t * 5) * 0.4;
    envGroup.children.forEach((o) => {
      if (o.userData.float) o.position.y = 1.6 + o.userData.float + Math.sin(t + o.userData.float * 5) * 0.2;
      if (o.userData.lava) o.material.emissiveIntensity = 1.2 + Math.sin(t * 2) * 0.3;
      if (o.userData.flag) o.rotation.y = Math.sin(t * 3 + o.position.x) * 0.3;
      if (o.userData.spin) o.rotation.y += dt * o.userData.spin;
      if (o.userData.spinZ) o.rotation.z += dt * o.userData.spinZ;
      if (o.userData.bob) o.position.y = o.userData.bob.base + Math.sin(t * 1.2 + o.userData.bob.ph) * 0.25;
    });
    for (const f of flickers) f.intensity = 1.2 + Math.sin(t * 9 + f.userData.flicker) * 0.25 + Math.sin(t * 23) * 0.1;
    updateParticles(dt, t);

    const p = cam.pol, d = cam.dist;
    camera.position.set(Math.sin(cam.az) * Math.sin(p) * d, Math.cos(p) * d + 0.5, Math.cos(cam.az) * Math.sin(p) * d);
    camera.lookAt(0, 0, 0.3);
    renderer.render(scene, camera);
  }

  /** Kahraman vitrini: lejyonun 3D taş grubunu döndürür (sahneye eklenmez) */
  function buildShowcase(hero, layout) {
    THREE = THREE || window.THREE;
    const prev = heroId;
    heroId = HEROES[hero] ? hero : 'classic';
    const g = new THREE.Group();
    try {
      for (const [type, color, x, z, ry, s] of layout) {
        const pc = buildPiece({ id: 'show-' + type + x, type, color });
        pc.position.set(x, 0, z);
        pc.rotation.y = ry;
        pc.scale.setScalar(s || 1);
        g.add(pc);
      }
    } finally { heroId = prev; }
    return g;
  }

  /** Test/denetim: her taşın sahnedeki karesi ve konumu */
  function pieceSquares() {
    const out = {};
    for (const id in pieceMeshes) { const g = pieceMeshes[id]; out[id] = { sq: g.userData.sq, x: +g.position.x.toFixed(2), z: +g.position.z.toFixed(2) }; }
    return out;
  }

  AC.Scene = {
    THEMES, HEROES, init, buildShowcase, pieceSquares, setTheme, setHeroes, setupPieces, addPiece, animateMove, animateShieldBlock, spawnPiece,
    showSelection, clearMarkers, setLastMove, setCheck, setSeals, setShield, setArrows, setHint, resetFx, resetCamera, wait, resize,
  };
})();
