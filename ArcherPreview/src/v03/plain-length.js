// Lengths for what is asked hundreds of times a frame (cape-cloth-sim.js, skirt-legs.js). Math.hypot takes any number of arguments, and V8 puts each of them
// on the heap: some 22 ns a call, and over 70 KB a frame for one skirt (2026-12-28). These are its own sum, step by step (the largest taken out, the digits lost
// in one addition carried into the next), so that in Chrome not one bit of the cloth moves; in another browser the last digit may.
export function length2(x,y){
 x=Math.abs(x);y=Math.abs(y);const most=x>y?x:y;if(!(most>0&&most<Infinity))return Math.hypot(x,y);
 x/=most;y/=most;return Math.sqrt(x*x+y*y)*most;
}
export function length3(x,y,z){
 x=Math.abs(x);y=Math.abs(y);z=Math.abs(z);const most=x>y?(x>z?x:z):(y>z?y:z);if(!(most>0&&most<Infinity))return Math.hypot(x,y,z);
 x/=most;y/=most;z/=most;const first=x*x,second=y*y,both=first+second,lost=both-first-second;return Math.sqrt(both+(z*z-lost))*most;
}
