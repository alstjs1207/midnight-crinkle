import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,CATS,ENDING_DURATION,ROUND_SECONDS,packageForStage} from './game-core.mjs';
function advance(game,seconds){for(let t=0;t<seconds-1e-8;t+=1/120)game.update(Math.min(1/120,seconds-t));}
function safeBag(g){
 const before=g.points;
 for(let frame=0;frame<1500&&g.state==='play'&&g.points===before;frame++){
  if(!g.holding&&!g.warning)g.hold();
  if(g.holding&&g.warnStage===2)g.release();
  g.update(1/120);
 }
 assert.equal(g.points,before+1);advance(g,1.1);
}
test('10 characters keep the selected identity through gameplay, ending and replay',()=>{assert.equal(new Set(CATS.map(c=>c.id)).size,10);for(let i=0;i<10;i++){const g=new Game({random:()=>.99});g.select(i);g.start();g.level=29;g.hold();advance(g,3);assert.equal(g.state,'ending');assert.equal(g.lastReason,'caught');assert.equal(g.selected,i);advance(g,ENDING_DURATION+.5);assert.equal(g.state,'result');g.start();assert.equal(g.selected,i);assert.equal(g.points,0);assert.equal(g.danger,0);assert.equal(g.tear,0);}});
test('releasing preserves the tear and lowers danger; segmented holds score only once',()=>{const events=[],g=new Game({onEvent:e=>events.push(e)});g.start();g.hold();advance(g,.9);g.release();const tear=g.tear,risk=g.danger;advance(g,.8);assert.equal(g.tear,tear);assert.ok(g.danger<risk);safeBag(g);assert.equal(g.points,1);assert.equal(events.filter(e=>e.type==='snack').length,1);assert.equal(g.level,1);assert.equal(g.tear,0);});
test('seven cleared stages start a fever',()=>{const g=new Game();g.start();for(let i=0;i<7;i++)safeBag(g);assert.equal(g.points,7);assert.equal(g.level,7);assert.equal(g.state,'fever');});
test('holding too long catches the player and rejects further input',()=>{const g=new Game({random:()=>.99});g.start();g.hold();advance(g,2.55);assert.equal(g.state,'ending');assert.equal(g.lastReason,'caught');assert.equal(g.holding,false);assert.equal(g.hold(),false);assert.equal(g.points,0);});
test('pause freezes timer, risk, tear, warning and material spring, resume releases grip',()=>{const g=new Game();g.start();g.hold();advance(g,.8);g.pause();const snapshot=g.snapshot();advance(g,3);assert.deepEqual(g.snapshot(),snapshot);g.resume();assert.equal(g.holding,false);advance(g,.5);assert.ok(g.left<snapshot.left);assert.ok(g.danger<snapshot.danger);assert.equal(g.tear,snapshot.tear);});
test('time expiry finishes a round even while a bag is incomplete',()=>{const g=new Game();g.start();g.hold();advance(g,.7);g.release();advance(g,ROUND_SECONDS);assert.equal(g.state,'ending');assert.equal(g.lastReason,'timeout');assert.equal(g.left,0);advance(g,8.1);assert.equal(g.state,'result');});
test('preview ends at selection or result without changing score or selected cat',()=>{const g=new Game();g.select(9);g.change('select');g.preview();advance(g,8.1);assert.equal(g.state,'select');assert.equal(g.selected,9);g.points=4;g.change('result');g.preview();advance(g,8.1);assert.equal(g.state,'result');assert.equal(g.points,4);});
test('progress and spring remain continuous and settle on release',()=>{const g=new Game();g.start();g.hold();let prior=0;for(let i=0;i<90;i++){g.update(1/120);assert.ok(g.visualTear>=prior);assert.ok(g.visualTear-prior<.01);prior=g.visualTear;}assert.ok(g.tension>.9);g.release();advance(g,1);assert.ok(Math.abs(g.tension)<.001);assert.ok(Math.abs(g.visualTear-g.tear)<.001);});

test('ear and eye cues precede capture; releasing in time saves progress and awards once',()=>{
 const g=new Game({random:()=>.99});g.start();g.hold();
 while(!g.warning)g.update(1/120);
 assert.equal(g.warning,'ear');const earTime=g.clock;
 while(g.warnStage<2)g.update(1/120);
 assert.equal(g.warning,'peek');assert.ok(g.clock-earTime>.5);
 const time=g.left,tear=g.tear;g.release();assert.equal(g.left,time+1);
 g.hold();g.release();assert.equal(g.left,time+1);
 advance(g,1);assert.equal(g.warning,null);assert.equal(g.tear,tear);
 safeBag(g);
});
test('every seventh snack starts a five-second swipe window and returns to the same round',()=>{
 const g=new Game();g.start();
 for(let round=1;round<=2;round++){
  g.left=155; // Isolate each fever cycle from the round cutoff.
  for(let i=0;i<7;i++)safeBag(g);
  assert.equal(g.state,'fever');const time=g.left,risk=g.danger;
  assert.equal(g.hold(),false);advance(g,.24);const p=g.flight.packets[0],a={x:p.x-20,y:p.y},b={x:p.x+20,y:p.y};assert.ok(g.swipe(a,b));assert.equal(g.swipe(a,b),false);
  advance(g,.2);assert.ok(g.keyboardSlice());
  g.pause();const frozen=g.feverLeft;advance(g,3);g.resume();assert.equal(g.feverLeft,frozen);
  advance(g,frozen+.01);assert.equal(g.state,'settling');assert.equal(g.swipe(),false);
  assert.equal(g.left,time+1);assert.equal(g.danger,risk);assert.equal(g.churu,round*2);
  advance(g,1.3);assert.equal(g.state,'play');assert.equal(g.points,round*7);
 }
 g.start();assert.equal(g.churu,0);
});

test('a diagonal slash can split two flying packets once and misses empty space',()=>{
 const g=new Game();g.start();for(let i=0;i<7;i++)safeBag(g);
 const packet={vx:0,vy:0,angle:.4,spin:0,cut:false,split:0};
 g.flight.packets=[{...packet,x:110,y:400},{...packet,x:180,y:430}];
 assert.equal(g.swipe({x:10,y:320},{x:40,y:280}),false);
 const a={x:63,y:380},b={x:240,y:456};
 assert.equal(g.swipe(a,b),true);assert.equal(g.combo,2);
 assert.equal(g.swipe(b,a),false);assert.equal(g.churu,2);
});

test('tuxedo continues beyond thirty bags until time runs out at 30, 60 and 120 Hz',()=>{
 for(const hz of [30,60,120]){
  let fevers=0,bonuses=0;
  const g=new Game({random:()=>.5,onEvent:e=>{
   if(e.type==='state'&&e.state==='fever')fevers++;
   if(e.type==='perfect')bonuses++;
  }});
  g.select(2);g.start();
  while(g.state!=='result'&&g.clock<300){
   if(g.state==='play'){
    if(!g.holding&&!g.warning)g.hold();
    if(g.holding&&g.warnStage===2)g.release();
   }else if(g.state==='fever')g.keyboardSlice();
   g.update(1/hz);
  }
  assert.equal(g.lastReason,'timeout');assert.equal(g.state,'result');
  assert.ok(g.points>30);assert.ok(bonuses>0&&bonuses<=g.points+1);
  assert.equal(fevers,Math.floor(g.level/7));assert.ok(g.level>=30);
  g.start();assert.equal(g.points,0);assert.equal(g.left,ROUND_SECONDS);
 }
});


test('temperaments change both the first warning and recovery on the same bag',()=>{
 let previousEar=Infinity,previousRest=0;
 for(const group of ['gentle','normal','alert','sensitive']){
  const g=new Game({random:()=>.5});g.select(CATS.findIndex(c=>c.temperament===group));g.start();g.hold();
  while(!g.warning)g.update(1/120);
  const ear=g.clock;while(g.warnStage<2)g.update(1/120);
  g.release();const released=g.clock;while(g.warning)g.update(1/120);
  const rest=g.clock-released;assert.ok(ear<previousEar&&rest>previousRest);
  previousEar=ear;previousRest=rest;
 }
});

test('package artwork follows the displayed stage across each milestone and beyond 100',()=>{
 const expected=['tide','orchard','comet','lava','garden','circus','pearl','crown'];
 for(let stage=1;stage<30;stage++){
  assert.deepEqual(packageForStage(stage),['yellow',stage<=10?'potato':stage<=20?'cookie':'puff']);
 }
 for(let stage=30;stage<190;stage++){
  assert.equal(packageForStage(stage)[1],expected[Math.floor((stage-30)/10)%8]);
 }
});
