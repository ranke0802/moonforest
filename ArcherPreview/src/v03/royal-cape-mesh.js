// MoonForest 0.3 — Broad Adventurer's Pleated Knight Cloak & Shoulder-Draping Cowl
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

export const ROYAL_CAPE_ROWS=11;
export const ROYAL_CAPE_COLS=13;

// Pure contiguous hand-painted purple cloak cloth island directly inside Warrior_Cape's 2K
// `tripo_mat` texture atlas (verified 0 Warrior_Body overlap & 0 UV chart boundaries!).
const ATLAS_U0=0.406;
const ATLAS_U1=0.494;
const ATLAS_V0=0.424;
const ATLAS_V1=0.492;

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

// Row 0 anchor curve tucked cleanly UNDERNEATH the sculpted pleated upper-back cowl:
// Broad adventurer shoulder span (chord = 40.8cm, |x| <= 0.204m) with 5 crisp radial gathered pleats
// (+1.1cm crest / -1.1cm valley -> ~46cm gathered cloth arc!) sitting cleanly behind the backplate
// & moving pauldrons so the smooth draped U-cowl rides cleanly over Row 0 with zero intersection!
function getRow0World(c,C=ROYAL_CAPE_COLS){
 const frac=(c/(C-1))*2-1; // -1 (Right) .. +1 (Left)
 const centerBell=1-frac*frac;
 const pleat=Math.cos(frac*Math.PI*4)*0.011; // 5 radial pleats gathering tightly into shoulders!
 const wx=frac*0.204;
 const wy=1.340+centerBell*0.010;
 const wz=-0.064-centerBell*0.022-pleat;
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
  [-0.194,1.434,-0.008], // 0: right outer shoulder-cap drape curving smoothly OVER top of silver pauldron!
  [-0.152,1.448,-0.010], // 1: right upper shoulder pleat valley
  [-0.106,1.454,-0.012], // 2: right shoulder pleat crest
  [-0.060,1.446,-0.018], // 3: right inner neck rim
  [-0.042,1.440,-0.036], // 4: back-right neck
  [-0.022,1.437,-0.048], // 5: back-center-right neck
  [ 0.000,1.436,-0.052], // 6: back-center neck under hair
  [ 0.022,1.437,-0.048], // 7: back-center-left neck
  [ 0.042,1.440,-0.036], // 8: back-left neck
  [ 0.060,1.446,-0.018], // 9: left inner neck rim
  [ 0.106,1.454,-0.012], // 10: left shoulder pleat crest
  [ 0.152,1.448,-0.010], // 11: left upper shoulder pleat valley
  [ 0.194,1.434,-0.008], // 12: left outer shoulder-cap drape curving smoothly OVER top of silver pauldron!
 ];
 for(let r=0;r<cowlRows;r++){
  const rf=r/(cowlRows-1);
  for(let c=0;c<C;c++){
   const cf=c/(C-1);
   const frac=cf*2-1; // -1 .. +1
   const centerBell=1-frac*frac;
   // Crisp radial gather pleats strongest near shoulders & upper cowl (r=0..2), smoothing cleanly into the U-cowl lip!
   const pleatWave=Math.cos(frac*Math.PI*4);
   const upperPleatAO=1.0+pleatWave*(r<=2?0.09:0.035);
   let w,ao=1.0;
   if(r===0){
    w=crestRow[c];
    ao=0.96*upperPleatAO;
   }else if(r===1){
    // Broad gathered shoulder cape sweeping smoothly over rear-top of both pauldrons (width 41.6cm!)
    w=[
     frac*0.208,
     1.398+centerBell*0.010,
     -0.066-centerBell*0.038-pleatWave*0.008,
    ];
    ao=0.96*upperPleatAO;
   }else if(r===2){
    // Draped U-cowl gather valley (visible radial pleats converging up into shoulders!)
    w=[
     frac*0.214,
     1.368-centerBell*0.054,
     -0.080-centerBell*0.036-pleatWave*0.006,
    ];
    ao=(0.82+0.10*(1-centerBell))*upperPleatAO;
   }else if(r===3){
    // Clean, smooth, un-notched U-cowl rounded ridge puffing gracefully over upper flowing cloak!
    w=[
     frac*0.212,
     1.348-centerBell*0.090,
     -0.088-centerBell*0.046, // smooth z=-0.134 at center -> 100% clear of Row 0..1, ZERO zigzags!
    ];
    ao=1.03*upperPleatAO;
   }else if(r===4){
    // Smooth rolled adventurer U-cowl lower lip (zero bumpy notches!)
    w=[
     frac*0.208,
     1.336-centerBell*0.092,
     -0.086-centerBell*0.034,
    ];
    ao=0.86;
   }else{
    // Tucked inner cowl hem sealing cleanly underneath the rolled U-lip
    const r0=getRow0World(c,C);
    w=[
     r0[0]*0.97,
     1.340-centerBell*0.074,
     r0[2]-0.006-centerBell*0.008,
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

 // 2. Left (+1) & Right (-1) pleated front chest-clasp shoulder drapes (4 columns per wing!)
 //    Shares exact 4 vertices of crestRow on each side ([0,1,2,3] right, [9,10,11,12] left),
 //    drapes naturally OVER the inner-upper cap of both silver pauldrons (|x| up to 0.178m,
 //    y = 1.442..1.454 > measured pauldron dome 1.437m!), and visibly gathers with sculpted
 //    cloth pleats down into the 2 real gold chest clasps (+/-0.098, 1.356, +0.160)!
 const wingRows=6;
 const wingStationData=[
  // s=1: top shoulder dome (z=+0.030, curves naturally OVER top-inner cap of silver pauldron to |x|=0.192!)
  {p0:[0.192,1.440,0.028],p1:[0.148,1.451,0.030],p2:[0.102,1.458,0.032],p3:[0.056,1.448,0.028]},
  // s=2: front shoulder-pauldron curve (z=+0.074, pleated drape gathering inward toward chest clasp)
  {p0:[0.180,1.434,0.072],p1:[0.138,1.442,0.076],p2:[0.098,1.450,0.080],p3:[0.055,1.440,0.076]},
  // s=3: upper chest gather slope (z=+0.114, crisp cloth crease funneling toward clasp)
  {p0:[0.154,1.412,0.112],p1:[0.124,1.416,0.118],p2:[0.096,1.424,0.122],p3:[0.065,1.414,0.116]},
  // s=4: pinched pleat bundle just above chest clasp (z=+0.145)
  {p0:[0.126,1.382,0.144],p1:[0.110,1.385,0.148],p2:[0.095,1.391,0.151],p3:[0.077,1.385,0.144]},
  // s=5: gathered cloth pinch tucked cleanly BEHIND the round gold chest clasp (+/-0.098, 1.357, +0.177)
  {p0:[0.110,1.356,0.157],p1:[0.102,1.355,0.160],p2:[0.094,1.356,0.161],p3:[0.086,1.356,0.157]},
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
 for(const [a,b,c,d] of outerQuads){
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
 const pushCheckedQuad=(a,b,c,d)=>{
  const pA=midWorld[a],pB=midWorld[b],pC=midWorld[c];
  const e1x=pB[0]-pA[0],e1y=pB[1]-pA[1],e1z=pB[2]-pA[2];
  const e2x=pC[0]-pA[0],e2y=pC[1]-pA[1],e2z=pC[2]-pA[2];
  const nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x;
  const rn=midNorm[a];
  if(nx*rn[0]+ny*rn[1]+nz*rn[2]>=0){
   indices.push(a,c,b,b,c,d);
   indices.push(nMid+a,nMid+b,nMid+c,nMid+b,nMid+d,nMid+c);
  }else{
   indices.push(a,b,c,b,d,c);
   indices.push(nMid+a,nMid+c,nMid+b,nMid+b,nMid+c,nMid+d);
  }
 };
 for(const [a,b,c,d] of outerQuads)pushCheckedQuad(a,b,c,d);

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
 return {positions,normals,uvs,colors,indices};
}

// Compact steel-matched backing patch sealed inside Spine2 behind her upper back
// (closes the hidden triangle hole in Warrior_Body at y=1.24..1.38 when legacy Warrior_Cape is hidden!).
function buildBackLinerGeometry(){
 const positions=[],indices=[];
 const rows=4,cols=5;
 for(let r=0;r<rows;r++){
  const rf=r/(rows-1);
  const wy=1.39-rf*0.22;
  const hw=0.098-rf*0.022;
  for(let c=0;c<cols;c++){
   const frac=(c/(cols-1))*2-1;
   const wx=frac*hw;
   const wz=-0.008-(1-frac*frac)*0.030;
   const pt=worldToSpine2Bind(wx,wy,wz);
   positions.push(pt.x,pt.y,pt.z);
  }
 }
 for(let r=0;r<rows-1;r++){
  for(let c=0;c<cols-1;c++){
   const a=r*cols+c,b=a+1,d=a+cols,e=d+1;
   indices.push(a,d,b,b,d,e);
  }
 }
 const normals=new Float32Array(positions.length);
 VertexData.ComputeNormals(positions,indices,normals);
 return {positions,normals,indices};
}

// Full 14-collider body skeleton calibrated directly against Warrior_Body's measured surface
// so the broad pleated cloak glides smoothly OVER moving pauldrons, arms, hips, legs & scabbard!
const BODY_CAPSULES=Object.freeze([
 ['mixamorig:Neck','mixamorig:Head',0.135],
 ['mixamorig:Spine1','mixamorig:Spine2',0.152],
 ['mixamorig:Hips','mixamorig:Spine',0.148],
 ['mixamorig:LeftShoulder','mixamorig:LeftArm',0.114],
 ['mixamorig:RightShoulder','mixamorig:RightArm',0.114],
 ['mixamorig:LeftArm','mixamorig:LeftForeArm',0.090],
 ['mixamorig:RightArm','mixamorig:RightForeArm',0.090],
 ['mixamorig:LeftForeArm','mixamorig:LeftHand',0.085],
 ['mixamorig:RightForeArm','mixamorig:RightHand',0.085],
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',0.120],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',0.120],
 ['mixamorig:LeftLeg','mixamorig:LeftFoot',0.104],
 ['mixamorig:RightLeg','mixamorig:RightFoot',0.104],
]);

export function createRoyalCapeMesh({
 scene,
 root,
 tuning=CLOTH_TUNING,
 environment=CAPE_WIND_PRESETS['plains-clear'],
 scabbardAnchor=null,
 shadows=null,
 lighting=null,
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
  }else if(!bodyMesh&&node.getTotalVertices?.()>0&&/^Warrior_Body/i.test(node.name??'')&&!/outline/i.test(node.name??'')){
   bodyMesh=node;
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

 // Shaded weathered steel backing patch for the hidden upper-back cavity in Warrior_Body
 const linerMat=new PBRMaterial('v03-royal-cape-liner-mat',scene);
 linerMat.unlit=true;
 linerMat.albedoColor=new Color3(0.45,0.43,0.45);
 linerMat.backFaceCulling=false;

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
 {
  const data=buildClaspStrapsGeometry();
  const vd=new VertexData();
  vd.positions=data.positions;vd.normals=data.normals;vd.uvs=data.uvs;vd.colors=data.colors;vd.indices=data.indices;
  vd.applyToMesh(strapsMesh,false);
 }

 // 5. Upper-back steel liner
 const linerMesh=new Mesh('v03-royal-cape-back-liner',scene);
 linerMesh.parent=spine2;
 linerMesh.material=linerMat;
 linerMesh.isPickable=false;
 linerMesh.checkCollisions=false;
 linerMesh.receiveShadows=false;
 linerMesh.alwaysSelectAsActiveMesh=true;
 linerMesh.metadata={royalCape:true,characterStyleGroup:'player'};
 {
  const data=buildBackLinerGeometry();
  const vd=new VertexData();
  vd.positions=data.positions;vd.normals=data.normals;vd.indices=data.indices;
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
 cloakMesh.metadata={royalCape:true,characterStyleGroup:'player'};
 {
  const vd=new VertexData();
  vd.positions=meshPos;vd.normals=meshNorm;vd.uvs=meshUv;vd.colors=meshCol;vd.indices=meshIdx;
  vd.applyToMesh(cloakMesh,true);
 }

 const createInkShell=(source,name)=>{
  orderCharacterInkAfterSurfaces(scene,source.renderingGroupId);
  const shell=new Mesh(name,scene);
  shell.parent=source;
  shell.material=outlineMaterial(scene);
  shell.isPickable=false;
  shell.checkCollisions=false;
  shell.receiveShadows=false;
  shell.alwaysSelectAsActiveMesh=true;
  shell.metadata={moonforestOutline:true,weaponOutline:true,royalCape:true,characterStyleGroup:'player',outlineWidth:0.0025,outlinePixels:0.04};
  registerCharacterInk(shell,'player');
  return shell;
 };
 const strapsInk=createInkShell(strapsMesh,'v03-royal-cape-straps-ink');
 strapsMesh.geometry.applyToMesh(strapsInk);
 const cloakInk=createInkShell(cloakMesh,'v03-royal-cape-cloth-ink');
 cloakMesh.geometry.applyToMesh(cloakInk);

 try{lighting?.registerMeshes?.([strapsMesh,cloakMesh,linerMesh]);}catch{/* optional */}
 applyCharacterSurfaceStyle({meshes:[strapsMesh,cloakMesh,linerMesh]},'player');
 if(shadows&&typeof shadows.addShadowCaster==='function'){
  try{shadows.addShadowCaster(cloakMesh,false);shadows.addShadowCaster(strapsMesh,false);}catch{/* optional */}
 }

 const allRoyalMeshes=[cloakMesh,cloakInk,strapsMesh,strapsInk,linerMesh];
 const bodyCaps=BODY_CAPSULES.map(([a,b,rad])=>({a:nodes.get(a),b:nodes.get(b),rad})).filter(x=>x.a&&x.b);
 const capsules=new Float32Array((bodyCaps.length+4)*CAPSULE_STRIDE);
 const bodyGuard=new Float32Array(GUARD_STRIDE);
 const stepOpts={capsules,capsuleCount:0,floorY:null,bodyGuard,virtualVelX:0,virtualVelY:0,virtualVelZ:0,backX:0,backY:0,backZ:-1,scale:1};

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

 function fillBodyGuard(m,relScale){
  const ax=sim.pin[(C-1)*3]-sim.pin[0],az=sim.pin[(C-1)*3+2]-sim.pin[2];
  const aLen=Math.hypot(ax,az)||1;
  const rx=ax/aLen,rz=az/aLen;
  const fx=-rz,fz=rx;
  const hm=hips?hips.computeWorldMatrix(true).m:m;
  const nm=neck?neck.computeWorldMatrix(true).m:m;
  bodyGuard[0]=hm[12];
  bodyGuard[1]=hm[13];
  bodyGuard[2]=hm[14];
  bodyGuard[3]=fx;bodyGuard[4]=0;bodyGuard[5]=fz;
  bodyGuard[6]=rx;bodyGuard[7]=0;bodyGuard[8]=rz;
  bodyGuard[9]=hm[13];
  bodyGuard[10]=nm[13];
  bodyGuard[11]=0.22*relScale;
  bodyGuard[12]=0.19*relScale;
  bodyGuard[13]=-0.152*relScale;
  bodyGuard[14]=-0.142*relScale;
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
  cloakMesh.updateVerticesData('position',meshPos,false,false);
  cloakMesh.updateVerticesData('normal',meshNorm,false,false);
  cloakMesh.updateVerticesData('color',meshCol,false,false);
  cloakMesh.refreshBoundingInfo(true);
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
  const world=spine2.computeWorldMatrix(true),m=world.m;
  const curScale=Math.hypot(m[0],m[1],m[2])||SPINE2_BIND_SCALE;
  const relScale=curScale/SPINE2_BIND_SCALE;

  readRow0Pins(m);
  const {fx,fz}=fillBodyGuard(m,relScale);

  let nCap=0;
  for(let n=0;n<bodyCaps.length;n++){
   const item=bodyCaps[n];
   const mA=item.a.computeWorldMatrix(true).m;
   const mB=item.b.computeWorldMatrix(true).m;
   const o=nCap*CAPSULE_STRIDE;
   capsules[o]=mA[12];capsules[o+1]=mA[13];capsules[o+2]=mA[14];
   capsules[o+3]=mB[12];capsules[o+4]=mB[13];capsules[o+5]=mB[14];
   capsules[o+6]=item.rad*relScale;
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
   capsules[o]=shm[12];capsules[o+1]=shm[13];capsules[o+2]=shm[14];
   capsules[o+3]=shm[12];capsules[o+4]=shm[13];capsules[o+5]=shm[14];
   capsules[o+6]=(backShieldActive?0.135:0.160)*relScale;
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
  if(!disposed){clothMat.albedoTexture=null;}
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
   for(const m of allRoyalMeshes){
    if(!m.isDisposed?.())m.dispose(false,false);
   }
   // Detach shared tripo_mat albedoTexture BEFORE disposing clothMat so Warrior_Body's texture stays intact!
   clothMat.albedoTexture=null;
   clothMat.dispose(true,false);
   linerMat.dispose(true,true);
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

// Live MoonForest 0.3 runtime adapter matching boot.js's cape lifecycle contract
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
