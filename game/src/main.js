// main.js — Ember Valley: game loop, input, camera, shot mode, victory/game-over.
// All other modules are imported here. The page is driven from this file.
import { TILE, WORLD, PAL, VIEW } from './shared.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Hush } from './creatures.js';
import { DayNight } from './daynight.js';
import { HUD } from './hud.js';
import { Sound } from './sound.js';
import { tryGather, tryEat, tryFeedFire } from './gather.js';
import { tryBuild, getRecipeList } from './build.js';
import { applyShot, SHOTS } from './shots.js';

// ----------------------------------------------------------------
// canvas setup
// ----------------------------------------------------------------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

// ----------------------------------------------------------------
// game state
// ----------------------------------------------------------------
const game = {
  mode: 'play',     // 'play' | 'shot'
  shotName: null,
  victory: false,
  gameover: false,
  nightsSurvived: 0,
  lastPhase: 0,
  nightEntered: false,
};

let world, player, hush, dayNight, hud;
let running = false;

// ----------------------------------------------------------------
// camera — world coord of the screen centre
// ----------------------------------------------------------------
const cam = { x: 250, y: 480 };

// ----------------------------------------------------------------
// input
// ----------------------------------------------------------------
const keys = {};
let _mouseX = 0, _mouseY = 0;
let _actionPending = null; // { type, ... } set by key/mouse

document.addEventListener('keydown', e => {
  if (['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) {
    if (!keys[e.code]) {
      keys[e.code] = true;
      player.pressKey(e.code);
      Sound.unlock();
    }
    e.preventDefault();
  }
  if (e.code === 'KeyE') { _actionPending = { type: 'E' }; Sound.unlock(); }
  if (e.code === 'KeyB') {
    hud.toggleBuildMode();
    if (hud.buildMode) {
      hud.setBuildCard(getRecipeList(player)[0]); // show first recipe
    }
    Sound.unlock();
  }
  if (e.code === 'Space') { _actionPending = { type: 'Space' }; Sound.unlock(); }
  if ((e.code === 'Enter') && (game.victory || game.gameover)) resetGame();
  e.preventDefault();
});
document.addEventListener('keyup', e => {
  keys[e.code] = false;
  player.releaseKey(e.code);
});

// mouse click on canvas → interact / fight
canvas.addEventListener('click', e => {
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (VIEW.w / rect.width);
  const my = (e.clientY - rect.top) * (VIEW.h / rect.height);
  _mouseX = mx; _mouseY = my;
  _actionPending = { type: 'click', mx, my };
  Sound.unlock();
});

// ----------------------------------------------------------------
// world-to-screen helpers
// ----------------------------------------------------------------
function ws(wx, wy) {
  return { sx: wx - cam.x + VIEW.w / 2, sy: wy - cam.y + VIEW.h / 2 };
}

// ----------------------------------------------------------------
// init
// ----------------------------------------------------------------
function init() {
  world   = new World();
  player = new Player();
  hush   = new Hush();
  dayNight = new DayNight();
  hud    = new HUD();
  // at start of game, campfire is pre-built and lit (as required)
  world.buildCampfire();
  game.victory = false;
  game.gameover = false;
  game.nightsSurvived = 0;
  game.lastPhase = 0;
  game.nightEntered = false;
}

// ----------------------------------------------------------------
// reset after game-over or victory
// ----------------------------------------------------------------
function resetGame() {
  init();
}

// ----------------------------------------------------------------
// apply shot mode from URL params
// ----------------------------------------------------------------
function checkShotMode() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return;
  game.mode = 'shot';
  game.shotName = shot;
  document.body.classList.add('shot');
}

// ----------------------------------------------------------------
// update — one tick of the simulation (dt in seconds)
// ----------------------------------------------------------------
function update(dt) {
  if (game.mode === 'shot') return; // time frozen in shot mode

  // --- player movement
  player.move(dt);

  // --- day/night
  dayNight.tick(dt);

  // detect night transition (to start the threat)
  if (!dayNight.night && game.lastPhase >= 0.5) {
    // just became day; Hush goes dormant
    hush.setDormant();
    game.nightsSurvived++;
    Sound.dawnBell();
    if (game.nightsSurvived >= 3 && world.builtBurrow) {
      game.victory = true;
      Sound.victory();
    }
  }
  // entering night
  if (dayNight.night && !game.nightEntered) {
    game.nightEntered = true;
    hush.setActive();
    Sound.hushGrowl();
  }
  if (!dayNight.night) game.nightEntered = false;
  game.lastPhase = dayNight.phase;

  // --- fire fuel consumption
  world.tickFire(dt);

  // --- cold damage if no fire or shelter at night
  if (dayNight.night) {
    const nearFire = world.fire && world.fire.lit &&
      Math.hypot(player.x - world.fire.x, player.y - world.fire.y) < 220;
    const inShelter = world.builtBurrow &&
      Math.hypot(player.x - 1080, player.y - 680) < 40;
    if (!nearFire && !inShelter) {
      // cold wind — hunger drops faster
      player.hunger = Math.max(0, player.hunger - 1.5 * dt);
      if (Math.random() < 0.002) Sound.wind();
    }
    // Hush is active
    hush.tick(dt, player, world,
      world.fire && world.fire.lit ? world.fire.x : null,
      world.fire && world.fire.lit ? world.fire.y : null);
    // Hush bites
    if (hush.state === 'biting') {
      player.hurt(12, hush.x);
      hush.state = 'hunting';
      Sound.bite();
      if (player.dead) { game.gameover = true; Sound.gameOver(); }
    }
    // player fights back with Space
    if (_actionPending && _actionPending.type === 'Space') {
      const hit = hush.strike(1, { x: player.facing, y: 0 });
      if (hit) { Sound.fightHit(); hud.showMsg('Hit!'); }
    }
  } else {
    hush.setDormant();
  }

  // --- hunger & health tick
  player.tick(dt, dayNight.night ? 1 : 0);
  if (player.dead) { game.gameover = true; Sound.gameOver(); }

  // --- player actions
  if (_actionPending) {
    const a = _actionPending;
    if (a.type === 'E') {
      // gather if near node
      if (!tryGather(player, world, hud)) {
        // otherwise try to feed fire
        if (!tryFeedFire(player, world, hud)) {
          // otherwise eat
          tryEat(player, hud);
        }
      }
    } else if (a.type === 'Space') {
      // fight Hush (already handled above)
    } else if (a.type === 'click') {
      // clicking on a node → gather
      // convert screen click to world coords
      const wx = a.mx + cam.x - VIEW.w / 2;
      const wy = a.my + cam.y - VIEW.h / 2;
      // find a node near this world pos
      const node = world.nearestNode(wx, wy, 30);
      if (node && !node.gathered || node && node.gathered < node.maxGather) {
        const reward = world.doGather(node, 1);
        if (reward) { player.give(reward.type, reward.qty); hud.showMsg(`+${reward.qty} ${reward.type}`); }
      } else {
        // click fight the Hush if clicking on it
        const hd = Math.hypot(a.mx - (hush.x - cam.x + VIEW.w/2),
                              a.my - (hush.y - cam.y + VIEW.h/2));
        if (hd < 30 && hush.alive && dayNight.night) {
          const hit = hush.strike(1, { x: player.facing, y: 0 });
          if (hit) { Sound.fightHit(); hud.showMsg('Hit!'); }
        } else {
          // try building (if near foundation)
          tryBuild(player, world, hud);
        }
      }
    }
    _actionPending = null;
  }

  // --- build mode interaction at foundations
  if (hud.buildMode) {
    const f = world.foundationHere(player.x, player.y);
    if (f) hud.setBuildCard(getRecipeList(player).find(r =>
      (f.type === 'fire_ring' && r.id === 'campfire') ||
      (f.type === 'shelter_pad' && r.id === 'burrow')
    ));
    if (_actionPending && _actionPending.type === 'E') {
      if (tryBuild(player, world, hud)) hud.toggleBuildMode();
    }
  }

  // --- update camera
  cam.x += (player.x - cam.x) * Math.min(1, 6 * dt);
  cam.y += (player.y - cam.y) * Math.min(1, 6 * dt);
  // clamp camera to world bounds
  cam.x = Math.max(VIEW.w / 2, Math.min(WORLD.w - VIEW.w / 2, cam.x));
  cam.y = Math.max(VIEW.h / 2, Math.min(WORLD.h - VIEW.h / 2, cam.y));

  hud.tick(dt);

  // fire crackle sound (approx every 0.5 s)
  if (world.fire && world.fire.lit && Math.random() < dt * 2.5) Sound.crackle();
}

// ----------------------------------------------------------------
// render — draws everything to the canvas
// ----------------------------------------------------------------
function render() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);

  // --- sky & background (drawn in screen space)
  dayNight.drawSky(ctx);

  // --- world terrain
  world.drawTerrain(ctx, dayNight.phase, cam.x, cam.y);

  // --- fire warm glow overlay
  if (world.fire && world.fire.lit) {
    dayNight.drawFireGlow(ctx, world.fire.x, world.fire.y, cam.x, cam.y);
  }

  // --- world nodes (gather nodes + buildings)
  world.drawGatherNodes(ctx, cam.x, cam.y);
  world.drawBuildings(ctx, cam.x, cam.y);

  // --- gate marker
  {
    const { sx, sy } = ws(250, 480);
    ctx.fillStyle = PAL.wood;
    ctx.strokeStyle = PAL.bark;
    ctx.lineWidth = 2;
    ctx.fillRect(sx - 4, sy - 20, 8, 40);
    ctx.beginPath(); ctx.arc(sx, sy - 22, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAL.muted;
    ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('GATE', sx, sy + 34);
  }

  // --- den marker
  {
    const { sx, sy } = ws(1100, 780);
    ctx.fillStyle = '#1a1a2a';
    ctx.strokeStyle = PAL.hushEdge;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 24, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAL.hushEye;
    ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('DEN', sx, sy + 4);
  }

  // --- player
  const { sx: psx, sy: psy } = ws(player.x, player.y);
  player.draw(ctx, psx, psy);

  // --- Hush
  if (dayNight.night || hush.state !== 'dormant' || hush.alive) {
    const { sx: hsx, sy: hsy } = ws(hush.x, hush.y);
    hush.draw(ctx, hsx, hsy);
  }

  // --- HUD (drawn last, on top of everything)
  hud.draw(ctx, player, dayNight, hush, world);

  // --- victory overlay
  if (game.victory) {
    _drawVictory(ctx);
  }

  // --- game-over overlay
  if (game.gameover) {
    _drawGameOver(ctx);
  }
}

function _drawVictory(ctx) {
  ctx.fillStyle = 'rgba(5,8,25,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  const cx = VIEW.w / 2, cy = VIEW.h / 2;
  ctx.fillStyle = 'rgba(10,15,40,0.88)';
  ctx.strokeStyle = PAL.calm;
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 280, cy - 100, 560, 190, 14);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('THE VALLEY SLEEPS', cx, cy - 36);
  ctx.fillStyle = PAL.muted;
  ctx.font = '18px system-ui';
  ctx.fillText('The Hush is gone. The hearth burns. The sun returns.', cx, cy + 6);
  ctx.fillStyle = PAL.vest;
  ctx.font = 'bold 16px system-ui';
  ctx.fillText('PRESS ENTER TO PLAY AGAIN', cx, cy + 52);
}

function _drawGameOver(ctx) {
  ctx.fillStyle = 'rgba(5,8,25,0.70)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  const cx = VIEW.w / 2, cy = VIEW.h / 2;
  ctx.fillStyle = 'rgba(10,15,40,0.88)';
  ctx.strokeStyle = PAL.danger;
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 220, cy - 80, 440, 160, 14);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = PAL.danger;
  ctx.font = 'bold 36px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('THE VALLEY SLEEPS NO MORE', cx, cy - 28);
  ctx.fillStyle = PAL.muted;
  ctx.font = '18px system-ui';
  ctx.fillText('The Hush has claimed the night.', cx, cy + 10);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui';
  ctx.fillText('PRESS ENTER TO TRY AGAIN', cx, cy + 52);
}

function roundRect(ctx, x, y, w, h, r) {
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

// ----------------------------------------------------------------
// main loop
// ----------------------------------------------------------------
let lastTime = 0;
function loop(ts) {
  const dt = Math.min((ts - lastTime) / 1000, 0.05); // cap at 50 ms
  lastTime = ts;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

// ----------------------------------------------------------------
// start
// ----------------------------------------------------------------
init();
checkShotMode();

if (game.mode === 'shot') {
  function shotLoop() { render(); requestAnimationFrame(shotLoop); }
  const params = new URLSearchParams(window.location.search);
  const seed = parseInt(params.get('seed') || '1', 10);
  applyShot(game.shotName, seed, game);
  // expose game state for debugging
  window._game = game;
  // render the first frame immediately, then start the loop
  render();
  requestAnimationFrame(shotLoop);
} else {
  // unlock audio on first interaction
  document.addEventListener('click', () => Sound.unlock(), { once: true });
  document.addEventListener('keydown', () => Sound.unlock(), { once: true });
  running = true;
  requestAnimationFrame(ts => { lastTime = ts; loop(ts); });
}
