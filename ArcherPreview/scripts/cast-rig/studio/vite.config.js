import {defineConfig} from 'vite';import {rewriteBabylonBarrelImports} from '/home/claude/ranke0802/moonforest/ArcherPreview/src/babylon-subpaths.js';
const R='/home/claude/ranke0802/moonforest/ArcherPreview';
export default defineConfig({root:'/home/claude/work/studio',base:'/ArcherPreviewSite/',publicDir:false,resolve:{alias:{'@repo':R,'@babylonjs/core':R+'/node_modules/@babylonjs/core','@babylonjs/loaders':R+'/node_modules/@babylonjs/loaders'}},
 plugins:[{name:'sub',enforce:'pre',transform(code,id){const c=id.split('?')[0];if(!/[\\/]src[\\/].*\.js$/.test(c)||c.includes('node_modules'))return null;const r=rewriteBabylonBarrelImports(code);return r?{code:r,map:null}:null;}}],
 build:{outDir:'/home/claude/work/studio/dist',assetsDir:'studio-assets',emptyOutDir:true,minify:false,assetsInlineLimit:0,rollupOptions:{input:'/home/claude/work/studio/cast-studio.html'}}});
