// The arms of the village (0.4, 2026-12-24): what stands in the rack behind the west tower, what is in somebody's fists or on his
// back, and the rope of the watch bell. The swords and the hammer are models the game has; the spears, the hay fork, the rack, the
// rope and the bandages are simple shapes made here (one mesh each, colours in the vertices, the same paint and ink as any prop).
//
// One weapon is one thing: it is moved from the rack to the hand to the back over a fraction of a second, never made twice.
// Lifetime: the map visit. createArms() loads behind the arrival cover, dispose() releases every model, shape and paint.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {CreateBoxVertexData} from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import {CreateCylinderVertexData} from '@babylonjs/core/Meshes/Builders/cylinderBuilder.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {dressProp,loadPropModel} from '../prop-models.js';
import {lightenCast} from '../cast-lighter.js';
import {fastOn} from '../../fast-switch.js';
import {BELL,RACK} from '../data/militia.js';

// axis: from the grip to the point, in the model's own space; edge: which way its edge (a hammer's face) looks; grip: what lies in
// the right fist; size: metres per unit; reach: metres from that fist to where it strikes; down: it stands in the rack on its
// point; foot: metres from the grip to its lowest end there; round: the radius where the hands are (data/militia-grips.js was worked out for it).
export const WEAPONS=Object.freeze({
 longsword:Object.freeze({round:.015,model:'arms-longsword',axis:[0,-1,0],edge:[1,0,0],grip:[0,.66,0],size:.55,reach:.88,down:true,foot:.885}),
 'soldier-sword':Object.freeze({round:.015,model:'arms-soldier-sword',axis:[0,-1,0],edge:[1,0,0],grip:[0,.66,0],size:.54,reach:.86,down:true,foot:.87}),
 'halian-sword':Object.freeze({round:.015,model:'halian-sword',axis:[1,0,0],edge:[0,0,1],grip:[-.29,.025,0],size:1.08,reach:.8,down:true,foot:.80}),
 // Its sheath, in the sword's own measure and place: whatever seat the one has at his hip the other has too (user 2026-12-26: "할리안이 칼을 안차고 있음").
 'halian-sheath':Object.freeze({round:.02,shape:'sheath',axis:[1,0,0],edge:[0,0,1],grip:[-.29,.025,0],size:1.08,reach:.8,foot:.8}),
 hammer:Object.freeze({round:.017,model:'forge-hammer',axis:[-1,0,0],edge:[0,1,0],grip:[-.45,0,0],size:1.65,reach:.58,down:true,foot:.63}),
 spear:Object.freeze({round:.0195,shape:'spear',axis:[0,1,0],edge:[1,0,0],grip:[0,-.03,0],size:1,reach:1.2,foot:.19}),
 'chief-spear':Object.freeze({round:.0215,shape:'boar-spear',axis:[0,1,0],edge:[1,0,0],grip:[0,-.03,0],size:1,reach:1.2,foot:.19}),
 fork:Object.freeze({round:.019,shape:'fork',axis:[0,1,0],edge:[1,0,0],grip:[0,-.03,0],size:1,reach:1.1,foot:.19}),
});
// The two swords a warrior may carry, on somebody else's back; the hammer and Halian's sword are prop-models.js's own.
const MODELS=Object.freeze({
 'arms-longsword':Object.freeze({url:new URL('../models/basic-longsword.glb',import.meta.url),outline:'sword',pixels:.4}),
 'arms-soldier-sword':Object.freeze({url:new URL('../models/soldier-sword.glb',import.meta.url),outline:'sword',pixels:.4}),
});
const GLIDE=.26;
const WOOD='#7b5a3b',DARK='#5a4230',IRON='#9aa0a6',EDGE='#c9ced2',WRAP='#6e3f35',LINEN='#d9cfb8';

// ---- shapes: parts [vertex data, colour, matrix] in one mesh ----
const at=(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>Matrix.Compose(new Vector3(sx,sy,sz),Quaternion.FromEulerAngles(rx,ry,rz),new Vector3(x,y,z));
const rod=(length,low,high,sides=8)=>CreateCylinderVertexData({height:length,diameterBottom:low*2,diameterTop:high*2,tessellation:sides});
const box=(x,y,z)=>CreateBoxVertexData({width:x,height:y,depth:z});
export function buildShape(scene,name,parts){
 const all=new VertexData();all.positions=[];all.normals=[];all.indices=[];all.colors=[];all.uvs=[];
 for(const [data,hex,matrix] of parts){
  const base=all.positions.length/3,color=Color3.FromHexString(hex).toLinearSpace();if(matrix)data.transform(matrix);
  for(let i=0;i<data.positions.length;i+=3){all.positions.push(data.positions[i],data.positions[i+1],data.positions[i+2]);all.normals.push(data.normals[i],data.normals[i+1],data.normals[i+2]);all.colors.push(color.r,color.g,color.b,1);all.uvs.push(0,0);}
  for(const i of data.indices)all.indices.push(base+i);
 }
 const mesh=new Mesh(name,scene),paint=new PBRMaterial(name+'-paint',scene);all.applyToMesh(mesh);paint.albedoColor=Color3.White();paint.metallic=0;paint.roughness=1;mesh.material=paint;mesh.hasVertexAlpha=false;
 const materials=new Set([paint]);let gone=false;
 return {mesh,meshes:[mesh],skeletons:[],transformNodes:[],animationGroups:[],rootNodes:[mesh],own(material){if(material)materials.add(material);},
  dispose(){if(gone)return;gone=true;for(const one of this.meshes.slice())if(!one.isDisposed())one.dispose(false,false);for(const material of materials)material.dispose(false,false);this.meshes.length=0;}};
}
export const shapeParts=Object.freeze({at,rod,box});
export const SHAPES={
 // A leaf blade on an ash shaft, bound where the hands lie.
 spear:()=>[[rod(1.12,.016,.014),WOOD,at(0,.35,0)],[rod(.26,.0195,.0195),WRAP,at(0,-.05,0)],[rod(.04,.02,.018),DARK,at(0,-.20,0)],[rod(.09,.021,.017),IRON,at(0,.93,0)],
  [rod(.10,.012,.045,4),EDGE,at(0,1.02,0,0,Math.PI/4,0,1,1,.3)],[rod(.20,.045,.001,4),EDGE,at(0,1.17,0,0,Math.PI/4,0,1,1,.3)]],
 // The old hunter's spear, with its cross bar and a strip of red cloth.
 'boar-spear':()=>[[rod(1.11,.018,.016),DARK,at(0,.335,0)],[rod(.25,.0215,.0215),'#4c5a46',at(0,-.05,0)],[rod(.10,.023,.019),IRON,at(0,.91,0)],[box(.20,.022,.022),IRON,at(0,.93,0)],
  [rod(.08,.014,.05,4),EDGE,at(0,1.0,0,0,Math.PI/4,0,1,1,.3)],[rod(.23,.05,.001,4),EDGE,at(0,1.155,0,0,Math.PI/4,0,1,1,.3)],[rod(.07,.021,.024),'#8b2f2a',at(0,.84,0)]],
 fork:()=>[[rod(1.05,.016,.014),WOOD,at(0,.305,0)],[rod(.25,.019,.019),LINEN,at(0,-.05,0)],[rod(.07,.019,.017),IRON,at(0,.85,0)],[box(.17,.022,.02),IRON,at(0,.89,0)],
  [rod(.25,.009,.004,6),IRON,at(-.08,1.0,0)],[rod(.25,.009,.004,6),IRON,at(0,1.01,0)],[rod(.25,.009,.004,6),IRON,at(.08,1.0,0)]],
 // Leather over wood, dark iron at the mouth and the point (as the guard of the sword: brighter, it was taken for bare blade), and the two loops it hangs from the belt by. Along x, as his sword is.
 sheath:()=>{
  const iron='#5a5c61',rim='#76797f',flat=.44,y=.022,lies=(x,o=0)=>at(x,y,o,0,0,-Math.PI/2,flat,1,1);
  return [[rod(.40,.0350,.0385,10),'#4a3226',lies(.075)],[rod(.18,.0250,.0350,10),'#4a3226',lies(.365)],[rod(.050,.0415,.0420,10),iron,lies(-.118)],[rod(.012,.0440,.0440,10),rim,lies(-.139)],[rod(.075,.0175,.0275,10),iron,lies(.440)],[rod(.020,.004,.0175,10),rim,lies(.487)],
   [rod(.030,.0405,.0405,10),'#6b4a34',lies(-.065)],[rod(.026,.0385,.0390,10),'#6b4a34',lies(.085)]];
 },
 rack:()=>{
  const out=[];for(const x of [-.86,.86])out.push([box(.09,1.12,.09),DARK,at(x,.54,-.10,-.10,0,0)],[box(.08,.09,.52),DARK,at(x,.045,.02)]);
  out.push([box(1.84,.08,.06),WOOD,at(0,.99,-.13)],[box(1.84,.07,.05),WOOD,at(0,.56,-.10)],[box(1.70,.05,.20),WOOD,at(0,.075,.10)]);
  for(let i=0;i<=6;i++)out.push([box(.035,.06,.10),DARK,at((i-3)*.27,.99,-.075)]);return out;
 },
};
// The turn that lays a model's axis along `a` and its edge toward `e`.
const X=new Vector3(),Y=new Vector3(),Z=new Vector3(),M=new Matrix(),A=new Quaternion(),B=new Quaternion();
const frame=(a,e,out)=>{X.copyFrom(a).normalize();Y.copyFrom(e);Y.subtractInPlace(X.scale(Vector3.Dot(X,Y))).normalize();Vector3.CrossToRef(X,Y,Z);Matrix.FromXYZAxesToRef(X,Y,Z,M);Quaternion.FromRotationMatrixToRef(M,out);return out;};
export function layAlong(spec,a,e){const from=frame(Vector3.FromArray(spec.axis),Vector3.FromArray(spec.edge),A).clone(),to=frame(a,e,B);return to.multiply(from.conjugateInPlace()).normalize();}
// {turn, place}: where a weapon sits in the space of `parent`; scale: that space's metres.
export function seatOf(spec,a,e,grip,unit=1){
 const turn=layAlong(spec,a,e),place=Vector3.FromArray(spec.grip).scaleInPlace(-spec.size).applyRotationQuaternionInPlace(turn).addInPlace(grip);return {turn,place:place.scaleInPlace(unit),size:spec.size*unit};
}
export function createArms({scene,world=null,wanted=null,rack=RACK,bell=BELL,heightAt=()=>0,load,prepare=true}={}){
 const controller=new AbortController(),assets=[],lighters=[],weapons=new Map(),signal=controller.signal;let disposed=false,stand=null,rope=null;
 async function bring(id){
  const spec=WEAPONS[id];let asset;
  if(spec.model)asset=await loadPropModel(scene,spec.model,{signal,load,prepare,...(MODELS[spec.model]?{spec:MODELS[spec.model]}:{})});else{asset=buildShape(scene,'v04-arms-'+id,SHAPES[spec.shape]());await dressProp(scene,asset,{outline:'sword',pixels:.4},{signal,prepare});}
  if(disposed){asset.dispose();return;}
  assets.push(asset);const node=new TransformNode('v04-arms-'+id,scene);node.rotationQuaternion=new Quaternion();for(const root of asset.rootNodes)root.parent=node;node.setEnabled(false);
  if(world&&MODELS[spec.model]&&fastOn('smalllod'))lighters.push(lightenCast(world,{encounter:{asset,actor:node}},spec.reach||1,{key:'arms-'+spec.model,cull:false,smallest:2500}));
  weapons.set(id,createWeapon(id,spec,node));
 }
 // One weapon and the seat it has now. It never hangs from a body's joints (a body that goes would take it along): it is set where
 // its seat is each time the body has been posed.
 function createWeapon(id,spec,node){
  let seat=null,where=null,left=0,parent=null;const fromP=new Vector3(),fromQ=new Quaternion(),toP=new Vector3(),toQ=new Quaternion(),toS=new Vector3(),W=new Matrix(),L=new Matrix(),S=new Vector3();
  return {
   id,spec,node,get where(){return where;},get moving(){return left>0;},
   // seat: {node, turn, place, size} (seatOf in the space of a joint, the rack or the body's root); name: 'rack' | 'hand' | 'back' | 'hip' |
   // 'ground'. Over a moment, unless `cut`.
   put(name,to,{cut=false}={}){
    if(disposed||name===where&&to.node===parent)return;const glide=!cut&&where!==null&&node.isEnabled(false);
    if(glide){fromP.copyFrom(node.position);fromQ.copyFrom(node.rotationQuaternion);left=GLIDE;}else left=0;
    where=name;seat=to;parent=to.node;node.setEnabled(true);this.step(0);
   },
   // Once a drawn frame, after the body it belongs to is posed. sink: how far the root it stands beside has come down.
   // sway: a turn about a point of the world, on top of its seat (a sheath that swings).
   step(dt,sink=0,sway=null){
    if(disposed||!parent||parent.isDisposed?.())return;S.setAll(seat.size);Matrix.ComposeToRef(S,seat.turn,seat.place,L);parent.computeWorldMatrix(true);L.multiplyToRef(parent.getWorldMatrix(),W);W.decompose(toS,toQ,toP);if(sink)toP.y-=sink;if(sway){sway.turn.multiplyToRef(toQ,B);toQ.copyFrom(B);toP.subtractInPlace(sway.at).rotateByQuaternionToRef(sway.turn,toP);toP.addInPlace(sway.at);}
    left=Math.max(0,left-dt);const u=1-left/GLIDE,k=left>0?u*u*(3-2*u):1;node.scaling.copyFrom(toS);
    if(k>=1){node.position.copyFrom(toP);node.rotationQuaternion.copyFrom(toQ);}else{Vector3.LerpToRef(fromP,toP,k,node.position);node.position.y+=Math.sin(Math.PI*k)*.07;Quaternion.SlerpToRef(fromQ,toQ,k,node.rotationQuaternion);}
   },
   // A told picture puts whoever stands about under the ground (stage-director.js): what he wears goes with him. Until 2026-12-24
   // Jeffrey's sword stayed in the air behind Joachim's shoulder.
   gone(){
    if(disposed||!parent||parent.isDisposed?.()||where!=='back'&&where!=='hip'&&where!=='hand')return;
    parent.computeWorldMatrix(true);const under=parent.getAbsolutePosition().y<-30||parent.isEnabled?.()===false;/* or he is left out of a told picture (cast-models.js veil) */if(under===node.isEnabled(false))node.setEnabled(!under);
   },
   // Nobody has it and it has no place in the rack: out of sight.
   loose(){parent=seat=where=null;left=0;node.setEnabled(false);},
  };
 }
 // Its place in the rack: on its point or its butt, leaning back against the beam.
 function rackSeat(id){
  const i=rack.slots.indexOf(id),spec=WEAPONS[id];if(i<0)return null;const lean=.13,up=new Vector3(0,Math.cos(lean),-Math.sin(lean)),x=(i-(rack.slots.length-1)/2)*.27;
  return {node:stand,...seatOf(spec,spec.down?up.scale(-1):up,new Vector3(1,0,0),new Vector3(x,.10,.12).addInPlace(up.scale(spec.foot)))};
 }
 async function scenery(){
  const asset=buildShape(scene,'v04-arms-rack',SHAPES.rack());await dressProp(scene,asset,{outline:'scarecrow',pixels:.45},{signal,prepare});if(disposed){asset.dispose();return;}
  assets.push(asset);stand=new TransformNode('v04-arms-rack',scene);asset.mesh.parent=stand;stand.position.set(rack.x,heightAt(rack.x,rack.z),rack.z);stand.rotation.y=rack.yaw;stand.computeWorldMatrix(true);
  // The bell's rope: hung from its top end, it swings with the bell.
  const ground=heightAt(5.4,55.7),top=new Vector3(bell.top[0],ground+bell.top[1],bell.top[2]),low=new Vector3(bell.x,heightAt(bell.x,bell.z)+.95,bell.z),run=low.subtract(top),length=run.length();
  const line=buildShape(scene,'v04-bell-rope',[[rod(length,.013,.013,6),'#a48a5f',at(0,-length/2,0)],[rod(.13,.022,.026,6),'#8c6f45',at(0,-length+.05,0)]]);await dressProp(scene,line,{outline:'sword',pixels:.35},{signal,prepare});if(disposed){line.dispose();return;}
  assets.push(line);rope=new TransformNode('v04-bell-rope',scene);line.mesh.parent=rope;rope.position.copyFrom(top);rope.rotationQuaternion=Quaternion.FromUnitVectorsToRef(new Vector3(0,-1,0),run.normalize(),new Quaternion());rope.metadata={hang:rope.rotationQuaternion.clone(),length,top:top.y};rope.computeWorldMatrix(true);
 }
 const ids=wanted??Object.keys(WEAPONS),failed=error=>{if(!disposed&&error?.name!=='AbortError')console.warn('[MoonForest 0.4] village arms unavailable',error);};
 const ready=Promise.all([...ids.map(id=>bring(id).catch(failed)),rack?scenery().catch(failed):null]).then(()=>{if(!disposed)for(const id of weapons.keys())api.store(id,{cut:true});return !disposed;});
 const api={
  ready,weapons,get:id=>weapons.get(id)??null,get stand(){return stand;},get rope(){return rope;},
  // Back to its place in the rack (one that has none there is out of sight).
  store(id,options){const weapon=weapons.get(id),seat=stand&&rackSeat(id);if(!weapon)return;if(seat)weapon.put('rack',seat,options);else weapon.loose();},
  dispose(){if(disposed)return;disposed=true;controller.abort();for(const l of lighters.splice(0))l.dispose();for(const asset of assets)asset.dispose();for(const {node} of weapons.values())node.dispose(true);weapons.clear();assets.length=0;stand?.dispose(true);rope?.dispose(true);stand=rope=null;},
 };
 return api;
}

// ---- a strip of linen round a head or a forearm ----
// The band follows what is there: the outermost skin of the joint in a slab is measured all round, the cloth lies half a centimetre over it.
const P=new Vector3();
export function wrapJoint(scene,asset,node,{from,to,name='v04-bandage',turns=22,over=.006,unit=1}){
 const skeleton=asset.skeletons?.[0],bones=skeleton?.bones??[],index=bones.findIndex(bone=>(bone.getTransformNode?.()??bone._linkedTransformNode)===node);if(index<0)return null;
 const inverse=bones[index].getAbsoluteInverseBindMatrix(),rows=Array.from({length:3},()=>new Float32Array(turns)),span=(to-from)/2;let found=0;
 for(const mesh of asset.meshes){
  if(!mesh.skeleton||mesh.metadata?.moonforestOutline||/silhouette|outline/i.test(mesh.name))continue;const p=mesh.getVerticesData('position'),j=mesh.getVerticesData('matricesIndices'),w=mesh.getVerticesData('matricesWeights');if(!p||!j||!w)continue;
  for(let i=0;i<p.length/3;i++){
   let share=0;for(let k=0;k<4;k++)if(j[i*4+k]===index)share+=w[i*4+k];if(share<.5)continue;
   Vector3.TransformCoordinatesFromFloatsToRef(p[i*3],p[i*3+1],p[i*3+2],inverse,P);P.scaleInPlace(unit);const row=Math.round((P.y-from)/span);if(row<0||row>2||Math.abs(P.y-from-row*span)>span*.75)continue;
   const r=Math.hypot(P.x,P.z);if(r>=.25)continue;const a=Math.round((Math.atan2(P.x,P.z)/(Math.PI*2)+1)*turns)%turns;rows[row][a]=Math.max(rows[row][a],r);found++;
  }
 }
 if(found<12)return null;
 // Gaps take their neighbours' breadth; what one lock of hair sticks out is smoothed away.
 for(const row of rows){for(let pass=0;pass<turns;pass++)for(let i=0;i<turns;i++)if(!row[i])row[i]=Math.max(row[(i+1)%turns],row[(i+turns-1)%turns])*.98;const was=row.slice();for(let i=0;i<turns;i++)row[i]=was[i]*.6+(was[(i+1)%turns]+was[(i+turns-1)%turns])*.2+over;}
 if(rows.some(row=>row.some(r=>!(r>over))))for(const row of rows)for(let i=0;i<turns;i++)if(!(row[i]>over*1.5))row[i]=Math.max(...rows.map(r=>r[i]),.03);
 const data=new VertexData(),positions=[],normals=[],indices=[],lines=[[from,0],[from+span*.5,.5],[from+span*.62,.62],[from+span,1],[to-span*.5,1.5],[to-span*.38,1.62],[to,2]];
 lines.forEach(([y,k],n)=>{const a=Math.floor(Math.min(k,1.999)),f=k-a,step=n===2||n===5?.004:0;for(let i=0;i<=turns;i++){const t=i%turns,r=rows[a][t]*(1-f)+rows[a+1][t]*f+step,angle=t/turns*Math.PI*2;positions.push(Math.sin(angle)*r,y+Math.sin(angle*1+n)*.003,Math.cos(angle)*r);normals.push(Math.sin(angle),0,Math.cos(angle));}});
 const wide=turns+1;for(let n=0;n<lines.length-1;n++)for(let i=0;i<turns;i++){const a=n*wide+i,b=a+1,c=a+wide,d=c+1;indices.push(a,c,b,b,c,d);}
 data.positions=positions;data.normals=normals;data.indices=indices;const band=buildShape(scene,name,[[data,LINEN,null]]);band.wide=Math.max(...rows.map(row=>Math.max(...row)));return band;
}
