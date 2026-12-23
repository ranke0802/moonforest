# 0.3 현재 상태

> **이 문서는 0.3의 기록이며 2026-12-11에서 멈췄다.** 지금 만드는 0.4의 상태와 다음 할 일은 `Docs/0.4/PLAN.md`, 바뀐 것은 `Docs/0.4/CHANGELOG.md`에 있다.

> **2026-12-11 20:50 S23 실측 핫픽스 2건 배포 (Neon):** ① `remaster-theme.js` 원경 산 재질 최초 1회만 `unfreeze()` 유지 + `sceneryInk.clearMonochrome()` 상태 전환 시에만 호출로 노을/새벽 0.25초마다 45~162ms 씬 전수 스캔 프리징 제거, ② `nature-meadow.js` `chunkCache` 전량 `clear()` 제거(360/64 LRU 부분 축출) + 이동 중 2.2ms 시간 분할 빌드 + `villageRoadDistance` AABB 조기 기각으로 200~1,070ms 이동 히치 제거. 회귀 테스트 + 0.3 빌드·스테이징 통과. 실기기(S23/iPhone) 재검수 대기.

> **2026-12-11 19:00 0.3 연속 시간 흐름 · 랜덤 비(날씨 자동 순환) · 미니맵 시간/날씨 HUD 배포 (Neon):** ① 0.3 `자동(시간 흐름)`에서 12분=1게임일(1시간=30초)로 새벽→낮→황금 노을→푸른 달밤(달 궤도·별·반딧불이) 연속 보간(여관 숙박 시 07:00 아침, 캐릭터/몬스터 GBR 미적용 및 동굴 보존), ② 0.3 날씨 기본 `자동 · 랜덤 변화(auto)`로 맑음↔흐림↔비↔안개 랜덤 전환 및 구름·안개·3D 빗줄기·지면/강물 파문 10초 크로스페이드(0.2 무변경), ③ `#dot-minimap` 좌측 상단에 5개국어 `[아이콘 HH:MM · 날씨]` 칩(동굴에서는 `동굴`) 표시. 36/36 PASS + 0.3 CI 빌드·스테이징 통과. 실기기 검수 대기.

> **2026-12-11 18:42 마을 대평원 전경 안개·원경 산 개선 + 마을 전체·성문 밖 풀숲·들꽃 대평원 통일 배포 (Neon):** ① 마을 북쪽 성문(`z 26..60m`) 접근 시 `villageVistaScale(1.0→1.75)`로 안개·셀 컬링을 부드럽게 확장해 전망대 언덕 안개 벽 깎임·나무 점박이·지평선 띠를 해소하고 원경 산에 맑은 청록 대기 산란 톤 반영, ② 마을 풀숲·들꽃 범위를 북쪽 성문 출구(`z ≤ 79.5`)까지 확장하고 밀도(`0.96`)·들꽃(`1.10`)·색감을 대평원과 통일. 20/20 PASS + 0.3 빌드·스테이징 통과. 실화면 검수 대기.

> **2026-12-11 18:23 0.3 초원 풀숲·들꽃 알파 컷 소실 버그 수정 + 2.7배 밀도 집중·바닥 채도 보정 배포 (Neon):** GPU 텍스처 알파로 초원 전체를 지우던 셰이더 `uHasSoilMask`/`roadFade`를 완전 삭제하고 CPU 3맵 도로 회피만으로 길 위 풀 0% 차단 + 초원 풀숲·들꽃 100% 복구. 배치 반경 `36→22m`(모바일 `20m`) 집중으로 추가 부하 0에 캐릭터 주변 밀도 2.7배·높이 `33~50cm`·`VillageGroundShade` 채도 보정(`satBoost 1.15~1.16`) 반영. 16/16 PASS + 0.3 빌드·스테이징 통과. 실화면 재검수 대기.

> **2026-12-11 18:05 0.3 초원 풀 이중 감마 제거·도로 위 풀 완전 차단·군락/홀씨/강물 톤 보정 배포 (Neon):** ① `nature-meadow.js` sRGB `StandardMaterial` 바닥 색 중복 `pow(1/2.2)` 제거 + `sky.js` 동일 노출/대비·뿌리 접지 AO(`0.82`)로 풀 붕뜸 해소, ② 셰이더 `soilMask` `< 0.995` 버그 수정 및 CPU 3맵 도로/광장 거리 직접 회피로 길 위 풀 0% 차단, ③ 6잎 낮고 넓은 자연 군락 패치, 카메라 근접 홀씨 축소·페이드아웃, 강물 자연 에메랄드 채도 조율. 핵심 16/16 PASS(이중 감마·도로 중심 0개 회귀 포함) + 0.3 빌드·스테이징 통과. 실기기 재검수 대기.

> **2026-12-11 17:45 0.3 배경 리마스터(노선 B · 캐릭터/몬스터 GBR 미적용) + 자연 연출 4종 + 아이폰 13 Pro Max 멈춤 방지 5대 안정화 패치 배포 (Neon):** ① 배경 전용 4맵 시그니처 색온도·청록/인디고 색 그림자(`v03/remaster-theme.js`, `village-toon.js`) 및 0.3 배경 검은 외곽선 기본 OFF(`village-outlines.js`, 보물상자·파괴 잔해 유지) 반영, 캐릭터·몬스터·NPC는 GBR 미적용 100% 보존, ② 에메랄드 거품·발담금/비 파문 V2 강물(`plains-river.js`, 1 draw/opaque 유지), 지형 KTX2 색 상속·흙길 회피·GPU 바람·발밑 풀 눕기·3색 들꽃 초원(`v03/nature-meadow.js`, 2 draws/0MB), 소프트 라디얼 글로우 홀씨·반딧불이·비(`v03/nature-weather.js`), 5개국어 시간대·리마스터·외곽선·비 설정 연동, ③ 아이폰 13 Pro Max 플레이 중 완전 멈춤 완화 5대 패치(배경 외곽선 OFF −107K△, iOS PostProcess MSAA 4x→2x −30MB & Metal depth resolve hang 방지, iOS `static-shadow-cache` 이중 16MB depth 복사 비활성, iOS 배경 스트리밍 96→48 MiB 캡, iOS 다음 맵 GPU 중복 스테이징 32→0 MiB 차단). 신규 `v03-remaster-nature.test.js` 포함 전체 **190개 CI 스위트(0 FAIL)** + 0.3 빌드(`moonforestV3-C5iL1IYR.js`)·스테이징 통과. 실기기(아이폰 13 Pro Max·14 Pro·갤럭시 S23·PC) 검수 대기.

> **2026-12-11 12:16 전 퀘스트 본문 5개국어 간소화 + 초심자 시각 4영역 전면 감사·즉시 폴리싱(그룹 A 32건) 배포 & 종합 보고서 (Neon):** ① 1·2장 전체 퀘스트 목표 문구를 266px 컴팩트 창에 맞게 5개국어 간소화, ② 4영역 감사에서 도출한 명확 결함 32건 즉시 선반영(온보딩·스토리·배너/팁 타이밍 9건, 전투 텔레그래프·저스트가드·엘레나 3대 패턴·대형보스 별내림·승마 8건, 장비/가방/연금술/스킬트리/설정/HUD/5개국어 7건, 엘레나 49MiB GPU 해제 복구·PC 비포커스 FPS·길찾기 워커 도로 동기화·SW/오디오/JS메모리/세이브/iOS 뷰포트 8건), ③ 사용자 판단 필요 8건(B-1~B-8: 2장 진입 동선, 설정 IA, 곰 잡기 연출, 하마/구르기 입력감, 엘레나 즉사 밸런스, 가방 즉시 사용, 손상 세이브 복구 UI, 셰이더 상한·실기기·음향)은 임의 변경 없이 검수 요청 분리. 신규 `v03-fresh-eyes-polish.test.js` 포함 전체 **189개 CI 스위트(1,317 PASS / 0 FAIL)** + 0.3 빌드·스테이징 통과. 종합 보고서 `Docs/Reports/2026-12-11/MOONFOREST_0.3_종합_초심자시각_폴리싱_보고서.html`. 실기기 체감 검수 대기.

> **2026-12-11 11:35 퀘스트 창 컴팩트 리디자인 배포 (Neon):** ① `.v03-quest`/`.has-pages` 폭 `min(266px, 37vw)` 제한 및 상단 별도 페이저 줄 제거로 중앙 UI 침범·과다 높이 해소, ② `✦ 길잡이 안내 중` → `✦ 안내 중` 축약, ③ 수령 중인 전체 퀘스트를 우측 하단 작은 컬러 점(메인=금색/선택=연보라/특수=붉은색, 비활성 5px → 활성 8px+광채)으로 표시, ④ `<`/`>` 좌우 전환 버튼을 우측 상단에 배치하고 첫/끝 페이지에서 아이콘 유지+비활성 블럭처리(넘길 퀘스트가 없을 때만 숨김). 관련 테스트 + 0.3 빌드·스테이징 통과.

> **2026-12-11 11:28 타이틀 수동 `새 버전 적용` 버튼 추가 & 단일 검수 경로 통일 배포 (Neon):** 기존 10분 자연 HTTP 갱신을 유지한 채 타이틀 진입/복귀 시 비차단 1회 서버 확인(`checkNewBuild`, 3초 타임아웃·60초 쿨다운·로딩 지연 0)으로 새 배포 감지 시 우측 상단에 `새 버전 적용` 버튼(44px·13px·5개 언어) 노출. 클릭 시 `?_v=<새해시>` `location.replace()`로 아이폰 PWA·갤럭시 셸 iframe·PC 모두 즉시 최신 버전으로 전환. 단일 고정 검수 경로는 `ArcherPreviewSite/moonforest-0.3.html`(안드로이드는 자동 셸 핸드오버). 관련 CI 스위트 + 0.3 빌드·스테이징 통과.

> **2026-12-11 11:08 타이틀 로고 구분선 안 A-1 적용 배포 (Neon):** 시안 비교본 사용자 승인에 따라 `.v03-title-crest`를 기존 중앙 대칭 다이아몬드 선에서 **안 A-1(좌측 4×2px 픽셀 점 + 우측 페이드 2px 금빛 단선 `v03-crest-fade` 인라인 SVG)**로 교체(`title-screen.js`, `v03.css`, `v03-polish-step4.test.js`). 관련 테스트 + 0.3 빌드·스테이징 통과.

> **2026-12-11 11:03 전투 공격 범위(Telegraph) 3대 버그 수정 배포 & 타이틀 로고 시안 검수본 작성 (Neon):** ① `WolfV02Telegraph`/`WolfV02RunRamLayer`에 0.3(`gameplayV03`) 구형 원형 링 비표시 가드를 추가해 부채꼴·직선 위 주황 원형 링 이중 표출 완전 제거(0.2 무변경), ② `attack-telegraph-fx.js`에 `pointInTelegraph`/`syncFoeTelegraphZone`을 추가하고 `BossEncounter` 0.3 타격 판정을 표시된 텔레그래프와 1:1 정합화(부채꼴·직선·원형 내부 확정 명중[방어·회피 유지] / 외부 비피격), ③ `chargeWindup`/`boarPreparation` → `momentumRam('charge')` `serial` 전환 시 단일 `v03LockedCharge`/`lockKey` 승계 및 `miss-brake` 부채꼴 누수 차단 + 0.3 선딜·돌진 준비 중 추적 회전·위치 미끄러짐·돌진 커브 조향 억제. 타이틀 로고 구분선 6종 단일 HTML 비교본(`Docs/Reviews/2026-12-11/MOONFOREST_타이틀로고_시안비교.html`) 생성(승인 대기, 게임 미반영). 전체 188개 CI 스위트(1,309 PASS / 0 FAIL) + 0.3 빌드·스테이징 통과. 실기기 전투 체감 검수 대기.

> **2026-12-11 10:17 PC 비포커스 실행 유지 · 타이틀 1열 적응형 · 튜토리얼 완료/중단 복구 · 마차 `..zzZZ` 개선 배포 (Neon):** ① `FrameLoop` 전용 Web Worker 하트비트(`33ms`) + 비포커스 RAF 정체 폴백(`setUnfocused`) + `main.js` 누락 `playsHidden` 가드 4곳 + `audio-liveness.js` PC `no-frames` 유지로 다른 창 선택 시 멈춤 완화(모바일 절전·발열 보호 유지), ② 타이틀 메뉴 2열 그리드 제거 후 전 화면 비율 **1열 고정 + 스크롤 0** `dvh`/`vh` 유동 축소(`pointer:coarse` 44px 유지), ③ R5 `story-coach-drill`/`story-driver-lift` `getLog:()=>log` 수정으로 튜토리얼 완료 후 불러오기 시 튜토리얼 재진입·마부 쓰러짐 버그 해결 + `M00/fight` 중단 재개 시 습격 직후(말 공격 늑대·이동 단계 0)부터 복구(`stageTutorialResume`), ④ 오프닝 마차 `..zzZZ` 1회 장기(`2.55s`) 수직 슬로우 페이드 플로팅(`v03-puff-slow`) 반영. 전체 188개 CI 스위트(1,308 PASS / 0 FAIL) + 0.3 빌드·스테이징 통과. 실브라우저·실기기 검수 대기.

> **2026-12-10 19:07 Batch 3-B/C 대형 구조 정리 R6(전투 런타임 공통화) & R7(CI 매니페스트·순환 감사) 배포 (Neon):** ① `combat-runtime-core.js` 신설로 보스·고블린·늑대·엘레나·챕터 4계통의 0할당 피격 캡슐(`sampleBoneCapsules`/`updateVerticalCapsule`)·시야 캐시(`createSightProbe`/`hasLineOfSight`)·경계 확정(`stepWatchConfirm`)·전방 기하 공통화(기존 전투 판정 100% 동치), ② `scripts/ci-test-manifest.mjs` + `npm run test:ci`로 188개 CI 테스트(`core` 71 + `playable` 117) 단일 매니페스트화 및 `.github/workflows/pages.yml` 단순화, ③ `ci-manifest-and-cycles.test.js`로 `ArcherPreview/src/` 전체 681개 파일 정적 순환 의존성 0건 영구 가드 편입. 전체 188개 CI 스위트 + 0.3 빌드·스테이징 통과.

> **2026-12-10 19:00 Batch 3-A 대형 구조 정리 R5 배포 (Neon):** `story.js`(`2,749→2,156줄`, −593줄)와 `boot.js`(`1,346→1,276줄`, −70줄)에서 4개 응집 서브시스템(`story-coach-drill.js` 첫 전투 튜토리얼, `story-wagon-cover.js` 덤불 은폐, `story-driver-lift.js` 마부 낙마·경로·마차 일으키기, `boot-attract.js` 타이틀 늑대 쇼케이스)을 동작 변경 0으로 수직 분해. `boot.js` `reloadForNewBuild` `v03-stale-build` 순서 보정 포함. 핵심 테스트 + 0.3 빌드·스테이징 통과.

> **2026-12-10 18:54 Batch 2-B 단일 트랜잭션 SaveStore(R4) 배포 (Neon):** `save-store.js` 신설 및 `boot.js` 안전 경계 연동 — ① `runStorageTransaction` 원자적 다중 키 쓰기·읽기 검증·충돌 감지·`QuotaExceededError` 100% 롤백, ② 안전 경계(`toTitle`/`pagehide`/리로드) `cyrb53` 체크섬 슬롯 백업(동일 스냅샷 스킵, 손상 원본 보존 복구), ③ 기존 v1 `.mfsave` 100% 호환 + 전체 슬롯·설정·언어 SHA-256 단일 번들(`moonforest-profile-bundle`), ④ Steam Cloud/Play Games/Web 공용 `CloudSyncManager`(`slot-merge` 기기 간 슬롯별 자동 병합). 110/110 PASS + 0.3 빌드·스테이징 통과.

> **2026-12-10 18:48 Batch 2-A 물약 조제 미니게임(추리형 레시피 + 젓기) & Batch 1 CI 핫픽스 배포 (Neon):** `main.js` 맵 전환 `world.gameplayV03` 가드로 `camera-follow-lifecycle`·`cave-portal-facing` CI 오류 해소. 약제사 조제(`brew`)에 기존 빠른 조제 계약을 유지한 채 **가마솥 비법 조제(`alchemy-brew.js`·`alchemy-view.js`·`alchemy-bench.css`)** 추가(기본 2종+숨겨진 비법 3종 `bear-bile`/`moon-elixir`/`crimson-tonic`, 재료 소모 없는 5성질 추리 단서, 원형 드래그+Space/버튼 젓기로 대성공 ×2 보너스·실패 시 재료 100% 반환, 비법 도감 원자 저장, 5개 언어·44px 터치·신규 셰이더/미승인 음원 0). 137/137 PASS + 0.3 빌드·스테이징 통과. 실기기 터치 검수 대기.

> **2026-12-10 18:33 Batch 1 단기 폴리싱 4건 배포 (Neon):** ① 할리파 할머니 앞 발탄 상호작용 버그 수정(`story.js` 1P/3P 전방 시선 가중치 `dist - dot*0.85`, 타 NPC 2m 회피, `elder roam: 1.4`), ② 재방문 로딩 단축(`REVEAL_QUIET 1.2→0.35s`, `v03-core` 청크 통합으로 0.3 부팅 JS `74→7개`, −90.5%), ③ 마을 2K ASTC 분할 업로드 활성화(`villageArrivalUpload >=2048`) 및 `independent-actor-clone` 3단계 슬라이싱(`instantiateBossModelAsync`), ④ 길찾기 격자 Web Worker 오프로드(`navigation-grid-worker.js` 34 kB, `warmMapNavigationAsync` I/O 병렬 실행 + 동기 폴백). 61/61 PASS + 0.3 빌드·스테이징 통과. 실기기 측정 대기.

> **2026-12-10 12:45 S23 9차 검수 후속 4대 최적화 묶음 배포 (Neon):** 화질·LOD·MSAA·전투 판정 변경 없이 ① 미예열 셰이더 3곳(승마 `wagon_horse`/`saddle`/`reins` ALPHABLEND, 동굴 비비앙 원본 PBR 차단·CaveFog·ALPHABLEND, 오프닝 마차·마부) 완전 예열(`moonforestAlphaWarm` `[.5, 1]`, `includeInstanceVariants: false`, 누수 0건), ② 마녀 동굴 2페이즈 및 전 맵 전투 CPU 핫패스(`BossBattle.poseAndContacts` 플레이어 앵커 1회 통합, `BossEncounter`/`GoblinEncounter` `hurtCapsules` 0할당 슬롯 재사용, `MourningHurtVolumes` `updateFlag` 캐싱+인라인 affine, `MourningElenaAnimator` 단일 트랙 고속 경로·사망 `weight>=1` 상수/Slerp 제거), ③ `.json` 매니페스트 리비전+빌드 해시 2중 지문 Cache Storage 영구 캐시(`moonforest-manifests-0.3-v1`, `resource-index.json`만 항상 `no-cache` 1회 검증 후 나머지 전부 캐시 재사용) 반영. 35개 CI 회귀 스위트 284/284 PASS + 0.3 빌드(`480.73 MB`)·스테이징 통과. 실기기(S23/iPhone) 200ms 스파이크 제거·동굴 2페이즈 FPS·재방문 로딩 단축 검수 대기.

> **2026-12-10 09:30 SW 해시 정적 자산 캐시 확장 + 엘레나 1·2페이즈 2K 수리본 & 무음영·외곽선 기본 설정 반영 배포 (Neon):** `resource-cache-0.3-r3.js`가 Vite 해시 `js/css/png/webp/woff2/mp3/svg`(실제 278개, 상한 600)까지 캐시 우선 제공하도록 확장해 S23 재방문 미캐시 `5.60 MB` 병목 해소. 타락한 성녀(`56,918△`, 2K ETC1S 0.77 MB, 얼룩·피부오염 제거) & 비탄의 마녀(`49,884△` 공중 파편 98△ 제거, 2K ETC1S 0.56 MB) 수리본을 무손실 Meshopt 재압축 적용(총 `14.80 → 11.45 MB`, **−3.35 MB**, GPU VRAM **−32 MiB**, 기존 4K 원본 무삭제 보존)하고, 두 보스 셰이더에서 3단 음영을 제거한 뒤 사용자 선정 기본값(`boss: 0.30px/내부선OFF/1.40×`, `mourning: 0.25px/내부선OFF/1.35×`, `defaultsVersion: 6`) 반영. 28개 스위트 145/145 PASS + 0.3 빌드(`480.72 MB`)·스테이징 통과. 실기기 재방문 로딩·동굴 보스전 체감 검수 대기.

> **2026-12-09 19:49 엘레나 1·2페이즈 기본 재생 속도 `1.4×` 통일 배포 (Neon):** 타락한 성녀 영창(`SAINT_CAST_RATE = 1.4`, 영창1·2 포함 전체), 비탄의 마녀 마법 시전(`MOURNING_CAST_RATE = 1.4`) 및 보행(`MOURNING_WALK_RATE = 1.4`, `walkSpeed = 0.786` 발 밀림 0% 동기화)을 기본값 `1.4×`로 통일. 관련 테스트 및 0.3 빌드 PASS.

> **2026-12-09 19:42 S23 8차 검수 수정 & 보고서 배포 (Neon):** 모바일 `.v03-tip`을 `top:+14px`로 올려 좌측 `.v03-quest` 겹침을 해소하고, S23 벤치마크 실측(그림자 비용 0.1 ms)에 따라 0.3 `QUALITY_RESTORE_V03`를 `v3` 키·`steadyShadows: true` 기본값으로 전환해 2~3프레임 그림자 버벅임 제거. 보고서 `Docs/Reports/2026-12-09/MOONFOREST_0.3_8차_S23검수_및_폴리싱_보고서.html` 작성(48/48 PASS + 0.3 빌드).

> **2026-12-09 19:35 타이틀 메뉴 스크롤 제거 & 6개 항목 한 화면 표시 배포 (Neon):** `.v03-title-inner`에 `box-sizing:border-box;overflow:hidden` 적용 및 `overflow-y:auto` 제거. `max-height:540px` 짧은 화면에서는 `이어하기`(1행 전폭) + 나머지 5개(`새로하기`/`불러오기`/`갤러리`/`설정`/`끝내기`, 2열×3행) 2열 그리드로 `44px` 터치 규격을 유지한 채 6개 전체가 스크롤 없이 한 화면에 출력되도록 개선(`541~680px` 중간 창 비겹침 포함). 관련 4개 스위트 32/32 PASS.

> **2026-12-09 18:03 우두머리 · 늑대(`alpha-wolf`) 2K 무손실 밉 트림 적용·배포 (Neon):** 보스 3종 실색상 4K vs 2K 비교 검수본 사용자 승인 후 `alpha-wolf` 4K KTX2(`445fbd01...ktx2`, 10.80 MB, 원본 무삭제 보존)를 0.3 `monster-2k` 티어에서 바이트 무손실 2K(`1281a769...ktx2`, 3.73 MB, −7.07 MB / −65.5%, GPU VRAM 21.33→5.33 MiB −16 MiB)로 치환 적용. 엘레나 1·2페이즈는 4K 유지(별도 UV 재패킹·결함 수리 비교 검수본 진행).

> **2026-12-09 17:16 사용자 승인 고용량 모델 2종 적용·배포 (Neon):** 실색상 24컷 비교 검수본(`Docs/Reviews/2026-12-09/MOONFOREST_고용량모델2종_실색상_비교검수.html`) 사용자 승인 후 `v03/models/props/inn-sign.glb`(4.27→1.17 MB, −72.5%, 1K 무손실 밉 트림, 919△ 유지) 및 `v03/models/vivian.glb`(5.81→2.35 MB, −59.6%, 46,464→22,274△ 얼굴·상체 `y≥1.18m` 정점 잠금 + 1K 무손실 밉 트림, 1.65m·스켈레톤·3클립 유지) 적용. 원본은 `Sources/props/inn-sign-2026-12-09/` 및 `Sources/actors/vivian/2026-12-09/`에 무삭제 보존. 0.3 CI 빌드 + `v03-prop-models`·`v03-vivian-model` 포함 15개 핵심 스위트 107/107 PASS + `stage-edition-pages.mjs` 통과(0.3 배포 총 크기 `497.62→490.74 MB`, −6.56 MB). 실기기 화면·로딩 체감은 배포 후 검수 대기.

> **2026-12-09 17:00 2차 종합 연출·UX·대장간·명칭 폴리싱 배포 (Neon):** 타이틀 대평원 늑대 전투씬 고정 + 메뉴 선표시(우두머리 늑대 1.35초 흐림→뚜렷 페이드인), 대장간 3대 수정(판정 원형 링↔3D 망치 1:1 선형 동기화, 제작 5타 매 타격 80~170% 랜덤 속도, 단련 전 판정 동일 내구도 감소 + 대성공 임팩트 강화), 프롤로그 `00.webp`/`00-hd.webp` 전사 왼손 방패 방향 교정(원본 `Sources/story/prologue-originals/` 보존) + `alarm` 불티·비네팅, 비비앙 4-메시 회전 보텍스 포탈/요아힘 1:1 원크기 안착·비축소 퇴장·엘레나 1페이즈 6클립+`castAura`·원테이크 변신, 마차 전복 흙먼지/NPC 부드러운 회전/습격 진홍 배너, 물약 롱프레스 상단 표시, NPC `직업 · 이름` 5개 언어 통일(`정찰병 · 제프리`, `약제사 · 제나`, `여관주인 · 밀로나`, `검술교관 · 발탄`, `마부 · 군타`, `촌장 · 오르반`, `대장장이 · 가릭`, `할리파 할머니`), 몬스터 명칭 전면 개편(`그리즐리 베어`, `우두머리 · 늑대`, `타락한 성녀 · 엘레나`, `비탄의 마녀 · 엘레나`, `홉/주술사/궁수/전사 · 고블린`, `전사 · 구울`, `좀비`, `회색/평원/어둠갈기/검은 · 늑대`) 및 0.3 사망 시 `· 격파` 미표시 반영. CI 184개 스위트(1,290/1,290 PASS) + `stage-edition-pages.mjs` 통과. (후속: 고용량 모델 2종 `inn-sign.glb`/`vivian.glb` 실색상 비교 검수본 제작 후 승인 시에만 적용.)

> **2026-12-09 15:55 S23 1차 검수 수정 + CI 배포 파이프라인 정상화 (Neon):** `ed27f220`~`ce9d2598` 구간에서 GitHub Actions Step 8 실패 2건(`village-occlusion-query-draws`, `v03-weapon-durability-strikes`)으로 미배포 상태였던 파이프라인을 수정하고, S23 실기기 검수 1차 수정 전항(프롤로그 상단 검정 띠 제거, Lv 1~4 중·소형 오브젝트 그림자 18m 복구, 우두머리 늑대 `특수 퀘스트` 표기+진홍색 수령/완료 대형 배너, 튜토리얼 늑대 정지 `'stand'` 주시·마차 뒤쪽 즉시 구르기, 0.3 `#frame-diagnostics` 하단 중앙 비겹침, 대평원 R6 `territoryEngaged` 전투 태세·귀환 경계 및 챕터 몬스터 6종 4m+ 사후 애니메이션 머리 주시 유지)을 반영. 신규 `v03-s23-review-fixes.test.js` CI 편입.

> **2026-12-09 7차 종합 폴리싱 완료·배포 (배치 7-1~7-7 무승인·아키텍처 전항 완료, Neon):** `Docs/Reports/2026-12-09/MOONFOREST_0.3_7차_종합_검수_및_폴리싱_계획서.html` 기반 7개 배치 순차 배포 완료. (시각 변화/비교 검수본 필요 4건 — 타이틀 `TITLE_FOE` 선표시, 마을 `discard` Early-Z 분리, `inn-sign.glb`/`vivian.glb` 감량, 종별 신규 SFX HTML 비교본 — 및 원본 리소스 재인코딩은 사용자 별도 승인 대기.)
> - **배치 7-7 완료·배포**: `cave-debris-worker` 2.35 MB 이중 번들 완전 제거(`2,349.34→1.25 kB`, `v03/cave-debris-core.js`), `gltf-loader-minimal.js`로 실제 사용 glTF 확장 7종+표준 4종만 등록(`babylon-game` `2,719.44→2,167.76 kB`, −551.68 kB / `babylon-flowgraph` 105.68 kB 제거), 0.3 비-초기 11개 모듈 동적 `import()` 분리(`game-core` `1,957.58→1,812.98 kB`, −144.60 kB; 전체 청크 `277→212`, 배포 파일 `1,903→1,838`, 용량 `501.61→498.58 MB`, 7-5+7-7 누적 −10.84 MB / −132파일), 64 KB 이상 외부 content-addressed 텍스처 `_buffer` 해제 + WebGL Context Lost `onRebuildCallback` 복구 등록(`texture-memory.js`, `map-container.js`, `village-texture-streaming.js`, `main.js`), 핵심 `v03`·배치 7-4~7-7 테스트 13종 `.github/workflows/pages.yml` CI 편입. 검증: 24개 스위트 191/191 PASS + `build-moonforest-edition.mjs` 통과. 실기기 RAM·로딩·Context Lost 검수 전.
> - **배치 7-6 완료·배포**: 설정/가방 네이티브 `<select>` 공용 커스텀 피커(`v03/custom-picker.js`, 2~3개 세그먼트 토글·4개 이상 44px 드롭다운), 터치 장비 카드 교체 버튼+2탭 확장·품질 테두리·`+N` 배지·시맨틱 증감색·가방 스크롤/포커스 복원, 패시브 스킬 다음 등급 미리보기+비활성 사유, 타이틀 `:focus-visible`·패널 Tab 트랩·확인 모달 취소 우선 포커스·대화 선택지 실포커스 이동, 0개 물약 슬롯 비활성·세이프에어리어 보강, `moonforest-0.3.html` `#viewport` `aria-label` 갱신. 검증: 신규 `v03-batch76` 포함 12개 스위트 132/132 PASS + `build-moonforest-edition.mjs` 통과. 실기기 터치·키보드 검수 전.
> - **배치 7-5 완료·배포**: 데드 매니페스트 3종·outskirts >2048·4K `village-approach` 배포 제외(원본 무삭제, 배포 −67파일 / −7.82 MB, 번들 251→234개), 0.3 전 맵 LOD 역전 런타임 보정 및 프레임 가드 Lv 4~6 `detailRange` 45/40/35m, 내부선 OFF 조기 반환·외곽선 비-동굴 셰이더 분기 제거 및 `suspended` 조기 반환·차폐 `anyOccluded` 스킵·`asset.cover` 한정 `TreeCoverage`·`village-toon` `length()` 1회화·0.3 미사용 DOM/투사체 가드, `BossModelLibrary` `borrow/unborrow` 및 비-대평원 유휴 알파 늑대 안전 해제·공유 파생 재질 누수 수정·iOS 디코드 캐시 `8+8 MiB`. 검증: 신규 `v03-batch75` 포함 15개 스위트 97/97 PASS + `build-moonforest-edition.mjs` 통과. 실기기 FPS·메모리 검수 전.
> - **배치 7-4 완료·배포**: 저스트 가드 `'parry'`+1.3초 배너+반격 글로우·재도전 잔류 상태 초기화·엘레나 엔딩 카메라 벽 클램프·방어전 킥 보정, 호브고블린 보스 돌진 판정·승마 돌진 쿨타임 베일·낙마 승인음·25m 초과 쓰러진 말 재호출, 대평원 숲 환경음/발소리·`setScore` 매니페스트 보류·`AudioBeds` `duckGain` 분리·말발굽 저속 보간/페이드 정지, 무기/방패/갑옷 저내구·파손 알림·`+N 착용` 역교체 방지·보물상자 등급음/터치 버튼 연동·동굴 권양기 연출/12초 재안내·길잡이 맥동·마을 동물 시선 반응. 검증: 신규 `v03-batch74` 포함 17개 스위트 120/120 PASS + `build-moonforest-edition.mjs` 통과. 실기기 검수 전.
> - **배치 7-3 완료·배포**: 3슬롯 만석 시 2단계 확인 슬롯 삭제 후 `.mfsave` 복원 지원, S08 `alpha-wolf-fang` 판매 방지·선제작 자동 보고·구 세이브 보정, 1장 리플레이 `exitReplay` 탈출·완주 복귀·서비스 NPC 직접 메뉴 완료 자동 보고, `slots:v1` 손상 자동 복구·`QuotaExceededError` 1회 토스트·방어전 입금 확인 후 영수증·`quests.js` 버전 가드, 5개 언어 군타/발탄/밀로나/제나/쇳조각/할리파 통일 및 결투 모드 5개국어+IME `KeyR`. 검증: 11개 테스트 스위트 122/122 PASS + `build-moonforest-edition.mjs` 통과. 실기기 검수 전.
> - **배치 7-2 완료·배포**: `boss.text` 4개 언어 1줄 폭 단축, `.v03-quest-tracking` 12/13px·`play-hud` 동기 레이아웃 리드 제거, 대장간 커스텀 피커 44px·Escape/바깥클릭/키보드/포커스복원·착용/파손 배지·완료 부족 사유·헤더 정렬, 전 모달/전투버튼/미니맵 세이프에어리어·모바일 가로 타이틀 스크롤·`.v03-title-notice`/`.v03-tip` 오프셋·`.mf-pickup-wear` 44px, 큰 글씨 `.mf-a11y-fixed`·누락 HUD 추가·`reduced-motion` WAAPI/플래시 차단. 검증: UI/접근성/대장간/번역/모듈그래프 11개 스위트 96/96 PASS + `build-moonforest-edition.mjs` 통과. 실기기(S23/iPhone) 검수 전.
> - **배치 7-1 완료·배포**: 동굴 철창 파괴 후 투명벽 제거·2장 재잠김 방지·PC `E`키 권양기/마차 밀기 복구, 롤백된 무음 전조음 4종 기존 승인음 폴백+챕터 몬스터 6종 전조 추가, 엘레나 `residentPhase` 잔류 차단, 결투 모드 저스트 가드 활성화 및 시작/재개 실패 무한 루프 차단, `stale-build.js` `moonforestV3-*.js` 인식, 미니맵 빠른 이동 스토리/컷씬 봉쇄·거처 숨김·5개 언어 번역, 튜토리얼 선회피/방어 판정 보완. 검증: `minimap-travel`·`v03-cave-gate`·`v03-stale-build`·`v03-duel-mode`·`v03-elena-fight`·`v03-i18n`·`adaptive-performance`·`runtime-module-graph` 67/67 PASS + `build-moonforest-edition.mjs` 통과. 실기기(S23/iPhone) 검수 전.

> **2026-12-09 6차 폴리싱 + 대장간 UX/2K 6개 기능 단위(A~F) 순차 배포 완료 (Neon):** `Docs/Reports/2026-12-09/MOONFOREST_0.3_6차_실기기검수_및_폴리싱_보고서.html` 및 사용자 10:55 지시 전항 반영.
> - **단위 F 완료·배포**: 해시 JS 청크 전용 SW 캐시 우선(`resource-cache-0.3-r3.js`, `r1`/`r2` 호환 보존, 최대 400개 자동 정리) + `styles.css:1` 동기 Google Fonts `@import` 제거 및 HTML 비동기 로드. 검증: `v03-module-recovery`·`resource-cache-shell`·`source-provenance`·`release-deployment`·`edition-png-pruning`·`runtime-module-graph` 29/29 PASS, `build-moonforest-edition.mjs` 통과(`r1`/`r2`/`r3`/`smith2k` 포함 확인). 실기기(iPhone 재방문 304 제거·폰트 로딩 단축) 미검증.
> - **단위 E 완료·배포**: 0.3 맵 이동 시 시야 내 예산 허용 2048 텍스처가 도착 그림 뒤에서 완료되도록 최대 3초 대기(`highTextureArrivalSettling`, `?arrivaltextures=0`), 대화창 `play`/`choose` 열기 시간 `dialogueOpenMs` 및 `metadata.dialogueOpen` 계측 추가. 검증: `village-texture-pacing`·`village-texture-demand-cache`·`v03-dialogue-menu`·`v03-dialogue-portrait-swap`·`runtime-module-graph` 45/45 PASS, `build-moonforest-edition.mjs` 통과. 실기기(iPhone 마을 도착 직후 끊김 감소·대화 열기 수치) 미검증.
> - **단위 D 완료·배포**: PWA 설정 > 성능 진단 내 `성능 측정 실행` 버튼(`#v03-bench-run`, 5개 언어) 및 항목별 끄기 스윕(MSAA 4×→2×→1×·선명화·그림자·외곽선, `try/finally` 원복, 측정 중 `staged` 가드 중지). 검증: `v03-bench`·`v03-i18n`·`v03-i18n-runtime-labels`·`v03-load-diagnostics`·`village-outline-batch`·`village-outline-render`·`runtime-module-graph` 전수 PASS, `build-moonforest-edition.mjs` 통과. 실기기(iPhone PWA 마을 스윕 실행) 미검증.
> - **단위 C 완료·배포**: 프레임 가드 영구 Lv 6 고착 해소 — 컷씬·대화(`staged`) 및 1Hz `drawCpu` 훅(`skipSample`) 제외, 비상 복귀 기준 `1.2×` 교정, `no-gain` Lv 4 복원(60초 쿨다운), 지도별 단계 기억(`enter(mapId)`, `?guardmap=0`). 검증: `adaptive-performance`·`adaptive-performance-s23`·`v03-adaptive-shadow-warmup`·`v03-shadow-preservation`·`runtime-module-graph` 34/34 PASS, `build-moonforest-edition.mjs` 통과. 실기기(iPhone 마을 그림자 유지·대평원 비상 복귀) 미검증.
> - **단위 B 완료·배포**: iOS PWA 콜드 기동 `334px`(-59pt) `shortLandscape` 감지·초기 지연 재프로브(`game-viewport.js`), 캐시 1~2배치 콜드 지터 조기 폴백 방지 + `WeakMap(cacheStorage)` 120초 고정 TTL 세션 공유(`resource-downloads.js`·`next-map-prefetch.js`). 검증: `v03-game-viewport`·`viewport-resize`·`resource-downloads`·`v03-next-map-prefetch` PASS, `build-moonforest-edition.mjs` 통과. 실기기(iPhone 콜드 기동 393px & 재방문 캐시 프로브) 미검증.
> - **단위 A 완료·배포**: 대장장이 4K→2K 무손실 밉 트림(`cbcca517...ktx2`, 원본 무삭제), 대장간 2열 행 겹침·제작 작업대 레이아웃/3D 모루 밸런스/정보 카드 복원·작업대 커스텀 장비 피커 교체. 검증: `v03-smith-texture`·`v03-forge-view`·`v03-shop-cart`·`v03-town-economy`·`v03-ui-tone`·`v03-i18n`·`v03-weapon-durability-strikes`·`runtime-module-graph`·`source-provenance`·`edition-png-pruning` PASS 및 `build-moonforest-edition.mjs` 통과(새 2K 포함, 옛 4K 제외). 실기기(iPhone/S23) 대장간 화면·화질 검수 전.

> **2026-12-04 인계:** 폴리싱·최적화·전투 손맛 1차 구현 전체 변경사항과 검증 결과, 사용자 확정 아트 방향("다크 판타지 서사 + 귀여운 매력 유지")은 `Docs/0.3/CHECKLIST-2026-12-04-POLISH-OPT.md`를 확인한다.
> **2026-12-02 인계:** 새 세션은 `Docs/0.3/HANDOFF-2026-12-02-OPUS-TO-FABLE.md`부터 읽는다. 페이블이 맡을 작업 5건, 0038 배포 판단, 매 프레임 할당 수정 진행 상황, 오늘 체크리스트 링크가 있다.

## 2026-12-09 · 아이폰 검수 보고서와 주민 세 명 고침 (Fable 5.2)

- 아이폰 14 프로 검수 보고서(HTML): https://claude.ai/artifact/M8peW95dJhUyTbQT6DGN8E . 작업 순서는 기능 단위 6개(프레임 가드 / bench 실행 버튼 / 마을 도착 끊김 / 대장장이 2048 / 재방문 로딩 / 큰 작업 검토안), 아직 착수하지 않았고 사용자 결정 5건이 보고서 끝에 있다. 요약은 프로젝트 문서 `MoonForest-아이폰14프로-검수-2026-12-08.md`.
- 밀로나·할리파·제나: 팔 드는 몸짓 제거, 몸짓 한 번만, 머리 전체를 머리뼈에 다시 묶은 모델 r2(CHANGELOG 12-09). 배포 `01cec70e`, 마을에서 서 있는 모습은 화면으로 확인. 대화 중 몸짓은 미확인.
- 사용자가 남긴 것: 두세 번째 화면에서 할머니 앞인데 말 걸기 대상이 발탄으로 뜬다(두 사람이 2.5m 거리). 원인 미확인.
- 물약 조제 방식은 논의만 했다(레시피를 알려 주지 않는 추리형 + 젓기 제안). 결정·구현 없음.

## 2026-12-08 19시 50분 · 저녁 요청 묶음 (Opus 5.5, 배포 6498257 이후)

- 16개 요청과 그 뒤 요청은 모두 반영·배포했다(마지막 배포 6498257: 첫 장면의 졸음·기상·마차와 함께 기울기·마차 안에서 굴러 나오기, 연출 늑대 걸음 속도, 드롭 흩어짐). 내용은 CHANGELOG 12-08 항목.
- 마녀 동굴 서쪽 철창(`src/v03/cave-gate.js`): 서쪽 길(입구→피난처) 굽이(-34.85, 32)를 동굴의 철제 격자 문짝 두 장으로 막고, 피난처 쪽 권양기(E)로 연다. 연 기록은 저장 키 `<기록>:cave-gate`. 엘레나를 쓰러뜨리면 항상 열림. 모델은 맵이 올린 원본을 인스턴스로 쓰고, 원본이 아직 없으면 `placeholder-actor.js`의 `cave-gate-leaf`·`cave-winch`. 길찾기로 잰 입구→피난처 29m → 72m(입구→보스는 129m → 131m로 거의 같음). 화면 확인 전.
- 그 뒤 배포: 마차 안쪽 얼룩(`covered-wagon-seat-v2.glb`, 천막 아랫단 조각 269면을 나무 조각에 다시 매핑, 3ef9df3), 착용 검·방패 외곽선의 품질 색(3cf39b4).
- 화면으로 확인 못 한 것: 첫 장면의 기울기·구르기, 동굴 철창의 위치·열림 각도, 마차 v2, 품질 외곽선 색.

## 2026-12-08 16시 · 사용자 16개 요청 중 A·B 묶음 (Opus 5.5, warrior만 · 미배포)

- **다른 창을 선택하면 게임·음악 전체가 멈춤(2, 사용자 정정 16:47)**: 창이 가려지면 브라우저가 페이지를 숨김 처리하고, 게임은 `document.hidden`이면 일시정지·음악 정지·오디오 감시(`audio-liveness.js`)가 소리를 끊었다. 0.3 PC(터치가 아닌 기기)에서는 숨겨져도 멈추지 않는다: 숨김 동안 애니메이션 프레임이 오지 않으므로 같은 프레임을 50ms 타이머로 돌리고(`frame-loop.js` `setBackground`, dt 상한 0.1초), 음악은 계속(감시가 굶기는 대신 박동). 다시 보이면 엔진 루프로 돌아가고 타이머는 멈춤. 폰·태블릿은 기존대로 숨기면 정지(발열·배터리). 창을 가린 동안 적이 공격하면 맞는다(의도).
- 커서가 게임 밖으로 나가면 멈춤(2, 첫 해석): 실제로는 마우스가 게임 영역을 벗어나는 순간 `input.js`가 눌린 키까지 전부 풀었다. 이제 포인터가 쥐던 것(마우스 버튼·마우스 차지 공격·터치 스틱·카메라 드래그·캡처)만 풀고 키보드는 유지(`leaveGame`). 창 포커스를 잃을 때(blur·pagehide·hidden)는 그대로 전부 해제.
- 마차 세우기 빛무리(3): 밀기를 기다리는 동안 길잡이 빛이 마부 대신 미는 자리(`lift.spot`)로 가고, 도착하면 주인공 곁을 돈다(`story.js` guideTarget).
- 마부 대화 동작(4): 마부 모델(coachman.glb)에 `Listening_Gesture`가 없어 대화 동작이 `Talk_with_Hands_Open` 하나만 반복됐다. 없는 클립은 건너뛰고(`cast-models.js` nextTalk), 마부는 `Stand_and_Chat`과 번갈아.
- 이야기(5·6·8·9·10·11·12·13): 표시 이름 여관 주인→밀로나(리카의 친구, 반말로 전부 교체, 마부·제프리가 친구라서 먼저 들르라고 함), 약초사→제나, 할머니→할리파, 양아버지→발탄(밀로나·발탄 대사에 데려다 키웠다는 말), 나→리카. 화자 키(`who`)는 원화 매핑 때문에 그대로이고 `locales/*.js` `story.speakers`(한국어 포함)로 표시. 삼 년→오 년(모든 대사). 발탄의 "들은 말을 옮기면 너만 헷갈린다"→그 자리에 있던 사람들한테 직접 듣는 게 낫다. 요아힘 묘사는 목검·매듭 대신 실력(대련 세 판에 한 판, 수비대 열둘 조련, 고블린 스무 마리 밤에 다친 사람 없이 문을 지킴). 퀘스트 단계 문구의 이름도 교체. 5개 언어 동시.
- 남은 것(C 묶음, 검토안 보냄): 7·14 조제/제작 퀘스트 이어지기, 1 장비 비교 착용 버튼, 15 대장장이 UX, 16 군타·명검 퀘스트.

## 2026-12-08 15시 · 5차 기능 단위 2 — 동굴 이탈 시 엘레나 해제 · 캐시 2중 병목 · 셰이더 판독 (Opus 5.5)

- **2-A 엘레나 해제**(`boss-battle.js` `releaseCaveBossModels`, `boss-models.js` `release()`): 0.3에서 동굴을 떠나는 맵 전환의 release 단계(world.cave가 아직 동굴)에 엘레나 1·2페이즈의 풀 복제본을 먼저 모두 해제하고 원본(4K 텍스처·16384×5 모프 저장소, 보고서 기준 약 49 MiB)을 푼다. 라이브러리는 살아 있어 재입장 때 캐시에서 다시 읽고 `residentForPhase`가 새 개체를 만든다. 활성·로딩·준비 중이거나 해제할 수 없는 복제본이 있는 페이즈는 통째로 유지. 엘레나 팔(`elena-limbs.js`)은 빌린 텍스처의 원본이 풀리면 `stale`이 되고 `elena-fight.js`가 새로 만든다. 성능 기록 `bosses.caveBossRelease`.
  - 알파 늑대(21.3 MiB)는 해제하지 않음: 0.3에서 타이틀·매복이 같은 라이브러리를 빌려 쓰고(`shareModelKinds`), 빌려 간 복제본 수를 세는 장치가 없다. 0.3 일반 풀 꼬리 정리(`trimDormantEncounterPools`)도 켜지 않음.
- **2-B 캐시**(`resource-downloads.js`, `startup-resources.js`): (1) 전체 `cache.keys()` 뒤 캐시가 1.5배 넘게 커졌거나 목록 시간이 max(250ms, 이전×1.5)를 넘으면 학습된 `slowPlanSize`를 버림(`cacheSlowPlanResets`). (2) 0.3 본 다운로더는 120초 안에 캐시에서 확인했거나 직접 쓴 파일을 다시 `match`하지 않음(`verifiedTtlMs`, `cacheVerifiedReuse`). 실제 모델·텍스처 읽기는 기존 캐시/네트워크 경로 그대로, 120초 뒤에는 다시 확인. 보고서의 프로브 시간 하한 조정은 하지 않음.
- **2-C 셰이더(코드 변경 없음, 기록 판독)**: 12-08 기록 4개의 `context.covered`로 보면 ① 동굴 구울 무기·output_unwrapped·guide-core는 양 기기 모두 로딩 덮개 아래에서 컴파일(플레이 중 아님). ② 마녀 2페이즈 셰이더는 변신 순간이 아니라 동굴 도착 직후 배경 준비(`mourningWarmJob`)로 S23 약 3초·아이폰 약 20초에 걸쳐 50~160ms 프레임(보고서의 281ms 프레임은 기록에 없음, 최대 159ms). ③ 오프닝 마차 17~56ms, 145ms는 마부 NPC(`tripo_node_a8347c6d`). ④ 상자 표식 S23 87ms 1회. 근거가 약해 이번에는 바꾸지 않음.
- 확인: 새 테스트(`boss-cave-release.test.js` 3개, `resource-downloads.test.js` 2개). 실기기·누수 왕복 검사(`leak-probe`)는 이 작업공간에 원본 자산이 없어 미실행. 다음 아이폰 15분 기록에서 동굴→마을 뒤 텍스처 MiB·`caveBossRelease`·`cacheSlowPlanResets`·`cacheVerifiedReuse`를 본다.

## 2026-12-08 14시 · 5차 기능 단위 1 — iOS 홈 화면 앱 화면 밀림·터치 어긋남 (Opus 5.5)

- 증상(5차 보고서, 아이폰 14 프로 PWA): 메시지 응답 후 복귀하면 화면이 ~59pt 아래로 밀리고, 세로→가로 회전 뒤 그림은 돌아와도 터치는 59pt 아래에 남음.
- 바뀐 것(iOS 홈 화면 앱에서만, 브라우저·안드로이드·PC 무변경): `game-viewport.js`가 `v03-ios-standalone` 클래스를 붙이고, 복귀·회전·visualViewport 변화 때 0/120/350/700ms에 (1) 남은 문서 스크롤을 0으로 (2) `--v03-vh`에 실제 보이는 높이 기록 (3) 밀려 있었거나 복귀·회전이면 viewport 태그를 같은 값의 다른 표기(`maximum-scale=1.0`)로 바꿨다가 다음 프레임에 되돌려 WebKit이 터치 좌표를 다시 계산하게 함. `game-viewport.css`는 그 클래스에서 `--v03-vh` 높이와 body `position:fixed`. `viewport-resize.js`는 `v03:viewport-realign`에서 다시 재고(크기가 같으면 레이아웃만, GPU 재할당 없음), 성능 기록에 `visualViewportOffsetTop/PageTop/Height`·`windowScrollY`·`standalone`.
- 보고서와 다른 점: 같은 크기에서 `engine.resize(true)`를 강제하지 않음(기존 계약 테스트가 같은 크기 GPU 재할당·입력 취소를 금지; 터치 어긋남은 DOM 좌표 문제라 캔버스 재할당과 무관).
- 확인: 새 테스트 3개(복귀·회전 재정렬, 비-iOS 무간섭, 진단 필드). 실기기 미확인 — 다음 아이폰 기록의 `visualViewportOffsetTop`·`windowScrollY`가 0인지 본다.

## 2026-12-08 새벽 3 · S23·아이폰 14 프로 R4 실측 전면 복구 (그림자 재설계 · 비상 2× MSAA · Context Lost 3대 결함 · 말 아이콘/그림자 · 마부 M06 시점 변경) (Neon)

**이번 배포본(2026-12-08 03:15, 사용자 S23 4장·JSON + 아이폰 14 프로 로드/성능 JSON 검수 피드백 및 "작업 기능 단위로 끝나면 배포" 지시 반영).**
- **R4 실측 핵심 확인(`a83df202`, S23 `16-25-24` + 아이폰 14 프로 `16-34-18`·`16-42-47`)**:
  - **아이폰 14 프로 로딩 대폭 단축 입증**: `29,244 → 20,633 ms (−29.4%, −8.6초)`, 재방문 맵 이동 `1.99~3.76초`, `cacheKeyLists: 0`.
  - **Lv 1~4 실시간 그림자 최적화 효과 확인**: 아이폰 대평원 Lv 1 `52.6 → 56.6 fps (+4.0)`, Lv 4 `46.9 → 48.5 fps (+1.6)`.
  - **`048436fe` Lv 6 역행 및 시각 결함 원인 규명**: Lv 6에서 `shadows: true` + `shadowStaticOnly: true`를 강제 유지해 80~100만 삼각형 9-tap PCF 셰이더 + 섀도우맵 FBO 비용이 그대로 돌면서 개별 메시 `actor-contact-shadows` 10~20개 + 상시 바닥 타원 얼룩(`baked-ground-shadow`)이 겹쳐 아이폰 대평원 Lv 6 `35.0 → 25.9 fps (−9.1)`, 마을 Lv 6 `27.4 → 22.9 fps (−4.5)`, S23 마을 동일 발열 `46.2 → 39.7 fps (−6.5)`로 역행. `riding-horse.js`가 `.root`를 미노출해 말 그림자 실종. S23 WebGL Context Lost(`t=467.6→474.8s`) 직후 오프스크린 미니맵 캔버스·`DynamicTexture`(퀘스트 마크/길잡이 빛)·죽은 GL VAO(`village-instancing`/`static-shadow-cache`)가 재초기화되지 않아 투명화·폴리곤 깨짐 동시 발생.
- **기능 단위 1 반영 내역**:
  1. **그림자 전면 재설계 + 비상 2× MSAA(`village-toon.js`·`village-ground.js`·`village-streamed-environment.js`·`v03/destruction-world.js`·`scene-lighting.js`·`village-visibility.js`·`actor-contact-shadows.js`·`adaptive-performance.js`·`main.js`, `baked-ground-shadow.js` 삭제)**:
     - 상시 바닥 타원 얼룩(`baked-ground-shadow`) 완전 제거, 0.3 모바일 기본 프러스텀 `48 → 56m`(데스크톱 `64m`)·정적 스텝 `4m → 3m`·캐스터 예산 `26m/34`로 깨끗한 원본 실시간 그림자 복원.
     - `actor-contact-shadows.js`를 단일 `Mesh` + `ThinInstance`(최대 72개 = **단 1 Draw Call**, 할당 0)로 재작성: Lv 0~5 실시간 그림자 ON일 때는 완전 OFF(0 draw calls), Lv 6(`shadows: false`, `contactShadows: true`)에서만 플레이어·말(`horse.root`)·몬스터·NPC·주변 28m 주요 풍경을 단 1 draw call로 접지.
     - 지속 발열 비상단계 Lv 5~6에서 `phoneSharpen.samples`를 `4× → 2× MSAA`로 자동 절감(`character-interior-ink.js`가 자동 동기화, 평시 Lv 0~4는 4× 유지).
  2. **WebGL Context Lost 3대 결함 완전 복구(`v03/quest-markers.js`·`v03/guide-wisp.js`·`dot-minimap.js`·`village-instancing.js`·`static-shadow-cache.js`·`main.js`)**:
     - `onContextRestoredObservable`에서 퀘스트 마크(`unfreeze → drawGlyph → update → freeze`)·길잡이 빛(`drawGlow`) 재그리기, `DotMinimap.invalidate(world, {all:true})` 전 맵 오프스크린 2D 캔버스 재베이크, `village-instancing`·`static-shadow-cache` 죽은 VAO 딕셔너리 초기화 및 `ThinInstance` 버퍼 재업로드.
  3. **말 그림자 & 말 아이콘/탑승 버튼 복구(`v03/riding-horse.js`·`v03/riding-horse.css`·`main.js`)**:
     - `riding-horse.js`에 `root` getter 노출, `menu-press-ride-1x4.png`·`combat-press-ride-2x4.png` 사전 `Image` 디코드 워밍업 + 로드 실패 시 `fetch(..., {cache:'reload'})` → `blob:` fallback + Context Restored 재워밍업, `createRidingHorse()` 직후 `world.hudRaster?.refresh()` 동기 호출, `riding-horse.css` `background-repeat: no-repeat` 명시.
  4. **마부 우두머리 늑대 퀘스트(`M06`) 시점 변경(`v03/quests.js`·`v03/errands.js`·`v03/story.js`·`v03/data/chapter1.js`·`v03/locales/{en,ja,vi,zh}.js`·`src/generated/*`)**:
     - `quests.hasReached(questId, stepId)` 및 `errands.afterStep: 'M04/bear'` 추가 → 제프리에게 곰 퀘스트를 받아 `M04/bear`로 넘어가는 즉시 대평원 입구 마부가 `M06`(붉은 `?`)을 제공. 5개 언어 `driver-alpha` 첫 문장을 곰 처치 전/후 모두 자연스럽게 수정.
- **검증**: `adaptive-performance`·`v03-shadow-preservation`(6/6, 1-DC ThinInstance·말 그림자·Context Restored 포함)·`v03-chapter-flow-1127`(M04/ask 미제공 → M04/bear 즉시 제공)·`v03-quest-migration`·`v03-errands`·`v03-ui-tone`·`v03-riding-horse`·`v03-guide-wisp`·`village-context-restore`·`v03-i18n`·`runtime-module-graph`·`fixed-layouts`·`edition-png-pruning`·`release-deployment`·`source-provenance` 전수 PASS, `build-moonforest-edition.mjs` 통과(`runtimeGraph` 순환/TLA 0건, `game-core`·`riding-horse` Node 실평가 PASS).
- **미확인**: 실제 갤럭시 S23·아이폰 14 프로 화면에서의 그림자 선명도·말 그림자·말/탑승 버튼 아이콘 표시·Context Lost 복구·마을/대평원 FPS 개선폭 및 제프리→마부 동선 체감.

## 2026-12-08 새벽 2 · `7dfed501` Top-Level `await` 데드락(로고 후 검은 화면) 긴급 복구 및 영구 TLA 가드 추가 (Neon)

- **원인(전 기기·전 브라우저 로고 이후 검은 화면 영구 멈춤)**: `7dfed501`에서 `game-core` 그룹이 `src/main.js`까지 흡수하면서, 최상위 `await import('./v03/boot.js')`를 가진 `game-core`를 `v03` 청크가 역으로 정적 `import`하게 되어 ECMAScript Top-Level `await` 데드락이 발생(오류 미발생·`__moonforestStartup.entered()` 완료 상태라 오류 카드도 뜨지 않고 검은 화면 고정).
- **수정**:
  1. `scripts/build-moonforest-edition.mjs`: `game-core`에서 `src/main.js`를 제외하고 `includeDependenciesRecursively:true`를 유지 → `moonforestV3`(`130.7 kB`, `main.js` 단독) → `game-core`(`1,897.7 kB`, 순수 동기 의존성) → `babylon-game` 단방향 그래프 복원(`importersOfMain: []`, `v03ImportsMain: false`, `v03ImportsGameCore: true`, 부팅 총 JS **24개** 유지).
  2. `scripts/runtime-module-graph.mjs`·`tests/runtime-module-graph.test.js`: `src/main.js`가 들어 있는 최상위 `await` 엔트리 청크를 번들의 어떤 다른 청크라도 정적 `import`하면 빌드를 즉시 실패시키는 영구 TLA 데드락 가드 추가.
- **검증**: 실제 프로덕션 빌드 산출물 `game-core` + `v03`(`setupV03`) + `game-viewport` Node 실평가 통과(0 오류·0 데드락), 0.3·0.1+스튜디오 2종 빌드 모두 새 TLA 가드 포함 `verifyRuntimeModuleGraph` PASS, 계약 테스트 16/16 PASS. (실기기 재접속 검수 필요.)

## 2026-12-08 새벽 · 그림자 보존·상시 경량화 1~4차 통합 구현 (Neon)

**이번 배포본(2026-12-08 00:05, 사용자 "그림자는 최대한 살리면서 성능 유지 — 1~4 전부 상시 적용" 지시 반영).**
- **전 기기 · Lv 0부터 상시 적용(화질 손해 0 / 오히려 화질↑ + 무조건 성능↑)**:
  1. **플레이어 불필요 외곽선 4.3만 정점 그림자 제외(`main.js`·`scene-lighting.js`)**: 0.3에서 `leanPlayerShadows`(`castsPlayerShadow`)를 기본 ON(`?actorshadow=full`로 비교 가능)으로 전환하고, `isOutlineCaster`가 병합 외곽선(`_Outline + 4`, `Outline` 재질)까지 차단해 매 프레임 41k+ 외곽선 정점이 그림자 패스에 그려지던 낭비 제거.
  2. **4차 정적 건물·나무·탑·랜드마크 바닥 그림자 베이크(`baked-ground-shadow.js` 신규·`village-toon.js`·`village-ground.js`·`village-streamed-environment.js`·`v03/destruction-world.js`)**: 야외 맵 진입 시 로딩 덮개 뒤 1회(`~6 ms`, 512×512 단일 채널 Luminance `RawTexture` 256 KB VRAM, 드로우콜 0개 추가)로 실제 배치물 월드 경계와 태양 벡터 기준 바닥 그림자를 굽고 `VillageGroundShade`에서 `min(villageGroundShadow, mfBakedVis)`로 결합(이중 어두워짐 0%, 파괴 시 `clearRect`로 즉시 지움, 맵 이탈 시 완전 해제).
  3. **3차 정적 그림자 캐시 이동 스텝 `2m → 4m`(`scene-lighting.js`)**: 텍셀 정합(떨림 0)을 그대로 유지하면서 달리기·기마 중 정적 캐시 재렌더 빈도를 절반 절감.
  4. **2차 0.3 기본 그림자 박스 `48m(모바일) / 64m(PC)` 상시 축소 + 캐스터 예산 `28/56`(`scene-lighting.js`·`village-shadow-policy.js`·`village-visibility.js`)**: 바깥을 4차 베이크 그림자가 이어받아 원거리 끊김 없이 모바일 근거리 그림자 해상도 **+33% 선명화** + 시전자 부하 즉시 감소(0.1/0.2 64m/80m 계약 보존).
  5. **1차 전 액터 초경량 접지 그림자(`actor-contact-shadows.js` 신규·`v03/story.js`·`main.js`)**: 공유 2삼각형 쿼드 + 단일 셰이더(텍스처 0, 로딩 덮개 뒤 사전 컴파일, `CAVE_FOG_GLSL`, 최대 48풀, 할당 0)로 실시간 그림자 범위 바깥의 몬스터·NPC·말을 항상 바닥에 접지(범위 안쪽 실시간 그림자 구간은 자동 숨김 → 이중 겹침 0).
- **부하 시 그림자 절대 보존 사다리(`adaptive-performance.js`·`main.js`)**:
  - **Lv 6 `shadows: false` 완전 폐지**: 모든 레벨(`Lv 0..6`)이 `shadows: true`를 유지하며, 부하 시 근거리 박스(`48→46→44→42→40→38m`)·소품 우선 제외(`majorOnly`, Lv 2+)·갱신 주기(`1→2→3→4`)를 단계 적용하고, 최후 Lv 6에서도 `shadowStaticOnly: true`로 정적/베이크 풍경 그림자 + 전원 접지 그림자를 끝까지 유지(섀도우 OFF 전환 셰이더 재컴파일 멈춤도 동시 해소).
- **검증**: 신규 [v03-shadow-preservation.test.js](ArcherPreview/tests/v03-shadow-preservation.test.js) 포함 그림자·지형·파괴·모듈 그래프 20개 스위트(신규·핵심 94 PASS) + `v03-polish-telegraph-loot`·`shader-birth-watch`·`quality-restore-settings`·`v03-shell`·`v03-opening-cast`·`village-outline-render` PASS, 0.3·0.1+스튜디오 2종 프로덕션 빌드 순환 가드 포함 `verifyRuntimeModuleGraph` PASS, `leak-probe.mjs 2` 4회 왕복 `still alive 0` · `liveRetained 73,134 B` 고정.
- **미확인**: 실제 아이폰 14 프로·갤럭시 S23·PC 화면에서의 베이크 바닥 그림자 자연스러움·근거리 48m 선명도·Lv 6 접지 그림자 전환 체감 및 FPS 개선폭.

## 2026-12-07 밤 4 · `68fe9a8f` 부팅 크래시(`Ae.resources` 순환 청크) 긴급 복구 및 영구 순환 가드 추가 (Neon)

- **원인(아이폰 `68fe9a8f` 실기기 캡처 재현)**: `build-moonforest-edition.mjs`의 `game-core` 그룹이 `includeDependenciesRecursively:false` + `\.js$` 필터로 묶이면서 `portraits.json`(`Ae`)이 `moonforestV3`에 남고 `portraits.js`가 `game-core`로 들어가 `moonforestV3 ↔ game-core` 2-청크 정적 순환이 발생 → 모듈 평가 시점 `Ae.resources`가 `undefined`로 크래시.
- **수정**:
  1. `scripts/build-moonforest-edition.mjs`: `game-core`를 `includeDependenciesRecursively:true`로 변경하고 `\0` 가상 모듈·`node_modules`·`.html`/`.css`·`v03/game-viewport.js`만 제외 → `moonforestV3 ↔ game-core` 순환 **0건**, `moonforestV3` 초기 JS가 **11개 → 5개**(부팅 총 JS **24개**), `moonforestShell`은 `1.1 kB`(2파일) 그대로 유지.
  2. `scripts/runtime-module-graph.mjs`·`tests/runtime-module-graph.test.js`: Tarjan SCC 기반 **정적 청크 순환 import 검사**를 `verifyRuntimeModuleGraph`에 영구 추가해 향후 어떤 번들 설정 변경도 순환 청크가 있으면 빌드 단계에서 즉시 차단.
- **검증**: 0.3·0.1+스튜디오 2종 빌드 모두 새 순환 가드 포함 `verifyRuntimeModuleGraph` PASS(순환 0건), Node 스모크 평가에서 `game-core` 최상위 초기화 통과, `runtime-module-graph`·`release-deployment`·`source-provenance`·`stage-pages` 15/15 PASS. (실기기 재접속 검수 필요.)

## 2026-12-07 밤 3 · 아이폰 14 프로 실측 판독 + 전 기기(아이폰·갤럭시·PC) 청크 통합·1.38 MB 부팅 절감·적응형 Lv 1 방어 (Neon)

**이번 배포본(2026-12-07 22:28, 패치 전 아이폰 14 프로 실측 4건 판독 및 전 기기 공통 병목 일괄 개선).**
- **아이폰 14 프로 패치 전 실측 4건(`11-53-01-059Z`·`12-03-01-443Z`·`12-11-15-415Z`·`12-11-39-315Z`, iOS 18.7 Safari, `1448×668`, 17분 42초 마녀 동굴 M12 완주) 판독**:
  - **안정성 확인**: 오류 `0건`, WebGL 문맥 손실 `0건`, 근거리 헛방 `0건`, 플레이 중 셰이더 `0건`, `engineTextureMiB 119 MiB`·`actorSourceCache 0 MiB`(iOS Jetsam 방어 성공).
  - **신규 확인 병목 2건(+전 기기 공통 1건)**: (1) `LOAD2` 재접속 시 `script` 요청 **383건**(`peakConcurrent 163`, 누적 `103.3초`) — `babylon-tools`의 `priority:20` + `includeDependenciesRecursively:true` + `entriesAware:true`와 삭제 대상 `moonforestV4` 동시 빌드가 `@babylonjs/core`를 수백 개 0.3 KB 마이크로 청크로 분열시키고 있었고, `v03/guide-wisp.js`의 50바이트 `particleSystem.js` 재수출 1줄이 `babylon-lazy`(`1,313.6 kB`: WebGPU WGSL 145개 + FlowGraph 78개 + 미사용 셰이더 132개 + EXR/TGA/HDR/Basis)를 통째로 부팅에 끌어들이고 있었음. (2) 마을 진입(삼각형 91.7만, `sceneCallMs 11.67 ms`) 뒤 `25~31 fps` 정체 구간이 `adaptive` Lv 4(`shadowRefresh: 2`) 발동 즉시 `sceneCallMs 7.54 ms`(−35%)·`41 fps`로 반등. (3) `v03/story.js`·`v03/destruction-world.js`가 `authored-placement-runtime.js`에서 네비게이션 함수 1개만 가져오느라 에디터용 `placement-document`·전 맵 배치 데이터(`great-plains-placements` 337.7 kB + `village-placements` 137.1 kB 등)를 `v03`에 정적 연결하고 있었음.
- **이번 배포에 반영한 3대 전 기기 개선**:
  1. **Vite 청크 폭발 제거 & 미사용 `babylon-lazy` 1.3 MB 부팅 절단(`vite.config.js`·`scripts/build-moonforest-edition.mjs`)**: `BABYLON_CODE_SPLITTING_GROUPS`에서 `babylon-tools`·`babylon-lazy`에 `includeDependenciesRecursively:false, entriesAware:false` 적용, `babylon-wgsl`(`568.3 kB`)·`babylon-flowgraph`(`103.2 kB`)·`babylon-shaders`(`488.8 kB`)·`babylon-particles`(`0.05 kB`)를 `babylon-lazy`(`183.2 kB`)에서 분리. `build-moonforest-edition.mjs`에서 삭제 대상 `moonforestV4` 입력 제거 및 0.3 전용 `game-core` 그룹으로 초기 공유 `src/*.js` ~70개 통합(`moonforestShell`은 `1.1 kB` 2파일 유지).
     - **프로덕션 빌드 실측(전후 비교)**: `moonforestV3` 초기 JS 요청 **`128→11개`(−91.4%)**, `v03` 추가 JS **`1,920.8→602.7 kB` raw (−68.6%, −1,318.1 kB)** / **`489.6→224.0 kB` gzip (−54.2%)**, 부팅 총 JS(`main+v03`) **`147→30개`(−79.6%)** · **`6,645.8→5,267.7 kB` raw (−1.38 MB)** / **`1,888.9→1,572.0 kB` gzip (−316.9 kB)**. 0.3·0.1+스튜디오·0.2 3종 빌드 전부 `verifyRuntimeModuleGraph` PASS.
  2. **`v03` 에디터 배치물 사슬 절단(`authored-placement-navigation.js` 신규·`authored-placement-runtime.js`·`v03/story.js`·`v03/destruction-world.js`)**: `deriveRouteGrids`·`createAuthoredPlacementNavigation`(92줄, `navigation.js`만 의존)을 분리해 `story.js`·`destruction-world.js`가 에디터/배치물 모듈을 끌지 않도록 절단.
  3. **적응형 성능 Lv 1 `shadowRefresh: 2` 조기 방어(`adaptive-performance.js`·`tests/adaptive-performance.test.js`)**: 60fps 유지 기기(Lv 0)는 매 프레임 그림자 유지, 2초간 목표 미달 시 Lv 1부터 즉시 그림자 갱신을 2프레임당 1회로 절반 경감(해상도 100%·외곽선·전투 판정 보존).
- **검증**: 15개 회귀 스위트 **105/105 PASS**(`adaptive-performance` Lv 1 단언 포함), 3종 프로덕션 빌드 `verifyRuntimeModuleGraph` PASS, `leak-probe.mjs 2` 4회 방문 `survivors 0` · `still alive 0` · `liveRetained 73,134 B` 고정.
- **미확인**: 실제 아이폰 14 프로(iOS Safari 재접속 로딩 시간·`script` 요청 수·마을 FPS), 갤럭시 S23 및 PC에서의 실측 부팅 단축·Lv 1 그림자 전환 체감.

## 2026-12-07 밤 2 · 28분 S23 풀플레이 실측 기반 8건 병목 수정 + R1 초기 5.5MB 절단 (Neon)

**이번 배포본(2026-12-07 20:30, 사용자 `39607448` S23 28분 풀플레이 확인("깔끔하게 뜸") 및 실측 병목 일괄 개선 지시 반영).**
- **28분 S23 실측(`10-27-11-104Z` 17분 51,145f + `10-43-05-500Z` 11분 31,418f) 확인 결과**:
  - `39607448` 직후 첫 마을 진입 `50→60 fps` 회복, `>=50ms` 멈춤 `24→8회`(−67%), `after start:map-materials` `196→34회`(−83%), 초반 6분 전 구간 `59~60 fps` 고정, 17분 8회 왕복 힙 `391 MB` 완전 평탄, 재접속 로딩 `21.3→16.1초`(−5.2초), 제프리 모델·원화·플레이어 초상화·상자 그림자 실기기 즉시 출력 확인.
- **이번 배포에 반영한 8건 근본 수정**:
  1. **백그라운드 프리페치 `cache.keys()` 1~2.1초 스캔 & 소규모 직렬 `cache.match()`(3.18초) 해소(`resource-downloads.js`)**: 일시적 `slowPlanSize`의 `localStorage` 영구 저장 중단 및 구 오염값(`slowPlanSize=137`) 자동 무시, 시드 성공 시 현재 `revision` 갱신으로 동일 탭 `next-map-prefetch` 8병렬 프로브 유지, 0.3 소규모 플랜(`2..15` URL) `cache.match()` 8병렬화.
  2. **플레이 중 셰이더 3곳 완전 제거**: `chapter-quest-props.js:148` 마커 사전 준비 `{instances:false→true}`(`quest-marker-village-treasure` 수정), `riding-gallop-trail.js:103` `keepPrograms:true`(`v03-riding-gallop-trail` 149.6ms 5회 제거), `defense-waves.js:85` `keepPrograms:true`(W01 고블린 `105.4ms` 반복 재컴파일 제거).
  3. **맵 셰이더 캐시 12→64 확장(`map-shader-cache.js` `MAP_SHADER_CACHE_LIMIT=64`)**: 4개 맵 왕복 간 WebGL `Effect` 조기 폐기·재컴파일 차단(추가 VRAM 0 MB).
  4. **후반 853 MB 힙·Full GC 30회 억제(`actor-source-cache.js`)**: Android `touch` 예산을 `128→64 MiB`로 조정해 `126.9 MiB` 장기 적체 완화.
  5. **아키텍처 `R1` 초기 부팅 5.5 MB 절단 & 68,601개 동기 객체 제거(`cinematic-pose-sampler.js`·`cinematic-scene-host.js`·`v03/cast-direct.js`·`wolf-v02-clip-names.js`·`regular-wolf-encounter.js`·`wolf-v02-authored-clips.js`·`wolf-v02-encounter.js`·`boss-encounter.js`)**: `createCinematicPoseSampler` 독립 추출로 `v03/boot.js`에서 `asset-catalog.js`(412 KB)·`cinematic-scene-host`·엘레나/늑대 정적 사슬 완전 절단, `regular-wolf-encounter`를 10개 이름 상수(`350 B`)로 교체, `wolf-v02-authored-clips.js` 지연 템플릿화 + `WolfV02Encounter.prepareAssetAsync()` 동적 `import()` 전환. 프로덕션 Vite 측정: `mourning-elena-encounter` **`5,652.9→193.81 kB` (−96.6%)**, `wolf-v02-authored-clips` **`4,821.85 kB`(gzip `1,195.76 kB`)** 우두머리 늑대 소환 시 지연 청크 완전 분리, `babylon-game` `1,742.54 kB`(gzip `433.19 kB`) 유지.
  6. **순환 의존 0건 & 미사용 코드 제거(`village-transform.js`·`village-environment.js`·`village-streamed-environment.js`)**: `village-environment ↔ village-streamed-environment` 순환 참조 제거 및 `SCATTER_VEGETATION=false` 미사용 `v04/meadow` 정적 import 제거.
- **검증**: `resource-downloads`(22/22) 포함 핵심 CI 스위트 전수 PASS, 프로덕션 Vite 빌드 통과, `leak-probe.mjs 2` 4회 방문 `survivors 0` · `still alive 0` · `liveRetained 73,134 B` 고정.
- **미확인**: 실제 S23에서 재접속 `loadTrace.steps.boot`(이전 3.14s) 단축 폭, `cacheKeyLists 0회`/`cacheMatchMs` 감소, 28분 연속 후반 힙·Full GC 횟수·W01/말/상자 플레이 중 셰이더 0건 여부.

## 2026-12-07 밤 · 갤럭시 S23 실측 판독 및 마을 첫 도착 제프리 모델·원화 팝인 수정 (Neon)

**이번 배포본(2026-12-07 17:55, 사용자 S23 실측 JSON + 제프리 모델/원화 지연 스크린샷 피드백 반영, Opus 5.5의 `4394aff6` 대화 원화 교체 가드·`75c217be` 상자 그림자 포함).**
- **갤럭시 S23 실측 판독(`moonforest-performance-2026-12-07T08-27-15-618Z.json`, Adreno 740, 297초·15,617f, 2K KTX2/ASTC, 85%)**:
  - **2·3차 최적화 실기기 입증**: 오류 `0건`, 근거리 헛방(`meleeMisses`) `0건`, 셰이더 거절 `0건`, 대평원 전반(0~153초) **60 fps**(작업 평균 `8.73 ms`, 고정계산 `3.6 ms`)·힙 **415 MB 완전 평탄**, 바인딩 캐시 플레이어 `reused=55,080` · 적 **17/17종 활성**, 재방문 `#2~#5` `cache.keys()` **0회 / 0 ms**(272파일 8병렬 프로브 `114.8 ms`).
  - **마을 첫 도착(153→157초) 팝인 근본 원인 3가지 확인**: (1) `NPCS` 배열에서 정문 M01 1순위 타깃 제프리(`youth`)가 7명 중 마지막에 있어 먼 광장 NPC 6명 뒤로 밀림, (2) `boot.js` `arrival(4000)` 4초 상한 조기 해제로 마을 NPC/동물·간판 셰이더가 플레이 중으로 쏟아짐(163.2s 제프리 첫 대화 시점 미로드), (3) `story.js` 초기 `new Image()` 프리로드가 `dialogue.js` `decodedArts`에 연결되지 않고 `arrive()` 덮개 뒤 대기에도 없어 첫 대화 시 `portrait.hidden=true`로 숨긴 뒤 지연 디코드됨.
  - **남은 실측 관찰 포인트**: `>=50ms` 멈춤 59회(11.92/분, `>=100ms` 29회, 최악 `504.8 ms`), 플레이 중 셰이더 11건, `after start:map-materials` 196회(최대 `429.2 ms`), 150초 이후 발열/전력 영향(`cal 3.6→4.8 ms`, 마을 50 fps / 평원 재방문 52 fps).
- **마을 첫 도착 제프리 3D 모델·초상화 원화 팝인 근본 수정**:
  - `src/v03/data/chapter1.js`: `NPCS` 배열을 실제 마을 도착·M01 동선 순(`youth` 제프리 1번 → `innkeeper` 여관 주인 2번 → 광장 NPC)으로 재배치.
  - `src/v03/dialogue.js`·`src/v03/story.js`: `4394aff6`의 `commitArt`(`complete===false` 직전 화자 잔상 차단)를 유지하면서 `dialogue.warm(arts)` 추가(중복 병합·Promise 반환·디코드 비트맵 `warmedImages` GC 보호·`dispose()` 타이머/참조 해제) + `story.arrive(id)`에서 해당 맵 NPC+주인공 초상화를 로딩 덮개 뒤 사전 디코드 + 극저속 회선용 `350 ms` 프로브→`commitArt` 전환 폴백 추가.
  - `src/v03/boot.js`: `arrival(maxMs=7500)` 기본 상한을 4.0초→7.5초로 확대(완료 시 즉시 해제되므로 빠른 기기 지연 0, 모바일 첫 도착 NPC/동물/초상화 준비를 덮개 뒤 고속 8ms 규칙으로 마감).
- **검증**: 신규 제프리 우선순위·`dialogue.warm()` 0ms 즉시 표시 회귀 테스트 + Opus 5.5 `v03-dialogue-portrait-swap`·상자 그림자/재시도/소멸 테스트(`v03-field-chest-retry`, `v03-chest-vanish`, `chest-opening-lifecycle`) 포함 전 스위트 PASS + `leak-probe.mjs 2` 4회 방문 `survivors` 0 · `still alive 0` · `liveRetained` `73,134 B` 고정.
- **미확인**: 실제 갤럭시 S23에서의 마을 첫 진입 제프리 모델·원화 즉시 표시 체감, 덮개 유지 시간, 상자 그림자 실화면, 마을 도착 스터터/`after start:map-materials` 감소 여부.

## 2026-12-07 17시 10분 · 보물 상자 그림자 (Opus 5.5, warrior 푸시만 · 미배포)

- 증상(사용자 화면): 대평원 길가 보물 상자에 그림자가 없음. 나무·주인공·바위는 그림자가 있음.
- 원인(코드 확인): 게임의 보물 상자는 전부 `chapter-quest-props.js`의 퀘스트 소품이다(맵 배치물 `chest-common`은 4개 맵 모두 0개). 퀘스트 소품은 마을 가시성 레코드가 아니라 그림자 선택(`village-shadow-policy.js`)을 거치지 않고, 종류도 그 선택이 건너뛰는 `ground-detail`이다. 그림자 시전자로 등록하는 곳이 없었다.
- 수정: 0.3에서 상자 인스턴스(몸통·뚜껑)를 그림자 시전자로 등록하고 맵을 떠날 때(`release`) 해제. 열린 상자가 사라질 때 그림자도 같은 비율로 흐려진다(`villageShadowFade`). 그림자 셰이더 변형은 상자를 불러올 때 요청한다(`scene-ready.js`와 같은 방식). 정적 그림자 캐시에는 넣지 않는다(뚜껑이 움직임).
- 비용(추정): 상자는 30m 안에서만 켜지고 그림자 목록은 그림자 범위로 걸러지므로, 상자 수와 무관하게 그림자 그리기 최대 2회(몸통·뚜껑 인스턴스 묶음).
- 확인 못 함: 이 작업공간에 Babylon이 없어 상자 관련 테스트와 화면을 돌리지 못했다(`node --check`만). 배포 CI와 실화면에서 확인 필요.

## 2026-12-07 17시 · 대화 중 엉뚱한 원화가 잠깐 뜨던 문제 수정 (Opus 5.5)

- 증상(사용자): NPC 대화 중 대사와 맞지 않는 인물 원화가 잠깐 떴다가 넘어감. 새로 시작할 때마다 나올 때도 있고 안 나올 때도 있음.
- 원인(재현 확인): `dialogue.js`가 대화 시작 때 원화를 별도 이미지로 미리 디코드하고 "준비됨"으로 계속 믿었다. 브라우저가 그 사본을 버리면(메모리 압박) 대화창 `<img>`에 새 주소를 넣는 순간 다시 받는데, Chrome은 받는 동안 **이전 그림을 계속 그린다**. 그사이 새 화자의 틀(`is-hero` 등)과 페이드인이 먼저 걸려 직전 화자가 새 틀로 보였다. 메모리 상황에 따라 달라서 무작위로 보였다.
- 수정: `commitArt`가 주소를 넣은 직후 `complete`가 false면 숨겨 두고 그 요소의 `decode()`가 끝난 뒤 틀·페이드인을 건다(첫 등장 때와 같은 방식).
- 측정(헤드리스 Chrome, 실제 `dialogue.js`·`v03.css`, 12줄 대화): 이미지 캐시를 비운 조건에서 틀린 그림이 보인 프레임 54·59 → 0·0. 캐시가 그대로인 조건은 전후 모두 0. 실기기 미측정.
- 테스트: `tests/v03-dialogue-portrait-swap.test.js`(Chrome의 이전 그림 유지 동작을 흉내 낸 가짜 DOM; 수정 전 코드에서 실패 확인). CI 목록에 추가.

## 2026-12-07 저녁 · 사용자 검수 기반 4대 폴리싱 (상자 UI 통일 · RPG 공격 예고 · 드랍 그림자 · 자석 획득) (Neon)

**이번 배포본(2026-12-07 17:00, 사용자 PC 화면 검수 피드백 4건 반영).**
- **상자 열기 UI 통일(`town-treasure.js`·`v03.css`)**: 기존 짙은 초록 박스(`.mf-treasure-prompt`)를 0.3 표준 `.v03-prompt` 다크 반투명 페이드 리본 + 상하 골드 헤어라인 + `[E]` 키캡(터치 자동 숨김) + 2줄 등급·액션 + 등급별 포인트 컬러(`data-tier="1..5"`)로 통일. 대화/컷씬/줌 숨김 자동 연동.
- **브롤스타즈/RPG 스타일 몬스터 공격 예상 범위(`v03/attack-telegraph-fx.js`·`boot.js`)**: 기존 얇은 단색 원 대신 7×7 지형 밀착 그리드 기반 단일 공유 메시(최대 8슬롯, `CAVE_FOG_GLSL`, 로딩 덮개 뒤 사전 컴파일로 플레이 중 셰이더 0건, 할당 0)로 3종 시각화 — **직선 돌진 레인**(늑대/멧돼지 돌진 준비·질주, 흐르는 쉐브론 화살표 `>>>` + 차징 바), **전방 부채꼴**(근접 베기·물기·내려치기, 균일 두께 레일 + 차징 웨이브), **원형 AOE/원거리 착탄**(곰 충격파·궁수·주술사, 십자 과녁 + 차징 웨이브) + 임팩트 직전 금백 패링 펄스 + 0.14초 임팩트 플래시. 0.3 렌더 직전 기존 얇은 1줄 링 숨김(0.1/0.2 계약 보존).
- **드랍 아이템 & 골드 바닥 접지 그림자(`drop-contact-shadow.js`·`item-drop-view.js`·`drop-looks.js`·`gold-loot-view.js`·`main.js`)**: 공유 2삼각형 쿼드 + 방사형 그라데이션 `ShaderMaterial`(텍스처 0, 로딩 덮개 뒤 사전 컴파일, `CAVE_FOG_GLSL`)로 상자·몬스터·금화 드랍 아래 실제 지면 높이 밀착 그림자 생성. 검/방패/카드/포션/금화별 비율 및 부유·비행 높이에 따른 원근 크기·회전 연동.
- **드랍 아이템 & 골드 자석(마그넷) 획득(`town-treasure.js`·`item-drop-view.js`·`gold-loot.js`·`gold-loot-view.js`)**: 착지 후 일정 반경(아이템 `3.8m`, 금화 `3.2m`, 벽 시야선 준수) 진입 시 가속하며 플레이어 몸통으로 부드럽게 빨려와 획득(아이템 세이브 좌표 무오염, 기존 1.3m/1.1m 근접 즉시 획득 호환).
- **검증**: 신규 [v03-polish-telegraph-loot.test.js](ArcherPreview/tests/v03-polish-telegraph-loot.test.js) 포함 22개 스위트 **137/137 PASS** + 전투/전조 **19/19 PASS**, 프로덕션 Vite 빌드 `babylon-game` 1,743 kB(gzip 433 kB) 유지, `leak-probe.mjs 2` 4회 방문 `survivors` 0 · `still alive 0` · `liveRetained` 73,134 B 고정.
- **미확인**: PC/S23 실제 화면에서의 4가지 시각 체감(상자 프롬프트, 3종 RPG 장판 선명도·색감·속도, 드랍 그림자 진하기, 자석 흡수 감각).

## 2026-12-07 오후 2 · 3차 소형 마감 3건 + R2 리소스 경로 근본 수정 배포 (Neon)

**이번 배포본(2026-12-07 16:10, 사용자 "작업 끝나는대로 배포 진행해" · "이어서 작업해줘").**
- **검 궤적 4단 차등화 + 저스트 가드 금빛 충격 링 + 5개 언어 크레딧/라이선스 링크(`sword-trail.js`·`main.js`·`boot.js`·`title-screen.js`·`locales/{ko,en,ja,vi,zh}.js`)**: 기본/강공/성검/심판 4단 폭·색·지속 차등화 및 저스트 가드 1프레임 충격 링(신규 셰이더 0건, `tests/sword-trail-tiers.test.js`), 타이틀·설정에서 `THIRD-PARTY-NOTICES.txt`/`LICENSE.txt` 링크 노출.
- **대평원 월드 프레임 할당 안전 절감(`village-visibility.js`·`village-shadow-policy.js`·`tree-occlusion.js`·`village-active-candidates.js`·`scene-lighting.js`·`babylon-subpaths.js`)**: 엔진 내부 무접촉(작업 C 보류 유지). `alloc-probe.mjs` **105.8→94.7 KB/프레임(−10.8 KB/f)**, CPU **1.34→1.03 ms/프레임**. `babylon-subpaths.js`에 `Camera` 매핑 추가해 프로덕션 `babylon-game` **1,743 kB(gzip 433 kB)** 유지.
- **Cloudflare R2 리소스 경로 불일치 근본 수정(`resource-downloads.js`·`resource-bundles.js`·`resource-repair.js`·`public/resource-cache.js`·`stage-cloudflare-r2.mjs`)**: CacheStorage 키와 앱 논리 URL은 항상 Pages 오리진 유지, 실제 네트워크 fetch만 R2로 라우팅(커스텀 헤더 생략해 CORS preflight 0) + SW `ASSET_BASE_URL` 주입 + Pages `_redirects` 302 폴백의 3중 구조. 기존 GitHub Pages는 미설정 기본값으로 100% 무변경. (`tests/v03-funnel-and-r2.test.js` + 리소스 캐시/다운로드/복구 70/70 PASS.)
- **검증**: 프로덕션 Vite 빌드 + `verifyRuntimeModuleGraph` 통과, 핵심 회귀 24스위트 231/231 + 번들/프로버넌스 10/10 + 리소스/R2 70/70 PASS, `leak-probe.mjs 2` 4회 방문 `survivors` 0 · `still alive 0` · `liveRetained` 73,134 B 고정.
- **미확인**: 실제 브라우저·S23 화면(4단 검 궤적·저스트 가드 링·크레딧 링크 체감), S23 실기기 FPS·로딩 기록, 실제 Cloudflare R2 버킷 연결 테스트(사용자 R2 Public URL 수령 대기).

## 2026-12-07 오후 · 3차 핵심 과제 5건 배포 + RTX 4060 PC 실측 확인 (Neon)

**이번 배포본(2026-12-07 14:27, 사용자 "배포 바로 진행해도 됨").**
- **CI 실패 후 재배포(2026-12-07 15:10, Opus, 사용자 "정상적으로 배포되도록 해줘")**: `3555e34`의 CI 실행 47756487867이 build 단계 두 번째 검증에서 실패해 배포되지 않았다(그동안 공개본은 `9313fcdf`). 원인은 `tests/edition-png-pruning.test.js`의 실제 `collectEditionFiles` 호출 1건: GitHub 러너에는 gitignore된 원본 아트(`Sources/environment/approved-geometry/2026-11-09-r2/approval.json`)가 없어 "Bundled source is missing". 릴리스 빌드와 같은 규칙(`MOONFOREST_RELEASE_CI=1`, 원본이 없을 때 승인 장부 재검사만 생략)으로 그 테스트를 돌리도록 고쳤다. 클라우드에서 CI와 같은 조건(원본 아트 없음, `ArcherPreviewSite`에서 배포 내용물 복원)으로 재현·확인: 고치기 전 같은 오류, 고친 뒤 판정 전부 통과(잘라낸 PNG 제외, KTX2 교체본 유지, 남은 PNG 8.00 MiB). 게임 코드 변경 없음.
- **RTX 4060 Windows 32GB PC 실측(`9313fcdf`, 7분·23,461프레임·3회 왕복)**: `lastFrameError: null`, `60.0 fps` 고정(작업 평균 `5.49 ms`), 100ms+ 멈춤 **0회**, 50ms+ **0.58회/분**, `meleeMisses: []`, 플레이 중 셰이더 **0건**(덮개 뒤 25건), 맵 이탈마다 `retainedTextureSourceMB` −30 MB 즉시 해제(74→43 / 100→71 / 107→75 MB) 및 힙 평탄화, 재방문 `cache.keys()` **0회** · 144파일 8병렬 프로브 **15.1 ms**, 적 바인딩 캐시 4/4 활성 확인.
- **잔존 무압축 PNG 34.9 MiB 제거(`edition-deployment.mjs`·`texture-replacements.js`·`main.js`)**: `guardian-bear`/`hooded-goblin` 미참조 고아 PNG 3개(21.04 MiB) + KTX2 교체 완료 원본 PNG 2개(11.14 MiB) + 0.1/0.2 훈련장 `ground`(2.68 MiB) 0.3 제외. 잔존 PNG 45.87→8.00 MiB, 수호 곰 프리페치 −19.46 MiB.
- **`?mode=duel` 경량 아레나(`duel-mode.js`·`village-streamed-environment.js`·`main.js`)**: 결투 반경 48m 내 핵심 5종(`<5 MiB`)만 로드, `village-approach`(11.76 MiB)·성문 원경·편집 배치물·고해상도 승격 생략.
- **무쿠키 7단계 퍼널 & Cloudflare Pages+R2 준비(`funnel-telemetry.js`·`asset-base-url.js`·`stage-cloudflare-r2.mjs`·`Tools/cloudflare/`)**: 엔드포인트/CDN 미설정 시 기존 GitHub Pages 상대경로·0네트워크 100% 유지. 사용자 Cloudflare 계정 개설 완료, R2/Pages/Workers 연동 진행 중.
- **Gate 0 판독 CLI & 소프트 런칭 키트**: `Tools/analyze-perf-record.mjs`, `Docs/0.3/LICENSE-AUDIT.md`, `Docs/0.3/SOFT-LAUNCH-PLAYTEST.md`("처음 튜토리얼부터 최면 몰입" 본편 1장 테스트 + 광고용 `?mode=duel`, 오디오는 향후 ElevenLabs 생성 예정).
- **미확인**: 갤럭시 S23 실기기 기록(추후 수집 시 `analyze-perf-record.mjs`로 판독), `?mode=duel` 경량 아레나·곰 실화면 확인.

## 2026-12-07 · 2차 핵심 최적화 4건 + `?mode=duel` 결투 모드 배포 (Neon)

**이번 배포본(2026-12-07, 사용자 배포 승인, `0eae1b2f` 풍경 파괴 기본 OFF·복귀 지점 개선 포함).**
- **0.3 몬스터 6종 바인딩 캐시(`chapter-enemy-encounter.js`, `?animcache=0`)**: 챕터 적 6종 5클립×22채널 캐시 적용(엘레나 1페이즈는 273/276채널 차이로 안전 가드 유지). `alloc-foes-probe` 교전 **44.83→30.11 KB/프레임(−32.8%)**, 행렬 오차 0, 4회 왕복 누수 0.
- **재방문 `cache.keys()` 병목 해소(`resource-downloads.js`·`startup-resources.js`·`next-map-prefetch.js`)**: 스캔 비용 메타데이터만 `localStorage` 보존 + 0.3 8병렬 live 프로브(URL 존재는 매번 캐시에서 직접 검증). 1,200개 가상 캐시 재방문 전체 스캔 0회.
- **장시간 텍스처 원본 누적 해소(`authored-monster-runtime.js`·`texture-memory.js`·`actor-source-cache.js`·`map-container.js`·`owned-model.js`)**: 0.3 타 맵 야생 종(~81MB) 이탈 시 즉시 해제 + GLB 내장 텍스처 `_buffer` 분리(`wagon-horse` 1,545→73KB, 0.3 GLB 총 ~17.5MB 절감) + 캐시 텍스처 버퍼 계상. `leak-probe` 4회 왕복 `liveRetained` 73,134B 고정(누수 0).
- **Babylon 배럴 import 150파일 서브패스 정리(`babylon-subpaths.js`·`babylon-side-effects.js`·`vite.config.js`)**: 동결 원본 수정 없이 Vite 프리-트랜스폼으로 63심볼 전체 변환. 프로덕션 `babylon-game` **6,356→1,743 kB(−72.6%)**, gzip **1,378→433 kB(−68.6%)**, 배럴 잔존 0.
- **5초 즉각 패링 보스 결투(`src/v03/duel-mode.js`, `?mode=duel` / `&boss=bear`)**: 타이틀·프롤로그·일반 몹 생략 1:1 보스 결투 직행, 기존 세이브 무접촉, Ember Parry 직결, S+~D 랭크·1200×630 공유 카드·`R` 0초 재도전.
- **오디오 10종 HTML 검수본 반려**: `Docs/Reviews/2026-12-07/MOONFOREST_0.3_핵심오디오_10종_비교검수.html` 사용자 청취 반려("원본이 훨씬 나음") → **게임 미연결·기존 원본 음원 100% 유지 확정.**
- **미확인(실기기 검수 대상)**: S23/PC 실제 3D 화면(Babylon 트리셰이킹 사이드이펙트 누락 여부), S23 60fps·재방문 로딩 체감·장시간 힙 추이, `?mode=duel` 실플레이·공유 카드, `metadata.meleeMisses`·`after start:<label>`·`recentShaderEffects[].owners` 기록 판독.

## 2026-12-06 19시 · 풍경 파괴 기본 꺼짐, 전투 사망 후 복귀 지점, 맥북 기록 (Opus 5.5)

**미배포(warrior).** 배포본은 아래 Neon 항목의 `e99b0a96`.
- 풍경 파괴 기본 꺼짐(`createDestruction({enabledByDefault:false})`, 키 `scenery-destruction-enabled-v2`). 복귀 지점 새 규칙(`src/combat-return.js`, `tests/combat-return.test.js`가 실제 동굴 길찾기로 확인). 상세는 CHANGELOG.
- 맥북 프로 M4(Chrome, 120Hz) 기록 2건(연속 약 32분): 전 맵 중앙값 120fps, 프레임 작업 2~5ms. 50ms 넘는 멈춤은 분당 0.65회 → 0.27회, 대부분 맵 첫 도착 직후. **확인할 것:** 맵 방문마다 힙 최저치가 오른다(마을 933 → 1307MB, 대평원 905 → 1361MB)와 텍스처 원본 보관량(`retainedTextureSourceMB`) 57 → 144MB. 강제 GC 뒤 값이 아니라 누수로 단정하지 않는다. 왕복 누수 검사로 확인할 것.

## 2026-12-06 저녁 · 프레임 할당 2차(동작 혼합·타격 판정) + 근거리 헛방 진단 (Neon)

**이번 배포본(2026-12-06 18:27, 사용자 "작업 끝나면 배포해줘", 작업 A + B 완료, 작업 C 보류 유지).**
- **작업 A (`src/animation.js`, `?animblend=native`)**: 2개 이상 클립 전환 시 채널별 재사용 슬롯 직접 혼합 + 일시정지 채널 미사용 점프 동기화 쓰기 생략. `alloc-hero-probe` 대기 13.6→6.9 / 달리기 13.4→3.2 / 전환 섞임 46.8→7.5 KB/프레임(−84%), `alloc-foes-probe` 교전 68.2→48.5→45.2 KB/프레임(−34%). 4종 실제 리그 Babylon 네이티브 비교 1e-12 이내 일치(`tests/animation-direct-blend.test.js`), 4회 왕복 `leak-probe.mjs 4` 누수 0.
- **작업 B (`melee-collision.js`·`boss-encounter.js`·`wolf-v02-hurt.js`·`targets.js`·`melee-miss-watch.js`)**: 타격 판정 펼치기·임시 결과/배열 제거(원형과 400회 스윕 100% 일치, `tests/melee-collision-parity.test.js`, 교전 −3.4 KB/프레임 추가 절감). 언덕 위 주술사 Node 실측에서는 일반 오르막(d=1.2~1.8m) 100% 명중(급경사 내리막·`aim=OFF` 내리막·나무/바위 시야선 차단만 빗나감) → 판정 규칙을 추측으로 바꾸지 않고 성능 진단 ON 시 근거리 헛방 관문을 `metadata.meleeMisses`에 남기는 초경량 진단 추가(`tests/melee-miss-watch.test.js`).
- **미확인·남은 일**: 화면 동작 전환(1. 달리기↔대기, 2. 공격 연계, 3. 피격, 4. 사망) 및 실기기 S23 FPS/멈춤·다음 기록의 `after start:<label>`·`recentShaderEffects[].owners`·`meleeMisses` 확인. 작업 C(Babylon 인스턴스 목록 재사용)는 보류 유지.

## 2026-12-04 저녁 · 첫 로딩 측정과 0.3 전용 배포 (Fable)

**배포본은 4beda6b4(2026-12-06 00:10, 사용자 12/5 23:57 "배포해", CI 47534111386 성공).** 아래 항목이 들어갔다. 폰 측정 전 — 다음 S23 기록에서 `after start:<label>`, `recentShaderEffects[].owners`, 끊김(50ms 이상) 분당 횟수를 59a35fd7 기록과 비교한다.
**4beda6b4에 들어간 것(12/5 저녁 작업):** (1) 도착 그림 뒤에서 출연진·주민·동물 준비를 가려진 규칙으로, 가림 판정 프로그램은 맵 첫 프레임에, (2) 준비 작업 이름표·플레이 중 태어난 프로그램의 주인 기록, (3) 월드 프레임 할당 114.1 → 91.1KB(`tests/alloc-probe.mjs`). 측정 도구 3개: `alloc-probe.mjs`(월드 87KB/프레임), `alloc-foes-probe.mjs`(몬스터 6마리 배회 13.7 / 교전 65.0KB), `alloc-hero-probe.mjs`(주인공 대기 11.4 / 전환 섞임 42.9KB). 12/2~12/3 후보 커밋은 몬스터 할당·시간을 늘리지 않았다. 다음 후보(사용자 결정 대기): 동작 혼합 직접 쓰기(주인공·몬스터), HUD는 Node로 못 잼. 배포 뒤 S23 기록 1건에서 `after start:<label>`과 `recentShaderEffects[].owners`를 읽는다.
**이전 배포본 59a35fd7(2026-12-05 09:15, 사용자 09:09 "배포해").** 2883f9cf 위에 두 가지: 몬스터 HP바는 제자리·불투명이고 사망 때만 흐려짐(`8d4219b9`), 성능 기록에 `batteryLevel`·`charging`·`cpuPressure` 추가와 고정 계산 5초 간격(`59a35fd7`). CI 통과, 2,419개 606.9MB. 기기 확인 전. 남은 질문: S23이 느린 상태(고정 계산 약 6.5ms)에 머무는 이유, 주술사 타격 미적용, 프레임 밖 끊김.
**배포본은 2883f9cf(2026-12-04 22:07, 사용자 21:57 "푸시해줘 … 네온이 한것도 배포해줘").** 포함: `2450fbee`(가려진 동안 셰이더 확인 규칙 + `game.scenery` 기록), `81b2d540`(검수 5건: 결말 대화창, 비비앙 대기, 몬스터 바 올려 그리기, 클리어 승리음, 표식 깊이), 네온 `2883f9cf`(로딩 덮개 뒤 3D 그리기 생략, 배치물 셰이더 병렬 제출, 타이틀 공개 뒤로 미룬 준비). CI 검사 통과, 2,419개 606.9MB, 리소스 개정 70e1c91d 그대로. 기기 확인 전. 아래 두 줄의 '미배포'는 이 배포에 들어갔다.
**배포본은 91e39749(2026-12-04 20:26, 0.3 전용 607MB).** 사용자 지시(20:09 "배포해", 20:14 "그냥 바로 올려")로 (1) 로딩 구간 1초 기록 + `?holdlogo=1`(7c749bf6), (2) 가려진 동안 배경 스트리밍 간격 제거(9918d569), (3) 0.3 전용 배포(9626e9b8·91e39749)를 연달아 올렸다. 0.1·0.2·0.4 주소는 이제 없는 페이지다. 배포 뒤 기기 확인은 아직 없다.
**미배포(warrior `2450fbee`, 2026-12-04 21:01):** 가려진 동안 `prepareMapMaterials`도 첫 로딩 규칙(8ms·작업 양보)으로, 성능진단 파일에 `game.scenery`(스트리밍·배치 모델의 단계별 시간) 추가. S23 20:40~20:43 기록 4건에서 (2)의 간격 제거는 타이틀 대기(13.6~20.2초)를 줄이지 못했다. 원인은 아직 모른다. 배포 뒤 S23 기록의 `game.scenery.streamSteps`를 읽어 어느 단계가 긴지 확인한다.
**미배포 추가(2026-12-04 21:45):** 사용자 검수 21:20의 5건 수정(결말 대화창 복원, 비비앙 대기 동작, 몬스터 바를 흐리지 않고 머리 위로, 보스 클리어 승리음, `?`/`!` 깊이 판정). 남은 것: 주술사 타격 미적용 원인, 몬스터 HP바 나무 관통(가림 판정 없음, 선택지 보고함), 프레임 밖 끊김의 정체.
**측정 요약:** 기록 19개와 가설은 Claude 문서 "MoonForest 0.3 첫 로딩 검증 기록 정리 (2026-12-04)"에 있다. 내장그래픽 PC는 배치물 단계가 로고 뒤 0.9~6.6초 / 타이틀 뒤 3.5~29초(원인 미상), S23은 월드 준비→메뉴 13.9~19.5초.
**남은 일:** 배포 뒤 기록 받기(PC 평소 주소·`holdlogo=1`, S23 첫 접속·재접속) → `game.loadProbe` 행으로 느린 프레임의 위치 확인. 우두머리 늑대·엘레나 2K는 하지 않는다(사용자: 보스는 4096 유지).

## 2026-12-04 · 0.3 전 기기 2K 텍스처 (Fable)

사용자 결정으로 0.3은 어떤 기기에서도 4096 텍스처를 올리지 않는다: 배치물 승격 상한 2048, 건물 설정 표준 고정(항목 숨김), 마을 진입로 2048 외관. **남은 일:** (1) 배포 합계가 GitHub Pages 1GB 한도에 닿아 우두머리 늑대 2K 파일(3.9MB)을 넣지 못했다 — 뺄 파일을 정해야 한다(후보: 0.2 일반 몬스터 4096 원본 5개 약 54MB). (2) 엘레나·애도하는 엘레나(ETC1S 4096)는 사용자 PC에서 `ktx` 재인코딩이 필요하다. 화면·메모리·로딩 시간은 사용자 기록으로 확인한다(직전 내장 GPU 기록: 첫 접속 34.7초, 재접속 10~20초). 로딩 계측(`title-probe`)과 `?loadfast=0`·`?titleprobe=1` 스위치는 남아 있다.

## 2026-12-04 · 첫 로딩 단축과 진행률 단계화 (Fable, 배포)

내장 GPU 로딩 기록 2건(첫 접속 110.9초, 두 번째 39.7초)을 근거로, 0.3 로딩 카드·검은 타이틀 동안 준비 작업이 프레임을 기다리지 않게 하고(`coverPreparation`), 셰이더 변형을 먼저 전부 요청한 뒤 기다리게 했다. 진행률의 시간 구간을 다섯 단계로 나눴다(38~39% 정지 해소 목적). 스위치 `?loadfast=0`. **기기 시간은 미측정**: 사용자가 같은 "첫 로딩 기록"을 다시 받아 비교한다. 남은 후보: 메뉴 전까지 셰이더 112개 자체를 줄이는 것, `load:map-ready→load:player-file` 구간(이번에 표식을 세분). 새 테스트 3파일(`loading-estimate`, `boss-shader-warmup`, `village-work-budget`)은 CI 목록에 없다.

## 2026-12-04 · 내장 GPU 보호 · 병렬 다운로드 · Ember Parry · 톤 폴리싱 (Antigravity, warrior, 배포 전)

PC 내장그래픽 자동 보호(`classifyGpuTier`, 0.3 데스크톱 프레임 가드·DPR/그림자 제한), 0.3 포그라운드 다운로드 병렬화(동시 4/팩 3), 저스트 가드 Ember Parry(회복 가능 체력 즉시 회수 + 2.2초 확정 치명 반격 + 피격 적 비주얼 진동), NPC 모션 프로필 분화, 타이틀 SVG 크레스트·UI 톤 조율, 사용자 확정 로딩 6문구(5개 언어), `effect-world.js` Zero-Alloc을 반영했다. 직접 테스트 14개 파일 106/106 통과, 핵심 CI·전투 39개 파일 신규 실패 0, 4회 왕복 `leak-probe` 누수 0, `vite build` 통과. 실기기(S20~S23)·내장 GPU PC·화면 체감은 미확인. 상세는 `Docs/0.3/CHECKLIST-2026-12-04-POLISH-OPT.md`.

## 2026-12-04 · 1장 대사 수정·번역, 할리안 단서 드랍 (Opus, warrior, 배포 전)

한국어 대사 검수와 촌장 재작성(사용자 확정 10:28), 4개 언어 번역, M07 단서 3개를 처치 드랍으로 바꾼 것을 warrior에 올렸다. 다국어 시험은 통과한다. GC 개선 2건과 프롤로그 일본어 음성도 같은 warrior에 있어 다음 배포에 함께 나간다. 화면(드랍된 물건 모양, 대사 길이)은 배포 뒤 확인한다.

## 2026-12-03 밤 · GC 개선 1·2 (Fable, warrior, 배포 전) / 공개 eae12fb8

공개본 eae12fb8: 잔상 레이저 수정·타격 섬광 강화·가드 5단계 셰이더를 도착 덮개 뒤에서 준비·말 애니메이션 직접 쓰기. 배포본에서 잔상(늑대 머리 1.2m 안)과 피격 섬광을 내장 브라우저로 확인했다. 배포는 두 번 CI에서 멈췄다(맵 이동 시험이 새 함수 이름을 모름, 말 이펙트 프로그램 유지가 승마 시험의 약속을 깸). CI 목록 147개를 로컬에서 먼저 돌린 뒤 올린다.

warrior(배포 전): 그림자 준비 검사 기억(`shadow-ready-cache.js`), 주인공 애니메이션 직접 쓰기(`animation.js` soloWrite). 폰 조건 흉내에서 프레임당 204KB → 약 120KB. 실제 폰 GC 간격은 배포 뒤 기록으로 확인해야 한다.

- 다음 후보(미착수): 본 그리기(PC 42~62KB), 물체 고르기(24~32KB), `before#5`·`before#1` 관찰자, ShaderMaterial 준비 검사(13KB, 공유 재질이라 고정은 안전하지 않다).

## 2026-12-03 밤 · 잔상 레이저·타격 이펙트·성능 수정 3건 (Fable, warrior, 배포 전)

사용자 21:21("이펙트 눈에 안띔, 몬스터가 맵을 가로지르는 레이저", "프레임 드랍 구간 개선"). 레이저는 원인을 시험으로 재현해 고쳤고 타격 섬광·잔상을 키웠다. 성능은 기록 4건을 분석해 가드 5단계 셰이더 준비를 도착 덮개 뒤로 옮기고 말 애니메이션 할당을 줄였다. 화면과 폰 프레임은 미확인이다.

- 남은 것(결정 대기): GC 묶음. PC에서 프레임당 330KB를 할당하고 대부분이 Babylon 그리기 경로(그림자 준비 검사, 본 그리기, 물체 고르기)다. 줄이려면 엔진 내부 경로를 감싸야 한다. 착수 전 검토 보고가 필요하다.
- 내장 브라우저 저장: 이어하기로 1장 저장을 열어 쟀다. 슬롯 3은 이전 검수에서 새 게임으로 덮였다.

## 2026-12-03 · 몬스터 공격 전조·잔상·피격 이펙트 (Opus, warrior, 배포 전)

사용자 16:48 요청("모든 몬스터에 적용", 타격 이펙트, 최적화)과 17:00 수정("빛나는거 말고 힘 모으는 자세")을 반영했다. 빠른 공격은 당긴 자세에서 버티다가 치고, 늑대의 돌진에는 웅크림이 생겼으며, 때리는 부위에 잔상이 남는다. 플레이어 피격·막기 섬광도 추가했다. Node 테스트(`tests/v03-attack-tells.test.js`)를 통과했다. 화면 느낌과 웅크림 클립(`Wolf_Backward_Brace_V02`)이 자연스러운지는 아직 확인하지 않았다.

## 2026-12-03 · 오프닝 컷씬·몸 막기·밀기 버튼 (Opus, warrior, 배포 전)

사용자 09:51 요청 반영. 오프닝을 9컷으로 다시 잡고(전경 정지, 조는 주인공, 마부 정면, 늑대 클로즈업, 도약과 말 비명, 마부가 앞으로 먼저 튕겨 나감), 마부 환호 클립을 더했다. 플레이어는 NPC·몬스터를 통과하지 않는다. 화면은 배포 뒤 내장 브라우저에서 프레임 단위로 확인 예정. 성능(GC) 개선은 사용자 지시로 보류(2026-12-03 아침 기록 검토 결과는 대화에 보고).

## 2026-12-02 · 사용자 검수 17:34~17:43 반영 (Opus, 공개 33b564a3)

상점이 안 열린 원인은 실행 중 배포(이전 빌드의 상점 파일 404)였다. 이제 저장 뒤 새 빌드로 다시 불러온다. 마을·대평원 오브젝트 위치 반영(모든 맵의 배치 판별값을 양자화해 크롬과 Node가 같다). 오프닝 늑대 습격부터 전투곡, 말 위 상호작용 버튼, 밀기 버튼 유지, 선택 의뢰 ?. 0.1이 배포한 `authored/maps/<맵>.json`은 바꾸지 않고, 이후 개정은 `<맵>.r<개정>.json`으로 둔다. 배포본에서 대평원 배치 적용·마을 문서 검증·타이틀 화면 새 빌드 복구는 확인했고, 플레이 중 복구와 나머지 화면은 미확인. 상세는 CHANGELOG.

## 2026-12-02 · 프롤로그 일본어 낭독 (Fable, warrior, 배포 전)

프롤로그 자막 7줄을 일본어 음성으로 읽는다(일본어 선택 시에만). 터치로 넘기면 다음 줄, 건너뛰기는 멈춤. 다른 언어 음성은 `prologue-voice.js`의 `PROLOGUE_VOICE`에 항목 하나(파일 + 줄별 [시작, 길이])를 더하면 된다. 마지막 줄은 여신의 신탁(중성 목소리 + 노이즈)으로 가공했고 건너뛰어도 읽는다. 설정 > 소리 > 대사 소리에서 음성/도트음을 고른다(앞으로 넣는 NPC 음성도 `speechMode()`를 따르게 한다). 내장 브라우저에서 순서와 터치 동작을 확인했고 청취·폰은 미확인.

## 2026-12-02 · 배경음악 교체 (Fable, warrior, 공개 78b73919)

새 8곡(맵 4·전투·엘레나 2·프롤로그)이 0.3 기본 음악이고, 설정 > 소리 > 배경음악 종류에서 이전 음악을 고를 수 있다. 타이틀 곡은 그대로다. 곡 정의·대응표·설정은 `src/v03/bgm.js`, 반복 구간 재생은 `audio-beds.js`의 `loop`. 내장 브라우저(개발 서버)에서 대평원·동굴·엘레나 2단계 곡과 설정 전환을 확인했다. 기기 청취와 iOS는 미확인. 곡을 바꿀 때는 같은 이름의 파일과 `loop` 값만 바꾸면 된다(만드는 스크립트는 저장소에 없다 — 필요하면 페이블 세션에 요청).

## 2026-12-02 · 사용자 검수 15:33~15:42 반영 (Opus, warrior, 배포 전)

강화대 3D(원인: 팔 자르기 예외, 배포본에서 재현·확인), 말풍선 고정, 오프닝 주인공 생각 아래, 마부 밀기 클립, 상태창 장비 설명 위치, M10 전 숲 이동·M07 전 동굴 진입 대사, 약초사 조제 메뉴, 소리 설정(전체·배경음악·환경음·효과음). 화면은 강화대만 확인, 나머지는 미확인. 상세는 CHANGELOG.

## 2026-12-02 · 매 프레임 할당 2차 (Opus, warrior, 배포 전)

공용 src 41곳과 적 애니메이터·교전 적·컷씬 샘플러의 매 프레임 할당을 줄였다(교전 6마리 91.8KB → 65.5KB/프레임). 결정론 해시 전후 동일, 영향 테스트 새 실패 0, 맵 왕복 누수 없음. 기기 프레임·GC 주기는 미확인. 남은 Babylon 늦은 바인딩 할당은 다음 폰 기록 뒤 결정. 상세는 CHANGELOG.

## 2026-12-02 · S23 검수 5건 수정 (Opus, warrior, 배포 전)

사용자 기록(05-14·05-15, 영상 1000073643)의 5건을 고쳤다. 동굴 공격 막힘은 칼끝 대체 판정이 동굴 암벽의 그리기 상자를 발판으로 쓴 것이 원인이었다(Node로 마녀의 동굴을 불러 재현: 빈 바닥 휘두르기 돌 503회 → 9회). 드랍 등급 외곽선은 바깥에만, 첫 시작 퀘스트 표시, 단련대 3D(갑옷 모델 지연 로드와 타격 링 대기), 물약 선택 줄(모달 제거). 영향 테스트 87개 파일에서 새 실패 0(남은 20건은 수정 전과 같은 동굴 자료 누락). 화면·조작감은 미확인. 상세는 CHANGELOG.

## 2026-12-02 · 0038 보류와 셰이더 반복 생성 수정 (Opus, 공개 933e12d5, S23 확인 대기)

0038 Chrome 4배 감속 측정은 보류였다. 교관 준비가 인스턴스 변형까지 만들던 것과, 적응 5단계의 그림자 없는 변형 준비가 전사 프로그램을 2초마다 만들고 버리던 것(기준 빌드에도 있음)을 고쳤다. 0038b 기록으로 Chrome에서도 같은 경로를 확인했고 Node에서 재현·수정을 확인했다. 수정 빌드의 Chrome 재측정은 Windows 빌드가 필요해 사용자 결정 대기. 자세한 내용은 인계서 4-1.

## 2026-12-02 · 엘레나 컷씬 다시 잡기 (Fable, warrior)

사용자가 플레이 뒤 준 5건과 결말 구도를 반영했다. 변신의 임시 막대 팔 제거(마녀 모델을 동굴 진입 때부터 준비), 변신 뒤 정면 전신, 처치 컷은 정면을 가로질러 왼쪽 아래에서 올려다보며 끝, 첫 만남은 상반신 컷 전환, 수의는 비비앙을 돌아서 나옴, 포탈 중앙으로 흡수. 결말 대화는 암전 중 전사를 엘레나 앞에 세우고 엘레나가 손을 뻗는다. 미리보기 서버에서 장면별로 찍어 확인했다(방법: `.cache/handoff/fable-1202/`의 미리보기 스크립트와 `fable-helpers.js`, 커밋하지 않음). 사용자가 볼 것: 폰에서 자막 띠와 인물이 겹치지 않는지, 처치 컷의 최종 각도가 의도와 맞는지. 보스 클리어 연출(가운데 배너 + 획득 보상 칸)도 넣었다: M08 보상과 마녀 최종 처치 드롭이 한 곳에 모여 나온다. 정할 것: 보스 클리어 효과음(지금은 무음), 보스 보상을 더 줄지.

## 2026-12-02 · 마부가 튕겨 나가고, 눕고, 일어서는 연출 (Fable, warrior)

오프닝에서 마부는 공중에서 팔다리를 휘두르며 떨어지고, 착지 충격에 한 번 들썩인 뒤 오른손을 배에 얹고 눕는다. 늑대를 잡으면 앉아서 머리를 짚었다가 손을 내리고, 발을 끌어당겨 쪼그린 뒤 일어선다(3.75초; 14:20에 실제 화면을 보고 일어서기를 다시 만들었다 — 자세를 비율로 겹치지 않고 한 자세 안에서 방향을 섞는다). 일어선 뒤 143도 튀던 것, 착지 때 자세가 한 프레임에 풀리던 것, 발이 땅에 묻히던 것을 고쳤다. 모델을 게임 밖에서 풀어 60프레임으로 재현했고 해당 코드 구간을 실행했으며 관련 시험을 PC에서 돌렸다. 사용자가 화면에서 볼 것: 오프닝에서 마차가 넘어질 때 마부의 공중 자세와 착지, 누운 자세의 손발, 늑대를 잡은 뒤 일어서는 방향.

## 2026-12-02 · 인물·소품 모델과 마부석 (Opus, warrior)

새 모델 12개를 적용했다. 숲 증거 2개, 결말 수의, 여관 간판, 단련 화면의 모루·망치·갑옷 3종, 마부·할리안·견습 엘레나다. 오프닝의 마부는 새로 붙인 마부석에 앉아 있다가 마차와 함께 튕겨 나간다. 할리안(`chief-son`)과 견습 엘레나(`apprentice-elena`)는 등록만 했다. 지금 쓰는 장면은 없다. 사용자 결정(11:07): 견습 엘레나는 회상 장면과 2장 플레이어블에 쓴다. 2장은 마차에서 마부와 다정하게 이야기하며 시작한다. 연출은 페이블이 맡고, 플레이어블 기능은 착수 전에 검토 보고를 한다. 사용자가 화면에서 볼 것: 오프닝 마부석과 앉은 자세, 마차가 넘어질 때 튕겨 나가는 연출, 숲 증거·결말 수의, 마을 여관 간판의 위치, 단련 화면의 모루·망치. 0038 고정 단계 재측정은 `.cache/handoff/opus-1202/measure-0038/Measure-0038.cmd`로 한다.

## 2026-12-02 · M08 결말 촬영

쓰러진 성녀부터 빈 제단까지 대사에 맞춰 카메라를 바꾸고, 발소리가 먼저 들린 뒤 비비앙을 보여 준다. 레터박스 자막을 읽는 중에도 결말을 건너뛸 수 있다. [촬영 및 편집 결정](ELENA-VIVIAN-CINEMATIC-PLAN.md)

## 2026-12-02 · 플레이 중 셰이더 만들기 (Opus, warrior, 배포 전)

2026-12-01 폰 기록(마물의 숲·대평원·마을 15분)에서 준비 셰이더 칸이 처음부터 가득 차(128) 540번 거절되어, 이미 준비한 늑대·고블린·그림자 끄기 변형을 맵을 오갈 때마다 다시 만들었다. 칸을 256, 보관을 160으로 늘리고, 양아버지·의자, 대평원 낙엽, 퀘스트 표식을 도착 덮개 뒤에서 준비한다. 폰 확인 전. 남은 큰 멈춤은 프레임 가드가 그림자를 끄는 전환(331ms)이고, 교전 중 상시 비용(19~21ms)은 측정 분해가 먼저다.

## 2026-12-01 · 엘레나 전투와 비비앙

성녀는 데스레이와 독구름을 번갈아 시전합니다. 마녀는 정면 8연발, 10초 독지대, 지옥의 손아귀를 사용하며 절반 체력에서 좀비 둘을 부릅니다. 비비앙은 M08 결말에서 키 1.65m의 실제 모델로 등장합니다. 이후 장면 편집안은 [엘레나·비비앙 연출 계획](ELENA-VIVIAN-CINEMATIC-PLAN.md)에 있습니다.

## 2026-12-01 · 성장과 전투 HUD

1레벨 최대 HP는 120, 레벨당 HP는 +10이며 20레벨 최대 HP는 310입니다. 레벨업 비용은 120 XP에서 시작해 단계마다 30씩 증가합니다. 기존 슬롯은 저장된 레벨과 레벨 내 진행률을 보존합니다. 전사의 스태미너는 HP 바로 아래 금색 선이고, 경험치는 그 아래 같은 폭의 보라색 바입니다.

## 2026-12-01 · 동굴 암벽과 지름길

동굴의 외벽·천장·지지 암반은 기존 카메라 충돌과 시야 차폐를 유지합니다. 타격점의 파편은 장면의 공용 접촉 효과 풀을 쓰며, 지름길 벽만 무너져 작은 돌더미 사이에 통로를 냅니다.

## 2026-12-01 · 쓰러진 나무의 재타격

쓰러진 나무의 추가 타격은 실제 나무 모델에서 미리 나눈 세 구간을 0.46초 동안 벌립니다. 줄기·가지·잎의 메시와 재질을 그대로 사용하고, 저장을 불러오면 정착 위치로 복원합니다.

## 2026-12-01 · 부분 붕괴, 점프 자세와 방어전

0.3의 새 저장과 기존 저장 모두 파괴 상태를 적용합니다. 민가·망루 부분 붕괴와 쓰러진 나무의 추가 파괴는 슬롯별로 복원되며, 일괄 복원은 조각과 파괴 기록을 함께 걷습니다. 정착한 조각에는 낙하 피해를 적용하지 않습니다. 먼지는 기존 3개 효과 슬롯을 돌려 쓰고, 조각은 원본 텍스처와 준비된 형상을 공유합니다.

대장장이에게 장비 제련을 요청하면 NPC 대화창에 장비 제작·장비 강화·대화 종료가 표시됩니다. 상점 안의 제련 버튼도 같은 선택지로 이어집니다. 제프리 방어전은 마을 북쪽 목책 바깥에서 진행하며, 일반 점프에서는 전사가 검끝을 낮추고 골반 아래로 발을 모읍니다.

## 2026-12-01 · 대화와 근접 시점, 붕괴 먼지

0.3의 최소 배율 기본값은 1.3배입니다. 도보 확대는 근접 한계에서 1인칭으로 이어지고 승마 근접 시점은 기수의 머리를 따라갑니다. 퀘스트 대화를 마치면 조작이 돌아오고, 상점과 숙박은 다음 상호작용에서 선택합니다. 양아버지는 의자에 검집 든 요아힘의 검을 기대 놓고, 손을 무릎에 얹은 채 대화 상대를 향해 고개를 돌립니다.

주인공 초상의 상반신을 넓게 보여주고 대화창 세로 여백을 줄였습니다. 스킬 설명은 배분 버튼 위에서 스크롤됩니다. 드롭 방패는 세워서 표시하며, 대평원의 검갈색 안내판을 걷었습니다. 승마 안내는 이동 중 Shift와 돌진 J를 표시합니다. 민가와 망루 붕괴 먼지는 모델의 폭·높이를 따릅니다.

## 2026-12-01 · 우두머리 송곳니검

우두머리 송곳니검은 일반 늑대 송곳니 검의 굽은 칼날을 검신 뿌리 기준으로 1.5배 키워 표시합니다. 일반 검과 손잡이 규격을 공유합니다.

## 2026-12-01 · 1인칭 전투와 검기 충돌

1인칭에서 체력과 스태미너를 고정 표시합니다. 눈높이는 발밑과 점프 높이를 따르며 베기의 상하 흔들림은 7cm 안으로 제한합니다. 실제 전사의 손·팔과 장비를 표시하고, 방패 방어와 사슬 사출을 왼손에 연결했습니다. 카메라 바로 앞 몬스터 표면과 외곽선을 함께 걷어 내며 큰 적을 사슬로 당길 때 시야 여유를 둡니다.

일반 강공격의 세 검기는 살아 있는 적을 밀고, 충분한 속도로 나무·돌·바위에 부딪히면 파괴 설정과 현재 슬롯의 파괴 기록을 따릅니다. 건물은 벽이 먼저 기울고 지붕 조각이 차례로 떨어집니다. 지면 접촉 때마다 한 건물당 최대 세 곳에서 흙먼지가 피며, 저장 복원 시에는 재생하지 않습니다.

## 2026-12-01 · 낱개 전리품, 검기 공격 방향, 파괴 잔해 외곽선

검기 준비 동작과 실제 발사 순간에 같은 규칙으로 표적을 선택합니다. 검기 비행 중에는 캐릭터나 카메라를 돌리지 않습니다. 파괴된 기물은 원래 풍경과 가까운 잔해가 같은 외곽선 예산을 공유합니다. 화면에 그린 파편만 외곽선을 그리고 복원·스트리밍 해제 때 등록을 정리합니다.

## 2026-12-01 · 상자 보상 무기의 등급별 외곽선

상자 보상 무기는 기본 공격력으로 등급을 정합니다. 5 이하는 일반, 6~9는 고급, 10~13은 희귀, 14~15는 영웅, 16 이상은 전설입니다. 무기의 윤곽은 공용 등급 색을 사용하고, NPC는 각 인물의 메시에서 잉크색을 지정합니다.

## 2026-12-01 · 원본 모델 잔해와 기물 일괄 복원

일반 기물도 원본 모델의 표면과 텍스처 좌표를 유지한 조각으로 무너집니다. 주변 잔해는 새 기물을 부수거나 카메라를 돌려도 남고, 멀리 갔다 돌아오면 저장된 기물 ID로 다시 표시합니다. 설정 → **환경 오브젝트**에서 파괴 허용을 끄면 공격과 충돌로 새 기물이 부서지지 않습니다. 기본은 켜짐이며 선택은 다음 실행에도 유지됩니다. 플레이 중 같은 메뉴의 **파괴된 기물 일괄 복원**을 누르고 확인하면 현재 슬롯의 모든 지역에서 원래 기물과 충돌이 돌아옵니다. 개봉한 상자의 보상과 퀘스트 진행 기록은 유지됩니다.

## 2026-12-01 · 검기 적중, 기물 파괴와 사슬 유지

검기는 첫 장애물에서 멈춘다. 지정 기물은 일반 검기 한 발에 피해 2, 일반 강공격 검기 세 발에 각각 피해 3을 받는다. 별빛 강타는 착탄 범위 안에서 다른 벽이 가로막지 않은 지정 기물을 한 번에 부순다. 검기가 적을 베면 접촉점에 칼자국과 섬광이 나타나고, 첫 적중에는 짧은 정지와 카메라 반동이 붙는다. 움직임 줄이기를 켜면 반동을 끈다.

빛의 사슬은 걸린 뒤 F나 사슬 버튼을 짧게 다시 눌러 푼다. 길게 조준해 놓으면 새 사슬을 던진다. 일반 적 한 마리는 계속 속박할 수 있고, 보스는 짧은 속박 뒤에 다시 행동한다. 엘레나는 속박에 면역이다. 한 번 던질 때 스태미나 15를 소모하며 유지 비용은 없다. 대화·컷씬·맵 이동·사망·승마 때는 자동으로 놓는다.

## 2026-12-01 · 검기 유도와 대평원 기물 파괴

검기는 발사 순간 사거리 안에서 가장 가까운 적을 선정한다. 비행 중에는 초당 270도까지 방향을 바꾸며, 대상이 사라지면 마지막 방향을 유지한다. 일반 강공격 3발은 각각 대상을 선정한다. 대평원의 지정 기물 다섯 곳도 기존 저장 슬롯과 잔해 길찾기를 사용한다.

## 2026-11-30 · 리소스 목록 로딩 복구

리소스 목록은 같은 문서에서 성공한 URL을 재사용한다. 서버의 Retry-After와 기존 로딩 기한을 지키며 재시도 대기는 합계 3초 이내다. 진단 manifestReads에 실제 추가 요청 횟수, 최근 상태, 마지막 실패 파일명과 시도 번호를 기록한다. 실기기 제보의 503 발행 주체는 미확정이다.

## 2026-11-30 · 승마 중 상태창 전신

출하 전사 모델을 844×390 및 1280×720에서 투영했다. 두 크기에서 승마 상태창의 외곽이 도보 전신과 일치했다. 상태·스킬·탈것을 각 4회 오간 뒤 자세와 카메라가 복원되고 장면 자원 수가 유지됐다. 실기기 화면은 추가 확인 대상이다.

## 2026-11-30 · 기물 파괴와 전투 조작

- 마을 민가·참나무, 숲의 돌·바위, 동굴의 벽에 실제 모델 파편과 저장 가능한 통로를 연결했다. 열린 통로는 플레이어와 몬스터가 함께 사용하고, 큰 잔해는 충돌에 남는다.
- 사슬 이동 조준과 발사, 점프·공격 연타 탈출, 검기 강화와 일반 강공격 3연발, 바위 위 착지, 상태·가방 버튼 분리를 적용했다.
- PC·터치 입력은 게임 로직으로 검사했다. 실제 휴대폰에서 붕괴 순간의 프레임 시간과 조작감은 추가 확인 대상이다.

## 2026-11-30 · 아스트라 인계 작업 통합

- 빛의 사슬 2차, 점프와 검기를 통합했다. 사슬은 전사와 적의 질량에 따라 두 몸을 동시에 당긴다. 점프 6종 중 이륙·체공·착지를 갱신했다. 검기는 실제 전사 리그로 손 위치와 팔꿈치 범위를 확인했다.
- 확인 범위는 Blender 모델, Node 출하 리그·게임 로직, 맵 왕복 수명 검사다. 폰 실기기에서 조준 감도·착지·연속 검기의 손맛은 확인이 남아 있다.

## 2026-11-30 18:15 · Opus → 아스트라 인수인계 (공개 b94ed3fb)

- **먼저 `Docs/0.3/HANDOFF-2026-11-30.md`를 읽는다.** 진행 중 작업 3개(빛의 사슬 2차 `opus/chain-aim`, 점프 자세·시간차 `opus/jump-stagger`, 검기 `opus/sword-wave`)는 warrior 미반영이며 번들 `.cache/handoff/opus-1130/handoff-1130.bundle`로 넘긴다.
- 공개 b94ed3fb: 빛의 사슬 1차, 엘레나 마녀 팔다리·클리어 연출, 점프 전체 + 블렌더 점프 클립 6종(배포판에서 붙는 것 확인), 동굴 끊김 2곳.

## 2026-11-30 · Opus · 빛의 사슬 2차 (opus/chain-aim, 공개 전)

- 사슬 보이기·적 감기·길게 조준·벽/땅/절벽 끌려가기·매달림·낙법·공중 재발사 구현, 시험 통과(`v03-light-chain` 26, `v03-light-chain-rig` 1, `v03-jump` 16). 미확인(실화면): 조준점·고리·매달림 자세·구르기. 남은 것: 맵 왕복 누수 검사, 비행 중 길찾기 할당, 절벽 위 착지.

## 2026-11-30 17:00 · Opus · 공개 a5e6dc4a 이후

- 사용자 확인(공개 a5e6dc4a): 별빛 강타 1/3, 제프리 숲 등장, 빛무리 안내 정상.
- 제프리 방어 등장 위치·단계 감사 수정(warrior). 에이전트 진행: 빛의 사슬, 점프(조작·블렌더 모션), 엘레나 클리어 연출·팔, 동굴 끊김, 검기. 칼자국·접촉 섬광 완료(opus/hit-marks).
- 운영: 수정마다 배포 후 내장 브라우저로 확인(사용자 승인). 5분마다 보고.

## 2026-11-30 · Opus · 빛의 사슬 (opus/light-chain, 공개 전)

- 방패 자리 장비 `light-chain`: 방패 버튼으로 사슬을 던져 적을 속박하고 무게로 끌어오거나 끌려가며, 나무·바위에 걸면 날아간다. 공용 보류 훅 `BossEncounter.holdExternally`. 시험 `tests/v03-light-chain.test.js` 13개.
- 미확인(실화면): 사슬·손 고리의 모양과 크기, 던지기 자세(방패 밀치기 클립 0.55~1.3초), 버튼 위 사슬 표시. 아이콘 전용 그림 필요(ASSETS 요청 후보).

## 2026-11-30 · Opus · 엘레나 변신 컷 팔다리 (브랜치 opus/elena-limbs, 공개 전)

- 성녀 몸에서 뻗는 팔을 비탄의 마녀 모델의 팔 2종·앞다리를 잘라 만든 것으로 바꿈(`elena-limbs-cut.js`, `elena-limbs.js`, `elena-fight.js` 턴 컷 연결 3줄). 22개 3드로·22,184면, 새 텍스처 없음. 마녀 모델이 아직 없으면 기존 블록 팔.
- 미확인(실화면): 팔다리 크기·두께와 잘린 단면이 성녀 몸 안에 숨는지, 쓰러지는 성녀와 기준점(발 기준 세로 배치, 블록 팔과 같은 구도)이 맞는지, 동굴 어둠 속 밝기, 폰 프레임.

## 2026-11-30 16:10 · Opus · 0.3 주소·제프리 등장 (warrior)

- 0.3 주소에서 `release=moonforest-0.2` 제거(`release-route.js`), 제프리 숲 등장 걷기(`story.js` `walkInRoute`/`walkIn`, `cast-models.js` `walkTo via`). 배포 대기.
- 빛무리 앞서 가기·PC 보상 알림 위치, 드랍 그림 테두리 잘림(동굴)도 warrior에 올림.
- 결정 대기(사용자): 타격감 묶음 순서(칼자국·섬광 → 날아감·부딪힘 → 기물 부서짐 → 검기 추천).
- 남은 사용자 요청: 동굴 안 드랍 등급 테두리, 숲·동굴 PC 성능 기록 분석, 엘레나 클리어 연출(크게 돌며 전신 무너짐, 여운). 뻗는 손을 엘레나 팔다리로 → 위 항목.

## 2026-11-30 16:00 · Opus · 별빛 강타 1/3 기준 (warrior, 공개 6514e438)

- 누름 게이지 1/3 전에 놓으면 일반 강공격(멈췄던 웅크림에서 그대로 이어서 휘두름, 피해도 일반 강공격과 같음). 1/3부터 빛(검빛·전사 빛·캐릭터 아래 게이지)과 슬로우·확대가 시작되고, 놓으면 별빛 강타. 피해 보너스는 1/3~끝에 나눠 오른다.
- 버튼 둘레 고리는 그대로 누른 시간 전체(3초)를 보여 준다. 게이지 기준은 `great-attack.js`의 `STARFALL_FROM`/`starfallGather`.
- 6c21f353(강공격 누름 유지·빛무리)과 함께 warrior에만 있다. 배포는 사용자 지시 대기.

## 2026-11-30 15:30 · Opus · 사용자 2차 지적 반영 (warrior, 공개 f9d347f3)

- 드랍 테두리를 아이템 윤곽선으로(그림·검·방패·모델 모두), 드랍이 떠서 흔들림, 마차 바퀴 테 포함·바닥 뚫림 제거. 그림 윤곽선 셰이더는 공개본 화면에 얹어 컴파일·모양 확인(10px).

## 2026-11-30 14:50 · Opus · 공개 f9d347f3 (사용자 지시 배포): 드랍 그림·등급 테두리·마차 바퀴·말 발걸음

- 배포본 확인(내장 브라우저, 새로하기): 오프닝에서 바퀴 2축이 잘려 굴러감(허브 회전값이 이동 중 계속 바뀜), 말 걷기 재생 1.22배, 몬스터 처치 드랍 4개가 그림+등급 테두리+고리로 보임. 사용자가 본 검은 네모·미끄러지는 바퀴는 배포 전 공개본(c0b443e8) 화면이었다.

- 사용자 지적: 드랍이 검은 네모, 물약 모델이 사라짐, 오프닝 마차 바퀴가 안 돎, 말 발과 이동 거리가 안 맞음. 전부 고쳐 warrior에 올림(공개 전).
- 확인: 공개본 화면에 같은 재질·형상을 얹어 카드 그림·등급 테두리·고리 색을 확인(더하기 블렌딩은 바래서 정상 블렌딩으로). 바퀴 방향은 시험으로(굴러갈 때 바닥 접점이 뒤로). 오프닝 실화면은 미확인.
- 사용자 질문: 로컬 소켓 멀티플레이 → 검토 보고(가능, WebSocket 중계 또는 WebRTC, 호스트 권한, 1단계 2~3일·2단계 1~2주·3단계 2~4주). 결정 대기: 1단계 시제품 여부.

## 2026-11-30 12:40 · Opus · 공개 c0b443e8 (사용자 지시 배포)

- 공개 archer = c0b443e8: 아스트라 최적화(58fc9cb6·cd68c85c) + 엘레나 컷 + 제프리 목탑 길 쪽 + 여관 주인 여성·첫 만남 바로 퀘스트 대화. CI 성공.
- 내장 브라우저 확인(공개 c0b443e8): 이어하기 → 마을↔평원 4회 이동 실패 없음, 대장장이 실제 모델(블록 0개), 대사 chunk에 '여관 아주머니'. 엘레나 컷 실화면은 미확인.
- 사용자가 본 404·대장장이 블록은 아스트라 로컬 검수본(127.0.0.1:54487, 58fc9cb6 로컬 빌드)에서 났다. 실패 URL은 기록에 없음 → 원인 미확인.

## 2026-11-30 · 0.3 통합 출하

오퍼스 5d3b2c88과 최적화 검수본 58fc9cb6을 통합했다. 첫 실행·다시하기 용량 표기, 마차 연출 전투 표시 정리, 폰 기록 링크를 포함한다.

## 2026-11-30 · Astra · 0.3 최적화 검수 후보

- `1e663a5e` 기준으로 숲 궁수 첫 교전 셰이더 보관, 마을 펫 표시 전 준비, 별빛 강타 균열 만료, HUD 반복 갱신을 수정했다. 궁수·활만 출하용 무손실 Meshopt로 포장한다. 마을 그림자 정책은 기존 값을 사용한다.
- 인계 자료는 `.cache/handoff/astra-opt-1130/PERFORMANCE-RESULTS.md`다. 마을 세 시야의 폰 프레임, 궁수 첫 표시·첫 타격, JPEG를 대체할 마차·말 색상 후보는 실기기 검수 대상이다.

## 2026-11-30 11:15 · Opus · 엘레나 컷·제프리 위치 (warrior, 공개 1e663a5e)

- 공개 1e663a5e(archer) = 검수 13+1건 반영 + 드랍 그림 지연 로드 + 안티타일링 스위치(꺼짐). 내장 브라우저 확인: 첫 탑승 안내 3줄 정중앙·하차 무문구, 양아버지 위치·초상 구도, 대화 건너뛰기 없음, 대장간 메뉴.
- 이번 커밋: 엘레나 등장·변신·비비앙 컷(코드 효과, 모델 오면 교체) + 제프리를 목탑 길 쪽으로. 공개 전.
- 이어서: 여관 주인 성별(5개 언어)·첫 만남 바로 퀘스트 대화. 사용자 화면의 대장장이 블록·지역 이동 404는 로컬 서버(127.0.0.1:54487, main-BwvTLClf) 빌드에서 난 것 — 공개 1e663a5e에서 마을↔평원 2회 왕복해도 404 없음·대장장이 실제 모델(내장 브라우저). 실패한 URL은 기록에 없어 미확인.
- 사용자에게 요청한 모델(사용자가 직접 생성): 비비앙, 솟는 손·팔 무리, 엘레나 머리 감싸기 모션(ASSETS 2·17·모션).
- 안티타일링: 사용자 판정 효과 없음 → 적용 안 함. 미확인: 스태미나 부족 가이드·드랍 카드·단련 화면의 실화면(재료·상자 없이 띄울 수 없음, 시험으로만 확인).

## 2026-11-30 11:30 · Opus · 사용자 검수 13+1건 (warrior, 공개 7ef50bf0)

- 공개는 7ef50bf0 그대로. warrior: 엘레나 결말 구도 78b364cd·5501d5fc(아스트라 실화면 0027 대기) + 검수 반영 2커밋.
- 반영: 1 대화 건너뛰기 제거 · 2 가이드 정중앙 · 3 여관주인 장부 · 5 말은 양아버지 · 8 양아버지 초상 구도 · 9 양아버지 위치 · 10 제프리 정문 목탑·첫 인사 · 11 탑승 안내 1회 · 12·13 대장간 실제 검·망치 방향 · 14 드랍 실제 모델/그림 카드.
- 남은 것: 4 안티타일링(비용만 답함, 적용은 결정 대기), 6·7 엘레나 등장·변신·비비앙 연출(구성안 보고, 모델 요청 결정 대기). 사용자 지시: 화면 조작 금지(평일), 브라우저 검수는 Claude 데스크톱 내장 브라우저로.
- 시험: VM에서 관련 시험 전부 통과(셸 37, 드랍·장비·대장간 포함). `v03-town-item-icons`는 vite 없음으로 원래 실패.

## 2026-11-29 23:40 · Opus · 엘레나 결말 원작화(비비앙 개입) + 0023 지적 4건 (warrior, 공개 5b34ef3a)

- 공개 5b34ef3a = 3ec232dd + 고블린 멈춤 핫픽스(아스트라 배포). warrior 09d5f569의 엘레나 결말 2줄은 원작과 달라 아스트라에게 공개 보류 요청.
- 이번 커밋: 비비앙 개입 장면, 조우·여관 결말 대사 정합, M08 뒤 동굴 엘레나 미등장, 0023 4건. 아스트라 검수 0024.
- 이야기 정합 기준: 엘레나는 죽지 않고 비비앙이 요아힘 시신과 함께 데려간다(CAVE-DUNGEON-BRIEF). 2장 일지(안쪽 방의 요아힘, 할리안의 독침, "이 방에 들어온다면")와 맞음.

## 2026-11-29 21:40 · Opus · 엘레나 전투 단계 + 고블린 멈춤 핫픽스

- 공개 3ec232dd는 숲 고블린 첫 타격에서 멈춘다(아스트라 0022 재현). 핫픽스 갈래 `claude/hotfix-goblin-freeze`(5b34ef3a = 3ec232dd + 수정)를 아스트라에 배포 요청. warrior 1a682e84에도 같은 수정.
- warrior 다음 커밋: 엘레나 전투 단계(elena-fight.js), 전신 초상 배치. 아스트라 실화면 검수 0023.
- 0022 결과: 1·2·4·6·8 통과, 3 곰 팁은 처치 뒤 목표 첫 프레임까지 남음(233ms), 5 터치 초상 가림 → 이번에 수정, 7 고블린 멈춤 → 핫픽스.

## 2026-11-29 19:00 · Opus · 아스트라 실플레이(0020) 후속 (warrior, 공개 3ec232dd)

- 공개 3ec232dd(사용자 지시 배포): 피해 숫자 겹침(U53)·Critical 표기·U41·U42까지.
- warrior에 더한 것: 양아버지 초상(99fb18a2, 아스트라 생성 후보 1번, 원본 1dd82c74) · 0020 후속 묶음(강공격 숫자 8px, 위 가운데 줄 순서·로딩 중 보류, 단계 팁 정리, 엘레나 1페이즈 마무리 문구, 대화 상대 앞 나무 흐림, 스트리밍 표시, 이름표 한 줄, M12 제목). 아스트라 검수 요청 0022.
- 남은 0020 항목: 엘레나 2페이즈 동안 목표 "마주하기 (0/1)"(문구 결정), 곰 등장 안내가 곰 얼굴을 가림, 좁은 PC(<617px) 물약·WASD 겹침, 마을 경계 65초 이동 잠김(QA 순간이동에서만, 실제 도보 재현 전), rail-fence LOD 2 준비 시간 초과(재시도 없음), 넘어진 마차 견인봉 관통 5/63프레임.

## 2026-11-29 17:50 · 공개 64dcc255 (아스트라 배포, CI 46243509993 성공)

- 공개 = c65855ba + 0019 안내 위치(bdb6245b) + 시험 수정(64dcc255; 626fb170의 짧은 단련 문구를 언어 시험이 못 찾아 CI 실패했던 것). 주소 https://ranke0802.github.io/moonforest/ArcherPreviewSite/moonforest-0.3.html?rev=64dcc255
- 공개에 든 것: 대화 건너뛰기(U21~23), 상점 이유·거래 반응(U24·25), 컷신 HUD 숨김(U26·0016), 첫 전투 안내(U27·0019), 전투 팁 폭(U29), 이어하기 로딩 표시(U31), 보스 바(U33), 타이틀 고리(U37), 화면 밖 말풍선(U40), 말 부르기 자리(U47), 다듬기(U51·52·54·57·59), 승인 효과음(0017·0018).
- warrior에만 있는 다음 묶음(아스트라 검수 전): U50 389b1603 · U56 b0844490 · U58 fa52d894 · U43 06af9d0a · U02 837ccd6d · U36 f0f68876 · U11 72b25637. warrior의 0019는 4d98681f(공개본과 같은 내용).

## 2026-11-29 17:30 · Opus · UX 체크리스트 이어서 (warrior 06af9d0a, 공개 f171139b)

- 아스트라: f03f4c18(0018) 통과, c65855ba(U37) 통과. 공개 판정에 남은 것은 첫 늑대 전투 두 화면(PC 1280×720·터치 760×350) — 사용자가 주말 동안 아스트라 전용 Chrome 자동 플레이를 허용(평일 09~18시 금지 유지). 0015 상점 문구 50화면은 Opus가 잘림 0 확인.
- 그 뒤 warrior: 389b1603 U50 상점 창 높이 고정 · b0844490 U56 설정의 0.2 장비 숨김 · fa52d894 U58 풍경 거리 3단계 · 06af9d0a U43 망토 옆 링크. 다음 묶음 검수 대상.
- 화면에서만 판단되는 U41·U42·U45·U48·U49·U53은 `.cache/handoff/opus-asks/1129-visual-captures.md`로 아스트라 캡처 요청.
- U48 양아버지 초상은 원화가 없다(ASSETS.md 원화 요청 2). U46 마부 3D 모델과 초상 불일치는 모델 쪽(대장장이 모델 재사용) 문제.
- 시험 환경 메모: VM 워크트리에서 `v03-player-texture`의 2K 자원 색인 시험, 출하 모델 시험 4개, `v03-town-item-icons`(vite 없음)는 원래부터 실패(마운트 public과 색인 차이). 변경 전 커밋에서도 같음.

## 2026-11-29 13:10 · Opus · 플레이테스트 UX 묶음 + 승인 효과음 (warrior 09edc990, 공개 f171139b)

- 공개 `f171139b`(아스트라 12:10): 0.3 허수아비 제거·충돌, 길 경계 2m(U20). 그 뒤 warrior에 쌓인 것: 대화 건너뛰기(U21~23), 상점 이유·거래 반응(U24·25), 컷신 HUD(U26), 튜토리얼 글자 위치(U27), 이어하기 로딩 카드(U31), 보스 막대 퀘스트 접기(U33), 전투 팁 폭(U29), 말풍선(U40), 다듬기(U51·52·54·57·59), 말 부르기(U47), 승인 효과음(+0017 수정).
- 체크리스트 `.cache/handoff/UX-CHECKLIST.md`. 결정 대기 6개(U28·32·34·35·38·39)는 `DECISIONS.md` 11/29 12:40. 청취 대기: 퀘스트 완료 소리(`opus-wip/1129-quest-lower`), 말 질주 숨소리(`opus-wip/1129-gallop-breath`).
- HUD 위치 검증법: 클라우드에서 실제 CSS 전부 + play-hud.js를 Chrome(Playwright)에 올려 픽셀로 잼(3D 장면 위는 아스트라 실화면).
- PC C: 디스크가 가득(12:38, 남은 공간 0 → 약 110MB). 공유 폴더 쓰기가 실패할 수 있어 패치는 base64로 클라우드에 옮겨 푸시했다.

## 2026-11-29 08:50 · 0004 터치 그림자 캐시 기본 켬 후보 (warrior, 미배포)

- 0003 실화면 재검수 통과(아스트라 `shadow-cache-62e3d7df/RETEST.md`). 0.3 터치 + URL 설정 없음 → 캐시 켬. 아스트라가 터치 실제 켜짐·`?shadowcache=0`·PC 기본값을 확인한 뒤 배포를 정한다.
- 유저 입장 플레이 점검 진행 중: `.cache/handoff/PLAYTEST-1129.md`(내장 브라우저 창이 숨겨져 1~4fps라 오프닝 전투에서 멈춤).

## 2026-11-29 08:10 · 지휘 아스트라 · 0003 그림자 캐시 수정 후보 (warrior, 미배포)

- 지휘권은 아스트라(`.cache/handoff/requests/0002-handover-command.md`). 사용자는 Claude 창으로만 말하고, 아스트라의 응답은 Claude가 요청 파일에서 읽어 전한다.
- 0001 결과: 캐시를 켜면 첫걸음에 참나무 537 그림자가 사라짐(실화면 재현). 원인: 패스별 인스턴스 버퍼 + 메시당 하나인 VAO 캐시(효과 키) → 같은 그림자 효과를 쓰는 캐시·실시간 패스가 서로의 인스턴스 버퍼로 그림. Node에서 VAO를 흉내 내 재현(`tests/static-shadow-cache-vao.test.js`).
- 수정 후보: `isolateCachedVertexArrays`(캐시 패스 전용 VAO). 기본값은 그대로(캐시 꺼짐). 아스트라가 첫걸음·정지 재갱신·승마 북문을 다시 찍어 기본 켬 여부를 정한다.

## 2026-11-29 07:00 · 인수인계 (Fable → 다음 세션/모델)

- **먼저 `Docs/0.3/PLAYBOOK.md`를 읽는다.** 사용자 결정은 `.cache/handoff/DECISIONS.md`, 체크리스트는 `.cache/handoff/NOV24-RPG-CHECKLIST.md`.
- 공개 `7c154485`(archer). `warrior`는 그 위에 문서 커밋만 있다.
- 사용자 지시로 할 일(순서): ① 마을 정적 그림자 캐시 — 깜빡임 원인 경로(`astra-play-61bda196/review-47b4cd1f/SHADOW-CACHE.md`) 수정 후 0.3 터치 기본 켜기 ② 살 수 없는 상품 "골드 부족" 표시 + 구매·제작 성공 반응 ③ 협업 요청 폴더(`.cache/handoff/requests/`) ④ **마녀의 동굴 리모델링 + 던전화** — `Docs/0.3/CAVE-REMODEL-PLAN.md`의 0단계(조사·설계안·승인)부터 ⑤ 숲 진영 셰이더 프로그램 유지(원인 확인됨: `WARM-PROFILE.md`) ⑥ 아이폰 마을 프레임(`IPHONE-FPS-1129.md`).
- 답 대기: 효과음 15개 채택·반려(사용자가 듣고 검토 중), 동굴 질문 3개(기본값으로 진행 가능 — 계획 문서 참고).
- 보류: 보스 난이도·곰 등장, 난이도 "쉬움"·게임패드.

## 2026-11-29 · 47b4cd1f 검수(아스트라) 결함 3건 수정 (warrior, 미배포)

- 검수 `astra-play-61bda196/review-47b4cd1f/REVIEW.md`: 배포 보류. ① 디코더 묶음 전송 중 `dispose()`가 함께 실린 작업을 끝내지 않아 45초 뒤 시간 초과로 끝남 ② 화질을 내리는 도중 무거운 구간(모델 준비)이 끼면 되돌아갈 단계를 잘못 기억해 5단계에 머묾 ③ 화면 상한 판정 뒤 28fps(35.7ms 고정)가 재하향 기준에 안 걸림.
- 수정: ① `dispose()`가 실린 작업도 즉시 종료 ② 되돌아갈 단계 = 프레임이 한 칸 간격으로 오던 마지막 때의 단계(없으면 시작 단계) ③ 상한 아래에서는 재하향 기준을 평균 6%·늦은 프레임 15%로 좁힘(평소 10%·20%).
- 검수에서 확인된 효과(PC Chrome, 실제 0.3, 대평원 첫 진입): 몬스터 7종 모델 읽기 7.65 → 3.60초, 디코더 전송 6,372 → 89회, 큐 대기 p50 4.7초 → 0.45초, 시작→플레이 10.0 → 8.5초. Windows WebKit 대평원은 기준본이 45초 디코더 시간 초과였고 후보는 20초에 준비. 모델 8개의 해제 결과 SHA-256 동일.
- 마을 그림자 캐시 조사(`SHADOW-CACHE.md`): 켜면 도보 중 그림자 제출 310k → 127k 삼각형·40 → 19회. PC의 프레임 시간 개선은 일정하지 않음. 짧은 도보·승마에서 깜빡임은 관측되지 않았으나 최신 iOS/S23에서 기본 복원할 시각 근거는 부족 → 사용자 결정 대기(`?shadowcache=1`로 기기에서 비교 가능).
- 참고: 11/29 아이폰 기록의 대평원 2초 구간 64개 중 21개가 평균 36.7ms를 넘었다(30에도 못 미친 구간). 상한을 인식해도 그 기기 상태에서는 화질이 다시 내려갈 수 있다.

## 2026-11-29 · 아이폰 30Hz 기록 분석 → 화면 상한 오판 수정 · 모델 디코더 묶음 전송 (warrior, 미배포)

- 아이폰 기록 11/29 02:38(빌드 44ac24f9) 분석: `.cache/handoff/IPHONE-FPS-1129.md`. 293초 내내 30Hz 이상으로 프레임이 오지 않았고(작업 12ms 미만인 85초도 30.0fps), 고정 연산 측정값이 3 → 6ms(기기 CPU 약 2배 느림). 같은 기기의 11/28 00:39·13:30 기록은 대평원 60Hz. 게임에 30프레임 제한은 없다. 기기 쪽 원인(저전력 모드 여부)은 기록으로 판별 불가 — 사용자 확인 대기.
- 그 기록에서 프레임 가드가 33ms 간격을 "느림"으로 읽어 18초 만에 0 → 6단계(그림자 꺼짐)로 내렸다. 단계마다 평균 33.2~33.9ms로 변화 없음, 대평원 작업은 8~12ms.
- 수정(`adaptive-performance.js`): 한 구간의 프레임 대부분이 두 프레임 칸(33.3ms)에 붙어 있고 프레임 자체 작업이 한 칸에 들어가는데, 일반 단계를 끝까지 내려도 그대로면 화면 상한으로 판정 → 시작 단계로 되돌리고 두 칸을 목표로 삼는다. 프레임이 다시 빨리 오면 해제. 작업이 한 칸을 넘는 경우(S23 11/27)는 이전처럼 지속 저하 단계로 간다. `frame-loop.js`가 직전 프레임 작업 시간(`workMs`)을 재서 넘긴다. 기록의 `adaptive.displayCapSlots`, 이력 사유 `display-cap`.
- 마을은 상한이 없던 두 기록에서도 26~32fps(장면 CPU 12~18ms/프레임). 원인 커밋 미확정 — 아스트라가 날짜별 빌드로 이분 중(`astra-play-61bda196/village-bisect/`).
- 모델 디코더(`meshopt-worker-supervisor.js`): 작은 작업(32KiB 이하)을 한 메시지에 최대 128개·512KiB까지 묶어 보낸다. 근거: 대평원 첫 진입에서 6,356건이 한 건씩 오가며 각 0.5~0.8초 대기(실제 해제 합 21ms). 실제 디코더 워커에서 700건이 10개 이하 메시지로 바이트 동일.
- 44ac24f9 검수(배포됨): 대평원 도착의 중복 격자 계산 6건 모두 1 → 0회, 3배 감속 최장 프레임 417 → 150ms·500 → 71ms.
- 확인된 다음 원인(미수정): 숲 진영 준비용 개체가 사라질 때 셰이더 프로그램이 엔진 캐시에서 제거됨(`keepPrograms=false`) → 정찰대 접근 시 플레이 중 재컴파일, 재방문마다 재컴파일.
- 확인 못 한 것: 두 수정의 실기기·브라우저 효과.

## 2026-11-29 · 지역 이동 병목 분해(아스트라) → 대평원 도착의 두 번째 길찾기 격자 계산 제거 (warrior, 미배포)

- 분해 측정: `.cache/handoff/astra-play-61bda196/travel-breakdown-0a986d5d/TRAVEL-BREAKDOWN.md` (실제 게임, Chrome 기본 / 3배 감속).
  - 대평원 첫 진입 몬스터 2,975 / 6,881ms: 종 7개의 모델 읽기(각 0.8~1.4초, 병렬, 외부 버퍼 163개·Meshopt 작업 1,200여 건)와 숨은 개체 셰이더 준비(우두머리 늑대 942ms, 곰 577ms, 여우 305ms, 직렬). 무리 배치 준비는 115 / 209ms.
  - 숲 진영: 방문마다 고블린 4종을 다시 읽고(각 45~64ms) 숨은 개체를 다시 준비(각 80~87ms; 3배 감속 437~613ms). 첫 방문의 전사만 629ms(셰이더).
  - 대평원 편집 맵 400~430ms: 길찾기 격자 82~91ms, 모델 읽기 67~75ms, 외곽선 36ms, 미분류 약 200ms.
  - 도착 대기: 매끄러운 프레임 12장 = 최소 210ms, 안정화 100ms. 3배 감속 숲→대평원에서는 2,806ms(62프레임)까지 늘었다.
  - 아이폰 마을 30fps: 그리기 제출 1.96 → 5.38ms, 호출 84 → 108회, 삼각형 0.75M → 1.27M. 어느 커밋에서 생겼는지는 미확정.
- **확인된 원인 1건**: 대평원에 들어오면 이야기 마차(충돌 없음)가 편집 맵 직후 따로 커밋되고, 그 커밋이 길찾기 격자를 전부 다시 계산했다(기본 79~110ms, 3배 감속 326~389ms). 이 계산이 도착 대기 중의 느린 프레임(417~700ms)과 겹쳤고 연속 프레임 조건을 초기화했다.
- 수정: 충돌체·제거된 기본 충돌체가 직전 커밋과 같으면 이미 게시한 길찾기를 그대로 둔다(`authored-placement-runtime.js` `_publishNavigation`, 0.3·동굴 제외·동굴 clearance 편집 제외). `stats.navigationReused`에 횟수.
- 확인 못 한 것: 실제 게임에서 도착 대기·긴 프레임이 얼마나 줄었는지(아스트라 검수 대상).

## 2026-11-29 · 지역 이동 — 로딩 화면 유지로 확정 (사용자 결정)

- 사용자(00:11): "걍 구조변경 하지말자 / 로딩 있는 상태로 ㄱ". 새 맵을 미리 지어 두는 구조 변경은 하지 않는다. 목표는 로딩 화면이 있는 상태에서 그 시간을 줄이는 것.
- 조용한 이동(로딩 화면 미루기 + 떠나는 화면 붙잡기)은 기본 꺼짐으로 바꿨다(`QUIET_TRAVEL_DEFAULT_MS=0`). PC의 한 방향에서만 가끔 성립했고 붙잡은 화면 위에서 HUD가 따로 바뀌는 문제가 있었다. 코드는 남겨 두고 `?quiet=1200`으로 검수할 수 있다.
- 공개본 bdc1afdd(11/28 23:30경, CI 성공): 지형 워커, 가려진 동안 준비 대기 제거 등. 대조 6회에서 3배 감속 긴 프레임은 변경과 분리되지 않았다(기본 100~120ms, `?cover=0` 87~167ms).
- 남은 병목(아스트라 실측, PC 기본 속도): 대평원 첫 진입 몬스터 종 준비 3.4초(접속당 1회), 숲 진영 0.7초(방문마다 모델을 다시 읽음), 대평원 편집 맵 0.55초·풍경 0.3초, 도착 대기(매끄러운 프레임 12장) 0.2~0.6초 + 안정화 0.1초, 마을 이야기 주민 0.29초. 도착 직후 긴 프레임의 스택: 그림자 없는 셰이더 변형 준비, 길찾기 격자 계산.

## 2026-11-28 · 지역 이동 — 아스트라 재측정(db1c96d6) (warrior, 미배포)

- 재측정(`next-map-db1c96d6/ROAD-REVIEW.md`, Chrome 기본 CPU, 실제 게임 16회, e2efa4c5 → db1c96d6 중앙값): 대평원 재방문 2,880 → 1,816ms(몬스터 808 → 55), 숲 2,546 → 1,329ms(진영 1,789 → 693), 마을 1,188 → 990ms. 대평원 첫 진입 7,095 → 6,503ms(몬스터 첫 준비 3.4초가 남음). 16회 모두 직전 후보보다 짧음.
- 조용한 이동: 2바퀴째 승마 대평원→마을 1회가 로딩 화면 없이 916ms에 도착(quietTravels 1 / quietArrivals 1 / quietCurtains 0). 나머지 15회는 로딩 화면. 로딩 화면이 뜨는 순간 사본 0개 확인.
- **배포 보류 사유**: Chrome CPU 3배 감속에서 승마 마을→대평원 도착 직후 긴 프레임 1회(283ms, 재실행 167ms; 직전 후보는 83ms 1회). 기본 CPU의 같은 경로 최대는 33ms. 원인 미확인(변경과의 인과 미확인). 대조용 `?cover=0`(준비 대기 제거 끔) 추가, 아스트라에게 반복 대조 요청.
- 3배 감속에서는 조용한 이동 0회(마을 복귀 3.2~3.6초). 전화기에서 화면 없이 넘어가려면 지금 구조(이전 맵 해제 → 새 맵 생성)로는 부족하다.
- 남은 시간(기본 CPU, 재방문): 대평원 = 편집 맵 546 + 풍경 301 + arrival 619(대부분 매끄러운 프레임 12장 대기) + 안정화 105. 숲 = 진영 693 + arrival 대기. 마을 = 이야기 주민 288 + arrival 대기 약 200 + 안정화 100.

## 2026-11-28 · 지역 이동 — 아스트라 재검수(e2efa4c5) 반영 (warrior, 미배포)

- 재검수(`next-map-e2efa4c5/ROAD-REVIEW.md`): **배포 보류.** 결함 1건 — 조용한 이동이 한도를 넘겨 로딩 화면이 뜬 뒤에도 화면 사본이 도착 때까지 DOM에 남음(실측 11.06초, 약 3.6MiB). → 로딩 화면이 뜨는 순간 제거하도록 수정.
- 확인된 것: 0.2·0.3 vite 빌드 통과, 지형 워커가 Chrome·WebKit 운영 빌드에서 동작(도착 지형 구간 16회 모두 0~0.2ms), 워커를 막으면 행 단위 경로(3배 감속 2.6~2.7초), 사본이 검게 찍힌 경우 없음(Chromium DPR 3, WebKit DPR 2·3), 사본 아래 터치 통과, 실패 시 즉시 제거, 추가 렌더 3~11ms·중첩 없음, 덜 만들어진 도착 장면·말 사라짐은 더 보이지 않음.
- **기본값으로는 조용한 이동 0회.** 같은 접속 16회(도보·승마 × 4방향 × 2바퀴) 모두 로딩 화면. 가장 빠른 대평원→마을이 1,072~1,403ms로 진입 기준 1,020ms를 넘는다. 대평원 도착 2.5~3.4초, 숲 도착 2.3~2.9초.
- 남은 표시 문제: 사본이 떠 있는 동안 HUD가 따로 바뀜(HP가 사라지고 승마 버튼이 도보 공격·방어 버튼으로 잠깐 보임).
- 다음: c5d30f3a(가려진 동안 준비 대기 제거)의 실제 게임 재측정 → 남는 시간으로 다음 대상 결정.

## 2026-11-28 · 지역 이동 — 가려진 동안의 준비 대기 제거 (warrior, 미배포)

- 측정(Node, 60Hz 프레임을 흉내 낸 하네스, 텍스처 없는 모델): 숲 진영 4종 준비 1,068ms·프레임 대기 50회 → 280ms·0회. 동굴 2종 442ms·22회 → 98ms·0회. 실제 브라우저 수치는 미확인(아스트라 검수 대상). 아스트라가 잰 실제 게임의 숲 진영 준비는 1.87~2.56초였다.
- 원인: 맵 이동 중에도 준비 작업이 플레이 중 규칙(첫 경계와 1.5ms 초과마다 프레임 대기, 프레임당 공유 예산)을 따랐다. 풍경 첫 로드에서 고친 것(a9b9ac2f)과 같은 종류.
- 수정: `coverPreparation()`을 잡고 있는 동안 `createBossPreparation`이 프레임 대신 태스크로 양보, 8ms 조각, 공유 프레임 예산 미사용. 경계마다 다시 읽으므로 화면이 나오면 즉시 원래대로. 자기 `frame`을 넘긴 호출자는 그대로. `next-map-prefetch`가 `travel()`에서 잡고 `arrived()`/`cancel()`/`dispose()`에서 놓는다(0.3 맵 이동 전체에 적용: 몬스터 준비, 진영, 이야기 주민, 금화 표시 등).
- 확인 못 한 것: 브라우저에서의 실제 단축 폭, 가려진 동안 8ms 조각이 도착 직후 프레임에 주는 영향.

## 2026-11-28 · 지역 이동 — 아스트라 실제 게임 검수(c4e1986f) 반영, 미배포

- 검수 결과(`.cache/handoff/astra-play-61bda196/next-map-c4e1986f/ROAD-REVIEW.md`): **배포 보류.** 실제 게임 8회(도보·승마 × 4방향) 중 로딩 화면 없이 도착은 대평원→마을 2회(약 1초)뿐, 6회는 로딩 화면이 떴다. 결함: 로딩 화면을 미루는 동안 덜 만들어진 도착 장면이 보임(땅보다 캐릭터가 먼저, 숲 진입 승마에서 말이 잠깐 사라짐). 손을 떼지 않은 조이스틱 입력과 소리는 이어졌다.
- 실제 게임(감속 없는 PC)에서 남은 시간: 대평원 몬스터 준비 0.73~0.87초(첫 방문 5.3초), 숲의 챕터 주민·진영 1.87~2.56초, 대평원 편집 맵 0.54~0.69초, 풍경 0.15~0.85초, 이야기 주민 0.3~0.9초. 감속 Chrome의 첫 진입 지형은 0.85~1.61초, 길찾기 격자 0.21~0.65초.
- 이번 반영(warrior, 미배포):
  1. 떠나는 화면 붙잡기 — `quietFor()`가 맵을 해체하기 전에 화면을 한 번 더 그려 2D 캔버스 사본을 게임 캔버스 바로 뒤(HUD·로딩 화면 아래)에 둔다. 도착하면 0.18초 디졸브, 로딩 화면이 결국 떴거나 실패하면 즉시 제거. 사본을 못 만들면 이전처럼 로딩 화면. 사본은 이동 한 번 동안만 존재(최대 400만 화소).
  2. 조용한 이동의 조건 — 이번 접속에서 그 맵으로의 직전 이동 시간이 한도(1.2초)의 85% 이하일 때만. 그래서 접속 후 첫 이동은 항상 로딩 화면이고, 현재 수치로는 대평원→마을만 조용히 넘어간다. `nextMapPrefetch.lastTravelMs`에 맵별 직전 시간이 남는다.
  3. 다음 맵 지형 — 워커 하나가 높이 배열을 만들어 넘기고 바로 종료, 메인 스레드는 지형 캐시에 넣기만 한다. 워커 실패·미지원 시 공유 준비 예산(1.5ms/프레임)으로 한 줄씩 만든다. 결과는 한 번에 만든 것과 바이트 단위로 같다(4개 맵 시험). 기록의 `recent[].terrain`.
- 확인 못 한 것: 워커가 들어간 vite 빌드(이 VM에서는 빌드 불가), 실제 브라우저에서의 사본 화면·디졸브, 전화기.
- 다음: 대평원 몬스터와 숲 챕터 주민·진영 준비를 접근 중으로 옮기기(가장 큰 두 항목), 길찾기 격자, 편집 맵 모델. 미니맵은 새 맵 그림을 처음 구울 때 잠깐 숨는다(그대로 둠).

## 2026-11-28 · 지역 이동 — 아스트라 재검증(a9b9ac2f) 반영

- 재검증 수치(Chrome CPU 3배 감속, 미리 올리기 끔 → 켬): 마을→대평원 3.88 → 3.58초, 대평원→숲 2.36 → 1.88, 숲→대평원 2.39 → 2.17, 대평원→마을 2.07 → 1.11. 풍경 모델 단계는 이전 후보 대비 2,981 → 1,060 / 3,007 → 533 / 3,335 → 711 / 5,258 → 804ms. 보관 상한·소유권 결함은 사라짐. 풍경 누락·검은 실루엣·GL 오류 0.
- 남은 시간: 첫 진입의 지형 생성 0.43~0.95초와 길찾기 격자 0.04~0.28초(한 번 만들면 캐시), 대평원의 출하 편집 맵 적용 1.1~1.8초, 화면 준비 0.05~0.34초.
- 이번 반영: ① 출구 전환 판단이 한 표본 늦게 읽던 경계 사례 → 모든 길의 거리를 먼저 재고 판단. ② 출하 편집 맵(authored placements)도 로딩 화면 뒤에서는 준비 하나를 공유(풍경 첫 로드와 같은 규칙). 플레이 중 배치 로드는 그대로.
- 다음 후보: 첫 진입 지형·길찾기 격자를 접근 중에 나눠서 미리 만들기, 편집 맵 모델 미리 올리기, 주민·몬스터·퀘스트 준비 옮기기.

## 2026-11-28 · 로딩 화면 없는 지역 이동 — 2/3단계: 준비된 길은 로딩 화면을 미룬다

- 플레이 중 길을 걸어 넘고(미니맵·메뉴·이야기 장면 제외) 그 맵의 모델이 미리 올라와 있으면, 로딩 화면을 바로 띄우지 않고 마지막 화면을 둔 채 맵을 바꾼다. 1.2초(`QUIET_TRAVEL_MS`, `?quiet=<ms>`, `?quiet=0`은 끔) 안에 끝나면 로딩 화면은 한 번도 뜨지 않고, 넘기면 그때부터 지금과 같은 로딩 화면이 뜬다. 실패는 즉시 표시.
- 이 경로에서는 조이스틱 입력 초기화, 미니맵 숨김, 배경음 정지·포탈 효과음을 하지 않는다(이어지는 느낌을 위해). 준비가 안 된 이동은 전부 이전과 같다.
- 성능 기록 `nextMapPrefetch`에 quietTravels / quietArrivals(화면 없이 도착) / quietCurtains(결국 화면이 뜸)가 남는다.
- 미확인: 실제 브라우저·기기에서 1.2초 안에 끝나는 비율, 멈춘 화면의 길이, 교체 전후 화면의 이어짐, HUD 깜빡임. 주민·몬스터·퀘스트 준비는 아직 교체 중에 한다(3단계).

## 2026-11-28 · 로딩 화면 없는 지역 이동 — 맵 첫 로드의 준비 대기 제거 + 미리 올리기 결함 2건

- 아스트라 검증(Chrome CPU 3배 감속·Windows WebKit, `.cache/handoff/astra-play-61bda196/next-map-dec3fb37/NEXT-MAP-REVIEW.md`): 미리 올리기로 이동 5.5~6.7초 → 3.8~5.3초(Chrome), 3.9~6.1 → 2.4~3.4초(WebKit). 모델을 재사용한 뒤에도 풍경 단계의 85~92%(2.5~4.8초)가 본체 재질·외곽선 준비였다. 풍경 누락·검은 실루엣·GL 오류는 없었다.
- 원인(코드): 맵 첫 로드는 화면을 그리지 않는데도 모델마다 재질 확인과 외곽선 확인이 각자 준비 작업을 만들어, 첫 확인 전 16ms 대기 + 1.5ms 작업당 16ms 대기(플레이 중 규칙)를 따랐다. 0.3은 첫 로드 전체가 준비 하나를 나눠 쓰고 8ms 일한 뒤 프레임이 아니라 작업 하나만 양보한다. 플레이 중 스트리밍은 그대로다.
- Node(NullEngine, 실제 로더): 마을 로드 약 2,800 → 690~830ms, 미리 올리기와 함께 약 190ms. 대평원 약 1,130 → 550ms, 함께 약 170ms. 브라우저 수치는 아스트라 재측정 대기.
- 미리 올리기 결함 수정(아스트라 재현): ① 상한 초과 보관(32MiB 설정에 35.83MiB) → 읽고 보니 넘는 모델은 즉시 버림. ② 떠나는 맵의 스트리밍이 다음 맵용 모델을 가져가 준비가 실패 → 준비된 목적지 맵만 가져갈 수 있음. ③ 떠난 길의 준비가 새 길의 준비를 막음 → 60m 넘게 떨어진 길의 작업은 중단하고 양보.
- 아직 로딩 화면은 뜬다. 다음: 브라우저 재측정 → 남는 시간으로 로딩 화면 없는 교체 판단.

## 2026-11-28 · 로딩 화면 없는 지역 이동 — 1/3단계: 다음 맵 모델 미리 올리기

목표(사용자 17:02): 길을 넘을 때 아무것도 안 뜨고 이어지는 것. 아직 로딩 화면은 뜬다. 이 단계는 그 시간을 줄이는 준비다.

- 기록에서 확인: S23은 받을 파일이 0이어도 지역 이동이 5~9초(저장소 목록·읽기 약 2초, 모델 2~8초). 텍스처 디코드 캐시 적중 32 / 실패 439, KTX 작업자 1개에 1장 약 190ms. 파일 미리 받기만으로는 재방문이 줄지 않는다.
- 구현: 파일을 받은 뒤 도착 지점 모델을 AssetContainer로 미리 읽어 둔다(`v03/next-map-prefetch.js` staging). 장면에 놓지 않으므로 그리기 비용은 없고 GPU 텍스처 메모리만 쓴다. 상한은 휴대폰 32MB, PC 192MB(`?stage=<MB>`, `?stage=0`은 끔). 맵 로더는 같은 모델 URL이면 읽기·디코드·업로드 대신 이것을 가져간다.
- 수명: 그 목적지로 이동하면 로더가 가져가고, 남은 것은 도착 12초 뒤 해제. 다른 목적지·전체 새로고침·이동 실패·컨텍스트 손실·길에서 45초 이상 떨어짐·장면 해제 때 전부 해제.
- 미리 받기가 방금 확인한 파일은 이동 때 저장소 목록을 다시 읽지 않는다.
- Node(NullEngine, 실제 로더) 왕복: 도착 로드에서 컨테이너 읽기 38→0(마을)·17→0(대평원), 미리 올린 257개 중 마지막 해제 뒤 생존 0, 지난 맵 잔존 없음.
- 미확인: 실기기에서 줄어든 시간, 길 근처에서의 끊김, 휴대폰 메모리 여유. 다음 단계 = 준비가 끝난 이동은 로딩 화면 없이 바꾸기, 그다음 주민·몬스터·퀘스트 준비 옮기기.

## 2026-11-28 · 다음 맵 파일 미리 받기 (지역 이동 대기)

- 출구 길에 다가가면(25m 안, 또는 60m 안에서 가까워지는 중) 그 길 너머 맵의 도착 지점 주변 풍경·지형 파일을 뒤에서 받아 Cache Storage에 둔다. 모델·텍스처는 만들지 않으므로 메모리와 프레임은 그대로다. 이동이 시작되면 취소하고, 기존 해제 → 로드 순서는 바뀌지 않는다.
- 받는 목록은 맵을 만들지 않고 데이터만으로 계산한다(`v03/next-map-plan.js`). 출하 맵 6개 경로 × 8방향 × 휴대폰·PC에서 실제 시작 목록을 전부 포함한다(시험). 휴대폰 기준 경로당 7~22MB(이미 받은 파일 제외), 동굴은 엘레나 파일 포함.
- 현재 맵 스트리밍과 다른 다운로드 줄을 쓴다. 데이터 절약 모드·오프라인에서는 받지 않고, 방금 도착한 길은 한 번 벗어난 뒤에만 다시 받는다. 성능 기록 metadata에 `nextMapPrefetch`가 남는다.
- 미확인: 실기기에서 이동 대기 시간이 얼마나 줄었는지(13:32 아이폰 기록은 11.7초 중 다운로드 8.4초). 디코드·GPU 미리 준비는 넣지 않았다(텍스처 디코드 캐시가 이미 24MB 한도).

## 2026-11-28 · 아이폰 13:32 마을 검은 실루엣

- 5→6단계에 씬 목록 밖의 풍경이 이전 PCF 그림자 셰이더를 유지한 채 그림자 바인딩을 잃었다. Chrome과 Windows WebKit에서 본체가 WebGL 오류로 빠지고 외곽선만 남는 현상을 재현했다. 그림자 상태 변경 시 등록된 본체의 변형을 갱신하도록 수정했다.
- 마을 샤픈 경로에서 깊이 없는 프레임버퍼를 읽는 가림 쿼리를 생략한다. 13:32 기록의 가림 콜백 312ms와 장시간 FPS 저하 개선폭은 실기기에서 확인해야 한다.

## 2026-11-28 · 아이폰 10:35 제보 후속

- Chrome과 Windows WebKit의 두 색상 패스에서 풍경 버퍼 크기 불일치와 검은 화소를 재현했다. 패스별 버퍼를 재사용할 때 크기를 확인해 30프레임 시험의 업로드 오류를 없앴다. 실제 아이폰에서 어느 패스가 문제를 일으켰는지는 계속 확인한다.
- WebGL 복구 중 풍경 인덱스 할당을 실패시킨 시험에서 전체 프레임이 멎는 경로를 수정했다. 0.3은 컨텍스트 복구 중 멈추고, 실패하면 현재 저장을 남긴 채 다시 불러올 수 있다. 페이블의 오디오 안전장치 및 최근 실행 기록과 함께 적용한다.

## 2026-11-28 · 모바일 풍경의 WebGL 복구

- Windows Chrome에서 WebGL을 강제로 끊었다 복구하면 마을 노점과 나무 일부가 빠지는 경로를 재현했다. 복구 시 스트리밍 풍경의 인스턴스 버퍼와 가림 쿼리를 재생성하도록 수정했다. 제보 당시 휴대폰의 컨텍스트 손실 여부는 미확인이다.

## 2026-11-28 · 야외 스트리밍과 동굴 진입

- 0.3 마을·대평원에서 스트리밍 LOD가 시간 초과하면 1초 이후 한 번 복구한다. 실패한 미설치 컨테이너는 먼저 해제하며, 외곽선 준비가 지연된 경우 설치된 LOD를 다시 읽지 않는다.
- 동굴의 초기 LOD 한 건마다 본체와 외곽선의 협력 준비 작업을 공유한다. 실제 배포 지오메트리를 쓴 NullEngine 교차 측정에서 초기 스트리밍 중앙값이 PC 994→811ms, 터치 조건 1,061→820ms였다. GPU 업로드와 실기기 전체 로딩은 이 수치에 포함되지 않는다.

## 2026-11-28 · 야외 풍경 렌더와 모바일 프레임 가드

- Windows WebKit의 같은 경사 메시에서 본체가 사라진 곳에 남은 잉크색 화소가 4,240→2로 감소했다. 실제 iPhone 영상에 나온 모든 실루엣과 장시간 전투 저하는 실기기 재확인이 남았다.
- 기존 그림자 단계는 그대로 적용하며, Babylon 재질 시험에서 그림자가 꺼지는 프레임의 신규 프로그램 5개를 사전 준비로 이동했다.

## 2026-11-28 · 대평원 로딩 CPU 절감

- 0.3 대평원 높이 계산이 하천 둑 바깥의 거리 계산을 건너뛴다. 47,089개 높이 샘플 바이트는 기존과 동일하다. 로컬 Node 8쌍 교차 시험에서 높이 생성 중앙값 254.35→49.00ms. 같은 CPU 높이 캐시를 사용하며 0.2는 기존 경로로 생성한다.

## 2026-11-27 · 3D 단련 작업대 표시 복구

- 실제 0.3 WebGL 검수에서 단련 UI만 보이던 원인을 고쳤다. 게임의 오른손 좌표계에서 검·모루·망치·손을 카메라 앞에 놓고, 다시 단련할 때 새 렌더 프레임이 나오면 가림을 해제한다. 844×390 한국어에서 첫 단련·결과 유지·다시 단련을 확인했다.

## 2026-11-27 저녁 · 첫 플레이어 평가 대응 (이야기·전투·폰 UI, 화면 미확인)

- 평가 원문: `.cache/handoff/astra-full-play-32d665a7/PLAYER-REVIEW-2026-11-27.md`(이야기 8, 흐름 7, 전투 7, 보상 7, 844×390 UI 7). 이번 묶음은 그 감점 사유를 없애는 것.
- 이야기·흐름(`1127-chapter/CHAPTER-1127.md`): 양아버지 반복 설명 덜기, 할리안 동기는 `clue-sword` 회상·`clue-armor` 쪽지로, 촌장 사냥 늑대 2+여우 1(`quota`), 곰 보고 뒤 보상 선택(`M04.choice`, 저장에 id), M07·M12 동안 제프리는 동굴 앞(22,-34), 홉고블린 진영 8,-33, 제프리 마을 -5.8,6.3, 전달 의뢰 빛무리는 물건 얻는 곳으로, 구울 사슬 확정 드롭, M06은 `alpha-wolf.r8`만.
- 전투(`1127-combat/COMBAT-1127.md`): `combat-feel.js`(히트스톱·카메라 킥·회피 반격·강공격 안내와 마무리 경험치 1.5배), 곰 580/×0.6/쉬기 0.75/예고 0.3, 홉고블린 700/44/예고 0.3, 레벨당 최대 체력 +10·공격 +1. 수치는 `chapter1.js` 곰 줄 `tune` 한 줄에서 바꾼다.
- 폰 UI(`1127-hudui/HUDUI-1127.md`): 교전 중 퀘스트 패널 한 줄 접기(`html[data-v03-combat]`, 끝나고 1.6초 뒤 펼침), 피해 숫자 HUD 회피(`damage-keep-out.js`), 막힌 상호작용 ✕ 표시와 목표 아래 한 줄, 짧은 가로 화면 상점 2열(5개 이상).
- 아스트라 재평가 R2(`astra-full-play-ecc7b154/PLAYER-REVIEW-R2.md`): 이야기 9, 흐름 8, 전투 8, 보상 8, UI 8. 대장간 작업대 카메라 뒤 숨김은 fb64b508(아스트라). 회피는 사용자 지시로 원래대로(6616304b, 조작 변경은 사용자 승인 필요).
- R2 남은 문제 2건 처리: 연타 피해 숫자 간격(`spread`), 고정 보스 막대가 떠 있는 동안 도움말 보류(`play-hud.js bossBarUp`, TIPS `combat:true`). 보스 난이도·초반 사냥 두 번·동굴 뒤 귀환은 사용자가 결정.

## 2026-11-27 · 사용성 검수 대응 4묶음 공개 (7252d527, 실기기 미확인)

- 공개 순서: eddb3464(승마 달리기/질주·들이받기, 선택의뢰 쪽 넘기기·빛무리 대상·여관 선택창·캐릭터 텍스처 설정, 레벨업 연출, 성능 진단) → b0ed1c99(1장 귀향 흐름·재회 대사·저장 형식 2, 대장간 1인칭 작업대와 원형 파동 판정) → b93965bd(제프리 선택의뢰 W01 10단계 방어전) → 7252d527(적응 단계 고정 수정과 감속 단계 5·6, 숲·동굴 진영 몬스터를 가림막 안에서 준비, 배우 원본 보관).
- 배포 방식: 클라우드 저장소의 드문 작업 트리에서 49b1682c 위에 `git am` → 서브트리 해시를 VM 통합 트리와 대조 → `archer`·`warrior`에 빨리 감기 푸시(강제 없음) → GitHub 빌드·배포 성공 확인. 푸시 전 VM 시험은 v03 전체 + CI 목록 + 바뀐 모듈 관련 파일. 자산·vite가 없어 못 돌린 것은 `v03-opening-cast`, `v03-resident-models`, `v03-town-item-icons`(CI에서 돈다).
- 사용자 대기: (1) 압축 2K 플레이어 텍스처 변환(`.cache/handoff/opus-wip/1127-player2k/Convert-Player-2K-KTX2.cmd`). 끝나면 자산을 커밋하고 `PLAYER_2K_KTX2`에 매니페스트 이름을 넣으면 2K 기본이 된다(지금은 압축 4K 기본, 있는 2K는 RGBA). (2) 효과음 후보 15개 청취(`1127-audio-candidates/index.html`). 승인분만 `reward-cues.js`·`forge-sound.js`의 빈 자리에 연결한다. (3) 마녀의 동굴 퀘스트(M12 이후) 내용은 검수 뒤 지시. 기존 M08 목표 문구가 M12 직후 마녀의 정체를 먼저 드러내는 점도 그때 정한다.
- 다음 S23 기록에서 볼 것: `metadata.adaptive`(시작 단계, 변경 이력, 감속 단계 진입), `gcCanary`, `animationCompaction.files`, `preparationBudget.recentOverruns`, 배우 원본 보관 집계. 분석과 A/B 순서는 `1127-perf/PERF-1127.md`, `1127-perf2/PERF2-1127.md`. 11/27 기록의 결론: 그리는 양은 같고 `calibrationMs`가 3.1 → 6.6ms(기기 CPU 속도 저하, 이유는 미확인), Node 왕복 검사에서 누수 없음.
- 임시 자산: 강화 작업대의 손·망치·모루, 숲 증거 3종 상자(`ASSETS.md` 요청 목록). 정리 대상: `town-shop.css`의 옛 게이지 CSS와 `shop.grade.*`·`shop.temperNote`·`shop.gauge` 키(이제 안 씀).
- 알아 둘 것: `CLAUDE.md`가 적은 `PROBE_MODE=resources,ground,frames,materials,cast`는 `tests/leak-probe.mjs`에 구현돼 있지 않다. 지금 읽는 값은 `horse,aura`와 `PROBE_TARGET`이다.

## 2026-11-26 · 글자 크기·터치 영역·설정 창 톤 (CSS만, 화면 미확인)

- 바뀐 파일: `src/v03/v03.css`(HUD·타이틀·물약 선택·설정 창, 공용 시트 덮어쓰기는 0.3 edition 선택자 아래), `character-menu.css`, `town-shop.css`. 시험 `tests/v03-ux-readability.test.js`가 최솟값을 고정한다.
- 검토 페이지(`review/ux`, 커밋 안 함)로 844×390·667×375(터치)·786×547·1280×720, 5개 언어를 재서 터치 화면 글자 최소 12px(배지·개수·단축키·버전 줄·스킬 상태 줄만 12px), 나머지 13px 이상을 확인했다. 실기기에서 본다: 스킬 트리(짧은 화면에서 세로 스크롤), 단련 창(판정 칸이 게이지 아래), 설정 창 색.
- 남은 것: 크레딧 본문 속 링크(줄 안 글자 링크)는 44px가 아니다. 667×375 베트남어에서 상태 화면 장비 칸 이름 3줄, 팁 카드가 HP 숫자를 가리는 것은 이전과 같다.

## 2026-11-26 · 첫 실행 명료성과 접근성 (화면 미확인, 브랜치 fable/ux-access)

- 접근성 상태는 `src/v03/accessibility.js` 하나(`reducedMotion()`·`vibrationAllowed()`·`textScale()`, 키 `moonforest:a11y:v1`)에서 읽는다. 새 흔들림·번쩍임·진동·확대 연출은 이 함수로 막고, 새 화면 CSS는 `html[data-mf-motion]`/`html[data-mf-text]`를 따른다(`accessibility.css`).
- 개발 전용 HTML은 `<template data-dev-only>`에 넣는다(`dev-controls.js`가 `?dev=1`·개발 서버에서만 꺼냄). 키보드 H/K(피격·사망)는 아직 공개 페이지에서도 동작한다.
- 사용자가 볼 것: 폰에서 설정→접근성→글자 크기 크게로 대화(선택지 4개)·상점·대장간, 움직임 줄이기 켜고 오프닝 깨어남·별빛 강타; 성능 진단의 흐림 끄기 켜고 같은 장면 기록 두 개 비교.

## 2026-11-26 · 슬롯 내보내기·빈 슬롯 복원 (실기기 미확인)

- 새로하기/불러오기의 슬롯 목록: 찬 칸 옆 "내보내기", 빈 칸 옆 "파일에서 복원". 파일은 슬롯 키 전체(접두 `moonforest-0.3:slotN:`)와 색인 항목을 저장된 그대로 담는다. 설정·언어·다른 슬롯은 담지도 건드리지도 않는다.
- 거부: 기록 파일 아님 / 손상 / 새 버전 / 이전 형식 / 다른 판 / 4MB 초과 / 그 사이 칸이 참 / 저장소 쓰기 실패. 모두 저장소를 그대로 둔다(`tests/v03-save-transfer.test.js` 16건).
- "불러오기"는 기록이 없어도 열린다: 빈 칸 셋과 "이어서 할 기록이 없습니다…" 한 줄, 각 칸에 "파일에서 복원"(이어하기는 불가). 사이트 저장소가 통째로 지워진 기기·새 기기도 이 길로 복원한다. 기록이 있었는데 모두 빈 경우(표식이 남은 경우)에는 타이틀 오른쪽 아래 한 줄 안내도 뜬다.
- 남은 일: 아이폰(사파리·홈 화면 앱)·안드로이드 실기기에서 저장·공유·파일 고르기 확인.

## 2026-11-26 · 별빛 강타 바닥 균열 재작업 (fable/starfall-cracks, 화면 미확인)

- 균열은 착탄마다 새로 생성된다(레벨 1·3·5 범위 2.2·3.5·5.2m, 충전이 짧으면 72%). 슬롯당 고정 4,720정점, 높이 읽기는 착탄 프레임에서만 약 570~1,500회. 검수: 48컷 도구(레벨 3 추가본)와 `harness/`. 사용자 확인 필요: 1레벨 짧은 충전이 큰 곰에 가려지는지, 동굴 파편 청회색, 실제 맵 지면색 상수(`PLAINS_GROUND`·`CAVE_GROUND`).

## 2026-11-26 · 플레이 화면 UI 톤 통일 (화면 미확인)

- 토큰은 `v03.css` `:root`의 `--mf-*`(2026-11-13 아틀라스 실측값). 말 버튼은 `hud-raster-v1.js`의 `ride` 항목이 되어 가방과 같은 프레임 코드로 돈다(0.2에는 말 버튼이 없어 층이 생기지 않는다). 공용 소스를 바꿨으므로 배포 때 0.2도 다시 빌드된다.
- Node 시험(`tests/v03-ui-tone.test.js` 포함)만 통과했다. 실기기에서 본다: 상단 말·가방·전체화면·설정의 굵기와 번짐, 기승 때 질주·하차 버튼의 눌림 프레임, W/A/S/D·J·물약 번호 키캡, 대화 프롬프트를 클릭한 뒤 W를 눌러도 파란 테두리·금색 키캡이 남지 않는지, 상점·확인창의 초록 바탕 가독성.
- 원본 등록이 남았다: 새 래스터 두 장과 마부 원화의 원본을 `Sources/`에 두고 `Sources/source-inputs.json`에 올려야 한다(인계 README에 항목 초안).

## 2026-11-26 · 상점 주민 대화창 통일 (화면 미확인)

- Node 시험만 통과했다. 실기기에서 본다: PC에서 대장장이 창이 일반 두 줄 대화창보다 높아지지 않는지, 휴대폰 가로·짧은 창에서 버튼이 두 줄 이내로 접히고 44px 이상인지, 원화가 가려지지 않는지.
- 조작: 버튼 탭, WASD·화살표 이동(끝에서 멈춤), E·Enter·Space 선택(인사가 타이핑 중이면 첫 입력은 문장 완성), Esc = 대화 종료. 창이나 원화를 탭하면 고르지 않고 인사만 완성한다. 터치에서는 키를 처음 누르면 강조만 보이고, 그다음부터 고른다.
- 2차: 버튼은 닫기와 같은 크기로 오른쪽 아래에 둔다. 키 안내는 이름 줄 오른쪽의 작은 글자다. 대화하기 → 대사 → 선택지로 이어질 때 창을 닫았다 열지 않는다. 실기기에서 상자 높이가 상태마다 같은지, 세로 휴대폰에서 버튼 줄이 접힐 때 본문과 겹치지 않는지 본다.
- 대장장이와 마부가 같은 원화(`driver.webp`)를 쓴다. 마부 원화가 필요하다.

## 2026-11-26 · 승마 중 상호작용, 물약 네 슬롯, 별빛 강타

- 별빛 강타 차징 중 전사 전체가 검과 같은 금빛으로 빛난다(`starfall-aura.js`, 연결은 `boot.js`만). 차징 중 추가 그리기 7회(껍질 6 + 후광 1), 정점 56,509개, 평상시 0. 실기기에서는 완충·발동 순간 얼굴과 망토 색이 알아볼 만한지, 동굴에서 벽 너머로 후광이 비치지 않는지 본다.
- 기기 검수는 말을 탄 채 주민과 대화한 뒤, 적이 쫓아올 때와 실제 피격·잡기 때의 승마 상태를 비교한다. 모바일 물약은 길게 눌러 종류를 바꾼 뒤 다시 열어 맨 앞에 있는지 보고 짧게 눌러 한 병을 사용한다.
- 별빛 강타는 처음 공격을 누른 시점부터 실제 시간 3초에 완충되고, 버튼을 놓아야 돌진과 3타가 시작된다. 최대 차징 시 추가 시야각 감소는 10%다. 기본 조준 거리는 6m, 교전·연계 대상은 13.5m다. 대상이 없으면 검이 닿는 거리만큼 캐릭터 정면에 착탄한다. 폭발 반경은 1레벨 1.50m, 5레벨 2.50m다.
- 별빛 강타의 각 타는 기본 강공격 대비 100%에서 시작한다. 게이지가 찰수록 레벨당 최대 20%씩 더해져 5레벨 반충전은 150%, 완충은 200%다. 반경은 스킬 레벨로 결정한다.
  (2026-11-30 갱신) 누름 게이지 1/3(1초) 전에 놓으면 일반 강공격이다. 1/3부터 빛이 모이고 별빛 강타가 되며, '충전'은 1/3~끝(2초)에 나눠 찬다: 2초 누름이 반충전(150%), 3초가 완충.
- 실기기에서는 같은 무기로 같은 적의 정면에서 반충전·완충 피해 숫자를 비교한다. 대평원과 동굴에서 큰 몬스터 바깥까지 보이는 착탄 섬광, 균열의 5초 유지, 첫 타격 때의 프레임도 확인한다. 진동을 지원하는 터치 브라우저에서는 3타에 한 번 짧게 울린다.

- 섬광과 지면 흔적은 야외·동굴의 동일 좌표에서 RTX 4060 오프스크린으로 비교했다. 실기기에서는 큰 파편이 뛰어오를 때 적의 공격 동작을 읽을 수 있는지, 쓰러진 몬스터 위로 균열이 비치는지 확인한다.

## 2026-11-26 · 상점·대화 선택지·단련 개편과 말 호출 (화면 미확인)

- Node 시험만 통과했다. 화면·조작감은 실기기에서 본다: 좁은 화면에서 수량 버튼(− 0 +)과 가격이 한 줄에 들어가는지, 가로 모드에서 목록이 두 줄 이상 보이는지, 하단 버튼이 항상 보이는지.
- 대화 선택지: 대장장이·약초상에게 말을 걸면 선택지가 먼저 뜬다. 퀘스트·심부름 대사가 기다릴 때는 "대화하기"에 표시가 붙는다. 메뉴 문구 "장비 재련"과 상점 화면의 "단련"을 하나로 맞출지 사용자 결정이 남았다.
- 단련: +19에서 망치가 약 0.46초에 한 번 지나간다(+0은 0.9초). 실기기에서 누를 수 있는 속도인지 본다. 축복은 가방 속 같은 종류 장비 전체에 붙는다(장비 상태가 종류별로 저장되기 때문).
- 말 호출: 마을 출구·대평원 도착 지점에서 여러 방향으로 불러 보고, 전사가 도는 0.28초가 어색하지 않은지 본다. 정말 좁은 곳에서는 기존 안내가 뜬다.
- 되돌아가기 확인: 도착 직후 뒤로 걸어 나가 확인창이 뜨는지, "취소" 뒤 그 자리에 남는지, 3초 뒤에는 묻지 않는지 본다.
- 새 저장 형식: 장비 상태에 `bonus`(오른 수치)와 `blessed`가 추가됐다. 캐시에 남은 이전 클라이언트가 이 저장을 읽으면 두 값을 잃는다.

## 2026-11-26 · 새 게임 첫 마차 장면

- 1장 새 게임은 실제 마차·말·마부와 첫 회색늑대의 전투 준비가 끝나야 첫 장면을 연다. 영상 건너뛰기와 새 문서의 새 게임 경로도 같은 준비를 기다린다. iOS에서는 늑대 소환 뒤에 마차 일행을 준비한다.
- 휴대폰 검수는 새 게임에서 즉시 건너뛰어 마차와 말, 마부가 함께 나오는지 보고, 첫 타격 2초 뒤까지 기록한다. 로컬 무화면 검사는 실기기 GPU 업로드와 프레임 시간을 측정할 수 없다.

## 2026-11-25 · S23 마을 왕복과 목책 침공

- 같은 탭에서 0.3 지역을 다시 열 때 캐시 목록을 읽는 방법을 기기에서 잰 비용으로 고른다. 파일이 실제로 남았는지는 매번 조회한다. 비교용 `cacheProbe=0`은 기존 전체 목록 방식이다.
- 목책에서 M05 습격 경고가 나오면 고블린 원본을 읽는다. 경고를 닫으면 기존 소환 과정이 같은 요청을 이어받는다. 늑대 첫 타격, 고블린 네 마리의 등장과 피격, 처치 후 청년 대화를 휴대폰에서 연속 검수한다.
- 승마 고삐의 양손이 같은 프레임에 공유하는 관절 행렬을 재사용한다. 승하차·보행·질주 1,710프레임에서 고삐 정점이 원본과 일치했다.

## 2026-11-25 · 말 호출과 승하차

- 승차 검수본(30fps)의 25프레임은 0.80초다. 뒤쪽 사선에서 28·32·33프레임을 차례로 보면 오른 부츠가 안장 뒤를 돌아 반대편으로 넘어가는 궤적이 보인다. 왼발은 등자에 남는다.
- 하차는 뒤쪽 사선에서 오른 부츠가 안장 뒤를 넘어 왼쪽 다리 곁에 모이는지 확인한다. 그다음 양발이 땅에 닿고 무릎과 망토가 차례대로 가라앉는다.

- 휴대폰에서는 말 뒤에서 승하차를 보면 팔이 얼굴을 가리는지, 왼발이 등자에 실리는지, 착지 후 망토 밑단이 무릎을 따라 가라앉는지 확인할 수 있다.

- 야외에서 말 버튼 또는 H로 호출한다. 말 왼쪽에서 승하차하며 착지할 장소를 먼저 확인한다. 마을·대평원·숲 왕복 시 착석 상태를 보존한다. 실기기에서는 경사, 집 옆, 진행 중 호출 취소와 연속 승하차를 확인한다.
- 휘파람·울음·콧김과 질주 녹음 한 가지를 사용한다. 일반 달리기에서 쾌속 질주로 전환할 때 발굽 박자가 빨라지며 실제 이동이 멈추면 발굽도 멎는다.

## 2026-11-25 · 1장 출시 검수

- 오퍼스가 제안한 업데이트 전후 탭 교차 검수에서, 배달 직후 종료·이전 버전 상점 거래 후에도 재료와 보상이 한 번만 반영되고 완료 상태로 복귀하는지 확인한다.

- 전투 접촉, 배달·보상 정산, 입력 및 저장 복구, 갤러리, 크레딧, 1인칭 장비, 맵 해제와 캐시를 함께 검수한다. 재현 수치와 사용자 검수가 남은 구간은 [상용화 검수](./RELEASE-READINESS-2026-11-25.md)에 기록한다.
- 아이폰 청년 대화는 성능 진단을 켠 뒤 같은 기기에서 재현한다. S23은 첫 공격 ±2초 최악 프레임과 지역 왕복을 본다. 캐시 위치 조회 비교는 같은 URL에서 `cacheProbe=1`만 바꾼다.

## 2026-11-25 · 숲·동굴 보스 전투와 낮은 적 추격

- 여럿이 붙어 있을 때 선택한 적을 따라 전진하는지, 낮은 길에서 여우·고블린의 목·몸통에 닿는지 검수한다. 홉고블린(체력 780, 기본 공격력 48)과 구울 전사(720, 42)는 각자 세 가지 패턴과 교전 시 주 체력바를 쓴다.

## 2026-11-25 · 전투 표시와 상자 소멸 검수

- 마물의 숲에서 전사·궁수·주술사의 HP가 발밑에 붙는지, 홉고블린 주 보스 바는 상단에 유지되는지 확인한다. 숲·동굴의 적 몸체와 무기 외곽선은 보스 외곽선 설정을 따른다.
- 전리품 상자는 개봉 4초부터 5초 사이에 사라진다. 같은 모델을 쓰는 옆 상자, 떨어진 전리품, 재방문 시 개봉 기록을 함께 확인한다.

## 2026-11-25 · 단련·전리품·승마 길잡이

- 단련 최대 내구도는 단계가 아닌 완료한 시도별로 저장한다. 이전 저장의 강화 단계와 추가 손실은 처음 읽을 때 반영한다. 완벽·성공·아깝게 빗나감은 −7, 실패는 −12이고 하한은 32다. 가방을 새로 열 때 전체 목록을 보여주고, 대장간과 같은 장비 그림과 강화 수치를 쓴다.
- 1장의 동물은 금화 대신 종별 전리품을 준다. 우두머리 늑대의 송곳니 1개와 쇳조각 2개로 공격력 +17 검을 제작한다. 승마 길잡이는 경로에서 실제로 전진한 거리를 따라간다.
- 비탄의 마녀의 기본 외곽선은 0.40 px, 내부선 강도는 0.20, 밝기는 1.30배다. 기존 개별 설정은 대상 초기화로 이 값으로 돌아온다.

## 2026-11-25 · 마을 동물 실루엣과 미니맵 기호

- 동물 네 종은 한 장면에서 외곽선 재질 하나와 기존 스텐실 버퍼를 공유한다. 네 모델의 로드·해제 및 미니맵 기호의 두 점멸 단계 그리기를 포함한 관련 테스트 33개를 통과했다. 실제 게임 화면은 수동 검수 대상이다.

## 2026-11-25 · 승마 이동과 대화·HUD 검수 기준

- 탄 채 야외 지역을 왕복하면 같은 말·안장·고삐를 재사용한다. 동굴 밖 재탑승 의도는 실행 중에만 유지되며 슬롯 교체와 타이틀 복귀에서 해제된다.
- 초상화는 기존 해상도의 WebP 한 장씩을 쓴다. 인게임 추가 마스크나 픽셀 처리는 없다. 모바일 검수는 여관 주인·노년 여성·비비앙의 머리 틈, 야외 승마 왕복, 상태창에서 같은 방향 드래그, 전리품 자동 획득 순으로 확인할 수 있다.

## 2026-11-25 · 승마 성능과 모바일 화면 입력

- S23의 안장이 보인 세 프레임 뒤 간격은 65.6~100.6ms였다. 16:01·00:37 UTC 기록에서 로딩 덮개 밖 초별 표본 990개·983개의 목표는 모두 60FPS였다. 과거 기록에는 탑승·하차 상태가 없어 이후의 지속적인 30FPS를 말에 귀속할 수 없다. 마을 첫·넷째 방문의 비슷한 장면 26쌍에서는 그리기 제출 시간이 5.49→9.39ms로 늘었다.
- 탑승 자세와 고삐 계산 중 중복된 뼈 행렬 갱신을 줄였다. 실모델 NullEngine 검사에서 자세 한 번당 699→111회, 하차·재탑승 네 번에서 말과 안장의 준비된 색상 프로그램을 재사용했다. 기록의 초별 승마 상태·자세 시간·위치·카메라와 페이지 배율로 기기에서 다시 비교할 수 있다.
- 0.3 게임과 전체화면 셸에서는 페이지 단위 터치 확대와 이동을 막는다. 월드 카메라 핀치와 메뉴 내부 스크롤은 유지한다. 휴대폰 실기기 결과는 후속 기록 대상이다.

## 2026-11-25 · 캐릭터 성장과 무기 내구도

- 무기마다 누적 접촉을 저장한다. 검이 적·적의 방어·허수아비·타격 가능한 풍경에 실제로 닿은 동작만 세며, 기본 10회당 내구도 1이다. HP 아래에는 착용 아이콘과 남은/최대 내구도가 보이고, 파손 순간 알림과 가방 표시가 수리까지 이어진다.
- 퀘스트·처치 경험치와 스킬 투자는 저장 슬롯별이다. 1장 레벨 상한은 20이며 1레벨에 1 SP로 시작해 레벨당 1 SP를 받는다. 레벨업은 첫 40 XP부터 단계마다 10 XP씩 더 필요하다. 기존 저장에서는 실제 완료 이력이 있는 메인·선택 퀘스트의 경험치만 한 번 복원한다.
- 무기 손질은 단계마다 내구도 1당 접촉 횟수 +5(최대 5단계), 방패 수련은 방어력 +1·지구력은 스태미나 회복 속도 +2%(각 10단계)다. 스킬 창에서 100 G로 투자 포인트를 전부 회수해 다시 배분한다. 기본 조작 기술의 개방은 기존 이야기 진행을 따른다.
- 이 배포에는 동굴 길잡이 본체 위치 판정과 비탄의 마녀 근접 외곽선 수정도 포함한다.

## 2026-11-25 · 공개 66bf787c 모바일 재검수

- 마녀의 동굴에서 가이드 본체가 이전 위치의 경계 상자로 안개에 가려지던 문제를 재현했다. 이동하는 본체 한 개는 월드 경계를 갱신하고, 벽 뒤의 빛과 의도적으로 숨긴 빛의 잔광은 기존 규칙을 따른다.
- 엘레나의 팔이 몸통 앞에 겹칠 때 전신 스텐실이 가까운 팔의 선까지 막았다. 동굴의 불투명한 비탄 형상은 기존 외곽 메시에서 깊이로 실루엣을 분리하고 몸의 피격 섬광 동안에도 선 색을 유지한다. 로컬 검수 단계다.
- 마물의 숲 고블린 전사와 동굴 구울 전사·비탄 엘레나에게 같은 정면 공격을 맞혔다. 내구도가 남은 장비 보너스 +28/+14의 첫 버튼 베기는 48/34, 다음 버튼 찌르기는 46/32였다. +10강 무기 4종은 최대 내구도 32이고, 내구도 1로 찌르기를 시작하면 첫 명중 46 뒤 파손되어 후속 베기는 20이었다. 사용자의 두 기록에는 장비 ID·내구도·공격 종류가 없어 실제 원인은 미확정이다.
- S23 마을 첫·넷째 방문에서 비슷하게 그린 26쌍은 59.09→37.84FPS, 그리기 제출 5.49→9.39ms였다. 아이폰 09:04 진단은 사용자에게서 보고된 청년 대화 종료 전 자료다. 상세·원자료 비교는 정본 작업공간의 `.cache/perf-records/20261125-0940/`에 있다.

## 2026-11-25 · 06:32 검수 반영 및 S23 기록 재분석 (로컬)

- 무기 강화(사용자 09:41·09:58): +10 무기(내구도 32)는 32번 치면 부서져 공격력이 0이 된다. 안내 없이 부서지던 것을 파손 순간 안내로 바꿨다(오퍼스, 로컬). 강화당 내구도 감소·파손 시 기본 공격력 유지 같은 균형 변경은 사용자 결정 대기.
- S23 출하 지오메트리로 활에서 늑대 장검으로 교체한 경우 본체와 실루엣이 각각 3,894개만 그리던 문제를 확인했다. 장착 모델을 교체할 때 서브메시 범위를 다시 만들며 늑대 장검 29,454개, 야전 장검 9,444개가 전부 제출된다.
- 승마 고삐는 안장 재질을 공유하는 152삼각형 메시 한 개다. 실제 손과 말 입가를 정지·걷기·달리기 각 여덟 방향에서 확인했다. 비탄의 마녀 외곽선은 0.3 동굴에서 기본 폭을 최소 한 렌더 픽셀로 보정한다. 표시 설정과 안개 차폐를 따른다.
- 오퍼스의 가방·스킬 트리 변경을 합쳤다. 사용자 승인 전 로컬 검수 단계다.
- S23 16-01 기록에서 실제 200ms 이상 프레임 간격은 대평원 11회, 마을 12회다. 16-31 기록에서는 동굴 3회다. 비교 도구가 장시간 CPU 작업이나 이전 프레임의 SDK 값만으로 남은 행까지 멈춤으로 세던 오류를 수정했다. 기기 검수용 원자료와 상세 보고서는 정본 작업공간의 `.cache/perf-records/20261125-s23-audit/`에 있다.

## 2026-11-24 21:15 · 타이틀 두 경로 (오퍼스, 로컬 커밋 · 아스트라 검토 대기)

- 새로하기 → 칸(덮어쓰기 확인) → 장 → 새 게임 / 불러오기 → 칸 → 장 → 그 기록. Node: 게임 셸 28/28(새 시험 2개: 취소 시 기록 보존, 새 게임의 장 목록은 1장만, 불러오기는 쓴 칸만·처음부터 없음, 실제 덮어쓰기; 5개 언어 메뉴·패널 제목), i18n 7, 의뢰 4, 메뉴 17. 실기기 미확인.

## 2026-11-24 · 보물상자

- 0.3 필드·편집 배치 상자는 열고 5초 뒤 사라진다. 지역 재방문과 슬롯 재개 시 이미 연 상자는 생성하지 않거나 숨기고 미수거 보상은 원래 자리에 복원한다. 다른 슬롯에서는 독립적으로 열 수 있다.
- 진단용 `fieldChests=0`은 필드 보물상자 24개를 끈다. 몬스터 드롭과 편집 배치 상자는 유지된다.

## 2026-11-24 · 모바일 프레임 저하 조사

- 실제 마을 동물 4종의 600프레임 재현에서 카메라 뒤 활성 애니메이션 채널 누계가 33,171에서 0으로 줄었다. 다시 보이는 첫 프레임의 위치와 보행 시간은 유지된다. 도보 중 승마 버튼을 위해 전투 상태를 확인한 횟수는 600회에서 67회로 줄었다. 화면 밖 낙엽 120프레임의 정점 업로드는 120회에서 0회가 됐다.
- 같은 장면의 A/B 비교에는 `pets=0`, `riding=0`, `chapterCamps=0`, `leaves=0`, `vista=0`을 하나씩 사용한다. 모든 기능이 기본으로 켜져 있다. 재현 조건을 확인할 수 있도록 성능 기록과 벤치 결과에 `disabledFeatures`가 남는다. 사용자 제보의 30~40FPS가 어느 기기 비용에서 비롯됐는지는 현재 빌드의 동일 장면 기록이 필요하다.
- 마을 주민 7명 중 1명만 표식을 표시하는 60프레임 검사에서 표식용 지형 조회와 갱신 호출이 각각 420회에서 60회로 줄었다. 대화 범위 밖에서 대화 버튼을 위해 전체 몬스터를 순회하던 60회도 제거했다. 대화 가능 판정은 접근·전투 시작 프레임에 그대로 갱신된다.

## 2026-11-24 · 가방과 상점의 아이템 그림

- 무기 17종, 방패 3종, 갑옷 3종, 소모품 3종, 재료 19종에 장착칸·가방·상점이 같은 아이템 ID를 사용한다. 검 두 쌍과 갑옷 세 종은 게임에서 같은 모델과 마감으로 보이므로 그림도 같다.
- 아이콘은 해당 화면이 필요할 때 읽는 224,770바이트 WebP 한 장이다. 초기 0.3 빌드 그래프와 45개 가방 칸·상세·장착·상점을 검사한다. 진단 주소에 `itemIcons=0`을 더하면 기존 공용 아이콘으로 비교할 수 있다.

## 2026-11-24 · 귀향 대사와 선택 의뢰

- 마을 인물별 말투(DESIGN.md 「인물별 말투와 선택 의뢰」)와 첫 귀향 인사, 선택 의뢰 S01~S06이 들어갔다. Node: 의뢰 규칙·자료 검사, 다국어, 게임 셸 26/26(인사 한 번, 의뢰 제안·조제 이벤트·보고·보상 한 번·재시작 뒤 유지).
- 실제 지갑·가방과 의뢰 기록을 같은 저장소에서 다시 열어 조제 비용, 약초 소비, 물약 증가, 보고 가능 상태와 중복 보고 차단을 검사한다. 모바일에서 HUD 의뢰 줄 배치와 표식의 가독성은 실기기 검수 항목이다.

## 2026-11-24 · 승마 착석과 고블린 얼굴

- 모바일 제보에서 전사의 하체가 말 몸통에 들어갔다. 달리기 애니메이션이 골반을 앞으로 밀고, 이전 검사가 하체 표면 대신 골반 뼈 하나를 기준으로 삼은 것이 원인이었다. 탑승할 때 두 착석점을 구하며, 프레임마다 해당 점만 안장에 맞춘다. 오프라인 검사에서 21개 자세의 접촉 간격은 −0.3~1.1mm였다. 허벅지와 부츠 9,797정점 전수 검사는 검수 도구에서 수행한다.
- 고블린 전사·주술사의 턱에 섞인 목·어깨 가중치를 원본에서 보정했다. 두 모델의 파일 크기·텍스처·삼각형 수는 같다. 전사 공격 중 피부의 최대 이탈이 107.63mm에서 0.001mm 미만으로 줄었다. 검사 이미지와 기록은 로컬 협업방 94·95번에 있다.

## 2026-11-24 · 메뉴와 상점 언어

- 오퍼스의 상태·가방·스킬, 대장간·약초상, 상자 버튼, 아이템 이름·설명을 통합했다. 선택한 언어를 사용하며 물약 설명은 실제 전투 수치에서 읽는다. 실기기의 문장 줄바꿈은 검수 대상이다.

## 2026-11-24 · 마을 동물과 상자 복구

- 동물 네 종은 마을에서 가까이 다가가면 한 종씩 준비한다. 2K KTX2와 맵별 수명을 쓰며, 화면 밖에서 쉬는 동안에는 자세 갱신을 줄인다. 최종 폴리곤은 개 6,400, 고양이 6,226, 새 4,500, 쥐 5,000삼각형이다. 네 파일은 합계 5,847,216바이트다.
- 지형·모델을 대조한 3,287개 배치 중 마을 원경에 복사된 바위 하나가 전 LOD에서 지면 아래 2.58m 이상 묻혀 있었다. 해당 복사본을 제외했다. 동굴의 지형 절개·충돌 배치는 유지한다.
- 필드 상자를 준비하는 도중 전송이 실패하면 가까이 있는 동안 8초 후 다시 시도한다. 지역을 바꾸면 이전 준비 작업이 새 지역의 상자에 영향을 주지 않는다.

## 2026-11-24 · 마을 생활과 숲·동굴 전투

- 공개 `93d209f3`에서 곰 언덕에 박힌 바위와 충돌체 네 개를 제거했다. 마을 입구의 망루·목책은 평원의 원경에도 같은 좌표로 보인다. 여관주인 앞에 2층 객실을 붙였다.
- 공개 `5b5689fd`에서 대장장이 거래·수리·단조, 약초사 조제·구매, 4개 맵의 보물상자 24개, 마부의 말을 연결했다. 말은 획득한 저장에만 귀속되고 탑승할 때 모델을 준비한다.
- 공개 `19cef44a`에서 숲 정찰조와 안쪽 야영지, 동굴의 좀비·검은 늑대·검은 곰·구울을 배치했다. 6종의 새 모델은 같은 종끼리 원본을 공유한다. 기존 M07은 숲 무리 처치로 진행한다. 예배당 옆의 양아버지와 주민 7종 얼굴 보정을 함께 배포했다.
- 출하 전 로컬 Pages 검사 254개 통과. 공개 서버의 6종 모델 해시를 대조했다. 아이폰·S23의 첫 타격과 마을 복귀 프레임은 별도 실측이 필요하다.
- 오퍼스가 구버전 M04에서 언덕 바위 때문에 곰의 유효 출현점을 찾지 못하는 현상을 재현했다. `93d209f3` 이후 기본 배치 19마리의 출현과 퀘스트 원 내부의 곰을 검사하는 회귀 테스트를 배포 과정에 추가했다.
- `1bcda212`에서는 캐릭터 메뉴를 여는 동안 세계 갱신을 멈추고 상태창에 장착 중인 전사만 그린다. `31ac8345`에서 실제 전사 애니메이션 합성 뒤 승마 자세를 적용해 달리기 동작이 무릎 각도를 덮는 문제를 수정했다.

## 2026-11-24 · 캐릭터 메뉴와 모바일 HUD (로컬)

- 가방 버튼 또는 C·I·U로 상태·가방·스킬을 연다. 현재 캐릭터와 장비·물약·조작 정보를 사용한다. 상태·가방 구조는 오퍼스가 확인한 검수본을 따랐고 스킬은 검·방패·몸놀림 세 줄이 왼쪽에서 오른쪽으로 뻗는 트리다(2026-11-25, 구상안 기준). 가방 칸은 폰 가로 화면에서도 정사각형이다.
- HUD의 `60 fps 60Hz 240/278MiB` 중 마지막 두 수치는 엔진 텍스처의 추정 현재량과 같은 탭에서 1초 간격으로 관측한 최고치다. 모바일 조작 버튼·미니맵 배경 투명도와 상호작용 선 굵기를 조정했다.
- 0.3의 KTX2 디코더가 준비됐을 때 풀·허수아비의 대체 전 JPG 두 장을 선준비에서 제외한다. 일반 실시간 그림자는 사용하지 않는 시전자 분류를 건너뛴다. 폰 FPS·기기 메모리는 미측정이다.

## 2026-11-24 · 화면 밖 비전투 개체 갱신 (로컬)

- 일반 주민과 영역 몬스터의 휴식은 초당 1회, 배회는 2회를 기준으로 진행한다. 카메라를 돌리면 첫 표시 프레임에 현재 동작을 복원한다. 화면에 그림자가 닿을 가능성이 있거나 플레이어가 접근하면 일반 갱신을 사용한다. 영역 경계·전투·연출은 별도로 보호한다.
- 한 개체를 대상으로 한 60Hz 로컬 비교에서 주민 보행 갱신은 초당 30→2회, 우두머리 늑대 휴식은 60→1회였다. S23·아이폰의 프레임 시간과 화면 회전 체감은 미측정이다. [전후 선그래프](../Reviews/2026-11-24/offscreen-actor-updates.png)

## 2026-11-24 · 반복 계산 줄이기 ④와 측정 도구 (오퍼스)

- 대평원의 꺼진 풍경 재검사(S23 프레임당 0.4~0.5ms, 약 2,500건)를 알림 기반으로 바꾸는 경로를 넣었다. 기본값은 그대로이고 `?candidates=events`로 켠다. `?candidates=verify`는 기존 전체 검사도 함께 돌려 놓친 건수를 `activeMeshCandidates.mismatches`에 남긴다. 덮어쓴 메서드나 나중에 지오메트리가 생긴 빈 루트는 32프레임 안에 순환 검사로 잡는다. PC Node 대평원 규모 측정: 질의당 0.05~0.06ms → 0.002~0.003ms. 폰 미측정.
- 성능 기록에 큰 카메라 회전 표지(`cameraTurns[]`)와 기록 비교 스크립트(`scripts/compare-performance-records.mjs`)를 추가했다. `world.setFrameDiagnostic(name, value)`로 다른 시스템이 프레임 섹션(`ambientWakes` 등)을 채울 수 있다.
- 다음: S23에서 같은 동선을 `?candidates=events` 끔/켬으로 기록해 비교한다. 아스트라의 화면 밖 갱신(1단계)이 커밋되면 그 위에서 몬스터 고정 경계 상자를 작업한다. 체크리스트: https://claude.ai/artifact/P2vrq6YCR7Q9vLv5Pih5qc

## 2026-11-24 · 대평원에서 보이는 마을 외경

- 0.3 모바일은 대평원의 `village-approach`에 전 거리 2K, PC는 4K를 사용한다. 모델 선택과 선다운로드가 같은 LOD 목록을 쓴다. 파생 모델은 원본 지오메트리 버퍼를 공유한다. 반대 방향의 마을 밖 풍경과 주택·예배당의 화질 옵션은 독립적이다.
- 출하 리소스 목록으로 로컬 0.3 패키지를 빌드했다. 이 분기를 공개 0.3에 반영하고, S23·아이폰의 외형과 프레임은 실기기 검수 대상으로 둔다.

## 2026-11-24 · 풍경 타격과 이동 충돌 (로컬 검수)

- 검의 유효 타격 구간에 근처 풍경 셀에서만 후보를 찾는다. 이미 로드된 모델을 공유하며 한 번 휘두를 때 풍경 반응은 한 번이다. 나무는 맞은 개체만 잠시 흔들고 원래 자세로 돌아간다. 대평원 타격 낙엽은 주변 낙엽과 같은 풀(모바일 8장)을 쓰고 전투 때 숨긴다. 불꽃은 지역당 메시 하나를 재사용한다.
- 대평원 편집 배치의 바위 4개에서 실제 GLB 정점을 이동 차단 외곽과 대조했다. 나무·목책·바위·우물·주택·예배당에서 검 접촉을 확인했다. 테스트 환경은 Node/Babylon NullEngine이며 폰에서의 첫 타격 프레임과 체감은 별도 검수 대상이다.
- 퀘스트 빛무리와 자발적인 지역 이동은 몬스터가 접근했을 때 유지되고 플레이어가 몬스터에게 피해를 준 뒤 진행 중인 교전에서만 제한된다. 담당 경로는 `v03/boot.js`, `v03/story.js`, `main.js`다.

## 2026-11-24 · 건물 텍스처 옵션과 대평원 낙엽

- 설정 → 화면 · 카메라 → 건물 텍스처. 일반 2K가 기본이고 고화질은 근거리 최대 4K다. 기기별 0.3 환경설정에 저장한다. 집 4종·예배당의 기본 배치와 사용자 배치가 같은 정책을 쓴다.
- 대평원에서는 살아 있는 참나무 근처에서만 작은 낙엽 무리가 나타난다. 모바일 최대 8장, PC 최대 10장을 한 메시로 그리고 전투와 이야기 연출에서는 숨긴다.
- 실제 KTX2·모델 의존성과 다운로드 묶음을 대조했고, Node에서 일반 모드의 건물 4K 요청 0건과 고화질 로딩 도중 일반으로 바꾼 경우를 확인했다. iPhone·S23 메모리 및 프레임 시간은 미측정이다.

## 2026-11-24 · 성능 전수조사 후속 1: 고정 배치 사전 생성 (warrior, 미배포)

- 기준: 공개 0.3 = `0ef25f2c`, warrior = `a0493aa7`, 아스트라 로컬 `f3b165ff`(그림자 분할, 미푸시). 이 작업은 `a0493aa7` 위의 독립 변경이다.
- 마을(698개)·대평원(1,424개) 배치를 빌드 때 `src/generated/`에 만들고, 게임은 그 지역에 들어갈 때 해당 파일만 받는다(`fixed-layouts.js`). 생성기는 편집 원본으로 남고, 출하 번들에 들어가면 빌드 검사(`runtime-module-graph.mjs`)가 실패한다. 생성 파일이 생성기와 다르면 0.2·0.3 빌드가 막힌다(Node 버전 차이의 마지막 자리 반올림은 허용).
- 동일성: 기존 생성기 결과와 순서·ID·좌표·회전·스케일·종류가 전부 같다(isDeepStrictEqual). 마을 충돌체 280개·대평원 775개·패드·퀘스트 지점도 같다. 저장·편집 문서는 같은 ID를 쓰고, 편집 추가·삭제는 전과 같이 이 목록 위에 적용된다.
- Node 평가(PC VM, 새 프로세스 7회 중앙값): 시작마다 마을 72.8 + 대평원 201.2ms → 시작 2.1ms, 첫 진입 때 해석 마을 1.2 / 대평원 2.1ms. 휴대폰 실측 아님. 대신 첫 방문 전송 gzip 마을 29KB, 대평원 76KB(해시 파일, 재방문 캐시).
- 남은 시작 시 생성기(같은 측정): `monster-forest-terrain.js` 약 80ms, `plains-forest-edge.js` 약 20ms, `witch-cave-layout.js` 약 16ms. 다음 후보.
- 기록 확인: 성능 기록 `metadata.fixedLayouts.lastWait.ms`가 지역 데이터를 실제로 기다린 시간이다(로딩 덮개 안).

## 2026-11-24 · 성능 전수조사 후속 2~5: 계측 추가, 대조 결과 (warrior, 미배포)

- **보관 원본(작업 2)**: Babylon은 컨텍스트 손실 복구용으로 버퍼로 만든 텍스처의 원본(KTX2·PNG 파일 바이트, 디코드된 그림)과 raw 텍스처의 픽셀을 JS 메모리에 GPU 사본과 별도로 둔다(`abstractEngine.createTexture`의 `_buffer`, `engine.rawTexture`의 `_bufferView`, `doNotHandleContextLost`가 꺼져 있을 때). glTF 텍스처는 모두 이 경로다. 0.3은 이 제자리 복구에 기대고 있다(0.2만 복구 안내창이 있다). 아이폰 진단의 184MiB는 GPU 추정치뿐이라 이 양이 빠져 있었다. 기록 초별 `retainedTextureSourceMB`, `metadata.textureMemory.retainedSourceMegabytes`·상위 행별 값을 추가했다. 크기는 아이폰 실측 전에는 원인으로 쓰지 않는다.
  다음 최소 실험: 같은 아이폰·같은 경로(마을→평원→곰 첫 타격→곰 전투→마을)로 기록 1회 → 값이 크면 `doNotHandleContextLost`를 켠 비교 빌드(컨텍스트 손실 시 새로 불러오기 안내가 필요하다: 사용자 결정).
- **경로 자산 추적(작업 2, 코드)**: 평원 `village-approach`(마을 외경)는 모든 LOD가 같은 4096 KTX2(10.2MB 파일)를 쓰고 터치에서도 보호 대상이라 평원 내내 4K다(`mobile-texture-policy.js`). 우두머리 늑대(4096, 10.8MB 파일)와 곰(2048 KTX2 교체)·고블린·주민은 장면 수명 라이브러리(`BossModelLibrary`)가 원본을 들고, 0.3에서는 맵 이동에서 해제하지 않는다(휴면 풀 정리 `trimDormantModels`는 0.2 전용, 그나마 복제만 정리). 곰 원본의 쓰이지 않는 이미지 2장(2048 PNG 5.4MB, 4096 PNG 8.4MB)은 glTF 재질이 참조하지 않아 런타임은 받지 않는다(매니페스트 목록에만 있음). 중복 할당·취소 후 잔여 작업은 코드에서 확인되지 않았다.
- **재방문 준비(작업 4)**: 큰 준비 작업마다 Cache Storage 키 전체를 다시 읽는 것은 삭제 감지를 위한 기존 정책이라(`map-travel-prefetch.test.js`) 바꾸지 않았다. 방문별 키 목록 횟수·시간·항목 수, 단건 확인 횟수·시간(`metadata.resourceDownloadVisits`, 최근 8회), 매니페스트 no-cache 재확인 횟수·시간(`metadata.manifestReads`)을 기록한다. 네트워크 전송(`downloadBytes`)과 분리된다.
- **대조(작업 3)**: 서비스 워커 보존 목록(`1cc8859e`·`0fc37bea`), 동굴 격자 지연(`10682d8f`), 늑대 클립·원본 공유(`81e7d57c`·`1a5c2dc6`), 주민 도착 준비(`6bdd4ecd`), 분할 업로드(`4f2fedeb`·`2ed157eb`), 고블린 KTX2·일반 몬스터 2K(`4fe627ec`)가 모두 공개 `0ef25f2c`의 조상이다. 관련 테스트 13개 파일: 기준 커밋과 실패가 같음(VM 자산 차이). CI 밖의 오래된 기대값: `wolf-v02-authored-attacks`(클립 9 vs 10, 그룹 21 vs 22) — 기준 커밋에서도 실패, 확인 필요.
- **보류·분담(작업 5)**: 우두머리 늑대 원본·클립 해제 경로 없음(0.3) → 확인 필요. 고블린 색 텍스처 KTX2 → 완료(`4fe627ec`). 배회 종 휴면 풀 총량 제한(12)은 0.2만 → 0.3 확인 필요. 일괄 2K·셰이더 강제 정리·지역 전체 캐싱 → 사용자 결정 전 미적용. CI·구버전 배포·과거 빌드 저장소 비용은 플레이 성능과 따로 다룬다.

## 2026-11-23 23:40 · 23:13 기록 판독, 터치 상호작용 버튼, 기록 20분, 로딩 스크롤

- 기록 `2026-11-23T14-13-26`(배포 6bdd4ecd, 같은 기기): 주민 2048 텍스처 5장이 모두 덮개 안(`covered`)에서 올라갔다. 도착 +5.5초 끊김 없음. 마을 덮개 약 2~3초(이전 약 5초).
- 지속 감속은 그대로다. 같은 마을 중앙 시야(활성 메시 약 400, 그리기 약 125, 삼각형 1.31M)에서 작업 ms/프레임: 기준 기록 9.2 → 10.5 → 13.1 → 14.8, 이번 기록 13.2 → 13.0(2·3번째 마을). 장면 객체 수(메시 948~950, 재질 97, 텍스처 43, 해제 관찰자 142~144, 애니메이터블 3672)는 같다. 이번 기록은 보정값이 3.4로 같은데도 같은 코드(주인공 애니메이션 0.34 → 0.57ms)가 느려졌다. 게임 쪽 누적(메모리·GC·JIT 상태)을 조사 중, 원인 미확정.
- 아스트라 `aae6e28c`(마을 4096 업로드 분할, 화면 밖 가림 검사 생략, 업로드 진단)를 이번 배포에 합쳤다. 아스트라 측정: NullEngine 왕복 4회 마을 해제 직후 힙 106/105/106/107MB.
- 터치에서 대화·마차 밀기 프롬프트가 떠 있으면 공격 버튼이 상호작용 버튼이 된다(`v03/interact-button.js`). 키보드는 그대로(E/J).
- 성능 기록 최대 20분. 우두머리 늑대 도착 문구 "당신을 주시하기 시작했다"(5개 언어).
- 로딩 덮개 스크롤: 빛가루 층(`#loading::after`, 화면의 130%×260%)이 `scale:1` 때문에 덮개 안의 넘침이 되어 `overflow:auto`로 스크롤됐다(PC 창 1009×753에서 1160×1845). `overflow:clip`으로 바꾸고 오류 화면만 스크롤.
- 배포 `0ef25f2c` 확인(창): 로딩 덮개 `overflow:clip`, 스크롤 시도 후 위치 0,0. 터치 HUD로 바꾸고 여관 주인 옆에 서면 공격 버튼이 말풍선·"Chat"으로 바뀌고, 누르면 공격 없이 대화가 열린다. 첫 배포(`787d95dd`)에서는 HUD 스킨이 버튼 안 span을 모두 숨겨 그림이 투명했다 → `<i>`로 수정.
- **지속 감속 PC 재현 시도(배포 787d95dd, 같은 저장·같은 자리·같은 시야):** 마을 1~4번째 방문 장면 렌더 2.0/1.9/1.9/1.8ms, 메시 944·재질 97·지오메트리 134·변환 노드 2806·해제 관찰자 143 그대로. 힙 최솟값 573/798/580/595MB로 추세 없음. PC에서는 재현되지 않았다.
  정정: 23:13 기록은 첫 마을 방문에서 중앙 시야(활성 메시 약 400)에 가지 않아, 같은 시야 비교는 2·3번째(13.2/13.0ms)뿐이다. "보정값이 같은데 느려졌다"는 이 기록으로 성립하지 않는다.
  다음 구분 실험(폰): 느려진 상태에서 페이지를 새로 열어 같은 마을 자리로 간다. 새로 열어도 느리면 페이지 밖(기기 상태), 빨라지면 페이지 안 누적이다.

## 2026-11-23 · S23 마을 복귀 후 풍경 업로드와 가시성 검사 (로컬 검수)

- `f4779c0a` 세 번째 마을 방문에서 덮개 해제 뒤 4096 ASTC 업로드(87.9ms)가 끝난 약 2ms 뒤에 102.5ms 프레임이 기록됐다. 나무 색 텍스처 두 파일은 ETC1S 원본이고 기준 기록에는 파일명이 없다. 2048 ETC2 업로드 호출은 네 번의 도착에서 0.2~0.4ms였다. 이후 드라이버 작업과 프레임 지연의 인과는 미확정이다.
- 0.3 터치 기기에서 마을 풍경의 기존 재질이 이미 표시된 상태라면, 덮개 밖에서 교체하는 4096 ASTC의 큰 밉을 프레임당 1MiB씩 보낸다. 기존 재질은 모든 밉이 준비될 때까지 사용한다. 마을의 단일 카메라에서 화면 밖인 소품 묶음의 가림 검사 제출도 생략한다.
- 기기 확인은 `?splitupload=0`과 `?splitupload=auto`에서 같은 동선을 사용한다. 업로드별 `assetFile`, `map`, `covered`, `split`과 `splitUpload.maxPumpMs`를 비교한다. 기준점과의 4회 왕복 비교는 지속 감속 담당 오퍼스와 공유했다.

## 2026-11-23 21:50 · 기준점 12-14-08, 지역 이동 주민 준비, 안내 카드 줄

- **기준점**: 사용자 기록 `2026-11-23T12-14-08`(배포 f4779c0a, Adreno 740, 1354×652, 적응 단계 4). 평원 56.7·마을 55.1fps(도착 8초 이후). 수치·판독법·지침은 [PERF-BASELINE.md](PERF-BASELINE.md).
- 11-34-55와 12-14-08의 기본 코드 경로는 같다(98f5882a→f4779c0a는 `?actorshadow=lean` 분기와 문서만). 개선 원인은 코드 비교로 찾지 못했다. 사용자에게 12-14-08을 연 주소의 옵션을 확인 중.
- **지역 이동 주민 준비(수정)**: `arrival()`이 출연진을 기다렸지만, 출연진은 이야기 프레임 갱신에서만 만들어지고 그 갱신은 이동이 끝나야 돈다(`ready`에 `!mapTransition.busy`). 그래서 4초를 매번 헛기다린 뒤 덮개가 걷히고, 그다음 마을 주민 5명(2048 텍스처 5장)이 로드됐다. 기록에서 도착 +5.5초에 235ms 작업과 92~282ms 프레임으로 나타났다. 창에서 잰 순서: 덮개 해제 → 0.4초 뒤 출연진 생성.
  수정: `story.arrive(id)`가 덮개 뒤에서 출연진을 만들고, 이어 40ms 이하 프레임이 12번 연속될 때까지 덮는다. 상한은 지금과 같은 4초다.
  배포 `6bdd4ecd` 확인(창, 평원→마을): 맵 전환 2.3초 → 출연진 생성 5.9초 → 주민 텍스처 5장 6.1~6.3초 → 준비 완료 6.5초 → 덮개 해제 10.3초. 창이 숨겨져 rAF가 돌지 않아 프레임 조건은 상한(4초)까지 기다렸다. 폰에서 덮개 시간과 도착 직후 프레임은 미확인.
  안내 카드: 배포본 CSS에서 5개 언어 × 8개 카드의 조작·설명 줄이 PC(380px)와 폰 크기(320px, 13/12px)에서 모두 한 줄. 저장은 검수 전 백업으로 복원했다.
- 마을 방문이 거듭될수록 FPS가 내려가는 문제(12-14: 같은 마을 중앙 60→60→55→46, 11-34: 50.6→44.6→38.7→33.4)는 원인 미확정이다. 그리기 수는 같은데 그리기당 제출 시간과 고정 작업(주인공 애니메이션 +54%)이 늘었다. 창에서 3회 왕복: 장면 객체 수 불변, 떠난 마을의 지면·환경·길찾기·집 메시는 수거됨(`terrain`은 캐시로 남음), 힙 최솟값 510→581→601MB(평원 541→560→564). 계속 확인한다.
- 골격 9→13(평원 25→29)은 마을 습격 고블린 4마리가 휴면 풀(`dormant-encounter-pool.js`, 총 12 제한)에 남은 것이다. 애니메이션 수는 늘지 않았다.
- 마을 +14.7초 끊김의 후보로 둥근 참나무·가는 소나무를 아스트라에게 전달했다. 파일 대조 결과와 한계는 위 S23 절에 있다. 도착 +1.3초 끊김은 바닥(2048 ETC2)·마을 스트리밍 시점이다.
- 안내 카드: 조작 줄(굵게)과 설명 줄을 각각 한 줄로 나눴다. 5개 언어 문구를 한 줄 폭에 맞춰 다듬었다(줄 단위 폭 검사).

## 2026-11-23 20:50 · S23 기록 판독과 아스트라 분담

- 기록 `2026-11-23T11-34-55`(배포 98f5882a): 평원 46.7·마을 41.5fps, 적응 단계 4로 시작. 보정값 중앙값은 5.8~6.4ms(오후 3.7)였다. **[21:40 정정]** 이 차이를 "기기 상태라 회귀 아님"으로 판단했던 것은 근거 없는 단정이라 철회한다. 보정값은 고정 산술의 소요 시간이라 CPU가 느려졌다는 것만 보이고, 그 원인(열·절전·게임 자신의 스레드 경합)은 가리지 못한다. 원인 미확정.
- S23 프레임당(보정값 6): 평원 렌더 13.4ms(제출 5.8·판정 4.1·RTT 1.2)·몬스터 1.6, 마을 렌더 14.0ms(제출 6.9·판정 3.0·RTT 1.5).
- PC 그리기 호출 분해: 마을 115(본 67·그림자 48), 평원 시작점 79(본 43·그림자 36). 주인공이 그림자 16·본 화면 17.
- 분담: Claude = 주인공 그림자 시전자(`?actorshadow=lean`), 캐릭터 재질 고정 A/B(`?matfreeze=1`), 평원 몬스터 갱신. 아스트라 = 마을 정적 그림자(시전자 97·캐시), 평원 빈 `__root__` 후보, 비압축 텍스처 KTX2(허수아비 JPG·마차·말 glb·ff8208ef), 마을 소품 병합 판단. 요청 파일 `.cache/handoff/REQUEST-2026-11-23-2045-astra.md`, 답 대기.
- 사용자 대기: 주인공 그림자 비교 승인, S23 A/B 기록(`?actorshadow=lean`, `?matfreeze=1`).

## 2026-11-23 · 텍스처 절감 검수 (배포본 `98f5882a`)

- 같은 프레임에서 텍스처만 바꿔 비교(관찰자 정지, 반복 렌더 차이 0 또는 흔들리는 픽셀 제외).
  - 주인공 4K/8K(0.3 PC): 8K 세트와 다른 텍스처는 몸·머리카락 2장뿐. 평소 거리에서 바뀐 픽셀 97%가 2단계 이하, 얼굴 정면 근접은 턱·목 경계를 4배 확대해야 약간 부드러운 정도. **사용자 승인 대기**(안 되면 `desktopCompressedSize`를 8192로).
  - 일반 몬스터 2K/4K, 평소 거리: 여우·멧돼지·늑대3 차이 0, 늑대2 최대 1, 회색늑대 0.
  - 일반 몬스터 2K/4K, 근접: 최대 4~29/255(바뀐 픽셀 98~99.9%가 2단계 이하).
  - 고블린 PNG→KTX2: 평소 거리 최대 17/255, 근접 최대 18/255.
- 0.2는 주인공 8K·몬스터 4K 원본을 그대로 받는다. 모바일(안드로이드 에뮬레이션) 0.3은 주인공 4K 세트·몬스터 2048.
- 마차 튜토리얼 중 소환한 고블린이 NaN 없이 그려진다(높이 0.097).
- 회귀: 관련 테스트 93개 파일 582건 중 35건 실패. 모두 기준 소스(`1748b5f9`)에서도 같은 실패다: boss-menu-baseline, boss-retired-work, boss-selector, boss-settings-lifecycle, character-material-steady-state, character-style, material-plugin-map-identity, npc-interior-ink. goblin-contacts는 기본 힙에서 메모리 부족, 힙을 늘리면 통과.
- 미확인: 배포본 성능 기록 파일의 새 항목(텍스처 MB 등). 단위 테스트만 통과.

## 2026-11-23 · 텍스처 절감 1차 (배포)

- 일반 몬스터 2K는 0.3 기본값이다(`?monstertex=4k`로 4K). 배포본 `2cf3b897`에서 5종 모두 2048(BC7)로 올라간 것과, 회색 늑대를 같은 프레임에서 2K/4K로 바꿔 찍어 평소 거리 차이 0·근접 최대 14/255를 확인했다. 맵 왕복 검사(leak-probe 4회)에서 지난 방문 잔존 없음.
- 0.3 PC 플레이어는 4K 압축이 기본이다(배포본에서 8K 텍스처 0장 확인). 0.2 PC는 8K 압축.
- 고블린 색상 KTX2 교체(아스트라 변환, 2048 UASTC).
- 1순위 나머지 판정(측정 근거는 CHANGELOG): 재질 고정은 `?matfreeze=1` 시험 스위치로만 둔다(S23 기록 A/B로 결정). 첫 공격 조준·곰 상수 채널은 이득이 작아 보류.
- 3순위: 풍경 thin instance 보류(평원은 이미 후보 목록 방식). 먼 비교전 몬스터 30Hz·지형 조각 나눠 켜기는 실기기 기록에서 해당 구간 비용을 먼저 확인한다(S23 06-42 평원 평균: 렌더 호출 8.9ms 중 그리기 제출 3.7·메시 판정 2.4·RTT 1.1, 몬스터 갱신 0.9ms).
- 발견(미수정): 대평원 마차 튜토리얼 중 소환 메뉴로 부른 고블린·곰도 스토리가 "말을 무는 늑대"로 붙잡는다(`v03/story.js` directWolf가 모든 적을 대상). 소환은 개발 도구라 우선순위 낮음.

## 2026-11-23 · S23 대평원에서 마을로 복귀한 뒤 프레임 하락 (작업본)

- S23 기록 `2026-11-23T06-42-14-999Z`에서 실제 프레임 수와 간격으로 계산한 마을 방문 평균은 59.3 → 52.9 → 53.2 → 53.8 FPS였다. 마지막 방문은 약 4초만 담겼고 적 0마리에서 44 → 56 → 59 FPS로 회복했다. 세 번째 방문에는 소환한 고블린 4마리의 전투가 포함된다.
- 두 복귀에서 같은 마을 입구의 참나무 리소스 준비 시점에 116ms·110ms 프레임 간격이 관찰됐다. 해당 이벤트의 KTX 업로드 목록은 비어 있었고 GPU 시간은 미지원이었다. 첫 마을 대비 후반 CPU 기준 연산도 느려졌지만 온도 측정은 없다.
- 마을의 고정 배경 복제 시 빈 glTF 루트는 좌표 변환 노드로 만든다. 실제 맵 Node 검사에서 같은 시점의 후보 목록 375개와 표시 메시 32개의 이름·재질·월드 행렬이 같았다. 대평원 ↔ 마을 4회 검사에서 마을 렌더 후보 검사 건수는 기존 1,178회에서 432회로 줄었다. 출하 모델 162개와 관련 테스트 18건을 확인했다.
- 실기기 확인 대기. 같은 저장에서 소환 없이 같은 마을 입구·시점으로 돌아온 뒤 첫 5초와 이후 30초를 따로 비교한다.

## 2026-11-23 · PC UI 배율·가이드 3줄·대화 원화 (배포, 기준 `83e65cde`)

- 사용자 요청: 가이드 메시지 3줄 이내, 큰 PC 화면에서 UI·대화창이 작게 남는 문제, 대화 원화 약 90%로 대화창 뒤에. 이어서 "설정에서 HUD 변경에 연동".
- `v03/ui-scale.js`: `min(창 너비/1280, 창 높이/720)`을 0.05 단위로, 1 이하·터치는 1, 최대 3. 바뀔 때만 `html`의 `--v03-ui`와 `data-v03-zoom`을 쓴다. 확대 대상과 제외(말풍선·링·토스트·원화)는 `v03.css` 끝의 규칙, 단위 검사는 `tests/v03-ui-scale.test.js`.
- `hud-layout.js`: 노드의 `currentCSSZoom`으로 오프셋을 나누고 반응형 배율을 확대 전 창 크기로 잰다(0.2는 배율 1이라 동작 동일).
- 배포본 검수(1920×1080, `0ff92b14`): 확대 규칙 누락 1건(적 체력바), `#app` 크기 변수의 이중 배율, PC 원화가 폭 제한에 걸려 기대보다 작은 문제를 찾아 다음 커밋에서 고쳤다. HUD 편집에서 x 10%·크기 120% → 화면상 192px(1920의 10%) 이동, 폭 1.2배, 취소 시 원복을 확인했다.
- 확인 못 한 것: 실제 기기 조작감(HUD 편집 끌기·크기 조절을 큰 창에서), 일본어·중국어 안드로이드 글꼴의 줄 수.

## 2026-11-23 · 이전 전투 기록 (배포, 위 배포에 포함)

- `03c502ac` 위에서 0.3 플레이 중의 전투 경과만 기기에 보관한다. 새 문서에서 진단을 복사하거나 내려받으면 `previousCombat`으로 최근 전투가 남은 실행, `currentCombat`으로 현재 실행을 볼 수 있다. 타이틀 배경 전투와 단순 재진입은 저장본을 덮지 않는다. 진단 표시나 10분 기록을 켤 필요가 없다.
- `events[].at`은 기기 절대시각(ms), `map`은 당시 지역이다. 상대 ID·모션·HP, 타격과 처치 처리 진입·반환, 관측된 WebGL 연결 손실·프레임 예외가 남는다. 마지막 저장 시점과 OS 정지 시점 사이에는 차이가 있을 수 있다. iPhone Safari의 실제 재접속과 파일 저장은 사용자 검수 대기 중이다.

## 2026-11-23 · 시작 JS·늑대 원본 정리 (배포, 기준 `74591d4d`)

- 동굴 격자 지연 로드 `10682d8f`, 늑대 R10 2클립 출하 `81e7d57c`, 타이틀·습격 늑대 원본 공유 `1a5c2dc6`. 아스트라의 GPU 진단 `74591d4d` 위에 합쳤고 `main.js`는 건드리지 않았다.
- Node: CI 검사 목록, 캐시·GPU 진단·동굴·배치 검사 305개 통과(이 조합 기준). Vite 출하본 확인 항목과 실기기 항목은 `.cache/handoff/HANDOFF-1b-2-3-4.md`.
- S23·아이폰 검수: 같은 저장을 두 번 열어 두 번째 로딩, 첫 이동, 첫 타격 전후 2초 최악 프레임, 늑대 모습·동작, 동굴 진입 첫 프레임 카메라 충돌.

## 2026-11-23 · 전체화면 셸 보존 목록 (배포 `0fc37bea`)

- 게임 프레임은 워커에 보내는 선언을 같은 출처의 부모(전체화면 셸)에도 보낸다. 셸은 자기 iframe·같은 출처·형식이 맞는 선언만 받아 셸 클라이언트로 워커에 등록한다(릴리스·워커당 한 번, `controllerchange` 때 다시). 워커 코드는 그대로이며, 선언하지 않은 화면이 있으면 계속 보류한다.
- S23 검수: 전체화면으로 회색늑대를 한 번 본 뒤 탭을 닫고 같은 저장을 다시 연다. 기준은 회색늑대 27개 캐시 적중, 첫 이동 시간, 첫 타격 전후 2초 최악 프레임, 그 구간의 신규 셰이더·텍스처 업로드.
- 2·3·4번은 `74591d4d` 위에서 `10682d8f`·`81e7d57c`·`1a5c2dc6`로 다시 합쳐 배포했다(위 절).

## 2026-11-23 · GPU 렌더러 진단

- 성능 상세와 진단 JSON에 엔진이 보고한 렌더러 이름·렌더링 방식·WebGL 버전을 표시한다. 10분 기록의 시작은 `metadata.graphicsDevice`, 저장 시점은 `endSnapshot.graphicsDevice`다. 소프트웨어 렌더러가 식별될 때만 해당 브라우저에서 설정 안내를 한 번 표시한다. 실기기 검수는 대기 중이다.

## 2026-11-23 · 타이틀·로딩 원복

- 사용자 검수 후 `b29ba495`의 타이틀·새 게임·이어하기 변경을 되돌렸다. 게임 소스 기준은 직전 공개판 `017327a2`다. 후속 작업은 그 버전의 진입 흐름을 기준으로 한다.

## 2026-11-23 · 재방문 캐시 보존 목록

- 0.2·0.3 릴리스 빌드는 기본 인덱스에 없는 콘텐츠 파일도 워커에 보존 대상으로 알린다. 같은 목록으로 출하 manifest도 검증한다. 보존 선언은 파일을 미리 받거나 모델을 생성하지 않는다.
- 기기 검수는 회색늑대를 만난 저장을 같은 기기에서 다시 열어 첫 조작과 첫 타격 전후 2초의 최악 프레임을 비교한다.

## 2026-11-22 · 아이폰 새 게임 프롤로그 종료 조사

- 사용자 증상은 새 게임 프롤로그 시작 시 종료. 원인 후보 1순위는 원화 디코딩·화면 합성·대평원 배우 준비가 겹치는 동안의 순간 메모리 부족이다. 해당 아이폰의 종료 기록과 수정 후 실기기 결과는 아직 없다. 11월 20일 자료의 615MB는 PC 엔진 텍스처 추정치다.
- 수정 전 `ea563a9`의 로고 단계에서 원화 6장에 `decode()`를 호출하고 모두 모듈에 보관하는 것을 계측했다. 원본 픽셀을 RGBA 1벌로 계산하면 36.01MiB다. 수정 후 프롤로그 그림은 현재·전환용 두 자리(약 12MiB 상당), 종료·취소 시 DOM 참조 0개다. 브라우저 자체 캐시나 합성 메모리는 이 계산에 포함되지 않는다.
- 아이폰·아이패드는 원화 해상도, 카메라 확대와 자막을 유지하면서 실시간 흐림 복제와 배경 블러를 줄였다. 로고/타이틀의 예비 곡 디코딩과 배회 몬스터 선준비를 생략하고, 습격 늑대 준비 뒤 말·마차를 읽는다. 즉시 건너뛰거나 소환이 지연돼도 기존 시간 제한으로 진행한다.
- 지연된 GLB 로더를 사용해 새 게임에서 첫 플레이 프레임까지 호출을 비교했다. 말·마차 합계 4회에서 2회로 줄었다. 준비 중인 인스턴스를 같은 맵·장면의 첫 프레임에 인계하며 다른 맵이나 타이틀 복귀 때 해제한다. NullEngine 모형을 4회 준비·해제한 뒤 장면 자원과 관찰자 수가 기준으로 돌아왔다.
- 검증은 관련 Node 테스트 46개와 0.3 Vite 번들 및 런타임 모듈 검사까지다. 실기기 검수 지점은 새 게임 첫 그림, 건너뛰기, 마차 탑승 장면, 첫 늑대 전투다. 재발 시 성능 기록의 `previousRun.trail`에 원화 컷, 늑대 준비, 마차 준비가 남는다. 같은 시각의 iOS JetsamEvent 또는 WebKit 종료 기록과 대조한다.

## 2026-11-20 인계 기준 (warrior `07ba76a`)

- 현재 코드에서 새로하기는 운명의 식탁과 다섯 기억 → 마차 습격 → 늑대 한 마리와 첫 전투 → 마부와 마차 세우기 → 마을 여관으로 이어진다.
- [1장 데이터](../../ArcherPreview/src/v03/data/chapter1.js)에 M00~M09가 연결돼 있다. M06은 우두머리 늑대, M07은 숲 야영지와 동굴 진입, M08은 엘레나, M09는 여관에서 일지의 단서를 듣는 단계다. 2장 플레이는 계획에 있다.
- 성능 실측과 미확인 항목은 아래 11월 20일 08:00·09:20 기록, 이후 첫 다운로드·재방문 화면과 대화음 승인 내역은 [변경 기록](CHANGELOG.md)에서 확인한다.

## 2026-11-17 초기 기록 — M0 껍데기, 첫 화면 확인 전

완료
- CLAUDE.md, PLAN/DESIGN/ASSETS 작성.

진행 중
- 0.3 진입점(`moonforest-0.3.html`), edition 분기, 저장 이름공간.
- HYProduct 로고, 타이틀 화면, 자동 전투 연출.

다음
- M1: 꿈 오프닝 → 마차 습격 첫 전투 → 마을 도착.

## 확인되지 않은 것
- 0.3 화면은 아직 사람이 본 적이 없다(Claude 환경에서 실행 불가).

## 결정 기록
- 0.3은 0.2 전투 규칙을 그대로 쓴다(`release=moonforest-0.2`), 그 위에 `edition=moonforest-0.3`을 얹는다.
- 타이틀과 첫 전투는 같은 맵(대평원)을 쓴다. 새로하기 뒤 로딩이 없게 하기 위해서다.
- 도입: 꿈(15~20초) → 마차가 늑대에게 습격당함 → 첫 전투 → 마을 여관이 거점.

## 2026-11-17 14:55 추가
- 만든 것: `moonforest-0.3.html`(로고 인라인), `src/v03/`(save-slots, title-screen, opening, attract-pilot, boot, v03.css), `main.js` 연결 12곳(`v03` 검색), 테스트 2개 파일 16개 통과.
- 다음 세션에서 먼저 할 것: (1) 내장 브라우저로 `http://127.0.0.1:4173/moonforest-0.3.html` 화면 확인 — 사용자가 허락함. (2) `main.js`를 읽는 기존 테스트 45개 회귀를 20개 이하로 나눠 실행(한꺼번에 돌리다 PC 연결이 끊김). (3) 0.2 진입 동작 확인.
- 자산: 요아힘(`Sources/actors/joachim`)과 성녀 엘레나(`Sources/actors/saint-elena`) 원본은 이미 있다. 원화 턴어라운드 15종은 `MM Project/output/character-tripo-turnarounds/2026-10-28-v1`, 몬스터 원화는 `Sources/actors/monster-concepts/2026-11-11-v1`. Tripo는 사용자 크롬 웹페이지에서 생성(1,475코인). 새로 만들 순서: 비비앙 → 구울 전사 → 홉고블린 → 주민 4명 → 고블린 3종. ASSETS.md에 반영 필요.
- 사용량 메모: 대화가 길어지면 호출당 비용이 오른다. 마일스톤마다 새 세션에서 이 파일부터 읽는다.

## 2026-11-17 15:05 — M0 화면 확인 완료
내장 브라우저(1280×720)로 직접 확인했다.
- 로고: 검은 화면에 HYProduct가 게임 글꼴로 서서히 나타났다 사라짐 — 확인
- 타이틀: 메뉴 5개, 기록이 없으면 불러오기 비활성, 뒤에서 전사 vs 우두머리 늑대 자동 전투(실제 판정) — 확인
- 새로하기: 로딩 없이 꿈 자막 5장 → 마차 옆에서 회색 늑대 2마리와 시작, HUD·안내 문구 표시 — 확인
- 기록 고르기 창 표시 — 확인
- 0.2 진입은 그대로 준비 완료됨(0.3 흔적 없음) — 확인

이번에 고친 것
- 개발 서버가 `.mfp.gz` 묶음에 `Content-Encoding: gzip`을 붙여 **캐시가 없는 브라우저에서는 0.2·0.3 모두 로딩 실패**했다. `vite.config.js`에 개발/미리보기 서버 전용 플러그인을 넣어 원본 바이트로 내보낸다(빌드 결과에는 영향 없음).
- 로딩 실패 뒤 페이지를 떠나면 빈 기록이 "사용 중"으로 남던 문제 수정(touch는 기존 기록만 갱신, 실패 화면은 별도 상태).
- 타이틀 배경을 더 어둡게 조정.

아직 안 한 것
- `main.js`를 읽는 기존 테스트 45개 회귀(20개 이하로 나눠 실행).
- 타이틀 전투 다듬기: 전사가 자주 스태미나가 바닥나고 제압당한다. 조종 로직 조정 필요.
- 불러오기·덮어쓰기 경로의 실제 화면 확인(단위 테스트만 통과).
- 모바일 세로/가로 화면 확인.
- 콘솔에 "An unknown error occurred when fetching the script"가 남는다(서비스 워커 스크립트로 추정, 0.2에서도 동일). 원인 미확인.

다음: M1 (마부·마차 연출, 조작 안내, 마을 도착, 여관, 대화 시스템). 새 세션에서 이 파일부터 읽고 시작한다.

## 2026-11-17 15:20 — M1 1차 (첫 전투 → 마부 → 마을 → 여관 → 증언) 동작 확인
추가한 것 (`src/v03/`)
- `placeholder-actor.js`: 임시 블록 배우. `ACTOR_VISUALS`에 11종 등록(마부, 여관 주인, 주민 3, 촌장, 촌장의 아들, 요아힘, 비비앙, 홉고블린, 구울). 실제 모델이 오면 이 표와 `createActorVisual`만 바꾼다.
- `data/chapter1.js`: NPC 5명 좌표, 대사, 메인 퀘스트 M00~M02, 첫 전투 안내. **콘텐츠는 여기에 쓴다.**
- `quests.js`(진행 기록: defeat/talk/reach), `dialogue.js`(대화 창), `play-hud.js`(퀘스트 추적·안내·상호작용·배너), `story.js`(배우 배치·대화·퀘스트 이벤트·조작 안내)
- `main.js`: 처치 이벤트 전달, 0.3에서는 0.2 챕터 퀘스트 비활성, 휴식(체력·회복약·스태미나 회복 + 위치 저장), 개발 전용 `window.moonforestV03`
- 대화 중에는 게임이 멈춘다(`blocksGame`). 전투 중에는 말을 걸 수 없다.

브라우저로 확인한 것
- 첫 전투 화면에 퀘스트 추적과 "공격 · J · 좌클릭" 안내 표시
- 마부 블록과 대화 → 목표가 "서쪽 길을 따라 마을로 가기"로 바뀜
- 마을 이동 시 M00 완료 배너, 주민 블록 4명 배치, 여관 주인 대화 → 휴식 → M02 시작, 기록 제목 갱신

QA용 (개발 서버 콘솔)
- `moonforestV03.inspect()`, `moonforestV03.debug.skipFight()`, `.debug.teleport(x,z,yaw)`, `.debug.travel('warrior-v3')`

M1에 남은 것
- 늑대를 실제로 처치했을 때의 처치 수 집계(이벤트 kind가 'wolf'인지)는 직접 싸워서 확인하지 못했다. skipFight로만 확인.
- 0.3에서는 0.2 챕터 퀘스트를 껐기 때문에 상자 열기·가방·기존 의뢰가 없다. M4에서 0.3 인벤토리로 대체.
- 마을까지 걷는 구간 연출(우두머리 늑대 복선), 게시판 의뢰(M03), 여관 실내, 주민 일과, 터치 화면 확인.
- 타이틀 자동 전투 다듬기, 기존 테스트 45개 회귀.

## 2026-11-17 15:30 — 첫 전투 1마리, 튜토리얼, 커밋 경로
- 첫 전투는 늑대 1마리(`AMBUSH`, M00 fight count 1).
- 튜토리얼 두 종류(`data/chapter1.js`):
  - `COMBAT_HINTS`: 첫 전투 순차 안내(이동 → 시점 → 공격 → 회피 → 방패). 해당 행동을 해야 다음으로 넘어간다.
  - `TIPS`: 기능을 처음 쓰게 될 때 한 번만 뜨는 카드(회복약, 강공격, 대화, 질주, 휴식, 증언). 기록마다 `v03-tips-v1`에 저장.
- E 키는 원래 회복약 키다. NPC 근처에서는 대화가 우선하고 회복약 키로 전달되지 않는다(브라우저에서 확인).
- 커밋: 사용자 지시로 `warrior` 브랜치에 커밋한다. 원격 저장소 https://github.com/ranke0802/moonforest
  - 이 VM에서는 GitHub 접속이 막혀 있어 push는 사용자가 Windows에서 한다: `git push origin warrior`
  - CI(`.github/workflows/pages.yml`)는 **`archer` 브랜치 push에서만** 배포한다. `warrior` push는 배포되지 않는다.
  - 배포물은 미리 빌드된 `ArcherPreviewSite`다. 0.3을 배포하려면 0.3 빌드·동기화 스크립트(M7)가 먼저 필요하다.

## 2026-11-17 15:50 — 길잡이 빛, 마을 근처 시작, 키 통일, 직접 플레이 결과
바뀐 것
- 키: 상호작용은 전부 **E**(상자 G→E, NPC U→E), 회복약은 **숫자 1**. 0.2 진입에도 같이 적용된다(공용 `input.js`, `chapter-quest.js`, `authored-interactions.js`, `hud-raster-v1.js`).
- 첫 전투 무대: 마을 정문에서 약 35m 떨어진 마을 길(`OPENING_STAGE` -62.5,-20.9). 마차는 `PROPS`로 배치(맵의 배치 런타임 `authoredPlacements.apply` 사용 — 스트리밍·충돌·외곽선 포함). 맵을 다시 불러오면 `story.buildCast`가 다시 넣는다.
- 야생 몬스터(`startWorld`)는 M00을 끝낸 뒤(마을 도착)부터 나온다. 첫 길은 안전하다.
- 길잡이 빛: `guide-track.js`(경로 추종, 순수 로직) + `guide-wisp.js`(빌보드 1 + 입자 180개 이하, 드로 2회). 목표가 전투면 가장 가까운 적 앞까지, 대화면 해당 NPC, 다른 맵이면 `ROUTES`의 출구로 간다. 경로는 `navigation.path`.
- 전투 안내는 9초 동안 반응이 없으면 다음 줄로 넘어간다(시점 돌리기에서 막히던 문제).
- 터치 화면: 안내 줄은 화면 위쪽, 팁 카드는 그 아래. 해당 버튼에 반짝이는 링(`setRing`).

직접 플레이해서 확인한 것 (내장 브라우저, 키 입력 스크립트)
- 실제로 늑대를 잡으면 목표가 "마부와 이야기하기"로 넘어간다(처음에는 안 넘어갔다: 처치 이벤트의 kind가 'wolf'가 아니었음 → 첫 전투는 종류 무관으로 수정).
- 공격만 연타하면 늑대 1마리에 약 41초 걸렸고 체력은 500 → 408. 첫 전투로는 길다(아래 개선 목록).
- 740×360 터치 에뮬레이션에서 안내·퀘스트·팁 위치 확인.
- 모바일 프로필은 텍스처를 따로 받는다. 캐시 없는 첫 로딩이 36초를 넘었다.

확인 못 한 것
- **길잡이 빛의 실제 모습**: 위치 계산과 표시 상태는 확인했지만, 내장 브라우저 캡처 해상도가 낮아 빛이 어떻게 보이는지는 판단하지 못했다. 사용자가 직접 봐야 한다.
- 터치 링은 조이스틱이 숨김 상태라 표시되지 않았다(터치를 시작해야 조이스틱이 보이는 구조). 다른 버튼 링은 미확인.
- `debug.teleport`는 막힌 지점이면 맵 시작점으로 보낸다.

## UI 개선 목록 (2026-11-17 관찰, 우선순위 순)
PC
1. 0.2 개발용 UI가 그대로 보인다: 좌하단 달 버튼, 우상단 가방·저널 아이콘, 설정 창의 소환·패턴·진단 메뉴. 0.3 기본 화면에서는 숨기고 `?dev=1`에서만 노출.
2. 체력 막대만 있고 스태미나·회복약 수가 눈에 잘 안 띈다. 좌상단에 체력/스태미나/회복약(키 1) 묶음으로.
3. 적 체력이 머리 위 작은 글자다. 일반 몹은 얇은 막대, 보스는 상단 큰 막대로 통일.
4. 퀘스트 추적과 골드 표시가 좌상단에서 붙어 있다. 간격·위계 정리.
5. 키 안내가 없다: 화면 하단에 작은 조작 줄(이동·공격·회피·방패·물약·상호작용)을 설정으로 켜고 끌 수 있게.
6. 대화 창에 인물 초상/이름표 장식이 없다. 임시 블록 색을 이름표 색으로 써서 누가 말하는지 구분.
7. 타이틀 메뉴에 버전·저작 표기는 있으나 "계속하기"가 없다. 기록이 있으면 맨 위에 "이어하기".
모바일
1. 우하단 버튼 4개(공격·방패·회피·물약)가 아이콘만 있어 처음엔 뜻을 알기 어렵다. 튜토리얼 링 + 첫 1회 라벨.
2. 미니맵이 우상단에서 버튼·설정 아이콘과 가깝다. 크기를 줄이거나 탭하면 커지게.
3. 상호작용 버튼이 화면 중앙 아래에 떠서 엄지 위치와 멀다. 우하단 버튼 무리 위로 옮긴다.
4. 대화 창이 화면 높이의 1/3을 차지한다(360px 높이 기준). 글자 2줄 높이로 줄이고 탭 어디든 넘기기.
5. 첫 로딩이 길다(텍스처 프로필 별도 다운로드). 로고·타이틀 동안 진행률을 타이틀 하단에 표시.
6. 세로 화면 안내가 없다. 세로일 때 "가로로 돌려 주세요"를 0.3 스타일로.
전투 체감 (튜토리얼 플레이에서)
- 첫 늑대 300HP는 공격 연타로 40초: 첫 전투용 늑대는 체력을 절반으로 낮추거나 전사의 기본 피해를 올린다(M3에서 전투 개편과 함께).
- 스태미나 부족 문구가 화면 중앙에 크게 뜬다. 스태미나 막대 깜박임으로 대체.

## 2026-11-19 08:30 — 메모리 누수 수정, 폰 재측정 대기

- 원인: 모델 로더가 장면 정리 관찰자 목록을 강하게 붙잡아, 맵을 넘어 사는 등장인물 모델이 지난 맵을 전부 남겼다. `WeakSet`으로 수정(`2cc2b72`), 배포 완료.
- 확인한 것(PC, 배포본, 등장인물 켬): 왕복 3회 뒤 메모리 1158 → 1163 → 1167MB, 떠난 평원은 매번 해제. 수정 전은 왕복당 약 280MB 증가.
- 확인 못 한 것: 폰에서 FPS가 유지되는지. 사용자가 `?v=62`로 10분 진단을 뜨면 판정한다.
- 남은 것: 왕복당 약 5MB 증가의 원인. `tests/runtime-timers.test.js` 3번은 이 수정 전부터 실패.
- 다음: 폰 결과 확인 후 60fps 작업(몬스터·NPC 비용 정리, 환경 툰 셰이더 옵션). 규칙은 `CLAUDE.md`의 "메모리와 수명".

## 2026-11-19 11:20 — 구조 최적화 1번: 주인공 메시 병합 (배포 1b62d21)
- 순서는 실측 효과 순으로 재조정했다. 평원 활성 검사 대상은 이미 약 360개(village-active-candidates)라 풍경 합치기는 뒤로 미뤘다. 주인공이 그리기 명령의 절반 가까이를 차지했다.
- `src/player-mesh-merge.js`: 같은 재질·부모(스킨이면 같은 뼈대·자세)인 부품을 로드 때 하나로 합친다. 0.3 전용, `?mergeplayer=0`으로 끈다.
- 측정(PC, 평원 같은 위치): 주인공 메시 35 → 19, 그리기 명령 본 패스 90 → 69, 그림자 32 → 18 (합계 −29%). 머리·귀·방패 화면 동일 확인.
- 첫 배포(ddd1749)는 합친 외곽선의 감는 방향이 빠져 머리가 검게 보였다. 1b62d21에서 고침(약 10분 노출).
- 숲 541K·동굴 323K 삼각형 측정. 동굴 허수아비 36K(본체+외곽선) — 가벼운 버전 전후 비교 후 교체 예정.
- 다음: 지형 단계화(평원 지면 93K) → 몬스터 공유·풀링 → 외곽선 화면 처리(옵션).

## 2026-11-19 14:30 — 폰 저하 분석과 원경 LOD
- 폰 기록(12:35~12:42): 그리는 양은 같은데 프레임당 작업이 9 → 45ms로 늘었다. PC에서 대평원 4회 왕복+전투를 재현했지만 물체·뼈대·애니메이션·관찰자 수는 늘지 않았다(누적 없음). 대평원이 폰 예산의 2~3배라 발열 후 무너지는 것으로 판단.
- 원인 하나: 묶음 LOD의 "먼" 단계가 원본과 거의 같은 무게(덤불 2,238/2,499, 참나무 2,383/3,085). 0.4의 파생 LOD(v04/detail-lod.js)를 0.3에 켜고 크기 등급별(나무/벽·소품·울타리/작은 것) 화면 비율 단계를 줌. `?detaillod=0`으로 끔.
- 측정(PC, 마을 입구 같은 위치·4방향): 제출 삼각형 1,542K/770K/751K/617K → 791K/567K/547K/499K. 풍경만 857K → 199K.
- 남은 큰 덩어리: 주인공 130K(본체 71K + 외곽선 59K, 8본 스키닝), 지면 51~93K, NPC·몬스터 외곽선.
- 14:50 (fe6aeb0) 인덱스만 줄이는 단순화(meshoptimizer): 지면 93,312 → 11,197(4cm 이내 삼각형 제거), 외곽선 껍질 절반(주인공 몸 외곽선 25,945 → 12,969, 늑대·여우·대장장이 등 런타임 껍질은 몸의 정점 버퍼를 공유하고 자기 인덱스만 가짐). `?simplify=0`.
- 측정(PC, 대평원 같은 위치 4방향): 617/635/929/672K → 505/522/812/550K. 6bc29e4 이전(LOD 전) 대비 마을 쪽 최대 −49%.
- 미확인: 화면 차이(미리보기 창이 작아 판정 불가), 폰 FPS.

## 2026-11-19 저녁
- 마차 습격 연출: `story.js` ambush 절, `wagon-rig.js`(배치된 마차를 굴리고 눕히고 세움), `wagon-horse.js` pose(gallop/rear). 화면 미확인 — 카메라 각도·전복 방향·마부 위치 검수 필요.
- NPC 생동감: `cast-models.js` behave(), story가 village NPC에 roam 부여. 턱 늘어짐은 목 위주 시선으로 대응(원인 추정, 화면 확인 필요).
- 보류: 0.3 설정 창의 개발용 항목 숨김(사용자 답 대기), 첫 실행 흐름(타이틀 전 프롤로그 vs 그림 타이틀, 사용자 답 대기), 폰 성능 기록 분석(새 기록 필요), PC 60Hz 상한(제외됨).
- 도트음은 승인 전이라 `?blip=1`에서만.

## 2026-11-19 23:55 — 오프닝 재구성, 말 리그
- 오프닝(`story.js` SCENE): 대평원 부감 → 잠든 주인공(짐칸, 뒤쪽 낮은 시점) → 마부 비명 → 눈 뜨기(`.v03-wake-veil`, 시점) → 늑대가 장작통 뒤에서 말에게 도약 → 말·마차 함께 쓰러짐 → 전투. 주인공 눕히기는 `holdsPlayer`(main.js 지면 고정 생략).
- 말(`models/wagon-horse-rig.glb`, Blender 스크립트 `.cache/blender/horse_rig_v19.py`): Idle(12초)·Walk·Gallop·Nervous·Rear·Fall·Down·GetUp(늑대 Rise_From_Lie 단계 참고). 쓰러짐 계열은 프레임마다 지면 고정(꼬리 제외).
- 마차 충돌: 맵 마차 `collision:'none'`, 자세별 상자를 `createAuthoredPlacementNavigation`으로 교체(약참조).
- 화면 미확인: 내장 브라우저가 숨김 상태면 로딩이 70%에서 멈춘다(앱 창을 앞에 두어야 함).

## 2026-11-20 08:00 — 메모리·끊김 조사 (폰 성능 기록 2개 기준)
- 확인된 것
  - 맵 자체는 왕복 4회에서 누수 없음(`tests/leak-probe.mjs`, 현재 코드에서 다시 돌게 고침).
  - 마차·말이 대평원 방문마다 남던 누수 수정(`owned-model.js`). CLAUDE.md에 "메모리 검토" 절차 추가.
  - 늑대 처치 순간의 끊김: 금화·길잡이 빛·퀘스트 표식 셰이더가 그 프레임에 만들어졌다(폰 기록 25~106ms). Babylon 9.31은 효과를 쓰는 메시가
    0개가 되면 효과를 지우므로, 준비용 메시를 지우면 준비가 무효가 된다. 준비용 메시를 유지하도록 수정, PC에서 처치 프레임의 새 셰이더 0개 확인.
  - 성능 기록에 빌드 식별(`build`: 청크 이름)과 재질·텍스처·관찰자 수 추가. 폰의 `jsHeapMB`는 고정값이라 판단에 쓸 수 없다.
- 열려 있는 것
  - 마을 35fps·몬스터 있는 대평원 35fps(안드로이드 고품질): 프레임당 CPU 19~24ms, 대부분 장면 렌더. 원인 구분용 기록(0.3 `&cast=0`, 0.2) 대기.
  - 몬스터가 나오는 대평원 진입 때 pbr 셰이더 16개가 한 프레임(196ms)에 만들어짐(기록 3b98, 180.8초). 0.2 몬스터 준비 경로. 미수정.
  - 주민 모델 노드가 맵을 떠난 뒤에도 방문마다 남는다(dispose됨, 참조 위치 미확인). 힙 총량은 PC 3회 왕복에서 늘지 않음(998→1047→1004MB).
  - 대평원 첫 방문 뒤 PC 힙이 약 400MB 늘어난 채 유지(몬스터 풀·모델 라이브러리로 추정, 미확인).
  - 잠든 주인공의 눈 뜬 얼굴, 방패 밀치기 떨림, 프롤로그 몰입감(B).

## 2026-11-20 09:20 — 쓰러진 말·마차 접지, 풀숲 크기, 오프닝 텍스처 메모리
- 확인된 것(로컬 PC 게임에서 측정)
  - 쓰러진 말이 0.6m 떠 있던 원인: v21 지면 고정이 꼬리 일부만 제외해 늘어진 꼬리 끝이 높이를 정했다. v22(`horse_rig_v22.py`)는 스킨 가중치로
    몸통·다리·꼬리를 나누고, 몸통이 땅에 닿게 한 뒤 다리를 처지게 하고 꼬리를 땅에 눕힌다. 게임 안 최저점과 지면 차이 3cm.
  - 쓰러진 마차: 90도에서는 바퀴 축만 닿고 덮개가 0.5m 떴다. 단면 실측으로 109도(1.9rad)에 바퀴 테두리·덮개 어깨가 함께 닿는다.
    `wagon-rig.js`가 모델 외곽점(`wagon-model.js`의 `contact`)으로 모든 각도에서 최저점을 지면에 맞춘다. 전복·밀기 전 구간 0~7cm.
  - 풀숲: 맵은 덤불 루트를 배치 배율×0.33(0.23~0.31)으로 쓰는데 습격 풀숲은 0.9~1.0이라 폭 6~7m·높이 4m였다. 같은 기준으로 맞춰 폭 2.1~2.6m.
    손수레·장작과 겹치면 비켜 놓는다.
  - 새로하기 때 텍스처 메모리: 말 텍스처가 4096 무압축(밉 포함 85MB, 평원 전체 추정 418MB의 5분의 1), 마차는 안 쓰는 노멀·러프니스 2장(10.6MB).
    말 1024, 마차 2장 제거 → 타이틀 대비 증가 164MB → 74MB, 최고 705MB → 615MB(엔진 텍스처 캐시 크기 합산 추정).
  - 성능 기록에 `textureMemory`(크기·형식으로 계산, 폰에서도 나옴)와 `previousRun`(직전 실행이 멈춘 단계, `run-trail.js`) 추가.
  - 주민 모델이 마을 방문마다 남던 원인: `character-interior-ink.js`의 관리자가 마지막 NPC 메시가 지워질 때 스스로 정리하지만, 모듈의 `managers` 집합과
    장면 해제 관찰자가 관리자를 붙잡고, 관리자의 `active` 배열이 마지막 프레임의 주민 메시를 붙잡았다. 수정 전 3회 왕복: 남은 스킨 메시 10→15→20,
    관찰자 +2/왕복. 수정 후: 10→10→10(직전 방문분만), 관찰자 증가 0. 마차·말은 왕복 3회 뒤 이전 것 전부 수거, 장면 개수 방문마다 동일.
  - 맵 자체 왕복(`leak-probe.mjs 4`): 지난 방문 `prepared` 생존 없음.
- 확인 못 한 것
  - 직전 마을 방문의 주민 메시 10개가 한 세대 남는 이유(늘지 않음, 붙잡는 곳 미확인).
  - 아이폰 14 Pro 새로하기 재시작이 위 메모리 때문인지. 아이폰에서 다시 해 봐야 한다. 재발하면 타이틀로 돌아온 뒤 성능 기록의 `previousRun`으로 단계 확인.
  - 장면 텍스처에 들지 않는 캐시 텍스처 약 290MB(몬스터 라이브러리 등 0.2 선적재분). 폰 프로필에서의 크기 미확인.
- 남은 것: 이 환경에 KTX2 인코더가 없어 말·마차 텍스처는 1024 JPEG(GPU 5.3MB씩)다. KTX2로 바꾸면 1.3MB씩.

## 2026-11-20 14:00 — 사용자 검수 9건 처리
- 확인(로컬 화면): NPC 외곽선 점·소매 검은 조각 제거(약초꾼 대화 동작에서 재현→해결), 마부 앞치마 늘어짐 원인 Agree_Gesture 0.9~1.5초, 오프닝 앉은 자세·무기 숨김, 말 일어나기 위치, 대화 중 대기 자세, 1920×1080 대화창, 튜토리얼 글씨.
- 미확인: 폰 화면, 다른 NPC들의 모든 동작, 1920 에뮬레이션에서 나무가 검게 보인 것(실제 화면 캡처에서는 정상, 에뮬레이션 문제로 추정).
- 열린 것: 8번 마을에서 본 평원과 실제 평원의 차이(방향 합의 필요). 9번 산 모양은 1차 적용, 사용자 판단 대기.
- QA: 창이 가려져도 `requestAnimationFrame`을 setTimeout으로 바꿔 넣으면 게임이 돈다(페이지에서만, 코드에 남기지 않음). `moonforestV03.debug.castVisual(id)` 추가.

## 2026-11-20 14:40 — 오늘 작업분(30ab84a..dd7d0bf) 메모리·최적화 검토
- 누수: 없음. 마을↔대평원 4회 왕복에서 장면 개수(메시·재질·텍스처·지오메트리·노드·해제 관찰자) 방문마다 동일, 떠난 마을 주민 메시는 직전 방문분 2개만 남고 이전 것은 전부 수거, 힙 1144→1079→981→981MB.
- NPC 재질 양면 변경: 대화 시작 전후 컴파일된 셰이더 수 95→95(보이는 순간에 새로 만들지 않음).
- 고친 위반: 그리는 중 화면이 드러난 뒤에도 남던 레이어·애니메이션, 타일 배경 이동 애니메이션, 프레임마다 만들던 진행률 객체·문구, 불러오기 로딩 표시를 지우던 CSS, 로딩 구간으로 앞당겨진 프롤로그 곡 디코드.
- 그대로 둔 것(사용자 판단 필요): 프롤로그(`v03-opening-*`)와 로딩 카드(`#loading::after` 130%×260% `will-change`)에 같은 종류의 화면 크기 filter·blend·will-change가 이전부터 있음. 새로하기 구간(아이폰 재시작 구간)에 겹친다. 화면이 달라질 수 있어 손대지 않음.
- 그대로 둔 것: 대화 중 세계가 멈추지 않게 된 뒤, 대화 도중 몬스터가 다가와 공격하면 조작이 막힌 채 맞는다(대화 시작은 비전투에서만 가능). 현재 퀘스트 동선에서는 대화 장소에 몬스터가 없다.
- 지울 파일: `ArcherPreview/src/v03/sleep-pose.js`(앉은 자세로 바뀌어 참조 없음), `ArcherPreview/src/v03/models/wagon-horse.glb`(리그 없는 옛 말).

## 2026-11-20 15:40 — 오프닝 재연출, 튜토리얼 7단계, 로딩 설명·팁, 슬로우 설정

사용자 검수(연속 요청)에 따른 변경. 화면 확인은 PC 내장 브라우저(1280×720), 폰은 미확인.

- **오프닝 위치**: 마차·마부·시작점을 갈림길(-61,-20) 서쪽의 곧은 평지 길 위로 옮김(`chapter1.js`: 마차 -71.49,-25.83, yaw -2.078; 이전 진입선은 높이 3.97→0.31m 비탈). 달리는 구간 14m, 지면 0.64→0.21m.
- **끌채**: `wagon-model.js`에 경첩 노드. 말이 쓰러져 있으면 끝이 말 등 옆 땅에 놓이고(`dropShafts`), 일어날 때 같이 올라옴.
- **자세 덮어쓰기**: `bone-pose.js`(뼈 방향만 회전, 늘어남 없음) + `story-poses.js`(눕기·무릎 세우기·밀기). `sit-pose.js`는 같은 코어를 씀. NPC는 `cast-models.js`의 `overlay(fn)`로 받음(fn이 다음 갱신 간격을 돌려줌: 누운 상태 1/30초).
- **마부**: 마차가 넘어가는 쪽으로 떨어져 눕고(누운 채 조금씩 움직임), 늑대를 잡으면 앉기→무릎→서기로 일어나 마차·말을 돌아(`buildRoute`: 두 상자 모서리 그래프 최단 경로) 주인공에게 와서 대화를 시작함. 짧은 외침은 머리 위 말풍선(`hud.setBubble/moveBubble`).
- **주인공**: 마차 뒤에서 굴러 나와 늑대와 약 8m 거리. **늑대**: 이동·시점 단계 동안 말을 물어뜯음(`Pin_Throat_Bite_R5`, storyHold), 달릴 때 진행 방향을 봄.
- **튜토리얼**: 이동(8m) → 시점 → 회피 → 방어 태세(0.8초 유지) → 일반 공격 → 방패 밀치기 → 강공격 → "늑대를 처치하세요". 강공격 일회 팁은 삭제(단계가 됨).
- **마차 밀기**: 첫 구령부터 두 사람이 미는 자세로 마차를 잡고 올라오는 만큼 따라 들어감(입력 정지, 끝나면 해제).
- **말**: 쓰러져 있을 때 가슴 호흡·머리 들기·다리 떨림(`wagon-horse.js`, 뼈 4개).
- **슬로우**: 확대 32%·0.7초 기본, 설정 "전투 연출"에서 켜기/일반 전투 적용/확대/길이(`slow-fx.js`, `moonforest:slow-fx:v1`). 일반 전투는 내 공격 시작 때만, 직전 슬로우 뒤 2.5초 이후.
- **로딩 화면**: 맵 이름·설명과 누르면 넘어가는 팁(조작 10 + 이야기 8, 섞은 순서)(`loading-lore.js`, `load.*` 문구 5개 언어). `loading-view.js`가 `#loading[data-place]`를 씀.
- **기타**: 상호작용 버튼 뒤 ?/! 제거, 대화 중 피격 없음(`shieldTalk`), `sleep-pose.js`·`wagon-horse.glb` 삭제.

확인: `v03-shell`(13/14, 로컬 전용 1건 제외)·`v03-i18n`·`v03-slow-lore`·`v03-wagon-rig`·`v03-cast-life` 통과. 누수 검사 8회 왕복 heap 308/162 반복, `prepared` 잔존 없음(`0:ground` 표시는 커밋 전 코드에서도 같음).

남은 것(사용자 확정): 지명 변경(몬트하임 마을·윈드몬 대평원), 말 일어나는 동작 떨림(Blender), 적 타게팅, 상태창·인벤토리 HTML 샘플, 원경 캡처 이미지, 망토(뼈 사슬+스프링), 점프·장애물 넘기. 결정 대기: 프롤로그·로딩 카드 전체 화면 층 경량화.

## 2026-11-20 16:30 — 지명, 슬로우 1회·집중선, 로딩 순서, 지역 이름·퀘스트 카드, 프롤로그 전환

화면 확인은 일부만(아래). 사용자가 브라우저 창을 직접 쓰는 중이라 나머지는 사용자 확인 대기.

- **지명**: 몬트하임 마을 · 윈드몬 대평원(미니맵, 이정표, 포탈, 로딩, 5개 언어). `boot.js`의 `PLACE_NAMES`는 이전 기록 호환용이라 그대로.
- **슬로우**: 한 전투에 1번, 그 전투에서 먼저 일어난 공격(내 것이든 적의 것이든). 튜토리얼도 같음. 전투가 없는 채 4초(`SLOW_CALM`)가 지나면 다음 전투. 저스트 가드의 0.4초는 그대로.
- **집중선**(`play-hud.js` `paintFocus`): 640×360 캔버스에 한 번 그린 쐐기 84개를 화면에 늘려 얹음. 슬로우 동안 클래스 하나로 켬(투명도·뒤집기 변환만, 프레임 작업 없음). 설정 `lines`(기본 켬).
- **로딩**: `loading-view.js`가 `#loading[data-art]`(pending/ready/none)를 씀. 0.3은 그림이 뜬 뒤에만 글자를 보임(`v03.css`, `loading-lore.js`). 그림 실패 시 글자는 바로.
- **지역 이름**: 맵에 들어서면 화면 가운데에 4.2초(`hud.showPlace`, `.v03-place`). 오프닝 장면 위에는 안 띄움.
- **퀘스트 완료**: 가운데 띠 대신 오른쪽 안내 카드(`hud.questDone`/`hud.questNext`). 보이던 카드는 뒤로 미룸.
- **프롤로그 → 장면**: 검은 화면·눈 뜨는 깜빡임 없이, 마지막 그림(끝까지 보면 흰 빛)에서 장면으로 겹쳐 넘어감(`opening.js` release, 1.3초). 9초의 1인칭 `wakeVeil`은 유지.
- **프롤로그 글자**: 줄이 다 보인 뒤 0.45초 쉬고 한 글자씩(약 60ms). 장면 대기(`sceneUp`)로 무대가 먼저 비치지 않게.
- **튜토리얼**: 일반 공격 단계는 3연타(끝내기)까지, 강공격은 길게 눌러야 통과.
- **0.2 수치 변경**: 확대 기본·하한 2(0.3만), 쓰러진 마차 충돌 상자를 실제 물체 크기로(말 상자 따로).
- **HP바**: 칸 표시 제거, 플레이어 `#8df3b1`, 적 `#f38d8d`.
- **말**: `wagon-horse-rig.glb` v25. 기상 동작을 땅 맞춤 뒤에 시간 방향으로 다듬음(키 3.5개). 클립 수치(프레임 간 튐, 상대 단위): 가슴 평균 5.5→2.5, 최대 59→12. 게임 화면 미확인.

확인: `v03-*`·`minimap-travel` 85개 통과(로컬 전용 1건 `map-loading-art-flow` 3번 제외, HEAD 코드에서도 같음). 누수 검사 8회 왕복 heap 308/162 반복, `prepared` 잔존 없음. 화면: 집중선 모양, HP바, 늑대 첫 공격 슬로우 1회.

미확인(화면): 프롤로그 전환, 지역 이름, 퀘스트 카드, 실제 맵 이동 로딩 순서, 집중선 설정 줄, 말 기상, 적 HP 색.

남은 것: 적 타게팅, 상태창·인벤토리 HTML 샘플, 망토(뼈 사슬+스프링), 점프·장애물 넘기, 원경 캡처 이미지.

## 2026-11-20 16:45 — 적 타게팅

- `src/v03/combat-target.js`: 대상 1개와 연속 공격 대상 1개만 기억(목록·할당 없음, 프레임당 비교 몇 번).
  - 대상: 내 공격이 맞은 적, 또는 나를 때린(막힌 것 포함) 적. 죽거나 16m 넘게 멀어지거나 8초 동안 서로 맞은 게 없으면 놓음. 맵이 바뀌면 놓음.
  - 방향 입력 없이 공격·강공격·방패 밀치기·방어 태세를 누르면 9m 안의 대상을 봄(방향을 누르고 있으면 기존대로 그 방향).
  - 연속 공격(3타 + 강공격, 사이 1.6초 이내)은 첫 타 대상을 유지: 더 가까운 적이 있어도 그 적을 보고, 다가가는 동안 초당 4rad 이내로 따라 돎. 도중에 다른 적에게 맞아도 대상은 안 바뀜.
- 연결: `main.js`(공격 시작 조준, 방어 올릴 때 1회, 돌진 대상·추적), `boss-encounter.js`(피격·방어 피드백에 때린 적을 8번째 인자로), `boot.js`(`combatEvent`/`aimTarget`/`aimReach`/`chainFoe`).
- 확인: `v03-combat-target`(2) 통과, `boss-battle`·`boss-combat`·`combat-updates`·`combat-readability` 60개 통과. 화면 미확인.

## 2026-11-20 17:50 — 타이틀·언어 선택·상태창 샘플, 다음 세션 인계

- 타이틀 메뉴: 시작 시 테두리 없음, 방향키·W/S로 움직일 때만 표시(문서에서 키를 받음), 표시는 ▶. 화면 확인.
- 언어 선택: 고른 언어팩을 그 화면에서 받고 아래 3px 선(받는 중 흐름 → 완료 시 가득)이 끝난 뒤 로고. 언어팩 로딩은 `__moonforestSplash.picked` 시점에 시작. 화면 확인(개발 서버 기준 25ms).
- 맵 이동 직후 "이동 지점에 가까이 가세요" 숨김(0.3).
- 프롤로그 건너뛰기 때 그릇 그림자가 내려오던 것 제거. 건너뛰기 전환(검은 화면 없음)·슬로우 1회(늑대 첫 공격)·타게팅 대상 지정은 화면 확인.
- **상태창·인벤토리 샘플**: https://claude.ai/artifact/8o96WWvwvJWA7sKTqVgFNW (사용자 검수 대기). 구성: 왼쪽 능력치 + 착용 가능 장비, 오른쪽 캐릭터(드래그 회전·확대)와 양옆 부위 8칸, 가방 6×5·종류 탭·상세 비교. 캐릭터는 자리표시 블록 모형. 적용 시 실제 모델·같은 scene·같은 카메라(DESIGN.md 5절).
- **화면 미확인(브라우저 창이 숨겨져 게임이 멈춤)**: 지역 이름 표시, 퀘스트 완료 카드, 맵 이동 로딩의 그림→글자 순서, 말 기상 v25, 적 HP 붉은색, 내 공격이 먼저인 슬로우, 타게팅 방향 전환·추적.
- **망토 사전 조사**: `violet-warrior-v2.glb`에 망토 뼈가 이미 있음(`CTRL-Cape.01~04` × R·C·L 3줄, `DEF-Cape`, `DEF-Cloth` 9×5 격자). Blender 재리깅 없이 런타임 스프링으로 줄 3개(뼈 12개)를 움직이는 방향이 가능해 보임. 어느 뼈가 망토 메시에 묶여 있고 클립이 무엇을 움직이는지는 미확인.
- 남은 것: 망토, 점프·장애물 넘기(+전투/비전투 전환), 원경 캡처 이미지, 상태창 적용(검수 후).
- 미배포 커밋: 1b843c2, 347413c, ac98fca, 37d143b, 5400edd, f2ee661, d7e9db8, 940428e (마지막 배포 6b366d1).

## 2026-11-20 18:20 — 새 주인공 모델 준비(현재 모델은 유지), Meshy 연결

- 결정(사용자): 지금 적용된 주인공 모델은 그대로 두고, 새 캐릭터를 따로 만든다. 리깅·모션은 유지(지금 골격·비율에 맞춤). 기본은 갑옷 차림이지만 의상·장비를 바꿀 수 있게 파츠를 따로 만든다. 먼저 필요한 것은 **갑옷을 입지 않은 T포즈 원화**.
- 설정(사용자): 주인공은 왕국에서 활동하는 견습 용병. 이상한 꿈을 꾸던 무렵 아버지에게서 마을이 마물로 위험하니 도와 달라는 연락을 받고, 평소 알고 지내던 교회의 부탁도 겹쳐 고향으로 돌아간다.
- Meshy: Claude 앱 로컬 MCP로 연결됨(잔액 조회·형상·텍스처·내려받기 확인). 시험작 "병사의 검" 3,148면(`.cache/meshy/soldier-sword/`), 지금 검 9,818면·방패 9,606면. **3D 생성은 요청 시에만, 이미지 생성에는 쓰지 않음.**
- 지금 주인공 모델 삼각형: 몸 25,945(+외곽선 복사본), 머리카락 12,547(+복사본), 망토 10,308, 검 9,818, 방패 9,606, 합계 약 11만.
- 망토 스프링(`cape-spring.js`)은 작업 폴더에 있고 개발 서버에서 켜져 있음. **미커밋**(누수 검사 재실행 필요), 화면 확인 전.

## 2026-11-20 19:15 — 배포 88cb0d6, 병사의 검 교체

- **배포**: `archer`·`warrior` = `88cb0d6`, CI 성공(19:0x). 오늘 오후 작업 전부 포함. 망토 스프링은 배포본에서 꺼짐(개발 서버·`?cape=1`만).
- **병사의 검**(`src/v03/models/soldier-sword.glb`, 3,148면, KTX2 1K): 기존 검 선택(`#sword-select`)에 "병사의 검 · 공격력 +6"(수치 임시)으로 추가. 고르면 기본 검 메시와 외곽선 셸(같은 지오메트리 공유)의 지오메트리·그림만 바꿈 → 손 위치·공격 판정·외곽선은 그대로. 처음 고를 때 한 번만 내려받음. 맞춤: 검 로컬 Y축, 날 끝 -0.951, 가드 중심 0.55, 배율 2.048(Meshy 원본 → `Sources/props/soldier-sword-2026-11-20/`).
- 확인: `equipment` 테스트(모양 교체·복원·셸 동반·한 번만 로드) 통과. 게임 화면(숨김 창 + RAF 대체)에서 손에 쥔 모습·외곽선·복원 확인. KTX2 본은 게임 로더로 읽힘(BC7, 1024) 확인.
- 화면 확인 요령(브라우저 창이 숨겨져 있을 때): `requestAnimationFrame`을 워커 타이머로 대체하면 로딩·플레이가 진행된다(페이지 로드 직후 주입, 끝나면 원복). 엔진 `_renderLoop`만 손으로 돌리면 로딩이 132/132에서 멈춘다.
- 망토: 정지 상태에서 켬/끔 비교 시 깨짐·늘어남 없음. 달릴 때 모습은 미확인(검사 때 입력이 막혀 있었음).
- 새 주인공: 부위는 머리카락/두상(승모근까지)/손/발/몸으로 나누되, 몸은 대머리·맨몸 T포즈 한 벌로 생성해 Blender에서 자르고, 머리카락은 따로, 의상은 기본 몸이 입은 그림으로 생성하기로 제안(사용자 원화 대기). 주인공은 8K 원본 → 게임용은 줄이고 PC 4K/폰 2K.


## 2026-11-20 19:45 — 새 주인공 파츠 1차 생성 (Meshy)

- 사용자 원화(GPT) 7장으로 4개 생성, 145크레딧(잔액 1,318 → 1,173). 원본: `Sources/characters/hero-v2-2026-11-20/`(glb 4개 + `concept/` 원화, **git에 넣지 않음** 54MB), 작업본 `.cache/meshy/hero-v2/`.
- 설정: meshy-7.1 + 울트라 지오메트리(2k), 텍스처 meshy-7(몸 8K, 나머지 4K), `image_enhancement:false`, PBR 끔, 포즈 옵션·텍스처 프롬프트 없음(프롬프트를 주면 참고 이미지 대신 프롬프트를 따름).
- 결과(Blender 렌더 `.cache/blender/hero2_*.png`, 스크립트 `hero2_render.py`): 몸 201,922면 양호 / 몸의 얼굴은 눈 비대칭·입 뭉개짐 / 발 126,530면 양호 / 손 237,022면 정상이나 힘줄이 실사풍 / **머리카락 실패**(두께 0.02의 납작한 판, 468,580면).
- 머리카락 재시도 입력 준비됨: 전신 원화의 민머리를 5.16배 키워 머리카락 원화를 얹은 합성(`concept/hairhead-front.png`, `-back.png`). **아직 생성하지 않음**(크레딧 사용 승인 대기).
- 다음: 두상(승모근까지) 원화를 크게 받아 얼굴 따로 생성 → 몸에서 머리·손·발 잘라 파츠화 → 기존 골격에 웨이트 이식.

## 2026-11-20 22:45 — 새 주인공 v2: 사용자 웹 생성 모델로 조립, 검수 페이지 공유

- **입력**: 사용자가 Meshy 웹에서 만든 4개(`Sources/characters/hero-v2-2026-11-20/web/` body 167,020면·hair 1,928,148면·hand·foot). 이번 단계는 몸+머리카락만 사용(손·발 별도 파츠는 아직 안 붙임, 몸에 붙은 손발 사용).
- **사용자 지시**: (1) 모델 형태에 손대지 말 것(다리 각도를 골격에 맞춰 돌리려던 계획을 반려) (2) 게임에 띄우지 말고 검수용 HTML로 공유, 조작은 게임과 같게 (3) 5분마다 보고.
- **방식**: 메시는 균일 축소(0.5795)와 면 수 줄이기만. 골격과의 자세 차이는 스킨의 inverse bind matrix에 뼈별 회전·이동으로 기록(`Hero_Body_Bind` 스킨, 65개 뼈). 손 크기도 그대로(기존 손이 19% 큼 → 손가락 굽는 위치가 뼈와 조금 어긋남, 미해결).
- **파이프라인**(`.cache/blender/h2_*.py`, 헤드리스 Blender): `h2_marks`(관절 자동 탐지: 팔·다리 단면, 손가락은 메시 연결 성분+기존 골격 비율) → `h2_build1`(48,000면, 자동 웨이트, fit 기록 `hero2/h2_fit.json`) → `h2_hair`(색으로 머리 틀 제거, 22,000면) → `h2_build2`(머리카락 얹기: 1.12배·뒤/위 4mm) → `h2_export`(기존 GLB에서 골격·검·방패·모션 9개를 바이트 그대로 복사, 옛 몸·얼굴·머리·귀·목·망토 제거, 새 메시+외곽선 추가 → `hero2/hero-v2.glb` 28MB).
- **플레이어 옵션 일치**: `KHR_materials_unlit`+색 텍스처+양면, 외곽선은 뒤집은 껍질(몸 0.0005·머리카락 0.00034, 기존 값 측정), 이름 `*_Outline`(게임의 런타임 단순화 정규식에 맞음). 발바닥이 0.031 뜨므로 `Hero_Ground` 노드로 내림.
- **검수 페이지**: `ArcherPreview/review/hero-v2/`(index.html·main.js·dodge-table.js·vite.config.mjs), Windows에서 `h2_vite.py`로 vite 빌드 → `.cache/review/hero-v2/`. 공유 링크 https://claude.ai/artifact/WJtRMAsojsWv6EJzooZCqv (아티팩트는 .glb를 못 올려 모델을 base64 JS 두 조각으로 실음, 검·방패 텍스처는 JPEG로 줄여 18MB).
- 확인: 헤드리스 Chromium(WebGL)에서 로드·모션 9개·W/J/J길게/F길게/Space/H 동작, 구르기 4.65m 이동, 폰 크기 배치. **미확인**: 실제 폰·아티팩트 프레임 안에서의 동작, 게임 적용(하지 않음).
- 남은 것: 손·발 별도 파츠 붙이기, 두상 별도 생성(얼굴 품질), 머리카락 갈래 뼈+스프링(사용자와 방식 합의됨), 검 위치를 새 손에 맞추기, KTX2 텍스처, 게임 매니페스트 연결(사용자 승인 후).
- 주의(도구): `device_commit_files`가 같은 stagedPath를 다시 보낼 때 이전 사본을 쓰는 경우가 있었다(2회). 고친 파일은 새 이름으로 복사해 보낸 뒤 기기에서 내용 확인.
- 미커밋: 위 `review/hero-v2/` 4개 파일과 문서 변경.

## 2026-11-20 22:35 — 새 주인공 v2b: 머리카락 다시 붙임, 게임의 주인공 옵션을 검수 페이지에 적용

- **사용자 반려(22:15)**: 첫 검수본이 원화와 다르다. 지시 순서: (1) 대머리 모델에 머리카락 붙이기부터 다시 (2) 그다음 카툰 셰이딩·옵션을 플레이어와 일치.
- **첫 판의 잘못**: ①머리 틀을 색으로 지울 때 머리카락의 밝은 부분까지 지워 뒤에 구멍 → 그걸 가리려 머리카락을 12% 키움 ②면 수를 줄이며 UV가 깨져 흰 얼룩 ③게임이 실행 중에 입히는 주인공 옵션(`player-detail.js`, `character-style.js`의 player, `attachCharacterOutlines`, `world.js`의 노출 1.15·대비 1.08)을 확인하지 않고 GLB 재질만 맞춤.
- **다시 한 것**(`.cache/blender/h2_hair_v4.py`, `h2_hairfit3_d.py`, `h2_body3_run.py`, `h2_export2_run.py`):
  - 머리 틀 제거는 살색 면의 가장 큰 연결 덩어리만. 머리카락 30,000면, 새 UV에 원본 색을 Cycles로 다시 구움(2K), 틈으로 보이던 살색 조각은 머리색으로, 머리색은 원화(134,97,88)에 맞춤.
  - 머리카락 크기·위치는 머리 있는 원화(`concept/ref-full-front.png`)의 머리카락 윤곽과 IoU가 최대가 되게 탐색(k=0.608, IoU 0.72). 머리카락은 균일 축소·이동만.
  - 머리카락 밖으로 나오는 두피는 머리 중심 쪽으로 눌러 넣음(얼굴·이마 제외, 664개 꼭짓점).
  - 몸도 새 UV에 원본에서 다시 구움(4K). 살색 G·B를 4% 올려 원화에 맞추고 옷은 1.35배 밝게.
  - 머리카락도 몸과 같은 `Hero_Body_Bind` 스킨의 Head에 묶음. 산출물 `hero2/hero-v2b.glb`.
- **검수 페이지**: `review/hero-v2/main.js`가 게임 모듈 3개를 직접 import해 적용, 노출·대비도 같은 값. 같은 링크에 새 버전 게시.
- 확인: Blender 정지 렌더로 원화와 같은 구도 비교, 헤드리스 Chromium에서 옵션 3개 적용·오류 없음. **미확인**: 실제 폰.
- 남은 차이: 서 있는 자세(모션이 다리를 벌림), 텍스처에 그려진 음영이 없음(기존 주인공은 텍스처에 음영이 그려져 있음), 목선의 회색 얼룩(원본 텍스처), 옆머리 끝 모양.
- Blender 4.5 기본 뷰 변환(AgX)으로 렌더가 물 빠져 보였다. 색 비교 렌더는 `view_transform='Standard'`로.

## 2026-11-20 22:54 — 새 주인공 v2c: 골격을 모델에 맞춤 (사용자 지시)

- **사용자 지시(22:50)**: "리깅에 모델을 맞추지 말고 모델에 리깅을 맞춰라." v2b까지는 모델의 부위를 기존 골격의 관절 위치로 옮겨 붙여서, 기존 골격의 목 간격만큼 목이 늘어났다.
- **v2c 방식**(`.cache/blender/h2_export3_run.py` → `hero2/hero-v2c.glb`): 골격 관절 64개의 기본 위치·방향을 모델의 관절(`h2_fit.json`의 hF, R)로 옮김. 스킨의 inverse bind는 그 모델 자세의 역행렬(메시는 모델 좌표 그대로). 모션은 회전 채널을 그대로 두고, 관절(Hips 제외)의 이동 채널만 새 골격의 고정 간격으로 교체. 발바닥 높이 0.0375만큼 `Hero_Ground`로 내림.
- 확인: 헤드리스 Chromium에서 목 길이 정상, 달리기·공격 동작. 같은 링크에 게시(버전 1795182831-05bf). 실제 폰 미확인.

## 2026-11-20 23:58 — 폰 성능 기록(22:03~22:14, 배포본 e7519f5) 분석과 수정 2건

- 기록: `moonforest-performance-2026-11-20T13-14-04-345Z.json`(495초, 28,231프레임, Android Chrome, 1354×652, quality high). 평균 57.6fps, 프레임당 JS 10~12.8ms, 시간이 지나며 느려지는 추세 없음(누수 신호 없음). 문제는 60~190ms 프레임이 몰려 나오는 구간들.
- **수정 1 — 슬로우 확대 때 지형 LOD 급변**: `village-lod.js`·`village-scenery-cache.js`·`tree-occlusion.js`가 `camera.screenArea`(FOV에서 계산)로 세부 단계를 고른다. 슬로우 확대가 FOV를 32% 좁히면 맵 전체의 단계가 올라간다. 기록에서 약 1.2초짜리 구간(61.5s, 95.2s, 162.5s, 340.4s, 421.3s)에 삼각형 0.70M→1.06M, 드로우 61→93, 프레임 60~165ms. `src/v03/zoom-lod-pin.js`로 확대 동안 screenArea를 확대 전 값에 고정(`story.js` `updateSlowZoom`). 테스트 `tests/v03-zoom-lod-pin.test.js`.
- **수정 2 — 무기 자세 맞춤의 전체 탐색 반복**: `player-melee-aim.js`의 넓은 탐색(324자세)이 한 번에 81~88ms(95.2s·95.9s·96.1s). 닿지 않는 대상이면 0.15초마다 반복됐다. 못 맞춘 뒤에는 0.6초 뒤에 다시 하도록 변경(공용 소스, 0.2에도 적용).
- **확인**: 관련 테스트 통과. **미확인**: 폰에서의 효과. 기록에 슬로우 발동 표시가 없어 구간 일치는 삼각형·드로우 변화로 본 것 → 배포 후 같은 조건으로 다시 기록해 확인해야 "원인"으로 확정.
- **남은 것**: (a) 맵 도착 직후 끊김(153s, 247~250s, 318~329s, 355s, 421s, 549s): 프레임 간격 60~176ms인데 JS는 9~25ms → GPU 업로드·셰이더 쪽으로 보이나 미진단. (b) 슬로우 구간의 `playerAnimationMs` 10~48ms(animator.update) 미진단. (c) 시작 직후 5초의 drawSubmission 91~145ms.
- 미커밋·미배포.

## 2026-11-21 00:12 — 배포 09908aa

- `archer`·`warrior` = `09908aa`, CI 성공. 포함: 슬로우 확대 LOD 고정, 무기 자세 탐색 간격. 폰 효과는 재측정 전.
- 사용자 제보: 다른 직원 두 명, 갤럭시 폰은 원활·일반 PC는 약 30fps. 원인 미확인(그 PC의 기록 필요). 후보: PC 고급 프로필의 화소 수(폰 0.88M px 대 1080p 2.07M px 이상)와 내장 그래픽, 브라우저 하드웨어 가속 꺼짐, 브라우저 절전 모드·30Hz 출력. PC 기본 목표는 120fps(`frame-rate-settings.js`)이고 프레임 루프에 절반으로 낮추는 로직은 없음.

## 2026-11-21 00:30 — 남은 끊김 진단(같은 폰 기록), 수정은 아직 안 함

같은 기록(`…T13-14-04-345Z.json`)의 `events`·`detailFrames.render.drawCpu`·`ktxUploads`로 본 것. **다음 세션은 여기서 시작.**

1. **플레이 중 셰이더 컴파일** — 247.7s(맵 도착 0.4초 뒤, activity '플레이')에 `createEffect pbr UNLIT,FOG,MOONFOREST_CHARACTER_STYLE`(뼈 0/4) 4개 34·24·18·18ms + `createShaderProgram` 38ms. 주인공 자신은 로딩 중에 준비된다(`main.js` 828·1280행의 `prepareModelShaders`). 따라서 도착 뒤 처음 나타나는 다른 캐릭터형 메시(0.3 등장인물, 소환 몬스터 `summonPreparation.mode:"cold"` 등)로 보이나 **기록에 메시 이름이 없어 미확정**. 할 일: `scene-diagnostics`의 slowCalls에 재질·메시 이름을 넣고, 확인되면 그 모델을 맵 로딩 때 `prepareModelShaders`에 포함.
2. **이동 중 지형 모델 준비** — activity '이동 · 모델 준비'/'모델 준비' 구간(55~63s, 156~163s, 318~329s; 60ms 이상 프레임의 절반가량). 그 프레임의 `sceneryGeometryMs`는 13ms 이하인데 `drawSubmissionMs`가 평소 4~8ms → 15~37ms. 새 단계 메시가 한 프레임에 몰려 처음 그려지며 버퍼가 올라가는 것으로 보임. `preparationBudget.atomicOverruns` 25→190. 할 일: 단계 교체를 프레임당 개수/삼각형 수로 나눠 켜기(`village-demand.js`·`village-scenery-cache.js` 쪽, 미독).
3. **4096 텍스처 올리기** — `ktxUploads`에서 4096² 6건이 22~60ms(6.8, 162.4, 187.1, 229.9, 329.1, 431.1s). 나머지 151건 합계 약 40ms. 선택지: 폰에서 고해상도 승격 상한을 2048로(화질 결정 필요) 또는 mip·블록 단위로 나눠 올리기.
4. **슬로우 구간의 `playerAnimationMs` 10~48ms** — LOD 급변 구간과 겹침. 09908aa 배포 뒤에도 남는지 새 기록으로 확인 후 판단. `animation.js` `update()`에 dt 비례 반복은 못 찾음(149~175행만 확인).
5. 기록 시작 4~5초의 91~145ms는 activity '모델 준비'(로딩 중 주인공 셰이더 준비) → 플레이 끊김 아님.
6. 318.0~318.9s, 420.7~422.2s, 548.7~549.3s의 200~436ms 간격은 맵 이동 시작·도착 시점. 로딩 화면이 떠 있었는지는 기록으로 구분 못 함.

## 2026-11-21 00:50 — 남은 끊김: 사용자 결정과 작업 순서 (다음 세션용)

- 사용자 결정: 화질은 그대로 두고 프레임을 지킨다. 텍스처는 2048로 내리지 않고 **여러 프레임에 나눠 올린다**. 지역이 더 추가될 예정이므로 자산마다 손보지 말고 **공용 처리 과정**으로 만든다.
- 순서: ① 지형 조각 나눠 켜기(`village-demand.js` 24KB, `village-streamed-environment.js`, `village-scenery-cache.js`) → ② 성능 기록에 셰이더 컴파일 메시 이름 남기고 해당 모델을 맵 로딩 때 준비 → ③ 텍스처 분할 업로드.
- ③ 설계 메모: 압축 텍스처 업로드는 전부 Babylon 엔진의 `_uploadCompressedDataToTextureDirectly` 한 곳을 지난다(`render-cpu-sampler.js`가 같은 지점을 계측). 그 지점에 공용 업로더를 두고, 바이트 수가 기준을 넘는 mip만 블록(4×4) 경계에 맞춘 가로 띠로 잘라 공유 준비 예산(프레임당 2ms) 안에서 올린다. 작은 mip을 먼저 올려 그동안 낮은 해상도가 보이게 한다. 규칙이 크기 기준이라 새 지역·새 자산은 따로 등록할 필요가 없다. 확인할 것: ASTC·ETC2·BC7에서 `compressedTexSubImage2D`, 불변 저장소(`texStorage2D`) 사용 여부, 컨텍스트 복구 시 재업로드.
- 검증 기준: 같은 조건 기록에서 `ktxUploads`의 `cpuMs` 최댓값 60ms → 5ms 이하, 60ms 이상 프레임 수(이번 115개) 비교.

## 2026-11-21 08:10 — 큰 텍스처 분할 올리기 (공용 처리 과정)

- 순서 변경: 00:50 항목의 ③(텍스처)을 먼저 했다. 이유: 폰 기록에서 "이동 · 모델 준비" 끊김 구간 안에서 텍스처 올리기 횟수가 함께 늘었다(322~329초에 5회). ①지형 조각 나눠 켜기, ②셰이더 메시 이름 기록은 아직 안 했다.
- 구조: `src/split-texture-upload.js`(공용, 지역·자산 목록 없음). KTX2 올리기 한 곳(`map-texture-lifetime.js`의 `_createTexture` 래퍼)에서 **최상위 단계가 1MB 이상**이면 이 경로로 간다. 2048 이상 압축 텍스처 전부(현재 2048 99장, 4096 75장, 8192 2장)와 앞으로 추가될 지역에 자동 적용.
- 방식: `texStorage2D`로 저장소를 잡고, 작은 단계(256KB 이하)는 즉시, 큰 단계는 4x4 블록 줄에 맞춘 가로 띠로 프레임당 예산만큼 올린다(폰 1MB, PC 4MB, 로딩 중 16MB). **마지막 띠가 올라간 뒤에만 로드 완료를 알린다**(`_uploadAsync` 래퍼가 기다림) → 흐린 중간 상태가 화면에 나오지 않고, 스트리밍 텍스처는 그때까지 기존 것을 유지한다. 화질 변화 없음.
- 맵 이동·모달 중에는 렌더 루프가 멈춘다(`frameLoop.setPaused`). 프레임이 100ms 넘게 없으면 타이머가 16MB씩 마저 올린다(로딩이 멈추지 않게). 대기 중 해제된 텍스처는 버리고 로드를 취소로 끝낸다. 컨텍스트 손실 시 대기열을 비운다(Babylon이 복구 때 다시 올림).
- 기기가 띠 올리기를 거부하면(형식별로 임시 텍스처에 1회 확인) 기존 Babylon 경로를 쓴다. 0.3에서만 켠다. `?splitupload=0`으로 끈다.
- 알아 둘 것: Babylon 9.31의 `_uploadCompressedDataToTextureDirectly`는 밉맵이 있는 텍스처에 이미 `texStorage2D`+`compressedTexSubImage2D`를 쓰고 `_hardwareTexture.memoryAllocated`에 기록한다. 형식 확인 코드가 이 플래그를 건드려 텍스처가 검게 나오는 버그를 실제 Babylon 검사에서 잡아 고쳤다.
- 확인한 것: 단위 테스트 7개(가짜 GL), 관련 KTX·텍스처 스트리밍 테스트 14묶음 통과. 헤드리스 크롬(SwiftShader, BC7) + 실제 Babylon 9.31 + 실제 4096·2048 KTX2: 기존 방식과 화소 차이 0(전체·1:1 확대, sRGB·선형), GL 오류 0, 4096 한 장 = 띠 21개·프레임당 1MB, 루프 정지 시 타이머로 완료, 대기 중 해제 시 버림.
- 확인 못 한 것: 폰(ASTC, Mali/Adreno)에서의 실제 시간과 띠 올리기 지원 여부, 게임 전체 화면, 왕복 누수 검사(`leak-probe.mjs`는 GL이 없어 이 경로를 지나지 않는다 — 배포 전에 브라우저에서 확인 필요).
- 검증 기준(새 폰 기록): `ktxUploads`의 `cpuMs` 최댓값 60ms → 5ms 이하, `metadata.splitUpload`의 `maxPumpMs`(프레임당 띠 올리기 시간)·`unsupported`(0이어야 분할 경로 사용 중), 60ms 이상 프레임 수(115개) 비교.

## 2026-11-21 09:15 — 사용자 폰 검수 반영 1차 (배포 대상)

- **분할 올리기는 기존과 분리**: 기본은 꺼짐. 주소에 `?splitupload=1`이면 그 탭에서 켜지고(sessionStorage, 맵 이동 재로딩 뒤에도 유지), `?splitupload=0`으로 끈다. 기록의 `metadata.splitUpload`가 null이 아니면 켜진 상태.
- **로딩 진행 세밀화**(`src/phase-share.js`): 원인은 로딩 카드가 내려받기(바이트)와 화면 준비(개수)만 세고 가장 긴 모델 준비(폰 6.2초) 동안 값이 안 움직인 것(카드 70% = 타이틀 35%). 세는 단위가 없는 구간은 이 기기에서 지난번에 걸린 시간(localStorage `moonforest:phasetimes:v1`, 맵별)으로 움직이고 실제 단계 끝에서 맞춘다. 0.3 카드 구간: 내려받기 0~35, 모델 35~80, 화면 80~99(0.2는 기존 70/70/99 그대로, `loadingView.enableEstimate()`는 0.3만 호출). 타이틀의 50~65%(세계 시작)와 65~95%(남은 항목 수가 몇 개뿐이라 5%씩 뛰던 구간)도 같은 방식.
- **로딩바 통일**: 타이틀 진행선, 새 게임 꿈 아래 선, 언어팩 선을 맵 이동 로딩바와 같게(3px, 바탕 `#ffffff35`, 채움 `#e9d8af`, .12s linear). 글자(퍼센트·단계 문구)는 그대로 뒀다.
- **글자 넘기기**: 프롤로그 자막에서 첫 터치는 전체 표시, 다음 터치는 다음 자막(자막 유지 시간만 줄이고 그림 전환·깨어남 연출은 줄이지 않음). 대화창은 원래 그렇게 동작했고, 초상화 등 대화창 밖을 눌러도 되게 했다.
- **스태미나 팁 카드 위치**: 모바일·PC 모두 전투 안내 줄과 같은 위쪽 가운데. 카드가 떠 있는 동안 안내 줄은 숨긴다(끝나면 `animationend`로 카드 제거).
- **일반 공격 2타까지**: 0.3이 넣던 3타째(judgment)를 뺐다(`story.js` `COMBAT_COMBO`). 길게 눌러 쓰는 강공격은 그대로. 튜토리얼 "연속 공격"은 두 번으로, 팁·조작 안내 문구 5개 언어 수정.
- **깬 직후 옛 HUD**: 새 체력바가 첫 `vitality.update()`에서 붙는데 이야기 장면 중에는 update를 건너뛰어서, 장면이 끝날 때까지 0.2 HUD가 보였다. 장면 중에는 `vitality.present()`로 붙이고 한 번 그린다.
- 확인: 새·수정 테스트 통과(loading-estimate 5, split-texture-upload 8+1, v03-typewriter 10, v03-shell 14, v03-drawing-veil 4, i18n). **화면은 전부 미확인.**
- 이전부터 실패하던 테스트(이번 변경과 무관, HEAD에서도 실패): `startup-frame-failure` 22개(`contextRecovery is not defined`, 5ea5e0a 이후), `map-loading-art-flow` 3번.
- 남은 요청: 타이틀 복귀 시 재로딩 없애기(상태 JSON + 가벼운 초기화, 조사 후 보고), 고블린 침입 소환 위치·길 차단 해제, 몬스터 전투 범위 3배 유지.
- **슬로우·집중선 기본 꺼짐**(사용자: 집중선에서 프레임 저하가 심함, 최적화는 나중에): `slow-fx.js` 기본값 `on:false, lines:false`, 저장 키 v2(이전에 켜진 채 저장된 값은 읽지 않음). 설정에서 다시 켤 수 있다.
- 왕복 누수 검사(`leak-probe.mjs 4`, 기본 경로): 지난 방문의 `prepared` 생존 없음, 힙 162↔308MB로 일정. 분할 올리기 경로(GL 필요)는 이 검사로 못 본다.
- 사용자 원칙 재확인: 모든 변경은 최적화 대원칙(이 문서 상단 CLAUDE.md 규칙) 유지를 전제로 한다.

## 2026-11-21 09:40 — 사용자 폰 검수 반영 2차 (배포 대상)

- **팁 카드 위치 정정**: 1차에서 요청을 반대로 읽어 모든 팁 카드를 안내 줄 높이(화면 가운데)로 내렸다. 정정: 모바일은 항상 맨 위 가운데(안내 줄이 있으면 아래로 내려가던 규칙 삭제), 카드가 떠 있는 동안 안내 줄만 숨김. PC는 원래 오른쪽 위치.
- **몬스터 전투 범위**(`monster-territory.js` `setMonsterCombatLeashScale(3)`, 0.3만): 전투가 시작되면 경계 반지름의 3배까지 유지. 그 밖이면 2.5초 멈춘 뒤 복귀. 복귀 중(도착 전)에 3배 안으로 들어오면 즉시 전투 재개. 도착하면 원래 경계 반지름으로.
- **몬스터 이동 제한 해제**(`world-limits.js` `setEnemyTravelRule`, 0.3만): 몬스터는 맵 원(마을 47.5) 안에서만 움직였다. 마을에서는 플레이어가 걷는 출구 도로 띠(z 43~78, 도로 중심 ±22)까지 다닐 수 있게 했다. `VillageNavigation.free`가 넓은 원 안이라도 띠 밖이면 막는다. 규칙이 없으면(0.2) 기존과 동일.
- **고블린 침입**(`chapter1.js` raid `summon.from:{x:-1.2,z:58}`): 마을 원 밖 출구 도로에서 소환되어 들어온다(`BossBattle.summon(…,{origin})` 추가, 기본 동작 불변). 실제 목책 사이 길찾기는 화면 미확인.
- **판정 15%**(`hit-scale.js` `setHitScale`, 0.3만): 몬스터 피격 반지름, 플레이어 칼날(그립 기준 길이·굵기·베기 폭)·방패 밀치기, 플레이어 피격 반지름(일반 공격 사거리 판정·경고 원 포함, 곰·늑대·엘레나 접촉). 이동·분리·접근 거리는 그대로.
- **로딩 값 뛰는 구간**: 타이틀 진행 값이 실제 값까지 초당 35%p 속도로 따라가게(`createDrawingProgress` `glide`). 배포본 측정(PC)에서 37→49, 49→66, 71→80, 86→95로 뛰던 구간.
- 확인: 새 테스트(enemy-travel-rule 2, hit-scale 2, monster-territory 12, loading-estimate 6) 통과, 왕복 누수 검사 통과. 화면 미확인.
- 이전부터 실패(HEAD에서도 같은 수): `goblin-contacts`, `wolf-v02-combat-r13-incoming`, `wolf-v02-ram-runtime` 6, `wolf-v02-integration` 3, `wolf-v02-orbit-navigation` 3, `map-travel-prefetch` 1, `startup-frame-failure` 22, `map-loading-art-flow` 1.
- `?qa`를 주소에 붙이면 `window.moonforestQA`(engine, battle, world)가 열린다. 배포본 확인에 쓸 수 있다.

## 2026-11-21 09:50 — 타이틀 복귀를 재로딩 없이 (3차, 배포 대상)

- 조사: 새 게임·같은 칸 이어하기·맵 이동은 이미 페이지를 유지했다(`resetStage`, `restartProgress`, `api.travel`). 재로딩이 남은 곳은 ① 설정의 "타이틀로", ② 다른 기록 칸 불러오기(`reloadInto`), ③ 실패 시 대비책.
- ①을 없앴다. `boot.js` `returnToTitle()`: 저장 → 검은 막 → `story.stop()`(등장인물·마차·표식·길잡이 빛·팁·진행 중인 장면/대화 정리, 기록은 그대로) → `api.stopWorld()`(`authored-monster-runtime.js` `deactivate()`: 배치된 몬스터 철수, 다음 `activate()`에서 다시 배치) → `api.resetStage(선 자리)` → 타이틀 표시·자동 전투 → 막 걷기. 이어하기는 `story.start({fresh:false})`로 같은 퀘스트를 잇고, 돌아가기 전 위치(`state.returnPose`)로 되돌린다.
- 부품이 없거나 실패하면 false를 돌려주고 호출한 쪽이 예전처럼 재로딩한다.
- ②는 남았다: 골드·장비·위치 등 0.2 쪽 시스템이 기록 칸을 부팅 때만 읽는다. "가벼운 초기화 + 상태 적용" 입구를 그 시스템들에 추가해야 한다(다음 단계).
- 타이틀 진행 값: 개수가 시간보다 앞서 가면 멈추던 문제(배포본 80%에서 1.5초) 수정 — 센 몫 + 남은 몫 중 시간이 지난 만큼.
- 확인: `v03-shell` 16개(타이틀 왕복 2개 추가) 통과. 실제 게임 화면은 배포 후 확인 예정.
- 배포본 확인(29de34b, PC 내장 브라우저, `?qa`): 이어하기(3번 칸, M00) → `returnToTitle()` 0.9초, 같은 문서(재로딩 없음), 로딩 화면 없음, 타이틀 표시·자동 전투 재개, 등장인물 0 → 다시 이어하기: 같은 퀘스트·같은 위치(-87,-32) → 다시 타이틀. 설정 창의 "타이틀로" 버튼 두 번 누르기 경로도 같은 결과, 콘솔 오류 0. 타이틀 진행 값은 44→51→…→83→84…93으로 끊김 없이 올라감. 폰에서는 미확인.
- 다음 후보: 다른 기록 칸 불러오기를 재로딩 없이(0.2 쪽 시스템의 "초기화 + 상태 적용" 입구), 남은 끊김(지형 조각 나눠 켜기, 셰이더 컴파일 메시 이름 기록), 분할 올리기 브라우저 누수 확인·폰 기록 비교.

## 2026-11-21 11:00 — 남은 항목 (배포 대상)

- **다른 기록 칸 불러오기를 재로딩 없이**: `save.bindTo(slot)`(지우지 않고 그 칸에 연결) → `api.reloadProgress()`(골드, 이어하기 위치, 방어구, 물약·체력·스태미나, 몬스터 처치 기록 `runtime.reloadSaved()`) → 플레이 시간 다시 읽기 → `continueHere()`. 퀘스트·팁은 `story.start`가 그 칸에서 읽는다. 맵이 다르면 그 맵만 로딩. 부품이 없거나 연결 실패 시 기존 재로딩.
- **분할 올리기 브라우저 누수 확인**(배포본 29de34b, PC, `?splitupload=1&qa`): 평원↔마을 7회 이동. 맵 소유 객체(배치 기록 80개 표본·그 메시·재질 텍스처의 InternalTexture, 2048 이상 포함)를 WeakRef로 잡아 이동 후 GC 압박 뒤 확인 → 떠난 맵의 기록·메시·텍스처 생존 0. 지형 객체는 직전 맵 것만 잠깐 남았다가 다음 이동 뒤 지워짐. GC 후 `usedJSHeapSize` 최솟값 1164~1167MB로 일정. 누수 없음. (참고: PC 고급 프로필의 JS 힙이 1.16GB로 크다. 별도 과제.)
- **남은 끊김 — 원인 특정 계측**: 폰 기록(11/20)의 "이동 · 모델 준비" 60ms 이상 프레임 30개를 다시 보면 (가) `workMs`≈0인데 간격만 60~160ms(프레임 루프 밖 작업), (나) `drawSubmissionMs` 57~95ms 두 종류. 단계 이름이 기록에 없어 추측으로 고치지 않고 계측을 넣었다:
  - `render-cpu-sampler.js`: 느린 `createEffect`를 요청한 메시·재질 이름(`slowCalls[].mesh/material`). 느린 요청이 있던 렌더 끝에 그 프레임의 활성 메시만(600개 한도) 한 번 훑는다.
  - `village-streamed-environment.js`: 맵이 뜬 뒤 풍경 불러오기의 동기 구간별 시간 `metadata.streamLoad`(setup, install, instance, outlines, occlusion: 횟수·합·최댓값·가장 오래 걸린 자산).
  - `frame-work-coordinator.js`: 예산(2ms)을 넘긴 준비 단계 이름별 합계 `preparationBudget.overrunsByStep`(24개 한도).
  - `long-task-log.js`: 브라우저 longtask(50ms 이상) 최근 60개 `metadata.longTasks`(시작·길이, 프레임 이벤트와 같은 시계).
- 다음 폰 기록에서 볼 것: `streamLoad`의 maxMs가 큰 단계, `overrunsByStep`, `longTasks`와 느린 프레임의 시각 대조, `slowCalls`의 mesh.
- 배포본 확인(7510475, PC): 3번 칸으로 부팅 → 타이틀에서 1번 칸 불러오기: 같은 문서, 1번 칸의 퀘스트·플레이 시간·저장 위치(-67.3,-24.1)로 시작. 타이틀로 돌아가 2번 칸(마을) 불러오기: 같은 문서, 마을 로딩만, 퀘스트 M02·골드 30G·등장인물 5. 단, 맵이 다른 칸은 저장 위치가 아니라 관문 도착 지점(0.3,70)에 섰다 → `api.travel(id,{resume:true})`로 수정(저장 위치로 도착, 이동 직전 위치를 그 칸에 쓰지 않음).

## 2026-11-21 11:20 — 검증 중 사고와 수정 (배포 대상)

- 배포본 확인(0df72f0): 다른 맵에 저장된 칸을 불러오면 저장 위치로 도착(마을 4.2,31 / 평원 -67.3,-24.1), 이동 직전 위치를 그 칸에 쓰지 않음 — 확인.
- **사고**: 확인 도중 내장 브라우저 창이 가려져 맵 이동이 멈춘 사이에 자동 저장(15초마다·pagehide)이 돌았고, "기록의 맵으로 이동하는 중"인 3번 칸에 **지금 서 있는 맵(마을)**이 기록됐다(원래 대평원). 원인: `continueHere()`가 `enterPlay()`로 플레이 화면이 된 뒤에 이동을 시작해서, 그 사이의 저장이 `metaPatch()`로 현재 맵을 썼다. 기존 같은 칸 이어하기 경로에도 있던 틈이지만 다른 칸 불러오기로 자주 밟게 됐다.
- 수정: 이동이 끝날 때까지 `state.arriving`이면 `metaPatch()`가 장소(맵·지명)를 쓰지 않는다. 이동이 실패하면 그 칸의 맵으로 새 문서를 연다(잘못된 맵에서 플레이하지 않음). 테스트 추가(이동 중 pagehide·자동 저장, 이동 실패).
- 이 PC의 기록 복구: 3번 칸의 `character`·`place`를 대평원으로 되돌렸다(1번 칸과 같은 표기). 되돌리지 못한 것: 3번·2번 칸의 플레이 시간이 검증한 만큼 늘었고(3번 670초, 2번 2151초), 2번 칸의 마을 저장 위치가 (4.2,31)로 바뀌었다(검증하려고 옮김).
- 교훈: 저장을 건드리는 기능은 사용자의 실제 기록이 아닌 빈 칸이나 별도 프로필에서 확인한다.

## 2026-11-21 12:30 — 전체 점검 1차: 끊김 원인 분류, JS 힙 줄이기 (배포 8a4db60)

폰 기록(11/20, 495초)을 프레임 단위로 다시 봤다. 평소는 60fps다(445초가 55~60). 문제는 끊김이고 세 종류다.
- 플레이 중 셰이더 준비 95~155ms(3회 이상). 메시 이름이 필요하다 → 새 진단이 들어간 폰 기록 대기.
- 마을 도착 직후 3~10초. 단계별 시간 진단(`streamLoad`)이 들어간 폰 기록 대기.
- 어느 작업에도 잡히지 않는 멈춤(GL 호출 2.6ms인데 프레임 308ms 등). **가설**: GC. PC 타이틀에서 JS 힙에 객체 641만 개(753MB)가 있었다. 원인으로 확인된 것은 아니다.

확인된 것(배포본, PC 타이틀·대평원)
- 힙 753 → 593MB, 닿을 수 있는 객체 641만 → 333만 개.
- 애니메이션 키 1,575,610 → 808,609개(`animation-compaction.js`, 0.3만 켬, `?animkeys=full`로 끔). 값이 1e-5 안에서 변하지 않는 채널만 처음·끝 키로 줄인다. 클립 길이와 채널 범위는 그대로.
- 길찾기 격자: 간선을 노드당 1바이트로(`navigation.js`의 `gridLinks`/`linksOf`/`gridEdges`). 대평원 격자 3개 140.6 → 30.4MB, 무작위 경로 400개가 이전과 같은 경로. 0.2에도 적용된다(동작 동일).
- 왕복 누수 검사 정상: 대평원 힙 308 → 195MB, 마을 162 → 150MB.

적용하지 않은 것
- 인스턴스 버퍼 재업로드 건너뛰기: 프레임당 3KB, 폰에서 0.25ms 이하라 Babylon 내부 함수를 덮어쓸 만한 이득이 아니다.

남은 후보(다음 작업, 순서대로)
1. 텍스처 원본 바이트 148MB(PC)가 컨텍스트 복구용으로 남아 있다(`InternalTexture._buffer`). 놓으려면 복구 때 다시 받아오는 경로가 필요하다.
2. 압축 안 된 2048 텍스처 3장(풀 `a22ee8b1…jpg`, 허수아비 `a7a6bc98…jpg`, 곰 `1b34cc21…png`)과 허수아비 1254 한 장. 장당 GPU 21MB → KTX2면 약 5MB. `ktx` 도구가 Windows용이라 PC에서 돌려야 한다.
3. 첫 공격의 무기 자세 맞춤 85ms(`player-melee-aim.js` 넓은 탐색 324자세).
4. PC 30fps(동료 PC): `powerPreference`는 이미 high-performance다. PC에는 자동 조절이 없다. 그 PC의 성능 기록과 `chrome://gpu`가 필요하다.

확인 못 한 것: 폰에서의 효과(멈춤이 줄었는지), 실제 전투 중 몬스터 우회 동작을 눈으로 본 것.

## 2026-11-21 17:20 — 5090·갤럭시 S23 기록 분석, 도착 직후 멈춤 수정 (배포 84bd80c)

5090 데스크탑(120fps 목표, 543초 중 481초 120fps): 병목은 맵 도착 직후뿐이었다. PC 창에서 재현해 함수까지 확인했다.
- 마을 도착 첫 프레임 141~176ms: 길잡이 빛의 `navigation.path`가 출구 도로용 범위(79.5m) 격자를 그 프레임에 새로 만들었다(재현 250ms).
  수정 `6b1bf0d`: 이동 규칙에 `warmLimits`를 두고 맵 로딩 때 함께 데운다. 규칙은 `world.mapId` 대신 `VILLAGE_MAP`(world-limits.js)을 본다.
- 도착 후 1.8~3초에 NPC 5명의 2048 JPG가 디코드·업로드(장당 55~88ms, 노트북에서 0.9초 프레임).
  수정 `84bd80c`: `shell.arrival()`이 등장인물 모델이 설 때까지(최대 4초) 로딩 그림을 유지한다. 메모리(장당 GPU 22MB)는 그대로다.
- 아직 남은 것: 로딩 그림이 걷힌 직후 풍경 JPG/PNG(허수아비 등) 업로드 40ms×4(노트북). 대평원 도착 때 마차 충돌용 격자 복사(첫 플레이 프레임, 노트북 39ms — 로딩 그림 뒤에서 돈다).
- 진단 추가: 성능 기록의 `longTasks.frames`(long-animation-frame: 느린 프레임 안의 스크립트 종류·함수·파일·위치), `covered`(로딩 그림이 아직 덮고 있는 프레임).
  도착 직후의 느린 프레임 상당수는 로딩 그림 뒤(`settleWorldBehindCover`)에서 일어난다. 새 기록부터 구분된다.

갤럭시 S23(배포본 8a4db60, 페이지를 연 지 15분 뒤부터 573초): 평균 44fps(11/20 같은 기기 58.7).
- 첫 1분은 57.7fps, 이후 모든 구간(물체 고르기·그리기 제출·몬스터)이 고르게 1.5~1.7배 느리다. 그리기 호출·삼각형 수는 어제와 같다.
- 대평원에서 약 30초 간격(408·438·474초)으로 1초가량 모든 작업이 5~8배 느려지는 묶음이 있다. long task 441개, 합계 63초.
- JS 힙: 733초 시점 322MB → 끝 949MB(할당 1130MB, 한도 1940MB).
- PC에서 맵 왕복 5회 뒤 강제 GC 후 힙 613MB, 닿는 객체 354만 개 → **누수는 아니다**. 수거 전에는 1222MB까지 쌓였다.
- **PC 타이틀(전투 연출 1마리, 60fps)에서 프레임마다 약 260~360KB, 초당 약 27MB를 새로 할당한다**(`performance.memory` 0.25초 간격 12초). typed array 생성자는 거의 0이라 일반 객체·문자열이다.
  구간별 추정(180프레임 평균, 눈금이 거칠다): 게임 갱신(v03 뒤~scene.render 앞) 83KB, 보이는 물체 고르기 59KB, 그리기 58KB, 그림자 29KB, 애니메이션 뒤 18KB.
- 판단: 고른 저하와 30초 주기 묶음은 GC와 맞아떨어진다. **원인으로 확인된 것은 아니다**(발열 가능성을 배제하지 못했다). 다음 작업은 프레임당 할당을 구간별로 찾아 없애는 것이다.

결정 대기
- NPC·풀·허수아비·곰 텍스처 KTX2 변환: `ktx`가 Windows용이라 Claude 환경에서 못 돌린다. (1) 변환만 PC에서 실행 (2) 네트워크 허용 중 선택.
- 확인용 폰 기록: 84bd80c에서 페이지를 새로 연 직후부터 5분 이상(발열과 GC를 가르기 위해).

검증 방법 메모: 저장을 건드리는 확인은 localStorage 전체를 sessionStorage에 백업 → 확인 → `returnToTitle()` → 같은 출처의 다른 페이지(`assets/meshopt-decoder.json`)에서 복원. 오늘 두 번 이렇게 했고 복원 일치를 확인했다.

## 2026-11-21 18:00 — 프레임당 할당 추가 측정 (개선 여부는 사용자 결정 대기)

PC 타이틀(몬스터 1마리, 60fps), `performance.memory` 증가분 5초 창 기준.
- 프레임 루프 전체 225~240KB/프레임. 루프를 멈추면 0 → 전부 프레임 안에서 나온다.
- `scene.render`를 건너뛰면 88KB → 렌더 쪽 약 150KB, 게임 로직 쪽 약 90KB.
- Babylon 기본 애니메이션 `Animatable.goToFrame`: 호출당 51B(위치)·70B(회전), 프레임당 493회 → 약 30KB(주인공).
- 길찾기: `segmentClear` 32B, `move` 55B, `free` 5B(호출당).
- 꺼도 차이가 없던 것(오차 ±30KB): 자체 재질 플러그인 bind, scene 관찰자, 그림자, 파티클, 골격, 보이는 물체 고르기 동결.
- 못 찾은 것: 렌더 쪽 약 120KB, 게임 로직 쪽 약 60KB. 페이지 안에서는 더 좁히기 어렵다 → Chrome DevTools의 Allocation sampling 기록(.heapprofile)이 필요하다.
- 측정 주의: `performance.memory`는 같은 작업 안에서 50ms쯤 캐시된다. 동기 반복 측정은 70ms 쉬고 450ms 이상 돌려야 값이 나온다.

NPC KTX2: 변환 완료(ktx v4.4.2, `.cache/actor-ktx2`). `scripts/apply-npc-ktx2.py uastc` 적용분(매니페스트 7개, cast-catalog.js, content의 ktx2 7개·gltf 7개)이 **스테이징만 된 상태**다(커밋·배포 전). 새 glTF는 Babylon 9.31에서 BC7 sRGB 2048·밉맵으로 불러와지는 것을 확인했다.

## 2026-11-21 19:00 — NPC 텍스처 KTX2 배포(f06f000), 공유 에셋 KTX2는 0.1이 깨져 되돌림(85c1676)

- ✅ 등장인물 7명 색상 텍스처 KTX2(UASTC): `scripts/convert-actor-ktx2.mjs`(Windows, `Convert-Actor-KTX2.cmd`) → `scripts/apply-npc-ktx2.py`. 배포본 마을에서 5명 모두 모델로 서고 텍스처가 2048 BC7 sRGB인 것, 옛 JPG가 안 올라가는 것을 확인. 다운로드는 장당 0.5MB → 3.4~3.9MB.
- ❌ 풀·허수아비·곰(0.1·0.2와 같이 쓰는 에셋)을 같은 방식으로 바꿔 배포했다가(2360a27) **0.1이 로딩에서 멈춰** 바로 되돌렸다(revert 4개, 85c1676, 0.1 정상 확인).
  - 0.1 콘솔: `Placement catalog/runtime asset version conflict`(0.1 JS에 구워진 카탈로그의 contentHash와 매니페스트가 달라짐), 그리고 KTX2 디코더를 `cdn.babylonjs.com`에서 받으려다 실패(그 로더 경로에는 로컬 디코더 설정이 없다).
  - 결론: 0.1의 JS를 다시 빌드하지 않고는 공유 에셋의 텍스처 형식을 바꿀 수 없다. 0.1 재빌드는 vite가 필요해 Windows에서만 된다.
  - 배포 파이프라인에서 배운 것: 배포 검사는 리소스 목록의 content가 매니페스트가 쓰는 것과 정확히 같기를 요구한다(옛 파일을 목록에 남기면 실패). 묶음(.mfp.gz)은 `gzipSync(level 6)`로 멤버를 이어 붙인 것이라 다시 만들 수 있다. 빌드는 시작 전에 세 인벤토리(0.1·0.2·0.3)가 배포본과 일치하는지 본다(`reviewedDeploymentUnion`). 되돌린 커밋에 이 작업을 하는 스크립트(`apply-shared-ktx2.py`, `repack-shared-ktx2.mjs`)가 들어 있다(3982c16, a01afd9 참고).
- 남은 비압축 2048: 풀(대평원), 허수아비(마을, +1254 한 장), 곰. 0.3에서만 바꾸려면 0.3 전용 매니페스트 경로가 필요하다.

## 2026-11-21 21:00 — 풀·허수아비·곰 KTX2(0.1 포함): 방법을 바꿔야 한다 (미완, 작업 트리는 깨끗함)

사용자 지시: 풀·허수아비·곰도, 0.1도 KTX2로 바꾼다(0.1 동결보다 우선).

모델 glTF를 바꾸는 방식(NPC에 쓴 방식)은 공유 에셋에는 맞지 않는다. 확인한 것:
- 모델의 content hash가 곧 에셋 버전이다. 풀은 `geometryBudget`(appliedModelSha256·nativeConfigSha256, `scripts/approved-scenery-policy.mjs`)에 묶여 있고, 허수아비는 버전이 content hash 그대로라 배치 문서가 가리키는 버전과 어긋난다(0.1에서 난 `Placement catalog/runtime asset version conflict`). `tests/asset-catalog.test.js` 3·4번이 이걸 잡는다.
- 훈련장(`environment.js`)과 곰 로더(`boss-encounter.js`, `boss-gpu-preparation.js`)는 KTX2 디코더를 초기화하지 않는다(메시옵트만). 그대로면 Babylon이 외부 CDN 디코더를 찾는다. `tests/legacy-training-decoder.test.js`가 이 경로를 검사한다(fetch를 environment.json만 허용).
- 0.1은 vite 빌드라 Windows에서만 다시 만들 수 있다(`build-village-site.mjs` → `sync-village-site.mjs`). 그 뒤 0.2·0.3 인벤토리도 맞춰야 CI가 통과한다(`reviewedDeploymentUnion`).

다음에 할 방식(권장): **모델은 건드리지 않고 실행 중에 텍스처만 바꿔 끼운다.**
1. glTF 로더 확장(애니메이션 확장과 같은 방식)에서, 이미지 이름이 교체 표에 있으면 KTX2로 텍스처를 만든다(`KHR_texture_basisu`가 하는 `_createTextureAsync` 호출과 같은 형태). 표: JPG/PNG 이름 → KTX2 이름 3개.
2. 세 로더 경로에 `initializeVillageKtx2()`를 넣고 위 테스트를 맞춘다.
3. KTX2 3개를 배포 그래프에 넣는다: content에 추가하고, 리소스 목록(`files`에 추가, revision 재계산)과 세 인벤토리에 항목 추가. 옛 파일을 빼지 않으므로 묶음은 그대로다(오늘 한 번 성공한 절차).
4. 0.2·0.3은 CI 배포로 바로 KTX2가 된다. 0.1은 Windows에서 재빌드해야 새 코드가 들어간다(사용자 실행용 `.cmd` 필요).
변환된 KTX2는 `.cache/actor-ktx2/uastc/`에 있다(풀 a22ee8b1, 허수아비 a7a6bc98, 곰 1b34cc21). 허수아비 1254px 한 장은 4의 배수가 아니라 아직 변환하지 않았다.

## 2026-11-21 21:20 — 풀·허수아비·곰 KTX2: 0.2·0.3 적용(118ec94), 0.1은 재빌드 남음

- `src/texture-replacements.js`: glTF 로더 확장이 교체 표의 JPG/PNG 대신 KTX2로 텍스처를 만든다(모델 파일·버전 그대로). 자체 디코더가 준비된 뒤에만 바꾼다(`village-ktx2.js`가 `setTextureReplacementsReady(true)`).
- 훈련장(`environment.js`)과 곰 로더(`boss-encounter.js`, `boss-gpu-preparation.js`)에 `initializeVillageKtx2()` 추가.
- KTX2 3장은 `public/assets/texture-replacements.json`이 가리켜 배포에 들어간다(0.2·0.3의 추가 content로 실린다. 0.1 공유 목록·인벤토리는 건드리지 않았다).
- 확인: Babylon 9.31 브라우저에서 같은 모델이 준비 전 RGBA 2048 / 준비 후 BC7 sRGB 2048, 렌더 PSNR 59.6dB. 배포본 0.3 대평원에서 풀이 KTX2로 올라가고 JPG는 안 올라감, 비압축 2048 없음(허수아비 1254 한 장만 남음). 0.2 마을·0.1 훈련장 정상 로드.
- 확인 못 한 것: 곰을 실제로 소환해 본 것, 폰.
- 남은 것: **0.1 재빌드**(Windows, `build-village-site.mjs` → `sync-village-site.mjs`, 이후 0.2·0.3 인벤토리 맞춤). 로컬 public의 리소스 목록이 배포본보다 216개(82.5MB, NPC 에셋) 많다 → 0.1 그래프에 섞이지 않게 먼저 확인할 것. 허수아비 1254px 한 장(4의 배수로 맞춰야 변환 가능, 사용자 확인 필요).
- `tests/asset-catalog.test.js` 3번(카탈로그가 최신인지)은 이 변경 전에도 로컬에서 실패한다(원인 미확인, CI 목록에는 없는 테스트).

## 2026-11-21 22:30 — S23 세 번째 기록(118ec94, 페이지 연 지 35초 뒤부터 489초): 평균 48.5fps, 시간이 갈수록 느려진다

분 단위 fps: 11/20 기준 57.5·57.1·57.6·58.4·59.4·54.4·58.5·59.5 / 17시(8a4db60, 15분 지난 세션) 57.1·43.8·41.7·42.3·47.7·40.1·42.7·54.5 / 22시(118ec94) 56.5·59.7·53.9·43.3·52.1·47.1·35.9·30.5.
- 22시 기록의 처음 2분은 기준과 같다(대평원 scene 8.7ms, draw 3.9ms). 8분째에는 그리기 호출·삼각형 수가 비슷한데 scene 16.2ms, draw 8.3ms.
- 일이 일정한 구간도 같이 느려진다: 주인공 애니메이션 0.56 → 1.19ms. CPU 자체가 느리게 도는 모양이다(발열 스로틀링 또는 다른 스레드의 간섭). 어느 쪽인지 **확인되지 않았다**. 11/20 기록에는 9분 동안 이런 저하가 없었다.
- 좋아진 것: 텍스처 메모리 478 → 320MB(비압축 224 → 28MB), long task 441개·63초 → 159개·18초.
- 다음: 성능 기록에 고정 연산 시간(초당 한 번, 같은 계산)을 넣어 CPU 속도 변화를 직접 잰다. 그 값이 같이 느려지면 발열, 그대로인데 프레임 작업만 늘면 코드다. `longTasks.frames`가 폰 기록에서 비어 있었다(지원 여부 확인 필요).

## 2026-11-21 23:45 — 폰 A/B: 기준 빌드도 오늘은 느려진다 → 오늘 변경이 원인이 아니다 (배포는 최신 eea5424로 복구)

- 11/20 기준 빌드(e7519f5, `main-DakGQSWf.js`)를 임시 배포(a3c33fa)해 같은 S23에서 측정: 분 단위 fps 58.0·52.5·55.2·40.9·38.3·45.9, 고정 계산(`probe.calibrationMs`, display-refresh.js) 3.7·4.4·4.5·6.5·6.4·6.6ms. 오늘 빌드와 같은 모양이다.
- 따라서 11/20 기록(9분 내내 57~59fps, 고정 계산 3.1~3.7ms)과의 차이는 코드가 아니라 측정 조건이다. 확인된 조건 차이: Chrome 157 → 158. 사용자 설정: 오늘 두 측정 모두 기본 이동속도 2.00×·달리기 3.00×(최대). 11/20 측정 때의 속도 설정은 모른다(기록에 속도 설정이 남지 않는다 → 남기도록 할 것).
- 다음: 최신 빌드에서 이동속도 초기화(1.00×/1.80×) 상태로 한 번 측정해 속도 설정의 영향을 본다. 성능 기록 metadata에 이동·공격 속도 설정을 넣는다.
- 임시 배포 방법 메모: 작업 트리를 건드리지 않고 `git commit-tree <옛 커밋>^{tree} -p HEAD`로 커밋을 만들어 올리고, 끝나면 `git commit-tree <최신>^{tree} -p <임시>`로 되돌린 뒤 `git update-ref refs/heads/warrior`로 맞춘다(강제 푸시 없음).

## 2026-11-22 08:45 — 이동·전투 부하 조사(S23 기록 58dfb00c 재분석 + PC 재현), 복제 경계 계산 제거

S23 기록(118ec94, 8분)을 이동·전투 기준으로 다시 나눈 결과:
- 평원 상시: 프레임당 13.1ms 중 그리기 호출 약 10ms(그리기 제출 6.4, 물체 고르기 4.1, 그림자 1.1), 몬스터·플레이어 로직 약 2.5ms. 교전 12초 동안은 20.2ms(그리기 호출 안쪽 +5.7ms, 원인 미확인 — 교전 자료가 12초뿐).
- 끊긴 프레임 233개 중 167개(12.8초)는 프레임 안 작업이 짧다. 준비 예산(2ms) 초과: 이름 없는 단계 73회 2.3초(최대 142ms), 복제 33회 0.5초(최대 43ms), 외곽선 34회 0.3초, 자세·경고 자원 25회 0.16초.
- 몬스터 18마리 구간에서 먼 몬스터 한 마리 갱신 180ms 1회. 늑대 애니메이터는 제자리 샘플러라 바인딩 생성이 아니다. **PC에서는 재현되지 않았다**(19마리, 5ms 넘는 갱신 0회). 폰의 `jsHeapMB`는 고정값(326)이라 GC 여부도 알 수 없다.

PC 재현(배포본 eea5424, 브라우저 창에서 함수에 시간 측정을 씌움, 마을 → 평원):
- 몬스터 복제 `Mesh.clone` 8~10ms의 거의 전부가 `refreshBoundingInfo`(전 정점 CPU 스키닝). 외곽선 껍질 생성 때 같은 계산이 7~11ms 한 번 더. → `posed-bounds.js`로 제거(이번 커밋).
- 로딩 그림이 걷힌 뒤 PBR 셰이더 효과 생성 5회, 각 약 7ms: 1회는 등장인물(컷씬 호스트 경로), 4회는 플레이 중 준비되는 먼 몬스터 무리(`prepareHiddenWork` → `prepareModelShaders`). 이것이 '이름 없는 단계'의 유력한 정체다(셰이더 준비 확인 뒤의 `checkpoint`에 이름이 없었다). 효과 생성은 SDK의 한 번 호출이라 쪼갤 수 없다.
- **측정 실수 주의**: 길찾기 격자 3개가 맵 이동 때마다 다시 만들어지는 것처럼 보였으나, 측정용으로 `navigation.grid`를 감싼 탓에 캐시의 메서드 동일성 검사가 깨진 것이다. 폰 기록은 hits 4 / misses 2로 정상. `map-navigation-cache`가 보는 메서드(`constructor, grid, free, segmentClear, clearanceAt`)는 측정할 때 감싸지 않는다.

남은 결정(사용자): 먼 몬스터 종의 셰이더를 로딩 화면 뒤에서 종마다 한 번 만들지(로딩 시간 증가, 플레이 중 끊김 감소) 여부. 다음 폰 기록에서 `overrunsByStep`의 `shader:*`, `after *` 이름과 `slowFoe`를 확인한다.

## 2026-11-22 09:00 — 배포 5432eeb(CI 성공), PC 재측정

- 배포본에서 마을 → 평원(몬스터 19마리): 로딩 그림이 걷힌 뒤 1ms 넘는 "자세 반영 경계 계산"은 몬스터 쪽 1회(곰 계열 `output_unwrapped` 껍질 7.3ms, 41,898정점, 그 자세의 첫 계산)뿐이다. 수정 전 같은 구간에서는 복제 2회(8~10ms)와 껍질 2회(7~11ms)가 매번 계산됐다.
- 프레임 시간 전후 비교는 못 했다(측정 중 브라우저 창이 숨겨져 프레임이 멈춘 구간이 섞였다). 화면에서 몬스터 모양·외곽선은 미확인(경계 값이 SDK 결과와 같다는 것은 테스트로만 확인).
- 폰 재측정에서 볼 것: `preparationBudget.overrunsByStep`에서 `independent-actor-clone`, `outline:*`의 횟수·최대 시간이 줄었는지, `unlabelled` 대신 어떤 이름이 나오는지, `slowFoe`가 찍힌 프레임.
- 저장 데이터: 검증 뒤 원래대로 복원 확인.

## 2026-11-22 09:40 — 0.3 기본값 변경(사용자 지시), 질문 3건 확인

- 그림자 매 프레임 갱신 기본 꺼짐(`QUALITY_RESTORE_V03`, 키 v2), 내부선은 원래 기본 꺼짐이었고 저장된 켜짐을 지우려고 0.3 키를 v3로. 동작: 프레임 가드 2단계 이상(목표 프레임을 못 지킬 때)에서만 그림자 맵을 두 프레임에 한 번 갱신한다. 항상 두 프레임에 한 번이 아니다.
- 글자 타이핑(`typewriter.js`)은 시계 기준(글자당 25ms)이라 연산 속도와 무관하다. 꺼지는 조건은 `?typewriter=0`과 OS의 "동작 줄이기"(`prefers-reduced-motion`) 둘뿐이다. 5090 PC에서 안 나온 원인은 미확인(Windows "애니메이션 효과" 꺼짐이 유력).
- 큰 텍스처 분할 올리기: `?splitupload=1`로 Android·iPhone 모두 검수 가능(겉 틀이 주소의 값을 그대로 넘긴다). S23 최신 기록에서 KTX2 올리기는 155회 합계 113ms, 최대 37ms라 기대 이득은 작다. 기본 켜기는 폰 두 종 검수 뒤 결정.

## 2026-11-22 10:00 — S23 기록 b21cc518(빌드 5432eeb, 408초, 걷기 1.3×·달리기 1.8×)

- **기록 첫 초부터 폰 CPU가 느린 상태였다**: 고정 계산(`calibrationMs`) 6.6~7.3ms로 내내 일정(어제는 3.6에서 시작해 3~4분 뒤 6.9). 분 단위 fps 48.1·40.4·38.5·38.6·35.0·35.8·34.9.
- CPU 속도가 일정한데 fps가 내려간 것은 시간이 아니라 장면 차이다: 평원 몬스터 1마리 구간 15.2ms/프레임(48.8fps) → 몬스터 15~16마리 구간 21.7~22.8ms(34~38fps), 마을 18.2~21.2ms(35~38fps).
- 몬스터 18마리가 있을 때 늘어나는 것(교전 아님): 그리기 호출 +4~5ms, 몬스터 갱신 +2.4ms, 접촉 판정 +0.6ms.
- 같은 CPU 속도(6.0~6.6)에서 평원·몬스터 12마리 이상 구간 비교: 어제 최신 19.0ms, 어제 기준 빌드 17.9ms, 오늘 22.3ms. 오늘은 화면의 삼각형이 24%(838k → 1,037k), 활성 물체가 26%(258 → 325) 많았다. 설정(시야 2.4, 해상도 85%)은 같다. 플레이 경로 차이인지 코드 차이인지 이 자료로는 가를 수 없다(몬스터는 경계 상자가 아니라 거리로 그리기를 끄므로 `posed-bounds`가 그리기 대상을 바꿀 경로는 없다).
- 준비 예산 초과(이번에는 이름이 찍힘): `shader:*` 48회 약 1.9초(최대 77ms) — 종별로 `output_unwrapped` 13회 615ms, `AlphaWolf_Body` 8회, `gray-wolf-body` 7회, `Lower_Canine_-1` 6회, 등장인물 `blacksmith` 4회·`farmer` 2회·`herbalist` 1회. `after start` 7회(최대 118ms), `after wait` 24회(최대 30ms). **'이름 없는 단계'의 정체는 플레이 중 셰이더 생성으로 확정.** 같은 종이 평원을 다시 올 때마다 또 만들어진다.
- 복제는 줄었다: `independent-actor-clone` 최대 43 → 12.3ms(합계 517 → 172ms), `outline:output_unwrapped` 4회 97ms → 1회 28.6ms.
- `slowFoe`(한 마리 갱신 8ms 이상) 0건, 길찾기 최대 3.9ms/초·격자 생성 0. 어제의 180ms는 재발하지 않았다.
- 100ms 이상 프레임 42개, long task 204개 23초.
- 결론: 끊김 원인 1순위는 셰이더 생성. 평균 fps는 느려진 폰 CPU에서 프레임당 15~23ms가 드는 상시 부하가 정한다(60fps면 16.6ms 이하여야 한다). 줄일 후보: 그리기 제출(약 100회에 7~8.5ms), 물체 고르기(3.5~5.2ms), 비교전 몬스터의 표현·갱신 등급.

## 2026-11-22 11:25 — 셰이더 프로그램 유지(사용자 승인), 다시 만들기 측정

- 배포본(54d7404) PC에서 `engine.createEffect`를 감싸 키별로 "처음/다시"를 셌다(타이틀=평원 → 마을 → 평원 → 마을 → 평원, 2ms 이상 걸린 생성만):
  평원 1차 11회(다시 3, 처음 8), 마을 2차 7회(다시 2, 처음 5), 평원 2차 5회(전부 다시, 그중 2회는 로딩 그림이 걷힌 뒤). 살아 있는 프로그램 수 79(타이틀) → 88 → 107 → 103 → 108.
- 즉 떠날 때 일부만 해제되고(주인 메시의 핀이 풀리면서 참조가 0이 되는 것들), 돌아오면 같은 키로 다시 만든다. "처음" 생성은 그 세션에서 처음 필요해진 변형이라 유지로는 못 없앤다.
- 수정: `prepareModelShaders`가 준비한 프로그램을 엔진 단위로 최근 96개까지 한 번씩 더 붙잡는다(주인이 사라져도 유지, 오래된 것부터 놓음, `engine.releaseEffects` 때는 건드리지 않고 잊음). 메시 단위 핀·상한(16/128)은 그대로.
- 남은 일: "처음" 생성을 로딩 그림 뒤로 옮기기(먼 몬스터 종의 대표 한 마리 셰이더). 무리 준비 순서(monster-group-scheduler)를 건드려야 해서 따로 측정 후 진행.

## 2026-11-22 11:45 — 배포 51b4d78(CI 성공), 셰이더 유지 PC 재측정

같은 순서(타이틀=평원 → 마을 → 평원 → 마을 → 평원 → 마을 → 평원), 2ms 이상 걸린 셰이더 생성:

| 구간 | 수정 전(54d7404) | 수정 후(51b4d78) |
|---|---|---|
| 평원 1차 | 11회(다시 3, 처음 8) | 10회(다시 2, 처음 8) |
| 마을 2차 | 7회(다시 2, 처음 5) | 6회(다시 1, 처음 5) |
| 평원 2차 | 5회(전부 다시, 로딩 그림 뒤 2회) | 2회(전부 다시, 로딩 그림 뒤 0회) |
| 평원 3차 | — | 2회(전부 다시, 로딩 그림 뒤 0회) |

- 남은 "다시" 2회는 이동 시작 직후(로딩 그림 뒤)의 `default` 재질 2개(지형·풍경 쪽, `prepareModelShaders`를 거치지 않는다). 각 10~12ms(PC).
- 유지 중인 프로그램 78개(상한 96), 살아 있는 전체 프로그램 107~108개로 일정. 마을에서는 주인 없는 채 유지되는 것이 18개.
- JS 힙(쓰레기를 만들어 GC를 돌린 뒤 최솟값): 평원 2차 682MB, 마을 3차 624MB, 평원 3차 683MB — 왕복해도 늘지 않는다.
- 폰 효과는 미확인. 화면 확인 안 함(프로그램은 같은 것을 재사용하므로 그림은 같아야 한다).
- 다음: ① 코드 파일을 서비스 워커 캐시에서 바로 쓰기(이름에 해시가 있는 파일만) ② "처음" 생성을 로딩 그림 뒤로.

## 2026-11-22 12:10 — 평균 프레임: 그리기 호출 안쪽 PC 세부 측정(배포본 51b4d78, 함수에 시간 측정을 씌움)

사용자 목표 재확인: 품질을 유지하면서 평균 프레임과 튀는 프레임을 잡는다. 코드 파일 캐시(시작 시간만 줄임)는 뒤로 미룸.

PC, 평원 도착 지점(몬스터 19마리 중 화면에는 거의 없음, 활성 물체 46), 240프레임 평균. `scene.render` 3.97ms:
- 물체 고르기 `_evaluateActiveMeshes` 1.37ms(35%): 후보 목록 만들기 0.33~0.39ms(꺼진 기록 2,400여 개를 매 프레임 확인), SDK 후보 순회 약 0.7ms(후보 362개, LOD 판정 213회, 절두체 검사 57회, 통과 41개), 활성 등록 0.2ms.
  후보 362개 구성: 꺼짐 54, 숨김 64, 지오메트리 없음 33, 실제 211(인스턴스 148 + 메시 63), 그중 화면 안 41.
- 그림자 맵 0.72ms(18%), 본 그리기 1.1ms(28%: 정적 0.5, 스킨 0.27, 인스턴스 0.21, 외곽선 껍질 0.13), `scene.animate` 0.45ms(12%).
- 그리기 안쪽: PBR 재질 바인딩 0.27~0.36ms(28~37회), `isReadyForSubMesh` 0.1ms, 동적 정점 버퍼 갱신 0.13ms(프레임당 99~105회 — 인스턴스 행렬 버퍼를 매 프레임 다시 올림), 엔진 그리기 호출 0.06ms(84회).
- 마을(활성 65): `scene.render` 3.99ms, 고르기 1.16ms, 동적 버퍼 갱신 155회.
- 틀린 가설 기록: 멈춘 애니메이터블 4,194개(주인공 바인딩 캐시)를 장면이 매 프레임 순회하는 비용은 0.1ms 미만으로 무시할 수준이다. `scene.animate`의 시간은 주인공 클립 혼합(late binding)과 말 대기 동작이다.
- 폰 비율(평원·몬스터 18마리, 장면 17.1ms): 고르기 5.2 / 그리기 제출 7.2 / 그림자 1.5 / 나머지 3.2. PC 대비 고르기는 약 3.8배.

후보(품질 변화 없음): ① 고르기 — 화면 밖·먼 정적 인스턴스를 칸 단위로 먼저 걸러 후보에서 빼기(정확히 같은 결과여야 함, 켜고 끄며 활성 목록 비교), 꺼진 기록 확인을 매 프레임 전부가 아니라 변화가 있을 때만. 폰 기대 −2~3ms. ② 인스턴스 행렬 버퍼를 움직이지 않는 풍경은 다시 올리지 않기. ③ 처음 만드는 셰이더를 로딩 그림 뒤로(끊김).
품질·규칙에 걸리는 것(사용자 결정): 비교전 몬스터의 갱신·표현 빈도(몬스터 18마리가 폰에서 +7~8ms로 가장 큰 항목, CLAUDE.md는 "판정·AI는 항상 매 프레임").
측정 메모: 이 브라우저 창의 `performance.now()`는 0.1ms 단위다. `debug.teleport`는 무대를 초기화해 몬스터가 사라지므로 몬스터 밀집 지점 측정에는 못 쓴다.

## 2026-11-22 13:25 — 늑대 반격(사용자 지적: 맞고도 반격이 너무 느리다)

- 원인(코드로 확인, 플레이 재현은 안 함): 0.3은 약공격마다 늑대·고블린을 움찔시킨다(`combat.lightHit`, story.js). 늑대 두뇌(`WolfV02Brain.hit`)는 움찔할 때마다 진행 중인 공격 계획을 버리고, 움찔이 끝나면 `beginStalk`로 2~3초 돌기를 처음부터 다시 한다. 최근 피해가 최대 체력의 15%를 넘으면 뒤로 물러나기까지 한다. 그래서 계속 때리면 공격 차례가 오지 않는다.
- 수정: 움찔하는 타격을 5초 안에 3번 받으면(그 사이 자기 공격이 없었을 때) 움찔이 끝나는 즉시 가까우면 짧은 입질, 멀면 돌진으로 반격한다. 반격을 마칠 때까지 약공격에 움찔·밀림 없음. 닿지 못한 채 3초가 지나면 포기하고 다시 돈다. 강공격·방패 밀치기의 넘어뜨리기는 그대로.
- 범위: 늑대 두뇌를 쓰는 종(우두머리·일반 늑대·멧돼지). 곰은 원래 약공격에 움찔하지 않는다. 고블린은 두뇌가 달라 이번에 손대지 않았다(같은 증상이 있는지 미확인).
- 0.2는 약공격이 늑대를 움찔시키지 않으므로 동작이 바뀌지 않는다(테스트로 확인).
- 미확인: 실제 전투에서의 체감(3번·5초가 적당한지).

## 2026-11-22 13:45 — 반격 실제 확인, 몬스터 갱신 비용 측정, 늑대 애니메이터 계산 줄이기

- 반격 확인(배포본 cbe8c64, 평원의 여우에게 `brain.hit({interruptsBoss:true})` 3회): 세 번째 타격 0.45초 뒤 `closing`, 0.55초 뒤 공격 시작. 다만 2.8m에서 돌진(`lunge`)을 골라 빗나갔다 → 6m×종 크기 안에서는 `quick-bite`로 수정.
- 몬스터 갱신 비용(PC, 평원 19마리: 보이는 것 5, 먼 것 14, 교전 0, 프로토타입 메서드에 시간 측정): `battle.update` 1.29ms/프레임(`scene.render` 4.1ms). 그중 `WolfAnimator.update` 0.76ms(프레임당 10.8회, 회당 약 70µs), 개체 `update` 자체 0.33+0.18ms, `prepareContactPose` 0.24ms, `ensurePoseCurrent` 0.08ms.
- 늑대 클립 채널 구성: 클립당 84채널, 68%가 상수(뼈 위치·스케일), 회전은 33%이고 그중 18%가 상수.
- 수정(`wolf-animation.js`): 상수 채널은 키 탐색·보간 없이 값만 쓰고, 전환(0.16초)이 끝나 혼합 비율이 1이면 이전 자세와의 보간을 건너뛴다. 합성 클립으로 이전 계산과 비교해 1e-12 이내(회전은 부호 무시) 일치.
- 물체 고르기(구역 단위 선별)는 보류: SDK가 후보마다 LOD 캐시·인스턴스 목록 초기화 같은 부수 동작을 해서, 후보에서 빼면 그림자 쪽 결과가 달라질 수 있다. 활성 물체가 많은 화면에서는 고르기 시간의 대부분이 "선택된 물체의 활성 등록(뼈대 준비 포함)"이라 이득도 불확실하다. 꺼진 기록 확인을 나눠 하는 것만 후보로 남긴다.

## 2026-11-22 13:50 — 반격 규칙을 단순하게(사용자: "공격 당하고 경직 풀리면 바로 공격")

- `WolfV02Brain.hit`: 움찔하는 타격마다 `retaliatePending` → 움찔 클립(1.6배속, 약 0.63초)이 끝나면 `beginRetaliation`(가까우면 물기, 6m×종 크기 밖이면 돌진). 타격 뒤 물러나기 요청과 피해 누적 후퇴는 이 경우 하지 않는다.
- 반격 준비 동작을 약공격으로 계속 끊을 수 있으므로, 5초 안에 3번 움찔하고도 공격을 끝까지 못 냈으면(`pressure`, 공격이 회복 단계에 들어가면 0으로) 그 반격은 끊기지 않는다(`unflinching`, 밀림도 없음). 강공격·방패 밀치기는 여전히 넘어뜨린다.
- `tests/wolf-v02-hunt.test.js` 3번의 "경직 타격 뒤 1.5초 동안 공격 없음" 기대를 새 규칙에 맞게 고쳤다(사슬 공격 취소는 그대로 확인).
- 미확인: 실제 전투 체감. 직전 배포(dc34abb)는 3번 맞아야 반격하던 판이다.

## 2026-11-22 14:05 — 배포 0de4b82 확인, 반격 거리 선택 보정

- 배포본(0de4b82) PC 측정(평원 19마리, 보이는 것 5): 애니메이터 갱신 0.756 → 0.52ms/프레임(회당 70 → 48µs), `battle.update` 1.29 → 0.95ms. 이 수치에는 곰의 `CharacterAnimator`(골격 애니메이션 그룹, 174채널)가 섞여 있어 늑대만의 감소폭은 더 크다. 곰 쪽은 손대지 않았다(다음 후보).
- 반격 확인: 여우에게 타격 1회 → 0.85초 뒤(움찔 종료) 공격 시작. 그러나 2.5m에서 돌진을 골라 지나쳤다. 일반 늑대류는 공격 거리가 종 크기에 비례해 작다(여우 물기 0.8~1.0m, 돌진 1.4~3.9m; 우두머리 물기 2.8~3.1m, 돌진 3.8~6.5m). → 돌진 최대 시작 거리의 75% 안이면 다가가서 물기, 그 밖이면 돌진으로 수정(테스트만, 게임에서 재확인 안 함).

## 2026-11-22 15:55 — S23 기록 be7ac85e(315초) 진단

- 고정 계산(`calibrationMs`): 오프닝 뒤 2분 반은 3.9~4.5ms(빠른 상태), 기록 150초 무렵부터 6.5ms로 올라 끝까지 유지. 오늘 세 기록 모두 부하 2~3분 뒤 CPU가 느려진다.
- 빠른 상태의 평원(몬스터 1): 59.3fps, 작업 10.1ms. 느린 상태 같은 조건: 43fps, 13.8ms.
- 느린 상태끼리 오전(5432eeb) 대비: 평원 몬스터 18마리 22.3 → 20.1ms(37.8 → 41.6fps), 마을 19.8 → 16.6ms(36.6 → 38.1fps). 그리기 쪽(scene)이 17.1 → 15.3, 17.2 → 14.7ms로 줄었다. 몬스터 갱신은 2.69 → 2.52ms(애니메이터 수정 효과는 작게 보인다; 18마리 중 대부분이 곰이 아닌 늑대류인데도).
- 100ms 이상 프레임 30개(분당 5.7, 오전 6.2), 250ms 이상 5개. 가장 긴 것은 평원 도착 직후 7초 안(기록 231~232초)에 몰림: 한 프레임에 `playerAnimation` 200ms(원인 미확인, 주인공 클립 첫 바인딩 또는 무기 자세 맞춤 후보), 그 외 그리기 70~76ms.
- 준비 예산 초과의 셰이더 생성: 약 35회(오전 48), 최대 114ms(곰 `output_unwrapped`). 이 세션은 평원을 두 번만 방문해 대부분 "처음 생성"이다 → 로딩 그림 뒤로 옮기는 작업이 남은 1순위. `animator` 단계 최대 57ms(16회)도 새로 눈에 띈다.

## 2026-11-22 18:30 — be7ac85e 끊김 원인 분석(적용 전 보고, 사용자 지시: 분석 먼저)

- 정정: 기록 220~229초(5초 평균 12·29fps)는 로딩 그림에 덮인 구간이다(`covered`). 플레이어에게 보인 끊김은 229~234초.
- 보이는 100ms 이상 끊김 22개 중 21개는 프레임 안 작업이 짧고(평균 30ms대) 프레임 사이가 길다 → 프레임 밖에서 도는 작업(몬스터 무리 준비, GC 등)이 원인. 같은 구간 long task 141~253ms가 연달아 있다.
- 평원 도착 뒤 몬스터 수가 3 → 19로 13초에 걸쳐 늘고(229~242초), 끊김이 그 시작 5초에 몰린다. 준비 예산 초과 목록의 `shader:*`(최대 114ms) · `animator`(최대 57ms) · `independent-actor-clone`(최대 16ms)과 시점이 맞는다(초과 목록에는 시각이 없어 시점 일치까지만 확인).
- 278.6초 한 프레임 그리기 제출 195ms(로딩 그림이 걷힌 다음 프레임): 처음 화면에 그려지는 재질의 셰이더 연결 대기로 추정, 미확인(그 프레임의 GL 호출 세부 기록 없음).
- 279.8초 `playerAnimation` 200ms: 측정 구간은 `meleeAim.restore` + 주인공 `animator.transition/update`뿐. 첫 클립 바인딩인지 GC인지 미확인(폰의 jsHeapMB는 326 고정이라 GC를 못 본다).
- 상시 부하(CPU 느린 상태, 평원 19마리): 작업 20.1ms / 간격 24ms → 주 스레드가 한계. 그리기 15.3(고르기 4.3, 제출 6.5, 그림자 1.5), 몬스터 2.5, 접촉 0.85, 주인공 애니메이션 0.76.
- CPU 감속: 오늘 세 기록 모두 부하 2~3분 뒤 1.7배 느려지고 회복하지 않는다. 11/20 기록(같은 폰)은 9분 내내 일정. 원인(발열·전원 설정·충전 상태)은 기록으로 가릴 수 없다.

## 2026-11-22 19:55 — 구조 진단 보고서 (적용 전, 사용자 결정 대기)

보고서: `Docs/Reports/2026-11-22/MOONFOREST_구조_진단.html`. 핵심 측정(배포본 8a77f78, PC, 평원·몬스터 19):
- 메시 2,886(InstancedMesh 1,364, 원본 20개, 인스턴스마다 부모 노드 1,338), TransformNode 3,848, thin instance 0.
- 재질 125 중 얼린 것 6. PBR 69개가 모두 기본 플러그인 6종(BRDF·클리어코트·이리데센스·이방성·광택·표면하 산란) 보유.
- 골격 24, AnimationGroup 460(늑대류도 개체마다 22세트 복제), 멈춘 Animatable 4,194, 외곽선 껍질 40.
- 같은 범주 장치: 그릴 대상 12종, 작업 예산 9종, 셰이더 보관 2종(`map-shader-cache` + 오늘 넣은 `prepared-effect-lifetime` keep — 중복), 애니메이션 재생기 5종, 잉크 3계통, 프레임 가드와 품질 복구는 같은 대상을 반대로 조절.
- 제안 순서: ① 재질 얼리기·셰이더 보관 통합·진단 부하 분리 ② 풍경 thin instance 묶음(그릴 대상 장치 정리) ③ 몬스터 종 단위 공유·툰 재질 통일·첫 셰이더/동작 준비를 로딩 뒤로 ④ 먼 몬스터 VAT·재생기 통합·가드 통합. 효과 수치는 추정.

## 2026-11-23 01:10 — 계획 수정: 아이폰 반영 (아스트라의 48467237 확인)

- 아스트라 변경(48467237, 배포 403c001에 포함): iOS는 원화 두 장만 교대로 보관, 흐림 합성 축소, 타이틀 예비 로딩 생략, 습격 늑대 준비 뒤 말·마차 로드(동시에 몰지 않기), 말·마차 로드 4 → 2회. 원인 가설은 순간 메모리 부족. 사용자: 아이폰 실행은 되고 일부 구간에서 멈춤이 남음.
- 계획 변경: 기기별 제약이 다르다(S23은 CPU 감속, 아이폰은 메모리 정점). 모든 단계를 품질 프로필별로 적용하고 S23·아이폰 둘 다 검수한다.
  0단계 추가: 아이폰 멈춤 구간 확정(구간, 화면이 굳는지/다시 로드되는지, `previousRun.trail`).
  1단계 보강: 셰이더 보관 통합 때 iOS 상한을 낮춘다(현재 배우 96개 유지 + 맵 보관), 주인공 바인딩 캐시(Animatable 3,672) iOS 축소 검토.
  3단계 조건: 처음 셰이더·동작 준비를 로딩 뒤로 옮길 때 아스트라의 "한꺼번에 몰지 않기" 순서를 지킨다(종 하나씩, iOS는 예비 준비 없음). v03 boot/opening/story는 아스트라 작업 영역이라 겹치는 수정 전에 확인한다.

## 2026-11-23 01:30 — S23 기록 56f9caba(521초, 빌드 403c001) → 몬스터 셰이더를 실제 경로로 로딩 중에 준비

- 분 단위 fps 56.3·55.9·48.2·39.6·40.8·(5초)·43.3·35.4·38.7. 고정 계산 4.1~4.7(빠름) → 6.5(느림). 이전 기록들과 같은 모양.
- 보이는 100ms 이상 끊김 32개 중 30개가 프레임 밖 작업. 평원 도착 두 번(기록 183~187초, 364~365초)에 몬스터가 3~4 → 19마리로 늘며 몰린다. 364초에는 한 프레임 그리기 364ms(그리는 순간 셰이더 생성으로 추정).
- 준비 예산 초과: `shader:*` 약 41회, 곰 본체 12회 합계 780ms·최대 115ms.
- **원인 확정(코드)**: `create.retain`(로딩 화면이 기다리는 종별 준비)이 원본 PBR 재질에 `forceCompilationAsync`만 걸었다. 실제 몬스터는 툰 재질(`monster-toon`)·외곽선 껍질·페이드·인스턴스·그림자 변형을 쓰므로 로딩 때 만든 프로그램은 쓰이지 않고, 쓰이는 것은 전부 플레이 중 무리가 나타날 때 만들어졌다.
- 수정: 숨긴 실제 개체 하나를 `prepareVisible`(= `prepareHidden` + `prepareModelShaders` + 내부선 준비)로 준비한 뒤 치운다. 프로그램은 `keepPrograms`가 유지. 종끼리는 순서대로, 다운로드·해제는 병렬 그대로. 이미 데운 종은 다시 하지 않는다(`entry.warmed`).
- 테스트: 데운 뒤 실제 개체의 `prepareVisible`이 새 프로그램을 만들지 않음, 두 종이 동시에 준비되지 않음, 장면 자원·개발 풀 원상복구. 왕복 누수 검사 정상.
- 대가: 처음 방문하는 맵의 로딩이 종 수만큼 늘어난다(폰에서 얼마인지는 재 봐야 한다).
- 배포 017327a(CI 성공) PC 확인(타이틀=평원 → 마을 → 평원, `engine.createEffect`를 감싸 처음/다시를 셈): 마을→평원 첫 방문에서 새로 만든 프로그램 0개(로딩 그림 뒤 0, 걷힌 뒤 0, 다시 꺼낸 캐시 343회 합계 1.3ms). 수정 전 같은 경로는 처음 생성 8회.
- 대신 타이틀(평원 배경) 로딩에서 평원 몬스터 종을 데우므로 타이틀 시점 프로그램이 78~80 → 94개로 늘었다. 타이틀 로딩 시간 증가분은 미측정(측정 중 창이 숨겨져 프레임 시간 무효). 아이폰 타이틀 로딩 확인 필요.
