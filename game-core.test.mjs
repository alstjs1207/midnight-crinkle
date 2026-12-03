import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,CATS,ENDING_DURATION,ROUND_SECONDS,packageForStage} from './game-core.mjs';
function advance(game,seconds){for(let t=0;t<seconds-1e-8;t+=1/120)game.update(Math.min(1/120,seconds-t));}
function classic(options){const g=new Game(options);g.select(2);return g;}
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
test('releasing preserves the tear and lowers danger; segmented holds score only once',()=>{const events=[],g=classic({onEvent:e=>events.push(e)});g.start();g.hold();advance(g,.9);g.release();const tear=g.tear,risk=g.danger;advance(g,.8);assert.equal(g.tear,tear);assert.ok(g.danger<risk);safeBag(g);assert.equal(g.points,1);assert.equal(events.filter(e=>e.type==='snack').length,1);assert.equal(g.level,1);assert.equal(g.tear,0);});
test('seven cleared stages start a fever',()=>{const g=classic();g.start();for(let i=0;i<7;i++)safeBag(g);assert.equal(g.points,7);assert.equal(g.level,7);assert.equal(g.state,'fever');});
test('holding too long catches the player and rejects further input',()=>{const g=classic({random:()=>.99});g.start();g.hold();advance(g,2.55);assert.equal(g.state,'ending');assert.equal(g.lastReason,'caught');assert.equal(g.holding,false);assert.equal(g.hold(),false);assert.equal(g.points,0);});
test('pause freezes timer, risk, tear, warning and material spring, resume releases grip',()=>{const g=classic();g.start();g.hold();advance(g,.8);g.pause();const snapshot=g.snapshot();advance(g,3);assert.deepEqual(g.snapshot(),snapshot);g.resume();assert.equal(g.holding,false);advance(g,.5);assert.ok(g.left<snapshot.left);assert.ok(g.danger<snapshot.danger);assert.equal(g.tear,snapshot.tear);});
test('time expiry finishes a round even while a bag is incomplete',()=>{const g=classic();g.start();g.hold();advance(g,.7);g.release();advance(g,ROUND_SECONDS);assert.equal(g.state,'ending');assert.equal(g.lastReason,'timeout');assert.equal(g.left,0);advance(g,8.1);assert.equal(g.state,'result');});
test('preview ends at selection or result without changing score or selected cat',()=>{const g=classic();g.select(9);g.change('select');g.preview();advance(g,8.1);assert.equal(g.state,'select');assert.equal(g.selected,9);g.points=4;g.change('result');g.preview();advance(g,8.1);assert.equal(g.state,'result');assert.equal(g.points,4);});
test('progress and spring remain continuous and settle on release',()=>{const g=classic();g.start();g.hold();let prior=0;for(let i=0;i<90;i++){g.update(1/120);assert.ok(g.visualTear>=prior);assert.ok(g.visualTear-prior<.01);prior=g.visualTear;}assert.ok(g.tension>.9);g.release();advance(g,1);assert.ok(Math.abs(g.tension)<.001);assert.ok(Math.abs(g.visualTear-g.tear)<.001);});

test('ear and eye cues precede capture; releasing in time saves progress and awards once',()=>{
 const g=classic({random:()=>.99});g.start();g.hold();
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
 const g=classic();g.start();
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
 const g=classic();g.start();for(let i=0;i<7;i++)safeBag(g);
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
  const g=new Game({random:()=>.5});g.select(CATS.findIndex(c=>c.id!=='cheese'&&c.temperament===group));g.start();g.hold();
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

test('cheese practice uses the four real gestures and lets a mistake be retried',()=>{
 const g=new Game();g.practice();
 g.hold();advance(g,.8);assert.equal(g.cues.step,0);assert.ok(g.cues.mistake);
 advance(g,3);assert.equal(g.cues.kind,'ear');
 const next=()=>{assert.equal(g.state,'lessonPassed');advance(g,5);assert.equal(g.hold(),false);g.nextLesson();assert.equal(g.tear,0);};
 for(let i=0;i<6;i++){g.hold();advance(g,.1);g.release();assert.equal(g.state,'demo');assert.equal(g.cues.kind,'ear');}
 g.hold();g.release();assert.equal(g.tear,1);next();
 assert.equal(g.cues.kind,'paw');g.hold();advance(g,1.25);assert.equal(g.state,'demo');advance(g,1);assert.equal(g.tear,1);next();
 assert.equal(g.cues.kind,'eye');g.hold();g.release();assert.equal(g.state,'demo');
 g.hold();advance(g,1);assert.ok(g.cues.eyeOpen);g.release();next();
 assert.equal(g.cues.kind,'turn');advance(g,4);g.hold();
 g.cues.drag(g,-4*g.cues.direction,0);assert.equal(g.state,'demo');
 g.cues.drag(g,-22*g.cues.direction,1);assert.equal(g.cues.slide,-22*g.cues.direction);
 g.cues.drag(g,-55*g.cues.direction,2);g.release();advance(g,.2);assert.equal(g.state,'demo');assert.ok(Math.abs(g.cues.slide)>48);
 advance(g,.31);next();
 assert.equal(g.state,'practiceReady');advance(g,20);assert.equal(g.hold(),false);assert.equal(g.state,'practiceReady');g.startFreePractice();assert.equal(g.state,'demo');
 assert.equal(g.cues.guided,false);assert.equal(g.cues.kind,'ear');
 for(let cycle=1;cycle<=2;cycle++){
  advance(g,30);assert.equal(g.cues.kind,'ear');
  g.hold();g.release();advance(g,30);assert.equal(g.cues.kind,'ear');
  g.hold();g.release();advance(g,30);assert.equal(g.cues.kind,'paw');
  g.hold();advance(g,1);assert.equal(g.cues.kind,'eye');
  advance(g,30);assert.equal(g.cues.kind,'eye');g.release();
  advance(g,30);assert.equal(g.cues.kind,'turn');g.hold();
  const direction=g.cues.direction;
  g.cues.drag(g,55*direction,0);advance(g,30);
  assert.equal(g.cues.kind,'turn');assert.equal(g.cues.direction,direction);
  g.hold();g.cues.drag(g,-55*direction,0);g.release();advance(g,.5);
  assert.equal(g.cues.kind,'ear');
 }
 assert.equal(g.left,ROUND_SECONDS);
});
test('cheese hide unlocks on the 51st bag; both directions and the deadline are enforced',()=>{
 for(const r of [.1,.9])for(const response of ['correct','wrong','late']){
  const g=new Game({random:()=>r});g.start();
  for(let stage=1;stage<=50;stage++){g.cues.newBag(stage);for(let i=0;i<8;i++){g.cues.next(stage);assert.notEqual(g.cues.kind,'turn');}}
  g.points=50;g.complete=.01;advance(g,.05);
  assert.equal(g.level+1,51);assert.equal(g.cues.kind,'turn');
  advance(g,.6);
  if(response==='late')advance(g,2);
  else {g.hold();g.cues.drag(g,(response==='correct'?-1:1)*g.cues.direction*55,1);advance(g,.5);}
  assert.equal(g.state,response==='correct'?'play':'ending');
  assert.equal(g.tear,0);
 }
});
test('paw rejects a second tap, eye gives time to release, and only cheese gets cues',()=>{
 const g=new Game();g.start();g.cues.begin('paw',1);advance(g,.6);
 g.hold();g.release();g.hold();assert.equal(g.lastReason,'caught');
 g.start();g.hold();g.cues.begin('eye',1);advance(g,.25);g.release();advance(g,.7);assert.equal(g.state,'play');
 g.cues.begin('eye',1);g.hold();advance(g,.6);assert.equal(g.lastReason,'caught');
 for(let i=1;i<10;i++){g.select(i);g.start();assert.equal(g.cues,null);}
});
