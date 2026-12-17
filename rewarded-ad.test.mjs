import test from 'node:test';
import assert from 'node:assert/strict';
import {createTossTestAds,TEST_AD_GROUP_ID,ReviveFlow} from './rewarded-ad.mjs';
import {Game} from './game-core.mjs';
function sdkHarness(){
 let load,show,removedLoad=0,removedShow=0;
 const sdk={loadFullScreenAd:Object.assign(p=>{load=p;return()=>{removedLoad++;};},{isSupported:()=>true}),showFullScreenAd:Object.assign(p=>{show=p;return()=>{removedShow++;};},{isSupported:()=>true})};
 return{sdk,get load(){return load;},get show(){return show;},get removedLoad(){return removedLoad;},get removedShow(){return removedShow;}};
}
test('official test ID is preloaded and both reward and close are required',async()=>{
 const h=sdkHarness(),ads=createTossTestAds(h.sdk);assert.ok(ads.supported());
 const load=ads.prepare();assert.equal(h.load.options.adGroupId,TEST_AD_GROUP_ID);h.load.onEvent({type:'loaded'});assert.equal(await load,true);assert.equal(h.removedLoad,1);
 const g=new Game();g.start();g.end('caught');const f=new ReviveFlow(g,ads),attempt=f.request();
 assert.equal(h.show.options.adGroupId,'ait-ad-test-rewarded-id');h.show.onEvent({type:'userEarnedReward',data:{unitAmount:1}});
 await Promise.resolve();assert.equal(g.state,'ad');assert.equal(g.reviveUsed,false);
 h.show.onEvent({type:'dismissed'});assert.equal(await attempt,true);assert.equal(g.state,'reviving');assert.equal(g.reviveUsed,true);assert.equal(h.removedShow,1);
 h.show.onEvent({type:'userEarnedReward'});h.show.onEvent({type:'dismissed'});assert.equal(g.countdownLeft,3);
});
test('dismissal without reward and late reward do not revive',async()=>{
 const h=sdkHarness(),ads=createTossTestAds(h.sdk);const load=ads.prepare();h.load.onEvent({type:'loaded'});await load;
 const p=ads.show();h.show.onEvent({type:'dismissed'});h.show.onEvent({type:'userEarnedReward'});assert.deepEqual(await p,{status:'cancelled',rewarded:false});assert.equal(h.removedShow,1);
});
test('abort, show failure and SDK errors release subscriptions without rewards',async()=>{
 for(const type of ['abort','failedToShow','error']){
  const h=sdkHarness(),ads=createTossTestAds(h.sdk);const load=ads.prepare();h.load.onEvent({type:'loaded'});await load;
  const abort=new AbortController(),p=ads.show({signal:abort.signal});
  if(type==='abort')abort.abort();else if(type==='error')h.show.onError(Error('offline'));else h.show.onEvent({type});
  assert.equal((await p).rewarded,false);assert.equal(h.removedShow,1);
 }
});
test('timeout and restricted placements never become eligible or silently grant',async()=>{
 const h=sdkHarness(),ads=createTossTestAds(h.sdk,{loadTimeout:5,showTimeout:5});
 assert.equal(await ads.prepare(),false);assert.equal(h.removedLoad,1);
 const p=ads.prepare();h.load.onError({code:1005});assert.equal(await p,false);assert.equal(ads.available,false);assert.equal(await ads.prepare(),false);assert.equal((await ads.show()).rewarded,false);
});
test('a restricted show hides future offers without consuming the revive',async()=>{
 const h=sdkHarness(),ads=createTossTestAds(h.sdk);
 const load=ads.prepare();h.load.onEvent({type:'loaded'});await load;
 const firstLoad=h.load;
 const g=new Game();g.start();g.end('caught');
 const flow=new ReviveFlow(g,ads),attempt=flow.request();

 h.show.onError({code:1005});

 assert.equal(await attempt,false);
 assert.equal(ads.available,false);
 assert.equal(ads.ready,false);
 assert.equal(g.canRevive,true);
 assert.equal(g.reviveUsed,false);
 assert.equal(await ads.prepare(),false);
 assert.equal(h.load,firstLoad);
 assert.equal(h.removedShow,1);
});
test('synchronous SDK callbacks still clean up once',async()=>{
 let cleanups=0;
 const sdk={loadFullScreenAd:p=>{p.onEvent({type:'loaded'});return()=>cleanups++;},showFullScreenAd:p=>{p.onEvent({type:'userEarnedReward'});p.onEvent({type:'dismissed'});return()=>cleanups++;}};
 const ads=createTossTestAds(sdk);assert.equal(await ads.prepare(),true);assert.equal((await ads.show()).rewarded,true);assert.equal(cleanups,2);
});

test('a missing close callback times out even if a reward event was seen',async()=>{
 const h=sdkHarness(),ads=createTossTestAds(h.sdk,{showTimeout:5});const load=ads.prepare();h.load.onEvent({type:'loaded'});await load;
 const p=ads.show();h.show.onEvent({type:'userEarnedReward'});assert.deepEqual(await p,{status:'timeout',rewarded:false});assert.equal(h.removedShow,1);
});
