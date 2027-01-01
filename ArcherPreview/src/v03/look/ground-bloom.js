// The flowers of the meadow on a running map (new look, L1, 2026-12-30): beds of 2 x 2 m (ground-flowers.js), petal by petal near by, a stem and six corners farther off, dots of their colour as far as a dot can be seen. Three draws; which beds are in the
// picture is only asked when the camera has moved, and where they can be at all was worked out once from the same slow noise the shader reads. Of a bed only the flowers that can stand there are sent, one by one (ground-list.js; which: ground-grow.js, asked once
// when a bed is seen for the first time): whole beds were 17,000 triangles on the cherry road, of which 2,700 were seen (2026-12-30). Off: ?fast-tufts=0.
// Lifetime: three meshes, one material and one small table for one visit of one map; dispose() frees them.
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Matrix,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {followFast} from '../../fast-switch.js';
import {bare} from './sky-glsl.js';
import {SITE_GLSL,STAND_GLSL} from './ground-glsl.js';
import {SNOW_GLSL} from './ground-snow-glsl.js';
import {TURN_GLSL} from './ground-grass-glsl.js';
import {FLOWER_GLSL} from './ground-flower-glsl.js';
import {CLEARINGS} from './ground-grass.js';
import {RAMP_COUNT} from './ground-colours.js';
import {rampFor} from './ground-cover.js';
import {BED,NUMBERS,PATCH,SEASONS,STEMS,growBed} from './ground-flowers.js';
import {createGrowth} from './ground-grow.js';
import {NOTHING,ROW,listMesh,listPicture,makeLists,stripCount} from './ground-list.js';
import {box,inStrips,seen,sides} from './ground-pick.js';
import {groundLayOn,groundLayStats} from './ground-lay-fast.js';

// from: where the six corners and where the dots begin; end: the last dots (they have faded into the meadow before). Drawn in with the grass when the phone lies (ground-grass.js: law). room: rows of the list for each
let tufts=true;followFast('tufts',value=>{tufts=value;});   // (the switch itself: ground-grass.js)
export const BLOOM=Object.freeze({touch:Object.freeze({from:Object.freeze([7,17]),end:62,room:Object.freeze([2,4,14])}),desk:Object.freeze({from:Object.freeze([9,22]),end:76,room:Object.freeze([3,8,22])})});
// stems in a piece of each of the three; beds asked in one picture; every stem of a bed
const PIECES=[8,16,64],AT_ONCE=64,ALL=2**STEMS-1,ALL_STRIPS=7,clip=new Matrix();
const vertexSource=light=>`precision highp float;precision highp int;precision highp sampler2D;
in float aId;in vec4 aPart;in float aFrom;
uniform mat4 viewProjection;uniform vec4 lgSite;uniform vec4 lgFrom;uniform vec4 lgOn;uniform vec4 lgHoldAt;uniform vec4 lgThin;uniform vec4 lgHero;uniform vec4 lgWind;uniform vec4 lgPatch;uniform vec4 lgSeason_;uniform float lgGlow;uniform float lgFar_;uniform int lgClearings;uniform vec4 lgClear[${CLEARINGS}];uniform vec4 lgRamp[${RAMP_COUNT}];
uniform sampler2D lgNoise;uniform sampler2D lgWay;uniform sampler2D lgPlace;uniform sampler2D lgHold;uniform sampler2D lgStem;uniform highp usampler2D lgList;
out vec3 vCol;
${light.glsl}${SNOW_GLSL}${bare(SITE_GLSL)}${bare(STAND_GLSL)}${bare(TURN_GLSL)}${bare(FLOWER_GLSL).replace('lgSeason[int(sort+.5)]','dot(lgSeason_,vec4(step(sort,.5),step(.5,sort)*step(sort,1.5),step(1.5,sort)*step(sort,2.5),step(2.5,sort)))')}
// aFrom, aId: which place of the list. There: column and row of its bed, which sort, which stem of the bed (lgStem: growBed's aRoot and aForm of each)
void main(void){
 int e=int(aFrom+.5)+int(aId+.5);uint w=texelFetch(lgList,ivec2(e&${ROW-1},e/${ROW}),0).x;if(w==${NOTHING}u){gl_Position=vec4(2.,2.,2.,1.);vCol=vec3(0.);return;}
 ivec2 c=ivec2(int(w&255u),int((w>>8)&255u));int sort=int((w>>16)&3u),stem=int((w>>18)&31u);
 lgFlower(texelFetch(lgStem,ivec2(stem,0),0),texelFetch(lgStem,ivec2(stem,1),0),aPart,vec4((vec2(c)+.5)*2.-lgSite.x,float((c.x*7+c.y*13+sort*3)&7),float(sort)));
}`;
const fragmentSource='precision mediump float;in vec3 vCol;void main(void){gl_FragColor=vec4(vCol,1.);}';
export function createBloom({scene,engine,camera,touch,light,sun,options,season,art,site,tone,clear,beds,hero,law}){
 const share=Float32Array.from(SEASONS[season]??SEASONS.summer);let to=null;if(!beds)return null;
 const {from,end,room}=touch?BLOOM.touch:BLOOM.desk,bed=growBed(),{wide,table}=beds,lists=makeLists(room,PIECES),growth=art.noiseData?createGrowth({site,noise:art.noiseData}):null;
 const material=new ShaderMaterial('look-flowers',scene,{vertexSource:vertexSource(light),fragmentSource},{attributes:['aId','aPart','aFrom'],uniforms:['viewProjection','lgSite','lgFrom','lgOn','lgHoldAt','lgThin','lgHero','lgWind','lgPatch','lgSeason_','lgGlow','lgFar_','lgClearings','lgClear','lgRamp',...light.names],samplers:['lgNoise','lgWay','lgPlace','lgHold','lgStem','lgList',...light.samplers]});
 material.backFaceCulling=false;light.wear(material);const thin=new Vector4(0,0,0,.002),on=new Vector4(1,1,1,1),bloom=new Vector4(...share);
 material.setVector4('lgSite',new Vector4(site.half,.5/site.half,0,0));material.setVector4('lgFrom',new Vector4(0,0,0,0));material.setVector4('lgOn',on);material.setVector4('lgHoldAt',site.holdAt);material.setVector4('lgThin',thin);material.setVector4('lgHero',hero);material.setVector4('lgWind',sun.wind);material.setVector4('lgPatch',new Vector4(PATCH,0,0,0));material.setVector4('lgSeason_',bloom);
 material.setFloat('lgGlow',1);material.setFloat('lgFar_',end);material.setInt('lgClearings',0);material.setArray4('lgClear',clear.numbers);const paint=rampFor(material,tone);
 material.setTexture('lgNoise',art.noise);material.setTexture('lgWay',site.wayTexture);material.setTexture('lgPlace',site.placeTexture);material.setTexture('lgHold',site.holdTexture);
 // Every stem of the bed has the same corners (growBed: what each is of the flower), and numbers of its own.
 const each=bed.data.length/NUMBERS/STEMS,stems=new Float32Array(STEMS*8),turned=new Float32Array(STEMS*8*2);
 for(let i=0;i<STEMS;i++){const o=i*each*NUMBERS;stems.set(bed.data.subarray(o,o+4),i*4);stems.set(bed.data.subarray(o+4,o+8),(STEMS+i)*4);for(let q=0;q<8;q++){let x=stems[i*4]*((q&1)*2-1),z=stems[i*4+1]*((q&2)-1);if(q>=4)[x,z]=[z,x];turned[(q*STEMS+i)*2]=x;turned[(q*STEMS+i)*2+1]=z;}}
 const own=RawTexture.CreateRGBATexture(stems,STEMS,2,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT);own.name='look-flower-stems';own.wrapU=own.wrapV=Texture.CLAMP_ADDRESSMODE;const list=listPicture(scene,lists,'look-flower-list');material.setTexture('lgStem',own);material.setTexture('lgList',list);
 const strips=stripCount(()=>{last[0]=NaN;}),parts=[bed.indices,bed.far,bed.dots].map((all,i)=>{
  const faces=Array.from(all.subarray(0,all.length/STEMS)),used=[...new Set(faces)].sort((a,b)=>a-b),piece=PIECES[i],corners=new Float32Array(piece*used.length*5),index=new Uint16Array(piece*faces.length);
  for(let k=0;k<piece;k++){used.forEach((c,q)=>{corners[(k*used.length+q)*5]=k;corners.set(bed.data.subarray(c*NUMBERS+8,c*NUMBERS+12),(k*used.length+q)*5+1);});faces.forEach((c,q)=>{index[k*faces.length+q]=k*used.length+used.indexOf(c);});}
  return listMesh({scene,engine,name:'look-flowers-'+i,list:lists.lists[i],kinds:[['aId',1],['aPart',4]],corners,index,material,tell:strips.tell});
 });
 // Which stems of a bed can stand there in this season, one bit for each; asked once (AT_ONCE beds in a picture; until then all of them are sent). -1: not yet.
 const stand=new Int32Array(wide*wide*4).fill(-1),shares=new Float32Array(4).fill(-1);let left=0,waits=false;
 function standing(c,r,sort,id){
  if(growth===null||!tufts||tone.on[0]!==1)return ALL;let bits=stand[id+sort];if(bits>=0)return bits;if(left--<=0){waits=true;return ALL;}
  bits=0;const q=((c*7+r*13+sort*3)&7)*STEMS,x=(c+.5)*BED-site.half,z=(r+.5)*BED-site.half,part=Math.min(1,1.3*share[sort]);for(let i=0;i<STEMS;i++)if(growth.flower(x+turned[(q+i)*2],z+turned[(q+i)*2+1],sort)*part>stems[i*4+3]-.001)bits|=1<<i;
  return stand[id+sort]=bits;
 }
 const reach=Math.ceil(end/BED)+1,squares=[];for(let a=-reach;a<=reach;a++)for(let b=-reach;b<=reach;b++)if(Math.hypot(a,b)*BED<end+BED)squares.push([a,b]);squares.sort((p,q)=>Math.hypot(...p)-Math.hypot(...q));
 const order=new Int16Array(squares.length*2);squares.forEach(([a,b],i)=>{order[i*2]=a;order[i*2+1]=b;});
 let ready=false,gone=false,last=[NaN,0,0,0,0,0,0],stamp=-1,was=null,wasLay=null,waitCooldown=0;
 const waiting=(async()=>{for(const part of parts){part.mesh.thinInstanceCount=1;await material.forceCompilationAsync(part.mesh,{useInstances:true}).catch(()=>{});part.mesh.thinInstanceCount=0;}ready=!gone;})();
 function lay(){
  const layFast=groundLayOn();
  const eye=camera.globalPosition,m=camera.getViewMatrix().m,fx=-m[2],fy=-m[6],fz=-m[10],k=Math.tan(camera.fov/2),view=k*engine.getAspectRatio(camera);
  strips.step();if(was!==tufts||wasLay!==layFast){was=tufts;wasLay=layFast;last[0]=NaN;waitCooldown=0;}
  const widePad=layFast&&!strips.cut;
  const maxMove=widePad?.95:layFast?.42:.26,minDot=widePad?.99619:layFast?.9979:.9998;
  const moved=!(Math.abs(eye.x-last[0])+Math.abs(eye.y-last[1])+Math.abs(eye.z-last[2])<maxMove&&fx*last[3]+fy*last[4]+fz*last[5]>minDot&&Math.abs(k-last[6])<.004);
  if(!moved){
   if(!waitCooldown){if(layFast)groundLayStats.bloomSkips++;return;}
   if(--waitCooldown>0){if(layFast)groundLayStats.bloomSkips++;return;}
  }
  if(layFast)groundLayStats.bloomRuns++;
  last[0]=eye.x;last[1]=eye.y;last[2]=eye.z;last[3]=fx;last[4]=fy;last[5]=fz;last[6]=k;thin.w=2*k/engine.getRenderHeight();
  const cx=Math.floor((eye.x+site.half)/BED),cz=Math.floor((eye.z+site.half)/BED),sideNorm=Math.sqrt(1+view*view),topNorm=Math.sqrt(1+k*k),sideRoom=(widePad?2.85:1.9)*sideNorm,topRoom=(widePad?3.05:2.1)*topNorm,sideSlope=widePad?view+.102*sideNorm:layFast?view+.072*sideNorm:view,topSlope=widePad?k+.102*topNorm:layFast?k+.072*topNorm:k,hold=site.hold,rowOf=hold.n,drawn=law?Math.min(1,law.knees[1]/law.whole):1,last_=end*(.45+.55*drawn),maxD2=(last_+(widePad?2.38:1.41))*(last_+(widePad?2.38:1.41)),cut=strips.cut;for(const l of lists.lists)l.n=0;material.setFloat('lgFar_',last_);left=AT_ONCE;waits=false;
  for(let i=0;i<4;i++)if(shares[i]!==share[i]){shares.set(share);stand.fill(-1);break;}if(cut)sides(camera.getViewMatrix().multiplyToRef(camera.getProjectionMatrix(),clip).m,cut);
  for(let i=0;i<order.length;i+=2){
   const c=cx+order[i],r=cz+order[i+1];if(c<0||r<0||c>=wide||r>=wide)continue;const id=(r*wide+c)*4;if(!(table[id]|table[id+1]|table[id+2]|table[id+3]))continue;
   const x=(c+.5)*BED-site.half,z=(r+.5)*BED-site.half,dx=x-eye.x,dz=z-eye.z,d2=dx*dx+dz*dz;if(d2>maxD2)break;
   const gx=Math.min(rowOf-1,Math.round((x+hold.size/2)/hold.size*(rowOf-1))),gz=Math.min(rowOf-1,Math.round((hold.size/2-z)/hold.size*(rowOf-1))),dy=hold.data[(gz*rowOf+gx)*4]+.3-eye.y,ahead=dx*fx+dy*fy+dz*fz;
   if(ahead<-1.5||Math.abs(dx*m[0]+dy*m[4]+dz*m[8])>ahead*sideSlope+sideRoom||Math.abs(dx*m[1]+dy*m[5]+dz*m[9])>ahead*topSlope+topRoom)continue;
   const d=Math.sqrt(d2)-1.41;const into=lists.lists[d<from[0]*drawn?0:d<from[1]*drawn?1:2];if(cut){box(x,dy+eye.y,z,1.2,1,d+1.41);seen();}
   for(let sort=0;sort<4;sort++){
    if(!table[id+sort]||share[sort]<=.01)continue;let bits=standing(c,r,sort,id);const word=c|r<<8|sort<<16,strip_=cut?inStrips():ALL_STRIPS;
    for(let i=0;bits!==0&&into.n<into.room;i++,bits>>>=1)if(bits&1){into.side[into.n]=strip_;into.numbers[into.at+into.n++]=word|i<<18;}
   }
  }
  for(let i=0;i<parts.length;i++){lists.lists[i].close(cut);parts[i].send(list);}
  waitCooldown=waits?(widePad?4:1):0;
 }
 return {
  waiting,parts,material,get ready(){return ready;},get calm(){return !ready||to===null&&stamp===options.stamp();},
  // the season turns: what fades goes on standing until it is gone
  season(name){to=SEASONS[name]??SEASONS.summer;},rest(){for(const p of parts)p.mesh.setEnabled(false);last[0]=NaN;},show(seen){if(!seen)this.rest();last[0]=NaN;},
  update(dt=0){if(gone||!ready)return;if(to){let left=0;for(let i=0;i<4;i++){const d=to[i]-share[i],step=Math.min(Math.abs(d),dt*.5);share[i]+=Math.sign(d)*step;left+=Math.abs(d)-step;}bloom.copyFromFloats(share[0],share[1],share[2],share[3]);last[0]=NaN;if(left<1e-4)to=null;}paint();on.copyFromFloats(tone.on[0],tone.on[1],tone.on[2],tone.on[3]);material.setInt('lgClearings',clear.count);if(stamp!==options.stamp()){stamp=options.stamp();material.setFloat('lgGlow',options.amount('scatter'));}},
  /** which beds are in the picture: asked when the frame is drawn (ground-part.js) */
  lay(){if(!gone&&ready)lay();},
  cost(){let draws=0,triangles=0;for(const p of parts)if(p.list.pieces){draws++;triangles+=p.list.pieces*p.triangles;}return {draws,triangles,stems:parts.map(p=>p.list.n)};},
  dispose(){if(gone)return;gone=true;ready=false;for(const p of parts){p.mesh.dispose();p.buffer.dispose();}material.dispose(false,false);own.dispose();list.dispose();},
 };
}
