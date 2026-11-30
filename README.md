# Emberfall Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/LRH985621/best-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/LRH985621/best-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A tiny 2D survival game, written in plain JavaScript with no libraries and
no network requests. You are a lone traveller in a pine valley. Gather wood,
stone and berries by day, build a campfire and a log shelter, and endure the
wolves that hunt by night. How many days can you survive?

Bounty: [best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200)

## How to play

| Input | Action |
|---|---|
| `W A S D` / arrow keys | Move |
| Mouse click (hold) | Chop trees, break rocks, swing your axe at wolves |
| `E` | Pick berries from a bush |
| `Q` | Eat the selected food (berries / cooked berries) |
| `1`–`4` | Select an inventory slot |
| `C` | Open / close the crafting panel (then `1`–`3` to craft) |
| `Enter` | Start the game |
| `R` | Restart after death |

- **Health and hunger** are shown at the top left. Hunger drains over time;
  when it hits zero, your health drains instead. Eat berries, or roast them
  at a campfire for a much bigger meal.
- **Day lasts 90 seconds, night 60.** Wolves come out at night — more of
  them each night. A campfire's glow holds them back; without one, they
  close in and bite. Two axe hits drive a wolf off.
- **Build:** a campfire costs 5 wood + 3 stone; a log shelter costs
  10 wood + 2 stone. Rest near your shelter to slowly recover health.
- **Score** = 10 per day survived + 1 per wolf driven off. Death shows your
  days survived and your final score.

## How to run

No build step, no dependencies. Serve the `game/` folder with any static
server and open it in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080/
```

Or open `game/index.html` directly from any static host. The game makes no
network requests.

## Screenshots

The four staged shots are real renders of the game's own code
(`game/index.html?shot=day|night|build|threat`, see `shots.json`):

1. `screenshots/1-day.jpg` — morning gathering
2. `screenshots/2-night.jpg` — night at the campfire, wolves circling
3. `screenshots/3-build.jpg` — crafting panel and a new shelter
4. `screenshots/4-threat.jpg` — a wolf lunging at dusk

## Layout

- `game/index.html` — page + canvas
- `game/src/` — one module per job: `config`, `random`, `world`, `player`,
  `creatures` (wolves), `craft`, `input`, `audio` (WebAudio synth, no files),
  `render`, `shots` (deterministic staged scenes), `main` (loop + rules)
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` (Node 22+, standard library only)
- `serve.ts` — tiny static server for local testing
- `vendor/makefun-game.ts` — dossier library supplied by the make.fun kit

## License

MIT — see [LICENSE](LICENSE).
