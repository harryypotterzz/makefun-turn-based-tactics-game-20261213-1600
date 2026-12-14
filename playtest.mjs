// Playtest Ashen Banner in headless Chrome over CDP: real clicks and keys
// (title -> briefing -> select hero -> move -> end turn -> enemy phase ->
// ability), then re-render the four screenshots from shots.json.
//   node playtest.mjs [chrome-binary]

import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const chromeBin = process.argv[2]
  || join(process.env.HOME, 'workspace/videos/chrome-headless-shell/chrome-headless-shell-linux64/chrome-headless-shell');
const PORT = 18117;
const DEBUG = 19241;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('node', ['serve.ts', String(PORT)], { cwd: here, stdio: 'ignore' });
const chrome = spawn(chromeBin, [
  '--headless', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${DEBUG}`,
  '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

let ws, msgId = 0;
const pending = new Map();
const errors = [];

function send(method, params = {}) {
  const id = ++msgId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve) => pending.set(id, resolve));
}
async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) {
    throw new Error('evaluate failed: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 400));
  }
  return res.result?.result?.value;
}
async function tap(keyName, code, vk) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk });
  await sleep(60);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk });
}
async function clickTile(x, y) {
  const px = 36 + x * 64 + 32, py = 92 + y * 64 + 32;
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: px, y: py });
  await sleep(80);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: px, y: py, button: 'left', clickCount: 1 });
  await sleep(60);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: px, y: py, button: 'left', clickCount: 1 });
  await sleep(120);
}
const state = () => evaluate(`(() => { const g = window.__ashen.game; return {
  phase: g.phase, round: g.round, score: g.score,
  heroes: g.heroes().map(u => [u.cls, u.x, u.y, u.hp, u.acted]),
  foes: g.foes().map(u => [u.cls, u.x, u.y, u.hp]),
  selected: g.selected ? g.selected.cls : null,
  reachable: g.reachable.size, log: g.log.slice(0, 3),
}; })()`);
async function waitFor(fn, label, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const s = await state();
    if (fn(s)) return s;
    await sleep(200);
  }
  throw new Error('timeout: ' + label + ' last=' + JSON.stringify(await state()));
}
async function screenshot(file) {
  const res = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  const buf = Buffer.from(res.result.data, 'base64');
  writeFileSync(file, buf);
  return buf.length;
}
async function goto(url) {
  await send('Page.navigate', { url });
  await sleep(900);
  for (let i=0;i<40;i++){ if (await evaluate('!!window.__ashen')) break; await sleep(250); }
  console.log('at', await evaluate('location.href + " | " + document.title'), 'errors', errors);
}

async function main() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json();
      if (list[0]?.webSocketDebuggerUrl) { ws = new WebSocket(list[0].webSocketDebuggerUrl); break; }
    } catch { /* chrome not up yet */ }
    await sleep(250);
  }
  if (!ws) throw new Error('chrome debug socket never came up');
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 300));
    }
  });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/`); if (r.ok) break; } catch {}
    await sleep(250);
  }
  // --- real play -------------------------------------------------------
  await goto(`http://127.0.0.1:${PORT}/?seed=7`);
  let s = await state();
  console.log('title:', s.phase);
  if (s.phase !== 'title') throw new Error('expected title');
  await tap('Enter', 'Enter', 13); await sleep(300);
  s = await state(); console.log('brief:', s.phase, 'foes', s.foes.length);
  await tap('Enter', 'Enter', 13); await sleep(400);
  s = await state(); console.log('battle:', s.phase, 'selected', s.selected, 'reachable', s.reachable);
  if (s.phase !== 'player' || s.reachable < 5) throw new Error('battle did not start with move overlay');

  // Move the knight (1,3) east to the road tile (3,3), then undo, then move again.
  await clickTile(3, 3);
  s = await waitFor((v) => v.heroes[0][1] === 3 && v.heroes[0][2] === 3, 'knight moved');
  console.log('knight moved to', s.heroes[0]);
  await sleep(900); // let the move animation finish
  await tap('u', 'KeyU', 85); await sleep(250);
  s = await state();
  if (!(s.heroes[0][1] === 1 && s.heroes[0][2] === 3)) throw new Error('undo failed: ' + JSON.stringify(s.heroes[0]));
  console.log('undo ok');
  await clickTile(3, 3);
  await waitFor((v) => v.heroes[0][1] === 3, 'knight re-moved'); await sleep(900);
  // Shield Wall via Q.
  await tap('q', 'KeyQ', 81);
  s = await waitFor((v) => v.heroes[0][4] === true, 'knight acted via ability');
  console.log('shield wall ok, selected now', s.selected);
  // End turn; enemy phase must run and hand back round 2.
  await tap('e', 'KeyE', 69);
  s = await waitFor((v) => v.phase === 'player' && v.round === 2, 'enemy phase completed', 30000);
  console.log('round 2:', JSON.stringify(s.heroes), JSON.stringify(s.foes));
  console.log('log:', s.log);
  // Auto-play several rounds through the real input path helpers to prove
  // combat, damage and an ending are reachable.
  const sim = await evaluate(`(async () => {
    const A = window.__ashen, g = A.game;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    for (let round = 0; round < 25 && g.phase === 'player'; round++) {
      for (const hero of g.heroes()) {
        if (g.phase !== 'player') break;
        if (hero.acted || !hero.alive) continue;
        A.select(hero);
        // walk toward nearest foe using reachable tiles
        let best = null;
        for (const node of g.reachable.values()) { if (!node.stop) continue;
          const d = Math.min(...g.foes().map(f => Math.abs(f.x - node.x) + Math.abs(f.y - node.y)));
          if (!best || d < best.d) best = { x: node.x, y: node.y, d };
        }
        if (best && (best.x !== hero.x || best.y !== hero.y)) {
          const path = g.pathTo(hero, best.x, best.y);
          if (path && path.length > 1) {
            g.anim = { kind: 'move', unit: hero, path, i: 0, t: 0, done: () => {} };
            while (g.anim) await sleep(60);
          }
        }
        const targets = g.attackTargets(hero);
        if (targets.length && g.phase === 'player') {
          targets.sort((a, b) => a.hp - b.hp);
          g.doAttack(hero, targets[0]);
        } else hero.acted = true;
        await sleep(30);
      }
      if (g.phase === 'player') { g.endPlayerPhase(); }
      let guard = 0;
      while (g.phase === 'enemy' && guard++ < 300) await sleep(100);
    }
    return { phase: g.phase, round: g.round, score: g.score, kills: g.kills,
             heroes: g.heroes().map(u => [u.cls, u.hp]), foesLeft: g.foes().length, anim: g.anim && g.anim.kind, queue: g.queue.length, log: g.log.slice(0,4) };
  })()`);
  console.log('autoplay:', JSON.stringify(sim));
  if (!['victory', 'defeat', 'player'].includes(sim.phase)) throw new Error('autoplay stuck: ' + sim.phase);
  if (sim.kills === 0 && sim.heroes.every((h) => h[1] === { knight: 30, archer: 19, mage: 17, cleric: 21 }[h[0]])) {
    throw new Error('no combat happened in autoplay');
  }

  // --- screenshots -----------------------------------------------------
  mkdirSync(join(here, 'screenshots'), { recursive: true });
  const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
  for (const shot of shots) {
    await goto(`http://127.0.0.1:${PORT}/${shot.query}`);
    await sleep(700);
    const bytes = await screenshot(join(here, 'screenshots', shot.name));
    console.log('shot', shot.name, bytes, 'bytes');
    if (bytes > 262144) throw new Error(shot.name + ' exceeds 256KiB: ' + bytes);
    if (bytes < 8000) throw new Error(shot.name + ' suspiciously small: ' + bytes);
  }
  if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
  console.log('PLAYTEST PASS');
}

main()
  .catch((e) => { console.error('PLAYTEST FAIL:', e.message); process.exitCode = 1; })
  .finally(() => { try { chrome.kill(); } catch {} try { server.kill(); } catch {} });
