// creatures.js — The Hush: a night predator that roams at night.
import { PAL } from './shared.js';

// world coordinates for the Hush's den
const DEN = { x: 1100, y: 780 };
const FIRE_RADIUS = 220; // fire scares the Hush
const SIGHT_RADIUS = 300; // how far it spots the player
const BITE_RANGE = 38;
const SPEED_WANDER = 45;
const SPEED_HUNT = 70;
const SPEED_FLEE = 80;
const HEALTH = 3;

// waypoints the Hush patrols when wandering
const WAYPOINTS = [
  { x: 1100, y: 780 }, // den
  { x: 700,  y: 560 }, // mid-valley (near wood pile)
  { x: 500,  y: 400 }, // near tinder
  { x: 900,  y: 360 }, // near river
  { x: 1100, y: 420 }, // near stone
];

export class Hush {
  constructor() {
    this.x = DEN.x;
    this.y = DEN.y;
    this.vx = 0;
    this.vy = 0;
    this.r = 18;
    this.health = HEALTH;
    this.alive = true;
    this.state = 'dormant'; // dormant | wandering | hunting | fleeing | biting | dead
    this.stateTimer = 0;
    this.targetWaypoint = null;
    this._wpIdx = 0;
    this.animT = 0;
    this.animFrame = 0;
    this.knocked = 0;
    // bite cooldown
    this._biteCd = 0;
    // last known player position (for hunting)
    this._playerLastSeen = null;
    // fear direction when fleeing
    this._fleeDir = { x: 0, y: 0 };
  }

  // ----------------------------------------------------------------
  // is the Hush currently a threat to the player?
  // ----------------------------------------------------------------
  get isDangerous() { return this.alive && this.state !== 'dormant' && this.state !== 'dead'; }

  // ----------------------------------------------------------------
  // is the player near the shelter / inside burrow (safe)?
  // ----------------------------------------------------------------
  isPlayerSafe(player, world) {
    if (world.builtBurrow) {
      const bx = world.builtBurrow ? SHELTER_PAD.x : 0;
      const by = world.builtBurrow ? SHELTER_PAD.y : 0;
      const d = Math.hypot(player.x - bx, player.y - by);
      if (d < 40) return true; // inside burrow
    }
    return false;
  }

  // ----------------------------------------------------------------
  // distance from the player
  // ----------------------------------------------------------------
  distTo(player) { return Math.hypot(this.x - player.x, this.y - player.y); }

  // ----------------------------------------------------------------
  // tick the Hush (dt in seconds)
  // ----------------------------------------------------------------
  tick(dt, player, world, fireX, fireY) {
    if (!this.alive) return;
    this._biteCd = Math.max(0, this._biteCd - dt);
    this.animT += dt;
    if (this.animT > 0.15) { this.animFrame = (this.animFrame + 1) % 4; this.animT = 0; }

    const playerSafe = this.isPlayerSafe(player, world);
    const fireNear = (fireX != null) ? Math.hypot(this.x - fireX, this.y - fireY) < FIRE_RADIUS : false;
    const dist = this.distTo(player);

    // if fire is lit nearby, flee
    if (fireNear && this.state !== 'dormant') {
      this.state = 'fleeing';
      this._fleeDir = {
        x: (this.x - fireX) || 1,
        y: (this.y - fireY) || 0,
      };
      const len = Math.hypot(this._fleeDir.x, this._fleeDir.y) || 1;
      this._fleeDir.x /= len; this._fleeDir.y /= len;
      this.vx = this._fleeDir.x * SPEED_FLEE;
      this.vy = this._fleeDir.y * SPEED_FLEE;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      // return to den if too far
      const d = Math.hypot(this.x - DEN.x, this.y - DEN.y);
      if (d > 900) { this.x = DEN.x; this.y = DEN.y; }
      return;
    }

    // if night and not dormant
    if (this.state === 'dormant') {
      // it stays at den
      this.vx = 0; this.vy = 0;
      return;
    }

    // hunting or wandering
    const canSee = !playerSafe && dist < SIGHT_RADIUS;
    if (canSee) {
      this.state = 'hunting';
      this._playerLastSeen = { x: player.x, y: player.y };
    } else if (this.state === 'hunting' && !canSee) {
      // lost the player, return to wandering
      this.state = 'wandering';
      this._wpIdx = 0;
    }

    if (this.state === 'hunting' && this._playerLastSeen) {
      const tx = this._playerLastSeen.x, ty = this._playerLastSeen.y;
      const dx = tx - this.x, dy = ty - this.y;
      const d = Math.hypot(dx, dy) || 1;
      this.vx = (dx / d) * SPEED_HUNT;
      this.vy = (dy / d) * SPEED_HUNT;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      // bite
      if (dist < BITE_RANGE && this._biteCd <= 0) {
        this.state = 'biting';
        this.stateTimer = 0.3;
        this._biteCd = 2.2;
      }
    } else {
      // wander: move to waypoints
      this.state = 'wandering';
      const wp = WAYPOINTS[this._wpIdx];
      const dx = wp.x - this.x, dy = wp.y - this.y;
      const d = Math.hypot(dx, dy) || 1;
      this.vx = (dx / d) * SPEED_WANDER;
      this.vy = (dy / d) * SPEED_WANDER;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (d < 20) this._wpIdx = (this._wpIdx + 1) % WAYPOINTS.length;
    }
  }

  // ----------------------------------------------------------------
  // player attacks (space / click) — returns true if the Hush was hit
  // ----------------------------------------------------------------
  strike(dmg = 1, knockbackDir = null) {
    if (!this.alive) return false;
    this.health -= dmg;
    this.knocked = 0.3;
    if (knockbackDir) {
      this.x += knockbackDir.x * 55;
      this.y += knockbackDir.y * 55;
    }
    if (this.health <= 0) {
      this.alive = false;
      this.state = 'dead';
    }
    return true;
  }

  // ----------------------------------------------------------------
  // force-enter dormant state (used by shots)
  // ----------------------------------------------------------------
  setDormant() { this.state = 'dormant'; this.alive = true; this.health = HEALTH; }
  setActive()  { this.state = 'wandering'; this.alive = true; }

  // ----------------------------------------------------------------
  // draw the Hush on canvas at screen coords (sx, sy)
  // ----------------------------------------------------------------
  draw(ctx, sx, sy) {
    if (!this.alive) {
      // draw a sleeping shadow at the den
      this._drawSleeping(ctx, sx, sy);
      return;
    }
    const fl = this.state === 'fleeing' ? -1 : 1;
    ctx.save();
    ctx.translate(sx, sy);
    if (fl < 0) ctx.scale(-1, 1);

    const bob = Math.sin(this.animFrame * Math.PI * 0.5) * 2;

    // body shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // hind segment
    ctx.fillStyle = PAL.hush;
    ctx.strokeStyle = PAL.hushEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-14, bob, 13, 11, 0.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // front segment (larger)
    ctx.beginPath();
    ctx.ellipse(6, bob, 16, 13, -0.1, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // moth-wing silhouettes (jagged)
    ctx.fillStyle = 'rgba(20,10,30,0.85)';
    const wingF = this.state === 'hunting' ? 1.4 : 1.0;
    ctx.beginPath(); // top wing
    ctx.moveTo(-2, -8 + bob);
    ctx.lineTo(-30 * wingF, -24 + bob);
    ctx.lineTo(-18 * wingF, -4 + bob);
    ctx.lineTo(-24 * wingF, 6 + bob);
    ctx.lineTo(-4, 0 + bob);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); // bottom wing
    ctx.moveTo(-2, 4 + bob);
    ctx.lineTo(-28 * wingF, 18 + bob);
    ctx.lineTo(-14 * wingF, 8 + bob);
    ctx.lineTo(-20 * wingF, -2 + bob);
    ctx.lineTo(-4, 0 + bob);
    ctx.closePath(); ctx.fill();

    // eyes — glowing amber
    ctx.fillStyle = PAL.hushEye;
    ctx.shadowColor = PAL.hushEye;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(10, -5 + bob, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(10, 5 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  // sleeping at the den (dawn)
  _drawSleeping(ctx, sx, sy) {
    ctx.save();
    ctx.translate(sx, sy);
    // a curled shadow blob
    ctx.fillStyle = 'rgba(10,10,26,0.7)';
    ctx.strokeStyle = PAL.hushEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 12, 0.4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Z's
    ctx.fillStyle = PAL.hushEye;
    ctx.font = 'bold 11px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('z', 18, -8);
    ctx.font = 'bold 9px system-ui';
    ctx.fillText('z', 24, -14);
    ctx.font = 'bold 7px system-ui';
    ctx.fillText('z', 28, -18);
    ctx.restore();
  }

  // draw proximity indicator for HUD (in screen-space, right edge)
  // returns a number 0-1 (0 = far, 1 = very close)
  proximityTo(player) {
    const d = this.distTo(player);
    return Math.max(0, 1 - d / 700);
  }
}

const SHELTER_PAD = { x: 1080, y: 680 }; // reference to world pad for safe check
