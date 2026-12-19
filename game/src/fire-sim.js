// fire-sim.js — Cellular wildfire spread, rain-wall suppression, dynamic valley regreening,
// steam bursts, and hydroelectric reservoir catchment runoff simulation.

export const FIRE_GRID_SIZE = 36;
export const FIRE_WORLD_HALF = 960;

export function createFireSimulation(mission, sampleGroundFn) {
  const n = FIRE_GRID_SIZE * FIRE_GRID_SIZE;
  const fuel = new Float32Array(n);
  const fire = new Float32Array(n);
  const burned = new Float32Array(n);
  const moisture = new Float32Array(n);
  const dryBase = new Float32Array(n);
  const cellStep = (FIRE_WORLD_HALF * 2) / FIRE_GRID_SIZE;

  for (let gz = 0; gz < FIRE_GRID_SIZE; gz++) {
    for (let gx = 0; gx < FIRE_GRID_SIZE; gx++) {
      const idx = gz * FIRE_GRID_SIZE + gx;
      const wx = -FIRE_WORLD_HALF + (gx + 0.5) * cellStep;
      const wz = -FIRE_WORLD_HALF + (gz + 0.5) * cellStep;
      const g = sampleGroundFn(wx, wz);
      if (g.onRunway || g.inWater || g.height > 155) {
        fuel[idx] = 0;
        moisture[idx] = g.inWater ? 1.0 : 0.14;
      } else {
        fuel[idx] = 0.72 + 0.28 * Math.abs(Math.sin(gx * 0.7 + gz * 1.1));
        moisture[idx] = mission.initialMoisture ?? 0.06;
        dryBase[idx] = 1;
      }
    }
  }

  let initialBurning = 0;
  for (const cluster of mission.fires) {
    const r = cluster.radius ?? 98;
    for (let gz = 0; gz < FIRE_GRID_SIZE; gz++) {
      for (let gx = 0; gx < FIRE_GRID_SIZE; gx++) {
        const idx = gz * FIRE_GRID_SIZE + gx;
        if (fuel[idx] <= 0.1) continue;
        const wx = -FIRE_WORLD_HALF + (gx + 0.5) * cellStep;
        const wz = -FIRE_WORLD_HALF + (gz + 0.5) * cellStep;
        const d = Math.hypot(wx - cluster.x, wz - cluster.z);
        if (d <= r) {
          const val = Math.max(0.5, 1 - (d / r) * 0.5);
          if (fire[idx] < 0.2) initialBurning++;
          fire[idx] = Math.max(fire[idx], val);
        }
      }
    }
  }

  for (const wet of mission.wetZones ?? []) {
    const r = wet.radius ?? 140;
    for (let gz = 0; gz < FIRE_GRID_SIZE; gz++) {
      for (let gx = 0; gx < FIRE_GRID_SIZE; gx++) {
        const idx = gz * FIRE_GRID_SIZE + gx;
        const wx = -FIRE_WORLD_HALF + (gx + 0.5) * cellStep;
        const wz = -FIRE_WORLD_HALF + (gz + 0.5) * cellStep;
        if (Math.hypot(wx - wet.x, wz - wet.z) <= r) {
          moisture[idx] = Math.max(moisture[idx], 0.92);
          fire[idx] = 0;
        }
      }
    }
  }

  return {
    size: FIRE_GRID_SIZE, halfExtent: FIRE_WORLD_HALF, cellStep,
    fuel, fire, burned, moisture, dryBase,
    damLevel: mission.initialDamLevel ?? 0.32,
    targetDamLevel: mission.targetDamLevel ?? 0.65,
    spreadRate: mission.fireSpreadRate ?? 0.03,
    initialFireCount: Math.max(1, initialBurning),
    activeFireCount: initialBurning,
    firesExtinguished: 0, regreenedCells: 0,
    totalBurnableCells: dryBase.reduce((a, b) => a + b, 0),
    regreenRatio: 0, valleySavedRatio: 1.0,
    steamBursts: [], dirtyTerrainColors: true, stepAccumulator: 0,
  };
}

export function stepFireSimulation(sim, weather, dt) {
  sim.stepAccumulator += dt;
  for (let i = sim.steamBursts.length - 1; i >= 0; i--) {
    const s = sim.steamBursts[i];
    s.life -= dt; s.y += 15 * dt; s.scale += 11 * dt;
    if (s.life <= 0) sim.steamBursts.splice(i, 1);
  }

  const tickDt = 0.2;
  if (sim.stepAccumulator < tickDt) return;
  sim.stepAccumulator -= tickDt;

  const size = sim.size, step = sim.cellStep;
  const nextFire = new Float32Array(sim.fire);
  let activeCount = 0, greenCount = 0, burnedCount = 0, damGain = 0;

  // Apply active Rain Walls -> saturate terrain lush emerald, douse fires into steam, fill dam
  for (const cloud of weather.clouds) {
    if (cloud.rainIntensity <= 0.05) continue;
    const r = cloud.rainRadius * 1.12;
    const rSq = r * r;
    const minGx = Math.max(0, Math.floor((cloud.x - r + sim.halfExtent) / step));
    const maxGx = Math.min(size - 1, Math.floor((cloud.x + r + sim.halfExtent) / step));
    const minGz = Math.max(0, Math.floor((cloud.z - r + sim.halfExtent) / step));
    const maxGz = Math.min(size - 1, Math.floor((cloud.z + r + sim.halfExtent) / step));

    for (let gz = minGz; gz <= maxGz; gz++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        const wx = -sim.halfExtent + (gx + 0.5) * step;
        const wz = -sim.halfExtent + (gz + 0.5) * step;
        const dSq = (wx - cloud.x) ** 2 + (wz - cloud.z) ** 2;
        if (dSq > rSq) continue;
        const falloff = 1 - Math.sqrt(dSq) / r;
        const dose = (0.42 + falloff * 0.58) * cloud.rainIntensity * tickDt * 3.4;
        const idx = gz * size + gx;
        sim.moisture[idx] = Math.min(1.0, sim.moisture[idx] + dose);
        if (sim.fire[idx] > 0.05) {
          const prev = sim.fire[idx];
          nextFire[idx] = Math.max(0, nextFire[idx] - dose * 2.5);
          if (prev >= 0.2 && nextFire[idx] < 0.2) {
            sim.firesExtinguished += 1;
            if (sim.steamBursts.length < 40) {
              sim.steamBursts.push({ x: wx, y: 28, z: wz, scale: 9, life: 2.0, maxLife: 2.0 });
            }
          }
        }
      }
    }

    const distDam = Math.hypot(cloud.x - 420, cloud.z + 110);
    damGain += 0.011 * cloud.rainIntensity * (distDam < 390 ? 1.85 : 0.72) * tickDt;
  }

  if (damGain > 0) sim.damLevel = Math.min(1.0, sim.damLevel + damGain);

  const windDirX = weather.windX >= 0 ? 1 : -1;
  const windDirZ = weather.windZ >= 0 ? 1 : -1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  for (let gz = 0; gz < size; gz++) {
    for (let gx = 0; gx < size; gx++) {
      const idx = gz * size + gx;
      const f = nextFire[idx];
      if (f >= 0.2) {
        activeCount++;
        sim.burned[idx] = Math.min(1, sim.burned[idx] + 0.012 * f * tickDt);
        sim.fuel[idx] = Math.max(0.05, sim.fuel[idx] - 0.005 * f * tickDt);
        for (const [dx, dz] of dirs) {
          const nx = gx + dx, nz = gz + dz;
          if (nx < 0 || nx >= size || nz < 0 || nz >= size) continue;
          const nIdx = nz * size + nx;
          if (sim.fuel[nIdx] < 0.25 || sim.moisture[nIdx] > 0.34 || nextFire[nIdx] > 0.55) continue;
          const wBias = (dx === windDirX ? 1.45 : 0.8) * (dz === windDirZ ? 1.25 : 0.85);
          nextFire[nIdx] = Math.min(1.0, nextFire[nIdx] + sim.spreadRate * f * wBias * tickDt);
        }
      } else if (f > 0) {
        nextFire[idx] = Math.max(0, f - 0.04 * tickDt);
      }
      if (sim.dryBase[idx] > 0) {
        if (sim.moisture[idx] >= 0.42) greenCount++;
        if (sim.burned[idx] >= 0.55) burnedCount++;
      }
    }
  }

  sim.fire.set(nextFire);
  sim.activeFireCount = activeCount;
  sim.regreenedCells = greenCount;
  sim.regreenRatio = sim.totalBurnableCells > 0 ? greenCount / sim.totalBurnableCells : 0;
  sim.valleySavedRatio = Math.max(0, 1 - burnedCount / Math.max(1, sim.totalBurnableCells * 0.38));
  sim.dirtyTerrainColors = true;
}

export function sampleFireHeatNear(sim, wx, wz, radius) {
  const step = sim.cellStep;
  const minGx = Math.max(0, Math.floor((wx - radius + sim.halfExtent) / step));
  const maxGx = Math.min(sim.size - 1, Math.floor((wx + radius + sim.halfExtent) / step));
  const minGz = Math.max(0, Math.floor((wz - radius + sim.halfExtent) / step));
  const maxGz = Math.min(sim.size - 1, Math.floor((wz + radius + sim.halfExtent) / step));
  let heat = 0;
  for (let gz = minGz; gz <= maxGz; gz++) {
    for (let gx = minGx; gx <= maxGx; gx++) heat += sim.fire[gz * sim.size + gx];
  }
  return heat;
}
