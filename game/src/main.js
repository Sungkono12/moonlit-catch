// Moonlit Catch — Lanternfin Lagoon.
// A complete, original fishing game in plain static files: no libraries, no
// network, every sprite and sound drawn/synthesised in code at run time.
//
// You have seven days on the lagoon to earn 1,500 coins of fish and relight
// the harbour lantern. Move the boat, charge a cast, watch the bobber, hook
// the bite inside its timing window, then reel against a live tension meter:
// hold to gain line, ease off when the fish surges or the line snaps. Thirteen
// species live at different depths and hours; the day's catch is counted and
// priced in the log panel, and coins buy rod, line, lure, lantern and bait
// upgrades in the tackle shop.
//
// Controls: A/D or arrows move the boat · hold/release Space or mouse to cast,
// hook and reel · S shop · H help · P pause · M mute · Enter confirm.
// Deterministic screenshot scenes: ?shot=play|title|shop|end&seed=1

const W = 1280, H = 720;
const PANEL_X = 980;              // catch-log panel starts here
const SURFACE = 302;              // water line
const GOAL = 1500, DAYS = 7, DAY_SECONDS = 115;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * s)}px`;
  canvas.style.height = `${Math.floor(H * s)}px`;
}
addEventListener('resize', fit); fit();

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = (parseInt(params.get('seed') || '0', 10) || (Date.now() % 2147483647)) >>> 0;
function rng() { // mulberry32
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rr = (a, b) => a + rng() * (b - a);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------- species ----------------
// zone: 0 shallow, 1 mid, 2 deep. fight: surge strength. glow: drawn lit.
const SPECIES = [
  { name: 'Silver Sardine', zone: 0, lo: 8,   hi: 15,  kg: [0.1, 0.4], fight: 0.5, body: '#c7d6e2', fin: '#7fa3bd', stripe: '#8fb4cc', w: 30 },
  { name: 'Bluegill',       zone: 0, lo: 14,  hi: 24,  kg: [0.3, 0.9], fight: 0.7, body: '#4f86c6', fin: '#2e5d94', stripe: '#f2c14e', w: 24 },
  { name: 'Coral Perch',    zone: 0, lo: 20,  hi: 36,  kg: [0.4, 1.2], fight: 0.8, body: '#ff8a66', fin: '#d95f43', stripe: '#ffe3b3', w: 18 },
  { name: 'Pufferfish',     zone: 0, lo: 26,  hi: 44,  kg: [0.5, 1.4], fight: 0.6, body: '#e8d27a', fin: '#bfa94e', stripe: '#8a7a33', w: 10, round: true },
  { name: 'Seahorse',       zone: 1, lo: 45,  hi: 75,  kg: [0.1, 0.3], fight: 0.5, body: '#f2b04e', fin: '#d98a2b', stripe: '#fff0c9', w: 7 },
  { name: 'Striped Bass',   zone: 1, lo: 32,  hi: 55,  kg: [1.2, 3.4], fight: 1.1, body: '#9db8a4', fin: '#5f7f6a', stripe: '#3c5546', w: 20 },
  { name: 'Rainbow Trout',  zone: 1, lo: 42,  hi: 72,  kg: [0.8, 2.6], fight: 1.2, body: '#7fc7b8', fin: '#e2708a', stripe: '#f6a8c1', w: 14 },
  { name: 'Whisker Catfish',zone: 1, lo: 36,  hi: 58,  kg: [1.5, 4.2], fight: 1.0, body: '#6b7f9e', fin: '#43536e', stripe: '#c9d6ea', w: 15 },
  { name: 'Golden Koi',     zone: 1, lo: 60,  hi: 95,  kg: [1.0, 3.0], fight: 1.1, body: '#ffb52e', fin: '#e07f13', stripe: '#fff3d6', w: 6, glow: '#ffd166' },
  { name: 'Ribbon Eel',     zone: 2, lo: 40,  hi: 66,  kg: [0.9, 2.8], fight: 1.3, body: '#3fae8a', fin: '#1f7a5c', stripe: '#b8f2dd', w: 16, eel: true },
  { name: 'Lantern Angler', zone: 2, lo: 75,  hi: 120, kg: [1.4, 3.8], fight: 1.4, body: '#4a4e8f', fin: '#2c2f5e', stripe: '#9aa3ff', w: 9, glow: '#aef3ff' },
  { name: 'Void Stingray',  zone: 2, lo: 95,  hi: 150, kg: [3.0, 7.5], fight: 1.6, body: '#5b4a8a', fin: '#3a2d63', stripe: '#c9b8ff', w: 5, ray: true },
  { name: 'Lanternfin',     zone: 2, lo: 130, hi: 200, kg: [2.0, 5.0], fight: 1.7, body: '#ffcf5c', fin: '#ff8a3d', stripe: '#fff7dd', w: 3, glow: '#ffe9a3' },
];
const WEATHERS = [
  { name: 'Calm & clear', bite: 1.0, rare: 1.0, rain: 0, wind: 0.2 },
  { name: 'Sea breeze',   bite: 0.9, rare: 1.1, rain: 0, wind: 1.0 },
  { name: 'Soft rain',    bite: 0.75, rare: 1.25, rain: 1, wind: 0.4 },
  { name: 'Golden calm',  bite: 0.85, rare: 1.5, rain: 0, wind: 0.1 },
];
const UPGRADES = [
  { id: 'rod',     name: 'Bamboo Rod',    icon: '🎣', max: 3, costs: [60, 140, 280],  desc: 'Reel faster, cast farther' },
  { id: 'line',    name: 'Silk Line',     icon: '🧵', max: 3, costs: [50, 120, 240],  desc: 'Tension rises slower' },
  { id: 'lure',    name: 'Glow Lure',     icon: '✨', max: 3, costs: [70, 160, 320],  desc: 'Bites sooner, rarer fish' },
  { id: 'lantern', name: 'Boat Lantern',  icon: '🏮', max: 2, costs: [90, 200],       desc: 'Dusk fish bite far more' },
  { id: 'bait',    name: 'Shrimp Bait ×3',icon: '🦐', max: 99, costs: [25],           desc: 'Next 3 casts: instant interest' },
];

// ---------------- audio (synth, no assets) ----------------
let AC = null, muted = false;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, dur, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
  if (muted || !audio()) return;
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.1, freq = 900, delay = 0) {
  if (muted || !audio()) return;
  const t = AC.currentTime + delay, n = Math.floor(AC.sampleRate * dur);
  const buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = AC.createBufferSource(); src.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = AC.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(AC.destination); src.start(t);
}
const sfx = {
  cast: () => noise(0.35, 0.06, 1600),
  splash: () => { noise(0.3, 0.14, 700); tone(320, 0.18, 'sine', 0.05, -180); },
  bite: () => { tone(880, 0.12, 'triangle', 0.14); tone(1320, 0.16, 'triangle', 0.12, 0, 0.1); },
  hook: () => tone(520, 0.15, 'square', 0.06, 300),
  reel: () => tone(1400 + Math.random() * 500, 0.03, 'square', 0.02),
  snap: () => { tone(900, 0.25, 'sawtooth', 0.1, -700); noise(0.2, 0.1, 2000); },
  catch: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, 0, i * 0.09)),
  coin: () => { tone(1568, 0.1, 'square', 0.05); tone(2093, 0.18, 'square', 0.05, 0, 0.07); },
  buy: () => { sfx.coin(); tone(784, 0.2, 'triangle', 0.1, 0, 0.12); },
  deny: () => tone(180, 0.2, 'square', 0.07, -60),
  day: () => [392, 523, 659].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, 0, i * 0.14)),
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, 0, i * 0.16)),
};

// ---------------- state ----------------
const S = {
  screen: 'title', t: 0, paused: false,
  day: 1, dayT: 0.12, weather: WEATHERS[0],
  coins: 0, earned: 0, caughtTotal: 0, best: null,
  today: [],           // {sp, kg, value}
  upgrades: { rod: 0, line: 0, lure: 0, lantern: 0, bait: 0 },
  boatX: 300, boatVX: 0,
  phase: 'idle',       // idle charging flying waiting bite reeling banner
  power: 0, powerDir: 1,
  bobber: null,        // {x,y,vx,vy,hookY}
  waitT: 0, biteT: 0, nibbleT: 0,
  fish: null,          // hooked fish {sp,kg,value,x,y,progress,tension,surge,surgeT,calmT}
  banner: null,        // {title, sub, color, t}
  particles: [], ripples: [], floaters: [],
  ambient: [], bubbles: [], clouds: [], stars: [],
  message: 'Hold SPACE to charge your cast',
  menuIndex: 0, shopIndex: 0,
};
for (let i = 0; i < 16; i++) S.ambient.push(spawnAmbient(true));
for (let i = 0; i < 40; i++) S.bubbles.push({ x: rr(20, PANEL_X - 20), y: rr(SURFACE + 30, H - 20), r: rr(1, 3.4), v: rr(8, 26) });
for (let i = 0; i < 7; i++) S.clouds.push({ x: rr(0, PANEL_X), y: rr(28, 150), s: rr(0.6, 1.5), v: rr(2, 7) });
for (let i = 0; i < 90; i++) S.stars.push({ x: rr(0, PANEL_X), y: rr(8, 240), r: rr(0.6, 1.8), p: rr(0, 6.28) });

function spawnAmbient(anywhere = false) {
  const sp = pick(SPECIES);
  const dir = rng() < 0.5 ? 1 : -1;
  return {
    sp, dir, x: anywhere ? rr(30, PANEL_X - 30) : (dir > 0 ? -60 : PANEL_X + 40),
    y: SURFACE + 50 + sp.zone * 105 + rr(-34, 54), v: rr(14, 38) * dir,
    size: rr(0.55, 1.05), ph: rr(0, 6.28),
  };
}
const todayValue = () => S.today.reduce((a, c) => a + c.value, 0);
const rodTip = () => {
  const bend = S.phase === 'reeling' && S.fish ? S.fish.tension / 100 * 26 : S.phase === 'charging' ? S.power * 0.12 : 0;
  return { x: S.boatX + 132 - bend * 0.4, y: 176 + bend };
};
function banner(title, sub, color = '#ffe9a3', dur = 1.7) {
  S.banner = { title, sub, color, t: 0, dur };
}
function splash(x, y, n = 22, color = '#dff6ff') {
  for (let i = 0; i < n; i++) S.particles.push({
    x, y, vx: rr(-90, 90), vy: rr(-190, -40), r: rr(1.4, 3.6), color, t: 0, life: rr(0.35, 0.8), grav: 520,
  });
  S.ripples.push({ x, y: SURFACE + 3, r: 6, t: 0 });
}
function floater(x, y, text, color = '#ffe9a3', big = false) {
  S.floaters.push({ x, y, text, color, big, t: 0, life: 1.5 });
}

function newGame() {
  Object.assign(S, {
    screen: 'play', day: 1, dayT: 0.1, coins: 0, earned: 0, caughtTotal: 0, best: null,
    today: [], upgrades: { rod: 0, line: 0, lure: 0, lantern: 0, bait: 0 },
    boatX: 300, phase: 'idle', bobber: null, fish: null, banner: null,
    weather: pick(WEATHERS), message: 'Hold SPACE to charge your cast',
  });
  banner('Day 1 — Calm waters', `Earn ${GOAL.toLocaleString()} coins in ${DAYS} days to relight the lantern`, '#bfe9ff', 2.4);
}
function startDay() {
  S.today = []; S.dayT = 0.08; S.phase = 'idle'; S.bobber = null; S.fish = null;
  S.weather = pick(WEATHERS); S.screen = 'play';
  S.message = 'Hold SPACE to charge your cast';
  banner(`Day ${S.day} — ${S.weather.name}`, `${Math.max(0, GOAL - S.earned).toLocaleString()} coins to go · ${DAYS - S.day + 1} day(s) left`, '#bfe9ff', 2.4);
  sfx.day();
}
function endDay() {
  S.phase = 'idle'; S.bobber = null; S.fish = null;
  if (S.earned >= GOAL) { S.screen = 'win'; sfx.win(); return; }
  if (S.day >= DAYS) { S.screen = 'lose'; return; }
  S.screen = 'dayend';
}

function castZone(x) {
  const d = Math.abs(x - S.boatX);
  return d < 230 ? 0 : d < 430 ? 1 : 2;
}
function chooseSpecies(zone) {
  const dusk = S.dayT > 0.72 ? 1 : 0;
  const pool = SPECIES.map((sp) => {
    let w = sp.w;
    if (sp.zone === zone) w *= 3.2; else if (Math.abs(sp.zone - zone) === 1) w *= 0.55; else w *= 0.08;
    if (sp.lo >= 60) w *= S.weather.rare * (1 + S.upgrades.lure * 0.45) * (dusk ? 1 + S.upgrades.lantern * 0.9 + 0.5 : 1);
    return { sp, w };
  });
  let total = pool.reduce((a, p) => a + p.w, 0), roll = rng() * total;
  for (const p of pool) { roll -= p.w; if (roll <= 0) return p.sp; }
  return pool[0].sp;
}

function releaseCast() {
  const tip = rodTip();
  const power = S.power / 100;
  const speed = 330 + power * (430 + S.upgrades.rod * 55);
  const ang = -0.72 + power * 0.18;
  S.bobber = { x: tip.x, y: tip.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, hookY: SURFACE + 8 };
  S.phase = 'flying'; S.power = 0;
  S.message = 'Cast away…';
  sfx.cast();
}
function landBobber() {
  const b = S.bobber;
  b.y = SURFACE + 2; b.vx = 0; b.vy = 0;
  S.phase = 'waiting';
  const baited = S.upgrades.bait > 0;
  if (baited) S.upgrades.bait--;
  S.waitT = (baited ? rr(0.7, 1.6) : rr(2.2, 5.2)) * S.weather.bite / (1 + S.upgrades.lure * 0.22);
  S.nibbleT = rr(0.8, 1.6);
  S.message = baited ? 'Shrimp bait out — something is coming…' : 'Watch the bobber…';
  splash(b.x, SURFACE, 26); sfx.splash();
}
function startBite() {
  const zone = castZone(S.bobber.x);
  const sp = chooseSpecies(zone);
  const kg = rr(sp.kg[0], sp.kg[1]);
  const sizeF = (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]);
  S.fish = {
    sp, kg, value: Math.round(lerp(sp.lo, sp.hi, sizeF)),
    x: S.bobber.x, y: S.bobber.hookY + 26, progress: 8, tension: 18,
    surge: false, surgeT: 0, calmT: rr(1.1, 2.0), ph: rr(0, 6.28), quality: '',
  };
  S.phase = 'bite'; S.biteT = 0.95;
  S.message = 'BITE! Press SPACE / click to hook!';
  splash(S.bobber.x, SURFACE, 16); sfx.bite();
}
function hookFish() {
  const q = S.biteT > 0.62 ? 'PERFECT HOOK!' : S.biteT > 0.3 ? 'Hooked!' : 'Just in time!';
  S.fish.quality = q;
  S.fish.progress = S.biteT > 0.62 ? 26 : S.biteT > 0.3 ? 16 : 8;
  S.phase = 'reeling';
  S.message = 'HOLD to reel — ease off when it surges!';
  banner(q, `${S.fish.sp.name} on the line!`, q.startsWith('PERFECT') ? '#8ff5c8' : '#ffe9a3', 1.1);
  splash(S.fish.x, SURFACE, 30); sfx.hook();
}
function loseFish(why) {
  banner(why, S.fish ? `The ${S.fish.sp.name} got away…` : '', '#ff9d8a', 1.6);
  if (S.fish) splash(S.fish.x, SURFACE, 24, '#ffd9cf');
  S.fish = null; S.bobber = null; S.phase = 'idle';
  S.message = 'Hold SPACE to charge your cast';
  sfx.snap();
}
function landFish() {
  const f = S.fish;
  const entry = { sp: f.sp, kg: f.kg, value: f.value };
  S.today.push(entry); S.caughtTotal++;
  S.coins += f.value; S.earned += f.value;
  if (!S.best || f.value > S.best.value) S.best = entry;
  banner(`Caught: ${f.sp.name}!`, `${f.kg.toFixed(1)} kg · +${f.value} coins · ${S.today.length} today`, f.sp.glow ? '#ffe9a3' : '#bfe9ff', 1.9);
  floater(S.boatX + 60, 210, `+${f.value} 🪙`, '#ffd166', true);
  splash(S.boatX + 78, SURFACE, 42);
  for (let i = 0; i < 26; i++) S.particles.push({
    x: S.boatX + 70, y: 250, vx: rr(-130, 130), vy: rr(-220, -60), r: rr(1.6, 3.4),
    color: pick(['#ffd166', '#8ff5c8', '#bfe9ff', '#ffb3d9']), t: 0, life: rr(0.6, 1.2), grav: 420,
  });
  S.fish = null; S.bobber = null; S.phase = 'idle';
  S.message = 'Hold SPACE to charge your cast';
  sfx.catch(); setTimeout(() => sfx.coin(), 260);
  if (S.earned >= GOAL) { S.screen = 'win'; sfx.win(); }
}

// ---------------- update ----------------
const keys = new Set();
let holding = false;   // space or mouse held (cast / reel)
let reelClickT = 0;

function update(dt) {
  S.t += dt;
  for (const c of S.clouds) { c.x += c.v * dt * (0.5 + S.weather.wind); if (c.x > PANEL_X + 130) c.x = -130; }
  for (const b of S.bubbles) { b.y -= b.v * dt; b.x += Math.sin(S.t * 2 + b.y * 0.05) * 6 * dt; if (b.y < SURFACE + 12) { b.y = H - 16; b.x = rr(20, PANEL_X - 20); } }
  for (let i = 0; i < S.ambient.length; i++) {
    const a = S.ambient[i];
    a.x += a.v * dt; a.ph += dt * 6;
    if (a.x < -80 || a.x > PANEL_X + 60) S.ambient[i] = spawnAmbient();
  }
  S.particles = S.particles.filter((p) => (p.t += dt) < p.life);
  for (const p of S.particles) { p.vy += (p.grav || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  S.ripples = S.ripples.filter((r) => (r.t += dt) < 1.4);
  for (const r of S.ripples) r.r += 46 * dt;
  S.floaters = S.floaters.filter((f) => (f.t += dt) < f.life);
  for (const f of S.floaters) f.y -= 34 * dt;
  if (S.banner && (S.banner.t += dt) > S.banner.dur) S.banner = null;

  if (S.screen !== 'play' || S.paused) return;

  // day clock
  S.dayT += dt / DAY_SECONDS;
  if (S.dayT >= 1) { endDay(); return; }

  // boat movement (not while reeling hard)
  const move = (keys.has('a') || keys.has('arrowleft') ? -1 : 0) + (keys.has('d') || keys.has('arrowright') ? 1 : 0);
  if (move && S.phase !== 'reeling') {
    S.boatX = clamp(S.boatX + move * 175 * dt, 120, 800);
    if (S.phase === 'waiting' || S.phase === 'bite') { /* line drags gently */ }
  }

  if (S.phase === 'charging') {
    S.power += S.powerDir * dt * 115;
    if (S.power >= 100) { S.power = 100; S.powerDir = -1; }
    if (S.power <= 0) { S.power = 0; S.powerDir = 1; }
  } else if (S.phase === 'flying' && S.bobber) {
    const b = S.bobber;
    b.vy += 640 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x > PANEL_X - 26) { b.x = PANEL_X - 26; b.vx = 0; }
    if (b.y >= SURFACE + 2 && b.vy > 0) landBobber();
  } else if (S.phase === 'waiting' && S.bobber) {
    const b = S.bobber;
    b.hookY = Math.min(b.hookY + 26 * dt, SURFACE + 96 + castZone(b.x) * 62);
    b.x += Math.sin(S.t * 1.3) * 3 * dt + S.weather.wind * 2.2 * dt;
    S.nibbleT -= dt;
    if (S.nibbleT <= 0) { // teasing nibble: dip + ripple
      S.ripples.push({ x: b.x, y: SURFACE + 3, r: 4, t: 0 });
      tone(700, 0.06, 'sine', 0.03, -200);
      S.nibbleT = rr(0.7, 1.8);
    }
    S.waitT -= dt;
    if (S.waitT <= 0) startBite();
  } else if (S.phase === 'bite' && S.fish) {
    S.biteT -= dt;
    S.fish.x = S.bobber.x + Math.sin(S.t * 22) * 5;
    S.fish.y = S.bobber.hookY + 24 + Math.sin(S.t * 18) * 4;
    if (S.biteT <= 0) loseFish('It spat the hook!');
  } else if (S.phase === 'reeling' && S.fish) {
    const f = S.fish;
    f.ph += dt * 9;
    // surge cycle: calm -> telegraph shake -> surge
    if (f.surge) {
      f.surgeT -= dt;
      if (f.surgeT <= 0) { f.surge = false; f.calmT = rr(1.0, 2.1) / (0.7 + f.sp.fight * 0.3); }
    } else {
      f.calmT -= dt;
      if (f.calmT <= 0) { f.surge = true; f.surgeT = rr(0.7, 1.25); tone(240, 0.2, 'sawtooth', 0.05, 160); }
    }
    const lineEase = 1 - S.upgrades.line * 0.16;
    if (holding) {
      f.progress += dt * (15 + S.upgrades.rod * 3.4) * (f.surge ? 0.35 : 1);
      f.tension += dt * (f.surge ? 44 * f.sp.fight : 12) * lineEase;
      reelClickT -= dt; if (reelClickT <= 0) { sfx.reel(); reelClickT = 0.09; }
    } else {
      f.tension -= dt * 34;
      f.progress -= dt * (f.surge ? 7.5 * f.sp.fight : 2.2);
    }
    f.tension = clamp(f.tension, 0, 105);
    f.progress = clamp(f.progress, 0, 100);
    // fish is pulled toward the boat as progress rises; thrashes sideways
    const targetX = lerp(S.bobber ? S.bobber.x : f.x, S.boatX + 86, f.progress / 100);
    f.x += (targetX - f.x) * Math.min(1, dt * 3.2) + Math.sin(f.ph) * (f.surge ? 46 : 16) * dt;
    const targetY = lerp(SURFACE + 150 + f.sp.zone * 60, SURFACE + 26, f.progress / 100);
    f.y += (targetY - f.y) * Math.min(1, dt * 2.4) + Math.cos(f.ph * 1.3) * 22 * dt;
    if (f.y < SURFACE + 22) f.y = SURFACE + 22;
    if (rng() < dt * 6) S.ripples.push({ x: f.x, y: SURFACE + 3, r: 5, t: 0 });
    if (f.tension >= 100) { loseFish('The line snapped!'); return; }
    if (f.progress >= 100) { landFish(); return; }
    if (f.progress <= 0 && f.tension < 4) { loseFish('It shook free!'); return; }
  }
}

// ---------------- input ----------------
const buttons = []; // {x,y,w,h,label,action} rebuilt each frame by render
function pressAction() {
  audio();
  if (S.screen === 'title') { newGame(); return; }
  if (S.screen === 'help') { S.screen = S.helpFrom || 'title'; return; }
  if (S.screen === 'dayend') { S.day++; startDay(); return; }
  if (S.screen === 'win' || S.screen === 'lose') { S.screen = 'title'; return; }
  if (S.screen !== 'play' || S.paused) return;
  if (S.phase === 'idle') { S.phase = 'charging'; S.power = 0; S.powerDir = 1; S.message = 'Release to cast — farther = deeper fish'; }
  else if (S.phase === 'bite') hookFish();
}
function releaseAction() {
  if (S.screen !== 'play' || S.paused) return;
  if (S.phase === 'charging') releaseCast();
}
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  audio();
  if (k === 'm') { muted = !muted; return; }
  if (k === 'h') {
    if (S.screen === 'help') S.screen = S.helpFrom || 'title';
    else if (S.screen === 'play' || S.screen === 'title') { S.helpFrom = S.screen; S.screen = 'help'; }
    return;
  }
  if (k === 'p' && S.screen === 'play') { S.paused = !S.paused; return; }
  if (k === 's') {
    if (S.screen === 'play') { S.screen = 'shop'; holding = false; }
    else if (S.screen === 'shop') S.screen = 'play';
    return;
  }
  if (S.screen === 'shop') {
    if (k === 'escape') S.screen = 'play';
    const idx = parseInt(k, 10) - 1;
    if (idx >= 0 && idx < UPGRADES.length) buyUpgrade(idx);
    if (k === 'arrowdown' || k === 'arrowup') S.shopIndex = (S.shopIndex + (k === 'arrowdown' ? 1 : UPGRADES.length - 1)) % UPGRADES.length;
    if (k === 'enter') buyUpgrade(S.shopIndex);
    return;
  }
  if (k === ' ') { holding = true; pressAction(); }
  if (k === 'enter') pressAction();
  if (k === 'escape' && S.screen === 'play' && (S.phase === 'waiting' || S.phase === 'flying')) {
    S.bobber = null; S.phase = 'idle'; S.message = 'Reeled in. Hold SPACE to cast again';
  }
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === ' ') { holding = false; releaseAction(); }
});
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  for (const b of buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { audio(); b.action(); return; }
  }
  holding = true; pressAction();
});
addEventListener('pointerup', () => { if (holding) { holding = false; releaseAction(); } });

function buyUpgrade(i) {
  const u = UPGRADES[i];
  const lvl = S.upgrades[u.id];
  if (lvl >= u.max) { sfx.deny(); return; }
  const cost = u.costs[Math.min(lvl, u.costs.length - 1)];
  if (S.coins < cost) { sfx.deny(); banner('Not enough coins', `${u.name} costs ${cost} 🪙 — catch more fish!`, '#ff9d8a', 1.4); return; }
  S.coins -= cost;
  S.upgrades[u.id] += u.id === 'bait' ? 3 : 1;
  banner(`${u.icon} ${u.name}`, u.id === 'bait' ? `Bait stock: ${S.upgrades.bait}` : `Now level ${S.upgrades[u.id]}`, '#8ff5c8', 1.3);
  sfx.buy();
}

// ---------------- render helpers ----------------
function mixColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}
// sky keyframes across the day: [dayT, top, horizon, waterTop, waterDeep]
const SKY = [
  [0.00, '#2b3a67', '#f2a56b', '#2e6f8e', '#123a52'],
  [0.18, '#5db9e8', '#cdeffb', '#35a3c4', '#155e7d'],
  [0.55, '#4aa8e0', '#d8f4ff', '#2f9ec2', '#125672'],
  [0.78, '#5a6fc0', '#ffb37a', '#2c7d9e', '#14425e'],
  [1.00, '#1d2447', '#e2706b', '#1d5570', '#0c2c40'],
];
function skyAt(t) {
  for (let i = 0; i < SKY.length - 1; i++) {
    const [t0, ...a] = SKY[i], [t1, ...b] = SKY[i + 1];
    if (t <= t1) { const f = (t - t0) / (t1 - t0); return a.map((c, j) => mixColor(c, b[j], f)); }
  }
  return SKY[SKY.length - 1].slice(1);
}
function rrPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(x, y, w, h, fill = 'rgba(8,32,48,0.82)', stroke = 'rgba(150,220,255,0.35)') {
  rrPath(x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(str, x, y, size = 16, color = '#eaf7ff', align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function textShadow(str, x, y, size, color, align = 'left', weight = 800) {
  ctx.save(); ctx.shadowColor = 'rgba(0,20,40,0.65)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
  text(str, x, y, size, color, align, weight); ctx.restore();
}

function drawFishShape(sp, x, y, size, dir, ph, alpha = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir * size, size); ctx.globalAlpha = alpha;
  if (sp.glow) { ctx.shadowColor = sp.glow; ctx.shadowBlur = 26; }
  const wag = Math.sin(ph) * 0.35;
  if (sp.ray) {
    ctx.fillStyle = sp.body;
    ctx.beginPath();
    ctx.moveTo(34, 0); ctx.quadraticCurveTo(6, -26 - Math.sin(ph) * 7, -30, -8);
    ctx.quadraticCurveTo(-14, 2, -30, 12); ctx.quadraticCurveTo(4, 22 + Math.sin(ph) * 7, 34, 0);
    ctx.fill();
    ctx.strokeStyle = sp.fin; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-28, 4); ctx.quadraticCurveTo(-52, 10 + wag * 18, -72, 4 + wag * 26); ctx.stroke();
  } else if (sp.eel) {
    ctx.strokeStyle = sp.body; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(30, 0);
    for (let i = 1; i <= 4; i++) ctx.lineTo(30 - i * 17, Math.sin(ph - i * 1.1) * 9);
    ctx.stroke();
    ctx.strokeStyle = sp.stripe; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(28, -3);
    for (let i = 1; i <= 4; i++) ctx.lineTo(28 - i * 17, Math.sin(ph - i * 1.1) * 9 - 3);
    ctx.stroke();
  } else {
    const rx = sp.round ? 24 : 34, ry = sp.round ? 23 : 15;
    // tail
    ctx.fillStyle = sp.fin;
    ctx.beginPath();
    ctx.moveTo(-rx + 4, 0);
    ctx.lineTo(-rx - 18, -15 + wag * 16); ctx.lineTo(-rx - 13, 0); ctx.lineTo(-rx - 18, 15 + wag * 16);
    ctx.closePath(); ctx.fill();
    // body
    const g = ctx.createLinearGradient(0, -ry, 0, ry);
    g.addColorStop(0, sp.body); g.addColorStop(1, sp.fin);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.29); ctx.fill();
    // stripes
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 6.29); ctx.clip();
    ctx.fillStyle = sp.stripe; ctx.globalAlpha = alpha * 0.75;
    for (const sx of [-14, -2, 10]) { ctx.beginPath(); ctx.ellipse(sx, 0, 4.5, ry, 0.25, 0, 6.29); ctx.fill(); }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(6, ry * 0.45, rx * 0.7, ry * 0.42, 0, 0, 6.29); ctx.fill();
    ctx.restore();
    // dorsal + pectoral fins
    ctx.fillStyle = sp.fin;
    ctx.beginPath(); ctx.moveTo(-8, -ry + 2); ctx.quadraticCurveTo(2, -ry - 11, 14, -ry + 3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, 4); ctx.quadraticCurveTo(14, 14 + wag * 8, 2, 13); ctx.closePath(); ctx.fill();
    if (sp.round) { // puffer spikes
      ctx.strokeStyle = sp.stripe; ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 6.28;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * rx * 0.9, Math.sin(a) * ry * 0.9);
        ctx.lineTo(Math.cos(a) * (rx + 6), Math.sin(a) * (ry + 6)); ctx.stroke();
      }
    }
  }
  if (sp.name === 'Lantern Angler' || sp.name === 'Lanternfin') {
    // glowing lure stalk
    ctx.strokeStyle = sp.fin; ctx.lineWidth = 3; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.moveTo(16, -12); ctx.quadraticCurveTo(30, -30, 42, -24); ctx.stroke();
    ctx.fillStyle = sp.glow; ctx.shadowColor = sp.glow; ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.arc(44, -23, 6.5, 0, 6.29); ctx.fill();
  }
  if (sp.name === 'Whisker Catfish') {
    ctx.strokeStyle = sp.stripe; ctx.lineWidth = 2; ctx.shadowBlur = 0;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(30, s * 4); ctx.quadraticCurveTo(44, s * 9, 52, s * 5 + wag * 6); ctx.stroke();
    }
  }
  // eye + mouth
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#10222e';
  ctx.beginPath(); ctx.arc(sp.ray ? 24 : 20, -4, 3.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc((sp.ray ? 24 : 20) + 1.2, -5.2, 1.3, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(16,34,46,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sp.ray ? 30 : 28, 3, 4, 0.4, 2.2); ctx.stroke();
  ctx.restore();
}

function drawScene() {
  const [top, horizon, waterTop, waterDeep] = skyAt(S.dayT);
  // sky
  let g = ctx.createLinearGradient(0, 0, 0, SURFACE);
  g.addColorStop(0, top); g.addColorStop(1, horizon);
  ctx.fillStyle = g; ctx.fillRect(0, 0, PANEL_X, SURFACE);
  // stars at dawn/dusk
  const starA = clamp(Math.abs(S.dayT - 0.5) * 2.4 - 0.55, 0, 0.9);
  if (starA > 0.02) for (const s of S.stars) {
    ctx.globalAlpha = starA * (0.5 + 0.5 * Math.sin(S.t * 2 + s.p));
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // sun arc
  const sunA = Math.PI * (1 - S.dayT);
  const sunX = PANEL_X / 2 + Math.cos(sunA) * 400, sunY = SURFACE - 18 - Math.sin(sunA) * 225;
  const sunR = 30;
  const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 95);
  sg.addColorStop(0, 'rgba(255,236,170,0.95)'); sg.addColorStop(0.35, 'rgba(255,205,110,0.45)'); sg.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 95, 0, 6.29); ctx.fill();
  ctx.fillStyle = S.dayT > 0.8 || S.dayT < 0.12 ? '#ffb37a' : '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, 6.29); ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (const c of S.clouds) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s * 0.62);
    for (const [cx, cy, r] of [[0, 0, 34], [30, 6, 26], [-32, 8, 24], [8, -12, 26]]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
  // distant islands
  ctx.fillStyle = 'rgba(38,84,104,0.55)';
  ctx.beginPath(); ctx.moveTo(0, SURFACE); ctx.quadraticCurveTo(120, SURFACE - 66, 260, SURFACE); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(560, SURFACE); ctx.quadraticCurveTo(690, SURFACE - 48, 830, SURFACE); ctx.closePath(); ctx.fill();
  // lighthouse on its rock (right of scene)
  drawLighthouse(908, SURFACE);
  // palm shore left
  drawPalm(46, SURFACE + 2, 1); drawPalm(96, SURFACE + 4, 0.72);

  // water body
  g = ctx.createLinearGradient(0, SURFACE, 0, H);
  g.addColorStop(0, waterTop); g.addColorStop(1, waterDeep);
  ctx.fillStyle = g; ctx.fillRect(0, SURFACE, PANEL_X, H - SURFACE);
  // sun glitter path
  ctx.save(); ctx.globalAlpha = 0.26; ctx.fillStyle = '#ffe9a3';
  ctx.beginPath();
  ctx.moveTo(sunX - 26, SURFACE); ctx.lineTo(sunX + 26, SURFACE);
  ctx.lineTo(sunX + 90, H); ctx.lineTo(sunX - 90, H); ctx.closePath(); ctx.fill(); ctx.restore();
  // god rays
  ctx.save(); ctx.globalAlpha = 0.07 + 0.05 * Math.sin(S.t * 0.7); ctx.fillStyle = '#dff6ff';
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 190 + Math.sin(S.t * 0.4 + i) * 16;
    ctx.beginPath(); ctx.moveTo(x, SURFACE); ctx.lineTo(x + 44, SURFACE);
    ctx.lineTo(x + 130, H); ctx.lineTo(x + 30, H); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // sandy floor + rocks + coral + kelp
  ctx.fillStyle = 'rgba(232,205,150,0.85)';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= PANEL_X; x += 60) ctx.lineTo(x, H - 26 - Math.sin(x * 0.011 + 2) * 13);
  ctx.lineTo(PANEL_X, H); ctx.closePath(); ctx.fill();
  drawDecor();
  // ambient fish (behind line)
  for (const a of S.ambient) {
    const depthFade = clamp(1 - (a.y - SURFACE) / 620, 0.45, 0.95);
    drawFishShape(a.sp, a.x, a.y + Math.sin(a.ph * 0.7) * 5, a.size, a.dir, a.ph, depthFade);
  }
  // bubbles
  ctx.strokeStyle = 'rgba(220,245,255,0.55)'; ctx.lineWidth = 1;
  for (const b of S.bubbles) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.stroke(); }
  // surface waves
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= PANEL_X; x += 8) {
    const y = SURFACE + Math.sin(x * 0.045 + S.t * 2.6) * 2.6 + Math.sin(x * 0.013 - S.t * 1.4) * 2;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  for (const off of [14, 30]) {
    ctx.beginPath();
    for (let x = 0; x <= PANEL_X; x += 10) {
      const y = SURFACE + off + Math.sin(x * 0.03 + S.t * 1.8 + off) * 2.2;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // ripples
  for (const r of S.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${0.65 * (1 - r.t / 1.4)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.28, 0, 0, 6.29); ctx.stroke();
  }
  if (S.weather.rain && S.screen !== 'title') drawRain();
}

function drawLighthouse(x, baseY) {
  ctx.save(); ctx.translate(x, baseY);
  ctx.fillStyle = '#4a5a68';
  ctx.beginPath(); ctx.moveTo(-46, 4); ctx.lineTo(-24, -26); ctx.lineTo(26, -26); ctx.lineTo(48, 4); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e4574d' : '#f7f3ea';
    const w0 = 30 - i * 2.4, w1 = 30 - (i + 1) * 2.4, y0 = -26 - i * 27;
    ctx.beginPath(); ctx.moveTo(-w0 / 2, y0); ctx.lineTo(w0 / 2, y0); ctx.lineTo(w1 / 2, y0 - 27); ctx.lineTo(-w1 / 2, y0 - 27); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#2e3d4a'; ctx.fillRect(-13, -178, 26, 18);
  const lit = S.earned >= GOAL || S.screen === 'win';
  const glow = lit ? 1 : 0.25 + 0.2 * Math.sin(S.t * 2.4);
  ctx.fillStyle = `rgba(255,224,138,${0.55 + glow * 0.45})`;
  ctx.shadowColor = '#ffe08a'; ctx.shadowBlur = lit ? 70 : 14;
  ctx.beginPath(); ctx.arc(0, -169, 8, 0, 6.29); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#2e3d4a';
  ctx.beginPath(); ctx.moveTo(-17, -178); ctx.lineTo(0, -198); ctx.lineTo(17, -178); ctx.closePath(); ctx.fill();
  if (lit) { // rotating beam
    ctx.save(); ctx.globalAlpha = 0.26; ctx.fillStyle = '#ffe9a3';
    const a = Math.sin(S.t * 0.55) * 0.5;
    ctx.translate(0, -169); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-560, -52); ctx.lineTo(-560, 52); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function drawPalm(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(10, -52, 26, -92); ctx.stroke();
  ctx.strokeStyle = '#2e9e6b'; ctx.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    const a = -0.4 - i * 0.5 + Math.sin(S.t * 1.6 + i) * 0.05;
    ctx.beginPath(); ctx.moveTo(26, -92);
    ctx.quadraticCurveTo(26 + Math.cos(a) * 44, -92 + Math.sin(a) * 34 - 16, 26 + Math.cos(a) * 72, -92 + Math.sin(a) * 52 + 18);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a6a3b';
  ctx.beginPath(); ctx.arc(20, -86, 6, 0, 6.29); ctx.arc(32, -84, 6, 0, 6.29); ctx.fill();
  ctx.restore();
}
const DECOR = [];
{ // fixed decor layout (own rng stream so gameplay seed stays clean)
  let ds = 987654321;
  const dr = () => { ds = (Math.imul(ds, 1103515245) + 12345) & 0x7fffffff; return ds / 0x7fffffff; };
  for (let i = 0; i < 26; i++) DECOR.push({ kind: 'kelp', x: 24 + dr() * (PANEL_X - 48), h: 60 + dr() * 130, ph: dr() * 6.28 });
  for (let i = 0; i < 15; i++) DECOR.push({ kind: 'coral', x: 30 + dr() * (PANEL_X - 60), s: 0.6 + dr() * 0.9, c: ['#ff8a9e', '#ffb37a', '#c99aff', '#ff7a66'][i % 4] });
  for (let i = 0; i < 12; i++) DECOR.push({ kind: 'rock', x: 26 + dr() * (PANEL_X - 52), s: 0.6 + dr() * 1.2 });
}
function drawDecor() {
  for (const d of DECOR) {
    const floorY = H - 22 - Math.sin(d.x * 0.011 + 2) * 13;
    if (d.kind === 'kelp') {
      ctx.strokeStyle = 'rgba(38,150,105,0.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(d.x, floorY + 8);
      for (let i = 1; i <= 4; i++) {
        ctx.lineTo(d.x + Math.sin(S.t * 1.3 + d.ph + i * 0.9) * 7 * i * 0.55, floorY + 8 - (d.h / 4) * i);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(72,196,140,0.85)';
      for (let i = 1; i <= 3; i++) {
        const y = floorY + 8 - (d.h / 4) * i, x = d.x + Math.sin(S.t * 1.3 + d.ph + i * 0.9) * 7 * i * 0.55;
        ctx.beginPath(); ctx.ellipse(x + 8, y, 9, 4, -0.6, 0, 6.29); ctx.fill();
      }
    } else if (d.kind === 'coral') {
      ctx.strokeStyle = d.c; ctx.lineWidth = 5 * d.s; ctx.lineCap = 'round';
      for (const [dx, dy] of [[0, -30], [-14, -20], [14, -22], [-7, -34], [8, -36]]) {
        ctx.beginPath(); ctx.moveTo(d.x, floorY + 6);
        ctx.quadraticCurveTo(d.x + dx * 0.5 * d.s, floorY - 8 * d.s, d.x + dx * d.s, floorY + dy * d.s);
        ctx.stroke();
        ctx.fillStyle = d.c;
        ctx.beginPath(); ctx.arc(d.x + dx * d.s, floorY + dy * d.s, 4 * d.s, 0, 6.29); ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(90,110,125,0.9)';
      ctx.beginPath(); ctx.ellipse(d.x, floorY + 4, 26 * d.s, 13 * d.s, 0, Math.PI, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(130,155,170,0.9)';
      ctx.beginPath(); ctx.ellipse(d.x - 6 * d.s, floorY - 2, 14 * d.s, 8 * d.s, 0, Math.PI, 6.29); ctx.fill();
    }
  }
}
function drawRain() {
  ctx.strokeStyle = 'rgba(200,230,255,0.4)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = (i * 173 + S.t * 260) % PANEL_X, y = (i * 97 + S.t * 520) % SURFACE;
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15);
  }
  ctx.stroke();
}

function drawBoatAndLine() {
  const bob = Math.sin(S.t * 1.9) * 3.2;
  const bx = S.boatX, by = SURFACE + bob;
  const tip = rodTip(); tip.y += bob * 0.6;

  // ---- line + bobber + hooked fish (under the boat hull visually first) ----
  let lineEnd = null;
  if (S.phase === 'flying' && S.bobber) lineEnd = { x: S.bobber.x, y: S.bobber.y };
  if ((S.phase === 'waiting' || S.phase === 'bite') && S.bobber) lineEnd = { x: S.bobber.x, y: S.bobber.y };
  if (S.phase === 'reeling' && S.fish) lineEnd = { x: S.fish.x - 26, y: S.fish.y - 4 };
  if (lineEnd) {
    ctx.strokeStyle = 'rgba(245,252,255,0.92)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    const sag = S.phase === 'reeling' ? 4 : 34;
    ctx.quadraticCurveTo((tip.x + lineEnd.x) / 2, Math.max(tip.y, lineEnd.y) + sag, lineEnd.x, lineEnd.y);
    ctx.stroke();
  }
  if (S.bobber && S.phase !== 'reeling') {
    const b = S.bobber;
    if (S.phase === 'waiting' || S.phase === 'bite') {
      // leader line down to the hook + lure
      ctx.strokeStyle = 'rgba(245,252,255,0.75)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(b.x, b.y + 4);
      ctx.quadraticCurveTo(b.x + Math.sin(S.t * 2) * 5, (b.y + b.hookY) / 2, b.x, b.hookY);
      ctx.stroke();
      ctx.fillStyle = S.upgrades.lure > 0 ? '#ffe9a3' : '#d9e6ee';
      if (S.upgrades.lure > 0) { ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 14; }
      ctx.beginPath(); ctx.arc(b.x, b.hookY + 4, 4.4, 0, 6.29); ctx.fill(); ctx.shadowBlur = 0;
    }
    const dip = S.phase === 'bite' ? 7 + Math.sin(S.t * 26) * 3 : Math.sin(S.t * 3.2) * 2;
    ctx.save(); ctx.translate(b.x, b.y + dip);
    ctx.fillStyle = '#e4574d'; ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, 6.29); ctx.fill();
    ctx.fillStyle = '#f7f3ea'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#2e3d4a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, -15); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, -16, 3, 0, 6.29); ctx.fill();
    ctx.restore();
    if (S.phase === 'bite') {
      const pulse = 1 + Math.sin(S.t * 14) * 0.14;
      ctx.save(); ctx.translate(b.x, b.y - 52); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffd166'; ctx.shadowColor = '#ff9d3d'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(0, 0, 19, 0, 6.29); ctx.fill(); ctx.shadowBlur = 0;
      text('!', 0, 1, 28, '#7a3c00', 'center', 900);
      ctx.restore();
      // bite timing ring
      ctx.strokeStyle = '#8ff5c8'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(b.x, b.y - 52, 26, -Math.PI / 2, -Math.PI / 2 + 6.29 * (S.biteT / 0.95)); ctx.stroke();
    }
  }
  if (S.fish && (S.phase === 'reeling' || S.phase === 'bite')) {
    const f = S.fish;
    const dir = f.x > bx + 70 ? -1 : 1;
    const size = 0.85 + clamp(f.kg, 0, 6) * 0.09;
    drawFishShape(f.sp, f.x, f.y, size, dir, f.ph);
    if (S.phase === 'reeling' && f.surge) {
      textShadow('💢 SURGING!', f.x, f.y - 52, 19, '#ffb3a0', 'center', 900);
    }
  }

  // ---- boat ----
  ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(S.t * 1.9 + 0.6) * 0.018);
  // reflection
  ctx.globalAlpha = 0.18; ctx.fillStyle = '#0b2c40';
  ctx.beginPath(); ctx.ellipse(0, 26, 92, 12, 0, 0, 6.29); ctx.fill(); ctx.globalAlpha = 1;
  // hull
  const hg = ctx.createLinearGradient(0, -16, 0, 30);
  hg.addColorStop(0, '#a9713f'); hg.addColorStop(1, '#6e4525');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(-96, -14); ctx.lineTo(96, -14); ctx.lineTo(70, 24); ctx.quadraticCurveTo(0, 36, -70, 24);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,42,20,0.65)'; ctx.lineWidth = 2;
  for (const yy of [-2, 9, 19]) { ctx.beginPath(); ctx.moveTo(-88 + yy, yy); ctx.lineTo(88 - yy, yy); ctx.stroke(); }
  ctx.fillStyle = '#c98d54'; ctx.fillRect(-100, -20, 200, 9);
  ctx.fillStyle = '#8a5a30'; ctx.fillRect(-100, -20, 200, 3);
  // crate + caught fish peeking
  ctx.fillStyle = '#7a5a38'; ctx.fillRect(-86, -42, 40, 24);
  ctx.strokeStyle = '#5d4326'; ctx.lineWidth = 2; ctx.strokeRect(-86, -42, 40, 24);
  if (S.today.length) drawFishShape(S.today[S.today.length - 1].sp, -66, -46, 0.5, 1, S.t * 5);
  // lantern post
  ctx.strokeStyle = '#5d4326'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-96, -18); ctx.lineTo(-96, -78); ctx.lineTo(-80, -78); ctx.stroke();
  const lampGlow = 0.35 + S.upgrades.lantern * 0.3 + (S.dayT > 0.7 ? 0.35 : 0);
  ctx.fillStyle = `rgba(255,214,120,${lampGlow})`;
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 8 + S.upgrades.lantern * 14;
  rrPath(-88, -78, 15, 19, 4); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#3c2c18'; ctx.lineWidth = 2; rrPath(-88, -78, 15, 19, 4); ctx.stroke();

  // ---- angler ----
  const ax = 26, ay = -18; // feet on deck
  const lean = S.phase === 'charging' ? -S.power * 0.0016 : S.phase === 'reeling' ? -0.1 : Math.sin(S.t * 1.9) * 0.02;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(lean);
  ctx.strokeStyle = '#33526e'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(-7, 0); ctx.moveTo(0, -26); ctx.lineTo(11, 0); ctx.stroke(); // legs
  ctx.fillStyle = '#e2704d'; // jacket
  rrPath(-13, -62, 27, 40, 9); ctx.fill();
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(-13, -34, 27, 6);
  ctx.fillStyle = '#f2c49b'; // head
  ctx.beginPath(); ctx.arc(2, -74, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2e3d4a'; ctx.beginPath(); ctx.arc(7, -76, 2, 0, 6.29); ctx.fill(); // eye
  ctx.strokeStyle = '#a86a44'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(8, -69, 4, 0.3, 2.0); ctx.stroke(); // smile
  ctx.fillStyle = '#f2d06b'; // straw hat
  ctx.beginPath(); ctx.ellipse(1, -84, 21, 6, -0.08, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1, -88, 12, 8, 0, Math.PI, 6.29); ctx.fill();
  ctx.fillStyle = '#e4574d'; ctx.fillRect(-11, -87, 24, 4);
  // arms to rod handle
  ctx.strokeStyle = '#e2704d'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(6, -54); ctx.lineTo(30, -44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -50); ctx.lineTo(22, -36); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(31, -44, 5, 0, 6.29); ctx.arc(23, -35, 5, 0, 6.29); ctx.fill();
  ctx.restore();

  // ---- rod (from hands to tip, bends under tension) ----
  const hand = { x: bx + ax + 30, y: by + ay - 44 };
  const bend = S.phase === 'reeling' && S.fish ? S.fish.tension / 100 : S.phase === 'charging' ? S.power / 220 : 0.06;
  const ctrl = { x: (hand.x + tip.x) / 2 + 12, y: (hand.y + tip.y) / 2 - 26 + bend * 44 };
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hand.x - 12, hand.y + 8); ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y); ctx.stroke();
  ctx.strokeStyle = '#c98d54'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(hand.x - 12, hand.y + 8); ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y); ctx.stroke();
  // reel
  ctx.fillStyle = '#2e3d4a'; ctx.beginPath(); ctx.arc(hand.x + 2, hand.y + 9, 7, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(hand.x + 2, hand.y + 9, 3, 0, 6.29); ctx.fill();
  ctx.restore();

  // particles + floaters
  for (const p of S.particles) {
    ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of S.floaters) {
    ctx.globalAlpha = 1 - f.t / f.life;
    textShadow(f.text, f.x, f.y, f.big ? 30 : 19, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
}

function bar(x, y, w, h, frac, fill, bg = 'rgba(6,28,42,0.75)') {
  rrPath(x, y, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
  if (frac > 0.01) { rrPath(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, (h - 4) / 2); ctx.fillStyle = fill; ctx.fill(); }
  ctx.strokeStyle = 'rgba(180,230,255,0.4)'; ctx.lineWidth = 1.2; rrPath(x, y, w, h, h / 2); ctx.stroke();
}

function drawHUD() {
  // top-left status card
  panel(14, 12, 352, 86);
  const hour = 6 + S.dayT * 13;
  const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
  text(`☀️ Day ${S.day} of ${DAYS}`, 30, 34, 21, '#ffe9a3', 'left', 800);
  text(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${S.weather.name}`, 30, 60, 15, '#bfe9ff');
  text(`🪙 ${S.coins}`, 352, 34, 21, '#ffd166', 'right', 800);
  text(`Lantern fund ${Math.min(S.earned, GOAL).toLocaleString()} / ${GOAL.toLocaleString()}`, 352, 60, 14, '#bfe9ff', 'right');
  bar(30, 76, 322, 12, S.dayT, S.dayT > 0.8 ? '#ff9d6b' : '#ffd166');
  // goal progress under card
  bar(14, 104, 352, 10, S.earned / GOAL, '#8ff5c8');

  // centre prompt
  if (S.screen === 'play' && !S.paused) {
    const urgent = S.phase === 'bite';
    ctx.save();
    if (urgent) { ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 18; }
    panel(392, 14, 452, 42, urgent ? 'rgba(122,72,0,0.88)' : 'rgba(8,32,48,0.72)');
    ctx.restore();
    text(S.message, 618, 36, urgent ? 21 : 17, urgent ? '#ffe9a3' : '#eaf7ff', 'center', urgent ? 900 : 650);
  }

  // cast power meter
  if (S.phase === 'charging') {
    const x = S.boatX - 90, y = 118;
    panel(x - 12, y - 30, 204, 66);
    text('CAST POWER', x + 90, y - 14, 13, '#bfe9ff', 'center', 800);
    bar(x, y, 180, 18, S.power / 100, S.power > 82 ? '#ff9d6b' : S.power > 55 ? '#ffd166' : '#8ff5c8');
    text(S.power < 38 ? 'shallow' : S.power < 68 ? 'mid-water' : 'DEEP — rare fish!', x + 90, y + 30, 13, '#eaf7ff', 'center', 700);
  }
  // reel meters
  if (S.phase === 'reeling' && S.fish) {
    const f = S.fish, x = PANEL_X / 2 - 230, y = H - 86;
    panel(x - 16, y - 34, 492, 104);
    text(`🎣 ${f.sp.name} · ${f.kg.toFixed(1)} kg · worth ${f.value} 🪙`, PANEL_X / 2, y - 16, 17, '#ffe9a3', 'center', 800);
    text('Reel', x + 2, y + 12, 13, '#bfe9ff', 'left', 700);
    bar(x + 52, y + 3, 408, 17, f.progress / 100, '#8ff5c8');
    text(`${Math.floor(f.progress)}%`, x + 468, y + 12, 14, '#8ff5c8', 'right', 800);
    text('Tension', x + 2, y + 42, 13, '#ffb3a0', 'left', 700);
    const tCol = f.tension > 78 ? '#ff6b57' : f.tension > 52 ? '#ffb37a' : '#ffd166';
    bar(x + 52, y + 33, 408, 17, f.tension / 100, tCol);
    text(f.surge ? 'EASE OFF!' : holding ? 'Reeling…' : 'Hold to reel', x + 468, y + 42, 14, f.surge ? '#ff9d8a' : '#eaf7ff', 'right', 800);
    if (f.tension > 78) textShadow('⚠️ LINE ABOUT TO SNAP!', PANEL_X / 2, y - 58, 22, '#ff9d8a', 'center', 900);
  }
  if (S.paused) {
    ctx.fillStyle = 'rgba(4,20,34,0.55)'; ctx.fillRect(0, 0, PANEL_X, H);
    textShadow('⏸ Paused', PANEL_X / 2, H / 2 - 16, 44, '#eaf7ff', 'center', 900);
    text('Press P to keep fishing', PANEL_X / 2, H / 2 + 28, 18, '#bfe9ff', 'center');
  }
  if (S.banner) {
    const b = S.banner, a = clamp(Math.min(b.t / 0.18, (b.dur - b.t) / 0.3), 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    const pop = 1 + Math.max(0, 0.25 - b.t) * 0.9;
    ctx.translate(PANEL_X / 2, 134); ctx.scale(pop, pop);
    panel(-300, -40, 600, 80, 'rgba(8,32,48,0.86)', 'rgba(255,217,102,0.55)');
    textShadow(b.title, 0, -14, 34, b.color, 'center', 900);
    text(b.sub, 0, 22, 17, '#eaf7ff', 'center', 650);
    ctx.restore();
  }
}

function addButton(x, y, w, h, label, action, fill = 'rgba(23,84,117,0.92)', color = '#eaf7ff', size = 16) {
  rrPath(x, y, w, h, 10); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(170,225,255,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, size, color, 'center', 750);
  buttons.push({ x, y, w, h, action });
}

function drawPanel() {
  const x = PANEL_X;
  const g = ctx.createLinearGradient(x, 0, W, 0);
  g.addColorStop(0, '#0d2f47'); g.addColorStop(1, '#081f31');
  ctx.fillStyle = g; ctx.fillRect(x, 0, W - x, H);
  ctx.strokeStyle = 'rgba(150,220,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 1, 0); ctx.lineTo(x + 1, H); ctx.stroke();

  text('🐟 Catch Log', x + 22, 34, 24, '#ffe9a3', 'left', 850);
  text(`Day ${S.day}`, W - 22, 34, 16, '#bfe9ff', 'right', 700);
  // counted catch + today's value (the day's scoreboard)
  panel(x + 16, 56, 268, 74, 'rgba(13,58,84,0.9)', 'rgba(255,217,102,0.45)');
  text(`Caught today: ${S.today.length}`, x + 32, 80, 20, '#eaf7ff', 'left', 800);
  text(`Today's value: ${todayValue()} 🪙`, x + 32, 108, 19, '#ffd166', 'left', 800);

  // log entries (latest last, show up to 9)
  let ly = 152;
  if (!S.today.length) {
    text('No fish yet today.', x + 22, ly + 8, 15, '#8fb8cc');
    text('Cast far for deep-water rarities!', x + 22, ly + 32, 14, '#8fb8cc');
    ly += 58;
  }
  const shown = S.today.slice(-9);
  for (const c of shown) {
    ctx.fillStyle = c.sp.body;
    ctx.beginPath(); ctx.arc(x + 32, ly + 10, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = c.sp.fin;
    ctx.beginPath(); ctx.moveTo(x + 25, ly + 10); ctx.lineTo(x + 17, ly + 3); ctx.lineTo(x + 17, ly + 17); ctx.closePath(); ctx.fill();
    text(c.sp.name, x + 48, ly + 10, 15, c.sp.glow ? '#ffe9a3' : '#eaf7ff', 'left', c.sp.glow ? 800 : 600);
    text(`${c.kg.toFixed(1)}kg`, W - 86, ly + 10, 13, '#8fb8cc', 'right');
    text(`+${c.value}`, W - 22, ly + 10, 15, '#ffd166', 'right', 800);
    ly += 27;
  }
  if (S.best) {
    ly += 6;
    text(`🏆 Best catch: ${S.best.sp.name} (${S.best.value} 🪙)`, x + 22, ly + 8, 14, '#ffe9a3', 'left', 700);
    ly += 30;
  }
  // tackle summary
  ly = Math.max(ly + 4, 452);
  text('🎒 Tackle', x + 22, ly, 16, '#bfe9ff', 'left', 800); ly += 24;
  const gear = [
    `Rod ${'●'.repeat(S.upgrades.rod)}${'○'.repeat(3 - S.upgrades.rod)}`,
    `Line ${'●'.repeat(S.upgrades.line)}${'○'.repeat(3 - S.upgrades.line)}`,
    `Lure ${'●'.repeat(S.upgrades.lure)}${'○'.repeat(3 - S.upgrades.lure)}`,
    `Lantern ${'●'.repeat(S.upgrades.lantern)}${'○'.repeat(2 - S.upgrades.lantern)}`,
    `Bait ×${S.upgrades.bait}`,
  ];
  text(gear.slice(0, 3).join('    '), x + 22, ly, 14, '#eaf7ff'); ly += 22;
  text(gear.slice(3).join('    '), x + 22, ly, 14, '#eaf7ff'); ly += 30;

  addButton(x + 16, 548, 128, 44, '🛒 Shop (S)', () => { if (S.screen === 'play') S.screen = 'shop'; else if (S.screen === 'shop') S.screen = 'play'; });
  addButton(x + 156, 548, 128, 44, '❓ Help (H)', () => { if (S.screen !== 'help') { S.helpFrom = S.screen === 'shop' ? 'play' : S.screen; S.screen = 'help'; } });
  text('A/D move boat · hold SPACE cast/reel', x + 150, 622, 13.5, '#8fb8cc', 'center');
  text('P pause · M mute · Esc reel in', x + 150, 644, 13.5, '#8fb8cc', 'center');
  text(`Total caught: ${S.caughtTotal} · Earned: ${S.earned.toLocaleString()} 🪙`, x + 150, 676, 14, '#bfe9ff', 'center', 700);
}

function drawTitle() {
  ctx.fillStyle = 'rgba(4,22,38,0.42)'; ctx.fillRect(0, 0, PANEL_X, H);
  textShadow('🌙 Moonlit Catch', PANEL_X / 2, 118, 64, '#ffe9a3', 'center', 900);
  textShadow('— Lanternfin Lagoon —', PANEL_X / 2, 168, 26, '#bfe9ff', 'center', 750);
  panel(PANEL_X / 2 - 320, 204, 640, 150, 'rgba(8,32,48,0.88)', 'rgba(255,217,102,0.5)');
  const lines = [
    `The harbour lantern has gone dark. You have ${DAYS} days`,
    `to earn ${GOAL.toLocaleString()} coins of fish and relight it.`,
    '',
    'Cast far for deep rarities · hook the bite on time ·',
    'reel hard, but ease off when the fish surges!',
  ];
  lines.forEach((l, i) => text(l, PANEL_X / 2, 232 + i * 27, 18, '#eaf7ff', 'center', i < 2 ? 700 : 600));
  addButton(PANEL_X / 2 - 150, 392, 300, 58, '🎣 Start Day 1', () => newGame(), 'rgba(31,122,92,0.95)', '#eafff3', 22);
  addButton(PANEL_X / 2 - 150, 464, 300, 48, 'How to play (H)', () => { S.helpFrom = 'title'; S.screen = 'help'; });
  text('Mouse or keyboard · sound on for bite cues 🔊', PANEL_X / 2, 548, 15, '#bfe9ff', 'center');
}

function drawHelp() {
  ctx.fillStyle = 'rgba(4,22,38,0.72)'; ctx.fillRect(0, 0, PANEL_X, H);
  panel(90, 56, PANEL_X - 180, 560, 'rgba(8,32,48,0.96)', 'rgba(255,217,102,0.5)');
  textShadow('How to fish', PANEL_X / 2, 100, 38, '#ffe9a3', 'center', 900);
  const rows = [
    ['🚤  A / D or ← →', 'Move the boat along the lagoon'],
    ['🎣  Hold SPACE / mouse', 'Charge the cast — release to throw'],
    ['🌊  Cast distance', 'Shallow = easy fish · deep = rare & rich'],
    ['❗  Bite window', 'Press SPACE/click the instant “!” appears'],
    ['🧵  Reeling', 'HOLD to gain line; release during surges'],
    ['💢  Tension meter', 'At 100% the line snaps and the fish is gone'],
    ['🛒  S — Tackle shop', 'Rod, line, lure, lantern & shrimp bait'],
    ['🌅  Seven days', `Earn ${GOAL.toLocaleString()} coins before the last sunset`],
    ['🏮  Dusk bonus', 'Rare glowing fish bite near sunset — lantern helps'],
  ];
  rows.forEach(([a, b], i) => {
    const y = 152 + i * 44;
    text(a, 150, y, 18, '#ffe9a3', 'left', 800);
    text(b, 430, y, 17, '#eaf7ff', 'left', 600);
  });
  addButton(PANEL_X / 2 - 130, 556, 260, 46, 'Back', () => { S.screen = S.helpFrom || 'title'; });
}

function drawShop() {
  ctx.fillStyle = 'rgba(4,22,38,0.66)'; ctx.fillRect(0, 0, PANEL_X, H);
  panel(70, 48, PANEL_X - 140, 600, 'rgba(8,32,48,0.97)', 'rgba(255,217,102,0.55)');
  textShadow('🛒 Tackle Shop', PANEL_X / 2, 92, 38, '#ffe9a3', 'center', 900);
  text(`Your coins: ${S.coins} 🪙    ·    Today's catch value: ${todayValue()} 🪙 (${S.today.length} fish)`,
    PANEL_X / 2, 128, 17, '#bfe9ff', 'center', 700);
  UPGRADES.forEach((u, i) => {
    const y = 158 + i * 82, lvl = S.upgrades[u.id];
    const maxed = lvl >= u.max;
    const cost = maxed ? null : u.costs[Math.min(lvl, u.costs.length - 1)];
    const afford = cost !== null && S.coins >= cost;
    panel(110, y, PANEL_X - 220, 70,
      i === S.shopIndex ? 'rgba(23,84,117,0.95)' : 'rgba(13,58,84,0.85)',
      afford ? 'rgba(143,245,200,0.55)' : 'rgba(150,220,255,0.3)');
    text(`${i + 1}. ${u.icon} ${u.name}`, 136, y + 24, 20, '#eaf7ff', 'left', 800);
    text(u.desc, 136, y + 50, 15, '#bfe9ff');
    if (u.id !== 'bait') text('●'.repeat(lvl) + '○'.repeat(u.max - lvl), PANEL_X - 330, y + 35, 18, '#ffd166', 'center');
    else text(`stock ×${lvl}`, PANEL_X - 330, y + 35, 16, '#ffd166', 'center', 700);
    addButton(PANEL_X - 268, y + 13, 128, 44,
      maxed ? 'MAX' : `Buy ${cost} 🪙`, () => buyUpgrade(i),
      afford ? 'rgba(31,122,92,0.95)' : 'rgba(70,90,105,0.9)', '#eafff3', 16);
  });
  addButton(PANEL_X / 2 - 140, 584, 280, 46, 'Back to fishing (S)', () => { S.screen = 'play'; });
}

function drawDayEnd() {
  ctx.fillStyle = 'rgba(4,22,38,0.6)'; ctx.fillRect(0, 0, PANEL_X, H);
  panel(PANEL_X / 2 - 310, 120, 620, 420, 'rgba(8,32,48,0.96)', 'rgba(255,217,102,0.55)');
  textShadow(`🌇 Day ${S.day} complete`, PANEL_X / 2, 172, 40, '#ffe9a3', 'center', 900);
  const rows = [
    [`Fish caught today`, `${S.today.length}`],
    [`Today's value`, `${todayValue()} 🪙`],
    [`Lantern fund`, `${Math.min(S.earned, GOAL).toLocaleString()} / ${GOAL.toLocaleString()} 🪙`],
    [`Coins in pocket`, `${S.coins} 🪙`],
    [`Days remaining`, `${DAYS - S.day}`],
  ];
  rows.forEach(([a, b], i) => {
    const y = 232 + i * 42;
    text(a, PANEL_X / 2 - 230, y, 19, '#bfe9ff', 'left', 650);
    text(b, PANEL_X / 2 + 230, y, 19, '#ffe9a3', 'right', 800);
  });
  bar(PANEL_X / 2 - 230, 452, 460, 16, S.earned / GOAL, '#8ff5c8');
  addButton(PANEL_X / 2 - 150, 484, 300, 52, `Start Day ${S.day + 1} →`, () => { S.day++; startDay(); },
    'rgba(31,122,92,0.95)', '#eafff3', 20);
}

function drawEnd(win) {
  ctx.fillStyle = 'rgba(4,22,38,0.55)'; ctx.fillRect(0, 0, PANEL_X, H);
  panel(PANEL_X / 2 - 330, 104, 660, 460, 'rgba(8,32,48,0.96)', win ? 'rgba(255,217,102,0.8)' : 'rgba(150,220,255,0.4)');
  textShadow(win ? '🏮 The lantern is lit!' : '🌑 The lagoon stays dark…', PANEL_X / 2, 162, 42, win ? '#ffe9a3' : '#bfe9ff', 'center', 900);
  const lines = win
    ? ['Your catch paid for the oil, the wick and the keeper.',
       'Ships will find the harbour again — thanks to you.']
    : [`You earned ${S.earned.toLocaleString()} of ${GOAL.toLocaleString()} coins in ${DAYS} days.`,
       'Cast deeper, hook faster, and mind the tension!'];
  lines.forEach((l, i) => text(l, PANEL_X / 2, 212 + i * 28, 18, '#eaf7ff', 'center', 650));
  const rows = [
    ['Total fish caught', `${S.caughtTotal}`],
    ['Total earned', `${S.earned.toLocaleString()} 🪙`],
    ['Best catch', S.best ? `${S.best.sp.name} · ${S.best.kg.toFixed(1)} kg · ${S.best.value} 🪙` : '—'],
    ['Finished on', `Day ${S.day} of ${DAYS}`],
  ];
  rows.forEach(([a, b], i) => {
    const y = 292 + i * 42;
    text(a, PANEL_X / 2 - 250, y, 18, '#bfe9ff', 'left', 650);
    text(b, PANEL_X / 2 + 250, y, 18, '#ffe9a3', 'right', 800);
  });
  addButton(PANEL_X / 2 - 150, 478, 300, 54, '🎣 Fish again', () => newGame(), 'rgba(31,122,92,0.95)', '#eafff3', 21);
}

function render() {
  buttons.length = 0;
  drawScene();
  drawBoatAndLine();
  drawPanel();
  if (S.screen === 'play') drawHUD();
  else if (S.screen === 'title') drawTitle();
  else if (S.screen === 'help') drawHelp();
  else if (S.screen === 'shop') drawShop();
  else if (S.screen === 'dayend') drawDayEnd();
  else if (S.screen === 'win') drawEnd(true);
  else if (S.screen === 'lose') drawEnd(false);
  if (S.screen === 'shop' && S.banner) { // buy feedback above shop
    const b = S.banner;
    panel(PANEL_X / 2 - 260, 648, 520, 54, 'rgba(8,32,48,0.92)', 'rgba(143,245,200,0.6)');
    text(`${b.title} — ${b.sub}`, PANEL_X / 2, 676, 17, b.color, 'center', 800);
  }
  const status = document.getElementById('status');
  if (status) status.textContent = `${S.message}. Day ${S.day}, ${S.today.length} fish today worth ${todayValue()} coins.`;
}

// ---------------- deterministic screenshot scenes ----------------
function stageShot(name) {
  const byName = (n) => SPECIES.find((s) => s.name === n);
  const seedLog = [
    ['Silver Sardine', 0.3, 12], ['Bluegill', 0.7, 19], ['Coral Perch', 0.9, 28],
    ['Striped Bass', 2.4, 44], ['Rainbow Trout', 1.8, 58], ['Golden Koi', 2.2, 82],
    ['Lantern Angler', 2.6, 98],
  ].map(([n, kg, value]) => ({ sp: byName(n), kg, value }));
  S.day = 3; S.coins = 341; S.earned = 986; S.caughtTotal = 21;
  S.today = seedLog; S.best = seedLog[6];
  S.upgrades = { rod: 1, line: 1, lure: 1, lantern: 1, bait: 2 };
  S.weather = WEATHERS[3]; S.boatX = 292; S.t = 12.4;
  if (name === 'title') {
    S.screen = 'title'; S.dayT = 0.8; S.phase = 'waiting';
    S.day = 1; S.coins = 0; S.earned = 0; S.caughtTotal = 0; S.today = []; S.best = null;
    S.upgrades = { rod: 0, line: 0, lure: 0, lantern: 0, bait: 0 };
    S.bobber = { x: 648, y: SURFACE + 2, vx: 0, vy: 0, hookY: SURFACE + 150 };
    return;
  }
  if (name === 'shop') {
    S.screen = 'shop'; S.dayT = 0.42; S.phase = 'idle'; S.shopIndex = 2;
    return;
  }
  if (name === 'end') {
    S.screen = 'win'; S.day = 6; S.dayT = 0.93; S.earned = 1612; S.coins = 486;
    S.caughtTotal = 47; S.phase = 'idle';
    S.best = { sp: byName('Lanternfin'), kg: 4.1, value: 176 };
    return;
  }
  // play (cover): golden hour, a Lanternfin on the line mid-reel,
  // catch counted and priced in the log panel.
  S.screen = 'play'; S.dayT = 0.79; S.phase = 'reeling';
  S.bobber = { x: 712, y: SURFACE + 2, vx: 0, vy: 0, hookY: SURFACE + 190 };
  S.fish = {
    sp: byName('Lanternfin'), kg: 3.8, value: 164,
    x: 652, y: SURFACE + 168, progress: 58, tension: 64,
    surge: false, surgeT: 0, calmT: 1.4, ph: 2.1, quality: 'PERFECT HOOK!',
  };
  S.message = 'HOLD to reel — ease off when it surges!';
  S.banner = { title: 'PERFECT HOOK!', sub: 'Lanternfin on the line!', color: '#8ff5c8', t: 0.32, dur: 99 };
  splash(652, SURFACE, 18);
  S.ripples.push({ x: 652, y: SURFACE + 3, r: 26, t: 0.4 }, { x: 652, y: SURFACE + 3, r: 12, t: 0.15 });
  floater(430, 236, '+98 🪙', '#ffd166', true);
}
if (SHOT) stageShot(SHOT);

// ---------------- main loop ----------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt); else S.t += dt * 0.12; // near-frozen, gentle life for shots
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
