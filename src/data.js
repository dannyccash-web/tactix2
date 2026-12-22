// All game balance lives here. Values carried over from Tactix 2 (v1).
export const SQUAD_BUDGET = 15;
export const POWERUP_CAP = 5;
export const MOVE_POOL = 10;

export const UNITS = {
  infantry: { id: 'infantry', name: 'INFANTRY', plural: 'INFANTRY', cost: 2, speed: 5, range: 2, atk: 1, def: 1, dmg: 2, hp: 5, shots: 3 },
  sniper:   { id: 'sniper',   name: 'SNIPER',   plural: 'SNIPER',   cost: 4, speed: 3, range: 5, atk: 3, def: 0, dmg: 3, hp: 4, shots: 1 },
  elite:    { id: 'elite',    name: 'ELITE',    plural: 'ELITE',    cost: 6, speed: 6, range: 3, atk: 5, def: 2, dmg: 4, hp: 6, shots: 4 },
};
export const UNIT_ORDER = ['infantry', 'sniper', 'elite'];

export const MED_PACK = { id: 'med', name: 'MED PACK', cost: 1, heal: 3 };

export const TEAMS = {
  azure:      { id: 'azure',      name: 'AZURE',      color: '#35e6ee', focus: 'SPEED',  blurb: 'Rapid movement and precision.', playable: true },
  vermillion: { id: 'vermillion', name: 'VERMILLION', color: '#ff5d47', focus: 'DAMAGE', playable: false, note: 'COMING SOON' },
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
