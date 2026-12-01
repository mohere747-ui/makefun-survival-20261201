// player.js — Kelo the Sun-Lark: position, movement, state, inventory, hunger/health.
import { PAL, NAMES } from './shared.js';

// player radius for collision / gathering
const RADIUS = 13;
const SPEED = 130; // px per second

export class Player {
  constructor() {
    this.x = 250;
    this.y = 480; // start at the gate
    this.vx = 0;
    this.vy = 0;
    this.r = RADIUS;
    this.facing = 1; // 1 = right, -1 = left
    this.state = 'idle'; // idle, walk, gather, eat, fight, dead
    this.animT = 0;
    this.animFrame = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.hunger = 100;
    this.maxHunger = 100;
    // inventory  { type: count }
    this.inv = {};   // e.g. { wood: 3, berry: 2 }
    this.knocked = 0; // knockback timer
    this.dead = false;
    this._key = { w: false, a: false, s: false, d: false, up: false, dn: false, lt: false, rt: false };
  }

  // ----------------------------------------------------------------
  // input helpers
  // ----------------------------------------------------------------
  pressKey(code) {
    if (code === 'KeyW' || code === 'ArrowUp')    this._key.w = true;
    if (code === 'KeyS' || code === 'ArrowDown')  this._key.s = true;
    if (code === 'KeyA' || code === 'ArrowLeft')  this._key.a = true;
    if (code === 'KeyD' || code === 'ArrowRight') this._key.d = true;
  }
  releaseKey(code) {
    if (code === 'KeyW' || code === 'ArrowUp')    this._key.w = false;
    if (code === 'KeyS' || code === 'ArrowDown')  this._key.s = false;
    if (code === 'KeyA' || code === 'ArrowLeft')  this._key.a = false;
    if (code === 'KeyD' || code === 'ArrowRight') this._key.d = false;
  }
  get moving() { return this._key.w || this._key.s || this._key.a || this._key.d; }
  get dir() {
    if (this._key.d || this._key.rt) return 1;
    if (this._key.a || this._key.lt) return -1;
    return this.facing;
  }

  // ----------------------------------------------------------------
  // per-frame movement (dt in seconds)
  // ----------------------------------------------------------------
  move(dt) {
    if (this.dead || this.state === 'dead') return;
    let dx = 0, dy = 0;
    if (this._key.w) dy -= 1;
    if (this._key.s) dy += 1;
    if (this._key.a) dx -= 1;
    if (this._key.d) dx += 1;
    const len = Math.hypot(dx, dy) || 1;
    this.vx = (dx / len) * SPEED;
    this.vy = (dy / len) * SPEED;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (dx !== 0) this.facing = dx > 0 ? 1 : -1;
    // clamp to world
    this.x = Math.max(30, Math.min(1470, this.x));
    this.y = Math.max(120, Math.min(950, this.y));
    if (this.moving) {
      this.state = 'walk';
      this.animT += dt;
      if (this.animT > 0.18) { this.animFrame = (this.animFrame + 1) % 4; this.animT = 0; }
    } else {
      this.state = 'idle';
      this.animFrame = 0;
    }
    // knockback wind-down
    if (this.knocked > 0) this.knocked -= dt;
  }

  // ----------------------------------------------------------------
  // add items to inventory
  // ----------------------------------------------------------------
  give(type, qty) {
    this.inv[type] = (this.inv[type] || 0) + qty;
  }
  has(type, qty = 1) { return (this.inv[type] || 0) >= qty; }
  take(type, qty = 1) {
    if (!this.has(type, qty)) return false;
    this.inv[type] -= qty;
    if (this.inv[type] <= 0) delete this.inv[type];
    return true;
  }

  // ----------------------------------------------------------------
  // eat food (berries) → restore hunger, tiny heal
  // ----------------------------------------------------------------
  eat() {
    if (this.has('berry')) {
      this.take('berry');
      this.hunger = Math.min(this.maxHunger, this.hunger + 28);
      this.hp = Math.min(this.maxHp, this.hp + 3);
      return true;
    }
    return false;
  }

  // ----------------------------------------------------------------
  // tick — hunger drops slowly, cold/hunger damage
  // ----------------------------------------------------------------
  tick(dt, nightPhase) {
    if (this.dead) return;
    // hunger: -1 per 90 seconds (normal), -2 at night
    const hRate = (nightPhase > 0.5) ? 2 : 1;
    this.hunger = Math.max(0, this.hunger - hRate * dt);
    // weak / starvation
    if (this.hunger < 25) {
      this.hp = Math.max(0, this.hp - 1.2 * dt);
    }
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.state = 'dead'; }
  }

  // ----------------------------------------------------------------
  // take damage with knockback
  // ----------------------------------------------------------------
  hurt(dmg, fromX) {
    if (this.dead) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.knocked = 0.25;
    // push away from source
    const dx = this.x - fromX;
    const dist = Math.hypot(dx, 0) || 1;
    this.x += (dx / dist) * 40;
    if (this.hp <= 0) { this.dead = true; this.state = 'dead'; }
  }

  // ----------------------------------------------------------------
  // draw Kelo on canvas (ctx, screenX, screenY)
  // ----------------------------------------------------------------
  draw(ctx, sx, sy) {
    ctx.save();
    ctx.translate(sx, sy);
    if (this.facing < 0) ctx.scale(-1, 1);
    const bounce = this.state === 'walk' ? Math.sin(this.animFrame * Math.PI * 0.5) * 3 : 0;
    const crouch = (this.state === 'gather') ? 4 : 0;

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // body
    ctx.fillStyle = PAL.player;
    ctx.strokeStyle = PAL.playerDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, bounce - crouch, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // vest
    ctx.fillStyle = PAL.vest;
    ctx.beginPath();
    ctx.ellipse(0, bounce + 1 - crouch, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // scarf
    ctx.fillStyle = PAL.scarf;
    ctx.beginPath();
    ctx.ellipse(0, -9 + bounce - crouch, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // head
    ctx.fillStyle = PAL.player;
    ctx.strokeStyle = PAL.playerDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -17 + bounce - crouch, 10, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // eyes
    ctx.fillStyle = PAL.ink;
    ctx.beginPath();
    ctx.arc(3, -18 + bounce - crouch, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(4, -19 + bounce - crouch, 1, 0, Math.PI * 2);
    ctx.fill();

    // feet
    ctx.fillStyle = PAL.playerDark;
    ctx.beginPath();
    ctx.ellipse(-5, 14 + bounce * 0.4, 5, 3, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(5, 14 - bounce * 0.4, 5, 3, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
