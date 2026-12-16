import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const folder=path.join(root,'record-art/production');
const attempts=path.join(folder,'attempts');fs.mkdirSync(attempts,{recursive:true});
const manifestFile=path.join(folder,'manifest.json');
const manifest=JSON.parse(fs.readFileSync(manifestFile,'utf8'));
const identities={
 black:'A small sleek BLACK cat, large round GOLDEN eyes, rounded face and ears, dark whisker pads, curved black tail. No white bib, no orange fur, no tabby stripes. Curious cautious expression.',
 tuxedo:'A slender BLACK AND WHITE tuxedo cat. White forehead blaze and muzzle, white chest and paws; black ears/head sides/back/tail, golden eyes. Keep its distinctive ruffled white jabot and red oval jewel in a small gold collar from reference. Composed and elegant.',
 calico:'A playful WHITE calico cat with distinct ORANGE and BLACK irregular patches on head and back, pink ears, amber eyes and white paws. A calico, not an orange striped tabby. Happy lively face.',
 white:'A pure WHITE long-haired Persian cat with a big fluffy white neck ruff, small flat muzzle, amber eyes, pink inner ears and large fluffy white tail. White fur throughout; no orange/gray patches. Match short Persian face.',
 boss:'An extremely round, plump GRAY British Shorthair cat with chubby cheeks, folded fluffy body and thick gray paws, tiny dark nose, content CLOSED smiling eyes, short ears and gray tail. Maintain its wonderfully sleepy rounded identity.',
 siamese:'A slim SIAMESE cat: pale cream body, dark chocolate face MASK, ears, paw tips and long curled tail; vivid BLUE almond eyes, big pointed ears and narrow face. The muzzle/forehead dark mask must be recognizable. Slender proportions.',
 fluffy:'A large fluffy BROWN/BLACK tabby Maine Coon, tall tufted ears, huge CREAM chest ruff, long brown striped fur and very bushy tail, amber-green eyes, dignified face. Do not replace with a short-haired orange tabby.',
 spots:'A TINY warm tan spotted kitten, large dark brown round eyes, pink paw pads and inner ears, dark round SPOTS down belly and body, dark markings on forehead and ringed tail. Cute happy open mouth. Clearly a spotted kitten, not an orange striped adult.',
 grandpa:'An elderly GRAY striped long-haired tabby cat with heavy drooping white EYEBROWS, a long WHITE MOUSTACHE and beard, half-closed YELLOW eyes, slightly drooping ears, grumpy sleepy old face and fluffy gray tail. A feline face, no human features.',
};
function taskFor(id){
 const item=manifest.items.find(x=>x.id===id);if(!item||item.catId==='cheese')throw Error('Not in the authorized remaining 99: '+id);
 const base=item.packageId==='potato';
 const references=base?['record-art/combinations/cheese-potato.png',item.catReference,item.packageReference]:[`record-art/combinations/${item.catId}-potato.png`,item.packageReference];
 const prompt=`Use case: precise-object-edit. Asset type: production upper illustration panel of the Korean pixel-art cat game share card.
${base?'Image 1 is the locked room/composition and style reference. Image 2 is the target CAT IDENTITY reference (ignore any artifacts outside its silhouette). Image 3 is the target potato packet atlas. Replace the orange kitten in image 1 with ONLY the target cat from image 2.':'Image 1 is the locked approved target-cat potato panel. Image 2 is the target PACKET atlas. Change ONLY the packet and the matching snack in the mouth/on the cushion. Preserve the cat identity and all room pixels as closely as possible.'}
Target cat ${item.catName} / ${item.catId}: ${identities[item.catId]}
Maintain the SAME cozy polished pixel illustration, navy moonlit window, turquoise crescent moon, warm amber lamp/books left, framed mountain picture/plants right, wooden floor and teal round cushion, gold top/side pixel border and exact fixed title '한밤에 몰래 뜯냥'. ONE LANDSCAPE panel 1568×1003, aspect 1.563, matching the reference scene. Not a tall card and not a collage. End immediately above the runtime nameplate; no nameplate or statistics panel.
ONE cat centered slightly right, naturally sitting on the cushion hugging ONE OPEN packet in front of its torso. Keep the packet roughly the same size/position and its front print visible. One front paw rests on the packet rim near the matching snack at the mouth; the other front paw hugs the packet side. TWO front paws and TWO hind paws TOTAL. Two hind paws can show on either side of the packet; one tail curling to right. All limbs attach naturally to shoulders/hips hidden behind packet. No spare paw, duplicate leg, detached hand, extra arm, twisted anatomy, floating packet, or second cat. Do not duplicate the reference cat behind the target cat. Adapt its fur, build, face, eye expression and accessories to the target identity, rather than recoloring the orange kitten.
Packet ${item.packageId} (${item.packageName}): ${item.packageIdentity}. Actual edible snack: ${item.snack}. The snack near mouth and on cushion MUST match this type. Packet atlas has two frames: sealed left, OPEN right. Ignore all colored strips or transparent pixels OUTSIDE the bag; they are not part of the scene. Match the printed front motif faithfully. Keep only text already present on that packet; do NOT invent text on picture-only packets.
No cat name, difficulty label/badge, score, stage, best record, churu count, watermark, new slogan, extra UI, or example numbers. Preserve the existing fixed game title. Do not add decorative props or extra bags. Match crisp stepped pixel edges, navy/teal palette and warm lamp lighting. Output ONE finished production illustration.`;
 return {id,catId:item.catId,packageId:item.packageId,prompt,references:references.map(file=>path.join(root,file))};
}
const recordFile=id=>path.join(attempts,id+'.json');
const readRecord=id=>fs.existsSync(recordFile(id))?JSON.parse(fs.readFileSync(recordFile(id),'utf8')):{id,maxAttempts:2,attempts:[]};
const writeRecord=r=>fs.writeFileSync(recordFile(r.id),JSON.stringify(r,null,2)+'\n');
const [command,id,arg]=process.argv.slice(2);
if(command==='reserve'){
 const task=taskFor(id),r=readRecord(id);
 if(fs.existsSync(path.join(root,'record-art/combinations',id+'.png'))&&r.review?.status==='ok')throw Error('Already approved: '+id);
 if(r.attempts.length>=2)throw Error('User attempt limit reached: '+id);
 if(r.attempts.length&&r.review?.status!=='serious_defect')throw Error('Only a documented serious defect permits regeneration: '+id);
 if(task.packageId!=='potato'&&readRecord(task.catId+'-potato').review?.status!=='ok')throw Error('Approve cat base first: '+task.catId);
 for(const file of task.references)if(!fs.existsSync(file))throw Error('Missing reference '+file);
 const attempt={number:r.attempts.length+1,status:'generating',startedAt:new Date().toISOString(),prompt:task.prompt,references:task.references};
 if(r.attempts.length&&r.review)r.attempts.at(-1).review=r.review;
 r.attempts.push(attempt);r.review=null;writeRecord(r);
 console.log(JSON.stringify({...task,attempt:attempt.number}));
}else if(command==='accept'){
 const r=readRecord(id),a=r.attempts.at(-1);if(!a||a.status!=='generating')throw Error('No reserved generation');
 if(!arg?.startsWith('/Users/msyu/.codex/generated_images/')||!fs.existsSync(arg))throw Error('Invalid generated output path');
 const bytes=fs.readFileSync(arg);if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Expected PNG');
 const output=path.join(root,'record-art/combinations',id+'.png');
 if(fs.existsSync(output)&&r.attempts.length===1)throw Error('Refuse unexpected overwrite: '+id);
 fs.copyFileSync(arg,output);Object.assign(a,{status:'generated',finishedAt:new Date().toISOString(),source:arg,image:'record-art/combinations/'+id+'.png',bytes:bytes.length,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),sha256:createHash('sha256').update(bytes).digest('hex')});
 writeRecord(r);console.log(JSON.stringify({id,attempt:a.number,width:a.width,height:a.height,saved:output}));
}else if(command==='review'){
 const r=readRecord(id);if(r.attempts.at(-1)?.status!=='generated')throw Error('No generated candidate');
 if(!['ok','serious_defect'].includes(arg))throw Error('Expected explicit review verdict');
 const note=process.argv.slice(5).join(' ');if(arg==='serious_defect'&&!note)throw Error('Document the serious defect before authorizing the second attempt');
 r.review={status:arg,reviewedAt:new Date().toISOString(),method:'Direct visual inspection of generated image against cat and packet references',note};r.attempts.at(-1).review=r.review;writeRecord(r);console.log(id+': '+arg);
}else if(command==='sync'){
 const logFile=path.join(folder,'generation-log.json');const log=JSON.parse(fs.readFileSync(logFile,'utf8'));
 for(const item of manifest.items.filter(x=>x.catId!=='cheese')){
  const r=readRecord(item.id),a=r.attempts.at(-1);if(r.review?.status!=='ok'||a?.status!=='generated')continue;
  item.generation={status:'generated',date:a.finishedAt.slice(0,10),tool:'built-in image_gen',width:a.width,height:a.height,bytes:a.bytes,sha256:a.sha256,attemptCount:r.attempts.length,promptLog:'record-art/production/attempts/'+item.id+'.json'};
  item.review={status:'ok',method:r.review.method,date:r.review.reviewedAt.slice(0,10),checks:Object.fromEntries(manifest.checks.map(key=>[key,'pass'])),notes:[r.review.note||'고양이 정체성·포장·앞발 접촉·얼굴/신체·구도 직접 검수.'],userCreativeApproval:'not_recorded',runtimeVerification:'not_started'};
  const rec={id:item.id,packageId:item.packageId,source:a.source,image:a.image,prompt:a.prompt,references:a.references,attemptCount:r.attempts.length};
  const index=log.records.findIndex(x=>x.id===item.id);if(index<0)log.records.push(rec);else log.records[index]=rec;
 }
 fs.writeFileSync(manifestFile,JSON.stringify(manifest,null,2)+'\n');fs.writeFileSync(logFile,JSON.stringify(log,null,2)+'\n');
 console.log(JSON.stringify({generated:manifest.items.filter(x=>x.generation.status==='generated').length,reviewed:manifest.items.filter(x=>x.review.status==='ok').length}));
}else if(command==='status'){
 const rows=manifest.items.filter(x=>x.catId!=='cheese').map(x=>{const r=readRecord(x.id);return {id:x.id,attempts:r.attempts.length,status:r.attempts.at(-1)?.status||'not_started',review:r.review?.status||'pending'};});
 console.log(JSON.stringify({maxPerCombination:2,authorizedCombinations:99,totalAttempts:rows.reduce((s,x)=>s+x.attempts,0),approved:rows.filter(x=>x.review==='ok').length,rows}));
}else throw Error('Commands: reserve <id>, accept <id> <source>, review <id> <ok|serious_defect> [note], sync, status');
