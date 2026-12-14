# Moonlit Catch — Lanternfin Lagoon

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Sungkono12/moonlit-catch/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Sungkono12/moonlit-catch/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Entered in the [make.fun fishing game bounty](https://make.fun/bounty/best-fishing-game-20261213-1200).

A complete, original **fishing game** that runs offline in a desktop browser
from plain static files — no libraries, no network requests, every sprite and
sound drawn/synthesised in code at run time.

The harbour lantern has gone dark. You have **seven days** on Lanternfin
Lagoon to earn **1,500 coins** of fish and relight it.

![A Lanternfin on the line at golden hour, catch log counting the day](screenshots/1-reel.jpg)

## How it plays

- **Cast with timing** — hold to charge the power meter, release to throw.
  Cast distance picks the water you fish: shallow for easy sardines and
  perch, deep for ribbon eels, lantern anglers, void stingrays and the
  legendary glowing **Lanternfin**.
- **Hook the bite** — nibbles tease the bobber before the real bite; press
  inside the shrinking timing ring for a *PERFECT HOOK* head start.
- **Reel against tension** — hold to gain line, but the fish surges in
  telegraphed bursts: keep holding and the tension meter maxes out and the
  line snaps; ease off too long and it shakes free.
- **13 species** with their own colours, shapes (ray, eel, puffer, catfish
  whiskers, glowing lures), depths, weights, values and fight strength.
- **Counted, priced catch log** — every fish landed is counted and valued in
  the side panel with the day's running total and your best catch.
- **Tackle shop** — spend coins on a bamboo rod (faster reel, farther casts),
  silk line (gentler tension), glow lure (sooner, rarer bites), boat lantern
  (dusk rarities) and shrimp bait.
- **Living lagoon** — a full day cycle from dawn to dusk each day (sun arc,
  sky and water colours, stars, lighthouse), daily weather (calm, breeze,
  soft rain, golden calm) that changes bite rates and rarity, ambient fish,
  kelp, coral, god rays, bubbles, splash particles and a WebAudio synth
  soundtrack of casts, splashes, bite chimes and catch jingles.
- **Win / lose** — relight the lantern (beam and all) by reaching 1,500 coins
  before the seventh sunset, with day-end summaries along the way.

## Controls

| Input | Action |
| --- | --- |
| A/D or ←/→ | Move the boat |
| Hold/release Space or mouse | Charge & release the cast · hook · reel |
| S | Tackle shop (1–5 or click to buy) |
| H | Help · P pause · M mute |
| Esc | Reel in an unbitten cast |
| Enter | Confirm / next day |

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
# or open game/index.html through any static file server
```

Deterministic screenshot scenes (used for `screenshots/`):
`?shot=play|title|shop|end&seed=1`.

## Entry layout (make.fun)

- `main.ts` — builds the dossier (Node 22+, standard library only)
- `vendor/makefun-game.ts` — the make.fun library, copied unchanged from the kit
- `game/` — the playable game: `index.html` + `game/src/main.js`
  (rules, renderer, input, synth audio, screenshot scenes)
- `screenshots/` — 4 real renders of the game (1280×720)
- `shots.json` — how each screenshot was staged

Build the submission dossier with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
