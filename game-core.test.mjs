import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,CATS,ENDING_DURATION,ROUND_SECONDS,packageForStage} from './game-core.mjs';
function advance(game,seconds){for(let t=0;t<seconds-1e-8;t+=1/120)game.update(Math.min(1/120,seconds-t));}
function safeBag(g){
 const before=g.points;
 for(let frame=0;frame<1800&&g.state==='play'&&g.points===before;frame++){
  const c=g.cues;
  if(g.warning||c.sleepLeft>0||c.kind==='eye')g.release();
  else if(c.kind==='ear'){
   if(!g.holding)g.hold();
   if(c.downTime>=.08)g.release();
  }else if(c.kind==='paw')g.hold();
  else if(c.kind==='turn'){g.hold();c.drag(g,-55*c.direction,0);}
  g.update(1/120);
 }
 assert.equal(g.state,'play');assert.equal(g.points,before+1);advance(g,1.1);
}
for(const [index,cat] of CATS.entries()){
 test(cat.id+' uses all four gestures, warnings, stage 30 hide and the same fever cycle',()=>{
  const events=[],g=new Game({random:()=>.5,onEvent:e=>events.push(e)});g.select(index);g.start();
  assert.ok(g.cues);assert.equal(g.cat.id,cat.id);
  safeBag(g);assert.equal(g.points,1);
  for(let i=1;i<7;i++)safeBag(g);
  assert.equal(g.state,'fever');assert.equal(g.level,7);const time=g.left;
  advance(g,.24);assert.ok(g.keyboardSlice());assert.equal(g.churu,1);
  g.pause();const snapshot=g.snapshot();advance(g,3);assert.deepEqual(g.snapshot(),snapshot);g.resume();
  advance(g,5);assert.equal(g.state,'settling');assert.equal(g.left,time);
  advance(g,1.3);assert.equal(g.state,'play');assert.equal(g.cat.id,cat.id);
  // Each temperament keeps its noise coefficient, with the same rest gesture.
  g.cues.begin('paw',8);g.danger=.42;g.cues.addNoise(g,.1);
  assert.ok(g.warning);g.release();advance(g,.8);assert.equal(g.warning,null);
  // Eye and rapid paw taps have the same failure rules for every character.
  g.cues.begin('eye',8);g.hold();advance(g,.7);assert.equal(g.lastReason,'caught');
  g.start();g.cues.begin('paw',1);advance(g,.6);g.hold();g.release();g.hold();g.release();
  assert.equal(g.lastReason,'caught');
  for(const direction of [-1,1])for(const correct of [true,false]){
   g.start();g.cues.newBag(29);assert.notEqual(g.cues.kind,'turn');
   g.cues.newBag(30);assert.equal(g.cues.kind,'turn');g.cues.direction=direction;advance(g,.6);
   g.hold();g.cues.drag(g,(correct?-1:1)*direction*55,0);advance(g,.5);
   assert.equal(g.state,correct?'play':'result');
  }
  g.start();g.cues.newBag(30);advance(g,2.5);assert.equal(g.lastReason,'caught');
  // Result records stay fixed; replay retains identity and clears round state.
  const record=g.snapshot();advance(g,ENDING_DURATION+2);
  assert.equal(g.points,record.points);assert.equal(g.left,record.left);assert.equal(g.state,'result');
  g.start();assert.equal(g.cat.id,cat.id);assert.equal(g.points,0);assert.equal(g.left,ROUND_SECONDS);assert.ok(g.cues);
 });
}
test('caught and timeout show results immediately and reject further input',()=>{
 for(const reason of ['caught','timeout']){
  const events=[],g=new Game({onEvent:e=>events.push(e)});g.select(1);g.start();g.points=12;g.level=12;g.churu=3;
  if(reason==='caught'){g.cues.begin('eye',13);g.cues.age=1;g.hold();}else{g.left=1/120;g.update(1/120);}
  assert.equal(g.state,'result');assert.equal(g.lastReason,reason);assert.equal(g.stateTime,0);
  assert.equal(g.holding,false);assert.equal(g.hold(),false);
  assert.equal(events.filter(e=>e.type==='state'&&e.state==='result').length,1);
  const record={points:g.points,level:g.level,churu:g.churu,left:g.left};advance(g,ENDING_DURATION+2);
  assert.deepEqual({points:g.points,level:g.level,churu:g.churu,left:g.left},record);
 }
});
test('pause freezes cue, timer, warning and material spring and resumes without a grip',()=>{
 const g=new Game();g.select(1);g.start();g.hold();advance(g,.15);g.pause();
 const frozen=g.snapshot();advance(g,3);assert.deepEqual(g.snapshot(),frozen);
 g.resume();assert.equal(g.holding,false);const tear=g.tear;advance(g,.2);assert.equal(g.tear,tear);
 assert.ok(g.left<frozen.left);
});
test('preview returns to selection or result and restarting has no delayed result transition',()=>{
 const g=new Game();g.select(9);g.change('select');g.preview();advance(g,8.1);
 assert.equal(g.state,'select');assert.equal(g.selected,9);g.points=4;g.change('result');g.preview();advance(g,8.1);
 assert.equal(g.state,'result');assert.equal(g.points,4);g.start();advance(g,8.1);assert.equal(g.state,'play');
});
test('a diagonal slash splits two flying packets once and misses empty space',()=>{
 const g=new Game();g.select(1);g.start();for(let i=0;i<7;i++)safeBag(g);
 const packet={vx:0,vy:0,angle:.4,spin:0,cut:false,split:0};
 g.flight.packets=[{...packet,x:110,y:400},{...packet,x:180,y:430}];
 assert.equal(g.swipe({x:10,y:320},{x:40,y:280}),false);
 const a={x:63,y:380},b={x:240,y:456};
 assert.equal(g.swipe(a,b),true);assert.equal(g.combo,2);assert.equal(g.swipe(b,a),false);assert.equal(g.churu,2);
});
test('temperaments still scale noise while all cats share the same cues',()=>{
 let previous=0;
 for(const group of ['gentle','normal','alert','sensitive']){
  const g=new Game({random:()=>.5});g.select(CATS.findIndex(cat=>cat.temperament===group));g.start();
  g.cues.addNoise(g,.2);assert.ok(g.danger>previous);previous=g.danger;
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
 const next=()=>{assert.equal(g.state,'lessonPassed');assert.equal(g.hold(),false);advance(g,.42);assert.equal(g.tear,0);};
 for(let i=0;i<6;i++){g.hold();advance(g,.1);g.release();assert.equal(g.state,'demo');assert.equal(g.cues.kind,'ear');}
 g.hold();g.release();assert.equal(g.tear,1);next();
 assert.equal(g.cues.kind,'paw');advance(g,5);assert.equal(g.cues.age,g.cues.readTime);
 g.hold();advance(g,.15);g.release();assert.equal(g.tear,0);
 g.hold();advance(g,1.1);assert.equal(g.cues.kind,'eye');assert.ok(g.holding);
 const torn=g.tear;advance(g,5);assert.equal(g.tear,torn);assert.equal(g.cues.age,g.cues.readTime);
 g.release();assert.ok(g.cues.eyeSettled);assert.equal(g.tear,torn);
 g.hold();advance(g,.9);next();
 assert.equal(g.cues.kind,'turn');advance(g,4);g.hold();
 g.cues.drag(g,-4*g.cues.direction,0);assert.equal(g.state,'demo');
 g.cues.drag(g,-22*g.cues.direction,1);assert.equal(g.cues.slide,-22*g.cues.direction);
 g.cues.drag(g,-55*g.cues.direction,2);g.release();advance(g,.2);assert.equal(g.state,'demo');assert.ok(Math.abs(g.cues.slide)>48);
 advance(g,.31);next();
 assert.equal(g.state,'home');assert.equal(g.cues,null);
 advance(g,2);assert.equal(g.left,ROUND_SECONDS);assert.equal(g.hold(),false);
});
test('cheese hide unlocks on the 30th bag; both directions and the deadline are enforced',()=>{
 for(const r of [.1,.9])for(const response of ['correct','wrong','late']){
  const g=new Game({random:()=>r});g.start();
  for(let stage=1;stage<30;stage++){g.cues.newBag(stage);for(let i=0;i<8;i++){g.cues.next(stage);assert.notEqual(g.cues.kind,'turn');}}
  g.points=29;g.complete=.01;advance(g,.05);
  assert.equal(g.level+1,30);assert.equal(g.cues.kind,'turn');
  advance(g,.6);
  if(response==='late')advance(g,2);
  else {g.hold();g.cues.drag(g,(response==='correct'?-1:1)*g.cues.direction*55,1);advance(g,.5);}
  assert.equal(g.state,response==='correct'?'play':'result');
  assert.equal(g.tear,0);
 }
});
test('paw rejects a second tap, eye gives time to release, and every cat gets cues',()=>{
 const g=new Game();g.start();g.cues.begin('paw',1);advance(g,.6);
 g.hold();g.release();g.hold();assert.equal(g.state,'play');g.release();assert.equal(g.lastReason,'caught');
 g.start();g.hold();g.cues.begin('eye',1);advance(g,.25);g.release();advance(g,.7);assert.equal(g.state,'play');
 g.cues.begin('eye',1);g.hold();advance(g,.6);assert.equal(g.lastReason,'caught');
 for(const cat of CATS){g.select(CATS.indexOf(cat));g.start();assert.equal(Boolean(g.cues),true);}
});

test('paw allows interrupted holds, spaced taps and a tap followed by a hold',()=>{
 const g=new Game();g.start();g.cues.begin('paw',1);
 g.hold();advance(g,.1);g.release();advance(g,.5);
 g.hold();g.release();advance(g,.45);g.hold();g.release();
 g.hold();advance(g,.39);g.release();
 const progress=g.tear;
 advance(g,.1);assert.equal(g.tear,progress);
 g.hold();advance(g,.39);g.release();
 assert.equal(g.state,'play');assert.ok(g.tear>progress);
});

for(const kind of ['ear','paw']){
 test(kind+' noise wakes Cheese, resting saves the bag, ignoring the warning gets caught',()=>{
  for(const rest of [true,false]){
   const g=new Game({random:()=>.9});g.start();g.cues.newBag(2);g.cues.begin(kind,2);
   if(kind==='paw')g.hold();
   for(let i=0;i<25&&!g.warning;i++){
    if(kind==='ear'){g.hold();g.release();}
    advance(g,.085);
   }
   assert.equal(g.warnStage,1);const progress=g.tear;
   if(rest){
    g.release();advance(g,.30);assert.ok(g.cues.sleepLeft>0);
    assert.equal(g.warning,null);assert.equal(g.tear,progress);
    assert.equal(g.cues.kind,kind);assert.equal(g.state,'play');
    if(kind==='ear'){g.hold();g.release();}else{g.hold();advance(g,.8);g.release();}
    assert.ok(g.tear>progress);
   }else{
    for(let i=0;i<35&&g.state==='play';i++){
     if(kind==='ear'){g.hold();g.release();}
     advance(g,.1);
    }
    assert.equal(g.lastReason,'caught');
   }
  }
 });
}

test('normal tapping finishes the first Cheese bag across sensitivities and frame rates',()=>{
 for(const seed of [0,.5,.999])for(const fps of [30,60,120]){
  const g=new Game({random:()=>seed});g.start();
  for(let i=0;i<7;i++){
   g.hold();g.update(1/fps);g.release();
   for(let frame=0;frame<Math.round(.16*fps);frame++)g.update(1/fps);
   assert.equal(g.warning,null);
  }
  assert.equal(g.points,1);
 }
});

test('resuming a stretch counts the first held frame during and after the sleep animation',()=>{
 for(const rest of [.4,1])for(const fps of [30,60,120]){
  const g=new Game({random:()=>.95});g.start();g.cues.newBag(2);
  g.hold();advance(g,1.35);assert.ok(g.warning);
  g.release();advance(g,rest);assert.equal(g.warning,null);
  const saved=g.tear;g.hold();g.update(1/fps);
  assert.ok(g.tear>saved);g.release();assert.equal(g.state,'play');
 }
});

test('short taps cannot open a bag during either stretch practice mode',()=>{
 for(const guided of [true,false]){
  const g=new Game();g.practice();g.cues.guided=guided;g.cues.step=1;g.cues.begin('paw',1);
  advance(g,1);
  for(let i=0;i<30;i++){
   g.hold();advance(g,.12);g.release();advance(g,.06);
   assert.equal(g.tear,0);assert.equal(g.visualTear,0);assert.equal(g.cues.kind,'paw');
  }
  assert.ok(g.cues.mistake);
  g.hold();advance(g,.75);g.release();assert.ok(g.tear>0);
 }
});
