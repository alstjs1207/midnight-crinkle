// Native requests always use Toss's official rewarded TEST group.
export const TEST_AD_GROUP_ID='ait-ad-test-rewarded-id';
export function createTossTestAds(sdk,{loadTimeout=15000,showTimeout=120000}={}){
 let ready=false,loading=null,available=true;
 const operation=(register,{signal,timeout,handle})=>new Promise(resolve=>{
  let settled=false,cleanup, timer;
  const finish=value=>{
   if(settled)return;
   settled=true;
   if(value.code===1005)available=false;
   clearTimeout(timer);signal?.removeEventListener('abort',abort);
   cleanup?.();resolve(value);
  };
  const abort=()=>finish({status:'cancelled',rewarded:false});
  if(signal?.aborted){abort();return;}
  signal?.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>finish({status:'timeout',rewarded:false}),timeout);
  try{
   const remove=register(event=>{if(!settled)handle(event,finish);},error=>finish({status:'error',code:error?.code,rewarded:false}));
   if(settled)remove?.();else cleanup=remove;
  }catch{finish({status:'error',rewarded:false});}
 });
 return {
  mode:'toss-test',get ready(){return ready;},get available(){return available;},
  supported(){try{return sdk.loadFullScreenAd.isSupported()&&sdk.showFullScreenAd.isSupported();}catch{return false;}},
  prepare(){
   if(!available)return Promise.resolve(false);
   if(ready)return Promise.resolve(true);
   if(loading)return loading;
   loading=operation((onEvent,onError)=>sdk.loadFullScreenAd({options:{adGroupId:TEST_AD_GROUP_ID},onEvent,onError}),{
    timeout:loadTimeout,handle(event,finish){if(event.type==='loaded')finish({status:'loaded'});}
   }).then(result=>{ready=result.status==='loaded';return ready;}).finally(()=>{loading=null;});
   return loading;
  },
  show({signal}={}){
   if(!ready)return Promise.resolve({status:'not-ready',rewarded:false});
   ready=false;let earned=false;
   return operation((onEvent,onError)=>sdk.showFullScreenAd({options:{adGroupId:TEST_AD_GROUP_ID},onEvent,onError}),{
    signal,timeout:showTimeout,handle(event,finish){
     if(event.type==='userEarnedReward')earned=true;
     if(event.type==='dismissed')finish({status:earned?'rewarded':'cancelled',rewarded:earned});
     if(event.type==='failedToShow')finish({status:'error',rewarded:false});
    }
   });
  }
 };
}
export class ReviveFlow {
 constructor(game,ads,{onChange=()=>{}}={}){this.game=game;this.ads=ads;this.onChange=onChange;this.busy=false;this.message='';}
 prepare(){
  if(this.ads.ready){if(this.message){this.message='';this.onChange();}return Promise.resolve(true);}
  if(this.preparing)return this.preparing;
  this.isPreparing=true;
  this.preparing=Promise.resolve().then(()=>this.ads.prepare()).catch(()=>false).then(ok=>{
   this.message=ok?'':'지금은 광고를 볼 수 없어요. 다시하기는 계속 이용할 수 있어요.';
   return ok;
  }).finally(()=>{this.preparing=null;this.isPreparing=false;this.onChange();});
  this.onChange();return this.preparing;
 }
 async request(){
  if(this.busy||!this.ads.ready||!this.game.canRevive)return false;
  const token=this.game.beginRevive();if(!token)return false;
  this.busy=true;this.message='';this.abort=new AbortController();this.onChange();
  try{
   const result=await this.ads.show({signal:this.abort.signal});
   if(result.rewarded)return this.game.completeRevive(token);
   if(this.game.cancelRevive(token))this.message=result.status==='cancelled'?
    '광고 시청을 중단했어요. 이어하기 기회는 남아 있어요.':
    '광고를 볼 수 없어요. 기회는 사용되지 않았어요.';
   return false;
  }catch{
   if(this.game.cancelRevive(token))this.message='광고를 볼 수 없어요. 기회는 사용되지 않았어요.';
   return false;
  }finally{this.busy=false;this.abort=null;this.onChange();}
 }
 cancel(){this.abort?.abort();}
}
