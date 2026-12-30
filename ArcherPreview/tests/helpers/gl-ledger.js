// The complete state of a WebGL2 context, and everything each draw reads from it.
//
// Two ways of drawing a frame give the same picture if every draw call finds the same program, uniforms, uniform buffers, textures,
// vertices and fixed state. This file writes all of that down per draw, so two frames can be compared number by number. It is stricter
// than comparing pixels: a wrong value shows even where the picture happens not to.
//
// createLedger()            : keeps the books; ledger.on[name](args,result) after every call
// createStandIn(ledger)     : a WebGL2 context for Node that draws nothing and tells the ledger everything
// attachLedger(ledger,proto): the same books over a real context's prototype (browser)
//
// What cannot matter is left out of a draw's lines: the blend function while blending is off, instances behind the last one drawn.
const G={ARRAY_BUFFER:0x8892,ELEMENT_ARRAY_BUFFER:0x8893,UNIFORM_BUFFER:0x8A11,TEXTURE0:0x84C0,TEXTURE_2D:0x0DE1,TEXTURE_3D:0x806F,TEXTURE_CUBE_MAP:0x8513,TEXTURE_2D_ARRAY:0x8C1A,
 CULL_FACE:0x0B44,DEPTH_TEST:0x0B71,BLEND:0x0BE2,STENCIL_TEST:0x0B90,SCISSOR_TEST:0x0C11,POLYGON_OFFSET_FILL:0x8037,FRONT:0x0404,BACK:0x0405,FRONT_AND_BACK:0x0408,FRAMEBUFFER:0x8D40,READ_FRAMEBUFFER:0x8CA8,DRAW_FRAMEBUFFER:0x8CA9,
 COMPILE_STATUS:0x8B81,LINK_STATUS:0x8B82,VALIDATE_STATUS:0x8B83,DYNAMIC_DRAW:0x88E8,FRAMEBUFFER_COMPLETE:0x8CD5};
const F32=new Float32Array(1),U32=new Uint32Array(F32.buffer);
const mix=(h,n)=>Math.imul(h^n,16777619)>>>0;
const bytesOf=view=>view instanceof ArrayBuffer?new Uint8Array(view):new Uint8Array(view.buffer,view.byteOffset,view.byteLength);
function hashBytes(bytes,from=0,to=bytes.length){let h=2166136261;for(let i=from;i<to;i++)h=mix(h,bytes[i]);return h;}
const numbers=value=>typeof value==='number'||typeof value==='boolean'?[Math.fround(+value)]:Array.from(value,v=>Math.fround(v));

export function createLedger(){
 // Numbers are counted per kind of thing and given when it is made: two worlds made alike have the same ones.
 const names={},ids=new WeakMap(),id=o=>{if(o===null||o===undefined)return 0;let n=ids.get(o);if(!n){const kind=o.kind??o.constructor?.name;n=names[kind]=(names[kind]??0)+1;ids.set(o,n);born.set(o,era);}return n;};
 // After a lost context everything made before it is dead: a draw that still uses such a thing says so.
 let era=0;const born=new WeakMap(),dead=o=>o&&(id(o),born.get(o)!==era)?' DEAD':'';
 const ledger={lose(){era++;plainArray.attributes.length=0;plainArray.element=null;Object.assign(S,fresh());},events:null,calls:Object.create(null),on:Object.create(null),id};
 const buffers=new WeakMap(),textures=new WeakMap(),programs=new WeakMap(),locations=new WeakMap();
 const buffer=b=>{let r=buffers.get(b);if(!r){r={data:null,hash:0,size:0,times:0};buffers.set(b,r);}return r;};
 const texture=t=>{let r=textures.get(t);if(!r){r={params:{},parts:{},times:0};textures.set(t,r);}return r;};
 const program=p=>{let r=programs.get(p);if(!r){r={values:new Map(),blocks:new Map(),names:new Map(),samplers:null};programs.set(p,r);}return r;};
 const vertexArray=()=>({attributes:[],element:null}),plainArray=vertexArray(),arrays=new WeakMap();
 // What a new context starts with, and a restored one again.
 const fresh=()=>({on:new Set(),cullFace:G.BACK,frontFace:0x0901,depthFunc:0x0201,depthMask:true,depthRange:[0,1],colorMask:[true,true,true,true],blend:[1,0,1,0],equation:[0x8006,0x8006],blendColor:[0,0,0,0],
  stencilFunc:{[G.FRONT]:[0x0207,0,~0],[G.BACK]:[0x0207,0,~0]},stencilOp:{[G.FRONT]:[0x1E00,0x1E00,0x1E00],[G.BACK]:[0x1E00,0x1E00,0x1E00]},stencilMask:{[G.FRONT]:~0,[G.BACK]:~0},offset:[0,0],viewport:[0,0,0,0],scissor:[0,0,0,0],clearColor:[0,0,0,0],clearDepth:1,clearStencil:0,
  program:null,array:plainArray,bound:{},indexed:[],unit:0,units:[],draw:null,read:null,drawBuffers:new Map()}),S=fresh();
 ledger.state=S;
 const on=ledger.on,both=(face,write)=>{if(face!==G.BACK)write(G.FRONT);if(face!==G.FRONT)write(G.BACK);};
 on.enable=([c])=>S.on.add(c);on.disable=([c])=>S.on.delete(c);
 on.cullFace=([v])=>{S.cullFace=v;};on.frontFace=([v])=>{S.frontFace=v;};on.depthFunc=([v])=>{S.depthFunc=v;};on.depthMask=([v])=>{S.depthMask=!!v;};on.depthRange=a=>{S.depthRange=[...a];};
 on.colorMask=a=>{S.colorMask=a.map(Boolean);};on.blendFunc=([a,b])=>{S.blend=[a,b,a,b];};on.blendFuncSeparate=a=>{S.blend=[...a];};on.blendEquation=([a])=>{S.equation=[a,a];};on.blendEquationSeparate=a=>{S.equation=[...a];};on.blendColor=a=>{S.blendColor=[...a];};
 on.stencilFunc=a=>both(G.FRONT_AND_BACK,f=>{S.stencilFunc[f]=[...a];});on.stencilFuncSeparate=([face,...a])=>both(face,f=>{S.stencilFunc[f]=a;});
 on.stencilOp=a=>both(G.FRONT_AND_BACK,f=>{S.stencilOp[f]=[...a];});on.stencilOpSeparate=([face,...a])=>both(face,f=>{S.stencilOp[f]=a;});
 on.stencilMask=([v])=>both(G.FRONT_AND_BACK,f=>{S.stencilMask[f]=v;});on.stencilMaskSeparate=([face,v])=>both(face,f=>{S.stencilMask[f]=v;});
 on.polygonOffset=a=>{S.offset=[...a];};on.viewport=a=>{S.viewport=[...a];};on.scissor=a=>{S.scissor=[...a];};on.clearColor=a=>{S.clearColor=[...a];};on.clearDepth=([v])=>{S.clearDepth=v;};on.clearStencil=([v])=>{S.clearStencil=v;};
 on.useProgram=([p])=>{S.program=p;};
 on.bindFramebuffer=([target,f])=>{if(target!==G.READ_FRAMEBUFFER)S.draw=f??null;if(target!==G.DRAW_FRAMEBUFFER)S.read=f??null;};
 on.drawBuffers=([list])=>{S.drawBuffers.set(id(S.draw),[...list].join());};
 // Buffers
 on.bindBuffer=([target,b])=>{if(target===G.ELEMENT_ARRAY_BUFFER)S.array.element=b??null;else S.bound[target]=b??null;};
 const at=target=>target===G.ELEMENT_ARRAY_BUFFER?S.array.element:S.bound[target];
 on.bindBufferBase=([target,index,b])=>{S.bound[target]=b??null;if(target===G.UNIFORM_BUFFER)S.indexed[index]=b?{b,from:0,size:0}:null;};
 on.bindBufferRange=([target,index,b,from,size])=>{S.bound[target]=b??null;if(target===G.UNIFORM_BUFFER)S.indexed[index]=b?{b,from,size}:null;};
 on.bufferData=([target,data,usage,from=0,length=0])=>{
  const b=at(target);if(!b)return;const r=buffer(b);r.times++;
  if(typeof data==='number'){r.size=data;r.data=data<=4194304?new Uint8Array(data):null;r.hash=0;return;}
  let bytes=bytesOf(data);if(from||length){const step=data.BYTES_PER_ELEMENT??1;bytes=bytes.subarray(from*step,length?(from+length)*step:undefined);}
  r.size=bytes.length;const keep=target===G.UNIFORM_BUFFER||usage===G.DYNAMIC_DRAW&&bytes.length<=4194304||bytes.length<=65536;
  r.data=keep?Uint8Array.from(bytes):null;r.hash=keep?0:hashBytes(bytes);
 };
 on.bufferSubData=([target,offset,data,from=0,length=0])=>{
  const b=at(target);if(!b)return;const r=buffer(b);r.times++;let bytes=bytesOf(data);if(from||length){const step=data.BYTES_PER_ELEMENT??1;bytes=bytes.subarray(from*step,length?(from+length)*step:undefined);}
  if(r.data)r.data.set(bytes.subarray(0,Math.max(0,r.data.length-offset)),offset);else r.hash=mix(mix(r.hash,offset),hashBytes(bytes));
 };
 on.deleteBuffer=([b])=>{for(const key in S.bound)if(S.bound[key]===b)S.bound[key]=null;S.indexed.forEach((v,i)=>{if(v?.b===b)S.indexed[i]=null;});};
 // Vertices
 on.bindVertexArray=([a])=>{if(!a){S.array=plainArray;return;}let r=arrays.get(a);if(!r){r=vertexArray();arrays.set(a,r);}S.array=r;};
 const attribute=i=>S.array.attributes[i]??={on:false,b:null,size:4,type:0x1406,normalized:false,stride:0,offset:0,divisor:0,whole:false};
 on.enableVertexAttribArray=([i])=>{attribute(i).on=true;};on.disableVertexAttribArray=([i])=>{attribute(i).on=false;};
 on.vertexAttribPointer=([i,size,type,normalized,stride,offset])=>Object.assign(attribute(i),{b:S.bound[G.ARRAY_BUFFER]??null,size,type,normalized:!!normalized,stride,offset,whole:false});
 on.vertexAttribIPointer=([i,size,type,stride,offset])=>Object.assign(attribute(i),{b:S.bound[G.ARRAY_BUFFER]??null,size,type,normalized:false,stride,offset,whole:true});
 on.vertexAttribDivisor=([i,n])=>{attribute(i).divisor=n;};
 // Textures
 on.activeTexture=([u])=>{S.unit=u-G.TEXTURE0;};
 on.bindTexture=([target,t])=>{(S.units[S.unit]??={})[target]=t??null;};
 const here=target=>{const cube=target>=0x8515&&target<=0x851A;return S.units[S.unit]?.[cube?G.TEXTURE_CUBE_MAP:target];};
 on.deleteTexture=([t])=>{for(const u of S.units)if(u)for(const target in u)if(u[target]===t)u[target]=null;};
 on.texParameteri=on.texParameterf=([target,name,value])=>{const t=here(target);if(t)texture(t).params[name]=value;};
 const upload=args=>{const t=here(args[0]);if(!t)return;const r=texture(t);r.times++;let h=2166136261,key=args[0]+'/'+args[1];for(const a of args)if(ArrayBuffer.isView(a))h=mix(h,hashBytes(bytesOf(a)));else if(typeof a==='number')h=mix(h,a);else if(a)h=mix(h,id(a));r.parts[key]=h;};
 for(const name of ['texImage2D','texSubImage2D','texImage3D','texSubImage3D','compressedTexImage2D','compressedTexSubImage2D','compressedTexImage3D','compressedTexSubImage3D','texStorage2D','texStorage3D'])on[name]=upload;
 // Programs
 on.linkProgram=([p])=>{programs.delete(p);};
 on.uniformBlockBinding=([p,index,slot])=>{program(p).blocks.set(index,slot);};on.getUniformBlockIndex=([p,name],index)=>{program(p).names.set(index,name);};ledger.blockName=(p,index)=>program(p).names.get(index);
 on.getUniformLocation=([p,name],result)=>{if(result)locations.set(result,{p,name});};
 const uniform=(args)=>{const place=args[0]&&locations.get(args[0]);if(!place||!S.program)return;
  // The place of one program while another is in use: the graphics chip refuses the value (INVALID_OPERATION) and keeps the old one.
  if(place.p!==S.program){program(S.program).values.set('REFUSED, a place of another program: '+place.name,[NaN]);return;}
  const value=args.length===2?args[1]:args.slice(1);program(S.program).values.set(place.name,numbers(typeof value==='object'?value:[value]));};
 for(const n of [1,2,3,4])for(const kind of ['f','i','ui']){on['uniform'+n+kind]=uniform;on['uniform'+n+kind+'v']=([loc,value])=>uniform([loc,value]);}
 for(const n of ['2','3','4','2x3','3x2','2x4','4x2','3x4','4x3'])on['uniformMatrix'+n+'fv']=([loc,,value])=>uniform([loc,value]);
 ledger.samplersOf=()=>[];ledger.nameOf=id;// both set by whoever knows the program: [[name,texture target]…], and a name for its source
 ledger.unreadOf=()=>null;// the bytes of its block of the scene that the program never reads: [[from,to]…]

 const face=f=>[S.stencilFunc[f].map(v=>v>>>0).join('/'),S.stencilOp[f].join('/'),S.stencilMask[f]>>>0].join(' ');
 function fixed(){
  const has=c=>S.on.has(c),o={target:id(S.draw)+':'+(S.drawBuffers.get(id(S.draw))??''),viewport:S.viewport.join(),color:S.colorMask.join()};
  o.cull=has(G.CULL_FACE)?S.cullFace+'/'+S.frontFace:'off';o.front=S.frontFace;
  o.depth=has(G.DEPTH_TEST)?S.depthFunc+'/'+S.depthMask+'/'+S.depthRange:'off';
  o.blend=has(G.BLEND)?[S.blend,S.equation,S.blendColor].join('|'):'off';
  o.stencil=has(G.STENCIL_TEST)?face(G.FRONT)+' | '+face(G.BACK):'off';
  o.offset=has(G.POLYGON_OFFSET_FILL)?S.offset.join():'off';o.scissor=has(G.SCISSOR_TEST)?S.scissor.join():'off';return o;
 }
 const stored=(b,from=0,to=undefined,unread=null)=>{if(!b)return 'none';const r=buffer(b);let data=r.data;if(data&&unread?.length){data=data.slice();for(const [a,z] of unread)data.fill(0,from+a,from+z);}return (data?'#'+hashBytes(data,Math.min(from,data.length),Math.min(to??data.length,data.length)):id(b)+'#'+r.hash+'x'+r.times)+dead(b);};
 const size={0x1400:1,0x1401:1,0x1402:2,0x1403:2,0x1404:4,0x1405:4,0x1406:4,0x140B:2};
 function vertices(instances){
  const o={index:stored(S.array.element)};
  S.array.attributes.forEach((a,i)=>{if(!a?.on)return;const width=a.size*(size[a.type]??4),stride=a.stride||width;
   // Instances: only those that are drawn. One picture may leave another's numbers behind them.
   let content;if(a.divisor>0){let h=2166136261;const r=a.b&&buffer(a.b);if(r?.data)for(let k=0;k<Math.ceil(instances/a.divisor);k++)h=mix(h,hashBytes(r.data,a.offset+k*stride,a.offset+k*stride+width));content='#'+h+dead(a.b);}else content=stored(a.b);
   o['attribute'+i]=[content,a.size,a.type,a.normalized,stride,a.divisor>0?0:a.offset,a.divisor,a.whole].join(' ');});
  // (ledger.apart: besides, what every single instance reads, as numbers: for whoever compares lists of another length)
  if(ledger.apart){const rows=[];S.array.attributes.forEach((a,i)=>{if(!a?.on||!(a.divisor>0))return;const r=a.b&&buffer(a.b),stride=a.stride||a.size*4;for(let k=0;k<Math.ceil(instances/a.divisor);k++)(rows[k]??={})[i]=r?.data?Array.from({length:a.size},(_,j)=>new DataView(r.data.buffer,r.data.byteOffset).getFloat32(a.offset+k*stride+j*4,true)).join():'none';});if(rows.length)o.rows=rows;}
  return o;
 }
 function programState(){
  const p=S.program,r=program(p),o={program:ledger.nameOf(p)+dead(p)},samplers=ledger.samplersOf(p),taken=new Set(samplers.map(([name])=>name));
  for(const [name,value]of r.values)if(!taken.has(name))o['uniform '+name]=value.join();
  for(const [name,target]of samplers){const unit=r.values.get(name)?.[0]??0,t=S.units[unit]?.[target];if(!t){o['texture '+name]='none';continue;}const x=texture(t);o['texture '+name]=id(t)+dead(t)+' '+Object.entries(x.params).sort().join(' ')+' '+Object.entries(x.parts).join(' ');}
  for(const [index,slot]of r.blocks){const place=S.indexed[slot];o['block '+index]=place?stored(place.b,place.from,place.size?place.from+place.size:undefined,ledger.unreadOf(p,index)):'none';}
  return o;
 }
 ledger.contentOf=b=>buffer(b).data;ledger.blocksOf=p=>program(p).blocks;
 const event=(kind,args,rest)=>{ledger.events?.push({kind,args:args.map(a=>typeof a==='object'&&a?id(a):a).join(),...rest});};
 const draw=(name,instances)=>args=>{if(ledger.events)event(name,args,{...fixed(),...programState(),...vertices(instances(args))});};
 on.drawElements=draw('drawElements',()=>1);on.drawArrays=draw('drawArrays',()=>1);on.drawElementsInstanced=draw('drawElementsInstanced',a=>a[4]);on.drawArraysInstanced=draw('drawArraysInstanced',a=>a[3]);on.drawRangeElements=draw('drawRangeElements',()=>1);
 on.clear=args=>event('clear',args,{target:id(S.draw)+':'+(S.drawBuffers.get(id(S.draw))??''),color:S.colorMask.join(),depth:S.depthMask,scissor:S.on.has(G.SCISSOR_TEST)?S.scissor.join():'off',values:[S.clearColor,S.clearDepth,S.clearStencil,S.stencilMask[G.FRONT]>>>0].join('|')});
 for(const name of ['clearBufferfv','clearBufferiv','clearBufferuiv','clearBufferfi','blitFramebuffer','generateMipmap','invalidateFramebuffer','copyTexSubImage2D','copyTexImage2D','readPixels'])on[name]=args=>event(name,args.map(a=>ArrayBuffer.isView(a)||Array.isArray(a)?0:a),{target:id(S.draw),read:id(S.read)});
 /** Everything drawn while `work` runs. */
 ledger.record=work=>{const was=ledger.events;ledger.events=[];try{work();return ledger.events;}finally{ledger.events=was;}};
 return ledger;
}

/** The first differences of two recorded frames, as readable lines; empty if they are the same. */
export function compareFrames(a,b,most=12){
 const out=[];if(a.length!==b.length)out.push(`events ${a.length} and ${b.length}`);
 for(let i=0;i<Math.min(a.length,b.length)&&out.length<most;i++){const x=a[i],y=b[i];for(const key of new Set([...Object.keys(x),...Object.keys(y)]))if(x[key]!==y[key]&&out.length<most)out.push(`${i} ${x.kind} ${key}: ${String(x[key]).slice(0,150)} | ${String(y[key]).slice(0,150)}`);}
 return out;
}

const SAMPLER={sampler2D:G.TEXTURE_2D,sampler2DShadow:G.TEXTURE_2D,highpSampler:G.TEXTURE_2D,samplerCube:G.TEXTURE_CUBE_MAP,sampler3D:G.TEXTURE_3D,sampler2DArray:G.TEXTURE_2D_ARRAY,sampler2DArrayShadow:G.TEXTURE_2D_ARRAY};
// Where the members of the block of the scene lie (std140), and which of them stand nowhere else in the words of a program: it cannot read them.
const MEMBER={float:[4,4],int:[4,4],vec2:[8,8],vec3:[12,16],vec4:[16,16],mat4:[64,16]};
function unreadOfScene(text){
 const block=text.match(/uniform\s+Scene\s*\{([^}]*)\}/);if(!block)return null;const rest=text.replace(/uniform\s+Scene\s*\{[^}]*\}\s*\w*\s*;?/g,''),out=[];let at=0;
 for(const part of block[1].split(';')){const words=part.trim().match(/^(?:(?:lowp|mediump|highp)\s+)?(\w+)\s+(\w+)$/);if(!part.trim())continue;const kind=words&&MEMBER[words[1]];if(!kind)return null;at=Math.ceil(at/kind[1])*kind[1];if(!new RegExp('\\b'+words[2]+'\\b').test(rest))out.push([at,at+kind[0]]);at+=kind[0];}
 return out;
}
// What a compiler would find in use: declared, and named once more. Blocks always count.
function readSource(vertex,fragment){
 const strip=s=>s.replace(/\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,''),v=strip(vertex),f=strip(fragment),all=v+'\n'+f,used=(name,text)=>(text.match(new RegExp('\\b'+name+'\\b','g'))??[]).length>1;
 const blocks=[],uniforms=new Map(),attributes=[];
 for(const m of all.matchAll(/uniform\s+(\w+)\s*\{/g))if(!blocks.includes(m[1]))blocks.push(m[1]);
 const loose=all.replace(/uniform\s+\w+\s*\{[^}]*\}\s*\w*\s*;/g,'');
 for(const m of loose.matchAll(/uniform\s+(?:(?:lowp|mediump|highp)\s+)?(\w+)\s+([^;]+);/g))for(const part of m[2].split(',')){const name=part.trim().replace(/\[.*$/,'').trim();if(name&&(used(name,v)||used(name,f)))uniforms.set(name,m[1]);}
 for(const m of v.matchAll(/^\s*(?:in|attribute)\s+(?:(?:lowp|mediump|highp)\s+)?\w+\s+(\w+)\s*;/gm))if(used(m[1],v)&&!attributes.includes(m[1]))attributes.push(m[1]);
 return {blocks,uniforms,attributes,unread:unreadOfScene(all)};
}

// Asked of the object to find out what it is; a context has none of them.
const NOT_CALLS=new Set(['getContext','then','toJSON','renderbufferStorageMultisampleEXT','deleteQueryEXT','createQueryEXT']);
export function createStandIn(ledger,{width=780,height=360}={}){
 // Babylon reads four numbers off the browser's own class.
 globalThis.WebGL2RenderingContext??={SRGB:0x8C40,SRGB8:0x8C41,SRGB8_ALPHA8:0x8C43,SRGB_ALPHA:0x8C42};
 const made=kind=>()=>{const o={kind};ledger.id(o);return o;},shaders=new WeakMap(),info=new WeakMap();
 const know=p=>{let r=info.get(p);if(!r){r={shaders:[],read:null,places:new Map()};info.set(p,r);}return r;};
 const textOf=(p,type)=>know(p).shaders.filter(s=>shaders.get(s)?.type===type).map(s=>shaders.get(s).source).join('\n');
 const read=p=>{const r=know(p);r.read??=readSource(textOf(p,0x8B31),textOf(p,0x8B30));return r;};
 readPrograms(ledger,p=>[textOf(p,0x8B31),textOf(p,0x8B30)]);
 const numbersOf={0x8872:16,0x8B4D:32,0x8B4C:16,0x0D33:8192,0x851C:8192,0x84E8:8192,0x8869:16,0x8DFC:30,0x8DFB:1024,0x8DFD:1024,0x8D57:4,0x8073:2048,0x88FF:2048,0x8A2F:60,0x8A30:65536,0x8CDF:8,0x8824:8};
 const own={
  canvas:null,drawingBufferWidth:width,drawingBufferHeight:height,
  getContextAttributes:()=>({alpha:false,antialias:true,depth:true,stencil:true}),isContextLost:()=>false,getError:()=>0,
  getParameter:p=>p===0x1F02?'WebGL 2.0 (stand-in)':p===0x8B8C?'WebGL GLSL ES 3.00':p===0x1F00||p===0x1F01?'stand-in':numbersOf[p]??0,
  getExtension:name=>/anisotropic/.test(name)?{TEXTURE_MAX_ANISOTROPY_EXT:0x84FE,MAX_TEXTURE_MAX_ANISOTROPY_EXT:0x84FF}:/EXT_color_buffer_float|OES_texture_float_linear|OES_texture_half_float_linear/.test(name)?{}:null,
  getSupportedExtensions:()=>[],getShaderPrecisionFormat:()=>({precision:23,rangeMin:127,rangeMax:127}),checkFramebufferStatus:()=>G.FRAMEBUFFER_COMPLETE,
  createBuffer:made('buffer'),createTexture:made('texture'),createFramebuffer:made('framebuffer'),createRenderbuffer:made('renderbuffer'),createVertexArray:made('vertex array'),createQuery:made('query'),createSampler:made('sampler'),
  createProgram:made('program'),createShader:type=>{const s={kind:'shader'};shaders.set(s,{type,source:''});return s;},shaderSource:(s,source)=>{shaders.get(s).source=source;},getShaderSource:s=>shaders.get(s)?.source??'',
  attachShader:(p,s)=>{const r=know(p);r.shaders.push(s);r.read=null;},getShaderParameter:()=>true,getProgramParameter:()=>true,getShaderInfoLog:()=>'',getProgramInfoLog:()=>'',
  getUniformLocation:(p,name)=>{const r=read(p);if(!r.read.uniforms.has(name))return null;let place=r.places.get(name);if(!place){place={kind:'place',name};r.places.set(name,place);}return place;},
  getAttribLocation:(p,name)=>read(p).read.attributes.indexOf(name),getUniformBlockIndex:(p,name)=>{const i=read(p).read.blocks.indexOf(name);return i<0?0xffffffff:i;},
  fenceSync:()=>({kind:'sync'}),clientWaitSync:()=>0x911A,getSyncParameter:()=>0x9119,
 };
 const constants={...G,TRIANGLES:4,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:0x1401,BYTE:0x1400,SHORT:0x1402,UNSIGNED_SHORT:0x1403,INT:0x1404,UNSIGNED_INT:0x1405,FLOAT:0x1406,HALF_FLOAT:0x140B,STATIC_DRAW:0x88E4,CW:0x0900,CCW:0x0901,LEQUAL:0x0203,LESS:0x0201,GEQUAL:0x0206,GREATER:0x0204,ALWAYS:0x0207,NEVER:0x0200,EQUAL:0x0202,NOTEQUAL:0x0205,KEEP:0x1E00,REPLACE:0x1E01,
  VERTEX_SHADER:0x8B31,FRAGMENT_SHADER:0x8B30,RENDERBUFFER:0x8D41,COLOR_ATTACHMENT0:0x8CE0,DEPTH_ATTACHMENT:0x8D00,STENCIL_ATTACHMENT:0x8D20,DEPTH_STENCIL_ATTACHMENT:0x821A,RGBA:0x1908,RGB:0x1907,RGBA8:0x8058,RGBA32F:0x8814,RGBA16F:0x881A,DEPTH_COMPONENT:0x1902,DEPTH_COMPONENT16:0x81A5,DEPTH_COMPONENT24:0x81A6,DEPTH_COMPONENT32F:0x8CAC,DEPTH24_STENCIL8:0x88F0,DEPTH_STENCIL:0x84F9,UNSIGNED_INT_24_8:0x84FA,
  NEAREST:0x2600,LINEAR:0x2601,LINEAR_MIPMAP_LINEAR:0x2703,LINEAR_MIPMAP_NEAREST:0x2701,NEAREST_MIPMAP_NEAREST:0x2700,NEAREST_MIPMAP_LINEAR:0x2702,TEXTURE_MAG_FILTER:0x2800,TEXTURE_MIN_FILTER:0x2801,TEXTURE_WRAP_S:0x2802,TEXTURE_WRAP_T:0x2803,TEXTURE_WRAP_R:0x8072,REPEAT:0x2901,CLAMP_TO_EDGE:0x812F,MIRRORED_REPEAT:0x8370,TEXTURE_COMPARE_FUNC:0x884D,TEXTURE_COMPARE_MODE:0x884C,COMPARE_REF_TO_TEXTURE:0x884E,NONE:0,
  UNPACK_ALIGNMENT:0x0CF5,UNPACK_FLIP_Y_WEBGL:0x9240,UNPACK_PREMULTIPLY_ALPHA_WEBGL:0x9241,UNPACK_COLORSPACE_CONVERSION_WEBGL:0x9243,COLOR_BUFFER_BIT:0x4000,DEPTH_BUFFER_BIT:0x100,STENCIL_BUFFER_BIT:0x400,COLOR:0x1800,
  VERSION:0x1F02,VENDOR:0x1F00,RENDERER:0x1F01,MAX_TEXTURE_IMAGE_UNITS:0x8872,MAX_COMBINED_TEXTURE_IMAGE_UNITS:0x8B4D,MAX_VERTEX_TEXTURE_IMAGE_UNITS:0x8B4C,MAX_TEXTURE_SIZE:0x0D33,MAX_CUBE_MAP_TEXTURE_SIZE:0x851C,MAX_RENDERBUFFER_SIZE:0x84E8,MAX_VERTEX_ATTRIBS:0x8869,MAX_VARYING_VECTORS:0x8DFC,MAX_ARRAY_TEXTURE_LAYERS:0x88FF,MAX_VERTEX_UNIFORM_VECTORS:0x8DFB,MAX_FRAGMENT_UNIFORM_VECTORS:0x8DFD,MAX_SAMPLES:0x8D57,HIGH_FLOAT:0x8DF2,MEDIUM_FLOAT:0x8DF1,ACTIVE_UNIFORMS:0x8B86};
 const gl=Object.assign(Object.create(null),constants,own),stand={};ledger.constants=constants;
 return new Proxy(gl,{get(target,name){
  if(typeof name!=='string')return undefined;
  const value=target[name];if(value!==undefined&&typeof value!=='function')return value;if(stand[name])return stand[name];
  // Upper case that is not known: a constant somebody asks for by name. Anything else is a call.
  if(value===undefined&&(/^[A-Z][A-Z0-9_]*$/.test(name)||NOT_CALLS.has(name)))return undefined;
  const note=ledger.on[name];
  return stand[name]=(...args)=>{ledger.calls[name]=(ledger.calls[name]??0)+1;const result=value?value(...args):undefined;if(note)note(args,result);return result;};
 }});
}

/** The ledger learns what a program looks for from its words. The same words give the same picture, whichever of two programs was built first. */
export function readPrograms(ledger,wordsOf){
 const known=new WeakMap(),text=new TextEncoder(),of=p=>{let r=known.get(p);if(!r){const [v,f]=wordsOf(p);r={name:'#'+hashBytes(text.encode(v))+'/'+hashBytes(text.encode(f)),unread:readSource(v,f).unread,samplers:[...readSource(v,f).uniforms].filter(([,type])=>SAMPLER[type]).map(([name,type])=>[name,SAMPLER[type]])};known.set(p,r);}return r;};
 ledger.samplersOf=p=>of(p).samplers;ledger.nameOf=p=>of(p).name;ledger.unreadOf=(p,index)=>ledger.blockName(p,index)==='Scene'?of(p).unread:null;
}

/** The same books over a real context (put in before the game's own code makes one). Returns the way back. */
export function attachLedger(ledger,proto){
 const saved={},types={0x8B5E:G.TEXTURE_2D,0x8B62:G.TEXTURE_2D,0x8B60:G.TEXTURE_CUBE_MAP,0x8B5F:G.TEXTURE_3D,0x8DC1:G.TEXTURE_2D_ARRAY,0x8DC4:G.TEXTURE_2D_ARRAY};let context=null;const known=new WeakMap();
 ledger.samplersOf=p=>{let list=known.get(p);if(!list){list=[];const n=saved.getProgramParameter.call(context,p,0x8B86);for(let i=0;i<n;i++){const u=saved.getActiveUniform.call(context,p,i);if(types[u.type])list.push([u.name.replace(/\[0\]$/,''),types[u.type]]);}known.set(p,list);}return list;};
 for(const name of Object.getOwnPropertyNames(proto)){
  const d=Object.getOwnPropertyDescriptor(proto,name);if(typeof d.value!=='function'||name==='constructor')continue;const native=d.value,note=ledger.on[name];saved[name]=native;
  proto[name]=function(...args){context??=this;ledger.calls[name]=(ledger.calls[name]??0)+1;const result=native.apply(this,args);if(note)note(args,result);return result;};
 }
 return ()=>{for(const name in saved)proto[name]=saved[name];};
}
