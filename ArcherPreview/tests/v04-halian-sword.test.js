// User 2026-12-26: "할리안이 칼을 안차고 있음". The sword of chapter 1's clue hangs in its sheath at his left hip, nothing of him is in it while he stands, talks and walks, and his left hand is on
// the red cord of the hilt when the story says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Matrix,NullEngine,Quaternion,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {readBinaryMapContainer} from '../src/map-container.js';
import {createCinematicPoseSampler} from '../src/cinematic-pose-sampler.js';
import {DIRECT_CAST} from '../src/v03/cast-direct.js';
import {CAST_PROFILES} from '../src/v03/cast-models.js';
import {standWell} from '../src/v03/posture.js';
import {careForClips} from '../src/v03/joint-care.js';
import {HINGES,bonesOf} from '../src/v03/joint-settle.js';
import {FIGHTERS,RACK} from '../src/v03/data/militia.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {SHAPES,WEAPONS,buildShape,seatOf} from '../src/v03/militia/militia-arms.js';
import {createMilitiaBody,loadDrill} from '../src/v03/militia/militia-body.js';
import {decoders} from './helpers/cast-rig.js';
import {createMeter} from './helpers/joint-angles.js';

const ROW=FIGHTERS.halian,read=url=>JSON.parse(readFileSync(url));
async function halian(t){
 await decoders();const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});
 const asset=await readBinaryMapContainer(scene,readFileSync(fileURLToPath(DIRECT_CAST['chief-son'].url)),'',{skipMaterials:true,fileName:'cast.glb'}),root=new TransformNode('halian',scene);root.rotationQuaternion=Quaternion.RotationAxis(Vector3.Up(),.6);root.position.set(3,.2,-2);
 for(const group of asset.animationGroups)group.stop();for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=root;for(const node of [root,...asset.transformNodes])node.computeWorldMatrix(true);
 const id='moonforest-halian';assert.ok(standWell(asset,{id,root,tall:1.8}));careForClips(asset,{id,scene});
 const sampler=createCinematicPoseSampler({actor:root,asset,config:{animations:{idle:'Idle_Stand'}}}),mesh=asset.meshes.filter(m=>m.skeleton&&m.getTotalVertices()),drill=await loadDrill({json:url=>read(url)}),body=createMilitiaBody({drill,root,asset,height:1.8}),rows=bonesOf(asset);
 const names=mesh[0].skeleton.bones.map(b=>b.name.replace(/^.*mixamorig:/,''));
 const parts=mesh.map(m=>{const j=m.getVerticesData('matricesIndices'),w=m.getVerticesData('matricesWeights'),main=[];for(let i=0;i<j.length;i+=4){let k=0;for(let q=1;q<4;q++)if(w[i+q]>w[i+k])k=q;main.push(names[j[i+k]]);}return {m,tri:m.getIndices(),main};});
 const meter=createMeter(rows.map(row=>({name:row.node.name,parent:rows.findIndex(up=>up.node===row.node.parent),bind:Array.from(Matrix.Compose(Vector3.One(),row.restQ,row.restP).m)})),{flexTo:{L:HINGES[id][0],R:HINGES[id][1]}});
 return {scene,asset,body,seconds:name=>{const g=asset.animationGroups.find(g=>g.name===name);return (g.to-g.from)/(g.targetedAnimations[0].animation.framePerSecond||60);},
  at(clip,time){sampler.sample([{clipId:clip,time,weight:1}],0);for(const node of asset.transformNodes)node.computeWorldMatrix(true);},angles:()=>meter.measure(i=>rows[i].node.getWorldMatrix().m),
  // where a thing of the hip's seat is in the world
  hung(spec,points){const {node,turn,place,size}=body.seats.hip(spec,ROW.hip),m=Matrix.Compose(new Vector3(size,size,size),turn,place).multiply(node.computeWorldMatrix(true)&&node.getWorldMatrix());return points.map(p=>Vector3.TransformCoordinates(p,m));},
  skin(of){const out=[];for(const {m,tri,main} of parts){m.skeleton.prepare(true);const p=m.getPositionData(true,false),w=m.computeWorldMatrix(true),v=i=>Vector3.TransformCoordinates(new Vector3(p[i*3],p[i*3+1],p[i*3+2]),w);for(let i=0;i<tri.length;i+=3)if(of.test(main[tri[i]])&&of.test(main[tri[i+1]])&&of.test(main[tri[i+2]]))out.push([v(tri[i]),v(tri[i+1]),v(tri[i+2])]);}return out;}};
}
// How deep a point is in a closed skin: along the three axes, two of which must say inside.
function depth(points,skin){
 let worst=0;for(const p of points){let votes=0,near=9;for(const [u,w,k] of [['y','z','x'],['x','z','y'],['x','y','z']]){
   let over=0,under=0,a=9,b=9;for(const [A,B,C] of skin){const x=p[u]+1.7e-6,y=p[w]+2.3e-6;if(Math.min(A[u],B[u],C[u])>x||Math.max(A[u],B[u],C[u])<x||Math.min(A[w],B[w],C[w])>y||Math.max(A[w],B[w],C[w])<y)continue;const d=(B[w]-C[w])*(A[u]-C[u])+(C[u]-B[u])*(A[w]-C[w]);if(Math.abs(d)<1e-14)continue;
    const s=((B[w]-C[w])*(x-C[u])+(C[u]-B[u])*(y-C[w]))/d,r=((C[w]-A[w])*(x-C[u])+(A[u]-C[u])*(y-C[w]))/d,q=1-s-r;if(s<0||r<0||q<0)continue;const h=s*A[k]+r*B[k]+q*C[k]-p[k];if(h>0){over++;a=Math.min(a,h);}else{under++;b=Math.min(b,-h);}}
   if(over&1&&under&1){votes++;near=Math.min(near,a,b);}}
  if(votes>1)worst=Math.max(worst,near);}
 return worst*1000;
}
test('his sword hangs in its sheath at his left hip and nothing of him is in it: standing, talking, walking, with his hand on it',async t=>{
 const one=await halian(t),sword=WEAPONS[ROW.weapon],sheath=WEAPONS[ROW.sheath];assert.ok(ROW.always&&!RACK.slots.includes(ROW.weapon));assert.deepEqual([sheath.grip,sheath.size,sheath.axis],[sword.grip,sword.size,sword.axis],'the one lies in the other');
 const shape=buildShape(one.scene,'sheath',SHAPES.sheath()),p=shape.mesh.getVerticesData('position'),points=[];for(let i=0;i<p.length;i+=9)points.push(new Vector3(p[i],p[i+1],p[i+2]));
 // Guard, grip and pommel of the model, as wide as they are.
 for(const [x,z] of [[-.17,.066],[-.17,-.066],[-.24,.019],[-.32,.019],[-.42,.031]])for(const y of [.004,.040])points.push(new Vector3(x,y,z));
 const BODY=/^(?!Left(Arm|ForeArm|Hand))/,ARM=/^Left(Arm|ForeArm)$/;let worst=0,arm=0;
 for(const [clip,moments] of [['Idle_Stand',3],['Talk_with_Hands_Open',4],['Touch_Cord',4],['Casual_Walk',8]])for(let i=0;i<moments;i++){one.at(clip,one.seconds(clip)*(i+.3)/moments);const at=one.hung(sword,points);worst=Math.max(worst,depth(at,one.skin(BODY)));arm=Math.max(arm,depth(at,one.skin(ARM)));}
 t.diagnostic(`in his clothes and legs ${worst.toFixed(1)} mm, in his left arm ${arm.toFixed(1)} mm`);assert.ok(worst<4,'in him '+worst);assert.ok(arm<4,'in his arm '+arm);
});
test('his left hand goes to the red cord and stays on it: as he stands, and all the way as he walks; the wrist is no further bent than a wrist is',async t=>{
 const one=await halian(t),sword=WEAPONS[ROW.weapon],cord=[-.30,-.26,-.22].map(x=>new Vector3(x,.022,0)),away=()=>{const at=one.hung(sword,cord),hand=one.skin(/^LeftHand/);let near=9;for(const tri of hand)for(const v of tri)for(const c of at)near=Math.min(near,Vector3.Distance(v,c));return near;};
 one.at('Idle_Stand',.5);assert.ok(away()>.024,'it hangs beside it before '+away());const long=one.seconds('Touch_Cord');assert.ok(long>10);
 for(const [clip,from,to] of [['Touch_Cord',1.5,10],['Casual_Walk',0,one.seconds('Casual_Walk')]])for(let i=0;i<6;i++){one.at(clip,from+(to-from)*i/6);const a=one.angles();assert.ok(away()<.018,clip+' '+away());assert.ok(Math.abs(a['L.wristFlex'])<42&&Math.abs(a['L.wristSide'])<24,clip+' '+a['L.wristFlex'].toFixed(0)+' '+a['L.wristSide'].toFixed(0));assert.ok(Math.abs(a['L.elbowSide'])<8);}
 one.at('Touch_Cord',long-.02);assert.ok(away()>.024,'and lets go');
});
test('the story asks for it where Elena sees it, and he does it of himself in a talk',()=>{
 const {QUESTS,DIALOGUES}=elenaJournal('ko'),step=QUESTS.find(q=>q.id==='E22').steps.find(s=>s.id==='arrive'),line=DIALOGUES['c2-arrive'].findIndex(row=>/붉은 끈/.test(row.text));
 assert.ok(line>0);assert.equal(step.shots[line].on,'halian');assert.equal(step.shots[line].act.halian,'Touch_Cord');assert.equal(step.shots[line-1].act.halian,'Touch_Cord','his hand is on its way before');assert.equal(CAST_PROFILES['chief-son'].habit,'Touch_Cord');
});
