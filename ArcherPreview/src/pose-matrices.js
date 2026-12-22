export function orderPoseNodes(nodes){
  const candidates=new Set(nodes),visited=new Set(),ordered=[];
  function visit(node){if(!candidates.has(node)||visited.has(node))return;visited.add(node);visit(node.parent);ordered.push(node);}
  for(const node of nodes)visit(node);
  return ordered;
}
// Root correction occurs within the same Babylon render ID. Invalidate each bone
// once in parent order; force=true recursively recomputes every ancestor per bone.
export function refreshPoseMatrices(nodes){for(const node of nodes){node.markAsDirty();node.computeWorldMatrix();}}

// Refresh a single imported branch after its external anchor was updated.
// Forcing the leaf recursively recomputes the same anchor and ancestors again.
export function refreshPoseBranch(node,anchor){
  const branch=[];
  for(let current=node;current&&current!==anchor;current=current.parent)branch.push(current);
  for(let i=branch.length-1;i>=0;i--){branch[i].markAsDirty();branch[i].computeWorldMatrix();}
}

// A line of joints for a solver that reads and turns them many times in one frame (2026-12-23). A forced
// computeWorldMatrix() builds the joint and every ancestor again on each call; a two-handed sword guard built 2,586
// matrices a pose that way, a told scene 1,300. freshen() brings `top` and the joints up to date once, parents first.
// From then on a plain computeWorldMatrix() is right as long as every turn is followed by markAsDirty() on its joint: only
// what hangs from it is built again, when it is read. whole: every joint does hang from `top` (else keep the forced walk).
export function createJointLine(top,joints){
  const line=[],known=new Set([top]);let whole=!!top;
  for(const joint of joints){
    const way=[];let node=joint;while(node&&!known.has(node)){way.unshift(node);node=node.parent;}
    if(joint&&!node)whole=false;else for(const one of way){known.add(one);line.push(one);}
  }
  // Marked and built one by one, from the top: a joint somebody else had marked keeps no clean child below it.
  function branch(node){if(!node?.computeWorldMatrix||known.has(node))return;branch(node.parent);node.markAsDirty();node.computeWorldMatrix();}
  return {
    whole,joints:line,
    freshen(){top.computeWorldMatrix(true);top.markAsDirty();top.computeWorldMatrix();for(let i=0;i<line.length;i++){const joint=line[i];joint.markAsDirty();joint.computeWorldMatrix();}},
    // Something carried by one of them whose parent changes (a sword in the hand or in its sheath).
    branch,
  };
}
