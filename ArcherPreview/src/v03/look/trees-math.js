// Small sums the growers share (trees-grow.js, trees-wood.js): ways and places as lists of three, chance from a seed.
export const TAU=Math.PI*2;
const {sqrt,abs}=Math;
export function seeded(seed){let s=(seed*2654435761)>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
export const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const len=(x,y,z)=>sqrt(x*x+y*y+z*z)||1e-9;
export const unit=v=>{const l=len(v[0],v[1],v[2]);return [v[0]/l,v[1]/l,v[2]/l];};
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
export const between=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
export const bezier=(a,b,c,d)=>t=>{const s=1-t,w=[s*s*s,3*s*s*t,3*s*t*t,t*t*t];return [0,1,2].map(q=>a[q]*w[0]+b[q]*w[1]+c[q]*w[2]+d[q]*w[3]);};
// A normal in two numbers.
export function octahedron(n){const s=abs(n[0])+abs(n[1])+abs(n[2])||1;let x=n[0]/s,z=n[2]/s;if(n[1]<0){const a=(1-abs(z))*(x<0?-1:1),b=(1-abs(x))*(z<0?-1:1);x=a;z=b;}return [x,z];}
export function fromOctahedron(x,z){const y=1-abs(x)-abs(z);if(y<0){const a=(1-abs(z))*(x<0?-1:1),b=(1-abs(x))*(z<0?-1:1);x=a;z=b;}return unit([x,y,z]);}
