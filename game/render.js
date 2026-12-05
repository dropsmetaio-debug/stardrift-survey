'use strict';
/* ============================================================================
   STARDRIFT SURVEY — render.js
   Canvas drawing: background, sites, starbase, asteroids, ship, minimap.
   One painter per site type — each site must read differently at a glance.
   ========================================================================== */
const canvas = el('gameCanvas');
const ctx = canvas.getContext('2d');

function drawBackground(t) {
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  /* nebulae drift at half camera speed */
  for (const n of G.sky.nebulae) {
    const x = n.x - G.cam.x * 0.45, y = n.y - G.cam.y * 0.45;
    if (x < -n.r || y < -n.r || x > CFG.viewW + n.r || y > CFG.viewH + n.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, n.r);
    g.addColorStop(0, 'rgba(' + n.col + ',' + n.a + ')');
    g.addColorStop(1, 'rgba(' + n.col + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - n.r, y - n.r, n.r * 2, n.r * 2);
  }
  /* parallax star layers (tiled wrap) */
  for (const L of G.sky.layers) {
    for (const st of L.stars) {
      let x = (st.x - G.cam.x * L.f) % CFG.viewW; if (x < 0) x += CFG.viewW;
      let y = (st.y - G.cam.y * L.f) % CFG.viewH; if (y < 0) y += CFG.viewH;
      const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + st.tw);
      ctx.globalAlpha = tw;
      ctx.fillStyle = st.hue === 0 ? '#ffffff' : 'hsl(' + st.hue + ',85%,82%)';
      ctx.beginPath(); ctx.arc(x, y, st.r, 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  /* sector border */
  ctx.strokeStyle = 'rgba(90,130,220,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-G.cam.x, -G.cam.y, CFG.worldW, CFG.worldH);
}

function glowCircle(x, y, r, rgba) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function label(x, y, text, color) {
  ctx.font = '600 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = color || 'rgba(190,214,255,0.9)';
  ctx.fillText(text, x, y);
}

function surveyedMark(x, y, r) {
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, r + 9, 0, TAU); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 6, y - r - 24); ctx.lineTo(x - 1.5, y - r - 18.5); ctx.lineTo(x + 7, y - r - 27);
  ctx.stroke();
}

const SitePainters = {
  ice(x, y, r, t) {
    glowCircle(x, y, r * 2.1, 'rgba(140,200,255,0.20)');
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r);
    g.addColorStop(0, '#eaf7ff'); g.addColorStop(0.6, '#9fd4f5'); g.addColorStop(1, '#4a86c5');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.72, r * 0.55, r * 0.26, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0.4, 2.2); ctx.stroke();
  },
  ocean(x, y, r, t) {
    glowCircle(x, y, r * 2.1, 'rgba(60,140,255,0.20)');
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
    g.addColorStop(0, '#7dd3fc'); g.addColorStop(0.55, '#2563eb'); g.addColorStop(1, '#172f7a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(165,243,252,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x, y, r * (0.35 + i * 0.22), t * 0.25 + i * 1.4, t * 0.25 + i * 1.4 + 1.5);
      ctx.stroke();
    }
  },
  ember(x, y, r, t) {
    glowCircle(x, y, r * 2.3, 'rgba(255,110,40,0.24)');
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, '#fbbf24'); g.addColorStop(0.45, '#ea580c'); g.addColorStop(1, '#7c2d12');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,130,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.7, y + r * 0.15); ctx.lineTo(x - r * 0.2, y - r * 0.1); ctx.lineTo(x + r * 0.25, y + r * 0.2); ctx.lineTo(x + r * 0.7, y - r * 0.05);
    ctx.moveTo(x - r * 0.4, y + r * 0.55); ctx.lineTo(x + r * 0.05, y + r * 0.3); ctx.lineTo(x + r * 0.5, y + r * 0.55);
    ctx.stroke();
  },
  crystal(x, y, r, t) {
    glowCircle(x, y, r * 2.2, 'rgba(120,240,255,0.22)');
    const shards = [[0, -0.95, 0.34, 1.15], [-0.62, 0.3, 0.26, 0.8], [0.6, 0.34, 0.28, 0.9], [0.1, 0.55, 0.2, 0.6], [-0.15, -0.4, 0.18, 0.55]];
    for (const [ox, oy, w, h] of shards) {
      const cx = x + ox * r, cy = y + oy * r, pulse = 1 + 0.05 * Math.sin(t * 2 + ox * 5);
      ctx.save(); ctx.translate(cx, cy); ctx.scale(pulse, pulse);
      const g = ctx.createLinearGradient(0, -r * h, 0, r * h * 0.4);
      g.addColorStop(0, '#d9fbff'); g.addColorStop(0.5, '#67e8f9'); g.addColorStop(1, '#0e7490');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -r * h); ctx.lineTo(r * w, 0); ctx.lineTo(0, r * h * 0.4); ctx.lineTo(-r * w, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  },
  ruins(x, y, r, t) {
    glowCircle(x, y, r * 2, 'rgba(220,180,90,0.16)');
    ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y, r * 0.92, 0.5, 2.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.92, 3.4, 5.3); ctx.stroke();
    ctx.fillStyle = '#78716c';
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d6c48a';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.4;
      ctx.fillRect(x + Math.cos(a) * r * 0.72 - 2.5, y + Math.sin(a) * r * 0.72 - 7, 5, 14);
    }
    ctx.fillStyle = '#f5d67b';
    ctx.beginPath(); ctx.arc(x, y, 3.5 + Math.sin(t * 3) * 0.8, 0, TAU); ctx.fill();
  },
  gas(x, y, r, t) {
    glowCircle(x, y, r * 2, 'rgba(200,160,255,0.16)');
    const bands = ['#c4b5fd', '#a78bfa', '#f0abfc', '#8b7fd9', '#ddd0ff', '#9a86e0'];
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    bands.forEach((c, i) => {
      ctx.fillStyle = c;
      const by = y - r + (i / bands.length) * r * 2;
      ctx.fillRect(x - r, by + Math.sin(t * 0.6 + i * 2) * 2.5, r * 2, r * 2 / bands.length + 1);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.22, r * 0.1, -0.3, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(230,220,255,0.65)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.35, r * 0.34, -0.42, 0, TAU); ctx.stroke();
  },
  fungal(x, y, r, t) {
    glowCircle(x, y, r * 2.1, 'rgba(90,255,160,0.16)');
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
    g.addColorStop(0, '#86efac'); g.addColorStop(0.6, '#16a34a'); g.addColorStop(1, '#14532d');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(216,180,254,0.8)';
    const dots = [[-0.4, -0.2, 5], [0.25, -0.45, 4], [0.45, 0.3, 6], [-0.15, 0.45, 4], [0.05, 0.05, 3]];
    for (const [ox, oy, dr] of dots) { ctx.beginPath(); ctx.arc(x + ox * r, y + oy * r, dr, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(240,253,244,0.5)';
    for (let i = 0; i < 6; i++) {
      const px = x + Math.cos(t * 0.7 + i * 1.7) * r * (0.5 + 0.14 * Math.sin(t + i));
      const py = y - r * 0.4 - ((t * 14 + i * 23) % 46);
      ctx.beginPath(); ctx.arc(px, py, 1.6, 0, TAU); ctx.fill();
    }
  },
  derelict(x, y, r, t) {
    glowCircle(x, y, r * 2, 'rgba(160,180,220,0.14)');
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.22) * 0.35);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-r * 0.95, -6, r * 1.9, 12);
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(-9, -r * 0.62, 18, r * 1.24);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-r * 0.95, -16, 14, 8); ctx.fillRect(r * 0.95 - 14, 8, 14, 8);
    ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
    if (Math.sin(t * 2.4) > 0.55) { ctx.fillStyle = '#f87171'; ctx.beginPath(); ctx.arc(0, -r * 0.62, 3.4, 0, TAU); ctx.fill(); }
    ctx.restore();
  },
  aurora(x, y, r, t) {
    /* radiation zone first, so the planet sits inside its own warning ring */
    const zr = 165;
    ctx.strokeStyle = 'rgba(244,114,182,' + (0.35 + 0.18 * Math.sin(t * 2.2)) + ')';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(x, y, zr, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    glowCircle(x, y, zr, 'rgba(240,80,180,0.05)');
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
    g.addColorStop(0, '#99f6e4'); g.addColorStop(0.6, '#0d9488'); g.addColorStop(1, '#3b0764');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = 'rgba(167,243,208,' + (0.5 - i * 0.13) + ')';
      ctx.lineWidth = 3.5 - i * 0.8;
      ctx.beginPath();
      ctx.arc(x, y - r * 0.25, r * (0.75 + i * 0.28), Math.PI * (1.08 + i * 0.06), Math.PI * (1.85 - i * 0.04));
      ctx.stroke();
    }
  }
};

function drawSite(site, t) {
  const x = site.x - G.cam.x, y = site.y - G.cam.y;
  if (x < -220 || y < -220 || x > CFG.viewW + 220 || y > CFG.viewH + 220) return;
  ctx.save();
  if (site.surveyed) ctx.globalAlpha = 0.82;
  SitePainters[site.type](x, y, site.r, t);
  ctx.restore();
  if (site.surveyed) surveyedMark(x, y, site.r);
  label(x, y + site.r + 18, site.name.toUpperCase(), site.surveyed ? 'rgba(110,231,183,0.85)' : 'rgba(190,214,255,0.9)');
  /* survey progress ring */
  if (G.surveyTarget === site && G.surveyProgress > 0) {
    ctx.strokeStyle = 'rgba(125,211,252,0.35)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y, site.r + 16, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(x, y, site.r + 16, -Math.PI / 2, -Math.PI / 2 + G.surveyProgress * TAU); ctx.stroke();
  }
}

function drawStarbase(t) {
  const x = STARBASE.x - G.cam.x, y = STARBASE.y - G.cam.y;
  glowCircle(x, y, 120, 'rgba(80,200,255,0.13)');
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(125,211,252,0.7)'; ctx.lineWidth = 2;
  ctx.setLineDash([6, 7]);
  ctx.beginPath(); ctx.arc(0, 0, CFG.dockRange, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(t * 0.15);
  ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(Math.cos(a) * 30 - 4, Math.sin(a) * 30 - 4, 8, 8);
  }
  ctx.rotate(-t * 0.15);
  const g = ctx.createRadialGradient(-6, -6, 2, 0, 0, 20);
  g.addColorStop(0, '#e0f2fe'); g.addColorStop(1, '#0369a1');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.fill();
  if (Math.sin(t * 3.2) > 0.4) { ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -24, 3.4, 0, TAU); ctx.fill(); }
  ctx.restore();
  label(x, y + 52, STARBASE.name.toUpperCase() + ' · STARBASE', '#7dd3fc');
}

function drawAsteroids() {
  for (const rock of G.asteroids) {
    const x = rock.cx - G.cam.x, y = rock.cy - G.cam.y;
    if (x < -50 || y < -50 || x > CFG.viewW + 50 || y > CFG.viewH + 50) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rock.rot);
    const g = ctx.createRadialGradient(-rock.r * 0.3, -rock.r * 0.3, 2, 0, 0, rock.r);
    g.addColorStop(0, '#a89a86'); g.addColorStop(1, '#57504a');
    ctx.fillStyle = g;
    ctx.beginPath();
    rock.pts.forEach((p, i) => {
      const px = Math.cos(p.a) * rock.r * p.k, py = Math.sin(p.a) * rock.r * p.k;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    });
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.arc(rock.r * 0.25, rock.r * 0.15, rock.r * 0.28, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawMarker(t) {
  if (!G.marker) return;
  const s = G.ship;
  const mx = G.marker.x - G.cam.x, my = G.marker.y - G.cam.y;
  const sx = s.x - G.cam.x, sy = s.y - G.cam.y;
  ctx.strokeStyle = 'rgba(251,191,36,0.5)';
  ctx.lineWidth = 1.5; ctx.setLineDash([7, 7]);
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(mx, my); ctx.stroke();
  ctx.setLineDash([]);
  const p = 5 + Math.sin(t * 5) * 1.6;
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mx - p, my - p); ctx.lineTo(mx + p, my + p);
  ctx.moveTo(mx + p, my - p); ctx.lineTo(mx - p, my + p);
  ctx.stroke();
}

function drawShip(t) {
  const s = G.ship;
  const x = s.x - G.cam.x, y = s.y - G.cam.y;
  ctx.save(); ctx.translate(x, y); ctx.rotate(s.angle);
  if (G.thrusting) {
    const flame = 13 + Math.random() * 9;
    const fg = ctx.createLinearGradient(-11, 0, -11 - flame, 0);
    fg.addColorStop(0, 'rgba(255,200,90,0.95)'); fg.addColorStop(0.5, 'rgba(255,120,40,0.7)'); fg.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-11, -4.5); ctx.lineTo(-11 - flame, 0); ctx.lineTo(-11, 4.5);
    ctx.closePath(); ctx.fill();
    glowCircle(-14, 0, 26, 'rgba(255,140,50,0.20)');
  }
  const blink = G.hitInvuln > 0 && Math.sin(t * 34) > 0;
  const hg = ctx.createLinearGradient(0, -11, 0, 11);
  hg.addColorStop(0, blink ? '#fecdd3' : '#dbeafe');
  hg.addColorStop(0.5, blink ? '#f43f5e' : '#7ea6d8');
  hg.addColorStop(1, blink ? '#881337' : '#2c4a73');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-6, -5); ctx.lineTo(-13, -12); ctx.lineTo(-9, 0); ctx.lineTo(-13, 12); ctx.lineTo(-6, 5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath(); ctx.arc(5, 0, 3.6, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(6, -1.2, 1.3, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawMinimap() {
  const mw = 188, mh = 132, mx = CFG.viewW - mw - 12, my = 12;
  const kx = mw / CFG.worldW, ky = mh / CFG.worldH;
  ctx.fillStyle = 'rgba(5,10,24,0.78)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(90,130,220,0.6)'; ctx.lineWidth = 1;
  ctx.strokeRect(mx, my, mw, mh);
  for (const site of G.sites) {
    ctx.fillStyle = site.surveyed ? '#34d399' : '#fbbf24';
    ctx.beginPath(); ctx.arc(mx + site.x * kx, my + site.y * ky, site.surveyed ? 2.4 : 3.2, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(mx + STARBASE.x * kx - 3, my + STARBASE.y * ky - 3, 6, 6);
  const sx = mx + G.ship.x * kx, sy = my + G.ship.y * ky;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx, sy, 2.8, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.strokeRect(mx + G.cam.x * kx, my + G.cam.y * ky, CFG.viewW * kx, CFG.viewH * ky);
}

function render(t) {
  drawBackground(t);
  drawAsteroids();
  drawStarbase(t);
  for (const site of G.sites) drawSite(site, t);
  drawMarker(t);
  drawShip(t);
  drawMinimap();
  if (G.mode === 'playing' && G.insideRadiation) {
    ctx.fillStyle = 'rgba(244,63,140,' + (0.05 + 0.03 * Math.sin(t * 6)) + ')';
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  }
}
