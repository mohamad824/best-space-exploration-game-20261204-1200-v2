// Keyboard + mouse input, shared by every mode.
export const input = {
  keys: new Set(),
  pressed: new Set(),
  mouseX: 0, mouseY: 0,
  mouseDown: false,
  mouseClicked: false,
  dragging: false,
  draggingMoved: false,
  downX: 0, downY: 0,
  dragDX: 0, dragDY: 0,
  wheel: 0,
  anyGesture: false,
};

export function initInput(onGesture) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (!input.keys.has(k)) input.pressed.add(k);
    input.keys.add(k);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    gesture(onGesture);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));
  window.addEventListener('mousemove', (e) => {
    input.mouseX = e.clientX; input.mouseY = e.clientY;
    if (input.dragging) {
      input.dragDX += e.movementX || 0;
      input.dragDY += e.movementY || 0;
      if (Math.hypot(e.clientX - input.downX, e.clientY - input.downY) > 6) input.draggingMoved = true;
    }
  });
  window.addEventListener('mousedown', (e) => {
    input.mouseDown = true; input.dragging = true; input.mouseClicked = true;
    input.draggingMoved = false;
    input.downX = e.clientX; input.downY = e.clientY;
    input.mouseX = e.clientX; input.mouseY = e.clientY;
    gesture(onGesture);
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; input.dragging = false; });
  window.addEventListener('wheel', (e) => { input.wheel += Math.sign(e.deltaY); }, { passive: true });
}

function gesture(onGesture) {
  if (!input.anyGesture) { input.anyGesture = true; if (onGesture) onGesture(); }
}

export function keyDown(...names) {
  for (const n of names) if (input.keys.has(n)) return true;
  return false;
}
export function keyPressed(...names) {
  for (const n of names) if (input.pressed.has(n)) return true;
  return false;
}
export function endFrame() {
  input.pressed.clear();
  input.mouseClicked = false;
  input.dragDX = 0; input.dragDY = 0; input.wheel = 0;
}
export function thrustVector() {
  let x = 0, z = 0;
  if (keyDown('w', 'arrowup')) z -= 1;
  if (keyDown('s', 'arrowdown')) z += 1;
  if (keyDown('a', 'arrowleft')) x -= 1;
  if (keyDown('d', 'arrowright')) x += 1;
  const len = Math.hypot(x, z) || 1;
  return { x: x / len, z: z / len, active: x !== 0 || z !== 0 };
}
