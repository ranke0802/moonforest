// 견습 엘레나 한 몸을 게임 코드 그대로(크롬 없이) 세운다. MODEL=glb 경로로 모델을 바꾼다.
import {readFileSync} from 'node:fs';
export const R=process.env.SRC??"/home/claude/joints/arm/repo/";
const B=await import(R+'node_modules/@babylonjs/core/index.js');export const {TransformNode,Vector3,Quaternion,NullEngine,Scene,ArcRotateCamera,DynamicTexture}=B;
const {createDirectCastWorld,castSpec}=await import(R+'src/v03/cast-direct.js');const {bareCast}=await import(R+'tests/helpers/cast-rig.js');
DynamicTexture.prototype.getContext=()=>null;const w=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented/.test(String(a[1]??a[0])))w(...a);};
export async function make({id='apprentice-elena',model=null}={}){
 const engine=new NullEngine({renderWidth:640,renderHeight:360}),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',-Math.PI/2,1.3,4,new Vector3(0,1,0),scene);
 const spec=castSpec(id),load=model?(s,u,o)=>bareCast.load(s,/fallen|head2|apprentice/.test(String(u))?new URL('file://'+(model.startsWith('/')?model:process.cwd()+'/'+model)):u,o):bareCast.load;
 const world=createDirectCastWorld({scene,lighting:null,shadows:null},spec,{...bareCast,load}),record=await world.add('x',{scale:1});record.living?.lead?.();record.cloth?.lead?.();
 const root=record.encounter.actor,nodes=record.encounter.asset.transformNodes,by=new Map(nodes.map(n=>[n.name.replace('mixamorig:',''),n]));
 const settle=()=>{root.computeWorldMatrix(true);for(const n of root.getDescendants(false))n.computeWorldMatrix?.(true);};
 const meshes=record.encounter.asset.meshes.filter(m=>m.getTotalVertices?.()&&m.skeleton&&!/outline|ink|silhouette|face|lids/i.test(m.name)&&!m.metadata?.moonforestOutline);
 const body=meshes.find(m=>/primitive1|body/.test(m.name))??meshes[0];
 const skin=(m=body)=>{m.skeleton.prepare(true);const p=m.getPositionData(true,true),q=m.computeWorldMatrix(true).m,o=new Float64Array(p.length);for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2];o[i]=x*q[0]+y*q[4]+z*q[8]+q[12];o[i+1]=x*q[1]+y*q[5]+z*q[9]+q[13];o[i+2]=x*q[2]+y*q[6]+z*q[10]+q[14];}return o;};
 // 팔을 편 채 dir(왼쪽 기준 [바깥,위,앞])로 든 자세: 어깨 뼈도 조금 따라 오른다
 function arms(dir,bend=.12){for(const [s,g] of [['Left',1],['Right',-1]]){const A=by.get(s+'Arm'),F=by.get(s+'ForeArm'),H=by.get(s+'Hand'),D=new Vector3(dir[0]*g,dir[1],dir[2]).normalize();
   const aim=(n,c,to)=>{settle();const v=c.getAbsolutePosition().subtract(n.getAbsolutePosition()).normalize(),q=new Quaternion();Quaternion.FromUnitVectorsToRef(v,to,q);const t=q.multiply(n.absoluteRotationQuaternion);n.rotationQuaternion=Quaternion.Inverse(n.parent.absoluteRotationQuaternion).multiply(t).normalize();n.markAsDirty();};
   aim(A,F,D);aim(F,H,D.add(new Vector3(-g*bend*.3,D.y>.5?0:bend,bend)).normalize());}settle();}
 const pose=(clip,time,frames=50,after=null)=>{for(let k=0;k<frames;k++){record.sampler.sample([{clipId:clip,time,weight:1}],0);after?.();root.computeWorldMatrix(true);record.cloth?.update(1/60);}settle();};
 const play=(clip,on,{fps=30,pre=20}={})=>{const T=record.entry.geometry.clipDurations[clip],n=Math.round(T*fps);for(let k=-pre;k<=n;k++){const t=((k/fps)%T+T)%T;record.sampler.sample([{clipId:clip,time:k===n?T-1e-4:t,weight:1}],0);root.computeWorldMatrix(true);record.cloth?.update(1/fps);if(k>=0){settle();on(k/fps,k);}}};
 return {engine,scene,record,root,by,meshes,body,skin,arms,pose,play,settle,clips:record.entry.geometry.clipDurations,dispose(){world.remove();scene.dispose();engine.dispose();}};
}
export const POSES={hang:[.15,-1,0],front:[.05,0,1],side:[1,0,.08],up:[.25,1,.1],down45:[.5,-.8,.35]};
