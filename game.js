/* 퍼스트샷 화면·조작·소리·진행. 규칙은 engine.js의 PB에 있다. */
(() => {
  const E = PB, T = THREE, $ = id => document.getElementById(id);
  const clamp = E.clamp, lerp = (a, b, k) => a + (b - a) * k;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---------- 저장 ---------- */
  const save = Object.assign({ level: 'easy', music: true, sfx: true, voice: true, hint: true, clear: {}, trail: 0 }, (() => { try { return JSON.parse(localStorage.getItem('firstshot') || '{}'); } catch (e) { return {}; } })());
  const store = () => { try { localStorage.setItem('firstshot', JSON.stringify(save)); } catch (e) { } };

  /* ---------- 자료 ---------- */
  const url = n => (window.ASSETS && ASSETS[n]) || 'assets/' + n;
  const IMG = {}, BUF = {}, SND = {};
  const pics = ['bg1.webp', 'bg2.webp', 'bg3.webp', 'title.webp', 'taeho.webp', 'taeho_m.png', 'eunju.webp', 'eunju_m.png', 'rina.webp', 'rina_m.png', 'hand.webp', 'hand_m.png', 'handL.webp', 'handL_m.png', 'taehoB.webp', 'taehoB_m.png', 'eunjuB.webp', 'eunjuB_m.png', 'rinaB.webp', 'rinaB_m.png'];
  const sfx = ['hard', 'soft', 'bounce', 'net', 'whoosh', 'swap', 'cheer', 'aww', 'whistle', 'fanfare'];
  const voices = ['ch1', 'ch1r', 'ch2', 'ch3', 'match', 'deep', 'pop', 'letout', 'net', 'long', 'missed', 'bounce', 'kitchen', 'perfect', 'advance', 'reached', 'win', 'lose', 'clear', 'mp', 'hip', 'dbl', 'second', 'soUs', 'soThem', 'me_mine', 'me_yours', ...['taeho', 'eunju', 'rina'].flatMap(n => ['mine', 'yours', 'out', 'nice', 'ok'].map(k => n + '_' + k))];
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
  function size() {
    W = innerWidth; H = innerHeight; DPR = Math.min(devicePixelRatio || 1, 2);
    R3.setPixelRatio(DPR); R3.setSize(W, H, false); ov.width = W * DPR; ov.height = H * DPR; cam.aspect = W / H; cam.updateProjectionMatrix();
  }
  addEventListener('resize', size);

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
    const t = THEMES[n]; if (!t || G.theme === n) return; G.theme = n;
    const im = IMG[t.img], h = 24 * 2.27 * im.height / im.width;
    back.geometry.dispose(); back.geometry = new T.CylinderGeometry(24, 24, h, 48, 1, true, Math.PI - 1.135, 2.27);
    back.position.y = h * (t.line - .5); if (back.material.map) back.material.map.dispose();
    back.material.map = tex(im); back.material.needsUpdate = true;
    const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), gr = q.createRadialGradient(128, 128, 20, 128, 128, 82); gr.addColorStop(0, t.near); gr.addColorStop(1, t.far); q.fillStyle = gr; q.fillRect(0, 0, 256, 256);
    ground.material.map = new T.CanvasTexture(c); ground.material.needsUpdate = true;
    apron.material.color.set(t.apron); court.material.color.set(t.court); kitA.material.color.set(t.kit); kitB.material.color.set(t.kit); R3.setClearColor(t.sky);
  }

  /* 공 */
  let ball, ballIn, shade, trail = [], landRing, mSoft, mHard, hipDot, bSoft, bHard;
  const ringMesh = (r0, r1, c, op) => { const m = new T.Mesh(new T.RingGeometry(r0, r1, 40), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .012; m.renderOrder = 2; scene.add(m); return m; };
  const TRAILS = ['#ffffff', '#8fe3ff', '#ffb35c', '#ff8fd0', '#ffe14d'];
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
    for (const m of [landRing, mSoft, mHard, hipDot]) m.visible = false;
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
      q.restore(); q.globalAlpha = .18; q.fillStyle = '#fff'; q.beginPath(); q.moveTo(w * .1, 0); q.lineTo(w * .3, 0); q.lineTo(w * .62, h * .7); q.lineTo(w * .44, h * .7); q.fill(); q.globalAlpha = 1;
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
    match: { name: '실전 경기', no: '실전', song: 'm4', goal: '11점을 먼저 따고 2점 차 이상이면 이깁니다.', tip: '랠리 중 교체는 두 번까지입니다. 상대의 준비 동작을 보고 미리 바꾸세요.' }
  };
  const RBG = { taeho: ['bg1', 'm2'], eunju: ['bg2', 'm3'], rina: ['bg3', 'm4'] };

  function begin(mode, rival) {
    const c = CH[mode]; rival = rival || c.rival; E.dbl = mode === 'dbl'; document.body.classList.toggle('dbl', E.dbl); if (E.dbl) return beginDbl();
    Object.assign(G, { mode, rival, me: 0, op: 0, pips: [], server: E.random() < .5 ? 'me' : 'op', focus: 0, slow: 0, ph: 'off', over: null, stat: { hit: 0, perfect: 0, use: {}, best: 0, early: 0, late: 0 } });
    theme(mode === 'match' ? RBG[rival][0] : c.bg); song(mode === 'match' ? RBG[rival][1] : c.song); setRival(rival);
    $('menu').hidden = true; $('hud').hidden = false; hudScore(); hudPads(); $('msg').className = ''; $('sit').className = '';
    G.pad = mode === 'ch1' ? 'jb' : mode === 'ch2' ? 'jb' : 'j2';
    rv.x = rv.tx = 0; rv.z = rv.tz = mode === 'ch3' ? -2.5 : -6.6; pose('ready'); camSnap(mode === 'ch3' ? 2 : 0);
    intro();
  }
  function intro() {
    const c = CH[G.mode], r = E.RIVALS[G.rival], t = document.body.classList.contains('touch');
    sheet(`<div class="who"><div class="pic" id="face"></div><div><h2>${c.no === '실전' ? '실전 경기' : c.no + ' ' + c.name}</h2><p><b>${r.title}</b><br>“${r.line}”</p><p>${r.note}.</p></div></div>
      <p>${c.goal} ${c.tip}</p>
      <div class="keys">${t ? `<div><b>조준</b>화면을 밀면 표적이 움직입니다</div><div><b>소프트 · 강타</b>원이 노란 띠에 들어오면 누릅니다</div><div><b>패들 교체</b>아래 패들을 누릅니다</div>`
        : `<div><b>마우스</b>조준. 파란 원은 소프트, 주황 원은 강타가 떨어질 곳입니다</div><div><b>왼쪽 클릭 강타 · 오른쪽 클릭 소프트</b>원이 노란 띠에 들어오면 누릅니다</div><div><b>숫자 1~4 · 휠</b>패들 교체</div>`}</div>
      <div class="acts"><button class="sub" id="aBack">메뉴</button><button class="go" id="aGo">시작</button></div>`);
    facePic($('face'), G.rival, G.mode === 'match' ? 6 : 0);
    $('aBack').onclick = toMenu; $('aGo').onclick = () => { hide(); audioOn(); play('whistle', .5); say(G.mode === 'ch1' ? 'ch1' : G.mode, true); G.ph = 'wait'; G.until = G.now + .7; };
  }
  function facePic(el, id, i) { const s = el.clientHeight / 512 * 2.1; el.style.backgroundImage = `url("${url(id + '.webp')}")`; el.style.backgroundSize = `${2048 * s}px ${1024 * s}px`; el.style.backgroundPosition = `${-((i % 4) * 512 + 256) * s + el.clientWidth / 2}px ${-((i > 3 ? 512 : 0) + (i === 6 ? 10 : 62)) * s}px`; }

  function nextRally() {
    G.ball = null; G.over = null; G.swaps = 2; G.swapAt = -9; G.slow = 0; G.lock = 0; G.rally = 0; G.tele = false; ball.visible = false;
    for (const m of trail) m.material.opacity = 0;
    if (G.mode === 'dbl') return nextDbl();
    let mode = G.mode, opt = {};
    if (mode === 'ch1') { const i = G.pips.length; mode = i < 5 ? 'ch1s' : 'ch1r'; opt = { server: i < 5 ? 'me' : 'op', even: i % 2 === 0 }; if (i === 5) say('ch1r', true); }
    else if (mode === 'match') opt = { server: G.server, even: (G.server === 'me' ? G.me : G.op) % 2 === 0 };
    const st = G.st = E.start(mode, G.rival, save.level, opt);
    rv.tx = st.ox; rv.tz = st.oz !== undefined ? st.oz : st.await ? -6.6 : st.opServe ? -6.95 : -E.PZ[st.opos];
    if (Math.abs(rv.z - rv.tz) > 3) rv.z = rv.tz;
    hudSwaps(); flash('');
    if (st.await === 'serve') { G.ph = 'serve'; G.t0 = G.now; pose('ready'); sit('내 서브 · 노란 구역에서 멈추세요', '#14224a'); }
    else { G.ph = 'ready'; G.until = G.now + (st.opServe ? 1.5 : 1.1); pose(st.opServe ? 'serve' : st.inc.pose === 'hit' ? 'windup' : 'soft'); tell(st.inc); }
    hudPads(); hudPhase();
  }

  /* 상대가 보낼 공 알리기 */
  const CALL = {
    serve: ['상대 서브 · 튄 다음 리턴', '#14224a'], return: ['서드샷 · 튄 다음 치세요', '#14224a'], feet: ['발밑 공 · 소프트로 리셋', '#0d7fa8'], smash: ['강타가 옵니다 · 소프트로 리셋', '#d23a4e'],
    dink: ['딩크 · 튄 다음 소프트', '#0d7fa8'], wide: ['먼 공 · 커트', '#7a3fd0'], fast: ['빠른 발리전', '#d23a4e'], body: ['몸쪽 공', '#d23a4e'], popup: ['뜬 공 · 강타로 마무리', '#c65a00']
  };
  const hints = () => save.hint ? (G.st ? G.st.lv.hint : 0) : 0;
  function tell(b) { if (b.who) return tellDbl(b); if (hints()) { const c = CALL[b.type]; sit(c[0], c[1]); } else sit(''); G.told = b; hudPads(); if (b.type === 'popup') say('pop'); }
  function launch() { const st = G.st, b = st.inc; if (st.dbl) return launchDbl(); G.ph = 'in'; G.ball = b; G.t0 = G.now; G.bounced = false; G.lock = 0; if (b.type === 'serve' || b.type === 'return') play('hard', .5); pose(b.hard || b.pose === 'hit' || b.type === 'return' ? 'hit' : b.pose === 'serve' ? 'serve' : 'soft'); if (st.oppRuns) { rv.tz = -2.5; st.oppRuns = false; } hudSwaps(); }

  /* ---------- 내 타격 ---------- */
  function aimPoint() {
    const v = new T.Vector3(G.aim.x * 2 - 1, 1 - G.aim.y * 2, .5).unproject(cam).sub(cam.position).normalize();
    let z = -6.4, x; const k = v.y < -.005 ? -cam.position.y / v.y : 99, pz = cam.position.z + v.z * k;
    z = clamp(pz, -6.4, -.5); x = cam.position.x + v.x / Math.max(.05, -v.z) * (cam.position.z - z);
    return { x: clamp(x, -3.4, 3.4), z };
  }
  function aims() {
    const p = aimPoint(), st = G.st;
    if (st && st.await === 'serve') { const sd = st.px >= 0 ? -1 : 1; return { serve: clamp((p.x - sd * 1.5) / 1.35, -1, 1), sx: sd * 1.5 + clamp((p.x - sd * 1.5) / 1.35, -1, 1) * 1.35 }; }
    return { soft: { ax: clamp(p.x / 2.75, -1, 1), ad: clamp((-p.z - .65) / 1.2, 0, 1) }, hard: { ax: clamp(p.x / 2.85, -1, 1), ad: clamp((-p.z - 3) / 3.1, 0, 1) } };
  }
  function press(kind) {
    audioOn(); if (!G.st) return;
    if (G.ph === 'serve') return doServe();
    if (G.ph === 'pin') { if (G.now > (G.ptMsg || 0)) { G.ptMsg = G.now + .6; float('파트너 공', '#ffffff'); } return; }
    if (G.ph !== 'in' || G.now < G.lock || G.now < G.swapAt + .3) return;
    const st = G.st, b = st.inc, t = G.now - G.t0, dt = t - b.contact, s = st.lv.s;
    if (b.bounce && t < b.T) {
      if (t < b.T - .45 / s) return;
      if (save.level === 'easy') { swing(kind, null); G.lock = G.now + .25; flash(b.kitchen ? '키친 공은 튄 다음에' : '튄 다음에 치세요', '', .9); say(b.kitchen ? 'kitchen' : 'bounce'); return; }
      swing(kind, null); return rallyOver(E.fault(st, b.kitchen ? 'kitchen' : 'twobounce'), .1);
    }
    const W0 = E.windowFor(st, kind, G.pad, pen(b));
    if (dt < -W0 * 2.6) return;
    const a = aims()[kind], r = E.hit(st, { kind, ax: a.ax, ad: a.ad, dt, paddle: G.pad, pen: pen(b) });
    if (r.whiff) { swing(kind, null); G.lock = G.now + .2; float(r.late ? '늦었어요' : '빨라요', '#ff8f70'); G.stat[r.late ? 'late' : 'early']++; play('whoosh', .5); return; }
    const q = r.shot.q; G.stat.hit++; G.rally++; G.stat.best = Math.max(G.stat.best, G.rally); G.stat.use[G.pad] = (G.stat.use[G.pad] || 0) + 1;
    swing(kind, b.hit); play(kind === 'hard' && r.shot.sit !== 'return' ? 'hard' : 'soft', .9, .94 + q * .12); spark(b.hit, q);
    if (q > .93) { G.stat.perfect++; float('완벽!', '#ffe14d'); } else float(q > .6 ? '좋아요' : dt < 0 ? '조금 빨라요' : '조금 늦어요', q > .6 ? '#b8ffd0' : '#ffd0b8');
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
    if (st.dbl) return outDbl(r);
    if (sh.tc) { rv.tx = sh.cx + (sh.flat ? .15 : .35); const z = sh.at(sh.tc).z; rv.tz = sh.type === 'serve' || sh.type === 'return' ? clamp(z - .5, -7.4, -2.5) : -2.5; }
    if (sh.type === 'return') { const q = st.opos; rv.tz = clamp(sh.land.z - 1, -7.2, -4.5); }
    sit(''); hudPads(); hudPhase();
    if (sh.kind === 'soft' && st.pos === 1 && !r.over) say('advance');
  }
  /* 랠리 종료 */
  function rallyOver(o, delay) { G.ph = 'ending'; G.over = o; G.until = G.now + (delay || 0); G.told = null; }
  function settle() {
    if (G.mode === 'dbl') return settleDbl();
    const o = G.over, st = G.st, me = o.winner === 'me'; G.ph = 'dead'; G.until = G.now + 1.75; G.slow = 0; sit(''); hudPads();
    let good = me, text = E.WHY[o.why] || '';
    if (o.why === 'landed') {
      const d = -G.ball.land.z; good = d >= 5.0; text = good ? '깊게 들어갔습니다' : '조금 더 깊게 보내세요'; flash(good ? '깊어요!' : '짧아요', text, 1.6); if (good) say('deep');
    } else flash(me ? (o.why === 'reached' ? '키친 도착!' : G.mode === 'ch2' ? '성공!' : '득점!') : '실점', text, 1.6);
    if (o.why !== 'landed') { const v = { net: 'net', long: 'long', wide: 'long', short: 'net', missed: 'missed', letout: 'letout', twobounce: 'bounce', kitchen: 'kitchen', hip: 'hip', reached: 'reached' }[o.why]; if (v) say(v); else if (me && G.ball && G.ball.q > .93) say('perfect'); }
    play(good ? 'cheer' : 'aww', good ? .55 : .4); pose(o.winner === 'op' ? 'win' : o.winner === 'me' ? 'sad' : 'ready');
    if (G.mode === 'ch1') { G.pips.push(good); }
    else if (G.mode === 'ch2') { G.pips.push(me); }
    else { if (me) G.me++; else G.op++; G.server = me ? 'me' : 'op'; }
    hudScore();
  }
  function after() {
    if (G.mode === 'dbl') { if (G.prac ? Math.max(G.me, G.op) >= 5 : E.D.done(G.m)) return finish(G.prac ? G.me > G.op : G.m.us > G.m.them); return nextRally(); }
    const y = G.pips.filter(Boolean).length, n = G.pips.length - y;
    if (G.mode === 'ch1' && G.pips.length >= 10) return finish(y >= 6);
    if (G.mode === 'ch2') { if (y >= 3) return finish(true); if (n >= 5) return finish(false); }
    if (G.mode === 'ch3') { if (G.me >= 5) return finish(true); if (G.op >= 5) return finish(false); }
    if (G.mode === 'match') { const hi = Math.max(G.me, G.op); if (hi >= 11 && Math.abs(G.me - G.op) >= 2) return finish(G.me > G.op); if (hi >= 10 && G.me !== G.op && G.mp !== hi + '' + G.me) { G.mp = hi + '' + G.me; say('mp', true); } }
    nextRally();
  }
  function finish(win) {
    G.ph = 'off'; G.ball = null; ball.visible = false; G.mp = ''; pose(win ? 'sad' : 'win'); if (G.mode === 'dbl') { act(ACT[1], win ? 'sad' : 'win', false, 99); rv.hold = G.now + 99; act(ACT[2], win ? 'win' : 'sad', false, 99); } if (music) music.volume = .3;
    play(win ? 'fanfare' : 'aww', .8); say(G.mode === 'match' || G.mode === 'dbl' ? (win ? 'win' : 'lose') : win ? 'clear' : 'lose', true);
    let gift = '';
    if (win && !(G.mode === 'dbl' && G.prac)) {
      const k = G.mode === 'match' ? 'm_' + G.rival : G.mode === 'dbl' ? 'd_' + G.partner : G.mode, n0 = Object.keys(save.clear).length;
      if (!save.clear[k]) { save.clear[k] = 1; }
      if (G.mode === 'match') for (const c of ['ch1', 'ch2', 'ch3']) if (!save.clear[c]) { save.clear[c] = 1; gift = `실전 승리로 ${CH[c].no} ${CH[c].name}도 통과했습니다. `; break; }
      const n = unlocked(); if (n > save.trail && Object.keys(save.clear).length > n0) { save.trail = n; gift += '새 공 궤적 색을 얻었습니다. '; } store();
    }
    const s = G.stat, tot = Object.values(s.use).reduce((a, b) => a + b, 0) || 1, y = G.pips.filter(Boolean).length;
    const res = G.mode === 'dbl' && !G.prac ? `${G.m.us} : ${G.m.them}` : G.mode === 'match' || G.mode === 'ch3' || G.mode === 'dbl' ? `${G.me} : ${G.op}` : G.mode === 'ch1' ? `${y} / 10` : `${y} / 3`;
    const more = s.early > s.late + 2 ? '누르는 때가 조금 빠릅니다. 원이 노란 띠에 들어온 뒤 누르세요.' : s.late > s.early + 2 ? '누르는 때가 조금 늦습니다. 원이 띠에 닿기 시작할 때 누르세요.' : win ? '타이밍이 안정적입니다.' : '상대의 준비 동작을 보고 패들을 먼저 바꿔 보세요.';
    const nx = { ch1: 'ch2', ch2: 'ch3', ch3: 'match' }[G.mode];
    setTimeout(() => {
      sheet(`<h2>${win ? (G.mode === 'match' || G.mode === 'dbl' ? '승리!' : '통과!') : '한 번 더!'}</h2>
      <div class="big"><div><b>${res}</b>${G.mode === 'match' || G.mode === 'ch3' || G.mode === 'dbl' ? '점수' : '성공'}</div><div><b>${Math.round(100 * s.perfect / Math.max(1, s.hit))}%</b>완벽한 타격</div><div><b>${s.best}</b>최다 연속 타격</div></div>
      <div class="use">${E.PADDLES.map(p => { const k = Math.round(100 * (s.use[p.id] || 0) / tot); return `<div style="--p:${p.color}"><span>${p.name}</span><span><i style="width:${k}%"></i></span><span>${k}%</span></div>`; }).join('')}</div>
      <p>${gift}${more}</p>
      <div class="acts"><button class="sub" id="aBack">메뉴</button><button class="${win && nx ? 'sub' : 'go'}" id="aAgain">다시 하기</button>${win && nx ? `<button class="go" id="aNext">${CH[nx].name}</button>` : ''}</div>`);
      $('aBack').onclick = toMenu; $('aAgain').onclick = () => { hide(); begin(G.mode, G.rival); if (G.mode === 'dbl') startDbl(); };
      if ($('aNext')) $('aNext').onclick = () => { hide(); nx === 'match' ? pickRival() : begin(nx); };
    }, 900);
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
    const r = E.RIVALS[G.rival], op = G.st ? E.paddle(G.st.opPad) : E.paddle(r.main), pts = G.mode === 'match' || G.mode === 'ch3', y = G.pips.filter(Boolean).length;
    $('score').innerHTML = pts ? `<span>나${G.mode === 'match' && G.server === 'me' ? ' · 서브' : ''}</span><b>${G.me}</b><b>${G.op}</b><span>${r.name}<i id="opi" title="${op.name}" style="background:${op.color}"></i></span>`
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
    const real = dt; G.real += real; const ts = G.real < G.slow ? .45 : 1; dt *= ts; G.now += dt;
    const st = G.st;
    if (msgT && G.now > msgT) { $('msg').className = ''; msgT = 0; }
    if (G.ph === 'wait' && G.now > G.until) nextRally();
    else if (G.ph === 'ready' && G.now > G.until) launch();
    else if (G.ph === 'ptserve' && G.now > G.until) ptServe();
    else if (G.ph === 'pin') stepPin();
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
    } else if (G.ph === 'ending' && G.now > G.until) settle();
    else if (G.ph === 'dead' && G.now > G.until) after();

    /* 상대 움직임 */
    if (G.mode !== 'dbl') { const k = 1 - Math.exp(-dt * 5.5); rv.x = lerp(rv.x, rv.tx, k); rv.z = lerp(rv.z, rv.tz, 1 - Math.exp(-dt * 3.2)); }
    if (G.mode !== 'dbl') if ((G.ph === 'in' && G.now - G.t0 > .45 && st && st.inc) || (G.ph === 'out' && !G.tele && G.now - G.t0 > .12 && (!G.res || !G.res.over))) if (rv.pose !== 'ready') pose('ready');
    if (G.mode !== 'dbl' && G.ph === 'in' && st) { rv.tx = lerp(rv.tx, st.ox * .5, dt * 1.6); if (st.oz === undefined && st.mode !== 'ch1r' && rv.tz < -2.5 && !st.opServe) rv.tz = -2.5; }
    if (st && st.opServe && G.ph === 'out') st.opServe = false;

    /* 내 시점 */
    let px = 0, pz = 6.95, low = 0;
    if (st) {
      px = st.px; pz = E.PZ[st.pos];
      if (G.ph === 'in') { px = G.ball.hit.x - G.ball.side * (W < H ? .12 : .42); low = G.ball.hit.y < .7 ? .22 : 0; pz = Math.max(1.9, Math.min(pz, G.ball.hit.z + .75)); if (G.ball.hit.z + .6 > pz) pz = G.ball.hit.z + .6; }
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
      trail.forEach((m, i) => { const tt = t - (i + 1) * .022 / (st ? st.lv.s : 1); if (!fly || tt < 0) { m.material.opacity = 0; return; } const q = G.ball.at(tt); m.position.set(q.x, q.y, q.z); m.scale.setScalar(sc * (1 - i / 18)); m.material.color.set(tc); m.material.opacity = .42 * (1 - i / 16); });
    } else for (const m of trail) m.material.opacity = 0;
    const b = G.ph === 'in' ? G.ball : null; landRing.visible = !!(b && b.bounce && hints() && G.now - G.t0 < b.T); if (b) { landRing.position.x = b.land.x; landRing.position.z = b.land.z; }

    /* 조준 표시 */
    const live = st && (G.ph === 'in' || G.ph === 'out' || G.ph === 'ready') && !(st.dbl && G.told && G.told.who === 'pt'), a = st ? aims() : null; mSoft.visible = mHard.visible = hipDot.visible = boxZone.visible = deepZone.visible = false; G.hip = false;
    if (st && G.ph === 'serve') { boxZone.visible = true; boxZone.position.x = st.px >= 0 ? -1.5 : 1.5; mHard.visible = true; mHard.position.x = a.sx; mHard.position.z = -5.95; }
    else if (live) {
      const ret = G.told && G.told.type === 'serve' || (G.ball && G.ph === 'in' && G.ball.type === 'serve'); if (G.mode === 'ch1') deepZone.visible = true;
      mSoft.visible = true; mHard.visible = true;
      mSoft.position.x = a.soft.ax * 2.75; mSoft.position.z = ret ? -(3.6 + a.hard.ad * 1.55) : -(.65 + a.soft.ad * 1.2); mHard.position.x = a.hard.ax * (ret ? 2.75 : 2.85); mHard.position.z = ret ? -(4.8 + a.hard.ad * 1.55) : -(3.0 + a.hard.ad * 3.1);
      const bx = G.ball && G.ph === 'in' ? G.ball.hit : { x: G.camx, z: E.PZ[st.pos] - .5 }, uu = (-E.PZ[2] + .3 - bx.z) / (mHard.position.z - bx.z), cx = bx.x + (mHard.position.x - bx.x) * uu;
      const w = st.dbl ? ACT[st.O[0].home > 0 === cx > -.45 ? 0 : 1] : rv, ox = st.dbl ? st.O[w === rv ? 0 : 1].x : st.ox, up = st.dbl ? w.z > -3 : st.opos === 2 && rv.z > -3;
      if (up && st.pos > 0 && hints()) {
        hipDot.visible = true; hipDot.position.set(w.x - .28, w.s * .46, w.z + .05); hipDot.quaternion.copy(cam.quaternion);
        const rel = cx - ox; G.hip = rel > -.48 && rel < -.08 ? '치킨윙' : st.dbl && Math.abs(cx) < .32 ? '가운데' : '';
        hipDot.material.color.set(G.hip === '치킨윙' ? '#ff3b2f' : '#ffd834'); hipDot.scale.setScalar(G.hip === '치킨윙' ? 1.35 : 1);
      }
    }
    for (const [m, b] of [[mSoft, bSoft], [mHard, bHard]]) { b.visible = m.visible; b.position.set(m.position.x, .75, m.position.z); }
    if (!G.mute) { R3.render(scene, cam); draw(); }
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
      g2.save(); g2.translate(cx, cy + (still ? 0 : Math.sin(G.real * 2.2) * 4)); g2.rotate(rot); g2.drawImage(im, -im.width * sc * .52, -im.height * sc * .56, im.width * sc, im.height * sc); g2.restore();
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
      label(touch ? '버튼을 눌러 서브' : '클릭해서 서브', x + 15, y + hh + 30, 19, '#fff');
    }
    /* 불꽃과 글자 */
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i], k = (G.real - s.at) / .35; if (k > 1) { sparks.splice(i, 1); continue; } const q = proj(s), d = 24 + s.v * k; g2.strokeStyle = s.c; g2.globalAlpha = 1 - k; g2.lineWidth = 5; g2.beginPath(); g2.moveTo(q.x + Math.cos(s.a) * d, q.y + Math.sin(s.a) * d); g2.lineTo(q.x + Math.cos(s.a) * (d + 20), q.y + Math.sin(s.a) * (d + 20)); g2.stroke(); g2.globalAlpha = 1; }
    for (let i = G.flo.length - 1; i >= 0; i--) { const f = G.flo[i], k = (G.now - f.at) / .8; if (k > 1) { G.flo.splice(i, 1); continue; } g2.globalAlpha = k > .6 ? (1 - k) / .4 : 1; label(f.t, W / 2, H * .47 - k * 26, 30, f.c); g2.globalAlpha = 1; }
    /* 십자선 */
    if (G.ph !== 'off') { const x = G.aim.x * W, y = G.aim.y * H, c = G.hip ? '#ff3b2f' : '#fff'; for (const [w, col] of [[7, '#14224a'], [3.4, c]]) { g2.strokeStyle = col; g2.lineWidth = w; g2.lineCap = 'round'; g2.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g2.moveTo(x + dx * 8, y + dy * 8); g2.lineTo(x + dx * 17, y + dy * 17); } g2.stroke(); } if (G.hip) label(G.hip, x, y - 32, 17, '#ffd834'); }
    if (G.real < G.slow) { g2.strokeStyle = '#ffd83488'; g2.lineWidth = 26; g2.strokeRect(0, 0, W, H); }
  }
  function minimap(st, tall, touch) {
    if (!st) return; const mh = tall ? 136 : clamp(H * .3, 112, 210), mw = mh * .5, x = 12, y = tall ? 122 : touch && H < 480 ? 64 : 72, k = mh / 15.4, X = v => x + mw / 2 + v * k, Y = v => y + mh / 2 + v * k, t = THEMES[G.theme];
    g2.globalAlpha = .93; g2.fillStyle = '#14224a'; rr2(x - 3, y - 3, mw + 6, mh + 6, 10); g2.fillStyle = t.apron; rr2(x, y, mw, mh, 8); g2.globalAlpha = 1;
    g2.fillStyle = t.court; g2.fillRect(X(-3.05), Y(-6.7), 6.1 * k, 13.4 * k); g2.fillStyle = t.kit; g2.fillRect(X(-3.05), Y(-2.13), 6.1 * k, 4.26 * k);
    if (boxZone.visible || deepZone.visible) { g2.fillStyle = '#ffd834cc'; const w = boxZone.visible ? 3 : 6.1; g2.fillRect(X((boxZone.visible ? boxZone.position.x : 0) - w / 2), Y(-6.7), w * k, 1.7 * k); }
    g2.strokeStyle = '#fff'; g2.lineWidth = 1.4; g2.strokeRect(X(-3.05), Y(-6.7), 6.1 * k, 13.4 * k); g2.beginPath(); for (const s of [-1, 1]) { g2.moveTo(X(-3.05), Y(s * 2.13)); g2.lineTo(X(3.05), Y(s * 2.13)); g2.moveTo(X(0), Y(s * 2.13)); g2.lineTo(X(0), Y(s * 6.7)); } g2.stroke();
    g2.lineWidth = 3; g2.strokeStyle = '#14224a'; g2.beginPath(); g2.moveTo(X(-3.4), Y(0)); g2.lineTo(X(3.4), Y(0)); g2.stroke();
    const dot = (a, b, r, c) => { g2.fillStyle = '#14224a'; g2.beginPath(); g2.arc(X(a), Y(b), r + 1.8, 0, 7); g2.fill(); g2.fillStyle = c; g2.beginPath(); g2.arc(X(a), Y(b), r, 0, 7); g2.fill(); }, ring = (m, c) => { if (!m.visible) return; g2.strokeStyle = '#14224a'; g2.lineWidth = 4.5; g2.beginPath(); g2.arc(X(m.position.x), Y(m.position.z), 4.4, 0, 7); g2.stroke(); g2.strokeStyle = c; g2.lineWidth = 2.5; g2.stroke(); };
    if (st.dbl) { const own = G.told ? G.told.who : ''; g2.fillStyle = '#ffffff3a'; if (own) g2.fillRect(X((own === 'me') === (st.home > 0) ? 0 : -3.05), Y(0), 3.05 * k, 6.7 * k); dot(ACT[1].x, ACT[1].z, 4.6, '#ff8a7a'); dot(ACT[2].x, ACT[2].z, 4.6, '#8dffb0'); } dot(rv.x, rv.z, 4.6, '#ff8a7a'); dot(G.camx, Math.max(2.3, G.camz - 1.55), 4.6, '#ffffff'); ring(mSoft, '#22c8f5'); ring(mHard, '#ff7a45'); if (ball.visible && G.ph !== 'serve' && G.ph !== 'ptserve') dot(ball.position.x, clamp(ball.position.z, -7.4, 7.4), 2.8, '#ffe02e');
  }
  function rr2(x, y, w, h, r) { g2.beginPath(); g2.moveTo(x + r, y); g2.arcTo(x + w, y, x + w, y + h, r); g2.arcTo(x + w, y + h, x, y + h, r); g2.arcTo(x, y + h, x, y, r); g2.arcTo(x, y, x + w, y, r); g2.fill(); }
  function label(t, x, y, s, c) { g2.font = `${s}px Jua, "Noto Sans KR", sans-serif`; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineJoin = 'round'; g2.lineWidth = s * .28; g2.strokeStyle = '#14224a'; g2.strokeText(t, x, y); g2.fillStyle = c; g2.fillText(t, x, y); }


  /* ---------- 복식 ---------- */
  const actOf = q => q.key === 'a' ? rv : q.key === 'b' ? ACT[1] : ACT[2], nm = id => E.RIVALS[id].name;
  if (!save.dbl) save.dbl = { partner: 'eunju', kind: 'match', to: 7, stack: '' };
  function dblSheet() {
    const o = save.dbl, seg = (id, t, list, v) => `<div class="opt"><b>${t}</b><div class="seg" id="${id}">${list.map(([k, n]) => `<button data-v="${k}" class="${String(k) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div></div>`;
    sheet(`<h2>2:2 복식</h2><div class="opt"><b>파트너</b><div class="seg" id="dPt">${Object.values(E.RIVALS).map(r => `<button data-v="${r.id}" class="mate${r.id === o.partner ? ' on' : ''}"><span class="pic" data-f="${r.id}"></span>${r.name}</button>`).join('')}</div></div><p id="dNote"></p>
      ${seg('dKind', '경기 방식', [['match', '사이드아웃 경기'], ['prac', '키친 연습 5점']], o.kind)}${seg('dTo', '점수', [[7, '7점'], [11, '11점']], o.to)}${seg('dStack', '스태킹 (서브나 리턴 뒤에 서는 자리)', [['', '안 함'], ['L', '나는 왼쪽'], ['R', '나는 오른쪽']], o.stack)}
      <div class="acts"><button class="sub" id="aBack">메뉴</button><button class="go" id="aGo">다음</button></div>`);
    const note = () => { const r = E.RIVALS[o.partner], t = { taeho: '공격형입니다. 드라이브와 강타로 상대를 밀어붙입니다', eunju: '수비형입니다. 리셋과 딩크로 랠리를 길게 이어 갑니다', rina: '네트 앞 공격형입니다. 빠른 발리로 먼저 공격합니다' }[o.partner]; $('dNote').textContent = `${r.name}: ${t}. 상대는 ${Object.keys(E.RIVALS).filter(k => k !== o.partner).map(nm).join('와 ')}입니다. 왼쪽에 서면 가운데 공을 더 많이 맡습니다.`; };
    document.querySelectorAll('[data-f]').forEach(e => facePic(e, e.dataset.f, 0)); note();
    for (const [id, k] of [['dPt', 'partner'], ['dKind', 'kind'], ['dTo', 'to'], ['dStack', 'stack']]) $(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; o[k] = k === 'to' ? +b.dataset.v : b.dataset.v; store(); for (const c of $(id).children) c.classList.toggle('on', c === b); note(); $('dTo').parentElement.hidden = o.kind === 'prac'; };
    $('dTo').parentElement.hidden = o.kind === 'prac'; $('aBack').onclick = toMenu; $('aGo').onclick = () => { hide(); begin('dbl'); dblIntro(); };
  }
  function beginDbl() {
    const o = save.dbl, ids = Object.keys(E.RIVALS).filter(k => k !== o.partner);
    Object.assign(G, { mode: 'dbl', rival: ids[0], partner: o.partner, prac: o.kind === 'prac', m: E.D.newMatch(E.random() < .5 ? 'us' : 'them', o.to), me: 0, op: 0, pips: [], focus: 0, slow: 0, ph: 'off', over: null, st: null, turn: 0, stat: { hit: 0, perfect: 0, use: {}, best: 0, early: 0, late: 0 } });
    theme({ taeho: 'bg1', eunju: 'bg2', rina: 'bg3' }[o.partner]); song({ taeho: 'm2', eunju: 'm3', rina: 'm4' }[o.partner]);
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
    const m = G.m, st = G.st = E.D.start({ level: save.level, partner: G.partner, match: m, stack: save.dbl.stack, practice: G.prac }); G.callT = -9; seats(true); hudSwaps(); flash(''); mateChip('');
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
  }
  function mateChip(t) { const e = $('mate'); if (G.mode !== 'dbl') return; if (e.dataset.p !== G.partner) { e.dataset.p = G.partner; facePic(e.querySelector('.pic'), G.partner, 0); e.querySelector('b').textContent = nm(G.partner); } const u = $('mateSay'); u.textContent = t || ''; u.hidden = !t; const p = G.st && E.paddle(G.st.pt.pad); e.style.setProperty('--p', p ? p.color : '#fff'); }
  function hudCall(b) { const ok = b && !b.lock && !b.called && (b.callable || Math.abs(b.hit.x) < 1.5); $('cMe').classList.toggle('hot', !!(ok && b.who !== 'me')); $('cPt').classList.toggle('hot', !!(ok && b.who === 'me')); }
  function hudScoreDbl() {
    const m = G.m, st = G.st, chip = q => `${nm(q.id)}<i style="background:${E.paddle(q.pad).color}" title="${E.paddle(q.pad).name}"></i>`, opp2 = st ? st.O.map(chip).join(' ') : Object.keys(E.RIVALS).filter(k => k !== G.partner).map(nm).join('·');
    $('score').innerHTML = `<span>나·${nm(G.partner)}</span><b>${G.prac ? G.me : m.us}</b><b>${G.prac ? G.op : m.them}</b><span>${opp2}</span>`;
    const who = { me: '나', pt: nm(G.partner) }[m.server] || (st ? nm(st.O.find(q => q.key === m.server).id) : '');
    $('pips').innerHTML = G.prac ? '' : `<span class="srv ${m.serving}">${who ? who + ' 서브 · ' : ''}${m.us === 0 && m.them === 0 && m.num === 2 ? '시작 서버' : m.num === 1 ? '첫 번째 서버' : '두 번째 서버'}</span>`;
  }

  /* ---------- 화면 전환 ---------- */
  function sheet(html) { $('card').innerHTML = html; $('sheet').hidden = false; $('card').scrollTop = 0; }
  function hide() { $('sheet').hidden = true; }
  $('sheet').onclick = e => { if (e.target === $('sheet') && !$('menu').hidden) hide(); };
  function toMenu() {
    hide(); G.ph = 'off'; G.st = null; G.ball = null; ball.visible = shade.visible = false; $('hud').hidden = true; $('menu').hidden = false; song('m1'); if (music) music.volume = .6;
    const done = k => save.clear[k] ? '<em>통과</em>' : '';
    $('modes').innerHTML = ['ch1', 'ch2', 'ch3'].map(k => `<button class="mode" data-m="${k}"><span class="no">${CH[k].no}</span><span><b>${CH[k].name}</b><span>${{ ch1: '깊숙한 곳을 노리는 장거리 저격', ch2: '부드럽게 떨어뜨리며 전진', ch3: '눈앞에서 벌이는 빠른 교전' }[k]}</span></span>${done(k)}</button>`).join('')
      + `<button class="mode m" data-m="match"><span class="no">실전</span><span><b>11점 경기</b><span>서브부터 마무리까지 한 랠리로</span></span>${Object.keys(save.clear).some(k => k.startsWith('m_')) ? '<em>승리</em>' : ''}</button>`
      + `<button class="mode m d" data-m="dbl"><span class="no">복식</span><span><b>2:2 복식</b><span>파트너와 콜을 주고받으며</span></span>${Object.keys(save.clear).some(k => k.startsWith('d_')) ? '<em>승리</em>' : ''}</button>`;
  }
  function pickRival() {
    sheet(`<h2>누구와 겨룰까요?</h2>${Object.values(E.RIVALS).map(r => `<button class="mode" data-r="${r.id}" style="grid-template-columns:84px 1fr auto;box-shadow:none;background:#e9effd"><span class="pic" data-f="${r.id}" style="height:84px;border-radius:12px;background-color:#bfe4ff;background-repeat:no-repeat"></span><span><b>${r.title}</b><span>${r.note}. 주 패들은 ${E.paddle(r.main).name}입니다.</span></span>${save.clear['m_' + r.id] ? '<em>승리</em>' : ''}</button>`).join('')}<div class="acts"><button class="sub" id="aBack">메뉴</button></div>`);
    document.querySelectorAll('[data-f]').forEach(e => facePic(e, e.dataset.f, 0)); $('aBack').onclick = toMenu;
    $('card').querySelectorAll('[data-r]').forEach(e => e.onclick = () => { hide(); begin('match', e.dataset.r); });
  }
  function padSheet() {
    const n = s => E.SIT[s], pc = v => Math.round(v * 240);
    sheet(`<h2>패들 4종</h2><p>강점과 약점이 두 개씩이고, 어느 한 자루도 전체 승률에서 앞서지 않도록 맞췄습니다. 숫자는 타이밍 여유가 늘거나 주는 비율입니다.</p>
      <table class="pt"><tr><th>패들</th><th>강점</th><th>약점</th></tr>${E.PADDLES.map(p => `<tr><td><span style="display:flex;gap:8px;align-items:center">${padIcon(p).replace('<svg', '<svg width="24" height="34" style="flex:none"')}<b>${p.name}</b></span>${p.line}</td><td class="g">${p.best.map(s => `${n(s)} +${pc(E.TUNE[s].b)}%`).join('<br>')}</td><td class="r">${p.weak.map(s => `${n(s)} −${pc(E.TUNE[s].w)}%`).join('<br>')}</td></tr>`).join('')}</table>
      <p>딩크와 뜬 공 마무리는 네 자루가 같습니다. 복식은 상황 비율이 달라 숫자를 따로 맞췄습니다. 랠리 중에는 두 번까지 바꿀 수 있고, 상대가 치기 전에 바꾸면 불이익이 없습니다. 게임용으로 정한 성능이며 제조사와 관련이 없습니다.</p>
      <div class="acts"><button class="go" id="aBack">닫기</button></div>`);
    $('aBack').onclick = hide;
  }
  function setSheet() {
    const seg = (id, t, o, v) => `<div class="opt"><b>${t}</b><div class="seg" id="${id}">${o.map(([k, n]) => `<button data-v="${k}" class="${String(k) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div></div>`, oo = [[true, '켜기'], [false, '끄기']], un = unlocked();
    sheet(`<h2>설정</h2>${seg('sLevel', '난이도', [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']], save.level)}${seg('sHint', '공 종류와 추천 패들 알림', oo, save.hint)}${seg('sMusic', '배경음악', oo, save.music)}${seg('sSfx', '효과음', oo, save.sfx)}${seg('sVoice', '코치 음성', oo, save.voice)}${seg('sTrail', '공 궤적 색', ['흰색', '하늘', '귤색', '분홍', '황금'].slice(0, un + 1).map((n, i) => [i, n]), save.trail)}
      <p>쉬움은 실제 속도의 약 58%, 보통은 74%, 어려움은 94%입니다. 장을 통과하면 공 궤적 색이 늘어납니다. 그림, 음악, 음성은 AI로 만들었습니다.</p><div class="acts"><button class="go" id="aBack">닫기</button></div>`);
    const map = { sLevel: 'level', sHint: 'hint', sMusic: 'music', sSfx: 'sfx', sVoice: 'voice', sTrail: 'trail' };
    for (const id in map) $(id).onclick = e => { const v = e.target.dataset.v; if (v === undefined) return; save[map[id]] = v === 'true' ? true : v === 'false' ? false : id === 'sTrail' ? +v : v; store(); for (const b of $(id).children) b.classList.toggle('on', b === e.target); audioOn(); if (id === 'sMusic' && music) save.music ? music.play().catch(() => { }) : music.pause(); };
    $('aBack').onclick = hide;
  }
  $('modes').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; audioOn(); b.dataset.m === 'match' ? pickRival() : b.dataset.m === 'dbl' ? dblSheet() : begin(b.dataset.m); };
  $('bPad').onclick = () => { audioOn(); padSheet(); }; $('bSet').onclick = () => { audioOn(); setSheet(); };
  /* 휴대폰 홈 화면 설치 (깃허브 주소로 열었을 때만) */
  let ask = null; const inApp = matchMedia('(display-mode:standalone)').matches || matchMedia('(display-mode:fullscreen)').matches || navigator.standalone;
  if (window.PWA && !inApp) {
    $('bApp').hidden = false; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); addEventListener('appinstalled', () => { $('bApp').hidden = true; });
    $('bApp').onclick = async () => {
      if (ask) { const a = ask; ask = null; a.prompt(); await a.userChoice.catch(() => { }); return; }
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), kakao = /kakaotalk|naver|instagram|fban/i.test(navigator.userAgent);
      sheet(`<h2>휴대폰 앱으로 설치</h2>${kakao ? '<p><b>지금 열린 창에서는 설치할 수 없습니다.</b> 메뉴에서 「다른 브라우저로 열기」를 눌러 크롬이나 사파리로 여세요.</p>' : ''}<div class="keys">${ios ? '' : '<div><b>안드로이드 · 크롬</b>오른쪽 위 점 세 개 메뉴에서 「홈 화면에 추가」나 「앱 설치」를 누릅니다</div>'}<div><b>아이폰 · 사파리</b>공유 버튼을 누르고 「홈 화면에 추가」를 고릅니다</div></div><p>설치하면 주소창 없이 열리고, 한 번 실행한 뒤에는 인터넷 없이도 할 수 있습니다.</p><div class="acts"><button class="go" id="aBack">닫기</button></div>`); $('aBack').onclick = hide;
    };
  }
  function pause() { if (G.ph === 'off' || !$('sheet').hidden) return; G.hold = true; sheet(`<h2>잠시 멈춤</h2><p>${CH[G.mode].name} 진행 중입니다.</p><div class="acts"><button class="sub" id="aBack">메뉴로 나가기</button><button class="go" id="aGo">계속하기</button></div>`); $('aBack').onclick = () => { G.hold = false; toMenu(); }; $('aGo').onclick = () => { hide(); G.hold = false; }; }
  $('quit').onclick = pause; $('zone').onclick = zone;

  /* ---------- 조작 ---------- */
  const touchMode = v => document.body.classList.toggle('touch', v);
  if (matchMedia('(pointer:coarse)').matches) touchMode(true);
  let drag = null;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { if (!$('hud').hidden) { G.aim.x = e.clientX / W; G.aim.y = e.clientY / H; } }
    else if (drag && drag.id === e.pointerId) { G.aim.x = clamp(G.aim.x + (e.clientX - drag.x) / W * 1.7, .04, .96); G.aim.y = clamp(G.aim.y + (e.clientY - drag.y) / H * 1.5, .2, .75); drag.x = e.clientX; drag.y = e.clientY; }
  });
  const stage = e => e.target === cv || e.target === ov || e.target.id === 'hud';
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') { touchMode(true); if (stage(e)) drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    touchMode(false); if (!stage(e) || !$('sheet').hidden) return; e.preventDefault(); if (e.button === 2) press('soft'); else if (e.button === 0) press('hard');
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (drag && drag.id === e.pointerId) drag = null; });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { if (!$('hud').hidden && $('sheet').hidden) cycle(e.deltaY > 0 ? 1 : -1); }, { passive: true });
  $('bHard').onpointerdown = e => { e.preventDefault(); press('hard'); }; $('bSoft').onpointerdown = e => { e.preventDefault(); press('soft'); };
  $('cMe').onpointerdown = e => { e.preventDefault(); call('me'); }; $('cPt').onpointerdown = e => { e.preventDefault(); call('pt'); };
  $('pads').onpointerdown = e => { const b = e.target.closest('[data-p]'); if (b) { e.preventDefault(); e.stopPropagation(); swap(b.dataset.p); } };
  addEventListener('keydown', e => {
    if (e.repeat || $('hud').hidden) return; if (!$('sheet').hidden) { if (e.key === 'Enter' && $('aGo')) { e.preventDefault(); $('aGo').click(); } return; }
    const k = e.key.toLowerCase(); if (k >= '1' && k <= '4') swap(E.PADDLES[+k - 1].id); else if (k === 'd' || k === 'ㅇ' || e.code === 'Space') { e.preventDefault(); press('hard'); } else if (k === 'a' || k === 'ㅁ') press('soft'); else if (k === 'q' || k === 'ㅂ') call('me'); else if (k === 'e' || k === 'ㄷ') call('pt'); else if (k === 'shift') zone(); else if (k === 'escape') pause();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (music) music.pause(); } else if (music && save.music && AC) music.play().catch(() => { }); });

  /* ---------- 시작 ---------- */
  let last = 0; G.real = 0;
  function loop(ts) { const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; if (!G.manual) { if (!G.hold && $('menu').hidden && ($('sheet').hidden || G.ph === 'off')) step(dt); } requestAnimationFrame(loop); }
  G.step = step; G.press = press; G.swap = swap; G.begin = begin; G.rv = rv; G.cam = cam; G.hide = hide; G.proj = proj; G.call = call; G.startDbl = startDbl; G.dblSheet = dblSheet; G.save = save;
  (async () => {
    const jobs = [...pics.map(n => () => loadImg(n)), ...sfx.map(n => () => loadBuf(n, n + '.mp3')), ...voices.map(n => () => loadBuf('v_' + n, 'v_' + n + '.mp3'))]; let n = 0;
    const bar = $('bar').firstElementChild;
    await Promise.all(jobs.map(j => j().catch(e => { if (/webp|_m\.png/.test(e.message)) throw e; }).then(() => { n++; bar.style.width = 100 * n / jobs.length + '%'; })));
    size(); buildWorld(); buildBall(); buildOpp(); buildHands(); theme('bg1'); setRival('taeho'); pose('ready'); camSnap(0);
    $('menu').style.backgroundImage = `url("${url('title.webp')}")`; $('load').hidden = true; toMenu(); requestAnimationFrame(loop); G.ready = true;
  })().catch(e => { $('loadt').textContent = '그림을 불러오지 못했습니다. 새로 고침해 주세요. (' + e.message + ')'; });
})();
