# EMBERSTAR 3D: Survival Protocol

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mohamad824/best-space-exploration-game-20261204-1200-v2/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mohamad824/best-space-exploration-game-20261204-1200-v2/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A 3D space RPG survival game. Your survey ship Emberstar crash-landed in the Verge Spiral — engine dead, hull torn, life support failing. A system storm sweeps inward and you have 30 sols to gather resources, repair and rebuild the ship, fight off pirates and predators, forge the Star Drive, and reach the Extraction Beacon in the galactic core.

## The galaxy

- 109,312 catalog stars rendered as a real 3D point cloud with spiral arms, a dense core, and spectral classes.
- Over 650,000 procedurally generated planets (the exact computed total is shown in game), each with a type, biome, resources, hazards, and enemy level.
- Four zones — Outer Verge, Mid Reach, Inner Drift, Core — deeper zones hold rarer resources and stronger enemies. The storm wall advances every sol; systems behind it are lost.

## Survival loop

- Gather four resources: Fuel Crystal, Alloy, Bio-Matter, Tech Cores — from surface nodes, derelict salvage, and combat loot.
- Repair seven ship systems (Hull, Engine, Life Support, Scanner, Shield, Weapons, Cargo) and build module tiers, ending with the Star Drive.
- Level up your character and spend skill points across Survival, Engineering, and Combat trees.
- Fight pirate drones in space and grazers, spitters, chargers, and apex predators on surfaces. Craft med-gel, fuel cells, shield charges, and deployable shield pylons.
- Follow the quest chain: gather alloy, repair the hull, build Engine II, recover Tech Cores, forge the Star Drive, reach the beacon. Victory is graded S/A/B/C.

## How to play

- Galaxy map: drag to orbit, wheel to zoom, click a star to plot a route, Enter to jump.
- System flight: WASD thrust, mouse aim, click or Space to fire, hold F to scan, L to land, M for the map.
- Surface: WASD move, Shift sprint, hold E to harvest, F to scan creatures, click to fire, Q deploys a pylon, R at the ship to lift off.
- B opens the shipyard anywhere: repairs, builds, crafting, skills, quest log.
- Keys 1/2/3 use med-gel, fuel cells, and shield charges.
- Add `?seed=N` to the URL for a different galaxy.

## How to run

Serve the `game/` folder with any static file server and open `index.html` in a browser. The entrypoint `main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

Built with Three.js (vendored under `game/vendor/`). All game code, art, names, and sounds are original and generated in code — no external assets.
