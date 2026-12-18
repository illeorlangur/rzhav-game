'use strict';
// ===================== РЖАВЬ: Мальчик и Дельта =====================
const cv = document.getElementById('game');
const cx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, ZOOM = 1;
const VIEW_H = 500;            // сколько мировых единиц видно по вертикали
const WORLD = 4200, MID = WORLD / 2;
const TAU = Math.PI * 2;
const DAY_LEN = 210;           // секунд в сутках

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  ZOOM = H / VIEW_H;
  dark.width = Math.ceil(W / 2); dark.height = Math.ceil(H / 2);
}
const dark = document.createElement('canvas');
const dctx = dark.getContext('2d');
window.addEventListener('resize', resize);

// ---------- утилиты ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const d2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
const dist = (ax, ay, bx, by) => Math.sqrt(d2(ax, ay, bx, by));
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return Math.abs(d); };
function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function segDist2(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1; const l = dx * dx + dy * dy || 1;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / l, 0, 1);
  return d2(px, py, x1 + t * dx, y1 + t * dy);
}
function costText(cost) { return Object.entries(cost).map(([k, v]) => `${ITEMS[k].name} ${v}`).join(', '); }

// ---------- звук ----------
const SND = { ctx: null, on: true, last: {} };
function audioInit() { if (!SND.ctx) { try { SND.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (SND.ctx && SND.ctx.state === 'suspended') SND.ctx.resume(); }
function tone(f1, f2, dur, type = 'square', vol = 0.08, delay = 0) {
  const a = SND.ctx; if (!a) return; const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain(); o.type = type;
  o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.12, freq = 1200) {
  const a = SND.ctx; if (!a) return; const n = Math.floor(a.sampleRate * dur);
  const b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(); s.buffer = b; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = a.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
}
function sfx(k) {
  if (!SND.on || !SND.ctx) return;
  const now = performance.now(); if (SND.last[k] && now - SND.last[k] < 45) return; SND.last[k] = now;
  switch (k) {
    case 'shot': tone(880, 220, 0.09, 'square', 0.05); break;
    case 'laser': tone(1600, 300, 0.18, 'sawtooth', 0.05); break;
    case 'zap': tone(300, 1800, 0.12, 'sawtooth', 0.05); noise(0.08, 0.05, 4000); break;
    case 'melee': noise(0.07, 0.08, 2500); break;
    case 'hit': noise(0.05, 0.07, 900); break;
    case 'boom': noise(0.5, 0.25, 400); tone(120, 40, 0.4, 'sine', 0.15); break;
    case 'gather': tone(240, 180, 0.06, 'triangle', 0.08); noise(0.04, 0.05, 1500); break;
    case 'pick': tone(600, 1200, 0.08, 'triangle', 0.06); break;
    case 'hurt': tone(220, 90, 0.2, 'sawtooth', 0.08); break;
    case 'meow': tone(700, 1250, 0.18, 'sine', 0.1); tone(1250, 650, 0.25, 'sine', 0.09, 0.17); break;
    case 'purr': for (let i = 0; i < 6; i++) tone(70, 60, 0.08, 'sawtooth', 0.04, i * 0.09); break;
    case 'level': [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.08, i * 0.1)); break;
    case 'power': tone(200, 1400, 0.3, 'sine', 0.1); break;
    case 'build': tone(300, 300, 0.05, 'square', 0.06); tone(450, 450, 0.06, 'square', 0.06, 0.07); break;
    case 'boss': tone(80, 50, 1.2, 'sawtooth', 0.12); tone(95, 60, 1.2, 'sawtooth', 0.1); break;
  }
}

// ---------- состояние ----------
let G = null;
const SAVE_KEY = 'rzhav_save_v1';

function newState(seed) {
  return {
    seed: seed || Math.floor(Math.random() * 1e9),
    time: 0.08, day: 1, played: 0,
    p: { x: MID + 60, y: MID + 40, r: 14, hp: 100, food: 90, en: 100, xp: 0, lvl: 1, face: 0, aim: 0, walk: 0,
         owned: ['stick'], wi: 0, fireCd: 0, gatherCd: 0, shield: 0, inv: 0, hurtT: 0, pcd: {} },
    inv: { wood: 0, stone: 0, metal: 0, crystal: 0, berry: 3, meat: 0, steak: 0, medkit: 0, cell: 0, core: 0 },
    kit: { x: MID + 30, y: MID + 70, aff: 50, mode: 'follow', cd: 0, hide: 0, rage: 0, say: '', sayT: 0, nextLine: 8, searchT: 30, face: 0, walk: 0, talkCd: 0, petCd: 0, tx: 0, ty: 0, wanderT: 0 },
    buildings: [], bosses: { queen: false, ship: false }, bossSpawned: { queen: false, ship: false },
    won: false, rescue: null, slowT: 0,
    enemies: [], bullets: [], ebullets: [], fx: [], parts: [], drops: [], texts: [], puddles: [], vortices: [], bombs: [], meteors: [],
    nodes: [], spawnT: 2, wasNight: false, paused: false, placing: null,
  };
}

// ---------- мир: земля ----------
const ground = document.createElement('canvas');
const GS = 0.25;
function renderGround(seed) {
  const R = mulberry(seed + 7);
  ground.width = WORLD * GS; ground.height = WORLD * GS;
  const g = ground.getContext('2d');
  g.fillStyle = '#8a5734'; g.fillRect(0, 0, ground.width, ground.height);
  const cols = ['#7a4a2c', '#9a6740', '#6f4632', '#a37046', '#84502f'];
  for (let i = 0; i < 9000; i++) {
    g.globalAlpha = 0.18 + R() * 0.2; g.fillStyle = cols[Math.floor(R() * cols.length)];
    g.beginPath(); g.arc(R() * ground.width, R() * ground.height, 2 + R() * 14, 0, TAU); g.fill();
  }
  // бирюзовый мох
  for (let i = 0; i < 26; i++) {
    const x = R() * ground.width, y = R() * ground.height, rr = 30 + R() * 80;
    for (let j = 0; j < 60; j++) {
      g.globalAlpha = 0.12 + R() * 0.15; g.fillStyle = R() < 0.5 ? '#3d6b5e' : '#4f7d63';
      const a = R() * TAU, d = R() * rr; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 4 + R() * 16, 0, TAU); g.fill();
    }
  }
  // трещины
  g.strokeStyle = '#4e2f22'; g.lineWidth = 1;
  for (let i = 0; i < 160; i++) {
    g.globalAlpha = 0.35; let x = R() * ground.width, y = R() * ground.height; g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 5; j++) { x += (R() - 0.5) * 22; y += (R() - 0.5) * 22; g.lineTo(x, y); } g.stroke();
  }
  // кратер крушения
  const c = MID * GS; g.globalAlpha = 0.55; const gr = g.createRadialGradient(c, c, 2, c, c, 46);
  gr.addColorStop(0, '#2a1a18'); gr.addColorStop(1, 'rgba(42,26,24,0)'); g.fillStyle = gr; g.beginPath(); g.arc(c, c, 46, 0, TAU); g.fill();
  // край мира
  g.globalAlpha = 1; g.strokeStyle = '#2a1a18'; g.lineWidth = 14; g.strokeRect(0, 0, ground.width, ground.height);
  g.globalAlpha = 1;
}

// ---------- ресурсы ----------
const NODE = {
  tree:    { r: 24, amt: 30, give: 'wood', per: 3, solid: true },
  rock:    { r: 22, amt: 30, give: 'stone', per: 3, solid: true },
  ore:     { r: 20, amt: 24, give: 'metal', per: 2, solid: true },
  crystal: { r: 17, amt: 18, give: 'crystal', per: 2, solid: true },
  bush:    { r: 15, amt: 6, give: 'berry', per: 2, solid: false },
};
const GRID = 160; let ngrid = new Map();
function gkey(x, y) { return (Math.floor(x / GRID) << 16) | Math.floor(y / GRID); }
function gridAdd(n) { const k = gkey(n.x, n.y); if (!ngrid.has(k)) ngrid.set(k, []); ngrid.get(k).push(n); }
function gridDel(n) { const a = ngrid.get(gkey(n.x, n.y)); if (a) { const i = a.indexOf(n); if (i >= 0) a.splice(i, 1); } }
function nodesNear(x, y, out) {
  out.length = 0; const gx = Math.floor(x / GRID), gy = Math.floor(y / GRID);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = ngrid.get(((gx + i) << 16) | (gy + j)); if (a) for (const n of a) out.push(n); }
  return out;
}
const tmpN = [];
function placeNode(type, R) {
  for (let tries = 0; tries < 40; tries++) {
    const x = 80 + R() * (WORLD - 160), y = 80 + R() * (WORLD - 160);
    const dc = dist(x, y, MID, MID);
    if (dc < 170) continue;
    if (type === 'ore' && dc < 500 && R() < 0.75) continue;
    if (type === 'crystal' && dc < 800 && R() < 0.85) continue;
    if (G && G.p && d2(x, y, G.p.x, G.p.y) < 700 * 700 && G.nodes.length > 50) continue;
    let ok = true; for (const n of nodesNear(x, y, tmpN)) if (d2(x, y, n.x, n.y) < 60 * 60) { ok = false; break; }
    if (!ok) continue;
    const n = { type, x, y, amt: NODE[type].amt, r: NODE[type].r, shake: 0, seed: R(), regrow: 0 };
    G.nodes.push(n); gridAdd(n); return n;
  }
}
function genNodes() {
  ngrid = new Map(); G.nodes = [];
  const R = mulberry(G.seed);
  const counts = { tree: 300, rock: 170, ore: 100, crystal: 80, bush: 130 };
  for (const [t, c] of Object.entries(counts)) for (let i = 0; i < c; i++) placeNode(t, R);
  // стартовые ресурсы поближе
  const near = [['tree', 6], ['rock', 4], ['bush', 3], ['ore', 2]];
  for (const [t, c] of near) for (let i = 0; i < c; i++) {
    const a = Math.random() * TAU, d = rnd(220, 420); const n = { type: t, x: MID + Math.cos(a) * d, y: MID + Math.sin(a) * d, amt: NODE[t].amt, r: NODE[t].r, shake: 0, seed: Math.random(), regrow: 0 };
    G.nodes.push(n); gridAdd(n);
  }
}
const respawnQueue = [];

// ---------- ввод ----------
const IN = { mv: null, am: null, keys: {}, mouse: null, gatherHold: false };
function stickVec(s) {
  if (!s) return { x: 0, y: 0, m: 0 };
  const dx = s.cx - s.ox, dy = s.cy - s.oy, l = Math.hypot(dx, dy), R = 55;
  const m = Math.min(1, l / R); return { x: l ? dx / l * m : 0, y: l ? dy / l * m : 0, m, a: Math.atan2(dy, dx), l };
}
cv.addEventListener('pointerdown', e => {
  audioInit(); if (!G || G.paused) return;
  if (e.pointerType === 'mouse') { IN.mouse = { x: e.clientX, y: e.clientY, down: e.button === 0 }; return; }
  const s = { id: e.pointerId, ox: e.clientX, oy: e.clientY, cx: e.clientX, cy: e.clientY, t: performance.now() };
  if (e.clientX < W * 0.45) { if (!IN.mv) IN.mv = s; } else if (!IN.am) IN.am = s;
});
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { IN.mouse = IN.mouse || {}; IN.mouse.x = e.clientX; IN.mouse.y = e.clientY; return; }
  for (const s of [IN.mv, IN.am]) if (s && s.id === e.pointerId) {
    s.cx = e.clientX; s.cy = e.clientY;
    const dx = s.cx - s.ox, dy = s.cy - s.oy, l = Math.hypot(dx, dy);
    if (s === IN.mv && l > 70) { s.ox = s.cx - dx / l * 70; s.oy = s.cy - dy / l * 70; }
  }
});
function endPtr(e) {
  if (e.pointerType === 'mouse') { if (IN.mouse) IN.mouse.down = false; return; }
  if (IN.mv && IN.mv.id === e.pointerId) IN.mv = null;
  if (IN.am && IN.am.id === e.pointerId) IN.am = null;
}
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  IN.keys[e.key.toLowerCase()] = true; audioInit(); if (!G) return;
  const k = e.key.toLowerCase();
  if (k >= '1' && k <= '6') usePower(POWERS[+k - 1].id);
  if (k === 'f' || k === 'а') eat();
  if (k === 'c' || k === 'с') openCraft();
  if (k === 't' || k === 'е') openTalk();
  if (k === 'q' || k === 'й') switchWeapon(-1);
  if (k === 'r' || k === 'к') switchWeapon(1);
  if (k === 'escape') openMenu();
});
window.addEventListener('keyup', e => { IN.keys[e.key.toLowerCase()] = false; });

function tap(id, fn, holdFlag) {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audioInit(); fn(); if (holdFlag) IN[holdFlag] = true; });
  if (holdFlag) { const off = () => IN[holdFlag] = false; el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off); }
}

// ---------- игрок: помощники ----------
const P = () => G.p;
function curWeapon() { return WEAPONS.find(w => w.id === G.p.owned[G.p.wi]) || WEAPONS[0]; }
function xpNeed(l) { return Math.floor(40 * Math.pow(l, 1.45)); }
function maxHp() { return 100 + (G.p.lvl - 1) * 10; }
function isNight() { return G.time > 0.62 && G.time < 0.96; }
function darkness() {
  const t = G.time;
  if (t < 0.55) return 0; if (t < 0.65) return (t - 0.55) / 0.1 * 0.8;
  if (t < 0.93) return 0.8; if (t < 1) return 0.8 * (1 - (t - 0.93) / 0.07); return 0;
}
function nearBuilding(type, r) { for (const b of G.buildings) if (b.type === type && d2(b.x, b.y, G.p.x, G.p.y) < r * r) return b; return null; }
function hasCost(cost) { for (const k in cost) if ((G.inv[k] || 0) < cost[k]) return false; return true; }
function payCost(cost) { for (const k in cost) G.inv[k] -= cost[k]; }
function addItem(k, n, x, y) {
  G.inv[k] = (G.inv[k] || 0) + n;
  floatText((x ?? G.p.x), (y ?? G.p.y) - 24, `+${n} ${ITEMS[k].name}`, ITEMS[k].color);
}
function gainXp(n) {
  const p = G.p; p.xp += n;
  while (p.xp >= xpNeed(p.lvl)) {
    p.xp -= xpNeed(p.lvl); p.lvl++; p.hp = maxHp(); sfx('level');
    const unlocked = POWERS.filter(pw => pw.lvl === p.lvl);
    toast(`Уровень ${p.lvl}!` + (unlocked.length ? ` Новая сила: ${unlocked.map(u => u.name).join(', ')}` : ''), 3.5);
    kitSay(pick(KIT.levelUp), true); buildPowerButtons();
  }
}
function floatText(x, y, text, color = '#efe3c8', big) {
  if (G.texts.length > 40) G.texts.shift();
  G.texts.push({ x, y, text, color, t: 1.2, big });
}
function part(x, y, color, n = 6, sp = 120, size = 3, life = 0.5) {
  for (let i = 0; i < n; i++) {
    if (G.parts.length > 450) G.parts.shift();
    const a = Math.random() * TAU, s = Math.random() * sp;
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * rnd(0.6, 1.2), max: life, color, size: size * rnd(0.6, 1.3) });
  }
}
function fx(o) { if (G.fx.length > 120) G.fx.shift(); o.max = o.life; G.fx.push(o); }
let shake = 0;

// ---------- котёнок ----------
function kitSay(text, force) {
  const k = G.kit; if (!force && k.sayT > 0) return;
  k.say = text; k.sayT = 4.2; if (Math.random() < 0.6 || force) sfx('meow');
}

// ---------- урон ----------
function dmgEnemy(e, d, kx = 0, ky = 0, color) {
  if (e.dead) return;
  e.hp -= d; e.flash = 0.1; e.vx += kx; e.vy += ky;
  floatText(e.x + rnd(-8, 8), e.y - e.r - 6, Math.round(d), color || '#fff');
  if (e.hp <= 0) killEnemy(e); else sfx('hit');
}
function killEnemy(e) {
  e.dead = true; const T = ENEMIES[e.type];
  part(e.x, e.y, T.color, T.boss ? 60 : 14, T.boss ? 320 : 160, T.boss ? 6 : 4, 0.8);
  gainXp(T.xp);
  for (const [k, [a, b]] of Object.entries(T.drop)) { const n = rint(a, b); for (let i = 0; i < n; i++) G.drops.push({ k, n: 1, x: e.x + rnd(-e.r, e.r), y: e.y + rnd(-e.r, e.r), vx: rnd(-60, 60), vy: rnd(-60, 60), t: 0 }); }
  if (T.boss) {
    G.bosses[e.type] = true; shake = 1; sfx('boom'); toast(`${T.name} повержен(а)! Подбери ядро.`, 4); kitSay(KIT.bossDead[0], true);
  } else { sfx('hit'); if (Math.random() < 0.06) kitSay(pick(KIT.kill)); }
}
function hurtPlayer(d, srcX, srcY) {
  const p = G.p; if (p.shield > 0 || p.inv > 0 || G.won && G.rescue) return;
  p.hp -= d; p.hurtT = 0.25; p.inv = 0.35; sfx('hurt'); shake = Math.max(shake, 0.3);
  if (srcX !== undefined) { const a = Math.atan2(p.y - srcY, p.x - srcX); p.kx = Math.cos(a) * 220; p.ky = Math.sin(a) * 220; }
  floatText(p.x, p.y - 30, '-' + Math.round(d), '#e0435a');
  if (p.hp < maxHp() * 0.3 && Math.random() < 0.3) kitSay(pick(KIT.lowhp));
  if (p.hp <= 0) die();
}
function die() {
  const p = G.p; const lost = [];
  for (const k of ['wood', 'stone', 'metal', 'crystal', 'berry', 'meat', 'steak']) { const l = Math.floor(G.inv[k] / 2); if (l) { G.inv[k] -= l; lost.push(l + ' ' + ITEMS[k].name.toLowerCase()); } }
  let sp = null, best = 1e18;
  for (const b of G.buildings) if (b.type === 'campfire') { const dd = d2(b.x, b.y, p.x, p.y); if (dd < best) { best = dd; sp = b; } }
  p.x = sp ? sp.x + 30 : MID + 60; p.y = sp ? sp.y + 30 : MID + 40;
  p.hp = 60; p.food = Math.max(p.food, 50); p.inv = 3; p.shield = 0;
  G.kit.x = p.x - 20; G.kit.y = p.y + 20;
  toast('Тим отключился... Очнулся ' + (sp ? 'у костра' : 'у капсулы') + (lost.length ? '. Потеряно: ' + lost.join(', ') : ''), 5);
  kitSay('Тим! Ты живой! Я так испугался...', true);
  for (const e of G.enemies) if (!ENEMIES[e.type].boss && d2(e.x, e.y, p.x, p.y) < 500 * 500) e.dead = true;
}

// ---------- оружие ----------
function nearestEnemy(x, y, maxR, exclude) {
  let best = null, bd = maxR * maxR;
  for (const e of G.enemies) { if (e.dead || (exclude && exclude.has(e))) continue; const dd = d2(x, y, e.x, e.y); if (dd < bd) { bd = dd; best = e; } }
  return best;
}
function aimAssist(a, range) {
  let best = null, bs = 0.45;
  for (const e of G.enemies) {
    if (e.dead) continue; const dd = dist(G.p.x, G.p.y, e.x, e.y); if (dd > range) continue;
    const ad = angDiff(Math.atan2(e.y - G.p.y, e.x - G.p.x), a); if (ad < bs) { bs = ad; best = e; }
  }
  return best ? Math.atan2(best.y - G.p.y, best.x - G.p.x) : a;
}
function fire(a) {
  const p = G.p, w = curWeapon();
  if (p.fireCd > 0) return;
  if (w.ammo > 0 && G.inv.cell < w.ammo) {
    if (!p.noAmmoT || p.noAmmoT <= 0) { toast('Нет энергоячеек! Скрафти их: 1 кристалл + 1 металл', 2.5); p.noAmmoT = 3; } return;
  }
  p.fireCd = w.rate; G.inv.cell = Math.max(0, +(G.inv.cell - w.ammo).toFixed(2));
  const mx = p.x + Math.cos(a) * 22, my = p.y + Math.sin(a) * 22;
  switch (w.type) {
    case 'melee': case 'cone': {
      const arcR = w.range;
      for (const e of G.enemies) {
        if (e.dead) continue; const dd = dist(p.x, p.y, e.x, e.y); if (dd > arcR + e.r) continue;
        if (angDiff(Math.atan2(e.y - p.y, e.x - p.x), a) > w.arc / 2 + 0.2) continue;
        const kb = w.type === 'cone' ? 420 : 160; dmgEnemy(e, w.dmg, Math.cos(a) * kb, Math.sin(a) * kb, w.color);
      }
      fx({ type: w.type === 'cone' ? 'cone' : 'arc', x: p.x, y: p.y, a, arc: w.arc, r: arcR, color: w.color, life: w.type === 'cone' ? 0.3 : 0.18 });
      sfx(w.type === 'cone' ? 'zap' : 'melee'); break;
    }
    case 'proj': G.bullets.push({ x: mx, y: my, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, dmg: w.dmg, r: 5, life: 1.1, color: w.color }); sfx('shot'); break;
    case 'spread':
      for (let i = 0; i < w.pellets; i++) { const aa = a + (i / (w.pellets - 1) - 0.5) * w.spreadA + rnd(-0.04, 0.04); const sp = w.speed * rnd(0.85, 1.1);
        G.bullets.push({ x: mx, y: my, vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, dmg: w.dmg, r: 4, life: 0.45, color: w.color }); }
      sfx('shot'); shake = Math.max(shake, 0.15); break;
    case 'ray': case 'rail': case 'beam': {
      const x2 = p.x + Math.cos(a) * w.range, y2 = p.y + Math.sin(a) * w.range;
      let hitAny = false;
      for (const e of G.enemies) {
        if (e.dead) continue;
        if (segDist2(e.x, e.y, p.x, p.y, x2, y2) < (e.r + (w.type === 'rail' ? 10 : 4)) ** 2) {
          if (w.type === 'beam') { e.slow = 1.5; }
          dmgEnemy(e, w.dmg, Math.cos(a) * (w.type === 'rail' ? 200 : 30), Math.sin(a) * (w.type === 'rail' ? 200 : 30), w.color); hitAny = true;
        }
      }
      if (w.type === 'beam') { fx({ type: 'line', x1: mx, y1: my, x2, y2, color: w.color, w: 7, life: 0.1 }); if (Math.random() < 0.4) part(x2, y2, '#ffffff', 2, 40, 2, 0.3); }
      else fx({ type: 'line', x1: mx, y1: my, x2, y2, color: w.color, w: w.type === 'rail' ? 12 : 5, life: w.type === 'rail' ? 0.35 : 0.15 });
      sfx(w.type === 'beam' ? 'hit' : 'laser'); if (w.type === 'rail') shake = Math.max(shake, 0.35); break;
    }
    case 'chain': {
      let src = { x: mx, y: my }; const hit = new Set(); const pts = [[mx, my]];
      let tgt = null; let best = 1e9;
      for (const e of G.enemies) { if (e.dead) continue; const dd = dist(p.x, p.y, e.x, e.y); if (dd > w.range) continue; const sc = dd * (1 + angDiff(Math.atan2(e.y - p.y, e.x - p.x), a) * 2); if (sc < best) { best = sc; tgt = e; } }
      for (let i = 0; i < w.chains && tgt; i++) { hit.add(tgt); pts.push([tgt.x, tgt.y]); dmgEnemy(tgt, w.dmg, 0, 0, w.color); src = tgt; tgt = nearestEnemy(src.x, src.y, 180, hit); }
      if (pts.length === 1) pts.push([p.x + Math.cos(a) * 160, p.y + Math.sin(a) * 160]);
      fx({ type: 'zig', pts, color: w.color, life: 0.2 }); sfx('zap'); break;
    }
    case 'lob': G.bullets.push({ x: mx, y: my, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, dmg: 4, r: 7, life: 0.65, color: w.color, onEnd: 'puddle' }); sfx('shot'); break;
    case 'homing':
      for (let i = 0; i < w.count; i++) { const aa = a + (i - 1) * 0.5; G.bullets.push({ x: mx, y: my, vx: Math.cos(aa) * w.speed, vy: Math.sin(aa) * w.speed, dmg: w.dmg, r: 4, life: 2.2, color: w.color, homing: true, trail: true }); }
      sfx('shot'); break;
    case 'vortex': G.bullets.push({ x: mx, y: my, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, dmg: 10, r: 8, life: 0.9, color: w.color, onEnd: 'vortex' }); sfx('zap'); break;
    case 'hole': G.bullets.push({ x: mx, y: my, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, dmg: 20, r: 12, life: 1.6, color: '#b36bff', onEnd: 'hole', big: true }); sfx('boss'); break;
  }
}
function bulletEnd(b) {
  if (b.onEnd === 'puddle') { G.puddles.push({ x: b.x, y: b.y, r: 70, life: 4.5, tick: 0 }); part(b.x, b.y, '#9be84a', 12, 120, 4, 0.5); sfx('hit'); }
  if (b.onEnd === 'vortex') { G.vortices.push({ x: b.x, y: b.y, r: 140, life: 2.4, max: 2.4, dmg: 7, pull: 260, tick: 0, color: '#8a7dff' }); sfx('zap'); }
  if (b.onEnd === 'hole') { G.vortices.push({ x: b.x, y: b.y, r: 240, life: 3.6, max: 3.6, dmg: 22, pull: 520, tick: 0, color: '#b36bff', hole: true }); shake = 0.6; sfx('boom'); }
}
function switchWeapon(d) {
  const p = G.p; p.wi = (p.wi + d + p.owned.length) % p.owned.length; sfx('pick'); updHud(true);
}

// ---------- суперсилы ----------
function usePower(id) {
  const pw = POWERS.find(x => x.id === id), p = G.p;
  if (!pw || G.paused) return;
  if (p.lvl < pw.lvl) { toast(`«${pw.name}» откроется на уровне ${pw.lvl}`, 2); return; }
  if ((p.pcd[id] || 0) > 0) return;
  if (p.en < pw.cost) { toast('Мало энергии', 1.2); return; }
  p.en -= pw.cost; p.pcd[id] = pw.cd; sfx('power');
  const a = p.aim;
  switch (id) {
    case 'dash': {
      const mv = moveVec(); const da = mv.m > 0.1 ? Math.atan2(mv.y, mv.x) : a;
      const x0 = p.x, y0 = p.y; p.x = clamp(p.x + Math.cos(da) * 200, 30, WORLD - 30); p.y = clamp(p.y + Math.sin(da) * 200, 30, WORLD - 30); p.inv = 0.4;
      for (const e of G.enemies) if (!e.dead && segDist2(e.x, e.y, x0, y0, p.x, p.y) < (e.r + 20) ** 2) dmgEnemy(e, 25 + p.lvl * 3, Math.cos(da) * 200, Math.sin(da) * 200, pw.color);
      fx({ type: 'line', x1: x0, y1: y0, x2: p.x, y2: p.y, color: pw.color, w: 18, life: 0.3 }); part(p.x, p.y, pw.color, 14, 160, 3, 0.4); break;
    }
    case 'wave':
      for (const e of G.enemies) { if (e.dead) continue; const dd = dist(p.x, p.y, e.x, e.y); if (dd < 190 + e.r) { const aa = Math.atan2(e.y - p.y, e.x - p.x); dmgEnemy(e, 40 + p.lvl * 4, Math.cos(aa) * 600, Math.sin(aa) * 600, pw.color); } }
      for (const b of G.ebullets) if (d2(b.x, b.y, p.x, p.y) < 190 * 190) b.life = 0;
      fx({ type: 'ring', x: p.x, y: p.y, r0: 20, r1: 200, color: pw.color, life: 0.45 }); shake = 0.4; break;
    case 'shield': p.shield = 5; fx({ type: 'ring', x: p.x, y: p.y, r0: 60, r1: 30, color: pw.color, life: 0.3 }); break;
    case 'rage': G.kit.rage = 8; G.kit.hide = 0; kitSay(pick(KIT.rage), true); part(G.kit.x, G.kit.y, pw.color, 30, 220, 5, 0.7); shake = 0.3; break;
    case 'slow': G.slowT = 5; fx({ type: 'ring', x: p.x, y: p.y, r0: 10, r1: 900, color: pw.color, life: 0.8 }); break;
    case 'meteor': {
      const targets = G.enemies.filter(e => !e.dead && d2(e.x, e.y, p.x, p.y) < 520 * 520);
      for (let i = 0; i < 14; i++) {
        const t = targets.length ? targets[i % targets.length] : null;
        const tx = t ? t.x + rnd(-30, 30) : p.x + rnd(-320, 320), ty = t ? t.y + rnd(-30, 30) : p.y + rnd(-260, 260);
        G.meteors.push({ tx, ty, t: 0.6 + i * 0.12, max: 0.6 + i * 0.12 });
      } break;
    }
  }
  updHud(true);
}

// ---------- добыча, еда, постройка ----------
function gather() {
  const p = G.p; if (p.gatherCd > 0) return;
  let best = null, bd = 1e9;
  for (const n of nodesNear(p.x, p.y, tmpN)) { const dd = dist(p.x, p.y, n.x, n.y) - n.r; if (dd < 46 && dd < bd && n.amt > 0) { bd = dd; best = n; } }
  if (!best) {
    const cf = nearBuilding('campfire', 90);
    if (cf && G.inv.meat > 0) { G.inv.meat--; addItem('steak', 1); sfx('gather'); p.gatherCd = 0.4; return; }
    if (!p.noNodeT || p.noNodeT <= 0) { toast('Подойди вплотную к дереву, камню, руде или кусту', 1.6); p.noNodeT = 2; } return;
  }
  const w = curWeapon(); const mult = w.id === 'spear' ? 1.7 : w.id === 'scythe' ? 2.2 : w.type === 'melee' ? 1.2 : 1;
  const T = NODE[best.type]; let got = Math.max(1, Math.round(T.per * mult));
  got = Math.min(got, best.amt); best.amt -= got; best.shake = 0.2;
  p.aim = Math.atan2(best.y - p.y, best.x - p.x); p.swing = 0.15;
  addItem(T.give, got, best.x, best.y); gainXp(1); sfx('gather');
  part(best.x, best.y, ITEMS[T.give].color, 5, 100, 3, 0.4);
  p.gatherCd = 0.32;
  if (best.amt <= 0) {
    if (best.type === 'bush') { best.regrow = 45; }
    else { gridDel(best); G.nodes.splice(G.nodes.indexOf(best), 1); respawnQueue.push({ type: best.type, t: 70 }); part(best.x, best.y, ITEMS[T.give].color, 16, 160, 4, 0.6); }
  }
}
function eat() {
  const p = G.p, inv = G.inv;
  if (p.hp < maxHp() * 0.45 && inv.medkit > 0) { inv.medkit--; p.hp = Math.min(maxHp(), p.hp + 50); floatText(p.x, p.y - 30, '+50 ❤', '#6fdc8c'); sfx('pick'); return; }
  if (p.food > 95) { if (inv.medkit > 0 && p.hp < maxHp()) { inv.medkit--; p.hp = Math.min(maxHp(), p.hp + 50); sfx('pick'); } else toast('Тим не голоден', 1.2); return; }
  if (inv.steak > 0) { inv.steak--; p.food = Math.min(100, p.food + 38); p.hp = Math.min(maxHp(), p.hp + 10); floatText(p.x, p.y - 30, 'Ням! +38', '#d9a35b'); }
  else if (inv.berry > 0) { inv.berry--; p.food = Math.min(100, p.food + 10); floatText(p.x, p.y - 30, '+10', '#d9a35b'); }
  else if (inv.meat > 0) { inv.meat--; p.food = Math.min(100, p.food + 14); p.hp -= 4; floatText(p.x, p.y - 30, 'Сырое... фу', '#c8565a'); }
  else if (inv.medkit > 0 && p.hp < maxHp()) { inv.medkit--; p.hp = Math.min(maxHp(), p.hp + 50); }
  else { toast('Нет еды. Ягоды — на кустах, мясо — у ползунов', 2); return; }
  sfx('pick');
}
function startPlacing(type) {
  G.placing = { type, rot: 0 }; closeModals();
  document.getElementById('buildBar').style.display = 'flex'; document.getElementById('actions').style.display = 'none';
  toast('Подвинь Тима, чтобы выбрать место', 2);
}
function placingPos() {
  const pl = G.placing, B = BUILDINGS[pl.type], p = G.p;
  const a = pl.rot * Math.PI / 2 + (pl.rot === 0 ? p.face : 0);
  const base = pl.rot === 0 ? p.face : pl.rot * Math.PI / 2;
  const dd = 34 + Math.max(B.w, B.h) / 2 + 10;
  let x = p.x + Math.cos(base) * dd, y = p.y + Math.sin(base) * dd;
  x = Math.round(x / 20) * 20; y = Math.round(y / 20) * 20;
  let ok = x > 40 && y > 40 && x < WORLD - 40 && y < WORLD - 40;
  for (const b of G.buildings) { const BB = BUILDINGS[b.type]; if (Math.abs(b.x - x) < (B.w + BB.w) / 2 - 1 && Math.abs(b.y - y) < (B.h + BB.h) / 2 - 1) ok = false; }
  for (const n of nodesNear(x, y, tmpN)) if (NODE[n.type].solid && Math.abs(n.x - x) < B.w / 2 + n.r - 4 && Math.abs(n.y - y) < B.h / 2 + n.r - 4) ok = false;
  return { x, y, ok };
}
function placeBuilding() {
  const pl = G.placing; if (!pl) return; const B = BUILDINGS[pl.type]; const pos = placingPos();
  if (!pos.ok) { toast('Здесь не поставить', 1.2); return; }
  if (!hasCost(B.cost)) { toast('Не хватает ресурсов', 1.5); return; }
  payCost(B.cost); G.buildings.push({ type: pl.type, x: pos.x, y: pos.y, hp: B.hp, cd: 0, flash: 0 }); sfx('build');
  part(pos.x, pos.y, B.color, 12, 120, 3, 0.5);
  if (Math.random() < 0.3) kitSay(pick(KIT.build));
  if (pl.type === 'beacon') { win(); cancelPlacing(); return; }
  if (!hasCost(B.cost) || pl.type === 'campfire' || pl.type === 'bench') cancelPlacing();
}
function cancelPlacing() { G.placing = null; document.getElementById('buildBar').style.display = 'none'; document.getElementById('actions').style.display = 'grid'; }
function win() {
  G.won = true; G.rescue = { t: 0 }; kitSay(KIT.win[0], true); toast('Маяк работает! Спасательный корабль уже летит...', 5); sfx('level');
}

// ---------- враги ----------
function spawnEnemy(type, x, y) {
  const T = ENEMIES[type]; const sc = T.boss ? 1 : 1 + (G.day - 1) * 0.13;
  if (x === undefined) {
    const a = Math.random() * TAU, d = rnd(720, 900); x = clamp(G.p.x + Math.cos(a) * d, 40, WORLD - 40); y = clamp(G.p.y + Math.sin(a) * d, 40, WORLD - 40);
  }
  const e = { type, x, y, vx: 0, vy: 0, hp: T.hp * sc, max: T.hp * sc, r: T.r, cd: rnd(0.5, 1.5), cd2: 3, flash: 0, slow: 0, anim: Math.random() * 10, dead: false, charge: 0 };
  G.enemies.push(e); return e;
}
function spawnTick(dt) {
  G.spawnT -= dt; if (G.spawnT > 0 || G.rescue) return;
  const night = isNight(); const day = G.day;
  const cap = night ? 16 + day * 3 : 6 + day;
  const alive = G.enemies.filter(e => !ENEMIES[e.type].boss).length;
  G.spawnT = night ? Math.max(0.5, 1.3 - day * 0.06) : Math.max(2, 5 - day * 0.2);
  if (alive >= cap) return;
  const pool = ['crawler', 'crawler', 'crawler'];
  if (day >= 2 || night) pool.push('spitter', 'flyer');
  if (day >= 2 && night) pool.push('brute');
  if (day >= 4) pool.push('brute', 'spitter', 'flyer');
  const type = pick(pool);
  if (night && Math.random() < 0.35) { const e0 = spawnEnemy(type); for (let i = 0; i < 2; i++) spawnEnemy('crawler', e0.x + rnd(-40, 40), e0.y + rnd(-40, 40)); }
  else spawnEnemy(type);
}
function bossCheck() {
  if (!isNight()) return;
  for (const [b, d] of [['queen', 3], ['ship', 6]]) {
    if (G.day >= d && !G.bosses[b] && !G.bossSpawned[b]) {
      G.bossSpawned[b] = true; spawnEnemy(b); sfx('boss'); shake = 0.8;
      toast(`${ENEMIES[b].name} приближается!`, 4); kitSay(pick(KIT.boss), true);
    }
  }
  // если босс исчез (например, после загрузки) — вернуть
  for (const b of ['queen', 'ship']) if (G.bossSpawned[b] && !G.bosses[b] && !G.enemies.some(e => e.type === b)) G.bossSpawned[b] = false;
}
function updEnemies(dt) {
  const p = G.p, ts = G.slowT > 0 ? 0.25 : 1; const k = G.kit;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const T = ENEMIES[e.type]; const edt = dt * ts * (e.slow > 0 ? 0.35 : 1);
    e.anim += edt * 8; e.flash -= dt; e.slow -= dt; e.cd -= edt; e.cd2 -= edt;
    // цель — Тим или ярый котёнок
    let tx = p.x, ty = p.y;
    if (k.rage > 0 && d2(e.x, e.y, k.x, k.y) < d2(e.x, e.y, p.x, p.y)) { tx = k.x; ty = k.y; }
    const dd = dist(e.x, e.y, tx, ty); const a = Math.atan2(ty - e.y, tx - e.x);
    let sp = T.speed; let mx = Math.cos(a), my = Math.sin(a);
    if (!T.boss && dd > 1500) { e.dead = true; continue; }
    if (T.ranged) {
      if (dd < 200) { mx = -mx; my = -my; } else if (dd < 280) { mx = -my * 0.6; my = Math.cos(a) * 0.6; }
      if (e.cd <= 0 && dd < 420) { e.cd = 2; const ba = a + rnd(-0.08, 0.08); G.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(ba) * 260, vy: Math.sin(ba) * 260, dmg: T.dmg * (1 + (G.day - 1) * 0.08), r: 7, life: 2, color: '#9be84a' }); }
    }
    if (e.type === 'queen') {
      if (e.cd2 <= 0) { e.cd2 = 4.5; for (let i = 0; i < 3; i++) spawnEnemy('crawler', e.x + rnd(-50, 50), e.y + rnd(-50, 50)); }
      if (e.charge > 0) { e.charge -= edt; sp *= 3.4; } else if (e.cd <= 0 && dd < 450) { e.cd = 5.5; e.charge = 0.8; fx({ type: 'ring', x: e.x, y: e.y, r0: 30, r1: 90, color: '#ff4a6e', life: 0.3 }); }
    }
    if (e.type === 'ship') {
      const want = 260; const ra = a + Math.PI / 2;
      mx = Math.cos(a) * (dd > want ? 1 : -0.6) + Math.cos(ra) * 0.8; my = Math.sin(a) * (dd > want ? 1 : -0.6) + Math.sin(ra) * 0.8;
      const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
      if (e.cd <= 0) { e.cd = 2.6; const n = 16; const off = Math.random(); for (let i = 0; i < n; i++) { const ba = (i + off) / n * TAU; G.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(ba) * 210, vy: Math.sin(ba) * 210, dmg: 12, r: 7, life: 3, color: '#ff8a3a' }); } sfx('zap'); }
      if (e.cd2 <= 0) { e.cd2 = 1.6; G.bombs.push({ x: p.x + rnd(-30, 30), y: p.y + rnd(-30, 30), t: 1.3, max: 1.3, r: 85, dmg: 22 }); }
    }
    // движение
    e.vx *= Math.pow(0.02, dt); e.vy *= Math.pow(0.02, dt);
    let nx = e.x + (mx * sp + e.vx) * edt, ny = e.y + (my * sp + e.vy) * edt;
    // разведение
    if (!T.boss) for (const o of G.enemies) { if (o === e || o.dead) continue; const od = d2(nx, ny, o.x, o.y), rr = e.r + o.r; if (od < rr * rr && od > 0.01) { const l = Math.sqrt(od); nx += (nx - o.x) / l * (rr - l) * 0.3; ny += (ny - o.y) / l * (rr - l) * 0.3; } }
    if (!T.fly) {
      for (const n of nodesNear(nx, ny, tmpN)) { if (!NODE[n.type].solid) continue; const od = d2(nx, ny, n.x, n.y), rr = e.r + n.r - 4; if (od < rr * rr) { const l = Math.sqrt(od) || 1; nx = n.x + (nx - n.x) / l * rr; ny = n.y + (ny - n.y) / l * rr; } }
      for (const b of G.buildings) {
        const B = BUILDINGS[b.type]; const hw = B.w / 2 + e.r, hh = B.h / 2 + e.r;
        const ox = nx - b.x, oy = ny - b.y;
        if (Math.abs(ox) < hw && Math.abs(oy) < hh) {
          const px = hw - Math.abs(ox), py = hh - Math.abs(oy);
          if (px < py) nx += px * Math.sign(ox || 1); else ny += py * Math.sign(oy || 1);
          if (e.cd <= 0 && !T.ranged) { e.cd = 0.9; b.hp -= T.dmg * 1.4; b.flash = 0.1; part(b.x, b.y, B.color, 3, 80, 3, 0.3); }
        }
      }
    }
    e.x = clamp(nx, 20, WORLD - 20); e.y = clamp(ny, 20, WORLD - 20);
    // ближний бой
    if (!T.ranged && e.type !== 'ship') {
      if (dist(e.x, e.y, p.x, p.y) < e.r + p.r + 4 && e.cd <= 0) { e.cd = T.boss ? 1 : 0.85; hurtPlayer(T.dmg * (T.boss ? 1 : 1 + (G.day - 1) * 0.08), e.x, e.y); }
      if (k.rage <= 0 && k.hide <= 0 && dist(e.x, e.y, k.x, k.y) < e.r + 12 && Math.random() < dt * 0.6) { k.hide = 3; kitSay(pick(KIT.hurt), true); }
    }
  }
  G.buildings = G.buildings.filter(b => { if (b.hp <= 0) { part(b.x, b.y, BUILDINGS[b.type].color, 20, 180, 4, 0.7); sfx('boom'); toast(`${BUILDINGS[b.type].name} разрушен(а)!`, 2); return false; } return true; });
  G.enemies = G.enemies.filter(e => !e.dead);
}

// ---------- обновление ----------
function moveVec() {
  let x = 0, y = 0;
  if (IN.keys['w'] || IN.keys['ц'] || IN.keys['arrowup']) y -= 1; if (IN.keys['s'] || IN.keys['ы'] || IN.keys['arrowdown']) y += 1;
  if (IN.keys['a'] || IN.keys['ф'] || IN.keys['arrowleft']) x -= 1; if (IN.keys['d'] || IN.keys['в'] || IN.keys['arrowright']) x += 1;
  if (x || y) { const l = Math.hypot(x, y); return { x: x / l, y: y / l, m: 1 }; }
  return stickVec(IN.mv);
}
function update(dt) {
  const p = G.p, k = G.kit; G.played += dt;
  // время суток
  const wasNight = isNight();
  G.time += dt / DAY_LEN;
  if (G.time >= 1) { G.time -= 1; G.day++; toast(`День ${G.day}`, 2.5); kitSay(pick(KIT.morning)); saveGame(); }
  if (!wasNight && isNight()) { kitSay(pick(KIT.night), true); toast(`Ночь ${G.day}. Держись!`, 2.5); }
  if (G.slowT > 0) G.slowT -= dt;

  // движение игрока
  const mv = moveVec();
  const speed = 175 * (p.food <= 0 ? 0.7 : 1);
  p.kx = (p.kx || 0) * Math.pow(0.01, dt); p.ky = (p.ky || 0) * Math.pow(0.01, dt);
  let nx = p.x + mv.x * speed * dt + p.kx * dt, ny = p.y + mv.y * speed * dt + p.ky * dt;
  for (const n of nodesNear(nx, ny, tmpN)) { if (!NODE[n.type].solid) continue; const od = d2(nx, ny, n.x, n.y), rr = p.r + n.r - 4; if (od < rr * rr) { const l = Math.sqrt(od) || 1; nx = n.x + (nx - n.x) / l * rr; ny = n.y + (ny - n.y) / l * rr; } }
  p.x = clamp(nx, 30, WORLD - 30); p.y = clamp(ny, 30, WORLD - 30);
  if (mv.m > 0.1) { p.face = Math.atan2(mv.y, mv.x); p.walk += dt * 10 * mv.m; }

  // прицел и стрельба
  p.fireCd -= dt; p.gatherCd -= dt; p.inv -= dt; p.shield -= dt; p.hurtT -= dt; p.swing = (p.swing || 0) - dt; p.noAmmoT = (p.noAmmoT || 0) - dt; p.noNodeT = (p.noNodeT || 0) - dt;
  for (const id in p.pcd) p.pcd[id] -= dt;
  let firing = false, aimA = p.face;
  const w = curWeapon(); const rangeGuess = w.range || 520;
  if (IN.am) {
    const s = stickVec(IN.am);
    if (s.l > 14) { aimA = aimAssist(s.a, rangeGuess); firing = true; }
    else { const e = nearestEnemy(p.x, p.y, Math.min(rangeGuess, 480)); if (e) { aimA = Math.atan2(e.y - p.y, e.x - p.x); firing = true; } }
  } else if (IN.mouse && IN.mouse.x !== undefined) {
    aimA = Math.atan2(IN.mouse.y - H / 2, IN.mouse.x - W / 2); firing = !!IN.mouse.down;
  }
  if (firing) { p.aim = aimA; if (!G.placing) fire(aimA); } else if (p.swing <= 0) p.aim = p.face;
  if (IN.gatherHold || IN.keys['e'] || IN.keys['у']) gather();

  // выживание
  p.food = Math.max(0, p.food - dt * (isNight() ? 0.42 : 0.3));
  if (p.food <= 0) { p.starveT = (p.starveT || 0) - dt; if (p.starveT <= 0) { p.starveT = 1; hurtPlayer(3); } }
  else if (p.food > 55 && p.hp < maxHp()) p.hp = Math.min(maxHp(), p.hp + dt * 0.8);
  if (p.food < 20 && Math.random() < dt * 0.05) kitSay(pick(KIT.hungry));
  p.en = Math.min(100, p.en + dt * 7);
  const cf = nearBuilding('campfire', 120); if (cf && p.hp < maxHp()) p.hp = Math.min(maxHp(), p.hp + dt * 3);

  updKit(dt);
  spawnTick(dt); bossCheck(); updEnemies(dt);

  // пули игрока
  for (const b of G.bullets) {
    b.life -= dt;
    if (b.homing) { const t = nearestEnemy(b.x, b.y, 420); if (t) { const ta = Math.atan2(t.y - b.y, t.x - b.x), ca = Math.atan2(b.vy, b.vx); let da = ta - ca; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; const na = ca + clamp(da, -6 * dt, 6 * dt); const s = Math.hypot(b.vx, b.vy); b.vx = Math.cos(na) * s; b.vy = Math.sin(na) * s; } }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.trail && Math.random() < 0.5) part(b.x, b.y, b.color, 1, 10, 2, 0.25);
    for (const e of G.enemies) {
      if (e.dead || b.life <= 0) continue;
      if (d2(b.x, b.y, e.x, e.y) < (e.r + b.r) ** 2) {
        const sp = Math.hypot(b.vx, b.vy) || 1; dmgEnemy(e, b.dmg, b.vx / sp * 90, b.vy / sp * 90, b.color);
        part(b.x, b.y, b.color, 4, 90, 2, 0.3); b.life = 0;
      }
    }
    if (b.life <= 0 && b.onEnd) bulletEnd(b);
  }
  G.bullets = G.bullets.filter(b => b.life > 0);
  // пули врагов
  for (const b of G.ebullets) {
    b.life -= dt * (G.slowT > 0 ? 0.3 : 1); const ts = G.slowT > 0 ? 0.3 : 1;
    b.x += b.vx * dt * ts; b.y += b.vy * dt * ts;
    if (d2(b.x, b.y, p.x, p.y) < (p.r + b.r) ** 2) { hurtPlayer(b.dmg, b.x - b.vx, b.y - b.vy); b.life = 0; part(b.x, b.y, b.color, 5, 80, 3, 0.3); }
    for (const bl of G.buildings) { const B = BUILDINGS[bl.type]; if (Math.abs(b.x - bl.x) < B.w / 2 && Math.abs(b.y - bl.y) < B.h / 2) { bl.hp -= b.dmg; bl.flash = 0.1; b.life = 0; } }
  }
  G.ebullets = G.ebullets.filter(b => b.life > 0);
  // лужи и воронки
  for (const pu of G.puddles) { pu.life -= dt; pu.tick -= dt; if (pu.tick <= 0) { pu.tick = 0.3; for (const e of G.enemies) if (!e.dead && d2(e.x, e.y, pu.x, pu.y) < (pu.r + e.r) ** 2) { dmgEnemy(e, 6, 0, 0, '#9be84a'); e.slow = Math.max(e.slow, 0.4); } } }
  G.puddles = G.puddles.filter(x => x.life > 0);
  for (const v of G.vortices) {
    v.life -= dt; v.tick -= dt; const doT = v.tick <= 0; if (doT) v.tick = 0.22;
    for (const e of G.enemies) {
      if (e.dead) continue; const dd = dist(e.x, e.y, v.x, v.y); if (dd > v.r + e.r) continue;
      const a = Math.atan2(v.y - e.y, v.x - e.x); const f = ENEMIES[e.type].boss ? 0.2 : 1;
      e.x += (Math.cos(a) * v.pull * 0.5 + Math.cos(a + 1.4) * v.pull * 0.4) * dt * f; e.y += (Math.sin(a) * v.pull * 0.5 + Math.sin(a + 1.4) * v.pull * 0.4) * dt * f;
      if (doT) dmgEnemy(e, v.dmg, 0, 0, v.color);
    }
    if (Math.random() < 0.6) { const a = Math.random() * TAU; G.parts.push({ x: v.x + Math.cos(a) * v.r, y: v.y + Math.sin(a) * v.r, vx: -Math.cos(a) * v.r * 1.5, vy: -Math.sin(a) * v.r * 1.5, life: 0.6, max: 0.6, color: v.color, size: 3 }); }
  }
  G.vortices = G.vortices.filter(x => x.life > 0);
  // бомбы корабля
  for (const b of G.bombs) { b.t -= dt; if (b.t <= 0) { if (d2(b.x, b.y, p.x, p.y) < b.r * b.r) hurtPlayer(b.dmg, b.x, b.y); for (const bl of G.buildings) if (d2(bl.x, bl.y, b.x, b.y) < b.r * b.r) bl.hp -= b.dmg; part(b.x, b.y, '#ff8a3a', 24, 220, 5, 0.6); fx({ type: 'ring', x: b.x, y: b.y, r0: 10, r1: b.r, color: '#ff8a3a', life: 0.3 }); sfx('boom'); shake = Math.max(shake, 0.3); } }
  G.bombs = G.bombs.filter(b => b.t > 0);
  // метеоры
  for (const m of G.meteors) { m.t -= dt; if (m.t <= 0) { for (const e of G.enemies) if (!e.dead && d2(e.x, e.y, m.tx, m.ty) < (95 + e.r) ** 2) dmgEnemy(e, 55 + G.p.lvl * 5, 0, 0, '#ff8a3a'); part(m.tx, m.ty, '#ff8a3a', 26, 260, 5, 0.7); fx({ type: 'ring', x: m.tx, y: m.ty, r0: 10, r1: 100, color: '#ffd84a', life: 0.35 }); sfx('boom'); shake = Math.max(shake, 0.35); } }
  G.meteors = G.meteors.filter(m => m.t > 0);

  // постройки
  for (const b of G.buildings) {
    b.flash -= dt;
    if (b.type === 'turret') { b.cd -= dt; if (b.cd <= 0) { const e = nearestEnemy(b.x, b.y, 380); if (e) { b.cd = 0.45; const a = Math.atan2(e.y - b.y, e.x - b.x); b.a = a; G.bullets.push({ x: b.x + Math.cos(a) * 18, y: b.y + Math.sin(a) * 18, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, dmg: 12 + G.day, r: 4, life: 0.8, color: '#5ff2ff' }); } else b.cd = 0.3; } }
    if (b.type === 'campfire' && Math.random() < dt * 14) G.parts.push({ x: b.x + rnd(-6, 6), y: b.y - 4, vx: rnd(-10, 10), vy: rnd(-60, -30), life: 0.7, max: 0.7, color: pick(['#ffd84a', '#ff8a3a', '#e0435a']), size: 3 });
  }
  // дроп
  for (const d of G.drops) {
    d.t += dt; d.vx *= Math.pow(0.05, dt); d.vy *= Math.pow(0.05, dt); d.x += d.vx * dt; d.y += d.vy * dt;
    const dd = dist(d.x, d.y, p.x, p.y);
    if (d.t > 0.4 && dd < 140) { const a = Math.atan2(p.y - d.y, p.x - d.x); d.x += Math.cos(a) * 420 * dt; d.y += Math.sin(a) * 420 * dt; }
    if (dd < 20) { d.got = true; addItem(d.k, d.n); sfx('pick'); }
    if (d.t > 60) d.got = true;
  }
  G.drops = G.drops.filter(d => !d.got);
  // ресурсы: возрождение
  for (const n of G.nodes) { n.shake -= dt; if (n.regrow > 0) { n.regrow -= dt; if (n.regrow <= 0) n.amt = NODE.bush.amt; } }
  for (const q of respawnQueue) { q.t -= dt; if (q.t <= 0) { placeNode(q.type, Math.random); q.done = true; } }
  for (let i = respawnQueue.length - 1; i >= 0; i--) if (respawnQueue[i].done) respawnQueue.splice(i, 1);
  // частицы, эффекты, тексты
  for (const q of G.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.93; q.vy *= 0.93; }
  G.parts = G.parts.filter(q => q.life > 0);
  for (const f of G.fx) f.life -= dt; G.fx = G.fx.filter(f => f.life > 0);
  for (const t of G.texts) { t.t -= dt; t.y -= 30 * dt; } G.texts = G.texts.filter(t => t.t > 0);
  shake = Math.max(0, shake - dt * 1.8);
  // спасение
  if (G.rescue) { G.rescue.t += dt; if (G.rescue.t > 9 && !G.rescue.shown) { G.rescue.shown = true; showWin(); } }
}

function updKit(dt) {
  const k = G.kit, p = G.p;
  k.sayT -= dt; k.hide -= dt; k.rage -= dt; k.cd -= dt; k.talkCd -= dt; k.petCd -= dt;
  const big = k.rage > 0;
  // поиск цели
  let tgt = null;
  if (k.hide <= 0) tgt = nearestEnemy(k.x, k.y, big ? 400 : 170);
  if (tgt && !big && d2(tgt.x, tgt.y, p.x, p.y) > 300 * 300) tgt = null;
  let tx, ty, sp = big ? 260 : 210;
  if (tgt) { tx = tgt.x; ty = tgt.y; }
  else if (k.mode === 'search') {
    k.wanderT -= dt; if (k.wanderT <= 0 || d2(k.tx, k.ty, p.x, p.y) > 260 * 260) { k.wanderT = rnd(2, 4); const a = Math.random() * TAU; k.tx = p.x + Math.cos(a) * rnd(80, 220); k.ty = p.y + Math.sin(a) * rnd(80, 220); }
    tx = k.tx; ty = k.ty; sp = 120;
    k.searchT -= dt * (1 + k.aff / 100);
    if (k.searchT <= 0) {
      k.searchT = 32; const opts = ['wood', 'stone', 'metal', 'crystal', 'berry']; const it = pick(opts); const n = it === 'crystal' || it === 'metal' ? rint(1, 3) : rint(2, 5);
      G.drops.push({ k: it, n, x: k.x, y: k.y, vx: 0, vy: 0, t: 0 }); kitSay(pick(KIT.found) + ` ${ITEMS[it].name}: ${n}`, true);
    }
  } else {
    const back = p.face + Math.PI + 0.6; tx = p.x + Math.cos(back) * 42; ty = p.y + Math.sin(back) * 42;
  }
  if (k.hide > 0) { const back = p.face + Math.PI; tx = p.x + Math.cos(back) * 26; ty = p.y + Math.sin(back) * 26; }
  const dd = dist(k.x, k.y, tx, ty);
  if (d2(k.x, k.y, p.x, p.y) > 700 * 700) { k.x = p.x - 30; k.y = p.y + 20; }
  if (dd > (tgt ? (big ? 30 : 16) : 8)) {
    const a = Math.atan2(ty - k.y, tx - k.x); const s = Math.min(dd * 4, sp * (dd > 200 ? 1.6 : 1));
    k.x += Math.cos(a) * s * dt; k.y += Math.sin(a) * s * dt; k.face = a; k.walk += dt * 12;
  }
  if (tgt && k.cd <= 0 && dist(k.x, k.y, tgt.x, tgt.y) < tgt.r + (big ? 50 : 18)) {
    k.cd = big ? 0.35 : 0.7;
    const dmg = big ? 45 + p.lvl * 4 : 5 + k.aff / 18 + p.lvl;
    if (big) { for (const e of G.enemies) if (!e.dead && d2(e.x, e.y, k.x, k.y) < 75 * 75) dmgEnemy(e, dmg, 0, 0, '#ff7ad9'); fx({ type: 'arc', x: k.x, y: k.y, a: k.face, arc: 2.4, r: 75, color: '#ff7ad9', life: 0.2 }); }
    else dmgEnemy(tgt, dmg, Math.cos(k.face) * 60, Math.sin(k.face) * 60, '#ff7ad9');
    sfx('melee');
  }
  // реплики
  k.nextLine -= dt;
  if (k.nextLine <= 0) { k.nextLine = rnd(28, 50); if (!G.enemies.length || Math.random() < 0.3) kitSay(pick(isNight() ? KIT.night.concat(KIT.idle) : KIT.idle)); }
}

// ---------- отрисовка ----------
const CAM = { x: MID, y: MID };
function toScreen(x, y) { return [(x - CAM.x) * ZOOM + W / 2, (y - CAM.y) * ZOOM + H / 2]; }

function drawTree(n, t) {
  const s = n.shake > 0 ? Math.sin(t * 60) * 3 : 0; const x = n.x + s, y = n.y;
  cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(x + 6, y + 8, n.r * 1.2, n.r * 0.8, 0, 0, TAU); cx.fill();
  const h = n.seed; const c1 = h < 0.5 ? '#2f7f73' : '#3fa79a', c2 = h < 0.5 ? '#4fb3a1' : '#69c7b0';
  cx.fillStyle = '#3a2418'; cx.beginPath(); cx.arc(x, y, 6, 0, TAU); cx.fill();
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + h * 5; cx.fillStyle = c1; cx.beginPath(); cx.arc(x + Math.cos(a) * n.r * 0.55, y + Math.sin(a) * n.r * 0.55 - 6, n.r * 0.62, 0, TAU); cx.fill(); }
  cx.fillStyle = c2; cx.beginPath(); cx.arc(x - 4, y - 12, n.r * 0.55, 0, TAU); cx.fill();
  cx.fillStyle = '#d14fd6'; for (let i = 0; i < 3; i++) { const a = h * 20 + i * 2.1; cx.beginPath(); cx.arc(x + Math.cos(a) * n.r * 0.7, y - 6 + Math.sin(a) * n.r * 0.6, 2.5, 0, TAU); cx.fill(); }
}
function drawRock(n, col, vein) {
  const s = n.shake > 0 ? Math.sin(performance.now() / 16) * 3 : 0; const x = n.x + s, y = n.y;
  cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(x + 5, y + 6, n.r, n.r * 0.7, 0, 0, TAU); cx.fill();
  cx.fillStyle = col; cx.beginPath();
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; const rr = n.r * (0.8 + hash(i, Math.floor(n.seed * 1000)) * 0.35); cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85); }
  cx.closePath(); cx.fill();
  cx.fillStyle = 'rgba(255,255,255,.15)'; cx.beginPath(); cx.ellipse(x - n.r * 0.25, y - n.r * 0.3, n.r * 0.45, n.r * 0.25, -0.4, 0, TAU); cx.fill();
  if (vein) { cx.strokeStyle = vein; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(x - n.r * 0.6, y); cx.lineTo(x - 2, y - 5); cx.lineTo(x + n.r * 0.5, y + 4); cx.moveTo(x - 4, y + n.r * 0.5); cx.lineTo(x + 4, y + 2); cx.stroke(); }
}
function drawCrystal(n, t) {
  const s = n.shake > 0 ? Math.sin(t * 60) * 3 : 0; const x = n.x + s, y = n.y;
  const glow = cx.createRadialGradient(x, y, 2, x, y, 40); glow.addColorStop(0, 'rgba(209,79,214,.45)'); glow.addColorStop(1, 'rgba(209,79,214,0)');
  cx.fillStyle = glow; cx.beginPath(); cx.arc(x, y, 40, 0, TAU); cx.fill();
  const sh = [[-8, 4, 22, -0.3], [4, 6, 28, 0.15], [12, 6, 16, 0.5], [-2, 8, 14, -0.7]];
  for (const [ox, oy, h, a] of sh) {
    cx.save(); cx.translate(x + ox, y + oy); cx.rotate(a);
    cx.fillStyle = '#a23aa8'; cx.beginPath(); cx.moveTo(-5, 0); cx.lineTo(0, -h); cx.lineTo(5, 0); cx.closePath(); cx.fill();
    cx.fillStyle = '#f08af0'; cx.beginPath(); cx.moveTo(-1, 0); cx.lineTo(0, -h); cx.lineTo(5, 0); cx.closePath(); cx.fill();
    cx.restore();
  }
}
function drawBush(n) {
  const x = n.x, y = n.y;
  cx.fillStyle = '#244a40'; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; cx.beginPath(); cx.arc(x + Math.cos(a) * 8, y + Math.sin(a) * 7, 9, 0, TAU); cx.fill(); }
  cx.fillStyle = '#2f6352'; cx.beginPath(); cx.arc(x, y - 2, 9, 0, TAU); cx.fill();
  if (n.amt > 0) { cx.fillStyle = '#e0435a'; for (let i = 0; i < Math.min(6, n.amt); i++) { const a = i * 1.7 + n.seed * 9; cx.beginPath(); cx.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 8, 3, 0, TAU); cx.fill(); } }
}

function drawBoy(p, t) {
  const x = p.x, y = p.y; const bob = Math.sin(p.walk) * 1.6;
  if (p.inv > 0 && Math.floor(t * 20) % 2 && p.hurtT <= 0 && p.shield <= 0) cx.globalAlpha = 0.6;
  cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(x + 3, y + 10, 14, 7, 0, 0, TAU); cx.fill();
  // ноги
  const lg = Math.sin(p.walk) * 6;
  cx.fillStyle = '#2e3a55'; cx.save(); cx.translate(x, y); cx.rotate(p.face);
  cx.fillRect(-4 + lg, -8, 8, 6); cx.fillRect(-4 - lg, 2, 8, 6); cx.restore();
  // рюкзак + тело
  cx.save(); cx.translate(x, y + bob * 0.3); cx.rotate(p.aim);
  cx.fillStyle = '#b5532b'; cx.fillRect(-15, -9, 8, 18);
  cx.fillStyle = p.hurtT > 0 ? '#ff8080' : '#3fa79a'; cx.beginPath(); cx.ellipse(0, 0, 11, 13, 0, 0, TAU); cx.fill();
  cx.fillStyle = '#2f7f73'; cx.fillRect(-2, -13, 4, 26);
  // руки и оружие
  drawWeaponInHand(curWeapon(), t);
  cx.restore();
  // голова
  cx.fillStyle = '#f0c49a'; cx.beginPath(); cx.arc(x, y - 2 + bob * 0.3, 8.5, 0, TAU); cx.fill();
  cx.fillStyle = '#5a3520'; cx.beginPath(); cx.arc(x - Math.cos(p.aim) * 2, y - 4 + bob * 0.3 - Math.sin(p.aim) * 2, 8.5, p.aim + 1.4, p.aim + 4.9); cx.fill();
  cx.fillStyle = '#1c1420'; cx.beginPath(); cx.arc(x + Math.cos(p.aim - 0.35) * 5.5, y - 2 + Math.sin(p.aim - 0.35) * 5.5, 1.4, 0, TAU); cx.arc(x + Math.cos(p.aim + 0.35) * 5.5, y - 2 + Math.sin(p.aim + 0.35) * 5.5, 1.4, 0, TAU); cx.fill();
  cx.globalAlpha = 1;
  if (p.shield > 0) { cx.strokeStyle = `rgba(111,220,140,${0.5 + Math.sin(t * 10) * 0.2})`; cx.lineWidth = 3; cx.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU + t; cx.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26); } cx.stroke(); cx.fillStyle = 'rgba(111,220,140,.12)'; cx.fill(); }
}
function drawWeaponInHand(w, t) {
  cx.fillStyle = '#f0c49a';
  const sw = G.p.swing > 0 ? Math.sin(G.p.swing / 0.15 * Math.PI) * 0.8 : 0;
  cx.save(); cx.rotate(sw);
  cx.beginPath(); cx.arc(8, 9, 3.5, 0, TAU); cx.fill();
  switch (w.id) {
    case 'stick': cx.fillStyle = '#7a4a2c'; cx.fillRect(8, 6, 22, 4); break;
    case 'spear': cx.fillStyle = '#c9b48a'; cx.fillRect(4, 7, 34, 3); cx.fillStyle = '#efe3c8'; cx.beginPath(); cx.moveTo(38, 4); cx.lineTo(46, 8.5); cx.lineTo(38, 13); cx.fill(); break;
    case 'scythe': cx.fillStyle = '#6b4a5e'; cx.fillRect(4, 7, 28, 3); cx.strokeStyle = w.color; cx.lineWidth = 4; cx.shadowColor = w.color; cx.shadowBlur = 10; cx.beginPath(); cx.arc(30, -6, 16, 0.3, 1.9); cx.stroke(); cx.shadowBlur = 0; break;
    default: {
      const big = ['rail', 'hole', 'gravity', 'shotgun', 'laser'].includes(w.id);
      cx.fillStyle = '#39414f'; cx.fillRect(6, big ? 3 : 5, big ? 30 : 20, big ? 10 : 7);
      cx.fillStyle = w.color === '#2b0b3d' ? '#b36bff' : w.color; cx.shadowColor = cx.fillStyle; cx.shadowBlur = 8;
      cx.fillRect(big ? 30 : 22, big ? 5 : 6, 6, big ? 6 : 5); cx.fillRect(10, big ? 5 : 6, 8, 2);
      cx.shadowBlur = 0;
    }
  }
  cx.restore();
}
function drawKit(k, t) {
  const sc = k.rage > 0 ? 2.6 : 1; const x = k.x, y = k.y; const bob = Math.sin(k.walk) * 1.2;
  cx.save(); cx.translate(x, y); cx.scale(sc, sc);
  if (k.rage > 0) { cx.shadowColor = '#ff7ad9'; cx.shadowBlur = 18; }
  cx.fillStyle = 'rgba(0,0,0,.28)'; cx.beginPath(); cx.ellipse(2, 7, 11, 5, 0, 0, TAU); cx.fill();
  const fa = k.face; const dir = Math.cos(fa) >= 0 ? 1 : -1;
  // хвост
  cx.strokeStyle = '#8f86a8'; cx.lineWidth = 3.5; cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(-7 * dir, 2); cx.quadraticCurveTo(-15 * dir, -4 + Math.sin(t * 5) * 4, -12 * dir, -12 + Math.sin(t * 4) * 3); cx.stroke();
  // тело
  cx.fillStyle = k.rage > 0 ? '#c47ab8' : '#a69cc0'; cx.beginPath(); cx.ellipse(0, 2 + bob * 0.3, 10, 7, 0, 0, TAU); cx.fill();
  cx.fillStyle = '#8f86a8'; cx.fillRect(-7, 6, 3, 4); cx.fillRect(4, 6, 3, 4);
  // голова
  const hx = 7 * dir, hy = -4 + bob * 0.5;
  cx.fillStyle = k.rage > 0 ? '#c47ab8' : '#b8afd0'; cx.beginPath(); cx.arc(hx, hy, 7.5, 0, TAU); cx.fill();
  cx.beginPath(); cx.moveTo(hx - 6, hy - 3); cx.lineTo(hx - 5, hy - 12); cx.lineTo(hx - 1, hy - 6); cx.fill();
  cx.beginPath(); cx.moveTo(hx + 6, hy - 3); cx.lineTo(hx + 5, hy - 12); cx.lineTo(hx + 1, hy - 6); cx.fill();
  cx.fillStyle = '#e08aa8'; cx.beginPath(); cx.moveTo(hx - 5, hy - 5); cx.lineTo(hx - 4.5, hy - 10); cx.lineTo(hx - 2, hy - 6); cx.fill(); cx.beginPath(); cx.moveTo(hx + 5, hy - 5); cx.lineTo(hx + 4.5, hy - 10); cx.lineTo(hx + 2, hy - 6); cx.fill();
  // треугольные глаза-дельты
  const ec = k.rage > 0 ? '#ff4a6e' : '#5ff2ff'; cx.fillStyle = ec; cx.shadowColor = ec; cx.shadowBlur = 8;
  const blink = (Math.floor(t * 0.7 + k.x * 0.001) % 6 === 0 && (t * 0.7 % 1) < 0.12);
  for (const ex of [-3, 3]) { const exx = hx + ex + dir * 1; if (blink) { cx.fillRect(exx - 2, hy - 1, 4, 1.2); } else { cx.beginPath(); cx.moveTo(exx, hy - 3.5); cx.lineTo(exx + 2.4, hy + 0.8); cx.lineTo(exx - 2.4, hy + 0.8); cx.closePath(); cx.fill(); } }
  cx.shadowBlur = 0;
  cx.fillStyle = '#e08aa8'; cx.beginPath(); cx.arc(hx + dir * 1, hy + 3, 1.1, 0, TAU); cx.fill();
  cx.restore();
  if (k.hide > 0) { cx.fillStyle = '#efe3c8'; cx.font = '12px Rubik'; cx.fillText('!', x - 2, y - 18); }
}
function drawEnemy(e, t) {
  const T = ENEMIES[e.type]; const x = e.x, y = e.y, r = e.r; const fl = e.flash > 0;
  const body = fl ? '#ffffff' : (e.slow > 0 ? '#9fe8ff' : T.color);
  if (!T.fly) { cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(x + 3, y + r * 0.6, r, r * 0.45, 0, 0, TAU); cx.fill(); }
  const a = Math.atan2(G.p.y - y, G.p.x - x);
  cx.save(); cx.translate(x, y);
  switch (e.type) {
    case 'crawler': {
      cx.rotate(a); cx.strokeStyle = '#3a1f52'; cx.lineWidth = 2.5;
      for (let i = -1; i <= 1; i++) for (const sd of [-1, 1]) { const w = Math.sin(e.anim + i) * 4; cx.beginPath(); cx.moveTo(i * 6, 0); cx.lineTo(i * 6 + w, sd * 17); cx.stroke(); }
      cx.fillStyle = body; cx.beginPath(); cx.ellipse(-5, 0, 11, 9, 0, 0, TAU); cx.fill(); cx.beginPath(); cx.ellipse(8, 0, 8, 7, 0, 0, TAU); cx.fill();
      cx.fillStyle = '#ffd84a'; cx.beginPath(); cx.arc(12, -3, 2, 0, TAU); cx.arc(12, 3, 2, 0, TAU); cx.fill(); break;
    }
    case 'spitter': {
      cx.fillStyle = body; cx.beginPath(); cx.arc(0, 0, r, 0, TAU); cx.fill();
      cx.fillStyle = fl ? '#fff' : '#3e7a34'; for (let i = 0; i < 6; i++) { const aa = i / 6 * TAU + e.anim * 0.1; cx.beginPath(); cx.arc(Math.cos(aa) * r, Math.sin(aa) * r, 4, 0, TAU); cx.fill(); }
      cx.rotate(a); cx.fillStyle = '#1c1420'; cx.beginPath(); cx.ellipse(7, 0, 5, 4 + Math.sin(e.anim) * 1.5, 0, 0, TAU); cx.fill(); cx.fillStyle = '#9be84a'; cx.beginPath(); cx.arc(-2, 0, 3.5, 0, TAU); cx.fill(); break;
    }
    case 'flyer': {
      cx.rotate(a); const fw = Math.sin(e.anim * 3) * 8;
      cx.fillStyle = 'rgba(239,227,200,.55)'; cx.beginPath(); cx.ellipse(-2, -8 - fw * 0.3, 10, 4 + fw * 0.3, -0.4, 0, TAU); cx.fill(); cx.beginPath(); cx.ellipse(-2, 8 + fw * 0.3, 10, 4 + fw * 0.3, 0.4, 0, TAU); cx.fill();
      cx.fillStyle = body; cx.beginPath(); cx.ellipse(0, 0, 10, 6, 0, 0, TAU); cx.fill(); cx.fillStyle = '#e0435a'; cx.beginPath(); cx.arc(7, 0, 2.5, 0, TAU); cx.fill(); break;
    }
    case 'brute': {
      cx.rotate(a); cx.fillStyle = fl ? '#fff' : '#6e2a24'; cx.beginPath(); cx.arc(6, -18, 9, 0, TAU); cx.arc(6, 18, 9, 0, TAU); cx.fill();
      cx.fillStyle = body; cx.beginPath(); cx.ellipse(0, 0, r, r * 0.85, 0, 0, TAU); cx.fill();
      cx.fillStyle = '#efe3c8'; cx.beginPath(); cx.moveTo(14, -10); cx.lineTo(30, -16); cx.lineTo(16, -4); cx.fill(); cx.beginPath(); cx.moveTo(14, 10); cx.lineTo(30, 16); cx.lineTo(16, 4); cx.fill();
      cx.fillStyle = '#ffd84a'; cx.beginPath(); cx.arc(16, -5, 2.5, 0, TAU); cx.arc(16, 5, 2.5, 0, TAU); cx.fill(); break;
    }
    case 'queen': {
      cx.rotate(a); cx.strokeStyle = '#4a1660'; cx.lineWidth = 5;
      for (let i = -2; i <= 2; i++) for (const sd of [-1, 1]) { const w = Math.sin(e.anim * 0.7 + i) * 8; cx.beginPath(); cx.moveTo(i * 12, 0); cx.lineTo(i * 12 + w, sd * 62); cx.stroke(); }
      cx.fillStyle = body; cx.beginPath(); cx.ellipse(-22, 0, 36, 30, 0, 0, TAU); cx.fill(); cx.beginPath(); cx.ellipse(24, 0, 24, 22, 0, 0, TAU); cx.fill();
      cx.fillStyle = fl ? '#fff' : '#d14fd6'; for (let i = 0; i < 5; i++) { cx.beginPath(); cx.moveTo(30 + i * 3 - 6, -18 + i * 9); cx.lineTo(18, -10 + i * 5); cx.lineTo(22, -14 + i * 7); cx.fill(); }
      cx.fillStyle = '#ffd84a'; cx.shadowColor = '#ffd84a'; cx.shadowBlur = 10; cx.beginPath(); cx.arc(36, -8, 4, 0, TAU); cx.arc(36, 8, 4, 0, TAU); cx.fill(); cx.shadowBlur = 0;
      if (e.charge > 0) { cx.strokeStyle = '#ff4a6e'; cx.lineWidth = 3; cx.beginPath(); cx.arc(0, 0, 60, -0.6, 0.6); cx.stroke(); }
      break;
    }
    case 'ship': {
      cx.rotate(t * 0.8);
      cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(20, 30, r, r * 0.5, 0, 0, TAU); cx.fill();
      cx.fillStyle = body; cx.beginPath(); cx.arc(0, 0, r, 0, TAU); cx.fill();
      cx.fillStyle = fl ? '#fff' : '#264b5e'; cx.beginPath(); cx.arc(0, 0, r * 0.7, 0, TAU); cx.fill();
      for (let i = 0; i < 8; i++) { const aa = i / 8 * TAU; cx.fillStyle = (Math.floor(t * 6) + i) % 2 ? '#ff8a3a' : '#ffd84a'; cx.beginPath(); cx.arc(Math.cos(aa) * r * 0.85, Math.sin(aa) * r * 0.85, 4, 0, TAU); cx.fill(); }
      cx.fillStyle = '#5ff2ff'; cx.shadowColor = '#5ff2ff'; cx.shadowBlur = 16; cx.beginPath(); cx.arc(0, 0, r * 0.32, 0, TAU); cx.fill(); cx.shadowBlur = 0; break;
    }
  }
  cx.restore();
  if (!T.boss && e.hp < e.max) { cx.fillStyle = 'rgba(0,0,0,.6)'; cx.fillRect(x - r, y - r - 10, r * 2, 4); cx.fillStyle = '#e0435a'; cx.fillRect(x - r, y - r - 10, r * 2 * Math.max(0, e.hp / e.max), 4); }
}
function drawBuilding(b, ghost) {
  const B = BUILDINGS[b.type], x = b.x, y = b.y, w = B.w, h = B.h; const fl = b.flash > 0;
  switch (b.type) {
    case 'wall_wood':
      cx.fillStyle = fl ? '#fff' : '#7a5028'; cx.fillRect(x - w / 2, y - h / 2, w, h);
      cx.fillStyle = '#a0703a'; for (let i = 0; i < 4; i++) cx.fillRect(x - w / 2 + 2 + i * 10, y - h / 2 + 2, 7, h - 4);
      cx.fillStyle = '#5a3a1e'; cx.fillRect(x - w / 2, y - 3, w, 6); break;
    case 'wall_stone':
      cx.fillStyle = fl ? '#fff' : '#6d675c'; cx.fillRect(x - w / 2, y - h / 2, w, h);
      cx.fillStyle = '#a39d90'; cx.fillRect(x - 18, y - 18, 17, 10); cx.fillRect(x + 1, y - 18, 17, 10); cx.fillRect(x - 9, y - 5, 18, 10); cx.fillRect(x - 18, y + 8, 17, 10); cx.fillRect(x + 1, y + 8, 17, 10); break;
    case 'campfire':
      cx.fillStyle = '#5a5248'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; cx.beginPath(); cx.arc(x + Math.cos(a) * 15, y + Math.sin(a) * 15, 5, 0, TAU); cx.fill(); }
      cx.fillStyle = '#5a3a1e'; cx.fillRect(x - 10, y - 2, 20, 4); cx.fillRect(x - 2, y - 10, 4, 20);
      if (!ghost) { const f = 1 + Math.sin(performance.now() / 90) * 0.15; cx.fillStyle = '#ff8a3a'; cx.beginPath(); cx.arc(x, y, 9 * f, 0, TAU); cx.fill(); cx.fillStyle = '#ffd84a'; cx.beginPath(); cx.arc(x, y, 5 * f, 0, TAU); cx.fill(); } break;
    case 'bench':
      cx.fillStyle = fl ? '#fff' : '#4a3a30'; cx.fillRect(x - w / 2, y - h / 2, w, h);
      cx.fillStyle = '#7a8f99'; cx.fillRect(x - w / 2 + 3, y - h / 2 + 3, w - 6, 12);
      cx.fillStyle = '#5ff2ff'; cx.fillRect(x + 10, y + 2, 10, 8); cx.fillStyle = '#d14fd6'; cx.fillRect(x - 20, y + 3, 6, 6); cx.fillStyle = '#c9b8ff'; cx.fillRect(x - 10, y + 4, 14, 3); break;
    case 'turret':
      cx.fillStyle = fl ? '#fff' : '#39414f'; cx.beginPath(); cx.arc(x, y, 17, 0, TAU); cx.fill();
      cx.save(); cx.translate(x, y); cx.rotate(b.a || 0); cx.fillStyle = '#6b7f8a'; cx.fillRect(0, -4, 22, 8); cx.restore();
      cx.fillStyle = '#5ff2ff'; cx.beginPath(); cx.arc(x, y, 6, 0, TAU); cx.fill(); break;
    case 'beacon':
      cx.fillStyle = '#39414f'; cx.beginPath(); cx.arc(x, y, 30, 0, TAU); cx.fill(); cx.fillStyle = '#ffd84a'; cx.beginPath(); cx.arc(x, y, 18, 0, TAU); cx.fill();
      cx.strokeStyle = '#ffd84a'; cx.lineWidth = 3; const rr = 30 + (performance.now() / 20) % 60; cx.globalAlpha = 1 - (rr - 30) / 60; cx.beginPath(); cx.arc(x, y, rr, 0, TAU); cx.stroke(); cx.globalAlpha = 1; break;
  }
  if (!ghost && b.hp < B.hp) { cx.fillStyle = 'rgba(0,0,0,.6)'; cx.fillRect(x - w / 2, y + h / 2 + 3, w, 3); cx.fillStyle = '#9be84a'; cx.fillRect(x - w / 2, y + h / 2 + 3, w * b.hp / B.hp, 3); }
}
function drawPod() {
  const x = MID, y = MID - 10;
  cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(x + 8, y + 16, 40, 18, 0.3, 0, TAU); cx.fill();
  cx.save(); cx.translate(x, y); cx.rotate(0.4);
  cx.fillStyle = '#c9c2b0'; cx.beginPath(); cx.ellipse(0, 0, 38, 22, 0, 0, TAU); cx.fill();
  cx.fillStyle = '#b5532b'; cx.fillRect(-38, -4, 76, 8);
  cx.fillStyle = '#3fa79a'; cx.beginPath(); cx.ellipse(14, -6, 12, 8, 0, 0, TAU); cx.fill();
  cx.fillStyle = '#2a1d2c'; cx.beginPath(); cx.moveTo(-30, 10); cx.lineTo(-18, 2); cx.lineTo(-8, 16); cx.fill();
  cx.restore();
  if (Math.random() < 0.15) G.parts.push({ x: x - 20 + rnd(-6, 6), y: y - 4, vx: rnd(-6, 6), vy: rnd(-30, -15), life: 1.4, max: 1.4, color: '#5a4a48', size: 5 });
}

function render(t) {
  const p = G.p;
  CAM.x += (p.x - CAM.x) * 0.15; CAM.y += (p.y - CAM.y) * 0.15;
  const sx = shake > 0 ? rnd(-1, 1) * shake * 10 : 0, sy = shake > 0 ? rnd(-1, 1) * shake * 10 : 0;
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx.fillStyle = '#1c1420'; cx.fillRect(0, 0, W, H);
  cx.setTransform(DPR * ZOOM, 0, 0, DPR * ZOOM, DPR * (W / 2 - CAM.x * ZOOM + sx), DPR * (H / 2 - CAM.y * ZOOM + sy));
  const vw = W / ZOOM / 2 + 80, vh = H / ZOOM / 2 + 80;
  const x0 = CAM.x - vw, y0 = CAM.y - vh, x1 = CAM.x + vw, y1 = CAM.y + vh;
  // земля
  cx.imageSmoothingEnabled = true;
  cx.drawImage(ground, Math.max(0, x0 * GS), Math.max(0, y0 * GS), (x1 - x0) * GS, (y1 - y0) * GS, Math.max(0, x0), Math.max(0, y0), x1 - x0, y1 - y0);
  // мелкий декор
  const C = 70;
  for (let gx = Math.floor(x0 / C); gx <= Math.floor(x1 / C); gx++) for (let gy = Math.floor(y0 / C); gy <= Math.floor(y1 / C); gy++) {
    if (gx < 0 || gy < 0 || gx * C > WORLD || gy * C > WORLD) continue;
    const h = hash(gx, gy); if (h > 0.45) continue; const dx = gx * C + hash(gy, gx) * C, dy = gy * C + hash(gx + 7, gy) * C;
    if (h < 0.15) { cx.fillStyle = '#3f6e5e'; cx.fillRect(dx, dy, 2, 6); cx.fillRect(dx + 3, dy + 1, 2, 5); cx.fillRect(dx - 3, dy + 2, 2, 4); }
    else if (h < 0.3) { cx.fillStyle = '#6a4a3c'; cx.beginPath(); cx.arc(dx, dy, 3, 0, TAU); cx.fill(); }
    else { cx.fillStyle = 'rgba(209,79,214,.6)'; cx.beginPath(); cx.arc(dx, dy, 1.6, 0, TAU); cx.fill(); }
  }
  // лужи, воронки, бомбы
  for (const pu of G.puddles) { cx.globalAlpha = Math.min(1, pu.life) * 0.55; cx.fillStyle = '#7bc43a'; cx.beginPath(); cx.arc(pu.x, pu.y, pu.r, 0, TAU); cx.fill(); cx.globalAlpha = 1; }
  for (const b of G.bombs) { const k = 1 - b.t / b.max; cx.strokeStyle = '#ff4a6e'; cx.lineWidth = 2; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, TAU); cx.stroke(); cx.fillStyle = `rgba(255,74,110,${0.1 + k * 0.25})`; cx.beginPath(); cx.arc(b.x, b.y, b.r * k, 0, TAU); cx.fill(); }
  for (const m of G.meteors) { const k = 1 - m.t / m.max; cx.strokeStyle = 'rgba(255,138,58,.7)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(m.tx, m.ty, 95, 0, TAU); cx.stroke(); }
  drawPod();
  // постройки
  for (const b of G.buildings) if (b.x > x0 - 60 && b.x < x1 + 60 && b.y > y0 - 60 && b.y < y1 + 60) drawBuilding(b);
  // сущности по Y
  const ents = [];
  for (const n of G.nodes) if (n.x > x0 - 40 && n.x < x1 + 40 && n.y > y0 - 40 && n.y < y1 + 40) ents.push(n);
  for (const e of G.enemies) if (!ENEMIES[e.type].fly && e.x > x0 - 80 && e.x < x1 + 80 && e.y > y0 - 80 && e.y < y1 + 80) ents.push(e);
  ents.push(p); ents.push(G.kit);
  ents.sort((a, b) => a.y - b.y);
  for (const o of ents) {
    if (o === p) drawBoy(p, t); else if (o === G.kit) drawKit(o, t);
    else if (o.type in NODE) { if (o.type === 'tree') drawTree(o, t); else if (o.type === 'rock') drawRock(o, '#8d877a'); else if (o.type === 'ore') drawRock(o, '#6f6a66', '#7fd6ff'); else if (o.type === 'crystal') drawCrystal(o, t); else drawBush(o); }
    else drawEnemy(o, t);
  }
  // дроп
  for (const d of G.drops) { cx.fillStyle = ITEMS[d.k].color; cx.save(); cx.translate(d.x, d.y + Math.sin(t * 5 + d.x) * 2); cx.rotate(t * 2); cx.fillRect(-4, -4, 8, 8); cx.restore(); }
  // летающие
  for (const e of G.enemies) if (ENEMIES[e.type].fly) drawEnemy(e, t);
  // призрак постройки
  if (G.placing) {
    const pos = placingPos(); cx.globalAlpha = 0.6; drawBuilding({ type: G.placing.type, x: pos.x, y: pos.y, hp: 1, flash: 0 }, true); cx.globalAlpha = 1;
    const B = BUILDINGS[G.placing.type]; cx.strokeStyle = pos.ok ? '#9be84a' : '#e0435a'; cx.lineWidth = 2; cx.strokeRect(pos.x - B.w / 2, pos.y - B.h / 2, B.w, B.h);
  }
  // спасательный корабль
  if (G.rescue) {
    const bc = G.buildings.find(b => b.type === 'beacon') || p; const k = Math.min(1, G.rescue.t / 6);
    const ry = bc.y - 600 * (1 - k) - 40; cx.fillStyle = 'rgba(255,216,74,.18)'; cx.beginPath(); cx.moveTo(bc.x - 30, ry + 20); cx.lineTo(bc.x + 30, ry + 20); cx.lineTo(bc.x + 90, bc.y + 40); cx.lineTo(bc.x - 90, bc.y + 40); cx.fill();
    cx.fillStyle = '#efe3c8'; cx.beginPath(); cx.ellipse(bc.x, ry, 90, 34, 0, 0, TAU); cx.fill(); cx.fillStyle = '#b5532b'; cx.fillRect(bc.x - 90, ry - 4, 180, 8); cx.fillStyle = '#5ff2ff'; cx.beginPath(); cx.ellipse(bc.x, ry - 14, 30, 16, 0, 0, TAU); cx.fill();
  }

  // ночь
  const dk = darkness();
  if (dk > 0.01) {
    cx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over'; dctx.clearRect(0, 0, dark.width, dark.height);
    dctx.fillStyle = `rgba(14,10,38,${dk})`; dctx.fillRect(0, 0, dark.width, dark.height);
    dctx.globalCompositeOperation = 'destination-out';
    const light = (wx, wy, r, s = 1) => { const [qx, qy] = toScreen(wx, wy); const R = r * ZOOM / 2; const gx = qx / 2, gy = qy / 2; if (gx < -R || gy < -R || gx > dark.width + R || gy > dark.height + R) return; const g = dctx.createRadialGradient(gx, gy, 0, gx, gy, R); g.addColorStop(0, `rgba(0,0,0,${s})`); g.addColorStop(1, 'rgba(0,0,0,0)'); dctx.fillStyle = g; dctx.beginPath(); dctx.arc(gx, gy, R, 0, TAU); dctx.fill(); };
    light(p.x, p.y, 230, 0.95); light(G.kit.x, G.kit.y, 70, 0.5);
    for (const b of G.buildings) { if (b.type === 'campfire') light(b.x, b.y, 300 + Math.sin(t * 9) * 8, 1); else if (b.type === 'turret') light(b.x, b.y, 90, 0.6); else if (b.type === 'beacon') light(b.x, b.y, 340, 1); }
    for (const n of G.nodes) if (n.type === 'crystal' && n.x > x0 && n.x < x1 && n.y > y0 && n.y < y1) light(n.x, n.y, 80, 0.5);
    cx.imageSmoothingEnabled = true; cx.drawImage(dark, 0, 0, W * DPR, H * DPR);
    cx.setTransform(DPR * ZOOM, 0, 0, DPR * ZOOM, DPR * (W / 2 - CAM.x * ZOOM + sx), DPR * (H / 2 - CAM.y * ZOOM + sy));
  }
  // яркое поверх темноты: пули, эффекты
  cx.globalCompositeOperation = 'lighter';
  for (const v of G.vortices) { const k = v.life / v.max; const g = cx.createRadialGradient(v.x, v.y, 0, v.x, v.y, v.r); g.addColorStop(0, v.hole ? 'rgba(0,0,0,0)' : v.color); g.addColorStop(0.5, v.hole ? 'rgba(179,107,255,.35)' : 'rgba(138,125,255,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.globalAlpha = Math.min(1, k * 2); cx.fillStyle = g; cx.beginPath(); cx.arc(v.x, v.y, v.r, 0, TAU); cx.fill(); cx.globalAlpha = 1; }
  for (const b of G.bullets) { cx.fillStyle = b.color; cx.globalAlpha = 0.35; cx.beginPath(); cx.arc(b.x, b.y, b.r * 2.4, 0, TAU); cx.fill(); cx.globalAlpha = 1; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, TAU); cx.fill(); }
  for (const b of G.ebullets) { cx.fillStyle = b.color; cx.globalAlpha = 0.35; cx.beginPath(); cx.arc(b.x, b.y, b.r * 2, 0, TAU); cx.fill(); cx.globalAlpha = 1; cx.beginPath(); cx.arc(b.x, b.y, b.r * 0.7, 0, TAU); cx.fill(); }
  for (const q of G.parts) { cx.globalAlpha = Math.max(0, q.life / q.max); cx.fillStyle = q.color; cx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size); }
  cx.globalAlpha = 1;
  for (const f of G.fx) {
    const k = f.life / f.max; cx.globalAlpha = k; cx.strokeStyle = f.color; cx.fillStyle = f.color;
    if (f.type === 'line') { cx.lineWidth = f.w * k + 1; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(f.x1, f.y1); cx.lineTo(f.x2, f.y2); cx.stroke(); cx.lineWidth = Math.max(1, f.w * k * 0.35); cx.strokeStyle = '#fff'; cx.stroke(); }
    else if (f.type === 'ring') { cx.lineWidth = 5 * k + 1; cx.beginPath(); cx.arc(f.x, f.y, f.r1 + (f.r0 - f.r1) * k, 0, TAU); cx.stroke(); }
    else if (f.type === 'arc') { cx.lineWidth = 8 * k + 2; cx.beginPath(); cx.arc(f.x, f.y, f.r * 0.85, f.a - f.arc / 2, f.a + f.arc / 2); cx.stroke(); }
    else if (f.type === 'cone') { cx.globalAlpha = k * 0.35; cx.beginPath(); cx.moveTo(f.x, f.y); cx.arc(f.x, f.y, f.r * (1.2 - k * 0.5), f.a - f.arc / 2, f.a + f.arc / 2); cx.closePath(); cx.fill(); }
    else if (f.type === 'zig') { cx.lineWidth = 3; cx.beginPath(); cx.moveTo(f.pts[0][0], f.pts[0][1]); for (let i = 1; i < f.pts.length; i++) { const [ax, ay] = f.pts[i - 1], [bx, by] = f.pts[i]; for (let j = 1; j <= 4; j++) cx.lineTo(ax + (bx - ax) * j / 4 + (j < 4 ? rnd(-12, 12) : 0), ay + (by - ay) * j / 4 + (j < 4 ? rnd(-12, 12) : 0)); } cx.stroke(); }
  }
  for (const m of G.meteors) { const k = 1 - Math.min(1, m.t / 0.6); if (m.t < 0.6) { const mx = m.tx - 200 * (1 - k), my = m.ty - 400 * (1 - k); cx.fillStyle = '#ffd84a'; cx.beginPath(); cx.arc(mx, my, 10, 0, TAU); cx.fill(); cx.strokeStyle = 'rgba(255,138,58,.6)'; cx.lineWidth = 8; cx.beginPath(); cx.moveTo(mx, my); cx.lineTo(mx - 60, my - 120); cx.stroke(); } }
  cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
  // тексты
  for (const tx of G.texts) { cx.globalAlpha = Math.min(1, tx.t * 2); cx.font = `${tx.big ? 20 : 13}px "Russo One"`; cx.textAlign = 'center'; cx.fillStyle = '#000'; cx.fillText(tx.text, tx.x + 1, tx.y + 1); cx.fillStyle = tx.color; cx.fillText(tx.text, tx.x, tx.y); }
  cx.globalAlpha = 1;
  // пузырь котёнка
  const k = G.kit;
  if (k.sayT > 0) {
    cx.font = '13px Rubik'; const words = k.say.split(' '); const lines = []; let line = '';
    for (const wd of words) { if (cx.measureText(line + ' ' + wd).width > 190 && line) { lines.push(line); line = wd; } else line = line ? line + ' ' + wd : wd; } lines.push(line);
    const bw = Math.max(...lines.map(l => cx.measureText(l).width)) + 16, bh = lines.length * 16 + 10; const bx = k.x - bw / 2, by = k.y - (k.rage > 0 ? 60 : 30) - bh;
    cx.globalAlpha = Math.min(1, k.sayT * 2);
    cx.fillStyle = '#efe3c8'; cx.fillRect(bx, by, bw, bh); cx.beginPath(); cx.moveTo(k.x - 6, by + bh); cx.lineTo(k.x, by + bh + 8); cx.lineTo(k.x + 6, by + bh); cx.fill();
    cx.strokeStyle = '#1c1420'; cx.lineWidth = 2; cx.strokeRect(bx, by, bw, bh);
    cx.fillStyle = '#1c1420'; cx.textAlign = 'left'; lines.forEach((l, i) => cx.fillText(l, bx + 8, by + 18 + i * 16)); cx.globalAlpha = 1;
  }
  // интерфейс экрана
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.slowT > 0) { cx.fillStyle = 'rgba(201,184,255,.08)'; cx.fillRect(0, 0, W, H); }
  if (p.hurtT > 0) { cx.fillStyle = `rgba(224,67,90,${p.hurtT})`; cx.fillRect(0, 0, W, H); }
  if (p.hp < maxHp() * 0.25) { const g = cx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(224,67,90,${0.25 + Math.sin(t * 6) * 0.1})`); cx.fillStyle = g; cx.fillRect(0, 0, W, H); }
  drawBossBar(); drawSticks(); drawMinimap();
}
function drawBossBar() {
  const b = G.enemies.find(e => ENEMIES[e.type].boss); if (!b) return;
  const w = Math.min(420, W * 0.5), x = (W - w) / 2, y = 64;
  cx.fillStyle = 'rgba(28,20,32,.85)'; cx.fillRect(x - 3, y - 3, w + 6, 18); cx.fillStyle = '#9b2fc9'; cx.fillRect(x, y, w * Math.max(0, b.hp / b.max), 12);
  cx.font = '12px "Russo One"'; cx.textAlign = 'center'; cx.fillStyle = '#efe3c8'; cx.fillText(ENEMIES[b.type].name, W / 2, y + 28);
}
function drawSticks() {
  const draw = (s, col) => { if (!s) return; cx.strokeStyle = 'rgba(239,227,200,.35)'; cx.lineWidth = 3; cx.beginPath(); cx.arc(s.ox, s.oy, 55, 0, TAU); cx.stroke(); const v = stickVec(s); cx.fillStyle = col; cx.beginPath(); cx.arc(s.ox + v.x * 55, s.oy + v.y * 55, 24, 0, TAU); cx.fill(); };
  draw(IN.mv, 'rgba(217,163,91,.6)'); draw(IN.am, 'rgba(224,67,90,.6)');
  if (!IN.mv && G.played < 40) { cx.fillStyle = 'rgba(239,227,200,.35)'; cx.font = '13px Rubik'; cx.textAlign = 'center'; cx.fillText('Касайся слева — идти', W * 0.2, H - 30); cx.fillText('Справа — стрелять', W - 100, H - 30); }
}
function drawMinimap() {
  const s = 84, x = 12, y = 100, sc = s / WORLD, p = G.p;
  cx.fillStyle = 'rgba(28,20,32,.7)'; cx.fillRect(x, y, s, s); cx.strokeStyle = 'rgba(217,163,91,.6)'; cx.lineWidth = 1; cx.strokeRect(x, y, s, s);
  for (const b of G.buildings) { cx.fillStyle = b.type === 'campfire' ? '#ff8a3a' : '#efe3c8'; cx.fillRect(x + b.x * sc - 1, y + b.y * sc - 1, 2.5, 2.5); }
  for (const e of G.enemies) if (ENEMIES[e.type].boss || d2(e.x, e.y, p.x, p.y) < 900 * 900) { cx.fillStyle = ENEMIES[e.type].boss ? '#d14fd6' : '#e0435a'; const r = ENEMIES[e.type].boss ? 3 : 1.5; cx.fillRect(x + e.x * sc - r / 2, y + e.y * sc - r / 2, r, r); }
  cx.fillStyle = '#c9c2b0'; cx.fillRect(x + MID * sc - 1.5, y + MID * sc - 1.5, 3, 3);
  cx.fillStyle = '#5ff2ff'; cx.beginPath(); cx.arc(x + p.x * sc, y + p.y * sc, 2.5, 0, TAU); cx.fill();
}

// ---------- HUD (DOM) ----------
const $ = id => document.getElementById(id);
let hudT = 0;
function toast(text, dur = 2) { const el = $('toast'); el.textContent = text; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('on'), dur * 1000); }
function setBar(id, v, max) { const el = $(id); el.firstElementChild.style.width = clamp(v / max * 100, 0, 100) + '%'; if (el.children[1]) el.children[1].textContent = Math.ceil(v); }
function updHud(force) {
  hudT -= 1; if (hudT > 0 && !force) return; hudT = 6;
  const p = G.p;
  setBar('hpBar', p.hp, maxHp()); setBar('foodBar', p.food, 100); setBar('enBar', p.en, 100); setBar('xpBar', p.xp, xpNeed(p.lvl));
  $('lvl').textContent = `Тим · уровень ${p.lvl}`;
  const w = curWeapon(); $('weapName').innerHTML = `${w.name}<small>${w.ammo ? `ячеек: ${Math.floor(G.inv.cell)} · расход ${w.ammo}` : 'без патронов'}</small>`;
  const hh = Math.floor((G.time * 24 + 6) % 24), mm = Math.floor((G.time * 24 * 60) % 60);
  $('clock').innerHTML = `День ${G.day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}<small>${isNight() ? 'ночь' : G.time > 0.55 ? 'сумерки' : 'день'}</small>`;
  const show = ['wood', 'stone', 'metal', 'crystal', 'berry', 'meat', 'steak', 'medkit', 'core'];
  $('inv').innerHTML = show.filter(k => G.inv[k] > 0).map(k => `<div><span style="background:${ITEMS[k].color}"></span>${ITEMS[k].name}: ${Math.floor(G.inv[k])}</div>`).join('');
  for (const pw of POWERS) {
    const el = $('pw_' + pw.id); if (!el) continue; const locked = p.lvl < pw.lvl; const cd = Math.max(0, p.pcd[pw.id] || 0);
    el.classList.toggle('off', !locked && p.en < pw.cost);
    el.querySelector('.cd').style.height = (cd / pw.cd * 100) + '%';
    el.querySelector('.lk').style.display = locked ? 'flex' : 'none';
  }
}
function buildPowerButtons() {
  const box = $('powers'); box.innerHTML = '';
  for (const pw of POWERS) {
    const d = document.createElement('div'); d.className = 'btn round pw tap'; d.id = 'pw_' + pw.id; d.style.color = pw.color; d.style.borderColor = pw.color;
    d.innerHTML = `${pw.icon}<div class="cd"></div><div class="lk">ур. ${pw.lvl}</div>`;
    d.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audioInit(); usePower(pw.id); });
    box.appendChild(d);
  }
}

// ---------- окна ----------
let craftTab = 'weapons';
function closeModals() { document.querySelectorAll('.modal').forEach(m => m.classList.remove('on')); if (G) G.paused = false; IN.mv = IN.am = null; }
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); closeModals(); }));
document.querySelectorAll('.tab').forEach(t => t.addEventListener('pointerdown', e => { e.preventDefault(); craftTab = t.dataset.tab; document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === t)); renderCraft(); }));
function openCraft() { if (G.placing) return; G.paused = true; $('craftModal').classList.add('on'); renderCraft(); }
function costHtml(cost) { return Object.entries(cost).map(([k, v]) => `<span class="${(G.inv[k] || 0) >= v ? 'ok' : 'no'}">${ITEMS[k].name} ${Math.floor(G.inv[k] || 0)}/${v}</span>`).join(' · '); }
function renderCraft() {
  const L = $('craftList'); const bench = !!nearBuilding('bench', 220), fire = !!nearBuilding('campfire', 120);
  let html = '';
  if (craftTab === 'weapons') {
    html += `<p style="font-size:12px;color:#cfc2a6;margin:4px">${bench ? 'Верстак рядом — доступно всё оружие.' : 'Продвинутое оружие собирается только рядом с верстаком (вкладка «Постройки»).'}</p>`;
    for (const w of WEAPONS) {
      const own = G.p.owned.includes(w.id); const eq = curWeapon().id === w.id;
      let btn;
      if (own) btn = eq ? `<div class="btn off">В руках</div>` : `<div class="btn tap" data-eq="${w.id}">Взять</div>`;
      else if (w.bench && !bench) btn = `<div class="btn off">Нужен верстак</div>`;
      else btn = `<div class="btn tap ${hasCost(w.cost) ? '' : 'off'}" data-cw="${w.id}">Собрать</div>`;
      html += `<div class="row"><div class="sw" style="background:${w.color === '#2b0b3d' ? '#b36bff' : w.color}"></div><div class="tx"><b>${w.name}</b><p>${w.desc} Урон ${w.dmg}${w.pellets ? '×' + w.pellets : ''}${w.ammo ? ', ячеек за выстрел: ' + w.ammo : ''}</p>${own ? '' : `<div class="cost">${costHtml(w.cost)}</div>`}</div>${btn}</div>`;
    }
  } else if (craftTab === 'build') {
    for (const [id, B] of Object.entries(BUILDINGS)) {
      const need = B.bench && !bench; const extra = id === 'beacon' ? `<p>Ядер боссов: ${G.inv.core}/2</p>` : '';
      html += `<div class="row"><div class="sw" style="background:${B.color}"></div><div class="tx"><b>${B.name}</b><p>${B.desc}</p>${extra}<div class="cost">${costHtml(B.cost)}</div></div>${need ? '<div class="btn off">Нужен верстак</div>' : `<div class="btn tap ${hasCost(B.cost) ? '' : 'off'}" data-cb="${id}">Строить</div>`}</div>`;
    }
  } else {
    for (const it of CRAFT_ITEMS) {
      const need = it.fire && !fire;
      html += `<div class="row"><div class="sw" style="background:${ITEMS[Object.keys(it.give)[0]].color}"></div><div class="tx"><b>${it.name}</b><p>${it.desc}</p><div class="cost">${costHtml(it.cost)}</div></div>${need ? '<div class="btn off">Нужен костёр</div>' : `<div class="btn tap ${hasCost(it.cost) ? '' : 'off'}" data-ci="${it.id}">Сделать</div>`}</div>`;
    }
  }
  L.innerHTML = html;
  L.querySelectorAll('[data-cw]').forEach(b => b.addEventListener('click', () => { const w = WEAPONS.find(x => x.id === b.dataset.cw); if (!hasCost(w.cost)) { toast('Не хватает ресурсов', 1.4); return; } payCost(w.cost); G.p.owned.push(w.id); G.p.wi = G.p.owned.length - 1; sfx('level'); toast(`${w.name} готов(а)!`, 2); kitSay(pick(KIT.newWeapon), true); gainXp(15); renderCraft(); updHud(true); }));
  L.querySelectorAll('[data-eq]').forEach(b => b.addEventListener('click', () => { G.p.wi = G.p.owned.indexOf(b.dataset.eq); sfx('pick'); renderCraft(); updHud(true); }));
  L.querySelectorAll('[data-cb]').forEach(b => b.addEventListener('click', () => { const B = BUILDINGS[b.dataset.cb]; if (!hasCost(B.cost)) { toast('Не хватает ресурсов', 1.4); return; } startPlacing(b.dataset.cb); }));
  L.querySelectorAll('[data-ci]').forEach(b => b.addEventListener('click', () => { const it = CRAFT_ITEMS.find(x => x.id === b.dataset.ci); if (!hasCost(it.cost)) { toast('Не хватает ресурсов', 1.4); return; } payCost(it.cost); for (const [k, v] of Object.entries(it.give)) G.inv[k] = (G.inv[k] || 0) + v; sfx('build'); gainXp(2); renderCraft(); updHud(true); }));
}

// --- разговор с Дельтой ---
function openTalk() {
  if (G.placing) return; G.paused = true; $('talkModal').classList.add('on'); sfx('meow');
  talkSay(G.kit.aff > 70 ? 'Мрр! Ты хотел поговорить? Я весь твой. Ну, кроме хвоста.' : G.kit.aff > 35 ? 'Мяу? Слушаю тебя, Тим.' : 'Ну... чего тебе?');
}
function talkSay(text) {
  $('talkText').textContent = text; const k = G.kit;
  const hearts = Math.round(k.aff / 20);
  $('affection').textContent = 'Дружба: ' + '♥'.repeat(hearts) + '♡'.repeat(5 - hearts);
  const opts = [
    ['how', 'Как дела?'], ['what', 'Что мне делать?'], ['planet', 'Расскажи о планете'], ['story', 'Расскажи о себе'], ['joke', 'Пошути'],
    ['pet', 'Погладить'], ['feed', `Дать ягоду (${G.inv.berry})`], ['mode', k.mode === 'search' ? 'Держись рядом' : 'Ищи ресурсы'],
  ];
  $('talkOpts').innerHTML = opts.map(([id, l]) => `<div class="btn tap" data-t="${id}">${l}</div>`).join('');
  $('talkOpts').querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => talkOpt(b.dataset.t)));
  drawPortrait();
}
function adviceLine() {
  const p = G.p, inv = G.inv; const has = t => G.buildings.some(b => b.type === t);
  if (p.hp < maxHp() * 0.35) return 'Ты весь в царапинах! Сделай аптечку: 3 ягоды и кристалл. Или посиди у костра.';
  if (p.food < 30) return 'Сначала поешь. Ягоды на тёмных кустах, а мясо лучше пожарить у костра — кнопка «Добыть» рядом с огнём.';
  if (!has('campfire')) return 'Построй костёр: 15 дерева и 5 камней. Он светит ночью, лечит, и там ты будешь возрождаться.';
  if (!p.owned.includes('spear') && !p.owned.includes('plasma')) return 'Палка — это несерьёзно. Скрафти копьё (20 дерева, 10 камня) или плазменный пистолет, если найдёшь голубую руду и фиолетовые кристаллы.';
  if (!has('bench')) return 'Нам нужен верстак: 30 дерева, 20 камня, 10 металла. Без него не собрать крутые пушки.';
  if (inv.cell < 15 && p.owned.length > 2) return 'Патроны кончаются! Энергоячейки делаются из кристалла и металла.';
  if (!G.bosses.queen) return G.day < 3 ? `До Королевы Роя ${3 - G.day} дн. Построй стены вокруг костра и поставь турель.` : 'Королева Роя где-то рядом. Целься в неё, а мелочь оставь мне!';
  if (!G.bosses.ship) return G.day < 6 ? 'Следующий босс — корабль-разоритель, на шестую ночь. Он бросает бомбы: увидишь красный круг — беги!' : 'Корабль-разоритель летает над нами! Бей из рельсотрона или молниемёта!';
  if (inv.core >= 2) return 'У нас два ядра! Строй спасательный маяк у верстака. Полетим домой!';
  return 'Найди второе ядро и строй маяк!';
}
function talkOpt(id) {
  const k = G.kit; const tier = k.aff > 66 ? 'hi' : k.aff > 33 ? 'mid' : 'lo';
  const bump = n => { k.aff = clamp(k.aff + n, 0, 100); };
  if (['how', 'planet', 'story', 'joke', 'what'].includes(id) && k.talkCd <= 0) { bump(2); k.talkCd = 20; }
  switch (id) {
    case 'how': talkSay(pick(KIT_TALK.how[tier])); sfx('meow'); break;
    case 'what': talkSay(adviceLine()); break;
    case 'planet': talkSay(pick(KIT_TALK.planet)); break;
    case 'story': talkSay(pick(KIT_TALK.story)); break;
    case 'joke': talkSay(pick(KIT_TALK.joke)); break;
    case 'pet': if (k.petCd > 0) { talkSay('Мрр... дай мне немного полежать, потом ещё.'); break; } k.petCd = 10; bump(4); G.p.hp = Math.min(maxHp(), G.p.hp + 5); sfx('purr'); talkSay(pick(KIT.pet)); break;
    case 'feed': if (G.inv.berry > 0) { G.inv.berry--; bump(8); sfx('meow'); talkSay(pick(KIT.feed)); } else talkSay(pick(KIT.feedNo)); break;
    case 'mode': k.mode = k.mode === 'search' ? 'follow' : 'search'; talkSay(k.mode === 'search' ? 'Отлично! Побегаю вокруг и поищу что-нибудь полезное. Чем больше дружба, тем чаще нахожу!' : 'Хорошо, держусь рядом и кусаю всех, кто полезет.'); break;
  }
  updHud(true);
}
function drawPortrait() {
  const c = $('kitPortrait').getContext('2d'); const t = performance.now() / 1000;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#3a2638'; c.fillRect(0, 0, 300, 300);
  c.fillStyle = '#4a3148'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(hash(i, 1) * 300, hash(i, 2) * 300, 3 + hash(i, 3) * 10, 0, TAU); c.fill(); }
  c.translate(150, 170);
  c.fillStyle = '#a69cc0'; c.beginPath(); c.ellipse(0, 90, 95, 60, 0, 0, TAU); c.fill();
  c.fillStyle = '#b8afd0'; c.beginPath(); c.arc(0, 0, 82, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(-70, -30); c.lineTo(-62, -120); c.lineTo(-15, -68); c.fill(); c.beginPath(); c.moveTo(70, -30); c.lineTo(62, -120); c.lineTo(15, -68); c.fill();
  c.fillStyle = '#e08aa8'; c.beginPath(); c.moveTo(-58, -45); c.lineTo(-55, -100); c.lineTo(-25, -66); c.fill(); c.beginPath(); c.moveTo(58, -45); c.lineTo(55, -100); c.lineTo(25, -66); c.fill();
  c.fillStyle = '#9a90b6'; c.fillRect(-10, -78, 6, 22); c.fillRect(4, -78, 6, 22);
  c.fillStyle = '#5ff2ff'; c.shadowColor = '#5ff2ff'; c.shadowBlur = 25;
  for (const ex of [-32, 32]) { c.beginPath(); c.moveTo(ex, -30); c.lineTo(ex + 22, 10); c.lineTo(ex - 22, 10); c.closePath(); c.fill(); }
  c.shadowBlur = 0; c.fillStyle = '#e8ffff'; for (const ex of [-32, 32]) { c.beginPath(); c.arc(ex - 4, -6, 5, 0, TAU); c.fill(); }
  c.fillStyle = '#e08aa8'; c.beginPath(); c.moveTo(-8, 22); c.lineTo(8, 22); c.lineTo(0, 31); c.fill();
  c.strokeStyle = '#5a4e6e'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 31); c.quadraticCurveTo(-10, 44, -20, 36); c.moveTo(0, 31); c.quadraticCurveTo(10, 44, 20, 36); c.stroke();
  c.strokeStyle = 'rgba(239,227,200,.7)'; c.lineWidth = 2; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(s * 30, 30 + i * 6); c.lineTo(s * 95, 18 + i * 12); c.stroke(); }
}

// --- меню ---
function openMenu() { if (!G) return; G.paused = true; $('menuModal').classList.add('on'); $('helpText').style.display = 'none'; }
function showWin() {
  G.paused = true; $('menuModal').classList.add('on'); $('helpText').style.display = 'block';
  $('helpText').innerHTML = `<b style="font-size:18px">Победа!</b><br>Спасательный корабль забрал Тима и Дельту с Ржави за ${G.day} дн. Дельта уже спит у тебя на коленях.<br><br>Можно продолжить: Ржавь бесконечна, и каждая новая ночь — сложнее.`;
}

// ---------- сохранение ----------
function saveGame() {
  if (!G) return;
  const s = { seed: G.seed, time: G.time, day: G.day, played: G.played, p: { ...G.p, pcd: {} }, inv: G.inv, kit: { aff: G.kit.aff, mode: G.kit.mode },
    buildings: G.buildings.map(b => ({ type: b.type, x: b.x, y: b.y, hp: b.hp })), bosses: G.bosses, won: G.won };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { }
}
function loadGame() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!s) return false;
    G = newState(s.seed); Object.assign(G.p, s.p, { pcd: {}, fireCd: 0, gatherCd: 0, shield: 0, inv: 2, hurtT: 0 }); G.inv = Object.assign(G.inv, s.inv);
    G.time = s.time; G.day = s.day; G.played = s.played || 100; G.kit.aff = s.kit.aff; G.kit.mode = s.kit.mode; G.kit.x = G.p.x - 30; G.kit.y = G.p.y + 20;
    G.buildings = s.buildings.map(b => ({ ...b, cd: 0, flash: 0 })); G.bosses = s.bosses; G.won = s.won; return true;
  } catch (e) { return false; }
}

// ---------- старт ----------
function startGame(fresh) {
  audioInit();
  if (fresh || !loadGame()) G = newState();
  renderGround(G.seed); genNodes();
  CAM.x = G.p.x; CAM.y = G.p.y;
  $('title').style.display = 'none'; $('hud').style.display = 'block';
  buildPowerButtons(); updHud(true);
  if (fresh) { setTimeout(() => kitSay('Тим! Ты очнулся! Мы разбились на какой-то ржавой планете. Я — Дельта, и я буду с тобой.', true), 800); setTimeout(() => toast('Подойди к дереву или камню и жми «Добыть»', 5), 5200); }
  else kitSay('С возвращением, Тим!', true);
}
tap('tNew', () => { if (localStorage.getItem(SAVE_KEY) && !confirm('Начать заново? Старое сохранение пропадёт.')) return; localStorage.removeItem(SAVE_KEY); startGame(true); });
tap('tContinue', () => startGame(false));
if (localStorage.getItem(SAVE_KEY)) $('tContinue').style.display = 'inline-flex';
tap('wPrev', () => switchWeapon(-1)); tap('wNext', () => switchWeapon(1));
tap('bGather', () => gather(), 'gatherHold'); tap('bEat', eat); tap('bCraft', openCraft); tap('bTalk', openTalk);
tap('bPlace', placeBuilding); tap('bCancel', cancelPlacing); tap('bRot', () => { if (G.placing) G.placing.rot = (G.placing.rot + 1) % 5; });
tap('menuBtn', openMenu); tap('mResume', closeModals);
tap('mHelp', () => { const h = $('helpText'); h.style.display = h.style.display === 'none' ? 'block' : 'none'; });
tap('mSound', () => { SND.on = !SND.on; $('mSound').textContent = 'Звук: ' + (SND.on ? 'вкл' : 'выкл'); });
tap('mSave', () => { saveGame(); toast('Сохранено', 1.5); closeModals(); });
tap('mNew', () => { if (!confirm('Начать новую игру? Прогресс пропадёт.')) return; localStorage.removeItem(SAVE_KEY); closeModals(); cancelPlacingSafe(); startGame(true); });
function cancelPlacingSafe() { if (G && G.placing) cancelPlacing(); }
document.addEventListener('visibilitychange', () => { if (document.hidden && G) { saveGame(); openMenu(); } });
setInterval(() => { if (G && !G.paused) saveGame(); }, 30000);
// кнопка «назад» Android (Capacitor)
try { const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (App) App.addListener('backButton', () => { if (document.querySelector('.modal.on')) closeModals(); else if (G) openMenu(); }); } catch (e) { }

// ---------- цикл ----------
resize();
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G) {
    if (!G.paused) update(dt);
    render(now / 1000);
    if (!G.paused) updHud();
    if ($('talkModal').classList.contains('on')) drawPortrait();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__G = () => G; // для отладки
