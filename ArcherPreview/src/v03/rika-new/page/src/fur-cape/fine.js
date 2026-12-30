// (copied from the comparison page by sync.sh: do not change here)
// The cape's net as it is drawn. It is reckoned with few places (cloth.js, trim.js); drawn straight from one to the next they showed corners in its outline at her shoulders and upper arms, and the hood was a flat board with
// straight sides. Here the drawn places are laid on soft curves through the reckoned ones, with rows between them where her shoulders bend the cloth, and twice as many both ways in the hood. Only sums of a few places each,
// worked out once: no measure of hers in here. From afar, where a corner is less than a point of the screen, the few triangles of before are drawn, over the same places.
export const FINE=Object.freeze({from:1,to:11,// between these rows of the sheet one more each
 calm:[1,3,12,15],// the rows are smoothed from the 1st on (above it the cloth lies on her shirt), wholly from the 3rd to the 12th; from the 15th down the cloth is drawn exactly where it is reckoned
 near:.0022});// drawn finely while a point of the screen covers less than this (m)
const ramp=(a,b,v)=>v<=a?0:v>=b?1:(v-a)/(b-a);
// for each drawn place on a line: which of the n reckoned ones it is made of, and how much of each. at: places on the line (whole or half); soft(i): how much corners are rounded there; the two ends stay
function sums(n,at,soft){
 const calm=Array.from({length:n},(_,i)=>{const k=i>0&&i<n-1?soft(i)*.25:0,L=new Float64Array(n);L[i]=1-2*k;if(k){L[i-1]=k;L[i+1]=k;}return L;}),pick=i=>i<0?calm[0].map((v,k)=>2*v-calm[1][k]):i>n-1?calm[n-1].map((v,k)=>2*v-calm[n-2][k]):calm[i];
 return at.map(v=>{const i=Math.floor(v),half=v>i,b=i===0&&!half||i===n-1?0:Math.min(1,soft(half?Math.min(n-2,Math.max(1,i)):i)),w=half?[-1/16+b*(1/48+1/16),9/16+b*(23/48-9/16),9/16+b*(23/48-9/16),-1/16+b*(1/48+1/16)]:[b/6,1-b/3,b/6,0],L=new Float64Array(n);for(let k=0;k<4;k++){const row=pick(i-1+k);if(w[k])for(let q=0;q<n;q++)L[q]+=w[k]*row[q];}
  const from=L.findIndex(x=>Math.abs(x)>1e-9),to=n-1-[...L].reverse().findIndex(x=>Math.abs(x)>1e-9);return {from,w:Float32Array.from(L.slice(from,to+1))};});}
export function createFine({sheet,hood}){
 const {C2,R2}=sheet,rows=[];for(let r=0;r<R2;r++){rows.push(r);if(r>=FINE.from&&r<FINE.to)rows.push(r+.5);}const R=rows.length,s=FINE.calm,down=sums(R2,rows,r=>ramp(s[0],s[1],r)*(1-ramp(s[2],s[3],r)));
 const hc=hood.C,hr=hood.R,HC=hc*2-1,HR=hr*2-1,one=()=>1,halves=n=>Array.from({length:n*2-1},(_,i)=>i/2),over=sums(hc,halves(hc),one),along=sums(hr,halves(hr),one),n0=C2*R,n=n0+HC*HR,P=new Float32Array(n*3),N=new Float32Array(n*3),marks=new Float32Array(n*4),mid=new Float32Array(HC*hr*3);
 // the sheet: whole rows at a time. A row that is made of one alone is copied; from afar the rows between are not drawn: only their ends, for the ribbon along the front edges
 const m=C2*3,ends=[0,m-6],lay=(from,to,whole)=>{for(let j=0;j<R;j++){const {from:a,w}=down[j],o=j*m,n=w.length;if(n===1){to.set(from.subarray(a*m,a*m+m),o);continue;}
   if(!whole&&rows[j]%1){for(const b of ends)for(let i=b;i<b+6;i++){let x=0;for(let k=0;k<n;k++)x+=w[k]*from[(a+k)*m+i];to[o+i]=x;}continue;}
   for(let k=0;k<n;k++){const x=w[k],p=(a+k)*m;if(k)for(let i=0;i<m;i++)to[o+i]+=x*from[p+i];else for(let i=0;i<m;i++)to[o+i]=x*from[p+i];}}};
 // its ways out are the reckoned ones (they look at the places round them already): copied, and halfway between for the rows between
 const face=(from,to,whole)=>{for(let j=0;j<R;j++){const v=rows[j],p=Math.floor(v)*m,o=j*m;if(!(v%1))to.set(from.subarray(p,p+m),o);else if(whole)for(let i=0;i<m;i++)to[o+i]=(from[p+i]+from[p+m+i])*.5;else for(const b of ends)for(let i=b;i<b+6;i++)to[o+i]=(from[p+i]+from[p+m+i])*.5;}};
 // the hood: first from side to side, then from its rim down; from afar every second place both ways
 const pouch=(from,to,by)=>{for(let r=0;r<hr;r++)for(let c=0;c<HC;c+=by){const {from:a,w}=over[c],o=(r*HC+c)*3;let x=0,y=0,z=0;for(let k=0;k<w.length;k++){const p=(r*hc+a+k)*3,v=w[k];x+=v*from[p];y+=v*from[p+1];z+=v*from[p+2];}mid[o]=x;mid[o+1]=y;mid[o+2]=z;}
  for(let j=0;j<HR;j+=by){const {from:a,w}=along[j],n=w.length;for(let c=0;c<HC;c+=by){const o=(n0+j*HC+c)*3;let x=0,y=0,z=0;for(let k=0;k<n;k++){const p=((a+k)*HC+c)*3,v=w[k];x+=v*mid[p];y+=v*mid[p+1];z+=v*mid[p+2];}to[o]=x;to[o+1]=y;to[o+2]=z;}}};
 // marks (index.js): way from the cloth's edge and along it stay as they are; how deep in a hollow and how much gathered come anew each time
 const blend=(L,j,c)=>{const v=rows[j],r=Math.floor(v),q=r*C2+c;return v>r?(L[q]+L[q+C2])/2:L[q];};for(let j=0;j<R;j++)for(let c=0;c<C2;c++){const o=(j*C2+c)*4;marks[o]=blend(sheet.E,j,c);marks[o+1]=blend(sheet.L,j,c);}
 for(let j=0;j<HR;j++)for(let c=0;c<HC;c++){const o=(n0+j*HC+c)*4,a=(j>>1)*hc,b=((j+1)>>1)*hc,x=c>>1,y=(c+1)>>1,D=hood.deep;marks[o]=1;marks[o+2]=(D[a+x]+D[a+y]+D[b+x]+D[b+y])/4;}
 const I=[],net=(rs,cs,at,flip)=>{for(let r=0;r<rs.length-1;r++)for(let c=0;c<cs.length-1;c++){const a=at(rs[r],cs[c]),b=at(rs[r],cs[c+1]),d=at(rs[r+1],cs[c]),e=at(rs[r+1],cs[c+1]);if(flip&&!((r+c)&1))I.push(a,e,d,a,b,e);else I.push(a,b,d,b,e,d);}},all=(m,by=1)=>Array.from({length:Math.ceil(m/by)},(_,i)=>i*by),S=(r,c)=>r*C2+c,H=(r,c)=>n0+r*HC+c;
 net(all(R),all(C2),S,true);net(all(HR),all(HC),H,false);const near=[0,I.length];net(rows.flatMap((v,j)=>v%1?[]:[j]),all(C2),S,true);net(all(HR,2),all(HC,2),H,false);const far=[near[1],I.length-near[1]];
 return {n,rows,P,N,marks,I:Uint16Array.from(I),near,far,
  // what the ribbon along its edges is laid on (ink.js)
  sheet:{C2,R2:R,P,N,from:rows.indexOf(2)},
  fill(){const whole=this.fine!==false,by=whole?1:2,{deep,tall}=sheet;lay(sheet.P,P,whole);face(sheet.N,N,whole);pouch(hood.P,P,by);pouch(hood.N,N,by);
   for(let j=0;j<R;j++){const v=rows[j],q=Math.floor(v)*C2,o=j*C2*4;if(!(v%1))for(let c=0,k=o+2;c<C2;c++,k+=4){marks[k]=deep[q+c];marks[k+1]=tall[q+c];}else if(whole)for(let c=0,k=o+2;c<C2;c++,k+=4){marks[k]=(deep[q+c]+deep[q+C2+c])*.5;marks[k+1]=(tall[q+c]+tall[q+C2+c])*.5;}}},
  // meshes that draw this net: all of it, or the few triangles of before. pixel: metres a point of the screen covers, a metre off; way: how far off she is. true: the places between were missing and are there now
  show(meshes,pixel,way){const p=pixel*way,fine=this.fine?p<FINE.near*1.08:p<FINE.near;if(fine===this.fine)return false;const more=fine&&this.fine===false;this.fine=fine;if(more)this.fill();const [a,m]=fine?near:far;for(const q of meshes){const s=q.subMeshes[0];s.indexStart=a;s.indexCount=m;s.setBoundingInfo(q.getBoundingInfo());/* (a part of a net has no bounds of its own, and what is see-through is sorted by them) */}return more;},fine:null};}
