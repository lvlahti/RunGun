// Original upgrade values inspired by the card-based progression genre.
export const CARDS=[
{id:'mag',name:'Extended Magazine',icon:'•••',desc:'+2 rounds (up to 15)',color:'#ffc45b'},
{id:'fast',name:'Fastball',icon:'➶',desc:'Faster bullets, slightly slower reload',color:'#ffae75'},
{id:'toxic',name:'Venom',icon:'☣',desc:'Hits inflict poison damage for 3 seconds',color:'#80dfa0'},
{id:'power',name:'Heavy Impact',icon:'✦',desc:'Higher direct bullet damage',color:'#fa8787'},
{id:'reload',name:'Quick Reload',icon:'↻',desc:'Shorter reload cooldown',color:'#76b9ff'},
{id:'health',name:'Vitality',icon:'♥',desc:'More maximum health',color:'#f08fc8'},
{id:'speed',name:'Fleet Foot',icon:'»',desc:'Faster running speed',color:'#a6dfff'},
{id:'jump',name:'Moon Boots',icon:'↑',desc:'Higher jumps',color:'#b89aff'},
{id:'flat',name:'Steady Shot',icon:'⌁',desc:'Less projectile gravity',color:'#a7d8ff'},
{id:'leech',name:'Blood Bond',icon:'✚',desc:'Recover health when bullets hit',color:'#e9a2bd'},
{id:'rapid',name:'Rapid Fire',icon:'⚡',desc:'Shorter time between shots',color:'#ffd477'},
{id:'big',name:'Big Bullet',icon:'●',desc:'Larger projectile hit radius',color:'#e6c3a2'},
{id:'bounce',name:'Ricochet',icon:'↗',desc:'Bullets rebound from platforms',color:'#83d8d5'},
{id:'armor',name:'Armor Plate',icon:'⬡',desc:'Reduce incoming damage',color:'#a1afc8'}
];
export function statsFor(deck={}){const n=k=>Math.max(0,Number(deck[k])||0),gain=(k,cap)=>1-Math.exp(-n(k)/cap);return{mag:Math.min(15,3+2*n('mag')),speed:320*(1+.6*gain('speed',3)),jump:790*(1+.45*gain('jump',3)),hp:100+Math.round(100*gain('health',3)),bulletSpeed:850*(1+1.5*gain('fast',2)),gravity:560*(1-.82*gain('flat',2)),damage:34*(1+.85*gain('power',3)),reload:Math.max(.48,1.5*(1-.65*gain('reload',3))+.12*gain('fast',2)),interval:.18*(1-.6*gain('rapid',2)),poison: n('toxic')?6+18*gain('toxic',3):0,leech:.45*gain('leech',2),radius:2.3+6*gain('big',2),bounce:Math.min(3,n('bounce')),armor:.45*gain('armor',3)}}
