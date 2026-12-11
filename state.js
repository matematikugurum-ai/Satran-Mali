/* =========================================================================
 * state.js — Shahrune merkezi durum (single source of truth)
 *
 * İki ayrı katman vardır ve birbirine asla karışmaz:
 *   1) profile  : Kalıcı oyuncu verisi (altın, iksir, ilerleme, yükseltmeler).
 *                 YALNIZCA bu katman localStorage'a yazılır / JSON'a yedeklenir.
 *   2) session  : Ekran, mod ve aktif maçın türetilmiş (snapshot) bilgileri.
 *                 Kalıcı değildir. chess.js örneği Engine içinde yaşar;
 *                 burada sadece FEN/hamle listesi gibi okunur kopyalar tutulur.
 *
 * Böylece chess.js durumu ile kayıt yapısı birbirini bozamaz:
 *   - Kaydetme, maç durumunu serileştirmez.
 *   - Yedek yükleme, devam eden maçı değiştirmez (sadece profile'ı değiştirir).
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});

  const STORAGE_KEY = 'shahrune.profile.v1';
  const LEGACY_STORAGE_KEYS = ['arenaChess.profile.v1']; // eski ad: mevcut ilerleme kaybolmasın
  const APP_SIGNATURE = 'shahrune';
  const LEGACY_SIGNATURES = ['arena-chess']; // eski yedekler yüklenebilsin
  const SCHEMA_VERSION = 1;

  const ABILITY_IDS = ['double', 'seal', 'shield', 'rebirth', 'prophecy'];
  const HERO_IDS = ['classic', 'ember', 'frost', 'arcane'];
  const MAX_UPGRADE = 2;
  const MAX_STAGE_INDEX = 29; // 2 sefer × 5 bölge × 3 aşama

  function defaultProfile() {
    return {
      gold: 100,
      potions: 5,
      settings: { sound: true },
      campaign: { unlocked: 0, completed: {} }, // unlocked: açılmış en yüksek aşama indeksi
      puzzles: { solved: {} },
      upgrades: { double: 0, seal: 0, shield: 0, rebirth: 0, prophecy: 0 },
      heroes: { owned: ['classic'], active: 'classic' },
      stats: { wins: 0, losses: 0, draws: 0 },
    };
  }

  /* ----------------------------- Doğrulama ------------------------------ */
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const toInt = (v, min, max, fallback) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
    return Math.min(max, Math.max(min, Math.floor(v)));
  };
  const safeKey = (k) => typeof k === 'string' && /^[a-z0-9_-]{1,24}$/i.test(k);

  /**
   * Ham bir nesneyi profil şemasına göre temizler.
   * Eksik alanlar varsayılanla doldurulur, bilinmeyen alanlar atılır,
   * tipi bozuk alanlar uyarı listesine yazılır.
   */
  function sanitizeProfile(raw) {
    const d = defaultProfile();
    const warnings = [];
    if (!isObj(raw)) throw new Error('Profil bir nesne değil.');

    const num = (val, min, max, def, label) => {
      if (val === undefined) { warnings.push(`${label} eksik, varsayılan kullanıldı.`); return def; }
      const r = toInt(val, min, max, NaN);
      if (Number.isNaN(r)) { warnings.push(`${label} geçersiz, varsayılan kullanıldı.`); return def; }
      return r;
    };

    const p = {};
    p.gold = num(raw.gold, 0, 1e9, d.gold, 'Altın');
    p.potions = num(raw.potions, 0, 9999, d.potions, 'İksir');

    p.settings = { sound: isObj(raw.settings) && typeof raw.settings.sound === 'boolean' ? raw.settings.sound : d.settings.sound };

    const c = isObj(raw.campaign) ? raw.campaign : {};
    p.campaign = { unlocked: num(c.unlocked, 0, MAX_STAGE_INDEX, 0, 'Sefer ilerlemesi'), completed: {} };
    if (isObj(c.completed)) {
      for (const k of Object.keys(c.completed)) if (/^s\d{1,2}$/.test(k) && c.completed[k] === true) p.campaign.completed[k] = true;
    }

    p.puzzles = { solved: {} };
    if (isObj(raw.puzzles) && isObj(raw.puzzles.solved)) {
      for (const k of Object.keys(raw.puzzles.solved)) if (safeKey(k) && raw.puzzles.solved[k] === true) p.puzzles.solved[k] = true;
    }

    p.upgrades = {};
    const u = isObj(raw.upgrades) ? raw.upgrades : {};
    for (const id of ABILITY_IDS) p.upgrades[id] = toInt(u[id], 0, MAX_UPGRADE, 0);

    const h = isObj(raw.heroes) ? raw.heroes : {};
    const owned = Array.isArray(h.owned) ? h.owned.filter((x) => HERO_IDS.includes(x)) : [];
    if (!owned.includes('classic')) owned.unshift('classic');
    p.heroes = { owned: [...new Set(owned)], active: owned.includes(h.active) ? h.active : 'classic' };

    const s = isObj(raw.stats) ? raw.stats : {};
    p.stats = { wins: toInt(s.wins, 0, 1e7, 0), losses: toInt(s.losses, 0, 1e7, 0), draws: toInt(s.draws, 0, 1e7, 0) };

    return { profile: p, warnings };
  }

  /* ----------------------------- Store ---------------------------------- */
  const listeners = new Set();

  const State = {
    SCHEMA_VERSION,
    ABILITY_IDS,
    HERO_IDS,
    MAX_UPGRADE,
    profile: defaultProfile(),
    session: {
      screen: 'home',      // home | map | game
      mode: null,          // classic | puzzle | arena
      stageIndex: null,
      puzzleId: null,
      difficulty: 2,
      match: null,         // Engine'den gelen salt-okunur snapshot (fen, san listesi, sıra)
    },

    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    emit(reason) { for (const fn of listeners) { try { fn(reason, State); } catch (e) { console.error(e); } } },

    /* ---- kalıcılık ---- */
    load() {
      try {
        let txt = localStorage.getItem(STORAGE_KEY);
        for (const k of LEGACY_STORAGE_KEYS) if (!txt) txt = localStorage.getItem(k);
        if (!txt) return;
        const obj = JSON.parse(txt);
        this.profile = sanitizeProfile(obj).profile;
      } catch (e) {
        console.warn('Kayıt okunamadı, varsayılan profil kullanılıyor.', e);
        this.profile = defaultProfile();
      }
      this.emit('load');
    },
    save() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile)); }
      catch (e) { console.warn('localStorage yazılamadı', e); }
    },
    /** Profil üzerinde atomik değişiklik: mutate → kaydet → bildir */
    update(mutator, reason = 'profile') {
      mutator(this.profile);
      this.save();
      this.emit(reason);
    },

    /* ---- yedekleme ---- */
    exportJSON() {
      return JSON.stringify({
        app: APP_SIGNATURE,
        version: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        profile: this.profile,
      }, null, 2);
    },
    /** @returns {{ok:boolean, error?:string, warnings?:string[]}} */
    importJSON(text) {
      let data;
      try {
        if (typeof text !== 'string' || text.length > 512 * 1024) throw new Error('Dosya çok büyük veya okunamadı.');
        data = JSON.parse(text);
      } catch (e) {
        return { ok: false, error: 'Geçersiz JSON: ' + e.message };
      }
      try {
        if (!isObj(data)) throw new Error('Kök öğe nesne değil.');
        if (data.app !== APP_SIGNATURE && !LEGACY_SIGNATURES.includes(data.app)) throw new Error('Bu dosya bir Shahrune yedeği değil.');
        if (typeof data.version !== 'number' || data.version > SCHEMA_VERSION) throw new Error('Desteklenmeyen yedek sürümü.');
        if (!isObj(data.profile)) throw new Error('Yedekte profil verisi yok.');
        const { profile, warnings } = sanitizeProfile(data.profile);
        this.profile = profile;   // devam eden maça dokunulmaz
        this.save();
        this.emit('import');
        return { ok: true, warnings };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    },
    reset() { this.profile = defaultProfile(); this.save(); this.emit('reset'); },

    /* ---- ekonomi yardımcıları ---- */
    addReward(gold, potions) {
      this.update((p) => { p.gold += gold | 0; p.potions += potions | 0; }, 'reward');
    },
    spendGold(n) {
      if (this.profile.gold < n) return false;
      this.update((p) => { p.gold -= n; }, 'spend');
      return true;
    },
    spendPotion(n = 1) {
      if (this.profile.potions < n) return false;
      this.update((p) => { p.potions -= n; }, 'spend');
      return true;
    },

    /* ---- oturum (kalıcı değil) ---- */
    setSession(patch, reason = 'session') {
      Object.assign(this.session, patch);
      this.emit(reason);
    },
    setMatchSnapshot(snap) {
      this.session.match = snap;
      this.emit('match');
    },
  };

  AC.State = State;
  AC._sanitizeProfile = sanitizeProfile; // test amaçlı
})();
