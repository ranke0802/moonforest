// The sky with the sun low (0.4, 2026-12-30). The painted sky was the blue of noon with white clouds from before six in the morning until night; only a band at the edge of the land turned gold, and trees, houses and palisades
// stand before that. "지금 저녁이에요", says Elena, and over her it was noon (canon and the photographer, the same evening: "the hour alone does not do it").
// Here is what the sky looks like for some hours of the evening and of the morning: a hand over the land and high up, toward the sun and on the other side; and the clouds there, lit from below, and their shade. Quiet: pale gold and a little
// rose on the sun's side, lilac over it, blue on the other. Between two of these hours it goes over slowly.
// Worked out once when the hour has moved (v03/remaster-theme.js), eight colours for the sky (sky.js) and for the water that mirrors it (v03/look/water-sky.js). At any other hour `much` is 0 and both pass it by: the same picture as before, to the
// last bit (tests/v04-low-sun.test.js). Under a shut sky (overcast, rain, snow) there is nothing of it to be seen.
const smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);};
// Hours: when it begins, is whole, begins to go, is gone.
export const LOW_SUN_HOURS=Object.freeze({morning:Object.freeze([4.6,5.3,6.5,7.4]),evening:Object.freeze([17.5,18.3,19.4,20.2])});
// As they are to be seen: a hand over the land toward the sun, away from it | high up, toward, away | lit cloud, toward, away | its shade, toward, away.
const KEYS=[
 [5.0,'7a80c6 5a7ccc 5a6cbe 3a63b8 a4a4d6 8c9cd8 7a82c0 6680c6'],[5.6,'dcbac2 96a6d8 8e9cd0 4f7cc6 f0d6d4 d2d2ea c4b0c6 98a6d6'],[6.2,'eedac8 aec2e4 a6bae0 5c90d2 fdeee2 e8ecf4 dacdd0 b0c0e0'],[7.0,'e2e8ea aed0ee a0c6ea 5c96da fdf6ea f2f6fa d2dae8 b4cbe8'],
 [18.0,'ecd0a6 b2bfdb 9aaed6 5684c8 ffecd0 eee8ea e2c8ba aeb8da'],[18.6,'ecc4a6 9a9fd1 9496c8 4365b1 ffe2c8 e2d0e2 d8b4b0 959ac9'],[19.2,'d6a2ac 7a83c6 767bbc 3857a9 eec4b8 c0aedb b490b2 777cbe'],[19.8,'9886c4 5779cb 566abb 325ab5 b4a0d0 929fd9 867ebb 5a75c1'],
].map(([hour,row])=>({hour,row:row.split(' ').flatMap(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255))})),MORNING=KEYS.filter(key=>key.hour<12),EVENING=KEYS.filter(key=>key.hour>12);
// How the night darkens the sky afterwards (sky.js, last but one of its steps): taken out here beforehand.
const NIGHT=[.42,.50,.82],DARK=.76;
export const LOW_SUN_COLOURS=8;
/** How much of it there is at an hour (0..24): 0 at noon and at night. */
export function lowSunAt(hour){for(const [a,b,c,d] of [LOW_SUN_HOURS.morning,LOW_SUN_HOURS.evening])if(hour>a&&hour<d)return smooth(a,b,hour)*(1-smooth(c,d,hour));return 0;}
/** Eight times four numbers into out (the fourth of the first: how much of all this, of the second: how much of the sun's own disc), → how much. night: the sky's own (skyNight.x); cloud: how shut it is, 0..1. */
export function lowSunSky(hour,night,cloud,out){
 const evening=lowSunAt(hour),open=1-smooth(.25,.55,cloud),much=evening*open;if(!(much>0)){out.fill(0);return 0;}
 const keys=hour<12?MORNING:EVENING;let i=0;while(i<keys.length-2&&hour>keys[i+1].hour)i++;const a=keys[i],b=keys[i+1],k=Math.max(0,Math.min(1,(hour-a.hour)/(b.hour-a.hour)));
 for(let n=0;n<LOW_SUN_COLOURS;n++){for(let c=0;c<3;c++){const o=n*3+c;out[n*4+c]=(a.row[o]+(b.row[o]-a.row[o])*k)/(1-(1-NIGHT[c])*night*DARK);}out[n*4+3]=0;}
 out[3]=much;out[7]=evening*(2-evening)*open;return much;
}
// Where the sun is when it is not up yet or not up any more: its light still comes from there (remaster-theme.js sunDirectionForHour has no way for it then: it goes on from where that ends, this much under the land). With the look on, sun and
// light have one side of the world for all the day: v03/look/sky-light.js keeps it there, as high as this.
export const LOW_SUN_UNDER=-.0483;
export const lowSunWay=(hour,out)=>{out[0]=hour<12?.8429:-.8429;out[1]=LOW_SUN_UNDER;out[2]=-.5359;return out;};
// How much of the moon and of the stars waits until the evening is gone (sky.js, skyNight.w): sun and moon stand on one side of the world with the new look (v03/look/sky-light.js), and out of the rose where the sun had gone down climbed the
// moon, as if it came up again (main and the photographer, 2026-12-30). So she is not there while the gold is, and comes from a quarter of an hour before eight on, high up; in the morning she goes before it is there.
export const lowSunHides=hour=>{const v=1-lowSunAt(hour);return 1-v*v;};
/** The step for a program that paints a sky, after its colours of the day have been worked out and before a cloud is painted with them. The names are those of that program: row (the eight), way (where one looks), sun (the way to it), h (how high
 *  one looks, 0..1), edge (the colour at the edge of the land: it stays, the land ends in it), sky, warm, cool (what is changed: the sky there, lit cloud, its shade). Round the sun sky and clouds are of gold, so that there is something it can be
 *  brighter than, and there it stands itself, large as in a painting, behind what clouds there are; under the edge of the land there is none. */
export const lowSunGlsl=({row,way,sun,h,edge,sky,warm,cool})=>`if(${row}[0].w>0.0){
 float toward=clamp(0.5+0.5*dot(${way}.xz,${sun}.xz),0.0,1.0),much=${row}[0].w,close=dot(${way},${sun}),ring=smoothstep(0.945,1.0,close);toward*=toward;ring*=ring*(0.5+0.5*much)*(1.0-smoothstep(0.12,0.36,${h}));
 vec3 low=mix(mix(${edge},mix(${row}[1].rgb,${row}[0].rgb,toward),smoothstep(0.0,0.20,${h})),mix(${row}[3].rgb,${row}[2].rgb,toward),smoothstep(0.16,0.70,${h})),gold=${row}[4].rgb*(vec3(0.73,0.665,0.47)+${h}*vec3(0.55,0.42,0.25));
 ${sky}=mix(${sky},mix(low,gold,ring),much);${warm}=mix(${warm},mix(mix(${row}[5].rgb,${row}[4].rgb,toward),gold*vec3(1.0,1.05,1.16),ring),much);${cool}=mix(${cool},mix(mix(${row}[7].rgb,${row}[6].rgb,toward),gold*vec3(0.94,0.92,0.92),ring),much);
 ${sky}=mix(${sky},${row}[4].rgb*vec3(1.06,1.02,0.94),${row}[1].w*smoothstep(0.99895,0.99935,close)*smoothstep(-0.02,0.04,${sun}.y));
}`;
