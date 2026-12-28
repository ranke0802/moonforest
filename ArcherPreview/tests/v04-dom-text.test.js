import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {dialogOpen,setText} from '../src/dom-write.js';

test('words change inside the node that is there; an empty element, another child and an empty text go the old way',()=>{
 const {document}=parseHTML('<p id="a">one</p><p id="b"></p><p id="c">x<b>y</b></p>'),[a,b,c]=['a','b','c'].map(id=>document.getElementById(id));
 const node=a.firstChild;setText(a,'two');assert.equal(a.textContent,'two');assert.equal(a.firstChild,node);
 setText(b,'first');assert.equal(b.textContent,'first');setText(c,'plain');assert.equal(c.textContent,'plain');assert.equal(c.childNodes.length,1);
 setText(a,'');assert.equal(a.textContent,'');setText(a,'back');assert.equal(a.textContent,'back');
});

test('an open dialog is seen in the page\'s own live list, one put in later too; the list is asked for once',()=>{
 const list=[];let asked=0;const doc={getElementsByTagName(tag){assert.equal(tag,'dialog');asked++;return list;}};
 assert.equal(dialogOpen(doc),false);list.push({open:false});assert.equal(dialogOpen(doc),false);list.push({open:true});assert.equal(dialogOpen(doc),true);
 list[1].open=false;assert.equal(dialogOpen(doc),false);assert.equal(asked,1);
 // A page that knows only selectors.
 let open=null;const old={querySelector:selector=>selector==='dialog[open]'?open:null};assert.equal(dialogOpen(old),false);open={};assert.equal(dialogOpen(old),true);
});
