// missions.js — 15 cloud-seeding sorties across 3 biomes + 6 RM-4 Hangar upgrades.
// Distinct objectives: fire suppression, dam refill, rainbreak wall, valley rescue, storm sampling, dusk patrol.

export const BIOMES = [
  {
    id: 'golden-valley', name: 'Golden Drought Valley', subtitle: 'Sun-Baked Ochre Basin & Suncrest Dam',
    skyTop: 0x1b66bf, skyMid: 0x5caae3, skyHorizon: 0xf6d596, fogColor: 0xebd09a, sunColor: 0xfff2cc, sunIntensity: 3.15,
    hemiSky: 0x8fd0f8, hemiGround: 0xb98245, dryColor: [0.80, 0.61, 0.33], wetColor: [0.15, 0.60, 0.28], ridgeAmp: 68,
  },
  {
    id: 'timber-ridge', name: 'Timber Ridge', subtitle: 'High Alpine Pines & Smoke-Hazed Peaks',
    skyTop: 0x205796, skyMid: 0x6296c2, skyHorizon: 0xdfc6a4, fogColor: 0xcfb99c, sunColor: 0xffe5b8, sunIntensity: 2.85,
    hemiSky: 0x82b8e0, hemiGround: 0x6b563c, dryColor: [0.58, 0.49, 0.30], wetColor: [0.13, 0.52, 0.26], ridgeAmp: 96,
  },
  {
    id: 'dusk-caldera', name: 'Dusk Caldera', subtitle: 'Amber Sunset Basin & Dry-Lightning Storms',
    skyTop: 0x1c2452, skyMid: 0x6c4266, skyHorizon: 0xf08b4c, fogColor: 0xa66248, sunColor: 0xffa65c, sunIntensity: 2.75,
    hemiSky: 0xde8862, hemiGround: 0x3b2a28, dryColor: [0.48, 0.36, 0.28], wetColor: [0.16, 0.50, 0.35], ridgeAmp: 112,
  },
];

export const HANGAR_UPGRADES = [
  { id: 'flareRackLevel', name: 'Dual Flare Racks', maxLevel: 2, costs: [180, 340], statLine: (l) => l === 0 ? 'Next: 18 Flares (+6)' : l === 1 ? 'Active: 18 · Next: 24 Flares' : 'Maxed: 24 Flares (+12)', shortDesc: 'Expand wing silver-iodide magazines' },
  { id: 'auxTankLevel', name: 'Auxiliary Wing Tank', maxLevel: 2, costs: [160, 320], statLine: (l) => l === 0 ? 'Next: 135% Fuel Tank' : l === 1 ? 'Active: 135% · Next: 170%' : 'Maxed: 170% Fuel Capacity', shortDesc: 'Extended loiter before runway refuel' },
  { id: 'deIceLevel', name: 'De-Icing Wing Boots', maxLevel: 2, costs: [200, 380], statLine: (l) => l === 0 ? 'Next: -35% Hail Damage' : l === 1 ? 'Active: -35% · Next: -70%' : 'Maxed: -70% Hail Core Damage', shortDesc: 'Shrugs off storm anvil ice turbulence' },
  { id: 'hullLevel', name: 'Reinforced Bush Hull', maxLevel: 2, costs: [190, 360], statLine: (l) => l === 0 ? 'Next: 135 Hull · +95 fpm Gear' : l === 1 ? 'Active: 135 · Next: 170 Hull' : 'Maxed: 170 Hull · +190 fpm', shortDesc: 'Tougher frame & softer touchdowns' },
  { id: 'propLevel', name: 'Supercharged Prop', maxLevel: 2, costs: [220, 420], statLine: (l) => l === 0 ? 'Next: +14% Climb · -3 kt Stall' : l === 1 ? 'Active: +14% · Next: +28%' : 'Maxed: +28% Climb · -6 kt Stall', shortDesc: 'Crisp high-altitude climb & slow flare' },
  { id: 'catalyzerLevel', name: 'Silver-Iodide Catalyzer', maxLevel: 2, costs: [240, 450], statLine: (l) => l === 0 ? 'Next: +18% Seed · +14% Rain' : l === 1 ? 'Active: +18% · Next: +36%' : 'Maxed: +36% Seed · +28% Rain', shortDesc: 'Triggers wider, longer Rain Walls' },
];

const cl = (label, x, y, z, radius = 78, priority = false, stormSample = false, initialSeed = 0) => ({
  label, x, y, z, radius, priority, stormSample,
  initialSeed: stormSample ? 100 : initialSeed,
  rainDuration: stormSample ? 65 : 30,
});

function defineMission(id, code, biomeId, title, goalType, brief, cfg, fires, clouds) {
  const elev = biomeId === 'golden-valley' ? 72 : biomeId === 'timber-ridge' ? 118 : 145;
  return {
    id, code, biomeId, title, goalType, brief, elevationFt: elev,
    windKts: cfg.wKts, windX: cfg.wx, windZ: cfg.wz,
    initialDamLevel: cfg.d0, targetDamLevel: cfg.dT,
    targetFireMax: cfg.fMax, targetSamples: cfg.smp ?? 0,
    requireLanding: Boolean(cfg.land), fireSpreadRate: cfg.spr, rewardCredits: cfg.cr,
    fires: fires.map(([x, z, radius]) => ({ x, z, radius })),
    clouds,
  };
}

export const MISSIONS = [
  // BIOME 1 — GOLDEN DROUGHT VALLEY (Sorties 1–5)
  defineMission(1, 'GV-01', 'golden-valley', 'First Rainwall', 'Douse Ridge Fire',
    'Pioneer cell A1 is raining on the ridge. Seed B2 and Catchment C3 to extinguish the blaze and refill Suncrest Dam.',
    { wKts: 7, wx: 2.2, wz: 0.5, d0: 0.36, dT: 0.48, fMax: 6, spr: 0.018, cr: 260 },
    [[45, -35, 118], [185, 72, 92], [255, -78, 82]],
    [cl('CUMULUS-A1', 35, 148, -42, 82, false, false, 100), cl('CUMULUS-B2', -165, 128, 96, 74, true, false, 50), cl('VALLEY-D4', 185, 142, 70, 82, true, false, 50), cl('CATCHMENT-C3', 310, 148, -95, 86, true, false, 50), cl('RIDGE-E5', 280, 152, -215, 76), cl('WEST-F6', -145, 142, 235, 72)]),
  defineMission(2, 'GV-02', 'golden-valley', 'Refill Dry Dam', 'Reservoir Refill',
    'Suncrest Dam sits at 26%. Seed catchment clouds above the gorge to reach 65% capacity.',
    { wKts: 9, wx: 4.5, wz: -1.1, d0: 0.26, dT: 0.65, fMax: 10, spr: 0.024, cr: 240 },
    [[180, -180, 86]],
    [cl('DAM-CELL-1', 380, 142, -120, 84, true), cl('DAM-CELL-2', 470, 148, -60, 80, true), cl('GORGE-3', 310, 144, -210, 78, true), cl('NORTH-4', 140, 138, -185, 74), cl('SOUTH-5', 240, 146, 140, 74), cl('BASIN-6', 520, 152, -190, 76)]),
  defineMission(3, 'GV-03', 'golden-valley', 'Carve Rainbreak', 'Firebreak Wall',
    'Twin dry scrub fronts race downwind. Soak a wet rainbreak across central valley.',
    { wKts: 11, wx: 5.5, wz: 1.8, d0: 0.34, dT: 0.46, fMax: 4, spr: 0.031, cr: 260 },
    [[60, -110, 96], [110, 130, 96]],
    [cl('BREAK-N1', 95, 140, -105, 80, true), cl('BREAK-S2', 140, 142, 125, 80, true), cl('MID-WALL-3', 230, 146, 15, 78), cl('DAM-4', 420, 150, -110, 82), cl('UPWIND-5', -60, 136, -10, 72), cl('FLANK-6', 310, 148, 170, 74)]),
  defineMission(4, 'GV-04', 'golden-valley', 'Valley Rescue', 'Protect & Rearm',
    'Shield Meadow Crossing ranch from flanking blazes and land cleanly on RWY 09 to rearm.',
    { wKts: 12, wx: 4.8, wz: -2.4, d0: 0.38, dT: 0.50, fMax: 3, land: true, spr: 0.029, cr: 290 },
    [[195, -15, 102], [290, -165, 88], [95, 175, 82]],
    [cl('RANCH-A1', 190, 138, -10, 80, true), cl('NORTH-B2', 285, 146, -160, 78, true), cl('SOUTH-C3', 105, 140, 170, 76, true), cl('DAM-D4', 430, 152, -95, 82), cl('RIDGE-E5', 340, 154, 95, 76), cl('WEST-F6', -70, 135, -140, 72)]),
  defineMission(5, 'GV-05', 'golden-valley', 'Suncrest Surge', 'Dual Fire & Dam',
    'Extinguish the canyon blaze AND lift Suncrest Reservoir past 72% under brisk crosswind.',
    { wKts: 14, wx: 5.2, wz: 3.6, d0: 0.30, dT: 0.72, fMax: 4, spr: 0.032, cr: 320 },
    [[170, -90, 98], [260, 110, 92]],
    [cl('FIRE-A1', 165, 140, -85, 80, true), cl('FIRE-B2', 255, 145, 105, 78, true), cl('DAM-C3', 410, 148, -115, 84, true), cl('DAM-D4', 495, 154, -45, 80, true), cl('VALLEY-E5', 35, 136, 170, 72), cl('GORGE-F6', 360, 152, -220, 76)]),

  // BIOME 2 — TIMBER RIDGE (Sorties 6–10)
  defineMission(6, 'TR-06', 'timber-ridge', 'Crown Fire Front', 'Douse Timber Ridge',
    'Fast pine-crown blazes sweep across high timber ridges. Chain flares along the ridge line.',
    { wKts: 12, wx: 6.0, wz: 1.5, d0: 0.40, dT: 0.50, fMax: 4, spr: 0.036, cr: 340 },
    [[120, -140, 98], [255, -40, 98], [175, 145, 88]],
    [cl('PINE-N1', 120, 158, -135, 80, true), cl('CROWN-C2', 255, 162, -35, 80, true), cl('RIDGE-S3', 180, 156, 140, 78, true), cl('PEAK-4', 400, 168, -120, 82), cl('DRIFT-5', -30, 154, -60, 74), cl('EAST-6', 340, 164, 135, 76)]),
  defineMission(7, 'TR-07', 'timber-ridge', 'Watchtower Relief', 'Save Lookout & Land',
    'Douse fires encircling Pinecrest Watchtower, then execute a smooth touchdown on RWY 09.',
    { wKts: 14, wx: 5.5, wz: -3.2, d0: 0.42, dT: 0.52, fMax: 3, land: true, spr: 0.035, cr: 360 },
    [[210, -195, 102], [310, 35, 95]],
    [cl('TOWER-A1', 205, 162, -190, 82, true), cl('SLOPE-B2', 305, 160, 30, 80, true), cl('CREEK-C3', 430, 166, -105, 82), cl('PASS-D4', 65, 154, 140, 76), cl('WEST-E5', -80, 152, -130, 74), cl('SUMMIT-F6', 360, 170, -240, 78)]),
  defineMission(8, 'TR-08', 'timber-ridge', 'Storm Sample Run', 'Barometric Sample',
    'Skirt 2 active storm cells to capture barometric samples without taking fatal hail damage.',
    { wKts: 15, wx: 6.4, wz: 2.8, d0: 0.44, dT: 0.54, fMax: 6, smp: 2, spr: 0.030, cr: 380 },
    [[185, 75, 95]],
    [cl('ANVIL-S1', 230, 162, -140, 84, true, true), cl('ANVIL-S2', 410, 168, 110, 84, true, true), cl('TIMBER-C3', 185, 156, 70, 80, true), cl('DAM-D4', 435, 164, -115, 80), cl('RIDGE-E5', 20, 152, -180, 74), cl('VALLEY-F6', -70, 150, 160, 74)]),
  defineMission(9, 'TR-09', 'timber-ridge', 'Twin Fork Inferno', 'Dual Valley Fire',
    'Two timber canyons burn simultaneously. Rearm flares at RWY 09 mid-sortie if ammo runs dry.',
    { wKts: 15, wx: 6.8, wz: -2.0, d0: 0.35, dT: 0.50, fMax: 4, spr: 0.038, cr: 400 },
    [[145, -210, 102], [280, -80, 96], [165, 190, 98]],
    [cl('FORK-N1', 145, 160, -205, 82, true), cl('FORK-M2', 275, 164, -75, 80, true), cl('FORK-S3', 165, 158, 185, 82, true), cl('DAM-4', 430, 168, -120, 84), cl('UPWIND-5', -20, 154, 20, 76), cl('CREST-6', 350, 166, 150, 78)]),
  defineMission(10, 'TR-10', 'timber-ridge', 'High-Pass Monsoon', 'Summit Deluge',
    'Thin mountain air demands climb throttle discipline. Douse the summit and top off the dam.',
    { wKts: 16, wx: 7.0, wz: 3.1, d0: 0.32, dT: 0.74, fMax: 4, land: true, spr: 0.037, cr: 440 },
    [[190, -120, 100], [280, 130, 96]],
    [cl('SUMMIT-1', 185, 168, -115, 82, true), cl('RIDGE-2', 275, 166, 125, 80, true), cl('DAM-3', 410, 170, -110, 84, true), cl('DAM-4', 490, 172, -40, 82, true), cl('PASS-5', 40, 158, -210, 76), cl('SOUTH-6', 95, 156, 220, 76)]),

  // BIOME 3 — DUSK CALDERA (Sorties 11–15)
  defineMission(11, 'DC-11', 'dusk-caldera', 'Dusk Lightning Patrol', 'Intercept & Sample',
    'Dry dusk lightning sparks fires along the volcanic rim. Sample 1 storm cell and kill the fires.',
    { wKts: 15, wx: 6.2, wz: -3.4, d0: 0.38, dT: 0.50, fMax: 4, smp: 1, spr: 0.039, cr: 460 },
    [[165, -145, 98], [245, 115, 94]],
    [cl('BOLT-A1', 330, 168, -30, 84, true, true), cl('RIM-N2', 160, 162, -140, 82, true), cl('RIM-S3', 240, 164, 110, 80, true), cl('CALDERA-4', 430, 170, -120, 84), cl('WEST-5', -30, 158, -90, 76), cl('ASH-6', 110, 160, 215, 76)]),
  defineMission(12, 'DC-12', 'dusk-caldera', 'Caldera Rim Shield', 'Contain 3 Fronts',
    'Three cinder blazes ring the caldera rim at twilight. Build overlapping Rain Walls fast.',
    { wKts: 16, wx: 7.2, wz: 2.4, d0: 0.36, dT: 0.52, fMax: 4, spr: 0.041, cr: 480 },
    [[135, -190, 98], [265, -20, 98], [180, 170, 96]],
    [cl('RIM-1', 135, 166, -185, 82, true), cl('CORE-2', 265, 168, -15, 82, true), cl('SOUTH-3', 180, 164, 165, 82, true), cl('DAM-4', 430, 172, -115, 84), cl('DRIFT-5', -40, 160, 40, 76), cl('CREST-6', 365, 170, 145, 78)]),
  defineMission(13, 'DC-13', 'dusk-caldera', 'Nightfall Approach', 'Dusk ILS Landing',
    'Douse the dusk ridge fires and trust RWY 09 PAPI beacons for a precision sunset landing.',
    { wKts: 17, wx: 6.5, wz: -4.2, d0: 0.40, dT: 0.56, fMax: 3, land: true, spr: 0.040, cr: 510 },
    [[195, -95, 102], [295, 120, 96]],
    [cl('DUSK-1', 190, 166, -90, 84, true), cl('RIDGE-2', 290, 168, 115, 82, true), cl('DAM-3', 430, 170, -115, 84), cl('NORTH-4', 75, 160, -220, 78), cl('WEST-5', -75, 158, 150, 76), cl('EAST-6', 460, 172, 60, 80)]),
  defineMission(14, 'DC-14', 'dusk-caldera', 'Basin Deluge', 'Emergency Dam Fill',
    'Cooling reservoir is critical at 22%. Flood the gorge to 78% while beating back rim fires.',
    { wKts: 18, wx: 7.4, wz: 3.4, d0: 0.22, dT: 0.78, fMax: 5, spr: 0.042, cr: 550 },
    [[165, -135, 98], [255, 125, 94]],
    [cl('BASIN-1', 390, 166, -120, 86, true), cl('BASIN-2', 485, 170, -55, 84, true), cl('GORGE-3', 325, 168, -215, 82, true), cl('RIM-N4', 160, 162, -130, 80, true), cl('RIM-S5', 250, 164, 120, 80), cl('WEST-6', 10, 158, -10, 76)]),
  defineMission(15, 'DC-15', 'dusk-caldera', 'Operation Rainmaker', 'Grand Finale Sortie',
    'Douse 3 caldera fire fronts, sample 1 storm anvil, fill dam to 75%, and land safely on RWY 09.',
    { wKts: 19, wx: 7.6, wz: -3.6, d0: 0.30, dT: 0.75, fMax: 4, smp: 1, land: true, spr: 0.044, cr: 750 },
    [[140, -175, 102], [255, 10, 100], [175, 185, 96]],
    [cl('ANVIL-OMEGA', 355, 172, -15, 86, true, true), cl('CALDERA-N1', 140, 166, -170, 84, true), cl('CALDERA-M2', 255, 168, 15, 82, true), cl('CALDERA-S3', 175, 164, 180, 82, true), cl('DAM-4', 435, 172, -120, 86, true), cl('DAM-5', 495, 174, -45, 82, true)]),
];

export function getBiome(biomeId) {
  return BIOMES.find((b) => b.id === biomeId) ?? BIOMES[0];
}

export function getMission(id) {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

export function checkMissionProgress(mission, fireSim, weather, hasLandedAfterGoals) {
  const firesCleared = fireSim.activeFireCount <= mission.targetFireMax;
  const damFilled = fireSim.damLevel >= mission.targetDamLevel;
  const samplesDone = weather.samplesCollected >= mission.targetSamples;
  const airGoalsDone = firesCleared && damFilled && samplesDone;
  return {
    firesCleared, damFilled, samplesDone, airGoalsDone,
    completed: airGoalsDone && (!mission.requireLanding || hasLandedAfterGoals),
    failedValleyBurned: fireSim.valleySavedRatio < 0.35,
  };
}

export function computeSortieDebrief(mission, fireSim, weather, resources, bestTouchdown, elapsedSec) {
  const savedPct = Math.round(fireSim.valleySavedRatio * 100);
  const regreenPct = Math.min(100, Math.round(fireSim.regreenRatio * 680));
  const damPct = Math.round(fireSim.damLevel * 100);
  const damAddedPct = Math.max(0, Math.round((fireSim.damLevel - mission.initialDamLevel) * 100));
  const fuelPct = Math.round((resources.fuel / resources.maxFuel) * 100);
  const hullPct = Math.round((resources.hull / resources.maxHull) * 100);

  let stars = 1;
  if (savedPct >= 74 && hullPct >= 60) stars = 2;
  if (savedPct >= 86 && hullPct >= 82 && (bestTouchdown?.grade === 'S' || bestTouchdown?.grade === 'A' || !mission.requireLanding)) stars = 3;

  const honors = [];
  if (weather.totalCloudsSeeded >= 2) honors.push('Rainwall Architect');
  if (bestTouchdown?.grade === 'S') honors.push('Feather Touchdown');
  if (damAddedPct >= 14) honors.push('Watershed Saver');
  if (resources.hailDamageTaken < 6) honors.push('Storm Skirt Ace');
  if (honors.length === 0) honors.push('Valley Rainmaker');

  return {
    missionId: mission.id, code: mission.code, title: mission.title, stars,
    landingGrade: bestTouchdown?.grade ?? 'A',
    touchdownSummary: bestTouchdown
      ? `${bestTouchdown.sinkFpm} fpm · ${bestTouchdown.bankDeg}° bank · ${bestTouchdown.kts} kts · Centerline ${bestTouchdown.offsetM}m`
      : 'Airborne Sortie Cleared · Optional Runway Rearm Ready',
    savedPct, regreenPct, firesExtinguished: fireSim.firesExtinguished, initialFires: fireSim.initialFireCount,
    damPct, damAddedPct, rainMm: Math.round(weather.totalRainProducedMm), cloudsSeeded: weather.totalCloudsSeeded,
    fuelPct, hullPct, elapsedSec: Math.round(elapsedSec),
    creditsEarned: mission.rewardCredits + stars * 50 + (bestTouchdown?.grade === 'S' ? 60 : 0),
    honors: honors.slice(0, 3),
  };
}
