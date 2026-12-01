// gather.js — interactions for gathering from nodes and eating food.
import { PAL } from './shared.js';
import { Sound } from './sound.js';

// gather action (called from main when player presses E near a node)
export function tryGather(player, world, hud) {
  const node = world.nearestNode(player.x, player.y, 30);
  if (!node) return false;
  if (node.gathered >= node.maxGather) {
    hud.showMsg('Nothing left here.');
    return false;
  }
  const reward = world.doGather(node, 1);
  if (!reward) return false;
  player.give(reward.type, reward.qty);

  // sound
  if (reward.type === 'wood')   Sound.chop();
  else if (reward.type === 'berry') Sound.gatherBerry();
  else if (reward.type === 'stone') Sound.gatherStone();
  else if (reward.type === 'tinder') Sound.gatherTinder();

  const names = { wood: 'wood', berry: 'berries', stone: 'stone', tinder: 'tinder' };
  hud.showMsg(`+${reward.qty} ${names[reward.type] || reward.type}`);
  return true;
}

// tryEat — player tries to eat a berry from inventory (E key while not near a node)
export function tryEat(player, hud) {
  if (player.eat()) {
    Sound.eat();
    hud.showMsg('Yum! +28 hunger');
    return true;
  }
  hud.showMsg('No food.');
  return false;
}

// tryFeedFire — player presses E while near the hearth and has wood
export function tryFeedFire(player, world, hud) {
  if (!world.fire || !world.fire.lit) { hud.showMsg('No fire.'); return false; }
  if (!player.has('wood')) { hud.showMsg('Need wood.'); return false; }
  player.take('wood');
  world.feedFire();
  Sound.build();
  hud.showMsg('+fuel');
  return true;
}
