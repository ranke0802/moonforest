// capepos.mjs model.glb out : 여러 순간의 몸 꼭짓점(가슴 틀) — 안감과 겉의 자리를 재려고
process.env.SRC??='/home/claude/ranke0802/moonforest/ArcherPreview/';const {make,POSES}=await import('../kit.mjs');import fs from 'node:fs';const g=await make({model:process.argv[2]}),out=[],lab=[];
const take=l=>{const P=g.skin(),m=g.by.get('Spine2').getWorldMatrix().clone().invert().m,o=new Float32Array(P.length);for(let i=0;i<P.length;i+=3)for(let k=0;k<3;k++)o[i+k]=P[i]*m[k]+P[i+1]*m[4+k]+P[i+2]*m[8+k]+m[12+k];out.push(Buffer.from(o.buffer));lab.push(l);};
for(const [k,d] of Object.entries(POSES)){g.pose('Idle_Stand',0,12,()=>g.arms(d));take(k);}
for(const c of Object.keys(g.clips)){let k=0;const e=Math.max(5,Math.round(g.clips[c]*30/14));g.play(c,t=>{if(k++%e===0)take(c+' '+t.toFixed(2));},{fps:30,pre:4});}
for(const c of Object.keys(g.clips))for(const f of [.2,.5,.8]){const t=+(g.clips[c]*f).toFixed(2);g.pose(c,t,30);take('서서 '+c+' '+t);}g.pose('mage_soell_cast_3',2.47,60);take('그림');
fs.writeFileSync(process.argv[3]+'.bin',Buffer.concat(out));fs.writeFileSync(process.argv[3]+'.json',JSON.stringify(lab));console.log(lab.length);process.exit(0);
