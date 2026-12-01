// hud.js — heads-up display: health, hunger, inventory, day/night, proximity, recipe card.
import { PAL, NAMES } from './shared.js';
import { VIEW } from './shared.js';

// item sprite colours (for the inventory bar)
const ITEM_COLORS = {
  wood:   '#cab072',
  stone:  '#9aa1ab',
  tinder: '#e8c84a',
  berry:  '#7c4df0',
};

export class HUD {
  constructor() {
    this._msg = '';    // brief message to show for 2 s
    this._msgT = 0;
    this._buildMode = false;
    this._buildCard = null; // { x, y, recipe } // set by build.js
  }

  // ----------------------------------------------------------------
  // show a brief message
  // ----------------------------------------------------------------
  showMsg(text) { this._msg = text; this._msgT = 2; }

  // ----------------------------------------------------------------
  // set build card
  // ----------------------------------------------------------------
  setBuildCard(rc) { this._buildCard = rc; }
  get buildMode()  { return this._buildMode; }
  toggleBuildMode() { this._buildMode = !this._buildMode; }

  // ----------------------------------------------------------------
  // tick (dt in seconds)
  // ----------------------------------------------------------------
  tick(dt) {
    if (this._msgT > 0) this._msgT -= dt;
  }

  // ----------------------------------------------------------------
  // main draw call (all UI drawn on canvas ctx)
  // ----------------------------------------------------------------
  draw(ctx, player, dayNight, hush, world) {
    const W = VIEW.w, H = VIEW.h;

    // ── dark semi-transparent vignette at corners to frame the view ──
    ctx.fillStyle = 'rgba(15,22,45,0.18)';
    ctx.fillRect(0, 0, W, 42);
    ctx.fillRect(0, H - 50, W, 50);

    // ── top-left: health bar ──────────────────────────────────────
    const barW = 230, barH = 24, barX = 12, barY = 8;
    this._drawBar(ctx, barX, barY, barW, barH,
      player.hp, player.maxHp,
      PAL.danger, PAL.dangerDark, PAL.text, 'HEALTH', 'hp');

    // ── top-right: hunger + day label ────────────────────────────
    const hX = W - barW - 12;
    this._drawBar(ctx, hX, barY, barW, barH,
      player.hunger, player.maxHunger,
      PAL.warn, '#a06020', PAL.text, 'HUNGER', 'hunger');

    // day/night label
    const label = dayNight.night ? 'NIGHT' : 'DAY';
    const labelColor = dayNight.night ? '#8090ff' : '#ffcc44';
    ctx.fillStyle = labelColor;
    ctx.font = 'bold 15px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(label, W / 2, 24);

    // ── bottom-left: inventory ────────────────────────────────────
    this._drawInventory(ctx, player.inv, 8, H - 44);

    // ── bottom-right: hearth fuel (if built) + proximity ─────────
    const rx = W - 150, ry = H - 44;
    if (world.fire && world.fire.lit) {
      this._drawBar(ctx, rx, ry, 138, 18,
        world.fire.fuel, 100,
        PAL.flame, '#b04000', PAL.text, 'FUEL', null);
    }

    // proximity bar (right edge, vertical)
    if (hush.alive && hush.isDangerous) {
      const prox = hush.proximityTo(player);
      const px = W - 18, py = 50, ph = H - 110;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(px, py, 8, ph);
      const fillH = ph * prox;
      const proxColor = prox > 0.65 ? PAL.danger : prox > 0.35 ? PAL.warn : PAL.calm;
      ctx.fillStyle = proxColor;
      ctx.fillRect(px, py + ph - fillH, 8, fillH);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, 8, ph);
      // label
      ctx.fillStyle = proxColor;
      ctx.font = 'bold 9px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('!', px + 4, py - 5);
    }

    // ── brief message ──────────────────────────────────────────────
    if (this._msgT > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(W / 2 - 160, H / 2 - 24, 320, 40);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 18px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(this._msg, W / 2, H / 2 + 5);
    }

    // ── build mode card (when open) ───────────────────────────────
    if (this._buildMode && this._buildCard) {
      this._drawBuildCard(ctx, this._buildCard, W / 2 - 100, H / 2 - 80);
    }

    // ── controls hint (bottom-center, tiny) ────────────────────────
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '11px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('WASD move  ·  E gather/build  ·  B build menu  ·  Space fight', W / 2, H - 6);
  }

  // ── bar helper ──────────────────────────────────────────────────
  _drawBar(ctx, x, y, w, h, val, max, fillColor, bgColor, textColor, label, _tag) {
    const ratio = Math.max(0, Math.min(1, val / (max || 1)));
    // background
    ctx.fillStyle = 'rgba(20,25,45,0.75)';
    ctx.strokeStyle = bgColor;
    ctx.lineWidth = 2;
    this._roundRect(ctx, x, y, w, h, 6);
    ctx.fill(); ctx.stroke();
    // fill
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 6 + (w - 12) * ratio, y);
    ctx.lineTo(x + 6 + (w - 12) * ratio, y + h);
    ctx.lineTo(x + 6, y + h);
    ctx.closePath();
    ctx.fill();
    // label
    ctx.fillStyle = textColor;
    ctx.font = `bold 12px system-ui`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 8, y + h - 5);
    // number
    ctx.textAlign = 'right';
    ctx.fillText(Math.ceil(val), x + w - 6, y + h - 5);
  }

  // ── inventory bar ────────────────────────────────────────────────
  _drawInventory(ctx, inv, x, y) {
    const slots = ['wood', 'tinder', 'stone', 'berry'];
    const sw = 36, sh = 36, gap = 4;
    const bx = x;
    ctx.fillStyle = 'rgba(15,20,40,0.7)';
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx - 4, y - 4, (sw + gap) * slots.length + 4, sh + 8, 6);
    ctx.fill(); ctx.stroke();

    slots.forEach((type, i) => {
      const sx = bx + i * (sw + gap);
      const count = inv[type] || 0;
      const col = ITEM_COLORS[type] || '#aaa';
      // icon bg
      ctx.fillStyle = count > 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.2)';
      ctx.strokeStyle = count > 0 ? col : '#445';
      ctx.lineWidth = count > 0 ? 2 : 1;
      this._roundRect(ctx, sx, y, sw, sh, 4);
      ctx.fill(); ctx.stroke();
      // icon (simple letter)
      ctx.fillStyle = col;
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(type[0].toUpperCase(), sx + sw / 2, y + 16);
      // count
      if (count > 0) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px system-ui';
        ctx.textAlign = 'right';
        ctx.fillText(count, sx + sw - 3, y + sh - 4);
      }
    });
  }

  // ── build card ──────────────────────────────────────────────────
  _drawBuildCard(ctx, card, x, y) {
    const W = 200, H = 120;
    ctx.fillStyle = 'rgba(10,15,35,0.92)';
    ctx.strokeStyle = PAL.vest;
    ctx.lineWidth = 2.5;
    this._roundRect(ctx, x, y, W, H, 10);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(card.name, x + W / 2, y + 24);
    ctx.font = '13px system-ui';
    ctx.fillStyle = PAL.muted;
    ctx.textAlign = 'left';
    const req = card.require;
    let line = 46;
    for (const [type, amt] of Object.entries(req)) {
      const have = card.have[type] || 0;
      const color = have >= amt ? PAL.calm : PAL.danger;
      ctx.fillStyle = color;
      ctx.fillText(`${type}  ${have}/${amt}`, x + 18, y + line);
      line += 18;
    }
    if (card.can) {
      ctx.fillStyle = PAL.calm;
      ctx.textAlign = 'center';
      ctx.fillText('[E] BUILD', x + W / 2, y + H - 14);
    }
  }

  // rounded rect path helper (polyfill roundRect)
  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
}
