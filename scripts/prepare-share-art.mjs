import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {CATS, PACKAGES, packageForStage} from '../game-core.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file='record-art/production/manifest.json';
const previous=fs.existsSync(path.join(root,file))?JSON.parse(fs.readFileSync(path.join(root,file),'utf8')):null;
const byId=new Map(previous?.items.map(item=>[item.id,item]));
const packages=[
 ['potato','감자칩','노랑·크림 봉지, 감자칩 두 장과 발바닥','노란 둥근 감자칩'],
 ['cookie','초코쿠키','진한 빨강 봉지, 크림 띠와 초콜릿 청크 쿠키','초콜릿 청크가 박힌 둥근 쿠키'],
 ['puff','옥수수콘','보라 봉지, 노란 굽은 옥수수콘 세 개','노란 굽은 옥수수콘'],
 ['tide','김부각','청록 봉지, 검은 김과 쌀튀김 알갱이','검은 김 위에 밝은 쌀튀김이 붙은 직사각 부각'],
 ['orchard','복숭아 링','분홍 체크 봉지, 과수원·복숭아 단면·분홍 링','분홍·노랑 복숭아 링'],
 ['comet','별 과자','남색 우주 봉지, 노란 별과 주황 혜성 꼬리','노란 별 모양 과자'],
 ['lava','매운 삼각칩','빨강·검정 봉지, 분출하는 화산과 불꽃','붉은 삼각형 칩'],
 ['garden','녹차웨하스','연두 체크 봉지, 녹차 크림의 격자 웨하스','녹색 크림층을 넣은 사각 웨하스'],
 ['circus','캐러멜 팝콘','빨강·크림 커튼, 청록 배경·별·팝콘 컵','호박색 캐러멜 팝콘'],
 ['pearl','흑임자 과자','짙은 보라 봉지, 초승달 속 인물·구름·검은 깨 과자','밝은 깨가 박힌 짙은 보라색 둥근 과자'],
 ['crown','왕관 과자','남색 봉지, 큰 금색 왕관·월계수·리본','작은 금색 왕관 모양 과자'],
];
if(JSON.stringify(PACKAGES.map(x=>x[1]))!==JSON.stringify(packages.map(x=>x[0])))throw Error('PACKAGES changed; review package metadata');
const checks=['catIdentity','packageIdentity','snackIdentity','pawContact','faceAndAnatomy','compositionAndStyle','noVariableText','fileIntegrity'];
const items=CATS.flatMap(cat=>packages.map(([packageId,packageName,packageIdentity,snack])=>{
 const id=`${cat.id}-${packageId}`;
 const prior=byId.get(id);
 const stageRanges=[];
 for(let stage=1;stage<=189;stage++)if(packageForStage(stage)[1]===packageId){
  const last=stageRanges.at(-1);
  if(last&&last[1]===stage-1)last[1]=stage;else stageRanges.push([stage,stage]);
 }
 return {id,name:`${cat.name} × ${packageName}`,catId:cat.id,catName:cat.name,temperament:cat.temperament,packageId,packageName,packageIdentity,snack,
  stageRangesThrough189:stageRanges,catReference:cat.id==='cheese'?'record-art/cheese.png':`cats/${cat.id}.webp`,
  poseReference:cat.id==='cheese'?'sprites/cheese-cues.webp':`cats/${cat.id}-poses.webp`,packageReference:`bags/${packageId}.webp`,
  styleReference:'record-art/cheese.png',backgroundReference:'record-art/template.png',
  image:`record-art/combinations/${id}.png`,generation:prior?.generation??{status:'not_started'},
  review:prior?.review??{status:'not_reviewed',checks:Object.fromEntries(checks.map(key=>[key,'pending'])),notes:[]},
  runtimeStatus:prior?.runtimeStatus??'not_connected'};
}));
const manifest={schemaVersion:1,updated:'2026-12-11',scope:'10 cats × 11 packages; all combinations',
 selectionRule:'catId + packageForStage(game.level + 1)[1]',
 stageRule:'1–10 potato; 11–20 cookie; 21–29 puff; from 30, tide/orchard/comet/lava/garden/circus/pearl/crown cycle in blocks of 10 (period 80)',
 assetContract:{type:'upper illustration panel',targetWidth:1189,targetHeight:760,
  composition:'Approved upper panel: fixed title, gold side/top border, moonlit window, lamp/books, teal cushion, cat hugging open packet. Bottom ends immediately above the name plate.',
  variableText:'No cat name, difficulty badge, score, stage, best score or churu count baked into artwork.',
  normalization:'Preserve original generated PNG; reviewed WebP panels are normalized to 1189×760 and clipped inside the shared template frame by record-card.mjs.',
  acceptance:'Generation alone is not visual approval. Agent review is not user creative approval.'},
 checks,items};
for(const item of items){
 for(const key of ['catReference','poseReference','packageReference','styleReference','backgroundReference']){
  if(!fs.existsSync(path.join(root,item[key])))throw Error(`${item.id}: missing ${key}`);
 }
}
if(items.length!==110||new Set(items.map(x=>x.id)).size!==110)throw Error('Invalid combination coverage');
fs.writeFileSync(path.join(root,file),JSON.stringify(manifest,null,2)+'\n');
const checklist=['# 공유 이미지 제작·검수표','',
 '생성, 시각 검수, 사용자 디자인 승인, 런타임 연결을 별도로 기록한다. 전체 110개의 현재 상태는 manifest.json을 따른다.','',
 '검수 항목: 고양이 정체성 / 포장 식별성 / 먹는 과자 일치 / 앞발 접촉 / 얼굴·신체 / 구도·스타일 / 가변 텍스트 없음 / 파일 무결성.','',
 '포장 원본은 2프레임 아틀라스다. 과자 봉지만 참고하고 프레임 사이 색 띠·투명 영역을 배경으로 복제하지 않는다.','',
 '| 조합 | 첫 도달 단계 | 제작 | 시각 검수 | 메모 |','|---|---|---|---|---|',
 ...items.map(item=>`| ${item.id} · ${item.name} | ${item.stageRangesThrough189[0].join('–')} | ${item.generation.status} | ${item.review.status} | ${item.review.notes.join('; ').replaceAll('|','/')} |`),''];
fs.writeFileSync(path.join(root,'record-art/production/checklist.md'),checklist.join('\n'));
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const styles='body{margin:0;background:#08172d;color:#ffefc1;font:16px system-ui;line-height:1.5}main{max-width:1600px;margin:auto;padding:28px}h1{font-size:28px}h2{font-size:20px}a{color:#9fe9d5}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px}article{background:#102842;border:1px solid #76653c;border-radius:12px;padding:16px}img{display:block;width:100%;height:auto;object-fit:contain;background:#071323}small{display:block;color:#b6c9da}.ref{height:190px;object-fit:contain}.status{color:#9fe9d5}';
const html=(title,body)=>`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${styles}</style><main>${body}</main></html>`;
fs.mkdirSync(path.join(root,'qa/share-art'),{recursive:true});
const catReferences=CATS.map(cat=>{const item=items.find(x=>x.catId===cat.id);return `<article><h2>${escape(cat.name)} · ${cat.id}</h2><img class="ref" src="../../${item.catReference}" alt="${escape(cat.name)} 원본"><small>외형: ${item.catReference}<br>동작: ${item.poseReference}</small></article>`;}).join('');
const bagReferences=packages.map(([id,name,identity,snack])=>`<article><h2>${escape(name)} · ${id}</h2><img class="ref" src="../../bags/${id}.webp" alt="${escape(name)} 포장 원본"><p>${escape(identity)}</p><small>입·앞발의 과자: ${escape(snack)}<br>원본은 2프레임 아틀라스. 봉지 외 색 띠는 복제 금지.</small></article>`).join('');
fs.writeFileSync(path.join(root,'qa/share-art/references.html'),html('110개 조합 참조 이미지',`<h1>110개 조합 참조 이미지</h1><p>게임의 CATS 10종 × PACKAGES 11종. <a href="../../record-art/production/checklist.md">전체 검수표</a> · <a href="review.html">치즈 제작본 비교</a></p><h2>고양이 외형</h2><section>${catReferences}</section><h2>포장과 먹는 과자</h2><section>${bagReferences}</section>`));
const cheeseCards=items.filter(x=>x.catId==='cheese').map(item=>{
 const exists=fs.existsSync(path.join(root,item.image));
 return `<article><h2>${escape(item.name)}</h2><small>${item.id} · 첫 단계 ${item.stageRangesThrough189[0].join('–')}</small>${exists?`<a href="../../${item.image}"><img src="../../${item.image}" alt="${escape(item.name)} 제작본"></a>`:'<p>제작 대기</p>'}<img class="ref" src="../../${item.packageReference}" alt="포장 원본"><p>${escape(item.packageIdentity)}</p><p class="status">${escape(item.generation.status)} / ${escape(item.review.status)}</p><small>${escape(item.review.notes.join(' · '))}</small></article>`;
}).join('');
fs.writeFileSync(path.join(root,'qa/share-art/review.html'),html('치즈 × 과자 11종 검수',`<h1>치즈 × 과자 11종 · 제작본 / 원본 포장 비교</h1><p>고양이·포장·과자 정체성, 앞발 접촉, 얼굴·신체, 구도·스타일, 가변 텍스트, 파일 무결성을 별도 검수. 전체 110종의 최신 검증은 <a href="production/index.html">전체 검수 시트</a>와 <a href="compression/report.md">배포 검증 보고서</a>를 따른다.</p><p><a href="references.html">전체 참조 이미지</a> · <a href="../../record-art/production/checklist.md">전체 검수표</a> · <a href="audit-sheet.html">전체 110개 커버리지</a></p><section>${cheeseCards}</section>`));
console.log(`Prepared ${items.length} unique combinations; ${items.length*5} reference paths verified.`);
