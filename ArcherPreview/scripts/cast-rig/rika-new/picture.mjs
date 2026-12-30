// picture.mjs in.png|webp out.ktx2 '{"quality":2,"rdo":0.6,"alpha":true}' : one picture as the game has them.
import {readFileSync,writeFileSync} from 'node:fs';import {ktx2,pixels,unpack} from './packs.mjs';
const [,,from,to,raw='{}']=process.argv,o=JSON.parse(raw),p=await pixels(readFileSync(from),{alpha:!!o.alpha}),k=await ktx2(p.data,p.width,p.height,o),u=await unpack(k);let s=0,n=0;for(let i=0;i<p.data.length;i+=4)if(p.data[i+3]>8)for(let c=0;c<3;c++){const d=p.data[i+c]-u.data[i+c];s+=d*d;n++;}
writeFileSync(to,k);console.log(from.split('/').pop(),p.width+'x'+p.height,'bytes',k.length,'PSNR',(10*Math.log10(65025/Math.max(1e-9,s/n))).toFixed(2),'dB');
