import { defineConfig } from 'vite';
import { rewriteBabylonBarrelImports } from './src/babylon-subpaths.js';

// Narrow @babylonjs/core barrel imports across src/ to verified subpaths during
// Vite transform so tree-shaking drops unused engine subsystems (Physics, XR,
// WebGPU, Audio, NodeMaterial, Gizmos) without modifying frozen source files.
function babylonDirectSubpaths(){
  const sideEffectsEntry=/[\\/]src[\\/](?:main|cinematic-studio)\.js$/;
  return {
    name:'moonforest-babylon-direct-subpaths',
    enforce:'pre',
    transform(code,id){
      const clean=id.split('?')[0];
      if(!/[\\/]src[\\/].*\.js$/.test(clean)||clean.includes('node_modules'))return null;
      const rewritten=rewriteBabylonBarrelImports(code);
      const needsSideEffects=sideEffectsEntry.test(clean);
      if(!rewritten&&!needsSideEffects)return null;
      const body=rewritten??code;
      return {code:needsSideEffects?`import './babylon-side-effects.js';\n${body}`:body,map:null};
    },
  };
}

// Resource bundles are opaque `.mfp.gz` payloads that the game verifies by
// byte count and unpacks itself. The dev/preview static server labels `.gz`
// files with `Content-Encoding: gzip`, so a browser would inflate them in
// transit and every cold-cache download would fail the size check. Serve
// them as plain bytes, exactly like the published static host does.
const bundlePath=/\/assets\/bundles\/[^?#]+\.mfp\.gz(?:[?#]|$)/;
function rawResourceBundles(){
  const middleware=(req,res,next)=>{
    if(bundlePath.test(req.url??'')){
      const setHeader=res.setHeader.bind(res),writeHead=res.writeHead.bind(res);
      res.setHeader=(name,value)=>String(name).toLowerCase()==='content-encoding'?res:setHeader(name,value);
      res.writeHead=(status,...rest)=>{
        for(const headers of rest)if(headers&&typeof headers==='object'&&!Array.isArray(headers))for(const key of Object.keys(headers))if(key.toLowerCase()==='content-encoding')delete headers[key];
        return writeHead(status,...rest);
      };
    }
    next();
  };
  return {name:'moonforest-raw-resource-bundles',configureServer(server){server.middlewares.use(middleware);},configurePreviewServer(server){server.middlewares.use(middleware);}};
}

export const BABYLON_CODE_SPLITTING_GROUPS = [
  // Isolate Gizmos without recursively pulling core engine modules out of babylon-game.
  {name:'babylon-tools',test:/node_modules[\\/]@babylonjs[\\/]core[\\/]Gizmos[\\/]/,priority:20,includeDependenciesRecursively:false,entriesAware:false},
  // Keep the game's initial engine dependency closure together so UI/game edits
  // do not invalidate the engine chunk and lazy tools cannot shatter it into
  // hundreds of micro-chunks (2026-12-07 iPhone 14 Pro record: 383 requests).
  {name:'babylon-game',test:/node_modules[\\/]@babylonjs[\\/]/,tags:['$initial'],priority:15,entriesAware:false},
  // Keep dead/lazy Babylon subsystems (WebGPU WGSL, glTF FlowGraph, lazy shader
  // includes, and the 50-byte ParticleSystem re-export used by v03 guide-wisp)
  // separated so v03 boot never downloads ~1.3 MB of unused engine modules.
  {name:'babylon-wgsl',test:/node_modules[\\/]@babylonjs[\\/]core[\\/]ShadersWGSL[\\/]/,priority:12,includeDependenciesRecursively:false,entriesAware:false},
  {name:'babylon-flowgraph',test:/node_modules[\\/]@babylonjs[\\/]core[\\/]FlowGraph[\\/]/,priority:12,includeDependenciesRecursively:false,entriesAware:false},
  {name:'babylon-shaders',test:/node_modules[\\/]@babylonjs[\\/]core[\\/]Shaders[\\/]/,priority:12,includeDependenciesRecursively:false,entriesAware:false},
  {name:'babylon-particles',test:/node_modules[\\/]@babylonjs[\\/]core[\\/]Particles[\\/]particleSystem\.js$/,priority:12,includeDependenciesRecursively:false,entriesAware:false},
  {name:'babylon-lazy',test:/node_modules[\\/]@babylonjs[\\/]/,priority:5,includeDependenciesRecursively:false,entriesAware:false},
];

export default defineConfig({
  base: './',
  plugins: [babylonDirectSubpaths(), rawResourceBundles()],
  optimizeDeps: { entries: ['*.html'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 2800,
    // UI/game changes must not invalidate the much larger engine download.
    rolldownOptions: { output: { codeSplitting: { groups: BABYLON_CODE_SPLITTING_GROUPS } } },
  },
  server: {
    port: 4173,
    strictPort: true,
    watch: { ignored: ['**/.cache/**', '**/.qa-*/**', '**/dist/**', '**/dist-village/**', '**/public/assets/**', '**/reports/**', '**/review/**'] },
  },
  preview: { port: 4173, strictPort: true },
});
