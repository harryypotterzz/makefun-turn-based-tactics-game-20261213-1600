// Ashen Banner — tactics engine: grid movement (Dijkstra over terrain
// costs), combat forecast, counterattacks, abilities and the enemy AI.
'use strict';

// Deterministic RNG so screenshots and playtests are reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (x, y) => x + ',' + y;
const inBoard = (x, y) => x >= 0 && y >= 0 && x < AB.COLS && y < AB.ROWS;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;
function makeUnit(cls, x, y, name, side) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, x, y, name, side,
    hp: c.hp, maxHp: c.hp, move: c.move, atk: c.atk, def: c.def,
    hit: c.hit, range: c.range.slice(),
    acted: false, moved: false, alive: true,
    cd: 0, guard: 0, // guard = bonus DEF turns remaining (Shield Wall)
    px: x, py: y,     // render position (tiles, floats for animation)
    flash: 0, bob: Math.random() * 6.28,
  };
}

class Game {
  constructor(seed) {
    this.rng = mulberry32(seed || 7);
    this.scenario = 0;
    this.phase = 'title'; // title | brief | player | enemy | victory | defeat | campaign
    this.round = 1;
    this.units = [];
    this.map = [];
    this.selected = null;
    this.reachable = new Map(); // key -> {cost, prev}
    this.hover = null;
    this.forecast = null;
    this.log = [];
    this.floaters = [];
    this.particles = [];
    this.anim = null;      // {kind, ...} current animation lock
    this.queue = [];       // pending enemy actions
    this.score = 0;
    this.kills = 0;
    this.undoStack = null; // {unit, x, y} before a move that has not acted
    this.banner = null;    // {text, sub, t}
    this.shake = 0;
    this.time = 0;
    this.loadScenario(0);
  }

  loadScenario(i) {
    const s = SCENARIOS[i];
    this.scenario = i;
    this.map = s.map.map((r) => r.split(''));
    this.units = [];
    for (const [cls, x, y, name] of s.heroes) this.units.push(makeUnit(cls, x, y, name, 'hero'));
    for (const [cls, x, y, name] of s.foes) this.units.push(makeUnit(cls, x, y, name, 'foe'));
    this.round = 1;
    this.selected = null;
    this.reachable = new Map();
    this.forecast = null;
    this.undoStack = null;
    this.log = [];
    this.say(s.title + ' — ' + s.objective + '.');
  }

  terrainAt(x, y) { return TERRAIN[this.map[y][x]]; }
  unitAt(x, y) { return this.units.find((u) => u.alive && u.x === x && u.y === y) || null; }
  heroes() { return this.units.filter((u) => u.side === 'hero' && u.alive); }
  foes() { return this.units.filter((u) => u.side === 'foe' && u.alive); }
  say(msg) { this.log.unshift(msg); if (this.log.length > 7) this.log.pop(); }

  // Dijkstra over terrain costs; occupied tiles block passage for foes of
  // the mover, allies may be passed through but not stopped on.
  computeReachable(unit) {
    const reach = new Map();
    const start = key(unit.x, unit.y);
    reach.set(start, { cost: 0, prev: null, x: unit.x, y: unit.y });
    const open = [{ x: unit.x, y: unit.y, cost: 0 }];
    while (open.length) {
      open.sort((a, b) => a.cost - b.cost);
      const cur = open.shift();
      if (cur.cost > reach.get(key(cur.x, cur.y)).cost) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx, ny = cur.y + dy;
        if (!inBoard(nx, ny)) continue;
        const t = this.terrainAt(nx, ny);
        if (!isFinite(t.cost)) continue;
        const occ = this.unitAt(nx, ny);
        if (occ && occ.side !== unit.side) continue;
        const nc = cur.cost + t.cost;
        if (nc > unit.move) continue;
        const k = key(nx, ny);
        if (!reach.has(k) || nc < reach.get(k).cost) {
          reach.set(k, { cost: nc, prev: key(cur.x, cur.y), x: nx, y: ny });
          open.push({ x: nx, y: ny, cost: nc });
        }
      }
    }
    // Allies may be passed through but not stopped on: keep the node so
    // path chains stay intact, flag it non-stoppable.
    for (const v of reach.values()) {
      const occ = this.unitAt(v.x, v.y);
      v.stop = !occ || occ === unit;
    }
    return reach;
  }

  pathTo(unit, tx, ty) {
    const reach = this.reachable.size && this.selected === unit
      ? this.reachable : this.computeReachable(unit);
    if (!reach.has(key(tx, ty))) return null;
    const path = [];
    let k = key(tx, ty);
    while (k) { const n = reach.get(k); path.unshift({ x: n.x, y: n.y }); k = n.prev; }
    return path;
  }

  // Ranged line of sight: sample the line, ruined walls block it.
  hasLoS(a, b) {
    const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 4;
    for (let i = 1; i < steps; i++) {
      const x = Math.round(a.x + (b.x - a.x) * i / steps);
      const y = Math.round(a.y + (b.y - a.y) * i / steps);
      if ((x === a.x && y === a.y) || (x === b.x && y === b.y)) continue;
      if (this.terrainAt(x, y).los) return false;
    }
    return true;
  }

  effectiveRange(unit) {
    const [lo, hi] = unit.range;
    const hillBonus = (unit.cls === 'archer' && this.map[unit.y][unit.x] === 'h') ? 1 : 0;
    return [lo, hi + hillBonus];
  }

  canAttack(unit, target) {
    if (!target.alive || target.side === unit.side) return false;
    const d = dist(unit, target);
    const [lo, hi] = this.effectiveRange(unit);
    if (d < lo || d > hi) return false;
    if (d > 1 && !this.hasLoS(unit, target)) return false;
    return true;
  }

  attackTargets(unit) { return this.units.filter((u) => this.canAttack(unit, u)); }

  // Forecast: damage and hit chance both ways (counter if in defender range).
  forecastFor(att, def) {
    const one = (a, d) => {
      const terr = this.terrainAt(d.x, d.y);
      const hillAtk = this.terrainAt(a.x, a.y).atk;
      const dmg = Math.max(1, a.atk + hillAtk - d.def - (d.guard > 0 ? 6 : 0));
      const hit = Math.max(30, Math.min(100, a.hit - terr.def));
      return { dmg, hit, crit: 10 };
    };
    const f = { att: one(att, def), def: null, lethal: false };
    f.lethal = f.att.dmg >= def.hp;
    if (!f.lethal && this.canAttack(def, att)) f.def = one(def, att);
    return f;
  }

  floater(x, y, text, color, big) {
    this.floaters.push({ x, y, text, color: color || '#fff', t: 0, big: !!big });
  }
  burst(x, y, color, n, speed) {
    for (let i = 0; i < (n || 14); i++) {
      const a = this.rng() * 6.283, s = (0.4 + this.rng()) * (speed || 1.6);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.2,
        t: 0, life: 0.5 + this.rng() * 0.6, color, r: 2 + this.rng() * 3,
      });
    }
  }

  // Resolve one strike; returns true if the defender died.
  strike(att, def, opts) {
    opts = opts || {};
    const f = this.forecastFor(att, def).att;
    const hitChance = opts.hitOverride != null ? opts.hitOverride : f.hit;
    const roll = this.rng() * 100;
    att.flash = 0.25;
    if (roll >= hitChance) {
      this.floater(def.x, def.y - 0.4, 'MISS', '#cfd6dd');
      this.say(att.name + ' misses ' + def.name + '.');
      Sound.miss();
      return false;
    }
    const crit = this.rng() * 100 < f.crit;
    const dmg = crit ? Math.ceil(f.dmg * 1.6) : f.dmg;
    def.hp -= dmg;
    def.flash = 0.35;
    this.shake = Math.max(this.shake, crit ? 7 : 3.5);
    this.floater(def.x, def.y - 0.4, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffd24b' : '#ff8a70', crit);
    this.burst(def.x + 0.5, def.y + 0.5, crit ? '#ffd24b' : '#e06a4e', crit ? 22 : 13);
    this.say(att.name + ' hits ' + def.name + ' for ' + dmg + (crit ? ' (critical!)' : '') + '.');
    Sound.hurt();
    if (def.hp <= 0) { this.kill(def, att); return true; }
    return false;
  }

  kill(unit, by) {
    unit.alive = false; unit.hp = 0;
    this.burst(unit.x + 0.5, unit.y + 0.5, CLASSES[unit.cls].color, 30, 2.4);
    this.floater(unit.x, unit.y - 0.6, 'FALLEN', '#ffffff', true);
    this.say(unit.name + ' has fallen' + (by ? ' to ' + by.name : '') + '.');
    Sound.death();
    if (unit.side === 'foe') { this.kills++; this.score += 100; }
    this.checkEnd();
  }

  // Full attack action incl. counterattack. Caller handles animation timing.
  doAttack(att, def) {
    if (att.cls === 'archer') Sound.arrow();
    else if (att.cls === 'mage' || att.cls === 'hexer') Sound.fire();
    else Sound.sword();
    const died = this.strike(att, def);
    if (!died && def.alive && this.canAttack(def, att) && this.phase !== 'victory' && this.phase !== 'defeat') {
      this.say(def.name + ' counterattacks!');
      this.strike(def, att);
    }
    att.acted = true;
    this.checkEnd();
  }

  doAbility(unit, targetTile) {
    const cls = unit.cls;
    unit.cd = CLASSES[cls].abilityCd;
    unit.acted = true;
    if (cls === 'knight') {
      unit.guard = 2;
      this.floater(unit.x, unit.y - 0.5, 'SHIELD WALL', '#ffd24b', true);
      this.burst(unit.x + 0.5, unit.y + 0.5, '#e8b34b', 18, 1.2);
      this.say(unit.name + ' raises a Shield Wall (+6 DEF, foes are drawn to him).');
      Sound.turn();
    } else if (cls === 'archer') {
      const targets = this.foes().filter((f) => {
        const d = dist(unit, f); const [lo, hi] = this.effectiveRange(unit);
        return d >= lo && d <= hi + 1 && this.hasLoS(unit, f);
      });
      this.say(unit.name + ' looses a Volley at ' + targets.length + ' foe(s)!');
      Sound.arrow();
      for (const t of targets) if (t.alive) this.strike(unit, t, { hitOverride: 70 });
    } else if (cls === 'mage' && targetTile) {
      const { x, y } = targetTile;
      this.shake = 9; Sound.fire();
      this.burst(x + 0.5, y + 0.5, '#ff9a3d', 46, 3.2);
      this.burst(x + 0.5, y + 0.5, '#e06a4e', 30, 2.2);
      this.floater(x, y - 0.6, 'CINDER NOVA', '#ffb03d', true);
      this.say(unit.name + ' calls down a Cinder Nova!');
      for (const u of [...this.units]) {
        if (u.alive && Math.abs(u.x - x) <= 1 && Math.abs(u.y - y) <= 1) {
          u.hp -= 9; u.flash = 0.4;
          this.floater(u.x, u.y - 0.4, '-9', '#ffb03d');
          if (u.hp <= 0) this.kill(u, unit);
        }
      }
    } else if (cls === 'cleric' && targetTile) {
      const ally = this.unitAt(targetTile.x, targetTile.y);
      if (ally && ally.side === 'hero') {
        const healed = Math.min(12, ally.maxHp - ally.hp);
        ally.hp += healed;
        this.floater(ally.x, ally.y - 0.5, '+' + healed, '#9fe870', true);
        this.burst(ally.x + 0.5, ally.y + 0.5, '#9fe870', 20, 1.1);
        this.say(unit.name + ' mends ' + ally.name + ' for ' + healed + ' HP.');
        Sound.heal();
      }
    }
    this.checkEnd();
  }

  checkEnd() {
    if (this.phase === 'victory' || this.phase === 'defeat' || this.phase === 'campaign') return;
    if (this.foes().length === 0) {
      this.phase = 'victory';
      const heroHp = this.heroes().reduce((s, u) => s + u.hp, 0);
      this.score += 250 + heroHp * 2 + Math.max(0, 12 - this.round) * 25;
      Sound.victory();
    } else if (this.heroes().length === 0) {
      this.phase = 'defeat';
      Sound.defeat();
    }
  }

  startPlayerPhase() {
    this.phase = 'player';
    for (const u of this.heroes()) {
      u.acted = false; u.moved = false;
      if (u.cd > 0) u.cd--;
      if (u.guard > 0) u.guard--;
      const heal = this.terrainAt(u.x, u.y).heal;
      if (heal && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + heal);
        this.floater(u.x, u.y - 0.5, '+' + heal + ' fort', '#9fe870');
      }
    }
    this.selected = null; this.reachable = new Map(); this.forecast = null;
    this.banner = { text: 'YOUR MOVE', sub: 'Round ' + this.round + ' — ' + SCENARIOS[this.scenario].objective, t: 0 };
    Sound.turn();
  }

  endPlayerPhase() {
    if (this.phase !== 'player') return;
    this.selected = null; this.reachable = new Map(); this.forecast = null;
    this.phase = 'enemy';
    this.banner = { text: 'ENEMY PHASE', sub: 'The ash-raiders advance…', t: 0 };
    Sound.enemyTurn();
    this.queue = this.foes().slice();
    this.anim = { kind: 'wait', t: 0.9 };
  }

  // --- Enemy AI ---------------------------------------------------------
  // For each foe: score every reachable tile by (can attack? expected
  // damage, kill bonus, target softness, terrain defence, distance to
  // nearest hero, taunt), move to the best, then strike the best target.
  planFoe(foe) {
    const reach = this.computeReachable(foe);
    const heroes = this.heroes();
    if (!heroes.length) return null;
    const taunted = heroes.some((h) => h.guard > 0 && dist(h, foe) <= 3);
    let best = null;
    const saved = { x: foe.x, y: foe.y };
    for (const node of reach.values()) {
      if (!node.stop) continue;
      foe.x = node.x; foe.y = node.y;
      const targets = this.attackTargets(foe);
      let score = -node.cost * 0.4;
      score += this.terrainAt(node.x, node.y).def * 0.12;
      const nearest = Math.min(...heroes.map((h) => dist(foe, h)));
      score -= nearest * 2.2;
      let target = null;
      for (const t of targets) {
        if (taunted && t.guard === 0 && targets.some((o) => o.guard > 0)) continue;
        const f = this.forecastFor(foe, t);
        let s = f.att.dmg * f.att.hit / 100;
        if (f.att.dmg >= t.hp) s += 40;                    // secure the kill
        s += (t.maxHp - t.hp) * 0.25;                       // finish the wounded
        if (t.cls === 'cleric' || t.cls === 'mage') s += 5; // hunt soft targets
        if (f.def) s -= f.def.dmg * f.def.hit / 100 * 0.8;  // fear the counter
        if (!target || s > target.s) target = { unit: t, s };
      }
      if (target) score += 30 + target.s;
      if (!best || score > best.score) best = { x: node.x, y: node.y, target: target && target.unit, score };
    }
    foe.x = saved.x; foe.y = saved.y;
    return best;
  }

  stepEnemy(dt) {
    if (this.anim) return;
    if (!this.queue.length) {
      this.round++;
      this.startPlayerPhase();
      return;
    }
    const foe = this.queue.shift();
    if (!foe.alive) return;
    const plan = this.planFoe(foe);
    if (!plan) return;
    const path = (() => {
      const reach = this.computeReachable(foe);
      if (!reach.has(key(plan.x, plan.y))) return null;
      const p = []; let k = key(plan.x, plan.y);
      while (k) { const n = reach.get(k); p.unshift({ x: n.x, y: n.y }); k = n.prev; }
      return p;
    })();
    const after = () => {
      if (plan.target && plan.target.alive && this.canAttack(foe, plan.target)) {
        this.anim = { kind: 'lunge', unit: foe, tx: plan.target.x, ty: plan.target.y, t: 0,
                      done: () => this.doAttack(foe, plan.target) };
      } else {
        foe.acted = true;
        this.anim = { kind: 'wait', t: 0.18 };
      }
    };
    if (path && path.length > 1) {
      this.anim = { kind: 'move', unit: foe, path, i: 0, t: 0, done: after };
      Sound.move();
    } else after();
  }

  update(dt) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    if (this.banner) { this.banner.t += dt; if (this.banner.t > 1.6) this.banner = null; }
    for (const u of this.units) if (u.flash > 0) u.flash -= dt;
    this.floaters = this.floaters.filter((f) => (f.t += dt) < 1.25);
    this.particles = this.particles.filter((p) => {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt;
      return p.t < p.life;
    });
    if (this.phase === 'enemy' && !this.anim) this.stepEnemy(dt);
    if (this.anim) {
      const a = this.anim;
      if (a.kind === 'wait') {
        a.t -= dt; if (a.t <= 0) { this.anim = null; if (a.done) a.done(); }
      } else if (a.kind === 'move') {
        a.t += dt * 5.2;
        const seg = Math.floor(a.t), frac = a.t - seg;
        if (seg >= a.path.length - 1) {
          const last = a.path[a.path.length - 1];
          a.unit.x = last.x; a.unit.y = last.y; a.unit.px = last.x; a.unit.py = last.y;
          this.anim = null; if (a.done) a.done();
        } else {
          const p0 = a.path[seg], p1 = a.path[seg + 1];
          a.unit.px = p0.x + (p1.x - p0.x) * frac;
          a.unit.py = p0.y + (p1.y - p0.y) * frac;
          a.unit.x = p1.x; a.unit.y = p1.y;
        }
      } else if (a.kind === 'lunge') {
        a.t += dt * 3.4;
        const k = Math.sin(Math.min(1, a.t) * Math.PI) * 0.32;
        a.unit.px = a.unit.x + (a.tx - a.unit.x) * k;
        a.unit.py = a.unit.y + (a.ty - a.unit.y) * k;
        if (a.t >= 0.5 && !a.struck) { a.struck = true; if (a.done) a.done(); }
        if (a.t >= 1) { a.unit.px = a.unit.x; a.unit.py = a.unit.y; this.anim = null; }
      }
    }
    this.checkEnd();
  }
}
