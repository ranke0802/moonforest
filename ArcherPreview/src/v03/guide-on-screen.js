import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
// The guide light is always on screen (2026-11-29, user, checklist U10/U12). The light
// still follows its route; only where it is drawn moves: a point outside the view (or
// behind the camera) is pulled to the nearest place inside it, at least NEAR metres in
// front, clear of the screen edges where the HUD sits. Per frame: one view transform;
// the inverse only when the point is moved. No allocation.
const NEAR=2.2,SIDE=.8,TOP=.62,BOTTOM=.55;
const inverse=new Matrix();
export function keepOnScreen(camera,x,y,z,out){
 out.x=x;out.y=y;out.z=z;out.moved=false;
 if(!camera?.getViewMatrix)return out;
 const m=camera.getViewMatrix().m,rh=camera.getScene?.()?.useRightHandedSystem===true;
 let vx=m[0]*x+m[4]*y+m[8]*z+m[12],vy=m[1]*x+m[5]*y+m[9]*z+m[13],vz=m[2]*x+m[6]*y+m[10]*z+m[14];
 // Depth in front of the camera: +z in a left-handed scene, -z in a right-handed one.
 const sign=rh?-1:1;let depth=vz*sign;
 const aspect=camera.getEngine?.()?.getAspectRatio?.(camera)||1,tan=Math.tan((camera.fov||.8)/2);
 // Not closer than most of the way to the player (an orbit camera's radius): a light
 // pulled right up to the lens would be large and cover the view.
 const near=Math.max(NEAR,Number.isFinite(camera.radius)?camera.radius*.8:0);
 let moved=false;
 if(!(depth>=near)){depth=near;moved=true;}
 const halfH=depth*tan,halfW=halfH*aspect;
 const maxX=halfW*SIDE,maxY=halfH*TOP,minY=-halfH*BOTTOM;
 if(vx>maxX){vx=maxX;moved=true;}else if(vx<-maxX){vx=-maxX;moved=true;}
 if(vy>maxY){vy=maxY;moved=true;}else if(vy<minY){vy=minY;moved=true;}
 if(!moved)return out;
 vz=depth*sign;
 camera.getViewMatrix().invertToRef(inverse);const w=inverse.m;
 out.x=w[0]*vx+w[4]*vy+w[8]*vz+w[12];out.y=w[1]*vx+w[5]*vy+w[9]*vz+w[13];out.z=w[2]*vx+w[6]*vy+w[10]*vz+w[14];out.moved=true;
 return out;
}
