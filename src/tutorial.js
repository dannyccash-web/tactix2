// The tutorial: short pop-ups during the Campaign's first level, each shown once, when it first matters.
// on: when to consider it. 'turn': one of your soldiers' turn begins, 'moved': they've just moved, 'fired': they've just attacked. The first one that fits is shown.
// when: whether it fits (v is what tutorView() in battle.js says). mark: the part of the screen it's about. Doing the thing first (moving, firing...) skips its tip.
export const TIPS = [
  { id: 'move', on: ['turn'], when: v => v.calm, title: 'MOVE', text: 'Look around with the mouse. <b>Click any highlighted space to move there.</b> W, A, S and D move one space at a time.', foot: 'You can turn these tips off in the menu at the top right.' },
  { id: 'end', on: ['moved'], when: v => v.calm, title: 'END YOUR TURN', text: v => (v.left ? `This soldier can still move <b>${v.left} more ${v.left === 1 ? 'space' : 'spaces'}</b> this turn, now or after looking around. ` : 'This soldier has no moves left this turn. ') + '<b>Press Enter to end the turn.</b>', mark: 'pr' },
  { id: 'order', on: ['turn'], when: v => v.calm && v.squad > 1, title: 'TURN ORDER', text: 'Your soldiers take turns one at a time, in this order. <b>When enemies appear, the two sides alternate:</b> one of yours, then one of theirs.', mark: 'ros' },
  { id: 'fire', on: ['turn', 'moved'], when: v => v.shots, title: 'FIRE', text: '<b>Aim at an enemy and click to fire.</b> Each soldier gets one attack per turn, before, between or after moves. Press R to aim at the next clear shot.', mark: 'pr' },
  { id: 'cover', on: ['turn', 'moved'], when: v => v.war && v.act && !v.shots, title: 'FIND A CLEAR SHOT', text: 'Walls, cars and other soldiers block shots. <b>Point at a highlighted space</b> and this panel tells you how many clear shots you would have there.', mark: 'pr' },
  { id: 'range', on: ['fired'], when: () => true, title: 'DISTANCE MATTERS', text: 'Shots get less accurate and do less damage with distance. <b>An enemy in the next space is always hit, for full damage.</b>' },
  { id: 'med', on: ['turn'], when: v => v.meds && v.hurt >= 3, title: 'MED PACK', text: '<b>Press M to restore 5 HP</b> to the soldier whose turn it is. It doesn\'t use up their move or their attack.', mark: 'pows' },
  { id: 'grenadier', on: ['turn'], when: v => v.war && v.grenadier, title: 'GRENADIERS', text: 'A Grenadier\'s hit also does 2 damage to everyone in the spaces next to the target. <b>Keep your soldiers apart.</b>' },
  { id: 'zoom', on: ['turn'], when: v => v.type === 'sniper' && v.war, title: 'ZOOM IN', text: '<b>Hold the right mouse button to zoom.</b> Snipers get a scope, and lose the least accuracy over distance.' },
  { id: 'climb', on: ['turn', 'moved'], when: v => v.climb, title: 'HIGH GROUND', text: '<b>The ramp nearby leads up to a ledge</b> that looks over both streets. Ramp and ledge are yellow on the map.', mark: 'mm' },
  { id: 'stats', on: ['turn'], when: v => v.war && v.shots, title: 'KNOW YOUR ENEMY', text: '<b>Aim at any soldier to see their stats.</b> Evasiveness makes them harder to hit from a distance. Toughness cuts the damage of every hit.' },
];
