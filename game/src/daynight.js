// daynight.js — the day/night cycle: sky, sun, moon, ambient light.
import { PAL, VIEW } from './shared.js';

// cycle: 90 seconds total; 0..0.5 = day, 0.5..1 = night
const CYCLE = 90;

export class DayNight {
  constructor() {
    this.phase = 0.25; // start at mid-morning
    this._t = 0;
  }

  // ----------------------------------------------------------------
  // advance time (dt in seconds)
  // ----------------------------------------------------------------
  tick(dt) {
    this._t = (this._t + dt / CYCLE) % 1;
    this.phase = this._t;
  }

  // ----------------------------------------------------------------
  // set phase directly (used by shots)
  // ----------------------------------------------------------------
  setPhase(p) { this._t = ((p % 1) + 1) % 1; this.phase = this._t; }

  // ----------------------------------------------------------------
  // is it night?
  // ----------------------------------------------------------------
  get night() { return this.phase >= 0.5; }

  // ----------------------------------------------------------------
  // world brightness multiplier (0.3 at midnight, 1.0 at noon)
  // ----------------------------------------------------------------
  get brightness() {
    const t = Math.abs(this.phase - 0.5) * 2; // 0 at midnight/noun, 1 at noon/midnight edge
    return 0.28 + 0.72 * t;
  }

  // ----------------------------------------------------------------
  // draw the sky background (fills the entire canvas)
  // ----------------------------------------------------------------
  drawSky(ctx) {
    const W = VIEW.w, H = VIEW.h;

    let topColor, lowColor;
    let sunVisible = false, moonVisible = false;
    let sunX = 0, sunY = 0, sunR = 28;
    let moonX = 0, moonY = 0, moonR = 22;

    if (this.phase < 0.5) {
      // day
      topColor = PAL.skyDayTop;
      lowColor = PAL.skyDayLow;
      sunVisible = true;
      // sun travels in an arc: rises at phase 0, sets at 0.5
      const t = this.phase * 2; // 0..1 in day
      sunX = W * 0.12 + t * (W * 0.76);
      sunY = H * 0.75 - Math.sin(t * Math.PI) * H * 0.55;
    } else {
      // night
      topColor = PAL.skyNightTop;
      lowColor = PAL.skyNightLow;
      moonVisible = true;
      const t = (this.phase - 0.5) * 2;
      moonX = W * 0.12 + t * (W * 0.76);
      moonY = H * 0.72 - Math.sin(t * Math.PI) * H * 0.52;
    }

    // sky gradient
    const grd = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    grd.addColorStop(0, topColor);
    grd.addColorStop(1, lowColor);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    // stars (night only)
    if (this.night) {
      ctx.fillStyle = '#ffffff';
      const starSeed = [17, 53, 89, 131, 173, 211, 257, 293, 337, 379,
                        41, 79, 113, 157, 197, 233, 271, 313, 353, 397,
                        23, 67, 103, 149, 191, 229, 269, 307, 349, 389];
      starSeed.forEach((n, i) => {
        const sx = (n * 1.618) % W;
        const sy = ((n * 2.718) % (H * 0.5));
        const sz = 1 + (i % 3);
        const flicker = 0.7 + 0.3 * Math.sin(performance.now() * 0.002 + n);
        ctx.globalAlpha = flicker;
        ctx.beginPath();
        ctx.arc(sx, sy, sz, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    // sun
    if (sunVisible) {
      // halo
      const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, sunR * 3.5);
      halo.addColorStop(0, 'rgba(255,230,100,0.45)');
      halo.addColorStop(1, 'rgba(255,200,60,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(sunX, sunY, sunR * 3.5, 0, Math.PI * 2); ctx.fill();
      // disc
      ctx.fillStyle = '#ffe066';
      ctx.strokeStyle = '#ffcc00';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // rays
      ctx.strokeStyle = '#ffdd88';
      ctx.lineWidth = 2;
      for (let r = 0; r < 8; r++) {
        const ang = (r / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(sunX + Math.cos(ang) * (sunR + 6), sunY + Math.sin(ang) * (sunR + 6));
        ctx.lineTo(sunX + Math.cos(ang) * (sunR + 18), sunY + Math.sin(ang) * (sunR + 18));
        ctx.stroke();
      }
      ctx.lineWidth = 1;
    }

    // moon
    if (moonVisible) {
      const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.5, moonX, moonY, moonR * 3.2);
      halo.addColorStop(0, 'rgba(220,220,255,0.35)');
      halo.addColorStop(1, 'rgba(180,180,240,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(moonX, moonY, moonR * 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f0edc8';
      ctx.strokeStyle = '#d0cfa0';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // craters
      ctx.fillStyle = '#c8c7a0';
      [[5, -3, 4], [-6, 5, 3], [3, 8, 3.5]].forEach(([cx, cy, cr]) => {
        ctx.beginPath(); ctx.arc(moonX + cx, moonY + cy, cr, 0, Math.PI * 2); ctx.fill();
      });
      ctx.lineWidth = 1;
    }
  }

  // ----------------------------------------------------------------
  // draw a warm overlay when the player is near a lit fire (world coords)
  // ----------------------------------------------------------------
  drawFireGlow(ctx, fireX, fireY, camX, camY) {
    if (fireX == null) return;
    const sx = fireX - camX + VIEW.w / 2;
    const sy = fireY - camY + VIEW.h / 2;
    const r = 180;
    const grd = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    grd.addColorStop(0, 'rgba(255,150,30,0.28)');
    grd.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }

  // ----------------------------------------------------------------
  // label text for day/night
  // ----------------------------------------------------------------
  get label() { return this.night ? 'NIGHT' : 'DAY'; }
  get phaseNum() { return Math.floor(this._t * 4); }
}
