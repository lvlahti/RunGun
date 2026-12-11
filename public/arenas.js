import {maps} from './content.js';
// Mirrored layouts: rows specify centered platform or paired offset platforms.
const layouts=[
[[630,1080,0],[480,210,300],[340,230,0],[180,150,280]],
[[640,280,440],[550,220,120],[420,160,320],[280,200,0],[150,130,360]],
[[635,1000,0],[510,140,420],[435,190,180],[290,160,350],[160,220,0]],
[[640,320,380],[545,210,0],[435,180,360],[320,140,150],[205,160,420]],
[[630,1060,0],[485,150,360],[390,260,0],[245,180,245],[115,130,440]],
[[635,340,385],[550,170,110],[435,220,375],[305,200,0],[175,145,260]],
[[635,270,425],[550,150,155],[460,160,355],[340,180,0],[210,145,300]],
[[640,1020,0],[515,190,300],[390,165,135],[270,155,420],[155,240,0]],
[[640,300,430],[555,210,130],[435,160,325],[305,185,0],[190,150,380]],
[[635,330,385],[550,230,0],[455,150,350],[335,180,170],[215,150,420]],
[[635,290,420],[545,150,180],[430,165,365],[310,210,0],[180,155,300]],
[[635,980,0],[500,170,370],[380,130,140],[255,210,300],[120,160,0]],
[[635,260,435],[540,170,155],[430,200,365],[310,160,0],[180,190,270]],
[[640,290,420],[535,160,140],[420,140,360],[300,190,0],[185,150,280]]
];
export function makeArena(index,sides=2){const d=maps[index],dense=sides>2,scale=dense?(sides>8?.65:.75):1,p=[];function add(cx,y,w,type,mirror=0){let s={x:cx-w/2,y,w,h:dense?17:23};if(type==='breakable')Object.assign(s,{type,hp:4});if(type==='rope')s.rope=Math.max(0,y-105);if(type==='moving')Object.assign(s,{type,axis:'y',amplitude:22,period:4.4,phase:0});p.push(s)}
 layouts[index].forEach(([y,w,off],i)=>{let type=i===0?null:((index+i)%7===0?'moving':(index+i)%5===0?'breakable':(index+i)%4===0?'rope':null);if(dense&&i>0)w=Math.round(w*.8);if(off){add(640-off,y,w,type,-1);add(640+off,y,w,type,1)}else add(640,y,w,type)});
 if(dense){for(const [y,off] of [[585,280],[365,510],[230,100],[85,420]]){const w=92;if(!p.some(s=>Math.abs(s.y-y)<42&&Math.abs(s.x+s.w/2-(640-off))<(s.w+w)/2+12||Math.abs(s.y-y)<42&&Math.abs(s.x+s.w/2-(640+off))<(s.w+w)/2+12)){add(640-off,y,w,null);add(640+off,y,w,null)}}}
 // Bottom gaps remain hazardous on lava/void maps; a central stepping stone provides a route.
 if(!p.some(s=>s.y>=560&&s.x<640&&s.x+s.w>640))add(640,605,dense?120:155,null);
 return {...d,width:1280,height:720,scale,p:p.map((s,id)=>({...s,id,ox:s.x,oy:s.y,maxHp:s.hp,dx:0,dy:0})),t:[]}}
