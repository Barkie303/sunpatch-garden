# Sunpatch Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![make.fun rank](https://make.fun/badge/best-gardening-game-20261201-2200/Barkie303/sunpatch-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![make.fun reward](https://make.fun/badge/best-gardening-game-20261201-2200/Barkie303/sunpatch-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A cozy 2D gardening game that runs offline in a desktop browser. Hoe beds, plant four original crops — Sunberry, Cloud Lettuce, Ember Pepper, and Moonmelon — water them with a can you refill at the well, and sell the harvest across a four-season calendar where rain, soil moisture, and each crop's favourite season decide what pays. Earn 250 coins to make the Bloom Festival ready, then keep growing through the years.

Every crop grows through five visible stages (seeds, sprout, leafy, budding, ripe), soil dries out between waterings, rainy days water every bed for free, and a crop harvested in its best season sells for half again as much — so what you plant, and when, is the whole game.

## How to play

- **Walk:** WASD or arrow keys, or click open ground.
- **Tools:** `1` Hoe (dig beds), `2` Watering Can (refill at the well), `3` Basket (harvest ripe crops).
- **Seeds:** `4`–`7` pick a seed packet, then click a tilled bed to plant. `Q` cycles packets.
- **Work a bed:** click it, or stand close and press `Space` (or `E`).
- **Shop:** the side panel buys seed packets and sells your harvest.
- **Sleep:** the Sleep button (or `Enter`) ends the day — soil dries, the calendar turns, and tomorrow's weather arrives.

Open `game/index.html` in a desktop browser to play; everything is plain static files with no network requests. Add `?demo=1` to the address to see a posed mid-Spring garden.

## Layout

- `game/index.html` — the page shell and styles.
- `game/crops.js` — the four crops: prices, growth, season affinities.
- `game/garden.js` — state, beds, the day/season cycle, weather, tools, economy.
- `game/render.js` — all drawing: garden, crops at every stage, gardener, calendar, panels.
- `game/input.js` — keyboard and mouse.
- `game/audio.js` — synthesized WebAudio sounds (plucks, splashes, chimes).
- `game/main.js` — boot and the game loop.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

Built for the make.fun "Make the best gardening game" bounty. MIT licensed.
