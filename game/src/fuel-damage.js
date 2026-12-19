// fuel-damage.js — Sortie fuel burn, flare rack magazines, hail core damage, and runway rearming.

export function createResourceState(upgrades = {}) {
  const maxFlares = 12 + (upgrades.flareRackLevel ?? 0) * 6;
  const maxFuel = 100 + (upgrades.auxTankLevel ?? 0) * 35;
  const maxHull = 100 + (upgrades.hullLevel ?? 0) * 35;
  return {
    fuel: maxFuel, maxFuel, flares: maxFlares, maxFlares, hull: maxHull, maxHull,
    hailDamageTaken: 0, rearmsCompleted: 0, lowFuelWarn: false, hailWarning: false, rearmCooldown: 0,
  };
}

export function stepResourceState(res, flight, env, upgrades, dt) {
  if (flight.crashed) return { destroyedByHail: false };
  if (!flight.onGround || flight.throttle > 0.12) {
    res.fuel = Math.max(0, res.fuel - (0.28 + Math.pow(flight.throttle, 1.65) * 1.15) * dt);
  }
  res.lowFuelWarn = res.fuel / res.maxFuel < 0.22;

  const deIceFactor = Math.max(0.28, 1 - (upgrades.deIceLevel ?? 0) * 0.35);
  const hail = env.hailIntensity ?? 0;
  res.hailWarning = hail > 0.12;
  if (hail > 0.12) {
    const dmg = hail * 14.5 * deIceFactor * dt;
    res.hull = Math.max(0, res.hull - dmg);
    res.hailDamageTaken += dmg;
  }
  if (res.rearmCooldown > 0) res.rearmCooldown = Math.max(0, res.rearmCooldown - dt);
  return { destroyedByHail: res.hull <= 0 };
}

export function applyRunwayRearm(res) {
  const needed = res.flares < res.maxFlares || res.fuel < res.maxFuel * 0.96 || res.hull < res.maxHull * 0.96;
  res.flares = res.maxFlares;
  res.fuel = res.maxFuel;
  res.hull = res.maxHull;
  if (needed && res.rearmCooldown <= 0) {
    res.rearmsCompleted += 1;
    res.rearmCooldown = 6.0;
    return true;
  }
  return false;
}
