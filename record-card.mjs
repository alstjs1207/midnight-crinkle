// Artwork keeps the approved composition; all player-specific labels are drawn at runtime.
export const RECORD_DIFFICULTIES = {
 gentle: {label:'순진',color:'#9fe9d5'},
 normal: {label:'보통',color:'#8dcbff'},
 alert: {label:'예민',color:'#ffba78'},
 sensitive: {label:'민감',color:'#ffa5c5'},
};
let artwork;
export function loadRecordArtwork(){
 if(!artwork){
  const load=src=>new Promise((resolve,reject)=>{
   const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Record artwork unavailable'));
   img.src=src;
  });
  artwork=Promise.all([load('record-art/template.png'),load('record-art/cheese.png')])
   .then(([template,cheese])=>({template,cheese}))
   .catch(error=>{artwork=null;throw error;});
 }
 return artwork;
}

export function drawRecordCard(card,data,atlas,bagAtlas,art){
 card.width=1189;card.height=1323;
 const c=card.getContext('2d');c.imageSmoothingEnabled=false;
 c.drawImage(art.template,0,0,card.width,card.height);
 if(data.catId==='cheese'){
  // Only use the approved illustration, never its example name, difficulty or score.
  c.drawImage(art.cheese,0,0,1189,760,0,0,1189,760);
 }else{
  c.drawImage(atlas,(data.selected%5)*150,Math.floor(data.selected/5)*150,150,150,327,252,440,440);
  c.drawImage(bagAtlas,96,84,320,336,657,440,194,204);
 }
 c.textAlign='left';c.textBaseline='alphabetic';
 const font=size=>{c.font='bold '+size+'px Galmuri11, monospace';};
 const difficulty=RECORD_DIFFICULTIES[data.temperament]||RECORD_DIFFICULTIES.normal;
 const center=card.width/2;
 function paw(x,y){
  c.drawImage(art.cheese,380,786,52,43,x,y,52,43);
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
 const numberSize=216,unitSize=117,scoreGap=24;
 font(numberSize);const scoreWidth=c.measureText(score).width;
 font(unitSize);const unitWidth=c.measureText('봉지').width;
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
 gold(score,0,numberSize);gold('봉지',scoreWidth+scoreGap,unitSize);
 c.restore();

 const footer=[
  {text:'도달 '+data.stage+'단계',color:'#fff0b0'},
  {text:'  |  ',color:'#ffcf58'},
  {text:'내 최고 '+data.best+'봉지 · 츄르 '+data.churu+'개',color:'#9fe9d5'},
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
