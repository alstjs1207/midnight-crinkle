import {seamMotion} from './foil.js';
// Original PCM samples. The music and foil loops share the game's pause and mute controls.
const names = 'midnight-caper click select start warning success fail timeout tick pause resume boing grip foil release rip crunch step slide meow chirp purr launch slice cascade fever-in'.split(' ');
const samples = new Map();
const active = new Set();
const levels = new WeakMap();
let context, music, wrapper, state = 'loading', enabled = true, ready = false;
let focused = true, resuming;
const soundPreference='midnight-snack:sound';
try{enabled=localStorage.getItem(soundPreference)!=='off';}catch{/* Session controls remain available without storage. */}
let nextBreath = 0, lastSecond = 30, lastBeat = '';
const soundButton = document.querySelector('#sound');

function stop(node) {
 if (node && active.delete(node)) node.stop();
}
function stopWrapper(){
 stop(wrapper);wrapper=undefined;
}
function play(name, level = .55, rate = 1, loop = false) {
 if (state==='ad' || !enabled || !focused || document.hidden || !ready || context.state !== 'running' || !samples.has(name)) return;
 const node = context.createBufferSource();
 node.buffer = samples.get(name);
 node.playbackRate.value = rate;
 node.loop = loop;
 const gain = context.createGain();
 gain.gain.value = level;
 levels.set(node,gain.gain);
 node.connect(gain).connect(context.destination);
 active.add(node);
 node.onended = () => {
  active.delete(node);node.disconnect();gain.disconnect();
  if(wrapper===node)wrapper=undefined;
  if(music===node)music=undefined;
 };
 node.start();
 return node;
}
function silence() {
 for (const node of active) stop(node);
 music = wrapper = undefined;
}
function syncMusic() {
 if (state === 'paused' || state === 'ad' || document.hidden || !focused || !enabled) {stop(music);music=undefined;return;}
 if (!music) music = play('midnight-caper', .23, 1, true);
}
function resumeAudio(){
 if(!context||!enabled||!focused||document.hidden||context.state==='closed')return;
 if(context.state==='running'){syncMusic();return;}
 if(!resuming){
  let pending;try{pending=context.resume();}catch{return;}
  resuming=Promise.resolve(pending).then(syncMusic)
   .catch(()=>{/* Autoplay or an OS interruption may require the next tap. */})
   .finally(()=>{resuming=undefined;});
 }
}
function unlock() {
 if (!enabled) return;
 if (!context || context.state==='closed') {
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!Audio){
   enabled=false;soundButton.textContent='♪ 사용 불가';soundButton.disabled=true;
   soundButton.setAttribute('aria-pressed','false');
   soundButton.setAttribute('aria-label','이 브라우저에서는 소리를 사용할 수 없어요');
   return;
  }
  try{context=new Audio();}catch{return;}
  context.onstatechange=()=>{
   if(context.state==='running')syncMusic();else silence();
  };
  Promise.allSettled(names.map(async name => {
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),15000);
   try{
    const response = await fetch('audio/' + name + '.wav',{signal:controller.signal});
    if (!response.ok) throw Error(name);
    samples.set(name, await context.decodeAudioData(await response.arrayBuffer()));
    // Play decoded samples immediately; one slow request must not gate all audio.
    ready=true;syncMusic();
   }finally{clearTimeout(timeout);}
  })).then(results => {
   for(const result of results)if(result.status==='rejected')console.error('Audio asset',result.reason);
  });
 }
 resumeAudio();
}
document.addEventListener('pointerdown',unlock,true);
document.addEventListener('keydown',unlock,true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();else resumeAudio();});
window.addEventListener('blur',()=>{focused=false;silence();});
window.addEventListener('focus',()=>{focused=true;resumeAudio();});
window.addEventListener('pagehide',silence);
window.addEventListener('pageshow',()=>{focused=document.hasFocus?.()??true;resumeAudio();});
function label(){
 soundButton.textContent=enabled?'♪ ON':'♪ OFF';
 soundButton.setAttribute('aria-pressed',String(enabled));
 soundButton.setAttribute('aria-label',enabled?'게임 소리 끄기':'게임 소리 켜기');
}
soundButton.onclick=()=>{
 enabled=!enabled;label();
 try{localStorage.setItem(soundPreference,enabled?'on':'off');}catch{/* Private browsing may deny writes. */}
 if(enabled){unlock();syncMusic();play('click');}else silence();
};
label();
document.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(button && button!==soundButton && !button.matches('.cat-card'))play('click',.28);
});
export function soundEvent(event,game){
 if(event.type==='state'){
  const previous=state;
  state=event.state;
  // Immediate result actions can interrupt a bite or rustle already playing.
  if(previous==='result'||previous==='preview'){
   for(const node of active)if(node!==music)stop(node);
  }
  stopWrapper();lastBeat='';nextBreath=game.clock+2;
  if(state==='ad')silence();
  if(state==='paused'){silence();play('pause');}
  if(state==='play'){
   if(previous!=='settling')play(previous==='paused'||previous==='reviving'?'resume':'start');
   lastSecond=Math.ceil(game.left);
  }
  if(state==='fever')play(previous==='paused'?'resume':'fever-in',.75,1);
  if(state==='settling')play('purr',.5);
  if(state==='result'&&previous!=='ad')play(game.lastReason==='caught'?'fail':game.points?'success':'timeout');
  syncMusic();
 }else if(event.type==='churu'){play('slice',.63,1+Math.min(12,game.combo)*.025);if(event.hits.length>1)play('cascade',.55);}
 else if(event.type==='launch')play('launch',.34,1+game.flight.wave%3*.12);
 else if(event.type==='select') play('select',.45,1+game.selected*.035);
 else if(event.type==='grip'){
  stopWrapper();play('grip');wrapper=play('foil',.36,1+game.difficulty.tier*.07,true);
 }
 else if(event.type==='release'){stopWrapper();if(!game.complete)play('release',.35);}
 else if(event.type==='combo')play('success',.67,1.14);
 else if(event.type==='hide')play('slide',.44);
 else if(event.type==='snack'){play('rip');play('success',.52);}
 else if(event.type==='newbag')play('slide',.4);
 else if(event.type==='warning')play(event.stage===1?'chirp':'warning',.55);
 else if(event.type==='caught'||event.type==='miss')play('meow',.78,1+(game.selected-4)*.035);
 else if(event.type==='timeout')play('timeout');
}
export function soundFrame(game,suspended=false){
 // Cues may release the grip without emitting a release event (mistake/glide).
 // Reconcile both game modes every frame, including frozen tutorial overlays.
 const working=!suspended&&focused&&!document.hidden&&enabled&&
  (state==='play'||state==='demo')&&game.holding&&!game.complete;
 if(!working)stopWrapper();
 else{
  if(!wrapper)wrapper=play('foil',.12,1,true);
  if(wrapper){
   const motion=seamMotion(game.visualTear);
   const load=Math.min(1,Math.max(0,game.tension));
   levels.get(wrapper).setTargetAtTime(.06+load*motion.speed*.23,context.currentTime,.025);
   wrapper.playbackRate.setTargetAtTime(.72+motion.speed*.32+game.difficulty.tier*.06,context.currentTime,.03);
  }
 }
 if(suspended||!focused||document.hidden)return;
 if(state==='play'){
  const second=Math.ceil(game.left);
  if(second!==lastSecond && second<=5 && second>0)play('tick',.36);
  lastSecond=second;
  if(!game.warning && !game.holding && game.clock>=nextBreath){play('purr',.19);nextBreath=game.clock+5;}
 }
}
const actions={
 black:['chirp','step','slide'],tuxedo:['grip','foil','crunch'],calico:['chirp','foil','boing'],
 white:['crunch','crunch','step'],boss:['purr','step','slide'],siamese:['grip','foil','step'],
 fluffy:['step','foil','chirp'],spots:['grip','slide','boing'],grandpa:['chirp','crunch','purr']
};
export function endingSound(id,beat,pose){
 if(state!=='result' && state!=='preview')return;
 const key=id+'-'+beat;
 if(key===lastBeat)return;
 lastBeat=key;play(id==='cheese'?'crunch':actions[id][pose-3],.47);
}
