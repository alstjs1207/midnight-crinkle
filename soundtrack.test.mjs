import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from './game-core.mjs';
import {HIDE_DISTANCE} from './cheese-cues.mjs';

let sequence=0;
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function advance(game,seconds){for(let t=0;t<seconds;t+=1/120)game.update(1/120);}

// Observe actual buffer-source lifetimes without depending on speakers or browser autoplay.
async function audioHarness(t,{missing,resumeFails=false,storedSound=null,noAudio=false,delayedSample=null}={}){
 const originals=new Map(['document','window','AudioContext','webkitAudioContext','fetch','localStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 const document=new EventTarget(),window=new EventTarget();
 const button={textContent:'',setAttribute(){}};
 document.hidden=false;document.querySelector=()=>button;
 const nodes=[],contexts=[],preferences=new Map(storedSound===null?[]:[['midnight-snack:sound',storedSound]]);
 let resolveSample;
 class AudioContext {
  constructor(){this.state='suspended';this.destination={};this.currentTime=0;contexts.push(this);}
  async resume(){this.resumeCalls=(this.resumeCalls||0)+1;if(resumeFails)throw new Error('Autoplay blocked');this.state='running';}
  async decodeAudioData(name){return {name};}
  createGain(){return {gain:{value:0,setTargetAtTime(){}},connect(){return this;},disconnect(){}};}
  createBufferSource(){
   const node={playbackRate:{value:1,setTargetAtTime(){}},loop:false,stopped:false,
    connect(){return this;},disconnect(){},start(){nodes.push(this);},
    stop(){this.stopped=true;setImmediate(()=>this.onended?.());}};
   return node;
  }
 }
 Object.assign(globalThis,{document,window,AudioContext:noAudio?undefined:AudioContext,webkitAudioContext:undefined,fetch:async url=>{
  const name=url.split('/').at(-1).replace('.wav','');
  if(name===delayedSample)await new Promise(resolve=>{resolveSample=resolve;});
  return {ok:name!==missing,arrayBuffer:async()=>name};
 }});
 Object.defineProperty(globalThis,'localStorage',{value:{getItem:key=>preferences.get(key)??null,setItem:(key,value)=>preferences.set(key,value)},configurable:true,writable:true});
 t.after(()=>{
  resolveSample?.();
  window.dispatchEvent(new Event('blur'));
  for(const [key,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
 });
 const audio=await import('./soundtrack.js?test='+sequence++);
 document.dispatchEvent(new Event('pointerdown'));await flush();await flush();
 const game=new Game({random:()=>.5,onEvent:event=>audio.soundEvent(event,game)});
 return {audio,game,document,window,button,nodes,contexts,preferences,resolveSample:()=>resolveSample?.(),
  loops:name=>nodes.filter(node=>node.loop&&!node.stopped&&node.buffer.name===name),
  plays:name=>nodes.filter(node=>node.buffer.name===name).length};
}

test('tutorial wrong-way slide stops the foil loop when a cue silently drops the grip',async t=>{
 const h=await audioHarness(t);h.game.practice();
 h.game.cues.step=3;h.game.cues.begin('turn',1);
 h.game.hold();advance(h.game,.6);assert.equal(h.loops('foil').length,1);
 h.game.cues.drag(h.game,h.game.cues.direction*HIDE_DISTANCE,0);
 assert.equal(h.game.holding,false);assert.equal(h.game.state,'demo');
 h.audio.soundFrame(h.game);assert.equal(h.loops('foil').length,0);
});

test('tutorial ear mistake also stops its loop without a state change',async t=>{
 const h=await audioHarness(t);h.game.practice();h.game.hold();
 advance(h.game,.7);assert.equal(h.game.holding,false);
 h.audio.soundFrame(h.game);assert.equal(h.loops('foil').length,0);
});

test('sliding, releasing, completing the lesson and returning home leave no foil loop',async t=>{
 const h=await audioHarness(t);h.game.practice();
 h.game.cues.step=3;h.game.cues.begin('turn',1);h.game.hold();advance(h.game,.6);
 h.game.cues.drag(h.game,-h.game.cues.direction*HIDE_DISTANCE,0);h.game.release();
 assert.equal(h.loops('foil').length,0);advance(h.game,.5);
 assert.equal(h.game.state,'lessonPassed');h.audio.soundFrame(h.game);
 assert.equal(h.loops('foil').length,0);advance(h.game,.5);
 assert.equal(h.game.state,'home');assert.equal(h.loops('foil').length,0);
});

test('coach overlay stops foil while frozen and resumes a single loop only if still held',async t=>{
 const h=await audioHarness(t);h.game.practice();h.game.hold();
 assert.equal(h.loops('foil').length,1);h.audio.soundFrame(h.game,true);
 assert.equal(h.loops('foil').length,0);h.audio.soundFrame(h.game,true);
 assert.equal(h.loops('foil').length,0);h.audio.soundFrame(h.game);
 assert.equal(h.loops('foil').length,1);h.game.release();
 h.audio.soundFrame(h.game);assert.equal(h.loops('foil').length,0);
});

test('repeated grip events never stack foil loops; play also reconciles a silent release',async t=>{
 const h=await audioHarness(t);h.game.start();h.game.hold();
 h.audio.soundEvent({type:'grip'},h.game);assert.equal(h.loops('foil').length,1);
 h.game.holding=false;h.audio.soundFrame(h.game);assert.equal(h.loops('foil').length,0);
});

test('mute, pause, visibility loss and blur stop loops and never resurrect an old grip',async t=>{
 const h=await audioHarness(t);h.game.practice();h.game.hold();
 h.button.onclick();h.audio.soundFrame(h.game);assert.equal(h.loops('foil').length,0);
 h.game.release();h.button.onclick();h.audio.soundFrame(h.game);assert.equal(h.loops('foil').length,0);
 h.game.hold();h.document.hidden=true;h.document.dispatchEvent(new Event('visibilitychange'));
 h.audio.soundFrame(h.game);assert.equal(h.loops('foil').length,0);
 h.game.release();h.document.hidden=false;h.document.dispatchEvent(new Event('visibilitychange'));
 h.game.hold();h.window.dispatchEvent(new Event('blur'));h.audio.soundFrame(h.game);
 assert.equal(h.loops('foil').length,0);assert.equal(h.loops('midnight-caper').length,0);
 h.game.release();h.window.dispatchEvent(new Event('focus'));h.audio.soundFrame(h.game);
 assert.equal(h.loops('foil').length,0);assert.equal(h.loops('midnight-caper').length,1);
 h.game.start();h.game.hold();h.game.pause();h.audio.soundFrame(h.game);
 assert.equal(h.loops('foil').length,0);assert.equal(h.loops('midnight-caper').length,0);
 h.game.resume();h.audio.soundFrame(h.game);assert.equal(h.loops('foil').length,0);
 assert.equal(h.loops('midnight-caper').length,1);
});

test('fever return does not replay the new-game start sound, but pause resumes do',async t=>{
 const h=await audioHarness(t);h.game.start();assert.equal(h.plays('start'),1);
 h.game.change('settling');h.game.change('play');assert.equal(h.plays('start'),1);
 h.game.pause();h.game.resume();assert.equal(h.plays('resume'),1);
});

test('a failed effect download leaves the other effects and music available',async t=>{
 const previous=console.error,errors=[];console.error=(...args)=>errors.push(args);
 t.after(()=>{console.error=previous;});
 const h=await audioHarness(t,{missing:'slide'});
 assert.equal(errors.length,1);assert.equal(h.loops('midnight-caper').length,1);
 h.game.start();h.game.hold();assert.equal(h.loops('foil').length,1);
 assert.doesNotThrow(()=>h.audio.soundEvent({type:'newbag'},h.game));
 h.game.release();assert.equal(h.loops('foil').length,0);
});

test('blocked audio resume is handled and does not start sounds',async t=>{
 const h=await audioHarness(t,{resumeFails:true});
 assert.equal(h.contexts[0].state,'suspended');assert.equal(h.nodes.length,0);
});

test('returning to a visible focused page resumes a browser-suspended context once',async t=>{
 const h=await audioHarness(t);const context=h.contexts[0];
 const before=context.resumeCalls;
 h.window.dispatchEvent(new Event('blur'));context.state='suspended';
 h.window.dispatchEvent(new Event('focus'));await flush();await flush();
 assert.equal(context.resumeCalls,before+1);
 assert.equal(h.loops('midnight-caper').length,1);
 assert.equal(h.loops('foil').length,0);
});

test('result animation plays its beats once and stops producing them after restart',async t=>{
 const h=await audioHarness(t);h.game.start();h.game.hold();h.game.end('caught');
 assert.equal(h.game.state,'result');assert.equal(h.loops('foil').length,0);
 h.audio.endingSound('cheese',0,3);h.audio.endingSound('cheese',0,3);
 assert.equal(h.plays('crunch'),1);
 h.audio.endingSound('cheese',1,3);assert.equal(h.plays('crunch'),2);
 h.game.start();h.audio.endingSound('cheese',2,3);assert.equal(h.plays('crunch'),2);
 assert.ok(h.nodes.filter(node=>node.buffer.name==='crunch').every(node=>node.stopped));
});

test('a persisted mute stays silent until explicitly enabled and preference updates',async t=>{
 const h=await audioHarness(t,{storedSound:'off'});
 assert.equal(h.contexts.length,0);assert.equal(h.button.textContent,'♪ OFF');
 h.button.onclick();await flush();await flush();
 assert.equal(h.preferences.get('midnight-snack:sound'),'on');
 assert.equal(h.loops('midnight-caper').length,1);
 h.button.onclick();assert.equal(h.preferences.get('midnight-snack:sound'),'off');
 assert.equal(h.loops('midnight-caper').length,0);
});
test('a slow effect request does not gate decoded music and other effects',async t=>{
 const h=await audioHarness(t,{delayedSample:'slide'});
 assert.equal(h.loops('midnight-caper').length,1);
 h.game.start();h.game.hold();assert.equal(h.loops('foil').length,1);
 h.resolveSample();await flush();
});
test('a browser without Web Audio keeps gameplay controls usable without throwing',async t=>{
 const h=await audioHarness(t,{noAudio:true});
 assert.equal(h.contexts.length,0);assert.equal(h.button.disabled,true);
 assert.equal(h.nodes.length,0);assert.match(h.button.textContent,/사용 불가/);
 assert.doesNotThrow(()=>{h.game.start();h.game.hold();h.audio.soundFrame(h.game);});
});
test('interruption stops old nodes and the running transition restores one music loop',async t=>{
 const h=await audioHarness(t);h.game.practice();h.game.hold();
 const context=h.contexts[0];context.state='interrupted';context.onstatechange();
 assert.equal(h.loops('foil').length,0);assert.equal(h.loops('midnight-caper').length,0);
 h.game.release();context.state='running';context.onstatechange();context.onstatechange();
 assert.equal(h.loops('midnight-caper').length,1);assert.equal(h.loops('foil').length,0);
 h.window.dispatchEvent(new Event('pagehide'));assert.equal(h.loops('midnight-caper').length,0);
 h.window.dispatchEvent(new Event('pageshow'));assert.equal(h.loops('midnight-caper').length,1);
});

test('advertising silences all game audio and resuming does not play a new-game jingle',async t=>{
 const h=await audioHarness(t);h.game.start();h.game.hold();h.game.end('caught');const fails=h.plays('fail');
 const token=h.game.beginRevive();assert.equal(h.loops('midnight-caper').length,0);assert.equal(h.loops('foil').length,0);
 h.document.dispatchEvent(new Event('pointerdown'));h.audio.soundFrame(h.game);assert.equal(h.loops('midnight-caper').length,0);
 h.game.cancelRevive(token);assert.equal(h.plays('fail'),fails);assert.equal(h.loops('midnight-caper').length,1);
 h.game.completeRevive(h.game.beginRevive());advance(h.game,3.01);
 assert.equal(h.game.state,'play');assert.equal(h.plays('start'),1);assert.equal(h.plays('resume'),1);assert.equal(h.loops('midnight-caper').length,1);
});
