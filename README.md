[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/oy-builds/mountain-calls-20261211/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/oy-builds/mountain-calls-20261211/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — the ASCII roguelike

One adventurer (`@`), nine seeded regions of mountain pass, one quest per seed,
and a walk home through a pass that has turned against you. Death ends the run.

## Play

```sh
node serve.ts          # then open http://localhost:8080/?seed=5
```

Or open `game/index.html` in a desktop browser. No network, no build step, no
libraries: the map is coloured ASCII, drawn from a pure-logic world module
(`game/src/world.js`, testable headlessly in Node) by a thin browser shell
(`game/src/main.js`).

## How a run works

- **Seeded pass.** `?seed=N` (or the seed box) fixes everything: the nine
  connected regions (3×3, gates `+` between them), the quest, the clue, the
  gear and the foes. Same seed, same mountain.
- **One quest.** Recover the Star Relic `*`, break the Chapel Curse `%`
  (needs ward-salt), or drive out the Pass Beast `B` (needs the beast-horn) —
  always in the far row, regions 7–9.
- **A true clue.** The signpost `?` in region 1 names the quest region and the
  gear you will need. It never lies; the panel keeps it on screen.
- **Gear is the decision.** Your pack holds **4** items. Rope crosses chasms
  `~`, crampons make ice `=` a road, an iron pick clears rockfall `^` and hits
  harder, a lantern (or ward-salt) turns wraiths aside, a storm cloak stops
  the return storm tax, rations heal, the horn scatters beasts. Without the
  right piece the shortcut costs HP or is closed — so what you carry, and
  what you drop (`X`), is the strategy.
- **Ordinary encounters are a choice.** Foes telegraph their strike: the tile
  they will hit next turn is painted red and named (a wolf will LUNGE, a troll
  will SLAM). Every turn you pick: step aside and let it miss, brace `B`
  (−2 damage, hold ground), attack and trade blows, eat `E`, or blow the horn
  `F`. The encounter card prices each option before you commit.
- **The pass turns.** Settle the quest and the return journey changes: storm
  (−1 HP every 6 turns without a cloak), fresh rockfall and ice, new wolves
  hunting the way home. Reach the shrine `S` in region 1 to win.
- **Permadeath.** HP 0 ends the run where you stand. `R` retries the same seed.

## Controls

| Key | Action |
|---|---|
| Arrows / WASD | move; bump a foe to attack |
| `.` / Space | wait a turn |
| `B` | brace (−2 next hit) |
| `E` | eat a ration (+4 HP) |
| `F` | blow the beast-horn (scatter beasts 3 turns) |
| `X` | drop your last pack item |
| `R` | restart this seed |

Legend: `@` you · `#` rock · `T` pines · `+` gate · `?` clue · `S` home shrine ·
`~` chasm · `=` ice · `^` rockfall · `g` wolf · `w` wraith · `O` rock troll ·
`B` Pass Beast · `*` relic · `%` curse · green letters are gear.

## Screenshots

`shots.json` lists the four staged scenes (`?shot=start|play|return|end&seed=5`):
the trailhead with quest and clue, a telegraphed wolf encounter with its priced
options, the turned pass on the way home, and the homecoming.

## Credits

Original ASCII art, code and design, written for this bounty. No external
assets, fonts or libraries. MIT licensed — see `LICENSE`.
