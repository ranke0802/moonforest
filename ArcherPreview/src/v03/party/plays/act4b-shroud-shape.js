// Joachim under a cloth (chapter 2, c2-table): a man of 1.80 m on his back, a sheet of linen over him: brow and nose, shoulders, his hands folded on his breast, knees, feet; her violet ribbon across, over his hands.
// Corners and faces only. He lies across, behind her, his head to +x. Metres, the hall's frame.
export const SHROUD=Object.freeze({z:-2.1,x:.92,ribbon:Object.freeze([.492,.566])});
const LINEN=Object.freeze([.335,.322,.345]),RIBBON=Object.freeze([.235,.060,.390]),LONG=[-.13,1.95],HALF=.50,COLS=64;
// What of him holds the cloth up, from the crown (x 0) to the toes: rods, [x, across, height, x, across, height, how thick at the one end, at the other]; `both`: the same on his other side.
const both=rows=>rows.flatMap(([a,b,c,d,e,f,r,q])=>[[a,b,c,d,e,f,r,q],[a,-b,c,d,-e,f,r,q]]);
const MAN=Object.freeze([[.092,0,.164,.156,0,.160,.098,.082],[.126,0,.254,.158,0,.272,.019,.013],[.206,0,.196,.222,0,.188,.044,.038],[.262,0,.108,.330,0,.098,.052,.060],[.356,-.165,.108,.356,.165,.108,.078,.078],
 ...both([[.378,.205,.100,.436,.222,.090,.070,.058],[.430,.075,.112,.610,.068,.096,.118,.104],[.430,.236,.088,.665,.282,.080,.056,.047],[.665,.276,.088,.552,.088,.206,.049,.040]]),
 [.492,-.074,.236,.556,.070,.240,.040,.038],[.570,-.072,.228,.506,.066,.252,.038,.038],[.660,0,.086,.840,0,.082,.112,.108],[.900,-.080,.090,.920,.080,.090,.106,.106],
 ...both([[.950,.094,.100,1.330,.094,.176,.088,.064],[1.330,.094,.206,1.368,.094,.204,.058,.055],[1.372,.094,.172,1.680,.080,.074,.054,.038],[1.738,.078,.058,1.768,.100,.232,.047,.034],[1.768,.088,.244,1.782,.114,.234,.030,.026]])]);
// The highest point of him over a place, 0 beside him.
const ROD=Float64Array.from(MAN.flat());
function under(x,w){let top=0;for(let i=0;i<ROD.length;i+=8){const r=ROD[i+6],q=ROD[i+7],most=r>q?r:q,ax=ROD[i],bx=ROD[i+3];if(x<ax-most||x>bx+most&&x>ax+most)continue;const aw=ROD[i+1],dx=bx-ax,dw=ROD[i+4]-aw,l=dx*dx+dw*dw||1e-9;let k=((x-ax)*dx+(w-aw)*dw)/l;k=k<0?0:k>1?1:k;const R=r+(q-r)*k,u=x-ax-dx*k,v=w-aw-dw*k,d=R*R-u*u-v*v;if(d>0){const y=ROD[i+2]+(ROD[i+5]-ROD[i+2])*k+Math.sqrt(d);if(y>top)top=y;}}return top;}
const step=(a,b,v)=>{const k=Math.max(0,Math.min(1,(v-a)/(b-a)));return k*k*(3-2*k);};
/** → {positions, normals, colors, indices}. colors: the cloth's own, then how much of the moon reaches it over him (she stands low behind the throne). */
export function shroudShape(){
 // rows along him, two more at each edge of the ribbon so that it is cut clean
 const rows=[];for(let i=0;i<=112;i++)rows.push(LONG[0]+(LONG[1]-LONG[0])*i/112);for(const e of SHROUD.ribbon)rows.push(e-.0012,e+.0012);rows.sort((a,b)=>a-b);
 const R=rows.length,S=COLS+1,n=R*S,held=new Float32Array(n),h=new Float32Array(n),at=(i,j)=>i*S+j,W=j=>(j/COLS*2-1)*HALF,dw=2*HALF/COLS;
 for(let i=0;i<R;i++)for(let j=0;j<S;j++)h[at(i,j)]=held[at(i,j)]=under(rows[i],W(j));
 // drawn tight along him, loose across: it runs from brow to hands, from hands to knees, from knees to toes, and falls steeply at his sides
 const ACROSS=.085/(dw*dw),WEIGHT=8.5,before=new Float32Array(R),after=new Float32Array(R),all=new Float32Array(R);for(let i=1;i<R-1;i++){const a=rows[i]-rows[i-1],b=rows[i+1]-rows[i];all[i]=1/(2/(a*(a+b))+2/(b*(a+b))+2*ACROSS);before[i]=2/(a*(a+b))*all[i];after[i]=2/(b*(a+b))*all[i];}
 for(let k=0;k<120;k++)for(let i=1;i<R-1;i++){const p=before[i],q=after[i],c=ACROSS*all[i],beyond=Math.max(0,.030-rows[i],rows[i]-1.785),g=WEIGHT*(1+4.5*Math.min(1,beyond/.04))*all[i];/* past his crown and his toes it falls at once */for(let o=i*S+1,end=o+COLS-1;o<end;o++){const v=h[o]*-.55+1.55*(h[o-S]*p+h[o+S]*q+(h[o-1]+h[o+1])*c-g),low=held[o];h[o]=v>low?v:low;}}
 const P=[],C=[],I=[],top=new Float32Array(n),free=(i,j)=>step(.002,.020,h[at(i,j)]-held[at(i,j)]);
 for(let i=0;i<R;i++){const x=rows[i],ends=step(0,.14,Math.min(x-LONG[0],LONG[1]-x));
  for(let j=0;j<S;j++){
   const w=W(j),o=at(i,j),y=h[o],side=w<0?-1:1,far=Math.abs(w)/HALF,steep=Math.min(1,Math.abs(h[at(i,Math.min(COLS,j+1))]-h[at(i,Math.max(0,j-1))])/(2*dw)/.9),low=1-step(.0,.07,y);
   // folds: thin long ones where it is drawn from one high place to the next; hanging ones down his sides that run out over the stone
   const taut=free(i,j)*(1-steep)*(1-low)*(Math.pow(.5+.5*Math.sin(w*74+Math.sin(x*4.6)*1.5+1.1),3)*.0065),hang=Math.pow(.5+.5*Math.sin(x*39+Math.sin(x*7+side)*1.9+side*1.3),2),pleat=(steep*.010+low*.020*(1-far*.55))*hang*ends;
   top[o]=Math.max(.004,far>.985?.004:y+taut+pleat+.005);
   const hem=.045*Math.sin(x*8+side)+.020*Math.sin(x*21+side*2)+.030*(hang-.4);P.push(SHROUD.x-x-(i===0||i===R-1?.018*Math.sin(w*17):0),top[o],SHROUD.z+w*(1+far*far*hem));}}
 // how much of the moon passes over him to the cloth behind him; and what lies deep between two folds is darker
 for(let i=0;i<R;i++){const ribbon=rows[i]>SHROUD.ribbon[0]&&rows[i]<SHROUD.ribbon[1];for(let j=0;j<S;j++){const o=at(i,j);let shut=0;let over=-1;for(let k=1;k<=30&&j+k<S;k++){const v=top[o+k]-top[o]-k*dw*.40;if(v>over)over=v;}shut=step(-.006,.030,over);
   const hollow=.62+.38*step(-.030,.012,top[o]-(top[at(Math.max(0,i-3),j)]+top[at(Math.min(R-1,i+3),j)]+top[at(i,Math.max(0,j-3))]+top[at(i,Math.min(COLS,j+3))])/4);if(ribbon)P[o*3+1]+=.0035;C.push(...(ribbon?RIBBON:LINEN).map(c=>c*hollow),1-shut);}}
 for(let i=0;i<R-1;i++)for(let j=0;j<COLS;j++){const a=at(i,j),b=a+1,c=a+S,d=c+1;I.push(a,c,b,b,c,d);}
 return {positions:P,normals:normalsOf(P,I),colors:C,indices:I};
}
export function normalsOf(P,I){const N=new Float32Array(P.length);for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const k of [a,b,c]){N[k]+=x;N[k+1]+=y;N[k+2]+=z;}}for(let i=0;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l;}return N;}
