// weather-seeding.js — Cumulus cloud cells, silver-iodide flare ballistics, seeding charge (0-100%),
// rain wall downpour cycles, hail turbulence anvil cores, and barometric storm sampling.

import { sampleFireHeatNear } from './fire-sim.js';

export function createWeatherSystem(mission, upgrades = {}) {
  const clouds = mission.clouds.map((cfg, idx) => ({
    id: `cloud-${idx + 1}`,
    label: cfg.label ?? `CELL-${idx + 1}`,
    x: cfg.x, y: cfg.y ?? 142, z: cfg.z,
    radius: cfg.radius ?? 76,
    rainRadius: (cfg.radius ?? 76) * (1.32 + (upgrades.catalyzerLevel ?? 0) * 0.14),
    hailRadius: (cfg.radius ?? 76) * 0.56,
    seedCharge: cfg.initialSeed ?? 0,
    state: (cfg.initialSeed ?? 0) >= 100 ? 'downpour' : (cfg.initialSeed ?? 0) > 0 ? 'seeding' : 'cumulus',
    rainRemaining: (cfg.initialSeed ?? 0) >= 100 ? (cfg.rainDuration ?? 32) : 0,
    rainDuration: (cfg.rainDuration ?? 30) + (upgrades.catalyzerLevel ?? 0) * 4,
    rainIntensity: (cfg.initialSeed ?? 0) >= 100 ? 0.96 : 0,
    flashPulse: 0,
    lightningTimer: 2.2 + (idx % 4) * 1.4,
    lightningFlash: 0,
    priority: Boolean(cfg.priority),
    sampled: false,
    isStormSampleTarget: Boolean(cfg.stormSample),
    puffs: generateCloudPuffs(idx, cfg.radius ?? 76),
  }));

  return {
    clouds, flares: [], rainEvents: [],
    totalCloudsSeeded: clouds.filter((c) => c.state === 'downpour').length,
    totalRainProducedMm: 0, samplesCollected: 0,
    windX: mission.windX ?? 3.5, windZ: mission.windZ ?? 1.2,
  };
}

function generateCloudPuffs(seedIdx, radius) {
  const puffs = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * 2.39996 + seedIdx * 1.7) % (Math.PI * 2);
    const r = i === 0 ? 0 : radius * (0.32 + ((i * 37 + seedIdx * 13) % 10) * 0.044);
    const dy = i === 0 ? 12 : ((i % 3) - 1) * 7.5 + (i % 2 === 0 ? 4 : -2);
    const s = i === 0 ? radius * 0.56 : radius * (0.32 + ((i * 19 + seedIdx * 7) % 5) * 0.055);
    puffs.push({ ox: Math.cos(a) * r, oy: dy, oz: Math.sin(a) * r, scale: s });
  }
  return puffs;
}

export function fireSilverIodideFlare(weather, flight, fuelState, upgrades = {}) {
  if (fuelState.flares <= 0 || flight.crashed) return null;
  fuelState.flares -= 1;

  const side = fuelState.flares % 2 === 0 ? -1 : 1;
  const rightX = Math.cos(flight.yaw);
  const rightZ = Math.sin(flight.yaw);
  const fwdX = Math.sin(flight.yaw) * Math.cos(flight.pitch);
  const fwdY = Math.sin(flight.pitch);
  const fwdZ = -Math.cos(flight.yaw) * Math.cos(flight.pitch);

  // Subtle magnetic lead toward forward unseeded cloud within 420m cone
  let aimX = fwdX, aimY = fwdY + 0.12, aimZ = fwdZ;
  let bestScore = Infinity;
  for (const c of weather.clouds) {
    if (c.state === 'downpour') continue;
    const dx = c.x - flight.x, dy = c.y - flight.y, dz = c.z - flight.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 420 && dist > 14) {
      const dot = (dx * fwdX + dy * fwdY + dz * fwdZ) / dist;
      if (dot > 0.65 && dist < bestScore) {
        bestScore = dist;
        aimX = dx / dist; aimY = dy / dist; aimZ = dz / dist;
      }
    }
  }
  const norm = Math.hypot(aimX, aimY, aimZ) || 1;
  const speed = Math.max(122, flight.speedMps + 86);
  const startX = flight.x + rightX * (side * 3.8) + fwdX * 1.8;
  const startY = flight.y - 0.35;
  const startZ = flight.z + rightZ * (side * 3.8) + fwdZ * 1.8;

  const flare = {
    x: startX, y: startY, z: startZ,
    vx: (aimX / norm) * speed, vy: (aimY / norm) * speed + 4.5, vz: (aimZ / norm) * speed,
    life: 3.0, maxLife: 3.0,
    potency: 50 + (upgrades.catalyzerLevel ?? 0) * 18,
    trail: [{ x: startX, y: startY, z: startZ }],
  };
  weather.flares.push(flare);
  return flare;
}

export function stepWeatherSystem(weather, flight, dt, time) {
  weather.rainEvents.length = 0;
  let hailIntensity = 0;
  let insideRainWall = false;
  let thermalUpdraft = 0;
  let sampledCloudNow = null;

  for (const c of weather.clouds) {
    c.x += weather.windX * 0.36 * dt;
    c.z += weather.windZ * 0.36 * dt;
    if (c.x > 1150) c.x = -1150;
    if (c.x < -1150) c.x = 1150;
    if (c.z > 1050) c.z = -1050;
    if (c.z < -1050) c.z = 1050;

    if (c.flashPulse > 0) c.flashPulse = Math.max(0, c.flashPulse - dt * 2.2);
    if (c.lightningFlash > 0) c.lightningFlash = Math.max(0, c.lightningFlash - dt * 5.0);

    if (c.state === 'downpour') {
      c.rainRemaining -= dt;
      c.rainIntensity = Math.min(1, c.rainIntensity + dt * 1.8);
      weather.totalRainProducedMm += 2.8 * c.rainIntensity * dt;
      c.lightningTimer -= dt;
      if (c.lightningTimer <= 0) {
        c.lightningFlash = 1.0;
        c.lightningTimer = 4.0 + Math.abs(Math.sin(time + c.x)) * 5.0;
      }
      if (c.rainRemaining <= 0) c.state = 'dissipating';
    } else if (c.state === 'dissipating') {
      c.rainIntensity = Math.max(0, c.rainIntensity - dt * 0.45);
      c.seedCharge = Math.max(0, c.seedCharge - dt * 22);
      if (c.rainIntensity <= 0.02) { c.state = 'cumulus'; c.seedCharge = 0; c.rainIntensity = 0; }
    }

    const horizDist = Math.hypot(flight.x - c.x, flight.z - c.z);
    const vertDist = Math.abs(flight.y - c.y);

    if (c.state === 'downpour') {
      if (horizDist < c.rainRadius * 0.85 && flight.y < c.y + 18) insideRainWall = true;
      if (horizDist < c.hailRadius && vertDist < 36) {
        hailIntensity = Math.max(hailIntensity, 0.35 + (1 - horizDist / c.hailRadius) * 0.65);
      }
    } else if (horizDist < c.radius * 1.15 && vertDist < 28) {
      thermalUpdraft += 1.6;
    }

    if (c.isStormSampleTarget && !c.sampled && horizDist < c.radius * 1.15 && vertDist < 42) {
      c.sampled = true;
      weather.samplesCollected += 1;
      sampledCloudNow = c;
    }
  }

  for (let i = weather.flares.length - 1; i >= 0; i--) {
    const f = weather.flares[i];
    f.life -= dt;
    f.vy -= 4.2 * dt;
    f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    f.trail.push({ x: f.x, y: f.y, z: f.z });
    if (f.trail.length > 22) f.trail.shift();

    let hit = false;
    for (const c of weather.clouds) {
      const d = Math.hypot(f.x - c.x, (f.y - c.y) * 1.35, f.z - c.z);
      if (d <= c.radius * 0.96) {
        hit = true;
        c.flashPulse = 1.0;
        if (c.state === 'downpour') {
          c.rainRemaining = Math.min(c.rainDuration + 8, c.rainRemaining + 9);
          weather.rainEvents.push({ type: 'extend', cloud: c });
        } else {
          c.seedCharge = Math.min(100, c.seedCharge + f.potency);
          if (c.seedCharge >= 100) {
            c.state = 'downpour';
            c.rainRemaining = c.rainDuration;
            c.rainIntensity = 0.35;
            weather.totalCloudsSeeded += 1;
            weather.rainEvents.push({ type: 'downpour', cloud: c });
          } else {
            c.state = 'seeding';
            weather.rainEvents.push({ type: 'seed', cloud: c });
          }
        }
        break;
      }
    }
    if (hit || f.life <= 0) weather.flares.splice(i, 1);
  }

  return { hailIntensity, insideRainWall, thermalUpdraft, sampledCloudNow };
}

export function findPriorityTargetCloud(weather, flight, fireSim) {
  let best = null;
  let bestScore = -Infinity;
  for (const c of weather.clouds) {
    if (c.state === 'downpour' && !c.isStormSampleTarget) continue;
    const dist = Math.hypot(c.x - flight.x, c.z - flight.z);
    const heat = fireSim ? sampleFireHeatNear(fireSim, c.x, c.z, c.rainRadius) : 0;
    const score = (c.priority ? 300 : 0) + (c.isStormSampleTarget && !c.sampled ? 380 : 0) + heat * 220 + c.seedCharge * 1.6 - dist * 0.22;
    if (score > bestScore) { bestScore = score; best = c; }
  }
  return best ?? weather.clouds[0] ?? null;
}
