# 엘레나·요아힘 모델 제작 도구 (0.4, 2026-12-23)

원화 3면도(정면·좌측 45도·좌측면)와 생성 모델에서 게임용 모델 두 개를 만드는 스크립트 모음이다.
결과물은 `src/v03/models/apprentice-elena.glb`, `src/v03/models/joachim.glb`.

빌드나 테스트에서 부르지 않는다. 다시 만들 때만 쓴다. 경로는 작업 컴퓨터의 `/home/claude/work/head` 기준으로 박혀 있으므로 옮기면 바꿔야 한다.

## 준비물 (저장소에 넣지 않음)
- 생성 모델 원본: `eh/eb/jh/jb.glb` (엘레나·요아힘의 머리와 몸)
- 3면도 4배 확대본: `tripo/sheet/e4.png`, `j4.png`
- Python: numpy, scipy, opencv, xatlas, fast_simplification / Node: `pack-cast.mjs`가 쓰는 KTX2 도구

## 순서 (`all.sh e|j` → `round.sh`)
1. `marks_*.py` 원화에서 읽은 표식(px) → `warp.py`, `applywarp.py` 표식에 맞춰 형태를 휜다.
2. 엘레나: `hair.py`(얼굴·귀·목), `body_e.py`(치마 옆, 소매), `braid_e.py`(땋은 머리), `hairshell_e.py`(머리카락 겉면, 흩날리는 가닥, 케이프가 팔을 따라가는 비율), `close_e.py`(오른쪽 앞머리를 얼굴 가까이 붙인다. 정면에서는 아무것도 움직이지 않는다). 요아힘: `fix_j.py`(앞머리를 원화 윤곽대로 자르고, 눈꼬리에서 귀 뒤까지 옆모습 윤곽대로 자른 머리카락 판을 대고, 뒤에 얼굴면을 댄다).
   귀는 `ear.py`, 엘레나의 손은 `hand.py`가 만든다(형태와 칠을 함께). `HANDS=old ./all.sh e`면 생성된 옛 손을 쓴다.
3. `finish.py` 삼각형 줄이기와 UV → `paint0.py` 밑칠 → `paint1.py` 원화 위치 맞추기 → `paint2.py` 원화를 종류별(피부·머리·천)로 투영하고, 원화에 없는 면은 같은 결로 채운다.
4. `glbout.py` 뼈대·동작을 붙여 내보낸다(서 있는 자세는 원화 자세로). `pack.sh`가 KTX2로 압축해 게임에 넣는다.

5. 칠한 뒤 마무리(2026-12-23). 엘레나: `hair_side.py`(오른쪽 옆머리는 옆모습 원화를 좌우로 뒤집어 쓰고 뒷머리는 같은 결로), `face_e.py`(코·입). 요아힘은 `jhead.sh`가 차례로 돌린다: `eyeflat_j.py`(눈 주위 두 겹을 한 면으로) → `j_touch.py`(뒷머리, 어깨 갑옷) → `face_j.py`(눈·눈썹·코·입을 정면 원화에서) → `fmask_j.py`(정면 원화의 머리카락 윤곽, 0.25mm) → `rehair_j.py`(찢긴 앞머리를 걷어내고 그 윤곽대로 자른 한 장을 덮고, 귀를 턱 쪽으로 기울이고, 턱을 5mm 내려 V선을 잡고, UV를 다시 펴서 그림을 옮긴다).

6. 엘레나의 옷(2026-12-23, `look.sh`가 차례로 돌린다): `braidclean_e.py`(땋은 머리의 점), `waist_e.py`(땋은 머리에 가려 원화에 없는 허리띠와 옷), `backskirt_e.py`(치마 뒤 얼룩을 주름 방향으로만 문질러 없앤다), `plug_e.py`(가슴의 작은 구멍), `sleevetop_e.py`(소매를 케이프 속 어깨까지 잇는다. 없으면 팔을 들 때 소매가 허공에 뜬다), `undercape_e.py`(케이프 속 찌꺼기 면을 걷어내고 민 몸통을 세운다). `capew.py`의 `belong`은 케이프와 몸의 경계를 메시를 따라 부드럽게 나눠 천이 들릴 때 찢어지지 않게 한다. `glbout.py`의 `upright(top=)`은 위팔을 어깨 높이까지만 올리고 나머지는 팔꿈치가 굽게 한다.
   요아힘: `hairside_j.py`(원화에 없는 오른쪽 옆머리는 옆모습 원화를 뒤집어 입힌다, 머리끈), `flick_j.py`(정수리의 삐친 두 가닥을 얇게).

7. 움직이는 다리·치마·땋은 머리(2026-12-23, 사용자: "골격과 근육은 골격과 근육대로, 옷은 옷대로"). `eyeside_e.py`(먼 쪽 눈을 덮던 머리카락을 이마에 붙인다), `legs_e.py`(치마 속에 허벅지부터 부츠까지 다리를 새로 넣고, 속치마로 안을 막는다), `cape_right.py`(땋은 머리에 가려 원화에 없는 케이프 오른쪽 앞자락을 왼쪽에서 뒤집어 만든다, 어깨끈), `braidtail_e.py`(땋은 머리 끝), `boots_j.py`(요아힘 종아리 뒤의 톱니 경계), `arms_e.py`(소매 속의 팔), `handtip_j.py`(장갑에 붙어 있던 가죽 조각). 메시를 고치는 것은 메시마다 한 번만 돈다(표시를 남긴다).
   살 붙임은 `glbout.py`가 내보낼 때 정한다: `skirtw.py`(치마 여덟 갈래 × 두 마디 → `src/v03/skirt-legs.js`), `braidw.py`(땋은 머리 네 마디와 귀 옆 잔머리 → `src/v03/braid.js`, `cloth-trail.js`), `sleevew.py`(팔꿈치에서 반만 도는 마디, 팔에 걸쳐 늘어지는 소매 → `src/v03/sleeves.js`, 동작마다 손가락을 쥐는 정도 `CURL`), `tassetw.py`(요아힘의 가죽 허리 자락 → `skirt-legs.js` `TASSET`), `trinketw.py`(가방·성표·앞치마 끈·후드·주머니처럼 매달린 것 → `cloth-trail.js` `CLOTH`에 소재별 세기. 갑옷은 반대로 판마다 뼈 하나에 통째로, 어깨판은 팔의 절반만 도는 `plates.js`). 머리의 큰 덩어리는 머리뼈에 그대로 둔다.
   엘레나 몸 손질은 `body_back.sh`(뒤·옆모습, 가방 뒤 치마, 치마 안감)와 `sleevefit.py`(소매 안쪽을 팔과 치마 사이로 눕히고, 소매 속 팔과 망토 밑 소매를 가늘게), 요아힘은 `jclean.py`. 재는 도구(묶기 전 GLB로): `holes.py`(치마 사이로 보이는 다리), `poke.py`(소매를 뚫는 팔, 망토를 뚫는 소매), `sleevecape.py`, `studio/body.mjs`(손·소매가 치마에 든 깊이), 그림은 `see5.py`.
   **멈춘 사진만으로는 모자란다.** 천이 다리보다 한 박자 늦어 무릎이 비치는 것은 영상에서만 보였다. `studio/film.mjs`로 움직임을 찍어 본다.

## 새 머리 (2026-12-24, `head2/`, 사용자 승인: 엘레나 "내가 생각하던 엘레나야!!", 요아힘 B)
생성된 머리를 **생긴 그대로** 지금 몸에 얹는다. 휘거나 원화를 다시 투영하지 않는다(그렇게 한 판은 "모양 다 망가짐"으로 반려됐다). 게임에서는 `?heads=new`로만 켜진다(`cast-direct.js`).
1. `cheek.py e`(엘레나 볼만 다른 시안의 둥근 볼로), `stains.py`/`stains_j.py`(진짜 얼룩만 4096 원본에서), `even.py`(피부의 넓은 얼룩), `hairpaint_j.py`(요아힘 머리카락에 묻은 살색).
2. `plain.py e|j`: 가려지는 옷깃과 후드를 잘라 내고, 크기와 자리를 맞추고(`SEAT`), 목과 땋은 머리를 이어 2048 그림 한 장으로 다시 편다. `crumbs.py`: 남은 옷깃 조각. `stubble_j.py`: 요아힘 턱의 잔수염(획 65개).
3. `mount_plain.py e|j out.glb`: 지금 뼈대에 붙인다. 옛 머리가 가리던 옷깃·후드 그림은 `body_e.py`/`body_j.py`가 몸 쪽에서 메운다. `jaw_line.py`: 옆에서 보이는 턱선(`src/v03/data/face-line-joachim.json`).
4. `../head-swap.mjs 지금.glb 머리.glb 결과.glb elena|joachim 몸그림.png`: 게임의 지금 몸에 머리와 몸 그림만 바꿔 넣는다. **몸이 바뀌면 이 단계만 다시 한다.**
5. 표정(`src/v03/face-sheet.js`, 사용자: "엘레나 표정 100점!!!"): `express.py`가 **승인된 얼굴의 그림 자체**에서 눈꺼풀·눈썹·입선만 움직여 만들고(새로 그린 것은 눈물·홍조·벌린 입뿐), `film.py e|j 이름,…`이 얼굴 바로 앞의 얇은 막(그림 한 장, 그리기 한 번)으로 묶는다. `../face-atlas.mjs`로 KTX2. 세기는 승인된 값(`PE`)이니 바꾸지 않는다. 표정이 없으면 막은 그려지지 않는다.
6. `same_face.py e j`로 승인본과 견준 뒤 `lock_heads.py`가 `tests/fixtures/heads-approved.json`을 쓴다. 그 뒤로 얼굴이 0.02 mm라도 움직이면 `tests/v04-new-heads.test.js`가 막는다.

## 주민과 리카의 가까운 얼굴 (2026-12-25, `castfaces/`, 사용자: "클로즈업 하는 캐릭터는 생활반응 필요할 듯", "npc 클로즈업 퀄리티 너무 낮고")

1. `node dump.mjs 모델 DUMP/이름`: 모델을 풀어 놓는다(정점, 뼈 무게, 그림). `node_modules`(gltf-transform, meshoptimizer, ktx2-encoder, sharp)가 있는 폴더에서 돌린다.
2. 숫자: `people.py`(두 눈의 위·아래 선, 모델의 밀리미터)와 `looks.py`(눈썹, 홍채, 입, 코, 주름, 색). 모델의 머리나 그림이 바뀌면 다시 재고 아래를 다시 돌린다.
3. `CAST_DUMP=… CAST_OUT=… python3 draw.py 이름…`: 표정 넷(웃음·걱정·화남·놀람), 입 셋(A·E·O), 눈꺼풀 셋. 얼굴 전체(`base`)를 새로 그리지 않는다(2026-12-26 사용자: "원래 정면, 원래 45도가 훨씬 나은데 왜 기괴하게 바꾸는거야?").
   할머니·제나·밀로나·보초병·훈련병 둘·비비앙은 `python3 plain.py 이름…`: 쉬는 얼굴은 모델의 그림 그대로이고 눈꺼풀·눈썹·입만 얹는다(살색은 그 얼굴에서 뜬다).
   비비앙만 `evenlight`로 얼굴 전체를 얹는데, 처음 모델의 그림이다(`picture`: `Sources/actors/vivian/2026-12-01/vivian-original.glb`를 `DUMP/vivian-orig`로 푼 것). 제프리는 눈썹이 얼굴에서 튀어나온 모형이라 눈과 입만 움직인다(`eyesonly`).
   잘 그려진 일곱(`over`)은 평소 그림을 건드리지 않고, 눈꺼풀은 `lids.py`가 만든 것을 `CAST_OUT/lids/`에서 가져온다. 리카와 타락한 엘레나는 `lids.py`만 쓴다. `CAST_OUT/look-이름.jpg`를 눈으로 본다.
   `jaw`: 턱끝이 목뼈에 묶여 고개를 숙이면 턱선이 톱니처럼 깨지는 얼굴의 점 목록. 모델 파일은 그대로 두고 `cast-life.js`의 `firmJaw`가 불러온 뒤에 옮긴다.
4. `PACK=… CAST_OUT=… ./ship.sh 이름…`: KTX2로 묶어 `src/v03/models/cast-faces/`와 `src/v03/data/cast-faces/`에 넣는다. 쓰는 곳은 `src/v03/cast-life.js`(주민)와 `src/v03/hero-blink.js`(리카).
5. 말하는 입은 그 위에 `softmouth.py`로 다시 그린다(2026-12-28 사용자: "입모양은 d안으로 가자", 첫 그림을 보고 "군타 입모양 왜케 기괴하지"). **`draw.py`·`plain.py`·`lids.py`로 시트를 새로 만들었거나 새 머리를 달았으면 이것을 다시 돌린다.** 엘레나와 요아힘의 시트에는 쓰지 않는다(원화의 입).
   - 그리는 것: 크게 `A`·`E`·`O`, 반쯤 `e`·`o`, 웃는 얼굴로 말할 때 `S`(크게)·`s`(반쯤), `surprised`. 언제 어느 것을 쓰는지는 `src/v03/speech-line.js`의 `phrasePlan`과 `face-sheet.js`의 `shape`.
   - 기준(`tests/v04-mouths.test.js`가 지킨다. 너비는 다문 입선에 대한 비율): 말하는 입 55~65%, 오 35~40%, 웃으며 말하는 입 75% 이하. 안은 그 살색에서 뽑은 어두운 갈색, 윗니는 얇은 한 줄(높이의 20% 이하), 혀는 `A`·`O`·`S`·`surprised`에만 아래 1/3 이하. 반쯤 벌린 입은 어두운 선 하나와 아랫입술 그림자뿐이고 붉은 채움은 없다. 모양은 `SHAPES`, 색은 `tones` 한 곳에서 바꾼다. 한 사람만 다르게 칠하지 않는다.
   - 순서(`PACK`: `sharp`와 `ktx2-encoder`가 있는 폴더, `CAST_DUMP`: 1번에서 모델을 푼 폴더):
     ```
     cd scripts/cast-rig/castfaces; G=../../../src/v03/models/cast-faces
     PACK=… node sheet-png.mjs /tmp/soft/sheet $G/이름.ktx2                 # 지금 시트를 PNG로(SOFT_SHEET)
     CAST_DUMP=… python3 softmouth.py 이름                                  # /tmp/soft/out(SOFT_OUT)에 png·json·rects.json. 한 사람 1초 안팎
     PACK=… SOFT_OUT=/tmp/soft/out ./soft-ship.sh 이름                      # 게임 파일에 넣는다. 한 사람 10초쯤. 입이 아닌 압축 덩어리는 예전 것 그대로라 눈·눈꺼풀은 한 화소도 안 바뀐다
     PACK=… node sheet-png.mjs /tmp/soft/new $G/이름.ktx2
     python3 mouth-measure.py /tmp/soft/new ../../../tests/fixtures/mouth-measures.json 이름   # 게임에 들어간 그림을 잰다
     cd ../../..; node --test tests/v04-mouths.test.js
     ```
     그림을 볼 때는 `soft-ship.sh` 전에 `SOFT_OUT/이름.png`로 먼저 본다. 시트가 바뀌었는데 재지 않으면 시험이 "another picture than the measured one"으로 알려 준다.
   - **새 머리(`이름-head`)는 먼저 두 줄을 넣는다.** `HEADS`에 `mouth=(가운데 x, 다문 입선 y, 다문 입의 반너비)`, `box`(그 얼굴을 그린 상자), `mats`(머리 재질 이름의 끝), `near`, `zmin`: 모두 밀리미터이고 `draw.py`에 준 `LOOKS`·`PEOPLE` 값 그대로다. `FACE`에는 볼에서 볼까지의 너비. 반너비는 **그림에 보이는 입선의 반**이어야 한다: 모든 너비가 이것에서 나온다. 돌출된 입술이 있으면 `RELIEF`(기본 3, 밀로나 6, 군타 8)를 올린다.
     시트에는 `draw.py`가 그린 `A`·`E`·`O` 세 칸이 있어야 한다(셋을 견주어 입 밑의 살을 찾는다). 4번(`ship.sh`)으로 한 번 넣은 뒤 위 순서대로 한다. `draw.py` 결과에서 바로 하려면 `SOFT_SHEET`와 `SOFT_DATA`를 모두 `CAST_OUT`으로 둔다(`이름.json`을 읽는다).
     `CAST_FACES`에 `own`으로 실린 새 머리는 시험이 저절로 찾으므로 `mouth-measure.py`까지 해야 통과한다.
   - 수염: 시트가 덮지 않는 수염 위로도 입은 제 선까지 그려진다(아랫입술이 잘리지 않게). 그물이 모자라면 입을 낮추고 출력의 `fit`이 1보다 작아진다(대장장이 `A` 0.6). 0.45까지 내려가면 상자가 틀린 것이다.

## 확인
- `studio/`: **모델을 고칠 때는 이것으로 본다.** `cast-direct.js` 그대로(카툰, 외곽선, 천) 두 모델만 띄우는 화면이라 한 번에 20초가 안 걸린다(게임 전체는 8분). `build.sh` 한 번, 그다음 `COLS=4 node st.mjs out.jpg e=e55.glb j=j41.glb e:Running:.05:-35:.75:1.28 …`(누구:동작:시각:각도:높이 폭:가운데 높이). `cape-arms.js`를 바꾸면 `build.sh` 뒤 `RELOAD=1`.
- `studio/film.mjs OUT.mp4 e:Running:5:-35:1.85:.86:2.1 …`(누구:동작:초속:각도:화면 높이:가운데 높이:초): 움직이는 모습을 영상으로. `st.mjs`의 여덟째 칸도 초속이다(그 속도로 2.5초 달린 뒤의 천).
- `studio/touch.mjs e:Running:5 "팔 뼈" "옷 뼈"`: 동작 한 주기에서 손과 소매가 치마·가방을 얼마나 파고드는지 순간마다 cm로. **매달린 것을 더하면 반드시 잰다**(가방이 흔들리게 하면서 손이 13cm 뚫는 것을 놓쳤다). 막는 것은 `src/v03/arm-room.js`.
- `graft_head.py`: 다른 곳에서 고친 엘레나의 머리를 지금 몸에 얹어 견주어 본다.
- `mend82_e.py`: 엘레나의 지금 머리는 사용자가 고른 아스트라 8.2다(2026-12-23). 정면에서는 한 점도 움직이지 않고 눈 주위와 콧등의 깊이만 고쳐, 45도에서 콧등이 먼 쪽 눈을 가리지 않게 한다. 귀 뒤의 뻣뻣한 두 가닥도 고치고, 목 뒤 머리카락 안쪽은 원화처럼 칠한다(바깥은 머리색, 목 쪽은 회보라, 넓고 조용한 가닥, 선 없음. 머리 그림에서 그 자리만 바뀐다). 몸이 바뀌면 다시: `mend82_e.py 8.2파일 8파일 머리.glb` → `graft_head.py 새몸.glb 머리.glb 결과.glb` → `pack-cast.mjs` → `eyelids.py 결과.glb 요아힘.glb`(눈꺼풀은 얼굴 깊이를 따르므로 반드시 다시 만든다).
- `torn_e.py`: 팔을 든 자세에서 늘어나 찢어지는 케이프 면을 찾는다.
- `see3.py e|j x0 x1 y0 y1 out.jpg 각도… s0|s1|s2`: 가장 먼저 쓴다. 칠한 모델을 1초 안에 원화(s0 정면, s1 45도, s2 옆)와 나란히 그린다. 메모리도 거의 쓰지 않는다(`orast.c`를 `gcc -O3 -march=native -shared -fPIC`로). `parts3.py`는 같은 각도의 부위별 색.
- `ortho.py e|j head|body 각도 x0 x1 y0 y1 out.png [부위]`: 칠한 결과를 그 각도에서 펴 보는 그림. 게임을 켜지 않고 얼룩과 뚫림을 본다.
- `cmpv.py e|j 0|1|2 x0 x1 y0 y1 out.png`: 원화와 칠한 모델을 같은 눈금 위에 나란히 놓는다. 귀가 2.8cm 뒤에 있던 것도, 턱이 처진 것도 이 그림에서 찾았다. 먼저 이것부터 본다. 엘레나 원화의 "45도"는 실제로 약 33도, 요아힘은 약 42도다.
- `groups.py`(부위별 색), `wplot.py`(팔과 몸통 중 어느 쪽을 따라가는지), `slicexz.py`(머리를 위에서 자른 단면).
- `capew.py`: 케이프를 잡는 어깨 뼈 네 개(팔 앞자락·뒷자락)와 그 비중. 게임에서는 `src/v03/cape-arms.js`가 돌린다. `capeswing.py`는 달리기·걷기에서 소매가 뚫는 점의 수를 세고 그림으로 보여 준다.
- `neck.py`, `neckall.py`: 턱에서 승모근, 쇄골 사이, 어깨 끝까지를 선 자세와 모든 동작에서 잰다. 사람 비율(키 160cm: 4, 8, 8~9cm)과 견준다. 동작이 목을 늘이면 `glbout.py`의 `carry`(숙임과 턱)와 `throat`(젖힘 한계)가 줄인다.
- `shoulder_e.py`: 엘레나의 어깨 관절을 케이프 속 어깨 자리(가운데에서 13cm)에 둔다. 후드 밑에 있던 것을 2026-12-23에 사용자가 찾았다. **관절은 옷이 아니라 몸에 맞춘다.** `hoodlift.py`: 승모근 위 후드 높이.
- `shoulders-up.mjs <in.glb> <out.glb>`: 후드에서 밑단까지 곧은 깔때기라 어깨가 처져 보이던 엘레나의 어깨 언저리를 2cm 들고 1.8cm 넓힌다(2026-12-23 사용자). 케이프·후드·소매·옷이 함께 움직여 뚫리지 않는다. 뼈, 목, 밑단은 그대로. **모델을 새로 만들면 `hero-way` 다음에 한 번 돌린다**(두 번 돌리면 두 배로 솟는다).
- `capemap.py` → `cape_clean.py`: 케이프를 펼친 그림으로 만들어 후드와의 경계선, 밑단, 긁힌 자국을 고친다(`capeflat.py`로 본다). `capetune.py`: 소매가 케이프를 뚫는 점의 수.
- `studio.js`: 게임 화면 안에서 같은 각도로 찍는 도구. 원화와 나란히 놓고 본다.
- `../check-penetration.js`: 두 모델이 겹치는 깊이. 규칙은 CLAUDE.md "모델 관통 금지".
- `paint2.py`는 메모리를 5.5GB까지 쓴다. `look.sh`가 머리와 몸을 따로(`ONLY=head|body`) 돌리고 메모리가 빌 때까지 기다린다. 브라우저와 다른 검사는 멈춰 둔다.
- `glbout.py`: 달리기·걷기에서 어깨가 내려앉지 않게 하고(`upright`), 턱까지 얼굴 전체를 머리뼈 하나에 붙인다. 엘레나는 달릴 때 팔 흔들림을 2/3로 줄인다.

## 모델이 확정된 뒤 한 번: 주인공 방식으로 다듬기
```
node scripts/cast-rig/hero-way.mjs <엘레나.glb> <요아힘.glb> <출력 폴더>
```
게임이 부르지 않는 동작을 빼고, 얼굴·손을 고정한 채 면을 줄이고, 무손실로 다시 묶고, 폰용 1K 그림을 따로 낸다. 끝으로 원본과 결과를 게임의 재질·외곽선 코드로 같은 자세에 그려 견준다(`compare/`, `report.json`). 원본·`public/`·`src/`에는 쓰지 않는다. 뺄 동작 목록은 파일 위쪽 `CLIPS`.

## 그 전 단계: 뼈대와 옷 뼈 (2026-12-22)

모델을 새로 만들지 않고, 게임에 있던 모델의 뼈대와 살 붙임만 다시 하고 원화를 그대로 입힌다. 크레딧이 들지 않는다.
작업 폴더는 `/home/claude/work/rig`, `/home/claude/work/tripo`였다. 다시 돌리려면 파일 안의 경로를 맞춘다.

1. `enlarge.py`: 원화를 4배로 키운다(ncnn, realesrgan-x4plus-anime).
2. `reg_e.py`, `reg_j.py`: 원화와 모델 정면(엘레나는 뒷면도)의 작은 어긋남을 찾는다.
3. `rerig_e.py`, `rerig_j.py`: 관절 위치, 비율, 옷마다 따라갈 뼈를 정한다. 비율 숫자는 위쪽의 `SH`(어깨), `ARM`, `HAND`, `LEG`, `WAIST`, `HEAD`, `CAPE`, `APR`, `IN`(팔·다리 각도).
4. `atlas_*.py`, `bake_*.py`: 머리와 몸을 2K 두 장으로 나눠 원화를 굽는다. 원화에 안 보이는 곳은 옛 그림을 원화 색으로 옮긴다.
5. `final_*.py` → `pack-cast.mjs`: 옛 동작을 붙여 GLB로 묶는다. 골반 말고는 이동 트랙을 버린다(남기면 옛 관절 위치로 돌아간다).
6. `meas.py`: 사용자가 준 전신 그림과 서 있는 모델을 겹쳐 비율을 잰다.
