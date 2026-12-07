import {RawTexture,Texture} from '@babylonjs/core';

// CPU-baked static ground shadow map for outdoor maps (village, great-plains, monster-forest).
// Cost: 1 single-channel 512x512 Luminance RawTexture (256 KB VRAM), baked once behind the
// loading cover in ~5-10 ms from exact authored record world bounds + active sun direction.
// Combined in VillageGroundShade via min(realtimeShadow, bakedShadow) -> 0 extra draw calls,
// 0 double-darkening, and seamless shadows across the entire map even with tightened real-time
// shadow frustums (48 m mobile / 64 m desktop) or emergency static-only mode (Lv 6).

const EXCLUDED_KINDS=new Set(['ground-detail','grass','flower','plant','chest','road','path','water','terrain']);
const TREE_KINDS=new Set(['tree']);

function shouldBakeRecord(record){
  if(!record||record.authoredSuppressed===true||record.fogVisible===false)return false;
  const kind=record.placement?.kind??'';
  if(EXCLUDED_KINDS.has(kind))return false;
  const asset=record.placement?.asset??'';
  if(asset==='village-approach'||asset.includes('outskirts-ground'))return false;
  const min=record.min,max=record.max;
  if(!min||!max)return false;
  const sx=(max._x??max.x)-(min._x??min.x),sz=(max._z??max.z)-(min._z??min.z),sy=(max._y??max.y)-(min._y??min.y);
  if(!Number.isFinite(sx)||!Number.isFinite(sz)||!Number.isFinite(sy))return false;
  // Skip tiny low clutter (<0.85 m tall or <0.35 m wide) and huge terrain shells (>42 m).
  if(sy<0.85||Math.max(sx,sz)<0.35||sx>42||sz>42)return false;
  return true;
}

function paintEllipse(pixels,size,cx,cz,rx,rz,half,invSpan,targetVal,softness=0.35){
  if(!(rx>0.05)||!(rz>0.05))return;
  const padX=rx*(1+softness),padZ=rz*(1+softness);
  const x0=Math.max(0,Math.floor(((cx-padX)+half)*invSpan*size));
  const x1=Math.min(size-1,Math.ceil(((cx+padX)+half)*invSpan*size));
  const z0=Math.max(0,Math.floor(((cz-padZ)+half)*invSpan*size));
  const z1=Math.min(size-1,Math.ceil(((cz+padZ)+half)*invSpan*size));
  if(x0>x1||z0>z1)return;
  const invRx=1/padX,invRz=1/padZ,inner=1/(1+softness);
  const span=half*2;
  for(let py=z0;py<=z1;py++){
    const wz=((py+0.5)/size)*span-half;
    const dz=(wz-cz)*invRz,dz2=dz*dz;
    if(dz2>=1)continue;
    const row=py*size;
    for(let px=x0;px<=x1;px++){
      const wx=((px+0.5)/size)*span-half;
      const dx=(wx-cx)*invRx;
      const d2=dx*dx+dz2;
      if(d2>=1)continue;
      const d=Math.sqrt(d2);
      const t=d<=inner?1:Math.max(0,1-(d-inner)/(1-inner));
      const smooth=t*t*(3-2*t);
      const val=Math.round(255-(255-targetVal)*smooth);
      if(val<pixels[row+px])pixels[row+px]=val;
    }
  }
}

function boxBlur3(src,dst,size){
  // Horizontal pass src -> dst
  for(let y=0;y<size;y++){
    const row=y*size;
    dst[row]=(src[row]*2+src[row+1]+1)>>2;
    for(let x=1;x<size-1;x++)dst[row+x]=(src[row+x-1]+src[row+x]*2+src[row+x+1]+2)>>2;
    dst[row+size-1]=(src[row+size-2]+src[row+size-1]*2+1)>>2;
  }
  // Vertical pass dst -> src
  for(let x=0;x<size;x++){
    src[x]=(dst[x]*2+dst[size+x]+1)>>2;
    for(let y=1;y<size-1;y++)src[y*size+x]=(dst[(y-1)*size+x]+dst[y*size+x]*2+dst[(y+1)*size+x]+2)>>2;
    src[(size-1)*size+x]=(dst[(size-2)*size+x]+dst[(size-1)*size+x]*2+1)>>2;
  }
}

export function rasterizeBakedGroundShadow({records,terrainSize,sunDirection,size=512}){
  const pixels=new Uint8Array(size*size);
  pixels.fill(255);
  if(!Array.isArray(records)||!records.length||!(terrainSize>0))return {pixels,shadowCount:0};
  const sy=Math.max(0.28,Math.abs(sunDirection?._y??sunDirection?.y??0.8));
  const sx=sunDirection?._x??sunDirection?.x??-0.52;
  const sz=sunDirection?._z??sunDirection?.z??0.36;
  // lighting.direction points toward the sun (+Y); ground shadow casts along (-sx/sy, -sz/sy).
  const castX=-sx/sy,castZ=-sz/sy;
  const half=terrainSize*0.5,invSpan=1/terrainSize;
  let shadowCount=0;

  for(let i=0;i<records.length;i++){
    const r=records[i];
    if(!shouldBakeRecord(r))continue;
    const min=r.min,max=r.max;
    const minX=min._x??min.x,maxX=max._x??max.x,minZ=min._z??min.z,maxZ=max._z??max.z;
    const minY=min._y??min.y,maxY=max._y??max.y;
    const cx=(minX+maxX)*0.5,cz=(minZ+maxZ)*0.5;
    const rx=(maxX-minX)*0.5,rz=(maxZ-minZ)*0.5;
    const height=Math.min(11,Math.max(0,maxY-minY));
    const kind=r.placement?.kind??'';
    shadowCount++;

    if(TREE_KINDS.has(kind)){
      // Trees: grounded trunk contact shadow + offset soft canopy ellipse along sun ray.
      const trunkR=Math.max(0.55,Math.min(rx,rz)*0.32);
      paintEllipse(pixels,size,cx,cz,trunkR,trunkR,half,invSpan,84,0.45);
      const canopyH=height*0.52;
      const canopyRx=Math.max(0.9,rx*0.76),canopyRz=Math.max(0.9,rz*0.76);
      paintEllipse(pixels,size,cx+castX*canopyH,cz+castZ*canopyH,canopyRx,canopyRz,half,invSpan,78,0.48);
      continue;
    }

    // Buildings, towers, walls, landmarks, wagons, rocks: conservative inset base + swept shadow along sun ray.
    const isMajor=kind==='building'||kind==='tower'||kind==='landmark';
    const inset=isMajor?0.84:0.78;
    const brx=Math.max(0.45,rx*inset),brz=Math.max(0.45,rz*inset);
    const target=isMajor?46:76;
    const castLen=Math.hypot(castX*height*0.82,castZ*height*0.82);
    const steps=Math.max(2,Math.min(7,Math.ceil(castLen/Math.max(0.9,Math.min(brx,brz)*0.85))+1));
    for(let s=0;s<steps;s++){
      const frac=steps>1?s/(steps-1):0;
      const hStep=height*0.82*frac;
      const taper=1-frac*0.14;
      const tone=Math.round(target+frac*26);
      paintEllipse(pixels,size,cx+castX*hStep,cz+castZ*hStep,brx*taper,brz*taper,half,invSpan,tone,0.28+frac*0.18);
    }
  }

  if(shadowCount>0){
    const scratch=new Uint8Array(size*size);
    boxBlur3(pixels,scratch,size);
    boxBlur3(pixels,scratch,size);
  }
  return {pixels,shadowCount};
}

export function createBakedGroundShadow(scene,{records,terrainSize,sunDirection,size=512}){
  if(!scene||scene.isDisposed)return null;
  const {pixels,shadowCount}=rasterizeBakedGroundShadow({records,terrainSize,sunDirection,size});
  const texture=RawTexture.CreateLuminanceTexture(pixels,size,size,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);
  texture.name='moonforest-baked-ground-shadow';
  texture.wrapU=Texture.CLAMP_ADDRESSMODE;
  texture.wrapV=Texture.CLAMP_ADDRESSMODE;
  texture.anisotropicFilteringLevel=1;
  let disposed=false;
  return {
    texture,pixels,size,terrainSize,shadowCount,
    clearRect(x,z,rx,rz){
      if(disposed||!Number.isFinite(x)||!Number.isFinite(z))return;
      const half=terrainSize*0.5,invSpan=1/terrainSize;
      const padX=Math.max(1.5,rx*1.4),padZ=Math.max(1.5,rz*1.4);
      const x0=Math.max(0,Math.floor(((x-padX)+half)*invSpan*size));
      const x1=Math.min(size-1,Math.ceil(((x+padX)+half)*invSpan*size));
      const z0=Math.max(0,Math.floor(((z-padZ)+half)*invSpan*size));
      const z1=Math.min(size-1,Math.ceil(((z+padZ)+half)*invSpan*size));
      let touched=false;
      for(let py=z0;py<=z1;py++){
        const row=py*size;
        for(let px=x0;px<=x1;px++){
          if(pixels[row+px]<255){pixels[row+px]=255;touched=true;}
        }
      }
      if(touched&&!disposed&&!scene.isDisposed)texture.update(pixels);
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      texture.dispose();
    },
  };
}
