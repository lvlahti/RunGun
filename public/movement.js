// Shared fixed-step movement. Only the server decides authoritative positions and combat.
import {TICK_RATE} from './content.js';
const dt=1/TICK_RATE,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),ease=(a,b,k)=>b+(a-b)*Math.exp(-k*dt);
export function hitbox(p){const scale=p.scale??1,hw=12.76*scale,ht=37.7*scale*(p.crouched?.64:1);return{x:p.x-hw,y:p.y-ht,w:2*hw,h:ht}}
export function movePlayer(p,i,platforms){
  const base=platforms.find(s=>s.id===p.standing);if(p.on&&base){p.x+=base.dx;p.y+=base.dy}
  const scale=p.scale??1;const standing=37.7*scale;const blocked=p.crouched&&platforms.some(s=>p.x+12.76*scale>s.x&&p.x-12.76*scale<s.x+s.w&&p.y-standing<s.y+s.h&&p.y- standing*.64>s.y);p.crouched=!!i.crouch||blocked;p.crouch=ease(p.crouch||0,p.crouched?1:0,18);const move=Number(i.right)-Number(i.left);p.vx=ease(p.vx,move*(p.stats?.speed??320)*scale*(p.crouched?.48:1),move?(p.on?17:7):(p.on?20:1.5));p.coyote=p.on?.105:p.coyote-dt;if(p.jumpQueued&&p.coyote>0){p.vy=-(p.stats?.jump??790)*Math.sqrt(scale);p.coyote=0;p.on=false;p.squash=-.15}p.jumpQueued=false;p.vy=Math.min(1150,p.vy+1780*dt);
  const hw=12.76*scale,ht=standing*(p.crouched?.64:1);let nx=p.x+p.vx*dt;
  for(const s of platforms){if(p.y>s.y+.4&&p.y-ht<s.y+s.h-.4&&nx+hw>s.x&&nx-hw<s.x+s.w){if(p.vx>0&&p.x+hw<=s.x+.7){nx=s.x-hw;p.vx=0}else if(p.vx<0&&p.x-hw>=s.x+s.w-.7){nx=s.x+s.w+hw;p.vx=0}}}
  p.x=nx;let ny=p.y+p.vy*dt,land=null;p.on=false;
  for(const s of platforms){if(p.x+hw<=s.x||p.x-hw>=s.x+s.w)continue;if(p.vy>=0&&p.y<=s.y+.6&&ny>=s.y&&(!land||s.y<land.y))land=s;else if(p.vy<0&&p.y-ht>=s.y+s.h-.6&&ny-ht<=s.y+s.h){ny=s.y+s.h+ht;p.vy=0}}
  if(land){ny=land.y;p.vy=0;p.on=true}p.standing=land?.id??null;p.y=ny;p.walk=ease(p.walk,p.on?clamp(Math.abs(p.vx)/260,0,1):0,12);p.phase+=Math.max(.8,Math.abs(p.vx)/29)*dt;p.lean=ease(p.lean,clamp(p.vx/320,-1,1),10);p.air=ease(p.air,p.on?0:1,12);p.idle=ease(p.idle,p.on&&!move?1:0,6);p.aim=Math.atan2(i.aimY,i.aimX);
}
