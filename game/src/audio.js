// audio.js — Procedural Web Audio synth for radial engine RPM, slipstream, rain wall, flares, and stall horn.

export function createAudioEngine() {
  let ctx = null, muted = false, run = false, osc1 = null, osc2 = null, pG = null, rG = null, stallCd = 0;

  function unlock() {
    if (run) { if (ctx?.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      ctx = new AC();
      osc1 = ctx.createOscillator(); osc1.type = 'sawtooth'; osc1.frequency.value = 62;
      osc2 = ctx.createOscillator(); osc2.type = 'triangle'; osc2.frequency.value = 31;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 210;
      pG = ctx.createGain(); pG.gain.value = 0;
      osc1.connect(lp); osc2.connect(lp); lp.connect(pG); pG.connect(ctx.destination);
      osc1.start(); osc2.start();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = ((i * 16807) % 2147483647) / 1073741823.5 - 1;
      const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.7;
      rG = ctx.createGain(); rG.gain.value = 0;
      n.connect(bp); bp.connect(rG); rG.connect(ctx.destination); n.start(); run = true;
    } catch { run = false; }
  }

  function tone(f, dur, type = 'sine', vol = 0.09, end = null) {
    if (!run || !ctx || muted) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (end !== null) o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }

  function updateContinuous(flight, wEnv, cockpit, dt) {
    if (!run || !ctx || muted) { if (pG && ctx) pG.gain.setTargetAtTime(0, ctx.currentTime, 0.08); if (rG && ctx) rG.gain.setTargetAtTime(0, ctx.currentTime, 0.08); return; }
    const t = ctx.currentTime, r = Math.max(0.2, Math.min(1.2, flight.propRpm / 2600)), hz = 36 + r * 66;
    osc1.frequency.setTargetAtTime(hz, t, 0.06); osc2.frequency.setTargetAtTime(hz * 0.5, t, 0.06);
    pG.gain.setTargetAtTime((cockpit ? 0.065 : 0.048) * (flight.crashed ? 0 : 0.4 + r * 0.6), t, 0.08);
    rG.gain.setTargetAtTime(wEnv.insideRainWall ? 0.095 : Math.min(0.035, (flight.airspeedKts / 160) * 0.028), t, 0.12);
    stallCd = Math.max(0, stallCd - dt);
    if (flight.stallWarning && stallCd <= 0 && !flight.crashed) { tone(880, 0.09, 'square', 0.055); stallCd = 0.28; }
  }

  return {
    unlock, updateContinuous,
    playFlareLaunch() { tone(540, 0.22, 'sawtooth', 0.075, 160); tone(1240, 0.12, 'triangle', 0.05, 480); },
    playCloudSeed(dp) { if (dp) { tone(392, 0.24, 'triangle', 0.11, 587); setTimeout(() => tone(587, 0.34, 'triangle', 0.11, 880), 90); setTimeout(() => tone(110, 0.65, 'sawtooth', 0.08, 52), 140); } else tone(523, 0.18, 'triangle', 0.085, 659); },
    playTouchdown(cr) { if (cr) tone(150, 0.55, 'sawtooth', 0.14, 36); else { tone(310, 0.16, 'triangle', 0.09, 175); setTimeout(() => tone(660, 0.22, 'sine', 0.08, 880), 120); } },
    toggleMute() { muted = !muted; return muted; },
  };
}
