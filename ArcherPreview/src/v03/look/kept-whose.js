// Whose is it? (0.4, 2026-12-30) The kept land (kept-land.js) takes for land whatever has no bones and stands where it stood. What somebody wears can say that it stands although he goes: the fur and the brooch of a cape lie in the middle of the map
// and are carried to her by the numbers of their own shader (rika-new/page/src/fur-cape/), a sword is drawn towards the eye by some more (rika-new/arm-over.js). So whatever is somebody's is never land, whatever it says of itself:
//  - it has bones, or something above it, however far up, has them or is a joint of somebody's bones,
//  - it hangs beside somebody, on the node that carries his joints (a saddle, on the horse's own node),
//  - it, or something above it, bears the mark of the played one, of a beast or a foe (character-style.js, character-outlines.js; who makes a thing for one of them gives it himself).
// People's own mark, 'npc' (npc-look.js), says less: the cherry trees, the inn's sign, the watch's bell and rack bear it too, painted as people are and nobody's. With it alone a thing is somebody's only when it is moved by the numbers of its own shader
// (kept-land.js asks that of everything).
// Pure looking: nothing is kept but which nodes are joints, and that weakly. Asked once a mesh, and again when it hangs on something else, is marked or painted anew.

// scene: the joints of all who are in it (joints) and the nodes that carry them (above); many, last: for which list of bones that holds.
const known=new WeakMap();
function bonesOf(scene){
 const all=scene.skeletons,extra=scene._detachedSkeletons,extraSize=extra?.size??0,last=all.length?all[all.length-1].uniqueId:-1;let k=known.get(scene);if(k!==undefined&&k.many===all.length&&k.last===last&&k.extra===extraSize)return k;
 known.set(scene,k={many:all.length,last,extra:extraSize,joints:new WeakSet(),above:new WeakSet()});
 const addSkel=sk=>{for(const bone of sk.bones){const joint=bone.getTransformNode();if(!joint)continue;k.joints.add(joint);for(let n=joint.parent;n&&!k.above.has(n)&&!k.joints.has(n);n=n.parent)k.above.add(n);}};
 for(const sk of all)addSkel(sk);
 if(extra)for(const sk of extra)addSkel(sk);
 return k;
}
/** Does this one bear the mark of the played one, of a beast or a foe? */
export const marked=node=>{const mark=node.metadata?.characterStyleGroup;return mark!==undefined&&mark!=='npc';};
/** Is this somebody's: a body, or anything he wears, holds or carries? */
export function somebodys(mesh){
 for(let n=mesh;n;n=n.parent)if(n.skeleton||marked(n)||n.metadata?.hangsOn)return true;
 if(!mesh.parent)return false;const {joints,above}=bonesOf(mesh.getScene());for(let n=mesh.parent;n;n=n.parent)if(joints.has(n)||above.has(n))return true;return false;
}
