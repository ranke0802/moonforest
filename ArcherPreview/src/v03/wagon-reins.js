// The driver's reins (user 2026-12-23, both chapters: "컷씬에서 마부가 마차 끌 때 고삐가 없네"): a bridle on the wagon horse's head, a bit at
// its mouth, two straps along the neck, through a ring on the harness pad each, and back to the driver's two fists, between which
// what is left of them hangs in a short loop. Who holds them: wagon-horse.js `reins.hold(grip)`; let go, they fall over the shafts,
// and to the ground beside a horse that lies down.
//
// One mesh, one material, one draw. Everything is worked out in the horse root's own frame once a frame, after every pose of it
// (onBeforeCameraRender), into one position buffer; nothing is allocated. The ink line is in the same mesh: a hull turned inside out.
import {writeVertices} from '../vertex-write.js';
import {BoundingInfo,Matrix,Mesh,PBRMaterial,Quaternion,Vector3,VertexBuffer} from '@babylonjs/core';
import {applyMonsterToon} from '../monster-toon.js';
import {createStance} from './villager-stance.js';
import {HINGES} from './joint-settle.js';

// Laid on the shipped head by scripts/cast-rig/bridle-fit.mjs: [x,y,z, the surface's normal] in the head joint's bind coordinates,
// the left half. cheek: from the poll behind the ears down to the bit; nose and brow: from the front round to the side.
const CHEEK=[[0,-3.088,-4.373,0,-.677,-.734],[2.469,-3.075,-2.176,.691,-.58,-.43],[3.467,-2.788,-.382,.722,-.674,-.159],[4.084,-1.657,.775,.898,-.438,.052],[4.852,.371,.917,.974,-.225,-.03],[5.026,3.199,.936,.95,-.01,-.2],[5.145,6.291,1.068,.99,-.067,-.123],[4.714,9.533,1.164,.943,.257,-.211],[3.472,12.627,1.215,.976,.21,-.062],[3.073,15.228,1.24,.977,.212,-.04],[2.77,17.204,1.232,.986,.03,-.164]];
const NOSE=[[0,13.21,-3.664,0,.08,-.997],[2.053,13.211,-2.66,.828,.084,-.554],[2.961,13.228,-.845,.953,.217,-.213],[3.417,13.203,.792,.976,.021,-.216],[3.736,13.244,2.545,.98,.1,.1],[2.95,13.177,4.383,.907,-.177,.381],[1.713,13.221,5.96,.674,.165,.72],[0,13.203,6.38,0,.024,.998]];
const BROW=[[0,3.424,-6.668,0,.185,-.95],[2.635,3.205,-4.409,.542,.042,-.839],[4.599,2.673,-2.597,.931,-.207,-.301],[4.77,1.952,-.3,.95,-.25,.079],[5.028,1.386,.773,.985,-.105,.135]];
// The bit's ring at the mouth's corner (riding-reins.js, the same horse) and the pad's ring, in the chest joint's coordinates.
const BIT=[3.32,18.3,2.2],BIT_RING=.95,TERRET=[6,15.41,-9.648],TERRET_RING=1.15;
// Metres. strap: half its width and half its thickness; the horse's own scale turns the first two groups' units into metres.
const STRAP=Object.freeze({wide:.0125,thick:.0035}),FRONT=9,BACK=11,LOOP=5,SIDES=4;
// The two straps in the horse root's frame (x to its left, z ahead). loose: over the shaft and down beside it, from the ring back.
export const REINS=Object.freeze({
 beside:.25,body:.38,sagFront:.035,back:2.06,sag:[.02,.072],loop:.15,fall:.55,ink:.6,
 loose:[[.17,1.63,.20],[.24,1.585,.12],[.31,1.50,.04],[.37,1.39,-.03],[.415,1.27,-.09],[.455,1.17,-.13],[.51,1.105,-.155],[.545,1.02,-.17],[.553,.93,-.18],[.553,.84,-.19],[.55,.76,-.195],[.548,.69,-.20],[.548,.63,-.205],[.55,.58,-.21],[.552,.54,-.215]],
});
// Where the pad's ring is on a horse that stands: the loose straps are given for that.
const RING_AT=[.141,1.645,.262];
const LEATHER=[.12,.07,.04],BRASS=[.46,.33,.15],INK=[.012,.010,.012];
const POINTS=FRONT+BACK+LOOP;

// How he holds them: elbows at his sides, the fists before his belly, thumbs up (villager-stance.js: [up, front, left]).
export const REINS_STANCE=Object.freeze({
 Left:Object.freeze({arm:Object.freeze([-1,.26,.06]),fore:Object.freeze([.06,1,-.34]),hand:Object.freeze([-.04,1,-.12]),thumb:Object.freeze([1,.12,-.10]),curl:1.02,fist:true}),
 Right:Object.freeze({arm:Object.freeze([-1,.26,-.06]),fore:Object.freeze([.06,1,.34]),hand:Object.freeze([-.04,1,.12]),thumb:Object.freeze([1,.12,.10]),curl:1.02,fist:true}),
});

// The driver's two hands on the reins: apply(weight) over the seated clip, then where the strap goes into each fist (over the
// first finger) and out of it (under the last).
export function createReinsGrip(root,nodes){
 const stance=createStance(root,nodes,REINS_STANCE,{hinge:HINGES['moonforest-coachman']});if(!stance)return null;
 const find=name=>nodes.find(node=>node.name==='mixamorig:'+name||node.name.endsWith(' mixamorig:'+name)||node.name.endsWith('.mixamorig:'+name))??null;
 const hands=['Left','Right'].map(side=>({hand:find(side+'Hand'),ring:['Middle1','Middle3','Pinky1','Pinky3'].map(k=>find(side+'Hand'+k)),into:new Vector3(),out:new Vector3()}));
 if(hands.some(h=>!h.hand||h.ring.some(node=>!node)))return null;
 const sum=new Vector3(),axis=new Vector3(),inverse=new Matrix(),at=[new Vector3(),new Vector3(),new Vector3(),new Vector3()];let measured=false;
 // Once, on the closed fist: its hollow is the middle of the finger joints, its length runs from the little finger to the first.
 function measure(){
  for(const h of hands){
   h.hand.computeWorldMatrix(true);for(const node of h.ring)node.computeWorldMatrix(true);const [m1,m3,p1,p3]=h.ring.map(node=>node.absolutePosition);
   sum.copyFrom(m1).addInPlace(m3).addInPlace(p1).addInPlace(p3).scaleInPlace(.25);axis.copyFrom(m1).addInPlace(m3).subtractInPlace(p1).subtractInPlace(p3).normalize();
   h.hand.getWorldMatrix().invertToRef(inverse);Vector3.TransformCoordinatesToRef(axis.scale(.040).addInPlace(sum),inverse,h.into);Vector3.TransformCoordinatesToRef(axis.scale(-.052).addInPlace(sum),inverse,h.out);
  }
  measured=true;
 }
 return {
  apply(weight,sway=0,swayRight=sway){stance.apply(weight,sway,swayRight);if(!measured&&weight>=1)measure();},
  get ready(){return measured;},
  // World places: [left in, left out, right in, right out].
  places(){for(let i=0;i<2;i++){const h=hands[i],m=h.hand.computeWorldMatrix();Vector3.TransformCoordinatesToRef(h.into,m,at[i*2]);Vector3.TransformCoordinatesToRef(h.out,m,at[i*2+1]);}return at;},
 };
}

// His body on the bench. roll, nod: radians the back gives with the wagon; flick: seconds and radians (snap) of a move of the reins, `every` so many seconds.
export const SEAT=Object.freeze({roll:.011,nod:.010,flick:.9,snap:.075,every:7,spread:6});
// Shoulders turned to look aside: their share of the way, radians at most, and how quickly they come round.
export const TURN=Object.freeze({share:.42,most:.52,pace:9});
// The back leans, the neck takes most of it back, so that the eyes stay where they are.
function createTrunk(root,nodes){
 const find=name=>nodes.find(node=>node.name==='mixamorig:'+name||node.name.endsWith(' mixamorig:'+name)||node.name.endsWith('.mixamorig:'+name))??null,back=find('Spine')??find('Spine1'),neck=find('Neck');if(!back?.rotationQuaternion||!neck?.rotationQuaternion)return null;
 const ahead=new Vector3(),across=new Vector3(),c=new Quaternion(),FRONT_=new Vector3(0,0,1),a=new Quaternion(),b=new Quaternion(),world=new Quaternion(),inverse=new Quaternion();
 const lean=(node,roll,nod,turn=0)=>{
  node.computeWorldMatrix(true);Quaternion.RotationAxisToRef(ahead,roll,a);Quaternion.RotationAxisToRef(across,nod,b);a.multiplyToRef(b,world);if(turn){Quaternion.RotationAxisToRef(Vector3.UpReadOnly,turn,c);c.multiplyToRef(world,a);world.copyFrom(a);}world.multiplyToRef(node.absoluteRotationQuaternion,a);
  Quaternion.InverseToRef(node.parent.absoluteRotationQuaternion,inverse);inverse.multiplyToRef(a,node.rotationQuaternion);node.rotationQuaternion.normalize();node.markAsDirty();
 };
 return {apply(roll,nod,turn=0){const w=root.getWorldMatrix();Vector3.TransformNormalToRef(FRONT_,w,ahead);ahead.normalize();Vector3.TransformNormalToRef(Vector3.RightReadOnly,w,across);across.normalize();lean(back,roll,nod,turn);lean(neck,-roll*.8,-nod*.8);}};
}

// Who drives: the pose over his seated clip while he does, and the reins in his hands. getReins(): wagon-horse.js `reins`.
export function createReinsman(getReins){
 let man=null,grip=null,trunk=null,of=null,beat=0,pace=0,going=0,call=4,flick=-1,aside=0,turned=0,turning=0;
 const take=(root,asset)=>{if(of!==root){of=root;const nodes=asset?.transformNodes??[];grip=createReinsGrip(root,nodes);trunk=createTrunk(root,nodes);}return grip;};
 // His body gives with the wagon, his head stays; his hands go with the horse's step, a little, each in its own time, and now and then he moves the reins on its back.
 // Standing, with his breath. All of it is slow and round and comes and goes with the pace (`going`): nothing in it can tremble.
 const pose=(root,asset,dt)=>{
  beat+=dt;turning+=(TURN.pace*TURN.pace*(aside-turned)-2*TURN.pace*turning)*Math.min(dt,.05);turned+=turning*Math.min(dt,.05);if(Math.abs(aside-turned)<.002&&Math.abs(turning)<.02){turned=aside;turning=0;}going+=(Math.min(1,pace/.8)-going)*(1-Math.exp(-dt*1.6));const g=take(root,asset);
  trunk?.apply(going*(SEAT.roll*Math.sin(beat*2.1)+SEAT.roll*.5*Math.sin(beat*3.4+1.1)),going*(SEAT.nod*Math.sin(beat*2.7+.6)+SEAT.nod*.4*Math.sin(beat*4.6))+(1-going)*.004*Math.sin(beat*.9),turned);
  if(flick>=0){flick+=dt/SEAT.flick;if(flick>=1)flick=-1;}else if(going>.5&&(call-=dt)<=0){flick=0;call=SEAT.every+Math.random()*SEAT.spread;}
  const still=.007*Math.sin(beat*1.4),snap=flick>=0?SEAT.snap*Math.sin(Math.PI*flick)**2:0;
  g?.apply(1,still*(1-going)+going*.022*Math.sin(beat*6.3)+snap,still*(1-going)+going*.022*Math.sin(beat*6.3+.7)+snap*.7);return 0;
 };
 // He is himself under it (cast-models.js): he looks about, and at whom he speaks to.
 pose.rides=true;
 return {
  // Every frame while he drives (speed: metres a second).
  drive(member,speed=0){
   pace=speed;if(member!==man){this.leave();man=member;of=grip=trunk=null;going=Math.min(1,speed/.8);member?.visual?.overlay?.(pose);}
   getReins()?.hold(grip);
  },
  // He turns on his bench to something at his side (radians from the way he drives, + to his right): the shoulders take a part of it, the neck does the rest (cast-models.js look).
  // Gives back how far the shoulders go, which is as much further as his face can look.
  // The eyes and the neck are first: the shoulders set off gently and come to rest gently. at once: under a cut.
  face(angle=0,atOnce=false){aside=Math.max(-TURN.most,Math.min(TURN.most,angle*TURN.share));if(atOnce){turned=aside;turning=0;}return Math.abs(turned);},
  // They slip out of his hands; the pose is somebody else's from here (story-driver-lift.js).
  letGo(){man=null;aside=turned=turning=0;getReins()?.hold(null);},
  leave(){const was=man;this.letGo();if(was)try{was.visual.overlay?.(null);}catch{/* his model has gone */}},
  // His arms leave them over the first moments of the fall. weight 1 .. 0.
  ease(root,asset,weight){take(root,asset)?.apply(weight);},
 };
}

const clamp=(v,lo,hi)=>v<lo?lo:v>hi?hi:v,ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);

// root: the horse's root node; nodes: its joints; like: the harness mesh (its material's side); heightAt: the ground.
export function createWagonReins({scene,root,nodes,like=null,heightAt=()=>0}){
 const head=nodes.find(node=>node.name==='head'),chest=nodes.find(node=>node.name==='chest'),neck=nodes.find(node=>node.name==='neck2');if(!head||!chest||!neck)return null;
 // ----- what never changes: rigid straps (in a joint's units) and the triangles -----
 const rigid=[];  // {joint, closed, rows:[x,y,z,nx,ny,nz], wide, thick, color}
 const mirror=rows=>rows.map(([x,y,z,a,b,c])=>[-x,y,z,-a,b,c]),whole=rows=>[...mirror(rows).reverse(),...rows.slice(1)];
 rigid.push({joint:head,rows:whole(CHEEK),wide:.42,thick:.17,color:LEATHER},{joint:head,closed:true,rows:whole(NOSE).slice(0,-1),wide:.50,thick:.17,color:LEATHER},{joint:head,rows:whole(BROW),wide:.40,thick:.17,color:LEATHER});
 for(const sign of [1,-1]){
  const ring=(at,radius,joint)=>({joint,closed:true,wide:.17,thick:.17,color:BRASS,rows:Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,y=Math.cos(a),z=Math.sin(a);return [sign*at[0],at[1]+y*radius,at[2]+z*radius,0,y,z];})});
  rigid.push(ring(BIT,BIT_RING,head),ring(TERRET,TERRET_RING,chest));
 }
 const rings=rigid.reduce((n,one)=>n+one.rows.length,0)+POINTS*2,vertices=rings*SIDES*2;
 const positions=new Float32Array(vertices*3),normals=new Float32Array(vertices*3),colors=new Float32Array(vertices*4),indices=[];
 // Corners of the cross-section: across the strap, then off the surface.
 const CORNER=[[1,-1],[1,1],[-1,1],[-1,-1]],DIAGONAL=Math.SQRT1_2;
 // The rigid rings' vertices before the joint moves them, and the way the ink stands off them.
 const base=new Float32Array((rings-POINTS*2)*SIDES*3),off=new Float32Array(base.length);
 const a=new Vector3(),b=new Vector3(),n=new Vector3(),across=new Vector3();let ring0=0;
 function sew(first,count,closed,color){
  for(let i=0;i<count;i++)for(let j=0;j<SIDES;j++)for(let hull=0;hull<2;hull++){const v=((first+i)*SIDES*2+hull*SIDES+j)*4,c=hull?INK:color;colors[v]=c[0];colors[v+1]=c[1];colors[v+2]=c[2];colors[v+3]=1;}
  for(let i=0;i<(closed?count:count-1);i++){const p=(first+i)*SIDES*2,q=(first+(i+1)%count)*SIDES*2;
   for(let j=0;j<SIDES;j++){const k=(j+1)%SIDES;indices.push(p+j,p+k,q+j,p+k,q+k,q+j);const h=SIDES;indices.push(p+h+j,q+h+j,p+h+k,p+h+k,q+h+j,q+h+k);}}
 }
 for(const one of rigid){
  const {rows,closed=false}=one,count=rows.length;one.first=ring0;
  for(let i=0;i<count;i++){
   const row=rows[i],before=rows[closed?(i+count-1)%count:Math.max(0,i-1)],after=rows[closed?(i+1)%count:Math.min(count-1,i+1)];
   a.set(after[0]-before[0],after[1]-before[1],after[2]-before[2]).normalize();n.set(row[3],row[4],row[5]);n.subtractInPlace(a.scaleToRef(Vector3.Dot(n,a),b)).normalize();Vector3.CrossToRef(n,a,across);
   for(let j=0;j<SIDES;j++){const [w,t]=CORNER[j],v=((ring0+i)*SIDES+j)*3,off3=[across.x*w+n.x*t,across.y*w+n.y*t,across.z*w+n.z*t];
    for(let k=0;k<3;k++){const o=[across.x,across.y,across.z][k]*w*one.wide+[n.x,n.y,n.z][k]*(t+1)*one.thick;base[v+k]=row[k]+o;off[v+k]=off3[k]*DIAGONAL;}}
  }
  sew(ring0,count,closed,one.color);ring0+=count;
 }
 const straps=ring0;for(let side=0;side<2;side++)sew(straps+side*POINTS,POINTS,false,LEATHER);
 // ----- the mesh -----
 const mesh=new Mesh('v03-wagon-reins',scene),source=new PBRMaterial('v03-wagon-reins',scene);
 source.metallic=0;source.roughness=.7;source.backFaceCulling=true;if(like?.material)source.sideOrientation=like.material.sideOrientation;if(like?.sideOrientation!==undefined)mesh.sideOrientation=like.sideOrientation;
 mesh.setVerticesData(VertexBuffer.PositionKind,positions,true);mesh.setVerticesData(VertexBuffer.NormalKind,normals,true);mesh.setVerticesData(VertexBuffer.ColorKind,colors);mesh.setIndices(indices);
 mesh.material=source;try{applyMonsterToon({meshes:[mesh]});}catch(error){console.warn('[MoonForest 0.4] reins toon skipped',error);}
 if(mesh.material!==source)source.dispose();mesh.metadata={...mesh.metadata,characterStyleOverrideGroup:'wolf'};
 mesh.parent=root;mesh.isPickable=false;mesh.receiveShadows=true;mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1.8,-.6,-3.4),new Vector3(1.8,3,2)));
 // ----- a frame -----
 const inverse=new Matrix(),H=new Matrix(),C=new Matrix(),N=new Matrix(),line=new Float32Array(POINTS*2*3),held=new Float32Array(POINTS*2*3),p=new Vector3(),q=new Vector3(),t=new Vector3(),lateral=new Vector3(),thin=new Vector3(),wide=new Vector3(),M=new Vector3(),fist=[new Vector3(),new Vector3(),new Vector3(),new Vector3()];
 let grip=null,taken=false,free=9,normalsSet=false,disposed=false,nUnit=1;
 const put=(i,x,y,z)=>{i*=3;line[i]=x;line[i+1]=y;line[i+2]=z;};
 const ground=(x,z)=>{const m=root.getWorldMatrix().m;return heightAt(x*m[0]+z*m[8]+m[12],x*m[2]+z*m[10]+m[14])-m[13];};
 // From the bit through the pad's ring: always so. Then to his fist and the loop, or loose.
 function run(side,down){
  const sign=side?-1:1,at=side*POINTS;
  Vector3.TransformCoordinatesFromFloatsToRef(sign*(BIT[0]+.25),BIT[1]-.75,BIT[2]+.55,H,p);Vector3.TransformCoordinatesFromFloatsToRef(sign*TERRET[0],TERRET[1],TERRET[2],C,q);
  // Bowed out along the neck's side, most where it is broad: as far from its middle as it is thick, however it is bent.
  const nx=N.m[0]/nUnit,ny=N.m[1]/nUnit,nz=N.m[2]/nUnit,o=sign*((p.x+(q.x-p.x)*.6-N.m[12])*nx+(p.y+(q.y-p.y)*.6-N.m[13])*ny+(p.z+(q.z-p.z)*.6-N.m[14])*nz),bow=sign*clamp(REINS.beside-o,.02,.32);
  for(let i=0;i<FRONT;i++){const k=i/FRONT,c=Math.sin(Math.PI*Math.pow(k,1.35)),x=p.x+(q.x-p.x)*k+nx*bow*c,z=p.z+(q.z-p.z)*k+nz*bow*c;let y=p.y+(q.y-p.y)*k+ny*bow*c-REINS.sagFront*c;if(down>0)y=Math.max(y,ground(x,z)+.012);put(at+i,x,y,z);}
  if(taken){
   // Slack hangs between the pad and his hands, clear of the back; more of it when the horse rears.
   const into=fist[side*2],out=fist[side*2+1],d=Vector3.Distance(q,into),sag=clamp(Math.sqrt(Math.max(0,.375*d*(REINS.back+.06-d))),REINS.sag[0],REINS.sag[1]+Math.max(0,q.y-1.72)*.45);
   for(let i=0;i<BACK;i++){const k=i/(BACK-1),c=4*k*(1-k);put(at+FRONT+i,q.x+(into.x-q.x)*k,q.y+(into.y-q.y)*k-sag*c,q.z+(into.z-q.z)*k);}
   // Out of the fist and down to the middle of the loop.
   M.copyFrom(fist[1]).addInPlace(fist[3]).scaleInPlace(.5);
   for(let i=0;i<LOOP;i++){const k=i/(LOOP-1),f=1-k;put(at+FRONT+BACK+i,out.x+(M.x-out.x)*k*k,out.y+(M.y-out.y)*k-REINS.loop*(1-f*f*f),out.z+(M.z-out.z)*k);}
   return;
  }
  // Loose. Upright: over the shaft; down: off the pad to the ground and back along it, in a slack curve. Off his hands it falls there.
  const fall=free>=REINS.fall?1:free/REINS.fall,drop=fall*fall,behind=lateral.y>0?-1:1,cx=C.m[12],cy=C.m[13];
  for(let i=0;i<BACK+LOOP;i++){
   const row=REINS.loose[Math.min(i,REINS.loose.length-1)],w=i*3,hung=1-ease(i/6);let x=sign*row[0]+(q.x-sign*RING_AT[0])*hung,y=row[1]+(q.y-RING_AT[1])*hung,z=row[2]+(q.z-RING_AT[2])*hung;if(i===0){x=q.x;y=q.y;z=q.z;}
   if(down>0){
    const s=i/(BACK+LOOP-1),gx=q.x+behind*(.10+.34*ease(s*2.4)+.05*Math.sin(s*9+side*1.7))+.05*side,gz=q.z-1.2*s,gy=Math.max(ground(gx,gz)+.012,q.y*(1-ease(i/3)));
    // Round the horse's body while it goes down or gets up: the one of the side that comes to lie on top slides over the back.
    const a0=Math.atan2((x-cx)*behind,y-cy),a1=Math.atan2((gx-cx)*behind,gy-cy),r0=Math.hypot(x-cx,y-cy),r1=Math.hypot(gx-cx,gy-cy),turn=a0+(a1-a0)*down,on=Math.min(1,Math.min(down,1-down)*8),far=Math.max(Math.min(r0+(r1-r0)*down,REINS.body+(1-on)*2+Math.max(0,Math.abs(turn)-1.2)*2),on*REINS.body*(i>2?.95:i?.8:0));
    x=cx+Math.sin(turn)*far*behind;y=cy+Math.cos(turn)*far;z+=(gz-z)*down;if(i>0)y=Math.max(y,ground(x,z)+.012);
   }
   // By the pad they are with it at once, at their ends last.
   if(drop<1){const o=(at+FRONT)*3+w,k=1-(1-drop)*Math.min(1,i/5);x=held[o]+(x-held[o])*k;y=held[o+1]+(y-held[o+1])*k;z=held[o+2]+(z-held[o+2])*k;}
   put(at+FRONT+i,x,y,z);
  }
 }
 function tube(first,count,ink){
  for(let i=0;i<count;i++){
   const o=(first+i)*3,u=(first+Math.max(0,i-1))*3,v=(first+Math.min(count-1,i+1))*3;t.set(line[v]-line[u],line[v+1]-line[u+1],line[v+2]-line[u+2]).normalize();
   // Its flat side looks out from the horse; where it runs across, up.
   thin.copyFrom(lateral);let d=Vector3.Dot(thin,t);if(Math.abs(d)>.93){thin.set(thin.x*.3,thin.y+1,thin.z);d=Vector3.Dot(thin,t);}thin.subtractInPlace(t.scaleToRef(d,b)).normalize();Vector3.CrossToRef(thin,t,wide);
   for(let j=0;j<SIDES;j++){const w=CORNER[j][0],h=CORNER[j][1],vertex=((straps+first+i)*SIDES*2+j)*3,hull=vertex+SIDES*3,ox=wide.x*w*STRAP.wide+thin.x*h*STRAP.thick,oy=wide.y*w*STRAP.wide+thin.y*h*STRAP.thick,oz=wide.z*w*STRAP.wide+thin.z*h*STRAP.thick,nx=(wide.x*w+thin.x*h)*DIAGONAL,ny=(wide.y*w+thin.y*h)*DIAGONAL,nz=(wide.z*w+thin.z*h)*DIAGONAL;
    positions[vertex]=line[o]+ox;positions[vertex+1]=line[o+1]+oy;positions[vertex+2]=line[o+2]+oz;positions[hull]=line[o]+ox+nx*ink;positions[hull+1]=line[o+1]+oy+ny*ink;positions[hull+2]=line[o+2]+oz+nz*ink;
    if(!normalsSet){normals[vertex]=normals[hull]=nx;normals[vertex+1]=normals[hull+1]=ny;normals[vertex+2]=normals[hull+2]=nz;}}
  }
 }
 const prevKey=new Float64Array(20);let hasPrevKey=false;
 function update(){
  if(disposed||!root.isEnabled())return;const camera=scene.activeCamera,eye=camera?.globalPosition,rootAt=root.computeWorldMatrix().m;
  const rx=rootAt[12],ry=rootAt[13],rz=rootAt[14],dx=eye?rx-eye.x:0,dy=eye?ry-eye.y:0,dz=eye?rz-eye.z:0,far=eye?Math.hypot(dx,dy,dz):0;
  // Lying about in the distance or off-screen behind/outside the camera frustum: skip CPU physics and GPU vertex upload.
  if(normalsSet&&!grip&&free>REINS.fall){
   if(far>60)return;
   if(camera&&far>4.5){
    const vm=camera.getViewMatrix().m,ahead=-(dx*vm[2]+dy*vm[6]+dz*vm[10]);
    if(ahead<-3.2)return;
    const tanH=Math.tan((camera.fov??.8)*.5),aspect=scene.getEngine().getAspectRatio(camera)||1.6,pad=3.2;
    const sx=dx*vm[0]+dy*vm[4]+dz*vm[8],sy=dx*vm[1]+dy*vm[5]+dz*vm[9];
    if(Math.abs(sx)>ahead*tanH*aspect+pad||Math.abs(sy)>ahead*tanH+pad)return;
   }
  }
  const engine=scene.getEngine(),dt=Math.min(.1,engine.getDeltaTime()/1000);
  root.getWorldMatrix().invertToRef(inverse);head.computeWorldMatrix().multiplyToRef(inverse,H);chest.computeWorldMatrix().multiplyToRef(inverse,C);neck.computeWorldMatrix().multiplyToRef(inverse,N);nUnit=Math.hypot(N.m[0],N.m[1],N.m[2])||1;
  lateral.set(C.m[0],C.m[1],C.m[2]).normalize();const down=ease((Math.abs(lateral.y)-.2)/.55),px=2*Math.tan((camera?.fov??.8)/2)/(engine.getRenderingCanvas?.()?.clientHeight||engine.getRenderHeight()||540),ink=clamp(REINS.ink*px*Math.max(.5,far-1),.0008,.012);
  const was=taken;taken=!!grip?.ready;if(taken){const w=grip.places();for(let i=0;i<4;i++)Vector3.TransformCoordinatesToRef(w[i],inverse,fist[i]);}
  else if(was){held.set(line);free=0;}else free+=dt;
  // When loose reins have finished falling and neither horse head/chest/neck nor outline width moved visibly (<0.5px at distance), skip redundant CPU tube build and GPU vertex upload.
  if(normalsSet&&!taken&&!was&&free>REINS.fall){
   const hm=H.m,cm=C.m,nm=N.m,subPx=far>12?Math.min(.006,far*px*.45):5e-4,inkTol=far>12?8e-4:2e-4;
   if(hasPrevKey&&Math.abs(prevKey[0]-ink)<inkTol&&Math.abs(prevKey[1]-down)<1e-4&&Math.abs(prevKey[2]-hm[12])+Math.abs(prevKey[3]-hm[13])+Math.abs(prevKey[4]-hm[14])+Math.abs(prevKey[5]-hm[0])+Math.abs(prevKey[6]-hm[5])+Math.abs(prevKey[7]-hm[10])+Math.abs(prevKey[8]-cm[12])+Math.abs(prevKey[9]-cm[13])+Math.abs(prevKey[10]-cm[14])+Math.abs(prevKey[11]-cm[0])+Math.abs(prevKey[12]-cm[5])+Math.abs(prevKey[13]-cm[10])+Math.abs(prevKey[14]-nm[12])+Math.abs(prevKey[15]-nm[13])+Math.abs(prevKey[16]-nm[14])<subPx)return;
   prevKey[0]=ink;prevKey[1]=down;prevKey[2]=hm[12];prevKey[3]=hm[13];prevKey[4]=hm[14];prevKey[5]=hm[0];prevKey[6]=hm[5];prevKey[7]=hm[10];prevKey[8]=cm[12];prevKey[9]=cm[13];prevKey[10]=cm[14];prevKey[11]=cm[0];prevKey[12]=cm[5];prevKey[13]=cm[10];prevKey[14]=nm[12];prevKey[15]=nm[13];prevKey[16]=nm[14];hasPrevKey=true;
  }else hasPrevKey=false;
  run(0,down);run(1,down);
  for(const one of rigid){
   const m=(one.joint===head?H:C).m,unit=Math.hypot(m[0],m[1],m[2]),grow=ink/unit;
   for(let i=0;i<one.rows.length;i++)for(let j=0;j<SIDES;j++){
    const from=((one.first+i)*SIDES+j)*3,vertex=((one.first+i)*SIDES*2+j)*3;
    for(let hull=0;hull<2;hull++){const g=hull*grow,x=base[from]+off[from]*g,y=base[from+1]+off[from+1]*g,z=base[from+2]+off[from+2]*g,o=vertex+hull*SIDES*3;
     positions[o]=x*m[0]+y*m[4]+z*m[8]+m[12];positions[o+1]=x*m[1]+y*m[5]+z*m[9]+m[13];positions[o+2]=x*m[2]+y*m[6]+z*m[10]+m[14];
     if(!normalsSet){const X=off[from],Y=off[from+1],Z=off[from+2];normals[o]=(X*m[0]+Y*m[4]+Z*m[8])/unit;normals[o+1]=(X*m[1]+Y*m[5]+Z*m[9])/unit;normals[o+2]=(X*m[2]+Y*m[6]+Z*m[10])/unit;}}
   }
  }
  tube(0,POINTS,ink);tube(POINTS,POINTS,ink);
  if(!normalsSet){normalsSet=true;mesh.updateVerticesData(VertexBuffer.NormalKind,normals,false);}
  writeVertices(mesh,VertexBuffer.PositionKind,positions);
 }
 const observer=scene.onBeforeCameraRenderObservable.add(update);
 return {
  mesh,update,line,
  // A grip (createReinsGrip): in his hands from now on. null: he lets go of them.
  hold(value){grip=value??null;},
  get held(){return taken;},
  dispose(){if(disposed)return;disposed=true;grip=null;scene.onBeforeCameraRenderObservable.remove(observer);const paint=mesh.material;mesh.dispose();paint?.dispose();},
 };
}
