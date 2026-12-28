import test from 'node:test';
import assert from 'node:assert/strict';
import {canvasCss} from '../src/canvas-size.js';

function screen(observed){
 const made=[];let reads=0;const page={width:797,height:384};
 class Observer{constructor(tell){this.tell=tell;this.on=false;made.push(this);}observe(node){this.node=node;this.on=true;}disconnect(){this.on=false;}}
 const canvas=()=>({ownerDocument:{defaultView:observed?{ResizeObserver:Observer}:{}},get clientWidth(){reads++;return page.width;},get clientHeight(){return page.height;}});
 const engine={frameId:1,canvas:canvas(),getRenderingCanvas(){return this.canvas;},getRenderWidth:()=>1115,getRenderHeight:()=>537};
 return {engine,page,made,canvas,get reads(){return reads;}};
}

test('the page is asked for the canvas once, and again when the browser says that it changed',()=>{
 const s=screen(true);for(let i=0;i<50;i++){s.engine.frameId++;assert.equal(canvasCss(s.engine).width,797);}
 assert.equal(s.reads,1);
 s.page.width=384;s.page.height=797;s.made[0].tell();s.engine.frameId++;
 const now=canvasCss(s.engine);assert.deepEqual([now.width,now.height],[384,797]);assert.equal(s.reads,2);
 // Another canvas (a restored page): the first is let go.
 s.engine.canvas=s.canvas();s.made[0].tell();canvasCss(s.engine);assert.equal(s.made[0].on,false);assert.equal(s.made[1].on,true);
});

test('without an observer it is asked once a frame; without a page the drawing size counts',()=>{
 const s=screen(false);canvasCss(s.engine);canvasCss(s.engine);assert.equal(s.reads,1);s.engine.frameId++;s.page.width=600;assert.equal(canvasCss(s.engine).width,600);
 const bare={frameId:1,getRenderingCanvas:()=>null,getRenderWidth:()=>1115,getRenderHeight:()=>537};assert.deepEqual([canvasCss(bare).width,canvasCss(bare).height],[1115,537]);
});
