import mobileExterior from '../public/assets/v03-mobile-village-exterior.json' with {type:'json'};
import player2kSizes from './v03/data/player-mobile2k-sizes.json' with {type:'json'};

export function startupFileSizes(indexFiles,{edition,mobile,usesPlayer2k}){
  // The 2048 village exterior is every 0.3 device's since 2026-12-04 (village-lod.js); `mobile` no longer decides it.
  if(!edition)return indexFiles;
  return {...indexFiles,...mobileExterior.extraFileSizes,...(usesPlayer2k?player2kSizes:null)};
}
