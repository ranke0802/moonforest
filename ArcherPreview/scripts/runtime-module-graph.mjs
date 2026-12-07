import path from 'node:path';

// Vite/Rollup reports both static and lazy chunk references by output filename.
// Validate them before publishing, and require the KTX loader in the initial
// graph of every entry that contains the village KTX initialization module.
export function verifyRuntimeModuleGraph(output){
  const chunks=new Map(Object.values(output).filter(item=>item.type==='chunk').map(chunk=>[chunk.fileName,chunk]));
  const target=(owner,ref)=>ref.startsWith('.')?path.posix.normalize(path.posix.join(path.posix.dirname(owner),ref)):ref;
  const internal=ref=>ref.startsWith('.')||ref.startsWith('assets/');
  for(const [name,chunk]of chunks){
    for(const ref of [...chunk.imports,...chunk.dynamicImports]){
      const resolved=target(name,ref);
      if(internal(ref)&&!chunks.has(resolved))throw new Error(`Missing runtime chunk ${resolved} imported by ${name}`);
    }
  }
  // Reject static chunk import cycles: circular static imports between chunks
  // evaluate dependencies before top-level bindings initialize (e.g. undefined
  // JSON/module exports at boot, 2026-12-07 68fe9a8f).
  {
    let nextIndex=0;
    const indices=new Map(),lowlink=new Map(),onStack=new Set(),stack=[];
    const visitScc=name=>{
      indices.set(name,nextIndex);lowlink.set(name,nextIndex);nextIndex++;
      stack.push(name);onStack.add(name);
      const chunk=chunks.get(name);
      for(const ref of chunk?.imports??[]){
        const resolved=target(name,ref);
        if(!chunks.has(resolved))continue;
        if(!indices.has(resolved)){visitScc(resolved);lowlink.set(name,Math.min(lowlink.get(name),lowlink.get(resolved)));}
        else if(onStack.has(resolved))lowlink.set(name,Math.min(lowlink.get(name),indices.get(resolved)));
      }
      if(lowlink.get(name)===indices.get(name)){
        const scc=[];let member;
        do{member=stack.pop();onStack.delete(member);scc.push(member);}while(member!==name);
        if(scc.length>1||(scc.length===1&&(chunk?.imports??[]).some(ref=>target(name,ref)===name))){
          throw new Error(`Circular static chunk import detected: ${scc.reverse().join(' -> ')}`);
        }
      }
    };
    for(const name of chunks.keys())if(!indices.has(name))visitScc(name);
  }
  const closure=entry=>{
    const seen=new Set(),visit=name=>{if(seen.has(name))return;seen.add(name);const chunk=chunks.get(name);if(chunk)for(const ref of chunk.imports)visit(target(name,ref));};
    visit(entry);return [...seen].map(name=>chunks.get(name)).filter(Boolean);
  };
  const contains=(chunk,suffix)=>Object.keys(chunk.modules??{}).some(id=>id.replaceAll('\\','/').endsWith(suffix));
  // Guard against ECMAScript top-level-await deadlocks (2026-12-08 7dfed501):
  // src/main.js uses top-level `await import('./v03/boot.js')`. If any other
  // chunk (especially a dynamic chunk like v03) statically imports the chunk
  // containing src/main.js, module evaluation deadlocks forever on every browser.
  for(const [mainName,mainChunk]of chunks){
    if(!contains(mainChunk,'/src/main.js'))continue;
    for(const [otherName,otherChunk]of chunks){
      if(otherName===mainName)continue;
      if(otherChunk.imports.some(ref=>target(otherName,ref)===mainName)){
        throw new Error(`Chunk ${otherName} statically imports top-level-await entry chunk ${mainName} (src/main.js deadlock)`);
      }
    }
  }
  // Fixed map layouts ship prebuilt (src/generated/, per-region lazy chunks);
  // their generators are editing sources and must not run in a shipped page.
  const generator=/(?:^|\/)src\/(?:village-layout|great-plains-layout|fixed-layout-fallback)\.js$/;
  for(const [name,chunk]of chunks)for(const id of Object.keys(chunk.modules??{})){
    if(generator.test(id.replaceAll('\\','/')))throw new Error(`Layout generator entered the shipped game (${name}): ${id}`);
  }
  const anyChunk=suffix=>[...chunks.values()].some(chunk=>contains(chunk,suffix));
  if(anyChunk('/src/fixed-layouts.js')&&!anyChunk('/src/fixed-layout-fallback.browser.js'))throw new Error('Fixed layouts were built without their browser fallback');
  let checked=0;
  for(const [name,chunk]of chunks){
    if(!chunk.isEntry)continue;
    const staticChunks=closure(name);
    if(staticChunks.some(item=>contains(item,'/src/main.js'))){
      const developmentOnly=/(?:^|\/)src\/(?:developer-[^/]+|npc-[^/]+|actor-editor|editor-workspace|actor-population|actor-definitions|actor-encounter-adapter|asset-catalog|placement-document|authored-placement-runtime|game-tool-lease|tool-camera-input|tool-fine-zoom|cinematic-[^/]+)\.js$/;
      for(const item of staticChunks)for(const id of Object.keys(item.modules??{})){
        const normalized=id.replaceAll('\\','/');
        if(developmentOnly.test(normalized)||/\/@babylonjs\/core\/Gizmos\/(?:gizmoManager|positionGizmo|rotationGizmo|scaleGizmo|boundingBoxGizmo)\.js$/.test(normalized))throw new Error(`Development module entered the initial game graph: ${id}`);
      }
    }
    if(!staticChunks.some(item=>contains(item,'/src/village-ktx2.js')))continue;
    checked++;
    if(!staticChunks.some(item=>contains(item,'/@babylonjs/core/Materials/Textures/Loaders/ktxTextureLoader.js')))throw new Error(`KTX loader is not in the initial module graph for ${name}`);
  }
  if(!checked)throw new Error('No entry contains village KTX initialization in its initial module graph');
  return {chunks:chunks.size,entriesChecked:checked};
}
