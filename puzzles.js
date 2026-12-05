/* =========================================================================
 * puzzles.js — Aşamalı taktik bulmacaları (Kolay → Orta → Zor)
 *
 * Tüm çözümler chess.js ile doğrulanmıştır (her hat zorunlu matla biter).
 * Kontrol kuralı:
 *   - Doğrudan mat eden her hamle kabul edilir.
 *   - Kalan mat ≤ 2 ise alternatif hamleler motorla doğrulanır.
 *   - Aksi halde kayıtlı çözüm hamlesi beklenir.
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});

  const LIST = [
    { id: 'e1', tier: 'Kolay', title: 'Arka Sıra',        mate: 1, fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', line: ['a1a8'], reward: { gold: 20, potions: 1 } },
    { id: 'e2', tier: 'Kolay', title: 'Çoban Matı',       mate: 1, fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', line: ['h5f7'], reward: { gold: 20, potions: 1 } },
    { id: 'e3', tier: 'Kolay', title: 'Boğulmuş Kral',    mate: 1, fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', line: ['g5f7'], reward: { gold: 25, potions: 1 } },
    { id: 'e4', tier: 'Kolay', title: 'Arap Matı',        mate: 1, fen: '7k/7p/5N2/8/8/8/8/6RK w - - 0 1', line: ['g1g8'], reward: { gold: 25, potions: 1 } },
    { id: 'm1', tier: 'Orta',  title: 'Katlanmış Kaleler', mate: 2, fen: '2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1', line: ['e2e8', 'c8e8', 'e1e8'], reward: { gold: 40, potions: 1 } },
    { id: 'm2', tier: 'Orta',  title: 'Philidor Kurbanı', mate: 2, fen: 'r6k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1', line: ['b3g8', 'a8g8', 'h6f7'], reward: { gold: 45, potions: 1 } },
    { id: 'm3', tier: 'Orta',  title: 'Merdiven',         mate: 2, fen: '7k/8/8/8/8/8/R7/1R4K1 w - - 0 1', line: ['a2a7', 'h8g8', 'b1b8'], reward: { gold: 40, potions: 1 } },
    { id: 'm4', tier: 'Orta',  title: 'Vezir ve Şah',     mate: 2, fen: 'k7/8/2K5/8/8/8/8/6Q1 w - - 0 1', line: ['c6b6', 'a8b8', 'g1g8'], reward: { gold: 45, potions: 1 } },
    { id: 'h1', tier: 'Zor',   title: 'Uzun Merdiven',    mate: 3, fen: '8/7k/8/8/8/8/R7/1R4K1 w - - 0 1', line: ['a2a6', 'h7g8', 'a6a7', 'g8h8', 'b1b8'], reward: { gold: 80, potions: 2 } },
    { id: 'h2', tier: 'Zor',   title: 'Kenar Kapanı',     mate: 3, fen: '8/8/7k/8/8/8/R7/1R4K1 w - - 0 1', line: ['a2g2', 'h6h7', 'b1b3', 'h7h8', 'b3h3'], reward: { gold: 90, potions: 2 } },
  ];

  const byId = (id) => LIST.find((p) => p.id === id);
  const isUnlocked = (i) => i === 0 || !!AC.State.profile.puzzles.solved[LIST[i - 1].id];

  /** Aktif bulmaca oturumu */
  function createRun(puzzle) {
    return { puzzle, step: 0, movesLeft: puzzle.mate, mistakes: 0, hintUsed: false, offBook: false };
  }

  /**
   * Oyuncu hamlesinden SONRA çağrılır (hamle Engine'e uygulanmış durumda).
   * @returns {{status:'solved'|'continue'|'wrong', reply?:{from,to,promotion}}}
   */
  function judge(run, uci) {
    const E = AC.Engine;
    const res = E.result();
    if (res && res.type === 'checkmate' && res.winner === 'w') return { status: 'solved' };
    if (run.movesLeft <= 1) return { status: 'wrong' };

    const expected = run.puzzle.line[run.step];
    let ok = !run.offBook && uci === expected;
    let reply = null;
    if (ok) {
      const r = run.puzzle.line[run.step + 1];
      reply = { from: r.slice(0, 2), to: r.slice(2, 4), promotion: r[4] };
    } else if (run.movesLeft - 1 <= 2) {
      // Alternatif çözüm: rakibin her savunmasına karşı mat devam ediyor mu?
      const g = new window.Chess(E.fen());
      const api = E.util.api;
      const replies = api.moves(g);
      ok = replies.length > 0;
      let worst = null;
      for (const r of replies) {
        g.move(r);
        const m = E.mateIn(g.fen(), run.movesLeft - 1);
        g.undo();
        if (!m) { ok = false; break; }
        worst = worst || r;
      }
      if (ok) { reply = { from: worst.from, to: worst.to, promotion: worst.promotion }; run.offBook = true; }
    }
    if (!ok) return { status: 'wrong' };
    run.step += 2;
    run.movesLeft -= 1;
    return { status: 'continue', reply };
  }

  /** İpucu: kayıtlı çözümün başlangıç karesi (yoldan çıkıldıysa motor çözümü) */
  function hint(run) {
    if (!run.offBook) return run.puzzle.line[run.step].slice(0, 2);
    const m = AC.Engine.mateIn(AC.Engine.fen(), Math.min(run.movesLeft, 2));
    return m ? m.from : null;
  }

  AC.Puzzles = { LIST, byId, isUnlocked, createRun, judge, hint };
})();
