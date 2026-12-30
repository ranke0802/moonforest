// "grade": one mood of colour for a place, an hour and a weather, as a table of 16x16x16 colours that the last pass (sky-final.js) looks up once a pixel. However much is done to a colour here, there it costs one read.
// What the table does, in OKLab (steps that look even to the eye): a soft curve of light; the shade cool, the light warm; the yellow of the greens held back towards the game's own painted wood
// (its greens hold 20 parts in 255 more blue than the ground and the trees of 2026-12-29 did); skin keeps its colour: whatever lies near it in hue, chroma and lightness is moved by a third only.
const lin=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4),srgb=v=>v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,bell=(d,w)=>Math.exp(-d*d/(2*w*w));
export const GRADE_SIZE=16;
// contrast: slope of the curve at the middle; lift: how far black is raised; dark/light: where shade and light are drawn to (a: green-red, b: blue-yellow); chroma: of everything; green: chroma of yellow-greens and greens; turn: degrees their hue goes towards green
const L=(contrast,lift,darkA,darkB,lightA,lightB,chroma,green,turn)=>Object.freeze({contrast,lift,darkA,darkB,lightA,lightB,chroma,green,turn});
export const GRADES=Object.freeze({
 night:  L(1.06,.018, -.006,-.026, -.004,-.008,  .92,.78, 7),
 dawn:   L(1.09,.012,  .004,-.022,  .014, .022, 1.01,.84, 3),
 day:    L(1.17,.003, -.008,-.019,  .004, .013, 1.03,.80, 5),
 evening:L(1.15,.006,  .008,-.028,  .013, .036, 1.03,.84,-3),
 dusk:   L(1.09,.013,  .006,-.028,  .004, .002,  .97,.82, 3),
});
const HOURS=[[0,'night'],[4.6,'night'],[6.3,'dawn'],[8.6,'day'],[15.6,'day'],[17.8,'evening'],[19.4,'dusk'],[20.8,'night'],[24,'night']];
const PLACES=Object.freeze({'monster-forest':{lift:.004,darkA:-.004,darkB:-.004,chroma:-.05,green:-.04},'witch-cave':{contrast:.02,darkA:.004,darkB:-.010,lightA:.006,lightB:.010},village:{lightB:.003}});
const SEASONS=Object.freeze({spring:{chroma:.02,green:.04,turn:2},autumn:{chroma:.02,green:.03,turn:-9,lightA:.004,lightB:.006},
 // winter: the shade blue, the light warm on white, never grey
 winter:{chroma:.03,contrast:-.03,darkA:-.003,darkB:-.012,lightA:-.004}});
export function gradeFor({hour=10,mapId='great-plains',season='summer',cloud=0,rain=0,fog=0,snow=0}={},out={}){
 const cave=mapId==='witch-cave';let i=0;while(i<HOURS.length-2&&hour>=HOURS[i+1][0])i++;const a=GRADES[cave?'night':HOURS[i][1]],b=GRADES[cave?'night':HOURS[i+1][1]],t=clamp((hour-HOURS[i][0])/(HOURS[i+1][0]-HOURS[i][0])),k=t*t*(3-2*t),p=PLACES[mapId],s=cave?null:SEASONS[season];
 for(const name in a)out[name]=a[name]+(b[name]-a[name])*k+(p?.[name]??0)+(s?.[name]??0);
 if(s===SEASONS.winter)out.lightB*=.5;
 if(!cave){out.chroma*=1-.12*rain-.10*fog-.05*cloud;out.contrast-=.03*rain+.05*fog;out.lightB-=.008*rain+.006*fog;out.lift+=.006*rain+.012*fog;out.lightA-=.003*snow;out.lightB-=.007*snow;}
 return out;
}
// One colour, sRGB 0..1 in and out (the page's checks and the tests ask this too).
export function gradeColour(g,r,gr,b,out){
 const R=lin(r),G=lin(gr),B=lin(b),l=Math.cbrt(.4122214708*R+.5363325363*G+.0514459929*B),m=Math.cbrt(.2119034982*R+.6806995451*G+.1073969566*B),s=Math.cbrt(.0883024619*R+.2817188376*G+.6299787005*B);
 let Lt=.2104542553*l+.7936177850*m-.0040720468*s,A=1.9779984951*l-2.4285922050*m+.4505937099*s,O=.0259040371*l+.7827717662*m-.8086757660*s;
 const c=Math.hypot(A,O),h=Math.atan2(O,A)*57.29578,skin=.68*bell(h-52,17)*clamp((c-.018)/.02)*clamp((.155-c)/.04)*clamp((Lt-.50)/.12),free=1-skin;
 // light: an S about the middle that leaves black and white where they are
 const x=clamp(Lt),mid=.56,k=(g.contrast-1)*free*3.2;Lt=x+k*x*(1-x)*(x-mid)+g.lift*free*(1-x)*(1-x);
 // greens: 100 degrees is yellow, 142 green
 const leaf=bell(h-118,20)*clamp((c-.03)/.04)*free,turn=g.turn*leaf/57.29578,cs=Math.cos(turn),sn=Math.sin(turn),f=1+(g.chroma-1)*free+(g.green-1)*leaf,a2=(A*cs-O*sn)*f,b2=(A*sn+O*cs)*f,dark=(1-Lt)*(1-Lt)*free,light=Lt*Lt*free,edge=clamp(Lt*8)*clamp((1-Lt)*7);
 A=a2+(g.darkA*dark+g.lightA*light)*edge;O=b2+(g.darkB*dark+g.lightB*light)*edge;
 const l2=Lt+.3963377774*A+.2158037573*O,m2=Lt-.1055613458*A-.0638541728*O,s2=Lt-.0894841775*A-1.2914855480*O,l3=l2*l2*l2,m3=m2*m2*m2,s3=s2*s2*s2;
 out[0]=clamp(srgb(Math.max(0,4.0767416621*l3-3.3077115913*m3+.2309699292*s3)));out[1]=clamp(srgb(Math.max(0,-1.2684380046*l3+2.6097574011*m3-.3413193965*s3)));out[2]=clamp(srgb(Math.max(0,-.0041960863*l3-.7034186147*m3+1.7076147010*s3)));return out;
}
// Fills the slices from..to of the table (blue is the slice): a few at a time, so that no frame pays for a whole one.
const C=[0,0,0];
export function fillGrade(g,data,from=0,to=GRADE_SIZE,n=GRADE_SIZE){for(let b=from;b<to;b++)for(let gr=0;gr<n;gr++)for(let r=0;r<n;r++){gradeColour(g,r/(n-1),gr/(n-1),b/(n-1),C);const i=(b*n*n+gr*n+r)*4;data[i]=C[0]*255+.5;data[i+1]=C[1]*255+.5;data[i+2]=C[2]*255+.5;data[i+3]=255;}return data;}
