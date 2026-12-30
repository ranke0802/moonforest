// A way of the world as the painted sky reads it. On the plains its ball is turned (outdoor-vista.js, plains-boundary-atmosphere.js: the clouds stand there as they were drawn), and its program asks for every way in the ball's own space.
// Until 2026-12-31 the ways of the world were written in as they are: over the plains sun, moon and the evening's gold stood 66.8 degrees beside the light and the shadows (seen by the photographer).
// ball: the sky's mesh or null. to: a Vector3. Nothing is made.
export function skyWay(ball,x,y,z,to){const turned=ball?.rotation?.y??0,c=Math.cos(turned),s=Math.sin(turned);return to.copyFromFloats(x*c-z*s,y,x*s+z*c);}
