/* 퍼스트샷 복식 규칙: 공 담당, 콜, 파트너와 상대 두 명의 판단, 사이드아웃 점수, 스태킹 */
(function (E) {
  const { PZ, HL, HW, clamp, rnd, between, gauss } = E, HOME = 1.45, D = E.D = { HOME, MID: .55, K: null };
  /* 파트너가 승패를 혼자 정하지 않도록 난이도별로 맞춘 값 */
  D.KS = { easy: { op: .06, vsPt: .10, pt: .01, read: .45, fin: .22 }, normal: { op: .07, vsPt: .10, pt: -.02, read: .42, fin: .25 }, hard: { op: .075, vsPt: .13, pt: -.06, read: .40, fin: .30 } };
  /* 누구를 파트너로 골라도 승률이 비슷하도록 한 보정 */
  D.EDGE = { taeho: .0145, eunju: -.006, rina: -.009 };
  const useK = l => { D.K = D.KS[l]; };
  const sgn = v => (v < 0 ? -1 : 1);

  /* ---------- 점수: 서브권이 있을 때만 득점 ---------- */
  D.newMatch = (first, to) => { const m = { us: 0, them: 0, to: to || 11, serving: first, num: 2, right: { us: 'me', them: 'a' } }; m.server = m.right[first]; return m; };
  const mate = k => ({ me: 'pt', pt: 'me', a: 'b', b: 'a' }[k]), teamOf = k => (k === 'me' || k === 'pt' ? 'us' : 'them');
  D.mate = mate; D.teamOf = teamOf;
  /* 선수의 코트 좌우. 점수가 짝수면 처음 오른쪽에 섰던 사람이 오른쪽. 우리 오른쪽은 x+, 상대 오른쪽은 x- */
  D.side = (m, k) => { const t = teamOf(k), onRight = (m[t] % 2 === 0) === (m.right[t] === k); return (onRight ? 1 : -1) * (t === 'us' ? 1 : -1); };
  D.receiver = m => { const s = D.side(m, m.server), o = m.serving === 'us' ? ['a', 'b'] : ['me', 'pt']; return o.find(k => D.side(m, k) === -s); };
  D.point = (m, win) => {
    if (win === m.serving) { m[win]++; return 'point'; }
    if (m.num === 1) { m.num = 2; m.server = mate(m.server); return 'second'; }
    m.serving = win; m.num = 1; m.server = ['us', 'them'].includes(win) ? (win === 'us' ? ['me', 'pt'] : ['a', 'b']).find(k => D.side(m, k) === (win === 'us' ? 1 : -1)) : null; return 'sideout';
  };
  D.done = m => Math.max(m.us, m.them) >= m.to && Math.abs(m.us - m.them) >= 2;

  /* ---------- 랠리 시작 ---------- */
  D.start = function (o) {
    useK(o.level); const lv = E.LEVELS[o.level], ids = o.opp || E.CLUB.filter(k => k !== o.partner);
    const mk = (id, key) => ({ id, key, pad: E.RIVALS[id].main, swaps: 0, pos: 2, x: 0, home: 0 });
    const st = { dbl: true, mode: 'dbl', lv, level: o.level, rival: E.RIVALS[ids[0]], shots: 0, over: null, inc: null, await: null, pos: 2, opos: 2, stack: o.stack || '', pt: mk(o.partner, 'pt'), O: [mk(ids[0], 'a'), mk(ids[1], 'b')], even: true, adj: o.adj || 0 };
    st.answer = sh => answer(st, sh);
    if (o.practice) { st.home = o.stack === 'L' ? -HOME : o.stack === 'R' ? HOME : (rnd() < .5 ? -1 : 1) * HOME; st.px = st.home; seat(st.pt, -st.home); seat(st.O[0], -HOME); seat(st.O[1], HOME); st.shots = 4; st.inc = feed(st, st.O[rnd() < .5 ? 0 : 1], 'dink'); return st; }
    const m = o.match, sv = m.server, rc = D.receiver(m); st.server = sv; st.recv = rc;
    st.home = D.side(m, 'me') * HOME; st.px = st.home; seat(st.pt, D.side(m, 'pt') * HOME); for (const q of st.O) seat(q, D.side(m, q.key) * HOME);
    if (m.serving === 'us') {
      st.pos = 0; st.pt.pos = 0; for (const q of st.O) q.pos = q.key === rc ? 0 : 2;
      if (sv === 'me') { st.px = sgn(st.home) * 1.3; st.await = 'serve'; } else st.await = 'ptserve';
    } else {
      for (const q of st.O) q.pos = 0; st.pos = rc === 'me' ? 0 : 2; st.pt.pos = rc === 'pt' ? 0 : 2; st.opServe = true; st.shots = 1;
      const q = st.O.find(v => v.key === sv), t = rc === 'me' ? st.home : st.pt.home;
      const b = E.ballTo({ lv, px: t, pos: 0, ox: q.x, oz: -HL - .1 }, 'serve'); b.hitter = q; b.who = rc; b.lock = true; st.inc = rc === 'me' ? E.contact(b, 0, st.px) : E.contact(b, 0, st.pt.x);
    }
    return st;
  };
  function seat(p, x) { p.home = x; p.x = x; }
  const stackNow = st => { if (!st.stack) return; st.home = st.stack === 'L' ? -HOME : HOME; st.px = st.home; st.pt.home = -st.home; st.pt.x = st.pt.home; };

  /* ---------- 상대가 우리에게 보내는 공 ---------- */
  function feed(st, o, type) {
    const r = rnd(), lag = st.pos !== st.pt.pos ? (st.pos < st.pt.pos ? 'me' : 'pt') : null;
    let to = r < .25 && type !== 'body' && type !== 'wide' ? 'mid' : r < .64 ? 'me' : 'pt'; if (lag && rnd() < .35) to = lag;
    const left = st.home < 0 ? 'me' : 'pt', T = k => k === 'me' ? { x: st.px, home: st.home, pos: st.pos } : st.pt;
    const t = to === 'mid' ? { x: 0, home: 0, pos: T(left).pos } : T(to);
    const b = E.ballTo({ lv: st.lv, px: t.x, pos: t.pos, ox: o.x, oz: type === 'return' ? -6.4 : -PZ[o.pos], mid: to === 'mid', narrow: .95, wideSign: sgn(t.home || 1) }, type);
    b.hitter = o; b.callable = Math.abs(b.hit.x) <= D.MID && type !== 'body';
    let who = to === 'mid' || b.callable ? left : (type === 'body' || type === 'wide') ? to : (sgn(b.hit.x) === sgn(st.home) ? 'me' : 'pt');
    b.mid = b.callable; return assign(st, b, who);
  }
  function assign(st, b, who) { b.who = who; return who === 'me' ? E.contact(b, st.pos, st.px) : E.contact(b, st.pt.pos, st.pt.x); }
  /* 내 콜. 가운데 공은 자유롭게, 가까운 파트너 공은 무리해서 가져온다 */
  D.call = function (st, b, who) {
    if (!b || b.lock || b.called || b.who === who) return b && b.who === who ? 'already' : '';
    if (!b.callable && Math.abs(b.hit.x) > 1.5) return 'far';
    b.called = true; if (!b.callable) b.poach = true; assign(st, b, who); return 'ok';
  };

  /* ---------- 상대 두 명의 대응 ---------- */
  function pad(p, sit) { const best = E.bestFor(sit); if (best && best !== p.pad && p.swaps < 2 && rnd() < E.RIVALS[p.id].swap) { p.pad = best; p.swaps++; } return E.mod(p.pad, sit); }
  function meet(sh, o) {
    const oz = -PZ[o.pos], hard = !!sh.flat;
    if (hard && o.pos === 2) { const u = clamp((oz + .3 - sh.from.z) / (sh.land.z - sh.from.z), .3, .98), t = sh.T * u; return { tc: t, cx: sh.at(t).x }; }
    const t = sh.T + sh.up * .85; return { tc: t, cx: sh.at(t).x };
  }
  function answer(st, sh) {
    const s = st.lv.s, hard = !!sh.flat;
    if (sh.type === 'serve' || sh.type === 'return') stackNow(st);
    if (!hard && sh.type !== 'serve' && sh.type !== 'return' && sh.float < .55) { const k = Math.max(st.pos, st.pt.pos); st.pos = st.pt.pos = sh.by === 'pt' ? Math.min(2, k + (k < 2 ? 1 : 0)) : k; }
    let o, mid = false;
    if (sh.type === 'serve') o = st.O.find(q => q.key === st.recv);
    else { const c = meet(sh, st.O[0]).cx; mid = Math.abs(c) < .32; o = st.O.find(q => sgn(q.home) === (Math.abs(c) < .45 ? 1 : sgn(c))); }
    const { tc, cx } = meet(sh, o), rv = E.RIVALS[o.id], d = Math.abs(cx - o.x), rel = cx - o.x, atK = o.pos === 2; let sit, p;
    if (sh.type === 'serve') { sit = 'return'; p = .95 - .03 * d - clamp((sh.depth - 5.2) * .05, 0, .07); }
    else if (sh.type === 'return') { sit = rnd() < rv.drive ? 'drive' : 'drop'; p = .92 - .035 * d - clamp((-sh.land.z - 4.6) * .045, 0, .08); }
    else if (sh.type === 'putaway') { sit = 'hands'; p = .34 - .12 * d; }
    else if (hard) {
      const hip = rel > -.48 && rel < -.08, feet = sh.land.z > -3.9; sit = hip ? 'body' : d > 1.1 ? 'reach' : 'hands';
      p = (atK ? (sh.type === 'speed' ? .78 : .87) : .82) - .17 * Math.max(0, d - .5) - (hip ? .15 + (rv.bodyWeak || 0) : 0) - (feet ? .07 : 0) - .06 * (sh.q - .5); sh.hip = hip;
    } else { sit = d > 1.0 ? 'reach' : 'dink'; p = .965 - .075 * Math.max(0, d - .5) - (rv.softWeak || 0) * .5 + sh.float * .05; if (d > 1.0) p -= rv.sideWeak || 0; p -= .010 * Math.max(0, st.shots - 10); }
    if (mid) p -= .05;
    const fin = sh.type === 'putaway';
    p += fin ? (sh.by === 'pt' ? D.K.fin : 0) : D.K.op * (hard ? 1 : .35) + (sh.by === 'pt' ? D.K.vsPt * (hard ? 1 : .3) : 0);
    p = clamp(p + pad(o, sit) * .75 + st.lv.ai * (hard ? 1 : .45) + rv.skill * .6 + (st.adj || 0) - (hard ? rv.hardWeak || 0 : 0), .04, .985);
    const u = rnd(), res = u < p ? 'ok' : u < p + (1 - p) * (sh.type === 'putaway' ? .12 : .42) ? 'pop' : 'miss';
    Object.assign(sh, { tc, cx, res, opSit: sit, taker: o });
    if (res === 'miss') { st.inc = null; st.over = { winner: 'me', why: sh.by === 'pt' ? 'ptwin' : sh.type === 'putaway' ? 'putaway' : mid ? 'mid' : hard ? (sh.hip ? 'hip' : 'forced') : 'softwin' }; return { shot: sh, over: st.over, reply: null }; }
    o.x = o.home + clamp((cx - o.home) * .5, -.7, .7);
    const low = Math.min(st.pos, st.pt.pos); let type;
    if (res === 'pop') type = 'popup';
    else if (sh.type === 'serve') type = 'return';
    else if (sh.type === 'return') type = sit === 'drive' ? (rnd() < rv.body ? 'body' : 'fast') : rnd() < .16 - st.lv.ai * .5 ? 'popup' : 'dink';
    else if (low < 2) type = (hard || sh.float > .5) ? (rnd() < .72 ? 'smash' : 'feet') : (rnd() < .26 + rv.hard * .2 ? 'smash' : 'feet');
    else if (hard) type = rnd() < .5 ? (rnd() < rv.body ? 'body' : 'fast') : rnd() < .5 ? 'dink' : 'wide';
    else { const att = sh.float > .55 ? .8 : rv.hard * .5, r = rnd(); type = r < att ? (rnd() < rv.body ? 'body' : 'fast') : r < att + (1 - att) * (rv.wide + .10) ? 'wide' : 'dink'; }
    if (sh.type === 'return') for (const q of st.O) q.pos = 2;
    st.shots++; st.inc = feed(st, o, type); if (sh.type === 'serve') o.pos = 2;
    return { shot: sh, over: null, reply: st.inc };
  }

  /* ---------- 파트너 ---------- */
  D.partnerServe = function (st) {
    const P = st.pt, s = st.lv.s, sd = P.home >= 0 ? -1 : 1, m = pad(P, 'serve'), from = { x: P.home + .35, y: .75, z: HL + .1 }, bad = rnd() < .03 - m * .1;
    const sh = { by: 'pt', type: 'serve', s, land: { x: sd * between(.5, 2.5), z: bad ? -(HL + .4) : -between(4.6, 6.4) }, T: 1 / s, from, hop: .95, clear: .35, keep: .62, curve: P.pad === 'jb' ? sd * .5 : 0, q: .7 };
    E.makeBall(sh); sh.depth = -sh.land.z; st.shots = 1; st.await = null;
    if (bad) { st.over = { winner: 'op', why: 'ptlong' }; return { shot: sh, over: st.over, reply: null }; }
    return answer(st, sh);
  };
  const BASE = { serve: .95, return: .90, feet: .88, smash: .76, dink: .955, wide: .86, fast: .78, body: .73, popup: .965 };
  D.partner = function (st) {
    const b = st.inc, P = st.pt, R = E.RIVALS[P.id], s = st.lv.s;
    if (b.willOut && rnd() < D.K.read) { st.inc = null; st.over = { winner: 'me', why: 'ptout' }; return { leave: true, over: st.over }; }
    const hardP = { serve: 1, return: R.drive * .8, feet: .18, smash: .28, dink: R.hard * .32, wide: .22, fast: .35 + R.hard * .4, body: .3 + R.hard * .3, popup: .95 }[b.type], kind = rnd() < hardP ? 'hard' : 'soft', sit = b.sits[kind];
    let p = BASE[b.type] - .10 * Math.max(0, Math.abs(b.hit.x - P.x) - .9) - (b.poach ? .07 : 0) - (b.willOut ? .12 : 0);
    p = clamp(p + D.K.pt + D.EDGE[P.id] + pad(P, sit) * .75 + st.lv.ai * (b.hard ? 1 : .45) + R.skill * .6, .05, .985);
    const u = rnd(), res = u < p ? 'ok' : u < p + (1 - p) * .42 ? 'pop' : 'miss', from = { x: b.hit.x, y: Math.max(.25, b.hit.y), z: b.hit.z }, atK = P.pos === 2;
    st.shots++; P.x = P.home + clamp((b.hit.x - P.home) * .5, -.6, .6);
    if (res === 'miss') {
      const n = rnd() < .6 ? E.netBall(from, between(-1.5, 1.5), s) : E.makeBall({ from, land: { x: between(-2, 2), z: -(HL + between(.3, 1)) }, T: .9 / s, s, clear: .4 });
      Object.assign(n, { by: 'pt', type: 'miss', q: .2, kind }); st.inc = null; st.over = { winner: 'op', why: n.net ? 'ptnet' : 'ptlong' }; return { shot: n, over: st.over, reply: null };
    }
    const o = st.O[rnd() < .5 ? 0 : 1], aimX = () => { const r = rnd(); return r < .34 ? between(-.4, .4) : r < .6 ? sgn(o.home) * between(1.9, 2.6) : o.home + between(-.7, .7); };
    let sh = { by: 'pt', sit, kind, s, q: .72, from };
    if (sit === 'return') Object.assign(sh, { type: 'return', land: { x: aimX(), z: -between(4.6, 6.1) }, T: 1.1 / s, clear: .5, hop: .8, keep: .58, float: 0 });
    else if (kind === 'soft' || res === 'pop') { sh.kind = 'soft'; Object.assign(sh, { type: sit === 'drop' ? 'drop' : sit === 'reset' ? 'reset' : 'dink', land: { x: aimX(), z: -between(.7, 1.7) }, T: (atK ? .88 : 1.12) / s, hop: .42, keep: .4, float: res === 'pop' ? .8 : clamp(Math.abs(gauss()) * .22, 0, .5) }); sh.clear = .12 + sh.float * .75; }
    else { const fin = sit === 'putaway', hip = rnd() < .3, oz = -PZ[2] + .3; let tx = aimX(); const tz = -between(3.4, 5.6); if (hip) tx = clamp(from.x + (o.x - .28 - from.x) / ((oz - from.z) / (tz - from.z)), -2.9, 2.9); Object.assign(sh, { type: fin ? 'putaway' : atK ? 'speed' : 'drive', flat: true, land: { x: tx, z: tz }, T: (fin ? .5 : atK ? .55 : .86) / s, clear: .14, hop: .6, keep: .58, float: 0 }); }
    E.makeBall(sh); if (sit === 'return') P.pos = 2; st.inc = null;
    return answer(st, sh);
  };

  /* ---------- 자동 경기(균형 시험용) ---------- */
  D.autoRally = function (st, bot) {
    let pd = bot.kit[0], swaps = 0, n = 0; const choose = sit => bot.kit.reduce((a, c) => E.mod(c, sit) > E.mod(a, sit) ? c : a, pd);
    if (bot.kit.length > 1) pd = choose(st.await === 'serve' ? 'serve' : 'return');
    if (st.await === 'serve') E.serve(st, { power: .82 + gauss() * bot.sp, ax: between(-.7, .7), paddle: pd }); else if (st.await === 'ptserve') D.partnerServe(st);
    while (!st.over && n++ < 300) {
      const b = st.inc; if (b.who === 'pt') { D.partner(st); continue; }
      if (b.willOut && rnd() < bot.read) { E.leave(st); break; }
      const kind = b.type === 'popup' ? 'hard' : st.pos < 2 ? (rnd() < .5 && !b.hard ? 'hard' : 'soft') : b.hard ? (rnd() < .6 ? 'hard' : 'soft') : rnd() < .18 ? 'hard' : 'soft', sit = b.sits[kind]; let pen = b.poach ? .08 : 0;
      if (bot.kit.length > 1 && swaps < 2) { const c = choose(sit); if (c !== pd && rnd() < bot.swap) { pd = c; swaps++; if (rnd() < .5) pen += .05; } }
      if (bot.log) bot.log[sit] = (bot.log[sit] || 0) + 1;
      const r = E.hit(st, { kind, ax: between(-.75, .75), ad: between(.3, .8), dt: gauss() * bot.st, paddle: pd, pen }); if (r.whiff) E.fault(st, 'missed');
    }
    return st.over ? st.over.winner === 'me' : rnd() < .5;
  };
  D.autoMatch = function (partner, level, bot, to, stack, x) {
    const m = D.newMatch(rnd() < .5 ? 'us' : 'them', to); let n = 0;
    while (!D.done(m) && n++ < 400) D.point(m, D.autoRally(D.start(Object.assign({ level, partner, match: m, stack }, x)), bot) ? 'us' : 'them');
    m.rallies = n; return m;
  };
  if (typeof module !== 'undefined') module.exports = E;
})(typeof window !== 'undefined' ? window.PB : globalThis.PB || require('./engine.js'));
