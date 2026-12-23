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

## 확인
- `ortho.py e|j head|body 각도 x0 x1 y0 y1 out.png [부위]`: 칠한 결과를 그 각도에서 펴 보는 그림. 게임을 켜지 않고 얼룩과 뚫림을 본다.
- `cmpv.py e|j 0|1|2 x0 x1 y0 y1 out.png`: 원화와 칠한 모델을 같은 눈금 위에 나란히 놓는다. 귀가 2.8cm 뒤에 있던 것도, 턱이 처진 것도 이 그림에서 찾았다. 먼저 이것부터 본다. 엘레나 원화의 "45도"는 실제로 약 33도, 요아힘은 약 42도다.
- `groups.py`(부위별 색), `wplot.py`(팔과 몸통 중 어느 쪽을 따라가는지), `slicexz.py`(머리를 위에서 자른 단면).
- `capew.py`: 케이프를 잡는 어깨 뼈 네 개(팔 앞자락·뒷자락)와 그 비중. 게임에서는 `src/v03/cape-arms.js`가 돌린다. `capeswing.py`는 달리기·걷기에서 소매가 뚫는 점의 수를 세고 그림으로 보여 준다.
- `neck.py`, `neckall.py`: 턱에서 승모근, 쇄골 사이, 어깨 끝까지를 선 자세와 모든 동작에서 잰다. 사람 비율(키 160cm: 4, 8, 8~9cm)과 견준다. 동작이 목을 늘이면 `glbout.py`의 `carry`(숙임과 턱)와 `throat`(젖힘 한계)가 줄인다.
- `shoulder_e.py`: 엘레나의 어깨 관절을 케이프 속 어깨 자리(가운데에서 13cm)에 둔다. 후드 밑에 있던 것을 2026-12-23에 사용자가 찾았다. **관절은 옷이 아니라 몸에 맞춘다.** `hoodlift.py`: 승모근 위 후드 높이.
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
