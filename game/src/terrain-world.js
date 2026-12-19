// terrain-world.js — Sunlit valley heightfields, vertex regreening, RWY 09/27 with PAPI lights, hangar, dam, and pine forests.

import * as THREE from '../vendor/three.min.js';

export const RUNWAY = {
  centerX: -260, centerZ: 40, halfLen: 175, halfWidth: 16,
  elevation: 22, headingDeg: 90, thresholdWestX: -420,
};

export const DAM_BASIN = {
  damX: 545, centerZ: -115, waterMinX: 270, waterMaxX: 540,
  waterMinZ: -290, waterMaxZ: 55, baseWaterY: 16, fullWaterY: 38,
};

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function createGroundSampler(biome) {
  const ridgeAmp = biome.ridgeAmp ?? 68;
  return function sampleGround(x, z) {
    const dxR = Math.max(0, Math.abs(x - RUNWAY.centerX) - (RUNWAY.halfLen + 28));
    const dzR = Math.max(0, Math.abs(z - RUNWAY.centerZ) - (RUNWAY.halfWidth + 28));
    const runwayDist = Math.hypot(dxR, dzR);
    const onRunway = Math.abs(x - RUNWAY.centerX) <= RUNWAY.halfLen && Math.abs(z - RUNWAY.centerZ) <= RUNWAY.halfWidth;
    const centerlineOffsetM = z - RUNWAY.centerZ;

    const radial = Math.hypot(x * 0.84, z);
    const bowl = smoothstep(310, 1420, radial) * (ridgeAmp * 2.25);
    const ridges =
      Math.sin(x * 0.0054 + 0.4) * Math.cos(z * 0.0062 - 0.3) * (ridgeAmp * 0.46) +
      Math.sin(x * 0.0135 - z * 0.0115) * (ridgeAmp * 0.18) +
      Math.cos(x * 0.0031 + z * 0.0034) * (ridgeAmp * 0.28);
    let h = 24 + bowl + ridges;

    let inWater = false;
    if (x > DAM_BASIN.waterMinX - 45 && x < DAM_BASIN.waterMaxX + 20 && z > DAM_BASIN.waterMinZ - 45 && z < DAM_BASIN.waterMaxZ + 45) {
      const rx = Math.max(0, Math.max(DAM_BASIN.waterMinX - x, x - DAM_BASIN.waterMaxX));
      const rz = Math.max(0, Math.max(DAM_BASIN.waterMinZ - z, z - DAM_BASIN.waterMaxZ));
      const dRes = Math.hypot(rx, rz);
      const carve = 1 - smoothstep(0, 75, dRes);
      h = h * (1 - carve) + 11 * carve;
      if (dRes < 8 && x < DAM_BASIN.damX - 4) inWater = true;
    }

    const flat = 1 - smoothstep(0, 88, runwayDist);
    h = h * (1 - flat) + RUNWAY.elevation * flat;

    return { height: h, onRunway, inWater, centerlineOffsetM, runwayHeadingErrorDeg: (d) => Math.min(Math.abs(((d - 90 + 540) % 360) - 180), Math.abs(((d - 270 + 540) % 360) - 180)) };
  };
}

function createTerrainDetailTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ece6db'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = (i * 89 + (i * i) % 53) % 256, y = (i * 151 + (i * 17) % 71) % 256, r = 3 + (i % 9);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(128,108,78,0.065)' : 'rgba(255,250,236,0.065)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(14, 14); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRunwayTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2b3038'; ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 64; i++) ctx.fillRect(i * 16, 0, 8, 128);
  ctx.fillStyle = '#f0ece0';
  ctx.fillRect(0, 6, 1024, 5); ctx.fillRect(0, 117, 1024, 5);
  for (let k = 0; k < 5; k++) {
    ctx.fillRect(14, 20 + k * 20, 42, 10);
    ctx.fillRect(968, 20 + k * 20, 42, 10);
  }
  for (let x = 148; x < 870; x += 58) ctx.fillRect(x, 60, 32, 8);
  ctx.fillStyle = '#f4f0e4'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save(); ctx.translate(98, 64); ctx.rotate(Math.PI / 2); ctx.fillText('09', 0, 0); ctx.restore();
  ctx.save(); ctx.translate(926, 64); ctx.rotate(-Math.PI / 2); ctx.fillText('27', 0, 0); ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

export function createTerrainWorld(scene, biome, sampleGround) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Textured Valley Heightfield Mesh with Dynamic Regreening Vertex Colors
  const terrainGeo = new THREE.PlaneGeometry(3200, 3200, 128, 128);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const vCount = posAttr.count;
  const colors = new Float32Array(vCount * 3);
  const baseHeights = new Float32Array(vCount);
  for (let i = 0; i < vCount; i++) {
    const h = sampleGround(posAttr.getX(i), posAttr.getZ(i)).height;
    posAttr.setY(i, h);
    baseHeights[i] = h;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const detailTex = createTerrainDetailTexture();
  const terrainMat = new THREE.MeshStandardMaterial({ map: detailTex, vertexColors: true, roughness: 0.90, metalness: 0.02 });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Paved Runway 09 / 27, Edge Lights, Dynamic PAPI Glideslope Boxes, Hangar, Tower & Windsock
  const runwayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY.halfLen * 2, RUNWAY.halfWidth * 2),
    new THREE.MeshStandardMaterial({ map: createRunwayTexture(), roughness: 0.84 })
  );
  runwayMesh.rotation.x = -Math.PI / 2;
  runwayMesh.position.set(RUNWAY.centerX, RUNWAY.elevation + 0.14, RUNWAY.centerZ);
  runwayMesh.receiveShadow = true;
  group.add(runwayMesh);

  const lampGeo = new THREE.SphereGeometry(0.68, 8, 8);
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffe28f });
  const threshMat = new THREE.MeshBasicMaterial({ color: 0x3dff88 });
  for (let x = RUNWAY.centerX - RUNWAY.halfLen + 8; x <= RUNWAY.centerX + RUNWAY.halfLen - 8; x += 28) {
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(lampGeo, edgeMat);
      l.position.set(x, RUNWAY.elevation + 0.78, RUNWAY.centerZ + s * (RUNWAY.halfWidth + 1.4));
      group.add(l);
    }
  }
  for (let z = RUNWAY.centerZ - RUNWAY.halfWidth + 2; z <= RUNWAY.centerZ + RUNWAY.halfWidth - 2; z += 5.5) {
    const t = new THREE.Mesh(lampGeo, threshMat);
    t.position.set(RUNWAY.centerX - RUNWAY.halfLen - 1.2, RUNWAY.elevation + 0.88, z);
    group.add(t);
  }

  // 4 High-Visibility PAPI Approach Glideslope Lights beside RWY 09 threshold
  const papiLights = [];
  const papiBackMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: i < 2 ? 0xfff8e0 : 0xff3322 });
    const housing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 2.8), papiBackMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 10), mat);
    bulb.position.x = -1.2;
    housing.add(bulb);
    housing.position.set(RUNWAY.thresholdWestX + 26, RUNWAY.elevation + 1.1, RUNWAY.centerZ + RUNWAY.halfWidth + 5.5 + i * 3.8);
    group.add(housing);
    papiLights.push(mat);
  }

  // Hangar, Control Tower & Animated Windsock north of runway
  const hangarGroup = new THREE.Group();
  hangarGroup.position.set(RUNWAY.centerX - 30, RUNWAY.elevation, RUNWAY.centerZ - 42);
  const hw = new THREE.Mesh(new THREE.BoxGeometry(36, 11, 22), new THREE.MeshStandardMaterial({ color: 0xdcccb0, roughness: 0.72 }));
  hw.position.y = 5.5; hw.castShadow = hw.receiveShadow = true; hangarGroup.add(hw);
  const hr = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 37, 14, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.46, metalness: 0.25 }));
  hr.rotation.z = Math.PI / 2; hr.position.y = 10.6; hr.scale.set(0.42, 1, 1); hr.castShadow = true; hangarGroup.add(hr);

  const ts = new THREE.Mesh(new THREE.BoxGeometry(7, 18, 7), new THREE.MeshStandardMaterial({ color: 0xc8bfa8, roughness: 0.78 }));
  ts.position.set(28, 9, 2); ts.castShadow = true; hangarGroup.add(ts);
  const tc = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 4.4, 4.4, 8), new THREE.MeshStandardMaterial({ color: 0x3b6078, roughness: 0.2, metalness: 0.5 }));
  tc.position.set(28, 20, 2); hangarGroup.add(tc);
  const towerBeacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 10), new THREE.MeshBasicMaterial({ color: 0x52ffb8 }));
  towerBeacon.position.set(28, 23.2, 2); hangarGroup.add(towerBeacon);

  const wp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 9.5, 8), new THREE.MeshStandardMaterial({ color: 0xe6e6e6 }));
  wp.position.set(-105, 4.75, 16); hangarGroup.add(wp);
  const windsockCone = new THREE.Mesh(new THREE.ConeGeometry(1.1, 5.2, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xff5a22, side: THREE.DoubleSide }));
  windsockCone.rotation.z = -Math.PI / 2; windsockCone.position.set(-102.4, 9.1, 16); hangarGroup.add(windsockCone);
  group.add(hangarGroup);

  // 3. Suncrest Hydroelectric Arch Dam, Spillways & Rising Turquoise Reservoir
  const damWall = new THREE.Mesh(new THREE.BoxGeometry(26, 52, 340), new THREE.MeshStandardMaterial({ color: 0xc2bbb0, roughness: 0.78 }));
  damWall.position.set(DAM_BASIN.damX, 27, DAM_BASIN.centerZ); damWall.castShadow = damWall.receiveShadow = true;
  group.add(damWall);
  const damCrest = new THREE.Mesh(new THREE.BoxGeometry(30, 4, 344), new THREE.MeshStandardMaterial({ color: 0xe2dbd0, roughness: 0.65 }));
  damCrest.position.set(DAM_BASIN.damX, 53, DAM_BASIN.centerZ); group.add(damCrest);

  const buttressMat = new THREE.MeshStandardMaterial({ color: 0x8f887d, roughness: 0.85 });
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xdff5ff, transparent: true, opacity: 0.72 });
  for (let i = -3; i <= 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(18, 44, 11), buttressMat);
    b.position.set(DAM_BASIN.damX + 14, 22, DAM_BASIN.centerZ + i * 44); group.add(b);
    if (Math.abs(i) <= 1) {
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(24, 34), foamMat);
      spill.rotation.y = Math.PI / 2;
      spill.position.set(DAM_BASIN.damX + 15, 22, DAM_BASIN.centerZ + i * 44 + 22);
      group.add(spill);
    }
  }

  const waterMat = new THREE.MeshStandardMaterial({ color: 0x1a94d6, roughness: 0.14, metalness: 0.34, transparent: true, opacity: 0.90 });
  const reservoirWater = new THREE.Mesh(
    new THREE.PlaneGeometry(DAM_BASIN.waterMaxX - DAM_BASIN.waterMinX + 50, DAM_BASIN.waterMaxZ - DAM_BASIN.waterMinZ + 50),
    waterMat
  );
  reservoirWater.rotation.x = -Math.PI / 2;
  reservoirWater.position.set((DAM_BASIN.waterMinX + DAM_BASIN.waterMaxX) * 0.5, DAM_BASIN.baseWaterY, (DAM_BASIN.waterMinZ + DAM_BASIN.waterMaxZ) * 0.5);
  group.add(reservoirWater);

  // 4. Meadow Crossing Ranch Landmark
  const rx = 115, rz = -15, ry = sampleGround(rx, rz).height;
  const ranchGroup = new THREE.Group();
  ranchGroup.position.set(rx, ry, rz);
  const barn = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 22), new THREE.MeshStandardMaterial({ color: 0xaa3c2a, roughness: 0.78 }));
  barn.position.y = 4.5; barn.castShadow = true; ranchGroup.add(barn);
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0xdcd6c6, roughness: 0.65 }));
  silo.position.set(12, 8, -4); silo.castShadow = true; ranchGroup.add(silo);
  group.add(ranchGroup);

  // 5. Instanced Pine Forests (color-reactive to rain regreening & wildfire scorching)
  const treeCount = 540;
  const trunkGeo = new THREE.CylinderGeometry(0.65, 1.05, 6, 6); trunkGeo.translate(0, 3, 0);
  const foliageGeo = new THREE.ConeGeometry(4.8, 16, 7); foliageGeo.translate(0, 12, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5c4128, roughness: 0.95 }), treeCount);
  const foliages = new THREE.InstancedMesh(foliageGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), treeCount);
  foliages.castShadow = true;

  const treeCoords = [], dummy = new THREE.Object3D(), colorTmp = new THREE.Color();
  let placed = 0;
  for (let i = 0; i < 1700 && placed < treeCount; i++) {
    const px = (((i * 293 + 71) % 1000) / 1000 - 0.5) * 1950;
    const pz = (((i * 467 + 131) % 1000) / 1000 - 0.5) * 1950;
    const g = sampleGround(px, pz);
    if (g.onRunway || g.inWater || g.height > 150) continue;
    if (Math.abs(pz - RUNWAY.centerZ) < 62 && px > -620 && px < 20) continue;
    if (Math.hypot(px - rx, pz - rz) < 35) continue;
    const sc = 0.82 + ((i * 19) % 10) * 0.068;
    dummy.position.set(px, g.height - 0.4, pz);
    dummy.rotation.y = (i * 1.37) % (Math.PI * 2);
    dummy.scale.set(sc, sc * (0.9 + (i % 3) * 0.14), sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    foliages.setMatrixAt(placed, dummy.matrix);
    colorTmp.setRGB(0.32, 0.44, 0.21);
    foliages.setColorAt(placed, colorTmp);
    treeCoords.push({ x: px, z: pz });
    placed++;
  }
  trunks.count = foliages.count = placed;
  trunks.instanceMatrix.needsUpdate = foliages.instanceMatrix.needsUpdate = true;
  if (foliages.instanceColor) foliages.instanceColor.needsUpdate = true;
  group.add(trunks, foliages);

  function syncWorld(fireSim, flight, time, weather) {
    const targetY = DAM_BASIN.baseWaterY + fireSim.damLevel * (DAM_BASIN.fullWaterY - DAM_BASIN.baseWaterY);
    reservoirWater.position.y += (targetY - reservoirWater.position.y) * 0.12;
    waterMat.color.setHSL(0.55, 0.72 + fireSim.damLevel * 0.14, 0.38 + fireSim.damLevel * 0.08);

    // Live PAPI approach angle: 2W/2R on ideal glideslope or runway touchdown
    const distT = Math.max(25, RUNWAY.thresholdWestX - flight.x);
    const aglRwy = Math.max(0, flight.y - RUNWAY.elevation);
    const angleDeg = flight.onRunway ? 4.2 : (Math.atan2(aglRwy, distT) * 180) / Math.PI;
    const cuts = [2.4, 3.6, 5.2, 6.8];
    for (let i = 0; i < 4; i++) papiLights[i].color.setHex(angleDeg >= cuts[i] ? 0xfff8e0 : 0xff3322);

    windsockCone.rotation.y = -Math.atan2(weather.windZ, weather.windX) + Math.sin(time * 5.2) * 0.12;
    towerBeacon.scale.setScalar(0.85 + Math.sin(time * 4.5) * 0.3);

    if (fireSim.dirtyTerrainColors) {
      fireSim.dirtyTerrainColors = false;
      const dry = biome.dryColor, wet = biome.wetColor;
      const colAttr = terrainGeo.attributes.color;
      const step = fireSim.cellStep, half = fireSim.halfExtent, size = fireSim.size;

      for (let i = 0; i < vCount; i++) {
        const vx = posAttr.getX(i), vz = posAttr.getZ(i), h = baseHeights[i];
        let r = dry[0], g = dry[1], b = dry[2];
        // Sunlit warm ridge highlight & subtle rocky alpine summit stratification
        const rockMix = smoothstep(78, 172, h);
        const valleyTint = 1 - smoothstep(22, 65, h) * 0.12;
        r = (r * valleyTint) * (1 - rockMix) + 0.49 * rockMix;
        g = (g * valleyTint) * (1 - rockMix) + 0.43 * rockMix;
        b = (b * valleyTint) * (1 - rockMix) + 0.38 * rockMix;

        const gx = Math.floor((vx + half) / step), gz = Math.floor((vz + half) / step);
        if (gx >= 0 && gx < size && gz >= 0 && gz < size) {
          const idx = gz * size + gx;
          const m = fireSim.moisture[idx], f = fireSim.fire[idx], burn = fireSim.burned[idx];
          if (m > 0.10) {
            const w = Math.min(1, (m - 0.10) * 1.65);
            r = r * (1 - w) + wet[0] * w;
            g = g * (1 - w) + wet[1] * w;
            b = b * (1 - w) + wet[2] * w;
          }
          if (burn > 0.05) {
            const k = Math.min(0.85, burn * 0.85);
            r *= 1 - k * 0.72; g *= 1 - k * 0.78; b *= 1 - k * 0.76;
          }
          if (f > 0.12) {
            const em = Math.min(1, f);
            r = r * (1 - em * 0.72) + 0.99 * em * 0.72;
            g = g * (1 - em * 0.72) + 0.35 * em * 0.72;
            b = b * (1 - em * 0.72) + 0.05 * em * 0.72;
          }
        }
        colAttr.setXYZ(i, r, g, b);
      }
      colAttr.needsUpdate = true;

      for (let t = 0; t < placed; t++) {
        const tc = treeCoords[t];
        const gx = Math.floor((tc.x + half) / step), gz = Math.floor((tc.z + half) / step);
        let tr = 0.34, tg = 0.44, tb = 0.20;
        if (gx >= 0 && gx < size && gz >= 0 && gz < size) {
          const idx = gz * size + gx;
          const m = fireSim.moisture[idx], f = fireSim.fire[idx], burn = fireSim.burned[idx];
          if (m > 0.22) { tr = 0.10; tg = 0.62; tb = 0.24; }
          if (burn > 0.30) { tr *= 0.42; tg *= 0.38; tb *= 0.36; }
          if (f > 0.25) { tr = 0.96; tg = 0.45; tb = 0.10; }
        }
        colorTmp.setRGB(tr, tg, tb);
        foliages.setColorAt(t, colorTmp);
      }
      if (foliages.instanceColor) foliages.instanceColor.needsUpdate = true;
    }
  }

  function dispose() {
    scene.remove(group);
    terrainGeo.dispose(); terrainMat.dispose(); detailTex.dispose();
    trunkGeo.dispose(); foliageGeo.dispose();
  }

  return { group, syncWorld, dispose };
}
