import {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh.js';
import {Node} from '@babylonjs/core/node.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {fastOn} from './fast-switch.js';

// The number of the drawing for which a node was last worked out. Babylon 9.31 marks a node by writing Number.MAX_VALUE there ("no drawing at all"); here it is -1,
// which no drawing has either (they count up from nought) and which is the number a new node starts with. 2026-12-30.
//
// It matters to the memory, not to the picture: once a number that is not a small whole one has been written to a field, V8 keeps that field of every such object
// as a box of its own, and each reading of it in code that meets many kinds of meshes makes a new box: some 1,500 a frame in a village, thrown away at once.
// Must run before the first node is marked. Off: ?fast-numbers=0 (or ?fast=0), read when the page is loaded.
export const NO_DRAWING=-1;
export const wholeNumbers=fastOn('numbers');
if(wholeNumbers){
 Node.prototype.markAsDirty=function(){this._currentRenderId=NO_DRAWING;this._isDirty=true;return this;};
 AbstractMesh.prototype.markAsDirty=function(property){this._currentRenderId=NO_DRAWING;TransformNode.prototype.markAsDirty.call(this,property);this._isDirty=true;return this;};
}
