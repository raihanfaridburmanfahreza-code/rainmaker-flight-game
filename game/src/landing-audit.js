// landing-audit.js — Explicit Touchdown & Crash Telemetry Audit with exact thresholds missed & piloting fixes.

const res = (outcome, grade, hullDamage, rearmGranted, sinkFpm, bankDeg, kts, offsetM, headline, metricsLine, fixLine) => ({
  outcome, grade, hullDamage, rearmGranted, sinkFpm, bankDeg, kts, offsetM, headline, metricsLine, fixLine,
});

export function evaluateTouchdown(s, upg = {}) {
  const sink = Math.round(s.vsiFpm), absS = Math.abs(sink), bank = Math.round(s.bankDeg), kts = Math.round(s.airspeedKts);
  const pitch = Math.round(s.pitchDeg), aoa = Math.round(s.aoaDeg), off = Number(s.centerlineOffsetM.toFixed(1)), hErr = Math.round(s.headingErrorDeg);
  const hBonus = (upg.hullLevel ?? 0) * 95 + (upg.kevlarFlapsLevel ?? 0) * 45, minKts = Math.max(48, 58 - (upg.stolSlatsLevel ?? 0) * 4);

  if (s.inWater) return res('crash', 'F', 100, false, sink, bank, kts, off,
    `CRASH AUDIT: Reservoir Impact @ ${kts} kts (${sink} fpm)`, `WATER DITCHING · ${bank}° bank · ${pitch}° pitch · AoA ${aoa}°`,
    'Fix: Hold >= 180 ft AGL over Suncrest Reservoir; align RWY 09 (HDG 090°).');

  if (s.stallFactor > 0.45 || (kts < minKts - 8 && absS > 340)) {
    const miss = Math.max(4, minKts - kts);
    const pTxt = pitch >= 0 ? `+${pitch}° nose-up` : `${Math.abs(pitch)}° nose-down`;
    return res('crash', 'F', 100, false, sink, bank, kts, off,
      `CRASH AUDIT: Stall ${kts} kts @ ${pTxt} — Needed > ${minKts} kts (Missed by ${miss} kts)`,
      `STALL IMPACT · ${sink} fpm · ${bank}° bank · AoA ${aoa}° · ${s.onRunway ? 'RWY 09' : 'APPROACH ZONE'}`,
      pitch >= 0 ? `Fix: Lower nose below +8°, drop Flaps [F], hold Throttle > 70% above ${minKts} kts.` : `Fix: Recover stall early above 250 ft — level wings, push throttle > 75% above ${minKts} kts.`);
  }

  const fatal = 760 + hBonus;
  if (absS > fatal || bank > 28 || (!s.gearDown && absS > 360)) {
    const cause = !s.gearDown ? `Gear-Up Belly Impact @ ${kts} kts` : bank > 28 ? `Wing-Strike Roll (${bank}° bank — Max 28°, Missed by ${bank - 28}°)` : `Hard Vertical Impact (${sink} fpm — Max -${fatal} fpm, Missed by ${absS - fatal} fpm)`;
    return res('crash', 'F', 100, false, sink, bank, kts, off, `CRASH AUDIT: ${cause}`, `${sink} fpm · ${kts} kts · ${bank}° bank · ${s.onRunway ? 'RWY 09' : 'OFF-STRIP'}`,
      !s.gearDown ? 'Fix: Press [G] to lower bush gear before descending past 250 ft AGL.' : 'Fix: Flare nose +5° above 60 kts, level wings < 6° bank, keep sink gentler than -420 fpm.');
  }

  if (!s.onRunway) {
    if (absS > 460 + hBonus || kts > 92) return res('crash', 'F', 100, false, sink, bank, kts, off,
      `CRASH AUDIT: Rough Off-Strip Impact (${kts} kts · ${sink} fpm)`, `OFF-RUNWAY · ${bank}° bank · Centerline ${off}m off · Needed paved RWY 09`,
      'Fix: Align with RWY 09 (HDG 090°) and track PAPI 2-white / 2-red glideslope.');
    return res('bush_landing', 'C', 12, false, sink, bank, kts, off,
      `TOUCHDOWN: BUSH STRIP · ${sink} fpm · ${bank}° bank · ${kts} kts`, 'OFF-RUNWAY FIELD LANDING · Hull -12% · Taxi to RWY 09 to Rearm',
      'Tip: Touch down on paved RWY 09 for instant +100% Flares, Fuel & Hull Repair.');
  }
  if (!s.gearDown) return res('rough', 'C', 24, true, sink, bank, kts, off,
    `TOUCHDOWN: BELLY SCRAPE · ${sink} fpm · GEAR UP · Hull -24%`, `RWY 09 · ${kts} kts · ${bank}° bank · Emergency Rearm +100%`, 'Fix: Press [G] to lower bush gear on final approach.');
  if (absS <= 220 && bank <= 6 && Math.abs(off) <= 6 && hErr <= 14) return res('perfect', 'S', 0, true, sink, bank, kts, off,
    `TOUCHDOWN: GRADE S · ${sink} fpm · ${bank}° bank · +100% REARM`, `SMOOTH FLARE · ${kts} kts · Centerline ${off}m · Flares, Fuel & Hull Restored`, 'Textbook touchdown on PAPI 2W/2R glideslope — cleared for takeoff.');
  if (absS <= 420 && bank <= 12) return res('firm', 'A', 0, true, sink, bank, kts, off,
    `TOUCHDOWN: GRADE A · ${sink} fpm · ${bank}° bank · +100% REARM`, `SOLID RUNWAY LANDING · ${kts} kts · Centerline ${off}m · Flares & Fuel Restored`, 'Clean RWY 09 touchdown — flare slightly earlier at 30 ft AGL for Grade S.');
  return res('hard', 'B', 14, true, sink, bank, kts, off,
    `TOUCHDOWN: GRADE B · ${sink} fpm · ${bank}° bank · Hull -14% · +100% REARM`, `HARD TOUCHDOWN · ${kts} kts · Centerline ${off}m · Rearm Complete`, 'Fix: Keep sink rate gentler than -350 fpm with Flaps [F] and smooth nose flare.');
}

export function evaluateMidairFailure(reason, flight) {
  const kts = Math.round(flight.airspeedKts), agl = Math.round(flight.aglM * 3.28084), bank = Math.round(Math.abs((flight.roll * 180) / Math.PI));
  if (reason === 'hail') return res('crash', 'F', 100, false, Math.round(flight.vsiFpm), bank, kts, 0,
    `CRASH AUDIT: Hail Anvil Airframe Failure (${kts} kts @ ${agl} ft AGL)`, 'HULL 0% · Sustained storm ice impact inside dark rainhead anvil core', 'Fix: Fire flares from cloud edge (120–260m) and bank clear of dark hail core.');
  return res('crash', 'F', 0, false, Math.round(flight.vsiFpm), bank, kts, 0,
    'CRASH AUDIT: Valley Burn Threshold Exceeded', 'WILDFIRE UNCONTAINED · Seed upwind clouds faster to build overlapping Rain Walls', 'Fix: Douse active ridge fronts first, then rearm flares early on RWY 09.');
}
