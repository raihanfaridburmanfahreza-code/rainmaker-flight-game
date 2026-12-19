// instruments-hud.js — Flown Canvas2D avionics (Compass Tape, ASI, Artificial Horizon, Altimeter/VSI, Resources) & world callouts.

import { headingDegFromYaw } from './flight-physics.js';
import { DAM_BASIN, RUNWAY } from './terrain-world.js';

const bearingDeg = (fx, fz, tx, tz) => ((Math.round((Math.atan2(tx - fx, -(tz - fz)) * 180) / Math.PI) % 360) + 360) % 360;
const drawTxt = (ctx, s, x, y, font, col, align = 'center') => {
  ctx.fillStyle = col; ctx.font = font; ctx.textAlign = align; ctx.fillText(s, x, y);
};

export function createInstrumentsHUD(callbacks) {
  const cCanvas = document.getElementById('compass-canvas'), cCtx = cCanvas.getContext('2d');
  const aCanvas = document.getElementById('avionics-canvas'), aCtx = aCanvas.getContext('2d');
  const $ = (id) => document.getElementById(id);

  const els = {
    flightHud: $('flight-hud'), worldTags: $('world-tags'), missionCode: $('mission-code'), missionTitle: $('mission-title'),
    biomePill: $('biome-pill'), missionGoals: $('mission-goals'), chainPayoff: $('chain-payoff'),
    navCloud: $('nav-cloud'), navRwy: $('nav-rwy'), btnCam: $('btn-cam'), btnAtlas: $('btn-atlas'),
    btnRefly: $('btn-refly'), btnMute: $('btn-mute'), eventBanner: $('event-banner'),
    eventTitle: $('event-title'), eventMetrics: $('event-metrics'), eventFix: $('event-fix'),
    eventActions: $('event-actions'), cockpitEnvelope: $('cockpit-envelope'),
    envAoa: $('env-aoa'), envG: $('env-g'), envStall: $('env-stall'), envPapi: $('env-papi'),
  };

  els.btnCam.addEventListener('click', () => callbacks.onToggleCamera());
  els.btnAtlas.addEventListener('click', () => callbacks.onOpenAtlas());
  els.btnRefly.addEventListener('click', () => callbacks.onRefly());
  els.btnMute.addEventListener('click', () => { els.btnMute.textContent = callbacks.onToggleMute() ? 'SFX OFF' : 'SFX ON'; });
  $('btn-crash-refly').addEventListener('click', () => callbacks.onRefly());
  $('btn-crash-atlas').addEventListener('click', () => callbacks.onOpenAtlas());

  function drawCompass(hdgDeg, cloudBrg, rwyBrg) {
    const w = cCanvas.width, h = cCanvas.height, ctx = cCtx, cx = w / 2, px = 3.2;
    ctx.fillStyle = '#0d131d'; ctx.fillRect(0, 0, w, h);
    for (let off = -55; off <= 55; off += 5) {
      const deg = ((Math.round(hdgDeg / 5) * 5 + off) % 360 + 360) % 360;
      const x = cx + (((deg - hdgDeg + 540) % 360) - 180) * px;
      if (x < 8 || x > w - 8) continue;
      const major = deg % 30 === 0;
      ctx.strokeStyle = major ? '#dbe8f6' : 'rgba(170,195,220,.45)'; ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(x, h - 2); ctx.lineTo(x, h - (major ? 14 : deg % 15 === 0 ? 10 : 6)); ctx.stroke();
      if (major) {
        const lbl = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg).padStart(3, '0');
        drawTxt(ctx, lbl, x, 24, 'bold 11px sans-serif', deg % 90 === 0 ? '#f5bf38' : '#b7cbe0');
      }
    }
    const rX = Math.max(14, Math.min(w - 14, cx + (((rwyBrg - hdgDeg + 540) % 360) - 180) * px));
    ctx.fillStyle = '#3be083'; ctx.beginPath(); ctx.moveTo(rX, h - 1); ctx.lineTo(rX - 6, h - 9); ctx.lineTo(rX + 6, h - 9); ctx.closePath(); ctx.fill();
    if (cloudBrg !== null) {
      const cX = Math.max(14, Math.min(w - 14, cx + (((cloudBrg - hdgDeg + 540) % 360) - 180) * px));
      ctx.fillStyle = '#48e5ff'; ctx.beginPath(); ctx.moveTo(cX, 4); ctx.lineTo(cX + 5, 9); ctx.lineTo(cX, 14); ctx.lineTo(cX - 5, 9); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#152030'; ctx.fillRect(cx - 34, 1, 68, 17);
    ctx.strokeStyle = '#f5bf38'; ctx.lineWidth = 1.5; ctx.strokeRect(cx - 34, 1, 68, 17);
    drawTxt(ctx, `HDG ${String(hdgDeg).padStart(3, '0')}°`, cx, 13.5, 'bold 12px monospace', '#fff5d6');
  }

  function drawAvionics(flight, res, cockpitMode) {
    const w = aCanvas.width, h = aCanvas.height, ctx = aCtx;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(14,19,27,.92)'; ctx.beginPath(); ctx.roundRect(2, 4, w - 4, h - 6, 10); ctx.fill();
    ctx.strokeStyle = '#536478'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#75879b';
    for (const [rx, ry] of [[12, 14], [w - 12, 14], [12, h - 12], [w - 12, h - 12]]) { ctx.beginPath(); ctx.arc(rx, ry, 2.4, 0, Math.PI * 2); ctx.fill(); }

    // Dial 1: Airspeed (KTS)
    const cx1 = 74, cy = 58, r = 44;
    ctx.fillStyle = '#090d14'; ctx.beginPath(); ctx.arc(cx1, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6c7f94'; ctx.lineWidth = 2.5; ctx.stroke();
    const sA = Math.PI * 0.78, sw = Math.PI * 1.44;
    for (const [f, t, col] of [[0, .32, '#ff4f42'], [.32, .56, '#e6f0ff'], [.56, .88, '#3be083'], [.88, 1, '#ff9c38']]) {
      ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx1, cy, r - 6, sA + f * sw, sA + t * sw); ctx.stroke();
    }
    const na = sA + Math.max(0, Math.min(1, flight.airspeedKts / 160)) * sw;
    ctx.strokeStyle = '#ffdf78'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx1, cy); ctx.lineTo(cx1 + Math.cos(na) * 34, cy + Math.sin(na) * 34); ctx.stroke();
    ctx.fillStyle = '#c4d2e0'; ctx.beginPath(); ctx.arc(cx1, cy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#141d29'; ctx.fillRect(cx1 - 24, cy + 12, 48, 17);
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.strokeRect(cx1 - 24, cy + 12, 48, 17);
    drawTxt(ctx, String(Math.round(flight.airspeedKts)), cx1, cy + 24.5, 'bold 12px monospace', flight.stallWarning ? '#ff4f42' : '#fff');
    drawTxt(ctx, 'KTS', cx1, cy - 16, 'bold 9px sans-serif', '#9bb2c9');

    // Dial 2: Artificial Horizon PFD
    const cx2 = 184, r2 = 46;
    ctx.save(); ctx.beginPath(); ctx.arc(cx2, cy, r2 - 2, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx2, cy); ctx.rotate(-flight.roll);
    const py = Math.max(-36, Math.min(36, flight.pitch * 62));
    ctx.fillStyle = '#2570b8'; ctx.fillRect(-56, -86 + py, 112, 86);
    ctx.fillStyle = '#7c4f26'; ctx.fillRect(-56, py, 112, 90);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-46, py); ctx.lineTo(46, py); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.72)'; ctx.lineWidth = 1.2;
    for (const d of [-10, 10, 20]) { const ly = py - (d * Math.PI / 180) * 62; ctx.beginPath(); ctx.moveTo(-14, ly); ctx.lineTo(14, ly); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = flight.stallWarning ? '#ff4f42' : res.hailWarning ? '#ff9c38' : '#7a8ea3'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx2, cy, r2 - 1, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffbe33'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx2 - 22, cy); ctx.lineTo(cx2 - 7, cy); ctx.lineTo(cx2, cy + 6); ctx.lineTo(cx2 + 7, cy); ctx.lineTo(cx2 + 22, cy); ctx.stroke();
    ctx.fillStyle = '#f5bf38'; ctx.beginPath(); ctx.moveTo(cx2, cy - r2 + 5); ctx.lineTo(cx2 - 4, cy - r2 + 12); ctx.lineTo(cx2 + 4, cy - r2 + 12); ctx.closePath(); ctx.fill();
    if (flight.stallWarning || res.hailWarning) {
      ctx.fillStyle = flight.stallWarning ? 'rgba(220,38,38,.92)' : 'rgba(217,119,6,.92)'; ctx.fillRect(cx2 - 26, cy + 16, 52, 14);
      drawTxt(ctx, flight.stallWarning ? 'STALL!' : 'HAIL!', cx2, cy + 26.5, 'bold 9.5px sans-serif', '#fff');
    }

    // Dial 3: Altimeter & VSI
    const cx3 = 294, altFt = Math.round(flight.altFt), vsi = Math.round(flight.vsiFpm);
    ctx.fillStyle = '#090d14'; ctx.beginPath(); ctx.arc(cx3, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6c7f94'; ctx.lineWidth = 2.5; ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(205,224,245,.65)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx3 + Math.cos(a) * 35, cy + Math.sin(a) * 35); ctx.lineTo(cx3 + Math.cos(a) * 41, cy + Math.sin(a) * 41); ctx.stroke();
    }
    const a100 = -Math.PI / 2 + ((altFt % 1000) / 1000) * Math.PI * 2;
    ctx.strokeStyle = '#48e5ff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(cx3, cy); ctx.lineTo(cx3 + Math.cos(a100) * 34, cy + Math.sin(a100) * 34); ctx.stroke();
    drawTxt(ctx, 'ALT FT', cx3, cy - 17, 'bold 8.5px sans-serif', '#9bb2c9');
    ctx.fillStyle = '#141d29'; ctx.fillRect(cx3 - 27, cy - 4, 54, 16);
    ctx.strokeStyle = 'rgba(72,229,255,.45)'; ctx.lineWidth = 1; ctx.strokeRect(cx3 - 27, cy - 4, 54, 16);
    drawTxt(ctx, `${altFt}`, cx3, cy + 8, 'bold 11.5px monospace', '#fff');
    ctx.fillStyle = '#0c121b'; ctx.fillRect(cx3 - 28, cy + 15, 56, 13);
    drawTxt(ctx, `${vsi >= 0 ? '+' : ''}${vsi} fpm`, cx3, cy + 24.5, 'bold 9px monospace', vsi < -420 ? '#ff6c5c' : '#8ef7c0');

    // Panel 4: Throttle, Flaps, Gear, Camera Mode
    const qx = 356;
    ctx.fillStyle = '#0c1118'; ctx.fillRect(qx, 14, 98, 88); ctx.strokeStyle = '#3a4a5e'; ctx.lineWidth = 1.5; ctx.strokeRect(qx, 14, 98, 88);
    ctx.fillStyle = '#202b38'; ctx.fillRect(qx + 10, 26, 16, 62);
    const fh = Math.round(62 * flight.throttle);
    ctx.fillStyle = flight.throttle > 0.88 ? '#ff9c38' : '#f5bf38'; ctx.fillRect(qx + 10, 88 - fh, 16, fh);
    drawTxt(ctx, `${Math.round(flight.throttle * 100)}%`, qx + 18, 22, 'bold 9.5px monospace', '#e5effa');
    drawTxt(ctx, 'THR', qx + 18, 99, 'bold 9.5px monospace', '#8fa4ba');

    const lights = [
      [20, flight.gearDown ? 'GEAR DN' : 'GEAR UP', flight.gearDown ? '#3be083' : '#7b8fa6'],
      [46, `FLAP ${Math.round(flight.flaps * 100)}%`, flight.flaps > 0 ? '#48e5ff' : '#7b8fa6'],
      [72, cockpitMode ? 'COCKPIT' : 'CHASE', cockpitMode ? '#f5bf38' : '#9cc7e8'],
    ];
    for (const [ly, txt, col] of lights) {
      ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(qx + 34, ly, 56, 20);
      ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.strokeRect(qx + 34, ly, 56, 20);
      drawTxt(ctx, txt, qx + 62, ly + 13.5, 'bold 9.5px sans-serif', col);
    }

    // Panel 5: Flares, Fuel & Hull
    const rx = 466;
    ctx.fillStyle = '#0c1118'; ctx.fillRect(rx, 14, 178, 88); ctx.strokeStyle = '#3a4a5e'; ctx.lineWidth = 1.5; ctx.strokeRect(rx, 14, 178, 88);
    drawTxt(ctx, 'FLARES', rx + 8, 28, 'bold 10px sans-serif', '#d4e4f5', 'left');
    drawTxt(ctx, `${res.flares}/${res.maxFlares}`, rx + 170, 28, 'bold 11px monospace', res.flares <= 2 ? '#ff5544' : '#f5bf38', 'right');
    const pips = Math.min(18, res.maxFlares), pw = Math.floor(160 / pips) - 2;
    for (let i = 0; i < pips; i++) {
      ctx.fillStyle = i < res.flares ? '#f5bf38' : 'rgba(255,255,255,.12)';
      ctx.fillRect(rx + 8 + i * (pw + 2), 33, Math.max(4, pw), 9);
    }
    const fuelPct = Math.round((res.fuel / res.maxFuel) * 100), hullPct = Math.round((res.hull / res.maxHull) * 100);
    for (const [by, lbl, vt, rat, col] of [
      [52, 'FUEL', `${fuelPct}%`, res.fuel / res.maxFuel, res.lowFuelWarn ? '#ff5247' : '#3be083'],
      [76, 'HULL', `${hullPct}%`, res.hull / res.maxHull, res.hailWarning || hullPct < 35 ? '#ff5247' : '#48e5ff'],
    ]) {
      drawTxt(ctx, lbl, rx + 8, by + 8, 'bold 10px sans-serif', '#c8d8e8', 'left');
      drawTxt(ctx, vt, rx + 170, by + 8, 'bold 10px monospace', '#fff', 'right');
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(rx + 8, by + 11, 162, 7);
      ctx.fillStyle = col; ctx.fillRect(rx + 8, by + 11, Math.round(162 * Math.max(0, Math.min(1, rat))), 7);
    }
  }

  function updateWorldTags(camera, width, height, weather, fireSim, priorityCloud, flight, cockpitMode, modalOpen) {
    if (modalOpen || (cockpitMode && (flight.onRunway || flight.aglM < 38))) { els.worldTags.innerHTML = ''; return; }
    const candidates = [];
    const proj = (x, y, z) => {
      const v = camera.position.clone().set(x, y, z).project(camera);
      if (v.z > 1 || v.z < -1) return null;
      const sx = (v.x * 0.5 + 0.5) * width, sy = (-v.y * 0.5 + 0.5) * height;
      return sx < 120 || sx > width - 120 || sy < 150 || sy > height - 165 ? null : { sx, sy };
    };
    for (const c of weather.clouds) {
      if (c.state === 'downpour') {
        const p = proj(c.x, c.y + 46, c.z);
        if (p) { candidates.push({ ...p, cls: 'tag-downpour', text: `SEEDING 100% -> DOWNPOUR! (${Math.ceil(c.rainRemaining)}s)` }); break; }
      }
    }
    if (priorityCloud && priorityCloud.state !== 'downpour') {
      const p = proj(priorityCloud.x, priorityCloud.y + 42, priorityCloud.z);
      if (p) {
        const txt = priorityCloud.isStormSampleTarget ? `STORM SAMPLE · ${priorityCloud.label}`
          : priorityCloud.seedCharge > 0 ? `${priorityCloud.label} · SEED ${Math.round(priorityCloud.seedCharge)}% [SPACE]`
          : `TARGET CLOUD · ${priorityCloud.label} [SPACE]`;
        candidates.push({ ...p, cls: '', text: txt });
      }
    }
    const rwyDist = Math.hypot(flight.x - RUNWAY.thresholdWestX, flight.z - RUNWAY.centerZ);
    if (rwyDist < 1200 && !flight.onRunway) {
      const pr = proj(RUNWAY.thresholdWestX + 45, RUNWAY.elevation + 24, RUNWAY.centerZ);
      if (pr) candidates.push({ ...pr, cls: 'tag-rwy', text: `RWY 09 · REARM (${Math.round(rwyDist)}m)` });
    }
    const pd = proj(DAM_BASIN.damX - 18, DAM_BASIN.fullWaterY + 54, DAM_BASIN.centerZ - 40);
    if (pd) candidates.push({ ...pd, cls: 'tag-dam', text: `SUNCREST DAM · ${Math.round(fireSim.damLevel * 100)}%` });

    const kept = [];
    for (const c of candidates) {
      if (kept.every((k) => Math.abs(k.sx - c.sx) > 195 || Math.abs(k.sy - c.sy) > 30)) kept.push(c);
    }
    els.worldTags.innerHTML = kept.map((t) => `<div class="world-tag ${t.cls}" style="left:${Math.round(t.sx)}px;top:${Math.round(t.sy)}px">${t.text}</div>`).join('');
  }

  function updateFlightHUD(d) {
    const { mission, biome, flight, resources, weather, fireSim, priorityCloud, progress, cockpitMode, activeBanner, camera, width, height, modalOpen } = d;
    els.flightHud.hidden = modalOpen;
    if (modalOpen) { els.worldTags.innerHTML = ''; return; }
    const hdgDeg = headingDegFromYaw(flight.yaw);
    const cloudBrg = priorityCloud ? bearingDeg(flight.x, flight.z, priorityCloud.x, priorityCloud.z) : null;
    const rwyBrg = bearingDeg(flight.x, flight.z, RUNWAY.thresholdWestX, RUNWAY.centerZ);

    drawCompass(hdgDeg, cloudBrg, rwyBrg);
    drawAvionics(flight, resources, cockpitMode);
    updateWorldTags(camera, width, height, weather, fireSim, priorityCloud, flight, cockpitMode, modalOpen);

    els.missionCode.textContent = mission.code;
    els.missionTitle.textContent = mission.title.toUpperCase();
    els.biomePill.textContent = biome.id === 'golden-valley' ? 'GOLDEN VALLEY' : biome.name.toUpperCase();

    const damPct = Math.round(fireSim.damLevel * 100), damGain = Math.max(0, Math.round((fireSim.damLevel - mission.initialDamLevel) * 100));
    const pills = [
      `<span class="goal-pill ${progress.firesCleared ? 'done' : ''}">FIRES: ${fireSim.activeFireCount} (&le;${mission.targetFireMax})</span>`,
      `<span class="goal-pill ${progress.damFilled ? 'done' : ''}">DAM: ${damPct}% / ${Math.round(mission.targetDamLevel * 100)}%</span>`,
    ];
    if (mission.targetSamples > 0) pills.push(`<span class="goal-pill ${progress.samplesDone ? 'done' : ''}">SAMPLES: ${weather.samplesCollected}/${mission.targetSamples}</span>`);
    if (mission.requireLanding) pills.push(`<span class="goal-pill ${progress.completed ? 'done' : ''}">LAND RWY 09</span>`);
    els.missionGoals.innerHTML = pills.join('');
    els.chainPayoff.textContent = `FIRES OUT ${fireSim.firesExtinguished} · DAM +${damGain}%`;

    els.navCloud.textContent = priorityCloud
      ? `${priorityCloud.label} · ${Math.round(Math.hypot(priorityCloud.x - flight.x, priorityCloud.z - flight.z))}m · BRG ${String(cloudBrg).padStart(3, '0')}°`
      : 'ALL CELLS SEEDED';
    els.navRwy.textContent = flight.onGround && flight.onRunway
      ? 'ON RWY 09 · REARM READY'
      : `${Math.round(Math.hypot(RUNWAY.thresholdWestX - flight.x, RUNWAY.centerZ - flight.z))}m · BRG ${String(rwyBrg).padStart(3, '0')}°`;
    els.btnCam.textContent = cockpitMode ? 'CHASE [C]' : 'COCKPIT [C]';

    els.cockpitEnvelope.hidden = !cockpitMode || modalOpen;
    if (cockpitMode && !modalOpen) {
      els.envAoa.textContent = `${flight.aoaDeg.toFixed(1)}°`;
      els.envG.textContent = `${flight.gLoad.toFixed(1)}G`;
      els.envStall.textContent = `${Math.round(50 - flight.flaps * 8)} KTS`;
      if (flight.onGround && flight.onRunway) els.envPapi.textContent = 'ON RWY 09 (2W/2R)';
      else {
        const ang = (Math.atan2(Math.max(0, flight.y - RUNWAY.elevation), Math.max(25, RUNWAY.thresholdWestX - flight.x)) * 180) / Math.PI;
        els.envPapi.textContent = ang > 5.5 ? 'HIGH (3W/1R)' : ang < 2.6 ? 'LOW (1W/3R)' : 'ON GLIDE (2W/2R)';
      }
    }

    if (activeBanner && !modalOpen) {
      els.eventBanner.hidden = false;
      els.eventBanner.className = activeBanner.cssClass ?? '';
      els.eventTitle.textContent = activeBanner.title;
      els.eventMetrics.textContent = activeBanner.metrics ?? '';
      els.eventFix.textContent = activeBanner.fix ?? '';
      els.eventActions.hidden = !activeBanner.showCrashButtons;
    } else els.eventBanner.hidden = true;
  }

  return { updateFlightHUD };
}
