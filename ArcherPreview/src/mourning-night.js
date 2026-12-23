// The dark the witch of lament rises out of in her turn (v03/elena-turn-cut.js), read by her paint (mourning-elena-look.js).
// x: how dark 0..1; y..z: the heights in the world between which the light gives way to it; w: what is left of the dark
// under that height. All zero outside that cut: her approved colour comes out bit for bit. A module of its own, so the
// fight does not bring her paint (and what that imports) into the game's first load.
export const mourningNight=new Float32Array(4);
export function setMourningNight(amount=0,from=0,to=1,below=0){mourningNight[0]=amount;mourningNight[1]=from;mourningNight[2]=Math.max(from+.01,to);mourningNight[3]=Math.min(amount,below);}
