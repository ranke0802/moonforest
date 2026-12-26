// She ties the ribbon on his arm (0.4, chapter 2; user 2026-12-26: "천 묶을때 손가락 관통함. 어깨 자세 불편해보임"). Until then both her hands stood still at the finished knot, the
// arms held out straight to it, and the fingers went into band and sleeve. Now thumb and forefinger of each hand hold an end, and it is tied in three steps:
// one end is laid once more round the arm, the two are crossed, and they are drawn tight; then the knot is there and her fingers rest on its ends.
//
// createRibbonTie(scene): the two ends, one mesh, while they are tied. The band round the sleeve and the finished knot's ends are his own model's (bare-arm.js); the ends hang from the
// joint cloth_band, which is made nothing of until the knot is drawn (knot()). Lifetime: a picture; made when she begins, dispose() with the picture. Nothing is made per frame.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {dressProp} from '../prop-models.js';

// Seconds. wind, cross, pull: when each step ends; set: the knot's own ends come out of the mesh again; rest: her fingers are back on them.
export const TYING_TIMES=Object.freeze({wait:.5,wind:1.9,cross:3.1,pull:4.1,set:4.35,rest:5.2});
// Where thumb and finger of each hand are, metres from the knot: [out toward her, to her left, up]. A row: when, left hand, right hand. The right end goes round the arm from below, over it goes
// the left one, each comes out on the other side, and both are drawn apart.
const T=TYING_TIMES,row=(t,l,r)=>Object.freeze({t,l:Object.freeze(l),r:Object.freeze(r)});
export const TYING_WAY=Object.freeze([
 row(0,[.055,.060,.010],[.080,-.050,-.050]),row(T.wait,[.055,.060,.010],[.080,-.050,-.050]),
 row(.5*(T.wait+T.wind),[.050,.062,.012],[.068,-.085,-.012]),row(T.wind,[.052,.060,.012],[.058,-.055,.040]),
 row(.5*(T.wind+T.cross),[.046,.036,.050],[.072,-.036,.002]),row(T.cross,[.056,.040,.030],[.066,-.040,-.010]),
 row(T.pull-.25,[.066,.112,.006],[.066,-.112,-.004]),row(T.pull,[.064,.108,.004],[.064,-.108,-.004]),
 row(T.rest,[.060,.050,-.012],[.062,-.050,-.012]),row(1e9,[.060,.050,-.012],[.062,-.050,-.012]),
]);
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
/** The two places at `t` seconds, into out.l and out.r. */
export function tyingAt(t,out){
 let i=0;while(i<TYING_WAY.length-2&&TYING_WAY[i+1].t<=t)i++;const a=TYING_WAY[i],b=TYING_WAY[i+1],k=ease((t-a.t)/(b.t-a.t));
 for(let c=0;c<3;c++){out.l[c]=a.l[c]+(b.l[c]-a.l[c])*k;out.r[c]=a.r[c]+(b.r[c]-a.r[c])*k;}return out;
}
/** How far the knot of his model is there: 0 while it is tied, 1 when it is drawn. */
export const knotAt=t=>ease((t-T.pull)/(T.set-T.pull));

const STEPS=12,WIDE=.0085,END=.075,VIOLET='#7a4fa6',P=new Vector3(),Q=new Vector3(),A=new Vector3(),B=new Vector3(),side=new Vector3(),way=new Vector3();
export function createRibbonTie(scene){
 const rows=STEPS+4,count=rows*2*2,positions=new Float32Array(count*3),normals=new Float32Array(count*3),colors=new Float32Array(count*4),uvs=new Float32Array(count*2),indices=[],color=Color3.FromHexString(VIOLET).toLinearSpace();
 for(let i=0;i<count;i++){colors.set([color.r,color.g,color.b,1],i*4);normals[i*3+1]=1;}
 for(let end=0;end<2;end++)for(let i=0;i<rows-1;i++){const a=(end*rows+i)*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
 const mesh=new Mesh('v04-ribbon-ends',scene),paint=new PBRMaterial('v04-ribbon-ends-paint',scene),data=new VertexData();Object.assign(data,{positions,normals,colors,uvs,indices});data.applyToMesh(mesh,true);
 paint.albedoColor=Color3.White();paint.metallic=0;paint.roughness=1;paint.backFaceCulling=false;mesh.material=paint;mesh.hasVertexAlpha=false;mesh.alwaysSelectAsActiveMesh=true;mesh.isPickable=false;mesh.setEnabled(false);
 const materials=new Set([paint]),asset={mesh,meshes:[mesh],skeletons:[],transformNodes:[],animationGroups:[],rootNodes:[mesh],own(material){if(material)materials.add(material);}};let gone=false;
 const ready=dressProp(scene,asset,{outline:null,pixels:0,brightness:1}).catch(()=>{});
 // One end: from the knot over `slack` to the fingers, and a little past them, hanging. out: the way out of the arm; flat: which way its breadth lies.
 function lay(end,from,to,slack,out,past){
  A.copyFrom(from);B.copyFrom(to);const long=Vector3.Distance(A,B);side.copyFrom(B).subtractInPlace(A);
  for(let i=0;i<rows;i++){
   const at=Math.min(1,i/STEPS),bow=4*at*(1-at)*slack;P.copyFrom(A).addInPlace(way.copyFrom(side).scaleInPlace(at));P.y-=bow*.75;P.addInPlace(way.copyFrom(out).scaleInPlace(bow*.45));
   // Past the fingers it falls.
   if(i>STEPS){const k=(i-STEPS)/(rows-1-STEPS);P.copyFrom(B).addInPlace(way.copyFrom(side).normalize().scaleInPlace(past*.35*Math.sin(k*1.4)));P.y-=past*k*k*.95;P.addInPlace(way.copyFrom(out).scaleInPlace(past*.12*k));}
   Q.copyFromFloats(0,1,0);if(i>=STEPS){Q.copyFrom(out);Vector3.CrossToRef(Q,Vector3.UpReadOnly,way);Q.copyFrom(way).normalize();}
   const w=WIDE*(i===0?.7:i===rows-1?.85:1),n=(end*rows+i)*6;positions[n]=P.x+Q.x*w;positions[n+1]=P.y+Q.y*w;positions[n+2]=P.z+Q.z*w;positions[n+3]=P.x-Q.x*w;positions[n+4]=P.y-Q.y*w;positions[n+5]=P.z-Q.z*w;
   for(let v=0;v<2;v++){normals[n+v*3]=out.x;normals[n+v*3+1]=out.y;normals[n+v*3+2]=out.z;}
  }
  return long;
 }
 return {mesh,ready,
  // knot: where they come out of the band; left, right: the fingers; crossed 0..1: past the crossing each end comes from the other side of the knot; out: the way out of his arm; across: her left.
  draw(knot,left,right,{slack,crossed,out,across}){
   if(gone)return;const c=(1-2*crossed)*.010;Q.copyFrom(knot).addInPlace(way.copyFrom(across).scaleInPlace(c));lay(0,Q,left,slack,out,END);Q.copyFrom(knot).addInPlace(way.copyFrom(across).scaleInPlace(-c));lay(1,Q,right,slack,out,END);
   mesh.updateVerticesData(VertexBuffer.PositionKind,positions);mesh.updateVerticesData(VertexBuffer.NormalKind,normals);if(!mesh.isEnabled(false))mesh.setEnabled(true);
  },
  hide(){if(!gone&&mesh.isEnabled(false))mesh.setEnabled(false);},
  dispose(){if(gone)return;gone=true;mesh.dispose(false,false);for(const material of materials)material.dispose(false,false);},
 };
}
// How loose the ends hang at `t`, and how far they are crossed.
export const slackAt=t=>.022*(1-ease((t-T.cross)/(T.pull-.25-T.cross))),crossedAt=t=>ease((t-T.wind)/(T.cross-T.wind));
