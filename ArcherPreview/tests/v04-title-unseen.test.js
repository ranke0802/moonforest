// Behind the title's curtain the world is drawn one frame in four, with the time of all four (main.js render, boot.js worldUnseen): the line itself, run.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8');

test('one frame of four behind the curtain, no time lost; every frame as soon as it is seen',()=>{
 const line=source.match(/^ {2}if\(world\.v03\?\.worldUnseen\).*$/m)?.[0];assert.ok(line);
 const world={v03:{worldUnseen:true}},run=new Function('world','drawn',`let coveredFrames=0,unseenDt=0;return dt=>{${line}\ndrawn.push(dt);};`),drawn=[],frame=run(world,drawn);
 for(let i=0;i<40;i++)frame(1/60);assert.equal(drawn.length,10);assert.ok(Math.abs(drawn.reduce((a,b)=>a+b)-40/60)<1e-9);
 for(let i=0;i<4;i++)frame(.1);assert.equal(drawn.at(-1),.1,'never more than a frame may be');
 world.v03.worldUnseen=false;drawn.length=0;for(let i=0;i<5;i++)frame(1/60);assert.deepEqual(drawn,Array(5).fill(1/60));world.v03=null;frame(1/60);assert.equal(drawn.length,6);
});
test('unseen: on the title, the curtain drawn, the two not there yet',()=>{
 const body=boot.match(/get worldUnseen\(\)\{return (.*?);\}/)?.[1];assert.ok(body);const unseen=new Function('state','return '+body);
 assert.equal(unseen({screen:'title',curtained:true}),true);assert.equal(unseen({screen:'title',curtained:true,pair:true}),false,'they stand there: the camera finds them, every frame');
 assert.equal(unseen({screen:'title',curtained:false}),false);assert.equal(unseen({screen:'title'}),false);assert.equal(unseen({screen:'play',curtained:true}),false);
 assert.match(boot,/curtain:on=>\{state\.curtained=on;/);
});
