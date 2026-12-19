// flight-physics.js — Aerodynamic model: thrust, lift, drag, bank-turn coupling, flaps, gear, stall, ground effect & wind.

export const MPS_TO_KTS = 1.943844, M_TO_FT = 3.28084, MPS_TO_FPM = 196.8504;
export const AIRCRAFT_LIMITS = { baseStallKts: 50, flapStallReductionKts: 8, cruiseKts: 108, maxSpeedKts: 158, maxThrustMps2: 20.5, gravityMps2: 9.81, minGroundClearanceM: 2.1 };

export function createFlightState(s = {}) {
  const yaw = s.headingRad ?? Math.PI * 0.5, sp = s.speedMps ?? 52;
  return {
    x: s.x ?? -560, y: s.y ?? 98, z: s.z ?? 58, vx: Math.sin(yaw) * sp, vy: s.vy ?? 0, vz: -Math.cos(yaw) * sp,
    pitch: s.pitch ?? 0.015, roll: s.roll ?? 0, yaw, pitchRate: 0, rollRate: 0, yawRate: 0,
    throttle: s.throttle ?? 0.72, flaps: s.flaps ?? 0, gearDown: s.gearDown ?? false, brakes: false,
    speedMps: sp, airspeedKts: sp * MPS_TO_KTS, vsiFpm: (s.vy ?? 0) * MPS_TO_FPM, altFt: (s.y ?? 98) * M_TO_FT,
    aglM: 74, aoaDeg: 2.2, gLoad: 1.0, stallFactor: 0, stallWarning: false, groundEffect: 0,
    onGround: s.onGround ?? false, onRunway: false, propAngle: 0, propRpm: 2150, turbulenceShake: 0,
    aileronDeflection: 0, elevatorDeflection: 0, rudderDeflection: 0, crashed: false, justTouchedDown: false, touchdownSnapshot: null,
  };
}

export const normalizeAngle = (rad) => { const a = rad % 6.2831853; return a < 0 ? a + 6.2831853 : a; };
export const headingDegFromYaw = (yaw) => Math.round((normalizeAngle(yaw) * 180) / Math.PI) % 360;

export function stepFlightPhysics(st, ctrl, env, upg, dt) {
  if (st.crashed) { st.propRpm = Math.max(0, st.propRpm - 900 * dt); st.propAngle += (st.propRpm / 60) * 0.25 * dt; st.justTouchedDown = false; return st; }
  st.justTouchedDown = false;
  const h = Math.min(Math.max(dt, 0.001), 0.05);
  st.throttle = ctrl.throttlePreset != null ? ctrl.throttlePreset : Math.max(0, Math.min(1, st.throttle + ((ctrl.throttleUp ? 0.55 : 0) - (ctrl.throttleDown ? 0.55 : 0)) * h));
  const out = env.fuel <= 0, effThr = out ? 0 : st.throttle;
  st.brakes = Boolean(ctrl.brakes);

  const thrustMult = 1 + (upg.propLevel ?? 0) * 0.14;
  const stallKts = AIRCRAFT_LIMITS.baseStallKts - st.flaps * AIRCRAFT_LIMITS.flapStallReductionKts - (upg.propLevel ?? 0) * 3 - (upg.stolSlatsLevel ?? 0) * 4;
  const wX = env.windX ?? 0, wZ = env.windZ ?? 0, hail = env.hailIntensity ?? 0, therm = env.thermalUpdraft ?? 0;

  const airVx = st.vx - wX, airVz = st.vz - wZ;
  const f0x = Math.sin(st.yaw) * Math.cos(st.pitch), f0y = Math.sin(st.pitch), f0z = -Math.cos(st.yaw) * Math.cos(st.pitch);
  const airMps = Math.max(Math.max(0, airVx * f0x + st.vy * f0y + airVz * f0z), Math.hypot(airVx, st.vy, airVz) * 0.85);
  const airKts = airMps * MPS_TO_KTS, auth = Math.max(0.28, Math.min(1.25, airKts / 88));

  st.elevatorDeflection += (ctrl.pitch - st.elevatorDeflection) * Math.min(1, h * 11);
  st.aileronDeflection += (ctrl.roll - st.aileronDeflection) * Math.min(1, h * 12);
  st.rudderDeflection += (ctrl.yaw - st.rudderDeflection) * Math.min(1, h * 10);

  const rawStall = st.onGround ? 0 : Math.max(0, Math.min(1, Math.max((stallKts - airKts) / 14, Math.max(0, (st.pitch - 0.36) * 2.2) * (airKts < 76 ? 1 : 0.25))));
  st.stallFactor += (rawStall - st.stallFactor) * Math.min(1, h * 5.5);
  st.stallWarning = !st.onGround && (airKts < stallKts + 7 || st.stallFactor > 0.25);

  const pT = st.onGround ? Math.max(0, ctrl.pitch * 0.95 * Math.min(1, airKts / 48)) : ctrl.pitch * 0.82 * auth - st.stallFactor * 0.65;
  const rT = st.onGround ? -st.roll * 5 : ctrl.roll * 1.85 * auth;
  const bY = st.onGround ? 0 : Math.sin(st.roll) * 0.92 * Math.min(1.1, 68 / Math.max(46, airKts));
  const mY = ctrl.yaw * (st.onGround ? 0.95 * Math.min(1, airKts / 14 + 0.25) : 0.58 * auth);
  st.turbulenceShake = hail * 0.85 + st.stallFactor * 0.45;
  st.pitchRate += (pT + (hail > 0 ? Math.sin(env.time * 13.7) * 0.22 * hail : 0) - st.pitchRate) * Math.min(1, h * 7.5);
  st.rollRate += (rT + (hail > 0 ? Math.cos(env.time * 17.3) * 0.42 * hail : 0) - st.rollRate) * Math.min(1, h * 8.2);
  st.yawRate += (bY + mY - st.yawRate) * Math.min(1, h * 6);
  st.pitch = Math.max(-0.78, Math.min(0.72, st.pitch + st.pitchRate * h));
  st.roll = Math.max(-1.22, Math.min(1.22, st.roll + st.rollRate * h));
  st.yaw = normalizeAngle(st.yaw + st.yawRate * h);
  if (!st.onGround && Math.abs(ctrl.roll) < 0.05 && Math.abs(st.roll) < 0.65) st.roll *= Math.exp(-h * 0.52);
  if (!st.onGround && Math.abs(ctrl.pitch) < 0.05 && st.stallFactor < 0.15) st.pitch += (0.01 - st.pitch) * Math.min(1, h * 0.6);

  const g0 = env.sampleGround(st.x, st.z);
  st.onRunway = g0.onRunway;
  st.aglM = Math.max(0, st.y - g0.height - AIRCRAFT_LIMITS.minGroundClearanceM);
  st.groundEffect = st.onGround ? 0 : Math.max(0, 1 - st.aglM / 12) * 0.16;

  const fx = Math.sin(st.yaw) * Math.cos(st.pitch), fy = Math.sin(st.pitch), fz = -Math.cos(st.yaw) * Math.cos(st.pitch);
  const dens = Math.max(0.76, 1 - st.y / 1400);
  const thrust = effThr * AIRCRAFT_LIMITS.maxThrustMps2 * thrustMult * dens;
  const drag = (0.0034 + st.flaps * 0.0015 + (st.gearDown ? 0.0011 : 0) + st.stallFactor * 0.0055 + Math.abs(Math.sin(st.roll)) * 0.0014 + Math.max(0, st.pitch) * 0.0012) * airMps * airMps;
  const sr = airKts / 84, fLift = st.flaps * (0.24 + (upg.kevlarFlapsLevel ?? 0) * 0.05) + st.groundEffect * (1 + (upg.radarAltLevel ?? 0) * 0.18);
  const vLift = AIRCRAFT_LIMITS.gravityMps2 * Math.min(1.18, sr * sr * 0.88 + 0.12) * (1 - st.stallFactor * 0.62) * (1 + fLift) * dens * Math.max(0.32, Math.cos(st.roll)) + fy * airMps * 0.72 + therm;

  const maxMps = (AIRCRAFT_LIMITS.maxSpeedKts + (upg.propLevel ?? 0) * 8) / MPS_TO_KTS;
  let nextSp = Math.max(0, Math.min(maxMps, st.speedMps + (thrust - drag - fy * 6.4) * h));
  if (st.onGround) {
    nextSp = Math.max(0, nextSp - ((st.onRunway ? 1.8 : 6.8) + (st.brakes ? 14.5 : 0)) * h);
    st.speedMps = nextSp; st.vx = Math.sin(st.yaw) * nextSp; st.vz = -Math.cos(st.yaw) * nextSp; st.vy = 0;
    if (nextSp * MPS_TO_KTS >= stallKts + 4 && st.pitch > 0.06) { st.onGround = false; st.vy = Math.max(3.2, nextSp * Math.sin(st.pitch) * 0.85); }
  } else {
    st.speedMps = nextSp; const bl = Math.min(1, h * (3.8 + auth * 1.6));
    st.vx += (fx * nextSp + wX * 0.45 - st.vx) * bl; st.vz += (fz * nextSp + wZ * 0.45 - st.vz) * bl;
    const tVy = fy * nextSp + (vLift - AIRCRAFT_LIMITS.gravityMps2 - st.stallFactor * 7.8) * 0.45;
    st.vy = Math.max(-34, Math.min(24, st.vy + (tVy - st.vy) * Math.min(1, h * 3.6)));
  }

  st.x = Math.max(-1500, Math.min(1500, st.x + st.vx * h));
  st.z = Math.max(-1500, Math.min(1500, st.z + st.vz * h));
  st.y = Math.min(460, st.y + st.vy * h);

  const g1 = env.sampleGround(st.x, st.z), wH = g1.height + AIRCRAFT_LIMITS.minGroundClearanceM;
  if (st.y <= wH) {
    if (!st.onGround) {
      st.justTouchedDown = true;
      st.touchdownSnapshot = { vsiFpm: st.vy * MPS_TO_FPM, airspeedKts: st.speedMps * MPS_TO_KTS, bankDeg: Math.abs((st.roll * 180) / Math.PI), pitchDeg: (st.pitch * 180) / Math.PI, aoaDeg: st.aoaDeg, gearDown: st.gearDown, onRunway: g1.onRunway, centerlineOffsetM: g1.centerlineOffsetM, headingErrorDeg: g1.runwayHeadingErrorDeg(headingDegFromYaw(st.yaw)), stallFactor: st.stallFactor, inWater: g1.inWater };
    }
    st.y = wH; st.vy = 0; st.onGround = true; st.onRunway = g1.onRunway; st.roll *= 0.4; if (st.pitch < 0) st.pitch = 0;
  }

  st.aoaDeg = ((st.pitch - Math.atan2(st.vy, Math.max(4, Math.hypot(st.vx, st.vz)))) * 180) / Math.PI;
  st.airspeedKts = Math.hypot(st.vx - wX * 0.45, st.vy, st.vz - wZ * 0.45) * MPS_TO_KTS;
  st.vsiFpm = st.vy * MPS_TO_FPM; st.altFt = st.y * M_TO_FT; st.aglM = Math.max(0, st.y - wH);
  st.gLoad = Math.max(0.3, Math.min(3.8, 1 / Math.max(0.35, Math.cos(st.roll)) + st.pitchRate * 0.6));
  const tRpm = out ? Math.max(240, st.airspeedKts * 8) : 780 + effThr * 1920;
  st.propRpm += (tRpm - st.propRpm) * Math.min(1, h * 5);
  st.propAngle = (st.propAngle + (st.propRpm / 60) * 6.2831853 * h) % 628.318;
  return st;
}
