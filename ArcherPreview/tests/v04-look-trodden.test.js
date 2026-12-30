// Footprints in the ground (0.4, 2026-12-30): what a sole looks like is looked up in one small picture (src/v03/look/trace-soles.js) instead of being worked out in the ground's program, and only the squares of the ground in which somebody has trodden wear the program
// that knows prints (src/v03/look/ground-trodden.js). The pictures were compared dot by dot with the real programs in a graphics library (twelve situations: every kind of foot, dry, wet, in snow, one over the other: .00 to .09 of 255 apart), which is not done here. Here: the picture of
// soles says what the formula in the shader says, and as sharply; no print lies outside the squares that are drawn; what nobody can see any more goes; the ground itself never waits for the program with prints.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {CreateGround} from '@babylonjs/core/Meshes/Builders/groundBuilder.js';
import {KNOWS,createGroundCover,createGroundTone} from '../src/v03/look/ground-cover.js';
import {createTrodden,netOf} from '../src/v03/look/ground-trodden.js';
import {LOOK_LIGHT_GLSL} from '../src/v03/look/sky-glsl.js';
import {GRASS_GLSL,PRINT_GLSL,TRACE_GLSL} from '../src/v03/look/trace-glsl.js';
import {ACROSS,PER_METRE,REACH,SLOTS,SOLE,createTraceMap} from '../src/v03/look/trace-map.js';
import {soleAt} from '../src/v03/look/trace-shape.js';
import {SOLES,soleNumbers} from '../src/v03/look/trace-soles.js';

// The shader's own trSole (trace-glsl.js), asked by a graphics library at 22 places of each sole, those next to its edge: x, y in lengths of the sole, then: how far to the edge, straight away from it, weight. Boot, shoe, paw, hoof.
const SAID=[
 [[.1944,.2031,-.003,.999,.045,.86],[.1676,.3621,.003,.924,.383,.86],[-.1926,.0799,.006,-.982,-.192,.86],[.0078,-.259,-.027,0,1,1],[-.1007,-.1509,.041,-.615,-.789,.86],[.0612,.4478,-.043,.355,.935,.86],[-.0697,.5214,.066,-.707,.707,.86],[-.0716,.2763,-.1,-.926,.377,.86],[.2282,.4633,.106,.909,.417,.86],[-.2909,.1972,.107,-1,.021,.86],[-.2999,.1688,.11,-1,-.014,.86],[.1971,-.1793,.111,.824,.566,1],[-.1184,-.5894,.119,-.51,-.86,1],[.2184,-.1469,.121,.876,-.483,.86],[.0169,-.6213,.122,.075,-.997,1],[-.292,.2616,.128,-.996,.095,.86],[-.2514,-.459,.133,-.938,-.346,1],[-.2902,-.4685,.173,-.945,-.328,1],[.3368,-.0308,.175,.974,-.227,.86],[.0037,.3193,-.176,-.235,.972,.86],[.3787,.2114,.186,1,.031,.86],[-.0077,.2883,-.191,-.472,.881,.86]],
 [[-.1742,-.014,.006,-.941,-.187,.915],[.1035,-.4633,.009,.732,-.682,1],[.1837,-.0123,.025,.942,-.273,.918],[.1984,.0025,.034,.953,-.265,.94],[-.179,-.3778,.037,-.975,-.2,.998],[-.147,-.4613,.041,-.84,-.542,1],[-.1044,-.2375,-.043,-.923,-.099,.901],[-.2434,.0449,.061,-.979,-.162,.98],[-.1111,.2586,-.062,-.975,.224,1],[.217,-.3091,.076,.989,.057,.982],[.111,.2844,-.08,.937,.348,1],[-.0916,.2669,-.08,-.958,.287,1],[-.266,.0525,.082,-.984,-.146,.984],[.0585,-.0085,-.094,.702,-.535,.924],[-.0582,-.0342,-.104,-.731,.002,.879],[.0015,.3697,-.124,-.278,.961,1],[.3138,.0735,.126,.992,-.126,.992],[-.009,-.2758,-.134,.135,-.659,.956],[.323,.0789,.134,.993,-.117,.993],[-.3353,.0853,.146,-.994,-.103,.995],[-.0498,.0946,-.15,-.844,-.537,.996],[.0298,.338,-.158,.232,.973,1]],
 [[.4176,.1008,-.009,.983,.186,1],[-.2449,-.0001,.012,.975,-.222,1],[-.1232,.0033,.015,-.344,.939,.85],[-.2738,-.1353,.016,-.931,.364,.85],[.1383,.4325,-.017,.161,.987,1],[-.1391,-.3606,-.018,-.464,-.886,.85],[-.0896,.4567,.018,.567,.823,1],[-.2835,-.1434,.022,-.95,.314,.85],[.0457,.4247,.025,-.872,.49,1],[-.1383,.1592,-.028,-.175,-.985,1],[-.1951,.2732,-.029,-.996,-.091,1],[.3099,-.1706,.042,.988,.155,.85],[-.0636,-.0405,-.044,-.234,.972,.85],[-.4351,-.0882,.048,-.872,-.489,1],[.4922,.0858,.063,.998,.061,1],[-.1484,.2763,-.079,-.966,-.258,1],[-.1524,-.2751,-.082,-.776,-.631,.85],[.1227,.3618,-.085,-.279,.96,1],[.3552,-.1998,.085,1,.001,.85],[-.0906,.6747,.092,.702,.713,1],[-.1143,-.1121,-.095,-.618,.786,.85],[.5291,.0361,.1,.999,-.045,1]],
 [[.358,-.4311,.001,0,-1,1],[.3129,.1318,-.035,-.919,-.388,1],[-.3008,-.3165,-.036,.998,-0,1],[-.35,.0329,-.047,.993,-.093,1],[.3723,.3559,.051,.722,.69,1],[-.4063,.023,-.057,-.997,.056,1],[.1052,.3467,-.058,-.29,-.955,1],[-.3408,.1247,-.058,.937,-.343,1],[.3491,-.3692,-.061,0,-1,1],[-.0112,-.3923,-.061,-1,0,.8],[-.259,-.3655,-.065,-.997,0,.4],[-.3765,.0317,-.074,.995,-.084,1],[.349,-.2813,-.074,.998,0,1],[-.5329,.0908,.076,-.984,.168,1],[-.3248,.4378,.081,-.595,.802,1],[-.4863,-.3004,.083,-.999,0,1],[-.4727,.289,.09,-.852,.521,1],[-.483,-.3671,.093,-.999,0,1],[-.3335,.4482,.094,-.596,.801,1],[-.1729,-.4764,.097,.996,-0,1],[.5415,-.1796,.118,.999,0,1],[-.4579,.3647,.121,-.781,.622,1]]];
/** the number of the text that was asked */
const ASKED='9a3804a5c966';
const sole=()=>TRACE_GLSL.slice(TRACE_GLSL.indexOf('\nvec3 trEgg('),TRACE_GLSL.indexOf('\nhighp uint trAt('));
test('the picture of soles says what the formula of the shader says',()=>{
 const now=createHash('sha1').update(sole().replace(/\s+/g,'')).digest('hex').slice(0,12);assert.equal(now,ASKED,`trSole (trace-glsl.js, the full program) says something else than when the picture of soles was made after it. Bring the change over into soleAt (trace-soles.js), then set ASKED to '${now}' and SAID to what it says now`);
 SAID.forEach((rows,kind)=>{for(const [x,y,d,ax,ay,part] of rows){const s=soleAt(kind,x,y),what=`sole ${kind} at ${x} ${y}`;assert.ok(Math.abs(s[0]-d)<.002,`${what}: ${s[0].toFixed(4)} from the edge, the shader says ${d}`);assert.ok(Math.hypot(s[1]-ax,s[2]-ay)<.02,`${what}: away ${s[1].toFixed(3)} ${s[2].toFixed(3)}, ${ax} ${ay}`);assert.ok(Math.abs(s[3]-part)<.01,`${what}: weight ${s[3]}, ${part}`);}});
});
test('it is as sharp as the formula: a print\'s edge lies within half a millimetre of where it was worked out',()=>{
 const {wide,high,ACROSS,ALONG,KINDS}=SOLES,words=soleNumbers(),back=h=>{const e=(h>>10)&31,m=h&1023;return (h&0x8000?-1:1)*(e?(1+m/1024)*2**(e-15):0);},dot=(c,r)=>back(words[(r*wide*KINDS+c)*4]);assert.equal(words.length,wide*high*KINDS*4);
 for(const [kind,long] of [[SOLE.boot,.27],[SOLE.shoe,.23],[SOLE.paw,.10],[SOLE.hoof,.14]]){let seen=0,wrong=0,most=0;
  for(let i=0;i<20000;i++){const x=((i*.754877666)%1*2-1)*.6,y=((i*.569840291)%1*2-1)*.8,d=soleAt(kind,x,y)[0];if(Math.abs(d)*long>.012)continue;const u=(x/ACROSS*.5+.5)*wide-.5,v=(y/ALONG*.5+.5)*high-.5,c=Math.floor(u),r=Math.floor(v),a=u-c,b=v-r,o=kind*wide+c,got=(dot(o,r)*(1-a)+dot(o+1,r)*a)*(1-b)+(dot(o,r+1)*(1-a)+dot(o+1,r+1)*a)*b,e=Math.abs(got-d)*long*1000;seen++;if(e>.5)wrong++;most=Math.max(most,e);}
  // (a horse's iron and what lies between its branches are two heights side by side: there the two differ by one dot of the picture, 1.7 mm)
  assert.ok(seen>400,'places at the edge: '+seen);assert.ok(wrong/seen<(kind===SOLE.hoof?.12:.01),`sole ${kind}: ${wrong} of ${seen} places more than half a millimetre off, most ${most.toFixed(2)} mm`);}
});
test('nothing of a print stands in the lean program twice, and a blade of the meadow is told only what it asks',()=>{
 assert.equal(PRINT_GLSL.split('textureLod(lkSoles').length,2,'one place where a sole is looked up');assert.ok(!/trEgg|trSole\(int/.test(PRINT_GLSL));for(const name of ['lkTraceOf(','lkTraceBare(','lkTraceDeep(','lkTraceMore','lkTraceShade','lkTraceGrain','trIds'])assert.ok(PRINT_GLSL.includes(name),name);
 assert.ok(!/undefined|NaN|\/\//.test(PRINT_GLSL+GRASS_GLSL));for(const [a,b] of ['()','{}','[]'])for(const text of [PRINT_GLSL,GRASS_GLSL])assert.equal(text.split(a).length,text.split(b).length);assert.ok(GRASS_GLSL.includes('vec3 lkTraceGrass(vec2 xz)')&&!/lkTraceDeep|lkTraceOf/.test(GRASS_GLSL)&&GRASS_GLSL.length<TRACE_GLSL.length/5);
});

// ---- only where somebody has trodden
const put=(map,x,z,{t=0,kind=SOLE.boot,long=.27,snow=0,earth=0,frost=0,now=0}={})=>map.put(x,z,Math.sin(t),Math.cos(t),kind,long,1,.9,0,0,0,snow,earth,frost,now);
function field({size=288,parts=216}={}){
 const engine=new NullEngine(),scene=new Scene(engine),ground=CreateGround('land',{width:size,height:size,subdivisions:parts},scene);ground.setVerticesData(VertexBuffer.PositionKind,ground.getVerticesData(VertexBuffer.PositionKind).slice(),false);
 let list=new Uint32Array(0);engine.updateDynamicIndexBuffer=(buffer,indices)=>{list=indices.slice();};const net=netOf(ground),map=createTraceMap(),at=new Float32Array([0,0,1,.001]),pieces=createTrodden({scene,ground,net,trace:{map,at},material:new StandardMaterial('paint',scene)}),p=ground.getVerticesData(VertexBuffer.PositionKind);
 // whether a place lies in one of the triangles that are drawn
 const drawn=(x,z)=>{for(let i=0;i<pieces.count*3;i+=6){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let k=0;k<6;k++){const v=list[i+k]*3;x0=Math.min(x0,p[v]);x1=Math.max(x1,p[v]);z0=Math.min(z0,p[v+2]);z1=Math.max(z1,p[v+2]);}if(x>=x0-1e-6&&x<=x1+1e-6&&z>=z0-1e-6&&z<=z1+1e-6)return true;}return false;};
 return {engine,scene,ground,net,map,at,pieces,drawn,look(x,z){at[0]=x;at[1]=z;for(let i=0;i<4;i++)pieces.lay(true);}};
}
test('every place in which a print can be seen lies in a square that is drawn, wherever she goes; and there are few of them',()=>{
 const {engine,map,pieces,drawn,look,net}=field();assert.equal(net.side,217);assert.ok(Math.abs(net.step-4/3)<1e-6);look(3,-7);assert.equal(pieces.count,0);assert.equal(pieces.mesh.isEnabled(false),false,'nobody has trodden: not drawn at all');
 let x=-60,z=20,turn=1,k=0;for(let walk=0;walk<9;walk++){
  for(let i=0;i<40;i++){turn+=Math.sin(k*1.7)*.4;if(Math.hypot(x,z)>100)turn=Math.atan2(-x,-z);x+=Math.sin(turn)*.7;z+=Math.cos(turn)*.7;k++;put(map,x,z,{t:turn,kind:k%5,long:[.27,.23,.1,.14,.34][k%5]});}
  look(x,z);assert.equal(pieces.mesh.isEnabled(false),true);let asked=0;
  for(let c=0;c<ACROSS;c++)for(let r=0;r<ACROSS;r++){const X=x-REACH+(c+.5)/PER_METRE,Z=z-REACH+(r+.5)/PER_METRE;if(Math.hypot(X-x,Z-z)>REACH-.2||!map.at(X,Z).length)continue;const lies=map.at(X,Z).some(id=>{const [a,b]=map.where(id);return Math.hypot(a-X,b-Z)<1;});if(!lies)continue;asked++;assert.ok(drawn(X,Z),`a print at ${X.toFixed(2)} ${Z.toFixed(2)} lies outside what is drawn`);}
  assert.ok(asked>100);assert.ok(pieces.count<2*(2*REACH/net.step)**2*.4,`${pieces.count} triangles`);
 }
 // she goes away from them: nothing is left to draw; she comes back
 const n=pieces.count;look(x+40,z);assert.equal(pieces.count,0);assert.equal(pieces.mesh.isEnabled(false),false);look(x,z);assert.equal(pieces.count,n);engine.dispose();
});
test('a square without a print any more is the ground\'s own again',()=>{
 const {engine,map,pieces,look}=field(),a=put(map,2.2,2.2),b=put(map,9.4,-3.1);look(0,0);const two=pieces.count;assert.ok(two>=4&&two<=12,'squares about two steps: '+two/2);map.drop(b);look(0,0);assert.ok(pieces.count<two&&pieces.count>0);map.move(a,2.4,2.2,0,1);look(0,0);assert.ok(pieces.count>0);map.drop(a);look(0,0);assert.equal(pieces.count,0);
 // a step that is gone and is moved all the same (a foot that still stands where its print has faded) comes to nothing
 map.move(a,5,5,0,1);look(5,5);assert.equal(pieces.count,0);assert.deepEqual(map.at(5,5),[]);
 // numbers given away and given anew, thousands of times
 for(let i=0;i<SLOTS*3;i++){const id=put(map,Math.sin(i*1.3)*14,Math.cos(i*.7)*14,{t:i});if(i%3===0)map.move(id,Math.sin(i*1.3)*14+.05,Math.cos(i*.7)*14,Math.sin(i),Math.cos(i));if(i%7===0)map.drop(id);}look(0,0);assert.ok(pieces.count>200);for(let id=1;id<SLOTS;id++)map.drop(id);look(0,0);assert.equal(pieces.count,0);map.clear();engine.dispose();
});
test('what nobody can see any more goes: by its own clock, and not before the grass has got up',()=>{
 const map=createTraceMap(),round=(...now)=>{for(let i=0;i<SLOTS;i++)map.tidy(...now);},dry=put(map,1,1),snow=put(map,3,3,{snow:.06}),late=put(map,5,5,{earth:.9,now:70});
 round(.5,.1,40,true);assert.deepEqual([map.at(1,1),map.at(3,3),map.at(5,5)],[[dry],[snow],[late]],'all of them are still seen');round(1.01,.1,20,true);assert.deepEqual(map.at(1,1),[dry],'its earth has closed, the grass beside it lies still');
 round(1.2,.1,80,true);assert.deepEqual([map.at(1,1),map.at(3,3),map.at(5,5)],[[],[snow],[late]]);round(1.2,.1,80,false);assert.deepEqual(map.at(3,3),[],'the snow has gone, and with it what was trodden in it');round(1.95,.1,140,false);assert.deepEqual(map.at(5,5),[]);
});
test('a ground that is no even net is told apart; the outermost ring may be drawn out',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),make=parts=>{const m=CreateGround('g',{width:40,height:40,subdivisions:parts},scene);return m;},even=make(20);assert.ok(netOf(even));
 const p=even.getVerticesData(VertexBuffer.PositionKind).slice();for(let i=0;i<p.length;i+=3){if(Math.abs(p[i])>19.9)p[i]*=9;if(Math.abs(p[i+2])>19.9)p[i+2]*=9;}even.setVerticesData(VertexBuffer.PositionKind,p,false);const net=netOf(even);assert.ok(net&&Math.abs(net.step-2)<1e-6&&Math.abs(net.x0+20)<1e-6&&Math.abs(net.z0-20)<1e-6);
 const bent=make(20),q=bent.getVerticesData(VertexBuffer.PositionKind).slice();for(let i=0;i<q.length;i+=3)q[i]*=1+q[i]*.01;bent.setVerticesData(VertexBuffer.PositionKind,q,false);assert.equal(netOf(bent),null);const fewer=make(20);fewer.setIndices([...fewer.getIndices()].slice(0,-6));assert.equal(netOf(fewer),null);const moved=make(20);moved.position.x=3;moved.computeWorldMatrix(true);assert.equal(netOf(moved),null);assert.equal(netOf(null),null);engine.dispose();
});
test('in the engine: the ground itself never knows prints, the trodden squares are drawn before it and only when their program is there',async()=>{
 const engine=new NullEngine();engine._webGLVersion=2;engine.updateDynamicIndexBuffer=()=>{};const scene=new Scene(engine),there={isReady:()=>true},art={ready:true,layers:there,noise:there},site={half:112,litter:.62,wayTexture:there,placeTexture:there},light={glsl:LOOK_LIGHT_GLSL,names:[],samplers:[],bind(){},uniforms:{lkSnow:{x:0}}},water={glsl:'',each(){}};
 const options={amounts:new Float32Array(16).fill(1),INDEX:{noise:0,normal:1,rough:2,ao:3,scatter:4}},map=createTraceMap(),at=new Float32Array([0,0,1,.001]);let soles=0,done=null;const trace={glsl:TRACE_GLSL,uniforms:[],samplers:[],each(){},map,at,print:{glsl:PRINT_GLSL,samplers:[],each(){},ready(){soles++;return new Promise(r=>{done=r;});}}},build=StandardMaterial.prototype.forceCompilationAsync,asked=[];
 try{
  const mesh=CreateGround('g',{width:40,height:40,subdivisions:20},scene);mesh.material=new StandardMaterial('old',scene);const meshes=scene.meshes.length,materials=scene.materials.length,cover=createGroundCover({scene,map:{ground:mesh},art,site,tone:createGroundTone({scene,options,season:'summer',map:{}}),light,water,trace,meshes:[mesh],knows:0,wait:()=>new Promise(r=>setTimeout(r,1))});await cover.ready;cover.show(true);
  const plug=m=>m.pluginManager.getPlugin('MoonforestLookGround'),ground=plug(cover.material),pieces=cover.trodden,paint=pieces.mesh.material,turns=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setTimeout(r,2));};assert.ok(pieces);assert.ok(paint.uniqueId<cover.material.uniqueId,'drawn before the ground: the engine goes by the age of the paints');assert.ok(cover.material.zOffsetUnits>0,'and the ground lies a breath behind them');assert.equal(soles,0,'nothing is worked out for prints before they are asked for');
  put(map,1,1);cover.lay();assert.equal(pieces.mesh.isEnabled(false),false,'its program is not there yet');
  StandardMaterial.prototype.forceCompilationAsync=function(on){const own=plug(this);return new Promise(ok=>asked.push({on:on.name,knows:own.knows,ok}));};
  const prints=cover.know(KNOWS.prints,.016);await turns();assert.deepEqual([soles,asked.length],[1,0],'first the picture of soles');done();await turns();assert.deepEqual(asked.map(a=>[a.on,a.knows]),[['g',0],['look-ground-trodden',KNOWS.prints]]);cover.lay();assert.equal(pieces.mesh.isEnabled(false),false);
  for(const a of asked)a.ok();assert.equal(await prints,true);assert.equal(cover.knows,KNOWS.prints);assert.equal(ground.knows,0,'the ground itself stays as it was');cover.lay();assert.equal(pieces.mesh.isEnabled(false),true);assert.equal(pieces.mesh.receiveShadows,mesh.receiveShadows);cover.lay(false);assert.equal(pieces.mesh.isEnabled(false),false);cover.lay();mesh.setEnabled(false);cover.lay();assert.equal(pieces.mesh.isEnabled(false),false,'the domain puts the ground away, and this with it');mesh.setEnabled(true);cover.lay();assert.equal(pieces.mesh.isEnabled(false),true);
  // snow that is seen: ground white first, no brown squares in it
  light.uniforms.lkSnow.x=.3;asked.length=0;const white=cover.know(KNOWS.all,.016);await turns();done();await turns();assert.deepEqual(asked.map(a=>[a.on,a.knows]).sort(),[['g',1],['g',1],['look-ground-trodden',3]]);assert.deepEqual([asked[0].on,asked[0].knows],['g',1],'the white ground is asked for while the soles are still worked out');asked[0].ok();await turns();assert.equal(ground.knows,1);cover.lay();assert.equal(pieces.mesh.isEnabled(false),false);for(const a of asked)a.ok();assert.equal(await white,true);assert.deepEqual([ground.knows,plug(paint).knows],[1,3]);cover.lay();assert.equal(pieces.mesh.isEnabled(false),true);
  cover.show(false);assert.equal(pieces.mesh.isEnabled(false),false);const corners=mesh.getVertexBuffer(VertexBuffer.PositionKind);cover.dispose();assert.deepEqual([scene.meshes.length,scene.materials.length],[meshes,materials]);assert.ok(corners.getBuffer(),'the corners are the ground\'s and stay');
 }finally{StandardMaterial.prototype.forceCompilationAsync=build;scene.dispose();engine.dispose();}
});
