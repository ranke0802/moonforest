// How the wood of a tree comes about: by growing into the room its crown fills (space colonization, after Runions, Lane and Prusinkiewicz 2007). The envelope of a kind is drawn (a dome for oak and beech, a wide
// flat umbrella for the cherry, an egg for the lime), places where a leaf would like to be are strewn in it, denser towards the rim; the stem sends its few first limbs at their angle, and from then on every
// end grows towards the free places nearest to it, forks where they part, and stops where all are taken. So the crown is one body, every twig is held by the stem, and no limb turns back over its own foot.
// Then it is weighed: a piece is as thick as what it carries asks (areas add up at every fork), and the heavier one runs on. The leaves come last and sit on the twigs (lobesOf).
// Proportions, angles and taper were measured on photographs of single trees in winter and summer (Wikimedia Commons; looked at only, nothing taken over).
import {TAU,add,between,clamp,cross,dot,len,mix,smooth,unit} from './trees-math.js';
import {Chain} from './trees-wood.js';
const {sin,cos,sqrt,abs,min,max,exp,pow,log,PI}=Math;

/** The share of the stem's thickness that a piece has which carries the share f of all twigs. Thick wood: areas add up (what goes on is as thick, taken together, as what came). Towards the ends it thins out faster:
 *  the thousand smallest twigs are not there but painted into the bunches. */
export function thickness(f){const x=log(clamp(f,1e-5,1)),bend=-2.6;return exp(x>bend?.48*x:.48*bend+.82*(x-bend));}

/** The room of a crown. low, wide, top: height of its lowest leaves at the rim, of its widest place, of its top; rx, rz: how far it reaches; under: how much higher its floor is in the middle;
 *  full: 2 a round dome, more a boxy one, less a pointed one; lobes: how uneven. */
export function envelopeOf(shape,{low,wide,top,rx,rz=rx,under=.5,full=2.2,fullLow=2.6,lobes=.11,mid=[0,0]}){
 const R=shape.r,a1=R()*TAU,a2=R()*TAU,a3=R()*TAU,a4=R()*TAU;
 // how far out the rim is at a height and in a direction
 const rim=(y,a)=>{const up=y>wide,t=clamp(up?(y-wide)/(top-wide):(wide-y)/(wide-low)),f=up?full:fullLow,s=pow(max(0,1-pow(t,f)),1/f),k=1+lobes*(sin(2*a+a1+y*.25)*.7+sin(3*a+a2-y*.5)*.8+sin(5*a+a3+y*.9)*.45);return s*k*rx*rz/sqrt((rz*cos(a))**2+(rx*sin(a))**2);};
 // 0 on the stem's own line, 1 on the rim
 const depth=p=>{const x=p[0]-mid[0],z=p[2]-mid[1],r=sqrt(x*x+z*z),y=p[1];if(y>=top||y<=low)return 2;const floor=low+under*(1-smooth(.15,.9,r/max(rx,rz)))+.18*sin(3*Math.atan2(z,x)+a4);if(y<floor)return 2;return r/max(.05,rim(y,Math.atan2(z,x)));};
 // which way the crown looks at a place: from its middle outward
 const c=[mid[0],mix(low,wide,.62),mid[1]],look=p=>unit([(p[0]-c[0])/(rx*rx),(p[1]-c[1])/pow(p[1]>c[1]?top-c[1]:(c[1]-low)*1.35,2),(p[2]-c[2])/(rz*rz)]);
 return {rim,depth,look,low,wide,top,rx,rz,mid,middle:c};
}

/** The skeleton. line: the stem; first: [{at: height, off: angle from the plumb line, turn, long}], the limbs a kind starts with; leader: how high the stem itself goes on (it stops there and only its limbs grow).
 *  density: free places a cubic metre; kill: how near a twig has to come to take a place (inside, at the rim); step; keep: how much an end goes on as it went; wave, elbow: its gait (radians); hang: twigs at the rim bow down. */
export function growBones(shape,{line,envelope,first,leader,sink=.40,density=9,kill=[.80,.46],step=.24,sight=2.6,keep=.75,wave=.10,elbow=0,every=1.1,lift=.10,hang=0,ahead=.34,most=2600}){
 const R=shape.r,P=[],up=[],way=[],order=[],born=[],kids=[],gait=[],set=[],put=(p,from,w,o)=>{set.push(from<0||order[from]!==o||kids[from]>0?w:set[from]);P.push(p);up.push(from);way.push(w);order.push(o);kids.push(0);born.push(from<0?0:born[from]+len(p[0]-P[from][0],p[1]-P[from][1],p[2]-P[from][2]));gait.push(from<0||order[from]!==o||kids[from]>0?[R()*TAU,R()*TAU,every*(.5+.7*R())]:gait[from]);if(from>=0)kids[from]++;return P.length-1;};
 // the stem
 let last=-1;const n0=Math.ceil((leader+sink)/.20);for(let k=0;k<=n0;k++){const y=mix(-sink,leader,k/n0);last=put(line(y),last,unit(add(line(y+.05),line(y-.05),-1)),0);}
 const stem=last+1,nodeAt=y=>clamp(Math.round((y+sink)/(leader+sink)*n0),0,n0);
 // the gait of an end: it swings a little, and now and then it turns by an elbow; never more than 40 degrees at a place
 const walk=(w,i,s)=>{const g=gait[i],side=unit(cross(abs(w[1])>.95?[1,0,0]:[0,1,0],w)),over=cross(w,side),a=wave*sin(s*2.6+g[0]),b=wave*.7*sin(s*3.7+g[1]);let v=add(add(w,side,a),over,b);if(elbow&&s-born[0]>g[2]&&s>0){g[2]=s+every*(.7+.7*R());const t=R()*TAU,k=Math.tan(min(.62,elbow*(.6+.7*R())));v=add(add(v,side,k*cos(t)),over,k*sin(t)*.7);}return unit(v);};
 // its first limbs: out of the stem at their angle, some steps on their own
 for(const f of first){let i=nodeAt(f.at);const a=f.turn,t=way[i],flat=[cos(a),0,sin(a)];let w=unit([flat[0]*sin(f.off)+t[0]*.3,cos(f.off),flat[2]*sin(f.off)+t[2]*.3]);for(let k=0,n=max(2,Math.round(f.long/step));k<n;k++){w=unit(add(walk(w,i,born[i]),[0,1,0],lift*.3));i=put(add(P[i],w,step),i,w,1);}}
 // the free places
 const places=[],{envelope:_,...rest}={envelope};void rest;const E=envelope,volume=PI*E.rx*E.rz*(E.top-E.low)*.7,want=Math.round(volume*density);
 for(let tries=0;places.length<want&&tries<want*14;tries++){const a=R()*TAU,y=mix(E.low,E.top,R()),q=pow(R(),.42)*1.12,r=q*E.rim(y,a),p=[E.mid[0]+cos(a)*r,y,E.mid[1]+sin(a)*r],d=E.depth(p);if(d>1.03||d<.16&&y<E.wide)continue;places.push({p,d,near:-1,far:1e9});}
 const see=(from)=>{for(const q of places)for(let i=from;i<P.length;i++){if(i<stem&&P[i][1]<E.low*.8)continue;const p=P[i],x=q.p[0]-p[0],y=q.p[1]-p[1],z=q.p[2]-p[2],d=x*x+y*y+z*z;if(d<q.far){q.far=d;q.near=i;}}};see(0);
 // the growth itself
 for(let round=0;round<160&&P.length<most&&places.length;round++){
  const pull=new Map(),range=round<4?1e9:sight*sight;for(const q of places){if(q.far>range)continue;const i=q.near,p=P[i],l=sqrt(q.far)||1e-6,t=way[i];
   // an end looks ahead, not over its shoulder: what lies behind it is somebody else's, or nobody's
   if(!kids[i]&&((q.p[0]-p[0])*t[0]+(q.p[1]-p[1])*t[1]+(q.p[2]-p[2])*t[2])/l<ahead){if((q.passed=(q.passed??0)+1)>5)q.dead=true;continue;}
   let v=pull.get(i);if(!v)pull.set(i,v=[0,0,0,0]);v[0]+=(q.p[0]-p[0])/l;v[1]+=(q.p[1]-p[1])/l;v[2]+=(q.p[2]-p[2])/l;v[3]++;}
  if(!pull.size&&places.some(q=>q.dead)){for(let j=places.length-1;j>=0;j--)if(places[j].dead){places[j]=places[places.length-1];places.pop();}continue;}
  if(!pull.size){let any=false;for(const q of places)if(q.far<1e8){q.far=min(q.far,sight*sight*.9);any=true;}if(!any||round>120)break;continue;}
  const from=P.length;
  for(const [i,v] of pull){
   if(kids[i]>2){for(const q of places)if(q.near===i&&q.far<kill[0]*kill[0]*4)q.dead=true;continue;}
   const l=len(v[0],v[1],v[2]);let w=l<.12*v[3]?way[i]:[v[0]/l,v[1]/l,v[2]/l];const rimward=clamp(E.depth(P[i])),side=kids[i]>0,k=keep*(side?.55:1);
   w=unit(add(add(w,way[i],k),[0,1,0],lift*(1-rimward)-hang*rimward*rimward));w=walk(w,i,born[i]+step);
   // never more than forty degrees at a place; and an end that has turned its back on the way it set out stops: no hooks, no spirals
   const bend=dot(w,way[i]);if(!side&&bend<.77){const o=add(w,way[i],-bend),m=len(...o);w=unit(add(way[i].map(v=>v*.77),o,.64/m));}
   if(!side&&order[i]>0&&dot(w,set[i])<(order[i]>1?.50:.34)){for(const q of places)if(q.near===i)q.dead=true;continue;}
   // the same way once more: these places cannot be had from here
   let again=false;if(side)for(let j=from-1;j>=max(stem,from-900)&&!again;j--)if(up[j]===i&&dot(w,way[j])>.93)again=true;if(again){for(const q of places)if(q.near===i)q.dead=true;continue;}
   put(add(P[i],w,step*mix(1,.78,rimward)),i,w,side||order[i]===0?order[i]+1:order[i]);
  }
  see(from);for(let j=places.length-1;j>=0;j--){const q=places[j],d=mix(kill[0],kill[1],smooth(.45,1,q.d));if(q.dead||q.far<d*d){places[j]=places[places.length-1];places.pop();}}
 }
 // ---- ends, and what every piece carries
 const load=new Float64Array(P.length),ends=[];for(let i=stem;i<P.length;i++)if(!kids[i]){load[i]=1;ends.push(i);}if(!ends.length){load[stem-1]=1;ends.push(stem-1);}
 for(let i=P.length-1;i>0;i--)load[up[i]]+=load[i];
 // a first limb that came to nothing is not there: a bare stick in the stem
 {const drop=new Uint8Array(P.length),least=load[0]*.014;for(let i=stem;i<P.length;i++){if(order[up[i]]===0&&up[i]<stem&&load[i]<least){drop[i]=1;for(let k=up[i];k>=0;k=up[k])load[k]-=load[i];}else if(drop[up[i]])drop[i]=1;}for(let i=stem;i<P.length;i++)if(drop[i])load[i]=0;for(let j=ends.length-1;j>=0;j--)if(drop[ends[j]])ends.splice(j,1);}
 const next=P.map(()=>[]);for(let i=1;i<P.length;i++)if(load[i]>0)next[up[i]].push(i);
 return {P,up,way,load,next,order,ends,stem,sink,leader,fork:first.length?min(...first.map(f=>f.at)):leader,total:load[0]};
}

/** Where the leaves sit: the ends of the twigs gathered into lobes, and the lobes into a few masses (their dark inside). Every lobe lies on the twigs that carry it. */
export function lobesOf(shape,bones,envelope,{lobe=.62,mass=1.45,flat=.80,out=.10}){
 const {P,ends,way}=bones,gather=(list,reach)=>{const left=new Set(list.map((_,i)=>i)),groups=[];
  // always about the place farthest from all that are taken: even lobes, no chance heaps
  const far=new Float64Array(list.length).fill(1e9);let at=0;while(left.size){const c=list[at],own=[];for(const i of left){const q=list[i],d=len(q[0]-c[0],q[1]-c[1],q[2]-c[2]);if(d<reach)own.push(i);}for(const i of own)left.delete(i);groups.push(own);let best=-1,m=-1;for(let i=0;i<list.length;i++){const q=list[i],d=len(q[0]-c[0],q[1]-c[1],q[2]-c[2]);if(d<far[i])far[i]=d;if(left.has(i)&&far[i]>m){m=far[i];best=i;}}at=best<0?0:best;}
  return groups;};
 const tips=ends.map(i=>add(P[i],way[i],.10)),groups=gather(tips,lobe),small=groups.map(g=>{const c=[0,1,2].map(q=>g.reduce((s,i)=>s+tips[i][q],0)/g.length),n=envelope.look(c),spread=Math.sqrt(g.reduce((s,i)=>s+(tips[i][0]-c[0])**2+(tips[i][1]-c[1])**2+(tips[i][2]-c[2])**2,0)/g.length),d=clamp(envelope.depth(c)),r=clamp(spread*.95+lobe*.42,lobe*.55,lobe*1.18)*mix(1.12,.92,smooth(.55,1,d));return {p:add(c,n,out*r),rx:r,ry:r*flat,rz:r*shape.between(.92,1.08),n:g.length,depth:d};});
 const big=gather(small.map(c=>c.p),mass).map(g=>{const c=[0,1,2].map(q=>g.reduce((s,i)=>s+small[i].p[q],0)/g.length),r=clamp(Math.sqrt(g.reduce((s,i)=>s+(small[i].p[0]-c[0])**2+(small[i].p[1]-c[1])**2+(small[i].p[2]-c[2])**2,0)/g.length)*1.05+lobe*.55,lobe*.8,mass*1.05);return {m:{p:c,rx:r,ry:r*flat*.95,rz:r,dense:0,lobes:g.length},g};});
 return [...big.map(b=>b.m),...big.flatMap(({m,g})=>g.map(i=>({...small[i],of:m})))];
}

/** The wood in pieces: the heavier one runs on at every fork. r: the stem's thickness at a man's breast; taper: what is left of it under its first limb. The first piece is the stem. */
export function chainsOf(bones,{r,taper=.80,foot=1.06,tip=.0035,spur=.30}){
 const {P,up,way,load,next,total,sink,fork}=bones,out=[],stack=[{at:0,parent:-1,node:-1}],own=i=>r*taper*thickness(load[i]/total),apart=(a,b)=>len(P[a][0]-P[b][0],P[a][1]-P[b][1],P[a][2]-P[b][2]);
 // which one runs on at a fork: not the heaviest alone but the one that is heavy, goes far and goes on straight; else a limb ends in a knob and a twig carries on from its side
 const long=new Float64Array(P.length);for(let i=P.length-1;i>0;i--)if(load[i]>0)long[up[i]]=max(long[up[i]],long[i]+apart(i,up[i]));
 const goes=(k,i)=>pow(load[k],.6)*(.25+long[k])*(.35+.65*max(0,dot(way[k],way[i])));
 while(stack.length){
  const {at,parent,node}=stack.shift(),nodes=node<0?[at]:[node,at];let i=at;
  while(next[i].length){const list=[...next[i]].sort((a,b)=>goes(b,i)-goes(a,i));
   // (a spur of a hand's length is left to the leaves that sit on it)
   for(const k of list.slice(1))if(long[k]+apart(k,i)>spur)stack.push({at:k,parent:out.length,node:i});i=list[0];nodes.push(i);}
  // a light hand over the line: the growth goes in steps, the wood does not
  let L=nodes.map(k=>P[k]);const stem=node<0;
  // its root lies on the line of what carries it, and what grows on a limb has moved with it
  if(!stem){const root=out[parent].at(out[parent].nodeAt.get(node)??0).p,off=add(root,P[node],-1);let gone=0;L=L.map((p,k)=>{if(k)gone+=apart(nodes[k],nodes[k-1]);return k?add(p,off,exp(-gone/.9)):root;});}
  for(let round=0;round<2;round++)L=L.map((p,k)=>k===0||k===L.length-1||stem&&P[nodes[k]][1]<fork*.7?p:[0,1,2].map(q=>p[q]*.5+(L[k-1][q]+L[k+1][q])*.25));
  // and it bends in a curve: a corner is no part of a limb
  for(let round=0;round<16;round++){let sharp=false;for(let k=1;k<L.length-1;k++){if(stem&&P[nodes[k]][1]<fork*.7)continue;const a=unit(add(L[k],L[k-1],-1)),b=unit(add(L[k+1],L[k],-1));if(dot(a,b)>.95)continue;sharp=true;for(const j of [k-1,k,k+1])if(j>0&&j<L.length-1)L[j]=[0,1,2].map(q=>L[j][q]*.5+(L[j-1][q]+L[j+1][q])*.25);}if(!sharp)break;}
  const T=nodes.map(k=>own(k));
  if(stem)nodes.forEach((k,q)=>{const y=P[k][1];if(y<fork)T[q]=max(T[q],r*mix(foot,taper,pow(clamp(y/fork),.8)));});else T[0]=T[1];
  for(let round=0;round<3;round++)for(let k=1;k<T.length-1;k++)if(!(stem&&L[k][1]<fork))T[k]=(T[k-1]+T[k]*2+T[k+1])*.25;
  const S=[0];for(let k=1;k<L.length;k++)S.push(S[k-1]+len(L[k][0]-L[k-1][0],L[k][1]-L[k-1][1],L[k][2]-L[k-1][2]));const whole=S[S.length-1];
  // A limb only ever gets thinner. Areas alone would leave it a pipe between two forks; wood grows with every year on the older end: it is thickest where it leaves what carries it and thins out steadily from there,
  // never thicker than two thirds of its carrier (its collar comes on top), and it runs out to a point within its last metre.
  if(!stem){const most=out[parent].at(out[parent].nodeAt.get(node)??0).r*.63,swell=S.map(v=>1+.75*pow(1-v/whole,1.3));for(let k=0;k<T.length;k++)T[k]*=swell[k];const over=min(1,most/T[0]);if(over<1)for(let k=0;k<T.length;k++)T[k]*=mix(over,1,smooth(0,.55,S[k]/whole));}
  const slope=stem?0:.055*T[0]+.004;for(let k=0;k<T.length;k++){const l=whole-S[k];T[k]=min(T[k],tip+max(0,l)*(.034+.05*T[0]));if(k)T[k]=min(T[k],T[k-1]-(S[k]-S[k-1])*slope);T[k]=max(T[k],tip*(stem?1:.55+.45*l/whole));}
  // between two steps of the growth one more point on the curve through them: half the bend at each
  {const P2=[L[0]],T2=[T[0]];for(let k=0;k<L.length-1;k++){const a=L[max(0,k-1)],b=L[k],d=L[k+1],e=L[min(L.length-1,k+2)];P2.push([0,1,2].map(q=>(9*(b[q]+d[q])-a[q]-e[q])/16),d);T2.push((T[k]+T[k+1])*.5,T[k+1]);}L=P2;T.length=0;T.push(...T2);}
  const lord=out[parent],c=new Chain(L,T,{level:stem?0:lord.level+1,parent:stem?null:parent,from:stem?0:lord.nodeAt.get(node)??0});
  c.blend=max(.02,T[0]*1.5);c.nodeAt=new Map(nodes.map((k,q)=>[k,c.S[q*2]]));c.flow=load[at];out.push(c);if(stem){c.base=sink;c.fork=fork+sink;}
 }
 return out;
}
