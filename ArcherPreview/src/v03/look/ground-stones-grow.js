// How a rock is made (new look of the land, L1, 2026-12-30), by own code only: solid pieces cut out of space by planes, their edges worn to a narrow slope, one lying on another. A boulder is one piece with
// a chip or two leaning at it, an outcrop three to six beds of uneven thickness that lean the same few degrees, a slab lies flat and low. Plain numbers, no engine: the same in Node and in the page.
// A form fills x,z -.5 .. .5 and y -.32 .. 1 (what is below 0 is in the ground: every rock is sunk in, none is set down).
// Lists of triangles, three corners each; a corner: position (3), normal (3), edge (1 on a worn edge, 0 on a face), piece (which of the pieces, for a tone of its own).
import {FITTED_BOULDERS,FITTED_CRAGS} from './ground-stones-data.js';
const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
// faces and corners of the solid that lies behind all planes {n,d} (n·p <= d)
function solid(list){
 const planes=list.map(({n,d})=>{const l=Math.hypot(...n);return {n:n.map(v=>v/l),d:d/l};});
 const near=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2])<1e-4,faces=[],corners=[];
 for(const {n,d} of planes){
  // a large square on the plane, cut down by all the others
  const u=unit(cross(n,Math.abs(n[1])<.9?[0,1,0]:[1,0,0])),v=cross(n,u),c=n.map(q=>q*d);let poly=[[-9,-9],[9,-9],[9,9],[-9,9]].map(([a,b])=>add(add(c,u,a),v,b));
  for(const other of planes){if(other.n===n)continue;const next=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=dot(other.n,a)-other.d,db=dot(other.n,b)-other.d;if(da<=0)next.push(a);if(da*db<0)next.push(add(a,sub(b,a),da/(da-db)));}poly=next;if(poly.length<3)break;}
  if(poly.length<3)continue;const tidy=[];for(const p of poly)if(!tidy.length||!near(p,tidy.at(-1)))tidy.push(p);if(tidy.length>2&&near(tidy[0],tidy.at(-1)))tidy.pop();if(tidy.length<3)continue;
  const ids=tidy.map(p=>{let i=corners.findIndex(q=>near(p,q.p));if(i<0){i=corners.length;corners.push({p,faces:[]});}return i;});
  // counter-clockwise seen from outside
  const m=cross(sub(tidy[1],tidy[0]),sub(tidy[2],tidy[1]));if(dot(m,n)<0)ids.reverse();const f=faces.length;for(const i of ids)corners[i].faces.push(f);faces.push({n,ids,inner:null});
 }
 return {faces,corners};
}
/** the same solid with its edges worn to a slope of width `worn`: triangles into out */
export function cut(planes,worn,piece,out){
 const {faces,corners}=solid(planes);
 // every face drawn in from its edges
 for(const face of faces){
  const p=face.ids.map(i=>corners[i].p),k=p.length;let area=0,round=0;const mid=p.reduce((s,q)=>add(s,q,1/k),[0,0,0]);for(let i=0;i<k;i++){const a=p[i],b=p[(i+1)%k];area+=Math.hypot(...cross(sub(a,mid),sub(b,mid)))/2;round+=Math.hypot(...sub(b,a));}
  const w=Math.min(worn,area/round*.9);face.inner=p.map((q,i)=>{const a=unit(sub(p[(i+k-1)%k],q)),b=unit(sub(p[(i+1)%k],q)),s=Math.max(.35,Math.hypot(...cross(a,b)));return add(add(q,a,w/s),b,w/s);});
 }
 const put=(p,n,edge)=>out.push(p[0],p[1],p[2],n[0],n[1],n[2],edge,piece),tri=(a,b,c,na,nb,nc,e)=>{const m=cross(sub(b,a),sub(c,a)),s=add(add(na,nb),nc);if(Math.hypot(...m)<1e-9)return;if(dot(m,s)<0){put(a,na,e);put(c,nc,e);put(b,nb,e);}else{put(a,na,e);put(b,nb,e);put(c,nc,e);}};
 for(const f of faces)for(let i=1;i<f.inner.length-1;i++)tri(f.inner[0],f.inner[i],f.inner[i+1],f.n,f.n,f.n,0);
 // the worn edges between two faces, and the worn corners
 const at=(face,id)=>face.inner[face.ids.indexOf(id)];
 for(let a=0;a<faces.length;a++)for(let i=0;i<faces[a].ids.length;i++){const u=faces[a].ids[i],v=faces[a].ids[(i+1)%faces[a].ids.length],b=corners[u].faces.find(q=>q>a&&corners[v].faces.includes(q));if(b===undefined)continue;const A=faces[a],B=faces[b],p=at(A,u),q=at(A,v),r=at(B,v),s=at(B,u);tri(p,q,r,A.n,A.n,B.n,1);tri(p,r,s,A.n,B.n,B.n,1);}
 for(let i=0;i<corners.length;i++){const list=corners[i].faces;if(list.length<3)continue;const mid=unit(list.reduce((s,f)=>add(s,faces[f].n),[0,0,0])),u=unit(cross(mid,Math.abs(mid[1])<.9?[0,1,0]:[1,0,0])),v=cross(mid,u),row=list.map(f=>({f,p:at(faces[f],i)})).map(o=>({...o,a:Math.atan2(dot(sub(o.p,corners[i].p),v),dot(sub(o.p,corners[i].p),u))})).sort((a,b)=>a.a-b.a);for(let k=1;k<row.length-1;k++)tri(row[0].p,row[k].p,row[k+1].p,faces[row[0].f].n,faces[row[k].f].n,faces[row[k+1].f].n,1);}
 return out;
}
const tilt=(x,y,z)=>unit([x,y,z]);
// Weather and frost: corners and edges broken off, each a little differently, so that no rock looks cut like a gem. deep: how much of it at the most (share of the rock's size)
function roughen(planes,r,corners,edges,deep){
 const body=solid(planes),more=[],take=(n,d)=>{let over=0;for(const c of body.corners)over=Math.max(over,dot(n,c.p)-d);more.push({n,d:d+Math.max(0,over-deep*1.5)});},   // no cut goes deeper than half as much again
  shake=(n,k)=>unit(n.map(v=>v+(r()-.5)*k)),up=p=>p[1]>-.02;
 const list=body.corners.filter(c=>c.faces.length>2&&up(c.p));for(let i=0;i<corners&&list.length;i++){const c=list.splice(Math.floor(r()*list.length),1)[0],n=shake(c.faces.reduce((s,f)=>add(s,body.faces[f].n),[0,0,0]).map(v=>v/c.faces.length),.7);take(n,dot(n,c.p)-deep*(.45+.9*r()));}
 const rims=[];body.faces.forEach((f,a)=>f.ids.forEach((u,i)=>{const v=f.ids[(i+1)%f.ids.length],b=body.corners[u].faces.find(q=>q>a&&body.corners[v].faces.includes(q));if(b!==undefined&&up(body.corners[u].p)&&up(body.corners[v].p))rims.push([a,b,u,v]);}));
 for(let i=0;i<edges&&rims.length;i++){const [a,b,u,v]=rims.splice(Math.floor(r()*rims.length),1)[0],p=body.corners[u].p,q=body.corners[v].p,t=.25+.5*r(),n=shake(add(body.faces[a].n,body.faces[b].n,.6+.8*r()),.55);take(n,dot(n,add(p,sub(q,p),t))-deep*(.15+.45*r()));}
 return [...planes,...more];
}
const chips=(r,out,piece,count,ring=.42)=>{for(let k=0;k<count;k++){const a=r()*6.283,s=.09+.10*r(),c=[Math.cos(a)*ring,0,Math.sin(a)*ring],t=r()*6.28,p=[];for(let i=0;i<6;i++){const b=t+(i+(r()-.5)*.6)/6*6.283,n=tilt(Math.cos(b),.25+.5*r(),Math.sin(b));p.push({n,d:s*(.8+.4*r())+dot(n,c)});}const top=tilt((r()-.5)*.9,1,(r()-.5)*.9);p.push({n:top,d:s*(.8+.6*r())+dot(top,c)},{n:[0,-1,0],d:.2});cut(p,.020,piece+k,out);}};
// A spike's point does not last: frost takes it off, slantwise. The same cut at every level of detail.
function blunt(planes,i){const r=random((i+5)*6151),{corners}=solid(planes);let top=null,low=1e9;for(const c of corners){if(!top||c.p[1]>top[1])top=c.p;low=Math.min(low,c.p[1]);}if(!top)return planes;const n=unit([(r()-.5)*.9,1,(r()-.5)*.9]);return [...planes,{n,d:dot(n,top)-(top[1]-Math.max(0,low))*(.10+.10*r())}];}
// the old rock's own surface in planes, and what has come off it lying at its foot
function* fitted(pieces,r,far,worn,corners,edges,deep){
 const out=[],many=pieces.length>1;if(far>1&&many)return spikes(pieces);
 for(let i=0;i<pieces.length;i++){let planes=pieces[i].map(([x,y,z,d])=>{const l=Math.hypot(x,y,z);return {n:[x/l,y/l,z/l],d:d/l};});if(many)planes=blunt(planes,i);cut(far?planes:roughen(planes,r,corners,edges,deep),far>1||far&&many?0:far?worn*.7:worn*(.7+.6*r()),i,out);yield;}
 if(!far)chips(r,out,pieces.length,1+Math.floor(r()*3));return out;}
// far off: the two pieces that make its outline, no worn edges
function spikes(pieces){const out=[],own=pieces.map((list,i)=>{const planes=blunt(list.map(([x,y,z,d])=>({n:[x,y,z],d})),i);return {planes,i,high:Math.max(...solid(planes).corners.map(c=>c.p[1]+.4*Math.hypot(c.p[0],c.p[2])))};}).sort((a,b)=>b.high-a.high).slice(0,2);for(const {planes,i} of own)cut(planes,0,i,out);return out;}
// The free forms: `r` makes the shape, the same at every level of detail; `q` what is only seen near by.
function boulder(r,q,far){
 const planes=[],sides=8,turn=r()*6.28,out=[];
 for(let i=0;i<sides;i++){const a=turn+(i+(r()-.5)*.55)/sides*6.283,lean=.10+.42*r();planes.push({n:tilt(Math.cos(a),lean,Math.sin(a)),d:.43+.07*r()});}
 // the shoulders, and a top that leans one way
 for(let i=0;i<4;i++){const a=turn+1.1+(i+(r()-.5)*.6)/4*6.283;planes.push({n:tilt(Math.cos(a)*.8,.9+.5*r(),Math.sin(a)*.8),d:.60+.13*r()});}
 planes.push({n:tilt((r()-.5)*.55,1,(r()-.5)*.55),d:.80+.12*r()},{n:[0,-1,0],d:.32});cut(far?planes:roughen(planes,q,8,7,.034),far>1?0:far?.018:.022,0,out);
 if(!far)chips(q,out,1,1+Math.floor(q()*2));
 return out;
}
function beds(r,q,far,low){
 // Beds of stone: all lean the same way, thick and thin in no order, the upper ones drawn back, one or another pushed out over the one below; the whole leans as the hill once threw it. Above, the frost has
 // taken more: the top is the smallest piece and slants.
 const count=low?2:3+Math.floor(r()*2),lean=r()*6.283,dip=.14+.20*r(),up=tilt(Math.cos(lean)*dip,1,Math.sin(lean)*dip),out=[],turn=r()*6.283,parts=[],solids=[];let y=-.32,cx=0,cz=0;
 for(let i=0;i<count;i++)parts.push((.35+r())*(1-.35*i/count));const sum=parts.reduce((a,b)=>a+b,0),height=low?.72:1.24;
 for(let i=0;i<count;i++){
  const last=i===count-1,h=parts[i]/sum*height,t=i/Math.max(1,count-1),size=(low?.49:.48)*(1-(low?.25:.52)*t*(.65+.6*r())),sides=7,p=[];cx+=(r()-.5)*.17;cz+=(r()-.5)*.17;const mid=[cx,y+h*.4,cz],long=1+.35*r(),axis=turn+i*.35;
  // walls that lean back, seldom one that hangs over; longer one way than the other
  for(let k=0;k<sides;k++){const a=axis+(k+(r()-.5)*.75)/sides*6.283,n=tilt(Math.cos(a),.06+.55*r()*r()+(low?0:.12*t),Math.sin(a)),wide=size*(.80+.30*r())*(Math.abs(Math.cos(a-axis))*.5*(long-1)+1)/long*1.08;p.push({n,d:wide+dot(n,mid)});}
  // corners broken off: always at the top, where the weather gets at them
  for(let k=0;k<2;k++){const a=r()*6.283,n=tilt(Math.cos(a),.7+.9*r(),Math.sin(a));p.push({n,d:size*(.62+.24*r())+dot(n,[cx,y+h*(.55+.2*r()),cz])});}
  const cap=last&&!low?tilt(up[0]+(r()-.5)*.55,1,up[2]+(r()-.5)*.55):up;p.push({n:cap,d:dot(cap,[cx,y+h,cz])},{n:up.map(v=>-v),d:-dot(up,[cx,y-.06,cz])});solids.push({p,y,h,size,cx,cz});y+=h*.97;
 }
 if(far>1){
  // a few pixels high: one block with its slopes
  const a=solids[0],b=solids.at(-1),p=[];for(let k=0;k<5;k++){const w=turn+k/5*6.283,run=(a.size-b.size)*.8,n=tilt(Math.cos(w),run/Math.max(.3,b.y-a.y),Math.sin(w));p.push({n,d:a.size*.92+dot(n,[(a.cx+b.cx)/2,a.y+a.h*.5,(a.cz+b.cz)/2])});}
  p.push({n:up,d:dot(up,[b.cx,b.y+b.h*.92,b.cz])},{n:[0,-1,0],d:.32});cut(p,0,0,out);return out;
 }
 solids.forEach(({p},i)=>cut(far?p:roughen(p,q,1,1,.020),far?0:.018,i,out));return out;
}
export const FORMS=Object.freeze([['old',0],['old',1],['old',2],['old',3],['crag',0],['crag',1],['boulder',29],['slab',17],['beds',3],['beds',21],['beds',38],['beds',77]]);
/** from this form on: the great rocks, in the order of ground-rocks.js */
export const GREAT_FORM=FORMS.length;
export const OLD_BOULDERS=[0,1,2,3],OLD_CRAGS=[4,5],BOULDERS=[0,1,2,3,6],SLABS=[7],BEDS=[8,9,10,11];
// How a level of detail is taken: 0 near (corners and edges broken off, chips at the foot), 1 the same rock with fewer pieces, 2 what is a few pixels high.
const FIT={old:[.020,9,7,.030],crag:[.013,0,1,.034]};
function* form([kind,seed],level){const r=random((seed+3)*7919);return kind==='old'?yield* fitted([FITTED_BOULDERS[seed][0]],r,level,...FIT.old):kind==='crag'?yield* fitted(FITTED_CRAGS[seed],r,level,...FIT.crag):kind==='boulder'?boulder(r,random(seed*31+7),level):beds(r,random(seed*31+7),level,kind==='slab');}
/** All forms of all three levels, one behind the other, for one small picture the vertex shader reads: rgba floats, two texels a corner (position and edge, normal and piece). A generator: every yield is a
 *  good place to let a frame through. Returns {data,width,height,levels:[{first,corners}]}: form f of a level begins at corner first+f*corners. great (ground-rocks.js readGreat): three more levels behind them. */
export function* stoneTable(width=2048,great=null){
 const lists=[],levels=[];let total=0;
 for(let level=0;level<3;level++){const row=[];for(const f of FORMS){row.push(yield* form(f,level));yield level;}const corners=Math.max(...row.map(l=>l.length/8));levels.push({first:total,corners,triangles:row.map(l=>l.length/24)});lists.push(row);total+=corners*FORMS.length;}
 if(great)for(let level=0;level<great[0].length;level++){const row=great.map(f=>f[level]),corners=Math.max(...row.map(l=>l.length/8));levels.push({first:total,corners,triangles:row.map(l=>l.length/24)});lists.push(row);total+=corners*row.length;}
 yield 'great';const height=Math.ceil(total*2/width),data=new Float32Array(width*height*4);
 for(let level=0;level<lists.length;level++)for(let f=0;f<lists[level].length;f++){const list=lists[level][f],at=(levels[level].first+f*levels[level].corners)*8;for(let i=0;i<list.length;i+=8){const o=at+i;data[o]=list[i];data[o+1]=list[i+1];data[o+2]=list[i+2];data[o+3]=list[i+6];data[o+4]=list[i+3];data[o+5]=list[i+4];data[o+6]=list[i+5];data[o+7]=list[i+7];}yield 'forms';}
 return {data,width,height,levels};
}
export function growTable(great=null){const steps=stoneTable(2048,great);let r;do r=steps.next();while(!r.done);return r.value;}
