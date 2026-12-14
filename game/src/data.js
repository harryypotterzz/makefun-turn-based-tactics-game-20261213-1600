// Ashen Banner — static data: terrain, unit classes, scenarios.
// Original names, art direction and numbers; no commercial game is copied.
'use strict';

const AB = {
  COLS: 11, ROWS: 8, TILE: 64, OX: 36, OY: 92,
  W: 1280, H: 720,
};

// Terrain: move cost (Infinity = impassable), defence bonus (hit% taken
// reduced), attack bonus, blocks line of sight for ranged attacks.
const TERRAIN = {
  '.': { name: 'Ashfield', cost: 1, def: 0,  atk: 0, los: false, heal: 0 },
  'f': { name: 'Cinderwood', cost: 2, def: 20, atk: 0, los: false, heal: 0 },
  'h': { name: 'Ember Hill', cost: 2, def: 10, atk: 2, los: false, heal: 0 },
  'w': { name: 'Blackwater', cost: Infinity, def: 0, atk: 0, los: false, heal: 0 },
  '#': { name: 'Ruined Wall', cost: Infinity, def: 0, atk: 0, los: true, heal: 0 },
  'F': { name: 'Watch Fort', cost: 1, def: 25, atk: 0, los: false, heal: 4 },
  'r': { name: 'Old Road', cost: 1, def: 0, atk: 0, los: false, heal: 0 },
};

// Unit classes. range is [min, max] in Manhattan tiles.
const CLASSES = {
  knight:  { label: 'Knight',  hp: 32, move: 4, atk: 11, def: 4, hit: 88, range: [1, 1],
             ability: 'Shield Wall', abilityCd: 3, color: '#e8b34b', dark: '#8a5a1d',
             blurb: 'Armoured anchor of the line. Shield Wall: +6 DEF, taunts nearby foes.' },
  archer:  { label: 'Archer',  hp: 20, move: 4, atk: 9,  def: 1, hit: 90, range: [2, 3],
             ability: 'Volley', abilityCd: 3, color: '#7fc46a', dark: '#3c6b2e',
             blurb: 'Longbow from the treeline. Volley hits every foe in range at 70%.' },
  mage:    { label: 'Pyromancer', hp: 18, move: 3, atk: 12, def: 0, hit: 84, range: [1, 2],
             ability: 'Cinder Nova', abilityCd: 4, color: '#e06a4e', dark: '#8c3520',
             blurb: 'Fragile, devastating. Cinder Nova scorches a 3x3 patch of ground.' },
  cleric:  { label: 'Cleric',  hp: 21, move: 4, atk: 5,  def: 2, hit: 86, range: [1, 2],
             ability: 'Mend', abilityCd: 2, color: '#e9e2cf', dark: '#9a8c66',
             blurb: 'Keeps the watch alive. Mend restores 12 HP to an ally in range.' },
  brute:   { label: 'Ash Brute', hp: 30, move: 3, atk: 11, def: 2, hit: 80, range: [1, 1],
             color: '#b0483e', dark: '#5e211b', blurb: 'A mountain of cinder and spite.' },
  skirm:   { label: 'Skirmisher', hp: 20, move: 5, atk: 8, def: 1, hit: 88, range: [1, 1],
             color: '#c97b4a', dark: '#6e3d1e', blurb: 'Fast knives in the smoke.' },
  hexer:   { label: 'Hexer', hp: 18, move: 3, atk: 9, def: 0, hit: 84, range: [1, 2],
             color: '#9a6ac9', dark: '#4e2e73', blurb: 'Curses that melt armour.' },
  wraith:  { label: 'Wraith', hp: 16, move: 5, atk: 9, def: 0, hit: 92, range: [1, 1],
             color: '#8fb8c9', dark: '#3d5a6b', blurb: 'It was a watchman once. It remembers the way in.' },
  warlord: { label: 'Cinder Warlord', hp: 42, move: 4, atk: 13, def: 4, hit: 86, range: [1, 1],
             color: '#d43d2a', dark: '#631a10', blurb: 'The banner he carries is yours. Take it back.' },
};

// Three scenarios. Map rows use TERRAIN keys; units are [class, x, y, name].
const SCENARIOS = [
  {
    title: 'I. The Ford at Dusk',
    brief: 'Ash-raiders hold the far bank. Cross the ford, use the Cinderwood, and break them before dark.',
    objective: 'Defeat every raider',
    map: [
      '..f....f...',
      '.ff..w...h.',
      '....ww..ff.',
      'rr..ww.....',
      'rr..ww..F..',
      '....ww.....',
      '.h..ww..f..',
      '....w...ff.',
    ],
    heroes: [['knight', 1, 3, 'Ser Bran'], ['archer', 0, 2, 'Wren'], ['mage', 0, 5, 'Sella'], ['cleric', 1, 4, 'Brother Ansel']],
    foes: [['skirm', 8, 2, 'Raider'], ['brute', 9, 4, 'Ash Brute'], ['skirm', 8, 5, 'Raider'], ['hexer', 10, 3, 'Hexer']],
  },
  {
    title: 'II. Ruins of the Ninth Watch',
    brief: 'Wraiths nest in the old watchtower ruins. Walls block arrows — flank through the breach.',
    objective: 'Defeat every wraith and raider',
    map: [
      '.f..##.....',
      '....#..f.h.',
      '..f.#......',
      '....##..F..',
      '.h......f..',
      '....#......',
      '.f..#..f...',
      '....##.....',
    ],
    heroes: [['knight', 1, 3, 'Ser Bran'], ['archer', 0, 1, 'Wren'], ['mage', 0, 6, 'Sella'], ['cleric', 1, 4, 'Brother Ansel']],
    foes: [['wraith', 8, 1, 'Wraith'], ['wraith', 9, 6, 'Wraith'], ['hexer', 10, 3, 'Hexer'],
           ['skirm', 7, 4, 'Raider'], ['brute', 9, 4, 'Ash Brute']],
  },
  {
    title: 'III. The Banner Returned',
    brief: 'The Cinder Warlord plants your stolen banner on Ember Hill. Take it back — whatever it costs.',
    objective: 'Defeat the Cinder Warlord and his guard',
    map: [
      '..f...hh...',
      '.ff..hhh.f.',
      '.....h.....',
      'rr...F...f.',
      'rr.........',
      '....ww..f..',
      '.h..ww.....',
      '..f.ww..f..',
    ],
    heroes: [['knight', 1, 3, 'Ser Bran'], ['archer', 0, 2, 'Wren'], ['mage', 0, 5, 'Sella'], ['cleric', 1, 4, 'Brother Ansel']],
    foes: [['warlord', 8, 1, 'Cinder Warlord'], ['brute', 7, 3, 'Ash Brute'], ['hexer', 9, 4, 'Hexer'],
           ['skirm', 7, 5, 'Raider'], ['wraith', 9, 6, 'Wraith'], ['skirm', 8, 6, 'Raider']],
  },
];

const HERO_NAMES = ['Ser Bran', 'Wren', 'Sella', 'Brother Ansel'];
