// "shafts", the half of it that stands in the land: sunbeams that come down through the gaps of the crowns onto their own flecks of light (the other half are the rays of the last pass, sky-final.js).
// Only when one looks towards the light, with the sun low (morning, evening) or in thin mist; next to nothing at noon; none under a shut sky. A third as strong as at first: before the trunks they stood like smoke (the author's
// pictures, 2026-12-30). One drawing for the whole map, laid out once: which of them are seen, and how
// strong, the graphics chip works out by itself. They take the place of the game's single wide beam ("v03-weather-godrays").
// Lifetime: one visit of one map; dispose() frees one mesh and gives the old beam back.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {bare} from './sky-glsl.js';
import {TILE,tilePixels} from './sky-tile.js';
const VERTEX=light=>bare(`precision highp float;
attribute vec3 position;attribute vec4 place;attribute vec4 size;
uniform mat4 viewProjection;uniform vec4 power;varying vec3 vAt;varying vec2 vEnd;varying float vSeed;
${light.glsl}
void main(){
 // place: where it meets the ground, w: its length. size: half its width, a number of its own, how thick the leaves stand round it
 vec3 up=lkToward.xyz,foot=place.xyz,mid=foot+up*place.w*.4,eye=lkEye.xyz-mid;float d=length(eye);
 vec3 ray=(mid-lkEye.xyz)/max(d,.01);float to=max(dot(ray,normalize(vec3(up.x,up.y*.45,up.z))),0.);
 float seen=power.x*(.10+.90*to*to*to)*smoothstep(4.,10.,d)*(1.-smoothstep(34.,52.,d))*size.z*lkClouds(foot.xz)*(.72+.28*sin(lkToward.w*.23+size.y*6.283));
 if(seen<.012){gl_Position=vec4(2.,2.,2.,1.);vAt=vec3(0.);vEnd=vec2(0.);vSeed=0.;return;}
 vec3 side=normalize(cross(up,eye));float wide=size.x*(1.15-.35*position.y);
 vec3 p=foot-up*.3+up*position.y*place.w+side*position.x*wide;vAt=vec3(position.x,position.y,seen);vEnd=vec2(place.w*position.y,position.x*wide);vSeed=size.y;gl_Position=viewProjection*vec4(p,1.);
}`);
const FRAGMENT=light=>bare(`precision highp float;
varying vec3 vAt;varying vec2 vEnd;varying float vSeed;uniform vec4 colour;
${light.glsl}
void main(){
 float x=vAt.x,edge=1.-x*x;edge*=sqrt(edge)*edge;
 // a sheaf of thin straight rays, each as wide as its gap in the leaves, none reaching the ground; a slow drift of dust in them
 float at=x*.15+vSeed*3.7,rays=smoothstep(.44,.66,texture2D(lkTile,vec2(at,vSeed*.61+lkToward.w*.0012)).r)*.75+smoothstep(.40,.70,texture2D(lkTile,vec2(at*2.3+.4,vSeed*.23-lkToward.w*.0017)).r)*.35,dust=texture2D(lkTile,vec2(vEnd.y*.09+vSeed,vEnd.x*.05-lkToward.w*.006)).b;
 float a=vAt.z*edge*rays*mix(.82,1.12,dust)*smoothstep(.04,.46,vAt.y)*(1.-smoothstep(.62,1.,vAt.y));
 gl_FragColor=vec4(colour.rgb*min(a*.46,.17),1.);
}`);
let leaves=null;
export function createBeams(ctx){
 const {scene,map,light,options,touch}=ctx,mesh=new Mesh('look-beams',scene),d=new VertexData();d.positions=[-1,0,0,1,0,0,1,1,0,-1,1,0];d.indices=[0,1,2,0,2,3];d.applyToMesh(mesh);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.alphaIndex=900;mesh.setEnabled(false);
 const material=new ShaderMaterial('look-beams',scene,{vertexSource:VERTEX(light),fragmentSource:FRAGMENT(light)},{attributes:['position','place','size'],uniforms:['viewProjection','power','colour',...light.names],samplers:[...light.samplers],needAlphaBlending:true});
 material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=Constants.ALPHA_SCREENMODE;light.wear(material);mesh.material=material;
 const power=new Vector4(),colour=new Vector4(1,.9,.7,1),old=scene.getMeshByName('v03-weather-godrays'),oldSeen=old?.isVisible;if(old)old.isVisible=false;let count=-1,disposed=false;
 // Where the pattern of flecks (sky-glsl.js lkCrowns) lets most light through.
 const gap=(x,z)=>{leaves??=tilePixels();const n=TILE,i=(((Math.floor(z*.34*n)%n)+n)%n)*n+(((Math.floor(x*.34*n)%n)+n)%n);return leaves[i*4+1];};
 function lay(crowns){
  const up=light.sun.toward,rows=[];let k=0;
  for(const c of crowns){k++;if(c.ry<1.1||c.last<.4||c.rx<1.9||(k*.618)%1>.62)continue;const many=c.rx>3.6?2:1;   // not under every tree: here a sheaf, there none
   for(let m=0;m<many;m++){
    // the best of some places in the shade of this crown
    let best=-1,bx=0,bz=0;for(let t=0;t<10;t++){const a=(k*2.399+m*3.1+t*1.7)%6.283,r=c.rx*(.35+.55*((t*.37+m*.21+k*.13)%1)),h=(c.y-c.ground),x=c.x-up.x/up.y*h+Math.cos(a)*r,z=c.z-up.z/up.y*h+Math.sin(a)*r,v=gap(x,z);if(v>best){best=v;bx=x;bz=z;}}
    const y=map.terrain?.heightAt?.(bx,bz)??c.ground,seed=(k*.618+m*.37)%1,long=(c.y+c.ry*.4-y)/Math.max(.3,up.y);rows.push([bx,y,bz,Math.max(3.5,Math.min(13,long)),.55+.95*seed*seed+.15*m,seed,.55+.45*Math.min(1,c.rx/4)]);
   }}
  const n=rows.length;count=crowns.length;if(!n){mesh.thinInstanceCount=0;return;}const matrix=new Float32Array(n*16),place=new Float32Array(n*4),size=new Float32Array(n*4);
  rows.forEach((r,i)=>{matrix[i*16]=matrix[i*16+5]=matrix[i*16+10]=matrix[i*16+15]=1;place.set(r.slice(0,4),i*4);size.set([r[4],r[5],r[6],0],i*4);});
  mesh.thinInstanceSetBuffer('matrix',matrix,16,true);mesh.thinInstanceSetBuffer('place',place,4,true);mesh.thinInstanceSetBuffer('size',size,4,true);
 }
 return {
  mesh,power,
  update(){
   if(disposed)return;const shade=ctx.shade,w=light.weather,s=light.sun;if(shade?.ready&&shade.crowns.length!==count)lay(shade.crowns);
   // noon .10, low sun 1; thin mist shows them, thick mist and cloud drown them; the moon's are a third
   const mist=w.fog*(1-w.fog)*2,strong=options.on('shafts')?(.05+.38*s.low+.32*mist)*(1-w.cloud*.95)*(1-.62*s.night)*(map.mapId==='monster-forest'?1.25:1):0,shown=strong>.03&&count>0;
   if(mesh.isEnabled(false)!==shown)mesh.setEnabled(shown);if(!shown)return;power.x=strong;const c=s.color,m=Math.max(c.r,c.g,c.b,.01);colour.set(.62+.38*Math.pow(c.r/m,.45),.60+.38*Math.pow(c.g/m,.45),.52+.38*Math.pow(c.b/m,.45),1);material.setVector4('power',power);material.setVector4('colour',colour);
  },
  show(on){if(disposed)return;if(!on)mesh.setEnabled(false);if(old&&!old.isDisposed())old.isVisible=on?false:oldSeen!==false;},
  cost(){return {draws:mesh.isEnabled(false)?1:0,triangles:(mesh.thinInstanceCount||0)*2,textureMB:0};},
  dispose(){if(disposed)return;disposed=true;if(old&&!old.isDisposed())old.isVisible=oldSeen!==false;material.dispose();mesh.dispose();},
 };
}
