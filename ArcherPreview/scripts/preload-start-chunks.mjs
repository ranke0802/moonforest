// The start asks for its scripts one behind the other: the page names the engine and the game, the game asks for the 0.4 part once it has
// run, that part asks for a shader file, the shader file for the next ... Every step waits a full trip to the server (45 ms and more on a
// phone) with an idle line. What every start asks for anyway is therefore named in the page itself (2026-12-30): the browser fetches and
// compiles it beside the rest, nothing is run earlier than before.
// The list holds source files, not chunk names (those change with every build). A file that is no longer asked for by itself is left out.
const babylon=path=>'node_modules/@babylonjs/core/'+path+'.js';
export const START_MODULES=[
 // the 0.4 part itself (main.js waits for these seven together)
 'src/v03/index.js','src/v03/destruction.js','src/v03/heavy-impact.js','src/v03/falling-scenery-hit.js','src/v03/town-services.js','src/v03/chapter-resident-visits.js','src/v03/riding-horse.js',
 'src/hud-raster-v1.js',
 // the new look of the land, which main.js asks for beside the start (v03/look/canvas.js)
 'src/v03/look/game.js',
 // shaders the engine fetches when the first material of a kind is made
 ...['default.vertex','default.fragment','pbr.vertex','pbr.fragment','shadowMap.vertex','shadowMap.fragment','depthBoxBlur.fragment','postprocess.vertex','rgbdDecode.fragment','outline.vertex','outline.fragment','boundingBoxRenderer.vertex','boundingBoxRenderer.fragment'].map(name=>babylon('Shaders/'+name)),
 babylon('Shaders/ShadersInclude/shadowMapFragmentSoftTransparentShadow'),babylon('Animations/animationGroup.pure'),babylon('Materials/PBR/pbrMaterial.pure'),
 'node_modules/@babylonjs/loaders/glTF/2.0/pbrMaterialLoadingAdapter.js','node_modules/@babylonjs/loaders/glTF/2.0/glTFLoaderAnimation.pure.js',
 // the first map and the heroine
 'src/authored-placement-runtime.js','src/asset-catalog.js','src/editable-asset-index.js','src/placement-document.js','src/map-load-lifetime.js',
 'src/v03/v03-longsword-runtime.js','src/v03/hero-head.js','src/v03/warrior-jump-clips.js','src/v03/drop-atlas.js','src/v03/royal-cape-mesh.js',
];
const plain=id=>id.split('?')[0].replaceAll('\\','/');
/** The files a start asks for on top of what the page names already: scripts in the order of the list, then their style sheets. */
export function startChunks(bundle,entry,modules=START_MODULES){
 const chunks=Object.values(bundle).filter(item=>item.type==='chunk'),byName=new Map(chunks.map(chunk=>[chunk.fileName,chunk]));
 const named=new Set(),styles=new Set(),scripts=[],missing=[];
 const walk=(chunk,visit)=>{if(!chunk||named.has(chunk.fileName))return;named.add(chunk.fileName);visit(chunk);for(const name of chunk.imports??[])walk(byName.get(name),visit);};
 const known=new Set();walk(entry,chunk=>{for(const css of chunk.viteMetadata?.importedCss??[])known.add(css);});
 for(const file of modules){
  const owner=chunks.find(chunk=>chunk.facadeModuleId&&plain(chunk.facadeModuleId).endsWith('/'+file))??chunks.find(chunk=>(chunk.moduleIds??Object.keys(chunk.modules??{})).some(id=>plain(id).endsWith('/'+file)));
  if(!owner){missing.push(file);continue;}
  walk(owner,chunk=>{scripts.push(chunk.fileName);for(const css of chunk.viteMetadata?.importedCss??[])if(!known.has(css))styles.add(css);});
 }
 return {scripts,styles:[...styles],missing};
}
export function preloadStartChunks({page,modules=START_MODULES,report=()=>{}}){
 return {name:'moonforest-preload-start',transformIndexHtml:{order:'post',handler(_html,{bundle,chunk,filename}={}){
  if(!bundle||!chunk||!plain(filename??'').endsWith('/'+page))return undefined;
  const {scripts,styles,missing}=startChunks(bundle,chunk,modules);report({scripts,styles,missing});
  return [{tag:'script',attrs:{id:'moonforest-start-files'},children:startFilesScript(scripts,styles),injectTo:'head'}];
 }}};
}
/** The list as a small script of the page, so that ?fast-start=0 (and ?fast=0) shows the old way. Low priority: the page's own scripts come first. */
export const startFilesScript=(scripts,styles)=>`(function(){try{if(/[?&]fast(-start)?=0(&|$)/.test(location.search))return;
var add=function(name,rel,as){var link=document.createElement('link');link.rel=rel;if(as)link.as=as;link.crossOrigin='';link.fetchPriority='low';link.href='./'+name;document.head.appendChild(link);};
${JSON.stringify(scripts)}.forEach(function(name){add(name,'modulepreload');});${JSON.stringify(styles)}.forEach(function(name){add(name,'preload','style');});}catch(error){}})();`;
