# Starforge Salvage

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/DadayXz-code/makefun-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/DadayXz-code/makefun-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_campaign=best-arcade-game-20261201-2000)

An original arcade game for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_campaign=best-arcade-game-20261201-2000). Pilot a salvage skiff through a star belt: catch the falling star shards, dodge the tumbling asteroids and blinking mines, and survive — a new wave arrives every 30 seconds and the belt only gets faster.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with `node serve.ts` and open http://localhost:8080). No build step, no network — the game is plain static files.

- **Move:** ← → or A / D, or steer with the mouse
- **Catch:** star shards are worth 10 points; gold shards are worth 50
- **Combo:** every shard you catch in a row raises your multiplier (up to x5); a missed shard breaks it
- **Dodge:** asteroids and mines cost a life — you have 3
- **Power-ups:** S is a shield (blocks one hit), M is a magnet (pulls shards to you)
- **Pause:** P — **Mute:** M — **Start / restart:** Enter or click

## What is in this repo

- `game/` — the game: `index.html` plus `src/` (config, seeded random, procedural WebAudio sounds, the simulation, the canvas renderer, input, screenshot scenes, the shell)
- `screenshots/` — 3 real renders of the game itself: title, mid-action play, game over
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `serve.ts` — a tiny static server for local play-testing

All art is drawn in code (canvas 2D vector art) and all sounds are synthesised live with WebAudio — no borrowed assets.

---

Built for [make.fun](https://make.fun/?ref=c1yxpfdh) — [join with my referral link](https://make.fun/?ref=c1yxpfdh).
