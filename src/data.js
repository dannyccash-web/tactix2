// All game balance lives here. Values carried over from Tactix 2 (v1).
export const SQUAD_BUDGET = 15;
export const POWERUP_CAP = 5;
export const DEF_PENALTY = .1;  // each point of the target's Defense makes accuracy fall this much faster with distance (.1 = 10%)
export const MIN_HIT = 5;       // no shot in line of sight is ever hopeless

// drop: % of accuracy lost for every hex past the first. An adjacent target is always hit.
// dmg:  [up to this many hexes, damage] in order; the last entry covers everything further away. Full damage is always
//       adjacent and it only goes down from there: slowest for the Sniper, fastest for the Elite, Infantry in between.
export const UNITS = {
  infantry: { id: 'infantry', name: 'INFANTRY', cost: 2, speed: 5, def: 1, hp: 6, drop: 8,  dmg: [[2, 3], [6, 2], [99, 1]], best: 3, shots: 7 },
  sniper:   { id: 'sniper',   name: 'SNIPER',   cost: 4, speed: 3, def: 0, hp: 8, drop: 4,  dmg: [[8, 3], [99, 2]], best: 6, shots: 1 },
  elite:    { id: 'elite',    name: 'ELITE',    cost: 5, speed: 7, def: 2, hp: 9, drop: 12, dmg: [[1, 5], [2, 4], [3, 3], [5, 2], [99, 1]], best: 4, shots: 1 },
  // splash: a hit also does this much to every enemy on a hex next to the target. HP was 6 in v1, raised 50%.
  grenadier: { id: 'grenadier', name: 'GRENADIER', cost: 6, speed: 3, def: 5, hp: 9, drop: 12, dmg: [[2, 5], [5, 3], [99, 1]], best: 2, shots: 1, splash: 1 },
};

export const MED_PACK = { id: 'med', name: 'MED PACK', cost: 1, heal: 3 };

export const TEAMS = {
  azure:      { id: 'azure',      name: 'AZURE',      color: '#35e6ee', units: ['infantry', 'sniper', 'elite'], focus: 'SPEED',  blurb: 'Rapid movement and precision.', playable: true },
  vermillion: { id: 'vermillion', name: 'VERMILLION', color: '#ff5d47', units: ['infantry', 'sniper', 'grenadier'], focus: 'DAMAGE', blurb: 'Heavy firepower and brute force.', playable: true },
  phlox:      { id: 'phlox',      name: 'PHLOX',      color: '#9b59d4', playable: false, note: 'PLAY TO UNLOCK' },
  magma:      { id: 'magma',      name: 'MAGMA',      color: '#f08a2c', playable: false, note: 'PLAY TO UNLOCK' },
  virent:     { id: 'virent',     name: 'VIRENT',     color: '#5fd35a', playable: false, note: 'PLAY TO UNLOCK' },
};
export const TEAM_ORDER = ['azure', 'vermillion', 'phlox', 'magma', 'virent'];

// Enemy squads by team. Each costs 15 points, the same budget the player gets. Order is turn order: Elites go third, since one
// who runs ahead of his squad gets shot down.
export const ENEMY_SQUADS = {
  azure: [
    { units: ['sniper', 'infantry', 'elite', 'infantry', 'infantry'], meds: 0 },
    { units: ['infantry', 'infantry', 'elite', 'infantry', 'infantry', 'infantry'], meds: 0 },
    { units: ['sniper', 'sniper', 'infantry', 'infantry', 'infantry'], meds: 1 },
    { units: ['elite', 'elite', 'infantry', 'infantry'], meds: 1 },
    { units: ['sniper', 'sniper', 'elite', 'infantry'], meds: 0 },
  ],
  vermillion: [
    { units: ['grenadier', 'sniper', 'infantry', 'infantry'], meds: 1 },
    { units: ['grenadier', 'infantry', 'infantry', 'infantry', 'infantry'], meds: 1 },
    { units: ['sniper', 'sniper', 'infantry', 'infantry', 'infantry'], meds: 1 },
    { units: ['grenadier', 'grenadier', 'infantry'], meds: 1 },
    { units: ['grenadier', 'sniper', 'sniper'], meds: 1 },
  ],
};
export const FIRST_SQUAD = 0; // the opening match always uses the balanced squad

// The overhead tactical view is switched off for now. Set to true to bring back its button, keys and help text.
export const TACTICAL = false;

// Distance blur is switched off for now. Set to true to bring it back.
export const DISTANCE_BLUR = false;
