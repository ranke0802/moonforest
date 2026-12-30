// The includes of a shader are unfolded once (src/shader-includes.js, 2026-12-30): the text of a program is the one the engine makes by itself, to the letter.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ShaderStore} from '@babylonjs/core/Engines/shaderStore.js';
import {Process} from '@babylonjs/core/Engines/Processors/shaderProcessor.js';
import {WebGL2ShaderProcessor} from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js';
import '@babylonjs/core/Shaders/pbr.vertex.js';
import '@babylonjs/core/Shaders/pbr.fragment.js';
import '@babylonjs/core/Shaders/default.vertex.js';
import '@babylonjs/core/Shaders/default.fragment.js';
import '@babylonjs/core/Shaders/shadowMap.vertex.js';
import '@babylonjs/core/Shaders/shadowMap.fragment.js';
import {installIncludesOnce,unfold} from '../src/shader-includes.js';

const DEFINES=[['#define NUM_BONE_INFLUENCERS 4','#define UV1','#define ALBEDO','#define ALBEDODIRECTUV 1','#define LIGHT0','#define DIRLIGHT0','#define SHADOWS','#define SHADOW0','#define SHADOWPCF0'],['#define NORMAL','#define FOG','#define INSTANCES','#define THIN_INSTANCES'],[]],store=ShaderStore.GetIncludesShadersStore();
const made=(processor,source,fragment,{blocks,lights,defines,after})=>{let out=null;Process(source,{defines,indexParameters:{maxSimultaneousLights:lights,BonesPerMesh:40,NUM_MORPH_INFLUENCERS:0},isFragment:fragment,shouldUseHighPrecisionShader:true,processor,supportsUniformBuffers:blocks,shadersRepository:'',includesShadersStore:store,version:'300',platformName:'WEBGL2',processingContext:null,isNDCHalfZRange:false,useReverseDepthBuffer:false,processCodeAfterIncludes:after},text=>{out=text;},{getCaps:()=>({drawBuffersExtension:true}),_features:{}});return out;};
test('every text is the same to the letter, with and without uniform blocks, for one light and for four, with something put in between by a material',()=>{
 let programs=0;
 for(const blocks of [true,false]){
  const engine={_shaderProcessor:new WebGL2ShaderProcessor(),supportsUniformBuffers:blocks},plain=new WebGL2ShaderProcessor(),stats=installIncludesOnce(engine,{on:true});
  for(const name of ['pbr','default','shadowMap'])for(const [kind,fragment] of [['VertexShader',false],['PixelShader',true]])for(const lights of [1,4])for(const defines of DEFINES)for(const after of [undefined,(_kind,code)=>code.replace('#define CUSTOM_FRAGMENT_MAIN_END','float mine=1.;')]){
   const source=ShaderStore.ShadersStore[name+kind],how={blocks,lights,defines,after},own=made(plain,source,fragment,how),ours=made(engine._shaderProcessor,source,fragment,how);assert.ok(own.length>200,name);assert.equal(ours===own,true,[name,kind,blocks,lights].join(' '));programs++;
  }
  assert.equal(stats.made,6);assert.equal(stats.again,programs/(blocks?1:2)-6);assert.equal(stats.left,0);
 }
});
test('what is not the same for all is left to the engine: numbers, names, and a part that is not there yet; a changed part is taken in',()=>{
 const own={a:'A #include<b>\nend',b:'B',light:'L{X}',pbrUboDeclaration:'U',pbrVertexDeclaration:'V'};
 assert.equal(unfold('x #include<a>\n#include<light>[0..max]\n#include<b>(p,q)\n#include<light>[2]',own,true),'x A B\nend\n#include<light>[0..max]\n#include<b>(p,q)\n#include<light>[2]');
 assert.equal(unfold('#include<__decl__pbrVertex>',own,true),'U');assert.equal(unfold('#include<__decl__pbrVertex>',own,false),'V');assert.equal(unfold('#include<a>\n#include<later>',own,true),null);assert.equal(unfold('no part',own,true),'no part');
 const processor={shaderLanguage:0},stats=installIncludesOnce({_shaderProcessor:processor,supportsUniformBuffers:true},{on:true,store:own});assert.equal(processor.preProcessShaderCode('#include<b>!'),'B!');own.b='C $& $1';assert.equal(processor.preProcessShaderCode('#include<b>!'),'C $& $1!');assert.equal(processor.preProcessShaderCode('#include<b>!'),'C $& $1!');assert.deepEqual(stats,{made:2,again:1,left:0});
 assert.equal(processor.preProcessShaderCode('#include<later>'),'#include<later>');own.later='now';assert.equal(processor.preProcessShaderCode('#include<later>'),'now');
 // ?fast-includes=0, an engine that has a hook of its own, another language: as ever
 const other={shaderLanguage:0};assert.equal(installIncludesOnce({_shaderProcessor:other},{on:false}),null);assert.equal('preProcessShaderCode' in other,false);assert.equal(installIncludesOnce({_shaderProcessor:{shaderLanguage:1}},{on:true}),null);assert.equal(installIncludesOnce({},{on:true}),null);
});
