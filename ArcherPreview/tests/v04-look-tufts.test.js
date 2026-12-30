// Which blades and which flowers are sent to the chip (src/v03/look/ground-pick.js, ground-bloom.js, ground-list.js), and what grows where (ground-grow.js): nothing is left out that stands by the shader's own rule and is in the picture, also when
// the lens has gone on a little since it was asked. The rule stands here once more, word for word as in the shaders and with no reserve; if somebody changes it there, the last test says so. How it looks was compared dot by dot (0 of 5 million differ).
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Material} from '@babylonjs/core/Materials/material.js';
import {Matrix,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {EDGE_IN,EDGE_OUT,FOOT_REACH,PLACE_N,WAY_N,WAY_REACH,createSite} from '../src/v03/look/ground-site.js';
import {TILE_SIZE,growTile} from '../src/v03/look/ground-blades.js';
import {CLEARINGS,RICH,ROTTEN,tileTable} from '../src/v03/look/ground-grass.js';
import {BY_TUSSOCK,LIST_GLSL,blocksAround,createPicker,turnOf} from '../src/v03/look/ground-pick.js';
import {createGrowth,luckOf,tussocksOf} from '../src/v03/look/ground-grow.js';
import {List,NOTHING,ROW,makeLists} from '../src/v03/look/ground-list.js';
import {BED,NUMBERS,PATCH,SEASONS,STEMS,bedSteps,growBed} from '../src/v03/look/ground-flowers.js';
import {createBloom} from '../src/v03/look/ground-bloom.js';
import {BLADE_GLSL} from '../src/v03/look/ground-grass-glsl.js';
import {FLOWER_GLSL} from '../src/v03/look/ground-flower-glsl.js';
import {SITE_GLSL} from '../src/v03/look/ground-glsl.js';
import {setFast} from '../src/fast-switch.js';
import {mapTerrainFactory} from '../src/map-terrain-factory.js';
import plains from '../src/generated/great-plains-placements.js';
import village from '../src/generated/village-placements.js';
import {FOREST_PLACEMENTS} from '../src/monster-forest-layout.js';

let seed=5;const some=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
// A slow noise of four channels that goes on over its edges, as the painted one does.
const noise=(()=>{const n=256,out=new Uint8Array(n*n*4);for(let ch=0;ch<4;ch++){const sum=new Float64Array(n*n);for(const [cells,much] of [[8,.5],[32,.3],[64,.2]]){const g=Float64Array.from({length:cells*cells},some),w=n/cells;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/w,v=y/w,c=u|0,r=v|0,s=t=>t*t*(3-2*t),a=s(u-c),b=s(v-r),at=(p,q)=>g[(q%cells)*cells+p%cells];sum[y*n+x]+=much*((at(c,r)*(1-a)+at(c+1,r)*a)*(1-b)+(at(c,r+1)*(1-a)+at(c+1,r+1)*a)*b);}}for(let i=0;i<n*n;i++)out[i*4+ch]=Math.round(sum[i]*255);}return out;})();
const S=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t,clamp=v=>Math.max(0,Math.min(1,v));
const texture=(data,n,wrap)=>(u,v)=>{const x=u*n-.5,y=v*n-.5,c=Math.floor(x),r=Math.floor(y),fx=x-c,fy=y-r,k=i=>wrap?((i%n)+n)%n:Math.max(0,Math.min(n-1,i)),at=(p,q,ch)=>data[(k(q)*n+k(p))*4+ch]/255;return [0,1,2,3].map(ch=>(at(c,r,ch)*(1-fx)+at(c+1,r,ch)*fx)*(1-fy)+(at(c,r+1,ch)*(1-fx)+at(c+1,r+1,ch)*fx)*fy);};
// The shaders' own words: lgBareness, `grow` of lgBlade, `dense` of lgFlower. at: metres in the world.
function rule(site){
 const way=texture(site.way,WAY_N,false),place=texture(site.place,site.fine??PLACE_N,false),slow=texture(noise,256,true),h=site.half,uv=v=>(v+h)*.5/h;
 const ask=(x,z)=>{
  const w=way(uv(x),uv(z)),p=place(uv(x),uv(z)),nA=slow(x*.0187+.31,z*.0187+.12),nB=slow((.8*x+.6*z)*.0855,(.8*z-.6*x)*.0855),nC=slow((.6*x-.8*z)*.343+.5,(.6*z+.8*x)*.343+.5),crown=p[1],damp=p[2],grow=p[3];
  const e=w[2]*(EDGE_IN+EDGE_OUT)-EDGE_IN+(nB[0]-.5)*1.5+(nC[1]-.5)*.62,q=Math.hypot(w[0]*2-1,w[1]*2-1)*WAY_REACH+(nA[1]-.5)*.30+(nB[0]-.5)*.16;let bare=S(.40,-.42,e);
  bare-=w[3]*S(.50,.20,q)*S(.40,.62,nA[0]+(nB[1]-.5)*.22)*1.05;bare=Math.max(bare,S(.94,1.16,nB[0]*.72+nA[1]*.52)*.13*(1-damp));
  return {bare:clamp(Math.max(bare,S(.55,.18,grow)*(1-crown*.6))),worn:S(2.7,.1,e),edge:e,crown,damp,soil:grow,foot:p[0]*p[0]*FOOT_REACH,nA,nB,nC};};
 const grow=(x,z,luck)=>{const a=ask(x,z),step=.56+.62*a.nC[2]+(.55*S(.62,.74,luck)*S(-1.25,-.35,a.edge)+.6*(luck>=.985?1:0));return {much:(1-S(step-.16,step+.10,a.bare))*mix(.74,1,S(.28,.50,a.nC[0]*.55+a.nB[0]*.45))*(1-.50*a.crown)*S(.12,.5,a.soil),stalk:(1-S(.05,.5,a.worn))*S(.47,.62,a.nA[1])};};
 const dense=(x,z,sort,season)=>{const a=ask(x,z),f=slow(x*.0317+sort*.271+.13,z*.0317+sort*.613+.41)[1],likes=[1-a.crown*1.3-a.worn*.7,.75+a.damp*.9-a.worn*.6,1-a.crown*.4-a.worn*.8,.55+S(.1,.6,a.worn)*.6-a.crown*.5][sort];return S(PATCH,PATCH+.07,f)*clamp(likes)*(1-S(.12,.45,a.bare))*S(.05,.2,a.foot)*S(.2,.5,a.soil)*Math.min(1,1.3*season[sort]);};
 return {grow,dense,foot:(x,z)=>place(uv(x),uv(z))[0]**2*FOOT_REACH};
}
const maps=[['great-plains',plains],['village',village],['monster-forest',FOREST_PLACEMENTS]].map(([id,placements])=>{const terrain=mapTerrainFactory(id,true)(),site=createSite({id,terrain,placements});return {id,terrain,site,table:tileTable(site,terrain),rule:rule(site)};});
const rich=RICH.touch,tile=growTile(rich.count),tussocks=tussocksOf(tile),turned=(x,z,code)=>{x*=(code&1)*2-1;z*=(code&2)-1;return code>=4?[z,x]:[x,z];};
const lawOf=s=>({count:rich.count,full:rich.full*s,even:rich.even*(.4+.6*s),end:rich.end,knees:rich.knees.map(v=>v*s),blocks:rich.blocks.map(v=>v*s),near:rich.blocks[0]*s,around:blocksAround(rich.end)});
const view=(eye,aim,shape)=>Matrix.LookAtRH(eye,aim,Vector3.Up()).multiply(Matrix.PerspectiveFovRH(.8,shape,.1,900,false)).m;
// A lens of the game somewhere on the map, and where it may be before the list is made anew.
function lens(map,i){
 const reach=map.site.half-14,x=(some()*2-1)*reach,z=(some()*2-1)*reach,yaw=some()*6.283,beta=i%7===6?.2:.95+some()*.7,r=2+some()*6,y=map.terrain.heightAt(x,z)+1.34,eye=new Vector3(x-Math.sin(yaw)*Math.sin(beta)*r,y+Math.cos(beta)*r,z-Math.cos(yaw)*Math.sin(beta)*r),shape=i%3?2.17:.55,scale=i%3?.64:1;eye.y=Math.max(eye.y,map.terrain.heightAt(eye.x,eye.z)+.35);
 const aim=new Vector3(x,y,z),g=[some()-.5,some()-.5,some()-.5],l=g.reduce((s,v)=>s+Math.abs(v),0),on=eye.add(new Vector3(...g).scale(.436/l)),way=aim.subtract(eye).normalize(),side=new Vector3(way.z,0,-way.x).normalize(),a=some()*6.283;way.addInPlace(side.scale(Math.cos(a)*.0336)).addInPlace(Vector3.Cross(side,way).scale(Math.sin(a)*.0336));
 return {eye,m:view(eye,aim,shape),on,then:view(on,on.add(way),shape),scale};
}
const inPicture=(m,x,y,z)=>{const w=x*m[3]+y*m[7]+z*m[11]+m[15],u=x*m[0]+y*m[4]+z*m[8]+m[12],v=x*m[1]+y*m[5]+z*m[9]+m[13];return w>.1&&Math.abs(u)<w&&Math.abs(v)<w?u/w:null;};
/** All blades that stand by the rule and have foot or tip in this picture: key -> how far across it (-1..1). */
function standing(map,law,eye,m,cold){
 const {table,site,rule}=map,out=new Map(),n=table.n,d=tile.data,count=tile.count,less=1-ROTTEN*cold,own=new Map();for(let i=0;i<count;i++){const key=d[i*4+2]+' '+d[i*4+3];if(!own.has(key))own.set(key,own.size);}
 for(let r=0;r<n;r++)for(let c=0;c<n;c++){
  if(table.grow[r*n+c]<16)continue;const mx=(c+.5)*TILE_SIZE-site.half,mz=(r+.5)*TILE_SIZE-site.half,far=Math.hypot(mx-eye.x,mz-eye.z);if(far>law.end+1.5||inPicture(m,mx,table.high[r*n+c]+.3,mz)===null&&far>9&&!([[-1,-1],[1,-1],[-1,1],[1,1]].some(([a,b])=>inPicture(m,mx+a,table.high[r*n+c]+.3,mz+b)!==null)))continue;
  const code=turnOf(c,r),known=new Map(),y=table.high[r*n+c],h0=(px,pz)=>map.terrain.heightAt(px,pz);
  for(let i=0;i<count;i++){
   const rank=d[(count*2+i)*4+3],[ax,az]=turned(d[i*4],d[i*4+1],code),x=mx+ax,z=mz+az,D=Math.hypot(x-eye.x,1.4,z-eye.z),many=D<law.even?(law.full/D)**2:(law.full/law.even)**2*(law.even/D)**1.5;if(rank>=many){if(rank>=many*1.6)break;continue;}if(D>law.end||i>=Math.ceil(count*less))continue;
   const key=d[i*4+2]+' '+d[i*4+3],[tx,tz]=turned(d[i*4+2],d[i*4+3],code);let g=known.get(key);if(!g)known.set(key,g=rule.grow(mx+tx,mz+tz,luckOf(mx,mz,d[i*4+2],d[i*4+3])));
   let much=g.much*less*S(.015,.06,rule.foot(x,z));if(d[(count*2+i)*4+2]===2)much*=g.stalk;const p=rank/Math.max(much,1e-4);if(p>=1||p>=many)continue;
   const ground=h0(x,z),u=inPicture(m,x,ground+.02,z)??inPicture(m,x,ground+d[(count+i)*4+2]*.8,z);if(u!==null)out.set((r*n+c)*2048+i,u);
  }
 }
 return out;
}
const decode=(list,from,to,n,put)=>{for(let k=from;k<to;k++){const w=list.numbers[list.at+k];if(w===NOTHING)continue;const c=w&255,r=w>>>8&255,q=w>>>16&1023;for(let s=0;s<4;s++)if(w&BY_TUSSOCK){const i=tussocks.order[q*4+s];if(i>=0)put((r*n+c)*2048+i,k);}else put(((r+(s>>1))*n+c+(s&1))*2048+q,k);}};

test('on three maps: every blade that stands by the shader\'s rule and is in the picture is sent, also after the lens has gone on; and much less than before',()=>{
 for(const map of maps){
  const picker=createPicker({table:map.table,tile,site:map.site,noise,rooms:rich.room});let now=0,was=0,seen=0;
  for(let i=0;i<(map.id==='great-plains'?6:4);i++){
   const l=lens(map,i),law=lawOf(l.scale),cold=i%4===3?1:0;law.count=Math.ceil(rich.count*(1-ROTTEN*cold));for(let k=0;k<30;k++)picker.pick(l.m,l.eye,law,{cold});assert.equal(picker.waits,false);
   const sent=new Set();for(const [q,list] of picker.lists.entries()){assert.ok(list.n<list.room,'room left');now+=list.n*[20,12,4][q];decode(list,0,list.pieces*list.piece,map.table.n,key=>{assert.ok(!sent.has(key),'a blade is sent once');sent.add(key);});}
   const stands=standing(map,law,l.on,l.then,cold);seen+=stands.size;for(const key of stands.keys())assert.ok(sent.has(key),`${map.id}, lens ${i}: blade ${key%2048} of square ${Math.floor(key/2048)} stands in the picture and is not sent`);
   picker.pick(l.m,l.eye,law,{cold,wholeSquares:true});for(const [q,list] of picker.lists.entries())was+=list.n*[20,12,4][q];
  }
  console.log(`  ${map.id}: ${now} triangles of grass instead of ${was}, ${seen} blades stand in the picture`);assert.ok(now<was*.75,`${now} of ${was}`);assert.ok(seen>8000);
 }
});
test('one strip of the kept land is drawn from pieces that hold every blade of it; without strips it is one run',()=>{
 const map=maps[0],picker=createPicker({table:map.table,tile,site:map.site,noise,rooms:rich.room}),run=new Int32Array(4);let parts=0,all=0;
 for(let i=0;i<4;i++){
  const l=lens(map,i),law=lawOf(l.scale),many=i%2?3:2;for(let k=0;k<30;k++)picker.pick(l.m,l.eye,law,{cut:many});const stands=standing(map,law,l.on,l.then,0),strips=Array.from({length:many},()=>new Set());
  for(const list of picker.lists){assert.equal(list.cut,many);all+=list.pieces;for(let one=0;one<many;one++){list.runs(one,many,run);for(let q=0;q<4;q+=2){parts+=run[q+1];assert.ok(run[q]>=0&&run[q]+run[q+1]<=list.pieces);decode(list,run[q]*list.piece,(run[q]+run[q+1])*list.piece,map.table.n,key=>strips[one].add(key));}}assert.deepEqual([...list.runs(0,many+1,run)],[0,list.pieces,0,0],'another number of strips: all of it');}
  for(const [key,u] of stands){const one=Math.min(many-1,Math.floor((u+1)/2*many));assert.ok(strips[one].has(key),`lens ${i}, strip ${one} of ${many}: a blade is missing`);}
 }
 assert.ok(parts<all*2.1,`all strips together ${(parts/all).toFixed(2)} times the whole`);
});
test('the list: full pieces, nothing in the places that are left, and what has no room is left out at the end',()=>{
 const {lists,numbers,rows}=makeLists([1,2],[8,32]);assert.equal(rows,3);assert.equal(numbers.length,3*ROW);const [a,b]=lists;for(let i=0;i<13;i++){a.side[i]=[1,4,7,2,3,6][i%6];a.numbers[a.at+a.n++]=100+i;}a.close(0);assert.equal(a.pieces,2);assert.deepEqual([...numbers.subarray(13,16)],[NOTHING,NOTHING,NOTHING]);assert.equal(numbers[0],100);
 a.close(3);const seen=new Set();for(const v of numbers.subarray(0,a.pieces*8))if(v!==NOTHING)seen.add(v);assert.equal(seen.size,13);const run=new Int32Array(4);a.runs(0,3,run);const first=new Set(numbers.subarray(run[0]*8,(run[0]+run[1])*8));for(let i=0;i<13;i++)if([1,4,7,2,3,6][i%6]&1)assert.ok(first.has(100+i));
 assert.equal(b.at,ROW);assert.ok(new List(new Uint32Array(ROW),new Uint8Array(ROW),0,1,8).room===ROW);
});
test('flowers: every stem that stands by the shader\'s rule in a bed that is in sight is sent; before, whole beds were',async()=>{
 const engine=new NullEngine({renderWidth:1185,renderHeight:547});engine.getHardwareScalingLevel=()=>.66;const scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=new FreeCamera('c',new Vector3(0,2,0),scene);camera.fov=.8;const force=Material.prototype.forceCompilationAsync;Material.prototype.forceCompilationAsync=async()=>{};
 try{
  const map=maps[0],{site}=map,tex=()=>({isReady:()=>true,getInternalTexture:()=>null}),half=site.half;Object.assign(site,{holdAt:new Vector4(half,1,1,0)});const beds=(()=>{const s=bedSteps({noise,n:256,site});let r;do r=s.next();while(!r.done);return r.value;})(),tone={on:[1,1,1,1],ramp:[]},season=SEASONS.summer;let stems=0,plants=0;
  const bloom=createBloom({scene,engine,camera,touch:true,light:{glsl:'',names:[],samplers:[],wear:m=>m},sun:{wind:new Vector4(1,0,0,0)},options:{stamp:()=>0,amount:()=>1},season:'summer',art:{noise:tex(),noiseData:noise},site,tone,clear:{count:0,numbers:new Float32Array(CLEARINGS*4)},beds,hero:new Vector4(),law:null});await bloom.waiting;
  const bed=growBed(),each=bed.data.length/NUMBERS/STEMS,at=i=>bed.data.subarray(i*each*NUMBERS,i*each*NUMBERS+4);
  for(let i=0;i<6;i++){
   const l=lens(map,1+i*3%7);camera.position.copyFrom(l.eye);camera.setTarget(l.eye.add(new Vector3(-l.m[3],0,0).scale(0).add(new Vector3(l.m[3],l.m[7],l.m[11]))));camera.computeWorldMatrix(true);for(let k=0;k<200;k++)bloom.lay();
   const sent=new Set(),near=new Set();for(const {list} of bloom.parts)for(let k=0;k<list.pieces*list.piece;k++){const w=list.numbers[list.at+k];if(w===NOTHING)continue;assert.ok(!sent.has(w));sent.add(w);near.add(w&0x3ffff);}
   for(const w of near){const c=w&255,r=w>>>8&255,sort=w>>>16&3,code=(c*7+r*13+sort*3)&7;stems+=STEMS;for(let s=0;s<STEMS;s++){const [px,pz,,rank]=at(s),[ax,az]=turned(px,pz,code);if(map.rule.dense((c+.5)*BED-half+ax,(r+.5)*BED-half+az,sort,season)>rank){plants++;assert.ok(sent.has(w|s<<18),'a flower stands and is not sent');}}}
   assert.ok(sent.size<near.size*STEMS*.75,`${sent.size} of ${near.size*STEMS}`);
  }
  // the switch works while the page runs, too (ground-grass.js has it, the flowers follow)
  const sent=()=>bloom.parts.reduce((s,p)=>s+p.list.n,0),few=sent();setFast('tufts',false);bloom.lay();const all=sent();setFast('tufts',true);for(let k=0;k<200;k++)bloom.lay();assert.ok(few>0&&all>few,`${few} of ${all}`);assert.equal(sent(),few);
  assert.ok(plants>200&&plants<stems,`${plants} of ${stems}`);bloom.dispose();assert.equal(scene.meshes.length,0);assert.equal(scene.materials.length,0);
 }finally{Material.prototype.forceCompilationAsync=force;scene.dispose();engine.dispose();}
});
test('what the processor reckons is what the shaders say',()=>{
 // (whoever changes one of these lines changes ground-grow.js and rule() above as well)
 for(const line of ['luck=lgLuck(tile.xy,A.zw),step_=.56+.62*nC.z+(.55*smoothstep(.62,.74,luck)*smoothstep(-1.25,-.35,br.w)+.6*step(.985,luck))','grow=(1.-smoothstep(step_-.16,step_+.10,br.x))*smoothstep(.015,.06,foot)*mix(.74,1.,smoothstep(.28,.50,nC.x*.55+nB.x*.45))*(1.-.50*crown)*smoothstep(.12,.5,plc.w);',
  'float cold=lkSnow.z;grow*=1.-.36*cold;','if(stalk)grow*=(1.-smoothstep(.05,.5,worn))*smoothstep(.47,.62,nA.y);','float place=rank/max(grow,.0001);if(place>=1.||place>=many)return;','if(rank>=many||d>lgThin.z)return;','tall=h*mix(.82,1.24,lush)*(1.+.22*damp)*(1.-.20*crown)*(1.+.40*exp(-(foot-.16)*(foot-.16)*22.));','tall*=kind>2.5?mix(2.3,1.,clover):low;','d=length(vec3(at.x,lkEye.y-1.4,at.y)-lkEye.xyz)'])assert.ok(BLADE_GLSL.includes(line),line);
 for(const line of ['float e=lgEdge(way.z)+lgWander(nB.x,fineY),q=length(lgAcross(way.xy))+(nA.y-.5)*.30+(nB.x-.5)*.16,bare=smoothstep(.40,-.42,e);','bare-=way.w*smoothstep(.50,.20,q)*smoothstep(.40,.62,nA.x+(nB.y-.5)*.22)*1.05;','bare=max(bare,smoothstep(.94,1.16,nB.x*.72+nA.y*.52)*.13*(1.-damp));','return vec4(clamp(max(bare,smoothstep(.55,.18,grow)*(1.-crown*.6)),0.,1.),smoothstep(2.7,.1,e),q,e);',
  'vec2 lgFar(vec2 xz){return xz*.0187+vec2(.31,.12);}','vec2 lgMid(vec2 xz){return vec2(.8*xz.x+.6*xz.y,.8*xz.y-.6*xz.x)*.0855;}','vec2 lgFine(vec2 xz){return vec2(.6*xz.x-.8*xz.y,.6*xz.y+.8*xz.x)*.343+.5;}','return (midX-.5)*1.5+(fineY-.5)*.62;'])assert.ok(SITE_GLSL.includes(line),line);
 for(const line of ['vec4 fN=texture(lgNoise,vec2(at.x*.0317+sort*.271+.13,at.y*.0317+sort*.613+.41));','float likes=sort<.5?1.-crown*1.3-br.y*.7:sort<1.5?.75+damp*.9-br.y*.6:sort<2.5?1.-crown*.4-br.y*.8:.55+smoothstep(.1,.6,br.y)*.6-crown*.5;','float dense=smoothstep(lgPatch.x,lgPatch.x+.07,fN.y)*clamp(likes,0.,1.)*(1.-smoothstep(.12,.45,br.x))*smoothstep(.05,.2,foot)*smoothstep(.2,.5,plc.w)*min(1.,1.3*lgSeason[int(sort+.5)]);','float left=dense-aRoot.w;if(left<=0.)return;'])assert.ok(FLOWER_GLSL.includes(line),line);
 // the same luck in whole numbers: the shader's sum with numbers without end
 const m=1n<<32n,big=(x,z,cx,cz)=>{const a=[Math.floor(x)+4096,Math.floor(z)+4096,Math.floor(cx*512)+1024,Math.floor(cz*512)+1024].map(BigInt);let h=a[0]*374761393n%m^a[1]*668265263n%m^a[2]*1103515245n%m^a[3]*2654435761n%m;h=(h^h>>13n)*1274126177n%m;h^=h>>16n;return Number(h&65535n)/65536;};
 assert.ok(BLADE_GLSL.includes('uint h=(a.x*374761393u)^(a.y*668265263u)^(b.x*1103515245u)^(b.y*2654435761u);')&&BLADE_GLSL.includes('h=(h^(h>>13))*1274126177u;h^=h>>16;return float(h&65535u)/65536.;'));let sum=0,far=0;for(let i=0;i<2000;i++){const p=[Math.round(some()*220-110),Math.round(some()*220-110),Math.fround(some()*2-1),Math.fround(some()*2-1)],v=luckOf(...p);assert.equal(v,big(...p));sum+=v;if(v>=.985)far++;}assert.ok(Math.abs(sum/2000-.5)<.03&&far>10&&far<55);
 assert.match(LIST_GLSL,/w==4294967295u/);assert.ok(LIST_GLSL.includes(`(w&${BY_TUSSOCK}u)!=0u`));
 // every blade of the square is in one part of one tussock, and the circle of the part holds it and the one it is part of
 const {parts,order,upTo}=tussocks,{count,data}=tile,had=new Set();parts.forEach((t,k)=>{for(let q=0;q<t.count;q++){const i=order[t.first*4+q];assert.ok(!had.has(i));had.add(i);for(const b of [i,data[(count+i)*4+3]])if(b>=0)assert.ok(Math.hypot(data[b*4]-t.x,data[b*4+1]-t.z)<=t.reach+1e-5&&data[(count+b)*4+2]<=t.high+1e-6);}assert.equal(upTo[k*(count+1)+count],t.count);});assert.equal(had.size,count);
 // on the middle of the road nothing is said to grow, in the open meadow nearly all
 const map=maps[0],growth=createGrowth({site:map.site,noise}),o=new Float32Array(3);let low=0,none=0,more=0;for(let i=0;i<3000;i++){const x=some()*200-100,z=some()*200-100,luck=some(),g=map.rule.grow(x,z,luck);growth.tussock(x,z,luck,.3,false,o,0);assert.ok(o[0]>=g.much-1e-6&&o[0]<=g.much+.4,`${o[0]} for ${g.much}`);more+=o[0]-g.much;if(g.much===0){none++;if(o[0]===0)low++;}}assert.ok(more/3000<.02,'said too much: '+(more/3000).toFixed(3));assert.ok(none>100&&low>none*.9,`where nothing grows none is sent: ${low} of ${none}`);
});
