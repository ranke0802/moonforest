// One program instead of two alike (2026-12-30).
//
// Babylon 9.31 writes into the text of every material's program whether the mesh counts its corners with 16 or with 32 bits
// (VERTEX_PULLING_INDEX_BUFFER_32BITS, materialHelper.functions.js PrepareDefinesForMisc). Only its WebGPU shaders ever read that word, and only
// where they fetch the corners themselves. In WebGL it made two programs of every material that dresses small and large meshes, alike in every other
// line: 37 of the 176 programs of a start, 40 ms each on the S23, and a change of program between two meshes that need none.
//
// The word is left out unless the material does fetch its corners itself (USE_VERTEX_PULLING). Everything the driver compiles is the same.
// ?fast-twins=0 (or ?fast=0): the engine's own way.
import {MaterialDefines} from '@babylonjs/core/Materials/materialDefines.js';
import {fastOn} from './fast-switch.js';

export const WORD='VERTEX_PULLING_INDEX_BUFFER_32BITS';
const LINE='#define '+WORD+'\n',plain=MaterialDefines.prototype.toString;
export function withoutTwins(on=fastOn('twins')){
 MaterialDefines.prototype.toString=on?function(){const text=plain.call(this);return this.USE_VERTEX_PULLING===true||this[WORD]!==true?text:text.replace(LINE,'');}:plain;
}
withoutTwins();
