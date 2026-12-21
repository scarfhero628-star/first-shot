/* 퍼스트샷 규칙 엔진: 화면과 무관한 규칙·확률·공 궤적. 브라우저와 자동 경기 시험에서 함께 쓴다. */
(function (root) {
  const HW = 3.05, HL = 6.705, KZ = 2.134, NET = 0.88, R = 0.037;
  const E = { HW, HL, KZ, NET, R, random: Math.random };
  const rnd = () => E.random();
  const between = (a, b) => a + (b - a) * rnd();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sign = () => (rnd() < 0.5 ? -1 : 1);
  function gauss() { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); }
  E.clamp = clamp;

  /* 상황 이름 */
  E.SIT = {
    serve: '서브', return: '리턴', drop: '드롭', drive: '드라이브', reset: '리셋',
    reach: '먼 공 커트', hands: '빠른 발리전', body: '몸쪽 공 막기', dink: '딩크', putaway: '마무리', lob: '로브', erne: '어니', lobsoft: '로브 받기', lobhard: '로브 받아치기'
  };

  /* 패들 4종: 강점 2개, 약점 2개. 딩크와 마무리는 네 자루가 같다. */
  E.PADDLES = [
    { id: 'jb', name: '젤리빈2', short: '젤리빈2', color: '#f06bb0', dark: '#a92f74', len: 1, best: ['serve', 'drop'], weak: ['return', 'drive'], line: '크게 휘는 회전으로 서브와 드롭을 떨어뜨립니다' },
    { id: 'co', name: '코랄프로', short: '코랄프로', color: '#ff8a4c', dark: '#b84a17', len: 1, best: ['reset', 'body'], weak: ['serve', 'reach'], line: '빗맞아도 흔들리지 않아 강타를 죽입니다' },
    { id: 'm1', name: 'M105', short: 'M105', color: '#3f5bd6', dark: '#1f2f85', len: 1.13, best: ['return', 'reach'], weak: ['hands', 'body'], line: '길어서 먼 공에 먼저 닿습니다' },
    { id: 'j2', name: 'J2CR', short: 'J2CR', color: '#35c3ee', dark: '#0e7ba3', len: 1, best: ['drive', 'hands'], weak: ['drop', 'reset'], line: '가장 빠른 손으로 난타를 이깁니다' }
  ];
  E.paddle = id => E.PADDLES.find(p => p.id === id);

  /* 상황별 보정 크기. 자동 경기로 네 자루의 승률이 같아지도록 맞춘 값 (어니 추가 뒤 M105 먼 공 강점을 다시 맞춤) */
  E.TUNE = {
    serve: { b: .104, w: .108 }, return: { b: .129, w: .096 }, drop: { b: .144, w: .164 }, drive: { b: .096, w: .116 },
    reset: { b: .132, w: .164 }, reach: { b: .067, w: .128 }, hands: { b: .076, w: .071 }, body: { b: .092, w: .071 }
  };

  /* 복식은 상황 비율이 달라서 따로 맞춘 값을 쓴다 */
  E.TUNE_D = {
    serve: { b: .088, w: .081 }, return: { b: .134, w: .112 }, drop: { b: .128, w: .180 }, drive: { b: .080, w: .132 },
    reset: { b: .159, w: .180 }, reach: { b: .154, w: .101 }, hands: { b: .060, w: .066 }, body: { b: .119, w: .066 }
  }; E.dbl = false;
  E.tune = () => E.dbl ? E.TUNE_D : E.TUNE;
  E.mod = (id, sit) => {
    const p = E.paddle(id), t = E.tune()[sit];
    if (!p || !t) return 0;
    return p.best.includes(sit) ? t.b : p.weak.includes(sit) ? -t.w : 0;
  };
  E.bestFor = sit => { const p = E.PADDLES.find(q => q.best.includes(sit)); return p ? p.id : null; };

  E.LEVELS = {
    easy: { name: '쉬움', s: .58, win: .20, ai: .02, sig: .80, out: .12, hint: 2 },
    normal: { name: '보통', s: .74, win: .155, ai: .10, sig: 1, out: .09, hint: 1 },
    hard: { name: '어려움', s: .94, win: .115, ai: .19, sig: 1.1, out: .07, hint: 0 }
  };

  E.RIVALS = {
    taeho: { id: 'taeho', name: '태호', title: '강서브 태호', line: '제 서브, 눈으로 따라올 수 있겠어요?', main: 'm1', swap: .45, hard: .46, wide: .24, body: .42, drive: .62, skill: 0, h: 1.86, note: '강하게 밀어붙이지만 부드러운 공에 자주 띄웁니다', softWeak: .05 },
    eunju: { id: 'eunju', name: '은주', title: '철벽 은주', line: '천천히 해요. 공은 어차피 다 돌아가니까.', main: 'co', swap: .65, hard: .30, wide: .34, body: .50, drive: .36, skill: .02, h: 1.66, note: '웬만한 강타는 다 받아내지만 좌우로 흔들면 느립니다', sideWeak: .05 },
    rina: { id: 'rina', name: '리나', title: '번개손 리나', line: '눈 깜빡이면 끝나요!', main: 'j2', swap: .60, hard: .56, wide: .20, body: .48, drive: .55, skill: .02, h: 1.72, note: '난타가 빠르지만 발밑과 몸쪽이 약합니다', bodyWeak: .07 },
    /* 투어에서 만나는 새 상대 */
    manseok: { id: 'manseok', name: '만석', title: '딩크 장인 만석', line: '딩크 하나에 30년이 들어 있지.', lose: '허허, 젊은 손이 빠르구먼.', main: 'jb', swap: .5, hard: .24, wide: .16, body: .52, drive: .26, skill: .03, h: 1.68, note: '딩크를 낮게 깔아 좀처럼 공을 띄우지 않지만 빠른 강타에는 반응이 느립니다', calm: .45, tough: .1, hardWeak: .07, tour: 1 },
    jia: { id: 'jia', name: '지아', title: '로브 마술사 지아', line: '어디로 넘어갈지 맞혀 봐요!', lose: '다음엔 더 높이 띄울 거예요!', main: 'm1', swap: .55, hard: .57, wide: .37, body: .25, drive: .39, skill: .03, h: 1.66, note: '키친 앞에서 머리 위로 넘기는 로브와 옆줄 쪽 먼 공을 섞지만 몸쪽 공에 약합니다', lob: .15, bodyWeak: .08, tour: 2 },
    doyun: { id: 'doyun', name: '도윤', title: '무결점 챔피언 도윤', line: '같은 수는 두 번 안 통해요.', lose: '좋은 경기였습니다. 진짜로.', main: 'j2', swap: .9, hard: .52, wide: .28, body: .57, drive: .38, wk: { reach: .05 }, skill: .05, h: 1.80, note: '모든 공이 고르고 습관을 빨리 읽지만 여러 공을 섞어 치면 흔들립니다', readFast: 1, mixWeak: .04, tour: 3 }
  };
  /* 연습·실전·복식에 나오는 원래 라이벌 */
  E.CLUB = ['taeho', 'eunju', 'rina'];
  E.josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? a : b; };

  /* 투어: 8강(단식) → 4강(복식, 8강에서 이긴 상대가 파트너) → 결승(단식, 새 상대). adj는 상대 수준 보정 (단식 사이드아웃 기준으로 맞춤) */
  E.TOURS = [
    { id: 'club', name: '클럽대회', place: '실내 체육관', bg: 'bg2', song: 'm3', to: 7, adj: .04, dAdj: -.04, qf: 'taeho', sf: { pt: 'taeho', op: ['eunju', 'rina'] }, fin: 'manseok', finAdj: .01, trophy: '동', title: '클럽 챔피언', pat: 'check', court: 'wood' },
    { id: 'city', name: '시·군대회', place: '공원 야외 코트', bg: 'bg1', song: 'm2', to: 11, adj: .07, dAdj: .03, qf: 'eunju', sf: { pt: 'eunju', op: ['taeho', 'manseok'] }, fin: 'jia', finAdj: 0, trophy: '은', title: '시·군 챔피언', pat: 'wave', court: 'plaza' },
    { id: 'nat', name: '전국대회', place: '야간 경기장', bg: 'bg3', song: 'm4', to: 11, adj: .08, dAdj: .04, qf: 'rina', sf: { pt: 'rina', op: ['manseok', 'jia'] }, fin: 'doyun', finAdj: .05, trophy: '금', title: '전국 챔피언', pat: 'crown', court: 'gold', trail: 'fire' }
  ];

  /* ---------- 공 궤적 ---------- */
  E.makeBall = function (o) {
    // from{x,y,z} → land{x,z}, T 비행시간, s 속도배율, clear 네트 여유, curve 옆휨, hop 바운드 높이
    const b = o, def = { curve: 0, hop: .6, keep: .55, clear: .25, s: 1 };
    for (const k in def) if (b[k] === undefined) b[k] = def[k];
    const dz = b.land.z - b.from.z, un = clamp((0 - b.from.z) / dz, .05, .95);
    const lin = b.from.y + (R - b.from.y) * un;
    const need = (NET + b.clear - lin) / (un * (1 - un));
    const nat = .5 * 9.8 * b.s * b.s * b.T * b.T;
    b.arch = b.flat ? Math.max(need, nat * .55) : Math.max(need, nat);
    const g = 9.8 * b.s * b.s;
    b.vb = Math.sqrt(2 * g * b.hop); b.g = g; b.up = b.vb / g;
    b.at = function (t) {
      const u = t / b.T;
      if (u <= 1) return {
        x: b.from.x + (b.land.x - b.from.x) * u + b.curve * Math.sin(Math.PI * u) * (1 - .3 * u),
        y: b.from.y + (R - b.from.y) * u + b.arch * u * (1 - u),
        z: b.from.z + dz * u
      };
      let tb = t - b.T, k = 1, v = b.vb, n = 0;
      let y = R + v * tb - .5 * g * tb * tb;
      const life = 2 * v / g;
      if (tb > life) { const t2 = tb - life; const v2 = v * .55; y = R + v2 * t2 - .5 * g * t2 * t2; if (y < R) y = R; n = 1; }
      const vx = (b.land.x - b.from.x) / b.T * b.keep - b.curve * 1.4 / b.T, vz = dz / b.T * b.keep;
      return { x: b.land.x + vx * tb * k, y, z: b.land.z + vz * tb, second: n };
    };
    return b;
  };
  E.netBall = function (from, tx, s) {
    const T = Math.abs(from.z) / (9 * s) + .05, hx = from.x + (tx - from.x) * .45;
    return {
      net: true, T, from, land: { x: hx, z: 0 }, s,
      at(t) {
        if (t < T) { const u = t / T; return { x: from.x + (hx - from.x) * u, y: from.y + (.62 - from.y) * u + .35 * u * (1 - u), z: from.z * (1 - u) + Math.sign(from.z) * .05 * u }; }
        const d = t - T; return { x: hx, y: Math.max(R, .62 - 4.9 * s * s * d * d), z: Math.sign(from.z) * (.05 + Math.min(d, .5) * .7) };
      }
    };
  };

  /* ---------- 랠리 ---------- */
  const PZ = [6.95, 4.75, 2.5];
  E.PZ = PZ;
  E.start = function (mode, rivalId, level, opt) {
    opt = opt || {};
    const st = {
      mode, rival: E.RIVALS[rivalId], lv: E.LEVELS[level], level, shots: 0, over: null, inc: null, await: null,
      pos: 0, opos: 0, px: 0, ox: 0, opPad: E.RIVALS[rivalId].main, opSwaps: 0, dinks: 0, even: opt.even !== false, adj: opt.adj || 0
    };
    const side = st.even ? 1 : -1;
    if (mode === 'ch2') { st.opos = 2; st.shots = 2; st.px = 0; st.ox = between(-.6, .6); st.oz = -6.6; st.inc = aiBall(st, 'return'); st.oppRuns = true; }
    else if (mode === 'ch3') { st.pos = 2; st.opos = 2; st.shots = 4; st.ox = between(-.5, .5); st.inc = aiBall(st, 'dink'); }
    else if (opt.server === 'me') { st.px = side * 1.3; st.ox = -side * 1.5; st.await = 'serve'; }
    else { st.px = side * 1.5; st.ox = -side * 1.3; st.opServe = true; st.inc = aiBall(st, 'serve'); st.shots = 1; }
    return st;
  };
  const opZ = st => st.oz !== undefined ? st.oz : -PZ[st.opos];

  function aiPaddle(st, sit) {
    const best = E.bestFor(sit);
    if (best && best !== st.opPad && st.opSwaps < 2 && rnd() < st.rival.swap) { st.opPad = best; st.opSwaps++; }
    return E.mod(st.opPad, sit);
  }

  /* 상대가 내게 보내는 공 */
  function aiBall(st, type) {
    const s = st.lv.s, t = v => v / s, oz = opZ(st), off = a => st.mid ? between(-.3, .3) : between(-a, a);
    const from = { x: st.ox - .35, y: .85, z: oz + .25 };
    const b = { by: 'op', type, s, hard: false, mustBounce: false, willOut: false, pose: 'soft' };
    let o;
    if (type === 'serve') {
      const sd = st.px >= 0 ? 1 : -1;
      from.y = .7; from.x = st.ox; from.z = -HL - .1;
      o = { land: { x: sd * between(.5, 2.6), z: between(4.2, 6.35) }, T: t(1.0), hop: .95, clear: .35, keep: .62, curve: between(-.3, .3) };
      b.bounce = true; b.mustBounce = true; b.pose = 'serve'; b.sits = { soft: 'return', hard: 'return' };
    } else if (type === 'return') {
      o = { land: { x: clamp(st.px + off(st.narrow || 1.7), -2.6, 2.6), z: between(4.6, 6.3) }, T: t(1.2), hop: .85, clear: .6, keep: .5 };
      b.bounce = true; b.mustBounce = true; b.pose = 'hit'; b.sits = { soft: 'drop', hard: 'drive' };
    } else if (type === 'feet') {
      o = { land: { x: clamp(st.px + off(.9), -2.7, 2.7), z: PZ[st.pos] - between(.9, 1.4) }, T: t(.82), hop: .42, clear: .22, keep: .5 };
      b.bounce = true; b.sits = { soft: 'reset', hard: 'drive' };
    } else if (type === 'smash') {
      b.hard = true; b.pose = 'windup'; from.y = 1.5;
      o = { land: { x: clamp(st.px + off(.8), -2.8, 2.8), z: PZ[st.pos] + between(.7, 1.6) }, T: t(.62), hop: .5, clear: .18, flat: true, keep: .6 };
      b.sits = { soft: 'reset', hard: 'drive' };
    } else if (type === 'dink') {
      o = { land: { x: clamp(st.px + off(1.1), -2.5, 2.5), z: between(.75, 1.75) }, T: t(.9), hop: .5, clear: st.rival && st.rival.tough ? .13 : .16, keep: .42 };
      b.bounce = true; b.kitchen = true; b.sits = { soft: 'dink', hard: 'hands' }; if (st.rival && st.rival.tough) b.tough = st.rival.tough;
    } else if (type === 'olob') {
      /* 상대 로브: 키친에 선 내 머리 위로 넘겨 뒤로 물러나게 한다. 튄 다음 치고, 다시 전진해야 한다 */
      from.y = .7; st.pos = 0;
      o = { land: { x: clamp(st.px + off(1.3), -2.6, 2.6), z: between(5.3, 6.3) }, T: t(1.55), hop: .85, clear: 2.6, keep: .5 };
      if (rnd() < st.lv.out * 1.3) { b.willOut = true; o.land.z = HL + between(.35, 1.0); }
      b.bounce = true; b.pose = 'soft'; b.sits = { soft: 'lobsoft', hard: 'lobhard' }; /* 어느 패들에도 유리·불리하지 않은 상황 */
    } else if (type === 'wide') {
      const sd = st.wideSign || (st.px > .4 ? -1 : st.px < -.4 ? 1 : sign());
      o = { land: { x: sd * between(2.35, 2.9), z: between(2.5, 3.0) }, T: t(1.02), hop: .5, clear: .3, keep: .45 };
      b.pose = 'reach'; b.sits = { soft: 'reach', hard: 'reach' };
    } else if (type === 'fast' || type === 'body') {
      b.hard = true; b.pose = 'windup'; from.y = 1.0;
      const dx = type === 'body' ? .26 : st.mid ? between(-.25, .25) : sign() * between(.45, .85);
      o = { land: { x: clamp(st.px + dx * 1.15, -2.95, 2.95), z: between(4.4, 5.8) }, T: t(.66), hop: .6, clear: .22, flat: true, keep: .6 };
      b.sits = type === 'body' ? { soft: 'body', hard: 'body' } : { soft: 'hands', hard: 'hands' };
    } else { /* popup */
      from.y = .6;
      o = { land: { x: clamp(st.px + off(.9), -2.4, 2.4), z: PZ[st.pos] + between(-.1, .7) }, T: t(1.35), hop: .9, clear: 1.5, keep: .4 };
      b.type = 'popup'; b.pose = 'reach'; b.sits = { soft: 'dink', hard: 'putaway' };
    }
    if (b.hard && rnd() < st.lv.out) {
      b.willOut = true;
      if (rnd() < .6) o.land.z = HL + between(.35, 1.3); else o.land.x = (o.land.x >= 0 ? 1 : -1) * (HW + between(.25, .7));
      o.clear = .62;
    }
    Object.assign(b, o, { from });
    E.makeBall(b);
    return E.contact(b, st.pos, st.px);
  }
  /* 받는 사람의 위치에 맞춰 치는 순간을 정한다 */
  E.contact = function (b, pos, px) {
    if (b.bounce) b.contact = b.T + b.up * .92;
    else { const pz = PZ[pos] - .55, u = (pz - b.from.z) / (b.land.z - b.from.z); b.contact = b.T * clamp(u, .3, .97); }
    b.hit = b.at(b.contact); b.side = b.hit.x >= px ? 1 : -1; return b;
  };
  E.ballTo = aiBall; E.rnd = rnd; E.between = between; E.gauss = gauss;

  /* 로브는 키친에서 낮은 딩크에, 어니는 키친에서 옆줄 쪽 먼 공에 쓴다 (복식 제외) */
  E.lobOk = st => !st.dbl && st.pos === 2 && !!st.inc && !st.inc.hard && st.inc.type === 'dink';
  E.erneOk = st => !st.dbl && st.pos === 2 && !!st.inc && st.inc.type === 'wide';
  E.windowFor = function (st, kind, pad, pen) {
    const b = st.inc, sit = b.sits[kind];
    let f = b.bounce ? 1.12 : b.type === 'popup' ? 1.15 : b.hard ? .92 : 1;
    if (b.willOut) f *= .7;
    if (b.tough) f *= 1 - b.tough;
    if (kind === 'hard' && E.erneOk(st)) f *= .8;
    return st.lv.win * f * (1 + 2.4 * E.mod(pad, sit) - 1.6 * (pen || 0));
  };

  const K_SIG = 2.6;
  /* 내 서브: power 0~1, ax -1~1 */
  E.serve = function (st, a) {
    const m = E.mod(a.paddle, 'serve'), err = (a.power - .82) * (1 - 1.6 * m);
    const z = -(6.0 + err * 7.2) + gauss() * .13 * (1 - K_SIG * m);
    const sd = st.px >= 0 ? -1 : 1, x = sd * (1.5 - sd * clamp(a.ax, -1, 1) * -1.35) + gauss() * .17 * (1 - K_SIG * m);
    const s = st.lv.s, from = { x: st.px + .35, y: .75, z: HL + .1 };
    const sh = { by: 'me', type: 'serve', s, land: { x, z }, T: 1.0 / s, from, hop: .95, clear: .35, keep: .62, curve: a.paddle === 'jb' ? sd * .55 : 0, q: clamp(1 - Math.abs(err) / .22, 0, 1) };
    E.makeBall(sh); st.shots = 1; st.await = null; st.inc = null;
    sh.depth = -z;
    if (-z < KZ + .02) return end(st, sh, 'op', 'short');
    if (-z > HL + .03) return end(st, sh, 'op', 'long');
    if (x * sd < -.03 || Math.abs(x) > HW + .03) return end(st, sh, 'op', 'wide');
    return st.answer ? st.answer(sh) : answer(st, sh);
  };

  function end(st, shot, winner, why) { st.over = { winner, why }; st.inc = null; return { shot, over: st.over, reply: null }; }

  /* 내 타격: kind soft|hard, ax -1~1 좌우, ad 0~1 깊이, dt 타이밍 오차(초) */
  E.hit = function (st, a) {
    const b = st.inc, kind = a.kind, sit = b.sits[kind], W = E.windowFor(st, kind, a.paddle, a.pen), r = Math.abs(a.dt) / W;
    if (r > 1) return { whiff: true, late: a.dt > 0, sit };
    const m = E.mod(a.paddle, sit) - (a.pen || 0), q = clamp(1.06 - r * r, 0, 1);
    const tight = clamp(1 - K_SIG * m, .3, 1.8) * st.lv.sig, loose = (1.28 - q) * tight;
    const s = st.lv.s, ax = clamp(a.ax, -1, 1), ad = clamp(a.ad, 0, 1);
    const erne = kind === 'hard' && E.erneOk(st), lob = !!a.lob && kind === 'soft' && E.lobOk(st);
    const soft = kind === 'soft' && sit !== 'return' && !lob, atK = st.pos === 2;
    const v = gauss() * loose * (b.hard ? 1.12 : 1) * (b.willOut ? 1.3 : 1) + (soft ? .02 : 0);
    const from = { x: b.hit.x, y: Math.max(.25, b.hit.y), z: b.hit.z };
    let tx, tz, sx, T, clear, flat = false, hop = .55, type;
    if (sit === 'return') { type = 'return'; tx = ax * 2.75; tz = -(3.6 + (kind === 'hard' ? 1.2 : 0) + ad * 1.55); sx = .36; T = (kind === 'hard' ? 1.0 : 1.3) / s; clear = .5; hop = .8; }
    else if (lob) { type = 'lob'; tx = ax * 2.6; tz = -5.6; sx = .42; T = 1.55 / s; clear = 2.3; hop = .75; }
    else if (soft) { type = sit === 'drop' ? 'drop' : sit === 'reset' || sit === 'lobsoft' ? 'reset' : 'dink'; tx = ax * 2.75; tz = -(.65 + ad * 1.2); sx = .30; T = (atK ? .88 : 1.12) / s; clear = .14; hop = .42; }
    else {
      type = sit === 'putaway' ? 'putaway' : erne ? 'erne' : atK ? 'speed' : 'drive'; flat = true;
      tx = ax * 2.85; tz = -(3.0 + ad * 3.1); sx = .38; T = (atK ? .55 : .86) / s; clear = .14; hop = .6;
      if (sit === 'putaway') { sx = .33; T = .5 / s; }
      if (erne) { sx = .32; T = .42 / s; }
    }
    const x = tx + gauss() * sx * loose, z = tz + gauss() * sx * 1.1 * loose;
    const shot = { by: 'me', type, sit, kind, s, q, from, land: { x, z: Math.min(z, -.3) }, T, clear, flat, hop, keep: soft ? .4 : .58, m };
    if (a.paddle === 'jb' && (sit === 'drop')) shot.curve = (x > from.x ? -1 : 1) * .35;
    const netAt = lob ? -1.6 : soft ? -1.18 : sit === 'putaway' ? -1.6 : -1.12, longAt = sit === 'putaway' ? 1.7 : 1.28;
    st.shots++;
    if (v < netAt) { const n = E.netBall(from, x, s); Object.assign(shot, n); return end(st, shot, 'op', 'net'); }
    if (lob) { if (v > .95) shot.land.z = -(HL + .25 + (v - .95) * 1.6); else if (v < -.42) { shot.short = true; shot.land.z = -between(3.2, 3.8); } }
    else if (!soft && v > longAt) shot.land.z = -(HL + .2 + (v - longAt) * 1.5);
    shot.float = soft ? clamp((v + .12) / 1.15, 0, 1) : 0;
    if (soft) shot.clear = .12 + shot.float * .75;
    E.makeBall(shot);
    if (erne && r > .78) return end(st, shot, 'op', 'ernefault');
    if (-shot.land.z > HL + .03) return end(st, shot, 'op', 'long');
    if (Math.abs(x) > HW + .03) return end(st, shot, 'op', 'wide');
    /* 내 위치 */
    if (sit === 'return') st.pos = 2;
    else if (st.pos < 2 && ((soft && shot.float < .55) || sit === 'putaway')) st.pos++;
    st.px = st.dbl ? st.home + clamp((b.hit.x - st.home) * .4, -.5, .5) : clamp(b.hit.x * .55, -1.6, 1.6);
    if (st.mode === 'ch2' && st.pos === 2 && soft) { st.over = { winner: 'me', why: 'reached' }; return { shot, over: st.over, reply: null }; }
    return st.answer ? st.answer(shot) : answer(st, shot);
  };

  /* 치지 않고 보낸 공 */
  E.leave = function (st) {
    const b = st.inc; st.inc = null;
    st.over = b.willOut ? { winner: 'me', why: 'letout' } : { winner: 'op', why: 'missed' };
    return st.over;
  };
  E.fault = function (st, why) { st.inc = null; st.over = { winner: 'op', why }; return st.over; };

  /* 상대의 대응: 받는지, 무엇으로 답하는지 한 번에 정한다 */
  function answer(st, sh) {
    const rv = st.rival, oz = -PZ[st.opos], s = st.lv.s;
    const hard = !!sh.flat, atK = st.opos === 2;
    let tc, cx;
    if (hard && atK) { const u = clamp((oz + .3 - sh.from.z) / (sh.land.z - sh.from.z), .3, .98); tc = sh.T * u; cx = sh.at(tc).x; }
    else if (sh.type === 'lob' && sh.short) { tc = sh.T * .72; cx = sh.at(tc).x; }
    else { tc = sh.T + sh.up * .85; cx = sh.at(tc).x; }
    const rd = st.read || {}, ox = st.ox + (rd.lean || 0), d = Math.abs(cx - ox), rel = cx - ox;
    let sit, p;
    if (sh.type === 'serve') { sit = 'return'; p = .95 - .03 * d - clamp((sh.depth - 5.2) * .05, 0, .07); }
    else if (sh.type === 'return') { sit = rnd() < rv.drive ? 'drive' : 'drop'; p = .92 - .035 * d - clamp((-sh.land.z - 4.6) * .045, 0, .08); }
    else if (sh.type === 'putaway') { sit = 'hands'; p = .30 - .12 * d; }
    else if (sh.type === 'lob') { if (sh.short) { sit = 'hands'; p = .97; } else { sit = 'reach'; p = .66 + (rd.lob || 0) * .2 - (-sh.land.z - 5.3) * .16 - .05 * Math.max(0, d - .6) + ((rv.h || 1.72) - 1.72) * 1.2; } }
    else if (sh.type === 'erne') { sit = d > 1.1 ? 'reach' : 'hands'; p = .45 - .12 * Math.max(0, d - .4); }
    else if (hard) {
      const hip = rel > -.48 && rel < -.08, feet = sh.land.z > -3.9;
      sit = hip ? 'body' : d > 1.25 ? 'reach' : 'hands';
      p = (atK ? (sh.type === 'speed' ? .76 : .86) : .82) - .17 * Math.max(0, d - .5) - (hip ? .15 + (rv.bodyWeak || 0) : 0) - (feet ? .07 + (rv.bodyWeak || 0) * .5 : 0) - .06 * (sh.q - .5);
      sh.hip = hip; p += (rd.hard || 0) * .09 + (hip ? (rd.hip || 0) * .12 : 0) - (rv.hardWeak || 0);
    } else {
      sit = d > 1.5 ? 'reach' : 'dink';
      p = .965 - .075 * Math.max(0, d - .5) - (rv.softWeak || 0) * .5 + sh.float * .05;
      if (d > 1.5) p -= (rv.sideWeak || 0);
      p -= .010 * Math.max(0, st.shots - 8);
    }
    p += aiPaddle(st, sit) * .75 + st.lv.ai * (hard ? 1 : .45) + rv.skill * .6 + (st.adj || 0);
    if (rv.mixWeak && !(rd.hard || rd.soft || rd.lean || rd.hip || rd.lob)) p -= rv.mixWeak;
    if (rv.wk && rv.wk[sit]) p -= rv.wk[sit]; /* 상대별 약한 상황 */
    p = clamp(p, .04, .985);
    const u = rnd(), res = u < p ? 'ok' : u < p + (1 - p) * (sh.type === 'putaway' ? .12 : .42) * (1 - (rv.calm || 0)) ? 'pop' : 'miss';
    sh.tc = tc; sh.cx = cx; sh.res = res; sh.opSit = sit;
    if (res === 'miss') { st.over = { winner: 'me', why: sh.type === 'putaway' ? 'putaway' : sh.type === 'lob' ? 'lob' : sh.type === 'erne' ? 'erne' : hard ? (sh.hip ? 'hip' : d > 1.25 ? 'pass' : 'forced') : 'softwin' }; return { shot: sh, over: st.over, reply: null }; }
    /* 다음 공 고르기 */
    const ch1 = st.mode === 'ch1s' || st.mode === 'ch1r';
    st.ox = clamp(cx * .8, -2.2, 2.2); st.oz = sh.type === 'serve' || sh.type === 'return' || (sh.type === 'lob' && !sh.short) ? -clamp(-sh.land.z + .7, 5, 7.1) : oz;
    if (ch1) { st.over = { winner: 'none', why: 'landed' }; return { shot: sh, over: st.over, reply: null }; }
    let type; const keep = E.random; if (st.feed) E.random = st.feed;
    if (sh.type === 'lob') { if (sh.short) type = 'smash'; else { const q = rnd(); type = res === 'pop' || q < .3 ? 'popup' : q < .65 ? 'feet' : 'fast'; st.opos = 0; st.oppBack = true; } }
    else if (res === 'pop') type = 'popup';
    else if (sh.type === 'serve') type = 'return';
    else if (sh.type === 'return') {
      if (sit === 'drive') type = rnd() < rv.body ? 'body' : 'fast';
      else type = rnd() < .16 - st.lv.ai * .5 ? 'popup' : 'dink';
    }
    else if (st.pos < 2) type = (hard || sh.float > .5) ? (rnd() < .72 ? 'smash' : 'feet') : (rnd() < (st.mode === 'ch2' ? .55 : .26 + rv.hard * .2) ? 'smash' : 'feet');
    else if (hard) type = rnd() < .50 ? (rnd() < rv.body ? 'body' : 'fast') : rnd() < .5 ? 'dink' : 'wide';
    else {
      const att = (sh.float > .55 ? .8 : rv.hard * .55) + (rd.soft || 0) * .15;
      const r = rnd();
      type = r < att ? (rnd() < rv.body ? 'body' : 'fast') : r < att + (1 - att) * (rv.wide + .12) ? 'wide' : 'dink';
      if (type === 'dink' && rv.lob && st.opos === 2 && rnd() < rv.lob * 1.6) type = 'olob';
    }
    st.inc = aiBall(st, type); E.random = keep;
    if (st.oppBack && sh.type !== 'lob') { st.oppBack = false; st.opos = 2; st.oppRuns = true; }
    if (sh.type === 'serve' || sh.type === 'return') st.opos = 2;
    st.oz = undefined;
    return { shot: sh, over: null, reply: st.inc };
  }

  /* 도전 모드용: 상대 대응을 밖에서 부르고, 공 순서를 날짜별 난수로 고정한다 */
  E.answer = (st, sh) => answer(st, sh);
  E.feedBall = function (st, type) { const keep = E.random; if (st.feed) E.random = st.feed; try { return aiBall(st, type); } finally { E.random = keep; } };
  E.seeded = function (seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  E.WHY = {
    net: '네트에 걸렸습니다', long: '길게 나갔습니다', wide: '옆으로 나갔습니다', short: '서브가 키친에 떨어졌습니다',
    missed: '공을 놓쳤습니다', letout: '아웃볼을 잘 흘려보냈습니다', twobounce: '투 바운스 규칙 위반입니다', kitchen: '키친에서 발리했습니다',
    lob: '로브가 상대 머리를 넘어갔습니다', erne: '어니로 끝냈습니다', ernefault: '어니 중 키친을 밟았습니다',
    putaway: '뜬 공을 마무리했습니다', hip: '치킨윙을 찔렀습니다', pass: '옆을 뚫었습니다', forced: '상대가 강타를 놓쳤습니다', softwin: '부드러운 공에 상대가 실수했습니다', reached: '키친 라인에 도착했습니다',
    ptnet: '파트너가 네트에 걸렸습니다', ptlong: '파트너의 공이 길었습니다', ptout: '파트너가 아웃볼을 흘려보냈습니다', ptwin: '파트너가 끝냈습니다', mid: '가운데를 갈랐습니다'
  };

  /* ---------- 자동 경기(균형 시험용) ---------- */
  E.autoRally = function (server, rival, level, bot, even, adj) {
    const st = E.start('match', rival, level, { server, even, adj });
    let pad = bot.kit[0], swaps = 0, guard = 0;
    const choose = sit => bot.kit.reduce((a, c) => E.mod(c, sit) > E.mod(a, sit) ? c : a, pad);
    if (bot.kit.length > 1) pad = choose(server === 'me' ? 'serve' : 'return');
    if (st.await === 'serve') E.serve(st, { power: .82 + gauss() * bot.sp, ax: between(-.7, .7), paddle: pad });
    while (!st.over && guard++ < 200) {
      const b = st.inc;
      if (b.willOut && rnd() < bot.read) { E.leave(st); break; }
      let kind = b.type === 'popup' ? 'hard' : st.pos < 2 ? (rnd() < .5 && !b.hard ? 'hard' : 'soft') : b.hard ? (rnd() < .6 ? 'hard' : 'soft') : rnd() < .18 ? 'hard' : 'soft';
      let pen = 0; const sit = b.sits[kind];
      if (bot.kit.length > 1 && swaps < 2) { const c = choose(sit); if (c !== pad && rnd() < bot.swap) { pad = c; swaps++; pen = rnd() < .5 ? .05 : 0; } }
      const r = E.hit(st, { kind, ax: clamp(between(-.75, .75), -1, 1), ad: between(.3, .8), dt: gauss() * bot.st, paddle: pad, pen });
      if (r.whiff) { E.fault(st, 'missed'); }
    }
    return st.over ? st.over.winner === 'me' : rnd() < .5;
  };
  E.autoMatch = function (rival, level, bot, to, adj) {
    let a = 0, b = 0, sv = rnd() < .5 ? 'me' : 'op'; to = to || 11;
    /* 사이드아웃: 서브한 쪽이 이겨야 점수, 받는 쪽이 이기면 서브권만 넘어간다 */
    let n = 0; while (!((a >= to || b >= to) && Math.abs(a - b) >= 2) && n++ < 2000) { const w = E.autoRally(sv, rival, level, bot, (sv === 'me' ? a : b) % 2 === 0, adj); if (w) { if (sv === 'me') a++; else sv = 'me'; } else { if (sv === 'op') b++; else sv = 'op'; } }
    return a > b;
  };

  root.PB = E;
  if (typeof module !== 'undefined') module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
