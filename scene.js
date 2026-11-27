/* =====================================================================
   PARADE GROUND — pixel-art intro scene
   Squad marches in from the right, halts, faces front, salutes while
   a jet formation flies over left → right, then the portfolio UI
   is revealed (app.js listens for the "scene:reveal" event).
   Everything is drawn in code at a low internal resolution and scaled
   up with image-rendering: pixelated.
   ===================================================================== */
(() => {
  const cvs = document.getElementById('scene');
  const ctx = cvs.getContext('2d');
  const bg = document.createElement('canvas');      // static background layer
  const bctx = bg.getContext('2d');
  const bubble = document.getElementById('bubble');

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- palette ----------
  const C = {
    sky: ['#141834', '#232650', '#3b3264', '#62406e', '#93506c', '#c8655f', '#e9895c', '#f6b56c'],
    sun: '#ffd27a', sunCore: '#fff1b8',
    mtnFar: '#5d4266', mtnNear: '#3c2f50',
    grass: '#34432c', grassD: '#2a3724', grassL: '#435636',
    runway: '#26262f', runwayLine: '#d8cfa0',
    hangar: '#4a4f5e', hangarRoof: '#5f6576', hangarD: '#2b2e39', lit: '#f3c46c',
    tower: '#545a68', towerD: '#3c414d', glass: '#ffd98a',
    plane: '#3a3f4e', planeD: '#2c303c',
    curb: '#8b8b86', asphalt: '#33343c', asphaltL: '#3c3d46', asphaltD: '#2b2c33', paint: '#d9c46a',
    fence: '#6b6c70',
    out: '#1b1f14',
  };
  const SOLDIER = {
    camo1: '#6b7349', camo2: '#545b37', camo3: '#8d8b5d', skin: '#d29a6a', skinD: '#a6704b',
    boot: '#3a2c1e', cap: '#5f6841', capD: '#454c2e', belt: '#2d2a1d', eye: '#1a1a1a',
  };
  const SOLDIER_BACK = {
    camo1: '#575e3c', camo2: '#454b2e', camo3: '#72714c', skin: '#b5835a', skinD: '#8d5f40',
    boot: '#2f2418', cap: '#4d5535', capD: '#383e26', belt: '#25221a', eye: '#141414',
  };

  // ---------- seeded random so the background is stable ----------
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---------- layout ----------
  let W, H, S, horizon, paradeTop, feetY, sp, n, startX, targetX, marchDur;
  let stars = [], clouds = [];

  function resize() {
    const vw = innerWidth, vh = innerHeight;
    S = Math.max(2, Math.round(vh / 200));
    if (vw / S < 110) S = Math.max(2, Math.floor(vw / 110));
    W = Math.ceil(vw / S); H = Math.ceil(vh / S);
    cvs.width = bg.width = W; cvs.height = bg.height = H;
    cvs.style.width = W * S + 'px'; cvs.style.height = H * S + 'px';

    horizon = Math.round(H * 0.6);
    paradeTop = Math.round(H * 0.72);
    feetY = Math.round(H * 0.9);

    sp = 13;                                                     // spacing between soldiers
    n = Math.max(3, Math.min(8, Math.floor((W * 0.62) / sp)));   // soldiers per file
    const formW = (n - 1) * sp;
    targetX = Math.round(W * 0.5 - formW / 2);                   // where the lead soldier halts
    startX = W + 8;
    marchDur = Math.min(5.5, Math.max(3.5, (startX - targetX) / 30));

    seed = 7;
    stars = Array.from({ length: Math.round(W * H / 900) }, () => ({
      x: Math.floor(rnd() * W), y: Math.floor(rnd() * horizon * 0.55),
      p: rnd() * 6.28, b: rnd() > 0.85,
    }));
    clouds = Array.from({ length: Math.max(3, Math.round(W / 110)) }, (_, i) => ({
      x: rnd() * W, y: Math.round(H * (0.1 + rnd() * 0.3)), w: 14 + Math.floor(rnd() * 22),
      v: 1 + rnd() * 1.5,
    }));
    drawBackground();
  }

  // ---------- pixel helpers ----------
  const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

  function drawBackground() {
    const g = bctx;
    g.clearRect(0, 0, W, H);

    // sky — banded gradient with checkerboard dithering between bands
    const cols = C.sky, last = cols.length - 1;
    for (let y = 0; y < horizon; y++) {
      const t = Math.pow(y / horizon, 1.15) * last;
      const i = Math.min(last - 1, Math.floor(t)), f = t - i;
      if (f < 0.4 || f > 0.6) { R(g, cols[f < 0.4 ? i : i + 1], 0, y, W, 1); continue; }
      for (let x = 0; x < W; x++) R(g, cols[(x + y) & 1 ? i : i + 1], x, y, 1, 1);
    }

    // sun, sitting on the mountains
    const sx = Math.round(W * 0.74), sy = horizon - 10, sr = 15;
    for (let y = -sr; y <= sr; y++) for (let x = -sr; x <= sr; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d <= sr) R(g, d < sr - 5 ? C.sunCore : C.sun, sx + x, sy + y, 1, 1);
      else if (d <= sr + 3 && (x + y) & 1) R(g, C.sun, sx + x, sy + y, 1, 1);
    }

    // mountains — two ridgelines
    ridge(g, C.mtnFar, horizon - 22, 10, 0.045, 3);
    ridge(g, C.mtnNear, horizon - 10, 6, 0.08, 11);

    // airfield ground
    R(g, C.grass, 0, horizon, W, paradeTop - horizon);
    seed = 99;
    for (let i = 0; i < W * 2; i++) R(g, rnd() > 0.5 ? C.grassD : C.grassL, rnd() * W, horizon + rnd() * (paradeTop - horizon), 1, 1);

    // hangars
    hangar(g, Math.round(W * 0.06), horizon + 2, 48, 19);
    if (W > 260) hangar(g, Math.round(W * 0.06) + 54, horizon + 2, 34, 14);

    // parked transport plane
    if (W > 200) transport(g, Math.round(W * 0.5), horizon + 5);

    // control tower
    tower(g, Math.round(W * 0.88), horizon + 2);

    // runway
    const ry = horizon + 6;
    R(g, C.runway, 0, ry, W, 5);
    R(g, '#3a3a45', 0, ry, W, 1);
    for (let x = 2; x < W; x += 10) R(g, C.runwayLine, x, ry + 2, 5, 1);

    // fence along the parade ground
    const fy = paradeTop - 2;
    for (let x = 0; x < W; x++) {
      for (let y = fy - 7; y < fy; y++) if ((x + y) % 3 === 0) R(g, 'rgba(120,122,128,.55)', x, y, 1, 1);
    }
    R(g, C.fence, 0, fy - 8, W, 1);
    for (let x = 3; x < W; x += 12) R(g, '#55565a', x, fy - 9, 1, 9);

    // curb + parade asphalt
    R(g, C.curb, 0, fy, W, 1);
    R(g, '#6b6b67', 0, fy + 1, W, 1);
    R(g, C.asphalt, 0, paradeTop, W, H - paradeTop);
    seed = 4242;
    for (let i = 0; i < W * (H - paradeTop) / 6; i++) {
      R(g, rnd() > 0.5 ? C.asphaltL : C.asphaltD, rnd() * W, paradeTop + rnd() * (H - paradeTop), 1, 1);
    }
    // painted parade markings
    for (let x = 4; x < W; x += 8) R(g, C.paint, x, feetY + 4, 4, 1);
    for (let i = 0; i < n; i++) R(g, '#c8c8c0', targetX + i * sp - 1, feetY + 2, 3, 1);
  }

  function ridge(g, col, base, amp, freq, phase) {
    for (let x = 0; x < W; x++) {
      const h = Math.round(
        Math.sin(x * freq + phase) * amp * 0.6 +
        Math.sin(x * freq * 2.3 + phase * 2) * amp * 0.3 +
        Math.sin(x * freq * 5.1 + phase) * amp * 0.12);
      R(g, col, x, base - h, 1, horizon - (base - h) + 1);
    }
  }

  function hangar(g, x, base, w, h) {
    for (let dx = 0; dx < w; dx++) {
      const t = (dx / (w - 1)) * 2 - 1;
      const top = Math.round(h * (1 - 0.45 * t * t));   // arched roof
      R(g, C.hangar, x + dx, base - top, 1, top);
      R(g, C.hangarRoof, x + dx, base - top, 1, 2);
      if (dx % 4 === 0) R(g, C.hangarD, x + dx, base - top + 2, 1, top - 2);
    }
    const dw = Math.round(w * 0.6), dh = Math.round(h * 0.55), dx0 = x + Math.round((w - dw) / 2);
    R(g, C.hangarD, dx0, base - dh, dw, dh);
    R(g, C.lit, dx0 + 2, base - dh + 2, dw - 4, 2);
    R(g, '#8a6a3a', dx0 + 2, base - 3, dw - 4, 1);
  }

  function transport(g, x, base) {
    // a generic high-wing cargo plane silhouette, nose left
    R(g, C.plane, x, base - 6, 36, 5);         // fuselage
    R(g, C.plane, x - 3, base - 5, 3, 3);      // nose
    R(g, '#8fb2c8', x - 2, base - 5, 2, 1);    // cockpit glass
    R(g, C.plane, x + 34, base - 9, 4, 4);     // tail rising
    R(g, C.plane, x + 33, base - 15, 4, 7);    // fin
    R(g, C.planeD, x + 8, base - 7, 20, 1);    // wing (edge-on)
    R(g, C.planeD, x + 11, base - 9, 2, 2);    // engines
    R(g, C.planeD, x + 21, base - 9, 2, 2);
    R(g, C.planeD, x + 6, base - 1, 2, 2);     // gear
    R(g, C.planeD, x + 24, base - 1, 3, 2);
  }

  function tower(g, x, base) {
    R(g, C.tower, x - 3, base - 26, 6, 26);
    R(g, C.towerD, x + 1, base - 26, 2, 26);
    R(g, C.towerD, x - 7, base - 33, 14, 1);
    R(g, C.tower, x - 6, base - 32, 12, 6);
    R(g, C.glass, x - 5, base - 31, 10, 3);
    for (let i = 0; i < 4; i++) R(g, C.towerD, x - 4 + i * 3, base - 31, 1, 3);
    R(g, C.towerD, x - 7, base - 26, 14, 1);
    R(g, '#2b2e38', x, base - 40, 1, 7);       // antenna
  }

  // ---------- dynamic layers ----------
  function drawClouds(t) {
    for (const c of clouds) {
      const x = Math.round(((c.x + t * c.v) % (W + 60)) - 30), y = c.y, w = c.w;
      R(ctx, '#b77a8c', x + 2, y + 3, w, 2);
      R(ctx, '#e3a0a0', x, y + 1, w, 3);
      R(ctx, '#e3a0a0', x + 3, y - 1, Math.round(w * 0.5), 2);
      R(ctx, '#f2c0a8', x + 4, y - 1, Math.round(w * 0.3), 1);
    }
  }

  function drawStars(t) {
    for (const s of stars) {
      const tw = Math.sin(t * 2 + s.p);
      if (tw < -0.6) continue;
      R(ctx, s.b && tw > 0.5 ? '#ffffff' : 'rgba(255,255,255,.55)', s.x, s.y, 1, 1);
    }
  }

  function drawLights(t) {
    // tower beacon
    const tx = Math.round(W * 0.88), base = horizon + 2;
    if ((t * 1.2) % 1 < 0.5) { R(ctx, '#ff3b30', tx, base - 41, 1, 1); R(ctx, 'rgba(255,59,48,.35)', tx - 1, base - 42, 3, 3); }
    // runway edge lights with a "rabbit" running along them
    const ry = horizon + 6, k = Math.floor(t * 14) % Math.ceil(W / 6);
    for (let i = 0, x = 1; x < W; x += 6, i++) {
      const on = i === k || i === k - 1;
      R(ctx, on ? '#ffffff' : '#f3b84c', x, ry - 1, 1, 1);
      R(ctx, '#f3b84c', x + 3, ry + 5, 1, 1);
    }
  }

  function drawFlag(t) {
    const px = Math.round(W * (W > 260 ? 0.69 : 0.8)), base = paradeTop + 8, top = Math.max(8, base - 64);
    R(ctx, '#2a2a2e', px - 2, base - 1, 5, 2);
    R(ctx, '#c9c9cf', px, top, 1, base - top);
    R(ctx, '#e6c35a', px - 1, top - 2, 3, 2);
    // Canadian flag: red | white with maple leaf | red  (4 : 9 : 4)
    const fw = 17, fh = 9;
    for (let x = 0; x < fw; x++) {
      const wy = Math.round(Math.sin(t * 5 - x * 0.55) * 1.1 * (x / fw));
      for (let y = 0; y < fh; y++) {
        let col = x < 4 || x > 12 ? '#d52b1e' : '#f4f1ea';
        const lx = x - 5, ly = y - 1;
        if (lx >= 0 && lx < 7 && ly >= 0 && ly < MAPLE.length && MAPLE[ly][lx] === '#') col = '#d52b1e';
        if (x === 0 || x === 4 || x === 12) col = shade(col, y);
        R(ctx, col, px + 1 + x, top + 1 + y + wy, 1, 1);
      }
    }
  }
  const MAPLE = [
    '...#...',
    '#.###.#',
    '#######',
    '.#####.',
    '..###..',
    '...#...',
    '...#...',
  ];
  // a touch of shading in the fold columns so the wave reads
  const shade = (col) => col === '#d52b1e' ? '#b8241a' : '#ddd9cf';

  function drawWindsock(t) {
    const x = Math.round(W * 0.44), base = horizon + 5;
    if (W < 220) return;
    R(ctx, '#7a7a80', x, base - 9, 1, 9);
    const flap = Math.round(Math.sin(t * 6));
    for (let i = 0; i < 6; i++) R(ctx, i % 2 ? '#efe9dc' : '#ff7a2f', x + 1 + i, base - 9 + (i > 3 ? flap : 0), 1, 2);
  }

  // ---------- soldiers ----------
  function soldierSide(x, y, frame, P) {
    const ph = (frame / 8) * Math.PI * 2;
    const s = Math.round(Math.sin(ph) * 3);
    const bob = s === 0 ? -1 : 0;
    R(ctx, 'rgba(0,0,0,.3)', x - 4, y + 1, 8, 1);
    leg(x, y, -s, P.camo2, P, bob);                   // far leg
    // far arm (behind torso)
    arm(x, y + bob, s, P.camo2, P);
    R(ctx, P.camo1, x - 2, y - 14 + bob, 5, 6);       // torso
    R(ctx, P.camo2, x - 1, y - 13 + bob, 1, 1);
    R(ctx, P.camo3, x + 1, y - 11 + bob, 1, 1);
    R(ctx, P.camo2, x + 2, y - 10 + bob, 1, 1);
    R(ctx, P.belt, x - 2, y - 8 + bob, 5, 1);
    leg(x, y, s, P.camo1, P, bob);                    // near leg
    arm(x, y + bob, -s, P.camo1, P);                  // near arm
    // head (facing left)
    R(ctx, P.skin, x - 2, y - 18 + bob, 4, 4);
    R(ctx, P.skinD, x + 1, y - 17 + bob, 1, 2);
    R(ctx, P.skin, x - 3, y - 16 + bob, 1, 1);        // nose
    R(ctx, P.eye, x - 1, y - 17 + bob, 1, 1);
    // patrol cap
    R(ctx, P.cap, x - 2, y - 20 + bob, 5, 2);
    R(ctx, P.capD, x - 4, y - 18 + bob, 3, 1);        // brim
    R(ctx, P.cap, x - 2, y - 18 + bob, 4, 1);
  }
  function leg(x, y, off, col, P, bob) {
    const top = y - 7 + bob, rows = y - 2 - top + 1;
    for (let r = 0; r < rows; r++) {
      const lx = x - 1 + Math.round(off * (r / (rows - 1)));
      R(ctx, col, lx, top + r, 2, 1);
    }
    R(ctx, P.boot, x - 2 + off, y - 1, 3, 2);
  }
  function arm(x, y, swing, col, P) {
    for (let r = 0; r < 5; r++) R(ctx, col, x + Math.round(swing * 0.7 * (r / 4)), y - 13 + r, 2, 1);
    R(ctx, P.skin, x + Math.round(swing * 0.7), y - 8, 2, 1);
  }

  // salute: 0 = attention, 1 = arm coming up, 2 = full salute
  function soldierFront(x, y, salute, P) {
    R(ctx, 'rgba(0,0,0,.3)', x - 4, y + 1, 9, 1);
    R(ctx, P.boot, x - 3, y - 1, 3, 2);
    R(ctx, P.boot, x + 1, y - 1, 3, 2);
    R(ctx, P.camo1, x - 2, y - 7, 2, 6);
    R(ctx, P.camo1, x + 1, y - 7, 2, 6);
    R(ctx, P.camo1, x - 2, y - 7, 5, 2);
    R(ctx, P.camo2, x + 1, y - 5, 1, 3);
    R(ctx, P.belt, x - 3, y - 8, 7, 1);
    R(ctx, P.camo1, x - 3, y - 14, 7, 6);
    R(ctx, P.camo2, x - 2, y - 12, 1, 1);
    R(ctx, P.camo3, x + 1, y - 13, 1, 1);
    R(ctx, P.camo2, x + 2, y - 10, 1, 1);
    R(ctx, P.camo3, x - 1, y - 9, 1, 1);
    R(ctx, '#d52b1e', x + 2, y - 13, 1, 1);          // shoulder patch
    // left arm (viewer's right) always at side
    R(ctx, P.camo2, x + 4, y - 14, 1, 6);
    R(ctx, P.skin, x + 4, y - 8, 1, 1);
    // right arm (viewer's left)
    if (salute === 0) {
      R(ctx, P.camo2, x - 4, y - 14, 1, 6);
      R(ctx, P.skin, x - 4, y - 8, 1, 1);
    } else if (salute === 1) {
      R(ctx, P.camo2, x - 5, y - 14, 2, 3);
      R(ctx, P.camo2, x - 4, y - 12, 2, 1);
      R(ctx, P.skin, x - 2, y - 13, 1, 2);
    } else {
      R(ctx, P.camo2, x - 7, y - 14, 4, 1);          // upper arm out at shoulder height
      R(ctx, P.camo2, x - 7, y - 15, 2, 1);
      R(ctx, P.camo2, x - 6, y - 16, 2, 1);          // forearm angling up
      R(ctx, P.camo2, x - 5, y - 17, 1, 1);
    }
    // head
    R(ctx, P.skin, x - 2, y - 18, 5, 4);
    R(ctx, P.skinD, x - 2, y - 15, 5, 1);
    R(ctx, P.eye, x - 1, y - 16, 1, 1);
    R(ctx, P.eye, x + 1, y - 16, 1, 1);
    // cap
    R(ctx, P.cap, x - 3, y - 20, 7, 2);
    R(ctx, P.capD, x - 3, y - 18, 7, 1);
    if (salute === 2) { R(ctx, P.skin, x - 4, y - 18, 2, 1); R(ctx, P.skin, x - 4, y - 17, 1, 1); }  // hand at the brim
  }

  // ---------- jets + smoke ----------
  const smoke = [];
  function jet(x, y, t) {
    const b = '#7c8798', d = '#525b6b', l = '#a7b1c0';
    R(ctx, b, x, y - 1, 19, 3);           // fuselage
    R(ctx, l, x + 2, y - 1, 15, 1);
    R(ctx, b, x + 19, y, 3, 1);           // nose
    R(ctx, '#3a4250', x + 21, y, 1, 1);
    R(ctx, '#9fd8ff', x + 13, y - 2, 4, 1); // canopy
    R(ctx, '#d6f0ff', x + 15, y - 2, 1, 1);
    R(ctx, d, x + 5, y + 2, 10, 1);       // wing
    R(ctx, d, x + 7, y + 3, 6, 1);
    R(ctx, b, x + 1, y - 2, 4, 1);        // tail fin
    R(ctx, b, x, y - 3, 3, 1);
    R(ctx, b, x, y - 4, 2, 1);
    R(ctx, d, x + 1, y + 2, 3, 1);        // stabilizer
    R(ctx, (t * 30 | 0) % 2 ? '#ffb347' : '#ff6b3d', x - 2, y, 2, 1);  // afterburner
  }

  // ---------- cargo plane taking off (rolls in from the left, rotates, climbs out right) ----------
  function takeoffAt(t) {
    // first departure 40 s after the page loads, then one every 30 s
    if (t < 40) return;
    const tau = (t - 40) % 30;
    const run = W / 12 * tau + W / 30 * tau * tau;
    const x = -45 + run, rotateX = W * 0.46;
    const over = Math.max(0, x - rotateX);
    const alt = over * 0.32 + over * over * 0.0008;
    const pitch = Math.min(0.3, over * 0.012);
    const wheelsY = horizon + 9 - alt;
    if (x > W + 60 || wheelsY < -30) return;

    const px = Math.round(x), py = Math.round(wheelsY);
    // shadow on the runway, fading as it climbs
    if (alt < 18) R(ctx, `rgba(0,0,0,${0.35 * (1 - alt / 18)})`, px + 4, horizon + 10, 30, 1);

    const P = (c, lx, ly, w, h) => {
      for (let i = 0; i < w; i++) {
        const cx = lx + i;
        R(ctx, c, px + cx, py + ly - Math.round((cx - 10) * pitch), 1, h);
      }
    };
    const body = '#6a7183', hi = '#8b93a5', belly = '#4b5162', dk = '#3a3f4d';
    P(body, 2, -7, 32, 5);                 // fuselage
    P(hi, 4, -7, 28, 1);
    P(belly, 4, -3, 28, 1);
    P(body, 34, -6, 3, 4);                 // nose
    P(body, 37, -5, 1, 2);
    P('#9fd8ff', 33, -6, 3, 1);            // cockpit
    P(body, 0, -8, 4, 4);                  // tail rising
    P(body, 0, -13, 4, 5);                 // fin
    P(body, 0, -15, 2, 2);
    P(dk, 0, -9, 7, 1);                    // stabilizer
    P('#d52b1e', 1, -12, 2, 2);            // tail roundel
    P(dk, 11, -8, 17, 1);                  // high wing
    P(dk, 14, -7, 3, 2);                   // engines
    P(dk, 22, -7, 3, 2);
    const blur = (t * 40 | 0) % 2 ? '#c9ccd4' : '#9aa0ac';
    P(blur, 17, -9, 1, 4);                 // props
    P(blur, 25, -9, 1, 4);
    if (alt < 10) {                        // landing gear, retracts after liftoff
      P(dk, 8, -2, 2, 1); P('#1e1f24', 8, -1, 3, 1);
      P(dk, 25, -2, 2, 1); P('#1e1f24', 25, -1, 3, 1);
      P(dk, 33, -2, 1, 1); P('#1e1f24', 33, -1, 2, 1);
    }
    if ((t * 1.5) % 1 < 0.3) P('#ff4a3d', 0, -16, 1, 1);   // beacon
    if (over > 0 && over < 30) {           // engine haze on rotation
      for (let i = 0; i < 3; i++) R(ctx, 'rgba(220,215,205,.25)', px - 4 - i * 3, py - 4 + i, 3, 1);
    }
  }

  // ---------- timeline ----------
  const T = {};       // filled in on start()
  let t0 = 0, last = 0, done = false, revealed = false, shake = 0;
  let saluteOverride = new Map();   // soldier index → time they started a click-salute

  function computeTimeline() {
    T.halt = marchDur;
    T.face = T.halt + 1.5;
    T.salute = T.face + 1.1;
    T.jetStart = T.salute;
    T.jetDur = 2.6;
    T.reveal = T.jetStart + 1.7;
    T.order = T.jetStart + T.jetDur + 0.9;
    T.end = T.order + 0.6;
  }

  function say(text, ref) {
    if (!text) { bubble.classList.remove('show'); return; }
    if (bubble.textContent !== text) bubble.textContent = text;
    bubble.style.left = ref.x * S + 'px';
    bubble.style.top = ref.y * S + 'px';
    bubble.classList.add('show');
  }

  function frame(now) {
    const t = (now - t0) / 1000;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;

    ctx.clearRect(0, 0, W, H);
    let ox = 0, oy = 0;
    if (shake > 0) { ox = (Math.random() * 2 - 1) | 0; oy = (Math.random() * 2 - 1) | 0; shake -= dt; }
    ctx.save(); ctx.translate(ox, oy);

    ctx.drawImage(bg, 0, 0);
    drawStars(t);
    drawClouds(t);
    drawLights(t);
    drawWindsock(t);
    takeoffAt(t);
    drawFlag(t);

    // --- squad position / pose
    let leadX, pose = 'march', sal = 0;
    if (t < T.halt) leadX = startX + (targetX - startX) * (t / T.halt);
    else leadX = targetX;
    if (t >= T.halt) pose = 'side';
    if (t >= T.face) pose = 'front';
    if (t >= T.salute) sal = t < T.salute + 0.12 ? 1 : 2;
    if (t >= T.order) sal = t < T.order + 0.12 ? 1 : 0;
    const walkFrame = Math.floor(t * 3.2 * 8) % 8;

    const files = [{ dy: -6, P: SOLDIER_BACK, dx: 4 }, { dy: 0, P: SOLDIER, dx: 0 }];
    for (const f of files) {
      for (let i = 0; i < n; i++) {
        const x = Math.round(leadX + i * sp + f.dx), y = feetY + f.dy;
        if (x < -10 || x > W + 10) continue;
        if (pose === 'march') soldierSide(x, y, (walkFrame + (f.dy ? 0 : 0)) % 8, f.P);
        else if (pose === 'side') soldierSide(x, y, 0, f.P);
        else {
          let s = sal;
          const k = f.dy + ':' + i;
          if (saluteOverride.has(k)) {
            const e = now - saluteOverride.get(k);
            if (e < 1400) s = e < 90 || e > 1310 ? 1 : 2; else saluteOverride.delete(k);
          }
          soldierFront(x, y, s, f.P);
        }
      }
    }

    // dust puffs on halt and face
    for (const ev of [T.halt, T.face]) {
      const e = t - ev;
      if (e > 0 && e < 0.4) {
        for (let i = 0; i < n; i++) {
          const x = Math.round(leadX + i * sp), r = Math.round(e * 10);
          R(ctx, 'rgba(200,190,170,.45)', x - 3 - r, feetY - 1, 2, 1);
          R(ctx, 'rgba(200,190,170,.45)', x + 2 + r, feetY - 1, 2, 1);
        }
      }
    }

    // --- jets
    const je = (t - T.jetStart) / T.jetDur;
    if (je > -0.01 && je < 1.15) {
      const span = W + 90;
      const jx = -40 + span * je, jy = Math.round(H * 0.17);
      const flight = [[0, 0], [-12, 6], [-12, -6]];
      for (const [dx, dy] of flight) {
        const x = Math.round(jx + dx), y = jy + dy;
        if (je < 1.1) {
          jet(x, y, t);
          smoke.push({ x: x - 3, y, life: 1.6 });
        }
      }
      if (Math.abs(jx - W / 2) < 6 && shake <= 0) shake = 0.35;
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.life -= dt; p.y += dt * 1.5;
      if (p.life <= 0) { smoke.splice(i, 1); continue; }
      const a = Math.min(0.75, p.life / 1.6);
      R(ctx, `rgba(240,236,230,${a})`, p.x, p.y, 2, 1);
    }

    ctx.restore();

    // --- drill commands
    const ref = { x: leadX - 2, y: feetY - 26 };
    const cmd =
      t > T.halt - 1.1 && t < T.halt + 0.5 ? 'SQUAD… HALT!' :
      t > T.face - 0.8 && t < T.face + 0.3 ? 'LEFT… FACE!' :
      t > T.salute - 0.7 && t < T.salute + 0.9 ? 'PRESENT… ARMS!' :
      t > T.order - 0.7 && t < T.order + 0.4 ? 'ORDER… ARMS!' : '';
    if (!done) say(cmd, ref); else say('');

    if (!revealed && t >= T.reveal) { revealed = true; document.dispatchEvent(new Event('scene:reveal')); }
    if (!done && t >= T.end) done = true;

    requestAnimationFrame(frame);
  }

  function start(skip) {
    computeTimeline();
    revealed = false; done = false; smoke.length = 0; saluteOverride.clear();
    const offset = skip ? T.end * 1000 : 0;
    t0 = performance.now() - offset;
    if (skip) { revealed = false; }
  }

  // ---------- public API ----------
  window.Scene = {
    skip() { start(true); },
    replay() { document.dispatchEvent(new Event('scene:reset')); start(false); },
  };

  // click a soldier → he salutes
  cvs.addEventListener('click', (e) => {
    const px = e.clientX / S, py = e.clientY / S;
    const t = (performance.now() - t0) / 1000;
    if (t < T.face) return;
    for (const [dy, dx] of [[0, 0], [-6, 4]]) {
      for (let i = 0; i < n; i++) {
        const x = targetX + i * sp + dx, y = feetY + dy;
        if (Math.abs(px - x) <= 5 && py >= y - 21 && py <= y + 1) {
          saluteOverride.set(dy + ':' + i, performance.now());
          return;
        }
      }
    }
  });

  addEventListener('resize', resize);
  resize();
  start(reduceMotion);
  requestAnimationFrame((n) => { last = n; frame(n); });
})();
