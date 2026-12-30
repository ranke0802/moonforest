// People with torches come out to them (chapter 2, act 3 c2-reach, last line; until 2026-12-30 a painting). She kneels over him in the dark; behind her, through the open gate, small lights come nearer. Their light
// runs along the ground before them and is on her hair before they are there. When it is, she raises her head.
// The people are shapes against their own light, nobody's face: a flat figure each that walks (two legs), all of them one mesh and one draw; flames, halos and pools of light on the ground another (glow-cards.js).
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {createGlowCards} from './glow-cards.js';

// Each: [metres across the road, how far behind the first one, height, pace of the feet, the side the torch is on, 0: carries none]. They come from z `from` to z `to` (the first of them) at `pace`.
export const PEOPLE=Object.freeze([[-.05,0,1.78,1,1],[-1.05,1.1,1.70,1.08,-1],[.95,1.5,1.74,.95,1],[-.45,2.6,1.60,1.1,0],[.55,3.3,1.68,1.02,-1],[-1.25,4.2,1.76,.97,1],[1.15,4.9,1.62,1.05,0],[.05,5.6,1.72,1,1]]);
export const COME=Object.freeze({from:37.5,to:51.2,pace:1.35,ends:1.6,flame:[.13,.27],halo:1.25,pool:2.3,high:.36});
const WARM=Object.freeze([1,.62,.24]),CORE=Object.freeze([1,.86,.55]),EARTH=Object.freeze([1,.56,.20]);
// A figure from before, in shares of its height (x: across, y: up): cloak and hood in one piece, two legs of their own. Triangles fan out from the first point.
const BODY=[[0,.60],[-.060,.985],[-.088,.94],[-.092,.88],[-.070,.835],[-.135,.80],[-.165,.70],[-.170,.52],[-.150,.34],[-.085,.30],[.085,.30],[.150,.34],[.170,.52],[.165,.70],[.135,.80],[.070,.835],[.092,.88],[.088,.94],[.060,.985],[0,1]];
const LEG=[[-.045,.34],[.045,.34],[.035,.02],[.06,0],[-.045,0]];
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
function crowd(scene,n){
 const each=BODY.length+LEG.length*2,positions=new Float32Array(n*each*3),colors=new Float32Array(n*each*4),indices=[];
 for(let p=0;p<n;p++){const o=p*each;for(let i=1;i<BODY.length;i++)indices.push(o,o+i,o+(i+1<BODY.length?i+1:1));for(let g=0;g<2;g++){const a=o+BODY.length+g*LEG.length;for(let i=1;i<LEG.length-1;i++)indices.push(a,a+i,a+i+1);}for(let i=0;i<each;i++)colors[(o+i)*4+3]=1;}
 const mesh=new Mesh('v04-told-crowd',scene),data=new VertexData(),paint=new StandardMaterial('v04-told-crowd',scene);Object.assign(data,{positions,colors,indices});data.applyToMesh(mesh,true);
 paint.disableLighting=true;paint.emissiveColor=Color3.White();paint.diffuseColor=Color3.Black();paint.specularColor=Color3.Black();paint.backFaceCulling=false;paint.fogEnabled=false;mesh.material=paint;mesh.hasVertexAlpha=false;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.metadata={scenery:true};
 return {mesh,each,positions,colors,send(){mesh.updateVerticesData(VertexBuffer.PositionKind,positions,false,false);mesh.updateVerticesData(VertexBuffer.ColorKind,colors,false,false);},dispose(){mesh.dispose();paint.dispose();}};
}
// (arrived, of a set: they stand there already, as it goes up: c2-rage)
export default function torches(stage){
 let lights=null,people=null,time=0;const N=PEOPLE.length;
 // How far the first one has come, in metres of the road.
 const firstAt=t=>{const all=COME.to-COME.from,go=COME.pace*t,left=all-go;return left>COME.ends?COME.from+go:COME.to-COME.ends*Math.exp(-(COME.pace*(t-(all-COME.ends)/COME.pace))/COME.ends);};
 return {
  prepare(){lights=createGlowCards(stage.scene,N*3+3,{name:'v04-told-torches'});people=crowd(stage.scene,N);return lights.ready;},
  open(){time=stage.set?.arrived?40:0;},close(){lights?.dispose();people?.dispose();lights=people=null;},
  shot(name){if(name==='coming')time=0;},
  update(dt){time+=dt;},
  sees(one,out){if(one.role!=='e')return false;const k=ease((time-4.2)/1.4),s=Math.sin(one.yaw),c=Math.cos(one.yaw),j=stage.people.get('j');if(!j)return false;
   // From his face up to where the light on the ground comes from: over her own shoulder, as far as a head turns.
   const x=one.head.x+s*1.2-c*1.9,z=one.head.z+c*1.2+s*1.9;out.x=j.head.x+(x-j.head.x)*k;out.y=j.head.y+(one.head.y+.10-j.head.y)*k;out.z=j.head.z+(z-j.head.z)*k;return true;},
  draw(){
   if(!lights||!people)return;lights.look();const first=firstAt(time),{positions:P,colors:C,each}=people;let q=0,near=0;const eye=stage.scene.activeCamera?.globalPosition;
   for(let i=0;i<N;i++){
    const [across,behind,tall,quick,side]=PEOPLE[i],z=first-behind,x=-.3+across+.05*Math.sin(time*.7+i*2.1),g=stage.height(x,z),walk=time*5.2*quick+i*1.9,still=1-ease((time-(COME.to-COME.from)/COME.pace+.6)/1.2),bob=.022*Math.abs(Math.sin(walk))*still,sway=.012*Math.sin(walk)*still,o=i*each;
    // The way across the picture, level: the flat figure faces the lens.
    const dx=x-(eye?.x??0),dz=z-(eye?.z??90),l=Math.sqrt(dx*dx+dz*dz)||1,ax=-dz/l,az=dx/l,seen=ease((z-COME.from+3)/4);
    // Dark blue, a breath warmer on the side of the torch; those behind stand in the light of those before them.
    for(let v=0;v<each;v++){const body=v<BODY.length,k=body?v:(v-BODY.length)%LEG.length,row=body?BODY[k]:LEG[k],leg=body?0:v<BODY.length+LEG.length?-1:1,step=leg?leg*Math.sin(walk)*.075*still*(1-row[1]/.34):0,lift=leg?Math.max(0,leg*Math.cos(walk))*.045*still*(1-row[1]/.34):0;
     const u=row[0]*tall+(leg?leg*.055*tall:0)+sway*(row[1]+.2)+step*.25,y=g+row[1]*tall+bob+lift,p=(o+v)*3,c=(o+v)*4,warm=side?Math.max(0,row[0]*side*5+.15)*(row[1]>.3?1:.4):.10;
     P[p]=x+ax*u;P[p+1]=y*seen+(seen<=0?-50:0);P[p+2]=z+az*u;C[c]=.020+.17*warm;C[c+1]=.022+.085*warm;C[c+2]=.040+.028*warm;}
    if(!side){lights.none(q++);lights.none(q++);lights.none(q++);continue;}
    const live=1+.10*Math.sin(time*9+i*1.7)+.07*Math.sin(time*23+i*3.1),fx=x+ax*side*(.22*tall),fz=z+az*side*(.22*tall),fy=g+tall*1.02+COME.high+bob;
    lights.stand(q++,fx,fy+COME.flame[1]*.3,fz,COME.flame[0]*(2-live)*1.25,COME.flame[1]*live*1.2,CORE,1.0*seen);lights.face(q++,fx,fy,fz,COME.halo*live,COME.halo*live,WARM,.42*seen);lights.flat(q++,fx,g+.05,fz+.5,COME.pool*live,COME.pool*1.35*live,0,EARTH,.36*seen);near=Math.max(near,seen);
   }
   // What of all of them together lies on the ground before them, out of the gate and up to the two of them; and what is on her.
   const reach=ease((first-41)/9),flick=1+.05*Math.sin(time*8.3)+.04*Math.sin(time*19);lights.flat(q++,-.25,stage.height(-.25,first+4)+.06,first+3.6,3.1+1.1*reach,5.2+1.6*reach,0,EARTH,.30*reach*flick);
   const e=stage.people.get('e');if(e)lights.face(q++,e.head.x,e.head.y-.12,e.head.z-.25,.62,.62,WARM,.20*ease((first-46.5)/4)*flick);else lights.none(q++);
   // The boy who stands beyond them has a breath of it on him (c2-rage).
   const y=stage.people.get('y');if(y)lights.face(q++,y.x-.18,y.y+1.15,y.z+.45,.80,1.05,WARM,.13*flick);else lights.none(q++);
   lights.send();people.send();
  },
 };
}
