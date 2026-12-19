// weather-seeding.js — Cumulus cloud cells, silver-iodide flare ballistics, seeding (0-100%), Rain Walls, hail cores & sampling.

import { sampleFireHeatNear } from './fire-sim.js';

function genPuffs(idx, r) {
  const p = [{ ox: 0, oy: 16, oz: 0, scale: r * 0.56 }, { ox: r * 0.24, oy: 12, oz: -r * 0.16, scale: r * 0.44 }, { ox: -r * 0.24, oy: 11, oz: r * 0.14, scale: r * 0.42 }];
  for (let i = 0; i < 11; i++) {
    const a = (i * 2.39996 + idx * 1.7) % 6.2832, rad = r * ((i < 5 ? 0.36 : 0.66) + ((i * 23 + idx * 11) % 7) * 0.025);
    p.push({ ox: Math.cos(a) * rad, oy: i < 5 ? 4 + (i % 2) * 5 : -6 + (i % 3) * 3.5, oz: Math.sin(a) * rad, scale: r * (i < 5 ? 0.44 : 0.36 + ((i * 17 + idx * 7) % 4) * 0.04) });
  }
  return p;
}

export function createWeatherSystem(mission, upg = {}) {
  const clouds = mission.clouds.map((cfg, idx) => {
    const r = cfg.radius ?? 76, seed = cfg.initialSeed ?? 0;
    return {
      id: `cloud-${idx + 1}`, label: cfg.label ?? `CELL-${idx + 1}`, x: cfg.x, y: cfg.y ?? 142, z: cfg.z, radius: r,
      rainRadius: r * (1.32 + (upg.catalyzerLevel ?? 0) * 0.14), hailRadius: r * 0.56, seedCharge: seed,
      state: seed >= 100 ? 'downpour' : seed > 0 ? 'seeding' : 'cumulus',
      rainRemaining: seed >= 100 ? (cfg.rainDuration ?? 32) : 0, rainDuration: (cfg.rainDuration ?? 30) + (upg.catalyzerLevel ?? 0) * 4,
      rainIntensity: seed >= 100 ? 0.96 : 0, flashPulse: 0, lightningTimer: 2.2 + (idx % 4) * 1.4, lightningFlash: 0,
      priority: Boolean(cfg.priority), sampled: false, isStormSampleTarget: Boolean(cfg.stormSample), puffs: genPuffs(idx, r),
    };
  });
  return { clouds, flares: [], rainEvents: [], totalCloudsSeeded: clouds.filter((c) => c.state === 'downpour').length, totalRainProducedMm: 0, samplesCollected: 0, windX: mission.windX ?? 3.5, windZ: mission.windZ ?? 1.2 };
}

export function fireSilverIodideFlare(weather, flight, fuelState, upg = {}) {
  if (fuelState.flares <= 0 || flight.crashed) return null;
  fuelState.flares -= 1;
  const side = fuelState.flares % 2 === 0 ? -1 : 1, rX = Math.cos(flight.yaw), rZ = Math.sin(flight.yaw);
  const fX = Math.sin(flight.yaw) * Math.cos(flight.pitch), fY = Math.sin(flight.pitch), fZ = -Math.cos(flight.yaw) * Math.cos(flight.pitch);

  const lockRange = 420 + (upg.rainRadarLevel ?? 0) * 120;
  let aX = fX, aY = fY + 0.12, aZ = fZ, best = Infinity;
  for (const c of weather.clouds) {
    if (c.state === 'downpour') continue;
    const dx = c.x - flight.x, dy = c.y - flight.y, dz = c.z - flight.z, d = Math.hypot(dx, dy, dz);
    if (d < lockRange && d > 14 && (dx * fX + dy * fY + dz * fZ) / d > 0.65 && d < best) { best = d; aX = dx / d; aY = dy / d; aZ = dz / d; }
  }
  const n = Math.hypot(aX, aY, aZ) || 1, sp = Math.max(122, flight.speedMps + 86);
  const sx = flight.x + rX * (side * 3.8) + fX * 1.8, sy = flight.y - 0.35, sz = flight.z + rZ * (side * 3.8) + fZ * 1.8;
  const flare = { x: sx, y: sy, z: sz, vx: (aX / n) * sp, vy: (aY / n) * sp + 4.5, vz: (aZ / n) * sp, life: 3.0, maxLife: 3.0, potency: 50 + (upg.catalyzerLevel ?? 0) * 18, trail: [{ x: sx, y: sy, z: sz }] };
  weather.flares.push(flare);
  return flare;
}

export function stepWeatherSystem(weather, flight, dt, time) {
  weather.rainEvents.length = 0;
  let hailIntensity = 0, insideRainWall = false, thermalUpdraft = 0, sampledCloudNow = null;
  for (const c of weather.clouds) {
    c.x += weather.windX * 0.36 * dt; c.z += weather.windZ * 0.36 * dt;
    if (c.x > 1150) c.x = -1150; else if (c.x < -1150) c.x = 1150;
    if (c.z > 1050) c.z = -1050; else if (c.z < -1050) c.z = 1050;
    if (c.flashPulse > 0) c.flashPulse = Math.max(0, c.flashPulse - dt * 2.2);
    if (c.lightningFlash > 0) c.lightningFlash = Math.max(0, c.lightningFlash - dt * 5);
    if (c.state === 'downpour') {
      c.rainRemaining -= dt; c.rainIntensity = Math.min(1, c.rainIntensity + dt * 1.8);
      weather.totalRainProducedMm += 2.8 * c.rainIntensity * dt;
      if ((c.lightningTimer -= dt) <= 0) { c.lightningFlash = 1; c.lightningTimer = 4 + Math.abs(Math.sin(time + c.x)) * 5; }
      if (c.rainRemaining <= 0) c.state = 'dissipating';
    } else if (c.state === 'dissipating') {
      c.rainIntensity = Math.max(0, c.rainIntensity - dt * 0.45); c.seedCharge = Math.max(0, c.seedCharge - dt * 22);
      if (c.rainIntensity <= 0.02) { c.state = 'cumulus'; c.seedCharge = 0; c.rainIntensity = 0; }
    }
    const hd = Math.hypot(flight.x - c.x, flight.z - c.z), vd = Math.abs(flight.y - c.y);
    if (c.state === 'downpour') {
      if (hd < c.rainRadius * 0.85 && flight.y < c.y + 18) insideRainWall = true;
      if (hd < c.hailRadius && vd < 36) hailIntensity = Math.max(hailIntensity, 0.35 + (1 - hd / c.hailRadius) * 0.65);
    } else if (hd < c.radius * 1.15 && vd < 28) thermalUpdraft += 1.6;
    if (c.isStormSampleTarget && !c.sampled && hd < c.radius * 1.15 && vd < 42) { c.sampled = true; weather.samplesCollected += 1; sampledCloudNow = c; }
  }
  for (let i = weather.flares.length - 1; i >= 0; i--) {
    const f = weather.flares[i]; f.life -= dt; f.vy -= 4.2 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    f.trail.push({ x: f.x, y: f.y, z: f.z }); if (f.trail.length > 22) f.trail.shift();
    let hit = false;
    for (const c of weather.clouds) {
      if (Math.hypot(f.x - c.x, (f.y - c.y) * 1.35, f.z - c.z) <= c.radius * 0.96) {
        hit = true; c.flashPulse = 1;
        if (c.state === 'downpour') { c.rainRemaining = Math.min(c.rainDuration + 8, c.rainRemaining + 9); weather.rainEvents.push({ type: 'extend', cloud: c }); }
        else if ((c.seedCharge = Math.min(100, c.seedCharge + f.potency)) >= 100) { c.state = 'downpour'; c.rainRemaining = c.rainDuration; c.rainIntensity = 0.35; weather.totalCloudsSeeded += 1; weather.rainEvents.push({ type: 'downpour', cloud: c }); }
        else { c.state = 'seeding'; weather.rainEvents.push({ type: 'seed', cloud: c }); }
        break;
      }
    }
    if (hit || f.life <= 0) weather.flares.splice(i, 1);
  }
  return { hailIntensity, insideRainWall, thermalUpdraft, sampledCloudNow };
}

export function findPriorityTargetCloud(weather, flight, fireSim) {
  let best = null, bestSc = -Infinity;
  for (const c of weather.clouds) {
    if (c.state === 'downpour' && !c.isStormSampleTarget) continue;
    const sc = (c.priority ? 300 : 0) + (c.isStormSampleTarget && !c.sampled ? 380 : 0) + (fireSim ? sampleFireHeatNear(fireSim, c.x, c.z, c.rainRadius) : 0) * 220 + c.seedCharge * 1.6 - Math.hypot(c.x - flight.x, c.z - flight.z) * 0.22;
    if (sc > bestSc) { bestSc = sc; best = c; }
  }
  return best ?? weather.clouds[0] ?? null;
}
