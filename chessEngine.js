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

  // Değerlendirme ve arama fastSearch.js içinde (AC.Fast).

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
    /** Kök hamleleri chess.js ile süzer (mühür, kalkan filtreleri) */
    _roots(opt) {
      const g = new window.Chess();
      api.load(g, opt.fen || this.game.fen());
      let ms = api.moves(g);
      if (opt.filter) { const f = opt.filter(ms, g); if (f.length) ms = f; }
      if (opt.rootFilter) { const f = opt.rootFilter(ms, g); if (f.length) ms = f; }
      return { fen: g.fen(), ms, roots: ms.map((m) => ({ uci: m.from + m.to + (m.promotion || ''), ref: m })) };
    },
    _finish(raw, ms, opt) {
      let result = raw.map((x) => ({ move: x.ref, score: x.score }));
      if (!result.length) result = ms.map((m) => ({ move: m, score: 0 }));
      if (opt.noise) {
        result = result.map((x) => ({ move: x.move, score: x.score + (Math.random() - 0.5) * opt.noise }));
        result.sort((a, b) => b.score - a.score);
      }
      return result.slice(0, opt.count || 1);
    },
    _fastOpt(opt) { return { depth: opt.depth, count: opt.count || 1, noise: opt.noise, timeLimit: opt.timeLimit, blocked: opt.blocked }; },

    /** Sıradaki taraf için en iyi `count` hamle (eşzamanlı) */
    bestMoves(opt) {
      const { fen, ms, roots } = this._roots(opt);
      if (!ms.length) return [];
      return this._finish(AC.Fast.bestMoves(fen, roots, this._fastOpt(opt)), ms, opt);
    },

    /** Aynısı, arka plandaki Worker'da: sayfa donmaz */
    async bestMovesAsync(opt) {
      const { fen, ms, roots } = this._roots(opt);
      if (!ms.length) return [];
      return this._finish(await AC.Fast.bestMovesAsync(fen, roots, this._fastOpt(opt)), ms, opt);
    },

    mateIn(fen, n) { return AC.Fast.mateIn(fen, n); },

    util: { sqToXY, xyToSq, pathSquares, api, FILES, VALUES },
  };

  AC.Engine = Engine;
})();
