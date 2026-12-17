import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,CATS,REVIVE_SECONDS,REVIVE_COUNTDOWN} from './game-core.mjs';
import {ReviveFlow} from './rewarded-ad.mjs';
function advance(g,seconds){for(let t=0;t<seconds-1e-8;t+=1/120)g.update(Math.min(1/120,seconds-t));}
for(const [i,cat] of CATS.entries())test(cat.id+' keeps the same round and permits exactly one rewarded revive',()=>{
 const g=new Game({random:()=>.5});g.select(i);g.start();g.points=29;g.level=29;g.churu=17;g.tear=.45;g.left=12.5;g.danger=.9;g.end('caught');
 assert.equal(g.canRevive,true);const token=g.beginRevive();const frozen=g.snapshot(),clock=g.clock;
 advance(g,10);assert.deepEqual(g.snapshot(),frozen);assert.equal(g.clock,clock);assert.equal(g.hold(),false);
 assert.equal(g.completeRevive({}),false);assert.equal(g.completeRevive(token),true);
 assert.equal(g.state,'reviving');assert.equal(g.left,12.5);assert.equal(g.points,29);assert.equal(g.level,29);assert.equal(g.churu,17);assert.equal(g.tear,.45);assert.equal(g.danger,0);
 assert.equal(g.cues.stage,30);assert.equal(g.cues.kind,'turn');
 advance(g,REVIVE_COUNTDOWN-.01);assert.equal(g.state,'reviving');assert.equal(g.left,12.5);assert.equal(g.hold(),false);
 advance(g,.02);assert.equal(g.state,'play');assert.equal(g.holding,false);assert.equal(g.lastReason,'');
 assert.equal(g.completeRevive(token),false);g.end('caught');assert.equal(g.canRevive,false);assert.equal(g.beginRevive(),null);
 g.start();assert.equal(g.reviveUsed,false);g.end('timeout');assert.ok(g.beginRevive());
});
test('timeout gives exactly 20 seconds and preserves a scored completion and pending fever',()=>{
 const g=new Game({random:()=>.5});g.start();g.points=7;g.level=6;g.complete=.4;g.tear=1;g.left=.001;g.update(.01);
 assert.equal(g.lastReason,'timeout');const token=g.beginRevive();g.completeRevive(token);
 assert.equal(g.left,REVIVE_SECONDS);advance(g,3);assert.equal(g.left,20);
 advance(g,.45);assert.equal(g.points,7);assert.equal(g.level,7);assert.equal(g.state,'fever');
 advance(g,6.5);assert.equal(g.state,'play');assert.equal(g.points,7);assert.equal(g.reviveUsed,true);
});
test('countdown pauses on focus loss without spending round time',()=>{
 const g=new Game();g.start();g.end('caught');g.completeRevive(g.beginRevive());advance(g,1);
 const left=g.left;g.pause();const frozen=g.snapshot();advance(g,10);assert.deepEqual(g.snapshot(),frozen);
 g.resume();advance(g,1.9);assert.equal(g.state,'reviving');assert.equal(g.left,left);advance(g,.11);assert.equal(g.state,'play');
});
test('cancellation preserves the opportunity and obsolete tokens cannot affect a new round',()=>{
 const g=new Game();g.start();g.end('caught');let token=g.beginRevive();assert.equal(g.cancelRevive(token),true);assert.equal(g.canRevive,true);assert.equal(g.reviveUsed,false);
 token=g.beginRevive();g.start();assert.equal(g.completeRevive(token),false);assert.equal(g.cancelRevive(token),false);assert.equal(g.reviveUsed,false);
 token=g.beginRevive();assert.equal(token,null);
});
test('flow serializes attempts and ignores an earned reward after restarting',async()=>{
 const g=new Game();g.start();g.end('caught');let finish,calls=0;
 const ads={ready:true,show:()=>{calls++;return new Promise(resolve=>{finish=resolve;});}};
 const f=new ReviveFlow(g,ads),pending=f.request();assert.equal(await f.request(),false);assert.equal(calls,1);
 g.start();finish({rewarded:true});assert.equal(await pending,false);assert.equal(g.state,'play');assert.equal(g.reviveUsed,false);
});
test('cancelled/failed ads retain the round and never consume its opportunity',async()=>{
 for(const status of ['cancelled','error','timeout']){
  const g=new Game();g.start();g.end('caught');const left=g.left;
  const f=new ReviveFlow(g,{ready:true,show:async()=>({status,rewarded:false})});
  assert.equal(await f.request(),false);assert.equal(g.state,'result');assert.equal(g.reviveUsed,false);assert.equal(g.left,left);assert.equal(g.canRevive,true);
 }
});
test('a rejected provider is handled and preload does not block gameplay',async()=>{
 const g=new Game();g.start();const ads={ready:true,show:async()=>{throw Error('No ad');},prepare:async()=>false};
 const f=new ReviveFlow(g,ads);assert.equal(await f.request(),false);g.end('caught');assert.equal(await f.request(),false);assert.equal(g.canRevive,true);
 ads.ready=false;assert.equal(await f.prepare(),false);assert.equal(g.state,'result');assert.equal(f.isPreparing,false);
});

test('a fresh round clears an earlier cancellation message',async()=>{
 const g=new Game();g.start();g.end('caught');const f=new ReviveFlow(g,{ready:true,show:async()=>({status:'cancelled',rewarded:false})});
 await f.request();assert.ok(f.message);g.start();await f.prepare();assert.equal(f.message,'');
});
