// hero-way.mjs가 여는 비교 화면(빌드에 들어가지 않는다): 원본과 결과를 게임의 재질·외곽선 코드(cast-direct.js)로 같은 자세, 같은 카메라에
// 그리고 점마다 견준다. 게임 카메라 거리의 화면은 폰의 그림 높이(780줄), 말할 때와 얼굴·손은 화면을 채우는 크기.
import {ArcRotateCamera,Color4,DirectionalLight,Engine,HemisphericLight,Scene,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {DIRECT_CAST,createDirectCastWorld} from '../../src/v03/cast-direct.js';
import {coverPreparation} from '../../src/boss-preparation.js';

const SIZE=780,SHOTS=[
 {name:'play-front',clip:'Idle_Stand',at:.2,yaw:0,far:8.1,y:.55},{name:'play-back',clip:'Idle_Stand',at:.2,yaw:Math.PI,far:8.1,y:.55},{name:'play-side',clip:'Running',at:.3,yaw:1.4,far:8.1,y:.55},{name:'play-run',clip:'Running',at:.1,yaw:2.6,far:6,y:.55},
 {name:'talk',clip:'Stand_and_Chat',at:1.4,yaw:.5,far:2.6,y:.72},{name:'talk-back',clip:'Idle_Stand',at:1,yaw:2.7,far:2.6,y:.72},{name:'face',clip:'Idle_Stand',at:.2,yaw:.25,far:.95,joint:'Head',up:.06},{name:'face-side',clip:'Idle_Stand',at:.2,yaw:1.35,far:.95,joint:'Head',up:.06},{name:'hand',clip:'Idle_Stand',at:.2,yaw:-1.1,far:.8,joint:'RightHand',up:-.05},
];
const jobs=await (await fetch('/__cast/jobs')).json();
const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;document.body.append(canvas);
const engine=new Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true}),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.clearColor=new Color4(.60,.64,.58,1);
const camera=new ArcRotateCamera('c',0,1.25,8,new Vector3(0,1,0),scene);camera.fov=.65;camera.minZ=.05;scene.activeCamera=camera;
const ambient=new HemisphericLight('a',new Vector3(0,1,0),scene);ambient.intensity=.65;const key=new DirectionalLight('k',new Vector3(.65,-1,-.45),scene);key.intensity=1.65;
const uncover=coverPreparation();
async function body(id,url){
 const base=DIRECT_CAST[id.replace(/-(phone|far|distant)$/,'')],world={scene,gameplayV03:true,shadows:null,lighting:null},direct=createDirectCastWorld(world,{...base,url:new URL(url,location.href)}),record=await direct.add(url,{position:[0,0,0]});
 record.cloth?.rest?.();record.cloth?.dispose?.();const root=record.encounter.actor;root.setEnabled(false);return {root,direct,record,joint:name=>record.encounter.asset.transformNodes.find(n=>n.name.replace(/^.*:/,'')===name)};
}
const frame=()=>new Promise(resolve=>{scene.onAfterRenderObservable.addOnce(()=>resolve());scene.render();});
async function picture(one,shot){
 one.root.setEnabled(true);one.record.sampler.sample([{clipId:shot.clip,time:shot.at,weight:1}],0);one.root.computeWorldMatrix(true);
 // The camera of the first body serves both.
 if(!shot.eye){const p=new Vector3(0,(one.record.encounter.height??1.7)*(shot.y??.5),0);if(shot.joint){const j=one.joint(shot.joint);j.computeWorldMatrix(true);p.copyFrom(j.getAbsolutePosition());p.y+=shot.up??0;}shot.eye=p;}
 camera.target.copyFrom(shot.eye);camera.alpha=Math.PI/2-shot.yaw;camera.beta=shot.joint?1.5:1.25;camera.radius=shot.far;camera.getViewMatrix(true);
 for(let i=0;i<2;i++)await frame();const pixels=new Uint8Array(await engine.readPixels(0,0,SIZE,SIZE));one.root.setEnabled(false);return pixels;
}
function diff(a,b,empty){
 const n=SIZE*SIZE,hot=new Uint8Array(n);let figure=0,changed=0,sum=0;
 for(let i=0;i<n;i++){const o=i*4,in1=Math.abs(a[o]-empty[o])+Math.abs(a[o+1]-empty[o+1])+Math.abs(a[o+2]-empty[o+2])>6,in2=Math.abs(b[o]-empty[o])+Math.abs(b[o+1]-empty[o+1])+Math.abs(b[o+2]-empty[o+2])>6;if(!in1&&!in2)continue;figure++;
  const d=Math.max(Math.abs(a[o]-b[o]),Math.abs(a[o+1]-b[o+1]),Math.abs(a[o+2]-b[o+2]));sum+=d;if(d>24){changed++;hot[i]=1;}}
 let cluster=0;const stack=[];for(let i=0;i<n;i++)if(hot[i]===1){let size=0;stack.push(i);hot[i]=2;while(stack.length){const q=stack.pop();size++;for(const r of [q-1,q+1,q-SIZE,q+SIZE])if(r>=0&&r<n&&hot[r]===1){hot[r]=2;stack.push(r);}}if(size>cluster)cluster=size;}
 return {changed:changed/Math.max(1,figure),mean:sum/Math.max(1,figure),cluster,figure};
}
function sheet(a,b){
 const out=document.createElement('canvas');out.width=SIZE*3;out.height=SIZE;const ctx=out.getContext('2d'),put=(px,x)=>{const im=ctx.createImageData(SIZE,SIZE);for(let y=0;y<SIZE;y++)im.data.set(px.subarray((SIZE-1-y)*SIZE*4,(SIZE-y)*SIZE*4),y*SIZE*4);for(let i=3;i<im.data.length;i+=4)im.data[i]=255;ctx.putImageData(im,x,0);};
 const d=new Uint8Array(a.length);for(let i=0;i<a.length;i+=4)for(let c=0;c<3;c++)d[i+c]=Math.min(255,Math.abs(a[i+c]-b[i+c])*4);put(a,0);put(b,SIZE);put(d,SIZE*2);return out.toDataURL('image/png');
}
try{
 for(let i=0;i<2;i++)await frame();const empty=new Uint8Array(await engine.readPixels(0,0,SIZE,SIZE)),rows=[];
 for(const job of jobs){
  const a=await body(job.id,job.a),b=await body(job.id,job.b),shots=[];
  for(const base of job.shots??SHOTS){const shot={...base};const one=await picture(a,shot),two=await picture(b,shot);shots.push({name:shot.name,...diff(one,two,empty),png:sheet(one,two)});}
  a.direct.remove();b.direct.remove();rows.push({id:job.id,shots});await fetch('/__cast/progress?t='+encodeURIComponent(job.id+' 비교 끝'));
 }
 uncover();await fetch('/__cast/result',{method:'POST',body:JSON.stringify({rows})});
}catch(error){await fetch('/__cast/result',{method:'POST',body:JSON.stringify({error:String(error?.stack??error)})});}
