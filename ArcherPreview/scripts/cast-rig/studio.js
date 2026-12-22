window.__studio=async(o)=>{
 const V=moonforestV03,w=moonforestQA.world,sc=w.scene,e=moonforestQA.engine,Z=ms=>new Promise(r=>setTimeout(r,ms));
 if(!V.party.members.includes('joachim')||!V.party.members.includes('elena')){__hs(4);if(window.__loopOff){e.runRenderLoop(window.__loopFn);window.__loopOff=0;}V.party.set({members:['elena','joachim']});for(let i=0;i<200&&!V.party.ready;i++)await Z(500);}
 const b=V.party.body(o.who),root=b.record.encounter.actor;
 if(!window.__loopOff){window.__loopFn=e.activeRenderLoops?.[0];e.stopRenderLoop();window.__loopOff=1;}__hs(o.hs??1);
 if(!window.__cam){const C=sc.activeCamera.constructor;window.__cam=sc.activeCamera.clone?.('studio')??null;}
 const own=new Set(root.getChildMeshes());const hidden=[];
 for(const m of sc.meshes){if(!own.has(m)&&m.isEnabled(false)&&m.isVisible){m.isVisible=false;hidden.push(m);}}
 const V3=root.position.constructor,save={p:root.position.clone(),q:root.rotationQuaternion?.clone(),en:root.isEnabled(false)};
 root.setEnabled(true);for(let p=root.parent;p;p=p.parent)p.setEnabled(true);
 const par=root.parent;root.parent=null;root.position.copyFromFloats(0,0,0);const yaw=(o.yaw??0)*Math.PI/180;root.rotationQuaternion.copyFromFloats(0,Math.sin(yaw/2),0,Math.cos(yaw/2));
 b.record.sampler.sample([{clipId:o.clip??'Idle_Stand',time:o.time??0,weight:1}],0);root.computeWorldMatrix(true);
 const cam=sc.activeCamera,cs={p:cam.globalPosition.clone(),fov:cam.fov,minZ:cam.minZ,maxZ:cam.maxZ,vm:cam.getViewMatrix,parent:cam.parent};
 const pp=sc.postProcessesEnabled;const fog=sc.fogMode;sc.fogMode=0;const cc=sc.clearColor.clone();if(o.bg)sc.clearColor.copyFromFloats(...o.bg,1);
 // a long lens: nearly the sheet's flat view
 const dist=o.dist??8,H=o.span??1.8,cy=o.y??.83,M=cam.getViewMatrix().constructor;
 const eye=new V3(o.dx??0,cy+(o.up??0),dist),at=new V3(o.dx??0,cy,0),view=M.LookAtRH(eye,at,new V3(0,1,0));
 const fr=cam.fov;cam.fov=2*Math.atan(H/2/dist);cam.minZ=.5;cam.maxZ=60;
 const old=cam.getViewMatrix.bind(cam);cam.getViewMatrix=()=>view;cam._computedViewMatrix=view;cam._globalPosition?.copyFrom(eye);const gp=Object.getOwnPropertyDescriptor(cam,'globalPosition');
 cam.freezeProjectionMatrix?.(M.PerspectiveFovRH(cam.fov,e.getAspectRatio(cam),cam.minZ,cam.maxZ,e.isNDCHalfZRange));
 const obs=[sc.onBeforeRenderObservable,sc.onAfterRenderObservable,sc.onBeforeCameraRenderObservable,sc.onBeforeAnimationsObservable].map(x=>[x,x._observers]);for(const [x] of obs)x._observers=[];const comp=[];if(!o.pp){sc.postProcessesEnabled=false;}
 for(let i=0;i<(o.frames??2);i++){sc.render(false,true);b.record.cloth?.arms?.update(9);}
 const c=e.getRenderingCanvas();const url=await new Promise(r=>{sc.render(false,true);r(c.toDataURL('image/jpeg',.93));});
 window.__dbg={en:root.isEnabled(),p:root.getAbsolutePosition().asArray(),act:sc.getActiveMeshes().length,names:sc.getActiveMeshes().data.slice(0,sc.getActiveMeshes().length).map(m=>m.name).slice(0,12),head:root.getChildMeshes().find(m=>m.getTotalVertices())?.getBoundingInfo().boundingBox.centerWorld.asArray(),view:cam.getViewMatrix().asArray().map(v=>+v.toFixed(2)),used:sc.getViewMatrix().asArray().map(v=>+v.toFixed(2)),proj:sc.getProjectionMatrix().asArray().map(v=>+v.toFixed(3))};
 for(const [x,l] of obs)x._observers=l;cam.unfreezeProjectionMatrix?.();delete cam.getViewMatrix;cam.fov=cs.fov;cam.minZ=cs.minZ;cam.maxZ=cs.maxZ;sc.postProcessesEnabled=pp;sc.fogMode=fog;sc.clearColor.copyFrom(cc);
 for(const m of hidden)m.isVisible=true;root.parent=par;root.position.copyFrom(save.p);if(save.q)root.rotationQuaternion.copyFrom(save.q);root.setEnabled(save.en);
 return url;
};1
