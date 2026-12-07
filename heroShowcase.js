/* =========================================================================
 * heroShowcase.js — Kahramanlar kartlarındaki 3D vitrin
 *
 * Her kartta lejyonun gerçek oyun taşları (Şah, Vezir, At) resimdeki
 * kaidenin üzerinde durur. Parmakla/fareyle sürükleyince kendi etrafında
 * döner, bırakınca ataletle yavaşlar, boştayken kendiliğinden yavaşça döner.
 *
 * Tek bir paylaşımlı WebGL çizici kullanılır: her kart için sahne çizilip
 * kartın 2D tuvaline kopyalanır (telefonlarda WebGL bağlam sınırına takılmaz).
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});

  // [tip, renk, x, z, dönüş, ölçek] — taşlar kameraya (+Z) bakar
  const LAYOUT = [
    ['q', 'w', -0.62, -0.42, 0.45, 1.0],
    ['n', 'w', 0.64, -0.40, -0.55, 1.0],
    ['k', 'w', 0, 0.12, 0, 1.22],
  ];
  // lejyona göre arka (kenar) ışık rengi
  const RIM = { classic: 0xffd58a, ember: 0xff6a2a, frost: 0x7fe3ff, arcane: 0xc77dff };

  let renderer = null, failed = false;
  function getRenderer() {
    if (renderer || failed) return renderer;
    try {
      const T = window.THREE;
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setClearColor(0x000000, 0);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      if ('outputEncoding' in renderer) renderer.outputEncoding = T.sRGBEncoding;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.82;
    } catch (e) { console.warn('Vitrin WebGL açılamadı', e); failed = true; renderer = null; }
    return renderer;
  }

  function contactShadow(T) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.6, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const m = new T.Mesh(new T.PlaneGeometry(2.9, 1.7), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.005;
    return m;
  }

  function makeView(canvas, hero) {
    const T = window.THREE;
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(23, 1, 0.1, 50);
    cam.position.set(0, 1.55, 6.1);
    cam.lookAt(0, 0.62, 0);
    scene.add(new T.HemisphereLight(0xfff4e0, 0x1a1420, 0.5));
    const key = new T.DirectionalLight(0xfff0d8, 1.0);
    key.position.set(2.2, 4, 3.2); key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 });
    scene.add(key);
    const rim = new T.DirectionalLight(RIM[hero] || 0xffffff, 1.6);
    rim.position.set(-2.5, 2.2, -3); scene.add(rim);
    const fill = new T.PointLight(RIM[hero] || 0xffffff, 0.6, 8);
    fill.position.set(0, 0.4, 2.2); scene.add(fill);

    const spin = new T.Group();
    spin.add(AC.Scene.buildShowcase(hero, LAYOUT));
    spin.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    // gölgeyi alan görünmez zemin
    const floor = new T.Mesh(new T.PlaneGeometry(6, 6), new T.ShadowMaterial({ opacity: 0.35 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    scene.add(floor, contactShadow(T), spin);

    const v = { canvas, ctx: canvas.getContext('2d'), scene, cam, spin, rot: -0.35, vel: 0, drag: false, lastX: 0, idle: 0 };
    spin.rotation.y = v.rot;

    canvas.addEventListener('pointerdown', (e) => {
      v.drag = true; v.lastX = e.clientX; v.vel = 0;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('grab');
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!v.drag) return;
      const dx = e.clientX - v.lastX; v.lastX = e.clientX;
      v.vel = dx * 0.013; v.rot += v.vel; v.idle = 0;
    });
    const up = () => { v.drag = false; canvas.classList.remove('grab'); };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('lostpointercapture', up);
    return v;
  }

  function disposeView(v) {
    v.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) for (const m of [].concat(o.material)) { if (m.map) m.map.dispose(); m.dispose(); }
    });
  }

  let views = [], raf = 0;
  function frame() {
    raf = 0;
    if (!views.length || !views[0].canvas.isConnected) { stop(); return; }
    const R = getRenderer(); if (!R) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const t = performance.now() / 1000;
    for (const v of views) {
      const w = Math.round(v.canvas.clientWidth * dpr), h = Math.round(v.canvas.clientHeight * dpr);
      if (!w || !h) continue;
      if (v.canvas.width !== w || v.canvas.height !== h) { v.canvas.width = w; v.canvas.height = h; }
      if (!v.drag) {
        v.vel *= 0.94;
        if (Math.abs(v.vel) < 0.002) { v.idle++; v.vel = 0; }
        v.rot += v.vel + (v.idle > 40 ? 0.0045 : 0);
      }
      v.spin.rotation.y = v.rot;
      v.spin.position.y = Math.sin(t * 1.6 + v.rot) * 0.012;
      const size = R.getSize(new window.THREE.Vector2());
      if (size.x !== w || size.y !== h) R.setSize(w, h, false);
      v.cam.aspect = w / h; v.cam.updateProjectionMatrix();
      R.render(v.scene, v.cam);
      v.ctx.clearRect(0, 0, w, h);
      v.ctx.drawImage(R.domElement, 0, 0, w, h);
    }
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    views.forEach(disposeView);
    views = [];
  }

  /** cards: [{canvas, hero}] — modal her açıldığında yeniden kurulur */
  function mount(cards) {
    stop();
    if (!window.THREE || !AC.Scene || !AC.Scene.buildShowcase || !getRenderer()) return false;
    try { views = cards.map((c) => makeView(c.canvas, c.hero)); }
    catch (e) { console.warn('Vitrin kurulamadı', e); stop(); return false; }
    raf = requestAnimationFrame(frame);
    return true;
  }

  AC.Showcase = { mount, stop };
})();
