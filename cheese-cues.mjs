// Coordinates for hide gestures use the game's 360-unit-wide canvas.
export const HIDE_DISTANCE=48;
const glideDuration=.48;
const firstTurnStage=30;
const shortTapDuration=.34;
const rapidTapInterval=.42;
const lesson = ['ear', 'paw', 'eye', 'turn'];
export class CheeseCues {
 constructor(random, practice=false) {
  this.random=random;
  this.practice=practice;
  this.step=0;
  this.guided=practice;
  this.mistake='';
  this.slide=0;
  this.noisePerBag=.32;
  this.begin('ear',1);
 }
 begin(kind,stage) {
  this.kind=kind;
  this.age=0;
  this.sleepLeft=0;
  this.resuming=false;
  this.quietTime=0;
  this.stage=stage;
  this.version=(this.version||0)+1;
  this.direction=kind==='turn'?(this.random()<.5?-1:1):0; // cat's gaze
  this.readTime=Math.max(.31,.56-.005*(stage-1));
  const workWindow=1.4-Math.min(.54,(stage-1)*.016)+this.random()*.35;
  this.window=({ear:workWindow,paw:workWindow,eye:.30,turn:1.05})[kind];
  if(kind==='turn'&&stage===firstTurnStage)this.window=1.45;
  this.glideTime=null;
  this.dragOffset=0;
  this.waitingForGesture=this.guided;
  this.eyeSettled=false;
  this.lastPawTapAt=null;
  this.downTime=0;
  this.work=0;
  this.armed=false;
 }
 next(stage) {
  if(this.practice) {
   this.mistake='';
   this.step++;
   if(this.step===lesson.length){this.step=0;this.guided=false;}
   this.begin(lesson[this.step],stage);
   return;
  }
  // Eyes and turns interrupt work briefly, then always offer another tear.
  const options=this.kind==='ear'?['paw','eye']:this.kind==='paw'?['ear','eye']:['ear','paw'];
  if(stage>=firstTurnStage && (this.kind==='ear'||this.kind==='paw'))options.push('turn');
  this.begin(options[Math.floor(this.random()*options.length)],stage);
 }
 newBag(stage) {
  // Some bags crinkle more loudly. Keep the first bag quiet while learning.
  this.noisePerBag=stage===1?.32:.32+.50*this.random()**4;
  this.begin(stage===firstTurnStage?'turn':this.random()<.5?'ear':'paw',stage);
 }
 fail(game,message) {
  if(this.practice){
   game.holding=false;
   const direction=this.direction;
   this.begin(this.kind,this.stage);
   this.direction=direction;
   this.mistake=message;
  }else{this.mistake=message;game.end('caught');}
 }
 addNoise(game,amount) {
  this.quietTime=0;
  game.danger=Math.min(1,game.danger+amount*game.sensitivity*game.temperament.alert);
  if(game.danger>=1){this.fail(game,'바스락! 고양이가 고개를 들면 손을 떼요.');return;}
  const stage=game.danger>=.73?2:game.danger>=.43?1:0;
  if(stage>game.warnStage)game.warn(stage);
 }
 resumeAfterWarning() {
  // Allow work immediately while preserving time to recognize the pose.
  this.begin(this.kind,this.stage);
  this.resuming=true;
 }
 press(game) {
  if(this.sleepLeft>0)this.resumeAfterWarning();
  if(game.warning){
   this.quietTime=0;
   if(game.warnTime>.24)this.addNoise(game,.12);
   return;
  }
  this.dragOffset=this.slide;
  this.armed=true;
  this.downTime=0;
  if(!this.practice && this.kind==='eye' && this.age>=this.readTime)
   this.fail(game,'실눈이 열리면 손을 쉬어요.');
 }
 release(game, deliberate) {
  if(!deliberate){this.lastPawTapAt=null;return;}
  if(this.guided && this.kind==='eye'&&!this.eyeSettled){
   this.waitingForGesture=false;
   this.eyeSettled=true;
   this.mistake='';
   return;
  }
  if(!this.armed||game.warning||this.sleepLeft>0)return;
  this.armed=false;
  if(this.kind==='paw' && this.age>=this.readTime){
   if(this.downTime>shortTapDuration){this.lastPawTapAt=null;return;}
   if(this.lastPawTapAt!==null && game.clock-this.lastPawTapAt<=rapidTapInterval){
    this.fail(game,'기지개 중에는 연타하면 들켜요. 쉬었다가 다시 꾹!');
    return;
   }
   this.lastPawTapAt=game.clock;
  }
  if(this.kind==='ear' && this.downTime<=shortTapDuration){
   if(!this.practice)this.addNoise(game,.15*this.noisePerBag);
   game.tear=Math.min(1,game.tear+.15);
   if(this.guided){
    this.waitingForGesture=false;
    this.mistake='';
    if(game.tear>=1)game.change('lessonPassed');
   }
  }
 }
 drag(game,dx,dy) {
  if(this.kind!=='turn'||!game.holding||this.glideTime!==null)return;
  if(Math.abs(dx)<5||Math.abs(dx)<Math.abs(dy)*1.3){this.slide=this.dragOffset;return;}
  this.slide=Math.max(-HIDE_DISTANCE,Math.min(HIDE_DISTANCE,this.dragOffset+dx));
  if(Math.abs(dx)<HIDE_DISTANCE)return;
  if(Math.sign(dx)===this.direction){
   if(this.age>=this.readTime)this.fail(game,'고양이가 보는 반대쪽으로 쓱!');
   return;
  }
  this.waitingForGesture=false;
  this.mistake='';
  this.glideStart=this.slide;
  this.glideTime=0;
 }
 update(game,dt) {
  if(this.sleepLeft>0){
   this.sleepLeft=Math.max(0,this.sleepLeft-dt);
   if(this.sleepLeft===0)this.resumeAfterWarning();
   return;
  }
  if(!this.practice){
   if(!game.holding){
    this.quietTime+=dt;
    if(this.quietTime>.20)game.danger=Math.max(0,game.danger-dt*.68);
   }
   if(game.warning){
    this.armed=false;
    if(game.holding)this.addNoise(game,dt*.65);
    else if(this.quietTime>=(game.warnStage===2?.36:.24)){
     game.danger=0;
     game.calm();
     this.noisePerBag=.32;
     this.sleepLeft=.48;
    }
    return;
   }
  }
  if(this.glideTime!==null){
   this.glideTime+=dt;
   const t=Math.min(1,this.glideTime/glideDuration);
   this.slide=this.glideStart+(-this.direction*78-this.glideStart)*(1-(1-t)**3);
   if(t>=1-1e-8){
    game.holding=false;
    if(this.guided)game.change('lessonPassed');
    else this.next(this.stage);
   }
   return;
  }
  if(this.kind!=='turn'||!game.holding)this.slide*=Math.exp(-dt*8);
  this.age=this.waitingForGesture?Math.min(this.readTime,this.age+dt):this.age+dt;
  if(game.holding)this.downTime+=dt;
  if(this.age<this.readTime&&!(this.resuming&&this.kind==='paw'))return;
  if(!this.guided && this.kind==='eye' && game.holding){this.fail(game,'실눈이 열리면 손을 떼요.');return;}

  if(this.kind==='ear' && game.holding && this.downTime>shortTapDuration){this.fail(game,'쫑긋한 귀에는 짧게 톡톡!');return;}
  if((this.kind==='paw'||this.eyeSettled) && game.holding){
   if(this.practice&&this.downTime<=shortTapDuration){
    if(!this.guided&&this.age>=this.readTime+this.window)this.next(this.stage);
    return;
   }
   this.waitingForGesture=false;
   this.mistake='';
   game.tear=Math.min(1,game.tear+.88*dt);
   this.work+=dt;
   if(!this.practice){this.addNoise(game,dt*.88*this.noisePerBag);if(game.warning)return;}
   if(this.guided&&this.kind==='paw'&&game.tear>=.55){
    this.next(this.stage);
    return;
   }
   if(this.guided && game.tear>=1){game.change('lessonPassed');return;}
   if(this.practice&&!this.guided&&this.work>=.65){this.next(this.stage);return;}
  }
  if(this.guided||this.age<this.readTime+this.window)return;
  if(!this.practice&&this.kind==='turn'){this.fail(game,'고개를 돌리면 봉지를 옆으로 숨겨요.');return;}
  this.next(this.stage);
 }
}

const scoreLesson = ['sleep', 'paw', 'eye', 'turn'];
const HOLD_POINT_SECONDS = .2;
const TAP_PROGRESS = .15;
const HOLD_PROGRESS_PER_SECOND = .88;

export class ScoreCues extends CheeseCues {
 constructor(random, practice = false, temperament = {alert: 1, settle: 1}) {
  super(random, practice);
  this.temperament = temperament;
  this.begin('sleep', 1);
 }

 begin(kind, stage) {
  super.begin(kind, stage);
  this.pressKind = null;
  this.holdCredited = 0;
  this.warningShown = false;
  this.firstTurn = kind === 'turn' && stage === firstTurnStage && !this.hasShownTurn;
  if (kind === 'turn') this.hasShownTurn = true;
  if (kind === 'sleep') this.window = 1.4 - Math.min(.54, (stage - 1) * .016) + this.random() * .35;
  if (kind === 'ear') this.window = .36;
  if (kind === 'turn') this.window = this.firstTurn ? 1.45 : 1.05;
  if (this.temperament) {
   this.readTime /= Math.sqrt(this.temperament.alert);
   if (this.waiting) this.window /= this.temperament.settle;
  }
 }

 get waiting() {
  return (this.kind === 'ear' || this.kind === 'eye') && !this.eyeSettled;
 }

 next(stage) {
  if (this.practice) {
   this.mistake = '';
   this.step++;
   this.guided = this.step < scoreLesson.length;
   this.begin(scoreLesson[this.step] ?? 'sleep', stage);
   return;
  }
  if (this.kind === 'ear') {
   this.begin('eye', stage);
   return;
  }
  if (this.kind === 'eye' || this.kind === 'turn') {
   this.begin('sleep', stage);
   return;
  }
  const options = [this.kind === 'sleep' ? 'paw' : 'sleep', 'ear'];
  if (stage >= firstTurnStage) options.push('turn');
  this.begin(options[Math.floor(this.random() * options.length)], stage);
 }

 newBag(stage) {
  this.begin(stage === firstTurnStage ? 'turn' : this.random() < .5 ? 'sleep' : 'paw', stage);
 }

 fail(game, message) {
  if (this.practice) return super.fail(game, message);
  game.loseLife(message);
 }

 press(game) {
  this.dragOffset = this.slide;
  this.armed = true;
  this.pressKind = this.kind;
  this.downTime = 0;
  this.holdCredited = 0;
  if (!this.guided && this.waiting && this.age >= this.readTime) {
   this.fail(game, '고양이가 깨려 하면 손을 떼요.');
  }
 }

 release(game, deliberate) {
  const pressKind = this.pressKind;
  this.pressKind = null;
  this.armed = false;
  if (!deliberate) {
   this.lastPawTapAt = null;
   return;
  }
  if (this.guided && this.kind === 'eye' && !this.eyeSettled) {
   this.waitingForGesture = false;
   this.eyeSettled = true;
   this.mistake = '';
   return;
  }
  // An input started on the previous pose can be released safely.
  if (pressKind !== this.kind) return;
  const canJudge = this.age >= this.readTime;
  if (this.waiting) {
   if (canJudge) this.fail(game, '고양이가 깨려 하면 손을 떼요.');
   return;
  }
  if (this.kind === 'paw') {
   if (!canJudge || this.downTime >= HOLD_POINT_SECONDS - 1e-8) {
    this.lastPawTapAt = null;
    return;
   }
   // As in v2, one brief tap is a chance to switch to a hold.
   if (this.lastPawTapAt !== null && game.clock - this.lastPawTapAt <= rapidTapInterval) {
    this.fail(game, '기지개 중에는 연타하면 들켜요. 쉬었다가 다시 꾹!');
    return;
   }
   this.lastPawTapAt = game.clock;
   return;
  }
  if (this.kind !== 'sleep') return;
  if (this.downTime > shortTapDuration) {
   if (canJudge) this.fail(game, '잠들어 있을 때는 짧게 톡톡!');
   return;
  }
  game.tear = Math.min(1, game.tear + TAP_PROGRESS);
  game.addTearScore();
  this.waitingForGesture = false;
  this.mistake = '';
  if (this.guided && game.tear >= 1) game.change('lessonPassed');
 }

 update(game, dt) {
  if (this.glideTime !== null) {
   super.update(game, dt);
   if (this.glideTime === null && !this.guided) game.onEvent({type: 'hide'});
   return;
  }

  if (!this.practice && this.waiting && !this.warningShown) {
   this.warningShown = true;
   game.onEvent({type: 'warning', stage: this.kind === 'ear' ? 1 : 2});
  }
  if (this.kind !== 'turn' || !game.holding) this.slide *= Math.exp(-dt * 8);
  this.age = this.waitingForGesture ? Math.min(this.readTime, this.age + dt) : this.age + dt;
  if (game.holding) this.downTime += dt;

  if (game.holding && this.age >= this.readTime) {
   if (!this.guided && this.waiting) return this.fail(game, '고양이가 깨려 하면 손을 떼요.');
   if (this.kind === 'sleep' && this.downTime > shortTapDuration) {
    return this.fail(game, '잠들어 있을 때는 짧게 톡톡!');
   }
  }

  const canHold = (this.kind === 'paw' || this.eyeSettled) && game.holding && this.pressKind === this.kind;
  if (canHold && this.downTime >= HOLD_POINT_SECONDS - 1e-8) {
   const used = Math.min(this.downTime - this.holdCredited, (1 - game.tear) / HOLD_PROGRESS_PER_SECOND);
   const ticksBefore = Math.floor((this.holdCredited + 1e-8) / HOLD_POINT_SECONDS);
   this.holdCredited += used;
   const ticksAfter = Math.floor((this.holdCredited + 1e-8) / HOLD_POINT_SECONDS);
   game.tear = Math.min(1, game.tear + used * HOLD_PROGRESS_PER_SECOND);
   for (let tick = ticksBefore; tick < ticksAfter; tick++) game.addTearScore();
   this.waitingForGesture = false;
   this.mistake = '';
   if (this.guided && this.kind === 'paw' && game.tear >= .55) return this.next(this.stage);
   if (this.guided && game.tear >= 1) return game.change('lessonPassed');
  }

  if (this.guided || game.tear >= 1 || this.age < this.readTime + this.window) return;
  if (this.kind === 'turn') return this.fail(game, '고양이의 시선 반대쪽으로 봉지를 밀어요.');
  this.next(this.stage);
 }
}
