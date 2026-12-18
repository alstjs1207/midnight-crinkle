// Artwork keeps the approved composition; all player-specific labels are drawn at runtime.
import {CATS,packageForStage} from './game-core.mjs';
export const RECORD_DIFFICULTIES = {
 gentle: {label:'순진',color:'#9fe9d5'},
 normal: {label:'보통',color:'#8dcbff'},
 alert: {label:'예민',color:'#ffba78'},
 sensitive: {label:'민감',color:'#ffa5c5'},
};
let artwork;
let selectedScene;
const catIds=new Set(CATS.map(cat=>cat.id));
export function recordArtworkPath(data){
 if(!data||!catIds.has(data.catId)||!Number.isSafeInteger(data.stage)||data.stage<1)return null;
 return `record-art/deploy/${data.catId}-${packageForStage(data.stage)[1]}.webp`;
}
function loadImage(src){
 return new Promise((resolve,reject)=>{
  const image=new Image();image.decoding='async';
  const timer=setTimeout(()=>{image.onload=image.onerror=null;image.src='';reject(new Error('Record artwork timed out'));},10000);
  image.onload=()=>{clearTimeout(timer);resolve(image);};
  image.onerror=()=>{clearTimeout(timer);reject(new Error('Record artwork unavailable'));};
  image.src=src;
 });
}
async function loadSelectedScene(src){
 if(!src)return null;
 if(selectedScene?.src===src)return selectedScene.promise;
 const promise=loadImage(src).catch(()=>null);
 // Retain just the latest requested combination, rather than all 110 decoded images.
 selectedScene={src,promise};
 const scene=await promise;
 if(!scene&&selectedScene?.promise===promise)selectedScene=null;
 return scene;
}
const nameplates=new WeakMap();
function recordNameplate(template){
 if(nameplates.has(template))return nameplates.get(template);
 const plate=document.createElement('canvas');plate.width=592;plate.height=95;
 const p=plate.getContext('2d');p.drawImage(template,300,760,592,95,0,0,592,95);
 const pixels=p.getImageData(0,0,592,95).data;
 // Keep only the stepped gold outline and the interior between its two sides.
 // A rectangular crop would bring the old room's floor back around the plate.
 for(let y=0;y<95;y++){
  let left=592,right=-1;
  for(let x=0;x<592;x++){
   const i=(y*592+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];
   if(r>140&&g>95&&r>b*1.15&&g>b*1.1){left=Math.min(left,x);right=x;}
  }
  if(right<left)p.clearRect(0,y,592,1);
  else{p.clearRect(0,y,left,1);p.clearRect(right+1,y,591-right,1);}
 }
 nameplates.set(template,plate);return plate;
}
function drawRecordScene(c,scene,template){
 c.save();
 // The template owns one continuous outer frame. Clip generated frames away.
 c.beginPath();
 c.moveTo(64,25);c.lineTo(1125,25);c.lineTo(1125,47);c.lineTo(1145,47);
 c.lineTo(1145,66);c.lineTo(1163,66);c.lineTo(1163,900);
 c.lineTo(25,900);c.lineTo(25,66);c.lineTo(45,66);c.lineTo(45,47);c.lineTo(64,47);
 c.closePath();c.clip();
 // Cover the old mug/pillow, then blend into the existing statistics background.
 const panel=c.createLinearGradient(0,760,0,850);
 panel.addColorStop(0,'#09172c');panel.addColorStop(.65,'#09172c');panel.addColorStop(1,'rgba(9,23,44,0)');
 c.fillStyle=panel;c.fillRect(25,760,1138,90);
 c.drawImage(scene,0,0,1189,760);
 c.fillStyle='#5c391e';c.fillRect(25,756,1138,2);
 c.fillStyle='#ffcf58';c.fillRect(25,758,1138,3);
 c.drawImage(recordNameplate(template),300,760);
 c.restore();
}
export async function loadRecordArtwork(data){
 if(!artwork){
  artwork=Promise.allSettled([loadImage('record-art/template.png'),loadImage('record-art/cheese.png')])
   .then(([template,cheese])=>{
    if(template.status==='rejected'||cheese.status==='rejected')artwork=null;
    return {template:template.status==='fulfilled'?template.value:null,cheese:cheese.status==='fulfilled'?cheese.value:null};
   });
 }
 const scenePath=recordArtworkPath(data);
 const [base,scene]=await Promise.all([artwork,loadSelectedScene(scenePath)]);
 return {...base,scene,scenePath};
}
function fallbackTemplate(){
 const template=document.createElement('canvas');template.width=1189;template.height=1323;
 const c=template.getContext('2d');c.fillStyle='#0b1932';c.fillRect(0,0,1189,1323);
 c.strokeStyle='#ffcf58';c.lineWidth=8;c.strokeRect(20,20,1149,1283);
 c.fillStyle='#ffcf58';c.fillRect(304,768,582,80);c.fillStyle='#0b1932';c.fillRect(312,776,566,64);
 c.textAlign='center';c.fillStyle='#fff0b0';c.font='bold 80px Galmuri11,monospace';c.fillText('한밤에 몰래 뜯냥',594,120);
 c.font='bold 48px Galmuri11,monospace';c.fillText('이번 기록',594,895);
 c.fillStyle='#ffcf58';c.fillRect(266,884,176,4);c.fillRect(745,884,176,4);c.fillRect(186,1148,818,4);
 return template;
}

export function drawRecordCard(card,data,atlas,bagAtlas,art){
 card.width=1189;card.height=1323;
 const c=card.getContext('2d');c.imageSmoothingEnabled=false;
 const template=art.template||fallbackTemplate();
 c.drawImage(template,0,0,card.width,card.height);
 if(art.scene){
  drawRecordScene(c,art.scene,template);
 }else{
  // Fall back to the actual character and reached-stage packet, including Cheese.
  // Never substitute Cheese's fixed potato illustration for another stage.
  c.drawImage(atlas,(data.selected%5)*150,Math.floor(data.selected/5)*150,150,150,327,252,440,440);
  c.drawImage(bagAtlas,96,84,320,336,657,440,194,204);
 }
 c.textAlign='left';c.textBaseline='alphabetic';
 const font=size=>{c.font='bold '+size+'px Galmuri11, monospace';};
 const difficulty=RECORD_DIFFICULTIES[data.temperament]||RECORD_DIFFICULTIES.normal;
 const center=card.width/2;
 function paw(x,y){
  if(art.cheese)c.drawImage(art.cheese,380,786,52,43,x,y,52,43);
  else{
   c.fillStyle='#ffcf58';c.beginPath();c.ellipse(x+26,y+29,15,12,0,0,Math.PI*2);c.fill();
   for(const [px,py] of [[9,13],[24,7],[40,13]]){c.beginPath();c.ellipse(x+px,y+py,6,8,0,0,Math.PI*2);c.fill();}
  }
 }
 // Name and difficulty share the approved plate but remain visually distinct.
 font(46);
 const nameWidth=c.measureText(data.name).width,badgeWidth=126,gap=28;
 const start=center-(nameWidth+gap+badgeWidth)/2;
 paw(374,786);paw(764,786);
 c.fillStyle='#fff0b0';c.fillText(data.name,start,824);
 const bx=start+nameWidth+gap,by=785,bh=46;
 c.fillStyle=difficulty.color;
 c.fillRect(bx+8,by,badgeWidth-16,bh);
 c.fillRect(bx,by+8,badgeWidth,bh-16);
 font(35);c.fillStyle='#0b2136';c.textAlign='center';
 c.fillText(difficulty.label,bx+badgeWidth/2,by+35);
 c.textAlign='left';

 const score=String(data.points).padStart(2,'0');
 const unit=data.unit??'봉지';
 const numberSize=216,unitSize=117,scoreGap=24;
 font(numberSize);const scoreWidth=c.measureText(score).width;
 font(unitSize);const unitWidth=c.measureText(unit).width;
 const width=scoreWidth+scoreGap+unitWidth,scale=Math.min(1,620/width);
 c.save();c.translate(center-width*scale/2,0);c.scale(scale,1);
 function gold(value,x,size){
  font(size);
  c.fillStyle='#533016';c.fillText(value,x+10,1130);
  c.fillStyle='#ae641d';c.fillText(value,x+5,1122);
  const gradient=c.createLinearGradient(0,920,0,1105);
  gradient.addColorStop(0,'#fff0a0');gradient.addColorStop(.35,'#ffdc66');gradient.addColorStop(.36,'#ffce44');gradient.addColorStop(1,'#f5ad25');
  c.fillStyle=gradient;c.fillText(value,x,1115);
 }
 gold(score,0,numberSize);gold(unit,scoreWidth+scoreGap,unitSize);
 c.restore();

 const footer=[
  {text:data.bags==null?'도달 '+data.stage+'단계':'봉지 '+data.bags+'개 · 최고 콤보 '+data.bestCombo,color:'#fff0b0'},
  {text:'  |  ',color:'#ffcf58'},
  {text:'내 최고 '+data.best+unit+' · 츄르 '+data.churu+'개'+(data.revived?' · 부활 사용':''),color:'#9fe9d5'},
 ];
 font(39);
 const total=footer.reduce((width,part)=>width+c.measureText(part.text).width,0);
 const fit=Math.min(1,940/total);
 c.save();c.translate(center-total*fit/2,0);c.scale(fit,1);
 let x=0;
 for(const part of footer){c.fillStyle=part.color;c.fillText(part.text,x,1214);x+=c.measureText(part.text).width;}
 c.restore();
 return card;
}
