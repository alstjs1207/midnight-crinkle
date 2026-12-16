// Deterministic, uninterrupted rounds. Never change the game's score, timer,
// cues, RNG outcomes or stage; the controller only presses/releases/slides.
import {Game,CATS,ROUND_SECONDS,packageForStage} from '../game-core.mjs';

export const POLICIES = {
 steady: {reaction: .20, tapDown: .09, tapGap: .11, feverGap: .10},
 fast: {reaction: .10, tapDown: .05, tapGap: .05, feverGap: .10},
 // Diagnostic automation, not a model of a human player. At most one input
 // transition per frame: the tap rate is hz / 2 and depends on refresh rate.
 framePerfect: {reaction: 0, tapDown: 0, tapGap: 0, feverGap: .10},
};
export function seededRandom(seed){
 return () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)+.5)/4294967296;
}
export function createPlayer(policyName='steady'){
 const policy=POLICIES[policyName];
 if(!policy)throw Error('Unknown policy: '+policyName);
 let signature='',respondAt=0,action='idle',direction=0;
 let downAt=-Infinity,releasedAt=-Infinity,slicedAt=-Infinity;
 return (game,send) => {
  const t=game.clock;
  if(game.state!=='play'||game.complete){
   if(game.holding)send('up',false);
   signature='';action='idle';
   if(game.state==='fever'&&t-slicedAt+1e-8>=policy.feverGap){send('slice');slicedAt=t;}
   return;
  }
  // These are visible poses, warning/idle appearances and gaze directions.
  // Do not use future cues, readTime, window, noise, tear or hidden RNG values.
  const cue=game.cues;
  const visible=game.warning?'warning':cue.sleepLeft>0?'idle':cue.kind+':'+cue.direction;
  if(signature!==visible){signature=visible;respondAt=t+policy.reaction;}
  if(t+1e-8>=respondAt){
   const parts=visible.split(':');action=parts[0];direction=Number(parts[1])||0;
  }
  if(action==='ear'){
   if(game.holding&&t-downAt+1e-8>=policy.tapDown){send('up',true);releasedAt=t;}
   else if(!game.holding&&t-releasedAt+1e-8>=policy.tapGap){send('down');downAt=t;}
  }else if(action==='paw'){
   if(!game.holding){send('down');downAt=t;}
  }else if(action==='turn'){
   if(!game.holding){send('down');downAt=t;}
   send('drag',-48*direction);
  }else if(game.holding){send('up',true);releasedAt=t;}
 };
}
function applyInput(game,kind,value){
 if(kind==='down')game.hold();
 else if(kind==='up')game.release(value);
 else if(kind==='drag')game.cues.drag(game,value,0);
 else if(kind==='slice')game.keyboardSlice();
 else throw Error('Unknown input '+kind);
}
export function simulateRound({catId='cheese',seed=1,hz=60,policy='steady',capture=false,inputs=null,expectedFrames=null}={}){
 const selected=CATS.findIndex(cat=>cat.id===catId);
 if(selected<0||!Number.isInteger(seed)||!Number.isFinite(hz)||hz<20)throw Error('Invalid simulation parameters');
 const milestones={},clearedMilestones={},packages=new Set(['potato']);
 let fevers=0,feverSeconds=0,perfectSeconds=0,playSeconds=0;
 const game=new Game({random:seededRandom(seed*811),onEvent:event=>{
  if(event.type==='perfect')perfectSeconds++;
  if(event.type==='state'&&event.state==='fever')fevers++;
  if(event.type==='state'&&event.state==='settling')feverSeconds+=game.feverBonus;
 }});
 game.select(selected);game.start();
 const player=createPlayer(policy),trace=capture?[]:null;
 let frame=0,cursor=0,maxActiveStage=1;
 const note=()=>{
  if(game.state==='play'&&!game.complete){
   const stage=game.level+1;maxActiveStage=Math.max(maxActiveStage,stage);
   packages.add(packageForStage(stage)[1]);
   for(const target of [30,50,70,80,90,100,110]){
    if(stage>=target&&!milestones[target])milestones[target]={frame,elapsed:game.clock,left:game.left,points:game.points};
   }
  }
  for(const target of [70,90,100])if(game.points>=target&&!clearedMilestones[target]){
   clearedMilestones[target]={frame,elapsed:game.clock,left:game.left};
  }
 };
 const limit=Math.ceil(hz*1800);
 while(game.state!=='result'&&frame<limit){
  if(inputs){
   while(cursor<inputs.length&&inputs[cursor][0]===frame){const [,kind,value]=inputs[cursor++];applyInput(game,kind,value);}
   if(cursor<inputs.length&&inputs[cursor][0]<frame)throw Error('Unordered input replay');
  }else player(game,(kind,value)=>{
   if(trace)trace.push(value===undefined?[frame,kind]:[frame,kind,value]);
   applyInput(game,kind,value);
  });
  // Match game.js: one rendered/input frame is integrated in <= 1/120 s
  // slices, including 30/60 Hz displays. Input frequency stays at hz.
  let remaining=1/hz;
  frame++;
  while(remaining>1e-9){
   const dt=Math.min(remaining,1/120);
   if(game.state==='play')playSeconds+=Math.min(dt,game.left);
   game.update(dt);remaining-=dt;note();
  }
 }
 if(game.state!=='result')throw Error('Round failed to terminate within 1800 seconds');
 if(inputs&&(cursor!==inputs.length||frame!==expectedFrames))throw Error('Replay length mismatch');
 const budget=ROUND_SECONDS+feverSeconds+perfectSeconds;
 if(Math.abs(budget-playSeconds-game.left)>1e-6)throw Error('Timer accounting mismatch');
 return {catId,temperament:game.cat.temperament,seed,hz,policy,frames:frame,points:game.points,
  maxActiveStage,resultStage:game.level+1,reason:game.lastReason,elapsed:game.clock,left:game.left,
  fevers,feverSeconds,perfectSeconds,playSeconds,packages:[...packages],milestones,clearedMilestones,
  ...(trace?{inputs:trace}:{})};
}
export function replayRound(record){
 return simulateRound({...record,capture:false,inputs:record.inputs,expectedFrames:record.frames});
}
function quantile(sorted,p){return sorted[Math.floor((sorted.length-1)*p)];}
export async function runReachabilityCli({catIds=CATS.map(cat=>cat.id),policies=Object.keys(POLICIES),hzValues=[30,60,120],seeds=1000,write=true}={}){
 const rows=[],witnesses=[];
 for(const policy of policies)for(const hz of hzValues)for(const catId of catIds){
  const runs=[];
  for(let seed=1;seed<=seeds;seed++)runs.push(simulateRound({catId,policy,hz,seed}));
  const stages=runs.map(run=>run.maxActiveStage).sort((a,b)=>a-b),best=runs.reduce((a,b)=>a.maxActiveStage>=b.maxActiveStage?a:b);
  const reached=Object.fromEntries([30,50,70,80,90,100,110].map(target=>[target,runs.filter(run=>run.maxActiveStage>=target).length]));
  const cleared=Object.fromEntries([70,90,100].map(target=>[target,runs.filter(run=>run.points>=target).length]));
  const reasons=Object.fromEntries(['caught','timeout'].map(reason=>[reason,runs.filter(run=>run.reason===reason).length]));
  rows.push({catId,temperament:best.temperament,policy,hz,runs:seeds,minStage:stages[0],q25:quantile(stages,.25),median:quantile(stages,.5),q75:quantile(stages,.75),maxStage:stages.at(-1),reached,cleared,reasons,bestSeed:best.seed});
  console.log(`${policy} ${hz}Hz ${catId}: stage ${stages[0]}/${quantile(stages,.5)}/${stages.at(-1)}, 70=${reached[70]} 100=${reached[100]}/${seeds}`);
  // Save one full input trace per temperament/policy/refresh rate. Cats of the
  // same temperament intentionally share mechanics; all ten are still sampled.
  if(!witnesses.some(run=>run.policy===policy&&run.hz===hz&&run.temperament===best.temperament)){
   const witness=simulateRound({...best,capture:true});
   const {inputs,...recorded}=witness;
   if(JSON.stringify(replayRound(witness))!==JSON.stringify(recorded))throw Error('Witness replay diverged');
   witnesses.push(witness);
  }
 }
 const report={schemaVersion:1,createdAt:new Date().toISOString(),policies:POLICIES,hzValues,seeds,totalRounds:rows.length*seeds,
  method:'Uninterrupted real Game from start to result; only input methods; no stage/time/score/cue/RNG injection; fixed seeded LCG; game.js integration in <= 1/120 s slices per input/render frame; fever keyboard input at most 10 Hz; eye/gaze response delayed by policy; stages count active play after the previous bag completion animation.',
  limitations:'Core simulation, not human playtesting. Zero reaction framePerfect is diagnostic automation, not a human performance claim. Failure in this sample is not a proof of impossibility. Same-temperament cats use identical gameplay. Keyboard fever input provides favorable rewards. Browser input/render confirmation is recorded separately.',rows,
  witnesses:witnesses.map(({inputs,...run})=>({...run,inputCount:inputs.length}))};
 if(write){
  const fs=await import('node:fs/promises');
  const out=new URL('./reachability/',import.meta.url);await fs.mkdir(out,{recursive:true});
  const {createHash}=await import('node:crypto');
  report.sourceSHA256={};
  for(const file of ['game-core.mjs','game.js','cheese-cues.mjs','churu.mjs','qa/stage-reachability.mjs']){
   report.sourceSHA256[file]=createHash('sha256').update(await fs.readFile(new URL('../'+file,import.meta.url))).digest('hex');
  }
  await fs.writeFile(new URL('results.json',out),JSON.stringify(report,null,2)+'\n');
  await fs.writeFile(new URL('witnesses.json',out),JSON.stringify(witnesses)+'\n');
 }
 return report;
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('/stage-reachability.mjs'))await runReachabilityCli();
