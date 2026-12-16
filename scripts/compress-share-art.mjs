import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import os from 'node:os';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const selector=process.argv[2]||'cheese';
const manifestPath=path.join(root,'record-art/production/deployment-manifest.json');
const sourceManifest=JSON.parse(fs.readFileSync(path.join(root,'record-art/production/manifest.json'),'utf8'));
const previous=fs.existsSync(manifestPath)?JSON.parse(fs.readFileSync(manifestPath,'utf8')):{items:[]};
const sources=sourceManifest.items.filter(item=>selector==='all'||(selector==='available'?item.generation.status==='generated'&&item.review.status==='ok':item.catId===selector||item.id===selector));
const expected=selector==='all'?110:selector==='available'?sources.length:sourceManifest.items.some(item=>item.id===selector)?1:11;
if(!sources.length||sources.length!==expected||sources.some(item=>item.generation.status!=='generated'||item.review.status!=='ok'))throw Error('Missing generated/reviewed source images for '+selector);
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const run=(name,args)=>{
 const result=spawnSync(name,args,{encoding:'utf8'});
 if(result.error||result.status!==0)throw Error(result.stderr||String(result.error));
 return result;
};
const metric=(name,a,b)=>{
 const result=run('ffmpeg',['-hide_banner','-i',a,'-i',b,'-lavfi',`[0:v]format=gbrp[a];[1:v]format=gbrp[b];[a][b]${name}`,'-f','null','-']);
 const match=result.stderr.match(name==='ssim'?/All:([\d.]+)/:/average:([\d.]+)/);
 if(!match)throw Error('Invalid '+name+' metric: '+result.stderr);
 return Number(match[1]);
};
const items=[];
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'midnight-share-encode-'));
fs.mkdirSync(path.join(root,'record-art/deploy'),{recursive:true});
try{
for(const source of sources){
 const input=path.join(root,source.image),sourceSHA256=hash(input);
 if(sourceSHA256!==source.generation.sha256)throw Error('Source PNG changed: '+source.id);
 const image=`record-art/deploy/${source.id}.webp`,output=path.join(root,image);
 const prior=previous.items.find(item=>item.id===source.id);
 if(prior?.sourceSHA256===sourceSHA256&&previous.encoding?.nearLossless===40&&fs.existsSync(output)&&hash(output)===prior.sha256){
  items.push(prior);console.log(source.id+': existing encoding/hash/metrics retained');continue;
 }
 const baseline=path.join(temporary,source.id+'.png');
 run('magick',[input,'-filter','point','-resize','1189x760!','-strip',baseline]);
 run('cwebp',['-near_lossless','40','-q','75','-m','4','-metadata','none',baseline,'-o',output]);
 let encoding={nearLossless:40,compressionEffort:75,method:4};
 if(fs.statSync(output).size>700000){
  run('cwebp',['-near_lossless','40','-q','100','-m','6','-metadata','none',baseline,'-o',output]);
  encoding={nearLossless:40,compressionEffort:100,method:6};
 }
 const identify=run('magick',['identify','-format','%w %h',output]);
 const [width,height]=identify.stdout.split(' ').map(Number);
 if(width!==1189||height!==760)throw Error('Unexpected dimensions: '+source.id);
 const sha256=hash(output),ssim=metric('ssim',baseline,output),psnrDb=metric('psnr',baseline,output);
 if(ssim<.985||psnrDb<42||fs.statSync(output).size>700000)throw Error('Compression failed quality/size screening: '+source.id);
 const review=prior?.sourceSHA256===sourceSHA256&&prior?.sha256===sha256?prior.review:{status:'pending_visual_review'};
 items.push({id:source.id,catId:source.catId,packageId:source.packageId,name:source.name,
  source:source.image,sourceSHA256,sourceBytes:fs.statSync(input).size,image,sha256,bytes:fs.statSync(output).size,width,height,
  metrics:{ssim,psnrDb},encoding,review});
 console.log(`${source.id}: ${fs.statSync(output).size} bytes, SSIM ${ssim.toFixed(5)}, PSNR ${psnrDb.toFixed(2)} dB`);
}
}finally{fs.rmSync(temporary,{recursive:true});}
const selectedIds=new Set(sources.map(item=>item.id));
const retained=previous.items.filter(item=>!selectedIds.has(item.id));
const all=[...retained,...items];
const totals=all.reduce((sum,item)=>({sourceBytes:sum.sourceBytes+item.sourceBytes,deployBytes:sum.deployBytes+item.bytes}),{sourceBytes:0,deployBytes:0});
const manifest={schemaVersion:1,updated:'2026-12-11',encoding:{format:'WebP',mode:'near-lossless',nearLossless:40,compressionEffort:75,method:4,metadata:'none',resize:{width:1189,height:760,filter:'point'}},
 qualityPolicy:{metricTool:'FFmpeg, RGB gbrp, compared against nearest-neighbor resized source PNG',screening:{ssimMin:.985,psnrDbMin:42,maxImageBytes:700000},visualReview:'Screening metrics do not approve visuals; compare actual shared-card output, packaging lettering, faces and fine patterns before marking verified.'},
 selectionRule:'catId + packageForStage(game.level + 1)[1]',runtimeStatus:previous.runtimeStatus??'not_connected',totals,items:all};
fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({count:items.length,...totals,reductionPercent:100*(1-totals.deployBytes/totals.sourceBytes)}));
