// How the wood of a broad-leaved tree comes about (after the author's words of 2026-12-30, 12:31: "구간별로 꺾이거나 갈라지는 부분에서 줄어들어야"): shoot by shoot, as it does out there.
// A limb is a chain of shoots of uneven length. Within a shoot it is all but straight and as good as equally thick. At its end stands a node, and there something happens: a side branch leaves, the leader turns away from it to the other
// side, and is thinner from there on by what the branch has taken; or the bud has died and the way goes on by an elbow; or two equal ones part. No two limbs leave the stem at one height or face each other; one or two of them are lords,
// the others small. Where there is room is asked of the places a crown would like to fill (space colonization, after Runions, Lane and Prusinkiewicz 2007), so the crown keeps its outline and nothing grows through it twice.
// Lengths, angles and thicknesses were measured on photographs of bare trees in winter (Wikimedia Commons; looked at only, nothing taken over).
import {TAU,add,between,clamp,cross,dot,len,mix,smooth,unit} from './trees-math.js';
import {Chain} from './trees-wood.js';
const {sin,cos,sqrt,abs,min,max,pow,log,PI,round:near}=Math,RAD=PI/180;
const aside=w=>{const a=unit(cross(abs(w[1])>.95?[1,0,0]:[0,1,0],w));return [a,cross(w,a)];};
/** w turned by an angle towards the side a (radians round it). */
const turned=(w,angle,a)=>{const [u,v]=aside(w),s=sin(angle),c=cos(angle);return unit([0,1,2].map(i=>w[i]*c+(u[i]*cos(a)+v[i]*sin(a))*s));};
/** w turned by an angle away from s. */
const away=(w,s,angle)=>{const d=dot(w,s),p=add(s,w,-d),l=len(...p);if(l<1e-4)return w;return unit(add(w.map(v=>v*cos(angle)),p,-sin(angle)/l));};
/** No farther from d than so many radians. */
const held=(w,d,most)=>{const c=dot(w,d);if(c>=cos(most))return w;const p=add(w,d,-c),l=len(...p)||1e-6;return unit(add(d.map(v=>v*cos(most)),p,sin(most)/l));};

/** The first limbs of a stem: at uneven heights, each far round from the one before, one or two of them strong. n: how many, from: where the lowest leaves, gap: metres to the next, off: degrees from the plumb line (the lowest, the highest),
 *  lords: how many grow as they please, small: the share of the others that stay small. */
export function firstOf(shape,{n,from,gap,off,lords=2,small=.45,round=137,spread=35,skew=1.5,bend=[7,17]}){
 const R=shape.r,count=n[0]+Math.floor(R()*(n[1]-n[0]+1)),out=[];let y=shape.between(...from),a=R()*TAU;const hand=R()<.5?-1:1,turns=[],strong=new Set();for(let i=0;i<count;i++){turns.push(a);a+=hand*(round+shape.normal()*spread)*RAD;}
 // the lords stand on different sides of the stem: the first or the second limb is one of them
 if(lords)strong.add(R()<.72?0:1);while(strong.size<min(lords,count)){let best=-1,v=-9;for(let i=0;i<count;i++){if(strong.has(i))continue;let d=9;for(const k of strong)d=min(d,1-cos(turns[i]-turns[k]));d+=R()*.6-.05*i;if(d>v){v=d;best=i;}}strong.add(best);}
 for(let i=0;i<count;i++){a=turns[i];const t=count>1?i/(count-1):0,g=mix(gap[0],gap[1],pow(R(),skew)),lord=strong.has(i);out.push({y,gap:g,turn:a,off:clamp(mix(off[0],off[1],t)+shape.normal()*8,10,86)*RAD,lord,little:!lord&&R()<small,bend:shape.between(...bend)*RAD*(lord?1.25:.7)});y+=g;}
 return out;
}

/** The skeleton. line: the foot of the stem as it leans; envelope: the room of the crown (trees-bones.js); first: its first limbs (firstOf).
 *  shoot: length of a shoot, metres; side, turn, elbow: degrees at which a branch leaves, the leader turns away from it, and the way breaks off sideways; bent, even, free: how often an elbow comes, how often two equal ones part, how often a node has a branch where there is room;
 *  keep, pull: how much an end goes on as it went, and towards the free places; rise, sag: up again far out, down before; right: how much the stem seeks the plumb line;
 *  roof: so many metres under the top of the crown a long limb ends where it would have to run on level: bare in winter it would stand there as an arch; weep: how much the ends hang, as those of a birch do. */
export function growShoots(shape,{line,envelope:E,first,sink=.40,shoot=[.3,.8],side=[36,60],turn=[10,32],elbow=[34,56],bent=.16,even=.14,free=.86,keep=1.0,pull=.75,rise=.16,sag=.10,right=.16,most=46,density=9,kill=[.62,.42],sight=2.2,least=2,small=[4,9],orders=5,bow=0,hang=.42,twigs=145,buds=9,stem:thick=.2,nodes=760,roof=0,weep=0}){
 const R=shape.r,P=[],up=[],way=[],order=[],kids=[],bare=[],put=(p,from,w,o)=>{P.push(p);up.push(from);way.push(w);order.push(o);kids.push(0);bare.push(false);if(from>=0)kids[from]++;return P.length-1;};
 // the foot of the stem, up to its first limb
 const h=first[0].y,n0=max(3,Math.ceil((h+sink)/.22));let i=-1;for(let k=0;k<=n0;k++){const y=mix(-sink,h,k/n0);i=put(line(y),i,unit(add(line(y+.05),line(y-.05),-1)),0);}
 const base=i,live=[];let d=way[i];
 // its limbs, one after the other; after each the stem goes on a little to the other side, and thinner
 first.forEach((f,k)=>{const w=unit([cos(f.turn)*sin(f.off),cos(f.off),sin(f.turn)*sin(f.off)]);live.push({i,way:w,home:[cos(f.turn),sin(f.turn)],order:1,fresh:true,start:f.lord?0:f.little?3:1,quota:{n:f.lord?1e9:f.little?small[0]+Math.floor(R()*(small[1]-small[0]+1)):1e9},lift:rise*shape.between(.5,1.5),drop:sag*shape.between(.4,1.6),long:shape.between(...shoot),
   // (its first shoot is measured from the skin of the stem, not from its middle)
   clear:thick*.92/max(.55,sqrt(max(0,1-dot(w,d)**2))),born:0,last:null,first:true});
  d=unit(add(away(d,w,f.bend),[0,1,0],right));if(k<first.length-1)i=put(add(P[i],d,f.gap),i,d,0);});
 const crownAt=i;live.push({i,way:d,order:0,fresh:true,start:1,quota:{n:1e9},lift:rise*1.3,drop:0,long:shape.between(...shoot),born:0,last:null,stem:true});
 // the free places
 const places=[],volume=PI*E.rx*E.rz*(E.top-E.low)*.7,want=near(volume*density);
 for(let tries=0;places.length<want&&tries<want*14;tries++){const a=R()*TAU,y=mix(E.low,E.top,R()),q=pow(R(),.42)*1.12,r=q*E.rim(y,a),p=[E.mid[0]+cos(a)*r,y,E.mid[1]+sin(a)*r],t=E.depth(p);if(t>1.03||t<.16&&y<E.wide)continue;places.push({p,d:t});}
 const take=(a,b)=>{const v=add(b,a,-1),l=dot(v,v)||1e-9;for(let j=places.length-1;j>=0;j--){const q=places[j],f=clamp(dot(add(q.p,a,-1),v)/l),x=add(a,v,f),k=mix(kill[0],kill[1],smooth(.45,1,q.d));if((q.p[0]-x[0])**2+(q.p[1]-x[1])**2+(q.p[2]-x[2])**2<k*k){places[j]=places[places.length-1];places.pop();}}};
 // one shoot: from node i on, in the direction w; nothing where the crown is at its end
 const grow=(i,w,L,o)=>{for(const k of [1,.72,.5]){const p=add(P[i],w,L*k);if(E.depth(p)<1.04||p[1]<E.low+.35&&(o<2||w[1]>.18)){const j=put(p,i,w,o);take(P[i],p);return j;}}return -1;};
 // No limb turns back over its own foot, none hangs like a rope.
 const out=(i,w,o,home)=>{
  // (nor does it go round the stem: it keeps to its side of the tree)
  if(home&&o>0){const h=sqrt(w[0]*w[0]+w[2]*w[2]),c=(w[0]*home[0]+w[2]*home[1])/(h||1),least=o<2?.30:o<3?.12:-.10;if(h>.05&&c<least){const s=[w[0]/h-home[0]*c,w[2]/h-home[1]*c],m=sqrt(s[0]*s[0]+s[1]*s[1])||1e-6,k=sqrt(1-least*least)/m;w=[(home[0]*least+s[0]*k)*h,w[1],(home[1]*least+s[1]*k)*h];}}
  if(o===0&&w[1]<.34){const f=sqrt((1-.34*.34)/max(1e-6,1-w[1]*w[1]));w=[w[0]*f,.34,w[2]*f];}
  const x=P[i][0]-P[base][0],z=P[i][2]-P[base][2],l=sqrt(x*x+z*z);if(l>E.rx*.08&&o>0){const u=[x/l,0,z/l],h=sqrt(w[0]*w[0]+w[2]*w[2]),c=dot(w,u),least=h*(o<2?.55:o<3?.28:-.08);if(c<least){const s=[w[0]-u[0]*c,0,w[2]-u[2]*c],m=sqrt(s[0]*s[0]+s[2]*s[2])||1e-6,k=sqrt(max(0,h*h-least*least))/m;w=[u[0]*least+s[0]*k,w[1],u[2]*least+s[2]*k];}}// (below the crown a limb goes up into it: nothing hangs into the way)
  const low=P[i][1]<E.low+.25?.20:P[i][1]<E.low+.8?-.05:weep&&o<2?-.10:-hang;if(o>0&&w[1]<low){const f=sqrt((1-low*low)/max(1e-6,1-w[1]*w[1]));w=[w[0]*f,low,w[2]*f];}return w;};
 let woken=0;const wake=round=>{
  if(woken>=buds||places.length<5)return false;let best=null,m=0;for(const q of places){let n=0;for(const o of places)if((q.p[0]-o.p[0])**2+(q.p[1]-o.p[1])**2+(q.p[2]-o.p[2])**2<1.4*sight*sight*.25)n++;if(n>m){m=n;best=q;}}if(m<5){return false;}
  let from=-1,cost=1e9;for(let k=base;k<P.length;k++){if(!kids[k]&&k>base)continue;if(kids[k]>2)continue;const v=add(best.p,P[k],-1),l=len(...v),u=v.map(x=>x/l),c=dot(u,way[k]);if(l<shoot[0]||c<.1||u[1]<-.35)continue;const w=l*(1.7-c)*(order[k]<1?.85:1);if(w<cost){cost=w;from=k;}}
  woken++;if(from<0){for(let j=places.length-1;j>=0;j--)if(places[j]===best)places.splice(j,1);return true;}
  const v=unit(add(best.p,P[from],-1));const w=held(v,way[from],62*RAD),hh=sqrt(w[0]*w[0]+w[2]*w[2])||1;live.push({i:from,way:w,home:[w[0]/hh,w[2]/hh],order:min(orders,order[from]+1),fresh:true,start:round,quota:{n:1e9},lift:rise,drop:0,long:shape.between(...shoot),born:0,last:null,woken:true});return true;};
 for(let round=0;round<90&&P.length<nodes;round++){if(!live.length){let any=false;for(let k=0;k<4&&!any;k++){any=wake(round)&&live.length>0;if(!any&&woken>=buds)break;}if(!live.length)break;}
  // every place belongs to the end that has it nearest and most before it
  for(const a of live)a.own=[];
  for(const q of places){let best=null,cost=1e9;for(const a of live){if(a.start>round||a.fresh)continue;const p=P[a.i],x=q.p[0]-p[0],y=q.p[1]-p[1],z=q.p[2]-p[2],l=sqrt(x*x+y*y+z*z)||1e-6;if(l>sight*(a.order<2?1.5:1))continue;const c=(x*a.way[0]+y*a.way[1]+z*a.way[2])/l;if(c<.05)continue;const v=l*(1.9-c);if(v<cost){cost=v;best=a;}}if(best)best.own.push(q);}
  const next=[];
  for(const a of live){
   if(a.start>round){next.push(a);continue;}
   const long=(k=1)=>mix(shoot[0],shoot[1],pow(R(),1.25))*k,rim=clamp(E.depth(P[a.i])),D=a.way;
   if(a.fresh){const j=grow(a.i,D,a.long+(a.clear??0),a.order);if(j<0)continue;a.fresh=false;a.i=j;a.born=1;a.quota.n--;next.push(a);continue;}
   if(a.own.length<least||a.quota.n<=0||a.born>22)continue;a.quota.n--;a.born++;
   const see=a.own.map(q=>{const v=add(q.p,P[a.i],-1),l=len(...v);return {v:[v[0]/l,v[1]/l,v[2]/l],w:1/(l+.35)};}),score=(w,wide=.74)=>{let s=0;for(const q of see){const c=dot(q.v,w);if(c>wide)s+=(c-wide)/(1-wide)*q.w;}return s;},mean=not=>{let v=[0,0,0];for(const q of see)if(!not||dot(q.v,not)<.80)v=add(v,q.v,q.w);return len(...v)<1e-3?D:unit(v);};
   // where a branch would find room: tried all round, not where the last one left
   const angle=shape.between(...side)*RAD;let S=null,best=0;if(a.order<orders&&R()<free)for(let k=0,at=R()*TAU;k<12;k++){const w=turned(D,angle,at+k/12*TAU);let s=score(w);if(a.last&&dot(unit(add(w,D,-dot(w,D))),a.last)>.35)s*=.35;if(w[1]<-.30)s*=.3;s*=.85+.3*R();if(s>best){best=s;S=w;}}
   if(best<.75)S=null;
   const G=mean(S),ahead=score(G,.6),t=1-exp_(a.born/5),lift=a.lift*mix(-a.drop/max(.01,a.lift)*(1-rim),1,smooth(.25,.8,t))*(1-.55*rim);
   let L=held(unit(add(add(D.map(v=>v*keep),G,pull),[0,1,0],a.stem?a.lift:weep&&a.order>1&&!a.woken?lift-weep*smooth(.42,.95,rim):lift)),D,24*RAD),W=null;
   if(S){const q=best/(best+ahead+1e-6),fork=R()<even||q>.62;
    if(fork){W=shape.between(18,32)*RAD;const b=shape.between(20,36)*RAD;S=unit(add(D.map(v=>v*cos(b)),unit(add(S,D,-dot(S,D))),sin(b)));}
    else W=mix(turn[0],turn[1],clamp(q*1.5+(R()-.5)*.5))*RAD;
    L=away(L,S,W);}
   else if(R()<bent){const b=shape.between(...elbow)*RAD,to=dot(G,D)<.96?unit(add(G,D,-dot(G,D))):unit(add(turned(D,PI/2,R()*TAU),[0,1,0],.4));L=unit(add(D.map(v=>v*cos(b)),to,sin(b)));}
   else L=away(L,turned(D,PI/2,R()*TAU),shape.between(4,13)*RAD);
   {const w=(S?most:max(most,elbow[1]))*RAD;L=held(out(a.i,held(L,D,w),a.order,a.home),D,max(w,62*RAD));}if(S)S=held(out(a.i,S,a.order+1,a.home),D,78*RAD);const side_=S?a.home??(h=>[S[0]/h,S[2]/h])(sqrt(S[0]*S[0]+S[2]*S[2])||1):null;
   if(roof&&a.born>3&&L[1]<.40&&P[a.i][1]>E.top-roof)continue;
   const o=a.order,k=mix(1,.74,rim),j=grow(a.i,L,long(k),o),at=a.i;
   if(S&&P.length<nodes){const q={i:at,way:S,home:side_,order:o+1,fresh:true,start:round+1,quota:a.quota,lift:a.lift*shape.between(.7,1.3),drop:a.drop,long:long(k*.92),clear:thick*(o<1?.55:o<2?.22:.05),born:0,last:null};next.push(q);a.last=unit(add(S,D,-dot(S,D)));}
   if(j<0)continue;a.i=j;a.way=L;next.push(a);
  }
  live.length=0;live.push(...next);
 }
 // Not every twig is there, the smallest ones are painted into the bunches: of ends that stand close together the shorter one goes, until as many are left as there is room for (what bears leaves is always drawn).
 const next=P.map(()=>[]);for(let k=1;k<P.length;k++)next[up[k]].push(k);
 const tips=()=>{const l=[];for(let k=base+1;k<P.length;k++)if(!next[k].length&&next[up[k]].includes(k))l.push(k);return l;},worth=(k,all)=>{let l=0,i=k;do{const j=up[i];l+=len(...add(P[i],P[j],-1));i=j;}while(i>base&&next[i].length<2);let m=2;for(const q of all)if(q!==k)m=min(m,len(...add(P[k],P[q],-1)));return .45*l+m;};
 for(let left=tips();left.length>twigs;left=tips()){let least=-1,v=1e9;for(const k of left){const w=worth(k,left);if(w<v){v=w;least=k;}}let i=least;for(;;){const j=up[i];next[j].splice(next[j].indexOf(i),1);if(next[j].length||j<=base)break;i=j;}}
 const lives=[];(function walk(){const todo=[0];while(todo.length){const k=todo.pop();lives.push(k);todo.push(...next[k]);}})();
 return {P,up,way,order,bare,next,lives,stem:base+1,base,crownAt,sink,first,fork:h,bow,shape};
}
const exp_=v=>Math.exp(-v);

/** How thick every shoot is. From its end to the stem: what goes on below a node has the area of all that leaves above it, and of the small shoots that are painted into the bunches and not here (more of them in thin wood).
 *  r: of the stem under its first limb; tip: of the last shoots. -> a radius for every node: that of the shoot that ends in it. */
export function weigh(bones,{r,tip=.0068,power=2.15}){
 const {P,up,next}=bones,n=P.length,alive=new Uint8Array(n);for(const k of bones.lives)alive[k]=1;const load=new Float64Array(n),run=lost=>{let total=0,ends=0,sum=0;for(let i=n-1;i>=0;i--){if(!alive[i])continue;if(!next[i].length)load[i]=1;else{let s=0;for(const k of next[i])s+=load[k];load[i]=i<bones.base?s:s*(1+lost*mix(1.5,.40,clamp(log(s)/log(600))));}}total=load[bones.base];for(let i=bones.base;i<n;i++)if(alive[i]&&!next[i].length){ends++;sum+=pow(1/total,1/power);}return r*sum/max(1,ends);};
 let lo=0,hi=2.5;for(let k=0;k<30;k++){const m=(lo+hi)/2;if(run(m)>tip)lo=m;else hi=m;}run((lo+hi)/2);
 const total=load[bones.base],R=new Float64Array(n);for(let i=0;i<n;i++)R[i]=r*pow(min(1,load[i]/total),1/power);void up;bones.load=load;bones.R=R;bones.total=total;bones.lost=(lo+hi)/2;return bones;
}

/** What the storms of many years have left of a dead tree: the thin wood is gone, most limbs end where they broke. least, most: how thick they are there. */
export function broken(bones,shape,[least,most],share=.75){
 const {next,R,base}=bones,cut=new Set(),todo=[base];while(todo.length){const i=todo.pop();for(const k of [...next[i]]){const at=shape.between(least,most);if(R[k]<at){next[i].splice(next[i].indexOf(k),1);if(!next[i].length&&shape.r()<share)cut.add(i);}else todo.push(k);}}
 const lives=[],walk=[0];while(walk.length){const k=walk.pop();lives.push(k);walk.push(...next[k]);}bones.lives=lives;bones.cut=cut;return bones;
}
/** The shoots put together to limbs: at every node the one runs on that is thick, goes far and goes on straight; the others are its branches. The first piece is the stem.
 *  r, taper, foot: the stem at a man's breast, what is left of it under its first limb, and how much more it is at the ground. */
export function limbsOf(bones,{r,taper=.80,foot=1.06,knuckle=.05,tip=.0052,stubs=0,dead=0}){
 const {P,up,way,next,load,R,sink,fork,base,bow,shape}=bones,out=[],stack=[{at:0,parent:-1,node:-1}],apart=(a,b)=>len(P[a][0]-P[b][0],P[a][1]-P[b][1],P[a][2]-P[b][2]),long=new Float64Array(P.length);
 for(const i of [...bones.lives].sort((a,b)=>b-a))if(i>0)long[up[i]]=max(long[up[i]],long[i]+apart(i,up[i]));
 const goes=(k,i)=>pow(load[k],.5)*(.25+long[k])*(.30+.70*max(0,dot(way[k],way[i])));
 while(stack.length){
  const {at,parent,node}=stack.shift(),stem=node<0,list=stem?[at]:[node,at];let i=at;
  while(next[i].length){const l=[...next[i]].sort((a,b)=>goes(b,i)-goes(a,i));for(const k of l.slice(1))stack.push({at:k,parent:out.length,node:i});i=l[0];list.push(i);}
  // the root lies on the axis of what carries it
  const L=[],T=[],marks=[],knots=[],over=stem?1:min(1,R[up[at]]*.66/R[at]),count=list.length-1;
  const own=k=>stem&&list[k]<=base?r*mix(foot,taper,pow(clamp(P[list[k]][1]/fork),.8)):R[list[k]]*mix(over,1,clamp((k-1)/3));
  L.push(P[list[0]]);T.push(stem?own(0):own(1)*1.03);marks.push(0);
  for(let k=1;k<=count;k++){
   const a=P[list[k-1]],b=P[list[k]],l=len(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
   if(stem&&list[k]<=base){L.push(b);T.push(own(k));marks.push(L.length-1);continue;}
   const q=own(k),w=[(b[0]-a[0])/l,(b[1]-a[1])/l,(b[2]-a[2])/l],from=min(l*.30,max(.025,q*1.25)),to=min(l*.22,max(.02,q*.8)),end=k===count;
   // (the foot of the stem ends where its first limb leaves: that is a node too)
   if(k>1){if(!knots.some(k=>!k.soft))knots.push({at:marks[k-1],step:1-q/own(k-1),turn:Math.acos(clamp(dot(w,way[list[k-1]]),-1,1))});L.push(add(a,w,from));T.push(q*1.03);for(let j=knots.length-1;j>=0;j--)if(!knots[j].soft){knots[j].after=L.length-1;break;}}
   // a slight bow, as it was bent while it was young
   if(bow&&l>.55&&q>.045){const [u,v]=aside(w),t=shape.r()*TAU,s=bow*l*shape.between(.4,1.2);L.push(add(add(add(a,w,l*.52),u,cos(t)*s),v,sin(t)*s));T.push(q);knots.push({at:L.length-1,step:0,turn:3*bow,soft:true});}
   if(!end){L.push(add(b,w,-to));T.push(q*.97);const after=own(k+1),swell=next[list[k]].length>1||shape.r()<.4?1+knuckle*shape.between(.4,1.3):1;L.push(b);T.push(max(after*1.04,q*.96*swell));knots.push({at:L.length-1,step:1-after/q,turn:Math.acos(clamp(dot(w,way[list[k+1]]),-1,1))});}
   else if(bones.cut?.has(list[k])){L.push(add(b,w,-.03));T.push(q*.94);knots.push({at:L.length-1,step:.3,turn:.2});L.push(add(b,w,-.006));T.push(q*.70);knots[knots.length-1].after=L.length-1;L.push(b);T.push(q*.12);}
   else{L.push(b);T.push(min(q*.80,max(tip,q*.66)));}
   marks.push(L.length-1);
  }
  // a step is a slope, not a collar: thick wood needs its hand's breadth to become thinner
  for(let k=1,end=bones.cut?.has(list[count])?L.length-3:L.length;k<end;k++){const a=L[k-1],b=L[k];T[k]=max(T[k],T[k-1]-len(b[0]-a[0],b[1]-a[1],b[2]-a[2])*.22);}
  const lord=out[parent],c=new Chain(L,T,{level:stem?0:lord.level+1,parent:stem?null:parent,from:stem?0:lord.nodeAt.get(node)??0});
  c.blend=max(.02,T[0]*1.5);c.nodeAt=new Map(list.map((k,q)=>[k,c.S[marks[q]]]));c.flow=load[at];c.nodes=list;c.stub=bones.cut?.has(list[count])===true;c.knots=knots.map(k=>({s:c.S[k.at],after:k.soft?c.S[k.at]+.12:c.S[k.after??k.at],step:k.step,turn:k.turn,soft:k.soft===true})).filter(k=>k.after>k.s);c.bare=bones.bare[at]===true;out.push(c);
  if(stem){c.base=sink;c.fork=fork+sink;}
 }
 // What every old tree has: a limb that broke off long ago (a short thick stump, its end closed), and a dead twig or two under the leaves, bare and forked.
 const from=(host,s,angle,turn,L,r,marks,o)=>{const q=host.at(s),w=turned(q.t,angle*RAD,turn),P2=[q.p],T2=[r],knots=[];let p=q.p,d=w;L.forEach((l,i)=>{const e=i===L.length-1;if(o.stub){const over=l-q.r,T3=o.healed?[1,.93,.62,.12]:[.97,.90,.78,.12];[.10,.52,.84,1].forEach((f,j)=>{P2.push(add(p,d,q.r+over*f));T2.push(r*T3[j]);});knots.push({at:2,after:3});return;}
   const b=add(p,d,l),k=r*pow(.62,i+1);P2.push(b);T2.push(e?.003:k);if(!e){const n=unit(add(turned(d,shape.between(20,48)*RAD,shape.r()*TAU),[0,-1,0],.12));knots.push({at:P2.length-1,after:P2.length});P2.push(add(b,n,.05));T2.push(k*.97);d=n;}p=b;});
  const c=new Chain(P2,T2,{level:host.level+1,parent:out.indexOf(host),from:s});c.blend=max(.02,r*1.5);c.nodeAt=new Map();c.flow=o.flow;c.nodes=[];c.knots=knots.map(k=>({s:c.S[k.at],after:c.S[k.after],step:.3,turn:.5}));c.bare=true;c.stub=o.stub===true;out.push(c);return c;};
 const thick=out.filter(c=>!c.stub&&c.R[0]>r*.20),spot=(c,lo,hi)=>{for(let k=0;k<12;k++){const s=shape.between(lo,hi);if(c.knots.every(q=>abs(q.s-s)>.16)&&out.every(q=>q.parent!==out.indexOf(c)||abs(q.from-s)>.24))return s;}return -1;};
 for(let k=0;k<stubs;k++){const c=k&&shape.r()<.6?thick[1+Math.floor(shape.r()*(thick.length-1))]??out[0]:out[0],s=c===out[0]?spot(c,sink+fork*.62,sink+fork+.9):spot(c,.7,min(2.2,c.length*.5));if(s<0)continue;const q=c.at(s),healed=shape.r()<.7,r2=clamp(q.r*(healed?shape.between(.22,.36):shape.between(.13,.22)),.014,healed?.080:.045);
  // most have long healed over to a round knot; some still stand off, thinner, their end broken
  from(c,s,healed?shape.between(66,88):shape.between(48,72),shape.r()*TAU,[q.r+(healed?r2*shape.between(.55,1.0):r2*shape.between(2.4,5))],r2,0,{stub:true,healed,flow:9});}
 for(let k=0;k<dead;k++){const c=thick[Math.min(thick.length-1,1+Math.floor(shape.r()*(thick.length-1)))]??out[0],s=spot(c,c===out[0]?sink+fork:.6,min(c===out[0]?sink+fork+1:2.6,c.length*.6));if(s<0)continue;const q=c.at(s),b=from(c,s,shape.between(48,72),shape.r()*TAU,[q.r+shape.between(.18,.32),shape.between(.16,.34),shape.between(.14,.30)],shape.between(.009,.013),0,{flow:5}),t=b.knots[0];if(t)from(b,t.s,shape.between(38,60),shape.r()*TAU,[shape.between(.14,.26),shape.between(.10,.2)],.006,0,{flow:4});}
 return out;
}
