import {Game} from '../game-core.mjs';
// Same stage timer, seeds, clock and fever policy in both modes.
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)+.5)/4294967296;}
for(const policy of ['fixed','read','fast']){
 for(const mode of ['classic','patterns']){
 let scores=[],reached=0,turns=0;
 for(let i=1;i<=200;i++){
  const player=rng(i*179),g=new Game({random:rng(i*811)});
  // Tuxedo retains the original normal-temperament cheese mechanics.
  if(mode==='classic')g.select(2);
  g.start();
  let current='',seen='',delay=0,elapsed=0,n=0;
  while(g.state!=='ending'){
   if(g.state==='play'&&!g.complete){
    const c=g.cues;
    const cue=c?c.version+':'+c.kind:g.warnStage+'';
    if(current!==cue){current=cue;elapsed=0;delay=policy==='fast'?.11:.17+.32*player();if(c?.kind==='turn')turns++;}
    elapsed+=1/60;
    if(elapsed>=delay)seen=c?c.kind:g.warnStage+'';
    if(policy==='fixed'){if(n%36<24)g.hold();else g.release();}
    else if(!c){if(seen==='0')g.hold();else if(seen==='2')g.release();}
    else if(seen==='ear'){if(n%14<7)g.hold();else g.release();}
    else if(seen==='paw')g.hold();
    else if(seen==='eye')g.release();
    else if(seen==='turn'&&elapsed>=delay){g.hold();c.drag(g,-55*c.direction,0);}
   }else {seen='';current='';if(g.state==='fever'&&n%15===0)g.keyboardSlice();}
   g.update(1/60);n++;
  }
  scores.push(g.points);if(g.points>=50)reached++;
 }
 scores.sort((a,b)=>a-b);console.log(policy,mode,scores[49],(scores[99]+scores[100])/2,scores[149],scores.at(-1),reached,turns);
 }
}
