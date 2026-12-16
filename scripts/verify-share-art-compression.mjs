import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'qa/share-art/compression');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'record-art/production/deployment-manifest.json'),'utf8'));
const selector=process.argv[2]||'cheese';
const items=manifest.items.filter(item=>selector==='all'||(selector==='available'?true:item.catId===selector));
if(selector==='all'&&items.length!==110)throw Error('Full verification requires 110 compressed combinations');
const title=selector==='cheese'?'치즈 11종':`고양이 공유 그림 ${items.length}종`;
const run=(name,args)=>{const r=spawnSync(name,args,{encoding:'utf8',maxBuffer:32e6});if(r.error||r.status!==0)throw Error(r.stderr||String(r.error));return r;};
const regions={scene:[25,25,1138,730],title:[210,30,820,120],face:[495,185,320,250],packet:[425,390,290,240],ornament:[460,445,220,180]};
const crop=([x,y,w,h])=>`crop=${w}:${h}:${x}:${y}`;
const ssim=(a,b,region)=>{
 const r=run('ffmpeg',['-hide_banner','-i',a,'-i',b,'-lavfi',`[0:v]${crop(region)},format=gbrp[a];[1:v]${crop(region)},format=gbrp[b];[a][b]ssim`,'-f','null','-']);
 const match=r.stderr.match(/All:([\d.]+)/);if(!match)throw Error(r.stderr);return Number(match[1]);
};
const pixelHash=(file,rectangle)=>{
 const r=spawnSync('magick',[file,'-crop',rectangle,'+repage','-depth','8','rgba:-'],{maxBuffer:32e6});
 if(r.error||r.status!==0)throw Error(String(r.stderr));return createHash('sha256').update(r.stdout).digest('hex');
};
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'midnight-share-quality-'));
const result=[];
try{
 const detailImages=[];
 for(const item of items){
  for(const [file,expected] of [[item.source,item.sourceSHA256],[item.image,item.sha256]]){
   const actual=createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
   if(actual!==expected)throw Error('Asset hash changed: '+file);
  }
  const original=path.join(out,'original-cards',item.id+'.png'),deploy=path.join(out,'deploy-cards',item.id+'.png');
  const metrics=Object.fromEntries(Object.entries(regions).map(([name,rect])=>[name,ssim(original,deploy,rect)]));
  const unchanged={footer:pixelHash(original,'1189x563+0+760')===pixelHash(deploy,'1189x563+0+760'),leftFrame:pixelHash(original,'25x650+0+200')===pixelHash(deploy,'25x650+0+200'),rightFrame:pixelHash(original,'26x650+1163+200')===pixelHash(deploy,'26x650+1163+200')};
  const decoded=item.width===1189&&item.height===760&&run('magick',['identify','-format','%wx%h',deploy]).stdout==='1189x1323';
  const screened=Object.values(metrics).every(value=>value>=.985)&&Object.values(unchanged).every(Boolean)&&decoded;
  if(!screened)throw Error('Shared-card quality screen failed: '+item.id+' '+JSON.stringify({metrics,unchanged,decoded}));
  result.push({id:item.id,name:item.name,sha256:item.sha256,metrics,unchanged,decoded,screened,visualReview:item.review.status==='verified'?'ok':'pending'});
  for(const [label,file] of [['original',original],['deploy',deploy]]){
   const detail=path.join(temp,item.id+'-'+label+'.png');
   run('magick',[file,'-crop','500x480+385+180','+repage',detail]);
   detailImages.push({catId:item.catId,label:item.packageId+' / '+label,file:detail});
  }
  console.log(item.id+': scene SSIM '+metrics.scene.toFixed(5)+', packet '+metrics.packet.toFixed(5)+', footer/frame unchanged');
 }
 for(const catId of new Set(detailImages.map(item=>item.catId))){
 const catImages=detailImages.filter(item=>item.catId===catId);
 for(const [index,group] of [catImages.slice(0,12),catImages.slice(12)].entries()){
  if(!group.length)continue;
  const args=['montage','-background','#08172d','-fill','#ffefc1','-font','/System/Library/Fonts/Supplemental/Arial.ttf','-pointsize','22'];
  for(const image of group)args.push('-label',image.label,image.file);
  const filename=selector==='cheese'?`detail-comparison-${index+1}.jpg`:`detail-${catId}-${index+1}.jpg`;
  args.push('-tile','4x','-geometry','+10+10',path.join(out,filename));run('magick',args);
 }
 }
}finally{fs.rmSync(temp,{recursive:true});}
const ok=result.filter(item=>item.visualReview==='ok').length;
const report={date:'2026-12-11',mode:'Actual drawRecordCard PNG comparisons; RGB SSIM via FFmpeg, exact footer and outer frame pixel hashes',encoding:manifest.encoding,count:items.length,screeningPassed:result.length,checked:ok,ok,review:result.length-ok,bad:0,regions,items:result};
fs.writeFileSync(path.join(out,'quality-results.json'),JSON.stringify(report,null,2)+'\n');
const sections=result.map(item=>{
 const asset=items.find(x=>x.id===item.id);
 return `<article><h2>${item.name}</h2><p>배포 ${(asset.bytes/1000).toFixed(1)} kB · 그림 SSIM ${item.metrics.scene.toFixed(5)} · 봉지 ${item.metrics.packet.toFixed(5)} · 하단/테두리 픽셀 동일</p><div class="pair"><figure><figcaption>원본 PNG를 사용한 공유 카드</figcaption><a href="original-cards/${item.id}.png"><img loading="lazy" src="original-cards/${item.id}.png" alt="${item.name} 원본 카드"></a></figure><figure><figcaption>배포 WebP를 사용한 공유 카드</figcaption><a href="deploy-cards/${item.id}.png"><img loading="lazy" src="deploy-cards/${item.id}.png" alt="${item.name} 배포 카드"></a></figure></div></article>`;
}).join('');
fs.writeFileSync(path.join(out,'review.html'),`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} 압축 화질 비교</title><style>body{background:#08172d;color:#ffefc1;font:16px system-ui;line-height:1.5;margin:0}main{max-width:1500px;margin:auto;padding:24px}h1{font-size:26px}article{margin:36px 0;padding:16px;border:1px solid #756339;border-radius:12px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0}figcaption{padding:8px 0;color:#9fe9d5}img{width:100%;height:auto}a{color:#9fe9d5}@media(max-width:650px){.pair{grid-template-columns:1fr}}</style><main><h1>${title} 배포 압축 · 실제 공유 카드 비교</h1><p>배포용 WebP 1189×760 · near-lossless 40. 기록은 같은 임의 값이며 완성 카드는 1189×1323 PNG입니다. 원본과 배포본을 클릭하면 실제 픽셀 크기로 볼 수 있습니다. 수치 검증과 직접 시각 검수 결과는 <a href="quality-results.json">결과 JSON</a>과 <a href="report.md">검증 보고서</a>에 기록합니다.</p>${sections}</main></html>`);
console.log(JSON.stringify({count:result.length,screeningPassed:result.length,minSceneSSIM:Math.min(...result.map(x=>x.metrics.scene))}));
