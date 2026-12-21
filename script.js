/* =========================================================
   SHAHD – Gift Website
   Sections: helpers · audio · canvas setup · matrix · particles
             · heart · bouquet · scene timeline
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Settings (easy to edit) ---------- */
  const CFG = {
    countdownStep: 900,      // ms per number
    celebrateTime: 6000,     // ms
    heartTime: 3500,         // ms
    bouquetTime: 9500,       // ms the bouquet stays on screen (longer if voice.mp3 exists: it waits for the voice to end)
    author: 'Mostafa',
    // Git-style timeline: one line per moment. EDIT THESE with your real moments. Empty array = scene skipped.
    timeline: [],            // example: ['feat: first call', 'fix: stayed up late talking', 'merge: us']
    celebrateParticles: 65,
    finalParticles: 40,
    heartParticles: 100,
    musicVolume: 0.7
  };

  /* ---------- Helpers ---------- */
  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  /* ---------- Audio (Web Audio API, no files needed) ---------- */
  let AC = null;
  function audioCtx() {
    if (!AC) {
      try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; }
    }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function beep(freq, dur, type, vol, slideTo) {
    const a = audioCtx();
    if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  const uiSound = () => { beep(520, .08, 'square', .05, 1040); setTimeout(() => beep(1040, .14, 'sine', .07), 90); };

  // white-noise burst through a band-pass filter (glitch / impact)
  function noise(dur, vol, freq, q) {
    const a = audioCtx(); if (!a) return;
    const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1500; f.Q.value = q || 1;
    const g = a.createGain(); g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  const glitchSound = () => { vib(35); noise(.12, .16, rnd(800, 4000), 2); beep(rnd(150, 300), .1, 'sawtooth', .04, rnd(900, 2000)); };

  // dark drone under the "hack"
  let drone = null;
  function startDrone() {
    const a = audioCtx(); if (!a || drone) return;
    const o1 = a.createOscillator(), o2 = a.createOscillator(), lfo = a.createOscillator();
    const f = a.createBiquadFilter(), g = a.createGain(), lg = a.createGain();
    o1.type = o2.type = 'sawtooth'; o1.frequency.value = 55; o2.frequency.value = 55.8;
    f.type = 'lowpass'; f.frequency.value = 220;
    lfo.frequency.value = .35; lg.gain.value = 90; lfo.connect(lg); lg.connect(f.frequency);
    g.gain.setValueAtTime(0, a.currentTime); g.gain.linearRampToValueAtTime(.09, a.currentTime + 1.5);
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(a.destination);
    [o1, o2, lfo].forEach(n => n.start());
    drone = { g, nodes: [o1, o2, lfo] };
  }
  function stopDrone() {
    if (!drone || !AC) return;
    drone.g.gain.cancelScheduledValues(AC.currentTime);
    drone.g.gain.setValueAtTime(drone.g.gain.value, AC.currentTime);
    drone.g.gain.linearRampToValueAtTime(0, AC.currentTime + .25);
    const n = drone.nodes; drone = null;
    setTimeout(() => n.forEach(x => { try { x.stop(); } catch (e) {} }), 400);
  }

  // soft bell, warm pad and heartbeat for the "surprise" part
  function bell(freq, vol, dur) {
    const a = audioCtx(); if (!a) return;
    const t = a.currentTime; vol = vol || .07; dur = dur || 1.8;
    [[1, 1], [2.76, .3], [5.4, .1]].forEach(([m, v]) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'sine'; o.frequency.value = freq * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .01);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur / (1 + (m - 1) * .35));
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .1);
    });
  }
  function pad(freqs, dur, vol) {
    const a = audioCtx(); if (!a) return;
    const t = a.currentTime;
    freqs.forEach(fq => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'sine'; o.frequency.value = fq;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 1.6);
      g.gain.setValueAtTime(vol, t + dur - 1.8); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .1);
    });
  }
  // distorted growl (waveshaper) for the scary first-tap sound
  function growl(f0, f1, dur, vol) {
    const a = audioCtx(); if (!a) return;
    const t = a.currentTime, o = a.createOscillator(), ws = a.createWaveShaper(), g = a.createGain();
    const n = 256, curve = new Float32Array(n), k = 60;
    for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; curve[i] = (3 + k) * x * 20 * (Math.PI / 180) / (Math.PI + k * Math.abs(x)); }
    ws.curve = curve;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(ws); ws.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .05);
  }
  const scareSound = () => {
    beep(90, 1, 'sine', .5, 28);                       // deep boom
    growl(140, 38, 1.1, .22);                          // distorted growl
    noise(.6, .3, 250, .8);
    setTimeout(() => growl(220, 1500, .7, .08), 120);  // rising alarm sting
    [250, 330, 400, 520, 600].forEach(d => setTimeout(glitchSound, d));
    setTimeout(() => { beep(233, .5, 'sawtooth', .07); beep(329, .5, 'sawtooth', .07); }, 700);   // tritone warning
    vib([200, 60, 120, 60, 300]);
  };
  const thump = () => { beep(62, .2, 'sine', .35, 40); setTimeout(() => beep(55, .2, 'sine', .25, 38), 170); };
  const reveal = () => {
    pad([261.6, 329.6, 392, 523.3], 7, .045);
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => setTimeout(() => bell(f, .07), i * 150));
  };

  const song = $('song'), voice = $('voice');
  let voiceOk = false;
  let musicStarted = false;
  function startBouquetMusic() {
    if (musicStarted) return;
    musicStarted = true;
    song.loop = false;
    song.volume = 0;
    try { song.currentTime = 53; } catch (e) {}
    const p = song.play();
    if (p && p.catch) p.catch(() => { musicStarted = false; });
    let v = 0;
    const targetVolume = 0.42;
    const iv = setInterval(() => {
      v = Math.min(targetVolume, v + 0.012);
      song.volume = v;
      if (v >= targetVolume) clearInterval(iv);
    }, 150);
  }

  // Keep the song going through the remaining scenes; restart at 00:53 if it ends.
  song.addEventListener('ended', () => {
    if (!musicStarted) return;
    try { song.currentTime = 53; } catch (e) {}
    song.play().catch(() => {});
  });

  /* ---------- Canvas setup ---------- */
  const mx = $('matrix'), mc = mx.getContext('2d');
  const fx = $('fx'),     fc = fx.getContext('2d');
  const hc = $('heart'),  hx = hc.getContext('2d');
  const bq = $('bq'),     bx = bq.getContext('2d');
  const stc = $('st'),    stx = stc.getContext('2d');
  let VW = innerWidth, VH = innerHeight, DPR = 1;

  function resize() {
    VW = innerWidth; VH = innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    [[mx, mc], [fx, fc], [hc, hx], [bq, bx], [stc, stx]].forEach(([c, ctx]) => {
      c.width = VW * DPR; c.height = VH * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    });
    initMatrix();
    if (bqOn) buildBouquet();
    if (starsOn) buildStars();
  }

  /* ---------- Scene 1: Matrix rain (canvas cleared each frame = pure black) ---------- */
  const CHARS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEFZ';
  const randChar = () => CHARS[(Math.random() * CHARS.length) | 0];
  const FS = 16, TRAIL = 22;
  let cols = [], matrixRun = true;

  function initMatrix() {
    const n = Math.ceil(VW / FS);
    cols = Array.from({ length: n }, () => ({
      y: rnd(-40, 0), s: rnd(.2, .6),
      g: Array.from({ length: TRAIL }, randChar)
    }));
  }
  function matrixLoop() {
    if (!matrixRun) return;
    mc.clearRect(0, 0, VW, VH);
    mc.font = FS + 'px monospace';
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      c.y += c.s;
      const head = Math.floor(c.y);
      if (Math.random() < .04) c.g[(Math.random() * TRAIL) | 0] = randChar();
      for (let k = 0; k < TRAIL; k++) {
        const row = head - k, y = row * FS;
        if (y < -FS || y > VH + FS) continue;
        if (k === 0) { mc.shadowColor = '#00ff41'; mc.shadowBlur = 10; mc.fillStyle = '#d8ffe2'; }
        else { mc.shadowBlur = 0; mc.fillStyle = 'rgba(0,255,65,' + (Math.pow(1 - k / TRAIL, 1.6) * .85) + ')'; }
        mc.fillText(c.g[((row % TRAIL) + TRAIL) % TRAIL], i * FS, y);
      }
      if ((head - TRAIL) * FS > VH && Math.random() > .97) c.y = rnd(-25, 0);
    }
    mc.shadowBlur = 0;
    requestAnimationFrame(matrixLoop);
  }

  /* ---------- Particles: floating dots, sparks, confetti ---------- */
  const SIL = ['255,255,255', '201,206,214', '170,176,186'];
  const RED = ['200,20,40', '150,10,28', '230,50,70'];
  let petalCols = SIL;
  let parts = [], floatTarget = 0, confetti = false, confettiRate = .35;

  function addFloat() {
    parts.push({ t: 'float', x: rnd(0, VW), y: rnd(0, VH), vx: rnd(-.15, .15), vy: rnd(-.35, -.05),
      r: rnd(.8, 2.8), a: 0, max: rnd(.3, .9), ph: rnd(0, 6.28), dead: false, c: SIL[(Math.random() * 3) | 0] });
  }
  function addConfetti() {
    parts.push({ t: 'conf', x: rnd(0, VW), y: -10, vx: rnd(-.5, .5), vy: rnd(.8, 2),
      w: rnd(4, 8), h: rnd(2, 5), rot: rnd(0, 6.28), vr: rnd(-.08, .08), ph: rnd(0, 6.28),
      a: rnd(.5, .95), c: petalCols[(Math.random() * 3) | 0] });
  }
  function petalBurst(x, y, n) {
    for (let i = 0; i < n; i++) {
      parts.push({ t: 'conf', x, y, vx: rnd(-3.5, 3.5), vy: rnd(-6, -1.5), g: .09,
        w: rnd(6, 11), h: rnd(4, 7), rot: rnd(0, 6.28), vr: rnd(-.12, .12), ph: rnd(0, 6.28),
        a: .95, c: RED[(Math.random() * 3) | 0] });
    }
  }
  function burst(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.283), s = rnd(.5, 3);
      parts.push({ t: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 1, decay: rnd(.012, .026), r: rnd(1, 2.6) });
    }
  }
  function sparkleAround(cx, cy, rMin, rMax, n) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.283), d = rnd(rMin, rMax);
      burst(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2);
    }
  }

  function fxLoop() {
    fc.clearRect(0, 0, VW, VH);

    let live = 0;
    for (const p of parts) if (p.t === 'float' && !p.dead) live++;
    if (live < floatTarget) addFloat();
    else if (live > floatTarget) { const p = parts.find(q => q.t === 'float' && !q.dead); if (p) p.dead = true; }
    if (confetti && Math.random() < confettiRate) addConfetti();

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];

      if (p.t === 'float') {
        p.x += p.vx; p.y += p.vy; p.ph += .03;
        if (p.dead) p.a -= .02; else if (p.a < p.max) p.a = Math.min(p.max, p.a + .01);
        if (p.y < -10) { p.y = VH + 10; p.x = rnd(0, VW); }
        if (p.dead && p.a <= 0) { parts.splice(i, 1); continue; }
        const tw = .6 + .4 * Math.sin(p.ph);
        fc.shadowColor = 'rgba(255,255,255,.8)'; fc.shadowBlur = 8;
        fc.fillStyle = `rgba(${p.c},${Math.max(0, p.a * tw)})`;
        fc.beginPath(); fc.arc(p.x, p.y, p.r, 0, 6.283); fc.fill();

      } else if (p.t === 'spark') {
        p.x += p.vx; p.y += p.vy; p.vx *= .97; p.vy *= .97; p.life -= p.decay;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        fc.shadowColor = 'rgba(255,255,255,.9)'; fc.shadowBlur = 6;
        fc.fillStyle = `rgba(255,255,255,${p.life})`;
        fc.beginPath(); fc.arc(p.x, p.y, p.r, 0, 6.283); fc.fill();

      } else { // confetti
        if (p.g) { p.vy += p.g; p.vx *= .985; }
        p.x += p.vx + Math.sin(p.ph) * .4; p.y += p.vy; p.rot += p.vr; p.ph += .05;
        if (p.y > VH + 20) { parts.splice(i, 1); continue; }
        fc.shadowBlur = 0;
        fc.save(); fc.translate(p.x, p.y); fc.rotate(p.rot);
        fc.fillStyle = `rgba(${p.c},${p.a})`; fc.beginPath(); fc.ellipse(0, 0, p.w / 2, p.h / 2, 0, 0, 6.283); fc.fill();
        fc.restore();
      }
    }
    fc.shadowBlur = 0;
    requestAnimationFrame(fxLoop);
  }

  /* ---------- Scene 5: Particle heart ---------- */
  let hp = [], heartOn = false;

  function buildHeart() {
    hp = [];
    for (let i = 0; i < CFG.heartParticles; i++) {
      const outline = i < Math.round(CFG.heartParticles * .7);
      hp.push({
        t: outline ? (i / (CFG.heartParticles * .7)) * 6.283 : rnd(0, 6.283),
        s: outline ? 1 : rnd(.25, .85),
        x: rnd(0, VW), y: rnd(0, VH),
        r: rnd(1.3, 3), ph: rnd(0, 6.28), o: rnd(.6, 1)
      });
    }
  }
  function heartLoop(ts) {
    if (!heartOn) { hx.clearRect(0, 0, VW, VH); return; }
    hx.clearRect(0, 0, VW, VH);
    const k = Math.min(VW * .7 / 34, VH * .5 / 32);
    const beat = 1 + .06 * Math.sin(ts / 220);
    const cx = VW / 2, cy = VH / 2;
    hx.shadowColor = 'rgba(255,255,255,.9)'; hx.shadowBlur = 12;
    for (const p of hp) {
      const sx = 16 * Math.pow(Math.sin(p.t), 3);
      const sy = -(13 * Math.cos(p.t) - 5 * Math.cos(2 * p.t) - 2 * Math.cos(3 * p.t) - Math.cos(4 * p.t));
      const tx = cx + sx * k * p.s * beat + Math.sin(ts / 500 + p.ph) * 2;
      const ty = cy + (sy - 2.5) * k * p.s * beat + Math.cos(ts / 430 + p.ph) * 2;
      p.x += (tx - p.x) * .05; p.y += (ty - p.y) * .05;
      hx.fillStyle = `rgba(255,255,255,${p.o * (.7 + .3 * Math.sin(ts / 300 + p.ph))})`;
      hx.beginPath(); hx.arc(p.x, p.y, p.r, 0, 6.283); hx.fill();
    }
    requestAnimationFrame(heartLoop);
  }

  /* ---------- Scene 6: Red rose bouquet with kraft paper (drawn on canvas) ---------- */
  let bqOn = false, bqStart = 0, flowers = [], sprigs = [], bqGeo = {};
  const clamp01 = x => Math.min(Math.max(x, 0), 1);
  const ease = x => 1 - Math.pow(1 - clamp01(x), 3);

  function petal(ctx, L, W) {
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(W, -L * .25, W * .95, -L * .92, 0, -L);
    ctx.bezierCurveTo(-W * .95, -L * .92, -W, -L * .25, 0, 0);
    ctx.closePath();
  }
  function rosePetal(ctx, L, W) {
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(W * 1.15, -L * .12, W, -L * 1.02, 0, -L);
    ctx.bezierCurveTo(-W, -L * 1.02, -W * 1.15, -L * .12, 0, 0);
    ctx.closePath();
  }
  const PALS = [
    ['#5c0612', '#7d0a1a', '#a3101f', '#c81c30', '#dc3a4d'],
    ['#650716', '#870b1c', '#ad1223', '#d02034', '#e24557'],
    ['#560511', '#770919', '#9c0f1e', '#be192c', '#d63547']
  ];

  function buildBouquet() {
    const baseX = VW / 2, baseY = VH * .9, H = Math.min(VH * .66, VW * 1.15);
    bqGeo = { baseX, baseY, H };
    // angle (deg), stem length, rose radius
    const defs = [[0, 1, .15], [-16, .88, .14], [16, .9, .14], [-32, .74, .125], [32, .76, .125],
                  [-47, .55, .11], [47, .57, .11], [-7, .7, .12], [8, .66, .115]];
    const mk = (deg, len) => {
      const a = deg * Math.PI / 180;
      const tx = baseX + Math.sin(a) * len * H, ty = baseY - Math.cos(a) * len * H;
      return { tx, ty, cx: baseX + (tx - baseX) * .1, cy: baseY - (baseY - ty) * .6, px: tx, py: ty };
    };
    flowers = defs.map((d, i) => Object.assign(mk(d[0], d[1]), {
      R: d[2] * H, delay: i * .22, rot: i * .7, side: d[0] < 0 ? -1 : 1, pal: PALS[i % 3]
    }));
    flowers.sort((a, b) => a.ty - b.ty);           // higher roses behind, lower roses in front
    // baby's-breath sprigs
    sprigs = [[-62, .6], [-40, .98], [-24, 1.02], [24, 1.0], [42, .96], [62, .62]].map((d, i) => {
      const s = mk(d[0], d[1]);
      s.delay = .5 + i * .2;
      s.dots = Array.from({ length: 16 }, () => ({ ox: rnd(-.05, .05) * H, oy: rnd(-.06, .03) * H, r: rnd(.006, .012) * H }));
      return s;
    });
  }

  function drawRose(x, y, R, pal, rot, b) {
    const g = bx.createRadialGradient(x, y, R * .2, x, y, R * 2.2);
    g.addColorStop(0, 'rgba(255,40,70,' + (.22 * b) + ')'); g.addColorStop(1, 'rgba(255,40,70,0)');
    bx.fillStyle = g; bx.beginPath(); bx.arc(x, y, R * 2.2, 0, 6.283); bx.fill();
    const layers = [[7, 1, 0], [6, .84, .35], [6, .68, .12], [5, .52, .4], [4, .36, .2], [3, .2, .5]];
    bx.lineWidth = 1; bx.strokeStyle = 'rgba(30,0,6,.6)';
    layers.forEach((ly, li) => {
      const p = ease(b * 1.5 - li * .14);
      if (p <= 0) return;
      const L = R * ly[1] * p, W = L * .78;
      for (let k = 0; k < ly[0]; k++) {
        bx.save(); bx.translate(x, y); bx.rotate(rot + ly[2] + k * 6.283 / ly[0]);
        rosePetal(bx, L, W); bx.fillStyle = pal[Math.min(li, 4)]; bx.fill(); bx.stroke();
        rosePetal(bx, L * .72, W * .55); bx.fillStyle = pal[Math.min(li + 1, 4)];
        bx.globalAlpha = .55; bx.fill(); bx.globalAlpha = 1;      // soft lighter lip
        bx.restore();
      }
    });
    const cp = ease(b * 1.3);                                      // spiral heart of the rose
    bx.strokeStyle = 'rgba(20,0,4,.55)'; bx.lineWidth = 1.2; bx.beginPath();
    for (let t = 0; t < 9; t += .3) {
      const r = R * .015 * t * cp, px = x + Math.cos(t + rot) * r, py = y + Math.sin(t + rot) * r;
      t ? bx.lineTo(px, py) : bx.moveTo(px, py);
    }
    bx.stroke();
  }

  function paperPath(cx, by, W, topY, H, amp) {
    bx.beginPath(); bx.moveTo(cx, by);
    bx.quadraticCurveTo(cx - W * .9, by - H * .12, cx - W, topY);
    bx.quadraticCurveTo(cx - W * .55, topY - H * amp, cx - W * .2, topY + H * .02);
    bx.quadraticCurveTo(cx, topY - H * amp * .4, cx + W * .2, topY + H * .02);
    bx.quadraticCurveTo(cx + W * .55, topY - H * amp, cx + W, topY);
    bx.quadraticCurveTo(cx + W * .9, by - H * .12, cx, by);
    bx.closePath();
  }

  function bqFrame(ts) {
    if (!bqOn) { bx.clearRect(0, 0, VW, VH); return; }
    const T = (ts - bqStart) / 1000;
    bx.clearRect(0, 0, VW, VH);
    const { baseX, baseY, H } = bqGeo;
    const swayAmp = clamp01((T - 3) / 2) * H * .008;
    const pt = (f, t, sw) => { const u = 1 - t;
      return [u * u * baseX + 2 * u * t * f.cx + t * t * f.tx + sw * t * t, u * u * baseY + 2 * u * t * f.cy + t * t * f.ty]; };

    // back paper
    const pa = ease(T / 1.2);
    if (pa > 0) {
      bx.save(); bx.globalAlpha = pa;
      const topY = baseY - H * .52, gr = bx.createLinearGradient(0, topY, 0, baseY);
      gr.addColorStop(0, '#e9dfc8'); gr.addColorStop(1, '#b3a182');
      paperPath(baseX, baseY, H * .5, topY, H, .1);
      bx.fillStyle = gr; bx.fill(); bx.strokeStyle = 'rgba(90,72,45,.5)'; bx.lineWidth = 1; bx.stroke();
      bx.restore();
    }

    // baby's breath
    sprigs.forEach((s, i) => {
      const g = ease((T - s.delay) / 1.4); if (g <= 0) return;
      const sw = Math.sin(ts / 1300 + i) * swayAmp;
      bx.strokeStyle = '#6f9a70'; bx.lineWidth = Math.max(1, H * .004); bx.lineCap = 'round'; bx.beginPath();
      for (let k = 0; k <= 20; k++) { const [x, y] = pt(s, g * k / 20, sw); k ? bx.lineTo(x, y) : bx.moveTo(x, y); }
      bx.stroke();
      const [tx, ty] = pt(s, g, sw), da = ease((T - s.delay - 1.1) / 1);
      if (da > 0) {
        bx.fillStyle = 'rgba(255,255,255,' + (.92 * da) + ')'; bx.shadowColor = 'rgba(255,255,255,.7)'; bx.shadowBlur = 5;
        s.dots.forEach(d => { bx.beginPath(); bx.arc(tx + d.ox, ty + d.oy, d.r * da, 0, 6.283); bx.fill(); });
        bx.shadowBlur = 0;
      }
    });

    // stems + leaves
    flowers.forEach((f, i) => {
      const g = ease((T - f.delay) / 1.6);
      if (g <= 0) return;
      const sw = Math.sin(ts / 1100 + i * .9) * swayAmp;
      bx.strokeStyle = '#2d6a3a'; bx.lineCap = 'round'; bx.lineWidth = Math.max(2, H * .009); bx.beginPath();
      for (let s = 0; s <= 28; s++) { const [x, y] = pt(f, g * s / 28, sw); s ? bx.lineTo(x, y) : bx.moveTo(x, y); }
      bx.stroke();
      [.36, .6].forEach((lt, li) => {
        const lg = ease((g - lt - .05) / .3); if (lg <= 0) return;
        const [x, y] = pt(f, lt, sw), [x2, y2] = pt(f, lt + .02, sw);
        const up = Math.atan2(x2 - x, -(y2 - y)), L = H * .12 * lg;
        bx.save(); bx.translate(x, y); bx.rotate(up + f.side * (li ? -1 : 1) * 1.0);
        petal(bx, L, L * .4); bx.fillStyle = '#1f5f31'; bx.fill();
        bx.strokeStyle = '#4c9a5f'; bx.lineWidth = 1; bx.stroke();
        bx.beginPath(); bx.moveTo(0, 0); bx.lineTo(0, -L * .85); bx.strokeStyle = 'rgba(160,220,175,.4)'; bx.stroke();
        bx.restore();
      });
      const [px, py] = pt(f, g, sw); f.px = px; f.py = py;
    });

    // front paper, red ribbon and bow
    const fa = ease((T - 1) / 1);
    if (fa > 0) {
      bx.save(); bx.globalAlpha = fa;
      const W2 = H * .3, top2 = baseY - H * .3, gr2 = bx.createLinearGradient(0, top2, 0, baseY);
      gr2.addColorStop(0, '#f7f0df'); gr2.addColorStop(1, '#cbbc9d');
      paperPath(baseX, baseY, W2, top2, H, .05);
      bx.fillStyle = gr2; bx.fill(); bx.strokeStyle = 'rgba(90,72,45,.5)'; bx.lineWidth = 1; bx.stroke();
      bx.strokeStyle = 'rgba(110,90,60,.3)';
      [-.55, -.2, .2, .55].forEach(k => { bx.beginPath(); bx.moveTo(baseX, baseY); bx.lineTo(baseX + W2 * k, top2 + H * .01); bx.stroke(); });
      bx.restore();
    }
    const ba = ease((T - 2.2) / 1.1);
    if (ba > 0) {
      bx.save(); bx.globalAlpha = ba;
      const ry = baseY - H * .15, hw = H * .16;
      const rg = bx.createLinearGradient(0, ry, 0, ry + H * .03); rg.addColorStop(0, '#c8182e'); rg.addColorStop(1, '#7d0a1a');
      bx.fillStyle = rg; bx.fillRect(baseX - hw, ry, hw * 2, H * .03);
      bx.translate(baseX, ry + H * .015); bx.lineWidth = 1; bx.strokeStyle = '#4a0610';
      const BL = H * .1;
      [[-1.2, 1], [1.2, 1], [Math.PI - .3, 1.2], [Math.PI + .3, 1.2]].forEach(([a, m]) => {
        bx.save(); bx.rotate(a); rosePetal(bx, BL * m, BL * .4); bx.fillStyle = '#b0142a'; bx.fill(); bx.stroke(); bx.restore();
      });
      bx.beginPath(); bx.arc(0, 0, H * .02, 0, 6.283); bx.fillStyle = '#d02034'; bx.fill(); bx.stroke();
      bx.restore();
    }

    // roses bloom after their stems finish
    flowers.forEach((f, i) => {
      const b = ease((T - f.delay - 1.3) / 1.8);
      if (b > 0) drawRose(f.px, f.py, f.R * (.4 + .6 * b), f.pal, f.rot + Math.sin(ts / 3000 + i) * .05, b);
    });

    if (T > 5 && Math.random() < .04) { const f = flowers[(Math.random() * flowers.length) | 0]; burst(f.px, f.py, 5); }
    requestAnimationFrame(bqFrame);
  }

  /* ---------- Scene 6c: Full night sky, and a line that writes her name ---------- */
  let starsOn = false, stT0 = 0, bgStars = [], shoots = [], strokes = [], pathLen = 0, letterEnds = [], keyStars = [];
  const WRITE_START = 1.8, WRITE_TIME = 7;           // seconds: sky fades in, then the name is written
  // single-line letters S-H-A-H-D, drawn in a 0..1 box (smooth = curved through the points)
  const LETTERS = [
    [{ smooth: true, pts: [[.9,.14],[.74,.04],[.46,.02],[.2,.1],[.12,.27],[.3,.44],[.7,.56],[.88,.73],[.8,.92],[.52,.98],[.22,.95],[.08,.82]] }],
    [{ pts: [[.1,0],[.1,1],[.1,.5],[.9,.5],[.9,0],[.9,1]] }],
    [{ pts: [[.05,1],[.5,0],[.95,1],[.815,.7],[.185,.7]] }],
    [{ pts: [[.1,0],[.1,1],[.1,.5],[.9,.5],[.9,0],[.9,1]] }],
    [{ pts: [[.1,0],[.1,1]] }, { smooth: true, pts: [[.1,1],[.45,1],[.8,.88],[.93,.5],[.8,.12],[.45,0],[.1,0]] }]
  ];

  function smoothPts(pts, n) {                       // Catmull-Rom curve through the points
    const P = [pts[0]].concat(pts, [pts[pts.length - 1]]), out = [];
    for (let i = 1; i < P.length - 2; i++) {
      const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(d => .5 * ((2 * p1[d]) + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function buildStars() {
    const n = Math.round(VW * VH / 1800);
    bgStars = [];
    for (let i = 0; i < n; i++) {
      let x, y;
      if (Math.random() < .4) {                      // denser "milky way" band across the sky
        const t = Math.random(), off = (Math.random() + Math.random() + Math.random() - 1.5) * VH * .18;
        x = t * VW - off * .5; y = VH * (.85 - .7 * t) + off;
      } else { x = rnd(0, VW); y = rnd(0, VH); }
      const big = Math.random() < .04;
      bgStars.push({ x, y, big, r: big ? rnd(1.6, 2.4) : rnd(.3, 1.3), ph: rnd(0, 6.28), sp: rnd(.4, 2), vx: rnd(.01, .05) });
    }
    const w = Math.min(VW * .9 / 6.2, VH * .3 / 1.5), h = w * 1.5, gap = w * .3;
    const left = (VW - (5 * w + 4 * gap)) / 2, top = (VH - h) / 2;
    strokes = []; keyStars = []; letterEnds = []; pathLen = 0;
    LETTERS.forEach((defs, li) => {
      const ox = left + li * (w + gap);
      defs.forEach(sd => {
        const pts = (sd.smooth ? smoothPts(sd.pts, 12) : sd.pts).map(p => [ox + p[0] * w, top + p[1] * h]);
        const cum = [0];
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        const total = cum[cum.length - 1];
        strokes.push({ pts, cum, total, start: pathLen });
        let next = 0;
        for (let i = 0; i < pts.length; i++) if (cum[i] >= next) { keyStars.push({ x: pts[i][0], y: pts[i][1], at: pathLen + cum[i] }); next = cum[i] + h * .25; }
        keyStars.push({ x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], at: pathLen + total });
        pathLen += total;
      });
      letterEnds.push(pathLen);
    });
  }

  function starsLoop(ts) {
    stx.clearRect(0, 0, VW, VH);
    if (!starsOn) return;
    const T = (ts - stT0) / 1000, sky = clamp01(T / 1.8);
    const ng = stx.createRadialGradient(VW / 2, VH / 2, 0, VW / 2, VH / 2, Math.max(VW, VH) * .6);
    ng.addColorStop(0, 'rgba(140,150,190,' + (.07 * sky) + ')'); ng.addColorStop(1, 'rgba(0,0,0,0)');
    stx.fillStyle = ng; stx.fillRect(0, 0, VW, VH);

    for (const s of bgStars) {                       // the whole sky
      s.x += s.vx; if (s.x > VW + 3) s.x = -3;
      const a = Math.max(0, .35 + .4 * Math.sin(ts / 1000 * s.sp + s.ph)) * sky;
      if (s.big) {
        stx.shadowColor = 'rgba(255,255,255,.9)'; stx.shadowBlur = 8;
        stx.fillStyle = 'rgba(255,255,255,' + Math.min(1, a + .3) + ')';
        stx.beginPath(); stx.arc(s.x, s.y, s.r, 0, 6.283); stx.fill();
        stx.shadowBlur = 0; stx.strokeStyle = 'rgba(255,255,255,' + a * .35 + ')'; stx.lineWidth = 1;
        stx.beginPath(); stx.moveTo(s.x - s.r * 4, s.y); stx.lineTo(s.x + s.r * 4, s.y); stx.moveTo(s.x, s.y - s.r * 4); stx.lineTo(s.x, s.y + s.r * 4); stx.stroke();
      } else {
        stx.shadowBlur = 0; stx.fillStyle = 'rgba(255,255,255,' + a + ')'; stx.fillRect(s.x, s.y, s.r, s.r);
      }
    }
    stx.shadowBlur = 0;

    if (sky >= 1 && Math.random() < .012) shoots.push({ x: rnd(VW * .2, VW), y: rnd(0, VH * .4), vx: -rnd(9, 14), vy: rnd(4, 7), life: 1 });
    for (let i = shoots.length - 1; i >= 0; i--) {   // shooting stars
      const s = shoots[i]; s.x += s.vx; s.y += s.vy; s.life -= .02;
      if (s.life <= 0) { shoots.splice(i, 1); continue; }
      const g = stx.createLinearGradient(s.x, s.y, s.x - s.vx * 5, s.y - s.vy * 5);
      g.addColorStop(0, 'rgba(255,255,255,' + s.life + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
      stx.strokeStyle = g; stx.lineWidth = 1.6; stx.beginPath(); stx.moveTo(s.x, s.y); stx.lineTo(s.x - s.vx * 5, s.y - s.vy * 5); stx.stroke();
    }

    // the line that writes her name
    const D = pathLen * clamp01((T - WRITE_START) / WRITE_TIME), done = D >= pathLen;
    let hx = null, hy = null;
    stx.lineCap = 'round'; stx.lineJoin = 'round'; stx.lineWidth = Math.max(1.8, VH * .003);
    stx.strokeStyle = 'rgba(255,255,255,' + (done ? .8 + .2 * Math.sin(ts / 500) : .92) + ')';
    stx.shadowColor = 'rgba(255,255,255,.95)'; stx.shadowBlur = done ? 18 : 14;
    for (const st of strokes) {
      const part = Math.min(Math.max(D - st.start, 0), st.total);
      if (part <= 0) continue;
      stx.beginPath(); stx.moveTo(st.pts[0][0], st.pts[0][1]);
      let last = st.pts[0];
      for (let i = 1; i < st.pts.length; i++) {
        if (st.cum[i] <= part) { stx.lineTo(st.pts[i][0], st.pts[i][1]); last = st.pts[i]; }
        else {
          const f = (part - st.cum[i - 1]) / ((st.cum[i] - st.cum[i - 1]) || 1);
          last = [st.pts[i - 1][0] + (st.pts[i][0] - st.pts[i - 1][0]) * f, st.pts[i - 1][1] + (st.pts[i][1] - st.pts[i - 1][1]) * f];
          stx.lineTo(last[0], last[1]); break;
        }
      }
      stx.stroke(); hx = last[0]; hy = last[1];
    }
    for (const k of keyStars) {                      // bright stars appear where the line passes
      const a = clamp01((D - k.at) / 40); if (a <= 0) continue;
      stx.shadowColor = 'rgba(255,255,255,1)'; stx.shadowBlur = 12;
      stx.fillStyle = 'rgba(255,255,255,' + a + ')';
      stx.beginPath(); stx.arc(k.x, k.y, 2.2 + a * 1.4, 0, 6.283); stx.fill();
      stx.shadowBlur = 0; stx.strokeStyle = 'rgba(255,255,255,' + a * .5 + ')'; stx.lineWidth = 1;
      stx.beginPath(); stx.moveTo(k.x - 8 * a, k.y); stx.lineTo(k.x + 8 * a, k.y); stx.moveTo(k.x, k.y - 8 * a); stx.lineTo(k.x, k.y + 8 * a); stx.stroke();
    }
    stx.shadowBlur = 0;
    if (hx !== null && !done) {                      // glowing pen head with sparks
      const hg = stx.createRadialGradient(hx, hy, 0, hx, hy, 20);
      hg.addColorStop(0, 'rgba(255,255,255,1)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
      stx.fillStyle = hg; stx.beginPath(); stx.arc(hx, hy, 20, 0, 6.283); stx.fill();
      if (Math.random() < .5) burst(hx, hy, 1);
    }
    requestAnimationFrame(starsLoop);
  }

  /* ---------- Scene switching ---------- */
  const scenes = {
    start: $('s-start'), hack: $('s-hack'), count: $('s-count'), title: $('s-title'),
    heart: $('s-heart'), bouquet: $('s-bouquet'), log: $('s-log'), stars: $('s-stars'), ask: $('s-ask'), letter: $('s-letter'), final: $('s-final')
  };
  function show(name) {
    Object.keys(scenes).forEach(k => scenes[k].classList.toggle('on', k === name));
  }

  /* ---------- Timeline ---------- */
  async function countdown() {
    show('count');
    const cd = $('cd'), num = $('num'), notes = { 3: 523.3, 2: 659.3, 1: 784 };
    for (const n of [3, 2, 1]) {
      num.textContent = n;
      cd.className = 'cd'; void cd.offsetWidth; cd.className = 'cd run';
      thump(); bell(notes[n], .08, 1.2); noise(.08, .05, 5000, 3);
      sparkleAround(VW / 2, VH / 2, Math.min(VW, VH) * .14, Math.min(VW, VH) * .32, 14);
      await sleep(CFG.countdownStep - 250);
      cd.className = 'cd out';
      await sleep(250);
    }
  }

  async function decrypt(el, text, ms) {            // letters scramble, then settle one by one
    const pool = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&@', steps = Math.round(ms / 50);
    for (let s = 0; s <= steps; s++) {
      el.textContent = [...text].map((ch, i) => s / steps > (i + 1) / (text.length + 1) ? ch : pool[(Math.random() * pool.length) | 0]).join('');
      await sleep(50);
    }
    el.textContent = text;
  }

  async function celebrate() {
    show('title');
    floatTarget = CFG.celebrateParticles;
    reveal(); petalCols = SIL; decrypt($('title-name'), 'SHAHD', 1600);
    confettiRate = .35; confetti = true;
    await sleep(CFG.celebrateTime);
    confetti = false;
  }

  async function heart() {
    floatTarget = 0;
    buildHeart(); heartOn = true;
    requestAnimationFrame(heartLoop);
    show('heart');
    thump();
    const beat = setInterval(thump, 850);          // heartbeat in sync with the pulse
    await sleep(CFG.heartTime);
    clearInterval(beat);
  }

  async function bouquet() {
    show('bouquet');
    setTimeout(() => { heartOn = false; }, 1000);
    buildBouquet();
    startBouquetMusic();
    bqOn = true; bqStart = performance.now();
    requestAnimationFrame(bqFrame);
    floatTarget = CFG.finalParticles;
    petalCols = RED; confettiRate = .07; confetti = true;   // a few red petals drifting down
    const scale = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5, 1568];
    flowers.forEach((f, i) => setTimeout(() => bell(scale[i], .06), (f.delay + 1.5) * 1000));
    await sleep(5200);                              // let the roses bloom first
    if (voiceOk) {                                  // play the voice note (assets/voice.mp3) and wait for it
      const musicWas = song.volume; if (!song.paused) song.volume = Math.min(song.volume, .15);
      try {
        voice.currentTime = 0; await voice.play();
        await new Promise(r => { voice.onended = r; setTimeout(r, 120000); });
      } catch (e) {}
      song.volume = musicWas;
      await sleep(900);
    } else {
      await sleep(Math.max(0, CFG.bouquetTime - 5200));
    }
    confetti = false;
  }

  async function timeline() {
    setTimeout(() => { bqOn = false; }, 1000);              // bouquet canvas can stop once it has faded
    if (!CFG.timeline.length) return;
    const box = $('logbox'); box.innerHTML = '';
    show('log');
    await sleep(900);
    await typeLine(box, '$ git log', 'cmd', 45);
    await sleep(500);
    const notes = [659.3, 784, 880, 1046.5, 1174.7];
    for (let i = 0; i < CFG.timeline.length; i++) {
      const hash = Array.from({ length: 7 }, () => '0123456789abcdef'[(Math.random() * 16) | 0]).join('');
      await typeLine(box, 'commit ' + hash, 'hash', 20);
      await typeLine(box, 'Author: ' + CFG.author, 'auth', 16);
      await typeLine(box, '    ' + CFG.timeline[i], 'msg', 38);
      bell(notes[i % notes.length], .06, 1.6);
      await sleep(900);
    }
    await sleep(1200);
  }

  async function stars() {
    floatTarget = 0;
    show('stars'); buildStars(); starsOn = true; stT0 = performance.now();
    requestAnimationFrame(starsLoop);
    const pent = [784, 880, 1046.5, 1174.7, 1318.5];
    letterEnds.forEach((e, i) => setTimeout(() => { bell(pent[i % 5], .06, 2); vib(20); }, (WRITE_START + WRITE_TIME * e / pathLen) * 1000));
    pad([196, 261.6, 329.6], 10, .03);               // soft night pad
    await sleep((WRITE_START + WRITE_TIME + 3) * 1000);
  }

  function askGift() {
    return new Promise(resolve => {
      const yes = $('yes'), no = $('no'), sc = scenes.ask;
      const labels = ['لأ', 'متأكدة؟', 'حاولي تاني', 'مش هتعرفي', 'ماتتعبيش نفسك', 'برضو؟', 'خلاص..', 'لأ!'];
      let tries = 0, last = 0, px = -999, py = -999, scale = 1;
      yes.addEventListener('click', () => resolve());
      const flee = () => {                           // the "no" button runs away, forever
        const now = performance.now(); if (now - last < 140) return; last = now;
        if (!no.dataset.free) {                      // leave the layout and become free-floating
          const r = no.getBoundingClientRect();
          no.style.position = 'fixed'; no.style.left = r.left + 'px'; no.style.top = r.top + 'px';
          no.dataset.free = '1'; void no.offsetWidth;
        }
        tries++; no.textContent = labels[tries % labels.length];
        scale = Math.max(.6, scale - .03); no.style.transform = 'scale(' + scale + ')';
        const bw = no.offsetWidth, bh = no.offsetHeight, yr = yes.getBoundingClientRect();
        let best = null, bestD = -1;
        for (let k = 0; k < 30; k++) {
          const x = rnd(12, VW - bw - 12), y = rnd(12, VH - bh - 12);
          const d = Math.hypot(x + bw / 2 - px, y + bh / 2 - py);
          const over = x < yr.right + 20 && x + bw > yr.left - 20 && y < yr.bottom + 20 && y + bh > yr.top - 20;
          if (!over && d > bestD) { bestD = d; best = [x, y]; }
          if (!over && d > Math.min(VW, VH) * .45) break;
        }
        if (best) { no.style.left = best[0] + 'px'; no.style.top = best[1] + 'px'; }
        beep(300 + (tries % 8) * 60, .08, 'triangle', .05); vib(15);
      };
      const near = e => {                            // runs as soon as a finger/cursor gets close
        px = e.clientX; py = e.clientY;
        const r = no.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const radius = Math.max(r.width, r.height) / 2 + (e.pointerType === 'touch' ? 70 : 110);
        if (Math.hypot(px - cx, py - cy) < radius) flee();
      };
      sc.addEventListener('pointermove', near);
      sc.addEventListener('pointerdown', near);
      no.addEventListener('pointerdown', e => { e.preventDefault(); px = e.clientX; py = e.clientY; flee(); });
      no.addEventListener('click', e => e.preventDefault());
      show('ask');
      setTimeout(() => { starsOn = false; }, 1000);
    });
  }

  async function yesBurst() {
    vib([60, 40, 60, 40, 200]);
    const notes = [523.3, 659.3, 784, 1046.5, 1318.5, 1568];
    for (let i = 0; i < 7; i++) {
      petalBurst(rnd(VW * .15, VW * .85), rnd(VH * .35, VH * .8), 34);
      bell(notes[i % 6], .07, 1.8);
      await sleep(260);
    }
    await sleep(1300);
  }

  async function letter() {                       // the text lives in index.html (#lbody), one <p> per sentence
    show('letter');
    floatTarget = CFG.finalParticles;
    const ps = [...document.querySelectorAll('#lbody p')], notes = [659.3, 784, 880, 1046.5];
    await sleep(1800);                            // the date appears first
    for (let i = 0; i < ps.length; i++) {
      ps[i].classList.add('show');
      bell(notes[i % notes.length], .04, 1.6);
      ps[i].scrollIntoView({ behavior: 'smooth', block: 'center' });
      await sleep(1000 + ps[i].textContent.length * 32);
    }
    await new Promise(r => { $('lnext').classList.add('show'); $('lnext').addEventListener('click', r, { once: true }); });
  }

  let finalReady = false;
  async function finale() {
    show('final');
    floatTarget = CFG.finalParticles;
    setTimeout(() => { bqOn = false; }, 1000);
    bell(1046.5, .07, 3); setTimeout(() => bell(1568, .05, 3), 500);
    finalReady = true;
  }

  /* ---------- Fake "hack" sequence (harmless: just text and sound) ---------- */
  async function typeLine(box, text, cls, speed) {
    const row = document.createElement('div');
    if (cls) row.className = cls;
    box.appendChild(row);
    let i = 0;
    for (const ch of text) {
      row.textContent += ch;
      if (i++ % 3 === 0) beep(1800 + rnd(0, 600), .015, 'square', .015);
      await sleep(speed || 22);
    }
    return row;
  }
  async function deviceLines() {
    const ua = navigator.userAgent, out = [];
    let os = 'Unknown';
    if (/iPhone|iPad|iPod/.test(ua)) {
      const m = ua.match(/OS (\d+)[._](\d+)/);
      os = (/iPad/.test(ua) ? 'iPadOS' : 'iOS') + (m ? ' ' + m[1] + '.' + m[2] : '');
    } else if (/Android ([\d.]+)/.test(ua)) os = 'Android ' + RegExp.$1;
    else if (/Windows/.test(ua)) os = 'Windows';
    else if (/Mac OS/.test(ua)) os = 'macOS';
    else if (/Linux/.test(ua)) os = 'Linux';
    out.push('> device ......... ' + (/iPhone/.test(ua) ? 'iPhone' : os));
    out.push('> system ......... ' + os);
    out.push('> screen ......... ' + Math.round(screen.width * DPR) + 'x' + Math.round(screen.height * DPR));
    if (navigator.hardwareConcurrency) out.push('> cpu cores ...... ' + navigator.hardwareConcurrency);
    try { if (navigator.getBattery) { const b = await navigator.getBattery(); out.push('> battery ........ ' + Math.round(b.level * 100) + '%'); } } catch (e) {}
    if (navigator.connection && navigator.connection.effectiveType) out.push('> network ........ ' + navigator.connection.effectiveType.toUpperCase());
    try { out.push('> timezone ....... ' + Intl.DateTimeFormat().resolvedOptions().timeZone); } catch (e) {}
    out.push('> language ....... ' + (navigator.language || '??'));
    out.push('> local time ..... ' + new Date().toLocaleTimeString());
    return out;
  }

  async function hack() {
    const sc = scenes.hack, term = $('term'), bar = $('bar'), fill = $('barfill'), granted = $('granted');
    show('hack'); startDrone();
    sc.classList.add('shake'); glitchSound(); await sleep(350); sc.classList.remove('shake');
    await typeLine(term, '> SYSTEM BREACH DETECTED', 'warn');
    await sleep(300);
    for (const line of await deviceLines()) {            // read locally in the browser, never sent anywhere
      await typeLine(term, line); vib(30); await sleep(220);
    }
    await sleep(250);
    const steps = ['> bypassing firewall ........ OK', '> accessing camera .......... OK',
                   '> accessing gallery ......... OK', '> accessing messages ........ OK'];
    for (const s of steps) {
      await typeLine(term, s);
      glitchSound(); sc.classList.add('shake'); await sleep(140); sc.classList.remove('shake');
      await sleep(260);
    }
    await typeLine(term, '> downloading data...');
    bar.style.opacity = 1;
    for (let p = 0; p <= 100; p += 2) {
      fill.style.width = p + '%';
      if (p % 10 === 0) beep(400 + p * 8, .05, 'square', .04);
      if (p > 60) sc.classList.toggle('shake', p % 6 === 0);
      await sleep(45);
    }
    sc.classList.remove('shake');
    await sleep(300);
    granted.classList.add('on'); sc.classList.add('shake');
    beep(110, .7, 'sawtooth', .12, 55); noise(.4, .2, 600, 1);
    await sleep(1200);
    sc.classList.remove('shake'); stopDrone();
    granted.style.display = 'none'; bar.style.display = 'none'; term.innerHTML = '';
    await sleep(600);
    await typeLine(term, '> but wait...', 'warn', 60);
    await sleep(900);
    await typeLine(term, '> this is not a hack.', 'warn', 55);
    await sleep(1300);
    // cut to black with a flash and a deep boom
    $('flash').classList.add('go');
    beep(70, 1.4, 'sine', .4, 28); noise(.3, .25, 300, 1);
    show('');
    matrixRun = false; mx.classList.add('off');
    await sleep(2000);
  }

  let started = false;
  async function start() {
    if (started) return;
    started = true;
    $('go').disabled = true;
    scareSound();
    [song, voice].forEach(el => {                     // iOS: unlock audio elements during the tap
      try {
        el.muted = true;
        const up = el.play();
        if (up && up.then) up.then(() => { el.pause(); el.currentTime = 0; el.muted = false; if (el === voice) voiceOk = true; })
                             .catch(() => { el.muted = false; });
        else el.muted = false;
      } catch (e) { el.muted = false; }
    });
    await sleep(900);
    scenes.start.classList.remove('on');
    await hack();
    await countdown();
    await celebrate();
    await heart();
    await bouquet();
    await timeline();
    await stars();
    await askGift();
    await yesBurst();
    await letter();
    await finale();
  }

  /* ---------- Intro: terminal boot lines, then the button appears ---------- */
  async function bootSequence() {
    const box = $('boot');
    const lines = ['> initializing system...', '> scanning for signal...', '> target found: SHAHD'];
    await sleep(600);
    for (const text of lines) {
      const row = document.createElement('div');
      row.className = 'cur';
      box.appendChild(row);
      for (const ch of text) { row.textContent += ch; await sleep(28); }
      row.classList.remove('cur');
      await sleep(350);
    }
    await sleep(300);
    $('go').classList.remove('pre');
    document.querySelector('.hint').classList.remove('pre');
  }

  /* ---------- Init ---------- */
  window.addEventListener('resize', resize);
  resize();
  matrixLoop();
  fxLoop();
  $('go').addEventListener('click', start);
  scenes.final.addEventListener('pointerdown', e => {      // tap the last screen: red petals + a bell
    if (!finalReady) return;
    petalBurst(e.clientX, e.clientY, 26);
    bell([784, 880, 1046.5, 1174.7, 1318.5][(Math.random() * 5) | 0], .05, 1.6);
    vib(25);
  });
  bootSequence();
})();
