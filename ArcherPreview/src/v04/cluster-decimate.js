// Vertex-clustering decimation for small scenery seen from far away (0.4).
// Pure arrays in, arrays out: no engine. Vertices are snapped to a coarse 3D
// grid; each occupied cell keeps the vertex farthest from the mesh centre (so
// the outline does not shrink) with all of its attributes; triangles that
// collapse or repeat are dropped. Thin parts (grass blades) fall away, the
// mass and colour stay — which is all a 20-pixel tuft shows.
// A tree also stands on something: with 7 cells over 9 m the round oak's trunk fell into one cell at its foot and was
// drawn as a needle (1.6 m wide became 0 to .4 m in the lowest 1.3 m), so far crowns hung in the air like floating
// bushes. `stem` {below, finer}: under that share of the height the cells are `finer` times smaller sideways.

import {fastOn} from '../fast-switch.js';

const counted=fastOn('levels');
export function clusterDecimate({positions,indices,attributes={}},cells,{stem=null}={}){
 const count=positions.length/3,n=Math.max(1,Math.floor(cells));
 let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
 for(let i=0;i<count;i++){const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;if(z<minZ)minZ=z;if(z>maxZ)maxZ=z;}
 const size=Math.max(maxX-minX,maxY-minY,maxZ-minZ,1e-6)/n,cx=(minX+maxX)/2,cy=(minY+maxY)/2,cz=(minZ+maxZ)/2;
 const cellOf=new Int32Array(count),best=new Map();
 const finer=stem?Math.max(1,Math.floor(stem.finer)):1,stemTop=stem?minY+(maxY-minY)*stem.below:-Infinity,thin=size/finer,across=n*finer;
 for(let i=0;i<count;i++){
  const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
  const low=y<stemTop,row=Math.min(n-1,Math.floor((y-minY)/size)),wide=low?thin:size,last=low?across-1:n-1;
  const key=Math.min(last,Math.floor((x-minX)/wide))+1024*(row+(low?512:0)+1024*Math.min(last,Math.floor((z-minZ)/wide)));
  cellOf[i]=key;const reach=(x-cx)**2+(y-cy)**2+(z-cz)**2,old=best.get(key);
  if(!old||reach>old.reach)best.set(key,{vertex:i,reach,slot:-1});
 }
 // Output is unwelded: three vertices per triangle. Texture coordinates are
 // taken from ONE source vertex for the whole triangle — baked atlases are
 // made of small islands, and interpolating between islands samples the dark
 // gaps between them (a decimated bush turned almost black).
 const triangles=[],seen=new Set();
 for(let i=0;i<indices.length;i+=3){
  const a=best.get(cellOf[indices[i]]),b=best.get(cellOf[indices[i+1]]),c=best.get(cellOf[indices[i+2]]);
  if(a===b||b===c||a===c)continue;
  const s=[a.vertex,b.vertex,c.vertex].sort((p,q)=>p-q),key=s[0]+'/'+s[1]+'/'+s[2];
  if(seen.has(key))continue;seen.add(key);triangles.push(a.vertex,b.vertex,c.vertex);
 }
 const count3=triangles.length,outPositions=new Float32Array(count3*3),outIndices=new Array(count3);
 for(let i=0;i<count3;i++){const v=triangles[i];outPositions[i*3]=positions[v*3];outPositions[i*3+1]=positions[v*3+1];outPositions[i*3+2]=positions[v*3+2];outIndices[i]=i;}
 const outAttributes={};
 for(const [name,{data,size:width}] of Object.entries(attributes)){
  const out=new Float32Array(count3*width),flat=/^uv\d*$/.test(name);
  for(let i=0;i<count3;i++){const v=triangles[flat?i-i%3:i];for(let k=0;k<width;k++)out[i*width+k]=data[v*width+k];}
  outAttributes[name]={data:out,size:width};
 }
 return {positions:outPositions,indices:outIndices,attributes:outAttributes,triangles:count3/3};
}

// The finest grid (2…maxCells per axis) whose result stays within the budget.
// Every grid was built whole to be counted (2026-12-30: a fifth to a third of a second of every map load). Now a grid is only counted, on
// tables that are made once for a shape, and the chosen one is built from them. The answer is the same to the last bit
// (tests/v04-far-levels.test.js holds it against the plain way). ?fast-levels=0: the plain way.
export function decimateToBudget(geometry,maxTriangles,{maxCells=14,stem=null}={}){
 if(!counted){let plain=null;for(let cells=2;cells<=maxCells;cells++){const result=clusterDecimate(geometry,cells,{stem});if(result.triangles>maxTriangles)break;if(result.triangles>0)plain={...result,cells};}return plain;}
 const grids=gridsOf(geometry,maxCells,stem);let chosen=0;
 for(let cells=2;cells<=maxCells;cells++){
  const triangles=grids.count(cells,maxTriangles);
  if(triangles>maxTriangles)break;
  if(triangles>0)chosen=cells;
 }
 return chosen?{...grids.build(chosen),cells:chosen}:null;
}
// Two levels are asked for one after the other from the same shape: the tables of the last one are kept while it is in use.
const lately=new WeakMap();
function gridsOf(geometry,maxCells,stem){
 const known=lately.get(geometry);if(known&&known.maxCells===maxCells&&known.stem===stem&&known.positions===geometry.positions&&known.indices===geometry.indices)return known.grids;
 const grids=makeGrids(geometry,maxCells,stem);lately.set(geometry,{maxCells,stem,positions:geometry.positions,indices:geometry.indices,grids});return grids;
}
function makeGrids({positions,indices,attributes={}},maxCells,stem){
 const count=positions.length/3,corners=indices.length,most=Math.max(1,Math.floor(maxCells));
 let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
 for(let i=0;i<count;i++){const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;if(z<minZ)minZ=z;if(z>maxZ)maxZ=z;}
 const extent=Math.max(maxX-minX,maxY-minY,maxZ-minZ,1e-6),cx=(minX+maxX)/2,cy=(minY+maxY)/2,cz=(minZ+maxZ)/2;
 const finer=stem?Math.max(1,Math.floor(stem.finer)):1,stemTop=stem?minY+(maxY-minY)*stem.below:-Infinity,side=most*finer;
 const cellOf=new Int32Array(count);
 // A triangle is the three cells it joins (a cell keeps one vertex): seen before or not, in an open table.
 let size=1024;while(size<corners)size*=2;const mask=size-1,ka=new Int32Array(size),kb=new Int32Array(size),kc=new Int32Array(size),turnOf=new Int32Array(size);let turn=0;
 const place=cells=>{
  const n=Math.max(1,Math.floor(cells)),wideCell=extent/n,thin=wideCell/finer,across=n*finer;turn++;
  for(let i=0;i<count;i++){
   const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2],low=y<stemTop,wide=low?thin:wideCell,last=low?across-1:n-1;
   const row=Math.min(n-1,Math.floor((y-minY)/wideCell)),column=Math.min(last,Math.floor((x-minX)/wide)),depth=Math.min(last,Math.floor((z-minZ)/wide));
   cellOf[i]=column+side*(row+(low?most:0)+2*most*depth);
  }
 };
 // True the first time these three cells are joined.
 const fresh=(a,b,c)=>{
  let t;if(a>b){t=a;a=b;b=t;}if(b>c){t=b;b=c;c=t;}if(a>b){t=a;a=b;b=t;}
  let at=(Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791))&mask;
  while(turnOf[at]===turn){if(ka[at]===a&&kb[at]===b&&kc[at]===c)return false;at=(at+1)&mask;}
  turnOf[at]=turn;ka[at]=a;kb[at]=b;kc[at]=c;return true;
 };
 return {
  /** How many triangles clusterDecimate leaves; counting ends at the first one above `stop`. */
  count(cells,stop=Infinity){
   place(cells);let triangles=0;
   for(let i=0;i<corners;i+=3){const a=cellOf[indices[i]],b=cellOf[indices[i+1]],c=cellOf[indices[i+2]];if(a!==b&&b!==c&&a!==c&&fresh(a,b,c)&&++triangles>stop)break;}
   return triangles;
  },
  /** What clusterDecimate gives for this grid. */
  build(cells){
   place(cells);
   const cellCount=side*2*most*side,best=new Int32Array(cellCount).fill(-1),reaches=new Float64Array(cellCount);
   for(let i=0;i<count;i++){const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2],reach=(x-cx)**2+(y-cy)**2+(z-cz)**2,at=cellOf[i];if(best[at]<0||reach>reaches[at]){best[at]=i;reaches[at]=reach;}}
   const corner=[];
   for(let i=0;i<corners;i+=3){const a=cellOf[indices[i]],b=cellOf[indices[i+1]],c=cellOf[indices[i+2]];if(a!==b&&b!==c&&a!==c&&fresh(a,b,c))corner.push(best[a],best[b],best[c]);}
   const total=corner.length,outPositions=new Float32Array(total*3),outIndices=new Array(total),outAttributes={};
   for(let i=0;i<total;i++){const v=corner[i];outPositions[i*3]=positions[v*3];outPositions[i*3+1]=positions[v*3+1];outPositions[i*3+2]=positions[v*3+2];outIndices[i]=i;}
   for(const [name,{data,size:width}] of Object.entries(attributes)){
    const out=new Float32Array(total*width),flat=/^uv\d*$/.test(name);
    for(let i=0;i<total;i++){const v=corner[flat?i-i%3:i];for(let k=0;k<width;k++)out[i*width+k]=data[v*width+k];}
    outAttributes[name]={data:out,size:width};
   }
   return {positions:outPositions,indices:outIndices,attributes:outAttributes,triangles:total/3};
  },
 };
}
