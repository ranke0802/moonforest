// The trees of the great plains as the new look plants them (look/trees-part.js survey, settle), as things a lens can meet (lens-things.js): stem and crown of each.
import {readFileSync} from 'node:fs';
import {readLibrary} from '../../src/v03/look/trees-library.js';
import {OLD,acrossTheBorder,makeRoom,plant,spotsOf} from '../../src/v03/look/trees-place.js';
import {cherryPlaces} from '../../src/v03/cherry-layout.js';
import {settlementPlacements} from '../../src/v03/settlement-scenery.js';
import {mapTerrainFactory} from '../../src/map-terrain-factory.js';
import {treeThing} from '../../src/v03/lens-things.js';
import plainsList from '../../src/generated/great-plains-placements.js';
const read=name=>readFileSync(new URL(name,import.meta.url));
export async function plainsTrees(){
 const placements=settlementPlacements('great-plains',plainsList),land=mapTerrainFactory('great-plains',true)(),own=JSON.parse(read('../../public/authored/maps/great-plains.r220.json')),library=await readLibrary(read('../../src/v03/look/files/trees.bin')),list=[];
 for(const p of placements)if(OLD[p.asset])list.push({id:p.id,asset:p.asset,x:p.x,z:p.z,scale:p.scale??1,yaw:p.yaw??0,collider:p.foot??p.colliderRadius,n:p.n,y:(p.elevation??land.heightAt(p.x,p.z))-.03,villageBoundary:p.villageBoundary===true,villagePlainsOutskirts:p.villagePlainsOutskirts===true,sourcePlacementId:p.sourcePlacementId});
 for(const p of cherryPlaces(placements))list.push({...p,asset:'cherry',y:land.heightAt(p.x,p.z)-.05});acrossTheBorder(list,'great-plains');
 for(const row of own.instances)if(OLD[row.assetId]){const [x,,z]=row.transform.position;list.push({id:row.instanceId,asset:row.assetId,x,z,scale:row.transform.scale,yaw:0,y:land.heightAt(x,z)});}
 makeRoom(list,placements.map(placement=>({placement})));const rows=plant(list,library,'great-plains').filter(t=>t.kind!=='fern'&&t.kind!=='log'),spots=spotsOf(rows,list,library);
 return {placements,land,rows,spots,trees:rows.map((t,i)=>Object.assign(treeThing(list[t.place].id,spots,i*8),{kind:t.kind}))};
}
