// How much of the picture a crown covers that stands nearer to the lens than the one who is played (2026-12-24: on a phone's wide
// frame the blossom at both sides of the road lay over two fifths of the first picture that is played; on the plains one oak could
// fill a corner). Such a crown is taken out of the way, although it does not stand before her. It comes back a little later than it
// goes, so that nothing flickers at the border. Numbers only: it runs for every tree near the lens, ten times a second.
export const CROWN_SHARE=Object.freeze({out:.085,back:.06,nearer:.8,reach:22});
/** What crownShare needs of a camera; one object is used again and again. */
export function readLens(camera,aspect,into={}){
 const m=camera?.getViewMatrix?.().m;if(!m||!(aspect>0))return null;
 into.m=m;into.tan=Math.tan((camera.fov??.8)/2);into.aspect=aspect;into.side=camera.getScene?.().useRightHandedSystem?-1:1;return into;
}
/** 0..1 of the frame, for a ball of radius r at x,y,z; 0 when it is behind the lens or not nearer than `depth`. */
export function crownShare(lens,x,y,z,r,depth=Infinity){
 const m=lens.m,d=(x*m[2]+y*m[6]+z*m[10]+m[14])*lens.side;
 if(d<=.2||d>depth)return 0;
 const h=d*lens.tan,w=h*lens.aspect,cx=(x*m[0]+y*m[4]+z*m[8]+m[12])/w,cy=(x*m[1]+y*m[5]+z*m[9]+m[13])/h;
 // A ball is .785 of the square about it; the square's sides are drawn in to the same surface.
 const rx=.886*r/w,ry=.886*r/h,wide=Math.min(1,cx+rx)-Math.max(-1,cx-rx),high=Math.min(1,cy+ry)-Math.max(-1,cy-ry);
 return wide>0&&high>0?wide*high/4:0;
}
/** The depth of a point before the lens. */
export const lensDepth=(lens,x,y,z)=>(x*lens.m[2]+y*lens.m[6]+z*lens.m[10]+lens.m[14])*lens.side;
// Right before the lens (2026-12-28): a thing that `hits` of nine sight lines meet within `out` metres of depth lies over the picture and
// goes, wherever its middle is. It is held until not even `keep` of them meets it `slack` metres farther, so that nothing flickers at
// the border. least: nearer than this to the one who is played, the eye is her own. room: how far a crown is left before it is back.
// linger: tenths of a second it stays gone after that. far: no sight line is longer (the corner of a wide phone's frame at out + slack); past it a box is not asked.
export const LENS_NEAR=Object.freeze({out:1.5,slack:.7,hits:2,keep:1,least:.8,room:.5,linger:4,far:2.7});
export const LENS_RAYS=9;
/** Where the i-th of them ends, `depth` metres before the lens: the middle of the picture and eight points .62 of the way to its edges. */
export function lensRayEnd(lens,eye,i,depth,out){
 const m=lens.m,v=depth*lens.tan*.62*((i/3|0)-1),u=depth*lens.tan*lens.aspect*.62*(i%3-1),d=depth*lens.side;
 return out.copyFromFloats(eye.x+m[0]*u+m[1]*v+m[2]*d,eye.y+m[4]*u+m[5]*v+m[6]*d,eye.z+m[8]*u+m[9]*v+m[10]*d);
}
