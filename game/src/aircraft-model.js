// aircraft-model.js — Built RM-4 Sunburst aircraft, LIVE 3D cockpit panel, animated yoke/throttle & crash pose.

import * as THREE from '../vendor/three.min.js';
import { drawAvionicsDeck } from './instruments-hud.js';

const mkTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const addM = (p, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = false) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = cast; p.add(o); return o; };

export function createAircraftModel() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
  const std = (color, roughness = 0.4, metalness = 0.14) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const bas = (color) => new THREE.MeshBasicMaterial({ color });

  const wingTex = mkTex(512, 128, (ctx) => {
    ctx.fillStyle = '#f2b82e'; ctx.fillRect(0, 0, 512, 128); ctx.fillStyle = '#f5eed8'; ctx.fillRect(0, 0, 512, 24);
    ctx.fillStyle = '#c43a24'; ctx.fillRect(0, 0, 44, 128); ctx.fillRect(468, 0, 44, 128);
    ctx.strokeStyle = 'rgba(72,46,12,.28)'; ctx.lineWidth = 2; for (let x = 64; x < 460; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke(); }
    ctx.fillStyle = '#1f2329'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('RM-4', 155, 62); ctx.fillText('SUNBURST', 355, 62);
  });
  const propBlurTex = mkTex(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, 'rgba(30,36,44,.22)'); g.addColorStop(.76, 'rgba(220,234,248,.16)'); g.addColorStop(.90, 'rgba(245,191,56,.36)'); g.addColorStop(1, 'rgba(245,191,56,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  });

  const yellow = std(0xf2b729, 0.36, 0.14), cream = std(0xf4edda, 0.40, 0.08), crimson = std(0xc63a24, 0.36, 0.14);
  const metal = std(0x232932, 0.50, 0.68), matte = std(0x151a22, 0.92, 0.08), alum = std(0xbec7d2, 0.28, 0.80), rubber = std(0x1a1c20, 0.92, 0);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8fd0f2, roughness: 0.08, transparent: true, opacity: 0.42 });

  addM(body, cyl(0.76, 0.54, 1.56, 18), yellow, 0, -0.18, -2.54, 1.5708, 0, 0, true);
  addM(body, new THREE.TorusGeometry(0.52, 0.06, 10, 20), metal, 0, -0.18, -3.30);
  addM(body, box(0.68, 0.06, 1.48), matte, 0, 0.42, -2.52, -0.15);
  for (const s of [-1, 1]) addM(body, cyl(0.055, 0.065, 0.52), metal, s * 0.68, -0.34, -2.28, 1.43, 0, s * 0.3);

  addM(body, box(1.56, 0.82, 2.75), cream, 0, -0.34, -0.50, 0, 0, 0, true);
  addM(body, box(1.60, 0.20, 2.82), crimson, 0, 0.04, -0.50);
  const cabinRoof = addM(body, box(1.42, 0.16, 2.15), yellow, 0, 0.98, -0.32, 0, 0, 0, true);
  const extCanopy = new THREE.Group(); body.add(extCanopy);
  addM(extCanopy, box(1.40, 0.76, 0.06), glass, 0, 0.56, -1.68, -0.34);
  for (const s of [-1, 1]) {
    addM(extCanopy, box(0.05, 0.72, 1.85), glass, s * 0.73, 0.54, -0.52);
    addM(body, cyl(0.026, 0.030, 0.96), matte, s * 0.72, 0.68, -1.52, -0.30);
    addM(body, box(0.05, 0.80, 0.07), metal, s * 0.73, 0.52, -0.24);
  }
  const browBar = addM(body, box(1.48, 0.038, 0.07), matte, 0, 1.12, -1.42);

  const liveCanvas = document.createElement('canvas'); liveCanvas.width = 1024; liveCanvas.height = 224;
  const liveCtx = liveCanvas.getContext('2d'), liveTex = new THREE.CanvasTexture(liveCanvas);
  liveTex.colorSpace = THREE.SRGBColorSpace; liveTex.minFilter = THREE.LinearFilter;
  const livePanelMesh = addM(body, new THREE.PlaneGeometry(1.34, 0.30), new THREE.MeshBasicMaterial({ map: liveTex }), 0, 0.47, -1.48, -0.09);
  const glareshield = addM(body, box(1.46, 0.042, 0.26), matte, 0, 0.63, -1.53, 0.04);

  const cockpitInterior = new THREE.Group(); body.add(cockpitInterior);
  const yokePivot = new THREE.Group(); yokePivot.position.set(-0.24, 0.30, -1.08); cockpitInterior.add(yokePivot);
  addM(yokePivot, cyl(0.024, 0.024, 0.34), alum, 0, 0, -0.17, 1.5708);
  addM(yokePivot, box(0.32, 0.036, 0.034), matte);
  addM(yokePivot, box(0.07, 0.048, 0.042), yellow, 0, 0.005, 0.006);
  for (const s of [-1, 1]) addM(yokePivot, cyl(0.020, 0.024, 0.14), matte, s * 0.15, 0.06, 0, 0, 0, -s * 0.12);
  addM(cockpitInterior, box(0.11, 0.10, 0.16), metal, 0.26, 0.27, -1.11);
  const throttlePivot = new THREE.Group(); throttlePivot.position.set(0.26, 0.29, -1.09); cockpitInterior.add(throttlePivot);
  addM(throttlePivot, cyl(0.013, 0.013, 0.15), alum, 0, 0.075);
  addM(throttlePivot, cyl(0.030, 0.030, 0.075, 10), crimson, 0, 0.15, 0, 0, 0, 1.5708);
  const seatBack = addM(body, box(0.56, 0.52, 0.16), metal, 0, 0.32, -0.45);

  addM(body, cyl(0.32, 0.76, 4.35, 12), yellow, 0, 0.02, 2.95, 1.5708, 0, 0, true);
  addM(body, box(0.88, 0.14, 3.8), crimson, 0, 0.04, 2.75);
  const mainWing = addM(body, box(11.4, 0.22, 1.85), new THREE.MeshStandardMaterial({ map: wingTex, roughness: 0.36, metalness: 0.12 }), 0, 1.08, -0.54, 0, 0, 0, true);
  mainWing.receiveShadow = true;
  for (const s of [-1, 1]) { addM(body, box(0.14, 0.58, 1.25), crimson, s * 5.74, 1.28, -0.48, 0, 0, -s * 0.25); addM(body, cyl(0.045, 0.045, 3.40), metal, s * 2.15, 0.25, -0.58, 0, 0, s * 1.10); }
  const leftAil = addM(body, box(2.0, 0.10, 0.42), cream, -4.45, 1.05, 0.50), rightAil = addM(body, box(2.0, 0.10, 0.42), cream, 4.45, 1.05, 0.50);
  const leftFlap = addM(body, box(2.1, 0.11, 0.48), crimson, -2.15, 1.04, 0.52), rightFlap = addM(body, box(2.1, 0.11, 0.48), crimson, 2.15, 1.04, 0.52);

  const flareCarts = [], flareMat = new THREE.MeshStandardMaterial({ color: 0xeaf7ff, emissive: 0xffaa33, emissiveIntensity: 0.85, metalness: 0.6, roughness: 0.25 });
  for (const s of [-1, 1]) {
    addM(body, box(1.55, 0.12, 0.45), metal, s * 3.45, 0.86, -0.42);
    for (let k = 0; k < 6; k++) flareCarts.push(addM(body, cyl(0.055, 0.055, 0.62), flareMat, s * (2.82 + k * 0.25), 0.76, -0.42, 1.5708));
  }

  addM(body, box(0.16, 1.85, 1.35), yellow, 0, 1.02, 4.45, 0, 0, 0, true);
  addM(body, box(0.18, 0.36, 1.15), crimson, 0, 1.84, 4.52);
  const rudder = addM(body, box(0.12, 1.65, 0.56), cream, 0, 1.02, 5.26);
  addM(body, box(3.85, 0.14, 0.96), yellow, 0, 0.24, 4.55, 0, 0, 0, true);
  const elevator = addM(body, box(3.7, 0.10, 0.44), crimson, 0, 0.24, 5.18);

  const gearGroup = new THREE.Group(); body.add(gearGroup);
  for (const s of [-1, 1]) {
    addM(gearGroup, cyl(0.06, 0.06, 1.45), metal, s * 1.15, -1.18, -0.95, 0, 0, -s * 0.34);
    addM(gearGroup, cyl(0.42, 0.42, 0.28, 16), rubber, s * 1.46, -1.78, -0.95, 0, 0, 1.5708, true);
    addM(gearGroup, cyl(0.18, 0.18, 0.30, 12), alum, s * 1.46, -1.78, -0.95, 0, 0, 1.5708);
  }
  addM(gearGroup, cyl(0.18, 0.18, 0.14, 12), rubber, 0, -0.58, 4.65, 0, 0, 1.5708);

  const propGroup = new THREE.Group(); propGroup.position.set(0, -0.18, -3.44); body.add(propGroup);
  addM(propGroup, new THREE.ConeGeometry(0.24, 0.50, 14), alum, 0, 0, -0.20, -1.5708);
  const propBlades = new THREE.Group(); propGroup.add(propBlades);
  for (let b = 0; b < 3; b++) { const pv = new THREE.Group(); pv.rotation.z = (b * 6.2832) / 3; addM(pv, box(0.14, 1.24, 0.04), metal, 0, 0.64); addM(pv, box(0.15, 0.18, 0.045), yellow, 0, 1.20); propBlades.add(pv); }
  const propBlurMat = new THREE.MeshBasicMaterial({ map: propBlurTex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  addM(propGroup, new THREE.CircleGeometry(1.34, 28), propBlurMat, 0, 0, -0.04);

  const sph = new THREE.SphereGeometry(0.15, 10, 10);
  addM(body, sph, bas(0xff3b3b), -5.76, 1.10, -0.78); addM(body, sph, bas(0x2dff6d), 5.76, 1.10, -0.78);
  const tailStrobe = addM(body, sph, bas(0xffffff), 0, 1.98, 4.95);
  const bellyBeacon = addM(body, sph, bas(0xff4422), 0, -0.78, 0.9);
  const crashBeacon = addM(body, new THREE.SphereGeometry(0.32, 10, 10), bas(0xff2211), 0, 1.25, -1.1); crashBeacon.visible = false;

  let gearAnim = 0;
  function sync(flight, res, time, cockpitMode, priorityCloud = null) {
    root.position.set(flight.x, flight.y, flight.z); root.rotation.order = 'YXZ'; root.rotation.set(flight.pitch, -flight.yaw, -flight.roll);
    if (flight.crashed) {
      body.rotation.set(-0.18, 0.08, 0.34); body.position.set(0, -0.62, 0);
      propBlades.rotation.x = 0.24; propBlurMat.opacity = 0; propBlades.visible = true;
      crashBeacon.visible = (Math.floor(time * 5) % 2) === 0; tailStrobe.material.color.setHex(0xff3322); tailStrobe.visible = (Math.floor(time * 6) % 2) === 0;
    } else {
      body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); propBlades.rotation.x = 0; propGroup.rotation.z = flight.propAngle;
      propBlades.visible = !cockpitMode || flight.propRpm < 750; propBlurMat.opacity = Math.min(0.92, (flight.propRpm / 2200) * 0.88);
      crashBeacon.visible = false; tailStrobe.material.color.setHex(0xffffff); tailStrobe.visible = (time % 1.2) < 0.14;
    }
    leftAil.rotation.x = flight.aileronDeflection * 0.36; rightAil.rotation.x = -flight.aileronDeflection * 0.36;
    leftFlap.rotation.x = rightFlap.rotation.x = -flight.flaps * 0.56;
    elevator.rotation.x = -flight.elevatorDeflection * 0.38; rudder.rotation.y = -flight.rudderDeflection * 0.42;
    gearAnim += ((flight.gearDown ? 1 : 0) - gearAnim) * 0.14; gearGroup.position.y = (1 - gearAnim) * 0.92; gearGroup.scale.y = 0.32 + gearAnim * 0.68;
    const shown = Math.ceil((res.maxFlares > 0 ? res.flares / res.maxFlares : 0) * flareCarts.length);
    for (let i = 0; i < flareCarts.length; i++) flareCarts[i].visible = i < shown;
    bellyBeacon.visible = flight.crashed ? (Math.floor(time * 4) % 2) === 0 : (time % 1.8) < 0.28;

    extCanopy.visible = seatBack.visible = cabinRoof.visible = mainWing.visible = !cockpitMode;
    browBar.visible = livePanelMesh.visible = glareshield.visible = cockpitInterior.visible = cockpitMode;
    if (cockpitMode) {
      yokePivot.rotation.z = -flight.aileronDeflection * 0.62 - flight.roll * 0.25;
      yokePivot.position.z = -1.08 + flight.elevatorDeflection * 0.05;
      throttlePivot.rotation.x = -0.25 - flight.throttle * 0.65;
      drawAvionicsDeck(liveCtx, liveCanvas.width, liveCanvas.height, flight, res, priorityCloud, true);
      liveTex.needsUpdate = true;
    }
  }
  return { root, sync };
}
