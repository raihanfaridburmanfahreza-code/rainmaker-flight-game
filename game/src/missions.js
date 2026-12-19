// missions.js — 24 cloud-seeding sorties across 4 biomes + 12 RM-4 Hangar upgrades + mid-sortie divert alerts.

export const BIOMES = [
  { id: 'golden-valley', name: 'Golden Drought Valley', shortName: 'GOLDEN VALLEY', subtitle: 'Ochre Basin & Suncrest Dam', skyTop: 0x1a68c4, skyMid: 0x5aaae3, skyHorizon: 0xf7d89c, fogColor: 0xecd3a2, sunColor: 0xfff3cf, sunIntensity: 3.15, hemiSky: 0x92d2fa, hemiGround: 0xb98245, dryColor: [.80, .62, .34], wetColor: [.14, .62, .28], ridgeAmp: 68, snowPeaks: false },
  { id: 'timber-ridge', name: 'Timber Ridge', shortName: 'TIMBER RIDGE', subtitle: 'Alpine Pines & Smoke Peaks', skyTop: 0x1f599a, skyMid: 0x6096c4, skyHorizon: 0xdfc8a6, fogColor: 0xd0bc9e, sunColor: 0xffe6bb, sunIntensity: 2.85, hemiSky: 0x84bae2, hemiGround: 0x6b563c, dryColor: [.58, .50, .31], wetColor: [.13, .55, .27], ridgeAmp: 96, snowPeaks: false },
  { id: 'dusk-caldera', name: 'Dusk Caldera', shortName: 'DUSK CALDERA', subtitle: 'Amber Rim & Dry Lightning', skyTop: 0x1c2554, skyMid: 0x6d4468, skyHorizon: 0xf28c4e, fogColor: 0xa8644a, sunColor: 0xffa85e, sunIntensity: 2.75, hemiSky: 0xe08a64, hemiGround: 0x3c2b28, dryColor: [.49, .37, .29], wetColor: [.16, .52, .36], ridgeAmp: 112, snowPeaks: false },
  { id: 'alpine-dam', name: 'Alpine Dam', shortName: 'ALPINE DAM', subtitle: 'Snow Gorge & High Shear', skyTop: 0x144e9e, skyMid: 0x5094d8, skyHorizon: 0xdcebf8, fogColor: 0xc6dcf0, sunColor: 0xfff8e6, sunIntensity: 3.05, hemiSky: 0xa2d6ff, hemiGround: 0x5c646e, dryColor: [.64, .58, .44], wetColor: [.16, .58, .34], ridgeAmp: 124, snowPeaks: true },
];

export const HANGAR_UPGRADES = [
  ['flareRackLevel', 'Dual Flare Racks', 160, 320, '+6 Flares (18)', '+12 Flares (24)', 'MAX 24 Flares'],
  ['auxTankLevel', 'Aux Wing Tank', 150, 300, '+35% Fuel', '+70% Fuel', 'MAX 170% Fuel'],
  ['deIceLevel', 'De-Icing Boots', 180, 340, '-32% Hail Dmg', '-64% Hail Dmg', 'MAX -64% Hail'],
  ['hullLevel', 'Bush Hull Frame', 170, 330, '+35 Hull/Gear', '+70 Hull/Gear', 'MAX 170 Hull'],
  ['propLevel', 'Supercharged Prop', 200, 380, '+14% Climb', '+28% Climb', 'MAX +28% Clmb'],
  ['catalyzerLevel', 'AgI Catalyzer', 210, 400, '+18% Rain Area', '+36% Rain Area', 'MAX +36% Rain'],
  ['stolSlatsLevel', 'STOL Wing Slats', 180, 350, '-4 kt Stall', '-8 kt Stall', 'MAX -8 kt Stl'],
  ['radarAltLevel', 'Radar Altimeter', 160, 310, '+18% Glide', '+36% Glide', 'MAX +36% Gld'],
  ['pitotHeatLevel', 'Storm Pitot Heat', 170, 330, '-12% Ice Drag', '-24% Ice Drag', 'MAX -24% Ice'],
  ['quickReloadLevel', 'Quick-Load Rails', 190, 360, '+2 Flr & RoF', '+4 Flr & RoF', 'MAX Rapid RoF'],
  ['kevlarFlapsLevel', 'Kevlar Flaps', 180, 350, '+15 Hull/Lift', '+30 Hull/Lift', 'MAX Bush Flp'],
  ['rainRadarLevel', 'Rain-Radar Pod', 200, 390, '+120m Lock', '+240m Lock', 'MAX +240m Lck'],
].map(([id, name, c1, c2, s0, s1, s2]) => ({ id, name, maxLevel: 2, costs: [c1, c2], statLine: (l) => (l === 0 ? s0 : l === 1 ? s1 : s2) }));

// Cloud tuple: [label, x, y, z, radius, flags] where flags bitmask: 1=priority, 2=stormSample, 4=seed50, 8=seed100
const BIDS = ['golden-valley', 'timber-ridge', 'dusk-caldera', 'alpine-dam'], ELV = [72, 118, 145, 210];
const m = (id, code, bi, title, goalType, brief, cfg, fires, clouds) => ({
  id, code, biomeId: BIDS[bi], title, goalType, brief, elevationFt: ELV[bi],
  windKts: cfg[0], windX: cfg[1], windZ: cfg[2], initialDamLevel: cfg[3], targetDamLevel: cfg[4],
  targetFireMax: cfg[5], fireSpreadRate: cfg[6], rewardCredits: cfg[7], requireLanding: Boolean(cfg[8]),
  targetSamples: cfg[9] ?? 0, divertCall: cfg[10] ?? null,
  fires: fires.map(([x, z, radius]) => ({ x, z, radius })),
  clouds: clouds.map(([label, x, y, z, radius = 78, fl = 0]) => ({
    label, x, y, z, radius, priority: Boolean(fl & 1), stormSample: Boolean(fl & 2),
    initialSeed: (fl & 2) || (fl & 8) ? 100 : (fl & 4) ? 50 : 0, rainDuration: (fl & 2) ? 65 : 32,
  })),
});

export const MISSIONS = [
  m(1, 'GV-01', 0, 'First Rainwall', 'Douse Ridge', 'CUMULUS-A1 pours on the ridge. Seed CUMULUS-B2 & CATCHMENT-C3 to kill fires and fill Dam.',
    [7, 2.2, .5, .38, .48, 6, .018, 260, 0, 0], [[45, -35, 118], [185, 72, 92], [255, -78, 82]],
    [['CUMULUS-A1', 35, 148, -42, 82, 8], ['CUMULUS-B2', -220, 114, 126, 74, 5], ['VALLEY-D4', 185, 142, 70, 82, 5], ['CATCHMENT-C3', 310, 148, -95, 86, 5], ['RIDGE-E5', 280, 152, -215, 76, 0], ['WEST-F6', -145, 142, 235, 72, 0]]),
  m(2, 'GV-02', 0, 'Refill Dry Dam', 'Dam Refill', 'Suncrest Dam sits at 26%. Seed gorge catchment cells past 65% capacity.',
    [9, 4.5, -1.1, .26, .65, 10, .024, 240, 0, 0], [[180, -180, 86]],
    [['DAM-CELL-1', 380, 142, -120, 84, 1], ['DAM-CELL-2', 470, 148, -60, 80, 1], ['GORGE-3', 310, 144, -210, 78, 1], ['NORTH-4', 140, 138, -185, 74, 0], ['SOUTH-5', 240, 146, 140, 74, 0]]),
  m(3, 'GV-03', 0, 'Carve Rainbreak', 'Firebreak', 'Twin dry scrub fronts race downwind. Soak a wet rainbreak across valley.',
    [11, 5.5, 1.8, .34, .46, 4, .031, 260, 0, 0], [[60, -110, 96], [110, 130, 96]],
    [['BREAK-N1', 95, 140, -105, 80, 1], ['BREAK-S2', 140, 142, 125, 80, 1], ['MID-WALL-3', 230, 146, 15, 78, 0], ['DAM-4', 420, 150, -110, 82, 0], ['UPWIND-5', -60, 136, -10, 72, 0]]),
  m(4, 'GV-04', 0, 'Valley Rescue', 'Protect & Land', 'Shield Meadow Ranch from flanking fires and land cleanly on RWY 09.',
    [12, 4.8, -2.4, .38, .50, 3, .029, 290, 1, 0], [[195, -15, 102], [290, -165, 88], [95, 175, 82]],
    [['RANCH-A1', 190, 138, -10, 80, 1], ['NORTH-B2', 285, 146, -160, 78, 1], ['SOUTH-C3', 105, 140, 170, 76, 1], ['DAM-D4', 430, 152, -95, 82, 0], ['RIDGE-E5', 340, 154, 95, 76, 0]]),
  m(5, 'GV-05', 0, 'Suncrest Surge', 'Fire & Dam', 'Douse canyon fires and lift Suncrest Reservoir past 72% in crosswind.',
    [14, 5.2, 3.6, .30, .72, 4, .032, 320, 0, 0], [[170, -90, 98], [260, 110, 92]],
    [['FIRE-A1', 165, 140, -85, 80, 1], ['FIRE-B2', 255, 145, 105, 78, 1], ['DAM-C3', 410, 148, -115, 84, 1], ['DAM-D4', 495, 154, -45, 80, 1], ['VALLEY-E5', 35, 136, 170, 72, 0]]),
  m(6, 'GV-06', 0, 'Bingo Divert', 'Storm Divert', 'Heatwave drains fuel fast. Rearm on RWY 09 at Bingo before east fires.',
    [15, 6.0, 2.2, .34, .56, 4, .033, 340, 1, 0, 'CROSSWIND 15KT'], [[140, -140, 98], [270, 85, 96]],
    [['GUST-A1', 140, 142, -135, 80, 1], ['GUST-B2', 265, 146, 80, 80, 1], ['DAM-C3', 420, 150, -110, 84, 1], ['SOUTH-D4', 60, 140, 195, 76, 0], ['WEST-E5', -80, 138, -80, 74, 0]]),
  m(7, 'TR-07', 1, 'Crown Fire', 'Timber Ridge', 'Pine-crown fires sweep high ridges. Chain flares along the ridge line.',
    [12, 6.0, 1.5, .40, .50, 4, .036, 340, 0, 0], [[120, -140, 98], [255, -40, 98], [175, 145, 88]],
    [['PINE-N1', 120, 158, -135, 80, 1], ['CROWN-C2', 255, 162, -35, 80, 1], ['RIDGE-S3', 180, 156, 140, 78, 1], ['PEAK-4', 400, 168, -120, 82, 0], ['DRIFT-5', -30, 154, -60, 74, 0]]),
  m(8, 'TR-08', 1, 'Watchtower', 'Save & Land', 'Douse fires ringing Watchtower, then execute a clean RWY 09 touchdown.',
    [14, 5.5, -3.2, .42, .52, 3, .035, 360, 1, 0], [[210, -195, 102], [310, 35, 95]],
    [['TOWER-A1', 205, 162, -190, 82, 1], ['SLOPE-B2', 305, 160, 30, 80, 1], ['CREEK-C3', 430, 166, -105, 82, 0], ['PASS-D4', 65, 154, 140, 76, 0], ['WEST-E5', -80, 152, -130, 74, 0]]),
  m(9, 'TR-09', 1, 'Storm Sample', 'Core Sample', 'Skirt 2 active hail anvils to log barometric samples without fatal hail.',
    [15, 6.4, 2.8, .44, .54, 6, .030, 380, 0, 2], [[185, 75, 95]],
    [['ANVIL-S1', 230, 162, -140, 84, 3], ['ANVIL-S2', 410, 168, 110, 84, 3], ['TIMBER-C3', 185, 156, 70, 80, 1], ['DAM-D4', 435, 164, -115, 80, 0], ['RIDGE-E5', 20, 152, -180, 74, 0]]),
  m(10, 'TR-10', 1, 'Twin Inferno', 'Dual Canyon', 'Two timber forks burn at once. Rearm flares on RWY 09 if racks run dry.',
    [15, 6.8, -2.0, .35, .50, 4, .038, 400, 0, 0], [[145, -210, 102], [280, -80, 96], [165, 190, 98]],
    [['FORK-N1', 145, 160, -205, 82, 1], ['FORK-M2', 275, 164, -75, 80, 1], ['FORK-S3', 165, 158, 185, 82, 1], ['DAM-4', 430, 168, -120, 84, 0], ['UPWIND-5', -20, 154, 20, 76, 0]]),
  m(11, 'TR-11', 1, 'Hail Squall', 'Storm Divert', 'Hail squall builds mid-sortie. Push flares or divert RWY 09 for repair.',
    [16, 7.0, 3.1, .36, .62, 4, .037, 430, 1, 0, 'HAIL SQUALL'], [[185, -135, 100], [275, 120, 96]],
    [['SQUALL-1', 180, 166, -130, 82, 3], ['RIDGE-2', 270, 164, 115, 80, 1], ['DAM-3', 420, 170, -110, 84, 1], ['PASS-4', 40, 158, -210, 76, 0], ['SOUTH-5', 95, 156, 220, 76, 0]]),
  m(12, 'TR-12', 1, 'Summit Deluge', 'Peak Monsoon', 'Thin ridge air tests climb throttle. Douse summit and fill Suncrest Dam.',
    [17, 7.2, -2.6, .32, .74, 4, .038, 450, 1, 0], [[190, -120, 100], [280, 130, 96]],
    [['SUMMIT-1', 185, 168, -115, 82, 1], ['RIDGE-2', 275, 166, 125, 80, 1], ['DAM-3', 410, 170, -110, 84, 1], ['DAM-4', 490, 172, -40, 82, 1], ['PASS-5', 40, 158, -210, 76, 0]]),
  m(13, 'DC-13', 2, 'Dusk Patrol', 'Sample & Kill', 'Dry dusk lightning ignites the rim. Sample 1 storm cell and kill fires.',
    [15, 6.2, -3.4, .38, .50, 4, .039, 460, 0, 1], [[165, -145, 98], [245, 115, 94]],
    [['BOLT-A1', 330, 168, -30, 84, 3], ['RIM-N2', 160, 162, -140, 82, 1], ['RIM-S3', 240, 164, 110, 80, 1], ['CALDERA-4', 430, 170, -120, 84, 0], ['WEST-5', -30, 158, -90, 76, 0]]),
  m(14, 'DC-14', 2, 'Caldera Rim', '3 Fire Fronts', 'Three cinder blazes ring the twilight rim. Build overlapping Rain Walls.',
    [16, 7.2, 2.4, .36, .52, 4, .041, 480, 0, 0], [[135, -190, 98], [265, -20, 98], [180, 170, 96]],
    [['RIM-1', 135, 166, -185, 82, 1], ['CORE-2', 265, 168, -15, 82, 1], ['SOUTH-3', 180, 164, 165, 82, 1], ['DAM-4', 430, 172, -115, 84, 0], ['DRIFT-5', -40, 160, 40, 76, 0]]),
  m(15, 'DC-15', 2, 'Nightfall PAPI', 'Dusk Landing', 'Douse dusk ridge fires and trust RWY 09 PAPI 2W/2R for twilight landing.',
    [17, 6.5, -4.2, .40, .56, 3, .040, 510, 1, 0], [[195, -95, 102], [295, 120, 96]],
    [['DUSK-1', 190, 166, -90, 84, 1], ['RIDGE-2', 290, 168, 115, 82, 1], ['DAM-3', 430, 170, -115, 84, 0], ['NORTH-4', 75, 160, -220, 78, 0], ['EAST-5', 460, 172, 60, 80, 0]]),
  m(16, 'DC-16', 2, 'Ash Shear', 'Storm Divert', 'Volcanic shear spikes crosswind. Manage fuel margin and sample anvil.',
    [18, 7.0, 4.5, .34, .60, 4, .041, 530, 1, 1, 'SHEAR 18KT'], [[175, -145, 98], [260, 110, 96]],
    [['SHEAR-S1', 310, 170, -20, 84, 3], ['ASH-N2', 170, 164, -140, 82, 1], ['ASH-S3', 255, 166, 105, 80, 1], ['DAM-4', 430, 170, -115, 84, 0], ['WEST-5', -20, 160, 20, 76, 0]]),
  m(17, 'DC-17', 2, 'Basin Deluge', 'Dam Fill 78%', 'Reservoir critical at 22%. Flood Suncrest Dam to 78% against rim fires.',
    [18, 7.4, 3.4, .22, .78, 5, .042, 560, 0, 0], [[165, -135, 98], [255, 125, 94]],
    [['BASIN-1', 390, 166, -120, 86, 1], ['BASIN-2', 485, 170, -55, 84, 1], ['GORGE-3', 325, 168, -215, 82, 1], ['RIM-N4', 160, 162, -130, 80, 1], ['RIM-S5', 250, 164, 120, 80, 0]]),
  m(18, 'DC-18', 2, 'Caldera Final', 'Gauntlet', 'Douse 3 twilight fronts, sample anvil, fill dam 72%, and land RWY 09.',
    [19, 7.6, -3.6, .30, .72, 4, .043, 620, 1, 1], [[140, -175, 102], [255, 10, 100], [175, 185, 96]],
    [['ANVIL-C1', 355, 172, -15, 86, 3], ['CALDERA-N1', 140, 166, -170, 84, 1], ['CALDERA-M2', 255, 168, 15, 82, 1], ['CALDERA-S3', 175, 164, 180, 82, 1], ['DAM-4', 435, 172, -120, 86, 1]]),
  m(19, 'AD-19', 3, 'High Gorge', 'Thin-Air Seed', 'Thin gorge air cuts climb margin. Keep > 62 kts seeding upper dam cells.',
    [16, 6.4, 2.8, .30, .66, 5, .036, 580, 0, 0], [[165, -135, 96], [260, 95, 94]],
    [['ALPINE-1', 165, 172, -130, 84, 1], ['GORGE-2', 395, 176, -115, 86, 1], ['CREST-3', 260, 174, 90, 82, 1], ['DAM-4', 485, 178, -50, 82, 1], ['WEST-5', -35, 166, 35, 76, 0]]),
  m(20, 'AD-20', 3, 'Glacier Shear', 'Crosswind', 'Katabatic crosswinds rake RWY 09. Kill gorge fires and nail centerline.',
    [19, 6.2, -5.4, .36, .56, 4, .038, 620, 1, 0], [[180, -165, 100], [295, 70, 96]],
    [['SHEAR-N1', 180, 174, -160, 84, 1], ['SHEAR-S2', 295, 174, 65, 82, 1], ['DAM-C3', 425, 178, -115, 86, 1], ['PEAK-D4', 65, 168, 175, 78, 0], ['PASS-E5', -60, 166, -120, 76, 0]]),
  m(21, 'AD-21', 3, 'Ice Anvils', '2 Samples', 'Twin freezing anvils tower over Alpine Dam. Sample both storm edges.',
    [18, 7.1, 3.4, .38, .60, 5, .036, 660, 0, 2], [[190, 45, 98]],
    [['FROST-S1', 225, 176, -155, 86, 3], ['FROST-S2', 415, 178, 95, 86, 3], ['GORGE-C3', 190, 170, 45, 82, 1], ['DAM-D4', 445, 176, -120, 84, 0], ['WEST-E5', -30, 166, -40, 76, 0]]),
  m(22, 'AD-22', 3, 'Spillway Surge', 'Dam Fill 84%', 'Hydro turbines need head pressure. Flood Alpine Reservoir to 84%.',
    [19, 7.5, -2.8, .24, .84, 5, .040, 700, 0, 0], [[150, -120, 96], [240, 125, 96]],
    [['HYDRO-1', 385, 174, -120, 88, 1], ['HYDRO-2', 485, 178, -55, 86, 1], ['HYDRO-3', 325, 176, -210, 84, 1], ['RIDGE-4', 150, 170, -115, 82, 1], ['SOUTH-5', 240, 172, 120, 82, 0]]),
  m(23, 'AD-23', 3, 'Bingo Blizzard', 'Divert Rearm', 'Severe hail triggers RWY 09 divert. Rearm mid-sortie to clear 3 fronts.',
    [20, 7.8, 4.8, .34, .64, 3, .042, 740, 1, 0, 'BLIZZARD HAIL'], [[135, -185, 100], [260, -15, 100], [175, 175, 96]],
    [['BLIZZ-N1', 135, 174, -180, 84, 3], ['BLIZZ-M2', 260, 176, -15, 84, 1], ['BLIZZ-S3', 175, 172, 170, 84, 1], ['DAM-4', 430, 178, -115, 86, 1], ['UPWIND-5', -35, 168, 25, 76, 0]]),
  m(24, 'AD-24', 3, 'Op Rainmaker', 'Grand Finale', 'Douse 3 alpine fronts, sample 2 anvils, fill Dam 80%, and land RWY 09.',
    [21, 8.0, -4.2, .28, .80, 3, .045, 900, 1, 2, 'SUPERCELL'], [[140, -175, 104], [255, 10, 102], [175, 185, 98]],
    [['OMEGA-S1', 355, 180, -15, 88, 3], ['OMEGA-S2', 210, 176, -165, 86, 3], ['ALP-M2', 255, 174, 15, 84, 1], ['ALP-S3', 175, 172, 180, 84, 1], ['DAM-4', 435, 178, -120, 88, 1], ['DAM-5', 495, 180, -45, 84, 1]]),
];

export const getBiome = (id) => BIOMES.find((b) => b.id === id) ?? BIOMES[0];
export const getMission = (id) => MISSIONS.find((x) => x.id === id) ?? MISSIONS[0];

export function checkMissionProgress(mission, fireSim, weather, hasLandedAfterGoals) {
  const firesCleared = fireSim.activeFireCount <= mission.targetFireMax;
  const damFilled = fireSim.damLevel >= mission.targetDamLevel;
  const samplesDone = weather.samplesCollected >= mission.targetSamples;
  const airGoalsDone = firesCleared && damFilled && samplesDone;
  return { firesCleared, damFilled, samplesDone, airGoalsDone, completed: airGoalsDone && (!mission.requireLanding || hasLandedAfterGoals), failedValleyBurned: fireSim.valleySavedRatio < 0.35 };
}

export function computeSortieDebrief(mission, fireSim, weather, resources, bestTouchdown, elapsedSec) {
  const savedPct = Math.round(fireSim.valleySavedRatio * 100), regreenPct = Math.min(100, Math.round(fireSim.regreenRatio * 680));
  const damPct = Math.round(fireSim.damLevel * 100), damAddedPct = Math.max(0, Math.round((fireSim.damLevel - mission.initialDamLevel) * 100));
  const fuelPct = Math.round((resources.fuel / resources.maxFuel) * 100), hullPct = Math.round((resources.hull / resources.maxHull) * 100);
  let stars = 1;
  if (savedPct >= 74 && hullPct >= 60) stars = 2;
  if (savedPct >= 86 && hullPct >= 82 && (bestTouchdown?.grade === 'S' || bestTouchdown?.grade === 'A' || !mission.requireLanding)) stars = 3;
  const honors = [];
  if (weather.totalCloudsSeeded >= 2) honors.push('Rainwall Architect');
  if (bestTouchdown?.grade === 'S') honors.push('Feather Touchdown');
  if (damAddedPct >= 14) honors.push('Watershed Saver');
  if (resources.hailDamageTaken < 6) honors.push('Storm Skirt Ace');
  if (!honors.length) honors.push('Valley Rainmaker');
  return {
    missionId: mission.id, code: mission.code, title: mission.title, stars, landingGrade: bestTouchdown?.grade ?? 'A',
    touchdownSummary: bestTouchdown ? `${bestTouchdown.sinkFpm} fpm · ${bestTouchdown.bankDeg}° bank · ${bestTouchdown.kts} kts · Centerline ${bestTouchdown.offsetM}m` : 'Airborne Sortie Cleared · Optional Runway Rearm Ready',
    savedPct, regreenPct, firesExtinguished: fireSim.firesExtinguished, initialFires: fireSim.initialFireCount,
    damPct, damAddedPct, rainMm: Math.round(weather.totalRainProducedMm), cloudsSeeded: weather.totalCloudsSeeded,
    fuelPct, hullPct, elapsedSec: Math.round(elapsedSec),
    creditsEarned: mission.rewardCredits + stars * 50 + (bestTouchdown?.grade === 'S' ? 60 : 0), honors: honors.slice(0, 3),
  };
}
