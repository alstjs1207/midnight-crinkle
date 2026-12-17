// Local-only simulator; never substitutes for a failed native/network ad.
export function createLocalTestAds({document,now=()=>performance.now(),failure=false,duration=5000}){
 const dialog=document.querySelector('#test-ad'),finish=document.querySelector('#test-ad-finish'),close=document.querySelector('#test-ad-close'),counter=document.querySelector('#test-ad-seconds');
 return {
  mode:'local-test',ready:true,prepare:async()=>true,
  show({signal}={}){
   if(failure)return Promise.resolve({status:'error',rewarded:false});
   return new Promise(resolve=>{
    let settled=false;const started=now(),previous=document.activeElement;
    const done=rewarded=>{
     if(settled)return;settled=true;clearInterval(timer);signal?.removeEventListener('abort',abort);
     dialog.close();finish.onclick=close.onclick=dialog.oncancel=dialog.onkeydown=null;
     if(previous?.isConnected)previous.focus();resolve({status:rewarded?'rewarded':'cancelled',rewarded});
    };
    const abort=()=>done(false);
    const update=()=>{const left=Math.max(0,Math.ceil((duration-(now()-started))/1000));counter.textContent=String(left);finish.disabled=left>0;};
    const timer=setInterval(update,100);
    close.onclick=()=>done(false);finish.onclick=()=>{if(!finish.disabled)done(true);};
    dialog.oncancel=event=>{event.preventDefault();done(false);};
    dialog.onkeydown=event=>event.stopPropagation();
    signal?.addEventListener('abort',abort,{once:true});
    update();dialog.showModal();close.focus();if(signal?.aborted)done(false);
   });
  }
 };
}
export async function createRewardedAds(){
 if(window.__appsInTossConstants||window.ReactNativeWebView){
  try{
   const sdk=await import('./toss-ads.js');
   const {createTossTestAds}=await import('./rewarded-ad.mjs');
   const ads=createTossTestAds(sdk);if(ads.supported())return ads;
  }catch{/* Unsupported native environments never receive a simulated reward. */}
 }else if(['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
  const testMode=new URLSearchParams(location.search).get('adTest');
  if(testMode==='mock'||testMode==='error')return createLocalTestAds({document,failure:testMode==='error'});
 }
 return {mode:'unavailable',ready:false,prepare:async()=>false,show:async()=>({status:'unsupported',rewarded:false})};
}
