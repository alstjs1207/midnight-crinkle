import {ReviveFlow} from './rewarded-ad.mjs';
import {createRewardedAds} from './test-ad.mjs';
import {HIDE_DISTANCE} from './cheese-cues.mjs?v=8';
import {spriteNames,clips} from './sprites/manifest.js';
import {prepareRecord,shareRecord,saveBest,discardRecord} from './record.js?v=revive1';
import {seamMotion} from './foil.js';
import {soundEvent,soundFrame,endingSound} from './soundtrack.js?v=revive1';
import {Game,CATS,usesCuePatterns,TEMPERAMENTS,ENDING_DURATION,PACKAGES,packageForStage} from './game-core.mjs?v=revive1';
const $=s=>document.querySelector(s), canvas=$('#scene'),ctx=canvas.getContext('2d');
const sprites={},thumbs=[];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const ramp=(t,a,b)=>smooth((t-a)/(b-a));
let last=0,viewTime=0,pointerId=null,spaceHeld=false,noticeText='',particles=[],flash=0;
let nextBagHeld=false,bonusUntil=0,roundBest=0,reviveFlow;
const game=new Game({onEvent:event});
// Read-only inspection surface for QA. All gameplay input still goes through the UI.
window.catGame={snapshot:()=>game.snapshot(),characters:CATS.map(({id,name})=>({id,name}))};
function event(e){
 if(e.type==='state'&&e.state==='reviving'&&(document.hidden||!document.hasFocus())){
  game.pause();
  return;
 }
 soundEvent(e,game);
 if(e.type==='state'&&e.state==='result')roundBest=saveBest(game.cat.id,game.points);
 if(e.type==='state'){if(e.state!=='ad')reviveFlow?.cancel();if(e.state!=='result')discardRecord();pointerId=null;spaceHeld=false;nextBagHeld=false;syncUI();}
 if(e.type==='state'&&e.state==='play'&&!game.reviveUsed)reviveFlow?.prepare();
 if(e.type==='perfect')bonusUntil=game.clock+.75;
 if(e.type==='select')refreshSelection();
 if(e.type==='churu'&&game.combo===e.hits.length)firstTreatTime=game.clock;
 
 if(e.type==='warning' && e.stage===2)flash=.14;
 if(e.type==='snack'){emit(180,348,'crumb',14);flash=.12;}
}
function setHidden(sel,v){$(sel).hidden=v;}
let swipeOrigin=null, lastContact=null, hideOrigin=null, hideVersion=-1;
let trails=[];
let firstTreatTime=0;
const originalLesson=$('#tutorial ol').innerHTML;
function syncUI(){
 if(game.state==='home')seenCoach.clear();
 coach.hidden=true;
 document.body.classList.remove('demo-fever');
 swipeOrigin=null;trails=[];
 const state=game.state;document.body.dataset.state=state;viewTime=0;noticeText='';
 for(const id of ['#title','#hud','#cat-tag','#notice','#picker','#tutorial','#result-card','#revive-countdown','#scene-caption','#action','#home','#demo'])setHidden(id,true);
 $('#game').classList.remove('urgent','critical');
 const action=$('#action'),home=$('#home');home.textContent='고양이 선택';
 const hints={home:'고양이가 잠들었다. 간식 작전, 개시!',select:'고양이의 성격이 오늘 밤의 난이도예요.',tutorial:'한 번에 다 뜯으려다간… 들킨다냥!',play:'잠들면 봉지를 꾹 · 눈을 뜨면 손 떼기',paused:'잠깐 쉬어 가도 간식은 도망가지 않는다냥.',ending:'',preview:'',result:'다음 간식 작전도 함께할 거냥?'};
 $('#hint').textContent=hints[state]||'';
 if(state==='home'){resetHomePackages();setHidden('#demo',false);setHidden('#title',false);setHidden('#action',false);action.textContent='▶ 간식 작전 시작';}
 if(state==='select'){setHidden('#picker',false);setHidden('#action',false);setHidden('#home',false);action.textContent=`▶ ${game.cat.name} 선택`;home.textContent='처음으로';refreshSelection();}
 if(state==='tutorial'){
  if(usesCuePatterns(game.cat)){
   $('#tutorial ol').innerHTML='<li><b>01</b><span>귀가 쫑긋하면 <em>톡톡</em><small>기지개엔 꾹. 고양이가 뒤척이거나 실눈을 뜨면 손을 떼요.</small></span></li><li><b>02</b><span>고개를 홱 돌리면?</span></li><li><b>↔</b><span>시선 반대쪽으로 봉지 숨기기<small>7봉지마다 피버! 날아오는 츄르를 잘라요.</small></span></li>';
   $('#hint').textContent=game.cat.name+'의 잠버릇을 보고 손을 바꿔요.';
  }else $('#tutorial ol').innerHTML=originalLesson;
  setHidden('#tutorial',false);setHidden('#cat-tag',false);setHidden('#action',false);setHidden('#home',false);action.textContent='▶ 작전 개시!';}
 if(state==='reviving'){setHidden('#hud',false);setHidden('#revive-countdown',false);$('#revive-number').textContent=String(Math.ceil(game.countdownLeft));updateHUD();}
 if(state==='ad'){setHidden('#notice',false);$('#notice').textContent='광고 시청 중…';}
 if(state==='play'){if(game.cues)$('#hint').textContent='';setHidden('#hud',false);setHidden('#cat-tag',false);}
 if(state==='fever'||state==='settling'){
  setHidden('#hud',false);setHidden('#notice',false);
  $('#hint').textContent=state==='fever'?'날아오는 츄르를 쓱! · 키보드는 SPACE':'다시 살금살금…';
  $('#notice').textContent=state==='fever'?'츄르다! 빠르게 쓱쓱!':game.combo?'맛있다냥… 이제 한숨 잘래.':'다시 스르르…';
  $('#notice').dataset.tone='success';
 }
 if(state==='demo'){setHidden('#home',false);home.textContent='처음으로';}
 if(state==='lessonPassed'){
  setHidden('#home',false);home.textContent='처음으로';
  $('#hint').textContent=['톡톡! 한 봉지를 다 뜯었어요.','꾹! 한 봉지를 다 뜯었어요.','제때 손을 떼서 봉지를 지켰어요.','봉지를 숨겼어요! 튜토리얼 완료!'][game.cues.step];
 }
 if(state==='paused'){setHidden('#title',false);$('#title .eyebrow').textContent='TAKE A BREAK';$('#title h1').innerHTML='잠깐, 멈춤!';$('#title .edition').textContent='봉지도 고양이도 잠시 쉬는 중';setHidden('#action',false);setHidden('#home',false);action.textContent='▶ 계속하기';}
 if(state==='preview'){
  setHidden('#scene-caption',false);setHidden('#action',false);
  action.textContent='■ 미리보기 닫기';
 }
 if(state==='result'){
  setHidden('#result-card',false);setHidden('#action',false);setHidden('#home',false);action.textContent=game.lastReason==='caught'?'↻ 바로 다시하기':'↻ 다시 도전';
  $('#result-kicker').textContent=game.lastReason==='caught'?'CAUGHT! · 간식 압수':'TIME UP · 작전 종료';$('#result-title').textContent=game.lastReason==='caught'?`${game.cat.name}에게 들켰다냥!`:'한밤의 간식 작전 완료!';$('#result-score').textContent=String(game.points).padStart(2,'0');$('#result-desc').textContent=game.points>=5?'바스락의 달인! 다음엔 더 조용히.':game.points?'잘 뜯었다냥! 잠깐씩 쉬는 게 비결.':'귀가 쫑긋하면 멈춰라냥. 다시 도전!';
 }
 if(state==='result'){
  if(game.cues?.mistake)$('#result-desc').textContent=game.cues.mistake;
  $('#result-desc').textContent+=' · 츄르 '+game.churu+'개'+(game.reviveUsed?' · 부활 사용':'');
  $('#result-level').textContent=game.cat.name+' · '+game.temperament.name+' · 내 최고 '+roundBest+'봉지';
  prepareRecord(game,feverCats,packageSprite(packageForStage(game.level+1)).img,$('#result-kicker').textContent,roundBest);
 }
 if(state==='home'){$('#title .eyebrow').textContent='MIDNIGHT SNACK CLUB';$('#title h1').innerHTML='한밤에<br><em>몰래 뜯냥</em>';$('#title .edition').textContent='잠든 고양이 몰래 과자 봉지 뜯기';}
 $('#cat-tag').textContent=`${game.cat.name} · ${game.temperament.name}`;$('#cat-label').textContent='';
 refreshRevive();
 canvas.setAttribute('aria-label',`${game.cat.name}, ${state==='fever'?'날아오는 츄르를 드래그로 자르기':state==='play'?(game.cues?'고양이의 동작에 맞춰 톡톡, 꾹, 멈추기 또는 옆으로 밀기':'봉지 어디든 길게 눌러 뜯기'):'고양이와 과자 봉지'}`);
}
$('#action').onclick=()=>{
 switch(game.state){case'home':game.change('select');break;case'select':game.change('tutorial');break;case'tutorial':case'result':game.start();break;case'paused':game.resume();break;case'preview':game.change(game.previewReturn);break;}
};
$('#home').onclick=()=>{game.release(false);game.change(['select','demo','lessonPassed'].includes(game.state)?'home':'select');};
$('#demo').onclick=()=>game.practice();
function refreshRevive(){
 const offer=$('#revive-offer'),button=$('#revive');
 const ads=reviveFlow?.ads;
 offer.hidden=!game.canRevive||!ads||ads.mode==='unavailable'||ads.available===false;
 button.disabled=offer.hidden||reviveFlow.busy||reviveFlow.isPreparing;
 button.textContent=reviveFlow&&!reviveFlow.ads.ready&&!reviveFlow.isPreparing?'광고 다시 준비':
  (reviveFlow?.ads.mode==='local-test'?'테스트 광고 보고 이어하기':'광고 보고 이어하기');
 $('#revive-terms').textContent='한 판에 1회 · 점수·단계 유지 · '+(game.lastReason==='timeout'?'20초 추가':'남은 시간 '+Math.ceil(game.left)+'초 유지');
 $('#revive-status').textContent=reviveFlow?.message||(!reviveFlow||reviveFlow.isPreparing?'광고 준비 중…':'');
}
$('#revive').onclick=()=>{if(!reviveFlow)return;if(!reviveFlow.ads.ready){reviveFlow.prepare();return;}reviveFlow.request();};
async function setupAds(){
 const ads=await createRewardedAds();reviveFlow=new ReviveFlow(game,ads,{onChange:refreshRevive});
 refreshRevive();await reviveFlow.prepare();
}
$('#share').onclick=shareRecord;
$('#pause').onclick=()=>game.pause();$('#preview').onclick=()=>game.preview();
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;b.classList.remove('boop');void b.offsetWidth;b.classList.add('boop');});
function refreshSelection(){
 document.querySelectorAll('.cat-card').forEach(button=>{
  button.setAttribute('aria-pressed',button.dataset.cat===game.cat.id);
 });
 $('#group-hint').textContent=game.temperament.hint;
 canvas.setAttribute('aria-label',`${game.cat.name}, 고양이와 과자 봉지`);
 $('#selected-number').textContent=String(game.selected+1).padStart(2,'0');$('#selected-name').textContent=game.cat.name;$('#selected-desc').textContent=game.cat.desc;
 if(game.state==='select')$('#action').textContent=`▶ ${game.cat.name} 선택`;
}
function buildPicker(){
 for(const [key,group] of Object.entries(TEMPERAMENTS)){
  const section=document.createElement('div');
  section.className='cat-group';
  section.setAttribute('role','group');
  section.setAttribute('aria-labelledby','group-'+key);
  const heading=document.createElement('h3');
  heading.id='group-'+key;heading.textContent=group.name;
  const cards=document.createElement('div');
  cards.className='group-cards';
  CATS.forEach((cat,index)=>{
   if(cat.temperament!==key)return;
   const button=document.createElement('button');
   button.className='cat-card';button.dataset.cat=cat.id;
   button.setAttribute('aria-label',cat.name+' 선택');
   button.innerHTML='<canvas width="128" height="128" aria-hidden="true"></canvas><span>'+cat.name+'</span>';
   button.onclick=()=>game.select(index);
   cards.append(button);
   thumbs[index]=button.querySelector('canvas');
  });
  section.append(heading,cards);$('#cat-grid').append(section);
 }
 refreshSelection();
}
// The hit region stays still while the material deforms. Pointer capture prevents a
// moving seam from cancelling a hold; leaving the entire bag still releases safely.
const playBag={x:180,y:489};
function inGripArea(p){
 // Envelope of all three bag sprites, including their bent seams and bottom corners.
 return Math.abs(p.x-playBag.x-(game.cues?.slide||0))<=90 && p.y>=playBag.y-178 && p.y<=playBag.y+5;
}
function pos(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.x)*360/r.width,y:(e.clientY-r.y)*640/r.height};}
const coach=$('#coach');
const seenCoach=new Set();
const coachLines={
 ear:'귀가 쫑긋하면 봉지를 연속으로 톡톡!',
 paw:'앞발을 쭉 뻗으면 봉지를 길게 꾹!',
 eye:'실눈을 뜨면 봉지에서 손을 떼요.',
 turn:'고개를 돌리면 시선 반대쪽으로 봉지를 밀어요.'
};
function showCoach(kind){
 seenCoach.add(kind);
 $('#coach-line').textContent=coachLines[kind];
 $('#coach-action').textContent=kind==='eye'?'지금 손을 떼세요':'아무 곳이나 터치';
 coach.hidden=false;
}
coach.onclick=()=>{
 if(game.cues?.kind!=='eye'||game.cues.eyeSettled)coach.hidden=true;
};
function startInput(){
 if(game.state==='demo'&&game.cues.guided&&!seenCoach.has(game.cues.kind)&&game.cues.kind!=='eye'){
  showCoach(game.cues.kind);
  return false;
 }
 if(game.state==='play'&&game.complete){
  nextBagHeld=true;
  return true;
 }
 return game.hold();
}
function pointerDown(e){
 if(e.button!==0||pointerId!==null||spaceHeld)return;
 const point=pos(e);
 if(game.state==='fever')swipeOrigin=point;
 else{
  if(!inGripArea(point))return;
  if(!startInput())return;
 }
 lastContact=point;hideOrigin=point;hideVersion=game.cues?.version;
 pointerId=e.pointerId;
 e.currentTarget.setPointerCapture(pointerId);
 e.preventDefault();
}
function releaseInput(deliberate){
 game.release(deliberate);
 if(coach.hidden||game.cues?.kind!=='eye')return;
 if(game.cues.eyeSettled){
  $('#coach-action').textContent='잘했어요! 아무 곳이나 터치해서 계속';
 }else if(!deliberate){
  coach.hidden=true;
  seenCoach.delete('eye');
 }
}
function releasePointer(e){
 if(pointerId!==e.pointerId)return;
 pointerId=null;swipeOrigin=null;nextBagHeld=false;
 releaseInput(e.type==='pointerup');
}
function pointerMove(e){
 if(pointerId!==e.pointerId)return;
 const p=pos(e);
 if(game.cues?.kind==='turn'&&['play','demo'].includes(game.state)){
  if(hideVersion!==game.cues.version){hideOrigin=lastContact;hideVersion=game.cues.version;}
  lastContact=p;
  game.cues.drag(game,p.x-hideOrigin.x,p.y-hideOrigin.y);return;
 }
 lastContact=p;
 if(game.state==='fever'){
  if(swipeOrigin){
   trails.push({a:swipeOrigin,b:p,time:game.clock});game.swipe(swipeOrigin,p);swipeOrigin=p;
  }
  return;
 }
 if(!inGripArea(p)&&(p.x<10||p.x>350||p.y<255||p.y>570))releasePointer(e);
}

// WebKit can start native long-press selection independently of pointerdown.
canvas.addEventListener('touchstart', event => {
 if (event.cancelable && (game.state === 'play' || game.state === 'fever' || game.state === 'demo')) event.preventDefault();
}, { passive: false });
 canvas.onpointerdown=pointerDown;
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=releasePointer;
 canvas.onpointermove=pointerMove;
 canvas.oncontextmenu=e=>e.preventDefault();
window.addEventListener('keydown',e=>{
 if(!coach.hidden){
  if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(!e.repeat)coach.click();}
  return;
 }
 if(spaceHeld&&game.cues?.kind==='turn'&&['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();game.cues.drag(game,e.code==='ArrowLeft'?-HIDE_DISTANCE:HIDE_DISTANCE,0);}
 if(e.code==='Space'&&(['play','demo','fever'].includes(game.state)||!e.target.closest('button'))){e.preventDefault();if(!e.repeat&&pointerId===null){if(game.state==='fever')game.keyboardSlice();else if(startInput())spaceHeld=true;}}if(e.code==='Escape'){if(game.state==='paused')game.resume();else game.pause();}});
window.addEventListener('keyup',e=>{if(e.code==='Space'&&spaceHeld){spaceHeld=false;nextBagHeld=false;releaseInput(true);}});
function suspend(){
 // The tutorial has no paused state, so cancel its physical input explicitly too.
 releaseInput(false);pointerId=null;spaceHeld=false;nextBagHeld=false;swipeOrigin=null;
 game.pause();
}document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});window.addEventListener('blur',suspend);window.addEventListener('pagehide',suspend);

const characterSheets = [];
const tileSize = 128;
function drawPose(brush, index, pose, x, floor, size) {
 const column = pose % 3;
 const row = Math.floor(pose / 3);
 brush.drawImage(characterSheets[index], column * tileSize, row * tileSize,
  tileSize, tileSize, x - size / 2, floor - size, size, size);
}
function clipFrame(name,t,loop=false){const times=clips[name].durationMs;const total=times.reduce((a,b)=>a+b,0)/1000;let ms=(loop?t%total:t)*1000;for(let i=0;i<times.length;i++){ms-=times[i];if(ms<0)return i;}return times.length-1;}
function catSprite(catIndex,name,i,x,y,s=.55,rotation=0,stretchX=1,stretchY=1,alpha=1){
 ctx.save();
 ctx.globalAlpha *= alpha;
 ctx.translate(x,y);
 ctx.rotate(rotation);
 ctx.scale(s*stretchX,s*stretchY);
 if(catIndex===0){
  const [px,py]=clips[name].pivotPx;
  ctx.drawImage(sprites[name],i%4*512,Math.floor(i/4)*512,512,512,-px,-py,512,512);
 }else{
  const pose = name === 'cat-sleep' ? 0 : name === 'cat-ear-warning' ? 1 : 2;
  const size=catIndex===8?255:316;
  if(pose&&game.state==='play'){
   // Shear around the paws in one draw, keeping the outline continuous under rotation.
   const t=game.warnTime;
   const sway=Math.sin(t*13)*Math.exp(-t*2.6)*(pose===1?.028:.016);
   ctx.transform(1,0,-sway,1,0,0);
  }
  drawPose(ctx,catIndex,pose,0,0,size);
 }
 ctx.restore();
}
function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),0,0,Math.PI*2);ctx.fill();}
function line(points,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();}
function poly(points,color,stroke){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}}
function chip(x,y,size=12,rotation=0){if(size<=1.5)return;ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ellipse(0,0,size,size*.68,'#a66a2d');ellipse(0,-1,size-1,size*.68-1,'#ffda78');for(let j=0;j<8;j++){const a=j*2.4;ctx.fillStyle='#dc9c41';ctx.fillRect(Math.cos(a)*size*.65,Math.sin(a)*size*.4-1,1.7,1.7);}ctx.restore();}
// Both poses use the same atlas coordinates for the back and front passes.
// The mask brings only the thumb across the wrapper, leaving the fingers behind it.
const gripAtlas = new Image();
const gripPoses = {
 brace: {left:0, pivot:[231,22], thumb:new Path2D('M96 135 Q136 96 149 64 Q159 46 195 36 L228 9 Q242 0 253 7 Q263 20 244 37 L213 62 Q194 87 185 111 L163 142 L130 157Z')},
 pinch: {left:325, pivot:[398,43], thumb:new Path2D('M389 45 Q394 39 402 42 Q414 49 423 62 L442 77 Q460 89 476 87 L497 116 L482 138 Q459 124 438 105 Q417 89 408 72 Q394 62 389 50Z')}
};
function drawGrip(x,y,brace,angle,pressure,front){
 const pose=brace?gripPoses.brace:gripPoses.pinch;
 ctx.save();
 ctx.globalAlpha*=clamp(pressure*1.8);
 ctx.translate(x,y);
 ctx.rotate(brace?angle+.18:angle+.12);
 ctx.scale(.54,.54);
 ctx.translate(-pose.pivot[0],-pose.pivot[1]);
 if(!front){
  // Continue the knit beyond the atlas crop until the forearm exits the viewport.
  ctx.save();
  ctx.translate(pose.left,216);
  ctx.transform(1,0,brace?-.92:.95,1,0,0);
  ctx.drawImage(gripAtlas,pose.left,213,325,3,0,0,325,235);
  ctx.restore();
 }
 if(front)ctx.clip(pose.thumb);
 ctx.drawImage(gripAtlas,pose.left,0,325,217,pose.left,0,325,217);
 ctx.restore();
}
function text(t,x,y,size=10,color='#ffe1a4',align='center'){ctx.font=`700 ${size}px 'Galmuri11',monospace`;ctx.textAlign=align;ctx.fillStyle='#0b1325';ctx.fillText(t,x+1,y+2);ctx.fillStyle=color;ctx.fillText(t,x,y);}
function emit(x,y,type,count){for(let i=0;i<count;i++)particles.push({x,y,vx:(Math.random()-.5)*90,vy:-25-Math.random()*60,life:0,max:.5+Math.random()*.5,type,rot:Math.random()*6});}
function renderParticles(dt){particles=particles.filter(p=>p.life<p.max);for(const p of particles){p.life+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=140*dt;ctx.globalAlpha=1-p.life/p.max;ctx.fillStyle=p.type==='crumb'?'#ffe29a':'#fff1c7';ctx.fillRect(p.x,p.y,2,2);}ctx.globalAlpha=1;}

// Composite the painted tear on its own layer so opening the foil reveals the room.
const bagLayer=document.createElement('canvas');
bagLayer.width=400;bagLayer.height=520;
function packageSprite([color,flavor]){
 const name=`bag-${color}-tear`;
 return {color,flavor,name,img:sprites[flavor??name]};
}
function bag(x,y,{scale=1,progress=0,tension=0,time=0,open=false,flat=false,rotation=0,alpha=1,hands=false,wrapper=packageForStage(game.level+1)}={}){
 const context=bagLayer.getContext("2d");context.setTransform(1,0,0,1,0,0);context.clearRect(0,0,400,520);context.setTransform(2,0,0,2,200,490);context.imageSmoothingEnabled=false;
 const {color,flavor,name,img}=packageSprite(wrapper);
 const p=clamp(progress),pull=clamp(tension,-.2,1.2);

 // Reveal the next painted tear along the seam, keeping the printed body planted.
 const [pivotX,pivotY]=clips[name].pivotPx;
 const unit=282/512, left=-pivotX*unit, top=-pivotY*unit;
 const bounds={yellow:[126,95,260],red:[138,112,265],purple:[115,110,281]}[color];
 const [sealX,sealY,sealWidth]=bounds;
 const edge=(sealX+sealWidth-pivotX)*unit;
 const lip=(sealY+43-pivotY)*unit;
 const span=sealWidth*unit;
 const motion=seamMotion(open?1:p);
 const split=edge-span*motion.position;
 const loose=edge-split;
 const load=clamp(pull)*(.62+.38*motion.strain);
 const elapsed=open && hands?1.05-game.complete:0;
 const flight=open && hands?clamp(elapsed/.5):0;
 function frame(index){
  const tile=flavor&&index===7?1:index;
  context.drawImage(img,tile%4*512,Math.floor(tile/4)*512,512,512,left,top,282,282);
 }
 frame(7);
 if(!open){
  // A ragged advancing front exposes the painted opening. Leave the lower print intact.
  context.save();
  context.beginPath();context.moveTo(-120,-245);context.lineTo(split,-245);
  context.lineTo(split,lip-3);context.lineTo(split+1,lip);context.lineTo(split-2,lip+3);
  context.lineTo(split,lip+7);context.lineTo(split,16);context.lineTo(-120,16);
  context.closePath();context.clip();context.clearRect(-120,-245,240,261);frame(0);context.restore();
 }
 ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.scale(scale,scale*(flat?.22:1));ctx.globalAlpha*=alpha;
 // Pull the upper wall toward the grip while the weighted base stays on the table.
 const shoulder=yLocal=>clamp(-yLocal/Math.abs(lip))**3;
 const bend=yLocal=>-3.8*load*shoulder(yLocal);
 const gripY=lip-11;
 // Integrate short lengths along a bending ribbon. Its arc length equals the torn seal.
 let tipX=split+bend(gripY)+flight*22;
 let tipY=gripY-42*Math.sin(flight*Math.PI)+12*flight;
 const count=open&&!hands?0:Math.ceil(loose/2.5);
 const stripLoad=open?1:clamp(pull);
 // Keep the cheese cue visible above the hands even at full seam length.
 const liftFactor=hands&&game.cues&&['play','demo'].includes(game.state)?.54:1;
 const segments=[];
 for(let k=0;k<count;k++){
  const u=(k+.5)/count;
  const angle=-stripLoad*liftFactor*(.28+.64*Math.sin(Math.PI*u)+.21*motion.position)
    +(1-stripLoad)*(.44*Math.sin(Math.PI*u)-.14)+flight*(u-.3)*1.4;
  const length=loose/count;
  segments.push({x:tipX,y:tipY,u,angle,length,k});
  tipX+=length*Math.cos(angle);tipY+=length*Math.sin(angle);
 }
 const retreat=(1-clamp(pull))*16;
 const visible=hands && pull>.01;
 const braceX=edge-span+bend(lip)-retreat;
 const braceY=lip+19+retreat;
 const pinchX=tipX+retreat, pinchY=tipY+retreat;
 const wristAngle=(segments.at(-1)?.angle??0)*.32+.08;
 if(visible){
  drawGrip(braceX,braceY,true,-.20,pull,false);
  drawGrip(pinchX,pinchY,false,wristAngle,pull,false);
 }
 if(load<.005){
  ctx.drawImage(bagLayer,-100,-245,200,260);
 }else for(let row=0;row<520;row+=4){
  const localY=row/2-245;
  ctx.drawImage(bagLayer,0,row,400,4,-100+bend(localY),localY,200,2);
 }
 ctx.save();ctx.globalAlpha*=1-flight;
 for(const {x,y,u,angle,length,k} of segments){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const depth=1-.43*Math.sin(Math.PI*u)*motion.position;
  ctx.scale(1,depth);
  ctx.drawImage(img,sealX+sealWidth*(1-motion.position+motion.position*k/count),sealY,
    sealWidth*motion.position/count,43,0,-11,length+.32,23);
  ctx.fillStyle='rgba(242,234,210,'+(.32*Math.sin(Math.PI*u)*stripLoad)+')';
  ctx.fillRect(0,8,length+.32,2.2);
  ctx.restore();
 }
 ctx.restore();
 // Creases converge on the notch, then soften as pressure leaves the film.
 if(load>.02&&!open){
  ctx.save();ctx.translate(split+bend(lip),lip+4);ctx.globalAlpha*=load;
  const inward=split>0?-1:1;
  for(const [width,height] of [[17,11],[10,22],[4,13]]){
   poly([[0,0],[inward*width,height],[inward*(width-2),height-4]],'rgba(91,46,28,.25)');
   line([[1,1],[inward*width,height]],'rgba(255,246,207,.49)',.8);
  }
  ctx.restore();
 }
 if(visible){
  drawGrip(braceX,braceY,true,-.20,pull,true);
  drawGrip(pinchX,pinchY,false,wristAngle,pull,true);
 }

 ctx.restore();
}
function idleCat(x=185,y=256,s=.51){
 const g=game,breath=Math.sin(g.clock*2.8)*.022;let name='cat-sleep',frame=clipFrame(name,g.clock,true),angle=0,dx=0,dy=0,sx=1,sy=1+breath;
 if(g.state==='play'&&g.warning){
  const w=g.warnTime;
  if(g.warning==='ear'){
   name='cat-ear-warning';frame=clipFrame(name,w);
   angle=.025*Math.sin(w*9);dy=-1;
  }else{
   name='cat-startled';frame=Math.min(2,clipFrame(name,w));
   sy+=.035;dy=-2;
  }
 }
 catSprite(g.selected,name,frame,x+dx,y+dy,s,angle,sx,sy);
 if(g.danger<.12&&g.state!=='paused'){const zt=g.clock%3;ctx.globalAlpha=Math.sin(zt/3*Math.PI)*.7;text('z',x+(g.state==='select'?34:69)+zt*3,y-63-zt*9,9+zt*2,'#becad3');ctx.globalAlpha=1;}
}
function sceneCaption(t){const i=t<3.4?0:1;$('#scene-counter').textContent=`CAT ${String(game.selected+1).padStart(2,'0')} / 10 · ${game.cat.name}의 간식 시간`;$('#scene-line').textContent=game.cat.ending[i];}
// Times in seconds for anticipation, contact and the character's payoff.
const endingBeats = {
 black: [[0,3],[1.8,4],[3.0,5]],
 tuxedo: [[0,3],[1.3,4],[2.1,5],[3.5,4],[4.4,5],[5.9,4],[6.8,5]],
 calico: [[0,3],[1.3,4],[3.4,5]],
 white: [[0,3],[1.6,4],[3.4,5]],
 boss: [[0,3],[1.9,4],[3.7,5]],
 siamese: [[0,3],[1.5,4],[2.1,5],[2.7,4],[3.3,5],[3.9,4],[4.5,5],[5.1,4],[5.7,5],[6.3,4],[6.9,5]],
 fluffy: [[0,3],[1.4,4],[2.5,3],[3.2,4],[4.1,5]],
 spots: [[0,3],[1.4,4],[2.2,3],[2.7,4],[3.4,5]],
 grandpa: [[0,3],[2.0,4],[4.3,5]]
};
// Ink and shade the small ending prop at the character's pixel density.
const endingPackets=new Map();
function endingPacket(wrapper){
 if(endingPackets.has(wrapper))return endingPackets.get(wrapper);
 const {img,flavor}=packageSprite(wrapper);
 const packet=document.createElement('canvas');
 packet.width=76;packet.height=80;
 const ink=packet.getContext('2d');
 ink.drawImage(img,(flavor?1:3)*512+96,(flavor?0:1)*512+84,320,336,1,1,74,78);
 const pixels=ink.getImageData(0,0,76,80);
 const source=pixels.data.slice();
 for(let y=1;y<79;y++)for(let x=1;x<75;x++){
  const k=(76*y+x)*4;
  const neighbors=[k-304,k+304,k-4,k+4];
  const edge=neighbors.some(n=>source[n+3]<128);
  if(source[k+3]<128){pixels.data[k+3]=0;continue;}
  pixels.data[k+3]=255;
  if(edge){pixels.data.set([59,29,27],k);continue;}
  // Broad color steps and cream highlights like those on Cheese's paws.
  const shade=.76+.13*(1-y/80);
  const luminance=.30*source[k]+.59*source[k+1]+.11*source[k+2];
  for(let ch=0;ch<3;ch++){
   const warm=[29,14,9][ch];
   pixels.data[k+ch]=Math.min(255,Math.round(((source[k+ch]*.84+luminance*.16)*shade+warm)/12)*12);
  }
 }
 ink.putImageData(pixels,0,0);
 endingPackets.set(wrapper,packet);
 return packet;
}
const foilMasks=new Image();
const maskRows=['black','tuxedo','calico','boss','siamese','fluffy','grandpa','white','spots'];
const foilPrints=new Map();
function endingFoil(cat,pose,wrapper){
 const row=maskRows.indexOf(cat);
 if(row<0)return null;
 const key=cat+'-'+pose+'-'+wrapper[1];
 if(foilPrints.has(key))return foilPrints.get(key);
 const foil=document.createElement('canvas');
 foil.width=foil.height=tileSize;
 const brush=foil.getContext('2d');
 brush.drawImage(foilMasks,(pose-3)*tileSize,row*tileSize,tileSize,tileSize,0,0,tileSize,tileSize);
 const mask=brush.getImageData(0,0,tileSize,tileSize);
 let left=tileSize,top=tileSize,right=-1,bottom=-1;
 for(let y=0;y<tileSize;y++)for(let x=0;x<tileSize;x++){
  if(!mask.data[(y*tileSize+x)*4+3])continue;
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 // An empty tile means the drawing has no packet in this pose.
 if(right<left){foilPrints.set(key,null);return null;}
 brush.clearRect(0,0,tileSize,tileSize);
 brush.save();brush.translate(left,top);
 const width=right-left+1,height=bottom-top+1;
 if(cat==='calico'&&pose===5){brush.translate(width,height);brush.rotate(Math.PI);}
 brush.drawImage(packageSprite(wrapper).img,157,172,195,178,0,0,width,height);
 brush.restore();
 const print=brush.getImageData(0,0,tileSize,tileSize);
 // Only foil pixels receive ink; paws, torn edges and the hollow mouth stay in front.
 for(let k=0;k<print.data.length;k+=4){
  print.data[k+3]=mask.data[k+3];
  if(!mask.data[k+3])continue;
  const shade=.62+.42*mask.data[k]/255;
  for(let ch=0;ch<3;ch++)print.data[k+ch]*=shade;
 }
 brush.putImageData(print,0,0);
 foilPrints.set(key,foil);
 return foil;
}
function ending(t,result=false){
 const i=game.selected,cat=game.cat;
 const audible=!result||game.stateTime<ENDING_DURATION;
 ctx.save();
 ctx.translate(180,result?299:480);
 const zoom=result?.74:1;
 ctx.scale(zoom,zoom);
 if (i === 0) {
  if(audible)endingSound('cheese',Math.floor(t/.85),3);
  const steal = ramp(t, .6, 2.7);
  const frame=clipFrame('cat-crunch',t,true);
  const bagX=mix(-91,-52,steal);
  // Keep the front label visible below the raised paw.
  ctx.fillStyle='rgba(53,28,26,.22)';
  ctx.beginPath();ctx.ellipse(bagX,10,36,4,0,0,Math.PI*2);ctx.fill();
  catSprite(0,'cat-crunch',frame,27,0,.58);
  ctx.save();ctx.translate(bagX,10);ctx.rotate(mix(-.10,.035,steal));
  ctx.drawImage(endingPacket(packageForStage(game.level+1)),-44,-86,88,92);
  ctx.restore();
 } else {
  const beats = endingBeats[cat.id];
  let beat = beats.findLast(entry => t >= entry[0]) || beats[0];
  if(result&&t>=ENDING_DURATION){
   // Keep the opening performance, then alternate the two snack poses in place.
   // Do not replay the approach/steal or reset the packet's settled position.
   const cycle=(t-ENDING_DURATION)%2.2;
   beat=[t-cycle%1.1,cycle<1.1?beats.at(-1)[1]:4];
  }
  // Ease into the newly drawn pose. Props and limbs share the same frame.
  if(audible)endingSound(cat.id,beat[0],beat[1]);
  const sinceBeat = t - beat[0];
  const landing = Math.sin(clamp(sinceBeat / .28) * Math.PI);
  const drift = Math.sin(t * 2.2);
  let x = 0, y = 0, tilt = 0;
  switch(cat.id){
   case 'black':
    x = -11 * ramp(t, 1.6, 2.1) + 17 * ramp(t, 2.7, 3.3);
    break;
   case 'calico':
    y = 7 * Math.sin(Math.PI * ramp(t, 1.2, 2.1)) - 12 * Math.sin(Math.PI * ramp(t, 3.15, 3.85));
    break;
   case 'spots':
    tilt = beat[1]===4 ? .07*Math.sin(sinceBeat*14) : 0;
    y = beat[1]===5 ? -5*landing : 0;
    break;
   case 'fluffy':
    tilt = beat[1]===4 ? -.04*Math.sin(sinceBeat*5) : 0;
    break;
   case 'siamese':
    x = beat[1]===3 ? 0 : (beat[1]===4?-1:1)*landing*2;
    break;
  }
  const size=i===8?190:220;
  const wrapper=packageForStage(game.level+1);
  const foil=endingFoil(cat.id,beat[1],wrapper);
  if(!foil&&cat.id==='grandpa'){
   // The sleeping pose leaves Grandpa's open packet on the floor.
   const propX=result&&t>=ENDING_DURATION?65:mix(4,65,ramp(sinceBeat,0,.45));
   ctx.drawImage(endingPacket(wrapper),propX,-68,70,70);
  }
  ctx.translate(x,y);
  ctx.rotate(tilt);
  ctx.scale(1 + landing * .012, 1 - landing * .025 + drift*.005);
  drawPose(ctx,i,beat[1],0,0,size);
  if(foil)ctx.drawImage(foil,-size/2,-size,size,size);
 }
 ctx.restore();
}
const sleepTalk = {
 cheese:'꿈에서도 오독오독…', black:'아무도 날 못 봤다냥…', tuxedo:'한 조각만 부탁하네…',
 calico:'내 봉지 모자… 어디 갔냥…', white:'부스러기? 내 거 아닌데…', boss:'간식은 이쪽에 두게…',
 siamese:'한 번만 더 바스락…', fluffy:'목털이 간질간질하다냥…', spots:'이따만한 과자… 내 거…', grandpa:'딱 한 조각만… 쿨쿨…'
};
function updateHUD(){
 const g=game;if(!['play','reviving'].includes(g.state))return;
 $('#timer').textContent=String(Math.ceil(g.left)).padStart(2,'0');$('#timer').style.color=g.left<=5?'#ff9f8b':'';$('#score').textContent=String(g.points).padStart(2,'0');$('#cat-label').textContent=`STAGE ${String(g.level+1).padStart(2,'0')}`;
 if(g.state==='reviving')return;
 $('#game').classList.toggle('urgent',g.left<=5);
 $('#game').classList.toggle('critical',g.left<=2);
 let message='',tone='';
 if(g.complete){message='간식 +1!';tone='success';}
 else if(g.clock<bonusUntil){message='아슬아슬! +1초';tone='success';}
 const tag=$('#cat-tag');
 tag.hidden=Boolean(message);
 if(!message){
  let line=sleepTalk[g.cat.id];
  if(g.warning==='ear')line=g.cat.warnings[0];
  if(g.warning==='peek')line=g.cat.warnings[1+g.level%2];
  if(tag.textContent!==line)tag.textContent=line;
 }
 const notice=$('#notice');notice.hidden=!message;notice.dataset.tone=tone;
 if(message!==noticeText){noticeText=message;notice.textContent=message;notice.classList.remove('pop');void notice.offsetWidth;notice.classList.add('pop');}
}
const feverCats=new Image();
const treat=new Image();
const reactionCats=new Image();
const cheers=['오독오독! 한 입 더!','슬쩍… 이건 내 거냥.','두 앞발 모아, 잘 먹겠습니다.','잡았다! 한 바퀴 더!','입가에 뭐가 묻었다냥?','이쪽으로 좀 더 당겨 보게.','톡톡! 한 번 더 바스락!','내 갈기에 츄르가 쏙!','잡았… 어어, 넘어간다냥!','딱 한 입만… 고맙구먼.'];
function drawPacket(p){
 ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);
 const split=p.split, half=treat.naturalHeight>>1;
 if(!p.cut)ctx.drawImage(treat,-14,-38,28,76);
 else{
  ctx.globalAlpha=clamp(1-split/.42);
  for(const sign of [-1,1]){
   ctx.save();ctx.translate(sign*split*83,sign*split*38+split*split*110);ctx.rotate(sign*split*2.8);
   ctx.drawImage(treat,0,sign<0?0:half,treat.width,half,-14,sign<0?-38:0,28,38);ctx.restore();
  }
  for(let j=0;j<5;j++)ellipse(Math.cos(j*2.4)*split*78,Math.sin(j*2.4)*split*62,2.6,1.8,'#ffc391');
 }
 ctx.restore();
}
// Compose the moving paws at native resolution before the sprite is tilted or scaled.
const happyFrame=document.createElement('canvas');
happyFrame.width=150;happyFrame.height=182;
const happyBrush=happyFrame.getContext('2d');
happyBrush.imageSmoothingEnabled=false;
// Deform the upper body, treat paw and waving paw around planted feet.
function happyCat(index,t){
 const beat=Math.sin(t*9), pulse=Math.sin(Math.PI*t/.94)*Math.exp(-t*1.7);
 let x=0,y=0,tilt=0,head=0,paw=0,squash=0;
 switch(index){
  case 0:head=4*Math.abs(Math.sin(t*15));paw=3*beat;break;
  case 1:x=-21*pulse;head=-5*pulse;paw=-11*pulse;break;
  case 2:head=10*pulse;tilt=.035*pulse;paw=-5*pulse;break;
  case 3:y=-20*Math.abs(beat)*Math.exp(-t*2);tilt=.20*beat;paw=6*beat;break;
  case 4:head=-5*pulse;tilt=-.10*pulse;paw=8*Math.sin(t*16);break;
  case 5:paw=-16*pulse;squash=.055*pulse;x=-6*pulse;break;
  case 6:paw=11*Math.sin(t*19);head=3*Math.cos(t*19);tilt=.045*beat;break;
  case 7:head=7*Math.sin(t*12);tilt=.09*beat;squash=.025*beat;break;
  case 8:tilt=-.48*pulse;y=-12*pulse;paw=9*beat;break;
  case 9:head=6*Math.sin(t*3);paw=-4*pulse;squash=.025*pulse;break;
 }
 const reacting=game.clock-firstTreatTime>.16;
 const atlas=reacting?reactionCats:feverCats;
 const sx=(index%5)*150,sy=Math.floor(index/5)*150;
 const easeOut=1-ramp(t,1.1,1.88);
 x*=easeOut;y*=easeOut;tilt*=easeOut;head*=easeOut;paw*=easeOut;squash*=easeOut;
 const breath=.008*Math.sin(game.clock*(2.6+index*.11));
 ctx.save();ctx.translate(180+x,260+y);ctx.rotate(tilt);ctx.scale(1+squash-breath,1-squash+breath);
 happyBrush.clearRect(0,0,150,182);
 for(let col=0;col<150;col++){
  const u=col/150;
  const lift=Math.round((head*Math.exp(-((u-.52)**2)/.04)+paw*Math.exp(-((u-.84)**2)/.012))/1.16);
  happyBrush.drawImage(atlas,sx+col,sy,1,150,col,16+lift,1,150-lift);
 }
 ctx.drawImage(happyFrame,-87,-166*1.16,174,182*1.16);
 ctx.restore();
}
function renderFever(){
 const settling=game.state==='settling';
 const sleep=settling?ramp(game.stateTime,.42,1.16):0;

 ctx.save();ctx.globalAlpha=1-sleep;
 if(!game.combo){
  const lift=2*Math.sin(game.clock*4);
  if(game.selected===0)catSprite(0,'cat-startled',2,180,254+lift,.54);
  else drawPose(ctx,game.selected,2,180,254+lift,174);
 }else{
  const age=game.clock-game.lastSwipe;
  happyCat(game.selected,Math.min(age,1.88));
 }
 if(!settling){
  for(const p of game.flight.packets)drawPacket(p);
  trails=trails.filter(s=>game.clock-s.time<.16);
  for(const s of trails){
   ctx.globalAlpha=1-(game.clock-s.time)/.16;
   line([[s.a.x,s.a.y],[s.b.x,s.b.y]],'#63ffdb',5);
   line([[s.a.x,s.a.y],[s.b.x,s.b.y]],'#ffffdf',2);
  }
  ctx.globalAlpha=1;
 }
 ctx.restore();
 if(sleep){ctx.save();ctx.globalAlpha=sleep;idleCat();ctx.restore();}
 const reward=settling?'획득 시간 +'+game.feverBonus+'초':'츄르 × '+game.combo+'   시간 +'+game.feverBonus+'초';
 ctx.save();ctx.font="700 13px 'Galmuri11',monospace";
 const width=Math.ceil(ctx.measureText(reward).width)+20;
 ctx.fillStyle='#102035';ctx.fillRect(Math.floor(180-width/2),526,width,25);
 text(reward,180,543,13,'#ffe4a3');ctx.restore();
 $('#timer').textContent=String(Math.ceil(game.left));
 $('#score').textContent=String(game.points).padStart(2,'0');
 $('#cat-label').textContent=settling?'쿨쿨…':'피버 '+game.feverLeft.toFixed(1)+'초';
 $('#risk-track').setAttribute('aria-valuenow',String(Math.round(game.feverLeft*20)));
 $('#risk').style.width=(game.feverLeft*20)+'%';$('#risk').style.background='#ff986a';
 if(!settling && game.combo)$('#notice').textContent=cheers[game.selected];
}
const cueSheets={};
// Assemble the deformed pose on a pixel-aligned surface before rotating it.
const cheeseFrame=document.createElement('canvas');
cheeseFrame.width=384;
cheeseFrame.height=288;
const cheeseBrush=cheeseFrame.getContext('2d');
cheeseBrush.imageSmoothingEnabled=false;
const cueNames={ear:'귀 쫑긋',paw:'앞발 기지개',eye:'실눈',turn:'고개 돌리기'};
function cueAction(c){
 return {ear:'귀가 쫑긋한 동안 계속 톡톡',paw:'길게 꾹 · 쉬었다 다시 꾹',eye:'손을 떼고 쉿',turn:c.direction<0?'봉지를 오른쪽으로 쓱 →':'← 봉지를 왼쪽으로 쓱'}[c.kind];
}
function drawCatCue(c){
 const pose=['ear','paw','eye','turn'].indexOf(c.kind);
 const t=ramp(c.age,0,c.readTime);
 const pulse=Math.sin(c.age*14)*Math.exp(-c.age*2.8);
 ctx.save();ctx.translate(185,256);
 if(game.cat.id==='spots')ctx.scale(.82,.82);
 if(c.kind==='turn')ctx.scale(c.direction,1);
 ctx.rotate(c.kind==='turn'?.045*t:c.kind==='ear'?.024*pulse:0);
 // Warp contiguous strips around the planted paws. The stretch is concentrated
 // on the extended foreleg; the ear flick lifts only the upper silhouette.
 const sourceX=pose%2*256,sourceY=Math.floor(pose/2)*192;
 const stretching=c.kind==='paw';
 const reach=stretching?ramp(c.age,c.readTime*.32,c.readTime):0;
 const shoulderRise=stretching?5*Math.sin(Math.PI*t):0;
 cheeseBrush.clearRect(0,0,cheeseFrame.width,cheeseFrame.height);
 const edge=x=>x-(stretching?14*(1-reach)*ramp(x,162,242):0);
 for(let x=0;x<256;x+=4){
  const earLift=c.kind==='ear'?6*Math.sin(c.age*16)*Math.exp(-c.age*1.8)*ramp(x,55,100)*(1-ramp(x,200,238)):0;
  const shoulder=ramp(x,90,142)*(1-ramp(x,175,220));
  const pawY=stretching?-7*(1-reach)*ramp(x,176,240):0;
  const height=126+earLift+shoulderRise*shoulder+1.1*Math.sin(c.age*4);
  const left=Math.round(192+(edge(x)-128)*1.44);
  const right=Math.round(192+(edge(x+4)-128)*1.44);
  const bottom=288+Math.round(pawY*2);
  const pixels=Math.round(height*2);
  cheeseBrush.drawImage(cueSheets[game.cat.id],sourceX+x,sourceY,4,192,left,bottom-pixels,right-left,pixels);
 }
 ctx.drawImage(cheeseFrame,-96,-144,192,144);
 ctx.restore();
}
function renderDemo(){
 const c=game.cues;
 const passed=game.state==='lessonPassed';
 if(c.eyeSettled&&coach.hidden)idleCat();else drawCatCue(c);
 const opened=passed&&game.tear>=1;
 bag(playBag.x+c.slide,playBag.y,{wrapper:c.guided?PACKAGES[c.step===2?1:c.step]:PACKAGES[0],progress:opened?1:game.visualTear,tension:game.tension,time:game.clock,hands:!passed,open:opened});
 ctx.fillStyle='#0a182ee8';ctx.fillRect(38,66,284,35);
 const title=c.guided?'따라하기 '+(c.step+1)+'/4':'뜯은 봉지 '+game.points+'개';
 text(title+'  '+cueNames[c.kind],180,89,13,'#ffde91');
 if(passed)return;
 if(c.guided){
  const phase=(game.clock%1.4)/1.4;
  const contact=c.kind==='ear'?Math.abs(Math.sin(phase*Math.PI*2)):c.kind==='eye'&&!c.eyeSettled?ramp(phase,.12,.7):1-ramp(phase,0,.3);
  const slide=c.kind==='turn'?-c.direction*62*ramp(phase,.22,.82):0;
  ctx.save();ctx.translate(180+slide,397-24*contact);
  if(contact<.25){ctx.strokeStyle='#ffdc78';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,9+phase*5,0,Math.PI*2);ctx.stroke();}
  // Fingertip at the origin, palm offset to leave the touch target visible.
  poly([[0,0],[4,0],[7,4],[7,15],[11,14],[15,16],[19,16],[23,19],[26,21],[25,33],[19,40],[8,38],[-5,23],[-4,19],[0,19],[4,23],[-2,5]],'#ffddb1','#553524');
  ctx.restore();
 }
 const hint=c.eyeSettled?'다시 잠들었어요 · 남은 봉지를 꾹 눌러 뜯어요':c.kind==='eye'&&c.guided?'실눈이 열렸어요 · 봉지에서 손을 떼세요':cueAction(c);
 $('#hint').textContent=c.mistake?c.mistake+'  '+hint:hint;
}
const homeCycle=4.5, homeTransition=.72;
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let homeCurrent,homeNext,homeElapsed;
function pickHomePackage(exclude){
 const choices=PACKAGES.filter(wrapper=>wrapper!==exclude);
 return choices[Math.floor(Math.random()*choices.length)];
}
function resetHomePackages(){
 homeCurrent=pickHomePackage();
 homeNext=pickHomePackage(homeCurrent);
 homeElapsed=0;
}
function drawHomePackage(dt){
 homeElapsed+=dt;
 if(homeElapsed>=homeCycle){
  homeElapsed-=homeCycle;
  homeCurrent=homeNext;
  homeNext=pickHomePackage(homeCurrent);
 }
 const t=ramp(homeElapsed,homeCycle-homeTransition,homeCycle);
 const shift=reducedMotion.matches?0:1;
 const {x,y}=playBag;
 bag(x-25*t*shift,y+5*t*shift,{wrapper:homeCurrent,rotation:-.07*t*shift,alpha:1-t});
 if(t>0){
  const arrival=(1-t)*shift;
  bag(x+26*arrival,y-7*arrival,{wrapper:homeNext,rotation:.075*arrival,alpha:t});
 }
}
function render(dt){
 const g=game;
 if(g.state==='paused')return; // Keep the exact last frame, including warning and fever poses.
 ctx.setTransform(2,0,0,2,0,0);ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,360,640);ctx.drawImage(sprites.room,0,0,360,640);
 // Slow window motes give the room life without moving the play target.
 for(let j=0;j<7;j++){ctx.globalAlpha=.22+.12*Math.sin(g.clock+j);ctx.fillStyle='#f9d797';ctx.fillRect(85+(j*37)%190+Math.sin(g.clock*.3+j)*2,40+(j*53+g.clock*3)%190,1,1);}ctx.globalAlpha=1;
 if(g.state==='home'){idleCat();drawHomePackage(dt);}
 else if(g.state==='demo'||g.state==='lessonPassed')renderDemo();
 else if(g.state==='fever'||g.state==='settling'){renderFever();}
 else if(g.state==='preview'){
  sceneCaption(g.stateTime);ending(g.stateTime);
 }
 else if(g.state==='result'){ending(g.stateTime,true);}
 else if(g.state==='select'){
  idleCat(180,497,.40);
  text(g.cat.tag,180,525,10,'#ffe1a3');
 }else{
  if(g.state==='play'&&g.cues&&!g.complete&&!g.warning&&!g.cues.sleepLeft)drawCatCue(g.cues);else idleCat();
  const isPlay=g.state==='play'||g.state==='reviving';const p=isPlay?g.visualTear:0;
  let bagY=playBag.y,alpha=1,scale=1;
  if(g.complete){const done=1.05-g.complete,exit=ramp(done,.48,.96);bagY-=exit*32;alpha=1-exit;scale=1+Math.sin(ramp(done,0,.3)*Math.PI)*.035;}
  bag(playBag.x+(g.cues?.slide||0),bagY,{progress:p,tension:isPlay?g.tension:0,time:g.clock,open:g.complete>0,alpha,scale,hands:isPlay&&g.state==='play'});
  if(g.state==='play'&&!g.holding&&g.complete===0&&!g.warning){const pulse=(Math.sin(g.clock*3)+1)/2;ctx.globalAlpha=.4+pulse*.4;ctx.setLineDash([3,3]);line([[108,347],[252,347]],'#fff0b9',1);ctx.setLineDash([]);ctx.globalAlpha=1;}
 }
 renderParticles(dt);if(flash>0){ctx.fillStyle=`rgba(255,219,155,${flash*.3})`;ctx.fillRect(0,0,360,640);flash=Math.max(0,flash-dt);}
 if(g.state==='reviving')$('#revive-number').textContent=String(Math.max(1,Math.ceil(g.countdownLeft)));
 updateHUD();
}
function drawThumbs(){
 thumbs.forEach((canvas,index)=>{
  const brush=canvas.getContext('2d');
  if(!index){brush.drawImage(sprites['cat-sleep'],103,176,308,202,4,29,120,79);return;}
  drawPose(brush,index,2,64,119,121);
 });
}
function tick(now){const raw=last?(now-last)/1000:0;last=now;const dt=Math.min(raw,.1);let remaining=dt;while(remaining>0&&coach.hidden){const slice=Math.min(remaining,1/120);game.update(slice);
 if(game.state==='demo'&&game.cues.guided&&game.cues.kind==='eye'&&game.holding&&!seenCoach.has('eye'))showCoach('eye');
 if(nextBagHeld&&!game.complete&&game.state==='play'){nextBagHeld=false;game.hold();}
 remaining-=slice;}if(coach.hidden)viewTime+=dt;soundFrame(game,!coach.hidden);render(coach.hidden?dt:0);requestAnimationFrame(tick);}
async function boot(){
 try{
  async function load(img,url){
   img.src=url;
   await img.decode();
   return img;
  }
  await Promise.all([
   ...CATS.filter(usesCuePatterns).map(async cat=>{
    const path=cat.id==='cheese'?'sprites/cheese-cues.webp?v=paw2':'cats/'+cat.id+'-cues.webp';
    cueSheets[cat.id]=await load(new Image(),path);
   }),
   ...spriteNames.map(async name=>{sprites[name]=await load(new Image(),'sprites/'+name+'.webp');}),
   ...CATS.slice(1).map(async(cat,index)=>{characterSheets[index+1]=await load(new Image(),'cats/'+cat.id+'-poses.webp?v=pawfit1');}),
   ...PACKAGES.filter(([,flavor])=>flavor).map(async([,flavor])=>{
    sprites[flavor]=await load(new Image(),'bags/'+flavor+'.webp?v=krsnack1');
   }),
   load(foilMasks,'cats/ending-foil-masks.webp?v=pawfit1'),load(gripAtlas,'hands/teal-grips.webp'),load(treat,'churu.webp'),
   load(reactionCats,'cats/churu-reactions.webp'),load(feverCats,'cats/fever.webp')
  ]);
  buildPicker();drawThumbs();$('#loading').hidden=true;game.change('home');requestAnimationFrame(tick);
 }catch(error){$('#loading').textContent='간식 준비 실패… 새로고침해 주세요.';console.error(error);}
}
boot();
setupAds().catch(()=>{refreshRevive();});
