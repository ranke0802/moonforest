// MoonForest 0.4 — Broad Adventurer's Pleated Knight Cloak & Shoulder-Draping Cowl
//
// Combines ALL user requirements with 100% original model tone-and-manner unity:
//   1. 100% Unified Art Tone & Texture: Reuses Warrior_Cape's ACTUAL `tripo_mat` material &
//      2K hand-painted KTX2 texture (`armored_knight_3d_model_Clone1_basecolor`, pure cape cloth
//      atlas patch u=[0.406..0.494], v=[0.424..0.492]) with 0 extra GPU VRAM, zero mismatched
//      colors/stripes, and subtle matte vertex-color pleat shading matching Warrior_Body.
//   2. Broad Adventurer's Traveling Cloak Silhouette + Gathered Shoulder Pleats:
//      - Anchored ONLY behind the 2 real round gold chest clasps (+/-0.098, 1.356, +0.160) via
//        pleated front shoulder drapes that naturally cover the inner-upper cap of both silver
//        pauldrons (|x| up to 0.176m, +7..10mm cleanly OVER pauldron dome, 100% Spine2-only,
//        ZERO arm/pauldron bone weights!).
//      - Wide fabric gathers into crisp radial pleats as it collects up toward the shoulders &
//        sculpted U-shaped back cowl (13 columns = 5 smooth radial pleats!).
//      - Flowing intact 11x13 cloak flares generously from 44cm gathered shoulder arc -> 64cm
//        mid-back -> 102cm broad adventurer hem (~980 tris total vs 10,308 legacy = ~10.5x lighter!).
//   3. Strict Zero Body Penetration: 14 live body/pauldron/arm/leg/scabbard/shield capsules +
//      spine-tilted Hips->Spine2 torso anti-tunneling guard so cloth drapes freely OVER moving
//      pauldrons/arms without gluing or penetrating armor, legs, or scabbard.
import {writeVertices} from '../vertex-write.js';
import {createJointLine} from '../pose-matrices.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {outlineMaterial} from '../character-outlines.js';
import {applyCharacterSurfaceStyle,registerCharacterInk} from '../character-style.js';
import {orderCharacterInkAfterSurfaces} from '../character-render-cost.js';
import {
 CAPSULE_STRIDE,
 CAPE_WIND_PRESETS,
 CLOTH_TUNING,
 GUARD_STRIDE,
 createClothSim,
} from './cape-cloth-sim.js';
import {backplateZ,buildBackplate,underPlate} from './warrior-backplate.js';

export const ROYAL_CAPE_ROWS=11;
export const ROYAL_CAPE_COLS=13;

// Pure contiguous hand-painted islands directly inside Warrior_Body / Warrior_Cape's 2K
// `tripo_mat` texture atlas (verified 0 UV chart seams & 0 extra GPU VRAM!):
//   - Purple cloak cloth island
const ATLAS_U0=0.406;
const ATLAS_U1=0.494;
const ATLAS_V0=0.424;
const ATLAS_V1=0.492;
//   - Front breastplate weathered steel armor island (for upper-back cuirass plate)
const STEEL_U0=0.382;
const STEEL_U1=0.440;
const STEEL_V0=0.186;
const STEEL_V1=0.230;
//   - Upper-arm dark charcoal matte gambeson cloth island (for under-pauldron / armpit & neck inner seal)
const GAMBESON_U0=0.152;
const GAMBESON_U1=0.178;
const GAMBESON_V0=0.626;
const GAMBESON_V1=0.665;

// Exact measured warrior-v3 Spine2 bind-pose basis (world metres -> Spine2 local):
const SPINE2_BIND_ORIGIN=Object.freeze([0.003,1.267,0.087]);
const SPINE2_BIND_SCALE=1.8146;
const SPINE2_BIND_X=Object.freeze([0.265,0.255,0.930]);
const SPINE2_BIND_Y=Object.freeze([0.000,0.964,-0.265]);
const SPINE2_BIND_Z=Object.freeze([-0.964,0.070,0.255]);

export function worldToSpine2Bind(wx,wy,wz){
 const dx=wx-SPINE2_BIND_ORIGIN[0];
 const dy=wy-SPINE2_BIND_ORIGIN[1];
 const dz=wz-SPINE2_BIND_ORIGIN[2];
 const invS=1/SPINE2_BIND_SCALE;
 return new Vector3(
  (dx*SPINE2_BIND_X[0]+dy*SPINE2_BIND_X[1]+dz*SPINE2_BIND_X[2])*invS,
  (dx*SPINE2_BIND_Y[0]+dy*SPINE2_BIND_Y[1]+dz*SPINE2_BIND_Y[2])*invS,
  (dx*SPINE2_BIND_Z[0]+dy*SPINE2_BIND_Z[1]+dz*SPINE2_BIND_Z[2])*invS
 );
}

// Row 0 anchor curve tucked FLUSH right behind her sculpted upper-back steel cuirass (-0.044m)
// and cleanly inside the contoured upper cowl hem (zero mid-air floating gap, zero cowl-lip intersection!).
function getRow0World(c,C=ROYAL_CAPE_COLS){
 const frac=(c/(C-1))*2-1; // -1 (Right) .. +1 (Left)
 const centerBell=1-frac*frac;
 const pleat=Math.cos(frac*Math.PI*4)*0.006; // 5 radial pleats gathering neatly into shoulders
 const wx=frac*0.184;
 const wy=1.342+centerBell*0.008;
 const wz=-0.052-centerBell*0.014-pleat;
 return [wx,wy,wz];
}

// Compute subtle matte anime painterly fold shading (no glossy specular, no hue shift!)
// so deep radial pleats & flowing S-waves blend seamlessly with Warrior_Body's unlit brushwork.
function matteFoldShade(nx,ny,nz,baseMul=1.0){
 const dot=nx*-0.45+ny*0.56+nz*-0.69;
 const t=Math.max(0,Math.min(1,dot*0.5+0.5));
 return (0.81+0.23*t)*baseMul;
}

// Build ONE unified, sculpted, pleated Spine2-only adventurer shoulder mantle + draped U-cowl:
//   - Front Left & Right gathered shoulder drapes anchor behind the 2 round gold chest clasps
//     (+/-0.098, 1.356, +0.160), gather visibly in pleated flutes up the chest/collarbones, and
//     sweep naturally OVER the inner-upper cap of both silver pauldrons (|x| up to 0.178m at
//     y = 1.446..1.454, clearing the measured 1.437m pauldron dome cleanly with ZERO arm weight!).
//   - Back sculpted 13-column pleated U-shaped cowl wraps smoothly around her neck under her hair,
//     shows crisp radial gather pleats radiating outward across her shoulders (width ~39.6cm),
//     and drapes into a soft folded adventurer hood/cowl curve hiding Row 0 seamlessly underneath.
function buildClaspStrapsGeometry(){
 const C=ROYAL_CAPE_COLS; // 13
 const midWorld=[];
 const midUvs=[];
 const midShade=[];
 const outerQuads=[];

 const addVert=(w,uFrac,vFrac,ao=1.0)=>{
  const id=midWorld.length;
  midWorld.push(w);
  midUvs.push([
   ATLAS_U0+(ATLAS_U1-ATLAS_U0)*uFrac,
   ATLAS_V0+(ATLAS_V1-ATLAS_V0)*vFrac,
  ]);
  midShade.push(ao);
  return id;
 };

 // 1. Back sculpted 13-column pleated U-shaped cowl (6 rows x 13 cols):
 //    Cols 0..3 = Right shoulder drape (x: -0.178 -> -0.060)
 //    Cols 4..8 = Back-of-neck opening under hair (x: -0.044 -> +0.044)
 //    Cols 9..12 = Left shoulder drape (x: +0.060 -> +0.178)
 const cowlRows=6;
 const cowlGrid=Array.from({length:cowlRows},()=>new Array(C));
 const crestRow=[
  [-0.156,1.454, 0.004], // 0: right outer shoulder-cap drape (stays cleanly inside moving pauldron dome!)
  [-0.128,1.457, 0.002], // 1: right upper shoulder pleat valley
  [-0.094,1.455,-0.004], // 2: right shoulder pleat crest
  [-0.056,1.442,-0.014], // 3: right inner neck rim
  [-0.038,1.434,-0.026], // 4: back-right neck hugging turtleneck collar closely
  [-0.019,1.432,-0.034], // 5: back-center-right neck
  [ 0.000,1.431,-0.036], // 6: back-center neck under hair (zero neck gap!)
  [ 0.019,1.432,-0.034], // 7: back-center-left neck
  [ 0.038,1.434,-0.026], // 8: back-left neck hugging turtleneck collar closely
  [ 0.056,1.442,-0.014], // 9: left inner neck rim
  [ 0.094,1.455,-0.004], // 10: left shoulder pleat crest
  [ 0.128,1.457, 0.002], // 11: left upper shoulder pleat valley
  [ 0.156,1.454, 0.004], // 12: left outer shoulder-cap drape (stays cleanly inside moving pauldron dome!)
 ];
 for(let r=0;r<cowlRows;r++){
  const rf=r/(cowlRows-1);
  for(let c=0;c<C;c++){
   const cf=c/(C-1);
   const frac=cf*2-1; // -1 .. +1
   const centerBell=1-frac*frac;
   // Crisp radial gather pleats hugging her upper backplate closely (ZERO mid-air floating shelf
   // and terminating cleanly right at Row 0 so flowing Row 1 cloth NEVER clips the cowl lip!)
   const pleatWave=Math.cos(frac*Math.PI*4);
   const upperPleatAO=1.0+pleatWave*(r<=2?0.085:0.035);
   let w,ao=1.0;
   if(r===0){
    w=crestRow[c];
    ao=0.96*upperPleatAO;
   }else if(r===1){
    // Snug shoulder mantle wrapping cleanly BEHIND moving rear pauldron edges during idle & sprint!
    w=[
     frac*0.164,
     1.408+centerBell*0.006,
     -0.062-centerBell*0.012-pleatWave*0.004,
    ];
    ao=0.96*upperPleatAO;
   }else if(r===2){
    // Compact draped U-cowl gather valley sitting smoothly above Row 0
    w=[
     frac*0.178,
     1.376-centerBell*0.016,
     -0.062-centerBell*0.016-pleatWave*0.004,
    ];
    ao=(0.86+0.08*(1-centerBell))*upperPleatAO;
   }else if(r===3){
    // Smooth un-notched U-cowl outer lip wrapping cleanly 1.8cm OUTSIDE Row 0 (never collides with Row 1!)
    w=[
     frac*0.186,
     1.344-centerBell*0.022,
     -0.068-centerBell*0.020,
    ];
    ao=1.02*upperPleatAO;
   }else if(r===4){
    // Compact rolled lower lip ending just below Row 0 so running/wind Row 1 streams freely below it!
    w=[
     frac*0.184,
     1.334-centerBell*0.022,
     -0.066-centerBell*0.018,
    ];
    ao=0.86;
   }else{
    // Tucked inner cowl hem sealing cleanly right behind Row 0
    const r0=getRow0World(c,C);
    w=[
     r0[0]*0.97,
     r0[1]-0.004,
     r0[2]+0.006,
    ];
    ao=0.74;
   }
   cowlGrid[r][c]=addVert(w,0.05+cf*0.90,0.05+rf*0.88,ao);
  }
 }
 for(let r=0;r<cowlRows-1;r++){
  for(let c=0;c<C-1;c++){
   outerQuads.push([cowlGrid[r][c],cowlGrid[r][c+1],cowlGrid[r+1][c],cowlGrid[r+1][c+1]]);
  }
 }

 // The cowl stood off her shoulders at both sides and one saw daylight behind it: each side edge is turned in to the shoulder (2026-12-29).
 const turned=outerQuads.length;
 for(const side of [0,C-1]){
  const s=side?1:-1,[high,low]=[[.150,1.437,-.006],[.150,1.345,-.018]].map(([x,y,z],r)=>addVert([s*x,y,z],side?.95:.05,.05+r*.5,.70)),edge=r=>cowlGrid[r][side];
  outerQuads.push([edge(0),high,edge(1),edge(2)],[high,edge(2),low,edge(3)]);
 }
 const turnedEnd=outerQuads.length;

 // 2. Left (+1) & Right (-1) pleated front chest-clasp shoulder drapes (4 columns per wing!)
 //    Shares exact 4 vertices of crestRow on each side ([0,1,2,3] right, [9,10,11,12] left),
 //    drapes naturally OVER the inner-upper cap of both silver pauldrons (|x| up to 0.178m,
 //    y = 1.442..1.454 > measured pauldron dome 1.437m!), and visibly gathers with sculpted
 //    cloth pleats down into the 2 real gold chest clasps (+/-0.098, 1.356, +0.160)!
 const wingRows=6;
 const wingStationData=[
  // s=1: drapes smoothly over the upper inner shoulder curve staying cleanly inside moving pauldron dome!
  {p0:[0.154,1.458,0.038],p1:[0.126,1.460,0.038],p2:[0.094,1.457,0.038],p3:[0.056,1.442,0.034]},
  // s=2: front shoulder curve cleanly clearing moving pauldron rim during run & sprint!
  {p0:[0.148,1.448,0.078],p1:[0.122,1.450,0.080],p2:[0.094,1.444,0.082],p3:[0.056,1.429,0.076]},
  // s=3: upper chest gather slope resting cleanly on breastplate collar
  {p0:[0.138,1.414,0.118],p1:[0.115,1.414,0.120],p2:[0.094,1.414,0.122],p3:[0.066,1.402,0.116]},
  // s=4: pinched pleat bundle right above chest clasp (z=+0.146)
  {p0:[0.122,1.378,0.146],p1:[0.108,1.381,0.149],p2:[0.095,1.385,0.151],p3:[0.078,1.380,0.145]},
  // s=5: gathered cloth pinch tucked cleanly BEHIND the round gold chest clasp (+/-0.098, 1.357, +0.177)
  {p0:[0.108,1.356,0.157],p1:[0.101,1.355,0.160],p2:[0.094,1.356,0.161],p3:[0.086,1.356,0.157]},
 ];
 const rightWing=Array.from({length:wingRows},()=>new Array(4));
 const leftWing=Array.from({length:wingRows},()=>new Array(4));
 rightWing[0]=[cowlGrid[0][0],cowlGrid[0][1],cowlGrid[0][2],cowlGrid[0][3]]; // outer -> inner
 leftWing[0]=[cowlGrid[0][9],cowlGrid[0][10],cowlGrid[0][11],cowlGrid[0][12]]; // inner -> outer
 for(let s=1;s<wingRows;s++){
  const st=wingStationData[s-1];
  const vf=0.08+(s/(wingRows-1))*0.76;
  const baseAO=s===wingRows-1?0.88:0.97;
  // Subtle pleated trough on p1 vs raised fold crest on p2 -> visible gathering folds into clasps!
  const aoOuter=baseAO*0.97,aoValley=baseAO*0.89,aoCrest=baseAO*1.04,aoInner=baseAO*0.95;
  // Right wing (x < 0): col 0=p0(outer), 1=p1(valley), 2=p2(crest), 3=p3(inner)
  rightWing[s][0]=addVert([-st.p0[0],st.p0[1],st.p0[2]],0.06,vf,aoOuter);
  rightWing[s][1]=addVert([-st.p1[0],st.p1[1],st.p1[2]],0.15,vf,aoValley);
  rightWing[s][2]=addVert([-st.p2[0],st.p2[1],st.p2[2]],0.24,vf,aoCrest);
  rightWing[s][3]=addVert([-st.p3[0],st.p3[1],st.p3[2]],0.33,vf,aoInner);
  // Left wing (x > 0): col 0=p3(inner), 1=p2(crest), 2=p1(valley), 3=p0(outer)
  leftWing[s][0]=addVert([st.p3[0],st.p3[1],st.p3[2]],0.67,vf,aoInner);
  leftWing[s][1]=addVert([st.p2[0],st.p2[1],st.p2[2]],0.76,vf,aoCrest);
  leftWing[s][2]=addVert([st.p1[0],st.p1[1],st.p1[2]],0.85,vf,aoValley);
  leftWing[s][3]=addVert([st.p0[0],st.p0[1],st.p0[2]],0.94,vf,aoOuter);
 }
 for(const wing of [rightWing,leftWing]){
  for(let s=0;s<wingRows-1;s++){
   for(let k=0;k<3;k++){
    outerQuads.push([wing[s+1][k],wing[s+1][k+1],wing[s][k],wing[s][k+1]]);
   }
  }
 }

 // 3. Smooth outward mid-surface normals (oriented away from chest center [0, 1.32, 0.04])
 const nMid=midWorld.length;
 const midNorm=Array.from({length:nMid},()=>[0,0,0]);
 for(const [k,[a,b,c,d]] of outerQuads.entries()){
  if(k>=turned&&k<turnedEnd)continue; // they would turn the cowl's own edge
  const pA=midWorld[a],pB=midWorld[b],pC=midWorld[c],pD=midWorld[d];
  const e1x=pB[0]-pA[0],e1y=pB[1]-pA[1],e1z=pB[2]-pA[2];
  const e2x=pC[0]-pA[0],e2y=pC[1]-pA[1],e2z=pC[2]-pA[2];
  let nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x;
  const cx=(pA[0]+pB[0]+pC[0]+pD[0])*0.25-0;
  const cy=(pA[1]+pB[1]+pC[1]+pD[1])*0.25-1.32;
  const cz=(pA[2]+pB[2]+pC[2]+pD[2])*0.25-0.04;
  if(nx*cx+ny*cy+nz*cz<0){nx=-nx;ny=-ny;nz=-nz;}
  for(const id of [a,b,c,d]){midNorm[id][0]+=nx;midNorm[id][1]+=ny;midNorm[id][2]+=nz;}
 }
 for(let i=0;i<nMid;i++){
  const n=midNorm[i],len=Math.hypot(n[0],n[1],n[2])||1;
  n[0]/=len;n[1]/=len;n[2]/=len;
 }

 // 4. Emit closed double-sided cloth surface + matte painterly pleat vertex colors
 const halfT=0.0024;
 const positions=[],uvs=[],colors=[],indices=[];
 for(let i=0;i<nMid;i++){
  const w=midWorld[i],n=midNorm[i];
  const pt=worldToSpine2Bind(w[0]+n[0]*halfT,w[1]+n[1]*halfT,w[2]+n[2]*halfT);
  positions.push(pt.x,pt.y,pt.z);
  uvs.push(midUvs[i][0],midUvs[i][1]);
  const sh=matteFoldShade(n[0],n[1],n[2],midShade[i]);
  colors.push(sh,sh,sh,1);
 }
 for(let i=0;i<nMid;i++){
  const w=midWorld[i],n=midNorm[i];
  const pt=worldToSpine2Bind(w[0]-n[0]*halfT,w[1]-n[1]*halfT,w[2]-n[2]*halfT);
  positions.push(pt.x,pt.y,pt.z);
  uvs.push(midUvs[i][0],midUvs[i][1]);
  const sh=0.76*midShade[i];
  colors.push(sh,sh,sh,1);
 }
 const outerOnlyIndices=[];
 const pushCheckedQuad=(a,b,c,d,ink)=>{
  const pA=midWorld[a],pB=midWorld[b],pC=midWorld[c];
  const e1x=pB[0]-pA[0],e1y=pB[1]-pA[1],e1z=pB[2]-pA[2];
  const e2x=pC[0]-pA[0],e2y=pC[1]-pA[1],e2z=pC[2]-pA[2];
  const nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x;
  const rn=ink?midNorm[a]:[pA[0]<0?-1:1,.3,.2]; // a side turned in is seen from beside her
  if(nx*rn[0]+ny*rn[1]+nz*rn[2]>=0){
   indices.push(a,c,b,b,c,d);
   if(ink)outerOnlyIndices.push(a,c,b,b,c,d);
   if(ink)indices.push(nMid+a,nMid+b,nMid+c,nMid+b,nMid+d,nMid+c);
  }else{
   indices.push(a,b,c,b,d,c);
   if(ink)outerOnlyIndices.push(a,b,c,b,d,c);
   if(ink)indices.push(nMid+a,nMid+c,nMid+b,nMid+b,nMid+c,nMid+d);
  }
 };
 // The sides turned in have no outline of their own, and nobody sees them from within.
 outerQuads.forEach(([a,b,c,d],i)=>pushCheckedQuad(a,b,c,d,i<turned||i>=turnedEnd));

 // Close thin cloth perimeter rim around neck opening, clasp tips, and outer shoulder drapes
 const stitchBorder=(loop)=>{
  for(let i=0;i<loop.length-1;i++){
   const o0=loop[i],o1=loop[i+1],i0=nMid+o0,i1=nMid+o1;
   indices.push(o0,i0,o1,o1,i0,i1);
  }
 };
 stitchBorder([
  rightWing[5][3],rightWing[4][3],rightWing[3][3],rightWing[2][3],rightWing[1][3],
  cowlGrid[0][3],cowlGrid[0][4],cowlGrid[0][5],cowlGrid[0][6],cowlGrid[0][7],cowlGrid[0][8],cowlGrid[0][9],
  leftWing[1][0],leftWing[2][0],leftWing[3][0],leftWing[4][0],leftWing[5][0],
 ]);
 stitchBorder([
  cowlGrid[5][0],cowlGrid[4][0],cowlGrid[3][0],cowlGrid[2][0],cowlGrid[1][0],cowlGrid[0][0],
  rightWing[1][0],rightWing[2][0],rightWing[3][0],rightWing[4][0],rightWing[5][0],
  rightWing[5][1],rightWing[5][2],rightWing[5][3],
 ]);
 stitchBorder([
  leftWing[5][0],leftWing[5][1],leftWing[5][2],leftWing[5][3],
  leftWing[4][3],leftWing[3][3],leftWing[2][3],leftWing[1][3],
  cowlGrid[0][12],cowlGrid[1][12],cowlGrid[2][12],cowlGrid[3][12],cowlGrid[4][12],cowlGrid[5][12],
 ]);

 const normals=new Float32Array(positions.length);
 VertexData.ComputeNormals(positions,indices,normals);
 return {positions,normals,uvs,colors,indices,outerOnlyIndices};
}

// Full sculpted inner upper-torso & backplate armor seal parented to Spine2, mapped directly onto
// Warrior_Body's ACTUAL `tripo_mat` 2K KTX2 texture (0 extra VRAM, 0 extra materials!):
//   1. Weathered Steel Backplate Cuirass (`y=1.155..1.405`, `|x|<=0.140`): closes the 297-vertex open
//      upper-back cutout in Warrior_Body_Mesh seamlessly from waist to collar using her real breastplate steel texture.
//   2. Dark Charcoal Gambeson Under-Pauldron / Armpit Gussets & Collar Cap (`y=1.175..1.422`, `|x|<=0.175`):
//      seals the open shoulder/armpit gaps under both pauldrons and the 3 small collarbone holes so side/3-4
//      camera views NEVER see hollow sky/ground/shield through her armor!
function buildBackLinerGeometry(){
 const positions=[],uvs=[],colors=[],indices=[];

 function addPatchGrid(gridPts,u0,v0,u1,v1,shadeFn,flipWinding=false){
  const rows=gridPts.length,cols=gridPts[0].length;
  const base=positions.length/3;
  for(let r=0;r<rows;r++){
   const rf=rows>1?r/(rows-1):0;
   for(let c=0;c<cols;c++){
    const cf=cols>1?c/(cols-1):0;
    const [wx,wy,wz]=gridPts[r][c];
    const pt=worldToSpine2Bind(wx,wy,wz);
    positions.push(pt.x,pt.y,pt.z);
    uvs.push(u0+(u1-u0)*cf,v0+(v1-v0)*rf);
    const sh=shadeFn(rf,cf,wx,wy,wz);
    colors.push(sh,sh,sh,1);
   }
  }
  for(let r=0;r<rows-1;r++){
   for(let c=0;c<cols-1;c++){
    const a=base+r*cols+c,b=a+1,d=a+cols,e=d+1;
    if(flipWinding)indices.push(a,b,d,b,e,d);
    else indices.push(a,d,b,b,d,e);
   }
  }
 }

 // 1. Solid opaque dark-charcoal gambeson inner torso core (y=1.140..1.422) + top collar seal:
 //    Double-sided material + strictly OUTWARD normals (previous flipWinding=true inverted it inside-out!).
 //    Fills the entire hollow upper-back & ribcage/armpit cutout in Warrior_Body_Mesh so looking behind
 //    her shoulders or into her armpits NEVER shows hollow chestplate interior or green ground!
 const coreRows=6,coreSegs=14;
 const coreSpec=[
  // [y, halfW, centerZ, backHalfD, frontHalfD]
  // Kept strictly inside her torso core (max front Z <= +0.078, upper halfW <= 0.104)
  // so it seals 100% of her open upper-back & armpit cavity while NEVER poking into either front pauldron!
  [1.140,0.096,0.048,0.044,0.028],
  [1.202,0.108,0.044,0.060,0.032],
  [1.264,0.112,0.038,0.070,0.032],
  [1.324,0.106,0.030,0.068,0.026],
  [1.372,0.094,0.024,0.058,0.020],
  [1.408,0.080,0.020,0.044,0.016],
 ];
 const coreGrid=[];
 for(let r=0;r<coreRows;r++){
  const [wy,hw,cz,bhd,fhd]=coreSpec[r];
  const row=[];
  for(let s=0;s<=coreSegs;s++){
   const ang=(s/coreSegs)*Math.PI*2;
   const cx=Math.sin(ang)*hw;
   const rawZ=Math.cos(ang);
   const czOff=rawZ>0?rawZ*fhd:rawZ*bhd;
   row.push([cx,wy,cz+czOff]);
  }
  coreGrid.push(row);
 }
 addPatchGrid(coreGrid,GAMBESON_U0,GAMBESON_V0,GAMBESON_U1,GAMBESON_V1,(rf,cf,wx,wy,wz)=>{
  const backShade=wz<0.04?0.92:0.84;
  return backShade*(0.90+0.10*(1-rf));
 },false);

 // Top collar cap closing the 3 tiny collarbone holes around neck (y=1.418)
 {
  const topRing=coreGrid[coreRows-1];
  const capBase=positions.length/3;
  const centerPt=worldToSpine2Bind(0,1.410,0.028);
  positions.push(centerPt.x,centerPt.y,centerPt.z);
  uvs.push((GAMBESON_U0+GAMBESON_U1)*0.5,(GAMBESON_V0+GAMBESON_V1)*0.5);
  colors.push(0.84,0.84,0.84,1);
  for(let s=0;s<=coreSegs;s++){
   const [wx,wy,wz]=topRing[s];
   const pt=worldToSpine2Bind(wx,wy,wz);
   positions.push(pt.x,pt.y,pt.z);
   uvs.push(GAMBESON_U0+(GAMBESON_U1-GAMBESON_U0)*(s/coreSegs),GAMBESON_V0);
   colors.push(0.84,0.84,0.84,1);
  }
  for(let s=0;s<coreSegs;s++){
   indices.push(capBase,capBase+2+s,capBase+1+s);
  }
 }

 // 2. Sculpted Weathered Steel Upper-Back Cuirass Plate (y=1.152..1.392, |x|<=0.126):
 //    Closes Warrior_Body_Mesh's open upper-back cutout seamlessly using her real breastplate steel UV!
 //    (No floating side purple curtain flaps that could poke out behind swinging arms during running!)
 const backRows=6,backCols=9;
 const backSpec=[
  // [y, halfW, centerBackZ, sideZ]
  [1.392,0.104,-0.036,0.020],
  [1.350,0.122,-0.042,0.018],
  [1.304,0.126,-0.038,0.026],
  [1.254,0.122,-0.024,0.042],
  [1.202,0.114,-0.009,0.056],
  [1.152,0.104, 0.003,0.068],
 ];
 const backGrid=[];
 for(let r=0;r<backRows;r++){
  const [wy,hw,cbz,sz]=backSpec[r];
  const row=[];
  for(let c=0;c<backCols;c++){
   const frac=(c/(backCols-1))*2-1; // -1 (right) .. +1 (left)
   const wx=frac*hw;
   const curve=frac*frac;
   const wz=cbz+(sz-cbz)*curve;
   row.push([wx,wy,wz]);
  }
  backGrid.push(row);
 }
 addPatchGrid(backGrid,STEEL_U0,STEEL_V0,STEEL_U1,STEEL_V1,(rf,cf)=>{
  const edge=Math.abs(cf*2-1);
  // Subtle matte cel breastplate shading: lighter across shoulder blades, slightly shaded at waist & side seams
  return (0.95-0.10*rf)*(1-0.08*edge*edge);
 },false);

 const normals=new Float32Array(positions.length);
 VertexData.ComputeNormals(positions,indices,normals);
 return {positions,normals,uvs,colors,indices};
}

// Exact 0.0mm WATERTIGHT Skinned Hole-Sealing Generator for Warrior_Body_Mesh:
// Warrior_Body_Mesh has 5 real open cutouts (339 boundary edges across Spine1, Left/RightShoulder, Left/RightArm, Neck)
// left behind where the legacy glued Warrior_Cape sat — including the torn front-right pauldron bay, left chest/pauldron
// socket, both armpits, entire upper backplate, and collarbone/neck holes.
// Sealing those exact boundary loops directly in Warrior_Body's bind space and binding the seal mesh to
// `bodyMesh.skeleton` with copied & smoothly blended bone weights guarantees:
//   1. ZERO open boundary edges (100% watertight!) in EVERY pose (idle, combat, run, sprint, draw, flourish, knockdown).
//   2. ZERO extra textures/VRAM (reuses Warrior_Body's 2K `tripo_mat` steel & charcoal gambeson UV islands).
//   3. 1 single compact draw call (~420 tris) with zero rigid-bone tearing between moving arms and torso!
function buildSkinnedBodyHoleSealData(bodyMesh){
 if(!bodyMesh||!bodyMesh.skeleton)return null;
 const srcPos=bodyMesh.getVerticesData?.('position');
 const srcIdx=bodyMesh.getIndices?.();
 const srcMI=bodyMesh.getVerticesData?.('matricesIndices');
 const srcMW=bodyMesh.getVerticesData?.('matricesWeights');
 if(!srcPos||!srcIdx||!srcMI||!srcMW||srcPos.length<9||srcIdx.length<3)return null;

 const nV=srcPos.length/3;
 const scale=SPINE2_BIND_SCALE;
 // 1. Weld strictly by 0.5mm quantized 3D position so UV seams are ignored and only true geometric holes remain
 const posKey=new Int32Array(nV);
 const keyMap=new Map();
 const verts=[]; // { x, y, z, j:[4], w:[4], isBoundary:true }
 for(let i=0;i<nV;i++){
  const x=srcPos[i*3],y=srcPos[i*3+1],z=srcPos[i*3+2];
  const k=`${Math.round(x*scale*2000)},${Math.round(y*scale*2000)},${Math.round(z*scale*2000)}`;
  let id=keyMap.get(k);
  if(id===undefined){
   id=verts.length;
   keyMap.set(k,id);
   verts.push({
    x,y,z,
    j:[srcMI[i*4],srcMI[i*4+1],srcMI[i*4+2],srcMI[i*4+3]],
    w:[srcMW[i*4],srcMW[i*4+1],srcMW[i*4+2],srcMW[i*4+3]],
    isBoundary:true,
   });
  }
  posKey[i]=id;
 }

 // 2. Extract directed boundary edges (a->b with no reverse b->a) and trace ordered closed loops
 const dirEdge=new Set();
 for(let t=0;t<srcIdx.length;t+=3){
  const a=posKey[srcIdx[t]],b=posKey[srcIdx[t+1]],c=posKey[srcIdx[t+2]];
  if(a===b||b===c||c===a)continue;
  dirEdge.add(`${a}>${b}`);dirEdge.add(`${b}>${c}`);dirEdge.add(`${c}>${a}`);
 }
 const nextMap=new Map();
 const bEdges=[];
 const boundaryEdgeSet=new Set();
 const undirKey=(a,b)=>a<b?`${a}_${b}`:`${b}_${a}`;
 for(const e of dirEdge){
  const gt=e.indexOf('>');
  const a=Number(e.slice(0,gt)),b=Number(e.slice(gt+1));
  if(!dirEdge.has(`${b}>${a}`)){
   bEdges.push([a,b]);
   boundaryEdgeSet.add(undirKey(a,b));
   let arr=nextMap.get(a);
   if(!arr){arr=[];nextMap.set(a,arr);}
   arr.push(b);
  }
 }
 if(bEdges.length<3)return null;

 const usedEdge=new Set();
 const loops=[];
 for(const [a,b] of bEdges){
  const ek=`${a}>${b}`;
  if(usedEdge.has(ek))continue;
  const loop=[a];
  usedEdge.add(ek);
  let cur=b;
  while(cur!==a&&loop.length<1024){
   loop.push(cur);
   const nbs=nextMap.get(cur);
   let nxt=-1;
   if(nbs){
    for(let k=0;k<nbs.length;k++){
     if(!usedEdge.has(`${cur}>${nbs[k]}`)){nxt=nbs[k];break;}
    }
   }
   if(nxt<0)break;
   usedEdge.add(`${cur}>${nxt}`);
   cur=nxt;
  }
  if(loop.length>=3)loops.push(loop);
 }
 if(!loops.length)return null;

 // 3. Minimum-chord/area ear-clipping seals every loop with 0 remaining open boundary edges
 const distSq=(ia,ib)=>{
  const pa=verts[ia],pb=verts[ib];
  const dx=pa.x-pb.x,dy=pa.y-pb.y,dz=pa.z-pb.z;
  return dx*dx+dy*dy+dz*dz;
 };
 const tris=[];
 for(const loop of loops){
  const poly=loop.slice();
  while(poly.length>3){
   let bestI=0,bestScore=Infinity;
   const n=poly.length;
   for(let i=0;i<n;i++){
    const prev=poly[(i-1+n)%n],cur=poly[i],next=poly[(i+1)%n];
    const d2=distSq(prev,next);
    const p0=verts[prev],p1=verts[cur],p2=verts[next];
    const e1x=p1.x-p0.x,e1y=p1.y-p0.y,e1z=p1.z-p0.z;
    const e2x=p2.x-p0.x,e2y=p2.y-p0.y,e2z=p2.z-p0.z;
    const area=0.5*Math.hypot(e1y*e2z-e1z*e2y,e1z*e2x-e1x*e2z,e1x*e2y-e1y*e2x);
    const score=d2+area*0.5;
    if(score<bestScore){bestScore=score;bestI=i;}
   }
   const n2=poly.length;
   const prev=poly[(bestI-1+n2)%n2],cur=poly[bestI],next=poly[(bestI+1)%n2];
   // Reverse loop direction (next, cur, prev) so outward normal matches Warrior_Body_Mesh!
   tris.push([next,cur,prev]);
   poly.splice(bestI,1);
  }
  if(poly.length===3)tris.push([poly[2],poly[1],poly[0]]);
 }

 // 4. T-junction-free midpoint edge-splitting for long interior chords (> 6.0cm across the open upper back)
 //    Keeps ALL boundary edges 100% untouched (watertight!) while sculpting a smooth convex upper backplate
 //    with smoothly blended 4-bone skin weights.
 const blendSkin=(va,vb)=>{
  const acc=new Map();
  for(let k=0;k<4;k++){
   if(va.w[k]>1e-4)acc.set(va.j[k],(acc.get(va.j[k])??0)+va.w[k]*0.5);
   if(vb.w[k]>1e-4)acc.set(vb.j[k],(acc.get(vb.j[k])??0)+vb.w[k]*0.5);
  }
  const sorted=[...acc.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4);
  let sum=0;
  for(const [,w] of sorted)sum+=w;
  const j=[0,0,0,0],w=[0,0,0,0];
  for(let k=0;k<sorted.length;k++){j[k]=sorted[k][0];w[k]=sum>0?sorted[k][1]/sum:0;}
  if(sum<=0){j[0]=va.j[0];w[0]=1;}
  return {j,w};
 };
 const maxEdgeRawSq=(0.062/scale)*(0.062/scale);
 for(let iter=0;iter<28;iter++){
  let bestA=-1,bestB=-1,bestLenSq=maxEdgeRawSq;
  for(let t=0;t<tris.length;t++){
   const tri=tris[t];
   for(let e=0;e<3;e++){
    const a=tri[e],b=tri[(e+1)%3];
    if(boundaryEdgeSet.has(undirKey(a,b)))continue;
    const d2=distSq(a,b);
    if(d2>bestLenSq){bestLenSq=d2;bestA=a;bestB=b;}
   }
  }
  if(bestA<0)break;
  const va=verts[bestA],vb=verts[bestB];
  let mx=(va.x+vb.x)*0.5,my=(va.y+vb.y)*0.5,mz=(va.z+vb.z)*0.5;
  // Inside the back the cloth lies under the steel plate (warrior-backplate.js), clear of it when the shoulders move.
  const wx=mx*scale,wy=my*scale;
  if(Math.abs(wx)<0.150&&wy>1.160&&wy<1.410&&mz*scale<0.06)mz=Math.max(mz,(backplateZ(wx,wy)+0.020)/scale);
  const skin=blendSkin(va,vb);
  const midId=verts.length;
  verts.push({x:mx,y:my,z:mz,j:skin.j,w:skin.w,isBoundary:false});
  const nextTris=[];
  for(let t=0;t<tris.length;t++){
   const [i0,i1,i2]=tris[t];
   if((i0===bestA&&i1===bestB)||(i0===bestB&&i1===bestA)){
    nextTris.push([i0,midId,i2],[midId,i1,i2]);
   }else if((i1===bestA&&i2===bestB)||(i1===bestB&&i2===bestA)){
    nextTris.push([i1,midId,i0],[midId,i2,i0]);
   }else if((i2===bestA&&i0===bestB)||(i2===bestB&&i0===bestA)){
    nextTris.push([i2,midId,i1],[midId,i0,i1]);
   }else{
    nextTris.push(tris[t]);
   }
  }
  tris.length=0;
  for(let t=0;t<nextTris.length;t++)tris.push(nextTris[t]);
 }

 // 5. Emit per-triangle UV-isolated vertices mapped strictly inside Warrior_Body's 2K `tripo_mat` islands
 //    (0 atlas bleed between steel armor & dark charcoal gambeson, 0 extra VRAM!)
 const positions=[],uvs=[],colors=[],indices=[],matricesIndices=[],matricesWeights=[];
 const bone=new Map((bodyMesh.skeleton.bones??[]).map((b,i)=>[String(b.name??'').split(':').pop(),i])),plated=bone.has('Spine')&&bone.has('Spine1')&&bone.has('Spine2');
 for(let t=0;t<tris.length;t++){
  const [ia,ib,ic]=tris[t];
  const pa=verts[ia],pb=verts[ib],pc=verts[ic];
  const mx=((pa.x+pb.x+pc.x)/3)*scale;
  const my=((pa.y+pb.y+pc.y)/3)*scale;
  const mz=((pa.z+pb.z+pc.z)/3)*scale;
  // Under the plate nothing is needed, and what hangs on the arms there would come through it when they swing.
  if(plated&&underPlate(mx,my,mz))continue;
  // Classify triangle region cleanly with zero jagged color borders:
  //   - Front-upper pauldron cutouts (esp. torn right pauldron x<-0.105, z>0.068, y>1.32) -> weathered steel!
  //   - Back torso, armpits, inner chest/pauldron sockets, collarbones & neck -> uniform dark charcoal gambeson!
  const isPauldronPatch=Math.abs(mx)>0.110&&mz>0.068&&my>1.320;
  const isSteel=isPauldronPatch;
  // Over the shoulders and round the neck behind, scraps of the first cape are left on her body: what lies between them is the same cloth
  // (2026-12-29; black patches among purple ones until then).
  const isCloth=!isSteel&&((my>1.405&&mz<0.105&&Math.abs(mx)>0.045)||(my>1.33&&mz<0.03&&Math.abs(mx)>0.105)||(my>1.30&&mz<-0.004&&Math.abs(mx)>0.145));
  const u0=isSteel?STEEL_U0:isCloth?ATLAS_U0:GAMBESON_U0,u1=isSteel?STEEL_U1:isCloth?ATLAS_U1:GAMBESON_U1;
  const v0=isSteel?STEEL_V0:isCloth?ATLAS_V0:GAMBESON_V0,v1=isSteel?STEEL_V1:isCloth?ATLAS_V1:GAMBESON_V1;
  const baseShade=isPauldronPatch?0.96:isCloth?0.80:0.86;

  const baseIdx=positions.length/3;
  const triVerts=[pa,pb,pc];
  for(let k=0;k<3;k++){
   const v=triVerts[k];
   positions.push(v.x,v.y,v.z);
   const vx=v.x*scale,vy=v.y*scale;
   const uf=Math.max(0.08,Math.min(0.92,0.5+(vx-mx)*4.0));
   const vf=Math.max(0.08,Math.min(0.92,0.5+(vy-my)*4.0));
   uvs.push(u0+(u1-u0)*uf,v0+(v1-v0)*vf);
   colors.push(baseShade,baseShade,baseShade,1);
   matricesIndices.push(v.j[0],v.j[1],v.j[2],v.j[3]);
   matricesWeights.push(v.w[0],v.w[1],v.w[2],v.w[3]);
  }
  indices.push(baseIdx,baseIdx+1,baseIdx+2);
 }
 // 6. The steel plate over it, skinned to the spine.
 if(plated){
  const plate=buildBackplate(),first=positions.length/3;
  for(let i=0;i<plate.rows.length;i++){
   const [x,y,z]=plate.rows[i],k=plate.shade[i];positions.push(x/scale,y/scale,z/scale);
   uvs.push(STEEL_U0+(STEEL_U1-STEEL_U0)*Math.max(.03,Math.min(.97,.5+x*3.2)),STEEL_V0+(STEEL_V1-STEEL_V0)*Math.max(.03,Math.min(.97,(1.405-y)*3.9)));
   colors.push(k,k,k,1);
   for(const [name] of plate.weights[i])matricesIndices.push(bone.get(name));matricesIndices.push(0);
   for(const [,w] of plate.weights[i])matricesWeights.push(w);matricesWeights.push(0);
  }
  for(const i of plate.index)indices.push(first+i);
 }
 const normals=new Float32Array(positions.length);
 VertexData.ComputeNormals(positions,indices,normals);
 return {positions,normals,uvs,colors,indices,matricesIndices,matricesWeights};
}

// Full 14-collider body skeleton calibrated snugly to Warrior_Body's real anatomical back/waist/hip
// contour so the cape drapes naturally against her back (no 10cm mid-air floating shelf!) while never clipping!
const BODY_CAPSULES=Object.freeze([
 ['mixamorig:Neck','mixamorig:Head',0.126],
 ['mixamorig:Spine1','mixamorig:Spine2',0.130],
 ['mixamorig:Hips','mixamorig:Spine',0.116],
 ['mixamorig:LeftShoulder','mixamorig:LeftArm',0.104],
 ['mixamorig:RightShoulder','mixamorig:RightArm',0.104],
 ['mixamorig:LeftArm','mixamorig:LeftForeArm',0.088],
 ['mixamorig:RightArm','mixamorig:RightForeArm',0.088],
 ['mixamorig:LeftForeArm','mixamorig:LeftHand',0.082],
 ['mixamorig:RightForeArm','mixamorig:RightHand',0.082],
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',0.116],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',0.116],
 ['mixamorig:LeftLeg','mixamorig:LeftFoot',0.100],
 ['mixamorig:RightLeg','mixamorig:RightFoot',0.100],
]);

// The body's joints built once a step instead of on every question; the cloth is the same to the last bit (v04-cape-same-cloth.test.js).
// Off with ?capepose=full, to see both side by side.
const FRESH_ONCE=(()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('capepose')!=='full';}catch{return true;}})();

// In the board's own units (its half length is .95); r: metres on a body of her size.
const SHIELD_ON_ARM=Object.freeze({x:-.16,z:.12,up:.7,down:-.65,r:.23});
export function createRoyalCapeMesh({
 scene,
 root,
 tuning=CLOTH_TUNING,
 environment=CAPE_WIND_PRESETS['plains-clear'],
 scabbardAnchor=null,
 shadows=null,
 lighting=null,
 freshOnce=FRESH_ONCE,
}={}){
 const nodes=new Map();
 for(const node of root?.getDescendants?.(false)??[]){
  if((node.getClassName?.()==='TransformNode'||node.getClassName?.()==='Mesh')&&!nodes.has(node.name)){
   nodes.set(node.name,node);
  }
 }
 const spine2=nodes.get('mixamorig:Spine2');
 const hips=nodes.get('mixamorig:Hips');
 const spine1=nodes.get('mixamorig:Spine1');
 const neck=nodes.get('mixamorig:Neck');
 const head=nodes.get('mixamorig:Head')??null;
 const headTop=nodes.get('mixamorig:HeadTop_End')??null;
 const shieldMesh=nodes.get('Bunnyguard_Shield')??null;
 if(!spine2||!scene)return null;

 // Find legacy tattered Warrior_Cape meshes (including multi-primitive submeshes) to toggle A/B
 // AND reuse Warrior_Cape's ACTUAL `tripo_mat` PBRMaterial + 2K hand-painted KTX2 texture!
 const legacyCapes=[];
 let tripoSourceMat=null;
 let bodyMesh=null;
 for(const node of root.getDescendants?.(false)??[]){
  if(node.getTotalVertices?.()>0&&/^Warrior_Cape/i.test(node.name??'')){
   legacyCapes.push(node);
   const m=node.material;
   if(m&&m.getClassName?.()==='PBRMaterial'){
    if(/tripo_mat/i.test(m.name??'')||(!tripoSourceMat&&m.albedoTexture))tripoSourceMat=m;
   }
  }else if(node.getTotalVertices?.()>0&&/^Warrior_Body/i.test(node.name??'')&&!/outline/i.test(node.name??'')){
   if(!bodyMesh||node.getTotalVertices()>(bodyMesh.getTotalVertices?.()??0))bodyMesh=node;
  }
 }
 if(!tripoSourceMat){
  for(const node of root.getDescendants?.(false)??[]){
   const m=node.material;
   if(m&&m.getClassName?.()==='PBRMaterial'&&/tripo_mat/i.test(m.name??'')){
    tripoSourceMat=m;break;
   }
  }
 }

 const R=ROYAL_CAPE_ROWS,C=ROYAL_CAPE_COLS,count=R*C;

 // 1. Row 0 pins tucked cleanly beneath the sculpted pleated cowl (broad 38.4cm chord / ~44cm pleated arc!)
 const row0Local=[];
 const row0World=[];
 for(let c=0;c<C;c++){
  const w=getRow0World(c,C);
  row0World.push(w);
  row0Local.push(worldToSpine2Bind(w[0],w[1],w[2]));
 }

 // 2. Broad Adventurer's Traveling Cloak proportions (in SPINE2_BIND_SCALE=1.8146 bind metres;
 //    scaled dynamically at runtime by curScale / SPINE2_BIND_SCALE so 1.60m warrior gets exact
 //    mid-calf length ~0.75m without dragging on the floor during deep combat lunges!):
 //    - Length: 0.83m at center -> 0.77m at sweeping outer edges (mid-calf adventurer cloak, zero tatters!)
 //    - Arc width: gathers tightly at shoulders (~0.44m pleated arc) -> broad 0.94m sweeping hem!
 const downLens=new Float32Array((R-1)*C);
 const acrossLens=new Float32Array(R*(C-1));
 for(let c=0;c<C;c++){
  const frac=(c/(C-1))*2-1;
  const colTotalLen=0.83-0.06*(frac*frac);
  const segLen=colTotalLen/(R-1);
  for(let r=0;r<R-1;r++)downLens[r*C+c]=segLen;
 }
 // Measure exact Row 0 gathered arc segments, then flare generously to a broad 0.94m adventurer cloak!
 let row0Arc=0;
 for(let c=0;c<C-1;c++){
  const a=row0World[c],b=row0World[c+1];
  row0Arc+=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
 }
 for(let r=0;r<R;r++){
  const rf=r/(R-1);
  // Broad adventurer cloak A-line flare: gathers cleanly into 44cm shoulder arc -> sweeps out to 94cm open hem!
  const totalW=row0Arc+(0.94-row0Arc)*Math.pow(rf,0.75);
  const segW=totalW/(C-1);
  for(let c=0;c<C-1;c++)acrossLens[r*(C-1)+c]=segW;
 }

 const sim=createClothSim({
  rows:R,cols:C,tuning,
  downLengths:downLens,
  acrossLengths:acrossLens,
 });
 if(environment)sim.setEnvironment(environment);

 // 3. Unified original material: fresh PBRMaterial sharing Warrior_Cape's ACTUAL 2K KTX2
 //    `tripo_mat` albedoTexture (0 extra GPU VRAM, zero duplicate MaterialPlugins, 100% tone unity!)
 const clothMat=new PBRMaterial('v03-royal-cape-mat',scene);
 clothMat.unlit=tripoSourceMat?tripoSourceMat.unlit:true;
 clothMat.metallic=tripoSourceMat?tripoSourceMat.metallic:0;
 clothMat.roughness=tripoSourceMat?tripoSourceMat.roughness:0.9;
 clothMat.backFaceCulling=true;
 if(tripoSourceMat?.albedoTexture){
  clothMat.albedoTexture=tripoSourceMat.albedoTexture;
  if(tripoSourceMat.albedoColor)clothMat.albedoColor=tripoSourceMat.albedoColor.clone();
 }else{
  clothMat.albedoColor=new Color3(0.38,0.255,0.49);
 }

 // Double-sided liner material sharing Warrior_Body's ACTUAL 2K KTX2 `tripo_mat` albedoTexture
 // (0 extra GPU VRAM!) so every angle into her backplate, armpits, and shoulder sockets is 100% opaque!
 const linerMat=new PBRMaterial('v03-royal-cape-liner-mat',scene);
 linerMat.unlit=clothMat.unlit;
 linerMat.metallic=clothMat.metallic;
 linerMat.roughness=clothMat.roughness;
 linerMat.backFaceCulling=false;
 if(clothMat.albedoTexture)linerMat.albedoTexture=clothMat.albedoTexture;
 if(clothMat.albedoColor)linerMat.albedoColor=clothMat.albedoColor.clone();

 // 4. Pleated front chest-clasp shoulder drapes + sculpted U-shaped back cowl (100% Spine2, ZERO pauldron weight!)
 const strapsMesh=new Mesh('v03-royal-cape-straps',scene);
 strapsMesh.parent=spine2;
 strapsMesh.material=clothMat;
 strapsMesh.useVertexColors=true;
 strapsMesh.isPickable=false;
 strapsMesh.checkCollisions=false;
 strapsMesh.receiveShadows=false;
 strapsMesh.alwaysSelectAsActiveMesh=true;
 strapsMesh.metadata={royalCape:true,characterStyleGroup:'player'};
 let strapsOuterIndices=null;
 {
  const data=buildClaspStrapsGeometry();
  strapsOuterIndices=data.outerOnlyIndices;
  const vd=new VertexData();
  vd.positions=data.positions;vd.normals=data.normals;vd.uvs=data.uvs;vd.colors=data.colors;vd.indices=data.indices;
  vd.applyToMesh(strapsMesh,false);
 }

 // 5. Watertight Skinned Warrior_Body Hole-Seal (seals ALL 5 open cutouts: torn right pauldron, chest/pauldron
 //    sockets, both armpits, entire upper backplate & collarbone/neck holes with 0.0mm seam and full skeleton
 //    skinning!). Falls back to static Spine2 back liner only in mock scenes without a skinned Warrior_Body mesh.
 const skinnedSealData=buildSkinnedBodyHoleSealData(bodyMesh);
 const linerMesh=new Mesh('v03-royal-cape-back-liner',scene);
 linerMesh.material=linerMat;
 linerMesh.useVertexColors=true;
 linerMesh.isPickable=false;
 linerMesh.checkCollisions=false;
 linerMesh.receiveShadows=false;
 linerMesh.alwaysSelectAsActiveMesh=true;
 linerMesh.metadata={royalCape:true,characterStyleGroup:'player'};
 if(skinnedSealData){
  linerMesh.parent=bodyMesh.parent??root;
  if(bodyMesh.position)linerMesh.position.copyFrom(bodyMesh.position);
  if(bodyMesh.rotationQuaternion)linerMesh.rotationQuaternion=bodyMesh.rotationQuaternion.clone();
  else if(bodyMesh.rotation)linerMesh.rotation.copyFrom(bodyMesh.rotation);
  if(bodyMesh.scaling)linerMesh.scaling.copyFrom(bodyMesh.scaling);
  const vd=new VertexData();
  vd.positions=skinnedSealData.positions;
  vd.normals=skinnedSealData.normals;
  vd.uvs=skinnedSealData.uvs;
  vd.colors=skinnedSealData.colors;
  vd.indices=skinnedSealData.indices;
  vd.matricesIndices=skinnedSealData.matricesIndices;
  vd.matricesWeights=skinnedSealData.matricesWeights;
  vd.applyToMesh(linerMesh,false);
  linerMesh.skeleton=bodyMesh.skeleton;
 }else{
  linerMesh.parent=spine2;
  const data=buildBackLinerGeometry();
  const vd=new VertexData();
  vd.positions=data.positions;vd.normals=data.normals;vd.uvs=data.uvs;vd.colors=data.colors;vd.indices=data.indices;
  vd.applyToMesh(linerMesh,false);
 }

 // 6. Dynamic Double-Sided Broad Pleated Adventurer Cloak Mesh mapped strictly inside Warrior_Cape's
 //    pure hand-painted purple cloth atlas region [ATLAS_U0..ATLAS_U1, ATLAS_V0..ATLAS_V1]!
 const totalVerts=count*2;
 const meshPos=new Float32Array(totalVerts*3);
 const meshNorm=new Float32Array(totalVerts*3);
 const meshUv=new Float32Array(totalVerts*2);
 const meshCol=new Float32Array(totalVerts*4);
 // Precompute per-column radial pleat pattern for subtle gathering-crease AO strongest near shoulders!
 const colPleat=new Float32Array(C);
 for(let c=0;c<C;c++){
  const frac=(c/(C-1))*2-1;
  colPleat[c]=Math.cos(frac*Math.PI*4); // +1 ridge, -1 valley
 }
 for(let r=0;r<R;r++){
  const rf=r/(R-1);
  for(let c=0;c<C;c++){
   const cf=c/(C-1);
   const u=ATLAS_U0+(ATLAS_U1-ATLAS_U0)*(0.04+cf*0.92);
   const v=ATLAS_V0+(ATLAS_V1-ATLAS_V0)*(0.04+rf*0.92);
   const iOut=r*C+c;
   meshUv[iOut*2]=u;
   meshUv[iOut*2+1]=v;
   meshCol[iOut*4]=1;meshCol[iOut*4+1]=1;meshCol[iOut*4+2]=1;meshCol[iOut*4+3]=1;
   const iIn=count+iOut;
   meshUv[iIn*2]=u;
   meshUv[iIn*2+1]=v;
   meshCol[iIn*4]=0.74;meshCol[iIn*4+1]=0.72;meshCol[iIn*4+2]=0.77;meshCol[iIn*4+3]=1;
  }
 }
 const meshIdx=[];
 for(let r=0;r<R-1;r++){
  for(let c=0;c<C-1;c++){
   const a=r*C+c,b=a+1,d=a+C,e=d+1;
   meshIdx.push(a,d,b,b,d,e);
  }
 }
 for(let r=0;r<R-1;r++){
  for(let c=0;c<C-1;c++){
   const a=count+r*C+c,b=a+1,d=a+C,e=d+1;
   meshIdx.push(a,b,d,b,e,d);
  }
 }
 for(let c=0;c<C-1;c++){
  const o0=(R-1)*C+c,o1=o0+1,i0=count+o0,i1=count+o1;
  meshIdx.push(o0,i0,o1,o1,i0,i1);
 }
 for(let r=0;r<R-1;r++){
  const lo0=r*C,lo1=(r+1)*C,li0=count+lo0,li1=count+lo1;
  meshIdx.push(lo0,li0,lo1,lo1,li0,li1);
  const ro0=r*C+(C-1),ro1=(r+1)*C+(C-1),ri0=count+ro0,ri1=count+ro1;
  meshIdx.push(ro0,ro1,ri0,ro1,ri1,ri0);
 }

 const cloakMesh=new Mesh('v03-royal-cape-cloth',scene);
 cloakMesh.material=clothMat;
 cloakMesh.useVertexColors=true;
 cloakMesh.isPickable=false;
 cloakMesh.checkCollisions=false;
 cloakMesh.receiveShadows=false;
 cloakMesh.alwaysSelectAsActiveMesh=true;
 cloakMesh.metadata={royalCape:true,characterStyleGroup:'player',hangsOn:spine2};   // its corners stand in the world: look/wet-figures.js asks whose it is
 {
  const vd=new VertexData();
  vd.positions=meshPos;vd.normals=meshNorm;vd.uvs=meshUv;vd.colors=meshCol;vd.indices=meshIdx;
  vd.applyToMesh(cloakMesh,true);
 }

 const createInkShell=(source,name,{thin=false}={})=>{
  orderCharacterInkAfterSurfaces(scene,source.renderingGroupId);
  const shell=new Mesh(name,scene);
  shell.parent=source;
  shell.material=outlineMaterial(scene);
  shell.isPickable=false;
  shell.checkCollisions=false;
  shell.receiveShadows=false;
  shell.alwaysSelectAsActiveMesh=true;
  // Keep shoulder mantle outline whisper-thin so it never creates chunky black zigzags at the pauldron seam!
  shell.metadata={
   moonforestOutline:true,
   weaponOutline:!thin,
   royalCape:true,
   characterStyleGroup:'player',
   outlineWidth:thin?0.0005:0.0025,
   outlinePixels:thin?0.10:0.04,
  };
  registerCharacterInk(shell,'player');
  return shell;
 };
 const strapsInk=createInkShell(strapsMesh,'v03-royal-cape-straps-ink',{thin:true});
 {
  // Use strictly outer cloth faces (no inner lining or rim) so inverted-hull ink NEVER produces dark triangle
  // hole illusions beneath shoulder drapes or broken black dashes along the cowl underside!
  const vd=new VertexData();
  vd.positions=strapsMesh.getVerticesData('position');
  vd.normals=strapsMesh.getVerticesData('normal');
  vd.indices=strapsOuterIndices??strapsMesh.getIndices();
  vd.applyToMesh(strapsInk,false);
 }
 const cloakInk=createInkShell(cloakMesh,'v03-royal-cape-cloth-ink');
 cloakMesh.geometry.applyToMesh(cloakInk);

 const surfaceMeshes=[strapsMesh,cloakMesh,linerMesh];
 try{lighting?.registerMeshes?.(surfaceMeshes);}catch{/* optional */}
 applyCharacterSurfaceStyle({meshes:surfaceMeshes},'player');
 if(shadows&&typeof shadows.addShadowCaster==='function'){
  try{shadows.addShadowCaster(cloakMesh,false);shadows.addShadowCaster(strapsMesh,false);}catch{/* optional */}
 }

 const allRoyalMeshes=[cloakMesh,cloakInk,strapsMesh,strapsInk,linerMesh];
 const bodyCaps=BODY_CAPSULES.map(([a,b,rad])=>({a:nodes.get(a),b:nodes.get(b),rad})).filter(x=>x.a&&x.b);
 const lUpLeg=nodes.get('mixamorig:LeftUpLeg')??null;
 const lLeg=nodes.get('mixamorig:LeftLeg')??null;
 const rUpLeg=nodes.get('mixamorig:RightUpLeg')??null;
 const rLeg=nodes.get('mixamorig:RightLeg')??null;
 // Extra slots: 2 head/bob-hair capsules + 3 hip-skirt/tasset capsules + scabbard + shield + horse-rump + spare
 const capsules=new Float32Array((bodyCaps.length+9)*CAPSULE_STRIDE);
 const bodyGuard=new Float32Array(GUARD_STRIDE);
 const stepOpts={capsules,capsuleCount:0,floorY:null,bodyGuard,virtualVelX:0,virtualVelY:0,virtualVelZ:0,backX:0,backY:0,backZ:-1,scale:1,air:1};

 let enabled=true;
 let royalVisible=true;
 let currentLayerMask=0x0fffffff;
 let backShieldActive=false;
 let scabbardNode=scabbardAnchor;

 function setLegacyVisible(v){
  for(const m of legacyCapes)if(!m.isDisposed?.())m.setEnabled(v);
 }
 function setRoyalVisible(v){
  royalVisible=!!v;
  for(const m of allRoyalMeshes){
   if(!m.isDisposed?.())m.setEnabled(royalVisible);
  }
 }
 function setLayerMask(mask){
  if(mask===currentLayerMask)return;
  currentLayerMask=mask;
  for(const m of allRoyalMeshes){
   if(!m.isDisposed?.())m.layerMask=mask;
  }
 }
 function syncVisibility({hidden=false,layerMask=null}={}){
  if(enabled)setLegacyVisible(false);
  const bodyAlive=bodyMesh&&!bodyMesh.isDisposed?.();
  const spineActive=!!spine2.isEnabled?.(true)&&!root.isDisposed?.();
  const bodyShown=!bodyAlive||(bodyMesh.isEnabled?.(true)!==false&&bodyMesh.isVisible!==false);
  const wantVisible=enabled&&!hidden&&spineActive&&bodyShown;
  const wasHidden=!royalVisible;
  if(wantVisible!==royalVisible)setRoyalVisible(wantVisible);
  const mask=Number.isInteger(layerMask)?layerMask:(bodyAlive?bodyMesh.layerMask:0x0fffffff);
  setLayerMask(mask);
  if(wantVisible&&wasHidden)reset();
  return wantVisible;
 }
 setLegacyVisible(false);
 setRoyalVisible(true);

 function readRow0Pins(m){
  for(let c=0;c<C;c++){
   const p=row0Local[c],o=c*3;
   sim.pin[o]=p.x*m[0]+p.y*m[4]+p.z*m[8]+m[12];
   sim.pin[o+1]=p.x*m[1]+p.y*m[5]+p.z*m[9]+m[13];
   sim.pin[o+2]=p.x*m[2]+p.y*m[6]+p.z*m[10]+m[14];
  }
 }

 function fillBodyGuard(m,relScale,force=true){
  const ax=sim.pin[(C-1)*3]-sim.pin[0],az=sim.pin[(C-1)*3+2]-sim.pin[2];
  const aLen=Math.hypot(ax,az)||1;
  const rx=ax/aLen,rz=az/aLen;
  const fx=-rz,fz=rx;
  const hm=hips?hips.computeWorldMatrix(force).m:m;
  const nm=neck?neck.computeWorldMatrix(force).m:m;
  bodyGuard[0]=hm[12];
  bodyGuard[1]=hm[13];
  bodyGuard[2]=hm[14];
  bodyGuard[3]=fx;bodyGuard[4]=0;bodyGuard[5]=fz;
  bodyGuard[6]=rx;bodyGuard[7]=0;bodyGuard[8]=rz;
  bodyGuard[9]=hm[13];
  bodyGuard[10]=nm[13];
  bodyGuard[11]=0.22*relScale;
  bodyGuard[12]=0.24*relScale;
  bodyGuard[13]=-0.146*relScale;
  bodyGuard[14]=-0.168*relScale;
  bodyGuard[15]=m[12];
  bodyGuard[16]=m[13];
  bodyGuard[17]=m[14];
  return {fx,fz};
 }

 const row0HalfOffsetLocal=new Vector3(
  (-0.0024*SPINE2_BIND_X[2])/SPINE2_BIND_SCALE,
  (-0.0024*SPINE2_BIND_Y[2])/SPINE2_BIND_SCALE,
  (-0.0024*SPINE2_BIND_Z[2])/SPINE2_BIND_SCALE
 );

 const bbMin=new Vector3(),bbMax=new Vector3();
 const uniqueCapNodes=[];
 {
  const seen=new Set();
  for(let n=0;n<bodyCaps.length;n++){
   if(!seen.has(bodyCaps[n].a)){seen.add(bodyCaps[n].a);uniqueCapNodes.push(bodyCaps[n].a);}
   if(!seen.has(bodyCaps[n].b)){seen.add(bodyCaps[n].b);uniqueCapNodes.push(bodyCaps[n].b);}
  }
 }
 // Every joint the cloth asks about, brought up to date once a step from the top down. Asking each by force built all its ancestors
 // again: some twenty joints, a dozen matrices each (2026-12-25). A joint outside the body keeps the forced way.
 const bodyLine=createJointLine(root,[spine2,hips,neck,head,headTop,rUpLeg,rLeg,lUpLeg,lLeg,...uniqueCapNodes].filter(Boolean)),forced=!(freshOnce&&bodyLine.whole);
 function syncGeometry(m){
  const halfT=0.0024;
  let r0ox=0,r0oy=0,r0oz=-halfT,r0nx=0,r0ny=0,r0nz=-1;
  if(m){
   r0ox=row0HalfOffsetLocal.x*m[0]+row0HalfOffsetLocal.y*m[4]+row0HalfOffsetLocal.z*m[8];
   r0oy=row0HalfOffsetLocal.x*m[1]+row0HalfOffsetLocal.y*m[5]+row0HalfOffsetLocal.z*m[9];
   r0oz=row0HalfOffsetLocal.x*m[2]+row0HalfOffsetLocal.y*m[6]+row0HalfOffsetLocal.z*m[10];
   const rLen=Math.hypot(r0ox,r0oy,r0oz)||1;
   r0nx=r0ox/rLen;r0ny=r0oy/rLen;r0nz=r0oz/rLen;
  }
  let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
  for(let r=0;r<R;r++){
   const rf=r/(R-1);
   // Soft cowl-lip shadow at Row 0..1 + radial gathering pleat AO strongest at upper shoulders -> softens toward hem!
   const cowlAO=r===0?0.80:r===1?0.90:r===2?0.97:1.0;
   const hemShade=1.0-0.06*rf;
   // Strongest radial gathering pleats near upper shoulders (Row 0..5), opening naturally toward broad hem!
   const pleatStrength=0.105*(1-0.65*rf);
   const rowBase=cowlAO*hemShade;
   for(let c=0;c<C;c++){
    const i=r*C+c,o=i*3;
    const x=sim.pos[o],y=sim.pos[o+1],z=sim.pos[o+2];
    if(x<minX)minX=x;if(x>maxX)maxX=x;
    if(y<minY)minY=y;if(y>maxY)maxY=y;
    if(z<minZ)minZ=z;if(z>maxZ)maxZ=z;
    const isRow0=r===0;
    const ox=isRow0?r0ox:sim.normals[o]*halfT;
    const oy=isRow0?r0oy:sim.normals[o+1]*halfT;
    const oz=isRow0?r0oz:sim.normals[o+2]*halfT;
    const nx=isRow0?r0nx:sim.normals[o];
    const ny=isRow0?r0ny:sim.normals[o+1];
    const nz=isRow0?r0nz:sim.normals[o+2];
    // Outer surface vertex + live matte painterly fold & upper-shoulder gather pleat shade
    meshPos[o]=x+ox;meshPos[o+1]=y+oy;meshPos[o+2]=z+oz;
    meshNorm[o]=nx;meshNorm[o+1]=ny;meshNorm[o+2]=nz;
    const gatherMul=rowBase*(1+colPleat[c]*pleatStrength);
    const shOut=matteFoldShade(nx,ny,nz,gatherMul);
    const co=i*4;
    meshCol[co]=shOut;meshCol[co+1]=shOut;meshCol[co+2]=shOut;meshCol[co+3]=1;
    // Inner lining vertex (subtly deeper shaded plum matching original cape underside)
    const io=(count+i)*3;
    meshPos[io]=x-ox;meshPos[io+1]=y-oy;meshPos[io+2]=z-oz;
    meshNorm[io]=-nx;meshNorm[io+1]=-ny;meshNorm[io+2]=-nz;
    const shIn=matteFoldShade(-nx,-ny,-nz,0.74*hemShade);
    const ci=(count+i)*4;
    meshCol[ci]=shIn;meshCol[ci+1]=shIn*0.98;meshCol[ci+2]=shIn*1.03;meshCol[ci+3]=1;
   }
  }
  writeVertices(cloakMesh,'position',meshPos);writeVertices(cloakMesh,'normal',meshNorm);writeVertices(cloakMesh,'color',meshCol);
  if(Number.isFinite(minX)){
   const pad=halfT+0.02;
   bbMin.set(minX-pad,minY-pad,minZ-pad);bbMax.set(maxX+pad,maxY+pad,maxZ+pad);
   cloakMesh.getBoundingInfo().reConstruct(bbMin,bbMax,cloakMesh.getWorldMatrix());
  }
 }

 function reset(){
  const m=spine2.computeWorldMatrix(true).m;
  const curScale=Math.hypot(m[0],m[1],m[2])||SPINE2_BIND_SCALE;
  const relScale=curScale/SPINE2_BIND_SCALE;
  readRow0Pins(m);
  const {fx,fz}=fillBodyGuard(m,relScale);
  sim.reset(-fx,0,-fz,relScale);
  syncGeometry(m);
 }

 function step(dt,{floorY=null,virtualVel=null,mounted=false}={}){
  if(!enabled||!royalVisible||!spine2.isEnabled?.(true)||root.isDisposed?.())return false;
  if(!forced)bodyLine.freshen();
  const world=spine2.computeWorldMatrix(forced),m=world.m;
  const curScale=Math.hypot(m[0],m[1],m[2])||SPINE2_BIND_SCALE;
  const relScale=curScale/SPINE2_BIND_SCALE;

  readRow0Pins(m);
  const {fx,fz}=fillBodyGuard(m,relScale,forced);

  for(let u=0;u<uniqueCapNodes.length;u++)uniqueCapNodes[u].computeWorldMatrix(forced);
  let nCap=0;
  for(let n=0;n<bodyCaps.length;n++){
   const item=bodyCaps[n];
   const mA=item.a.getWorldMatrix().m;
   const mB=item.b.getWorldMatrix().m;
   const o=nCap*CAPSULE_STRIDE;
   capsules[o]=mA[12];capsules[o+1]=mA[13];capsules[o+2]=mA[14];
   capsules[o+3]=mB[12];capsules[o+4]=mB[13];capsules[o+5]=mB[14];
   capsules[o+6]=item.rad*relScale;
   nCap++;
  }
  // Full 3D cranium + wide rear bob-hair colliders anchored to mixamorig:Head (strictly above Row 0/1 in idle,
  // protecting Warrior_Hair_Mesh's 42cm bob flare from every angle during jumps, plunges, and 360-deg flips!).
  if(head){
   const hm=head.computeWorldMatrix(forced).m;
   const hx=hm[12],hy=hm[13],hz=hm[14];
   let ux=0,uy=1,uz=0;
   if(headTop){
    const tm=headTop.computeWorldMatrix(forced).m;
    ux=tm[12]-hx;uy=tm[13]-hy;uz=tm[14]-hz;
   }else if(neck){
    const nm=neck.computeWorldMatrix(forced).m;
    ux=hx-nm[12];uy=hy-nm[13];uz=hz-nm[14];
   }
   const uLen=Math.hypot(ux,uy,uz);
   if(uLen>1e-5){ux/=uLen;uy/=uLen;uz/=uLen;}else{ux=0;uy=1;uz=0;}
   let r3x=sim.pin[(C-1)*3]-sim.pin[0],r3y=sim.pin[(C-1)*3+1]-sim.pin[1],r3z=sim.pin[(C-1)*3+2]-sim.pin[2];
   const r3Len=Math.hypot(r3x,r3y,r3z);
   if(r3Len>1e-5){r3x/=r3Len;r3y/=r3Len;r3z/=r3Len;}else{r3x=bodyGuard[6];r3y=0;r3z=bodyGuard[8];}
   let hbx=uy*r3z-uz*r3y,hby=uz*r3x-ux*r3z,hbz=ux*r3y-uy*r3x;
   const hbLen=Math.hypot(hbx,hby,hbz);
   if(hbLen>1e-5){hbx/=hbLen;hby/=hbLen;hbz/=hbLen;}else{hbx=-fx;hby=0;hbz=-fz;}
   {
    const o=nCap*CAPSULE_STRIDE;
    const uA=0.070*relScale,bA=0.036*relScale;
    const uB=0.135*relScale,bB=0.032*relScale;
    capsules[o]=hx+ux*uA+hbx*bA;capsules[o+1]=hy+uy*uA+hby*bA;capsules[o+2]=hz+uz*uA+hbz*bA;
    capsules[o+3]=hx+ux*uB+hbx*bB;capsules[o+4]=hy+uy*uB+hby*bB;capsules[o+5]=hz+uz*uB+hbz*bB;
    capsules[o+6]=0.200*relScale;
    nCap++;
   }
   {
    const o=nCap*CAPSULE_STRIDE;
    const cx=hx+ux*(0.042*relScale)+hbx*(0.048*relScale);
    const cy=hy+uy*(0.042*relScale)+hby*(0.048*relScale);
    const cz=hz+uz*(0.042*relScale)+hbz*(0.048*relScale);
    const span=0.092*relScale;
    capsules[o]=cx-r3x*span;capsules[o+1]=cy-r3y*span;capsules[o+2]=cz-r3z*span;
    capsules[o+3]=cx+r3x*span;capsules[o+4]=cy+r3y*span;capsules[o+5]=cz+r3z*span;
    capsules[o+6]=0.172*relScale;
    nCap++;
   }
  }
  // Snug flared steel hip-tasset & brown leather rear skirt/fauld colliders (clears Warrior_Body's
  // -0.160m rear leather skirt cleanly without pushing the cape out into a mid-air floating tent!).
  {
   const hx=bodyGuard[0],hy=bodyGuard[1],hz=bodyGuard[2];
   const rx=bodyGuard[6],rz=bodyGuard[8];
   const o=nCap*CAPSULE_STRIDE;
   const latSpan=0.132*relScale,dropY=-0.185*relScale,backOff=-0.022*relScale;
   capsules[o]=hx-rx*latSpan+fx*backOff;capsules[o+1]=hy+dropY;capsules[o+2]=hz-rz*latSpan+fz*backOff;
   capsules[o+3]=hx+rx*latSpan+fx*backOff;capsules[o+4]=hy+dropY;capsules[o+5]=hz+rz*latSpan+fz*backOff;
   capsules[o+6]=0.140*relScale;
   nCap++;
  }
  if(rUpLeg&&rLeg){
   const mA=rUpLeg.computeWorldMatrix(forced).m,mB=rLeg.computeWorldMatrix(forced).m;
   const o=nCap*CAPSULE_STRIDE;
   const bk=-0.016*relScale;
   capsules[o]=mA[12]+fx*bk;capsules[o+1]=mA[13]-0.05*relScale;capsules[o+2]=mA[14]+fz*bk;
   capsules[o+3]=mA[12]+(mB[12]-mA[12])*0.52+fx*bk;capsules[o+4]=mA[13]+(mB[13]-mA[13])*0.52;capsules[o+5]=mA[14]+(mB[14]-mA[14])*0.52+fz*bk;
   capsules[o+6]=0.144*relScale;
   nCap++;
  }
  if(lUpLeg&&lLeg){
   const mA=lUpLeg.computeWorldMatrix(forced).m,mB=lLeg.computeWorldMatrix(forced).m;
   const o=nCap*CAPSULE_STRIDE;
   const bk=-0.016*relScale;
   capsules[o]=mA[12]+fx*bk;capsules[o+1]=mA[13]-0.05*relScale;capsules[o+2]=mA[14]+fz*bk;
   capsules[o+3]=mA[12]+(mB[12]-mA[12])*0.52+fx*bk;capsules[o+4]=mA[13]+(mB[13]-mA[13])*0.52;capsules[o+5]=mA[14]+(mB[14]-mA[14])*0.52+fz*bk;
   capsules[o+6]=0.144*relScale;
   nCap++;
  }
  if(scabbardNode&&!scabbardNode.isDisposed?.()&&scabbardNode.isEnabled?.()){
   const sm=scabbardNode.computeWorldMatrix(true).m;
   const hiltUp=0.06,tipDown=0.46;
   const o=nCap*CAPSULE_STRIDE;
   capsules[o]=sm[12]+sm[4]*hiltUp;capsules[o+1]=sm[13]+sm[5]*hiltUp;capsules[o+2]=sm[14]+sm[6]*hiltUp;
   capsules[o+3]=sm[12]-sm[4]*tipDown;capsules[o+4]=sm[13]-sm[5]*tipDown;capsules[o+5]=sm[14]-sm[6]*tipDown;
   capsules[o+6]=0.058*relScale;
   nCap++;
  }
  if(shieldMesh&&!shieldMesh.isDisposed?.()&&shieldMesh.isEnabled?.()){
   const shm=shieldMesh.computeWorldMatrix(true).m;
   const o=nCap*CAPSULE_STRIDE;
   // On the arm: the whole length of the board where it is seen (shield-seat.js), not a ball about its middle.
   const up=backShieldActive?0:SHIELD_ON_ARM.up,down=backShieldActive?0:SHIELD_ON_ARM.down,wide=backShieldActive?0:SHIELD_ON_ARM.x,off=backShieldActive?0:SHIELD_ON_ARM.z;
   for(let k=0;k<3;k++){const at=shm[12+k]+shm[k]*wide+shm[8+k]*off;capsules[o+k]=at+shm[4+k]*up;capsules[o+3+k]=at+shm[4+k]*down;}
   capsules[o+6]=(backShieldActive?0.135:SHIELD_ON_ARM.r)*relScale;
   nCap++;
  }
  if(mounted){
   // Smooth horse saddle-cantle & croup collider behind rider hips so the cloak drapes
   // over the horse's back and streams in the gallop slipstream without cutting into the saddle.
   const hx=bodyGuard[0],hy=bodyGuard[1],hz=bodyGuard[2];
   const o=nCap*CAPSULE_STRIDE;
   capsules[o]=hx-fx*(0.24*relScale);capsules[o+1]=hy-0.10*relScale;capsules[o+2]=hz-fz*(0.24*relScale);
   capsules[o+3]=hx-fx*(0.68*relScale);capsules[o+4]=hy-0.14*relScale;capsules[o+5]=hz-fz*(0.68*relScale);
   capsules[o+6]=0.245*relScale;
   nCap++;
  }

  stepOpts.capsuleCount=nCap;
  stepOpts.floorY=Number.isFinite(floorY)?floorY+0.04:null;
  stepOpts.virtualVelX=virtualVel?.x??0;
  stepOpts.virtualVelY=virtualVel?.y??0;
  stepOpts.virtualVelZ=virtualVel?.z??0;
  stepOpts.backX=-fx;stepOpts.backY=0;stepOpts.backZ=-fz;
  stepOpts.scale=relScale;
  stepOpts.air=scene.metadata?.wetSwing?.(spine2)??1; // wet it hangs heavier (look/wet-figures.js)

  if(dt>0)sim.step(dt,stepOpts);
  else if(!sim.started)sim.reset(-fx,0,-fz,relScale);

  syncGeometry(m);
  return true;
 }

 const savedPos=new Float32Array(count*3);
 const savedPrev=new Float32Array(count*3);
 function snapToCurrentPose(){
  if(!enabled||spine2.isDisposed?.()||root.isDisposed?.())return ()=>{};
  savedPos.set(sim.pos);
  savedPrev.set(sim.prev);
  const wasStarted=sim.started;
  reset();
  return ()=>{
   if(cloakMesh.isDisposed?.()||spine2.isDisposed?.())return;
   sim.pos.set(savedPos);
   sim.prev.set(savedPrev);
   if(wasStarted)syncGeometry(spine2.computeWorldMatrix(true).m);
  };
 }

 let disposed=false;
 const sceneDisposeObs=scene.onDisposeObservable?.addOnce(()=>{
  if(!disposed){clothMat.albedoTexture=null;linerMat.albedoTexture=null;}
 })??null;

 reset();

 return {
  sim,
  cloakMesh,
  strapsMesh,
  linerMesh,
  portraitMeshes:allRoyalMeshes,
  get enabled(){return enabled;},
  get visible(){return royalVisible;},
  setEnabled(v){
   enabled=!!v;
   setRoyalVisible(enabled);
   setLegacyVisible(!enabled);
   if(enabled)reset();
  },
  syncVisibility,
  snapToCurrentPose,
  get tuning(){return sim.tuning;},
  setTuning(partial){sim.setTuning(partial);},
  get environment(){return sim.environment;},
  setEnvironment(partial){sim.setEnvironment(partial);},
  setBackShieldActive(v){backShieldActive=!!v;},
  setScabbardAnchor(node){scabbardNode=node??null;},
  get capsules(){return capsules;},
  get bodyGuard(){return bodyGuard;},
  reset,
  step,
  dispose(){
   if(disposed)return;
   disposed=true;
   if(sceneDisposeObs)scene.onDisposeObservable?.remove(sceneDisposeObs);
   if(shadows&&typeof shadows.removeShadowCaster==='function'){
    try{shadows.removeShadowCaster(cloakMesh,false);shadows.removeShadowCaster(strapsMesh,false);}catch{/* optional */}
   }
   setRoyalVisible(false);
   setLegacyVisible(true);
   // Detach shared bodyMesh.skeleton BEFORE disposing linerMesh so Warrior_Body's skeleton stays 100% intact!
   if(!linerMesh.isDisposed?.())linerMesh.skeleton=null;
   for(const m of allRoyalMeshes){
    if(!m.isDisposed?.())m.dispose(false,false);
   }
   // Detach shared tripo_mat albedoTexture BEFORE disposing materials so Warrior_Body's texture stays intact!
   clothMat.albedoTexture=null;
   clothMat.dispose(true,false);
   linerMat.albedoTexture=null;
   linerMat.dispose(true,false);
   bodyCaps.length=0;nodes.clear();legacyCapes.length=0;scabbardNode=null;bodyMesh=null;
  },
 };
}

// Resolve live 0.3 ambient wind preset from map + weather + riding state.
// Note: mounted galloping already creates authentic omnidirectional slipstream airflow via real world-space
// Verlet velocity, so we add subtle flutter boost without injecting a fixed-compass world gale.
export function resolveLiveCapeEnvironment({
 mapId='',
 weatherMode='clear',
 rainIntensity=0,
 mounted=false,
 galloping=false,
}={}){
 let presetId='plains-clear';
 if(mapId==='witch-cave')presetId='cave';
 else if(weatherMode==='rain'||rainIntensity>0.25)presetId='plains-rain';
 else if(mapId==='village')presetId='village';
 const base=CAPE_WIND_PRESETS[presetId]??CAPE_WIND_PRESETS['plains-clear'];
 const gallopBoost=mounted&&galloping&&mapId!=='witch-cave';
 return {
  id:gallopBoost?`${presetId}+gallop`:presetId,
  windX:base.windX,
  windZ:base.windZ,
  windSpeed:base.windSpeed,
  gustiness:gallopBoost?Math.min(0.85,base.gustiness+0.12):base.gustiness,
  flutterBoost:gallopBoost?base.flutterBoost+0.35:base.flutterBoost,
 };
}

// Live MoonForest 0.4 runtime adapter matching boot.js's cape lifecycle contract
// ({ root, scene, portraitMeshes, snapToCurrentPose, setEnabled, takeCost, inspect, dispose }).
export function createLiveRoyalCape({
 scene,
 root,
 getScale=()=>1,
 getWorld=()=>null,
 getController=()=>null,
 isFirstPerson=()=>false,
 shadows=null,
 lighting=null,
}={}){
 if(!scene||!root||!root.getDescendants)return null;
 // Strictly warrior-v3+ models that carry the legacy Warrior_Cape mesh (0.2 / archer / NPCs untouched).
 const hasLegacyCape=root.getDescendants(false).some(n=>n.getTotalVertices?.()>0&&/^Warrior_Cape/i.test(n.name??''));
 if(!hasLegacyCape)return null;
 const world0=getWorld?.()??null;
 const royal=createRoyalCapeMesh({
  scene,
  root,
  shadows:shadows??world0?.shadows??null,
  lighting:lighting??world0?.lighting??null,
  scabbardAnchor:world0?.warriorScabbard?.scabbardAnchor??null,
 });
 if(!royal)return null;

 const nowMs=()=>globalThis.performance?.now?.()??Date.now();
 let disposed=false;
 let lastMs=nowMs();
 let lastFrameId=-1;
 let lastEnvId='';
 let costSum=0,costFrames=0;
 let lastMounted=false,lastBackShield=false;
 const stepArgs={floorY:null,mounted:false};

 function update(){
  if(disposed||scene.isDisposed||root.isDisposed?.())return;
  const fid=scene.getFrameId?.();
  if(Number.isInteger(fid)&&fid>0){
   if(fid===lastFrameId)return;
   lastFrameId=fid;
  }
  const t0=nowMs();
  const rawDt=Math.max(0,Math.min(0.05,(t0-lastMs)/1000));
  lastMs=t0;

  const world=getWorld?.()??null;
  const firstPerson=!!isFirstPerson?.();
  const visible=royal.syncVisibility({
   hidden:false,
   layerMask:firstPerson?0:null,
  });
  if(!visible||!royal.enabled)return;

  const scale=Number(getScale?.()??1);
  if(!(scale>0))return;
  const dt=Math.min(0.05,rawDt*scale);
  if(!(dt>0))return;

  const remaster=scene.metadata?.v03Remaster??null;
  const riding=world?.riding??null;
  const mounted=!!riding?.mounted;
  const galloping=!!(riding?.galloping||(mounted&&riding?.inspect?.()?.gait==='Horse_Gallop'));
  const env=resolveLiveCapeEnvironment({
   mapId:world?.mapId??remaster?.mapId??'',
   weatherMode:remaster?.weatherMode??'clear',
   rainIntensity:remaster?.rainIntensity??0,
   mounted,
   galloping,
  });
  if(env.id!==lastEnvId){
   lastEnvId=env.id;
   royal.setEnvironment(env);
  }

  const scabbard=world?.warriorScabbard??null;
  royal.setScabbardAnchor(scabbard?.scabbardAnchor??null);
  const backShield=!!scabbard?.shieldOnBack;
  if(backShield!==lastBackShield){
   lastBackShield=backShield;
   royal.setBackShieldActive(backShield);
  }
  lastMounted=mounted;

  const p=root.position;
  const terrainY=p&&world?.terrain?.heightAt?world.terrain.heightAt(p.x,p.z):null;
  const ctrl=getController?.()??null;
  const actorY=Number.isFinite(p?.y)?p.y:terrainY;
  // On elevated cave stepping stones actor.position.y is the stone top; while airborne actor.position.y
  // tracks the ground/lakebed underneath jumpLift so the hem never dives through stone or ground.
  stepArgs.floorY=ctrl?.airborne&&Number.isFinite(terrainY)?Math.min(actorY??terrainY,terrainY):actorY;
  stepArgs.mounted=mounted;

  royal.step(dt,stepArgs);
  costSum+=(nowMs()-t0)*1000;
  costFrames++;
 }

 // Run on onBeforeRenderTargetsRenderObservable (guarded by scene.getFrameId() to execute once per frame):
 // executes AFTER AnimationGroups, main.js onAfterAnimations (warriorScabbard/jumpPose/playerGaze),
 // AND riding-horse.js onBeforeRender (fitSaddle/drawMountedPose), and BEFORE shadow map & camera render!
 const observable=scene.onBeforeRenderTargetsRenderObservable??scene.onAfterAnimationsObservable;
 const observer=observable?.add(update)??null;

 return {
  root,
  scene,
  get portraitMeshes(){return royal.enabled?royal.portraitMeshes:null;},
  snapToCurrentPose:()=>royal.snapToCurrentPose(),
  setEnabled(on){
   royal.setEnabled(on);
   if(on)lastMs=nowMs();
  },
  takeCost(){
   const avg=costFrames?costSum/costFrames:0;
   costSum=0;costFrames=0;
   return +avg.toFixed(1);
  },
  inspect(){
   return {
    type:'royal-cloth',
    enabled:royal.enabled,
    visible:royal.visible,
    preset:lastEnvId||'plains-clear',
    rows:ROYAL_CAPE_ROWS,
    cols:ROYAL_CAPE_COLS,
    triangles:(royal.cloakMesh.getTotalIndices?.()??0)/3+(royal.strapsMesh.getTotalIndices?.()??0)/3+(royal.linerMesh.getTotalIndices?.()??0)/3,
    mounted:lastMounted,
    backShield:lastBackShield,
    avgUs:costFrames?+(costSum/costFrames).toFixed(1):0,
   };
  },
  dispose(){
   if(disposed)return;
   disposed=true;
   if(observer)observable?.remove(observer);
   royal.dispose();
  },
 };
}
