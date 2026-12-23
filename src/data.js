// All game balance lives here. Values carried over from Tactix 2 (v1).
export const SQUAD_BUDGET = 15;
export const POWERUP_CAP = 5;
export const DEF_PENALTY = 4;   // each point of the target's Defense takes this many % off a ranged shot
export const MIN_HIT = 5;       // no shot in line of sight is ever hopeless

// drop: % of accuracy lost for every hex past the first. An adjacent target is always hit.
// dmg:  [up to this many hexes, damage] in order; the last entry covers everything further away.
export const UNITS = {
  infantry: { id: 'infantry', name: 'INFANTRY', cost: 2, speed: 5, def: 1, hp: 6, drop: 8,  dmg: [[2, 3], [6, 2], [99, 1]], best: 3, shots: 7 },
  sniper:   { id: 'sniper',   name: 'SNIPER',   cost: 4, speed: 3, def: 0, hp: 8, drop: 3,  dmg: [[2, 2], [5, 3], [99, 4]], best: 8, shots: 1 },
  elite:    { id: 'elite',    name: 'ELITE',    cost: 6, speed: 7, def: 2, hp: 9, drop: 12, dmg: [[2, 5], [4, 3], [6, 2], [99, 1]], best: 2, shots: 1 },
};
export const UNIT_ORDER = ['infantry', 'sniper', 'elite'];

export const MED_PACK = { id: 'med', name: 'MED PACK', cost: 1, heal: 3 };

export const TEAMS = {
  azure:      { id: 'azure',      name: 'AZURE',      color: '#35e6ee', focus: 'SPEED',  blurb: 'Rapid movement and precision.', playable: true },
  vermillion: { id: 'vermillion', name: 'VERMILLION', color: '#ff5d47', focus: 'DAMAGE', blurb: 'Heavy firepower and brute force.', playable: true },
  phlox:      { id: 'phlox',      name: 'PHLOX',      color: '#9b59d4', playable: false, note: 'PLAY TO UNLOCK' },
  magma:      { id: 'magma',      name: 'MAGMA',      color: '#f08a2c', playable: false, note: 'PLAY TO UNLOCK' },
  virent:     { id: 'virent',     name: 'VIRENT',     color: '#5fd35a', playable: false, note: 'PLAY TO UNLOCK' },
};
export const TEAM_ORDER = ['azure', 'vermillion', 'phlox', 'magma', 'virent'];

// Enemy squads. Each costs 15 points, the same budget the player gets.
export const ENEMY_SQUADS = [
  { units: ['elite', 'sniper', 'infantry', 'infantry'], meds: 1 },
  { units: ['elite', 'infantry', 'infantry', 'infantry', 'infantry'], meds: 1 },
  { units: ['sniper', 'sniper', 'infantry', 'infantry', 'infantry'], meds: 1 },
  { units: ['elite', 'elite', 'infantry'], meds: 1 },
  { units: ['elite', 'sniper', 'sniper'], meds: 1 },
];
export const FIRST_SQUAD = 0; // the opening match always uses the balanced squad

// The overhead tactical view is switched off for now. Set to true to bring back its button, keys and help text.
export const TACTICAL = false;

// Distance blur is switched off for now. Set to true to bring it back.
export const DISTANCE_BLUR = false;
