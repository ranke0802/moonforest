import {characterAir} from '../character-air.js';

// Thrown earth, dust and broken plate are painted without the scene's light: at night they shone like lamps. The colour of
// the hour and the weather (character-air.js, the share scenery takes) is laid over their paint when they are thrown up.
// Sparks, embers and ink keep their own.
const EARTH=Object.freeze({metadata:Object.freeze({scenery:true})});
export function earthLight(scene,out){
 const air=characterAir(scene,EARTH);
 out.r=Math.pow(air[0],1/2.2);out.g=Math.pow(air[1],1/2.2);out.b=Math.pow(air[2],1/2.2);return out;
}
