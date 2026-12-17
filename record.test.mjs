import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from './game-core.mjs';
let sequence=0;
async function harness(t){
 const keys=['document','navigator','Image','URL','File'];
 const originals=new Map(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 const elements=new Map();
 const element=()=>({textContent:'',hidden:false,value:'',attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},focus(){this.focused=true;},select(){this.selected=true;},appendChild(){},remove(){}});
 for(const id of ['#save','#share-status','#share-copy'])elements.set(id,element());
 const context=new Proxy({measureText:()=>({width:100}),getImageData:()=>({data:new Uint8ClampedArray(592*95*4)}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>k in o?o[k]:()=>{}});
 const document={querySelector:id=>elements.get(id)||null,fonts:{load:async()=>[]},createElement:tag=>tag==='canvas'?{getContext:()=>context,toBlob:callback=>callback(new Blob(['png'],{type:'image/png'}))}:element()};
 const navigator={},revoked=[];
 for(const [key,value] of Object.entries({document,navigator,Image:class{set src(value){if(value)queueMicrotask(()=>this.onload?.());}},URL:{createObjectURL:()=>`blob:test-${sequence}`,revokeObjectURL:url=>revoked.push(url)}}))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
 const record=await import('./record.js?test='+sequence++);
 t.after(()=>{for(const [key,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}});
 const game=new Game();game.start();game.end('caught');
 await record.prepareRecord(game,{},{} ,'caught',0);
 return {record,navigator,elements,game,revoked};
}
test('failed native share falls back to copying the current record',async t=>{
 const h=await harness(t);let copied;
 h.navigator.share=async()=>{throw new DOMException('Denied','NotAllowedError');};
 h.navigator.clipboard={writeText:async text=>{copied=text;}};
 await h.record.shareRecord();assert.ok(copied?.includes('치즈'));
 assert.match(h.elements.get('#share-status').textContent,/복사/);
});
test('clipboard denial and absent sharing expose selectable record text',async t=>{
 const h=await harness(t);
 h.navigator.clipboard={writeText:async()=>{throw new DOMException('Denied','NotAllowedError');}};
 await h.record.shareRecord();
 const copy=h.elements.get('#share-copy');assert.equal(copy.hidden,false);
 assert.match(copy.value,/치즈/);assert.equal(copy.selected,true);
});
test('cancelling a share does not copy or replace the current status',async t=>{
 const h=await harness(t);let copied=false;
 h.elements.get('#share-status').textContent='previous';
 h.navigator.share=async()=>{throw new DOMException('Cancelled','AbortError');};
 h.navigator.clipboard={writeText:async()=>{copied=true;}};
 await h.record.shareRecord();assert.equal(copied,false);assert.equal(h.elements.get('#share-status').textContent,'previous');
});
test('a broken file-sharing capability probe still permits text sharing',async t=>{
 const h=await harness(t);let payload;
 h.navigator.canShare=()=>{throw new TypeError('Unsupported file');};
 h.navigator.share=async value=>{payload=value;};
 await h.record.shareRecord();assert.match(payload?.text||'',/치즈/);assert.equal(payload.files,undefined);
});
test('an obsolete share failure never writes into a newer result',async t=>{
 const h=await harness(t);let rejectShare,copied=false;
 h.navigator.share=()=>new Promise((resolve,reject)=>{rejectShare=reject;});
 h.navigator.clipboard={writeText:async()=>{copied=true;}};
 const old=h.record.shareRecord();
 h.game.select(1);await h.record.prepareRecord(h.game,{},{} ,'caught',0);
 rejectShare(new DOMException('Denied','NotAllowedError'));await old;
 assert.equal(copied,false);assert.equal(h.elements.get('#share-status').textContent,'');
});

test('discarding a result frees its PNG and prevents stale sharing',async t=>{
 const h=await harness(t);const url=h.elements.get('#save').href;let shared=false;
 h.navigator.share=async()=>{shared=true;};
 h.record.discardRecord();await h.record.shareRecord();
 assert.deepEqual(h.revoked,[url]);assert.equal(shared,false);
});
test('downloads remain available without the File constructor',async t=>{
 const h=await harness(t);globalThis.File=undefined;
 await h.record.prepareRecord(h.game,{},{} ,'caught',0);
 assert.match(h.elements.get('#save').href,/^blob:/);
 assert.equal(h.elements.get('#save').attrs['aria-disabled'],undefined);
});
test('repeated sharing taps do not open concurrent dialogs',async t=>{
 const h=await harness(t);let finish,calls=0;
 h.navigator.share=()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
 const first=h.record.shareRecord();await h.record.shareRecord();
 assert.equal(calls,1);finish();await first;
});

test('a File constructor error does not prevent PNG downloading',async t=>{
 const h=await harness(t);globalThis.File=class{constructor(){throw new TypeError('Unsupported');}};
 await h.record.prepareRecord(h.game,{},{} ,'caught',0);
 assert.match(h.elements.get('#save').href,/^blob:/);
 assert.equal(h.elements.get('#save').attrs['aria-disabled'],undefined);
});

test('revived records identify the extra chance in shared text and filename',async t=>{
 const h=await harness(t);h.game.reviveUsed=true;
 await h.record.prepareRecord(h.game,{},{} ,'caught',0);
 let payload;h.navigator.share=async value=>{payload=value;};await h.record.shareRecord();
 assert.match(payload.text,/부활 사용/);assert.match(h.elements.get('#save').download,/-부활\.png$/);
});
