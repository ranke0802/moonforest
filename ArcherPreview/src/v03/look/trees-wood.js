// The wood of a tree as one skin. Stem, limbs and twigs are chains (an axis and its thickness, grown in trees-bones.js); a limb does not end in the stem, its skin lies down on it:
// its first ring of points is hidden under the stem's own surface, the second lies on it with the stem's way, shade and bark, the next ones on the smooth sum of both bodies, so the crotch is filled, a soft
// swelling runs round the fork and no edge, line or change of tone is seen where they meet. The stem and what goes on from it to the top is a single chain.
// All patches are worked out once (scripts/look-trees/bake.mjs).
import {TAU,add,between,bezier,clamp,cross,dot,len,mix,smooth,unit} from './trees-math.js';
const {sin,cos,sqrt,abs,min,max,PI,floor,exp,pow,atan2}=Math;
// Metres of bark that the painted cell shows from side to side and from its foot to its top; on thin limbs it is finer (barkOf).
export const BARK_WIDE=.64,BARK_HIGH=.92;
export const barkOf=r=>clamp(sqrt(.17/max(.01,r)),1,1.9);

export class Chain{
 constructor(P,R,{level=1,parent=null,from=0,blend=0}={}){
  const n=P.length-1,S=new Float64Array(n+1),T=[],N=[],B=[];for(let k=1;k<=n;k++)S[k]=S[k-1]+len(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1],P[k][2]-P[k-1][2]);
  for(let k=0;k<=n;k++)T.push(unit(add(P[min(n,k+1)],P[max(0,k-1)],-1)));
  let v=abs(T[0][1])<.95?unit(cross([0,1,0],T[0])):[1,0,0];for(let k=0;k<=n;k++){v=unit(add(v,T[k],-dot(v,T[k])));N.push(v);B.push(cross(T[k],v));}
  Object.assign(this,{n,P,R,S,T,N,B,level,parent,from,blend,length:S[n],start:0,around:0});this.box();
 }
 box(){let x=0,y=0,z=0;for(const p of this.P){x+=p[0];y+=p[1];z+=p[2];}const m=this.P.length;this.mid=[x/m,y/m,z/m];this.ball=0;this.P.forEach((p,i)=>{this.ball=max(this.ball,len(p[0]-this.mid[0],p[1]-this.mid[1],p[2]-this.mid[2])+this.R[i]);});}
 /** What is there s metres along: place, way, two sides, thickness. */
 at(s){const S=this.S;let k=0;s=clamp(s,0,this.length);while(k<this.n-1&&S[k+1]<s)k++;const f=(s-S[k])/((S[k+1]-S[k])||1);return {p:between(this.P[k],this.P[k+1],f),t:unit(between(this.T[k],this.T[k+1],f)),n:unit(between(this.N[k],this.N[k+1],f)),b:unit(between(this.B[k],this.B[k+1],f)),r:mix(this.R[k],this.R[k+1],f)};}
 /** The nearest place on the axis: how far along, how far away, how thick there; d is the distance to the skin. */
 near(p){let best=1e9,bs=0,bl=0,br=0,from=0,to=this.n;
  // a long one is looked through in steps first, then only where it comes nearest
  if(this.n>20){let m=1e9,at=0;for(let k=0;k<=this.n;k+=4){const a=this.P[k],x=p[0]-a[0],y=p[1]-a[1],z=p[2]-a[2],q=x*x+y*y+z*z;if(q<m){m=q;at=k;}}from=max(0,at-6);to=min(this.n,at+6);}
  for(let k=from;k<to;k++){const a=this.P[k],b=this.P[k+1],x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],q=x*x+y*y+z*z||1e-9,f=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y+(p[2]-a[2])*z)/q),l=len(p[0]-a[0]-x*f,p[1]-a[1]-y*f,p[2]-a[2]-z*f),r=mix(this.R[k],this.R[k+1],f),d=l-r;if(d<best){best=d;bs=mix(this.S[k],this.S[k+1],f);bl=l;br=r;}}return {s:bs,l:bl,r:br,d:best};}
 dist(p){const m=this.mid,far=len(p[0]-m[0],p[1]-m[1],p[2]-m[2])-this.ball;return far>1.2?far:this.near(p).d;}
}
/** Where the rings of a piece stand that has grown shoot by shoot (trees-shoots.js): one on every node, one right behind it where the wood has become thinner; between them it is straight and needs none. The nodes take the even places:
 *  they are what is left when every second ring is drawn (trees-draw.js), so the way a limb goes is the same at any distance. from: where the first of them begins; most: pieces of four rings. Where there is no room for all, the smallest bends go. */
export function ringsAt(c,from,most,L=c.length){
 const gap=.02;let list=c.knots.filter(k=>k.s>from+gap&&k.s<L-gap);while(list.length+1>most*2){let least=0,v=1e9;list.forEach((k,i)=>{const w=k.turn+k.step*.8;if(w<v){v=w;least=i;}});list.splice(least,1);}
 const at=[from,...list.map(k=>k.s),L],after=[mix(from,at[1],.5),...list.map((k,i)=>min(k.after,mix(k.s,at[i+2],.5)))],out=[];let long=-1;
 // an odd number of shoots: the longest one gets a ring in its middle
 if((at.length-1)%2){let m=-1;for(let i=0;i<at.length-1;i++)if(at[i+1]-at[i]>m){m=at[i+1]-at[i];long=i;}}
 for(let i=0;i<at.length-1;i++){out.push(after[i]);if(i===long){const m=mix(after[i],at[i+1],.5);out.push(m,mix(m,at[i+1],.5));}out.push(at[i+1]);}
 return out;
}
const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25;};
/** All bodies as one: the distance to the common skin. */
export const field=(list,p)=>{let d=list[0].dist(p);for(let i=1;i<list.length;i++)d=smin(d,list[i].dist(p),list[i].blend);return d;};
export function slope(list,p,e=.012){return unit([field(list,[p[0]+e,p[1],p[2]])-field(list,[p[0]-e,p[1],p[2]]),field(list,[p[0],p[1]+e,p[2]])-field(list,[p[0],p[1]-e,p[2]]),field(list,[p[0],p[1],p[2]+e])-field(list,[p[0],p[1],p[2]-e])]);}

// ---- the foot
/** The roots of a stem: which way each goes and how strong it is. The foot itself swells out into them (skinStem), low and broad, no two alike; their outer half runs in under grass and leaves. */
export function rootsOf(shape,{count,strength=1}){
 const first=shape.r()*TAU;return Array.from({length:count},(_,i)=>{const strong=i%3===0;return {a:first+(i+shape.normal()*.22)/count*TAU,far:strength*(strong?shape.between(1.15,1.65):shape.between(.50,.95)),high:strong?shape.between(.15,.21):shape.between(.09,.14),wide:shape.between(.20,.30)};});
}

// ---- the skin
const mirrored=x=>{const f=x-floor(x);return f<.5?f*2:2-f*2;};
/** Rings of points cut into patches: rings 4m+1, points 3a+1 in each. */
export function lay(shape,rings,{tag}){
 const {ACROSS,ALONG,PATCH,POINT,octahedron}=shape.form,rows=(rings.length-1)/ALONG,cols=(rings[0].length-1)/ACROSS;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const out=new Float32Array(PATCH);let o=0;for(let y=0;y<=ALONG;y++)for(let x=0;x<=ACROSS;x++,o+=POINT){const q=rings[j*ALONG+y][i*ACROSS+x],h=octahedron(q.n);out[o]=q.p[0];out[o+1]=q.p[1];out[o+2]=q.p[2];out[o+3]=max(.004,q.shade??1);out[o+4]=h[0];out[o+5]=h[1];out[o+6]=q.u;out[o+7]=q.v;out[o+8]=q.uA??q.u;out[o+9]=q.vA??q.v;out[o+10]=q.w??1;out[o+11]=q.r;}
  out.tag=j||tag.more?tag:{...tag,first:true};shape.wood[0].push(out);}
}
/** The stem from under the ground to its top, the foot swelling out into its roots. Two strips of patches for every root as far as the first limbs, one above: there every second point lies on the line between its neighbours, so that both parts close. */
export function skinStem(shape,trunk,{r,roots,foot=.36,flare=.20,ridge=.04,burl=0,sink=.40,shadeAt,rank=0}){
 const R=shape.r,p1=R()*6.3,p2=R()*6.3,p3=R()*6.3,high=mix(.8,2.2,R()),L=trunk.length,n=roots.length,turn=(a,b)=>((a-b+PI)%TAU+TAU)%TAU-PI;
 trunk.around=max(1,Math.round(TAU*r/BARK_WIDE));
 // the angles of a ring, the same all the way up
 const sorted=[...roots].sort((a,b)=>((a.a%TAU+TAU)%TAU)-((b.a%TAU+TAU)%TAU)).map(q=>({...q,a:(q.a%TAU+TAU)%TAU})),ways=[];
 sorted.forEach((q,i)=>{const before=sorted[(i+n-1)%n].a-(i?0:TAU),after=sorted[(i+1)%n].a+(i===n-1?TAU:0),l=(before+q.a)/2,h=(q.a+after)/2;if(!i)ways.push(l);ways.push(mix(l,q.a,1/3),mix(l,q.a,2/3),q.a,mix(q.a,h,1/3),mix(q.a,h,2/3),h);});
 const body=(a,s)=>{const c=trunk.at(s),y=c.p[1],d=[0,1,2].map(q=>c.n[q]*cos(a)+c.b[q]*sin(a)),w=atan2(d[2],d[0]),low=max(0,y);let out=flare*exp(-low/foot);
  if(y<.9)for(const q of sorted){const e=turn(w,q.a),k=exp(-(e*e)/(q.wide*q.wide*(1+low*5)));out+=q.far*k*exp(-pow(low/q.high,.72));}
  if(y<0)out*=1+min(.10,-y)*1.4;
  const rough=(1+ridge*(sin(a*5+p1+y*1.3)*.6+sin(a*9+p2-y*1.9)*.4)*smooth(L,L*.6,s))*(1+burl*exp(-(((y-high)/.5)**2))*max(0,cos(a-p3)));return add(c.p,d,c.r*(rough+out));};
 trunk.body=body;trunk.sunk=.955;
 // from here on the common skin reckons with the foot as it is: its swelling, the ridges of the bark
 const plain=trunk.near.bind(trunk);trunk.dist=p=>{const z=plain(p);if(z.d>1.2)return z.d;const c=trunk.at(z.s),v=add(p,c.p,-1),q=body(atan2(dot(v,c.b),dot(v,c.n)),z.s);return z.l-len(q[0]-c.p[0],q[1]-c.p[1],q[2]-c.p[2]);};
 // the bark's height runs along the surface, out over the roots, so that it is not stretched there
 const rings=(list,angles)=>{const rows=list.map(s=>angles.map(a=>{const p=body(a,s),e=.02,n0=unit(cross(add(body(a+.03,s),body(a-.03,s),-1),add(body(a,min(L,s+e)),body(a,max(0,s-e)),-1))),c=trunk.at(s);return {p,n:n0,u:a/TAU*trunk.around,v:s/BARK_HIGH,r:c.r,shade:shadeAt(p,n0)};}));
  const top=list.findIndex(s=>s>sink+.55);for(let j=(top<0?rows.length:top)-1;j>=0;j--)for(let i=0;i<angles.length;i++){const a=rows[j][i],b=rows[j+1]?.[i];if(b)a.v=b.v-len(a.p[0]-b.p[0],a.p[1]-b.p[1],a.p[2]-b.p[2])/BARK_HIGH;}return rows;};
 const steps=[.0,sink-.05,sink+.03,sink+.10,sink+.20,sink+.34,sink+.52,sink+.76,sink+1.05];let s=steps[8];
 // Grown shoot by shoot: the foot in full, from the knee on half as many strips, and half of those again where only half of the stem is left; its rings stand on the nodes.
 if(trunk.knots){
  const close=rows=>{const last=rows[rows.length-1];for(let i=1;i<last.length;i+=2){const a=last[i-1],b=last[i+1];last[i].p=a.p.map((v,q)=>(v+b.p[q])*.5);}return rows;},tag={stem:true,main:true,order:rank},half=ways.filter((_,i)=>i%2===0),slim=half.filter((_,i)=>i%2===0);
  lay(shape,close(rings(steps,ways)),{tag});const first=trunk.knots[0]?.s??L,thin=n%2?null:trunk.knots.find(k=>k.s>first+.3&&trunk.at(k.after+.02).r<r*.46),to=thin?.s??L,mid=[s];
  if(first-s>.12){const m=max(1,Math.round((first-s)/1.3));for(let k=1;k<=m*4;k++)mid.push(mix(s,first,k/(m*4)));s=first;}
  mid.push(...ringsAt(trunk,s,14,to));lay(shape,thin?close(rings(mid,half)):rings(mid,half),{tag});
  if(thin){let a=to,now=slim,part=0;for(;;){const k=(now.length-1)/3%2?null:trunk.knots.find(k=>!k.soft&&k.s>a+.12&&k.s<L-.3&&trunk.at(k.after+.02).r<.0185),e=k?.s??L,own=rings([a,...ringsAt(trunk,a,14,e)],now);lay(shape,k?close(own):own,{tag:{...tag,part:++part,rank:trunk.at(a+.03).r<.0185?2:rankOf(shape,trunk.at(a+.03).r)}});if(!k)break;a=e;now=now.filter((_,i)=>i%2===0);}}
  return;
 }
 // rows of four rings: closer where limbs leave
 const upTo=min(L-.6,trunk.fork+.55),thick=[...steps];while(s<upTo-.05){const h=max(.45,min(upTo-s,.92)),e=upTo-s-h<.4?upTo:s+h;for(let k=1;k<=4;k++)thick.push(mix(s,e,k/4));s=e;}
 const dense=rings(thick,ways),last=dense[dense.length-1];for(let i=1;i<last.length;i+=2){const a=last[i-1],b=last[i+1];last[i].p=a.p.map((v,q)=>(v+b.p[q])*.5);}
 lay(shape,dense,{tag:{stem:true,main:true,order:rank}});
 if(s<L-.05){const top=[s],few=ways.filter((_,i)=>i%2===0);if(trunk.knots)top.push(...ringsAt(trunk,s,9));else while(s<L-.02){const h=min(L-s,r<.23?1.0:1.2),e=L-s-h<.5?L:s+h;for(let k=1;k<=4;k++)top.push(mix(s,e,k/4));s=e;}lay(shape,rings(top,few),{tag:{stem:true,main:true,order:rank}});}
}
/** Where a limb has left the wood that carries it (metres along it), and its collar: there it is a quarter thicker than half a metre farther out, and runs into its carrier without a waist. Carriers first. */
export function collarOf(chain,parent){
 const L=chain.length;let s0=0;for(let s=0;s<=L;s+=L/200){s0=s;if(parent.dist(chain.at(s).p)>-.004)break;}chain.leaves=s0;
 const r=chain.at(s0).r,wide=max(.15,r*1.7);chain.R=chain.R.map((v,k)=>v*(1+.24*exp(-max(0,chain.S[k]-s0)/wide)));
 // finer steps near its root, so that the swelling is a curve
 const S=[],n=6;for(let k=0;k<=n;k++)S.push(s0+wide*2.6*k/n);for(const s of S)if(s>.02&&s<L-.05)split(chain,s);
 for(let k=1;k<chain.R.length;k++)chain.R[k]=min(chain.R[k],chain.R[k-1]*(chain.knots?1.10:1));chain.box();chain.blend=max(.018,r*.95);
 // the first section that is wholly outside its carrier
 let f=s0;for(let s=s0;s<L;s+=.02){const q=chain.at(s);f=s;let out=true;for(let i=0;i<8&&out;i++){const a=i/8*TAU,p=add(q.p,[0,1,2].map(x=>q.n[x]*cos(a)+q.b[x]*sin(a)),q.r);if(parent.dist(p)<.004)out=false;}if(out)break;}chain.free=f;
}
// One more point on a chain, on its own line; its thickness there with the collar in it.
function split(c,s){const {S}=c;let k=0;while(k<c.n-1&&S[k+1]<s)k++;const f=(s-S[k])/((S[k+1]-S[k])||1);if(f<.08||f>.92)return;const q=c.at(s),s0=c.leaves,wide=max(.15,c.at(s0).r*1.7),lin=v=>c.R[v]/(1+.24*exp(-max(0,S[v]-s0)/wide)),r=mix(lin(k),lin(k+1),f)*(1+.24*exp(-max(0,s-s0)/wide));
 c.P.splice(k+1,0,q.p);c.R.splice(k+1,0,r);c.T.splice(k+1,0,q.t);c.N.splice(k+1,0,q.n);c.B.splice(k+1,0,q.b);c.S=Float64Array.from([...S.slice(0,k+1),s,...S.slice(k+1)]);c.n++;}
// What a piece of this thickness belongs to: 0 what a tree is made of, 1 what goes some way off, 2 the twigs (trees-draw.js).
const rankOf=(shape,r)=>r>=(shape.bole??.060)?0:r>=(shape.limb??.030)?1:2;
/** A limb on the wood that carries it. bodies: everything that makes the common skin near it. */
export function skinLimb(shape,chain,chains,{bodies,shadeAt,sides=3,order=1}){
 const parent=chains[chain.parent],L=chain.length,s0=chain.leaves;
 const E=chain.at(s0),q=parent.near(E.p),Q=parent.at(q.s),out=(()=>{const v=add(E.p,Q.p,-1);return unit(add(v,Q.t,-dot(v,Q.t)));})(),r=E.r,round=TAU*r/BARK_WIDE*.5,rise=1/max(.60,dot(E.t,out)),v0=parent.start+q.s*(parent.fine??1);chain.fine=barkOf(r);chain.start=v0-s0*chain.fine;chain.round=max(.25,round*chain.fine);chain.sunk=sides>2?.92:.85;
 const bark=a=>mirrored(a/TAU)*chain.round,angleOn=(p,z)=>{const v=add(p,z.p,-1);return atan2(dot(v,z.b),dot(v,z.n));},uOf=a=>parent.around?((a/TAU+2)%1)*parent.around:mirrored(a/TAU)*(parent.round??.5);
 const uE=uOf(angleOn(E.p,Q)),onParent=p=>{const z=parent.near(p),c=parent.at(z.s);let u=uOf(angleOn(p,c));if(parent.around){const w=parent.around;u-=Math.round((u-uE)/w)*w;}return {u,v:(parent.start+z.s*(parent.fine??1))/BARK_HIGH,c,r:z.r};};
 const room=chain.knots?clamp(((chain.knots[0]?.s??L)-s0-.006)/(r*3.4),chain.stub?.06:.42,1):min(1,(L-s0)/(r*7)),plan=[[0,1.75,0,0],[.08,1.50,.05,0],[.80,1.16,.55,.30],[1.8,1.03,.88,.80],[3.4,1,1,1]].map(([l,f,m,w])=>({s:s0+l*r*room,f,m,w})),n=sides*3;
 const ring=({s,f,m,w},j)=>Array.from({length:n+1},(_,i)=>{
  const a=i/n*TAU,c=chain.at(s),d=[0,1,2].map(k=>c.n[k]*cos(a)+c.b[k]*sin(a)),tube=add(c.p,d,c.r*f);let p=tube,normal;
  if(m<1){const e=[0,1,2].map(k=>E.n[k]*cos(a)+E.b[k]*sin(a)),t=unit(add(e,out,-dot(e,out))),along=dot(t,Q.t);p=between(add(E.p,t,r*f*mix(1,rise,along*along)),tube,m);}
  if(j<2){const z=onParent(p),v=unit(add(add(p,z.c.p,-1),z.c.t,-dot(add(p,z.c.p,-1),z.c.t))),deep=j?.997:min(parent.level?.60:.74,mix(.34,.80,smooth(.03,.16,z.r)))*(chain.knots?.76:1);p=parent.body?between(z.c.p,parent.body(angleOn(p,z.c),parent.near(p).s),deep):add(z.c.p,v,z.r*deep);normal=v;}
  else if(j<5){for(let k=0;k<7;k++){const g=slope(bodies,p),h=field(bodies,p);if(abs(h)<.0006)break;p=add(p,g,-h*.92);}normal=slope(bodies,p);}
  // (where it gets thinner it looks a little forward: so a step and the round end of a stump are seen)
  else{const k=chain.knots?clamp((chain.at(s-.012).r-chain.at(s+.012).r)/.024*.8,0,3):0;normal=k?unit(add(d,c.t,k)):d;}
  const A=w<1?onParent(p):null;return {p,n:normal,u:bark(a),v:(chain.start+s*chain.fine)/BARK_HIGH,uA:A?A.u:undefined,vA:A?A.v:undefined,w,r:c.r,shade:shadeAt(p,normal)};});
 // from there to its tip: a ring for every fourteen degrees it bends, and one at least every two feet
 const rest=[],from=plan[4].s,sum=[0],N=60,thin=r<.05,far=thin?1.0:.62,sharp=thin?.42:.25;for(let k=1;k<=N;k++){const a=chain.at(mix(from,L,(k-1)/N)).t,b=chain.at(mix(from,L,k/N)).t,turn=Math.acos(clamp(dot(a,b),-1,1));sum.push(sum[k-1]+(L-from)/N/far+turn/sharp);}
 const pieces=chain.knots?0:clamp(Math.ceil(sum[N]/4-.30),1,7);let at=0,parts=null;
 if(chain.knots){parts=[];let a=from,now=sides;const till=(to,most)=>{for(const s of ringsAt(chain,a,most,to))rest.push({s,f:1,m:1,w:1});parts.push({sides:now,last:4+rest.length,to});a=to;};
  while(now%2===0){const thin=now>=4?.046:.0185,k=chain.knots.find(k=>!k.soft&&k.s>a+.12&&k.s<L-.3&&chain.at(k.after+.02).r<thin);if(!k)break;till(k.s,11);now/=2;}till(L,11);}for(let k=1;k<=pieces*4;k++){const want=sum[N]*k/(pieces*4);while(at<N-1&&sum[at+1]<want)at++;const f=clamp((want-sum[at])/((sum[at+1]-sum[at])||1));rest.push({s:k===pieces*4?L:mix(from,L,(at+f)/N),f:1,m:1,w:1});}
 const tag={order,limb:true,rank:rankOf(shape,chain.R[0]),piece:chain.piece},rings=[...plan,...rest].map(ring);
 // where stem and limb run close together their common skin bulges: no ring may be wider than the one before it
 {let last=1e9;[...plan,...rest].forEach((q,j)=>{if(j<2)return;const c=chain.at(q.s);let m=0;for(let i=0;i<n;i++){const v=add(rings[j][i].p,c.p,-1),t=dot(v,c.t);m+=len(...add(v,c.t,-t));}m/=n;if(chain.knots&&j>4)return;if(m>last){const k=last/m;for(const e of rings[j]){const v=add(e.p,c.p,-1),t=dot(v,c.t),out=add(v,c.t,-t);e.p=add(add(c.p,c.t,t),out,k);}m=last;}last=m*.998;});}
 chain.free=max(chain.free??0,plan[2].s+.03);
 // Grown shoot by shoot: behind a node where it has become thin it goes on with half as many sides (every second point of the ring there lies on the line between its neighbours, so that both parts close).
 if(!parts){lay(shape,rings,{tag});return;}
 let begun=0;parts.forEach((part,k)=>{const step=sides/part.sides,own=rings.slice(begun,part.last+1).map(q=>q.filter((_,i)=>i%step===0));if(k<parts.length-1){const last=own[own.length-1]=own[own.length-1].map(q=>({...q}));for(let i=1;i<last.length;i+=2){const a=last[i-1],b=last[i+1];last[i].p=a.p.map((v,q)=>(v+b.p[q])*.5);}}const r=chain.at(k?parts[k-1].to+.03:0).r;lay(shape,own,{tag:k?{...tag,more:true,part:k,rank:max(tag.rank,rankOf(shape,r))}:tag});begun=part.last;});
}
/** A thin piece: three sides, a little wider where it leaves the wood it grows from. */
export function skinTwig(shape,c,{shadeAt,order=99,rows=1}){
 const places=c.knots?ringsAt(c,0,rows):null,n=places?places.length/4:rows,lights=[0,.5,1].map(f=>{const q=c.at(c.length*f);return shadeAt(q.p,q.n);}),fine=barkOf(c.R[0]);
 lay(shape,(places?[0,...places].map(s=>s/c.length):Array.from({length:n*4+1},(_,k)=>k/(n*4))).map(f=>{const q=c.at(c.length*f),light=f<.5?mix(lights[0],lights[1],f*2):mix(lights[1],lights[2],f*2-1),r=q.r*(1+.35*exp(-c.length*f/(c.R[0]*4+.05)));return Array.from({length:4},(_,i)=>{const a=i/3*TAU,d=[0,1,2].map(k=>q.n[k]*cos(a)+q.b[k]*sin(a));return {p:add(q.p,d,r),n:d,u:mirrored(i/3)*.25,v:c.length*f*fine/BARK_HIGH,r:q.r,shade:light};});}),{tag:{order,twig:true,piece:c.piece}});
}
