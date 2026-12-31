// The palm and the fur, through the whole meeting (src/v03/pet-meeting.js): she turns, the animal walks up and stands where it stands, she goes down and strokes it, on ground that is even and on ground that is not.
// v04-pet-touch.test.js measures joints and the hand's nearest skin with the animal set in its place by hand; here it is the middle of the palm itself, and the animal comes by itself (the author, 2026-12-31, of the
// film: her hand is in the air before the dog's head).
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createPetBonds} from '../src/v03/pet-bond.js';
import {createPetMeeting} from '../src/v03/pet-meeting.js';
import {STROKES,strokeAt,touchAt} from '../src/v03/pet-touch.js';
import {createVillagePets,VILLAGE_PETS} from '../src/v03/village-pets.js';
import {partyStage} from './helpers/party-stage.js';
import {petModel,rikaStanding,skinsOf} from './helpers/pet-stage.js';

const STEP=1/60;
// Whoever is played, on a bare map: {scene, actor, skins, party, model, frame(before, after)}.
async function rika(t){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,4,Vector3.Zero(),scene);t.after(()=>{scene.dispose();engine.dispose();});
 const {rig,stance,pose}=await rikaStanding(scene);
 return {scene,actor:rig.root,party:null,model:rig.container,sheath:stance.scabbardAnchor,skins:skinsOf(rig.container.meshes.filter(mesh=>!/Shield|Oathblade/i.test(mesh.name))),frame(first,last){first();pose(STEP);last();}};
}
async function other(t,id){
 const real=console.warn;console.warn=()=>{};t.after(()=>{console.warn=real;});const stage=await partyStage(t);stage.battle.encounters=[];stage.battle.combatCount=0;stage.party.set({members:[id],active:id});assert.equal(await stage.party.prepare(),true);
 return {scene:stage.scene,actor:stage.hero.root,party:stage.party,model:stage.hero.container,sheath:null,stage,get skins(){return this.own??=skinsOf(stage.party.body(id).record.encounter.asset.meshes);},frame(first,last){first();stage.frame();last();}};
}
// The fur round a hand: its triangles in a box, and how far a point is from them, + over it, - under it. (Under: below the topmost fur there. The four nets have cracks and turned triangles: neither the side of the
// nearest one nor a single ray can be trusted, so four rays close by have to say it, three of them the same.)
function furIn(skin,lo,hi){
 const o=skin.out,T=skin.tri,list=[],low=[],JIT=[[.0021,.0013],[-.0017,.0023],[-.0023,-.0011],[.0012,-.0019]];for(let t=0;t<T.length;t+=3){const a=T[t]*3,b=T[t+1]*3,c=T[t+2]*3;let near=true;for(let k=0;k<3&&near;k++)near=Math.max(o[a+k],o[b+k],o[c+k])>lo[k]-.07&&Math.min(o[a+k],o[b+k],o[c+k])<hi[k]+.07;if(near)list.push(a,b,c);}
 const top=(x,z)=>{let best=-9;for(let t=0;t<list.length;t+=3){const a=list[t],b=list[t+1],c=list[t+2],cx=o[c],cz=o[c+2],d=(o[b+2]-cz)*(o[a]-cx)+(cx-o[b])*(o[a+2]-cz);if(Math.abs(d)<1e-14)continue;const s=((o[b+2]-cz)*(x-cx)+(cx-o[b])*(z-cz))/d,r=((cz-o[a+2])*(x-cx)+(o[a]-cx)*(z-cz))/d;if(s>=0&&r>=0&&s+r<=1)best=Math.max(best,s*o[a+1]+r*o[b+1]+(1-s-r)*o[c+1]);}return best;};void low;
 return (x,y,z)=>{
  let best=9;for(let t=0;t<list.length;t+=3){
   const a=list[t],b=list[t+1],c=list[t+2],ax=o[a],ay=o[a+1],az=o[a+2],ux=o[b]-ax,uy=o[b+1]-ay,uz=o[b+2]-az,vx=o[c]-ax,vy=o[c+1]-ay,vz=o[c+2]-az,wx=x-ax,wy=y-ay,wz=z-az,uu=ux*ux+uy*uy+uz*uz,uv=ux*vx+uy*vy+uz*vz,vv=vx*vx+vy*vy+vz*vz,wu=wx*ux+wy*uy+wz*uz,wv=wx*vx+wy*vy+wz*vz,d=uu*vv-uv*uv;
   if(d<1e-20)continue;let s=(vv*wu-uv*wv)/d,r=(uu*wv-uv*wu)/d;
   if(s<0||r<0||s+r>1){const p=Math.max(0,Math.min(1,wu/uu)),q=Math.max(0,Math.min(1,wv/vv)),e=Math.max(0,Math.min(1,(wv-wu+uu-uv)/(uu-2*uv+vv)));let least=99;for(const [S,R] of [[p,0],[0,q],[1-e,e]]){const f=(wx-S*ux-R*vx)**2+(wy-S*uy-R*vy)**2+(wz-S*uz-R*vz)**2;if(f<least){least=f;s=S;r=R;}}}
   best=Math.min(best,(wx-s*ux-r*vx)**2+(wy-s*uy-r*vy)**2+(wz-s*uz-r*vz)**2);
  }
  best=Math.sqrt(best);if(best>.06)return best;let under=0;for(const [dx,dz] of JIT)if(top(x+dx,z+dz)>y)under++;return under>2?-best:best;
 };
}
// (a picture of it for the one who works on this: from her right side and from above her, two views in one)
function draw(name,skins,at,yaw,write){
 const W=560,H=480,px=300,buf=new Uint8Array(W*2*H*3).fill(235);const f=[Math.sin(yaw),0,Math.cos(yaw)],r=[-Math.cos(yaw),0,Math.sin(yaw)];
 for(const [v,[X,Y,Z]] of [[0,[f,[0,1,0],r]],[1,[r,f,[0,1,0]]]]){const zb=new Float32Array(W*H).fill(-99);
  skins.forEach((s,k)=>{const o=s.out,T=s.tri,pet=k===skins.length-1,P=i=>{const x=o[i*3]-at.x,y=o[i*3+1]-at.y,z=o[i*3+2]-at.z;return [140+px*(x*X[0]+y*X[1]+z*X[2])+(v?140:0),(v?330:H-30)-px*(x*Y[0]+y*Y[1]+z*Y[2]),x*Z[0]+y*Z[1]+z*Z[2]];};
   for(let t=0;t<T.length;t+=3){const a=P(T[t]),b=P(T[t+1]),c=P(T[t+2]),x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));const d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(d)<1e-6)continue;
    const nx=(b[1]-a[1])*(c[2]-a[2])*px-(b[2]-a[2])*px*(c[1]-a[1]),ny=(b[2]-a[2])*px*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])*px,nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),l=Math.hypot(nx,ny,nz)||1,g=.45+.55*Math.abs(nz/l*.7-ny/l*.6),name=s.names?.[s.top[T[t]]]??'',col=pet?[230,150,70]:HAND.test(name)?[240,120,140]:/cloth/.test(name)?[190,185,205]:[205,190,190];
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/d,w=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/d;if(u<0||w<0||u+w>1)continue;const z=u*a[2]+w*b[2]+(1-u-w)*c[2],q=y*W+x;if(z<=zb[q])continue;zb[q]=z;const e=(y*W*2+x+v*W)*3;for(let k=0;k<3;k++)buf[e+k]=Math.min(255,col[k]*g);}}});}
 write(name+'.ppm',Buffer.concat([Buffer.from(`P6 ${W*2} ${H} 255\n`),Buffer.from(buf)]));
}
const HAND=/^RightHand|^hand_\w+R$/;
async function meet(who,id,animal,mode,rise,{log=null}={}){
 const {scene,actor,party}=who,model=await petModel(scene,animal),config=VILLAGE_PETS.find(p=>p.id===animal),home=config.origin,story={dialogueOpen:false,chatting:false,pictured:false,sceneActive:false,touch:false,people:[],keepsOut:()=>false,puff(){},guide(){}};
 actor.position.set(home[0],0,home[1]-1.3);actor.rotation.y=.5;
 // Even ground, or a slope that begins at her feet and is `rise` higher where the animal will stand.
 const heightAt=(x,z)=>rise*Math.max(-.5,Math.min(1.2,(z-actor.position.z)/.9));
 const world=who.stage?.world??{scene};Object.assign(world,{scene,terrain:{heightAt},navigation:{free:()=>true,segmentClear:()=>true,constrain(){},steer:(a,b)=>b,findFree:p=>p},riding:{active:false,phase:'on-foot'},v03:{story,party},warriorScabbard:party?undefined:{swordInScabbard:true,scabbardAnchor:who.sheath}});
 const bag={'pet-treat':9},bonds=createPetBonds({storage:{getItem:()=>null,setItem(){}}}),battle=who.stage?.battle??{combatCount:0,encounters:[]},host=createVillagePets(world,{bonds,battle,models:{[animal]:animal},view:{prepare(){},hidden:()=>false},load:async()=>model});
 const meeting=createPetMeeting({world,bonds,doc:null,api:{getPlayer:()=>actor,battle,playerModel:()=>who.model,getController:()=>({state:'idle'}),forwardYaw:()=>0,move:()=>({x:0,y:0}),bag:()=>bag,spend:()=>true,weapon:()=>null}});meeting.attach(host);
 const frame=()=>who.frame(()=>{host.update(STEP,actor.position);meeting.update(STEP);meeting.restore();},()=>meeting.pose(STEP));
 for(let i=0;i<30;i++){frame();await new Promise(done=>setImmediate(done));}
 const pet=host.residents.find(p=>p.config.id===animal);assert.ok(pet.visual,'the animal is there');assert.equal(meeting.begin(mode,pet),true,`${id}, ${animal}: it may be met`);
 const run=meeting.running,at=new Vector3(),normal=new Vector3(),rows=[];let frames=0,came=null,seconds=0;
 while(meeting.running===run&&seconds<12){
  frame();seconds+=STEP;frames++;if(came===null&&pet.arrived)came=run.t;const down=(mode==='pet'?.98:1.0)+(run.kneels?.48:0),hold=mode==='pet'?1.7:2.1;if(run.t<down||run.t>down+hold||meeting.running!==run)continue;
  if(rows.length&&run.t-rows.at(-1).t<1/20)continue;
  const skin=model.skins[0];skin.update();run.body.palmAt(at,normal,mode==='pet'?run.body.spec.palm:run.body.spec.food);
  // Where it was to be.
  const S=STROKES[animal],W={},want=new Vector3();touchAt(W,mode,run.t,run.kneels);if(mode==='pet'){const k=strokeAt({},animal,W.along);pet.visual.body.pointToRef(k.up,k.ahead,true,want,k.aside);}else pet.visual.body.pointToRef(S.mouth[0],S.mouth[1],false,want);
  const yaw=actor.rotation.y,dx=at.x-want.x,dz=at.z-want.z,miss=[at.y-want.y,dx*Math.sin(yaw)+dz*Math.cos(yaw),-(dx*Math.cos(yaw)-dz*Math.sin(yaw))];
  // The skin of the palm itself (the hand without its fingers, on the side the palm looks), and of the whole hand.
  const H=run.body.hand.absolutePosition,near=[],lo=[at.x,at.y,at.z],hi=[at.x,at.y,at.z],finger=new Vector3(),thumb=new Vector3();run.body.palmAt(finger,thumb,[1,0,0]);finger.subtractInPlace(H);Vector3.CrossToRef(finger,normal,thumb);
  for(const s of who.skins){s.update();if(!s.names)continue;for(let i=0;i<s.n;i++){const name=s.names[s.top[i]]??'';if(!HAND.test(name))continue;const q=[s.out[i*3],s.out[i*3+1],s.out[i*3+2]],r=[q[0]-H.x,q[1]-H.y,q[2]-H.z],along=r[0]*finger.x+r[1]*finger.y+r[2]*finger.z,out=r[0]*normal.x+r[1]*normal.y+r[2]*normal.z,aside=r[0]*thumb.x+r[1]*thumb.y+r[2]*thumb.z;near.push([q,/^RightHand$|^hand_R$/.test(name)&&out>.006,along,aside,out]);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q[k]);hi[k]=Math.max(hi[k],q[k]);}}}
  const fur=furIn(skin,lo,hi);let palm=9,hand=9,where='';for(const [q,mine,along,aside,out] of near){const v=fur(...q);if(v<hand){hand=v;where=`${(along*100).toFixed(0)}/${(aside*100).toFixed(0)}/${(out*100).toFixed(1)}`;}if(mine)palm=Math.min(palm,v);}
  if(!rows.length&&process.env.ROWS){const mid=near.filter(([,,along,aside,out])=>Math.abs(along-.075)<.014&&Math.abs(aside)<.014&&out>0).map(r=>(r[4]*100).toFixed(1));log?.(`   ${near.length} points of the hand; skin out of the palm at its middle: ${mid.join(' ')} (written: ${(run.body.spec.palm[2]*100).toFixed(1)}); lengths ${(Math.min(...near.map(r=>r[2]))*100).toFixed(1)} to ${(Math.max(...near.map(r=>r[2]))*100).toFixed(1)}, across ${(Math.min(...near.map(r=>r[3]))*100).toFixed(1)} to ${(Math.max(...near.map(r=>r[3]))*100).toFixed(1)}`);}
  if(process.env.ROOM&&rows.length%6===0){let room=9,part='';const box=[9,-9,9,-9];for(let i=0;i<skin.n;i++){box[0]=Math.min(box[0],skin.out[i*3]);box[1]=Math.max(box[1],skin.out[i*3]);box[2]=Math.min(box[2],skin.out[i*3+2]);box[3]=Math.max(box[3],skin.out[i*3+2]);}for(const s of who.skins)if(s.names)for(let i=0;i<s.n;i++){const name=s.names[s.top[i]]??'';if(HAND.test(name)||/RightForeArm|RightArm|(cloth|arm)_\w*R\w?$/.test(name))continue;const x=s.out[i*3],y=s.out[i*3+1],z=s.out[i*3+2];if(x<box[0]-.12||x>box[1]+.12||z<box[2]-.12||z>box[3]+.12)continue;for(let k=0;k<skin.n;k+=2){const d=(skin.out[k*3]-x)**2+(skin.out[k*3+1]-y)**2+(skin.out[k*3+2]-z)**2;if(d<room){room=d;part=name;}}}log?.(`     at ${run.t.toFixed(2)} ${(Math.sqrt(room)*100).toFixed(1)} cm between the animal and her (${part})`);}
  if(process.env.DRAW&&(rows.length===0||rows.length===13)){const {writeFileSync}=await import('node:fs');draw(process.env.DRAW+`${id}-${animal}-${rise}-${rows.length?'back':'front'}`,[...who.skins,skin],actor.position,actor.rotation.y,writeFileSync);}
  rows.push({t:run.t,middle:fur(at.x,at.y,at.z),palm,hand,where,want:fur(want.x,want.y,want.z),miss,along:W.along,turn:Math.atan2(Math.sin(Math.atan2(finger.x,finger.z)-pet.yaw-Math.PI),Math.cos(Math.atan2(finger.x,finger.z)-pet.yaw-Math.PI)),slope:Math.asin(-finger.y),roll:Math.asin(thumb.y)});
 }
 for(let i=0;i<30;i++)frame();meeting.dispose();host.dispose();if(party)party.act(null);
 const span=key=>(Math.min(...rows.map(r=>r[key]))*100).toFixed(1)+' to '+(Math.max(...rows.map(r=>r[key]))*100).toFixed(1);
 log?.(`${id}, ${animal}, ${mode}, ground ${rise>=0?'+':''}${(rise*100).toFixed(0)} cm: middle of the palm ${span('middle')}, nearest skin of the palm ${span('palm')}, of the hand ${span('hand')} cm from the fur; asked place ${span('want')}; ${rows.length} moments, came at ${came?.toFixed(2)} s, away ${Math.hypot(pet.x-actor.position.x,pet.z-actor.position.z).toFixed(3)}`);
 if(process.env.ROWS)for(const r of rows)log?.(`   ${r.t.toFixed(2)} along ${r.along.toFixed(2)} middle ${(r.middle*100).toFixed(1)} palm ${(r.palm*100).toFixed(1)} hand ${(r.hand*100).toFixed(1)} (${r.where}) asked ${(r.want*100).toFixed(1)} fingers turned ${r.turn.toFixed(2)}, down ${(r.slope*57.3).toFixed(0)}, rolled ${(r.roll*57.3).toFixed(0)}; beside it [up ${(r.miss[0]*100).toFixed(1)}, ahead ${(r.miss[1]*100).toFixed(1)}, right ${(r.miss[2]*100).toFixed(1)}]`);
 return rows;
}
const WHO=(process.env.WHO??'rika elena joachim').split(' '),RISE=(process.env.RISE??'0').split(' ').map(Number),BEASTS=(process.env.BEASTS??Object.keys(STROKES).join(' ')).split(' '),MODES=(process.env.MODES??'pet').split(' ');
for(const id of WHO)test(id+': the palm lies on it',async t=>{
 const who=id==='rika'?await rika(t):await other(t,id);
 for(const mode of MODES)for(const animal of BEASTS)for(const rise of RISE){
  const rows=await meet(who,id,animal,mode,rise,{log:line=>{t.diagnostic(line);}});
  assert.ok(rows.length>=20,`${id}, ${animal}, ${rise}: too few stroke moments (${rows.length})`);
  if(mode==='pet'&&rise===0){
   const minMid=Math.min(...rows.map(r=>r.middle)),maxMid=Math.max(...rows.map(r=>r.middle));
   const minHand=Math.min(...rows.map(r=>r.hand)),maxHand=Math.max(...rows.map(r=>r.hand));
   assert.ok(minMid>=-.015&&maxMid<=.020,`${id}, ${animal}: palm middle ${(minMid*100).toFixed(1)}..${(maxMid*100).toFixed(1)} cm from fur`);
   assert.ok(minHand>=-.020&&maxHand<=.015,`${id}, ${animal}: nearest hand skin ${(minHand*100).toFixed(1)}..${(maxHand*100).toFixed(1)} cm from fur`);
  }
 }
});
