// sky-clouds.js — Sky dome, sunlit volumetric CanvasTexture clouds, Rain Walls, wildfire sprites, flares & crash FX.

import * as THREE from '../vendor/three.min.js';

const mkTex = (w, h, fn, rx = 1, ry = 1) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (rx > 1 || ry > 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
};

const crossQuad = (w, h, bot = true) => {
  const g = new THREE.BufferGeometry(), y0 = bot ? 0 : -h * 0.5, y1 = bot ? h : h * 0.5, hw = w * 0.5;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-hw, y0, 0, hw, y0, 0, hw, y1, 0, -hw, y0, 0, hw, y1, 0, -hw, y1, 0, 0, y0, -hw, 0, y0, hw, 0, y1, hw, 0, y0, -hw, 0, y1, hw, 0, y1, -hw]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2));
  g.computeVertexNormals(); return g;
};

export function createSkyAndWeatherVisuals(scene, biome, weather, sampleGround) {
  const root = new THREE.Group(); scene.add(root);

  const skyTex = mkTex(32, 256, (ctx) => {
    const top = new THREE.Color(biome.skyTop), mid = new THREE.Color(biome.skyMid ?? biome.skyTop), hor = new THREE.Color(biome.skyHorizon);
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, `#${top.getHexString()}`); g.addColorStop(.32, `#${mid.getHexString()}`);
    g.addColorStop(.50, `#${mid.clone().lerp(hor, 0.58).getHexString()}`); g.addColorStop(.57, `#${hor.getHexString()}`); g.addColorStop(1, `#${hor.clone().multiplyScalar(0.78).getHexString()}`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 256);
  });
  root.add(new THREE.Mesh(new THREE.SphereGeometry(2500, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })));
  const sun = new THREE.Mesh(new THREE.CircleGeometry(150, 24), new THREE.MeshBasicMaterial({ color: biome.sunColor, fog: false }));
  sun.position.set(1150, biome.id === 'dusk-caldera' ? 300 : 940, -1080); sun.lookAt(0, 0, 0); root.add(sun);

  const mkCloud = (storm) => mkTex(256, 256, (ctx) => {
    for (const [lx, ly, lr, a] of [[128, 126, 92, .92], [86, 136, 68, .85], [170, 134, 68, .85], [110, 96, 64, .92], [154, 102, 58, .88], [128, 152, 76, .72]]) {
      const g = ctx.createRadialGradient(lx - lr * .14, ly - lr * .28, lr * .1, lx, ly, lr);
      if (storm) { g.addColorStop(0, `rgba(238,246,254,${a})`); g.addColorStop(.40, `rgba(148,174,202,${a * .90})`); g.addColorStop(.75, `rgba(94,118,150,${a * .68})`); g.addColorStop(1, 'rgba(84,108,140,0)'); }
      else { g.addColorStop(0, `rgba(255,252,242,${a})`); g.addColorStop(.42, `rgba(248,244,235,${a * .9})`); g.addColorStop(.74, `rgba(196,210,228,${a * .56})`); g.addColorStop(1, 'rgba(176,196,220,0)'); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, lr, 0, 6.283); ctx.fill();
    }
  });
  const cumTex = mkCloud(false), stmTex = mkCloud(true);
  const rainTex = mkTex(256, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(130,196,240,.04)'); g.addColorStop(.18, 'rgba(148,214,252,.34)'); g.addColorStop(.82, 'rgba(172,226,255,.32)'); g.addColorStop(1, 'rgba(205,240,255,.04)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 140; i++) { ctx.fillStyle = i % 3 ? 'rgba(165,220,255,.44)' : 'rgba(238,250,255,.68)'; ctx.fillRect((i * 23) % 256, (i * 41) % 210, 2, 24 + (i % 5) * 14); }
  }, 3, 2);

  const rOutG = new THREE.CylinderGeometry(0.66, 0.96, 1, 18, 1, true), rInG = new THREE.CylinderGeometry(0.36, 0.62, 1, 14, 1, true);
  const boltGeo = new THREE.BufferGeometry().setFromPoints([[0, -4, 0], [11, -34, 4], [-9, -68, -5], [13, -104, 6], [-4, -138, 0]].map((p) => new THREE.Vector3(...p)));
  const spMat = (map, color, opacity = 0.92) => new THREE.SpriteMaterial({ map, color, transparent: true, opacity, depthWrite: false });
  const cloudVisuals = weather.clouds.map((cloud) => {
    const cg = new THREE.Group();
    const crownM = spMat(cumTex, 0xfffcf4, 0.94), baseM = spMat(cumTex, 0xdce8f6, 0.90), scM = spMat(stmTex, 0xd2e4f8, 0.94), sbM = spMat(stmTex, 0x6e85a4, 0.92);
    const sprites = cloud.puffs.map((p) => {
      const isCrown = p.oy > 3, sp = new THREE.Sprite(isCrown ? crownM : baseM), sx = p.scale * 2.15, sy = p.scale * (isCrown ? 1.48 : 1.18);
      sp.position.set(p.ox, p.oy, p.oz); sp.scale.set(sx, sy, 1); cg.add(sp); return { sp, isCrown, sx, sy, oy: p.oy };
    });
    const rainMat = new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const rainOuter = new THREE.Mesh(rOutG, rainMat), rainInner = new THREE.Mesh(rInG, rainMat);
    const footMat = new THREE.MeshBasicMaterial({ color: 0x72e6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const footRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 1, 36), footMat); footRing.rotation.x = -1.5708;
    const boltMat = new THREE.LineBasicMaterial({ color: 0xeafaff, transparent: true, opacity: 0 });
    const boltLine = new THREE.Line(boltGeo, boltMat);
    cg.add(rainOuter, rainInner, footRing, boltLine); root.add(cg);
    return { cloud, cg, sprites, crownM, baseM, scM, sbM, rainOuter, rainInner, rainMat, footRing, footMat, boltLine, boltMat };
  });

  const targetRingGroup = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x3ef0ff, transparent: true, opacity: 0.94, side: THREE.DoubleSide });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(26, 1.35, 10, 36), ringMat);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(20, 0.55, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd152, transparent: true, opacity: 0.88 }));
  targetRingGroup.add(outerRing, innerRing);
  const bMat = new THREE.MeshBasicMaterial({ color: 0xffd152 });
  for (let i = 0; i < 4; i++) { const a = i * 1.5708, tk = new THREE.Mesh(new THREE.BoxGeometry(7, 1.5, 1.5), bMat); tk.position.set(Math.cos(a) * 31, Math.sin(a) * 31, 0); tk.rotation.z = a; targetRingGroup.add(tk); }
  root.add(targetRingGroup);

  const flameTex = mkTex(128, 192, (ctx) => {
    const g = ctx.createRadialGradient(64, 140, 8, 64, 118, 62);
    g.addColorStop(0, '#fffcc8'); g.addColorStop(.32, 'rgba(255,168,36,.92)'); g.addColorStop(.68, 'rgba(232,64,12,.62)'); g.addColorStop(1, 'rgba(180,22,4,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 32, 128, 160);
    for (const [fx, fy, fr] of [[50, 74, 28], [76, 62, 26], [64, 42, 22]]) {
      const gt = ctx.createRadialGradient(fx, fy + 8, 3, fx, fy, fr); gt.addColorStop(0, 'rgba(255,230,120,.9)'); gt.addColorStop(.55, 'rgba(255,98,18,.55)'); gt.addColorStop(1, 'rgba(220,30,4,0)');
      ctx.fillStyle = gt; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, 6.283); ctx.fill();
    }
  });
  const mkPuff = (steam) => mkTex(128, 128, (ctx) => {
    for (const [x, y, r] of [[64, 64, 52], [44, 68, 36], [84, 60, 36], [62, 44, 34]]) {
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      if (steam) { g.addColorStop(0, 'rgba(246,252,255,.72)'); g.addColorStop(.6, 'rgba(215,238,250,.34)'); g.addColorStop(1, 'rgba(200,232,248,0)'); }
      else { g.addColorStop(0, 'rgba(54,48,44,.58)'); g.addColorStop(.55, 'rgba(72,64,58,.32)'); g.addColorStop(1, 'rgba(60,54,50,0)'); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
  });
  const smokeTex = mkPuff(false), steamTex = mkPuff(true);
  const sparkTex = mkTex(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 56);
    g.addColorStop(0, '#fff'); g.addColorStop(.26, 'rgba(255,240,175,.95)'); g.addColorStop(.55, 'rgba(255,172,52,.48)'); g.addColorStop(1, 'rgba(255,130,24,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  });

  const maxF = 220, maxT = 200;
  const qM = (map, color, add, op = 1) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: op, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide });
  const flameMesh = new THREE.InstancedMesh(crossQuad(26, 38, true), qM(flameTex, 0xffffff, false, 0.94), maxF);
  const smokeMesh = new THREE.InstancedMesh(crossQuad(34, 34, false), qM(smokeTex, 0xffffff, false, 0.68), maxF);
  const emberMesh = new THREE.InstancedMesh(crossQuad(5.5, 5.5, false), qM(sparkTex, 0xffb648, true), 120);
  const steamMesh = new THREE.InstancedMesh(crossQuad(32, 32, false), qM(steamTex, 0xffffff, false, 0.78), 44);
  const dropMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 14.5, 0.46), new THREE.MeshBasicMaterial({ color: 0xdcf4ff, transparent: true, opacity: 0.70, depthWrite: false }), 340);
  const flareSmokeMesh = new THREE.InstancedMesh(crossQuad(2.8, 2.8, false), qM(steamTex, 0xfff8e6, false, 0.44), maxT);
  const flareSparkMesh = new THREE.InstancedMesh(crossQuad(4.4, 4.4, false), qM(sparkTex, 0xffd25a, true), maxT);
  const flareHeadMesh = new THREE.InstancedMesh(crossQuad(8.2, 8.2, false), qM(sparkTex, 0xffffff, true), 16);
  root.add(flameMesh, smokeMesh, emberMesh, steamMesh, dropMesh, flareSmokeMesh, flareSparkMesh, flareHeadMesh);

  const skidTex = mkTex(128, 256, (ctx) => {
    const g = ctx.createRadialGradient(64, 132, 8, 64, 128, 108);
    g.addColorStop(0, 'rgba(26,20,16,.86)'); g.addColorStop(.52, 'rgba(42,32,24,.54)'); g.addColorStop(1, 'rgba(30,24,18,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 256);
    for (const tx of [42, 86]) {
      const tg = ctx.createLinearGradient(0, 16, 0, 240);
      tg.addColorStop(0, 'rgba(18,14,12,0)'); tg.addColorStop(.2, 'rgba(18,14,12,.72)'); tg.addColorStop(.85, 'rgba(18,14,12,.68)'); tg.addColorStop(1, 'rgba(18,14,12,0)');
      ctx.fillStyle = tg; ctx.fillRect(tx - 6, 16, 12, 224);
    }
  });
  const crashGroup = new THREE.Group(); crashGroup.visible = false; root.add(crashGroup);
  const skidScar = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 32), new THREE.MeshBasicMaterial({ map: skidTex, transparent: true, depthWrite: false }));
  skidScar.rotation.x = -1.5708; crashGroup.add(skidScar);
  const crashSmoke = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(spMat(smokeTex, 0x201d1b, 0.85)); crashGroup.add(s); return s; });
  const crashFlames = Array.from({ length: 6 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: i < 3 ? flameTex : sparkTex, transparent: true, blending: i < 3 ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false })); crashGroup.add(s); return s; });

  const dummy = new THREE.Object3D(), cSun = new THREE.Color(0xfffbf0), cSeed = new THREE.Color(0xc2e6f8), cSC = new THREE.Color(0xe6f1fc), cSB = new THREE.Color(0x8ea8c6), cFl = new THREE.Color(0xdcf6ff);

  function syncVisuals(ws, fireSim, flight, priorityCloud, time) {
    rainTex.offset.y = (time * 2.3) % 1;
    for (const cv of cloudVisuals) {
      const c = cv.cloud, st = c.state === 'downpour';
      cv.cg.position.set(c.x, c.y, c.z);
      for (const s of cv.sprites) {
        s.sp.material = st ? (s.isCrown ? cv.scM : cv.sbM) : (s.isCrown ? cv.crownM : cv.baseM);
        s.sp.scale.set(s.sx * (st ? 1.08 : 1), s.sy * (st && s.isCrown ? 1.18 : 1), 1); s.sp.position.y = s.oy + (st && s.isCrown ? 8 : 0);
      }
      if (st) { cv.scM.color.copy(cSC); cv.sbM.color.copy(cSB); if (c.lightningFlash > 0.05) { cv.scM.color.lerp(cFl, c.lightningFlash * 0.7); cv.sbM.color.lerp(cFl, c.lightningFlash * 0.5); } }
      else if (c.seedCharge > 0) { const t = c.seedCharge / 100; cv.crownM.color.copy(cSun).lerp(cSeed, t * 0.65); cv.baseM.color.setHex(0xd6e6f5).lerp(cSB, t * 0.45); }
      else { cv.crownM.color.copy(cSun); cv.baseM.color.setHex(0xd8e5f3); }

      const gH = sampleGround(c.x, c.z).height, sh = Math.max(24, c.y - gH + 8), act = c.rainIntensity > 0.04;
      cv.rainOuter.visible = cv.rainInner.visible = act;
      if (act) {
        cv.rainOuter.scale.set(c.rainRadius * 0.88, sh, c.rainRadius * 0.88); cv.rainOuter.position.y = -sh * 0.5 - 6;
        cv.rainInner.scale.set(c.rainRadius * 0.58, sh, c.rainRadius * 0.58); cv.rainInner.position.y = -sh * 0.5 - 6;
        cv.rainMat.opacity = 0.24 + c.rainIntensity * 0.52;
      }
      const showF = act || (priorityCloud && priorityCloud.id === c.id);
      cv.footRing.visible = showF;
      if (showF) { cv.footRing.position.y = gH - c.y + 5.2; cv.footRing.scale.setScalar(c.rainRadius * (act ? 0.96 + Math.sin(time * 4 + c.x) * 0.04 : 0.92)); cv.footMat.color.setHex(act ? 0x6ce8ff : 0xf5bf38); cv.footMat.opacity = act ? 0.68 * c.rainIntensity : 0.52; }
      cv.boltLine.visible = c.lightningFlash > 0.15; cv.boltMat.opacity = c.lightningFlash; cv.boltLine.rotation.y = Math.floor(time * 8) * 1.1;
    }

    if (priorityCloud) {
      targetRingGroup.visible = true;
      const dx = flight.x - priorityCloud.x, dz = flight.z - priorityCloud.z, l = Math.hypot(dx, dz) || 1, o = priorityCloud.radius * 0.86;
      targetRingGroup.position.set(priorityCloud.x + (dx / l) * o, priorityCloud.y - 6, priorityCloud.z + (dz / l) * o);
      targetRingGroup.lookAt(flight.x, flight.y, flight.z); outerRing.rotation.z = time * 0.85; innerRing.rotation.z = -time * 1.2;
      ringMat.color.setHex(priorityCloud.isStormSampleTarget ? 0xffb833 : 0x3ef0ff);
    } else targetRingGroup.visible = false;

    let fIdx = 0, eIdx = 0; const size = fireSim.size, step = fireSim.cellStep, half = fireSim.halfExtent;
    for (let gz = 0; gz < size && fIdx < maxF; gz++) {
      for (let gx = 0; gx < size && fIdx < maxF; gx++) {
        const f = fireSim.fire[gz * size + gx]; if (f < 0.2) continue;
        const wx = -half + (gx + 0.5) * step, wz = -half + (gz + 0.5) * step, wy = sampleGround(wx, wz).height;
        for (let k = 0; k < 2 && fIdx < maxF; k++) {
          const ox = k ? 10 : -9, oz = k ? -9 : 8, s = (0.72 + f * 0.82) * (0.84 + Math.sin(time * 10.2 + gx * 1.9 + gz * 2.3 + k * 2.7) * 0.22);
          dummy.position.set(wx + ox, wy - 1, wz + oz); dummy.rotation.set(0, gx * 0.7 + k * 1.3, Math.sin(time * 6 + gx) * 0.08); dummy.scale.set(s, s * 1.18, s); dummy.updateMatrix(); flameMesh.setMatrixAt(fIdx, dummy.matrix);
          const rise = 20 + ((time * 14 + gx * 17 + gz * 29 + k * 19) % 52);
          dummy.position.set(wx + ox + ws.windX * rise * 0.16, wy + rise, wz + oz + ws.windZ * rise * 0.16); dummy.rotation.set(0, gx + time * 0.25, 0); dummy.scale.setScalar(0.75 + (rise / 42) * 1.35); dummy.updateMatrix(); smokeMesh.setMatrixAt(fIdx++, dummy.matrix);
          if (eIdx < 120 && (gx + gz + k) % 2 === 0) { const er = 8 + ((time * 24 + gx * 13 + gz * 19 + k * 11) % 36); dummy.position.set(wx + ox + Math.sin(time * 4 + er) * 6, wy + er, wz + oz + Math.cos(time * 3 + er) * 6); dummy.rotation.set(0, time * 2, 0); dummy.scale.setScalar(0.65 + (1 - er / 44) * 0.7); dummy.updateMatrix(); emberMesh.setMatrixAt(eIdx++, dummy.matrix); }
        }
      }
    }
    flameMesh.count = smokeMesh.count = fIdx; emberMesh.count = eIdx;
    let stIdx = 0; for (const s of fireSim.steamBursts) { if (stIdx >= 44) break; dummy.position.set(s.x, s.y, s.z); dummy.rotation.set(0, s.life * 0.8, 0); dummy.scale.setScalar(0.85 + s.scale / 16); dummy.updateMatrix(); steamMesh.setMatrixAt(stIdx++, dummy.matrix); }
    steamMesh.count = stIdx;

    let dIdx = 0;
    for (let ci = 0; ci < ws.clouds.length && dIdx < 340; ci++) {
      const c = ws.clouds[ci]; if (c.rainIntensity <= 0.1) continue;
      const gH = sampleGround(c.x, c.z).height, sp = Math.max(30, c.y - gH);
      for (let k = 0; k < 85 && dIdx < 340; k++) {
        const a = (k * 2.39996 + ci * 1.1) % 6.283, r = c.rainRadius * 0.86 * Math.sqrt(((k * 17 + ci * 13) % 100) / 100);
        dummy.position.set(c.x + Math.cos(a) * r, c.y - 10 - ((time * 1.85 + k * 0.137) % 1) * sp, c.z + Math.sin(a) * r);
        dummy.rotation.set(0, 0, -0.07); dummy.scale.set(1, 0.85 + c.rainIntensity * 0.65, 1); dummy.updateMatrix(); dropMesh.setMatrixAt(dIdx++, dummy.matrix);
      }
    }
    dropMesh.count = dIdx;

    let hIdx = 0, sIdx = 0, kIdx = 0;
    for (const f of ws.flares) {
      if (hIdx < 16) { dummy.position.set(f.x, f.y, f.z); dummy.rotation.set(0, time * 5, 0); dummy.scale.setScalar(1 + Math.sin(time * 36 + hIdx) * 0.18); dummy.updateMatrix(); flareHeadMesh.setMatrixAt(hIdx++, dummy.matrix); }
      const n = f.trail.length;
      for (let i = 0; i < n; i++) {
        const fr = (i + 1) / Math.max(1, n), pt = f.trail[i];
        if (sIdx < maxT) { dummy.position.set(pt.x, pt.y, pt.z); dummy.rotation.set(0, i * 0.6, 0); dummy.scale.setScalar(0.35 + (1 - fr) * 1.15); dummy.updateMatrix(); flareSmokeMesh.setMatrixAt(sIdx++, dummy.matrix); }
        if (kIdx < maxT && i >= n - 10) { const j = (1 - fr) * 1.6; dummy.position.set(pt.x + Math.sin(i * 4 + time * 20) * j, pt.y + Math.cos(i * 3) * j, pt.z); dummy.rotation.set(0, time * 6 + i, 0); dummy.scale.setScalar(0.28 + fr * 0.95); dummy.updateMatrix(); flareSparkMesh.setMatrixAt(kIdx++, dummy.matrix); }
      }
    }
    flareHeadMesh.count = hIdx; flareSmokeMesh.count = sIdx; flareSparkMesh.count = kIdx;
    for (const m of [flameMesh, smokeMesh, emberMesh, steamMesh, dropMesh, flareHeadMesh, flareSmokeMesh, flareSparkMesh]) m.instanceMatrix.needsUpdate = true;

    crashGroup.visible = Boolean(flight.crashed);
    if (flight.crashed) {
      const gh = sampleGround(flight.x, flight.z).height, fx = Math.sin(flight.yaw), fz = -Math.cos(flight.yaw);
      skidScar.position.set(flight.x - fx * 11, gh + 0.25, flight.z - fz * 11); skidScar.rotation.z = flight.yaw;
      crashSmoke.forEach((sp, i) => { const ph = (time * 0.34 + i / 14) % 1; sp.position.set(flight.x + fx * 2.2 + ws.windX * ph * 3.6 + Math.sin(time * 2 + i * 1.4) * 1.8, gh + 1.8 + ph * 26, flight.z + fz * 2.2 + ws.windZ * ph * 3.6); sp.scale.setScalar(2.4 + ph * 7.8); sp.material.opacity = (1 - ph * 0.85) * 0.76; });
      crashFlames.forEach((fl, i) => { const f = 0.85 + Math.sin(time * 18 + i * 2.3) * 0.35; fl.position.set(flight.x + fx * (1.8 + (i % 3) * 0.45), gh + 1.8 + (i % 3) * 1.1, flight.z + fz * (1.8 + (i % 3) * 0.45)); fl.scale.set(3.2 * f, 4.4 * f, 1); });
    }
  }

  function dispose() {
    scene.remove(root);
    root.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } });
  }
  return { root, syncVisuals, dispose };
}
