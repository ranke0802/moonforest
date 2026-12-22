# 0.3 변경 기록

## 2026-12-22 · 몬스터 체력 배율 3배 → 2배 (사용자 지시)
- 0.3의 모든 몬스터·보스 체력 배율을 3에서 2로 낮췄다(3배는 같은 날 12:12 커밋 2a05bdc0에서 들어감). 첫 늑대 900 → 600, 이야기 곰(M04) 1,740 → 1,160, 엘레나 1·2페이즈 3,600/5,400 → 2,400/3,600. 0.2·NPC·도플갱어는 그대로다.
- `boss-encounter.js`·`story.js`·`defense-waves.js`에 따로 적혀 있던 3을 `src/v03/monster-hp.js`의 `V03_MONSTER_HP_MULTIPLIER` 하나로 모았다. 되돌리려면 이 값만 바꾼다.

## 2026-12-11 20시 50분 · S23 20분 실측 핫픽스 2건 (원경 산 `unfreeze()` 0.25초 전수 스캔 제거 + 풀숲 청크 LRU/2.2ms 시간 분할) (Neon)
- **노을/새벽 45~162ms 규칙적 프리징 제거(`src/v03/remaster-theme.js`)**: 매 0.25초 시계 갱신마다 원경 산 단일 재질을 `unfreeze()/freeze()`해 Babylon.js가 씬 전체 1,000~3,164메시를 전수 스캔하던 버그를 수정(최초 1회만 `unfreeze()` 유지)하고, `world.sceneryInk.clearMonochrome()`도 `bgOutlines` 설정 변경 시에만 호출하도록 `lastBgOutlines` 가드 추가.
- **이동 중 풀숲 200~1,070ms 히치 제거(`src/v03/nature-meadow.js`)**: `chunkCache.size > 220` 시 캐시 전량 `clear()`하던 스탬피드 버그를 360상한/64청크 LRU 부분 축출로 교체하고, 이동 시 신규 청크 빌드를 2.2ms(데스크톱 3.5ms) 프레임 시간 예산으로 점진 분할(가까운 청크 우선), `villageRoadDistance` 선분 AABB 1차 조기 기각·제곱거리 비교 적용.
- **검증**: `v03-remaster-nature`(140초 노을 전이 `unfreezeCalls===1`/`clearMonoCalls===1` 및 80스텝 LRU 회귀 포함) 등 핵심 테스트 전수 PASS + 0.3 CI 빌드·스테이징 통과.

## 2026-12-11 19시 00분 · 0.3 연속 시간 흐름(낮↔노을↔달밤) · 랜덤 비(날씨 자동 순환) · 미니맵 시간/날씨 표시 추가 (Neon)
- **연속 24시간 자연 시간 흐름(`src/v03/remaster-theme.js`, `src/main.js`)**:
  - 0.3 `시간대: 자동 (시간 흐름)` 기본값에서 실제 12분=1게임일(1게임시간=30초, 5분 단위 시계)로 **새벽 여명 → 맑은 오전/한낮 → 황금 노을 → 황혼 → 푸른 달밤(달 궤도·별·반딧불이)**을 0할당 키프레임 보간으로 부드럽게 순환(캐릭터·몬스터 GBR 미적용 100% 보존, 동굴 내부는 기존 암굴 분위기 유지, 여관 숙박 `rest()` 시 `07:00` 맑은 아침 복귀, 15초마다 자동 저장).
- **랜덤 비 포함 날씨 자동 순환(`src/weather-settings.js`, `src/v03/remaster-theme.js`, `src/v03/nature-weather.js`)**:
  - 0.3 날씨 기본값을 `자동 · 랜덤 변화(auto)`로 확장해 `맑음 ↔ 흐림 ↔ 비 ↔ 안개`가 마르코프 확률로 자연스럽게 순환하고, 구름량·안개 거리·3D 빗줄기·지면 파문·강물 빗방울 파문·꽃가루/반딧불이 교대가 10초에 걸쳐 부드럽게 크로스페이드됨(설정에서 특정 날씨 고정 가능, 0.2 무변경).
- **미니맵 시간·날씨 HUD 칩(`src/v03/remaster-theme.js`, `src/v03/v03.css`, `src/v03/locales/{ko,en,ja,vi,zh}.js`)**:
  - `#dot-minimap` 좌측 상단(모바일 가로 물약 버튼과 비겹침)에 `[시간대/날씨 SVG 아이콘 · HH:MM · 날씨]` 칩(동굴에서는 `동굴` 표기)을 5개국어 지원으로 표시.
- **검증**: `v03-remaster-nature`(24시간 진행·랜덤 비·미니맵 칩·동굴 왕복·여관 숙박 포함)·`weather-settings`·`dot-minimap`·`plains-view-distance`·`map-shader-budget`·`v03-i18n` 36/36 PASS + 0.3 CI 빌드·스테이징 통과.

## 2026-12-11 18시 42분 · 마을 대평원 전경 안개·원경 산 개선 + 마을 전체·성문 밖 풀숲·들꽃 대평원 수준 통일 (Neon)
- **마을 북쪽 대평원 전경 개선(`src/plains-view-distance.js`, `src/v03/remaster-theme.js`)**: 마을 북쪽 성문/출구 길(`z 26..60m`) 접근 시 `villageVistaScale(1.0→1.75)`로 안개(`fogStart/fogEnd`)와 셀 컬링(`cellCull`)을 부드럽게 열어 대평원 전망대 언덕이 하얀 안개 벽에 깎이거나 나무가 Bayer 도트 점박이로 잘리는 현상을 제거하고, 원경 산(`mountains`)에 맑은 청록 대기 산란 톤(`mountainTint [1.24, 1.38, 1.50]`)을 맞춰 정원근감 복원.
- **마을 풀숲·들꽃 대평원 통일(`src/v03/nature-meadow.js`, `src/v03/remaster-theme.js`)**: 마을 풀숲 영역을 `54m` 제한에서 북쪽 성문 출구·전경 경계(`z ≤ 79.5, |x| ≤ 44`)까지 확장하고, 마을 밀도(`0.72→0.96`)·들꽃(`0.75→1.10`)·색감 팔레트를 대평원과 동일하게 통일해 포탈 이동 시 생경함 해소.
- **검증**: `v03-remaster-nature`(마을 북쪽 성문 `z=72` 풀 400+/들꽃 40+·`villageVistaScale>1.6`·안개 확장 포함)·`plains-river`·`village-plains-outskirts-ground`·`ci-manifest-and-cycles` 20/20 PASS + 0.3 빌드·스테이징 통과.

## 2026-12-11 18시 23분 · 0.3 초원 풀숲·들꽃 셰이더 알파 컷 소실 버그 수정 + 2.7배 밀도 집중·바닥 채도 보정 (Neon)
- **풀숲·들꽃 소실 버그 수정(`src/v03/nature-meadow.js`)**: GPU 텍스처 알파로 초원 전체를 지우던 셰이더 `uHasSoilMask`/`roadFade` 컷을 완전 삭제하고, CPU 3맵 도로/광장 거리 직접 회피만으로 길 위 풀을 차단해 초원 풀숲·들꽃이 100% 정상 출력되도록 복구.
- **시각 체감·밀도·바닥 채도 조율(`src/v03/nature-meadow.js`, `src/village-toon.js`, `src/v03/remaster-theme.js`)**: 동일 삼각형 예산으로 배치 반경을 `36m→22m`(모바일 `20m`, `chunkSize=6`)로 좁혀 캐릭터 주변 밀도를 약 2.7배 집중, 풀 높이 `33~50cm`·들꽃 크기 복원, `VillageGroundShade`에도 노선 B 채도 보정(`satBoost 1.15~1.16`)을 추가해 바닥과 풀숲의 색감 일체감 강화.
- **검증**: `v03-remaster-nature`(알파 컷 부재·풀 600+/들꽃 60+·도로 중심 0개)·`plains-river`·`ci-manifest-and-cycles` 16/16 PASS + 0.3 빌드·스테이징 통과.

## 2026-12-11 18시 05분 · 0.3 초원 풀 이중 감마 제거·도로 위 풀 완전 차단·군락/홀씨/강물 톤 보정 (Neon)
- **풀 하얗게 붕 뜨는 현상 수정(`src/v03/nature-meadow.js`)**: 본편 `StandardMaterial` 바닥 텍스처(`diffuseTexture`)가 이미 sRGB 공간임에도 `pow(1/2.2)`를 중복 적용하던 이중 감마 버그를 제거하고, `sky.js`와 동일한 `exposure^(1/2.2)`·`contrast` 매칭 + 뿌리 접지 음영(AO `0.82`)으로 바닥 색에 자연스럽게 밀착되도록 수정.
- **길 위 풀 생성 완전 차단(`src/v03/nature-meadow.js`)**: 셰이더 `soilMask`의 `< 0.995` 상한 버그(길 한복판 `alpha = 1.0` 통과)를 제거하고, CPU 배치 단계에서도 대평원(`plainsRoadDistance`)·마물의 숲(`forestRoadDistance`)·마을(`VILLAGE_GROUND_ROUTES`+중앙 광장) 도로를 직접 회피하도록 이중 차단.
- **군락·홀씨·강물 마감(`src/v03/nature-meadow.js`, `src/v03/nature-weather.js`, `src/v03/remaster-theme.js`, `src/plains-river.js`)**: 풀을 6잎 낮고 넓은 군락형(청크당 5패치 뭉침)으로 개편하고, 카메라 코앞 홀씨 크기 축소(`0.13→0.058`) 및 근접 페이드아웃(`2.4~5.8m`), 강물 채도 차분화 반영.
- **검증**: `v03-remaster-nature`(이중 감마 부재·도로 중심 풀 0개 회귀 포함)·`plains-river`·`ci-manifest-and-cycles` 16/16 PASS + 0.3 빌드·스테이징 통과.

## 2026-12-11 17시 45분 · 0.3 배경 리마스터(노선 B · 캐릭터/몬스터 GBR 미적용) + 자연 연출 4종 + 아이폰 13 Pro Max 멈춤 방지 5대 안정화 패치 배포 (Neon)
- **0.3 배경 리마스터 노선 B (캐릭터·몬스터 GBR 미적용 100% 보존)**:
  - `src/v03/remaster-theme.js` 신설 및 `src/village-toon.js` 확장: 0.3 전용 4맵 시그니처 색온도(숲의 경계 마을=맑은 오전 햇살+청록 그림자, 윈드몬 대평원=선명한 초원 낮, 마물의 숲=서늘한 푸른 달빛 밤+별·달, 마녀의 동굴=보랏빛 심연·기존 FoW 유지) 및 `VillageToonShade`/`VillageGroundShade` 청록·인디고 색 그림자 적용(0.2는 `w=0` 분기로 바이트 동일 동작 보존).
  - 주인공(`PaintedModelShade`), 몬스터(`monster-toon`), NPC(`npc-look`), 엘레나 2K 무음영+외곽선(`defaultsVersion: 6`)은 일절 변경하지 않아 기존 본연의 또렷한 색감 유지.
  - `src/village-outlines.js`: 0.3 배경 검은 외곽선 기본 OFF(`bgOutlines: false`, 보물상자 레어리티 틴트 외곽선·파괴 잔해 외곽선만 유지)로 화면 선명도 개선 및 대평원 매 프레임 −107K△ / −10 draw calls·스트리밍 외곽선 셰이더 준비 256ms 제거.
  - `src/plains-boundary-atmosphere.js`: 대평원↔마물의 숲 경계 안개가 0.3 리마스터 팔레트와 자연스럽게 보간되도록 연동.
- **0.3 자연 연출 4종 (모바일 60FPS 예산 준수, 추가 텍스처 0 MB)**:
  - `src/plains-river.js`: 0.3 전용 `riverV2` 에메랄드 수심 그라데이션 + 강변 거품 + 가성 반짝임 + 시간대 반사 + 플레이어 발담금 동심원 파문 + 비 빗방울 파문(기존 1 draw / 640△ / `opaque: true` / 16KB 노이즈 계약 유지).
  - `src/v03/nature-meadow.js`: 0.3 야외 3맵 플레이어 주변 결정적 청크 풀숲·3색 들꽃(2 draw calls, 추가 텍스처 0 MB, `floorMaterial.diffuseTexture` KTX2 지형 색 상속 + sRGB/Linear·노출·대비 일치 + `soilMask` 흙길 자동 회피 + GPU 2중 바람 + 발밑 풀 눕기; iOS ~23K△ / Android ~30K△ / PC ~50K△).
  - `src/v03/nature-weather.js`: 1-draw GPU 소프트 라디얼 글로우 홀씨·반딧불이(`ALPHA_ADD`, 0 MB 텍스처) + 날씨 `비` 선택 시 3D 빗줄기·지면 빗방울 파문(동굴 자동 숨김).
  - `src/weather-settings.js`, `src/v03/boot.js`, `src/v03/locales/{ko,en,ja,vi,zh}.js`: 0.3 설정 화면에 `시간대(자동/맑은 오전/황금 노을/푸른 달빛)`, `배경 리마스터 · 자연 연출`, `배경 검은 외곽선`, 날씨 `비` 5개국어 추가.
- **아이폰 13 Pro Max 플레이 중 멈춤 방지 5대 안정화 패치**:
  - ① 0.3 배경 검은 외곽선 기본 OFF(−107K△, −10 draws, 스트리밍 256ms 스톨 제거), ② iOS PostProcess(`phoneSharpen`·`character-interior-ink`) MSAA 4x→2x 캡(−30MB VRAM & Metal `resolveMSAADepth` GPU Hang 방지), ③ iOS 이중 `static-shadow-cache` Depth 복사 비활성(−8MB 비압축 Depth & `gl_FragDepth` TBDR 스톨 제거), ④ iOS 배경 고해상도 텍스처 스트리밍 96→48 MiB 캡(`village-texture-streaming.js`), ⑤ iOS 다음 맵 GPU 중복 스테이징 32→0 MiB 차단(`next-map-prefetch.js`, 디스크 캐시 프리패치 유지).
- **검증**: 신규 `tests/v03-remaster-nature.test.js` 편입(`scripts/ci-test-manifest.mjs`, 총 **190개 CI 스위트**), 전체 CI **0 FAIL** + 0.3 빌드(`moonforestV3-C5iL1IYR.js`)·스테이징 통과. (실기기 iPhone 13 Pro Max·14 Pro·Galaxy S23·PC 화면·체감 및 멈춤 해소는 배포 후 검수 대상.)

## 2026-12-11 12시 16분 · 전 퀘스트 본문 5개국어 간소화 + 초심자 시각 4영역 전면 감사·즉시 폴리싱(그룹 A 32건) 선반영 & 종합 보고서 (Neon)
- **전 퀘스트 본문 목표 문구 5개국어 간소화(`src/v03/data/chapter1.js`, `src/v03/data/chapter2.js`, `src/v03/locales/{en,ja,vi,zh}.js`)**:
  - 1장 메인(`M00`~`M10`)·선택(`Q01`~`Q09`)·특수(`Q05`) 및 2장(`J01`~`J05`) 전체 목표 문구를 266px 컴팩트 퀘스트 창에 1줄 내외로 간결히 들어가도록 5개국어(한/영/일/베/중) 일괄 정리(갤러리 라벨 키워드 및 `v03-shell`/`v03-quest-pages`/`v03-forest-camps`/`v03-homecoming-flow`/`v03-i18n` 정합 유지).
- **초심자 시각 4영역 전면 감사 & 즉시 폴리싱 32건 선반영 (사용자 검수 필요 8건은 그룹 B로 분리·보류)**:
  - **온보딩·스토리·연출(A-01~A-09)**:
    - 방패 훈련 `shieldPending` 구분(`story-coach-drill.js`), 조작 가이드 `guide.guard`/`저스트 가드` 반영·중복 `연속 공격` 정리·결투 보스명 `우두머리 · 늑대`/`그리즐리 베어` 통일(`boot.js`, `ko.js`, `duel-mode.js`).
    - 도착 독백 뒤 지역명 지연 표시·미니맵 마커 활성 퀘스트 동기화·마차 접근(`nearLift`) 뒤 구령·보상 선택 `Escape` 자동 확정 차단(`escapeCloses:false`)·여관 휴식 팁 정상 트리거·`clues` 팁 단계 정합·팁/특수 배너 CSS `animationDuration` 동기화·타이틀 슬롯 삭제/복원 직후 `이어하기` 갱신·`quest-pages` 초기 점 도색(`story.js`, `story-driver-lift.js`, `dialogue.js`, `play-hud.js`, `reward-hud.js`, `quest-pages.js`).
  - **전투·텔레그래프·보스·승마(A-10~A-17)**:
    - 0.3 늑대 덮치기(`pin`) 범위 정합화·돌진 원거리 공중 패링 차단·근접 선딜 미래 위치 예측 0·원거리 투사체 텔레그래프 `0~0.55`/`0.55~1.0` 연속 매핑·다단 타격 개별 `lockKey`/진행률/`heavy` 색상·홉고블린 홀드 보정·구울 `lunge` 스텝 구간 한정(`boss-encounter.js`, `wolf-v02-telegraph.js`, `attack-telegraph-fx.js`, `attack-tells.js`).
    - 그리즐리 베어 0.3 `RECT_BOSS_STATES` 우선 분기 및 근접 선딜 이동 정지, 짧은 `F` 탭 저스트 가드 시 강제 `shieldPush` 차단·`shieldPush` 반격 창 소비 차단·검기 `wave()` 1회 소비(`warrior-v2.js`, `combat-feel.js`).
    - 엘레나 2페이즈 `ringDue` 비즉사 `상실의 고리` 복구·1페이즈 `mage_soell_cast_5` 시전 3.4초 캡·8연발 데스레이 모션 루프 & 근접 사각 보정(`elena-spec.js`, `elena-encounter.js`).
    - `attackTurn` `attackPermit` 분리·돌진 준비 선점·18m 해제, 대형 보스(`radius>0.75m`) 별내림·낙하 강타 초과 반경 원-원 판정(`great-attack.js`, `warrior-jump.js`), 승마 독 틱(`{dot:true}`) 낙마 제외·기상 강제 텔레포트 제거·`isRamBoss` `profile?.boss` 반영(`chapter-enemy-encounter.js`, `riding-horse.js`, `riding-charge.js`).
  - **UI/UX·모바일·다국어(A-18~A-24)**:
    - 장비 빠른 교체 `char.swap`(5개국어) 분리 & `[data-quality=excellent]` 빨간 테두리 복구, 열린 설정 섹션 `overflow:visible`·HUD 편집기 `.v03-quest` 폴백·설정/가이드 Safe-Area/`--v03-ui` 보정, 가방 `.mf-menu-bag` 스크롤 복원·액션 버튼 8px 간격·가로 필터/빈 가방 보호, 연금술 844×390 가로 젓기 2열 컴팩트·44px 슬롯·모바일 `(Space)` 숨김(5개국어), 스킬 트리 미사용 4열 제거(`SKILL_COLUMNS=3`), `#jump-button` Safe-Area & 미니맵↔물약 여백, 베트남어 `Chiến binh` 교정·약제사 호칭 통일·HUD 편집기/성능 진단 모달 5개국어 번역 연결.
  - **엔진·GPU/JS 메모리·길찾기·PWA·오디오·세이브(A-25~A-32)**:
    - `boss-battle.js` `mourningWarmJob` `finally`/`hide` 즉시 해제로 엘레나(~49 MiB) 동굴 퇴장 해제 복구, PC `renderEvenInBackground` & `AdaptivePerformance` 비포커스 제외·`pumpTick` `beginFrame/endFrame`·워커/BlobURL 정리(`frame-loop.js`, `main.js`).
    - `village-ground-layout.js` 공유로 Web Worker 길찾기 마을 출구 도로 규칙 동기화 + 15초 타임아웃/`messageerror` 폴백, SW `r3` `.wav` 편입·`activate` 정리 & stale-build 자동 복구 캐시 우회(`resource-cache-0.3-r3.js`, `boot.js`).
    - PC 백그라운드 오디오 `pulse()`·복귀 `beat()` 즉시 갱신·신곡 요청 시 구 곡 다운로드 선점 취소(`audio-liveness.js`, `game-audio.js`, `audio-beds.js`), `map-container.js` 클로저 누수 해제 및 `AbortSignal` 보강, `wipeSlot` 고아 백업 삭제·`QuotaExceededError` 알림·`touch→backup` 순서·iOS `visibilitychange` 백업(`save-slots.js`, `boot.js`), iOS Standalone PWA 입력 중 뷰포트 루프 차단 & `restoring` RAF 정리(`game-viewport.js`).
- **신규 회귀 테스트 & 종합 보고서**:
  - `tests/v03-fresh-eyes-polish.test.js` 신설 및 `scripts/ci-test-manifest.mjs` `playable` 편입(총 **189개 CI 스위트**).
  - 종합 폴리싱 보고서(`Docs/Reports/2026-12-11/MOONFOREST_0.3_종합_초심자시각_폴리싱_보고서.html`) 작성(완료 32+1건 / 검수 요청 B-1~B-8 체크리스트).
- **검증**: `npm run test:ci` 전체 **189개 스위트(1,317 PASS / 0 FAIL / 7 skipped)** + 0.3 프로덕션 빌드·스테이징 통과. (실기기 iPhone 14 Pro / Galaxy S23 / PC 체감·FPS·화면은 배포본 검수 대상.)

## 2026-12-11 11시 35분 · 퀘스트 창 컴팩트 리디자인 (폭·높이 축소, `안내 중`, 우측 하단 퀘스트별 컬러 점, 우측 상단 `<`/`>` 버튼·블럭처리) (Neon)
- **퀘스트 창 크기 컴팩트화 & 중앙 UI 침범 해소(`src/v03/v03.css`, `src/v03/quest-pages.js`)**:
  - `.v03-quest` 및 `.v03-quest.has-pages`의 폭을 `min(266px, calc(37vw / var(--v03-ui, 1)))`로 제한해 지역명 배너 등 중앙 UI 영역 침범을 방지하고, 별도 상단 페이저 줄을 없애 단일 퀘스트 창과 유사한 컴팩트한 상하 높이를 유지.
- **표기 간결화(`src/v03/locales/{ko,vi,zh}.js`)**:
  - `hud.tracking`을 `✦ 길잡이 안내 중` → **`✦ 안내 중`**(`vi`: `✦ Đang dẫn`, `zh`: `✦ 引导中`)으로 단축.
- **우측 하단 퀘스트 종류별 컬러 점 & 활성 강조(`src/v03/quest-pages.js`, `src/v03/v03.css`)**:
  - 수령 중인 모든 퀘스트를 창 우측 하단에 작은 점(`5px`)으로 표시하되 **메인(금색 `#cfb77b`) · 선택 의뢰(연보라 `#cfc6ee`) · 특수 의뢰(붉은색 `#e87070`)**로 색을 구분하고, 현재 보고 있는 페이지의 점을 `8px`+밝은 광채로 키워 인지성을 강화(기존 상단 텍스트 `선택 의뢰 N`은 스크린리더 전용 `.v03-sr-only`로 정리).
- **우측 상단 `<`/`>` 버튼 배치 & 끝단 블럭처리(`src/v03/quest-pages.js`, `src/v03/v03.css`)**:
  - 페이지 전환 좌우 화살표(`<`, `>`)를 우측 상단 첫 줄(`kicker` 수평선)에 `✦ 안내 중`과 함께 배치. 넘길 퀘스트가 2개 이상일 때 첫/마지막 페이지에서 없는 방향의 화살표를 숨기지 않고 비활성(`disabled`) 블럭처리하며, 아예 넘길 퀘스트가 없을 때(1개뿐일 때)만 화살표 표시를 숨김(44px 터치 영역 유지).
- **검증**: `v03-quest-pages`·`v03-hud-combat`·`v03-ux-readability`·`v03-i18n`·`v03-shell`·`v03-s23-review-fixes` 테스트 통과 + 0.3 빌드·스테이징 통과. (실화면 체감은 배포 후 검수 대상.)

## 2026-12-11 11시 28분 · 타이틀 화면 수동 `새 버전 적용` 버튼 추가 (iOS/갤럭시 PWA · PC 공통, 단일 검수 경로 통일) (Neon)
- **비차단 새 버전 감지 & 수동 적용(`src/v03/stale-build.js`, `src/v03/title-screen.js`, `src/v03/boot.js`, `src/v03/v03.css`, `src/v03/locales/{ko,en,ja,vi,zh}.js`)**:
  - 기존 GitHub Pages 10분 자연 HTTP 갱신 흐름(HTML 비가로채기 + `moonforest-0.3.webmanifest`)을 그대로 유지한 채, 타이틀 진입 및 백그라운드 복귀(60초 쿨다운) 시 비차단 3초 타임아웃으로 최신 `moonforest-0.3.html`을 1회 확인(`checkNewBuild`, `?_chk=...`, `no-store`)합니다.
  - 최신 버전이거나 오프라인·개발 모드에서는 숨김 유지(로딩 지연 0ms). 서버에 새 메인 번들이 있을 때만 타이틀 우측 상단 세이프에어리어에 **`새 버전 적용`** 버튼(44px 터치, 13px 폰트, 5개 언어)이 나타납니다.
  - 버튼 클릭 시 `SKIP_LOGO_KEY` 설정 + 서비스워커 `update()` 트리거 + `buildUpdateUrl`(`?_v=<새해시>`)로 `location.replace()`해, **아이폰 Safari/홈 화면 PWA와 갤럭시 Chrome/`moonforest-shell.html` 전체화면 iframe 모두** 10분 HTTP 캐시를 즉시 우회하여 새 버전으로 전환합니다.
  - **단일 고정 진입/검수 경로 통일**: `moonforest-0.3.html` 하나로 접속 시 PC/아이폰은 직접 실행, 갤럭시/안드로이드는 자동으로 `moonforest-shell.html` 전체화면 셸로 핸드오버(기존 구현 활용).
- **검증**: `v03-stale-build`·`v03-i18n`·`v03-ux-readability`·`v03-shell`·`v03-accessibility`·`v03-title-save-journeys`·`ci-manifest-and-cycles` 테스트 통과 + 0.3 프로덕션 빌드·스테이징 통과. (실기기 아이폰/갤럭시 PWA 버튼 전환 체감은 배포 후 확인 대상.)

## 2026-12-11 11시 08분 · 타이틀 로고 구분선 안 A-1(좌측 그라데이션 단선) 반영 (Neon)
- **타이틀 구분 장식 교체(`src/v03/title-screen.js`, `src/v03/v03.css`, `tests/v03-polish-step4.test.js`)**:
  - 단일 HTML 시안 비교본(`MOONFOREST_타이틀로고_시안비교.html`) 사용자 승인에 따라 기존 중앙 대칭 벡터 `——— ( ◊ ) ———` 장식을 제거하고, **안 A-1(좌측 4×2px 픽셀 금점 `#f0d99e` + 우측으로 페이드아웃되는 2px 금빛 그라데이션 단선 `v03-crest-fade`, `crispEdges` 인라인 SVG)**로 교체.
  - PC·모바일 가로 모든 화면 비율에서 좌측 정렬 도트 로고(`MOONFOREST`)와 1열 메뉴의 여백 위계를 유지(`height: 2px`, 폭 `clamp(150px, 24vw, 280px)` / 짧은 화면 `clamp(132px, 20vw, 196px)`).
- **검증**: `v03-polish-step4`·`v03-ux-readability`·`v03-shell`·`v03-accessibility` 테스트 통과 + 0.3 프로덕션 빌드·스테이징 통과. (실화면 체감은 배포본 확인 대상.)

## 2026-12-11 11시 03분 · 전투 공격 범위(Telegraph) 3대 버그 수정(부채꼴·직선·원형 판정 1:1 정합화, 구형 원형 링 제거, 선딜·돌진 이동/회전 고정) & 타이틀 로고 시안 비교본 (Neon)
- **구형 원형 링 이중 출력 완전 제거(`src/wolf-v02-telegraph.js`, `src/wolf-v02-run-ram.js`, `src/boss-encounter.js`)**:
  - 0.3(`world.gameplayV03`)에서도 매 프레임 `e.ring.isVisible = true`를 강제하던 `WolfV02Telegraph.update()`와 `WolfV02RunRamLayer.updateWarning()`에 0.3 비표시 가드를 추가해, 부채꼴(`SHAPE_CONE`)·직선(`SHAPE_RECT`)과 구형 주황 원형 링이 동시에 겹치거나 돌진 중 늑대 이마 밑에 추가 원형이 뜨던 문제를 근본 제거(0.2 판정·링·버텍스 동작은 100% 보존).
- **표시된 공격 범위 = 실제 피격 판정 1:1 일치(`src/v03/attack-telegraph-fx.js`, `src/boss-encounter.js`)**:
  - 셰이더 좌표계와 동일한 순수 기하 판정 함수 `pointInTelegraph(zone, x, z, pad = 0.08)` 및 단일 잠금 동기화 `syncFoeTelegraphZone(foe)`를 추가.
  - 0.3 근접/돌진 타격 판정이 `v03TelegraphZone`을 단일 진실 공급원으로 사용하도록 통합해, 부채꼴·원형·직선 범위 **안**에 있으면 확실히 타격 판정(방패 가드·저스트가드·회피 무적 정상 작동)되고 범위 **밖**(옆·뒤·레인 밖)에 있으면 원형 반경 내라도 절대 피격되지 않도록 수정(0.2 곰 스킨 접촉·늑대 R13 접촉 및 `grab`/`maul`/엘레나 전용 판정 보존).
- **직선 돌진 단일 레인 승계 & 공격 범위 표출 중 위치·방향 완전 고정(`src/v03/attack-telegraph-fx.js`, `src/wolf-v02-encounter.js`, `src/boss-encounter.js`)**:
  - `chargeWindup`/`boarPreparation` 시작 시 고정한 `v03LockedCharge`와 `lockKey`를 `momentumRam('charge')`(`serial` 증가)까지 그대로 승계해 전환 순간 새 직선 레인이 튀거나 이중 표기되는 현상을 제거하고, `miss-brake`/`chase`/`settle` 단계에서 부채꼴로 누수되지 않도록 차단.
  - 0.3에서 돌진 준비(`chargeWindup`/`boarPreparation`) 및 일반 근접 선딜(`quick-bite`/`chain-bite`/`paw-swipe`, 곰 일반 근접) 중 몬스터의 추적 회전(`actor.rotation.y`/`motionYaw`/`commitTime` 스냅)과 선딜 미끄러짐(`dx, dz`), 돌진 중 커브 조향을 억제해 처음 표시된 범위와 방향 그대로 정직하게 공격·직진 돌진하도록 수정.
- **타이틀 로고 구분선 6종 비교 단일 HTML 검수본(`Docs/Reviews/2026-12-11/MOONFOREST_타이틀로고_시안비교.html`)**:
  - 실제 게임 Galmuri 도트 폰트·배경 스크린샷·1열 메뉴를 내장한 자체완결 비교본 생성(사용자 승인 전 실제 게임 `title-screen.js` 미반영).
- **검증**: 신규 회귀 테스트(`v03-polish-telegraph-loot.test.js` 부채꼴/직선/원형 기하, `chargeWindup→ram` 단일 `lockKey` 고정, 0.3 구형 링 비표시) 포함 전체 `npm run test:ci` **188개 CI 스위트(1,309 PASS / 0 FAIL)** + 0.3 빌드·스테이징 통과. (실기기·실브라우저 전투 체감은 배포본 확인 대상.)

## 2026-12-11 10시 17분 · PC 비포커스 실행 유지 · 타이틀 1열 적응형 메뉴 · 튜토리얼 완료/중단 복구 · 마차 `..zzZZ` 연출 개선 (Neon)
- **PC 다른 창 선택 시 멈춤 방지(`src/frame-loop.js`, `src/audio-liveness.js`, `src/main.js`)**:
  - `FrameLoop`에 전용 인라인 Web Worker 하트비트(`BACKGROUND_MS = 33ms`, 테스트 주입 시 `timers.setTimeout` 폴백)와 비포커스 가시 창용 `setUnfocused` RAF 정체 폴백(`120ms` 초과 정체 시에만 자동 보완, 정상 RAF 시 중복 렌더 0)을 추가해, Chromium의 백그라운드 메인 스레드 `1Hz` 타이머 스로틀링 및 `blur` 시 RAF 정체를 우회.
  - `main.js`에서 `document.hidden`이 `playsHidden()`을 무시하고 일시정지하던 누락 지점 4곳(맵 전환 완료 `finish`의 RAF 대기/일시정지·오디오 정지, `chapterResidents.update`, `authoredMonsterRuntime.paused`)과 `blur`/`focus` 연동을 보완하고, `audio-liveness.js`가 PC 비포커스 `no-frames` 구간에서도 사운드를 유지하도록 수정(모바일 발열/배터리 보호 및 `pagehide`/`freeze` 즉시 정지 유지).
- **타이틀 메뉴 1열 고정 & 화면 비율 적응형 축소(`src/v03/v03.css`, `tests/v03-ux-readability.test.js`)**:
  - `max-height:540px` 구간의 2열 그리드(`grid-template-columns:repeat(2,max-content)`)를 완전 제거하고, 모든 창 크기·화면 비율에서 6개 항목(`이어하기`~`끝내기`)이 항상 **1열 세로 정렬 + 세로 스크롤 없음**으로 수납되도록 로고·간격·항목 높이를 `dvh`/`vh` 기반 `clamp()`로 유동 축소(터치 기기 `pointer:coarse` `44px` 터치 규격 및 `12/13px` 가독성 하한 유지).
- **튜토리얼 완료 후 재진입 버그 수정 & 중단 후 재개 복구(`src/v03/story-coach-drill.js`, `src/v03/story-driver-lift.js`, `src/v03/story.js`, `src/v03/boot.js`)**:
  - R5 분해 시 `story-coach-drill.js`와 `story-driver-lift.js`가 `story.start()`에서 재할당되는 `log` 대신 초기 `M00/fight` 인스턴스를 값 복사해 붙잡던 클로저 버그를 `getLog: () => log`로 수정. 튜토리얼 완료 저장본(`M01`/`M10` 등)을 불러올 때 조작 잠금·`돌진을 회피` 코칭·쓰러진 마부가 다시 뜨는 문제를 근본 해결.
  - 튜토리얼 도중(`M00/fight`) 중단 후 `이어하기`/`불러오기` 시 마차 주행 컷씬은 건너뛰고, 습격 직후 위치(`ambushGuardPose`)·말을 공격 중인 늑대(`gray-wolf` 소환 + `feedWolf`)·쓰러진 마부·전복 마차 상태에서 **이동 단계(`index 0`)부터** 재시작하도록 `stageTutorialResume()` 추가.
- **오프닝 마차 `..zzZZ` 연출 개선(`src/v03/story.js`, `src/v03/play-hud.js`, `src/v03/v03.css`)**:
  - 기존 2회 반복·우측 이동(`+16px`) 애니메이션을 제거하고, 주인공 얼굴 주변(`lift 0.16`)에서 **한 번만 길게(`2.55s`)** 수직 위로 가볍게 떠오르며 천천히 나타났다가 천천히 사라지는(`v03-puff-slow`, `ease-in-out`) 플로팅 텍스트로 변경.
- **검증**: 신규 회귀 테스트(`frame-loop-background`, `v03-audio-liveness`, `v03-ux-readability`, `v03-shell`) 포함 전체 `npm run test:ci` **188개 CI 스위트(1,308 PASS / 0 FAIL)** + 0.3 빌드·스테이징 통과. (실기기·실브라우저 창 전환 체감 및 화면 검수는 배포본 확인 대상.)

## 2026-12-10 19시 07분 · Batch 3-B/C 대형 구조 정리 R6(전투 런타임 공통화) & R7(CI 테스트 매니페스트화·순환 의존성 감사) 완료 (Neon)
- **R6 전투 런타임 공통화(`src/combat-runtime-core.js`, `src/boss-encounter.js`, `src/goblin-encounter.js`, `src/v03/chapter-enemy-encounter.js`, `src/wolf-v02-encounter.js`, `src/elena-encounter.js`)**:
  - 4계통 전투 인카운터(보스·곰/고블린·늑대·엘레나·챕터 몬스터)에 중복돼 있던 핵심 전투 프리미티브를 `combat-runtime-core.js`로 통합: 0할당 뼈쌍 피격 캡슐 재사용 샘플러(`sampleBoneCapsules`, 외부 push/pop 후 길이 자동 복원), 수직 보조 캡슐 갱신(`updateVerticalCapsule`), 정적 장애물 시야 캐시 프로브(`createSightProbe`·`hasLineOfSight`), 경계·전투 확정 타이머(`stepWatchConfirm`), 전방 내적·각도 기하(`computeFacingDot`·`xzDistance`·`angleDelta`). 기존 곰 스킨 접촉·늑대 R6 반경/접촉창·엘레나 마법·고블린 타점 100% 동치 보존.
- **R7 CI 테스트 매니페스트화 & 정적 순환 의존성 감사(`scripts/ci-test-manifest.mjs`, `.github/workflows/pages.yml`, `package.json`, `ArcherPreview/package.json`, `tests/ci-manifest-and-cycles.test.js`)**:
  - `.github/workflows/pages.yml`에 한 줄로 수동 나열돼 있던 188개 CI 테스트를 `ci-test-manifest.mjs`(`core` 71개 + `playable` 117개 = 188개) 단일 진실 공급원으로 매니페스트화하고, 로컬에서도 `npm run test:ci` 한 줄로 GitHub Actions와 동일한 전수 검증(`--tier=core|playable`, `--list`)을 실행할 수 있도록 정비.
  - 신규 `tests/ci-manifest-and-cycles.test.js`로 매니페스트 실존/비중복·워크플로 연동 및 **`ArcherPreview/src/**/*.js` 전체 681개 파일 정적 ESM 순환 의존성 0건**을 CI 영구 회귀 가드로 편입.
- **검증**: 신규 `combat-runtime-core.test.js` + `ci-manifest-and-cycles.test.js` 포함 전체 `npm run test:ci` **188개 CI 스위트 전수 PASS** + `ci-build-releases.mjs` + `stage-edition-pages.mjs` 통과.

## 2026-12-10 19시 00분 · Batch 3-A 대형 구조 정리 R5 (story.js·boot.js 수직 슬라이스 4모듈 분해 & stale-build 순서 보정) (Neon)
- **`story.js` 모놀리스 수직 슬라이스 3모듈 분해 (`2,749 → 2,156줄`, −593줄 / −21.6%)**:
  - `src/v03/story-coach-drill.js` 신설: 첫 전투 튜토리얼(조작 잠금 `allows`/`showLocks`, 늑대 훈련 `drillWolf`/`directWolf`, 코칭 힌트 `coach`) 독립 분리.
  - `src/v03/story-wagon-cover.js` 신설: 오프닝 마차 덤불 은폐 탐색·인스턴스 배치·시선 페이드(`ambushHide`/`placeCover`/`updateCover`/`clearCover`) 독립 분리.
  - `src/v03/story-driver-lift.js` 신설: 전복 마부 낙마·기상 포즈 오버레이(`driverOverlay`/`layDriver`), 잔해 우회 Dijkstra+Liang-Barsky 경로 탐색(`buildRoute`/`sendDriver`/`followRoute`), 마차 함께 일으키기 물리(`startLift`/`push`/`stepLiftPhysics`) 독립 분리 (`story.js`의 `TransformNode`·`blocksView`·`tipQuaternion`·`story-poses`·`layOnBack` 5개 직접 의존 제거).
- **`boot.js` 수직 슬라이스 분리 (`1,346 → 1,276줄`, −70줄) & `v03-stale-build` 순서 보정**:
  - `src/v03/boot-attract.js` 신설: 타이틀 배경 대평원 우두머리 늑대 전투 쇼케이스·1.35초 페이드인·수관 회피 카메라 오빗(`startAttract`/`stopAttract`/`driveAttract`/`orbitTitleCamera`) 독립 분리.
  - `boot.js` `reloadForNewBuild`의 `saveStore?.captureSlotBackup(save.slot)` 호출을 `save.touch(metaPatch())` 직전으로 정렬해 `v03-stale-build` 계약 복구.
- **검증**: `v03-stale-build`·`v03-shell`·`v03-wagon-lift`·`v03-body-block`·`v03-cast-direct`·`v03-elena-fight`·`v03-interact-button`·`v03-s23-review-fixes`·`v03-title-save-journeys`·`v03-duel-mode`·`v03-accessibility` 전수 PASS + `ci-build-releases.mjs` + `stage-edition-pages.mjs` 통과.

## 2026-12-10 18시 54분 · Batch 2-B 단일 트랜잭션 SaveStore(R4) 구현·연동 (원자적 다중 키 트랜잭션 · 체크섬 백업/복구 · 전체 1파일 번들 · CloudSyncAdapter) (Neon)
- **단일 트랜잭션 `SaveStore` 엔진(`src/v03/save-store.js`)**:
  - `runStorageTransaction`: 다중 키 쓰기·삭제를 메모리 스테이징 후 커밋하며, 선택적 `guardKey`/`expectedRaw` 낙관적 다중 탭 충돌 감지와 전 키 읽기 되돌림 검증(`readback verify`)을 수행. `QuotaExceededError`·읽기 불일치·예외 발생 시 변경 전 스냅샷으로 **100% 롤백**(반쪽 세이브 원천 차단).
  - **안전 경계 체크섬 슬롯 백업 & 명시적 복구(`captureSlotBackup`, `auditSlot`, `recoverSlotFromBackup`, `clearSlotBackup`)**: `boot.js`의 안전 경계(`toTitle`·`pagehide`·언어 변경 리로드·구버전 리로드)에서 정상 슬롯만 `cyrb53` 체크섬 백업(동일 스냅샷 중복 쓰기 스킵, 손상 원본은 백업 덮어쓰기 거부). 명시적 복구 시 손상 원본을 `preserved:slot<n>:v1`에 보존한 뒤 단일 트랜잭션으로 복구.
  - **전체 1파일 프로필 번들(`exportProfileBundle`/`inspectProfileBundle`/`importProfileBundle`)**: 기존 v1 `.mfsave` 단일 슬롯 내보내기/복원 계약을 100% 유지한 채, 전체 슬롯(1~3) + 에디션 설정(`pref:*`) + 언어(`moonforest:lang:v1`)를 SHA-256 + `cyrb53` 2중 서명 단일 번들(`moonforest-profile-bundle` v1)로 원자 내보내기/복원.
  - **멀티플랫폼 클라우드 동기화 어댑터(`createCloudSyncManager`, `createMemoryCloudAdapter`, `mergeProfilePayloads`)**: Steam Cloud·Google Play Games·Web 백엔드를 3개 메서드(`{id, read, write}`)로 즉시 연결할 수 있는 추상화 및 기기 간 분기 충돌 시 슬롯별 최신 진행(`savedAt`·`playSeconds`) 자동 병합(`slot-merge`) 지원.
- **검증**: 신규 `tests/v03-save-store.test.js` CI 편입 + `v03-save-slots`·`v03-save-transfer`·`v03-title-save-journeys`·`progress-save-recovery`·`gold-loot`·`v03-shell`·`v03-accessibility` **110/110 PASS** + `ci-build-releases.mjs` + `stage-edition-pages.mjs` 통과.

## 2026-12-10 18시 48분 · Batch 2-A 물약 조제 미니게임(추리형 레시피 + 가마솥 젓기) 구현 & Batch 1 CI 핫픽스 (Neon)
- **Batch 1 CI 핫픽스(`src/main.js`)**: 맵 전환 경로(`mapTransition.load`)에서 `versionRoute.edition` 대신 이미 테스트 하네스 스코프에 포함된 `Boolean(world.gameplayV03)`로 비동기 길찾기 워커 지연을 판정해 `camera-follow-lifecycle`·`cave-portal-facing` eval 스코프 `ReferenceError`를 해소(CI 184개 전수 통과).
- **약제사 가마솥 추리·젓기 미니게임(`src/v03/alchemy-brew.js`, `src/v03/alchemy-view.js`, `src/v03/alchemy-bench.css`, `src/v03/town-shop.js`, `src/v03/town-items.js`, `src/v03/town-economy.js`, `src/v03/town-services.js`, `locales/{ko,en,ja,vi,zh}.js`)**:
  - 기존 약제사 빠른 조제(`view='brew'`, `economy.craftAll`, 기존 카트·키보드·의뢰 계약)를 100% 보존하면서 조제 창에 **`가마솥 조제` 진입 배너**(및 직접 `view='alchemy'`)를 추가.
  - **추리형 레시피 5종 & 비법 도감**: 기본 2종(`potion`, `stamina-tonic`) + 숨겨진 비법 3종(`bear-bile` 웅담 영약, 신규 `moon-elixir` 달빛 비약[HP 60+스태미나 45초 +50% 동시], 신규 `crimson-tonic` 진홍 강장제[75초 +75%], 기존 아이콘 차용). 9종 재료(약초·활력·야수·마력·음기 5성질) 중 2~3개를 조합해 `향 맡아보기`로 재료 소모 0의 일치 개수·개수 증감·부족 성질 추리 단서를 얻어 비법을 해금하고, 해금 도감(`alchemyDiscovered`)을 골드/가방 원장과 단일 원자 트랜잭션(`economy.brewAlchemy`)으로 영구 저장.
  - **가마솥 젓기 미니게임**: 원형 포인터/터치 드래그와 `[젓기]`·`Space`/`Enter` 연타를 모두 지원하며 적정 온도 대역(`0.36~0.78`)을 유지해 농축도 100% 달성 시 **대성공 +1병 보너스(×2)** / 성공(×1) / 실패 시 재료·골드 100% 반환. 신규 셰이더 0개, 미승인 오디오 0개(기존 승인 효과음만 사용), `reduced-motion`·44px 터치·가로 모바일·5개 언어 완벽 대응.
- **검증**: 신규 `tests/v03-alchemy-brew.test.js` CI 편입 + `camera-follow-lifecycle`·`cave-portal-facing`·`v03-shop-cart`·`v03-town-economy`·`v03-i18n`·`v03-menu-language`·`v03-ui-tone`·`v03-accessibility`·`v03-light-chain`·`v03-potion-slots`·`v03-s23-review-fixes` **137/137 PASS** + `ci-build-releases.mjs` + `stage-edition-pages.mjs` 통과. (실기기 터치 젓기 손맛·화면 배치는 배포 후 검수 대상.)

## 2026-12-10 18시 33분 · Batch 1 단기 폴리싱 4건 완료 (할리파 앞 발탄 상호작용 수정 · 부팅 JS 74→7청크/타이틀 대기 단축 · 마을 2K KTX2 분할 업로드/클론 슬라이싱 · 길찾기 격자 Web Worker 오프로드) (Neon)
- **할리파 할머니 앞 발탄 상호작용 버그 수정(`src/v03/story.js`, `src/v03/data/chapter1.js`, `src/main.js`)**: `TALK_RANGE`(2.7m) 안에 2명 이상의 NPC가 동시에 있을 때 1인칭 카메라 시선(`firstPerson.heading()`) 및 3인칭 캐릭터 전방(`rotation.y - forwardYaw()`) 방향 가중치(`dist - dot * 0.85`)를 적용해, 정면에 선 할리파 할머니 대신 등 뒤·옆의 발탄이 잡히던 문제를 해소. 할리파 산책 반경을 `roam: 1.4`로 제한하고 `free()`에 타 NPC `2.0m` 회피 가드 추가.
- **재방문 로딩 2대 구간 단축(`src/v03/boot.js`, `scripts/build-moonforest-edition.mjs`)**: 타이틀 공개 안정화 대기 `REVEAL_QUIET`를 `1.2s → 0.35s`로 단축해 `title:world-ready → menu:shown` 구간 즉시 경감. `EDITION_CODE_SPLITTING_GROUPS`에 `v03-core`(`priority: 4`) 그룹을 추가해 0.3 부팅 시 동시에 로드되던 소형 `src/v03/*` 및 공용 JS **74개 청크를 7개로 통합**(−90.5%, 전체 청크 `212→187개`, 순환·TLA 0건, 비한국어 로케일·에디터·워커·늑대/점프 클립 지연 분리 보존).
- **마을 2K KTX2 분할 업로드 & 몬스터 클론 슬라이싱(`src/split-texture-upload.js`, `src/boss-models.js`, `src/actor-encounter-adapter.js`)**: `villageArrivalUpload` 조건을 `4096×4096` 전용에서 `>=2048×2048` ASTC까지 확장해 0.3 모바일 마을의 2K 텍스처 승격(4 MiB top mip)을 1 MiB/프레임 단위로 분산 업로드. `instantiateBossModelAsync`를 추가해 `independent-actor-clone` 준비를 소스 준비·복제·노드 수집 3단계로 슬라이싱.
- **길찾기 격자 Web Worker 오프로드(R3, `src/navigation-grid-worker.js`, `src/map-navigation-cache.js`, `src/world.js`, `src/main.js`)**: `@babylonjs/core` 의존성 0인 전용 워커(`34.24 kB`)로 `VillageNavigation` 격자 계산을 백그라운드 스레드에 오프로드하고, `free` 비트셋·`edges` `Uint8Array`를 Transferable로 반환해 `MAP_NAVIGATION_CACHE`에 적재(0.3 초기 로드·맵 전환 시 다운로드/모델 로드와 병렬 실행, 워커 미지원·실패 시 동기 폴백 100% 보존). 대평원 월드 4개 파일(`village-visibility`, `tree-occlusion`, `village-active-candidates`, `scene-lighting`)은 스칼라 인라인이 이미 반영되어 있음을 확인.
- **검증**: 신규 회귀 테스트(`Halifa vs Valtan` 1P/3P 시선·2m 회피, `warmMapNavigationAsync` 비트 동일성, 2K 분할 업로드) 포함 9개 핵심 스위트 **61/61 PASS** + `v03-shell`·`v03-cast-life`·`v03-first-person-view`·`navigation`·`large-actor-navigation` PASS + `ci-build-releases.mjs` + `stage-edition-pages.mjs` 통과. (실기기 로딩·마을 2K 업로드·할리파 상호작용 체감은 추후 사용자 측정 대상.)

## 2026-12-10 12시 45분 · S23 9차 검수 후속 4대 최적화 묶음 반영 (미예열 셰이더 3곳 제거 + 전투·비탄의 마녀 CPU 핫패스 + 매니페스트 리비전 Cache Storage 영구 캐시) (Neon)
- **미예열 셰이더 3곳 완전 예열(`src/boss-shader-warmup.js`, `src/v03/vivian-visual.js`, `src/v03/elena-fight.js`, `src/v03/cast-direct.js`, `src/v03/wagon-model.js`, `src/v03/wagon-horse.js`, `src/v03/riding-horse.js`, `tests/v03-riding-geometry.test.js`)**:
  - `boss-shader-warmup.js`에 `moonforestAlphaWarm` 메타데이터 예열 경로를 추가하고, `initialOpacity=0` 시작 메시도 `[.5, 1]`(ALPHABLEND + OPAQUE) 양쪽 변형을 모두 예열하도록 보강(`finally`에서 원래 `visibility` 복원).
  - **승마 (`wagon_horse`, `v03-riding-saddle`, `v03-riding-reins`)**: 대평원 `t=494s` `219 ms`(`sceneCallMs 210.6 ms`) 스파이크 원인이던 `ALPHABLEND` 변형을 탑승 준비 시 `keepPrograms: true`, `includeInstanceVariants: false`로 사전 예열(`wagon-horse.js`는 활성 메시만 예열, `v03-riding-geometry.test.js` kept=7·누수 0건 계약 갱신).
  - **비비앙 (`vivian-visual.js`, `elena-fight.js`)**: 동굴 `t=1196s` `266 ms`(`sceneCallMs 182 ms`) 스파이크 원인이던 준비 전 `root.setEnabled(true)` 원본 PBR 1차 컴파일과 `world.lighting.registerMeshes`·`ALPHABLEND` 누락을 해소(준비 완료 전 숨김 유지 + `moonforestAlphaWarm` + `includeInstanceVariants: false`, 2페이즈 교전 시 `prepare` 안전망 추가).
  - **오프닝 마차·마부 (`cast-direct.js`, `wagon-model.js`, `wagon-horse.js`)**: `t=53s` `204 ms` 스파이크 원인이던 오프닝 마부 준비 전 노출(원본 PBR 컴파일) 차단 및 마차·마차말 `prepareModelShaders` 사전 예열 추가.
- **마녀 동굴 2페이즈 & 전 맵 전투 `contactsMs` / `bossUpdateMs` CPU 핫패스 최적화(`src/boss-battle.js`, `src/boss-encounter.js`, `src/goblin-encounter.js`, `src/mourning-elena-hurt.js`, `src/mourning-elena-animation.js`)**:
  - `BossBattle.poseAndContacts()`에서 적 N마리마다 반복되던 `player.computeWorldMatrix(true)` + `terrain.place(player.position)`을 루프 종료 후 1회로 통합(`grab` 이동 및 단독 호출 시 기존 즉시 갱신 100% 보존).
  - `BossEncounter.hurtCapsules()`·`GoblinEncounter.hurtCapsules()`를 영구 슬롯 재사용 버퍼로 전환해 매 프레임 힙 할당(`41 → 0`) 제거(`capsules.pop()` 등 외부 변경에도 길이·슬롯 자동 복원).
  - `MourningHurtVolumes.sample()`(49캡슐/55엔드포인트)에 `Matrix.updateFlag` 기반 동일 포즈 캐싱과 affine 행렬 인라인 좌표 변환 적용(수치 `1e-6` 이내 동일).
  - `MourningElenaAnimator`의 `makeTrack.sample` 경계(`t<=0`/`t>=1`) 단축, `applyChannelList` 문자열 접합(`name+'Time'`) 제거·단일 활성 트랙 고속 경로, `sampleDeath` `weight>=1` 시 743채널 불필요 Slerp 및 상수 채널 재기록 스킵, `mouthMeshes` 상태 불변 `setEnabled` 스킵 적용(화질·LOD·MSAA·전투 판정 100% 보존).
- **`.json` 매니페스트 리비전·빌드 2중 지문 Cache Storage 영구 캐싱(`src/map-manifests.js`, `src/startup-resources.js`, `tests/map-manifest-retry.test.js`)**:
  - `prepareStartupResources`에서 `resource-index.json`(항상 네트워크 `no-cache` 재검증)을 1회 먼저 읽어 64자리 SHA-256 `revision`을 확보하고, 프로덕션 빌드 메인 모듈 해시(`runningMainModule`)와 결합한 `${build}:${revision}` 지문으로 나머지 모든 맵·액터 `.json`을 `moonforest-manifests-0.3-v1` Cache Storage에서 재사용(재방문 시 `manifestReads` 8~12 RTT → 1 RTT, 새 배포·리비전 변경 시 자동 무효화, `npm run dev` 및 테스트 기본 환경에서는 자동 비활성화).
- **검증**: 35개 CI 회귀 스위트 **284/284 PASS**(신규 매니페스트 캐시·무효화 테스트 + 승마 7이펙트 누수 0건 + `v03-low-melee` + `MourningHurtVolumes` 수치 일치 검증 포함) + `ci-build-releases.mjs` + `stage-edition-pages.mjs` 통과. (실기기 갤럭시 S23 / 아이폰 14 프로 체감 FPS·200ms 스파이크·재방문 `manifestReads` 단축은 배포 후 검수 대상.)

## 2026-12-10 09시 30분 · SW 해시 정적 자산 캐시 확장 + 엘레나 1·2페이즈 2K 수리본 & 무음영·외곽선 기본 설정 반영 (Neon)
- **SW 해시 정적 자산 캐시 확장(`public/resource-cache-0.3-r3.js`, `tests/v03-module-recovery.test.js`)**: S23 8차 로딩 진단에서 매 재방문마다 미캐시 재다운로드되던 `5.60 MB` Vite 해시 UI PNG(`menu-press-4x4`·`combat-press-4x4`), 초상화·컷씬 WebP, WOFF2 폰트, CSS, MP3(실제 빌드 기준 278개 파일)를 불변 해시 정규식(`/^[^/]+-[A-Za-z0-9_-]{8}\.(?:js|css|png|webp|woff2|mp3|svg)$/`)으로 `moonforest-modules-0.3-v1` 캐시 우선 제공에 편입하고 상한을 `400 → 600`으로 확대(`Range` 헤더·무해시 `.json`·하위경로·`.glb`는 비가로채기 유지).
- **타락한 성녀 · 엘레나 & 비탄의 마녀 · 엘레나 2K 수리본 적용(`public/assets/elena.json`, `public/assets/mourning-elena.json`, 신규 content-addressed `.gltf`/`.bin`/`.ktx2` 6개)**: 3D 이전/이후 비교 검수본 사용자 승인에 따라 UV 재패킹·얼룩/파편 수리 2K ETC1S 모델을 무손실 `compressMeshopt`(죽은 bufferView 제거 + `MeshoptDecoder` 바이트 검증)으로 패키징해 반영.
  - **타락한 성녀(`elena`)**: `7.607 → 5.647 MB`(**−1.960 MB**), 2K ETC1S 12밉(`6b887b1d...ktx2`, 0.77 MB, GPU VRAM `−16 MiB −75%`), 눈 밑 붉은 얼룩·목 옆 앞머리 피부 오염 제거·얼굴/브로치 UV 확대, `56,918△`·1스킨·12클립 보존.
  - **비탄의 마녀(`mourning-elena`)**: `7.193 → 5.801 MB`(**−1.392 MB**), 2K ETC1S 12밉(`085e6ce5...ktx2`, 0.56 MB, GPU VRAM `−16 MiB −75%`), 왼쪽 리본 86△ + 몸통 12△ = 공중 파편 `98△` 제거(`49,982 → 49,884△`), 정점·모프 11개·2스킨·10클립 보존, `motion.defaultGaitRate: 1.4` 동기화.
  - **원본 보존**: 기존 4K `.gltf`/`.bin`/`.ktx2` 및 `Sources/actors/mourning-motion/models/r10-original-da215cd8.glb`는 무삭제 보존하며 0.3 배포 번들에서는 자동 제외(0.3 배포 전체 `483.37 → 480.72 MB`).
- **엘레나 1·2페이즈 3단 음영 제거 & 사용자 선정 기본 스타일 반영(`src/elena-style.js`, `src/mourning-elena-look.js`, `src/character-style-settings.js`, `src/character-style.js`)**: `ElenaPaint`와 `mourning-elena-look`에서 3단 카툰 명암(`elenaBand`/`band`)을 제거해 무음영 리니어 알베도×밝기→sRGB로 전환(3D 검수본과 픽셀 일치). `CHARACTER_STYLE_DEFAULTS`를 `defaultsVersion: 6`으로 갱신해 `boss: {outline:true, outlineWidth:0.30, internal:false, internalStrength:0.26, brightness:1.40}`, `mourning: {outline:true, outlineWidth:0.25, internal:false, internalStrength:0.20, brightness:1.35}` 적용 및 v5 미수정 프로필 자동 1회 마이그레이션 추가(곰·고블린 `boss` 그룹 보정 계수도 `1.4 / 0.26` 기준 중립 `[1.0, 0]`으로 정합화).
- **검증**: 엘레나·스타일·SW 캐시·배포·셰이더·죽음 보정 28개 스위트 **145/145 PASS** + `build-moonforest-edition.mjs` + `stage-edition-pages.mjs` 통과. (실기기 재방문 로딩·동굴 보스전 외형/VRAM 체감은 배포 후 검수 대상.)

## 2026-12-09 19시 49분 · 타락한 성녀 영창(영창1·2 포함) & 비탄의 마녀 보행·마법 시전 기본 속도 `1.4×` 통일 (`elena-spec.js`, `mourning-elena-animation.js`, `elena-encounter.js`) (Neon)
- **타락한 성녀 · 엘레나 영창 기본 `1.4×`(`src/elena-spec.js`)**: `SAINT_CAST_RATE = 1.4`를 신설해 `ElenaBrain.attackPlaybackRate` 기본값을 `1.0× → 1.4×`로 상향(영창 1 `mage_soell_cast_2` · 영창 2 `mage_soell_cast_6` 포함 1페이즈 영창 전체 및 마법진 예고·발사 타이밍 1:1 동기화).
- **비탄의 마녀 · 엘레나 보행·마법 시전 기본 `1.4×`(`src/elena-spec.js`, `src/mourning-elena-animation.js`, `src/elena-encounter.js`)**: `MOURNING_CAST_RATE`를 `1.6 → 1.4`로 조정하고 `MOURNING_WALK_RATE = 1.4` 신설(`MOURNING_MOVEMENT.walkSpeed = 0.786` = 원본 1.4× 보행 클립과 발 미끄러짐 없는 1:1 보속, 접근 보행·`defaultGaitRate`·리뷰 보행 모두 `1.4×` 통일; 특수 `skitter`/`charge` 유지).
- **검증**: `elena-size`·`elena-attack-policy`·`boss-pattern-settings`·`boss-pattern-integration`·`elena-reposition`·`mourning-locomotion`·`v03-elena-fight`·`v03-elena-chapter-magic`·`mourning-r9-animation`·`mourning-variants`·`elena` 전수 PASS 및 0.3 빌드 확인. (실기기 동굴 보스전 체감은 배포 후 검수 대상.)

## 2026-12-09 19시 42분 · S23 8차 실기기 검수 수정: 선택 의뢰 팁 상단 이동 + 0.3 그림자 매 프레임 기본값 ON & 보고서 (Neon)
- **선택 의뢰 팁 카드 겹침 해소(`src/v03/v03.css`)**: 모바일 터치(`pointer:coarse`) `.v03-tip`을 `top: +48px`에서 `top: calc(max(6px, env(safe-area-inset-top)) + 14px)`(패딩 축소 포함)로 38px 상향해 좌측 `.v03-quest`(`top: 88px`) 상단 문구와 겹치지 않도록 수정.
- **0.3 그림자 매 프레임 갱신 기본값 ON(`src/quality-restore-settings.js`, `tests/quality-restore-settings.test.js`)**: S23 대평원 실측 벤치마크(`60.0 vs 60.1 FPS`, 그림자 전체 비용 `0.1 ms`)와 실주행 Lv 4 `shadowRefresh: 3`(20 Hz) 버벅임 확인에 따라 `QUALITY_RESTORE_V03`를 `moonforest-quality-restore-v3` 키와 `steadyShadows: true` 기본값으로 전환(기존 저장 기기 자동 상향, 설정창 토글 유지).
- **보고서**: `Docs/Reports/2026-12-09/MOONFOREST_0.3_8차_S23검수_및_폴리싱_보고서.html` 작성(S23 실주행 528초·대평원 벤치·재방문 로딩 16.3초 분해 및 P1/P2 후속안 정리).
- **검증**: `quality-restore-settings`·`adaptive-performance`·`adaptive-performance-s23`·`v03-ux-readability`·`v03-ui-scale`·`v03-accessibility` 48/48 PASS 및 0.3 빌드 통과. (실기기 체감은 배포 후 검수 대상.)

## 2026-12-09 19시 35분 · 타이틀 메뉴 세로 스크롤 제거 & 6개 항목 한 화면 표시 (`v03.css`, `accessibility.css`) (Neon)
- **타이틀 메뉴 스크롤 원천 차단 + 전 항목 한 화면 배치(`src/v03/v03.css`, `src/v03/accessibility.css`)**: `.v03-title-inner`에 `box-sizing:border-box;overflow:hidden`을 적용하고 짧은 가로 화면의 `overflow-y:auto`를 제거해 위아래 스크롤 발생 원인을 해소. 모바일 가로 및 짧은 창(`max-height:540px`)에서는 `44px` 터치 타깃 높이와 최소 폰트 규격을 유지하면서 `이어하기`를 상단 전폭 1행, 나머지 5개(`새로하기`·`불러오기`·`갤러리`·`설정`·`끝내기`)를 2열×3행 그리드로 배치해 총 높이 ~287px로 모든 모바일/소형 가로 화면에서 6개 항목 전체가 오른쪽 3D 전투를 가리지 않고 한 화면에 출력되도록 개선(중간 높이 `541~680px`에서도 세로 1열 6개와 푸터 비겹침 보정).
- **검증**: `v03-ux-readability` 신규 무스크롤·2열 회귀 테스트 포함 `v03-ui-scale`·`v03-accessibility`·`v03-polish-step4` 32/32 PASS 및 0.3 빌드 확인. (실기기 갤럭시/아이폰 가로·세로 타이틀 화면은 배포 후 검수 대상.)

## 2026-12-09 18시 50분 · 밀로나·할리파·제나의 몸짓과 얼굴 변형 (사용자 16:45·18:03, Fable 5.2)
- 원인 1(동작, 모델에서 측정): 세 사람만 서 있을 때 `Agree_Gesture`(13초)를 섞어 썼다. 이 클립은 두 팔을 79~88도까지 두 번 들고(손이 어깨 위 16cm), 고개를 46도 폭으로 끄덕인다. 다른 클립은 팔 45도 미만. 세 사람의 목록에서 뺐다(`cast-models.js` `CAST_PROFILES`).
- 원인 2(동작): 플레이어가 3.4m 안에 서 있으면 하던 몸짓이 끝없이 반복됐고, 멀리 있을 때는 두 번째 반복 도중에 잘렸다. 몸짓은 한 번만 하고 기본 서기로 돌아간다(`settleFidget`). 대화가 끝난 직후에도 기본 서기부터.
- 원인 3(모델, 측정): 자동 리깅이 턱·아래 얼굴·옆머리를 어깨뼈에 묶었고 목뼈에 묶인 정점은 없다. 모든 클립이 묶인 자세에서 목 26~31도·머리 18~23도 꺾인 채 시작해서, 서 있기만 해도 얼굴 앞쪽 정점의 9~44%가 3cm 넘게 밀렸다(할리파 44%, 밀로나 14%, 제나 9%).
- 고침: `scripts/repair-v03-resident-faces.mjs` r2. 메시 모양만으로 머리 영역을 구해(머리 1·가슴 0인 조화 함수, 목에서 대부분 떨어짐) 머리 전체·턱·늘어진 머리카락을 머리뼈에 묶는다. 머리 쪽으로만 옮기고 나머지 가중치는 비율대로 줄인다. 세 모델만 새 버전(`npc-v03-resident-face-rig-r2.json`, 가중치·뼈 번호 희소 덮어쓰기 15.7~21.9KB), 나머지 넷은 r1과 바이트까지 같다. 원본·r1 파일은 저장소에 그대로.
- 측정(같은 방법, 기본 서기에서 3cm 넘게 밀리는 얼굴 정점): 할리파 44→6%, 밀로나 14→1%. 제나는 9→8%로 보이지만 남은 것은 앞으로 넘긴 땋은 머리(원래 어깨를 따라가야 하는 부분)다. 실행 중 비용·그리기 수 변화 없음.
- 남은 것: 클립이 머리를 가슴보다 2~6cm 앞으로 내미는 자세(거북목)는 그대로다. 모든 주민이 같은 클립을 쓴다. 배포본 `01cec70e`의 마을에서 세 사람을 1인칭 거리로 확인했다(얼굴·턱·목 정상, 15~20초 동안 팔 들기 없음). 대화 중 몸짓은 화면으로 보지 않았다.

## 2026-12-09 18시 03분 · 우두머리 · 늑대(`alpha-wolf`) 2K 무손실 밉 트림 적용 (−7.07 MB, VRAM −16 MiB) (Neon)
- **우두머리 · 늑대 2K 무손실 치환(`src/texture-replacements.js`, `public/assets/texture-replacements.json`, `public/assets/content/1281a769...ktx2`)**: 보스 3종 실색상 4K vs 2K 비교 검수본(`Docs/Reviews/2026-12-09/MOONFOREST_보스3종_4K_2K_실색상_비교검수.html`, 초근접 PSNR 44.4 dB) 사용자 승인에 따라 `alpha-wolf` 텍스처를 0.3 `monster-2k` 티어에 편입. 최상위 4096² 밉 1단계만 바이트 단위 무손실 제거(재인코딩 0%, `10.80 → 3.73 MB`, **−7.07 MB / −65.5%**, GPU VRAM `21.33 → 5.33 MiB`, **−16.00 MiB**). 원본 4K(`445fbd01...ktx2`)는 `public/assets/content/`에 무삭제 보존하며 0.3 배포에서만 제외. 타락한 성녀·비탄의 마녀 엘레나 2종은 4K 유지.
- **검증**: `texture-replacements`·`edition-deployment` 계약 테스트 갱신 포함 핵심 스위트 및 0.3 CI 빌드·`stage-edition-pages.mjs` 통과. (실기기 타이틀·대평원 외형 및 로딩/VRAM 체감은 배포 후 검수 대상.)

## 2026-12-09 17시 16분 · 사용자 승인 고용량 모델 2종 적용 (`inn-sign.glb`, `vivian.glb`, 총 −6.56 MB) (Neon)
- **실색상 24컷 비교 검수본 승인 반영(`v03/models/props/inn-sign.glb`, `v03/models/vivian.glb`)**: Babylon.js 9.31 실제 KTX2/Meshopt 디코더로 4시점(정면·사선·측면·후면/클로즈업) 실색상 비교 HTML(`Docs/Reviews/2026-12-09/MOONFOREST_고용량모델2종_실색상_비교검수.html`) 검수 및 사용자 승인("고용량 모델 2종 검수함. 적용해.")을 거쳐 적용. 원본 파일은 `Sources/props/inn-sign-2026-12-09/inn-sign-original-2k.glb`(4.27 MB) 및 `Sources/actors/vivian/2026-12-09/vivian-original-2k-46k.glb`(5.81 MB, 기존 최초 원본 `Sources/actors/vivian/2026-12-01/vivian-original.glb` 포함)에 무삭제 보존.
- **여관 간판(`v03/models/props/inn-sign.glb`)**: 2K→1K UASTC 무손실 최상위 밉 1단계 제거(재인코딩 없음, 919△·UV·월 플레이트 위치 그대로 유지). 파일 크기 `4.27 MB → 1.17 MB` (`4,476,872 → 1,229,244 B`, **−72.5% / −3.10 MB**).
- **비비앙(`v03/models/vivian.glb`)**: 2K→1K UASTC 무손실 최상위 밉 트림 + 얼굴·목·초승달 브로치 상체 정점(`y ≥ 1.18 m`) 100% 잠금 메시 단순화(`MeshoptSimplifier`, UV 가중치 `3.0`, `LockBorder`/`PreserveFolds`). 삼각형 `46,464△ → 22,274△` (**−52.1%**), 파일 크기 `5.81 MB → 2.35 MB` (`6,092,492 → 2,461,804 B`, **−59.6% / −3.46 MB**). 신장 `1.65 m`, 66본 스켈레톤 및 3개 애니메이션 클립(`Idle_4`, `Walking`, `Hand_on_Hip_Gesture`) 보존.
- **검증**: 0.3 CI 빌드 + `v03-prop-models`·`v03-vivian-model` 포함 15개 핵심 스위트 **107/107 PASS** + `stage-edition-pages.mjs` 통과(0.3 전체 배포 크기 `497.62 MB → 490.74 MB`, **−6.56 MB** 절감 실증). (실기기 마을 여관 간판·동굴 비비앙 컷씬 외형·로딩 체감은 배포 후 검수 대상.)

## 2026-12-09 17시 00분 · 2차 종합 연출·UX·대장간·명칭 폴리싱 & CI 184스위트 통과 배포 (Neon)
- **타이틀 대평원 늑대 전투씬 고정 + 메뉴 선표시 + 우두머리 늑대 페이드인(`main.js`, `v03/boot.js`)**: 0.3 기본 타이틀 진입 및 게임→타이틀 복귀 시 항상 윈드몬 대평원 쇼케이스(`warrior-plains`)로 고정. 대평원 배경과 타이틀 메뉴를 즉시 먼저 노출하고, 백그라운드로 합류하는 우두머리 늑대가 1.35초간 `0.02 → 1.0`(smoothstep)으로 흐림에서 뚜렷하게 자연 등장하도록 보강(`stopAttract` 시 가시성 `1` 복원).
- **대장간 미니게임 3대 수정 + 대성공 임팩트 강화(`v03/town-items.js`, `v03/forge-bench.js`, `v03/town-shop.js`, `v03/locales/{ko,en,ja,vi,zh}.js`)**: ① 판정 원형 링과 3D 모루-망치/손 각도를 `livePulse` 1:1 선형 동기화로 통합(커지면 멀어지고 작아지면 접근, 클릭 시 내려치기). ② 장비 제작 5회 타격마다 80~170% 랜덤 속도 가변(`CRAFT_SPEED_RANGE`, 현재 속도 % 힌트 표시). ③ 장비 단련에서 대성공 포함 모든 판정에 최대 내구도 동일 감소(`FORGE_RULES.gradeWear`, 5개 언어 안내 동기화) 및 대성공 불꽃/섬광/진동 강화(`sparks:72, flash:1.15, shake:9`).
- **프롤로그 전사 방패 방향 교정 & 불티·비네팅 보강(`v03/prologue/00.webp`, `00-hd.webp`, `v03/v03.css`)**: `00.webp`/`00-hd.webp` 원본을 `Sources/story/prologue-originals/`에 무삭제 보존하고, 3342×1882 고해상도 원본의 방패 영역만 왼손 안쪽 면(나무 판자·철 테두리·가죽 팔 끈)으로 페더 합성 교정. 프롤로그 `alarm` 컷에 미세 불티(`@keyframes v03-ember`)·짙은 비네팅 추가.
- **비비앙 포탈/요아힘·엘레나 1페이즈/원테이크 변신 & 전체 연출 보강(`v03/elena-cinema.js`, `v03/vivian-visual.js`, `v03/elena-limbs.js`, `v03/elena-fight.js`, `elena-spec.js`, `v03/elena-magic-view.js`, `v03/elena-chapter-magic.js`, `v03/play-hud.js`, `v03/defense-waves.js`, `v03/story.js`, `v03/cast-models.js`)**: 비비앙 균열을 커스텀 회전 보텍스 셰이더 + 공전 파편 14개 + 바닥 룬 반사광 + 수직 자수정 빛기둥(`setPillar`) 4-메시 구조로 업그레이드(0 누수 해제). 요아힘 0.35배 미니어처 팝업과 0.05배 퇴장 축소를 제거해 1:1 원크기 빛기둥 안착·용해 및 비비앙 걸어 들어가기 퇴장으로 교체. 엘레나 1페이즈는 탑재된 6개 영창 클립 순환(`SAINT_CAST_CLIPS`) + 영창 마법진·양손 마력구(`castAura`) + 데스레이 잔광 보강, 변신은 성녀 경련·팽창→해부학적 사지 전개(앞발 6→등/어깨 팔 16)→마녀 0.42→1.0x 원테이크 팽창·기립으로 연결. 마차 전복 흙먼지 충격(`surfaceImpact(..., true)`) + 셰이크, NPC 대화 부드러운 회전(`dt*2.1`), 마을 습격 웨이브 진홍색 대형 배너(`data-tone="crimson"`, 큐잉 톤 보존) 추가.
- **물약 롱프레스 상단 표시 + NPC `직업 · 이름` + 몬스터 명칭 개편 + 사망 `· 격파` 미표시(`v03/potion-hud.js`, `v03/v03.css`, `boss-health-bar.js`, `boss-encounter.js`, `goblin-encounter.js`, `actor-definitions.js`, `wolf-encounter.js`, `elena-encounter.js`, `mourning-elena-encounter.js`, `regular-wolf-spec.js`, `v03/corrupted-beasts.js`, `v03/chapter-enemy-brain.js`, `v03/placeholder-actor.js`, `v03/combat-trail.js`, `v03/gallery.js`, `v03/locales/{ko,en,ja,vi,zh}.js`)**: 모바일 엄지에 가리지 않도록 물약 롱프레스 변경 리스트를 버튼 **위쪽** 우선 배치(상단 공간 부족 시에만 아래 폴백). NPC 표기를 `정찰병 · 제프리`, `약제사 · 제나`, `여관주인 · 밀로나`, `검술교관 · 발탄`, `마부 · 군타`, `촌장 · 오르반`, `대장장이 · 가릭`(직업 없는 `할리파 할머니`, `리카`는 이름만)으로 5개 언어 통일. 몬스터·보스를 `우두머리 · 늑대`, `타락한 성녀 · 엘레나`, `비탄의 마녀 · 엘레나`, `그리즐리 베어`, `마물화 · 그리즐리 베어`, `홉 · 고블린`, `주술사 · 고블린`, `궁수 · 고블린`, `전사 · 고블린`, `전사 · 구울`, `좀비`, `회색 · 늑대`, `평원 · 늑대`, `어둠갈기 · 늑대`, `검은 · 늑대`로 개편. 0.3 몬스터 사망 시 체력바에서 `· 격파`를 제거해 몬스터 이름만 깔끔하게 표시.
- **검증**: 신규 `tests/v03-batch78-polish.test.js` CI 편입, 0.3 CI 빌드 + 리포 루트 기준 전체 184개 CI 스위트(1,290/1,290 PASS) + `stage-edition-pages.mjs` 통과. (실기기 화면·연출·FPS는 사용자 검수 대기.)

## 2026-12-09 15시 55분 · S23 실기기 검수 1차 긴급 수정 & CI 배포 정상화 (Neon)
- **GitHub Actions 배포 실패 2건 및 Step 8 회귀 정합성 완치(`village-occlusion.js`, `v03/town-services.js`, `village-lod.js`, `village-streamed-environment.js`, `tests/{camera-follow-lifecycle,cave-portal-facing,player-resource-lifecycle,v03-load-diagnostics}.test.js`)**: `village-occlusion.js`의 `reveal(group, force=false)`에 비상 복구 강제 복원을 추가해 `village-occlusion-query-draws` 3건 실패를 해소하고, `town-services.js`의 `weaponHit()` 20% 저내구 경고는 무기 HUD `data-low`+`ui_error`로 알리고 파손 시에만 토스트를 출력하도록 정리해 `v03-weapon-durability-strikes` 계약을 복구. 배치 7-5의 0.3 LOD 역전 보정을 `villageLodSources()` 단일 경로로 통합해 `nextMapResources` 프리페치와 실제 시작 계획의 0.28 MB 불일치를 해소하고, 배치 7-5·7-7 최적화에 따른 4개 CI 테스트 픽스처·기대값을 동기화. (배치 7-1~7-7까지 미배포 상태였던 실제 GitHub Pages 배포 파이프라인 정상화.)
- **프롤로그 상단 검정 띠 노출 제거(`v03/v03.css`)**: `@keyframes v03-reveal`과 `@keyframes v03-apple-reveal` 100% 끝값을 `scale(1.16) translate(0,6%)` / `scale(1.14) translate(0,6%)`로 조정해 모든 화면 비율에서 상단 여백이 이동량보다 크도록 수정.
- **오브젝트 그림자 누락 해소(`adaptive-performance.js`, `village-shadow-policy.js`)**: 프레임 가드 Lv 1~4에서 `shadowMajorOnly: false`를 유지하고 `shadowLimit`을 `34/32/28/24`로 상향, 중·소형 오브젝트 그림자 거리를 `14m → 18m`(페이드 대역 `4m → 5m`)로 확대해 울타리·밭·수레·바위·관목 그림자 복구.
- **우두머리 늑대(M06) 특수 퀘스트 표기 & 붉은색(Crimson) 수령/완료 대형 배너(`v03/reward-hud.js`, `v03/reward-celebration.js`, `v03/reward-fx.css`, `v03/quest-pages.js`, `v03/story.js`, `v03/v03.css`, `v03/locales/{ko,en,ja,vi,zh}.js`)**: 5개 언어 `hud.special`/`hud.specialCount`/`special.*` 키 추가, 퀘스트 카드 상단 카운트 바에 `특수 퀘스트` 구분 및 붉은 강조 적용, 특수 퀘스트 수령·완료 시 보스 클리어 스타일의 진홍색(`data-tone="crimson"`) 대형 배너(`특수 퀘스트 수령` / `특수 퀘스트 완료` + 보상 셀) 표시.
- **튜토리얼 마차 구르기 겹침·늑대 습격 전 주시·진단 배지 겹침 수정(`v03/story.js`, `v03/v03.css`)**: 습격 전 대기 늑대 게이트를 `'watch'`(`Circle_Watch_R5` 제자리 걷기)에서 네 발 고정 주시 `'stand'`(`WOLF_STAND`)로 변경하고 다가오는 말을 계속 노려보도록 보강. 마차 전복 후 `heroShot`에서 마차 내부 서있는 포즈 노출을 숨기고 열린 마차 뒤쪽 바깥(`P.emerge`)에서 즉시 구르기(`SCENE.rollAt = 18.3`)로 나오도록 수정. 0.3 `#frame-diagnostics`를 하단 중앙으로 이동해 좌측 퀘스트 카드 겹침 해소.
- **전 몬스터 경계 머리 주시 & 전투 범위 공격 태세 전환 보강(`monster-territory.js`, `wolf-v02-spec.js`, `regular-boar-brain.js`, `v03/chapter-enemy-encounter.js`)**: R6 확장 전투 반경(`combatRadius` 최대 31.2m)에서 `detectRange(28m)` 때문에 전투 중 `Rest_Lie_R5`로 다시 눕던 버그를 `territoryEngaged` 가드로 제거하고 원거리 전투 개시 시 즉시 추격·공격 태세로 진입하도록 보강, 영역 밖 도망 시 귀환 차단 경계 수정. 숲·동굴 챕터 몬스터 6종은 4m 밖 경계 구간에서도 `poseAndContacts`→`alignPose()`로 애니메이션 이후 `Neck`/`Head` 주시를 재적용하고 전투 범위 진입 시 즉각 대응하도록 수정. 신규 회귀 테스트 `tests/v03-s23-review-fixes.test.js`를 CI에 편입.

## 2026-12-09 13시 17분 · 7차 폴리싱 배치 7-7: 초기 JS 슬림화·동굴 워커 중복 제거·외부 텍스처 `_buffer` RAM 절감·CI 편입 (Neon)
- **`cave-debris-worker` 2.35 MB 이중 번들 완전 제거(`v03/cave-debris-core.js`, `v03/cave-debris-field.js`, `v03/cave-debris-worker.js`, `v03/cave-debris-clearance.js`)**: 순수 계산 로직을 `cave-debris-core.js`로 분리하고 워커가 `editor-cave-collision-data.js`를 직접 임포트하지 않고 메인 번들의 단일 청크 데이터를 `postMessage`로 전달받도록 변경(`cave-debris-worker` 2,349.34 → 1.25 kB, −2.35 MB).
- **glTF 2.0 사용 확장 전용 로더 & 0.3 비-초기 모듈 지연 분리(`gltf-loader-minimal.js`, `main.js`, `v03/boot.js`)**: `main.js`의 전체 `@babylonjs/loaders/glTF` 배럴 임포트를 프로젝트 glTF/GLB 실제 사용 확장 7종(`KHR_texture_basisu`, `EXT_meshopt_compression`, `KHR_materials_specular`, `KHR_materials_unlit`, `EXT_texture_webp`, `KHR_materials_volume`, `KHR_materials_clearcoat`) + 경량 표준 확장 4종 전용 모듈로 교체해 glTF 1.0·`KHR_interactivity`/`babylon-flowgraph`·`KHR_gaussian_splatting` 등 미사용 30+ 확장을 배제(`babylon-game` 2,719.44 → 2,167.76 kB, −551.68 kB / gzip −128.78 kB). 0.3 미사용·조건부 11개 모듈(`chapter-quest`, `ui-test`, `hud-raster-v1`, `village-review`, `village-training`, `environment`, `native-warrior`, `cave-story-inspection`, `storyboard-opening`, `storyboard-events`, `cape-spring`)을 동적 `import()`로 분리(`game-core` 1,957.58 → 1,812.98 kB, −144.60 kB / gzip −59.98 kB; 전체 런타임 청크 277→212개, 배포 파일 1,903→1,838개, 배포 용량 501.61→498.58 MB, −3.03 MB).
- **외부 content-addressed 텍스처 `_buffer` 해제 + Context Lost 복구 콜백(`texture-memory.js`, `map-container.js`, `village-texture-streaming.js`, `main.js`)**: GPU 업로드 완료된 64 KB 이상 외부 content-addressed 텍스처(`content/<64hex>.{ktx2,png,webp,jpg}`, Babylon glTF 합성 `data:` 프리픽스 포함)에 `onRebuildCallback`을 등록해 WebGL Context Lost 복구 시 Cache Storage/HTTP 캐시에서 재로드(복구 후에도 `_buffer = null` 유지, 에러 안전 포함)하도록 보장한 뒤 CPU RAM `_buffer`를 해제. 인라인 base64·소형·임베디드 GLB 텍스처는 기존 `compactRetainedTextureBuffer` 유지.
- **CI 회귀 게이트 편입(`.github/workflows/pages.yml`, `tests/v03-batch77.test.js`)**: 배치 7-4~7-7 신규 테스트와 핵심 `v03` 계약 테스트 13종(`v03-cave-gate`, `v03-stale-build`, `v03-ui-scale`, `v03-ux-readability`, `v03-accessibility`, `v03-cinema-hud`, `v03-elena-fight`, `minimap-travel`, `v03-save-transfer`, `v03-batch74~77`)을 GitHub Pages 배포 CI에 편입.

## 2026-12-09 13시 04분 · 7차 폴리싱 배치 7-6: 공용 커스텀 피커·캐릭터/장비/스킬 UX·키보드 접근성 완성 (Neon)
- **공용 커스텀 피커(`v03/custom-picker.js`, `v03/v03.css`, `v03/boot.js`, `v03/character-menu.js`, `styles.css`)**: 네이티브 `<select>`(설정 모달 언어/화질/프레임/동작 속도, 가방 정렬)를 0.3 톤에 맞게 자동 업그레이드(`upgradeSelect`, `upgradeSelects`). 2~3개 옵션은 인라인 세그먼트 토글(`.mf-seg-group`), 4개 이상은 44px 터치 타깃 커스텀 드롭다운(`.mf-picker-wrap`, `Escape`/화살표/`Home`/`End`/바깥 클릭/포커스 복원)으로 제공하되 기존 네이티브 `<select>`는 DOM에 visually-hidden 보존·양방향 동기화. 모바일 480px `.quality-select` 고정폭 잘림 해소 및 `#fullscreen-button:focus-visible` 포커스 링 추가.
- **캐릭터·장비·가방·스킬 UX 개선(`v03/status-equipment.js`, `v03/character-menu.js`, `v03/character-menu.css`)**: 터치 짧은 탭 장비 설명 카드에 교체 버튼(`.mf-gear-swap`)을 추가하고 같은 슬롯 2번째 탭으로 즉시 후보 확장 지원(기존 1탭 카드+착용 버튼 계약 유지). 착용/후보 슬롯에 품질 테두리(`[data-quality]`)·`+N` 강화 배지(`.mf-gear-lv`, 12px) 및 스탯 증감 시맨틱 색(`.is-up`/`.is-down`) 적용, 가방 갱신 시 스크롤 위치와 선택 타일 포커스 복원. 패시브 스킬 상세에 `Lv.N → Lv.N+1` 다음 등급 미리보기(`.mf-skill-next`)와 선행 기술/포인트 부족 비활성 사유(`.mf-skill-reason`) 표시.
- **키보드 접근성·포커스·물약 HUD 정리(`v03/title-screen.js`, `v03/dialogue.js`, `v03/v03.css`, `v03/potion-hud.js`, `v03/boot.js`, `v03/riding-horse.css`, `v03/story.js`, `moonforest-0.3.html`)**: 타이틀 메뉴 `:focus-visible` 포커스 링 및 `▶` 표시 복구, 열린 모달 패널 `Tab`/`Shift+Tab` 포커스 트랩 및 확인 모달 취소 버튼 우선 포커스, 대화 선택지 키보드 이동 시 실제 버튼 `.focus()` 동기화, 수량 0개 물약 슬롯 비활성(`data-empty`/`disabled`) 및 세이프에어리어 여백 보강, `moonforest-0.3.html` `#viewport` `aria-label` 전사 0.3 설명 갱신.

## 2026-12-09 12시 38분 · 7차 폴리싱 배치 7-5: 데드 에셋 제외·LOD 역전 해소·CPU/메모리 최적화 (Neon)
- **데드 에셋 배포 제외(`scripts/edition-deployment.mjs`, `v03/cast-catalog.js`)**: 원본 `public/assets`를 무삭제 보존하면서 0.3 미사용 매니페스트 3종(`audio-creatures-r1.json`, `npc-moonforest-tripo-blacksmith.json`, `npc-moonforest-tripo-vigilante.json`)을 `RETIRED_MANIFESTS`로 제외(`VIVIAN_CAST.look` 상수 분리). `editionScan()`에서 `highTextures` 제거 시 최상위 `resources`의 미참조 >2048 항목과 `great-plains.json`의 0.3 미사용 4K `village-approach` 2개(`bc70ff9e...gltf`, `df3020b4...ktx2`)를 배포 수집에서 제외(배포 파일 1,970→1,903개, −67파일, 배포 용량 509.42→501.60 MB, −7.82 MB, 번들 251→234개).
- **전 맵 R2 소품 LOD 역전 런타임 해소(`village-streamed-environment.js`, `adaptive-performance.js`)**: 원본 승인 매니페스트를 훼손하지 않고 0.3 런타임 `asset.levels` 구성 시 상위 LOD(1/2)가 근거리 LOD0보다 무거운 역전 에셋(마을 5종·대평원/숲/동굴 13종)이 LOD0 지오메트리를 재사용하도록 보정. 프레임 가드 Lv 4~6에 소형 바닥 디테일 컬링 거리 `detailRange` 45/40/35m 적용.
- **CPU/셰이더/할당 절감(`character-interior-ink.js`, `village-outlines.js`, `village-occlusion.js`, `village-streamed-environment.js`, `village-toon.js`, `main.js`)**: 내부선 OFF 시 `collect()` 최상단 조기 반환·`getBoundingClientRect()` 제거·뷰/투영 행렬 재사용, 외곽선 `suspended` 시 `update()` 조기 반환·`rankedScratch` 재사용·비-동굴 셰이더에서 동굴 전용 `discard` 3종/유니폼 제거, 차폐 쿼리 `safeQueryBounds` 스칼라화 및 `anyOccluded` 플래그로 비차폐 그룹 카메라 이동 시 순회 생략, `asset.cover` 에셋에만 `prepareTreeOcclusion` 부착, `village-toon.js` 프래그먼트당 카메라 거리 `length()` 2회→1회 축소, 0.3 미사용 아처 투사체·숨김 디버그 DOM 매 프레임 쓰기 가드.
- **메모리 수명 보강(`boss-models.js`, `actor-encounter-adapter.js`, `boss-battle.js`, `map-decode-cache.js`)**: `BossModelLibrary`에 `borrow()`/`unborrow()` 차용 카운터 추가, `actor-encounter-adapter.js` 공유 라이브러리 해제 시 파생 재질 누수 수정 및 차용 반환, 0.3 비-대평원 이동 시 차용 0인 유휴 `alpha-wolf`(21.3 MiB) 라이브러리 안전 해제(`releaseIdleV03Models`), `map-decode-cache.js` iOS 기기 캐시 상한 `8+8 MiB`(16 MiB) 축소.

## 2026-12-09 12시 31분 · 7차 폴리싱 배치 7-4: 전투 타격감·승마·오디오·탐험 폴리싱 (Neon)
- **전투 피드백·저스트 가드·재도전 정리(`v03/story.js`, `v03/play-hud.js`, `v03/boot.js`, `v03/v03.css`, `v03/combat-feel.js`, `v03/elena-fight.js`, `main.js`)**: 저스트 가드 성공 시 승인 `'parry'` 레이어음·전용 1.3초 `flash` 배너(진행 중 배너 보존)·공격 버튼 반격 글로우(`data-v03-parry-counter`) 표시, `resetBeforeCombat`/`resetBeforeBoss`에서 슬로모션·엘레나 반피 대사 상태·독 웅덩이 잔류 초기화, 방어전 마지막 처치 시 강타 킥 보정, 엘레나 엔딩 컷 카메라 벽 클램프(`room()`) 및 `play-hud` 링 리사이즈 재계산·숨김 타깃 가드 추가.
- **승마·돌진·호브고블린 보스 보정(`v03/riding-charge.js`, `v03/riding-controls.js`, `v03/riding-horse.css`, `v03/riding-horse.js`)**: `hobgoblin-boss`를 돌진 보스 판정에 포함(넉백 면제), 승마 돌진 15초 쿨타임 베일(`.v03-ride-cool`) 표시, 낙마 시 승인 `v03_horse_whinny`+`land` 재생, 쓰러진 말 기상 시 `ridingAllowed()` 가드 및 25m 초과 비전투 재호출 허용.
- **오디오 정합성 및 팝·덕킹 개선(`game-audio.js`, `audio-beds.js`, `action-audio.js`, `v03/riding-audio.js`)**: 대평원(`warrior-plains`)에 숲 환경음(`ambience_forest`) 및 숲 발소리(`foot_forest_`) 적용, 챕터 고블린 계열(`goblin-*`)에 고블린 효과음 매칭, 매니페스트 로드 전 `setScore()` 보류(`pendingScore`) 후 자동 적용, `AudioBeds`에 전용 `duckGain` 노드를 분리해 BGM 페이드인 중 타격 덕킹이 페이드 램프를 취소하지 않도록 수정, 말발굽 저속(3~5.8m/s) 피치 연속 보간 및 40ms 페이드아웃 정지로 팝 노이즈 완화.
- **내구도·보물상자·탐험 디테일(`v03/weapon-condition-hud.js`, `v03/town-services.js`, `v03/pickup-notice.js`, `v03/town-treasure.js`, `v03/cave-gate.js`, `v03/guide-wisp.js`, `v03/village-pets.js`)**: 무기 20% 이하 저내구 표시(`data-low`) 및 무기·방패·갑옷 20% 통과/파손 시 알림+`ui_error` 재생, `+N 착용` 클릭 시 `compare(id)>0` 재검증(역교체 방지), 보물상자 등급별 승인음(`gold_pickup`/`victory`)과 터치 `#attack-button` 상호작용 연동(`touchOnly`), 동굴 권양기 작동 반동 연출 및 잠김 12초 재안내, 길잡이 빛 이동/대기 맥동 차등, 마을 동물 초기 지면 높이 및 3.5m 이내 플레이어 시선 반응 추가.

## 2026-12-09 12시 19분 · 7차 폴리싱 배치 7-3: 퀘스트·세이브 복원력·5개 언어 정합성 (Neon)
- **3슬롯 만석 `.mfsave` 복원 해소(`v03/title-screen.js`, `v03/save-transfer.js`, `v03/save-transfer.css`, `v03/boot.js`)**: 사용 중인 슬롯에 `삭제`(`data-transfer="delete"`) 버튼과 2단계 확인 모달을 추가해 3슬롯이 가득 찬 상태에서도 기존 `restoreInto` 안전 계약을 유지하면서 원하는 슬롯을 비우고 `.mfsave` 백업을 복원 가능.
- **S08 `우두머리의 송곳니` 소프트락 방지 & 서비스 NPC·리플레이 탈출(`v03/town-items.js`, `v03/story.js`, `v03/chapter-select.js`, `v03/chapter-progress.js`, `v03/boot.js`)**: `alpha-wolf-fang` 판매 불가(`sell: 0`) 처리, `alpha-fang-blade` 선제작 보유 시 S08 `blade`→`report` 자동 전환, 구 세이브/미소지 수락 시 송곳니 1개 보충. 서비스 NPC 직접 메뉴 종료 시 완료 의뢰 자동 보고 및 메인 퀘스트 대화 중 작업대 강제 진입 차단. 장 선택에 `자유 탐험으로 돌아가기`(`exitReplay`, 5개 언어) 추가 및 리플레이 완주 시 `replay: false` 자동 복귀.
- **세이브 복원력 보강(`v03/save-slots.js`, `v03/defense-waves.js`, `v03/quests.js`, `v03/save-transfer.js`)**: `slots:v1` 손상/누락 시 슬롯 접두사 키 스캔으로 점유 슬롯 자동 복구, `QuotaExceededError` 감지 콜백 및 1회 토스트 안내(`toast.storageFull`), `defense-waves.js` 골드 입금 성공 확인 후 영수증 기록, `quests.js` 미래 버전(`v !== 2`) 가드 및 `save-transfer.js` 스토리 커서 버전 검사 추가.
- **5개 언어 정합성 & 결투 모드 현지화(`v03/locales/{ko,en,ja,vi,zh}.js`, `v03/data/chapter1.js`, `v03/character-mount-locale.js`, `v03/duel-mode.js`)**: `en/ja/vi/zh` 마부 화자·M06 보고를 `Gunta`/`グンタ`/`Gunta`/`贡塔`로 통일, 탈것 잠금 안내 5개 언어 `마부→발탄`, 로딩/휴식 팁 `여관 주인/약초사 → 밀로나/제나`, 한국어 `쇠조각/고철 → 쇳조각`, 일본어 `ハリファばあちゃん` 통일. `duel-mode.js` 5개 언어 현지화(`duel.*`) 및 `event.code === 'KeyR'` IME 대응.

## 2026-12-09 12시 12분 · 7차 폴리싱 배치 7-2: 모바일 가로·대장간 피커·접근성·테스트 복구 (Neon)
- **가이드 1줄 폭·가독성·동기 레이아웃 리드 복구(`v03/data/chapter1.js`, `v03/locales/{en,ja,vi}.js`, `v03/v03.css`, `v03/play-hud.js`)**: `ko/en/ja/vi` `boss.text`를 1줄 폭 기준으로 단축(`v03-ui-scale` 6/6 통과), `.v03-quest-tracking`을 `12px`(터치 `13px`)로 상향 및 `.keyboard-hint strong` `12px` 명시(`v03-ux-readability` 7/7 통과), `play-hud.js`에서 `ResizeObserver`가 있을 때 프레임/상태 갱신 중 동기 `getBoundingClientRect()` 호출 제거(`v03-cinema-hud` 5/5 통과).
- **대장간 커스텀 피커 완결 & 완료 화면 사유·헤더 정렬(`v03/town-shop.js`, `v03/town-shop.css`)**: `.mf-bench-picker-item` `min-height: 2.75rem`(44px), 피커 열림 시 `Escape`/바깥 클릭이 모달보다 먼저 피커를 닫도록 처리, `ArrowUp/Down/Home/End` 키보드 탐색 및 선택 후 버튼 포커스 복원, `착용 중`/`부서짐` 상태 배지와 파손 장비 단련 경고, 제작·단련 완료 화면 재시도 불가 사유(`골드/재료 부족`) 표시, 작업대/수리 헤더 `돌아가기`+`닫기` 우측 정렬 및 모바일 가로 `[data-mode=forge],[data-mode=repair]` 컴팩트·오버레이 피커 적용.
- **세이프에어리어·모바일 가로 타이틀·HUD 겹침 해소(`v03/v03.css`, `v03/save-transfer.css`, `v03/character-menu.css`, `hud-raster-v1.css`, `styles.css`)**: 대화창·패널·캐릭터 메뉴·상점·설정 모달과 터치 전투 버튼(공격/방어/회피/물약)·미니맵에 `env(safe-area-inset-*)` 반영, 모바일 가로 타이틀 스크롤 허용 및 `.v03-foot-credits` 44px 터치 타깃, `.v03-title-notice` 푸터 위 오프셋(+44px), 터치 `.v03-tip` 상단 +48px 오프셋, `.mf-pickup-wear` 터치 44px 상향.
- **큰 글씨 & 동작 줄이기 보완(`v03/accessibility.css`, `v03/character-menu.js`, `v03/town-shop.js`, `v03/play-hud.js`)**: 고정 셀·아이콘·스텝퍼에 `.mf-a11y-fixed` 부착, 누락된 HUD(`#minimap-travel-dialog`, `.mf-pickup-notice`, `.v03-duel-hud`, `.v03-duel-result`)를 큰 글씨 대상에 추가하고 말줄임 해제, `reduced-motion`에서 `.v03-cine-flash` 및 `play-hud.js` WAAPI 애니메이션 차단.

## 2026-12-09 12시 06분 · 7차 폴리싱 배치 7-1: 치명 진행·복구·전투 긴급 수정 (Neon)
- **마녀 동굴 서쪽 철창 투명벽·2장 재잠김·PC `E`키 복구(`v03/cave-gate.js`, `v03/story.js`)**: 파괴·외부 내비게이션 래핑 이후 철창을 열어도 닫힌 철창 콜라이더(`v03-cave-gate-bars`)가 남지 않도록 `removedIds`로 기존 철창 콜라이더 4종을 명시 제거, 열림 상태 동쪽 문짝 충돌 박스(`v03-cave-gate-leaf-open-e`) 추가, 슬롯 재바인딩(`bind()`) 시 `visit` 즉시 동기화, 2장(M08 미포함) 철창 재잠김 방지. 마차 충돌(`wagonCollision`)에도 동일 `removedIds` 적용. PC 키보드 `E` 핸들러와 `story.near`에 `lift.active || caveGate.near`를 포함해 권양기·마차 밀기 키보드 조작 복구.
- **롤백된 무음 전조 효과음 4종 폴백 & 챕터 몬스터 전조 보강(`v03/attack-cue-fx.js`, `v03/story.js`)**: 오디오 롤백으로 `audio.json`에서 제거된 `wolf_alert`/`fox_alert`/`boar_alert`/`bear_alert` 호출을 기존 승인 키(`boss_warning`, `bear_attack`, `goblin_attack`)로 폴백(임의 신규 음원 미추가)하고, 챕터 몬스터 6종(`goblin-*`, `hobgoblin-boss`, `ghoul-warrior`, `zombie`) 전조음 매핑 추가.
- **엘레나 페이즈 잔류 차단(`boss-battle.js`, `main.js`, `v03/elena-fight.js`)**: `BossBattle.hide()` 시 `residentPhase = 1` 초기화, `main.js` 동굴 진입 `activateResident`에 항상 `{reset: true, phase}` 전달, `elena-fight.js`에서 `stage >= 1`일 때만 `residentPhase === 2`를 2페이즈로 승격.
- **결투 모드(`?mode=duel`) 저스트 가드 활성화 & 시작 실패 무한 루프 차단(`v03/boot.js`, `v03/story.js`)**: 결투 시작·업데이트에서 `story.configureCombat()`과 `story.tickSlow(dt)`를 호출해 `justGuard`/`lightHit`/`combo`를 정상 활성화하고 슬로모션이 자동 해제되도록 수정. `duel.start()`/`enterPlay(resume)`/`opening` 실패 시 타이틀로 안전 복귀해 60fps 무한 재시도 차단.
- **구 빌드 자동 복구(`v03/stale-build.js`)**: 프로덕션 0.3 엔트리 `moonforestV3-<hash>.js`를 `main-<hash>.js`와 함께 인식하도록 수정.
- **미니맵 지역 이동 스토리 봉쇄·컷씬 차단·5개 언어 번역(`minimap-travel.js`, `main.js`, `v03/boot.js`, `v03/v03.css`, `v03/locales/{en,ja,vi,zh}.js`)**: `staged` 컷씬/대화 중 열기 차단, 스토리 미해금 지역 비활성화("아직 갈 수 없는 지역"), M08 클리어 전 0.3 성녀의 거처 웨이포인트 숨김·차단, `#minimap-travel-dialog`를 `watchTranslations`에 포함하고 4개 언어 `legacy` 번역과 ≥12px 폰트 규칙 추가.
- **첫 전투 튜토리얼 늑대 판정 보완(`v03/story.js`)**: 돌진 준비 후반(`progress >= 0.4`) 선회피 인정(`strike.dodged` 유지) 및 방패 입력 대기(`shieldPending`) 중 물기 방어 인정.

## 2026-12-09 11시 26분 · 재방문 로딩 단축: 해시 JS 청크 SW 캐시 우선(r3) & 폰트 비동기화 (단위 F, Neon)
- **해시 JS 청크 SW 캐시 우선(`public/resource-cache-0.3-r3.js`, `src/resource-cache.js`, 빌드/배포 스크립트)**: `moonforest-resources-v1`과 분리된 전용 모듈 캐시(`moonforest-modules-0.3-v1`, 최대 400개 자동 정리)를 추가해 불변 콘텐츠 해시 Vite JS 청크를 재방문 시 네트워크 304 왕복 없이 즉시 반환. 기존 `r2`의 일시 오류(502/503/504) 1회 재시도와 오류 미캐시·`X-Moonforest-Cache-Repair` 우회, `r1`/`r2` 업그레이드 호환 파일 보존.
- **Google Fonts `@import` 렌더 블로킹 제거(`src/styles.css`, `moonforest-0.3.html`, `index.html`, `moonforest-0.2.html`)**: `styles.css:1`의 동기 `@import`를 제거하고 HTML `<head>`에 `preconnect` + 비동기 `<link rel="stylesheet" media="print" onload="this.media='all'">` + `<noscript>` 폴백으로 이동.

## 2026-12-09 11시 23분 · 마을 도착 시야 2048 텍스처 대기 & 대화창 열기 계측 (단위 E, Neon)
- **도착 그림 뒤 시야 내 2048 텍스처 완료 대기(`village-texture-streaming.js`, `main.js`)**: `VillageTextureStreaming`에 `highTextureArrivalSettling` 플래그(예산 내 승격 가능 후보 잔여 여부)를 추가하고, 0.3 맵 이동 시 `settleWorldBehindCover`가 시야 내 텍스처 승격이 끝날 때까지 도착 그림을 최대 3초 유지(`?arrivaltextures=0`로 비교 비활성화 가능). 예산이 찼거나 올릴 텍스처가 없으면 즉시 해제.
- **대화창 열기 계측(`v03/dialogue.js`, `v03/story.js`, `v03/boot.js`, `frame-diagnostics.js`)**: `dialogue.play()`/`dialogue.choose()` 동기 열기 소요 시간을 측정해 프레임 진단 `dialogueOpenMs` 및 성능 기록 `metadata.dialogueOpen`(`opens`, `lastMs`, `maxMs`, `over16ms`, `recent`)에 기록.

## 2026-12-09 11시 19분 · PWA 설정 내 성능 측정 실행 버튼 & 항목별 끄기 스윕 (단위 D, Neon)
- **항목별 끄기 스윕(`v03/bench.js`, `village-outlines.js`, `main.js`)**: 기존 오빗·해상도 스윕 뒤에 기준선(`baseline`), MSAA `2×`/`1×`, 선명화 끄기(`sharpenOff`), 그림자 끄기(`shadowsOff`), 외곽선 끄기(`outlinesOff`, `VillageOutlines.suspended` + 외곽선 껍질 메시 일시 숨김)를 순차 측정해 `toggles`·`toggleSummary`로 기록. 모든 변경은 `try/finally`로 원복하고 측정 중 `world.v03.staged`에 포함해 프레임 가드 개입 차단.
- **PWA 설정 UI 실행 버튼(`v03/load-trace.js`, `v03/boot.js`, `v03/locales/{ko,en,ja,vi,zh}.js`)**: 주소창이 없는 홈 화면 PWA에서도 설정 > 성능 진단에서 `#v03-bench-run`("성능 측정 실행") 버튼으로 즉시 측정을 시작하고 JSON 결과를 복사·저장 가능(5개 언어 완비).

## 2026-12-09 11시 15분 · 프레임 가드 영구 Lv 6 고착 해소 & 지도별 단계 기억 (단위 C, Neon)
- **비상 단계 복귀 분기 교정(`adaptive-performance.js`)**: Lv 5~6 비상 단계에서는 하향 기준을 `1.2×` 타겟(50fps 미만)으로 높여 `18.4~19.9ms` 구간이 기존 `1.1×` 하향 분기에 가로막혀 영구 고착되던 문제 해소.
- **컷씬·대화·1Hz `drawCpu` 스파이크 제외(`v03/boot.js`, `render-cpu-sampler.js`, `scene-diagnostics.js`, `main.js`)**: `world.v03.staged`(스토리 컷씬·보스 컷씬·대화창) 동안 가드 샘플링 중지, `RenderCpuSampler.wasSampled(frameId)`로 1초 1회 `drawCpu` 훅 프레임만 2초 창 리셋 없이 건너뜀(`skipSample`).
- **효과 없는 하향(`no-gain`) 복원 & 지도별 단계 기억(`adaptive-performance.js`, `main.js`)**: 최하단 Lv 6에서 `workFits` 상태인데 비상 진입 전(Lv 4) 대비 프레임 시간 개선이 8% 미만인 창이 3회(6초) 지속되면 `no-gain`으로 Lv 4(실시간 그림자 ON)를 복원(60초 재진입 쿨다운). `enter(mapId)`로 지도별 단계 기억(첫 진입 지도는 Lv 0, 재진입은 비상 상한 Lv 4 이하 복원, `?guardmap=0`으로 비활성화 가능). S23 11-27 재생 테스트 3/3 불변 통과.

## 2026-12-09 11시 11분 · iOS PWA 콜드 기동 334px 보강 & 캐시 조기 폴백 방지·세션 TTL 공유 (단위 B, Neon)
- **iOS Standalone PWA 콜드 기동 334px(−59pt) 잔류 해소(`v03/game-viewport.js`)**: 가로 화면에서 `visualViewport.height`가 기기 단변(`Math.min(screen.width, screen.height)`)보다 20px 초과 축소되면(입력 포커스 제외) `shortLandscape`로 판정해 `334px`을 `--v03-vh`에 잠그지 않고 즉시 `viewport` 메타 재기록을 수행. 초기 기동 직후에도 120/350/700/1500ms 재측정 프로브를 돌려 `resize` 없이도 WebKit 정착 높이(`393px`)를 회복.
- **캐시 1~2배치 조기 폴백 방지 & 세션 공유 120초 TTL 검증 캐시(`resource-downloads.js`, `v03/next-map-prefetch.js`)**: 콜드 오픈 첫 1~2배치(24 URL 미만)에서는 추정치가 이전 풀스캔의 2.5배를 넘거나 타임아웃일 때만 조기 폴백하고 3배치 이후 1.0배 기준 적용. `verifiedUrls`를 `WeakMap(cacheStorage)`로 공유하고 번들 추출·대용량 프로브·`next-map-prefetch`(120초 TTL)까지 연결하되, 재사용 히트는 TTL을 무한 연장하지 않아 만료 후 캐시 축출(eviction)을 정상 감지.

## 2026-12-09 11시 05분 · 대장장이 2048 무손실 밉 트림 & 대장간 UX/UI·작업대 전면 개선 (사용자 10:55 요청, Neon)
- **대장장이 텍스처 4096 → 2048 무손실 밉 트림**: 원본 4K KTX2(`a6e082a1...`)를 삭제하지 않고 최상위 4096 밉만 무손실 절단(재인코딩 없음)한 2048×2048 KTX2(`cbcca517...`, 4.56 MB, 원본 대비 −10.8 MB / GPU VRAM 약 −16 MiB)를 0.3 `smith-texture.js`에 연결. ASTC/BC7 WASM 경로 트랜스코드 통과 확인.
- **대장장이 2열 목록 행 겹침 수정(`town-shop.css`)**: 모바일 가로 2열 목록에서 `-webkit-line-clamp`와 협소한 고정 행 높이로 텍스트·"재료 부족"이 위아래 이웃 행과 겹치던 문제 해소(`row-gap`, `min-height: 3.4rem`, `overflow: hidden`, flex column 정렬).
- **장비 제작 작업대 레이아웃·3D 모루 밸런스·정보 노출 복원(`town-shop.js`, `town-shop.css`, `forge-bench.css`, `forge-bench.js`)**: `beginCraft()` 진입 시 상점의 `data-mode="shop"`과 고정 `style.height`가 남아 4열 그리드 규칙이 제작 화면을 덮어쓰던 근본 원인을 수정(`data-mode="bench"`, `style.height=""`, `[data-mode=shop]:not(.is-bench)` 가드). 헤더를 최상단 안전영역으로 고정, 제작 화면 전용 2열 레이아웃(좌측 스탯·비용·재료·6단계 품질표 카드 + 우측 3D 모루/검/망치 중앙 밸런스) 구성, 완료 시 타격 원 투명도 완화.
- **작업대 장비 선택 커스텀 피커(`town-shop.js`, `town-shop.css`)**: iOS 기본 흰색 반투명 `<select>` 팝업 대신 MoonForest 다크/금빛 테마 커스텀 드롭다운 피커(`.mf-bench-picker`)로 교체(접근성·테스트 호환용 동기 `<select>` 유지).

## 2026-12-08 20시 40분 · 튜토리얼 정리 (사용자 20:23 영상, Fable 5.2)
- 늑대 제자리걸음·미끄러짐의 원인(모델에서 측정): 늑대 '경계' 클립(Circle_Watch_R5)은 루트가 지름 약 4.2m 원을 0.3m/s로 도는 걷기이고, 물기 클립도 루트가 이동한다. 전투는 매 프레임 이 이동을 상쇄(`alignPose`)하는데 이야기 연출(`storyHold`)은 하지 않았다. 이제 연출도 상쇄하고(첫 장면의 뜯기·경계 두 동작만 예외), 기다릴 때는 네 발을 디딘 한 프레임으로 선다(`stand`).
- 튜토리얼 늑대(`story.js` `drillWolf`): 말로 돌아가지 않는다. 회피 수업은 바닥에 돌진 길을 표시한 뒤 7m/s로 달려 지나가고(달리기 클립 속도 = 이동 속도), 방어 수업은 다가와 범위 표시 후 문다. 공격·밀치기·강공격 수업에서는 닿는 거리에 서서 맞고 움찔하며 물러난다. 범위 표시는 실제 공격과 같은 지면 표시(`attack-telegraph-fx.js` `storyTell`).
- 회피·방어 수업은 실제로 돌진을 굴러 피하고, 든 방패로 물기를 막아야 통과한다(전에는 버튼만 눌러도 통과). 40초 무응답 시 넘어가는 것은 그대로.
- 첫 안내는 "마부를 지켜라" 없이 바로 "이동 / W A S D". 수업 문구를 5개 언어에서 줄였다. 스태미나 카드는 수업 끝이 아니라 스태미나가 실제로 낮을 때.
- "..zzZZ": 얼굴 앞 표식(headfront)에서 떠오르는 글자 하나, 고개가 떨어질 때마다 한 번(총 두 번). 장면이 바뀌면 지운다.

## 2026-12-08 20시 20분 · 착용한 무기·방패의 품질 빛 (사용자 18:22 요청의 남은 부분, Opus 5.5)
- 날카로운·훌륭한·전설의 장비를 들면 3D 검·방패의 외곽선이 은은한 녹색·붉은색·금색으로 바뀐다(외곽선 껍질의 `outlineTint`, 땅에 떨어진 장비와 같은 방식). 상태창의 인물도 같은 메시라 같이 보인다. 평범한 이하는 기존 먹색.
- 추가 그리기·재질·셰이더 없음(외곽선 껍질은 원래 그려지고 색 값만 바뀐다). 매 틱 메시·품질을 비교만 하고 바뀔 때만 쓴다.

## 2026-12-08 20시 10분 · 마차 안쪽 나무의 천막색 얼룩 (사용자 19:25 화면, Opus 5.5)
- 원인(측정): 안쪽 바닥·벽판 자체의 텍스처는 깨끗하다(천 색 텍셀 0%, 낮은 밉에서도 1.2% 미만). 얼룩은 천막 아랫단이 난간 위로 말려 내려와 판자 안쪽에 늘어진 조각(난간 높이 1.6~2.0m의 269개 면)이 천 색으로 칠해져 있던 것.
- `covered-wagon-seat-v2.glb`: 그 269개 면에 자기 정점(807개)을 주고 같은 아틀라스의 깨끗한 나무 조각에 다시 매핑했다. 지오메트리·텍스처·재질은 그대로, 파일 +25KB. 원본 glb는 남겨 둠.

## 2026-12-08 19시 50분 · 마녀 동굴 서쪽 철창 (사용자 결정 "서쪽길을 창살로", Opus 5.5)
- 서쪽 길 굽이를 동굴 자산 '철제 격자 문짝' 두 장으로 막았다. 처음에는 동쪽 길로 들어가고, 피난처 쪽 권양기를 돌리면(E) 철창이 입구 쪽으로 열려 돌아가는 지름길이 된다. 바깥에서 철창에 닿으면 한 번 "안쪽에서 열 수 있을 것 같다" 안내. 연 상태는 저장, 엘레나 처치 후에는 항상 열림.
- 새 다운로드 없음: 맵이 이미 올린 문짝·권양기 원본의 인스턴스(조명·안개·LOD 그대로). 충돌은 마차와 같은 방식(길찾기 덮개). 지도에서 벗어나면 노드·충돌을 모두 놓는다(테스트: 장면 메시 수 원상복구).

## 2026-12-08 19시 42분 · 첫 장면과 드롭 다듬기 (사용자 요청 19:31~19:34, Opus 5.5)
- 조는 "..zzZZ": 머리 위 한 번에서, 숙인 얼굴 앞에서 고개가 내려갈 때마다 두 번(두 번 까딱 = 네 번). HUD에 겹쳐 뜨는 작은 글자 두 개(`puff`)를 따로 두어 말풍선과 섞이지 않는다.
- 깨는 순간 얼굴 앞에 "헉…!"(5개 언어 `scene.wake`).
- 마차가 넘어갈 때 전사가 사라지지 않고 마차 틀에 붙어 함께 기운다. 다음 장면에서 마차 앞이 아니라 넘어진 마차 안(누웠던 자리)에서 일어나 열린 꽁무니로 굴러 나온다.
- 연출 늑대(첫 장면과 튜토리얼)가 제자리걸음·미끄러짐: 걷기·달리기 재생 속도를 실제 이동 속도에 맞췄다. 달리기는 늑대 두뇌와 같은 기준(`runSourceSpeed × modelScale`, 반복 구간도 같게), 걷기는 회색 늑대 클립의 발 디딤 구간에서 잰 값(달리기의 약 0.19배, 추정치)을 쓴다.
- 상자·몬스터 드롭: 같은 간격의 고리 모양으로 퍼지던 것을, 한쪽으로 던진 듯 각자 다른 방향·거리로 흩어지고 서로 0.5~0.62m 이상 떨어지게 했다. 땅에 놓인 방향도 아이템마다 다르다(전에는 같은 길이의 id는 모두 같은 방향).

## 2026-12-08 20시 10분 · 언어 점검 (사용자 요청 10, Opus 5.5)

- 0.3 코드의 한국어 문자열 전수 검색: 대부분 언어 표(locale·riding-locale·character-mount-locale·chapter-select WORDS)에 있다. `main.js`의 알림 중 플레이어가 볼 수 있는 3개(보스 불러오기 실패, 엘레나 불러오기 실패, 이동 위치 불가)가 번역 표에 없어 4개 언어 `legacy`에 추가. 개발 도구 알림은 그대로.

## 2026-12-08 20시 · 군타의 우두머리 송곳니 의뢰 (사용자 요청 16, Opus 5.5)

- 마부 표시 이름 "군타"(5개 언어 `story.speakers`). 우두머리 늑대(M06)를 끝내면 군타가 새 의뢰 S08 "우두머리의 송곳니"를 준다: 대장장이에게 송곳니로 검 만들기(작업대 망치질 5번, 품질 접두사) → 군타에게 보여 주기, 보상 80 G. 의뢰 대사에서 고철 2개를 준다(검 재료 송곳니 1 + 고철 2). 우두머리 송곳니검은 공격 +17로 이미 최고 등급(구울의 검 +16) 바로 위이고 등급 5(전설 색).

## 2026-12-08 19시 50분 · 고블린 주술사 독 웅덩이 (사용자 요청 13, Opus 5.5)

- `v03/poison-pool.js`: 주술사의 주문(초록 구슬)이 떨어진 자리에 독 웅덩이 3.6초(반지름 1.35m, 초록 원판 + 피어오르는 증기). 안에 서 있으면 0.5초마다 9 피해(흠칫·밀림·무적 시간 없음, `chapter-enemy-encounter.js` `poisonPlayer`). 직격 판정은 그대로.
- 수명: 장면당 한 세트(슬롯 3개: 원판 1 + 입자계 1), 주술사들이 retain/unuse로 나눠 쓰고 마지막 주술사가 해제. 그리기 웅덩이 있을 때 최대 6, 없으면 0. 주술사가 죽거나 숨으면 그 웅덩이를 거둔다. 셰이더는 준비 단계에서 isReady로 시작(폴링 없음).

## 2026-12-08 19시 40분 · 길잡이 빛이 길을 우선 (Opus 5.5)

- `navigation.js`·`village-navigation.js` `pathPreferring(from,goal,radius,weight)`: 같은 격자 탐색에서 한 걸음 비용 = 길이 × 양 끝 가중치 평균(≥1). 가까운 두 점(6m)만 직선 지름길.
- `v03/guide-roads.js`: 마을·대평원·마물의 숲의 길 표본(미니맵과 같은 데이터)으로 1m 거리 래스터를 지역 도착 때 한 번 만들고(Node 측정: 대평원 17ms, 마을 5ms, 숲 4ms), 길 위 1 → 4m 밖 2.5. 동굴은 없음(통로). `story.js` 길잡이 경로가 이것을 쓴다.

## 2026-12-08 19시 30분 · 제작 의뢰가 말 다시 걸지 않아도 이어짐 (사용자 요청 14, Opus 5.5)

- `story.js` `serviceJob`: 그 사람의 의뢰가 그 가게에서 하는 단계(조제·수리·강화)에 있으면, 대화로 의뢰를 받거나 이어 가는 즉시 조제 창·수리 창·작업대를 연다. 닫을 때 단계가 끝났으면 같은 방문에서 보고 대화가 바로 이어진다(제나 회복약, 대장장이 수리·강화).

## 2026-12-08 19시 20분 · 줍기 알림 "+N 착용" (사용자 요청 1, Opus 5.5)

- `pickup-notice.js`·`town-treasure.js`: 주운 장비가 그 칸에 낀 것보다 좋으면 알림 줄에 "+N 착용" 버튼(N: 공격 또는 방어 차이). 누르면 착용(`town-services.js` `equipGear`, 모습 갱신·소리)하고 "착용함". 5개 언어.
- 품질 보정이 실제 공격·방어(`economy.attack`/`defense`)에도 들어가도록 고침(0인 빛의 사슬 방어는 0 유지). 1등급 상자 하나는 다시 회복약 2병.

## 2026-12-08 19시 10분 · 대장장이 메뉴 1. 수리 2. 제작 3. 강화 (사용자 요청 15·16, Opus 5.5)

- `service-menu.js` `smithingMenu`: 수리 / 제작 / 강화 / 대화 종료. `town-shop.js` `renderRepair`: 닳은 장비마다 내구·비용·수리 버튼, 아래에 합계와 "모두 수리". 고칠 게 없으면 한 줄 안내. 대장장이 질문 문구도 세 가지로(5개 언어).

## 2026-12-08 19시 · 장비 제작 망치질·품질 접두사·테두리 (Opus 5.5)

- 대장간 제작에서 장비(빛의 사슬 제외)는 작업대에서 망치질 다섯 번으로 만든다(`town-shop.js` `beginCraft`/`finishCraft`). 재료·금화는 다섯 번째에 한 번.
- 품질: 대성공 3·성공 2·아쉬움 1·실패 0의 합으로 전설의(14+)·훌륭한(12+)·날카로운(9+, 방패·갑옷은 단단한)·평범한(6+)·습작의(3+)·엉망진창의(`town-items.js` `QUALITY`, `craftQuality`). 공격 +3/+2/+1/0/−1/−2, 방어 +2/+1/+1/0/0/−1(Claude 결정). 같은 종류는 가장 좋은 품질을 유지하고 저장된다(`town-economy.js` `craftAll(...,{quality})`).
- 이름 앞에 접두사(베트남어는 뒤), 아이콘 테두리: 날카로운·단단한 은은한 녹색, 훌륭한 붉은색, 전설의 금빛(`equipment-card.css`). 가방, 착용 칸(상태창), 작업대 카드 모두. 3D 착용 모습의 빛은 아직 없음. 화면 미확인.

## 2026-12-08 18시 50분 · 강화 세 번 치기·그라데이션 띠·망치 흔들림 (Opus 5.5)

- 강화 한 번 = 망치질 세 번(`TEMPER_STRIKES`). 실패가 하나라도 있으면 실패, 아쉬움이 하나라도 있으면 아쉬움(낮은 결과 우선), 아니면 대성공 2번 이상이면 대성공, 나머지 성공(`town-items.js` `combineForgeStrikes`, `town-economy.js` `forgeGrade`). 재료·금화·내구 소모는 세 번째에 한 번. 치는 사이 0.56초 박자, 칠 때마다 표식(●) 색, 결과 창에도 세 표식.
- 판정 원: 점선 위에 공격 범위 표시처럼 반투명 그라데이션 띠(회색·초록·노랑, 바깥으로 갈수록 진하게; `forge-ring.js` `RING_BANDS`).
- 3D 작업대 망치가 기다리는 동안 반쯤 든 높이에서 끝까지 0.65초마다 오르내리고, 누르는 순간 그 자리에서 내려친다(`forge-bench.js`). 화면 미확인.

## 2026-12-08 18시 40분 · 작은 화면 비율 축소 (Opus 5.5)

- `ui-scale.js`: 기존 큰 PC 창 확대(1280×720 기준, `--v03-ui`)에 더해, 가장 작은 맞춤 화면(667×375)보다 작으면 터치·PC 모두 같은 패널들을 한 장의 그림처럼 줄인다(0.05 단위 내림, 최소 0.6). 615×380 → 0.9.
- 확대·축소 대상에 상점(대장간·약초사·여관), 캐릭터 메뉴, 말 색 팔레트, 확인 창을 더했다(`v03.css`). 이 규칙들의 vw·dvh·vmin은 `--v03-ui`로 나눠 창 크기를 두 번 세지 않는다(`town-shop.css`, `character-menu.css`; `tests/v03-ui-scale.test.js`가 검사). 큰 PC 창에서도 이 창들이 같이 커진다. 화면 미확인.

## 2026-12-08 18시 30분 · 말 낙마·돌진 대기·전투 안내 (Opus 5.5)

- `riding-horse.js`: 말을 탄 채 맞으면(`playerDamaged`, HP가 줄 때) 말이 쓰러지고(Horse_Fall) 쓰러진 채(Horse_Down) 남는다. `boss-encounter.js` `hitPlayer`가 이때 주인공을 넘어뜨린다. 전투가 끝난 뒤 4m 안에서 말 버튼·H를 누르면 일어나(Horse_GetUp, 2.6초) 그 자리·방향 그대로 다시 탄다. 전투 중·멀리서는 안내 문구. 붙잡힘(capture)은 예전처럼 쓰러진 뒤 사라진다.
- 돌진 재사용 대기 15초(`CHARGE_COOLDOWN`, 시계는 `now` 옵션으로 주입). 대기 중 누르면 남은 초를 알린다.
- 탑승 중 처음 전투에 들어가면 "말에서 내려 전투에 대비하세요" 한 번(저장 키 `v03-riding-combat-taught`). 문구 4개 5개 언어(`riding-locale.js`).

## 2026-12-08 18시 20분 · 18시 요청 5건 (Opus 5.5)

- 할머니 표시 이름 "할리파 할머니"(5개 언어), 첫인사의 "오 년 만에"를 "얼마 만인지 가물가물… 다섯 해는 넘긴 것 같은데"로.
- 레벨업 알림이 퀘스트 완료 문구·퀘스트 카드(최대 약 9초)를 기다리지 않는다(`boot.js` `bannerFree`→`story.levelCanTake`, `play-hud.js` `levelCanTake`/`holdBanner`가 올라 있던 문구를 뒤로 미룸). 이전에는 그 사이 다음 대화를 열면 그 대화가 끝난 뒤에야 떴다. 로딩 덮개와 지역 이름만 기다린다.
- 말 탑승 안내는 "말에 탑승했습니다." 한 줄(`riding-horse.js` `ridingLesson`).
- 제프리의 짐승 두 마리 의뢰(S01)를 촌장 사냥(M03/hunt)부터 받는다(이전: 곰 퀘스트 뒤).
- 퀘스트 창: 넘김 막대에 "✦ 길잡이 안내 중", 넘길 때 가운데 "길잡이 빛 → 퀘스트 이름" 2.6초, 처음 쪽이 생길 때 한 번 팁(넘기는 법, 빛은 보이는 퀘스트를 안내).

## 2026-12-08 17시 35분 · 상자·보스 보상을 제작 재료로 (사용자 요청 6, Opus 5.5)

- `v03/town-items.js`: 보물 상자 5등급이 완성 장비 대신 재료·보급품 묶음을 준다(1등급 고철·달빛풀·회복약 … 5등급 구울 사슬갑옷 조각·무덤 흙, 징·룬 조각). 보스(홉고블린, 구울 전사, 마물화된 검은곰, 우두머리 늑대, 엘레나)는 무기 대신 재료를 확정 수량으로 준다. 일반 고블린·좀비·검은 늑대의 들고 있던 무기 드롭은 그대로.
- 빠진 장비는 대장간 제작으로 옮겼다: 참나무 방패, 의식의 검, 동굴 발톱검, 가시 곤봉, 전쟁검, 은 방패, 경비대 갑옷, 구울의 검.
- 루트 표 행에 수량(세 번째 값)을 둔다. 테스트: 상자 색상 검사는 장비 id를 직접 쓰고, 보스 무기는 대장간 제작법에서 찾는다.

## 2026-12-08 17시 30분 · 튜토리얼 늑대 (사용자 요청 15, Opus 5.5)

- `v03/story.js` `lessonStrike`: 회피·방패(방어·밀치기) 단계에서 늑대를 이야기 쪽이 직접 움직인다(오프닝 장면과 같은 `storyHold`). 말 곁에서 물어뜯다가 한 번만 뛰어들고(회피 단계 도약, 방패 단계 짧은 입질), 말에게 돌아가 다시 물어뜯는다. 단계가 안 끝났으면 2.6초 쉬고 다시 온다. 이전에는 늑대 자체 전투가 돌며 질주 박치기·제압을 되풀이했다.
- 걸음은 실제 이동 속도에 맞춘 재생 속도(제자리걸음·미끄러짐 없음), 매 프레임 지면 높이에 맞춰 공격 뒤 공중에 뜨지 않는다. 판정은 클립의 타격 순간 한 번: 회피 중이면 Dodge, 방패 단계에서 방패를 들고 있으면 BLOCK, 아니면 피해 30~40과 밀려남.
- 공격·강공격 단계는 그대로 늑대가 제자리에서 맞아 준다. 앞발 눌림은 늑대 자체 전투(접지 보정)에서 나던 것으로, 회피·방패 단계에서는 그 경로를 타지 않는다. 화면 미확인.

## 2026-12-08 17시 20분 · 고블린 외곽선·넉백·공격 패턴 (사용자 요청, Opus 5.5)

- `character-outlines.js`·`v03/chapter-enemy-encounter.js`: 챕터 적(고블린 3종·홉고블린·구울·좀비)의 외곽선이 세계 단위 4mm라 플레이 거리에서 1픽셀 아래로 사라졌다. 늑대처럼 화면 픽셀 두께로 그리는 `chapter-foe` 프로필을 새로 두었다(0.2의 `goblin` 프로필은 그대로).
- `boss-encounter.js`·`v03/chapter-enemy-brain.js`·`v03/chapter-boss-attacks.js`: 적의 타격에 `push`(미터)를 두어 주인공을 그만큼 밀어낸다(기본 흠칫 28cm). 고블린 전사 .35~1.2m, 궁수 화살 .45m, 주술사 .8m, 구울 .4~1.15m, 홉고블린 휘두르기 .7~1.1m. 강타는 기존대로 넘어뜨린다.
- 고블린 전사 공격 3종을 번갈아 쓴다: 베기, 멀리서 뛰어드는 찌르기(1.1m 전진, 범위 표시는 직선 띠), 두 번 베기(두 번째가 크게 밀어냄).
- `tests/v03-low-melee.test.js`: 1.3배 홉고블린은 옛 판정으로도 2.1m에서 닿아 "옛 빗나감 재현" 확인에서 뺐다.

## 2026-12-08 17시 10분 · 공격 범위 표시·동시 공격 (사용자 요청 8·9, Opus 5.5)

- `v03/attack-telegraph-fx.js`: 공격이 시작된 자리와 방향에 범위를 고정(같은 공격 동안 슬롯이 위치·방향을 유지). 고블린 궁수는 원 대신 궁수→조준점 직선 띠. `chapter-enemy-encounter.js`·`boss-encounter.js`: 0.3에서 옛 원형 경고 링을 끔(새 범위 표시와 겹쳐 원만 보였다).
- `boss-encounter.js`·`v03/chapter-enemy-brain.js`·`boss-battle.js`: 한 번에 한 마리만 공격(`world.attackTurn`). 공격 중인 적이 차례를 갖고, 나머지는 공격을 시작하지 않는다. 챕터 적은 사거리 + 1.6m 밖에서 기다리고, 늑대·곰 계열은 그 자리에서 멈춰 기다린다. 엘레나 제외. 전투가 끝나면(`hide`) 차례를 비운다.

## 2026-12-08 17시 · 사용자 요청 D 묶음 (Opus 5.5)

- `chapter-monster-models.js`·`chapter-enemy-brain.js`: 홉고블린·구울 전사 1.3배(모델·키·공격 거리; 피격 부피·몸 반경·체력바는 키를 따름).
- 튜토리얼(`data/chapter1.js`, `story.js`, `play-hud.js`, 5개 언어): 이동 8m → 1.8m, 시점 설명은 좌우 회전만, "마부를 지켜라"와 함께 처음부터 이동 키 표시, 방어·강공격 단계에서 짧게 눌러 실패하면 3초간 "꾹 누르고 있으세요".
- 조는 장면: 말풍선 대신 머리 위로 떠오르는 "..zzZZ"(`v03.css` `.v03-bubble.is-float`, opacity·transform 애니메이션만).

## 2026-12-08 16시 · 입력·길잡이·마부 동작·이름과 말투 (사용자 요청 A·B, Opus 5.5)

- `main.js`·`frame-loop.js`·`audio-liveness.js`: 0.3 PC는 다른 창에 가려져도 게임과 음악이 계속(숨김 동안 50ms 타이머 프레임). 폰은 그대로 정지.
- `input.js`: 커서가 게임 밖으로 나가도 키보드 이동 유지(포인터가 쥔 것만 해제). `story.js`: 마차 밀기 대기 중 길잡이 빛을 미는 자리로. `cast-models.js`: 없는 대화 클립 건너뛰기, 마부 대화 동작 교대.
- 이야기: 밀로나(친구)·제나·할리파·발탄(양아버지)·리카, 오 년, 발탄·요아힘 대사 손질, 5개 언어(`data/chapter1.js`, `locales/*.js`; 한국어 표시 이름은 `ko.js` `story.speakers`).

## 2026-12-08 15시 · 동굴 이탈 엘레나 해제 · 캐시 병목 (5차 기능 단위 2, Opus 5.5)

- `boss-battle.js`·`boss-models.js`·`v03/elena-limbs.js`·`v03/elena-fight.js`: 0.3 동굴 이탈 시 엘레나 1·2페이즈 복제본과 원본 해제, 재입장 때 재로드. 알파 늑대는 빌려 쓰는 곳이 있어 유지.
- `resource-downloads.js`·`startup-resources.js`: 커진 캐시에서 `slowPlanSize` 재평가, 0.3 본 다운로더는 120초 안의 확인·기록 파일을 다시 match하지 않음.
- 2-C 셰이더는 기록 판독 결과 근거 부족으로 코드 변경 없음(STATE 참고).

## 2026-12-08 14시 · iOS 홈 화면 앱 복귀·회전 재정렬 (5차 기능 단위 1, Opus 5.5)

- `v03/game-viewport.js`·`v03/game-viewport.css`·`viewport-resize.js`: iOS 홈 화면 앱에서만 복귀·회전 때 스크롤 0, `--v03-vh` 실측 높이, viewport 태그 재기록(터치 좌표 재계산), 재측정 이벤트, 진단 필드 5개. 같은 크기 GPU 재할당은 하지 않음.

## 2026-12-08 새벽 3 · S23·아이폰 R4 실측 전면 복구 (그림자 재설계 · 비상 2× MSAA · Context Lost 복구 · 말 아이콘/그림자 · 마부 M06 시점 변경) (Neon)

- **그림자 전면 재설계 + 비상 2× MSAA**(`village-toon.js`·`village-ground.js`·`village-streamed-environment.js`·`v03/destruction-world.js`·`scene-lighting.js`·`village-visibility.js`·`actor-contact-shadows.js`·`adaptive-performance.js`·`main.js`, `baked-ground-shadow.js` 제거): 상시 바닥 타원 얼룩 제거, 0.3 모바일 기본 56m 프러스텀·3m 정적 스텝으로 원본 실시간 그림자 복원; `actor-contact-shadows.js`를 단일 `ThinInstance`(1 Draw Call, Lv 0~5 완전 OFF, Lv 6 `shadows:false`에서만 말·액터·주변 28m 주요 풍경 접지)로 재작성; 비상단계 Lv 5~6 `phoneSharpen`·`npc-interior-ink` `2× MSAA` 자동 절감.
- **WebGL Context Lost 3대 결함 복구**(`v03/quest-markers.js`·`v03/guide-wisp.js`·`dot-minimap.js`·`village-instancing.js`·`static-shadow-cache.js`·`main.js`): Context Restored 시 퀘스트 마크/길잡이 빛 `DynamicTexture` 재그리기, `DotMinimap.invalidate(world, {all:true})` 전 맵 오프스크린 2D 캔버스 재베이크, 인스턴싱/정적 그림자 캐시 죽은 GL VAO 딕셔너리 초기화.
- **말 그림자 & 말 아이콘/탑승 버튼 복구**(`v03/riding-horse.js`·`v03/riding-horse.css`·`main.js`): `riding-horse.js` `root` getter 노출, `menu-press-ride-1x4.png`·`combat-press-ride-2x4.png` 사전 디코드·실패 시 `cache:'reload'` blob 복구·Context Restored 재워밍업, `createRidingHorse()` 직후 `hudRaster.refresh()` 호출, `background-repeat: no-repeat` 명시.
- **마부 우두머리 늑대 퀘스트(`M06`) 시점 변경**(`v03/quests.js`·`v03/errands.js`·`v03/story.js`·`v03/data/chapter1.js`·`v03/locales/{en,ja,vi,zh}.js`·`src/generated/*`): `hasReached()`·`afterStep:'M04/bear'` 추가로 제프리에게 곰 퀘스트를 받아 대평원으로 나가는 즉시 마부에게 `M06` 수락 가능, 5개 언어 `driver-alpha` 첫 문장 동기화. (실기기 FPS·화면 검수 필요.)

## 2026-12-08 새벽 2 · `7dfed501` Top-Level `await` 데드락 긴급 수정 및 영구 TLA 가드 추가 (Neon)

- **로고 후 검은 화면 영구 멈춤 해소**(`scripts/build-moonforest-edition.mjs`): `game-core`에서 `src/main.js`를 제외(`includeDependenciesRecursively:true` 유지)해 `game-core ↔ v03` Top-Level `await` 데드락 제거(`importersOfMain: []`, `v03` 실평가 22ms 통과, 부팅 총 JS 24개 유지).
- **영구 TLA 데드락 빌드 가드**(`scripts/runtime-module-graph.mjs`·`tests/runtime-module-graph.test.js`): `src/main.js` 포함 청크를 다른 청크가 정적 `import`하는 즉시 빌드 차단. (실기기 재검수 필요.)

## 2026-12-08 새벽 · 그림자 보존·상시 경량화 1~4차 통합 구현 (Neon)

- **Lv 6 `shadows: false` 폐지 + 전 액터 초경량 접지 그림자**(`adaptive-performance.js`·`actor-contact-shadows.js`·`v03/story.js`·`main.js`): 모든 적응형 레벨(`Lv 0..6`)에서 `shadows: true` 유지, Lv 6은 `shadowStaticOnly: true` + 공유 2삼각형 접지 그림자(플레이어·말·몬스터·보스·NPC 최대 48풀, 실시간 범위 안쪽은 자동 숨김으로 이중 겹침 0, 로딩 덮개 뒤 사전 컴파일).
- **근거리 박스 상시 축소 + 소품 단계 제외**(`scene-lighting.js`·`village-shadow-policy.js`·`village-visibility.js`·`main.js`): 0.3 기본 `48m(모바일)/64m(PC)` 박스·`28/56` 캐스터 상시 적용(근거리 선명도 +33%), 부하 시 `46→38m` 및 `majorOnly` 단계 적용.
- **정적 캐시 4m 스텝 + 0.3 기본 외곽선 4.3만 정점 그림자 제외**(`scene-lighting.js`·`main.js`): `staticShadows` 스텝 `2m→4m` 및 `leanPlayerShadows` 0.3 기본 ON + 병합 외곽선(`_Outline + 4`, `Outline` 재질) 차단.
- **정적 건물·나무·탑 바닥 그림자 베이크**(`baked-ground-shadow.js`·`village-toon.js`·`village-ground.js`·`village-streamed-environment.js`·`v03/destruction-world.js`): 512×512 단일 채널 Luminance `RawTexture`(256 KB, 드로우콜 0 추가)를 로딩 덮개 뒤 1회 생성해 `VillageGroundShade`에서 `min(realtime, baked)`로 결합(이중 어두워짐 0%, 파괴 시 `clearRect`). 회귀·`v03-shadow-preservation.test.js`·순환 가드 빌드·`leak-probe` 0 누수 통과. (실기기 체감·FPS 미확인.)

## 2026-12-07 밤 4 · `68fe9a8f` 부팅 순환 청크 크래시 긴급 수정 및 빌드 순환 가드 추가 (Neon)

- **순환 청크 부팅 크래시 수정**(`scripts/build-moonforest-edition.mjs`): `game-core`에 `includeDependenciesRecursively:true` 적용 및 `\0` 가상 모듈·`node_modules`·`.html`/`.css`·`v03/game-viewport.js` 제외로 `moonforestV3 ↔ game-core` 순환(`Ae.resources` `undefined`) 완전 해소. `moonforestV3` 초기 JS **5개**(총 부팅 **24개**), `moonforestShell` `1.1 kB`(2파일) 유지.
- **영구 순환 청크 차단 가드**(`scripts/runtime-module-graph.mjs`·`tests/runtime-module-graph.test.js`): Tarjan SCC 정적 청크 순환 검사를 빌드 검증기에 추가해 순환 청크 출하를 원천 차단. (실기기 재검수 필요.)

## 2026-12-07 밤 3 · 아이폰 14 프로 실측 판독 및 전 기기 청크 통합·1.38 MB 부팅 절감·적응형 Lv 1 방어 (Neon)

- **Vite 마이크로 청크 폭발 해소 & 미사용 `babylon-lazy` 1.3 MB 부팅 절단**(`vite.config.js`·`scripts/build-moonforest-edition.mjs`): `babylon-tools`·`babylon-lazy`에 `includeDependenciesRecursively:false, entriesAware:false` 적용하고 `babylon-wgsl`·`babylon-flowgraph`·`babylon-shaders`·`babylon-particles`(`0.05 kB`)를 분리해 `v03/guide-wisp.js`가 `babylon-lazy`(`1,313.6 kB`)를 끌지 않도록 수정. `build-moonforest-edition.mjs`에서 폐기된 `moonforestV4` 입력을 제거하고 0.3 전용 `game-core`로 초기 공유 `src/*.js` ~70개 통합(`moonforestShell` `1.1 kB` 2파일 유지). 프로덕션 실측: `moonforestV3` 초기 JS **`128→11개`**, `v03` 추가 JS **`1,920.8→602.7 kB`**(−68.6%), 부팅 총 JS **`147→30개`** · **`6,645.8→5,267.7 kB`**(−1.38 MB).
- **`v03` 에디터 배치물 사슬 절단**(`authored-placement-navigation.js`·`authored-placement-runtime.js`·`v03/story.js`·`v03/destruction-world.js`): `deriveRouteGrids`·`createAuthoredPlacementNavigation`을 독립 추출해 `story.js`·`destruction-world.js`에서 `placement-document`·전 맵 배치 데이터 정적 참조 제거.
- **적응형 성능 Lv 1 `shadowRefresh: 2` 조기 방어**(`adaptive-performance.js`·`tests/adaptive-performance.test.js`): Lv 0(60fps 유지)은 매 프레임 그림자 유지, 2초 미달 시 Lv 1부터 즉시 2프레임당 1회 그림자 갱신으로 전환. 회귀 15스위트 105/105 PASS, 3종 빌드 `verifyRuntimeModuleGraph` PASS, `leak-probe.mjs 2` 누수 0. (아이폰·갤럭시·PC 실기기 재측정 미확인.)

## 2026-12-07 밤 2 · 28분 S23 실측 병목 8건 수정 + R1 초기 5.5MB 정적 데이터 절단 (Neon)

- **프리페치 `cache.keys()` 2초 스캔 & 직렬 `cache.match()` 해소**(`resource-downloads.js`): `slowPlanSize` 영구 저장 제거(구 오염값 자동 무시), 시드 성공 시 현재 `revision` 갱신, 0.3 소규모 플랜(`2..15` URL) `cache.match()` 병렬 배치(`resource-downloads.test.js` 22/22 PASS).
- **플레이 중 셰이더 3종 제거 & 맵 셰이더 캐시 64슬롯 확장**(`chapter-quest-props.js`·`riding-gallop-trail.js`·`defense-waves.js`·`map-shader-cache.js`): 상자 마커 `{instances:true}`, 말 질주 궤적·W01 고블린 `keepPrograms:true`, `MAP_SHADER_CACHE_LIMIT=64`.
- **Android 액터 캐시 상한 보정**(`actor-source-cache.js`): `touch` 예산 `128→64 MiB`로 후반 853 MB 힙·Full GC 연쇄 완화.
- **아키텍처 R1 초기 부팅 5.5MB 절단 & 68,601개 동기 객체 제거**(`cinematic-pose-sampler.js`·`cinematic-scene-host.js`·`v03/cast-direct.js`·`wolf-v02-clip-names.js`·`regular-wolf-encounter.js`·`wolf-v02-authored-clips.js`·`wolf-v02-encounter.js`·`boss-encounter.js`): `mourning-elena-encounter` 청크 `5,652.9→193.81 kB`(−96.6%), `wolf-v02-authored-clips`(`4,821.85 kB`) 우두머리 늑대 소환 시 지연 로드 + 지연 템플릿화, `asset-catalog`(`244.83 kB`) 초기 부팅 분리.
- **순환 의존 0건 & 미사용 import 제거**(`village-transform.js`·`village-environment.js`·`village-streamed-environment.js`): `createVillageTransform` 분리 및 `SCATTER_VEGETATION=false` 미사용 `v04/meadow` 제거. (S23 재실측 미확인.)

## 2026-12-07 밤 · 마을 첫 도착 제프리 3D 모델·원화 팝인 수정 및 S23 실측 판독 (Neon)

- **마을 정문 제프리 1순위 로딩**(`v03/data/chapter1.js`): `NPCS` 배열에서 마을 첫 조우 NPC인 제프리(`youth`, M01 1단계)를 1번, 여관 주인(`innkeeper`, M01 2단계)을 2번으로 앞당겨 먼 광장 NPC보다 먼저 로드.
- **초상화 원화 로딩 덮개 뒤 사전 디코드 + GC 보호**(`v03/dialogue.js`·`v03/story.js`): Opus 5.5의 `commitArt` `complete===false` 잔상 차단 가드(`4394aff6`)를 유지한 채 `dialogue.warm(arts)`로 `decodedArts` 등록·Promise 대기·`warmedImages` 비트맵 보관(`dispose()` 시 타이머·참조 완전 해제)을 일원화하고 `story.arrive(id)`에서 맵 진입 덮개 뒤 사전 디코드 완료 대기 + 극저속 회선용 `350 ms` `commitArt` 전환 폴백 추가.
- **도착 덮개 준비 상한 보정**(`v03/boot.js`): `arrival(maxMs=7500)`으로 모바일 첫 마을 도착 시 제프리·초상화·주민/동물 준비가 덮개 뒤 8ms 규칙으로 마감되도록 조정(완료 시 즉시 해제, 빠른 기기 지연 0). `v03-dialogue-portrait-swap`·상자 그림자(`75c217be`) 포함 회귀 테스트 및 `leak-probe` 0 누수 통과. (S23 실화면·스터터 감소 실측은 미확인.)

## 2026-12-07 17시 10분 · 보물 상자 그림자 (Opus 5.5)

- `chapter-quest-props.js`: 0.3 퀘스트 상자(게임의 모든 보물 상자)를 그림자 시전자로 등록·맵 이탈 시 해제, 사라질 때 그림자도 흐려짐. 이전에는 어떤 그림자 경로에도 등록되지 않았다. 실화면·테스트 미실행.

## 2026-12-07 17시 · 대화 원화 교체 시 직전 화자 그림이 비치던 문제 (Opus 5.5)

- `dialogue.js` `commitArt`: 새 원화가 그 `<img>`에 아직 없으면(`complete===false`) 숨겼다가 `decode()` 뒤에 틀·페이드인. 미리 디코드한 사본을 브라우저가 버린 경우 Chrome이 이전 그림을 계속 그려 직전 화자가 새 틀로 비쳤다(Chrome 재현: 틀린 프레임 54 → 0).
- `tests/v03-dialogue-portrait-swap.test.js` 추가, `pages.yml` 테스트 목록에 등록.

## 2026-12-07 저녁 · 사용자 검수 기반 4대 폴리싱 (상자 UI · RPG 공격 예고 · 드랍 그림자 · 자석 루팅) (Neon)

- **상자 열기 UI 통일**(`town-treasure.js`·`v03.css`): `.v03-prompt` 다크 반투명 리본 + 골드 헤어라인 + `[E]` 키캡(터치 숨김) + 등급별 색상 포인트(`data-tier="1..5"`).
- **브롤스타즈/RPG 공격 예상 범위 3종**(`v03/attack-telegraph-fx.js`·`boot.js`): 원형 AOE/원거리 과녁, 전방 부채꼴, 직선 돌진 레인(흐르는 `>>>` 쉐브론) + 실시간 차징 웨이브 + 임팩트 직전 패링 펄스 + 0.14s 임팩트 플래시(7×7 지형 밀착, 단일 공유 메시, 로딩 덮개 뒤 사전 컴파일, 플레이 중 셰이더 0건).
- **드랍 아이템·골드 바닥 접지 그림자**(`drop-contact-shadow.js`·`item-drop-view.js`·`drop-looks.js`·`gold-loot-view.js`·`main.js`): 텍스처 0 공유 셰이더 접지 그림자(지형 밀착, 아이템별 타원/회전/부유 높이 연동, 씬 이탈 시 완전 해제).
- **드랍 아이템·골드 자석 획득**(`town-treasure.js`·`item-drop-view.js`·`gold-loot.js`·`gold-loot-view.js`): 아이템 `3.8m`·금화 `3.2m` 반경 진입 시 가속 흡인 루팅(벽 시야선·세이브 위치 보존, 기존 테스트 `137/137` + `19/19` PASS, `leak-probe` 누수 0). (실화면 체감 미확인.)

## 2026-12-07 오후 2 · 3차 소형 마감 3건 + R2 리소스 경로 3중 수정 (Neon, 사용자 배포 승인)

- **검 궤적 4단 차등화 · 저스트 가드 금빛 링 · 5개 언어 크레딧 링크**(`sword-trail.js`·`main.js`·`boot.js`·`title-screen.js`·`locales/{ko,en,ja,vi,zh}.js`): 4단 궤적 및 저스트 가드 충격 링(신규 셰이더 0건, `tests/sword-trail-tiers.test.js`), 타이틀·설정 크레딧/라이선스 링크 연결.
- **대평원 월드 프레임 할당 안전 절감**(`village-visibility.js`·`village-shadow-policy.js`·`tree-occlusion.js`·`village-active-candidates.js`·`scene-lighting.js`·`babylon-subpaths.js`): 엔진 무접촉, `alloc-probe.mjs` 105.8→94.7 KB/프레임(−10.8 KB/f), CPU 1.34→1.03 ms/프레임, `babylon-game` 1,743 kB(gzip 433 kB) 유지.
- **Cloudflare R2 리소스 경로 불일치 근본 수정**(`resource-downloads.js`·`resource-bundles.js`·`resource-repair.js`·`public/resource-cache.js`·`stage-cloudflare-r2.mjs`): 논리 URL·CacheStorage 키는 Pages 오리진 고정, 실제 네트워크 fetch(번들·개별·복구·SW)만 R2로 라우팅 + 커스텀 헤더 생략(CORS preflight 0) + `_redirects` 302 폴백(`tests/v03-funnel-and-r2.test.js` 등 70/70 PASS). 기존 GitHub Pages 동작 무변경. (실화면·S23 FPS·실제 R2 연동은 미확인.)

## 2026-12-07 오후 · 3차 핵심 과제 5건 (PNG 35 MiB 정리 · 결투 경량 아레나 · 퍼널/R2 · 판독기 · 런칭 키트) (Neon, 사용자 배포 승인)

- **잔존 무압축 PNG 34.9 MiB 제외**(`edition-deployment.mjs`·`texture-replacements.js`·`main.js`): `guardian-bear`/`hooded-goblin` 미참조 고아 PNG 3개(21.04 MiB) + KTX2 교체 완료 액터 PNG 2개(11.14 MiB) + `environment.json` 훈련장 `ground`(2.68 MiB) 0.3 배포·프리페치 제외(잔존 PNG 45.87→8.00 MiB, `tests/edition-png-pruning.test.js`).
- **`?mode=duel` 경량 아레나**(`duel-mode.js`·`village-streamed-environment.js`·`main.js`): 대평원 1,424개 배치물 중 결투 반경 48m 내 5종(`<5 MiB`)만 로드하고 성문 원경·편집 배치물·고해상도 텍스처 승격 생략.
- **무쿠키 7단계 퍼널 & Cloudflare Pages+R2**(`funnel-telemetry.js`·`asset-base-url.js`·`resource-downloads.js`·`boot.js`·`stage-cloudflare-r2.mjs`·`Tools/cloudflare/`): 미설정 시 GitHub Pages 0네트워크·상대경로 유지, R2 분리 스테이징·Workers 수신기·가이드 추가(`tests/v03-funnel-and-r2.test.js`).
- **Gate 0 자동 판독기 & 소프트 런칭 문서**(`Tools/analyze-perf-record.mjs`, `Docs/0.3/LICENSE-AUDIT.md`, `Docs/0.3/SOFT-LAUNCH-PLAYTEST.md`): RTX 4060 PC `9313fcdf` 7분 3회 왕복 실측에서 60fps·100ms+ 0회·플레이중 셰이더 0건·텍스처 원본 −30MB 해제·`cache.keys()` 0회 확인. (오디오는 향후 ElevenLabs 생성 예정, S23 실기기·결투 실화면은 미확인.)

## 2026-12-07 · 2차 핵심 최적화 4건 + `?mode=duel` 결투 모드 (Neon, 사용자 배포 승인)

- **0.3 몬스터 6종 바인딩 캐시**(`chapter-enemy-encounter.js`, `?animcache=0`): 챕터 적 6종에 `bindingCacheSize=5` 적용(`elena` 1페이즈는 채널 수 불일치로 안전 가드 유지). `alloc-foes-probe` 교전 44.83→30.11KB/프레임(−32.8%), 행렬 오차 0(`tests/chapter-enemy-animation-cache.test.js`).
- **재방문 `cache.keys()` 병목 해소**(`resource-downloads.js`·`startup-resources.js`·`next-map-prefetch.js`): 스캔 비용 메타데이터만 `localStorage`에 유지하고 0.3에서 8병렬 live 프로브 사용(1,200개 가상 캐시 재방문 전체 열거 0회, 빈 캐시 자동 복구).
- **장시간 텍스처 원본 누적 해소**(`authored-monster-runtime.js`·`texture-memory.js`·`actor-source-cache.js`·`map-container.js`·`owned-model.js`): 0.3 타 맵 야생 종(~81MB) 이탈 즉시 해제, GLB 내장 텍스처 `_buffer` 분리(`wagon-horse` 1,545→73KB), `actor-source-cache` 텍스처 버퍼 합산. `leak-probe` 4회 왕복 `liveRetained` 73,134B 고정.
- **Babylon 배럴 import 150파일 정리**(`babylon-subpaths.js`·`babylon-side-effects.js`·`vite.config.js`): Vite 프리-트랜스폼으로 63심볼 전체를 정식 서브패스로 변환(`babylon-game` 6,356→1,743kB −72.6%, gzip 1,378→433kB −68.6%, 배럴 잔존 0).
- **즉각 패링 보스 결투 모드**(`src/v03/duel-mode.js`·`boot.js`, `?mode=duel` / `&boss=bear`): 1:1 보스 결투 직행, 기존 세이브 무접촉, Ember Parry 직결, S+~D 랭크·1200×630 PNG 공유 카드·`R` 0초 재도전. (오디오 10종 HTML 검수본은 사용자 반려로 미연결 확정. 실기기 FPS·화면·로딩 체감은 미확인.)

## 2026-12-06 저녁 · 풍경 파괴 기본 꺼짐, 전투 사망 후 복귀 지점 (Opus 5.5, 사용자 19:11, warrior, 배포 전)

- **풍경 파괴는 기본 꺼짐**(사용자: 튜토리얼 마차가 공격에 부서짐). `createDestruction({enabledByDefault})`, 게임은 `false`. 저장 키를 `scenery-destruction-enabled-v2`로 바꿔 예전 기본값을 저장한 기기도 꺼짐에서 시작한다. 설정 > 풍경에서 켤 수 있다. 이미 부서진 저장 슬롯의 물체는 같은 화면의 '풍경 복구'로 되돌린다(이번 변경은 저장된 파괴 기록을 지우지 않는다).
- **전투 사망 후 복귀 지점**(`src/combat-return.js`, 사용자: 엘레나전 사망 후 요아힘 관 뒤로 부활해 끼임). 예전 규칙은 서 있던 곳이 적의 전투 반경 안이면 적 중심에서 곧장 바깥으로 11~12.5m 밀고, 막히면 가장 가까운 빈칸(`findFree`)을 골랐다. 엘레나 남쪽에 서 있던 경우 제단·관 쪽으로 밀렸다. 실제 동굴 길찾기로 766개 시작점을 돌려 보면 예전 규칙은 319곳이 여유 30cm 미만, 20곳이 서 있던 곳에서 직선으로 갈 수 없는 곳, 88곳이 제단 5.5m 안이었다. 새 규칙(전투 반경 밖, 여유 60cm 이상, 서 있던 곳에서 직선으로 닿는 곳, 넓은 바닥 우선)은 각각 0·0·2곳. 맞는 곳이 없으면 서 있던 곳으로 돌아온다. 게임 화면에서는 미확인.

## 2026-12-06 저녁 · 프레임 할당 2차(동작 혼합·타격 판정) + 근거리 헛방 진단 (Neon, 사용자 "2" · "작업 끝나면 배포해줘")

- **동작 전환 직접 혼합·일시정지 동기화 생략**(`src/animation.js`, `?animblend=native`): 2개 이상 클립 전환 시 Babylon 늦은 바인딩 수학을 재사용 슬롯으로 직접 계산하고, 일시정지 그룹의 미사용 점프 동기화 필드 쓰기를 생략(`speedRatio` 설정 전 일시정지 `_goToFrame` 정리 포함). 실제 4종 리그(`warrior-v3`·고블린·곰·주술사)에서 Babylon 네이티브와 1e-12 이내 일치(`tests/animation-direct-blend.test.js`), 4회 왕복 누수 0(`tests/leak-probe.mjs 4`).
- **타격 판정 할당 제거**(`melee-collision.js`·`boss-encounter.js`·`wolf-v02-hurt.js`·`targets.js`): `{...sample}` 펼치기·임시 결과/필터 배열을 제거하고 재사용 버퍼·직접 인자 경로 적용. 판정 규칙 불변, 원형 구현과 400회 스윕 100% 일치(`tests/melee-collision-parity.test.js`).
- **할당 측정(Node v26.13.1, 2회씩)**: 주인공(`alloc-hero-probe`) 대기 13.6→6.9 / 달리기 13.4→3.2 / 전환 섞임 46.8→7.5 KB/프레임(−84%), 몬스터 6마리 교전(`alloc-foes-probe`) 68.2→45.2 KB/프레임(−34%), 대평원 월드(`alloc-probe`) 92.0 KB/프레임 유지.
- **언덕 위 주술사 타격 누락 조사 + 진단**(`melee-miss-watch.js`·`main.js`): 실제 `monster-forest` 지형·장애물·주술사 모델 Node 실측에서 일반 오르막(d=1.2~1.8m)은 전부 명중, 47° 급경사 d=2.2m(1건)·내리막 급경사·`aim=OFF` 내리막·바위/나무 시야선 차단(0.14~0.88%)에서만 빗나감 확인. 판정 규칙은 건드리지 않고 성능 진단 ON일 때만 근거리(3.5m) 헛방 관문·`dy`·`minGap`·`blockerId`를 `metadata.meleeMisses`에 남기는 0할당 진단을 추가(`tests/melee-miss-watch.test.js`). 화면·실기기 FPS는 미확인.

## 2026-12-05 저녁 · 플레이 중 준비를 로딩 뒤로, 프레임 할당 1차 (Fable, 사용자 19:09 "시작", 공개 `4beda6b4` 12/6 00:10)

- **도착 그림을 놓기 전까지 '가려진 규칙'(8ms·작업 양보) 유지**(`main.js` 지역 이동): `loadCharacter`가 끝나면 규칙이 풀려 `v03.arrival()`(출연진·주민·동물·야영지, 상한 4초)이 플레이 규칙(1.5ms·프레임 대기)으로 돌았고, 못 끝낸 것이 플레이 중에 만들어졌다. 마을 동물 4종은 도착 때 차례로 올린다(`village-pets.js` `prepare()`; 기록상 `pet-outline` 최대 243ms).
- **가림 판정 프로그램은 맵의 첫 프레임에 만든다**(`village-occlusion.js`): 지금까지 카메라가 처음 멈춘 순간(첫 맵 +30~88초, 가려지지 않음)에 만들어졌다.
- **기록이 이름을 남긴다**: 준비 작업 21곳에 `label`(예산 초과 `after start:<label>`), 플레이 중 태어난 프로그램에 그 프로그램으로 그리는 메시·재질 이름 최대 3개와 뜻있는 define(`shader-birth-watch.js`). 배포 뒤 S23 기록 1건으로 남은 것(`default 7`+`VERTEXCOLOR INSTANCES` 쌍, particles, 이름 없는 `after start`)을 특정한다.
- **프레임 할당(대평원 월드, `tests/alloc-probe.mjs`)**: 114.1 → 91.1 KB/프레임(−20%). 배치물 칸 목록(`cellArray`), 그림자 대상 갱신(forEach + 모듈 콜백), 나무 가림 인덱스 루프, 외곽선 배치 재사용(`createOutlineBatchScratch`), 시야 범위 캐시(`plains-view-distance.js`). 앞 항목의 127KB 중 약 13KB는 도구가 만든 값이었다(NullEngine이 버퍼 용량을 1로 보고 → 매 그리기마다 버퍼 재생성). 도구를 고쳤다.
- **몬스터 할당 측정 도구 `tests/alloc-foes-probe.mjs`**(실제 리그의 챕터 몬스터 6마리, 배회/교전 각 600프레임, 함수별): 배회 21.7 → 13.7KB/프레임(마리당 3.6 → 2.3KB), 교전 72.6 → 65.0KB/프레임(마리당 12.1 → 10.8KB). 고친 곳은 `mourning-camera-culling.js`(메시마다 프레임마다 `every`/`some`/`Object.assign` → 인덱스 루프·직접 대입). 교전 중 남은 큰 것: Babylon 가중 혼합 쓰기(`_setValue` 9.7KB, 늦은 바인딩 2.4KB), 동작 시작 때 채널 객체 생성(7.5KB), 타격 판정(`melee-collision.js` collect/check 약 4KB — 판정 코드라 이번에 손대지 않음).
- **12/2~12/3 커밋 후보(4번), 몬스터 6마리 할당을 커밋별로**: 933e12d5(12/2 13:27) 배회 80.3 / 교전 135.6KB → 14ae89f5(몸 막기) 64.2 / 106.7 → d7eaca0e(공격 예고·궤적) 63.6 / 106.4 → ee12ba57 21.7 / 72.6 → 지금 13.7 / 65.0. 12/2 이후 늘지 않고 줄었다. d7eaca0e 전후 교전 처리 시간도 같다(1.3~1.6 vs 1.6~1.8ms/프레임, 3회씩, 오차 안). 궤적·섬광의 실제 그리기 비용은 Node로 못 잰다.
- **주인공 애니메이션 할당 `tests/alloc-hero-probe.mjs`**(실제 전사 리그 408채널): 대기 11.4KB, 달리기 10.4KB, 동작 전환이 섞일 때(36프레임마다 전환, 프레임의 약 1/4이 혼합) 42.9KB/프레임. 혼합 중인 프레임만 보면 약 140KB로 계산된다(Babylon 가중 쓰기 `_setValue` 21.9KB + 늦은 바인딩 7.7KB가 1/4 프레임에 몰림). 대기·달리기의 6.4KB는 `seekGroup`이 일시정지된 채널 408개마다 넣는 동기화 값(아무도 읽지 않음). 둘 다 이번에 고치지 않음 — 혼합 직접 쓰기는 큰 작업이라 검토부터.
- 남은 큰 것: Babylon `_registerInstanceForRenderId`(프레임마다 인스턴스 목록 새로 만듦, 14KB) — 엔진 덮어쓰기라 화면 검수 없이 손대지 않음. 화면·폰 미확인. 메모리 검토: 새로 보관하는 것은 외곽선 scratch(그리기 직후 비움, 맵 단위)와 칸 목록(맵 단위)뿐.

## 2026-12-05 · 게임 쪽 부하 찾기 (Fable, 사용자 15:33 "휴대폰 탓만 한다", warrior)

사용자 지적대로 폰 상태만 보고 있었다. 게임 쪽에서 잰 것:

- **할당**: 힙을 읽을 수 있는 PC 기록 3건(11/21, 11/30, 12/4)에서 플레이 중 힙이 평원 13~14MB/초, 마을 18~21MB/초, 동굴·숲 12~13MB/초로 오른다(서 있어도 15MB/초). 새 도구 `tests/alloc-probe.mjs`(실제 평원 맵, Node, 600프레임)로 월드 처리만 재면 프레임당 127KB(60fps에서 7.5MB/초). 큰 순서: `village-visibility.js` update 약 40KB, `InstancedMesh._activate` 13.8KB, `village-instance-attributes.js` 약 9KB, `village-outlines.js` 약 8KB, `scene-lighting.js` collect 1.5KB. 같은 측정이 12/2 13:27 커밋 148KB, 12/3 17:12 커밋 138KB → 오래된 낭비이고 12/3의 변화는 아니다. 몬스터·주인공·HUD 쪽은 아직 못 쟀다.
- **프레임 항목별 비용**(S23, 빠른 상태만): 11/23 → 12/5 평원 9.5 → 10.5ms, 마을 11.2 → 12.3~14.2ms(활성 메시가 많은 자리). 몬스터·HUD·주인공 항목은 그대로.
- **끊김은 빌드와 함께 늘었다**(S23, 빠른 상태만, 50ms 이상, 분당): 11/23~11/26 4.7~6.8 → 12/2 11.1~12.5 → 12/4~12/5 9.9~21.6. 대부분 프레임 작업이 거의 없는 프레임.
- **플레이 중 셰이더 생성**이 낀 끊김: 12/2 25건(1.4초), 12/4 19~33건(1.2~2.4초), 12/5 16~20건(1.1~1.6초). pbr·default·particles 프로그램. 게임 시작 직후 40~55초와 플레이 도중에 나온다. "셰이더 첫 준비는 로딩 뒤에서" 규칙 위반. 어떤 재질인지는 다음에 `recentShaderEffects`의 defines로 찾는다.
- 12/2 13:54 ~ 12/3 20:51 사이 커밋 32개: 몸 막기(`body-block.js`, 할당 없음), 공격 예고·궤적(`attack-tells.js`·`attack-cue-fx.js`), 카메라 회전 기본값, 새 배경음악. 개별 영향은 미측정.

## 2026-12-05 · S23 기록 2건(59a35fd7, 14:45) 판독과 추가 수집 결정 (Fable, warrior, 배포 전)

- 성능(100%, 4분, 배터리 89→87% 방전 중): 고정 계산 3.4~5.6ms(처음 150초, 평원 58~59fps) → 5.5ms(150~180초) → 6.0~9.0ms(180초~, 평원 몬스터 19 41fps). 12/5 00:44의 쉰 폰 기록과 같은 시점에 넘어간다. 배터리는 약 90초에 1%씩 줄었다(1% 단위라 거침). `cpuPressure`는 이 폰 크롬에서 `unsupported`. 충전·배터리 부족은 이 세션의 원인이 아니다. 열·전력 제한과 맞지만 미확정.
- 로딩(새로고침, 캐시 1,188개): 대기 15.3초, 타이틀 3.6초. 받을 것이 없는데 "받기" 단계가 2.1초이고 그중 캐시 목록 읽기가 1.8초(403개일 때 27ms, 164개일 때 7ms). 고칠 후보.
- 끊김 74회(4.4분) 중 58회가 프레임 밖. 긴 작업 113건이 있는데 긴 프레임 기록(`frames`)은 0건이고, 최근 40개 기록 전부 0건이었다. 같은 코드는 헤드리스 크롬 153에서 7건을 돌려준다 → 게임 안에서 왜 비는지 알 수 없어 `frameSeen`·`frameMaxMs`(브라우저가 준 건수·최대)와 `byContext`(긴 작업이 이 문서 것인지)를 기록에 추가(`long-task-log.js`). 기준은 60ms 그대로, 지난 항목도 받는다(`buffered`).
- 추가 수집 결정: (넣음) 위 두 값. (안 넣음) 워커 쪽 고정 계산 — 처방이 달라지지 않는다. (불가) 온도·절전 상태 — 웹에서 읽을 수 없다. (실험 1회) 프레임 제한 30으로 5분 기록 — 열·전력 가설을 가른다.

## 2026-12-05 · 기록이 폰 상태를 남기고, 기록 자체의 부담을 줄임 (Fable, 사용자 02:51, warrior, 배포 전)

- S23 기록 30여 건(11/19~12/5)을 폰 상태별로 다시 읽음: 같은 상태면 프레임당 작업은 11월과 같다(빠른 상태 평원 10.0~12.4 → 10.4~13.1ms, 느린 상태 마을 17.3~19.8 → 16.3~17.9ms). 달라진 것은 느린 상태의 비율(11/23 7%, 12/2 1% ↔ 12/3 이후 60~94%). 느린 상태는 11/20·11/22·11/25에도 있었다. 원인 미확정.
- 기록기 코드는 11/30 11:26 이후 바뀌지 않았다(12/2의 빠른 세션과 같은 코드). 다만 기록 중 매초 고정 계산(3.4~6.6ms)이 한 프레임에 들어가 그 초의 최악 프레임이 평균보다 7~9ms 길었다 → 5초에 한 번으로 줄임(`device-condition.js` `calibrationDue`).
- 매초 `batteryLevel`·`charging`·`cpuPressure`를 기록에 추가. 배터리 객체 1개와 압박 관찰자 최대 1개(기록이 끝나 5초 동안 읽히지 않으면 스스로 끊음), 장면·맵 참조 없음.
- 확인: `device-condition` 3, `recording-seconds` 2. 기기에서 `PressureObserver`가 되는지는 미확인(안 되면 `unsupported`로 남는다).

## 2026-12-05 · 몬스터 HP바는 제자리·불투명, 사망 때만 흐려짐 (Fable, 사용자 00:53, warrior, 배포 전)

- 사용자: "몬스터 hp 왔다갔다 거리는거 하지마. 전투 중 투명하게 하는 것도 하지말고. 투명하게 하는건 몬스터가 사망시." 12/4의 "머리 위로 올려 그리기"와 11/29의 22% 흐림(U42)을 모두 뺐다. 남은 것은 시체와 함께 흐려지는 것뿐(`boss-health-bar.js`, `v03.css`).
- 확인: `v03-bar-behind-hero` 2, `combat-readability` 14, `boss-combat` 19, `v03-chapter-enemy-encounter` 15, `cave-fog-*` 10, `elena-two-phase` 12.
- S23 기록 3건(22:38 85%, 00:44 100% 1시간 쉰 뒤): 고정 계산 검사가 약 3.8ms와 6.5ms 두 값을 오간다. 같은 자리에 서 있어도 10초 단위로 바뀌고 프레임당 작업이 10.8 ↔ 20.8ms로 따라간다. 쉰 폰은 처음 약 150초가 빠른 쪽, 이후 느린 쪽. 85%와 100%의 차이는 이 편차보다 작다. 원인(열·전력 정책·스레드 배치)은 미확정.

## 2026-12-04 · 사용자 검수 6건 중 5건 (Fable, 사용자 21:20, warrior, 배포 전)

- 결말 컷씬 대화: 12/2 `1fc16db5`가 넣은 하단 띠 자막 규칙(`html[data-elena-ending] .v03-dialogue…`)과 초상 숨김을 지웠다. 평소 대화창·초상이 나온다. 검은 띠와 건너뛰기 버튼은 그대로(`v03.css`, `dialogue.js`).
- 비비앙 정지: `vivian-visual.js`의 `play()`가 "시작 후 일시정지"된 `Idle_4`에 `start()`를 걸면 Babylon이 바로 돌아와 첫 프레임에 멈춘다(걷기 없이 대기부터 요청될 때). 시작 전에 멈추게 고쳤다. 제자리 재시작(`story.stop → reset`)으로 지워진 컷씬 부품은 전투 단계에서 다시 준비한다(`elena-fight.js` `dropped`). 사용자 플레이가 이 경로였는지는 미확인.
- 몬스터 이름·HP 흐려짐: 주인공 머리에 겹치는 뒤쪽 몬스터의 발밑 바를 22%로 흐리던 규칙(U42, 11/29)을 "머리 위로 올려 그리기"로 바꿨다. 여러 개면 위로 쌓고, 경계 10px 여유(`boss-health-bar.js`, 클래스 `is-lifted`).
- 보스 클리어 배너 소리: `boss:clear` → 기존 게임 승리음 `victory`(audio.json, 새로 만든 음원 아님). 전용음은 승인 뒤 교체(`reward-cues.js`).
- 퀘스트 `?`/`!`: 렌더링 그룹 1(항상 위)에서 기본 그룹으로. 나무·건물에 가려진다(`quest-markers.js`). 재질은 그대로라 새 셰이더는 없다(기기 미측정).
- 미해결: 주술사 타격 미적용(기록에 그 순간 이력 없음), 몬스터 HP바의 나무 관통(바는 화면 위 DOM이라 가림 판정이 없다. 살아 있을 때도 같다).
- 확인: `v03-vivian-model`(수정 전 실패·수정 후 통과), `v03-elena-fight` 13, `v03-bar-behind-hero` 4, `v03-quest-markers` 2, `v03-reward-celebration`(8번은 수정 전부터 실패), CI 목록.
- 성능 기록 2건(S23, 100%): 해상도는 병목이 아니다(85% 기록과 프레임당 작업이 같다). 프레임의 80~88%가 장면 그리기 호출. 같은 세션에서 고정 계산 검사 3.4~6.6ms를 따라 FPS가 56~60 ↔ 38~48로 움직였다(원인 미확정). 50ms 이상 끊김의 70~80%는 프레임 작업이 간격의 60% 미만(프레임 밖).

## 2026-12-04 · 가려진 동안 셰이더 확인도 첫 로딩 규칙으로 + 단계별 시간 기록 (Fable)

- 결과부터: 9918d569의 "스트리밍 간격 제거"는 S23에서 효과가 없었다. 월드 준비→메뉴가 배포 전 16.3 / 13.9초, 배포 후 18.2 / 13.6초(평소 주소), 20.2 / 13.6초(`holdlogo=1`). 0.2초 간격이 원인이라는 추정은 틀렸다. 변경 자체는 해가 없어 남긴다.
- 새 근거(코드): 스트리밍으로 올리는 모델마다 `prepareMapMaterials`가 자기 준비 객체를 만들고 플레이 규칙(16ms 대기, 1.5ms 작업)을 쓴다. 2026-11-28 메모에 같은 규칙이 첫 맵 로딩 배경 준비의 85~92%였다고 적혀 있고 그때는 첫 로딩만 풀었다. 타이틀에서 올리는 모델과 편집 배치물(`_loadPreparation`이 스트리밍 활성 뒤에는 undefined)은 그대로였다.
- 변경: 로딩 덮개 뒤에서 자기 준비 객체·대기 함수를 넘기지 않은 `prepareMapMaterials` 호출은 8ms 조각 + 태스크 양보를 쓴다(`map-shader-cache.js`). 플레이 중은 그대로. `?loadfast=0`이면 덮개가 없어 이전과 같다.
- 기록: 첫 로딩 기록에 `game.scenery` 추가 — 스트리밍 모델의 단계별 경과 시간(`streamSteps`: prefetch·container·setup·materials·install·instances·outlines·occlusion, await 포함), 편집 배치물의 단계별 시간(`placedSteps`), 덮개 규칙을 쓴 준비 횟수. 이 변경이 14~20초를 줄이는지도 이 숫자로 확인한다(아직 추정).
- 확인: `tests/map-shader-budget.test.js`(덮개 뒤 16ms 대기 0회, 플레이는 유지), CI 목록.

## 2026-12-04 · 배포를 0.3 전용으로 (Fable, 사용자 18:49·18:52·18:54·19:21, warrior, 배포 전)

- 사용자 결정: 0.1·0.2와 다른 버전은 내린다(옛 주소는 없는 페이지). 궁수·옛 전사는 뺀다. 지금 전사는 남긴다. 보스 3종은 4096 유지.
- CI가 0.3만 빌드한다(`build-moonforest-edition.mjs`, `stage-edition-pages.mjs`). 0.3 전용 리소스 목록과 묶음을 새로 만든다. 빼는 규칙은 `scripts/edition-deployment.mjs`: 은퇴 목록 14개(궁수, 전사 v1·v2, 전사 v3 8K 원본·iOS 8K, 옛 몬스터 판, 옛 교관), 2048보다 큰 `highTextures`(0.3은 `maxSize` 2048이라 고르지 않음), 일반 몬스터 4096 원본 5개(2K 교체 대상).
- 용량: 내용물 785MB → 418MB(137개 368MB 제외), 묶음 77MB(262개). **배포 전체 968MB → 607MB**(확인 전용 브랜치 `claude/v03-only-deploy-check`의 CI 실행 47320701495에서 빌드·스테이징 성공, 파일 2,419개). 저장소 파일은 지우지 않았다.
- 못 여는 길 막기: 0.3 주소의 `character=archer|warrior|warrior-v2`는 대평원으로 연다(`release-route.js`), 설정의 캐릭터 목록에서 그 항목과 0.1·0.2를 뺐다, 몬스터 2K 교체는 디코더 준비와 무관하게 적용(`texture-replacements.js`, `?monstertex=4k` 제거), 텍스처 한계를 모르는 PC는 2K RGBA 세트(`player-texture-profile.js`).
- 안전장치: 소스가 직접 이름을 부르는 파일이 빠지면 빌드 실패, 목록에 있는 파일이 폴더에 없으면 스테이징 실패. `tests/edition-deployment.test.js`가 0.3이 고를 수 있는 주인공 세트·몬스터·배치물 승격이 빠진 파일을 가리키지 않는지 실제 목록으로 확인한다.
- 미확인: 실제 기기 동작(배포 전이라 열어 볼 수 없다). 묶음 구성이 바뀌어 첫 접속 다운로드 요청 수가 달라진다(0.3 추가 파일 184개가 낱개에서 묶음으로).

## 2026-12-04 · 가려진 동안 배경 스트리밍 간격 제거 (Fable, 사용자 19:46 "진행시켜")

- 근거: 갤럭시 S23 기록 4개에서 "월드 준비 끝 → 메뉴"가 13.9~19.5초(전체의 46~56%)였다. 그 구간에서 폰은 초당 11~60프레임, 대기 셰이더 0, "모델 준비 중"이 거의 매초 1이었다.
- 모델 스트리밍(`village-demand.js`): 로딩 덮개 뒤(`preparationCovered()`)에서는 0.2초 간격을 기다리지 않고, 수요 평가도 1.5ms 대신 8ms 조각으로 돈다. 텍스처 승격(`village-texture-streaming.js`): 덮개 뒤에서는 0.25초 점검 간격·0.25초 노출 대기·기기별 쿨다운(폰 0.75초, 이동 중 2초)을 적용하지 않는다.
- 플레이 중 동작은 그대로다(덮개가 없으면 기존 간격). 메뉴가 뜨는 조건(1.2초 조용)과 순서는 바꾸지 않았다. `?loadfast=0`이면 덮개가 없어 이전과 같다.
- 간격이 그 구간의 전부인지는 추정이다. 배포 뒤 S23 기록으로 확인한다. 확인: `tests/village-demand.test.js`, `tests/village-texture-pacing.test.js`.

## 2026-12-04 · 로딩 구간 1초 기록과 `?holdlogo=1` (Fable, 측정용)

- 근거: 두 PC의 기록 5개에서 같은 일(메시 37·셰이더 6)을 하는 배치물 단계가 로고 뒤에서는 0.9~2.2초, 검은 타이틀로 넘어간 뒤에는 13~29초였다. 원인은 모른다(두 화면에서 프레임 경로는 같다).
- 첫 로딩 기록에 `game.loadProbe` 추가: `load:begin`부터 `title:world-ready`까지 1초에 한 줄(`title-probe.js` 재사용 + 그린 프레임 수 `drawn`, 화면 상태, 로고 층 유무, 그리기 크기, 덮개가 건너뛴 프레임 수).
- `?holdlogo=1`: 첫 로딩이 끝날 때까지 로고 층을 유지한다(비교 측정 전용, 기본 동작 변화 없음).
- 수명: 관찰자 8개, 타이틀 기록이 시작되거나 타이틀을 떠날 때 해제. 확인: `tests/v03-title-probe.test.js`, CI 목록(로컬 1건은 vite 필요).

## 2026-12-04 · 0.3 전체 기기에서 4096 텍스처를 쓰지 않는다 (Fable, 사용자 18:14·18:15·18:22)

- 근거: 내장 GPU 기록에서 4096 텍스처(장당 그래픽 메모리 21.3MB) 5장이 타이틀에 올라가고, 텍스처를 올리는 자리에서 0.3~0.8초씩 멈춤이 반복됐다. 사용자 결정: 내장 그래픽만이 아니라 모든 기기에서 2K로, 실제 플레이 맵까지.
- 배치물 고해상도 승격(`mobile-texture-policy.js`의 `sceneryHighTextureProfile`, `maxSize` 2048): 0.3에서는 4096을 승격하지 않는다. 가까운 모델이 이미 2048이면 승격 없음, 더 작으면 폰용 2K 파생 파일. 마을 10·대평원 8·숲 7·동굴 23·외곽 2개 자산의 4096 `highTextures`가 대상.
- 건물 5종: "건물 텍스처" 설정을 0.3에서 표준(2K)으로 고정하고 항목을 숨긴다(`building-texture-settings.js`의 `fixed`).
- 마을 진입로: 폰이 쓰던 2048 외관 모델을 모든 0.3 기기가 쓴다(`village-lod.js`, `startup-file-sizes.js`). 4096 아틀라스(10.7MB)는 받지 않는다.
- 우두머리 늑대(타이틀 늑대 포함)는 **4096으로 남았다.** 맨 위 밉을 뺀 2048 파일(3.9MB)을 넣은 첫 배포(`52442540`)가 CI에서 `Combined deployment exceeds the 1 GB budget`로 실패했다. 직전 배포의 0.1∪0.2∪0.3 합계가 한도에서 3.9MB도 남지 않은 상태다(0.2 952.7MB, 0.3 968.0MB). 파일을 빼고 다시 배포했다.
- **배포 용량:** GitHub Pages 한도(1GB)에 닿아 있어 새 콘텐츠 파일을 넣으려면 먼저 비워야 한다. 후보: 0.2도 일반 몬스터 2K를 쓰게 하고 4096 원본 5개(약 54MB)를 배포에서 빼기. 미결정.
- 남은 4096: 우두머리 늑대(위), 엘레나·애도하는 엘레나(ETC1S라 이 스크립트로 못 줄임 — 사용자 PC의 `ktx`로 재인코딩 필요), 주인공 4K(설정 선택, 기본 2K), iOS 주인공 아틀라스.
- 확인: `tests/mobile-scenery-textures.test.js`(정책·외관·설정 고정), `v03-village-exterior-texture`(두 기기 모두 2K 외관만 요청), CI 목록. 화면·메모리·로딩 시간은 미측정.
- 이 환경에서 원래 실패하는 테스트(변경 전후 동일, CI 목록 밖): `approved-scenery-budgets`, `monster-forest-mobile` 4건, `scenery-screening` 1건, `village-demand` 1건.

## 2026-12-04 · 첫 접속: 배치물 파일 일괄 내려받기, 계측의 동기 호출 끄기 (Fable, 사용자 17:43 기록)

- 배포본 `575d817c` 내장 GPU 기록(셸 경유, 완전 첫 접속 / 새 탭 재접속): 메뉴까지 35.1초 / 17.8초. 마지막 구간(`title:world-ready → menu:shown`) 8.7초 / 5.5초, 둘 다 `quiet`로 끝남(30초는 재현되지 않음).
- 계측이 보여 준 것: 검은 타이틀에서 장면 그리기는 프레임당 2.4~4.3ms(CPU). 그래픽 프로세스 왕복 1회는 44~990ms. 즉 이 구간은 메인 스레드가 아니라 그래픽 프로세스가 밀려 있다.
- **내 계측의 비용**: 그 왕복(`gl.getError`) 자체가 매초 0.2~1.0초를 멈췄다(첫 접속 합 3.8초, 재접속 2.3초). 기본값에서 뺐다(`?titleprobe=1`에서만). 나머지 계측(관찰자 6개, 1초 1줄)은 유지.
- 첫 접속 전용 구간 발견: `load:map-ready → load:authored-map` 9.2초(저장된 뒤 1.6초). `AuthoredPlacementRuntime.apply()`가 배치물 소스를 하나씩 받아 올리며, 소스마다 자기 파일을 따로 내려받았다. 0.3에서는 새 소스들의 0단계 파일을 한 번의 `prefetchResources`로 먼저 받는다(`_warmSources`, 4개 동시·팩 공유). 올리는 순서와 실패 처리는 그대로. 기기 시간 미측정.
- 기타 관찰(미조치): 첫 접속에서 언어 화면까지 3.5초(같은 출처 1.7KB 스크립트도 2.8초 — 접속 초기 네트워크 지연), `load:player-shaders → load:effects-ready` 3.2초 / 1.2초, 로딩 중 1.0~1.5초짜리 긴 작업 3회.
- 테스트: `authored-placement-runtime`(일괄 요청 순서·0.2 무변화·실패 무시), `v03-title-probe`(기본값에서 동기 호출 0회).

## 2026-12-04 · 검은 타이틀 구간 계측 (Fable, 사용자 17:18, warrior만 — 배포 전)

- 배포본 `5fc63c91` 내장 GPU 기록: 메뉴까지 첫 접속 110.9 → 43.7초(파일은 직전 시도에서 받아 둔 상태), 두 번째 39.7 → 10.0초. 주인공 셰이더 41.9 → 0.8초 / 14.1 → 0.14초.
- 남은 것: 첫 접속의 `title:world-ready → menu:shown` 30.1초(두 번째는 2.2초). 그동안 프레임이 70~190ms였고 원인 미확정.
- `src/v03/title-probe.js`: 그 구간을 1초마다 한 줄씩 잰다(프레임 작업·장면 그리기와 세 부분·그래픽 프로세스 왕복 1회·셰이더 수와 미완료 수·남은 스트리밍 수, 메뉴가 나온 이유 quiet/limit). 첫 로딩 기록의 `game.titleProbe`에 들어간다. 게임 동작은 바꾸지 않는다.
- 수명: 타이틀 세계가 준비될 때 만들고(페이지의 첫 타이틀만), 메뉴가 나오거나 타이틀을 떠날 때 관찰자 6개를 떼고 버린다. 테스트 `tests/v03-title-probe.test.js`.

## 2026-12-04 · 첫 로딩: 가려진 동안 프레임을 기다리지 않기, 진행률을 단계별로 (Fable, 사용자 16:36)

- 근거(내장 GPU 시크릿 창 기록 2건, 8773a1b0): 메뉴까지 첫 접속 110.9초 / 두 번째 39.7초 / RTX 31.7초. 다운로드는 7.5초 / 0.6초. 주인공 셰이더 20개 준비가 41.9초 / 14.1초 / 4.0초, 맵 완성 뒤 메뉴까지 32.3초 / 8.0초 / 9.5초.
- 0.3 로딩 카드와 검은 타이틀 동안 `coverPreparation()`을 잡는다(`main.js` 첫 로딩, `v03/boot.js` 타이틀 공개까지). 준비 작업은 프레임 대신 태스크로 넘기고 8ms씩 일한다. 풍경 스트리밍(`village-work-budget.js`)도 같은 규칙을 따른다.
- `prepareModelShaders`: 가려진 동안에는 모든 변형을 먼저 한 번씩 요청해 컴파일을 동시에 시작한 뒤 기다린다(`ahead`). 가려지지 않은 플레이 중 동작은 그대로다.
- 로딩 카드 뒤의 장면 그리기가 24ms를 넘으면 그 시간의 3배(최대 0.4초) 동안 다음 그리기를 쉰다. 빠른 기기는 변화 없음. 검은 타이틀 동안 프레임 가드는 표본을 받지 않는다(메뉴 전에 단계가 내려가던 것).
- 진행률: 시간으로만 오르던 모델 구간(카드 35→80%, 타이틀 17→40%)을 맵 / 배치 / 주인공 / 셰이더(변형 수로 계수) / 효과·몬스터 다섯 부분으로 나눴다(`loadingView.stage`, `stageProgress`). 38~39% 정지는 이 구간 하나가 예상 시간을 넘겨 끝에 붙어 있던 것이다.
- 표식 추가: `load:authored-map`, `load:world-entered`, `load:cache-migrated`, `load:effects-ready`, `load:monsters-ready`. 끄는 스위치 `?loadfast=0`(진행률 단계는 항상 켜짐).
- 확인: 새 테스트 5개(셰이더 선요청 순서·계수, 덮개 뒤 스트리밍 예산, 진행률 단계), CI 목록. 기기 시간은 미측정 — 배포 뒤 같은 "첫 로딩 기록"으로 비교한다.
- 메모리: 새로 보관하는 참조 없음(덮개 해제 함수 2개, 숫자 변수 2개). 덮개는 로딩 `finally`, 타이틀 공개·화면 전환·실패·해제에서 놓는다.

## 2026-12-04 · 첫 로딩 대기 계측과 내려받기 (Fable, 사용자 16:02)

- 주소 접속부터 메뉴까지를 단계별로 잰다(`src/v03/load-trace.js`). 표식은 `moonforest-0.3.html` 맨 앞의 작은 스크립트가 받고(게임 코드가 오기 전 구간 포함), `main.js`가 첫 로딩의 단계마다(`load:*`), `boot.js`가 타이틀에서 찍는다. 메뉴가 나오면 끝난다.
- 기록에 담는 것: 대기 시간 3가지(전체 / 언어 화면까지 / 언어 선택 뒤 메뉴까지, 언어를 고르는 시간과 탭이 숨겨진 시간은 뺌), 단계별 시간, 표식 사이에 만들어진 셰이더·KTX2·Meshopt·메시·텍스처 수, 파일별 다운로드(종류별 합계, 동시 요청 최대, 느린 20개), 문서 응답 시간, 기기·회선·GPU, 게임의 로딩 진단과 다운로드 통계.
- 표식마다 `localStorage`(`moonforest:load-trace:v1`)에 남기므로 멈추거나 새로고침한 로딩도 다음 실행의 파일에 `previous`로 들어간다(오늘 5분 걸린 실행은 흔적이 없었다). 폰은 셸 페이지를 거친 시간을 `entryLeadMs`로 더한다.
- 설정 > 성능 진단에 "첫 로딩 기록 내려받기"(5개 언어). 성능 기록의 `loadTrace`에도 요약이 들어간다. 프레임마다 하는 일은 없고 메뉴가 나오면 리스너와 훅을 지운다(시험으로 확인).
- 처음 접속한 사람의 대기를 재려면 시크릿 창에서 연다(저장분·셰이더 캐시가 비어 있다).

## 2026-12-04 · 네온(제미나이) 작업 반입, NPC 원화 교체, 배포 (Fable, 사용자 14:18·14:31)

- PC의 미커밋 변경(네온, 기준 `6058284e`)을 그대로 커밋했다. 내용은 `Docs/0.3/CHECKLIST-2026-12-04-POLISH-OPT.md`. PC가 다시 만든 생성물(`src/generated/*`, `resource-sizes.json`, `Sources/source-inputs.json`)과 원화 검수 폴더는 넣지 않았다.
- 배포 전 검사에서 새로 실패한 18건은 시험 쪽을 맞췄다(게임 코드는 그대로): 맵 이동 틀에 `preCombatPose`·`resetBeforeCombat`, 1장 몬스터 시험에 경계 0.85초, 정산·경험치 줄 시험은 `questExperience()`에서 읽는다. 네온의 레벨 시험은 M03의 실제 사냥(늑대 2·여우 1)으로 고쳤다.
- NPC 원화 11장 교체(`src/v03/portraits`, 사용자 승인본 `review-portraits-2026-12-04/candidates`): 높이 약 1,000px, 투명 배경. 무손실이던 3장(약초사·요아힘·제프리)은 WebP 85로 다시 저장. 합계 약 0.5MB → 1.4MB. 대화창에서 한 번에 한 장만 디코드한다.
- 확인: CI 목록 + 새 시험 4개 1,056개 통과(실패 2건은 이 환경의 네트워크·vite). 화면은 사용자가 PC에서 확인, 폰 검수 전.

## 2026-12-04 · 내장 GPU 보호 · 다운로드 병렬화 · Ember Parry · AI 슬롭 폴리싱 (Antigravity, warrior, 배포 전)

- **PC 내장그래픽 보호·0.3 데스크톱 프레임 가드**(`renderer-diagnostics.js`, `render-policy.js`, `scene-lighting.js`, `world.js`, `main.js`): 기존 `readRendererInfo` 스키마를 유지한 채 `classifyGpuTier()` 추가. 통합/소프트웨어 GPU PC는 DPR 상한(1.0~1.5)·1024 저비용 그림자·사용자 미설정 시 기본 60fps·0.3 데스크톱 `AdaptivePerformance`(별도 저장 키 `moonforest-adaptive-level-desktop-v1`) 적용. 터치·외장 GPU·0.1/0.2 무변화(`tests/gpu-tier-protection.test.js`).
- **0.3 포그라운드 다운로드 병렬화**(`resource-downloads.js`, `startup-resources.js`): 0.1/0.2 기본값(`concurrency=1`)을 보존하고 0.3 포그라운드 로딩에만 `concurrency=4`, `packConcurrency=3` 적용. Quota/네트워크/중단 시 `batchAbort`로 형제 전송 즉시 중단(`tests/resource-downloads.test.js`).
- **전투 손맛 & Ember Parry**(`vitality.js`, `vitality-hud.js`, `combat-feel.js`, `boss-encounter.js`, `story.js`, `boot.js`, `main.js`): 저스트 가드 성공 시 회복 가능 체력(주황색) 즉시 회수·초록 회복 숫자 표시 + 0.09s 히트스톱·카메라 킥/롤 + 2.2초 확정 치명타 반격 창(`isParryRiposte`, `damage*1.3`) 오픈. 피격/막기 카메라 반동(`reducedMotion` 준수)과 `beforeRender/afterRender` 비주얼 전용 적 피격 진동(단일 슬롯 Zero-Alloc, 물리 드리프트 0, 신규 셰이더 0) 추가(`tests/v03-ember-parry.test.js`).
- **폴리싱 & Zero-Allocation**(`cast-models.js`, `title-screen.js`, `v03.css`, `locales/{ko,en,ja,vi,zh}.js`, `effect-world.js`): 사용자 확정 방향("다크 판타지 서사 + 귀여운 매력 유지")에 맞춰 로딩 6문구 5개 언어 동기화, NPC 역할별 `CAST_PROFILES` 모션·속도 분화(`innkeeper.walkRate=1` 보존), 타이틀 인라인 SVG 크레스트 추가, 깊은 숲빛 잉크+금빛 책장식 선 UI 톤 조율, 프롤로그 과한 블러/글로우 절제, `effect-world.js` 파티클 임시 배열 할당 제거(`tests/v03-polish-step4.test.js`).
- **검증**: 직접 단위 테스트 14개 파일 106/106 PASS, 핵심 CI·전투 39개 파일 신규 실패 0, 4회 왕복 `leak-probe.mjs`(v03,hitmarks,stage,horse,aura) 누수 0, `vite build` 3,974모듈 통과. 실기기(S20~S23)·내장 GPU PC·화면 체감 미확인. 전체 체크리스트는 `Docs/0.3/CHECKLIST-2026-12-04-POLISH-OPT.md`.

## 2026-12-04 · 할리안 단서를 처치 드랍으로, 1장 대사 4개 언어 번역 (Opus, 사용자 10:26·10:28)

- M07: 야영지에 서 있던 단서 3개(보라색 임시 블록)를 없앴다. 단계의 첫 번째 고블린이 고블린의 마비독(물약 그림), 다섯 번째가 할리안의 검, 홉고블린이 할리안의 갑옷을 떨어뜨린다(`QUESTS` step `drops`, `story.js questDrops` → `town-treasure.js defeat`). 그 단계가 열려 있을 때만 떨어지고 일반 전투의 전리품표에는 없다. 홉고블린을 고블린 단계 중에 먼저 잡아도(early) 갑옷이 떨어진다.
- 주우면 가방에 들어온 순간을 보고 독백이 나오고(전투 중이면 끝난 뒤) 읽기 단계(`items`)의 목표가 하나씩 찬다. 단계 id와 순서는 그대로다(저장 호환): `clues`는 약병·검, 갑옷은 `trace`에서 동굴 흔적과 함께 센다. 단계가 열렸는데 이번 실행에서 떨어진 적 없는 물건이 없으면(예전 저장) 손에 쥐여 준다.
- 새 아이템 3종(`town-items.js`, 판매 0, `quest`, 그림은 `icon`으로 물약·서약의 검·가죽 갑옷 그림을 빌림). 아이콘 아틀라스는 그대로다.
- 촌장 4대화·제프리 2대화·여관·양아버지·엘레나·비비앙·단서 독백·퀘스트 이름·곰 팁을 영어·일본어·베트남어·중국어로 옮겼다. 제프리가 동굴 앞에서 "검이랑 갑옷은 고블린들이 갖고 있었어"로 바뀐 흐름에 맞췄다.

## 2026-12-04 · 1장 한국어 대사 검수 반영과 촌장 대사 재작성 (Opus, 사용자 10:09·10:23)

- 촌장(`chief-request`·`chief-report`·`chief-halian`·`chief-ghoul`): 사용자 설정대로 다시 썼다. 첫 부탁까지 협조적, 보고 때 할리안의 명예를 해치지 않는 사실(요아힘이 수비대장, 목책 지휘를 맡김, 그날의 습격, 할리안도 당함), 마비독·성녀 이야기를 들고 오면 방어적, 구울 소식에는 원망·살기·성녀를 향한 시선을 알고도 외면한 것, 요아힘이 그렇게 쓰러질 사람이 아님을 알았던 것, 촌장직을 놓지 못한 것, 아들을 잘못 키운 죄책감까지 털어놓는다.
- 검수 1~10: 엘레나의 "여신님을"→"그 사람을", 마지막 줄을 "…너, 아직도 거기 있었어?"로(3번째 줄이 분노 연출 기준이라 순서는 유지), 여관 첫인사·기별 중복, 양아버지 "멀리서부터 발소리", 퀘스트 이름 "양아버지"·"굳어 버린 몸", 동굴 앞 대답 추가, 비비앙 장면 생각, 곰 팁 문구. 제프리 고백 뒤 꿈 회상 한 줄. 화자 "노년 여성"→"할머니"(초상화·4개 언어 화자명 추가).
- 쓰이지 않던 대사 `raid-start`·`youth-goblin`·`alpha-start`를 5개 언어에서 지웠다.
- 다른 언어는 아직이다: 줄 수가 바뀐 6개 대화(촌장 4, `jeffrey-truth`, `jeffrey-witch`) 때문에 `v03-i18n` 시험이 실패하고, 줄 수가 같은 수정(여관·양아버지·엘레나·비비앙·곰 팁·퀘스트 이름)은 다른 언어에 옛 번역이 남아 있다. 번역 전에는 배포하지 않는다(CI가 막는다).

## 2026-12-04 · 프롤로그 낭독을 모든 언어에서 일본어 음성으로 (Fable, 사용자 10:00)

- `src/v03/prologue-voice.js`: 녹음이 없는 언어는 일본어 녹음(`PROLOGUE_VOICE_FALLBACK`)을 쓴다. 자막은 고른 언어 그대로이고 일본어와 같은 방식으로 음성이 끝나길 기다린다. 파일은 한 번만 받는다(315KB, 언어를 바꿔도 같은 버퍼). 설정 > 소리 > 대사 소리를 '도트음'으로 두면 받지도 읽지도 않는다. 시험 갱신(`v03-prologue-voice`).

## 2026-12-03 · 주인공 애니메이션의 매 프레임 할당 제거 (Fable, GC 개선 2)

- 원인: `CharacterAnimator`가 혼자 재생 중인 클립도 가중치 1로 써서, Babylon이 채널마다 늦은 바인딩용 객체 1개와 배열 2개를 매 프레임 만들었다. 전사 대기 동작은 채널이 408개다. 배포본에서 `playerAnimationMs` 구간이 프레임당 66.9KB였다(9프레임 모두 같은 값).
- 수정(`src/animation.js`의 `soloWrite`, 끄기 `?solowrite=0`): 클립 하나만 재생 중이고 가중치가 1이면 값을 대상의 값 객체에 바로 쓴다. 회전은 Babylon이 늦은 바인딩에서 하는 것과 같은 `Slerp(원래값, 값, 1)`을 대상 쿼터니언에 쓰고, 위치·크기는 복사한다. 두 클립 이상이 섞이는 동안은 Babylon의 가중 경로 그대로다. 가중치 값은 건드리지 않는다.
- 버린 방식: Babylon의 비가중 쓰기(가중치 -1). 대상 속성이 런타임 애니메이션의 값 객체와 같은 객체가 되어, 세 클립이 섞일 때 중간 결과를 그 객체에 쓰고 다시 읽는다(`animation-cache-budget` 자세 오차 1.06, 승마 자세·고블린 발 시험 실패).
- 확인: 전사 실제 트랙으로 775프레임(혼자 243, 섞임 532, 세 클립 이상 142) 동안 가중 방식과 월드 자세 차이 0(`tests/animator-solo-write.test.js`). 고블린·전사·곰 클립에서 Babylon 원래 샘플링과 저장값이 비트 단위로 같다(`enemy-frame-reuse` 기존 시험 그대로 통과). Node 대기 프레임당 143KB → 18KB. 폰 조건 흉내(뷰포트 740×360, 터치 인식, 배포본 eae12fb8에 실행 중 적용): 프레임당 204KB → 그림자 기억 185KB → 주인공까지 116~125KB.
- 달라지는 점: 혼자 재생 중일 때 회전값이 `scene._animate`가 아니라 애니메이터 갱신 시점에 대상에 들어간다(위치·크기는 전에도 그랬다).

## 2026-12-03 · 그림자 준비 검사 기억, 배포 실패 수정 (Fable, 사용자 22:40 "배포하고 개선 진행")

- 857ecf26 배포는 CI에서 멈췄다: `main.js`의 맵 이동 구간을 떼어 돌리는 시험 4개(`cave-portal-facing` 등)에 새 함수 이름이 없었다. 덮개 뒤 준비를 `settleWorldBehindCover(…, travel)` 안으로 옮겨 f7e951da로 다시 배포했다. 로컬에서 CI 목록 147개를 돌려 확인(남는 실패 3건은 vite·실제 HTTP·승마 모델이 필요한 것으로 변경 전에도 같다).
- `src/shadow-ready-cache.js`(0.3, `?shadowready=0`으로 끔, warrior·배포 전): Babylon의 `ShadowGenerator.isReady`는 그림자 패스마다 시전자별로 정의 문자열 목록·속성 목록·합친 문자열을 다시 만든다. 재질·알파 텍스처·뼈대·인스턴싱·필터·패스·효과가 지난 전체 검사와 같으면 그 답을 다시 쓰고 30프레임마다 전체 검사를 한다.
- 측정: 배포본 6eae5b3d에 같은 처리를 실행 중에 걸어 PC 평원 프레임당 355KB → 292KB(3회 교대, 호출 77회/프레임). Node 호출당 520B → 0.2B. 같은 장면에서 Babylon과 같은 프로그램을 고르는지, 재질·알파·차단값·법선 바이어스가 바뀌면 바로 전체 검사하는지 시험(`tests/shadow-ready-cache.test.js`). 맵 왕복 4회 누수 검사: 지난 방문 남지 않음, 힙 184→186MB·147→148MB.
- 재지 않은 것: 폰. 정적 그림자 캐시가 켜진 폰은 살아 있는 그림자 패스의 시전자가 적어 줄어드는 양이 PC보다 작다.

## 2026-12-03 · 공격 잔상 레이저 수정, 타격 이펙트 강화, 성능 기록 4건 분석과 수정 3건 (Fable, 사용자 21:21)

- 레이저: 잔상 띠에서 아직 채우지 않은 구간의 꼭짓점이 원점(또는 지난 잔상 자리)에 남아 마지막 면이 맵을 가로질렀다. 채우지 않은 구간은 최신 지점에 겹쳐 둔다(`attack-cue-fx.js`). 시험 재현: 이전 코드 473m, 수정 후 3m 안. 한 프레임에 3m 넘게 튀는 부위는 잔상을 새로 시작한다.
- 타격 섬광(`hit-marks.js`): 크기 약 1.5배·시간 약 1.6배·광선 굵기 1.7배, 밖으로 퍼지는 고리와 어두운 테두리(밝은 풀밭에서 묻히던 것). 같은 메시·같은 프로그램. 잔상도 굵기 1.6배, 주황 몸통에 밝은 심.
- 성능 기록(S23, 11:58~12:11Z 4건): 플레이 중 0.3~0.6초 묶음 16건이 전체 GC(`gcFinalized`)와 같은 초에 있다(합계 7.6초). 가장 긴 1.3초(평원, 100~190ms 11프레임)는 가드 4→5단계 4초 뒤, `adaptive-no-shadow:*` 8단계(개당 104~130ms)와 시각·개수가 맞는다. 고정 산술(`calibrationMs`)은 3.7~4.0 → 6.5로, 새로 연 4번째 기록도 처음부터 5.7~6.7이다(조건으로만 적는다).
- 수정: (1) 그림자 없는 변형을 맵 이동 도착 덮개 뒤에서 준비(`adaptive-shadow-warmup.js` covered, 0.3 터치). (2) 말 클립이 혼자 재생될 때 가중치 -1로 직접 쓰기(`wagon-horse.js`): PC 평원 `_animate` 40.3KB → 11.6KB/프레임, 전체 327KB → 297KB. (3) 말 질주·돌진 이펙트 프로그램 유지(`keepPrograms`)는 되돌렸다: 말에서 내린 뒤 유지 프로그램이 2개라는 기존 약속(`v03-riding-geometry` 시험)을 깨서 CI가 멈췄다.
- PC 할당 측정(배포본 6eae5b3d, 평원 정지, 적 1): 프레임 330~350KB. 갱신 47KB, 그림자 지도 64~71KB(`ShadowGenerator.isReady` 호출당 900B × 시전자 34), 본 그리기 50~62KB, 물체 고르기 24KB, 애니메이션 25KB. 측정법은 PERF-BASELINE.md 9항.

## 2026-12-03 · 주인공 대화 원화를 전신 그림으로 (Opus, 사용자 17:08)

- `src/v03/portraits/hero.webp`를 사용자가 준 전신 원화(1024×1536, WebP 품질 85, 124KB)로 바꿨다. 자르지 않았고, 원본 PNG는 `Sources/story/portraits/2026-12-03/hero-full-body.png`에 있다.
- 화면에서는 머리 크기, 머리 위치, 몸 중심을 마을 사람과 맞췄다(PC 151vh, 터치 157.6vh). 다리는 화면 아래로 나가고, 아래쪽 흐림은 화면 아래 끝에 온다(`v03.css` is-hero).
- 17:12 수정: 눈높이를 마을 사람 평균(504px 그림의 y 104)에 맞춰 2vh 내렸다(PC 위 10.3vh, 터치 6.2vh).

## 2026-12-03 · 몬스터 공격 전조·공격 잔상·플레이어 피격 이펙트 (Opus, 사용자 16:48·17:00)

- 공격 시작부터 첫 타격까지 최소 0.45초(곰·장 보스 0.58초). 더 빠른 공격(늑대 물기 0.33초, 할퀴기 0.37초, 고블린 잽)은 빛나는 대신 당긴 자세(타격까지 60% 지점)에서 힘을 모으듯 멈췄다가 원래 속도로 친다(`src/v03/attack-tells.js`, `boss-encounter.js` brainDt). 판정·이동 거리가 같은 시계를 따른다.
- 늑대·여우의 달려와 들이받기는 0.55초 웅크린 뒤 돌진(멧돼지 지켜보기와 같은 방식, 0.3만). 공격 시작 때 종류별 울음 1회.
- 실제로 때리는 부위(늑대 접촉 부위, 곰·고블린 손발 중 가장 크게 움직인 것, 장 적 오른손)를 타격 0.14초 전부터 따라가는 잔상(`attack-cue-fx.js`): 메시 1개, 살아 있을 때 그리기 1회, 없으면 꺼짐, 프레임 할당 없음. 설정 > 화면 '몬스터 공격 잔상'(5개 언어)으로 끈다.
- 플레이어 피격은 붉은 베인 자국, 막기는 푸른 흰 별(`hit-marks.js` hurt·guard). 기존 접촉 섬광 프로그램의 색 행만 추가했으므로 새 셰이더는 없다.

## 2026-12-03 · 카메라 회전 설정 (Opus, 사용자 10:40)

- 설정 > 화면에 '카메라 회전' 추가: 고정(기본, 지금과 같음) / 이동 방향 따라가기. 따라가기는 옆으로 달리는 만큼 카메라가 같이 돌아 캐릭터 뒤에 선다(초당 최대 1.35rad, 뒤로 걸을 땐 1/3, 손가락·마우스로 카메라를 돌리는 중과 컷씬에서는 멈춤). `src/v03/camera-turn.js`, 저장 키 `moonforest:camera-turn:v1`.

## 2026-12-03 · 오프닝 컷씬 다시 잡기, NPC·몬스터 몸 막기, 밀기 버튼 유지 (Opus, 사용자 09:51)

- 오프닝 9컷(21.6초): 높은 전경에서 내려오다 중간에서 3초 머묾 → 꾸벅꾸벅 조는 주인공(z z Z) → 마부 정면, 멈칫("…응?", 새 대사 5개 언어) → 수풀 속 늑대 클로즈업 → 늑대가 달려와 뛰어오르는 순간 말이 일어서며 비명(승인된 말 울음 `v03_horse_whinny`) → 주인공이 깸 → 넓게: 말이 쓰러지고 마부가 앞쪽으로 먼저 튕겨 나간 뒤 마차가 넘어감 → 주인공 등장 → 전투. 늑대 도약(`Pin_Throat_Bite_R5`)이 말 옆 물기 자리에서 시작한다(전에는 2.2m 앞에서 제자리 도약). 마부는 마차가 기울기 0.35초 전에 벤치를 떠나고, 앞으로 먼저 나간 뒤 옆으로 떨어진다(전에는 넘어가는 덮개 속을 지나갔다).
- 마부: 벤치에서 흔들림, 마차를 세운 뒤 두 손 드는 환호(`Cheer`, 원본 `Cheer_with_Both_Hands_Up`, coachman.glb +142KB, 클립 7개) 뒤 대화.
- 플레이어가 NPC와 살아 있는 몬스터 몸을 통과하지 않는다(`src/v03/body-block.js`, 걷기·승마·구르기). 말 돌진은 그대로 들이받는다.
- 마차 세우기 단계 내내 공격 버튼이 밀기 버튼(멀리 있거나 구령 대기 중엔 흐리게, `prompt.nearWagon`).

## 2026-12-02 · 타이틀 곡 교체, 종료 화면 다국어·게임 글꼴 (Fable, 사용자 21:53)

- 타이틀(다운로드 화면 겸용)·불러오기 화면 곡을 Prayer of the Fallen Saint(`v03_elena_saint`, 엘레나 1단계와 같은 성녀의 테마)로 바꿨다(`bgm.js`의 `V03_SCREEN_SCORE`). 이전 타이틀 곡은 저작권 문제로 기본에서 빠졌고, 사용자가 정리할 때까지 설정의 "이전 음악"에서만 나온다. 내장 브라우저 타이틀에서 재생 곡·반복 구간 확인.
- 메인 메뉴 "끝내기" 뒤 화면이 한국어 고정·시스템 글꼴이던 것을 고쳤다: 문구는 보여 줄 때 `tr()`로 쓰고(4개 언어 번역 추가), 0.3은 `v03.css`에서 게임 글꼴·금색 제목·패널 버튼·안전 영역으로 입힌다(0.2는 글꼴 대체값이 같아 그대로). 전체 화면 요소에는 레이어를 잡는 속성이 없고, 안쪽 블록만 0.5초 한 번 나타난다(끝난 뒤 실행 중 애니메이션 0 확인). 1024×768과 844×390에서 4개 언어가 한 줄 제목으로 화면 안에 들어온다. 테스트 `v03-exit-screen` 3개, `v03-bgm` 9개.

## 2026-12-02 · 상점 안 열림 복구, 오브젝트 위치 반영, 습격 전투곡, 말 위 상호작용, 밀기 버튼 유지, 선택 의뢰 ? (Opus, 사용자 17:34~17:43)

- 상점: 17:15에 연 페이지가 17:22 배포 뒤 상점 파일(`town-shop-*.js`, forge-bench가 바뀌어 이름이 바뀜)을 404로 받아 대장장이·약초사 상점이 안 열렸다. `src/v03/stale-build.js`: 지연 로드 실패(`vite:preloadError`, 동적 import 실패) 때 서버 페이지가 다른 main을 가리키면 저장 후 같은 기록으로 새 빌드를 다시 연다(`toast.newBuild`, 5개 언어). 같은 빌드면(신호 없음) 토스트만 띄운다.
- 배치: 마을 rev 4(울타리 571·덤불 683), 대평원 rev 220(18개, 나무 1개 제거). 마을 파일이 거절된 원인: 크롬과 Node의 `Math.cos` 마지막 비트 차이로 비양자화 판별값이 서로 다름(배포본 크롬 dfcef8a7 / Node df702ffd, 재현). 모든 맵의 판별값을 대평원처럼 양자화(크롬·Node 모두 마을 091c1108, 숲 6c71198d, 동굴 a35b08b1, 대평원 그대로). 이전 판별값은 맵별 감사 목록으로 받는다.
- 오프닝 늑대 습격(경계 울음)부터 전투곡: `GameAudio.holdCombat`(선택한 음악 세트의 전투곡), 실제 전투가 시작되면 넘겨받고 살아 있는 적이 없으면 놓는다.
- 말 위에서도 상호작용이 있으면 공격(돌진) 버튼이 상호작용 버튼이 된다. 내릴 때 라벨 복원 순서를 맞췄다(`riding-controls.js`).
- 마차 밀기: 마부 구령을 기다리는 동안에도 밀기 아이콘을 흐리게 유지(누르면 아무 일 없음). 선택 의뢰 표식: + → ?(연보라 그대로, 머리 위·미니맵).
- 배포 빌드가 0.1과 같은 경로의 `authored/maps/great-plains.json`을 바꾸려 해 멈췄다(0.1 동결). 이후 배치 개정은 `authored/maps/<맵>.r<개정>.json`으로 옆에 둔다(`src/authored-map-path.js`, 로더·빌드·`apply-authored-map.mjs`). 0.1 파일은 원래 바이트로 되돌렸고, 테스트 `authored-map-path`가 0.1 파일을 바꾸지 않는지 확인한다.

## 2026-12-02 · 대평원 곡 교체 (Fable, 사용자 18:07)

- 대평원 음악을 사용자가 새로 준 Dusk on the Plain으로 바꿨다(`src/v03/audio/bgm/plains.mp3`, `bgm.js`의 `v03_plains`). 6.86초 악절 4개(27.43초)를 반복하고, 악절 끝의 잦아드는 자리에서 처음으로 넘어간다. WAV 5.78MB → 0.64MB, 음량은 이전 대평원 곡과 같게 맞췄다. 테스트 `v03-bgm` 9개 통과, 청취는 미확인.

## 2026-12-02 · 프롤로그 일본어 낭독 (Fable, 사용자 17:14)

- 꿈 장면 자막 7줄을 일본어 음성으로 읽는다(`src/v03/prologue-voice.js`, `src/v03/audio/voice/prologue-ja.mp3`). 일본어를 고른 경우에만 그 파일을 받는다. 자막이 뜨면 0.3초 뒤 그 줄을 읽고, 읽는 동안 글자 소리(점 소리)는 내지 않는다.
- 첫 터치는 자막만 다 보여 주고 낭독은 이어진다. 두 번째 터치로 넘기면 읽던 줄을 0.18초에 줄여 끊고 다음 자막에서 다음 줄을 읽는다. 건너뛰기는 그 자리에서 멈추고 이후는 읽지 않는다(마지막 줄을 읽는 중이면 그 줄만 끝까지). 낭독이 자막 유지 시간보다 길면 다 읽을 때까지 자막을 둔다.
- 파일: 받은 MP3(574KB)를 말 사이 쉼으로 14구간 → 대본 순서대로 7줄로 묶어 한 파일(줄 사이 무음 0.3초)로 만들었다. 모노 32kHz 약 72kbps, 284KB. 대본 첫 줄(눈을 감기 전 문장)은 소리가 허용되기 전 화면이라 뺐다.
- 공용 추가: `GameAudio.decodeClip/playClip`(효과음 게인으로 나가고 `stopVoices`에 멈춘다, 0.2는 호출 안 함). 메모리: 디코드 4.0MB를 모듈 하나만 들고, 꿈이 끝나거나 취소되면·플레이 화면에 들어가면 놓는다. 재생 뒤 효과음 목소리 수 0 확인.
- 확인: 테스트 `v03-prologue-voice` 10개, 내장 브라우저 실제 프롤로그에서 7줄 순서·두 번 터치·마지막 줄 건너뛰기. 미확인: 귀로 듣는 자연스러움, 폰.
- 17:36~17:41 보완: 마지막 줄(「그 아이를 찾아라」)은 여신의 대사라 파일에 신탁 효과를 구워 넣었다(음높이 −6·성도 −3 반음의 중성 목소리 약 180Hz, 한 옥타브 낮은 겹목소리, 말보다 먼저 오는 메아리, 울림, 목소리를 따라가는 노이즈). 건너뛰어도 이 줄은 읽고, 말이 끝날 때까지 꿈을 닫지 않는다(울림은 장면 전환 위로 이어진다). 17:44 "위엄이 떨어진다" → 16% 느리게, 여러 목소리 겹침(옥타브 아래 −5dB), 첫 음절 밑 낮은 타격음, 3초 울림과 되울림 한 번, 지직거림 제거. 파일 315KB.
- 설정 > 소리 > "대사 소리"(음성/도트음, `speech-mode.js`, 저장 `moonforest:speech-mode:v1`, 5개 언어). 도트음이면 음성 파일을 받지 않는다. 테스트 11개. 건너뛴 뒤 마지막 줄 낭독은 테스트로만 확인(실제 화면 미확인).

## 2026-12-02 · 배경음악 교체: 새 8곡 기본, 설정에서 이전 음악 (Fable, 사용자 16:43~17:00)

- 사용자가 일레븐랩스(유료)로 만든 8곡을 0.3 기본 음악으로 연결했다(`src/v03/bgm.js`, `src/v03/audio/bgm`): 대평원·마을·마물의 숲·마녀의 동굴·전투·엘레나 1·2단계·프롤로그. 엘레나 외 보스는 전투곡을 쓴다(전투→보스 전환 때 곡이 끊기지 않는다). 타이틀·불러오기 화면 곡은 그대로(사용자 지시).
- 설정 > 소리 > "배경음악 종류"(새 음악/이전 음악, 저장 `moonforest:bgm-set:v1`, 5개 언어). 바꾸면 그 자리에서 넘어간다. 새 곡을 못 받으면 이전 곡으로 대신한다.
- 반복: 30초 원본에서 곡의 박자 격자에 맞는 구간(20.8~30초)을 잘라 끝을 처음에 겹쳐 잇고, 앞뒤에 같은 소리를 0.25초씩 붙여 `loop:[시작,끝]` 사이만 반복한다(브라우저마다 다른 MP3 디코더 지연에도 틈이 없다). 프롤로그는 도입 8초를 한 번 들려준 뒤 52초를 반복(`intro`). 측정(Chromium 디코드): 8곡 모두 반복 끝이 버퍼 안, 이음매의 표본 차이가 주변 변화량의 0.05~0.89배.
- 용량: WAV 51.9MB → 5.56MB(32kHz 스테레오 MP3 V1 약 190kbps; 게임 오디오가 32kHz로 돈다. 기존 곡은 128kbps). 디코드 크기는 곡당 5.5~7.8MB, 프롤로그 15.4MB(기존 곡 15.4~18.4MB). 캐시 한도(채널당 2곡, 48MiB)는 그대로이고 동굴 전투 뒤 실측 16.0MB.
- 공용 코드는 추가만 했다(0.2는 호출하지 않아 동작 같음): `AudioBeds.addMusic`·`definition.loop/intro`, `GameAudio.addMusic/setScoreMap`, 대평원을 따로 구분하는 `place`. 새 곡도 `audio.bus('music')`로 나간다. 테스트 `v03-bgm` 9개. 미확인: 기기에서 듣는 이음매, iOS Safari 디코드.

## 2026-12-02 · 강화대 비율 (Opus, 사용자 16:50)

- 손에 비해 검이 작았다. 게임 안 주인공에서 잰 값(팔꿈치→손잡이 0.306m, 야전 장검 0.74m, 방패 0.70m)에 맞춰 팔 0.38→0.31, 검 0.64→0.74, 방패 0.42→0.70으로 바꿨다(`FORGE_VIEW.arm`, `length`). 오른손은 망치 자루 끝을 잡는다. 모루·망치 모델은 이미 같은 단위다. 0.74m 검은 끝이 화면 밖으로 나가 손잡이 쪽으로 0.08m 옮겼다(망치가 검신 가운데를 친다, `FORGE_VIEW.shift`). 배포본에서 같은 이동을 적용해 화면 확인.

## 2026-12-02 · 강화대 3D, 말풍선 고정, 마부 밀기, 장비 설명 위치, 숲 이동 대사, 약초사 조제, 소리 설정 (Opus, 사용자 15:33~15:42)

- 강화대가 항상 2D였던 원인(배포본을 내장 브라우저에서 재현): 팔을 자르는 단계가 주인공 몸의 인스턴스 버퍼(world0~3, CPU 사본 없음)를 복사하다 예외. 열 때마다 모루·검 복사본이 장면에 남는 누수도 함께. 정점 데이터만 복사하고 별빛 오라 껍질은 빼며, 실패한 작업대는 만든 것을 지운다. 새 모루 모델(높이 0~0.63)은 윗면을 타격면에 맞춘다. 페이지에서 같은 처리를 적용해 0.5초 안에 3D(모루·의식검·왼손·망치 타격) 확인(fefe5c01).
- 말풍선은 처음 뜬 자리에 고정(오프닝·늑대 습격·마차 들기). 오프닝 장면의 주인공 생각은 화면 아래 끝(`v03.css` cinema caption).
- 마부: 원본의 Step_Forward_and_Push를 `Push_Wagon`으로 넣고(제자리), 마차를 들 때 두 손으로 밀며 한 번씩 더 기운다. 클립이 없는 모델은 예전 한 손 자세. 같은 클립의 시간만 바뀌면 새 객체를 만들지 않는다(`cast-models.js` hold).
- 상태창: 장비 설명이 고른 아이템 아래(선택 줄 아래, 자리가 없으면 위). 숲 이동: M10 전에는 대평원→마물의 숲 길에서 주인공 대사 'forest-home'을, M07(숲에서 제프리와 대화) 전에는 동굴 입구에서 'cave-wait'을 띄우고 막는다(map-travel `storyGate`, story `ROAD_GATES`, 5개 언어). 약초사: 대화 선택지에 '조제', 상점은 구매·판매만.
- 소리 설정: 소리 전체·배경음악·환경음·효과음(`audio-mix.js`, 저장 `moonforest:audio-mix:v1`). game-audio에 종류별 게인(bus) 3개를 두어 켜고 끄기는 게인 한 번. 대화 글자 소리는 효과음을 따른다.

## 2026-12-02 · 매 프레임 할당 2차: 공용 src와 적 애니메이터 (Opus, 서브에이전트 2개)

- 공용 src 64곳을 조사해 41곳을 고쳤다(입력·맵 이동·마을 가림·그림자 페이드·장애물 접촉·체력바·금화 등 25개 파일). 마을 이동 프레임 4,073B → 1,344B, 그림자 페이드 3,772B → 0B, 장애물 접촉 2,341B → 171B. 이전 코드와 같은 입력으로 비교해 불일치 0.
- 적 애니메이터·교전 적·컷씬 샘플러(`animation.js`, `boss-encounter.js`, `cinematic-scene-host.js`): 보간 결과를 작업 변수에 쓰고, 프레임 배열·클로저를 개체별 재사용으로 바꿨다. 교전 6마리 프레임당 91.8KB → 65.5KB, 곰 95.2KB → 74.2KB, 컷씬 샘플(곰) 51.1KB → 8.5KB. 1,500~1,800프레임 결정론 비교에서 모든 노드 TRS·팔레트·피해·HP 해시가 전후 비트 단위로 같다(`tests/enemy-frame-reuse.test.js`, `tests/shared-frame-reuse.test.js`).
- 확인: 영향 테스트 285개 파일에서 실패 97건이 수정 전과 같은 이름(새 실패 0). 맵 왕복 누수 검사 4회(`leak-probe.mjs`)에서 지난 방문이 남지 않고 힙이 그대로(평원 184MB, 마을 143MB).
- 남은 큰 몫: Babylon 늦은 바인딩 holder(가중치 채널당 약 280B, 곰 프레임당 48.5KB)와 기본 피격 캡슐 배열. 처리 방향은 이번 배포 뒤 폰 기록의 GC 간격을 보고 정한다. Babylon을 올릴 때 `enemy-frame-reuse` 시험 필수(PLAYBOOK 4).

## 2026-12-02 · 드랍 외곽선·퀘스트 표시·강화대·물약 선택·동굴 공격 (Opus, S23 검수 5건)

- 동굴에서 휘두를 때마다 막히던 것: 칼끝 접촉의 대체 판정이 동굴 암벽(`cave-s01-solid-cliff-base`)의 그리기 상자를 발판으로 써서 걷는 바닥 전체가 '돌'이었다. 암벽(chipOnly)과 3.5m보다 넓은 상자는 대체 판정에서 뺀다(`destruction.js`). 마녀의 동굴 빈 바닥 147곳×8방향 휘두르기: 돌 503회 → 9회(부술 수 있는 벽 앞에서만).
- 드랍 장비의 등급색이 안쪽까지 칠해지던 것: 외곽 껍질이 장비 뒤·구멍으로 비쳤다. 장비가 스텐실을 쓰고 껍질은 바깥에만 그린다(펫과 같은 바깥 외곽선 재질, 양면 장비). 셰이더 수 1 → 1.
- 처음 시작하면 퀘스트가 안 보이던 것: 심부름 쪽이 사라질 때 본 퀘스트 쪽이 숨김 상태로 남았다(`quest-pages.js`).
- 단련대가 2D로 떨어지던 것: 모루·망치와 갑옷 3종을 모두 기다리다 90프레임 창을 넘겼다. 갑옷은 그 장비를 단련할 때만 받고, 3D가 그려지기 전에는 타격 링을 최대 4.5초 멈춰 둔다(`prop-models.js`, `town-shop.js`).
- 물약 길게 누르기는 모달 대신 버튼 아래 아이콘 줄로 고른다(상태창 장비 선택과 같은 방식, 게임은 멈추지 않음, `potion-hud.js`).

## 2026-12-02 · 셰이더 미리 준비의 반복 생성 제거 (Opus, 0038)

- 적응 5단계의 '그림자 없는 변형' 준비가 보관을 거절당하거나 시간 안에 컴파일을 못 마친 프로그램을 버렸다가 2초 뒤 다시 만들었다. 0038·0038b Chrome 4배 감속 4회 모두에서 전사 프로그램이 이렇게 반복됐다(개당 90~220ms 프레임). 이제 그런 프로그램은 최근 160개 보관 목록에 남긴다(`prepared-effect-lifetime.js` `keepPreparedEffect`, `adaptive-shadow-warmup.js`). Node에서 재시도 때 새로 만드는 수 5→0, 1→0.
- 교관의 셰이더 준비는 실제로 그리는 변형만 만든다(인스턴스 변형 제외, `seated-instructor.js`). 0038에서 몸·의자를 두 벌씩 만들어 덮개가 2.3초 늘었다.
- main.js 조각을 실행하는 테스트 16개의 하네스를 현재 main.js에 맞췄다(통과 41→105). 늑대 보스·PC 120FPS 단언은 해당 커밋의 의도대로, 마을 지형 해시는 e2efa4c(인자를 상수로 뺀 것)로 갱신했다.

## 2026-12-02 · 보스 클리어 연출과 보상 모아 보여주기 (Fable, 사용자 지시)

- 비탄의 마녀를 잡고 결말이 끝나면 화면 가운데에 `BOSS CLEAR`·보스 이름이 뜨고, 그 아래 획득 보상이 가방 칸 모양으로 하나씩 나온다(경험치·골드는 숫자가 올라감). 5.6초, 5개 언어. `reward-hud.js showBoss`, `reward-celebration.js`, `reward-fx.css`.
- 보상이 흩어져 있던 것을 모았다: 퀘스트 보상(M08: 300 G, 경험치 300)은 알림 한 줄 대신 배너로 가고, 마녀 최종 처치의 드롭(룬 조각 확정, 주술사의 의식검 36%)은 제단 바닥에 떨어지는 대신 가방에 바로 들어가 같은 배너에 나온다(`town-treasure.js`: 필드 드롭 한도에 찼을 때 쓰던 경로). 레벨업 배너는 그 뒤에 뜬다. 1단계(성녀) 처치 드롭과 처치 경험치는 그대로다.
- 효과음은 붙이지 않았다(`reward-cues.js 'boss:clear':null`; 승인된 음원이 없다).
- 확인: 미리보기에서 1280×720, 844×390 화면으로 모양 확인, 실제 M08 클리어 한 번(가방 룬 조각 1→2, 의식검 0→1, 알림 줄·토스트 없음). 배너가 끝난 뒤 실행 중 애니메이션 0, `will-change` 요소 0, 두 요소 모두 `hidden`. PC 시험 `v03-reward-celebration` 10개 중 9 통과(실패 1개 "town services hand a level-up"은 수정 전 파일로도 같은 결과), `v03-i18n` 8, `treasure-loot` 3, `v03-pickup-notice` 8 통과. 미확인: 폰 실기, 처음 클리어하는 기록에서 경험치 칸(시험용 기록은 이미 정산된 퀘스트라 경험치 0).

## 2026-12-02 · 엘레나 컷씬: 첫 만남·변신·처치·결말 (Fable, 사용자 지시 5건 + 결말 구도)

- 변신에 분홍 막대 팔이 나오던 원인: 마녀 모델을 전투가 붙은 뒤에야 받기 시작해, 준비 전에 1단계가 끝나면 임시 팔(`createReachingArms`)이 대신 나왔다. 미리보기에서 두 경우를 찍어 재현. 이제 M08 단계로 동굴에 있으면 바로 준비를 요청하고(`preloadMourning`), 임시 팔은 만들지 않는다(준비 전이면 팔 없이 섬광). 변신 뒤에는 정면에서 몸 상자 전체가 띠 안에 들어오는 거리로 잡는다(전: 몸 안쪽에서 시작, 7초 뒤에도 다리가 잘림).
- 처치 컷: 등 뒤로 도는 회전(2.4~5rad)을 없애고 정면을 가로질러 플레이어가 볼 때 왼쪽 0.55rad, 눈높이 0.5m에서 올려다보며 끝난다. 첫 만남은 확대·축소 대신 말하는 사람 상반신 컷으로 전환한다.
- 결말 대화: 기준선을 카메라가 아니라 전사→엘레나로 바꾸고, 암전 중 엘레나를 그 선에 가로로 눕히고 전사를 앞에 세운다(막히면 그대로). 엘레나 손은 3번째 대사에 올라가고 4번째에 위로 뻗는다(`elena-fall-pose.js`; 원본 클립이 `scene.animate()`에서 써지므로 그 뒤에 덮는다). 구도 14개를 실제 화면에서 다시 잡았다(눈높이 위주, 마지막은 제단 방향).
- 수의는 비비앙 옆(균열 가장자리)에서 작게 나와 바깥으로 돌아 놓인다(전: 균열 중앙에서 직선 → 비비앙 통과). 사라질 때는 비비앙·수의·엘레나 모두 균열 중앙 높이로 끝까지 빨려 들어간다(전: 발밑 기준으로 줄고 12%만 이동).
- 확인: 미리보기 서버 실제 장면을 첫 만남 12장, 변신 19장, 처치~결말 47장으로 찍어 봄. 컷 종료 뒤 `onAfterAnimationsObservable` 관찰자 2개(게임 것만), 수의·비비앙 메시 0. PC 시험 `v03-elena-fight` 11, `v03-elena-ending-camera` 5, `v03-elena-limbs` 6, `v03-elena-chapter-magic` 4, `elena-two-phase` 12 통과. 미측정: 마녀 모델을 동굴 진입 때 올리면서 달라지는 텍스처 메모리 시점(총량은 같고 시점만 앞당겨짐), 폰 화면. `createReachingArms`는 이제 게임에서 쓰지 않는다(삭제 후보).

## 2026-12-02 · 마부가 튕겨 나가고, 눕고, 일어서는 연출 (Fable)

- (14:10 보완) 실제 게임 화면에서 일어서기를 찍어 보니 0.3~0.7초에 판자처럼 일어서고, 앉았다가 무릎을 세우는 사이에 한 번 섰다가 주저앉았다. 원인: 자세 여러 개를 비율로 겹치면 부모 관절의 회전을 자식이 다시 받아 두 번 꺾인다. 한 번에 한 자세만 쓰고 방향을 자세 안에서 섞도록 바꿨다(`createRisePoses`, `createClipFade`). 한쪽 무릎 세우기는 쪼그려 앉기로 교체. 계산: 프레임당 최대 이동 22.4cm → 5.3cm, 엉덩이 높이 0.26 → 0.74 → 0.94m로 내려가지 않는다. 미리보기 서버(개발 빌드)의 실제 장면에서 0.2초 간격 22장으로 확인.
- 일어설 때 마차 진행 방향으로 돌아 일어난 뒤 끝에서 143도 튀던 것을 고쳤다(일어서는 기준 방향을 발이 놓인 쪽으로). 착지 때 앉은 자세는 한 프레임이 아니라 0.3초에 걸쳐 풀린다(손가락 19cm·망토 11~13cm 튐 제거).
- 눕는 자세를 마부 모델에 맞췄다(오른발 7~11cm 묻힘, 양손 6~9cm 뜸 → 없음). 땅 접지는 관절 13곳 중 가장 낮은 곳 기준으로 바꿔 일어서는 도중 최대 18cm 묻히던 것을 없앴다.
- 공중에서 팔다리가 휘둘리고, 착지 충격에 한 번 들썩이며, 앉아서 머리를 짚었다가 한쪽 무릎을 세우고 일어선다(2.4초 → 3.75초).
- 확인: 모델을 게임 밖에서 풀어 같은 수치로 60프레임 재현(파이썬), 그리고 `story.js`의 해당 구간을 그대로 뽑아 수학 대역으로 실행. 착지 뒤 관절 이동 최대 8.1cm/프레임, 일어서는 동안 4.4cm/프레임, 끝 방향 24.1° = 배치 방향. 저장소 시험은 Opus의 할당 커밋(fdc084c) 위로 옮긴 뒤 PC에서 관련 18개 파일을 실행했다. 15개 파일 139건 통과, 3개 파일(forest-camps·combat-alloc-reuse·shell)의 6건은 시험용 복사본에 넣지 않은 모델·HTML 파일이 없어서 실패했다(디스크 여유 84MB). 게임 화면은 미확인.

## 2026-12-02 · 매 프레임 할당 줄이기 (Opus, 서브에이전트 3개)

- 할당 보고서(119곳)의 재사용 가능 항목을 main.js와 src/v03 30개 파일에서 고쳤다. 게임 동작은 그대로다. 이전 코드와 같은 입력으로 비교한 검사(적 6마리 × 1,500프레임, 전투 기록 7,360건, 두뇌 12만 단계 등)가 모두 일치했다.
- 줄어든 양(Node 측정): 피격 캡슐 호출당 1,241B → 0B, 적 두뇌 88~131B → 0~2B, 마을 이야기 갱신 1,811B → 860B, 체력바 9개 2,160B → 749B, 등장인물 6명 1,689B → 686B, main.js 이동·교전 프레임당 약 1.1~1.2KB(추정).
- 오전 마부석 커밋 뒤 깨졌던 이야기 테스트를 고쳤다. 여관 간판이 가짜 장면에서 멈추던 문제와, 마차 파일 이름·마부 높이 기대값이다. 관련 142개 파일 기준으로 새 실패는 0건이다. 맵 왕복 누수 검사(leak-probe 4왕복, 기본·v03)에서 지난 방문 객체가 남지 않았다.
- 남은 큰 할당: CharacterAnimator.update(적 1마리 호출당 7.5~9KB), 교전 적 BossEncounter.update(프레임당 약 22KB), 공용 src/*.js 미조사분.

## 2026-12-02 · 인물·소품 모델 적용과 마부석 (Opus)

- 사용자가 준 Tripo·Meshy 모델 12개를 넣었다. 모두 색상 한 장 KTX2와 Meshopt를 쓰고, 카툰 칠(PBR 끔)과 모델별 외곽선을 적용했다. 할리안 갑옷(18,778면)과 요아힘 수의(18,922면)는 3,190면과 5,000면으로 줄였다. 여관 간판은 원본 2K를 그대로 썼다(GPU 약 5.6MB). 목록은 ASSETS.md에 있다.
- 숲 증거(할리안의 검·갑옷)와 결말 수의는 블록 대신 모델을 쓴다. 불러오기에 실패하면 블록으로 돌아간다. 단련 화면의 모루·망치·갑옷 3종은 대장장이 상점을 열 때 불러와 닫을 때 해제한다. 여관 간판은 마을 출연진과 함께 생기고 함께 해제된다.
- 마부·할리안·견습 엘레나는 각자 자기 모델을 쓴다(`cast-direct.js`). 걷기·시선·포즈·거리 등급은 기존 등장인물과 같다. 오프닝 마차에 마부석·발판(84면, 마차 아틀라스 그대로)을 붙이고, 마부를 `Sit_Ride` 자세로 앉혔다. 마차가 넘어질 때는 앉은 자세에서 바로 튕겨 나간다. 이야기 포즈에 필요한 뼈대 17개가 마부 리그에 모두 있다.
- 메모리: 소품·대장간·간판·마부를 각각 4회 만들고 지워도 메시·재질·텍스처·지오메트리·노드·장면 해제 관찰자 수가 그대로였다. 힙 스냅숏에서 첫 회차 객체는 모두 수거됐다(Node, NullEngine). 화면·FPS는 미확인.

## 2026-12-02 · M08 결말 연출과 대평원 낙엽 준비

- 쓰러진 엘레나의 부탁, 비비앙의 첫 발소리, 흰 천에 싸인 요아힘, 빈 제단으로 구도를 잇는다. 결말의 11줄은 레터박스 자막으로 읽는다. 화면 버튼 또는 Esc로 끝까지 건너뛸 수 있다.
- 결말 동안 제단 위 전리품 표시와 획득을 보류하고 조작이 돌아오면 같은 위치에 다시 표시한다. 요아힘을 감싼 천에는 머리·어깨·다리의 윤곽과 주름을 넣었다.
- 대평원 도착 처리가 낙엽의 첫 셰이더 준비 완료를 함께 기다린다.

## 2026-12-02 · 플레이 중 셰이더 다시 만들기 줄이기 (폰 기록 2026-12-01 15:39, 15분)

- 준비한 셰이더를 붙잡는 칸이 기록 처음부터 128개로 가득 차 540번 거절됐다. 거절된 프로그램은 보관되지 않아 대평원에 올 때마다 우두머리 늑대 몸체를 다시 만들었고(25~141ms), 방어전 고블린 무기(82ms)와 그림자 끄기 예비 준비(100~137ms, 준비한 것도 버려짐)가 플레이 중에 멈췄다. 칸 128 → 256, 주인 없이 남기는 수 96 → 160(`prepared-effect-lifetime.js`).
- 양아버지(앉은 교관)·의자·검과 두 외곽선 프로그램을 `settled` 전에 준비해 마을 도착 덮개 뒤에서 만든다. 기록에서는 덮개가 걷힌 뒤 4개를 만들며 368ms 한 프레임이 걸렸다.
- 대평원 낙엽 묶음은 지도 구성 때 숨긴 채 프로그램까지 준비한다(첫 바람에 58ms, 두 번의 도착). 퀘스트 표식은 도착할 때마다 현재 변형을 다시 읽어 덮개 뒤에서 준비한다(마을 도착 48ms).
- 남은 것: 프레임 가드 5→6단계(그림자 끄기) 전환 프레임 331·334ms, 교전 중 프레임 작업 12 → 19~21ms(물체 고르기 2.4 → 4.6~5.9ms). 아스트라 측정 요청.

## 2026-12-01 · 엘레나의 마법과 비비앙

- 성녀의 데스레이 기본 피해는 120, 마녀의 데스레이는 125입니다. 마녀는 예고한 정면에 0.48초 간격으로 최대 8발을 발사합니다. 기본 HP 210인 10레벨 전사가 방어력 15일 때 정면 적중 피해는 각각 105와 110입니다.
- 성녀의 독구름은 반경 2.5m에서 6초, 마녀의 독구름은 반경 3.5m에서 10초 지속됩니다. 매초 그 안에 있는 대상을 확인합니다. 손아귀는 예고 시점의 자리를 고정합니다. 회피하거나 범위를 벗어날 수 있고, 붙잡히면 0.64초에 걸쳐 가라앉으며 즉사합니다.
- 마녀는 HP가 절반 이하가 된 뒤 첫 시전 기회에 망자의 부름을 사용합니다. 살아난 좀비는 최대 두 마리로, 동굴의 기존 모델과 AI를 공유합니다. 소환수는 보상을 주지 않고 전투가 끝나면 해제됩니다.
- 마법의 추가 표시물은 종류별로 메시 하나씩 사용합니다. 데스레이 42, 독안개 768, 손 17개 합계 2,272, 소환진 320삼각형입니다. 시전 전 공유 예산에서 준비하고 맵·전투 종료 때 잔류 효과와 포박을 해제합니다.
- 결말의 비비앙은 165cm, 실제 골격 66개, 표면 46,464삼각형입니다. NPC 설정에 맞춰 외곽선 0.4px, 내부선 강도 0.25, 밝기 1.2를 적용합니다. 몸체와 외곽선은 골격을 공유합니다. 비탄의 마녀의 기본 외곽선을 0.25px로 조정합니다.
- 비비앙의 20개 원본 클립 중 장면에 쓰는 3개를 Meshopt GLB에 담았습니다. 2K UASTC 아틀라스는 12개 밉으로 약 5.33MiB GPU 추정치입니다. 이전 임시 모델에는 색상 텍스처가 없었습니다. M08 동굴 방문에서 준비하며, 개발 엔진 왕복 검사에서 이 캐릭터의 메시·골격·애니메이션 그룹 잔존은 0개였습니다. 실기기 프레임 비용은 미측정입니다.

## 2026-12-01 · 성장과 전투

- 1레벨 최대 체력은 120이며 이후 레벨마다 10씩 증가합니다. 레벨별 요구 경험치를 3배로 조정하고 기존 저장의 레벨과 레벨 내 진행률을 유지합니다.
- 체력 바로 밑의 금색 선은 스태미너, 그 아래 같은 길이의 보라색 막대는 다음 레벨까지의 경험치입니다.
- 검기 2단계부터 전기 줄기가 생기고 3~5단계에서 이중 전류, 갈라지는 번개, 밝은 잔광이 차례로 더해집니다.
- 전사는 일반 점프에서 검을 든 팔을 바깥으로 열고, 오른쪽 엉덩이 뒤로 손을 내려 검끝이 뒤쪽 아래를 향합니다.
- 고블린·궁수·전사·주술사·홉고블린의 몸집이 15% 커지고 기본 최대 체력과 공격력이 각각 300, 50 증가합니다. 제프리 방어전은 이 기본값에 기존 단계별 배율을 적용합니다.

## 2026-12-01 · 숲길 안내, 대화와 장비 단련

- 말을 타고 숲길을 달릴 때 빛무리는 옆을 보더라도 진행 방향 앞에 머물고, 큰 퀘스트 창은 위·아래로 피해 갑니다.
- 숲에서 마녀의 동굴 입구에 접근하면 고위험 확인창이 뜹니다. 동굴에서 숲으로 나올 때는 자동 이동하며, 3초 이내의 복귀만 재확인합니다.
- 마녀의 동굴 암벽은 맞은 자리에서 작은 돌조각만 튑니다. 예전 저장에서 부쉈던 외벽도 본래 형태와 가림 판정으로 돌아옵니다. 지름길의 금 간 벽은 작은 돌무더기로 갈라져 통로가 열립니다.
- 비탄의 마녀 엘레나의 이름이 나오는 변신 장면은 그녀의 정면에서 왼쪽으로 28도, 발밑에서 약 0.95m 높이에서 올려다봅니다.
- 대화 중 주인공 초상의 위치를 화면 높이의 3%(8~20px) 내렸습니다.
- 빛의 사슬은 첫 입력에 적과 연결됩니다. 연결 후 짧게 누를 때마다 무게 비율에 따라 양쪽이 가까워지고, 길게 누르면 사슬을 놓습니다. 지형에 건 사슬은 짧게 놓거나 길게 다시 조준합니다.
- 상태창에서 장비칸에 마우스를 올리거나 터치해 능력치와 내구도를 볼 수 있습니다. 클릭 또는 길게 터치하면 같은 부위의 상위 세 장비가 안쪽에 나타납니다. 후보 설명 하단의 착용 버튼으로 교체합니다.
- 상태창은 도보·승마 모두 머리부터 허벅지 위까지 보이는 구도로 엽니다. 첫 표시에는 캐릭터를 그리는 데 필요한 재질만 확인합니다.
- 단련대에서 실제 검·방패, 주인공의 양팔, 입체 갑옷과 외곽선을 표시합니다. 가방과 단련대에서 장비별 20회 판정 기록을 확인할 수 있습니다.

## 2026-12-01 · 쓰러진 나무의 재타격

- 대장장이의 장비 제련은 대화창에서 장비 제작·장비 강화·대화 종료를 차례로 보여 줍니다. 상점의 제련 버튼도 같은 대화창을 엽니다.
- 쓰러진 나무를 다시 치면 밑동 복제품으로 바꾸던 동작을 수정했습니다. 쓰러져 있던 줄기와 잎이 붙은 가지가 원래 크기로 갈라져 통로가 열립니다. 기존 저장의 부서진 나무에도 반영됩니다.

## 2026-12-01 · 부분 붕괴, 점프 자세와 방어전

- 일반 점프 때 검을 든 팔을 어깨·팔꿈치·손목에서 차례로 낮추고, 아래로 뻗은 발을 골반 쪽으로 모읍니다. 양아버지 모델은 마을 주민과 같은 외곽선을 씁니다.
- 민가와 망루는 타격한 부분부터 무너지고, 아래쪽 지지부 60%가 무너지면 전체가 붕괴합니다. 떨어지는 벽과 나무는 사람과 몬스터에게 피해를 줍니다. 쓰러진 나무를 다시 치면 통로가 열립니다. 무너진 지붕·벽의 통행 판정은 실제 조각 형태를 따릅니다.
- 건물 충돌 먼지는 4.65초간 퍼집니다. 가까운 잔해에 그림자를 드리우며, 터치에서는 잔해 그림자를 최대 24메시까지 그립니다.
- 제프리 방어전은 감시탑 바깥에 소환·집결합니다. 모든 몬스터의 체력바는 사망 모델과 함께 흐려집니다. PC 퀘스트 패널은 마우스 좌우 드래그를 지원하며, 대장장이 상점의 장비 제련에서 제작과 강화를 선택합니다.
- 체력 막대를 넓히고 PC 이동 안내 문구를 걷었습니다. 하단 조작 키는 연하게, 물약 슬롯은 조금 더 선명하게 표시합니다.

## 2026-12-01 · 대화와 근접 시점, 붕괴 먼지

- 기본 최소 배율 1.3배, 도보 근접 한계에서 1인칭 진입, 승마 근접 확대는 기수 머리에 맞춤. 기존 사용자 지정 배율은 유지합니다.
- 양아버지의 무릎 위에 오른손을 펴고, 대화 중 시선과 고개가 주인공을 향하며 의자에는 검집에 든 요아힘의 검을 더했습니다.
- 퀘스트·선택 의뢰 대화를 마치면 놀이로 복귀합니다. 주인공 원화와 대화창 비율을 조정하고 스킬 배분을 설명 스크롤 밖에 배치했습니다.
- 드롭 방패는 세워 표시합니다. 대평원의 검갈색 이정표 패널을 제거하고 첫 승마의 키 안내를 정정했습니다.
- 건물의 벽과 지붕이 닿을 때 모델 크기를 기준으로 흙먼지가 퍼져 2.15초에 걸쳐 사라집니다.

## 2026-12-01 · 우두머리 송곳니검

일반 늑대 송곳니 검을 기준으로 우두머리 송곳니검의 검신을 1.5배 키웠습니다. 손잡이와 가드는 같은 크기이며, 장착·바닥 전리품·대장간 작업대에서 같은 비율로 보입니다.

## 2026-12-01 · 1인칭 전투, 검기 밀치기, 건물 붕괴

1인칭에서도 HP·스태미너가 보입니다. 눈높이와 근접 시야, 검을 휘두르는 손과 방패의 방어·반동을 조정했습니다. 검기 이펙트가 맞은 표면에 나타나고, 일반 강공격 검기에 밀린 몬스터가 나무나 바위에 강하게 부딪히면 기물이 부서집니다. 건물의 벽과 지붕이 시차를 두고 떨어지며 지면에서 흙먼지가 일어납니다.

## 2026-12-01 · 낱개 전리품, 검기 공격 방향, 파괴 잔해 외곽선

몬스터와 상자에서 나온 아이템은 낱개로 여러 방향에 떨어집니다. 검기를 쓸 때 전사는 사거리 안에서 가장 가까운 적에게 몸을 돌려 공격합니다. 부서진 바위·건물·나무 등 파편에는 주변 풍경과 같은 색의 외곽선이 표시됩니다.

## 2026-12-01 · 상자 보상 무기의 등급별 외곽선

상자에서 떨어진 무기의 윤곽은 무기의 기본 공격력에 따라 은회색(5 이하), 초록색(6~9), 파란색(10~13), 붉은색(14~15), 금색(16 이상)으로 표시됩니다. 인물과 무기가 같은 장면에 있을 때도 이 색이 유지됩니다.

## 2026-12-01 · 원본 모델 잔해와 기물 일괄 복원

일반 기물도 원본 모델의 표면과 텍스처 좌표를 유지한 조각으로 무너집니다. 주변 잔해는 새 기물을 부수거나 카메라를 돌려도 남고, 멀리 갔다 돌아오면 저장된 기물 ID로 다시 표시합니다. 설정 → **환경 오브젝트**에서 파괴 허용을 끄면 공격과 충돌로 새 기물이 부서지지 않습니다. 기본은 켜짐이며 선택은 다음 실행에도 유지됩니다. 플레이 중 같은 메뉴의 **파괴된 기물 일괄 복원**을 누르고 확인하면 현재 슬롯의 모든 지역에서 원래 기물과 충돌이 돌아옵니다. 개봉한 상자의 보상과 퀘스트 진행 기록은 유지됩니다.

## 2026-12-01 · 네 지역의 기물 파괴

마을·대평원·마물의 숲·마녀의 동굴의 배치물을 근접 공격, 검기, 별빛 강타로 부술 수 있습니다. 풀과 덤불은 한 번의 평타로 쓰러집니다. 일반 민가는 평타 여덟 번 또는 강공격 세 번에 무너집니다. 파괴 상태는 저장 슬롯에 남습니다. 새로 열린 길의 잔해는 이동을 막지 않으며 상자 보상과 의뢰 상호작용은 원래 위치에서 이용할 수 있습니다.

## 2026-12-01 · 상태창 아이콘

상단 상태 버튼은 머리와 어깨를 잇는 하나의 외곽선으로 표시합니다. 선 굵기와 금빛은 옆 가방 아이콘의 버튼 상태별 색을 따릅니다.

## 2026-12-01 · 낮은 기물에 대한 평타 판정

지상에서 평타를 휘두르면 칼날 아래에 있거나 이동 충돌면 안쪽에 그려진 지정 기물에도 가까운 정면에서 적중합니다. 앞에 다른 장애물이 있으면 그 너머의 기물에는 피해가 들어가지 않습니다.

## 2026-12-01 · 검기 적중, 기물 파괴와 사슬 유지

검기는 첫 장애물에서 멈춘다. 지정 기물은 일반 검기 한 발에 피해 2, 일반 강공격 검기 세 발에 각각 피해 3을 받는다. 별빛 강타는 착탄 범위 안에서 다른 벽이 가로막지 않은 지정 기물을 한 번에 부순다. 검기가 적을 베면 접촉점에 칼자국과 섬광이 나타나고, 첫 적중에는 짧은 정지와 카메라 반동이 붙는다. 움직임 줄이기를 켜면 반동을 끈다.

빛의 사슬은 걸린 뒤 F나 사슬 버튼을 짧게 다시 눌러 푼다. 길게 조준해 놓으면 새 사슬을 던진다. 일반 적 한 마리는 계속 속박할 수 있고, 보스는 짧은 속박 뒤에 다시 행동한다. 엘레나는 속박에 면역이다. 한 번 던질 때 스태미나 15를 소모하며 유지 비용은 없다. 대화·컷씬·맵 이동·사망·승마 때는 자동으로 놓는다.

## 2026-12-01 · 검기 유도와 대평원 기물 파괴

가까운 적을 유도하는 검기와 빈 공간 정면 발사를 적용했다. 강공격이 바로 앞 기물의 충돌면에 닿으면 피해를 주며 첫 피해에 금빛 균열이 나타난다. 대평원에 파괴 가능한 참나무·돌·바위·울타리·손수레를 지정했다.

## 2026-11-30 · 빛의 사슬과 충돌 표시

왼손 장식, 날아가는 사슬, 적을 감는 세 줄의 고리가 각각 자기 위치에 그려지도록 수정했다. 강공격으로 날아간 적이 부딪힌 자리와 칼이 파괴 가능한 기물에 피해를 준 자리에 짧은 섬광이 나타난다. 마물의 숲 작은 돌은 바로 앞에서 정면으로 강공격을 해도 깨진다.

## 2026-11-30 · 리소스 목록 로딩 복구

리소스 목록 요청이 일시적으로 끊기거나 HTTP 502·503·504를 받으면 자동으로 최대 세 번 더 요청한다. 맵 이동을 취소하면 해당 이동의 재시도 대기도 끝난다. 갤럭시 0.3 셸 자체의 해시 모듈도 기존 게임 프레임과 같은 재시도 보호를 받는다.

## 2026-11-30 · 승마 중 상태창 전신

승마 중에도 상태창에는 현재 장비를 착용한 전사의 전신이 서 있는 자세로 표시된다. 탭을 닫으면 원래 승마 자세로 이어진다.

## 2026-11-30 · 파괴 가능한 지형과 전투 조작

- 강한 타격을 받은 몬스터는 몸무게에 따라 날아가며, 벽·기물·다른 몬스터와의 첫 충돌에서 멈춘다. 다른 몬스터는 밀리고, 파괴 가능한 기물은 충돌 속도에 따라 피해를 받는다.
- 마을의 지정 민가 한 채와 참나무, 마물의 숲의 작은 돌과 큰 바위, 마녀의 동굴의 갈림길 벽을 파괴할 수 있다. 원래 모델 조각으로 잔해를 만들고, 플레이어 충돌과 몬스터 길찾기에 열린 통로와 남은 잔해를 반영한다. 파괴 결과는 저장 슬롯마다 기억한다.
- 전사는 달리면서 빛의 사슬을 조준하고 던진다. 조준선은 머리 위로 옮겼으며 투사선도 같은 지점을 지난다. 사슬 장비에는 전용 그림을 사용한다. 늑대에게 제압당하면 점프 또는 공격을 반복해서 탈출한다.
- 이단 점프의 추가 상승 높이를 2.2m에서 1.32m로 줄였다. 발이 닿는 바위와 물체 윗면에 서거나 뛰어넘을 수 있다.
- 검기는 공격 입력 순간의 진행 방향을 유지한다. 일반 강공격은 세 타격에 맞춰 세 번 발사한다. 검기 피해 계수는 단계별 60·70·80·90·100%, 너비는 1단계의 최대 1.6배다. 별빛 강타는 고유 연출을 사용한다.
- 상단의 상태 버튼에서 상태·스킬·탈것을, 가방 버튼에서 인벤토리를 연다. 가방의 기본 정렬은 착용 장비, 나머지 장비, 사용 아이템, 재료 순이며 장비는 강화 단계가 높은 것부터 표시한다.
- 첫 화면 준비 중 해시가 붙은 자바스크립트 파일 요청이 일시적으로 실패하면 제한된 횟수만큼 재시도하고, 복구하지 못하면 실패한 파일을 표시한다.

## 2026-11-30 · 빛의 사슬 무게 배분, 전사 점프와 검기

- 움직일 수 있는 두 대상은 거리를 동시에 좁힌다. 전사는 47kg이다. 몸 사이에서 5.5m를 좁힐 때 30kg 늑대는 3.36m, 전사는 2.14m 이동한다. 200kg 홉고블린은 1.05m, 전사는 4.45m 이동한다. 지형 충돌을 적용하며, 벽과 속박 면역 엘레나는 고정점으로 취급한다.
- 1단 점프는 왼쪽 무릎을 들고 오른발 끝으로 지면을 밀어낸다. 두 발이 이륙할 때의 차이는 약 57ms, 착지할 때는 오른발이 약 67ms 앞선다. 1단 최고점 1.1m와 체공 0.7초를 유지한다. 이단 점프는 발동 위치에서 2.2m 더 오르고, 같은 방향으로 계속 이동하면 이단 구간에서 1단의 약 두 배 거리를 간다. 공중회전과 내려찍기 원본 세 클립을 보존했다.
- 검기 1~5단계를 지원한다. 첫 평타와 후속타에서 조준 방향으로 전진하며 검기를 발사한다. 공중 검기의 판정 높이를 검기가 보이는 높이에 맞췄고, 벽 차단, 연타별 중복 피해, 일시정지 뒤 재개와 출하 전사 리그의 팔꿈치 범위를 검사했다.
- 점프 데이터는 발구름과 착지 키 추가로 218,023바이트가 됐다. gzip 9 기준 추가 전송량은 약 6.2KB다. 사슬을 쓴 뒤 네 맵을 여덟 차례 방문한 NullEngine 검사에서 추적한 이전 소유 객체 48개가 모두 회수됐다.

## 2026-11-30 · 빛의 사슬 2차: 보이는 사슬·감기·조준·끌려가기 (사용자, opus/chain-aim, 공개 전)

- 완료: 사슬을 렌더 직전 손의 최종 자세에서 그림(이전: 애니메이션 적용 전에 그려 한 프레임 늦음, 곰에 끌려갈 때 손과 0.68m 어긋남). 속박 내내(던짐·감기·당김·당긴 뒤 0.4초) 왼손↔적 연결, 적 몸에 고리 3줄(조여짐→유지→풀림). 링크 굵기 2.5→3.9px(폰 기본 카메라). 실제 전사 리그 측정: 고블린 2.5m 0.35초→1.25초, 7m 0.68→1.33초, 곰 0.58→0.92초 보임.
- 완료: 짧게=자동 대상(30m), 길게=화면 중앙 조준점(금색=걸 수 있음), 떼면 카메라 중앙 광선으로 적·나무·바위·건물·벽·절벽·땅에 검(`chain-ray.js`). 걸린 점까지 점프 시스템으로 끌려 올라감(길찾기 통과), 누르고 있으면 매달림(최대 4초), 놓으면 낙하·0.6m 넘으면 구르기 낙법. 공중 재발사(쿨다운 없음, 착지 전 3회), 빗나가면 30m 뒤 포물선 낙하·회수. 폰은 버튼 누른 손가락으로 카메라 회전. 조준 중 지상 이동 잠금(옆걸음 동작 없음).
- 비용: 그리기 사슬+고리 최대 2회(쉴 때 0), 첫 사용 새 셰이더 0(시험), 조준 판정 8µs·지형 30m 3µs(VM). 링크·고리 쓰기 프레임당 할당 0(Math.hypot 제거), 비행 중 update 약 2.5KB/프레임은 길찾기 constrain 몫(미정리).
- 미완: 실화면 확인 없음(조준점 위치·고리 모양·매달림 자세·구르기 방향), 맵 왕복 누수 검사(leak-probe) 미실시, 평원 절벽 위로 올라서기 불가(절벽 띠 충돌을 넘지 않음), 매달림 전용 자세 없음(던지기 클립 유지).

## 2026-11-30 · 전사 점프 r14 작업 중(미출하): 한쪽 무릎 자세·두 발 시간차 생성 스크립트

- `scripts/warrior-jump/`: 다리별 고정/자유 혼합(`LegIK`)·발끝 굴림(`ToeRoll`) 추가(기존 클립 재생성 결과 동일, 행렬 차 0), `jump_stagger.py`(게임 높이 곡선 사본·부츠 밑창 스키닝·접지 해법), `jump_clips.py`에 새 `Jump_Start`(14프레임, 왼발 먼저·오른발 f7 까치발 이륙)·`Jump_Air`(왼무릎만 듦)·`Jump_Land`(내린 다리 먼저) 생성기. 아직 굽기·변환·게임 연결 전이며 게임 데이터·코드는 바뀌지 않았다.

## 2026-11-30 · 전사 점프 모션 6종 (사용자, Blender 제작)

- 게임 전사 리그(warrior-v2 867a6286) 그대로 Blender에서 뼈 회전만 키로 만든 `Jump_Start`(0.10초)·`Jump_Air`(0.5초 반복, 무릎 접기)·`Jump_Land`(0.25초)·`Jump_Flip`(0.5초, 앞구르기 공중회전)·`Jump_Plunge`(0.35초)·`Jump_Plunge_Land`(0.3초). 모델 파일은 그대로 두고 키만 따로 싣고 전사 로드 때(0.3, 동적 import) 만들어 점프 자세 층에 넘긴다(`src/v03/warrior-jump-clips.js`, 데이터 194KB·gzip 47KB(193,976 B / 46,988 B), 0.3에서만 동적 로드, 설치 8.5ms·PC VM).
- 검수: 대기 자세 대비 새로 생긴 메시 교차 깊이(정강이끼리·방패·칼·팔 0, 남은 것은 치마 속 사타구니 2~5삼각형과 대기 자세에도 있는 망토-오른다리 겹침), 매 프레임 관절 가동범위 위반 0, 착지 발 지면 관통 0. 타격(플런지·슬램)은 엉덩이→척추→어깨→팔꿈치→손목 순 지연과 오버슈트. 제작 스크립트 `scripts/warrior-jump/`.

## 2026-11-30 · 제프리 방어: 목책 밖에서 오고, 단계마다 감사 후 끊김 (사용자)

- 고블린이 목책 안(z≈46)에서 나오던 것: 등장점을 48m 원으로 당겨 0.3 정문(z 55.7) 안이었다. 0.3의 적 이동 한계(북쪽 출구 길)로 재고 줄은 바깥쪽으로 쌓아 z 58 이상에서 나온다.
- 한 단계를 막고 말을 걸면 감사 대사(`jeffrey-waves-thanks`, 5개 언어)로 끝나고, 다음 단계는 다시 말을 걸 때 시작. 대기 상태는 기록에 남는다(`owed`).

## 2026-11-30 · 타격감 1단계: 칼자국·접촉 섬광 (사용자, 참고 영상)

- 일반 강공격(심판)이 착지하는 순간(클립 1.10초, 별빛 강타 착탄과 같은 시점) 발 앞 0.45m부터 공격 방향으로 2.2m 땅에 빛나는 홈이 열리고 불꽃 14개가 튄다. 흰빛 → 주황 → 검붉은색으로 식고 1.5초에 사라진다. 벽·턱 앞에서 짧아지고, 지형 위가 아니면(다리·공중) 남기지 않는다. 심판 칼끝은 실제로 1.7m 아래로 내려오지 않아(클립 측정) 칼날 궤적 대신 별빛 강타처럼 공격 중심선에 둔다. 별빛 강타에는 홈을 더하지 않는다(균열이 이미 같은 식음 빛을 낸다).
- 적을 벨 때 접촉점에 별 모양 섬광(빛 중심+빛살 8개, 0.08~0.16초)이 몸 위로 보인다. 크기: 연속 타격 0.26 · 일반 0.36 · 반격 0.52 · 강공격 0.64 · 처치 0.80 · 별빛 강타 0.90m. 강공격·별빛 강타·처치는 카메라 흔들림에 화면 기울임 0.8°/1.2°를 더한다(동작 줄이기에서는 없음, 섬광·홈은 그대로). 멈춤(hit stop)은 바꾸지 않았다.
- 비용: 홈은 메시 1개(6칸 고리, 칸당 정점 95·삼각형 76), 섬광은 메시 1개(정점 36, thin instance 8). 그리기 명령은 쉴 때 0, 보일 때 각 1(최대 +2). 셰이더 프로그램 2개는 장면 준비·맵 로딩 덮개 뒤에서 만들고 첫 타격에서 새로 만드는 것 0(시험). 홈 생성 PC 0.04ms·섬광 0.01ms, 매 프레임 0.1µs 미만(Node). 텍스처 없음.
- 수명: 장면 단위. 맵을 떠날 때 비우고(`resetGreatAttackFx`) 장면과 함께 해제. 누수 왕복(`PROBE_MODE=v03,hitmarks`, 2왕복): 떠난 맵 생존 0, 해제 후 힙 평원 123/124MB·마을 102/103MB(기준선 122/124·102/103).

## 2026-11-30 · 비탄의 마녀 엘레나 클리어 연출: 크게 돌며 전신이 무너지는 것을 다 보여 줌, 여운 (사용자)

- 전에는 쓰러지는 5.2초 동작 중 2.2초(0.22rad 회전)만 보이고 덮개가 내려왔다. 이제 동작 전체 5.2초 + 쓰러진 몸 2.4초를 본 뒤 덮개(7.6초). 카메라는 마녀 둘레를 137~286° 돌아(보통 약 283°) 그녀의 왼쪽 앞 낮은 곳(바닥 위 0.8m, 올려다봄)에서 끝나고, 몸 전체(뼈 캡슐+후광)가 레터박스 안에 들게 거리·화각(0.8~1.08)을 맞춘다(`elena-fight.js` `ELENA_FIGHT.ending`). 동굴 바위는 렌더 가드와 같은 시험으로 피하고, 마지막 대사 뒤 1.8초 빈 제단을 보고 조작·M08이 돌아온다.
- 동굴 카메라 가드는 0.3 연출 샷(`cameraFocus`)에서 위로 들어 올리기를 하지 않는다(`exact`, 그래야 아래에서 올려다볼 수 있다). 0.2·일반 플레이는 그대로. 동작 줄이기 설정이면 0.3rad 이하로 천천히, 흔들림 없이. 끝·중단·해제 때 카메라 alpha·beta·거리·대상·화각을 그대로 되돌린다.

## 2026-11-30 · 빛의 사슬 (사용자 요청, 방패 자리 장비)

- 방패 자리에 착용하면 방패 버튼(F)이 사슬 던지기가 된다(막기·밀치기 없음, 방패 모델 숨김, 손에 작은 사슬 고리). 대상 순서: 싸우는 적 → 앞 40°·12m 안 가장 가까운 적 → 나무·바위 → 빗나감. 재사용 3.5초, 스태미나 15.
- 적: 속박(제자리·AI 정지·공격 취소·피해 없음) 1.2초(보스 0.6~0.8초, 엘레나는 속박 없이 플레이어가 끌려감). 무게 비교로 가벼우면 1.6m 앞으로 끌어오고, 무거우면 1.4m까지 끌려가고, 비슷하면 가운데서 만난다. 당긴 뒤 0.4초(보스 0.25초) 더 묶임. 나무·바위: 0.8m 앞까지 낮은 호로 날아감. 모든 이동은 길찾기(`world.navigation`)를 거친다.
- 공용 훅 하나: `BossEncounter.holdExternally`(모든 적 종류가 상속, 0.2에서는 아무도 쓰지 않음). 사슬은 링크 한 개 형상의 thin instance 메시 1개(최대 80개, 링크당 120삼각형, 사용 중에만 그리기 1회) + 손 고리 1개(12링크, 같은 형상·재질). 동굴 시야 마스크 연결, 셰이더는 착용 때 준비. 착용 해제·지역 이동·dispose에서 모두 해제.
- 대장장이 판매 120G, 제작 25G+고철 3+늑대 뼈 2+룬 조각 1. 단련 대상 아님. 그림은 전용 그림이 오기 전까지 구울 사슬 고리 그림에 금빛을 입혀 쓴다(`v03.css`).

## 2026-11-30 · 엘레나 변신 컷: 마녀 자신의 팔다리가 성녀 몸에서 뻗어 나옴 (사용자 제안)

- 비탄의 마녀 모델(44,166면)에서 뼈 가중치로 팔 2종(MidHand.R 1,374면·OuterHand.L 640면)과 앞다리(FrontFoot.R 1,012면)를 복사해 묶은 자세로 굳힌다(원본 메시는 그대로). 8+8+6=22개 thin instance, 컷 중 3드로·22,184면(전 블록 팔 2드로·약 3천 면). 텍스처는 마녀 것을 함께 써서 0MB 추가, 지오메트리 약 87KB.
- 늘이지 않고 팔 방향으로 밀려 나온다. 몸 안에 남은 부분은 기준점 평면에서 잘라 그리지 않는다(어깨 잘린 자리는 몸속). 동굴 시야 가림을 묶음. 외곽선 껍질 없음(잉크선 있는 마녀보다 부드러워 보일 수 있음).
- 셰이더는 동굴 도착 로딩 그림 뒤에서 만들고, 자르기는 마녀 모델이 들어온 뒤 공유 준비 예산의 `mourning-limbs` 단계 26개(VM 총 15~20ms, 단계당 0.1~2.3ms, 가끔 GC 3~5ms). 모델이 늦으면 기존 블록 팔. 블록 팔도 그리는 인스턴스 변형을 미리 만들도록 고침(전에는 컷 첫 프레임에 새 셰이더).

## 2026-11-30 · 점프·이단 점프·공중 동작 (사용자 요청, 임시 자세)

- PC 키 변경: Space = 점프, Shift 짧게(0.2초 안에 떼면) 회피 / 길게 질주. 0.2는 그대로(Space 회피). 터치는 회피 버튼 왼쪽에 작은 점프 버튼, 다른 버튼 위치 그대로. 튜토리얼·팁·조작 안내·버튼 제목을 5개 언어로 Shift로 바꿈.
- 점프 수치(`v03/warrior-jump.js` `JUMP`, 동결): 웅크림 0.06초, 최고 1.1m, 체공 0.7초, 이단 점프 +0.8m(스킬 '이단 점프' 1단계, 몸놀림 칸, 예전 기록은 미습득). 공중 조향은 지면보다 느리게(3.2/s). 장애물은 지금처럼 막고 높이는 지형을 따른다.
- 공중: 베기 1회/점프, 강공격 = 낙하 강타(0.08초 멈춤 → 16m/s 낙하 → 반경 1.6m 범위 타격 36+무기, 착지 이벤트 `plungeLandObservable`), 방패 = 공중 방어(즉시, 밀치기 없음), 회피 불가. 공중 판정은 발 높이 기준(검·방패 모두 들린 높이만큼 내려서 판정).
- 모션: 블렌더 클립(Jump_Start/Air/Land/Flip/Plunge/Plunge_Land)이 오면 같은 애니메이터로 재생, 없을 때는 뼈 회전만 하는 임시 층(허벅지 50°·무릎 76°·무릎 7° 벌림, 팔 30° 벌림, 척추·손목 손대지 않음, 앞구르기는 몸 전체 노드 회전). 사람 관절 범위로 제한(클립의 굽힘을 재고 남은 만큼만: 고관절 굴곡 100°·벌림 25°, 무릎 130°, 어깨 75°, 팔꿈치 125°, 굴곡 방향만), 모든 덮어쓰기는 몇 프레임에 걸쳐 섞이고, 공격·방어가 시작되면 팔은 0.08초 안에 놓아 클립의 휘두름을 건드리지 않는다. 낙하 강타 임시 클립은 심판의 검.
- 비용: 메시 1개·재질 1개(착지 먼지, 장면 단위, 쉬는 동안 그리기 0), 노드 1개(플레이어와 함께 해제). 공중에서만 뼈 계산(약 20노드). 실화면·프레임은 미확인.

## 2026-11-30 · 동굴 PC 기록의 끊김 두 곳 (기록 06-35-46)

- 광폭화 모델 뒤 준비의 복제(47.5ms)가 마지막 텍스처의 KTX 완료 작업 안에서 돌았다(+224.5초 90ms 프레임, 작업 80ms = 4096 BC7 올리기 12ms + 복제). 준비 단계가 있는 복제는 이제 새 작업에서 하고 예산 초과 목록에 `model-clone`으로 남는다(`boss-models.js`, 배우·숲 몬스터 복제도 같음). 복제 자체 47.5ms는 그대로 다른 프레임에 남는다.
- 동굴 도착 직후 `shader:gray-wolf-body`·`zombie-body` 각 4회(8~9ms)·`boss-attack-warning` 2회: 검은 늑대·곰은 덮개 뒤 준비 대상에서 빠져 있었고, 좀비는 덮개 뒤에서 만든 프로그램이 준비용 개체를 지운 다음 프레임에 해제됐다(`keepPrograms` 끔, Node 시험이 프레임을 그리지 않아 놓쳤음). 이제 덮개가 동굴 4종을 가까운 순으로 모두 기다리고(상한 4초 그대로), 준비한 프로그램은 유지, 짐승 모델은 방문 동안 붙잡는다. Node: 플레이 중 빌드 좀비 5·늑대 5·곰 5 → 0.

## 2026-11-30 · 드랍 그림 테두리가 잘리던 것 (사용자, 동굴)

- 아이템 그림은 47개 모두 칸 가장자리 2~3px까지 차 있어서 윤곽선이 칸 밖으로 나갈 자리가 없었다(8개는 네 변 모두). 동굴 아이템(구울 갑옷·매장 걸쇠 등)은 테가 일부만 남았다. 그림 판을 윤곽선 폭+1px만큼 넓히고, 칸 밖 아틀라스는 빈 것으로 읽는다(`drop-looks.js`). 재질·메시 수 그대로.

## 2026-11-30 · 빛무리가 길을 보여 줌, PC 보상 알림은 퀘스트 창 아래 (사용자)

- 빛무리: 길이 화면 앞쪽이면 7.2m 앞서(앞뒤로 0.7m 손짓), 옆·뒤쪽이면 캐릭터 곁 2.6m에서 그 방향에 머문다. 경로에서 3m 벗어나면 0.9초마다 선 자리에서 경로를 다시 잡는다(전에는 빛이 8m 멀어져야 다시 잡아 캐릭터 앞에 붙어 다니는 것처럼 보였다). `GUIDE_LEAD`.
- PC 보상·획득 알림은 왼쪽 아래(물약 칸과 겹침) 대신 퀘스트 창이 끝나는 곳 아래(`--v03-quest-end`를 <html>에도 씀). 터치는 그대로.

## 2026-11-30 · 0.3 주소에 0.2를 쓰지 않음, 제프리가 걸어서 등장 (사용자)

- 0.3 주소는 `release=moonforest-0.2`를 붙이지 않는다(내부 전투 규칙은 그대로 0.2, 진입 파일이 0.3을 정한다). 예전 주소의 표시는 열 때 지운다. 공개본에서 그 주소는 실제로 0.3을 열었다.
- 숲 보고 단계에서 제프리는 카메라 뒤 보이지 않는 곳에서 나타나 자기 자리까지 걸어온다(`NPCS.walkIn`, 직선이 막히면 길찾기 경로, 플레이어는 비켜 지나감). 모델이 선 뒤 예상 시간+6초 안에 못 오면 자리에 놓는다.

## 2026-11-30 · 별빛 강타는 게이지 1/3부터 (사용자)

- 누름 게이지 1/3(1초) 전에 놓으면 일반 강공격, 1/3부터 빛무리가 모이며 별빛 강타. 빛·캐릭터 아래 게이지·슬로우/확대·피해 보너스는 1/3~끝을 0~1로 다시 나눠 쓴다(`starfallGather`). 버튼 고리는 누른 시간 그대로.
- 이전에는 강공격이 시작되는 순간(0.45초)부터 별빛 강타였다. 같은 반충전(150%)은 이제 1.5초가 아니라 2초 누름.

## 2026-11-30 · 강공격 누름 유지, 빛무리 흔들림 줄이기 (사용자)

- 다른 동작 중에 강공격 게이지가 다 차도, 그 동작이 끝나기 전에 손을 떼면 강공격을 버리고 다음 입력을 새로 받는다. 끝날 때까지 누르고 있으면 나간다. 앞에 동작이 없으면 예전처럼 바로 나간다. 0.3만(`heldHeavyOnly`, story.js), 0.2는 그대로.
- 길잡이 빛: 경로에서 벗어나는 폭을 이끌 때 0.14m, 기다릴 때 0.24m로(전에는 한 방향 최대 0.7m), 상하 0.12m(0.36m), 목표가 없을 때 도는 원 1.6m → 0.95m·느리게.

## 2026-11-30 · 드랍 테두리는 아이템 윤곽선, 떠 있는 드랍, 바퀴 다시 자르기 (사용자 2차)

- 드랍: 어두운 칸·바닥 고리를 빼고, 그림은 자기 알파를 따라 10px 등급색 윤곽선을 셰이더로 그린다(재질 1개, 메시 추가 없음). 검·방패는 잉크 껍질을 등급색·2.6px로(`character-outlines.js`가 메시의 `outlineTint`만 읽어 덮어씀 — 그 밖의 모든 외곽선은 기존 잉크색 그대로, 새 셰이더 없음). 약병 등 모델 드랍은 상자 드랍처럼 등급색 마을 잉크.
- 착지한 드랍은 떠오른다(그림 0.2m, 모델 0.42m, ±0.07m 흔들림, 모델은 천천히 돈다). 공개본 화면에서 5px은 실선이 안 보여 10px로.
- 마차 바퀴: 처음 자를 때 경계 상자로 골라 테가 빠지고 바닥 밑 받침들이 같이 돌아 마차 바닥을 뚫었다. 꼭짓점이 바퀴 원 안(옆면) 또는 축선 0.13m 안(축)인 조각만 고른다: 테·바퀴살·허브·축 1,408면, 몸체 3,109면. 회전은 월드 기준 반지름(m)으로.

## 2026-11-30 · 드랍 그림·등급 테두리, 마차 바퀴, 말 발걸음 (사용자)

- 드랍 그림 카드가 검은 네모였다: 조명을 끈 재질의 발광색이 검정이었고 알파를 그림에서 읽지 않았다. 발광 흰색·그림 알파로 고치고, 카드 뒤에 어두운 칸 + 등급색 테두리. 모든 드랍(검·방패·물약 포함) 바닥에 등급색 고리가 숨 쉬듯 커졌다 작아진다(정상 블렌딩: 더하기 블렌딩은 밝은 길에서 하얗게 바랬다, 공개본 화면에서 비교). 물약·강장제는 예전 약병 모델로 되돌렸다.
- 등급(`itemTier`): 검은 공격력, 방패·갑옷은 방어력, 나머지는 판매가로 1~5. 색은 0.2 `loot-rarity.js` 그대로. 상자에서 날아갈 때의 궤적 색도 이 등급을 쓴다. 추가 비용: 재질 2개, 등급별 형상(최대 5+5), 드랍당 메시 1~2개. 4회 만들고 지우기 뒤 개수 불변(테스트).
- 오프닝 마차: 한 덩어리 몸체에서 바퀴(앞·뒤 축)를 불러올 때 잘라 내 굴러간 거리/반지름만큼 돌린다. 마차는 0.85m/s로 가다 늑대가 덮칠 때(12.2초) 멈춘다(전에는 14m를 달리다 말이 놀라 뛰는 동안 1.2m 더 미끄러졌다).
- 말 발걸음: 클립의 발굽이 땅에 닿아 있는 동안의 속도를 재어(걷기 0.70m/s, 질주 5.9m/s) 재생 속도 = 이동 속도/그 값(`horse-gait.js`). 오프닝·탈 때·부를 때 모두. 걷기는 2.4배, 질주는 0.45~2.6배 밖에서는 조금 미끄러진다.

## 2026-11-30 · 여관 주인은 여자, 첫 만남은 바로 퀘스트 대화 (사용자)

- 여관 주인은 초상·모델이 여자(농부 원화)인데 대사가 남자로 불렀다. 제프리·주인공의 '아저씨' → '아주머니', 영어 he → she, 일본어 おじさん·わし → おばさん·あたし(말투도), 중국어 大叔·老板 → 大婶·老板娘, 베트남어 chú → cô.
- 상점 NPC를 처음 만날 때 기다리는 퀘스트 대사가 있으면 재회 인사 뒤 메뉴 없이 같은 창에서 바로 이어진다(여관 M01). 끝나면 메뉴로, 다음 항목(숙박)이 골라져 있다.

## 2026-11-30 · 로딩 용량과 마차 연출

시작·재시작 화면에서 다운로드한 용량과 처리가 끝난 모델 입력 용량을 각각 MB로 표시한다. 화면 준비는 기존 작업 수로 표시한다. 마차 연출 중에는 피해 표시를 숨기고 타이틀 시연의 전투 표시를 단계 초기화 때 비운다. 0.3 주소에 `?perf=record`를 붙이면 첫 활성 프레임부터 성능 기록을 시작한다.

## 2026-11-30 · 숲 첫 교전·별빛 강타·화면 갱신 최적화 후보

- 숲 준비용 궁수가 해제된 뒤에도 몸체·활의 불투명 인스턴스 프로그램을 그 맵의 원본 모델이 보관한다. 마을 펫은 몸체와 외곽선 준비가 끝난 뒤 표시한다.
- 별빛 강타는 만료된 균열의 그리기 범위만 변경한다. 피해 숫자·카메라·퀘스트 표식과 로딩 배경의 반복 작업을 줄였다. 0.3 빌드는 원본 활·궁수를 무손실로 포장해 두 파일의 합계를 102,280바이트 줄인다.

## 2026-11-30 · 엘레나 등장·변신·비비앙 컷 (사용자 검수 6·7)

- 등장: 대사 줄마다 카메라가 엘레나 얼굴 → 어깨 너머 → 마지막 줄 가까이로 끊어 간다(대화 `onLine`). 변신: 화면 위아래 띠, 땅에서 솟는 손·팔 22개(thin instance 2드로), 흰·보라 섬광 2회, 크레인 올림, 이름 자막. 비비앙: 균열이 열리고(가산 메시 1개) 비비앙이 걸어 나와 시신을 들고 들어간 뒤 균열이 안으로 꺼지며 흰 섬광.
- 효과는 동굴 로딩 때 만들고 셰이더를 준비한다(`elenaFight.prepare`, M08을 끝내기 전에만). 전투가 끝나거나 맵을 떠나면 해제. 만들고 지우기 4회 뒤 메시·재질·지오메트리 수 불변(테스트).
- 카메라 컷 동안 회전 반경·각도 제한을 풀고 끝나면 되돌린다. 1페이즈 뒤 모습 교체는 손·팔이 먼저 보이도록 1.25초 → 2.2초(`transformDelay`, 0.2는 그대로).
- 제프리: 정문 서쪽 목탑 뒤(-4.3,53.2)는 들어오는 카메라에서 탑 기둥에 가려 보이지 않았다(내장 브라우저 확인). 같은 탑의 길 쪽(-2.6,55)으로, 들어오는 쪽을 보게.
- 바닥 안티타일링(`?antitile=1`)은 효과가 작아 적용하지 않는다(기본 꺼짐 유지, CLAUDE.md 꺼 둔 것).

## 2026-11-30 · 사용자 검수 13+1건 반영 (대화·가이드·말·대장간·드랍)

- 대화 건너뛰기 제거(줄거리를 놓친다). 가이드 문구(튜토리얼·스태미나 부족·첫 탑승·말 공간·마부를 지켜라)는 모든 기기에서 화면 정중앙(U27 재합의, 사용자 선택). 탑승 안내는 기록당 첫 1회 세 줄, 하차 문구 없음.
- 이야기: 여관주인 '장부' 대사 3곳·로딩 이야기 정리, 제프리는 정문 서쪽 목탑 아래(-4.3,53.2)에서 먼저 인사(M01 첫 단계), 말은 마부 선물 대신 양아버지가 키운 망아지(M10 대화), 양아버지는 떡갈나무 뒤(7.3,-7.5)에서 교회 북서쪽(6.3,-1.2)으로. 양아버지 초상은 같은 원본을 다른 인물 구도로 잘라 같은 방식 표시.
- 대장간: 착용하지 않은 검도 실제 모양(equipment.js piece, 소유 사본·마감 팔레트), 망치·왼손은 플레이어 쪽(+z). 드랍: 검·방패는 실제 조각을 눕혀, 재료·물약·갑옷은 가방 그림 카드(1024×768 아틀라스 공유, 비압축 약 4MB·재질 1개, 로딩 중 컴파일). 왕복 4회 메시·재질·텍스처·지오메트리·노드·관찰자 수 불변(테스트).

## 2026-11-30 · 엘레나 결말 구도 (아스트라 0026 후속 엔진 투영)

- 78b364cd에서도 터치 844×390에서 비비앙 등장 뒤 엘레나 59%, 시신 97.7%가 대화창 뒤였다. 카메라는 끝까지 엘레나(카메라에 가장 가까운 대상)를 보고, 틈·비비앙·시신은 카메라 반대쪽(알파 기준)으로 그녀 너머에 둔다. 시신은 비비앙 옆으로.

## 2026-11-30 · 엘레나 결말 보완 (아스트라 0026)

- 결말이 중간에 끊기면(이야기 종료·장면 해제) 끝난 것으로 치지 않는다(전에는 M09 + 보상이 기록됐다).
- 사람 모습 엘레나가 늦게 오면 검은 막 아래에서 최대 10초까지 기다리고, 늦게 나타나도 쓰러진 자세로 잡는다.
- 결말 대화 동안 카메라가 위에서 내려다보고(beta 0.78) 화면 중심을 카메라 쪽으로 1.3m 당긴다: 동굴 카메라가 낮은 시선을 들어 올려 터치 대화창이 시신을 98~100% 가리던 것. 끝나면 원래 각도로.

## 2026-11-30 · 촌장에게 할리안 소식 (사용자 지시)

- 엘레나의 "할리안처럼 구울 전사로" 대사 뒤 1장 안에서 이어지는 장면이 없었다. M09 첫 단계로 촌장에게 알리는 대화 7줄을 넣었다: 마물이 끌고 갔다고 들었다는 부정 → 목책 지휘를 요아힘에게 맡긴 날부터 아들 눈빛이 달라졌다는 고백 → 혼자 있게 해 달라. 그날의 진실(독침)은 2장 일지에 남긴다. 5개 언어.

## 2026-11-30 · 엘레나 대화 초상 (사용자 지시)

- 엘레나 대사(조우·결말)에 초상이 없었다. 아스트라가 1페이즈 모델(은발 땋은 머리·붉은 눈·자주 후드·네 잎 펜던트)을 찍어 후보 3장을 만들었고, 1번을 `elena.webp`(515×504, 51KB 손실 WebP)로 연결. 비비앙은 기존 `vivian.webp`가 이미 연결돼 있다.

## 2026-11-30 · 엘레나 결말 다듬기 (아스트라 0024)

- M08 완료는 결말 장면이 끝난 뒤에 기록한다(마지막 타격 33ms 뒤 M09로 넘어가 그때 저장하면 결말을 놓쳤다). 끝나면 퀘스트 카드 → 보상 → LEVEL UP(1.6초 뒤) 순서.
- 검은 막이 어두워진 뒤(.45초)에야 사람 모습 엘레나를 부르고, 쓰러진 자세로 붙잡은 뒤 막을 걷는다. 결말 카메라는 바닥 높이를 보고 조금 더 물러나 터치 대화창이 시신을 가리지 않게.
- 30% 이하 돌진이 맞으면 그 자리에서 돌진을 끝내고 바로 상실의 고리. 전신 초상은 대화창 위 6px 띄움.

## 2026-11-29 · 엘레나 결말을 원작대로: 비비앙 개입 (사용자 지적)

- 앞 커밋의 결말 2줄(엘레나가 죽음)은 사용자 지시 원문(`CAVE-DUNGEON-BRIEF.md` 비비앙의 개입·개선 버전)과 달랐다. 마녀가 쓰러지면 검은 막 아래 사람 모습 엘레나가 쓰러진 자리에 돌아오고, 대화 → 공간의 틈과 비비앙 → 천에 싸인 요아힘 → 셋이 사라짐(`elena-fight.js`). 비비앙·틈·시신은 임시 블록(`ASSETS.md` 15·16).
- 조우 대사를 원문 독백(실험, 좀비·구울이 아니라 되돌리고 싶다, 할리안)으로 바꿨다. 여관 주인 결말은 "마녀가 되어 있었다 / 비비앙이 데려갔다 / 천에 싸인 누군가"로. M08이 끝나면 동굴에 엘레나가 다시 나타나지 않는다(2장은 회상 전투가 직접 부른다). 5개 언어.
- 아스트라 0023: 컷 동안 카메라 최대 거리 제한을 올렸다 되돌림(기본 줌에서 안 물러나던 것), 돌진이 막히거나 맞아도 다음 행동이 상실의 고리, 컷·대화 동안 보상 배너·LEVEL UP 대기, 전신 초상은 대화창 실제 높이를 재서 그 위에.

## 2026-11-29 · 엘레나 전투 단계 (사용자 승인 초안)

- M08을 단계로 나눴다(`src/v03/elena-fight.js`): 제단 11m 안에서 대화 4줄 → 1페이즈 목표 "타락한 성녀 엘레나 막기" → 4초 전환 컷(조작 정지·무적·카메라가 제단으로·검은 막이 교체를 가림·대사 1줄) → 2페이즈 목표 "비탄의 마녀 엘레나 쓰러뜨리기" → 쓰러진 뒤 대사 2줄. 5개 언어.
- 1페이즈는 마법 7종을 한 번씩 차례로 보여 준 뒤 섞은 순서(연속 반복 없음), 체력 50%부터 시전 사이 이동 25% 짧게·대사 1줄. 2페이즈는 30%부터 돌진 직후 "상실의 고리". `ElenaBrain.v03Phases`(0.2는 켜지 않음).
- 2페이즈에서 죽으면 2페이즈부터 다시(`elenaRetryPhase`, main.js 재시작 연결). 전신 초상(양아버지)은 대화창 위에 선다(아스트라 0022 터치 63% 가림).

## 2026-11-29 · 핫픽스: 챕터 고블린 첫 타격 멈춤 (아스트라 0022)

- 공개 3ec232dd에서 숲 고블린을 치면 프레임이 멈췄다. 0.3 근접 피해 숫자 위치가 mixamorig 뼈를 읽었는데 챕터 적은 Hips/Chest/Head. 각 종의 `damageNumberPosition()` 기준으로 바꿈(기존 몬스터 높이 동일).

## 2026-11-29 · 아스트라 실플레이(0020) 후속

- 강공격 3타 숫자: 0.3은 8px 간격(겹침, 사용자 "원래처럼 겹치게"). 0.2는 24px 그대로(`burstStep`).
- 위 가운데 줄: 지역 이름도 같은 줄을 쓰고 먼저 나온다. 로딩 카드 아래(`html[data-loading]`, HUD가 숨음)에서는 아무것도 시작하지 않고, 카드가 걷히면 지역 이름 → 기다린 안내 → LEVEL UP. 첫 마을 도착 때 셋이 겹치던 것.
- 퀘스트 단계 팁(`when:'step:…'`)은 그 단계가 끝나면 버린다(곰 처치 뒤 회피·방어 팁). 엘레나 1페이즈를 강공격으로 쓰러뜨려도 "강공격 마무리" 문구·보너스 없음(`risesAgain`).
- 대화 중에는 카메라와 대화 상대 사이의 나무도 흐려진다(U48, `TreeOcclusion.setPartner`, 숫자만 보관). 스트리밍 표시는 물약 칸 위로, 몬스터 이름표는 한 줄. M12 제목 "마녀의 동굴로"(조사 행동이 없어서).

## 2026-11-29 · 양아버지 대화 초상 (U48, 아스트라 0021)

- 양아버지 대사에 초상이 없었다. 아스트라가 마을의 실제 검술 교관 모델을 찍어 앉은 초상 3장을 만들었고(요아힘의 검을 검집에 든 채 의자에 걸침, 확대해 칼날 노출 없음 확인), 1번을 `foster-father.webp`(490×504, 80KB)로 연결했다. 사용자가 2·3번을 고르면 파일만 바꾼다.

## 2026-11-29 · 첫 전투 안내 글자 위치 (아스트라 0019)

- 위 가운데로 올린 안내가 주인공이 마주 보는 늑대를 가렸다(실화면 PC 2/15, 터치 15/15 프레임). PC는 주인공 아래·화면 아래쪽, 터치는 퀘스트 창 바로 아래 왼쪽으로. 퀘스트 창 끝은 ResizeObserver·창 크기 변경 때만 읽는다(`--v03-quest-end`). 짧은 PC 창에서는 자막·대화 버튼이 안내 위로.
- 측정(실제 CSS 하네스): 아스트라의 늑대·마부 상자와 겹침 0, HUD와 겹침 0(8개 화면 크기). 실 3D 화면 재검수 대기.

## 2026-11-29 · 상점 창 높이·설정 정리·망토 옆 늘어짐 (U50·U56·U58·U43)

- U50 상점을 열 때 구매·판매·제작 탭을 한 번씩 재서 가장 높은 높이로 고정한다(크기가 바뀌면 다시 잼, 매 프레임 레이아웃 읽기 없음). 탭을 바꿔도 아래 버튼이 그 자리. 단련 줄의 짧은 설명에 빠졌던 내구도 하한은 툴팁으로.
- U56 0.3 설정에서 0.2 장비 선택(기본 검 +5, 한국어만)을 숨겼다. 장비는 가방(야전 장검 +3)이 기준.
- U58 대평원 풍경 거리 15단계(100~240%) → 0.3은 가까이 160% / 보통 200% / 멀리·기본 240%. 사이 값을 저장한 기기는 가장 가까운 단계로 옮겨 저장. 0.2는 그대로.
- U43 망토 시뮬레이션이 아래 링크만 묶어, 회전 회피 때 옆 칸 간격이 1.50배까지 벌어졌다(15~120fps 모두). 옆 링크도 2% 안으로 묶고 몸 충돌을 마지막에 다시 적용: 옆 1.03~1.05배, 한 단계 5.1 → 5.4µs(Node). 실화면 현상과 같은지는 미확인.

## 2026-11-29 · 타이틀 그림의 주황 원 (U37)

- 타이틀 시연 전투에서 늑대의 공격 예고 고리(`boss-attack-warning`, 금색)가 주인공 발밑에 보였다(아스트라 확인). 시연 동안 적의 고리를 꺼 둔다. 나중에 소환되면 boss-battle.js가 다시 켠다.

## 2026-11-29 · 상점에서 소리가 나게, 불소리 시작 순서 (아스트라 0018)

- 상점을 열면 일시정지와 함께 오디오도 멈춰서 거래음(U25)이 나지 않았고, 단련을 누르면 오디오가 다시 켜지기 전에 불소리를 요청해 끝내 시작되지 않았다. 상점이 열려 있는 동안은 소리를 멈추지 않는다(`shopAudible`).
- `GameAudio.loop()`: 버퍼가 없거나 출력이 멈췄거나 아직 running이 아니면 바람만 기억했다가, 재개가 끝나 running이 되는 순간(재개 Promise·statechange) 시작한다. 그 전에 닫으면(stopLoop) 취소, 다시 멈추면(숨김 등) 바람도 지운다.

## 2026-11-29 · 부른 말이 사람 속에 나타나지 않게 (U47)

- 말을 부를 때(와 내릴 때) 경로·도착 자리 검사에 이야기 등장인물의 자리(반지름 0.45m)를 더한다(`world.ridingBlockers`, story가 설정·해제). 움직이는 사람이라 길찾기 격자에는 넣지 않는다.

## 2026-11-29 · 다듬기 묶음 (U51·U52·U54·U57·U59)

- U52 상점·대장간을 열 때 진단 숫자 자리의 "Paused"/"Error"를 5개 언어로(일시정지·실행 오류). U54 치명타 피해 숫자의 "Critical"을 5개 언어로(0.3만, 0.2는 그대로).
- U51 대장간 장비 선택 상자를 상점 버튼과 같은 모양으로(열린 목록은 시스템 것). 단련 설명을 한 줄로 줄이고, 단련할 수 없으면 이유(재료 부족·골드 부족)를 쓴다.
- U57 진단 설명의 "기본 목표 60 FPS"를 실제 기본값(PC 120, 터치 60)으로. U59 스킬 트리의 빈 칸에서 "추후 추가" 글자를 빼고 흐리게(트리 모양은 유지).

## 2026-11-29 · 화면 밖 인물의 말풍선 (U40)

- 화면 밖(왼쪽) 마부의 말풍선이 기준점만 화면 안으로 당겨져 몸체 절반이 잘리고 퀘스트 창 위에 놓였다. 말풍선 크기를 줄이 바뀔 때 한 번 읽어(매 프레임 아님) 몸체 전체가 화면 안에 들게 하고, HUD 측정 상자(hud-occupancy, 길잡이 빛과 같은 것)에 걸리면 화면 가운데 쪽으로 민다.

## 2026-11-29 · 승인된 효과음 연결 (사용자 승인 06:53)

- 레벨업 B, 대장간 타격 4종·강화 결과 4종·대장간 불(반복), 승마 질주 시작·들이받기를 0.3 번들에 넣고(`src/v03/audio/sfx`, mp3 96kbps 모노, 불은 이음매 없는 반복을 위해 22kHz wav) 첫 로딩 카드가 닫힌 뒤 게임 오디오에 더한다(`sfx-extra.js` → `GameAudio.addSounds`). `assets/audio.json`과 0.1·0.2는 그대로.
- 대장간은 빌려 쓰던 전투 소리(parry·block·land·critical) 대신 승인된 소리. 불은 작업대가 열려 있는 동안 반복(`GameAudio.loop/stopLoop`, 소리 끄기·정지 때 함께 멈춤).
- 퀘스트 완료는 그대로 `gold_pickup`(A를 낮춘 판은 들어 보신 뒤 연결).
- 메모리: 받는 파일 합계 572KB, 디코드 버퍼 약 24초 분량 ≈ 3.1MB(32kHz 모노 float). 게임 오디오 수명(앱 단위), 해제는 `GameAudio.dispose`.

## 2026-11-29 · 전투 중 팁 카드 위치 (U29)

- PC 창에서 전투용 팁(스태미나)이 오른쪽 끝에서 가운데 너머까지 뻗어 싸움을 가렸다(실제 CSS 측정 900×600: 504~882px). 전투 중에는 폭 clamp(220px,26vw,320px)로 오른쪽 끝에 붙는다(648~882px, 1280×720은 942~1262px). 터치는 그대로(위 가운데 카드, 보스 막대가 뜨면 물러남).

## 2026-11-29 · 보스 체력바가 떠 있으면 퀘스트를 접는다 (U33)

- 화면 위 가운데 고정 보스 체력바가 펼친 퀘스트의 긴 목표 글자를 덮었다(실제 CSS 측정: 터치 760×350·844×390에서 퀘스트 18~332px × 64~139px와 체력바 258~502px × 90~115px가 겹침). 전투 집계가 0이어도(쓰러진 보스의 막대가 남은 동안 등) 막대가 떠 있으면 전투 때처럼 퀘스트를 한 줄로 접는다. 막대 확인은 0.2초마다(매 프레임 아님). 접힌 상태에서는 모든 측정 크기에서 겹치지 않음.

## 2026-11-29 · 아스트라 0016 반영 (U26·U25)

- 오프닝 습격 장면: 대화 규칙과 따로 둔 장면 규칙으로 상단 바(메뉴·전체화면·fps)까지 숨긴다. `visibility:hidden`이라 숨긴 버튼에 키보드 초점이 가지 않는다. 대화 때는 상단 메뉴를 그대로 둔다.
- 움직임 줄이기(기기 또는 게임 설정, `data-mf-motion=reduce`)에서는 거래 뒤 떠오르는 금액·골드 튐·영수증 튐을 만들지 않는다(전에는 −15 G가 잔액 위에 남았다). 새 잔액과 영수증 글로 알린다.

## 2026-11-29 · 이어하기의 검은 화면 (U31)

- 이어하기는 무대를 바꾸는 동안 검은 덮개(오프닝 층, z 20010)를 씌우는데, 기록이 다른 지역이면 그 아래에서 지역 이동 로딩 카드(그림·퍼센트, z 10000)가 떠도 보이지 않았다. 이어하기용 덮개는 로딩 카드가 떠 있는 동안(`html[data-loading]`) 비켜서고, 0.7초 뒤 "기록을 불러오는 중…"을 작게 보인다(5개 언어). 타이틀 복귀·오프닝의 덮개는 그대로.

## 2026-11-29 · 오프닝 컷신 중 HUD 숨김, 튜토리얼 글자 위치 (U26·U27)

- 오프닝 습격 장면이 도는 동안 `html[data-v03-cinema]`를 켜고, 대화 때 숨기는 HUD(체력·퀘스트·버튼·미니맵·fps·골드·팁·안내)를 같이 숨긴다. 자막은 그대로. 장면이 끝나면(오류로 끝나도) 다음 프레임에 되돌린다. 값이 바뀔 때만 쓴다.
- 튜토리얼 단계 글자: 화면 높이 30%(늑대·마부 바로 위) → PC 15vh(72~150px), 터치 max(64px,15%). 크고 가운데인 것은 그대로(2026-11-20 사용자 지시). 단계가 떠 있으면 퀘스트 배너는 PC에서도 맨 위로 비킨다.

## 2026-11-29 · 상점: 못 사는 이유와 거래 반응 (U24·U25)

- `+`가 회색이 되면 이름 아래에 이유를 쓴다: 골드 부족 / 재료 부족 / 더 가질 수 없음(5개 언어). 대장장이 수리 버튼도 골드가 모자라면 같은 표시.
- 구매·판매·제작·수리가 되면 소리(`gold_pickup`, 제작은 `equip`)와 함께 머리글의 골드가 한 번 튀고, 바뀐 금액(−15 G / +8 G)이 떠올랐다 사라지며, 영수증 줄이 한 번 튄다. transform·opacity만, 끝나면 요소를 지운다(애니메이션이 남지 않음). 움직임 줄이기 설정에서는 정지.
- 이유 문구는 목록을 다시 그릴 때만 계산한다(프레임 경로 없음).

## 2026-11-29 · 대화 건너뛰기, 메뉴 다음 항목 강조, 상점을 닫으면 끝 (U21~U23)

- 사람과의 대화(이야기의 말 걸기)에 "건너뛰기" 버튼과 Esc. 남은 줄도 들은 것으로 쳐서 효과(보상·퀘스트)는 그대로. 컷신 대사와 한 줄짜리는 버튼 없음. 5개 언어.
- 서비스 메뉴: 대화하기를 마치고 메뉴로 돌아오면 다음 항목(상점·숙박 등)이 강조된다. E를 연타해도 같은 잡담이 반복되지 않는다.
- 상점·대장간 창을 닫으면 방문이 끝난다("대화 종료"를 한 번 더 누르지 않음).

## 2026-11-29 · 마을 입구에서 맵이 왔다 갔다 하지 않는다 (U20)

- 원인: 길 이동 띠(마을 출구 z 73~78 등)의 가장자리에 닿는 순간 이동했다. 도착 3초 뒤에는 확인도 없어서, 입구 근처에서 조금 뒤로 물러나면 대평원으로 넘어갔다.
- 0.3: 띠 안으로 목적지 쪽으로 2m 들어가야 이동한다(`roadDepth`, 네 길 모두 같은 기준). 0.2는 그대로. 시험: 74.8까지 오가면 머물고 75.4에서 이동.

## 2026-11-29 · 0.3에는 훈련용 허수아비가 없다 (사용자, 01:5x 아이폰 검수 요청 · 11:35 확정)

- 0.3은 모든 맵에서 허수아비를 만들지 않고(`createTrainingTargets(..., {definitions:[]})`), 모델도 내려받거나 불러오지 않는다(`startup-resources.js`, `loadVillageTrainingTarget` 생략). 0.2·0.4는 그대로.
- 요청은 새벽 아이폰 검수 때 받았으나 대화 요약에서 빠져 처리되지 않았다가 사용자가 짚어 11:35에 반영.
- 아스트라 0014: 모델은 없어졌지만 이동 충돌(반경 0.3m)이 네 맵에 남았다 → `mapNavigation`이 0.3에서 훈련 장애물을 넣지 않는다. 편집 맵 경로는 이 내비게이션에서 시작하므로 같이 빠진다.

## 2026-11-29 · 아스트라 0013: 당겨 그린 길잡이 빛은 지면 위에 둔다

- 반경 2.5m에서 화면 안으로 당긴 점이 대평원 지면 아래 0.2~0.55m(부모 빌드에서도)라 땅에 가렸다. 당긴 점은 같은 화면 위치의 시선을 따라 카메라 쪽으로 옮겨 지면+0.45m 위에 두고(최소 1.1m 앞), 그래도 안 되면 HUD를 피해 화면 위쪽으로 올린다.
- 시험: 굴곡 지면·반경 2.5/8.5m·4개 각도에서 당긴 점 768개 중 수정 전 329개가 지면 아래 → 수정 후 0개, 모두 화면 안·HUD 밖.

## 2026-11-29 · 아스트라 0012: 길잡이 빛은 실제로 떠 있는 HUD를 피한다

- 고정 비율 안에도 터치 퀘스트 패널·공격·방어 버튼, PC 길잡이 안내 카드가 있었다. `v03/hud-occupancy.js`가 HUD 부품의 화면 상자를 ResizeObserver(크기·표시가 바뀔 때, 레이아웃 뒤 호출)와 맵 도착 때만 잰다. 매 프레임에는 상자 안인지 비교만 하고, 덮였으면 화면 가운데 쪽으로 같은 방향을 유지한 채 밀어 낸다.
- 시험: 844×390 터치 배치에서 아스트라 좌표 세 곳이 빠져나오고, 반경 2.5·8.5m × 18방향 × 5목표에서 빛 중심이 HUD 상자에 들어가지 않는다. 숨은 부품은 빠지고 나중에 생긴 부품은 다시 찾으면 들어간다.

## 2026-11-29 · 아스트라 0009: 완료 카드 순서, 가려진 보상, HUD 뒤 길잡이 빛, 터치 말 문구

- 터치: 퀘스트 완료 카드가 대기열에 들어간 순간부터 레벨업을 붙잡는다(최대 4초 — 싸움·대화로 카드가 못 나오면 레벨업이 먼저). 이전에는 보이는 카드만 봐서 레벨업이 3초 먼저 나왔다.
- 보상 줄: 1.4초 뒤 표시하되 대화·메뉴·창이 화면을 가리는 동안은 기다렸다가 닫힌 뒤 왼쪽 아래에 한 번(여관 메뉴 뒤에서 6초가 다 지나던 문제). 타이머 대신 이야기 프레임에서 센다.
- 길잡이 빛: 화면 가운데 영역(좌우 60%, 세로 화면 45%, 위 30%, 아래 40%)에만 그린다. 80%/62%에서는 PC 미니맵·퀘스트 패널 뒤로 갔다.
- 터치 말 안내: H·Space·J 대신 말 아이콘·회피/공격 버튼(5개 언어).

## 2026-11-29 · 카메라: 낮은 소품도 흐려지고, 잎 속에서는 잎을 숨기고, 늑대가 끼면 조금 올라간다 (사용자 승인 U04~U06)

- 확인(공개본, 마을·대평원): 나무는 이미 가리면 15%로 흐려진다. 점검 때 "나무가 안 흐려짐"은 재현되지 않았다. U03(옆 이동 시 카메라 회전)은 키보드만으로 재현되지 않아 철회.
- 0.3: 장작더미·손수레·상자 더미도 가림 검사 목록에 넣는다(`LOW_COVER_PROPS`, 메시는 이미 흐림 플러그인을 가짐 — 셰이더 변화 없음). 카메라가 나무 꼭대기 안에 들어가면 잎을 12.5% → 0%(완전히 숨김).
- 0.3: 살아 있는 적이 카메라→가슴 선을 막으면 카메라를 0.28rad 올리고, 비킨 뒤 0.6초 지나 내려온다(`v03/camera-foe-lift.js`). 올린 양만큼만 상대로 움직여 플레이어의 시점 조작은 유지, 판단은 올리기 전 위치에서 해서 오르내림 반복 없음. 컷신·1인칭·맵 이동 중은 손대지 않음.
- 오프닝 마차(이야기 모델)는 흐림 플러그인 셰이더 준비가 필요해 이번에 넣지 않았다.
- 아스트라 실화면: 대평원의 편집 배치 나무는 수관 안에서 12.5%가 남았다 → 편집 배치(`authored-placement-runtime.js`)도 0.3에서 0%·낮은 소품 목록을 쓴다.

## 2026-11-29 · 길잡이 빛은 항상 화면 안에 그린다 (사용자 승인 U10·U12)

- 빛은 지금처럼 경로를 따라가고, 그리는 자리만 화면 안으로 당긴다(`v03/guide-on-screen.js`): 화면 밖·카메라 뒤면 가장 가까운 화면 안쪽(좌우 80%, 위 62%, 아래 55%), 카메라 반경의 80%보다 가깝지 않게. 화면 안이면 그대로. 매 프레임 뷰 변환 1회, 당길 때만 역행렬, 할당 없음.
- 숨기는 조건(대화·컷신·싸움 중)은 그대로다. 시험 3건, 화면 미확인.

## 2026-11-29 · 알림은 종류별 자리를 지키고, 마차는 2.5m 안에서 민다 (사용자 승인 U01·U13~U19)

- 마차 밀기 반경 1.7 → 2.5m(`PUSH_RANGE`). 첫 밀기에서 주인공은 이전처럼 밀 자리로 미끄러져 들어간다.
- 위 가운데(배너·레벨업): 한 번에 하나. 늦게 온 줄은 기다리고(최대 3, 같은 줄은 한 번), 길수록 오래(3.6~6초). 레벨업은 줄이 비면 시작해 자기 시간 동안 자리를 잡는다. 저스트 가드·전투 문구는 즉시. 말 안내(획득·탑승·하차)는 0.3에서 토스트 대신 이 줄로. 배너는 줄바꿈 허용.
- 보상: 가운데 토스트 + 가운데 칩(같은 내용 두 번) → 획득 알림 자리(왼쪽 아래)의 한 줄 "보상 · …"(6초). 마을 상점 서비스가 없을 때만 예전 방식.
- 퀘스트 완료는 11/20 사용자 요청대로 안내 카드로 둔다(5초). 터치에서는 카드가 맨 위라 레벨업 배너와 겹치므로, 완료 카드가 먼저 끝나고 레벨업, 다른 카드는 레벨업 동안 물러났다가 다시 나온다.
- 시험: `tests/v03-notice-lanes.test.js` 4건, 퀘스트 보상 한 번 표시 1건. 화면은 미확인(아스트라 실화면 검수 요청).

## 2026-11-29 · 맵을 바꿀 때 실시간 그림자 패스도 지난 맵을 놓는다 (0007)

- 원인(아스트라 실화면): 실시간 그림자 렌더러 `_activeMeshes`의 미사용 꼬리에 떠난 맵의 집·경관이 남았다(첫 숲 도착 때 직전 대평원 경관 8개).
- 수정: `replaceWorldMap`에서 이전 지면을 해제한 직후 `SceneLighting.releaseRenderLists()` 한 번 — 실시간 그림자 맵의 활성 목록·렌더 그룹 목록을 비우고 캐시의 기억 목록도 놓는다. 프레임마다 도는 비용은 없다.
- 시험: 같은 순서(26개 → 맵 교체 → 10개)에서 수정 전 실시간 목록에 해제된 메시가 남고 수정 후 0개. 관련 시험의 실패는 수정 전과 같은 기존 실패뿐.

## 2026-11-29 · 셰이더 프로그램이 처음 만든 재질의 맵을 붙잡지 않는다 (0006)

- 원인(Node 힙 경로): Babylon 9.31 Effect는 `processCodeAfterIncludes`(재질 플러그인의 코드 주입 함수)를 평생 보관한다. 이 함수는 그 재질의 이벤트 정보(`mesh` = 마지막 준비 메시)와 플러그인 관리자를 붙잡는다. 프로그램은 키로 공유되고 맵을 넘어 유지되므로(map-shader-cache, prepared-effect-lifetime) 처음 만든 맵의 지면이 남았고, 동굴에서는 안개 플러그인 → `CaveFogRuntime.dynamic` → 동굴 전체가 남았다.
- 수정: 코드 처리가 끝나면 Effect의 두 함수 참조를 놓는다(`effect-source-release.js`, `createWorld`에서 설치, 0.2·0.3 공통). 재질이 해제되면 안개 플러그인이 런타임을 놓고, 해제된 런타임은 메시 목록을 비운다(`cave-fog-runtime.js`).
- 확인: 마을→평원→숲→동굴→숲→동굴→숲→동굴→숲→평원→마을 Node 왕복(`PROBE_ROUTE`)에서 수정 전 첫 동굴의 경관·지면·마을 첫 지면이 끝까지 생존 → 수정 후 지난 방문 0개. 마지막 해제 뒤 힙 143 → 110MB. 관련 시험 40개 파일: 실패 28건은 수정 전과 같은 기존 실패.

## 2026-11-29 · 정적 그림자 캐시가 지난 맵 메시를 붙잡지 않는다

- 0005(아스트라 재현): 마을→평원→마을→평원 뒤 캐시 렌더러의 `_activeMeshes.data[25]`에 해제된 마을 덤불이 남았다. Babylon 목록은 길이만 0으로 돌리고 배열 끝을 그대로 둔다.
- 수정: 캐시를 그린 직후 캐시 렌더러의 활성 목록·경계 상자·렌더 그룹 목록(불투명·알파·투명·깊이·파티클·스프라이트·외곽선)을 비운다(`releaseCachedRenderLists`). 캐시가 꺼지거나 목록이 없으면 기억한 그림자 물체 목록도 비운다. 그림자 페이드 훅은 그린 뒤 마지막 메시 참조를 놓는다. 프레임마다 도는 비용은 없다(캐시를 다시 그릴 때만).
- 확인(Node, `--expose-gc`): 마을 26개 → 평원 10개 순으로 그리면 수정 전 16/26 생존, 수정 후 0/26. 실기 왕복은 아스트라 재검수.

## 2026-11-29 · 0.3 터치에서 정적 그림자 캐시를 기본으로 켠다 (후보)

- 0004: URL 설정이 없으면 0.3 터치에서 캐시를 켠다(마을·대평원·숲·동굴 모두). `?shadowcache=0`·`?shadowcache=1`과 WebGL2·깊이 텍스처·PCF 조건은 그대로, PC·0.2 기본값은 꺼짐 그대로. 근거: 0003 실화면 재검수 통과(정적 패스 버퍼 불일치 945/945 → 0/945). 11/22 기록 기준 마을 그림자 제출 310k → 127k 삼각형(아스트라 47b4cd1f 조사, PC). 폰 FPS는 미측정.

## 2026-11-29 · 정적 그림자 캐시: 패스마다 자기 VAO를 쓴다

- 원인(0001·0003, 아스트라 실화면 재현 + Node 재현): 마을 배치물은 인스턴스 버퍼를 패스별로 두는데(`useMonoDataStorageRenderPass=false`) Babylon 9.31은 VAO 캐시를 메시당 하나, 효과(effect) 키로만 둔다. 캐시 패스와 실시간 그림자 패스는 같은 그림자 효과라, 먼저 VAO를 만든 패스의 인스턴스 버퍼로 다른 패스가 그렸다. LOD1 메시로 그려지는 나무(참나무 537)가 캐시 깊이에서 빠졌다.
- 수정(`static-shadow-cache.js` `isolateCachedVertexArrays`): 캐시 생성기가 그리는 동안만 그 메시의 VAO 사전을 캐시 전용 것으로 바꿔 끼우고 끝나면 되돌린다. 다른 곳에서 무효화되면 캐시 쪽 VAO도 버린다. 메시 해제 때 GL 객체 해제. 캐시를 끈 기본 경로는 바뀌지 않는다(`?shadowcache=1`에서만 동작).
- 기본 켬은 아스트라 실화면 재검수 뒤 결정.

## 2026-11-29 · 30Hz로만 프레임을 주는 화면에서 화질을 내리지 않는다 · 모델 디코더 묶음 전송

- 0.3 터치: 프레임 간격이 두 칸(33.3ms)에 고정되고 작업은 한 칸에 들어가는데 화질 단계를 내려도 그대로면, 화면 상한으로 보고 화질을 되돌린 뒤 30을 목표로 삼는다(아이폰 11/29 기록: 18초 만에 최저 단계까지 내려감). 작업이 무거워 생긴 30fps는 이전과 같다.
- 공용: 모델 압축 해제 작업자에게 작은 작업을 한 메시지에 묶어 보낸다(대평원 첫 진입 몬스터 6,356건). 결과는 바이트 단위로 같다.

## 2026-11-29 · 충돌이 안 바뀐 배치 커밋은 길찾기를 다시 계산하지 않는다

- 0.3: 편집 배치 커밋에서 충돌체가 그대로면 게시된 길찾기와 격자를 유지한다. 대평원 도착 직후 이야기 마차 배치가 격자를 한 번 더 계산하던 것(79~110ms, 3배 감속 326~389ms)이 사라진다. 0.2와 동굴은 그대로.

## 2026-11-29 · 지역 이동은 항상 로딩 화면

- 0.3: 로딩 화면을 미루는 이동을 기본에서 껐다(사용자 결정: 구조 변경 없이 로딩 화면 유지). `?quiet=1200`으로 검수용으로만 켠다. 다음 맵 미리 받기·올리기·지형 워커·준비 대기 제거는 그대로.

## 2026-11-28 · 준비 대기 제거 대조 스위치

- 0.3: `?cover=0`이면 맵 이동 중에도 준비 작업이 플레이 중 프레임 규칙을 따른다(기기에서 전후 비교용). 기본 동작은 그대로.

## 2026-11-28 · 로딩 화면이 뜨면 붙잡은 화면을 바로 치운다

- 0.3: 조용한 이동이 한도를 넘겨 로딩 화면이 뜨는 순간 화면 사본을 제거한다(이전에는 도착 때까지 남음. 아스트라 실측 11초). `loading-view.js` `begin(…,{onShow})`.

## 2026-11-28 · 맵 이동 중 준비 작업은 프레임을 기다리지 않는다

- 0.3: 맵 이동이 시작돼 도착 화면이 나올 때까지(로딩 화면 또는 붙잡은 화면 뒤) 몬스터·진영·주민 준비가 프레임 대신 태스크 단위로 양보하고 8ms씩 일한다(`boss-preparation.js` `coverPreparation`). 화면이 나오는 즉시 플레이 중 규칙(1.5ms/프레임)으로 돌아간다. 0.2는 변화 없음.

## 2026-11-28 · 떠나는 화면을 붙잡아 둔다 · 다음 맵 지형은 별도 스레드에서

- 0.3: 로딩 화면을 미루는 이동에서 덜 만들어진 도착 장면이 보이던 결함 수정. 떠나는 화면의 정지 사본을 게임 캔버스 위에 두고(`v03/held-frame.js`), 도착 준비가 끝나면 0.18초에 걸쳐 걷어 낸다.
- 0.3: 로딩 화면을 미루는 조건 추가 — 이번 접속에서 그 맵으로의 직전 이동이 1.02초(한도의 85%) 안에 끝났을 때만. 길어질 이동은 처음부터 로딩 화면을 띄운다.
- 0.3: 다음 맵의 지형 높이를 길에 다가가는 동안 워커에서 미리 만든다(`v03/terrain-worker.js`, `map-terrain-factory.js`). 워커를 못 쓰면 프레임 예산 안에서 한 줄씩. 0.2는 변화 없음.

## 2026-11-28 · 준비된 길은 로딩 화면을 미룬다 (로딩 화면 없는 이동 2/3)

- 0.3: 다음 맵이 미리 올라온 길을 걸어 넘으면 로딩 화면을 1.2초 미룬다. 그 안에 끝나면 화면 없이 넘어간다. 로딩 화면(`loading-view.js`)에 `begin(…,{deferMs})`와 `shown` 추가.

## 2026-11-28 · 맵 첫 로드의 준비 대기 제거

- 0.3: 맵 첫 로드에서 모델마다 따로 돌던 재질·외곽선 준비를 하나로 합치고 대기를 줄였다(플레이 중 규칙을 로딩 화면 뒤에서도 따르던 것). 동굴 첫 로드도 같은 준비를 쓴다.
- 다음 맵 미리 올리기: 상한을 넘는 모델은 보관하지 않고, 준비된 목적지 맵만 가져가며, 떠난 길의 작업은 새 길에 양보한다.

## 2026-11-28 · 다음 맵 모델 미리 올리기 (로딩 화면 없는 이동 1/3)

- 길에 다가가는 동안 도착 지점 모델을 미리 읽어 두고(휴대폰 32MB·PC 192MB 상한), 맵 로더가 그것을 가져간다. 미리 확인한 파일은 이동 때 저장소 목록을 다시 읽지 않는다.
- 로딩 화면은 아직 그대로다. 이유: S23 기록에서 받을 파일 0인 이동이 5~9초였고 대부분 모델 준비였다.

## 2026-11-28 · 다음 맵 파일 미리 받기

- 지역 길에 다가가는 동안 다음 맵의 도착 지점 파일을 저장소에 미리 받는다(0.3). 모델·텍스처는 만들지 않고, 이동이 시작되면 취소한다. 맵 해제 순서는 그대로다.
- 받는 목록 계산을 위해 풍경 매니페스트 합성(`sceneryManifestFor`)과 맵 배치 목록(`mapScenePlacements`)을 한곳으로 모았다. 동작 변경 없음.

## 2026-11-28 · 마을 그림자 비상 단계

- 그림자가 켜지거나 꺼질 때 장면 목록 밖에서 인스턴스로 그려지는 풍경 재질도 새 변형을 사용한다. 그림자를 끈 뒤 새 셰이더가 준비되는 동안 깊이 텍스처가 끊긴 이전 셰이더는 그리지 않는다.
- 그림자 셰이더 준비가 끝나거나 시간 초과되면 임시 렌더 패스의 풍경 래퍼를 해제한다. 마을에서 휴대폰 샤픈을 쓸 때는 장면 깊이가 없는 최종 화면의 가림 쿼리를 건너뛴다.

## 2026-11-28 · 풍경 인스턴스 버퍼 크기

- 한 렌더 패스가 인스턴스 배열을 키운 뒤 다른 패스가 이전 크기의 GPU 버퍼를 재사용하던 문제를 수정했다. 작은 버퍼는 해당 패스가 다음에 사용할 때 교체한다.
- 스트리밍 풍경의 WebGL 복구 중 버퍼 할당이 실패해도 엔진의 나머지 복구가 끝난다. 복구되지 않은 경우에는 0.3에서도 게임을 멈추고 다시 불러오기를 안내한다.

## 2026-11-28 11:10 · 화면을 그리지 않으면 소리를 끈다, 멈춤 직전 기록

- 사용자(아이폰, 10:35): 크롬 앱을 닫아도 배경음이 계속 나고 폰이 뜨거워짐. 게임이 iOS에 "playback" 오디오 세션을 요청해 백그라운드에서도 소리가 유지되고, 소리를 멈추는 코드는 visibilitychange에만 걸려 있어 그 이벤트가 오지 않거나 페이지가 멈추면 계속 났다(실기기 재현은 못 함, 코드 경로로 확인).
- 0.3: `audio-liveness.js` — 페이지가 실제로 그려지는 동안만 소리. RAF 탐침 1개가 박동을 주고, 2.5초 동안 프레임이 없거나 hidden·pagehide·freeze면 AudioContext(게임·도트음) suspend와 세션 반납, 다시 그려지면 재개. 메인 스레드가 멈춰 코드가 못 도는 경우를 위해 출력 gain에 "3초 뒤 감쇠"를 오디오 시계로 늘 예약해 두고 박동이 그것을 미룬다(`GameAudio.beat`). 0.2는 그대로.
- `run-trail.js vitals()`: 5초마다 맵·적응 단계·컨텍스트 손실/복구 수·프레임 간격·메시/텍스처 수·오디오 상태를 남긴다. 다음 실행의 진단 `previousRun.vitals`/`beatAt`로 멈춤·강제 종료 직전 상태를 본다.

## 2026-11-28 10:20 · 건너뛰어도 마지막 꿈 대사

- 사용자(10:09): 프롤로그를 건너뛰어도 마지막 대사 “그 아이를 찾아라.”는 그 그림 위에 자막 속도로 찍히고, 다 나온 뒤 2초 유지한다(`opening.js FINAL_HOLD_MS`). 이 대사는 탭·Enter로 빨리 찍히지 않는다. 마지막 장면에서 건너뛰면 찍던 대사를 마저 찍고 합쳐 2초. 준비가 그사이 끝나면 진행 막대 없이 바로 이어지고, 남아 있을 때만 막대가 뜬다. 건너뛰기 버튼은 누르면 사라진다. 그 그림이 실제로 보이므로 갤러리에도 기록된다.

## 2026-11-28 · 프롤로그 건너뛰기·대화 최저 유지·도트음 통일

- 프롤로그 `건너뛰기`를 우측 상단(안전 영역 안, 44px)으로 옮겼다. 꿈 뒤 준비 화면은 "마차와 첫 전투를 준비…" 문장 대신 진행 막대만 보인다(늑대·등장인물·첫 장면 3단계, 단계 안에서 서서히 차오름, 10초 넘게 걸리면 타이틀로 버튼). 실패 화면은 그대로.
- 대화창(NPC·선택지·프롤로그 자막) 최저 유지 0.6초(`dialogue-hold.js`의 `DIALOGUE_MIN_HOLD`): 사람의 입력은 줄이 뜬 뒤 0.6초 전에는 다음 줄로 넘기지 못한다. 타자 완성은 그대로 된다. 자동 진행 시간은 그대로.
- 도트음은 모든 화자·프롤로그 자막이 제프리 음높이를 쓴다(`text-blip.js` `SHARED_VOICE`, 화자별 표는 유지).
- 첫 줄 도트음: 도트음 오디오를 꿈 시작·대화 시작 때 미리 깨우고, 터치의 pointerdown(사용자 활성화가 아님)에서 만든 컨텍스트가 멈춘 채 남지 않게 실제로 켜질 때까지 몸짓을 계속 듣는다.

## 2026-11-28 · 모바일 풍경의 WebGL 복구

- WebGL 컨텍스트를 다시 연결할 때 스트리밍 풍경의 원본 지오메트리와 인스턴스용 버퍼를 복구한다. 이전 컨텍스트의 가림 판정은 버리고 현재 화면에서 다시 판정한다.

## 2026-11-28 · 야외 LOD 복구와 동굴 초기 준비

- 마을·대평원의 스트리밍 LOD가 준비 시간 제한을 넘기면 1초 이후 그 등급이 여전히 필요한 경우에 한해 한 번 재시도한다. 외곽선만 늦어진 경우에는 이미 설치한 본체를 재사용한다.
- 동굴에 처음 들어갈 때 같은 LOD의 본체와 외곽선이 프레임 준비 예산을 공유한다. 화면 가림, 재질·텍스처 및 LOD 배치는 기존대로 적용한다.

## 2026-11-28 · 야외 풍경 잉크와 저성능 단계 전환

- 0.3 야외에서 외곽선이 본체와 같은 위치의 픽셀 거리로 안개에 맞춰 사라진다. 긴 삼각형에서 본체 위로 남던 검은 면을 줄였다.
- 0.3 터치에서 첫 비상 단계에 진입하면 현재 화면의 그림자 받는 재질에 필요한 무그림자 셰이더를 분산 준비한다. 준비는 맵 수명에 묶이고, 교전 중에는 시작하지 않는다.

## 2026-11-28 02:10 · 아이폰 검은 배경 사물 진단 보강

- 진단 JSON에 `villageInk`: 화면 안 잉크 대상 몇 개의 본체 재질(얼림·toon·stencil), 균일 버퍼에 마지막으로 쓴 먼 거리 페이드 범위(`villageFarClip`)와 장면 안개·잉크 페이드 범위. 아이폰 검은 실루엣(잉크색 17,13,11)의 원인 후보(본체가 먼 거리 페이드로 사라졌는데 잉크만 남음)를 다음 기록에서 가른다. 세계는 잉크를 WeakRef로만 가리킨다.

## 2026-11-28 · 아이폰 검은 풍경 조사 (진단만)

- 아이폰 스크린샷의 검은 나무·울타리·언덕 화소가 마을 잉크 색(17,13,11)과 같다: 잉크 껍질이 실루엣 전체에 그려진다. 원인은 재현하지 못해 동작은 바꾸지 않았다.
- 0.3 진단 기록에 `renderTarget`(WebGL 컨텍스트 손실·복구 횟수, 장면이 그려지는 첫 후처리 입력의 깊이·스텐실 부착 상태)을 추가했다. 기록을 내보낼 때만 읽는다.
- 진단 스크립트 `tests/ink-probe.mjs`: 실제 평원·마을 자료에서 잉크 원본별 본체 재질 스텐실·덮임 버퍼 상태와 무거운 메시 상위 20을 표로 낸다.

## 2026-11-28 · 대평원 길찾기 격자 준비

- 0.3 길찾기 격자를 같은 판정의 빠른 구축(숫자 칸 색인, 닿을 수 없는 장애물 사전 제외)으로 만든다. 대평원 격자 3개 준비가 Node 교차 측정 중앙값 약 508→54ms. 격자 바이트(노드·간선·연결 성분)는 시험으로 동일함을 고정했고 0.2는 기존 경로 그대로다.

## 2026-11-28 · 대평원 지형 로딩

- 0.3의 대평원 높이 생성에서 지형에 영향을 주지 않는 하천 거리 계산을 건너뛴다. 높이·충돌·텍스처·LOD와 0.2의 기존 생성 경로를 유지한다.

## 2026-11-27 23:30 · R2 남은 문제 2건 (아스트라 재평가)

- 연타 피해 숫자: 0.3에서 한 묶음 타격은 숫자 한 칸(ch) 간격, 같은 대상에 0.45초 안에 이어진 타격은 좌우로 비켜 선다(`damage-numbers.js` `spread`, 0.2는 그대로 24px).
- 곰 등장 때 도움말이 보스 막대를 가림: 전투 중에는 `combat:true` 도움말(물약·큰 짐승·스태미나·강공격·회피 반격)만 뜨고, 위쪽 고정 보스 막대가 떠 있는 동안은 어떤 도움말도 띄우지 않는다. 떠 있던 도움말은 대기열 앞으로 돌아가 끝난 뒤 다시 처음부터 보인다.
- 곰 등장 문구가 지역 이름과 겹침: 등장 문구(`flash`)가 뜨면 남아 있던 지역 이름을 내린다.

## 2026-11-27 · 3D 단련 작업대

- 0.3 단련의 검·모루·망치·손이 게임 카메라 뒤에 놓이던 현상을 수정했다. 결과 후 다시 단련하면 새 프레임부터 3D 작업대를 표시한다.

## 2026-11-27 · 전투 손맛·성장 보상 (1127-combat)

- 적중 순간 짧은 히트스톱(0.045~0.17초, 처치·강공격일수록 길게)과 카메라 킥을 넣었다(움직임 줄이기면 킥 없음). 강공격 3타는 0.3에서 타당 +8.
- 회피 반격: 적의 일격을 구르기로 피하면 2초 동안 세 번까지 +14. 첫 사냥에서 일반 공격만 6번 하면 강공격 안내, 강공격 마무리는 칭찬과 경험치 +50%.
- (되돌림, 11/27 22:34 사용자) 전투 중 회피를 누르는 순간 구르게 했던 변경을 취소했다. 회피·질주 버튼은 전투 안팎 모두 짧게 떼면 회피, 길게 누르면 질주다. 조작 방식은 사용자 승인 없이 바꾸지 않는다.
- 곰 HP 650→580, 피해 ×0.7→×0.6, 공격 사이 0.3→0.75초, 큰 공격 앞 0.3초 예고. 홉고블린 HP 780→700, 피해 48→44, 큰 내려치기 앞 0.3초 예고.
- 레벨마다 최대 체력 +10·공격력 +1(레벨에서 계산, 이전 저장도 같은 값). 레벨업 배너에 오른 능력치 줄. 모의: `scripts/v03-bear-duel-sim.mjs`.

## 2026-11-27 · 첫 플레이어 평가 대응: 1장 이야기·길 안내 (chapter)

- 반복 설명 덜기(양아버지가 편지·"끝난 뒤에 들었다"를 되풀이하던 줄 → 엘레나·요아힘과의 관계 한 줄), 할리안의 동기는 검의 어릴 적 기억과 갑옷 안감의 촌장 쪽지로 보여 준다(단정 없음).
- 촌장 사냥은 늑대 2 + 여우 1(할당량 `quota`), 곰은 등장 독백·제프리의 "헛치게 한 다음 치세요"와 처치 보고 뒤 보상 택1(가죽 갑옷/회복약 3/240 G, 선택 id 저장).
- 숲 보고 왕복 제거: M07 보고·M12 동안 제프리가 동굴 앞(22,-34)에 와 있다(`NPCS during/absent`, 방어전은 마을에서만). 홉고블린 진영 26,-32 → 8,-33(동굴 포털·도착점·주요 경로에서 14.6 m 이상).
- 제프리 마을 자리 -5.2,5.6(상자 더미 안) → -5.8,6.3. 전달 의뢰(S03·S06)는 물건이 없으면 빛무리가 멧돼지 둔치·동굴 구울로, 구울 사슬 고리 확정 드롭. 우두머리 늑대 의뢰는 `alpha-wolf.r8` 개체만 센다.

## 2026-11-27 · 폰 HUD 정리(플레이어 평가 844×390 UI 7점 후속)

- 교전 중에는 퀘스트 패널을 목표 한 줄(남은 수는 잘리지 않음)로 접고 쪽 넘기기 줄·제목을 숨긴다. 마지막 교전 1.6초 뒤 다시 펼친다(`html[data-v03-combat]`, 바뀔 때만 씀). 스태미나 줄은 체력 막대와 3px 띄우고 25% 미만이면 주황.
- 피해 숫자가 왼쪽 HUD·고정 보스 막대·미니맵 위에 겹치지 않게 비켜 놓는다(`damage-keep-out.js`, 크기 변화 때만 측정, 0.2는 그대로). 짧은 가로 화면에서 한 단계 작게.
- 전투에 막힌 대상 안내는 ✕ 표시의 닫힌 안내판으로 보이고 눌러도 아무 일이 없으며, 같은 이유를 퀘스트 목표 아래에도 한 줄 보인다.
- 상점: 짧은 가로 화면에서 제목·골드·탭·닫기를 한 줄로, 물건 5개 이상은 2열로 놓아 844×390·667×375에서 대장간 7종이 스크롤 없이 보인다. 스크롤이 남는 목록은 가장자리에 그림자.

## 2026-11-27 · 실제 화면 플레이 검수 후속: 대장간 3D 작업대, 전투 중 막힌 조사 안내

- 대장간 작업대의 착용 무기·잉크 복사본이 원본 metadata를 갖도록 했다. 캐릭터 재질 bind 훅이 `metadata.characterStyleGroup`을 읽다 예외가 나 2D로 떨어지던 것(아스트라 브라우저 검수 재현). 시험 `v03-forge-bench-metadata`.
- 퀘스트 대상·증거가 손 닿는 거리인데 근처 적과 교전 중이면 버튼 자리에 "주변의 적을 먼저 물리치세요"(5개 언어)를 보인다(누를 수 없음). 홉고블린 뒤 주술사가 남아 동굴 흔적이 안 열리던 오해.

## 2026-11-27 · 전체 플레이 검수에서 발견한 시작 및 재시작 차단 수정

- 0.3 압축 2K의 새 glTF·KTX2 파일 크기를 시작 다운로드 계획에 등록했다.
- Chrome이 CacheStorage 스트림 쓰기를 거부하면 정상 HTTP 로더로 이어간다. 실제 본문 손상은 계속 오류로 처리한다.
- 사망창의 재시작 중 이전 전투 해제 알림이 창을 다시 열지 않게 막았다.
- 2장 성소에서 이전 장의 엘레나 시신이나 1페이즈가 남아 있으면 퀘스트가 요구하는 2페이즈를 다시 준비한다.

## 2026-11-27 · 전체 플레이 검수: 첫 싸움 이어하기 막힘 수정, 완주 시험 추가 (화면 미확인)

- 진행 불가: M00 늑대 싸움 중 저장된 기록을 이어하면 싸울 적이 0이었다(습격 늑대는 새로하기에서만, 평원 무리는 M00 뒤에 나옴). M00 fight에 `summon`(회색늑대 1)을 달아 이야기가 플레이어 옆에 부른다. 새로하기는 습격 늑대가 살아 있어 추가 소환 없음.
- 옛 저장(M07 이후)의 M06 의뢰 경험치가 두 번째 불러오기에서야 들어오던 것을 첫 불러오기에서 넣는다(`recordedQuestIds`, 중복 없음).
- 1장이 끝난 뒤 열린 의뢰가 있어도 빛무리가 꺼지던 것: 패널 첫 의뢰로 안내한다. 2장 목표 '청년'→'제프리'(5개 언어), 영어 방어전 'Fiends left: {left}'.
- `tests/v03-playthrough.test.js`: 실제 부팅·이야기·의뢰·방어전·경제로 새로하기→1장(의뢰 8개)→2장 완주, 모든 단계 이어하기, 옛 저장 23지점, 5개 언어 문구, 마을 서비스.

## 2026-11-27 · 배포·데이터 정합 검수 (audit, 화면 미확인)

- 공개본 32d665a7의 CI 복원 집합(추적 public + 배포 목록 + 번들)과 0.3이 요청하는 자산을 대조: 빠진 것 없음. 로컬 작업 폴더 public에는 git의 매니페스트 3개·gltf 9개가 없다(로컬 개발 서버에서만 404).
- 옛 대장간 게이지 CSS(`town-shop.css`의 `.mf-forge*`·`.is-forging`)와 안 쓰는 문구 10개(`shop.grade.*`·`shop.temperNote`·`shop.gauge`·`shop.forgeHelp/Speed/Tap/Wear`, 5개 언어) 제거. 작업대에 키보드 초점 테두리(`.mf-bench:focus-visible`)를 옛 화면처럼 둠.
- 진단 상세 창·소환 기준 시험 실패는 시험 fixture가 `townServices` 등을 빠뜨린 탓(런타임 문제 아님). fixture를 고침. `leak-probe.mjs`는 모르는 `PROBE_MODE` 값을 알린다.

## 2026-11-27 · 숲 진영이 빈 채로 남지 않게 (원인 미확정, 화면 미확인)

- 폰 보고(숲 95초 동안 적 0)를 node에서 재현하지 못했다(실제 진영·적 팩토리·이야기 M07로 기준·공개본 모두 생성됨). 그래서 막힐 수 있는 두 곳을 닫고 기록을 남긴다: 끝나지 않는 적 생성 1건이 60초 뒤 풀리고, 진영 모듈 로드 실패는 5초 뒤 3번까지 다시 시도한다.
- 프레임 기록 probe에 `camps`(진영 준비·생성 대기·실패 수·마지막 오류)를 넣었다. 다음 기록에서 원인을 바로 본다.

## 2026-11-27 · 성능 2차: 적응 단계 갇힘 해소, 진영 몬스터 가림막 안 준비, 배우 원본 보관

- 적응 단계: 다음 프레임이 시간을 메운 늦은 프레임(두 칸 합 2.2배 이하)은 느린 프레임에서 뺀다. 시작은 저장 단계보다 한 단계 가볍게. S23 기록 재구성 재현에서 기존 규칙은 단계 4 고정, 새 규칙은 76초에 올라감.
- 지속 감속(평균 간격 1.5배 초과 10초) 단계 2개 추가: 배우 그림자 12m·평원 시야 1.4·마을 범위 0.85 → 그림자 끔. 해상도는 그대로. 변경 이력 20건은 `metadata.adaptive`.
- 숲·동굴 진영 몬스터 종을 방문 시작 때(가림막 안, 4초 상한) 숨긴 개체로 준비하고 원본을 방문 동안 유지. Node: 준비 뒤 등장·재등장에서 새 셰이더 0.
- 마을 등장인물 원본을 놓을 때 한도 안에서 보관(PC 256 / 안드로이드 128 / iOS 0 MiB, 0.3만). Node: 2번째 방문부터 7명 준비 222~311ms → 20~37ms. 상세는 인계 `1127-perf2/PERF2-1127.md`.

## 2026-11-27 · 제프리 선택의뢰 W01 "마물들이 몰려오고 있어요" 10단계 방어전 (화면·난이도 미확인)

- 옛 메인 M05 목책 방어를 제프리(`youth`)의 선택의뢰 `W01`로 옮김(곰 M04 뒤 수령). 단계마다 말을 걸어 시작, 목책으로 고블린·궁수·홉고블린이 동시 최대 6마리씩 몰려옴. 표·보상은 `chapter1.js` W01 `stages`.
- 새 `src/v03/defense-waves.js`: 마을 방문 단위 습격(숲 적 팩토리 재사용, 종별 원본 공유, 대화 중 숨김 준비)과 이야기 쪽 진행(깬 단계 저장, 단계 보상 영수증, 패배 시 말 걸기 전 상태로 복원, 마을 이탈 시 취소).
- 패배는 사망 화면 대신 위치·체력·스태미나·회복약·장비 내구도를 대화 시점으로 되돌림(main.js 사망 분기에 `world.v03.interceptDeath` 한 줄). 시험 `v03-defense-waves*.test.js`.

## 2026-11-27 · 대장간 단련을 1인칭 작업대와 원형 파동 판정으로 (사용자 검수 "효과·배경음 없음, 밋밋함"; 화면은 검토 페이지로만 확인)

- 단련 화면: 모루 위에 단련하는 장비(착용 중인 검·방패는 실제 모델, 그 밖은 임시 블록), 왼손이 쥐고 오른손 망치가 내려친다. 게임의 scene·카메라로 그리고(새 Engine·Scene·루프 없음), 준비 실패·미준비면 같은 고리의 2D 작업대로 바뀐다.
- 판정: 좌우 게이지 대신 검 중앙의 고리가 커졌다 작아진다. 색 검정→회색→녹색→노랑이 곧 판정(실패/아쉬움/성공/대성공). 시간·구간은 11/26 규칙 그대로(망치 속도 = 파동 속도, 시도마다 5%↑, 구간 고정; `FORGE_RULES.zoneShrink`로 구간 축소 전환 가능).
- 결과 규칙: 대성공은 최대 내구도를 깎지 않고, 아쉬움(구 '보통')은 굴린 값의 절반(올림)만 깎는다. 성공·실패는 그대로. 이 때문에 단련 시험의 내구도 기대값(대성공·보통이 섞인 경우)을 새 규칙으로 고쳤다.
- 연출: 불꽃(판정별 수)·모루 섬광·검신 달굼 빛·화면 흔들림, 결과별 금빛 폭발/녹색 빛/회색 연기/금 가는 표시와 큰 글자·수치 변화. 소리는 `forge:*` 이벤트 자리(타격은 기존 parry/block/land, 대성공 critical 재사용, 작업대 배경은 승인 대기). 단련 중에는 게임 소리를 멈추지 않는다.

## 2026-11-27 · 1장 귀향 흐름과 재회 대사 (story 작업, 화면은 미확인)

- 메인 줄을 사용자 흐름대로 다시 짰다: 여관 주인 → 양아버지(M10) → 촌장 짐승 3(M03) → 양아버지·제프리·곰(M04) → 약초사·촌장 추궁(M11) → 마물의 숲 증거 3·홉고블린·흔적·제프리(M07) → 마녀의 동굴 조사(M12) → M08·M09. M02(세 증언)·M05(마을 습격)는 뺐고, M06 우두머리 늑대는 같은 id의 마부 선택의뢰로 옮겼다. 이유: 사용자 검수(귀향이 드러나지 않음, 흐름이 매끄럽지 않음).
- 주민 7명은 저장마다 첫 만남 1회만 3년 만의 재회 대사(`NPCS greet`, 퀘스트 대사 앞에 붙음, 상점 주민은 메뉴 앞). '청년'은 정찰병 '제프리'. "늘 앉던 자리"처럼 최근까지 드나든 듯한 문장을 고쳤다.
- 저장 형식 2(`{v:2,id,…}`, 퀘스트 id 기준). 옛 색인 저장은 `quest-migration.js`가 가장 가까운 새 지점으로 옮긴다(보상 영수증·금화 출처가 같은 id라 중복 지급 없음). 대응표: `.cache/handoff/opus-wip/1127-story/STORY-1127.md`.
- 숲의 증거·흔적은 임시 상자(`placeholder-actor.js` box), 홉고블린은 기존 `hobgoblin-boss`. 요청 목록은 ASSETS.md.

## 2026-11-27 · 레벨업·보상 연출 (화면은 헤드리스 WebGL 검토 페이지로만 확인)

- 레벨업: 글자 알림 대신 발밑 금빛 고리 2겹·빛기둥·빛 알갱이 40개(한 메시·한 번 그리기, 쉬는 동안 0회) + 별빛 강타 전신 발광 재사용(느린 시계로 약 0.9초), 1.9초에 끝남. HUD는 LEVEL UP·Lv N·경험치 막대 터짐·스킬 포인트 줄·가장자리 금빛. 여러 레벨은 한 번(최종 레벨), 대화·컷씬·로딩 중에는 끝난 뒤.
- 퀘스트·선택의뢰 보상: 기존 보상 문구 아래에 금화·경험치가 올라가는 칩과 아이템 아이콘이 튀어나오는 칩, 짧은 금빛 터짐. 줍기 알림은 아이콘 튐과 금빛 한 줄 지나감만 덧입힘.
- 움직임 줄이기: 번쩍임·광선·전신 발광·확대 없음, 배너와 수치는 유지. 소리 자리는 `reward-cues.js`의 `levelup`·`quest:complete`(새 음원은 미연결).

## 2026-11-27 · 선택 의뢰 쪽 넘기기·빛무리 대상·여관 선택창·캐릭터 텍스처 2K (화면은 검토 페이지로만 확인)

- 퀘스트 패널을 쪽으로 나눴다: 1쪽 메인, 그 뒤 수령한 선택 의뢰(수령 순). 터치는 좌우로 밀기, PC는 작은 화살표와 [ ]. 위쪽에 "선택 의뢰 N"과 쪽 점. 고른 쪽은 기록에 id로 저장(사용자 요청: 마지막에 받은 의뢰 하나만 보였다).
- 빛무리는 퀘스트 패널에서 고른 쪽의 현재 단계를 안내한다(기본 메인). 선택 의뢰: 처치=지도 출구/짐승, 대화·전달=대상, 마을 작업=약초사·대장장이·파는 사람, 정할 수 없으면 의뢰인.
- 여관 주인도 대장장이·약초사처럼 인사 한 줄 + [대화하기 / 숙박 / 대화 종료]. 휴식은 숙박을 골랐을 때만(전에는 대사만 들어도 휴식이 실행됐다). 의뢰 대사는 대화하기에 표시를 달고 먼저 처리.
- 캐릭터 텍스처 설정 항목 추가(2K / 4K, 4K는 지원 기기만, 다음 접속부터). 압축 2K 세트가 준비되면 2K 기본(PLAYER_2K_KTX2에 이름만 넣으면 됨), 지금은 압축 4K 기본 유지(있는 2K는 RGBA라 GPU 추정 80→128MiB). 저장 키 moonforest:player-texture:v1, 진단 playerTextures.textureDetail.

## 2026-11-27 · 승마 달리기와 쾌속 질주(들이받기) 분리 (실게임 화면은 미확인, 효과는 헤드리스 WebGL 대역 장면으로 확인)

- 탑승 중 회피 버튼·Space 길게 = 말 달리기(×1.35, 효과·판정 없음), 공격 버튼·J·클릭 = 쾌속 질주(2.4초, 15m/s, 달리기의 1.45배 이상). 이전에는 둘 다 질주였다(사용자 검수).
- 질주 중 말 앞쪽에 닿은 적은 30~50 피해를 질주당 한 번 받고 진행 방향으로 나가떨어진다(일반 적은 기존 강공격 넉다운 경로). 곰·우두머리 늑대·엘레나는 피해와 짧은 움찔만, 보스 패턴 유지. 처치·보상·퀘스트는 칼 처치와 같은 경로, 무기 내구도는 깎지 않는다.
- 질주 연출: 출발 충격 고리·섬광, 카메라 FOV 킥, 화면 가장자리 속도선, 바람선 4줄·금빛 줄기·앞발 먼지, 충돌 버스트, 감속 먼지. 움직임 줄이기에서는 속도선 끔·카메라 킥 1/4.

## 2026-11-27 · 성능 조사(S23 20분 기록): 진단 필드 추가, 누수 검사 확장 (동작 변경 없음)

- 누수 왕복 검사(대평원↔마을 4회, 탄 말·별빛 발광 포함)에서 지난 방문의 `prepared`는 남지 않았다. `leak-probe.mjs`에 `PROBE_MODE=horse,aura`, `PROBE_TARGET` 추가.
- 다음 실기기 기록에서 멈춤 원인을 가르려고 진단만 추가: 전체 GC 시각(`gcCanary`, `probe.gcFinalized`), 준비 예산 초과 시각(`recentOverruns`), 파일별 애니메이션 키(`animationCompaction.files`), 해제 관찰자 종류(`disposeObserverKinds`).
- 분석·가설·A/B는 인계 폴더 `1127-perf/PERF-1127.md`.

## 2026-11-27 · 물약 안내 카드 한 줄 맞춤 (화면은 검토 페이지 글꼴 측정으로만 확인)

- 물약 안내 카드의 조작 줄·설명 줄이 한 줄을 넘던 것을 줄였다(ko 터치, en 키·터치·설명, ja 키·설명, vi 키·터치; zh는 그대로). 공개본에서는 폰 카드(320px)에서 ko·en·vi 터치 줄이, PC 카드(380px)에서 ja 키 줄이 두 줄로 넘어갔다. 고친 뒤 5개 언어 전 카드가 PC·폰 카드에서 한 줄(가장 넓은 줄 85%), `v03-ui-scale` 통과.

## 2026-11-26 · 글자 크기·터치 영역과 설정 창 톤 (화면은 검토 페이지로만 확인)

- 0.3 화면 글자 12px 미만 제거, 휴대폰(터치)에서 본문 13px·누르는 것 44px(가방 상세 소제목·단련 판정 칸은 본문 크기, 단련 판정 칸은 짧은 가로 화면에서 게이지 아래로), 설정 창을 0.3 초록·금선 토큰으로 통일(0.2는 `html[data-edition="moonforest-0.3"]` 아래 덮어쓰기라 그대로). 이유: 감사 "화면·조작"의 DESIGN.md 기준 위반.

## 2026-11-26 · 첫 실행 명료성과 접근성 (화면은 대체 렌더로만 확인)

- 기록이 있으면 타이틀 첫 항목이 "이어하기 · 장·퀘스트·장소"(불러오기 문구는 en/ja/vi/zh에서 Load로 분리), 설정에 "접근성"(글자 크기 보통/크게 = `--mf-text-scale` 1.15, 움직임 줄이기 켜짐/꺼짐/기기 설정, 진동) 묶음과 성능 진단의 "조작 버튼 뒤 흐림 끄기"(`?hudblur=0`, 기록 metadata.hudBlur), 공개 0.3 페이지에서 피격·사망 시험 버튼과 소환 버튼을 만들지 않음(`?dev=1`·개발 서버에서만). 이유: 감사 "화면·조작"·아이디어 12.

## 2026-11-26 · 슬롯 내보내기·빈 슬롯 복원 (실기기 미확인)

- 타이틀 슬롯 화면에서 찬 칸은 "내보내기"(`.mfsave` JSON, SHA-256 + 간이 해시), 빈 칸은 "파일에서 복원"(파일 선택·붙여넣기 → 요약 확인 → 빈 칸에만 전부-아니면-전무 기록). 이유: 이어하기는 백업이 아니다(iOS 7일 저장소 삭제·기기 변경). 새 모듈 `src/v03/save-transfer.js`·`.css`, 기록 뒤 한 번 `navigator.storage.persist()`.

## 2026-11-26 · 별빛 강타 차징 중 전신 금빛

- 사용자 요청: 차징 때 검만 빛나던 것을 전사 전체로 넓혔다. 부위별 가산 껍질(금빛 채움+넓은 테두리, 6개)과 등 뒤의 부드러운 타원 후광 1개를 차징·발동 동안만 그린다(`src/v03/starfall-aura.js`). 목·귀·끈처럼 게임 거리에서 차이가 없는 작은 부위는 제외했다.

## 2026-11-26 · 별빛 강타 바닥 균열 재작업

- 바닥 균열을 착탄마다 시드로 새로 깨지는 충격망(`src/v03/starfall-cracks.js`: 곧게 꺾이는 방사 균열 5·7·9개, 갈래, 끊긴 다각형 고리, V자 골과 별빛 열, 3.2~5초 닫힘)으로 바꾸고 범위를 피해 반경의 1.45→2.1배로 레벨에 따라 키웠다. ad2fbbaf의 외곽선형·da3cca4c의 작은 균열을 대체하며, 지면색·동굴 파편색은 맵 상수에서 얻는다. 섬광·고리·파편 모양과 시간, 3회 그리기는 그대로다.

## 2026-11-26 · 모델 적재 시한 초과 진단

- 지도 모델 적재가 시한을 넘기면 진단 기록 `failure.modelWait`에 멈춘 단계(prefetch·container·materials·outlines 등)·경과·로더 진행 수와, 셰이더 대기였다면 준비 안 된 서브메시·BRDF LUT·미준비 효과 요약(원시값만)을 남긴다. 동작·화면 문구는 그대로다(2026-11-26 대평원 village-approach 45초 정지 기록이 H1~H4를 가르지 못함).

## 2026-11-26 · 플레이 화면 UI 톤 통일 (화면 미확인)

- 상단 말 버튼과 기승 질주·하차 버튼을 아틀라스 화풍의 새 래스터(`src/v03/art/menu-press-ride-1x4.png`, `combat-press-ride-2x4.png`)로 바꾸고 가방·공격 버튼과 같은 스프라이트 층·눌림 프레임으로 돌린다. 키캡 하나(E·PC 전투 키·물약 번호·W/A/S/D, 0.1 파랑 제거), 포커스 링 하나(#f1d99a, 플레이 HUD 버튼은 마우스·터치 뒤 포커스를 놓음), 전체화면 둥근 선, 상점·장비 카드·확인창을 초록-먹 패널로, 메뉴 글꼴 통일, 마부 전용 원화. 이유: 추가 시기마다 굵기·색·글꼴이 달랐다(사용자).

## 2026-11-26 · 상점 주민 대화창 통일 (화면 미확인)

- 대장장이·약초사도 다른 주민과 같은 창(원화 + 이름 + 인사 한 줄)으로 연다. 선택지는 세로 목록 대신 "다음/닫기" 자리에 같은 모양의 버튼 한 줄로 둔다(대화하기 / 상점 / 장비 재련 / 대화 종료). 세로 목록이 원화를 가렸기 때문이다.
- 선택지 문구를 짧게 바꿨다(5개 언어). 인사 대사 `smith-menu`·`herbalist-menu`를 새로 넣었다. 기존 idle 대사는 "대화하기"에서 다시 나오므로 겹치지 않게 했다.
- 2차(같은 날, 사용자 반려 반영): 선택 버튼은 "닫기" 버튼과 같은 규칙(크기·여백·글자)을 그대로 쓰고 오른쪽 아래에 나란히 둔다(대화 종료가 닫기 자리). 상자 아래 여백을 두 상태에서 같게 하고 본문은 두 줄 높이를 확보해, 인사 → 대화 → 선택지로 오갈 때 상자 크기가 바뀌지 않는다.
- 네모 E 표시를 없애고 이름 줄 오른쪽에 작은 글자("E 다음/닫기", "WASD 이동 · E 선택")로 키를 안내한다(터치에서는 숨김). 터치에서는 키를 쓰기 전까지 선택 강조를 보이지 않는다.
- 대화창은 닫을 때 다음 화면 갱신 직전까지 기다린다. 그 사이에 같은 창으로 대사나 선택지가 이어지면 닫지 않는다(그림·상자가 다시 나타나는 깜박임 제거).
- 대장장이 원화가 없어 빈칸이던 것을 대장장이 시트(`driver.webp`)로 연결했다. 새 마부 원화가 나올 때까지 마부와 같은 그림을 쓴다.

## 2026-11-26 · 별빛 강타 차징 피해와 착탄 가시성

- 버튼을 놓은 순간의 게이지가 각 타의 피해를 결정한다. 기본 강공격을 100%로 두고, 레벨별 완충 피해는 120·140·160·180·200%다. 5레벨 반충전은 150%이며, 훈련 허수아비의 숫자도 실전 정면 타격과 같은 방식으로 반올림한다.
- 공개판에서 지면 효과가 사라진 원인은 WebGL 2 셰이더의 예약어 충돌이었다. 변수명을 바꾸고 배포 검사에서 야외·동굴용 검광과 지면 효과의 셰이더를 링크한다. 균열은 착탄 첫 프레임에 열리고, 금빛 섬광과 파편이 대상 바깥으로 퍼진다.
- 동굴에서는 균열이 시야 경계를 걸쳐도 보이는 부분은 남도록 기존 동굴 안개 마스크를 적용한다. 차징 중인 검의 가시성도 현재 손과 칼끝의 위치를 기준으로 판정한다.
- 착탄 직후 섬광과 충격파가 지나간 자리에 어두운 단면이 드러난다. 균열 가장자리의 금빛과 떠오르는 별이 먼저 식고, 남은 틈은 4~5초 사이에 좁아지며 닫힌다. 충전량에 따라 돌이 튀는 높이, 가지 수, 빛의 세기가 달라진다.

## 2026-11-26 · 별빛 강타의 정면 착탄과 지면 연출

- 적이 없을 때 캐릭터 정면으로 내려찍는다. 도달한 적이 있으면 그 적을 중심으로 피해와 균열을 배치한다. 별빛 강타의 돌진 탐색 거리를 1.5배 늘렸다.
- 차징은 처음 누른 뒤 실제 시간 3초에 가득 찬다. 완충 시 차징 슬로우가 끝나며, 손을 놓을 때까지 준비 자세를 유지한다. 차징에 더해지는 최대 시야각 감소를 20%에서 10%로 낮췄다.
- 지면 균열의 폭과 갈래를 늘리고, 착탄 시 더 큰 파편이 멀리 튀게 했다. 진동을 지원하는 모바일에서는 착탄 순간 55ms 동안 한 번 울린다.

## 2026-11-26 · 별빛 강타 조작과 타격 지점

- 공격 버튼에서 손을 뗄 때까지 도약 준비 자세를 유지한다. 손을 놓으면 기존 조준 규칙에 따라 적에게 접근해 적 주위에 3타를 가한다.
- 차징 시 카메라가 더 가까워지고 칼날을 향해 별빛이 모인다. 최대 차징의 추가 시야각 감소는 34%와 26% 검수를 거쳐 20%로 조정했다. 칼날의 빛은 점점 밝고 넓어지며 타격 지점에는 지면 균열이 5초간 남는다. 바닥의 피격 범위 원은 제거했다.
- 로컬 검수에서 여우를 때린 직후 투명 효과 정렬이 중단되던 오류를 수정했다. 지면 흔적을 일부만 그릴 때도 타격 위치와 지형 높이에 맞는 경계를 제공한다. 캐릭터를 다시 불러올 때 이전 착탄 효과도 함께 비운다.

## 2026-11-26 · 승마 유지와 물약 슬롯, 별빛 강타

- 대화·안내와 적의 추격 중에도 말을 타거나 부를 수 있다. 기승 중 F 또는 방어 자리에 표시되는 말 버튼은 하차, Space는 달리기다. 피격으로 HP가 줄거나 곰·늑대에게 잡히면 낙마한다. 잡혔을 때 말은 쓰러진 뒤 흐려진다.
- 가방에서 물약을 네 슬롯에 등록한다. 키보드 1~4는 해당 슬롯을 사용한다. 모바일에서 물약 버튼을 길게 눌러 고른 물약은 1번이 되고 앞에 있던 물약은 한 칸씩 밀린다.
- 강공격을 강화하는 선택 스킬을 검술 트리에 추가했다. 1~5레벨에서 피해(검 공격력 포함)와 착지 폭발 반경이 120~200%가 된다. 차징 중 흰 피격 표시와 피해는 유지하고 넘어짐·잡기에는 취소된다. 검의 빛, 발밑 게이지와 범위 테두리를 표시한다. 기본 강공격과 별빛 강타 모두 방어 중인 적에게 BREAK를 표시하고 피해를 준다.

## 2026-11-26 · 상점 키보드 결제와 지역 이동 재시도

- 상점에서 W/S로 고른 상품 행에 키보드 초점을 둔다. A/D로 수량을 바꾼 뒤 Enter를 누르면 한 번 결제하고 목록으로 돌아간다.
- 지역 로딩을 재시도해도 최초 출발지를 기억한다. 이동 성공 직후 길이나 포털로 그 지역에 돌아가려 하면 같은 확인창이 뜬다.

## 2026-11-26 · 말 호출, 되돌아가기 확인, 상점 수량 구매, 대화 선택지, 단련 개편 (사용자 요청 10:41)

- 말 호출: 카메라 뒤 진입로가 막혀 있어도 말이 설 수 있는 접근로를 찾고, 그래도 없으면 전사가 0.28초 동안 말이 설 수 있는 쪽으로 돈다. 마을 출구 도로의 방향·카메라 128가지 조합이 모두 통과한다(이전 60~120).
- 지역 도착 후 조작할 수 있게 된 때부터 3초 안에 방금 떠난 지역으로 나가려 하면 "○○ 지역으로 다시 이동하시겠습니까?"를 묻는다(0.3 전용, 미니맵 이동은 묻지 않는다).
- 모든 상점: 이름·가격 옆에서 수량을 고르고 항상 하단에 있는 버튼 하나로 구매·판매·제작한다(탭 3개). 키보드는 W/S 이동, A/D 수량, Enter 확정. 장비는 한 번에 1개, 소모품·재료는 99개까지.
- 대장장이·약초상은 "대화하기 / 상점 이용 / (장비 재련) / 대화 그만하기" 선택지로 시작한다. 상점은 대화 뒤에 자동으로 열리지 않는다. 선택지는 뜬 뒤 0.25초 동안 입력을 받지 않는다.
- 단련: +N은 시도 횟수(최대 +20)이며 시도마다 저장된다. 검은 실패 0·보통 +1·성공 +2·대성공 +3, 방패·갑옷은 0·0·+1·+2, 축복받은 장비는 대성공만 +1 더. 시도마다 최대 내구도 −3~−6(4가 50%, 하한 32). 판정 구간은 고정이고 망치는 횟수마다 5%씩 빨라진다. 제작 장비는 10% 확률로 축복받는다. 이전 저장의 +N 장비는 수치를 그대로 유지한다.

## 2026-11-26 · 프롤로그 마차 일행과 첫 전투

- 영상이 끝난 뒤에도 첫 장면을 준비 중이면 안내를 표시한다. 모델을 읽지 못하면 같은 장면에서 재시도하거나 타이틀로 돌아갈 수 있다.
- 준비한 마차·말·마부는 첫 카메라 장면에 인계한다. 지도에 원래 배치된 마차는 연출용 마차가 준비됐을 때 숨긴다.

## 2026-11-25 · S23 목책 전투와 마을 재방문

- 같은 탭에서 지역으로 돌아오면 이전에 측정한 캐시 비용을 이용해 목적지 파일을 조회한다. 축출된 파일은 다시 받으며 조회가 느린 기기는 전체 목록 방식으로 돌아간다.
- 목책 경고 대화 중 해당 침공에 쓸 고블린 원본 하나를 준비한다. 준비와 대화가 겹쳐도 대화가 끝나야 적이 나타난다.
- 4K ASTC·BC7을 지원하는 기기는 마을 대장장이 색상에 4K 압축 텍스처를 사용한다. 그 외 기기는 기존 4K JPG를 사용한다.
- 고삐 양손의 공통 관절 계산을 줄였다. 진단 기록에는 지연이 발생한 지역과 해당 시점의 스트리밍 통계를 남긴다. [S23 실기기 기록 분석](../Reports/2026-11-25/S23-1717.md)

## 2026-11-25 · 성능 기록이 멈춘 부분의 이름을 남긴다 (S23 17:04 기록 판독)

- S23 기록에서 세계 갱신 226ms·98ms, 그리기 제출 64~143ms 프레임이 있었지만 어느 부분인지, 새 셰이더가 만들어졌는지 기록에 없었다. 원인은 아직 미확정이다.
- 기록 항목 추가(진단을 켜고 수집 중일 때만): `worldCameraMs`·`worldRangeMs`(몬스터 표시 범위·동굴 안개)·`worldOcclusionMs`(나무 가림)·`worldVisibilityMs`(마을 가시성·풀밭), 처치 보상 처리 `defeatMs`, 게임 프레임 안의 WebGL 셰이더 컴파일 요청 횟수 `shaderCompileAttempts`와 직전 프레임이 끝난 뒤의 횟수 `shaderCompileAttemptsBetweenFrames`. 그 프레임에서 가장 느린 몬스터에는 길찾기 시간·새로 시작한 애니메이션 수·화면 밖 휴면에서 깨어났는지·원거리 여부·모드 전환을 함께 남긴다(`slowFoe.navMs/animatablesAdded/woke/far/modeFrom/mode`).
- 셰이더 횟수는 수집 중 Babylon WebGL 컴파일 이벤트를 받으면 증가한다. 일시정지·지역 전환·엔진 교체 시 구독과 관측 이력을 정리한다. 컴파일 요청이 있었던 프레임에는 캐시에서 새로 관측된 Effect 이름을 `context.recentShaderEffects`에 최대 12개 남긴다. 관측한 Effect는 약한 참조로만 추적한다. 이벤트가 이름을 제공하지 않으므로, 이 목록만으로 특정 셰이더의 컴파일·링크 성공이나 GPU 시간을 판정할 수 없다. `drawCpu`의 호출 수에는 같은 요청이 포함될 수 있다.

## 2026-11-25 · 말 부르기와 승하차

- [실제 승차 시범의 두 번째 영상](https://www.embryfamilyhorsesandtack.com/post/training-day-fred-the-roany-walker) 39~41초를 참고해 승차 후반 오른다리 궤적을 조정했다. 부츠가 안장 뒤를 넓게 돌아간 뒤 말 오른쪽으로 내려온다.
- 하차할 때도 오른 부츠가 안장 뒤로 긴 원호를 그린다. 부츠가 말 왼쪽에 도달하면 오른 무릎이 서서히 굽혀지며 양발 착지 동작으로 이어진다. [US Equestrian 하차 시범 2분 29초](https://www.youtube.com/watch?v=RW09F9ue7a0&t=149s)

- 상태창의 탈것 탭에서 말을 회전·확대하고 털색을 미리 본 뒤 저장할 수 있다. 말 소유권과 털색은 저장 슬롯을 따른다. 이동 배율, 질주 속도, 지속 시간은 실제 이동 설정을 표시한다.

- 승차 초반에는 기수가 안장 쪽으로 가슴을 돌리고 팔꿈치를 낮춰 몸을 지지한다. 하차 착지 때는 망토의 어깨가 고정되고 밑단이 늦게 따라온다.

- 기수의 휘파람과 말 울음·콧김은 실제 녹음을 사용한다. 말이 달리면 질주 발굽 녹음을 속도에 맞춰 재생하며, 기승 중 전사의 보행음은 쉰다.

- 말이 카메라 뒤쪽에서 달려와 감속하면 전사가 왼쪽 등자를 딛고 오른다리를 말 엉덩이 위로 넘겨 착석한다. 하차는 같은 쪽으로 착지하고, 말이 떠나는 동안 전사를 다시 조작할 수 있다. [Rutgers 승하차 안내](https://extension.rutgers.edu/fs349) · [미국 포니클럽 승마 시범](https://blog.ponyclub.org/2021/02/18/how-to-mount-a-horse-safely/)

## 2026-11-25 · 출시 경로와 중단 복구

- 이전 0.3 탭에서 거래해 퀘스트 영수증이 지워진 경우에도 저장된 지급 근거로 완료된 배달을 복구한다.

- 영구 저장소가 차단돼도 전체화면 셸과 맵 로더가 게임을 연다. 다른 탭이 정상적으로 저장한 파일을 유지하며, 평원 몬스터 예산 계산의 임시 정점 배열과 풍경을 해제할 때의 목록 재검색을 제거했다.
- 0.3 퀘스트·의뢰 보상은 비용·재화·경험치와 함께 영수증을 저장한다. 강제 종료 후 다시 불러오면 퀘스트가 그 영수증에 맞춰 진행된다. 타이틀 갤러리는 세 슬롯에서 확인한 장면과 적을 합산한다.
- 자유 시점에서 최대 확대 뒤 더 당기면 왼쪽 방패·오른쪽 무기를 보는 1인칭으로 들어간다. 줄이면 기존 카메라 반경이 복원된다.
- 진단을 켠 퀘스트 대화는 첫 줄·종료·보상·저장을 이전 실행 기록에 남긴다. 설정에서 오디오 크레딧을 열 수 있다.

## 2026-11-25 · 홉고블린과 구울 전사의 보스 패턴

- 홉고블린은 내려찍기·횡쓸기·시간차 2연타를, 구울은 베기·직선 돌진 후 되베기·전방 가드 후 반격을 쓴다. 전사는 방향을 지정하지 않은 공격에서 같은 표적을 향해 돌아서고 전진한다. 낮은 고블린에게는 실제 몸통 관절에 맞춰 무기를 기울인다.

## 2026-11-25 · 숲과 동굴의 적 표시, 보물상자

- 고블린 전사·궁수·주술사의 체력바 기준을 자세에 따라 움직이는 발끝으로 옮기고 작은 몬스터의 막대 너비를 적용했다. 여러 마리가 등장할 때 앞 개체의 체력바가 복사되는 경우를 수정했다.
- 숲의 고블린 네 종과 동굴의 좀비·구울 전사를 기존 몬스터 외곽선 설정에 연결했다. 손에 든 무기도 소유자의 외곽선과 소멸 상태를 따른다.
- 0.3의 보물상자는 열린 뒤 4초간 그대로 있고 마지막 1초 동안 몸통·뚜껑·윤곽선이 함께 흐려진다. 5초에 사라지며 전리품은 그대로 회수할 수 있다.

## 2026-11-25 · 장비 단련과 동물 전리품

- 완벽 +2도 한 번의 단련으로 계산한다. 단련 전후에 재료별 잔량을 표시하고 가방 장비에도 강화 등급을 붙였다.
- 동물의 금화를 제거하고 우두머리 늑대 전용 송곳니와 대장간 제작식을 추가했다. 우두머리 늑대의 입안과 송곳니 위치를 실제 주둥이에 맞췄다.
- 말을 타고 질주할 때 빛무리가 길을 앞서도록 했다. 비탄의 마녀 기본 외곽선 0.40 px·내부선 0.20·밝기 1.30배를 적용했다.

- 2026-11-25 · 미니맵 기호의 사각형 배경을 제거했다. 마을 강아지·고양이·참새·쥐는 보이는 몸 표면을 마스크로 사용해 외곽에만 선을 그린다.

## 2026-11-25 · 몬스터 발밑 체력바와 대장간 단련 창

- 전투 중 일반 몬스터의 이름과 체력바를 화면에 보이는 발 바로 아래에 표시한다. 큰 화면에서는 글자와 막대만 키운다. 주 보스는 기존 화면 상단 체력바를 사용한다.
- 단련 중과 결과 화면에서 망치가 양 끝에 도달해도 가로 스크롤바가 나타나지 않도록 했다. 작은 화면에서는 설명과 버튼이 줄바꿈되며 세로로 스크롤할 수 있다.

## 2026-11-25 · 지역 간 승마, 전리품과 대화 화면

- 마을·대평원·마물의 숲의 포털과 미니맵 이동에서 탄 말을 유지한다. 동굴에서는 말이 밖에서 기다리고 야외로 나오면 다시 탄다. 도보로 떠난 플레이어는 도보로 도착한다.
- 상자와 몬스터의 전리품을 주우면 왼쪽 아래에 아이콘·이름·실제 수량을 표시한다. 몬스터 전리품은 상자와 같은 소품 표시 크기를 쓴다. 금화는 저장 확인 뒤 알린다.
- 말 버튼은 가방 왼쪽, 전체화면은 아이콘으로 표시한다. 상단 설명은 마우스 및 키보드 포커스에 반응한다. 상태창은 인게임과 같은 좌우·상하 회전식과 감도를 사용한다.
- 키보드 대화의 다음·닫기 버튼 바깥 왼쪽에 독립된 E 키 표시를 둔다. 마차 구령을 마부의 친근한 말투로 수정했다. 대화 초상화 9장을 확인하고 NPC 8장의 머리카락 틈과 외곽 흰 배경색을 WebP 자체에서 제거했다.

## 2026-11-25 · 단련은 내구도를 회복하지 않는다 (사용자 11:14)

- 성공은 단계당 최대 내구도 −7(완벽 +2는 −14), 실패는 단계 유지·최대 내구도 −12(7+5), 아깝게는 변화 없음. 최저 32 유지.
- 현재 내구도는 회복되지 않고 새 최대치를 넘을 때만 맞춘다(45/57 → 성공 45/50, 실패 45/45). 이전 규칙(성공 시 가득 채움, 실패 시 현재 −5)을 대체.
- 실패로 잃은 최대치는 장비별 `condition[id].loss`로 저장(없으면 0, 이전 기록 호환). 수리는 낮아진 최대치까지만 채운다.
- 단련 화면: 내구도 칸을 현재/최대로(45/57 → 45/50), 네 구간 문구는 이 장비가 실제로 잃는 값, 결과에 바뀐 내구도. 문구 5개 언어.

## 2026-11-25 · 말 타기와 쾌속 질주, 모바일 페이지 조작

- 마부에게 말을 받은 뒤 가방 옆 말 아이콘 또는 H로 타고 내린다. 탑승 중 공격 버튼·J·왼쪽 클릭은 2.4초 쾌속 질주로 바뀐다. 이동 입력으로 방향을 조절하며 바람선은 말 옆에, 먼지는 뒷발 근처에 표시한다.
- 하차 시 말 전용 장면 참조를 해제하고 재탑승 시 같은 색상 효과를 재사용한다. 성능 기록에서 승마 자세 계산과 브라우저 확대 여부를 확인할 수 있다.
- 아이폰 대화·전투 버튼을 조작할 때 UI까지 커지는 제스처를 차단하고, 짧은 가로 화면 크기에 맞춰 게임 높이를 잡는다. 긴 대화와 목록은 안에서 스크롤한다.

## 2026-11-25 · 대장간 단련 화면 보강 (사용자 10:28)

- 단련 화면에 장비 그림·현재 단계, 공격력(방어력)·최대 내구도의 성공/완벽 시 변화, 비용·소모 재료·보유 수, 네 구간(완벽/성공/아깝게/실패)과 결과를 표시한다. 결과는 같은 화면에 남고(불꽃·망치 내리침), 버튼은 0.45초 뒤에 눌린다.
- 멈추기 버튼을 없애고 모달 어디든 터치·클릭(Space/Enter)으로 내리친다.
- (10:43 피드백) 망치 속도는 모든 단계에서 같고, 대신 단계마다 판정 구간을 3%씩 좁힌다(`FORGE_RULES.zoneShrink`, +12에서 64%). 판정은 단련 전 단계로 한다(`gradeStrike(position, level)`, town-economy 한 줄). 게이지는 가운데 노랑 → 초록 → 검정으로 끊김 없이 이어지고(10:49), 실패 구간은 검정.
- 표시는 transform만 매 프레임 바꾸고, 가운데 빛만 opacity로 깜박인다. 결과 뒤 애니메이션 프레임·타이머는 멈춘다.

## 2026-11-25 · 1장 성장·패시브 및 내구도 표시

- 몬스터 처치와 퀘스트 완료로 경험치를 얻고 최대 20레벨까지 성장한다. 상태창과 저장 슬롯에 레벨이 보인다. 100 G로 배분한 스킬 포인트를 회수할 수 있다.
- 무기는 기본 접촉 10회마다 내구도 1을 소모한다. 무기 손질을 배우면 접촉 간격이 늘어난다. 착용 무기의 투명 아이콘·현재/최대 수치와 가방 파손 표시를 추가했다. 파손과 수리 시 표시가 갱신된다.

## 2026-11-25 · 동굴 모바일 시야 (로컬)

- 안개가 현재 위치에서 길잡이 빛무리의 중심을 판정하도록 수정했다. 동굴을 재방문해도 본체가 빛가루를 따라간다.
- 비탄의 마녀가 팔·다리를 몸 앞에 겹칠 때 가까운 팔다리의 윤곽을 표시하고, 몸이 피격으로 밝아져도 윤곽의 대비를 유지한다.

## 2026-11-25 · 무기 파손 안내 (아스트라 #210·#217, 사용자 09:41·09:58)

- 재현: 강화 1단계마다 최대 내구도 7 감소(최소 32), 적에게 피해를 준 행동 1회당 내구도 1. +10/+28 무기 4종은 내구도 32라 32번째 타격에서 부서지고, 부서지면 공격력이 아이템 기본값까지 0이 되어 +14 무기보다 낮게 친다. 피해 경로에 지역 입력은 없다(숲·동굴에서 마을 대장간 수리가 안 될 뿐).
- 밸런스는 그대로 두고, 착용 무기가 부서지는 순간 한 번 안내한다(`shop.weaponBroken`, 5개 언어, `town-services.weaponHit`).
- 진단을 켰을 때만 전투 기록의 적 타격에 피해량과 착용 무기(id·강화·내구도·공격력)를 남긴다(`combat-trail.hit` detail).

## 2026-11-25 · 장검, 고삐, 비탄의 마녀 외곽선 (로컬)

- 전리품 무기와 기존 장검을 번갈아 장착할 때, 칼날과 외곽선이 새 무기의 끝까지 그려지게 했다. 기존 공격 궤적과 장비별 그림을 사용한다.
- 말의 재갈 양쪽에서 전사의 양손으로 이어지는 가죽 고삐를 추가했다. 승마 자세를 적용한 뒤 고삐 끝점을 맞추고 하마·지역 이탈 때 말과 함께 해제한다.
- 낮은 렌더 해상도에서도 비탄의 마녀 기본 외곽선이 보이도록 선 두께와 카메라 화면 가장자리의 표시 범위를 함께 보정했다.

## 2026-11-25 · 가방 칸·스킬 트리 (사용자 06:32 4·5번)

- 가방: 낮은 가로 화면(폰)에서 칸 높이만 고정되어 칸이 가로로 길었다. 칸 크기 하나(`--mf-cell`)로 가로·세로를 같이 정하고 가방 열 너비를 6칸에 맞췄다. 수량은 그림 위에 겹친다.
- 스킬: 목록을 승인된 구상안(status-sample-8o96)의 왼쪽→오른쪽 트리로 바꿨다. 검·방패·몸놀림 세 줄, 선행 기술 연결선, 오른쪽 상세(현재 입력 방식 조작 먼저, 설명, 선행 조건, 잠김 여부).
- 기술·잠김은 지금처럼 실제 전투 연습의 허용 상태에서 읽는다. 구상안의 레벨·스킬 포인트·배우기는 게임에 성장 체계가 없어 넣지 않았다. 빈 칸은 "추후 추가"로 표시한다.
- 새 문구는 5개 언어로 넣었다. 언어 검사는 키캡 `Space`만 한국어 화면에서 허용한다.

## 2026-11-24 · 타이틀 새로하기·불러오기 흐름 (사용자 21:07)

- 장 선택이 들어오면서 새로하기 자리가 기존 기록을 이어 가는 "장 선택"으로 바뀌어 새로 시작할 수 없었다. 메뉴를 다시 새로하기·불러오기로 나눴다.
- 새로하기: 칸 선택 → 쓰던 칸이면 덮어쓰기 확인 → 장 선택(새 기록이라 1장만 열림) → 새 게임. 칸은 장을 고른 뒤에만 지우므로, 중간에 돌아가도 기록이 남는다.
- 불러오기: 쓰던 칸만 고를 수 있다 → 그 기록의 장 선택(클리어한 장·다시 플레이) → 지금 장은 저장된 곳에서 이어진다. 불러오기에서는 "이 슬롯에서 처음부터"를 빼고 새로하기로 모았다.

## 2026-11-24 · 보물상자와 바닥 보상

- 0.3에서 상자는 개봉 후 게임 시간 5초 동안 남는다. 같은 저장으로 지역에 다시 들어가면 열었던 상자는 보이지 않는다. 아직 줍지 않은 보상은 바닥에 남아 한 번만 획득할 수 있다.

## 2026-11-24 · 장비·재료 아이콘

- 가방과 상점, 상태창의 착용 장비에 실제 아이템 그림을 연결했다. 검·방패·갑옷은 실제 착용 모델에서 그렸고, 회복약은 기존 HUD의 병, 달이슬 약초는 필드 모델을 사용한다.

## 2026-11-24 · 귀향 대사, 인물별 말투, 선택 의뢰 6개 (#11·#13·#14)

- 귀향 개정 시놉시스에 맞춰 마을 대사를 고쳤다. 여관 주인·촌장이 처음 보는 사람처럼 대하던 대사, 마부의 "용병 양반"을 아는 사이의 말로 바꿨다. 증언은 각자 본 것과 들은 것을 나눈다. `driver-thanks`(말 획득)와 상점 연결은 그대로다.
- 첫 대화에 한 번 나오는 귀향 인사(`NPCS.greet`)를 추가했다. 기록은 슬롯마다 `v03-greeted-v1`에 둔다.
- 선택 의뢰 6개(`ERRANDS`, `errands.js`)를 추가했다. 각각 사냥·조제·재료·단련·궁수·동굴 전리품을 익히게 한다. HUD 메인 아래 한 줄, 머리 위 `+`·`!` 표식, 미니맵 `+`. 보상은 `v03-errand-<id>`로 한 번만 준다.
- 마을 경제에 이벤트 연결(`economy.onEvent`)과 전달용 `spend()`를 추가했다. 대사 효과 `give:<item>:<n>`으로 재료를 건넨다. 대사 47묶음·5개 언어.

## 2026-11-24 · 승마 착석과 턱 보정

- 전사가 정지·보행·질주할 때 두 다리가 말 양옆에 보이고 골반이 안장에 닿도록 교정했다. 승마·하마·취소 버튼과 획득 안내는 선택한 언어로 표시한다.
- 고블린 전사가 공격하거나 주술사가 숨을 쉴 때 턱이 어깨를 따라 움직이던 현상을 고쳤다.

## 2026-11-24 · 상태·가방·스킬, 상점과 아이템 언어

- 다섯 언어의 메뉴·상점·상자와 장비 표시를 추가했다. 강화 등급의 저장 ID는 유지하며 등급 이름만 번역한다.
- 스킬 창은 선택한 언어로 받은 조작 안내를 재사용한다. 물약·강장제 설명은 실제 효과와 지속 시간에서 숫자를 읽는다.

## 2026-11-24 · 마을 동물과 필드 상자

- 마을 길에서 강아지와 고양이가 걷고, 전령새는 뛰며, 지도를 든 쥐는 골목을 돌아다닌다.
- 상자를 처음 불러오지 못했을 때 가까이 머물면 다시 준비한다. 마을에서 보이지 않던 곰 언덕 바위의 원경 복사본 하나를 줄였다.

## 2026-11-24 · 1장 마을과 사냥

- 망루와 목책으로 입구를 보강하고 2층 여관을 배치했다. 곰 언덕의 충돌 지형을 보이는 바위와 맞췄다.
- 대장장이와 약초사에게 거래·제작을 연결했다. 무기 강화 결과에 따라 공격력과 최대 내구도가 바뀌고, 장착·전리품·복용 물약·보물상자 개봉 상태를 저장한다.
- 마부에게 받은 말로 야외를 이동할 수 있다. 마을에는 고향의 검술 교관을 배치하고, 주민 얼굴 앞부분에 섞여 있던 어깨 뼈 가중치를 교정했다.
- 숲에 고블린 전사·궁수·주술사·홉고블린을, 동굴에 좀비·구울 전사와 타락한 짐승을 배치했다. 지역을 벗어나면 준비 중인 개체와 활동 중인 개체를 함께 해제한다.

## 2026-11-24 · HUD, 가방·상태·스킬 및 풍경 준비

- 기존 게임 상태에 캐릭터 메뉴를 연결하고, HUD와 기록에 현재·최고 텍스처 메모리 추정치를 추가했다. 모바일 미니맵은 지형만 반투명하게 표시하고 정지 화면에 점멸 표식이 없으면 다시 그리지 않는다.
- KTX2로 대체된 배경 JPG 두 장의 중복 선준비와 일반 실시간 그림자에서 불필요한 시전자 분류를 줄였다.

## 2026-11-24 · 화면 밖 주민과 영역 몬스터

- 비전투 배회·휴식의 행동 갱신 간격을 늘리고 화면 밖 자세 샘플링을 생략했다. 카메라 회전, 그림자, 경계 진입과 전투 갱신을 검사하는 로컬 비교를 추가했다.

## 2026-11-24 · 후보 재검사 비교 경로와 회전 측정

- 꺼진 풍경 재검사를 알림 기반으로 하는 비교 경로 `?candidates=events`(기본값 변경 없음), 놓친 건수 검증 `?candidates=verify`.
- 성능 기록에 큰 카메라 회전 직후 0.5초의 최악 프레임(`cameraTurns`), 두 기록을 맵별로 비교하는 `scripts/compare-performance-records.mjs`.

## 2026-11-24 · 대평원 마을 외경의 모바일 텍스처

- 모바일은 기존 4K KTX2에서 2K 이하의 12개 밉을 그대로 사용한다. 외경 텍스처 한 장의 파일 크기는 10,696,155바이트에서 4,221,881바이트로 줄었다. PC에서는 원래 4K 파일을 선택한다.

## 2026-11-24 · 풍경 접촉과 탐색

- 바위·우물·건물에 검이 닿으면 접촉점에서 불꽃이 튀고 검이 되튄다. 나무는 둔탁한 소리와 함께 흔들리고 살아 있는 나무에서 잎이 떨어진다. 목책과 나무 소품은 나무 타격음을 낸다.
- 야외 바위의 이동 차단 범위에 모델 외곽과 배치 배율·방향을 반영했다. 대평원의 보행·회피와 확대 바위 편집 배치를 검사했다.
- 0.3 빛무리와 지역 이동의 전투 제한을 실제 플레이어의 몬스터 타격으로 시작하도록 바꿨다.

## 2026-11-24 · 건물 근거리 텍스처와 대평원 낙엽

- 0.3 대평원의 참나무 아래에 탐색 중에만 보이는 낙엽을 추가했다. 재질과 작은 잎 텍스처 한 장을 공유하고 맵 전환 때 함께 해제한다.

- 0.3의 집과 예배당에 일반 2K(기본)·고화질 4K를 선택하는 기기 설정을 추가했다. 원거리 512·중거리 1K와 기존 화면 점유율 기준을 사용한다. 모바일은 선택한 해상도만 추가로 요청하고, PC 일반 모드는 기존 2K 재질을 그대로 쓴다.

## 2026-11-24 · 진단: 보관 원본, 캐시 조회

- 텍스처 진단에 엔진이 JS 메모리에 따로 들고 있는 원본(컨텍스트 복구용) 크기를 더했다. 기록 초별 `retainedTextureSourceMB`.
- 지역 준비의 Cache Storage 키 목록·단건 확인 횟수와 시간, 매니페스트 서버 재확인 횟수와 시간을 기록에 남긴다. 동작은 그대로다.

## 2026-11-24 · 고정 배치 사전 생성

- 마을·대평원 배치를 시작할 때마다 계산하지 않고, 빌드 때 만든 결과를 지역에 들어갈 때 받는다(같은 결과, 순서·ID 동일).
- 생성기는 편집 원본으로 남기고 출하 번들에서 뺐다. 생성 파일이 오래되면 빌드가 실패한다. `npm run dev`가 다시 만든다.
- 마을 기준선 테스트는 생성기 원문 해시 대신 70c88cf가 만든 배치·패드·충돌 데이터를 고정한다(원문이 생성기/상수로 나뉘었기 때문).

## 2026-11-23 · 터치 상호작용 버튼, 기록 20분, 늑대 문구, 로딩 스크롤

- 터치: 대화·밀기 프롬프트가 떠 있는 동안 공격 버튼이 상호작용 버튼이 된다(사용자 요청). 이미 공격으로 시작한 누름은 가로채지 않는다.
- 성능 기록 최대 10분 → 20분(이벤트·중요 프레임 보관 한도 2배).
- 우두머리 늑대 도착 문구: 울부짖는다 → 당신을 주시하기 시작했다.
- 0.3 로딩 덮개가 스크롤되던 것을 막았다(빛가루 층의 넘침을 자르고, 오류 화면만 스크롤).

## 2026-11-23 · 마을 복귀 후 풍경 준비 (로컬 검수)

- 터치 기기의 마을 풍경 4K ASTC 교체 업로드를 분할하고, 화면 밖 소품 가림 검사를 생략했다. 기록에는 KTX 업로드 당시 파일 식별자·지역·덮개·분할 여부가 남는다.

## 2026-11-23 · 지역 이동 주민을 덮개 뒤에서 준비, 안내 카드 두 줄 분리

- 지역 이동 때 출연진을 로딩 덮개 뒤에서 만든다(`story.arrive`). 이전에는 덮개가 4초를 헛기다린 뒤 걷히고 주민 모델이 플레이 중에 로드됐다. 덮개는 이어서 40ms 이하 프레임 12번 연속까지, 상한은 그대로 4초.
- 성능 기록 초 단위 항목에 `covered`(그 시점에 로딩 덮개가 있었는지)를 추가했다. 덮개 뒤 프레임도 집계되기 때문이다.
- 안내 카드의 조작(굵게)·설명을 각 한 줄로 나누고 5개 언어 문구를 한 줄에 맞췄다.
- 기준점 기록과 판독 지침: `Docs/0.3/PERF-BASELINE.md`.

## 2026-11-23 · S23 20:25 기록 판독, 주인공 그림자 시전자 시험

- S23 기록(배포 98f5882a): 아스트라 1748b5f9 효과 유지(마을 메시 958). 오후보다 낮은 FPS를 기기 보정값 차이로 판단했던 문장은 21:40에 철회했다(원인 미확정, STATE.md). 판독 방법과 분담은 `.cache/handoff/REQUEST-2026-11-23-2045-astra.md`.
- 주인공 그림자 시전자 정리(`v03/actor-shadow-casters.js`)를 `?actorshadow=lean`으로만 켠다. 외곽선 껍데기(합친 귀 외곽선 `… + 4`는 기존 `_Outline$` 검사에 안 걸렸다)와 1,000정점 미만 조각을 뺀다. 17→7개, 같은 프레임 비교에서 520픽셀이 최대 6/255 바뀜(방패 위 끈 그림자).

## 2026-11-23 · 최적화 1·3순위 측정 정리, 첫 프레임 NaN 방어

- 캐릭터 재질 고정(`v03/actor-material-freeze.js`)은 `?matfreeze=1`일 때만 켠다. 그려진 스킨 메시 재질만, 정의가 바뀌는 두 경로(재질·메시의 dirty 표시)에서 먼저 푼다. 검사는 프레임마다 400개씩 나눠 돈다. 배포본 켜기/끄기 픽셀 차이 0, PC 렌더 CPU 이득은 오차 범위라 기본값으로 켜지 않는다.
- 보스 계열 자세 보정이 첫 갱신 전에 불리면(dt 없음) 지면 높이가 NaN이 되어 몬스터가 사라지던 문제를 막았다(대평원 마차 튜토리얼 중 고블린 소환에서 재현).
- 측정 후 보류: 첫 공격 무기 자세 탐색(S23 최대 6.4ms·평균 0.02ms/프레임, 85ms는 11/20 수치), 곰 상수 채널(곰+장면 애니메이션 0.08ms), 풍경 thin instance(평원 후보 291개, 판정 0.22ms).

## 2026-11-23 · 텍스처 절감 1차 (일반 몬스터 2K 시험, PC 플레이어 4K, 진단 보강)

- 일반 몬스터 5종(회색늑대·늑대2·늑대3·여우·멧돼지)의 4K KTX2에서 맨 위 단계만 뺀 2K 파일을 만들었다(`scripts/trim-ktx2-top-level.mjs`, 원본의 2K 단계와 바이트 단위 동일). 0.3 기본값(`?monstertex=4k`로 4K). 배포본 같은 프레임 비교: 평소 거리 픽셀 차이 0, 화면을 채운 근접 최대 14/255(PSNR 66.4dB). 보스(알파 늑대·엘레나·애도)는 4K 유지. 5종 합계 내려받기 53.8MB → 18.3MB.
- 0.3 PC 플레이어 기본 텍스처를 8K 압축 → 4K 압축(`warrior-v3-mobile4k`, 지오메트리 동일)으로 바꿨다. 0.2 PC는 8K 그대로. 원본 선택지는 남는다.
- 고블린 색상 PNG(2048)를 KTX2(UASTC, 아스트라 변환)로 불러올 때 바꿔 끼운다. GPU 약 21MB → 5.6MB.
- 성능 기록에 초당 GPU 텍스처 MB·비압축 MB·텍스처 수·적응 단계, 메타데이터에 이동·공격 속도 설정을 남긴다. 보스 전투가 끝나면 보스 프로필 값을 0으로 돌린다(지난 전투 값이 남던 문제).

## 2026-11-23 · 마을 고정 배경 렌더 후보 검사

- 0.3 마을의 집·나무처럼 위치만 묶는 glTF 루트를 Babylon의 변환 노드로 생성해 매 프레임 빈 메시까지 검사하던 비용을 줄였다. 실제 그림을 그리는 인스턴스에는 기존 지오메트리·재질·LOD를 사용한다.

## 2026-11-23 · PC UI 배율·가이드 3줄·대화 원화

- 1280×720보다 큰 PC 창에서 HUD·퀘스트·가이드·대화창·메뉴·HUD 편집 창을 같은 비율로 키운다(`v03/ui-scale.js`, CSS zoom, 최대 3배). 확대 패널의 화면 단위는 배율로 나눈다. 폰은 그대로다.
- HUD 편집(설정 → HUD 위치 · 크기)은 확대된 상자를 재고 오프셋을 배율로 나눠 쓴다. 저장한 위치·크기는 자동 배율 위에 얹히고, 기존 반응형 배율(0.8~1.2)이 확대 패널에 두 번 곱해지지 않는다.
- 가이드 카드는 제목+본문 2줄(최대 3줄). 자르지 않고 문구로 맞춘다. 카드 폭 PC 380px·폰 320px, 배포본 실제 카드에서 5개 언어 105개 문구(퀘스트 완료 포함)가 모두 2줄, 두 줄 대비 최대 81%를 확인했다.
- 대화 원화는 대화창 뒤 바닥부터 선다. 폰 화면 높이 90%, PC 86%(폭 제한을 넓혀 높이가 크기를 정한다).
- 검수 후 보완: `#app`에 둔 HUD 크기 변수(`--hud-v1-edge` 등)의 화면 단위도 배율로 나눈다(큰 창에서 여백이 두 번 커지던 문제). 적 체력바(`.boss-hud`)도 확대에 넣었다.

## 2026-11-23 · 전투 기록 복구

- 설정의 성능 진단과 FPS 자세히 창에서 10분 기록 없이 진단 JSON을 복사하거나 내려받을 수 있다. 새로 열면 최근 전투가 있었던 실행의 지역·상대·마지막 행동을 함께 내보낸다.

## 2026-11-23 · 시작 JS·늑대 원본 정리

- 동굴 카메라 격자(1.7MB)는 동굴 로딩 때만 불러온다. 평원·마을 시작에서 받거나 풀지 않는다(`10682d8f`).
- 늑대 R10 중 게임이 쓰는 궤도 걸음 2클립만 출하한다(0.52MB 감소, 원본 4클립 파일은 보존, `81e7d57c`).
- 타이틀 우두머리·첫 습격 회색늑대 원본을 평원 배치 개체와 공유한다. 같은 모델 원본 2벌→1벌, 0.2는 그대로(`1a5c2dc6`).

## 2026-11-23 · 전체화면 셸의 캐시 보존 목록

- 휴대폰 전체화면(`moonforest-shell.html`)에서는 셸이 보존 목록을 내지 않아 워커가 캐시 정리를 계속 보류했다. 게임 프레임이 같은 출처의 셸에 선언을 넘기고 셸이 자기 이름으로 등록한다(`0fc37bea`). Node 재현: 회색늑대 27개 적중·폐기 파일 삭제·구판 탭 파일 유지.

## 2026-11-23 · GPU 렌더러 진단

- 성능 상세·기록 복사·10분 기록에 GPU 이름과 렌더링 방식을 추가했다. 소프트웨어 렌더링 안내는 브라우저별로 한 번 표시하며, 판별이 어려운 환경은 ‘확인 불가’로 표시한다.

## 2026-11-23 · 타이틀·로딩 원복

- 사용자 요청으로 타이틀 메뉴 조기 표시와 선택별 로딩 순서를 직전 공개판 `017327a2`의 동작으로 복구했다.

## 2026-11-23 · 추가 자산 캐시 정리 수정

- 0.2·0.3에서 재시작 때 평원 동물 파일이 정리될 수 있던 문제를 수정했다. 빌드한 릴리스의 추가 파일 목록과 기본 인덱스를 함께 선언하고, 워커 교체 시 다시 알린다. Node에서 재방문 시 캐시 적중과 구판 탭 보존을 확인했다.

## 2026-11-22 · 아이폰 프롤로그 시작

- 프롤로그는 원화 두 장을 교대로 쓰고 종료 때 참조를 해제한다. iOS는 원본 그림 위에 가벼운 합성을 쓰고, 타이틀의 불필요한 예비 로딩을 미룬다.
- 습격 늑대와 마차 준비가 아이폰에서 한꺼번에 몰리지 않도록 조정했다. 첫 플레이 프레임은 준비 중인 말·마차를 이어 쓴다. 직전 실행 기록에 컷·준비 단계도 남긴다.

## 2026-11-17
- CLAUDE.md와 Docs/0.3 계획 문서 추가.
- M0 코드: 0.3 진입, HYProduct 로고, 타이틀(메뉴·기록 3칸·자동 전투), 꿈 오프닝 1차본, 저장 슬롯, main.js 연결. 테스트 16개 통과. 화면 미확인.
- 화면 확인(내장 브라우저): 로고 → 타이틀 → 새로하기 → 꿈 → 마차 전투까지 동작. 개발 서버의 묶음 리소스 gzip 헤더 문제 수정(vite.config.js). 빈 기록이 사용 중으로 남던 버그 수정.
- M1 1차: 임시 블록 배우, 대화 창, 퀘스트 기록·추적 HUD, 조작 안내, 1장 초반 데이터(마부·여관·증언 3명, M00~M02). 0.3에서는 0.2 챕터 퀘스트 비활성. 브라우저로 흐름 확인.
- 첫 전투 늑대 1마리. 순차 전투 안내(이동·시점·공격·회피·방패)와 최초 사용 팁 카드 추가. E 키 대화/회복약 충돌 해소.
- 길잡이 빛(경로 추종 + 빛가루), 첫 전투 무대를 마을 길로 이동(마차 배치), 마을 도착 전 야생 몬스터 없음, 키 통일(상호작용 E, 회복약 1), 터치 화면 안내 배치, 전투 안내 시간 초과 처리. 실제 처치 시 퀘스트 진행 확인.
- 빛무리 이동 부드럽게(좌우 끊김 제거, 상하 흔들림), 옅은 푸른색·더 작게. 퀘스트 중에는 항상 플레이어 6m 안에 머묾(목표가 없으면 주위를 돎).
- 대화 시 왼쪽에 원화 상반신(주인공·요아힘·비비앙·주민 6종, 투명 배경 webp, 마부=대장장이·여관 주인=상인 원화 임시 배정, 촌장 원화 없음).
- 퀘스트 표시: NPC 머리 위·미니맵에 ?(받을 퀘스트) / !(완료 보고), 다른 지역 목표는 미니맵 출구에 ▶.
- M03 「마을의 부탁」(촌장 → 대평원 짐승 3마리 → 보고) 추가. 처치 목표에 지역 조건.
- 상황별 마우스 커서(메뉴·버튼·검·전투·대화·시점 회전·로딩). 물약 버튼 키 표시 E→1.
- M04 「대평원의 곰」(평원 언덕 -60,-60 도착 시 곰 등장 → 촌장 보고), M05 「마을을 습격한 고블린」(목책 0,28 도착 시 청년 경고 → 고블린 4 → 청년 보고). 이야기 전투: 도착 시 소환, 사망·이탈 후 재도전 시 남은 수만 다시 소환. 곰 전투 팁 카드.
- 평원 상주 몬스터 처치가 0.3 퀘스트에 집계되지 않던 문제 수정(main.js authored monster onDefeat).
- 미결: 곰이 Lv.1에게 너무 셈(가만히 있으면 9초에 사망) → 0.3 전용 곰 체력/공격 조정 필요. 퀘스트 보상(경험치·장비) 미구현. 고블린이 플레이어 바로 옆에 등장.
- 빛무리가 마을 입구(적 이동 반경 48m 경계)에서 멈추던 문제 수정. 모든 목표에 플레이어 폭 경로 사용, 흔들림·대기 궤도가 지형지물에 박히지 않음, 플레이어가 벗어나면 경로 재생성. M03 사냥터(-60,-45)에 늑대 3 등장.
- 다국어: 한국어·영어·일본어·베트남어·중국어(간체). 첫 실행 시 로고 전 언어 선택(스플래시), 타이틀 설정에서 변경(재로드, 로고 생략). 0.3 UI·프롤로그·대화·퀘스트·튜토리얼·팁 전부 사전화, 공용 0.2 HUD 주요 문구는 legacy 사전(tr)로 번역. 저장 기록은 titleKey/placeKey 저장(이전 기록은 한국어 문장에서 역매핑). 선택 언어만 동적 로드. tests/v03-i18n.test.js가 누락 키 검사. CLAUDE.md에 다국어 규칙 추가.
- 미번역 잔여: 0.2 개발용 패널(소환·진단·모션 속도 상세), 로딩 단계 문구(예: '화면 준비하는 중 (n/n)'), 도움말 대화상자 본문.
- 첫 전투 개편: 꿈이 끝나면 늑대 등장 장면(카메라가 늑대 뒤에서 시작 → 으르렁(wolf_alert) → 마부 대사 2줄·뒷걸음 → 주인공 독백 → 카메라가 플레이어 뒤로 돌아오며 조작 반환, "마부를 지켜라"). 자막 HUD 추가.
- 튜토리얼 단계별 동작 제한: 이동 → 시점 → 공격 → 회피 → 방패 순으로 해당 동작만 허용(main.js actions/카메라 게이트, 잠긴 버튼 흐리게·터치 불가). 링 표시는 PC에도. 늑대가 단계에 맞춰 행동(대치 유지 / 회피 단계 돌진 / 방패 단계 짧은 입질), 교습 중 늑대·플레이어 체력 35% 하한. 안내 시간 초과는 40초로(사실상 강제).
- 언어 변경을 게임 설정 대화상자(설정 버튼)에도 추가. 플레이 중 변경 시 저장 후 같은 기록으로 바로 재진입.
- 화면 확인: 장면 시작 직후 이동 잠금용 고정 객체 때문에 프레임 오류 → 수정. 이후 장면 전체 흐름은 브라우저 창이 숨겨져 미확인.
- 언어 선택 피드백: 마우스를 올린 언어로 강조(◆ 표시·떠오름)가 따라가고 방향키로도 이동, 클릭하면 금색으로 눌림 → 나머지 흐려짐 → 0.65초 뒤 서서히 사라짐. 타이틀 설정의 언어 목록도 같은 느낌으로.
- 로딩 화면 문구(화면 준비하는 중 (n/n), 불러오는 중 (x/y MB), 용량 확인 중, 실행 파일 오류 등) 다국어화. 언어 팩을 main.js 시작 시점(스플래시 언어 선택 직후)에 불러와 로딩 카드부터 선택 언어로 표시.
- 대화 원화 위치를 화면 높이 10%만큼 위로 올리고, 아래 잘린 부분은 부드럽게 사라지게(mask).
- 퀘스트 표시(?/!) 도트 스타일로 교체: 5×7 도트, 얇은 잉크 외곽선(캐릭터 외곽선 색), 위 밝은·아래 어두운 1단 베벨, 달빛 금색(?)·옅은 청록(!), 정수 단위 흔들림. 미니맵 표시 색도 통일. (첫 시도에서 텍스처가 뒤집히고 줄무늬가 생긴 문제 수정)
- 오른쪽 팁 카드: 퀘스트 패널과 같은 오른쪽으로 사라지는 그라데이션·왼쪽 금색 선.
- NPC 상호작용 표시 개편: 키캡(E) · 이름(금색) · 행동(이야기하기/말 걸기) 2줄, 위아래 금색 가는 선과 양옆으로 사라지는 띠, 퀘스트 대상이면 ?/! 표시, 부드럽게 나타남. 터치에서는 키캡 없이 판 전체가 버튼.
- 대화 원화: 팔·날개가 잘리지 않게 인물 폭 기준으로 다시 자름, 머리카락 사이에 남던 흰 배경 제거, 대화가 끝난 뒤 이전 원화가 남아 다른 인물(촌장)에게 보이던 버그 수정.
- 커서: 첫 실행 언어 선택 중에는 윈도우 기본 커서(버튼 위 손가락)만 사용. 게임 커서는 스플래시(언어 선택·로고)가 끝난 뒤 켜짐.
- 가로모드 전용 UI 배치(사용자 제공 JSON)를 0.3 가로 기본값으로. 가로/세로 배치 따로 저장(세로는 기존 기본값). UI 편집기에서 0.3 퀘스트 패널 편집 가능(rebind), 편집 창 접기 버튼.
- 원화: 촌장=상인 원화, 여관 주인=농부 원화. 대화 원화를 대화창 위로(아래 21vh).
- 세로모드 차단: 언어 선택 이후 터치 기기 세로 화면이면 "가로로 돌려 주세요" 카드로 덮고 게임 정지. 탭하면 전체화면+가로 고정 요청(안드로이드 등). 아이폰/아이패드는 "홈 화면에 추가하기" 버튼과 3단계 안내.
- 새로하기 시작 위치: 이야기 무대 배치가 저장 위치보다 항상 우선(resumePose 해제, 막혀 있으면 바로 옆 빈 자리), 다른 지역에서 새로 시작하면 대평원으로 이동 후 오프닝.
- HP·스태미나 새 디자인: 녹색 HP(밝은 윗면·어두운 아랫면, 10% 눈금, 먹색 테두리+금색 가는 선), 아래 3px 노란 스태미나 선. HP 30% 이하면 테두리 붉게 맥동.
- 철권식 체력: 맞으면 손실의 일부(플레이어 40%, 몬스터 30%)가 붉은 줄무늬 '회복 가능' 구간으로 남고, 2.2초(몬스터 2.8초) 동안 안 맞으면 빠르게 차오름. 방금 잃은 부분은 옅은 흰 잔상으로 잠시 남았다가 빠짐. 물약·휴식은 회복 가능 구간부터 채움. 몬스터 체력 바에도 같은 표시.
- M03 사냥을 원래대로 되돌림(대평원의 아무 짐승 3마리, 늑대 3마리 등장 연출 없음).
- 오프닝 재연출(실시간 장면, 약 7.6초): ① 멀리서 으르렁대는 늑대 클로즈업(wolf_alert) → ② 당황해 떨며 뒷걸음질하는 마부 클로즈업("늑, 늑대다…!") → ③ 마부에게 달려드는 늑대(와이드, "오, 오지 마!") → ④ 주인공이 실제 회피 동작으로 굴러 마부 앞을 막아서고 카메라가 등 뒤로 돌아오며 독백 → 조작 반환. main.js에 컷씬 카메라 초점(cameraFocus) 연결.
- 첫 전투 슬로우: 플레이어나 늑대의 공격이 시작될 때마다 0.3초(실시간) 동안 30% 속도. main.js 프레임 dt에 timeScale 적용.
- 곰 퀘스트 위치를 평원 전망 언덕 정상(-28.5,-19.5)으로 이동: 언덕은 서쪽 경사로 외에는 절벽이라, 길 밖 지점(-60,-60)으로 가던 빛무리가 크게 돌아가던 문제를 길(lookout-top)과 경사로를 따라가도록 해결.
- M06 「우두머리 늑대」 추가: 대평원 마부에게 의뢰(?) → 숲 어귀 쉼터(50,-48) 도착 시 독백 후 우두머리 늑대 등장 → 쓰러뜨리고 촌장에게 보고(!) — 목의 보랏빛 쇠붙이 단서, 마물의 숲으로 이어짐. 5개 언어.
- CI 빌드 전환: archer 푸시만으로 0.2·0.3을 소스에서 빌드해 배포(사이트에만 있는 배포 파일은 인벤토리 해시 확인 후 복원).
- M03 빛무리: 깨어 있는 짐승이 없으면 가장 가까운 평원 짐승 서식지로 안내(사라지지 않음).
- 퀘스트 보상 1차: M00 30G, M01 물약 1, M02 20G, M03 60G+물약 1, M04 120G+가죽 갑옷(방어력 +2), M05 150G+물약 2, M06 250G. 골드는 퀘스트별 1회 지급, 5개 언어 보상 알림.
- 곰(M04) 0.3 전용 조정: HP 900→650, 공격 피해 70%. 0.2 곰은 그대로.
- M3 전투 프로토타입(원신식 가벼운 연계): 탭 3연타 베기 → 찌르기 → 심판의 검 마무리(마무리 스태미너 30→15), 0.8초 안에 이어 누르면 연계 유지, 구르기로 언제든 끊기. 저스트 가드: 적 공격 직전 0.25초 안에 방패를 들면 적 경직 1.6초, 스태미너 20 회복, 0.4초 슬로우와 "저스트 가드!" 표시. 0.2는 그대로(에디션 설정으로만 켜짐).
- 일반 콤보 손맛: 매 타격마다 주인공이 앞으로 디디며 베기(0.55/0.7/0.9m, 적 앞 1.3m에서 멈춤), 일반 타격에 작은 적은 경직(피격 모션)과 약 0.4m 넉백. 곰·엘레나는 제외.
- 1장 후반 퀘스트: M07 마물의 숲(숲 진입 → 고블린 야영지 5마리 → 동굴 진입, 200G+물약 1), M08 타락의 성소(동굴 깊은 곳 성녀 엘레나 → 비탄의 마녀까지 처치, 300G), M09 남겨진 방(여관 주인 보고, 엔딩 대사, 100G). 숲·동굴 경로 안내(간접 목적지는 첫 출구로 안내), 5개 언어. 1장 끝 표기.
- 모바일 60fps 방어: 터치 기기에서 실제 프레임 간격을 2초 단위로 감시해, 목표를 못 지키면 3D 해상도(88→80→72→66%) → 평원 시야 거리(1.8→1.4→1.2배) → 그림자 순으로 한 단계씩 낮춤. 20초 안정되면 한 단계 복구, 복구 직후 다시 떨어지면 그 단계를 하한으로 고정.
- 갤럭시 새로하기 세로 전환 수정: 새로하기 시 다른 지도에 있으면 페이지를 다시 불러오지 않고 게임 안에서 평원으로 이동(전체 화면·가로 고정 유지). 기록 덮어쓰기처럼 다시 불러오는 경우에는 첫 터치에서 전체 화면·가로 고정을 다시 요청. 안드로이드에서 "앱으로 설치(항상 가로 화면)" 버튼 추가.
- 성능(2026-11-17 휴대폰 진단 기록 근거: 평균 37fps, 프레임당 스크립트 19~22ms, 느린 프레임은 메시 선별 10~14ms + 그리기 제출 8~12ms, 평원 삼각형 100만~150만): 프레임 방어 단계를 시야 거리·그림자 우선으로 재배치(평원 1.8→1.4→1.2→1.0배, 3단계부터 그림자 끔·마을 범위 90→80%), 도달 단계를 기기에 저장해 다음 실행부터 바로 적용. 화면에 그려지지 않고 45m 넘게 떨어진 몬스터는 AI·애니메이션을 3프레임에 한 번만 갱신하고 접촉 판정에서 제외(0.3 전용).
- 몬스터 실종·곰 2마리 수정: 퀘스트 소환이 같은 종류의 지도 배치 몬스터를 전투 목록에서 빼 버리던 문제 수정(멈춘 채 남던 수호곰, 사라지던 늑대). M04 곰은 언덕 정상에 원래 사는 곰과 싸우고, M06 우두머리는 초원 한가운데 원래 무리 자리에서 처치(8초 동안 없을 때만 대신 소환). 고블린을 다 잡으면 한 마리가 더 나오던 문제 수정(처치 보고 전 1프레임 경합).
- 성능: 프레임 방어 2단계부터 먼 거리의 작은 지면 장식(평원 배치 1,424개 중 694개)을 70→55→42m 밖에서 그리지 않음. 메시 선별·그리기 제출 대상이 줄어듦.
- 우두머리·곰 퀘스트: 퀘스트용 소환 제거. 지도에 원래 사는 우두머리 늑대·곰을 처치해야 완료. 퀘스트 목표 근처 몬스터 무리를 먼저 불러옴(마을에 다녀온 뒤 목표가 늦게 나타나던 문제).
- 시야 복구: 프레임 방어에서 평원 시야 거리·지면 장식·마을 범위·그림자 축소를 모두 제거(3D 해상도만 조절). 근거: 전부 줄여도 프레임당 처리 22.5→18.6ms.
- 길찾기 격자: 야외 지도에서 몬스터 몸집별 격자(10종)를 3종(0.34/0.7/1.7m)으로 공유하고 평원은 셋 다 불러올 때 준비. 전투 중 0.8~1.5초 멈춤 제거, 격자 메모리 대폭 감소. 동굴은 기존대로 정확한 크기 사용. 빛무리 경로도 준비된 크기(0.34m) 사용.
- 정적 배치물 인스턴스는 구 경계만으로 화면 포함 여부 판정(상자 검사 생략).
- HP바: 초승달 제거. 금테 프레임과 작은 보석 장식, 4등분 눈금, 아래 스태미너 선. 골드 표시와 퀘스트 창이 겹치던 문제 수정(짧은 가로 화면).
- 성능(Babylon 후보 선별): 지도 배치물의 빈 부모 메시를 켜져 있어도 그리기 후보에서 제외. 평원 곰 언덕(시야 240%) PC 실측: 장면 처리 4.46→3.29ms(−26%), 메시 선별 2.50→1.38ms(−45%), 후보 1,252→702개. 화면 동일(캡처 비교).
- 성능(Babylon LOD 선택): 정적 배치물 인스턴스의 LOD 선택을 8~15프레임 유지(번호별로 엇갈려 갱신). 평원 곰 언덕 PC 실측: 메시 선별 −7%, 장면 처리 −7%.
- 짧은 가로 화면(휴대폰)의 기록 선택 창: 기록 3칸을 가로로 배치해 스크롤·버튼 잘림 제거, 스크롤바를 게임 색으로.
- 휴대폰 전체화면·가로 유지(치명 수정): 터치 기기에서는 moonforest-shell.html(겉 틀)이 전체화면과 가로 고정을 맡고 게임은 그 안의 프레임에서 실행. 새로하기·불러오기·언어 변경으로 게임 문서가 다시 불려도 겉 틀은 그대로라 전체화면이 풀리지 않고 세로로 돌아가지 않음. 0.3/0.4 주소로 열면 자동으로 겉 틀로 이동(데스크톱·아이폰은 그대로). ?noshell 로 끌 수 있음.
- 플레이 화면의 몬스터 소환 버튼(시험 도구)은 주소에 ?dev 를 붙였을 때만 표시.
- UI 점검(휴대폰 가로 760×350 기준): 설정 창 항목 숨기기는 보류(전체 항목 그대로 표시, 나중에 진행). 설정에 "타이틀로 돌아가기"(두 번 눌러 확인, 저장 후 이동) 추가, 아래 버튼 크기를 터치 기준(44px)으로.
- 타이틀: 낮은 가로 화면에서 "끝내기"가 화면 밖으로 밀리고 버전 표기와 겹치던 것 수정. 불러오기 창의 빈 칸 설명을 "남은 기록이 없습니다"로.
- 상단 전체화면 버튼 아이콘을 초승달 문장에서 모서리 괄호 모양으로, 골드 표시에 동전 표식.
- 대화 중에는 조작 버튼·퀘스트·미니맵·체력 표시가 물러나고 화자와 대사만 남음(`html[data-v03-talk]`).
- 쓰러졌을 때 화면은 기존 "YOU DIED" 유지(다크 소울 오마주, 바꾸지 않음).
- 조작 안내 창: 검수용 긴 설명 대신 동작별 한 줄 안내(이동·시점·공격·연속 공격·강공격·회피·질주·방패·받아치기·회복약·대화). 터치 화면에는 터치 설명, 그 외에는 키 설명. 글자가 2/3로 줄어들던 것도 해제.
- 타이틀 배경 카메라: 전투 주위를 도는 궤도가 나무 수관을 지나갈 때 화면이 잎으로 가려지던 문제. 수관 상자를 미리 검사해 카메라 팔 길이를 줄였다가 되돌림(`src/v03/title-camera.js`, 테스트 2개).
- 새로하기 직후 점검(휴대폰 가로 크기, 배포본 직접 플레이)에서 찾은 결함 수정:
  - 첫 전투 시작 화면에서 마차가 카메라와 주인공 사이에 서서 늑대를 가림 → 연출 끝 카메라 각도를 마차에서 60° 비켜 잡음(`clearAlpha`).
  - 이야기용으로 놓은 마차는 주인공을 가려도 투명해지지 않음(나무·바위만 처리) → 큰 소품(마차·우물·가판대·망루·판자문)도 같은 처리.
  - 안내 카드가 화면 한가운데에 떠서 주인공을 가림 → 터치 화면에서는 맨 위에 표시(전투 수업 문구가 떠 있을 때만 그 아래).
  - 한글이 낱말 중간에서 줄바꿈("내려칩/니다") → 낱말 단위 줄바꿈.
  - 마을에 처음 도착한 화면이 나뭇잎으로 가득 참: 카메라가 수관 안에 들어갔는데, 주인공까지의 시선이 잎 사이를 지나면 나무가 투명해지지 않았고, 마을에서는 중심 54m 밖 나무가 투명 처리 대상에서 아예 빠져 있었음(출구 길은 78m까지). → 카메라가 수관 안이면 그 나무를 1/8만 남기고 비움, 출구 길 주변 나무도 대상에 포함.
- 나무·건물·큰 소품이 주인공을 가릴 때 남기는 픽셀 비율 45% → 15%(승인받음). 수관이 가리면 화면 전체에 촘촘한 망점이 끼던 것이 옅어짐.
  - 퀘스트 완료 문구가 안내 카드·퀘스트 창과 겹침, 대화 버튼이 주인공 다리를 덮음 → 터치 화면에서 네 요소(퀘스트 창·안내 카드·완료 문구·대화 버튼)가 동시에 떠도 겹치지 않게 자리 조정(760×350에서 측정).
- 우두머리 늑대 자리에 도착하고도 30초 넘게 지나야 나타남(휴대폰 보고): 맵에 들어갈 때 정한 순서대로 무리를 하나씩 준비해서, 우두머리 무리가 11개 중 8번째였음(PC 실측 11.4초, 휴대폰은 약 3배). → 대기 중인 무리는 매 프레임 퀘스트 지점(없으면 플레이어)에서 가까운 순으로 준비. 테스트 추가.
  - 퀘스트 지점은 현재 단계뿐 아니라 같은 퀘스트의 다음 전투 단계도 봄: M06은 마부와 먼저 대화하므로, 평원에 들어서는 순간부터 우두머리 무리를 1순위로 준비. 배포본 실측(PC, 모델 캐시 없는 상태): 우두머리 무리가 11개 중 1번째로 준비되어 9.0초에 등장(전에는 8번째).
  - 무리는 네 마리가 모두 준비될 때까지 한꺼번에 기다렸다가 나타났음. 늑대 종류마다 모델을 따로 불러와서(휴대폰 기록: 처음 한 마리 2.5초) 네 종류 무리는 약 10초. → 준비된 개체부터 바로 나타남(우두머리가 무리의 첫 번째). 무리 단위 부활·완료 규칙은 그대로. 테스트 추가.

## 2026-11-18 (2)
- 우두머리 늑대가 싸우는 중 사라지고, 새로 나타났다 사라지기를 반복하던 버그: 무리 중 한 마리가 불러오기에 실패하면 이미 나와서 싸우던 동료(우두머리)까지 함께 지우고 2초 뒤 다시 시도하던 동작 수정. 실패한 개체만 이번 주기에서 빠짐. 같은 개체를 두 번 등장시키던 경우도 막음.
- 렉의 원인: 지형 모델 압축 해제 캐시가 256칸이라 평원에서 계속 밀려나, 해제 작업 1.5만 건이 워커 하나에 몰려 45초 대기 후 실패. 캐시 8192칸, 워커 유휴 해제 1초 → 8초. 해제기가 한 번 실패하면 그 뒤 몬스터 모델이 모두 실패하던 문제: 몬스터 모델을 불러오기 전에 해제기를 복구.
- NPC 모델(`?cast=1` 미리보기): 공통 뼈대 7명, 대기 동작 재생, 말 건 NPC만 고개로 플레이어를 바라봄.
- 그림자 패스 최적화: 그림자 지도 범위 밖 물체, 외곽선 껍질, 32m 밖의 움직이는 캐릭터는 그림자 그리기에서 제외(평원에서 매 프레임 약 45만 삼각형을 그리던 것). 32m 밖 몬스터·NPC는 외곽선 껍질을 그리지 않음(플레이어 외곽선은 유지).
- 프롤로그(꿈) 원화 5장: 장면마다 어둡게 깐 그림이 천천히 떠오르고 사라짐(느린 확대·이동, 흐린 빛 번짐, 떠다니는 빛가루, 비네트). 자막은 아래쪽 어두운 띠 위. 새로하기 로딩 화면은 지도 그림 대신 프롤로그 표지(00). 길이 약 24초(건너뛰기 가능).
- 폰 그림자 범위 64m → 40m(승인).
- 늑대 첫 등장 장면에서 늑대가 미친 듯이 떨리던 버그: 장면이 매 프레임 늑대를 '지켜보기'로 묶는 동안 늑대 AI는 매 프레임 '돌아서기'로 바꿔, 두 동작과 방향(약 6.0rad 차이)이 한 프레임씩 번갈아 그려졌음(PC 기록으로 확인). 장면 동안에는 AI를 쉬게 하고 장면이 정한 동작(지켜보기 → 돌진 달리기 → 지켜보기) 하나만 재생. 진단용 `?posetrace=1`(Shift+P로 프레임 기록 저장).
- PC HUD: 폰 가로 배치와 분리, 원래 PC 기본 배치로 복귀·고정. 퀘스트 창 편집 가능.
- 촌장 의뢰(짐승 3마리)에서 평원 몬스터가 50초 넘게 안 나오던 문제: '아무 짐승 N마리' 단계에서도 다음 전투 지점(곰 언덕)부터 준비하고 있었음 → 플레이어 근처 무리부터 준비. 지형 압축 해제 캐시 8→24MiB(5분에 3.6천 번 밀려나던 것).
- 강공격(심판)이 서 있는 여우에게 안 맞던 문제: 조준(적 높이 맞춤)을 공격 시작 순간 3m 안에 있는 적에게만 걸고 있었음. 도약으로 거리를 좁히는 동안에도 3m 안에 들어오면 조준을 붙임.
- 로딩 카드에 빛가루·느린 숨쉬기 효과.
- 강공격 도약이 겨눈 적 앞(1.25m)까지 거리를 맞춰 들어감(최대 2.8m). 고정 0.9m라 서 있는 여우 앞에서 모자라거나 지나쳤음.
- 주인공 대화 일러스트 교체(새 원화, webp).
- 몬스터 준비 방식 변경: 지역에 배치된 몬스터 종류(평원 5~6종)를 로딩 화면에서 한꺼번에 받아 압축 해제·셰이더 준비까지 끝냄(최대 20초 대기). 게임 중 등장은 복제만 하므로 바로 나옴. 준비한 종류는 마을↔평원 왕복에도 유지. 남은 순서 규칙은 '플레이어 45m 안의 무리 먼저 → 퀘스트 지점 가까운 순'.
- 하늘색 번쩍임 원인: NPC 내부선(잉크) 화면 효과가 새로 만들어질 때(화면 크기·해상도 변경, NPC가 시야에 들어올 때, 맵 도착) 첫 프레임이 바탕색만 나왔음. 효과를 화면 밖에서 미리 준비한 뒤 붙이도록 수정.
- 튜토리얼 늑대 등장 장면: 제자리 걷기/달리기 대신 14m 밖에서 실제로 걸어 들어오다 돌진 장면에서 달려와 감속해 멈춤. 동작 속도는 실제 이동 속도를 따르고 카메라가 늑대를 따라감.
- 설정 > 화면: '캐릭터 내부선' 켜기/끄기(전체). 끄면 내부선 화면 처리가 통째로 빠짐(바깥 외곽선 유지).
- 기본 이동속도 1.0→1.4배(설정 저장 키 v2로 바꿔 모두 새 기본값 적용).
- 프롤로그 연출: ① 00번 '인연의 식탁' 컷으로 꿈의 입구(광장의 주인공에서 거대한 존재까지 끌어올리는 8.6초, 자막 2줄, 흐릿한 가장자리·겹쳐 보이는 상) → 덮개 그림자가 내려오며 기억 장면 01~05 ② '그 아이를 찾아라' 뒤 00번이 다시 번쩍, 포크로 빨려 들어가며 하얗게 → 눈꺼풀이 열리듯 깨어남(흐린 화면이 또렷해짐) ③ 새로 시작 로딩에서 00번 제외(어두운 화면+빛가루). 깨어남 대사 '(…꿈, 이었나.)', 마부 '일, 일어나쇼! 늑대요, 늑대가 마차를 노려요!' (5개 언어).
- 마차 앞에 말 배치(Tripo 정적 모델, 숨쉬기·무게 이동, 외곽선). 리깅된 동작은 추후.
- 화면별 배경음: 타이틀·'세계를 그리는 중'·이어하기 화면은 숲 테마(기존 forest 곡), 프롤로그는 성녀 테마(기존 elena_saint 곡). 타이틀 뒤 시연 전투의 타격음 등 효과음은 타이틀에서 끔. 플레이 시작하면 지역 음악·효과음으로 복귀.
- 폰 프레임 가드 확장(못 따라갈 때만, 눈에 덜 띄는 순서): 해상도 90% → 85%+20m 밖 몬스터 그림자 생략 → 80%+그림자 맵 격프레임 갱신 → 평원 시야 1.8 → 75%+시야 1.6. 여유가 20초 지속되면 한 단계씩 복귀. PC·여유 있는 기기는 원래 화질.
- 흐림 방지: 폰 프레임 가드에서 해상도 단계 제거(외곽선이 뭉개지지 않게). 대신 먼 몬스터 그림자 → 그림자 격프레임 → 평원 시야 1.8 → 1.6 순. 폰(화면 밀도보다 낮게 그리는 경우)에 선명화 후처리 추가(edge .32, MSAA 유지). ?sharpen=1/0으로 강제 켜기/끄기 비교 가능.
- 설정 > 화면에 '내부선 (전체)' 스위치: 캐릭터 몸 안쪽에 그리는 모든 선(NPC 내부선 후처리 + 주인공·보스·늑대·NPC 재질 잉크)을 한 번에 켜고 끔. 기본값 꺼짐(새 저장 키 v2라 기존 설정도 꺼짐으로 시작). 바깥 외곽선과 원본 그림의 선은 유지.
- 긴급 수정: 내부선 스위치가 꺼진 상태로 시작하면 게임이 '불러오는 중'에서 멈추던 문제(내부선 정리 루프가 WeakMap을 순회하려다 오류). 관리 목록을 Set으로 따로 둠.
- 그림자 캐시(기본 켜짐): 나무·바위·건물 그림자는 한 번 그려 두고 재사용, 캐릭터·서서히 나타나는 그림자만 매 프레임. 라이브 비교에서 켜고/끈 화면 동일(평원·마을). 서 있을 때 정지 그림자 재그리기 0회, 이동 시 약 2m마다. ?shadowcache=0으로 끄고 비교 가능.
- 메모리 누수 수정(폰이 갈수록 느려지던 원인): 맵 모델 로더가 '로드 시점의 장면 정리 예약 목록'을 강하게 붙잡고 있어, 맵을 넘어 살아 있는 모델(0.3 등장인물)이 지난 맵들을 사슬처럼 전부 메모리에 남김(PC 기준 평원 방문마다 ~280MB). 목록을 약한 참조(WeakSet)로 변경. 재현: tests/leak-probe.mjs (PROBE_MODE=resources,ground,frames,materials,cast), 경로 분석: tests/snap-path.mjs.
- 취소용 오류 객체는 스택을 담지 않음(스택에 잡힌 함수들이 떠나는 맵을 다음 맵 로드까지 붙잡고 있었음). 닫힌 로딩 수명 객체는 부모 신호 참조를 놓음.
- 전투 중 멈춤 수정(폰 0.6~3.7초): 배치 덮어쓰기(스토리 소품 포함)가 길찾기 정보를 교체하면서 로딩 때 만든 경로 격자를 버려, 첫 우회 탐색이 79,524칸 격자를 전투 중에 새로 만들었음. 이제 기존 격자를 물려받고 바뀐 장애물 주변 칸만 다시 결정(전체 재생성과 동일함을 tests/authored-route-grids.test.js로 확인, 800ms → 50ms).
- 품질 복구 3건(기본 켜짐, 설정 > 화면에 스위치): 그림자 매 프레임 갱신(프레임 가드의 격프레임 갱신 무시), 먼 몬스터 그림자(32m 제한 해제), 먼 캐릭터 외곽선(32m 생략 해제). 그림자 캐시 이후 이득이 작다고 판단한 항목. 끄면 2026-11-18 동작으로 돌아감.
- 폰 그림자 범위 40m → 64m(사용자 선택: 넓고 약간 흐림).
- 길잡이 빛: 첫 전투·튜토리얼 동안 숨김(마부 대화부터 표시), 모든 전투 중 숨김. 숨긴 뒤 2초 지나면 입자 갱신도 멈춤.
- 맵 로딩 화면에서 지금 나올 몬스터 무리를 미리 준비(복제·셰이더·외곽선)하고 숨겨 둠. 게임 시작 첫 프레임에 공개만 함. 평원 입장 후 십여 초간 15~35fps로 떨어지던 원인.
- 곰 퀘스트 대평원 전경 컷신 계획 취소.
- 성능 진단 10분 기록이 페이지 새로고침(새로하기·불러오기·언어·타이틀로)을 넘어 이어짐: 이동 직전 IndexedDB에 저장, 다음 문서에서 같은 시간축으로 재개(재로드 구간은 빈 초로 남고 reloads에 기록).
- 프롤로그: 타이틀 동안 프롤로그 음악을 미리 해독해 꿈 시작과 함께 재생. 검은 무대가 화면을 덮는 동안 3D는 12프레임에 한 번만 그려 습격 늑대 준비와 프롤로그 연출이 프레임을 차지.
- 길잡이 빛 안내 카드는 빛이 처음 나타날 때(마부 대화 단계) 표시.

## 2026-11-19 (구조 최적화)
- 로딩 화면은 45m 안 몬스터 무리만 준비, 먼 무리는 플레이 중 하나씩(대평원 32초 로딩 원인).
- 주인공 부품 병합(방패 리벳·패드, 같은 재질 외곽선, 귀): 그리기 명령 −29%. `?mergeplayer=0`.
- 진단 v2(초별 합계·주사율·보정 계산), 마을 수요 분할, 애니메이션 바인딩 미리 준비, 그림자 거리 비례 페이드, PC 120fps 옵션.
- 프롤로그: 꿈과 동시에 맵 이동, 새 문서에선 꿈이 먼저 시작되고 하단 선으로 다운로드 표시. 로고 때 그림·곡 미리 받기. 타이핑+도트음(승인 전 `?blip=1`).
- 마차 습격 재구성(주행→늑대→전복→전투→마차 세우기→답례), 대사 전체 구어체로, M00에 `wagon` 단계와 물약 보상 추가.
- NPC: 대기 동작 변주·주변 산책·플레이어 쳐다보기·대화 시 몸 돌리기, 시선은 목 위주(턱 늘어짐). 0.3 몬스터 HP 숫자 숨김. 타이틀 자동전투는 닿는 거리에서만 공격.
- 번역: 몬스터 이름·상단 버튼·설정 창·상태 표시(설정 창은 열릴 때 번역).
- 습격 수정(사용자 영상): 마차 모델 앞뒤(오른손 좌표계라 +90°), 컷씬 중 배치 마차 숨김, 주행 카메라를 마부석 위 눈높이 기준으로, 컷씬 카메라 즉시 전환. 풀숲 3개·맵 덤불 크기 수준·가리면 반투명. 마차 밀기는 마부 도착 후, 밀 때마다 "하나·둘·셋".
- 오프닝 재구성(사용자 콘티): 대평원 부감→마차 접근→잠든 주인공→마부 비명→눈 뜨기(시점·깜빡임)→늑대가 장작통 뒤에서 말에게 도약→말과 마차가 함께 쓰러진 채 시작. 말 모션 추가(걷기·쓰러짐·누움·일어서기, 12초 대기 동작), 말·마차 카툰 재질·그림자, 마차 충돌을 실제 자세대로(맵 마차 충돌 끔), 마차 밀기는 마부 구령 뒤에 누름.
- 말 일어서기를 늑대 일어나기 단계(가슴 먼저·앉은 자세 유지·뒷다리 밀기)대로 다시 만듦, 지면 고정에서 꼬리 제외. 잠든 주인공 시점을 뒤쪽 낮은 높이(1.5m)로.
- 말 쓰러짐·일어남을 우두머리 늑대 Knockdown_Fall_R5·Get_Up_R5에서 뼈별 회전 리타깃(좌우 반전, 골반 이동 말 비율로 축소, 꼬리 35%). 잠든 주인공: sleep-pose.js로 팔다리·척추·고개를 몸 축에 맞춰 눕힘(Node에서 방향 검증).
- 오프닝 수정(사용자 검수): 잠든 주인공이 바닥 아래·지면에 붙던 원인 2개(보스 접촉 처리의 지면 고정, 짐칸 바닥 높이 1.01m 실측) 해결, 덮개 안쪽 보이게, 카메라 스크립트 장면은 상하 시야 제한·위쪽 보정 없이. 마차 완전 90°로 눕힘. 말 쓰러짐·일어남은 게임 늑대 R13 Wolf_Staggered_Collapse_V02·Wolf_Supported_Get_Up_V02에서 리타깃.
- 성능: 0.3 마을 주민 애니메이션을 거리 등급으로(12m 안·대화 중 매 프레임, 30m 안 30Hz, 그 밖 15Hz). 이전에는 5명 모두 매 프레임 샘플링.
- 누수: 마차·말이 대평원 방문마다 남던 것 수정(AssetContainer가 dispose 뒤에도 장면 해제 관찰자를 남김 → `owned-model.js`로 컨테이너 없이 로드, 만들고 지우기 4회 후 개수 변화 0 확인). 컷씬 상태가 늑대·마부를 계속 붙잡던 참조 해제. `tests/leak-probe.mjs`를 현재 코드에서 다시 돌게 수정(맵 왕복 4회: 지난 맵 해제 확인). CLAUDE.md에 메모리 검토 절차 추가.
- 처치 순간 끊김: 금화(`gold-loot-view.js`)·길잡이 빛·퀘스트 표식의 셰이더가 처치 프레임에 만들어지던 것을 미리 준비하고 유지(준비용 메시를 지우면 Babylon이 효과도 지움). 처치 프레임의 새 셰이더 3~4개 → 0개(PC 측정). 성능 기록에 빌드 식별·재질/텍스처/관찰자 수 추가.

## 2026-11-20 (2)
- 문서 인계: `AGENTS.md`에서 0.3 공용 작업 규칙을 연결하고, `STATE.md` 첫머리에 현재 오프닝과 M00~M09 진행 범위를 정리했다.
- 쓰러진 말이 뜨던 것 수정: 말 리그 v22(몸통 접지, 다리 처짐, 꼬리 눕힘). 원인은 꼬리 끝 기준 지면 고정이었다(게임 안 실측 0.6m → 0.03m).
- 쓰러진 마차 접지: 눕는 각도 1.57 → 1.9rad(바퀴 테두리+덮개 어깨), 모든 각도에서 외곽 최저점을 지면에 맞춤(`wagon-rig.js`, 테스트 `v03-wagon-rig`).
- 습격 풀숲을 맵 덤불 기준 크기로(폭 6~7m → 2.1~2.6m), 손수레·장작과 겹치지 않게.
- 메모리: 말 텍스처 4096 → 1024(85MB → 5MB), 마차의 안 쓰는 텍스처 2장 제거. 새로하기 구간 텍스처 증가 164MB → 74MB(PC 추정).
- 성능 기록에 텍스처 메모리 추정(`texture-memory.js`)과 직전 실행 단계(`run-trail.js`) 추가.
- 누수: 마을 주민 메시가 방문마다 5개씩 남던 것 수정(`character-interior-ink.js` 관리자 해제, 왕복 3회 10→15→20 → 10→10→10, 관찰자 증가 0).
- 대화 도트음 기본 켬(2026-11-20 사용자 승인). 끄기: `?blip=0` 또는 localStorage `moonforest-0.3-text-blip-v1`=`0`. 이전에는 `?blip=1`일 때만 났다.
- "세계를 그리는 중" 화면(사용자 요청): 떠다니는 빛무리 제거, 프롤로그 첫 그림을 검게 깔고 포인터 빛으로만 보이게, 클릭 시 빛무리 폭발과 밝은 섬광, 하단 금색 진행선과 %·남은 개수, 게임 화살표 커서(`drawing-veil.js`).
- 다운로드도 "세계를 그리는 중" 화면에서(풍경 로딩 화면 대신, 오류 카드는 그대로). 진행선 0~50%는 다운로드, 남은 MB 표시. 올라가는 빛가루는 되살리고 뿌연 빛무리만 제거. 리소스 503/429는 두 번 더 시도.
- 첫 다운로드 안내(사용자 문구): 처음엔 "한 번 그린 세계는 기억에 남습니다." + "처음으로 세계를 그리는 중… 42% 3.2 / 5.4MB", 다음부터 "그려 둔 세계를 펼치는 중". 기준은 `moonforest:world-drawn:v1`과 진행 중인 다운로드.
- 그리는 중 화면: 포인터 빛 제거(클릭·터치 때만 잠깐 밝아짐), 문구 깜빡임 제거, 다운로드 뒤 진행 단계 문구(바닥→나무→사람→귀여운 동물→사나운 동물→몬스터). 시작 단계에서 0.2 로딩 그림이 비치던 것(언어 팩 로딩 중) 차단.
- NPC 깨짐: 외곽선 껍데기를 몸 뒤로(zOffset), NPC 옷 안쪽 면 그리기(소매 속 검은 조각). 마부 Agree_Gesture는 앞치마가 손에 묶여 늘어나 대신 Talk 동작.
- 대화 중 게임을 멈추지 않음(입력만 정지): 달리던 자세로 굳던 것 해결. 대화 원화·창·글자가 큰 화면에 비례. 튜토리얼 단계는 화면 가운데 큰 금색 글씨.
- 오프닝 주인공: 누운 자세 대신 뒤판에 기대 앉아 졸기(`sit-pose.js`), 검·방패 숨김(튕겨 나오면 다시). 말 일어나기를 채 가운데에서(리그 v23).
- 0.3 산 능선: 둥근 언덕 대신 오목한 비탈과 능선 노이즈(같은 메시·정점 수, 0.2는 그대로). 페이지 스크롤 막음.

## 2026-11-20 (3) — 오늘 작업분 메모리·최적화 검토
- "세계를 그리는 중": 드러난 뒤 숨김 처리(이전: 실행 중 애니메이션 1·`will-change` 요소 64 → 0·0), 빛가루를 타일 배경 이동에서 작은 점(compositor)으로, 섬광 창 크기를 화면 비례로, filter·blend 제거.
- 진행률 전달: 프레임마다 객체·문자열을 만들던 것을 입력·결과 객체 재사용과 단계 변경 시에만 문구 조회로.
- 로딩 카드 검게 하는 규칙을 로고→타이틀 경로(`data-v03-veil`)로 한정(불러오기 화면의 진행 표시가 지워지던 것). 프롤로그 곡 디코드는 로딩이 끝난 뒤로.
- 앉은 자세: 프레임 경로의 배열 구조분해·임시 객체 제거. CLAUDE.md에 "화면 위에 얹는 연출(DOM)과 매 프레임 값 전달" 규칙 추가.
- PC 강공격 게이지가 아이콘과 J 글자를 함께 두르던 것을 검 아이콘 테두리에만 차게(0.3, `v03.css`).
- 튜토리얼 가운데 글씨: "할 일" 한 줄 + "조작" 한 줄, 최대 두 줄(줄 안에서 끊지 않음, 글자 크기는 화면 폭도 따름). 프레임마다 문자열을 잇던 것도 제거.
- 2026-11-20 오프닝: 마차를 곧은 평지 길로(비탈 진입선 제거), 끌채 경첩(쓰러진 말 옆 땅에 놓임), 마부 낙하·눕기·일어나 우회해 감사 인사, 주인공은 마차 뒤에서 굴러 등장, 늑대는 말을 물어뜯다 회피 단계에서 덤빔.
- 튜토리얼 순서 변경(이동 8m·시점·회피·방어 태세·일반 공격·방패 밀치기·강공격·처치 안내). 0.2 수치 변경: 이동 단계 1.5m→8m, 방어는 0.8초 유지.
- 마차 밀기: 방패 동작 대신 미는 자세(`story-poses.js`), 구령은 말풍선. 상호작용 버튼의 ?/! 제거. 대화 중 피격 없음.
- 슬로우 연출 설정(`slow-fx.js`): 기본 확대 20%→32%, 0.45초→0.7초, 일반 전투에도 적용(기본 켬).
- 로딩 화면에 맵 설명과 팁(`loading-lore.js`). 미사용 `sleep-pose.js`, `wagon-horse.glb` 삭제.

- 2026-11-20 오후: 지명(몬트하임 마을·윈드몬 대평원). 슬로우는 한 전투에 먼저 일어난 공격 1번만, 그때 화면 가장자리 집중선(설정으로 끔).
- 로딩 화면은 그림이 뜬 뒤 글자. 맵 진입 시 지역 이름 가운데 표시. 퀘스트 완료는 오른쪽 안내 카드로.
- 프롤로그 끝의 검은 화면·눈 깜빡임 제거(그림에서 장면으로 겹쳐 넘김). 프롤로그 글자는 줄이 보인 뒤 천천히.
- 0.2 수치 변경: 확대 기본·하한 2(0.3), 쓰러진 마차 충돌 범위를 실제 크기로. HP바 칸 제거·색 변경(플레이어 녹색, 적 붉은색).
- 말 리그 v25(기상 떨림 완화, 화면 미확인). 일반 공격 튜토리얼은 3연타까지.
- 적 타게팅(`combat-target.js`): 때리거나 맞은 적을 대상으로, 방향 없이 공격·방어하면 그 적을 봄. 연속 공격은 첫 타 대상을 추적. 0.2 공용 변경: 피격·방어 피드백에 때린 적 전달(인자 추가만).
- 프롤로그 둘째 줄 변경: "그 꿈에서, 세계는 누군가의 식탁 위에 차려져 있는 무언가처럼 보인다."(5개 언어).
- 맵 이동 직후 화면 아래 "이동 지점에 가까이 가세요" 안내 제거(0.3만, `map-travel.js`는 상태 표시만 추가).
- 타이틀 메뉴: 시작할 때 항목에 테두리 없음. 방향키·W/S로 움직일 때만 표시, 마우스를 움직이면 사라짐.
- 첫 실행 언어 선택: 고른 언어팩을 그 화면에서 받고(아래 선으로 진행 표시) 끝난 뒤 로고로. 언어팩 로딩은 로고 끝이 아니라 언어가 정해지는 즉시 시작.
- 타이틀 메뉴 표시를 하이픈에서 ▶로(글자 크기 기준, 세로 가운데). 메뉴 키는 문서에서 받음(장면이 뜨면 캔버스가 포커스를 가져가던 문제).
- 망토 스프링(`cape-spring.js`): 망토 뼈 격자 40점을 구워 둔 자리에 스프링으로 매달아 계산(늘어남 방지·몸 충돌·이탈 제한, 프레임당 약 0.05ms PC). **화면 검수 전이라 개발 서버와 `?cape=1`에서만 켜짐.**
- Meshy 연결(Claude 앱 로컬 MCP). 3D 생성은 요청 시에만, 이미지 생성에는 쓰지 않음(`CLAUDE.md`). `scripts/meshy.mjs`는 예비용.
- 병사의 검: 검 선택에 모양이 다른 검 추가(`equipment.js` 모양 교체, `soldier-sword.glb` 3,148면·KTX2). 0.2 공용 변경: 검 슬롯 선택지에 모델 항목(`SWORD_MODELS`), 공격력 +6(임시).
- 새 주인공 파츠 1차 생성(Meshy 7.1, 몸 8K·손/발/머리카락 4K): 몸·발 양호, 손은 다듬기 필요, 머리카락은 납작하게 나와 실패. 게임 코드 변경 없음.
- 새 주인공 v2 시험본: 사용자 웹 생성 몸(48,000면)·머리카락(22,000면)을 기존 골격·모션 9개에 연결(메시 형태 유지, 자세 차이는 스킨 bind 값에 기록), 플레이어와 같은 unlit·외곽선. 게임 미적용, 검수 페이지(`review/hero-v2/`)로 공유.
- 성능(폰 기록 2026-11-20): 슬로우 확대 동안 지형 세부 단계가 확대 전 화면 넓이를 쓰도록 고정(`zoom-lod-pin.js`), 무기 자세 맞춤의 넓은 탐색은 실패 뒤 0.6초 간격(`player-melee-aim.js`, 0.2 공용).
- 성능: 큰 KTX2 텍스처(최상위 단계 1MB 이상, 2048 이상 전부)를 가로 띠로 여러 프레임에 나눠 올리는 공용 처리(`split-texture-upload.js`, 0.3만, `?splitupload=0`). 다 올라간 뒤에만 로드 완료로 알려 화질 변화 없음. 실제 Babylon·실제 텍스처로 화소 차이 0 확인, 폰 미확인.
- 분할 올리기를 기본 꺼짐으로(주소 `?splitupload=1`인 탭에서만 켜짐). 검수 뒤 기본값 결정.
- 로딩 진행 표시: 세는 단위 없는 구간(모델 준비 등)을 지난번 걸린 시간으로 움직이게(`phase-share.js`), 0.3 카드 구간 재배분. 로딩바 모양을 맵 이동 로딩바로 통일.
- 프롤로그 자막: 두 번째 터치로 다음 자막. 스태미나 팁 카드를 다른 알림과 같은 위쪽 가운데로.
- 0.3 수치 변경: 일반 공격 연속기 3타 → 2타(3타째 강공격은 나중에 스킬로). 튜토리얼·팁 문구 5개 언어.
- 깬 직후 0.2 HUD가 보이던 문제 수정(이야기 장면 중에도 새 체력바를 붙임).
- 0.3 기본값 변경: 전투 슬로우·집중선 꺼짐(프레임 저하, 최적화 전까지). 저장 키 v2.
- 팁 카드: 모바일은 항상 맨 위 가운데(1차의 위치 변경 정정), PC는 원래 위치.
- 0.3 동작 변경: 전투 시작 후 경계 반지름 3배까지 전투 유지·복귀 중 재진입 시 즉시 재개. 몬스터가 마을 출구 도로까지 이동 가능. 고블린 침입은 마을 밖 도로에서 소환.
- 0.3 수치 변경: 몬스터 피격 반지름·플레이어 칼날/방패 타격 범위·플레이어 피격 반지름 각 +15%(`hit-scale.js`).
- 타이틀 로딩 값이 한꺼번에 뛰지 않고 빠르게 따라 올라가게(glide).
- 설정의 "타이틀로"가 페이지를 다시 열지 않고 돌아간다(`returnToTitle`, `story.stop`, 몬스터 런타임 `deactivate`). 이어하기는 같은 자리·같은 퀘스트에서. 다른 칸 불러오기는 아직 재로딩.
- 타이틀 로딩 값이 개수 뒤에서 멈추던 구간 수정.
- 다른 기록 칸 불러오기도 페이지를 다시 열지 않는다(`save.bindTo`, `api.reloadProgress`).
- 진단: 느린 셰이더 컴파일의 메시·재질 이름, 풍경 불러오기 단계별 시간, 예산 초과 준비 단계 이름, 브라우저 long task 목록을 성능 기록에 추가.
- 0.3: 값이 변하지 않는 애니메이션 채널을 처음·끝 키로 줄임(키 157만 → 81만, `?animkeys=full`로 비교). 포즈 오차 1e-5 이하.
- 공용: 길찾기 격자 간선을 노드당 1바이트로(대평원 140.6 → 30.4MB). 경로·비용·순서는 그대로라 0.2 동작도 같다.
- 0.3: 마을 출구 도로용 길찾기 격자를 로딩 중에 만든다(도착 첫 프레임 141~176ms 제거). 이동 규칙이 `VILLAGE_MAP`을 본다.
- 0.3: 맵 도착 때 등장인물 모델이 올라올 때까지 로딩 그림 유지(최대 4초).
- 진단: 느린 프레임의 스크립트 이름(long-animation-frame), 로딩 그림에 덮인 프레임 표시(`covered`).
- 0.3: 등장인물 7명 색상 텍스처를 KTX2(UASTC)로(GPU 장당 약 22MB → 5.6MB). 변환은 `Convert-Actor-KTX2.cmd`.
- 풀·허수아비·곰 KTX2는 0.1이 깨져 되돌림(공유 에셋은 0.1 재빌드 없이는 형식을 바꿀 수 없다).
- 공용: 풀·허수아비·곰 색상 텍스처를 불러올 때 KTX2로 교체(`texture-replacements.js`). 모델 파일은 그대로. 훈련장·곰 로더에 KTX2 디코더 초기화. 0.1은 재빌드 전까지 JPG/PNG.

## 2026-11-22
- 공용: 몬스터 복제와 외곽선 껍질의 경계 상자를 같은 지오메트리·같은 자세면 한 번만 계산하고 복사(`posed-bounds.js`). 복제마다 모든 정점을 CPU로 스키닝하던 것(PC 7~11ms, 폰 30~40ms)과 정점마다 만들던 좌표 객체 제거. 값은 SDK 결과와 동일(실제 곰·고블린 모델 테스트).
- 진단: 준비 예산 초과 목록의 '이름 없는 단계'를 구간 이름(`after <직전 단계>`, `shader:<메시>`)으로 기록. 느린 몬스터 갱신의 종류·상태(`slowFoe`), 프레임당 길찾기 시간(`navPathMs`, `navGridMs`) 추가.
- 수정: 몬스터 모델 로드가 KTX2 디코더 준비 실패에 막히지 않게(118ec94에서 깨진 테스트 9개 복구).
- 문서: CLAUDE.md에 자산 추가 시 최적화 체크리스트와 적용된 최적화 대장.
- 0.3 기본값: 그림자 매 프레임 갱신 꺼짐(프레임이 모자라면 두 프레임에 한 번), 내부선 꺼짐. 새 저장 키라 예전 선택은 한 번 초기화된다. 0.2는 그대로.
- 0.3: 글자 타이핑이 OS의 "동작 줄이기" 설정과 무관하게 항상 나온다(`?typewriter=0`만 끔).
- 공용: 배우용으로 준비한 셰이더 프로그램을 주인이 사라진 뒤에도 최근 96개까지 유지(맵을 다시 올 때 같은 셰이더를 플레이 중에 또 만들던 것 제거). `?qa=1`에서 `moonforestQA.preparedShaders`로 개수 확인.
- 늑대 계열 반격: 5초 안에 3번 움찔하도록 맞고도 공격을 못 했으면, 돌기(2~3초)를 건너뛰고 바로 반격한다. 반격 중에는 약공격에 움찔하거나 밀리지 않는다(피해는 그대로, 강공격·방패 밀치기는 여전히 넘어뜨린다). 0.3의 약공격 움찔 때문에 계속 때리면 늑대가 한 번도 공격하지 못하던 문제. 수치는 `WOLF_V02_TACTICS`의 `retaliate*`.
- 성능(공용): 늑대 계열 애니메이터가 변하지 않는 채널은 값만 쓰고, 전환이 끝난 뒤에는 혼합 보간을 건너뛴다. 자세는 그대로(1e-12 이내).
- 반격 선택 수정: 6m(종 크기 비례) 안이면 물기, 멀 때만 돌진(코앞에서 돌진을 골라 빗나가던 것).
- 늑대 계열 반격 규칙 변경(사용자 지시): 움찔하게 맞으면 움찔이 끝나는 즉시 공격한다(물러나기·돌기 없음). 5초 안에 3번 움찔하도록 자기 공격을 못 냈으면 그 반격은 약공격에 끊기지 않는다.

## 2026-11-23
- 공용(끊김): 로딩 중 몬스터 종 준비가 원본 재질만 컴파일하던 것을, 실제 몬스터와 같은 경로(툰 재질·외곽선·페이드·그림자 변형)로 숨긴 개체 하나를 준비했다가 치우는 방식으로 변경(`actor-encounter-adapter.js` `create.retain`). 만든 프로그램은 유지 장치가 붙잡는다. 종끼리는 하나씩 순서대로(아이폰 메모리 정점).
