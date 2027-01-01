# Tactix

Turn-based squad combat seen through your soldiers' eyes. Version 2: Azure Sky, Vermillion or Xyrlox squad, Melee, three maps (Sector A-3, the Refinery and the Factory). Each match puts you against one of the other two teams. The Campaign is played as Azure Sky: each level opens with radio orders, ends with a star rating, and unlocks the next. Level 1 is a T of bombed-out streets where Vermillion lies in wait.

## Play
Open `Tactix_offline.html` (or `index.html`, which sends you to it) in Chrome, Edge, Firefox or Safari. No server or internet is needed. Keep the `assets` folder next to it: the music plays from there.

## Change it
| To change | Edit |
|---|---|
| Unit stats, costs, budget, enemy squads | `src/data.js` |
| Maps: size, layout, barrels, raised walkways and starting positions | `src/level.js` |
| Campaign levels: order, who waits where, which message opens it | `CAMPAIGN` and `level1` in `src/level.js` |
| Campaign level 2: the street, its buildings and props, hiding places, the carrier's start and the airship, how close wakes Vermillion | `src/level2.js` |
| Mines: cost, range and damage | `MINE` in `src/data.js` |
| Radio messages: words, voice, radio effect | `tools/voice/make_voice.py` (writes `assets/vo_*.mp3` and `src/voicelines.js`) |
| Barrel damage | `BARREL_BLAST` in `src/data.js` |
| Combat and movement rules | `src/rules.js` |
| Who can see and shoot whom | `src/sight.js` (shapes come from `src/sightdata.js`) |
| Enemy decisions | `src/ai.js` |
| The 3D levels | `src/world.js` (Sector A-3), `src/refinery.js`, `src/factory.js`, `src/city.js` (Campaign level 1; its outlines are in `src/cityshapes.js`), `src/street.js` and `src/airship.js` (Campaign level 2; outlines in `src/streetshapes.js`), `src/cityparts.js` (walls, rubble and cars both levels use), shared tools in `src/kit.js` and `src/barrels.js` |
| Soldiers, effects, first-person rifle | `src/soldiers.js`, `src/fx.js` |
| Distance blur (off; `DISTANCE_BLUR` in `src/data.js`) | `src/dof.js` |
| Match flow, camera, controls | `src/battle.js` |
| Battle HUD (a new power-up needs a line in `refresh()` in `src/battle.js`) | `src/hud.js` |
| Start, mode, map, team and squad screens | `src/menus.js` |
| Colors, type, layout | `src/style.css` |

Then rebuild `index.html` (needs Node 20 or later):

    npm install
    npm run build
    npm test

`assets/` holds the game-ready art and sound. `tools/art/` holds the Python scripts that made it from the original art (Xyrlox: `prepare_xyrlox.py`, Campaign level 2 and mines: `prepare_street.py`, Refinery: `prepare_refinery.py`, Factory: `prepare_factory.py`, Campaign level 1: `prepare_city.py`); their paths point at the working folder used at the time, so adjust them before re-running.

The overhead tactical view is switched off for now. Set `TACTICAL` to `true` at the end of `src/data.js` to bring it back.

After changing an obstacle's 3D model or a soldier sprite sheet, build, run `python3 tools/bake_sight.py` (add a map's name, such as `factory`, to measure just that one), then build again, so sight matches what's on screen.

The previous game is on the `archive-v1` branch.
