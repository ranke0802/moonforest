// Chapter 1 content for the first ten minutes (M1). Data only: the story
// runtime reads it; nothing here touches the engine.
// The opening happens on the village road, about 24 m from the gate: close
// enough that the first walk is short and safe.
// 2026-11-20 (user: the wagon came down a slope over the grass): everything
// stands on the road itself now, on its straight flat stretch west of the
// lookout crossroads (-61,-20) -> (-79,-30). The wagon stops 12 m past the
// crossroads on the road's centre line, heading along it (yaw -2.078); the
// ride before it runs over ground between 0.64 and 0.21 m.
import {GUARDS_1} from './militia.js';
import {TRAINEES_1} from './trainees.js';
import {CAVE_NEW} from '../cave-new/switch.js';
import {CAMPS} from '../cave-new/places.js';
import {WAY_OUT} from '../cave-new/way-out.js';
export const OPENING_STAGE=Object.freeze({map:'great-plains',x:-69.6,z:-21,yaw:-2.078});
// Scenery the story adds to a map (real assets, placed through the map's own
// placement runtime so streaming, collision and outlines work as usual).
export const PROPS=Object.freeze([
 {id:'v03-opening-wagon',asset:'covered-wagon',map:'great-plains',x:-71.49,z:-25.83,yaw:-2.078,collision:'none'},
]);
// Where to walk to leave a map toward another one (used by the guide light).
// Road exits sit ~11 m past each 0.3 map-transition trigger (roadDepth=2) along the
// road into the destination vista so the light keeps beckoning past the crossing line
// instead of stopping and waiting behind the transition boundary.
export const ROUTES=Object.freeze({
 // Keyed by destination map: indirect destinations name the first exit to take.
 'great-plains':{village:{x:-108.6,z:-39.0},'monster-forest':{x:73.3,z:-84.5},'witch-cave':{x:73.3,z:-84.5}},
 village:{'great-plains':{x:1.0,z:86},'monster-forest':{x:1.0,z:86},'witch-cave':{x:1.0,z:86}},
 'monster-forest':{'great-plains':{x:0,z:61},village:{x:0,z:61},'witch-cave':{x:28,z:-41}},
 'witch-cave':CAVE_NEW?{'monster-forest':WAY_OUT,'great-plains':WAY_OUT,village:WAY_OUT}:{'monster-forest':{x:-46,z:47},'great-plains':{x:-46,z:47},village:{x:-46,z:47}},
});
// Villagers greet the warrior once per save as after three years away (NPCS greet). Chapter 2
// retraces the journal and sets this false.
export const REUNIONS=true;
export const NPCS=Object.freeze([
 // greet: the first meeting in a save (a reunion after three years; the driver is a stranger).
 // Before a quest or errand line it is played first, once (story.js interact).
 // Village arrival order (2026-12-07): place the gate scout (Jeffrey, M01 step 1) and innkeeper (M01 step 2)
 // first so the arrival cover always loads the player's immediate greeting cast before distant plaza NPCs.
 // The village scout (was "청년" until 2026-11-27). The id stays youth (saves, errands, portraits).
 // 2026-11-30 (user): the scout keeps the village gate, inside by its west tower (village-works.js
 // VILLAGE_GATE), facing the gate's opening (free ground 1.2 and 2 m ahead); he keeps
 // his post (roam:false). The first greeting of the homecoming (M01).
 {id:'youth',name:'제프리',visual:'youth',map:'village',x:-2.4,z:51.5,yaw:.5,roam:false,idle:'youth-idle',greet:'youth-greet',absent:['M07/report','M12/cave']},
 {id:'driver',name:'마부',visual:'driver',map:'great-plains',x:-72.87,z:-30.14,yaw:.42,idle:'driver-idle'},
 {id:'innkeeper',name:'여관 주인',visual:'innkeeper',map:'village',x:-3.4,z:10.6,yaw:1.2,idle:'inn-idle',greet:'inn-greet',menu:'inn-menu'},
 // 2026-12-24 (user: "제대로된 교육 장소가 필요"): in his training ground north of the plaza (village-works.js TRAINING), before the
 // shelter, facing the ring, the dummies and the well beyond; in sight from the plaza and the north road.
 {id:'foster-father',name:'양아버지',visual:'sword-instructor',map:'village',x:6.7,z:16.9,yaw:Math.PI,roam:false,idle:'instructor-idle',greet:'instructor-greet'},
 {id:'chief',name:'촌장',visual:'chief',map:'village',x:7.2,z:9.4,yaw:-2.2,idle:'chief-idle',greet:'chief-greet'},
 {id:'smith',name:'대장장이',visual:'smith',map:'village',x:10.55,z:4.6,yaw:-1.35,roam:false,idle:'smith-idle',greet:'smith-greet',menu:'smith-menu'},
 {id:'herbalist',name:'약초사',visual:'herbalist',map:'village',x:-4.4,z:-2.8,yaw:.9,roam:1.1,idle:'herbalist-idle',greet:'herbalist-greet',menu:'herbalist-menu'},
 {id:'elder',name:'할머니',visual:'elder',map:'village',x:4.2,z:-2.6,yaw:-1.9,roam:1.4,idle:'elder-idle',greet:'elder-greet'},
 {id:'youth',name:'제프리',visual:'youth',map:'monster-forest',x:22,z:-34,yaw:.8,roam:false,waves:false,walkIn:true,idle:'youth-cave-wait',greet:'youth-greet',during:['M07/report','M12/cave']},
 // The watch of the palisade (user 2026-12-24): they ring the bell and fight with the village (data/militia.js).
 ...GUARDS_1,
 ...TRAINEES_1,
 // clue: things to look at in the forest (M07). They stand only while their step waits on
 // them; temporary blocks from placeholder-actor.js until models exist (ASSETS.md).
 // 2026-12-04 (user): the poison, Halian's sword and his armour are no longer things to look at in the camp: they
 // fall from the goblins and the hobgoblin (QUESTS M07 drops) and are read when they come into the bag.
 {id:'clue-cave',name:'동굴로 이어진 흔적',visual:'clue-cave',map:'monster-forest',x:24.5,z:-36.5,yaw:.3,roam:false,clue:true},
]);

// who: speaker label. '나' lines are the warrior's own short thoughts.
// mood: the face of a villager while saying the line (face-sheet.js: smile, worried, angry, surprised), and until the next one; without it the own face (user 2026-12-25: "생활반응 없음").
// shot: how a line she says to herself is seen (talk-shots.js alone): 'over' her shoulder, 'hero' her face. sees: what she looks at, on the first line.
// crop: the part of the painting a line is told over (dialogue.js frameArt).
const CAMP=Object.freeze({x:0,z:1}),CAVE_MOUTH=Object.freeze({x:28,z:-41});
// Chapter 1 closing letter scene is staged live in 3D (party/plays/letter-night.js) without a 2D painting.
export const DIALOGUES=Object.freeze({
 // After the fight: the driver asks for a hand with the wagon (the effect lifts it),
 // then thanks the warrior and gives what he has (M00 reward).
 'driver-wagon':[
  {who:'마부',text:'휴우… 살았다. 네가 없었으면 말이고 나고 꼼짝없이 늑대 밥이었다.',mood:'smile'},
  {who:'마부',text:'미안하다만 마차 좀 같이 세우자꾸나. 나 혼자선 꿈쩍도 안 한다.',mood:'worried'},
  {who:'나',text:'그럼요. 아저씨가 자리 잡으시면 같이 밀어요.',effects:['right-wagon']},
 ],
 'driver-thanks':[
  {who:'마부',text:'어이쿠, 섰다 섰어! …아이고, 바퀴 굴대가 뚝 부러졌구나.',mood:'surprised'},
  {who:'마부',text:'그래도 다행이다. 몬트하임이 바로 저기니 여기서부턴 조금만 걸으면 된다.',mood:'smile'},
  {who:'마부',text:'목숨을 구해 줬으니 뭐라도 줘야 할 판이구나. 하나밖에 없는 딸을 아비 없는 자식 만들 뻔했다… 정말 고맙다.',mood:'smile',shot:'two'},
  {who:'마부',text:'오 년 만의 고향이라 했지? 달빛 여관부터 들르거라. 밀로나가 너를 만나면 좋아하겠구나.',mood:'smile',shot:'hero'},
 ],
 // After the prologue, the road into the forest before the warrior has been home (2026-12-02, user:
 // the hero says it in the dialogue window; story.refuseTravel, map-travel storyGate).
 'forest-home':[
  {who:'나',text:'아버지가 기다리고 계시겠다. 일단 집으로 돌아가자.',shot:'hero',sees:{x:65,z:-72}},
 ],
 // The cave mouth before Jeffrey has been met in the goblin forest (2026-12-02, user; M07 report).
 'cave-wait':[
  {who:'나',text:'동굴에 들어가기 전에 이 근처부터 더 살펴보자.',shot:'over',sees:CAVE_MOUTH},
 ],
 // Prologue → first fight: the wagon ride and the wolf (played by story.beginAmbushScene).
 'ambush-scene':[
  {who:'마부',text:'으아악!',mood:'surprised'},
  {who:'나',text:'(…뭐, 뭐야?)'},
  {who:'마부',text:'느, 늑대다! 워, 워어!',mood:'surprised'},
  {who:'마부',text:'아이고, 마, 말이…!',mood:'surprised'},
  {who:'나',text:'(일단 늑대부터 처리하자.)'},
  // 2026-12-03: the driver stiffens on the bench before the wolf breaks out.
  {who:'마부',text:'…응?',mood:'surprised'},
  // 2026-12-23 (user: chapter 2 is to begin with Elena in the wagon, as an echo): said to both of them on the same road.
  {who:'마부',text:'리카야, 다 왔다. 저 언덕만 넘으면 몬트하임이다.',mood:'smile'},
 ],
 'driver-idle':[
  {who:'마부',text:'길 조심하거라. 요즘 평원 짐승들이 예전 같지 않다.',mood:'worried'},
  {who:'마부',text:'작년 봄에 성녀님을 모시고 올 때는 이 길도 조용했단다. 꽃을 보시고는 운이 좋다고 웃으셨지.'},
 ],
 'inn-arrive':[
  {who:'나',text:'아버지 기별 받고 왔어. 교회 편지도 같이. 엘레나 성녀님이 여섯 달째 소식이 없대.'},
  {who:'여관 주인',text:'…성녀님, 우리 집에 묵으셨어. 지난해 봄에 오셔서, 다친 사람 곁을 밤새 지키곤 하셨지. 그런데 가을에 갑자기 사라지셨어.',mood:'worried'},
  {who:'여관 주인',text:'…내 입으로 말하긴 좀 그래. 발탄 아저씨부터 뵈러 가. 너 데려다 키운 분이잖아. 너 오기만 기다리셨어.',shot:'hero'},
  {who:'여관 주인',text:'2층 끝방 치워 둘게. 쉬고 싶으면 언제든 말해.',mood:'smile',effects:['rest'],shot:'them'},
 ],
 'inn-idle':[
  {who:'여관 주인',text:'좀 쉬었다 가. 네 방은 늘 비워 둘게.',mood:'smile',effects:['rest']},
 ],
 // 2026-12-04 (user, 10:23): the chief knew. After the palisade went to Joachim, Halian's grudge at his father,
 // his killing look at Joachim and his want of the saint were plain to him; he looked away, holding on to the bright,
 // brave boy he raised. Then the monsters took Halian too, body and all. He would drop his office and go to pieces but
 // cannot leave the people who lean on him. Now the instructor's daughter is digging, and he fears the answer: did
 // his son, blind with envy, get the village's best sword killed? He knows Joachim could not have fallen so easily.
 // So: open and helpful up to the first hunt; tells what does not stain Halian (report); defensive once the hero
 // brings the poison and the saint's rage (M11); at the end he gives up all of it (chief-ghoul).
 'chief-request':[
  {who:'나',text:'성녀님 일을 여쭤보러 왔어요. 아버지가 촌장님께 먼저 가 보라고 하셔서요.'},
  {who:'촌장',text:'엘레나 성녀님 말인가. 교회에서 사람을 보냈다는 얘긴 들었네. 그게 자네였군.'},
  {who:'촌장',text:'묻는 건 얼마든지 답해 주겠네. 성녀님께는 이 마을이 받은 은혜가 많아.'},
  {who:'촌장',text:'다만 그 전에 급한 일이 하나 있네. 평원 짐승들이 길까지 내려와서, 자네가 탄 마차도 당했다지.',mood:'worried',shot:'hero'},
  {who:'촌장',text:'길목의 늑대 둘하고 여우 하나만 쫓아내 주게. 다녀오면 앉아서 천천히 얘기하세.',shot:'them'},
 ],

 'chief-report':[
  {who:'촌장',text:'길이 한결 조용해졌군. 고맙네. 이제 앉아서 얘기하세.',mood:'smile'},
  {who:'촌장',text:'성녀님은 요아힘이라는 젊은이와 가까웠네. 자네 아버지 제자였고, 우리 마을에서 검을 제일 잘 쓰는 젊은이였지.'},
  {who:'촌장',text:'사람들도 그 아이를 보고 버텼네. 그래서 보름날 수비대장 자리를 맡길 생각이었네. …그 아이 말고는 아무에게도 말한 적이 없네만.',shot:'two'},
  {who:'촌장',text:'그날 고블린 무리가 목책으로 몰려왔네. 요아힘이 막다가 쓰러졌고, 성녀님은 그 곁을 떠나지 못했지.',mood:'worried'},
  // In the order chapter 2 tells it (user 2026-12-23): she was gone that same night, Halian some days later.
  {who:'촌장',text:'그리고 그날 밤, 성녀님이 사라지셨네. 어디로 가셨는지는 아무도 모르네.',mood:'worried',shot:'hero'},
  {who:'촌장',text:'며칠 뒤엔 안치해 둔 요아힘의 시신이 없어졌네. 같은 밤에… 내 아들 할리안도 마물들에게 끌려갔고. 시신조차 찾지 못했어.',mood:'worried',shot:'them'},
  {who:'나',text:'할리안까지요… 몰랐어요.'},
  {who:'나',text:'요아힘은 어쩌다 쓰러진 거예요? 그렇게 강한 사람이었다면서요.'},
  {who:'촌장',text:'…나는 목책 위에 있지 않았네. 본 사람한테 듣는 게 낫겠지. 오늘은 여기까지 하세.',mood:'worried'},
  {who:'나',text:'(요아힘 얘기만 나오면 말끝이 흐려지셔. 아버지께 다시 여쭤봐야겠어.)'},
 ],

 'driver-alpha':[
  {who:'마부',text:'오, 왔구나! 덕분에 마차 수리가 다 끝났다. 마침 잘 만났어.',mood:'smile'},
  {who:'마부',text:'그런데 큰일이다. 초원 한복판에 우두머리 늑대가 무리를 끌고 나타났어. 덩치가 곰만 하더구나.',mood:'worried'},
  {who:'마부',text:'그놈이 무리를 끌고 다니는 한 마차는 한 발짝도 못 움직인다. 미안하다만 부탁 좀 하자.',mood:'worried'},
  {who:'나',text:'(무리를 이끄는 놈이라… 짐승들이 사나워진 이유도 거기 있을지 몰라.)'},
 ],
 'raid-start':[
  {who:'제프리',text:'누나, 고블린이에요! 목책 쪽으로 몰려와요!',mood:'surprised'},
  {who:'나',text:'(마을 안으로 들이면 안 돼.)'},
 ],
 'youth-goblin':[
  {who:'제프리',text:'막았다… 누나, 저것들 그냥 고블린이 아니에요. 덩치 큰 놈이 뒤에서 지휘하는 걸 봤어요.',mood:'worried'},
  {who:'제프리',text:'홉고블린이요. 요아힘 형이 마지막으로 나가던 날도 숲에서 그놈 얘기를 했었어요.',mood:'worried'},
  {who:'제프리',text:'형은 곰한테 죽은 게 아니에요. 숲에… 마물의 숲에 뭔가 있어요.',mood:'worried'},
  {who:'나',text:'(보랏빛 쇠붙이, 홉고블린, 그리고 숲. 성녀가 사라진 곳도 그쪽이겠지.)'},
 ],
 'alpha-start':[
  {who:'나',text:'(저 눈빛… 곰 목에 박혀 있던 것과 같은 보랏빛이야.)'},
 ],
 'forest-camp':[
  {who:'나',text:'(나무 사이로 연기가 올라와. 고블린 야영지야.)',shot:'over'},
  {who:'나',text:'(목책을 넘던 놈들도 여기서 왔겠지.)',shot:'hero'},
 ],
 // After M08 (2026-11-30, user; rewritten 2026-12-04 from the user's brief above chief-request): the chief hears what
 // Elena said of Halian and stops pretending. The note in Halian's armour (M07, "목책 지휘는 요아힘에게 맡긴다") is his own: the post was
 // meant for Joachim and never given (user 2026-12-24); Halian had found out before the day came.
 // The truth of that day stays for Elena's journal (chapter 2).
 // The way home after the cave (0.4, user 2026-12-22: "리카가 마을로 돌아와서 마을 사람들과 해우하고, 편지쓰는 원화로 1장이 마무리"):
 // the village waits at its gate, then her father in his chair. The chief and Milona follow as before (M09).
 'home-again':[
  {who:'제프리',text:'누나! 진짜 돌아왔다! 땅이 울려서 마을에 먼저 알리러 왔어요. 밤새 숲만 보고 있었단 말이에요!',mood:'smile'},
  {who:'약초사',text:'잠깐만요, 움직이지 마세요. 팔부터 볼게요. …깊지는 않네요. 정말 다행이에요.',mood:'worried'},
  {who:'대장장이',text:'날이 다 나갔구나. …됐다. 검이야 다시 벼리면 된다. 사람이 왔으면 됐지.',mood:'smile'},
  {who:'할머니',text:'아이고, 손이 이렇게 차서야. 국 데워 놨다. 어서 들어가자.',mood:'smile'},
  {who:'제프리',text:'그런데 성녀님은요? …못 찾았어요?',mood:'worried'},
  {who:'나',text:'(…아직은 말할 수 없다.)'},
  {who:'할머니',text:'얘야, 숨 좀 돌리게 둬라. 리카, 네 아버지부터 뵈렴. 어제부터 한숨도 안 주무셨단다.'},
 ],
 'home-father':[
  {who:'양아버지',text:'…왔느냐.',mood:'smile'},
  {who:'나',text:'네. 다녀왔습니다, 아버지.'},
  {who:'양아버지',text:'오른발을 더 끄는구나. 앉아라. 얘기는 천천히 해도 된다.',mood:'worried'},
  {who:'나',text:'…촌장님께 먼저 가 봐야 해요. 할리안 얘기를 들었어요.'},
  {who:'양아버지',text:'그래. 그 사람도 오래 기다렸다. 다녀오너라. 나는 여기 있으마.',mood:'smile'},
 ],
 // That night, in the room Milona kept as it was. It answers her first words: "편지 한 장 없이 오 년". The last line opens chapter 2.
 'home-letter':[
  {who:'여관 주인',text:'…네가 편지를 쓰는 날도 다 오네.',mood:'smile',cue:{set:'letter',cam:'milona',hour:22,act:'glance',i:{face:'smile'}}},
  {who:'나',text:'교회에 전합니다. 성녀 엘레나를 찾았습니다.',cue:{cam:'desk',act:'write'}},
  {who:'나',text:'모시고 돌아가지는 못했습니다. 비비앙이라는 여자가 데려갔습니다.',cue:{cam:'rika',act:'write'}},
  {who:'나',text:'무슨 일이 있었는지 알아낼 때까지 이 마을에 남겠습니다. 몬트하임에서, 리카.',cue:{cam:'window',act:'write'}},
  {who:'',text:'편지를 접고 일지를 폈다. 첫 장의 날짜는 지난해 봄이었다.',cue:{cam:'journal',act:'journal'}},
 ],
 'chief-ghoul':[
  {who:'촌장',text:'…돌아왔군. 성녀님은 찾았나.',mood:'worried'},
  {who:'나',text:'찾았어요. 하지만 비비앙이라는 여자가 데려갔어요. 그리고… 할리안 얘기를 들었어요.'},
  {who:'나',text:'성녀님이 할리안을 구울 전사로 만들었다고 했어요. 동굴에는 정말 구울 전사들이 있었어요.'},
  {who:'촌장',text:'…구울이라니. 그 아이를 봤나?',mood:'worried'},
  {who:'나',text:'누가 할리안인지는 알아볼 수 없었어요.'},
  {who:'촌장',text:'…마물들이 끌고 간 거야. 다들 그렇게…',mood:'angry'},
  {who:'촌장',text:'……아니. 이제 그만두세. 남은 게 나 하나뿐인데, 누굴 더 속이겠나.',mood:'worried'},
  {who:'촌장',text:'수비대장 자리를 요아힘에게 맡기려던 무렵부터 그 아이가 달라졌네. 나를 보는 눈에는 원망이 가득했지.',mood:'worried'},
  {who:'촌장',text:'요아힘에게 맡긴다고 써 둔 쪽지가 없어졌을 때, 알아챘어야 했네.',mood:'worried'},
  {who:'촌장',text:'요아힘을 볼 때는 살기가 비쳤고, 성녀님을 보는 눈빛은… 아비로서 입에 담기도 부끄러운 것이었네.',mood:'worried',shot:'hero'},
  {who:'촌장',text:'다 보고 있었네. 보면서도 모른 척했어. 어릴 적 그 총명하고 겁 없던 아이가 아직 그 안에 있다고 믿고 싶어서.',mood:'worried'},
  {who:'촌장',text:'요아힘이 고블린 무리에 그렇게 쓰러질 사람이 아니란 것도, 나는 누구보다 잘 알았네. 그런데도 묻지 않았어. 답이 무서워서.',mood:'worried',shot:'two'},
  {who:'촌장',text:'그 아이마저 끌려가던 날, 다 내려놓고 싶었네. 그런데 나만 보고 버티는 사람들이 있어서… 그것도 못 했지.',mood:'worried',shot:'them'},
  {who:'촌장',text:'그 아이를 그렇게 키운 건 나일세. 요아힘도, 성녀님도… 내 아들이 아니라, 모른 척한 내가 그렇게 만든 거야.',mood:'worried'},
  {who:'나',text:'촌장님 혼자 짊어질 일은 아니에요. 그날 무슨 일이 있었는지는 아직 아무도 몰라요.'},
  {who:'촌장',text:'…고맙네. 하지만 오늘은 혼자 있게 해 주게. 그래도 그 아이를 위해 울어 줄 사람은 이 아비 하나뿐이니.',mood:'worried'},
  {who:'나',text:'(성녀님이 묵던 방이 여관에 있었지. 밀로나한테 물어보자.)'},
 ],

 // After M08 (2026-11-29): Elena was not killed; Vivian took her and the shrouded Joachim.
 'inn-ending':[
  {who:'여관 주인',text:'…돌아왔네. 얼굴 보니 찾긴 찾았구나.',mood:'smile'},
  {who:'나',text:'성녀님은 동굴 깊은 곳에 계셨어. …마녀가 되어 있었어.'},
  {who:'나',text:'겨우 쓰러뜨렸는데, 비비앙이라는 여자가 나타나 성녀님을 데려갔어. 천에 싸인 요아힘도 같이.'},
  {who:'여관 주인',text:'비비앙… 처음 듣는 이름이야. 없어졌다던 요아힘은, 거기 있었구나.',mood:'surprised'},
  {who:'여관 주인',text:'요아힘이 쓰러진 그날 밤, 그분 방에 늦게까지 불이 켜져 있었어. 아침에 올라가 보니 안 계셨고. 내가 본 건 그게 다야.',mood:'worried',shot:'hero'},
  {who:'여관 주인',text:'처음에 말 못 해서 미안해. 그 방에 일지가 한 권 남아 있어. 남의 일기라 말을 꺼내기가 그랬어. 이제는 네가 읽어 보는 게 맞는 것 같아.',mood:'worried',shot:'them'},
  {who:'나',text:'(성녀님이 왜 그렇게 됐는지, 어디로 갔는지. 읽어 봐야겠어.)'},
 ],
 'chief-idle':[
  {who:'촌장',text:'목책 고칠 일손이 모자라네. 힘쓸 사람이면 언제든 환영일세.'},
 ],
 'elder-idle':[
  {who:'할머니',text:'목책 밖은 요즘 해만 지면 무섭단다. 일찍 들어오너라.',mood:'worried'},
 ],
 'guard-idle-1':[
  {who:'보초병',text:'성문은 저희가 봅니다. 낮에는요. …밤에도 보고요.'},
 ],
 'guard-idle-2':[
  {who:'보초병',text:'종이 계속 울리면 창부터 잡으세요. 밤에 한 번만 울리면 다들 무사하다는 뜻이었는데… 그걸 치던 사람이 이제 없습니다.'},
 ],
 'trainee-boy-idle':[
  {who:'꼬마 훈련병',text:'하나, 둘! 하나, 둘! …아, 팔 아파요.'},
 ],
 'trainee-girl-idle':[
  {who:'꼬마 훈련병',text:'발탄 아저씨가 발부터 보래요. 검은 그다음이래요.'},
 ],
 'smith-idle':[
  {who:'대장장이',text:'날 상했으면 가져와라. 고쳐 주마.'},
 ],
 // 2026-11-26: the one greeting line above the service choices (NPCS menu; story.js interact).
 'smith-menu':[
  {who:'대장장이',text:'왔구나. 사러 왔냐, 손보러 왔냐?',mood:'smile'},
 ],
 'herbalist-menu':[
  {who:'약초사',text:'어서 오세요. 오늘은 뭐가 필요하세요?',mood:'smile'},
 ],
 'herbalist-idle':[
  {who:'약초사',text:'숲 근처에 가시면 물은 절대 마시지 마세요.',mood:'worried'},
 ],
 // M01 (2026-11-30): a light hello at the gate before the inn (his reunion lines, youth-greet, come first).
 'jeffrey-gate':[
  {who:'제프리',text:'밀로나 누나한테 먼저 들러요. 누나 온다는 소식 듣고 아침부터 문밖만 내다보던데요.',mood:'smile'},
  {who:'나',text:'그래, 이따 보자.'},
 ],
 'youth-idle':[
  {who:'제프리',text:'정찰 나갈 때마다 짐승 발자국이 늘어요. 누나도 조심해요.',mood:'worried'},
 ],
 // 2026-11-24 homecoming: first greetings (NPCS greet) and the optional errands (ERRANDS).
 'instructor-idle':[
  {who:'양아버지',text:'앉았다 가거라. 날이 무디면 대장간에 들르고. 검은 손질하는 만큼 버틴다.',mood:'smile'},
 ],
 'chief-greet':[
  {who:'촌장',text:'자네로군. 오 년 만인가. 용병단에 들어갔다더니 제법 태가 나는구먼.',mood:'smile'},
  {who:'나',text:'촌장님도 평안하셨어요?'},
  {who:'촌장',text:'평안할 틈이 있었겠나. 마을 사정이 좋지 않네. …그래도 잘 왔네.',mood:'worried'},
 ],
 'elder-greet':[
  {who:'할머니',text:'아이고, 이게 누구야! 얼마 만인지 가물가물하구먼… 다섯 해는 넘긴 것 같은데. 아주 늠름해져서 왔네. 밥은 먹었니?',mood:'smile'},
  {who:'나',text:'할머니도 참. 오자마자 밥 얘기부터 하세요.'},
  {who:'할머니',text:'밥 얘기 말고 할 얘기가 뭐 있누. 그 먼 데서 몸 성히 왔으면 됐지. 배부터 채워라.',mood:'smile'},
 ],
 'herbalist-greet':[
  {who:'약초사',text:'어머, 돌아오셨네요! 오 년 만이죠? 몰라볼 뻔했어요.',mood:'surprised'},
  {who:'약초사',text:'아버님이 요즘 부쩍 문 쪽을 보시더니, 기다리셨나 봐요. 다친 데는 없으세요?',mood:'smile'},
  {who:'나',text:'멀쩡해요. 약방은 그대로네요.'},
  {who:'약초사',text:'길 떠나실 거면 물약 챙겨 가세요. 사 가셔도 되고, 재료가 있으면 여기서 만들어도 돼요.',mood:'smile'},
 ],
 'youth-greet':[
  {who:'제프리',text:'누나! 진짜 누나 맞아요? 오 년 만이잖아요. 용병단 들어갔다더니, 검 차고 오니까 딴사람 같네요!',mood:'smile'},
  {who:'나',text:'제프리? 목책에 매달려 놀던 녀석이 언제 이렇게 컸어.'},
  {who:'제프리',text:'저 이제 마을 정찰병이에요. 평원이고 숲 어귀고 제가 제일 많이 돌아요.',mood:'smile'},
  {who:'제프리',text:'요즘은 짐승들이 이상하게 사나워서 하루도 편할 날이 없지만요.',mood:'worried'},
 ],
 'smith-greet':[
  {who:'대장장이',text:'손잡이 감은 매듭을 보니 네 검이구나. 오 년 만이냐.',mood:'smile'},
  {who:'대장장이',text:'어릴 적엔 저 모루에도 손이 안 닿더니. 용병단 밥이 맞았나 보다.',mood:'smile'},
  {who:'대장장이',text:'자, 어디 한번 보자. 날 상했으면 언제든 가져와라.'},
 ],
 'youth-errand':[
  {who:'제프리',text:'누나, 부탁 하나만 해도 돼요? 울타리 밖에 짐승 발자국이 잔뜩이에요.',mood:'worried'},
  {who:'제프리',text:'정찰 나갈 때마다 자꾸 따라붙어서요. 대평원 쪽에서 두 마리만 쫓아내 주세요.',mood:'worried'},
  {who:'나',text:'알았어. 쓸 만한 가죽이나 송곳니가 나오면 챙겨 둘게.'},
 ],
 'youth-errand-wait':[
  {who:'제프리',text:'울타리 밖 놈들, 아직 기웃거려요. 대평원 쪽이에요.',mood:'worried'},
 ],
 'youth-errand-done':[
  {who:'제프리',text:'벌써요? 역시 누나네요.',mood:'smile'},
  {who:'제프리',text:'요아힘 형도 이런 부탁은 두말없이 들어줬어요. 다녀와서는 꼭 성녀님한테 다친 데를 보여 줬고요.',mood:'smile'},
  {who:'제프리',text:'둘이 나란히 목책에 앉아 있던 게 엊그제 같은데…',mood:'worried'},
  {who:'나',text:'(제프리도 많이 힘들었겠구나.)'},
 ],
 // Jeffrey's defense errand (W01, defense-waves.js): offer, the start of a stage by band
 // (2–4 / 5–7 / 8–9 / 10), after a lost stage, a talk during one, the last report.
 'jeffrey-waves-offer':[
  {who:'제프리',text:'누나, 큰일이에요. 숲 쪽 마물들이 목책으로 몰려오고 있어요. 막을 때마다 다음엔 더 많이, 더 세게 와요.',mood:'surprised'},
  {who:'제프리',text:'저희만으로는 못 버텨요. 목책을 같이 지켜 주세요. …저기, 벌써 오고 있어요!',mood:'worried',cue:{sound:'alarm'}},
  {who:'나',text:'알았어. 내 옆에 붙어 있어.'},
 ],
 'jeffrey-waves-early':[
  {who:'제프리',text:'또 와요! 이번엔 수가 더 많아요. 목책 앞에서 막아 주세요!',mood:'surprised'},
 ],
 'jeffrey-waves-mid':[
  {who:'제프리',text:'놈들 움직임이 달라졌어요. 활 든 놈들이 뒤에서 쏘고, 덩치 큰 놈까지 섞였어요.',mood:'worried'},
  {who:'제프리',text:'화살이 날아오면 옆으로 피하세요. 준비됐죠? 가요!'},
 ],
 'jeffrey-waves-late':[
  {who:'제프리',text:'이젠 숲이 통째로 내려오는 것 같아요… 그래도 누나가 있으니까 버틸 수 있어요.',mood:'worried'},
  {who:'제프리',text:'물약 챙겼죠? 목책 무너지기 전에 끝내요!'},
 ],
 'jeffrey-waves-last':[
  {who:'제프리',text:'이번이 마지막 큰 무리예요. 홉고블린이 둘이나 보여요.',mood:'worried'},
  {who:'제프리',text:'이것만 막으면 숲도 한동안 조용할 거예요. 누나, 부탁해요!',mood:'smile'},
 ],
 'jeffrey-waves-retry':[
  {who:'제프리',text:'누나, 괜찮아요? 놈들은 일단 물러났어요. 숨 고르고 다시 가요.',mood:'worried'},
 ],
 'jeffrey-waves-hold':[
  {who:'제프리',text:'목책이에요! 놈들이 아직 남았어요!',mood:'surprised'},
 ],
 // After a held stage (2026-11-30, user): thanks, and the talk ends; the next talk brings the next wave.
 'jeffrey-waves-thanks':[
  {who:'제프리',text:'막았어요! 누나 덕분에 목책이 멀쩡해요. 고마워요.',mood:'smile'},
  {who:'제프리',text:'놈들이 다시 모이면 바로 알려 줄게요. 그때 또 부탁해요.',mood:'smile'},
 ],
 'jeffrey-waves-done':[
  {who:'제프리',text:'…다 막았어요. 열 번을, 정말로 다요.',mood:'surprised'},
  {who:'제프리',text:'요아힘 형이 지키던 목책을 누나가 지켜 줬네요. 고마워요, 누나.',mood:'smile'},
  {who:'나',text:'너도 끝까지 잘 버텼어.'},
 ],
 'herbalist-errand':[
  {who:'약초사',text:'손이 빈 김에 하나 알려 드릴게요. 회복약 한 병 만드는 법이요.',mood:'smile'},
  {who:'약초사',text:'달이슬 약초 두 줌이면 돼요. 이건 제가 드릴게요. 제 앞에서 조제로 한 병 만들어 보세요.',mood:'smile',effects:['give:moon-herb:2']},
  {who:'약초사',text:'만든 약은 가방에서 빠른 사용에 등록해 두세요. 싸울 때 바로 꺼내 마실 수 있어요.'},
 ],
 'herbalist-errand-wait':[
  {who:'약초사',text:'조제 탁자는 늘 비어 있어요. 약초 두 줌이면 한 병이에요.',mood:'smile'},
 ],
 'herbalist-errand-done':[
  {who:'약초사',text:'잘 만드셨네요. 성녀님도 처음엔 물 온도를 못 맞춰서 몇 번이고 다시 끓이셨어요.',mood:'smile'},
  {who:'약초사',text:'제가 본 마지막 날, 성녀님은 물을 데워 놓으시면서 오늘은 늦을 거라고 하셨어요. 기다릴 사람이 있다고요.',mood:'worried'},
  {who:'약초사',text:'그 물이 다 식도록 아무도 안 돌아왔어요. …가끔 그 생각을 해요.',mood:'worried'},
 ],
 'elder-errand':[
  {who:'할머니',text:'얘야, 부탁 하나 하자. 짐승들이 밭을 다 헤집어서 먹을 게 없구나.',mood:'worried'},
  {who:'할머니',text:'멧돼지 고기 한 덩이만 구해 오면 오늘 저녁 국을 끓여 주마. 너도 먹고 가고.',mood:'smile'},
  {who:'나',text:'대평원에 멧돼지가 다니던데. 잡아서 가져올게요.'},
 ],
 'elder-errand-wait':[
  {who:'할머니',text:'멧돼지 고기 한 덩이면 된다. 대평원 풀숲에 멧돼지가 다니지.'},
 ],
 'elder-errand-done':[
  {who:'할머니',text:'아이고, 실하기도 하지. 국 끓이는 동안 앉아 있거라.',mood:'smile'},
  {who:'할머니',text:'…엘레나도 여기 앉아서 국을 먹곤 했지. 마지막엔 요아힘이랑 둘이 왔어. 숟가락 소리가 둘이라 참 좋았는데.',mood:'smile'},
  {who:'할머니',text:'그게 마지막인 줄 알았으면 한 그릇 더 먹여 보낼걸 그랬지.',mood:'worried'},
 ],
 'smith-errand':[
  {who:'대장장이',text:'곰하고 붙었다며. 날 좀 보자. …이가 나갔구나.',mood:'worried'},
  {who:'대장장이',text:'우선 작업대에서 무뎌진 장비부터 한 번 수리해 봐. 손질 끝나면 강화에 쓸 쇳조각을 챙겨 주마.'},
 ],
 'smith-errand-wait':[
  {who:'대장장이',text:'작업대 비어 있다. 장비 수리부터 한 번 해 봐.'},
 ],
 'smith-errand-done':[
  {who:'대장장이',text:'깔끔하게 잡혔군. 약속대로 쇳조각을 챙겨 주마.',mood:'smile'},
  {who:'대장장이',text:'수리로 끝낼 게 아니라 날을 더 벼려 볼 차례다. 준비되면 다시 말을 걸어.'},
 ],
 'smith-forge-errand':[
  {who:'대장장이',text:'자, 이제 직접 망치를 쥐고 장비를 강화해 볼 차례다.'},
  {who:'대장장이',text:'작업대에서 장비를 한 번 강화해 봐. 서두르지 말고, 때를 맞춰 내리쳐라. 쇳조각 하나 더 얹어 주마.',effects:['give:iron-scrap:1']},
 ],
 'smith-forge-wait':[
  {who:'대장장이',text:'작업대 비어 있다. 장비 강화 한 번 해 봐.'},
 ],
 'smith-forge-done':[
  {who:'대장장이',text:'손목 힘이 좋구나. 처음치고 제법이다.',mood:'smile'},
  {who:'대장장이',text:'요아힘 검을 마지막으로 벼린 게 그날 이틀 전이다. 날을 세워 달라더군. 어디에 쓸 거냐니까 그냥 쓸 데가 있다고만 했다.',mood:'worried'},
  {who:'나',text:'(요아힘은 어디에 가려던 걸까.)'},
 ],
 'chief-errand':[
  {who:'촌장',text:'…숲으로 간다지. 마을 일로 하나만 부탁하세. 숲 어귀에서 고블린 궁수들이 길 가는 사람을 노린다네.',mood:'worried'},
  {who:'촌장',text:'거리를 두고 쏘아 대니 마을 사람들은 손을 못 써. 궁수 둘만 정리해 주게.',mood:'worried'},
  {who:'나',text:'화살은 피하고, 가까이 붙어서 끝낼게요.'},
 ],
 'chief-errand-wait':[
  {who:'촌장',text:'궁수들은 숲 야영지 근처에 있다네. 화살이 날아오면 옆으로 피하게.',mood:'worried'},
 ],
 'chief-errand-done':[
  {who:'촌장',text:'길이 한결 낫겠군. 고맙네.',mood:'smile'},
  {who:'촌장',text:'…지난번엔 언성을 높였네. 아들 얘기만 나오면 나도 모르게 그렇게 되네.',mood:'worried'},
  {who:'촌장',text:'자네가 무얼 찾든 말리지 않겠네. 다만 마을 사람들까지 다치게 하진 말게.',mood:'worried'},
 ],
 'smith-chain':[
  {who:'대장장이',text:'숲 깊은 데서 갑옷 입은 송장이 돌아다닌다더라. 그 사슬, 고리 하나만 떼어 와 봐라.'},
  {who:'대장장이',text:'쇠를 보면 어디서 만든 건지 안다. 우리 마을 물건인지 봐야겠다.'},
  {who:'나',text:'구울 전사를 쓰러뜨리면 챙겨 올게요.'},
 ],
 'smith-chain-wait':[
  {who:'대장장이',text:'사슬 고리 하나면 된다. 갑옷 입은 송장한테서 떼어 와.'},
 ],
 'smith-chain-done':[
  {who:'대장장이',text:'…오래된 사슬이다. 우리 마을 쇠는 아니야.',mood:'worried'},
  {who:'대장장이',text:'마을 사람이 아니라니 그나마 다행이다. 고생했다.',mood:'worried'},
 ],
 // 2026-11-27 homecoming line (1127-story): reunions, the new main steps, the forest clues, the driver's alpha errand.
 'village-return':[
  {who:'나',text:'(오 년 만이네. 목책도, 여관 간판도 그대로야.)',shot:'over',sees:{x:0,z:20}},
 ],
 'inn-greet':[
  {who:'여관 주인',text:'…왔구나. 제프리 녀석이 아침부터 문 앞을 들락거리더라.',mood:'smile'},
  {who:'여관 주인',text:'오 년이야, 리카. 편지 한 장 없이 오 년. 살아는 있었네.',mood:'worried'},
  {who:'나',text:'용병단 일이 바빠서. 넌 하나도 안 변했다, 밀로나.'},
  {who:'여관 주인',text:'난 늘 이 자리지. 앉아, 따뜻한 거 한 잔 내줄게.',mood:'smile'},
 ],
 'inn-menu':[
  {who:'여관 주인',text:'왔어? 쉬어 갈 거야, 아니면 할 얘기 있어?',mood:'smile'},
 ],
 'instructor-greet':[
  {who:'양아버지',text:'멀리서부터 네 발소리가 들리더구나. 오 년이 지났는데도 오른발을 조금 끄는 건 그대로구나.',mood:'smile'},
  {who:'나',text:'그걸 듣고 저인 줄 아셨어요?'},
  {who:'양아버지',text:'너를 몇 년을 키웠는데 그걸 모르겠느냐. …얼굴 좀 보자. 많이 탔구나. 어디 다친 데는 없고?',mood:'smile'},
  {who:'나',text:'멀쩡해요. 아버지야말로 다리는 좀 어떠세요?'},
  {who:'양아버지',text:'보다시피다. 이리 와 앉아라. 오늘은 검 내려놓고.',mood:'smile'},
 ],
 'instructor-call':[
  {who:'양아버지',text:'기별 받고 바로 왔구나. 요즘 짐승들이 울타리 코앞까지 내려온다. 이 다리로는 목책에 설 수가 없어서 너를 불렀다.',mood:'worried'},
  {who:'나',text:'성녀님 일도 여쭤보려고요. 아버지도 그분을 아셨어요?'},
  {who:'양아버지',text:'비 오는 날이면 묻지도 않고 와서 이 다리에 약을 갈아 주시던 분이다. …그분 얘기는 아직 쉽게 안 나오는구나.',mood:'worried'},
  {who:'양아버지',text:'그날 일은 나도 다 끝난 뒤에야 전해 들었다. 내 입으로 옮기느니, 그 자리에 있던 사람들한테 직접 듣는 게 나을 게다.',mood:'worried'},
  {who:'양아버지',text:'그리고 네가 떠나던 해에 태어난 망아지 있지? 제자 녀석이 타면서 길을 들였는데, 이젠 제법 든든하게 컸다.',mood:'smile',shot:'hero'},
  {who:'나',text:'그 망아지가요? 아직 데리고 계셨어요?'},
  {who:'양아버지',text:'이 다리로는 탈 일이 없으니 너 오기만 기다렸지. 오늘부터 네가 타거라. 길에서 부르면 온다.',mood:'smile'},
  {who:'양아버지',text:'촌장부터 찾아가라. 마을 일은 그 사람이 제일 잘 안다. 짐승 일로도 네 손이 필요할 게다.'},
 ],
 'instructor-joachim':[
  {who:'나',text:'촌장님이 뭔가 숨기시는 것 같아요. 요아힘은 어떤 사람이었어요?'},
  {who:'양아버지',text:'네가 떠난 뒤에 내가 받은 제자다. 검은 누구보다 빨리 늘었고, 성품은 나보다 나았다.',mood:'smile'},
  {who:'양아버지',text:'마지막 해엔 대련에서 내가 지는 날이 더 많았다. 겁먹은 젊은이들한테 창 쥐는 법부터 가르쳤고, 홉고블린이 무리를 끌고 온 날에도 한 사람도 잃지 않고 문을 지켜 낸 게 그 아이다.',mood:'smile',shot:'two'},
  {who:'양아버지',text:'그런 아이가 고블린 무리에 쓰러졌다니… 아직도 믿기지가 않는다.',mood:'worried',shot:'hero'},
  {who:'양아버지',text:'제프리를 찾아가 봐라. 요아힘, 성녀님과 가장 가까웠던 녀석이다. 지금은 마을 정찰을 맡고 있다.',shot:'them'},
 ],
 'jeffrey-bear':[
  {who:'제프리',text:'누나, 아버님이 보내셨어요? …요아힘 형 얘기 때문이죠.',mood:'worried'},
  {who:'제프리',text:'다 말해 줄게요. 그런데 지금은 자리를 뜰 수가 없어요. 평원 언덕에 곰이 한 마리 눌러앉아서 정찰로가 막혔거든요.',mood:'worried'},
  {who:'제프리',text:'그냥 곰이 아니에요. 두 발로 서서 앞발을 주먹처럼 휘둘러요. 저 혼자서는 어림도 없어요.',mood:'surprised',shot:'hero'},
  {who:'제프리',text:'누나가 그놈만 처리해 주면, 앉아서 다 얘기할게요.',mood:'worried',shot:'them'},
  {who:'제프리',text:'주먹을 크게 젖혔다가 내리쳐요. 정면에서 받지 말고, 헛치게 한 다음에 치세요.'},
  {who:'나',text:'알았어. 언덕이라고 했지?'},
 ],
 'jeffrey-truth':[
  {who:'제프리',text:'그 곰을 잡았다고요? …역시 누나네요. 여기 앉아요. 다 얘기할게요.',mood:'surprised'},
  {who:'제프리',text:'그날 고블린들이 목책으로 몰려왔어요. 끝이 안 보일 만큼요. 다쳐도 물러서질 않았고요. 그래도 요아힘 형이라면 막았을 놈들이었어요.',mood:'worried'},
  {who:'제프리',text:'그런데 형이 이상했어요. 무언가에 마비된 것처럼 몸이 굼떴어요. 그러다 고블린들한테 크게 다쳐서…',mood:'worried'},
  {who:'제프리',text:'성녀님이 달려왔을 때 형이 손을 뻗었는데, 닿지 못했어요. 성녀님은 형을 안고 빛이 다 꺼질 때까지 기도했고요. 그래도 형은… 눈을 안 떴어요.',mood:'worried',shot:'hero'},
  {who:'제프리',text:'그리고… 성녀님이 갑자기 할리안 형한테 달려들려다가 그대로 주저앉았어요. 그런 성녀님은 처음 봤어요.',mood:'worried',shot:'them'},
  {who:'나',text:'(손을 뻗어도 닿지 않던 그 꿈… 설마, 그게 요아힘이었을까.)'},
  {who:'나',text:'(마비된 것처럼 굼떴다고… 짐작 가는 게 있어. 제나한테 물어보자.)'},
 ],
 'herbalist-poison':[
  {who:'나',text:'요아힘이 쓰러지던 날, 마비된 것처럼 몸이 굼떴대요. 그런 걸 일으키는 게 있을까요?'},
  {who:'약초사',text:'…마비독 같아요. 작년 가을에 고블린 야영지에서 그런 독이 나온 적이 있어요.',mood:'worried'},
  {who:'약초사',text:'그날 정말 그걸 썼는지는 모르겠지만요.',mood:'worried'},
  {who:'약초사',text:'그리고 그날 성녀님이 할리안 씨한테 화를 내셨다면서요. 그것도 이상해요.',mood:'worried',shot:'hero'},
  {who:'약초사',text:'제가 아는 성녀님은 누구한테도 언성 한 번 높인 적이 없는 분이었어요. 그 얘기만은 아무리 생각해도 이해가 안 돼요.',mood:'worried',shot:'them'},
  {who:'나',text:'(촌장님께 직접 여쭤봐야겠어.)'},
 ],
 'chief-halian':[
  {who:'나',text:'촌장님. 그날 요아힘이 마비된 것처럼 몸이 굼떴대요. 제나는 마비독 같다고 했고요.'},
  {who:'나',text:'그리고 성녀님이 할리안에게 달려들려 했다고 들었어요. 무슨 일이 있었던 거예요?'},
  {who:'촌장',text:'…제프리 녀석이군. 그 아이가 무얼 봤든, 그건 슬픔에 눈이 먼 사람이 한 일일세.',mood:'angry'},
  {who:'촌장',text:'마비독? 고블린이 독을 쓴다는 건 이 마을 사람이면 다 아네. 그게 내 아들과 무슨 상관인가.',mood:'angry'},
  {who:'나',text:'상관이 있다고 하진 않았어요. 그날 일을 알고 싶을 뿐이에요.'},
  {who:'촌장',text:'자네가 묻는 건 그날 일이 아니야. 내 아들이지.',mood:'angry'},
  {who:'촌장',text:'할리안은 마을을 지키다 마물에게 끌려갔네. 시신도 못 찾은 아이를… 이제 와서 죄인으로 만들 셈인가.',mood:'angry',shot:'two'},
  {who:'촌장',text:'…그만 가 보게. 오늘은 더 할 말이 없네.',mood:'worried',shot:'them'},
  {who:'나',text:'(손을 떨고 계셨어. 무언가 알고 계신 거야. 고블린들이 내려온 곳, 마물의 숲부터 살펴보자.)'},
 ],

 'clue-poison':[
  {who:'나',text:'(고블린이 떨어뜨린 작은 약병이야. 바닥에 끈적한 게 말라붙어 있어.)',shot:'hero',sees:CAMP},
  {who:'나',text:'(무기에 바르는 거겠지. 제나가 말한 마비독이 이건가.)',shot:'over'},
 ],
 'clue-sword':[
  {who:'나',text:'(이 검… 손잡이에 감긴 붉은 끈. 할리안이 어릴 때부터 차고 다니던 검이야.)',shot:'hero',sees:CAMP},
  {who:'나',text:'(목책 아래서 같이 목검을 휘두르던 때, 할리안은 지고 나면 늘 이 끈을 풀었다 다시 감았지. "촌장 아들은 지면 안 된대.")',shot:'over'},
  {who:'나',text:'(마물들에게 끌려갔다고 했지. 그럼 할리안도 이 근처까지 왔던 거야.)',shot:'hero'},
 ],
 'clue-armor':[
  {who:'나',text:'(홉고블린이 걸치고 있던 가죽 갑옷이야. 어깨에 새긴 마을 문장… 할리안이 즐겨 입던 거야.)',shot:'over',sees:CAVE_MOUTH},
  {who:'나',text:'(안감에 구겨진 쪽지가 끼여 있어. 촌장님 글씨야. "목책 지휘는 요아힘에게 맡긴다.")',shot:'hero'},
  {who:'나',text:'(가죽이 그을리고 찢겨 있어. 그날 할리안에게 무슨 일이 있었던 걸까.)',shot:'over'},
 ],
 // 2026-11-27 (1127-chapter): the bear's arrival (M04 bear intro) and Jeffrey's thanks (M04 choice line).
 'bear-start':[
  {who:'나',text:'(크다. 저 주먹에 맞서 버티지 말자. 젖히면 피하고, 헛친 뒤에 벤다.)',shot:'over'},
 ],
 'jeffrey-bear-reward':[
  {who:'제프리',text:'약속한 답례예요. 정찰대 창고에서 하나 골라 가세요.',mood:'smile'},
 ],
 'youth-cave-wait':[
  {who:'제프리',text:'저는 여기서 기다릴게요. …꼭 돌아와요, 누나.',mood:'worried'},
 ],
 // 2026-11-29: Elena's fight, from the user's brief (Docs/0.3/CAVE-DUNGEON-BRIEF.md). She raves at the
 // altar and the two do not understand each other; at half health and at her turn, a line over her
 // head; her fall is the brief's "Vivian's intervention (improved)": she is taken with Joachim's body.
 'elena-start':[
  {who:'엘레나',text:'아니야… 이것도 아니야. 아무리 실험해도 방법이 보이지 않아.',cut:'altar'},
  {who:'엘레나',text:'난 요아힘을 좀비나 구울처럼 일으켜 세우고 싶은 게 아니야. 정말로 그를 되돌리고 싶은 거야.',cut:'grief'},
  {who:'나',text:'엘레나 성녀님? 교회에서 성녀님을 찾고 있어요. 저와 함께 마을로 돌아가요.',cut:'call'},
  {who:'엘레나',text:'내게서 그 사람을 빼앗아 간 찌꺼기 같은 할리안처럼… 구울 전사 따위로 만들고 싶은 게 아니라고!',cut:'burst',burst:true},
  {who:'나',text:'할리안이… 구울이 됐다고요? 무슨 말이에요?',cut:'doubt'},
  {who:'엘레나',text:'…너. 길에서 그렇게 겁을 줬는데, 여기까지 왔어? 그 사람 곁에는 아무도 못 가.',cut:'apart'},
  // The same words as in chapter 2 (E33, 'c2-rika'), where she says what it was she saw: Valtan's stance, and his.
  {who:'엘레나',text:'그 자세로… 나한테 오지 마.',cut:'halo'},
 ],
 'elena-half':[
  {who:'엘레나',text:'돌려줘… 그 사람을 돌려줘!'},
 ],
 // What she left in the cave (cave-dungeon.js): why it is looked for, before the first of them and after it (user 2026-12-26).
 'cave-relic':[
  {who:'나',text:'(누가 여기 두고 간 물건이 있어. 성녀님 것이라면, 무슨 일이 있었는지 알 수 있을지도 몰라.)',shot:'over'},
 ],
 'cave-relic-read':[
  {who:'나',text:'(이 이야기를 하면… 성녀님이 돌아봐 줄지도 몰라.)',shot:'hero'},
 ],
 // Called out while she gathers a great spell, once for each thing found (elena-plea.js): over their heads, the fight goes on.
 'elena-plea-prayer-book':[
  {who:'나',text:'마을 사람들 이름을 다 적어 두셨잖아요!'},
  {who:'엘레나',text:'…읽지 마. 그건…'},
 ],
 'elena-plea-chalice':[
  {who:'나',text:'그 잔으로 약을 먹여 주셨잖아요!'},
  {who:'엘레나',text:'…이제 아무도 안 마셔.'},
 ],
 'elena-plea-alchemy-journal':[
  {who:'나',text:'요아힘을 살리려고 쓰신 거잖아요. 다 읽었어요!'},
  {who:'엘레나',text:'그 이름을… 부르지 마!'},
 ],
 // Before her turn (elena-omen.js; user 2026-12-28: it came without a sign or a reason). Why it is hands that grow: act4.js, her own side of it.
 'elena-omen':[
  {who:'나',text:'끝났어요, 성녀님. 이제 같이 돌아가요.'},
  {who:'엘레나',text:'…요아힘. 손이… 안 닿아.'},
  {who:'엘레나',text:'또 데려가려는 거지… 안 돼. 붙잡을 손이, 더 필요해.'},
  {who:'나',text:'(바닥이 울려. 저 기둥에서 뭔가가… 성녀님한테 기어가고 있어.)'},
 ],
 'elena-turn':[
  {who:'엘레나',text:'기도로는 그 사람을 살릴 수 없었어. 그날 알았어.'},
 ],
 'elena-fall':[
  {who:'나',text:'성녀님, 이제 그만해요. 검은 거둘게요. 해치러 온 게 아니에요.'},
  {who:'엘레나',text:'내가 지켜 준 사람들이… 그 사람을 앗아갔어. 여신님도 나를 버렸고.'},
  {who:'엘레나',text:'아무것도 되찾지 못했어. 이번에도… 손이 안 닿아.'},
  {who:'엘레나',text:'보고 있지? 다 알아… 도와줘, 비비앙. 아직 끝낼 수 없어!'},
 ],
 'elena-vivian':[
  {who:'비비앙',text:'그만. 여기서 부서지면 아무것도 못 해.'},
  {who:'엘레나',text:'그 사람도… 요아힘도…… 함께……'},
  {who:'비비앙',text:'그래. 혼자 두지 않을게.',mood:'smile'},
 ],
 'elena-shroud':[
  {who:'나',text:'(몸이 안 움직여. 저 여자는 이쪽을 보지도 않았는데…)'},
  {who:'나',text:'(천에 싸인 사람이야. 얼굴은 안 보여. 성녀님이 그쪽으로 손을 뻗고 있어.)'},
 ],
 // She has broken the suppressor (elena-fight.js 'seal', suppressor.js; user 2026-12-24): what sleeps in the cave wakes from now on (cave-depths.js).
 'elena-seal':[
  {who:'비비앙',text:'마석을 눌러 두던 억제기야. 이제 지킬 사람이 없으니, 남겨 둘 이유도 없지.',mood:'smile'},
  {who:'나',text:'(바닥이 울려. 부서진 틈으로 보랏빛이 새어 나오고 있어.)'},
  {who:'비비앙',text:'쫓아올 틈은 없을 거야. 여기 잠든 것들이 곧 일어날 테니까.',mood:'smile'},
  {who:'비비앙',text:'이 인과율에 엮이다니. 너도 참 안됐구나.'},
 ],
 'elena-gone':[
  {who:'나',text:'(꽃 몇 송이만 남았어. …동굴 전체가 울리고 있어. 여기 더 있으면 안 돼. 먼저 마을에 알리자.)'},
 ],
 // The cave awake (W02, cave-depths.js).
 'father-depths':[
  {who:'양아버지',text:'어젯밤부터 숲 쪽에서 땅이 울린다. 너도 느꼈느냐.',mood:'worried'},
  {who:'나',text:'동굴에 있던 여자가 억제기를 부쉈어요. 그게 없으면 안에 잠든 마물들이 깨어난대요.'},
  {who:'양아버지',text:'내버려 두면 목책까지 올라오겠구나.',mood:'worried'},
  {who:'양아버지',text:'한 번에 끝날 일이 아니다. 방 하나를 비우면 숨부터 고르고, 다음 방으로 가거라.'},
  {who:'양아버지',text:'버거우면 돌아서서 나오너라. 물러나는 것도 검술이다.',mood:'worried'},
  {who:'나',text:'(동굴 입구에도 작은 억제기가 있었어. 거기서부터 살펴보자.)'},
 ],
 'father-depths-wait':[
  {who:'양아버지',text:'동굴은 아직 울리더냐. 서두르지 마라. 방 하나씩이다.'},
 ],
 'father-depths-done':[
  {who:'양아버지',text:'땅이 조용해졌다. 고생했다.',mood:'smile'},
  {who:'나',text:'완전히 멎은 건 아니에요. 마석이 거기 있는 한 또 일어날 거예요.'},
  {who:'양아버지',text:'그러면 그때 또 가면 된다. 혼자 다 막겠다는 생각만 하지 마라.',mood:'smile'},
 ],
 'hobgoblin-start':[
  {who:'나',text:'(저 덩치… 고블린들을 부리던 놈이야.)',shot:'over'},
 ],
 'clue-cave':[
  {who:'나',text:'(검도 갑옷도 여기 있는데, 정작 할리안은 어디에도 없어.)',shot:'hero',sees:CAVE_MOUTH},
  {who:'나',text:'(발자국이 숲 안쪽 동굴로 이어져. 동굴 입구에서 검은 기운이 새어 나오고 있어.)',shot:'over'},
  {who:'나',text:'(…뒤에서 발소리가 들려. 낯익은 걸음이야. 제프리?)',shot:'hero'},
 ],
 'jeffrey-witch':[
  {who:'제프리',text:'누나! 숲으로 갔다길래 걱정돼서 따라왔어요. …뭐 좀 찾았어요?',mood:'worried'},
  {who:'나',text:'할리안의 검이랑 갑옷. 고블린들이 갖고 있었어. 발자국은 저 동굴로 이어지고.'},
  {who:'제프리',text:'그 동굴… 실은 지난번 정찰 때 멀리서 본 게 있어요.',mood:'worried'},
  {who:'제프리',text:'홉고블린들이 어떤 여자 말을 듣고 있었어요. 꼭 마녀 같았어요. 잘못 본 줄 알고 아무한테도 말을 못 했어요.',mood:'worried'},
  {who:'제프리',text:'숲 마물들이 대평원까지 내려온 것도 그 마녀 때문이 아닐까 싶어요.',mood:'worried',shot:'hero'},
  {who:'제프리',text:'누나, 그 동굴은 혼자 가기엔 너무 위험해요. 가지 마세요.',mood:'worried',shot:'them'},
  {who:'나',text:'(요아힘도, 성녀님도, 할리안도 다 저 동굴로 이어져. 확인해야 해.)'},
  {who:'나',text:'금방 돌아올게. 여기서 기다려.'},
 ],
 // The alpha's fang (2026-12-08, user: Gunta sends the hero to the smith with it; a legendary sword).
 'driver-fang':[
  {who:'마부',text:'그 우두머리 놈 송곳니, 아직 갖고 있지? 버리지 말거라.',mood:'smile'},
  {who:'마부',text:'대장장이한테 가져가 보렴. 그만한 송곳니면 이 근방에 둘도 없는 검이 나올 게다. 쇳조각 두 개는 내가 보태마.',mood:'smile',effects:['give:iron-scrap:2']},
  {who:'나',text:'(그 송곳니라면 좋은 검이 나오겠어.)'},
 ],
 'driver-fang-wait':[
  {who:'마부',text:'송곳니는 대장장이한테. 망치질 한 번 한 번에 정성을 들여야 한다더구나.'},
 ],
 'driver-fang-done':[
  {who:'마부',text:'허어, 이게 그 송곳니로 만든 검이냐? 날이 살아 있는 것 같구나.',mood:'surprised'},
  {who:'마부',text:'이 길을 다시 다닐 수 있게 된 건 다 네 덕이다. 이것도 받아 두거라.',mood:'smile'},
 ],
 'driver-alpha-wait':[
  {who:'마부',text:'우두머리 늑대는 초원 한가운데를 돌아다닌다. 무리째 덤비니 조심하거라.',mood:'worried'},
 ],
 'driver-alpha-done':[
  {who:'마부',text:'우두머리 늑대를…! 이제야 길이 트이겠구나.',mood:'surprised'},
  {who:'마부',text:'마을 오가는 길도 한결 편해지겠어. 정말 고맙다. 이건 내 성의다.',mood:'smile'},
  {who:'나',text:'(평원도 조금은 조용해지겠지.)'},
 ],
});

// Step types: defeat {kind,count,map,at,summon,tune,intro,arrival,early} (at: lead there; summon: call story foes once the player is inside — omit it to fight the map's own resident; tune: 0.3 balance for foes of that kind; early: a resident of that kind already felled on this visit counts) · turnIn marks a report (! instead of ?) · talk {targets:[npc],dialogues:{npc:id}} · reach {map,reading}
// 2026-11-27 homecoming line (user flow, 1127-story): inn → father → chief (three beasts) →
// father → Jeffrey (bear) → herbalist → chief → the forest → Jeffrey → the witch's cave.
// Ids that kept their meaning kept their id (rewards, receipts); old saves: quest-migration.js.
export const QUESTS=Object.freeze([
 {id:'M00',reward:{gold:30,potions:1},title:'늑대와 마차',steps:[
  // A record continued during this fight has no ambush wolf (the opening stages it only for a new game,
  // and the roaming packs wait for M00): the story calls one in next to the player, anywhere on the plains (2026-11-27 playtest).
  {id:'fight',text:'늑대 처치',type:'defeat',count:1,map:'great-plains',at:{x:OPENING_STAGE.x,z:OPENING_STAGE.z,radius:120},summon:{kind:'gray-wolf',count:1}},
  {id:'wagon',text:'마차 세우기',type:'talk',targets:['driver'],dialogues:{driver:'driver-wagon'}},
  {id:'driver',text:'군타와 대화',type:'talk',targets:['driver'],turnIn:true,dialogues:{driver:'driver-thanks'}},
  {id:'road',text:'몬트하임 마을로 이동',type:'reach',map:'village',reading:'village-return'},
 ]},
 {id:'M01',reward:{potions:1},title:'달빛 여관',steps:[
  // 2026-11-30 (user): at the gate Jeffrey says hello first, then the inn.
  {id:'jeffrey',text:'정문의 제프리와 대화',type:'talk',targets:['youth'],dialogues:{youth:'jeffrey-gate'}},
  {id:'inn',text:'밀로나와 대화',type:'talk',targets:['innkeeper'],dialogues:{innkeeper:'inn-arrive'}},
 ]},
 {id:'M10',reward:{gold:10},title:'발탄',steps:[
  {id:'father',text:'발탄과 대화',type:'talk',targets:['foster-father'],dialogues:{'foster-father':'instructor-call'}},
 ]},
 {id:'M03',reward:{gold:60,potions:1},title:'마을의 부탁',steps:[
  {id:'ask',text:'촌장과 대화',type:'talk',targets:['chief'],dialogues:{chief:'chief-request'}},
  // 3a (1127-chapter): two kinds of beast, so the first hunt shows two ways to fight. quota: kill
  // kinds that fill each part (quests.js); the near ones: lone wolves -57,-50 / -82,8, foxes -72,-10 / -77,-52.
  {id:'hunt',text:'늑대 2 · 여우 1 처치',type:'defeat',map:'great-plains',count:3,quota:[{id:'wolf',count:2,kinds:['gray-wolf','stylized-wolf','wolf-3','wolf']},{id:'fox',count:1,kinds:['fox']}]},
  {id:'report',text:'촌장에게 보고',type:'talk',targets:['chief'],turnIn:true,dialogues:{chief:'chief-report'}},
 ]},
 // choice (1127-chapter): the report ends with a pick (dialogue menu); the id is saved (story.js
 // rewardOf) and pays that reward. reward stays the first one for readers that know no choice.
 {id:'M04',reward:{gold:120,armor:'leather'},choice:{line:'jeffrey-bear-reward',options:[{id:'leather',reward:{gold:120,armor:'leather'}},{id:'potions',reward:{gold:120,potions:3}},{id:'gold',reward:{gold:180}}]},title:'대평원의 곰',steps:[
  {id:'father',text:'발탄에게 묻기',type:'talk',targets:['foster-father'],dialogues:{'foster-father':'instructor-joachim'}},
  {id:'ask',text:'제프리 찾아가기',type:'talk',targets:['youth'],dialogues:{youth:'jeffrey-bear'}},
  {id:'bear',text:'평원 언덕 곰 처치',type:'defeat',kind:'bear',count:1,map:'great-plains',at:{x:-25,z:-16,radius:15},tune:{hp:580,damage:.6,rest:.75,telegraph:.3},intro:'bear-start',arrival:'대평원의 곰이 모습을 드러냈다'},
  {id:'report',text:'제프리에게 보고',type:'talk',targets:['youth'],turnIn:true,dialogues:{youth:'jeffrey-truth'}},
 ]},
 {id:'M11',reward:{gold:40},title:'굳어 버린 몸',steps:[
  {id:'herbalist',text:'제나에게 묻기',type:'talk',targets:['herbalist'],dialogues:{herbalist:'herbalist-poison'}},
  {id:'chief',text:'촌장에게 할리안 묻기',type:'talk',targets:['chief'],turnIn:true,dialogues:{chief:'chief-halian'}},
 ]},
 {id:'M07',reward:{gold:200,potions:1},title:'마물의 숲',steps:[
  {id:'forest',text:'마물의 숲으로 이동',type:'reach',map:'monster-forest'},
  // drops (2026-12-04, user): the first goblin of the step drops the poison, the fifth Halian's sword, the hobgoblin his
  // armour; only while these steps are open (story.js questDrops). items: a reading step's clue is read from the bag.
  // Step ids and order are kept for saved records (the armour is read in the trace step).
  {id:'goblins',text:'야영지 고블린 처치',type:'defeat',kind:'goblin',count:5,map:'monster-forest',at:{x:0,z:1,radius:10},intro:'forest-camp',arrival:'고블린 야영지다!',drops:[{item:'goblin-poison',at:1},{item:'halian-sword',at:5}]},
  {id:'clues',text:'고블린 유류품 살피기',type:'talk',targets:['clue-poison','clue-sword'],items:{'clue-poison':'goblin-poison','clue-sword':'halian-sword'},dialogues:{'clue-poison':'clue-poison','clue-sword':'clue-sword'}},
  {id:'hobgoblin',text:'홉고블린 처치',type:'defeat',kind:'hobgoblin-boss',count:1,map:'monster-forest',at:{x:8,z:-33,radius:12},early:true,intro:'hobgoblin-start',arrival:'홉고블린이 앞을 막아선다',drops:[{item:'halian-armor',at:1}]},
  {id:'trace',text:'갑옷·동굴 흔적 살피기',type:'talk',targets:['clue-armor','clue-cave'],items:{'clue-armor':'halian-armor'},dialogues:{'clue-cave':'clue-cave'}},
  {id:'report',text:'제프리와 대화',type:'talk',targets:['youth'],turnIn:true,dialogues:{youth:'jeffrey-witch'}},
 ]},
 {id:'M12',reward:{gold:50},title:'마녀의 동굴로',steps:[
  {id:'cave',text:'마녀의 동굴로 이동',type:'reach',map:'witch-cave'},
 ]},
 {id:'M08',reward:{gold:300},title:'타락의 성소',steps:[
  // fight: the objective once she fights (phase 1, phase 2), elena-fight.js. at: her altar (ELENA_HOME); the
  // talk starts inside 11 m, before she turns on the hero at 8 m.
  {id:'saint',text:'성소의 성녀 만나기',fight:['타락한 성녀 저지','비탄의 마녀 처치'],type:'defeat',kind:'elena',count:1,map:'witch-cave',at:{x:29,z:-25.5,radius:11},intro:'elena-start'},
 ]},
 // Home: told at the gate (gather: who stands there waiting, story.js), then at her father's chair.
 // hour: she is home early in the morning ("밤새 숲만 보고 있었단 말이에요!"). leave: out of the cave the story takes the road home itself.
 // (story.js hourOn, leaveFor; whoever comes another way walks in as before.)
 {id:'M14',reward:{},title:'다녀왔습니다',steps:[
  {id:'home',text:'몬트하임으로 돌아가기',type:'scene',map:'village',scene:'home-again',at:{x:.3,z:59.5,radius:3.6},wait:.25,hour:6.5,leave:{from:'witch-cave',by:'warrior-v4',to:'warrior-v3'},
   gather:[{id:'youth',x:-.9,z:56.4,near:1.5,pace:3.2},{id:'herbalist',x:.9,z:55.6,near:1.45,pace:1.9},{id:'elder',x:.2,z:54.2,near:2.1,pace:1.1},{id:'smith',x:-.9,z:52.9,near:2.7,pace:1.4}],
   // One shot a line of 'home-again' (story-gather.js).
   shots:[{wide:true},{on:'herbalist'},{on:'smith',side:-1},{on:'elder'},{on:'youth',near:.88},{on:'hero',from:'youth'},{two:'elder'}]},
  {id:'father',text:'발탄에게 돌아왔다고 알리기',type:'talk',targets:['foster-father'],dialogues:{'foster-father':'home-father'}},
 ]},
 {id:'M09',reward:{gold:100},title:'남겨진 방',steps:[
  // 2026-11-30 (user): Elena let slip that Halian was made a ghoul warrior; the chief hears it first.
  {id:'chief',text:'촌장에게 소식 전하기',type:'talk',targets:['chief'],dialogues:{chief:'chief-ghoul'},music:'v03_elena_saint'},
  {id:'report',text:'밀로나에게 돌아가기',type:'talk',targets:['innkeeper'],turnIn:true,dialogues:{innkeeper:'inn-ending'},music:'v03_elena_saint'},
 ]},
 // music: for as long as the talk lasts (story.js lend). dark: the hour turns behind a fade as the scene opens.
 // The last page: a full painting, then the title with the chapters (boot.js chapterOver).
 {id:'M13',reward:{},title:'오 년 만의 편지',steps:[
  // at (user 2026-12-26: it began by itself a breath after Milona's last word): the doorway of the inn's guest wing (scenery-items.js inn-sign),
  // where Elena's room is. Until she goes there the village and the errands are open. linger: found standing there already, it waits that
  // many seconds before it begins, so that Milona's talk and the letter are not one.
  {id:'letter',text:'여관 엘레나의 방에서 편지 쓰기',type:'scene',map:'village',scene:'home-letter',at:{x:-5.4,z:11.6,radius:1.4},wait:.4,linger:8,hour:22,dark:true,music:'v03_elena_saint'},
 ]},
]);
// Their end is not announced (story.js emit, announceReward): no card and no reward text over what was just said. It is paid all the same.
export const QUIET=Object.freeze(['M14','M09','M13']);
// What the loading picture may say of the story (loading-lore.js): no more than Rika has heard. Joachim has a name for her once the chief has said it (chief-report), Jeffrey after her father has sent her to
// him, the water from Jena; and once Elena has been found (M08), nobody is looking for her any more.
export const LORE=log=>[...(log.isDone('M08')?[]:['elena']),'road','trust','ledger',...(log.hasReached('M03','report')&&!log.isDone('M08')?['remember']:[]),...(log.isDone('M03')?['joachim']:[]),
 ...(log.hasReached('M04','ask')?['fence']:[]),...(log.hasReached('M04','report')?['eyes']:[]),...(log.hasReached('M11','chief')?['water']:[])];
// Optional errands (선택 의뢰) between main quests, 2026-11-24. Each teaches one
// village system and lets its giver tell what they themselves saw (errands.js).
// after: main quest that must be done · offer/wait/done: the giver's dialogues.
// Steps: defeat · talk · reach as in QUESTS, deliver {item,count,targets} hands
// bag items over in that talk, town {action:craft|forge|repair|buy,item?}.
export const ERRANDS=Object.freeze([
 // Offered from the chief's first hunt on (2026-12-08, user: take Jeffrey's two-beast errand along with it).
 {id:'S01',giver:'youth',after:'M03',afterStep:'M03/hunt',reward:{gold:25},title:'울타리 밖 발자국',offer:'youth-errand',wait:'youth-errand-wait',done:'youth-errand-done',steps:[
  {id:'hunt',text:'대평원 짐승 처치',type:'defeat',map:'great-plains',count:2},
  {id:'report',text:'제프리에게 보고',type:'talk',targets:['youth'],turnIn:true},
 ]},
 {id:'S02',giver:'herbalist',after:'M10',reward:{gold:10,potions:1},title:'물약 한 병',offer:'herbalist-errand',wait:'herbalist-errand-wait',done:'herbalist-errand-done',steps:[
  {id:'brew',text:'회복약 1병 조제',type:'town',action:'craft',item:'potion'},
  {id:'report',text:'제나에게 보고',type:'talk',targets:['herbalist'],turnIn:true},
 ]},
 {id:'S03',giver:'elder',after:'M03',reward:{gold:20,potions:1},title:'빈 광주리',offer:'elder-errand',wait:'elder-errand-wait',done:'elder-errand-done',steps:[
  {id:'meat',text:'할리파께 멧돼지 고기 전달',type:'deliver',item:'boar-meat',count:1,targets:['elder'],source:{id:'S03-boar',map:'great-plains',kind:'boar',at:{x:66,z:-13,radius:10}}},
 ]},
 {id:'S04',giver:'smith',after:'M04',reward:{gold:30,items:{'iron-scrap':2}},title:'무딘 날',offer:'smith-errand',wait:'smith-errand-wait',done:'smith-errand-done',steps:[
  {id:'repair',text:'작업대서 장비 수리',type:'town',action:'repair'},
  {id:'report',text:'대장장이에게 보고',type:'talk',targets:['smith'],turnIn:true},
 ]},
 {id:'S07',giver:'smith',after:'M04',afterErrand:'S04',reward:{gold:40},title:'날을 벼리다',offer:'smith-forge-errand',wait:'smith-forge-wait',done:'smith-forge-done',steps:[
  {id:'temper',text:'작업대서 장비 강화',type:'town',action:'forge'},
  {id:'report',text:'대장장이에게 보고',type:'talk',targets:['smith'],turnIn:true},
 ]},
 {id:'S05',giver:'chief',after:'M11',reward:{gold:60},title:'숲 어귀의 궁수',offer:'chief-errand',wait:'chief-errand-wait',done:'chief-errand-done',steps:[
  {id:'archers',text:'숲 고블린 궁수 처치',type:'defeat',kind:'goblin-archer',map:'monster-forest',count:2},
  {id:'report',text:'촌장에게 보고',type:'talk',targets:['chief'],turnIn:true},
 ]},
 {id:'S06',giver:'smith',after:'M07',reward:{gold:50},title:'구울의 사슬',offer:'smith-chain',wait:'smith-chain-wait',done:'smith-chain-done',steps:[
  {id:'link',text:'대장장이께 구울 사슬 전달',type:'deliver',item:'ghoul-mail',count:1,targets:['smith'],source:{id:'S06-ghoul',map:'witch-cave',kind:'ghoul-warrior',at:CAVE_NEW?{x:CAMPS['ghoul-patrol'][0],z:CAMPS['ghoul-patrol'][1],radius:8}:{x:31,z:10,radius:8}}},
 ]},
 // The alpha wolf: main quest M06 until 2026-11-27, now the driver's special boss errand unlocked
 // as soon as Jeffrey sends the player out to hunt the bear (M04/bear). Same id and gold ledger
 // entry, so an old save is never paid twice.
 {id:'M06',giver:'driver',after:'M04',afterStep:'M04/bear',special:true,goldSource:'v03-quest-M06',reward:{gold:250},title:'우두머리 늑대',offer:'driver-alpha',wait:'driver-alpha-wait',done:'driver-alpha-done',steps:[
  {id:'alpha',text:'대평원 우두머리 늑대 처치',type:'defeat',kind:'wolf',actor:'alpha-wolf.r8',count:1,map:'great-plains',at:{x:29,z:37,radius:28}},
  {id:'report',text:'군타에게 보고',type:'talk',targets:['driver'],turnIn:true},
 ]},
 // Gunta's fang errand (2026-12-08, user): after the alpha, its fang becomes the legendary sword at the smith's.
 {id:'S08',giver:'driver',after:'M04',afterErrand:'M06',reward:{gold:80},title:'우두머리의 송곳니',offer:'driver-fang',wait:'driver-fang-wait',done:'driver-fang-done',steps:[
  {id:'blade',text:'우두머리 송곳니 검 제작',type:'town',action:'craft',item:'alpha-fang-blade'},
  {id:'report',text:'군타에게 검 보이기',type:'talk',targets:['driver'],turnIn:true},
 ]},
 // Jeffrey's defense errand (2026-11-27, user; 2026-12-04: unlocks after M11 herbalist+chief talks).
 // Ten stronger stages at the palisade, each started by talking to him; a lost stage goes back to before that talk (defense-waves.js).
 {id:'W01',giver:'youth',after:'M11',reward:{gold:500},title:'마물들이 몰려오고 있어요',offer:'jeffrey-waves-offer',wait:'jeffrey-waves-hold',done:'jeffrey-waves-done',steps:[
  {id:'waves',text:'목책 마물 방어',type:'waves',map:'village',targets:['youth'],at:{x:0,z:60.5,radius:9},from:{x:0,z:68},maxAlive:6,
   kinds:{goblin:'goblin-warrior',archer:'goblin-archer',elite:'hobgoblin-boss'},lines:{retry:'jeffrey-waves-retry',thanks:'jeffrey-waves-thanks'},stages:[
   {goblin:3,archer:0,elite:0,hp:1,damage:1,gold:60,line:'jeffrey-waves-early'},
   {goblin:4,archer:0,elite:0,hp:1,damage:1,gold:80,line:'jeffrey-waves-early'},
   {goblin:4,archer:1,elite:0,hp:1.1,damage:1,gold:100,potions:1,line:'jeffrey-waves-early'},
   {goblin:5,archer:2,elite:0,hp:1.15,damage:1.05,gold:120,line:'jeffrey-waves-early'},
   {goblin:4,archer:2,elite:1,hp:1.2,damage:1.1,gold:140,line:'jeffrey-waves-mid'},
   {goblin:6,archer:2,elite:0,hp:1.3,damage:1.15,gold:160,potions:1,line:'jeffrey-waves-mid'},
   {goblin:6,archer:3,elite:0,hp:1.35,damage:1.2,gold:180,line:'jeffrey-waves-mid'},
   {goblin:7,archer:3,elite:1,hp:1.45,damage:1.25,gold:200,line:'jeffrey-waves-late'},
   {goblin:8,archer:4,elite:0,hp:1.5,damage:1.3,gold:220,potions:1,line:'jeffrey-waves-late'},
   {goblin:8,archer:4,elite:2,hp:1.6,damage:1.35,gold:0,line:'jeffrey-waves-last'},
  ]},
 ]},
 // The cave awake (0.4, user 2026-12-24; cave-depths.js): since Vivian broke the suppressor. Five levels for Valtan, and after them as many as one likes.
 // after M09 (2026-12-26, was M14): not between her coming home and what the chief has to say. One taken before goes on.
 {id:'W02',giver:'foster-father',after:'M09',reward:{gold:400},title:'깨어난 동굴',offer:'father-depths',wait:'father-depths-wait',done:'father-depths-done',steps:[
  {id:'depths',text:'동굴의 심층 잠재우기',type:'depths',map:'witch-cave',targets:['foster-father'],stages:[1,2,3,4,5]},
 ]},
]);
export const CHAPTER_END_NOTE='1장 끝 · 이어지는 이야기: 엘레나의 봄';

// First-fight coaching, in order. Each line stays until the player has done it.
// done: moved (metres) · camera (radians turned) · states (controller states)
// allow: the only actions usable during the lesson · wolf: hold | charge | snap
// The first fight's lessons, in the order the user set (2026-11-20): walk and
// look around while the wolf is busy with the horse, then dodge its charge,
// hold the guard, a normal attack, the shield shove and the heavy attack.
// wolf: feed (tearing at the fallen horse) · hold · charge · snap.
// done: moved (metres walked) · camera (radians turned) · states (the
// player's action; with hold, for that many seconds; with combo, as the
// nth hit of a chain; with charged, from the held attack only).
export const COMBAT_HINTS=Object.freeze([
 // 2026-12-08 user: two or three steps are enough (it was 8 m), and the view lesson is turning only.
 // 2026-12-08 (user video): short lines, only what matters; the first line on screen is this "이동".
 // 0.4 (2026-12-22, user: the sword alone is the base): two light cuts, one cut from guard to guard, one blow met
 // with the blade. style: the lesson belongs to one way of fighting and is passed over in the others
 // (story-coach-drill.js); a shield worn in a replayed chapter 1 still gets the shield lessons.
 // wolf: what the wolf does meanwhile (story.js drillWolf): feed (on the horse), charge (a marked gallop to
 // roll through), snap (a marked bite to meet), stand (stays in reach and takes the blows).
 // done.evade / done.block: the wolf's own strike has to be rolled through / met with the blade or the shield.
 // done.cuts: cuts from one guard to another. done.blows: so many swings of any light kind, in one chain or not (user,
 // 2026-12-28: "튜토리얼 안끝난다. 공격 버튼 터치 두 번해도 클리어가 안됨": only the second hit of one chain had counted).
 {id:'move',text:'이동',keys:'W A S D',touch:'왼쪽 스틱',target:'#joystick-hint',allow:['move'],wolf:'feed',done:{moved:1.8}},
 {id:'camera',text:'시점 돌리기',keys:'우클릭 드래그',touch:'화면 드래그',allow:['camera'],wolf:'feed',done:{camera:.3}},
 {id:'dodge',text:'돌진을 회피',keys:'Shift',touch:'장화 버튼',target:'#dodge-button',allow:['move','camera','dodge'],wolf:'charge',done:{evade:true}},
 {id:'attack',text:'가볍게 두 번 베기',keys:'J · 좌클릭 짧게 2번',touch:'검 버튼 짧게 2번',target:'#attack-button',allow:['move','camera','attack'],wolf:'stand',done:{states:['attack'],combo:2,blows:2}},
 {id:'cut',style:'longsword',text:'자세를 잡고 내려 베기',keys:'좌클릭을 누른 채 위로, 이어서 아래로 · 또는 J를 누른 채 W, S',touch:'검 버튼을 누른 채 위로, 이어서 아래로',target:'#attack-button',allow:['move','camera','attack'],wolf:'stand',done:{cuts:1}},
 {id:'parry',style:'longsword',text:'물기를 받아치기',keys:'붉은 테두리가 뜨면 좌클릭을 누르고 있기',touch:'붉은 테두리가 뜨면 검 버튼을 누르고 있기',target:'#attack-button',allow:['move','camera','attack','guard'],wolf:'snap',done:{block:true}},
 {id:'guard',style:'shield',text:'물기를 방어',keys:'F 길게 · 직전 방어 시 패링',touch:'방패 길게 · 직전 방어 시 패링',target:'#guard-button',allow:['move','camera','guard'],wolf:'snap',done:{block:true}},
 {id:'push',style:'shield',text:'방패 밀치기',keys:'F 짧게',touch:'방패 버튼 짧게',target:'#guard-button',allow:['move','camera','guard'],wolf:'stand',done:{states:['shieldPush']}},
 {id:'heavy',style:'shield',text:'강공격',keys:'J · 좌클릭 길게',touch:'검 버튼 길게',target:'#attack-button',allow:['move','camera','attack'],wolf:'stand',done:{states:['judgment'],charged:true}},
]);

// One-time tips, shown the first time a feature becomes relevant (per save).
// when: low-hp · low-stamina · near-npc · step:<quest>/<step> · effect:<name>
// (low-stamina also fires once the first-fight lessons are done)
// combat:true — a lesson for the fight itself. Other tips wait while a fight is on (story.js runTips),
// so a calm lesson does not sit over the boss bar when a fight starts.
// lesson:true — learnt by doing it (LESSONS below, same id): no card is shown. The words stay for the controls window and
// the skills page. Cards are left for what can only be told.
export const TIPS=Object.freeze([
 // 2026-12-08 (user): the quest panel turns left and right; the guide light follows the page shown.
 {id:'quest-pages',when:'quest-pages',title:'퀘스트 넘기기',keys:'퀘스트 창의 ‹ ›나 [ ] 키로 넘깁니다.',touch:'퀘스트 창을 좌우로 밀어 넘깁니다.',text:'빛은 보이는 퀘스트로 안내합니다.'},
 {id:'guide',when:'guide-shown',title:'길잡이 빛',keys:'빛무리가 갈 곳으로 먼저 날아갑니다.',touch:'빛무리가 갈 곳으로 먼저 날아갑니다.',text:'길을 모를 땐 빛을 따라가세요.'},
 {id:'potion',lesson:true,combat:true,when:'low-hp',title:'물약',target:'#potion-button',keys:'숫자 1~4로 해당 슬롯의 물약을 사용합니다.',touch:'짧게 눌러 쓰고, 길게 눌러 종류를 고릅니다.',text:'가방에서 물약을 슬롯에 등록할 수 있습니다.'},
 {id:'boss',combat:true,when:'step:M04/bear',title:'큰 짐승',keys:'붉은 칸을 잡거나 Shift로 피하세요.',touch:'붉은 칸으로 끌거나 장화로 피하세요.',text:'팔을 뺀 쪽에서 옵니다. 받아치면 휘청입니다.'},
 {id:'talk',lesson:true,when:'near-npc',title:'대화',keys:'가까이에서 E 키로 말을 겁니다.',touch:'가까이 가면 뜨는 버튼으로 말을 겁니다.',text:'전투 중에는 대화할 수 없습니다.'},
 {id:'sprint',lesson:true,when:'step:M00/road',title:'질주',keys:'Shift를 길게 누르면 달립니다.',touch:'회피 버튼을 길게 누르면 달립니다.',text:'스태미나를 씁니다. 목표·지도를 따라가세요.'},
 {id:'stamina',combat:true,when:'low-stamina',title:'스태미나',keys:'노란 막대가 스태미나입니다.',touch:'노란 막대가 스태미나입니다.',text:'공격·회피·질주에 쓰고, 멈추면 찹니다.'},
 {id:'rest',when:'effect:rest',title:'휴식과 기록',keys:'밀로나에게 말을 걸면 쉴 수 있습니다.',touch:'밀로나에게 말을 걸면 쉴 수 있습니다.',text:'체력·회복약이 차고 여정이 기록됩니다.'},
 {id:'clues',lesson:true,when:'step:M07/trace',title:'살펴보기',keys:'수상한 물건 가까이에서 E 키로 살펴봅니다.',touch:'가까이 가면 뜨는 버튼으로 살펴봅니다.',text:'찾은 것은 목표에 표시됩니다.'},
 // 1127-combat: the heavy attack again once the hunt has only used plain hits; the dodge counter the first time it opens.
 {id:'lines',lesson:true,combat:true,when:'step:M03/hunt',title:'공격이 오는 쪽',target:'#attack-button',keys:'붉은 칸으로 옮기면 막으며 벱니다.',touch:'붉은 칸으로 끌면 막으며 벱니다.',text:'화면 끝 화살표는 안 보이는 적입니다.'},
 {id:'heavy-hunt',lesson:true,combat:true,when:'light-streak',title:'강공격',target:'#attack-button',keys:'위쪽 자세에서 아래로 내려 베세요.',touch:'위쪽 자세에서 아래로 내려 베세요.',text:'강공격으로 마무리하면 경험치 +50%.'},
 {id:'counter',lesson:true,combat:true,when:'dodge-counter',title:'회피 반격',target:'#attack-button',keys:'피한 직후 J로 반격하세요.',touch:'피한 직후 검 버튼으로 반격하세요.',text:'2초 동안 세 번까지 피해가 커집니다.'},
]);
// What he learns by doing it, after the first fight (user 2026-12-25: as in chapter 2). One line under him and the ring on the real
// button until it is done; not done, it goes, and comes once more at the next fight or step (party/party-lessons.js has the fields).
// The first in the list goes first. ids are those of the cards they replace: a record that has read the card is not taught again.
const HUNTS=Object.freeze(['M03/hunt','M04/bear','M07/goblins','M07/hobgoblin']);
export const LESSONS=Object.freeze([
 {id:'potion',when:'low-hp',live:'potion',until:'potion',target:'#potion-button',text:'물약 마시기',keys:'숫자 1~4',touch:'물약 버튼 짧게'},
 {id:'talk',live:'npc',calm:true,until:'talk',target:'#attack-button',text:'말 걸기',keys:'E',touch:'말풍선 버튼'},
 {id:'sprint',at:['M00/road','M03/hunt','M07/forest'],calm:true,until:'sprint',target:'#dodge-button',text:'질주',keys:'Shift 길게',touch:'장화 버튼 길게'},
 // The foal is his from M10 on; its button stands there in the open.
 {id:'ride',at:['M03/hunt','M04/bear','M07/forest'],live:'horse',calm:true,until:'ride',target:'.v03-ride-toggle',text:'말 부르기',keys:'H',touch:'말 머리 버튼'},
 {id:'clues',at:['M07/clues','M07/trace'],live:'clue',calm:true,until:'inspect',target:'#attack-button',text:'살펴보기',keys:'E',touch:'말풍선 버튼'},
 {id:'counter',when:'dodge-counter',fight:true,until:'counter',target:'#attack-button',text:'피한 직후 베기',keys:'Shift, 이어서 J',touch:'장화 버튼, 이어서 검 버튼'},
 {id:'lines',at:HUNTS,style:'longsword',fight:true,foe:5,until:'parry',target:'#attack-button',text:'공격이 오는 쪽 막기',keys:'좌클릭을 누른 채 붉은 칸으로',touch:'검 버튼을 누른 채 붉은 칸으로'},
 {id:'heavy-hunt',when:'light-streak',style:'longsword',fight:true,until:'heavy',target:'#attack-button',text:'강공격으로 내려 베기',keys:'좌클릭을 누른 채 위로, 이어서 아래로',touch:'검 버튼 누른 채 위로, 이어서 아래로'},
]);
