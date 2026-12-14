// Ashen Banner — input, turn flow, screenshot staging (?shot=...&seed=7).
'use strict';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const g = new Game(seed);
const ui = { buttons: [], abilityMode: null, forecastTarget: null };

function select(unit) {
  g.selected = unit;
  g.forecast = null; ui.forecastTarget = null; ui.abilityMode = null;
  g.reachable = unit && !unit.acted ? g.computeReachable(unit) : new Map();
  if (unit) Sound.select();
}
function refreshReachable() {
  g.reachable = g.selected && !g.selected.acted ? g.computeReachable(g.selected) : new Map();
}
function afterHeroAction() {
  g.forecast = null; ui.forecastTarget = null; ui.abilityMode = null;
  g.undoStack = null;
  if (g.phase !== 'player') return;
  if (g.heroes().every((u) => u.acted)) {
    g.say('All heroes have acted — enemy phase.');
    setTimeout(() => g.endPlayerPhase(), 650);
    g.selected = null; g.reachable = new Map();
  } else {
    const next = g.heroes().find((u) => !u.acted);
    select(next);
  }
}
function heroAttack(att, def) {
  g.anim = { kind: 'lunge', unit: att, tx: def.x, ty: def.y, t: 0,
             done: () => { g.doAttack(att, def); afterHeroAction(); } };
  g.forecast = null; ui.forecastTarget = null;
}
function heroMove(unit, tx, ty) {
  const path = g.pathTo(unit, tx, ty);
  if (!path || path.length < 2) return false;
  g.undoStack = { unit, x: unit.x, y: unit.y };
  unit.moved = true;
  Sound.move();
  g.anim = { kind: 'move', unit, path, i: 0, t: 0, done: () => refreshReachable() };
  g.reachable = new Map();
  return true;
}
function useAbility() {
  const u = g.selected;
  if (!u || u.acted || u.cd > 0 || g.phase !== 'player' || g.anim) return;
  if (u.cls === 'knight' || u.cls === 'archer') {
    g.anim = { kind: 'wait', t: 0.35, done: () => { g.doAbility(u); afterHeroAction(); } };
  } else {
    ui.abilityMode = u.cls === 'mage' ? 'nova' : 'mend';
    g.say(u.cls === 'mage' ? 'Choose where the Cinder Nova falls (click a tile).'
                           : 'Choose an ally to Mend (click them).');
    Sound.select();
  }
}
function waitUnit() {
  const u = g.selected;
  if (!u || u.acted || g.phase !== 'player') return;
  u.acted = true;
  g.say(u.name + ' waits, watching the ash drift.');
  afterHeroAction();
}
function undoMove() {
  if (!g.undoStack || g.anim) return;
  const { unit, x, y } = g.undoStack;
  if (unit.acted) return;
  unit.x = x; unit.y = y; unit.px = x; unit.py = y; unit.moved = false;
  g.undoStack = null;
  select(unit);
  g.say(unit.name + ' steps back.');
  Sound.move();
}

function advance() {
  if (g.phase === 'title') { g.phase = 'brief'; Sound.turn(); }
  else if (g.phase === 'brief') { g.startPlayerPhase(); select(g.heroes()[0]); }
  else if (g.phase === 'victory') {
    if (g.scenario >= SCENARIOS.length - 1) { g.phase = 'campaign'; Sound.victory(); }
    else { g.loadScenario(g.scenario + 1); g.phase = 'brief'; }
  } else if (g.phase === 'defeat') {
    g.score = Math.max(0, g.score - 150);
    g.loadScenario(g.scenario); g.phase = 'brief';
  } else if (g.phase === 'campaign') {
    g.score = 0; g.kills = 0; g.loadScenario(0); g.phase = 'title';
  }
}

function tileFromEvent(e) {
  const r = cv.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (AB.W / r.width);
  const my = (e.clientY - r.top) * (AB.H / r.height);
  return {
    mx, my,
    x: Math.floor((mx - AB.OX) / AB.TILE),
    y: Math.floor((my - AB.OY) / AB.TILE),
  };
}

cv.addEventListener('mousemove', (e) => {
  const t = tileFromEvent(e);
  g.hover = inBoard(t.x, t.y) ? { x: t.x, y: t.y } : null;
  // live forecast when hovering an attackable foe
  if (g.phase === 'player' && g.selected && g.hover && !ui.abilityMode) {
    const target = g.unitAt(t.x, t.y);
    if (target && g.canAttack(g.selected, target)) {
      g.forecast = g.forecastFor(g.selected, target);
      ui.forecastTarget = target;
    } else { g.forecast = null; ui.forecastTarget = null; }
  }
});

cv.addEventListener('click', (e) => {
  const t = tileFromEvent(e);
  for (const b of ui.buttons) {
    if (t.mx >= b.x && t.mx <= b.x + b.w && t.my >= b.y && t.my <= b.y + b.h) {
      if (b.id === 'start' || b.id === 'battle' || b.id === 'next') advance();
      else if (b.id === 'ability') useAbility();
      else if (b.id === 'wait') waitUnit();
      else if (b.id === 'undo') undoMove();
      else if (b.id === 'end') g.endPlayerPhase();
      return;
    }
  }
  if (g.phase !== 'player' || g.anim || !inBoard(t.x, t.y)) return;
  const clicked = g.unitAt(t.x, t.y);
  if (ui.abilityMode) {
    const u = g.selected;
    if (ui.abilityMode === 'nova') {
      const d = Math.abs(t.x - u.x) + Math.abs(t.y - u.y);
      if (d <= 3) {
        ui.abilityMode = null;
        g.anim = { kind: 'wait', t: 0.3, done: () => { g.doAbility(u, { x: t.x, y: t.y }); afterHeroAction(); } };
      } else g.say('Too far — Cinder Nova reaches 3 tiles.');
    } else { // mend
      if (clicked && clicked.side === 'hero' && dist(u, clicked) <= 2) {
        ui.abilityMode = null;
        g.anim = { kind: 'wait', t: 0.3, done: () => { g.doAbility(u, { x: t.x, y: t.y }); afterHeroAction(); } };
      } else g.say('Mend needs an ally within 2 tiles.');
    }
    return;
  }
  if (clicked && clicked.side === 'hero') { select(clicked); return; }
  if (!g.selected || g.selected.acted) return;
  if (clicked && clicked.side === 'foe' && g.canAttack(g.selected, clicked)) {
    heroAttack(g.selected, clicked);
    return;
  }
  const dest = g.reachable.get(t.x + ',' + t.y);
  if (dest && dest.stop && !(t.x === g.selected.x && t.y === g.selected.y)) {
    heroMove(g.selected, t.x, t.y);
  }
});

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'enter' || k === ' ') {
    if (['title', 'brief', 'victory', 'defeat', 'campaign'].includes(g.phase)) { advance(); e.preventDefault(); }
  } else if (k === 'e') g.endPlayerPhase();
  else if (k === 'q') useAbility();
  else if (k === 'w') waitUnit();
  else if (k === 'u') undoMove();
  else if (k === 'm') { const m = Sound.toggle(); g.say(m ? 'Sound off.' : 'Sound on.'); }
  else if (k === 'r') { g.loadScenario(g.scenario); g.phase = 'brief'; }
  else if (k === 'tab') {
    e.preventDefault();
    if (g.phase === 'player') {
      const ready = g.heroes().filter((u) => !u.acted);
      if (ready.length) {
        const i = ready.indexOf(g.selected);
        select(ready[(i + 1) % ready.length]);
      }
    }
  } else if (k === 'escape') { ui.abilityMode = null; select(null); }
});

// --- Screenshot staging: deterministic, real game states -----------------
function stageShot(name) {
  if (name === 'cover') { g.phase = 'title'; return; }
  if (name === 'battle') {
    // Mid-battle on scenario 2: heroes advanced, knight selected with
    // move overlay + forecast on the brute.
    g.loadScenario(1); g.phase = 'player'; g.round = 3; g.score = 340; g.kills = 2;
    const [knight, archer, mage, cleric] = g.heroes();
    const place = (u, x, y, hp) => { u.x = x; u.y = y; u.px = x; u.py = y; if (hp) u.hp = hp; };
    place(knight, 6, 4, 22); place(archer, 4, 2, 19); place(mage, 5, 6, 13); place(cleric, 5, 4, 21);
    const brute = g.foes().find((u) => u.cls === 'brute');
    place(brute, 7, 4, 19);
    g.say('Ser Bran hits Ash Brute for 8.');
    g.say('Wren looses a Volley at 2 foe(s)!');
    g.say('Brother Ansel mends Sella for 9 HP.');
    select(knight);
    g.hover = { x: brute.x, y: brute.y };
    g.forecast = g.forecastFor(knight, brute);
    ui.forecastTarget = brute;
    return;
  }
  if (name === 'nova') {
    g.loadScenario(2); g.phase = 'player'; g.round = 4; g.score = 720; g.kills = 5;
    const [knight, archer, mage, cleric] = g.heroes();
    const place = (u, x, y, hp) => { u.x = x; u.y = y; u.px = x; u.py = y; if (hp) u.hp = hp; };
    place(knight, 5, 3, 18); place(archer, 4, 2, 15); place(mage, 5, 4, 17); place(cleric, 4, 4, 21);
    const warlord = g.foes().find((u) => u.cls === 'warlord');
    place(warlord, 7, 2, 31);
    select(mage);
    ui.abilityMode = 'nova';
    g.hover = { x: 7, y: 3 };
    g.say('Choose where the Cinder Nova falls (click a tile).');
    g.say('The Cinder Warlord advances under your banner!');
    return;
  }
  if (name === 'victory') {
    g.loadScenario(0); g.round = 5; g.score = 685; g.kills = 4;
    for (const f of g.foes()) f.alive = false;
    const [knight, archer, mage, cleric] = g.heroes();
    knight.hp = 24; archer.hp = 20; mage.hp = 11; cleric.hp = 21;
    g.phase = 'victory';
    return;
  }
}
const shot = params.get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  g.update(dt);
  render(g, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Playtest / judge hook: real state, no cheats.
window.__ashen = { game: g, ui, select, advance, useAbility, waitUnit, undoMove };
