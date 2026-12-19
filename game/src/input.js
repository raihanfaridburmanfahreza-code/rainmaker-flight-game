// input.js — Keyboard and mouse flight controls for pitch, roll, yaw, throttle, flares, flaps, gear, and camera.

export function createInputController(canvas) {
  const keys = new Set();
  const state = {
    pitch: 0, roll: 0, yaw: 0, throttleUp: false, throttleDown: false, throttlePreset: null,
    brakes: false, fireQueued: false, toggleCameraQueued: false, toggleFlapsQueued: false,
    toggleGearQueued: false, toggleAtlasQueued: false, togglePauseQueued: false, reflyQueued: false,
    mouseActive: false, mousePitch: 0, mouseRoll: 0, wheelThrottleDelta: 0,
  };

  function onKeyDown(e) {
    const c = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(c)) e.preventDefault();
    if (!keys.has(c)) {
      if (c === 'Space') state.fireQueued = true;
      if (c === 'KeyC') state.toggleCameraQueued = true;
      if (c === 'KeyF') state.toggleFlapsQueued = true;
      if (c === 'KeyG') state.toggleGearQueued = true;
      if (c === 'KeyM' || c === 'Tab') state.toggleAtlasQueued = true;
      if (c === 'KeyP' || c === 'Escape') state.togglePauseQueued = true;
      if (c === 'KeyR') state.reflyQueued = true;
      if (c === 'Digit1') state.throttlePreset = 0.0;
      if (c === 'Digit2') state.throttlePreset = 0.27;
      if (c === 'Digit3') state.throttlePreset = 0.72;
      if (c === 'Digit4') state.throttlePreset = 1.0;
    }
    keys.add(c);
  }
  const onKeyUp = (e) => keys.delete(e.code);
  const onMouseDown = (e) => {
    if (e.target !== canvas) return;
    if (e.button === 0) state.fireQueued = true;
    else if (e.button === 2) state.mouseActive = true;
  };
  const onMouseUp = (e) => {
    if (e.button === 2) { state.mouseActive = false; state.mousePitch = 0; state.mouseRoll = 0; }
  };
  const onMouseMove = (e) => {
    if (!state.mouseActive) return;
    const r = canvas.getBoundingClientRect();
    state.mouseRoll = Math.max(-1, Math.min(1, (((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1) * 1.4));
    state.mousePitch = Math.max(-1, Math.min(1, (((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1) * 1.3));
  };
  const onWheel = (e) => {
    if (e.target !== canvas) return;
    e.preventDefault();
    state.wheelThrottleDelta += e.deltaY < 0 ? 0.08 : -0.08;
  };
  const onContext = (e) => { if (e.target === canvas) e.preventDefault(); };
  const onBlur = () => { keys.clear(); state.mouseActive = false; state.mousePitch = 0; state.mouseRoll = 0; };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('contextmenu', onContext);
  window.addEventListener('blur', onBlur);

  function sample(currentThrottle) {
    const pitchUp = keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0;
    const pitchDown = keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0;
    const rollRight = keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0;
    const rollLeft = keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0;
    state.pitch = Math.max(-1, Math.min(1, pitchUp - pitchDown + (state.mouseActive ? state.mousePitch : 0)));
    state.roll = Math.max(-1, Math.min(1, rollRight - rollLeft + (state.mouseActive ? state.mouseRoll : 0)));
    state.yaw = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);
    state.throttleUp = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal');
    state.throttleDown = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus');
    state.brakes = keys.has('KeyB');

    let throttlePreset = state.throttlePreset;
    if (state.wheelThrottleDelta !== 0) {
      throttlePreset = Math.max(0, Math.min(1, currentThrottle + state.wheelThrottleDelta));
      state.wheelThrottleDelta = 0;
    }
    state.throttlePreset = null;

    const actions = {
      fire: state.fireQueued, toggleCamera: state.toggleCameraQueued, toggleFlaps: state.toggleFlapsQueued,
      toggleGear: state.toggleGearQueued, toggleAtlas: state.toggleAtlasQueued,
      togglePause: state.togglePauseQueued, refly: state.reflyQueued,
    };
    state.fireQueued = state.toggleCameraQueued = state.toggleFlapsQueued = state.toggleGearQueued = false;
    state.toggleAtlasQueued = state.togglePauseQueued = state.reflyQueued = false;
    return { pitch: state.pitch, roll: state.roll, yaw: state.yaw, throttleUp: state.throttleUp, throttleDown: state.throttleDown, throttlePreset, brakes: state.brakes, actions };
  }

  return { sample };
}
