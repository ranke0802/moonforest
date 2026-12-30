// Draws what water-grow.js has grown: stones, reeds, sedge and lilies of the stream in ONE draw, only the stretch before the eyes (0.4, 2026-12-30).
// Lit by the shared light of the look in the same three tones as trees and ground; reeds let the light through and go with the one wind; whoever walks there pushes them aside.
// Lifetime: with the water part of one visit of a map.
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {SNOW_GLSL} from './ground-snow-glsl.js';
import {STRIDE} from './water-grow.js';
import {cropOn,stretchesSeen} from './kept-crop.js';

const bare=text=>text.replace(/\/\/[^\n]*/g,'');
const vertex=light=>bare(`precision highp float;
attribute vec3 position;attribute vec4 root;attribute vec4 normal;attribute vec4 color;
uniform mat4 viewProjection;uniform vec4 wind;uniform vec4 walker;uniform vec4 season;uniform vec2 reach;
varying vec3 vP;varying vec3 vN;varying vec4 vC;varying vec2 vH;varying vec4 vAir;
${light}
void main(){
 vec3 p=position;float bend=root.z;
 if(bend>0.){
  // one gust runs over the whole bed, each stalk shivers in its own time; the foot stands
  float t=wind.w,wave=sin(t*1.25-dot(root.xy,wind.xy)*.55+root.x*.7)*.5+.5,shiver=sin(t*3.1+root.x*9.7+root.y*7.3)*.18;vec2 go=wind.xy*(.035+.16*wind.z+.05*wave)*(.75+wave+shiver);
  vec2 off=root.xy-walker.xz;float d=length(off),push=(1.-smoothstep(.18,.62,d))*step(abs(walker.y-position.y),1.9);go+=off/max(d,.03)*push*.34;
  p.xz+=go*bend;p.y-=dot(go,go)*bend*.9;
 }
 // a lily leaf (it bends nowhere) drifts aside, whole, before whoever wades there
 else if(bend>-.001){vec2 off=root.xy-walker.xz;float d=length(off);p.xz+=off/max(d,.03)*(1.-smoothstep(.10,.60,d))*step(abs(walker.y-position.y),1.9)*.44;}
 // the season: how many blades are dry (each knows for itself), and the tint of the crowns that stand in the mirror
 vec3 paint=color.rgb;
 if(bend>0.){float dry=fract(sin(dot(floor(root.xy*64.),vec2(12.9898,78.233)))*43758.5453);paint=mix(paint,vec3(.90,.79,.47)*(.18+1.05*dot(paint,vec3(.30,.50,.20))),1.-smoothstep(season.x-.03,season.x+.03,dry));}
 if(root.w>25.)paint=min(paint*season.yzw,vec3(1.));
 // winter: straw, bleached and broken down by a quarter, on its upper side a little snow; the lilies have gone under; what stands in the mirror of the crowns is grey twigs
 if(lkSnow.z>0.){float light_=dot(paint,vec3(.30,.50,.20));if(bend>0.){paint=mix(paint,mix(vec3(.44,.40,.29),vec3(.80,.74,.57),clamp(light_*1.5,0.,1.)),.90*lkSnow.z);p.y-=root.w*.24*lkSnow.z;}else if(bend>-.001)p.y-=.45*smoothstep(.15,.85,lkSnow.z);if(root.w>25.)paint=mix(paint,vec3(.47,.43,.41)*(.55+.7*light_),lkSnow.z);}
 // At the end of what is drawn at all (reach: metres from the eye) stones and stalks have sunk into the ground, over a dozen metres of way: until 2026-12-30 the whole bank stood there from one step to the next.
 if(root.w<25.){float gone=smoothstep(reach.x,reach.y,distance(root.xy,lkEye.xz));if(gone>0.){if(bend>0.)p.xz=mix(p.xz,root.xy,gone);p.y-=(max(root.w,0.)+.07)*gone;}}
 vP=p;vN=normal.xyz;vC=vec4(paint,color.a);vH=vec2(root.w,bend);vAir=lkAirOf(p);gl_Position=viewProjection*vec4(p,1.);
}`);
const fragment=light=>bare(`precision highp float;
varying vec3 vP;varying vec3 vN;varying vec4 vC;varying vec2 vH;varying vec4 vAir;
uniform vec4 bank;uniform vec4 sunWay;
${light}
${SNOW_GLSL}
void main(){
 vec3 n=normalize(vN),paint=lkLinear(vC.rgb),to=normalize(lkEye.xyz-vP);
 float leaf=step(0.,vH.y);if(leaf>.5){if(dot(n,to)<0.)n=normalize(n+to*.6*-dot(n,to));}
 else{
  // stone: grain and veins laid over it from two sides, moss with an edge of its own on top and away from the light
  vec2 q=vP.xz*vec2(1.,.93)+vP.y*vec2(.61,.77);vec4 a=texture2D(lkTile,q*1.15),b=texture2D(lkTile,q*4.3+.31);float vein=1.-smoothstep(.0,.05,abs(texture2D(lkTile,q*.47+.11).r-.5));
  paint*=(.66+.62*a.r)*(.80+.42*b.b)*(1.-.30*vein);n=normalize(n+(vec3(b.b,a.b,b.r)-.5)*.62);
  float moss=smoothstep(.60,.68,n.y*.34+a.r*.66-dot(n,lkToward.xyz)*.12-vH.y*.34-.12)*smoothstep(.03,.10,vH.x);paint=mix(paint,vec3(.085,.125,.030)*(.65+.8*b.b),moss);
 }
 // what the water touches is dark and full; a hand above it is dry again
 float wet=(1.-leaf)*(1.-smoothstep(.012,.055,vH.x)),l=dot(paint,vec3(.2126,.7152,.0722));paint=mix(vec3(l),paint,1.+.2*wet)*mix(1.,.48,max(wet,(1.-leaf)*bank.y*.85));
 float sunny=lkSunOnGround(vP,1.),face=dot(n,lkToward.xyz),open=mix(.62,1.,smoothstep(-.05,.22,vH.x));
 vec3 c=paint*(lkSun.rgb*lkBand(face)*sunny+lkSky(n)*open);
 // light through the blade, from the other side
 float through=vC.a*bank.x*pow(clamp(dot(-to,lkToward.xyz)*.5+.5,0.,1.),2.)*sunny;c+=paint*vec3(1.15,1.2,.55)*lkSun.rgb*through*1.1;
 // one crisp glint on wet stone and waxen lily
 float h=dot(n,normalize(to+sunWay.xyz)),e=max(fwidth(h),.006);c+=vec3(.5,.49,.44)*sunWay.w*sunny*bank.z*max(max(wet,(1.-leaf)*bank.y),step(vH.y,.0001)*leaf*.35)*smoothstep(.965-e,.965+e,h);
 // snow lies on the stones, not where the water licks them, and on the backs of the bent stalks
 if(lkSnow.x>0.&&vH.x<25.){if(leaf<.5){vec2 snow=lkSnowOn(vP,n,1.,-.10)*smoothstep(.020,.065,vH.x);if(snow.x>.003)c=mix(c,lkSnowLit(vP,n,snow,sunny,1.),snow.x);}else c=mix(c,LK_SNOW*(lkSun.rgb*lkBand(face)*sunny+lkSky(vec3(0.,1.,0.))),smoothstep(.25,.95,vH.y)*smoothstep(.10,.6,lkSnow.x)*.34);}
 c=mix(c,vAir.rgb,vAir.w);gl_FragColor=vec4(lkShow(c),1.);
}`);
// A body of such corners as a mesh, one buffer for all of it.
function bodyOf(name,scene,grown,box){
 const engine=scene.getEngine(),mesh=new Mesh(name,scene),bytes=new Uint8Array(grown.corners.buffer,grown.corners.byteOffset,grown.count*STRIDE);
 const buffers=[['position',0,3,Constants.FLOAT,false],['root',12,4,Constants.FLOAT,false],['normal',28,4,Constants.BYTE,true],['color',32,4,Constants.UNSIGNED_BYTE,true]];
 let first=null;for(const [kind,offset,size,type,norm] of buffers){const b=new VertexBuffer(engine,first??bytes,kind,false,undefined,STRIDE,false,offset,size,type,norm,true);first??=b._buffer??b.getWrapperBuffer?.();mesh.setVerticesBuffer(b);}
 mesh.setIndices(grown.count>65535?grown.indices:Uint16Array.from(grown.indices),grown.count);
 mesh.setBoundingInfo(new BoundingInfo(new Vector3(box[0]-1,-1.2,box[2]-1),new Vector3(box[1]+1,box[4]??2.2,box[3]+1)));mesh.doNotSyncBoundingInfo=true;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.metadata={lookWater:true};return mesh;
}
// The space that each stretch of it takes (x, y, z from and to), as far as the strongest gust bends a stalk and whoever wades there pushes it (1.2 m), and as deep as it sinks at the end of its reach and in winter.
const BENDS=1.3,SINKS=1.6;
export function roomsOf({corners,indices,marks}){
 const n=marks.length-1,rooms=new Float32Array(n*6);
 for(let c=0;c<n;c++){let a=Infinity,b=Infinity,d=Infinity,e=-Infinity,f=-Infinity,g=-Infinity;for(let i=marks[c];i<marks[c+1];i++){const o=indices[i]*9,x=corners[o],y=corners[o+1],z=corners[o+2];if(x<a)a=x;if(x>e)e=x;if(y<b)b=y;if(y>f)f=y;if(z<d)d=z;if(z>g)g=z;}rooms.set([a-BENDS,b-SINKS,d-BENDS,e+BENDS,f+.1,g+BENDS],c*6);}
 return rooms;
}
const SEASON=Object.freeze({spring:[.20,1.12,1.14,1.18],summer:[.09,1,1,1],autumn:[.62,1.55,.92,.88],winter:[1.05,1,1,1]});
/** ends: [from where on it sinks into the ground, where nothing of it is left], metres from the eye */
export function createWaterBank({scene,light,grown,doubles=null,runBox,focus,wet,options,season='summer',ends=[54,69]}){
 const mesh=bodyOf('look-water-bank',scene,grown,runBox);
 const material=new ShaderMaterial('look-water-bank',scene,{vertexSource:vertex(light.glsl),fragmentSource:fragment(light.glsl)},{attributes:['position','root','normal','color'],uniforms:['viewProjection','wind','walker','season','reach','bank','sunWay',...light.names],samplers:[...light.samplers]});
 material.backFaceCulling=false;light.wear(material);const nobody=new Vector3(1e6,0,1e6),now=Float32Array.from(SEASON[season]??SEASON.summer);let want=SEASON[season]??SEASON.summer;
 const bound=material.onBindObservable.add(()=>{const e=material.getEffect(),s=light.sun,f=focus?.()??nobody,w=wet.sunWay;e.setFloat4('wind',s.wind.x,s.wind.y,s.wind.z,s.wind.w);e.setFloat4('walker',f.x,f.y??0,f.z,0);e.setFloat4('season',now[0],now[1],now[2],now[3]);e.setFloat2('reach',ends[0],ends[1]);e.setFloat4('bank',options.on('scatter')?1:0,wet.land.film,options.on('rough')?1:0,0);e.setFloat4('sunWay',w.x,w.y,w.z,1-s.night*.6);});
 mesh.material=material;
 // The doubles are never seen but in the water: no camera has their layer, the mirror draws its list without asking for layers.
 const twin=doubles?.count?bodyOf('look-water-doubles',scene,doubles,[runBox[0]-40,runBox[1]+40,runBox[2]-40,runBox[3]+40,26]):null;if(twin){twin.material=material;twin.layerMask=0;}
 const part=mesh.subMeshes[0],total=grown.indices.length;
 // Of what is near only the stretches that are seen, and in a strip of the kept land only those that reach into it.
 if(cropOn())stretchesSeen(mesh,grown.marks,roomsOf(grown));
 return {
  mesh,material,twin,
  // The season turns in about two seconds, blade by blade.
  season(name){want=SEASON[name]??SEASON.summer;},
  update(dt){for(let i=0;i<4;i++)now[i]+=(want[i]-now[i])*Math.min(1,dt*1.8);},
  // Only the stretch of the stream within reach of the eye (metres) is sent to be drawn.
  near(z,reach){const a=Math.max(0,Math.floor((z-reach-grown.z0)/grown.cell)),b=Math.max(0,Math.min(grown.marks.length-1,Math.ceil((z+reach-grown.z0)/grown.cell))),from=grown.marks[Math.min(a,grown.marks.length-1)],to=grown.marks[b];part.indexStart=from;part.indexCount=Math.max(0,to-from);mesh.isVisible=to>from;return part.indexCount/3;},
  triangles:total/3,bytes:grown.count*STRIDE+total*(grown.count>65535?4:2),
  dispose(){material.onBindObservable.remove(bound);mesh.dispose();twin?.dispose();material.dispose();},
 };
}
