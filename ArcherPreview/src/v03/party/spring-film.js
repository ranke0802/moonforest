// How chapter 2 begins (user 2026-12-28: "아무런 프롤로그나 전조 없이 2장으로 들어가는데 매우 어색함. 1장과 같은 구도로 시작하는거 파기하고"). From where chapter 1 left her, in
// somebody's arms with a dry flower in her hand, to the morning a year before when the same road was in bloom: the flower gets its colour back, the night runs
// backwards round it, and up the road comes the wagon she sits in. No painting: the game's own models, the game's own road.
//
// Its shots are three of the wagon's set (stage-director.js, data/chapter2/stage.js ride): 'hand', 'bloom' (one take, from the flower to the road) and 'title'.
// What they stand in until the light comes is a black shell round the lens: nothing of the map is seen through it, and nothing of the map is touched.
// Lifetime: made as the prologue's step is near (prepare), all of it gone with close(): her second body, the flowers, the shell. Map-scoped.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {CreateSphere} from '@babylonjs/core/Meshes/Builders/sphereBuilder.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/core/Meshes/instancedMesh.js';
import {createPartyBody} from './party-body.js';
import {createActorPose,grasp} from './party-poses.js';
import {createBonePose} from '../bone-pose.js';
import {loadPropModel} from '../prop-models.js';
import {HINGES} from '../joint-settle.js';
import {writeVertices} from '../../vertex-write.js';
import {createBossPreparation} from '../../boss-preparation.js';
import {prepareModelShaders} from '../../boss-shader-warmup.js';

export const FILM_SHOTS=Object.freeze(['hand','bloom','title']);
// spot: the flower, metres still to go on the wagon's road and to its right. bloom: seconds of the one take: [the colour comes, it is there], [the dark goes, it is gone], [the night runs back],
// [the lens leaves the flower, it is on the road]. night, morning: hours of the day. field: flowers round it, metres.
export const FILM=Object.freeze({
 spot:Object.freeze({along:9.5,right:2.35}),carried:Object.freeze({along:9.5,right:0,high:1.10,wrist:Object.freeze([-.15,.765,-.49]),bearer:Object.freeze([.36,-.12]),step:.36}),shell:1.45,
 // Where the lens and what it looks at are as she is carried: [across the road, over the ground, along it: her head is at -.6], as the shot begins and where it ends.
 view:Object.freeze({eye:Object.freeze([[-.72,.76,-.58],[-.56,.63,-.39]]),aim:Object.freeze([[-.14,.65,-.50],[-.14,.60,-.39]])}),held:.50,
 bloom:Object.freeze({colour:[1.6,5.2],dark:[3.4,6.6],hours:[3.6,8.4],leave:[7.2,14.5]}),night:23.2,morning:9.5,one:0,light:Object.freeze({body:.82,bearer:.12,sprig:1.25,near:.95,field:1.02}),
 // The moon on her sleeve, her hand and what it holds, and on nothing else (main, 2026-12-28: too dark to be seen on a phone): [right across the road, up, toward her feet]. brush: metres round the lens
 // from which the meadow leans away, room: how near its way no clump of the field stands.
 moon:Object.freeze([.42,.86,-.30]),pale:Object.freeze([.78,.90,1.14]),brush:2.1,room:.66,
 field:Object.freeze({count:46,near:1.7,far:8}),
});
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),span=(t,[from,to])=>ease((t-from)/(to-from)),lerp=(a,b,k)=>a+(b-a)*k;
const m=name=>'mixamorig:'+name;
// In somebody's arms, asleep: on her back, one arm let down over the edge, the head back over an elbow. [up toward the head, out of the breast, to her left]. The hand that hangs holds
// the stem between thumb and fingers (party-poses.js GRASP, measured on her hands).
const HELD=grasp({left:[-1,.16,.10],right:[-1,.16,.10]},{left:[.1,1,-.10],right:[.1,1,-.10]});
export const CARRIED=Object.freeze({clip:'Idle_Stand',at:.2,lay:true,rest:null,asleep:true,points:Object.freeze({right:HELD.points.right}),thumbs:Object.freeze({right:HELD.thumbs.right}),grip:HELD.grip,chains:Object.freeze([
 [m('Spine'),m('Spine1'),[1,.16,0]],[m('Spine1'),m('Spine2'),[1,.10,0]],[m('Spine2'),m('Neck'),[1,-.02,0]],[m('Neck'),m('Head'),[1,-.42,0]],
 [m('LeftArm'),m('LeftForeArm'),[-.7,.42,.12]],[m('LeftForeArm'),m('LeftHand'),[-.35,.45,-.80]],
 [m('RightArm'),m('RightForeArm'),[-.16,-1,-.10]],[m('RightForeArm'),m('RightHand'),[.05,-1,-.02]],
 [m('LeftUpLeg'),m('LeftLeg'),[-1,.46,.05]],[m('LeftLeg'),m('LeftFoot'),[-.62,-.85,0]],[m('RightUpLeg'),m('RightLeg'),[-1,.46,-.05]],[m('RightLeg'),m('RightFoot'),[-.62,-.85,0]],
])});
// Her plait falls over the edge beside that arm; the cloth of a standing body knows nothing of lying (cloth-trail.js), so it is laid after it.
const PLAIT=[['cloth_br0','cloth_br1',[-.10,-.70,-.75]],['cloth_br1','cloth_br2',[-.05,-1,-.16]],['cloth_br2','cloth_br3',[-.02,-1,-.03]]];
// Whoever carries her: only a dark coat and the arms under her are seen. [up, front, left]
const CARRIER=Object.freeze({clip:'Walking',rest:null,chains:Object.freeze([[m('LeftArm'),m('LeftForeArm'),[-.86,.50,.10]],[m('LeftForeArm'),m('LeftHand'),[.06,1,-.10]],[m('RightArm'),m('RightForeArm'),[-.86,.50,-.10]],[m('RightForeArm'),m('RightHand'),[.06,1,.10]]])});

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

export function createSpringFilm({api,makeBody=createPartyBody,loadFlower=loadPropModel,hours=null}){
 const world=()=>api.world,height=(x,z)=>world()?.terrain?.heightAt?.(x,z)??0;
 let scene=null,job=null,disposed=false,body=null,bearer=null,arms=null,plait=null,rig=null,shell=null,paint=null,flowers=[],single=null,rest=null,bent=null,sprig=null,clump=[],line=null,time=0,shot=null,dryness=-1,hour=null,wait=0,tall=.47,holder=null;
 const at=new Vector3(),moon=new Vector3(0,1,0),brush={x:0,y:0,z:0,r:0},one={x:0,y:0,z:0,yaw:0,height:1.6,raise:0};
 const point=(along,right,out)=>{out.x=line.x-line.fx*along+line.fz*right;out.z=line.z-line.fz*along-line.fx*right;out.y=height(out.x,out.z);return out;};
 // The dark round the lens.
 function makeShell(){
  shell=CreateSphere('v04-film-dark',{diameter:2,segments:12,sideOrientation:Mesh.BACKSIDE},scene);paint=new StandardMaterial('v04-film-dark',scene);paint.disableLighting=true;paint.emissiveColor=new Color3(.012,.010,.018);paint.diffuseColor=Color3.Black();paint.specularColor=Color3.Black();paint.backFaceCulling=false;paint.fogEnabled=false;
  shell.material=paint;shell.isPickable=false;shell.receiveShadows=false;shell.alwaysSelectAsActiveMesh=true;shell.metadata={scenery:true};shell.setEnabled(false);
 }
 // Three of the file: the field shares one, the two that wither have corners and paint of their own.
 function build(rows){
  flowers=rows;const [mesh,near,held]=rows.map(asset=>asset.meshes.find(row=>row.getTotalVertices?.()>0));
  const file={positions:near.getVerticesData('position'),normals:near.getVerticesData('normal'),uvs:near.getVerticesData('uv'),indices:near.getIndices()};
  rest=bendable(file);tall=0;for(let i=1;i<rest.positions.length;i+=3)tall=Math.max(tall,rest.positions[i]);bent=new Float32Array(rest.positions.length);single=near;sprig=held;
  const own=bendable(file,FILM.one),brown=own.colors;
  for(const [one,shape] of [[single,rest],[sprig,own]]){one.parent=null;one.rotationQuaternion=null;one.rotation.setAll(0);one.scaling.setAll(1);one.setVerticesData('position',shape.positions,true);one.setVerticesData('normal',shape.normals);one.setVerticesData('uv',shape.uvs);one.setVerticesData('color',shape.colors);one.setIndices(shape.indices);one.alwaysSelectAsActiveMesh=true;}mesh.parent=null;
  // The one in her hand is dry, once and for all.
  writeVertices(sprig,'position',wither(own,new Float32Array(own.positions.length),1,tall,1.5));tint(sprig,1);
  // Nor is its stem green any more: the paint alone would leave it so (every corner but the blossom's).
  const [f]=own.soft;for(let i=0;i<brown.length/4;i++)if(i<f.from||i>=f.to){brown[i*4+1]*=.62;brown[i*4+2]*=.74;}sprig.setVerticesData('color',brown);
  for(let i=0;i<FILM.field.count;i++){const other=mesh.createInstance('v04-film-field-'+i);other.isPickable=false;other.setEnabled(false);clump.push(other);}
  mesh.setEnabled(false);for(const row of [single,sprig])row.setEnabled(false);
  lit(mesh,FILM.light.field);lit(single,FILM.light.near);lit(sprig,FILM.light.sprig,true);
 }
 // By a light of its own (npc-look.js forgeToon: its bands from one direction, not the dark of the hour), or only so bright.
 const lit=(mesh,brightness,own)=>{if(mesh?.metadata?.npcLook)mesh.metadata={...mesh.metadata,npcLook:{...mesh.metadata.npcLook,brightness},...(own?{forgeToon:true,forgeLightDir:moon,forgeHearthGlow:0}:{})};};
 const paintOf=mesh=>mesh?.material?.albedoColor??mesh?.material?.diffuseColor??null;
 function tint(mesh,dry){const c=paintOf(mesh);if(!c)return;c.set(lerp(1,DRY.tint[0],dry),lerp(1,DRY.tint[1],dry),lerp(1,DRY.tint[2],dry));}
 function dried(dry){if(!single||Math.abs(dry-dryness)<.004)return;dryness=dry;writeVertices(single,'position',wither(rest,bent,dry,tall));tint(single,dry);}
 // Somebody of the shot (which: the name it is kept under); seen in little light: he who carries her least of all.
 async function her(id,high,which){
  const next=makeBody({world:world(),id,height:high});if(which==='body')body=next;else bearer=next;
  try{await next.load();const dim=FILM.light[which];for(const mesh of next.record?.encounter.asset.meshes??[])if(mesh.metadata?.npcLook)lit(mesh,which==='body'?dim:mesh.metadata.npcLook.brightness*dim,which==='body');if(which==='body')for(const mesh of next.record?.encounter.asset.meshes??[])paintOf(mesh)?.set(...FILM.pale);return next;}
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
   makeShell();const mine=scene,current=()=>!disposed&&scene===mine&&!mine.isDisposed;
   const [asset,made,holds]=await Promise.all([Promise.all([0,1,2].map(()=>loadFlower(scene,'moonwort',{prepare:false}))).catch(()=>null),her('fallen-elena',1.6,'body'),her('vivian',1.65,'bearer')]);
   if(!current()){for(const row of asset??[])row.dispose();made?.dispose();holds?.dispose();return false;}
   if(asset)build(asset);
   if(made){rig=createActorPose(made.root,{nodes:made.rig.joints.map(joint=>joint.node),height:made.height,bones:made.rig.joints,hinge:HINGES[made.spec.id]});rig.set(CARRIED,{cut:true});plait=createBonePose(made.root,PLAIT,{left:rig.left});}
   if(holds)arms=createBonePose(holds.root,CARRIER.chains);
   try{await prepareModelShaders({meshes:[shell,single,sprig,clump[0]].filter(Boolean)},{preparation:createBossPreparation({label:'spring-film',scene,isCurrent:current})});}catch(error){if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] prologue programs',error);}
   return current();
 }
 // Where the lens is at the flower, and where it comes to rest: over the road itself, not its edge, where a blade of the map's own stood across the wagon.
 const starts=out=>{out.x=at.x+line.fx*.50-line.fz*.08;out.z=at.z+line.fz*.50+line.fx*.08;},ends=out=>{const a=FILM.spot.along-3.2;out.x=line.x-line.fx*a+line.fz*.55;out.z=line.z-line.fz*a-line.fx*.55;},way0={x:0,z:0},way1={x:0,z:0};
 // The road's own line: {x,z} where the wagon stops, {fx,fz} the way it goes.
 function open(road){
  line={...road};const s=FILM.spot,f=FILM.field,[mr,mu,mf]=FILM.moon;point(s.along,s.right,at);moon.set(line.fz*mr+line.fx*mf,mu,-line.fx*mr+line.fz*mf).normalize();
  // Its way: from the flower out to the road.
  starts(way0);ends(way1);const wx=way1.x-way0.x,wz=way1.z-way0.z,long=wx*wx+wz*wz||1;
  if(single){single.position.copyFrom(at);single.position.y-=.01;single.rotationQuaternion=null;single.rotation.y=Math.atan2(line.fz,-line.fx)+.5;}
  // Round it, thinner toward the road: fixed places (no two visits differ), none before the lens on its way.
  for(let i=0;i<clump.length;i++){
   const a=Math.sin(i*12.9898+4.1)*43758.5453,b=Math.sin(i*78.233+1.7)*12543.123,r=a-Math.floor(a),q=b-Math.floor(b),turn=q*Math.PI*2,far=f.near+(f.far-f.near)*Math.sqrt(r),mesh=clump[i],x=at.x+Math.cos(turn)*far,z=at.z+Math.sin(turn)*far;
   const right=(x-line.x)*line.fz-(z-line.z)*line.fx,along=-((x-line.x)*line.fx+(z-line.z)*line.fz),k=Math.max(0,Math.min(1,((x-way0.x)*wx+(z-way0.z)*wz)/long)),off=right<1.55||Math.abs(right-s.right)<.42&&along<s.along+.35&&along>s.along-1.2||Math.hypot(x-way0.x-wx*k,z-way0.z-wz*k)<FILM.room;
   mesh.setEnabled(!off);if(off)continue;const size=.62+.46*q;mesh.position.set(x,height(x,z)-.01,z);mesh.rotationQuaternion=null;mesh.rotation.y=turn*3;mesh.scaling.setAll(size);
  }
 }
 function enter(name){shot=name;time=0;dryness=-1;const hand=name==='hand';shell?.setEnabled(name!=='title');if(paint)paint.alpha=1;single?.setEnabled(!hand);for(const mesh of clump)mesh.visibility=1;if(name==='bloom'){dried(1);hour=FILM.night;}
  body?.show?.(hand);bearer?.show?.(hand);sprig?.setEnabled(hand&&!!body?.ready);}
 // The lens. Returns whether the shot has a picture of its own.
 function look(name,t,eye,aim){
  if(!line)return false;
  if(name==='hand'){
   // The arm that hangs, the ends of her white plait beside it, and what the hand holds; whole she would hang in the air (main, 2026-12-28). Steady: she sways in it, the lens does not (no place of hers is asked for).
   const h=point(FILM.carried.along,FILM.carried.right,eye),k=ease((t-1.2)/5.2),V=FILM.view,put=(a,b,to)=>{const r=lerp(a[0],b[0],k),u=lerp(a[1],b[1],k),f=lerp(a[2],b[2],k);to.set(h.x+line.fz*r+line.fx*f,h.y+u,h.z-line.fx*r+line.fz*f);};
   put(V.aim[0],V.aim[1],aim);put(V.eye[0],V.eye[1],palm);eye.copyFrom(palm);shell?.position.copyFrom(eye);shell?.scaling.setAll(FILM.shell);return true;
  }
  const B=FILM.bloom,late=name==='title'?1:0,go=late||span(t,B.leave),base=at.y;
  // Close to it, from down the road, so that the road lies behind it; then past it and on to the road.
  const push=.09*ease(t/6);eye.set(lerp(way0.x-line.fx*push,way1.x,go),0,lerp(way0.z-line.fz*push,way1.z,go));
  // What grows on its way leans aside (nature-meadow.js): a stem right before the lens lay across the whole picture.
  if(world())world().meadowBrush=brush;brush.x=eye.x;brush.z=eye.z;brush.y=base;brush.r=FILM.brush;
  const W=line.wagon,tx=W?W.x+line.fx*1.5:at.x-line.fx*14,tz=W?W.z+line.fz*1.5:at.z-line.fz*14,ty=(W?.y??base)+1.35;
  // While it is dry its heads hang low; the lens comes up with them.
  const up=late||span(t,B.colour),low=tall*lerp(.50,.62,up),see=tall*lerp(.54,.88,up),turn=late||span(t,[B.leave[0]-.6,B.leave[1]-1.2]);aim.set(lerp(at.x,tx,turn),lerp(base+see,ty,turn),lerp(at.z,tz,turn));eye.y=lerp(base+low,height(eye.x,eye.z)+.86,go);
  shell?.position.copyFrom(eye);shell?.scaling.setAll(FILM.shell);return true;
 }
 const palm=new Vector3(),reach={left:null,right:new Vector3()};
 function update(dt,name){
  if(name!==shot)enter(name);time+=dt;
  if(name!=='bloom')return;const B=FILM.bloom,dark=1-span(time,B.dark);dried(1-span(time,B.colour));
  if(paint){paint.alpha=dark;if(dark<=.002&&shell.isEnabled())shell.setEnabled(false);}
  // The night runs back round it. A few times a second: each is a sky, a sun and its shadows.
  const to=lerp(FILM.night,FILM.morning,span(time,B.hours));if((wait-=dt)<=0&&hours&&Math.abs(to-hour)>.02){wait=.07;hour=to;hours(to);}
 }
 // Her, after every other layer of the frame: carried at a walk.
 function draw(dt){
  if(shot!=='hand'||!body?.ready||!rig||!line)return;const step=time*Math.PI*2*FILM.carried.step,C=FILM.carried;
  // A slow walk: down and up with each step, a little from side to side.
  const lift=.012*Math.cos(step*2),aside=.012*Math.sin(step);
  point(C.along,C.right,one);one.yaw=Math.atan2(line.fx,line.fz);const ground=one.y;one.y+=C.high+lift;one.x+=line.fz*aside;one.z-=line.fx*aside;const cx=one.x,cz=one.z;
  if(bearer?.ready){const [r,f]=C.bearer;bearer.play('Casual_Walk',{rate:C.step*1.05});bearer.at(cx+line.fz*r+line.fx*f,ground+lift*.5,cz-line.fx*r+line.fz*f,Math.atan2(-line.fz,line.fx));bearer.pose(dt);arms?.apply(1);bearer.live(dt);}
  body.play('Idle_Stand',{rate:0,time:.2,loop:true});body.at(one.x,one.y,one.z,one.yaw);body.pose(dt);body.record?.living?.shut?.(1);
  // Laid across whoever carries her.
  const node=body.root;Quaternion.RotationAxisToRef(SIDE,-Math.PI/2+.012*Math.sin(step+.5),flat);node.rotationQuaternion.multiplyToRef(flat,node.rotationQuaternion);node.position.x+=line.fx*.75;node.position.z+=line.fz*.75;node.computeWorldMatrix(true);
  // The arm swings after the step, a little late.
  const [r,u,f]=C.wrist,late=.016*Math.sin(step-.9),W=reach.right;W.set(cx+line.fz*(r+late*.6)+line.fx*(f+late),ground+u+lift*.8,cz-line.fx*(r+late*.6)+line.fz*(f+late));
  rig.apply(dt,{facing:one.yaw,reach,cut:time<.05});body.live(dt);plait?.apply(1);
  const wrist=sprig?rig.find(m('RightHand')):null;if(!wrist)return;
  // The stem goes from between thumb and fingers out toward her feet; its head hangs.
  if(!holder){holder=new TransformNode('v04-film-grip',scene);holder.rotationQuaternion=new Quaternion();sprig.parent=holder;Y.set(line.fx*.92-line.fz*.16,-.36,line.fz*.92+line.fx*.16).normalize();X.set(0,-1,0);Vector3.CrossToRef(X,Y,Z).normalize();Vector3.CrossToRef(Y,Z,X);Matrix.FromXYZAxesToRef(X,Y,Z,axes);Quaternion.FromRotationMatrixToRef(axes,holder.rotationQuaternion);holder.scaling.setAll(FILM.held);}
  wrist.computeWorldMatrix(true);const p=wrist.absolutePosition,t=HELD.tie.right,sx=Math.sin(one.yaw),c=Math.cos(one.yaw),l=rig.left;
  holder.position.set(p.x+sx*t[1]+c*l*t[2]-Y.x*.035,p.y+t[0]-Y.y*.035,p.z+c*t[1]-sx*l*t[2]-Y.z*.035);
 }
 function close(){
  if(world()?.meadowBrush===brush)world().meadowBrush=null;
  scene=null;job=null;shot=null;line=null;hour=null;for(const mesh of clump)mesh.dispose();clump=[];
  single=sprig=null;for(const asset of flowers)asset.dispose();flowers=[];holder?.dispose();holder=null;rest=bent=null;
  body?.dispose();bearer?.dispose();body=bearer=null;rig=arms=plait=null;shell?.dispose();shell=null;paint?.dispose();paint=null;
 }
 return {prepare,open,update,look,draw,close,has:name=>FILM_SHOTS.includes(name),
  /** Its people and things of this map stand ready. */get ready(){return !!single;},get active(){return !!line;},set wagon(value){if(line)line.wagon=value;},
  inspect:()=>({shot,time,hour,dry:dryness,dark:paint?.alpha??0,body:!!body?.ready,bearer:!!bearer?.ready,flowers:clump.length}),dispose(){if(disposed)return;close();disposed=true;}};
}
const SIDE=new Vector3(1,0,0),flat=new Quaternion(),X=new Vector3(),Y=new Vector3(),Z=new Vector3(),axes=new Matrix();
