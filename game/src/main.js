// main.js — RAINMAKER V3 main flight loop, chase/live-3D-cockpit/crash/overlook camera rigs, 24-sortie progression & state coordinator.

import { createFlightState, stepFlightPhysics } from './flight-physics.js';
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
  credits: 420, stars: {}, selectedMissionId: 1,
  upgrades: { flareRackLevel: 0, auxTankLevel: 0, deIceLevel: 0, hullLevel: 0, propLevel: 0, catalyzerLevel: 0, stolSlatsLevel: 0, radarAltLevel: 0, pitotHeatLevel: 0, quickReloadLevel: 0, kevlarFlapsLevel: 0, rainRadarLevel: 0 },
};
try {
  const s = JSON.parse(window.localStorage.getItem('rainmaker_campaign_v3') || 'null');
  if (s) { if (typeof s.credits === 'number') campaign.credits = s.credits; if (s.stars) Object.assign(campaign.stars, s.stars); if (s.upgrades) Object.assign(campaign.upgrades, s.upgrades); }
} catch { /* ignore */ }
const saveProgress = () => { try { window.localStorage.setItem('rainmaker_campaign_v3', JSON.stringify(campaign)); } catch { /* ignore */ } };

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.18, 3600);
const sunLight = new THREE.DirectionalLight(0xfff3cf, 3.15);
sunLight.position.set(420, 540, -340); sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048);
Object.assign(sunLight.shadow.camera, { left: -240, right: 240, top: 240, bottom: -240, near: 40, far: 1450 });
sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.03; scene.add(sunLight); scene.add(sunLight.target);
const hemiLight = new THREE.HemisphereLight(0x92d2fa, 0xb98245, 0.96); scene.add(hemiLight);

const aircraft = createAircraftModel(); scene.add(aircraft.root);
const input = createInputController(canvas), audio = createAudioEngine();

let mode = 'playing', cockpitMode = false, currentMission = getMission(1), currentBiome = getBiome(currentMission.biomeId);
let sampleGround = null, terrainWorld = null, skyVisuals = null, flight = null, weather = null, fireSim = null, resources = null;
let elapsedSec = 0, simTime = 0, hasLandedAfterGoals = false, bestTouchdown = null;
let activeBanner = null, bannerRemain = 0, cameraTrauma = 0, flareCooldown = 0, divertAlert = null;
const chaseCamPos = new THREE.Vector3(-680, 74, 41), chaseCamLook = new THREE.Vector3(-560, 66, 41);

const uiCallbacks = {
  onToggleCamera() { cockpitMode = !cockpitMode; },
  onOpenAtlas() { mode = 'atlas'; refreshAtlas(); campaignUI.setModalState('atlas'); },
  onLaunchSelected() { startSortie(campaign.selectedMissionId); },
  onRefly() { startSortie(currentMission.id); },
  onNextSortie() { const nextId = currentMission.id < MISSIONS.length ? currentMission.id + 1 : 1; campaign.selectedMissionId = nextId; startSortie(nextId); },
  onTogglePause() { if (mode === 'playing' || mode === 'paused') { mode = mode === 'playing' ? 'paused' : 'playing'; campaignUI.setModalState(mode === 'paused' ? 'paused' : 'none'); } },
  onToggleMute() { audio.unlock(); return audio.toggleMute(); },
};
const hud = createInstrumentsHUD(uiCallbacks), campaignUI = createCampaignUI(uiCallbacks);

function refreshAtlas() {
  campaignUI.renderAtlasModal(campaign, campaign.selectedMissionId,
    (id) => { campaign.selectedMissionId = id; refreshAtlas(); },
    (upgId, cost) => { if (campaign.credits < cost) return; campaign.credits -= cost; campaign.upgrades[upgId] = (campaign.upgrades[upgId] ?? 0) + 1; saveProgress(); refreshAtlas(); });
}
const showBanner = (title, metrics, fix, cssClass, durationSec, showCrashButtons = false) => { activeBanner = { title, metrics, fix, cssClass, showCrashButtons }; bannerRemain = durationSec; };
const damGainPct = () => Math.max(0, Math.round((fireSim.damLevel - currentMission.initialDamLevel) * 100));

function startSortie(missionId) {
  if (terrainWorld) terrainWorld.dispose();
  if (skyVisuals) skyVisuals.dispose();
  currentMission = getMission(missionId); campaign.selectedMissionId = currentMission.id; currentBiome = getBiome(currentMission.biomeId);

  scene.background = new THREE.Color(currentBiome.fogColor);
  scene.fog = new THREE.FogExp2(currentBiome.fogColor, currentBiome.id === 'dusk-caldera' ? 0.00034 : 0.00022);
  sunLight.color.setHex(currentBiome.sunColor); sunLight.intensity = currentBiome.sunIntensity;
  sunLight.position.set(420, currentBiome.id === 'dusk-caldera' ? 220 : 540, -340);
  hemiLight.color.setHex(currentBiome.hemiSky); hemiLight.groundColor.setHex(currentBiome.hemiGround);

  sampleGround = createGroundSampler(currentBiome);
  weather = createWeatherSystem(currentMission, campaign.upgrades);
  fireSim = createFireSimulation(currentMission, sampleGround);
  resources = createResourceState(campaign.upgrades);
  flight = createFlightState({ x: -660, y: 68, z: 41, headingRad: 1.565, speedMps: 44, throttle: 0.68, flaps: 0, gearDown: false });
  if (weather.totalCloudsSeeded > 0) for (let i = 0; i < 14; i++) stepFireSimulation(fireSim, weather, 0.2);

  terrainWorld = createTerrainWorld(scene, currentBiome, sampleGround);
  skyVisuals = createSkyAndWeatherVisuals(scene, currentBiome, weather, sampleGround);
  elapsedSec = 0; hasLandedAfterGoals = false; bestTouchdown = null; cameraTrauma = 0; flareCooldown = 0; cockpitMode = false; mode = 'playing'; divertAlert = null;
  campaignUI.setModalState('none');

  const fx = Math.sin(flight.yaw), fz = -Math.cos(flight.yaw);
  chaseCamPos.set(flight.x - fx * 20, flight.y + 6.5, flight.z - fz * 20); chaseCamLook.set(flight.x + fx * 65, flight.y - 4, flight.z + fz * 65);
  const nextT = findPriorityTargetCloud(weather, flight, fireSim), pio = weather.clouds.find((c) => c.state === 'downpour');
  if (pio && nextT) showBanner(`DOWNPOUR: ${pio.label} · NEXT: ${nextT.label} [SPACE]`, '', '', '', 6.0);
  else showBanner(`${currentMission.code} ${currentMission.title.toUpperCase()} — ${currentMission.goalType.toUpperCase()}`, '', '', '', 6.0);
}

function updateCamera(dt) {
  const fx = Math.sin(flight.yaw) * Math.cos(flight.pitch), fy = Math.sin(flight.pitch), fz = -Math.cos(flight.yaw) * Math.cos(flight.pitch);
  cameraTrauma = Math.max(0, cameraTrauma - dt * 1.45);
  const sh = (cameraTrauma * cameraTrauma) * 0.55 + flight.turbulenceShake * 0.14;
  const sx = Math.sin(simTime * 37) * sh, sy = Math.cos(simTime * 43) * sh;

  const sRad = flight.crashed ? 34 : 240;
  sunLight.target.position.set(flight.x, flight.y, flight.z);
  sunLight.position.set(flight.x + 260, flight.y + (currentBiome.id === 'dusk-caldera' ? 180 : 380), flight.z - 220);
  if (sunLight.shadow.camera.right !== sRad) {
    Object.assign(sunLight.shadow.camera, { left: -sRad, right: sRad, top: sRad, bottom: -sRad });
    sunLight.shadow.camera.updateProjectionMatrix();
  }

  if (flight.crashed) {
    const rx = Math.cos(flight.yaw), rz = Math.sin(flight.yaw), gh = sampleGround(flight.x, flight.z).height, k = 1 - Math.exp(-dt * 5);
    chaseCamPos.lerp(new THREE.Vector3(flight.x + fx * 12 + rx * 11, gh + 3.2, flight.z + fz * 12 + rz * 11), k);
    chaseCamLook.lerp(new THREE.Vector3(flight.x, gh + 5.2, flight.z), k);
    camera.position.copy(chaseCamPos); camera.up.set(0, 1, 0); camera.lookAt(chaseCamLook);
    camera.fov += (54 - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); return;
  }
  if (cockpitMode) {
    aircraft.root.updateMatrixWorld(true);
    const eyeW = new THREE.Vector3(0, 0.77, -0.70).applyMatrix4(aircraft.root.matrixWorld);
    const lookW = new THREE.Vector3(0, -0.65, -24).applyMatrix4(aircraft.root.matrixWorld);
    camera.position.set(eyeW.x + sx * 0.14, eyeW.y + sy * 0.14, eyeW.z);
    camera.up.set(0, 1, 0).applyQuaternion(aircraft.root.quaternion); camera.lookAt(lookW);
    camera.fov += (66 - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); return;
  }
  const dB = 20 + Math.min(4, flight.airspeedKts * 0.025), hU = 6 - Math.sin(flight.pitch) * 4.2, rx = Math.cos(flight.yaw), rz = Math.sin(flight.yaw), ld = Math.sin(flight.roll) * 4, k = 1 - Math.exp(-dt * 7.8);
  chaseCamPos.lerp(new THREE.Vector3(flight.x - fx * dB + rx * ld, Math.max(sampleGround(flight.x - fx * dB, flight.z - fz * dB).height + 4.5, flight.y + hU), flight.z - fz * dB + rz * ld), k);
  chaseCamLook.lerp(new THREE.Vector3(flight.x + fx * 72, flight.y + fy * 22 - 4.5, flight.z + fz * 72), k);
  camera.position.set(chaseCamPos.x + sx, chaseCamPos.y + sy, chaseCamPos.z);
  camera.up.set(Math.sin(flight.roll) * 0.22, 1, 0).normalize(); camera.lookAt(chaseCamLook);
  camera.fov += ((54 + Math.min(8, Math.max(0, (flight.airspeedKts - 85) * 0.14))) - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix();
}

function syncModalView() {
  terrainWorld.syncWorld(fireSim, flight, simTime, weather); skyVisuals.syncVisuals(weather, fireSim, flight, null, simTime);
  hud.updateFlightHUD({ mission: currentMission, biome: currentBiome, flight, resources, weather, fireSim, priorityCloud: null, progress: checkMissionProgress(currentMission, fireSim, weather, hasLandedAfterGoals), cockpitMode, activeBanner, divertAlert, camera, width: window.innerWidth, height: window.innerHeight, modalOpen: true });
}

function handleSortieComplete() {
  mode = 'debrief';
  for (const c of weather.clouds) { c.state = 'cumulus'; c.rainIntensity = 0; c.seedCharge = 0; }
  camera.position.set(635, 90, -28); camera.up.set(0, 1, 0); camera.lookAt(420, -10, -110); camera.fov = 50; camera.updateProjectionMatrix();
  syncModalView();
  const debrief = computeSortieDebrief(currentMission, fireSim, weather, resources, bestTouchdown, elapsedSec);
  campaign.stars[currentMission.id] = Math.max(campaign.stars[currentMission.id] ?? 0, debrief.stars);
  campaign.credits += debrief.creditsEarned; saveProgress();
  campaignUI.showDebriefModal(debrief, currentBiome, campaign);
}

function stepGame(dt) {
  simTime += dt;
  const ctrl = input.sample(flight.throttle);
  if (ctrl.actions.toggleAtlas) { if (mode === 'atlas') { mode = 'playing'; campaignUI.setModalState('none'); } else { mode = 'atlas'; refreshAtlas(); campaignUI.setModalState('atlas'); } return; }
  if (ctrl.actions.togglePause && (mode === 'playing' || mode === 'paused')) { uiCallbacks.onTogglePause(); return; }
  if (ctrl.actions.refly && mode !== 'atlas') { startSortie(currentMission.id); return; }

  if (mode !== 'playing') { syncModalView(); return; }

  elapsedSec += dt; flareCooldown = Math.max(0, flareCooldown - dt);
  if (currentMission.divertCall && !divertAlert && elapsedSec > 20) divertAlert = currentMission.divertCall;
  if (ctrl.actions.toggleCamera && !flight.crashed) cockpitMode = !cockpitMode;
  if (ctrl.actions.toggleFlaps) flight.flaps = flight.flaps < 0.25 ? 0.5 : flight.flaps < 0.75 ? 1.0 : 0.0;
  if (ctrl.actions.toggleGear) flight.gearDown = !flight.gearDown;
  if (ctrl.actions.fire && flareCooldown <= 0) {
    audio.unlock();
    if (fireSilverIodideFlare(weather, flight, resources, campaign.upgrades)) {
      flareCooldown = Math.max(0.14, 0.26 - (campaign.upgrades.quickReloadLevel ?? 0) * 0.05); cameraTrauma = Math.min(1, cameraTrauma + 0.14); audio.playFlareLaunch();
    } else if (resources.flares <= 0) {
      showBanner('FLARE RACKS EMPTY — DIVERT TO RWY 09 TO REARM', 'Align HDG 090°, lower Gear [G] & Flaps [F], track PAPI 2W/2R.', 'Smooth runway touchdown restores 100% Flares, Fuel & Hull.', 'kind-hail', 4.2);
    }
  }

  const wEnv = stepWeatherSystem(weather, flight, dt, simTime);
  for (const ev of weather.rainEvents) {
    audio.playCloudSeed(ev.type === 'downpour');
    if (ev.type === 'downpour') { cameraTrauma = Math.min(1, cameraTrauma + 0.22); showBanner(`CLOUD 100% -> DOWNPOUR! (${ev.cloud.label})`, `FLARE -> RAIN WALL -> FIRE OUT · DAM +${damGainPct()}%`, 'Skirt dark hail anvil core to avoid airframe ice damage.', '', 4.8); }
    else if (ev.type === 'seed') showBanner(`SEEDING ${Math.round(ev.cloud.seedCharge)}% (${ev.cloud.label})`, '1 more silver-iodide flare unleashes a Rain Wall!', '', '', 2.6);
  }
  if (wEnv.sampledCloudNow) { audio.playCloudSeed(true); showBanner(`STORM SAMPLE CAPTURED (${weather.samplesCollected}/${currentMission.targetSamples})`, `${wEnv.sampledCloudNow.label} barometric core logged!`, 'Bank away from the hail core immediately.', 'kind-landing', 4.2); }

  stepFlightPhysics(flight, ctrl, { fuel: resources.fuel, windX: weather.windX, windZ: weather.windZ, hailIntensity: wEnv.hailIntensity, thermalUpdraft: wEnv.thermalUpdraft, sampleGround, time: simTime }, campaign.upgrades, dt);
  const resStatus = stepResourceState(resources, flight, wEnv, campaign.upgrades, dt);
  if (wEnv.hailIntensity > 0.2 && (!activeBanner || bannerRemain <= 0.3) && !flight.crashed) {
    showBanner(`HAIL CORE TURBULENCE! HULL ${Math.round(resources.hull)}%`, 'Flying inside your own storm anvil hammers the airframe with ice.', 'Fire flares from cloud perimeter (120–260m).', 'kind-hail', 1.6);
  }

  if (flight.justTouchedDown && flight.touchdownSnapshot) {
    const audit = evaluateTouchdown(flight.touchdownSnapshot, campaign.upgrades);
    if (audit.outcome === 'crash') { flight.crashed = true; cockpitMode = false; cameraTrauma = 0.85; audio.playTouchdown(true); showBanner(audit.headline, audit.metricsLine, audit.fixLine, 'kind-crash', 999, true); }
    else {
      cameraTrauma = Math.min(1, cameraTrauma + 0.24); audio.playTouchdown(false); resources.hull = Math.max(10, resources.hull - audit.hullDamage);
      if (audit.rearmGranted) applyRunwayRearm(resources);
      if (!bestTouchdown || audit.grade === 'S' || (audit.grade === 'A' && bestTouchdown.grade !== 'S')) bestTouchdown = audit;
      if (audit.rearmGranted && checkMissionProgress(currentMission, fireSim, weather, false).airGoalsDone) hasLandedAfterGoals = true;
      showBanner(audit.headline, audit.metricsLine, audit.fixLine, 'kind-landing', 6.5);
    }
  } else if (flight.onGround && flight.onRunway && flight.speedMps < 14 && !flight.crashed && applyRunwayRearm(resources)) {
    showBanner('RUNWAY SERVICE: +100% FLARES, FUEL & HULL RESTORED', 'Throttle up [SHIFT] past 58 kts and pull back [S / Down] for takeoff.', '', 'kind-landing', 3.6);
  }
  if (resStatus.destroyedByHail && !flight.crashed) { flight.crashed = true; cockpitMode = false; cameraTrauma = 0.85; audio.playTouchdown(true); const a = evaluateMidairFailure('hail', flight); showBanner(a.headline, a.metricsLine, a.fixLine, 'kind-crash', 999, true); }

  stepFireSimulation(fireSim, weather, dt);
  const progress = checkMissionProgress(currentMission, fireSim, weather, hasLandedAfterGoals);
  if (progress.completed && !flight.crashed) { handleSortieComplete(); return; }
  if (progress.failedValleyBurned && !flight.crashed) { flight.crashed = true; cockpitMode = false; const a = evaluateMidairFailure('valley_burned', flight); showBanner(a.headline, a.metricsLine, a.fixLine, 'kind-crash', 999, true); }

  if (bannerRemain > 0 && !activeBanner?.showCrashButtons) { bannerRemain = Math.max(0, bannerRemain - dt); if (bannerRemain <= 0) activeBanner = null; }

  const pc = findPriorityTargetCloud(weather, flight, fireSim);
  aircraft.sync(flight, resources, simTime, cockpitMode, pc);
  terrainWorld.syncWorld(fireSim, flight, simTime, weather);
  skyVisuals.syncVisuals(weather, fireSim, flight, pc, simTime);
  updateCamera(dt); audio.updateContinuous(flight, wEnv, cockpitMode, dt);
  hud.updateFlightHUD({ mission: currentMission, biome: currentBiome, flight, resources, weather, fireSim, priorityCloud: pc, progress, cockpitMode, activeBanner, divertAlert, camera, width: window.innerWidth, height: window.innerHeight, modalOpen: false });
}

window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
startSortie(1);
let lastTs = performance.now();
function frame(ts) { const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)); lastTs = ts; stepGame(dt); renderer.render(scene, camera); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
