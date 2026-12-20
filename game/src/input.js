// Keyboard + mouse input. One shared state object the flight model reads.
export function createInput(canvas, callbacks) {
  const keys = new Set();
  const input = {
    throttleDelta: 0,
    pitchCmd: 0,
    rollCmd: 0,
    mouseSteer: false,
    mouseX: 0, // -1..1 from screen centre
    mouseY: 0,
    anyKeyPressed: false,
  };

  function onKeyDown(event) {
    const code = event.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(code);
    input.anyKeyPressed = true;
    callbacks.onAnyInput();
    if (code === "Space") callbacks.onFlare();
    if (code === "KeyF") callbacks.onFlaps();
    if (code === "KeyG") callbacks.onSkis();
    if (code === "KeyH") callbacks.onHangar();
    if (code === "KeyP") callbacks.onPause();
    if (code === "KeyR") callbacks.onRestart();
    if (code === "KeyM") callbacks.onMute();
    if (code === "Enter") callbacks.onConfirm();
    if (code === "Escape") callbacks.onEscape();
    const digit = code.match(/^Digit([1-9])$/);
    if (digit) callbacks.onDigit(Number(digit[1]));
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseDown(event) {
    input.mouseSteer = true;
    input.anyKeyPressed = true;
    callbacks.onAnyInput();
    updateMouse(event);
  }
  function onMouseUp() {
    input.mouseSteer = false;
  }
  function onMouseMove(event) {
    if (input.mouseSteer) updateMouse(event);
  }
  function updateMouse(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  }
  function onTouchStart(event) {
    input.anyKeyPressed = true;
    callbacks.onAnyInput();
    if (event.touches.length === 1) {
      input.mouseSteer = true;
      updateMouse(event.touches[0]);
    } else if (event.touches.length >= 2) {
      callbacks.onFlare();
    }
  }
  function onTouchMove(event) {
    if (event.touches.length === 1) updateMouse(event.touches[0]);
  }
  function onTouchEnd() {
    input.mouseSteer = false;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);
  window.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("touchstart", onTouchStart, { passive: true });
  canvas.addEventListener("touchmove", onTouchMove, { passive: true });
  canvas.addEventListener("touchend", onTouchEnd);

  // Fold raw keys into the -1..1 commands the flight model consumes.
  input.poll = function poll() {
    let throttle = 0;
    if (keys.has("KeyW") || keys.has("ShiftLeft") || keys.has("ShiftRight")) throttle += 1;
    if (keys.has("KeyS") || keys.has("ControlLeft") || keys.has("ControlRight")) throttle -= 1;
    let pitch = 0;
    if (keys.has("ArrowDown")) pitch += 1; // pull stick back = nose up
    if (keys.has("ArrowUp")) pitch -= 1;
    let roll = 0;
    if (keys.has("ArrowRight") || keys.has("KeyD")) roll += 1;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) roll -= 1;
    if (input.mouseSteer) {
      roll += input.mouseX * 1.15;
      pitch += -input.mouseY * 1.05;
      if (input.mouseY < -0.55) throttle += 0.6; // push mouse up = more power
    }
    input.throttleDelta = Math.max(-1, Math.min(1, throttle));
    input.pitchCmd = Math.max(-1, Math.min(1, pitch));
    input.rollCmd = Math.max(-1, Math.min(1, roll));
    return input;
  };
  return input;
}
