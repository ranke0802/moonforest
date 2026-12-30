// The water's program asks for nothing that counts for nothing (water-surface.js waterFragment, lean; ?fast-water=0: as before). That the picture stays the same was seen dot by dot on the game's own pictures of the stream, 2026-12-31 (gc/shot/counts.py);
// here: every read that is not made everywhere brings its own slopes, and what is left out is left out only where it counts for nought.
import test from 'node:test';
import assert from 'node:assert/strict';
import {WATER_LEAN,waterFragment} from '../src/v03/look/water-surface.js';
import {WATER_SKY_GLSL} from '../src/v03/look/water-sky.js';
const main=text=>text.slice(text.indexOf('void main(){',text.indexOf('ringLean('))),lean=main(waterFragment('',true)),full=main(waterFragment('',false));
test('on by default, and the old text is still there',()=>{
 assert.equal(WATER_LEAN,true);assert.notEqual(lean,full);assert.ok(full.includes('float where=smoothstep(.50,.66,texture2D(skinMap,vP.xz*.21+.6).b*.8')&&full.includes('mix(above,waterSky(normalize(vec3(r.x,max(r.y,.30),r.z))),.5)'));assert.ok(!/raised|overX/.test(full));
 // the same places are read, none more
 for(const word of ['shapeMap','mirrorMap','skinMap'])assert.equal(lean.split(word).length,full.split(word).length,word);
});
test('a read inside a question brings its own slopes',()=>{
 for(const [head,read] of [['if(foam>0.)','foam*=smoothstep(.50,.66,textureGrad(skinMap,vP.xz*.21+.6,overX*.21,overY*.21)'],['if(r.y<.30)','sky2=wsSkyOf(raised,textureGrad(wsCloudMap,cAt,cX,cY).rgb);']])assert.ok(lean.includes(head+read),head);
 // the clouds are read one step softer than they stand in the picture (the third number of the read in waterSky): twice the slope
 assert.match(lean,/cX=dFdx\(cAt\)\*2\.,cY=dFdy\(cAt\)\*2\./);assert.match(WATER_SKY_GLSL,/vec3 waterSky\(vec3 d\)\{return wsSkyOf\(d,texture2D\(wsCloudMap,wsCloudAt\(d\),1\.\)\.rgb\);\}/);
});
test('what is left out counts for nought there',()=>{
 // foam: everything it is multiplied by is reckoned first, then the picture that breaks it is read
 assert.ok(lean.includes('*(1.-smoothstep(.05,.22,foot));'));assert.match(lean,/if\(foam>0\.\)foam\*=/);
 // the sky of the rain is laid over it by how much it rains, the sun's strokes by how strong the sun is
 assert.match(lean,/if\(beaten>0\.\)\{/);assert.match(lean,/,beaten\);\n \}/);assert.match(lean,/float go=length\(flow\),stroke=0\.;if\(sunWay\.w>0\.\)\{/);assert.match(lean,/\*stroke\*\(1\.-\.85\*ice\)\*sunWay\.w\*/);
});
