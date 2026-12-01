// world.js — the valley: terrain, gather nodes, built structures, fire state.
import { TILE, WORLD, PAL, VIEW } from './shared.js';

// ----------------------------------------------------------------
// constants – node positions
// ----------------------------------------------------------------

// gate / start marker
export const GATE = { x: 250, y: 480 };

// primary gather nodes  { type, name, x, y, yield, gathered, maxGather }
export function makeGatherNodes() {
  return [
    { id: 'wood1', type: 'wood',  name: 'Log Pile',    x: 660, y: 300, yield: 2, gathered: 0, maxGather: 3 },
    { id: 'wood2', type: 'wood',  name: 'Log Pile',    x: 800, y: 560, yield: 2, gathered: 0, maxGather: 3 },
    { id: 'wood3', type: 'wood',  name: 'Log Pile',    x: 1180, y: 360, yield: 2, gathered: 0, maxGather: 3 },
    { id: 'berry1',type: 'berry', name: 'Berry Bush',  x: 620, y: 640, yield: 3, gathered: 0, maxGather: 5 },
    { id: 'berry2',type: 'berry', name: 'Berry Bush',  x: 900, y: 640, yield: 3, gathered: 0, maxGather: 5 },
    { id: 'berry3',type: 'berry', name: 'Berry Bush',  x: 1060, y: 780, yield: 3, gathered: 0, maxGather: 5 },
    { id: 'stone1',type: 'stone', name: 'Stone Ridge', x: 1100, y: 420, yield: 2, gathered: 0, maxGather: 4 },
    { id: 'stone2',type: 'stone', name: 'Stone Ridge', x: 1340, y: 560, yield: 2, gathered: 0, maxGather: 4 },
    { id: 'tinder1',type: 'tinder',name: 'Tinder Grass',x: 540, y: 440, yield: 2, gathered: 0, maxGather: 4 },
    { id: 'tinder2',type: 'tinder',name: 'Tinder Grass',x: 940, y: 400, yield: 2, gathered: 0, maxGather: 4 },
  ];
}

// fixed "foundation" nodes where buildings go
export const HEARTH = { id: 'hearth', type: 'fire_ring', name: 'Hearth', x: 430, y: 470 };
export const SHELTER_PAD = { id: 'shelter', type: 'shelter_pad', name: 'Shelter Pad', x: 1080, y: 680 };
export const WORKBENCH = { id: 'bench', type: 'workbench', name: 'Workbench', x: 820, y: 560 };

// ----------------------------------------------------------------
// World class
// ----------------------------------------------------------------
export class World {
  constructor() {
    this.gatherNodes = makeGatherNodes();
    this.builtCampfire = false;   // campfire structure placed
    this.builtBurrow = false;     // shelter placed
    this.fire = null;             // fire state: {lit, fuel, x, y}
    this.built = [];              // list of placed buildings
    this.pathPoints = this._buildPath();
  }

  // ----------------------------------------------------------------
  // path ribbon – a series of points the player follows (drawn as thick stroke)
  // ----------------------------------------------------------------
  _buildPath() {
    return [
      { x: 250,  y: 480 },  // gate
      { x: 360,  y: 300 },  // curve north
      { x: 540,  y: 260 },  // further north
      { x: 700,  y: 310 },  // heading to bridge
      { x: 880,  y: 350 },  // approaching bridge
      { x: 1000, y: 300 },  // bridge center
      { x: 1120, y: 360 },  // after bridge
      { x: 1200, y: 460 },  // heading east
      { x: 1120, y: 580 },  // south toward shelter
      { x: 1080, y: 680 },  // shelter
    ];
  }

  // ----------------------------------------------------------------
  // building a campfire at the hearth
  // ----------------------------------------------------------------
  buildCampfire() {
    this.builtCampfire = true;
    this.fire = { lit: true, fuel: 55, x: HEARTH.x, y: HEARTH.y };
    this.built.push({ type: 'campfire', x: HEARTH.x, y: HEARTH.y });
  }

  // ----------------------------------------------------------------
  // building a burrow at the shelter pad
  // ----------------------------------------------------------------
  buildBurrow() {
    this.builtBurrow = true;
    this.built.push({ type: 'burrow', x: SHELTER_PAD.x, y: SHELTER_PAD.y });
  }

  // ----------------------------------------------------------------
  // check if a foundation node is near enough to interact with
  // ----------------------------------------------------------------
  nearFoundation(px, py, margin = 28) {
    const d = (a, b) => Math.hypot(a.x - px, a.y - py);
    return d(HEARTH) < margin || d(SHELTER_PAD) < margin || d(WORKBENCH) < margin;
  }

  foundationHere(px, py) {
    if (Math.hypot(HEARTH.x - px, HEARTH.y - py) < 28) return HEARTH;
    if (Math.hypot(SHELTER_PAD.x - px, SHELTER_PAD.y - py) < 28) return SHELTER_PAD;
    if (Math.hypot(WORKBENCH.x - px, WORKBENCH.y - py) < 28) return WORKBENCH;
    return null;
  }

  // ----------------------------------------------------------------
  // nearest gatherable node
  // ----------------------------------------------------------------
  nearestNode(px, py, radius = 30) {
    let best = null, bestD = radius + 1;
    for (const n of this.gatherNodes) {
      if (n.gathered >= n.maxGather) continue;
      const d = Math.hypot(n.x - px, n.y - py);
      if (d < bestD) { best = n; bestD = d; }
    }
    return best;
  }

  // ----------------------------------------------------------------
  // gather from a node (call after checking nearNode)
  // ----------------------------------------------------------------
  doGather(node, qty = 1) {
    if (!node || node.gathered >= node.maxGather) return null;
    const taken = Math.min(qty, node.maxGather - node.gathered);
    node.gathered += taken;
    return { type: node.type, qty: taken };
  }

  // ----------------------------------------------------------------
  // tick the fire fuel (call each second)
  // fuelBurn = 1/60 per frame @ 60fps ≈ 1 per second
  // ----------------------------------------------------------------
  tickFire(dt) {
    if (!this.fire || !this.fire.lit) return;
    this.fire.fuel = Math.max(0, this.fire.fuel - dt * 1.2);
    if (this.fire.fuel <= 0) this.fire.lit = false;
  }

  // ----------------------------------------------------------------
  // feed the fire 1 wood (called from player action)
  // ----------------------------------------------------------------
  feedFire() {
    if (!this.fire || !this.fire.lit) return false;
    this.fire.fuel = Math.min(100, this.fire.fuel + 22);
    return true;
  }

  // ----------------------------------------------------------------
  // draw the terrain: sky (handled in daynight), ground, path, river, mountains, background pines
  // ----------------------------------------------------------------
  drawTerrain(ctx, phase, camX, camY) {
    const sx = (wx) => wx - camX + VIEW.w / 2;
    const sy = (wy) => wy - camY + VIEW.h / 2;

    // ground – base grass
    ctx.fillStyle = phase > 0.5 ? PAL.grassNight : PAL.grassDay;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);

    // path – thick stroke along path points
    const pts = this.pathPoints;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = PAL.path;
    ctx.lineWidth = 44;
    ctx.beginPath();
    ctx.moveTo(sx(pts[0].x), sy(pts[0].y));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(sx(pts[i].x), sy(pts[i].y));
    ctx.stroke();

    // path inner highlight
    ctx.strokeStyle = 'rgba(255,230,180,0.25)';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(sx(pts[0].x), sy(pts[0].y));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(sx(pts[i].x), sy(pts[i].y));
    ctx.stroke();

    // river band
    const ry = sy(300);
    ctx.fillStyle = PAL.water;
    ctx.fillRect(0, ry - 34, VIEW.w, 68);
    // river foam edge
    ctx.strokeStyle = PAL.waterEdge;
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.moveTo(0, ry - 34); ctx.lineTo(VIEW.w, ry - 34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, ry + 34); ctx.lineTo(VIEW.w, ry + 34); ctx.stroke();
    ctx.setLineDash([]);

    // bridge at river crossing (x ≈ 1000)
    const bx = sx(1000);
    ctx.fillStyle = PAL.stone;
    ctx.fillRect(bx - 26, ry - 38, 52, 76);
    ctx.strokeStyle = PAL.stoneDark;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx - 26, ry - 38, 52, 76);

    // mountain ridge – dark silhouette along y = 30..130
    ctx.fillStyle = PAL.mountain;
    ctx.beginPath();
    ctx.moveTo(-10, sy(130));
    // jagged peak
    const peaks = [200, 400, 600, 780, 960, 1150, 1350, 1500, 1550, 1600];
    peaks.forEach((px, i) => {
      const h = (i % 3 === 0) ? 90 : (i % 2 === 0) ? 60 : 40;
      ctx.lineTo(sx(px), sy(130 - h));
    });
    ctx.lineTo(VIEW.w + 10, sy(130));
    ctx.lineTo(VIEW.w + 10, sy(160));
    ctx.lineTo(-10, sy(160));
    ctx.closePath();
    ctx.fill();

    // distant pine trees (decorative)
    const pines = [180, 360, 600, 840, 1080, 1300];
    pines.forEach((px, i) => {
      const py = sy(140 + (i % 2) * 20);
      const h = 55 + (i % 3) * 15;
      const w = 28 + (i % 2) * 8;
      // trunk
      ctx.fillStyle = PAL.bark;
      ctx.fillRect(sx(px) - 4, py, 8, 14);
      // canopy (triangle)
      ctx.fillStyle = PAL.grassDayDark;
      ctx.beginPath();
      ctx.moveTo(sx(px), py - h);
      ctx.lineTo(sx(px) - w, py + 4);
      ctx.lineTo(sx(px) + w, py + 4);
      ctx.closePath();
      ctx.fill();
    });
  }

  // ----------------------------------------------------------------
  // draw gather nodes (log piles, berry bushes, stone outcrops, tinder patches)
  // ----------------------------------------------------------------
  drawGatherNodes(ctx, camX, camY) {
    const sx = (wx) => wx - camX + VIEW.w / 2;
    const sy = (wy) => wy - camY + VIEW.h / 2;
    ctx.lineWidth = 3;

    for (const n of this.gatherNodes) {
      const nx = sx(n.x);
      const ny = sy(n.y);
      if (nx < -60 || nx > VIEW.w + 60 || ny < -60 || ny > VIEW.h + 60) continue;

      if (n.type === 'wood') {
        // three stacked logs
        ctx.fillStyle = PAL.wood;
        ctx.strokeStyle = PAL.bark;
        for (let i = 0; i < 3; i++) {
          const ox = -18 + i * 18;
          const oy = -20 + i * 12;
          ctx.beginPath();
          ctx.ellipse(nx + ox, ny + oy, 16, 9, 0.3, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        }
        // "log" label hint
        if (n.gathered < n.maxGather) {
          ctx.fillStyle = 'rgba(255,220,120,0.85)';
          ctx.font = 'bold 13px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('E', nx, ny - 30);
        }
      } else if (n.type === 'berry') {
        // bush blob
        ctx.fillStyle = n.gathered >= n.maxGather ? '#5a7a5a' : '#6a9a5a';
        ctx.strokeStyle = PAL.berryDark;
        ctx.beginPath();
        ctx.arc(nx, ny, 22, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // berries
        if (n.gathered < n.maxGather) {
          ctx.fillStyle = PAL.berry;
          for (let bx = -2; bx <= 2; bx++) {
            ctx.beginPath();
            ctx.arc(nx + bx * 7, ny - 4 + Math.abs(bx) * 2, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (n.gathered < n.maxGather) {
          ctx.fillStyle = 'rgba(255,220,120,0.85)';
          ctx.font = 'bold 13px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('E', nx, ny - 30);
        }
      } else if (n.type === 'stone') {
        ctx.fillStyle = PAL.stone;
        ctx.strokeStyle = PAL.stoneDark;
        ctx.beginPath();
        ctx.moveTo(nx - 22, ny + 12);
        ctx.lineTo(nx - 10, ny - 20);
        ctx.lineTo(nx + 14, ny - 16);
        ctx.lineTo(nx + 22, ny + 10);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // cracks
        ctx.strokeStyle = PAL.stoneDark;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(nx - 5, ny - 5); ctx.lineTo(nx + 6, ny + 8);
        ctx.moveTo(nx - 12, ny + 2); ctx.lineTo(nx - 2, ny - 12);
        ctx.stroke();
        if (n.gathered < n.maxGather) {
          ctx.fillStyle = 'rgba(255,220,120,0.85)';
          ctx.font = 'bold 13px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('E', nx, ny - 30);
        }
      } else if (n.type === 'tinder') {
        ctx.fillStyle = PAL.tinder;
        ctx.strokeStyle = '#b89a2a';
        ctx.lineWidth = 2;
        // a cluster of grass spikes
        for (let g = -3; g <= 3; g++) {
          ctx.beginPath();
          ctx.moveTo(nx + g * 5, ny + 12);
          ctx.quadraticCurveTo(nx + g * 7, ny - 8, nx + g * 4, ny - 24);
          ctx.stroke();
        }
        // base
        ctx.beginPath();
        ctx.ellipse(nx, ny + 12, 18, 7, 0, 0, Math.PI * 2);
        ctx.fillStyle = PAL.tinderDry;
        ctx.fill(); ctx.stroke();
        if (n.gathered < n.maxGather) {
          ctx.fillStyle = 'rgba(255,220,120,0.85)';
          ctx.font = 'bold 13px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('E', nx, ny - 34);
        }
      }
    }

    // draw workbench
    const bx = sx(WORKBENCH.x), by = sy(WORKBENCH.y);
    ctx.fillStyle = PAL.wood;
    ctx.strokeStyle = PAL.bark;
    ctx.lineWidth = 3;
    ctx.fillRect(bx - 22, by - 10, 44, 24);
    ctx.strokeRect(bx - 22, by - 10, 44, 24);
    // legs
    ctx.fillRect(bx - 20, by + 12, 6, 10);
    ctx.fillRect(bx + 14, by + 12, 6, 10);
    ctx.fillStyle = 'rgba(255,220,120,0.9)';
    ctx.font = 'bold 13px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('B', bx, by + 6);

    ctx.lineWidth = 1;
  }

  // ----------------------------------------------------------------
  // draw buildings (campfire, burrow) already built
  // ----------------------------------------------------------------
  drawBuildings(ctx, camX, camY) {
    const sx = (wx) => wx - camX + VIEW.w / 2;
    const sy = (wy) => wy - camY + VIEW.h / 2;

    if (this.builtBurrow) {
      const bx = sx(SHELTER_PAD.x), by = sy(SHELTER_PAD.y);
      // burrow base – a small hut
      ctx.fillStyle = PAL.wood;
      ctx.strokeStyle = PAL.bark;
      ctx.lineWidth = 3;
      // logs
      ctx.beginPath();
      ctx.moveTo(bx - 30, by + 20);
      ctx.lineTo(bx - 20, by - 30);
      ctx.lineTo(bx + 20, by - 30);
      ctx.lineTo(bx + 30, by + 20);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // roof
      ctx.fillStyle = '#7a9a5a';
      ctx.beginPath();
      ctx.moveTo(bx - 36, by - 28);
      ctx.lineTo(bx, by - 52);
      ctx.lineTo(bx + 36, by - 28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PAL.bark;
      ctx.stroke();
      // entrance
      ctx.fillStyle = '#2a1a0a';
      ctx.fillRect(bx - 12, by - 2, 24, 20);
      ctx.strokeRect(bx - 12, by - 2, 24, 20);
      ctx.lineWidth = 1;
    }

    if (this.builtCampfire) {
      const fx = sx(HEARTH.x), fy = sy(HEARTH.y);
      // stone ring
      ctx.strokeStyle = PAL.stoneDark;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(fx, fy, 22, 0, Math.PI * 2);
      ctx.stroke();
      // logs (two crossing)
      ctx.strokeStyle = PAL.bark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(fx - 14, fy); ctx.lineTo(fx + 14, fy);
      ctx.moveTo(fx, fy - 14); ctx.lineTo(fx, fy + 14);
      ctx.stroke();
      ctx.lineWidth = 1;
      this._drawFlame(ctx, fx, fy);
    }
  }

  _drawFlame(ctx, x, y) {
    if (!this.fire || !this.fire.lit) return;
    const t = performance.now() * 0.003;
    const flicker = Math.sin(t * 7) * 3 + Math.sin(t * 13) * 2;
    // outer glow
    const grd = ctx.createRadialGradient(x, y - 8, 2, x, y - 8, 36);
    grd.addColorStop(0, 'rgba(255,160,30,0.55)');
    grd.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.arc(x, y - 8, 36, 0, Math.PI * 2); ctx.fill();
    // flame body
    const fh = 20 + flicker;
    ctx.fillStyle = PAL.flameCore;
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 4);
    ctx.quadraticCurveTo(x - 10, y - fh * 0.5, x, y - fh);
    ctx.quadraticCurveTo(x + 10, y - fh * 0.5, x + 8, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAL.flame;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 4);
    ctx.quadraticCurveTo(x - 6, y - fh * 0.6, x, y - fh * 0.8);
    ctx.quadraticCurveTo(x + 6, y - fh * 0.6, x + 4, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAL.ember;
    ctx.beginPath();
    ctx.moveTo(x - 2, y + 3);
    ctx.quadraticCurveTo(x - 2, y - fh * 0.3, x, y - fh * 0.5);
    ctx.quadraticCurveTo(x + 2, y - fh * 0.3, x + 2, y + 3);
    ctx.closePath();
    ctx.fill();
    // smoke
    const sy2 = y - fh - 6 + Math.sin(t * 5) * 3;
    ctx.fillStyle = 'rgba(160,160,170,0.25)';
    ctx.beginPath();
    ctx.arc(x + Math.sin(t * 3) * 4, sy2 - 12, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// VIEW is in shared.js
