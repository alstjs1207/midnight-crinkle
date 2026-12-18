import {CATS, Game} from '../game-core.mjs';
import {HIDE_DISTANCE} from '../cheese-cues.mjs';

const DT = 1/120;
const players = {
 mash: {tapEvery:.11, react:[.12,.18], miss:0, fever:.2, mash:true},
 beginner: {tapEvery:.29, react:[.28,.76], miss:.055, fever:.35},
 regular: {tapEvery:.19, react:[.16,.43], miss:.018, fever:.65},
 practiced: {tapEvery:.135, react:[.08,.24], miss:.004, fever:.88},
};

function rng(seed) {
 let state=seed>>>0;
 return ()=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  return state/2**32;
 };
}
function simulate(profile, character, seed) {
 const behavior=rng(seed^0x98c6fabc);
 let lastCue=-1, reactAt=0, action='', nextTap=0, releaseAt=Infinity, nextSlice=0;
 let seenFever=0, bonus=0, firstCombo=false, sawTurn=false;
 const game=new Game({version:3,random:rng(seed),onEvent:event=>{
  if(event.type==='combo')firstCombo=true;
  if(event.type==='state'&&event.state==='fever')seenFever++;
  if(event.type==='state'&&event.state==='settling')bonus+=game.feverBonus;
 }});
 game.select(character);
 game.start();
 for(let elapsed=0;game.state!=='result'&&elapsed<600;elapsed+=DT){
  const cue=game.cues;
  if(game.state==='fever'){
   if(game.clock>=nextSlice){
    const target=game.flight.packets.find(packet=>!packet.cut&&packet.y>160&&packet.y<510);
    if(target){
     if(behavior()<profile.fever)game.swipe({x:target.x-18,y:target.y},{x:target.x+18,y:target.y});
     nextSlice=game.clock+.19+behavior()*.27;
    }
   }
  }else if(game.state==='play'&&!game.complete&&!game.recoveryLeft){
   if(cue.version!==lastCue){
    lastCue=cue.version;
    const [lo,hi]=profile.react;
    reactAt=game.clock+lo+behavior()*(hi-lo);
    action={sleep:'tap',paw:'hold',ear:'wait',eye:'wait',turn:'hide'}[cue.kind];
    if(profile.mash)action='tap';
    else if(behavior()<profile.miss)action={tap:'hold',hold:'tap',wait:'tap',hide:'wrong-way'}[action];
    if(cue.kind==='turn')sawTurn=true;
   }
   if(game.holding&&(game.clock>=releaseAt || (game.clock>=reactAt && cue.pressKind!==cue.kind)))game.release();
   if(!game.holding&&game.clock>=reactAt){
    if(action==='tap'&&game.clock>=nextTap){
     if(game.hold())releaseAt=game.clock+.05+behavior()*.04;
     nextTap=game.clock+profile.tapEvery*(.86+behavior()*.28);
    }else if(action==='hold'){
     if(game.hold())releaseAt=Infinity;
    }else if(action==='hide'||action==='wrong-way'){
     const wrong=action==='wrong-way';
     if(!wrong||cue.age>=cue.readTime){
      if(game.hold())cue.drag(game,(wrong?1:-1)*cue.direction*HIDE_DISTANCE,0);
      game.release();
      action='wait';
     }
    }
   }
  }
  game.update(DT);
 }
 if(game.state!=='result')throw new Error('Run did not terminate');
 return {score:game.score,bags:game.points,bestCombo:game.bestCombo,lives:game.lives,
  reason:game.lastReason,firstCombo,sawTurn,seenFever,bonus};
}
const percentile=(ordered,fraction)=>ordered[Math.round((ordered.length-1)*fraction)];
const range=values=>{
 const ordered=values.sort((a,b)=>a-b);
 return {p10:percentile(ordered,.10),median:percentile(ordered,.5),p90:percentile(ordered,.9),max:ordered.at(-1)};
};
const rate=(runs,predicate)=>Number((100*runs.filter(predicate).length/runs.length).toFixed(1));
const summarize=runs=>({
 runs:runs.length,score:range(runs.map(r=>r.score)),bags:range(runs.map(r=>r.bags)),
 bestCombo:range(runs.map(r=>r.bestCombo)),comboPct:rate(runs,r=>r.firstCombo),
 feverPct:rate(runs,r=>r.seenFever>0),turnPct:rate(runs,r=>r.sawTurn),
 timeUpPct:rate(runs,r=>r.reason==='timeout'),bonus:range(runs.map(r=>r.bonus)),
});
const perCat=Number(process.argv[2]??150);
if(!Number.isSafeInteger(perCat)||perCat<1)throw new Error('Supply a positive run count per cat and profile.');
const results={assumptions:players,profiles:{},byCat:{}};
for(const [name,profile] of Object.entries(players)){
 const runs=[];
 for(const [index,cat] of CATS.entries()){
  const group=Array.from({length:perCat},(_,run)=>simulate(profile,index,Math.imul(run+1,0x9e3779b1)^Math.imul(index+1,0x7f4a7c15)));
  results.byCat[cat.id]??={};
  results.byCat[cat.id][name]=summarize(group);
  runs.push(...group);
 }
 results.profiles[name]=summarize(runs);
}
console.log(JSON.stringify(results,null,2));
