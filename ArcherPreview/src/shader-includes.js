// A shader's includes are unfolded once (2026-12-30; ?fast-includes=0: as the engine does it).
//
// The text of nearly every program begins as one of the same few sources (pbr, default, depth …), a page of includes that hold includes. Babylon 9.31 (Engines/Processors/shaderProcessor.js ProcessIncludes) unfolds them anew for each of the 150 programs
// of a start: a searched text, cut and put together again thirty times, some 60,000 letters each time. That was 0.4 of the 11 seconds of script before the menu. What depends on the program is only how often the part of a light is repeated and what the
// materials put in between; all the rest is the same for every one of them. Here it is unfolded the first time a source comes and kept; includes with a number or with names in brackets, and any that is not in the store yet, are left to the engine.
// The text that comes out is the same to the letter: the lists of programs (program-lists.js) stay true, and the test compares them.
//
// Lifetime: the engine's; a handful of texts. If somebody changes an include in the store, its text is made anew.
import {ShaderStore} from '@babylonjs/core/Engines/shaderStore.js';
import {fastOn} from './fast-switch.js';

const INCLUDE=/#include\s?<(.+)>(\((.*)\))*(\[(.*)\])*/g,DEEP=16;
/** source with everything unfolded that is the same for every program. used (a Map): name of the include -> its text at that moment. null: one of them is not in the store yet. */
export function unfold(source,store,blocks,used=new Map()){
 let text=source;
 for(let deep=0;deep<DEEP;deep++){
  let changed=false,missing=false;
  text=text.replace(INCLUDE,(whole,name,names,_a,number)=>{
   if(names!==undefined||number!==undefined)return whole;
   // as the engine names the declarations of a program with uniform blocks, and of one without
   if(name.includes('__decl__')){name=name.replace('__decl__','');if(blocks)name=name.replace('Vertex','Ubo').replace('Fragment','Ubo');name+='Declaration';}
   const part=store[name];if(!part){missing=true;return whole;}
   used.set(name,part);changed=true;return part;
  });
  if(missing)return null;if(!changed)return text;
 }
 return null;
}
export function installIncludesOnce(engine,{on=fastOn('includes'),store=ShaderStore.GetIncludesShadersStore()}={}){
 const processor=engine?._shaderProcessor,made=new Map(),stats={made:0,again:0,left:0};if(!on||!processor||processor.shaderLanguage!==0||typeof processor.preProcessShaderCode==='function')return null;
 processor.preProcessShaderCode=source=>{
  const known=made.get(source);if(known){let same=true;for(const [name,part] of known.used)if(store[name]!==part){same=false;break;}if(same){stats.again++;return known.text;}made.delete(source);}
  const used=new Map(),text=unfold(source,store,!!engine.supportsUniformBuffers,used);if(text===null||!used.size){stats.left++;return source;}
  stats.made++;made.set(source,{text,used});return text;
 };
 return stats;
}
