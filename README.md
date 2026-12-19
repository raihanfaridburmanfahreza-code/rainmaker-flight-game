# RAINMAKER — Seed Clouds Into Rain Walls Before the Valley Burns

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/raihanfaridburmanfahreza-code/rainmaker-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/raihanfaridburmanfahreza-code/rainmaker-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Built for the [make.fun Best Flight Game Bounty](https://make.fun/bounty/best-flight-game-20261219-1200) (`best-flight-game-20261219-1200`).

## Core Hook — Weather-as-a-Weapon 3D Flight
Pilot the **RM-4 Sunburst**, a rugged golden-cream cloud-seeding utility bush plane, across drought-stricken valleys in **Chase View** or **3D Cockpit View (`C`)**:
- **Flare → Rain Wall → Fire Out & Dam Refill:** Fire under-wing silver-iodide flares (`Space` / Left Click) into cumulus clouds to push seeding charge from `0%` to `100% -> DOWNPOUR!`, transforming sunlit white clouds into darkened storm rainheads that drop vertical **Rain Wall** curtains and falling 3D rain streaks onto spreading wildfires, visibly regreening parched ochre terrain to lush emerald green and raising the **Suncrest Hydroelectric Dam** reservoir.
- **Self-Created Storm Risk & Runway Rearm:** Flying inside the dark hail anvil core of a storm cell you just created hammers the airframe with ice turbulence and hull damage—while quadratic throttle fuel burn and finite wing flare magazines force real sortie decisions to line up on **RWY 09**, follow the live 4-box **PAPI** glideslope (`2W/2R`), and execute a graded touchdown (`S / A / B`) for instant `+100%` flare, fuel, and hull service.
- **Explicit Touchdown & Crash Telemetry Audit:** Every runway touchdown and crash outputs exact sink rate (`fpm`), bank angle, airspeed (`kts`), centerline offset, and an actionable piloting fix (`TOUCHDOWN: FIRM · -353 fpm · 0° bank · +100% REARM` or `CRASH AUDIT: Stall 44 kts @ 19° nose-up — Fix: lower nose below +8° & hold throttle > 65%`).
- **15 Handcrafted Sorties across 3 Biomes + 6 Hangar Upgrades:** *Golden Drought Valley* (`GV-01`–`GV-05`), *Timber Ridge* (`TR-06`–`TR-10`), and *Dusk Caldera* (`DC-11`–`DC-15`) with distinct mission types (wildfire suppression, dam refill, rainbreak wall, valley rescue, barometric storm sampling, dusk lightning patrol) and 6 two-tier aircraft upgrades (*Dual Flare Racks*, *Auxiliary Wing Tank*, *De-Icing Wing Boots*, *Reinforced Bush Hull*, *Supercharged Prop*, *Silver-Iodide Catalyzer*).

## Controls
- **Pitch & Roll:** `W/S` or `ArrowUp/ArrowDown` (pitch), `A/D` or `ArrowLeft/ArrowRight` (roll), Right-Drag mouse yoke
- **Yaw / Rudder:** `Q` / `E`
- **Throttle:** `Shift` / `Ctrl`, `=` / `-`, Mouse Wheel, or presets `1` (Idle), `2` (27% Approach), `3` (72% Cruise), `4` (100% TOGA)
- **Fire Silver-Iodide Flare:** `Space` or Left Click
- **Flight Systems:** `C` Chase / Cockpit View · `F` Flaps (`0 / 50 / 100%`) · `G` Bush Landing Gear · `B` Wheel Brakes
- **Menus:** `M` / `Tab` Campaign Atlas & Hangar Upgrades · `R` Refly Sortie · `P` / `Esc` Pause

## Architecture (100% Offline, Static Files, Vendored Three.js)
Run locally with zero build step and zero external network requests:
```bash
node serve.ts
# Open http://127.0.0.1:8080/ in desktop Chrome
```

Modular single-responsibility ES modules under `game/src/`:
- `flight-physics.js` — Aerodynamic lift, drag, thrust, bank-turn lift, flaps, gear, stall, ground effect & wind
- `weather-seeding.js` — Cumulus clouds, flare ballistics, seeding charge, downpour rain walls & hail anvil cores
- `fire-sim.js` — Cellular wildfire spread, rain-wall suppression, dynamic regreening grid & dam catchment runoff
- `landing-audit.js` — Explicit touchdown & crash telemetry grading with actionable fixes
- `fuel-damage.js` — Throttle-linked fuel burn, wing flare magazines, hail damage & runway rearm
- `missions.js` — 15 sorties across 3 biomes, 6 hangar upgrades & sortie debrief scoring
- `input.js` · `aircraft-model.js` · `terrain-world.js` · `sky-clouds.js` · `audio.js` · `instruments-hud.js` · `campaign-ui.js` · `main.js`
- `game/vendor/three.min.js` — Vendored Three.js r168 minified ES module
