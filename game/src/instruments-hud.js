// instruments-hud.js — Shared hybrid avionics (Chase 2D + Live 3D Cockpit), compass, AGL/MSL, 3-LED health & world tags.

import { headingDegFromYaw, M_TO_FT } from './flight-physics.js';
import { DAM_BASIN, RUNWAY } from './terrain-world.js';

const brg = (fx, fz, tx, tz) => ((Math.round((Math.atan2(tx - fx, -(tz - fz)) * 180) / Math.PI) % 360) + 360) % 360;
const txt = (ctx, s, x, y, font, col, align = 'center') => { ctx.fillStyle = col; ctx.font = font; ctx.textAlign = align; ctx.fillText(s, x, y); };
const box = (ctx, x, y, w, h, fill, stroke, lw = 1) => {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(x, y, w, h); }
};
const circ = (ctx, x, y, r, fill, stroke, lw = 2) => {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
};
const seg = (ctx, x1, y1, x2, y2, col, lw = 2) => {
  ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
};

export function drawAvionicsDeck(ctx, w, h, flight, res, priorityCloud, isCockpit = false) {
  ctx.save(); ctx.clearRect(0, 0, w, h);
  if (isCockpit) {
    box(ctx, 0, 0, w, h, '#141921'); box(ctx, 0, 0, w, 14, '#202936'); box(ctx, 3, 3, w - 6, h - 6, null, '#53657a', 3);
    ctx.scale(w / 660, h / 124); ctx.translate(0, 5);
  } else {
    ctx.fillStyle = 'rgba(13,18,26,.92)'; ctx.beginPath(); ctx.roundRect(2, 4, w - 4, h - 6, 10); ctx.fill();
    ctx.strokeStyle = '#536478'; ctx.lineWidth = 2; ctx.stroke();
  }
  for (const [rx, ry] of [[12, 14], [648, 14], [12, 102], [648, 102]]) circ(ctx, rx, ry, 2.4, '#7b8fa6');

  const cy = 58, r = 44, sA = Math.PI * 0.78, sw = Math.PI * 1.44;

  // Dial 1: Airspeed
  const cx1 = 68;
  circ(ctx, cx1, cy, r, '#080c12', '#6c7f94', 2.5);
  for (const [f, t, col] of [[0, .32, '#ff4f42'], [.32, .56, '#e6f0ff'], [.56, .88, '#3be083'], [.88, 1, '#ff9c38']]) {
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx1, cy, r - 6, sA + f * sw, sA + t * sw); ctx.stroke();
  }
  const na = sA + Math.max(0, Math.min(1, flight.airspeedKts / 160)) * sw;
  seg(ctx, cx1, cy, cx1 + Math.cos(na) * 34, cy + Math.sin(na) * 34, '#ffdf78', 2.5);
  circ(ctx, cx1, cy, 4, '#c4d2e0');
  box(ctx, cx1 - 24, cy + 11, 48, 17, '#141d29', 'rgba(255,255,255,.26)');
  txt(ctx, String(Math.round(flight.airspeedKts)), cx1, cy + 23.5, 'bold 12px monospace', flight.stallWarning ? '#ff4f42' : '#fff');
  txt(ctx, 'KTS', cx1, cy - 16, 'bold 9px sans-serif', '#9bb2c9');

  // Dial 2: Artificial Horizon PFD
  const cx2 = 170, r2 = 46;
  ctx.save(); ctx.beginPath(); ctx.arc(cx2, cy, r2 - 2, 0, 6.2832); ctx.clip();
  ctx.translate(cx2, cy); ctx.rotate(-flight.roll);
  const py = Math.max(-36, Math.min(36, flight.pitch * 62));
  box(ctx, -56, -86 + py, 112, 86, '#2570b8'); box(ctx, -56, py, 112, 90, '#7c4f26');
  seg(ctx, -46, py, 46, py, '#fff', 2);
  for (const d of [-10, 10, 20]) { const ly = py - (d * Math.PI / 180) * 62; seg(ctx, -14, ly, 14, ly, 'rgba(255,255,255,.72)', 1.2); }
  ctx.restore();
  circ(ctx, cx2, cy, r2 - 1, null, flight.stallWarning ? '#ff4f42' : res.hailWarning ? '#ff9c38' : '#7a8ea3', 3);
  ctx.strokeStyle = '#ffbe33'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx2 - 22, cy); ctx.lineTo(cx2 - 7, cy); ctx.lineTo(cx2, cy + 6); ctx.lineTo(cx2 + 7, cy); ctx.lineTo(cx2 + 22, cy); ctx.stroke();
  ctx.fillStyle = '#f5bf38'; ctx.beginPath(); ctx.moveTo(cx2, cy - r2 + 5); ctx.lineTo(cx2 - 4, cy - r2 + 12); ctx.lineTo(cx2 + 4, cy - r2 + 12); ctx.closePath(); ctx.fill();
  if (flight.stallWarning || res.hailWarning) {
    box(ctx, cx2 - 26, cy + 16, 52, 14, flight.stallWarning ? 'rgba(220,38,38,.94)' : 'rgba(217,119,6,.94)');
    txt(ctx, flight.stallWarning ? 'STALL!' : 'HAIL!', cx2, cy + 26.5, 'bold 9.5px sans-serif', '#fff');
  }

  // Dial 3: Altimeter (Explicit AGL + MSL + VSI)
  const cx3 = 272, aglFt = Math.round(flight.aglM * M_TO_FT), mslFt = Math.round(flight.altFt), vsi = Math.round(flight.vsiFpm);
  circ(ctx, cx3, cy, r, '#080c12', '#6c7f94', 2.5);
  for (let i = 0; i < 10; i++) { const a = -1.5708 + (i / 10) * 6.2832; seg(ctx, cx3 + Math.cos(a) * 35, cy + Math.sin(a) * 35, cx3 + Math.cos(a) * 41, cy + Math.sin(a) * 41, 'rgba(205,224,245,.65)', 1.5); }
  const a100 = -1.5708 + ((aglFt % 1000) / 1000) * 6.2832;
  seg(ctx, cx3, cy, cx3 + Math.cos(a100) * 34, cy + Math.sin(a100) * 34, '#48e5ff', 2.4);
  txt(ctx, 'ALT AGL', cx3, cy - 20, 'bold 8.5px sans-serif', '#48e5ff');
  box(ctx, cx3 - 28, cy - 11, 56, 16, '#141d29', 'rgba(72,229,255,.48)');
  txt(ctx, `${aglFt} ft`, cx3, cy + 1, 'bold 10.5px monospace', '#fff');
  txt(ctx, `${mslFt} MSL`, cx3, cy + 14, 'bold 8px monospace', '#9ab4cc');
  box(ctx, cx3 - 28, cy + 17, 56, 12, '#0c121b');
  txt(ctx, `${vsi >= 0 ? '+' : ''}${vsi} fpm`, cx3, cy + 26, 'bold 8.5px monospace', vsi < -420 ? '#ff6c5c' : '#8ef7c0');

  // Dial 4 (HSI) / Panel 4 (Systems)
  const qx = 328;
  if (isCockpit) {
    const cx4 = 368, hdg = headingDegFromYaw(flight.yaw);
    circ(ctx, cx4, cy - 6, 38, '#080c12', '#6c7f94', 2.2);
    ctx.save(); ctx.translate(cx4, cy - 6); ctx.rotate((-hdg * Math.PI) / 180);
    for (let d = 0; d < 360; d += 30) { const rad = ((d - 90) * Math.PI) / 180; seg(ctx, Math.cos(rad) * 28, Math.sin(rad) * 28, Math.cos(rad) * 35, Math.sin(rad) * 35, d === 0 ? '#ff5247' : '#c6daee', d % 90 ? 1 : 2); }
    const rr = ((brg(flight.x, flight.z, RUNWAY.thresholdWestX, RUNWAY.centerZ) - 90) * Math.PI) / 180;
    circ(ctx, Math.cos(rr) * 31, Math.sin(rr) * 31, 4, '#3be083');
    if (priorityCloud) { const cr = ((brg(flight.x, flight.z, priorityCloud.x, priorityCloud.z) - 90) * Math.PI) / 180; circ(ctx, Math.cos(cr) * 31, Math.sin(cr) * 31, 3.5, '#48e5ff'); }
    ctx.restore();
    box(ctx, cx4 - 22, cy - 15, 44, 17, '#141d29', '#f5bf38', 1.2);
    txt(ctx, `${String(hdg).padStart(3, '0')}°`, cx4, cy - 2.5, 'bold 11px monospace', '#fff5d4');
    [['W', res.airframe.wingOk], ['H', res.airframe.hullOk], ['G', res.airframe.gearOk]].forEach(([l, ok], i) => {
      const lx = cx4 - 24 + i * 24; circ(ctx, lx, 100, 4.5, ok ? '#3be083' : '#ff4f42'); txt(ctx, l, lx + 8, 103, 'bold 8px monospace', ok ? '#a8f8cb' : '#ff9890');
    });
  } else {
    box(ctx, qx, 14, 128, 88, '#0c1118', '#3a4a5e', 1.5);
    const fh = Math.round(62 * flight.throttle);
    box(ctx, qx + 10, 26, 16, 62, '#202b38'); box(ctx, qx + 10, 88 - fh, 16, fh, flight.throttle > 0.88 ? '#ff9c38' : '#f5bf38');
    txt(ctx, `${Math.round(flight.throttle * 100)}%`, qx + 18, 22, 'bold 9px monospace', '#e5effa');
    txt(ctx, 'THR', qx + 18, 99, 'bold 9px monospace', '#8fa4ba');
    for (const [ly, t, col] of [[20, flight.gearDown ? 'GEAR DN' : 'GEAR UP', flight.gearDown ? '#3be083' : '#7b8fa6'], [44, `FLAP ${Math.round(flight.flaps * 100)}%`, flight.flaps > 0 ? '#48e5ff' : '#7b8fa6']]) {
      box(ctx, qx + 35, ly, 84, 19, 'rgba(255,255,255,.06)', col, 1.2); txt(ctx, t, qx + 77, ly + 13, 'bold 9px sans-serif', col);
    }
    [['WNG', res.airframe.wingOk], ['HUL', res.airframe.hullOk], ['GR', res.airframe.gearOk]].forEach(([l, ok], i) => {
      const lx = qx + 48 + i * 29; circ(ctx, lx, 78, 5, ok ? '#3be083' : '#ff4f42'); txt(ctx, l, lx, 93, 'bold 8px monospace', ok ? '#a8f8cb' : '#ff9890');
    });
  }

  // Right Systems Panel
  const rx = isCockpit ? 420 : 466, rw = isCockpit ? 226 : 180;
  box(ctx, rx, 14, rw, 88, '#0c1118', '#3a4a5e', 1.5);
  const bx = isCockpit ? rx + 42 : rx + 8, bw = rw - (isCockpit ? 50 : 16);
  if (isCockpit) {
    const fh = Math.round(60 * flight.throttle);
    box(ctx, rx + 10, 26, 16, 60, '#202b38'); box(ctx, rx + 10, 86 - fh, 16, fh, '#f5bf38');
    txt(ctx, `${Math.round(flight.throttle * 100)}%`, rx + 18, 23, 'bold 8.5px monospace', '#ffe082');
    txt(ctx, 'THR', rx + 18, 97, 'bold 8.5px monospace', '#8fa4ba');
  }
  txt(ctx, isCockpit ? `FLARES · ${flight.gearDown ? 'GR DN' : 'GR UP'} · FLP ${Math.round(flight.flaps * 100)}%` : 'FLARES', bx, 27, 'bold 9px sans-serif', '#d4e4f5', 'left');
  txt(ctx, `${res.flares}/${res.maxFlares}`, bx + bw, 27, 'bold 10.5px monospace', res.flares <= 2 ? '#ff5544' : '#f5bf38', 'right');
  const pips = Math.min(18, res.maxFlares), pw = Math.floor(bw / pips) - 2;
  for (let i = 0; i < pips; i++) box(ctx, bx + i * (pw + 2), 32, Math.max(4, pw), 8, i < res.flares ? '#f5bf38' : 'rgba(255,255,255,.12)');
  const fuelPct = Math.round((res.fuel / res.maxFuel) * 100), hullPct = Math.round((res.hull / res.maxHull) * 100);
  for (const [by, lbl, vt, rat, col] of [
    [49, 'FUEL', `${fuelPct}% · ${res.fuelRangeKm}km`, res.fuel / res.maxFuel, res.lowFuelWarn ? '#ff5247' : '#3be083'],
    [73, 'HULL', `${hullPct}%`, res.hull / res.maxHull, res.hailWarning || hullPct < 35 ? '#ff5247' : '#48e5ff'],
  ]) {
    txt(ctx, lbl, bx, by + 8, 'bold 9.5px sans-serif', '#c8d8e8', 'left');
    txt(ctx, vt, bx + bw, by + 8, 'bold 10px monospace', '#fff', 'right');
    box(ctx, bx, by + 11, bw, 7, 'rgba(255,255,255,.12)');
    box(ctx, bx, by + 11, Math.round(bw * Math.max(0, Math.min(1, rat))), 7, col);
  }
  ctx.restore();
}

export function createInstrumentsHUD(callbacks) {
  const $ = (id) => document.getElementById(id);
  const cCanvas = $('compass-canvas'), cCtx = cCanvas.getContext('2d');
  const aCanvas = $('avionics-canvas'), aCtx = aCanvas.getContext('2d');
  const els = {
    flightHud: $('flight-hud'), worldTags: $('world-tags'), avionicsWrap: $('avionics-wrap'),
    missionPanel: $('mission-panel'), controlsDock: $('controls-dock'),
    missionCode: $('mission-code'), missionTitle: $('mission-title'), biomePill: $('biome-pill'),
    missionGoals: $('mission-goals'), chainPayoff: $('chain-payoff'), navCloud: $('nav-cloud'),
    navRwy: $('nav-rwy'), divertPill: $('divert-pill'), btnCam: $('btn-cam'), btnAtlas: $('btn-atlas'),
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
    box(ctx, 0, 0, w, h, '#0d131d');
    for (let off = -55; off <= 55; off += 5) {
      const deg = ((Math.round(hdgDeg / 5) * 5 + off) % 360 + 360) % 360;
      const x = cx + (((deg - hdgDeg + 540) % 360) - 180) * px;
      if (x < 8 || x > w - 8) continue;
      const maj = deg % 30 === 0;
      seg(ctx, x, h - 2, x, h - (maj ? 14 : deg % 15 === 0 ? 10 : 6), maj ? '#dbe8f6' : 'rgba(170,195,220,.45)', maj ? 2 : 1);
      if (maj) txt(ctx, deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg).padStart(3, '0'), x, 24, 'bold 11px sans-serif', deg % 90 ? '#b7cbe0' : '#f5bf38');
    }
    const rX = Math.max(14, Math.min(w - 14, cx + (((rwyBrg - hdgDeg + 540) % 360) - 180) * px));
    ctx.fillStyle = '#3be083'; ctx.beginPath(); ctx.moveTo(rX, h - 1); ctx.lineTo(rX - 6, h - 9); ctx.lineTo(rX + 6, h - 9); ctx.closePath(); ctx.fill();
    if (cloudBrg !== null) {
      const cX = Math.max(14, Math.min(w - 14, cx + (((cloudBrg - hdgDeg + 540) % 360) - 180) * px));
      ctx.fillStyle = '#48e5ff'; ctx.beginPath(); ctx.moveTo(cX, 4); ctx.lineTo(cX + 5, 9); ctx.lineTo(cX, 14); ctx.lineTo(cX - 5, 9); ctx.closePath(); ctx.fill();
    }
    box(ctx, cx - 34, 1, 68, 17, '#152030', '#f5bf38', 1.5);
    txt(ctx, `HDG ${String(hdgDeg).padStart(3, '0')}°`, cx, 13.5, 'bold 12px monospace', '#fff5d6');
  }

  function updateWorldTags(camera, width, height, weather, fireSim, priorityCloud, flight, cockpitMode, modalOpen) {
    if (modalOpen || flight.crashed || (cockpitMode && (flight.onRunway || flight.aglM < 38))) { els.worldTags.innerHTML = ''; return; }
    const cands = [];
    const proj = (x, y, z) => {
      const v = camera.position.clone().set(x, y, z).project(camera);
      if (v.z > 1 || v.z < -1) return null;
      const sx = (v.x * 0.5 + 0.5) * width, sy = (-v.y * 0.5 + 0.5) * height;
      return sx < 130 || sx > width - 130 || sy < 135 || sy > height - 165 ? null : { sx, sy };
    };
    const rainC = weather.clouds.find((c) => c.state === 'downpour');
    if (rainC) { const p = proj(rainC.x, rainC.y + 44, rainC.z); if (p) cands.push({ ...p, cls: 'tag-downpour', text: `DOWNPOUR! ${rainC.label} (${Math.ceil(rainC.rainRemaining)}s)` }); }
    if (priorityCloud && priorityCloud.state !== 'downpour') {
      const p = proj(priorityCloud.x, priorityCloud.y + 42, priorityCloud.z);
      if (p) cands.push({ ...p, cls: '', text: priorityCloud.isStormSampleTarget ? `STORM SAMPLE · ${priorityCloud.label}` : priorityCloud.seedCharge > 0 ? `${priorityCloud.label} · SEED ${Math.round(priorityCloud.seedCharge)}% [SPACE]` : `TARGET · ${priorityCloud.label} [SPACE]` });
    }
    const rwyD = Math.hypot(flight.x - RUNWAY.thresholdWestX, flight.z - RUNWAY.centerZ);
    if (rwyD < 1200 && !flight.onRunway) { const pr = proj(RUNWAY.thresholdWestX + 45, RUNWAY.elevation + 24, RUNWAY.centerZ); if (pr) cands.push({ ...pr, cls: 'tag-rwy', text: `✓ RWY 09 · REARM (${(rwyD / 1000).toFixed(2)} km)` }); }
    const pd = proj(DAM_BASIN.damX - 18, DAM_BASIN.fullWaterY + 56, DAM_BASIN.centerZ - 40);
    if (pd) cands.push({ ...pd, cls: 'tag-dam', text: `SUNCREST DAM · ${Math.round(fireSim.damLevel * 100)}%` });

    const kept = [];
    for (const c of cands) if (kept.every((k) => Math.abs(k.sx - c.sx) > 205 || Math.abs(k.sy - c.sy) > 32)) kept.push(c);
    els.worldTags.innerHTML = kept.map((t) => `<div class="world-tag ${t.cls}" style="left:${Math.round(t.sx)}px;top:${Math.round(t.sy)}px">${t.text}</div>`).join('');
  }

  function updateFlightHUD(d) {
    const { mission, biome, flight, resources, weather, fireSim, priorityCloud, progress, cockpitMode, activeBanner, divertAlert, camera, width, height, modalOpen } = d;
    els.flightHud.hidden = modalOpen;
    if (modalOpen) { els.worldTags.innerHTML = ''; return; }
    const hdgDeg = headingDegFromYaw(flight.yaw), cloudBrg = priorityCloud ? brg(flight.x, flight.z, priorityCloud.x, priorityCloud.z) : null;
    const rwyBrg = brg(flight.x, flight.z, RUNWAY.thresholdWestX, RUNWAY.centerZ);
    const rwyM = Math.round(Math.hypot(RUNWAY.thresholdWestX - flight.x, RUNWAY.centerZ - flight.z)), rwyKm = (rwyM / 1000).toFixed(2);

    drawCompass(hdgDeg, cloudBrg, rwyBrg);
    els.missionPanel.hidden = els.controlsDock.hidden = flight.crashed;
    els.avionicsWrap.hidden = cockpitMode || flight.crashed;
    if (!cockpitMode && !flight.crashed) drawAvionicsDeck(aCtx, aCanvas.width, aCanvas.height, flight, resources, priorityCloud, false);
    updateWorldTags(camera, width, height, weather, fireSim, priorityCloud, flight, cockpitMode, modalOpen);

    els.missionCode.textContent = mission.code; els.missionTitle.textContent = mission.title.toUpperCase();
    els.biomePill.textContent = biome.shortName ?? biome.name.toUpperCase();
    const damPct = Math.round(fireSim.damLevel * 100), damGain = Math.max(0, Math.round((fireSim.damLevel - mission.initialDamLevel) * 100));
    const pills = [
      `<span class="goal-pill ${progress.firesCleared ? 'done' : ''}">FIRES: ${fireSim.activeFireCount} (&le;${mission.targetFireMax})</span>`,
      `<span class="goal-pill ${progress.damFilled ? 'done' : ''}">DAM: ${damPct}% / ${Math.round(mission.targetDamLevel * 100)}%</span>`,
    ];
    if (mission.targetSamples > 0) pills.push(`<span class="goal-pill ${progress.samplesDone ? 'done' : ''}">SAMPLES: ${weather.samplesCollected}/${mission.targetSamples}</span>`);
    if (mission.requireLanding) pills.push(`<span class="goal-pill ${progress.completed ? 'done' : ''}">LAND RWY 09</span>`);
    els.missionGoals.innerHTML = pills.join('');
    els.chainPayoff.textContent = `OUT ${fireSim.firesExtinguished} · DAM +${damGain}%`;
    els.navCloud.textContent = priorityCloud ? `${priorityCloud.label} · ${Math.round(Math.hypot(priorityCloud.x - flight.x, priorityCloud.z - flight.z))}m · BRG ${String(cloudBrg).padStart(3, '0')}°` : 'ALL CELLS SEEDED';
    els.navRwy.textContent = flight.onGround && flight.onRunway ? 'ON RWY 09 · REARM READY' : `${rwyM}m · BRG ${String(rwyBrg).padStart(3, '0')}°`;

    const fuelPct = Math.round((resources.fuel / resources.maxFuel) * 100);
    if (divertAlert) { els.divertPill.className = 'divert-pill urgent'; els.divertPill.textContent = `DIVERT: ${divertAlert} · RWY 09 ${rwyKm}km`; }
    else if (resources.lowFuelWarn || resources.flares <= 3) {
      els.divertPill.className = 'divert-pill urgent';
      els.divertPill.textContent = resources.lowFuelWarn ? `BINGO FUEL ${fuelPct}% · RWY 09 ${rwyKm}km` : `LOW FLARES (${resources.flares}) · RWY 09 ${rwyKm}km`;
    } else { els.divertPill.className = 'divert-pill ok'; els.divertPill.textContent = `✓ RWY 09 (${rwyKm} km) · FUEL RNG ${resources.fuelRangeKm} km`; }

    els.btnCam.textContent = cockpitMode ? 'CHASE [C]' : 'COCKPIT [C]';
    els.cockpitEnvelope.hidden = !cockpitMode || modalOpen || flight.crashed;
    if (cockpitMode && !modalOpen && !flight.crashed) {
      els.envAoa.textContent = `${flight.aoaDeg.toFixed(1)}°`; els.envG.textContent = `${flight.gLoad.toFixed(1)}G`;
      els.envStall.textContent = flight.stallWarning ? 'STALL WARN' : `${Math.round(50 - flight.flaps * 8)} KTS`;
      els.envStall.style.color = flight.stallWarning ? '#ff5247' : '#fff';
      const ang = (Math.atan2(Math.max(0, flight.y - RUNWAY.elevation), Math.max(25, RUNWAY.thresholdWestX - flight.x)) * 180) / Math.PI;
      els.envPapi.textContent = flight.onRunway ? 'RWY 09 (2W/2R)' : ang > 5.4 ? 'HIGH 3W/1R' : ang < 3.4 ? 'LOW 1W/3R' : 'GLIDE 2W/2R';
      els.envPapi.style.color = flight.onRunway || (ang >= 3.4 && ang <= 5.4) ? '#3be083' : '#ff9c38';
    }
    if (activeBanner) {
      els.eventBanner.hidden = false; els.eventBanner.className = activeBanner.cssClass || '';
      els.eventTitle.textContent = activeBanner.title; els.eventMetrics.textContent = activeBanner.metrics;
      els.eventFix.textContent = activeBanner.fix; els.eventActions.hidden = !activeBanner.showCrashButtons;
    } else els.eventBanner.hidden = true;
  }
  return { updateFlightHUD };
}
