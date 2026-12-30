// The start asks for its scripts one behind the other: the page names the engine and the game, the game asks for the 0.4 part once it has
// run, that part asks for a shader file, the shader file for the next ... Every step waits a full trip to the server (45 ms and more on a
// phone) with an idle line. What every start asks for anyway is therefore named in the page itself (2026-12-30): the browser fetches and
// compiles it beside the rest, nothing is run earlier than before.
// The list holds source files, not chunk names (those change with every build). A file that is no longer asked for by itself is left out.
import {readFileSync} from 'node:fs';
import RIKA from '../src/v03/rika-new/files-list.js';
import {AHEAD_KEY,BEEN_HERE,PROGRAMS_KEY} from '../src/files-ahead.js';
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
 // the new Rika, one behind the other in the middle of the load until 2026-12-30, 20:05: on an address nobody had opened yet 0.7 s each (photo's cold-3), on a phone a trip to the server each
 'src/v03/rika-new/old-skin.js','src/v03/rika-new/frame.js','src/v03/rika-new/stage.js','src/v03/rika-new/page/src/fur-cape/index.js','src/v03/warrior-jump-clip-data.js',
 // what boot.js asks for as soon as it runs
 'src/v03/data/chapter2.js','src/v03/party/stage-lab.js',
];
// Pictures and models every start asks for, by where they lie in the source (2026-12-30): they lay idle until the script had been read and the world was made, 2 s on a first visit. In the order in which they are missed.
// image: the game asks for it with an image element; fetch: with fetch() or XMLHttpRequest. A hint of the other kind would be fetched twice.
export const START_ART=[
 ['fetch','src/v03/look/files/trees.bin'],['fetch','src/v03/look/files/leaves.webp'],['fetch','src/v03/look/files/ground-rocks.bin'],
 ...['turf','earth','litter','gravel','rock','noise'].map(name=>['image',`src/v03/look/files/ground-${name}.webp`]),['image','src/v03/look/files/far-air.webp'],['fetch','src/v03/look/files/far.webp'],
 ['image','src/v03/art/horizon-mountains.webp'],['image','src/v03/art/midground-forest-ring.webp'],
 ['fetch','src/v03/rika-new/files/old-bones.json'],['fetch','src/v03/models/props/warrior-scabbard-v2-bare.glb'],['fetch','src/v03/models/basic-longsword.glb'],
];
export const START_RIKA=Object.values(RIKA.files).map(file=>RIKA.folder+file.file);
/** What the first map and the heroine need of assets/content and assets/bundles, written down from first visits (scripts/start-content.mjs): {all, desktop, touch}. */
export const START_CONTENT=JSON.parse(readFileSync(new URL('../src/generated/start-content.json',import.meta.url),'utf8'));
/** Which shader programs a start needs, one list for phones and one for computers (src/generated/programs, scripts/start-programs/run.mjs): fetched before anything else and unpacked by the page itself, so that it lies ready when the engine stands and the
 *  programs are built while the rest comes (src/files-ahead.js startPrograms). Not when this device has written its own from this very list (PROGRAMS_KEY). */
export const START_PROGRAMS=['touch','desktop','touch-two','desktop-two'];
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
/** Where the build has put them. */
export function startArt(bundle,art=START_ART){
 const items=Object.values(bundle).filter(item=>item.type==='asset'),out={image:[],fetch:[],missing:[]};
 for(const [as,file] of art){
  const name=file.split('/').at(-1),dot=name.lastIndexOf('.'),own=new RegExp('^assets/'+name.slice(0,dot).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'-[A-Za-z0-9_-]{8}\\.'+name.slice(dot+1)+'$');
  const found=items.find(item=>(item.originalFileNames??[]).some(id=>plain(id).endsWith(file)))??items.find(item=>own.test(item.fileName));if(found)out[as].push(found.fileName);else out.missing.push(file);
 }
 return out;
}
/** {touch, desktop}: the lists of programs as the build has named them, if it has any. */
export const startPrograms=(bundle,devices=START_PROGRAMS)=>Object.fromEntries(devices.map(device=>[device,Object.values(bundle).find(item=>item.type==='asset'&&new RegExp('^assets/start-'+device+'-[A-Za-z0-9_-]{8}\\.bin$').test(item.fileName))?.fileName.slice('assets/'.length)]).filter(row=>row[1]));
export function preloadStartChunks({page,modules=START_MODULES,art=START_ART,files=START_RIKA,content=START_CONTENT,has=()=>true,report=()=>{}}){
 return {name:'moonforest-preload-start',transformIndexHtml:{order:'post',handler(_html,{bundle,chunk,filename}={}){
  if(!bundle||!chunk||!plain(filename??'').endsWith('/'+page))return undefined;
  const {scripts,styles,missing}=startChunks(bundle,chunk,modules),pictures=startArt(bundle,art),there=list=>(list??[]).filter(path=>has('assets/'+path)||void missing.push(path));
  const own=files.filter(path=>has(path)||void missing.push(path)),first={programs:startPrograms(bundle),all:there(content.all),desktop:there(content.desktop),touch:there(content.touch)};missing.push(...pictures.missing);report({scripts,styles,missing,pictures,files:own,content:first});
  return [{tag:'script',attrs:{id:'moonforest-start-files'},children:startFilesScript(scripts,styles,{image:pictures.image,fetch:pictures.fetch,hers:own,content:first}),injectTo:'head'}];
 }}};
}
/** The lists as a small script of the page, so that ?fast-start=0 (and ?fast=0) shows the old way. Low priority: the page's own scripts come first. content: only on the very first visit, held for the downloads (src/files-ahead.js); content.programs: see START_PROGRAMS. hers: Rika's own files.
 *  Whoever has told chapter 1 finds Joachim and Elena on the title, and Rika is not dressed there (src/v03/rika-new/later.js othersFirst: the same question, asked here of the records themselves): another list of programs, and none of her files. */
export const startFilesScript=(scripts,styles,{image=[],fetch:data=[],hers=[],content={}}={})=>`(function(){try{if(/[?&]fast(-start)?=0(&|$)/.test(location.search)||globalThis.__moonforestLeaving)return;
var add=function(name,rel,as){var link=document.createElement('link');link.rel=rel;if(as)link.as=as;if(as!=='image')link.crossOrigin='';link.fetchPriority='low';link.href='./'+name;document.head.appendChild(link);};
${JSON.stringify(scripts)}.forEach(function(name){add(name,'modulepreload');});${JSON.stringify(styles)}.forEach(function(name){add(name,'preload','style');});
if(/[?&]fast-ahead=0(&|$)/.test(location.search))return;
var two=false,trial=/[?&]chapter=2(&|$)/.test(location.search),space='moonforest-0.4'+(trial?'-ch2:':':');try{two=!/[?&](mode|preview)=/.test(location.search)&&!sessionStorage.getItem(space+'intent:v1')&&(trial||[1,2,3].some(function(slot){var told=JSON.parse(localStorage.getItem(space+'slot'+slot+':v03-chapters-v1')||'{}').done;return Array.isArray(told)&&told.indexOf(1)>=0;}));}catch(error){}
var lists=${JSON.stringify(content)},kind=globalThis.matchMedia&&matchMedia('(pointer: coarse)').matches?'touch':'desktop',programs=two&&(lists.programs||{})[kind+'-two']||(lists.programs||{})[kind];
if(programs&&globalThis.DecompressionStream&&!/[?&]fast-programs=0(&|$)/.test(location.search)&&localStorage.getItem(${JSON.stringify(PROGRAMS_KEY)})!==programs){var list=fetch('./assets/'+programs,{cache:'force-cache',priority:'high'}).then(function(answer){if(answer.status!==200)throw new Error(String(answer.status));return new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).json();});list.catch(function(){});globalThis.__moonforestStartPrograms={name:programs,list:list};}
${JSON.stringify(data)}.concat(two?[]:${JSON.stringify(hers)}).forEach(function(name){add(name,'preload','fetch');});${JSON.stringify(image)}.forEach(function(name){add(name,'preload','image');});
if(${JSON.stringify([AHEAD_KEY,...BEEN_HERE])}.some(function(key){return localStorage.getItem(key)!==null;})||navigator.serviceWorker&&navigator.serviceWorker.controller||!globalThis.caches||!globalThis.DecompressionStream)return;
var files=new Map();globalThis.__moonforestAhead={files:files};
(lists.all||[]).concat(lists[kind]||[]).forEach(function(path){var url=new URL('./assets/'+path,location.href).href,job=fetch(url,{cache:path.indexOf('bundles/')?'force-cache':'no-store',priority:'low'}).then(function(answer){if(answer.status!==200)throw new Error(String(answer.status));return answer.arrayBuffer().then(function(bytes){return [bytes,answer.headers.get('Content-Type')];});});job.catch(function(){});files.set(url,job);});
}catch(error){}})();`;
