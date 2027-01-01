// All game balance lives here. Values carried over from Tactix 2 (v1).
export const SQUAD_BUDGET = 15;
export const POWERUP_CAP = 5;
// Accuracy: a shot loses 16% for every hex past the first, less 4/3% per point (10 loses 2.7%, 9 loses 4%, 6 loses 8%, 3 loses 12%).
export const accuracyLoss = acc => 16 - acc * 4 / 3;
export const EVASIVENESS = .07; // each point of the target's Evasiveness makes accuracy fall this much faster with distance (.07 = 7%)
export const TOUGHNESS = .07;   // each point of the target's Toughness takes this share off the damage of a hit (.07 = 7%)
export const MIN_HIT = 5;       // no shot in line of sight is ever hopeless

// Stats run in the order the game shows them: speed, range (acc), evasiveness, toughness, damage. An adjacent target is always hit.
// dmg:  [up to this many hexes, damage] in order; the last entry covers everything further away. Full damage is always
//       adjacent and it only goes down from there: slowest for the Sniper, fastest for the Elite, Infantry in between.
export const UNITS = {
  infantry: { id: 'infantry', name: 'INFANTRY', cost: 2, speed: 5, acc: 5, evade: 2, tough: 0, dmg: [[2, 4], [6, 3], [99, 2]], hp: 10, best: 3, shots: 7 },
  sniper:   { id: 'sniper',   name: 'SNIPER',   cost: 4, speed: 3, acc: 10, evade: 0, tough: 0, dmg: [[5, 6], [99, 5]], hp: 9, best: 6, shots: 1 },
  elite:    { id: 'elite',    name: 'ELITE',    cost: 5, speed: 7, acc: 7, evade: 5, tough: 2, dmg: [[1, 8], [2, 6], [3, 4], [5, 3], [99, 2]], hp: 12, best: 4, shots: 1 },
  // splash: a hit also does this much to everyone on a hex next to the target, whichever side they're on, the grenadier included. Walls stop it.
  grenadier: { id: 'grenadier', name: 'GRENADIER', cost: 6, speed: 3, acc: 4, evade: 6, tough: 3, dmg: [[2, 6], [5, 5], [99, 2]], hp: 13, best: 2, shots: 1, splash: 2 },
  // stun: a hit also costs the target their next turn (true), or only from up to this many hexes away. Nobody is stunned twice over.
  // Tuned December 24, 2026 from the draft (Toughness 3, HP 12, 8 damage adjacent): with those, his squads won 86% of simulated matches.
  shock_trooper: { id: 'shock_trooper', name: 'SHOCK TROOPER', cost: 7, speed: 5, acc: 1, evade: 5, tough: 2, dmg: [[1, 6], [2, 4], [3, 3], [99, 2]], hp: 10, best: 1, shots: 1, stun: true },
};

// The crate carrier you escort on Campaign level 2. He has no weapon and moves by himself (planEscort in ai.js). Kept out of the list, since
// nobody can pick him and his numbers shouldn't count when soldiers are compared. cost: only how much the enemy wants him down.
Object.defineProperty(UNITS, 'carrier', { value: { id: 'carrier', name: 'CRATE CARRIER', cost: 4, speed: 4, acc: 0, evade: 3, tough: 3, dmg: [[99, 0]], hp: 15, best: 1, shots: 0 } });

// Draft soldiers for the locked teams. Nothing uses these yet. Many are stronger than their Azure and Vermillion counterparts and
// all of them cost more, so 15 points buys fewer. (The Xyrlox Shock Trooper, above, started here.)
// effect: poison = 1 damage at the start of each turn until a med pack. fire and acid = 3 damage at
// the start of the target's next turn. firestorm = 3 damage at once to enemies next to the target. Effects ignore Toughness.
export const LOCKED_UNITS = {
  slasher:       { team: 'virent', name: 'SLASHER',       cost: 3, speed: 6, acc: 2, evade: 2, tough: 2, dmg: [[2, 5], [6, 3], [99, 2]], hp: 9, best: 1, effect: 'poison' },
  assassin:      { team: 'virent', name: 'ASSASSIN',      cost: 5, speed: 3, acc: 9, evade: 0, tough: 0, dmg: [[5, 6], [99, 5]], hp: 11, best: 6, effect: 'poison' },
  acid_reign:    { team: 'virent', name: 'ACID REIGN',    cost: 8, speed: 5, acc: 3, evade: 5, tough: 5, dmg: [[1, 8], [2, 6], [4, 5], [6, 3], [99, 2]], hp: 14, best: 3, effect: 'acid' },
  grunt:         { team: 'magma',  name: 'GRUNT',         cost: 3, speed: 6, acc: 6, evade: 2, tough: 0, dmg: [[2, 5], [6, 3], [99, 2]], hp: 9, best: 3, effect: 'fire' },
  sparkshooter:  { team: 'magma',  name: 'SPARKSHOOTER',  cost: 5, speed: 3, acc: 9, evade: 0, tough: 0, dmg: [[5, 6], [99, 5]], hp: 11, best: 6, effect: 'fire' },
  flame_thrower: { team: 'magma',  name: 'FLAME THROWER', cost: 8, speed: 5, acc: 4, evade: 5, tough: 5, dmg: [[2, 8], [4, 5], [6, 3], [99, 2]], hp: 14, best: 3, effect: 'firestorm' },
};

// Barrels: a hit sets the whole stack off. Everyone on a hex next to it takes this much, whichever side they're on, less their
// Toughness, and any barrels there go up too. Barrels don't dodge, so the chance to hit is the shooter's plain accuracy.
export const BARREL_BLAST = 6;

export const MED_PACK = { id: 'med', name: 'MED PACK', cost: 1, heal: 5 };
// Mines (Danny, January 1, 2027): thrown up to `range` hexes. Stepping on one does dmg[0]; anyone next to it takes dmg[1] and anyone two hexes away dmg[2],
// whichever side they're on. Walls stop it, Toughness doesn't. unlock: the Campaign level that gives them to the player. art: teams whose hands are drawn holding one.
export const MINE = { id: 'mine', name: 'MINE', cost: 1, range: 3, dmg: [3, 2, 1], unlock: 'level2', art: ['azure', 'vermillion'] };

// playable: finished, and used by the computer. unlock: the Campaign level that makes it yours to play ('later': none does yet).
export const TEAMS = {
  azure:      { id: 'azure',      name: 'AZURE SKY',      color: '#35e6ee', units: ['infantry', 'sniper', 'elite'], focus: 'SPEED',  blurb: 'Rapid movement and precision.', playable: true },
  vermillion: { id: 'vermillion', name: 'VERMILLION', color: '#ff5d47', units: ['infantry', 'sniper', 'grenadier'], focus: 'DAMAGE', blurb: 'Heavy firepower and brute force.', playable: true, unlock: 'level1', note: 'COMPLETE LEVEL 1' },
  xyrlox:     { id: 'xyrlox',     name: 'XYRLOX',     color: '#b97cff', units: ['infantry', 'sniper', 'shock_trooper'], focus: 'CONTROL', blurb: 'Relic tech that stops the enemy cold.', playable: true, unlock: 'later', note: 'PLAY TO UNLOCK' },
  magma:      { id: 'magma',      name: 'MAGMA',      color: '#f08a2c', playable: false, note: 'PLAY TO UNLOCK' },
  virent:     { id: 'virent',     name: 'VIRENT',     color: '#5fd35a', playable: false, note: 'PLAY TO UNLOCK' },
};
export const TEAM_ORDER = ['azure', 'vermillion', 'xyrlox', 'magma', 'virent'];
export const PLAYABLE = TEAM_ORDER.filter(t => TEAMS[t].playable);
// the short name each team's art files use: spr_azure_sniper, por_verm_infantry, full_xyr_shock_trooper...
export const ART = { azure: 'azure', vermillion: 'verm', xyrlox: 'xyr' };
// Azure always starts on the west side of Sector A-3 and Vermillion on the east. Xyrlox takes whichever side its enemy leaves.
export const startsWest = (team, foe) => team === 'azure' || (team === 'xyrlox' && foe === 'vermillion');

// Enemy squads by team. Each costs 15 points, the same budget the player gets. Order is turn order: Elites go third, since one
// who runs ahead of his squad gets shot down. The enemy is one of the other playable teams, picked at random each match.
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
  xyrlox: [
    { units: ['sniper', 'shock_trooper', 'infantry', 'infantry'], meds: 0 },
    { units: ['infantry', 'shock_trooper', 'infantry', 'infantry', 'infantry'], meds: 0 },
    { units: ['sniper', 'sniper', 'infantry', 'infantry', 'infantry'], meds: 1 },
    { units: ['shock_trooper', 'shock_trooper'], meds: 1 },
    { units: ['sniper', 'infantry', 'shock_trooper'], meds: 2 },
  ],
};
export const FIRST_SQUAD = 0; // the opening match always uses the balanced squad

// The overhead tactical view is switched off for now. Set to true to bring back its button, keys and help text.
export const TACTICAL = false;

// Distance blur is switched off for now. Set to true to bring it back.
export const DISTANCE_BLUR = false;
