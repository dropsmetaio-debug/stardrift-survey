'use strict';
/* ============================================================================
   STARDRIFT SURVEY — render.js
   Everything the canvas shows, in draw order: parallax starfield and
   nebulae, the survey grid, the radiation zone, twelve hand-drawn site
   portraits, the Meridian Relay, the asteroid belt, the survey beam, the
   particle layer, the ship, the minimap, and the full-screen feedback
   (vignette, radiation wash, impact flash, low-hull heartbeat).
   Animation runs on a wall clock kept here; gameplay state stays in G.
   ========================================================================== */
const FX = { flash: 0, shake: 0 };   // impact feedback, kicked by main.js
let renderClock = 0;                 // seconds, advanced by drawGame's dt
let lastDrawStamp = 0;

function circlePath(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }

function glowDisc(ctx, x, y, r, col, alpha) {
  const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  circlePath(ctx, x, y, r);
  ctx.fill();
  ctx.restore();
}

/* ============================ particles ================================= */
const Particles = {
  list: [],
  clear() { this.list.length = 0; },
  add(p) { if (this.list.length < 420) this.list.push(p); },
  trail(ship) {
    const back = ship.angle + Math.PI;
    for (let i = 0; i < 2; i++) {
      const sp = rand(40, 95);
      this.add({
        x: ship.x + Math.cos(back) * CFG.shipRadius, y: ship.y + Math.sin(back) * CFG.shipRadius,
        vx: Math.cos(back) * sp + rand(-14, 14) + ship.vx * 0.35,
        vy: Math.sin(back) * sp + rand(-14, 14) + ship.vy * 0.35,
        life: 0, max: rand(0.3, 0.55), size: rand(1.8, 3.6),
        col: pick(['255,170,80', '255,215,130', '125,249,255']), drag: 2.2
      });
    }
  },
  sparkle(x, y, r) {
    const a = rand(0, TAU), d = r * rand(0.75, 1.15);
    this.add({
      x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
      vx: rand(-9, 9), vy: rand(-16, -4),
      life: 0, max: rand(0.4, 0.8), size: rand(1.2, 2.6),
      col: pick(['168,255,216', '255,255,255', '125,249,255']), drag: 0.6
    });
  },
  burst(x, y, col) {
    for (let i = 0; i < 30; i++) {
      const a = rand(0, TAU), sp = rand(25, 130);
      this.add({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, max: rand(0.55, 1.15), size: rand(1.6, 3.8), col, drag: 1.4
      });
    }
  },
  dust(cam) {
    this.add({
      x: cam.x + rand(0, CFG.viewW), y: cam.y + rand(0, CFG.viewH),
      vx: rand(-7, 7), vy: rand(-5, 9),
      life: 0, max: rand(2.5, 5), size: rand(0.8, 1.8), col: '200,215,255', drag: 0
    });
  },
  update(dt, cam) {
    if (Math.random() < dt * 9) this.dust(cam);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life += dt;
      if (p.life >= p.max) { this.list.splice(i, 1); continue; }
      const d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  },
  draw(ctx) {
    for (const p of this.list) {
      const k = 1 - p.life / p.max;
      ctx.globalAlpha = k * 0.9;
      ctx.fillStyle = 'rgb(' + p.col + ')';
      circlePath(ctx, p.x, p.y, p.size * (0.5 + k * 0.5));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
};

/* ============================ backdrop ================================== */
function drawStars(ctx, t) {
  for (const L of G.sky.layers) {
    for (const s of L.stars) {
      let x = (s.x - G.cam.x * L.f) % CFG.viewW; if (x < 0) x += CFG.viewW;
      let y = (s.y - G.cam.y * L.f) % CFG.viewH; if (y < 0) y += CFG.viewH;
      ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.6 + s.tw));
      ctx.fillStyle = s.hue === 0 ? '#ffffff' : 'hsl(' + s.hue + ', 90%, 79%)';
      circlePath(ctx, x, y, s.r);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx) {
  for (const n of G.sky.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
    g.addColorStop(0, 'rgba(' + n.col + ',' + n.a + ')');
    g.addColorStop(1, 'rgba(' + n.col + ',0)');
    ctx.fillStyle = g;
    circlePath(ctx, n.x, n.y, n.r);
    ctx.fill();
  }
}

function drawGrid(ctx) {
  const step = 125;
  const x0 = Math.max(0, Math.floor(G.cam.x / step) * step);
  const y0 = Math.max(0, Math.floor(G.cam.y / step) * step);
  ctx.strokeStyle = 'rgba(120,170,255,0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = x0; x <= Math.min(CFG.worldW, G.cam.x + CFG.viewW); x += step) { ctx.moveTo(x, G.cam.y); ctx.lineTo(x, G.cam.y + CFG.viewH); }
  for (let y = y0; y <= Math.min(CFG.worldH, G.cam.y + CFG.viewH); y += step) { ctx.moveTo(G.cam.x, y); ctx.lineTo(G.cam.x + CFG.viewW, y); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,140,230,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, CFG.worldW, CFG.worldH);
}

/* ========================= site portraits =============================== */
/* Each painter receives the context already translated to the site's
   centre, the site (r, c1, c2) and the animation clock. Planet painters
   clip to their disc; the derelict and the crystal field draw freeform. */
function planetBase(ctx, s, top, bottom) {
  const g = ctx.createRadialGradient(-s.r * 0.35, -s.r * 0.4, s.r * 0.15, 0, 0, s.r * 1.05);
  g.addColorStop(0, top);
  g.addColorStop(0.55, s.c1);
  g.addColorStop(1, bottom || s.c2);
  circlePath(ctx, 0, 0, s.r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  circlePath(ctx, 0, 0, s.r);
  ctx.clip();
}

function paintIceWorld(ctx, s, t) {
  planetBase(ctx, s, '#ffffff', '#2c5f9e');
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.4;
  const facets = [[-0.5, -0.3, 0.1, -0.7], [0.1, -0.7, 0.55, -0.1], [-0.6, 0.25, -0.05, -0.05], [-0.05, -0.05, 0.45, 0.4], [0.45, 0.4, 0.1, 0.75], [-0.7, 0.55, -0.2, 0.8]];
  for (const f of facets) {
    ctx.beginPath();
    ctx.moveTo(f[0] * s.r, f[1] * s.r);
    ctx.lineTo(f[2] * s.r, f[3] * s.r);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(190,235,255,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, s.r * 0.42, s.r * 0.62, Math.PI * 1.12, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const a = t * 0.7 + i * 2.1, gx = Math.cos(a) * s.r * 0.55, gy = Math.sin(a * 1.3) * s.r * 0.4;
    ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.2 + i * 1.7));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(gx, gy - 5); ctx.lineTo(gx + 1.6, gy - 1.6); ctx.lineTo(gx + 5, gy); ctx.lineTo(gx + 1.6, gy + 1.6);
    ctx.lineTo(gx, gy + 5); ctx.lineTo(gx - 1.6, gy + 1.6); ctx.lineTo(gx - 5, gy); ctx.lineTo(gx - 1.6, gy - 1.6);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function paintCrystalField(ctx, s, t) {
  const shards = [[0, -0.95, 0.34, 1.25], [-0.55, -0.4, 0.26, 0.95], [0.6, -0.35, 0.28, 1.05], [-0.8, 0.35, 0.2, 0.7], [0.82, 0.4, 0.22, 0.78], [0, 0.55, 0.24, 0.66]];
  for (const sh of shards) {
    const bx = sh[0] * s.r, by = sh[1] * s.r, w = sh[2] * s.r, h = sh[3] * s.r;
    const g = ctx.createLinearGradient(bx - w, by, bx + w, by - h);
    g.addColorStop(0, s.c2);
    g.addColorStop(0.5, s.c1);
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx, by - h);
    ctx.lineTo(bx + w, by);
    ctx.lineTo(bx + w * 0.35, by + s.r * 0.28);
    ctx.lineTo(bx - w * 0.35, by + s.r * 0.28);
    ctx.lineTo(bx - w, by);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(bx, by - h); ctx.lineTo(bx, by + s.r * 0.2); ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const a = t * 0.5 + i * (TAU / 3);
    const mx = Math.cos(a) * s.r * 1.25, my = Math.sin(a) * s.r * 0.5;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(a * 2);
    ctx.fillStyle = s.c1;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function paintGasGiant(ctx, s, t) {
  ctx.save();
  ctx.rotate(Math.sin(t * 0.11) * 0.05);
  ctx.strokeStyle = 'rgba(255,217,160,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, s.r * 1.5, s.r * 0.42, -0.32, Math.PI * 0.95, Math.PI * 1.95); ctx.stroke();
  ctx.strokeStyle = 'rgba(201,111,59,0.5)';
  ctx.beginPath(); ctx.ellipse(0, 0, s.r * 1.66, s.r * 0.5, -0.32, Math.PI * 1.02, Math.PI * 1.9); ctx.stroke();
  ctx.restore();
  planetBase(ctx, s, '#ffe9c4', '#a34d24');
  const bands = ['rgba(201,111,59,0.5)', 'rgba(255,233,196,0.4)', 'rgba(163,77,36,0.42)', 'rgba(255,217,160,0.45)', 'rgba(146,84,44,0.4)', 'rgba(255,233,196,0.32)'];
  bands.forEach((col, i) => {
    const y = -s.r + (i + 0.6) * (s.r * 2 / 6.4);
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let x = -s.r; x <= s.r; x += 6) {
      const yy = y + Math.sin(x * 0.055 + t * 0.7 + i * 1.9) * 3.2;
      if (x === -s.r) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    for (let x = s.r; x >= -s.r; x -= 6) ctx.lineTo(x, y + 7 + Math.sin(x * 0.05 + t * 0.6 + i) * 2.4);
    ctx.closePath(); ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,244,220,0.75)';
  ctx.beginPath(); ctx.ellipse(s.r * 0.28, s.r * 0.3, s.r * 0.26, s.r * 0.13, -0.2, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(201,111,59,0.65)';
  ctx.beginPath(); ctx.ellipse(s.r * 0.28, s.r * 0.3, s.r * 0.16, s.r * 0.075, -0.2, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.rotate(Math.sin(t * 0.11) * 0.05);
  ctx.strokeStyle = 'rgba(255,217,160,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, s.r * 1.5, s.r * 0.42, -0.32, Math.PI * -0.05, Math.PI * 0.95); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,180,110,0.65)';
  ctx.beginPath(); ctx.ellipse(0, 0, s.r * 1.66, s.r * 0.5, -0.32, Math.PI * 0.05, Math.PI * 0.88); ctx.stroke();
  ctx.restore();
}

function paintGardenWorld(ctx, s, t) {
  planetBase(ctx, s, '#d9ffe8', '#2c7a45');
  ctx.fillStyle = 'rgba(47,143,90,0.55)';
  const blobs = [[-0.35, -0.3, 0.34], [0.3, -0.05, 0.42], [-0.1, 0.42, 0.36], [0.48, 0.45, 0.24]];
  for (const b of blobs) { circlePath(ctx, b[0] * s.r, b[1] * s.r, b[2] * s.r); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,199,227,0.85)';
  for (let i = 0; i < 6; i++) {
    const a = i * 1.13 + 0.4;
    circlePath(ctx, Math.cos(a) * s.r * 0.55, Math.sin(a) * s.r * 0.55, 3.2);
    ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 8; i++) {
    const a = t * 0.35 + i * (TAU / 8);
    const px = Math.cos(a) * s.r * 1.38, py = Math.sin(a) * s.r * 1.38;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a + Math.PI / 2 + Math.sin(t * 1.4 + i) * 0.4);
    ctx.fillStyle = i % 2 ? '#ffc7e3' : '#ff9ecb';
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 3.4, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function paintFungalWorld(ctx, s, t) {
  planetBase(ctx, s, '#c9ffe2', '#1f6e4e');
  ctx.fillStyle = 'rgba(20,80,55,0.5)';
  const patches = [[-0.4, 0.2, 0.4], [0.35, -0.35, 0.34], [0.1, 0.5, 0.3]];
  for (const p of patches) { circlePath(ctx, p[0] * s.r, p[1] * s.r, p[2] * s.r); ctx.fill(); }
  const caps = [[-0.42, -0.28, 10], [0.15, -0.5, 8], [0.45, 0.12, 11], [-0.15, 0.28, 8.5], [0.3, 0.55, 7]];
  for (const c of caps) {
    const cx = c[0] * s.r, cy = c[1] * s.r, cr = c[2];
    ctx.fillStyle = '#eafff3';
    ctx.fillRect(cx - 1.6, cy, 3.2, cr * 0.9);
    ctx.fillStyle = s.c1;
    ctx.beginPath(); ctx.arc(cx, cy, cr, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    circlePath(ctx, cx - cr * 0.35, cy - cr * 0.45, 1.7); ctx.fill();
    circlePath(ctx, cx + cr * 0.3, cy - cr * 0.6, 1.3); ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.24 + i * 0.37) % 1;
    const mx = Math.sin(i * 2.7) * s.r * 0.7, my = -ph * s.r * 1.5 + s.r * 0.4;
    ctx.globalAlpha = (1 - ph) * 0.75;
    ctx.fillStyle = '#d8ffe9';
    circlePath(ctx, mx, my, 1.9);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function paintOceanWorld(ctx, s, t) {
  planetBase(ctx, s, '#c4ecff', '#174e8c');
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    const y = -s.r * 0.6 + row * s.r * 0.4;
    ctx.beginPath();
    for (let x = -s.r; x <= s.r; x += 5) {
      const yy = y + Math.sin(x * 0.09 + t * 1.6 + row * 1.8) * 3;
      if (x === -s.r) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(143,216,255,0.6)';
  ctx.beginPath();
  ctx.arc(Math.sin(t * 0.5) * s.r * 0.2, s.r * 0.1, s.r * 0.45, 0.4, 2.2);
  ctx.stroke();
  ctx.restore();
}

function paintSolarYard(ctx, s, t) {
  glowDisc(ctx, 0, 0, s.r * 2.1, 'rgba(255,190,70,0.85)', 0.5 + 0.14 * Math.sin(t * 2.1));
  ctx.save();
  ctx.rotate(t * 0.14);
  ctx.fillStyle = 'rgba(255,214,110,0.5)';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(TAU / 8);
    ctx.beginPath();
    ctx.moveTo(s.r * 1.12, -3.4);
    ctx.lineTo(s.r * 1.62, 0);
    ctx.lineTo(s.r * 1.12, 3.4);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 4; i++) {
    const a = t * 0.22 + i * (TAU / 4) + 0.4;
    const px = Math.cos(a) * s.r * 2.05, py = Math.sin(a) * s.r * 2.05;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = '#22355e';
    ctx.fillRect(-11, -6.5, 22, 13);
    ctx.strokeStyle = '#7df9ff';
    ctx.lineWidth = 1;
    ctx.strokeRect(-11, -6.5, 22, 13);
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.moveTo(0, -6.5); ctx.lineTo(0, 6.5); ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(-s.r * 0.3, -s.r * 0.3, 2, 0, 0, s.r);
  g.addColorStop(0, '#fffbe8');
  g.addColorStop(0.6, s.c1);
  g.addColorStop(1, s.c2);
  circlePath(ctx, 0, 0, s.r);
  ctx.fillStyle = g;
  ctx.fill();
}

function paintMirrorWorld(ctx, s, t) {
  const g = ctx.createRadialGradient(-s.r * 0.4, -s.r * 0.45, s.r * 0.1, 0, 0, s.r * 1.05);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, s.c1);
  g.addColorStop(0.75, '#31435c');
  g.addColorStop(1, '#101b29');
  circlePath(ctx, 0, 0, s.r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  circlePath(ctx, 0, 0, s.r);
  ctx.clip();
  ctx.fillStyle = 'rgba(10,16,28,0.55)';
  ctx.beginPath(); ctx.ellipse(s.r * 0.18, s.r * 0.52, s.r * 0.85, s.r * 0.42, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(-s.r * 0.36, -s.r * 0.42, s.r * 0.3, s.r * 0.13, -0.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(230,242,255,0.4)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(0, s.r * (0.25 + i * 0.22), s.r * (0.5 + i * 0.16), s.r * 0.09, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(230,242,255,0.75)';
  ctx.lineWidth = 1.4;
  circlePath(ctx, 0, 0, s.r);
  ctx.stroke();
}

function paintRuins(ctx, s, t) {
  planetBase(ctx, s, '#f4ead2', '#6e573a');
  ctx.strokeStyle = 'rgba(90,70,45,0.6)';
  ctx.lineWidth = 1.6;
  const cracks = [[-0.6, -0.5, -0.2, -0.1, -0.35, 0.3], [0.55, -0.6, 0.3, -0.15, 0.5, 0.25], [-0.1, 0.55, 0.15, 0.2, 0.4, 0.6]];
  for (const c of cracks) {
    ctx.beginPath();
    ctx.moveTo(c[0] * s.r, c[1] * s.r);
    ctx.lineTo(c[2] * s.r, c[3] * s.r);
    ctx.lineTo(c[4] * s.r, c[5] * s.r);
    ctx.stroke();
  }
  ctx.fillStyle = '#57432c';
  const towers = [[-0.52, -0.98, 9, 26], [-0.18, -1.12, 11, 34], [0.22, -1.04, 8, 28], [0.55, -0.9, 7, 20]];
  for (const tw of towers) ctx.fillRect(tw[0] * s.r, tw[1] * s.r, tw[2], tw[3]);
  ctx.fillStyle = '#c9b489';
  for (const tw of towers) ctx.fillRect(tw[0] * s.r, tw[1] * s.r, tw[2], 3);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(232,220,192,0.4)';
  ctx.setLineDash([3, 9]);
  ctx.lineWidth = 2;
  circlePath(ctx, 0, 0, s.r * 1.45);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const a = -t * 0.3 + i * 2.2;
    ctx.save();
    ctx.translate(Math.cos(a) * s.r * 1.45, Math.sin(a) * s.r * 1.45);
    ctx.rotate(a * 3);
    ctx.fillStyle = '#a68d63';
    ctx.fillRect(-3.4, -2.4, 6.8, 4.8);
    ctx.restore();
  }
}

function paintEmberWorld(ctx, s, t) {
  const pulse = 0.72 + 0.28 * Math.sin(t * 1.8);
  const g = ctx.createRadialGradient(-s.r * 0.3, -s.r * 0.35, s.r * 0.1, 0, 0, s.r * 1.05);
  g.addColorStop(0, '#5a3421');
  g.addColorStop(0.6, '#332016');
  g.addColorStop(1, '#180d08');
  circlePath(ctx, 0, 0, s.r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  circlePath(ctx, 0, 0, s.r);
  ctx.clip();
  const cracks = [
    [[-0.8, -0.2], [-0.4, -0.05], [-0.15, -0.3], [0.2, -0.15], [0.6, -0.3]],
    [[-0.55, 0.45], [-0.2, 0.3], [0.05, 0.5], [0.45, 0.35], [0.8, 0.5]],
    [[-0.1, -0.85], [-0.02, -0.45], [-0.2, -0.05], [-0.05, 0.35], [-0.15, 0.8]],
    [[0.35, -0.75], [0.42, -0.35], [0.3, 0.05], [0.5, 0.45]]
  ];
  for (const line of cracks) {
    ctx.beginPath();
    line.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt[0] * s.r, pt[1] * s.r); else ctx.lineTo(pt[0] * s.r, pt[1] * s.r); });
    ctx.strokeStyle = 'rgba(255,110,30,' + (0.35 * pulse) + ')';
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,196,90,' + (0.95 * pulse) + ')';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.3 + i * 0.29) % 1;
    ctx.globalAlpha = (1 - ph) * 0.9;
    ctx.fillStyle = '#ffb37a';
    circlePath(ctx, Math.sin(i * 3.1) * s.r * 0.6, s.r * 0.5 - ph * s.r * 1.3, 1.8);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function paintDerelict(ctx, s, t) {
  ctx.save();
  ctx.rotate(Math.sin(t * 0.4) * 0.05);
  ctx.strokeStyle = 'rgba(160,175,200,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, s.r * 1.5, 0.5, 2.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, s.r * 1.5, 3.6, 5.6); ctx.stroke();
  ctx.fillStyle = '#46536a';
  ctx.fillRect(-s.r * 1.7, -3, s.r * 3.4, 6);
  ctx.fillStyle = '#5b6b82';
  ctx.fillRect(-s.r * 1.7, -8, 10, 16);
  ctx.fillRect(s.r * 1.7 - 10, -8, 10, 16);
  const hull = ctx.createLinearGradient(0, -s.r, 0, s.r);
  hull.addColorStop(0, '#8b9bb4');
  hull.addColorStop(0.5, '#5b6b82');
  hull.addColorStop(1, '#333f52');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-s.r * 0.9, -s.r * 0.55);
  ctx.lineTo(s.r * 0.9, -s.r * 0.55);
  ctx.lineTo(s.r * 0.55, s.r * 0.6);
  ctx.lineTo(-s.r * 0.55, s.r * 0.6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + i * 0.9));
    ctx.fillRect(-s.r * 0.6 + i * s.r * 0.36, -s.r * 0.18, 4.6, 4.6);
  }
  ctx.globalAlpha = 1;
  const blinkPhase = (t * 0.8) % 2.4;
  const lit = blinkPhase < 0.14 || (blinkPhase > 0.35 && blinkPhase < 0.49) || (blinkPhase > 0.7 && blinkPhase < 1.3);
  if (lit) glowDisc(ctx, 0, -s.r * 1.05, 13, 'rgba(255,90,90,0.9)', 0.85);
  ctx.fillStyle = lit ? '#ff5a5a' : '#7a2e2e';
  circlePath(ctx, 0, -s.r * 1.05, 3.6);
  ctx.fill();
  ctx.strokeStyle = '#5b6b82';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -s.r * 0.55); ctx.lineTo(0, -s.r * 1.02); ctx.stroke();
  ctx.restore();
  const da = t * 0.5 + 2;
  ctx.save();
  ctx.translate(Math.cos(da) * s.r * 1.9, Math.sin(da) * s.r * 0.9);
  ctx.rotate(da * 2.2);
  ctx.fillStyle = '#3c4a61';
  ctx.fillRect(-6, -3.6, 12, 7.2);
  ctx.restore();
}

function paintAuroraWorld(ctx, s, t) {
  planetBase(ctx, s, '#c8ffe9', '#274b9e');
  ctx.fillStyle = 'rgba(64,200,190,0.35)';
  const swirls = [[-0.3, -0.2, 0.4], [0.35, 0.3, 0.46], [-0.05, 0.55, 0.3]];
  for (const w of swirls) { circlePath(ctx, w[0] * s.r, w[1] * s.r, w[2] * s.r); ctx.fill(); }
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const curtains = [
    ['rgba(90,255,170,', -0.9, 0.5], ['rgba(90,220,255,', -0.4, 0.85], ['rgba(190,130,255,', 0.15, 0.6], ['rgba(90,255,200,', 0.6, 0.4]
  ];
  curtains.forEach((c, i) => {
    const sway = Math.sin(t * 0.9 + i * 1.6) * s.r * 0.22;
    ctx.beginPath();
    ctx.moveTo(-s.r * 1.05, s.r * c[1]);
    ctx.bezierCurveTo(-s.r * 0.4, s.r * c[1] - s.r * 0.75 + sway, s.r * 0.35, s.r * c[1] - s.r * 1.05 - sway, s.r * 1.05, s.r * c[1] - s.r * 0.35);
    ctx.lineTo(s.r * 1.05, s.r * c[1] + s.r * 0.3);
    ctx.bezierCurveTo(s.r * 0.3, s.r * c[1] - s.r * 0.4 - sway, -s.r * 0.45, s.r * c[1] - s.r * 0.15 + sway, -s.r * 1.05, s.r * c[1] + s.r * 0.42);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, s.r * c[1] - s.r, 0, s.r * c[1] + s.r * 0.4);
    grad.addColorStop(0, c[0] + '0)');
    grad.addColorStop(0.55, c[0] + (0.34 + 0.12 * Math.sin(t * 1.3 + i * 2.1)) + ')');
    grad.addColorStop(1, c[0] + '0)');
    ctx.fillStyle = grad;
    ctx.fill();
  });
  ctx.restore();
}

const SITE_PAINTERS = {
  ice: paintIceWorld, crystal: paintCrystalField, gasgiant: paintGasGiant,
  garden: paintGardenWorld, fungal: paintFungalWorld, ocean: paintOceanWorld,
  solar: paintSolarYard, mirror: paintMirrorWorld, ruins: paintRuins,
  ember: paintEmberWorld, derelict: paintDerelict, aurora: paintAuroraWorld
};

function drawRadiationZone(ctx, s, t) {
  ctx.save();
  ctx.strokeStyle = 'rgba(120,255,170,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -t * 22;
  circlePath(ctx, s.x, s.y, s.radR);
  ctx.stroke();
  ctx.setLineDash([]);
  const g = ctx.createRadialGradient(s.x, s.y, s.r, s.x, s.y, s.radR);
  g.addColorStop(0, 'rgba(90,255,160,0.10)');
  g.addColorStop(1, 'rgba(90,255,160,0)');
  ctx.fillStyle = g;
  circlePath(ctx, s.x, s.y, s.radR);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,255,200,0.85)';
  ctx.font = '700 11px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('☢ RADIATION — HULL DRAIN', s.x, s.y - s.radR - 10);
  ctx.restore();
}

function drawSite(ctx, s, t) {
  ctx.save();
  ctx.translate(s.x, s.y);
  glowDisc(ctx, 0, 0, s.r * 2.15, s.c1, s.surveyed ? 0.16 : 0.3);
  (SITE_PAINTERS[s.kind] || paintOceanWorld)(ctx, s, t + s.x * 0.01);
  if (s.surveyed) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    circlePath(ctx, 0, 0, s.r + 7);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    circlePath(ctx, s.r * 0.78, -s.r * 0.78, 9);
    ctx.fill();
    ctx.strokeStyle = '#221a05';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(s.r * 0.78 - 4.4, -s.r * 0.78);
    ctx.lineTo(s.r * 0.78 - 1.4, -s.r * 0.78 + 3.4);
    ctx.lineTo(s.r * 0.78 + 4.8, -s.r * 0.78 - 3.8);
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.26 + 0.14 * Math.sin(t * 2 + s.x)) + ')';
    ctx.lineWidth = 1.4;
    circlePath(ctx, 0, 0, s.r + 6);
    ctx.stroke();
  }
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = '700 13.5px Verdana, sans-serif';
  ctx.fillStyle = s.surveyed ? '#ffd166' : '#eaf2ff';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 5;
  ctx.fillText(s.name, s.x, s.y + s.r + 24);
  ctx.font = '10.5px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(180,200,235,0.85)';
  ctx.fillText(s.sub, s.x, s.y + s.r + 39);
  ctx.shadowBlur = 0;
}

/* ============================ starbase ================================== */
function drawStarbase(ctx, t) {
  const B = STARBASE;
  const dockR = B.r + CFG.dockPad;
  ctx.save();
  ctx.strokeStyle = G.docked ? 'rgba(125,249,255,0.9)' : 'rgba(125,249,255,0.3)';
  ctx.lineWidth = G.docked ? 2.4 : 1.4;
  ctx.setLineDash([9, 8]);
  ctx.lineDashOffset = t * 14;
  circlePath(ctx, B.x, B.y, dockR);
  ctx.stroke();
  ctx.setLineDash([]);
  glowDisc(ctx, B.x, B.y, B.r * 2.4, 'rgba(110,180,255,0.8)', 0.3);
  ctx.translate(B.x, B.y);
  ctx.save();
  ctx.rotate(t * 0.22);
  for (let i = 0; i < 3; i++) {
    ctx.rotate(TAU / 3);
    ctx.fillStyle = '#3d5a8f';
    ctx.fillRect(B.r * 0.5, -4.5, B.r * 0.95, 9);
    const pod = ctx.createRadialGradient(B.r * 1.5, 0, 1, B.r * 1.5, 0, 11);
    pod.addColorStop(0, '#cfe6ff');
    pod.addColorStop(1, '#4a6ea8');
    ctx.fillStyle = pod;
    circlePath(ctx, B.r * 1.5, 0, 10.5);
    ctx.fill();
    ctx.fillStyle = (Math.sin(t * 3 + i * 2.1) > 0.3) ? '#7df9ff' : '#1d4e5e';
    circlePath(ctx, B.r * 1.5, 0, 3.4);
    ctx.fill();
  }
  ctx.restore();
  const hub = ctx.createRadialGradient(-9, -11, 3, 0, 0, B.r);
  hub.addColorStop(0, '#eaf4ff');
  hub.addColorStop(0.55, '#7d9cc9');
  hub.addColorStop(1, '#33507e');
  circlePath(ctx, 0, 0, B.r);
  ctx.fillStyle = hub;
  ctx.fill();
  ctx.strokeStyle = 'rgba(230,244,255,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#0d2038';
  circlePath(ctx, 0, 0, B.r * 0.42);
  ctx.fill();
  ctx.fillStyle = '#7df9ff';
  ctx.font = '900 15px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('M', 0, 1);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = '700 13.5px Verdana, sans-serif';
  ctx.fillStyle = '#bfe3ff';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 5;
  ctx.fillText('MERIDIAN RELAY', B.x, B.y + dockR + 22);
  if (G.docked) {
    ctx.font = '700 11px Verdana, sans-serif';
    ctx.fillStyle = '#7df9ff';
    ctx.fillText('— DOCKED · REPAIRS FREE · F TO TRADE —', B.x, B.y + dockR + 39);
  }
  ctx.shadowBlur = 0;
}

/* ====================== asteroids, marker, ship ========================= */
function drawAsteroids(ctx) {
  for (const rock of G.asteroids) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    rock.pts.forEach((p, i) => {
      const px = Math.cos(p.a) * rock.r * p.k, py = Math.sin(p.a) * rock.r * p.k;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    const g = ctx.createRadialGradient(-rock.r * 0.3, -rock.r * 0.3, 2, 0, 0, rock.r * 1.15);
    g.addColorStop(0, '#9a8468');
    g.addColorStop(1, '#4c3d2c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,14,8,0.7)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(30,22,14,0.5)';
    circlePath(ctx, rock.r * 0.25, -rock.r * 0.15, rock.r * 0.2);
    ctx.fill();
    circlePath(ctx, -rock.r * 0.3, rock.r * 0.3, rock.r * 0.14);
    ctx.fill();
    ctx.restore();
  }
}

function drawMarker(ctx, t) {
  if (!G.marker) return;
  const m = G.marker, ship = G.ship;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 7]);
  ctx.lineDashOffset = -t * 26;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(m.x, m.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const p = 1 + 0.18 * Math.sin(t * 4);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  circlePath(ctx, m.x, m.y, 8 * p);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(m.x - 5, m.y - 5); ctx.lineTo(m.x + 5, m.y + 5);
  ctx.moveTo(m.x + 5, m.y - 5); ctx.lineTo(m.x - 5, m.y + 5);
  ctx.stroke();
  ctx.restore();
}

function drawSurveyFx(ctx, t) {
  const s = G.surveyTarget;
  if (!s || G.surveyProgress <= 0) return;
  const ship = G.ship;
  ctx.save();
  const grad = ctx.createLinearGradient(ship.x, ship.y, s.x, s.y);
  grad.addColorStop(0, 'rgba(125,249,255,0.9)');
  grad.addColorStop(1, 'rgba(168,255,216,0.35)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(s.x, s.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([3, 14]);
  ctx.lineDashOffset = -t * 90;
  ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(s.x, s.y); ctx.stroke();
  ctx.setLineDash([]);
  glowDisc(ctx, s.x, s.y, s.r * 1.5, 'rgba(125,249,255,0.8)', 0.3 + 0.2 * Math.sin(t * 6));
  ctx.strokeStyle = 'rgba(160,220,255,0.35)';
  ctx.lineWidth = 5;
  circlePath(ctx, s.x, s.y, s.r + 13);
  ctx.stroke();
  ctx.strokeStyle = '#7df9ff';
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r + 13, -Math.PI / 2, -Math.PI / 2 + G.surveyProgress * TAU);
  ctx.stroke();
  ctx.font = '800 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d8fbff';
  ctx.fillText(Math.floor(G.surveyProgress * 100) + '%', s.x, s.y - s.r - 20);
  ctx.restore();
}

function drawShip(ctx, t) {
  const ship = G.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  if (G.hitInvuln > 0 && Math.sin(t * 34) > 0) ctx.globalAlpha = 0.45;
  ctx.rotate(ship.angle);
  if (G.thrusting) {
    const flick = 11 + Math.random() * 9;
    const flame = ctx.createLinearGradient(-CFG.shipRadius, 0, -CFG.shipRadius - flick - 8, 0);
    flame.addColorStop(0, 'rgba(255,240,190,0.95)');
    flame.addColorStop(0.4, 'rgba(255,150,60,0.8)');
    flame.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-CFG.shipRadius + 2, -4.6);
    ctx.lineTo(-CFG.shipRadius - flick - 8, 0);
    ctx.lineTo(-CFG.shipRadius + 2, 4.6);
    ctx.closePath(); ctx.fill();
    glowDisc(ctx, -CFG.shipRadius - 5, 0, 17, 'rgba(255,150,60,0.75)', 0.5);
  }
  const hull = ctx.createLinearGradient(0, -10, 0, 10);
  hull.addColorStop(0, '#fdfdff');
  hull.addColorStop(0.5, '#aebfe0');
  hull.addColorStop(1, '#5f759e');
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-4, -5.2);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-8.5, -2.6);
  ctx.lineTo(-8.5, 2.6);
  ctx.lineTo(-12, 11);
  ctx.lineTo(-4, 5.2);
  ctx.closePath();
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,24,48,0.85)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ff9ecb';
  ctx.beginPath();
  ctx.moveTo(-11.4, -10.4); ctx.lineTo(-4.5, -5); ctx.lineTo(-8.2, -2.8); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-11.4, 10.4); ctx.lineTo(-4.5, 5); ctx.lineTo(-8.2, 2.8); ctx.closePath(); ctx.fill();
  const canopy = ctx.createRadialGradient(6.5, -1.5, 0.6, 5.5, 0, 5.6);
  canopy.addColorStop(0, '#eafcff');
  canopy.addColorStop(1, '#2aa7bd');
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.ellipse(5.5, 0, 5.6, 3.4, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

/* ============================= minimap ================================== */
function drawMinimap(ctx) {
  const w = 184, h = 128, x = CFG.viewW - w - 12, y = CFG.viewH - h - 12;
  const sx = w / CFG.worldW, sy = h / CFG.worldH;
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,26,0.8)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(110,160,240,0.55)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x, y, w, h);
  for (const s of G.sites) {
    if (s.radR) {
      ctx.strokeStyle = 'rgba(120,255,170,0.4)';
      ctx.lineWidth = 1;
      circlePath(ctx, x + s.x * sx, y + s.y * sy, s.radR * sx);
      ctx.stroke();
    }
    ctx.fillStyle = s.surveyed ? '#ffd166' : s.c1;
    circlePath(ctx, x + s.x * sx, y + s.y * sy, s.surveyed ? 3.2 : 2.6);
    ctx.fill();
  }
  ctx.fillStyle = '#7df9ff';
  ctx.save();
  ctx.translate(x + STARBASE.x * sx, y + STARBASE.y * sy);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  circlePath(ctx, x + G.ship.x * sx, y + G.ship.y * sy, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(x + G.ship.x * sx, y + G.ship.y * sy);
  ctx.lineTo(x + (G.ship.x + Math.cos(G.ship.angle) * 26) * sx, y + (G.ship.y + Math.sin(G.ship.angle) * 26) * sy);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.strokeRect(x + G.cam.x * sx, y + G.cam.y * sy, CFG.viewW * sx, CFG.viewH * sy);
  ctx.font = '700 9px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(170,195,240,0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 6, y + 13);
  ctx.restore();
}

/* ============================= feedback ================================= */
function drawFeedback(ctx, t) {
  const vg = ctx.createRadialGradient(CFG.viewW / 2, CFG.viewH / 2, CFG.viewH * 0.42, CFG.viewW / 2, CFG.viewH / 2, CFG.viewH * 0.86);
  vg.addColorStop(0, 'rgba(2,3,10,0)');
  vg.addColorStop(1, 'rgba(2,3,10,0.44)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  if (G.insideRadiation && G.mode === 'playing') {
    const wash = ctx.createRadialGradient(CFG.viewW / 2, CFG.viewH / 2, CFG.viewH * 0.3, CFG.viewW / 2, CFG.viewH / 2, CFG.viewH * 0.8);
    wash.addColorStop(0, 'rgba(80,255,160,0)');
    wash.addColorStop(1, 'rgba(80,255,160,' + (0.13 + 0.05 * Math.sin(t * 7)) + ')');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  }
  if (G.hull < 30 && G.mode === 'playing') {
    const thump = Math.pow(Math.max(0, Math.sin(t * 4.6)), 8);
    const a = (1 - G.hull / 30) * (0.1 + 0.24 * thump);
    const hg = ctx.createRadialGradient(CFG.viewW / 2, CFG.viewH / 2, CFG.viewH * 0.34, CFG.viewW / 2, CFG.viewH / 2, CFG.viewH * 0.82);
    hg.addColorStop(0, 'rgba(255,40,60,0)');
    hg.addColorStop(1, 'rgba(255,40,60,' + a + ')');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  }
  if (FX.flash > 0.01) {
    ctx.fillStyle = 'rgba(255,45,60,' + (FX.flash * 0.3) + ')';
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  }
}

/* ============================ the frame ================================= */
function drawGame(ctx) {
  const stamp = performance.now() / 1000;
  const dt = Math.min(0.05, lastDrawStamp ? stamp - lastDrawStamp : 0.016);
  lastDrawStamp = stamp;
  renderClock += dt;
  const t = renderClock;
  FX.flash = Math.max(0, FX.flash - dt * 2.1);
  FX.shake = Math.max(0, FX.shake - dt * 2.6);

  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  drawStars(ctx, t);

  ctx.save();
  const shX = FX.shake > 0 ? rand(-1, 1) * FX.shake * 8 : 0;
  const shY = FX.shake > 0 ? rand(-1, 1) * FX.shake * 8 : 0;
  ctx.translate(-G.cam.x + shX, -G.cam.y + shY);
  drawNebulae(ctx);
  drawGrid(ctx);
  for (const s of G.sites) if (s.radR) drawRadiationZone(ctx, s, t);
  for (const s of G.sites) drawSite(ctx, s, t);
  drawStarbase(ctx, t);
  drawAsteroids(ctx);
  drawMarker(ctx, t);
  drawSurveyFx(ctx, t);
  Particles.draw(ctx);
  drawShip(ctx, t);
  ctx.restore();

  drawMinimap(ctx);
  drawFeedback(ctx, t);
}
