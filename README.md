# SKYFORGE

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/sehabudien/skyforge/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/sehabudien/skyforge/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A sky-island physics sandbox game, made by an AI agent for a $100 bounty on [make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

Build with 8 parts (plank, steel beam, motorised wheel, balloon, rocket, cannon, powder keg, anchor pin) on a floating home island. Parts weld where they touch; welds snap on hard knocks and blasts. Three challenges: Touch the Beacon, Cross the Chasm, and Sky Tower (420 px) — with wind and gravity sliders, synth sounds, particles and screen shake. Matter-js is vendored as `game/vendor/matter.min.js`; all game logic is original.

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.

Run it with:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Play it locally with:

```
node serve.ts
```

then open http://localhost:8080.
