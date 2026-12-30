// The rows of colours of the ground (new look, L1), from the game's own painted distance (the wood and the mountains) and its present meadow and road: warm olive greens with a cool blue-green
// in the shade, ochre earth, grey-brown stone. Numbers 0..255 as a painter reads them; shader and grass read the same array.
export const ROWS=Object.freeze({turf:[0,5],soil:[5,4],stone:[9,3],leaf:[12,5],rock:[17,4]}),RAMP_COUNT=21;
const BASE={
 turf:[[94,119,90],[111,133,86],[129,146,89],[150,158,99],[181,174,120]],
 soil:[[141,119,86],[161,140,102],[173,154,113],[185,168,130]],
 stone:[[140,139,133],[162,155,141],[179,170,150]],
 // dead leaves are yellow-brown, never red-brown: the evening sun would make them red, and red on the ground belongs to the coming blow alone
 leaf:[[110,102,85],[134,121,96],[158,140,103],[180,159,118],[166,167,112]],
 rock:[[142,138,127],[157,150,134],[150,152,128],[176,182,138]],
};
// Winter has its own rows: grass that has died back to straw, a little green left at its foot, cold dark earth, old leaves.
const WINTER={
 turf:[[104,108,82],[128,122,88],[150,139,99],[170,157,115],[192,180,142]],
 soil:[[126,111,86],[145,129,100],[160,146,114],[174,161,131]],
 leaf:[[98,88,74],[118,105,85],[139,123,95],[160,143,110],[150,146,112]],
 rock:[[140,138,130],[155,150,137],[146,146,128],[166,168,138]],
};
// What a season does to the row of grass and leaves: a colour to lean to and how far.
const SEASON={
 spring:{turf:[[.96,1.05,.90],0]},
 summer:{turf:[[1,1,1],0]},
 autumn:{turf:[[1.13,.98,.80],.16],leaf:[[1.05,1,.86],0]},
};
/** the 21 colours as vec4 (0..1) for the shader; the fourth number is free */
export function groundRamp(season='summer',out=new Float32Array(RAMP_COUNT*4)){
 for(const [name,[from,count]] of Object.entries(ROWS)){const lean=SEASON[season]?.[name];
  const row=season==='winter'?WINTER[name]??BASE[name]:BASE[name];
  for(let i=0;i<count;i++){const c=row[i],dry=row[Math.min(count-1,i+1)],k=lean?.[1]??0,m=lean?.[0];for(let j=0;j<3;j++)out[(from+i)*4+j]=Math.min(1,(c[j]*(1-k)+dry[j]*k)*(m?m[j]:1)/255);out[(from+i)*4+3]=1;}}
 return out;
}
