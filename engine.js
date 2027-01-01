/*! Gomoku © 2026 Anan-up (MIT), adapted for Toy. See LICENSE.txt. */
(function gomokuProgram(global) {
  'use strict';

  // Worker 优先；仅在本线程实际搜索时才构造棋型表和置换表。
  function createEngine() {
    var N = 15;
    var N2 = 225;
    var EMPTY = 0, BLACK = 1, WHITE = 2;
    var WIN_SCORE = 1e9;
    var INF = 1e9;
    var DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

    function other(c) { return c === BLACK ? WHITE : BLACK; }

    // =====================================================================
    // 1. 预计算：9 格线索引 + 棋型编码表
    //    LINE9[idx*4+d] = 以 idx 为中心、方向 d 上 -4..4 共 9 格的格号（-1 出界）
    //    棋型等级：0 无 / 1 活二 / 2 眠三 / 3 活三 / 4 冲四 / 5 活四 / 6 五连
    // =====================================================================
    var LINE9 = new Array(N2 * 4);
    (function buildLines() {
      for (var y = 0; y < N; y++) {
        for (var x = 0; x < N; x++) {
          var idx = y * N + x;
          for (var d = 0; d < 4; d++) {
            var dx = DIRS[d][0], dy = DIRS[d][1];
            var a = new Int16Array(9);
            for (var k = -4; k <= 4; k++) {
              var nx = x + dx * k, ny = y + dy * k;
              a[k + 4] = (nx < 0 || nx >= N || ny < 0 || ny >= N) ? -1 : ny * N + nx;
            }
            LINE9[idx * 4 + d] = a;
          }
        }
      }
    })();

    // 每个空点假定自己落子，穷举穿过它的五格窗口。按实际胜点去重，
    // 可识别同方向的双跳四，并排除“两端再隔一格就被堵”的假活三。
    var PAT = new Uint8Array(19683);
    (function buildPat() {
      var pairs = new Uint8Array(9);
      for (var code = 0; code < PAT.length; code++) {
        if (((code / 81) | 0) % 3 !== 1) continue;
        var x = code, walls = 0, space = 0;
        for (var i = 0; i < 9; i++, x = (x / 3) | 0) {
          if (x % 3 === 2) walls |= 1 << i;
          else if (x % 3 === 0) space |= 1 << i;
        }
        var wins = 0, level = 0;
        pairs.fill(0);
        for (var j = 0; j <= 4; j++) {
          var mask = 31 << j;
          if (walls & mask) continue;
          var empties = space & mask;
          if (!empties) { level = 6; break; }
          var rest = empties & (empties - 1);
          if (!rest) { wins |= empties; continue; }
          var tail = rest & (rest - 1);
          if (!tail) {
            var a = 31 - Math.clz32(rest), b = 31 - Math.clz32(empties ^ rest);
            level = (pairs[a] || pairs[b]) ? 3 : Math.max(2, level);
            pairs[a] = pairs[b] = 1;
          } else if (!(tail & (tail - 1))) level = Math.max(level, 1);
        }
        PAT[code] = level === 6 ? 6 : !wins ? level : (wins & (wins - 1)) ? 5 : 4;
      }
    })();

    // 每次落子，只需给其影响的窗口增加一个三进制位值，无须重新读取整条线。
    var link = [], baseCodes = new Uint16Array(N2 * 4);
    (function buildLinks() {
      for (var p = 0; p < N2; p++) link.push([]);
      for (var i = 0; i < N2 * 4; i++) {
        baseCodes[i] = 81;
        for (var j = 0; j < 9; j++) {
          if (j === 4) continue;
          var v = LINE9[i][j], w = Math.pow(3, j);
          if (v === -1) baseCodes[i] += 2 * w;
          else link[v].push(i, w);
        }
      }
      for (var k = 0; k < N2; k++) link[k] = new Uint16Array(link[k]);
    })();

    var bd = new Int8Array(N2), nb = new Int16Array(N2);
    var SIDE = N2 * 4;
    var codeAt = new Uint16Array(SIDE * 2), TLEV = new Uint8Array(SIDE * 2);
    var hash = 0, lock = 0;
    var Z = new Int32Array(N2 * 2), locks = new Int32Array(N2 * 2);
    (function initZobrist() {
      // 位运算维持稳定的 32 位棋盘索引，独立校验第二组棋盘标签。
      var s = 20240517;
      function next() {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
        return s;
      }
      for (var i = 0; i < N2 * 2; i++) { Z[i] = next(); locks[i] = next(); }
    })();

    function bump(idx, color, delta) {
      var a = link[idx], u = delta * color, v = delta * (3 - color);
      for (var i = 0; i < a.length; i += 2) {
        var p = a[i], sq = p >> 2;
        if (bd[sq]) continue;
        var w = a[i + 1];
        var first = PAT[codeAt[p] += w * u], second = PAT[codeAt[p + SIDE] += w * v];
        if (TLEV[p] !== first) { TLEV[p] = first; recalc(sq, 0); }
        if (TLEV[p + SIDE] !== second) { TLEV[p + SIDE] = second; recalc(sq, 1); }
      }
    }

    function nbUpdate(idx, delta) {
      var x = idx % N, y = (idx / N) | 0;
      var x0 = x - 2 < 0 ? 0 : x - 2, x1 = x + 2 > N - 1 ? N - 1 : x + 2;
      var y0 = y - 2 < 0 ? 0 : y - 2, y1 = y + 2 > N - 1 ? N - 1 : y + 2;
      for (var ny = y0; ny <= y1; ny++) {
        var base = ny * N;
        for (var nx = x0; nx <= x1; nx++) {
          if (nx === x && ny === y) continue;
          nb[base + nx] += delta;
        }
      }
    }

    // 按点汇总，避免同一方向的变化在方向和格点上重复加分。
    var W_LV = [0, 18, 180, 3250, 28000, 1550000, 0];
    var thrSum = new Int32Array(2), posSum = new Int32Array(2);
    var cnt6 = new Int32Array(2), cnt5 = new Int32Array(2);
    var pf = new Int32Array(N2 * 2), grade = new Int8Array(N2 * 2);
    var POSW = new Int32Array(N2);
    for (var pi = 0; pi < N2; pi++) {
      POSW[pi] = 14 - Math.abs((pi % N) - 7) - Math.abs(((pi / N) | 0) - 7);
    }

    function weigh(p, c, m1, m2) {
      var i = 2 * p + c, old = grade[i];
      if (m1 === 4 && m2 === 4) m1 = 5; // 两条冲四的胜点必定不同
      if (old !== m1) {
        if (old === 6) cnt6[c]--;
        else if (old === 5) cnt5[c]--;
        if (m1 === 6) cnt6[c]++;
        else if (m1 === 5) cnt5[c]++;
        grade[i] = m1;
      }
      var value = W_LV[m1] + ((W_LV[m2] * 0.47) | 0);
      if (m1 === 4 && m2 === 3) value += 170000; // 四三
      if (m1 === 3 && m2 === 3) value += 68000;  // 双三
      thrSum[c] += value - pf[i]; pf[i] = value;
    }
    function recalc(p, c) {
      var off = c * SIDE + p * 4, m1 = 0, m2 = 0;
      for (var d = 0; d < 4; d++) {
        var a = TLEV[off + d];
        if (a > m1) { m2 = m1; m1 = a; } else if (a > m2) m2 = a;
      }
      weigh(p, c, m1, m2);
    }

    function make(idx, color) {
      // 回溯严格后进先出，已占点保留落子前的线状态，等撤子再恢复。
      weigh(idx, 0, 0, 0); weigh(idx, 1, 0, 0);
      posSum[color - 1] += POSW[idx];
      bd[idx] = color;
      hash ^= Z[(color - 1) * N2 + idx]; lock ^= locks[(color - 1) * N2 + idx];
      nbUpdate(idx, 1);
      bump(idx, color, 1);
    }

    function unmake(idx, color) {
      posSum[color - 1] -= POSW[idx];
      bd[idx] = EMPTY;
      hash ^= Z[(color - 1) * N2 + idx]; lock ^= locks[(color - 1) * N2 + idx];
      nbUpdate(idx, -1);
      recalc(idx, 0); recalc(idx, 1);
      bump(idx, color, -1);
    }

    function evaluate(me) {
      var mi = me - 1, oi = mi ^ 1;
      var v = thrSum[mi] - thrSum[oi] + (posSum[mi] - posSum[oi]) * 75;
      if (cnt6[oi] === 1) v -= 400000;
      return v;
    }

    function checkWin(b, idx, c) {
      var x = idx % N, y = (idx / N) | 0;
      for (var d = 0; d < 4; d++) {
        var dx = DIRS[d][0], dy = DIRS[d][1], cnt = 1;
        for (var s = 1; s < 5; s++) {
          var nx = x + dx * s, ny = y + dy * s;
          if (nx < 0 || nx >= N || ny < 0 || ny >= N) break;
          if (b[ny * N + nx] !== c) break;
          cnt++;
        }
        for (s = 1; s < 5; s++) {
          nx = x - dx * s; ny = y - dy * s;
          if (nx < 0 || nx >= N || ny < 0 || ny >= N) break;
          if (b[ny * N + nx] !== c) break;
          cnt++;
        }
        if (cnt >= 5) return true;
      }
      return false;
    }

    // =====================================================================
    // 3. 着法生成：按威胁分层，保证不漏关键防守点
    // =====================================================================
    var candIdx = new Int32Array(N2);
    var candSc = new Int32Array(N2);
    function genMoves(me, limit, ttMove, ply) {
      var i, n = 0, k;
      if (cnt6[me - 1]) return [firstAt(me, 6)];
      if (cnt6[2 - me]) return [firstAt(3 - me, 6)];
      if (cnt5[me - 1]) return [firstAt(me, 5)];
      for (i = 0; i < N2; i++) {
        if (bd[i] !== EMPTY || nb[i] === 0) continue;
        var a = i * 2 + me - 1, b = a ^ 1;
        candIdx[n] = i;
        candSc[n] = pf[a] + ((pf[b] * 1.04) | 0) + POSW[i];
        n++;
      }

      var out = [];
      var want = Math.min(limit, n);
      for (var t = 0; t < want; t++) {
        var bi = -1, bs = -1;
        for (var a = t; a < n; a++) {
          if (candSc[a] > bs) { bs = candSc[a]; bi = a; }
        }
        if (bi < 0) break;
        var ti = candIdx[t]; candIdx[t] = candIdx[bi]; candIdx[bi] = ti;
        var ts = candSc[t]; candSc[t] = candSc[bi]; candSc[bi] = ts;
        out.push(candIdx[t]);
      }

      // 置换表着法、杀手着法即使没排进前 K 也要强制试一遍，
      // 否则浅层发现的好棋到深层就被裁掉了（对手的最佳应手常常静态分并不高）
      function usable(v) { return v >= 0 && v < N2 && bd[v] === EMPTY && nb[v] > 0; }
      if (usable(ttMove) && out.indexOf(ttMove) < 0) out.push(ttMove);
      var k1 = -1, k2 = -1;
      if (ply >= 0) { k1 = killer1[ply]; k2 = killer2[ply]; }
      if (usable(k1) && out.indexOf(k1) < 0) out.push(k1);
      if (usable(k2) && out.indexOf(k2) < 0) out.push(k2);
      var pri = [];
      if (ttMove >= 0 && out.indexOf(ttMove) >= 0) pri.push(ttMove);
      if (k1 >= 0 && out.indexOf(k1) >= 0 && pri.indexOf(k1) < 0) pri.push(k1);
      if (k2 >= 0 && out.indexOf(k2) >= 0 && pri.indexOf(k2) < 0) pri.push(k2);
      for (k = 0; k < out.length; k++) {
        var v = out[k];
        if (pri.indexOf(v) < 0) pri.push(v);
      }
      return pri;
    }

    // =====================================================================
    // 4. 置换表
    // =====================================================================
    var TT_BITS = 16, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
    var ttLock = new Int32Array(TT_SIZE);
    var ttKey = new Int32Array(TT_SIZE);
    var ttMove = new Int16Array(TT_SIZE);
    var ttScore = new Int32Array(TT_SIZE);
    var ttDepth = new Int8Array(TT_SIZE);
    var ttFlag = new Int8Array(TT_SIZE);

    // =====================================================================
    // 5. 搜索：PVS + 静态搜索
    // =====================================================================
    var nodes = 0, deadline = 0, timeout = false;
    var killer1 = new Int16Array(96);
    var killer2 = new Int16Array(96);
    var tickMask = 255;

    // 延伸所有唯一应手。若无须挡五而已有活四点，双方最佳应对下两手可赢。
    function qfive(me, ply, qd) {
      var opp = other(me);
      if (cnt6[me - 1]) return WIN_SCORE - ply;
      if (cnt6[opp - 1] >= 2) return -WIN_SCORE + ply + 1;
      if (!cnt6[opp - 1]) {
        if (cnt5[me - 1]) return WIN_SCORE - ply - 2;
        return evaluate(me);
      }
      if (qd <= 0) return evaluate(me);
      var m = firstAt(opp, 6);
      make(m, me);
      var v = -qfive(opp, ply + 1, qd - 1);
      unmake(m, me);
      return v;
    }

    function negamax(depth, alpha, beta, me, ply) {
      if ((++nodes & tickMask) === 0 && Date.now() >= deadline) { timeout = true; return 0; }
      if (timeout) return 0;

      var key = hash, ti = key & TT_MASK, ttm = -1;
      if (cnt6[me - 1]) return WIN_SCORE - ply;
      if (cnt6[2 - me] > 1) return -WIN_SCORE + ply + 1;
      if (!cnt6[2 - me] && cnt5[me - 1]) return WIN_SCORE - ply - 2;
      if (ttDepth[ti] >= 0 && ttKey[ti] === key && ttLock[ti] === lock) {
        ttm = ttMove[ti];
        if (ttDepth[ti] >= depth) {
          var ts = ttScore[ti], fl = ttFlag[ti];
          if (fl === 1) return ts;
          if (fl === 2 && ts >= beta) return ts;
          if (fl === 3 && ts <= alpha) return ts;
        }
      }

      if (depth <= 0) return qfive(me, ply, 8);

      var opp = other(me);
      var limit = depth >= 9 ? 16 : depth >= 6 ? 13 : depth >= 3 ? 10 : 8;
      var moves = genMoves(me, limit, ttm, ply);
      if (!moves.length) return 0;

      var alpha0 = alpha, best = -INF, bestMove = -1, k, m, val;
      for (k = 0; k < moves.length; k++) {
        m = moves[k];
        make(m, me);
        if (checkWin(bd, m, me)) val = WIN_SCORE - ply;
        else if (k === 0) val = -negamax(depth - 1, -beta, -alpha, opp, ply + 1);
        else {
          val = -negamax(depth - 1, -alpha - 1, -alpha, opp, ply + 1);
          if (val > alpha && val < beta && !timeout) val = -negamax(depth - 1, -beta, -alpha, opp, ply + 1);
        }
        unmake(m, me);
        if (timeout) return 0;

        if (val > best) {
          best = val; bestMove = m;
          if (val > alpha) {
            alpha = val;
            if (alpha >= beta) {
              if (killer1[ply] !== m) { killer2[ply] = killer1[ply]; killer1[ply] = m; }
              break;
            }
          }
        }
      }

      var flag = best <= alpha0 ? 3 : (best >= beta ? 2 : 1);
      ttLock[ti] = lock; ttKey[ti] = key; ttDepth[ti] = depth; ttFlag[ti] = flag;
      ttScore[ti] = best;
      ttMove[ti] = bestMove;
      return best;
    }

    // =====================================================================
    // 6. 强制胜搜索。攻击方可限定候选，防守方必须覆盖全部可行反击。
    // =====================================================================
    function firstAt(c, lv) {
      for (var i = c - 1; i < N2 * 2; i += 2) if (grade[i] === lv) return i >> 1;
      return -1;
    }

    function attacks(me, allowThree) {
      var list = [], a = me - 1;
      for (var i = a; i < N2 * 2; i += 2)
        if (grade[i] >= (allowThree ? 3 : 4)) list.push(i >> 1);
      list.sort(function (x,y) {
        return (pf[2*y+a] + (pf[2*y+1-a] >> 2)) - (pf[2*x+a] + (pf[2*x+1-a] >> 2));
      });
      return list;
    }

    // 攻方已有一个能造双杀的位置。守方必须占住这个位置、堵住其中一个
    // 胜点，或抢先形成自己的冲四。别处的空点不会改变已确定的连线。
    function defenses(me) {
      var fork = firstAt(me, 5), list = [fork], i;
      make(fork, me);
      for (i = me - 1; i < 2 * N2 && list.length < 3; i += 2)
        if (grade[i] === 6) list.push(i >> 1);
      unmake(fork, me);
      if (list.length !== 3) return null;
      for (i = 2 - me; i < 2 * N2; i += 2)
        if (grade[i] >= 4 && list.indexOf(i >> 1) < 0) list.push(i >> 1);
      return list;
    }

    function forcing(me, depth, threes, ctx) {
      if (ctx.stop) return -1;
      if (++ctx.nodes > ctx.limit || ((ctx.nodes & 15) === 0 && Date.now() >= ctx.deadline)) {
        ctx.stop = true; return -1;
      }
      var opp = 3 - me, my = me - 1, their = opp - 1;
      if (cnt6[my]) return firstAt(me, 6);
      if (!depth || cnt6[their] > 1) return -1;
      if (!cnt6[their] && cnt5[my]) return firstAt(me, 5);
      if (depth === 1 && !cnt6[their]) return -1;
      var moves = cnt6[their] ? [firstAt(opp, 6)] : attacks(me, threes > 0);
      for (var k = 0; k < moves.length; k++) {
        var m = moves[k], ok = false;
        make(m, me);
        if (!cnt6[their]) {
          if (cnt6[my] >= 2) ok = true;
          else if (depth > 1 && cnt6[my]) {
            // 唯一堵点可能同时反击。下一层必须遵守对方的新成五威胁。
            var block = firstAt(me, 6);
            make(block, opp);
            ok = forcing(me, depth - 1, threes, ctx) >= 0;
            unmake(block, opp);
          } else if (depth > 1 && threes > 0 && cnt5[my]) {
            var replies = defenses(me);
            ok = !!replies;
            for (var j = 0; ok && j < replies.length; j++) {
              var r = replies[j];
              make(r, opp);
              ok = forcing(me, depth - 1, threes - 1, ctx) >= 0;
              unmake(r, opp);
            }
          }
        }
        unmake(m, me);
        if (ok) return m;
        if (ctx.stop) return -1;
      }
      return -1;
    }

    function findForce(me, maxDepth, timeMs, includeThrees) {
      var ctx = {nodes: 0, limit: 65000, deadline: Date.now()+timeMs, stop:false};
      var m = forcing(me, maxDepth, 0, ctx);
      if (includeThrees && m < 0 && !ctx.stop) {
        for (var d = 2; d <= 8 && m < 0 && !ctx.stop && Date.now() < ctx.deadline; d++)
          m = forcing(me, d, Math.min(3, d - 1), ctx);
      }
      nodes += ctx.nodes;
      return m;
    }

    // =====================================================================
    // 7. 根搜索
    // =====================================================================
    function setup(board) {
      bd.fill(0); nb.fill(0); TLEV.fill(0);
      grade.fill(0); pf.fill(0);
      cnt6.fill(0); cnt5.fill(0); thrSum.fill(0); posSum.fill(0);
      hash = 0; lock = 0;
      codeAt.set(baseCodes); codeAt.set(baseCodes, SIDE);
      for (var i = 0; i < N2; i++) if (board[i]) make(i, board[i]);
      nodes = 0; timeout = false;
      killer1.fill(-1); killer2.fill(-1);
      ttDepth.fill(-1);
    }
    // 黑方开局定式：天元 + 斜向活二（白子离哪边远就走哪边），避免开局走散
    function openingMove(me) {
      if (me !== BLACK) return -1;
      var stones = 0, lastW = -1, i;
      for (i = 0; i < N2; i++) {
        if (bd[i] !== EMPTY) { stones++; if (bd[i] === WHITE) lastW = i; }
      }
      if (stones === 0) return 7 * N + 7;
      if (stones === 2 && lastW >= 0) {
        var cy = 7 * N + 7;
        if (bd[cy] !== BLACK) return -1;
        var cands = [6 * N + 6, 6 * N + 8, 8 * N + 6, 8 * N + 8];
        var wx = lastW % N, wy = (lastW / N) | 0;
        var best = -1, bestD = -1;
        for (var k = 0; k < 4; k++) {
          var p = cands[k];
          if (bd[p] !== EMPTY) continue;
          var dd = Math.abs((p % N) - wx) + Math.abs(((p / N) | 0) - wy);
          if (dd > bestD) { bestD = dd; best = p; }
        }
        if (best >= 0) return best;
      }
      return -1;
    }

    // 主线程可以在根节点间让帧。单个分支过重时，仅保留完整搜索层。
    function* search(board, me, level, sliced) {
      var t0 = Date.now(), opp = other(me);
      var reached = 0, stones = 0, i;
      var sliceEnd = t0 + 8;
      tickMask = sliced ? 31 : 255;
      setup(board);
      for (i = 0; i < N2; i++) if (bd[i] !== EMPTY) stones++;

      function result(move, vcf) {
        return { move: move, depth: reached, nodes: nodes, ms: Date.now() - t0, vcf: !!vcf };
      }
      if (!stones) return result(112);
      if (stones === N2) return result(-1);
      var opening = openingMove(me);
      if (opening >= 0) return result(opening);
      if (cnt6[me-1]) return result(firstAt(me, 6), true);
      if (cnt6[opp-1]) return result(firstAt(opp, 6));

      // 新手遵守必胜、必防。在其他局面按权重从前四个候选中选一个，不向后推演。
      if (level === 0) {
        var simple = genMoves(me, 4, -1, -1);
        var roll = Math.random();
        var pick = roll < 0.45 ? 0 : roll < 0.70 ? 1 : roll < 0.90 ? 2 : 3;
        return result(simple[Math.min(pick, simple.length - 1)]);
      }

      var master = level === 2;
      var maxDepth = master ? 14 : 4;
      var timeMs = master ? (me === BLACK ? 3200 : 1800) + (stones < 6 ? 900 : 0) : 300;
      if (sliced && !master) timeMs = Math.min(timeMs, 230);
      var end = t0 + timeMs;
      var vcfTime = sliced ? 7 : master ? 420 : 38;
      var kill = findForce(me, master ? 18 : 4, vcfTime, master);
      if (kill >= 0) return result(kill, true);

      var ordered = genMoves(me, master ? 22 : 14, -1, -1);
      if (!ordered.length) return result(bd.indexOf(EMPTY));
      var best = ordered[0];
      for (var depth = 2; depth <= maxDepth && Date.now() < end; depth++) {
        var alpha = -INF, results = [];
        for (var k = 0; k < ordered.length; k++) {
          // 当前迭代的所有分支仍须共用总时限，不能因让帧不断延后。
          var now = Date.now();
          if (sliced && now >= sliceEnd) {
            yield null;
            now = Date.now();
            sliceEnd = now + 8;
          }
          if (now >= end) break;
          var move = ordered[k];
          // 禁用 Worker 的环境仍使用同一高手时限。过长的分支先撤回并让帧，
          // 重试时复用置换表中已算完的子树。到总截止时只采用上一完整层。
          for (;;) {
            deadline = sliced ? Math.min(end, now + 10) : end;
            make(move, me);
            var val = checkWin(bd, move, me) ? WIN_SCORE : -negamax(depth - 1, -INF, -alpha, opp, 1);
            unmake(move, me);
            if (!timeout || !sliced || !master || Date.now() >= end) break;
            yield null;
            now = Date.now();
            if (now >= end) break;
            timeout = false;
            sliceEnd = now + 8;
          }
          if (timeout) break;
          results.push([move, val]);
          if (val > alpha) alpha = val;
        }
        if (results.length !== ordered.length) break;
        results.sort(function (a, b) { return b[1] - a[1]; });
        ordered = results.map(function (r) { return r[0]; });
        best = ordered[0];
        reached = depth;
        yield { move: best, depth: depth, nodes: nodes };
        if (alpha >= WIN_SCORE - 1000) return result(best);
        now = Date.now();
        if (now + (now - t0) * 0.55 > end) break;
        sliceEnd = now + 8;
      }

      // 自检：若首选可被对手连续冲四取胜，再检查次选。
      for (i = 0; i < Math.min(3, ordered.length); i++) {
        if (sliced) yield null;
        move = ordered[i];
        make(move, me);
        var bad = findForce(opp, master ? 12 : 4, sliced ? 6 : master ? 120 : 20, master) >= 0;
        unmake(move, me);
        if (!bad) return result(move);
      }
      return result(best);
    }
    return search;
  }

  var run;
  function start(job, sliced) {
    if (!run) run = createEngine();
    return run(job.board, job.color, job.level, sliced);
  }

  if (typeof document !== 'undefined' || typeof global.postMessage !== 'function') {
    global.GomokuEngine = {
      start: start,
      workerSource: function () { return '(' + gomokuProgram.toString() + ')(self);'; }
    };
  } else {
    global.onmessage = function (event) {
      var job = event.data;
      global.postMessage({ type: 'ready', id: job.id });
      var iterator = start(job, false);
      var last = 0;
      for (;;) {
        var step = iterator.next();
        if (step.done) {
          global.postMessage({ type: 'result', id: job.id, data: step.value });
          return;
        }
        var now = Date.now();
        if (step.value && now - last >= 50) {
          last = now;
          global.postMessage({ type: 'progress', id: job.id, data: step.value });
        }
      }
    };
  }
})(typeof self !== 'undefined' ? self : globalThis);
