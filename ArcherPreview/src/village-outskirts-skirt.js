// The existing floor stretches its outermost row past the playable village.
// Lower only that far row beneath the reciprocal terrain patch. The original
// village height field, walking surface and triangle count stay unchanged.
export const villageOutskirtsSkirtHeight=(x,z,height)=>z>80&&Math.abs(x)<=41?Math.min(height,-.5):height;
// 0.4 (2026-12-29): the ground of the plains lies there as far as one sees (v03/village-plains-vista.js), down to the stream bed at
// -0.64 m, so the whole far row goes under it.
export const villageVistaSkirtHeight=(x,z,height)=>z>80?Math.min(height,-4):height;
