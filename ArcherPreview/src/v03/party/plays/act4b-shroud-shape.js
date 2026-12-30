// Joachim under a cloth (chapter 2, c2-table): a sheet of linen that lies on a man on his back, her violet ribbon over it. Corners and faces only. He lies across, behind her, his head to +x. Metres, the hall's frame.
import {normalsOf} from './act4b-king-shape.js';
// From the crown to the toes: [metres from the crown, how high the cloth lies over him, how wide he is there (half)].
const MAN=[[-.12,.00,.02],[-.02,.130,.075],[.09,.255,.110],[.20,.205,.095],[.30,.175,.170],[.42,.265,.265],[.56,.275,.255],[.74,.215,.210],[.94,.185,.205],[1.14,.180,.185],[1.32,.175,.160],[1.50,.135,.140],[1.64,.155,.130],[1.73,.300,.120],[1.80,.270,.105],[1.88,.050,.07],[1.94,.0,.04]];
export const SHROUD=Object.freeze({z:-2.1,x:.92,ribbon:Object.freeze([.60,.665])});
const LINEN=Object.freeze([.40,.375,.375]),RIBBON=Object.freeze([.20,.085,.27]);
export function shroudShape(){
 const P=[],C=[],I=[],rows=78,cols=32,long=MAN.at(-1)[0]-MAN[0][0],at=u=>{const x=MAN[0][0]+u*long;let i=0;while(i<MAN.length-2&&MAN[i+1][0]<x)i++;const a=MAN[i],b=MAN[i+1],k=(x-a[0])/(b[0]-a[0]),s=k*k*(3-2*k);return [x,a[1]+(b[1]-a[1])*s,a[2]+(b[2]-a[2])*s];};
 for(let i=0;i<=rows;i++){const [x,high,half]=at(i/rows),ribbon=x>SHROUD.ribbon[0]&&x<SHROUD.ribbon[1];
  for(let j=0;j<=cols;j++){
   // on him it is as round as he is, then it falls and runs out over the stone in folds
   const v=j/cols*2-1,side=Math.sign(v)||1,q=Math.abs(v),far=.17+.06*Math.sin(x*3.1+side)+.03*Math.sin(x*11+side*2),w=q*(half+far),over=Math.max(0,w-half*.9),on=Math.sqrt(Math.max(0,1-Math.min(1,w/(half+.03))**2)),fold=Math.sin(x*23+Math.sin(x*7)*1.6+side*1.3)*.5+.5,pull=Math.sin(x*15+v*5+Math.sin(x*4)*2)*.012+Math.sin(x*34-v*8)*.006;
   let y=high*(.22*Math.exp(-over*14)+.78*on)+.006+fold*.034*Math.min(1,over*9)*Math.exp(-over*6)+(pull+.010*Math.sin(x*9+v*3.1))*on*(high>.05?1:0);if(q>.98)y=.003;
   P.push(SHROUD.x-x,Math.max(.003,y)+(ribbon?.004:0),SHROUD.z+side*w+.05*Math.sin(x*2.2));
   // he keeps the moon from what lies before him, on the side away from it
   const shade=side<0?Math.min(1,.16+.84*on*on):1;C.push(...(ribbon?RIBBON:LINEN).map(c=>c*shade),.06);
  }}
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+1,c=a+cols+1,d=c+1;I.push(a,c,b,b,c,d);}
 return {positions:P,normals:normalsOf(P,I),colors:C,indices:I};
}
