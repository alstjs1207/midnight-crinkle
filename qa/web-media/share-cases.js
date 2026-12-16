// Run inside the actual result page. All share/clipboard endpoints are mocked;
// nothing is sent and the user's clipboard is never modified.
(async()=>{
 const {shareRecord}=await import('/record.js?v=webmedia1');
 const keys=['share','canShare','clipboard'],prior=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(navigator,k)]));
 const set=(key,value)=>Object.defineProperty(navigator,key,{value,configurable:true});
 const rows=[];
 const check=(value,note)=>{if(!value)throw Error(note);};
 const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(v=>v.toString(16).padStart(2,'0')).join('');
 const status=()=>document.querySelector('#share-status').textContent;
 const copy=()=>document.querySelector('#share-copy');
 try{
  let payload,copied;
  set('canShare',()=>true);set('share',async p=>{payload=p;});
  set('clipboard',{writeText:async text=>{copied=text;}});
  await shareRecord();check(payload.files?.[0] instanceof File,'PNG File missing');
  const file=payload.files[0],saved=await(await fetch(document.querySelector('#save').href)).arrayBuffer();
  check(await digest(await file.arrayBuffer())===await digest(saved),'Shared/saved file mismatch');
  rows.push({case:'native PNG + text',passed:true,filename:file.name,sha256:await digest(saved)});
  set('canShare',()=>false);payload=null;await shareRecord();check(payload.text&&!payload.files,'Text-only share fallback');
  rows.push({case:'text-only native sharing',passed:true});
  set('canShare',()=>{throw new TypeError('No file support');});payload=null;await shareRecord();check(payload?.text,'Probe exception blocked sharing');
  rows.push({case:'file capability exception',passed:true});
  set('share',async()=>{throw new DOMException('Blocked','NotAllowedError');});copied=null;
  await shareRecord();check(copied?.includes('치즈'),'Native denial did not copy');rows.push({case:'share denial -> clipboard',passed:true});
  const before=status();set('share',async()=>{throw new DOMException('Cancelled','AbortError');});copied=null;
  await shareRecord();check(copied===null&&status()===before,'Cancellation changed clipboard/status');rows.push({case:'share cancellation',passed:true});
  set('share',undefined);copied=null;await shareRecord();check(copied?.includes('치즈'),'No share API did not copy');rows.push({case:'share unavailable -> clipboard',passed:true});
  set('clipboard',{writeText:async()=>{throw new DOMException('Blocked','NotAllowedError');}});
  await shareRecord();check(!copy().hidden&&copy().value.includes('치즈')&&copy().selectionEnd-copy().selectionStart===copy().value.length,'Manual selection missing');
  rows.push({case:'clipboard denied -> selectable text',passed:true});
  set('clipboard',undefined);await shareRecord();check(!copy().hidden&&getComputedStyle(copy()).userSelect==='text','No web sharing APIs -> manual selection');
  rows.push({case:'both APIs unavailable',passed:true});
  return {passed:true,userAgent:navigator.userAgent,secure:isSecureContext,rows};
 }finally{
  for(const [key,descriptor] of prior){if(descriptor)Object.defineProperty(navigator,key,descriptor);else delete navigator[key];}
 }
})()
