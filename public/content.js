export const WIDTH = 1152;
export const HEIGHT = 648;
export const BODY = { halfWidth: 16, halfHeight: 22 };
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const WIN_TARGETS = [3, 5, 7];
export const TEAM_COLORS = ['#ff7640', '#52e0dd', '#f5ca68', '#b79aff'];

export const ARENAS = [
  {
    id: 'ember-docks', name: 'Ember Docks', region: 'Freight basin',
    palette: { sky: '#211421', horizon: '#a04334', sun: '#fd9660', far: '#58313a', near: '#34242f', edge: '#ea884f', steel: '#362831', line: '#6d443e', light: '#ffd0a0' },
    spawns: [{ x: 192, y: 520 }, { x: 960, y: 520 }, { x: 309, y: 403 }, { x: 841, y: 403 }],
    platforms: [
      { x: 73, y: 542, w: 1006, h: 106, hazardStripe: true },
      { x: 553, y: 482, w: 46, h: 60 },
      { x: 153, y: 425, w: 280, h: 25, oneWay: true },
      { x: 719, y: 425, w: 280, h: 25, oneWay: true },
      { x: 461, y: 321, w: 230, h: 26, oneWay: true },
      { x: 37, y: 294, w: 147, h: 22, oneWay: true },
      { x: 968, y: 294, w: 147, h: 22, oneWay: true },
    ],
  },
  {
    id: 'night-circuit', name: 'Night Circuit', region: 'Relay station',
    palette: { sky: '#12142f', horizon: '#4b3e89', sun: '#b9a1fe', far: '#332d62', near: '#211f41', edge: '#9779fc', steel: '#282541', line: '#514579', light: '#e2d4ff' },
    spawns: [{ x: 177, y: 504 }, { x: 974, y: 504 }, { x: 458, y: 402 }, { x: 694, y: 402 }],
    platforms: [
      { x: 61, y: 526, w: 423, h: 122, hazardStripe: true },
      { x: 668, y: 526, w: 423, h: 122, hazardStripe: true },
      { x: 391, y: 424, w: 370, h: 24, oneWay: true },
      { x: 58, y: 393, w: 228, h: 23, oneWay: true },
      { x: 866, y: 393, w: 228, h: 23, oneWay: true },
      { x: 242, y: 301, w: 217, h: 24, oneWay: true },
      { x: 693, y: 301, w: 217, h: 24, oneWay: true },
      { x: 498, y: 225, w: 156, h: 25, oneWay: true },
    ],
  },
  {
    id: 'saltworks', name: 'Saltworks', region: 'Tidal plant',
    palette: { sky: '#102726', horizon: '#497474', sun: '#aff4d7', far: '#315555', near: '#1b3539', edge: '#6abdaf', steel: '#23383b', line: '#426566', light: '#d3f4d2' },
    spawns: [{ x: 194, y: 466 }, { x: 958, y: 466 }, { x: 521, y: 350 }, { x: 632, y: 514 }],
    platforms: [
      { x: 110, y: 488, w: 251, h: 160, hazardStripe: true },
      { x: 791, y: 488, w: 251, h: 160, hazardStripe: true },
      { x: 420, y: 536, w: 312, h: 112, hazardStripe: true },
      { x: 237, y: 390, w: 163, h: 24, oneWay: true },
      { x: 752, y: 390, w: 163, h: 24, oneWay: true },
      { x: 467, y: 372, w: 218, h: 25, oneWay: true },
      { x: 306, y: 279, w: 185, h: 23, oneWay: true },
      { x: 661, y: 279, w: 185, h: 23, oneWay: true },
      { x: 510, y: 224, w: 132, h: 25, oneWay: true },
    ],
  },
];

export const BASE_STATS = {
  health: 100, damage: 25, ammo: 6, shotDelay: 0.29, reload: 1.10,
  speed: 330, jump: 650, shieldTime: 0.34, shieldDelay: 2.65,
  bulletSpeed: 1040, recoil: 110, bounce: 0, pellets: 1,
};

// Add and multiply apply once per drafted copy. Limits keep stacked builds playable.
export const STAT_LIMITS = { shotDelay: [0.12, 1], reload: [0.42, 3], speed: [235, 520], jump: [505, 925], shieldTime: [0.18, 0.85], shieldDelay: [1.16, 5], ammo: [3, 18], bulletSpeed: [600, 1650], pellets: [1, 3], bounce: [0, 2] };

export const CARDS = {
  hotwire: { name: 'Hotwire', mark: '↯', color: 'orange', description: 'Fire 22% faster. Deal 10% less damage.', multiply: { shotDelay: 0.78, damage: 0.90 } },
  ballast: { name: 'Ballast', mark: '+', color: 'violet', description: '+35 max health. Move 10% slower.', add: { health: 35 }, multiply: { speed: 0.90 } },
  jetstep: { name: 'Jet Step', mark: '↑', color: 'cyan', description: '+17% jump speed and +10% running speed.', multiply: { jump: 1.17, speed: 1.10 } },
  ferrite: { name: 'Ferrite', mark: '◆', color: 'orange', description: 'Deal 30% more damage. Reload 20% slower.', multiply: { damage: 1.30, reload: 1.20 } },
  deepwell: { name: 'Deep Well', mark: '▤', color: 'cyan', description: '+3 rounds per magazine. Reload 10% faster.', add: { ammo: 3 }, multiply: { reload: 0.90 } },
  afterglass: { name: 'Afterglass', mark: '◈', color: 'violet', description: 'Shields last 40% longer and recharge 15% sooner.', multiply: { shieldTime: 1.40, shieldDelay: 0.85 } },
  ricochet: { name: 'Switchback', mark: '↗', color: 'cyan', description: 'Shots bounce off one more surface. Deal 12% less damage.', add: { bounce: 1 }, multiply: { damage: 0.88 } },
  scatter: { name: 'Fracture', mark: '✦', color: 'orange', maxCopies: 1, description: 'Fire two pellets per shot, each at 65% damage.', add: { pellets: 1 }, multiply: { damage: 0.65 } },
  overdrive: { name: 'Overdrive', mark: '»', color: 'violet', description: 'Projectiles travel 25% faster and knock targets back harder.', multiply: { bulletSpeed: 1.25, recoil: 1.32 } },
};
