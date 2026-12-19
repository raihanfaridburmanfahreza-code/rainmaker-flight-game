// terrain-world.js — Valley heightfield, curved concrete Suncrest Arch Dam + spillways, RWY 09 airfield & 3-tier pines.

import * as THREE from '../vendor/three.min.js';

export const RUNWAY = { centerX: -260, centerZ: 40, halfLen: 175, halfWidth: 16, elevation: 22, headingDeg: 90, thresholdWestX: -420 };
export const DAM_BASIN = { damX: 465, centerZ: -110, waterMinX: 225, waterMaxX: 465, waterMinZ: -275, waterMaxZ: 55, baseWaterY: 20, fullWaterY: 44 };

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rngFn = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const mkTex = (w, h, fn, rx = 1, ry = 1) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (rx > 1 || ry > 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
};
const addM = (p, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = false) => {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = cast; p.add(o); return o;
};

export function createGroundSampler(biome) {
  const amp = biome.ridgeAmp ?? 68;
  return function sampleGround(x, z) {
    const onRunway = Math.abs(x - RUNWAY.centerX) <= RUNWAY.halfLen && Math.abs(z - RUNWAY.centerZ) <= RUNWAY.halfWidth;
    let h = 24 + sm(310, 1420, Math.hypot(x * 0.84, z)) * (amp * 2.25)
      + Math.sin(x * 0.0054 + 0.4) * Math.cos(z * 0.0062 - 0.3) * (amp * 0.46)
      + Math.sin(x * 0.0135 - z * 0.0115) * (amp * 0.18) + Math.cos(x * 0.0031 + z * 0.0034) * (amp * 0.28);
    let inWater = false;
    if (x > DAM_BASIN.waterMinX - 55 && x < DAM_BASIN.waterMaxX + 25 && z > DAM_BASIN.waterMinZ - 55 && z < DAM_BASIN.waterMaxZ + 55) {
      const dR = Math.hypot(Math.max(0, DAM_BASIN.waterMinX - x, x - DAM_BASIN.waterMaxX), Math.max(0, DAM_BASIN.waterMinZ - z, z - DAM_BASIN.waterMaxZ));
      const cv = 1 - sm(0, 78, dR); h = h * (1 - cv) + 10.5 * cv; if (dR < 10 && x < DAM_BASIN.damX - 2) inWater = true;
    }
    if (x >= DAM_BASIN.damX + 8 && x < 1250) {
      const dRiv = Math.abs(z - (DAM_BASIN.centerZ + Math.sin((x - DAM_BASIN.damX) * 0.009) * 58));
      const rc = 1 - sm(14, 52, dRiv); h = h * (1 - rc) + 12 * rc; if (dRiv < 18) inWater = true;
    }
    const dRwy = Math.hypot(Math.max(0, Math.abs(x - RUNWAY.centerX) - (RUNWAY.halfLen + 36)), Math.max(0, Math.abs(z - RUNWAY.centerZ) - (RUNWAY.halfWidth + 46)));
    const fl = 1 - sm(0, 92, dRwy); h = h * (1 - fl) + RUNWAY.elevation * fl;
    return { height: h, onRunway, inWater, centerlineOffsetM: z - RUNWAY.centerZ, runwayHeadingErrorDeg: (d) => Math.min(Math.abs(((d - 90 + 540) % 360) - 180), Math.abs(((d - 270 + 540) % 360) - 180)) };
  };
}

export function createTerrainWorld(scene, biome, sampleGround) {
  const group = new THREE.Group(); scene.add(group);
  const std = (color, roughness = 0.8, metalness = 0.05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const bas = (color, op = 1) => new THREE.MeshBasicMaterial({ color, transparent: op < 1, opacity: op });
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, s = 10, open = false, th = 6.2832) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open, 0, th);
  const pln = (w, h) => new THREE.PlaneGeometry(w, h);

  // 1. Textured Valley Heightfield
  const tGeo = new THREE.PlaneGeometry(3200, 3200, 128, 128); tGeo.rotateX(-1.5708);
  const posAttr = tGeo.attributes.position, vN = posAttr.count, baseH = new Float32Array(vN);
  for (let i = 0; i < vN; i++) { const h = sampleGround(posAttr.getX(i), posAttr.getZ(i)).height; posAttr.setY(i, h); baseH[i] = h; }
  tGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vN * 3), 3)); tGeo.computeVertexNormals();
  const detailTex = mkTex(512, 512, (ctx) => {
    const r = rngFn(4207); ctx.fillStyle = '#ebe4d6'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(255,248,232,.11)' : 'rgba(134,110,78,.10)'; ctx.lineWidth = 3 + (i % 4) * 2;
      ctx.beginPath(); for (let x = 0; x <= 512; x += 32) { const y = i * 22 + Math.sin(x * 0.025 + i * 0.9) * 14; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    }
    for (let i = 0; i < 1200; i++) { ctx.fillStyle = r() > 0.5 ? 'rgba(102,84,58,.085)' : 'rgba(255,250,238,.08)'; ctx.beginPath(); ctx.arc(r() * 512, r() * 512, 1.5 + r() * 7.5, 0, 6.283); ctx.fill(); }
  }, 16, 16);
  addM(group, tGeo, new THREE.MeshStandardMaterial({ map: detailTex, vertexColors: true, roughness: 0.90, metalness: 0.02 })).receiveShadow = true;

  // 2. RWY 09 Airfield
  const rwyTex = mkTex(1024, 128, (ctx) => {
    ctx.fillStyle = '#262b33'; ctx.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 64; i++) { ctx.fillStyle = i % 2 ? 'rgba(0,0,0,.04)' : 'rgba(255,255,255,.03)'; ctx.fillRect(i * 16, 0, 10, 128); }
    ctx.fillStyle = 'rgba(12,14,18,.45)'; for (const tx of [140, 790]) { ctx.fillRect(tx, 36, 95, 16); ctx.fillRect(tx, 76, 95, 16); }
    ctx.fillStyle = '#f2eee2'; ctx.fillRect(0, 5, 1024, 5); ctx.fillRect(0, 118, 1024, 5);
    for (let k = 0; k < 5; k++) { ctx.fillRect(12, 19 + k * 20, 44, 10); ctx.fillRect(968, 19 + k * 20, 44, 10); }
    for (let x = 152; x < 868; x += 56) ctx.fillRect(x, 60, 32, 8);
    ctx.fillStyle = '#f6f2e8'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save(); ctx.translate(98, 64); ctx.rotate(1.5708); ctx.fillText('09', 0, 0); ctx.restore();
    ctx.save(); ctx.translate(926, 64); ctx.rotate(-1.5708); ctx.fillText('27', 0, 0); ctx.restore();
  }); rwyTex.anisotropy = 4;
  addM(group, pln(RUNWAY.halfLen * 2, RUNWAY.halfWidth * 2), new THREE.MeshStandardMaterial({ map: rwyTex, roughness: 0.84 }), RUNWAY.centerX, RUNWAY.elevation + 0.14, RUNWAY.centerZ, -1.5708).receiveShadow = true;

  const apronM = std(0x676d75, 0.9), taxiM = bas(0xf5bf38), leadM = bas(0x4bff9c, 0.72);
  addM(group, pln(98, 42), apronM, RUNWAY.centerX - 18, RUNWAY.elevation + 0.11, RUNWAY.centerZ - 36, -1.5708);
  for (const tx of [-90, 48]) { addM(group, pln(14, 24), apronM, RUNWAY.centerX + tx, RUNWAY.elevation + 0.11, RUNWAY.centerZ - 20, -1.5708); addM(group, pln(0.9, 24), taxiM, RUNWAY.centerX + tx, RUNWAY.elevation + 0.16, RUNWAY.centerZ - 20, -1.5708); }
  for (let i = 0; i < 3; i++) addM(group, pln(14, 3.2), leadM, RUNWAY.thresholdWestX - 28 - i * 32, RUNWAY.elevation + 0.25, RUNWAY.centerZ, -1.5708);

  const lGeo = new THREE.SphereGeometry(0.36, 8, 8), eMat = bas(0xffe28f), tMat = bas(0x3dff88);
  for (let x = RUNWAY.centerX - RUNWAY.halfLen + 8; x <= RUNWAY.centerX + RUNWAY.halfLen - 8; x += 28) for (const s of [-1, 1]) addM(group, lGeo, eMat, x, RUNWAY.elevation + 0.78, RUNWAY.centerZ + s * (RUNWAY.halfWidth + 1.4));
  for (let z = RUNWAY.centerZ - RUNWAY.halfWidth + 2; z <= RUNWAY.centerZ + RUNWAY.halfWidth - 2; z += 5.5) addM(group, lGeo, tMat, RUNWAY.centerX - RUNWAY.halfLen - 1.2, RUNWAY.elevation + 0.88, z);

  const papiLights = [], pBack = std(0x1c2026, 0.9);
  for (let i = 0; i < 4; i++) {
    const mat = bas(i < 2 ? 0xffffff : 0xff1e1e);
    const h = addM(group, box(2.6, 1.9, 2.8), pBack, RUNWAY.thresholdWestX + 26, RUNWAY.elevation + 1.1, RUNWAY.centerZ + RUNWAY.halfWidth + 5.5 + i * 3.8);
    addM(h, new THREE.SphereGeometry(1.05, 10, 10), mat, -1.25); papiLights.push(mat);
  }

  const hg = new THREE.Group(); hg.position.set(RUNWAY.centerX - 30, RUNWAY.elevation, RUNWAY.centerZ - 46); group.add(hg);
  const hTex = mkTex(512, 192, (ctx) => {
    ctx.fillStyle = '#dcd0b8'; ctx.fillRect(0, 0, 512, 192);
    for (let x = 0; x < 512; x += 8) { ctx.fillStyle = x % 16 ? 'rgba(255,255,255,.12)' : 'rgba(70,60,44,.12)'; ctx.fillRect(x, 0, 4, 192); }
    ctx.fillStyle = '#c43a24'; ctx.fillRect(0, 0, 512, 34); ctx.fillStyle = '#fff5d8'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('RAINMAKER AIRFIELD OPS · RWY 09', 256, 18);
    ctx.fillStyle = '#181e27'; ctx.fillRect(92, 54, 328, 138); ctx.fillStyle = '#475464'; ctx.fillRect(92, 54, 52, 138); ctx.fillRect(368, 54, 52, 138);
    ctx.strokeStyle = '#f5bf38'; ctx.lineWidth = 4; ctx.strokeRect(92, 54, 328, 136);
  });
  const hS = std(0xd6cab2, 0.72), hF = new THREE.MeshStandardMaterial({ map: hTex, roughness: 0.65 });
  addM(hg, box(40, 12, 24), [hS, hS, hS, hS, hF, hS], 0, 6, 0, 0, 0, 0, true).receiveShadow = true;
  addM(hg, cyl(13, 13, 41, 14, false, Math.PI), std(0xd99b26, 0.44, 0.25), 0, 11.4, 0, 0, 0, 1.5708, true).scale.set(0.42, 1, 1);
  for (let i = 0; i < 2; i++) { addM(hg, cyl(2.2, 2.2, 8.5, 12), std(0xebe6da, 0.45, 0.35), -28, 2.6, -3 + i * 6.2, 0, 0, 1.5708, true); addM(hg, cyl(2.28, 2.28, 1.4, 12), std(0xc93b24, 0.45), -28, 2.6, -3 + i * 6.2, 0, 0, 1.5708); }

  const twGlass = mkTex(256, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#72c2e8'); g.addColorStop(.5, '#275372'); g.addColorStop(1, '#183448');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 64); ctx.fillStyle = '#e5e0d4'; ctx.fillRect(0, 0, 256, 6); ctx.fillRect(0, 56, 256, 8);
    for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 4, 64);
  });
  addM(hg, cyl(3.6, 5.2, 19, 8), std(0xcfc6b2, 0.78), 32, 9.5, 4, 0, 0, 0, true);
  addM(hg, cyl(6.8, 6.4, 0.9, 8), std(0x3b444e, 0.6), 32, 19, 4);
  addM(hg, cyl(6.2, 4.9, 4.8, 8), new THREE.MeshStandardMaterial({ map: twGlass, roughness: 0.18, metalness: 0.42 }), 32, 21.8, 4);
  addM(hg, cyl(6.6, 6.8, 1.0, 8), std(0xd99b26, 0.45), 32, 24.5, 4);
  const towerRadar = addM(hg, box(4.6, 1.1, 0.4), std(0xf4f0e4, 0.4, 0.5), 32, 26.2, 4);
  const towerBeacon = addM(hg, new THREE.SphereGeometry(1.0, 10, 10), bas(0x52ffb8), 32, 27.6, 4);
  const sockTex = mkTex(128, 64, (ctx) => { for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#f7f5ef' : '#ff511a'; ctx.fillRect(0, i * 13, 128, 13); } });
  addM(hg, cyl(0.18, 0.24, 10.5, 8), std(0xeaeaea, 0.5), -108, 5.25, 22);
  const windsockCone = addM(hg, new THREE.ConeGeometry(1.25, 6.2, 10, 1, true), new THREE.MeshStandardMaterial({ map: sockTex, side: THREE.DoubleSide, roughness: 0.65 }), -104.8, 10, 22, 0, 0, -1.5708);

  // 3. Suncrest Arch Dam & Reservoir
  const damTex = mkTex(512, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#dbd5c9'); g.addColorStop(.65, '#beb7aa'); g.addColorStop(1, '#8c867a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256); ctx.strokeStyle = 'rgba(55,52,46,.34)'; ctx.lineWidth = 2;
    for (let x = 0; x < 512; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,252,244,.22)'; for (let y = 24; y < 256; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
  }, 3, 1);
  const damM = new THREE.MeshStandardMaterial({ map: damTex, roughness: 0.78, metalness: 0.06 }), crM = std(0xe6dfd3, 0.64), prM = std(0x9b9488, 0.84);
  const arcR = 390, arcCX = DAM_BASIN.damX + arcR - 18, segs = 13, span = 0.86;
  for (let i = 0; i < segs; i++) {
    const a = ((i + 0.5) / segs - 0.5) * span, sx = arcCX - Math.cos(a) * arcR, sz = DAM_BASIN.centerZ + Math.sin(a) * arcR, sl = (arcR * span) / segs + 5;
    addM(group, box(24, 58, sl), damM, sx, 28, sz, 0, a, 0, true).receiveShadow = true;
    addM(group, box(28, 4.2, sl + 1), crM, sx, 57.5, sz, 0, a);
    if (i % 2 === 1) addM(group, box(26, 48, 9), prM, sx + Math.cos(a) * 16, 24, sz - Math.sin(a) * 16, 0, a);
    if (i === 4 || i === 6 || i === 8) addM(group, cyl(5.5, 6.2, 62, 10), crM, sx - Math.cos(a) * 14, 30, sz + Math.sin(a) * 14);
  }
  const spillTex = mkTex(128, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(140,224,255,.88)'); g.addColorStop(1, 'rgba(248,253,255,.96)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 90; i++) { ctx.fillStyle = i % 2 ? 'rgba(72,188,236,.38)' : 'rgba(255,255,255,.75)'; ctx.fillRect((i * 19) % 122, (i * 37) % 230, 5 + (i % 6), 24 + (i % 24)); }
  }, 1, 2);
  const spillM = new THREE.MeshBasicMaterial({ map: spillTex, transparent: true, opacity: 0.94, side: THREE.DoubleSide });
  for (const oz of [-64, 0, 64]) { addM(group, pln(28, 56), spillM, oz ? 470 : 464, 29, DAM_BASIN.centerZ + oz, -0.32, 1.5708).rotation.order = 'YXZ'; }
  addM(group, pln(46, 172), bas(0xeafaff, 0.72), 488, 14.5, DAM_BASIN.centerZ, -1.5708);

  const waterTex = mkTex(256, 256, (ctx) => {
    ctx.fillStyle = '#1b89c4'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 95; i++) { ctx.fillStyle = i % 3 ? 'rgba(12,72,118,.20)' : 'rgba(175,240,255,.28)'; ctx.fillRect((i * 53) % 256, (i * 29) % 256, 22 + (i % 34), 3); }
  }, 6, 6);
  const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, color: 0x35b8e8, roughness: 0.14, metalness: 0.36, transparent: true, opacity: 0.92 });
  const reservoirWater = addM(group, pln(250, DAM_BASIN.waterMaxZ - DAM_BASIN.waterMinZ + 44), waterMat, 325, DAM_BASIN.baseWaterY, (DAM_BASIN.waterMinZ + DAM_BASIN.waterMaxZ) * 0.5, -1.5708);
  const rivPts = []; for (let x = DAM_BASIN.damX + 20; x <= 1180; x += 60) rivPts.push(new THREE.Vector3(x, 14.2, DAM_BASIN.centerZ + Math.sin((x - DAM_BASIN.damX) * 0.009) * 58));
  addM(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rivPts), 32, 16, 6, false), std(0x269fd6, 0.18, 0.32), 0, 13, 0).scale.y = 0.08;

  // 4. Ranch, Pines & Boulders
  const rx = 115, rz = -15, rg = new THREE.Group(); rg.position.set(rx, sampleGround(rx, rz).height, rz); group.add(rg);
  addM(rg, box(16, 9, 22), std(0xb23b26, 0.76), 0, 4.5, 0, 0, 0, 0, true);
  addM(rg, new THREE.ConeGeometry(14.2, 6, 4), std(0x5c4230, 0.85), 0, 12, 0, 0, 0.785).scale.set(1, 1, 1.35);
  addM(rg, cyl(4.2, 4.2, 17, 12), std(0xe6e0d2, 0.62), 12, 8.5, -4, 0, 0, 0, true);

  const rng = rngFn(biome.id.charCodeAt(0) * 997 + 1337);
  const groves = Array.from({ length: 26 }, (_, g) => { const a = (g / 26) * 6.283 + rng() * 0.4, r = 220 + rng() * 680; return { x: Math.cos(a) * r, z: Math.sin(a) * r, sp: 85 + rng() * 115 }; });
  const tN = 520, fMat = std(0xffffff, 0.84);
  const trunks = new THREE.InstancedMesh(cyl(0.55, 0.95, 5.5, 6).translate(0, 2.75, 0), std(0x563c24, 0.95), tN);
  const tiers = [new THREE.ConeGeometry(5.2, 10.5, 7).translate(0, 9, 0), new THREE.ConeGeometry(4, 9, 7).translate(0, 14.5, 0), new THREE.ConeGeometry(2.6, 7.2, 7).translate(0, 19.2, 0)].map((g) => new THREE.InstancedMesh(g, fMat, tN));
  tiers[0].castShadow = tiers[1].castShadow = true;

  const treeCoords = [], dummy = new THREE.Object3D(), colTmp = new THREE.Color();
  let placed = 0;
  for (let a = 0; a < 2600 && placed < tN; a++) {
    const gc = groves[Math.floor(rng() * groves.length)], ang = rng() * 6.283, rad = Math.sqrt(rng()) * gc.sp;
    const px = gc.x + Math.cos(ang) * rad + (rng() - 0.5) * 28, pz = gc.z + Math.sin(ang) * rad + (rng() - 0.5) * 28;
    if (Math.abs(px) > 1020 || Math.abs(pz) > 1020) continue;
    const g = sampleGround(px, pz);
    if (g.onRunway || g.inWater || g.height > 158 || (Math.abs(pz - RUNWAY.centerZ) < 74 && px > -680 && px < 35) || Math.hypot(px - rx, pz - rz) < 42 || (Math.abs(px - DAM_BASIN.damX) < 42 && pz > -300 && pz < 80)) continue;
    const sc = 0.72 + rng() * 0.75, shade = 0.85 + rng() * 0.30;
    dummy.position.set(px, g.height - 0.5, pz); dummy.rotation.set((rng() - 0.5) * 0.08, rng() * 6.28, (rng() - 0.5) * 0.08);
    dummy.scale.set(sc, sc * (0.85 + rng() * 0.42), sc); dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    tiers.forEach((tm, ti) => { tm.setMatrixAt(placed, dummy.matrix); colTmp.setRGB((0.24 + ti * 0.05) * shade, (0.38 + ti * 0.06) * shade, (0.18 + ti * 0.03) * shade); tm.setColorAt(placed, colTmp); });
    treeCoords.push({ x: px, z: pz, shade }); placed++;
  }
  trunks.count = placed; trunks.instanceMatrix.needsUpdate = true;
  tiers.forEach((tm) => { tm.count = placed; tm.instanceMatrix.needsUpdate = true; if (tm.instanceColor) tm.instanceColor.needsUpdate = true; });
  group.add(trunks, ...tiers);

  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(3.2, 0), new THREE.MeshStandardMaterial({ color: 0x7b756b, roughness: 0.92, flatShading: true }), 110);
  let rp = 0;
  for (let i = 0; i < 600 && rp < 110; i++) {
    const px = (rng() - 0.5) * 1900, pz = (rng() - 0.5) * 1900, g = sampleGround(px, pz);
    if (g.onRunway || g.inWater || g.height < 36 || (Math.abs(pz - RUNWAY.centerZ) < 80 && px > -680 && px < 40)) continue;
    dummy.position.set(px, g.height - 0.6, pz); dummy.rotation.set(rng() * 3, rng() * 6, rng() * 3);
    dummy.scale.set(0.8 + rng() * 2.1, 0.5 + rng() * 1.1, 0.8 + rng() * 1.9); dummy.updateMatrix(); rocks.setMatrixAt(rp++, dummy.matrix);
  }
  rocks.count = rp; rocks.instanceMatrix.needsUpdate = true; group.add(rocks);

  function syncWorld(fireSim, flight, time, weather) {
    reservoirWater.position.y += (DAM_BASIN.baseWaterY + fireSim.damLevel * (DAM_BASIN.fullWaterY - DAM_BASIN.baseWaterY) - reservoirWater.position.y) * 0.12;
    waterTex.offset.set((time * 0.03) % 1, (time * 0.02) % 1); spillTex.offset.y = (time * 1.45) % 1;
    waterMat.color.setHSL(0.54, 0.76 + fireSim.damLevel * 0.12, 0.40 + fireSim.damLevel * 0.09);

    const ang = flight.onRunway ? 4.2 : (Math.atan2(Math.max(0, flight.y - RUNWAY.elevation), Math.max(25, RUNWAY.thresholdWestX - flight.x)) * 180) / Math.PI;
    [2.4, 3.6, 5.2, 6.8].forEach((c, i) => papiLights[i].color.setHex(ang >= c ? 0xffffff : 0xff1e1e));
    windsockCone.rotation.y = -Math.atan2(weather.windZ, weather.windX) + Math.sin(time * 5.6) * 0.14;
    towerRadar.rotation.y = time * 1.8; towerBeacon.scale.setScalar(0.85 + Math.sin(time * 4.5) * 0.3);

    if (!fireSim.dirtyTerrainColors) return;
    fireSim.dirtyTerrainColors = false;
    const dry = biome.dryColor, wet = biome.wetColor, snow = Boolean(biome.snowPeaks);
    const colAttr = tGeo.attributes.color, step = fireSim.cellStep, half = fireSim.halfExtent, size = fireSim.size;
    for (let i = 0; i < vN; i++) {
      const vx = posAttr.getX(i), vz = posAttr.getZ(i), h = baseH[i];
      const p = Math.sin(vx * 0.011) * Math.cos(vz * 0.013) * 0.055 * (1 - sm(26, 60, h)), rk = sm(76, 162, h);
      let r = (dry[0] + p) * (1 - rk) + 0.50 * rk, g = (dry[1] + p * 0.85) * (1 - rk) + 0.46 * rk, b = (dry[2] + p * 0.4) * (1 - rk) + 0.42 * rk;
      if (snow && h > 128) { const s = sm(128, 178, h); r = r * (1 - s) + 0.91 * s; g = g * (1 - s) + 0.94 * s; b = b * (1 - s) + 0.98 * s; }
      const gx = Math.floor((vx + half) / step), gz = Math.floor((vz + half) / step);
      if (gx >= 0 && gx < size && gz >= 0 && gz < size) {
        const idx = gz * size + gx, m = fireSim.moisture[idx], f = fireSim.fire[idx], burn = fireSim.burned[idx];
        if (burn > 0.03) { const k = Math.min(0.92, burn * 1.05); r = r * (1 - k) + 0.11 * k; g = g * (1 - k) + 0.09 * k; b = b * (1 - k) + 0.08 * k; }
        if (m > 0.09) { const w = Math.min(1, (m - 0.09) * 1.75); r = r * (1 - w) + wet[0] * w; g = g * (1 - w) + wet[1] * w; b = b * (1 - w) + wet[2] * w; }
        if (f > 0.10) { const e = Math.min(1, f * 1.15); r = r * (1 - e * 0.78) + e * 0.78; g = g * (1 - e * 0.78) + 0.34 * e * 0.78; b = b * (1 - e * 0.78) + 0.06 * e * 0.78; }
      }
      colAttr.setXYZ(i, r, g, b);
    }
    colAttr.needsUpdate = true;

    for (let i = 0; i < treeCoords.length; i++) {
      const tc = treeCoords[i], gx = Math.floor((tc.x + half) / step), gz = Math.floor((tc.z + half) / step);
      let m = 0, bv = 0, fv = 0;
      if (gx >= 0 && gx < size && gz >= 0 && gz < size) { const idx = gz * size + gx; m = fireSim.moisture[idx]; bv = fireSim.burned[idx]; fv = fireSim.fire[idx]; }
      let r = 0.25 * tc.shade, g = 0.40 * tc.shade, b = 0.18 * tc.shade;
      if (m > 0.15) { const w = Math.min(1, m * 1.4); r = r * (1 - w) + 0.11 * w; g = g * (1 - w) + 0.62 * w; b = b * (1 - w) + 0.26 * w; }
      if (bv > 0.2) { r *= 0.24; g *= 0.22; b *= 0.20; }
      if (fv > 0.2) { r = 0.95; g = 0.36; b = 0.07; }
      tiers.forEach((tm, ti) => { const k = 1 + ti * 0.12; colTmp.setRGB(Math.min(1, r * k), Math.min(1, g * k), Math.min(1, b * k)); tm.setColorAt(i, colTmp); });
    }
    tiers.forEach((t) => { if (t.instanceColor) t.instanceColor.needsUpdate = true; });
  }

  function dispose() {
    scene.remove(group);
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } });
  }
  return { group, syncWorld, dispose };
}
