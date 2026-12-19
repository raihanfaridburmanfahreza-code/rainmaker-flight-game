// main.js — RAINMAKER main flight loop, camera rig, sortie progression, and state coordinator.

import { createFlightState, stepFlightPhysics, headingDegFromYaw } from './flight-physics.js';
import { createWeatherSystem, fireSilverIodideFlare, stepWeatherSystem, findPriorityTargetCloud } from './weather-seeding.js';
import { createFireSimulation, stepFireSimulation } from './fire-sim.js';
import { evaluateTouchdown, evaluateMidairFailure } from './landing-audit.js';
import { createResourceState, stepResourceState, applyRunwayRearm } from './fuel-damage.js';
import { MISSIONS, getBiome, getMission, checkMissionProgress, computeSortieDebrief } from './missions.js';

import * as THREE from '../vendor/three.min.js';
import { createInputController } from './input.js';
import { createAircraftModel } from './aircraft-model.js';
import { createGroundSampler, createTerrainWorld } from './terrain-world.js';
import { createSkyAndWeatherVisuals } from './sky-clouds.js';
import { createAudioEngine } from './audio.js';
import { createInstrumentsHUD } from './instruments-hud.js';
import { createCampaignUI } from './campaign-ui.js';

const campaign = {
  credits: 420,
  stars: {},
  upgrades: { flareRackLevel: 0, auxTankLevel: 0, deIceLevel: 0, hullLevel: 0, propLevel: 0, catalyzerLevel: 0 },
  selectedMissionId: 1,
};

function loadProgress() {
  try {
    const raw = window.localStorage.getItem('rainmaker_campaign_v2');
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (typeof saved.credits === 'number') campaign.credits = saved.credits;
    if (saved.stars && typeof saved.stars === 'object') Object.assign(campaign.stars, saved.stars);
    if (saved.upgrades && typeof saved.upgrades === 'object') Object.assign(campaign.upgrades, saved.upgrades);
  } catch { /* storage unavailable */ }
}

function saveProgress() {
  try { window.localStorage.setItem('rainmaker_campaign_v2', JSON.stringify(campaign)); } catch { /* ignore */ }
}
loadProgress();

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.25, 3600);

const sunLight = new THREE.DirectionalLight(0xfff2cc, 3.15);
sunLight.position.set(420, 520, -340);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -650; sunLight.shadow.camera.right = 650;
sunLight.shadow.camera.top = 650; sunLight.shadow.camera.bottom = -650;
sunLight.shadow.camera.near = 40; sunLight.shadow.camera.far = 1650;
sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.03;
scene.add(sunLight);

const hemiLight = new THREE.HemisphereLight(0x8fd0f8, 0xb98245, 0.94);
scene.add(hemiLight);

const aircraft = createAircraftModel();
scene.add(aircraft.root);

const input = createInputController(canvas);
const audio = createAudioEngine();

let mode = 'playing'; // 'playing' | 'paused' | 'atlas' | 'debrief'
let cockpitMode = false;
let currentMission = getMission(1);
let currentBiome = getBiome(currentMission.biomeId);
let sampleGround = null, terrainWorld = null, skyVisuals = null;
let flight = null, weather = null, fireSim = null, resources = null;
let elapsedSec = 0, simTime = 0, hasLandedAfterGoals = false, bestTouchdown = null;
let activeBanner = null, bannerRemain = 0, cameraTrauma = 0, flareCooldown = 0;
const chaseCamPos = new THREE.Vector3(-580, 112, 65);
const chaseCamLook = new THREE.Vector3(-420, 92, 55);

const uiCallbacks = {
  onToggleCamera() { cockpitMode = !cockpitMode; },
  onOpenAtlas() { mode = 'atlas'; refreshAtlas(); campaignUI.setModalState('atlas'); },
  onLaunchSelected() { startSortie(campaign.selectedMissionId); },
  onRefly() { startSortie(currentMission.id); },
  onNextSortie() {
    const nextId = currentMission.id < MISSIONS.length ? currentMission.id + 1 : 1;
    campaign.selectedMissionId = nextId;
    startSortie(nextId);
  },
  onTogglePause() {
    if (mode === 'playing') { mode = 'paused'; campaignUI.setModalState('paused'); }
    else if (mode === 'paused') { mode = 'playing'; campaignUI.setModalState('none'); }
  },
  onToggleMute() { audio.unlock(); return audio.toggleMute(); },
};

const hud = createInstrumentsHUD(uiCallbacks);
const campaignUI = createCampaignUI(uiCallbacks);

function refreshAtlas() {
  campaignUI.renderAtlasModal(
    campaign,
    campaign.selectedMissionId,
    (id) => { campaign.selectedMissionId = id; refreshAtlas(); },
    (upgId, cost) => {
      if (campaign.credits < cost) return;
      campaign.credits -= cost;
      campaign.upgrades[upgId] = (campaign.upgrades[upgId] ?? 0) + 1;
      saveProgress();
      refreshAtlas();
    }
  );
}

function showBanner(title, metrics, fix, cssClass, durationSec, showCrashButtons = false) {
  activeBanner = { title, metrics, fix, cssClass, showCrashButtons };
  bannerRemain = durationSec;
}

function damGainPct() {
  return Math.max(0, Math.round((fireSim.damLevel - currentMission.initialDamLevel) * 100));
}

function startSortie(missionId) {
  if (terrainWorld) terrainWorld.dispose();
  if (skyVisuals) skyVisuals.dispose();

  currentMission = getMission(missionId);
  campaign.selectedMissionId = currentMission.id;
  currentBiome = getBiome(currentMission.biomeId);

  scene.background = new THREE.Color(currentBiome.fogColor);
  scene.fog = new THREE.FogExp2(currentBiome.fogColor, currentBiome.id === 'dusk-caldera' ? 0.00038 : 0.00025);
  sunLight.color.setHex(currentBiome.sunColor);
  sunLight.intensity = currentBiome.sunIntensity;
  sunLight.position.set(420, currentBiome.id === 'dusk-caldera' ? 220 : 540, -340);
  hemiLight.color.setHex(currentBiome.hemiSky);
  hemiLight.groundColor.setHex(currentBiome.hemiGround);

  sampleGround = createGroundSampler(currentBiome);
  weather = createWeatherSystem(currentMission, campaign.upgrades);
  fireSim = createFireSimulation(currentMission, sampleGround);
  resources = createResourceState(campaign.upgrades);

  // Start on scenic approach west of RWY 09 so threshold "09", Rain Wall, fires & Suncrest Dam frame ahead
  flight = createFlightState({
    x: -660, y: 68, z: 41, headingRad: 1.565, speedMps: 44, throttle: 0.68, flaps: 0, gearDown: false,
  });

  // Warm up active starting storm cell so rain wall regreening & steam are live immediately on entry
  if (weather.totalCloudsSeeded > 0) {
    for (let i = 0; i < 14; i++) stepFireSimulation(fireSim, weather, 0.2);
  }

  terrainWorld = createTerrainWorld(scene, currentBiome, sampleGround);
  skyVisuals = createSkyAndWeatherVisuals(scene, currentBiome, weather, sampleGround);

  elapsedSec = 0; hasLandedAfterGoals = false; bestTouchdown = null;
  cameraTrauma = 0; flareCooldown = 0; cockpitMode = false; mode = 'playing';
  campaignUI.setModalState('none');

  const fx = Math.sin(flight.yaw), fz = -Math.cos(flight.yaw);
  chaseCamPos.set(flight.x - fx * 20, flight.y + 6.5, flight.z - fz * 20);
  chaseCamLook.set(flight.x + fx * 65, flight.y - 4, flight.z + fz * 65);

  showBanner(
    weather.totalCloudsSeeded > 0
      ? `CLOUD 100% -> DOWNPOUR! (${weather.clouds[0].label})`
      : `${currentMission.code} ${currentMission.title.toUpperCase()} — ${currentMission.goalType.toUpperCase()}`,
    weather.totalCloudsSeeded > 0
      ? 'RAIN WALL ACTIVE · Extinguishing valley flames & refilling Dam below!'
      : currentMission.brief,
    'SPACE / Click: Silver-Iodide Flare · C: Cockpit View · G: Gear · F: Flaps',
    '', 6.0, false
  );
}

function updateCamera(dt) {
  const fx = Math.sin(flight.yaw) * Math.cos(flight.pitch);
  const fy = Math.sin(flight.pitch);
  const fz = -Math.cos(flight.yaw) * Math.cos(flight.pitch);

  cameraTrauma = Math.max(0, cameraTrauma - dt * 1.45);
  const shake = (cameraTrauma * cameraTrauma) * 0.62 + flight.turbulenceShake * 0.14;
  const sx = Math.sin(simTime * 37) * shake, sy = Math.cos(simTime * 43) * shake;

  if (cockpitMode) {
    // Unobstructed cockpit eye point looking over tapered anti-glare cowling, spinning prop & glowing 3D six-pack
    const localEye = new THREE.Vector3(0, 0.80, -0.88);
    const localLook = new THREE.Vector3(0, 0.44, -28);
    aircraft.root.updateMatrixWorld(true);
    const eyeW = localEye.applyMatrix4(aircraft.root.matrixWorld);
    const lookW = localLook.applyMatrix4(aircraft.root.matrixWorld);
    camera.position.set(eyeW.x + sx * 0.18, eyeW.y + sy * 0.18, eyeW.z);
    camera.up.set(0, 1, 0).applyQuaternion(aircraft.root.quaternion);
    camera.lookAt(lookW);
    camera.fov += (64 - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
  } else {
    const distBack = 20.0 + Math.min(4, flight.airspeedKts * 0.025);
    const heightUp = 6.0 - Math.sin(flight.pitch) * 4.2;
    const rx = Math.cos(flight.yaw), rz = Math.sin(flight.yaw), lead = Math.sin(flight.roll) * 4.0;
    const targetPos = new THREE.Vector3(
      flight.x - fx * distBack + rx * lead,
      Math.max(sampleGround(flight.x - fx * distBack, flight.z - fz * distBack).height + 4.5, flight.y + heightUp),
      flight.z - fz * distBack + rz * lead
    );
    const targetLook = new THREE.Vector3(flight.x + fx * 72, flight.y + fy * 22 - 4.5, flight.z + fz * 72);
    const k = 1 - Math.exp(-dt * 7.8);
    chaseCamPos.lerp(targetPos, k); chaseCamLook.lerp(targetLook, k);
    camera.position.set(chaseCamPos.x + sx, chaseCamPos.y + sy, chaseCamPos.z);
    camera.up.set(Math.sin(flight.roll) * 0.22, 1, 0).normalize();
    camera.lookAt(chaseCamLook);
    camera.fov += ((54 + Math.min(8, Math.max(0, (flight.airspeedKts - 85) * 0.14))) - camera.fov) * Math.min(1, dt * 5);
    camera.updateProjectionMatrix();
  }
}

function handleSortieComplete() {
  mode = 'debrief';
  // Panoramic overlook of the turquoise Suncrest Dam reservoir, concrete dam & emerald-regreened valley clear of clouds
  camera.position.set(165, 118, 185);
  camera.up.set(0, 1, 0);
  camera.lookAt(425, 22, -125);
  camera.fov = 58;
  camera.updateProjectionMatrix();

  const debrief = computeSortieDebrief(currentMission, fireSim, weather, resources, bestTouchdown, elapsedSec);
  campaign.stars[currentMission.id] = Math.max(campaign.stars[currentMission.id] ?? 0, debrief.stars);
  campaign.credits += debrief.creditsEarned;
  saveProgress();
  campaignUI.showDebriefModal(debrief, currentBiome);
}

function stepGame(dt) {
  simTime += dt;
  const ctrl = input.sample(flight.throttle);

  if (ctrl.actions.toggleAtlas) {
    if (mode === 'atlas') { mode = 'playing'; campaignUI.setModalState('none'); }
    else { mode = 'atlas'; refreshAtlas(); campaignUI.setModalState('atlas'); }
    return;
  }
  if (ctrl.actions.togglePause && (mode === 'playing' || mode === 'paused')) {
    mode = mode === 'playing' ? 'paused' : 'playing';
    campaignUI.setModalState(mode === 'paused' ? 'paused' : 'none');
    return;
  }
  if (ctrl.actions.refly && mode !== 'atlas') { startSortie(currentMission.id); return; }

  const modalOpen = mode !== 'playing';
  if (modalOpen) {
    terrainWorld.syncWorld(fireSim, flight, simTime, weather);
    skyVisuals.syncVisuals(weather, fireSim, flight, findPriorityTargetCloud(weather, flight, fireSim), simTime);
    hud.updateFlightHUD({
      mission: currentMission, biome: currentBiome, flight, resources, weather, fireSim,
      priorityCloud: findPriorityTargetCloud(weather, flight, fireSim),
      progress: checkMissionProgress(currentMission, fireSim, weather, hasLandedAfterGoals),
      cockpitMode, activeBanner, camera, width: window.innerWidth, height: window.innerHeight, modalOpen: true,
    });
    return;
  }

  elapsedSec += dt;
  flareCooldown = Math.max(0, flareCooldown - dt);

  if (ctrl.actions.toggleCamera) cockpitMode = !cockpitMode;
  if (ctrl.actions.toggleFlaps) flight.flaps = flight.flaps < 0.25 ? 0.5 : flight.flaps < 0.75 ? 1.0 : 0.0;
  if (ctrl.actions.toggleGear) flight.gearDown = !flight.gearDown;
  if (ctrl.actions.fire && flareCooldown <= 0) {
    audio.unlock();
    if (fireSilverIodideFlare(weather, flight, resources, campaign.upgrades)) {
      flareCooldown = 0.26;
      cameraTrauma = Math.min(1, cameraTrauma + 0.14);
      audio.playFlareLaunch();
    } else if (resources.flares <= 0) {
      showBanner('FLARE RACKS EMPTY — LAND ON RWY 09 TO REARM', 'Align HDG 090°, lower Gear [G] & Flaps [F], track PAPI lights.', 'Smooth runway touchdown restores 100% Flares, Fuel & Hull.', 'kind-hail', 4.2, false);
    }
  }

  const weatherEnv = stepWeatherSystem(weather, flight, dt, simTime);
  for (const ev of weather.rainEvents) {
    audio.playCloudSeed(ev.type === 'downpour');
    if (ev.type === 'downpour') {
      cameraTrauma = Math.min(1, cameraTrauma + 0.22);
      showBanner(`CLOUD 100% -> DOWNPOUR! (${ev.cloud.label})`, `FLARE -> RAIN WALL -> FIRE OUT · DAM +${damGainPct()}%`, 'Skirt dark hail anvil core to avoid airframe ice damage.', '', 4.8, false);
    } else if (ev.type === 'seed') {
      showBanner(`SEEDING ${Math.round(ev.cloud.seedCharge)}% (${ev.cloud.label})`, '1 more silver-iodide flare unleashes a Rain Wall!', '', '', 2.6, false);
    }
  }
  if (weatherEnv.sampledCloudNow) {
    audio.playCloudSeed(true);
    showBanner(`STORM SAMPLE CAPTURED (${weather.samplesCollected}/${currentMission.targetSamples})`, `${weatherEnv.sampledCloudNow.label} barometric core logged!`, 'Bank away from the hail core immediately.', 'kind-landing', 4.2, false);
  }

  stepFlightPhysics(flight, ctrl, {
    fuel: resources.fuel, windX: weather.windX, windZ: weather.windZ,
    hailIntensity: weatherEnv.hailIntensity, thermalUpdraft: weatherEnv.thermalUpdraft, sampleGround, time: simTime,
  }, campaign.upgrades, dt);

  const resStatus = stepResourceState(resources, flight, weatherEnv, campaign.upgrades, dt);
  if (weatherEnv.hailIntensity > 0.2 && (!activeBanner || bannerRemain <= 0.3) && !flight.crashed) {
    showBanner(`HAIL CORE TURBULENCE! HULL ${Math.round(resources.hull)}%`, 'Flying inside your own storm anvil hammers the airframe with ice.', 'Fire flares from the cloud edge (120–260m).', 'kind-hail', 1.6, false);
  }

  if (flight.justTouchedDown && flight.touchdownSnapshot) {
    const audit = evaluateTouchdown(flight.touchdownSnapshot, campaign.upgrades);
    if (audit.outcome === 'crash') {
      flight.crashed = true; cameraTrauma = 0.85; audio.playTouchdown(true);
      showBanner(audit.headline, audit.metricsLine, audit.fixLine, 'kind-crash', 999, true);
    } else {
      cameraTrauma = Math.min(1, cameraTrauma + 0.24); audio.playTouchdown(false);
      resources.hull = Math.max(10, resources.hull - audit.hullDamage);
      if (audit.rearmGranted) applyRunwayRearm(resources);
      if (!bestTouchdown || audit.grade === 'S' || (audit.grade === 'A' && bestTouchdown.grade !== 'S')) bestTouchdown = audit;
      const progNow = checkMissionProgress(currentMission, fireSim, weather, false);
      if (audit.rearmGranted && progNow.airGoalsDone) hasLandedAfterGoals = true;
      showBanner(audit.headline, audit.metricsLine, audit.fixLine, 'kind-landing', 6.5, false);
    }
  } else if (flight.onGround && flight.onRunway && flight.speedMps < 14 && !flight.crashed) {
    if (applyRunwayRearm(resources)) {
      showBanner('RUNWAY SERVICE: +100% FLARES, FUEL & HULL RESTORED', 'Throttle up [SHIFT] past 58 kts and pull back [S / Down] for takeoff.', '', 'kind-landing', 3.6, false);
    }
  }

  if (resStatus.destroyedByHail && !flight.crashed) {
    flight.crashed = true; cameraTrauma = 0.85; audio.playTouchdown(true);
    const audit = evaluateMidairFailure('hail', flight);
    showBanner(audit.headline, audit.metricsLine, audit.fixLine, 'kind-crash', 999, true);
  }

  stepFireSimulation(fireSim, weather, dt);

  const progress = checkMissionProgress(currentMission, fireSim, weather, hasLandedAfterGoals);
  if (progress.completed && !flight.crashed) {
    handleSortieComplete();
  } else if (progress.failedValleyBurned && !flight.crashed) {
    flight.crashed = true;
    const audit = evaluateMidairFailure('valley_burned', flight);
    showBanner(audit.headline, audit.metricsLine, audit.fixLine, 'kind-crash', 999, true);
  }

  if (bannerRemain > 0 && !activeBanner?.showCrashButtons) {
    bannerRemain = Math.max(0, bannerRemain - dt);
    if (bannerRemain <= 0) activeBanner = null;
  }

  const priorityCloud = findPriorityTargetCloud(weather, flight, fireSim);
  aircraft.sync(flight, resources, simTime, cockpitMode);
  terrainWorld.syncWorld(fireSim, flight, simTime, weather);
  skyVisuals.syncVisuals(weather, fireSim, flight, priorityCloud, simTime);
  updateCamera(dt);
  audio.updateContinuous(flight, weatherEnv, cockpitMode, dt);

  hud.updateFlightHUD({
    mission: currentMission, biome: currentBiome, flight, resources, weather, fireSim,
    priorityCloud, progress, cockpitMode, activeBanner, camera,
    width: window.innerWidth, height: window.innerHeight, modalOpen: false,
  });
}

window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

startSortie(1);

let lastTs = 0;
renderer.setAnimationLoop((ts) => {
  const dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
  lastTs = ts;
  stepGame(dt);
  renderer.render(scene, camera);
});
