'use strict';
/* ============================================================================
   STARDRIFT SURVEY — render.js
   Everything the canvas shows, drawn fresh each frame from G: a three-layer
   parallax sky over drifting nebulae, the radiation ring, nine worlds each
   with their own little vector portrait, the Relay, the rock belt, the nav
   marker, the survey ring and the ship herself — plus the panel minimap.
   World coordinates become screen coordinates by subtracting the camera.
   ========================================================================== */

function viewX(wx) { return wx - G.cam.x; }
function viewY(wy) { return wy - G.cam.y; }

/* Is a world point near enough to the window to be worth drawing? */
function nearView(x, y, pad) {
  return x > -pad && y > -pad && x < CFG.viewW + pad && y < CFG.viewH + pad;
}

/* A soft radial halo in a hex colour, fading to nothing. */
function halo(c, x, y, r, hex, alpha) {
  const g = c.createRadialGradient(x, y, r * 0.2, x, y, r);
  g.addColorStop(0, hex);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.restore();
}

/* A planet-style body: radial gradient lit from the upper left. */
function globe(c, x, y, r, lit, dark) {
  const g = c.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.12, x, y, r * 1.05);
  g.addColorStop(0, lit);
  g.addColorStop(1, dark);
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(230,240,255,0.25)'; c.lineWidth = 1; c.stroke();
}

/* A four-point sparkle, the surveyor's shorthand for "something glints". */
function sparkle(c, x, y, len, col) {
  c.strokeStyle = col; c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x - len, y); c.lineTo(x + len, y);
  c.moveTo(x, y - len); c.lineTo(x, y + len);
  c.stroke();
}

/* A site's name, lettered under it with a dark edge so it reads over nebulae. */
function siteLabel(c, x, y, text) {
  c.font = '600 11px "Segoe UI", sans-serif';
  c.textAlign = 'center';
  c.lineWidth = 3; c.strokeStyle = 'rgba(3,6,16,0.85)';
  c.strokeText(text, x, y);
  c.fillStyle = 'rgba(228,240,255,0.95)';
  c.fillText(text, x, y);
}

/* ---- the nine worlds, one small portrait painter each ------------------- */

function paintIce(c, x, y, s, t) {
  halo(c, x, y, s.r * 2.1, '#9cc8ec', 0.16);
  globe(c, x, y, s.r, '#f6fcff', '#8fbfe8');
  c.strokeStyle = 'rgba(84,134,186,0.5)'; c.lineWidth = 1.2;
  const base = s.x * 0.7;
  for (let i = 0; i < 4; i++) {
    const a = base + i * (TAU / 4) + 0.4;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * s.r * 0.92, y + Math.sin(a) * s.r * 0.92);
    c.stroke();
  }
  sparkle(c, x - s.r * 0.4, y - s.r * 0.45, 5, 'rgba(255,255,255,0.9)');
  sparkle(c, x + s.r * 0.5, y + s.r * 0.2, 3.6, 'rgba(255,255,255,0.7)');
}

function paintOcean(c, x, y, s, t) {
  halo(c, x, y, s.r * 2.1, '#3d8fd1', 0.2);
  globe(c, x, y, s.r, '#3f97d9', '#0a2c5c');
  c.strokeStyle = 'rgba(207,238,255,0.55)'; c.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const yy = y - s.r * 0.4 + i * s.r * 0.38;
    c.beginPath();
    c.arc(x, yy, s.r * (0.55 - i * 0.1), Math.PI * 1.15, Math.PI * 1.85);
    c.stroke();
  }
  c.fillStyle = 'rgba(230,248,255,0.8)';
  c.beginPath(); c.arc(x - s.r * 0.45, y - s.r * 0.55, 1.8, 0, TAU); c.fill();
  c.beginPath(); c.arc(x + s.r * 0.3, y + s.r * 0.5, 1.4, 0, TAU); c.fill();
}

function paintEmber(c, x, y, s, t) {
  halo(c, x, y, s.r * 2.2, '#ff7a2e', 0.22);
  globe(c, x, y, s.r, '#8a2c10', '#260601');
  c.strokeStyle = '#ffb347'; c.lineWidth = 1.8;
  c.shadowColor = '#ff8a3c'; c.shadowBlur = 7;
  for (let k = 0; k < 3; k++) {
    const off = (k - 1) * s.r * 0.42;
    const jig = Math.sin(s.y + k * 9) * s.r * 0.16;
    c.beginPath();
    c.moveTo(x - s.r * 0.8, y + off);
    c.lineTo(x - s.r * 0.25, y + off + jig);
    c.lineTo(x + s.r * 0.3, y + off - jig);
    c.lineTo(x + s.r * 0.8, y + off + jig * 0.5);
    c.stroke();
  }
  c.shadowBlur = 0;
  c.fillStyle = 'rgba(255,190,90,0.9)';
  for (let i = 0; i < 4; i++) {
    const a = s.x + i * 1.7 + Math.sin(t * 2 + i) * 0.15;
    c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 3 + i * 2.1);
    c.beginPath();
    c.arc(x + Math.cos(a) * s.r * 0.6, y + Math.sin(a) * s.r * 0.6, 1.7, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
}

function paintFungal(c, x, y, s, t) {
  halo(c, x, y, s.r * 2.1, '#7d5fd0', 0.18);
  globe(c, x, y, s.r, '#33663c', '#0e200f');
  const spots = [[-0.45, 0.25], [0.1, -0.35], [0.5, 0.3], [-0.05, 0.45], [0.38, -0.5]];
  spots.forEach((p, i) => {
    const mx = x + p[0] * s.r, my = y + p[1] * s.r;
    const capR = s.r * (0.2 + (i % 3) * 0.045);
    c.strokeStyle = '#e8dcc0'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(mx, my + capR * 0.7); c.lineTo(mx, my); c.stroke();
    c.beginPath(); c.arc(mx, my, capR, Math.PI, 0);
    c.fillStyle = i % 2 ? '#f0a6ff' : '#b18cff';
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.beginPath(); c.arc(mx - capR * 0.3, my - capR * 0.4, 1.2, 0, TAU); c.fill();
  });
  c.fillStyle = 'rgba(186,255,208,0.75)';
  for (let i = 0; i < 5; i++) {
    const a = s.y + i * 2.4;
    c.beginPath();
    c.arc(x + Math.cos(a) * s.r * 0.75, y + Math.sin(a) * s.r * 0.75, 1.3, 0, TAU);
    c.fill();
  }
}

function paintCrystal(c, x, y, s, t) {
  halo(c, x, y, s.r * 2.3, '#57c8dc', 0.2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * 0.05;
    const cxp = x + Math.cos(a) * s.r * 0.42;
    const cyp = y + Math.sin(a) * s.r * 0.42;
    const len = s.r * (0.55 + (i % 3) * 0.14);
    const wid = s.r * 0.17;
    c.save();
    c.translate(cxp, cyp); c.rotate(a + Math.PI / 2);
    c.beginPath();
    c.moveTo(0, -len); c.lineTo(wid, 0); c.lineTo(0, len); c.lineTo(-wid, 0);
    c.closePath();
    c.fillStyle = i % 2 ? 'rgba(255,158,203,0.88)' : 'rgba(139,233,233,0.88)';
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1; c.stroke();
    c.restore();
  }
  c.beginPath(); c.arc(x, y, s.r * 0.16, 0, TAU);
  c.fillStyle = 'rgba(255,255,255,0.9)'; c.fill();
}

function paintRuins(c, x, y, s, t) {
  halo(c, x, y, s.r * 2, '#e6cf9e', 0.13);
  c.beginPath(); c.arc(x, y, s.r * 0.55, 0, TAU);
  c.fillStyle = 'rgba(230,207,158,0.13)'; c.fill();
  c.strokeStyle = '#c9b489'; c.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    const a0 = t * 0.02 + i * (TAU / 4) + 0.3;
    c.beginPath(); c.arc(x, y, s.r, a0, a0 + TAU / 4 - 0.55); c.stroke();
  }
  c.fillStyle = '#a68f5f';
  for (let i = 0; i < 4; i++) {
    const a = i * (TAU / 4) + 0.78;
    c.fillRect(x + Math.cos(a) * s.r * 0.78 - 2.5, y + Math.sin(a) * s.r * 0.78 - 6, 5, 12);
  }
  c.beginPath();
  c.moveTo(x, y - s.r * 0.34); c.lineTo(x + s.r * 0.16, y + s.r * 0.2); c.lineTo(x - s.r * 0.16, y + s.r * 0.2);
  c.closePath(); c.fillStyle = '#e6cf9e'; c.fill();
}

function paintGiant(c, x, y, s, t) {
  halo(c, x, y, s.r * 1.9, '#93a7e8', 0.16);
  const bands = ['#aebdf0', '#7f95d9', '#e9dcff', '#93a7e8', '#cfd8ff', '#8498d4', '#d9e2ff'];
  c.save();
  c.beginPath(); c.arc(x, y, s.r, 0, TAU); c.clip();
  const bh = (s.r * 2) / bands.length;
  bands.forEach((col, i) => {
    c.fillStyle = col;
    c.fillRect(x - s.r, y - s.r + i * bh, s.r * 2, bh + 1);
  });
  c.fillStyle = 'rgba(255,255,255,0.7)';
  c.beginPath(); c.ellipse(x + s.r * 0.3, y + s.r * 0.22, s.r * 0.3, s.r * 0.16, 0, 0, TAU); c.fill();
  c.restore();
  c.beginPath(); c.arc(x, y, s.r, 0, TAU);
  c.strokeStyle = 'rgba(230,240,255,0.3)'; c.lineWidth = 1; c.stroke();
  c.save();
  c.translate(x, y); c.rotate(-0.32);
  c.beginPath(); c.ellipse(0, 0, s.r * 1.45, s.r * 0.34, 0, 0, TAU);
  c.strokeStyle = 'rgba(207,216,255,0.5)'; c.lineWidth = 2.4; c.stroke();
  c.restore();
}

function paintDerelict(c, x, y, s, t) {
  halo(c, x, y, s.r * 2.1, '#8b98b0', 0.15);
  c.save();
  c.translate(x, y); c.rotate(Math.sin(t * 0.3) * 0.05);
  c.fillStyle = '#2c4a7c';
  c.fillRect(-s.r * 1.55, -s.r * 0.32, s.r * 0.62, s.r * 0.64);
  c.fillRect(s.r * 0.93, -s.r * 0.32, s.r * 0.62, s.r * 0.64);
  c.strokeStyle = '#57c8dc'; c.lineWidth = 1;
  c.beginPath();
  c.moveTo(-s.r * 1.24, -s.r * 0.32); c.lineTo(-s.r * 1.24, s.r * 0.32);
  c.moveTo(s.r * 1.24, -s.r * 0.32); c.lineTo(s.r * 1.24, s.r * 0.32);
  c.stroke();
  c.beginPath(); c.arc(0, 0, s.r * 0.95, 0, TAU);
  c.strokeStyle = '#8b98b0'; c.lineWidth = 4; c.stroke();
  c.beginPath(); c.arc(0, 0, s.r * 0.4, 0, TAU);
  c.fillStyle = '#39445c'; c.fill();
  c.strokeStyle = '#aeb9cf'; c.lineWidth = 1.4; c.stroke();
  c.restore();
  if (Math.sin(t * 3.4) > 0.1) {
    c.beginPath(); c.arc(x, y - s.r * 1.1, 2.6, 0, TAU);
    c.fillStyle = '#ff5470'; c.fill();
  }
}

function paintAurora(c, x, y, s, t) {
  halo(c, x, y, s.r * 2.4, '#7a5fd0', 0.24);
  globe(c, x, y, s.r, '#503da3', '#150b33');
  const ribbonCols = ['rgba(125,255,176,0.6)', 'rgba(127,231,234,0.5)', 'rgba(201,167,255,0.45)'];
  ribbonCols.forEach((col, k) => {
    c.beginPath();
    const baseY = y - s.r * (0.55 + k * 0.3);
    for (let i = 0; i <= 6; i++) {
      const px = x - s.r * 1.15 + (i / 6) * s.r * 2.3;
      const py = baseY + Math.sin(t * 1.4 + i * 1.1 + k * 2) * s.r * 0.16;
      i === 0 ? c.moveTo(px, py) : c.lineTo(px, py);
    }
    c.strokeStyle = col; c.lineWidth = 4.5 - k; c.stroke();
  });
  sparkle(c, x - s.r * 0.35, y + s.r * 0.1, 4, 'rgba(255,255,255,0.8)');
  sparkle(c, x + s.r * 0.45, y - s.r * 0.3, 3, 'rgba(255,255,255,0.6)');
}

const sitePainters = {
  ice: paintIce, ocean: paintOcean, ember: paintEmber, fungal: paintFungal,
  crystal: paintCrystal, ruins: paintRuins, giant: paintGiant,
  derelict: paintDerelict, aurora: paintAurora
};

/* One site: portrait, surveyed badge if earned, and its name. */
function paintSite(c, s, t) {
  const x = viewX(s.x), y = viewY(s.y);
  if (!nearView(x, y, s.r + 110)) return;
  sitePainters[s.kind](c, x, y, s, t);
  if (s.surveyed) {
    c.beginPath(); c.arc(x, y, s.r + 5, 0, TAU);
    c.strokeStyle = 'rgba(105,240,174,0.75)'; c.lineWidth = 2; c.stroke();
    const bx = x + s.r * 0.74, by = y - s.r * 0.74;
    c.beginPath(); c.arc(bx, by, 8, 0, TAU);
    c.fillStyle = '#0d2b1d'; c.fill();
    c.strokeStyle = '#69f0ae'; c.lineWidth = 1.6; c.stroke();
    c.beginPath();
    c.moveTo(bx - 4, by); c.lineTo(bx - 1.2, by + 3.4); c.lineTo(bx + 4.4, by - 3.4);
    c.stroke();
  }
  siteLabel(c, x, y + s.r + 17, s.name.toUpperCase());
}

/* ---- sky, hazards, base, rocks, ship ------------------------------------ */

let spaceGrad = null;
function paintSky(c) {
  if (!spaceGrad) {
    spaceGrad = c.createLinearGradient(0, 0, 0, CFG.viewH);
    spaceGrad.addColorStop(0, '#080e24');
    spaceGrad.addColorStop(0.6, '#050914');
    spaceGrad.addColorStop(1, '#03050d');
  }
  c.fillStyle = spaceGrad;
  c.fillRect(0, 0, CFG.viewW, CFG.viewH);
  for (const n of G.sky.nebulae) {
    const x = viewX(n.x), y = viewY(n.y);
    if (!nearView(x, y, n.r)) continue;
    const g = c.createRadialGradient(x, y, 0, x, y, n.r);
    g.addColorStop(0, 'rgba(' + n.col + ',' + n.a + ')');
    g.addColorStop(1, 'rgba(' + n.col + ',0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, n.r, 0, TAU); c.fill();
  }
  for (const L of G.sky.layers) {
    for (const st of L.stars) {
      let px = (st.x - G.cam.x * L.f) % CFG.viewW; if (px < 0) px += CFG.viewW;
      let py = (st.y - G.cam.y * L.f) % CFG.viewH; if (py < 0) py += CFG.viewH;
      const tw = 0.55 + 0.45 * Math.sin(G.elapsed * 2.2 + st.tw);
      c.globalAlpha = (0.3 + 0.65 * tw) * (0.4 + L.f * 0.75);
      c.fillStyle = 'hsl(' + st.hue + ',80%,87%)';
      c.beginPath(); c.arc(px, py, st.r, 0, TAU); c.fill();
    }
  }
  c.globalAlpha = 1;
}

/* The aurora world's dashed radiation ring, drawn beneath everything else. */
function paintRadiation(c, t) {
  for (const s of G.sites) {
    if (!s.rad) continue;
    const x = viewX(s.x), y = viewY(s.y);
    if (!nearView(x, y, s.rad + 60)) continue;
    c.beginPath(); c.arc(x, y, s.rad, 0, TAU);
    c.fillStyle = 'rgba(255,70,110,0.05)'; c.fill();
    c.setLineDash([13, 9]);
    c.lineDashOffset = -t * 26;
    c.strokeStyle = 'rgba(255,120,160,0.55)'; c.lineWidth = 1.6; c.stroke();
    c.setLineDash([]);
    if (G.insideRadiation) {
      c.beginPath(); c.arc(x, y, s.rad - 9, 0, TAU);
      c.strokeStyle = 'rgba(255,90,130,' + (0.3 + 0.22 * Math.sin(t * 6)) + ')';
      c.lineWidth = 2.4; c.stroke();
    }
    c.font = '700 10px "Segoe UI", sans-serif';
    c.textAlign = 'center';
    c.fillStyle = 'rgba(255,150,180,0.85)';
    c.fillText('☢ RADIATION', x, y - s.rad - 9);
  }
}

function paintBase(c, t) {
  const x = viewX(STARBASE.x), y = viewY(STARBASE.y);
  if (!nearView(x, y, 220)) return;
  const dShip = Math.hypot(G.ship.x - STARBASE.x, G.ship.y - STARBASE.y);
  if (dShip < 280) {
    c.beginPath(); c.arc(x, y, STARBASE.r + CFG.dockReach, 0, TAU);
    c.setLineDash([4, 7]);
    c.strokeStyle = G.docked ? 'rgba(141,240,192,0.85)' : 'rgba(127,231,234,0.3)';
    c.lineWidth = 1.4; c.stroke();
    c.setLineDash([]);
  }
  const armA = t * 0.45;
  c.beginPath(); c.arc(x, y, STARBASE.r, 0, TAU);
  c.strokeStyle = '#8fa8cf'; c.lineWidth = 5; c.stroke();
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + Math.cos(armA) * STARBASE.r, y + Math.sin(armA) * STARBASE.r);
  c.strokeStyle = '#ff9ecb'; c.lineWidth = 4; c.stroke();
  c.beginPath();
  c.arc(x + Math.cos(armA) * STARBASE.r, y + Math.sin(armA) * STARBASE.r, 5, 0, TAU);
  c.fillStyle = '#ffd7ea'; c.fill();
  c.beginPath(); c.arc(x, y, 13, 0, TAU);
  c.fillStyle = '#16264d'; c.fill();
  c.strokeStyle = '#7fe7ea'; c.lineWidth = 2; c.stroke();
  if (Math.sin(t * 2.6) > 0) {
    c.beginPath(); c.arc(x, y - STARBASE.r - 7, 3, 0, TAU);
    c.fillStyle = '#ffd166'; c.fill();
  }
  siteLabel(c, x, y + STARBASE.r + 19, STARBASE.name.toUpperCase());
}

function paintRock(c, rock) {
  const x = viewX(rock.x), y = viewY(rock.y);
  if (!nearView(x, y, rock.r + 26)) return;
  c.beginPath();
  rock.pts.forEach((p, i) => {
    const a = p.a + rock.rot;
    const px = x + Math.cos(a) * p.k * rock.r;
    const py = y + Math.sin(a) * p.k * rock.r;
    i === 0 ? c.moveTo(px, py) : c.lineTo(px, py);
  });
  c.closePath();
  c.fillStyle = '#5d5348'; c.fill();
  c.strokeStyle = '#8d8074'; c.lineWidth = 1.3; c.stroke();
  c.fillStyle = 'rgba(28,22,16,0.5)';
  c.beginPath(); c.arc(x - rock.r * 0.25, y - rock.r * 0.1, rock.r * 0.2, 0, TAU); c.fill();
  c.beginPath(); c.arc(x + rock.r * 0.3, y + rock.r * 0.35, rock.r * 0.14, 0, TAU); c.fill();
}

function paintMarker(c, t) {
  if (!G.marker || !G.ship) return;
  const x1 = viewX(G.ship.x), y1 = viewY(G.ship.y);
  const x2 = viewX(G.marker.x), y2 = viewY(G.marker.y);
  c.beginPath();
  c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.setLineDash([6, 7]);
  c.lineDashOffset = -t * 30;
  c.strokeStyle = 'rgba(255,209,102,0.6)'; c.lineWidth = 1.4; c.stroke();
  c.setLineDash([]);
  const pulse = 6 + 2 * Math.sin(t * 4);
  c.beginPath(); c.arc(x2, y2, pulse, 0, TAU);
  c.strokeStyle = '#ffd166'; c.lineWidth = 1.6; c.stroke();
  c.save();
  c.translate(x2, y2); c.rotate(Math.PI / 4);
  c.fillStyle = '#ffd166';
  c.fillRect(-3.4, -3.4, 6.8, 6.8);
  c.restore();
  const d = Math.round(Math.hypot(G.marker.x - G.ship.x, G.marker.y - G.ship.y));
  c.font = '600 11px "Segoe UI", sans-serif';
  c.textAlign = 'center';
  c.lineWidth = 3; c.strokeStyle = 'rgba(3,6,16,0.85)';
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 6;
  c.strokeText(d + ' m', mx, my);
  c.fillStyle = '#ffd166';
  c.fillText(d + ' m', mx, my);
}

function paintSurveyRing(c) {
  const s = G.surveyTarget;
  if (!s) return;
  const x = viewX(s.x), y = viewY(s.y);
  c.beginPath(); c.arc(x, y, s.r + 11, 0, TAU);
  c.strokeStyle = 'rgba(127,231,234,0.22)'; c.lineWidth = 4; c.stroke();
  c.beginPath();
  c.arc(x, y, s.r + 11, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(G.surveyProgress, 0, 1));
  c.strokeStyle = '#7fe7ea'; c.lineWidth = 4; c.lineCap = 'round'; c.stroke();
  c.font = '700 11px "Segoe UI", sans-serif';
  c.textAlign = 'center';
  c.fillStyle = '#aef4f7';
  c.fillText('SURVEYING', x, y - s.r - 20);
}

function paintShip(c, t) {
  const sh = G.ship;
  if (!sh) return;
  const x = viewX(sh.x), y = viewY(sh.y);
  c.save();
  c.translate(x, y);
  if (G.hitInvuln > 0 && Math.floor(t * 14) % 2 === 0) c.globalAlpha = 0.35;
  c.rotate(sh.angle);
  if (G.thrusting) {
    const len = 13 + Math.random() * 9;
    const fg = c.createLinearGradient(-10, 0, -10 - len, 0);
    fg.addColorStop(0, 'rgba(255,209,102,0.95)');
    fg.addColorStop(1, 'rgba(255,110,150,0)');
    c.beginPath();
    c.moveTo(-10, 3.4); c.lineTo(-10 - len, 0); c.lineTo(-10, -3.4);
    c.closePath();
    c.fillStyle = fg; c.fill();
  }
  const bg = c.createLinearGradient(-9, 0, 15, 0);
  bg.addColorStop(0, '#ffb7d5');
  bg.addColorStop(0.55, '#fdfdff');
  bg.addColorStop(1, '#cfe4ff');
  c.beginPath();
  c.moveTo(15, 0); c.lineTo(-8, 8.5); c.lineTo(-4.5, 0); c.lineTo(-8, -8.5);
  c.closePath();
  c.fillStyle = bg; c.fill();
  c.strokeStyle = '#0b1026'; c.lineWidth = 1.2; c.stroke();
  c.beginPath(); c.ellipse(3.5, 0, 5, 3.1, 0, 0, TAU);
  c.fillStyle = '#aee9ff'; c.fill();
  c.fillStyle = '#ff7fb0';
  c.beginPath(); c.arc(-8, 8.5, 1.8, 0, TAU); c.fill();
  c.beginPath(); c.arc(-8, -8.5, 1.8, 0, TAU); c.fill();
  c.restore();
}

let vignetteGrad = null;
function paintVignette(c) {
  if (!vignetteGrad) {
    vignetteGrad = c.createRadialGradient(
      CFG.viewW / 2, CFG.viewH / 2, CFG.viewH * 0.52,
      CFG.viewW / 2, CFG.viewH / 2, CFG.viewH * 0.95);
    vignetteGrad.addColorStop(0, 'rgba(2,4,10,0)');
    vignetteGrad.addColorStop(1, 'rgba(2,4,10,0.42)');
  }
  c.fillStyle = vignetteGrad;
  c.fillRect(0, 0, CFG.viewW, CFG.viewH);
}

/* The whole scene, back to front. */
function paintScene(c) {
  const t = G.elapsed;
  paintSky(c);
  paintRadiation(c, t);
  for (const s of G.sites) paintSite(c, s, t);
  paintBase(c, t);
  for (const r of G.asteroids) paintRock(c, r);
  paintMarker(c, t);
  paintSurveyRing(c);
  paintShip(c, t);
  paintVignette(c);
}

/* The panel minimap: the whole sector at a glance. */
function paintMinimap(m) {
  const W = m.canvas.width, H = m.canvas.height;
  const kx = W / CFG.worldW, ky = H / CFG.worldH;
  m.fillStyle = '#060b1c';
  m.fillRect(0, 0, W, H);
  for (const s of G.sites) {
    if (!s.rad) continue;
    m.beginPath(); m.arc(s.x * kx, s.y * ky, s.rad * kx, 0, TAU);
    m.strokeStyle = 'rgba(255,120,160,0.6)'; m.lineWidth = 1; m.stroke();
  }
  m.fillStyle = 'rgba(165,152,135,0.85)';
  for (const r of G.asteroids) m.fillRect(r.x * kx - 1, r.y * ky - 1, 2, 2);
  for (const s of G.sites) {
    m.beginPath();
    m.arc(s.x * kx, s.y * ky, s.kind === 'giant' ? 4.4 : 3, 0, TAU);
    m.fillStyle = s.surveyed ? '#69f0ae' : '#ffd7ea';
    m.fill();
  }
  m.fillStyle = '#7fe7ea';
  m.fillRect(STARBASE.x * kx - 3, STARBASE.y * ky - 3, 6, 6);
  if (G.marker) {
    m.beginPath(); m.arc(G.marker.x * kx, G.marker.y * ky, 2.6, 0, TAU);
    m.fillStyle = '#ffd166'; m.fill();
  }
  m.strokeStyle = 'rgba(230,240,255,0.4)'; m.lineWidth = 1;
  m.strokeRect(G.cam.x * kx, G.cam.y * ky, CFG.viewW * kx, CFG.viewH * ky);
  if (G.ship) {
    const px = G.ship.x * kx, py = G.ship.y * ky;
    m.beginPath(); m.arc(px, py, 3, 0, TAU);
    m.fillStyle = '#ffffff'; m.fill();
    m.beginPath();
    m.moveTo(px, py);
    m.lineTo(px + Math.cos(G.ship.angle) * 8, py + Math.sin(G.ship.angle) * 8);
    m.strokeStyle = '#ffffff'; m.stroke();
  }
}
