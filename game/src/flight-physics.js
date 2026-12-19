// flight-physics.js — Aerodynamic model: thrust, lift, drag, bank-turn coupling, flaps, gear, stall, ground effect, wind.

export const MPS_TO_KTS = 1.943844;
export const M_TO_FT = 3.28084;
export const MPS_TO_FPM = 196.8504;

export const AIRCRAFT_LIMITS = {
  baseStallKts: 50, flapStallReductionKts: 8, cruiseKts: 108, maxSpeedKts: 158,
  maxThrustMps2: 20.5, gravityMps2: 9.81, minGroundClearanceM: 2.1,
};

export function createFlightState(spawn = {}) {
  const yaw = spawn.headingRad ?? Math.PI * 0.5;
  const speedMps = spawn.speedMps ?? 52;
  return {
    x: spawn.x ?? -560, y: spawn.y ?? 98, z: spawn.z ?? 58,
    vx: Math.sin(yaw) * speedMps, vy: spawn.vy ?? 0, vz: -Math.cos(yaw) * speedMps,
    pitch: spawn.pitch ?? 0.015, roll: spawn.roll ?? 0, yaw,
    pitchRate: 0, rollRate: 0, yawRate: 0,
    throttle: spawn.throttle ?? 0.72, flaps: spawn.flaps ?? 0,
    gearDown: spawn.gearDown ?? false, brakes: false,
    speedMps, airspeedKts: speedMps * MPS_TO_KTS, vsiFpm: (spawn.vy ?? 0) * MPS_TO_FPM,
    altFt: (spawn.y ?? 98) * M_TO_FT, aglM: 74, aoaDeg: 2.2, gLoad: 1.0,
    stallFactor: 0, stallWarning: false, groundEffect: 0,
    onGround: spawn.onGround ?? false, onRunway: false,
    propAngle: 0, propRpm: 2150, turbulenceShake: 0,
    aileronDeflection: 0, elevatorDeflection: 0, rudderDeflection: 0,
    crashed: false, justTouchedDown: false, touchdownSnapshot: null,
  };
}

export function normalizeAngle(rad) {
  let a = rad % (Math.PI * 2);
  return a < 0 ? a + Math.PI * 2 : a;
}

export function headingDegFromYaw(yawRad) {
  return Math.round((normalizeAngle(yawRad) * 180) / Math.PI) % 360;
}

export function stepFlightPhysics(state, controls, env, upgrades, dt) {
  if (state.crashed) {
    state.propRpm = Math.max(0, state.propRpm - 900 * dt);
    state.propAngle += (state.propRpm / 60) * 0.25 * dt;
    state.justTouchedDown = false;
    return state;
  }

  state.justTouchedDown = false;
  const stepDt = Math.min(Math.max(dt, 0.001), 0.05);

  const throttleDelta = (controls.throttleUp ? 0.55 : 0) - (controls.throttleDown ? 0.55 : 0);
  if (controls.throttlePreset !== null && controls.throttlePreset !== undefined) {
    state.throttle = controls.throttlePreset;
  } else {
    state.throttle = Math.max(0, Math.min(1, state.throttle + throttleDelta * stepDt));
  }

  const engineOut = env.fuel <= 0;
  const effThrottle = engineOut ? 0 : state.throttle;
  state.brakes = Boolean(controls.brakes);

  const thrustMult = 1 + (upgrades.propLevel ?? 0) * 0.14;
  const stallKts = AIRCRAFT_LIMITS.baseStallKts - state.flaps * AIRCRAFT_LIMITS.flapStallReductionKts - (upgrades.propLevel ?? 0) * 3;

  const windX = env.windX ?? 0;
  const windZ = env.windZ ?? 0;
  const hailTurb = env.hailIntensity ?? 0;
  const thermalUpdraft = env.thermalUpdraft ?? 0;

  const airVx = state.vx - windX;
  const airVz = state.vz - windZ;
  const f0x = Math.sin(state.yaw) * Math.cos(state.pitch);
  const f0y = Math.sin(state.pitch);
  const f0z = -Math.cos(state.yaw) * Math.cos(state.pitch);
  const airspeedMps = Math.max(Math.max(0, airVx * f0x + state.vy * f0y + airVz * f0z), Math.hypot(airVx, state.vy, airVz) * 0.85);
  const airspeedKts = airspeedMps * MPS_TO_KTS;

  const authority = Math.max(0.28, Math.min(1.25, airspeedKts / 88));
  state.elevatorDeflection += (controls.pitch - state.elevatorDeflection) * Math.min(1, stepDt * 11);
  state.aileronDeflection += (controls.roll - state.aileronDeflection) * Math.min(1, stepDt * 12);
  state.rudderDeflection += (controls.yaw - state.rudderDeflection) * Math.min(1, stepDt * 10);

  const stallMargin = (stallKts - airspeedKts) / 14;
  const pitchStall = Math.max(0, (state.pitch - 0.36) * 2.2);
  const rawStall = state.onGround ? 0 : Math.max(0, Math.min(1, Math.max(stallMargin, pitchStall * (airspeedKts < 76 ? 1 : 0.25))));
  state.stallFactor += (rawStall - state.stallFactor) * Math.min(1, stepDt * 5.5);
  state.stallWarning = !state.onGround && (airspeedKts < stallKts + 7 || state.stallFactor > 0.25);

  const pitchTarget = state.onGround
    ? Math.max(0, controls.pitch * 0.95 * Math.min(1, airspeedKts / 48))
    : controls.pitch * 0.82 * authority - state.stallFactor * 0.65;
  const rollTarget = state.onGround ? -state.roll * 5.0 : controls.roll * 1.85 * authority;
  const bankYaw = state.onGround ? 0 : Math.sin(state.roll) * 0.92 * Math.min(1.1, 68 / Math.max(46, airspeedKts));
  const manualYaw = controls.yaw * (state.onGround ? 0.95 * Math.min(1, airspeedKts / 14 + 0.25) : 0.58 * authority);

  const turbPitch = hailTurb > 0 ? Math.sin(env.time * 13.7) * 0.22 * hailTurb : 0;
  const turbRoll = hailTurb > 0 ? Math.cos(env.time * 17.3) * 0.42 * hailTurb : 0;
  state.turbulenceShake = hailTurb * 0.85 + state.stallFactor * 0.45;

  state.pitchRate += (pitchTarget + turbPitch - state.pitchRate) * Math.min(1, stepDt * 7.5);
  state.rollRate += (rollTarget + turbRoll - state.rollRate) * Math.min(1, stepDt * 8.2);
  state.yawRate += (bankYaw + manualYaw - state.yawRate) * Math.min(1, stepDt * 6.0);

  state.pitch = Math.max(-0.78, Math.min(0.72, state.pitch + state.pitchRate * stepDt));
  state.roll = Math.max(-1.22, Math.min(1.22, state.roll + state.rollRate * stepDt));
  state.yaw = normalizeAngle(state.yaw + state.yawRate * stepDt);

  if (!state.onGround && Math.abs(controls.roll) < 0.05 && Math.abs(state.roll) < 0.65) {
    state.roll *= Math.exp(-stepDt * 0.52);
  }
  if (!state.onGround && Math.abs(controls.pitch) < 0.05 && state.stallFactor < 0.15) {
    state.pitch += (0.01 - state.pitch) * Math.min(1, stepDt * 0.6);
  }

  const groundInfo = env.sampleGround(state.x, state.z);
  state.onRunway = groundInfo.onRunway;
  state.aglM = Math.max(0, state.y - groundInfo.height - AIRCRAFT_LIMITS.minGroundClearanceM);
  state.groundEffect = state.onGround ? 0 : Math.max(0, 1 - state.aglM / 12) * 0.16;

  const fx = Math.sin(state.yaw) * Math.cos(state.pitch);
  const fy = Math.sin(state.pitch);
  const fz = -Math.cos(state.yaw) * Math.cos(state.pitch);

  const density = Math.max(0.76, 1 - state.y / 1400);
  const thrustAccel = effThrottle * AIRCRAFT_LIMITS.maxThrustMps2 * thrustMult * density;
  const dragCoeff = 0.0034 + state.flaps * 0.0015 + (state.gearDown ? 0.0011 : 0) + state.stallFactor * 0.0055
    + Math.abs(Math.sin(state.roll)) * 0.0014 + Math.max(0, state.pitch) * 0.0012;
  const dragDecel = dragCoeff * airspeedMps * airspeedMps;

  const speedRatio = airspeedKts / 84;
  const liftCoeff = (1 - state.stallFactor * 0.62) * (1 + state.flaps * 0.24 + state.groundEffect) * density;
  const verticalLift = AIRCRAFT_LIMITS.gravityMps2 * Math.min(1.18, speedRatio * speedRatio * 0.88 + 0.12) * liftCoeff * Math.max(0.32, Math.cos(state.roll))
    + fy * airspeedMps * 0.72 + thermalUpdraft;

  const maxMps = (AIRCRAFT_LIMITS.maxSpeedKts + (upgrades.propLevel ?? 0) * 8) / MPS_TO_KTS;
  let nextSpeed = Math.max(0, Math.min(maxMps, state.speedMps + (thrustAccel - dragDecel - fy * 6.4) * stepDt));

  if (state.onGround) {
    const friction = (state.onRunway ? 1.8 : 6.8) + (state.brakes ? 14.5 : 0);
    nextSpeed = Math.max(0, nextSpeed - friction * stepDt);
    state.speedMps = nextSpeed;
    state.vx = Math.sin(state.yaw) * nextSpeed;
    state.vz = -Math.cos(state.yaw) * nextSpeed;
    state.vy = 0;
    if (nextSpeed * MPS_TO_KTS >= stallKts + 4 && state.pitch > 0.06) {
      state.onGround = false;
      state.vy = Math.max(3.2, nextSpeed * Math.sin(state.pitch) * 0.85);
    }
  } else {
    state.speedMps = nextSpeed;
    const blend = Math.min(1, stepDt * (3.8 + authority * 1.6));
    state.vx += (fx * nextSpeed + windX * 0.45 - state.vx) * blend;
    state.vz += (fz * nextSpeed + windZ * 0.45 - state.vz) * blend;
    const targetVy = fy * nextSpeed + (verticalLift - AIRCRAFT_LIMITS.gravityMps2 - state.stallFactor * 7.8) * 0.45;
    state.vy = Math.max(-34, Math.min(24, state.vy + (targetVy - state.vy) * Math.min(1, stepDt * 3.6)));
  }

  state.x = Math.max(-1500, Math.min(1500, state.x + state.vx * stepDt));
  state.z = Math.max(-1500, Math.min(1500, state.z + state.vz * stepDt));
  state.y = Math.min(460, state.y + state.vy * stepDt);

  const newGround = env.sampleGround(state.x, state.z);
  const wheelHeight = newGround.height + AIRCRAFT_LIMITS.minGroundClearanceM;
  if (state.y <= wheelHeight) {
    if (!state.onGround) {
      state.justTouchedDown = true;
      state.touchdownSnapshot = {
        vsiFpm: state.vy * MPS_TO_FPM,
        airspeedKts: state.speedMps * MPS_TO_KTS,
        bankDeg: Math.abs((state.roll * 180) / Math.PI),
        pitchDeg: (state.pitch * 180) / Math.PI,
        aoaDeg: state.aoaDeg,
        gearDown: state.gearDown,
        onRunway: newGround.onRunway,
        centerlineOffsetM: newGround.centerlineOffsetM,
        headingErrorDeg: newGround.runwayHeadingErrorDeg(headingDegFromYaw(state.yaw)),
        stallFactor: state.stallFactor,
        inWater: newGround.inWater,
      };
    }
    state.y = wheelHeight;
    state.vy = 0;
    state.onGround = true;
    state.onRunway = newGround.onRunway;
    state.roll *= 0.4;
    if (state.pitch < 0) state.pitch = 0;
  }

  const pathAngle = Math.atan2(state.vy, Math.max(4, Math.hypot(state.vx, state.vz)));
  state.aoaDeg = ((state.pitch - pathAngle) * 180) / Math.PI;
  state.airspeedKts = Math.hypot(state.vx - windX * 0.45, state.vy, state.vz - windZ * 0.45) * MPS_TO_KTS;
  state.vsiFpm = state.vy * MPS_TO_FPM;
  state.altFt = state.y * M_TO_FT;
  state.aglM = Math.max(0, state.y - wheelHeight);
  state.gLoad = Math.max(0.3, Math.min(3.8, 1 / Math.max(0.35, Math.cos(state.roll)) + state.pitchRate * 0.6));

  const targetRpm = engineOut ? Math.max(240, state.airspeedKts * 8) : 780 + effThrottle * 1920;
  state.propRpm += (targetRpm - state.propRpm) * Math.min(1, stepDt * 5.0);
  state.propAngle = (state.propAngle + (state.propRpm / 60) * Math.PI * 2 * stepDt) % (Math.PI * 200);
  return state;
}
