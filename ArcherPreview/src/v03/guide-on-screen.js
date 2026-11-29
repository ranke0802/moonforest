import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
// The guide light is always on screen (2026-11-29, user, checklist U10/U12). The light
// still follows its route; only where it is drawn moves: a point outside the view (or
// behind the camera) is pulled to the nearest place inside it, at least NEAR metres in
// front, inside the middle of the screen where no HUD sits. Per frame: one view transform;
// the inverse only when the point is moved. No allocation.
// The kept area is the middle of the screen, clear of the HUD in its corners and along
// the top (quest panel left, minimap right, touch potion and action buttons below).
// Astra 0009: at 80%/62% the light sat behind the PC minimap (1152,137 of 1280x720)
// and the quest panel (128,137). Fixed fractions, not the HUD's live boxes: reading
// layout every frame is not allowed (CLAUDE.md), and the corners are where the HUD is.
const NEAR=2.2,SIDE=.6,SIDE_PORTRAIT=.45,TOP=.3,BOTTOM=.4;
const inverse=new Matrix();
// hud: an occupancy (hud-occupancy.js); the drawn point also stays out of its boxes.
const point={x:0,y:0};
export function keepOnScreen(camera,x,y,z,out,hud=null){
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
 const maxX=halfW*(aspect<1?SIDE_PORTRAIT:SIDE),maxY=halfH*TOP,minY=-halfH*BOTTOM;
 if(vx>maxX){vx=maxX;moved=true;}else if(vx<-maxX){vx=-maxX;moved=true;}
 if(vy>maxY){vy=maxY;moved=true;}else if(vy<minY){vy=minY;moved=true;}
 if(hud){point.x=vx/halfW;point.y=vy/halfH;if(hud.avoid(point)){vx=point.x*halfW;vy=point.y*halfH;moved=true;}}
 if(!moved)return out;
 vz=depth*sign;
 camera.getViewMatrix().invertToRef(inverse);const w=inverse.m;
 out.x=w[0]*vx+w[4]*vy+w[8]*vz+w[12];out.y=w[1]*vx+w[5]*vy+w[9]*vz+w[13];out.z=w[2]*vx+w[6]*vy+w[10]*vz+w[14];out.moved=true;
 return out;
}
