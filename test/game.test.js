import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, segment } from '../src/game.js';
import { createGameServer } from '../src/server.js';
import { WebSocket } from 'ws';
const add=(r,n)=>{for(let i=0;i<n;i++)assert.equal(r.addPlayer('p'+i,'Player '+i,{color:'#75d9aa'}),true)};
const advance=(r,n)=>{for(let i=0;i<n;i++)r.step()};
test('2 to 16 players, team selection, host validation and original full-screen maps',()=>{
 const r=new Room('ABCDEF');add(r,16);assert.equal(r.addPlayer('extra','extra'),false);assert.equal(r.configure('p1',15,0,'teams'),false);assert.equal(r.configure('p0',15,0,'teams'),true);assert.equal(r.start('p0'),false);
 for(let i=0;i<16;i++)assert.equal(r.team('p'+i,i%8),true);
 assert.equal(r.team('p0',8),false);assert.equal(r.start('p0'),true);assert.equal(r.map.width,1280);assert.equal(r.team('p0',1),false);
 const s=new Room('AAAAAA');add(s,2);assert.equal(s.start('p0'),true);assert.equal(s.map.width,1280);
});
test('three shots, automatic reload, no client ammo authority',()=>{
 const r=new Room('AAAAAA');add(r,2);r.start('p0');let p=r.players.get('p0');p.x=200;p.y=630;p.protect=0;
 const shoot={left:false,right:false,jump:false,shoot:true,aimX:0,aimY:-1,ammo:999};
 for(let i=0;i<24;i++){r.setInput('p0',shoot);r.step()}
 assert.equal(p.ammo,0);assert.ok(p.reload>0);let count=r.nextBullet;advance(r,40);assert.equal(r.nextBullet,count);advance(r,90);assert.equal(p.ammo,3);
});
test('friendly fire disabled, enemies take damage; FFA ignores teams',()=>{
 for(const mode of ['teams','ffa']){const r=new Room('AAAAAA');add(r,3);r.configure('p0',15,0,mode);r.team('p2',1);r.start('p0');r.map.p=[{x:0,y:630,w:2500,h:24,id:0}];const [a,b,c]=[...r.players.values()];Object.assign(a,{x:100,y:630,protect:0});Object.assign(b,{x:200,y:630,protect:0});Object.assign(c,{x:300,y:630,protect:0});
 r.fire(a);advance(r,12);assert.equal(b.hp,mode==='teams'?100:66);assert.equal(c.hp,mode==='teams'?66:100)}
});
test('segment collision and disconnect/host migration',()=>{assert.equal(segment(0,0,100,0,{x:40,y:-10,w:10,h:20}),.4);let r=new Room('AAAAAA');add(r,2);r.setConnected('p0',false);assert.equal(r.host,'p1');assert.equal(r.start('p1'),false);r.setConnected('p0',true);assert.equal(r.start('p1'),true);r.removePlayer('p0');assert.equal(r.phase,'finished')});
test('real WebSocket lobby with sixteen clients and start', {timeout:20000}, async()=>{
 const app=createGameServer();const clients=[];
 await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));const host='127.0.0.1:'+app.server.address().port;
 function peer(){return new Promise((resolve,reject)=>{let ws=new WebSocket('ws://'+host+'/ws',{origin:'http://'+host});let p={ws,queue:[],waiters:[]};clients.push(p);ws.on('error',reject);ws.on('message',data=>{let m=JSON.parse(data);let i=p.waiters.findIndex(w=>w.pred(m));if(i>=0)p.waiters.splice(i,1)[0].resolve(m);else{p.queue.push(m);if(p.queue.length>100)p.queue.shift()}});ws.on('open',()=>resolve(p))})}
 const get=(p,pred)=>{let i=p.queue.findIndex(pred);return i>=0?Promise.resolve(p.queue.splice(i,1)[0]):new Promise(resolve=>p.waiters.push({pred,resolve}))};const send=(p,m)=>p.ws.send(JSON.stringify(m));
 try{const first=await peer();send(first,{type:'create',name:'P0',mode:'teams'});const joined=await get(first,m=>m.type==='joined');
 for(let i=1;i<16;i++){const p=await peer();send(p,{type:'join',name:'P'+i,code:joined.code});await get(p,m=>m.type==='joined');send(p,{type:'team',team:i%8})}
 const full=await get(first,m=>m.type==='state'&&m.players.length===16&&m.players.some(q=>q.team===7));assert.equal(full.players.length,16);send(first,{type:'start'});const live=await get(first,m=>m.type==='state'&&m.phase==='playing');assert.equal(live.map.width,1280);assert.equal(live.players.length,16);
 }finally{for(const p of clients)p.ws.terminate();await app.close()}
});

test('all fourteen arenas retain original dimensions and geometry',()=>{for(let i=0;i<14;i++){const r=new Room('AAAAAA');add(r,16);assert.ok(r.configure('p0',15,i,'ffa'));assert.ok(r.start('p0'));assert.equal(r.map.width,1280);assert.equal(r.map.height,720);assert.ok(r.map.p.every(p=>p.x>=0&&p.x+p.w<=1280));}});
test('input acknowledgement reflects a simulated step',()=>{let r=new Room('AAAAAA');add(r,2);r.start('p0');r.setInput('p0',{left:false,right:true,jump:false,shoot:false,aimX:1,aimY:0,seq:27});r.step();assert.equal(r.snapshot().players[0].ack,27)});
