// How chapter 2 begins. The author, 2026-12-30, about the version before this one (a hand with a dry flower, in the dark, then a flower whose night ran backwards to morning): "2장 시작할 때 완전 시꺼멈.
// 멈춘거같이. 그리고 너무 어색하게 비비앙 팔에 꽃이 걸려있고, 꽃에서 시작한 뒤 밝은 화면 나왔다가 갑자기 밤이 됐다가 다시 낮이됨."
// So: no black, and one change of light. By moonlight, up a road between cherry trees, Vivian comes toward us with Elena in her arms, as she carried her off at the end of chapter 1. Their faces. Her hand
// on her breast, and under it the dry flower. The picture stands still and melts into the same flower a year before, alive, on a morning by the same road; the lens leaves it, and up the road comes the wagon she
// sits in. No painting: the game's own models, the game's own road.
//
// Its shots are five of the wagon's set (stage-director.js, data/chapter2/stage.js ride): 'road', 'faces', 'hand' (night), 'bloom' (one take, from the flower to the road) and 'title'.
// Lifetime: made as the prologue's step is near (prepare: behind the loading picture, boot.js), all of it gone with close(): the two, the flowers, the still. Map-scoped.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/core/Meshes/instancedMesh.js';
import {createPartyBody} from './party-body.js';
import {createBonePose} from '../bone-pose.js';
import {createHoodFall,createSaintFallPose,createSaintGown} from '../elena-fall-pose.js';
import {FAREWELL,createVivianHold} from '../elena-farewell.js';
import {loadPropModel} from '../prop-models.js';
import {writeVertices} from '../../vertex-write.js';
import {createBossPreparation} from '../../boss-preparation.js';
import {prepareModelShaders} from '../../boss-shader-warmup.js';

export const FILM_SHOTS=Object.freeze(['road','faces','hand','bloom','title']),NIGHT_SHOTS=Object.freeze(['road','faces','hand']);
const V=(...rows)=>Object.freeze(rows.map(Object.freeze));
// spot: the flower of the morning, metres still to go on the wagon's road and to its right. field: flowers round it, metres. night, morning: hours of the day.
// walk: from where on the road the two come (metres to go), how fast (metres a second; rate: of her walking clip, so that no sole slides), and how high Elena lies in the arms (elena-farewell.js).
// view: the lens of the three shots of the night, in Vivian's own frame [to her left, up, ahead of her], first and last, over so many seconds; road: the ground it stands on is the road's, and it gives way more slowly than they come.
export const FILM=Object.freeze({
 spot:Object.freeze({along:9.5,right:2.35}),night:23.2,morning:9.5,
 walk:Object.freeze({from:27,speed:.80,rate:.80}),tall:1.65,
 view:Object.freeze({
  road:Object.freeze({eye:V([.95,1.12,5.60],[.55,1.26,3.15]),aim:V([.10,1.22,0],[-.04,1.30,.10]),seconds:9}),
  faces:Object.freeze({eye:V([.42,1.34,1.62],[.30,1.36,1.38]),aim:V([-.12,1.50,.16],[-.14,1.51,.18]),seconds:8}),
  // Close-up from above Elena's upturned face and chest: both closed eyes read cleanly below the bangs, her curled left hand grips the dried flower on her chest, and Vivian's face & lower waist strap stay cleanly out of frame.
  hand:Object.freeze({eye:V([-.32,1.89,.58],[-.29,1.81,.55]),aim:V([-.285,1.375,.45],[-.275,1.385,.455]),seconds:6}),
 }),
 // The still melts (seconds: how long it stands while the morning is made behind it, how long it takes); the lens leaves the flower, and is on the road.
 melt:Object.freeze([.35,1.9]),leave:Object.freeze([2.6,9.4]),near:.92,brush:2.1,room:.66,
 // Beside the flower the wagon stands free from the first picture on, small on its road at the left, and as the lens leaves, the flower goes out at the right: aside, metres the lens stands to the left of it, look, how far to the right of it it looks. (At .10 and .12
 // the six heads, each a hand wide, stood right before the wagon and its driver for a second and a half: main and the filmer, 2026-12-31.)
 aside:.40,look:-.10,
 // Where the moon stands for the two [right across the road, up, toward the lens], how bright they are in it.
 moon:Object.freeze([.46,.80,.40]),light:Object.freeze({body:.96,bearer:.80,sprig:1.15,near:.98,field:1.02}),
 field:Object.freeze({count:46,near:1.7,far:8}),
});
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),span=(t,[from,to])=>ease((t-from)/(to-from)),lerp=(a,b,k)=>a+(b-a)*k;
const m=name=>'mixamorig:'+name;
// Her left hand on her breast, curled tightly around the dried flower stem (fallen-elena.glb carries rigged finger joints hand_f1L/hand_f2L/hand_thL).
export const FLOWER_ARM=Object.freeze([[m('LeftArm'),m('LeftForeArm'),[.168,.869,.465]],[m('LeftForeArm'),m('LeftHand'),[.472,-.491,-.732]],[m('LeftHand'),m('LeftHandMiddle1'),[-.03,-.36,-.93]]].map(Object.freeze));
// Turn the clenched fist partially thumb-up / side-on toward the lens so the curled fingers and thumb visibly grip the stem over her breast.
const THUMB=Object.freeze([.74,.67,-.04]);
// Finger curl angles (radians, local bone axes measured on fallen-elena.glb: -Z flexes hand_f1L/f2L into palm).
const GRIP=Object.freeze({f1:-1.18,f2:-1.34,thX:.48,thY:-.52,thZ:-.62});
// The stem held inside the hollow of her curled hand: enters cleanly at the pinky side, wrapped inside her fingers and thumb, blossom rising clearly above her thumb toward her chin.
const HELD=Object.freeze({size:.58,below:.36,under:.012,back:.032,lean:.04,bend:.45});

// ----- the flower -----
// The clump of the model (scripts drew it: six of them, one after the other): corners of its stem, blossom, stamens and leaf.
export const PLANT=Object.freeze({first:189,count:6,stem:15,blossom:60,stamen:7,leaf:21});
const PARTS=PLANT.stem+PLANT.blossom+PLANT.stamen+PLANT.leaf,RINGS=11,ROUND=5;
// A petal of the file is five rows of three corners: held before the lens a folded paper (main, 2026-12-28: "꽃잎이 납작한 노란 종이처럼 보이고 너무 밝습니다"). Here the same corners carry a
// smooth sheet, and it is shaded by its corners' own colours: deep and warm where the petals meet, pale at the rim, fine veins from one to the other.
const PETAL=Object.freeze({count:4,corners:15,down:12,across:10,deep:Object.freeze([.64,.50,.34]),mid:Object.freeze([.84,.79,.78]),rim:Object.freeze([.95,.94,1]),vein:.13,crease:.10});
const spline=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
// from: its first corner in the file. Rows by the paint (its v runs from .05 at the rim to 1 at the foot), the middle of a row is the corner nearest to the other two.
function petal({positions,uvs},from,P,N,U,C,I){
 const rows=[[],[],[],[],[]],at=i=>[positions[i*3],positions[i*3+1],positions[i*3+2]],gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 for(let i=from;i<from+PETAL.corners;i++)rows[Math.min(4,Math.max(0,Math.round((1-uvs[i*2+1])/.2375)))].push(at(i));
 let left=null;const grid=rows.map(row=>{const [a,b,c]=row,ab=gap(a,b),bc=gap(b,c),ca=gap(c,a),sorted=ab>=bc&&ab>=ca?[a,c,b]:bc>=ca?[b,a,c]:[a,b,c];if(left&&gap(sorted[0],left)>gap(sorted[2],left))sorted.reverse();left=sorted[0];return sorted;});
 const D=PETAL.down,A=PETAL.across,base=P.length/3,row=k=>grid[Math.max(0,Math.min(4,k))],spot=[0,0,0];
 const along=(col,k,t,q)=>spline(row(k-1)[col][q],row(k)[col][q],row(k+1)[col][q],row(k+2)[col][q],t);
 for(let i=0;i<=D;i++){
  const v=i/D*4,k=Math.min(3,Math.floor(v)),t=v-k,far=i/D;
  for(let j=0;j<=A;j++){
   const w=j/A*2-1;/* a curve through the three of the row */for(let q=0;q<3;q++){const l=along(0,k,t,q),m=along(1,k,t,q),r=along(2,k,t,q);spot[q]=m+(r-l)*.5*w+((l+r)*.5-m)*w*w;}
   P.push(...spot);N.push(0,1,0);U.push(uvs[from*2],.5);/* one tone of the sheet: its own rows ran across the veins like a weave */
   const pale=Math.min(1,far*1.3),end=Math.max(0,(far-.55)/.45),line=.5+.5*Math.cos(j*Math.PI),mark=1-PETAL.vein*line*(1-far*.55)-PETAL.crease*Math.max(0,1-Math.abs(w)*3.2)*(1-far*.7)-.05*Math.abs(w)*(1-far);
   for(let q=0;q<3;q++)C.push((PETAL.deep[q]+(PETAL.mid[q]-PETAL.deep[q])*pale+(PETAL.rim[q]-PETAL.mid[q])*end*end)*mark);C.push(1);
   if(i&&j){const u=base+(i-1)*(A+1)+j,l=base+i*(A+1)+j;I.push(u-1,u,l-1,u,l,l-1);}
  }
 }
 // Which way its faces look: as the file's do, so that one side is not black.
 const n=[0,0,0],V=i=>[P[(base+i)*3],P[(base+i)*3+1],P[(base+i)*3+2]];
 for(let i=0;i<=D;i++)for(let j=0;j<=A;j++){const o=V(i*(A+1)+Math.max(0,j-1)),p=V(i*(A+1)+Math.min(A,j+1)),q=V(Math.max(0,i-1)*(A+1)+j),r=V(Math.min(D,i+1)*(A+1)+j),a=[p[0]-o[0],p[1]-o[1],p[2]-o[2]],b=[r[0]-q[0],r[1]-q[1],r[2]-q[2]];n[0]=a[1]*b[2]-a[2]*b[1];n[1]=a[2]*b[0]-a[0]*b[2];n[2]=a[0]*b[1]-a[1]*b[0];const l=(Math.hypot(...n)||1)*(n[1]<0?-1:1),at3=(base+i*(A+1)+j)*3;N[at3]=n[0]/l;N[at3+1]=n[1]/l;N[at3+2]=n[2]/l;}
}
// The same clump with stems that can bend: a tube of eleven rings for each of the two-ended ones. one: that flower alone.
export function bendable({positions,normals,uvs,indices},one=null){
 const P=[],N=[],U=[],C=[],I=[],soft=[],keep=new Map(),take=i=>{let k=keep.get(i);if(k===undefined){keep.set(i,k=P.length/3);P.push(positions[i*3],positions[i*3+1],positions[i*3+2]);N.push(normals[i*3],normals[i*3+1],normals[i*3+2]);U.push(uvs[i*2],uvs[i*2+1]);C.push(1,1,1,1);}return k;};
 for(let k=0;k<PLANT.count;k++){
  if(one!==null&&k!==one)continue;const from=PLANT.first+k*PARTS,flower=from+PLANT.stem,stamen=flower+PLANT.blossom;
  let bx=0,by=0,bz=0,top=-1;for(let i=from;i<flower;i++)if(top<0||positions[i*3+1]>positions[top*3+1])top=i;for(let i=stamen;i<stamen+PLANT.stamen;i++){bx+=positions[i*3]/PLANT.stamen;by+=positions[i*3+1]/PLANT.stamen;bz+=positions[i*3+2]/PLANT.stamen;}
  const tx=positions[top*3],ty=positions[top*3+1],tz=positions[top*3+2],base=P.length/3;
  for(let q=0;q<RINGS;q++){const t=q/(RINGS-1),w=.0052-.0018*t;for(let a=0;a<ROUND;a++){const c=Math.cos(a/ROUND*Math.PI*2),n=Math.sin(a/ROUND*Math.PI*2);P.push(tx*t+c*w,ty*t,tz*t+n*w);N.push(c,0,n);U.push(uvs[from*2],uvs[from*2+1]);C.push(1,1,1,1);
   if(q){const u=base+(q-1)*ROUND,v=base+q*ROUND,b=(a+1)%ROUND;I.push(u+a,v+a,u+b,u+b,v+a,v+b);}}}
  const start=P.length/3;for(let i=0;i<PETAL.count;i++)petal({positions,uvs},flower+i*PETAL.corners,P,N,U,C,I);for(let i=stamen;i<stamen+PLANT.stamen;i++)take(i);soft.push({from:start,to:P.length/3,x:bx,y:by,z:bz});for(let i=stamen+PLANT.stamen;i<from+PARTS;i++)take(i);
 }
 for(let i=0;i<indices.length;i+=3){const a=indices[i];if(keep.has(a)&&keep.has(indices[i+1])&&keep.has(indices[i+2]))I.push(keep.get(a),keep.get(indices[i+1]),keep.get(indices[i+2]));else if(one===null&&a<PLANT.first)I.push(take(a),take(indices[i+1]),take(indices[i+2]));}
 return {positions:new Float32Array(P),normals:new Float32Array(N),uvs:new Float32Array(U),colors:new Float32Array(C),indices:I,soft};
}
// As it dries: from `from` of its height on it hangs over, its leaves draw in, its petals shrink and roll up at their edges; what colour is left is that of old paper.
const DRY=Object.freeze({from:.30,bend:1.9,shrink:.30,petal:.40,curl:.85,crease:.10,tint:Object.freeze([.50,.41,.45])});
export function wither({positions:rest,soft},out,dry,high,bend=DRY.bend){
 out.set(rest);
 if(dry>.001)for(const f of soft){
  let wide=0;for(let i=f.from;i<f.to;i++)wide=Math.max(wide,Math.hypot(rest[i*3]-f.x,rest[i*3+2]-f.z));
  for(let i=f.from;i<f.to;i++){
   const x=rest[i*3]-f.x,y=rest[i*3+1]-f.y,z=rest[i*3+2]-f.z,k=Math.min(1,Math.sqrt(x*x+z*z)/(wide||1)),n=Math.sin(rest[i*3]*290+rest[i*3+1]*190+rest[i*3+2]*240),roll=k*k*DRY.curl*dry,size=(1-DRY.petal*dry)*(1-.42*roll)*(1+n*DRY.crease*dry*k);
   out[i*3]=f.x+x*size;out[i*3+1]=f.y+y*(1-DRY.petal*dry*.5)+roll*wide*.62;out[i*3+2]=f.z+z*size;
  }
 }
 const base=high*DRY.from,arc=(high-base)/Math.max(1e-4,bend*dry),in_=1-DRY.shrink*dry;
 for(let i=0;i<out.length;i+=3){
  const x=out[i]*in_,y=out[i+1],z=out[i+2]*in_;let px=x,py=y*(1-.10*dry);
  // Over a bend of even curve, toward +x: a point `s` above where it begins lies on the arc, what stands off the stem turns with it.
  if(dry>.001&&y>base){const s=y-base,a=s/arc,c=Math.cos(a),n=Math.sin(a);px=arc*(1-c)+x*c;py=base*(1-.10*dry)+arc*n-x*n;}
  out[i]=px;out[i+1]=py;out[i+2]=z;
 }
 return out;
}

export function createSpringFilm({api,makeBody=createPartyBody,loadFlower=loadPropModel,hours=null,doc=globalThis.document,hidden=()=>false}){
 const world=()=>api.world,height=(x,z)=>world()?.terrain?.heightAt?.(x,z)??0;
 let scene=null,job=null,disposed=false,body=null,bearer=null,lies=null,holds=null,arm=null,hood=null,flowers=[],single=null,rest=null,bent=null,sprig=null,clump=[],line=null,time=0,shot=null,tall=.47,still=null,melting=-1,walked=0,lids=0,savedLidZ=null;
 const at=new Vector3(),moon=new Vector3(0,1,0),brush={x:0,y:0,z:0,r:0},her={x:0,y:0,z:0,yaw:0};
 const point=(along,right,out)=>{out.x=line.x-line.fx*along+line.fz*right;out.z=line.z-line.fz*along-line.fx*right;out.y=height(out.x,out.z);return out;};
 // A place in Vivian's own frame [to her left, up, ahead] in the world; she walks along the road.
 const put=(from,to,k,out)=>{const l=lerp(from[0],to[0],k),u=lerp(from[1],to[1],k),f=lerp(from[2],to[2],k);return out.set(her.x+line.fz*l+line.fx*f,her.y+u,her.z-line.fx*l+line.fz*f);};
 // Three of the file: the field shares one, the living one and the dry one have corners and paint of their own.
 function build(rows){
  flowers=rows;const [mesh,near,held]=rows.map(asset=>asset.meshes.find(row=>row.getTotalVertices?.()>0));
  const file={positions:near.getVerticesData('position'),normals:near.getVerticesData('normal'),uvs:near.getVerticesData('uv'),indices:near.getIndices()};
  rest=bendable(file);tall=0;for(let i=1;i<rest.positions.length;i+=3)tall=Math.max(tall,rest.positions[i]);bent=new Float32Array(rest.positions.length);single=near;sprig=held;
  const own=bendable(file,0),brown=own.colors;
  for(const [one,shape] of [[single,rest],[sprig,own]]){one.parent=null;one.rotationQuaternion=null;one.rotation.setAll(0);one.scaling.setAll(1);one.setVerticesData('position',shape.positions,true);one.setVerticesData('normal',shape.normals);one.setVerticesData('uv',shape.uvs);one.setVerticesData('color',shape.colors);one.setIndices(shape.indices);one.alwaysSelectAsActiveMesh=true;}mesh.parent=null;
  // The one in her hand is dry, once and for all; the one of the morning is not.
  writeVertices(sprig,'position',wither(own,new Float32Array(own.positions.length),1,tall,HELD.bend));tint(sprig,1);writeVertices(single,'position',wither(rest,bent,0,tall));tint(single,0);
  // Nor is its stem green any more: the paint alone would leave it so (every corner but the blossom's).
  const [f]=own.soft;for(let i=0;i<brown.length/4;i++)if(i<f.from||i>=f.to){brown[i*4+1]*=.62;brown[i*4+2]*=.74;}sprig.setVerticesData('color',brown);sprig.rotationQuaternion=new Quaternion();sprig.scaling.setAll(HELD.size);
  for(let i=0;i<FILM.field.count;i++){const other=mesh.createInstance('v04-film-field-'+i);other.isPickable=false;other.setEnabled(false);clump.push(other);}
  mesh.setEnabled(false);for(const row of [single,sprig])row.setEnabled(false);
  lit(mesh,FILM.light.field);lit(single,FILM.light.near);lit(sprig,FILM.light.sprig,true);
 }
 // By a light of its own (npc-look.js forgeToon: its bands from one direction, the moon), or only so bright.
 const lit=(mesh,brightness,own)=>{if(mesh?.metadata?.npcLook)mesh.metadata={...mesh.metadata,npcLook:{...mesh.metadata.npcLook,brightness},...(own?{forgeToon:true,forgeLightDir:moon,forgeHearthGlow:0}:{})};};
 const paintOf=mesh=>mesh?.material?.albedoColor??mesh?.material?.diffuseColor??null;
 function tint(mesh,dry){const c=paintOf(mesh);if(!c)return;c.set(lerp(1,DRY.tint[0],dry),lerp(1,DRY.tint[1],dry),lerp(1,DRY.tint[2],dry));}
 // One of the two (which: the name it is kept under). Apply moonlight forgeToon to every child mesh including face/lid overlays (living.lids.mesh) so faces match ears and neck seamlessly.
 async function someone(id,which){
  const next=makeBody({world:world(),id,height:FILM.tall});if(which==='body')body=next;else bearer=next;
  try{
   await next.load();
   const all=new Set([...(next.record?.encounter.asset.meshes??[]),...(next.root?.getChildMeshes?.(false)??[]),next.record?.living?.lids?.mesh].filter(Boolean));
   for(const mesh of all)if(mesh.metadata?.npcLook)lit(mesh,mesh.metadata.npcLook.brightness*FILM.light[which],true);
   return next;
  }
  catch(error){if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] '+id+' in the prologue',error);next.dispose();if(which==='body'){if(body===next)body=null;}else if(bearer===next)bearer=null;return null;}
 }
 function prepare(){
  const now=world()?.scene;if(disposed||!now)return Promise.resolve(false);if(job&&scene===now)return job;scene=now;
  return job=(async()=>{
   try{return await make();}catch(error){if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] the prologue’s pictures are unavailable',error);return false;}
  })();
 }
 // Whatever fails in it, the prologue is told without that picture (stage-director.js look).
 async function make(){
   const mine=scene,current=()=>!disposed&&scene===mine&&!mine.isDisposed;
   const [asset,made,carrier]=await Promise.all([Promise.all([0,1,2].map(()=>loadFlower(scene,'moonwort',{prepare:false}))).catch(()=>null),someone('fallen-elena','body'),someone('vivian','bearer')]);
   if(!current()){for(const row of asset??[])row.dispose();made?.dispose();carrier?.dispose();return false;}
   if(asset)build(asset);
   if(made){
    // As chapter 1 lays her into those arms (elena-fight.js 'vanish'): body, robe, hood; and the hand gripping the flower.
    const nodes=made.root.getDescendants(false),cloth=made.record.cloth,hips=nodes.find(node=>/Hips$/.test(node.name)),gown=createSaintGown(made.root,cloth?.skirt,hips);
    lies=createSaintFallPose(made.root,{nodes});arm=createBonePose(made.root,FLOWER_ARM,{nodes});hand.of(nodes);if(gown)cloth?.laid?.(()=>gown.lay(1));hood=createHoodFall(made.record.encounter.asset,made.root);
    // Keep closed-lid overlay cleanly behind the front bangs (face-sheet default zOffset=-2 can depth-punch eyelashes through hair at close angles).
    const lidMat=made.record?.living?.lids?.mesh?.material;
    if(lidMat&&savedLidZ===null){savedLidZ=[lidMat.zOffset,lidMat.zOffsetUnits];lidMat.zOffset=-.25;lidMat.zOffsetUnits=-.25;}
   }
   if(carrier)holds=createVivianHold(carrier.root);
   try{await prepareModelShaders({meshes:[single,sprig,clump[0]].filter(Boolean)},{preparation:createBossPreparation({label:'spring-film',scene,isCurrent:current})});}catch(error){if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] prologue programs',error);}
   return current();
 }
 // Where the lens is at the flower, and where it comes to rest: over the road itself, not its edge, where a blade of the map's own stood across the wagon.
 const starts=out=>{out.x=at.x+line.fx*FILM.near-line.fz*FILM.aside;out.z=at.z+line.fz*FILM.near+line.fx*FILM.aside;},ends=out=>{const a=FILM.spot.along-3.2;out.x=line.x-line.fx*a+line.fz*.55;out.z=line.z-line.fz*a-line.fx*.55;},way0={x:0,z:0},way1={x:0,z:0};
 // The road's own line: {x,z} where the wagon stops, {fx,fz} the way it goes.
 function open(road){
  line={...road};walked=0;const s=FILM.spot,f=FILM.field,[mr,mu,mf]=FILM.moon;point(s.along,s.right,at);moon.set(line.fz*mr+line.fx*mf,mu,-line.fx*mr+line.fz*mf).normalize();
  // Its way: from the flower out to the road.
  starts(way0);ends(way1);const wx=way1.x-way0.x,wz=way1.z-way0.z,long=wx*wx+wz*wz||1;
  if(single){single.position.copyFrom(at);single.position.y-=.01;single.rotationQuaternion=null;single.rotation.y=Math.atan2(line.fz,-line.fx)+.5;}
  // Round it, thinner toward the road: fixed places (no two visits differ), none before the lens on its way.
  for(let i=0;i<clump.length;i++){
   const a=Math.sin(i*12.9898+4.1)*43758.5453,b=Math.sin(i*78.233+1.7)*12543.123,r=a-Math.floor(a),q=b-Math.floor(b),turn=q*Math.PI*2,far=f.near+(f.far-f.near)*Math.sqrt(r),mesh=clump[i],x=at.x+Math.cos(turn)*far,z=at.z+Math.sin(turn)*far;
   const right=(x-line.x)*line.fz-(z-line.z)*line.fx,along=-((x-line.x)*line.fx+(z-line.z)*line.fz),k=Math.max(0,Math.min(1,((x-way0.x)*wx+(z-way0.z)*wz)/long)),off=right<1.55||Math.abs(right-s.right)<.42&&along<s.along+.35&&along>s.along-1.2||Math.hypot(x-way0.x-wx*k,z-way0.z-wz*k)<FILM.room;
   mesh.metadata={...mesh.metadata,filmOff:off};if(off)continue;const size=.62+.46*q;mesh.position.set(x,height(x,z)-.01,z);mesh.rotationQuaternion=null;mesh.rotation.y=turn*3;mesh.scaling.setAll(size);
  }
 }
 const dark=name=>NIGHT_SHOTS.includes(name);
 // The picture as it stands, laid over the page: the morning is made behind it and it melts. Taken as the frame ends, before the browser has shown it: later the canvas is empty.
 function hold(){
  const engine=scene?.getEngine?.(),canvas=engine?.getRenderingCanvas?.();if(!doc?.createElement||!canvas?.width||!engine.onEndFrameObservable){turned=true;return;}
  still?.remove();const mine=still=doc.createElement('canvas');mine.className='v04-film-still';mine.width=canvas.width;mine.height=canvas.height;const box=canvas.getBoundingClientRect?.()??{left:0,top:0,width:0,height:0};
  mine.style.cssText=`position:fixed;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;z-index:22;pointer-events:none;opacity:1;transition:opacity ${FILM.melt[1]}s ease-in-out`;
  engine.onEndFrameObservable.addOnce(()=>{if(still!==mine)return;try{mine.getContext('2d').drawImage(canvas,0,0);}catch{/* no still: the morning comes at once */}(doc.getElementById?.('app')??doc.body).append(mine);turned=true;});
 }
 let turned=false;
 function morning(){morning.done=true;hours?.(FILM.morning);for(const row of [body,bearer])row?.show?.(false);sprig?.setEnabled(false);single?.setEnabled(true);for(const mesh of clump)mesh.setEnabled(!mesh.metadata?.filmOff);}
 function enter(name){
  const was=shot;shot=name;time=0;const night=dark(name);
  if(night){single?.setEnabled(false);for(const mesh of clump)mesh.setEnabled(false);body?.show?.(true);bearer?.show?.(true);sprig?.setEnabled(!!body?.ready);turned=false;melting=-1;morning.done=false;return;}
  // Title shot must always show clear morning with zero night still overlay even after quick taps or slow frames.
  if(name==='title'&&!morning.done){still?.remove();still=null;turned=true;melting=9;morning();return;}
  // From the night: the last picture of it is held first. Straight here (a skip, a record): it is morning at once.
  if(dark(was)&&!hidden()){melting=0;hold();}else if(melting<0){morning();melting=9;}
 }
 // The lens. Returns whether the shot has a picture of its own.
 function look(name,t,eye,aim){
  if(!line)return false;
  if(dark(name)||melting>=0&&!turned&&melting<.5){
   const row=FILM.view[dark(name)?name:'hand'],k=dark(name)?ease(t/row.seconds):1;put(row.eye[0],row.eye[1],k,eye);put(row.aim[0],row.aim[1],k,aim);
   // Out on the road the lens keeps over its ground.
   if(name==='road')eye.y=height(eye.x,eye.z)+lerp(row.eye[0][1],row.eye[1][1],k);
   if(world())world().meadowBrush=brush;brush.x=eye.x;brush.z=eye.z;brush.y=her.y;brush.r=FILM.brush;return true;
  }
  const late=name==='title'?1:0,go=late||span(t,FILM.leave),base=at.y;
  // Close to it, from down the road, so that the road lies behind it; then past it and on to the road.
  const push=.07*ease(t/4);eye.set(lerp(way0.x-line.fx*push,way1.x,go),0,lerp(way0.z-line.fz*push,way1.z,go));
  // What grows on its way leans aside (nature-meadow.js): a stem right before the lens lay across the whole picture.
  if(world())world().meadowBrush=brush;brush.x=eye.x;brush.z=eye.z;brush.y=base;brush.r=FILM.brush;
  const W=line.wagon,tx=W?W.x+line.fx*1.5:at.x-line.fx*14,tz=W?W.z+line.fz*1.5:at.z-line.fz*14,ty=(W?.y??base)+1.35;
  const low=tall*.74,see=tall*.86,turn=late||span(t,[FILM.leave[0]-.6,FILM.leave[1]-1.2]);aim.set(lerp(at.x+line.fz*FILM.look,tx,turn),lerp(base+see,ty,turn),lerp(at.z-line.fx*FILM.look,tz,turn));eye.y=lerp(base+low,height(eye.x,eye.z)+.86,go);return true;
 }
 function update(dt,name){
  if(name!==shot)enter(name);
  // Nobody walks while the loading picture is still over the page.
  if(dark(name)&&hidden())dt=0;
  time+=dt;
  if(dark(name)||melting>=0&&!turned){walked+=dt*FILM.walk.speed;const p=point(FILM.walk.from-walked,0,spot);her.x=p.x;her.y=p.y;her.z=p.z;her.yaw=Math.atan2(line.fx,line.fz);}
  if(melting>=0&&melting<9){
   melting+=dt;if(turned&&melting<8){if(!morning.done){morning.done=true;morning();time=0;melting=0;}if(melting>FILM.melt[0]&&still&&still.style.opacity!=='0')still.style.opacity='0';if(melting>FILM.melt[0]+FILM.melt[1]+.2){still?.remove();still=null;melting=9;morning.done=false;}}
   else if(!turned&&melting>1.2){turned=true;}
  }
  // Her eyes: half open while she asks, they close as she is told to.
  const shut=name==='road'?.45:1;lids+=(shut-lids)*Math.min(1,dt*(name==='faces'?.8:3));
 }
 const spot=new Vector3(),hand={wrist:null,mid:null,thumb:null,f1:null,f2:null,th:null,f1Rest:null,f2Rest:null,thRest:null,lockL:null,lockR:null,lockLRest:null,lockRRest:null,bag:null,bagRestP:null,bagRestQ:null,of(nodes){const find=name=>nodes.find(node=>node.name.endsWith(m(name)))??null,raw=name=>nodes.find(node=>node.name===name)??null,qOf=n=>n?(n.rotationQuaternion??=n.rotation.toQuaternion()).clone():null;this.wrist=find('LeftHand');this.mid=find('LeftHandMiddle1');this.thumb=find('LeftHandThumb1');this.f1=raw('hand_f1L');this.f2=raw('hand_f2L');this.th=raw('hand_thL');this.f1Rest=qOf(this.f1);this.f2Rest=qOf(this.f2);this.thRest=qOf(this.th);this.lockL=raw('cloth_lockL');this.lockR=raw('cloth_lockR');this.lockLRest=qOf(this.lockL);this.lockRRest=qOf(this.lockR);this.bag=raw('cloth_bag');this.bagRestP=this.bag?.position?.clone?.()??null;this.bagRestQ=qOf(this.bag);}};
 // The two, after every other layer of the frame: she walks, and who lies in her arms goes up and down with them.
 function draw(dt){
  if(!line||!(dark(shot)||melting>=0&&!turned))return;if(hidden())dt=0;
  const s=Math.sin(her.yaw),c=Math.cos(her.yaw),A=FAREWELL.arms;
  if(bearer?.ready){bearer.play('Casual_Walk',{rate:FILM.walk.rate});bearer.at(her.x,her.y,her.z,her.yaw);bearer.pose(dt);holds?.apply(1);bearer.live(dt);}
  if(!body?.ready||!lies)return;
  const x=her.x+A[0]*c+A[2]*s,z=her.z-A[0]*s+A[2]*c;body.play('Idle_Stand',{rate:0,time:.2,loop:true});body.at(x,her.y,z,her.yaw+Math.PI/2);body.pose(dt);
  lies.apply(0,0,time,x,her.y,z,1,A[1]-.10+(holds?.sway??0));arm?.apply(1);turnHand();body.record?.living?.shut?.(lids);body.live(dt);hood?.lay(1);settleCarry();gripHand();hang();
 }
 // While Elena lies horizontally in Vivian's arms, keep loose side locks resting cleanly back on the hood (never piercing her chin/neck or eye) and tuck the waist bag down out of Vivian's sleeve.
 function settleCarry(){
  if(hand.lockL&&hand.lockLRest){hand.lockL.rotationQuaternion.copyFrom(hand.lockLRest).multiplyInPlace(LOCK_L_TUCK);hand.lockL.markAsDirty();hand.lockL.computeWorldMatrix(true);}
  if(hand.lockR&&hand.lockRRest){hand.lockR.rotationQuaternion.copyFrom(hand.lockRRest).multiplyInPlace(LOCK_R_TUCK);hand.lockR.markAsDirty();hand.lockR.computeWorldMatrix(true);}
  if(hand.bag&&hand.bag.parent&&hand.bagRestP&&hand.bagRestQ){
   hand.bag.parent.computeWorldMatrix(true);hand.bag.position.copyFrom(hand.bagRestP);
   // Shift bag cleanly downward in world Y (resting along her lower hip, away from Vivian's arm/sleeve).
   hand.bag.parent.getWorldMatrix().invertToRef(axes);Vector3.TransformNormalFromFloatsToRef(0,-.11,0,axes,W);
   hand.bag.position.addInPlace(W);hand.bag.rotationQuaternion.copyFrom(hand.bagRestQ).multiplyInPlace(BAG_TUCK);hand.bag.markAsDirty();hand.bag.computeWorldMatrix(true);
  }
 }
 // Curl Elena's rigged left fingers (hand_f1L, hand_f2L) and thumb (hand_thL) tightly around the dried flower stem.
 function gripHand(){
  if(hand.f1&&hand.f1Rest){hand.f1.rotationQuaternion.copyFrom(hand.f1Rest).multiplyInPlace(GRIP_F1);hand.f1.markAsDirty();hand.f1.computeWorldMatrix(true);}
  if(hand.f2&&hand.f2Rest){hand.f2.rotationQuaternion.copyFrom(hand.f2Rest).multiplyInPlace(GRIP_F2);hand.f2.markAsDirty();hand.f2.computeWorldMatrix(true);}
  if(hand.th&&hand.thRest){hand.th.rotationQuaternion.copyFrom(hand.thRest).multiplyInPlace(GRIP_TH);hand.th.markAsDirty();hand.th.computeWorldMatrix(true);}
 }
 // The hand about its own fingers until its thumb looks to her chin.
 function turnHand(){
  const {wrist,mid,thumb}=hand;if(!wrist||!mid||!thumb)return;wrist.computeWorldMatrix(true);mid.computeWorldMatrix(true);thumb.computeWorldMatrix(true);
  mid.absolutePosition.subtractToRef(wrist.absolutePosition,F).normalize();square(thumb.absolutePosition.subtractToRef(wrist.absolutePosition,T));
  // [toward her head, up, her left] of one who lies: her head is at her root's back.
  const yaw=her.yaw+Math.PI/2,s=Math.sin(yaw),c=Math.cos(yaw);square(W.set(-s*THUMB[0]+c*THUMB[2],THUMB[1],-c*THUMB[0]-s*THUMB[2]));Vector3.CrossToRef(T,W,X);
  Quaternion.RotationAxisToRef(F,Math.atan2(Vector3.Dot(X,F),Vector3.Dot(T,W)),turn);turn.multiplyToRef(wrist.absoluteRotationQuaternion,own);above.copyFrom(wrist.parent.absoluteRotationQuaternion).conjugateInPlace();above.multiplyToRef(own,wrist.rotationQuaternion);wrist.computeWorldMatrix(true);
 }
 const square=v=>{const d=Vector3.Dot(v,F);v.x-=F.x*d;v.y-=F.y*d;v.z-=F.z*d;return v.normalize();};
 // The stem passes cleanly through the hollow of her curled palm and fingers, blossom emerging cleanly past her thumb toward her chin.
 function hang(){
  const {wrist,mid,thumb}=hand;if(!sprig?.isEnabled()||!wrist)return;wrist.computeWorldMatrix(true);mid.computeWorldMatrix(true);thumb.computeWorldMatrix(true);mid.absolutePosition.subtractToRef(wrist.absolutePosition,F).normalize();square(thumb.absolutePosition.subtractToRef(wrist.absolutePosition,T));
  Vector3.CrossToRef(F,T,P).normalize();if(P.y>0)P.scaleInPlace(-1);
  Y.copyFrom(T);Y.x+=P.x*HELD.lean;Y.y+=P.y*HELD.lean;Y.z+=P.z*HELD.lean;Y.normalize();X.set(-P.x,-P.y,-P.z);const d=Vector3.Dot(X,Y);X.x-=Y.x*d;X.y-=Y.y*d;X.z-=Y.z*d;X.normalize();Vector3.CrossToRef(X,Y,Z);Matrix.FromXYZAxesToRef(X,Y,Z,axes);Quaternion.FromRotationMatrixToRef(axes,sprig.rotationQuaternion);
  const o=mid.absolutePosition,k=tall*HELD.size*HELD.below;sprig.position.set(o.x+P.x*HELD.under-F.x*HELD.back-Y.x*k,o.y+P.y*HELD.under-F.y*HELD.back-Y.y*k,o.z+P.z*HELD.under-F.z*HELD.back-Y.z*k);
 }
 function close(){
  if(world()?.meadowBrush===brush)world().meadowBrush=null;still?.remove();still=null;melting=-1;turned=false;morning.done=false;
  if(savedLidZ&&body?.record?.living?.lids?.mesh?.material){const m=body.record.living.lids.mesh.material;m.zOffset=savedLidZ[0];m.zOffsetUnits=savedLidZ[1];}savedLidZ=null;
  scene=null;job=null;shot=null;line=null;for(const mesh of clump)mesh.dispose();clump=[];
  single=sprig=null;for(const asset of flowers)asset.dispose();flowers=[];rest=bent=null;hood?.clear?.();hood=null;body?.record?.cloth?.laid?.(null);
  body?.dispose();bearer?.dispose();body=bearer=null;lies=holds=arm=null;
 }
 return {prepare,open,update,look,draw,close,has:name=>FILM_SHOTS.includes(name),dark,
  /** Whose words are on the screen: that mouth moves. */said(who,text,seconds=2.4){if(/^\s*[(（]/.test(text??''))return;const one=who==='엘레나'?body:who==='비비앙'?bearer:null;one?.record?.living?.speak?.(seconds,null,text);},
  /** Its people and things of this map stand ready. */get ready(){return !!single;},get active(){return !!line;},/** The two are alone on that road: its night, and until the morning is made. */get alone(){return dark(shot)||melting>=0&&melting<9&&!turned;},set wagon(value){if(line)line.wagon=value;},
  inspect:()=>({shot,time,dark:dark(shot),body:!!body?.ready,bearer:!!bearer?.ready,flowers:clump.length,melting,still:!!still,walked}),dispose(){if(disposed)return;close();disposed=true;}};
}
const F=new Vector3(),T=new Vector3(),W=new Vector3(),P=new Vector3(),X=new Vector3(),Y=new Vector3(),Z=new Vector3(),axes=new Matrix(),turn=new Quaternion(),own=new Quaternion(),above=new Quaternion();
const AX_X=new Vector3(1,0,0),AX_Y=new Vector3(0,1,0),AX_Z=new Vector3(0,0,1);
const GRIP_F1=Quaternion.RotationAxis(AX_Z,GRIP.f1),GRIP_F2=Quaternion.RotationAxis(AX_Z,GRIP.f2);
const GRIP_TH=Quaternion.RotationAxis(AX_Z,GRIP.thZ).multiply(Quaternion.RotationAxis(AX_Y,GRIP.thY)).multiply(Quaternion.RotationAxis(AX_X,GRIP.thX));
const LOCK_L_TUCK=Quaternion.RotationAxis(AX_X,.62).multiply(Quaternion.RotationAxis(AX_Z,.32));
const LOCK_R_TUCK=Quaternion.RotationAxis(AX_X,.68).multiply(Quaternion.RotationAxis(AX_Z,-.68));
const BAG_TUCK=Quaternion.RotationAxis(AX_X,-.55).multiply(Quaternion.RotationAxis(AX_Z,-.30));
