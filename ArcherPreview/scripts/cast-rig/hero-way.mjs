// 엘레나·요아힘의 완성된 glb를 주인공(리카)과 같은 방식으로 다듬는다 (0.4, 2026-12-23).
//
//   node scripts/cast-rig/hero-way.mjs <엘레나.glb> <요아힘.glb> <출력 폴더> [--error=1.0] [--clips=all] [--phone=1024] [--no-compare] [--chrome=<경로>]
//
// 원본은 읽기만 하고, 출력 폴더가 원본이 든 폴더이거나 public/assets 안이면 멈춘다. 모델마다 나오는 것:
//   <이름>.glb          게임이 부르지 않는 동작을 빼고, 얼굴과 손을 뺀 면을 줄이고(남은 정점의 값은 원본 그대로), 무손실 Meshopt로 다시 묶은 것
//   <이름>-phone.glb    같은 모델에 그림만 --phone 크기(KTX2의 맨 위 단계를 뺀 것, 다시 압축하지 않음)
//   <이름>-*.ktx2       폰용 그림을 따로(내용 해시 이름)
//   report.json, compare/<이름>-*.png   무엇이 얼마나 줄었는지, 원본과 나란히 찍은 그림과 다른 점의 수
//
// 주인공에게 쓴 것과의 대응: 면 줄이기 = web-geometry.js simplifyGeometry + warrior-web-policy.js(같은 기준: 법선 .15, UV .3, 뼈 비중 .5,
// 오차로 멈춤), 무손실 묶기 = meshopt-lossless.js, 그림 = pack-player-mobile2k-ktx2.py(이미 2K KTX2로 들어온다), 폰 단계 = trim-ktx2-top-level.mjs.
// 불러올 때 하는 것(부품 병합, 그림자 시전자, 외곽선, 가벼운 몸)은 게임 코드에 있고 이 파일은 손대지 않는다.
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {existsSync,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {rm} from 'node:fs/promises';
import {dirname,isAbsolute,join,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
import {trimTopLevel} from '../trim-ktx2-top-level.mjs';

const MESHOPT='EXT_meshopt_compression',WIDTH={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},TYPES={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
// 게임이 이름으로 부르는 동작(cast-models.js, party/, data/). 새 장면이 다른 동작을 쓰면 여기에 더한다. used()가 코드에서 다시 확인한다.
export const CLIPS=Object.freeze({
 'apprentice-elena':['Running','Casual_Walk','Idle_Stand','Stand_and_Chat','Pull_Radish','falling_down','mage_soell_cast','mage_soell_cast_3','mage_soell_cast_6'],
 joachim:['Running','Casual_Walk','Idle_Stand','Stand_and_Chat','Listening_Gesture','falling_down'],
});
// 얼굴: 머리뼈가 끄는 앞쪽(머리뼈에서 앞으로 front 이상, 옆으로 side, 위아래 low..high 미터). 손: 손과 손가락 뼈의 비중이 hand 이상.
const KEPT=Object.freeze({front:.02,side:.105,low:-.14,high:.18,hand:.2});

export function readGlb(bytes){
 if(bytes.readUInt32LE(0)!==0x46546c67)throw new Error('glb가 아님');
 const n=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,20+n)),bin=bytes.subarray(28+n);
 const packed=i=>{const v=gltf.bufferViews[i],m=v.extensions?.[MESHOPT];return m?{data:bin.subarray(m.byteOffset??0,(m.byteOffset??0)+m.byteLength),meshopt:m}:{data:bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength),stride:v.byteStride};};
 const plain=new Map(),view=i=>{let row=plain.get(i);if(!row){const p=packed(i);if(p.meshopt){const m=p.meshopt,out=new Uint8Array(m.count*m.byteStride);MeshoptDecoder.decodeGltfBuffer(out,m.count,m.byteStride,p.data,m.mode,m.filter??'NONE');row={data:out,stride:gltf.bufferViews[i].byteStride??m.byteStride};}else row={data:p.data,stride:p.stride};plain.set(i,row);}return row;};
 // The stored numbers, not normalised: they go back as they came.
 const accessor=i=>{const a=gltf.accessors[i],T=TYPES[a.componentType],w=WIDTH[a.type],{data,stride}=view(a.bufferView),step=a.type==='SCALAR'&&!stride?T.BYTES_PER_ELEMENT:stride||w*T.BYTES_PER_ELEMENT,out=new T(a.count*w),src=new DataView(data.buffer,data.byteOffset,data.byteLength),get={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];
  for(let k=0;k<a.count;k++)for(let c=0;c<w;c++)out[k*w+c]=src[get]((a.byteOffset??0)+k*step+c*T.BYTES_PER_ELEMENT,true);return out;};
 return {gltf,packed,accessor};
}
const scaleOf=type=>({5120:127,5121:255,5122:32767,5123:65535})[type]??1;
const real=(values,a)=>a.normalized?Float32Array.from(values,v=>Math.max(-1,v/scaleOf(a.componentType))):Float32Array.from(values);

function jointPlaces(glb){
 const skin=glb.gltf.skins[0],m=glb.accessor(skin.inverseBindMatrices),places=new Map();
 skin.joints.forEach((node,j)=>{const a=m.subarray(j*16,j*16+16),[a00,a01,a02,,a10,a11,a12,,a20,a21,a22,,tx,ty,tz]=a;
  // position = -(R^-1) t of the inverse bind matrix (rotation and one scale)
  const det=a00*(a11*a22-a12*a21)-a01*(a10*a22-a12*a20)+a02*(a10*a21-a11*a20),inv=[(a11*a22-a12*a21)/det,(a02*a21-a01*a22)/det,(a01*a12-a02*a11)/det,(a12*a20-a10*a22)/det,(a00*a22-a02*a20)/det,(a02*a10-a00*a12)/det,(a10*a21-a11*a20)/det,(a01*a20-a00*a21)/det,(a00*a11-a01*a10)/det];
  places.set(j,{name:glb.gltf.nodes[node].name??'',x:-(tx*inv[0]+ty*inv[3]+tz*inv[6]),y:-(tx*inv[1]+ty*inv[4]+tz*inv[7]),z:-(tx*inv[2]+ty*inv[5]+tz*inv[8])});});
 return places;
}
// One primitive with fewer triangles. metre: units of the file in one metre.
function lighter(glb,primitive,{metre,error,places}){
 const at=primitive.attributes,A=glb.gltf.accessors,position=glb.accessor(at.POSITION),normal=real(glb.accessor(at.NORMAL),A[at.NORMAL]),uv=real(glb.accessor(at.TEXCOORD_0),A[at.TEXCOORD_0]),joints=glb.accessor(at.JOINTS_0),weights=real(glb.accessor(at.WEIGHTS_0),A[at.WEIGHTS_0]);
 const indices=Uint32Array.from(glb.accessor(primitive.indices)),count=position.length/3,normalWidth=WIDTH[A[at.NORMAL].type],head=[...places.values()].find(p=>/(^|:)Head$/.test(p.name));
 const lock=new Uint8Array(count),share=new Map(),skin=[];let face=0,hands=0;
 for(let i=0;i<count;i++){
  let hand=0,skull=0;const own=[];for(let k=0;k<4;k++){const w=weights[i*4+k],j=joints[i*4+k];if(!(w>0))continue;own.push([j,w]);share.set(j,(share.get(j)??0)+w);const name=places.get(j).name;if(/Hand/.test(name))hand+=w;if(/(^|:)Head$|headfront|Jaw|Eye/i.test(name))skull+=w;}skin.push(own);
  const x=(position[i*3]-head.x)/metre,y=(position[i*3+1]-head.y)/metre,z=(position[i*3+2]-head.z)/metre;
  if(hand>=KEPT.hand){lock[i]=1;hands++;}else if(skull>.5&&z>=KEPT.front&&Math.abs(x)<=KEPT.side&&y>=KEPT.low&&y<=KEPT.high){lock[i]=1;face++;}
 }
 // As the hero's: normals .15, paint .3, the share of each joint .5. The metric holds 32 numbers: the joints that carry most.
 const tracked=[...share].sort((a,b)=>b[1]-a[1]).slice(0,26).map(([j])=>j),slot=new Map(tracked.map((j,i)=>[j,5+i])),stride=5+tracked.length,extra=new Float32Array(count*stride);
 for(let i=0;i<count;i++){extra[i*stride]=normal[i*normalWidth];extra[i*stride+1]=normal[i*normalWidth+1];extra[i*stride+2]=normal[i*normalWidth+2];extra[i*stride+3]=uv[i*2];extra[i*stride+4]=uv[i*2+1];for(const [j,w] of skin[i]){const s=slot.get(j);if(s!==undefined)extra[i*stride+s]+=w;}}
 const scale=MeshoptSimplifier.getScale(position,3),limit=error/1000*metre/scale;
 const [fewer]=MeshoptSimplifier.simplifyWithAttributes(indices,position,3,extra,stride,[.15,.15,.15,.3,.3,...tracked.map(()=>.5)],lock,3,limit,['RegularizeLight']);
 const [order,used]=MeshoptEncoder.reorderMesh(Uint32Array.from(fewer),true,false),out=new Uint32Array(fewer.length);for(let i=0;i<out.length;i++)out[i]=order[fewer[i]];
 // Every triangle that lies wholly in the face or a hand is still there (one with two corners on the same spot shows nothing).
 const flat=(a,b)=>a===b||position[a*3]===position[b*3]&&position[a*3+1]===position[b*3+1]&&position[a*3+2]===position[b*3+2];
 const key=(a,b,c)=>{const m=Math.min(a,b,c);return m===a?a+','+b+','+c:m===b?b+','+c+','+a:c+','+a+','+b;},have=new Set();for(let i=0;i<fewer.length;i+=3)have.add(key(fewer[i],fewer[i+1],fewer[i+2]));
 let kept=0;for(let i=0;i<indices.length;i+=3){const a=indices[i],b=indices[i+1],c=indices[i+2];if(!lock[a]||!lock[b]||!lock[c]||flat(a,b)||flat(b,c)||flat(a,c))continue;kept++;if(!have.has(key(a,b,c)))throw new Error('얼굴이나 손의 면이 바뀌었다');}
 return {indices:out,order,used,stats:{before:indices.length/3,after:out.length/3,verticesBefore:count,verticesAfter:used,faceVertices:face,handVertices:hands,keptTriangles:kept}};
}
// The triangle codec may start a triangle at another of its corners; the winding and the order stay.
function sameTriangles(a,b){for(let i=0;i<a.length;i+=3){const r=a[i]===b[i]?0:a[i]===b[i+1]?1:2;for(let k=0;k<3;k++)if(a[i+k]!==b[i+(k+r)%3])return false;}return a.length===b.length;}
// Rebuilds the file: named clips only, given geometry, given pictures. Everything else goes back byte for byte.
export function rewriteGlb(glb,{clips=null,geometry=new Map(),images=null}={}){
 const gltf=structuredClone(glb.gltf),chunks=[],views=[],viewAt=new Map();let size=0,plainSize=0;
 const put=data=>{const pad=(4-size%4)%4;if(pad){chunks.push(Buffer.alloc(pad));size+=pad;}const at=size;chunks.push(Buffer.from(data.buffer,data.byteOffset,data.byteLength));size+=data.byteLength;return at;};
 const room=length=>{const at=Math.ceil(plainSize/4)*4;plainSize=at+length;return at;};
 const old=i=>{if(viewAt.has(i))return viewAt.get(i);const p=glb.packed(i),v=glb.gltf.bufferViews[i],at=put(p.data),row={...structuredClone(v)};if(p.meshopt){row.buffer=1;row.byteOffset=room(v.byteLength);row.extensions[MESHOPT]={...p.meshopt,buffer:0,byteOffset:at};}else{row.buffer=0;row.byteOffset=at;}views.push(row);viewAt.set(i,views.length-1);return views.length-1;};
 const fresh=(values,stride,mode)=>{const bytes=new Uint8Array(values.buffer,values.byteOffset,values.byteLength),count=bytes.length/stride,code=MeshoptEncoder.encodeGltfBuffer(bytes,count,stride,mode,0),check=new Uint8Array(bytes.length);MeshoptDecoder.decodeGltfBuffer(check,count,stride,code,mode,'NONE');if(mode==='TRIANGLES'?!sameTriangles(values,new values.constructor(check.buffer)):!Buffer.from(check).equals(Buffer.from(bytes)))throw new Error('Meshopt가 무손실이 아니다');
  views.push({buffer:1,byteOffset:room(bytes.length),byteLength:bytes.length,...(mode==='ATTRIBUTES'?{byteStride:stride,target:34962}:{target:34963}),extensions:{[MESHOPT]:{buffer:0,byteOffset:put(code),byteLength:code.length,byteStride:stride,count,mode}}});return views.length-1;};
 if(clips)gltf.animations=gltf.animations.filter(a=>clips.includes(a.name));
 const accessors=[],accessorAt=new Map();
 const keep=i=>{if(!accessorAt.has(i)){const a=structuredClone(glb.gltf.accessors[i]);a.bufferView=old(a.bufferView);accessors.push(a);accessorAt.set(i,accessors.length-1);}return accessorAt.get(i);};
 gltf.meshes.forEach((mesh,m)=>mesh.primitives.forEach((p,k)=>{
  const g=geometry.get(m+'/'+k);if(!g){p.indices=keep(p.indices);for(const name in p.attributes)p.attributes[name]=keep(p.attributes[name]);return;}
  const small=g.used<65536,index=small?Uint16Array.from(g.indices):g.indices;
  accessors.push({bufferView:fresh(index,small?2:4,'TRIANGLES'),componentType:small?5123:5125,count:index.length,type:'SCALAR'});p.indices=accessors.length-1;
  for(const name in p.attributes){
   const from=glb.gltf.accessors[p.attributes[name]],values=glb.accessor(p.attributes[name]),w=WIDTH[from.type],T=values.constructor,stride=Math.ceil(w*T.BYTES_PER_ELEMENT/4)*4,lane=stride/T.BYTES_PER_ELEMENT,out=new T(g.used*lane);
   for(let i=0;i<g.order.length;i++)if(g.order[i]!==0xffffffff)for(let c=0;c<w;c++)out[g.order[i]*lane+c]=values[i*w+c];
   const a={...structuredClone(from),bufferView:fresh(out,stride,'ATTRIBUTES'),byteOffset:0,count:g.used};delete a.min;delete a.max;
   if(name==='POSITION'){a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<g.used;i++)for(let c=0;c<3;c++){const v=out[i*lane+c];if(v<a.min[c])a.min[c]=v;if(v>a.max[c])a.max[c]=v;}}
   accessors.push(a);p.attributes[name]=accessors.length-1;
  }
 }));
 for(const skin of gltf.skins??[])if(skin.inverseBindMatrices!==undefined)skin.inverseBindMatrices=keep(skin.inverseBindMatrices);
 for(const a of gltf.animations??[])for(const s of a.samplers){s.input=keep(s.input);s.output=keep(s.output);}
 (gltf.images??[]).forEach((image,i)=>{if(images?.[i]){views.push({buffer:0,byteOffset:put(images[i]),byteLength:images[i].length});image.bufferView=views.length-1;}else if(image.bufferView!==undefined)image.bufferView=old(image.bufferView);});
 gltf.accessors=accessors;gltf.bufferViews=views;gltf.buffers=[{byteLength:Math.ceil(size/4)*4},{byteLength:Math.ceil(plainSize/4)*4,extensions:{[MESHOPT]:{fallback:true}}}];
 const json=Buffer.from(JSON.stringify(gltf)),jsonPad=Buffer.alloc((4-json.length%4)%4,0x20),bin=Buffer.concat(chunks),binPad=Buffer.alloc((4-bin.length%4)%4),h=Buffer.alloc(20),b=Buffer.alloc(8),jl=json.length+jsonPad.length,bl=bin.length+binPad.length;
 h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(28+jl+bl,8);h.writeUInt32LE(jl,12);h.writeUInt32LE(0x4e4f534a,16);b.writeUInt32LE(bl,0);b.writeUInt32LE(0x004e4942,4);
 return Buffer.concat([h,json,jsonPad,b,bin,binPad]);
}
export async function heroWay(bytes,{error=1,clips=null,phone=0,height=null}={}){
 await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
 const glb=readGlb(bytes),{gltf}=glb;if(gltf.skins?.length!==1)throw new Error('뼈대가 하나인 모델만 다룬다');
 let low=Infinity,high=-Infinity;for(const p of gltf.meshes.flatMap(m=>m.primitives)){const a=gltf.accessors[p.attributes.POSITION];low=Math.min(low,a.min[1]);high=Math.max(high,a.max[1]);}
 // The figure is 1.6 to 1.8 m tall whatever unit it was bound in.
 const metre=(high-low)/(height??1.7),places=jointPlaces(glb),geometry=new Map(),parts=[];
 gltf.meshes.forEach((mesh,m)=>mesh.primitives.forEach((p,k)=>{const g=lighter(glb,p,{metre,error,places});parts.push({part:(mesh.name||'mesh')+'/'+k,...g.stats});if(g.stats.after<g.stats.before)geometry.set(m+'/'+k,g);}));
 const names=gltf.animations.map(a=>a.name),kept=clips?names.filter(n=>clips.includes(n)):names,missing=(clips??[]).filter(n=>!names.includes(n)),keysOf=list=>gltf.animations.filter(a=>list.includes(a.name)).reduce((n,a)=>n+a.samplers.reduce((q,s)=>q+gltf.accessors[s.output].count,0),0);
 const out=rewriteGlb(glb,{clips:kept,geometry}),result={glb:out,phone:null,textures:[]};
 if(phone){
  const images=(gltf.images??[]).map(image=>{let data=Buffer.from(glb.packed(image.bufferView).data),size=Math.max(data.readUInt32LE(20),data.readUInt32LE(24));while(size>phone){const t=trimTopLevel(data);data=Buffer.from(t.bytes);size=Math.max(t.width,t.height);}return data;});
  result.phone=rewriteGlb(glb,{clips:kept,geometry,images});result.textures=images;
 }
 const sum=key=>parts.reduce((n,p)=>n+p[key],0);
 result.report={bytes:[bytes.length,out.length,result.phone?.length??null],triangles:[sum('before'),sum('after')],vertices:[sum('verticesBefore'),sum('verticesAfter')],parts,clips:{kept,dropped:names.filter(n=>!kept.includes(n)),missing},keys:[keysOf(names),keysOf(kept)],textures:{full:(gltf.images??[]).map(i=>glb.packed(i.bufferView).data.length),phone:result.textures.map(t=>t.length)}};
 return result;
}

// ---- 화면 비교: 게임의 재질·외곽선 코드로 원본과 결과를 같은 자세, 같은 카메라로 그려 견준다(hero-way-compare.js) ----
// pairs: [이름, 원본, 결과, 찍을 화면(없으면 hero-way-compare.js SHOTS)].
export async function compare(pairs,{chrome,outDir}){
 const project=resolve(import.meta.dirname,'../..'),work=join(outDir,'.compare'),{build}=await import('vite');
 await build({root:project,configFile:false,publicDir:false,logLevel:'error',build:{outDir:work,emptyOutDir:true,assetsDir:'__build',target:'es2022',minify:false,rolldownOptions:{input:{page:resolve(import.meta.dirname,'hero-way-compare.js')},output:{entryFileNames:'__build/page.js'}}}});
 let done;const results=new Promise(r=>done=r),files=new Map();pairs.forEach(([,a,b],i)=>{files.set(`/__cast/${i}/a.glb`,a);files.set(`/__cast/${i}/b.glb`,b);});
 const kinds={js:'text/javascript',json:'application/json',wasm:'application/wasm',glb:'model/gltf-binary',html:'text/html; charset=utf-8'};
 const server=createServer((req,res)=>{
  const url=decodeURIComponent((req.url??'').split('?')[0]),send=(body,kind)=>{res.setHeader('content-type',kinds[kind]??'application/octet-stream');res.end(body);};
  if(files.has(url))return send(files.get(url),'glb');
  if(url==='/__cast/jobs')return send(JSON.stringify(pairs.map(([id,,,shots],i)=>({id,shots,a:`/__cast/${i}/a.glb`,b:`/__cast/${i}/b.glb`}))),'json');
  if(url==='/__cast/page')return send('<!doctype html><meta charset="utf-8"><body><script type="module" src="/__build/page.js"></script>','html');
  if(url==='/__cast/progress'){const text=new URL(req.url,'http://x').searchParams.get('t')??'';process.stdout.write('  … '+text.slice(0,60)+'\n');return send('ok','html');}
  if(url==='/__cast/result'){const parts=[];req.on('data',d=>parts.push(d));req.on('end',()=>{res.end('ok');done(JSON.parse(Buffer.concat(parts).toString('utf8')));});return;}
  // Decoders of the game (public/assets) and the page just built; nothing else.
  const base=url.startsWith('/assets/')?join(project,'public'):work,file=resolve(base,'.'+url);
  if(!inside(file,base)||!existsSync(file)||statSync(file).isDirectory()){res.statusCode=404;return res.end();}
  return send(readFileSync(file),file.split('.').pop());
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const profile=join(outDir,'.chrome');
 const child=spawn(chrome,['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-first-run','--user-data-dir='+profile,'--window-size=900,900',`http://127.0.0.1:${server.address().port}/__cast/page`],{stdio:'ignore'});
 const timer=setTimeout(()=>done({error:'비교 화면이 10분 안에 끝나지 않았다'}),600000);child.on('error',error=>done({error:String(error)}));
 try{return await results;}finally{clearTimeout(timer);child.kill();server.close();await new Promise(r=>setTimeout(r,600));for(const dir of [profile,work])await rm(dir,{recursive:true,force:true}).catch(()=>{});}
}
const inside=(path,parent)=>{const r=relative(parent,path);return !r.startsWith('..')&&!isAbsolute(r);};
export const chromePath=given=>[given,process.env.CHROME,'/opt/pw-browsers/chromium-1243/chrome-linux64/chrome','/usr/bin/google-chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p));

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,...v]=a.slice(2).split('=');return [k,v.join('=')||true];})),[elena,joachim,out]=args.filter(a=>!a.startsWith('--'));
 if(!elena||!joachim||!out){console.error('쓰는 법: node scripts/cast-rig/hero-way.mjs <엘레나.glb> <요아힘.glb> <출력 폴더> [--error=1.0] [--clips=all] [--phone=1024] [--no-compare] [--chrome=…]');process.exit(2);}
 const outDir=resolve(out),assets=resolve(import.meta.dirname,'../../public');
 for(const file of [elena,joachim])if(resolve(dirname(file))===outDir)throw new Error('출력 폴더가 원본이 든 폴더와 같다: 원본은 덮어쓰지 않는다');
 if(inside(outDir,assets)||inside(outDir,resolve(import.meta.dirname,'../../src')))throw new Error('public/과 src/ 안에는 쓰지 않는다: 확인한 뒤 손으로 옮긴다');
 mkdirSync(join(outDir,'compare'),{recursive:true});const report={},pairs=[];
 for(const [id,file,height] of [['apprentice-elena',elena,1.65],['joachim',joachim,1.80]]){
  const bytes=readFileSync(file),made=await heroWay(bytes,{error:Number(flags.error??1),clips:flags.clips==='all'?null:CLIPS[id],phone:Number(flags.phone===true?1024:flags.phone??1024),height});
  writeFileSync(join(outDir,id+'.glb'),made.glb);if(made.phone)writeFileSync(join(outDir,id+'-phone.glb'),made.phone);
  made.textures.forEach((t,i)=>writeFileSync(join(outDir,`${id}-${i}-${createHash('sha256').update(t).digest('hex').slice(0,16)}.ktx2`),t));
  report[id]={source:resolve(file),sha256:createHash('sha256').update(bytes).digest('hex'),...made.report};pairs.push([id,bytes,made.glb]);if(made.phone)pairs.push([id+'-phone',bytes,made.phone]);
  const r=made.report,pc=(a,b)=>`${a.toLocaleString()} → ${b.toLocaleString()} (${Math.round((b/a-1)*100)}%)`;
  console.log(`\n${id}\n  파일 ${pc(r.bytes[0],r.bytes[1])}${r.bytes[2]?`, 폰용 ${r.bytes[2].toLocaleString()}`:''}\n  삼각형 ${pc(...r.triangles)}, 정점 ${pc(...r.vertices)}`);
  for(const p of r.parts)console.log(`    ${p.part}: ${p.before} → ${p.after}, 얼굴 정점 ${p.faceVertices}·손 정점 ${p.handVertices} 고정, 그 안의 면 ${p.keptTriangles}개 그대로`);
  console.log(`  동작 키 ${pc(...r.keys)}, 뺀 동작: ${r.clips.dropped.join(', ')||'없음'}`);if(r.clips.missing.length){console.error(`  경고: 게임이 부르는데 파일에 없는 동작: ${r.clips.missing.join(', ')}`);process.exitCode=1;}
 }
 if(!flags['no-compare']){
  const chrome=chromePath(flags.chrome);
  if(!chrome){console.error('\n크롬을 찾지 못해 화면 비교를 건너뛴다(--chrome=<경로>).');process.exitCode=1;}
  else{
   const result=await compare(pairs,{chrome,outDir});if(result.error){console.error('\n화면 비교 실패:',result.error);process.exitCode=1;}
   else for(const row of result.rows){
    for(const shot of row.shots){const file=join(outDir,'compare',`${row.id}-${shot.name}.png`);writeFileSync(file,Buffer.from(shot.png.split(',')[1],'base64'));delete shot.png;}
    report[row.id]??={};report[row.id].compare=row.shots;const bad=row.shots.filter(s=>s.changed>.01);
    console.log(`\n${row.id} 화면 비교(원본과 나란히: compare/)`);for(const s of row.shots)console.log(`  ${s.name.padEnd(14)} 눈에 띄게(24/255 넘게) 다른 점 ${(s.changed*100).toFixed(2)}% (인물 넓이 중), 평균 차 ${s.mean.toFixed(2)}/255, 가장 큰 무리 ${s.cluster}점`);
    if(bad.length){console.log('  → 1%를 넘은 화면: '+bad.map(s=>s.name).join(', ')+'. 그림을 눈으로 보고, 아니면 --error를 낮춘다.');}
   }
  }
 }
 writeFileSync(join(outDir,'report.json'),JSON.stringify(report,null,1)+'\n');console.log('\n'+outDir);process.exit(process.exitCode??0);
}
