// Prepare the PNG before the share tap so the native share sheet keeps its user activation.
import {drawRecordCard,loadRecordArtwork} from './record-card.mjs?v=record-scenes2';
let record;
const sessionBests=new Map();
export function saveBest(catId,score){
 const key='midnight-snack:best:'+catId;
 let best=Math.max(sessionBests.get(catId)??0,score);
 try{
  const stored=Number(localStorage.getItem(key));
  if(Number.isSafeInteger(stored)&&stored>=0)best=Math.max(best,stored);
  localStorage.setItem(key,String(best));
 }catch{/* Keep records for this session when browser storage is unavailable. */}
 sessionBests.set(catId,best);
 return best;
}
export async function prepareRecord(game,atlas,bagAtlas,outcome,best){
 const save=document.querySelector('#save'),status=document.querySelector('#share-status');
 if(record?.url)URL.revokeObjectURL(record.url);
 const stage=game.level+1;
 const filename=`한밤에-몰래-뜯냥-${game.cat.name}-${game.points}봉지.png`;
 const text=`한밤에 몰래 뜯냥 · ${game.cat.name} (${game.temperament.name}) · 도달 ${stage}단계 · 이번 ${game.points}봉지 · 내 최고 ${best}봉지 · 츄르 ${game.churu}개`;
 const data={catId:game.cat.id,name:game.cat.name,temperament:game.cat.temperament,selected:game.selected,
  points:game.points,stage,best,churu:game.churu};
 const current={text,preparing:true};
 record=current;save.removeAttribute('href');save.setAttribute('aria-disabled','true');
 save.textContent='이미지 준비 중…';status.textContent='';
 save.onclick=event=>{
  if(!current.url){
   event.preventDefault();
   status.textContent=current.preparing?'이미지를 준비하고 있어요. 잠시 후 다시 눌러 주세요.':'이미지를 만들 수 없어요. 결과 화면을 다시 열어 주세요.';
   return;
  }
  status.textContent='이미지 다운로드를 시작했어요. 저장한 파일을 확인해 주세요.';
 };
 try{
  const [art]=await Promise.all([loadRecordArtwork(data),document.fonts.load('bold 54px Galmuri11').catch(()=>[])]);
  if(record!==current)return;
  const card=drawRecordCard(document.createElement('canvas'),data,atlas,bagAtlas,art);
  const blob=await new Promise(resolve=>card.toBlob(resolve,'image/png'));
  if(record!==current)return;
  if(!blob)throw new Error('Record encoding failed');
  current.file=new File([blob],filename,{type:'image/png'});
  current.url=URL.createObjectURL(blob);save.href=current.url;save.download=filename;
  current.preparing=false;
  save.removeAttribute('aria-disabled');save.textContent='이미지 저장';
 }catch{
  if(record!==current)return;
  current.preparing=false;save.textContent='이미지 저장 불가';
  status.textContent='이미지를 만들 수 없어요. 결과 화면을 다시 열어 주세요.';
 }
}
export async function shareRecord(){
 const current=record;
 if(!current)return;
 const status=document.querySelector('#share-status');
 if(current.preparing){status.textContent='이미지를 준비하고 있어요. 잠시 후 다시 눌러 주세요.';return;}
 try{
  if(navigator.share){
   const payload={text:current.text};
   if(current.file&&navigator.canShare?.({files:[current.file]}))payload.files=[current.file];
   await navigator.share(payload);
  }else if(navigator.clipboard){
   await navigator.clipboard.writeText(current.text);
   if(record!==current)return;
   status.textContent='공유할 기록을 복사했어요.';
  }else status.textContent=current.text;
 }catch(error){
  if(record!==current)return;
  if(error.name!=='AbortError')status.textContent='공유할 수 없어요. 이미지 저장을 이용하세요.';
 }
}
