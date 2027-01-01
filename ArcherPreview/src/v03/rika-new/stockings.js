// Rika sheer dark-brown-black stockings shader plugin (2027-01-02, user rika-design-0102.jpg).
// Changes ONLY leg skin albedo/shading without altering leg mesh geometry, boots, skirt, gloves,
// shirt or outline shells. Zero gap under skirt (up to y=0.865) or inside boots (down to y=0.155).
// Toggles live between 'stockings' and 'bare' via src/v03/leg-style.js with zero draw-call overhead.
import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {isRuntimeOutline} from '../../character-outlines.js';
import {legStyleChoice,registerLegStyleListener} from '../leg-style.js';

const short=name=>name.replace(/^.*mixamorig:/,'');
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

/**
 * Computes per-vertex vec2 `legMask = [coverage, sheerWeight]` on Rika's body mesh in bind pose:
 *  - coverage:
 *      0.0 = non-leg (skirt cloth_sk*, upper body, arms, hands, outer boot cuff/foot)
 *      0.5 = narrow boot-cuff rim transition band (y in [0.175, 0.236] with leg radius check; fragment gates by warm skin hue so boot leather stays 100% untouched while inner ankle stays 100% covered)
 *      1.0 = solid leg skin from above boot cuff (y >= 0.232) up into upper thigh/pelvis under skirt (y <= 0.875)
 *  - sheerWeight (0..1): stronger subtle skin-through sheen on front thighs & knees (y ~ 0.44..0.78, +z front), softer on calves & back.
 */
export function buildLegMask(P,N,J,W,names,bones){
 const n=P.length/3,out=new Float32Array(n*2);
 const isLeg=names.map(bn=>/^(Left|Right)(UpLeg|Leg)$/.test(bn));
 const isFoot=names.map(bn=>/^(Left|Right)(Foot|ToeBase|Toe_End)$/.test(bn));
 const isSkirt=names.map(bn=>/^cloth_sk/.test(bn));
 const isHips=names.map(bn=>bn==='Hips');
 const jointPos=name=>{
  const i=names.indexOf(name);
  if(i<0)return null;
  const m=Matrix.Invert(bones[i].getAbsoluteInverseBindMatrix()).m;
  return [m[12],m[13],m[14]];
 };
 const lLeg=jointPos('LeftLeg')??[0.075,0.518,0.016];
 const rLeg=jointPos('RightLeg')??[-0.075,0.518,0.016];
 const lFoot=jointPos('LeftFoot')??[0.087,0.105,-0.013];
 const rFoot=jointPos('RightFoot')??[-0.087,0.105,-0.013];
 let any=false;

 for(let i=0;i<n;i++){
  let legW=0,footW=0,skirtW=0,hipsW=0;
  for(let k=0;k<4;k++){
   const w=W[i*4+k];if(!w)continue;
   const idx=J[i*4+k];
   if(isLeg[idx])legW+=w;
   else if(isFoot[idx])footW+=w;
   else if(isSkirt[idx])skirtW+=w;
   else if(isHips[idx])hipsW+=w;
  }
  if(skirtW>=0.08)continue; // Never tint skirt fabric
  const x=P[i*3],y=P[i*3+1],z=P[i*3+2];
  // Above pelvis/skirt waist or below ankle inside boot -> skip
  if(y>0.895||y<0.155)continue;
  // Determine nearest lower-leg axis (interpolated between knee and ankle) for inner ankle vs outer boot cuff
  const leftSide=x>=0;
  const topA=leftSide?lLeg:rLeg,botA=leftSide?lFoot:rFoot;
  const tAxis=clamp((y-botA[1])/Math.max(1e-4,topA[1]-botA[1]),0,1);
  const ax=botA[0]+(topA[0]-botA[0])*tAxis,az=botA[2]+(topA[2]-botA[2])*tAxis;
  const rAxis=Math.hypot(x-ax,z-az);

  let cov=0;
  if(legW>=0.35){
   if(y>=0.305){
    // Upper calf, knee, thigh, and upper thigh inside skirt: 100% solid coverage (zero gap)
    cov=1.0;
   }else if(y>=0.165){
    // Boot cuff & lower calf zone (y in [0.165, 0.305]): use fragment skin-hue gate (cov = 0.5)
    // so boot cuff leather rim is 100% untouched while all exposed/inner-boot ankle skin stays 100% covered.
    if(rAxis<0.072)cov=0.5;
   }
  }else if(hipsW>=0.40&&legW+hipsW>=0.70&&y<=0.885){
   // Pelvis / upper-thigh transition tucked strictly inside the skirt (radius < 0.145 from hips centerline)
   const rHip=Math.hypot(x,z-0.015);
   if(rHip<0.148&&y>=0.74)cov=1.0;
  }else if(footW>=0.35&&legW>=0.10&&y>=0.165&&y<0.232&&rAxis<0.056){
   // Ankle joint blend strictly inside the boot opening (skin-gated)
   cov=0.5;
  }
  if(cov<=0)continue;
  any=true;
  // Sheer weight: strongest on front of knees (y~0.50) and front thighs (y~0.54..0.78), gentler on calves & back.
  const nz=N?N[i*3+2]:0;
  const front=smooth(-0.15,0.65,nz);
  const ky=(y-0.515)/0.11;
  const kneeBand=Math.exp(-(ky*ky));
  const thighBand=smooth(0.42,0.56,y)*(1-smooth(0.76,0.86,y));
  const calfBand=smooth(0.24,0.36,y)*(1-smooth(0.46,0.54,y))*0.45;
  const sheer=clamp((0.28+0.72*front)*Math.max(kneeBand,thighBand*0.92,calfBand),0.12,1.0);
  out[i*2]=cov;
  out[i*2+1]=sheer;
 }
 return any?out:null;
}

class RikaStockingsPlugin extends MaterialPluginBase{
 constructor(material,state){
  // Priority 334 in CUSTOM_FRAGMENT_BEFORE_LIGHTS runs BEFORE WetFigure (338) and NpcToonBands (336)
  // so dark sheer stockings receive rain soaking, snow accumulation, drying, lighting and fog identically to cloth,
  // while bare-leg mode (stockingMode.x < 0.5) leaves skin untouched for WetFigure skin drops.
  super(material,'MoonforestRikaStockings',334,{MOONFOREST_RIKA_STOCKINGS:true},true,false);
  this.doNotSerialize=true;
  this.registerForExtraEvents=true;
  this.state=state;
  this._enable(true);
 }
 getClassName(){return 'MoonforestRikaStockings';}
 getAttributes(attributes){attributes.push('legMask');}
 getUniforms(){return {ubo:[{name:'stockingMode',size:4,type:'vec4'}],fragment:'uniform vec4 stockingMode;'};}
 hardBindForSubMesh(buffer){
  buffer.updateFloat4('stockingMode',this.state.on?1:0,0,0,0);
 }
 getCustomCode(type){
  if(type==='vertex'){
   return {
    CUSTOM_VERTEX_DEFINITIONS:'attribute vec2 legMask;\nvarying vec2 vLegMask;',
    CUSTOM_VERTEX_MAIN_END:'vLegMask=legMask;',
   };
  }
  if(type==='fragment'){
   return {
    CUSTOM_FRAGMENT_DEFINITIONS:'varying vec2 vLegMask;',
    // Runs before WetFigure (338) in CUSTOM_FRAGMENT_BEFORE_LIGHTS so rain/snow/drying treat stockings as dark fabric!
    CUSTOM_FRAGMENT_BEFORE_LIGHTS:`
     if(stockingMode.x>.5&&vLegMask.x>.01){
      float legCov=vLegMask.x;
      if(legCov<.75){
       // Boot-cuff rim & lower-calf zone: only tint bright warm skin pixels (linear peach skin lum>0.26, r>0.34),
       // leaving darker brown boot cuff leather (lum<0.22) 100% untouched.
       float lum=dot(surfaceAlbedo,vec3(.2126,.7152,.0722));
       float warm=smoothstep(.32,.46,surfaceAlbedo.r)*smoothstep(1.06,1.22,surfaceAlbedo.r/max(surfaceAlbedo.b,.001))*smoothstep(.24,.34,lum);
       legCov=warm;
      }else{
       legCov=1.;
      }
      if(legCov>.01){
       vec3 nW=normalize(normalW);
       float ndv=clamp(abs(dot(nW,viewDirectionW)),0.,1.);
       // 60-80 denier dark espresso-black tights: opaque dark rim, subtle warm skin peek on front thighs & knees.
       float sheer=(.035+.210*vLegMask.y)*pow(ndv,1.55);
       vec3 baseTights=vec3(.0165,.0096,.0092);
       vec3 skinPeek=surfaceAlbedo*vec3(.60,.45,.39);
       vec3 stocked=mix(baseTights,skinPeek,sheer);
       surfaceAlbedo=mix(surfaceAlbedo,stocked,legCov);
      }
     }
    `,
   };
  }
  return null;
 }
}

const plugins=new WeakMap();
const painted=mesh=>mesh.material?.getClassName?.()==='PBRMaterial'&&mesh.getScene().getEngine().webGLVersion>=2;

/**
 * Attaches live-toggleable sheer stockings to Rika's body skin mesh(es).
 * Extra meshes sharing Rika's body material (skirt lining/panel/wrap) receive zero legMask so the vertex attribute is always present.
 */
export function attachRikaStockings(meshes){
 const state={on:legStyleChoice()==='stockings'};
 const attached=[];
 for(const mesh of meshes){
  const sk=mesh.skeleton;
  if(!sk||isRuntimeOutline(mesh)||!mesh.isVerticesDataPresent(VertexBuffer.MatricesIndicesKind))continue;
  if(!/body/.test(mesh.material?.name??'')&&mesh.name!=='rika_new_primitive1')continue;
  const P=mesh.getVerticesData(VertexBuffer.PositionKind);
  const N=mesh.getVerticesData(VertexBuffer.NormalKind);
  const J=mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const W=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
  if(!P||!J||!W)continue;
  const names=sk.bones.map(b=>short(b.name));
  const mask=buildLegMask(P,N,J,W,names,sk.bones);
  if(!mask)continue;
  mesh.setVerticesBuffer(new VertexBuffer(mesh.getEngine(),mask,'legMask',false,false,2));
  if(painted(mesh)){
   let plugin=plugins.get(mesh.material);
   if(!plugin)plugins.set(mesh.material,plugin=new RikaStockingsPlugin(mesh.material,state));
   else plugin.state=state;
  }
  attached.push(mesh);
 }
 const unsub=registerLegStyleListener(id=>{state.on=id==='stockings';});
 return {
  state,
  attached,
  none(extraMeshes){
   for(const mesh of extraMeshes)if(mesh&&!mesh.isDisposed?.()&&!mesh.isVerticesDataPresent('legMask')){
    mesh.setVerticesBuffer(new VertexBuffer(mesh.getEngine(),new Float32Array(mesh.getTotalVertices()*2),'legMask',false,false,2));
   }
  },
  dispose(){unsub();},
 };
}
