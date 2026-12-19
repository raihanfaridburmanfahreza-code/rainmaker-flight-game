// aircraft-model.js — Built 3D RM-4 Sunburst utility aircraft and unobstructed 3D cockpit interior.

import * as THREE from '../vendor/three.min.js';

function createWingLiveryTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2b82e'; ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#f5eed8'; ctx.fillRect(0, 0, 512, 24);
  ctx.fillStyle = '#c43a24'; ctx.fillRect(0, 0, 44, 128); ctx.fillRect(468, 0, 44, 128);
  ctx.strokeStyle = 'rgba(72,46,12,0.28)'; ctx.lineWidth = 2;
  for (let x = 64; x < 460; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, 88); ctx.lineTo(512, 88); ctx.stroke();
  ctx.fillStyle = '#1f2329'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('RM-4', 155, 62); ctx.fillText('SUNBURST', 355, 62);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function createCockpitPanelTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181d24'; ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#3b4756'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 504, 152);
  const dials = [
    { x: 76, y: 78, r: 44, label: 'KTS', accent: '#3be083' },
    { x: 180, y: 78, r: 48, label: 'ATT', accent: '#4cb7ff', horizon: true },
    { x: 284, y: 78, r: 44, label: 'ALT', accent: '#ffbe42' },
    { x: 382, y: 78, r: 38, label: 'HDG', accent: '#62e0ff' },
    { x: 458, y: 52, r: 22, label: 'FLR', accent: '#ff8a3d' },
    { x: 458, y: 110, r: 22, label: 'FUL', accent: '#3be083' },
  ];
  for (const d of dials) {
    ctx.fillStyle = '#090d14'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6c7c92'; ctx.lineWidth = 3; ctx.stroke();
    if (d.horizon) {
      ctx.save(); ctx.beginPath(); ctx.arc(d.x, d.y, d.r - 4, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#2570b8'; ctx.fillRect(d.x - d.r, d.y - d.r, d.r * 2, d.r);
      ctx.fillStyle = '#754b26'; ctx.fillRect(d.x - d.r, d.y, d.r * 2, d.r);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(d.x - d.r, d.y); ctx.lineTo(d.x + d.r, d.y); ctx.stroke();
      ctx.strokeStyle = '#ffd047'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(d.x - 18, d.y + 2); ctx.lineTo(d.x - 6, d.y + 2);
      ctx.lineTo(d.x, d.y + 8); ctx.lineTo(d.x + 6, d.y + 2); ctx.lineTo(d.x + 18, d.y + 2); ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = d.accent; ctx.lineWidth = 2.6;
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI * 0.75 + (i / 7) * Math.PI * 1.5;
        ctx.beginPath();
        ctx.moveTo(d.x + Math.cos(a) * (d.r - 11), d.y + Math.sin(a) * (d.r - 11));
        ctx.lineTo(d.x + Math.cos(a) * (d.r - 4), d.y + Math.sin(a) * (d.r - 4));
        ctx.stroke();
      }
      ctx.strokeStyle = '#fff3d0'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.r * 0.62, d.y - d.r * 0.3); ctx.stroke();
    }
    ctx.fillStyle = '#e2edf8'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(d.label, d.x, d.y + d.r - 11);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPropBlurTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(30,36,44,0.22)');
  g.addColorStop(0.76, 'rgba(220,234,248,0.16)');
  g.addColorStop(0.90, 'rgba(245,191,56,0.34)');
  g.addColorStop(1.0, 'rgba(245,191,56,0.0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = false) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  parent.add(m);
  return m;
}

export function createAircraftModel() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2b729, roughness: 0.36, metalness: 0.14 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf4edda, roughness: 0.40, metalness: 0.08 });
  const crimson = new THREE.MeshStandardMaterial({ color: 0xc63a24, roughness: 0.36, metalness: 0.14 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x232932, roughness: 0.50, metalness: 0.68 });
  const matteDash = new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.94, metalness: 0.05 });
  const alum = new THREE.MeshStandardMaterial({ color: 0xbec7d2, roughness: 0.28, metalness: 0.80 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.92 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8fd0f2, roughness: 0.08, transparent: true, opacity: 0.42 });
  const wingMat = new THREE.MeshStandardMaterial({ map: createWingLiveryTexture(), roughness: 0.36, metalness: 0.12 });

  // Forward-tapered nose cowling (top slopes downward toward nose spinner for crisp cockpit sightline)
  addMesh(body, new THREE.CylinderGeometry(0.76, 0.54, 1.56, 18), yellow, 0, -0.18, -2.54, Math.PI / 2, 0, 0, true);
  addMesh(body, new THREE.TorusGeometry(0.52, 0.06, 10, 20), metal, 0, -0.18, -3.30);
  // Matte dark anti-glare cowl strip sloping downward (-0.13 rad) below pilot sightline
  addMesh(body, new THREE.BoxGeometry(0.68, 0.06, 1.48), matteDash, 0, 0.44, -2.50, -0.13);
  for (const s of [-1, 1]) {
    addMesh(body, new THREE.CylinderGeometry(0.055, 0.065, 0.52, 8), metal, s * 0.68, -0.34, -2.28, Math.PI / 2.2, 0, s * 0.3);
  }

  // Fuselage cabin & tapered tailboom
  addMesh(body, new THREE.BoxGeometry(1.56, 0.82, 2.75), cream, 0, -0.34, -0.50, 0, 0, 0, true);
  addMesh(body, new THREE.BoxGeometry(1.60, 0.20, 2.82), crimson, 0, 0.04, -0.50);
  const cabinRoof = addMesh(body, new THREE.BoxGeometry(1.42, 0.16, 2.15), yellow, 0, 0.98, -0.32, 0, 0, 0, true);

  // Exterior tinted canopy glass (hidden in interior Cockpit View for unobstructed optical clarity)
  const extCanopy = new THREE.Group();
  body.add(extCanopy);
  addMesh(extCanopy, new THREE.BoxGeometry(1.40, 0.76, 0.06), glass, 0, 0.56, -1.68, -0.34);
  for (const s of [-1, 1]) {
    addMesh(extCanopy, new THREE.BoxGeometry(0.05, 0.72, 1.85), glass, s * 0.73, 0.54, -0.52);
  }

  // Sleek peripheral cockpit A-pillars & brow bar (frame windshield edges cleanly without center obstruction!)
  for (const s of [-1, 1]) {
    addMesh(body, new THREE.CylinderGeometry(0.032, 0.036, 0.92, 8), matteDash, s * 0.71, 0.64, -1.52, -0.32);
    addMesh(body, new THREE.BoxGeometry(0.06, 0.80, 0.08), metal, s * 0.73, 0.52, -0.24);
  }
  const browBar = addMesh(body, new THREE.BoxGeometry(1.46, 0.04, 0.08), matteDash, 0, 1.09, -1.42);

  // Backlit 3D Six-Pack Glare-Shield Dashboard positioned cleanly above bottom HUD bezel in Cockpit View
  const panelTex = createCockpitPanelTexture();
  const dashMat = new THREE.MeshStandardMaterial({
    map: panelTex, emissive: 0x7abde0, emissiveMap: panelTex, emissiveIntensity: 0.95, roughness: 0.55,
  });
  addMesh(body, new THREE.PlaneGeometry(1.26, 0.34), dashMat, 0, 0.45, -1.48, -0.20);
  addMesh(body, new THREE.BoxGeometry(1.36, 0.036, 0.24), matteDash, 0, 0.60, -1.53);
  const seatBack = addMesh(body, new THREE.BoxGeometry(0.56, 0.52, 0.16), metal, 0, 0.32, -0.45);

  // Tapered tailboom
  addMesh(body, new THREE.CylinderGeometry(0.32, 0.76, 4.35, 12), yellow, 0, 0.02, 2.95, Math.PI / 2, 0, 0, true);
  addMesh(body, new THREE.BoxGeometry(0.88, 0.14, 3.8), crimson, 0, 0.04, 2.75);

  // High strut-braced wings, moving surfaces, and flare racks
  const mainWing = addMesh(body, new THREE.BoxGeometry(11.4, 0.22, 1.85), wingMat, 0, 1.08, -0.54, 0, 0, 0, true);
  mainWing.receiveShadow = true;
  for (const s of [-1, 1]) {
    addMesh(body, new THREE.BoxGeometry(0.14, 0.58, 1.25), crimson, s * 5.74, 1.28, -0.48, 0, 0, -s * 0.25);
    addMesh(body, new THREE.CylinderGeometry(0.045, 0.045, 3.40, 8), metal, s * 2.15, 0.25, -0.58, 0, 0, s * 1.10);
  }
  const leftAileron = addMesh(body, new THREE.BoxGeometry(2.0, 0.10, 0.42), cream, -4.45, 1.05, 0.50);
  const rightAileron = addMesh(body, new THREE.BoxGeometry(2.0, 0.10, 0.42), cream, 4.45, 1.05, 0.50);
  const leftFlap = addMesh(body, new THREE.BoxGeometry(2.1, 0.11, 0.48), crimson, -2.15, 1.04, 0.52);
  const rightFlap = addMesh(body, new THREE.BoxGeometry(2.1, 0.11, 0.48), crimson, 2.15, 1.04, 0.52);

  // Under-wing Silver-Iodide Flare Racks
  const flareCartridges = [];
  const flareMat = new THREE.MeshStandardMaterial({ color: 0xeaf7ff, emissive: 0xffaa33, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.25 });
  for (const s of [-1, 1]) {
    addMesh(body, new THREE.BoxGeometry(1.55, 0.12, 0.45), metal, s * 3.45, 0.86, -0.42);
    for (let k = 0; k < 6; k++) {
      flareCartridges.push(addMesh(body, new THREE.CylinderGeometry(0.055, 0.055, 0.62, 8), flareMat, s * (2.82 + k * 0.25), 0.76, -0.42, Math.PI / 2));
    }
  }

  // Tail fin, horizontal stabilizer, moving rudder & elevator
  addMesh(body, new THREE.BoxGeometry(0.16, 1.85, 1.35), yellow, 0, 1.02, 4.45, 0, 0, 0, true);
  addMesh(body, new THREE.BoxGeometry(0.18, 0.36, 1.15), crimson, 0, 1.84, 4.52);
  const rudder = addMesh(body, new THREE.BoxGeometry(0.12, 1.65, 0.56), cream, 0, 1.02, 5.26);
  addMesh(body, new THREE.BoxGeometry(3.85, 0.14, 0.96), yellow, 0, 0.24, 4.55, 0, 0, 0, true);
  const elevator = addMesh(body, new THREE.BoxGeometry(3.7, 0.10, 0.44), crimson, 0, 0.24, 5.18);

  // Retractable bush landing gear
  const gearGroup = new THREE.Group();
  body.add(gearGroup);
  for (const s of [-1, 1]) {
    addMesh(gearGroup, new THREE.CylinderGeometry(0.06, 0.06, 1.45, 8), metal, s * 1.15, -1.18, -0.95, 0, 0, -s * 0.34);
    addMesh(gearGroup, new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16), rubber, s * 1.46, -1.78, -0.95, 0, 0, Math.PI / 2, true);
    addMesh(gearGroup, new THREE.CylinderGeometry(0.18, 0.18, 0.30, 12), alum, s * 1.46, -1.78, -0.95, 0, 0, Math.PI / 2);
  }
  addMesh(gearGroup, new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12), rubber, 0, -0.58, 4.65, 0, 0, Math.PI / 2);

  // Propeller hub, 3 blades (visible at low RPM / exterior) & radial gold-tipped motion-blur disc
  const propGroup = new THREE.Group();
  propGroup.position.set(0, -0.18, -3.44);
  body.add(propGroup);
  addMesh(propGroup, new THREE.ConeGeometry(0.24, 0.50, 14), alum, 0, 0, -0.20, -Math.PI / 2);
  const propBlades = new THREE.Group();
  propGroup.add(propBlades);
  for (let b = 0; b < 3; b++) {
    const pv = new THREE.Group();
    pv.rotation.z = (b * Math.PI * 2) / 3;
    addMesh(pv, new THREE.BoxGeometry(0.14, 1.24, 0.04), metal, 0, 0.64, 0);
    addMesh(pv, new THREE.BoxGeometry(0.15, 0.18, 0.045), yellow, 0, 1.20, 0);
    propBlades.add(pv);
  }
  const propBlurMat = new THREE.MeshBasicMaterial({ map: createPropBlurTexture(), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  addMesh(propGroup, new THREE.CircleGeometry(1.34, 28), propBlurMat, 0, 0, -0.04);

  // Wingtip nav lights & flashing strobes
  addMesh(body, new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff3b3b }), -5.76, 1.10, -0.78);
  addMesh(body, new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: 0x2dff6d }), 5.76, 1.10, -0.78);
  const tailStrobe = addMesh(body, new THREE.SphereGeometry(0.13, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 1.98, 4.95);
  const bellyBeacon = addMesh(body, new THREE.SphereGeometry(0.12, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff4c29 }), 0, -0.78, 0.9);

  let gearAnim = 0;

  function sync(flight, resources, time, cockpitMode) {
    root.position.set(flight.x, flight.y, flight.z);
    root.rotation.order = 'YXZ';
    root.rotation.y = -flight.yaw;
    root.rotation.x = flight.pitch;
    root.rotation.z = -flight.roll;

    propGroup.rotation.z = flight.propAngle;
    propBlades.visible = !cockpitMode || flight.propRpm < 750;
    propBlurMat.opacity = Math.min(0.92, (flight.propRpm / 2200) * 0.88);

    leftAileron.rotation.x = flight.aileronDeflection * 0.42;
    rightAileron.rotation.x = -flight.aileronDeflection * 0.42;
    leftFlap.rotation.x = -flight.flaps * 0.65;
    rightFlap.rotation.x = -flight.flaps * 0.65;
    elevator.rotation.x = -flight.elevatorDeflection * 0.42;
    rudder.rotation.y = -flight.rudderDeflection * 0.42;

    const targetGear = flight.gearDown || flight.onGround ? 1 : 0;
    gearAnim += (targetGear - gearAnim) * 0.14;
    gearGroup.scale.y = Math.max(0.18, gearAnim);
    gearGroup.position.y = (1 - gearAnim) * 0.62;
    gearGroup.visible = gearAnim > 0.22;

    const shown = Math.ceil((resources.maxFlares > 0 ? resources.flares / resources.maxFlares : 0) * flareCartridges.length);
    for (let i = 0; i < flareCartridges.length; i++) flareCartridges[i].visible = i < shown;

    tailStrobe.scale.setScalar((time % 1.15) < 0.14 ? 1.85 : 0.75);
    bellyBeacon.scale.setScalar(((time + 0.5) % 1.4) < 0.22 ? 1.6 : 0.7);

    seatBack.visible = !cockpitMode;
    cabinRoof.visible = !cockpitMode;
    mainWing.visible = !cockpitMode;
    extCanopy.visible = !cockpitMode;
    browBar.visible = cockpitMode;
  }

  return { root, body, sync };
}
