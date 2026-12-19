# RAINMAKER — Seed Clouds Into Rain Walls Before the Valley Burns

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/raihanfaridburmanfahreza-code/rainmaker-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/raihanfaridburmanfahreza-code/rainmaker-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Built for the [make.fun Best Flight Game Bounty](https://make.fun/bounty/best-flight-game-20261219-1200) (`best-flight-game-20261219-1200`).

## Core Hook — Weather-as-a-Weapon 3D Flight
Pilot the **RM-4 Sunburst**, a rugged golden-cream cloud-seeding utility bush plane, across drought-stricken valleys in **Chase View** or **Live 3D Cockpit View (`C`)**:
- **Flare → Rain Wall → Fire Out & Dam Refill:** Fire under-wing silver-iodide flares (`Space` / Left Click) into layered sunlit volumetric cumulus clouds to push seeding charge from `0%` to `100% -> DOWNPOUR!`, unleashing translucent **Rain Wall** curtains and falling 3D rain streaks onto spreading wildfires, visibly regreening parched ochre terrain & charred burn scars to lush emerald green and filling the curved concrete **Suncrest Arch Dam** reservoir & foaming spillways.
- **Live Zero-Duplicate 3D Cockpit & Divert Decisions:** Switching to Cockpit View (`C`) hides the 2D HUD and displays a real-time 3D CanvasTexture avionics deck (`KTS`, `ATT`, `ALT AGL/MSL + VSI`, `HSI` with Cloud & `RWY 09` bugs, 3-LED `AIRFRAME` lamps, `FLARES/FUEL/HULL`) framed by A-pillars, glareshield, animated 3D yoke, and throttle quadrant. Live fuel-range & mid-sortie divert alerts force real decisions to line up on **RWY 09** (apron, corrugated hangar, glass ATC tower, striped windsock, live `2W/2R` PAPI) for instant `+100%` rearm.
- **Explicit Touchdown & Crash Telemetry Audit:** Every runway touchdown and crash outputs exact sink rate (`fpm`), bank angle, pitch, airspeed (`kts`), missed safety margin, and an actionable piloting fix (`TOUCHDOWN: GRADE S · -103 fpm · 0° bank · +100% REARM` or `CRASH AUDIT: Stall 35 kts @ 44° nose-down — Needed > 58 kts (Missed by 23 kts)`).
- **24 Handcrafted Sorties across 4 Biomes + 12 Hangar Upgrades:** *Golden Drought Valley* (`GV-01`–`GV-06`), *Timber Ridge* (`TR-07`–`TR-12`), *Dusk Caldera* (`DC-13`–`DC-18`), and *Alpine Dam* (`AD-19`–`AD-24`) with mid-sortie divert storm calls and 12 two-tier aircraft upgrades (*Dual Flare Racks*, *Aux Wing Tank*, *De-Icing Boots*, *Bush Hull Frame*, *Supercharged Prop*, *AgI Catalyzer*, *STOL Wing Slats*, *Radar Altimeter*, *Storm Pitot Heat*, *Quick-Load Rails*, *Kevlar Flaps*, *Rain-Radar Pod*).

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
- `missions.js` — 24 sorties across 4 biomes, 12 hangar upgrades, divert alerts & sortie debrief scoring
- `input.js` · `aircraft-model.js` · `terrain-world.js` · `sky-clouds.js` · `audio.js` · `instruments-hud.js` · `campaign-ui.js` · `main.js`
- `game/vendor/three.min.js` — Vendored Three.js r168 minified ES module
