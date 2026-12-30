// Joachim under a cloth (chapter 2, c2-table): a sheet of linen laid over a man on his back, his hands folded on him, her violet ribbon across. Corners and faces only. He lies across, behind her, his head to +x.
// Metres, the hall's frame. The sheet is stretched over him as cloth is: it touches where he is highest (brow, shoulders, hands, knees, toes) and hangs between, so that one sees a man and not a mound.
import {normalsOf} from './act4b-king-shape.js';
export const SHROUD=Object.freeze({z:-2.1,x:.92,ribbon:Object.freeze([.455,.525])});
const LINEN=Object.freeze([.335,.315,.325]),RIBBON=Object.freeze([.170,.070,.235]),LONG=[-.16,2.00],HALF=.62,ROWS=84,COLS=44;
// What of him holds the cloth up: a ball or a rod each, [x, across, height of its middle, x, across, height, radius] (x from the crown to the toes).
const MAN=Object.freeze([[.115,0,.118,.150,0,.120,.108],[.105,0,.215,.150,0,.212,.030],[.36,-.175,.105,.36,.175,.105,.098],[.44,-.10,.120,.60,-.09,.115,.112],[.44,.10,.120,.60,.09,.115,.112],
 [.40,-.235,.10,.64,-.255,.075,.055],[.40,.235,.10,.64,.255,.075,.055],[.64,-.255,.085,.69,-.045,.205,.044],[.64,.255,.085,.68,.030,.215,.044],[.665,-.05,.225,.700,.055,.235,.042],
 [.84,-.085,.090,.92,.085,.090,.100],[.92,-.095,.090,1.33,-.090,.105,.082],[.92,.095,.090,1.33,.088,.098,.082],[1.33,-.090,.120,1.36,-.090,.118,.066],[1.33,.088,.110,1.36,.088,.108,.066],
 [1.36,-.090,.095,1.70,-.075,.065,.055],[1.36,.088,.088,1.70,.075,.065,.055],[1.72,-.080,.070,1.745,-.115,.150,.062],[1.72,.080,.070,1.745,.115,.146,.062],[1.735,-.10,.155,1.735,.10,.152,.040]]);
// The highest point of him over a place, 0 beside him.
function under(x,w){let top=0;for(const [ax,aw,ay,bx,bw,by,r] of MAN){const dx=bx-ax,dw=bw-aw,l=dx*dx+dw*dw||1e-9,k=Math.max(0,Math.min(1,((x-ax)*dx+(w-aw)*dw)/l)),d2=(x-ax-dx*k)**2+(w-aw-dw*k)**2;if(d2<r*r)top=Math.max(top,ay+(by-ay)*k+Math.sqrt(r*r-d2));}return top;}
export function shroudShape(){
 const n=(ROWS+1)*(COLS+1),held=new Float32Array(n),h=new Float32Array(n),next=new Float32Array(n),at=(i,j)=>i*(COLS+1)+j,X=i=>LONG[0]+(LONG[1]-LONG[0])*i/ROWS,W=j=>(j/COLS*2-1)*HALF;
 for(let i=0;i<=ROWS;i++)for(let j=0;j<=COLS;j++)h[at(i,j)]=held[at(i,j)]=under(X(i),W(j));
 // a sheet pulled tight a little and let down again and again until it rests on him; beside him it falls to the stone
 for(let step=0;step<90;step++){for(let i=1;i<ROWS;i++)for(let j=1;j<COLS;j++){const o=at(i,j),mean=(h[o-1]+h[o+1])*.29+(h[o-COLS-1]+h[o+COLS+1])*.21;next[o]=Math.max(held[o],mean-.0016,0);}h.set(next);}
 const P=[],C=[],I=[];
 for(let i=0;i<=ROWS;i++){const x=X(i),ends=Math.min(1,Math.min(x-LONG[0],LONG[1]-x)/.10),ribbon=x>SHROUD.ribbon[0]&&x<SHROUD.ribbon[1];
  for(let j=0;j<=COLS;j++){
   const w=W(j),o=at(i,j),y=h[o],side=w<0?-1:1,flat=Math.max(0,1-y/.05),far=Math.abs(w)/HALF,fold=Math.sin(x*25+Math.sin(x*6)*1.8+side*1.4)*.5+.5;
   // folds: long ones where it runs out over the stone, short ones where it is drawn from one high place to the next; the hem wavers
   const run=flat*fold*.026*Math.min(1,(1-far)*6)*ends,pull=(1-flat)*(Math.sin(x*31+w*17+Math.sin(w*9)*1.5)*.0042+Math.sin(x*13-w*26)*.0036),hem=.050*Math.sin(x*9+side)+.022*Math.sin(x*23+side*2);
   P.push(SHROUD.x-x,Math.max(.003,far>.985?.003:y+run+pull+.006)+(ribbon?.0035:0),SHROUD.z+w*(1+far*far*hem)+.05*Math.sin(x*2.2));
   // hollows are darker; he keeps the moon from the stone before him
   const lift=Math.min(1,held[o]>0?1-(h[o]-held[o])*3:.86),shade=(w<-.10&&y<.10?.55+.45*Math.min(1,y/.10):1)*Math.max(.55,lift);C.push(...(ribbon?RIBBON:LINEN).map(c=>c*shade),.06);
  }}
 for(let i=0;i<ROWS;i++)for(let j=0;j<COLS;j++){const a=at(i,j),b=a+1,c=a+COLS+1,d=c+1;I.push(a,c,b,b,c,d);}
 return {positions:P,normals:normalsOf(P,I),colors:C,indices:I};
}
