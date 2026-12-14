[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/harryypotterzz/makefun-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/harryypotterzz/makefun-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# ⚔️ Ashen Banner — turn-based tactics of the last watch

Four heroes hold the last watch against the ash-raiders who stole their
banner. Three hand-built battlefields — a river ford at dusk, the ruined
Ninth Watch, and Ember Hill itself — fought on an 11×8 grid where terrain
is a weapon: Cinderwood gives cover, Ember Hills grant high ground, ruined
walls block arrows and spells, and the Watch Fort mends whoever holds it.

Every fight is readable before you commit: select a hero and their move
range floods blue with a dotted path preview, attackable foes pulse red,
and hovering one shows the full forecast — damage, hit chance, crit, and
the counterattack coming back at you. Then the enemy phase answers: an AI
that scores every reachable tile, secures kills, finishes your wounded,
hunts your cleric and mage, respects counterattacks, and can be taunted
onto your knight's Shield Wall.

## How to play

| Input | Action |
| --- | --- |
| **Click hero** | Select — blue tiles are their move (terrain costs apply), red foes can be attacked |
| **Click blue tile** | Move there (path preview follows your cursor) |
| **Click red foe** | Attack — forecast panel shows damage / hit% / counter first |
| **Q** | Ability: Knight's Shield Wall (+6 DEF, taunt), Archer's Volley (all foes in range), Pyromancer's Cinder Nova (3×3 blast), Cleric's Mend (+12 HP) |
| **W** | Wait · **U** undo last move · **Tab** next ready hero |
| **E** | End turn — the enemy phase plays out unit by unit |
| **Enter** | Advance title / briefing / victory screens · **R** restart battle · **M** mute |

## The watch

- **Ser Bran, Knight** — 32 HP armoured anchor, range 1, Shield Wall taunt.
- **Wren, Archer** — range 2–3 (4 from a hill), Volley clears a treeline.
- **Sella, Pyromancer** — range 1–2, fragile, Cinder Nova scorches 3×3.
- **Brother Ansel, Cleric** — Mend keeps the line standing.

Against them: fast Skirmishers, a 30 HP Ash Brute, ranged Hexers,
wall-phasing Wraiths, and finally the 42 HP Cinder Warlord under your own
stolen banner.

## Systems

- Dijkstra movement over terrain costs; allies pass through, foes block.
- Hit chance vs terrain cover, 10% criticals (×1.6), counterattacks when
  the defender's range and line of sight allow.
- Turn-order strip with live HP, battle log, floating damage, particles,
  screen shake, drifting embers, and a fully procedural WebAudio score —
  no assets, no network, no build step.
- Score for kills, surviving HP and fast victories across the campaign.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
node playtest.mjs    # headless-Chrome playtest + screenshot re-render
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # dossier hand-in
```

Static files under `game/` play offline in desktop Chrome from any static
server. Screenshots in `screenshots/` are real renders of the game's own
code (`?shot=cover|battle|nova|victory&seed=7`).

MIT licensed. Original idea, names, art and sounds.
