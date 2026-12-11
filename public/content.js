export const WIDTH = 1152;
export const HEIGHT = 648;
export const TICK_RATE = 60;
export const BODY = { halfWidth: 19, halfHeight: 22 };
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const WIN_TARGETS = [3, 5, 7];
export const TEAM_COLORS = ['#ff759b', '#54e2c2', '#ffc861', '#ad92fc'];

export const AVATARS = [
  { id: 'kite', name: 'Kite', color: TEAM_COLORS[0], outline: [[-23,-12],[-14,-25],[4,-28],[22,-15],[18,3],[6,15],[-15,11],[-23,1]] },
  { id: 'bean', name: 'Bean', color: TEAM_COLORS[1], outline: [[-20,-17],[-9,-27],[10,-26],[22,-15],[24,-1],[13,13],[-9,15],[-23,4]] },
  { id: 'nib', name: 'Nib', color: TEAM_COLORS[2], outline: [[-23,-7],[-10,-20],[-4,-29],[8,-22],[21,-17],[17,-4],[23,6],[9,15],[-12,10]] },
  { id: 'tab', name: 'Tab', color: TEAM_COLORS[3], outline: [[-24,-16],[-14,-16],[-13,-27],[9,-27],[11,-18],[23,-18],[24,5],[13,14],[-14,13],[-23,4]] },
];

export const ARENAS = [
  {
    id: 'kite-lanes', name: 'Kite Lanes', region: 'Tethered platforms', motif: 'loops',
    palette: { sky: '#171525', glow: '#403455', slab: '#70628c', edge: '#b9a3ea', ink: '#302941', light: '#e7d9ff', accent: '#e2fa96' },
    spawns: [{ x: 215, y: 504 }, { x: 936, y: 504 }, { x: 238, y: 363 }, { x: 897, y: 286 }],
    platforms: [
      { x: 106, y: 526, w: 304, h: 30 },
      { x: 756, y: 526, w: 290, h: 30 },
      { x: 480, y: 565, w: 169, h: 23, oneWay: true },
      { x: 133, y: 385, w: 206, h: 24, oneWay: true },
      { x: 809, y: 308, w: 188, h: 23, oneWay: true },
      { x: 449, y: 380, w: 202, h: 24, oneWay: true, motion: { x: 75, y: 24, period: 6.1, phase: .4 }, tether: { x: 550, y: 155 } },
      { x: 718, y: 436, w: 104, h: 19, oneWay: true, motion: { y: 32, period: 4.8, phase: 1.3 }, tether: { x: 770, y: 226 } },
    ],
  },
  {
    id: 'loopwell', name: 'Loopwell', region: 'Counterweight lifts', motif: 'rings',
    palette: { sky: '#141f23', glow: '#2e4a40', slab: '#507f75', edge: '#8bd5b5', ink: '#243d3a', light: '#d9fce5', accent: '#f8e5a0' },
    spawns: [{ x: 179, y: 514 }, { x: 957, y: 514 }, { x: 211, y: 347 }, { x: 940, y: 368 }],
    platforms: [
      { x: 80, y: 536, w: 299, h: 33 },
      { x: 779, y: 536, w: 292, h: 33 },
      { x: 119, y: 369, w: 187, h: 23, oneWay: true },
      { x: 868, y: 390, w: 162, h: 23, oneWay: true },
      { x: 355, y: 457, w: 173, h: 24, oneWay: true, motion: { y: 65, period: 5.4, phase: -.4 } },
      { x: 628, y: 439, w: 155, h: 24, oneWay: true, motion: { y: 68, period: 5.4, phase: 2.74 } },
      { x: 461, y: 281, w: 213, h: 25, oneWay: true },
    ],
  },
  {
    id: 'pinwheel', name: 'Pinwheel Steps', region: 'Spring platforms', motif: 'petals',
    palette: { sky: '#2b1b27', glow: '#553044', slab: '#995d71', edge: '#e8a0a8', ink: '#532c45', light: '#ffdbcb', accent: '#ffe574' },
    spawns: [{ x: 222, y: 536 }, { x: 972, y: 470 }, { x: 442, y: 370 }, { x: 710, y: 291 }],
    platforms: [
      { x: 111, y: 558, w: 292, h: 32 },
      { x: 852, y: 492, w: 206, h: 30 },
      { x: 363, y: 392, w: 186, h: 24, oneWay: true },
      { x: 619, y: 313, w: 184, h: 22, oneWay: true },
      { x: 204, y: 451, w: 104, h: 20, oneWay: true, spring: 1000 },
      { x: 709, y: 485, w: 106, h: 21, oneWay: true, spring: 990 },
      { x: 908, y: 336, w: 154, h: 21, oneWay: true },
      { x: 487, y: 536, w: 132, h: 23, oneWay: true },
    ],
  },
  {
    id: 'ribbon-yard', name: 'Ribbon Yard', region: 'Moving cover lanes', motif: 'weave',
    palette: { sky: '#1a2030', glow: '#39486b', slab: '#626f9c', edge: '#a1b4fb', ink: '#323958', light: '#d7e4fc', accent: '#f5b8ed' },
    spawns: [{ x: 189, y: 520 }, { x: 946, y: 520 }, { x: 272, y: 362 }, { x: 854, y: 351 }],
    platforms: [
      { x: 101, y: 542, w: 945, h: 28 },
      { x: 389, y: 479, w: 60, h: 63 },
      { x: 715, y: 501, w: 49, h: 41 },
      { x: 181, y: 384, w: 178, h: 21, oneWay: true },
      { x: 769, y: 373, w: 158, h: 22, oneWay: true },
      { x: 460, y: 324, w: 193, h: 24, oneWay: true, motion: { x: 105, period: 5.1, phase: .35 } },
      { x: 310, y: 253, w: 119, h: 21, oneWay: true },
      { x: 674, y: 235, w: 138, h: 21, oneWay: true },
    ],
  },
];

export function arenaPlatforms(arena, tick) {
  return arena.platforms.map(platform => {
    const motion = platform.motion;
    if (!motion) return platform;
    const amount = Math.sin(tick / TICK_RATE * 2 * Math.PI / motion.period + (motion.phase ?? 0));
    return { ...platform, x: platform.x + (motion.x ?? 0) * amount, y: platform.y + (motion.y ?? 0) * amount };
  });
}

export const BASE_STATS = {
  health: 100, damage: 25, ammo: 6, shotDelay: .29, reload: 1.10,
  speed: 355, jump: 755, shieldTime: .36, shieldDelay: 2.65,
  bulletSpeed: 1080, recoil: 255, bounce: 0, pellets: 1,
};

// Add and multiply apply once per drafted copy. Limits keep stacked builds playable.
export const STAT_LIMITS = { shotDelay: [.12, 1], reload: [.42, 3], speed: [235, 560], jump: [505, 980], shieldTime: [.18, .85], shieldDelay: [1.16, 5], ammo: [3, 18], bulletSpeed: [600, 1650], pellets: [1, 3], bounce: [0, 2] };

export const CARDS = {
  hotwire: { name: 'Hotwire', mark: '↯', color: 'orange', description: 'Fire 22% faster. Deal 10% less damage.', multiply: { shotDelay: .78, damage: .90 } },
  ballast: { name: 'Ballast', mark: '+', color: 'violet', description: '+35 max health. Move 10% slower.', add: { health: 35 }, multiply: { speed: .90 } },
  jetstep: { name: 'Jet Step', mark: '↑', color: 'cyan', description: '+17% jump speed and +10% running speed.', multiply: { jump: 1.17, speed: 1.10 } },
  ferrite: { name: 'Ferrite', mark: '◆', color: 'orange', description: 'Deal 30% more damage. Reload 20% slower.', multiply: { damage: 1.30, reload: 1.20 } },
  deepwell: { name: 'Deep Well', mark: '▤', color: 'cyan', description: '+3 rounds per magazine. Reload 10% faster.', add: { ammo: 3 }, multiply: { reload: .90 } },
  afterglass: { name: 'Afterglass', mark: '◈', color: 'violet', description: 'Shields last 40% longer and recharge 15% sooner.', multiply: { shieldTime: 1.40, shieldDelay: .85 } },
  ricochet: { name: 'Switchback', mark: '↗', color: 'cyan', description: 'Shots bounce off one more surface. Deal 12% less damage.', add: { bounce: 1 }, multiply: { damage: .88 } },
  scatter: { name: 'Fracture', mark: '✦', color: 'orange', maxCopies: 1, description: 'Fire two pellets per shot, each at 65% damage.', add: { pellets: 1 }, multiply: { damage: .65 } },
  overdrive: { name: 'Overdrive', mark: '»', color: 'violet', description: 'Projectiles travel 25% faster and knock targets back harder.', multiply: { bulletSpeed: 1.25, recoil: 1.32 } },
};
