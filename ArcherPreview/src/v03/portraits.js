// Upper-body concept art shown beside the dialogue box. Files live next to
// this module so the bundler hashes and ships them with the game code.
import {newValtan} from './seated-instructor-asset.js';
const url=name=>new URL(`./portraits/${name}.webp`,import.meta.url).href;
export const PORTRAITS=Object.freeze({
 hero:url('hero'),joachim:url('joachim'),vivian:url('vivian'),elder:url('elder'),herbalist:url('herbalist'),
 youth:url('youth'),innkeeper:url('innkeeper'),driver:url('driver'),coachman:url('coachman'),farmer:url('farmer'),fosterFather:newValtan()?url('valtan'):url('foster-father'),elena:url('elena'),
 // 0.4, chapter 2: Elena before the fall, the chief's son and the one who has lived through every age.
 saint:url('elena-saint'),halian:url('halian'),drakari:url('drakari'),
});
// Speaker label → portrait. Placeholder casting until each role has its own
// art: driver = blacksmith sheet (the smith's picture), chief = merchant sheet, innkeeper = farmer sheet.
// The coachman has his own picture since 2026-11-26 (coachman.webp); until then he shared driver.webp with the smith.
// The foster father (seated sword instructor) has his own picture since 2026-11-29: drawn from the in-game model,
// Joachim's sword leaning on the chair, sheathed. 2026-11-30 (user: it looked unlike the others): cut from the
// same drawing (Sources/story/portraits/2026-11-29) to the head-to-thigh framing of the rest, shown the same way.
// Since 2026-12-26 the same drawing in his own colours, grey and with his scar (valtan.webp, scripts/cast-rig/valtan/portrait.py; ?valtan=old shows the one before).
// Elena (the fallen saint, M08 talk and fall) since 2026-11-30: drawn from the phase-one model, candidate 1 of Astra's three.
export const SPEAKER_PORTRAITS=Object.freeze({
 '나':'hero','마부':'coachman','대장장이':'driver','여관 주인':'farmer','노년 여성':'elder','할머니':'elder','약초사':'herbalist','청년':'youth','제프리':'youth','촌장':'innkeeper','요아힘':'joachim','비비앙':'vivian','양아버지':'fosterFather','엘레나':'elena',
 '할리안':'halian','드라카리':'drakari','리카':'hero','발탄':'fosterFather',
});
export const portraitFor=who=>PORTRAITS[SPEAKER_PORTRAITS[who]]??null;
// A line may name its own picture (0.4: Elena before the fall speaks under the same name as the witch).
