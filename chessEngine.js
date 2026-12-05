/* =========================================================================
 * chessEngine.js — chess.js sarmalayıcı, taş kimlik takibi ve yapay zekâ
 *
 * - chess.js örneği YALNIZCA burada yaşar (tek doğruluk kaynağı: tahta).
 * - Her taşa kalıcı bir kimlik (id) verilir; 3D sahne bu kimliklerle eşleşir.
 * - chess.js 0.10.x (snake_case) ve 1.x (camelCase) API'leri desteklenir.
 * - Değişiklik sonrası State.setMatchSnapshot ile salt-okunur kopya yayınlanır.
 * ========================================================================= */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});

  const FILES = 'abcdefgh';
  const VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

  /* ---- chess.js API uyumluluk katmanı ---- */
  function call(g, a, b) { return typeof g[a] === 'function' ? g[a]() : g[b](); }
  const api = {
    inCheck: (g) => call(g, 'in_check', 'inCheck'),
    inCheckmate: (g) => call(g, 'in_checkmate', 'isCheckmate'),
    inStalemate: (g) => call(g, 'in_stalemate', 'isStalemate'),
    inDraw: (g) => call(g, 'in_draw', 'isDraw'),
    gameOver: (g) => call(g, 'game_over', 'isGameOver'),
    load(g, fen) { try { const r = g.load(fen); return r !== false; } catch (e) { return false; } },
    move(g, m) { try { return g.move(m) || null; } catch (e) { return null; } },
    moves(g) { return g.moves({ verbose: true }); },
  };

  /* ---- kare yardımcıları ---- */
  const sqToXY = (sq) => [FILES.indexOf(sq[0]), parseInt(sq[1], 10) - 1];
  const xyToSq = (x, y) => FILES[x] + (y + 1);

  /** Hamlenin geçtiği/yerleştiği kareler (Kare Mührü kontrolü için) */
  function pathSquares(m) {
    const out = [];
    const line = (from, to, includeEnd) => {
      const [fx, fy] = sqToXY(from), [tx, ty] = sqToXY(to);
      const dx = Math.sign(tx - fx), dy = Math.sign(ty - fy);
      let x = fx + dx, y = fy + dy;
      while (x !== tx || y !== ty) { out.push(xyToSq(x, y)); x += dx; y += dy; }
      if (includeEnd) out.push(to);
    };
    if (m.piece === 'n') { out.push(m.to); return out; }
    line(m.from, m.to, true);
    if (m.flags.includes('k') || m.flags.includes('q')) {
      const r = m.color === 'w' ? '1' : '8';
      if (m.flags.includes('k')) line('h' + r, 'f' + r, true);
      else line('a' + r, 'd' + r, true);
    }
    return out;
  }

  /* ---- değerlendirme: materyal + basit konum tabloları ---- */
  const PST = {
    p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
  };
  /** Beyaz açısından skor. board()[0] = 8. sıra */
  function evaluate(g) {
    const b = g.board();
    let s = 0;
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const p = b[r][f];
      if (!p) continue;
      const idx = p.color === 'w' ? r * 8 + f : (7 - r) * 8 + f;
      const v = VALUES[p.type] + PST[p.type][idx];
      s += p.color === 'w' ? v : -v;
    }
    return s;
  }

  function orderMoves(ms) {
    return ms.sort((a, b) => {
      const sa = (a.captured ? VALUES[a.captured] * 10 - VALUES[a.piece] : 0) + (a.promotion ? 800 : 0);
      const sb = (b.captured ? VALUES[b.captured] * 10 - VALUES[b.piece] : 0) + (b.promotion ? 800 : 0);
      return sb - sa;
    });
  }

  const MATE = 100000;
  const TIMEOUT = { timeout: true };
  function quiesce(g, alpha, beta, color, depth) {
    const stand = color * evaluate(g);
    if (depth === 0 || stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const caps = orderMoves(api.moves(g).filter((m) => m.captured));
    for (const m of caps) {
      g.move(m);
      const sc = -quiesce(g, -beta, -alpha, -color, depth - 1);
      g.undo();
      if (sc >= beta) return sc;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  /* ======================================================================= */
  const Engine = {
    game: null,
    ids: {},        // kare -> { id, type, color, home }
    nextId: 1,
    sanList: [],

    newGame(fen) {
      this.game = new window.Chess();
      if (fen && !api.load(this.game, fen)) throw new Error('Geçersiz FEN: ' + fen);
      this.ids = {};
      this.nextId = 1;
      this.sanList = [];
      const b = this.game.board();
      for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
        const p = b[r][f];
        if (!p) continue;
        const sq = FILES[f] + (8 - r);
        this.ids[sq] = { id: 'p' + this.nextId++, type: p.type, color: p.color, home: sq };
      }
      this.publish();
    },

    /** State'e salt-okunur kopya gönderir */
    publish() {
      AC.State.setMatchSnapshot({
        fen: this.game.fen(),
        turn: this.game.turn(),
        san: this.sanList.slice(),
        inCheck: api.inCheck(this.game),
      });
    },

    turn() { return this.game.turn(); },
    fen() { return this.game.fen(); },
    inCheck() { return api.inCheck(this.game); },
    pieceAt(sq) { return this.ids[sq] || null; },
    squareOfId(id) { for (const sq in this.ids) if (this.ids[sq].id === id) return sq; return null; },
    pieces() { return Object.keys(this.ids).map((sq) => ({ sq, ...this.ids[sq] })); },
    kingSquare(color) { for (const sq in this.ids) { const p = this.ids[sq]; if (p.type === 'k' && p.color === color) return sq; } return null; },

    /** Oyun sonu durumu: null | {type:'checkmate'|'stalemate'|'draw', winner} */
    result() {
      const g = this.game;
      if (api.inCheckmate(g)) return { type: 'checkmate', winner: g.turn() === 'w' ? 'b' : 'w' };
      if (api.inStalemate(g)) return { type: 'stalemate', winner: null };
      if (api.inDraw(g)) return { type: 'draw', winner: null };
      return null;
    },

    legalMoves(filter) {
      const ms = api.moves(this.game);
      return filter ? filter(ms, this.game) : ms;
    },
    rawMoveCount() { return api.moves(this.game).length; },

    /** Hamle uygular, id haritasını günceller, olay nesnesi döndürür */
    applyMove(mv) {
      const res = api.move(this.game, { from: mv.from, to: mv.to, promotion: mv.promotion || 'q' });
      if (!res) return null;
      const ev = { move: res, moverId: this.ids[res.from].id, captured: null, rook: null, promoted: null };
      if (res.captured) {
        const capSq = res.flags.includes('e') ? res.to[0] + res.from[1] : res.to;
        ev.captured = { sq: capSq, ...this.ids[capSq] };
        delete this.ids[capSq];
      }
      this.ids[res.to] = this.ids[res.from];
      delete this.ids[res.from];
      if (res.promotion) { this.ids[res.to].type = res.promotion; ev.promoted = res.promotion; }
      if (res.flags.includes('k') || res.flags.includes('q')) {
        const r = res.color === 'w' ? '1' : '8';
        const [rf, rt] = res.flags.includes('k') ? ['h' + r, 'f' + r] : ['a' + r, 'd' + r];
        this.ids[rt] = this.ids[rf];
        delete this.ids[rf];
        ev.rook = { id: this.ids[rt].id, from: rf, to: rt };
      }
      this.sanList.push(res.san);
      this.publish();
      return ev;
    },

    /** Hamle yapmadan sırayı karşı tarafa geçirir (Çift Hamle / Kristal Zırh) */
    passTurn() {
      const parts = this.game.fen().split(' ');
      const next = parts[1] === 'w' ? 'b' : 'w';
      parts[1] = next;
      parts[3] = '-';
      if (next === 'w') parts[5] = String((parseInt(parts[5], 10) || 1) + 1);
      if (!api.load(this.game, parts.join(' '))) return false;
      this.publish();
      return true;
    },

    /** Taşı tahtaya koyar (Yeniden Doğuş). Rakibe şah çektiriyorsa geri alır. */
    placePiece(piece, sq) {
      if (this.game.get(sq)) return false;
      const before = this.game.fen();
      this.game.put({ type: piece.type, color: piece.color }, sq);
      // Taş koymak şah çekiyorsa reddedilir (sıra karışıklığını önler)
      const parts = this.game.fen().split(' ');
      parts[1] = parts[1] === 'w' ? 'b' : 'w';
      parts[3] = '-';
      const probe = new window.Chess();
      const ok = api.load(probe, parts.join(' ')) && !api.inCheck(probe);
      if (!ok) { api.load(this.game, before); return false; }
      api.load(this.game, this.game.fen()); // dahili geçmişi temizle
      this.ids[sq] = { id: piece.id, type: piece.type, color: piece.color, home: piece.home };
      this.publish();
      return true;
    },

    /** Hamlenin rakibe şah çekip çekmediği (uygulamadan) */
    givesCheck(m) {
      const g = this.game;
      g.move(m);
      const c = api.inCheck(g);
      g.undo();
      return c;
    },

    snapshot() { return { fen: this.game.fen(), ids: JSON.parse(JSON.stringify(this.ids)), san: this.sanList.slice() }; },
    restore(s) { api.load(this.game, s.fen); this.ids = JSON.parse(JSON.stringify(s.ids)); this.sanList = s.san.slice(); this.publish(); },

    /* ------------------------------ AI ---------------------------------- */
    /**
     * Sıradaki taraf için en iyi `count` hamleyi döndürür.
     * @param {object} opt { depth, count, filter, rootFilter, noise, fen }
     */
    bestMoves(opt) {
      const g = new window.Chess();
      api.load(g, opt.fen || this.game.fen());
      const color = g.turn() === 'w' ? 1 : -1;
      let ms = api.moves(g);
      if (opt.filter) { const f = opt.filter(ms, g); if (f.length) ms = f; }
      if (opt.rootFilter) { const f = opt.rootFilter(ms, g); if (f.length) ms = f; }
      orderMoves(ms);
      const count = opt.count || 1;
      const maxDepth = Math.max(1, opt.depth || 2);
      // Yinelemeli derinleştirme + süre bütçesi: arayüz uzun süre donmaz
      const deadline = performance.now() + (opt.timeLimit || 1400);
      const filter = opt.filter;
      const timed = (gg, d, a, b, c, ply) => {
        if (performance.now() > deadline) throw TIMEOUT;
        return negamaxT(gg, d, a, b, c, ply);
      };
      const negamaxT = (gg, depth, alpha, beta, c, ply) => {
        let list = api.moves(gg);
        if (filter) { const f = filter(list, gg); if (f.length) list = f; }
        if (list.length === 0) return api.inCheck(gg) ? -MATE + ply : 0;
        if (depth === 0) return quiesce(gg, alpha, beta, c, 2);
        orderMoves(list);
        let best = -Infinity;
        for (const m of list) {
          gg.move(m);
          let sc;
          try { sc = -timed(gg, depth - 1, -beta, -alpha, -c, ply + 1); } finally { gg.undo(); }
          if (sc > best) best = sc;
          if (sc > alpha) alpha = sc;
          if (alpha >= beta) break;
        }
        return best;
      };
      let result = null;
      for (let depth = 1; depth <= maxDepth; depth++) {
        const scored = [];
        let alpha = -Infinity;
        try {
          for (const m of ms) {
            g.move(m);
            let sc;
            try { sc = -timed(g, depth - 1, -Infinity, alpha === -Infinity ? Infinity : -alpha + 1, -color, 1); } finally { g.undo(); }
            scored.push({ move: m, score: sc });
            scored.sort((a, b) => b.score - a.score);
            // Gürültü varsa tüm kök skorları kesin olmalı (sınır değerlere gürültü eklenmez)
            if (!opt.noise && scored.length >= count) alpha = scored[count - 1].score;
          }
        } catch (e) {
          if (e !== TIMEOUT) throw e;
          break; // bu derinlik tamamlanamadı: bir önceki sonucu kullan
        }
        result = scored;
        // sonraki derinlikte en iyi hamleler önce aransın
        ms = scored.map((x) => x.move);
      }
      if (!result) result = ms.map((m) => ({ move: m, score: 0 }));
      if (opt.noise) {
        result = result.map((x) => ({ move: x.move, score: x.score + (Math.random() - 0.5) * opt.noise }));
        result.sort((a, b) => b.score - a.score);
      }
      return result.slice(0, count);
    },

    /** Bulmaca doğrulaması için: sıradaki taraf n hamlede zorunlu mat yapabilir mi? */
    mateIn(fen, n) {
      const g = new window.Chess();
      api.load(g, fen);
      const rec = (k) => {
        for (const m of api.moves(g)) {
          g.move(m);
          let ok;
          if (api.inCheckmate(g)) ok = true;
          else if (k === 1 || api.gameOver(g)) ok = false;
          else {
            ok = true;
            for (const r of api.moves(g)) { g.move(r); const s = rec(k - 1); g.undo(); if (!s) { ok = false; break; } }
          }
          g.undo();
          if (ok) return m;
        }
        return null;
      };
      return rec(n);
    },

    util: { sqToXY, xyToSq, pathSquares, api, FILES, VALUES },
  };

  AC.Engine = Engine;
})();
