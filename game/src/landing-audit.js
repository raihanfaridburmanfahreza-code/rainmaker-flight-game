// landing-audit.js — Explicit Touchdown & Crash Telemetry Audit.
// Evaluates sink rate (fpm), bank angle, airspeed, gear, centerline offset, and stall AoA
// to report exactly what happened and the actionable piloting fix.

export function evaluateTouchdown(snapshot, upgrades = {}) {
  const sinkFpm = Math.round(snapshot.vsiFpm);
  const absSink = Math.abs(sinkFpm);
  const bankDeg = Math.round(snapshot.bankDeg);
  const kts = Math.round(snapshot.airspeedKts);
  const pitchDeg = Math.round(snapshot.pitchDeg);
  const offsetM = Number(snapshot.centerlineOffsetM.toFixed(1));
  const hdgErr = Math.round(snapshot.headingErrorDeg);
  const hullBonusFpm = (upgrades.hullLevel ?? 0) * 95;

  if (snapshot.inWater) {
    return {
      outcome: 'crash', grade: 'F', hullDamage: 100, rearmGranted: false, sinkFpm, bankDeg, kts, offsetM,
      headline: `CRASH AUDIT: Reservoir Impact (${kts} kts · ${sinkFpm} fpm)`,
      metricsLine: `WATER DITCHING · ${bankDeg}° bank · ${pitchDeg}° pitch`,
      fixLine: 'Fix: Maintain >= 180 ft AGL over reservoir; land on RWY 09 (HDG 090°).',
    };
  }

  if (snapshot.stallFactor > 0.55 || (kts < 46 && absSink > 420)) {
    return {
      outcome: 'crash', grade: 'F', hullDamage: 100, rearmGranted: false, sinkFpm, bankDeg, kts, offsetM,
      headline: `CRASH AUDIT: Stall ${kts} kts @ ${pitchDeg}° nose-up (${sinkFpm} fpm)`,
      metricsLine: `STALL IMPACT · ${bankDeg}° bank · AoA ${Math.round(snapshot.aoaDeg)}°`,
      fixLine: 'Fix: Lower nose below +8°, drop Flaps [F], and hold throttle > 65% above 58 kts.',
    };
  }

  const fatalSink = 760 + hullBonusFpm;
  if (absSink > fatalSink || bankDeg > 28 || (!snapshot.gearDown && absSink > 360)) {
    const cause = !snapshot.gearDown ? 'Gear Retracted Belly Impact'
      : bankDeg > 28 ? `Wing-Strike Roll (${bankDeg}° bank)`
      : `Hard Vertical Impact (${sinkFpm} fpm)`;
    return {
      outcome: 'crash', grade: 'F', hullDamage: 100, rearmGranted: false, sinkFpm, bankDeg, kts, offsetM,
      headline: `CRASH AUDIT: ${cause} @ ${kts} kts`,
      metricsLine: `${sinkFpm} fpm · ${bankDeg}° bank · ${snapshot.onRunway ? 'RWY 09' : 'OFF-STRIP'}`,
      fixLine: !snapshot.gearDown
        ? 'Fix: Press G to lower landing gear before descending past 250 ft.'
        : 'Fix: Flare nose +5° above 60 kts, level wings < 6° bank, keep sink < -450 fpm.',
    };
  }

  if (!snapshot.onRunway) {
    if (absSink > 460 + hullBonusFpm || kts > 92) {
      return {
        outcome: 'crash', grade: 'F', hullDamage: 100, rearmGranted: false, sinkFpm, bankDeg, kts, offsetM,
        headline: `CRASH AUDIT: Rough Terrain Impact (${kts} kts · ${sinkFpm} fpm)`,
        metricsLine: `OFF-RUNWAY · ${bankDeg}° bank · Centerline ${offsetM}m off`,
        fixLine: 'Fix: Align with RWY 09 (HDG 090°) and track PAPI 2-white / 2-red glideslope.',
      };
    }
    return {
      outcome: 'bush_landing', grade: 'C', hullDamage: 12, rearmGranted: false, sinkFpm, bankDeg, kts, offsetM,
      headline: `TOUCHDOWN: BUSH STRIP · ${sinkFpm} fpm · ${bankDeg}° bank · ${kts} kts`,
      metricsLine: 'OFF-RUNWAY FIELD LANDING · Hull -12% · Taxi to RWY 09 to Rearm',
      fixLine: 'Tip: Touch down on paved RWY 09 for instant +100% Flares, Fuel & Hull Repair.',
    };
  }

  if (!snapshot.gearDown) {
    return {
      outcome: 'rough', grade: 'C', hullDamage: 24, rearmGranted: true, sinkFpm, bankDeg, kts, offsetM,
      headline: `TOUCHDOWN: BELLY SCRAPE · ${sinkFpm} fpm · GEAR UP · Hull -24%`,
      metricsLine: `RWY 09 · ${kts} kts · ${bankDeg}° bank · Emergency Rearm +100%`,
      fixLine: 'Fix: Press G to lower bush gear on final approach.',
    };
  }

  if (absSink <= 220 && bankDeg <= 6 && Math.abs(offsetM) <= 6.0 && hdgErr <= 14) {
    return {
      outcome: 'perfect', grade: 'S', hullDamage: 0, rearmGranted: true, sinkFpm, bankDeg, kts, offsetM,
      headline: `TOUCHDOWN: SMOOTH · ${sinkFpm} fpm · ${bankDeg}° bank · +100% REARM`,
      metricsLine: `GRADE S · ${kts} kts · Centerline ${offsetM}m · Flares, Fuel & Hull Restored`,
      fixLine: 'Textbook flare on PAPI 2W/2R glideslope — cleared for takeoff.',
    };
  }

  if (absSink <= 420 && bankDeg <= 12) {
    return {
      outcome: 'firm', grade: 'A', hullDamage: 0, rearmGranted: true, sinkFpm, bankDeg, kts, offsetM,
      headline: `TOUCHDOWN: FIRM · ${sinkFpm} fpm · ${bankDeg}° bank · +100% REARM`,
      metricsLine: `GRADE A · ${kts} kts · Centerline ${offsetM}m · Flares & Fuel Restored`,
      fixLine: 'Solid runway touchdown — flare slightly earlier at 30 ft AGL for Grade S.',
    };
  }

  return {
    outcome: 'hard', grade: 'B', hullDamage: 14, rearmGranted: true, sinkFpm, bankDeg, kts, offsetM,
    headline: `TOUCHDOWN: HARD · ${sinkFpm} fpm · ${bankDeg}° bank · Hull -14% · +100% REARM`,
    metricsLine: `GRADE B · ${kts} kts · Centerline ${offsetM}m · Rearm Complete`,
    fixLine: 'Fix: Keep sink rate gentler than -350 fpm with Flaps [F] and smooth nose flare.',
  };
}

export function evaluateMidairFailure(reason, flight) {
  const kts = Math.round(flight.airspeedKts);
  const altFt = Math.round(flight.altFt);
  const bankDeg = Math.round(Math.abs((flight.roll * 180) / Math.PI));
  if (reason === 'hail') {
    return {
      outcome: 'crash', grade: 'F', hullDamage: 100, rearmGranted: false, sinkFpm: Math.round(flight.vsiFpm), bankDeg, kts, offsetM: 0,
      headline: `CRASH AUDIT: Hail Core Airframe Failure (${kts} kts @ ${altFt} ft)`,
      metricsLine: 'HULL 0% · Sustained ice impact inside active storm rainhead core',
      fixLine: 'Fix: Fire flares from cloud perimeter (120–260m) and bank clear of dark hail core.',
    };
  }
  return {
    outcome: 'crash', grade: 'F', hullDamage: 0, rearmGranted: false, sinkFpm: Math.round(flight.vsiFpm), bankDeg, kts, offsetM: 0,
    headline: 'CRASH AUDIT: Valley Burn Threshold Exceeded',
    metricsLine: 'WILDFIRE UNCONTAINED · Seed upwind clouds faster to build a Rain Wall',
    fixLine: 'Fix: Douse burning ridge clouds first, then rearm flares early on RWY 09.',
  };
}
