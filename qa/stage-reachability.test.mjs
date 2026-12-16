import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateRound,replayRound} from './stage-reachability.mjs';

test('uninterrupted play terminates and saved inputs reproduce the complete round at each display rate',()=>{
 for(const hz of [30,60,120])for(const [catId,policy] of [['cheese','steady'],['black','fast'],['boss','framePerfect']]){
  const captured=simulateRound({catId,policy,hz,seed:17,capture:true});
  const {inputs,...outcome}=captured;
  assert.equal(outcome.reason,'timeout');
  assert.ok(outcome.points>30);
  assert.equal(outcome.left,0);
  // A final scored bag may still be in its completion animation at timeout.
  assert.ok([outcome.points,outcome.points+1].includes(outcome.maxActiveStage));
  assert.equal(outcome.resultStage,outcome.maxActiveStage);
  assert.ok(outcome.milestones[30].elapsed>0);
  assert.ok(outcome.fevers>0&&outcome.feverSeconds<=outcome.fevers*5);
  assert.ok(inputs.length>0);
  assert.deepEqual(replayRound(captured),outcome);
 }
});
test('invalid measurements and incomplete replay fail instead of hanging',()=>{
 assert.throws(()=>simulateRound({hz:0}),/Invalid/);
 assert.throws(()=>simulateRound({catId:'missing'}),/Invalid/);
 assert.throws(()=>simulateRound({policy:'missing'}),/Unknown/);
 const record=simulateRound({capture:true});
 assert.throws(()=>replayRound({...record,frames:record.frames-1}),/Replay length/);
 assert.throws(()=>replayRound({...record,inputs:[...record.inputs,[record.frames+1,'down']]}),/Replay length/);
});
