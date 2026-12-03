# 0.3 자산 현황과 요청 목록

## 보유 (바로 쓸 수 있음)

| 용도 | 자산 ID |
|---|---|
| 주인공 | `warrior-v3` (+ 모바일 4K/2K 프로필). 클립 9개: idle, run, attack, slash, judgment, shieldPush, dodge, knockdown, getUp |
| 몬스터 | `alpha-wolf`, 회색 늑대·늑대2·늑대3, 여우, 멧돼지, `guardian-bear`, `hooded-goblin` |
| 0.3 장의 적 | `src/v03/models/chapter-foes/`: 고블린 전사·궁수·주술사, 홉고블린(`hobgoblin-boss`), 구울 전사, 좀비 + `foe-weapons/` 무기 5종 (2026-11-27 점검에서 추가 기재) |
| 보스 | `elena`(인간형, 마법 모션 7종), `mourning-elena`(마물형) |
| NPC | `moonforest-resident2-blacksmith` 1명 |
| 건물 | `house-01~04`, `chapel`, `watchtower`, `well`, `market-stall`, 목책·돌담·문 |
| 소품 | `covered-wagon`, `handcart`, `crate-barrel-cluster`, `chest-common`, `cave-20-modest-cot`, `cave-18-alchemy-workbench`, `cave-19-apothecary-shelf`, `cave-15-resurrection-altar` |
| 단서 | `clue-journal`, `clue-bandage`, `clue-satchel`, `memory-locket`, `contaminated-vial` |
| 맵 | 마을, 대평원, 마물의 숲, 마녀의 동굴 |

## 2026-12-02 수령·적용 (인물 Tripo, 도구 Meshy 스마트 메시, 원화 2026-12-02 v1)

모두 색상 한 장만 KTX2(UASTC, 밉맵), 형상·애니메이션은 Meshopt(무손실). 카툰 칠(PBR 끔)과 모델별 외곽선. GPU는 UASTC 추정치(1024 ≈ 1.4MB, 2048 ≈ 5.6MB).

| 모델 | 파일 | 삼각형 | 텍스처 | 쓰는 곳 · 수명 |
|---|---|---|---|---|
| 할리안의 검 | `src/v03/models/props/halian-sword.glb` | 2,501 | 1024 | 숲 증거 `clue-sword` (출연진, 방문 단위) · 외곽선 sword |
| 할리안의 가죽 갑옷 | `props/halian-armor.glb` | 3,190 (원본 18,778 감면) | 1024 | 숲 증거 `clue-armor` · 외곽선 scarecrow |
| 흰 천에 싸인 요아힘 | `props/joachim-shroud.glb` | 5,000 (원본 18,922 감면) | 1024 | M08 결말 `joachim-shroud` (엘레나의 쓰러짐 연출 수명) |
| 여관 간판 | `props/inn-sign.glb` | 919 | 2048 (사용자: 원본 그대로) | 마을 여관 동쪽 벽(`scenery-items.js`, 마을 출연진과 함께 해제) |
| 대장간 모루·망치 | `props/forge-anvil.glb`·`forge-hammer.glb` | 3,996 · 1,134 | 1024 · 512 | 단련 화면(대장장이 상점을 열 때 불러와 닫을 때 해제) |
| 단련용 갑옷 3종 | `props/forge-leather-coat.glb`·`forge-hunter-coat.glb`·`forge-guard-armor.glb` | 3,641 · 4,244 · 5,199 | 1024 | 단련 화면(착용하지 않은 갑옷) |
| 마부 | `src/v03/models/coachman.glb` | 19,156 | 2048 | 오프닝·대평원 `driver` (`cast-direct.js`). 클립 7개: Idle_11→Idle_Stand, Walking→Casual_Walk, Idle→Stand_and_Chat, Personalized_Gesture→Talk_with_Hands_Open, Seated_Fist_Pump→Sit_Ride, Step_Forward_and_Push→Push_Wagon(2026-12-02, 원본 0.8~3.0초, 엉덩이 앞뒤 이동을 빼 제자리, 무압축 +161KB). Cheer_with_Both_Hands_Up→Cheer(2026-12-03, 엉덩이 수평 이동을 빼 제자리, +142KB, 마차를 세운 뒤). 원본: 사용자 업로드 `Meshy_AI_adventurer_man_3d_model_20261202_animated_mixamo_All_animation.glb` |
| 할리안 | `src/v03/models/halian.glb` | 19,438 (원본 그대로, 18k 기준보다 8% 많음) | 2048 | `chief-son` 등록(지금 쓰는 장면 없음, 회상용). 클립 18개, 기본 3개만 이름 변경 |
| 견습 성녀 엘레나 | `src/v03/models/apprentice-elena.glb` | 22,814 | 2048 | `apprentice-elena` 등록. 회상과 2장 플레이어블(2026-12-02 사용자 결정). 클립 15개 |
| 마차 마부석 | `src/v03/models/covered-wagon-seat.glb` | +84 (의자·옆판·발판·받침) | 마차 아틀라스 그대로(JPG 1024) | 오프닝 마차. 원본 `covered-wagon-shafts.glb`는 보존(더 이상 참조하지 않음) |

원본은 사용자가 2026-12-02 대화로 전달한 Tripo·Meshy GLB(사용자 보관본 기준). 침대·식탁·Meshy 갑옷 예비안은 게임에 넣지 않았다(실내 장면 없음).

## 임시 블록으로 진행 (모델이 오면 교체)

`src/v03/placeholder-actor.js`에 등록한다. 블록은 역할별 색과 머리 위 이름표를 갖는다.

| 대상 | 필요한 시점 | 블록 색 | 비고 |
|---|---|---|---|
| 마부 | M1 | 갈색 | 대사 2줄 |
| 여관 주인 | M1 | 주황 | 거점 NPC |
| 증언 주민 3명(노년 여성, 약초사, 청년) | M1 | 연두 계열 | 대장장이 모델을 색만 바꿔 임시 사용 가능 |
| 촌장, 촌장의 아들 | M5 / M6 | 회색 / 어두운 빨강 | 2장 핵심 |
| 요아힘 | M6 (꿈은 실루엣) | 파랑 | **2장 필수** |
| 비비앙 | M08 결말 | 실제 모델 적용 | 165cm, NPC 카툰·외곽선, 걷기·대기·허리에 손 |
| 홉고블린 | M5 | 초록 | 고블린 확대+색 변형으로 1차 대체 가능. 2026-11-27: 숲 `inner-guard` 야영지의 `hobgoblin-boss` 모델(chapter-foes)이 이미 있어 M07 `hobgoblin` 단계는 그것을 쓴다 |
| 구울 전사 | M5 | 회녹색 | |
| 고블린 궁수·주술사 | M5 | — | 기존 고블린의 장비·색 변형으로 제작(신규 모델 불필요) |
| 여관 내부 | M1 | — | 기존 집 외관 + 문 앞 상호작용으로 시작. 실내는 M5 이후 |
| 대장간 모루·망치·장갑 낀 양손(1인칭) | 단련 화면 | 회색 쇠·갈색 장갑·남색 소매 | `PROP_VISUALS`의 `forge-anvil`, `forge-hammer`, `forge-hand-left`. 착용하지 않은 장비를 단련할 때는 `forge-blade/shield/armor` 블록(착용 장비는 실제 모델) |
| 숲의 증거: 고블린의 약병 (`clue-poison`) | 1장 M07 `clues` | 보라 상자 | 2026-11-27. 0.2 퀘스트 소품 `contaminated-vial` 모델이 있다(quest-props). 0.3 출연 목록에 아이템 모델 경로를 연결하면 교체 |
| 숲의 증거: 할리안의 검 (`clue-sword`) | 1장 M07 `clues` | 회백 납작 상자 | 2026-11-27. 손잡이에 붉은 끈을 감은 한손검(바닥에 놓인 자세). 모델 없음 |
| 숲의 증거: 할리안의 가죽 갑옷 (`clue-armor`) | 1장 M07 `clues` | 갈색 상자 | 2026-11-27. 어깨에 마을 문장, 그을리고 찢김. 모델 없음 |
| 동굴로 이어진 흔적 (`clue-cave`) | 1장 M07 `trace` | 검보라 판 | 2026-11-27. 발자국·검은 기운. 데칼이나 입자로 바꿔도 됨 |

## 사용자에게 요청할 모델 (Tripo, 우선순위 순)

예산: 1,475코인. 외부 자료 기준 텍스처 포함 생성 1회에 약 40~45코인이므로 재시도 없이 약 30회, 재시도를 감안하면 **12~15개**가 현실적이다.
리깅·모션은 별도이므로 인간형은 **T자 또는 A자 자세, 단일 메시, 무기 분리**로 받아 Mixamo 자동 리깅을 쓴다.

| 순위 | 모델 | 이유 | 요청 사양 |
|---|---|---|---|
| 1 | 요아힘 (마을 전사, 20대 남성, 가죽 갑옷·장검) | 2장 전체와 꿈 오프닝 | A자세, 15~25k 삼각형, 2K 텍스처 |
| 2 | 비비앙 (마족 여성 마법사, 2026-12-01 수령·적용) | 1장 엔딩, 이후 장의 핵심 | 제공 원본 46,464삼각형, 2K UASTC, 66본 |
| 3 | 홉고블린 (대형 고블린 족장, 몽둥이) | 1장 숲 보스 | A자세, 20~30k, 2K. 2026-11-27 점검: 게임은 이미 `src/v03/models/chapter-foes/hobgoblin-boss.glb`(무기 `foe-weapons/hobgoblin-club.glb`)를 쓴다. 품질 교체가 필요할 때만 |
| 4 | 구울 전사 (썩은 갑옷의 언데드 검사) | 1장 동굴 중간 보스 | A자세, 15~25k, 2K. 2026-11-27 점검: 이미 `chapter-foes/ghoul-warrior.glb`(무기 `ghoul-cleaver.glb`)를 쓴다. 품질 교체가 필요할 때만 |
| 5 | 마을 주민 남 1 (농부·청년 겸용) | 증언·의뢰 | A자세, 8~12k, 1K |
| 6 | 마을 주민 여 1 (노년 여성) | 증언 | A자세, 8~12k, 1K |
| 7 | 여관 주인 | 거점 NPC | A자세, 8~12k, 1K |
| 8 | 촌장의 아들 | 2장 핵심 | A자세, 10~15k, 1K |
| 9 | 견습 성녀 엘레나(과거 의상) | 2장 주인공 외형. 없으면 현재 인간형에 색 변형 | A자세, 20~30k, 2K |
| 10 | 여관 간판·침대·식탁 세트 | 거점 연출 | 소품, 각 1~2k |
| 11 | 대장간 모루(그루터기 포함)와 단조 망치 | 1인칭 단련 화면(2026-11-27). 지금은 블록 | 소품, 모루 2~4k·망치 1k, 1K 텍스처, 모루 윗면 y=0·뿔이 +x |
| 12 | 1인칭 양손(가죽 장갑, 소매 포함) | 단련 화면에서 왼손은 무기를 쥐고 오른손은 망치를 든다 | 손 2개 각 3~5k, 쥔 자세로 고정(리깅 불필요), 1K |
| 13 | 숲의 증거 소품 3종(할리안의 검·가죽 갑옷, 고블린 약병) | 1장 M07 증거 조사(2026-11-27, 지금은 임시 상자) | 소품, 각 1~3k, 1K. 약병은 기존 `contaminated-vial` 재사용 가능 |
| 14 | 마부 (60대 남성, 회색 머리, 챙 넓은 모자, 마부 외투) | U46(2026-11-29): 대화 초상(`coachman.webp`)은 모자 쓴 회색 머리 노인인데 3D 마부는 대장장이 모델을 빌려 써서 다른 사람으로 보인다. 오프닝·대평원 길가에 계속 나온다. | A자세, 10~15k, 1K. 초상 `coachman.webp`를 참고 이미지로 |
| 15 | 천에 싸인 요아힘의 시신 (깨끗한 흰 천, 누운 형태) | 1장 M08 결말 비비앙 개입(2026-11-29, 현재는 천 주름을 정점색으로 표현한 단일 임시 메시 `joachim-shroud`) | 소품, 3~6k, 1K. 얼굴은 보이지 않게 |
| 16 | 공간의 틈 효과 (보랏빛 세로 균열) | 1장 M08 결말 비비앙 등장. 2026-11-30부터 코드 효과(`elena-cinema.js` `createRift`, 가산 정점색 메시 1개)로 대체해 모델 없이도 된다 | 효과·메시, 1K 이하, 풀링 가능한 단일 배치 |
| 17 | ~~땅에서 솟는 창백한 손·팔 무리 (남녀 섞임, 팔꿈치까지)~~ 요청 안 함 | 1장 M08 엘레나 변신 컷(2026-11-30, 사용자 검수 6). 2026-11-30 사용자 제안으로 비탄의 마녀 모델의 팔 2종·앞다리를 잘라 쓴다(`elena-limbs.js`, 22개 3드로). 마녀 모델이 아직 없을 때만 `createReachingArms` 블록 | 팔 1개 1~2k, 쥐거나 뻗은 자세 3~4종, 1K, 단일 재질(인스턴스로 깐다) |

주민은 색·머리·소품 변형으로 6~8명까지 늘린다(모델 2~3개로 충분).

## 사용자에게 요청할 모션 (무료)

전사는 Mixamo 골격(`mixamorig:`)이다. Mixamo에서 **"Without Skin", FBX, 30fps**로 받아 주면 그대로 붙일 수 있다.

| 용도 | Mixamo 검색어 (후보) |
|---|---|
| 전투 대기 | "Sword And Shield Idle" |
| 3타 찌르기 | "Sword And Shield Attack" (찌르기 계열), "Stable Sword Outward Slash" |
| 방패 강타 | "Sword And Shield Block Impact" 대신 "Shield Bash" 계열 |
| 내려찍기 | "Sword And Shield Power Up" + "Great Sword Slash" 계열 중 내려찍기 |
| 돌진 베기 | "Sword And Shield Run" + "Sword And Shield Slash" (전진형) |
| 반격 | "Sword And Shield Casting" 아님 → "Sword And Shield Slash" 빠른 형 |
| 궁극기 | "Great Sword Jump Attack" 또는 "Sword And Shield 360 Attack" 계열 조합 |
| 주민 | "Talking", "Sitting", "Sweeping", "Farming" 계열 |
| 엘레나 변신 (머리를 감싸 쥐고 몸부림) | "Holding Head", "Headache", "Agony" 계열(2026-11-30). 엘레나 골격에 맞는지는 받은 뒤 확인 |

정확한 클립 이름은 Mixamo 화면에서 확인이 필요하다. 받으면 `Sources/actors/warrior-motion-0.3/`에 넣는다.

## 사용자에게 요청할 원화 (대화창 초상)

| 순위 | 원화 | 이유 | 요청 사양 |
|---|---|---|---|
| ~~1~~ | ~~마부 상반신 초상~~ | **받음(2026-11-26)**: `src/v03/portraits/coachman.webp`(490×504, sha256 719e8455…)를 `'마부'`에 연결했다. `'대장장이'`는 `driver.webp` 그대로. 원본 PNG를 `Sources/`에 등록해야 한다. | – |
| ~~2~~ | ~~양아버지(검술 스승) 초상~~ | **받음(2026-11-29, 아스트라 생성)**: 실제 교관 모델(빈 왼소매·의족)을 찍어 그린 앉은 전신, 요아힘의 검(검집에 든 채)을 의자에 걸침. 후보 3장 중 1번을 `src/v03/portraits/foster-father.webp`(490×504, sha256 c4b530f9…)로 `'양아버지'`에 연결. 원본 PNG는 `Sources/story/portraits/2026-11-29/`. 후보 전부: `.cache/handoff/astra-art/foster-father/`. | – |

## 요청한 UI 원화 (2026-11-26 톤 통일)

| 순위 | 원화 | 상태 |
|---|---|---|
| R1 | 상단 말 버튼, `menu-press-4x4.png` 1~3행 화풍(크림 #efe1b4, 선 셀의 4%, 번짐), 1024×256 4프레임 | **받음**: `src/v03/art/menu-press-ride-1x4.png` (sha256 c7a27af5…) |
| R2 | 기승 질주·하차 원판, `combat-press-4x4.png` 화풍(원판 80%, 면 #524937, 테두리 #dfb481), 1024×512 2행×4프레임 | **받음**: `src/v03/art/combat-press-ride-2x4.png` (sha256 44052740…) |
| R3 | (선택) 전체화면 아이콘 래스터 | 요청 안 함: CSS 선(둥근 끝, #efe1b4, 번짐)으로 대신했다 |
| R4 | 빛의 사슬 아이템 그림, 투명 PNG(`equipment/light-chain.png`, 아이템 그림판 화풍), 그리고 방패 버튼의 사슬 판(`combat-press-4x4.png` 2행 화풍, 1024×256 4프레임) | **요청 전**(2026-11-30): 지금은 구울 사슬 고리 그림에 금빛을 입혀 쓰고(`v03.css`), 버튼은 방패 판 위에 CSS 사슬 표시를 얹는다(`chain-hud.js`). 그림이 오면 `scripts/build-town-item-icons.py`로 다시 묶고 `v03.css`의 대체 규칙을 지운다 |

원본은 `Sources/ui/moonforest-hud/2026-11-26-ride-v1/`에 두고 `Sources/source-inputs.json`에 등록한다(미완료).

## 갤러리·타이틀용

- 로고는 글자("HYProduct")로 처리한다. 이미지 로고가 있으면 교체한다.
