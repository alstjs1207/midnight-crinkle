// Prepare the PNG before the share tap so the native share sheet keeps its user activation.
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
export function prepareRecord(game,atlas,bagAtlas,outcome,best){
 const save=document.querySelector('#save'),status=document.querySelector('#share-status');
 if(record?.url)URL.revokeObjectURL(record.url);
 const stage=game.level+1;
 const filename=`한밤에-몰래-뜯냥-${game.cat.name}-${game.points}봉지.png`;
 const text=`한밤에 몰래 뜯냥 · ${game.cat.name} (${game.temperament.name}) · 도달 ${stage}단계 · 이번 ${game.points}봉지 · 내 최고 ${best}봉지 · 츄르 ${game.churu}개`;
 const current={text};
 record=current;save.removeAttribute('href');status.textContent='';
 const card=document.createElement('canvas');card.width=720;card.height=800;
 const c=card.getContext('2d');c.imageSmoothingEnabled=false;
 c.fillStyle='#101d30';c.fillRect(0,0,720,800);
 c.strokeStyle='#e4bc73';c.lineWidth=4;c.strokeRect(24,24,672,752);
 c.textAlign='center';
 function label(value,y,size,color){c.fillStyle=color;c.font='bold '+size+'px Galmuri11, sans-serif';c.fillText(value,360,y,620);}
 label('한밤에 몰래 뜯냥',110,40,'#ffe4a5');
 label(outcome,168,23,'#f4ae94');
 c.drawImage(atlas,(game.selected%5)*150,Math.floor(game.selected/5)*150,150,150,81,206,280,280);
 // The first tile is the sealed front on both original and milestone atlases.
 c.drawImage(bagAtlas,96,84,320,336,379,230,228,240);
 label('도달 '+stage+'단계',506,27,'#ffcf84');
 label(game.cat.name+' · '+game.temperament.name,563,32,'#fff1cf');
 label('과자 '+game.points+'봉지',655,54,'#ffcf84');
 label('내 최고 '+best+'봉지 · 츄르 '+game.churu+'개',717,31,'#9fe9d5');
 card.toBlob(blob=>{
  if(record!==current)return;
  if(!blob){status.textContent='이미지를 만들 수 없어요.';return;}
  current.file=new File([blob],filename,{type:'image/png'});
  current.url=URL.createObjectURL(blob);save.href=current.url;save.download=filename;
 },'image/png');
}
export async function shareRecord(){
 const current=record;
 if(!current)return;
 const status=document.querySelector('#share-status');
 try{
  if(navigator.share){
   const payload={text:current.text};
   if(current.file&&navigator.canShare?.({files:[current.file]}))payload.files=[current.file];
   await navigator.share(payload);
  }else if(navigator.clipboard){
   await navigator.clipboard.writeText(current.text);
   status.textContent='공유할 기록을 복사했어요.';
  }else status.textContent=current.text;
 }catch(error){
  if(error.name!=='AbortError')status.textContent='공유할 수 없어요. 이미지 저장을 이용하세요.';
 }
}
