// Coordinates for hide gestures use the game's 360-unit-wide canvas.
export const HIDE_DISTANCE=48;
const glideDuration=.48;
const lesson = ['ear', 'paw', 'eye', 'turn'];
export class CheeseCues {
 constructor(random, practice=false) {
  this.random=random;
  this.practice=practice;
  this.step=0;
  this.guided=practice;
  this.mistake='';
  this.slide=0;
  this.begin('ear',1);
 }
 begin(kind,stage) {
  this.kind=kind;
  this.age=0;
  this.stage=stage;
  this.version=(this.version||0)+1;
  this.direction=kind==='turn'?(this.random()<.5?-1:1):0; // cat's gaze
  this.readTime=Math.max(.31,.56-.005*(stage-1));
  const workWindow=1.4-Math.min(.54,(stage-1)*.016)+this.random()*.35;
  this.window=({ear:workWindow,paw:workWindow,eye:.30,turn:1.05})[kind];
  if(kind==='turn'&&stage===51)this.window=1.45;
  this.glideTime=null;
  this.dragOffset=0;
  this.firstTapAt=null;
  this.presses=0;
  this.downTime=0;
  this.work=0;
  this.eyeOpen=false;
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
  if(stage>50 && (this.kind==='ear'||this.kind==='paw'))options.push('turn');
  this.begin(options[Math.floor(this.random()*options.length)],stage);
 }
 newBag(stage) {
  this.begin(stage===51?'turn':this.random()<.5?'ear':'paw',stage);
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
 press(game) {
  this.dragOffset=this.slide;
  this.armed=true;
  this.downTime=0;
  if(this.kind==='paw' && ++this.presses>1 && this.age>=this.readTime)
   this.fail(game,'앞발을 뻗으면 연타 대신 한 번 꾹!');
  if(!this.practice && this.kind==='eye' && this.age>=this.readTime)
   this.fail(game,'실눈이 열리면 손을 쉬어요.');
 }
 release(game, deliberate) {
  if(!deliberate){this.eyeOpen=false;return;}
  if(this.practice && this.kind==='eye'){
   if(!this.guided)this.next(this.stage);
   else if(this.eyeOpen)game.change('lessonPassed');
   return;
  }
  if(this.practice && this.kind==='paw'){this.work=0;}
  if(!this.armed)return;
  this.armed=false;
  if(this.kind==='ear' && this.downTime<=.34){
   game.tear=Math.min(1,game.tear+.15);
   if(this.practice){
    this.firstTapAt??=this.age;
    if(this.guided){if(game.tear>=1)game.change('lessonPassed');}
    else if(this.age-this.firstTapAt>=this.window)this.next(this.stage);
   }
  }
 }
 drag(game,dx,dy) {
  if(this.kind!=='turn'||!game.holding||this.glideTime!==null)return;
  if(Math.abs(dx)<5||Math.abs(dx)<Math.abs(dy)*1.3){this.slide=this.dragOffset;return;}
  this.slide=Math.max(-HIDE_DISTANCE,Math.min(HIDE_DISTANCE,this.dragOffset+dx));
  if(Math.abs(dx)<HIDE_DISTANCE)return;
  if(Math.sign(dx)===this.direction){
   if(this.age>=this.readTime)this.fail(game,'치즈가 보는 반대쪽으로 쓱!');
   return;
  }
  this.glideStart=this.slide;
  this.glideTime=0;
 }
 update(game,dt) {
  if(this.glideTime!==null){
   this.glideTime+=dt;
   const t=Math.min(1,this.glideTime/glideDuration);
   this.slide=this.glideStart+(-this.direction*78-this.glideStart)*(1-(1-t)**3);
   if(t===1){
    game.holding=false;
    if(this.guided)game.change('lessonPassed');
    else this.next(this.stage);
   }
   return;
  }
  if(this.kind!=='turn'||!game.holding)this.slide*=Math.exp(-dt*8);
  this.age+=dt;
  if(game.holding)this.downTime+=dt;
  if(this.age<this.readTime)return;
  if(!this.practice && this.kind==='eye' && game.holding){this.fail(game,'실눈이 열리면 손을 떼요.');return;}
  if(this.guided && this.kind==='eye' && game.holding && this.downTime>=.45)this.eyeOpen=true;
  if(this.kind==='ear' && game.holding && this.downTime>.34){this.fail(game,'쫑긋한 귀에는 짧게 톡톡!');return;}
  if(this.kind==='paw' && game.holding){
   this.presses=Math.max(1,this.presses);
   game.tear=Math.min(1,game.tear+.88*dt);
   this.work+=dt;
   if(this.guided && game.tear>=1){game.change('lessonPassed');return;}
   if(this.practice&&!this.guided&&this.work>=.65){this.next(this.stage);return;}
  }
  if(this.practice||this.age<this.readTime+this.window)return;
  if(this.kind==='turn'){this.fail(game,'고개를 돌리면 봉지를 옆으로 숨겨요.');return;}
  this.next(this.stage);
 }
}
