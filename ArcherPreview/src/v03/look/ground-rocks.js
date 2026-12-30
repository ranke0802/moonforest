// The great rocks of the land (new look, L1, 2026-12-30): three forms, a tor, a wall with gullies, leaning beds, each in three degrees of fineness (about 3,000, 1,000 and 330 triangles and the tufts on their ledges). Unlike the small
// stones (ground-stones-grow.js) they are not cut out while the game loads: scripts/look/grow_rocks.py grows them from numbers and writes ground-rocks.bin; this file reads it. Without it the rocks of the map are made of beds as before.
export const GREAT=Object.freeze(['tor','wall','beds']),DEGREES=3;
/** form and degree as the small stones have it: triangles, three corners each, eight numbers a corner: position in the box (x,z -.5 .. .5, y 0 .. 1), normal in metres' proportions, how open to the sky (0 .. 1; from 2 on the height on a
 *  blade of grass), how much moss there (or the blade's tone) and twice the number of the side it lies open to (0 .. 31, round from x to z). A generator, every yield is a good place to let a frame through. grown: metres of the box it was grown in; the normals are given for the box, so that a rock of other proportions is lit as it stands. */
export function* greatSteps(buffer,grown=[13.7,13,10]){
 const v=new DataView(buffer),forms=v.getUint8(0),degrees=v.getUint8(1),out=[];let at=2;
 for(let f=0;f<forms;f++){const row=[];for(let g=0;g<degrees;g++){
  const corners=v.getUint16(at,true),triangles=v.getUint16(at+2,true),from=at+4,index=from+corners*12,list=new Float32Array(triangles*24);
  for(let i=0;i<triangles*3;i++){const c=from+v.getUint16(index+i*2,true)*12,o=i*8,open=v.getUint8(c+9);for(let k=0;k<3;k++){list[o+k]=v.getInt16(c+k*2,true)/20000;list[o+3+k]=v.getInt8(c+6+k)/127*grown[k];}list[o+6]=open<128?open/127:2+(open-128)/127;list[o+7]=v.getUint8(c+10)/255+2*v.getUint8(c+11);}
  row.push(list);at=index+triangles*6;yield 'great';}out.push(row);}
 return out;
}
export function readGreat(buffer){const steps=greatSteps(buffer);let r;do r=steps.next();while(!r.done);return r.value;}
/** 32 bit numbers as 16 bit ones (half floats): a form is no less exact than half a centimetre in them */
export function* halfSteps(list){
 const out=new Uint16Array(list.length),f=new Float32Array(1),u=new Uint32Array(f.buffer);
 for(let i=0;i<list.length;i++){if((i&65535)===65535)yield 'half';f[0]=list[i];const b=u[0],s=b>>>16&0x8000,e=(b>>>23&255)-112,m=b&0x7fffff;out[i]=e<=0?(e<-10?s:s|(m|0x800000)>>14-e):e>30?s|0x7bff:s+(e<<10)+(m>>13)+(m>>12&1);}
 return out;
}
export function halves(list){const steps=halfSteps(list);let r;do r=steps.next();while(!r.done);return r.value;}
