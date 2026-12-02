import {seamMotion} from './foil.js';
// Original PCM samples. The music and foil loops share the game's pause and mute controls.
const names = 'midnight-caper click select start warning success fail timeout tick pause resume boing grip foil release rip crunch step slide meow chirp purr launch slice cascade fever-in'.split(' ');
const samples = new Map();
const active = new Set();
const levels = new WeakMap();
let context, music, wrapper, state = 'loading', enabled = true, ready = false;
let nextBreath = 0, lastSecond = 30, lastBeat = '';
const soundButton = document.querySelector('#sound');

function stop(node) {
 if (node) node.stop();
}
function play(name, level = .55, rate = 1, loop = false) {
 if (!enabled || document.hidden || !ready || context.state !== 'running') return;
 const node = context.createBufferSource();
 node.buffer = samples.get(name);
 node.playbackRate.value = rate;
 node.loop = loop;
 const gain = context.createGain();
 gain.gain.value = level;
 levels.set(node,gain.gain);
 node.connect(gain).connect(context.destination);
 active.add(node);
 node.onended = () => {active.delete(node);node.disconnect();gain.disconnect();};
 node.start();
 return node;
}
function silence() {
 for (const node of active) stop(node);
 music = wrapper = undefined;
}
function syncMusic() {
 if (state === 'paused' || document.hidden || !enabled) {stop(music);music=undefined;return;}
 if (!music) music = play('midnight-caper', .23, 1, true);
}
function unlock() {
 if (!enabled) return;
 if (!context) {
  context = new AudioContext();
  Promise.all(names.map(async name => {
   const response = await fetch('audio/' + name + '.wav');
   if (!response.ok) throw Error(name);
   samples.set(name, await context.decodeAudioData(await response.arrayBuffer()));
  })).then(() => {ready=true;syncMusic();}).catch(error=>console.error('Audio asset',error));
 }
 if(context.state !== 'running') context.resume().then(syncMusic);
}
document.addEventListener('pointerdown',unlock,true);
document.addEventListener('keydown',unlock,true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();else syncMusic();});
function label(){
 soundButton.textContent=enabled?'♪ ON':'♪ OFF';
 soundButton.setAttribute('aria-pressed',String(enabled));
 soundButton.setAttribute('aria-label',enabled?'게임 소리 끄기':'게임 소리 켜기');
}
soundButton.onclick=()=>{
 enabled=!enabled;label();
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
  stop(wrapper);wrapper=undefined;lastBeat='';nextBreath=game.clock+2;
  if(state==='paused'){silence();play('pause');}
  if(state==='play'){play(previous==='paused'?'resume':'start');lastSecond=Math.ceil(game.left);}
  if(state==='fever')play(previous==='paused'?'resume':'fever-in',.75,1);
  if(state==='settling')play('purr',.5);
  if(state==='result')play(game.lastReason==='caught'?'fail':game.points?'success':'timeout');
  syncMusic();
 }else if(event.type==='churu'){play('slice',.63,1+Math.min(12,game.combo)*.025);if(event.hits.length>1)play('cascade',.55);}
 else if(event.type==='launch')play('launch',.34,1+game.flight.wave%3*.12);
 else if(event.type==='select') play('select',.45,1+game.selected*.035);
 else if(event.type==='grip'){play('grip');wrapper=play('foil',.36,1+game.difficulty.tier*.07,true);}
 else if(event.type==='release'){stop(wrapper);wrapper=undefined;if(!game.complete)play('release',.35);}
 else if(event.type==='snack'){play('rip');play('success',.52);}
 else if(event.type==='newbag')play('slide',.4);
 else if(event.type==='warning')play(event.stage===1?'chirp':'warning',.55);
 else if(event.type==='caught')play('meow',.78,1+(game.selected-4)*.035);
 else if(event.type==='timeout')play('timeout');
}
export function soundFrame(game){
 if(state==='play'){
  const second=Math.ceil(game.left);
  if(second!==lastSecond && second<=5 && second>0)play('tick',.36);
  lastSecond=second;
  if(!game.warning && !game.holding && game.clock>=nextBreath){play('purr',.19);nextBreath=game.clock+5;}
  if(game.holding && !wrapper)wrapper=play('foil',.12,1,true);
  if(wrapper){
   const motion=seamMotion(game.visualTear);
   const load=Math.min(1,Math.max(0,game.tension));
   levels.get(wrapper).setTargetAtTime(.06+load*motion.speed*.23,context.currentTime,.025);
   wrapper.playbackRate.setTargetAtTime(.72+motion.speed*.32+game.difficulty.tier*.06,context.currentTime,.03);
  }
 }
}
const actions={
 black:['chirp','step','slide'],tuxedo:['grip','foil','crunch'],calico:['chirp','foil','boing'],
 white:['crunch','crunch','step'],boss:['purr','step','slide'],siamese:['grip','foil','step'],
 fluffy:['step','foil','chirp'],spots:['grip','slide','boing'],grandpa:['chirp','crunch','purr']
};
export function endingSound(id,beat,pose){
 if(state!=='ending' && state!=='preview')return;
 const key=id+'-'+beat;
 if(key===lastBeat)return;
 lastBeat=key;play(id==='cheese'?'crunch':actions[id][pose-3],.47);
}
