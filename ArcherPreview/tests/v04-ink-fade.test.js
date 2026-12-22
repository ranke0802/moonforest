// Drawn lines fade with the picture's size instead of ending or sparkling (0.4; character-ink-shaders.js INK_FADE).
import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeCamera,MeshBuilder,NullEngine,PBRMaterial,Scene,Vector3} from '@babylonjs/core';
import {WebGL2ShaderProcessor} from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js';
import {INK_FADE,buildNpcInkFragment,evaluateNpcInk,inkScreenFade,setInkScreenFade} from '../src/character-ink-shaders.js';
import {applyCharacterSurfaceStyle,setInteriorLinesEnabled} from '../src/character-style.js';
import {FAR_STROKES,playerDetailBias,playerSharpBias} from '../src/player-detail.js';

function fixture(t){
 const engine=new NullEngine({renderWidth:1920,renderHeight:1080}),scene=new Scene(engine);engine._webGLVersion=2;engine._getShaderProcessor=()=>new WebGL2ShaderProcessor();
 const camera=new FreeCamera('camera',new Vector3(0,1,-6),scene);camera.fov=.65;camera.setTarget(new Vector3(0,1,0));
 t.after(()=>{setInkScreenFade(false);setInteriorLinesEnabled(false);scene.dispose();engine.dispose();});return {engine,scene,camera};
}
const hull=(scene,name='Warrior_Hair_Outline')=>{const mesh=MeshBuilder.CreateSphere(name,{segments:3},scene),material=new PBRMaterial('Outline_Clean_Anime '+name,scene);material.unlit=true;mesh.material=material;return mesh;};
const bound=(mesh,plugin)=>{const out={},put=(name,...values)=>{out[name]=values;};mesh.material.pluginManager.getPlugin(plugin).hardBindForSubMesh({updateFloat:put,updateFloat2:put,updateFloat4:put},mesh.getScene(),mesh.getEngine(),{getRenderingMesh:()=>mesh});return out;};

test('the hero hull is blended with a least width in 0.4 and stays the opaque 0.2 hull without the switch',t=>{
 const {engine,scene}=fixture(t),old=hull(scene,'Old_Outline');applyCharacterSurfaceStyle({meshes:[old]},'player');
 assert.equal(old.material.needAlphaBlending(),false);assert.equal(bound(old,'MoonforestAuthoredInk').inkHull[1],0,'its own width');
 setInkScreenFade(true);
 const now=hull(scene),boss=hull(scene,'Boss_Outline');applyCharacterSurfaceStyle({meshes:[now]},'player');applyCharacterSurfaceStyle({meshes:[boss]},'boss');
 assert.equal(now.material.needAlphaBlending(),true);assert.equal(now.material.forceDepthWrite,true,'nothing behind may be drawn over the line');
 assert.equal(boss.material.needAlphaBlending(),false,'only the hero');
 const [metres,floor,sign]=bound(now,'MoonforestAuthoredInk').inkHull;
 assert.equal(metres,INK_FADE.hullMetres);assert.equal(floor,INK_FADE.hullFloor*engine.getHardwareScalingLevel());assert.equal(Math.abs(sign),1);
 engine.getHardwareScalingLevel=()=>.5;assert.equal(bound(now,'MoonforestAuthoredInk').inkHull[1],INK_FADE.hullFloor*.5,'device pixels, not CSS pixels');
});

test('the hull shader carries its thinned ink to the alpha that is blended',async t=>{
 const {scene}=fixture(t);setInkScreenFade(true);const mesh=hull(scene);applyCharacterSurfaceStyle({meshes:[mesh]},'player');
 await mesh.material.forceCompilationAsync(mesh);scene.render();
 const effect=mesh.subMeshes[0].effect,vertex=effect.vertexSourceCode,fragment=effect.fragmentSourceCode;
 assert.match(vertex,/out float vInkThin;/);assert.match(fragment,/in float vInkThin;/);
 assert.match(vertex,/vInkThin\s*=\s*inkWidth\s*\/\s*inkHeld/);assert.match(vertex,/inkPush\s*\*\s*2\.0/);
 assert.ok(fragment.indexOf('alpha *= vInkThin')>fragment.indexOf('float alpha=albedoOpacityOut.alpha')&&fragment.indexOf('alpha *= vInkThin')<fragment.indexOf('vec4 finalColor='),'after the alpha is read, before the colour is put together');
});

test('inner lines keep all their ink up close and grow paler with the size on the screen, without a step',()=>{
 setInkScreenFade(true);
 assert.equal(inkScreenFade(INK_FADE.full+1),1);assert.equal(inkScreenFade(INK_FADE.gone-1),0);
 let last=1;for(let px=INK_FADE.full;px>=INK_FADE.gone;px-=2){const now=inkScreenFade(px);assert.ok(now<=last&&last-now<.03,'smooth at '+px);last=now;}
 setInkScreenFade(false);assert.equal(inkScreenFade(10),1,'0.2 keeps its lines');
});

test('the crease ink of the hero follows the same rule and only in 0.4',t=>{
 const {scene,camera}=fixture(t);setInteriorLinesEnabled(true);
 const mesh=MeshBuilder.CreateBox('body',{size:1},scene),material=new PBRMaterial('body',scene);material.unlit=true;mesh.material=material;mesh.position.y=1;mesh.computeWorldMatrix(true);
 applyCharacterSurfaceStyle({meshes:[mesh]},'player');camera.computeWorldMatrix(true);
 const strength=z=>{camera.position.z=-z;camera.computeWorldMatrix(true);return bound(mesh,'MoonforestCharacterStyle').characterPaint[1];};
 assert.equal(strength(30),.04);setInkScreenFade(true);
 assert.equal(strength(4),.04);assert.ok(strength(14)<.04&&strength(14)>0);assert.equal(strength(40),0);
});

test('the resident ink pass: same picture without the fade, paler with it',()=>{
 const encode=n=>n.map(v=>v*.5+.5),near=[.1,1000],depthOf=z=>(near[1]-near[0]*near[1]/z)/(near[1]-near[0]);
 const at=(z,fade)=>evaluateNpcInk({base:[.8,.8,.8],center:{alpha:.5+1/128,rgb:encode([0,0,1]),depth:depthOf(z),sceneDepth:1},nearFar:near,pixelWorldFactor:2*Math.tan(.325)/1080,profiles:[null,[1.85,.25]],fade,
  neighbors:[{alpha:.5+1/128,rgb:encode([1,0,0]),depth:depthOf(z),sceneDepth:1}]}).alpha;
 const fade=[INK_FADE.full,INK_FADE.gone];
 assert.equal(at(5,fade),at(5,null));assert.ok(at(16,fade)<at(16,null)*.7);assert.ok(at(30,fade)<1e-9);
 const source=buildNpcInkFragment();assert.match(source,/if\(inkFade\.x>0\.\)alpha\*=smoothstep\(inkFade\.y,inkFade\.x,profile\.x\/max\(z\*pixelWorldFactor/);
});

test('painted strokes: the finer mip is kept up close and let go past six metres, the 0.2 helper is unchanged',()=>{
 for(const d of [2,3,5,FAR_STROKES.from])assert.ok(Math.abs(playerSharpBias(d)-playerDetailBias(d)*1.55)<1e-12);
 assert.ok(Math.abs(playerSharpBias(17)+.45*1.55*FAR_STROKES.keep)<1e-12);assert.equal(playerDetailBias(17),-.45);
 for(let d=2.5;d<30;d+=.1)assert.ok(Math.abs(playerSharpBias(d+.1)-playerSharpBias(d))<.05);
});
