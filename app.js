// Trip Trap Kort — para ihop lika många.
// Tre djur och tre prickkort, vända uppåt. Barnet drar (eller trycker) ihop det djur som
// hör ihop med kortet som har lika många prickar. Sifferkänsla: se hur många, utan att räkna.
// Inget kan gå förlorat — fel par skakar vänligt och får en ny chans.
'use strict';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const live = document.getElementById('sr');

const COL = {
  bg1: '#dff1e6', bg2: '#fdf6e6',
  card: '#fdfaf4', cardEdge: '#e6d3ba', cardInk: '#4a3f39',
  ink: '#4a3f39', dim: '#8a7a6d',
  basket: '#d9a35f', basket2: '#b4813f', basketEdge: '#7d5a2f',
  star: '#f7c948', starDark: '#dfa616',
  mint: '#7bcbb6', coral: '#ef8064',
  glow: 'rgba(123,203,182,.85)',
  dot: '#4a3f39'
};

const RUNDOR = [
  [{ n: 1, djur: 'hare' }, { n: 2, djur: 'fagel' }, { n: 3, djur: 'rav' }],
  [{ n: 2, djur: 'groda' }, { n: 3, djur: 'mus' }, { n: 4, djur: 'hare' }],
  [{ n: 1, djur: 'igelkott' }, { n: 4, djur: 'fagel' }, { n: 5, djur: 'rav' }]
];
const ORD = ['', 'en', 'två', 'tre', 'fyra', 'fem'];
const DJUR = {
  hare: ['hare', 'harar'], fagel: ['fågel', 'fåglar'], rav: ['räv', 'rävar'],
  groda: ['groda', 'grodor'], mus: ['mus', 'möss'], igelkott: ['igelkott', 'igelkottar']
};

let W = 0, H = 0, DPR = 1;
const L = { band: 120, r: 80, gx: 0, gy: 0, cw: 0, ch: 0, gap: 12, cols: 3, rows: 2,
  bx: 0, by: 0, bw: 260, bh: 52, kx: 0, ky: 0, ks: 80, playR: 52, playX: 0, playY: 0 };

const G = {
  screen: 'intro',        // 'intro' | 'spel' | 'klar'
  round: 0,
  cards: [],
  keep: [],               // matchade par, som minimärken i korgen
  sel: null,
  drag: null,
  pairsLeft: 0,
  stars: 0,               // stjärnor den här omgången (0–3)
  total: 0,               // sparade stjärnor över tid
  sparks: [],
  confetti: [],
  fly: [],                // kort på väg ner i korgen
  wrongT: 0,
  goodT: 0,
  idle: 0,
  hint: [],               // par som pulserar
  hintT: 0,
  hintSaid: false,
  msg: '', msgT: 0,
  wave: 0,
  t: 0, last: 0
};

/* Skolappars kodsnutt: rapportera omgångar */
function skolStart() { try { window.skolappar?.event('round_start'); } catch (e) {} }
function skolKlar(pct) { try { window.skolappar?.event('round_done', Math.max(0, Math.min(100, Math.round(pct)))); } catch (e) {} }
function skolNiva(n) { try { window.skolappar?.event('level', Math.max(1, Math.min(50, Math.round(n)))); } catch (e) {} }

/* ---------------- små hjälpmedel ---------------- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function el(cx, cy, rx, ry, col, rot) {
  ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot || 0, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill();
}
function ci(cx, cy, r, col) { ctx.beginPath(); ctx.arc(cx, cy, Math.abs(r), 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }
function tri(a, b, c, col) {
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
}
function star(cx, cy, r, col, col2) {
  ctx.save(); ctx.translate(cx, cy); ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.46 : r;
    i ? ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2) : ctx.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
  }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.strokeStyle = col2 || col; ctx.stroke();
  ctx.restore();
}

/* ---------------- ljud ---------------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol || 0.06, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const sfx = {
  lift: () => tone(420, 0.09, 'triangle', 0.045, 0, 560),
  put: () => tone(260, 0.10, 'sine', 0.04, 0, 200),
  good: () => { [659, 784, 988].forEach((f, i) => tone(f, 0.16, 'sine', 0.05, i * 0.07)); },
  bad: () => { tone(330, 0.16, 'sine', 0.04); tone(270, 0.20, 'sine', 0.035, 0.15); },
  star: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'sine', 0.05, i * 0.09)); },
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, 'triangle', 0.05, i * 0.12)); }
};

let röst = null, tala = true;
function say(text) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!text) return;
  if (window.__rost && window.__rost(text)) return;
}

/* ---------------- djur (ritade i en ruta på s px) ---------------- */
function drawDjur(kind, cx, cy, s) {
  const u = s / 100;
  ctx.save(); ctx.translate(cx, cy);
  if (kind === 'hare') {
    el(-16 * u, 12 * u, 22 * u, 18 * u, '#c6b8a4', -0.12);
    el(10 * u, -14 * u, 16 * u, 15 * u, '#cfc1ad');
    el(4 * u, -34 * u, 5.5 * u, 15 * u, '#c6b8a4', -0.28);
    el(17 * u, -33 * u, 5.5 * u, 15 * u, '#c6b8a4', 0.16);
    el(4 * u, -34 * u, 2.6 * u, 10 * u, '#efb9b2', -0.28);
    el(17 * u, -33 * u, 2.6 * u, 10 * u, '#efb9b2', 0.16);
    ci(-34 * u, 16 * u, 9 * u, '#f4efe6');
    ci(20 * u, -18 * u, 3.2 * u, COL.ink);
    ci(25 * u, -11 * u, 3 * u, '#d9657a');
    el(-6 * u, 30 * u, 12 * u, 6 * u, '#b8a891');
  } else if (kind === 'fagel') {
    el(0, 6 * u, 26 * u, 20 * u, '#5b8fd6');
    el(6 * u, -20 * u, 15 * u, 14 * u, '#6d9de0');
    tri([24 * u, -20 * u], [44 * u, -14 * u], [24 * u, -8 * u], '#f0a04b');
    el(-6 * u, 6 * u, 14 * u, 10 * u, '#8fb6ea', -0.3);
    tri([-24 * u, 4 * u], [-46 * u, -6 * u], [-24 * u, 16 * u], '#4a79bd');
    ci(12 * u, -24 * u, 3.4 * u, COL.ink);
    ctx.beginPath(); ctx.moveTo(-8 * u, 30 * u); ctx.lineTo(-8 * u, 40 * u);
    ctx.moveTo(8 * u, 30 * u); ctx.lineTo(8 * u, 40 * u);
    ctx.strokeStyle = '#f0a04b'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round'; ctx.stroke();
  } else if (kind === 'rav') {
    el(-4 * u, 8 * u, 26 * u, 18 * u, '#e0863f');
    el(-30 * u, 10 * u, 16 * u, 9 * u, '#e0863f', -0.5);
    ci(-44 * u, 2 * u, 8 * u, '#f6efe4');
    el(16 * u, -14 * u, 16 * u, 15 * u, '#ea9248');
    tri([6 * u, -26 * u], [12 * u, -46 * u], [22 * u, -26 * u], '#d97b32');
    tri([24 * u, -26 * u], [32 * u, -44 * u], [36 * u, -22 * u], '#d97b32');
    tri([26 * u, -14 * u], [46 * u, -6 * u], [26 * u, 2 * u], '#f2c79c');
    ci(20 * u, -16 * u, 3.2 * u, COL.ink);
    ci(44 * u, -5 * u, 3 * u, '#3a2a1a');
    el(-6 * u, 26 * u, 9 * u, 6 * u, '#c9762f');
  } else if (kind === 'groda') {
    el(0, 10 * u, 27 * u, 19 * u, '#77bb5a');
    ci(-14 * u, -16 * u, 10 * u, '#77bb5a');
    ci(14 * u, -16 * u, 10 * u, '#77bb5a');
    ci(-14 * u, -18 * u, 6 * u, '#fdfaf4'); ci(14 * u, -18 * u, 6 * u, '#fdfaf4');
    ci(-13 * u, -18 * u, 3 * u, COL.ink); ci(13 * u, -18 * u, 3 * u, COL.ink);
    ctx.beginPath(); ctx.arc(0, 6 * u, 14 * u, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.strokeStyle = '#3f7a2c'; ctx.lineWidth = 3 * u; ctx.lineCap = 'round'; ctx.stroke();
    el(-30 * u, 26 * u, 11 * u, 7 * u, '#65a84c');
    el(30 * u, 26 * u, 11 * u, 7 * u, '#65a84c');
  } else if (kind === 'mus') {
    // a mouse from the side: round body, head with a pointed snout, a big round ear, a long tail
    el(0, 10 * u, 24 * u, 17 * u, '#b6aea2');
    ci(20 * u, -4 * u, 13 * u, '#c2b9ac');
    tri([28 * u, -12 * u], [48 * u, 0], [28 * u, 6 * u], '#c2b9ac');
    ci(12 * u, -18 * u, 10 * u, '#cfc6b8');
    ci(12 * u, -18 * u, 5.5 * u, '#efb9b2');
    ci(26 * u, -7 * u, 3 * u, COL.ink);
    ci(48 * u, 0, 3.2 * u, '#d9657a');
    ctx.beginPath(); ctx.moveTo(-22 * u, 16 * u); ctx.quadraticCurveTo(-48 * u, 20 * u, -44 * u, -8 * u);
    ctx.strokeStyle = '#a89f92'; ctx.lineWidth = 3.4 * u; ctx.lineCap = 'round'; ctx.stroke();
  } else {  // igelkott
    // a hedgehog: a spiky back over a round body, a pointed face with a black nose, small feet
    el(4 * u, 14 * u, 27 * u, 15 * u, '#c9a983');
    ctx.beginPath(); ctx.arc(4 * u, 12 * u, 26 * u, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = '#8a6a4a'; ctx.fill();
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i + 0.5) * Math.PI / 7;
      const x = 4 * u + Math.cos(a) * 24 * u, y = 8 * u + Math.sin(a) * 24 * u;
      tri([x, y], [x - 7 * u, y - 4 * u], [x + 5 * u, y - 6 * u], '#6b5236');
    }
    el(-6 * u, 28 * u, 7 * u, 5 * u, '#6b5236');
    el(14 * u, 28 * u, 7 * u, 5 * u, '#6b5236');
    el(-20 * u, 12 * u, 13 * u, 11 * u, '#e2c9a6');
    tri([-26 * u, 4 * u], [-42 * u, 14 * u], [-24 * u, 20 * u], '#e2c9a6');
    ci(-42 * u, 14 * u, 3.4 * u, '#3a2a1a');
    ci(-22 * u, 8 * u, 3 * u, COL.ink);
  }
  ctx.restore();
}

/* ---------------- mönster för prickar och djur ----------------
   Positionerna är i enheter av contentrutan/2 (contentrutan är 1,5·kortradien).
   Radien/storleken är vald så att ingen prick och inget djur rör sin granne —
   kontrollera siffrorna igen om du lägger till ett nytt antal. */
const MÖNSTER = {
  prick: {
    1: { rf: 0.22, former: [[[0, 0]]] },
    2: { rf: 0.15, former: [[[-0.4, 0], [0.4, 0]]] },
    3: {
      rf: 0.13, former: [
        [[-0.45, -0.45], [0.45, -0.45], [0, 0.5]],
        [[-0.62, 0], [0, 0], [0.62, 0]],
        [[-0.45, 0.45], [0.45, 0.45], [0, -0.5]]
      ]
    },
    4: {
      rf: 0.13, former: [
        [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]],
        [[0, -0.62], [0.62, 0], [0, 0.62], [-0.62, 0]]
      ]
    },
    5: {
      rf: 0.12, former: [
        [[-0.55, -0.55], [0.55, -0.55], [-0.5, 0.5], [0.5, 0.5], [0, 0]],
        [[-0.5, -0.55], [0.5, -0.55], [0, 0], [-0.5, 0.55], [0.5, 0.55]]
      ]
    }
  },
  djur: {
    1: { s: 0.8, former: [[[0, 0]]] },
    2: { s: 0.45, former: [[[-0.5, 0], [0.5, 0]]] },
    3: {
      s: 0.42, former: [
        [[-0.5, -0.45], [0.5, -0.45], [0, 0.5]],
        [[-0.6, -0.3], [0.6, -0.3], [0, 0.45]]
      ]
    },
    4: {
      s: 0.4, former: [
        [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]],
        [[0, -0.56], [0.56, 0], [0, 0.56], [-0.56, 0]]
      ]
    },
    5: {
      s: 0.34, former: [
        [[-0.56, -0.56], [0.56, -0.56], [-0.56, 0.56], [0.56, 0.56], [0, 0]],
        [[-0.5, -0.6], [0.5, -0.6], [0, -0.05], [-0.5, 0.5], [0.5, 0.5]]
      ]
    }
  }
};
function mönster(kind, n, variant) {
  const m = MÖNSTER[kind][n] || MÖNSTER[kind][5];
  return { m, form: m.former[(variant || 0) % m.former.length] };
}

/* ---------------- korten ---------------- */
let nid = 0;
function slumpa(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

function nyRunda(nr) {
  G.round = nr;
  if (G.screen === 'spel') { skolStart(); skolNiva(nr + 1); }
  G.cards = []; G.keep = []; G.sel = null; G.drag = null; G.fly = [];
  G.sparks = []; G.confetti = []; G.hint = []; G.hintT = 0; G.hintSaid = false;
  G.wrongT = 0; G.goodT = 0; G.idle = 0;
  const def = RUNDOR[Math.min(nr, RUNDOR.length - 1)];
  let kort = [];
  def.forEach(d => {
    kort.push({ id: ++nid, kind: 'djur', n: d.n, djur: d.djur, variant: Math.floor(Math.random() * 2) });
    kort.push({ id: ++nid, kind: 'prick', n: d.n, djur: null, variant: Math.floor(Math.random() * 3) });
  });
  kort = slumpa(kort);
  kort.forEach(k => {
    k.x = 0; k.y = 0; k.tx = 0; k.ty = 0; k.sc = 1; k.rot = 0; k.trot = 0;
    k.matched = false; k.shake = 0; k.dead = false;
  });
  G.cards = kort;
  G.pairsLeft = def.length;
  G.msg = 'Lika många!'; G.msgT = 3.2;
  layout();
  setTimeout(() => { if (G.screen === 'spel' && G.round === nr) say('Hitta lika många!'); }, 500);
}

/* ---------------- layout ---------------- */
function layout() {
  const nw = innerWidth, nh = innerHeight;
  W = Math.max(300, nw); H = Math.max(380, nh);
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  L.band = clamp(H * 0.17, 104, 190);
  L.bw = Math.min(W * 0.5, 340); L.bh = L.band * 0.5;
  L.bx = W / 2; L.by = L.band * 0.5;
  L.ks = clamp(L.band * 0.44, 54, 104);
  L.kx = W - Math.max(38, L.ks * 0.5); L.ky = L.band * 0.74;

  const land = W > H;
  L.cols = land ? 3 : 2;
  L.rows = Math.ceil(6 / L.cols);
  const padX = clamp(W * 0.035, 10, 44);
  const padB = clamp(H * 0.055, 22, 54);
  L.gx = padX; L.gy = L.band + clamp(H * 0.012, 4, 16);
  const gw = W - padX * 2, gh = Math.max(120, H - L.gy - padB);
  L.gap = clamp(Math.min(gw, gh) * 0.05, 8, 26);
  L.cw = (gw - L.gap * (L.cols - 1)) / L.cols;
  L.ch = (gh - L.gap * (L.rows - 1)) / L.rows;
  L.r = Math.max(28, Math.min(L.cw, L.ch) * 0.47);

  G.cards.forEach((c, i) => {
    if (c.matched) return;
    c.tx = L.gx + (i % L.cols) * (L.cw + L.gap) + L.cw / 2;
    c.ty = L.gy + Math.floor(i / L.cols) * (L.ch + L.gap) + L.ch / 2;
    if (!c.placed) { c.x = c.tx; c.y = c.ty; c.placed = true; }
  });

  L.playR = clamp(Math.min(W, H) * 0.085, 42, 78);
  L.playX = W / 2; L.playY = H * 0.78;
  L.introY = H * 0.4;
}

function kortVid(px, py, skip) {
  for (let i = G.cards.length - 1; i >= 0; i--) {
    const c = G.cards[i];
    if (c.matched || c.dead || c === skip || (G.drag && G.drag.c === c)) continue;
    if (Math.abs(px - c.x) <= L.r && Math.abs(py - c.y) <= L.r) return c;
  }
  return null;
}

/* ---------------- rita ---------------- */
function drawBakgrund() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COL.bg1); g.addColorStop(1, COL.bg2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // enkla moln/prickar i bakgrunden
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  [[W * 0.16, H * 0.09, 34], [W * 0.84, H * 0.05, 26], [W * 0.5, H * 0.03, 18]].forEach(([x, y, r]) => {
    ci(x, y, r, 'rgba(255,255,255,.6)');
    ci(x + r * 0.9, y + r * 0.2, r * 0.7, 'rgba(255,255,255,.6)');
  });
}

function drawKorg() {
  const bx = L.bx, by = L.by, bw = L.bw, bh = L.bh;
  ctx.save();
  // korgens kropp
  ctx.beginPath();
  ctx.moveTo(bx - bw / 2, by);
  ctx.lineTo(bx + bw / 2, by);
  ctx.lineTo(bx + bw / 2 - bw * 0.09, by + bh);
  ctx.lineTo(bx - bw / 2 + bw * 0.09, by + bh);
  ctx.closePath();
  ctx.fillStyle = COL.basket; ctx.fill();
  ctx.strokeStyle = COL.basketEdge; ctx.lineWidth = 3; ctx.stroke();
  // flätning
  ctx.strokeStyle = 'rgba(125,90,47,.45)'; ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    const y = by + bh * i / 4;
    const w2 = bw * (1 - 0.09 * i / 4) / 2;
    ctx.beginPath(); ctx.moveTo(bx - w2, y); ctx.lineTo(bx + w2, y); ctx.stroke();
  }
  // kant
  rr(bx - bw / 2 - 6, by - 9, bw + 12, 16, 8);
  ctx.fillStyle = COL.basket2; ctx.fill();
  ctx.strokeStyle = COL.basketEdge; ctx.lineWidth = 2.5; ctx.stroke();
  // matchade par som små brickor i korgen
  const n = G.keep.length;
  G.keep.forEach((p, i) => {
    const s = Math.min(bh * 0.62, bw / (n + 0.4) * 0.6);
    const x = bx + (i - (n - 1) / 2) * (s * 1.35);
    const y = by + bh * 0.56;
    ctx.save(); ctx.translate(x, y);
    rr(-s / 2, -s / 2, s, s, s * 0.2);
    ctx.fillStyle = '#fdfaf4'; ctx.fill();
    ctx.strokeStyle = COL.cardEdge; ctx.lineWidth = 2; ctx.stroke();
    const { m, form } = mönster('prick', p.n, 0);
    const dr = Math.max(2, s * m.rf * 1.4);
    form.forEach(([dx, dy]) => ci(dx * s * 0.42, dy * s * 0.42, dr, COL.dot));
    ctx.restore();
  });
  ctx.restore();
}

function drawStjarnor() {
  let r = clamp(L.band * 0.16, 11, 24), gap = r * 2.5, x0 = Math.max(24, W * 0.07), y = L.band * 0.42;
  // Kottens hörn (80 × 80 uppe till vänster) ska vara tomt: stjärnorna till höger om det,
  // eller under det när korgen tar platsen till höger
  if (x0 - r < 84 && y - r < 84) {
    const korgV = L.bx - L.bw / 2 - 6;
    if (84 + r + 2 * gap + r <= korgV) x0 = 84 + r;
    else { r = Math.min(r, (korgV - x0) / 6); gap = r * 2.5; y = 84 + r; }
  }
  for (let i = 0; i < 3; i++) {
    star(x0 + i * gap, y, r, G.stars > i ? COL.star : 'rgba(74,63,57,.12)', G.stars > i ? COL.starDark : 'rgba(74,63,57,.18)');
  }
}

function drawKotten() {
  const wave = 0.5 + 0.5 * Math.sin(G.t * 3.1);
  ctx.save();
  ctx.globalAlpha = 0.16;
  el(L.kx, L.ky + 2, L.ks * 0.34, L.ks * 0.10, '#4a3f39');
  ctx.restore();
  window.KOTTEN.drawAtFeet(ctx, L.kx, L.ky, L.ks, { wave });
}

function drawKortInnehall(c, r) {
  const box = r * 1.5, halv = box * 0.5;
  const { m, form } = mönster(c.kind, c.n, c.variant);
  if (c.kind === 'prick') {
    const dr = box * m.rf;
    form.forEach(([dx, dy]) => ci(dx * halv, dy * halv, dr, COL.dot));
  } else {
    const s = box * m.s;
    form.forEach(([dx, dy]) => drawDjur(c.djur, dx * halv, dy * halv, s));
  }
}

function drawKort(c) {
  const r = L.r;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.rot);
  const lift = (G.drag && G.drag.c === c) ? 1 : 0;
  ctx.scale(c.sc * (1 + lift * 0.06), c.sc * (1 + lift * 0.06));
  const sh = c.shake > 0 ? Math.sin(c.shake * 42) * c.shake * 8 : 0;
  ctx.translate(sh, 0);
  ctx.save();
  ctx.shadowColor = 'rgba(74,63,57,.22)'; ctx.shadowBlur = lift ? 22 : 12; ctx.shadowOffsetY = lift ? 12 : 5;
  rr(-r, -r, r * 2, r * 2, r * 0.22);
  ctx.fillStyle = COL.card; ctx.fill();
  ctx.restore();
  rr(-r, -r, r * 2, r * 2, r * 0.22);
  ctx.strokeStyle = (G.sel === c) ? COL.mint : COL.cardEdge;
  ctx.lineWidth = (G.sel === c) ? 6 : 3;
  ctx.stroke();

  ctx.save();
  rr(-r + 5, -r + 5, r * 2 - 10, r * 2 - 10, r * 0.2);
  ctx.clip();
  drawKortInnehall(c, r);
  ctx.restore();

  if (G.sel === c) {
    ctx.beginPath(); ctx.arc(0, 0, r * 1.14, 0, Math.PI * 2);
    ctx.strokeStyle = COL.glow; ctx.lineWidth = 6;
    ctx.setLineDash([10, 9]); ctx.lineDashOffset = -G.t * 26; ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawHjalp() {
  // pekhjälp: pulserande ring runt ett par som hör ihop
  if (!G.hint.length) return;
  const p = 0.5 + 0.5 * Math.sin(G.t * 4.4);
  G.hint.forEach(c => {
    if (c.matched) return;
    ctx.beginPath(); ctx.arc(c.x, c.y, L.r * (1.1 + p * 0.1), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(247,201,72,' + (0.55 + p * 0.4).toFixed(2) + ')';
    ctx.lineWidth = 7 + p * 4; ctx.stroke();
  });
  ctx.font = '700 ' + Math.round(clamp(L.r * 0.3, 14, 26)) + 'px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(74,63,57,.75)';
  ctx.fillText('Lika många!', W / 2, H - clamp(H * 0.03, 14, 30));
}

function drawGlod() {
  G.sparks.forEach(s => {
    ctx.globalAlpha = clamp(s.life, 0, 1);
    ci(s.x, s.y, s.r, s.c);
    ctx.globalAlpha = 1;
  });
  G.confetti.forEach(s => {
    ctx.save(); ctx.globalAlpha = clamp(s.life, 0, 1);
    ctx.translate(s.x, s.y); ctx.rotate(s.rot);
    ctx.fillStyle = s.c; ctx.fillRect(-s.s / 2, -s.s / 2, s.s, s.s * 0.62);
    ctx.restore();
  });
}

function knapp(x, y, r, icon, text) {
  const puls = 1 + 0.035 * Math.sin(G.t * 6.2);
  ctx.save();
  ctx.translate(x, y); ctx.scale(puls, puls);
  ctx.shadowColor = 'rgba(74,63,57,.25)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  ci(0, 0, r, '#fdfaf4'); ctx.shadowColor = 'transparent';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = COL.mint; ctx.lineWidth = Math.max(4, r * 0.13); ctx.stroke();
  ctx.fillStyle = COL.mint;
  if (icon === 'play') tri([-r * 0.22, -r * 0.33], [r * 0.42, 0], [-r * 0.22, r * 0.33], COL.mint);
  else if (icon === 'again') {
    ctx.beginPath(); ctx.arc(0, 0, r * 0.45, -0.4 * Math.PI, 1.45 * Math.PI);
    ctx.strokeStyle = COL.mint; ctx.lineWidth = Math.max(5, r * 0.16); ctx.lineCap = 'round'; ctx.stroke();
    tri([r * 0.28, -r * 0.62], [r * 0.66, -r * 0.28], [r * 0.16, -r * 0.16], COL.mint);
  }
  ctx.restore();
  ctx.font = '700 ' + Math.round(clamp(r * 0.34, 13, 22)) + 'px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.dim;
  ctx.fillText(text, x, y + r * 1.42);
  return { x, y, r: r * 1.15 };
}

function drawIntro() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '800 ' + Math.round(clamp(Math.min(W, H) * 0.075, 26, 64)) + 'px "Trebuchet MS", sans-serif';
  ctx.fillStyle = COL.ink;
  ctx.fillText('Trip Trap Kort', W / 2, H * 0.13);
  ctx.font = '600 ' + Math.round(clamp(Math.min(W, H) * 0.036, 15, 28)) + 'px "Trebuchet MS", sans-serif';
  ctx.fillStyle = COL.dim;
  ctx.fillText('Para ihop lika många', W / 2, H * 0.22);

  // exempel: tre harar och tre prickar
  const r = clamp(Math.min(W * 0.16, H * 0.13), 44, 110);
  const dx = Math.min(W * 0.26, r * 2.5);
  const y = L.introY;
  [[-1, 'djur'], [1, 'prick']].forEach(([sx, kind]) => {
    const c = { x: W / 2 + sx * dx * 0.62, y, kind, n: 3, djur: 'hare', variant: 0 };
    ctx.save();
    ctx.shadowColor = 'rgba(74,63,57,.2)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
    rr(c.x - r, c.y - r, r * 2, r * 2, r * 0.22); ctx.fillStyle = COL.card; ctx.fill();
    ctx.restore();
    rr(c.x - r, c.y - r, r * 2, r * 2, r * 0.22);
    ctx.strokeStyle = COL.cardEdge; ctx.lineWidth = 3; ctx.stroke();
    ctx.save();
    rr(c.x - r + 5, c.y - r + 5, r * 2 - 10, r * 2 - 10, r * 0.2); ctx.clip();
    ctx.translate(c.x, c.y);
    drawKortInnehall(c, r);
    ctx.restore();
  });
  ctx.font = '700 ' + Math.round(clamp(r * 0.3, 14, 26)) + 'px "Trebuchet MS", sans-serif';
  ctx.fillStyle = COL.dim;
  ctx.fillText('=', W / 2, y);

  drawKotten();
  L.playBtn = knapp(W / 2, L.playY, L.playR, 'play', 'SPELA');
}

function drawKlar() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const y = H * 0.3;
  for (let i = 0; i < 3; i++) {
    const a = clamp((G.goodT - i * 0.35) * 2.2, 0, 1);
    star(W / 2 + (i - 1) * clamp(W * 0.2, 80, 190), y, clamp(Math.min(W, H) * 0.075, 30, 76) * 0.6 * (0.7 + 0.3 * a),
      COL.star, COL.starDark);
  }
  ctx.font = '800 ' + Math.round(clamp(Math.min(W, H) * 0.07, 26, 60)) + 'px "Trebuchet MS", sans-serif';
  ctx.fillStyle = COL.ink;
  ctx.fillText('Bra jobbat!', W / 2, H * 0.5);
  ctx.font = '600 ' + Math.round(clamp(Math.min(W, H) * 0.034, 15, 26)) + 'px "Trebuchet MS", sans-serif';
  ctx.fillStyle = COL.dim;
  ctx.fillText((G.total || G.stars) + ' stjärnor samlade', W / 2, H * 0.58);
  drawKotten();
  L.playBtn = knapp(W / 2, L.playY, L.playR, 'again', 'IGEN');
}

function draw() {
  if (innerWidth !== W || innerHeight !== H) layout();
  drawBakgrund();
  if (G.screen === 'intro') {
    drawGlod(); drawIntro();
  } else if (G.screen === 'klar') {
    drawGlod(); drawKlar();
  } else {
    drawStjarnor(); drawKorg(); drawKotten();
    const ord = G.cards.slice().sort((a, b) => (a === G.drag?.c ? 1 : 0) - (b === G.drag?.c ? 1 : 0));
    ord.forEach(c => { if (!c.dead) drawKort(c); });
    drawGlod();
    drawHjalp();
  }
}

/* ---------------- uppdatering ---------------- */
function update(dt) {
  G.t += dt;
  G.wave = 0.5 + 0.5 * Math.sin(G.t * 3.1);
  if (G.msgT > 0) G.msgT -= dt;
  if (G.goodT > 0) G.goodT += dt;

  G.cards.forEach(c => {
    if (c.shake > 0) c.shake = Math.max(0, c.shake - dt * 2.6);
    if (c.matched) return;
    c.x += (c.tx - c.x) * Math.min(1, dt * 12);
    c.y += (c.ty - c.y) * Math.min(1, dt * 12);
    c.rot += (c.trot - c.rot) * Math.min(1, dt * 10);
    c.sc += (1 - c.sc) * Math.min(1, dt * 10);
    if (!G.drag && !G.sel) c.trot = 0;
  });

  G.sparks = G.sparks.filter(s => { s.life -= dt * 1.4; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 220 * dt; return s.life > 0; });
  G.confetti = G.confetti.filter(s => { s.life -= dt * 0.55; s.y += s.vy * dt; s.vy += 90 * dt; s.rot += dt * 4; return s.life > 0 && s.y < H + 40; });
  G.fly = G.fly.filter(f => {
    f.t += dt / 0.42;
    const k = clamp(f.t, 0, 1), e = 1 - (1 - k) * (1 - k);
    f.c.x = f.x0 + (f.x1 - f.x0) * e;
    f.c.y = f.y0 + (f.y1 - f.y0) * e;
    f.c.sc = 1 - 0.72 * e;
    if (k >= 1) { f.c.dead = true; if (f.last) { G.keep.push({ n: f.c.n }); G.pairsLeft--; kollRunda(); } return false; }
    return true;
  });

  // pekhjälp efter tio sekunders tvekan
  if (G.screen === 'spel' && !G.drag && !G.sel && G.pairsLeft > 0) {
    G.idle += dt;
    if (G.idle > 10) {
      if (!G.hint.length) {
        const kvar = G.cards.filter(c => !c.matched);
        outer:
        for (const a of kvar) for (const b of kvar) {
          if (a !== b && a.n === b.n && a.kind !== b.kind) { G.hint = [a, b]; break outer; }
        }
        if (G.hint.length && !G.hintSaid) { G.hintSaid = true; say('Lika många!'); }
      }
      G.hintT += dt;
      if (G.hintT > 24) { G.hint = []; G.hintT = 0; G.idle = 0; }
    }
  } else if (G.hint.length) { G.hint = []; G.hintT = 0; }
}

function kollRunda() {
  if (G.pairsLeft > 0) return;
  G.stars = Math.min(3, G.round + 1);
  skolKlar(G.keep.length / (G.keep.length + G.pairsLeft) * 100);
  sfx.star();
  if (G.round >= RUNDOR.length - 1) {
    G.screen = 'klar'; G.total = Math.max(G.total, G.stars);
    try { localStorage.setItem('triptrapkort-stjarnor', String(G.total)); } catch (e) { }
    for (let i = 0; i < 60; i++) G.confetti.push({
      x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vy: 60 + Math.random() * 160,
      s: 8 + Math.random() * 12, rot: Math.random() * 6, life: 1.6,
      c: ['#f7c948', '#ef8064', '#7bcbb6', '#8fb8e8', '#e3d3ef'][i % 5]
    });
    G.goodT = 0.001;
    say('Bra jobbat!');
  } else {
    G.msg = 'En omgång till!'; G.msgT = 2.0;
    setTimeout(() => { if (G.screen === 'spel') nyRunda(G.round + 1); }, 1300);
  }
}

/* ---------------- pek ---------------- */
function pt(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function glue(x, y, col) {
  for (let i = 0; i < 14; i++) G.sparks.push({
    x, y, vx: (Math.random() - 0.5) * 360, vy: -80 - Math.random() * 240,
    r: 2 + Math.random() * 4, life: 1, c: col || ['#f7c948', '#7bcbb6', '#ef8064'][i % 3]
  });
}
function prata(c) {
  if (c.kind === 'prick') say(c.n === 1 ? 'en prick' : ORD[c.n] + ' prickar');
  else say(c.n === 1 ? 'en ' + DJUR[c.djur][0] : ORD[c.n] + ' ' + DJUR[c.djur][1]);
}
function valj(c) {
  G.sel = c; c.sc = 1.12;
  sfx.lift();
  prata(c);
}
function forsok(a, b) {
  if (!a || !b || a === b) return;
  if (a.n === b.n && a.kind !== b.kind) {
    // rätt par: båda korten flyger ner i korgen
    sfx.good();
    glue((a.x + b.x) / 2, (a.y + b.y) / 2);
    const n = G.keep.length, sp = Math.max(10, L.bw * 0.16);
    const målX = [L.bx + (n - 1) * sp, L.bx + n * sp];
    [a, b].forEach((c, i) => {
      c.matched = true; c.sel = false;
      G.fly.push({ c, t: 0, last: i === 1, x0: c.x, y0: c.y, x1: målX[i], y1: L.by + L.bh * 0.56 });
    });
    if (G.sel === a || G.sel === b) G.sel = null;
    G.hint = []; G.idle = 0; G.hintSaid = false;
    G.msg = 'Rätt!'; G.msgT = 1.1;
    setTimeout(() => say('Rätt!'), 60);
  } else {
    sfx.bad();
    [a, b].forEach(c => { c.shake = 1; c.sc = 1.05; });
    G.sel = null; G.hint = []; G.idle = 0; G.hintSaid = false;
    G.msg = 'Prova igen!'; G.msgT = 1.6;
    say('Prova igen!');
  }
}

cv.addEventListener('pointerdown', (e) => {
  audio();
  const p = pt(e);
  if (G.screen === 'intro' || G.screen === 'klar') {
    const b = L.playBtn;
    if (b && Math.hypot(p.x - b.x, p.y - b.y) <= b.r) {
      sfx.star();
      G.stars = 0;
      if (G.screen === 'klar') { G.screen = 'spel'; nyRunda(0); }
      else { G.screen = 'spel'; nyRunda(0); }
      say('Lika många!');
    }
    return;
  }
  const c = kortVid(p.x, p.y);
  if (c) {
    G.drag = { c, dx: c.x - p.x, dy: c.y - p.y, sx: p.x, sy: p.y, moved: false };
    c.sc = 1.1;
    try { cv.setPointerCapture(e.pointerId); } catch (err) { }
    G.idle = 0; G.hint = []; G.hintSaid = false;
  } else if (G.sel) {
    G.sel.sc = 1; G.sel = null;
  }
}, { passive: true });

cv.addEventListener('pointermove', (e) => {
  if (!G.drag) return;
  const p = pt(e), d = G.drag;
  if (Math.hypot(p.x - d.sx, p.y - d.sy) > 12) d.moved = true;
  if (d.moved) { d.c.x = p.x + d.dx; d.c.y = p.y + d.dy; d.c.tx = d.c.x; d.c.ty = d.c.y; }
}, { passive: true });

function slapp() {
  if (!G.drag) return;
  const d = G.drag; G.drag = null;
  const c = d.c;
  if (!d.moved) {
    // ett litet tryck: välj kortet, eller para ihop med det som redan är valt
    c.sc = 1.06;
    if (!G.sel) valj(c);
    else if (G.sel === c) { c.sc = 1; G.sel = null; sfx.put(); }
    else { const a = G.sel; a.sc = 1; forsok(a, c); }
    return;
  }
  // drag-och-släpp: släpps kortet ovanpå ett annat prövas paret
  const mål = kortVid(c.x, c.y, c);
  c.sc = 1;
  if (mål) { mål.sc = 1.05; forsok(c, mål); if (!c.matched) sfx.put(); }
  else sfx.put();
  if (!c.matched) hem(c);
}
function hem(c) {
  const i = G.cards.indexOf(c);
  if (i < 0) return;
  c.tx = L.gx + (i % L.cols) * (L.cw + L.gap) + L.cw / 2;
  c.ty = L.gy + Math.floor(i / L.cols) * (L.ch + L.gap) + L.ch / 2;
}
cv.addEventListener('pointerup', slapp, { passive: true });
cv.addEventListener('pointercancel', slapp, { passive: true });

/* ---------------- start ---------------- */
window.addEventListener('resize', () => layout());
window.addEventListener('orientationchange', () => setTimeout(layout, 140));

G.total = (() => { try { return parseInt(localStorage.getItem('triptrapkort-stjarnor') || '0', 10) || 0; } catch (e) { return 0; } })();
nyRunda(0);
G.screen = 'intro';
layout();

function frame(ts) {
  const now = ts / 1000;
  let dt = G.last ? now - G.last : 0;
  G.last = now;
  dt = Math.min(0.05, Math.max(0, dt));
  try { update(dt); draw(); } catch (err) { (window.__errs = window.__errs || []).push(String(err)); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => { });
}

/* ---------------- testkrok ---------------- */
function tryck(x, y, x2, y2) {
  cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, pointerId: 1, bubbles: true }));
  if (x2 !== undefined) cv.dispatchEvent(new PointerEvent('pointermove', { clientX: x2, clientY: y2, pointerId: 1, bubbles: true }));
  cv.dispatchEvent(new PointerEvent('pointerup', { clientX: x2 === undefined ? x : x2, clientY: y2 === undefined ? y : y2, pointerId: 1, bubbles: true }));
}
window.__tk = {
  state: () => ({
    screen: G.screen, round: G.round, stars: G.stars, total: G.total, sel: G.sel && G.sel.id,
    drag: G.drag && G.drag.c.id, keep: G.keep.map(k => k.n), pairsLeft: G.pairsLeft,
    hint: G.hint.map(c => c.id), msg: G.msg, errs: window.__errs || [],
    cards: G.cards.map(c => ({ id: c.id, kind: c.kind, n: c.n, djur: c.djur, matched: c.matched, dead: c.dead,
      x: Math.round(c.x), y: Math.round(c.y), tx: Math.round(c.tx), ty: Math.round(c.ty) })),
    layout: { w: W, h: H, r: Math.round(L.r), cols: L.cols, rows: L.rows, band: Math.round(L.band) }
  }),
  play: () => { G.screen = 'spel'; G.stars = 0; nyRunda(0); },
  tapKort: (id) => { const c = G.cards.find(k => k.id === id); if (!c) return false; tryck(c.x, c.y); return true; },
  dragKort: (id, id2) => {
    const a = G.cards.find(k => k.id === id), b = G.cards.find(k => k.id === id2);
    if (!a || !b) return false;
    tryck(a.x, a.y, b.x + L.r * 0.5, b.y + L.r * 0.5);
    return true;
  },
  ratt: (id) => { const c = G.cards.find(k => k.id === id); if (!c) return null; return G.cards.find(k => k.id !== id && !k.matched && k.n === c.n && k.kind !== c.kind)?.id; },
  auto: () => {   // spela igenom en hel omgång automatiskt
    let guard = 0;
    while (G.pairsLeft > 0 && guard++ < 20) {
      const kvar = G.cards.filter(c => !c.matched);
      if (!kvar.length) break;
      const a = kvar[0];
      const b = kvar.find(k => k.n === a.n && k.kind !== a.kind);
      if (!b) break;
      tryck(a.x, a.y); tryck(b.x, b.y);
    }
    return window.__tk.state();
  },
  step: (ms) => { const n = Math.round(ms / 16); for (let i = 0; i < n; i++) update(0.016); return window.__tk.state(); },
  layout: () => { layout(); return window.__tk.state().layout; }
};
