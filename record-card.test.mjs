import test from 'node:test';
import assert from 'node:assert/strict';
import {CATS} from './game-core.mjs';

let version=0;
async function imageSession(run){
 const original=globalThis.Image,requests=[];
 globalThis.Image=class{
  set src(value){this.url=value;if(value)requests.push(this);}
  get src(){return this.url;}
 };
 const finish=(index,success=true)=>{
  const image=requests[index];assert.ok(image,'Expected image request '+index);
  if(image.finished)return;image.finished=true;
  (success?image.onload:image.onerror)?.();
 };
 try{await run(await import(`./record-card.mjs?test=${++version}`),requests,finish);}
 finally{requests.forEach((image,index)=>{if(!image.finished)finish(index,false);});globalThis.Image=original;}
}

test('all 10 cats select the reached-stage packet at every specified boundary',async()=>{
 const {recordArtworkPath}=await import('./record-card.mjs');
 const boundaries=[[1,'potato'],[10,'potato'],[11,'cookie'],[20,'cookie'],[21,'puff'],[29,'puff'],[30,'tide'],[39,'tide'],[40,'orchard'],[99,'pearl'],[100,'crown'],[109,'crown'],[110,'tide']];
 for(const cat of CATS)for(const [stage,packet] of boundaries){
  assert.equal(recordArtworkPath({catId:cat.id,stage}),`record-art/deploy/${cat.id}-${packet}.webp`);
 }
 for(const stage of [0,-1,NaN,Infinity,1.5,'11'])assert.equal(recordArtworkPath({catId:'cheese',stage}),null);
 assert.equal(recordArtworkPath({catId:'unknown',stage:1}),null);
 assert.equal(recordArtworkPath(),null);
});

test('only the selected scene loads; a repeated scene is reused and old scenes are released',async()=>imageSession(async({loadRecordArtwork},requests,finish)=>{
 const a=loadRecordArtwork({catId:'cheese',stage:11});
 assert.deepEqual(requests.map(x=>x.src),['record-art/template.png','record-art/cheese.png','record-art/deploy/cheese-cookie.webp']);
 finish(0);finish(1);finish(2);const first=await a;assert.equal(first.scene,requests[2]);
 assert.equal((await loadRecordArtwork({catId:'cheese',stage:11})).scene,first.scene);assert.equal(requests.length,3);
 const b=loadRecordArtwork({catId:'black',stage:21});assert.equal(requests.length,4);finish(3);await b;
 const c=loadRecordArtwork({catId:'cheese',stage:11});assert.equal(requests.length,5);finish(4);
 assert.notEqual((await c).scene,first.scene);
}));

test('a missing scene returns the common art and retries on the next result',async()=>imageSession(async({loadRecordArtwork},requests,finish)=>{
 const a=loadRecordArtwork({catId:'cheese',stage:100});finish(0);finish(1);finish(2,false);
 const fallback=await a;assert.equal(fallback.scene,null);assert.equal(fallback.template,requests[0]);assert.equal(fallback.scenePath,'record-art/deploy/cheese-crown.webp');
 const b=loadRecordArtwork({catId:'cheese',stage:100});assert.equal(requests.length,4);finish(3);assert.equal((await b).scene,requests[3]);
}));

test('common artwork failure remains recoverable without rejecting the card request',async()=>imageSession(async({loadRecordArtwork},requests,finish)=>{
 const a=loadRecordArtwork({catId:'grandpa',stage:30});finish(0,false);finish(1,false);finish(2);
 const first=await a;assert.equal(first.template,null);assert.equal(first.cheese,null);assert.equal(first.scene,requests[2]);
 const b=loadRecordArtwork({catId:'grandpa',stage:30});assert.equal(requests.length,5);finish(3);finish(4);
 const second=await b;assert.equal(second.template,requests[3]);assert.equal(second.cheese,requests[4]);assert.equal(second.scene,first.scene);
}));

test('out-of-order scene completion never changes the newer request or its cache',async()=>imageSession(async({loadRecordArtwork},requests,finish)=>{
 const old=loadRecordArtwork({catId:'white',stage:1});
 const latest=loadRecordArtwork({catId:'spots',stage:110});
 finish(0);finish(1);finish(3);
 const newer=await latest;assert.equal(newer.scenePath,'record-art/deploy/spots-tide.webp');assert.equal(newer.scene,requests[3]);
 finish(2);const older=await old;assert.equal(older.scenePath,'record-art/deploy/white-potato.webp');assert.equal(older.scene,requests[2]);
 assert.equal((await loadRecordArtwork({catId:'spots',stage:110})).scene,newer.scene);assert.equal(requests.length,4);
}));
