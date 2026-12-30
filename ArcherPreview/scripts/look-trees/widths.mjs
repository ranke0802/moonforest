// widths.mjs : measures how wide every limb is on the finished mesh (not in the skeleton): sections across it every 10 cm, from where it has left the wood that carries it to its tip. A limb only ever gets thinner.
//   node scripts/look-trees/widths.mjs cherry 3        prints the sections of its thickest limbs ; without arguments: every shape of the stock, and every place where a limb grows wider again
import {ACROSS,ALONG,PATCH,POINT} from '../../src/v03/look/trees-grow.js';
/** [{s, width, r}] along one piece: s metres from its root on the axis of its carrier, width the mean of the outline seen from twelve sides. */
export function sections(shape,chain,step=.10){
 const w=shape.wood[0],list=[];shape.pieces.forEach((p,i)=>{if(p===chain.piece)list.push(i);});if(!list.length)return [];
 const at=(p,i,j)=>{const o=p*PATCH+(j*(ACROSS+1)+i)*POINT;return [w[o],w[o+1],w[o+2]];},tris=[];for(const p of list)for(let j=0;j<ALONG;j++)for(let i=0;i<ACROSS;i++){const a=at(p,i,j),b=at(p,i+1,j),c=at(p,i+1,j+1),d=at(p,i,j+1);tris.push([a,b,c],[a,c,d]);}
 const free=chain.free??0,out=[];
 for(let s=free;s<chain.length-.02;s+=step){const q=chain.at(s),n=q.t,pts=[];for(const t of tris){const h=t.map(v=>(v[0]-q.p[0])*n[0]+(v[1]-q.p[1])*n[1]+(v[2]-q.p[2])*n[2]);if(Math.min(...h)>0||Math.max(...h)<0)continue;for(let e=0;e<3;e++){const f=(e+1)%3;if(h[e]*h[f]<0){const k=h[e]/(h[e]-h[f]),p=[0,1,2].map(x=>t[e][x]+(t[f][x]-t[e][x])*k);if(Math.hypot(p[0]-q.p[0],p[1]-q.p[1],p[2]-q.p[2])<q.r*3.2+.02)pts.push(p);}}}
  if(pts.length<4)continue;let sum=0;for(let k=0;k<12;k++){const a=k/12*Math.PI,d=[0,1,2].map(x=>q.n[x]*Math.cos(a)+q.b[x]*Math.sin(a));let lo=1e9,hi=-1e9;for(const p of pts){const v=p[0]*d[0]+p[1]*d[1]+p[2]*d[2];lo=Math.min(lo,v);hi=Math.max(hi,v);}sum+=hi-lo;}out.push({s,width:sum/12,r:q.r});}
 return out;
}
/** What is wrong with the limbs of a shape: [] when each only ever gets thinner and is thinner than what carries it. Measured on the mesh, a millimetre is allowed for the slant of a cut. */
export function faults(shape){
 const list=[];for(const c of (shape.chains??[]).slice(1)){if(!c.lord)continue;const q=sections(shape,c);if(q.length<3)continue;let least=1e9;for(const {s,width} of q){
   // on a node stands a knuckle, and a cut close to a bend is slanted: there nothing is measured, and behind it the shoot may have the width of the one before, never more
   if(c.knots?.some(k=>Math.abs(s-k.s)<c.at(k.s).r*1.7+.02))continue;if(width>least*1.03+.001)list.push({piece:c.piece,level:c.level,at:s,by:width-least,what:'wider again'});least=Math.min(least,width);}
  const carrier=c.lord.at(c.from).r*2,own=q[Math.min(q.length-1,1)].width;if(own>carrier*.97)list.push({piece:c.piece,level:c.level,at:q[0].s,by:own-carrier,what:'thicker than its carrier'});}
 return list;
}
/** Where a limb begins outside the skin of what carries it, so that its open end would be seen: [] when every corner of its first ring lies well inside. Measured against the triangles of the carrier, from the axis outwards. */
export function openEnds(shape){
 const w=shape.wood[0],own=new Map(),bad=[],at=(p,i,j)=>{const o=p*PATCH+(j*(ACROSS+1)+i)*POINT;return [w[o],w[o+1],w[o+2]];};
 shape.pieces.forEach((p,i)=>{if(!own.has(p))own.set(p,[]);own.get(p).push(i);});
 const skin=new Map(),trisOf=chain=>{const key=chain.level===0?-1:chain.piece;if(skin.has(key))return skin.get(key);const t=[];for(const p of own.get(key)??[])for(let j=0;j<ALONG;j++)for(let i=0;i<ACROSS;i++){const a=at(p,i,j),b=at(p,i+1,j),c=at(p,i+1,j+1),d=at(p,i,j+1);if(Math.max(a[1],c[1])<-.9)continue;t.push([a,b,c],[a,c,d]);}skin.set(key,t);return t;};
 for(const c of (shape.chains??[])){if(!c.lord||c.leaves===undefined||!own.has(c.piece))continue;const tris=trisOf(c.lord),first=own.get(c.piece).slice(0,own.get(c.piece).length);if(!tris.length)continue;
  const n=first.filter(p=>shape.firsts[p]);
  // within the skin of its carrier, or (close to a fork) of what carries that one
  const within=(q,lord)=>{const z=lord.near(q),m=lord.at(z.s),v=[q[0]-m.p[0],q[1]-m.p[1],q[2]-m.p[2]],l=Math.hypot(...v)||1e-9,d=v.map(x=>x/l);
   for(const [a,b,e] of trisOf(lord)){const e1=b.map((x,k)=>x-a[k]),e2=e.map((x,k)=>x-a[k]),h=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]],k=e1[0]*h[0]+e1[1]*h[1]+e1[2]*h[2];if(Math.abs(k)<1e-12)continue;const s=m.p.map((x,t)=>x-a[t]),u=(s[0]*h[0]+s[1]*h[1]+s[2]*h[2])/k;if(u<-1e-3||u>1.001)continue;const g=[s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]],f=(d[0]*g[0]+d[1]*g[1]+d[2]*g[2])/k;if(f<-1e-3||u+f>1.001)continue;if((e2[0]*g[0]+e2[1]*g[1]+e2[2]*g[2])/k>l*1.01)return true;}
   return false;};
  let open=0,all=0;for(const p of n)for(let i=0;i<=ACROSS;i++){const q=at(p,i,0);all++;let fine=false;for(let lord=c.lord,k=0;lord&&k<3&&!fine;lord=lord.lord,k++)fine=within(q,lord);if(!fine)open++;}
  if(open)bad.push({piece:c.piece,level:c.level,open,all});}
 return bad;
}
if(process.argv[1]?.endsWith('widths.mjs')){
 const {STOCK}=await import('../../src/v03/look/trees-stock.js'),{grow}=await import('../../src/v03/look/trees-grow.js'),[,,kind,seed]=process.argv;let worst=0;const c1=v=>v.toFixed(2);
 for(const s of STOCK){if(kind&&s.kind!==kind||seed&&s.seed!==+seed)continue;const g=grow(s.kind,s.seed,s.change);if(!g.chains)continue;let grown=0,limbs=0,most=0;
  for(const c of g.chains.slice(1)){const q=sections(g,c);if(q.length<3)continue;limbs++;if(kind&&seed&&c.level===1&&q.length>6)console.log('limb',c.piece,'length',c.length.toFixed(2),'carrier',(c.lord.at(c.from).r*200).toFixed(1)+' cm |',q.map(v=>(v.width*100).toFixed(1)).join(' '));}
  const wrong=faults(g);grown=new Set(wrong.map(f=>f.piece)).size;most=wrong.reduce((m,f)=>Math.max(m,f.by),0);worst=Math.max(worst,most);console.log(s.kind,s.seed,'pieces measured',limbs,'with a fault',grown,grown?wrong.slice(0,3).map(f=>f.piece+' (order '+f.level+', '+c1(f.at)+' m, '+(f.by*100).toFixed(2)+' cm '+f.what+')').join('; '):'');}
 console.log('worst',(worst*100).toFixed(2),'cm');
}
