/* =========================================================================
 * fastSearch.js — Yapay zekâ ve bulmaca doğrulaması için hızlı arama motoru
 *
 * chess.js kuralları ve arayüz için kullanılmaya devam eder; ancak onun
 * ayrıntılı hamle üretimi (her hamle için SAN hesaplar) derin arama için
 * çok yavaştır. Bu dosya 0x88 tahta, artımlı değerlendirme, MVV-LVA +
 * öldürücü hamle sıralaması, şah uzatması ve sükûnet aramasıyla aynı
 * değerlendirmeyi onlarca kat hızlı yapar.
 *
 * Kare Mührü desteği: `blocked` kareleri, chessEngine.pathSquares ile aynı
 * kuralla (yol + hedef; rokta kale yolu da) her iki taraf için kapatır.
 * ========================================================================= */
function shahruneFastFactory() {
  'use strict';

  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, BLACK = 8;
  const TYPE_CH = ' pnbrqk';
  const VAL = [0, 100, 320, 330, 500, 900, 20000];
  const PST_SRC = {
    1: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    2: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    3: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    4: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    5: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    6: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
  };
  // PS[piece][sq0x88] = beyaz açısından değer (siyah taşlar için negatif)
  const PS = [];
  for (let pc = 0; pc < 16; pc++) {
    PS[pc] = new Int32Array(128);
    const t = pc & 7; if (!t || t > 6) continue;
    const black = pc & BLACK;
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const idx = black ? r * 8 + f : (7 - r) * 8 + f;
      const v = VAL[t] + PST_SRC[t][idx];
      PS[pc][r * 16 + f] = black ? -v : v;
    }
  }

  const KN = [33, 31, 18, 14, -33, -31, -18, -14];
  const KG = [1, -1, 16, -16, 15, 17, -15, -17];
  const DIAG = [15, 17, -15, -17];
  const ORTH = [1, -1, 16, -16];
  const CASTLE_MASK = new Uint8Array(128).fill(15);
  CASTLE_MASK[0] = 15 ^ 2; CASTLE_MASK[4] = 15 ^ 3; CASTLE_MASK[7] = 15 ^ 1;
  CASTLE_MASK[112] = 15 ^ 8; CASTLE_MASK[116] = 15 ^ 12; CASTLE_MASK[119] = 15 ^ 4;

  const sqName = (s) => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const sqIdx = (n) => (parseInt(n[1], 10) - 1) * 16 + 'abcdefgh'.indexOf(n[0]);

  // Hamle kodu: from | to<<7 | promo<<14 | flags<<17
  const F_CAP = 1, F_DBL = 2, F_EP = 4, F_CASTLE = 8;
  const mFrom = (m) => m & 127, mTo = (m) => (m >> 7) & 127, mPromo = (m) => (m >> 14) & 7, mFlags = (m) => m >> 17;
  const enc = (f, t, pr, fl) => f | (t << 7) | (pr << 14) | (fl << 17);

  class Pos {
    constructor(fen) {
      this.b = new Int8Array(128);
      this.kings = [0, 0];
      this.stack = [];
      this.score = 0;
      const [board, turn, cas, ep] = fen.split(/\s+/);
      let r = 7, f = 0;
      for (const ch of board) {
        if (ch === '/') { r--; f = 0; continue; }
        if (/\d/.test(ch)) { f += +ch; continue; }
        const t = TYPE_CH.indexOf(ch.toLowerCase());
        const pc = t | (ch === ch.toLowerCase() ? BLACK : 0);
        const s = r * 16 + f;
        this.b[s] = pc; this.score += PS[pc][s];
        if (t === K) this.kings[pc & BLACK ? 1 : 0] = s;
        f++;
      }
      this.side = turn === 'b' ? BLACK : 0;
      this.castle = (cas.includes('K') ? 1 : 0) | (cas.includes('Q') ? 2 : 0) | (cas.includes('k') ? 4 : 0) | (cas.includes('q') ? 8 : 0);
      this.ep = ep && ep !== '-' ? sqIdx(ep) : -1;
    }

    /** `s` karesi `by` (0|8) rengi tarafından tehdit ediliyor mu */
    attacked(s, by) {
      const b = this.b;
      if (by === 0) { if (((s - 15) & 0x88) === 0 && b[s - 15] === P) return true; if (((s - 17) & 0x88) === 0 && b[s - 17] === P) return true; }
      else { if (((s + 15) & 0x88) === 0 && b[s + 15] === (P | BLACK)) return true; if (((s + 17) & 0x88) === 0 && b[s + 17] === (P | BLACK)) return true; }
      for (let i = 0; i < 8; i++) {
        let t = s + KN[i]; if ((t & 0x88) === 0 && b[t] === (N | by)) return true;
        t = s + KG[i]; if ((t & 0x88) === 0 && b[t] === (K | by)) return true;
      }
      for (let i = 0; i < 4; i++) {
        let d = DIAG[i], t = s + d;
        while ((t & 0x88) === 0) { const pc = b[t]; if (pc) { if ((pc & BLACK) === by && ((pc & 7) === B || (pc & 7) === Q)) return true; break; } t += d; }
        d = ORTH[i]; t = s + d;
        while ((t & 0x88) === 0) { const pc = b[t]; if (pc) { if ((pc & BLACK) === by && ((pc & 7) === R || (pc & 7) === Q)) return true; break; } t += d; }
      }
      return false;
    }
    inCheck() { return this.attacked(this.kings[this.side ? 1 : 0], this.side ^ BLACK); }

    /** Sözde-yasal hamleler. capsOnly: yalnız alma + terfi (sükûnet araması) */
    gen(out, capsOnly) {
      const b = this.b, us = this.side, them = us ^ BLACK;
      for (let s = 0; s < 120; s++) {
        if (s & 0x88) { s += 7; continue; }
        const pc = b[s];
        if (!pc || (pc & BLACK) !== us) continue;
        const t = pc & 7;
        if (t === P) {
          const dir = us ? -16 : 16, rank = s >> 4, promoRank = us ? 0 : 7, startRank = us ? 6 : 1;
          const one = s + dir;
          if ((one & 0x88) === 0 && !b[one]) {
            if ((one >> 4) === promoRank) { for (const pr of [Q, R, B, N]) out.push(enc(s, one, pr, 0)); }
            else if (!capsOnly) {
              out.push(enc(s, one, 0, 0));
              if (rank === startRank && !b[one + dir]) out.push(enc(s, one + dir, 0, F_DBL));
            }
          }
          for (const c of [dir - 1, dir + 1]) {
            const to = s + c;
            if (to & 0x88) continue;
            const tp = b[to];
            if (tp && (tp & BLACK) === them) {
              if ((to >> 4) === promoRank) { for (const pr of [Q, R, B, N]) out.push(enc(s, to, pr, F_CAP)); }
              else out.push(enc(s, to, 0, F_CAP));
            } else if (to === this.ep) out.push(enc(s, to, 0, F_CAP | F_EP));
          }
        } else if (t === N || t === K) {
          const offs = t === N ? KN : KG;
          for (let i = 0; i < 8; i++) {
            const to = s + offs[i];
            if (to & 0x88) continue;
            const tp = b[to];
            if (!tp) { if (!capsOnly) out.push(enc(s, to, 0, 0)); }
            else if ((tp & BLACK) === them) out.push(enc(s, to, 0, F_CAP));
          }
          if (t === K && !capsOnly) {
            const home = us ? 116 : 4, kb = us ? 4 : 1, qb = us ? 8 : 2;
            if (s === home && (this.castle & (kb | qb)) && !this.attacked(s, them)) {
              if ((this.castle & kb) && !b[s + 1] && !b[s + 2] && b[s + 3] === (R | us) && !this.attacked(s + 1, them) && !this.attacked(s + 2, them)) out.push(enc(s, s + 2, 0, F_CASTLE));
              if ((this.castle & qb) && !b[s - 1] && !b[s - 2] && !b[s - 3] && b[s - 4] === (R | us) && !this.attacked(s - 1, them) && !this.attacked(s - 2, them)) out.push(enc(s, s - 2, 0, F_CASTLE));
            }
          }
        } else {
          const dirs = t === B ? DIAG : t === R ? ORTH : KG;
          for (let i = 0; i < dirs.length; i++) {
            const d = dirs[i];
            let to = s + d;
            while ((to & 0x88) === 0) {
              const tp = b[to];
              if (!tp) { if (!capsOnly) out.push(enc(s, to, 0, 0)); }
              else { if ((tp & BLACK) === them) out.push(enc(s, to, 0, F_CAP)); break; }
              to += d;
            }
          }
        }
      }
      return out;
    }

    make(m) {
      const b = this.b, from = mFrom(m), to = mTo(m), fl = mFlags(m), pr = mPromo(m);
      const pc = b[from], us = this.side;
      let cap = 0, capSq = to;
      if (fl & F_EP) capSq = to + (us ? 16 : -16);
      cap = b[capSq];
      this.stack.push(m, cap, this.castle, this.ep, this.score);
      if (cap) { this.score -= PS[cap][capSq]; b[capSq] = 0; }
      this.score -= PS[pc][from];
      b[from] = 0;
      const np = pr ? (pr | us) : pc;
      b[to] = np;
      this.score += PS[np][to];
      if ((pc & 7) === K) {
        this.kings[us ? 1 : 0] = to;
        if (fl & F_CASTLE) {
          const rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1;
          const rk = b[rf];
          this.score += PS[rk][rt] - PS[rk][rf];
          b[rt] = rk; b[rf] = 0;
        }
      }
      this.castle &= CASTLE_MASK[from] & CASTLE_MASK[to];
      this.ep = fl & F_DBL ? (from + to) >> 1 : -1;
      this.side = us ^ BLACK;
    }

    unmake() {
      const st = this.stack;
      this.score = st.pop(); this.ep = st.pop(); this.castle = st.pop();
      const cap = st.pop(), m = st.pop();
      this.side ^= BLACK;
      const us = this.side, b = this.b, from = mFrom(m), to = mTo(m), fl = mFlags(m), pr = mPromo(m);
      const moved = b[to];
      b[from] = pr ? (P | us) : moved;
      b[to] = 0;
      if (fl & F_EP) b[to + (us ? 16 : -16)] = cap; else b[to] = cap;
      if ((moved & 7) === K) {
        this.kings[us ? 1 : 0] = from;
        if (fl & F_CASTLE) {
          const rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1;
          b[rf] = b[rt]; b[rt] = 0;
        }
      }
    }

    /** make + yasallık: kendi şahı tehditte kalıyorsa geri alır */
    tryMake(m) {
      this.make(m);
      const me = this.side ^ BLACK;
      if (this.attacked(this.kings[me ? 1 : 0], this.side)) { this.unmake(); return false; }
      return true;
    }

    legal(blocked) {
      const out = [];
      for (const m of this.gen([], false)) {
        if (blocked && isBlocked(m, blocked)) continue;
        if (this.tryMake(m)) { this.unmake(); out.push(m); }
      }
      return out;
    }
  }

  /** Kare Mührü: pathSquares ile aynı kural */
  function isBlocked(m, blocked) {
    const from = mFrom(m), to = mTo(m);
    if (blocked[to]) return true;
    const line = (a, z) => {
      const d = stepOf(a, z);
      for (let s = a + d; s !== z; s += d) if (blocked[s]) return true;
      return blocked[z] === 1;
    };
    // at: yalnız hedef; diğerleri: aradaki kareler + hedef
    const df = Math.abs((to & 7) - (from & 7)), dr = Math.abs((to >> 4) - (from >> 4));
    const knight = (df === 1 && dr === 2) || (df === 2 && dr === 1);
    if (!knight && line(from, to)) return true;
    if (mFlags(m) & F_CASTLE) {
      const r = from & 0x70;
      return to > from ? line(r + 7, r + 5) : line(r, r + 3);
    }
    return false;
  }
  const stepOf = (a, z) => {
    const df = Math.sign((z & 7) - (a & 7)), dr = Math.sign((z >> 4) - (a >> 4));
    return dr * 16 + df;
  };

  function toBlocked(squares) {
    if (!squares || !squares.length) return null;
    const bl = new Uint8Array(128);
    for (const s of squares) bl[sqIdx(s)] = 1;
    return bl;
  }

  /* ------------------------------ Arama ---------------------------------- */
  const MATE = 100000, INF = 1e9;
  const TIMEOUT = { timeout: true };

  function search(pos, opt) {
    const blocked = opt.blocked || null;
    const deadline = opt.deadline;
    const killers = [];
    const history = new Int32Array(128 * 128);
    let nodes = 0;
    const tick = () => { if ((++nodes & 1023) === 0 && performance.now() > deadline) throw TIMEOUT; };

    const scoreMove = (m, ply) => {
      const fl = mFlags(m);
      if (fl & F_CAP) {
        const victim = fl & F_EP ? P : pos.b[mTo(m)] & 7;
        return 1e6 + VAL[victim] * 10 - VAL[pos.b[mFrom(m)] & 7] / 10;
      }
      if (mPromo(m)) return 9e5 + VAL[mPromo(m)];
      const k = killers[ply];
      if (k && (k[0] === m || k[1] === m)) return 8e5;
      return history[(mFrom(m) << 7) | mTo(m)];
    };
    const order = (list, ply) => {
      const sc = list.map((m) => scoreMove(m, ply));
      const idx = list.map((_, i) => i).sort((a, c) => sc[c] - sc[a]);
      return idx.map((i) => list[i]);
    };

    function qs(alpha, beta, ply, qd) {
      tick();
      const stand = pos.side ? -pos.score : pos.score;
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      if (qd >= 6) return stand;
      let list = pos.gen([], true);
      if (blocked) list = list.filter((m) => !isBlocked(m, blocked));
      list = order(list, ply);
      for (const m of list) {
        if (!pos.tryMake(m)) continue;
        const sc = -qs(-beta, -alpha, ply + 1, qd + 1);
        pos.unmake();
        if (sc >= beta) return sc;
        if (sc > alpha) alpha = sc;
      }
      return alpha;
    }

    function nm(depth, alpha, beta, ply) {
      tick();
      const check = pos.inCheck();
      if (check && ply < 24) depth++;
      if (depth <= 0) return qs(alpha, beta, ply, 0);
      const all = pos.gen([], false);
      let list = blocked ? all.filter((m) => !isBlocked(m, blocked)) : all;
      let best = -INF, legal = 0;
      for (let pass = 0; pass < 2; pass++) {
        list = order(list, ply);
        for (const m of list) {
          if (!pos.tryMake(m)) continue;
          legal++;
          const sc = -nm(depth - 1, -beta, -alpha, ply + 1);
          pos.unmake();
          if (sc > best) best = sc;
          if (sc > alpha) alpha = sc;
          if (alpha >= beta) {
            if (!(mFlags(m) & F_CAP)) {
              const k = killers[ply] || (killers[ply] = [0, 0]);
              if (k[0] !== m) { k[1] = k[0]; k[0] = m; }
              history[(mFrom(m) << 7) | mTo(m)] += depth * depth;
            }
            return best;
          }
        }
        // tüm hamleler mühürle kapalıysa (chess.js filtresindeki gibi) serbest bırak
        if (legal || !blocked || list.length === all.length) break;
        list = all.filter((m) => isBlocked(m, blocked));
      }
      if (!legal) return check ? -MATE + ply : 0;
      return best;
    }

    return { nm, qs, nodes: () => nodes };
  }

  /**
   * Kökteki hamleler için iteratif derinleştirme.
   * @param {string} fen
   * @param {{uci:string, ref:any}[]} rootMoves  — chess.js tarafından süzülmüş kök hamleler
   * @param {object} opt { depth, count, noise, timeLimit, blocked:string[] }
   * @returns {{ref, score}[]} skora göre sıralı (gürültü öncesi kesin skorlar)
   */
  function bestMoves(fen, rootMoves, opt) {
    const pos = new Pos(fen);
    const blocked = toBlocked(opt.blocked);
    const maxDepth = Math.max(1, opt.depth || 2);
    const count = opt.count || 1;
    const noise = opt.noise || 0;
    const deadline = performance.now() + (opt.timeLimit || 1500);
    const S = search(pos, { blocked, deadline });
    const all = pos.gen([], false);
    let ms = [];
    for (const r of rootMoves) {
      const from = sqIdx(r.uci.slice(0, 2)), to = sqIdx(r.uci.slice(2, 4));
      const pr = r.uci[4] ? TYPE_CH.indexOf(r.uci[4]) : 0;
      const m = all.find((x) => mFrom(x) === from && mTo(x) === to && mPromo(x) === pr);
      if (m !== undefined) ms.push({ m, ref: r.ref });
    }
    if (!ms.length) return [];
    let result = null;
    for (let depth = 1; depth <= maxDepth; depth++) {
      const scored = [];
      try {
        for (const x of ms) {
          // kesin skor gereken pencere: en iyi `count` hamle ve gürültü payı
          let alpha = -INF;
          if (scored.length >= count) alpha = scored[count - 1].score - noise;
          if (!pos.tryMake(x.m)) continue;
          let sc;
          try { sc = -S.nm(depth - 1, -INF, -alpha, 1); } finally { pos.unmake(); }
          scored.push({ m: x.m, ref: x.ref, score: sc });
          scored.sort((a, c) => c.score - a.score);
        }
      } catch (e) {
        if (e !== TIMEOUT) throw e;
        // yarım kalan derinlik: önceki sonucu kullan; ama yeni bir hamle
        // önceki en iyiden kesin olarak üstün çıktıysa onu öne al
        if (result && scored.length && scored[0].ref !== result[0].ref && scored[0].score > (scored.find((s) => s.ref === result[0].ref) || { score: INF }).score) {
          const top = scored[0];
          result = [top, ...result.filter((s) => s.ref !== top.ref)];
        }
        break;
      }
      result = scored;
      ms = scored.map((s) => ({ m: s.m, ref: s.ref }));
      if (result.length && Math.abs(result[0].score) > MATE - 200) break; // mat bulundu
      if (performance.now() > deadline) break;
    }
    if (!result) result = ms.map((x) => ({ ref: x.ref, score: 0 }));
    return result.map((s) => ({ ref: s.ref, score: s.score, depth: 0 }));
  }

  /** n hamlede zorunlu mat (sıradaki taraf için); ilk hamleyi {from,to,promotion} döndürür */
  function mateIn(fen, n) {
    const pos = new Pos(fen);
    const hasLegal = () => { for (const m of pos.gen([], false)) { if (pos.tryMake(m)) { pos.unmake(); return true; } } return false; };
    const rec = (k) => {
      const list = pos.gen([], false);
      // önce şah çeken hamleler: mat daha hızlı bulunur
      for (const m of list) {
        if (!pos.tryMake(m)) continue;
        let ok;
        const check = pos.inCheck();
        if (!hasLegal()) ok = check;
        else if (k === 1) ok = false;
        else {
          ok = true;
          for (const r of pos.gen([], false)) {
            if (!pos.tryMake(r)) continue;
            const s = rec(k - 1);
            pos.unmake();
            if (!s) { ok = false; break; }
          }
        }
        pos.unmake();
        if (ok) return m;
      }
      return null;
    };
    const m = rec(n);
    if (!m) return null;
    const pr = mPromo(m);
    return { from: sqName(mFrom(m)), to: sqName(mTo(m)), promotion: pr ? TYPE_CH[pr] : undefined };
  }

  /** Doğrulama: düğüm sayımı (perft) */
  function perft(fen, d) {
    const pos = new Pos(fen);
    const rec = (k) => {
      if (k === 0) return 1;
      let n = 0;
      for (const m of pos.gen([], false)) { if (pos.tryMake(m)) { n += rec(k - 1); pos.unmake(); } }
      return n;
    };
    return rec(d);
  }

  return { Pos, bestMoves, mateIn, perft, isBlocked, toBlocked, sqIdx, sqName };
}

/* Aynı motor bir Web Worker içinde de çalışır: arama sürerken sayfa donmaz,
 * "Rakip düşünüyor" göstergesi ve animasyonlar akmaya devam eder. Worker,
 * bu fonksiyonun kaynağından Blob olarak kurulur (ek dosya gerekmez). */
(function () {
  'use strict';
  const AC = (window.AC = window.AC || {});
  const Fast = shahruneFastFactory();
  let worker = null, seq = 0;
  const pending = new Map();
  function getWorker() {
    if (worker !== null) return worker;
    try {
      const src = `const F=(${shahruneFastFactory.toString()})();
        onmessage=(e)=>{const d=e.data;let out;
          try{out=F.bestMoves(d.fen,d.roots.map((u,i)=>({uci:u,ref:i})),d.opt).map(x=>({i:x.ref,score:x.score}));}
          catch(err){out={error:String(err)};}
          postMessage({id:d.id,out});};`;
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      worker.onmessage = (e) => { const r = pending.get(e.data.id); if (r) { pending.delete(e.data.id); r(e.data.out); } };
      worker.onerror = () => { worker = false; for (const r of pending.values()) r(null); pending.clear(); };
    } catch (e) { worker = false; }
    return worker;
  }
  /** bestMoves'un eşzamansız sürümü: [{ref, score}] (Worker yoksa ana iş parçacığında) */
  Fast.bestMovesAsync = function (fen, rootMoves, opt) {
    const w = getWorker();
    if (!w) return Promise.resolve(Fast.bestMoves(fen, rootMoves, opt));
    return new Promise((resolve) => {
      const id = ++seq;
      pending.set(id, (out) => {
        if (!out || out.error) resolve(Fast.bestMoves(fen, rootMoves, opt));
        else resolve(out.map((x) => ({ ref: rootMoves[x.i].ref, score: x.score })));
      });
      w.postMessage({ id, fen, roots: rootMoves.map((r) => r.uci), opt });
    });
  };
  AC.Fast = Fast;
})();
