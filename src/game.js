import { maps, MAX_PLAYERS, TICK_RATE } from '../public/content.js';
const dt=1/TICK_RATE, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), ease=(a,b,k)=>b+(a-b)*Math.exp(-k*dt);
const TEAM_COLORS=['#fa747b','#76b9ff','#75d9aa','#ffc45b','#b89aff','#f08fc8','#e7e9ee','#46d5dc'];
const blank=()=>({left:false,right:false,jump:false,shoot:false,aimX:1,aimY:0});
const sanitizeLook=v=>({color:typeof v?.color==='string'&&/^#[0-9a-f]{6}$/i.test(v.color)?v.color:'#ffc45b',...Object.fromEntries(['eyes','nose','mouth','brows','beard'].map(k=>[k,Number.isInteger(v?.[k])&&v[k]>=0&&v[k]<10?v[k]:k==='nose'||k==='brows'?1:0]))});
export function segment(x,y,dx,dy,b){let lo=0,hi=1;for(const [o,d,min,max] of [[x,dx,b.x,b.x+b.w],[y,dy,b.y,b.y+b.h]]){if(Math.abs(d)<1e-8){if(o<min||o>max)return null;continue}let a=(min-o)/d,c=(max-o)/d;if(a>c)[a,c]=[c,a];lo=Math.max(lo,a);hi=Math.min(hi,c);if(lo>hi)return null}return lo}
function arena(index,count){
 const d=maps[index], sections=count>8?3:2, p=[];
 for(let i=0;i<sections;i++){
  const offset=i*1280;
  for(const s of d.p)p.push({...s,x:s.x+offset,phase:(s.phase||0)+i*.6});
  if(i<sections-1){p.push({x:offset+1180,y:615,w:200,h:24},{x:offset+1180,y:445,w:200,h:22});}
 }
 return {...d,width:sections*1280,height:720,p:p.map((s,id)=>({...s,id,ox:s.x,oy:s.y,maxHp:s.hp,dx:0,dy:0})),t:[]};
}
export class Room{
 constructor(code){this.code=code;this.players=new Map();this.host=null;this.phase='lobby';this.mode='ffa';this.arenaId=0;this.target=15;this.tick=0;this.time=0;this.bullets=[];this.events=[];this.scores=Array(8).fill(0);this.winners=[];this.nextBullet=0;this.map=arena(0,2)}
 addPlayer(id,name,look){if(this.players.size>=MAX_PLAYERS||this.phase!=='lobby')return false;let p={id,name,look:sanitizeLook(look),team:0,connected:true,kills:0,deaths:0,input:blank(),lastInput:0};this.players.set(id,p);this.host??=id;return true}
 removePlayer(id){this.players.delete(id);this.bullets=this.bullets.filter(b=>b.owner!==id);if(this.host===id)this.host=[...this.players.values()].find(p=>p.connected)?.id??this.players.keys().next().value??null;if(this.phase==='playing'&&this.players.size<2)this.finish();else if(this.phase==='playing'&&this.mode==='teams'&&new Set([...this.players.values()].map(p=>p.team)).size<2)this.finish()}
 setConnected(id,connected){let p=this.players.get(id);if(!p)return;p.connected=connected;p.input=blank();p.jumpQueued=false;if(!connected&&this.host===id)this.host=[...this.players.values()].find(q=>q.connected)?.id??id;if(connected&&!this.players.get(this.host)?.connected)this.host=id}
 configure(id,target,arenaId,mode){if(id!==this.host||this.phase!=='lobby')return false;if(target!==undefined&&(!Number.isInteger(target)||target<1||target>100))return false;if(arenaId!==undefined&&(!Number.isInteger(arenaId)||!maps[arenaId]))return false;if(mode!==undefined&&!['ffa','teams'].includes(mode))return false;if(target!==undefined)this.target=target;if(arenaId!==undefined)this.arenaId=arenaId;if(mode!==undefined)this.mode=mode;return true}
 team(id,team){if(this.phase!=='lobby'||!Number.isInteger(team)||team<0||team>7||!this.players.has(id))return false;this.players.get(id).team=team;return true}
 appearance(id,look){if(this.phase!=='lobby'||!this.players.has(id))return false;this.players.get(id).look=sanitizeLook(look);return true}
 spawn(p){const others=[...this.players.values()].filter(q=>q!==p&&!q.dead&&Number.isFinite(q.x));let candidates=this.map.p.filter(s=>!s.type&&s.w>=75&&s.y>70).flatMap(s=>Array.from({length:Math.max(1,Math.floor(s.w/95))},(_,i,a)=>({x:s.x+s.w*(i+.5)/Math.max(1,Math.floor(s.w/95)),y:s.y})));candidates=candidates.filter(c=>!this.map.p.some(s=>c.x+15>s.x&&c.x-15<s.x+s.w&&c.y-44<s.y+s.h&&c.y>s.y+.1));let best=candidates.sort((a,b)=>distance(b)-distance(a))[0]??{x:100,y:100};function distance(c){return others.length?Math.min(...others.map(q=>Math.hypot(c.x-q.x,c.y-q.y))):Math.random()}Object.assign(p,{x:best.x,y:best.y,vx:0,vy:0,hp:100,ammo:3,reload:0,shot:0,dead:false,respawn:0,protect:1.2,on:false,standing:null,coyote:0,jumpQueued:false,aim:0,flash:0,hurt:0,age:0,phase:0,walk:0,idle:1,air:0,lean:0,squash:0,recoil:0,kick:0,maxHp:100,input:blank(),lastInput:this.tick})}
 start(id){if(id!==this.host||this.phase!=='lobby'||this.players.size<2||[...this.players.values()].some(p=>!p.connected)||this.mode==='teams'&&new Set([...this.players.values()].map(p=>p.team)).size<2)return false;this.phase='playing';this.tick=0;this.time=0;this.map=arena(this.arenaId,this.players.size);this.bullets=[];this.scores.fill(0);this.winners=[];this.events=[];for(const p of this.players.values()){p.dead=true;p.kills=0;p.deaths=0}for(const p of this.players.values())this.spawn(p);return true}
 setInput(id,input){let p=this.players.get(id);if(!p||!p.connected||this.phase!=='playing')return;if(input.jump&&!p.input.jump)p.jumpQueued=true;p.input=input;p.lastInput=this.tick}
 returnToLobby(id){if(id!==this.host||this.phase!=='finished')return false;this.phase='lobby';this.bullets=[];return true}
 drainEvents(){return this.events.splice(0)}
 finish(){this.phase='finished';let entries=this.mode==='teams'?[...new Set([...this.players.values()].map(p=>p.team))].map(t=>({id:t,score:this.scores[t]})):[...this.players.values()].map(p=>({id:p.id,score:p.kills}));let max=Math.max(0,...entries.map(e=>e.score));this.winners=entries.filter(e=>e.score===max).map(e=>e.id)}
 kill(p,owner){if(p.dead)return;p.dead=true;p.hp=0;p.deaths++;p.respawn=2;p.input=blank();let q=this.players.get(owner);if(q&&q!==p){q.kills++;if(this.mode==='teams')this.scores[q.team]++}this.events.push({kind:'death',id:p.id,owner});if(q&&(this.mode==='teams'?this.scores[q.team]:q.kills)>=this.target)this.finish()}
 fire(p){p.ammo--;p.shot=.145;p.flash=.055;p.recoil=1;p.kick=1;if(!p.ammo)p.reload=1.5;let dx=Math.cos(p.aim),dy=Math.sin(p.aim),x=p.x,y=p.y-25;let fraction=1;for(const s of this.map.p){let hit=segment(x,y,dx*39,dy*39,s);if(hit!==null)fraction=Math.min(fraction,hit)}let reach=Math.max(0,fraction-.002)*39;this.bullets.push({id:++this.nextBullet,owner:p.id,team:p.team,x:x+dx*reach,y:y+dy*reach,vx:dx*1700,vy:dy*1700,life:1.1});p.vx-=dx*39;p.vy-=dy*25;this.events.push({kind:'shot',id:p.id})}
 step(){if(this.phase!=='playing')return;this.tick++;this.time+=dt;if(this.time>=300){this.finish();return}
 for(const s of this.map.p){let x=s.x,y=s.y;if(s.type==='moving'){let t=Math.sin(this.time*Math.PI*2/s.period+(s.phase||0))*s.amplitude;s.x=s.ox+(s.axis==='x'?t:0);s.y=s.oy+(s.axis==='y'?t:0)}s.dx=s.x-x;s.dy=s.y-y}
 for(const p of this.players.values()){
  if(p.dead){if(p.connected&&(p.respawn-=dt)<=0)this.spawn(p);continue}
  if(!p.connected||this.tick-p.lastInput>30){p.input=blank();p.jumpQueued=false}
  const i=p.input;p.age+=dt;p.shot=Math.max(0,p.shot-dt);p.flash=Math.max(0,p.flash-dt);p.hurt=Math.max(0,p.hurt-dt);p.protect=Math.max(0,p.protect-dt);p.recoil*=.78;p.kick*=.78;p.squash*=.8;
  if(p.reload>0){p.reload=Math.max(0,p.reload-dt);if(p.reload===0)p.ammo=3}
  const base=this.map.p.find(s=>s.id===p.standing);if(p.on&&base){p.x+=base.dx;p.y+=base.dy}
  const move=Number(i.right)-Number(i.left);p.vx=ease(p.vx,move*320,move?(p.on?17:7):(p.on?20:1.5));p.coyote=p.on?.105:p.coyote-dt;if(p.jumpQueued&&p.coyote>0){p.vy=-790;p.coyote=0;p.on=false;p.squash=-.15}p.jumpQueued=false;p.vy=Math.min(1150,p.vy+1780*dt);
  const hw=12.76,ht=37.7;let nx=p.x+p.vx*dt;
  for(const s of this.map.p){if(p.y>s.y+.4&&p.y-ht<s.y+s.h-.4&&nx+hw>s.x&&nx-hw<s.x+s.w){if(p.vx>0&&p.x+hw<=s.x+.7){nx=s.x-hw;p.vx=0}else if(p.vx<0&&p.x-hw>=s.x+s.w-.7){nx=s.x+s.w+hw;p.vx=0}}}
  p.x=nx;let ny=p.y+p.vy*dt,land=null;p.on=false;
  for(const s of this.map.p){if(p.x+hw<=s.x||p.x-hw>=s.x+s.w)continue;if(p.vy>=0&&p.y<=s.y+.6&&ny>=s.y&&(!land||s.y<land.y))land=s;else if(p.vy<0&&p.y-ht>=s.y+s.h-.6&&ny-ht<=s.y+s.h){ny=s.y+s.h+ht;p.vy=0}}
  if(land){ny=land.y;p.vy=0;p.on=true}p.standing=land?.id??null;p.y=ny;p.walk=ease(p.walk,p.on?clamp(Math.abs(p.vx)/260,0,1):0,12);p.phase+=Math.max(.8,Math.abs(p.vx)/29)*dt;p.lean=ease(p.lean,clamp(p.vx/320,-1,1),10);p.air=ease(p.air,p.on?0:1,12);p.idle=ease(p.idle,p.on&&!move?1:0,6);p.aim=Math.atan2(i.aimY,i.aimX);
  if(this.map.hazard==='lava'&&p.y>=this.map.lavaY){p.hp-=90*dt;if(p.hp<=0)this.kill(p)}if(p.y>this.map.height+75||p.x<-110||p.x>this.map.width+110)this.kill(p);if(!p.dead&&p.connected&&i.shoot&&p.shot<=0&&p.ammo>0&&p.reload===0)this.fire(p);
 }
 for(const b of this.bullets){if(this.phase!=='playing')break;let dx=b.vx*dt,dy=b.vy*dt,best=2,hit=null,player=false;for(const s of this.map.p){let u=segment(b.x,b.y,dx,dy,s);if(u!==null&&u<best){best=u;hit=s;player=false}}for(const p of this.players.values()){if(p.id===b.owner||p.dead||!p.connected||p.protect>0||this.mode==='teams'&&p.team===b.team)continue;let u=segment(b.x,b.y,dx,dy,{x:p.x-13,y:p.y-38,w:26,h:38});if(u!==null&&u<best){best=u;hit=p;player=true}}if(hit){b.life=0;if(player){hit.hp=Math.max(0,hit.hp-34);hit.hurt=.26;hit.vx+=Math.sign(b.vx)*85;this.events.push({kind:'hit',id:hit.id});if(hit.hp===0)this.kill(hit,b.owner)}else if(hit.type==='breakable'&&--hit.hp<=0){this.map.p=this.map.p.filter(s=>s!==hit)}}else{b.x+=dx;b.y+=dy;b.life-=dt}}
 this.bullets=this.bullets.filter(b=>b.life>0&&b.x>-80&&b.x<this.map.width+80&&b.y>-80&&b.y<this.map.height+80)
 }
 snapshot(){return{type:'state',code:this.code,phase:this.phase,host:this.host,mode:this.mode,arenaId:this.arenaId,target:this.target,tick:this.tick,time:this.time,scores:this.scores,winners:this.winners,map:this.phase==='lobby'?null:this.map,bullets:this.bullets,players:[...this.players.values()].map(({input,lastInput,jumpQueued,...p})=>({...p,teamColor:TEAM_COLORS[p.team]}))}}
}
