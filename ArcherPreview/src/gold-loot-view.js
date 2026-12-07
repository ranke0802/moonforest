import {Color3,MeshBuilder,StandardMaterial,TransformNode,Vector3} from '@babylonjs/core';
import {createBossPreparation,bossPreparationCancelled} from './boss-preparation.js';
import {createDropContactShadows} from './drop-contact-shadow.js';

// Tiny shared coin geometry; no downloaded texture, dynamic light or shadow map.
export function createGoldLootView(scene,host,{visibleAt=()=>true,contactShadow=false,groundAt=null}={}) {
  const material=new StandardMaterial('loot-gold',scene);
  material.diffuseColor=new Color3(.85,.55,.12);material.emissiveColor=new Color3(.32,.18,.025);material.specularColor=new Color3(.6,.42,.16);
  const template=MeshBuilder.CreateCylinder('gold-coin-template',{diameter:.19,height:.035,tessellation:10},scene);
  template.material=material;template.isVisible=false;template.isPickable=false;
  const shadows=contactShadow?createDropContactShadows(scene):null;
  const records=new Map(),anchor=new Vector3();
  // The prepared coin stays (disabled) for the view's life: Babylon 9.31 counts
  // an effect's users and drops it with its last mesh. Disposing the probe
  // after preparing released the shader again, and the first real drop built
  // it in its own frame (25-106 ms frames at a kill on a phone, 2026-11-20).
  let disposed=false,preparing=null,activePreparation=null,keeper=null;
  // sync(): the stamp of the current call and its per-pile step (made once per view).
  let syncStamp=0;const dropUnlisted=(record,id)=>{if(record.listed!==syncStamp){remove(record);records.delete(id);}};
  const preparationState={status:'idle',runs:0,checks:0,geometryBindings:0,lastDurationMs:null,error:null};
  function remove(record){record.shadow?.dispose(false,false);record.root.dispose(false,false);record.label.remove();}
  function coin(name,parent,index){
    const mesh=template.clone(name,parent);mesh.isVisible=true;
    mesh.position.set((index-1)*.07,index*.025,Math.sin(index*2)*.06);mesh.rotation.set(index===2?.3:0,index*1.1,0);
    return mesh;
  }
  const view={
    prepare({preparation,frame,now,timeoutMs=45000}={}){
      if(disposed||scene.isDisposed)return Promise.reject(bossPreparationCancelled());
      if(preparing)return preparing;
      const clock=now??(()=>performance.now()),started=clock();
      preparationState.status='preparing';preparationState.runs++;preparationState.error=null;
      const job=activePreparation=preparation??createBossPreparation({label:'gold',frame,now,timeoutMs,isCurrent:()=>!disposed&&!scene.isDisposed});
      preparing=(async()=>{
        // Use a real visible-coin clone, disabled only from scene traversal. The
        // hidden template's visibility is not the first drop's material variant.
        const probe=keeper&&!keeper.isDisposed()?keeper:coin('gold-coin-preparation',null,0);probe.setEnabled(false);let kept=false;
        const check=()=>{if(disposed||scene.isDisposed)throw bossPreparationCancelled();job.check();};
        try{
          probe.computeWorldMatrix(true);await job.nextFrame();
          for(;;){
            check();let ready=true;
            const everyCall=material.checkReadyOnEveryCall,hotSwap=material.allowShaderHotSwapping;
            try{
              // Unlike forceCompilationAsync's private retry timer, this exact
              // submesh poll has cancellation and a bounded preparation deadline.
              material.checkReadyOnEveryCall=true;material.allowShaderHotSwapping=false;
              for(const sub of probe.subMeshes){
                preparationState.checks++;
                if(!material.isReadyForSubMesh(probe,sub,false)){
                  ready=false;const effect=sub.effect;
                  if(effect?.getCompilationError?.()&&effect.allFallbacksProcessed?.())throw new Error('골드 표시 셰이더를 준비하지 못했습니다.');
                }
              }
            }finally{material.checkReadyOnEveryCall=everyCall;material.allowShaderHotSwapping=hotSwap;}
            if(ready){
              check();
              // Babylon 9.31 binds the shared vertex/index buffers and caches its
              // effect's vertex-array layout here. No mesh or scene is drawn.
              for(const sub of probe.subMeshes){probe._bind(sub,sub.effect,material.fillMode,false);preparationState.geometryBindings++;}
              if(shadows)await shadows.prepare();
              check();preparationState.status='ready';kept=true;keeper=probe;
              return;
            }
            await job.sleep(16);
          }
        }finally{if(!kept){probe.dispose(false,false);if(keeper===probe)keeper=null;}}
      })().catch(error=>{if(!disposed)preparationState.status='failed';preparationState.error={name:error.name,message:error.message};throw error;})
        .finally(()=>{preparationState.lastDurationMs=Math.max(0,clock()-started);preparing=null;activePreparation=null;});
      return preparing;
    },
    inspect(){return {...preparationState,error:preparationState.error?{...preparationState.error}:null};},
    sync(drops){
      if(disposed||scene.isDisposed)return;
      // Every frame: piles of listed drops carry this sync's stamp; the others go as before (was a new Set,
      // an id array and a [id,record] array per pile per frame).
      const stamp=++syncStamp;for(let i=0;i<drops.length;i++){const listed=records.get(drops[i].id);if(listed)listed.listed=stamp;}
      records.forEach(dropUnlisted);
      for(const drop of drops){
        let record=records.get(drop.id);
        if(!record){
          const root=new TransformNode(`gold-pile-${drop.id}`,scene);
          for(let i=0;i<3;i++)coin(`gold-${drop.id}-${i}`,root,i);
          const label=document.createElement('span');label.className='gold-drop-label';host.append(label);
          const shadow=shadows?.spawn(`gold-drop-shadow-${drop.id}`)??null;
          record={root,shadow,label,drop,settled:false,magnetActive:false};records.set(drop.id,record);
        }
        record.drop=drop;
        const visible=visibleAt(drop.position);
        record.root.setEnabled(visible);
        // The label text is rebuilt only when the amount changed (the same text as before).
        if(record.labelText===undefined||record.labelAmount!==drop.amount){record.labelAmount=drop.amount;record.labelText=`${drop.amount} G`;}
        const label=record.labelText;if(record.label.textContent!==label)record.label.textContent=label;
        if(!record.settled){const t=Math.min(1,drop.age/.6),origin=drop.origin??drop.position,travel=1-(1-t)*(1-t),bounce=!drop.origin?Math.sin(t*Math.PI)*.38:t<.72?Math.sin(Math.PI*t/.72)*.38:Math.sin(Math.PI*(t-.72)/.28)*.075;record.root.position.set(origin.x+(drop.position.x-origin.x)*travel,origin.y+(drop.position.y-origin.y)*travel+bounce,origin.z+(drop.position.z-origin.z)*travel);if(t===1){record.settled=true;record.root.freezeWorldMatrix();for(const mesh of record.root.getChildMeshes())mesh.freezeWorldMatrix();}}
        else if(drop._magnet){
          if(!record.magnetActive){record.root.unfreezeWorldMatrix();for(const mesh of record.root.getChildMeshes())mesh.unfreezeWorldMatrix();record.magnetActive=true;}
          const gy=groundAt?.(drop.position.x,drop.position.z)??(drop.position.y-.04);
          record.root.position.set(drop.position.x,gy+.34,drop.position.z);
          record.root.rotation.y+=.18;
        }
        if(record.shadow){
          const px=record.root.position.x,pz=record.root.position.z;
          const gy=groundAt?.(px,pz)??((drop.position.y??.04)-.04);
          shadows.place(record.shadow,px,gy,pz,.28,.28,0,Math.max(0,record.root.position.y-gy));
          record.shadow.setEnabled(visible);
        }
      }
    },
    project(projection){for(const {root,shadow,label} of records.values()){anchor.copyFrom(root.position);anchor.y+=.22;const p=projection.project(anchor),visible=visibleAt(root.position);root.setEnabled(visible);shadow?.setEnabled(visible);label.hidden=!p.visible||!visible;label.style.transform=`translate3d(${p.x}px,${p.y}px,0) translate(-50%,-100%)`;}},
    clear(){for(const record of records.values())remove(record);records.clear();},
    dispose(){if(disposed)return;disposed=true;preparationState.status='disposed';activePreparation?.cancel();scene.onDisposeObservable.remove(disposeObserver);this.clear();shadows?.dispose();keeper?.dispose(false,false);keeper=null;template.dispose();material.dispose();},
  };
  const disposeObserver=scene.onDisposeObservable.addOnce(()=>view.dispose());
  return view;
}
