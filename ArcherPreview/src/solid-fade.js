// A body that comes or goes slowly is seen as it stands there, only thinner (user 2026-12-29: the wolf of the title showed its inside, "골격 구조가 다
// 노출되면서", until the last moment). Babylon draws a see-through mesh without depth, so every layer of it, the far side, the inside of the mouth, the
// legs behind, shone through the next. Here the depth of all such bodies is laid down first, all their parts together, and then each pixel gets one coat of paint:
// that of the nearest surface.
// Only what would be solid at full visibility counts: leaves, light and glass stay as they are. One draw more for each part, and only while it fades. The very
// program and matrices of the paint are used for the depth, so both agree to the bit. The very program: a material that is asked while the engine says "no colour" turns
// itself into one that writes black, and stays so for the paint (every dying goblin was a black shape on 2026-12-29). So the engine does not say it.
const alone=new WeakSet();
// Parts without a skeleton that belong to a body (a goblin's club, a saddle).
export function fadeAsBody(meshes){for(const mesh of meshes??[])alone.add(mesh);}
export function fadesSolid(mesh,material){
  if(!(mesh.visibility<1&&mesh.visibility>0)||!mesh.skeleton&&!alone.has(mesh)||mesh.metadata?.moonforestOutline===true)return false;
  return !!material&&material.alpha===1&&!mesh.hasVertexAlpha&&material.disableDepthWrite!==true&&material.needDepthPrePass!==true&&!material.needAlphaBlending();
}
export function installSolidFade(scene){
  const engine=scene.getEngine();
  const writes=()=>true;
  function depthFirst(){
    const runners=scene.metadata?.beforeTransparentRunners;
    if(runners?.length)for(let i=0;i<runners.length;i++)runners[i](this.index);
    const list=this._transparentSubMeshes;let begun=false;
    for(let i=0;i<list.length;i++){
      const part=list.data[i];if(!fadesSolid(part.getMesh(),part.getMaterial()))continue;
      if(!begun){begun=true;engine.setColorWrite(false);engine.getColorWrite=writes;engine.setAlphaMode(0);}
      part.render(false);
    }
    if(begun){delete engine.getColorWrite;engine.setColorWrite(true);}
  }
  // The groups are made as they are first needed; each asks this before its see-through part.
  const observer=scene.onBeforeDrawPhaseObservable.add(()=>{
    const groups=scene._renderingManager?._renderingGroups;if(!groups)return;
    for(let i=0;i<groups.length;i++){const group=groups[i];if(group&&group.onBeforeTransparentRendering!==depthFirst)group.onBeforeTransparentRendering=depthFirst;}
  });
  return {dispose(){scene.onBeforeDrawPhaseObservable.remove(observer);for(const group of scene._renderingManager?._renderingGroups??[])if(group?.onBeforeTransparentRendering===depthFirst)group.onBeforeTransparentRendering=undefined;}};
}
