// Run with node qa/temperament-simulation.mjs. Policy reads the visible cat cues at 60 Hz.
import {Game,CATS,TEMPERAMENTS} from '../game-core.mjs';
function generator(seed){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed+.5)/4294967296;};
}
for(const [key,group] of Object.entries(TEMPERAMENTS)){
 const scores=[],ends={clear:0,caught:0,timeout:0};
 const index=CATS.findIndex(cat=>cat.temperament===key && cat.id!=='cheese');
 for(let seed=1;seed<=1000;seed++){
  const player=generator(seed*173),g=new Game({random:generator(seed*269)});
  g.select(index);g.start();
  let press=null,release=null,early=false;
  while(g.state!=='ending'){
   if(g.state==='play'&&!g.complete){
    if(!g.holding&&!g.warning){
     press??=g.clock+.12+.24*player();
     if(g.clock>=press){g.hold();press=null;release=null;early=player()<.35;}
    }
    if(g.holding&&g.warnStage>=(early?1:2)){
     release??=g.clock+.12+.36*player();
     if(g.clock>=release)g.release();
    }
   }else if(g.state==='fever'&&Math.floor(g.stateTime*60)%24===0)g.keyboardSlice();
   g.update(1/60);
  }
  scores.push(g.points);ends[g.lastReason]++;
 }
 scores.sort((a,b)=>a-b);
 console.log(group.name,JSON.stringify({q25:scores[249],median:(scores[499]+scores[500])/2,q75:scores[749],...ends}));
}
