import {CheeseCues, ScoreCues} from './cheese-cues.mjs?v=3';
import {ChuruFlight} from './churu.mjs';
export const TEMPERAMENTS = {
 gentle:{name:'순진한 고양이',hint:'귀가 느긋하게 움직이고 금세 다시 잠들어요.',alert:.78,settle:1.3},
 normal:{name:'보통 고양이',hint:'바스락 소리가 이어지면 귀를 세워요.',alert:1,settle:1},
 alert:{name:'예민한 고양이',hint:'귀가 빨리 돌아와요. 쫑긋하면 잠깐 멈춰요.',alert:1.24,settle:.9},
 sensitive:{name:'민감한 고양이',hint:'눈을 뜨면 바로 떼세요. 다시 잠들 때까지 기다려요.',alert:1.5,settle:.78}
};
// Every character reads the same gestures; temperament still scales noise.
export function usesCuePatterns(cat){return Boolean(cat);}
export const CATS = [
 {id:'cheese',temperament:'normal',name:'치즈',color:'#ee922c',type:'orange',tag:'간식은 내가 접수한다냥',desc:'봉지를 뺏어 눈 감고 오독오독.',ending:['이 봉지는 이제 내 거다냥!','눈 감고… 오독오독. 행복하다냥.'],warnings:['귀 레이더, 가동…','냄새가 수상하다냥?','꼬리가 씰룩! 손 떼라냥!']},
 {id:'black',temperament:'sensitive',name:'까망이',color:'#3f485c',type:'black',tag:'어둠 속 간식 도둑',desc:'눈만 번쩍! 앞발로 봉지를 슬쩍.',ending:['어둠 속에서… 눈이 번쩍!','앞발만 쓱. 아무도 못 봤다냥.'],warnings:['어둠 속 귀가 쫑긋…','누가 바스락거렸냥?','눈이 번쩍! 그대로 멈춰!']},
 {id:'tuxedo',temperament:'normal',name:'턱시도',color:'#374454',type:'tuxedo',tag:'품격 있는 한입',desc:'봉지를 세우고 한 조각씩 얌전히.',ending:['먼저 봉지를 반듯하게.','한 조각씩, 품위 있게 냠.'],warnings:['귀를 세우고 경청 중…','흠, 예의 없는 소리군.','지금 손을 떼는 게 좋겠냥.']},
 {id:'calico',temperament:'alert',name:'삼색이',color:'#e3a56d',type:'calico',tag:'봉지 모자가 딱이야',desc:'얼굴을 쏙! 봉지를 모자처럼.',ending:['과자가 어디 있냥? 얼굴을 쏙!','짜잔! 오늘의 모자는 과자 봉지!'],warnings:['저 소리, 재밌겠다냥.','고개가 갸웃… 뭐 하냥?','벌떡! 나도 끼워 달라냥!']},
 {id:'white',temperament:'normal',name:'흰둥이',color:'#eee9db',type:'white',tag:'완벽한 척, 부스러기 잔뜩',desc:'다 먹고 딴청. 입가는 부스러기.',ending:['냠냠… 증거는 없애야지.','나 아무것도 안 먹었는데냥?'],warnings:['하얀 귀가 팔랑…','킁킁, 맛있는 냄새다냥.','못 들은 척은 여기까지다냥!']},
 {id:'boss',temperament:'gentle',name:'회장님',color:'#9098a7',type:'gray',tag:'눈 뜨는 건 귀찮다냥',desc:'통통한 몸, 눈 감고 앞발만 쭈욱.',ending:['눈 뜨는 건 귀찮다냥…','앞발만 쭈욱. 간식, 이리 와.'],warnings:['회장님의 귀가 꿈틀…','낮게 그르릉… 수상하군.','앞발 출동 직전! 멈춰라냥!']},
 {id:'siamese',temperament:'sensitive',name:'샴이',color:'#d9c3a0',type:'siamese',tag:'바스락이 최고 장난감',desc:'과자 대신 빈 봉지를 꾹꾹 밟기.',ending:['과자는 됐다냥. 봉지를 내놔!','꾹꾹! 바스락! 이 소리 최고다냥!'],warnings:['바스락? 귀가 번쩍!','발끝이 꼼지락…','봉지 밟으러 간다냥! 멈춰!']},
 {id:'fluffy',temperament:'gentle',name:'복실이',color:'#d0b19b',type:'fluffy',tag:'목털 속 간식 보관함',desc:'간식 찾는 중. 이미 목털에 하나!',ending:['분명 여기 과자가 있었는데냥…','앗! 내 목털에 붙어 있었냥!'],warnings:['복실한 귀가 살랑…','목털을 털고 킁킁…','온몸이 들썩! 손 떼라냥!']},
 {id:'spots',temperament:'alert',name:'점박이',color:'#ede3ca',type:'spots',tag:'과자는 크고 나는 작고',desc:'얼굴만 한 과자를 들다가 발라당.',ending:['우와! 내 얼굴만 한 과자다냥!','으앗, 무겁다냥! 발라당~'],warnings:['아기 귀가 뾰꼭…','작은 코가 킁킁!','폴짝! 들키기 전에 멈춰!']},
 {id:'grandpa',temperament:'gentle',name:'할배냥',color:'#b5b0a3',type:'old',tag:'딱 한 조각이면 충분',desc:'가늘게 째려보고 한 조각, 다시 잠.',ending:['거, 밤중에 좀 조용히 하게냥.','딱 하나만. 그럼 다시… 쿨쿨.'],warnings:['느릿하게 귀가 쫑긋…','한쪽 눈이 스르륵…','에헴! 밤에는 조용히 하게냥.']}
];
export const ROUND_SECONDS=155;
export const FEVER_INTERVAL=7;
export const FEVER_SECONDS=5;
export const STARTING_LIVES=3;
export const COMBO_SECONDS=5;
const COMBO_BAGS=3;
const MISTAKE_RECOVERY_SECONDS=.7;
export const REVIVE_SECONDS=20;
export const REVIVE_COUNTDOWN=3;
// New prints use the yellow wrapper's seam, pivot and two-frame atlas layout.
export const PACKAGES=[
 ['yellow','potato'], ['yellow','cookie'], ['yellow','puff'],
 ['yellow','tide'], ['yellow','orchard'], ['yellow','comet'], ['yellow','lava'],
 ['yellow','garden'], ['yellow','circus'], ['yellow','pearl'], ['yellow','crown']
];
export function packageForStage(stage){
 if(stage<30)return PACKAGES[Math.floor((stage-1)/10)];
 const newPrints=PACKAGES.length-3;
 return PACKAGES[3+Math.floor((stage-30)/10)%newPrints];
}
export const ENDING_DURATION=8;
export class Game {
 constructor({random=Math.random,onEvent=()=>{},version=2}={}){this.random=random;this.onEvent=onEvent;this.version=version;this.selected=0;this.state='loading';this.clock=0;this.stateTime=0;this.resetRound();}
 get cat(){return CATS[this.selected]}
 get temperament(){return TEMPERAMENTS[this.cat.temperament]}
 get difficulty(){
  const index=this.level;
  return {tier:index<3?0:index<5?1:2,tear:2.65+Math.min(.95,.4*index/29),
   danger:index<5?2.65-.06*index:Math.max(1.2,2.15-.028*(index-5))};
 }
 get feverBonus(){return Math.min(5,Math.floor(this.combo/2));}
 get scoreMode(){return this.version===3;}
 get comboPaused(){
  return ['fever','settling','paused'].includes(this.state) || Boolean(this.complete ||
   this.cues?.waiting || this.cues?.kind==='turn');
 }
 resetScoring(){
  this.score=0;
  this.lives=STARTING_LIVES;
  this.streak=0;
  this.bagCombo=0;
  this.bestCombo=0;
  this.comboLeft=0;
  this.recoveryLeft=0;
  this.mistake='';
 }
 resetStreak(){
  this.streak=0;
  this.bagCombo=0;
  this.comboLeft=0;
 }
 addTearScore(){
  if(!this.scoreMode || this.state!=='play')return;
  const combo=this.bagCombo;
  let amount=1;
  if(combo>=60)amount=5;
  else if(combo>=30)amount=4;
  else if(combo>=10)amount=3;
  else if(combo>=1)amount=2;
  this.score+=amount;
  this.comboLeft=COMBO_SECONDS;
  this.onEvent({type:'score',amount});
 }
 loseLife(message){
  if(this.state!=='play' || this.recoveryLeft>0)return;
  this.release(false);
  this.mistake=message;
  this.resetStreak();
  this.lives--;
  if(this.lives===0){
   this.end('caught');
   return;
  }
  this.recoveryLeft=MISTAKE_RECOVERY_SECONDS;
  this.onEvent({type:'miss',message});
 }
 tickScoring(dt){
  if(this.recoveryLeft>0){
   this.recoveryLeft=Math.max(0,this.recoveryLeft-dt);
   if(!this.recoveryLeft)this.cues.begin('sleep',this.level+1);
   return false;
  }
  const validHold=this.holding && this.cues.kind==='paw' && this.cues.pressKind==='paw';
  if(!this.comboPaused && !validHold && this.comboLeft>0){
   this.comboLeft=Math.max(0,this.comboLeft-dt);
   if(this.comboLeft<1e-8)this.resetStreak();
  }
  return true;
 }
 newCues(practice=false){
  return this.scoreMode ? new ScoreCues(this.random,practice,this.temperament) : new CheeseCues(this.random,practice);
 }
 resetRound(){this.resetScoring();this.reviveUsed=false;this.reviveToken=null;this.countdownLeft=0;this.cues=null;this.rewarded=false;this.sensitivity=.88+this.random()*.24;this.feverLeft=0;this.combo=0;this.churu=0;this.lastSwipe=-Infinity;this.resumeState="play";this.left=ROUND_SECONDS;this.points=0;this.level=0;this.tear=0;this.visualTear=0;this.danger=0;this.holding=false;this.tension=0;this.tensionVelocity=0;this.complete=0;this.warning=null;this.warnTime=0;this.warnStage=0;this.lastReason='';}
 change(state){if(state!=='ad')this.reviveToken=null;this.holding=false;this.state=state;this.stateTime=0;this.onEvent({type:'state',state});}
 select(index){if(!Number.isInteger(index)||!CATS[index])return;this.selected=index;this.onEvent({type:'select',index});}
 start(){this.resetRound();if(usesCuePatterns(this.cat))this.cues=this.newCues();this.change('play');}
 practice(){this.select(0);this.resetRound();this.cues=this.newCues(true);this.change('demo');}
 nextLesson(){
  if(this.state!=='lessonPassed')return;
  this.tear=this.visualTear=this.tension=this.tensionVelocity=0;
  this.cues.slide=0;
  this.cues.next(1);
  if(this.cues.guided)this.change('demo');
  else {this.resetRound();this.change('home');}
 }
 hold(){
  if(!['demo','play'].includes(this.state)||this.complete||this.recoveryLeft>0||this.holding||this.cues?.glideTime!=null)return false;
  this.holding=true;this.cues?.press(this);
  if(!this.holding)return false;
  this.onEvent({type:'grip'});return true;
 }
 release(score=true){
  if(!this.holding)return;
  this.holding=false;this.cues?.release(this,score);
  if(!this.scoreMode&&score&&this.warnStage===2&&!this.rewarded){
   this.rewarded=true;this.left++;this.onEvent({type:'perfect'});
  }
  this.onEvent({type:'release'});
 }
 pause(){
  if(!['play','fever','settling','reviving'].includes(this.state))return;
  if(this.cues){this.cues.armed=false;this.cues.lastPawTapAt=null;this.cues.downTime=0;}
  this.resumeState=this.state;this.pausedTime=this.stateTime;this.change('paused');
 }
 swipe(a,b){
  if(this.state!=='fever')return false;
  const hits=this.flight.slice(a,b);
  if(!hits.length)return false;
  this.lastSwipe=this.clock;this.combo+=hits.length;this.churu+=hits.length;
  this.onEvent({type:'churu',hits});return true;
 }
 keyboardSlice(){
  if(this.state!=='fever')return false;
  const target=this.flight.packets.find(p=>!p.cut&&p.y<565);
  return target?this.swipe({x:target.x-28,y:target.y},{x:target.x+28,y:target.y}):false;
 }
 resume(){if(this.state==='paused'){this.change(this.resumeState);this.stateTime=this.pausedTime;}}
 get canRevive(){return !this.scoreMode&&this.state==='result'&&!this.reviveUsed&&['caught','timeout'].includes(this.lastReason);}
 beginRevive(){
  if(!this.canRevive)return null;
  const token={};this.reviveToken=token;this.change('ad');return token;
 }
 cancelRevive(token){
  if(this.state!=='ad'||!token||this.reviveToken!==token)return false;
  this.reviveToken=null;this.change('result');return true;
 }
 completeRevive(token){
  if(this.state!=='ad'||!token||this.reviveToken!==token||this.reviveUsed)return false;
  this.reviveToken=null;this.reviveUsed=true;
  if(this.lastReason==='timeout')this.left=REVIVE_SECONDS;
  this.danger=0;this.warning=null;this.warnStage=0;this.warnTime=0;
  this.holding=false;this.tension=0;this.tensionVelocity=0;
  // Keep score, bag progress and any already-scored completion/fever pending.
  this.cues=new CheeseCues(this.random);this.cues.newBag(this.level+1);
  this.countdownLeft=REVIVE_COUNTDOWN;this.change('reviving');return true;
 }
 end(reason){this.lastReason=reason;this.onEvent({type:reason});this.change('result');}
 preview(){this.previewReturn=this.state==='result'?'result':'select';this.change('preview');}
 warn(stage){
  this.warnStage=stage;this.warnTime=0;this.warning=stage===1?'ear':'peek';
  this.onEvent({type:'warning',stage,kind:this.warning});
 }
 calm(){
  this.warnStage=0;this.warning=null;this.warnTime=0;
  this.sensitivity=.88+this.random()*.24;
 }
 update(dt){
  // Pausing freezes every simulation value, including the ending and bag springs.
  if(this.state==='paused'||this.state==='ad'||!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(dt,.05);this.clock+=dt;this.stateTime+=dt;
  if(this.state==='reviving'){
   this.countdownLeft=Math.max(0,REVIVE_COUNTDOWN-this.stateTime);
   if(this.countdownLeft<1e-8){this.countdownLeft=0;this.lastReason='';this.change('play');}
   return;
  }
  if(this.state==='lessonPassed'){
   if(this.stateTime>=.4)this.nextLesson();
   return;
  }
  if(this.state==='preview'&&this.stateTime>=ENDING_DURATION){this.change(this.previewReturn);return;}
  if(this.state==='fever'){
   const previousWave=this.flight.wave;this.flight.update(dt);
   if(this.flight.wave!==previousWave)this.onEvent({type:'launch'});
   this.feverLeft=Math.max(0,this.feverLeft-dt);
   if(!this.feverLeft){this.left+=this.feverBonus;this.change('settling');}
   return;
  }
  if(this.state==='settling'){
   if(this.stateTime>=1.25){
    this.change('play');
   }
   return;
  }
  if(this.state==='demo'){
   this.cues.update(this,dt);
   this.updateMaterial(dt);return;
  }
  if(this.state!=='play')return;
  this.left=Math.max(0,this.left-dt);
  if(this.left<1e-8){this.left=0;this.end('timeout');return;}
  if(this.scoreMode&&!this.tickScoring(dt)){this.updateMaterial(dt);return;}
  if(this.warning)this.warnTime+=dt;
  if(this.complete>0){this.danger=Math.max(0,this.danger-dt*.67);this.complete=Math.max(0,this.complete-dt);if(this.complete===0){this.rewarded=false;this.danger=0;this.calm();this.tear=this.visualTear=0;this.level=this.points;this.cues?.newBag(this.level+1);
   if(this.scoreMode){
    this.bagCombo=Math.max(0,this.streak-COMBO_BAGS+1);
    this.bestCombo=Math.max(this.bestCombo,this.bagCombo);
    if(this.bagCombo===1)this.onEvent({type:'combo'});
   }
   if(this.points%FEVER_INTERVAL===0){
    this.flight=new ChuruFlight(this.random);this.feverLeft=FEVER_SECONDS;this.combo=0;this.lastSwipe=-Infinity;
    this.change('fever');
   }else this.onEvent({type:'newbag'});}}
  else if(this.cues){this.cues.update(this,dt);if(this.state!=='play')return;}
  else if(this.holding){
   this.danger=Math.min(1,this.danger+dt*this.sensitivity*this.temperament.alert/this.difficulty.danger);
   if(this.danger>=1){this.end('caught');return;}
   const stage=this.danger>=.76?2:this.danger>=.40?1:0;
   if(stage>this.warnStage)this.warn(stage);
   this.tear=Math.min(1,this.tear+dt/this.difficulty.tear);

  }else{
   this.danger=Math.max(0,this.danger-dt*.96*this.temperament.settle);
   if(this.warning&&this.danger<=.08)this.calm();
   else if(this.warnStage===2&&this.danger<.40){
    this.warnStage=1;this.warning='ear';this.warnTime=0;
   }
  }
   if(!this.complete&&this.tear>=1){
    this.complete=1.05;this.points++;if(this.scoreMode)this.streak++;this.release(false);
    this.onEvent({type:'snack',points:this.points});
   }
  this.updateMaterial(dt);
 }
 updateMaterial(dt){
  const target=this.holding?1:0;
  this.tensionVelocity+=((target-this.tension)*160-this.tensionVelocity*18)*dt;
  this.tension+=this.tensionVelocity*dt;
  this.visualTear+=(this.tear-this.visualTear)*(1-Math.exp(-dt*14));
 }
 snapshot(){return {version:this.version,score:this.score,lives:this.lives,streak:this.streak,bagCombo:this.bagCombo,bestCombo:this.bestCombo,comboLeft:this.comboLeft,comboPaused:this.comboPaused,recoveryLeft:this.recoveryLeft,reviveUsed:this.reviveUsed,canRevive:this.canRevive,countdownLeft:this.countdownLeft,cue:this.cues?{...this.cues,random:undefined}:null,targets:this.state==='fever'?this.flight.packets.filter(p=>!p.cut).map(({x,y})=>({x,y})):[],feverLeft:this.feverLeft,churu:this.churu,combo:this.combo,state:this.state,selected:this.selected,cat:this.cat.id,temperament:this.cat.temperament,left:this.left,points:this.points,level:this.level,tear:this.tear,visualTear:this.visualTear,danger:this.danger,holding:this.holding,tension:this.tension,complete:this.complete,warning:this.warning,warnStage:this.warnStage,stateTime:this.stateTime,lastReason:this.lastReason};}
}
