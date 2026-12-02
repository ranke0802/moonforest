# 인계서 — Opus → Fable 5.2 (2026-12-02 11:40 KST, 12:55 갱신)

새 세션의 Fable이 MoonForest 0.3 작업을 이어받기 위한 문서다. 먼저 `CLAUDE.md` → `Docs/0.3/STATE.md` → `Docs/0.3/PLAYBOOK.md`를 읽고, 그다음 이 문서를 읽는다. 아스트라가 남긴 인계서 `.cache/handoff/opus-1202/ASTRA-TO-FABLE-2026-12-02.md`도 함께 본다(0037 컷씬, 0038 측정 경위).

## 1. 지금 위치

| 브랜치 | 커밋 | 내용 |
|---|---|---|
| 공개(`archer`) | `3691fe35` | 마지막 공개 배포. 0.3 주소: 갤럭시 `https://ranke0802.github.io/moonforest/ArcherPreviewSite/moonforest-shell.html?rev=3691fe35`, 아이폰·PC `…/moonforest-0.3.html?rev=3691fe35` |
| 작업(`warrior`) | `bbe5b603` | 공개 이후 커밋: `2a9ab021`(셰이더 다시 만들기 줄이기) → `ef060b7d`·`1fc16db5`·`a28586c8`(아스트라: 낙엽 준비, 0037 결말 컷씬, 제단 전리품·수의 실루엣) → `bbe5b603`(Opus: 모델 12개·마부석). **공개 배포 안 함.** |

배포 조건(사용자 09:42): 0038 Chrome 4배 감속 확인이 통과하면 배포한다. S23 확인은 사용자가 배포본으로 한다. 배포는 `warrior`를 `archer`(와 `MoonForest`)에 fast-forward로 푸시하고 CI 성공을 확인한다. 강제 푸시는 쓰지 않는다. 배포 뒤에는 위 형식의 주소를 사용자에게 준다.

## 2. 사용자 규칙 (오늘 추가·재확인된 것)

- 모든 답은 한국어, 휴대폰 화면 기준으로 짧게. 결론을 먼저 쓴다. 보고 형식: 바뀐 것 / 확인한 것 / 확인 못 한 것 / 사용자가 볼 것.
- **작업 중 5분마다 진행 보고**(두세 줄). 11:29에 보고가 끊겨 지적받았다.
- **진행 상황은 HTML 페이지 하나를 갱신한다**(사용자 11:32: "매번 엑셀 파일 만들지 말고 html 문서 하나 만들어서 갱신"). 오늘 체크리스트: https://claude.ai/artifact/7gYdarkK4gPXGE8fFwkLWH (생성 스크립트 `.cache/handoff/opus-1202/pipeline/checklist-build.py` + `checklist-rows.json`). 앞서 만든 시트(`3rMthPyQ…`)는 더 갱신하지 않는다.
- **사용자가 실행하거나 열어 볼 것은 보고서와 체크리스트에 파일 경로를 반드시 적는다**(사용자 12:42: "앞으로 이런거 있을 때 보고서나 체크리스트에 기재해").
- 질문은 모아서 한 번에, 번호·선택지·추천을 붙인다. 사용자에게 테스트를 요청하지 않는다. 정말 필요할 때만 확인할 지점을 번호로 적고 **파일 경로를 반드시 함께** 준다(11:32 지적: 실행 파일 경로를 안 알려 줌).
- **아스트라(Codex)는 사용자가 따로 지시하기 전까지 이미지 생성 전용이다.** 아스트라에게 작업을 요청하지 않는다.
- Meshy: 3D 생성은 사용자가 요청할 때만, 이미지 생성에는 쓰지 않는다. API 키를 복사하거나 커밋하지 않는다.
- 브라우저 자동조작: 평일 09–18시 KST 금지, 주말 허용. 전용 로컬 Chrome(분리 프로필)은 0037 녹화와 0038 4배 감속 측정에만 허용됐다.
- 공유 폴더 `C:\dev\MoonForest`에서 쓰는 곳은 `.cache/handoff`, `.cache/perf-records`뿐이다. 다른 창·개인 파일은 건드리지도 언급하지도 않는다. PC 잠금 화면의 PIN은 입력하지 않는다.
- 생성 음원은 승인 전에 연결하지 않는다. 배포는 요청이 있을 때만 한다.

## 3. Fable에게 맡긴 작업 (사용자 11:10 "추후 페이블에게 요청")

화면을 보며 판단하는 연출·동작 품질이 핵심인 일이다. 사용자가 Fable에게 직접 요청한다. 아래는 시작점이다.

### 3-1. 마부가 마부석에서 튕겨 나가고, 눕고, 일어서는 연출 다듬기
- 지금 동작: 오프닝 마차 장면에서 마부(`coachman.glb`, Meshy 리그 50본)가 `Sit_Ride`(원본 `Seated_Fist_Pump` 0초)로 마부석에 앉아 있다. 마차가 넘어질 때 앉은 자세를 바탕으로 `driverOverlay`의 thrown → down → rising 포즈가 덮인다. down이 되면 앉은 자세 고정을 푼다.
- 파일: `src/v03/story.js`(`DRIVER_DOWN`, `driverOverlay`, `layDriver`, 마차 장면의 `hold?.('Sit_Ride',0)`), `src/v03/story-poses.js`·`sit-pose.js`(뼈 사슬 방향, Tripo 리그 기준으로 맞춘 값), `src/v03/cast-models.js`(`hold()`·`overlay()`), `src/v03/cast-direct.js`, `src/v03/wagon-model.js`(`WAGON_SEAT`: 발 y .94, z 1.34, 엉덩이 .614).
- 확인한 것: 이야기 포즈가 쓰는 뼈 17개가 마부 리그에 모두 있다. 포즈 적용이 오류 없이 돈다(`tests/v03-cast-direct.test.js`). 보기 좋은지는 확인하지 못했다. 뼈 축이 Tripo 리그와 달라 팔다리 방향이 어색할 수 있다.
- 마부 클립 5개: Idle_Stand(Idle_11), Casual_Walk(Walking), Stand_and_Chat(Idle, 둘러보기), Talk_with_Hands_Open(Personalized_Gesture, 한 팔을 높이 듦: 대화마다 나오면 과할 수 있음), Sit_Ride. 원본 클립 20개(조는 동작·마차 밀기 `Step_Forward_and_Push` 포함)는 사용자 원본 GLB에 있다. 더 쓰려면 `pipeline/assemble.mjs`의 `CLIPS.coachman`에 추가해 다시 조립한다(KTX2는 이미 있음: `.cache/handoff/opus-1202/props-1202/ktx-out/coachman-color.ktx2`).

### 3-2. 견습 엘레나: 회상 장면과 2장 도입 (사용자 결정 11:07, 원문)
> "회상장면 및 2장 플레이어블 캐릭터임. 2장에서는 전사 시점이 아니라 엘레나가 플레이어가 되어 마을에 투입되는 시점부터 시작함. 마차타고 이동하면서 마부랑 정겹게 이야기 나누는 장면으로 시작하면 좋을 거 같음. 따뜻하고 다정한 사람이라는게 들어나도록."
- 모델: `src/v03/models/apprentice-elena.glb`(22,814면, 58본, 2K KTX2), `DIRECT_CAST['apprentice-elena']`(키 `apprentice-elena`, 키 1.65m). 클립 15개: Idle_Stand(Idle_9), Casual_Walk(Walking), Stand_and_Chat(Idle_15, 머리 만지기), Running, Angry_Ground_Stomp_2, Prone_Reach_Help, Pull_Radish, Sit_to_Stand_Transition_F, Stand_Up4, falling_down, mage_soell_cast(1·2·3·5·6).
- 할리안: `src/v03/models/halian.glb`(19,438면, 66본), `DIRECT_CAST['chief-son']`. 지금 쓰는 장면은 없다(1장에서 실종 → 구울 전사). 회상용. 클립 18개(기본 3개 이름 변경, 나머지 원래 이름: Slap_Reaction, Angry_Ground_Stomp, Push_Forward_and_Stop, Dead, 전투 동작들).
- 마부석이 있는 마차와 앉은 마부가 이미 있어 2장 마차 대화의 무대로 쓸 수 있다. 앉은 플레이어 자세는 엘레나 클립에 없다(`Sit_to_Stand_Transition_F`의 첫 프레임을 검토할 것).
- **플레이어블 엘레나는 큰 기능이다.** CLAUDE.md 규칙대로 착수 전에 "되는지 / 비용 / 성공 기준 / 안 할 때의 대안"을 먼저 보고하고 진행 결정을 받는다. 기존 0.3 보스 엘레나(`elena`, 마법 7종)·전투 코드(`elena-fight.js`, `elena-chapter-magic.js`)와 겹치는 부분을 먼저 조사한다.

### 3-3. 마녀의 동굴 엘레나–비비앙 컷씬의 영화적 연출 검토 (사용자 11:07)
- 아스트라 0037 구현: `src/v03/elena-cinema.js`, `elena-fight.js`, `vivian-visual.js`, 계획 `Docs/0.3/ELENA-VIVIAN-CINEMATIC-PLAN.md`. 녹화: `.cache/handoff/astra-play-61bda196/elena-vivian-cinematic-1fc16db5/elena-vivian-pc.mp4`, `elena-vivian-touch.mp4`, 검수 `REVIEW.md`.
- 검토 관점: 샷 구성(설정·반응·인서트), 카메라 이동과 컷 타이밍, 대사·자막 리듬, 레터박스 자막 가독성, 건너뛰기, 성능(컷 전환 때 셰이더 새로 만들기 0인지).

### 3-4. 전투 중 상시 프레임 비용 원인 분석
- 근거: 폰 기록 `.cache/perf-records/moonforest-performance-2026-12-01T15-54-40-790Z.json`. 방어전 5~7마리에서 물체 고르기 2.4 → 4.6~5.9ms, 그리기 제출 5.0 → 7.2ms, 몬스터 갱신 +1.2ms, 프레임 작업 12 → 19~21ms. 아스트라 4배 감속 프로파일: `.cache/handoff/astra-play-61bda196/shader-rebuild-2a9ab021/chrome-candidate/six.cpuprofile`, `4x-summary.json`, `village-six.cpuprofile`.
- 아래 4-2의 GC 분석과 할당 수정 결과를 같이 본다(전투 피격 캡슐이 휘두르는 프레임마다 90~130개를 만든다).
- 프레임 가드 5→6단계(그림자 끄기) 전환 프레임 331ms도 남아 있다. 후보: 6단계에서 `shadowsEnabled=false` 대신 그림자 지도를 비워 두기(재컴파일 없음).

### 3-5. 몬스터 밸런스·컷씬 다듬기 (핵심 재미)
- 사용자: "몬스터 벨런스랑 컷씬만 잘 깎고 게임의 핵심재미를 극대화 시키기만해도 좋은 게임이 될 수 있겠다". 지금 숫자는 `Docs/0.3/DESIGN.md`와 `CHANGELOG.md` 12-01 항목(성장·전투·엘레나 마법)에 있다.

## 4. 진행 중이거나 사용자를 기다리는 일 (Opus가 하던 것)

### 4-1. 0038 고정 단계 재측정 → 배포 판단
- 실행 파일: `C:\dev\MoonForest\.cache\handoff\opus-1202\measure-0038\Measure-0038.cmd`(사용자가 실행). 아스트라의 `repro-0038/fixed-compare.mjs`를 기준(3691fe35)→후보→기준→후보로 돌린다. 적응 단계 5·그림자 켜짐으로 고정하고 CPU 4배 감속을 건다. 검수 서버가 꺼져 있으면 켰다가 끝나면 끈다.
- 결과: `.cache/handoff/astra-play-61bda196/shader-rebuild-2a9ab021/fixed-summary.json`(판정 문장 포함), 회차별 `fixed-<n>-<mode>/arrival.json`. 판정 기준은 `LIVE-CHROME.md` '페이블 인계 시점'에 있다.
- 주의: 이 측정의 후보 빌드는 a28586c8 계열이다. `bbe5b603`(모델 12개)은 포함되지 않았다. 배포할 때는 `bbe5b603`(또는 그 뒤 커밋)까지 함께 나간다. 새 모델 때문에 마을 도착이 무거워지지 않았는지 따로 본다. 마을에서는 여관 간판 2K 한 장(GPU 약 5.6MB)이 도착 덮개 뒤에서 준비된다.

- **결과(12:49): 보류.** ① 교관 사전 준비가 쓰지 않는 인스턴스 변형까지 만들어 덮개가 2.3초 늘거나(1회차), 덮개 상한 4초를 넘겨 플레이 중 컴파일(2회차) → `seated-instructor.js`에서 `includeInstanceVariants:false`로 수정. ② 기준·후보 모두, 적응 5단계의 '그림자 없는 변형' 미리 준비(`adaptive-shadow-warmup.js`)가 전사 프로그램을 만들고 작업 끝에 임시 패스와 함께 버린 뒤 2초 뒤 다시 만드는 반복(도착 직후·3.6초 뒤, 4배 감속 개당 90~220ms).
- 0038b(13:17, `C:\dev\MoonForest\.cache\handoff\opus-1202\measure-0038b\Measure-0038b.cmd`, 결과 `...\measure-0038b\results`): 4회 모두 만들기→일괄 해제(임시 그리기 묶음 해제, 참조 1→0)→재생성 반복을 Chrome에서 기록. 같은 대평원에서도 반복된다. Node 재현(표가 가득 찬 경우 5→10개, 컴파일 중 시간 초과 경우 1→2개) 뒤 수정: 보관을 거절당했거나 끝날 때 아직 컴파일 중인 프로그램을 `keepPreparedEffect`(최근 160개 목록)로 남긴다. 수정 뒤 재시도에서 새로 만드는 것 0개.
- 남은 일: 수정 빌드로 Chrome 4배 재측정(Windows 빌드 필요, 사용자 결정 대기) → 통과 시 배포. S23은 적응 5단계에서 이 반복이 ~3.5초마다 끊김을 만들었을 가능성이 있다(배포 뒤 폰 기록으로 확인).

### 4-2. 매 프레임 할당 줄이기 (GC 끊김 대책)
- 보고서: https://claude.ai/artifact/UdbsVWpEkyT7KNumvda3FF. 원자료는 `pipeline/main.tsv`·`v03.tsv`. main.js 48곳 + src/v03 71곳 = 119곳이고, 그중 107곳은 재사용으로 바꿀 수 있다. 공용 `src/*.js`(main.js 제외)는 조사하지 않았다(후보 목록은 보고서 하단).
- GC 근거(상관관계): 폰 기록 15분 동안 전체 GC가 23번(20~40초 간격) 일어났다. 50ms 이상 긴 프레임 257개 중 62개가 GC 감지 직전 1.5초 안에 있다(전체 시간의 4% 구간에 24%). 감지는 `src/gc-canary.js`의 `endSnapshot.gcCanary.recentFinalizedAtMs`로 한다. 분석 데이터는 `.cache/handoff/opus-1202/gc-timeline-1201.json`.
- **완료(12:55, warrior 커밋 "Reuse per-frame scratch …"):** 서브에이전트 3개가 main.js와 src/v03 30개 파일의 재사용 가능 항목을 고쳤다. 결정론 비교로 결과가 같음을 확인했고, 관련 142개 테스트 파일에서 새 실패는 0건이다. 회귀 테스트는 `tests/main-frame-reuse.test.js`, `tests/v03-alloc-reuse.test.js`, `tests/v03-combat-alloc-reuse.test.js`. 측정치는 CHANGELOG 12-02 항목에 있다. 공개 배포 전이다(0038과 함께 나간다).
- 남은 큰 할당(다음 후보, 사용자 결정 대기): `src/animation.js` CharacterAnimator.update(적 1마리 호출당 7.5~9KB), 교전 적 BossEncounter.update + poseAndContacts(프레임당 약 22KB), 공용 `src/*.js` 미조사분, main.js `getState`(boot.js가 결과를 붙잡음: 복사로 바꾼 뒤 재사용), jump-surfaces용 `village-navigation.js nearby()`(결과 Set을 받는 형태).
- 원래부터 실패하는 소스 잘라 실행하는 테스트(camera-pitch, camera-motion-follow, ios, storyboard-lifecycle, cinematic-playback 등)는 누락된 이름(jumpPose, townServices, contextRecovery)과 import.meta 때문이다. 고치면 render·카메라 경로를 실제로 검증할 수 있다.
- 성공 기준: 같은 경로(숲 → 대평원 왕복 → 마을 → 방어전)로 폰 기록을 다시 떠서 전체 GC 간격이 늘고 GC 직전에 몰린 긴 프레임이 줄어드는지 본다.

### 4-3. 새 모델 화면 확인 (배포 뒤 사용자 또는 실화면 검수)
오프닝 마부석·앉은 자세·튕겨 나감, 숲 증거(할리안의 검·갑옷), 결말 수의, 마을 여관 간판 위치(`src/v03/scenery-items.js`: 게스트 동 동쪽 벽 x -6.844, z 9.93, 바닥 위 2.35m), 단련 화면 모루·망치·갑옷. 단련 화면은 상점을 처음 열 때 모델을 불러오므로, 불러오기 전에 단련을 누르면 잠깐 2D 화면이 보인다.

## 5. 오늘 바뀐 코드 (bbe5b603)

| 파일 | 내용 |
|---|---|
| `src/v03/prop-models.js` (새) | 소품 모델 표(`PROP_MODELS`), 불러오기+칠+외곽선+셰이더 준비(`loadPropModel`), 이야기 아이템 모델 시각물(실패 시 블록), 대장간 세션 모델(`createForgeModels`: `settled`/`models`로 즉시 읽기) |
| `src/v03/scenery-items.js` (새) | 맵 방문 단위 장식(여관 간판). `story.buildCast`에서 만들고 `clearCast`에서 해제, 도착 덮개가 함께 기다림 |
| `src/v03/cast-direct.js` (새) | 자기 모델을 가진 배역(`DIRECT_CAST`: driver, chief-son, apprentice-elena). NPC 런타임과 같은 레코드 모양(`sampler`, `encounter.actor/asset`)이라 cast-models의 행동·시선·포즈·거리 등급을 그대로 쓴다 |
| `src/v03/cast-models.js` | 직접 모델 경로, `hold(clip,time)`(한 번만 샘플, 덧씌우기 허용), 장면 틱 관찰자를 `watchScene`으로 분리, driver·chief-son을 빌린 시트 매핑에서 뺌 |
| `src/v03/story.js` | 마부를 `WAGON_SEAT`에 앉힘, 튕겨 나갈 때 앉은 자세 유지, `DRIVER_DOWN.bench=WAGON_SEAT.feet` |
| `src/v03/wagon-model.js` | `covered-wagon-seat.glb` 사용, `WAGON_SEAT` 공개 |
| `src/v03/forge-bench.js`·`town-shop.js` | 모델 템플릿 복사본(지오메트리·재질 공유), 대장장이 상점을 열 때 미리 불러옴, 닫을 때 해제 |
| `src/v03/placeholder-actor.js`·`elena-fight.js` | 아이템 `model` 필드, 수의 모델의 `settled` 대기 |
| 모델 | `src/v03/models/{coachman,halian,apprentice-elena,covered-wagon-seat}.glb`, `models/props/*.glb` 9개. 원본 `covered-wagon-shafts.glb`는 남겨 두었다(참조 없음) |
| 테스트 | `tests/v03-prop-models.test.js`, `tests/v03-cast-direct.test.js`(새), `v03-opening-cast`·`v03-forge-view`(바뀐 동작 반영). 관련 62개 통과 |

## 6. 자산 파이프라인 (다음 모델이 올 때)

`.cache/handoff/opus-1202/pipeline/README.md`에 도구가 있다. 순서는 이렇다. 원본 GLB 확인(면 수·뼈대·클립) → `prep.mjs`(소품 감면·축) 또는 리그 원본 그대로 → 색상 PNG를 `ktx-in`에 넣고 `jobs.json`에 추가 → 사용자가 `.cache/handoff/opus-1202/props-1202/Convert-Props-1202.cmd`를 실행(이미 변환한 것은 건너뜀) → `ktx-out/*.ktx2`를 가져와 `assemble.mjs`로 조립 → `src/v03/models/`에 넣고 연결 → 4회 생성·해제 검사와 힙 스냅숏(`tests/snap-path.mjs`). 폴리곤 기준: 장비 3,148면 근처, 소품 1~5k, 인물 15~25k. 텍스처는 소품 1024, 주요 인물 2048 KTX2.

## 7. 클라우드 테스트 환경 메모

- Linux에서는 `node --preserve-symlinks --test tests/<파일>`. `ArcherPreview/node_modules`를 심볼릭 링크 묶음으로 구성한다(@babylonjs/core·loaders, meshoptimizer, linkedom 계열). 마운트에서 직접 돌리면 Babylon import가 2분 넘게 걸린다.
- 환경 때문에 늘 실패하는 시험: wolf-v02-*, playthrough, accessibility, combat-latency.
- KTX2 인코딩(`ktx`)은 사용자 Windows에서만 된다. 클라우드의 셸은 GitHub 푸시가 되고, PC VM은 GitHub이 막혀 있다.
