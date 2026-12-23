const TINY=1e-10;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

function boxNormal(p,delta,box){
  const x=p.x-clamp(p.x,-box.halfWidth,box.halfWidth),z=p.z-clamp(p.z,-box.halfDepth,box.halfDepth),d=Math.hypot(x,z);
  if(d>TINY)return {nx:x/d,nz:z/d};
  if(box.halfWidth-Math.abs(p.x)<box.halfDepth-Math.abs(p.z))return {nx:Math.sign(p.x)||Math.sign(delta.x)||1,nz:0};
  return {nx:0,nz:Math.sign(p.z)||Math.sign(delta.z)||1};
}

/** Signed distance to the actual solid, not its broad-phase enclosing circle. */
// The box point in local axes and its rounded-box distance, on numbers (no object per call on the movement path).
export function obstacleClearance(p,obstacle){
  if(obstacle.passable===true)return Infinity; // an open door (v03/village-gate.js)
  if(obstacle.shape!=='box')return Math.hypot(p.x-obstacle.x,p.z-obstacle.z)-obstacle.radius;
  const c=Math.cos(obstacle.yaw),s=Math.sin(obstacle.yaw),x=p.x-obstacle.x,z=p.z-obstacle.z;
  const bx=Math.abs(x*c-z*s)-obstacle.halfWidth,bz=Math.abs(x*s+z*c)-obstacle.halfDepth;
  return Math.hypot(Math.max(bx,0),Math.max(bz,0))+Math.min(Math.max(bx,bz),0);
}

/** Continuous circle sweep against a circle or the exact rounded OBB offset.
 * Faces are finite strips, corners are quarter-circles: enlarging both box
 * axes alone would wrongly fill the outside corner and close diagonal gaps.
 */
// Written out on numbers with the original arithmetic and candidate order (faces -1/+1, then
// corners): no closures, arrays or per-candidate hits (measured 744 -> 80 bytes per box sweep).
export function sweepObstacle(from,delta,obstacle,radius=0){
  if(obstacle.passable===true)return null;
  if(obstacle.shape!=='box'){
    // Circle sweep (the former circleContact helper).
    const r=obstacle.radius+radius,rx=from.x-obstacle.x,rz=from.z-obstacle.z,a=delta.x**2+delta.z**2;
    if(a<TINY)return null;
    const b=rx*delta.x+rz*delta.z,gap=rx*rx+rz*rz-r*r;
    // A coincident initial overlap can escape in the requested direction.
    if(gap<=TINY){const d=Math.hypot(rx,rz);if(d<TINY||b>=-TINY)return null;return {time:0,nx:rx/d,nz:rz/d};}
    if(b>=0)return null;
    const discriminant=b*b-a*gap;if(discriminant<0)return null;
    const time=(-b-Math.sqrt(discriminant))/a;
    if(time<0||time>1)return null;
    const hx=rx+delta.x*time,hz=rz+delta.z*time,d=Math.hypot(hx,hz);
    return d>TINY?{time,nx:hx/d,nz:hz/d}:null;
  }
  if(delta.x**2+delta.z**2<TINY)return null;
  const c=Math.cos(obstacle.yaw),s=Math.sin(obstacle.yaw),lx=from.x-obstacle.x,lz=from.z-obstacle.z,px=lx*c-lz*s,pz=lx*s+lz*c;
  const dx=delta.x*c-delta.z*s,dz=delta.x*s+delta.z*c;
  const ox=Math.abs(px)-obstacle.halfWidth,oz=Math.abs(pz)-obstacle.halfDepth;
  if(Math.hypot(Math.max(ox,0),Math.max(oz,0))+Math.min(Math.max(ox,oz),0)<=radius+TINY){
    const p={x:px,z:pz},d={x:dx,z:dz},normal=boxNormal(p,d,obstacle);
    return normal.nx*d.x+normal.nz*d.z<-TINY?{time:0,nx:normal.nx*c+normal.nz*s,nz:-normal.nx*s+normal.nz*c}:null;
  }
  const hx=obstacle.halfWidth,hz=obstacle.halfDepth;let found=false,bestTime=0,bestNx=0,bestNz=0;
  for(let sign=-1;sign<=1;sign+=2){
    if(sign*dx<-TINY){
      const time=(sign*(hx+radius)-px)/dx,z=pz+dz*time;
      if(z>=-hz-TINY&&z<=hz+TINY&&time>=0&&time<=1&&(!found||time<bestTime)){found=true;bestTime=time;bestNx=sign;bestNz=0;}
    }
    if(sign*dz<-TINY){
      const time=(sign*(hz+radius)-pz)/dz,x=px+dx*time;
      if(x>=-hx-TINY&&x<=hx+TINY&&time>=0&&time<=1&&(!found||time<bestTime)){found=true;bestTime=time;bestNx=0;bestNz=sign;}
    }
  }
  if(radius>0)for(let xSign=-1;xSign<=1;xSign+=2)for(let zSign=-1;zSign<=1;zSign+=2){
    // The same circle sweep in local axes; a miss leaves time NaN.
    const x=xSign*hx,z=zSign*hz,rx=px-x,rz=pz-z,a=dx**2+dz**2;let time=NaN,nx=0,nz=0;
    if(!(a<TINY)){
      const b=rx*dx+rz*dz,gap=rx*rx+rz*rz-radius*radius;
      if(gap<=TINY){const d=Math.hypot(rx,rz);if(!(d<TINY||b>=-TINY)){time=0;nx=rx/d;nz=rz/d;}}
      else if(!(b>=0)){
        const discriminant=b*b-a*gap;
        if(!(discriminant<0)){
          const t=(-b-Math.sqrt(discriminant))/a;
          if(!(t<0||t>1)){const ex=rx+dx*t,ez=rz+dz*t,d=Math.hypot(ex,ez);if(d>TINY){time=t;nx=ex/d;nz=ez/d;}}
        }
      }
    }
    if(time===time&&(px+dx*time-x)*xSign>=-TINY&&(pz+dz*time-z)*zSign>=-TINY&&time>=0&&time<=1&&(!found||time<bestTime)){found=true;bestTime=time;bestNx=nx;bestNz=nz;}
  }
  return found?{time:bestTime,nx:bestNx*c+bestNz*s,nz:-bestNx*s+bestNz*c}:null;
}
