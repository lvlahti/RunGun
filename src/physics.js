import { BODY, HEIGHT, WIDTH } from '../public/content.js';

const GRAVITY = 1660;
const RUN_ACCELERATION = 2950;
const AIR_ACCELERATION = 1460;
const MAX_FALL_SPEED = 970;
const LANDING_TOLERANCE = .001;
const { halfWidth, halfHeight } = BODY;

export const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

export function movePlayer(player, platforms, previousPlatforms, dt) {
  const { stats, input } = player;
  const support = player.grounded ? player.support : -1;
  const platformBefore = previousPlatforms[support];
  const platformNow = platforms[support];
  const carryX = platformNow && platformBefore ? platformNow.x - platformBefore.x : 0;
  const carryY = platformNow && platformBefore ? platformNow.y - platformBefore.y : 0;
  const direction = Number(input.right) - Number(input.left);
  const acceleration = player.grounded ? RUN_ACCELERATION : AIR_ACCELERATION;
  player.vx += clamp(direction * stats.speed - player.vx, -acceleration * dt, acceleration * dt);
  player.knockX *= Math.exp(-5.7 * dt);
  if (player.grounded) player.coyote = 0.085;
  player.coyote = Math.max(0, player.coyote - dt);
  player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);
  if (player.jumpBuffer > 0 && player.coyote > 0 && !player.jumped) {
    player.vy = -stats.jump;
    player.jumpBuffer = 0;
    player.coyote = 0;
    player.jumped = true;
  }

  const oldX = player.x;
  player.y += carryY;
  const horizontal = (player.vx + player.knockX) * dt + carryX;
  let nextX = clamp(oldX + horizontal, halfWidth, WIDTH - halfWidth);
  for (const platform of platforms) {
    if (platform.oneWay || player.y + halfHeight <= platform.y || player.y - halfHeight >= platform.y + platform.h) continue;
    if (horizontal > 0 && oldX + halfWidth <= platform.x && nextX + halfWidth > platform.x) {
      nextX = platform.x - halfWidth;
    }
    if (horizontal < 0 && oldX - halfWidth >= platform.x + platform.w && nextX - halfWidth < platform.x + platform.w) {
      nextX = platform.x + platform.w + halfWidth;
    }
  }
  if (nextX !== oldX + horizontal) {
    player.vx = 0;
    player.knockX = 0;
  }
  player.x = nextX;

  const oldY = player.y;
  player.vy = Math.min(player.vy + GRAVITY * dt, MAX_FALL_SPEED);
  let nextY = oldY + player.vy * dt;
  player.grounded = false;
  player.support = -1;
  player.springing = false;
  for (const [index, platform] of platforms.entries()) {
    if (nextX + halfWidth <= platform.x || nextX - halfWidth >= platform.x + platform.w) continue;
    const previousTop = index === support ? platform.y : previousPlatforms[index].y;
    if (player.vy >= 0 && oldY + halfHeight <= previousTop + LANDING_TOLERANCE && nextY + halfHeight >= platform.y) {
      nextY = platform.y - halfHeight;
      player.grounded = true;
      player.support = index;
      player.jumped = false;
    }
    if (!platform.oneWay && player.vy < 0 && oldY - halfHeight >= platform.y + platform.h && nextY - halfHeight < platform.y + platform.h) {
      nextY = platform.y + platform.h + halfHeight;
    }
  }
  if (nextY !== oldY + player.vy * dt || player.grounded) player.vy = 0;
  player.y = Math.max(halfHeight, nextY);
  if (nextY < halfHeight) player.vy = 0;
  const spring = platforms[player.support]?.spring;
  if (spring) {
    player.vy = -spring;
    player.grounded = false;
    player.support = -1;
    player.jumped = true;
    player.springing = true;
  }
  return player.y < HEIGHT + 76;
}

// Return where a ray first enters the box during this tick, including its surface normal.
export function traceBox(x, y, dx, dy, box, padding = 0) {
  let entry = 0;
  let exit = 1;
  let nx = 0;
  let ny = 0;
  for (const [position, delta, min, max, axis] of [
    [x, dx, box.x - padding, box.x + box.w + padding, 'x'],
    [y, dy, box.y - padding, box.y + box.h + padding, 'y'],
  ]) {
    if (delta === 0) {
      if (position < min || position > max) return null;
      continue;
    }
    const first = (min - position) / delta;
    const second = (max - position) / delta;
    const near = Math.min(first, second);
    if (near >= entry) {
      entry = near;
      nx = axis === 'x' ? -Math.sign(delta) : 0;
      ny = axis === 'y' ? -Math.sign(delta) : 0;
    }
    exit = Math.min(exit, Math.max(first, second));
    if (exit < entry) return null;
  }
  return { t: entry, nx, ny };
}

export function traceBullet(bullet, players, platforms, dx, dy) {
  let hit = null;
  for (const platform of platforms) {
    const impact = traceBox(bullet.x, bullet.y, dx, dy, platform, bullet.radius);
    if (impact && (!hit || impact.t < hit.t)) hit = impact;
  }
  for (const player of players) {
    if (!player.alive || player.id === bullet.owner) continue;
    const shield = player.shield > 0 ? 9 : 0;
    const impact = traceBox(bullet.x, bullet.y, dx, dy, {
      x: player.x - halfWidth, y: player.y - halfHeight,
      w: halfWidth * 2, h: halfHeight * 2,
    }, bullet.radius + shield);
    if (impact && (!hit || impact.t < hit.t)) hit = { ...impact, player };
  }
  return hit;
}
