// The sky with the sun low (src/low-sun.js; the author's chapter says "지금 저녁이에요" under what was a noon sky at every hour, 2026-12-30): gold and rose toward the sun, lilac over it, blue on the other side, for some hours of the evening
// and of the morning, and at every other hour, and under a shut sky, the same picture as before to the last bit. The water shows the same sky. How it looks was judged in pictures (story/acts13/sky) and in the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Color3,FreeCamera,Matrix,NullEngine,Scene,Texture,Vector3} from '@babylonjs/core';
import {skyHung} from '../src/v03/party/plays/sky-hung.js';
import {LOW_SUN_COLOURS,LOW_SUN_HOURS,lowSunAt,lowSunGlsl,lowSunHides,lowSunSky} from '../src/low-sun.js';
import {MovingSky} from '../src/sky.js';
import {createWaterSky,WATER_SKY_GLSL,WATER_SKY_UNIFORMS} from '../src/v03/look/water-sky.js';
import {createV03Remaster,moonDirectionForHour,sampleDayPalette} from '../src/v03/remaster-theme.js';
import {createSkyLight} from '../src/v03/look/sky-light.js';
import {disposeLook,setupLook} from '../src/v03/look/options.js';

const none=()=>new Float32Array(LOW_SUN_COLOURS*4),at=(hour,cloud=0)=>{const out=none();lowSunSky(hour,sampleDayPalette(hour).skyNight,cloud,out);return out;},seen=(out,hour,n)=>{const night=sampleDayPalette(hour).skyNight;return [0,1,2].map(c=>out[n*4+c]*(1-(1-[.42,.50,.82][c])*night*.76));};
test('only in the evening and in the morning; it comes and goes slowly, and nothing of it jumps',()=>{
 const {morning,evening}=LOW_SUN_HOURS;assert.ok(morning[0]>=4.5&&morning[3]<=7.5&&evening[0]>=17.5&&evening[3]<=20.2);let last=at(0),much=0;
 for(let h=0;h<=24;h+=.01){const now=at(h),inside=h>morning[0]&&h<morning[3]||h>evening[0]&&h<evening[3];assert.equal(now[3]>0,inside&&lowSunAt(h)>0,h.toFixed(2)+' h');if(!inside)assert.ok(now.every(v=>v===0),h.toFixed(2)+' h: nothing at all');
  assert.ok(Math.abs(now[3]-last[3])<.03,'a step at '+h.toFixed(2));if(now[3]>0&&last[3]>0)for(let i=0;i<32;i++)assert.ok(Math.abs(now[i]-last[i])<.03,'a colour jumps at '+h.toFixed(2));last=now;much=Math.max(much,now[3]);}
 for(const h of [12,16.5,20.3,23,1,4.4,8.7])assert.ok(at(h).every(v=>v===0));for(const h of [5.8,18.4,18.8,19.2])assert.equal(at(h)[3],1,h+' h: all of it');assert.ok(much<=1);
 // the sun itself: there as soon as there is gold, not behind a shut sky
 for(const [h,least] of [[17.8,.5],[18,.85],[18.3,.99],[6,.99],[6.8,.8]])assert.ok(at(h)[7]>=least,`${h} h, the sun: ${at(h)[7]}`);assert.equal(at(18.2,.6)[7],0);
});
test('the moon and the stars wait until the gold is gone: with the look she stands on the side where the sun went down, and she climbed out of the rose as if it came up again; then she is there, high over the land, and in the morning she goes before it is light',()=>{
 const high=h=>{const [x,y,z]=moonDirectionForHour(h);return y<-.9?-90:Math.asin(y/Math.hypot(x,y,z))*180/Math.PI;},seen=h=>sampleDayPalette(h).skyNight*(1-lowSunHides(h));let last=lowSunHides(0);
 for(let h=0;h<24;h+=.01){const hides=lowSunHides(h);assert.ok(hides>=0&&hides<=1);assert.ok(Math.abs(hides-last)<.05,'a step at '+h.toFixed(2));last=hides;if(!(lowSunAt(h)>0))assert.equal(hides,0,h.toFixed(2)+' h: exactly as before');if(h>12&&high(h)>-2&&high(h)<24||h<12&&high(h)>-2&&high(h)<16)assert.ok(seen(h)<.09,`${h.toFixed(2)} h: ${high(h).toFixed(0)} degrees over the land, and ${seen(h).toFixed(2)} of her is seen`);}
 assert.ok(seen(20.2)>.8&&high(20.2)>28,'then she is there');assert.ok(seen(4.5)>.8);
});
test('an evening: gold toward the sun, lilac above, blue on the other side, quiet; the morning cooler and paler; under rain and snow nothing, under clouds little',()=>{
 const evening=at(18.7),toward=seen(evening,18.7,0),away=seen(evening,18.7,1),high=seen(evening,18.7,2),far=seen(evening,18.7,3);assert.ok(toward[0]>toward[1]&&toward[1]>toward[2]+.03,'gold: '+toward);assert.ok(away[2]>away[0]+.12,'blue: '+away);assert.ok(high[2]>high[0]&&high[0]>high[1]-.03,'lilac: '+high);assert.ok(far[2]>far[0]*1.8,'deep: '+far);
 const bright=c=>.3*c[0]+.59*c[1]+.11*c[2],colour=c=>Math.max(...c)-Math.min(...c);for(const h of [18,18.6,19.2,19.8])for(let n=0;n<8;n++){const c=seen(at(h),h,n);assert.ok(c.every(v=>v>0&&v<=1.001),h+' '+n+': '+c);if(n!==3&&n!==1)assert.ok(colour(c)<.62,'quiet at '+h+': '+c);}
 // darker from hour to hour, down to what the night sky is there
 for(const n of [0,2,4]){let was=9;for(const h of [18,18.6,19.2,19.8]){const b=bright(seen(at(h),h,n));assert.ok(b<was+.01,n+' at '+h);was=b;}}
 const dawn=seen(at(6.2),6.2,0);assert.ok(colour(dawn)<colour(toward)&&bright(dawn)>bright(toward),'paler: '+dawn);
 for(const cloud of [.56,.74,1])assert.ok(at(18.8,cloud).every(v=>v===0),'shut: '+cloud);const cloudy=at(18.8,.46)[3];assert.ok(cloudy>0&&cloudy<.4,'through clouds: '+cloudy);
});
test('at any other hour the sky’s program is the one of before to the last bit: what is new stands in one branch that is passed by then, and so in the water',t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});const sky=new MovingSky(scene),text=sky.material._shaderPath.fragmentSource;
 const block=lowSunGlsl({row:'lowSun',way:'direction',sun:'sunDirection',h:'h',edge:'horizon',sky:'skyGrad',warm:'warmTop',cool:'coolShade'}),before=text.replace('    '+block+'\n','').replace(/\/\/ Evening and morning \(low-sun\.js\)[^\n]*\nuniform vec4 lowSun\[8\];\n/,'').replace(/    \/\/ \(w: what of the lights[^\n]*\n    float lights = skyNight\.x \* \(1\.0 - skyNight\.w\);\n/,'').replaceAll('* lights','* skyNight.x');assert.equal(text.match(/\* lights/g)?.length,3,'the stars, the moon and her glow');
 assert.equal(createHash('sha256').update(before).digest('hex'),'a634975ca4ba33573929376ff1b631f0ba81875ba57e45cba850bb9b635e6993','without it, it is the program of commit 66ce86bb, but for the clouds’ own lines of 2026-12-31 (below)');
 assert.match(block,/^if\(lowSun\[0\]\.w>0\.0\)\{[^{}]*\}$/,'one branch, and nothing of it outside');assert.deepEqual(Array.from(sky.material._vectors4Arrays.lowSun),Array(32).fill(0),'until somebody says an hour');
 const water=lowSunGlsl({row:'wsLow',way:'d',sun:'wsSun',h:'h',edge:'wsHorizon',sky:'c',warm:'warm',cool:'cool'});assert.equal(WATER_SKY_GLSL.split(water).length,2);assert.equal((WATER_SKY_GLSL.replace(water,'').match(/wsLow/g)??[]).length,1,'its declaration, nothing else');assert.ok(WATER_SKY_UNIFORMS.includes('wsLow'));
 // the water reads what the sky has
 const map={sky,cave:false},reader=createWaterSky({scene,map}),sent={},effect=new Proxy({},{get:(_,name)=>(key,...v)=>{sent[key]=v;}});sky.material.setArray4('lowSun',at(18.8));reader.write(effect);assert.equal(sent.wsLow[0],sky.material._vectors4Arrays.lowSun);map.cave=true;reader.write(effect);assert.ok(Array.from(sent.wsLow[0]).every(v=>v===0));reader.dispose();
});
test('the theme tells the sky once for every hour; the sun that is just under the land still says where the light is, to the sky alone',t=>{
 const engine=new NullEngine(),scene=new Scene(engine),u={};new FreeCamera('c',new Vector3(0,4,-8),scene).getViewMatrix(true);t.after(()=>{scene.dispose();engine.dispose();});
 const material={setColor3(k,v){u[k]=v.clone();},setFloat(k,v){u[k]=v;},setVector3(k,v){u[k]=[v.x,v.y,v.z];},setVector4(k,v){u[k]=[v.x,v.y,v.z,v.w];},setArray4(k,v){u[k]=Array.from(v);}},world={scene,camera:scene.activeCamera,sky:{material},terrain:{heightAt:()=>0},mapId:'village',cave:false,gameplayV03:true,lighting:{direction:new Vector3(.3,.9,.25)},navigation:{free:()=>true}};scene.fogColor=new Color3(.6,.7,.75);
 const store=new Map(),remaster=createV03Remaster({world,storage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},getWeather:()=>'auto'});t.after(()=>remaster.dispose());remaster.apply();remaster.holdWeather?.(true);remaster.setAutoWeather('clear',9,{instant:true});const state=scene.metadata.v03Remaster,tell=hour=>{remaster.setHour(hour);return u.lowSun;};
 assert.ok(tell(12).every(v=>v===0));assert.equal(tell(18.8)[3],1);assert.deepEqual(u.lowSun.map(v=>+v.toFixed(5)),Array.from(at(18.8)).map(v=>+v.toFixed(5)));assert.ok(u.sunDirection[0]<-.7&&u.sunDirection[1]>0);
 assert.ok(tell(19.9)[3]>0);assert.ok(u.sunDirection[0]<-.7&&Math.abs(u.sunDirection[1])<.1,'the west: '+u.sunDirection);assert.equal(state.sunDir[1],-1,'for all others it is down');assert.ok(tell(22).every(v=>v===0));assert.equal(u.sunDirection[1],-1);
 assert.ok(tell(4.55).every(v=>v===0));assert.ok(tell(5.6)[3]===1&&u.sunDirection[0]>.7,'the east');remaster.setAutoWeather('rain',9,{instant:true});assert.ok(tell(18.8).every(v=>v===0),'it rains');
});
test('the gold never changes sides: from one picture to the next the sun of the sky goes on by a hair, on its way down, under the land, and as it comes up; with the look it stands where the light of the land comes from, by day and by evening',t=>{
 const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};},engine=new NullEngine(),scene=new Scene(engine),u={},key=new Vector3(-.2,-.78,-.98);setupLook({store:store(),search:''});const camera=new FreeCamera('c',new Vector3(0,4,-8),scene);camera.getViewMatrix(true);t.after(()=>{disposeLook();scene.dispose();engine.dispose();});scene.fogColor=new Color3(.6,.7,.75);
 const material={setColor3(){},setFloat(){},setVector2(){},setVector3(k,v){u[k]=[v.x,v.y,v.z];},setVector4(){},setArray4(k,v){u[k]=Array.from(v);},_colors3:{},_vectors3:{},_vectors4:{skyNight:{x:.4,y:0,z:1,w:0}}},world={edition:'moonforest-0.4',gameplayV03:true,mapId:'great-plains',scene,camera,sky:{material},terrain:{heightAt:()=>0},cave:false,lighting:{key:{direction:key}},navigation:{free:()=>true}};
 const theme=createV03Remaster({world,storage:store(),getWeather:()=>'auto'});t.after(()=>theme.dispose?.());theme.apply({instantWeather:true});theme.holdWeather?.(true);theme.setAutoWeather('clear',9,{instant:true});const light=createSkyLight({scene,camera,map:world});t.after(()=>light.dispose());
 const D=180/Math.PI,side=v=>Math.atan2(v[0],v[2])*D,apart=(a,b)=>Math.abs(((a-b)%360+540)%360-180);
 for(const look of [true,false])for(const [from,to] of [[4.55,7.6],[17.3,20.19]]){let last=null,turned=0,rose=0,seen=0;
  for(let h=from;h<=to;h+=.01){theme.setHour(h);if(look)light.update(1/60);const now=u.sunDirection.slice();seen+=u.lowSun[3]>0?1:0;if(last){turned=Math.max(turned,apart(side(now),side(last)));rose=Math.max(rose,Math.abs(Math.asin(now[1])-Math.asin(last[1]))*D);}if(look)assert.ok(apart(side(now),Math.atan2(.2,.98)*D)<.01,h.toFixed(2)+' h: where the light comes from');last=now;}
  assert.ok(seen>200,'an evening and a morning: '+seen);assert.ok(turned<1,`${from} to ${to} h${look?'':', without the look'}: it turns by ${turned.toFixed(1)} degrees in one picture`);assert.ok(rose<.25,'and rises or sinks by '+rose.toFixed(2));}
 theme.setHour(22);light.update(1/60);assert.equal(u.sunDirection[1],-1,'at night it is down');assert.equal(material._vectors4.skyNight.w,0,'and the moon is there');theme.setHour(18.8);light.update(1/60);assert.equal(material._vectors4.skyNight.w,1,'in the evening she is not');theme.setHour(12);light.update(1/60);assert.equal(material._vectors4.skyNight.w,0);
 // The ball of the sky is turned over the plains (outdoor-vista.js): what is asked for in its own space has to come out where the light of the land comes from. (Until 2026-12-31 sun and moon stood 66.8 degrees beside it there.)
 const ball={rotation:{y:0}},out=(name,turned)=>{const v=Vector3.TransformNormal(new Vector3(...u[name]),Matrix.RotationY(turned));return [v.x,v.y,v.z];};world.sky.mesh=ball;
 for(const turned of [1.166,-2.3,0])for(const [h,name] of [[6.5,'sunDirection'],[12,'sunDirection'],[18.3,'sunDirection'],[20.5,'moonDirection'],[23,'moonDirection']]){ball.rotation.y=turned;theme.setHour(h);light.update(1/60);assert.ok(apart(side(out(name,turned)),Math.atan2(.2,.98)*D)<.01,`${h} h, the ball turned by ${turned}: ${name}`);}
 // and so has a sun that a told picture hangs up for itself
 for(const turned of [1.166,0]){ball.rotation.y=turned;const before=[],hung=skyHung({scene:{onBeforeRenderObservable:{add:f=>before.push(f),remove(){}}},set:{yaw:.4,cams:{a:{sun:[30,12]}}},cam:'a',age:0,api:{world}});hung.open();before[0]();const v=out('sunDirection',turned);assert.ok(apart(side(v),.4*D+30)<.01&&Math.abs(Math.asin(v[1])*D-12)<.01,'told: '+v);hung.close();}
});
// Until 2026-12-31 the clouds' picture was turned over at its edges: on the side away from the sun a cloud stood mirrored in itself like a gate, all day long (the photographer). It was painted to be laid side by side: its left column and its right one are
// 7 shades of 255 apart, where two neighbours are 3 and two strangers 34 (story/acts13/sky).
test('the clouds make no gates: left and right of the line where their picture begins anew stand other columns of it, and at the line itself the two sides meet',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});const sky=new MovingSky(scene);
 await sky.load('https://sky.test/sky.json',{fetcher:async()=>({ok:true,json:async()=>({texture:'clouds.webp'})}),createTexture:(scene,{onLoad})=>{const texture=new Texture(null,scene);texture.updateURL=()=>queueMicrotask(onLoad);return texture;}});
 const column=v=>sky.texture.wrapU===Texture.WRAP_ADDRESSMODE?v-Math.floor(v):1-Math.abs((v%2+2)%2-1),apart=(a,b)=>{const d=Math.abs(column(a)-column(b));return Math.min(d,1-d);};assert.equal(sky.texture.wrapV,sky.texture.wrapU);
 // twenty degrees beside the line, eleven degrees over the land: .17 of the picture
 for(const line of [0,1,-1]){assert.ok(apart(line-1e-4,line+1e-4)<1e-3,'they meet');assert.ok(apart(line-.17,line+.17)>.3,'and are not the same');}
 // where the edges do not quite fit, nothing straight is seen: the joint wanders with the noise that is read anyway, and nowhere else is a cloud touched
 const text=sky.material._shaderPath.fragmentSource;assert.equal(text.match(/texture2D\(/g).length,4,'four looks, as before');assert.match(text,/cloudUV \+= \(1\.0 - smoothstep\(0\.015, 0\.07, min\(joint\.x, joint\.y\)\)\) \* 0\.05 \* \(grain - 0\.5\);/);assert.match(text,/layerA = texture2D\(cloudMap, cloudUV\)/);
 // the drift begins anew at 2, the noise's at 1: nothing may jump then
 for(const [name,by] of [['drift\\*',2],['lookSky\\.y \\* ',1]]){const k=Number(text.match(new RegExp(name+'([0-9.]+)'))[1]);assert.ok(Math.abs(k*by-Math.round(k*by))<1e-9,`${name}${k}`);}
 assert.equal((WATER_SKY_GLSL.match(/texture2D\(wsCloudMap/g)??[]).length,1,'one look in the water');assert.match(WATER_SKY_GLSL,/joint=abs\(fract\(at\+\.5\)-\.5\)/);
});
