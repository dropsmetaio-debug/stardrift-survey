'use strict';
/* ============================================================================
   STARDRIFT SURVEY — input.js
   Keyboard + mouse state. The first gesture of a session (key or click) is
   reported to the main loop so the title screen can launch from it.
   ========================================================================== */
const Input = {
  keys: Object.create(null),       // live key state by e.code
  mouseWX: 0, mouseWY: 0,          // last click position, world coordinates
  init(canvas, cam, onFirstGesture) {
    window.addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) onFirstGesture(e.code);
      this.keys[e.code] = true;
    });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });
    canvas.addEventListener('mousedown', e => {
      const rect = canvas.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
      const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
      this.mouseWX = sx + cam.x; this.mouseWY = sy + cam.y;
      onFirstGesture('MouseClick', this.mouseWX, this.mouseWY);
    });
  },
  down(...codes) { return codes.some(c => this.keys[c]); },
  thrustVector() {
    let x = 0, y = 0;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.down('KeyW', 'ArrowUp')) y -= 1;
    if (this.down('KeyS', 'ArrowDown')) y += 1;
    if (x && y) { const inv = Math.SQRT1_2; x *= inv; y *= inv; }
    return { x, y };
  },
  surveying() { return this.down('KeyE', 'Space'); }
};
