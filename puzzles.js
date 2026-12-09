/* =========================================================================
 * puzzles.js — 3 seviyeli taktik bulmacaları (30 bulmaca)
 *
 * Tüm çözümler chess.js ile doğrulanmıştır (her hat zorunlu matla biter).
 * Kontrol kuralı:
 *   - Doğrudan mat eden her hamle kabul edilir.
 *   - Diğer hamleler hızlı motorla doğrulanır: rakibin her savunmasına karşı
 *     kalan hamlede zorunlu mat sürüyorsa alternatif çözüm de kabul edilir.
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});

  const LEVELS = {
    1: { name: 'Çırak', desc: 'Temel mat kalıpları: arka sıra, boğulmuş kral, merdiven.' },
    2: { name: 'Usta', desc: 'Kalabalık tahtada 2 hamlede mat: kurban ve sessiz hamleler.' },
    3: { name: 'Büyükusta', desc: 'Gerçek oyun pozisyonlarında 3 hamlede mat.' },
  };

  const LIST = [
    { id: 'e1', tier: 'Seviye 1', level: 1, title: 'Arka Sıra',        mate: 1, fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', line: ['a1a8'], reward: { gold: 20, potions: 1 } },
    { id: 'e2', tier: 'Seviye 1', level: 1, title: 'Çoban Matı',       mate: 1, fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', line: ['h5f7'], reward: { gold: 20, potions: 1 } },
    { id: 'e3', tier: 'Seviye 1', level: 1, title: 'Boğulmuş Kral',    mate: 1, fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', line: ['g5f7'], reward: { gold: 25, potions: 1 } },
    { id: 'e4', tier: 'Seviye 1', level: 1, title: 'Arap Matı',        mate: 1, fen: '7k/7p/5N2/8/8/8/8/6RK w - - 0 1', line: ['g1g8'], reward: { gold: 25, potions: 1 } },
    { id: 'm1', tier: 'Seviye 1', level: 1, title: 'Katlanmış Kaleler', mate: 2, fen: '2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1', line: ['e2e8', 'c8e8', 'e1e8'], reward: { gold: 40, potions: 1 } },
    { id: 'm2', tier: 'Seviye 1', level: 1, title: 'Philidor Kurbanı', mate: 2, fen: 'r6k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1', line: ['b3g8', 'a8g8', 'h6f7'], reward: { gold: 45, potions: 1 } },
    { id: 'm3', tier: 'Seviye 1', level: 1, title: 'Merdiven',         mate: 2, fen: '7k/8/8/8/8/8/R7/1R4K1 w - - 0 1', line: ['a2a7', 'h8g8', 'b1b8'], reward: { gold: 40, potions: 1 } },
    { id: 'm4', tier: 'Seviye 1', level: 1, title: 'Vezir ve Şah',     mate: 2, fen: 'k7/8/2K5/8/8/8/8/6Q1 w - - 0 1', line: ['c6b6', 'a8b8', 'g1g8'], reward: { gold: 45, potions: 1 } },
    { id: 'h1', tier: 'Seviye 1', level: 1, title: 'Uzun Merdiven',    mate: 3, fen: '8/7k/8/8/8/8/R7/1R4K1 w - - 0 1', line: ['a2a6', 'h7g8', 'a6a7', 'g8h8', 'b1b8'], reward: { gold: 80, potions: 2 } },
    { id: 'h2', tier: 'Seviye 1', level: 1, title: 'Kenar Kapanı',     mate: 3, fen: '8/8/7k/8/8/8/R7/1R4K1 w - - 0 1', line: ['a2g2', 'h6h7', 'b1b3', 'h7h8', 'b3h3'], reward: { gold: 90, potions: 2 } },
    // Seviye 2–3: motor oyunlarından çıkarılan, tek anahtar hamleli gerçek pozisyonlar
    { id: 'l2-1', tier: 'Seviye 2', level: 2, title: 'Sessiz At', mate: 2, fen: 'r4rk1/pbp2p2/1p1b1pnQ/7p/3N4/1P1N2P1/q1PR1P1P/4RBK1 w - - 0 1', line: ['d4f5', 'a8b8', 'h6g7'], reward: { gold: 58, potions: 1 } },
    { id: 'l2-2', tier: 'Seviye 2', level: 2, title: 'Kale Kurbanı', mate: 2, fen: '2r4k/pp3ppr/1n5p/5P2/P1pR1P2/7P/1PP5/2BR1K2 w - - 0 1', line: ['d4d8', 'c8d8', 'd1d8'], reward: { gold: 61, potions: 1 } },
    { id: 'l2-3', tier: 'Seviye 2', level: 2, title: 'Arka Sıra Baskını', mate: 2, fen: '1r4k1/ppp2ppr/4R1Np/q2B4/3P4/2PQ2P1/2P2P1P/4R1K1 w - - 0 1', line: ['e6e8', 'b8e8', 'e1e8'], reward: { gold: 64, potions: 1 } },
    { id: 'l2-4', tier: 'Seviye 2', level: 2, title: 'Vezir Manevrası', mate: 2, fen: '1R1r1br1/p2kpppp/2p5/2n1QP2/8/2PP4/P4PBP/4R1K1 w - - 0 1', line: ['e5d4', 'd7e8', 'd4d8'], reward: { gold: 67, potions: 1 } },
    { id: 'l2-5', tier: 'Seviye 2', level: 2, title: 'Köşe Kapanı', mate: 2, fen: 'R2r2k1/1p3p2/4p1p1/1P1pB2p/3PpP2/1R2P2P/2r1n1PK/8 w - - 0 1', line: ['a8d8', 'g8h7', 'd8h8'], reward: { gold: 70, potions: 1 } },
    { id: 'l2-6', tier: 'Seviye 2', level: 2, title: 'Merkez Kilidi', mate: 2, fen: '3k4/1r4p1/p3Qp2/3p4/1P6/2n3P1/P1q4P/R1B1R1K1 w - - 0 1', line: ['e6d6', 'd8c8', 'e1e8'], reward: { gold: 73, potions: 1 } },
    { id: 'l2-7', tier: 'Seviye 2', level: 2, title: 'Yedinci Sıra', mate: 2, fen: '3r3k/p1Q1R2p/1q6/3p4/3r4/3P4/P4PPP/5RK1 w - - 0 1', line: ['e7h7', 'h8g8', 'c7f7'], reward: { gold: 76, potions: 2 } },
    { id: 'l2-8', tier: 'Seviye 2', level: 2, title: 'g Hattı', mate: 2, fen: '2rbr1k1/2pq1p2/2p1pP1p/3p1p2/3P3B/P1N2Q2/1PP3PP/1R2R1K1 w - - 0 1', line: ['f3g3', 'g8h8', 'g3g7'], reward: { gold: 79, potions: 2 } },
    { id: 'l2-9', tier: 'Seviye 2', level: 2, title: 'Kral Avı', mate: 2, fen: 'r1b1k2r/1ppq3N/3p1Q2/p1b1p3/P1BnP3/1PN4P/1BPP1PP1/R4RK1 w - - 0 1', line: ['f6h8', 'e8e7', 'h8f8'], reward: { gold: 82, potions: 2 } },
    { id: 'l2-10', tier: 'Seviye 2', level: 2, title: 'Çapraz Darbe', mate: 2, fen: 'r2qkb1r/1p1b2p1/p6p/2pNp3/4P3/3B2P1/PPP1Q1P1/R3R1K1 w kq - 0 1', line: ['e2h5', 'g7g6', 'h5g6'], reward: { gold: 85, potions: 2 } },
    { id: 'l3-1', tier: 'Seviye 3', level: 3, title: 'Kale ve Fil', mate: 3, fen: '5k1r/4rppp/p1Rp4/8/1B4P1/1P2P2P/P4P2/6KR w - - 0 1', line: ['c6c8', 'e7e8', 'b4d6', 'f8g8', 'c8e8'], reward: { gold: 106, potions: 2 } },
    { id: 'l3-2', tier: 'Seviye 3', level: 3, title: 'Yedinci Sıra Baskısı', mate: 3, fen: 'r3k1r1/P1R5/4PB1p/6p1/1P5P/8/2P2P2/2R4K w - - 0 1', line: ['c7b7', 'a8c8', 'b7b8', 'c8d8', 'b8d8'], reward: { gold: 112, potions: 2 } },
    { id: 'l3-3', tier: 'Seviye 3', level: 3, title: 'Terfi ile Mat', mate: 3, fen: '5R2/R2P1p1r/2k2p2/4p2p/2p1P2P/2P5/2P2PP1/6K1 w - - 0 1', line: ['d7d8q', 'h7h8', 'a7a6', 'c6b7', 'd8c8'], reward: { gold: 118, potions: 2 } },
    { id: 'l3-4', tier: 'Seviye 3', level: 3, title: 'Merkezden Saldırı', mate: 3, fen: 'r6k/ppp5/2q4p/3Rr3/3QNP2/2P4b/PP3P1P/2K3R1 w - - 0 1', line: ['d4e5', 'c6f6', 'e5f6', 'h8h7', 'f6g7'], reward: { gold: 124, potions: 2 } },
    { id: 'l3-5', tier: 'Seviye 3', level: 3, title: 'Kral Kaçamaz', mate: 3, fen: 'r1b4r/1p1p4/5p1B/p3k2n/7N/PBP4P/5PP1/R2R2K1 w - - 0 1', line: ['d1d5', 'e5e6', 'a1e1', 'e6f7', 'd5d6'], reward: { gold: 130, potions: 2 } },
    { id: 'l3-6', tier: 'Seviye 3', level: 3, title: 'Vezir ve Kale Dansı', mate: 3, fen: 'r5kr/1p2R2p/p2Q3n/2p3p1/8/P4P2/1PPP1q1P/R1BK4 w - - 0 1', line: ['d6e6', 'g8f8', 'e6f6', 'f8g8', 'f6g7'], reward: { gold: 136, potions: 2 } },
    { id: 'l3-7', tier: 'Seviye 3', level: 3, title: 'h Hattında Fırtına', mate: 3, fen: 'r4r2/p1p1q2k/2p1bp1B/5p2/3R4/3P2Q1/PPP2PPP/R5K1 w - - 0 1', line: ['d4h4', 'e7f7', 'h6f8', 'f7h5', 'g3g7'], reward: { gold: 142, potions: 2 } },
    { id: 'l3-8', tier: 'Seviye 3', level: 3, title: 'Arka Sıra Çöküşü', mate: 3, fen: 'r1b3k1/1pp3p1/p6p/3p1P2/1P1q2P1/P1Nn2P1/2PBQP2/4R1K1 w - - 0 1', line: ['e2e8', 'g8h7', 'e8g6', 'h7g8', 'e1e8'], reward: { gold: 148, potions: 2 } },
    { id: 'l3-9', tier: 'Seviye 3', level: 3, title: 'Açık Kral', mate: 3, fen: 'r2q1b1r/pppb1Q1p/2np3k/4P3/2B5/2N3B1/PPP3PP/1K1R3R w - - 0 1', line: ['g3f4', 'd8g5', 'f7f6', 'h6h5', 'f6g5'], reward: { gold: 154, potions: 2 } },
    { id: 'l3-10', tier: 'Seviye 3', level: 3, title: 'Kara Kareler', mate: 3, fen: '2b1r3/1ppq1pkp/1nn1p3/r2pP1B1/1b1P4/pPN1QN1P/P1P1BPP1/2R1R1K1 w - - 0 1', line: ['g5f6', 'g7f8', 'e3h6', 'f8g8', 'h6g7'], reward: { gold: 160, potions: 2 } },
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
    } else {
      // Alternatif çözüm: rakibin her savunmasına karşı mat devam ediyor mu?
      const g = new window.Chess(E.fen());
      const api = E.util.api;
      const replies = api.moves(g);
      ok = replies.length > 0;
      let worst = null;
      let worstSlow = false;
      for (const r of replies) {
        g.move(r);
        const m = E.mateIn(g.fen(), run.movesLeft - 1);
        // en çok direnen savunmayı seç: bir hamle erken mat olmayan
        const slow = !!m && run.movesLeft - 2 >= 1 && !E.mateIn(g.fen(), run.movesLeft - 2);
        g.undo();
        if (!m) { ok = false; break; }
        if (!worst || (slow && !worstSlow)) { worst = r; worstSlow = slow; }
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
    const m = AC.Engine.mateIn(AC.Engine.fen(), run.movesLeft);
    return m ? m.from : null;
  }

  AC.Puzzles = { LIST, LEVELS, byId, isUnlocked, createRun, judge, hint };
})();
