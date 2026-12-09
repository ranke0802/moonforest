// The village smith's opaque 2048² colour atlas, trimmed from the original 4096² UASTC mip chain (12 mips, no re-encoding).
export const SMITH_COLOR_JPG='53b9e5b9092576bcca7be489a4b6da13088b59402640b74efb5a0c13dd313425.jpg';
export const SMITH_COLOR_KTX2='cbcca5174ed7e9f4933741c0a4cbfe72e3525b0aa87869453781bf93e9014df8.ktx2';

export function smithTextureTier(caps){
  return caps?.maxTextureSize>=2048&&(caps.astc||caps.bptc)?{[SMITH_COLOR_JPG]:SMITH_COLOR_KTX2}:{};
}
