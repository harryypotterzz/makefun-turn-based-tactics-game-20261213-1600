// Ashen Banner — canvas renderer: painted terrain, vector unit portraits,
// move/attack overlays, side panel with turn order, forecast and log.
'use strict';

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const tilePx = (x) => AB.OX + x * AB.TILE;
const tilePy = (y) => AB.OY + y * AB.TILE;
const PANEL_X = AB.OX + AB.COLS * AB.TILE + 22; // 762
const PANEL_W = AB.W - PANEL_X - 24;

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(str, x, y, size, color, align, weight, font) {
  ctx.font = (weight || 600) + ' ' + size + 'px ' + (font || '"Segoe UI", system-ui, sans-serif');
  ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
// Stable per-tile pseudo-random for terrain decoration.
function tileRand(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + (salt || 0) * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function drawBackground(g) {
  const grad = ctx.createLinearGradient(0, 0, 0, AB.H);
  grad.addColorStop(0, '#2b1d16'); grad.addColorStop(0.55, '#1d140f'); grad.addColorStop(1, '#120d0a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, AB.W, AB.H);
  // drifting embers
  for (let i = 0; i < 46; i++) {
    const ex = (tileRand(i, 3, 9) * AB.W + g.time * (6 + i % 5 * 3)) % AB.W;
    const ey = AB.H - ((tileRand(i, 7, 4) * AB.H + g.time * (14 + i % 7 * 4)) % AB.H);
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(g.time * 1.7 + i));
    ctx.fillStyle = i % 3 ? '#ff9a3d' : '#ffd24b';
    ctx.beginPath(); ctx.arc(ex, ey, 1.4 + (i % 3), 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTerrainTile(g, x, y) {
  const px = tilePx(x), py = tilePy(y), T = AB.TILE;
  const ch = g.map[y][x];
  const checker = (x + y) % 2 === 0;
  const base = {
    '.': checker ? '#57452f' : '#4f3f2b', 'r': checker ? '#6b5a41' : '#63543c',
    'f': checker ? '#3d4a2c' : '#37452a', 'h': checker ? '#6e5136' : '#654a31',
    'w': '#274b5c', '#': '#4a423c', 'F': '#5d4c33',
  }[ch];
  ctx.fillStyle = base; ctx.fillRect(px, py, T, T);
  // speckles
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = tileRand(x, y, i) > 0.5 ? 'rgba(255,230,190,0.07)' : 'rgba(0,0,0,0.13)';
    ctx.fillRect(px + 6 + tileRand(x, y, i + 20) * (T - 14), py + 6 + tileRand(x, y, i + 40) * (T - 14), 4, 3);
  }
  if (ch === 'w') {
    ctx.strokeStyle = 'rgba(170,220,240,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(g.time * 2 + x + i) * 2;
      ctx.beginPath(); ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + T / 2, wy - 5, px + T - 8, wy); ctx.stroke();
    }
  } else if (ch === 'f') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 14 + tileRand(x, y, i + 60) * (T - 28);
      const ty = py + 16 + tileRand(x, y, i + 80) * (T - 26);
      ctx.fillStyle = '#2c2118'; ctx.fillRect(tx - 2, ty + 8, 4, 9);
      ctx.fillStyle = i ? '#2f4423' : '#3a552b';
      ctx.beginPath(); ctx.moveTo(tx, ty - 16); ctx.lineTo(tx - 11, ty + 10); ctx.lineTo(tx + 11, ty + 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,154,61,0.85)';
      ctx.beginPath(); ctx.arc(tx + 4, ty - 4, 1.8, 0, 6.29); ctx.fill();
    }
  } else if (ch === 'h') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.moveTo(px + 8, py + T - 10); ctx.lineTo(px + T / 2, py + 14);
    ctx.lineTo(px + T - 8, py + T - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,130,0.35)';
    ctx.beginPath(); ctx.moveTo(px + T / 2, py + 14); ctx.lineTo(px + T / 2 - 9, py + 30);
    ctx.lineTo(px + T / 2 + 9, py + 30); ctx.closePath(); ctx.fill();
    text('▲', px + T - 11, py + 11, 11, 'rgba(255,210,120,0.9)', 'center', 700);
  } else if (ch === '#') {
    ctx.fillStyle = '#5d534b'; ctx.fillRect(px + 4, py + 8, T - 8, T - 14);
    ctx.fillStyle = '#6e6259';
    for (let rI = 0; rI < 3; rI++) for (let cI = 0; cI < 3; cI++)
      ctx.fillRect(px + 8 + cI * 17 + (rI % 2) * 6, py + 12 + rI * 15, 14, 11);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(px + 4, py + T - 8, T - 8, 4);
  } else if (ch === 'F') {
    ctx.fillStyle = '#7a6547'; ctx.fillRect(px + 10, py + 16, T - 20, T - 24);
    ctx.fillStyle = '#8c7552';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 12, py + 8, 8, 12);
    ctx.fillStyle = '#c9402e';
    ctx.beginPath(); ctx.moveTo(px + T / 2, py + 4); ctx.lineTo(px + T / 2 + 15, py + 9);
    ctx.lineTo(px + T / 2, py + 15); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + T / 2, py + 4); ctx.lineTo(px + T / 2, py + 22); ctx.stroke();
    text('✚', px + T / 2, py + 42, 15, '#ffe9b0', 'center', 800);
  } else if (ch === 'r') {
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(px, py + T / 2 - 9, T, 4); ctx.fillRect(px, py + T / 2 + 6, T, 4);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
}

// Vector portrait per class, drawn inside a tile-sized box at (cx, cy).
function drawUnitFigure(u, cx, cy, scale, g) {
  const c = CLASSES[u.cls];
  const s = scale || 1;
  const bob = Math.sin(g.time * 2.4 + u.bob) * 1.6 * s;
  ctx.save(); ctx.translate(cx, cy + bob); ctx.scale(s, s);
  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 24, 17, 5.5, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? '#ffd24b' : '#ff5a45'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, 24, 17, 5.5, 0, 0, 6.29); ctx.stroke();
  const flash = u.flash > 0;
  const main = flash ? '#ffffff' : c.color, dark = flash ? '#ffd9d0' : c.dark;
  // cloak / body
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(-13, 24); ctx.quadraticCurveTo(-15, -4, -6, -12);
  ctx.lineTo(6, -12); ctx.quadraticCurveTo(15, -4, 13, 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = main;
  ctx.beginPath(); ctx.moveTo(-9, 24); ctx.quadraticCurveTo(-10, -2, -4, -10);
  ctx.lineTo(4, -10); ctx.quadraticCurveTo(10, -2, 9, 24); ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = u.cls === 'wraith' ? '#dceef5' : '#e8b98d';
  ctx.beginPath(); ctx.arc(0, -17, 8, 0, 6.29); ctx.fill();
  // class gear
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (u.cls === 'knight' || u.cls === 'warlord') {
    ctx.fillStyle = flash ? '#fff' : '#c9ccd4';
    ctx.beginPath(); ctx.arc(0, -19, 9, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9, -20, 18, 4);
    ctx.fillStyle = u.cls === 'warlord' ? '#d43d2a' : '#c9402e';
    ctx.beginPath(); ctx.moveTo(0, -28); ctx.quadraticCurveTo(10, -26, 13, -18);
    ctx.quadraticCurveTo(6, -21, 0, -21); ctx.closePath(); ctx.fill();
    // shield + sword
    ctx.fillStyle = dark; rr(-20, -6, 13, 20, 4); ctx.fill();
    ctx.strokeStyle = '#ffd24b'; ctx.lineWidth = 1.6; rr(-20, -6, 13, 20, 4); ctx.stroke();
    text('✦', -13.5, 4, 11, '#ffd24b', 'center', 800);
    ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(21, -14); ctx.stroke();
    ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 9); ctx.lineTo(12, 4); ctx.stroke();
  } else if (u.cls === 'archer' || u.cls === 'skirm') {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(0, -19, 9.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-9, -19); ctx.lineTo(0, -31); ctx.lineTo(9, -19); ctx.closePath(); ctx.fill();
    if (u.cls === 'archer') {
      ctx.strokeStyle = '#a4713a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(13, -2, 15, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,230,0.8)'; ctx.lineWidth = 1.2;
      const bx = 13 + Math.cos(1.25) * 15, by = Math.sin(1.25) * 15;
      ctx.beginPath(); ctx.moveTo(bx, -by); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(24, -2); ctx.stroke();
    } else {
      ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(20, -8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(-19, -6); ctx.stroke();
    }
  } else if (u.cls === 'mage' || u.cls === 'hexer') {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(-11, -20); ctx.lineTo(2, -38); ctx.lineTo(11, -20); ctx.closePath(); ctx.fill();
    ctx.fillRect(-13, -22, 26, 4);
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(12, 22); ctx.lineTo(16, -20); ctx.stroke();
    const glow = 0.7 + 0.3 * Math.sin(g.time * 5 + u.bob);
    ctx.fillStyle = u.cls === 'mage' ? 'rgba(255,154,61,' + glow + ')' : 'rgba(190,140,255,' + glow + ')';
    ctx.beginPath(); ctx.arc(16.5, -24, 5.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(16.5, -24, 2.2, 0, 6.29); ctx.fill();
  } else if (u.cls === 'cleric') {
    ctx.fillStyle = '#f2ead6';
    ctx.beginPath(); ctx.arc(0, -19, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9.5, -20, 19, 5);
    ctx.strokeStyle = '#c9a84c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 20); ctx.lineTo(14, -16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -9); ctx.lineTo(20, -9); ctx.stroke();
    ctx.fillStyle = 'rgba(159,232,112,' + (0.55 + 0.3 * Math.sin(g.time * 4)) + ')';
    ctx.beginPath(); ctx.arc(14, -19, 4, 0, 6.29); ctx.fill();
  } else if (u.cls === 'brute') {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(-10, -22, 5, 0, 6.29); ctx.arc(10, -22, 5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-11, -24); ctx.quadraticCurveTo(-18, -32, -14, -36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -24); ctx.quadraticCurveTo(18, -32, 14, -36); ctx.stroke();
    ctx.strokeStyle = '#5e4630'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(12, 10); ctx.lineTo(22, -16); ctx.stroke();
    ctx.fillStyle = '#8a8f98'; ctx.beginPath(); ctx.arc(23, -19, 7, 0, 6.29); ctx.fill();
  } else if (u.cls === 'wraith') {
    ctx.fillStyle = 'rgba(190,225,240,0.85)';
    ctx.beginPath(); ctx.arc(0, -18, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#17303e';
    ctx.beginPath(); ctx.arc(-3.5, -17, 2, 0, 6.29); ctx.arc(3.5, -17, 2, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(200,235,250,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(11, 2); ctx.lineTo(21, -12); ctx.stroke();
  }
  if (u.guard > 0) {
    ctx.strokeStyle = 'rgba(255,210,75,0.85)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, -2, 24, 0, 6.29); ctx.stroke();
  }
  ctx.restore();
}

function drawUnit(g, u) {
  const cx = tilePx(u.px) + AB.TILE / 2, cy = tilePy(u.py) + AB.TILE / 2 + 4;
  const dim = u.side === 'hero' && u.acted && g.phase === 'player';
  ctx.save(); if (dim) ctx.globalAlpha = 0.55;
  drawUnitFigure(u, cx, cy, 1, g);
  ctx.restore();
  // HP bar
  const bw = 46, bx = cx - bw / 2, by = tilePy(u.py) + 3;
  ctx.fillStyle = 'rgba(10,8,6,0.75)'; rr(bx - 1, by - 1, bw + 2, 8, 3); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7fc46a' : frac > 0.25 ? '#e8b34b' : '#e05252';
  if (frac > 0) { rr(bx, by, bw * frac, 6, 3); ctx.fill(); }
  text(u.hp + '', cx, by + 3.5, 9.5, '#fff', 'center', 800);
  if (u.cd > 0 && u.side === 'hero') text('✦' + u.cd, cx + 26, by + 3, 10, '#cbb8ff', 'center', 800);
}

function drawBoard(g, ui) {
  // frame
  ctx.fillStyle = '#241a12';
  rr(AB.OX - 10, AB.OY - 10, AB.COLS * AB.TILE + 20, AB.ROWS * AB.TILE + 20, 12); ctx.fill();
  ctx.strokeStyle = '#8a6a3d'; ctx.lineWidth = 2;
  rr(AB.OX - 10, AB.OY - 10, AB.COLS * AB.TILE + 20, AB.ROWS * AB.TILE + 20, 12); ctx.stroke();
  for (let y = 0; y < AB.ROWS; y++) for (let x = 0; x < AB.COLS; x++) drawTerrainTile(g, x, y);

  // reachable overlay
  if (g.selected && g.phase === 'player' && !ui.abilityMode) {
    for (const node of g.reachable.values()) {
      if (!node.stop || (node.x === g.selected.x && node.y === g.selected.y)) continue;
      ctx.fillStyle = 'rgba(110,180,255,0.30)';
      ctx.fillRect(tilePx(node.x) + 2, tilePy(node.y) + 2, AB.TILE - 4, AB.TILE - 4);
      ctx.strokeStyle = 'rgba(160,210,255,0.55)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(tilePx(node.x) + 2.5, tilePy(node.y) + 2.5, AB.TILE - 5, AB.TILE - 5);
    }
    // attackable foes pulse red
    for (const f of g.attackTargets(g.selected)) {
      const pulse = 0.35 + 0.2 * Math.sin(g.time * 6);
      ctx.fillStyle = 'rgba(255,70,50,' + pulse + ')';
      ctx.fillRect(tilePx(f.x) + 2, tilePy(f.y) + 2, AB.TILE - 4, AB.TILE - 4);
      text('⚔', tilePx(f.x) + AB.TILE - 12, tilePy(f.y) + 13, 15, '#fff', 'center', 800);
    }
    // path preview to hover
    if (g.hover && g.reachable.has(g.hover.x + ',' + g.hover.y)) {
      const path = g.pathTo(g.selected, g.hover.x, g.hover.y);
      if (path) {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3.4; ctx.setLineDash([2, 7]);
        ctx.lineCap = 'round'; ctx.beginPath();
        path.forEach((p, i) => {
          const cx = tilePx(p.x) + 32, cy = tilePy(p.y) + 32;
          if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
        });
        ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // selected ring
    const s = g.selected;
    ctx.strokeStyle = '#ffd24b'; ctx.lineWidth = 3;
    rr(tilePx(s.x) + 2, tilePy(s.y) + 2, AB.TILE - 4, AB.TILE - 4, 8); ctx.stroke();
  }
  if (ui.abilityMode && g.hover) {
    // 3x3 nova / mend target preview
    const r = ui.abilityMode === 'nova' ? 1 : 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = g.hover.x + dx, y = g.hover.y + dy;
      if (!inBoard(x, y)) continue;
      ctx.fillStyle = ui.abilityMode === 'nova' ? 'rgba(255,140,50,0.45)' : 'rgba(120,255,140,0.4)';
      ctx.fillRect(tilePx(x) + 2, tilePy(y) + 2, AB.TILE - 4, AB.TILE - 4);
    }
  }
  if (g.hover && inBoard(g.hover.x, g.hover.y)) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
    rr(tilePx(g.hover.x) + 1.5, tilePy(g.hover.y) + 1.5, AB.TILE - 3, AB.TILE - 3, 7); ctx.stroke();
  }
  const sorted = g.units.filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(g, u);
  // particles + floaters
  for (const p of g.particles) {
    ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(tilePx(p.x), tilePy(p.y), p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of g.floaters) {
    const a = 1 - f.t / 1.25;
    ctx.globalAlpha = a;
    const fx = tilePx(f.x) + 32, fy = tilePy(f.y) + 18 - f.t * 44;
    ctx.font = '800 ' + (f.big ? 24 : 18) + 'px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,10,5,0.85)';
    ctx.strokeText(f.text, fx, fy); ctx.fillStyle = f.color; ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
}

function button(x, y, w, h, label, opts) {
  opts = opts || {};
  ctx.fillStyle = opts.disabled ? '#3a322a' : opts.hot ? '#a33b24' : '#4d3a24';
  rr(x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = opts.disabled ? '#574c40' : '#c9a84c'; ctx.lineWidth = 1.8;
  rr(x, y, w, h, 9); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 16, opts.disabled ? '#8d8172' : '#ffe9b0', 'center', 800);
  return { x, y, w, h, id: opts.id };
}

function drawPanel(g, ui) {
  const x = PANEL_X, w = PANEL_W;
  ctx.fillStyle = 'rgba(32,23,16,0.92)'; rr(x, AB.OY - 10, w, AB.ROWS * AB.TILE + 20, 12); ctx.fill();
  ctx.strokeStyle = '#8a6a3d'; ctx.lineWidth = 2; rr(x, AB.OY - 10, w, AB.ROWS * AB.TILE + 20, 12); ctx.stroke();
  let y = AB.OY + 16;
  text(SCENARIOS[g.scenario].title.toUpperCase(), x + 18, y, 17, '#ffd24b', 'left', 800); y += 24;
  text('Round ' + g.round + '  ·  Score ' + g.score + '  ·  Foes left ' + g.foes().length, x + 18, y, 14.5, '#e8dcc0', 'left', 600); y += 16;
  // turn order strip
  y += 14;
  text('TURN ORDER', x + 18, y, 11.5, '#b39b72', 'left', 800); y += 20;
  const order = [...g.heroes(), ...g.foes()];
  order.forEach((u, i) => {
    const bx = x + 18 + i * 44;
    const done = u.side === 'hero' ? u.acted : g.phase === 'player';
    ctx.fillStyle = g.selected === u ? '#6e5226' : 'rgba(255,255,255,0.06)';
    rr(bx, y - 17, 40, 40, 8); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? '#ffd24b' : '#ff5a45'; ctx.lineWidth = 1.6;
    rr(bx, y - 17, 40, 40, 8); ctx.stroke();
    ctx.save(); if (done && g.phase === 'player') ctx.globalAlpha = 0.4;
    drawUnitFigure(u, bx + 20, y + 8, 0.52, g);
    ctx.restore();
    text(u.hp + '', bx + 20, y + 31, 10, '#fff', 'center', 800);
  });
  y += 52;
  // selected / hovered unit card
  const focus = g.selected || (g.hover && g.unitAt(g.hover.x, g.hover.y));
  if (focus) {
    const c = CLASSES[focus.cls];
    ctx.fillStyle = 'rgba(255,255,255,0.055)'; rr(x + 14, y, w - 28, 118, 10); ctx.fill();
    drawUnitFigure(focus, x + 48, y + 52, 0.95, g);
    text(focus.name, x + 86, y + 22, 18, '#fff3d6', 'left', 800);
    text(c.label + (focus.side === 'hero' ? '  ·  your watch' : '  ·  enemy'), x + 86, y + 44, 13, '#cbb98f', 'left', 600);
    const [lo, hi] = g.effectiveRange(focus);
    text('HP ' + focus.hp + '/' + focus.maxHp + '   ATK ' + focus.atk + '   DEF ' + (focus.def + (focus.guard > 0 ? 6 : 0)) +
         '   MOV ' + focus.move + '   RNG ' + lo + (hi > lo ? '–' + hi : ''),
         x + 86, y + 66, 14.5, '#e8dcc0', 'left', 700);
    const terr = g.terrainAt(focus.x, focus.y);
    text('On ' + terr.name + (terr.def ? '  (cover +' + terr.def + ')' : '') +
         (terr.atk ? '  (high ground +' + terr.atk + ' ATK)' : '') +
         (terr.heal ? '  (heals ' + terr.heal + '/round)' : ''),
         x + 86, y + 88, 13, '#a8c69a', 'left', 600);
    if (c.ability) text('✦ ' + c.ability + (focus.cd > 0 ? '  — ready in ' + focus.cd + ' round(s)' : '  — READY (Q)'),
                        x + 86, y + 108, 13, focus.cd > 0 ? '#9a8c66' : '#cbb8ff', 'left', 700);
    y += 130;
  } else if (g.hover && inBoard(g.hover.x, g.hover.y)) {
    const terr = g.terrainAt(g.hover.x, g.hover.y);
    ctx.fillStyle = 'rgba(255,255,255,0.055)'; rr(x + 14, y, w - 28, 62, 10); ctx.fill();
    text(terr.name, x + 30, y + 20, 16, '#fff3d6', 'left', 800);
    text(isFinite(terr.cost) ? 'Move cost ' + terr.cost + (terr.def ? ' · cover +' + terr.def : '') +
         (terr.atk ? ' · +' + terr.atk + ' ATK, archers +1 range' : '') + (terr.heal ? ' · heals ' + terr.heal : '')
         : 'Impassable' + (terr.los ? ' · blocks arrows & spells' : ''),
         x + 30, y + 44, 13.5, '#cbb98f', 'left', 600);
    y += 74;
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; rr(x + 14, y, w - 28, 62, 10); ctx.fill();
    text(g.phase === 'player' ? 'Select a hero — blue tiles are their move,' : 'Enemy phase…',
         x + 30, y + 20, 14.5, '#e8dcc0', 'left', 600);
    text(g.phase === 'player' ? 'red foes can be attacked. Q = ability.' : 'Hold the line, watchman.',
         x + 30, y + 42, 14.5, '#cbb98f', 'left', 600);
    y += 74;
  }
  // forecast
  if (g.forecast && g.selected) {
    const f = g.forecast, a = g.selected, d = ui.forecastTarget;
    ctx.fillStyle = 'rgba(120,40,25,0.35)'; rr(x + 14, y, w - 28, 76, 10); ctx.fill();
    ctx.strokeStyle = '#e06a4e'; ctx.lineWidth = 1.6; rr(x + 14, y, w - 28, 76, 10); ctx.stroke();
    text('⚔ ' + a.name + ' → ' + d.name, x + 30, y + 18, 15, '#ffd9c9', 'left', 800);
    text('Deals ' + f.att.dmg + ' dmg · ' + f.att.hit + '% hit · 10% crit' + (f.lethal ? ' · LETHAL' : ''),
         x + 30, y + 40, 14, '#fff', 'left', 700);
    text(f.def ? 'Counter: ' + f.def.dmg + ' dmg · ' + f.def.hit + '% hit' : 'No counterattack',
         x + 30, y + 60, 14, f.def ? '#ffb59d' : '#a8c69a', 'left', 700);
    y += 88;
  }
  // action buttons
  ui.buttons = [];
  const sel = g.selected;
  const canAbility = sel && sel.side === 'hero' && !sel.acted && sel.cd === 0 && g.phase === 'player';
  if (g.phase === 'player') {
    ui.buttons.push(button(x + 14, y, (w - 40) / 2, 42,
      sel && CLASSES[sel.cls].ability ? '✦ ' + CLASSES[sel.cls].ability + ' (Q)' : '✦ Ability (Q)',
      { id: 'ability', disabled: !canAbility, size: 14.5 }));
    ui.buttons.push(button(x + 26 + (w - 40) / 2, y, (w - 40) / 2, 42, 'Wait (W)',
      { id: 'wait', disabled: !sel || sel.acted, size: 15 }));
    y += 52;
    ui.buttons.push(button(x + 14, y, (w - 40) / 2, 42, '↩ Undo move (U)',
      { id: 'undo', disabled: !g.undoStack, size: 14.5 }));
    ui.buttons.push(button(x + 26 + (w - 40) / 2, y, (w - 40) / 2, 42, 'END TURN ⏭ (E)',
      { id: 'end', hot: true, size: 15.5 }));
    y += 56;
  }
  // log
  text('BATTLE LOG', x + 18, y + 4, 11.5, '#b39b72', 'left', 800); y += 22;
  for (const line of g.log.slice(0, 4)) {
    text('· ' + line, x + 18, y, 13, '#d8c9a8', 'left', 500); y += 19;
  }
}

function drawHeader(g) {
  text('ASHEN BANNER', AB.OX, 38, 30, '#ffd24b', 'left', 800, 'Georgia, "Times New Roman", serif');
  text('turn-based tactics of the last watch', AB.OX + 252, 40, 15, '#cbb98f', 'left', 600, 'Georgia, serif');
  const phaseLabel = { player: 'YOUR MOVE', enemy: 'ENEMY PHASE', title: '', brief: '', victory: 'VICTORY', defeat: 'DEFEAT', campaign: 'THE BANNER FLIES' }[g.phase];
  if (phaseLabel) text(phaseLabel, AB.W - 24, 38, 19, g.phase === 'enemy' ? '#ff8a70' : '#9fe870', 'right', 800);
  text('Click hero → blue tile to move → red foe to attack · Q ability · E end turn · U undo · M mute · R restart',
       AB.OX, AB.H - 26, 13.5, '#9a8c72', 'left', 500);
}

function drawBanner(g) {
  if (!g.banner) return;
  const t = g.banner.t;
  const a = t < 0.18 ? t / 0.18 : t > 1.25 ? Math.max(0, (1.6 - t) / 0.35) : 1;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(16,10,6,0.78)';
  const bw = 560, bx = (AB.OX + AB.COLS * AB.TILE / 2) - bw / 2, by = AB.OY + AB.ROWS * AB.TILE / 2 - 52;
  rr(bx, by, bw, 104, 14); ctx.fill();
  ctx.strokeStyle = '#c9a84c'; ctx.lineWidth = 2; rr(bx, by, bw, 104, 14); ctx.stroke();
  text(g.banner.text, bx + bw / 2, by + 36, 36, '#ffd24b', 'center', 800, 'Georgia, serif');
  text(g.banner.sub, bx + bw / 2, by + 74, 16, '#e8dcc0', 'center', 600);
  ctx.globalAlpha = 1;
}

function drawTitle(g, ui) {
  drawBoard(g, ui);
  ctx.fillStyle = 'rgba(12,8,5,0.72)'; ctx.fillRect(0, 0, AB.W, AB.H);
  // banner pole + flag
  const cx = AB.W / 2;
  ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 360, 470); ctx.lineTo(cx - 360, 120); ctx.stroke();
  const wave = Math.sin(g.time * 2.6) * 7;
  ctx.fillStyle = '#a33b24';
  ctx.beginPath(); ctx.moveTo(cx - 360, 126);
  ctx.quadraticCurveTo(cx - 280, 108 + wave, cx - 198, 132 + wave);
  ctx.quadraticCurveTo(cx - 278, 162 + wave, cx - 360, 186);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd24b'; ctx.lineWidth = 2.4; ctx.stroke();
  text('✦', cx - 288, 148 + wave * 0.6, 30, '#ffd24b', 'center', 800);
  text('ASHEN BANNER', cx + 60, 205, 76, '#ffd24b', 'center', 800, 'Georgia, "Times New Roman", serif');
  text('Turn-based tactics of the last watch', cx + 60, 262, 24, '#e8dcc0', 'center', 600, 'Georgia, serif');
  text('Four heroes. Three battlefields. One stolen banner to take back.', cx + 60, 302, 17, '#cbb98f', 'center', 500);
  const heroes = g.units.filter((u) => u.side === 'hero');
  heroes.forEach((u, i) => {
    const hx = cx - 240 + i * 160;
    drawUnitFigure(u, hx, 412, 1.5, g);
    text(u.name, hx, 472, 15, '#fff3d6', 'center', 800);
    text(CLASSES[u.cls].label, hx, 494, 13, '#cbb98f', 'center', 600);
  });
  ui.buttons = [button(cx - 170, 540, 340, 58, '⚔  BEGIN THE WATCH  (Enter)', { id: 'start', hot: true, size: 19 })];
  text('Grid tactics · terrain cover & high ground · counterattacks · abilities · a foe AI that hunts your wounded',
       cx, 640, 14.5, '#9a8c72', 'center', 500);
}

function drawBrief(g, ui) {
  drawBoard(g, ui); drawPanel(g, ui); drawHeader(g);
  ctx.fillStyle = 'rgba(12,8,5,0.66)'; ctx.fillRect(0, 0, AB.W, AB.H);
  const s = SCENARIOS[g.scenario];
  const bw = 720, bx = AB.W / 2 - bw / 2, by = 196;
  ctx.fillStyle = 'rgba(36,26,17,0.97)'; rr(bx, by, bw, 300, 16); ctx.fill();
  ctx.strokeStyle = '#c9a84c'; ctx.lineWidth = 2.4; rr(bx, by, bw, 300, 16); ctx.stroke();
  text(s.title, AB.W / 2, by + 52, 36, '#ffd24b', 'center', 800, 'Georgia, serif');
  // wrap brief
  const words = s.brief.split(' '); let line = '', ly = by + 104;
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  for (const w of words) {
    if (ctx.measureText(line + w).width > bw - 110) { text(line.trim(), AB.W / 2, ly, 18, '#e8dcc0', 'center', 600); line = ''; ly += 27; }
    line += w + ' ';
  }
  text(line.trim(), AB.W / 2, ly, 18, '#e8dcc0', 'center', 600);
  text('Objective: ' + s.objective, AB.W / 2, ly + 44, 17, '#9fe870', 'center', 800);
  text(g.foes().length + ' foes await · forest = cover · hill = +ATK · fort heals · walls block arrows',
       AB.W / 2, ly + 76, 14.5, '#cbb98f', 'center', 500);
  ui.buttons = [button(AB.W / 2 - 150, by + 228, 300, 52, 'TO BATTLE  (Enter)', { id: 'battle', hot: true, size: 18 })];
}

function drawEnd(g, ui) {
  drawBoard(g, ui); drawPanel(g, ui); drawHeader(g);
  ctx.fillStyle = 'rgba(12,8,5,0.68)'; ctx.fillRect(0, 0, AB.W, AB.H);
  const cx = AB.W / 2;
  const win = g.phase === 'victory' || g.phase === 'campaign';
  text(win ? (g.phase === 'campaign' ? 'THE BANNER FLIES AGAIN' : 'VICTORY') : 'THE WATCH FALLS',
       cx, 232, 58, win ? '#ffd24b' : '#ff8a70', 'center', 800, 'Georgia, serif');
  text(win ? (g.phase === 'campaign'
        ? 'The Cinder Warlord is broken and your banner rises over Ember Hill. The last watch endures.'
        : SCENARIOS[g.scenario].title + ' is won in ' + g.round + ' round(s).')
      : 'Ash takes the field… but the watch can be sworn again.',
       cx, 292, 18, '#e8dcc0', 'center', 600);
  const survivors = g.heroes();
  survivors.forEach((u, i) => {
    const hx = cx - (survivors.length - 1) * 80 + i * 160;
    drawUnitFigure(u, hx, 392, 1.45, g);
    text(u.name, hx, 450, 15, '#fff3d6', 'center', 800);
    text('HP ' + u.hp + '/' + u.maxHp, hx, 472, 13, '#9fe870', 'center', 700);
  });
  text('Score ' + g.score + '   ·   Foes felled ' + g.kills + '   ·   Rounds ' + g.round,
       cx, 522, 19, '#ffd24b', 'center', 800);
  const label = g.phase === 'campaign' ? 'PLAY AGAIN  (Enter)'
    : win ? 'NEXT BATTLE  (Enter)' : 'TRY AGAIN  (Enter)';
  ui.buttons = [button(cx - 170, 556, 340, 56, label, { id: 'next', hot: true, size: 18 })];
}

function render(g, ui) {
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  drawBackground(g);
  if (g.phase === 'title') drawTitle(g, ui);
  else if (g.phase === 'brief') drawBrief(g, ui);
  else if (g.phase === 'victory' || g.phase === 'defeat' || g.phase === 'campaign') drawEnd(g, ui);
  else {
    drawHeader(g);
    drawBoard(g, ui);
    drawPanel(g, ui);
    drawBanner(g);
  }
  ctx.restore();
}
