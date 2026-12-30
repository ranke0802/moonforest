import {canvasPicture} from './look/sky-canvas.js';
import {hardwareInstancesForSubMesh,subMeshMaterial} from '../render-variant-state.js';
import {Color4} from '@babylonjs/core/Maths/math.color.js';
import {ObjectRenderer} from '@babylonjs/core/Rendering/objectRenderer.js';
import {wholeHero} from './hero-net.js';

export const PORTRAIT_BACKDROP=new Color4(.095,.135,.128,1);
export const PORTRAIT_PITCH=Math.PI*.475;

// Use the equipped warrior's first idle key for this draw only. Keep the native
// animator paused on its current gait and restore the exact pose before returning.
function standingPose(idle,meshes){
  const tracks=[];
  for(const {target,animation} of idle.targetedAnimations){
    const key=animation.targetProperty,value=animation.getKeys()[0]?.value;
    if(!['position','rotationQuaternion','scaling'].includes(key)||!target[key]?.copyFrom||!value)continue;
    tracks.push({target,key,standing:value.clone(),saved:value.clone()});
  }
  const skeletons=new Set(meshes.map(mesh=>mesh.skeleton).filter(Boolean));
  function sync(){
    for(const mesh of meshes)if(mesh.getTotalVertices?.())mesh.computeWorldMatrix(true);
    for(const skeleton of skeletons)skeleton.prepare(true);
  }
  return {idle,draw(saddle,gear,royalCape,render){
    const offset=saddle.position.clone(),tilt=saddle.rotation.z;
    const hidden=(gear??[]).filter(mesh=>!mesh.isDisposed()&&!mesh.isEnabled(false));
    for(const {target,key,saved} of tracks)saved.copyFrom(target[key]);
    let restoreCape=null;
    try{
      saddle.position.setAll(0);saddle.rotation.z=0;saddle.markAsDirty();
      for(const {target,key,standing} of tracks){
        target[key].copyFrom(standing);target.markAsDirty();
      }
      for(const mesh of hidden)mesh.setEnabled(true);
      sync();
      restoreCape=royalCape?.snapToCurrentPose?.()??null;
      return render();
    }finally{
      for(const mesh of hidden)mesh.setEnabled(false);
      for(const {target,key,saved} of tracks){target[key].copyFrom(saved);target.markAsDirty();}
      saddle.position.copyFrom(offset);saddle.rotation.z=tilt;saddle.markAsDirty();sync();
      restoreCape?.();
    }
  }};
}

// Draw the selected portrait meshes to the paused game's framebuffer without
// advancing the world, its shadows or scene render observers.
export function createCharacterPortrait(scene){
  const engine=scene.getEngine(),renderer=new ObjectRenderer('equipment-portrait',scene);
  renderer.renderParticles=false;renderer.renderSprites=false;
  const observer=scene.onDisposeObservable.addOnce(dispose);
  let disposed=false,standing=null;
  function dispose(){
    if(disposed)return;disposed=true;standing=null;
    scene.onDisposeObservable.remove(observer);renderer.freeRenderingGroups();renderer.dispose();
  }
  function draw(options){
    if(disposed||scene.isDisposed)return false;
    // Chapter 2: a rider's own body stands up for the picture by itself (party/party.js figure).
    if(options.stand)return options.stand(()=>drawModel(options));
    const {standingIdle,actor,meshes}=options,saddle=actor?.metadata?.saddleOffset;
    if(!standingIdle||!saddle)return drawModel(options);
    if(standing?.idle!==standingIdle)standing=standingPose(standingIdle,meshes);
    return standing.draw(saddle,options.ridingEquipment,options.royalCape,()=>drawModel(options));
  }
  // level: seen from no lower than her own height (rika-new/stage.js: a short skirt); seen: told when the camera stands (her black cape is lit from over the shoulder of whoever looks).
  function drawModel({camera,actor,meshes,height,width:breadth=0,canvasRect,frameRect,turn=0,pitch:tilt=PORTRAIT_PITCH,zoom=1,level=false,seen=null}){
    const pitch=level?Math.min(tilt,Math.PI/2):tilt;
    if(disposed||scene.isDisposed||!camera||!actor||!frameRect.height||!frameRect.width||!canvasRect.width||!canvasRect.height)return false;
    const target=camera.target,offset=camera.targetScreenOffset,oldX=offset.x,oldY=offset.y;
    const {alpha,beta,radius}=camera;
    const aim=actor.position.clone();aim.y+=height*(.5+(breadth ? .26 : .43)*(1-1/zoom));
    const halfFov=Math.tan(camera.fov/2);
    // At 1횞 let a long mount turn broadside inside even a portrait viewport.
    // The near end of the horse can be half its length nearer than its centre.
    const projectedHeight=breadth?height*Math.abs(Math.sin(pitch))+breadth*Math.abs(Math.cos(pitch)):height;
    const fit=Math.max(projectedHeight/frameRect.height,breadth/frameRect.width)*canvasRect.height/(2*halfFov*.88);
    const distance=(fit+breadth/2)/zoom;
    const cx=frameRect.left+frameRect.width/2-canvasRect.left-canvasRect.width/2;
    const cy=canvasRect.top+canvasRect.height/2-frameRect.top-frameRect.height/2;
    const width=engine.getRenderWidth(),pixelHeight=engine.getRenderHeight();
    const scissorX=Math.floor((frameRect.left-canvasRect.left)*width/canvasRect.width);
    const scissorY=Math.floor((canvasRect.top+canvasRect.height-frameRect.top-frameRect.height)*pixelHeight/canvasRect.height);
    const pass=engine.currentRenderPassId,oldOutline=scene.getOutlineRenderer?.()?.enabled;
    let init=false,scissor=false,leave=null,drawn=false;
    engine.beginFrame();
    try{
      camera.setTarget(aim,false,true,true);
      camera.alpha=Math.PI/2-actor.rotation.y+turn;camera.beta=pitch;
      camera.radius=Math.max(camera.lowerRadiusLimit??.2,distance);
      const metersPerPixel=2*camera.radius*halfFov/canvasRect.height;
      offset.set(cx*metersPerPixel,cy*metersPerPixel);camera.getViewMatrix(true);seen?.();
      // Use the supplied model's mesh list. A rider, effect or world prop may
      // share its hierarchy but belongs outside this portrait.
      renderer.renderList=(meshes??[]).filter(m=>m.getTotalVertices?.()>0&&m.isEnabled()&&m.isVisible);
      if(!renderer.renderList.length)return false;
      renderer.activeCamera=camera;
      leave=canvasPicture(engine);
      renderer.initRender(width,pixelHeight);init=true;
      engine.currentRenderPassId=renderer.renderPassId;
      // This draw only needs the visible colour pass. A full mesh readiness check also
      // requests shadow-map programs for riding gear and serializes otherwise independent waits.
      let ready=true;
      for(const mesh of renderer.renderList){
        if(!mesh.isReady()){ready=false;continue;}
        for(const sub of mesh.subMeshes??[]){
          const mat=subMeshMaterial(mesh,sub)??scene.defaultMaterial,instances=hardwareInstancesForSubMesh(mesh,sub);
          const compiled=mat._storeEffectOnSubMeshes?mat.isReadyForSubMesh(mesh,sub,instances):mat.isReady(mesh,instances);
          if(!compiled)ready=false;
        }
      }
      if(!ready)return false;
      engine.clear(PORTRAIT_BACKDROP,true,true,true);
      engine.enableScissor(scissorX,scissorY,Math.ceil(frameRect.width*width/canvasRect.width),Math.ceil(frameRect.height*pixelHeight/canvasRect.height));scissor=true;
      wholeHero(scene,()=>renderer.render());
      drawn=true;return true;
    }finally{
      if(scissor)engine.disableScissor();
      if(init)renderer.finishRender();
      leave?.(drawn);
      engine.currentRenderPassId=pass;
      if(oldOutline!==undefined)scene.getOutlineRenderer().enabled=oldOutline;
      camera.setTarget(target,false,true,true);camera.alpha=alpha;camera.beta=beta;camera.radius=radius;
      offset.set(oldX,oldY);scene.setTransformMatrix(camera.getViewMatrix(true),camera.getProjectionMatrix());
      scene.resetCachedMaterial();engine.endFrame();
    }
  }
  return {draw,dispose};
}
