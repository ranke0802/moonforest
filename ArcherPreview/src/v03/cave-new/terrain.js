// The ground of the new cave as the height field the whole game stands on (terrain.js), and which of its cells are drawn: only the floor. Its rim lies under the lip of the rock
// (rock.js raises the stone a hand there), so no edge of a cell is ever seen.
import {TerrainHeightField} from '../../terrain.js';
import {fields,growFields,at} from './fields.js';
import {groundAt} from './rock.js';
import {stairMesh,underStair} from './stair.js';
const SIZE=160,CELLS=256,smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function caveGroundHeight(x,z){
 const g=fields(),height=at(g.height,x,z),floor=at(g.floor,x,z);if(floor<1)return groundAt(x,z,height);
 // off the floor: down to the bed of the lake where it is open, up where it is stone
 const air=at(g.air,x,z);return air<0?height+(at(g.low,x,z)-height)*smooth(1,2,floor):height+3*smooth(0,1.5,air);
}
const FIELD=Object.freeze({size:SIZE,subdivisions:CELLS,height:caveGroundHeight});
export const createNewCaveTerrain=()=>{fields();return new TerrainHeightField(FIELD);};
createNewCaveTerrain.sliced=function*(){yield* growFields();return yield* TerrainHeightField.rows(FIELD);};
/** Is this cell of the ground (column, row of the height field) part of the drawn floor? */
export function drawnCell(col,row){
 const g=fields(),s=SIZE/CELLS,x=col*s-SIZE/2,z=SIZE/2-row*s;if(underStair(x+s/2,z-s/2))return false;let least=1e9;for(const [u,v] of [[0,0],[s,0],[0,-s],[s,-s],[s/2,-s/2]])least=Math.min(least,at(g.floor,x+u,z+v));return least<-.45;
}
/** The drawn floor by itself: positions, normals, indices of the triangles of the height field (same diagonal: feet stand on what is seen), and the steps of the moonlight stair (stair.js) in its
    place. shade: how open each point of a step is (dark where one stands on the next). */
export function floorMesh(terrain){
 const n=terrain.subdivisions,w=n+1,map=new Int32Array(w*w).fill(-1),pos=[],nor=[],idx=[],H=terrain.heights,s=terrain.step;
 // (at the rim of the cliff the field falls to the bed of the lake: a corner there leans only as its neighbours on the floor say, or the moss ends in straight lines) (rows run toward -z)
 const lies=(c,r)=>at(fields().floor,c*s-terrain.half,terrain.half-r*s)<.5,slope=(c,r)=>{const own=H[r*w+c],h=(i,j)=>i>=0&&j>=0&&i<=n&&j<=n&&lies(i,j)?H[j*w+i]:own;const nx=(h(c-1,r)-h(c+1,r))/(2*s),nz=(h(c,r+1)-h(c,r-1))/(2*s),k=1/Math.sqrt(nx*nx+1+nz*nz);return [nx*k,k,nz*k];};
 const vertex=(c,r)=>{const k=r*w+c;if(map[k]<0){map[k]=pos.length/3;pos.push(c*s-terrain.half,H[k],terrain.half-r*s);const a=slope(c,r);nor.push(a[0],a[1],a[2]);}return map[k];};
 for(let r=0;r<n;r++)for(let c=0;c<n;c++){if(!drawnCell(c,r))continue;const a=vertex(c,r),b=vertex(c+1,r),d=vertex(c,r+1),e=vertex(c+1,r+1);idx.push(a,e,b,a,d,e);}
 const plain=pos.length/3,stair=stairMesh(terrain),shade=new Float32Array(plain+stair.shade.length).fill(1);for(const v of stair.positions)pos.push(v);for(const v of stair.normals)nor.push(v);for(const i of stair.indices)idx.push(i+plain);shade.set(stair.shade,plain);
 return {positions:Float32Array.from(pos),normals:Float32Array.from(nor),indices:Uint32Array.from(idx),shade,/* from this point on they are steps */steps:plain};
}
