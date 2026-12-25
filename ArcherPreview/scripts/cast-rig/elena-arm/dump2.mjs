// dump2.mjs out.json : 지금 저장소의 모든 동작(30fps)에서 견습의 뼈 행렬(바인드→월드) — 원래 모델로
process.env.SRC='/home/claude/ranke0802/moonforest/ArcherPreview/';
const {make}=await import('../kit.mjs');const {POSES}=await import('../kit.mjs');import fs from 'node:fs';
export const names=['Spine2','Spine1','LeftArm','LeftForeArm','RightArm','RightForeArm','cloth_cape','Head','Neck'];
const g=await make({}),sk=g.body.skeleton,bones=names.map(n=>sk.bones.find(b=>b.name.replace('mixamorig:','')===n)),out=[];
const take=l=>{sk.prepare(true);const T=sk.getTransformMatrices(g.body);out.push([l,bones.flatMap(b=>{const i=b.getIndex()*16;return Array.from(T.slice(i,i+16),x=>+x.toFixed(6));})]);};
for(const [k,d] of Object.entries(POSES)){g.pose('Idle_Stand',0,12,()=>g.arms(d));take('P '+k);}
for(const c of Object.keys(g.clips))g.play(c,t=>take(c+' '+t.toFixed(2)),{fps:15,pre:6});
fs.writeFileSync(process.argv[2],JSON.stringify({names,rows:out}));console.log(out.length);process.exit(0);
