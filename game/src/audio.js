// audio.js — Procedural Web Audio synthesizer for radial engine RPM, slipstream, rain wall, flares, and stall horn.

export function createAudioEngine() {
  let ctx = null, muted = false, running = false;
  let propOsc = null, propSubOsc = null, propGain = null, rainGain = null, stallCooldown = 0;

  function unlock() {
    if (running) {
      if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      propOsc = ctx.createOscillator(); propOsc.type = 'sawtooth'; propOsc.frequency.value = 62;
      propSubOsc = ctx.createOscillator(); propSubOsc.type = 'triangle'; propSubOsc.frequency.value = 31;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 210;
      propGain = ctx.createGain(); propGain.gain.value = 0;
      propOsc.connect(lp); propSubOsc.connect(lp); lp.connect(propGain); propGain.connect(ctx.destination);
      propOsc.start(); propSubOsc.start();

      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = ((i * 16807) % 2147483647) / 1073741823.5 - 1;
      const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.7;
      rainGain = ctx.createGain(); rainGain.gain.value = 0;
      noise.connect(bp); bp.connect(rainGain); rainGain.connect(ctx.destination); noise.start();
      running = true;
    } catch { running = false; }
  }

  function playTone(freq, dur, type = 'sine', vol = 0.09, endFreq = null) {
    if (!running || !ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g); g.connect(ctx.destination); osc.start(now); osc.stop(now + dur + 0.02);
  }

  function updateContinuous(flight, weatherEnv, cockpitMode, dt) {
    if (!running || !ctx || muted) {
      if (propGain && ctx) propGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      if (rainGain && ctx) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      return;
    }
    const now = ctx.currentTime;
    const rpmNorm = Math.max(0.2, Math.min(1.2, flight.propRpm / 2600));
    const hz = 36 + rpmNorm * 66;
    propOsc.frequency.setTargetAtTime(hz, now, 0.06);
    propSubOsc.frequency.setTargetAtTime(hz * 0.5, now, 0.06);
    propGain.gain.setTargetAtTime((cockpitMode ? 0.065 : 0.048) * (flight.crashed ? 0 : 0.4 + rpmNorm * 0.6), now, 0.08);
    rainGain.gain.setTargetAtTime(weatherEnv.insideRainWall ? 0.095 : Math.min(0.035, (flight.airspeedKts / 160) * 0.028), now, 0.12);
    stallCooldown = Math.max(0, stallCooldown - dt);
    if (flight.stallWarning && stallCooldown <= 0 && !flight.crashed) { playTone(880, 0.09, 'square', 0.055); stallCooldown = 0.28; }
  }

  return {
    unlock, updateContinuous,
    playFlareLaunch() { playTone(540, 0.22, 'sawtooth', 0.075, 160); playTone(1240, 0.12, 'triangle', 0.05, 480); },
    playCloudSeed(downpour) {
      if (downpour) {
        playTone(392, 0.24, 'triangle', 0.11, 587);
        setTimeout(() => playTone(587, 0.34, 'triangle', 0.11, 880), 90);
        setTimeout(() => playTone(110, 0.65, 'sawtooth', 0.08, 52), 140);
      } else playTone(523, 0.18, 'triangle', 0.085, 659);
    },
    playTouchdown(crash) {
      if (crash) playTone(150, 0.55, 'sawtooth', 0.14, 36);
      else { playTone(310, 0.16, 'triangle', 0.09, 175); setTimeout(() => playTone(660, 0.22, 'sine', 0.08, 880), 120); }
    },
    toggleMute() { muted = !muted; return muted; },
  };
}
