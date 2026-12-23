/* 퍼스트샷 화면·조작·소리·진행. 규칙은 engine.js의 PB에 있다. */
(() => {
  const E = PB, T = THREE, $ = id => document.getElementById(id);
  const clamp = E.clamp, lerp = (a, b, k) => a + (b - a) * k;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---------- 저장 ---------- */
  const save = Object.assign({ level: 'easy', music: true, sfx: true, voice: true, hint: true, coach: true, tut: 0, replay: true, oneHand: false, skin: { pat: 'none', court: 'auto' }, seen: null, days: 0, clear: {}, best: {}, daily: null, trail: 0, tour: null }, (() => { try { return JSON.parse(localStorage.getItem('firstshot') || '{}'); } catch (e) { return {}; } })());
  const store = () => { try { localStorage.setItem('firstshot', JSON.stringify(save)); } catch (e) { } };

  /* ---------- 자료 ---------- */
  const url = n => (window.ASSETS && ASSETS[n]) || 'assets/' + n;
  const IMG = {}, BUF = {}, SND = {};
  const pics = ['qr.png', 'bg1.webp', 'bg2.webp', 'bg3.webp', 'title.webp', 'taeho.webp', 'taeho_m.png', 'eunju.webp', 'eunju_m.png', 'rina.webp', 'rina_m.png', 'hand.webp', 'hand_m.png', 'handL.webp', 'handL_m.png', 'taehoB.webp', 'taehoB_m.png', 'eunjuB.webp', 'eunjuB_m.png', 'rinaB.webp', 'rinaB_m.png', 'manseok.webp', 'manseok_m.png', 'jia.webp', 'jia_m.png', 'doyun.webp', 'doyun_m.png'];
  const sfx = ['hard', 'soft', 'bounce', 'net', 'whoosh', 'swap', 'cheer', 'aww', 'whistle', 'fanfare'];
  const voices = ['ch1', 'ch1r', 'ch2', 'ch3', 'match', 'deep', 'pop', 'letout', 'net', 'long', 'missed', 'bounce', 'kitchen', 'perfect', 'advance', 'reached', 'win', 'lose', 'clear', 'mp', 'hip', 'dbl', 'second', 'soUs', 'soThem', 'me_mine', 'me_yours', ...['taeho', 'eunju', 'rina'].flatMap(n => ['mine', 'yours', 'out', 'nice', 'ok'].map(k => n + '_' + k)), 't_club', 't_city', 't_nat', 't_qf', 't_sf', 't_final', 't_champ', 't_out', ...['manseok', 'jia', 'doyun'].flatMap(n => [n + '_hi', n + '_bye'])];
  const loadImg = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => { IMG[n.split('.')[0]] = i; ok(); }; i.onerror = () => no(new Error(n)); i.src = url(n); });
  async function loadBuf(key, n) {
    const u = url(n);
    if (u.startsWith('data:')) { const s = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); BUF[key] = a.buffer; }
    else { const r = await fetch(u); if (!r.ok) throw new Error(n); BUF[key] = await r.arrayBuffer(); }
  }

  /* ---------- 소리 ---------- */
  let AC = null, gS, gV, vEnd = 0, vSrc = null, music = null, mName = '';
  function audioOn() {
    if (!AC) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      AC = new C(); gS = AC.createGain(); gV = AC.createGain(); gS.connect(AC.destination); gV.connect(AC.destination); gS.gain.value = .8; gV.gain.value = 1;
      for (const k in BUF) AC.decodeAudioData(BUF[k].slice(0), b => { SND[k] = b; }, () => { });
    }
    if (AC.state === 'suspended') AC.resume();
    if (music && music.paused && save.music) music.play().catch(() => { });
  }
  function play(n, vol, rate) {
    if (!AC || !save.sfx || !SND[n]) return;
    const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = SND[n]; s.playbackRate.value = rate || 1; g.gain.value = vol === undefined ? 1 : vol; s.connect(g); g.connect(gS); s.start();
  }
  function say(n, force) {
    if (!AC || !save.voice || !SND['v_' + n]) return;
    if (AC.currentTime < vEnd) { if (!force) return; try { vSrc.stop(); } catch (e) { } }
    const s = AC.createBufferSource(); s.buffer = SND['v_' + n]; s.connect(gV); s.start(); vSrc = s; vEnd = AC.currentTime + s.buffer.duration + .2;
    if (music) { music.volume = .28; setTimeout(() => { if (music) music.volume = .6; }, s.buffer.duration * 1000); }
  }
  /* 파트너와 내 콜. 코치 음성과 따로 나온다 */
  function shout(who, k) {
    const n = 'v_' + who + '_' + k; if (!AC || !save.voice || !SND[n] || AC.currentTime < (shout.end || 0)) return;
    const q = AC.createBufferSource(); q.buffer = SND[n]; q.playbackRate.value = who === 'rina' ? 1.07 : 1; q.connect(gV); q.start(); shout.end = AC.currentTime + q.buffer.duration;
  }
  function song(n) {
    if (mName === n) return; mName = n;
    if (music) music.pause();
    music = new Audio(url(n + '.mp3')); music.loop = true; music.volume = .6;
    if (save.music && AC) music.play().catch(() => { });
  }

  /* ---------- 3D 무대 ---------- */
  const cv = $('c'), ov = $('o'), g2 = ov.getContext('2d');
  const R3 = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(56, 1, .05, 120);
  let W = 1, H = 1, DPR = 1;
  let Z = 1;
  function size() {
    W = innerWidth; H = innerHeight; DPR = Math.min(devicePixelRatio || 1, 2);
    R3.setPixelRatio(DPR); R3.setSize(W, H, false); ov.width = W * DPR; ov.height = H * DPR; cam.aspect = W / H; cam.updateProjectionMatrix();
    /* 화면이 낮으면(아이폰 사파리 주소창 등) 버튼과 글자를 화면 높이에 맞춰 줄인다. 갤럭시·홈 화면 앱처럼 넉넉하면 그대로 */
    Z = Math.max(.72, Math.min(1, H > W ? Math.min(H / 760, W / 360) : H / 380)); document.documentElement.style.setProperty('--z', Z.toFixed(3));
  }
  addEventListener('resize', size); if (window.visualViewport) visualViewport.addEventListener('resize', size); addEventListener('orientationchange', () => { setTimeout(size, 250); setTimeout(size, 700); });

  const THEMES = {
    bg1: { img: 'bg1', line: .575, near: '#75ab41', far: '#96c151', apron: '#2f8f5b', court: '#2c6fe3', kit: '#58a6ff', sky: '#3fb0f0' },
    bg2: { img: 'bg2', line: .655, near: '#dba86f', far: '#e8c08a', apron: '#e98a52', court: '#1b9aa0', kit: '#63cfc6', sky: '#f0dcc0' },
    bg3: { img: 'bg3', line: .545, near: '#1b4a59', far: '#1e5461', apron: '#27307e', court: '#6540cf', kit: '#f274b4', sky: '#17123f' }
  };
  const flat = (w, h, color, x, z, y, op) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color, transparent: op !== undefined, opacity: op === undefined ? 1 : op, depthWrite: op === undefined })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); return m; };
  const tex = src => { const t = new T.Texture(src); t.needsUpdate = true; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t; };
  let back, ground, apron, court, kitA, kitB, deepZone, boxZone;
  function buildWorld() {
    back = new T.Mesh(new T.CylinderGeometry(24, 24, 1, 48, 1, true, Math.PI - 1.135, 2.27), new T.MeshBasicMaterial({ side: T.BackSide }));
    back.position.z = 8; scene.add(back);
    ground = new T.Mesh(new T.CircleGeometry(40, 48), new T.MeshBasicMaterial()); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.02, 8); scene.add(ground);
    apron = flat(10.4, 18.6, '#fff', 0, 0, -.01); court = flat(6.1, 13.41, '#fff', 0, 0, 0);
    kitA = flat(6.1, 2.134, '#fff', 0, -1.067, .002); kitB = flat(6.1, 2.134, '#fff', 0, 1.067, .002);
    deepZone = flat(6.1, 1.7, '#ffd834', 0, -5.85, .0035, .34); boxZone = flat(3.0, 1.7, '#ffd834', 0, -5.85, .0035, .42);
    const L = .06, ln = (w, h, x, z) => flat(w, h, '#ffffff', x, z, .005);
    for (const s of [-1, 1]) { ln(L, 13.41, s * 3.02, 0); ln(6.1, L, 0, s * 6.675); ln(6.1, L, 0, s * 2.134); ln(L, 4.57, 0, s * 4.42); }
    /* 네트 */
    const nc = document.createElement('canvas'); nc.width = nc.height = 64; const q = nc.getContext('2d'); q.strokeStyle = '#10204c'; q.lineWidth = 5; q.strokeRect(0, 0, 64, 64); q.fillStyle = '#10204c22'; q.fillRect(0, 0, 64, 64);
    const nt = new T.CanvasTexture(nc); nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.repeat.set(64, 8);
    const net = new T.Mesh(new T.PlaneGeometry(6.5, .82), new T.MeshBasicMaterial({ map: nt, transparent: true, side: T.DoubleSide, depthWrite: false })); net.position.set(0, .45, 0); net.renderOrder = 3; scene.add(net);
    const box = (w, h, d, c, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); scene.add(m); return m; };
    box(6.5, .07, .03, '#ffffff', 0, .87, 0); box(.05, .84, .03, '#ffffff', 0, .43, 0);
    for (const s of [-1, 1]) { box(.09, 1.0, .09, '#10204c', s * 3.29, .5, 0); const sh = flat(.9, .16, '#000', s * 3.6, .05, .004, .16); sh.renderOrder = 1; }
    flat(6.5, .3, '#000000', 0, -.17, .006, .13);
  }
  function theme(n) {
    const t = THEMES[n], sk = (save.skin || {}).court; if (!t || (G.theme === n && G.themeSkin === sk)) return; G.theme = n; G.themeSkin = sk;
    const im = IMG[t.img], h = 24 * 2.27 * im.height / im.width;
    back.geometry.dispose(); back.geometry = new T.CylinderGeometry(24, 24, h, 48, 1, true, Math.PI - 1.135, 2.27);
    back.position.y = h * (t.line - .5); if (back.material.map) back.material.map.dispose();
    back.material.map = tex(im); back.material.needsUpdate = true;
    const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), gr = q.createRadialGradient(128, 128, 20, 128, 128, 82); gr.addColorStop(0, t.near); gr.addColorStop(1, t.far); q.fillStyle = gr; q.fillRect(0, 0, 256, 256);
    ground.material.map = new T.CanvasTexture(c); ground.material.needsUpdate = true;
    const tc = TC(n); apron.material.color.set(tc.apron); court.material.color.set(tc.court); kitA.material.color.set(tc.kit); kitB.material.color.set(tc.kit); R3.setClearColor(t.sky);
  }

  /* 공 */
  let ball, ballIn, shade, trail = [], landRing, mSoft, mHard, hipDot, bSoft, bHard, tgtO, tgtI;
  const ringMesh = (r0, r1, c, op) => { const m = new T.Mesh(new T.RingGeometry(r0, r1, 40), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .012; m.renderOrder = 2; scene.add(m); return m; };
  const TRAILS = ['#ffffff', '#8fe3ff', '#ffb35c', '#ff8fd0', '#ffe14d', '#ff6a1f'], FIRE = ['#fff3a0', '#ffd23a', '#ffb000', '#ff8a1f', '#ff5a1f', '#e8361f'];
  function buildBall() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#ffe02e'; q.fillRect(0, 0, 256, 128); q.fillStyle = '#b07a00';
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { q.beginPath(); q.ellipse(i * 32 + (j % 2) * 16, 16 + j * 32, 6.5, 6.5, 0, 0, 7); q.fill(); }
    ballIn = new T.Mesh(new T.SphereGeometry(.075, 20, 14), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) }));
    const rim = new T.Mesh(new T.SphereGeometry(.088, 16, 12), new T.MeshBasicMaterial({ color: '#3a2a00', side: T.BackSide }));
    ball = new T.Group(); ball.add(ballIn, rim); scene.add(ball); ball.visible = false;
    shade = new T.Mesh(new T.CircleGeometry(.13, 20), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .38, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = .011; shade.renderOrder = 2; scene.add(shade); shade.visible = false;
    for (let i = 0; i < 16; i++) { const m = new T.Mesh(new T.SphereGeometry(.07, 8, 6), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false })); scene.add(m); trail.push(m); }
    landRing = ringMesh(.16, .24, '#ffe02e', .9); mSoft = ringMesh(.2, .29, '#22c8f5', .95); mHard = ringMesh(.2, .29, '#ff6a3c', .95);
    const bc = document.createElement('canvas'); bc.width = 4; bc.height = 64; const bq = bc.getContext('2d'), bg = bq.createLinearGradient(0, 0, 0, 64); bg.addColorStop(0, '#ffffff00'); bg.addColorStop(1, '#ffffffff'); bq.fillStyle = bg; bq.fillRect(0, 0, 4, 64);
    const bt = new T.CanvasTexture(bc), beam = c => { const m = new T.Mesh(new T.PlaneGeometry(.16, 1.5), new T.MeshBasicMaterial({ map: bt, color: c, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide })); m.renderOrder = 5; scene.add(m); m.visible = false; return m; };
    bSoft = beam('#22c8f5'); bHard = beam('#ff7a45');
    hipDot = new T.Mesh(new T.RingGeometry(.085, .125, 28), new T.MeshBasicMaterial({ color: '#ffd834', transparent: true, depthTest: false })); hipDot.renderOrder = 6; scene.add(hipDot);
    tgtO = ringMesh(.5, .62, '#ffe02e', .95); tgtI = ringMesh(.2, .3, '#ffffff', .95); tgtO.position.y = .01; tgtI.position.y = .01;
    for (const m of [landRing, mSoft, mHard, hipDot, tgtO, tgtI]) m.visible = false;
  }

  /* 상대 선수 */
  const POSE = { ready: 0, windup: 1, hit: 2, soft: 3, reach: 4, serve: 5, win: 6, sad: 7 };
  let opp, oppShade; const rivTex = {}, ACT = [];
  function buildOpp() { for (let i = 0; i < 3; i++) ACT.push(i ? mkActor({ x: 0, z: -2.5, tx: 0, tz: -2.5, pose: 'ready', hold: 0 }) : mkActor(rv)); opp = rv.mesh; oppShade = rv.shade; for (const a of ACT) a.on = a === rv; }
  function mkActor(a) {
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { map: { value: null }, mk: { value: null }, off: { value: new T.Vector2() }, tint: { value: new T.Color('#fff') }, flip: { value: 0 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D map;uniform sampler2D mk;uniform vec2 off;uniform vec3 tint;uniform float flip;varying vec2 v;void main(){vec2 u=vec2(flip>.5?1.-v.x:v.x,v.y);u=off+u*vec2(.25,.5);vec4 c=texture2D(map,u);float m=smoothstep(.3,.8,texture2D(mk,u).r);if(c.a<.02)discard;gl_FragColor=vec4(mix(c.rgb,tint,m),c.a);}'
    });
    const m = a.mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat); m.renderOrder = 2; scene.add(m);
    const oppShade = a.shade = new T.Mesh(new T.CircleGeometry(.5, 28), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .25, depthWrite: false })); oppShade.rotation.x = -Math.PI / 2; oppShade.scale.y = .42; oppShade.position.y = .009; oppShade.renderOrder = 1; scene.add(oppShade); return a;
  }
  const rv = { x: 0, z: -6.6, tx: 0, tz: -6.6, pose: 'ready', flip: false, bob: 0 };
  function setWho(a, id, back) {
    const r = E.RIVALS[id], k = id + (back ? 'B' : ''); a.id = id; a.back = !!back;
    if (!rivTex[k]) { const t = tex(IMG[k]); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; rivTex[k] = { a: t, m: tex(IMG[k + '_m']) }; }
    const u = a.mesh.material.uniforms; u.map.value = rivTex[k].a; u.mk.value = rivTex[k].m;
    a.s = r.h / 420 * 512; a.mesh.scale.set(a.s, a.s, 1); act(a, 'ready');
  }
  const setRival = id => { setWho(rv, id); opp.userData.s = rv.s; for (const a of ACT) a.on = a === rv; };
  function act(a, p, flip, hold) { a.pose = p; a.flip = !!flip; a.hold = G.now + (hold || .5); const i = POSE[p], u = a.mesh.material.uniforms; u.off.value.set((i % 4) / 4, i < 4 ? .5 : 0); u.flip.value = flip ? 1 : 0; }
  const pose = (p, flip) => act(rv, p, flip);

  /* 내 손과 패들 (2D로 겹쳐 그림) */
  const HAND = {};
  function buildHands() {
    for (const p of E.PADDLES) {
      const b = p.len > 1 ? 'handL' : 'hand', im = IMG[b], mk = IMG[b + '_m'], c = document.createElement('canvas'), w = c.width = im.width, h = c.height = im.height, q = c.getContext('2d');
      q.fillStyle = p.color; q.fillRect(0, 0, w, h); q.fillStyle = p.dark; q.strokeStyle = p.dark; q.globalAlpha = .42; q.save(); q.translate(w * .36, h * .43); q.rotate(-.25); q.lineWidth = 16; q.lineCap = 'round';
      if (p.id === 'jb') for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 24 + i * 8; q.beginPath(); q.arc(Math.cos(a) * r * .8, Math.sin(a) * r, 7 + i % 4 * 4, 0, 7); q.fill(); }
      if (p.id === 'co') for (let j = -3; j < 4; j++) { q.beginPath(); for (let x = -220; x <= 220; x += 10) q.lineTo(x, j * 62 + Math.sin(x / 34) * 16); q.stroke(); }
      if (p.id === 'm1') for (let j = -2; j < 3; j++) { q.beginPath(); q.moveTo(j * 58, -330); q.lineTo(j * 58, 330); q.stroke(); }
      if (p.id === 'j2') for (let j = -1; j < 3; j++) { q.beginPath(); q.moveTo(-150, -160 + j * 110); q.lineTo(0, -230 + j * 110); q.lineTo(150, -160 + j * 110); q.stroke(); }
      q.restore(); skinPat(q, w * .36, h * .43, Math.min(w, h) * .4, save.skin && save.skin.pat); q.globalAlpha = .18; q.fillStyle = '#fff'; q.beginPath(); q.moveTo(w * .1, 0); q.lineTo(w * .3, 0); q.lineTo(w * .62, h * .7); q.lineTo(w * .44, h * .7); q.fill(); q.globalAlpha = 1;
      q.globalCompositeOperation = 'destination-in'; q.drawImage(mk, 0, 0); q.globalCompositeOperation = 'destination-over'; q.drawImage(im, 0, 0);
      HAND[p.id] = c;
    }
  }
  const padIcon = p => `<svg viewBox="0 0 26 36" aria-hidden="true"><rect x="3" y="${p.len > 1 ? 1 : 3}" width="20" height="${p.len > 1 ? 24 : 22}" rx="7" fill="${p.color}" stroke="#14224a" stroke-width="2.5"/><rect x="10.5" y="25" width="5" height="10" rx="2" fill="#14224a"/></svg>`;

  /* ---------- 게임 상태 ---------- */
  const G = { ph: 'off', now: 0, pad: 'jb', swaps: 2, aim: { x: .5, y: .42 }, focus: 0, slow: 0, shake: 0, flo: [], theme: '', camx: 0, camz: 8.5, fov: 46, look: 0 };
  window.__firstshot = G;
  const CH = {
    ch1: { name: '서브·리턴', no: '1장', rival: 'taeho', bg: 'bg1', song: 'm2', goal: '서브 5번과 리턴 5번 가운데 6번을 노란 구역에 깊게 넣으면 통과합니다.', tip: '서브에는 젤리빈2, 리턴에는 M105가 강합니다.' },
    ch2: { name: '서드샷·리셋', no: '2장', rival: 'eunju', bg: 'bg2', song: 'm3', goal: '부드러운 공으로 키친 라인까지 3번 전진하면 통과합니다. 기회는 다섯 번 놓칠 때까지입니다.', tip: '첫 공은 젤리빈2로 드롭, 강타가 오면 코랄프로로 리셋해 보세요.' },
    ch3: { name: '키친 전투', no: '3장', rival: 'rina', bg: 'bg3', song: 'm4', goal: '5점을 먼저 따면 통과합니다. 낮게 주고받다가 뜬 공을 강타로 끝내세요.', tip: '먼 공은 M105, 난타는 J2CR, 몸쪽 공은 코랄프로가 강합니다.' },
    dbl: { name: '2:2 복식', no: '복식', bg: 'bg3', song: 'm4' },
    tut: { name: '손풀기', no: '연습' }, c_dink: { name: '딩크 표적', no: '도전' }, c_rally: { name: '끝없는 랠리', no: '도전' }, c_wing: { name: '치킨윙 사격', no: '도전' },
    match: { name: '실전 경기', no: '실전', song: 'm4', goal: '서브권이 있을 때만 점수를 얻는 사이드아웃 방식입니다. 11점을 먼저 따고 2점 차 이상이면 이깁니다.', tip: '랠리 중 교체는 두 번까지입니다. 상대의 준비 동작을 보고 미리 바꾸세요.' }
  };
  const RBG = { taeho: ['bg1', 'm2'], eunju: ['bg2', 'm3'], rina: ['bg3', 'm4'], manseok: ['bg2', 'm3'], jia: ['bg1', 'm2'], doyun: ['bg3', 'm4'] };

  function begin(mode, rival) {
    G.lastMine = G.lastIn = null; G.try = null; G.habit = []; G.read = {}; G.readSeen = {}; G.readNote = ''; G.repCool = false; const c = CH[mode]; rival = rival || c.rival; E.dbl = mode === 'dbl'; document.body.classList.toggle('dbl', E.dbl);
    G.st = null; G.tour = G.tourNext || null; G.tourNext = null; const TT = G.tour && tourOf(G.tour.t); G.to = TT ? TT.to : 11; G.adj = TT ? (E.dbl ? TT.dAdj : TT.adj + (G.tour.r === 2 ? TT.finAdj : 0)) : 0;
    if (E.dbl) return beginDbl();
    Object.assign(G, { mode, rival, me: 0, op: 0, pips: [], server: E.random() < .5 ? 'me' : 'op', focus: 0, slow: 0, ph: 'off', over: null, stat: { hit: 0, perfect: 0, use: {}, best: 0, early: 0, late: 0 } });
    theme(TT ? TT.bg : mode === 'match' ? RBG[rival][0] : c.bg); song(TT ? TT.song : mode === 'match' ? RBG[rival][1] : c.song); setRival(rival);
    $('menu').hidden = true; $('hud').hidden = false; hudScore(); hudPads(); $('msg').className = ''; $('sit').className = '';
    G.pad = mode === 'ch1' ? 'jb' : mode === 'ch2' ? 'jb' : 'j2';
    rv.x = rv.tx = 0; rv.z = rv.tz = mode === 'ch3' ? -2.5 : -6.6; pose('ready'); camSnap(mode === 'ch3' ? 2 : 0);
    intro();
  }
  function intro() {
    if (G.tour) return tourIntro();
    const c = CH[G.mode], r = E.RIVALS[G.rival], t = document.body.classList.contains('touch');
    sheet(`<div class="who"><div class="pic" id="face"></div><div><h2>${c.no === '실전' ? '실전 경기' : c.no + ' ' + c.name}</h2><p><b>${r.title}</b><br>“${r.line}”</p><p>${r.note}.</p></div></div>
      <p>${c.goal} ${c.tip}</p>
      <div class="keys">${t ? `<div><b>조준</b>화면을 밀면 표적이 움직입니다</div><div><b>소프트 · 강타</b>${save.oneHand ? '버튼을 누른 채 좌우로 밀어 조준하고, 원이 노란 띠에 들어올 때 손을 뗍니다' : '원이 노란 띠에 들어오면 누릅니다'}</div><div><b>패들 교체</b>아래 패들을 누릅니다</div>`
        : `<div><b>마우스</b>조준. 파란 원은 소프트, 주황 원은 강타가 떨어질 곳입니다</div><div><b>왼쪽 클릭 강타 · 오른쪽 클릭 소프트</b>원이 노란 띠에 들어오면 누릅니다</div><div><b>숫자 1~4 · 휠</b>패들 교체</div>`}${G.mode === 'ch3' || G.mode === 'match' ? `<div><b>로브 · 어니</b>키친 딩크에 ${t ? '로브 버튼' : 'W 키'}, 옆줄 쪽 먼 공에 강타는 어니</div>` : ''}</div>${G.mode === 'ch3' || G.mode === 'match' ? '<p>같은 공만 계속 치면 상대가 내 습관을 읽고 대비합니다.</p>' : ''}
      <div class="acts"><button class="sub" id="aBack">메뉴</button><button class="go" id="aGo">시작</button></div>`);
    facePic($('face'), G.rival, G.mode === 'match' ? 6 : 0);
    $('aBack').onclick = toMenu; $('aGo').onclick = () => { hide(); audioOn(); play('whistle', .5); say(G.mode === 'ch1' ? 'ch1' : G.mode, true); G.ph = 'wait'; G.until = G.now + .7; };
  }
  function facePic(el, id, i) { const s = el.clientHeight / 512 * 2.1; el.style.backgroundImage = `url("${url(id + '.webp')}")`; el.style.backgroundSize = `${2048 * s}px ${1024 * s}px`; el.style.backgroundPosition = `${-((i % 4) * 512 + 256) * s + el.clientWidth / 2}px ${-((i > 3 ? 512 : 0) + (i === 6 ? 10 : 62)) * s}px`; }

  function nextRally() {
    REC.length = 0; G.ball = null; G.over = null; G.swaps = 2; G.swapAt = -9; G.slow = 0; G.lock = 0; G.rally = 0; G.tele = false; ball.visible = false;
    for (const m of trail) m.material.opacity = 0;
    coach(''); if (G.mode === 'dbl') return nextDbl();
    if (X[G.mode]) return X[G.mode].next();
    let mode = G.mode, opt = {};
    if (mode === 'ch1') { const i = G.pips.length; mode = i < 5 ? 'ch1s' : 'ch1r'; opt = { server: i < 5 ? 'me' : 'op', even: i % 2 === 0 }; if (i === 5) say('ch1r', true); }
    else if (mode === 'match') opt = { server: G.server, even: (G.server === 'me' ? G.me : G.op) % 2 === 0, adj: G.adj || 0 };
    const st = G.st = E.start(mode, G.rival, save.level, opt); if (reads()) st.read = G.read;
    if (G.readNote) { coach(G.readNote); $('coach').classList.add('read'); G.coachOff = G.now + 2.8; G.readNote = ''; }
    rv.tx = st.ox; rv.tz = st.oz !== undefined ? st.oz : st.await ? -6.6 : st.opServe ? -6.95 : -E.PZ[st.opos];
    if (Math.abs(rv.z - rv.tz) > 3) rv.z = rv.tz;
    hudSwaps(); flash('');
    if (st.await === 'serve') { G.ph = 'serve'; G.t0 = G.now; pose('ready'); sit('내 서브 · 노란 구역에서 멈추세요', '#14224a'); }
    else { G.ph = 'ready'; G.until = G.now + (st.opServe ? 1.5 : 1.1); pose(st.opServe ? 'serve' : st.inc.pose === 'hit' ? 'windup' : 'soft'); tell(st.inc); }
    hudPads(); hudPhase();
  }

  const lobNow = pre => { const st = G.st; return !!(st && (pre || G.ph === 'ready' || G.ph === 'in') && G.mode !== 'tut' && G.mode !== 'c_dink' && E.lobOk(st)); };
  /* 상대가 보낼 공 알리기 */
  const CALL = {
    serve: ['상대 서브 · 튄 다음 리턴', '#14224a'], return: ['서드샷 · 튄 다음 치세요', '#14224a'], feet: ['발밑 공 · 소프트로 리셋', '#0d7fa8'], smash: ['강타가 옵니다 · 소프트로 리셋', '#d23a4e'],
    dink: ['딩크 · 튄 다음 소프트', '#0d7fa8'], wide: ['먼 공 · 커트', '#7a3fd0'], fast: ['빠른 발리전', '#d23a4e'], body: ['몸쪽 공', '#d23a4e'], popup: ['뜬 공 · 강타로 마무리', '#c65a00'], olob: ['로브 · 물러나서 튄 다음 소프트', '#7a3fd0']
  };
  const hints = () => save.hint ? (G.st ? G.st.lv.hint : 0) : 0;
  function tell(b) { if (b.who) return tellDbl(b); if (hints()) { const c = CALL[b.type], st = G.st, ex = st && st.inc === b && b.type === 'wide' && E.erneOk(st) ? ' · 강타면 어니' : st && st.inc === b && lobNow(true) ? (document.body.classList.contains('touch') ? ' · 로브 버튼' : ' · W 로브') : ''; sit(c[0] + ex, c[1]); } else sit(''); G.told = b; hudPads(); if (b.type === 'popup') say('pop'); }
  function launch() { const st = G.st, b = st.inc; G.try = { early: 0, late: 0 }; G.lastIn = b; if (st.dbl) return launchDbl(); G.ph = 'in'; G.ball = b; G.t0 = G.now; G.bounced = false; G.lock = 0; if (b.type === 'serve' || b.type === 'return') play('hard', .5); pose(b.hard || b.pose === 'hit' || b.type === 'return' ? 'hit' : b.pose === 'serve' ? 'serve' : 'soft'); if (st.oppRuns) { rv.tz = -2.5; st.oppRuns = false; } hudSwaps(); }

  /* ---------- 내 타격 ---------- */
  function aimPoint() {
    const v = new T.Vector3(G.aim.x * 2 - 1, 1 - G.aim.y * 2, .5).unproject(cam).sub(cam.position).normalize();
    let z = -6.4, x; const k = v.y < -.005 ? -cam.position.y / v.y : 99, pz = cam.position.z + v.z * k;
    z = clamp(pz, -6.4, -.5); x = cam.position.x + v.x / Math.max(.05, -v.z) * (cam.position.z - z);
    return { x: clamp(x, -3.4, 3.4), z };
  }
  function aims() {
    const p = G.forceAim || aimPoint(), st = G.st;
    if (st && st.await === 'serve') { const sd = st.px >= 0 ? -1 : 1; return { serve: clamp((p.x - sd * 1.5) / 1.35, -1, 1), sx: sd * 1.5 + clamp((p.x - sd * 1.5) / 1.35, -1, 1) * 1.35 }; }
    return { soft: { ax: clamp(p.x / 2.75, -1, 1), ad: clamp((-p.z - .65) / 1.2, 0, 1) }, hard: { ax: clamp(p.x / 2.85, -1, 1), ad: clamp((-p.z - 3) / 3.1, 0, 1) } };
  }
  function press(kind) {
    audioOn(); if (G.ph === 'replay') { if (G.rep) G.rep.skip = true; return; } if (!G.st) return;
    if (G.ph === 'serve') return doServe();
    if (G.ph === 'pin') { if (G.now > (G.ptMsg || 0)) { G.ptMsg = G.now + .6; float('파트너 공', '#ffffff'); } return; }
    if (G.ph !== 'in' || G.now < G.lock || G.now < G.swapAt + .3) return;
    let lob = false; if (kind === 'lob') { if (!lobNow()) { float('로브는 키친 딩크에서', '#e3d2ff'); return; } lob = true; kind = 'soft'; }
    const st = G.st, b = st.inc, t = G.now - G.t0, dt = t - b.contact, s = st.lv.s;
    if (b.bounce && t < b.T) {
      if (t < b.T - .45 / s) return;
      if (st.level === 'easy') { swing(kind, null); G.lock = G.now + .25; flash(b.kitchen ? '키친 공은 튄 다음에' : '튄 다음에 치세요', '', .9); say(b.kitchen ? 'kitchen' : 'bounce'); return; }
      swing(kind, null); return rallyOver(E.fault(st, b.kitchen ? 'kitchen' : 'twobounce'), .1);
    }
    const W0 = E.windowFor(st, kind, G.pad, pen(b));
    if (dt < -W0 * 2.6) return;
    const a = aims()[kind], r = E.hit(st, { kind, ax: a.ax, ad: a.ad, lob, dt, paddle: G.pad, pen: pen(b) });
    if (r.whiff) { swing(kind, null); G.lock = G.now + .2; float(r.late ? '늦었어요' : '빨라요', '#ff8f70'); G.stat[r.late ? 'late' : 'early']++; if (G.try) G.try[r.late ? 'late' : 'early']++; play('whoosh', .5); return; }
    const q = r.shot.q; G.stat.hit++; G.rally++; G.stat.best = Math.max(G.stat.best, G.rally); G.stat.use[G.pad] = (G.stat.use[G.pad] || 0) + 1;
    swing(kind, b.hit); play(kind === 'hard' && r.shot.sit !== 'return' ? 'hard' : 'soft', .9, .94 + q * .12); spark(b.hit, q);
    if (r.shot.type === 'erne') { G.erneAt = G.real; G.erneSide = Math.sign(b.hit.x) || 1; }
    if (r.shot.type === 'lob' || r.shot.type === 'erne') float(r.shot.type === 'lob' ? '로브!' : '어니!', '#e3d2ff'); else if (q > .93) { G.stat.perfect++; float('완벽!', '#ffe14d'); } else float(q > .6 ? '좋아요' : dt < 0 ? '조금 빨라요' : '조금 늦어요', q > .6 ? '#b8ffd0' : '#ffd0b8');
    G.focus = Math.min(1, G.focus + (q > .93 ? .2 : q > .6 ? .11 : .04)); hudZone();
    outgoing(r);
  }
  const pen = b => { const d = G.now - (G.swapAt + .3); return (G.swapLive && d < .6 ? (b.hard ? .10 : .05) : 0) + (b.poach ? .08 : 0); };
  const METER = t => { const u = (t % 2.1) / 2.1; return u < .5 ? u * 2 : 2 - u * 2; };
  function doServe() {
    const st = G.st, t = (G.now - G.t0) * (st.lv.s * .9 + .25); if (t < .25) return;
    const p = METER(t), a = aims(), r = E.serve(st, { power: p, ax: a.serve, paddle: G.pad });
    G.rally = 1; G.stat.hit++; G.stat.use[G.pad] = (G.stat.use[G.pad] || 0) + 1; if (r.shot.q > .88) { G.stat.perfect++; float('완벽!', '#ffe14d'); }
    swing('soft', { x: st.px + .35, y: .8, z: 6.3 }); play('hard', .7); sit(''); outgoing(r);
  }
  function outgoing(r) {
    const st = G.st, sh = r.shot; G.ph = 'out'; G.ball = sh; G.t0 = G.now; G.bounced = false; G.tele = false; G.res = r; G.told = null;
    if (sh.by === 'me') { G.lastMine = { type: sh.type, kind: sh.kind, sit: sh.sit, q: sh.q, float: sh.float || 0, pad: G.pad }; habitAdd(sh); }
    if (st.dbl) return outDbl(r);
    if (sh.tc) { rv.tx = sh.cx + (sh.flat ? .15 : .35); const z = sh.at(sh.tc).z; rv.tz = sh.type === 'serve' || sh.type === 'return' || (sh.type === 'lob' && !sh.short) ? clamp(z - .5, -7.4, -2.5) : -2.5; }
    if (sh.type === 'return') { const q = st.opos; rv.tz = clamp(sh.land.z - 1, -7.2, -4.5); }
    sit(''); hudPads(); hudPhase();
    if (sh.kind === 'soft' && st.pos === 1 && !r.over) say('advance');
  }
  /* 랠리 종료 */
  function rallyOver(o, delay) { G.ph = 'ending'; G.over = o; G.until = G.now + (delay || 0); G.told = null; }
  function settle() {
    if (G.mode === 'dbl') return settleDbl();
    if (X[G.mode]) return xSettle();
    const o = G.over, st = G.st, me = o.winner === 'me'; G.ph = 'dead'; G.until = G.now + 1.75; G.slow = 0; sit(''); hudPads();
    let good = me, text = E.WHY[o.why] || '';
    /* 실전 단식은 사이드아웃: 서브한 쪽이 이겨야 점수, 받는 쪽이 이기면 서브권만 넘어온다 */
    const so = G.mode === 'match' && o.winner !== 'none' && o.winner !== G.server;
    if (o.why === 'landed') {
      const d = -G.ball.land.z; good = d >= 5.0; text = good ? '깊게 들어갔습니다' : '조금 더 깊게 보내세요'; flash(good ? '깊어요!' : '짧아요', text, 1.6); if (good) say('deep');
    } else flash(so ? (me ? '내 서브!' : '서브권 넘김') : me ? (o.why === 'reached' ? '키친 도착!' : G.mode === 'ch2' ? '성공!' : '득점!') : '실점', so ? `${text ? text + ' · ' : ''}사이드아웃, 점수는 그대로` : text, 1.6);
    if (o.why !== 'landed') { const v = { net: 'net', long: 'long', wide: 'long', short: 'net', missed: 'missed', letout: 'letout', twobounce: 'bounce', kitchen: 'kitchen', hip: 'hip', reached: 'reached' }[o.why]; if (v) say(v); else if (me && G.ball && G.ball.q > .93) say('perfect'); }
    play(good ? 'cheer' : 'aww', good ? .55 : .4); pose(o.winner === 'op' ? 'win' : o.winner === 'me' ? 'sad' : 'ready');
    { const hn = habitNote(); if (hn) G.readNote = hn; }
    if (save.coach) { const c = o.why === 'landed' && !good ? '십자선을 위로 올려 원을 노란 구역까지 깊게 두세요.' : o.winner === 'op' ? coachLine(o) : ''; if (c) { coach(c); G.until += .8; } }
    if (G.mode === 'ch1') { G.pips.push(good); }
    else if (G.mode === 'ch2') { G.pips.push(me); }
    else if (G.mode === 'match') { if (so) G.server = o.winner; else if (me) G.me++; else G.op++; }
    else { if (me) G.me++; else G.op++; G.server = me ? 'me' : 'op'; }
    hudScore();
  }
  function after() {
    if (X[G.mode]) return xAfter();
    if (G.mode === 'dbl') { if (G.prac ? Math.max(G.me, G.op) >= 5 : E.D.done(G.m)) return finish(G.prac ? G.me > G.op : G.m.us > G.m.them); return nextRally(); }
    const y = G.pips.filter(Boolean).length, n = G.pips.length - y;
    if (G.mode === 'ch1' && G.pips.length >= 10) return finish(y >= 6);
    if (G.mode === 'ch2') { if (y >= 3) return finish(true); if (n >= 5) return finish(false); }
    if (G.mode === 'ch3') { if (G.me >= 5) return finish(true); if (G.op >= 5) return finish(false); }
    if (G.mode === 'match') { const hi = Math.max(G.me, G.op), to = G.to || 11; if (hi >= to && Math.abs(G.me - G.op) >= 2) return finish(G.me > G.op); const ss = G.server === 'me' ? G.me : G.op, os = G.server === 'me' ? G.op : G.me, k = G.server + ss + ':' + os; if (ss + 1 >= to && ss + 1 - os >= 2 && G.mp !== k) { G.mp = k; say('mp', true); } }
    nextRally();
  }
  function finish(win) {
    G.ph = 'off'; G.ball = null; ball.visible = false; G.mp = ''; pose(win ? 'sad' : 'win'); if (G.mode === 'dbl') { act(ACT[1], win ? 'sad' : 'win', false, 99); rv.hold = G.now + 99; act(ACT[2], win ? 'win' : 'sad', false, 99); } if (music) music.volume = .3;
    play(win ? 'fanfare' : 'aww', .8);
    if (G.tour) return tourAfter(win);
    say(G.mode === 'match' || G.mode === 'dbl' ? (win ? 'win' : 'lose') : win ? 'clear' : 'lose', true);
    let gift = '';
    if (win && !(G.mode === 'dbl' && G.prac)) {
      const k = G.mode === 'match' ? 'm_' + G.rival : G.mode === 'dbl' ? 'd_' + G.partner : G.mode, n0 = Object.keys(save.clear).length;
      if (!save.clear[k]) { save.clear[k] = 1; }
      if (G.mode === 'match') for (const c of ['ch1', 'ch2', 'ch3']) if (!save.clear[c]) { save.clear[c] = 1; gift = `실전 승리로 ${CH[c].no} ${CH[c].name}도 통과했습니다. `; break; }
      const n = unlocked(); if (n > save.trail && Object.keys(save.clear).length > n0) { save.trail = n; gift += '새 공 궤적 색을 얻었습니다. '; } store();
      const ns = newSkins(); if (ns.length) gift += `새 꾸미기: ${ns.join(', ')}. `;
    }
    const s = G.stat, tot = Object.values(s.use).reduce((a, b) => a + b, 0) || 1, y = G.pips.filter(Boolean).length;
    const res = G.mode === 'dbl' && !G.prac ? `${G.m.us} : ${G.m.them}` : G.mode === 'match' || G.mode === 'ch3' || G.mode === 'dbl' ? `${G.me} : ${G.op}` : G.mode === 'ch1' ? `${y} / 10` : `${y} / 3`;
    const more = s.early > s.late + 2 ? '누르는 때가 조금 빠릅니다. 원이 노란 띠에 들어온 뒤 누르세요.' : s.late > s.early + 2 ? '누르는 때가 조금 늦습니다. 원이 띠에 닿기 시작할 때 누르세요.' : win ? '타이밍이 안정적입니다.' : '상대의 준비 동작을 보고 패들을 먼저 바꿔 보세요.';
    const nx = { ch1: 'ch2', ch2: 'ch3', ch3: 'match' }[G.mode], top = E.PADDLES.reduce((a, p) => (s.use[p.id] || 0) > (s.use[a.id] || 0) ? p : a, E.PADDLES[0]);
    G.result = { title: G.mode === 'match' ? `실전 경기 · ${E.RIVALS[G.rival].title}` : G.mode === 'dbl' ? `2:2 복식 · ${nm(G.partner)}와 함께` : `${CH[G.mode].no} ${CH[G.mode].name}`, sub: `${win ? (G.mode === 'match' || G.mode === 'dbl' ? '승리' : '통과') : '다시 도전'} · 난이도 ${E.LEVELS[save.level].name}`, score: res, unit: '', stars: null,
      rows: [['완벽한 타격', Math.round(100 * s.perfect / Math.max(1, s.hit)) + '%'], ['최다 연속 타격', s.best], ['많이 쓴 패들', s.hit ? top.name : '-']], badge: TOUR().title };
    const show = () => {
      sheet(`<h2>${win ? (G.mode === 'match' || G.mode === 'dbl' ? '승리!' : '통과!') : '한 번 더!'}</h2>
      <div class="big"><div><b>${res}</b>${G.mode === 'match' || G.mode === 'ch3' || G.mode === 'dbl' ? '점수' : '성공'}</div><div><b>${Math.round(100 * s.perfect / Math.max(1, s.hit))}%</b>완벽한 타격</div><div><b>${s.best}</b>최다 연속 타격</div></div>
      <div class="use">${E.PADDLES.map(p => { const k = Math.round(100 * (s.use[p.id] || 0) / tot); return `<div style="--p:${p.color}"><span>${p.name}</span><span><i style="width:${k}%"></i></span><span>${k}%</span></div>`; }).join('')}</div>
      <p>${gift}${more}${readSummary()}</p><div class="mini"><button id="aCard">결과 카드 만들기</button></div>
      <div class="acts"><button class="sub" id="aBack">메뉴</button><button class="${win && nx ? 'sub' : 'go'}" id="aAgain">다시 하기</button>${win && nx ? `<button class="go" id="aNext">${CH[nx].name}</button>` : ''}</div>`);
      $('aBack').onclick = toMenu; $('aAgain').onclick = () => { hide(); begin(G.mode, G.rival); if (G.mode === 'dbl') startDbl(); };
      if ($('aNext')) $('aNext').onclick = () => { hide(); nx === 'match' ? pickRival() : begin(nx); }; $('aCard').onclick = () => shareSheet(show);
    };
    setTimeout(show, 900);
  }
  const unlocked = () => ['ch1', 'ch2', 'ch3'].filter(k => save.clear[k]).length + (Object.keys(save.clear).some(k => k.startsWith('m_')) ? 1 : 0);

  /* ---------- 패들 교체 ---------- */
  function swap(id) {
    if (!id || id === G.pad || !G.st || G.ph === 'off') return;
    const live = G.ph === 'in' || G.ph === 'out' || G.ph === 'pin';
    if (live) { if (G.swaps <= 0) { flash('교체는 랠리당 두 번까지', '', .8); return; } if (G.now < G.swapAt + .3) return; G.swaps--; }
    G.prev = G.pad; G.pad = id; G.swapAt = live ? G.now : G.now - .12; G.swapLive = live; play('swap', .6); hudPads(); hudSwaps();
  }
  const cycle = d => { const i = E.PADDLES.findIndex(p => p.id === G.pad); swap(E.PADDLES[(i + d + 4) % 4].id); };

  /* ---------- HUD ---------- */
  function hudScore() {
    if (G.mode === 'dbl') return hudScoreDbl();
    if (X[G.mode]) {
      const c = G.chal, m = G.mode, t = c.end ? Math.max(0, Math.ceil(c.end - G.now)) : 60;
      $('score').innerHTML = `<span>${CH[m].name}</span><b>${m === 'tut' ? Math.min(5, G.tut.i + 1) + '/5' : c.score + '점'}</b><span>${m === 'c_wing' ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : m === 'c_dink' ? `남은 공 ${12 - c.n}` : m === 'c_rally' ? `연속 ${c.run}` : '쉬움'}</span>`;
      $('pips').innerHTML = m === 'c_dink' ? Array.from({ length: 12 }, (_, i) => `<i class="${G.pips[i] === undefined ? '' : G.pips[i] === 2 ? 'y' : G.pips[i] ? 'h' : 'n'}"></i>`).join('') : m === 'c_rally' ? [0, 1, 2].map(i => `<i class="${i < c.lives ? 'y' : 'n'}"></i>`).join('') : m === 'tut' ? [0, 1, 2, 3, 4].map(i => `<i class="${i < G.tut.i ? 'y' : ''}"></i>`).join('') : '';
      return;
    }
    const r = E.RIVALS[G.rival], op = G.st ? E.paddle(G.st.opPad) : E.paddle(r.main), pts = G.mode === 'match' || G.mode === 'ch3', y = G.pips.filter(Boolean).length;
    $('score').innerHTML = pts ? `<span>나${G.mode === 'match' && G.server === 'me' ? ' · 서브' : ''}</span><b>${G.me}</b><b>${G.op}</b><span>${r.name}${G.mode === 'match' && G.server === 'op' ? ' · 서브' : ''}<i id="opi" title="${op.name}" style="background:${op.color}"></i></span>`
      : `<span>${CH[G.mode].no} ${CH[G.mode].name}</span><b>${G.mode === 'ch1' ? y + '/6' : y + '/3'}</b><span>${r.name}<i id="opi" title="${op.name}" style="background:${op.color}"></i></span>`;
    const total = G.mode === 'ch1' ? 10 : 0;
    $('pips').innerHTML = G.mode === 'ch1' ? Array.from({ length: total }, (_, i) => `<i class="${G.pips[i] === undefined ? '' : G.pips[i] ? 'y' : 'n'}"></i>`).join('')
      : G.mode === 'ch2' ? [0, 1, 2].map(i => `<i class="${i < y ? 'y' : ''}"></i>`).join('') + '<span style="width:10px"></span>' + [0, 1, 2, 3, 4].map(i => `<i class="${i < G.pips.length - y ? 'n' : ''}"></i>`).join('') : '';
  }
  function hudPhase() {
    const el = $('phase'), st = G.st; if ((G.mode !== 'match' && G.mode !== 'dbl') || !st || G.prac) { el.innerHTML = ''; return; }
    const k = st.shots < 2 || (st.inc && st.inc.type === 'serve') ? 0 : st.pos < 2 || (st.dbl ? Math.min(st.pt.pos, st.O[0].pos, st.O[1].pos) : st.opos) < 2 || (G.ph === 'out' && G.ball && (G.ball.type === 'return' || G.ball.type === 'drop' || G.ball.type === 'drive')) ? 1 : 2;
    el.innerHTML = ['서브·리턴', '서드샷·리셋', '키친 전투'].map((n, i) => `<span class="${i === k ? 'on' : ''}">${n}</span>`).join('');
  }
  function hudPads() {
    const b = G.told && G.st && !G.over && G.told.who !== 'pt' ? G.told : null, sv = G.ph === 'serve' || (G.st && G.st.await === 'serve'), h = hints();
    $('pads').innerHTML = `<div id="swaps"></div>` + E.PADDLES.map((p, i) => {
      let tag = '', best = false;
      if (h && (b || sv)) {
        const s = sv ? E.mod(p.id, 'serve') : E.mod(p.id, b.sits.soft), d = sv ? s : E.mod(p.id, b.sits.hard);
        if (s > 0 && d > 0) tag = '<u>강점</u>'; else if (s > 0) tag = '<u>소프트 강점</u>'; else if (d > 0) tag = '<u>강타 강점</u>'; else if (s < 0 || d < 0) tag = '<u class="w">약점</u>';
        best = (s > 0 || (d > 0 && !(b && b.kitchen))) && h > 1;
      }
      return `<button class="pad${p.id === G.pad ? ' on' : ''}${best ? ' best' : ''}" data-p="${p.id}" style="--p:${p.color}" aria-label="${p.name}"><kbd>${i + 1}</kbd>${tag}${padIcon(p)}${p.short}</button>`;
    }).join('');
    hudSwaps();
  }
  function hudSwaps() { const e = $('swaps'); if (e) e.textContent = G.ph === 'in' || G.ph === 'out' || G.ph === 'pin' ? `랠리 중 교체 ${G.swaps}번 남음` : '지금은 자유롭게 교체'; }
  function hudZone() { $('zone').querySelector('i').style.transform = `scaleX(${G.focus})`; $('zone').classList.toggle('full', G.focus >= 1); }
  function sit(t, c) { const e = $('sit'); e.className = t ? 'on' : ''; if (t) { e.textContent = t; e.style.background = c || '#14224a'; } }
  let msgT = 0;
  function flash(a, b, d) { const e = $('msg'); if (!a) { e.className = ''; return; } e.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; e.append(s); } e.className = 'on'; msgT = G.now + (d || 1.2); }
  const float = (t, c) => G.flo.push({ t, c, at: G.now });
  function zone() { if (G.focus >= 1 && (G.ph === 'in' || G.ph === 'out' || G.ph === 'pin')) { G.slow = G.real + 2.6; G.focus = 0; hudZone(); flash('집중!', '', .7); play('whoosh', .7, .6); } }

  /* ---------- 장면 갱신 ---------- */
  const sw = { on: false }; const sparks = [];
  function swing(kind, hit) { sw.on = true; sw.at = G.real; sw.kind = kind; sw.hit = hit; sw.side = G.st && G.st.inc ? G.st.inc.side : hit && hit.x < G.camx ? -1 : 1; }
  function spark(p, q) { for (let i = 0; i < 9; i++) { const a = Math.random() * 6.3; sparks.push({ x: p.x, y: p.y, z: p.z, a, v: 70 + Math.random() * 150 * q, at: G.real, c: q > .9 ? '#ffe14d' : '#ffffff' }); } G.shake = still ? 0 : q * .02; }
  function camSnap(pos) { G.camz = E.PZ[pos] + 1.55; G.camx = 0; G.fov = [47, 52, 57][pos]; }

  function step(dt) {
    if (G.ph === 'replay') { G.real += dt; return replayStep(dt); }
    const real = dt; G.real += real; const ts = G.real < G.slow ? .45 : 1; dt *= ts; G.now += dt;
    const st = G.st;
    if (msgT && G.now > msgT) { $('msg').className = ''; msgT = 0; }
    if (G.ph === 'wait' && G.now > G.until) nextRally();
    else if (G.ph === 'ready' && G.now > G.until) launch();
    else if (G.ph === 'ptserve' && G.now > G.until) ptServe();
    else if (G.ph === 'pin') stepPin();
    else if (G.ph === 'tut') tutAim(dt);
    else if (G.ph === 'in') {
      const b = G.ball, t = G.now - G.t0;
      if (b.bounce && !G.bounced && t >= b.T) { G.bounced = true; play('bounce', .5); }
      const Wm = Math.max(E.windowFor(st, 'soft', G.pad, 0), E.windowFor(st, 'hard', G.pad, 0));
      if (t > b.contact + Wm + .02) { const o = E.leave(st); rallyOver(o, b.willOut ? Math.max(.15, b.T - t + .1) : .25); }
    } else if (G.ph === 'out') {
      const s = G.ball, t = G.now - G.t0, r = G.res;
      if (!G.bounced && t >= s.T && !(s.flat && s.tc && s.tc < s.T)) { G.bounced = true; play(s.net ? 'net' : 'bounce', s.net ? .8 : .45); }
      if (r.reply) {
        const tele = Math.min(s.tc * .75, [.36, .5, .62][st.lv.hint]);
        if (!G.tele && t > s.tc - tele) { G.tele = true; const b = r.reply, w = st.dbl ? actOf(b.hitter) : rv; act(w, b.pose === 'hit' ? 'windup' : b.pose, b.pose === 'reach' && w.tx > w.x + .2, 1.2); tell(b); opChip(); }
        if (t >= s.tc) { play(r.reply.hard || r.reply.type === 'return' ? 'hard' : 'soft', .6, 1.05); launch(); hudPhase(); }
      } else if (s.tc && s.res === 'miss') { const w = st.dbl ? actOf(s.taker) : rv; if (t > s.tc - .22 && w.pose !== 'reach' && G.ph === 'out') act(w, 'reach', w.tx > w.x + .1, .9); if (t > s.tc + .28) rallyOver(r.over, 0); }
      else if (t > (s.tc && r.over.why === 'landed' ? s.T + .12 : s.T + .12)) rallyOver(r.over, 0);
    } else if (G.ph === 'ending' && G.now > G.until) { if (!(wantReplay() && startReplay())) settle(); }
    else if (G.ph === 'dead' && G.now > G.until) after();
    if (G.coachOff && G.now > G.coachOff) { G.coachOff = 0; coach(''); }
    if (G.mode === 'c_wing' && G.chal && G.chal.end) { const k = Math.max(0, Math.ceil(G.chal.end - G.now)); if (k !== G.chal.ls) { G.chal.ls = k; hudScore(); } }

    /* 상대 움직임 */
    if (G.mode !== 'dbl') { const k = 1 - Math.exp(-dt * 5.5); rv.x = lerp(rv.x, rv.tx, k); rv.z = lerp(rv.z, rv.tz, 1 - Math.exp(-dt * 3.2)); }
    if (G.mode !== 'dbl') if ((G.ph === 'in' && G.now - G.t0 > .45 && st && st.inc) || (G.ph === 'out' && !G.tele && G.now - G.t0 > .12 && (!G.res || !G.res.over))) if (rv.pose !== 'ready') pose('ready');
    if (G.mode !== 'dbl' && G.ph === 'in' && st) { rv.tx = lerp(rv.tx, st.ox * .5 + ((st.read && st.read.lean) || 0) * .8, dt * 1.6); if (st.oz === undefined && st.mode !== 'ch1r' && rv.tz < -2.5 && !st.opServe) rv.tz = -2.5; }
    if (st && st.opServe && G.ph === 'out') st.opServe = false;

    /* 내 시점 */
    let px = 0, pz = 6.95, low = 0;
    if (st) {
      px = st.px; pz = E.PZ[st.pos];
      if (G.ph === 'in') { px = G.ball.hit.x - G.ball.side * (W < H ? .12 : .42); low = G.ball.hit.y < .7 ? .22 : 0; pz = Math.max(1.9, Math.min(pz, G.ball.hit.z + .75)); if (G.ball.hit.z + .6 > pz) pz = G.ball.hit.z + .6; }
      if (G.erneAt && G.real - G.erneAt < .7) px += G.erneSide * .9 * Math.sin(Math.PI * (G.real - G.erneAt) / .7);
      if (st.dbl) pz += .35; const tf = [47, 52, 57][st.pos]; G.fov = lerp(G.fov, tf, 1 - Math.exp(-dt * 3));
    }
    G.camx = lerp(G.camx, clamp(px, -3, 3), 1 - Math.exp(-dt * 6.2 * (st ? st.lv.s + .42 : 1))); G.camz = lerp(G.camz, pz + 1.55, 1 - Math.exp(-dt * 3.2)); G.low = lerp(G.low || 0, low, 1 - Math.exp(-dt * 5));
    const tall = W / H < 1, f = tall ? Math.min(80, G.fov * 1.4) : W / H > 1.9 ? G.fov * .9 : G.fov; if (Math.abs(cam.fov - f) > .05) { cam.fov = f; cam.updateProjectionMatrix(); }
    G.shake *= Math.exp(-dt * 10); const sh = G.shake * Math.sin(G.real * 70);
    const bob = still ? 0 : Math.sin(G.real * 2.2) * .012;
    const eye = 1.66 + clamp((G.camz - 4) / 4.5, 0, 1) * .42;
    cam.position.set(G.camx * .97 + sh, eye - G.low + bob + sh, G.camz + clamp((G.camz - 4) / 4.5, 0, 1) * .55);
    const look = st && st.dbl && (G.ph === 'pin' || G.ph === 'ptserve' || (G.ph === 'out' && G.ball.by === 'pt' && G.now - G.t0 < .35)) ? Math.sign(st.pt.home - st.home) * (still ? .16 : .34) * (G.camz + 2.2) : 0; G.turn = lerp(G.turn || 0, look, 1 - Math.exp(-dt * 5));
    cam.lookAt(G.camx * (tall ? .6 : .42) + (G.aim.x - .5) * .9 + G.turn, (tall ? .55 : .72) - (G.aim.y - .5) * .3, -2.2);
    cam.updateMatrixWorld();

    /* 선수 그리기 */
    for (const a of ACT) {
      a.mesh.visible = a.shade.visible = a.on; if (!a.on) continue;
      if (a !== rv || G.mode === 'dbl') { a.x = lerp(a.x, a.tx, 1 - Math.exp(-dt * 5.5)); a.z = lerp(a.z, a.tz, 1 - Math.exp(-dt * 3.2)); if (G.mode === 'dbl' && a.pose !== 'ready' && G.now > a.hold) act(a, 'ready'); }
      const u = a.s; a.mesh.position.set(a.x, u * (500 / 512 - .5) + (a.pose === 'ready' && !still ? Math.abs(Math.sin(G.real * 5 + a.s * 9)) * .03 : a.pose === 'win' && !still ? Math.abs(Math.sin(G.real * 7)) * .12 : 0), a.z);
      a.mesh.rotation.y = Math.atan2(cam.position.x - a.x, cam.position.z - a.z) * (a.back ? 1 : .8); a.shade.position.set(a.x, .009, a.z);
      a.mesh.material.uniforms.tint.value.set(E.paddle(G.mode === 'dbl' && st ? (a === ACT[2] ? st.pt.pad : st.O[a === rv ? 0 : 1].pad) : st ? st.opPad : E.RIVALS[G.rival || 'taeho'].main).color);
    }

    /* 공 */
    let p = null;
    if (G.ball && G.ph !== 'ready' && G.ph !== 'serve' && G.ph !== 'ptserve') {
      const t = G.now - G.t0; p = G.ball.at(t);
    } else if (G.ph === 'ptserve' && st) p = { x: ACT[2].x - .35, y: 1.0, z: ACT[2].z - .3 };
    else if (G.ph === 'serve' && st) p = { x: G.camx + .25, y: 1.0, z: G.camz - 2.1 };
    ball.visible = shade.visible = !!p;
    if (p) {
      const d = cam.position.distanceTo(ball.position.set(p.x, p.y, p.z)), sc = 1 + Math.max(0, d - 2) * .085; ball.scale.setScalar(sc);
      ballIn.rotation.x += dt * 9; ballIn.rotation.y += dt * 4; shade.position.set(p.x, .011, p.z); shade.scale.setScalar(sc * (1 - Math.min(.5, p.y * .15)));
      const tc = TRAILS[save.trail] || '#fff', fly = G.ph === 'in' || G.ph === 'out' || G.ph === 'pin', t = G.now - G.t0;
      trail.forEach((m, i) => { const tt = t - (i + 1) * .022 / (st ? st.lv.s : 1); if (!fly || tt < 0) { m.material.opacity = 0; return; } const q = G.ball.at(tt); m.position.set(q.x, q.y, q.z); m.scale.setScalar(sc * (1 - i / 18)); m.material.color.set(save.trail === 5 ? FIRE[Math.min(5, i >> 1)] : tc); m.material.opacity = (save.trail === 5 ? .62 : .42) * (1 - i / 16); });
    } else for (const m of trail) m.material.opacity = 0;
    const b = G.ph === 'in' ? G.ball : null; landRing.visible = !!(b && b.bounce && hints() && G.now - G.t0 < b.T); if (b) { landRing.position.x = b.land.x; landRing.position.z = b.land.z; }

    /* 조준 표시 */
    const live = st && (G.ph === 'in' || G.ph === 'out' || G.ph === 'ready' || G.ph === 'tut') && !(st.dbl && G.told && G.told.who === 'pt'), a = st ? aims() : null; mSoft.visible = mHard.visible = hipDot.visible = boxZone.visible = deepZone.visible = false; G.hip = false;
    if (st && G.ph === 'serve') { boxZone.visible = true; boxZone.position.x = st.px >= 0 ? -1.5 : 1.5; mHard.visible = true; mHard.position.x = a.sx; mHard.position.z = -5.95; }
    else if (live) {
      const ret = G.told && G.told.type === 'serve' || (G.ball && G.ph === 'in' && G.ball.type === 'serve'); if (G.mode === 'ch1') deepZone.visible = true;
      mSoft.visible = true; mHard.visible = true;
      mSoft.position.x = a.soft.ax * 2.75; mSoft.position.z = ret ? -(3.6 + a.hard.ad * 1.55) : -(.65 + a.soft.ad * 1.2); mHard.position.x = a.hard.ax * (ret ? 2.75 : 2.85); mHard.position.z = ret ? -(4.8 + a.hard.ad * 1.55) : -(3.0 + a.hard.ad * 3.1);
      const bx = G.ball && G.ph === 'in' ? G.ball.hit : { x: G.camx, z: E.PZ[st.pos] - .5 }, uu = (-E.PZ[2] + .3 - bx.z) / (mHard.position.z - bx.z), cx = bx.x + (mHard.position.x - bx.x) * uu;
      const w = st.dbl ? ACT[st.O[0].home > 0 === cx > -.45 ? 0 : 1] : rv, ox = st.dbl ? st.O[w === rv ? 0 : 1].x : st.ox, up = st.dbl ? w.z > -3 : st.opos === 2 && rv.z > -3;
      if (up && st.pos > 0 && G.mode !== 'tut' && G.mode !== 'c_dink' && (hints() || G.mode === 'c_wing')) {
        hipDot.visible = true; hipDot.position.set(w.x - .28, w.s * .46, w.z + .05); hipDot.quaternion.copy(cam.quaternion);
        const rel = cx - ox; G.hip = rel > -.48 && rel < -.08 ? '치킨윙' : st.dbl && Math.abs(cx) < .32 ? '가운데' : '';
        hipDot.material.color.set(G.hip === '치킨윙' ? '#ff3b2f' : '#ffd834'); hipDot.scale.setScalar(G.hip === '치킨윙' ? 1.35 : 1);
      }
    }
    for (const [m, b] of [[mSoft, bSoft], [mHard, bHard]]) { b.visible = m.visible; b.position.set(m.position.x, .75, m.position.z); }
    const tg = G.chal && G.ph !== 'off' && (G.mode === 'c_dink' || G.mode === 'tut') ? G.chal.tgt : null; tgtO.visible = tgtI.visible = !!tg; if (tg) { tgtO.position.x = tgtI.position.x = tg.x; tgtO.position.z = tgtI.position.z = tg.z; const k = 1 + Math.sin(G.real * 5) * .05; tgtO.scale.setScalar(k); }
    const lb = lobNow() && document.body.classList.contains('touch'); if (lb !== G.lobShown) { G.lobShown = lb; $('bLob').hidden = !lb; }
    if (!G.mute) { R3.render(scene, cam); draw(); record(); }
  }
  function opChip() { if (G.st.dbl) return hudScore(); const p = E.paddle(G.st.opPad), e = $('opi'); if (e) { e.style.background = p.color; e.title = p.name; } }

  const proj = (p) => { const v = new T.Vector3(p.x, p.y, p.z).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, ok: v.z < 1 }; };
  function draw() {
    g2.setTransform(DPR, 0, 0, DPR, 0, 0); g2.clearRect(0, 0, W, H); if (G.ph === 'off' && !G.st) return;
    const st = G.st, touch = document.body.classList.contains('touch'), tall = W < H;
    /* 손 */
    const im = HAND[G.pad]; if (im) {
      const size = tall ? Math.min(W * .78, H * .42) : Math.min(H * .62, W * .42), h = size * 1.48, w = size, sc = h / im.height;
      let cx = W * (tall ? .70 : touch ? .66 : .72), cy = H * (tall ? .80 : .78), rot = .16, flip = 1;
      const b = G.ph === 'in' ? G.ball : null, t = G.now - G.t0;
      if (b && b.contact - t < .45 / st.lv.s && t < b.contact + .1) { const q = proj(b.hit), k = clamp(1 - (b.contact - t) / (.45 / st.lv.s), 0, 1); cx = lerp(cx, clamp(q.x + b.side * W * .11, W * .12, W * .9), k * .8); cy = lerp(cy, H * (tall ? .78 : .76), k); rot += k * .45 * b.side; if (b.side < 0) rot -= .35 * k; }
      if (sw.on) {
        const k = (G.real - sw.at) / (sw.kind === 'hard' ? .26 : .34); if (k >= 1) sw.on = false; else {
          const q = sw.hit ? proj(sw.hit) : { x: G.aim.x * W, y: H * .62 }, e = Math.sin(Math.PI * Math.min(1, k * 1.05)), pk = sw.kind === 'hard' ? 1 : .6;
          cx = lerp(cx, q.x + w * .16, e); cy = lerp(cy, q.y + h * .28, e); rot = lerp(rot, -sw.side * .9 * pk * (k - .25) + .05, e);
        }
      }
      const sk = (G.real - (G.swapR || -9)) / .3; if (G.swapAt !== G.swapSeen) { G.swapSeen = G.swapAt; G.swapR = G.real; }
      if (sk < 1 && sk >= 0) cy += Math.sin(Math.PI * Math.min(1, 1 - sk)) * H * .42 * (1 - sk);
      const cy2 = cy + (still ? 0 : Math.sin(G.real * 2.2) * 4); g2.save(); g2.translate(cx, cy2); g2.rotate(rot); g2.drawImage(im, -im.width * sc * .52, -im.height * sc * .56, im.width * sc, im.height * sc); g2.restore(); G.handRec = [cx / W, cy2 / H, rot, G.pad];
    }
    minimap(st, tall, touch);
    /* 타이밍 원 */
    if (G.ph === 'in' && st && st.inc) {
      const b = G.ball, t = G.now - G.t0, left = b.contact - t, lead = 1.0 / st.lv.s, q = proj(b.hit), r0 = clamp(H * .052, 26, 46);
      if (left < lead) {
        const Wi = Math.max(E.windowFor(st, 'soft', G.pad, pen(b)), E.windowFor(st, 'hard', G.pad, pen(b))), rr = v => r0 * (1 + 2.4 * v / lead), on = Math.abs(left) <= Wi, wait = b.bounce && t < b.T;
        const rm = rr(Wi) + 10, x = clamp(q.x, (tall ? 0 : 100) + rm, W - rm - (touch && !tall ? 210 : 0)), y = clamp(q.y, H * .34, tall ? (touch ? H - 250 : H - 150) - rm : H - (H < 480 ? 104 : 140) - rm);
        g2.lineWidth = rr(Wi) - r0 + 5; g2.strokeStyle = on ? '#ffe02e' : wait ? '#ffffff66' : '#ffe02ea0'; g2.beginPath(); g2.arc(x, y, (rr(Wi) + r0) / 2, 0, 7); g2.stroke();
        g2.lineWidth = 3; g2.strokeStyle = '#14224a'; for (const r of [r0 - 4, rr(Wi) + 3]) { g2.beginPath(); g2.arc(x, y, Math.max(1, r), 0, 7); g2.stroke(); }
        g2.lineWidth = 7; g2.strokeStyle = '#14224a'; g2.beginPath(); g2.arc(x, y, Math.max(3, rr(left)), 0, 7); g2.stroke(); g2.lineWidth = 4; g2.strokeStyle = on ? '#ff3b2f' : '#fff'; g2.stroke();
        if (on && hints() > 1) label('지금!', x, y, 22, '#fff');
      }
    }
    /* 서브 세기 */
    if (G.ph === 'serve' && st) {
      const v = METER((G.now - G.t0) * (st.lv.s * .9 + .25)), hh = Math.min(H * .36, 270), x = W * (tall ? .12 : .36), y = H * .5 - hh * .45, m = E.mod(G.pad, 'serve'), gw = .095 * (1 + 1.6 * m);
      g2.fillStyle = '#14224a'; rr2(x - 5, y - 5, 40, hh + 10, 14); g2.fillStyle = '#ffffff'; rr2(x, y, 30, hh, 10);
      g2.fillStyle = '#ffe02e'; g2.fillRect(x, y + hh * (1 - .82 - gw), 30, hh * gw * 2); g2.fillStyle = '#ff6a3c'; g2.fillRect(x, y, 30, hh * Math.max(.02, 1 - .82 - gw - .012));
      const yy = y + hh * (1 - v); g2.fillStyle = '#14224a'; g2.beginPath(); g2.moveTo(x + 34, yy); g2.lineTo(x + 56, yy - 13); g2.lineTo(x + 56, yy + 13); g2.fill(); g2.fillRect(x - 3, yy - 3, 40, 6);
      if (!tall && H < 430) label(touch ? '버튼을 눌러 서브' : '클릭해서 서브', x + 150, y + hh * .5, 19, '#fff'); else label(touch ? '버튼을 눌러 서브' : '클릭해서 서브', x + 15, y + hh + 30, 19, '#fff');
    }
    /* 불꽃과 글자 */
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i], k = (G.real - s.at) / .35; if (k > 1) { sparks.splice(i, 1); continue; } const q = proj(s), d = 24 + s.v * k; g2.strokeStyle = s.c; g2.globalAlpha = 1 - k; g2.lineWidth = 5; g2.beginPath(); g2.moveTo(q.x + Math.cos(s.a) * d, q.y + Math.sin(s.a) * d); g2.lineTo(q.x + Math.cos(s.a) * (d + 20), q.y + Math.sin(s.a) * (d + 20)); g2.stroke(); g2.globalAlpha = 1; }
    for (let i = G.flo.length - 1; i >= 0; i--) { const f = G.flo[i], k = (G.now - f.at) / .8; if (k > 1) { G.flo.splice(i, 1); continue; } g2.globalAlpha = k > .6 ? (1 - k) / .4 : 1; label(f.t, W / 2, H * .47 - k * 26, 30, f.c); g2.globalAlpha = 1; }
    /* 십자선 */
    if (G.ph !== 'off') { const x = G.aim.x * W, y = G.aim.y * H, c = G.hip ? '#ff3b2f' : '#fff'; for (const [w, col] of [[7, '#14224a'], [3.4, c]]) { g2.strokeStyle = col; g2.lineWidth = w; g2.lineCap = 'round'; g2.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g2.moveTo(x + dx * 8, y + dy * 8); g2.lineTo(x + dx * 17, y + dy * 17); } g2.stroke(); } if (G.hip) label(G.hip, x, y - 32, 17, '#ffd834'); }
    if (G.real < G.slow) { g2.strokeStyle = '#ffd83488'; g2.lineWidth = 26; g2.strokeRect(0, 0, W, H); }
  }
  function minimap(st, tall, touch) {
    if (!st) return; const mh = (tall ? 136 : clamp(H * .3, 112, 210)) * Z, mw = mh * .5, x = 12, y = (tall ? 122 : touch && H < 480 ? 64 : 72) * Z, k = mh / 15.4, X = v => x + mw / 2 + v * k, Y = v => y + mh / 2 + v * k, t = TC(G.theme);
    g2.globalAlpha = .93; g2.fillStyle = '#14224a'; rr2(x - 3, y - 3, mw + 6, mh + 6, 10); g2.fillStyle = t.apron; rr2(x, y, mw, mh, 8); g2.globalAlpha = 1;
    g2.fillStyle = t.court; g2.fillRect(X(-3.05), Y(-6.7), 6.1 * k, 13.4 * k); g2.fillStyle = t.kit; g2.fillRect(X(-3.05), Y(-2.13), 6.1 * k, 4.26 * k);
    if (boxZone.visible || deepZone.visible) { g2.fillStyle = '#ffd834cc'; const w = boxZone.visible ? 3 : 6.1; g2.fillRect(X((boxZone.visible ? boxZone.position.x : 0) - w / 2), Y(-6.7), w * k, 1.7 * k); }
    g2.strokeStyle = '#fff'; g2.lineWidth = 1.4; g2.strokeRect(X(-3.05), Y(-6.7), 6.1 * k, 13.4 * k); g2.beginPath(); for (const s of [-1, 1]) { g2.moveTo(X(-3.05), Y(s * 2.13)); g2.lineTo(X(3.05), Y(s * 2.13)); g2.moveTo(X(0), Y(s * 2.13)); g2.lineTo(X(0), Y(s * 6.7)); } g2.stroke();
    g2.lineWidth = 3; g2.strokeStyle = '#14224a'; g2.beginPath(); g2.moveTo(X(-3.4), Y(0)); g2.lineTo(X(3.4), Y(0)); g2.stroke();
    const dot = (a, b, r, c) => { g2.fillStyle = '#14224a'; g2.beginPath(); g2.arc(X(a), Y(b), r + 1.8, 0, 7); g2.fill(); g2.fillStyle = c; g2.beginPath(); g2.arc(X(a), Y(b), r, 0, 7); g2.fill(); }, ring = (m, c) => { if (!m.visible) return; g2.strokeStyle = '#14224a'; g2.lineWidth = 4.5; g2.beginPath(); g2.arc(X(m.position.x), Y(m.position.z), 4.4, 0, 7); g2.stroke(); g2.strokeStyle = c; g2.lineWidth = 2.5; g2.stroke(); };
    if (st.dbl) { const own = G.told ? G.told.who : ''; g2.fillStyle = '#ffffff3a'; if (own) g2.fillRect(X((own === 'me') === (st.home > 0) ? 0 : -3.05), Y(0), 3.05 * k, 6.7 * k); dot(ACT[1].x, ACT[1].z, 4.6, '#ff8a7a'); dot(ACT[2].x, ACT[2].z, 4.6, '#8dffb0'); } dot(rv.x, rv.z, 4.6, '#ff8a7a'); dot(G.camx, Math.max(2.3, G.camz - 1.55), 4.6, '#ffffff'); if (tgtO.visible) { g2.strokeStyle = '#ffe02e'; g2.lineWidth = 3; g2.beginPath(); g2.arc(X(tgtO.position.x), Y(tgtO.position.z), .56 * k, 0, 7); g2.stroke(); } ring(mSoft, '#22c8f5'); ring(mHard, '#ff7a45'); if (ball.visible && G.ph !== 'serve' && G.ph !== 'ptserve') dot(ball.position.x, clamp(ball.position.z, -7.4, 7.4), 2.8, '#ffe02e');
  }
  function rr2(x, y, w, h, r) { g2.beginPath(); g2.moveTo(x + r, y); g2.arcTo(x + w, y, x + w, y + h, r); g2.arcTo(x + w, y + h, x, y + h, r); g2.arcTo(x, y + h, x, y, r); g2.arcTo(x, y, x + w, y, r); g2.fill(); }
  function label(t, x, y, s, c) { g2.font = `${s}px Jua, "Noto Sans KR", sans-serif`; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineJoin = 'round'; g2.lineWidth = s * .28; g2.strokeStyle = '#14224a'; g2.strokeText(t, x, y); g2.fillStyle = c; g2.fillText(t, x, y); }


  /* ---------- 복식 ---------- */
  const actOf = q => q.key === 'a' ? rv : q.key === 'b' ? ACT[1] : ACT[2], nm = id => E.RIVALS[id].name;
  if (!save.dbl) save.dbl = { partner: 'eunju', kind: 'match', to: 7, stack: '' };
  function dblSheet() {
    const o = save.dbl, seg = (id, t, list, v) => `<div class="opt"><b>${t}</b><div class="seg" id="${id}">${list.map(([k, n]) => `<button data-v="${k}" class="${String(k) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div></div>`;
    sheet(`<h2>2:2 복식</h2><div class="opt"><b>파트너</b><div class="seg" id="dPt">${E.CLUB.map(k => E.RIVALS[k]).map(r => `<button data-v="${r.id}" class="mate${r.id === o.partner ? ' on' : ''}"><span class="pic" data-f="${r.id}"></span>${r.name}</button>`).join('')}</div></div><p id="dNote"></p>
      ${seg('dKind', '경기 방식', [['match', '사이드아웃 경기'], ['prac', '키친 연습 5점']], o.kind)}${seg('dTo', '점수', [[7, '7점'], [11, '11점']], o.to)}${seg('dStack', '스태킹 (서브나 리턴 뒤에 서는 자리)', [['', '안 함'], ['L', '나는 왼쪽'], ['R', '나는 오른쪽']], o.stack)}
      <div class="acts"><button class="sub" id="aBack">메뉴</button><button class="go" id="aGo">다음</button></div>`);
    const note = () => { const r = E.RIVALS[o.partner], t = { taeho: '공격형입니다. 드라이브와 강타로 상대를 밀어붙입니다', eunju: '수비형입니다. 리셋과 딩크로 랠리를 길게 이어 갑니다', rina: '네트 앞 공격형입니다. 빠른 발리로 먼저 공격합니다' }[o.partner]; $('dNote').textContent = `${r.name}: ${t}. 상대는 ${E.CLUB.filter(k => k !== o.partner).map(nm).join('와 ')}입니다. 왼쪽에 서면 가운데 공을 더 많이 맡습니다.`; };
    document.querySelectorAll('[data-f]').forEach(e => facePic(e, e.dataset.f, 0)); note();
    for (const [id, k] of [['dPt', 'partner'], ['dKind', 'kind'], ['dTo', 'to'], ['dStack', 'stack']]) $(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; o[k] = k === 'to' ? +b.dataset.v : b.dataset.v; store(); for (const c of $(id).children) c.classList.toggle('on', c === b); note(); $('dTo').parentElement.hidden = o.kind === 'prac'; };
    $('dTo').parentElement.hidden = o.kind === 'prac'; $('aBack').onclick = toMenu; $('aGo').onclick = () => { hide(); begin('dbl'); dblIntro(); };
  }
  function beginDbl() {
    const TT = G.tour && tourOf(G.tour.t), o = TT ? { partner: TT.sf.pt, kind: 'match', to: TT.to } : save.dbl, ids = TT ? TT.sf.op : E.CLUB.filter(k => k !== o.partner);
    Object.assign(G, { mode: 'dbl', rival: ids[0], partner: o.partner, opp: TT ? ids : null, prac: o.kind === 'prac', m: E.D.newMatch(E.random() < .5 ? 'us' : 'them', o.to), me: 0, op: 0, pips: [], focus: 0, slow: 0, ph: 'off', over: null, st: null, turn: 0, stat: { hit: 0, perfect: 0, use: {}, best: 0, early: 0, late: 0 } });
    theme(TT ? TT.bg : { taeho: 'bg1', eunju: 'bg2', rina: 'bg3' }[o.partner]); song(TT ? TT.song : { taeho: 'm2', eunju: 'm3', rina: 'm4' }[o.partner]);
    setWho(rv, ids[0]); setWho(ACT[1], ids[1]); setWho(ACT[2], o.partner, true); for (const a of ACT) a.on = true;
    const k = G.prac ? 2.5 : 6.6; Object.assign(rv, { x: -1.45, tx: -1.45, z: -k, tz: -k }); Object.assign(ACT[1], { x: 1.45, tx: 1.45, z: -k, tz: -k }); Object.assign(ACT[2], { x: -1.45, tx: -1.45, z: k, tz: k });
    $('menu').hidden = true; $('hud').hidden = false; G.pad = 'co'; hudScore(); hudPads(); hudPhase(); hudZone(); $('msg').className = ''; $('sit').className = ''; mateChip(''); camSnap(G.prac ? 2 : 0);
  }
  function dblIntro() {
    const t = document.body.classList.contains('touch'), o = save.dbl;
    sheet(`<h2>콜로 이기는 복식</h2><p>${G.prac ? '네 명이 키친 라인에서 시작해 5점을 먼저 따면 이깁니다.' : `서브권이 있을 때만 점수를 얻고, ${o.to}점을 먼저 따고 2점 차 이상이면 이깁니다. 한 팀이 두 명 모두 서브를 잃으면 사이드아웃으로 서브권이 넘어갑니다.`}</p>
      <div class="keys"><div><b>가운데 공</b>기본은 왼쪽 사람의 포핸드가 맡습니다. 콜로 바꿀 수 있습니다</div><div><b>${t ? '마이 볼 · 유어 볼 버튼' : 'Q 마이 볼 · E 유어 볼'}</b>상대가 칠 준비를 할 때부터 부를 수 있습니다</div><div><b>파트너의 콜</b>아웃볼을 알려 줍니다. 파트너 공에는 시선이 자동으로 따라갑니다</div></div>
      <p>파트너의 가까운 공도 마이 볼로 가로챌 수 있지만, 무리한 만큼 타이밍이 빠듯해집니다.</p><div class="acts"><button class="sub" id="aBack">뒤로</button><button class="go" id="aGo">시작</button></div>`);
    $('aBack').onclick = () => { toMenu(); dblSheet(); }; $('aGo').onclick = () => { hide(); startDbl(); };
  }
  function startDbl() { audioOn(); play('whistle', .5); say('dbl', true); G.ph = 'wait'; G.until = G.now + .7; }
  function seats(snap) {
    const st = G.st, P = ACT[2]; for (const q of st.O) { const a = actOf(q); a.tx = q.x; a.tz = -(E.PZ[q.pos] - (q.pos ? 0 : .35)); if (snap && Math.abs(a.x - a.tx) > 2.2) { a.x = a.tx; a.z = a.tz; } }
    P.tx = st.pt.x; P.tz = E.PZ[st.pt.pos] - (st.pt.pos ? 0 : .35); if (snap && (Math.abs(P.x - P.tx) > 2.2 || Math.abs(P.z - P.tz) > 3)) { P.x = P.tx; P.z = P.tz; }
    $('mate').classList.toggle('right', st.pt.home > st.home);
  }
  function nextDbl() {
    const m = G.m, st = G.st = E.D.start({ level: save.level, partner: G.partner, match: m, stack: save.dbl.stack, practice: G.prac, opp: G.opp, adj: G.adj || 0 }); G.callT = -9; seats(true); hudSwaps(); flash(''); mateChip('');
    if (st.await === 'serve') { G.ph = 'serve'; G.t0 = G.now; sit('내 서브 · 노란 구역에서 멈추세요', '#14224a'); }
    else if (st.await === 'ptserve') { G.ph = 'ptserve'; G.until = G.now + 1.5; act(ACT[2], 'serve', false, 3); sit(`${nm(G.partner)} 서브 · 리턴 다음 공을 준비하세요`, '#0d7a4a'); }
    else { const b = st.inc; G.ph = 'ready'; G.until = G.now + (st.opServe ? 1.6 : 1.1); act(actOf(b.hitter), st.opServe ? 'serve' : 'soft', false, 2); tell(b); }
    hudScore(); hudPads(); hudPhase();
  }
  function ptServe() { const st = G.st, r = E.D.partnerServe(st); act(ACT[2], 'soft', false, .4); play('hard', .6); G.rally = 0; outgoing(r); }
  function tellDbl(b) {
    G.told = b; const mine = b.who === 'me', c = CALL[b.type];
    if (hints()) sit(mine ? (b.mid ? '가운데 · ' : '') + c[0] : `${nm(G.partner)} 공${b.mid ? ' · 가운데' : ''}`, mine ? c[1] : '#0d7a4a'); else sit('');
    if (!b.said) { b.said = true; if (b.mid && !b.lock) { mateChip(mine ? '부탁해요!' : '마이 볼!'); shout(G.partner, mine ? 'yours' : 'mine'); } else mateChip(mine ? '' : '제가 칠게요'); if (mine && b.type === 'popup') say('pop'); }
    hudPads(); hudCall(b);
  }
  function launchDbl() {
    const st = G.st, b = st.inc, mine = b.who === 'me'; G.ph = mine ? 'in' : 'pin'; G.ball = b; G.t0 = G.now; G.bounced = false; G.lock = 0; G.ptWind = false;
    act(actOf(b.hitter), b.type === 'serve' ? 'serve' : b.hard || b.type === 'return' ? 'hit' : 'soft', false, .45); play(b.type === 'serve' || b.type === 'return' || b.hard ? 'hard' : 'soft', .55, 1.05);
    seats(); if (!mine) { ACT[2].tx = b.hit.x - .4; ACT[2].tz = Math.max(1.6, b.hit.z + .45); }
    if (b.willOut && mine && !b.outCall && Math.random() < .75) { b.outCall = true; setTimeout(() => { if (G.ball === b) { mateChip('아웃!'); shout(G.partner, 'out'); } }, 140); }
    if (G.told !== b) tell(b); hudSwaps(); hudCall(b);
  }
  function stepPin() {
    const st = G.st, b = G.ball, t = G.now - G.t0, s = st.lv.s; if (b.bounce && !G.bounced && t >= b.T) { G.bounced = true; play('bounce', .4); }
    if (!G.ptWind && t > b.contact - .32 / s) { G.ptWind = true; hudCall(null); act(ACT[2], b.hard || b.type === 'popup' ? 'windup' : Math.abs(b.hit.x - st.pt.x) > 1 ? 'reach' : 'ready', b.hit.x < st.pt.x - .5, .6); }
    if (t < b.contact) return;
    const r = E.D.partner(st); mateChip('');
    if (r.leave) return rallyOver(r.over, Math.max(.15, b.T - t + .1));
    const sh = r.shot; act(ACT[2], sh.kind === 'hard' ? 'hit' : 'soft', b.hit.x < ACT[2].x - .3, .45); play(sh.kind === 'hard' ? 'hard' : 'soft', .7, .97); spark(b.hit, .4); G.rally++; outgoing(r);
  }
  function outDbl(r) {
    const st = G.st, sh = r.shot; seats(); if (sh.tc) { const a = actOf(sh.taker), z = sh.at(sh.tc).z; a.tx = sh.cx + (sh.flat ? .15 : .35); a.tz = sh.type === 'serve' || sh.type === 'return' ? clamp(z - .5, -7.4, -2.5) : -2.5; }
    sit(''); mateChip(''); hudCall(null); hudPads(); hudPhase(); hudScore();
  }
  function call(who) {
    const st = G.st; if (!st || !st.dbl || G.now < G.callT + .25) return; const b = G.ph === 'in' || G.ph === 'pin' || G.ph === 'ready' ? st.inc : G.ph === 'out' && G.tele && G.res.reply ? G.res.reply : null;
    if (!b || (G.ph === 'pin' && G.ptWind) || (G.ph === 'in' && G.now - G.t0 > b.contact - .18)) return;
    G.callT = G.now; const r = E.D.call(st, b, who); audioOn(); shout('me', who === 'me' ? 'mine' : 'yours');
    float(who === 'me' ? '마이 볼!' : '유어 볼!', '#ffe14d'); if (r === 'far') return flash('너무 먼 공이에요', '', .7); if (r !== 'ok') return;
    b.said = true; mateChip(who === 'me' ? '부탁해요!' : '제가 칠게요'); tell(b);
    if (G.ph === 'in' || G.ph === 'pin') { G.ph = b.who === 'me' ? 'in' : 'pin'; if (b.who === 'pt') { ACT[2].tx = b.hit.x - .4; ACT[2].tz = Math.max(1.6, b.hit.z + .45); } else seats(); }
  }
  function settleDbl() {
    const o = G.over, me = o.winner === 'me', st = G.st, m = G.m; G.ph = 'dead'; G.until = G.now + 2.0; G.slow = 0; G.told = null; sit(''); hudPads(); hudCall(null); let head;
    if (G.prac) { me ? G.me++ : G.op++; head = me ? '득점!' : '실점'; }
    else { const ev = E.D.point(m, me ? 'us' : 'them'); head = ev === 'point' ? (me ? '득점!' : '실점') : ev === 'second' ? (me ? '서브 하나를 뺏었어요' : '세컨드 서버') : me ? '사이드아웃! 우리 서브' : '사이드아웃! 상대 서브'; if (ev === 'second' && !me) say('second', true); else if (ev === 'sideout') say(me ? 'soUs' : 'soThem', true); }
    flash(head, E.WHY[o.why] || '', 1.8); play(me ? 'cheer' : 'aww', me ? .55 : .4); for (const a of [rv, ACT[1]]) act(a, me ? 'sad' : 'win', false, 1.9); act(ACT[2], me ? 'win' : 'sad', false, 1.9);
    mateChip(me ? '나이스!' : '괜찮아요!'); setTimeout(() => shout(G.partner, me ? 'nice' : 'ok'), 350); hudScore();
    if (!me && save.coach && (['net', 'long', 'wide', 'short', 'kitchen', 'twobounce'].includes(o.why) || (o.why === 'missed' && G.try && (G.try.early || G.try.late)))) { const c = coachLine(o); if (c) { coach(c); G.until += .8; } }
  }
  function mateChip(t) { const e = $('mate'); if (G.mode !== 'dbl') return; if (e.dataset.p !== G.partner) { e.dataset.p = G.partner; facePic(e.querySelector('.pic'), G.partner, 0); e.querySelector('b').textContent = nm(G.partner); } const u = $('mateSay'); u.textContent = t || ''; u.hidden = !t; const p = G.st && E.paddle(G.st.pt.pad); e.style.setProperty('--p', p ? p.color : '#fff'); }
  function hudCall(b) { const ok = b && !b.lock && !b.called && (b.callable || Math.abs(b.hit.x) < 1.5); $('cMe').classList.toggle('hot', !!(ok && b.who !== 'me')); $('cPt').classList.toggle('hot', !!(ok && b.who === 'me')); }
  function hudScoreDbl() {
    const m = G.m, st = G.st, chip = q => `${nm(q.id)}<i style="background:${E.paddle(q.pad).color}" title="${E.paddle(q.pad).name}"></i>`, opp2 = st ? st.O.map(chip).join(' ') : (G.opp || E.CLUB.filter(k => k !== G.partner)).map(nm).join('·');
    $('score').innerHTML = `<span>나·${nm(G.partner)}</span><b>${G.prac ? G.me : m.us}</b><b>${G.prac ? G.op : m.them}</b><span>${opp2}</span>`;
    const who = { me: '나', pt: nm(G.partner) }[m.server] || (st ? nm(st.O.find(q => q.key === m.server).id) : '');
    $('pips').innerHTML = G.prac ? '' : `<span class="srv ${m.serving}">${who ? who + ' 서브 · ' : ''}${m.us === 0 && m.them === 0 && m.num === 2 ? '시작 서버' : m.num === 1 ? '첫 번째 서버' : '두 번째 서버'}</span>`;
  }

  /* ---------- 득점 다시 보기 ---------- */
  const REC = [];
  function record() {
    if (!(G.ph === 'in' || G.ph === 'out' || G.ph === 'ending' || G.ph === 'pin' || G.ph === 'ready' || G.ph === 'ptserve')) return;
    REC.push({ t: G.real, p: cam.position.toArray(), q: cam.quaternion.toArray(), f: cam.fov, b: ball.visible ? [ball.position.x, ball.position.y, ball.position.z, ball.scale.x] : null,
      a: ACT.map(a => a.on ? [a.x, a.z, a.pose, a.flip ? 1 : 0, a.mesh.position.y] : null), h: G.handRec ? G.handRec.slice() : null });
    while (REC.length && G.real - REC[0].t > 2.6) REC.shift();
  }
  function wantReplay() {
    const o = G.over; if (!save.replay || G.mute || !o || o.winner !== 'me' || !(G.mode === 'ch3' || G.mode === 'match' || G.mode === 'dbl')) return false;
    const ok = ['putaway', 'hip', 'pass', 'mid', 'lob', 'erne', 'ptwin'].includes(o.why) || (o.why === 'forced' && G.lastMine && G.lastMine.q > .93);
    if (ok && G.repCool) { G.repCool = false; return false; } return ok;
  }
  function startReplay() {
    const F = REC.filter(f => f.t >= G.real - 1.7); if (F.length < 20) return false;
    G.rep = { F, t0: F[0].t, len: F[F.length - 1].t - F[0].t, t: 0, skip: false }; G.ph = 'replay'; G.repCool = true;
    flash(''); sit(''); coach(''); for (const m of trail) m.material.opacity = 0; for (const m of [mSoft, mHard, bSoft, bHard, hipDot, landRing, tgtO, tgtI]) m.visible = false; play('whoosh', .5, .55);
    return true;
  }
  const qB = new T.Quaternion();
  function replayStep(dt) {
    const R = G.rep; R.t += dt * .45;
    if (R.skip || R.t >= R.len) { G.rep = null; G.ph = 'ending'; return settle(); }
    const t = R.t0 + R.t, F = R.F; let i = 0; while (i < F.length - 2 && F[i + 1].t < t) i++;
    const a = F[i], b = F[i + 1], k = clamp((t - a.t) / Math.max(1e-4, b.t - a.t), 0, 1), L = (u, v) => lerp(u, v, k);
    cam.position.set(L(a.p[0], b.p[0]), L(a.p[1], b.p[1]), L(a.p[2], b.p[2])); cam.quaternion.fromArray(a.q).slerp(qB.fromArray(b.q), k); cam.fov = L(a.f, b.f); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const bb = a.b && b.b; ball.visible = shade.visible = !!bb; if (bb) { ball.position.set(L(a.b[0], b.b[0]), L(a.b[1], b.b[1]), L(a.b[2], b.b[2])); ball.scale.setScalar(a.b[3]); shade.position.set(ball.position.x, .011, ball.position.z); }
    ACT.forEach((A, j) => { const fa = a.a[j], fb = b.a[j] || fa; A.mesh.visible = A.shade.visible = !!fa; if (!fa) return; const x = L(fa[0], fb[0]), z = L(fa[1], fb[1]); A.mesh.position.set(x, fa[4], z); A.mesh.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z) * (A.back ? 1 : .8); A.shade.position.set(x, .009, z); const pi = POSE[fa[2]], u = A.mesh.material.uniforms; u.off.value.set((pi % 4) / 4, pi < 4 ? .5 : 0); u.flip.value = fa[3]; });
    R3.render(scene, cam); drawReplay(k < .5 ? a : b);
  }
  function drawReplay(fr) {
    g2.setTransform(DPR, 0, 0, DPR, 0, 0); g2.clearRect(0, 0, W, H);
    const im = fr.h && HAND[fr.h[3]]; if (im) { const tall = W < H, size = tall ? Math.min(W * .78, H * .42) : Math.min(H * .62, W * .42), sc = size * 1.48 / im.height; g2.save(); g2.translate(fr.h[0] * W, fr.h[1] * H); g2.rotate(fr.h[2]); g2.drawImage(im, -im.width * sc * .52, -im.height * sc * .56, im.width * sc, im.height * sc); g2.restore(); }
    const bh = Math.round(H * .075); g2.fillStyle = '#000000a8'; g2.fillRect(0, 0, W, bh); g2.fillRect(0, H - bh, W, bh);
    const ly = W < H ? Math.max(bh, 150) + 30 : bh + 92; label('다시 보기', W / 2, ly, 30, '#ffe14d'); label(document.body.classList.contains('touch') ? '화면을 누르면 넘어갑니다' : '클릭하면 넘어갑니다', W / 2, ly + 32, 16, '#ffffff');
  }

  /* ---------- 내 습관을 읽는 상대 (3장·실전) ---------- */
  const reads = () => G.mode === 'ch3' || G.mode === 'match';
  function habitAdd(sh) {
    if (!reads() || sh.type === 'serve' || sh.type === 'return' || !sh.land) return;
    const H = G.habit || (G.habit = []); H.push({ k: sh.kind === 'hard' ? 1 : 0, s: Math.abs(sh.land.x) > .9 ? Math.sign(sh.land.x) : 0, hip: sh.hip ? 1 : 0, lob: sh.type === 'lob' ? 1 : 0 }); if (H.length > 12) H.shift();
  }
  function habitRead() {
    const H = G.habit || [], n = H.length, r = { hard: 0, soft: 0, lean: 0, hip: 0, lob: 0 }, fast = (E.RIVALS[G.rival] || {}).readFast; if (n < (fast ? 4 : 6)) return r;
    const hr = H.reduce((a, h) => a + h.k, 0) / n, L = H.filter(h => h.s < 0).length, R = H.filter(h => h.s > 0).length, hp = H.reduce((a, h) => a + h.hip, 0), dom = Math.max(L, R) / n;
    r.hard = clamp((hr - .55) / .3, 0, 1); r.soft = n >= 10 ? clamp((.1 - hr) / .1, 0, 1) : 0;
    r.lean = dom > .66 && Math.max(L, R) >= 5 ? (R > L ? 1 : -1) * clamp((dom - .66) / .25, 0, 1) * .6 : 0; r.hip = clamp((hp - 2) / 3, 0, 1); r.lob = clamp((H.reduce((a, h) => a + h.lob, 0) - 1) / 3, 0, 1);
    if (fast) for (const k in r) r[k] = k === 'lean' ? clamp(r[k] * 1.4, -.6, .6) : clamp(r[k] * 1.4, 0, 1);
    return r;
  }
  function habitNote() {
    if (!reads()) return ''; const r = G.read = habitRead(), s = G.readSeen || (G.readSeen = {}), w = E.RIVALS[G.rival].name, nm = w + E.josa(w, '이', '가');
    const pick = r.hard >= .5 && !s.hard ? ['hard', `${nm} 내 강타를 읽기 시작했어요. 소프트를 섞어 흔들어 보세요.`] : r.hip >= .5 && !s.hip ? ['hip', `${nm} 몸쪽 강타를 대비하고 있어요. 옆이나 발밑을 노려 보세요.`]
      : Math.abs(r.lean) >= .3 && !s.lean ? ['lean', `${nm} 내 공이 ${r.lean < 0 ? '왼쪽' : '오른쪽'}으로만 오는 걸 알고 그쪽에 서 있어요. 반대쪽이 비었어요.`] : r.lob >= .5 && !s.lob ? ['lob', `${nm} 내 로브를 기다리고 있어요. 이제 로브가 잘 안 통할 거예요.`] : r.soft >= .5 && !s.soft ? ['soft', `${nm} 딩크만 오는 걸 알아챘어요. 먼저 공격해 올 수 있어요.`] : null;
    if (!pick) return ''; s[pick[0]] = 1; return pick[1];
  }
  const readSummary = () => { const k = Object.keys(G.readSeen || {}); return k.length && reads() ? ` ${E.RIVALS[G.rival].name}${E.josa(E.RIVALS[G.rival].name, '이', '가')} 읽은 내 습관: ${k.map(x => ({ hard: '강타 위주', soft: '딩크만', lean: '한쪽 쏠림', hip: '몸쪽 공격', lob: '로브 자주' }[x])).join(', ')}.` : ''; };

  /* ---------- 꾸미기 (모양만 바뀌고 성능은 그대로) ---------- */
  const PATS = [['none', '기본', ''], ['stripe', '줄무늬', '1장 통과'], ['star', '별', '도전 별 3개'], ['flame', '불꽃', '실전 경기 1승'], ['bolt', '번개', '치킨윙 사격 별 3개'], ['rainbow', '무지개', '오늘의 도전 3일'], ['check', '체크', '클럽대회 우승'], ['wave', '은빛 물결', '시·군대회 우승'], ['crown', '금빛 왕관', '전국대회 우승']];
  const COURTS = { auto: ['장마다', '', null], emerald: ['에메랄드', '2장 통과', { court: '#1f8f5a', kit: '#63d394', apron: '#1d5a8f' }], sunset: ['노을', '3장 통과', { court: '#e0663a', kit: '#ffb070', apron: '#6a3a8f' }], night: ['밤하늘', '복식 1승', { court: '#2a2f7a', kit: '#5f6fe0', apron: '#121640' }], cherry: ['체리', '끝없는 랠리 별 2개', { court: '#c23a64', kit: '#ff92b6', apron: '#3a2a6a' }], wood: ['원목 체육관', '클럽대회 우승', { court: '#c47a3e', kit: '#e9b77c', apron: '#6e4122' }], plaza: ['광장 블루', '시·군대회 우승', { court: '#2a68d8', kit: '#86b8ff', apron: '#173a86' }], gold: ['챔피언 골드', '전국대회 우승', { court: '#c4911a', kit: '#ffd863', apron: '#3b2b0c' }] };
  const TRAIL_N = ['흰색', '하늘', '귤색', '분홍', '황금', '불꽃'];
  const TC = n => { const t = THEMES[n], c = COURTS[(save.skin || {}).court]; return c && c[2] ? Object.assign({}, t, c[2]) : t; };
  function owned() {
    const c = save.clear, top = id => Math.max(0, ...['easy', 'normal', 'hard'].map(l => nStar(id, save.best[id + '_' + l] || 0))), any = p => Object.keys(c).some(k => k.startsWith(p));
    return new Set(['p_none', 'c_auto', c.ch1 && 'p_stripe', top('dink') + top('rally') + top('wing') >= 3 && 'p_star', any('m_') && 'p_flame', top('wing') >= 3 && 'p_bolt', (save.days || 0) >= 3 && 'p_rainbow',
      c.ch2 && 'c_emerald', c.ch3 && 'c_sunset', any('d_') && 'c_night', top('rally') >= 2 && 'c_cherry', ...E.TOURS.filter(T => TOUR().won[T.id]).flatMap(T => ['p_' + T.pat, 'c_' + T.court, T.trail ? 't_' + T.trail : ''])].filter(Boolean));
  }
  function newSkins() {
    const o = owned(), seen = new Set(save.seen || []), fresh = [...o].filter(k => !seen.has(k)); save.seen = [...o]; store();
    return fresh.map(k => k[0] === 'p' ? PATS.find(p => p[0] === k.slice(2))[1] + ' 무늬 패들' : k[0] === 't' ? '불꽃 공 궤적' : COURTS[k.slice(2)][0] + ' 코트');
  }
  function star5(q, x, y, r) { q.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .42 : r; q.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } q.closePath(); q.fill(); }
  function skinPat(q, cx, cy, R, k) {
    if (!k || k === 'none') return; q.save();
    if (k === 'stripe') { q.globalAlpha = .38; q.strokeStyle = '#ffffff'; q.lineWidth = R * .1; for (let i = -7; i <= 7; i++) { q.beginPath(); q.moveTo(cx + i * R * .3 - R, cy - R * 1.5); q.lineTo(cx + i * R * .3 + R, cy + R * 1.5); q.stroke(); } }
    if (k === 'star') { q.globalAlpha = .85; q.fillStyle = '#fff3a0'; for (const [x, y, r] of [[0, 0, .24], [-.5, -.6, .13], [.45, -.4, .11], [-.35, .55, .12], [.5, .6, .14], [.05, -1, .1], [-.05, 1.05, .09]]) star5(q, cx + x * R, cy + y * R, r * R); }
    if (k === 'flame') { const g = q.createLinearGradient(0, cy + R * 1.4, 0, cy - R * .5); g.addColorStop(0, '#ff3d00'); g.addColorStop(.55, '#ffb300'); g.addColorStop(1, '#ffe08200'); q.fillStyle = g; q.globalAlpha = .8; q.beginPath(); q.moveTo(cx - R * 1.2, cy + R * 1.6); for (let i = 0; i <= 6; i++) { const x = cx - R * 1.2 + i * R * .4; q.quadraticCurveTo(x + R * .05, cy - R * (i % 2 ? .45 : .05), x + R * .2, cy + R * (i % 2 ? .3 : -.2)); } q.lineTo(cx + R * 1.3, cy + R * 1.6); q.fill(); }
    if (k === 'bolt') { q.globalAlpha = .95; q.fillStyle = '#ffe14d'; q.strokeStyle = '#14224a'; q.lineWidth = R * .04; q.beginPath(); [[.12, -1.15], [-.38, .02], [-.02, .02], [-.22, 1.15], [.4, -.22], [.04, -.22], [.32, -1.15]].forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo'](cx + x * R, cy + y * R)); q.closePath(); q.fill(); q.stroke(); }
    if (k === 'check') { q.globalAlpha = .34; q.fillStyle = '#ffffff'; const d = R * .34; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) if ((i + j) % 2 === 0) q.fillRect(cx + i * d - d / 2, cy + j * d - d / 2, d, d); }
    if (k === 'wave') { q.lineWidth = R * .09; q.lineCap = 'round'; for (let j = -4; j <= 4; j++) { q.globalAlpha = .55 + (j % 2) * .2; q.strokeStyle = j % 2 ? '#ffffff' : '#c9d6ea'; q.beginPath(); for (let x = -1.5; x <= 1.5; x += .05) q.lineTo(cx + x * R, cy + j * R * .34 + Math.sin(x * 5 + j) * R * .08); q.stroke(); } }
    if (k === 'crown') { q.globalAlpha = .95; const g = q.createLinearGradient(0, cy - R * .6, 0, cy + R * .5); g.addColorStop(0, '#fff3a0'); g.addColorStop(1, '#e0a400'); q.fillStyle = g; q.strokeStyle = '#7a5200'; q.lineWidth = R * .05; q.lineJoin = 'round'; q.beginPath(); [[-.7, .45], [-.7, -.35], [-.35, .05], [0, -.62], [.35, .05], [.7, -.35], [.7, .45]].forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo'](cx + x * R, cy + y * R)); q.closePath(); q.fill(); q.stroke(); q.fillStyle = '#ff4d6d'; for (const x of [-.35, 0, .35]) { q.beginPath(); q.arc(cx + x * R, cy + R * .22, R * .08, 0, 7); q.fill(); } }
    if (k === 'rainbow') { q.globalAlpha = .62; q.lineWidth = R * .15; ['#ff4d4d', '#ff9f1c', '#ffe14d', '#3ddc84', '#3fa7ff', '#8f5bff'].forEach((c, i) => { q.strokeStyle = c; q.beginPath(); q.arc(cx, cy + R * 1.1, R * (1.3 - i * .15), Math.PI, 0); q.stroke(); }); }
    q.restore();
  }
  function patPic(id) { const c = document.createElement('canvas'); c.width = c.height = 88; const q = c.getContext('2d'), p = E.paddle(G.pad) || E.PADDLES[0]; q.beginPath(); q.arc(44, 44, 44, 0, 7); q.clip(); q.fillStyle = p.color; q.fillRect(0, 0, 88, 88); skinPat(q, 44, 44, 38, id); return c.toDataURL(); }
  function skinSheet() {
    const o = owned(), un = unlocked(), sk = save.skin;
    const opt = (g, v, nm, cond, sw, on, ok) => `<button class="sk${on ? ' on' : ''}" data-g="${g}" data-v="${v}"${ok ? '' : ' disabled'}><i style="${sw}"></i><b>${nm}</b>${ok ? '' : `<span>${cond}</span>`}</button>`;
    sheet(`<h2>꾸미기</h2><p>모양만 바뀌고 성능은 그대로입니다. 장을 통과하고 도전에서 별을 모으면 더 열립니다.</p>
      <div class="opt"><b>패들 무늬</b><div class="skg">${PATS.map(([id, nm, cond]) => opt('pat', id, nm, cond, `background-image:url(${patPic(id)})`, sk.pat === id, o.has('p_' + id))).join('')}</div></div>
      <div class="opt"><b>코트 색</b><div class="skg">${Object.entries(COURTS).map(([id, [nm, cond, c]]) => opt('court', id, nm, cond, c ? `background:linear-gradient(${c.court} 0 58%,#fff 0 63%,${c.kit} 0)` : 'background:conic-gradient(#2c6fe3 0 33%,#1b9aa0 0 66%,#6540cf 0)', sk.court === id, o.has('c_' + id))).join('')}</div></div>
      <div class="opt"><b>공 궤적 색</b><div class="skg">${TRAILS.map((c, i) => opt('trail', i, TRAIL_N[i], i === 5 ? '전국대회 우승' : `장·실전 ${i}개 통과`, i === 5 ? 'background:linear-gradient(#fff3a0,#ff8a1f 55%,#e8361f)' : `background:${c}`, save.trail === i, i === 5 ? o.has('t_fire') : i <= un)).join('')}</div></div>
      <div class="opt"><b>칭호 (투어 우승으로 얻고, 결과 카드에 나옵니다)</b><div class="skg">${['', ...titleList()].map(t => opt('title', t, t || '표시 안 함', '', t ? 'background:radial-gradient(#fff3a0,#e0a400)' : 'background:#e5ebfc', (TOUR().title || '') === t, true)).join('')}${titleList().length ? '' : '<p style="grid-column:1/-1;margin:0">아직 얻은 칭호가 없습니다. 투어에서 우승하면 생깁니다.</p>'}</div></div>
      <div class="acts"><button class="go" id="aBack">닫기</button></div>`);
    $('aBack').onclick = hide;
    $('card').querySelectorAll('.sk:not([disabled])').forEach(b => b.onclick = () => {
      const g = b.dataset.g, v = b.dataset.v; audioOn(); play('swap', .5);
      if (g === 'trail') save.trail = +v; else if (g === 'title') TOUR().title = v; else save.skin = Object.assign({}, save.skin, { [g]: v });
      store(); if (g === 'pat') buildHands(); if (g === 'court' && G.theme) { const n = G.theme; G.theme = ''; theme(n); } skinSheet();
    });
  }

  /* ---------- 손풀기 · 도전 · 오늘의 도전 ---------- */
  const SITE = 'https://scarfhero628-star.github.io/first-shot/';
  const STAR = '<svg class="st" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.9 6.5 7.1.7-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7-5.4-4.7 7.1-.7z" stroke="#14224a" stroke-width="1.7" stroke-linejoin="round" fill="';
  const stars = n => [0, 1, 2].map(i => STAR + (i < n ? '#ffc21a' : '#d3dbf3') + '"/></svg>').join('');
  const CHAL = {
    dink: { name: '딩크 표적', no: '표적', rival: 'eunju', bg: 'bg2', song: 'm3', star: [8, 14, 20], brief: '공 12개를 키친 안 과녁에', goal: '공 12개가 딩크로 옵니다. 튄 다음 「소프트」로 쳐서 키친 안 노란 과녁에 떨어뜨리세요. 과녁 안은 1점, 한가운데는 2점입니다.', tip: '파란 원을 과녁에 맞춰 두고 기다렸다가 치세요.' },
    rally: { name: '끝없는 랠리', no: '랠리', rival: 'rina', bg: 'bg3', song: 'm4', star: [15, 35, 65], brief: '목숨 3개로 최대한 길게', goal: '목숨 3개로 랠리를 최대한 길게 이어 가세요. 받아 넘길 때마다 1점, 상대가 실수하면 2점을 더 받습니다. 이어 갈수록 공이 빨라집니다.', tip: '딩크는 소프트로 낮게, 빠른 공은 짧게 막아 넘기세요.' },
    wing: { name: '치킨윙 사격', no: '사격', rival: 'taeho', bg: 'bg1', song: 'm2', star: [5, 10, 15], brief: '60초 동안 몸쪽을 노려', goal: '60초 동안 점수를 모으세요. 상대 몸쪽의 빨간 점(치킨윙)을 「강타」로 뚫으면 3점, 다른 득점은 1점이고, 실점하면 1점을 잃습니다.', tip: '십자선이 빨갛게 바뀌면 치킨윙을 겨눈 것입니다. 뜬 공은 강타로 바로 끝내세요.' }
  };
  function today() {
    const k = new Date(Date.now() + 9 * 36e5), n = Math.floor(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()) / 864e5);
    return { d: k.toISOString().slice(0, 10), n, id: ['dink', 'rally', 'wing'][n % 3], label: `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일` };
  }
  const X = {};
  const lvOf = () => G.chal && G.chal.daily ? 'normal' : save.level;
  const nStar = (id, v) => CHAL[id].star.filter(s => v >= s).length;
  const dailyBest = d => save.daily && save.daily.d === d ? save.daily.best : 0;
  function xBegin(mode, daily) {
    const tut = mode === 'tut', c = tut ? null : CHAL[mode.slice(2)], dy = today();
    if (tut && !save.tut) { save.tut = 1; store(); } G.lastMine = G.lastIn = null; G.try = null;
    E.dbl = false; document.body.classList.remove('dbl');
    Object.assign(G, { mode, rival: tut ? 'eunju' : c.rival, me: 0, op: 0, pips: [], focus: 0, slow: 0, ph: 'off', over: null, ball: null, result: null, stat: { hit: 0, perfect: 0, use: {}, best: 0, early: 0, late: 0 },
      chal: { daily: !!daily, d: dy.d, label: dy.label, score: 0, n: 0, lives: 3, run: 0, top: 0, a: 0, b: 0, c: 0, end: 0, tgt: null, feed: daily ? E.seeded(dy.n * 2654435761 + 17) : null }, tut: { i: 0 } });
    theme(tut ? 'bg2' : c.bg); song(tut ? 'm3' : c.song); setRival(G.rival);
    $('menu').hidden = true; $('hud').hidden = false; $('msg').className = ''; sit(''); coach('');
    G.pad = mode === 'c_dink' || tut ? 'jb' : 'j2'; G.st = null; ball.visible = false;
    rv.x = rv.tx = 0; rv.z = rv.tz = -2.5; pose('ready'); camSnap(2); hudScore(); hudPads();
    tut ? tutIntro() : xIntro();
  }
  function xIntro() {
    const id = G.mode.slice(2), c = CHAL[id], r = E.RIVALS[G.rival], ch = G.chal, best = ch.daily ? dailyBest(ch.d) : save.best[id + '_' + save.level];
    sheet(`<div class="who"><div class="pic" id="face"></div><div><h2>${ch.daily ? '오늘의 도전' : '도전'} · ${c.name}</h2><p><b>${r.title}</b><br>“${r.line}”</p><p>${ch.daily ? `${ch.label} · 보통 난이도. 오늘 하루는 모두 같은 종목과 같은 순서의 공으로 시작합니다.` : `난이도 ${E.LEVELS[save.level].name}.`}${best ? ` 최고 기록 ${best}점.` : ''}</p></div></div>
      <p>${c.goal} ${c.tip}</p><p class="rate">${stars(1)}${c.star[0]}점 ${stars(2)}${c.star[1]}점 ${stars(3)}${c.star[2]}점</p>
      <div class="acts"><button class="sub" id="aBack">메뉴</button><button class="go" id="aGo">시작</button></div>`);
    facePic($('face'), G.rival, 0); $('aBack').onclick = toMenu;
    $('aGo').onclick = () => { hide(); audioOn(); play('whistle', .5); G.ph = 'wait'; G.until = G.now + .7; if (id === 'wing') G.chal.end = G.until + 60; hudScore(); };
  }
  function xState() {
    const st = G.st = E.start('ch3', G.rival, lvOf()); st.feed = G.chal.feed; if (st.feed) st.ox = (st.feed() - .5) * .9; return st;
  }
  function xServe(st, type, wait) {
    st.inc = E.feedBall(st, type); rv.tx = st.ox; rv.tz = -E.PZ[st.opos];
    G.ph = 'ready'; G.until = G.now + (wait || .95); pose(st.inc.pose === 'hit' ? 'windup' : 'soft'); hudSwaps(); flash(''); tell(st.inc); hudPads(); hudScore();
  }
  X.c_dink = {
    next() {
      const ch = G.chal; if (ch.n >= 12) return xFinish();
      const st = xState(), f = st.feed || Math.random; st.px = 0;
      ch.tgt = { x: (f() * 2 - 1) * 2.0, z: -(1.0 + f() * .55) };
      st.answer = sh => { const d = Math.hypot(sh.land.x - ch.tgt.x, sh.land.z - ch.tgt.z), k = sh.kind === 'hard' ? 0 : d < .3 ? 2 : d < .62 ? 1 : 0; return { shot: sh, over: { winner: k ? 'me' : 'none', why: 'tg' + k + (sh.kind === 'hard' ? 'h' : '') }, reply: null }; };
      xServe(st, 'dink');
    }
  };
  X.c_rally = {
    next() {
      const ch = G.chal; if (ch.lives <= 0) return xFinish();
      const st = xState(), k = ch.score; st.lv = Object.assign({}, st.lv, { s: st.lv.s * (1 + Math.min(.4, k * .008)), win: Math.max(.045, st.lv.win * (1 - k * .012)) }); st.rival = Object.assign({}, st.rival, { hard: Math.min(.95, st.rival.hard + k * .01) });
      st.answer = sh => { const r = E.answer(st, sh); ch.score++; ch.run++; ch.top = Math.max(ch.top, ch.run); hudScore(); return r; };
      xServe(st, 'dink');
    }
  };
  X.c_wing = {
    next() {
      const ch = G.chal; if (ch.end && G.now >= ch.end) return xFinish();
      const st = xState(), f = st.feed || Math.random; st.rival = Object.assign({}, st.rival, { bodyWeak: .25 }); xServe(st, f() < .5 ? 'popup' : 'dink');
    }
  };
  const TUT = () => { const t = document.body.classList.contains('touch'); return [
    { aim: { x: -1.25, z: -1.2 }, h: '조준', t: t ? '화면을 밀어 파란 원을 노란 과녁에 넣으세요' : '마우스를 움직여 파란 원을 노란 과녁에 넣으세요' },
    { aim: { x: 1.25, z: -1.2 }, h: '조준', t: '이번에는 오른쪽 과녁입니다' },
    { ball: 'dink', want: 'soft', h: '소프트', t: '딩크가 옵니다 · 튄 다음 원이 노란 띠에 들어오면 「소프트」' },
    { ball: 'popup', want: 'hard', h: '강타', t: '뜬 공입니다 · 「강타」로 마무리하세요' },
    { ball: 'return', back: true, h: '튄 다음 치기', t: '멀리서 온 공은 한 번 튄 다음에 칩니다 · 소프트나 강타' }
  ]; };
  X.tut = {
    next() {
      const s = TUT()[G.tut.i]; if (!s) return tutEnd(); G.tut.s = s;
      const st = G.st = E.start('ch3', 'eunju', 'easy'); flash(`${G.tut.i + 1}/5 ${s.h}`, '', 1.1);
      if (s.aim) { G.ph = 'tut'; G.tut.hold = 0; G.chal.tgt = s.aim; rv.tx = 0; rv.tz = -2.5; pose('ready'); sit(s.t, '#14224a'); hudScore(); hudPads(); return; }
      G.chal.tgt = null; if (s.back) { st.pos = 0; st.opos = 0; st.ox = 0; st.px = .4; st.shots = 1; }
      st.answer = sh => ({ shot: sh, over: { winner: 'me', why: 'tut' }, reply: null });
      st.inc = E.feedBall(st, s.ball); rv.tx = st.ox; rv.tz = -E.PZ[st.opos]; G.ph = 'ready'; G.until = G.now + 1.7; pose(st.inc.pose === 'hit' ? 'windup' : 'soft'); G.told = st.inc; sit(s.t, '#14224a'); hudScore(); hudPads();
    }
  };
  function tutAim(dt) {
    const t = G.chal.tgt; if (!t) return; G.tut.hold = Math.abs(mSoft.position.x - t.x) < .45 && Math.abs(mSoft.position.z - t.z) < .8 ? G.tut.hold + dt : 0;
    if (G.tut.hold > .35) { G.tut.i++; G.ph = 'dead'; G.until = G.now + .9; G.chal.tgt = null; sit(''); play('cheer', .35); flash('좋아요!', '', .8); hudScore(); }
  }
  function tutIntro() {
    sheet(`<h2>30초 손풀기</h2><p>조준, 소프트, 강타, 튄 다음 치기를 공 몇 개로 직접 해 봅니다. 쉬움 난이도로 진행하고, 틀리면 같은 공을 다시 보내 드립니다.</p><div class="acts"><button class="sub" id="aBack">메뉴</button><button class="go" id="aGo">시작</button></div>`);
    $('aBack').onclick = () => { save.tut = 1; store(); toMenu(); }; $('aGo').onclick = () => { hide(); audioOn(); play('whistle', .5); G.ph = 'wait'; G.until = G.now + .6; };
  }
  function tutEnd() {
    G.ph = 'off'; G.ball = null; ball.visible = false; sit(''); coach(''); save.tut = 1; store(); play('fanfare', .7); say('clear', true); pose('sad');
    setTimeout(() => {
      sheet(`<h2>손풀기 끝!</h2><div class="keys"><div><b>조준</b>화면을 밀면(PC는 마우스) 파란 원과 주황 원이 움직입니다</div><div><b>소프트</b>낮고 짧게 보냅니다. 딩크·드롭·리셋</div><div><b>강타</b>빠르고 깊게 보냅니다. 뜬 공 마무리·드라이브</div><div><b>튄 다음 치기</b>리턴·서드샷·키친에 떨어지는 공</div></div>
        <p>점수를 잃으면 다음에 할 일을 한 줄로 알려 드립니다. 설정에서 끌 수 있습니다.</p><div class="acts"><button class="sub" id="aBack">메뉴</button><button class="go" id="aGo">1장 시작</button></div>`);
      $('aBack').onclick = toMenu; $('aGo').onclick = () => { hide(); begin('ch1'); };
    }, 700);
  }
  function firstRun(go) {
    sheet(`<h2>처음 오셨나요?</h2><p>30초 손풀기로 조준, 소프트, 강타, 튄 다음 치기를 먼저 익혀 보세요.</p><div class="acts"><button class="sub" id="aSkip">건너뛰기</button><button class="go" id="aGo">손풀기</button></div>`);
    $('aSkip').onclick = () => { save.tut = 1; store(); hide(); go(); }; $('aGo').onclick = () => { hide(); xBegin('tut'); };
  }
  function xSettle() {
    const o = G.over, ch = G.chal, m = G.mode; G.ph = 'dead'; G.until = G.now + (m === 'tut' ? 1.4 : 1.15); G.slow = 0; sit(''); G.told = null; hudPads();
    let head = '', sub = E.WHY[o.why] || '', good = false, tip = '';
    if (m === 'tut') {
      const s = G.tut.s, mine = G.lastMine || {};
      if (o.why === 'tut' && (!s.want || mine.kind === s.want)) { good = true; head = '잘했어요!'; sub = ''; G.tut.i++; }
      else { head = '한 번 더'; tip = o.why === 'tut' ? (s.want === 'soft' ? '이번에는 「소프트」로 쳐 보세요.' : '뜬 공은 「강타」로 끝냅니다.') : coachLine(o); }
    } else if (m === 'c_dink') {
      const k = o.why.startsWith('tg') ? +o.why[2] : 0; ch.n++; ch.score += k; G.pips.push(k); if (k === 2) ch.a++; else if (k === 1) ch.b++; else ch.c++;
      good = k > 0; head = k === 2 ? '한가운데! +2' : k === 1 ? '명중! +1' : '빗나감'; if (o.why.startsWith('tg')) sub = '';
      tip = o.why === 'tg0h' ? '딩크는 「소프트」로 칩니다.' : k ? '' : o.why === 'tg0' ? '파란 원을 과녁에 더 가깝게 맞춰 두세요.' : coachLine(o);
    } else if (m === 'c_rally') {
      if (o.winner === 'me') { ch.score += 2; ch.a++; good = true; head = '상대 실수 +2'; }
      else { ch.lives--; ch.run = 0; ch.c++; head = ch.lives > 0 ? `목숨 ${ch.lives}개 남음` : '랠리 끝'; tip = coachLine(o); }
    } else if (m === 'c_wing') {
      if (o.winner === 'me') { const hip = o.why === 'hip'; ch.score += hip ? 3 : 1; hip ? ch.a++ : ch.b++; good = true; head = hip ? '치킨윙! +3' : '득점 +1'; if (hip) say('hip'); }
      else { ch.score = Math.max(0, ch.score - 1); ch.c++; head = '실점 −1'; tip = coachLine(o); }
    }
    flash(head, sub, 1.5); play(good ? 'cheer' : 'aww', good ? .5 : .35); pose(good ? 'sad' : o.winner === 'op' ? 'win' : 'ready'); hudScore();
    if (tip && (save.coach || m === 'tut')) { coach(tip); G.until += .8; }
  }
  function xAfter() {
    const m = G.mode, ch = G.chal;
    if ((m === 'c_dink' && ch.n >= 12) || (m === 'c_rally' && ch.lives <= 0) || (m === 'c_wing' && G.now >= ch.end)) return xFinish();
    nextRally();
  }
  function xFinish() {
    if (G.mode === 'tut') return tutEnd();
    G.ph = 'off'; G.ball = null; ball.visible = false; sit(''); coach(''); if (music) music.volume = .3;
    const id = G.mode.slice(2), c = CHAL[id], ch = G.chal, sc = ch.score, n = nStar(id, sc), k = id + '_' + save.level; let rec = false;
    if (ch.daily) { if (!save.daily || save.daily.d !== ch.d) { save.daily = { d: ch.d, best: 0, tries: 0 }; save.days = (save.days || 0) + 1; } save.daily.tries++; if (sc > save.daily.best) { rec = save.daily.tries > 1; save.daily.best = sc; } }
    else { if (sc > (save.best[k] || 0)) { rec = (save.best[k] || 0) > 0; save.best[k] = sc; } }
    store(); const ns = newSkins(); play(n ? 'fanfare' : 'aww', .8); say(n ? 'clear' : 'lose', true); pose(n ? 'sad' : 'win');
    const rows = id === 'dink' ? [['한가운데', ch.a], ['명중', ch.b], ['빗나감', ch.c]] : id === 'rally' ? [['최장 연속', ch.top], ['상대 실수', ch.a], ['남은 목숨', Math.max(0, ch.lives)]] : [['치킨윙', ch.a], ['다른 득점', ch.b], ['실점', ch.c]];
    const best = ch.daily ? save.daily.best : save.best[k], lv = ch.daily ? '보통' : E.LEVELS[save.level].name;
    const tip = id === 'dink' ? (ch.c > ch.a + ch.b ? '파란 원을 먼저 과녁에 맞춰 두고, 공이 튄 다음 치세요.' : ch.a < ch.b ? '「완벽!」 타이밍일수록 원 한가운데에 가깝게 떨어집니다.' : '조준과 타이밍이 모두 좋습니다.')
      : id === 'rally' ? (G.stat.late > G.stat.early + 2 ? '누르는 때가 조금 늦습니다. 원이 띠에 닿기 시작할 때 누르세요.' : G.stat.early > G.stat.late + 2 ? '누르는 때가 조금 빠릅니다. 원이 띠에 들어온 뒤 누르세요.' : '빠른 공이 오면 J2CR, 몸쪽 공이 오면 코랄프로로 바꿔 보세요.')
      : (ch.a === 0 ? '십자선이 빨갛게 바뀔 때 강타하면 치킨윙 3점입니다.' : ch.c > ch.a + ch.b ? '실점이 많습니다. 낮은 딩크로 기다리다가 뜬 공이나 몸쪽을 노리세요.' : '좋습니다. 뜬 공은 바로 끝내고, 딩크 사이에 치킨윙을 노리세요.');
    G.result = { title: (ch.daily ? `오늘의 도전 ${ch.label} · ` : '도전 · ') + c.name, sub: `${lv} 난이도 · 최고 기록 ${best}점`, score: sc, unit: '점', stars: n, rows };
    const show = () => {
      sheet(`<h2>${ch.daily ? '오늘의 도전 끝!' : '도전 끝!'}</h2><div class="rate big3">${stars(n)}${rec ? '<em>기록 갱신!</em>' : ''}</div>
        <div class="big"><div><b>${sc}점</b>${c.name}</div>${rows.map(r => `<div><b>${r[1]}</b>${r[0]}</div>`).join('')}</div>
        <p>최고 기록 ${best}점 (${ch.daily ? '오늘' : lv}). ${n < 3 ? `별 ${n + 1}개까지 ${c.star[n] - sc}점 남았습니다.` : '별 세 개를 모두 모았습니다!'} ${tip}${ns.length ? ` 새 꾸미기: ${ns.join(', ')}.` : ''}</p>
        <div class="acts"><button class="sub" id="aBack">메뉴</button><button class="sub" id="aAgain">다시 하기</button><button class="go" id="aCard">결과 카드</button></div>`);
      $('aBack').onclick = toMenu; $('aAgain').onclick = () => { hide(); xBegin(G.mode, ch.daily); }; $('aCard').onclick = () => shareSheet(show);
    };
    setTimeout(show, 900);
  }
  function chalSheet() {
    const dy = today(), dc = CHAL[dy.id], db = dailyBest(dy.d), tag = (id, v) => v ? `<em>${stars(nStar(id, v))} ${v}점</em>` : '';
    sheet(`<h2>도전</h2><div class="modes cl">
      <button class="mode dy" data-c="daily"><span class="no">오늘</span><span><b>오늘의 도전 · ${dc.name}</b><span>${dy.label} · 보통 난이도 · 모두 같은 순서의 공</span></span>${tag(dy.id, db)}</button>
      ${['dink', 'rally', 'wing'].map(id => `<button class="mode" data-c="${id}"><span class="no">${CHAL[id].no}</span><span><b>${CHAL[id].name}</b><span>${CHAL[id].brief}</span></span>${tag(id, save.best[id + '_' + save.level])}</button>`).join('')}
      </div><p>도전 3종은 지금 난이도(${E.LEVELS[save.level].name})로 하고, 난이도마다 최고 기록을 따로 남깁니다. 오늘의 도전은 날마다 종목이 바뀌고 모두 보통 난이도입니다.</p>
      <div class="acts"><button class="go" id="aBack">닫기</button></div>`);
    $('aBack').onclick = hide; $('card').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { hide(); const c = b.dataset.c; c === 'daily' ? xBegin('c_' + dy.id, true) : xBegin('c_' + c); });
  }

  /* 실점 뒤 한 줄 코칭 */
  const PART = { jb: '가', co: '가', m1: '가', j2: '이' };
  const bestPad = s => { const id = E.bestFor(s); return id ? E.paddle(id).name + PART[id] : ''; };
  function coach(t) { const e = $('coach'); if (!e) return; e.textContent = t || ''; e.className = t ? 'on' : ''; }
  function coachLine(o) {
    const me = G.lastMine || {}, b = G.lastIn, tr = G.try || {}, sv = me.type === 'serve';
    const weak = me.sit && E.mod(me.pad, me.sit) < 0 && bestPad(me.sit) ? ` 이 공(${E.SIT[me.sit]})에는 ${bestPad(me.sit)} 강합니다.` : '';
    switch (o.why) {
      case 'short': return '서브 게이지가 낮을 때 눌렀어요. 노란 칸에 왔을 때 누르세요.';
      case 'long': return sv ? '서브 게이지가 높을 때 눌렀어요. 노란 칸에 왔을 때 누르세요.' : (me.kind === 'hard' ? '강타가 길었어요. 주황 원을 조금 앞으로 당기세요.' : '공이 길었어요. 원을 조금 앞으로 당기세요.') + weak;
      case 'wide': return sv ? '서브는 대각선 노란 상자 안을 노리세요.' : '옆으로 나갔어요. 원을 사이드라인에서 반 걸음 안쪽에 두세요.' + weak;
      case 'net': return (me.q < .6 ? '타이밍이 벗어나 네트에 걸렸어요. 원이 노란 띠 가운데일 때 치세요.' : '네트에 걸렸어요. 「완벽!」에 가깝게 치면 더 높게 넘어갑니다.') + weak;
      case 'kitchen': return '키친에 떨어지는 공은 한 번 튄 다음에 칩니다.';
      case 'ernefault': return '어니는 원이 노란 띠 한가운데일 때만 됩니다. 빠르거나 늦으면 키친을 밟아요.';
      case 'twobounce': return '리턴과 서드샷은 한 번 튄 다음에 칩니다.';
      case 'missed':
        if (tr.late > tr.early) return '늦었어요. 원이 노란 띠에 닿기 시작할 때 누르세요.';
        if (tr.early) return '빨랐어요. 원이 노란 띠에 들어온 뒤 누르세요.';
        if (b && b.hard && me.float > .55) return '내 소프트가 높이 떠서 상대가 공격했어요. 원 한가운데에서 치면 낮게 깔립니다.';
        if (b && b.type === 'wide') return `먼 공이었어요. ${bestPad('reach')} 길어서 잘 닿습니다.`;
        if (b && b.type === 'body') return `몸쪽 공은 원이 빨리 줄어요. ${bestPad('body')} 강하니 미리 바꿔 두세요.`;
        if (b && (b.type === 'fast' || b.type === 'smash')) return '빠른 공이었어요. 상대가 팔을 뒤로 빼면 바로 누를 준비를 하세요.';
        return '공이 오면 원이 작아집니다. 노란 띠에 들어올 때 소프트나 강타를 누르세요.';
    }
    return '';
  }

  /* 결과 카드 */
  async function cardCanvas(r) {
    try { await Promise.all([document.fonts.load('80px Jua', '퍼스트샷 0'), document.fonts.load('500 30px "Noto Sans KR"', '가 0')]); } catch (e) { }
    const w = 1080, h = 1350, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = IMG.title;
    x.fillStyle = '#1d4ed0'; x.fillRect(0, 0, w, h);
    if (im) { const s = Math.max(w / im.width, 760 / im.height); x.drawImage(im, (w - im.width * s) / 2 + 60, 0, im.width * s, im.height * s); }
    const gr = x.createLinearGradient(0, 520, 0, 780); gr.addColorStop(0, '#1d4ed000'); gr.addColorStop(1, '#1d4ed0'); x.fillStyle = gr; x.fillRect(0, 520, w, 262); x.fillStyle = '#1d4ed0'; x.fillRect(0, 780, w, h - 780);
    const T2 = (t, X0, Y0, f, col, st, sw, al) => { x.font = f; x.textAlign = al || 'left'; x.lineJoin = 'round'; if (st) { x.lineWidth = sw; x.strokeStyle = st; x.strokeText(t, X0, Y0); } x.fillStyle = col; x.fillText(t, X0, Y0); };
    const box = (X0, Y0, bw, bh, rad, col) => { x.fillStyle = col; x.beginPath(); x.roundRect ? x.roundRect(X0, Y0, bw, bh, rad) : x.rect(X0, Y0, bw, bh); x.fill(); };
    T2('퍼스트샷', 60, 175, '128px Jua', '#fff', '#1d4ed0', 34); T2('1인칭 피클볼', 66, 258, '54px Jua', '#ffd834', '#1d4ed0', 20);
    if (r.badge) { x.font = '40px Jua'; const bw = x.measureText(r.badge).width + 150; box(540 - bw / 2, 522, bw, 62, 31, '#ffd834'); T2('칭호 · ' + r.badge, 540, 566, '36px Jua', '#14224a', null, 0, 'center'); }
    box(60, 600, 960, 560, 44, '#fffdf4');
    if (r.trophy) x.drawImage(trophyCv(r.trophy, 200), 812, 730);
    T2(r.title, 540, 688, '52px Jua', '#14224a', null, 0, 'center'); T2(r.sub, 540, 740, '500 30px "Noto Sans KR"', '#48557c', null, 0, 'center');
    let y = 880; T2(r.score + r.unit, 540, y, `${String(r.score).length > 5 ? 128 : 150}px Jua`, '#1d4ed0', null, 0, 'center');
    if (r.stars != null) { y += 20; for (let i = 0; i < 3; i++) { const cx = 540 + (i - 1) * 96, cy = y + 40; x.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 17 : 40; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fillStyle = i < r.stars ? '#ffc21a' : '#d3dbf3'; x.fill(); x.lineWidth = 5; x.strokeStyle = '#14224a'; x.stroke(); } y += 90; }
    else y += 40;
    const cw = 960 / r.rows.length; r.rows.forEach((q, i) => { const cx = 60 + cw * (i + .5); T2(String(q[1]), cx, y + 70, '60px Jua', '#14224a', null, 0, 'center'); T2(q[0], cx, y + 112, '500 28px "Noto Sans KR"', '#48557c', null, 0, 'center'); });
    T2('기획·제작 박상민', 64, 1238, '40px Jua', '#fff'); T2('카메라로 QR을 찍으면 바로 플레이', 64, 1288, '500 28px "Noto Sans KR"', '#cfe0ff'); T2(SITE.replace('https://', ''), 64, 1326, '500 24px "Noto Sans KR"', '#a9c2ff');
    if (IMG.qr) { box(870, 1180, 150, 150, 18, '#fff'); x.imageSmoothingEnabled = false; x.drawImage(IMG.qr, 880, 1190, 130, 130); }
    return c;
  }
  async function shareSheet(back) {
    const r = G.result; if (!r) return; const c = await cardCanvas(r), u = c.toDataURL('image/png'); let file = null;
    try { const bl = await new Promise(k => c.toBlob(k, 'image/png')); file = new File([bl], '퍼스트샷_결과.png', { type: 'image/png' }); } catch (e) { }
    const can = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    const text = `퍼스트샷 ${r.title} ${r.score}${r.unit}${r.stars != null ? ' ' + '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars) : ''} ${SITE}`;
    sheet(`<h2>결과 카드</h2><img class="shot" src="${u}" alt="결과 카드"><p>${can ? '「공유하기」로 카카오톡 등에 바로 보낼 수 있습니다.' : '이미지를 길게 누르거나 「저장하기」로 저장한 뒤 보내세요.'}</p>
      <div class="acts"><button class="sub" id="aBack">돌아가기</button><button class="sub" id="aSave">저장하기</button>${can ? '<button class="go" id="aShare">공유하기</button>' : '<button class="go" id="aCopy">문구 복사</button>'}</div>`);
    $('aBack').onclick = back; $('aSave').onclick = () => { const a = document.createElement('a'); a.href = u; a.download = '퍼스트샷_결과.png'; document.body.append(a); a.click(); a.remove(); };
    if (can) $('aShare').onclick = () => navigator.share({ files: [file], title: '퍼스트샷', text }).catch(() => { });
    else $('aCopy').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { } $('aCopy').textContent = ok ? '복사했어요' : '복사 안 됨'; };
  }

  /* ---------- 화면 전환 ---------- */
  function sheet(html) { $('card').innerHTML = html; $('sheet').hidden = false; $('card').scrollTop = 0; }
  function hide() { $('sheet').hidden = true; }
  $('sheet').onclick = e => { if (e.target === $('sheet') && !$('menu').hidden) hide(); };
  function toMenu() {
    hide(); coach(''); sit(''); G.ph = 'off'; G.st = null; G.ball = null; G.chal = null; ball.visible = shade.visible = false; $('hud').hidden = true; $('menu').hidden = false; song('m1'); if (music) music.volume = .6;
    const done = k => save.clear[k] ? '<em>통과</em>' : '';
    const n3 = ['ch1', 'ch2', 'ch3'].filter(k => save.clear[k]).length, wins = Object.keys(save.clear).filter(k => k.startsWith('m_') || k.startsWith('d_')).length, db = dailyBest(today().d);
    $('modes').innerHTML = `<button class="mode big p" data-m="prac"><span class="no">${ICON.prac}</span><span><b>연습</b><span>손풀기 · 1~3장</span></span>${n3 ? `<em>${n3}/3 통과</em>` : ''}</button>`
      + `<button class="mode big m" data-m="play"><span class="no">${ICON.play}</span><span><b>경기</b><span>단식 · 복식 · 투어</span></span>${wins ? `<em>승리 ${wins}</em>` : ''}</button>`
      + `<button class="mode big x" data-m="chal"><span class="no">${ICON.chal}</span><span><b>도전</b><span>오늘의 도전 · 도전 3종</span></span>${db ? `<em>오늘 ${db}점</em>` : ''}</button>`;
  }
  const ICON = {
    prac: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#fff" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.6" fill="#fff"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/></svg>',
    chal: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1 3.2 5 5.2 5 10a5 5 0 0 1-10 0c0-2.8 1.8-4 2.2-6 1 1 1.8 2 1.8 3.2 1.2-2 1.4-4.2 1-7.2z"/></svg>'
  };
  const DESC = { ch1: '깊숙한 곳을 노리는 장거리 저격', ch2: '부드럽게 떨어뜨리며 전진', ch3: '눈앞에서 벌이는 빠른 교전' };
  const item = (k, no, nm, sub, em, cls) => `<button class="mode${cls || ''}" data-k="${k}"><span class="no">${no}</span><span><b>${nm}</b><span>${sub}</span></span>${em ? `<em>${em}</em>` : ''}</button>`;
  function pracSheet() {
    sheet(`<h2>연습</h2><div class="modes cl">${item('tut', '연습', '30초 손풀기', '조준 · 소프트 · 강타 · 튄 다음 치기', save.tut ? '' : '처음이라면')}${['ch1', 'ch2', 'ch3'].map(k => item(k, CH[k].no, CH[k].name, DESC[k], save.clear[k] ? '통과' : '')).join('')}</div>
      <p>장을 차례로 통과하면 실전 경기 준비가 끝납니다. 통과할 때마다 공 궤적 색과 꾸미기가 열립니다.</p><div class="acts"><button class="go" id="aBack">닫기</button></div>`);
    $('aBack').onclick = hide; $('card').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { hide(); const k = b.dataset.k; k === 'tut' ? xBegin('tut') : begin(k); });
  }
  function playSheet() {
    const any = p => Object.keys(save.clear).some(k => k.startsWith(p));
    const S = TOUR(), nw = E.TOURS.filter(T => S.won[T.id]).length, cur = E.TOURS.find(T => S.run[T.id]);
    sheet(`<h2>경기</h2><div class="modes cl">${item('match', '실전', '11점 단식', `${rivals().map(nm).join(' · ')} 중 한 명과 1:1`, any('m_') ? '승리' : '')}${item('dbl', '복식', '2:2 복식', '파트너와 콜을 주고받으며', any('d_') ? '승리' : '')}${item('tour', '투어', '투어', '클럽대회 → 시·군대회 → 전국대회', S.notice ? '기권 처리됨' : cur ? `${cur.name} ${ROUND[S.run[cur.id].r]}` : nw ? `우승 ${nw}/3` : '')}</div>
      <p>단식과 복식 모두 서브권이 있을 때만 점수를 얻는 사이드아웃 방식입니다. 11점 단식에서는 상대가 내 습관을 읽고, 멋진 득점은 느리게 다시 보여 줍니다. 투어에서는 대회마다 새 상대가 결승에서 기다립니다.</p><div class="acts"><button class="go" id="aBack">닫기</button></div>`);
    $('aBack').onclick = hide; $('card').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { hide(); const k = b.dataset.k; k === 'match' ? pickRival() : k === 'dbl' ? dblSheet() : tourSheet(); });
  }
  /* 게임 종료: 브라우저는 사용자가 연 탭을 스크립트가 닫지 못하게 막으므로, 닫기를 시도하고 안 되면 안내한다 */
  function quitAsk() {
    sheet(`<h2>게임을 끝낼까요?</h2><p>기록은 이 기기에 저장되어 있어 다음에 이어서 할 수 있습니다.</p><div class="acts"><button class="sub" id="aBack">계속하기</button><button class="go" id="aQuit">게임 종료</button></div>`);
    $('aBack').onclick = hide; $('aQuit').onclick = bye;
  }
  function bye() {
    hide(); G.hold = false; if (G.ph !== 'off' || !$('hud').hidden) toMenu(); G.bye = true; store();
    if (music) music.pause(); if (AC && AC.state === 'running') AC.suspend();
    const n3 = ['ch1', 'ch2', 'ch3'].filter(k => save.clear[k]).length, wins = Object.keys(save.clear).filter(k => k.startsWith('m_') || k.startsWith('d_')).length, db = dailyBest(today().d);
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    $('byeIn').innerHTML = `<h2>오늘도 수고했어요!</h2><div class="big"><div><b>${n3}/3</b>통과한 장</div><div><b>${wins}</b>경기 승리</div><div><b>${db ? db + '점' : '-'}</b>오늘의 도전</div></div><p id="byeMsg">창을 닫고 있습니다…</p><div class="acts"><button class="go" id="aRe">다시 시작</button></div>`;
    $('bye').hidden = false; $('aRe').onclick = () => { $('bye').hidden = true; G.bye = false; audioOn(); toMenu(); };
    setTimeout(() => { try { window.close(); } catch (e) { } setTimeout(() => { if (!$('bye').hidden) $('byeMsg').textContent = ios && inApp ? '아이폰 홈 화면 앱은 스스로 닫히지 않습니다. 화면 아래에서 위로 밀어 앱 전환 화면에서 닫으세요.' : '이제 이 창(탭)을 닫으셔도 됩니다. 브라우저 보안상 게임이 탭을 직접 닫지 못하는 경우입니다. 소리는 껐습니다.'; }, 450); }, 700);
  }
  /* ---------- 투어: 클럽대회 → 시·군대회 → 전국대회 ---------- */
  function TOUR() { const t = save.tour || (save.tour = {}); for (const k of ['run', 'won', 'clean']) t[k] = t[k] || {}; t.title = t.title || ''; return t; }
  const ROUND = ['8강', '4강', '결승'], RKIND = ['단식', '복식', '단식'], RVOICE = ['t_qf', 't_sf', 't_final'];
  const EXTRA = { club: ['수빈', '정우', '하늘'], city: ['민호', '서연', '준혁'], nat: ['가람', '다온', '시우'] };
  const tourOf = id => E.TOURS.find(T => T.id === id);
  const tourOpen = i => i === 0 || !!TOUR().won[E.TOURS[i - 1].id];
  const nmx = k => k === 'me' ? '나' : E.RIVALS[k] ? E.RIVALS[k].name : k;
  const rivals = () => [...E.CLUB, ...E.TOURS.filter(T => TOUR().won[T.id]).map(T => T.fin)];
  function titleList() { const S = TOUR(), w = E.TOURS.filter(T => S.won[T.id]); return [...w.map(T => T.title), ...(Object.keys(S.clean).length ? ['한 번에 우승'] : []), ...(w.length === 3 ? ['투어 그랜드슬램'] : [])]; }

  /* 트로피는 그림 파일 없이 코드로 그린다. 금속 색만 바꿔 동·은·금 */
  const METAL = { 동: ['#a95a24', '#f6be8a', '#6e3510'], 은: ['#8d9ab0', '#f6f9ff', '#54617a'], 금: ['#d29a0c', '#fff2a6', '#7d5600'] };
  function drawTrophy(q, cx, cy, s, metal) {
    const M = METAL[metal], path = () => {
      q.beginPath(); q.moveTo(cx - s * .27, cy - s * .4); q.lineTo(cx + s * .27, cy - s * .4); q.bezierCurveTo(cx + s * .27, cy - s * .02, cx + s * .12, cy + s * .08, cx + s * .05, cy + s * .1);
      q.lineTo(cx + s * .05, cy + s * .24); q.lineTo(cx + s * .17, cy + s * .3); q.lineTo(cx + s * .17, cy + s * .4); q.lineTo(cx - s * .17, cy + s * .4); q.lineTo(cx - s * .17, cy + s * .3); q.lineTo(cx - s * .05, cy + s * .24); q.lineTo(cx - s * .05, cy + s * .1);
      q.bezierCurveTo(cx - s * .12, cy + s * .08, cx - s * .27, cy - s * .02, cx - s * .27, cy - s * .4); q.closePath();
    }, ears = () => { for (const k of [-1, 1]) { q.beginPath(); q.ellipse(cx + k * s * .3, cy - s * .24, s * .11, s * .13, 0, k < 0 ? Math.PI * .45 : -Math.PI * .45, k < 0 ? Math.PI * 1.55 : Math.PI * .45, k > 0); q.stroke(); } };
    q.save(); q.lineJoin = q.lineCap = 'round';
    if (!M) { q.setLineDash([s * .05, s * .045]); q.strokeStyle = '#b6c3e6'; q.lineWidth = s * .035; path(); q.stroke(); ears(); q.restore(); return; }
    const g = q.createLinearGradient(cx - s * .3, 0, cx + s * .3, 0); g.addColorStop(0, M[0]); g.addColorStop(.42, M[1]); g.addColorStop(1, M[0]);
    q.lineWidth = s * .075; q.strokeStyle = M[2]; ears(); q.lineWidth = s * .045; q.strokeStyle = M[0]; ears();
    q.fillStyle = g; q.strokeStyle = M[2]; q.lineWidth = s * .03; path(); q.fill(); q.stroke();
    q.fillStyle = '#ffffff'; q.globalAlpha = .55; q.beginPath(); q.ellipse(cx - s * .12, cy - s * .2, s * .035, s * .12, .1, 0, 7); q.fill(); q.globalAlpha = 1;
    q.fillStyle = M[2]; star5(q, cx, cy - s * .2, s * .09); q.fillStyle = M[1]; star5(q, cx, cy - s * .2, s * .055);
    q.restore();
  }
  const TCV = {};
  function trophyCv(metal, s) { const k = metal + s; if (TCV[k]) return TCV[k]; const c = document.createElement('canvas'); c.width = c.height = s; drawTrophy(c.getContext('2d'), s / 2, s / 2 + s * .03, s * .95, metal); return TCV[k] = c; }
  const trophyImg = (metal, s) => `<img class="tro" src="${trophyCv(metal, s * 2).toDataURL()}" width="${s}" height="${s}" alt="${metal ? metal + ' 트로피' : '빈 자리'}">`;

  /* 대진: 8강에서 맞붙은 두 사람이 4강에서 한 팀이 되고, 결승은 4강을 이긴 두 팀의 8강 승자끼리 단식 */
  function draw8(T, run) {
    const x = EXTRA[T.id], [a, b] = T.sf.op, R = E.seeded(run.seed), w2 = R() < .5 ? a : b, w4 = R() < .5 ? x[1] : x[2], sc = () => `${T.to}:${Math.floor(R() * (T.to - 2))}`;
    const s2 = sc(), s3 = sc(), s4 = sc(), sf2 = sc(), r = run.r, done = (n, k) => r > n ? k : '';
    const qf = [{ p: ['me', T.qf], w: done(0, 'me'), sc: run.res[0], me: 1 }, { p: [a, b], w: done(0, w2), sc: s2 }, { p: [T.fin, x[0]], w: done(0, T.fin), sc: s3 }, { p: [x[1], x[2]], w: done(0, w4), sc: s4 }];
    const sf = [{ p: ['me·' + T.qf, a + '·' + b], w: done(1, 'me·' + T.qf), sc: run.res[1], me: 1 }, { p: [T.fin + '·' + x[0], x[1] + '·' + x[2]], w: done(1, T.fin + '·' + x[0]), sc: sf2 }];
    const fin = [{ p: ['me', r >= 2 ? T.fin : '?'], w: '', sc: '', me: 1 }];
    const name = k => k.split('·').map(nmx).join('·'), cell = (m, i, rd) => `<div class="bm${m.me ? ' me' : ''}${m.me && rd === r ? ' now' : ''}">${m.p.map(k => `<span class="${m.w ? (m.w === k ? 'w' : 'l') : ''}">${name(k)}</span>`).join('<i>vs</i>')}${m.sc && m.w ? `<em>${m.sc}</em>` : m.me && rd === r ? '<em>다음</em>' : ''}</div>`;
    return `<div class="brk">${[qf, sf, fin].map((L, rd) => `<div class="br"><b>${ROUND[rd]} · ${RKIND[rd]}${rd === 1 ? ' <small>8강 상대와 한 팀</small>' : ''}</b><div class="bc">${L.map((m, i) => cell(m, i, rd)).join('')}</div></div>`).join('')}</div>`;
  }
  function tourSheet() {
    const S = TOUR(), tt = titleList();
    sheet(`<h2>투어</h2><div class="shelf">${E.TOURS.map(T => `<div>${trophyImg(S.won[T.id] ? T.trophy : '', 64)}<span>${T.name}</span></div>`).join('')}</div>
      ${S.notice ? `<p class="warn">${S.notice}</p>` : ''}<p class="ttl">내 칭호 <b>${S.title || (tt.length ? '꾸미기에서 고르세요' : '아직 없음')}</b></p>
      <div class="modes cl">${E.TOURS.map((T, i) => { const open = tourOpen(i), run = S.run[T.id], won = S.won[T.id]; return item(T.id, trophyImg(open ? T.trophy : '', 36), T.name, open ? `${T.place} · ${T.to}점 경기 · ${won ? `우승 ${won}번` : '8강 → 4강 복식 → 결승'}` : `${E.TOURS[i - 1].name}에서 우승하면 열립니다`, run ? `${ROUND[run.r]} 진행 중` : won ? '우승' : open ? '' : '잠김', open ? ' tour' : ' tour lock'); }).join('')}</div>
      <p>대회마다 8강 단식, 4강 복식, 결승 단식을 치릅니다. 지면 그 대회를 8강부터 다시 합니다. 경기가 끝날 때마다 저장되어 다음 경기부터 이어서 할 수 있지만, 경기 도중에 나가면 기권패입니다.</p>
      <div class="acts"><button class="sub" id="aBack">경기 목록</button><button class="go" id="aClose">닫기</button></div>`);
    if (S.notice) { delete S.notice; store(); } $('aBack').onclick = playSheet; $('aClose').onclick = hide;
    $('card').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const i = E.TOURS.findIndex(T => T.id === b.dataset.k); if (!tourOpen(i)) { play('aww', .3); return; } audioOn(); bracketSheet(E.TOURS[i]); });
  }
  function bracketSheet(T, head) {
    const S = TOUR(); let run = S.run[T.id];
    if (!run) { run = S.run[T.id] = { r: 0, fails: 0, seed: (Math.random() * 1e9) >>> 0, res: [] }; store(); }
    if (!head && run.r === 0) say('t_' + T.id, true);
    const nx = run.r, op = nx === 1 ? T.sf.op.map(nmx).join('·') : nx === 2 ? nmx(T.fin) : nmx(T.qf);
    sheet(`${head || `<h2>${T.name}</h2><p>${T.place} · 사이드아웃 ${T.to}점 경기, 2점 차 이상이면 이깁니다.${run.fails ? ` 재도전 ${run.fails}번째입니다.` : ''}</p>`}${draw8(T, run)}
      <p>다음 경기: <b>${ROUND[nx]} ${RKIND[nx]}</b> · ${nx === 1 ? `${nmx(T.sf.pt)}${E.josa(nmx(T.sf.pt), '과', '와')} 한 팀으로 ${op} 팀과 복식` : nx === 2 ? `${op}${E.josa(op, '과', '와')} 결승` : `${op}${E.josa(op, '과', '와')} 1:1`}</p>
      <div class="acts"><button class="sub" id="aBack">투어 화면</button><button class="go" id="aGo">${ROUND[nx]} 시작</button></div>`);
    $('aBack').onclick = tourSheet; $('aGo').onclick = () => tourGo(T);
  }
  function tourGo(T) {
    const r = TOUR().run[T.id].r; hide(); G.tourNext = { t: T.id, r };
    if (r === 1) { begin('dbl'); tourIntro(); } else begin('match', r === 2 ? T.fin : T.qf);
  }
  function tourIntro() {
    const T = tourOf(G.tour.t), r = G.tour.r, dbl = r === 1, id = dbl ? T.sf.pt : G.rival, R = E.RIVALS[id], t = document.body.classList.contains('touch'), fresh = r === 2 && !TOUR().won[T.id];
    sheet(`<div class="who"><div class="pic" id="face"></div><div><h2>${T.name} · ${ROUND[r]}</h2><p><b>${dbl ? `파트너 ${R.name}` : R.title}</b><br>“${dbl ? '같이 올라가요. 가운데 공은 콜로 정해요!' : R.line}”</p><p>${dbl ? `상대는 ${T.sf.op.map(nmx).join('와 ')}입니다.` : R.note + '.'}</p></div></div>
      <p>${dbl ? `4강은 복식입니다. 8강에서 겨룬 ${R.name}${E.josa(R.name, '이', '가')} 파트너로 합류했습니다. ` : ''}서브권이 있을 때만 점수를 얻는 사이드아웃 방식으로, ${T.to}점을 먼저 따고 2점 차 이상이면 이깁니다.${fresh ? ` 처음 만나는 상대입니다.` : ''}${id === 'jia' ? ` 지아의 로브가 머리 위로 넘어오면 뒤로 물러나 튄 다음 ${t ? '소프트' : '오른쪽 클릭 소프트'}로 받으세요.` : id === 'doyun' ? ' 도윤은 습관을 빨리 읽습니다. 강타와 소프트, 좌우를 섞어 치세요.' : id === 'manseok' ? ' 만석의 딩크는 낮게 깔려 타이밍이 빠듯합니다. 빠른 강타로 흔들어 보세요.' : ''}</p>
      ${dbl ? `<div class="keys"><div><b>${t ? '마이 볼 · 유어 볼 버튼' : 'Q 마이 볼 · E 유어 볼'}</b>가운데 공을 콜로 정합니다</div></div>` : ''}
      <div class="acts"><button class="sub" id="aBack">대진표</button><button class="go" id="aGo">시작</button></div>`);
    facePic($('face'), id, dbl ? 6 : 0); say(RVOICE[r], true);
    if (!dbl && SND['v_' + id + '_hi']) setTimeout(() => { if (!$('sheet').hidden && $('face')) say(id + '_hi', true); }, 1500);
    $('aBack').onclick = () => { toMenu(); bracketSheet(T); };
    $('aGo').onclick = () => { const run = TOUR().run[T.id]; if (run) { run.live = 1; store(); } hide(); audioOn(); if (dbl) return startDbl(); play('whistle', .5); G.ph = 'wait'; G.until = G.now + .7; };
  }
  /* 기권: 진 것과 같이 처리해 그 대회를 8강부터 다시 한다 */
  function lose(run) { delete run.live; run.r = 0; run.res = []; run.fails++; run.seed = (Math.random() * 1e9) >>> 0; }
  function forfeit(then) {
    const S = TOUR(), T = tourOf(G.tour.t), run = S.run[T.id], r = G.tour.r; if (run && run.live) { lose(run); store(); }
    G.tour = null; hide(); G.hold = false; toMenu();
    if (then === 'bye') return bye();
    bracketSheet(T, `<h2>기권패</h2><p>${T.name} ${ROUND[r]}에서 기권해 8강부터 다시 합니다. 재도전 ${run ? run.fails : 1}번째입니다.</p>`);
  }
  /* 창을 닫거나 앱이 꺼져 경기가 끝나지 않은 채 남은 기록은 다음 실행 때 기권패로 처리한다 */
  function staleForfeit() {
    const S = TOUR(); for (const T of E.TOURS) { const run = S.run[T.id]; if (run && run.live) { S.notice = `지난번 ${T.name} ${ROUND[run.r]} 경기를 끝내지 못해 기권패로 처리했습니다. 8강부터 다시 합니다.`; lose(run); store(); } }
  }
  function tourAfter(win) {
    const S = TOUR(), T = tourOf(G.tour.t), run = S.run[T.id] || { r: G.tour.r, fails: 0, seed: 1, res: [] }, r = G.tour.r, dbl = G.mode === 'dbl';
    const res = dbl ? `${G.m.us}:${G.m.them}` : `${G.me}:${G.op}`, s = G.stat, pf = Math.round(100 * s.perfect / Math.max(1, s.hit)), champ = win && r === 2;
    let gift = '';
    delete run.live;
    if (win) { run.res[r] = res; run.r = r + 1; }
    else lose(run);
    if (champ) {
      delete S.run[T.id]; S.won[T.id] = (S.won[T.id] || 0) + 1; const first = S.won[T.id] === 1;
      if (!run.fails) S.clean[T.id] = 1; if (first && !S.title) S.title = T.title;
      const ns = newSkins(); if (ns.length) gift = `새 꾸미기: ${ns.join(', ')}.`;
      if (first && T.trail && save.trail !== 5) gift += ' 꾸미기에서 불꽃 궤적을 고를 수 있습니다.';
    } else S.run[T.id] = run;
    store();
    G.result = { title: champ ? `${T.name} 우승` : `${T.name} · ${ROUND[r]} ${RKIND[r]}`, sub: `${champ ? (run.fails ? `재도전 ${run.fails}번 끝에 우승` : '한 번에 우승') : win ? '승리' : '탈락'} · 난이도 ${E.LEVELS[save.level].name}`, score: res, unit: '', stars: null, trophy: champ ? T.trophy : '', badge: S.title,
      rows: [['완벽한 타격', pf + '%'], ['최다 연속 타격', s.best], ['상대', dbl ? T.sf.op.map(nmx).join('·') : nmx(G.rival)]] };
    const stats = `<div class="big"><div><b>${res}</b>점수</div><div><b>${pf}%</b>완벽한 타격</div><div><b>${s.best}</b>최다 연속 타격</div></div>`;
    let show;
    if (champ) {
      song('m5'); say('t_champ', true); if (SND['v_' + T.fin + '_bye']) setTimeout(() => say(T.fin + '_bye', true), 2600);
      const fin = E.RIVALS[T.fin], titles = titleList();
      show = () => { sheet(`<div class="cer">${trophyImg(T.trophy, 150)}<h2>${T.name} 우승!</h2><p>${T.trophy} 트로피와 칭호 「${T.title}」를 얻었습니다.${S.clean[T.id] && !run.fails ? ' 재도전 없이 우승해 「한 번에 우승」 칭호도 얻었습니다.' : ''}${titles.includes('투어 그랜드슬램') && T.id === 'nat' ? ' 세 대회를 모두 우승해 「투어 그랜드슬램」입니다!' : ''}</p></div>${stats}
        <p>${fin.name}: “${fin.lose}” ${gift} ${E.TOURS.indexOf(T) < 2 && S.won[T.id] === 1 ? `이제 ${E.TOURS[E.TOURS.indexOf(T) + 1].name}가 열렸고, ${fin.name}${E.josa(fin.name, '과', '와')}는 실전 경기에서도 겨룰 수 있습니다.` : S.won[T.id] === 1 ? `${fin.name}${E.josa(fin.name, '과', '와')}는 실전 경기에서도 겨룰 수 있습니다.` : ''}</p>
        <div class="mini"><button id="aCard">결과 카드 만들기</button></div><div class="acts"><button class="sub" id="aBack">메뉴</button><button class="go" id="aTour">투어 화면</button></div>`);
        $('aBack').onclick = toMenu; $('aTour').onclick = () => { toMenu(); tourSheet(); }; $('aCard').onclick = () => shareSheet(show); };
    } else if (win) {
      say('win', true);
      show = () => { bracketSheet(T, `<h2>${ROUND[r]} 승리!</h2>${stats}`); $('aBack').textContent = '메뉴'; $('aBack').onclick = toMenu;
        const a = document.createElement('div'); a.className = 'mini'; a.innerHTML = '<button id="aCard">결과 카드 만들기</button>'; $('card').querySelector('.acts').before(a); $('aCard').onclick = () => shareSheet(show); };
    } else {
      setTimeout(() => say('t_out', true), 700);
      show = () => { sheet(`<h2>아쉽게 탈락</h2>${stats}<p>${T.name} ${ROUND[r]}에서 졌습니다. 8강부터 다시 도전합니다. ${dbl ? '복식에서는 가운데 공을 콜로 먼저 정하면 실수가 줄어듭니다.' : G.rival === 'jia' ? '지아의 로브는 물러나 튄 다음 소프트로 받고, 몸쪽 강타로 흔들어 보세요.' : G.rival === 'doyun' ? '도윤은 습관을 빨리 읽습니다. 강타와 소프트, 좌우를 섞어 보세요.' : G.rival === 'manseok' ? '만석은 빠른 강타에 약합니다. 낮은 딩크를 참다가 조금이라도 뜬 공을 노리세요.' : '상대의 준비 동작을 보고 패들을 먼저 바꿔 보세요.'}${readSummary()}</p>
        <div class="mini"><button id="aCard">결과 카드 만들기</button></div><div class="acts"><button class="sub" id="aBack">투어 화면</button><button class="go" id="aRe">8강부터 다시</button></div>`);
        $('aBack').onclick = () => { toMenu(); tourSheet(); }; $('aRe').onclick = () => { toMenu(); bracketSheet(T); }; $('aCard').onclick = () => shareSheet(show); };
    }
    setTimeout(show, 900);
  }
  function pickRival() {
    sheet(`<h2>누구와 겨룰까요?</h2>${rivals().map(k => E.RIVALS[k]).map(r => `<button class="mode" data-r="${r.id}" style="grid-template-columns:84px 1fr auto;box-shadow:none;background:#e9effd"><span class="pic" data-f="${r.id}" style="height:84px;border-radius:12px;background-color:#bfe4ff;background-repeat:no-repeat"></span><span><b>${r.title}</b><span>${r.note}. 주 패들은 ${E.paddle(r.main).name}입니다.</span></span>${save.clear['m_' + r.id] ? '<em>승리</em>' : ''}</button>`).join('')}${rivals().length < 6 ? '<p>투어 결승에서 이긴 상대는 여기서도 겨룰 수 있습니다.</p>' : ''}<div class="acts"><button class="sub" id="aBack">메뉴</button></div>`);
    document.querySelectorAll('[data-f]').forEach(e => facePic(e, e.dataset.f, 0)); $('aBack').onclick = toMenu;
    $('card').querySelectorAll('[data-r]').forEach(e => e.onclick = () => { hide(); begin('match', e.dataset.r); });
  }
  function padSheet() {
    const n = s => E.SIT[s], pc = v => Math.round(v * 240);
    sheet(`<h2>패들 4종</h2><p>강점과 약점이 두 개씩이고, 어느 한 자루도 전체 승률에서 앞서지 않도록 맞췄습니다. 숫자는 타이밍 여유가 늘거나 주는 비율입니다.</p>
      <table class="pt"><tr><th>패들</th><th>강점</th><th>약점</th></tr>${E.PADDLES.map(p => `<tr><td><span style="display:flex;gap:8px;align-items:center">${padIcon(p).replace('<svg', '<svg width="24" height="34" style="flex:none"')}<b>${p.name}</b></span>${p.line}</td><td class="g">${p.best.map(s => `${n(s)} +${pc(E.TUNE[s].b)}%`).join('<br>')}</td><td class="r">${p.weak.map(s => `${n(s)} −${pc(E.TUNE[s].w)}%`).join('<br>')}</td></tr>`).join('')}</table>
      <p>딩크, 뜬 공 마무리, 로브는 네 자루가 같고, 어니는 먼 공 커트 수치를 따릅니다. 복식은 상황 비율이 달라 숫자를 따로 맞췄습니다. 랠리 중에는 두 번까지 바꿀 수 있고, 상대가 치기 전에 바꾸면 불이익이 없습니다.</p>
      <p class="warn">※ 패들 이름은 실제 제품에서 따왔지만, 표의 강점·약점은 게임용 수치이며 실제 제품 성능과 무관합니다.</p>
      <div class="acts"><button class="go" id="aBack">닫기</button></div>`);
    $('aBack').onclick = hide;
  }
  const LVINFO = {
    easy: '쉬움: 공이 실제의 58% 속도로 느리고 맞히는 폭이 넓습니다. 공 종류, 추천 패들, 튈 자리, 「지금!」 표시가 모두 나오고, 튀기 전에 쳐도 경고만 합니다.',
    normal: '보통: 공이 74% 속도로 빨라지고 맞히는 폭이 좁아집니다. 공 종류와 패들 강점·약점은 보이지만 추천 패들과 「지금!」 표시는 없고, 튀기 전에 치면 실점합니다.',
    hard: '어려움: 실제에 가까운 94% 속도에 맞히는 폭이 가장 좁고 도움말이 없습니다. 상대가 정면 강타를 거의 다 받아내니 옆과 치킨윙을 노리세요.'
  };
  function setSheet() {
    const seg = (id, t, o, v) => `<div class="opt"><b>${t}</b><div class="seg" id="${id}">${o.map(([k, n]) => `<button data-v="${k}" class="${String(k) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div></div>`, oo = [[true, '켜기'], [false, '끄기']], un = unlocked();
    sheet(`<h2>설정</h2>${seg('sLevel', '난이도', [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']], save.level)}<p class="lv" id="lvInfo">${LVINFO[save.level]}</p>${seg('sHint', '공 종류와 추천 패들 알림', oo, save.hint)}${seg('sCoach', '실점 뒤 한 줄 코칭', oo, save.coach)}${seg('sReplay', '멋진 득점 다시 보기', oo, save.replay)}${seg('sOne', '휴대폰 버튼 조작', [[false, '누르면 바로 치기'], [true, '누른 채 밀어 조준, 떼면 치기']], save.oneHand)}${seg('sMusic', '배경음악', oo, save.music)}${seg('sSfx', '효과음', oo, save.sfx)}${seg('sVoice', '코치 음성', oo, save.voice)}
      ${canApp ? '<div class="mini"><button id="aApp">휴대폰 앱으로 설치</button></div>' : ''}<p>패들 무늬, 코트 색, 공 궤적 색은 메뉴의 「꾸미기」에서 바꿉니다. 그림, 음악, 음성은 AI로 만들었습니다.</p><div class="acts"><button class="sub" id="aTut">손풀기 다시 하기</button><button class="go" id="aBack">닫기</button></div>`);
    const map = { sLevel: 'level', sHint: 'hint', sCoach: 'coach', sReplay: 'replay', sOne: 'oneHand', sMusic: 'music', sSfx: 'sfx', sVoice: 'voice' };
    for (const id in map) $(id).onclick = e => { const v = e.target.dataset.v; if (v === undefined) return; save[map[id]] = v === 'true' ? true : v === 'false' ? false : v; store(); for (const b of $(id).children) b.classList.toggle('on', b === e.target); audioOn(); if (id === 'sMusic' && music) save.music ? music.play().catch(() => { }) : music.pause(); if (id === 'sLevel') $('lvInfo').textContent = LVINFO[save.level]; };
    $('aBack').onclick = hide; $('aTut').onclick = () => { hide(); xBegin('tut'); }; if ($('aApp')) $('aApp').onclick = () => appInstall();
  }
  $('modes').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; audioOn(); const m = b.dataset.m, go = () => m === 'prac' ? pracSheet() : m === 'play' ? playSheet() : chalSheet(); if (!save.tut) return firstRun(go); go(); };
  $('bPad').onclick = () => { audioOn(); padSheet(); }; $('bSkin').onclick = () => { audioOn(); skinSheet(); }; $('bQuit').onclick = () => { audioOn(); quitAsk(); }; $('bSet').onclick = () => { audioOn(); setSheet(); };
  /* 휴대폰 홈 화면 설치 (깃허브 주소로 열었을 때만) */
  let ask = null, canApp = false; const inApp = matchMedia('(display-mode:standalone)').matches || matchMedia('(display-mode:fullscreen)').matches || navigator.standalone;
  const IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (window.PWA && !inApp) { canApp = true; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); addEventListener('appinstalled', () => { canApp = false; $('iosTip').hidden = true; }); }
  if (canApp && IOS) { $('iosTip').hidden = false; $('iosTip').onclick = () => { audioOn(); appInstall(); }; }
  {
    var appInstall = async () => {
      if (ask) { const a = ask; ask = null; a.prompt(); await a.userChoice.catch(() => { }); return; }
      const ua = navigator.userAgent, kakao = /kakaotalk/i.test(ua), inapp = kakao || /naver|instagram|fban|fbav|line\/|daumapps|band\/|everytimeapp|kakaostory/i.test(ua), other = /crios|fxios|edgios/i.test(ua);
      const dots = '<i class="ico"><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg></i>', shr = '<i class="ico"><svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"/></svg></i>', plus = '<i class="ico"><svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg></i>';
      let body;
      if (inapp) body = `<p class="warn">지금은 ${kakao ? '카카오톡' : '다른 앱'} 안에서 열린 창이라 「홈 화면에 추가」를 할 수 없습니다. ${IOS ? '사파리' : '크롬'}로 다시 열어 주세요.</p>${kakao ? `<div class="mini"><button id="aExt">${IOS ? '사파리' : '기본 브라우저'}로 열기</button></div>` : `<p>화면 아래나 위의 ${dots} 메뉴에서 「${IOS ? 'Safari로 열기' : '다른 브라우저로 열기'}」를 누릅니다.</p>`}`;
      else if (IOS && other) body = `<ol class="steps"><li>주소창 오른쪽의 ${shr} 공유 버튼을 누릅니다.</li><li>목록에서 ${plus} 「홈 화면에 추가」를 누릅니다.</li><li>오른쪽 위 「추가」를 누릅니다.</li></ol><p>메뉴에 없으면 사파리로 열어 같은 방법으로 추가하세요.</p>`;
      else if (IOS) body = `<ol class="steps"><li>화면 아래 주소창 옆 ${dots} 버튼을 누릅니다. ${shr} 공유 버튼이 바로 보이면 그 버튼을 누르고 3번으로 넘어갑니다.</li><li>「공유」를 누릅니다.</li><li>목록을 아래로 내려 ${plus} 「홈 화면에 추가」를 누릅니다. 안 보이면 맨 아래 「동작 편집」에서 꺼내 둘 수 있습니다.</li><li>「웹 앱으로 열기」가 켜져 있는지 보고 오른쪽 위 「추가」를 누릅니다.</li></ol>`;
      else body = `<ol class="steps"><li>오른쪽 위 ⋮ 메뉴를 누릅니다.</li><li>「앱 설치」나 「홈 화면에 추가」를 누릅니다.</li></ol>`;
      sheet(`<h2>${IOS ? '아이폰 홈 화면에 추가' : '휴대폰 앱으로 설치'}</h2>${body}<p>${IOS ? '홈 화면에 생긴 퍼스트샷 아이콘으로 열면 주소창 없이 전체 화면으로 실행되어, 버튼과 글자가 화면에 맞게 보입니다.' : '설치하면 주소창 없이 전체 화면으로 열립니다.'} 한 번 실행한 뒤에는 인터넷 없이도 할 수 있습니다.</p><div class="acts"><button class="go" id="aBack">닫기</button></div>`);
      $('aBack').onclick = hide; if ($('aExt')) $('aExt').onclick = () => { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href.split('#')[0]); };
    };
  }
  function pause() {
    if (G.ph === 'off' || !$('sheet').hidden) return; G.hold = true; const tr = G.tour && (TOUR().run[G.tour.t] || {}).live;
    sheet(`<h2>잠시 멈춤</h2><p>${G.tour ? `${tourOf(G.tour.t).name} ${ROUND[G.tour.r]}` : CH[G.mode] ? CH[G.mode].name : ''} 진행 중입니다.</p>${tr ? '<p class="warn">지금 나가면 기권패로 처리되어 이 대회를 8강부터 다시 합니다.</p>' : ''}<div class="acts"><button class="sub" id="aBack">${tr ? '기권하고 메뉴로' : '메뉴로'}</button><button class="sub" id="aQuit">${tr ? '기권하고 종료' : '게임 종료'}</button><button class="go" id="aGo">계속하기</button></div>`);
    $('aBack').onclick = () => { G.hold = false; tr ? forfeit() : toMenu(); }; $('aQuit').onclick = () => { G.hold = false; tr ? forfeit('bye') : bye(); }; $('aGo').onclick = () => { hide(); G.hold = false; };
  }
  $('quit').onclick = pause; $('zone').onclick = zone;

  /* ---------- 조작 ---------- */
  const touchMode = v => document.body.classList.toggle('touch', v);
  if (matchMedia('(pointer:coarse)').matches) touchMode(true);
  let drag = null;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { if (!$('hud').hidden) { G.aim.x = e.clientX / W; G.aim.y = e.clientY / H; } }
    else if (drag && drag.id === e.pointerId) { G.aim.x = clamp(G.aim.x + (e.clientX - drag.x) / W * 1.7, .04, .96); G.aim.y = clamp(G.aim.y + (e.clientY - drag.y) / H * (W < H ? .7 : 1.5), .2, .75); drag.x = e.clientX; drag.y = e.clientY; }
  });
  const stage = e => e.target === cv || e.target === ov || e.target.id === 'hud';
  addEventListener('pointerdown', e => {
    if (G.ph === 'replay' && stage(e)) { if (G.rep) G.rep.skip = true; return; }
    if (e.pointerType !== 'mouse') { touchMode(true); if (stage(e)) drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    touchMode(false); if (!stage(e) || !$('sheet').hidden) return; e.preventDefault(); if (e.button === 2) press('soft'); else if (e.button === 0) press('hard');
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (hold && hold.id === e.pointerId) { const k = hold.kind; hold.el.classList.remove('held'); hold = null; if (e.type === 'pointerup') press(k); } if (drag && drag.id === e.pointerId) drag = null; });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { if (!$('hud').hidden && $('sheet').hidden) cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true });
  let hold = null;
  const holdDown = (kind, e) => { e.preventDefault(); if (G.ph === 'replay' || !save.oneHand || e.pointerType === 'mouse') return press(kind); hold = { id: e.pointerId, kind, el: e.currentTarget }; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; e.currentTarget.classList.add('held'); };
  $('bHard').onpointerdown = e => holdDown('hard', e); $('bSoft').onpointerdown = e => holdDown('soft', e); $('bLob').onpointerdown = e => holdDown('lob', e);
  $('cMe').onpointerdown = e => { e.preventDefault(); call('me'); }; $('cPt').onpointerdown = e => { e.preventDefault(); call('pt'); };
  $('pads').onpointerdown = e => { const b = e.target.closest('[data-p]'); if (b) { e.preventDefault(); e.stopPropagation(); swap(b.dataset.p); } };
  addEventListener('keydown', e => {
    if (e.repeat || $('hud').hidden) return; if (!$('sheet').hidden) { if (e.key === 'Enter' && $('aGo')) { e.preventDefault(); $('aGo').click(); } return; }
    const k = e.key.toLowerCase(); if (k >= '1' && k <= '4') swap(E.PADDLES[+k - 1].id); else if (k === 'd' || k === 'ㅇ' || e.code === 'Space') { e.preventDefault(); press('hard'); } else if (k === 'a' || k === 'ㅁ') press('soft'); else if (k === 'w' || k === 'ㅈ') press('lob'); else if (k === 'q' || k === 'ㅂ') call('me'); else if (k === 'e' || k === 'ㄷ') call('pt'); else if (k === 'shift') zone(); else if (k === 'escape') pause();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (music) music.pause(); } else if (music && save.music && AC && !G.bye) music.play().catch(() => { }); });

  /* ---------- 시작 ---------- */
  let last = 0; G.real = 0;
  function loop(ts) { const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; if (!G.manual) { if (!G.hold && $('menu').hidden && ($('sheet').hidden || G.ph === 'off')) step(dt); } requestAnimationFrame(loop); }
  G.dbgP = () => { const p = aimPoint(); return [+p.x.toFixed(2), +p.z.toFixed(2)]; }; G.mk = () => ({ s: mSoft.position, v: mSoft.visible, t: tgtO.position, tv: tgtO.visible }); G.bye = false; G.byeFn = bye; G.pracSheet = pracSheet; G.playSheet = playSheet; G.xBegin = xBegin; G.chalSheet = chalSheet; G.shareSheet = shareSheet; G.cardCanvas = cardCanvas; G.step = step; G.press = press; G.swap = swap; G.begin = begin; G.rv = rv; G.cam = cam; G.hide = hide; G.proj = proj; G.call = call; G.startDbl = startDbl; G.dblSheet = dblSheet; G.save = save; G.tourSheet = tourSheet; G.finish = finish; G.bracketSheet = bracketSheet; G.tourGo = tourGo; G.TOUR = TOUR; G.trophyCv = trophyCv; G.skinSheet = skinSheet;
  (async () => {
    const jobs = [...pics.map(n => () => loadImg(n)), ...sfx.map(n => () => loadBuf(n, n + '.mp3')), ...voices.map(n => () => loadBuf('v_' + n, 'v_' + n + '.mp3').catch(e => { if (!/^(t_|manseok|jia|doyun)/.test(n)) throw e; }))]; let n = 0;
    const bar = $('bar').firstElementChild;
    await Promise.all(jobs.map(j => j().catch(e => { if (/webp|_m\.png/.test(e.message)) throw e; }).then(() => { n++; bar.style.width = 100 * n / jobs.length + '%'; })));
    size(); buildWorld(); buildBall(); buildOpp(); buildHands(); theme('bg1'); setRival('taeho'); pose('ready'); camSnap(0);
    $('menu').style.backgroundImage = `url("${url('title.webp')}")`; $('load').hidden = true; if (!save.seen) { save.seen = [...owned()]; store(); } staleForfeit(); toMenu(); requestAnimationFrame(loop); G.ready = true;
  })().catch(e => { $('loadt').textContent = '그림을 불러오지 못했습니다. 새로 고침해 주세요. (' + e.message + ')'; });
})();
