// sky-clouds.js — Sky dome, cumulus-to-storm clouds, target rings, Rain Walls, 3D rain streaks, wildfires, and flare contrails.

import * as THREE from '../vendor/three.min.js';

function createSkyDomeTexture(biome) {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 256;
  const ctx = c.getContext('2d');
  const top = new THREE.Color(biome.skyTop);
  const mid = new THREE.Color(biome.skyMid ?? biome.skyTop);
  const hor = new THREE.Color(biome.skyHorizon);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, `#${top.getHexString()}`);
  grad.addColorStop(0.32, `#${mid.getHexString()}`);
  grad.addColorStop(0.50, `#${mid.clone().lerp(hor, 0.58).getHexString()}`);
  grad.addColorStop(0.57, `#${hor.getHexString()}`);
  grad.addColorStop(1.0, `#${hor.clone().multiplyScalar(0.76).getHexString()}`);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 32, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRainCurtainTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgba(130,192,235,0.10)');
  grad.addColorStop(0.18, 'rgba(150,214,252,0.44)');
  grad.addColorStop(0.84, 'rgba(170,224,255,0.42)');
  grad.addColorStop(1.0, 'rgba(200,238,255,0.08)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(236,248,255,0.72)' : 'rgba(170,222,255,0.50)';
    ctx.fillRect((i * 23) % 256, (i * 41) % 210, 2.5, 26 + (i % 5) * 13);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyAndWeatherVisuals(scene, biome, weather, sampleGround) {
  const root = new THREE.Group();
  scene.add(root);

  const skyTex = createSkyDomeTexture(biome);
  root.add(new THREE.Mesh(
    new THREE.SphereGeometry(2500, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  ));

  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(145, 24), new THREE.MeshBasicMaterial({ color: biome.sunColor, fog: false }));
  sunDisc.position.set(1150, biome.id === 'dusk-caldera' ? 320 : 920, -1080);
  sunDisc.lookAt(0, 0, 0);
  root.add(sunDisc);

  // Volumetric Cumulus Clouds + Rain Wall Curtains + Ground Splash Rings + Lightning Bolts
  const puffGeo = new THREE.IcosahedronGeometry(1, 2);
  const rainTex = createRainCurtainTexture();
  const rainCylGeo = new THREE.CylinderGeometry(0.68, 0.98, 1, 18, 1, true);
  const innerRainGeo = new THREE.CylinderGeometry(0.38, 0.64, 1, 14, 1, true);
  const cloudVisuals = [];

  for (const cloud of weather.clouds) {
    const cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, emissive: 0x162436, emissiveIntensity: 0.05 });
    for (const p of cloud.puffs) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.position.set(p.ox, p.oy, p.oz);
      m.scale.set(p.scale, p.scale * 0.66, p.scale * 0.92);
      cloudGroup.add(m);
    }
    const rainMat = new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const rainOuter = new THREE.Mesh(rainCylGeo, rainMat);
    const rainInner = new THREE.Mesh(innerRainGeo, rainMat);
    cloudGroup.add(rainOuter, rainInner);

    const splashMat = new THREE.MeshBasicMaterial({ color: 0xd4f2ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const splashDisc = new THREE.Mesh(new THREE.RingGeometry(12, 78, 24), splashMat);
    splashDisc.rotation.x = -Math.PI / 2;
    cloudGroup.add(splashDisc);

    const boltGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -4, 0), new THREE.Vector3(10, -34, 4),
      new THREE.Vector3(-8, -68, -5), new THREE.Vector3(12, -104, 6), new THREE.Vector3(-4, -134, 0),
    ]);
    const boltMat = new THREE.LineBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0 });
    const boltLine = new THREE.Line(boltGeo, boltMat);
    cloudGroup.add(boltLine);
    root.add(cloudGroup);
    cloudVisuals.push({ cloud, cloudGroup, cloudMat, rainOuter, rainInner, rainMat, splashDisc, splashMat, boltLine, boltMat });
  }

  // Glowing Cyan-Gold Target Seed Ring
  const targetRingGroup = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x3ef0ff, transparent: true, opacity: 0.94, side: THREE.DoubleSide });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(26, 1.45, 10, 36), ringMat);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(20, 0.60, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd152, transparent: true, opacity: 0.88 }));
  targetRingGroup.add(outerRing, innerRing);
  const bracketMat = new THREE.MeshBasicMaterial({ color: 0xffd152 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.6, 1.6), bracketMat);
    tick.position.set(Math.cos(a) * 31, Math.sin(a) * 31, 0); tick.rotation.z = a;
    targetRingGroup.add(tick);
  }
  root.add(targetRingGroup);

  // Bold Layered Wildfires, Smoke Plumes, Extinguish Steam, and 3D Falling Rain Streaks
  const maxFlames = 240;
  const flameGeo = new THREE.ConeGeometry(10.5, 34, 6); flameGeo.translate(0, 16, 0);
  const flameMesh = new THREE.InstancedMesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0xff5a12 }), maxFlames);
  const flameCoreGeo = new THREE.ConeGeometry(6.2, 22, 5); flameCoreGeo.translate(0, 11, 0);
  const flameCoreMesh = new THREE.InstancedMesh(flameCoreGeo, new THREE.MeshBasicMaterial({ color: 0xffe44d }), maxFlames);
  const smokeGeo = new THREE.IcosahedronGeometry(11.5, 1);
  const smokeMesh = new THREE.InstancedMesh(smokeGeo, new THREE.MeshStandardMaterial({ color: 0x36312e, roughness: 1.0, transparent: true, opacity: 0.62 }), maxFlames);
  const steamMesh = new THREE.InstancedMesh(smokeGeo, new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.72, depthWrite: false }), 44);
  const dropGeo = new THREE.BoxGeometry(0.55, 13.5, 0.55);
  const dropMesh = new THREE.InstancedMesh(dropGeo, new THREE.MeshBasicMaterial({ color: 0xd8f3ff, transparent: true, opacity: 0.74, depthWrite: false }), 360);
  root.add(flameMesh, flameCoreMesh, smokeMesh, steamMesh, dropMesh);

  // Silver-Iodide Flare Heads & Sleek Glowing Contrail Chain
  const maxTrailPuffs = 180;
  const trailGeo = new THREE.IcosahedronGeometry(1, 2);
  const trailMat = new THREE.MeshBasicMaterial({ color: 0xfff2c2, transparent: true, opacity: 0.76, depthWrite: false });
  const flareTrailMesh = new THREE.InstancedMesh(trailGeo, trailMat, maxTrailPuffs);
  const flareCoreMesh = new THREE.InstancedMesh(trailGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), 16);
  const flareGlowMesh = new THREE.InstancedMesh(trailGeo, new THREE.MeshBasicMaterial({ color: 0xffa638, transparent: true, opacity: 0.44, depthWrite: false }), 16);
  root.add(flareTrailMesh, flareCoreMesh, flareGlowMesh);

  const dummy = new THREE.Object3D();
  const cWhite = new THREE.Color(0xfefcf5), cSeed = new THREE.Color(0xc2d8ee), cStorm = new THREE.Color(0x2f4159), cFlash = new THREE.Color(0xd2f1ff);

  function syncVisuals(weatherState, fireSim, flight, priorityCloud, time) {
    rainTex.offset.y = (time * 2.2) % 1;

    for (const cv of cloudVisuals) {
      const c = cv.cloud;
      cv.cloudGroup.position.set(c.x, c.y, c.z);
      if (c.state === 'downpour') {
        cv.cloudMat.color.copy(cStorm);
        if (c.lightningFlash > 0.05) cv.cloudMat.color.lerp(cFlash, c.lightningFlash * 0.72);
        cv.cloudMat.emissive.setHex(0x1f364d); cv.cloudMat.emissiveIntensity = 0.25 + c.lightningFlash * 1.4;
      } else if (c.seedCharge > 0) {
        cv.cloudMat.color.copy(cWhite).lerp(cSeed, c.seedCharge / 100);
        cv.cloudMat.emissive.setHex(0x3ba8cc); cv.cloudMat.emissiveIntensity = 0.16 + c.flashPulse * 0.9;
      } else {
        cv.cloudMat.color.copy(cWhite); cv.cloudMat.emissive.setHex(0x223040); cv.cloudMat.emissiveIntensity = 0.05;
      }

      const gH = sampleGround(c.x, c.z).height;
      const shaftH = Math.max(24, c.y - gH + 8);
      const active = c.rainIntensity > 0.04;
      cv.rainOuter.visible = cv.rainInner.visible = cv.splashDisc.visible = active;
      if (active) {
        cv.rainOuter.scale.set(c.rainRadius * 0.90, shaftH, c.rainRadius * 0.90);
        cv.rainOuter.position.y = -shaftH * 0.5 - 4;
        cv.rainInner.scale.set(c.rainRadius * 0.62, shaftH, c.rainRadius * 0.62);
        cv.rainInner.position.y = -shaftH * 0.5 - 4;
        cv.rainMat.opacity = 0.26 + c.rainIntensity * 0.54;
        cv.splashDisc.position.y = gH - c.y + 1.8;
        cv.splashDisc.scale.setScalar((c.rainRadius / 72) * (0.88 + Math.sin(time * 4.5 + c.x) * 0.12));
        cv.splashMat.opacity = 0.34 * c.rainIntensity;
      }
      cv.boltLine.visible = c.lightningFlash > 0.15;
      cv.boltMat.opacity = c.lightningFlash;
      cv.boltLine.rotation.y = Math.floor(time * 8) * 1.1;
    }

    if (priorityCloud) {
      targetRingGroup.visible = true;
      const dx = flight.x - priorityCloud.x, dz = flight.z - priorityCloud.z, len = Math.hypot(dx, dz) || 1;
      const off = priorityCloud.radius * 0.86;
      targetRingGroup.position.set(priorityCloud.x + (dx / len) * off, priorityCloud.y - 6, priorityCloud.z + (dz / len) * off);
      targetRingGroup.lookAt(flight.x, flight.y, flight.z);
      outerRing.rotation.z = time * 0.85; innerRing.rotation.z = -time * 1.2;
      ringMat.color.setHex(priorityCloud.isStormSampleTarget ? 0xffb833 : 0x3ef0ff);
    } else targetRingGroup.visible = false;

    // Wildfire flames & rising smoke plumes
    let fIdx = 0;
    const size = fireSim.size, step = fireSim.cellStep, half = fireSim.halfExtent;
    for (let gz = 0; gz < size && fIdx < maxFlames; gz++) {
      for (let gx = 0; gx < size && fIdx < maxFlames; gx++) {
        const f = fireSim.fire[gz * size + gx];
        if (f < 0.2) continue;
        const wx = -half + (gx + 0.5) * step, wz = -half + (gz + 0.5) * step, wy = sampleGround(wx, wz).height;
        for (let k = 0; k < 2 && fIdx < maxFlames; k++) {
          const ox = k === 0 ? -10 : 11, oz = k === 0 ? 9 : -10;
          const flick = 0.82 + Math.sin(time * 9.5 + gx * 1.9 + gz * 2.3 + k * 2.7) * 0.26;
          const s = (0.78 + f * 0.95) * flick;
          dummy.position.set(wx + ox, wy - 1.5, wz + oz);
          dummy.rotation.set(0, time * 1.4 + k, Math.sin(time * 6 + gx) * 0.12);
          dummy.scale.set(s * 1.15, s * 1.38, s * 1.15); dummy.updateMatrix();
          flameMesh.setMatrixAt(fIdx, dummy.matrix);
          dummy.scale.set(s * 0.82, s * 1.20, s * 0.82); dummy.updateMatrix();
          flameCoreMesh.setMatrixAt(fIdx, dummy.matrix);

          const rise = 24 + ((time * 15 + gx * 17 + gz * 29 + k * 19) % 48);
          dummy.position.set(wx + ox + weatherState.windX * rise * 0.14, wy + rise, wz + oz + weatherState.windZ * rise * 0.14);
          dummy.rotation.set(time * 0.3, gx + k, 0);
          dummy.scale.setScalar(0.85 + (rise / 45) * 1.45); dummy.updateMatrix();
          smokeMesh.setMatrixAt(fIdx, dummy.matrix);
          fIdx++;
        }
      }
    }
    flameMesh.count = flameCoreMesh.count = smokeMesh.count = fIdx;
    flameMesh.instanceMatrix.needsUpdate = flameCoreMesh.instanceMatrix.needsUpdate = smokeMesh.instanceMatrix.needsUpdate = true;

    // White extinguish steam billows
    let stIdx = 0;
    for (const s of fireSim.steamBursts) {
      if (stIdx >= 44) break;
      dummy.position.set(s.x, s.y, s.z); dummy.rotation.set(0, s.life * 1.4, 0);
      dummy.scale.setScalar((s.scale / 9.5) * 1.15); dummy.updateMatrix();
      steamMesh.setMatrixAt(stIdx++, dummy.matrix);
    }
    steamMesh.count = stIdx; steamMesh.instanceMatrix.needsUpdate = true;

    // 3D Falling Rain Streaks under active Downpour Rain Walls
    let dIdx = 0;
    for (let ci = 0; ci < weatherState.clouds.length && dIdx < 360; ci++) {
      const c = weatherState.clouds[ci];
      if (c.rainIntensity <= 0.1) continue;
      const gH = sampleGround(c.x, c.z).height, span = Math.max(30, c.y - gH);
      for (let k = 0; k < 90 && dIdx < 360; k++) {
        const ang = (k * 2.39996 + ci * 1.1) % (Math.PI * 2);
        const rad = c.rainRadius * 0.86 * Math.sqrt(((k * 17 + ci * 13) % 100) / 100);
        const py = c.y - 10 - ((time * 1.75 + k * 0.137) % 1) * span;
        dummy.position.set(c.x + Math.cos(ang) * rad, py, c.z + Math.sin(ang) * rad);
        dummy.rotation.set(0, 0, -0.06); dummy.scale.set(1, 0.85 + c.rainIntensity * 0.65, 1); dummy.updateMatrix();
        dropMesh.setMatrixAt(dIdx++, dummy.matrix);
      }
    }
    dropMesh.count = dIdx; dropMesh.instanceMatrix.needsUpdate = true;

    // Silver-Iodide Flare Rockets & Sleek Luminous Contrail Chain
    let cIdx = 0, tIdx = 0;
    for (const f of weatherState.flares) {
      if (cIdx < 16) {
        const pulse = 1 + Math.sin(time * 34 + cIdx) * 0.14;
        dummy.position.set(f.x, f.y, f.z); dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.90 * pulse); dummy.updateMatrix();
        flareCoreMesh.setMatrixAt(cIdx, dummy.matrix);
        dummy.scale.setScalar(2.15 * pulse); dummy.updateMatrix();
        flareGlowMesh.setMatrixAt(cIdx, dummy.matrix);
        cIdx++;
      }
      const len = f.trail.length;
      for (let k = 0; k < len && tIdx < maxTrailPuffs; k++) {
        const pt = f.trail[k];
        const frac = (k + 1) / len;
        dummy.position.set(pt.x, pt.y, pt.z);
        dummy.rotation.set(k * 0.4, k * 0.7, 0);
        dummy.scale.setScalar(0.28 + frac * 0.88); dummy.updateMatrix();
        flareTrailMesh.setMatrixAt(tIdx++, dummy.matrix);
      }
    }
    flareCoreMesh.count = flareGlowMesh.count = cIdx;
    flareTrailMesh.count = tIdx;
    flareCoreMesh.instanceMatrix.needsUpdate = flareGlowMesh.instanceMatrix.needsUpdate = flareTrailMesh.instanceMatrix.needsUpdate = true;
  }

  function dispose() {
    scene.remove(root);
    skyTex.dispose(); rainTex.dispose(); puffGeo.dispose(); rainCylGeo.dispose(); innerRainGeo.dispose();
    flameGeo.dispose(); flameCoreGeo.dispose(); smokeGeo.dispose(); dropGeo.dispose(); trailGeo.dispose();
  }

  return { root, syncVisuals, dispose };
}
