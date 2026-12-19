// fire-sim.js — Cellular wildfire spread, charred burn scars, rain-wall suppression, dynamic valley regreening & dam runoff.

export const FIRE_GRID_SIZE = 36, FIRE_WORLD_HALF = 960;

export function createFireSimulation(mission, sampleGroundFn) {
  const N = FIRE_GRID_SIZE, n = N * N, step = (FIRE_WORLD_HALF * 2) / N;
  const fuel = new Float32Array(n), fire = new Float32Array(n), burned = new Float32Array(n), moisture = new Float32Array(n), dryBase = new Float32Array(n);
  for (let gz = 0; gz < N; gz++) for (let gx = 0; gx < N; gx++) {
    const idx = gz * N + gx, g = sampleGroundFn(-FIRE_WORLD_HALF + (gx + 0.5) * step, -FIRE_WORLD_HALF + (gz + 0.5) * step);
    if (g.onRunway || g.inWater || g.height > 155) { moisture[idx] = g.inWater ? 1 : 0.14; }
    else { fuel[idx] = 0.72 + 0.28 * Math.abs(Math.sin(gx * 0.7 + gz * 1.1)); moisture[idx] = mission.initialMoisture ?? 0.06; dryBase[idx] = 1; }
  }
  let initBurn = 0;
  for (const cl of mission.fires) {
    const r = cl.radius ?? 98;
    for (let gz = 0; gz < N; gz++) for (let gx = 0; gx < N; gx++) {
      const idx = gz * N + gx; if (fuel[idx] <= 0.1) continue;
      const d = Math.hypot(-FIRE_WORLD_HALF + (gx + 0.5) * step - cl.x, -FIRE_WORLD_HALF + (gz + 0.5) * step - cl.z);
      if (d <= r) { const v = Math.max(0.5, 1 - (d / r) * 0.5); if (fire[idx] < 0.2) initBurn++; fire[idx] = Math.max(fire[idx], v); burned[idx] = Math.max(burned[idx], v * 0.58); }
    }
  }
  return {
    size: N, halfExtent: FIRE_WORLD_HALF, cellStep: step, fuel, fire, burned, moisture, dryBase,
    damLevel: mission.initialDamLevel ?? 0.32, targetDamLevel: mission.targetDamLevel ?? 0.65, spreadRate: mission.fireSpreadRate ?? 0.03,
    initialFireCount: Math.max(1, initBurn), activeFireCount: initBurn, firesExtinguished: 0, regreenedCells: 0,
    totalBurnableCells: dryBase.reduce((a, b) => a + b, 0), regreenRatio: 0, valleySavedRatio: 1, steamBursts: [], dirtyTerrainColors: true, stepAccumulator: 0,
  };
}

export function stepFireSimulation(sim, weather, dt) {
  sim.stepAccumulator += dt;
  for (let i = sim.steamBursts.length - 1; i >= 0; i--) { const s = sim.steamBursts[i]; s.life -= dt; s.y += 15 * dt; s.scale += 11 * dt; if (s.life <= 0) sim.steamBursts.splice(i, 1); }
  const tick = 0.2; if (sim.stepAccumulator < tick) return; sim.stepAccumulator -= tick;

  const N = sim.size, step = sim.cellStep, half = sim.halfExtent, next = new Float32Array(sim.fire);
  let active = 0, green = 0, burned = 0, damGain = 0;

  for (const cl of weather.clouds) {
    if (cl.rainIntensity <= 0.05) continue;
    const r = cl.rainRadius * 1.12, rSq = r * r;
    const x0 = Math.max(0, Math.floor((cl.x - r + half) / step)), x1 = Math.min(N - 1, Math.floor((cl.x + r + half) / step));
    const z0 = Math.max(0, Math.floor((cl.z - r + half) / step)), z1 = Math.min(N - 1, Math.floor((cl.z + r + half) / step));
    for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) {
      const wx = -half + (gx + 0.5) * step, wz = -half + (gz + 0.5) * step, dSq = (wx - cl.x) ** 2 + (wz - cl.z) ** 2;
      if (dSq > rSq) continue;
      const dose = (0.42 + (1 - Math.sqrt(dSq) / r) * 0.58) * cl.rainIntensity * tick * 3.4, idx = gz * N + gx;
      sim.moisture[idx] = Math.min(1, sim.moisture[idx] + dose);
      if (sim.fire[idx] > 0.05) {
        const prev = sim.fire[idx]; next[idx] = Math.max(0, next[idx] - dose * 2.5);
        if (prev >= 0.2 && next[idx] < 0.2) { sim.firesExtinguished += 1; if (sim.steamBursts.length < 40) sim.steamBursts.push({ x: wx, y: 28, z: wz, scale: 9, life: 2, maxLife: 2 }); }
      }
    }
    damGain += 0.011 * cl.rainIntensity * (Math.hypot(cl.x - 420, cl.z + 110) < 390 ? 1.85 : 0.72) * tick;
  }
  if (damGain > 0) sim.damLevel = Math.min(1, sim.damLevel + damGain);

  const wdX = weather.windX >= 0 ? 1 : -1, wdZ = weather.windZ >= 0 ? 1 : -1, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let gz = 0; gz < N; gz++) for (let gx = 0; gx < N; gx++) {
    const idx = gz * N + gx, f = next[idx];
    if (f >= 0.2) {
      active++; sim.burned[idx] = Math.min(1, sim.burned[idx] + 0.012 * f * tick); sim.fuel[idx] = Math.max(0.05, sim.fuel[idx] - 0.005 * f * tick);
      for (const [dx, dz] of dirs) {
        const nx = gx + dx, nz = gz + dz; if (nx < 0 || nx >= N || nz < 0 || nz >= N) continue;
        const ni = nz * N + nx; if (sim.fuel[ni] < 0.25 || sim.moisture[ni] > 0.34 || next[ni] > 0.55) continue;
        next[ni] = Math.min(1, next[ni] + sim.spreadRate * f * (dx === wdX ? 1.45 : 0.8) * (dz === wdZ ? 1.25 : 0.85) * tick);
      }
    } else if (f > 0) next[idx] = Math.max(0, f - 0.04 * tick);
    if (sim.dryBase[idx] > 0) { if (sim.moisture[idx] >= 0.42) green++; if (sim.burned[idx] >= 0.55) burned++; }
  }
  sim.fire.set(next); sim.activeFireCount = active; sim.regreenedCells = green;
  sim.regreenRatio = sim.totalBurnableCells > 0 ? green / sim.totalBurnableCells : 0;
  sim.valleySavedRatio = Math.max(0, 1 - burned / Math.max(1, sim.totalBurnableCells * 0.38));
  sim.dirtyTerrainColors = true;
}

export function sampleFireHeatNear(sim, wx, wz, r) {
  const N = sim.size, step = sim.cellStep, half = sim.halfExtent;
  let heat = 0;
  for (let gz = Math.max(0, Math.floor((wz - r + half) / step)); gz <= Math.min(N - 1, Math.floor((wz + r + half) / step)); gz++)
    for (let gx = Math.max(0, Math.floor((wx - r + half) / step)); gx <= Math.min(N - 1, Math.floor((wx + r + half) / step)); gx++) heat += sim.fire[gz * N + gx];
  return heat;
}
