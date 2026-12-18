// Prepare the PNG before the share tap so the native share sheet keeps its user activation.
import {drawRecordCard,loadRecordArtwork} from './record-card.mjs?v=3';
let record;
const sessionBests=new Map();
export function saveBest(catId,score,version=2){
 const key=(version===3?'midnight-snack:v3:best:':'midnight-snack:best:')+catId;
 let best=Math.max(sessionBests.get(key)??0,score);
 try{
  const stored=Number(localStorage.getItem(key));
  if(Number.isSafeInteger(stored)&&stored>=0)best=Math.max(best,stored);
  localStorage.setItem(key,String(best));
 }catch{/* Keep records for this session when browser storage is unavailable. */}
 sessionBests.set(key,best);
 return best;
}
export function discardRecord(){
 if(record?.url)URL.revokeObjectURL(record.url);
 record=null;
}
export async function prepareRecord(game,atlas,bagAtlas,outcome,best){
 const save=document.querySelector('#save'),status=document.querySelector('#share-status');
 discardRecord();
 const stage=game.level+1;
 const scoreMode=game.version===3;
 const points=scoreMode?game.score:game.points;
 const unit=scoreMode?'점':'봉지';
 const details=scoreMode?' · 뜯은 봉지 '+game.points+'개 · 최고 콤보 '+game.bestCombo:'';
 const filename=`한밤에-몰래-뜯냥-${game.cat.name}-${points}${unit}${game.reviveUsed?'-부활':''}.png`;
 const text=`한밤에 몰래 뜯냥 · ${game.cat.name} (${game.temperament.name}) · 도달 ${stage}단계 · 이번 ${points}${unit} · 내 최고 ${best}${unit}${details} · 츄르 ${game.churu}개${game.reviveUsed?' · 부활 사용':''}`;
 const data={catId:game.cat.id,name:game.cat.name,temperament:game.cat.temperament,selected:game.selected,
  points,stage,best,churu:game.churu,revived:Boolean(game.reviveUsed),unit,
  bags:scoreMode?game.points:null,bestCombo:scoreMode?game.bestCombo:null};
 const current={text,preparing:true,sharing:false};
 const copy=document.querySelector('#share-copy'),open=document.querySelector('#open-record');
 if(copy){copy.hidden=true;copy.value='';}
 if(open){open.hidden=true;open.removeAttribute('href');}
 document.querySelector('#result-card')?.classList.remove('copy-visible');
 record=current;save.removeAttribute('href');save.setAttribute('aria-disabled','true');
 save.textContent='이미지 준비 중…';status.textContent='';
 save.onclick=event=>{
  if(!current.url){
   event.preventDefault();
   status.textContent=current.preparing?'이미지를 준비하고 있어요. 잠시 후 다시 눌러 주세요.':'이미지를 만들 수 없어요. 결과 화면을 다시 열어 주세요.';
   return;
  }
  status.textContent='다운로드를 시작했어요. 파일이 보이지 않으면 아래에서 이미지를 열어 저장해 주세요.';
 };
 try{
  const [art]=await Promise.all([loadRecordArtwork(data),(document.fonts?.load?.('bold 54px Galmuri11')||Promise.resolve([])).catch(()=>[])]);
  if(record!==current)return;
  const card=drawRecordCard(document.createElement('canvas'),data,atlas,bagAtlas,art);
  const blob=await new Promise(resolve=>card.toBlob(resolve,'image/png'));
  if(record!==current)return;
  if(!blob)throw new Error('Record encoding failed');
  try{if(typeof File==='function')current.file=new File([blob],filename,{type:'image/png'});}
  catch{/* Download still works when this browser cannot construct share files. */}
  current.url=URL.createObjectURL(blob);save.href=current.url;save.download=filename;
  if(open){open.href=current.url;open.hidden=false;}
  current.preparing=false;
  save.removeAttribute('aria-disabled');save.textContent='이미지 저장';
 }catch{
  if(record!==current)return;
  current.preparing=false;save.textContent='이미지 저장 불가';
  status.textContent='이미지를 만들 수 없어요. 결과 화면을 다시 열어 주세요.';
 }
}
async function copyRecord(current,status){
 if(record!==current)return;
 try{
  if(typeof navigator.clipboard?.writeText==='function'){
   await navigator.clipboard.writeText(current.text);
   if(record!==current)return;
   status.textContent='공유할 기록을 복사했어요.';
   return;
  }
 }catch{/* Selection below also works when clipboard access is denied. */}
 if(record!==current)return;
 const copy=document.querySelector('#share-copy');
 if(copy){
  copy.value=current.text;copy.hidden=false;
  document.querySelector('#result-card')?.classList.add('copy-visible');
  copy.focus();copy.select();
  status.textContent='선택된 기록을 복사해 공유해 주세요. 이미지는 저장해 함께 보낼 수 있어요.';
 }else status.textContent=current.text;
}
export async function shareRecord(){
 const current=record;
 if(!current||current.sharing)return;
 const status=document.querySelector('#share-status');
 if(current.preparing){status.textContent='이미지를 준비하고 있어요. 잠시 후 다시 눌러 주세요.';return;}
 current.sharing=true;
 try{
  if(typeof navigator.share==='function'){
   const payload={text:current.text};
   try{if(current.file&&navigator.canShare?.({files:[current.file]}))payload.files=[current.file];}
   catch{/* A failed file probe must not prevent text sharing. */}
   try{
    // Keep this call before any await to retain the original tap activation.
    await navigator.share(payload);
    if(record!==current)return;
    status.textContent=payload.files?'공유창으로 기록을 전달했어요.':
     '공유창으로 기록 글을 전달했어요. 이미지는 저장해 함께 보낼 수 있어요.';
    return;
   }catch(error){
    if(record!==current||error.name==='AbortError')return;
   }
  }
  await copyRecord(current,status);
 }finally{current.sharing=false;}
}
