import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {CATS,PACKAGES} from '../game-core.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'qa/share-art/production');fs.mkdirSync(out,{recursive:true});
const manifest=JSON.parse(fs.readFileSync(path.join(root,'record-art/production/manifest.json'),'utf8'));
const partial=process.argv.includes('--partial');
const expected=CATS.flatMap(cat=>PACKAGES.map(([,packet])=>`${cat.id}-${packet}`));
const missing=[],records=[],invalid=[],reviewsPending=[],attemptViolations=[];
const hashes=new Map(),pixelHashes=new Map(),duplicates=[];
const run=args=>{const r=spawnSync('magick',args,{maxBuffer:20e6});if(r.status!==0)throw Error(String(r.stderr));return r.stdout;};
for(const id of expected){
 const item=manifest.items.find(x=>x.id===id),file=path.join(root,'record-art/combinations',id+'.png');
 if(!item||!fs.existsSync(file)){missing.push(id);continue;}
 const ledgerFile=path.join(root,'record-art/production/attempts',id+'.json');
 let ledger=null;if(fs.existsSync(ledgerFile))ledger=JSON.parse(fs.readFileSync(ledgerFile,'utf8'));
 if(ledger?.attempts.at(-1)?.status==='generating'){missing.push(id);continue;}
 if(!id.startsWith('cheese-')){
  if(!ledger||ledger.attempts.length>2)attemptViolations.push(id);
  if(ledger?.attempts.length===2&&(!ledger.attempts[0].review||ledger.attempts[0].review.status!=='serious_defect'||!ledger.attempts[0].review.note))attemptViolations.push(id+': undocumented regeneration');
 }
 const bytes=fs.readFileSync(file),sha256=createHash('sha256').update(bytes).digest('hex');
 if(item.generation.status==='generated'&&item.generation.sha256!==sha256)invalid.push(id+': manifest source hash mismatch');
 if(ledger&&ledger.attempts.at(-1).sha256!==sha256)invalid.push(id+': attempt source hash mismatch');
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
 if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||width/height<1.4||width/height>1.7)invalid.push(id);
 if(hashes.has(sha256))duplicates.push([hashes.get(sha256),id,'file']);hashes.set(sha256,id);
 const pixels=run([file,'-filter','point','-resize','1189x760!','-depth','8','rgba:-']);
 const pixelSHA256=createHash('sha256').update(pixels).digest('hex');
 if(pixelHashes.has(pixelSHA256))duplicates.push([pixelHashes.get(pixelSHA256),id,'normalized pixels']);pixelHashes.set(pixelSHA256,id);
 if(item.review.status!=='ok')reviewsPending.push(id);
 records.push({id,catId:item.catId,packageId:item.packageId,width,height,bytes:bytes.length,sha256,pixelSHA256,review:item.review.status,attemptCount:ledger?.attempts.length??1});
}
const orphans=fs.readdirSync(path.join(root,'record-art/combinations')).filter(file=>file.endsWith('.png')&&!expected.includes(file.slice(0,-4)));
const completePackets=[];
for(const [,packet] of PACKAGES){
 const group=records.filter(item=>item.packageId===packet);if(group.length!==10)continue;
 const full=['montage','-background','#09172c','-fill','#ffefc1','-font','/System/Library/Fonts/Supplemental/Arial.ttf','-pointsize','18'];
 for(const item of group)full.push('-label',item.id,path.join(root,'record-art/combinations',item.id+'.png'));
 full.push('-thumbnail','360x231','-tile','5x2','-geometry','+8+8',path.join(out,packet+'-overview.jpg'));run(full);
 const body=['montage','-background','#09172c','-fill','#ffefc1','-font','/System/Library/Fonts/Supplemental/Arial.ttf','-pointsize','18'];
 for(const item of group)body.push('-label',item.id,'(',path.join(root,'record-art/combinations',item.id+'.png'),'-crop','820x720+420+160','+repage',')');
 body.push('-thumbnail','400x352','-tile','5x2','-geometry','+8+8',path.join(out,packet+'-anatomy.jpg'));run(body);
 completePackets.push(packet);
}
const report={date:'2026-12-11',expected:110,checked:records.length,missing,orphans,duplicates,invalid,reviewsPending,attemptViolations,totalNewAttempts:records.filter(x=>x.catId!=='cheese').reduce((sum,x)=>sum+x.attemptCount,0),regenerations:records.filter(x=>x.catId!=='cheese').reduce((sum,x)=>sum+x.attemptCount-1,0),completePackets,records};
report.passed=records.length===110&&![missing,orphans,duplicates,invalid,reviewsPending,attemptViolations].some(x=>x.length);
fs.writeFileSync(path.join(out,'coverage-and-duplicates.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>110종 제작 검수 시트</title><style>body{background:#09172c;color:#ffefc1;font:16px system-ui;margin:24px}img{width:100%;height:auto}a{color:#9fe9d5}article{margin:30px 0}</style><h1>고양이 × 봉지 110종 제작 검수</h1><p>현재 ${records.length}/110장 · 파일/픽셀 중복 ${duplicates.length}건 · 재생성 ${report.regenerations}회 · 미검수 ${reviewsPending.length}장</p><p><a href="coverage-and-duplicates.json">상세 검사 결과</a> · <a href="../all-cards.html">전체 카드 원본/압축 비교</a></p>${completePackets.map(packet=>`<article><h2>${packet}</h2><a href="${packet}-overview.jpg">전체 구도</a><img loading="lazy" src="${packet}-anatomy.jpg" alt="${packet} 10마리 신체·포장 검수"></article>`).join('')}</html>`);
console.log(JSON.stringify({checked:records.length,missing:missing.length,duplicates:duplicates.length,invalid:invalid.length,pendingReview:reviewsPending.length,attemptViolations:attemptViolations.length,regenerations:report.regenerations,completePackets,passed:report.passed}));
if(!partial&&!report.passed)process.exitCode=1;
