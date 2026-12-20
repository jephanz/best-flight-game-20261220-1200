// input.js — keyboard + mouse flight controls and one-shot action keys.
export function createInput(canvas, onAction) {
  const keys = new Set();
  const input = { pitch: 0, roll: 0, yaw: 0, throttle: 0, mouseSteer: null };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) {
      if (k === ' ') onAction('action');
      if (k === 'f') onAction('flaps');
      if (k === 'g') onAction('skis');
      if (k === 'h' || k === 'tab') { e.preventDefault(); onAction('hangar'); }
      if (k === 'm') onAction('sound');
      if (k === 'p') onAction('pause');
      if (k === 'r') onAction('restart');
      if (k === 'enter') onAction('confirm');
      if (k === 'escape') onAction('escape');
      if (['1', '2', '3', '4'].includes(k)) onAction('digit', k);
      if (k.startsWith('arrow')) onAction(k);
    }
    keys.add(k);
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  // Mouse: hold and drag to steer (offset from press point = stick), wheel = throttle.
  let press = null;
  canvas.addEventListener('pointerdown', (e) => {
    press = { x: e.clientX, y: e.clientY };
    onAction('click', e);
  });
  window.addEventListener('pointermove', (e) => {
    if (press) input.mouseSteer = { dx: (e.clientX - press.x) / 160, dy: (e.clientY - press.y) / 160 };
  });
  window.addEventListener('pointerup', () => { press = null; input.mouseSteer = null; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    onAction('wheel', e.deltaY < 0 ? 0.06 : -0.06);
  }, { passive: false });

  // Fold held keys + mouse drag into one control vector each frame.
  input.read = () => {
    const has = (...ks) => ks.some((k) => keys.has(k));
    input.pitch = (has('arrowup', 'w') ? 1 : 0) - (has('arrowdown', 's') ? 1 : 0);
    input.roll = (has('arrowright', 'd') ? 1 : 0) - (has('arrowleft', 'a') ? 1 : 0);
    input.yaw = (has('e') ? 1 : 0) - (has('q') ? 1 : 0);
    input.throttle = (has('shift') ? 1 : 0) - (has('control', 'c') ? 1 : 0);
    if (input.mouseSteer) {
      input.roll += Math.max(-1, Math.min(1, input.mouseSteer.dx));
      input.pitch += Math.max(-1, Math.min(1, -input.mouseSteer.dy));
    }
    return input;
  };
  input.brakeHeld = () => keys.has('b');
  input.keyHeld = (k) => keys.has(k);
  return input;
}
