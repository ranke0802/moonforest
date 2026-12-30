// Where the water is, worked out once per map from the ground itself (0.4, 2026-12-30). No engine in here: numbers only, so that the tests can read it.
//
// A stretch of water is a ribbon (the stream) or a round sheet (a pool), and a small picture of it:
//   red    how deep it is, 0..DEEPEST metres (0: the ground comes out of the water)
//   green  how far to the next thing the water meets (bank, stone), 0..NEAR metres: there, and only there, foam lies
//   blue, alpha   which way it flows (world x and z, -1..1)
// The ribbon is as wide as the ground lets it be: its edge lies a little inside the bank, so the bank itself cuts the water and no sheet hangs over the bed.
export const DEEPEST=.64,NEAR=.8;
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export function hash(n){let h=Math.imul((n|0)+0x9e37,374761393);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
// A soft random line along the stream: one value a metre, no repeat that could be seen.
export function wander(s,seed,cell=6){const x=s/cell,i=Math.floor(x),f=smooth(x-i),a=hash(i*7+seed*131),b=hash(i*7+7+seed*131);return (a+(b-a)*f)*2-1;}

// The middle of the stream every `step` metres, with its direction. points: [[x,z],…] a smooth curve already; level(share) in metres.
export function streamLine(points,{step=.5,level}){
 const out=[],n=points.length,at=i=>points[clamp(i,0,n-1)];let run=0,left=0;
 for(let i=0;i<n-1;i++){
  const p0=at(i-1),p1=at(i),p2=at(i+1),p3=at(i+2),long=Math.hypot(p2[0]-p1[0],p2[1]-p1[1]);let d=left;
  for(;d<long;d+=step){
   const t=d/long,t2=t*t,t3=t2*t,c=k=>.5*(2*p1[k]+(p2[k]-p0[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(3*p1[k]-p0[k]-3*p2[k]+p3[k])*t3),e=k=>.5*((p2[k]-p0[k])+2*(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t+3*(3*p1[k]-p0[k]-3*p2[k]+p3[k])*t2);
   const dx=e(0),dz=e(1),l=Math.hypot(dx,dz)||1;out.push({x:c(0),z:c(1),tx:dx/l,tz:dz/l,s:run+d,y:level((i+t)/(n-1))});
  }
  left=d-long;run+=long;
 }
 return out;
}
// How far the water reaches to the left and right of the middle (metres) before the ground comes out of it; 0: the stream runs under the ground here.
export function reachOf(row,heightAt,{least=.12,most=5.2,step=.08}={}){
 if(row.y-heightAt(row.x,row.z)<least)return [0,0];
 const find=side=>{let last=0;for(let r=step;r<=most;r+=step){if(heightAt(row.x-row.tz*r*side,row.z+row.tx*r*side)>=row.y)return last+step*.5;last=r;}return most;};
 return [find(-1),find(1)];
}
// The runs of rows that have water, and their widths smoothed along the stream.
export function wetRuns(rows,heightAt,{least=8,margin=.3}={}){
 const reach=rows.map(r=>reachOf(r,heightAt)),runs=[];let from=-1;
 for(let i=0;i<=rows.length;i++){const wet=i<rows.length&&reach[i][0]>0;if(wet&&from<0)from=i;else if(!wet&&from>=0){if(i-from>=least)runs.push([from,i]);from=-1;}}
 const wide=(i,k,[a,b])=>{let most=0;for(let j=Math.max(a,i-3);j<=Math.min(b-1,i+3);j++)most=Math.max(most,reach[j][k]);return most+margin;};
 return runs.map(([a,b])=>({from:a,to:b,rows:rows.slice(a,b).map((r,i)=>({...r,shore:reach[a+i],wide:[wide(a+i,0,[a,b]),wide(a+i,1,[a,b])]}))}));
}
// The widths of a run are taken twice through a gentle mean, never narrower than the water.
export function calm(run,times=2){
 for(let k=0;k<times;k++)for(const side of [0,1]){const w=run.rows.map(r=>r.wide[side]);run.rows.forEach((r,i)=>{r.wide[side]=Math.max(r.shore[side]+.22,(w[Math.max(0,i-2)]+w[Math.max(0,i-1)]*2+w[i]*3+w[Math.min(w.length-1,i+1)]*2+w[Math.min(w.length-1,i+2)])/9);});}
 return run;
}

// ---- the small picture of a ribbon. stones: [{x,z,r}] as wide as they are at the water's level.
const byte=v=>v<=0?0:v>=1?255:(v*255+.5)|0;
// 64 x 64 soft random numbers, -1..1, for the unevenness of the edge.
const RAG=(()=>{const n=64,out=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const v=(a,b)=>hash(((a+16)%16)*31+((b+16)%16)*977),px=x/4,py=y/4,ix=Math.floor(px),iy=Math.floor(py),u=smooth(px-ix),w=smooth(py-iy),p=v(ix,iy)*(1-u)+v(ix+1,iy)*u,q=v(ix,iy+1)*(1-u)+v(ix+1,iy+1)*u;out[y*n+x]=(p+(q-p)*w)*2-1;}return out;})();
// Whatever takes longer than a few milliseconds is written in steps (a function*), so that a map's arrival never stands still (water-part.js takes them in slices). Without a slicer: all at once. The work of a row is a plain function of its own: the engine does not make a long loop inside a function* fast.
export const atOnce=steps=>{let r;do r=steps.next();while(!r.done);return r.value;};
export const paintRibbon=(run,heightAt,how)=>atOnce(ribbonSteps(run,heightAt,how));
export function* ribbonSteps(run,heightAt,{across=48,along=null,stones=[],speed=1}={}){
 const rows=run.rows,long=rows.at(-1).s-rows[0].s,tall=along??Math.min(2048,Math.max(32,Math.ceil(long/.13/4)*4)),out=new Uint8Array(across*tall*4),step=long/(rows.length-1);
 // The stones by the row they lie nearest to, so that every texel asks only a few.
 const cells=new Map();for(const stone of stones){let best=0,far=Infinity;for(let i=0;i<rows.length;i++){const d=(rows[i].x-stone.x)**2+(rows[i].z-stone.z)**2;if(d<far){far=d;best=i;}}if(far>36)continue;for(let c=Math.floor((best-stone.r*7/step-3)/8);c<=Math.floor((best+stone.r*7/step+3)/8);c++){if(!cells.has(c))cells.set(c,[]);cells.get(c).push(stone);}}
 // The ground under every second row, asked once; between the rows and along the stream it is the mean of its neighbourhood.
 const half=(tall>>1)+2,bed=new Float32Array(half*across),even=new Float32Array(half*across);
 const bedRow=j=>{
  const f=Math.min(1,j*2/(tall-1))*(rows.length-1),i=Math.min(rows.length-2,Math.floor(f)),t=f-i,a=rows[i],b=rows[i+1],x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,tx=a.tx+(b.tx-a.tx)*t,tz=a.tz+(b.tz-a.tz)*t,l=Math.sqrt(tx*tx+tz*tz)||1,left=a.wide[0]+(b.wide[0]-a.wide[0])*t,right=a.wide[1]+(b.wide[1]-a.wide[1])*t;
  for(let k=0;k<across;k++){const r=-left+(left+right)*k/(across-1);bed[j*across+k]=heightAt(x-tz/l*r,z+tx/l*r);}
 };
 for(let j=0;j<half;j++){bedRow(j);if(j%16===15)yield;}
 const evenRow=j=>{const u=Math.max(0,j-1)*across,v=Math.min(half-1,j+1)*across,w=Math.max(0,j-2)*across,q=Math.min(half-1,j+2)*across,m=j*across;for(let k=0;k<across;k++)even[m+k]=.4*bed[m+k]+.2*(bed[u+k]+bed[v+k])+.1*(bed[w+k]+bed[q+k]);};
 for(let j=0;j<half;j++)evenRow(j);
 yield;
 const paintRow=j=>{
  const f=j/(tall-1)*(rows.length-1),i=Math.min(rows.length-2,Math.floor(f)),t=f-i,a=rows[i],b=rows[i+1],mix=(u,v)=>u+(v-u)*t,x=mix(a.x,b.x),z=mix(a.z,b.z),y=mix(a.y,b.y),s=mix(a.s,b.s),low=(j>>1)*across,next=j&1?low+across:low;let tx=mix(a.tx,b.tx),tz=mix(a.tz,b.tz);const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;
  const left=mix(a.wide[0],b.wide[0]),right=mix(a.wide[1],b.wide[1]),shore=[mix(a.shore[0],b.shore[0]),mix(a.shore[1],b.shore[1])],near=cells.get(Math.floor(i/8))??[];
  const ends=Math.min(s-rows[0].s,rows.at(-1).s-s);
  for(let k=0;k<across;k++){
   const r=-left+(left+right)*k/(across-1),px=x-tz*r,pz=z+tx*r,edge=r<0?shore[0]:shore[1],in_=edge-Math.abs(r);
   // A shoreline of its own, not the straight edges of the ground's triangles: a centimetre more or less of water, and the ground's height as a mean of its neighbourhood.
   const ragged=.012*RAG[((s+r*1.9)*1.8&63)*64+((r*1.3-s*.4)*1.8&63)]+.008*RAG[((s*1.7-r*2.3)*4.3&63)*64+((r*2.9)*2&63)];
   let deep=y-(even[low+k]+even[next+k])*.5+ragged,meet=Math.min(Math.max(0,in_)*.82,Math.max(0,deep)*2.4),fx=tx,fz=tz,go=speed*(.25+.75*Math.sqrt(clamp(in_/1.3)));
   for(let q=0;q<near.length;q++){
    const o=near[q],dx=px-o.x,dz=pz-o.z,d=Math.hypot(dx,dz),R=o.r;if(d>R*7+NEAR)continue;
    meet=Math.min(meet,Math.max(0,d-R));
    if(d<R*6&&d>1e-4){
     // Round a stone the water parts and closes again (flow round a pillar); in its lee it is slow, and two seams of foam run off its shoulders.
     const al=(dx*tx+dz*tz)/d,ac=(-dx*tz+dz*tx)/d,k2=Math.min(1,(R/Math.max(d,R))**2),c2=(2*al*al-1)*k2,s2=2*al*ac*k2;fx+=-c2*tx+s2*tz;fz+=-c2*tz-s2*tx;
     const down=dx*tx+dz*tz,side=Math.abs(-dx*tz+dz*tx);
     if(down>0){const len=R*4.6,share=down/len;if(share<1){const seam=R*(1-.62*share);meet=Math.min(meet,Math.abs(side-seam)+share*.17+.015);if(side<seam)go*=.42+.58*share;}}
    }
    if(d<R)go=0;
   }
   // The two ends of a run fade: a spring, a reed bed.
   if(ends<1.2)deep*=smooth(ends/1.2);
   const fl=Math.hypot(fx,fz)||1,sp=go*Math.min(1.35,fl)/1.35,o=(j*across+k)*4;
   out[o]=byte(deep/DEEPEST);out[o+1]=byte(meet/NEAR);out[o+2]=byte(.5+.5*fx/fl*sp);out[o+3]=byte(.5+.5*fz/fl*sp);
  }
 };
 for(let j=0;j<tall;j++){paintRow(j);if(j%8===7)yield;}
 return {width:across,height:tall,data:out};
}
// The ribbon itself: `cols` posts across, one row every `every` rows of the line. The posts stand closer at the banks, where the water ends.
export function ribbonMesh(run,{cols=9,every=2}={}){
 const rows=run.rows,pick=[];for(let i=0;i<rows.length;i+=every)pick.push(i);if(pick.at(-1)!==rows.length-1)pick.push(rows.length-1);
 const positions=new Float32Array(pick.length*cols*3),uvs=new Float32Array(pick.length*cols*2),indices=new Uint32Array((pick.length-1)*(cols-1)*6),along=new Float32Array(pick.length);
 pick.forEach((at,j)=>{const r=rows[at],v=at/(rows.length-1);along[j]=r.s;for(let c=0;c<cols;c++){const u=c/(cols-1),d=-r.wide[0]+(r.wide[0]+r.wide[1])*u,o=(j*cols+c);positions[o*3]=r.x-r.tz*d;positions[o*3+1]=r.y;positions[o*3+2]=r.z+r.tx*d;uvs[o*2]=u;uvs[o*2+1]=v;}});
 let w=0;for(let j=0;j<pick.length-1;j++)for(let c=0;c<cols-1;c++){const a=j*cols+c,b=a+cols;indices[w++]=a;indices[w++]=b;indices[w++]=b+1;indices[w++]=a;indices[w++]=b+1;indices[w++]=a+1;}
 return {positions,uvs,indices,along,rowTriangles:(cols-1)*2,cols};
}
// The water's height near a place, and how deep it is there; null where there is none. For steps, rain and the mirror.
export function streamFinder(runs,heightAt){
 const list=runs.flatMap(run=>run.rows),cell=4,grid=new Map();
 list.forEach((r,i)=>{for(let cx=Math.floor((r.x-6)/cell);cx<=Math.floor((r.x+6)/cell);cx++)for(let cz=Math.floor((r.z-6)/cell);cz<=Math.floor((r.z+6)/cell);cz++){const k=(cx+512)*1024+cz+512;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(i);}});
 const found={y:0,deep:0,off:0,row:null},at=(x,z)=>grid.get((Math.floor(x/cell)+512)*1024+Math.floor(z/cell)+512);
 const find=(x,z)=>{const near=at(x,z);if(!near)return null;let best=null,far=1e9;for(let i=0;i<near.length;i++){const r=list[near[i]],d=(r.x-x)**2+(r.z-z)**2;if(d<far){far=d;best=r;}}
  const side=(x-best.x)*-best.tz+(z-best.z)*best.tx,edge=side<0?best.wide[0]:best.wide[1];if(Math.abs(side)>edge)return null;found.y=best.y;found.deep=best.y-heightAt(x,z);found.off=Math.abs(side);found.row=best;return found.deep>0?found:null;};
 // Is there water within some four metres?
 find.close=(x,z)=>at(x,z)!==undefined;return find;
}
/** The same for a thread of water over open ground (points: [x,z,half its width]): a film of two centimetres. */
export function threadFinder(points,heightAt,film=.02){
 const found={y:0,deep:film,off:0,row:null},near=(x,z)=>{let best=1e9;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)),d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)-(a[2]+(b[2]-a[2])*t);if(d<best)best=d;}return best;};
 const find=(x,z)=>{const d=near(x,z);if(d>0)return null;found.y=heightAt(x,z)+film;found.off=-d;return found;};find.close=(x,z)=>near(x,z)<3;return find;
}

// ---- still water: pools as round sheets, all of a map in one body, their small pictures side by side in one.
// pools: [{x,z,rx,rz,height}]; rocks: [{x,z,r}] what stands in them; feet: [{x,z}] where a fall comes down (the water runs away from there).
export const poolSheet=(pools,heightAt,how)=>atOnce(poolSteps(pools,heightAt,how));
export function* poolSteps(pools,heightAt,{cell=.25,deepest=1.2,near=NEAR,rocks=[],feet=[],segments=56}={}){
 // the boxes, laid one beside the other in rows of at most 512
 const boxes=[];let px=0,py=0,row=0,wide=0;for(const p of pools){const w=Math.ceil(p.rx*2.36/cell),h=Math.ceil(p.rz*2.36/cell);if(px+w>512){px=0;py+=row;row=0;}boxes.push({p,u:px,v:py,w,h,x:p.x-w*cell/2,z:p.z-h*cell/2});px+=w;wide=Math.max(wide,px);row=Math.max(row,h);}
 const W=Math.ceil(wide/4)*4,H=Math.ceil((py+row)/4)*4,data=new Uint8Array(W*H*4),positions=[],uvs=[],indices=[],points=[];
 for(const b of boxes){
  const {p,w,h}=b,deep=new Float32Array(w*h),far=new Float32Array(w*h);
  const deepRow=j=>{for(let i=0;i<w;i++){const x=b.x+(i+.5)*cell,z=b.z+(j+.5)*cell,k=j*w+i;deep[k]=p.height-heightAt(x,z);far[k]=deep[k]>0?1e3:0;}};
  for(let j=0;j<h;j++){deepRow(j);if(j%8===7)yield;}
  for(const o of rocks)if(Math.abs(o.x-p.x)<p.rx*1.2+o.r&&Math.abs(o.z-p.z)<p.rz*1.2+o.r)for(let j=Math.max(0,Math.floor((o.z-o.r-near-b.z)/cell));j<Math.min(h,(o.z+o.r+near-b.z)/cell);j++)for(let i=Math.max(0,Math.floor((o.x-o.r-near-b.x)/cell));i<Math.min(w,(o.x+o.r+near-b.x)/cell);i++){const k=j*w+i,d=Math.max(0,Math.hypot(b.x+(i+.5)*cell-o.x,b.z+(j+.5)*cell-o.z)-o.r);if(d<far[k])far[k]=d;}
  // metres to the shore: two sweeps over the picture
  const a=cell,c=cell*1.4142,at=(i,j)=>i<0||j<0||i>=w||j>=h?0:far[j*w+i];
  const down=j=>{for(let i=0;i<w;i++){const k=j*w+i;far[k]=Math.min(far[k],at(i-1,j)+a,at(i,j-1)+a,at(i-1,j-1)+c,at(i+1,j-1)+c);}},up=j=>{for(let i=w-1;i>=0;i--){const k=j*w+i;far[k]=Math.min(far[k],at(i+1,j)+a,at(i,j+1)+a,at(i+1,j+1)+c,at(i-1,j+1)+c);}};
  for(let j=0;j<h;j++){down(j);if(j%32===31)yield;}for(let j=h-1;j>=0;j--){up(j);if(j%32===0)yield;}
  const paintRow=j=>{for(let i=0;i<w;i++){
   const x=b.x+(i+.5)*cell,z=b.z+(j+.5)*cell,k=j*w+i,o=((b.v+j)*W+b.u+i)*4;let fx=0,fz=0;for(const f of feet){const dx=x-f.x,dz=z-f.z,d=Math.hypot(dx,dz);if(d<7&&Math.abs((f.y??p.height)-p.height)<.4){const q=Math.max(0,1-d/7)/Math.max(.4,d);fx+=dx*q;fz+=dz*q;}}
   data[o]=byte(deep[k]/deepest);data[o+1]=byte(far[k]/near);data[o+2]=byte(.5+.5*clamp(fx,-1,1));data[o+3]=byte(.5+.5*clamp(fz,-1,1));
  }};
  for(let j=0;j<h;j++){paintRow(j);if(j%16===15)yield;}
  // the sheet: as far as the ground lies lower than the water, and a hand farther, so that the rock itself cuts it
  const first=positions.length/3,put=(x,z)=>{positions.push(x,p.height,z);uvs.push((b.u+(x-b.x)/cell)/W,(b.v+(z-b.z)/cell)/H);};put(p.x,p.z);yield;
  for(let k=0;k<=segments;k++){if(k%16===15)yield;const q=k/segments*Math.PI*2,c1=Math.cos(q)*p.rx,s1=Math.sin(q)*p.rz;let r=1.16;for(;r>.5;r-=.02)if(heightAt(p.x+c1*r,p.z+s1*r)<p.height)break;r=Math.min(1.17,r+.03);put(p.x+c1*r,p.z+s1*r);if(k)indices.push(first,first+k+1,first+k);if(k%4===0)for(const f of [.35,.7,.95])if(heightAt(p.x+c1*f,p.z+s1*f)<p.height)points.push({x:p.x+c1*f,y:p.height,z:p.z+s1*f});}
 }
 return {width:W,height:H,data,positions,uvs,indices,points,deepest,near};
}
// ---- falling water: a band down its rows [x,y,z,width]; its u is 10 + across, its v metres on the way.
export function fallBand(rows,yaw,sheet){
 const dx=Math.cos(yaw),dz=-Math.sin(yaw);let run=0,last=null;const cols=5;
 for(const [x,y,z,w] of rows){if(last)run+=Math.hypot(x-last[0],y-last[1],z-last[2]);last=[x,y,z];const first=sheet.positions.length/3;
  for(let c=0;c<cols;c++){const u=c/(cols-1),q=(u-.5)*w*1.08,sag=.05*w*(1-4*(u-.5)*(u-.5));sheet.positions.push(x+dx*q,y+sag,z+dz*q);sheet.uvs.push(10+u,run);}
  if(run>0)for(let c=0;c<cols-1;c++){const a=first-cols+c,b=first+c;sheet.indices.push(a,b,b+1,a,b+1,a+1);}}
 return run;
}

// ---- the moving skin: one tile, made once. red, green: its slope; blue: its height; alpha: the web of light on a shallow bed.
export function skinTile(size=128){
 const h=new Float32Array(size*size),out=new Uint8Array(size*size*4),lattice=(cells,seed)=>{const g=new Float32Array(cells*cells*2);for(let i=0;i<cells*cells;i++){const q=hash(i*57+seed*104729)*6.2831853;g[i*2]=Math.cos(q);g[i*2+1]=Math.sin(q);}return g;};
 const grain=(x,y,cells,g)=>{const px=(x/size%1+1)%1*cells,py=(y/size%1+1)%1*cells,ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy,u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10),x1=(ix+1)%cells,y1=(iy+1)%cells,a=(iy*cells+ix)*2,b=(iy*cells+x1)*2,c=(y1*cells+ix)*2,d=(y1*cells+x1)*2;
  const m=g[a]*fx+g[a+1]*fy,n=g[b]*(fx-1)+g[b+1]*fy,o=g[c]*fx+g[c+1]*(fy-1),p=g[d]*(fx-1)+g[d+1]*(fy-1),q=m+(n-m)*u;return q+(o+(p-o)*u-q)*v;};
 const cells=6,px=new Float32Array(cells*cells),py=new Float32Array(cells*cells);for(let b=0;b<cells;b++)for(let a=0;a<cells;a++){px[b*cells+a]=a+.5+(hash(a*31+b*17+5)-.5)*.86;py[b*cells+a]=b+.5+(hash(a*13+b*41+9)-.5)*.86;}
 const w1=lattice(3,31),w2=lattice(3,37),a1=lattice(4,11),a2=lattice(7,23),a3=lattice(15,41),web=new Float32Array(size*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const wx=x+grain(x,y,3,w1)*size*.09,wy=y+grain(x,y,3,w2)*size*.09;h[y*size+x]=grain(wx,wy,4,a1)+.42*grain(wx,wy,7,a2)+.10*grain(wx,wy,15,a3);
  // The web: how much nearer the nearest cell is than the second one.
  const cx=wx/size*cells,cy=wy/size*cells,ix=Math.floor(cx),iy=Math.floor(cy);let a=1e9,b=1e9;
  for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const k=((iy+j+cells)%cells)*cells+(ix+i+cells)%cells,dx=px[k]%1+ix+i-cx,dy=py[k]%1+iy+j-cy,d=dx*dx+dy*dy;if(d<a){b=a;a=d;}else if(d<b)b=d;}
  web[y*size+x]=1-clamp((Math.sqrt(b)-Math.sqrt(a))*2.1);
 }
 for(let y=0;y<size;y++){const up=((y+size-1)%size)*size,down=((y+1)%size)*size,row=y*size;for(let x=0;x<size;x++){const l=(x+size-1)%size,r=(x+1)%size,i=(row+x)*4,k=size/128*2.6;out[i]=byte(.5+(h[row+l]-h[row+r])*k);out[i+1]=byte(.5+(h[up+x]-h[down+x])*k);out[i+2]=byte(.5+h[row+x]*.8);out[i+3]=byte(web[row+x]);}}
 return out;
}
