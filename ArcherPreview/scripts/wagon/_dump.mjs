import {readFileSync,writeFileSync} from 'node:fs';import {NullEngine,Scene,ArcRotateCamera,Vector3} from '@babylonjs/core';
import {createPartyBody} from '../../src/v03/party/party-body.js';import {createDirectCastWorld} from '../../src/v03/cast-direct.js';
import {POSES,createActorPose} from '../../src/v03/party/party-poses.js';import {bareCast} from '../../tests/helpers/cast-rig.js';import {createSitPose} from '../../src/v03/sit-pose.js';
const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
const out={};
function grab(name,root,x,y,z){root.computeWorldMatrix(true);const rows=[];for(const mesh of root.getChildMeshes(false)){if(!mesh.getTotalVertices()||mesh.metadata?.moonforestOutline||/outline|silhouette/i.test(mesh.name)||!mesh.isEnabled())continue;mesh.computeWorldMatrix(true);mesh.skeleton?.prepare(true);
 const p=mesh.getPositionData(true,true),n=mesh.getNormalsData?.(true,true)??mesh.getVerticesData('normal'),u=mesh.getVerticesData('uv'),m=mesh.getWorldMatrix().m,q=[];for(let i=0;i<p.length;i+=3)q.push(p[i]*m[0]+p[i+1]*m[4]+p[i+2]*m[8]+m[12]+x,p[i]*m[1]+p[i+1]*m[5]+p[i+2]*m[9]+m[13]+y,p[i]*m[2]+p[i+1]*m[6]+p[i+2]*m[10]+m[14]+z);
 const N=[];for(let i=0;i<n.length;i+=3)N.push(n[i]*m[0]+n[i+1]*m[4]+n[i+2]*m[8],n[i]*m[1]+n[i+1]*m[5]+n[i+2]*m[9],n[i]*m[2]+n[i+1]*m[6]+n[i+2]*m[10]);rows.push({mesh:mesh.name,p:q,n:N,u:Array.from(u),f:Array.from(mesh.getIndices())});}out[name]=rows;console.log(name,rows.map(r=>r.mesh+' '+r.p.length/3).join(', '));}
async function body(id,height){const b=createPartyBody({world:{scene},id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await b.load();b.show(true);return b;}
const e=await body('apprentice-elena',1.6),rig=createActorPose(e.root,{nodes:e.rig.joints.map(j=>j.node),height:1.6});rig.set(POSES.bench,{cut:true});rig.reset();let raise=0;
for(let i=0;i<60;i++){e.at(0,raise,0,0);e.play('Idle_Stand');e.pose(1/60);raise=rig.apply(1/60,{facing:0});e.root.position.y=raise;e.root.computeWorldMatrix(true);e.record.cloth?.update(1/60);}
grab('elena',e.root,-.31,.955,1.27);
const sit=createSitPose(e.root,{nodes:e.rig.joints.map(j=>j.node)});e.at(0,0,0,0);e.play('Idle_Stand');e.pose(1/60);sit.apply(1,.8);e.root.computeWorldMatrix(true);const up=sit.hipsAbove();grab('sleeper',e.root,0,1.01+.13-up,-1.05);
const d=await body('driver',1.73).catch(x=>{console.log('driver',x.message);return null;});if(d){for(let i=0;i<4;i++){d.at(0,0,0,0);d.play('Sit_Ride',{rate:0,time:0});d.pose(1/60);}grab('driver',d.root,.29,.94,1.34);}
writeFileSync('/home/claude/wt/wagon-work/actors.json',JSON.stringify(out));engine.dispose();process.exit(0);
