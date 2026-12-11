/* =========================================================================
 * abilities.js — Arena yetenekleri: kurallar, sınırlar, bekleme süreleri
 *
 * Denge ilkeleri:
 *  - Yetenekler YALNIZCA Arena Seferi'nde açıktır (Klasik/Bulmaca'da kapalı).
 *  - Her tur en fazla 1 yetenek. Her kullanım 1 iksir harcar.
 *  - Hiçbir yetenek doğrudan taş yok etmez.
 *  - Bir "tur" = oyuncunun bir hamle sırası. Bekleme süreleri ve mühür
 *    süreleri oyuncu turunun başında azalır.
 *  - Mühürler bir tarafı hamlesiz bırakırsa (kilitlenme) tümü kırılır;
 *    böylece mühür asla mat/pat üretmez.
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});

  const DEFS = {
    double:   { name: 'Çift Hamle',    icon: '⚡', uses: 1, cooldown: 0, potion: 1,
                desc: 'Art arda 2 hamle. İlk hamle taş alamaz, hiçbir hamle şah çekemez.' },
    seal:     { name: 'Kare Mührü',    icon: '🔒', uses: 2, cooldown: 4, duration: 3, potion: 1,
                desc: 'Boş bir kareyi 3 tur boyunca geçişe ve yerleşmeye kapatır (iki taraf için).' },
    shield:   { name: 'Kristal Zırh',  icon: '💠', uses: 2, cooldown: 3, potion: 1,
                desc: 'Dost taşa kalkan. Rakip saldırısını bir kez engeller; rakibin turu yanar.' },
    rebirth:  { name: 'Yeniden Doğuş', icon: '🔥', uses: 1, cooldown: 5, potion: 1,
                desc: 'Alınmış bir taşını (Vezir hariç) boşsa başlangıç karesine geri getirir.' },
    prophecy: { name: 'Kehanet',       icon: '👁', uses: 2, cooldown: 3, potion: 1,
                desc: 'Rakibin sıradaki en güçlü 2 hamlesini oklarla gösterir.' },
  };

  /** Yükseltme etkileri: kullanım hakkı DEĞİŞMEZ (denge), sadece bekleme/süre */
  const UPGRADES = {
    double:   null, // sabit: 1 hak, bekleme yok
    seal:     { label: (l) => `Bekleme ${DEFS.seal.cooldown - l} tur · Süre ${DEFS.seal.duration + (l >= 2 ? 1 : 0)} tur`, cost: [150, 320] },
    shield:   { label: (l) => `Bekleme ${DEFS.shield.cooldown - l} tur`, cost: [140, 300] },
    rebirth:  { label: (l) => `Bekleme ${DEFS.rebirth.cooldown - l} tur`, cost: [160, 340] },
    prophecy: { label: (l) => `Bekleme ${DEFS.prophecy.cooldown - l} tur`, cost: [120, 260] },
  };

  function config(id) {
    const d = DEFS[id];
    const lvl = (AC.State.profile.upgrades[id] | 0);
    const c = { ...d, level: lvl };
    if (id !== 'double') c.cooldown = Math.max(1, d.cooldown - lvl);
    if (id === 'seal') c.duration = d.duration + (lvl >= 2 ? 1 : 0);
    return c;
  }

  function createMatchState() {
    const uses = {}, cd = {};
    for (const id of Object.keys(DEFS)) { uses[id] = DEFS[id].uses; cd[id] = 0; }
    return {
      uses, cd,
      seals: [],          // [{sq, turns}]
      shields: {},        // pieceId -> true
      pendingDouble: 0,   // 0 | 1 (ilk hamle bekleniyor) | 2 (ikinci hamle bekleniyor)
      usedThisTurn: false,
      targeting: null,    // 'seal' | 'shield' | 'rebirth' | 'double'
      prophecy: null,     // [{from,to}]
      captured: { w: [], b: [] }, // alınmış taşlar (renk = taşın rengi)
    };
  }

  /** Oyuncu turu başında: beklemeler ve mühürler azalır */
  function onPlayerTurnStart(M) {
    for (const id in M.cd) if (M.cd[id] > 0) M.cd[id]--;
    M.seals.forEach((s) => s.turns--);
    const expired = M.seals.filter((s) => s.turns <= 0).map((s) => s.sq);
    M.seals = M.seals.filter((s) => s.turns > 0);
    M.usedThisTurn = false;
    M.prophecy = null;
    return expired;
  }

  function canUse(M, id, ctx) {
    const c = config(id);
    if (ctx.mode !== 'arena') return { ok: false, reason: 'Yetenekler sadece Arena modunda.' };
    if (!ctx.playerTurn) return { ok: false, reason: 'Sıra sende değil.' };
    if (M.usedThisTurn) return { ok: false, reason: 'Bu tur zaten bir yetenek kullandın.' };
    if (M.uses[id] <= 0) return { ok: false, reason: 'Bu maçtaki hakkın bitti.' };
    if (M.cd[id] > 0) return { ok: false, reason: `Bekleme: ${M.cd[id]} tur.` };
    if (AC.State.profile.potions < c.potion) return { ok: false, reason: 'Yeterli iksir yok.' };
    if (id === 'prophecy' && AC.Engine.inCheck()) return { ok: false, reason: 'Şah altındayken kehanet görülemez.' };
    if (id === 'double') {
      if (AC.Engine.inCheck()) return { ok: false, reason: 'Şah altındayken kullanılamaz.' };
      const first = AC.Engine.legalMoves(playerFilter({ ...M, pendingDouble: 1 }));
      if (!first.length) return { ok: false, reason: 'Uygun ilk hamle yok.' };
    }
    if (id === 'rebirth' && !rebirthCandidates(M, ctx.playerColor).length)
      return { ok: false, reason: 'Geri getirilebilecek taş yok (başlangıç karesi dolu olabilir).' };
    return { ok: true };
  }

  /** Yetenek bedelini öder: hak, bekleme, iksir */
  function consume(M, id) {
    const c = config(id);
    M.uses[id]--;
    M.cd[id] = c.cooldown;
    M.usedThisTurn = true;
    AC.State.spendPotion(c.potion);
  }

  /* ----------------------------- Filtreler ------------------------------ */
  function sealFilter(seals) {
    if (!seals.length) return null;
    const blocked = new Set(seals.map((s) => s.sq));
    return (moves) => moves.filter((m) => !AC.Engine.util.pathSquares(m).some((sq) => blocked.has(sq)));
  }

  /** Oyuncu hamle filtresi: mühür + çift hamle kısıtları */
  function playerFilter(M) {
    const sf = sealFilter(M.seals);
    return (moves, game) => {
      let ms = sf ? sf(moves) : moves;
      if (M.pendingDouble) {
        const base = ms;
        ms = ms.filter((m) => {
          if (M.pendingDouble === 1 && m.captured) return false;
          game.move(m);
          const chk = AC.Engine.util.api.inCheck(game);
          game.undo();
          return !chk;
        });
        if (M.pendingDouble === 2 && !ms.length) ms = base; // güvenlik: ikinci hamle zorunlu kalırsa serbest
      }
      return ms;
    };
  }

  /** AI arama filtresi: mühürler her derinlikte geçerli */
  function aiFilter(M) { return sealFilter(M.seals); }

  /** AI kök filtresi: şah altındaysa kalkanlı taşı almaya çalışmaz */
  function aiRootFilter(M) {
    return (moves, game) => {
      if (!AC.Engine.util.api.inCheck(game)) return moves;
      return moves.filter((m) => {
        if (!m.captured) return true;
        const capSq = m.flags.includes('e') ? m.to[0] + m.from[1] : m.to;
        const p = AC.Engine.pieceAt(capSq);
        return !(p && M.shields[p.id]);
      });
    };
  }

  function isShieldedCapture(M, move) {
    if (!move.captured) return null;
    const capSq = move.flags.includes('e') ? move.to[0] + move.from[1] : move.to;
    const p = AC.Engine.pieceAt(capSq);
    return p && M.shields[p.id] ? p : null;
  }

  function rebirthCandidates(M, color) {
    return M.captured[color].filter((p) => p.type !== 'q' && p.type !== 'k' && !AC.Engine.pieceAt(p.home));
  }

  /* ------------------- Rakip büyüleri (Sihir Diyarı) ------------------- */
  // Rakip iksir harcamaz; her büyünün maç başına hakkı ve AI turu cinsinden
  // beklemesi vardır. Bir AI turunda en fazla bir büyü yapılır.
  const ENEMY = {
    shield:  { uses: 2, cooldown: 3 },
    seal:    { uses: 2, cooldown: 3, duration: 3 },
    double:  { uses: 1, cooldown: 0, minTurn: 5, chance: 0.35 },
    rebirth: { uses: 1, cooldown: 5 },
  };
  /** Bölgenin büyü listesiyle rakip durumu. sub: bölgedeki aşama (0..2) */
  function createEnemyState(spells, sub) {
    if (!spells || !spells.length) return null;
    const uses = {}, cd = {};
    for (const id of spells) { uses[id] = Math.max(1, ENEMY[id].uses - (sub === 0 ? 1 : 0)); cd[id] = 0; }
    return { spells: spells.slice(), uses, cd, turn: 0, log: [] };
  }
  /** AI turu başında: beklemeler azalır */
  function onEnemyTurnStart(E) {
    E.turn++;
    for (const id in E.cd) if (E.cd[id] > 0) E.cd[id]--;
  }
  const enemyReady = (E, id) => !!E && E.spells.includes(id) && E.uses[id] > 0 && E.cd[id] === 0;
  function enemyConsume(E, id) { E.uses[id]--; E.cd[id] = ENEMY[id].cooldown; }

  AC.Abilities = {
    DEFS, UPGRADES, config, createMatchState, onPlayerTurnStart, canUse, consume,
    sealFilter, playerFilter, aiFilter, aiRootFilter, isShieldedCapture, rebirthCandidates,
    ENEMY, createEnemyState, onEnemyTurnStart, enemyReady, enemyConsume,
  };
})();
