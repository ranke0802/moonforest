// What stands about in the clinic when it is told of (act12-days.js, act12-vigil.js): her stool and the lamp of clay, painted solids (act4a-parts.js); each the play's own, gone with it.
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {dressProp} from '../../prop-models.js';
import {solids} from './act4a-parts.js';
import {SCARF_SHAPE} from './act12-scarf-shape.js';
// Its seat over the floor, metres: the height her pose on the wagon's bench was made for (party-poses.js bench).
export const SEAT=.44;
export function stool(scene,name){
 const s=solids(),wood='#6b5138';s.rod([0,SEAT-.045,0],[0,SEAT,0],.168,.172,wood,{sides:11});for(const a of [.5,2.6,4.7])s.rod([Math.cos(a)*.145,0,Math.sin(a)*.145],[Math.cos(a)*.085,SEAT-.03,Math.sin(a)*.085],.019,.022,wood,{sides:6,k:.9});
 return s.mesh(scene,name,{pixels:.4});
}
// A dish with a spout; the flame is the play's light, at its spout.
export function clayLamp(scene,name){
 const c=solids(),clay='#7a5a42';c.rod([0,0,0],[0,.030,0],.050,.058,clay,{sides:10});c.rod([0,.030,0],[0,.052,0],.058,.030,'#86654b',{sides:10});c.rod([.045,.030,0],[.095,.046,0],.017,.012,clay,{sides:7});return c.mesh(scene,name,{pixels:.35});
}
// A wooden bowl of the old woman's soup, full to a finger under its rim, a spoon in it.
export function bowl(scene,name){
 const s=solids(),wood='#7d5c3c';s.rod([0,0,0],[0,.013,0],.035,.038,wood,{sides:12,k:.84});s.rod([0,.013,0],[0,.060,0],.044,.074,wood,{sides:14,cap:false});s.rod([0,.060,0],[0,.0604,0],.074,.069,'#94714c',{sides:14,cap:false});
 s.rod([0,.060,0],[0,.040,0],.069,.058,'#8a6845',{sides:14,cap:false});s.rod([0,.0440,0],[0,.0445,0],.0615,.0615,'#c99c58',{sides:14});for(const [x,z,hex] of [[.024,-.012,'#c8703a'],[-.018,.026,'#8b9a55'],[-.030,-.016,'#c8703a'],[.006,.036,'#e0cfa0']])s.box(x,.0455,z,.013,.006,.011,hex,{yaw:x*60});
 s.rod([.004,.046,.010],[.090,.092,.026],.0046,.0056,'#64472d',{sides:6});return s.mesh(scene,name,{pixels:.35});
}
// A quilt drawn up to the chin of the child in the clinic's bed (stage-act12.js fever). Measured on him in Node, asleep and awake: the highest of him at every crossing, two or three centimetres over
// it, drawn smooth, its edges down over the sides of the bed. across, along: metres to his left and toward his feet from where he is laid down; up: millimetres over the bedding.
export const COVER=Object.freeze({
 across:Object.freeze([-.40,-.365,-.31,-.25,-.19,-.13,-.07,-.01,.05,.11,.17,.23,.29,.345,.385,.42]),along:Object.freeze([.07,.14,.21,.28,.35,.42,.49,.56,.63,.7,.77,.84,.91,.98,1.05,1.11]),
 up:Object.freeze([
  -131,45,117,181,242,284,309,313,302,269,226,175,120,75,45,-131,
  -112,45,122,195,233,260,273,278,276,250,219,191,128,72,45,-112,
  -96,45,124,200,220,246,262,267,268,257,223,187,124,74,45,-96,
  -101,45,115,163,207,245,262,268,272,260,218,171,119,75,45,-101,
  -121,45,102,153,217,258,278,280,275,267,230,170,113,79,45,-121,
  -135,45,97,153,237,277,294,285,282,282,254,173,116,79,45,-135,
  -127,45,90,153,243,275,287,283,282,279,259,172,109,67,45,-127,
  -106,45,85,140,193,233,254,260,254,246,219,151,94,58,45,-106,
  -95,45,80,123,175,224,236,248,243,229,199,140,86,54,45,-95,
  -106,45,75,123,177,214,235,245,235,218,190,138,83,57,45,-106,
  -127,45,80,134,207,237,247,242,243,232,206,148,94,57,37,-127,
  -135,45,86,160,282,277,267,249,263,268,273,169,99,53,37,-135,
  -121,45,87,153,274,276,267,235,266,278,276,160,94,52,37,-121,
  -101,45,69,101,151,173,172,175,200,232,223,133,81,50,40,-101,
  -96,40,50,64,85,103,111,116,124,141,129,91,62,51,40,-96,
  -120,22,22,22,22,22,22,22,22,22,22,22,22,22,22,-120,
 ]),
});
// wool, hem: its colours; the hem is the row at the chin, turned under.
export function coverlet(scene,name,{wool='#857658',hem='#b0a184'}={}){
 const {across:X,along:Z,up}=COVER,W=X.length,D=Z.length,positions=[],colors=[],indices=[],normals=[],A=Color3.FromHexString(wool).toLinearSpace(),B=Color3.FromHexString(hem).toLinearSpace();let rows=0;
 const row=(i,drop,dye,join)=>{for(let j=0;j<W;j++){positions.push(X[j],up[i*W+j]/1000-drop,Z[i]+(drop?.014:0));const lap=.94+.06*Math.sin(j*2.1+i*1.3);colors.push(dye.r*lap,dye.g*lap,dye.b*lap,1);}if(join)for(let j=1;j<W;j++){const u=(rows-1)*W+j,v=u+W;indices.push(u-1,v-1,u,u,v-1,v);}rows++;};
 row(0,.040,B,false);row(0,0,B,true);row(1,0,B,true);for(let i=1;i<D;i++)row(i,0,A,i>1);
 VertexData.ComputeNormals(positions,indices,normals);for(let i=1;i<normals.length;i+=3)if(normals[i]<0){normals[i-1]*=-1;normals[i]*=-1;normals[i+1]*=-1;}
 return painted(scene,name,{positions,colors,indices,normals});
}
// One mesh in the look of every prop (prop-models.js dressProp), its corners painted; seen from either side.
export function painted(scene,name,{positions,colors,indices,normals}){
 const mesh=new Mesh(name,scene),paint=new PBRMaterial(name+'-paint',scene),data=new VertexData();Object.assign(data,{positions,indices,normals,colors,uvs:new Array(positions.length/3*2).fill(0)});data.applyToMesh(mesh);
 paint.albedoColor=Color3.White();paint.metallic=0;paint.roughness=1;paint.backFaceCulling=false;mesh.material=paint;mesh.hasVertexAlpha=false;mesh.isPickable=false;mesh.setEnabled(false);
 const materials=new Set([paint]),asset={mesh,meshes:[mesh],skeletons:[],transformNodes:[],animationGroups:[],rootNodes:[mesh],own(one){if(one)materials.add(one);}};asset.settled=dressProp(scene,asset,{outline:null,pixels:0,brightness:1}).catch(()=>null);
 asset.dispose=()=>{mesh.parent=null;for(const one of asset.meshes.slice())if(!one.isDisposed())one.dispose();for(const one of materials)one.dispose();};return asset;
}
// His scarf over her shoulders (act12-scarf-shape.js), in the frame of her upper chest: a child of that joint wherever she wears it.
export function scarf(scene,name){
 const S=SCARF_SHAPE,raw=Uint8Array.from(atob(S.data),c=>c.charCodeAt(0)),positions=Array.from(new Int16Array(raw.buffer),v=>v*S.scale),n=positions.length/3,indices=[],colors=[],normals=[],flat=S.wide*S.rows,wool=Color3.FromHexString('#6c7350').toLinearSpace();
 for(let j=1;j<S.rows;j++)for(let i=1;i<S.wide;i++){const a=(j-1)*S.wide+i,b=a+S.wide;indices.push(a-1,b-1,a,a,b-1,b);}
 for(let i=1;i<S.wide;i++)for(let k=0;k<S.roll;k++){const a=flat+(i-1)*S.roll+k,b=flat+(i-1)*S.roll+(k+1)%S.roll;indices.push(a,a+S.roll,b,b,a+S.roll,b+S.roll);}
 for(let i=0;i<n;i++){const weave=.93+.05*Math.sin(i*1.7)+.04*Math.sin(i*.37),edge=i>=flat-S.wide&&i<flat?.80:1;colors.push(wool.r*weave*edge,wool.g*weave*edge,wool.b*weave*edge,1);}
 VertexData.ComputeNormals(positions,indices,normals);return painted(scene,name,{positions,colors,indices,normals});
}
