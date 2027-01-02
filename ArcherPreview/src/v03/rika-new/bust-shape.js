// Natural teardrop bust silhouette & clean linen shirt shading for New Rika (2027-01-02, user request #4).
// Reshapes bind-pose shirt/bust overhang vertices once at load time (preserving the original GLB intact)
// so the blouse flows smoothly from collarbone to a softly rounded underside ending cleanly above the corset
// without increasing volume or exposure. Front lobe centers sit naturally apart at chest width with a gentle
// linen bridge across center (no center-clumping and no deep cleavage trench). Also smooths lumpy shirt normals
// and cleans muddy grey-brown texture blotches on white shirt fabric only (leaving skin, laces, corset, skirt,
// gloves and boots untouched). Toggle off for A/B comparison with ?bustfix=0.
import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {isRuntimeOutline} from '../../character-outlines.js';

const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const short=n=>n.replace(/^.*mixamorig:/,'');

export function bustFixEnabled(){
 try{return new URLSearchParams(globalThis.location?.search??'').get('bustfix')!=='0';}
 catch{return true;}
}

// Front corset top-edge surface approximation measured directly from rika_new_primitive2:
// x=0: (y=1.156, z=0.131), x=+-0.04: (1.151, 0.120), x=+-0.06: (1.158, 0.105), x=+-0.08: (1.164, 0.076), x=+-0.10: (1.165, 0.055)
const corsetZ=x=>0.1315*Math.cos(clamp(Math.abs(x)/0.118,0,1)*1.12);
const corsetY=x=>1.153+0.012*smooth(0.035,0.092,Math.abs(x));

/**
 * Reshapes Rika's bind-pose body mesh (`rika_new_primitive1`) in place before outlines,
 * shirt-shade, cape relief, or LODs are derived from it.
 */
export function reshapeRikaBustMesh(model){
 if(!bustFixEnabled()||!model?.meshes)return false;
 const mesh=model.meshes.find(m=>m.skeleton&&!isRuntimeOutline(m)&&(m.name==='rika_new_primitive1'||/body/.test(m.material?.name??'')));
 if(!mesh||mesh.metadata?.moonforestBustReshaped)return false;
 const P=mesh.getVerticesData(VertexBuffer.PositionKind);
 const N=mesh.getVerticesData(VertexBuffer.NormalKind);
 const I=mesh.getIndices();
 const J=mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
 const W=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
 if(!P||!N||!I)return false;

 const n=P.length/3;
 const pos=new Float32Array(P);
 const nor=new Float32Array(N);
 const touched=new Uint8Array(n);
 const shirtVert=new Uint8Array(n);
 const bones=mesh.skeleton?.bones?.map(b=>short(b.name))??[];
 const isShirtBone=bones.map(bn=>/^(Spine1|Spine2|bust_[LR]|fold_[LR]|cloth_bl\d|cloth_col[LR]|cloth_side[LR]|(Left|Right)(Shoulder|Arm)|half_arm[LR]|scapula[LR]|trap[LR]|delt[LR]|sleeve[LR]|pit[LR]|axfront[LR]|axrear[LR]|cloth_puff[LR]\d?|elbow[LR])$/.test(bn));

 // Mark shirt vertices by bone weights + height (strictly excluding corset, skirt, lower forearms/gloves, head/neck skin)
 for(let i=0;i<n;i++){
  const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];
  if(y<1.125||y>1.375)continue;
  let sw=0;
  if(J&&W){for(let k=0;k<4;k++){const w=W[i*4+k];if(w>0&&isShirtBone[J[i*4+k]])sw+=w;}}
  else sw=1;
  if(sw>0.35&&Math.hypot(x,z)<0.46)shirtVert[i]=1;
 }

 // Sculpt front chest / lower-bust blouse overhang into a clean natural teardrop resting cleanly above the corset
 for(let i=0;i<n;i++){
  const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];
  if(!shirtVert[i]||y<1.128||y>1.295||Math.abs(x)>0.132)continue;
  const zC=corsetZ(x),yC=corsetY(x);
  // Only move vertices projecting forward of the tucked inner corset wall so the inner shirt seam stays locked inside the corset (zero gap)
  const outFromCorset=smooth(zC-0.002,zC+0.022,z);
  if(outFromCorset<=0.001)continue;
  // Horizontal taper smoothly to 0 at side torso / armhole (wider slightly to keep outer chest fullness natural)
  const hx=1-smooth(0.094,0.130,Math.abs(x));
  const env=outFromCorset*hx;
  if(env<=0.001)continue;

  // 1) Monotonic vertical lift (identical side-profile curve approved in AFTER):
  // pulls sagging overhang neatly up above corset top (yC~1.155), shifting apex to natural y=1.196..1.200,
  // tapering to 0 by y=1.268 (zero collar/exposure change).
  let lift=0;
  if(y<1.268){
   const lowLift=0.0245*(1-smooth(1.136,1.258,y));
   const midLift=0.0065*Math.exp(-(((y-1.176)/0.036)**2));
   lift=(lowLift+midLift)*env;
  }
  const yNew=y+lift;

  // 2) Front separation without changing side silhouette or volume:
  // Gently shift left/right lobe centers slightly outward toward natural chest width (~6.0-6.8cm) while keeping
  // centerline (x=0) fixed and outer armhole/side torso (|x|>=10.6cm) untouched.
  const ax0=Math.abs(x);
  const vertBand=smooth(1.150,1.182,yNew)*(1-smooth(1.236,1.276,yNew));
  const shiftOut=0.0078*smooth(0.006,0.044,ax0)*(1-smooth(0.072,0.108,ax0))*env*vertBand;
  const xNew=x+(x>=0?shiftOut:-shiftOut);
  const ax=Math.abs(xNew);

  // Broad, gentle linen-cloth bridge across center (smooth flat slope at x=0, zero harsh cleavage groove)
  // with peak fullness sitting cleanly at |x| ~ 5.8-7.4cm instead of clumped near center.
  const centerBridge=1-smooth(0.0,0.052,ax);
  const sideFade=1-smooth(0.074,0.118,ax);
  const centerDipZ=0.0098*centerBridge;

  // 3) Clean teardrop depth envelope (same side silhouette max <= 0.1620, never enlarging bust)
  let zNew=z;
  const underBand=1-smooth(1.154,1.196,yNew);
  if(underBand>0){
   const u=clamp((yNew-yC)/0.042,0,1);
   const arc=Math.sqrt(Math.max(0,1-(1-u)*(1-u))); // crisp rounded quarter-ellipse underside
   const apexZ=0.1618-centerDipZ-0.017*(1-sideFade);
   const baseZ=zC+0.007;
   const targetZ=baseZ+(apexZ-baseZ)*arc;
   if(zNew>targetZ){
    zNew=zNew+(targetZ-zNew)*env*smooth(0.0,0.85,underBand);
   }
  }

  // Keep maximum projection <= 0.1620 (identical side profile cap, natural left/right front separation)
  const maxCap=0.1620-centerDipZ-0.018*(1-sideFade);
  if(zNew>maxCap){
   zNew=zNew+(maxCap-zNew)*env*0.88;
  }

  // Gentle outer-lobe support (|x| ~ 5.6..7.8cm, yNew ~ 1.18..1.23) strictly capped <= 0.1615 so side silhouette never grows
  const outerLobe=smooth(0.046,0.064,ax)*(1-smooth(0.076,0.098,ax))*smooth(1.170,1.192,yNew)*(1-smooth(1.220,1.250,yNew));
  if(outerLobe>0.01){
   const wantOuter=0.1605-0.008*(1-sideFade);
   if(zNew<wantOuter){
    zNew+=Math.min(0.0038,(wantOuter-zNew)*0.45)*outerLobe*env;
   }
  }

  // Gentle upper-slope polish (yNew in 1.202..1.285): continuous teardrop slope without inflating volume
  const upperBand=smooth(1.202,1.224,yNew)*(1-smooth(1.258,1.285,yNew));
  if(upperBand>0){
   const uTop=clamp((yNew-1.200)/0.085,0,1);
   const slopeZ=0.1615*(1-0.44*Math.pow(uTop,1.45))-centerDipZ*0.65-0.019*(1-sideFade);
   const diff=slopeZ-zNew;
   zNew+=clamp(diff,-0.0045,0.0028)*upperBand*env*0.55;
  }

  // Keep center linen cloth flowing softly into the corset top without a sharp indentation or single-lump bulge
  if(centerBridge>0.01&&yNew<1.205){
   const cSoft=(1-smooth(1.158,1.205,yNew))*centerBridge*env;
   zNew-=0.0035*cSoft;
  }

  pos[i*3]=xNew;
  pos[i*3+1]=yNew;
  pos[i*3+2]=zNew;
  touched[i]=1;
 }

 // Recompute smooth area-weighted normals for all reshaped triangles + smooth lumpy normals across front shirt
 const accN=new Float32Array(n*3);
 const useAcc=new Uint8Array(n);
 for(let t=0;t<I.length;t+=3){
  const a=I[t],b=I[t+1],c=I[t+2];
  if(!(touched[a]||touched[b]||touched[c]))continue;
  useAcc[a]=useAcc[b]=useAcc[c]=1;
 }
 const frontShirt=new Uint8Array(n);
 for(let i=0;i<n;i++){
  if(shirtVert[i]&&pos[i*3+1]>=1.148&&pos[i*3+1]<=1.335&&Math.abs(pos[i*3])<=0.130&&pos[i*3+2]>=0.025)frontShirt[i]=1;
 }
 let windVote=0;
 for(let t=0;t<I.length;t+=3){
  const a=I[t],b=I[t+1],c=I[t+2];
  if(!(frontShirt[a]||frontShirt[b]||frontShirt[c]))continue;
  const ax=pos[b*3]-pos[a*3],ay=pos[b*3+1]-pos[a*3+1],az=pos[b*3+2]-pos[a*3+2];
  const bx=pos[c*3]-pos[a*3],by=pos[c*3+1]-pos[a*3+1],bz=pos[c*3+2]-pos[a*3+2];
  const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
  windVote+=nx*(nor[a*3]+nor[b*3]+nor[c*3])+ny*(nor[a*3+1]+nor[b*3+1]+nor[c*3+1])+nz*(nor[a*3+2]+nor[b*3+2]+nor[c*3+2]);
 }
 const windSign=windVote<0?-1:1;
 for(let t=0;t<I.length;t+=3){
  const a=I[t],b=I[t+1],c=I[t+2];
  if(!(useAcc[a]||useAcc[b]||useAcc[c]||frontShirt[a]||frontShirt[b]||frontShirt[c]))continue;
  const ax=pos[b*3]-pos[a*3],ay=pos[b*3+1]-pos[a*3+1],az=pos[b*3+2]-pos[a*3+2];
  const bx=pos[c*3]-pos[a*3],by=pos[c*3+1]-pos[a*3+1],bz=pos[c*3+2]-pos[a*3+2];
  const nx=(ay*bz-az*by)*windSign,ny=(az*bx-ax*bz)*windSign,nz=(ax*by-ay*bx)*windSign;
  accN[a*3]+=nx;accN[a*3+1]+=ny;accN[a*3+2]+=nz;
  accN[b*3]+=nx;accN[b*3+1]+=ny;accN[b*3+2]+=nz;
  accN[c*3]+=nx;accN[c*3+1]+=ny;accN[c*3+2]+=nz;
 }
 for(let i=0;i<n;i++){
  if(!(touched[i]||frontShirt[i]))continue;
  const l=Math.hypot(accN[i*3],accN[i*3+1],accN[i*3+2]);
  if(l>1e-8){
   const k=touched[i]?1.0:0.45;
   const nx=nor[i*3]*(1-k)+(accN[i*3]/l)*k;
   const ny=nor[i*3+1]*(1-k)+(accN[i*3+1]/l)*k;
   const nz=nor[i*3+2]*(1-k)+(accN[i*3+2]/l)*k;
   const nl=Math.hypot(nx,ny,nz)||1;
   nor[i*3]=nx/nl;nor[i*3+1]=ny/nl;nor[i*3+2]=nz/nl;
  }
 }

 // 2 gentle neighbor normal-smoothing passes strictly on front shirt & upper sleeves to eliminate blotchy toon-band noise
 const adj=new Map();
 for(let t=0;t<I.length;t+=3){
  const a=I[t],b=I[t+1],c=I[t+2];
  if(!(shirtVert[a]||shirtVert[b]||shirtVert[c]))continue;
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
   if(!shirtVert[u]||!shirtVert[v])continue;
   let lu=adj.get(u);if(!lu)adj.set(u,lu=[]);lu.push(v);
   let lv=adj.get(v);if(!lv)adj.set(v,lv=[]);lv.push(u);
  }
 }
 const tmpN=new Float32Array(n*3);
 for(let pass=0;pass<2;pass++){
  tmpN.set(nor);
  for(const [i,nbs] of adj){
   const y=pos[i*3+1];
   if(y>1.335||y<1.148)continue;
   const blend=frontShirt[i]?0.58:0.35;
   let sx=0,sy=0,sz=0,cnt=0;
   for(let k=0;k<nbs.length;k++){
    const j=nbs[k];
    const d=nor[i*3]*nor[j*3]+nor[i*3+1]*nor[j*3+1]+nor[i*3+2]*nor[j*3+2];
    if(d>0.55){sx+=nor[j*3];sy+=nor[j*3+1];sz+=nor[j*3+2];cnt++;}
   }
   if(cnt>0){
    const mx=nor[i*3]*(1-blend)+(sx/cnt)*blend;
    const my=nor[i*3+1]*(1-blend)+(sy/cnt)*blend;
    const mz=nor[i*3+2]*(1-blend)+(sz/cnt)*blend;
    const ml=Math.hypot(mx,my,mz)||1;
    tmpN[i*3]=mx/ml;tmpN[i*3+1]=my/ml;tmpN[i*3+2]=mz/ml;
   }
  }
  nor.set(tmpN);
 }

 mesh.setVerticesData(VertexBuffer.PositionKind,pos,false);
 mesh.setVerticesData(VertexBuffer.NormalKind,nor,false);
 mesh.metadata={...mesh.metadata,moonforestBustReshaped:true,shirtCleanMask:shirtVert};
 return true;
}

class RikaShirtCleanPlugin extends MaterialPluginBase{
 constructor(material){
  // Priority 333 runs before RikaStockings (334), NpcToonBands (336) and WetFigure (338)
  // so rain soaking, snow accumulation and lighting still operate normally on the cleaned white shirt.
  super(material,'MoonforestRikaShirtClean',333,{MOONFOREST_RIKA_SHIRT_CLEAN:true},true,false);
  this.doNotSerialize=true;
  this._enable(true);
 }
 getClassName(){return 'MoonforestRikaShirtClean';}
 getAttributes(attributes){attributes.push('shirtClean');}
 getCustomCode(type){
  if(type==='vertex'){
   return {
    CUSTOM_VERTEX_DEFINITIONS:'attribute float shirtClean;\nvarying float vShirtClean;',
    CUSTOM_VERTEX_MAIN_END:'vShirtClean=shirtClean;',
   };
  }
  if(type==='fragment'){
   return {
    CUSTOM_FRAGMENT_DEFINITIONS:'varying float vShirtClean;',
    CUSTOM_FRAGMENT_BEFORE_LIGHTS:`
     if(vShirtClean>.05){
      float mx=max(surfaceAlbedo.r,max(surfaceAlbedo.g,surfaceAlbedo.b));
      float mn=min(surfaceAlbedo.r,min(surfaceAlbedo.g,surfaceAlbedo.b));
      float sat=(mx-mn)/max(mx,.001);
      float lum=dot(surfaceAlbedo,vec3(.2126,.7152,.0722));
      float isWhiteCloth=smoothstep(.14,.26,lum)*(1.-smoothstep(.20,.34,sat));
      float blotch=smoothstep(.76,.34,lum)*isWhiteCloth*vShirtClean;
      vec3 cleanLinen=vec3(.78,.755,.725);
      vec3 evened=mix(surfaceAlbedo,max(surfaceAlbedo,cleanLinen*.92),blotch*.72);
      float eLum=dot(evened,vec3(.2126,.7152,.0722));
      evened=mix(evened,vec3(1.015,.995,.975)*eLum,blotch*.45);
      surfaceAlbedo=mix(surfaceAlbedo,evened,isWhiteCloth*vShirtClean);
     }
    `,
   };
  }
  return null;
 }
}

const cleanPlugins=new WeakMap();
const painted=mesh=>mesh.material?.getClassName?.()==='PBRMaterial'&&mesh.getScene().getEngine().webGLVersion>=2;

export function attachRikaShirtClean(meshes){
 if(!bustFixEnabled())return {none(){},dispose(){}};
 const attached=[];
 for(const mesh of meshes){
  if(!mesh||isRuntimeOutline(mesh)||!mesh.skeleton)continue;
  if(!/body/.test(mesh.material?.name??'')&&mesh.name!=='rika_new_primitive1')continue;
  const n=mesh.getTotalVertices?.()??0;if(!n)continue;
  const srcMask=mesh.metadata?.shirtCleanMask;
  const mask=new Float32Array(n);
  if(srcMask&&srcMask.length===n){
   const P=mesh.getVerticesData(VertexBuffer.PositionKind);
   for(let i=0;i<n;i++){
    if(!srcMask[i])continue;
    const y=P[i*3+1];
    mask[i]=smooth(1.132,1.158,y)*(1-smooth(1.345,1.372,y));
   }
  }
  mesh.setVerticesBuffer(new VertexBuffer(mesh.getEngine(),mask,'shirtClean',false,false,1));
  if(painted(mesh)&&!cleanPlugins.has(mesh.material)){
   cleanPlugins.set(mesh.material,new RikaShirtCleanPlugin(mesh.material));
  }
  attached.push(mesh);
 }
 return {
  attached,
  none(extraMeshes){
   for(const mesh of extraMeshes)if(mesh&&!mesh.isDisposed?.()&&!mesh.isVerticesDataPresent('shirtClean')){
    mesh.setVerticesBuffer(new VertexBuffer(mesh.getEngine(),new Float32Array(mesh.getTotalVertices()),'shirtClean',false,false,1));
   }
  },
  dispose(){},
 };
}
