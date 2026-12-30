// Somebody always stands in the list of those who cast a shadow (2026-12-30).
// The engine leaves the shadows out of a material's program as long as that list is empty (materialHelper.functions.js PrepareDefinesForLight), and it is empty until the map stands and the heroine is there. So whatever was prepared while the files came was
// prepared without shadows, and prepared again with them at the end of the load: sixteen programs of trees and houses, about 60 ms each on the S23, that nobody ever saw. The ground had the same fault (v03/look/ground-cover.js askGround).
// Who stands here is never drawn: he is switched off, has no shape and is out of everybody's reach (scene-lighting.js installShadowCasterCulling passes over him).
// Lifetime: the scene's. A list that somebody has emptied is given him again with the next map (world.js replaceWorldMap).
import {Mesh} from '@babylonjs/core';

export const STAND_IN='shadow-list-stand-in',AWAY=-1e5;
const standing=new WeakMap();
export function standInForShadows(shadows,scene){
 const list=shadows?.getShadowMap?.()?.renderList;if(!list)return null;
 let one=standing.get(scene);if(!one||one.isDisposed()){one=new Mesh(STAND_IN,scene);one.isPickable=false;one.position.y=AWAY;one.computeWorldMatrix(true);one.freezeWorldMatrix();one.setEnabled(false);standing.set(scene,one);}
 if(!list.includes(one))list.push(one);return one;
}
