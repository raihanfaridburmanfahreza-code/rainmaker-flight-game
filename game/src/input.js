// input.js — Keyboard & mouse flight controls for pitch, roll, yaw, throttle, flares, flaps, gear, and camera.

export function createInputController(canvas) {
  const keys = new Set(), q = { fire: false, cam: false, flap: false, gear: false, atlas: false, pause: false, refly: false };
  let preset = null, mAct = false, mP = 0, mR = 0, wDelta = 0;

  const mapKey = { Space: 'fire', KeyC: 'cam', KeyF: 'flap', KeyG: 'gear', KeyM: 'atlas', Tab: 'atlas', KeyP: 'pause', Escape: 'pause', KeyR: 'refly' };
  const presets = { Digit1: 0, Digit2: 0.27, Digit3: 0.72, Digit4: 1 };

  window.addEventListener('keydown', (e) => {
    const c = e.code;
    if (c === 'Space' || c === 'Tab' || c.startsWith('Arrow')) e.preventDefault();
    if (!keys.has(c)) {
      if (mapKey[c]) q[mapKey[c]] = true;
      if (c in presets) preset = presets[c];
    }
    keys.add(c);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('mousedown', (e) => { if (e.target === canvas) { if (e.button === 0) q.fire = true; else if (e.button === 2) mAct = true; } });
  window.addEventListener('mouseup', (e) => { if (e.button === 2) { mAct = false; mP = mR = 0; } });
  window.addEventListener('mousemove', (e) => {
    if (!mAct) return;
    const r = canvas.getBoundingClientRect();
    mR = Math.max(-1, Math.min(1, (((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1) * 1.4));
    mP = Math.max(-1, Math.min(1, (((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1) * 1.3));
  });
  window.addEventListener('wheel', (e) => { if (e.target === canvas) { e.preventDefault(); wDelta += e.deltaY < 0 ? 0.08 : -0.08; } }, { passive: false });
  window.addEventListener('contextmenu', (e) => { if (e.target === canvas) e.preventDefault(); });
  window.addEventListener('blur', () => { keys.clear(); mAct = false; mP = mR = 0; });

  function sample(thr) {
    const has = (k) => keys.has(k);
    const pitch = Math.max(-1, Math.min(1, (has('KeyS') || has('ArrowDown') ? 1 : 0) - (has('KeyW') || has('ArrowUp') ? 1 : 0) + (mAct ? mP : 0)));
    const roll = Math.max(-1, Math.min(1, (has('KeyD') || has('ArrowRight') ? 1 : 0) - (has('KeyA') || has('ArrowLeft') ? 1 : 0) + (mAct ? mR : 0)));
    const yaw = (has('KeyE') ? 1 : 0) - (has('KeyQ') ? 1 : 0);
    let throttlePreset = preset;
    if (wDelta !== 0) { throttlePreset = Math.max(0, Math.min(1, thr + wDelta)); wDelta = 0; }
    preset = null;
    const actions = { fire: q.fire, toggleCamera: q.cam, toggleFlaps: q.flap, toggleGear: q.gear, toggleAtlas: q.atlas, togglePause: q.pause, refly: q.refly };
    q.fire = q.cam = q.flap = q.gear = q.atlas = q.pause = q.refly = false;
    return { pitch, roll, yaw, throttleUp: has('ShiftLeft') || has('ShiftRight') || has('Equal'), throttleDown: has('ControlLeft') || has('ControlRight') || has('Minus'), throttlePreset, brakes: has('KeyB'), actions };
  }
  return { sample };
}
