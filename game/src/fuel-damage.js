// fuel-damage.js — Sortie fuel burn, flare racks, hail damage, 3-LED airframe health & 12-upgrade scaling.

export function createResourceState(upgrades = {}) {
  const maxFlares = 12 + (upgrades.flareRackLevel ?? 0) * 6 + (upgrades.quickReloadLevel ?? 0) * 2;
  const maxFuel = 100 + (upgrades.auxTankLevel ?? 0) * 35;
  const maxHull = 100 + (upgrades.hullLevel ?? 0) * 35 + (upgrades.kevlarFlapsLevel ?? 0) * 15;
  return {
    fuel: maxFuel, maxFuel, flares: maxFlares, maxFlares, hull: maxHull, maxHull,
    hailDamageTaken: 0, rearmsCompleted: 0,
    lowFuelWarn: false, bingoWarn: false, hailWarning: false, rearmCooldown: 0,
    fuelRangeKm: 6.5,
    airframe: { wingOk: true, hullOk: true, gearOk: true },
  };
}

export function stepResourceState(res, flight, env, upgrades, dt) {
  if (flight.crashed) {
    res.airframe.wingOk = res.airframe.hullOk = res.airframe.gearOk = false;
    return { destroyedByHail: false };
  }
  const burnRate = 0.26 + Math.pow(flight.throttle, 1.65) * 1.12;
  if (!flight.onGround || flight.throttle > 0.12) {
    res.fuel = Math.max(0, res.fuel - burnRate * dt);
  }
  const fuelRatio = res.fuel / res.maxFuel;
  res.lowFuelWarn = fuelRatio < 0.25;
  res.bingoWarn = fuelRatio < 0.30 || res.flares <= 2;

  const secLeft = res.fuel / Math.max(0.32, burnRate), spdMps = Math.max(36, flight.speedMps);
  res.fuelRangeKm = Number(((secLeft * spdMps) / 1000).toFixed(1));

  const deIceFactor = Math.max(0.22, 1 - (upgrades.deIceLevel ?? 0) * 0.32 - (upgrades.pitotHeatLevel ?? 0) * 0.12);
  const hail = env.hailIntensity ?? 0;
  res.hailWarning = hail > 0.12;
  if (hail > 0.12) {
    const dmg = hail * 14.5 * deIceFactor * dt;
    res.hull = Math.max(0, res.hull - dmg);
    res.hailDamageTaken += dmg;
  }

  const hullRatio = res.hull / res.maxHull;
  res.airframe.wingOk = !res.hailWarning && res.hailDamageTaken < 36;
  res.airframe.hullOk = hullRatio >= 0.45;
  res.airframe.gearOk = flight.gearDown || flight.aglM > 65;

  if (res.rearmCooldown > 0) res.rearmCooldown = Math.max(0, res.rearmCooldown - dt);
  return { destroyedByHail: res.hull <= 0 };
}

export function applyRunwayRearm(res) {
  const needed = res.flares < res.maxFlares || res.fuel < res.maxFuel * 0.96 || res.hull < res.maxHull * 0.96;
  res.flares = res.maxFlares;
  res.fuel = res.maxFuel;
  res.hull = res.maxHull;
  res.hailDamageTaken = 0;
  res.airframe.wingOk = res.airframe.hullOk = res.airframe.gearOk = true;
  if (needed && res.rearmCooldown <= 0) {
    res.rearmsCompleted += 1;
    res.rearmCooldown = 6.0;
    return true;
  }
  return false;
}
