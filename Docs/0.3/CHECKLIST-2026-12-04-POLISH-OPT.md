# MoonForest 0.3 폴리싱 · 최적화 · 손맛 개선 변경사항 체크리스트 (2026-12-04)

> **작성 배경**: [MOONFOREST_0.3_폴리싱_최적화_마케팅전략_계획안.html](../Reports/2026-12-04/MOONFOREST_0.3_폴리싱_최적화_마케팅전략_계획안.html) 및 클로드 페이블 5.2 검토 의견서를 바탕으로, 게임에 치명적이지 않은 범위에서 **내장 GPU PC 보호 · 다운로드 병렬화 · 전투 손맛(Ember Parry) · AI 슬롭 폴리싱 · 파티클 Zero-Allocation**을 1차 구현한 인계 체크리스트입니다.  
> **기준 커밋**: `origin/warrior` `6058284e` (로컬 11/24 구버전은 `backup/local-warrior-2026-11-24` 브랜치 및 `stash@{0}`에 백업됨)  
> **배포 상태**: 로컬 `warrior` 워킹 트리/커밋 단계 — **미배포(push/sync 안 함)**

---

## 0. 반드시 지켜야 할 핵심 아트·운영 원칙 (다른 AI 필독)

- [x] **핵심 톤 방향 (2026-12-04 사용자 확정)**: **"내용은 다크 판타지이지만 귀여운 느낌(동화적·툰 매력)을 잃지 않아야 한다."** UI·로딩 문구·연출을 차갑고 딱딱한 직각 검정 톤으로 밀어붙이지 말고, 깊은 숲빛 잉크·부드러운 모서리·따뜻한 손맛이 공존하도록 유지할 것.
- [x] **0.1 동결 / 0.2 호환 엄수**: `ArcherPreviewSite/index.html`, `deployment-files.json` 무수정. 공용 `src`의 0.3 전용 동작은 `versionRoute.edition` / `world.gameplayV03` 분기 뒤에 배치.
- [x] **사용자 기결정 항목 100% 보존**:
  - 모바일 먼 외곽선 기본 ON (`quality-restore-settings.js` 무수정)
  - 대화음 단일 목소리 (`text-blip.js` `SHARED_VOICE` 무수정)
  - 모바일 기본 해상도/렌더 스케일 무변경
  - 신규 음원 미연결 (HTML 비교 검수·승인 규칙 유지)
  - `6058284e` / `3e14c04d` 1장 촌장 대사·할리안 단서 드랍 훼손 없음

---

## 1. 변경사항 체크리스트 (영역별 상세)

### A. PC 내장그래픽 보호 · GPU 티어 자동 판별 · 0.3 PC 프레임 가드
> **목적**: 브라우저가 고성능 외장 GPU 대신 내장 그래픽(Intel UHD/Iris Xe, AMD Radeon 통합, 소프트웨어 렌더러)으로 열렸을 때 고해상도(2x DPR)·2048 그림자·무제한 FPS로 프레임이 붕괴되는 문제 방어.

- [x] `ArcherPreview/src/renderer-diagnostics.js`
  - 기존 `readRendererInfo()` 반환 스키마(`{renderer, mode, api}`)는 100% 유지.
  - 신규 export 추가: `classifyGpuTier(info, caps)` (`'software' | 'integrated-low' | 'integrated-mid' | 'discrete' | 'unknown'`), `isConstrainedDesktopGpu(tier, touchDevice)`, `isIntegratedDesktopGpu(tier, touchDevice)`.
- [x] `ArcherPreview/src/render-policy.js`
  - `renderPixelRatio(..., options = null)`에 선택적 `{gpuTier}` 옵션 추가.
  - 데스크톱 `integrated-low` / `software`는 DPR 상한 `1.0`, `integrated-mid`는 DPR 상한 `1.5` 적용. (터치 기기, 외장 GPU PC, 기존 4인자 호출은 변화 없음.)
  - `RenderActivity.applyDefaultTargetForGpu(tier)` 추가: 사용자가 FPS를 명시 저장(`moonforest:frame-rate:v1`)하지 않은 통합 GPU PC에서는 기본 목표 FPS를 `60`으로 안정화.
- [x] `ArcherPreview/src/scene-lighting.js` & `ArcherPreview/src/world.js`
  - `createWorld` / `SceneLighting`에 `lowShadow = false` 옵션 추가.
  - `touchDevice || lowShadow`일 때 그림자맵 `1024`, `QUALITY_LOW`, `shadowFrustumSize = 64` 사용.
- [x] `ArcherPreview/src/main.js`
  - 적응형 레벨 저장 키를 터치(`moonforest-adaptive-level-v2`)와 데스크톱(`moonforest-adaptive-level-desktop-v1`)으로 분리.
  - 0.3 PC에서도 `AdaptivePerformance` 활성화(`enabled: !!versionRoute.edition`).
  - `updateGraphicsDevice()`에서 `gpuTier` 판별 후 `renderActivity.applyDefaultTargetForGpu(gpuTier)` 호출, `constrained` PC는 `adaptivePerformance.level = Math.max(level, 2)`로 보수적 시작.
  - 진단 스냅샷에 `gpuTier` 기록.
- [x] **신규 테스트**: `ArcherPreview/tests/gpu-tier-protection.test.js`

---

### B. 0.3 포그라운드 다운로드 제한 병렬화
> **목적**: 최초 진입 시 번들·리소스를 1개씩 직렬(`concurrency = 1`)로 받던 구간을 0.3 포그라운드 로딩에서만 제한 병렬(`concurrency = 4`, `packConcurrency = 3`)로 전환해 HTTP/2·CDN 대역폭 활용도 향상.

- [x] `ArcherPreview/src/resource-downloads.js`
  - `ResourceDownloads` 생성자 옵션에 `concurrency = 1`, `packConcurrency = 1` 추가 (0.1/0.2 및 기존 직렬 테스트 100% 호환).
  - 제한 동시성 워커 풀 `runPool` 구현 및 `stats.peakConcurrentTransfers` 계측.
  - `QuotaExceededError` / 네트워크 오류 / `AbortError` 발생 시 `batchAbort`로 형제 전송 즉시 중단.
  - `countFor(row)` 로컬 행 바인딩으로 병렬 전송 중 진행률 합산 경쟁 방지.
- [x] `ArcherPreview/src/startup-resources.js`
  - 0.3 포그라운드(`world.gameplayV03`) 다운로드에 `{concurrency: 4, packConcurrency: 3}` 전달.
  - 백그라운드 다음 맵 프리패치(`next-map-prefetch.js`)는 프레임 간섭 방지를 위해 직렬 유지.
- [x] **테스트 보강**: `ArcherPreview/tests/resource-downloads.test.js` (병렬 최대 4 스트림, 재방문 캐시 적중, Quota 오류 시 형제 중단 검증 추가).

---

### C. 전투 손맛 & Ember Parry (저스트 가드 보상 루프)
> **목적**: 저스트 가드 성공 시의 보상과 피드백을 극대화해 "공격→피격→저스트 가드로 회복+확정 치명 반격"의 공방 리듬 완성. (신규 셰이더 0개, 매 프레임 할당 0.)

- [x] `ArcherPreview/src/v03/vitality.js` & `ArcherPreview/src/v03/vitality-hud.js`
  - `claimRecoverable(fraction = 1)` 추가: 주황색 회복 가능 체력(Ember HP)을 즉시 실제 체력으로 회수.
  - `vitalityHud.settle()`이 실제 정수 회복량을 반환하도록 확장하고 `claimPlayerRecoverable(fraction = 1)` 추가(HUD 즉시 갱신).
- [x] `ArcherPreview/src/v03/combat-feel.js`
  - `HIT_STOP.justGuard = 0.09`, `KICK.justGuard = 0.085`, `KICK.playerHit = 0.065`, `KICK.block = 0.035`, `KICK.rollJustGuard = 0.016`, `KICK.rollPlayerHit = 0.012` 추가.
  - `PARRY_COUNTER = {seconds: 2.2, hits: 1, bonus: 22}` 추가.
  - `justGuard(foe)` 메서드 추가: 히트스톱 + 카메라 킥/롤 + 햅틱 진동 + 2.2초 확정 패링 반격 창(`parryCounterOpen`) 오픈 + 적 피격 미세 진동.
  - `note('player', ...)` 및 `note('block', ...)`에 카메라 반동·진동 추가 (`reducedMotion` 시 롤/진동 차단 준수).
  - **Enemy Impact Tremor (적 히트스톱 진동)**: 단일 슬롯, Zero-Allocation. `beforeRender()`에서 피격 적 비주얼 `carrier.position`에만 오프셋 적용 → `afterRender()`에서 즉시 원복 (물리·충돌·포즈 드리프트 0).
- [x] `ArcherPreview/src/boss-encounter.js`
  - `shieldPush`가 아니고 `!hit.critical && this.combat.isParryRiposte?.()`이면 확정 치명타(`hit.critical = true`, `damage = Math.round(damage * 1.3)`).
- [x] `ArcherPreview/src/v03/story.js` & `ArcherPreview/src/v03/boot.js` & `ArcherPreview/src/main.js`
  - `story.js`: `createStory`에 `onJustGuard` 콜백 추가, `justGuard(foe)`에서 호출.
  - `boot.js`: `battle.combat.isParryRiposte` 연결 (`dispose()` 시 `null` 정리), `onJustGuard`에서 `vitality.claimPlayerRecoverable(1)` → `api.showHealNumber?.(healed)` → `combatFeel.justGuard(foe)` → `bodyFlash('counter', foe)` 실행. `beforeRender()` / `afterRender()` 노출.
  - `main.js`: 모듈 수준 스크래치 `v03HealPoint`로 초록 회복 숫자 표시(`showHealNumber`, Zero-Allocation), `world.scene.render()`를 `try { world.v03?.beforeRender?.(); ... } finally { world.v03?.afterRender?.(); }`로 감쌈.
- [x] **신규 테스트**: `ArcherPreview/tests/v03-ember-parry.test.js`

---

### D. AI 슬롭 폴리싱 · 5개 언어 로딩 문구 · NPC 모션 분화 · `effect-world.js` Zero-Alloc
- [x] **초기 로딩 단계 문구 5개 언어 반영** (`ArcherPreview/src/v03/locales/{ko,en,ja,vi,zh}.js`)
  - 사용자 확정 한국어 문구 반영 (다크 판타지 서사 + 귀여운 동화적 매력 유지):
    - `title.stage.ground`: `초원의 길을 펼치는 중이에요`
    - `title.stage.trees`: `숲과 나무를 그리고 있어요`
    - `title.stage.people`: `세계를 살아가는 사람들을 그리고 있어요`
    - `title.stage.critters`: `초원의 작은 짐승들을 깨우고 있어요`
    - `title.stage.beasts`: `사나운 들짐승들을 불러오고 있어요`
    - `title.stage.monsters`: `어둠 속 마물들이 고개를 들어요`
  - `en`, `ja`, `vi`, `zh` 4개 언어도 동일 톤으로 동기화 완료.
- [x] **NPC 역할별 모션 속도·제스처 프로필 분화** (`ArcherPreview/src/v03/cast-models.js`)
  - `CAST_PROFILES` (`elder`, `innkeeper`, `chief`, `herbalist`, `smith`, `youth`, `driver`) 추가.
  - 역할별 `animRate` / `walkRate` / `fidgetChance` / `roamChance` / `fidgets` / `talk` 풀 분화 (`innkeeper.walkRate = 1` 및 `scriptedWalk` 속도는 기존 계약 그대로 보존).
- [x] **타이틀 인라인 SVG 크레스트 & UI 톤 조율** (`ArcherPreview/src/v03/title-screen.js`, `ArcherPreview/src/v03/v03.css`)
  - 타이틀 헤더에 초승달·다이아몬드 선화 인라인 SVG 엠블럼(`.v03-title-crest`, `aria-hidden="true"`, 4K/QHD 대응 `calc(22vw / var(--v03-ui,1))`) 추가.
  - 패널·대화창(`.v03-panel-box`, `.v03-dialogue-box`, `.v03-slot`, `.v03-gallery-row`): 깊은 숲빛 잉크(`#152019f5→#0d1510f7`) + 부드러운 5~6px 모서리·원형 슬롯 번호 유지 + 상단 금빛 책장식 선·이중 미세 라인 추가로 다크 판타지 깊이와 귀여운 동화적 매력 조화.
  - 프롤로그(`.v03-opening-haze`, `.v03-opening-glow`, `.v03-opening-motes`): 과한 CSS 블러/네온 글로우 절제 (DOM 구조·클래스·레이어 해제 규칙 보존).
- [x] **파티클 Zero-Allocation** (`ArcherPreview/src/effect-world.js`)
  - `particle()`에서 매 호출 생성하던 임시 배열 16개 + 채널 튜플 배열 제거, 직접 인덱스 대입 및 슬롯별 캐시 `subarray` 뷰(`slotViews`) 재사용.
- [x] **신규 테스트**: `ArcherPreview/tests/v03-polish-step4.test.js`

---

## 2. 클로드 페이블 5.2 검토 의견서 반영·기각 요약

| 검토 항목 | 판단 | 실제 반영 내용 |
| --- | --- | --- |
| `0bf46048` vs `6058284e` 10일 격차 동기화 | **수용** | 로컬 백업 후 `origin/warrior` `6058284e`로 동기화 완료 |
| 모바일 먼 외곽선 기본 OFF / 폰 해상도 0.85x / 대화음 다변화 | **수용(보류)** | 사용자 기결정 존중 — 건드리지 않음 |
| 신규 음원 생성 연결 | **수용(보류)** | HTML 비교 검수·승인 규칙 준수 — 미연결 |
| PC 내장 GPU 보호 & 0.3 PC 프레임 가드 | **돌파 구현** | 기존 `readRendererInfo` 스키마를 깨지 않고 `classifyGpuTier()` 신설로 안전 구현 |
| 다운로드 병렬화 | **돌파 구현** | 0.1/0.2 기본값 `concurrency=1` 유지, 0.3 포그라운드만 `4/3` 병렬 + 형제 중단 구현 |
| Ember Parry & 피격 적 진동 | **돌파 구현** | 신규 셰이더 0개, `beforeRender/afterRender` 비주얼 전용 진동으로 물리 드리프트 0 |
| `title.stage.*` 동화책 문구 존재 여부 | **재확인 후 반영** | `6058284e`에 남아 있던 문구 확인 → 사용자 피드백 반영해 "다크+귀여움" 6문구로 5개 언어 확정 |
| Babylon 배럴 import 정리 / `?mode=duel` / 실기기 S20 벤치마크 | **후속 단계 분리** | 1차 변경 위험도를 통제하기 위해 다음 단계 백로그로 분리 (아래 5절 참고) |

---

## 3. 검증 결과 (확인한 것 vs 확인 못 한 것)

### 확인한 것 (자동 검증 통과)
- [x] **이번 변경 직접 단위 테스트 14개 파일**: `106 / 106 PASS` (실패 0)
  - `gpu-tier-protection`, `v03-ember-parry`, `v03-polish-step4`, `resource-downloads`, `v03-i18n`, `v03-cast-life`, `v03-ui-tone`, `v03-combat-feel`, `v03-vitality`, `v03-hit-marks`, `renderer-diagnostics`, `adaptive-performance`, `scene-lighting`, `effect-world`
- [x] **핵심 CI·전투 회귀 테스트 39개 파일**: `384 PASS / 4 skipped / 1 fail`
  - 유일한 1건 실패(`v03-next-map-prefetch.test.js:581`)는 미수정 파일 `authored-placement-runtime.js`의 Windows CRLF 체크아웃에 대한 LF 정규식 매칭 문제(기존 코드, Ubuntu CI 환경에서는 LF). **이번 변경으로 인한 신규 실패 0건.**
- [x] **4회 맵 왕복 메모리 누수 검사 (`leak-probe.mjs 4`, `PROBE_MODE=v03,hitmarks,stage,horse,aura`)**: **누수 0**
  - `survivors`: 방문 0~6 전원 `""`, 최종 방문 7만 생존
  - `staged containers ever 356 still alive after the last release 0`
  - `hit marks 8 made 1 live 1 flashes 0 skipped` (신규 셰이더 0)
  - 힙 추이: 대평원 `199 → 206 → 206 → 204 MB`, 마을 `166 → 167 → 165 → 165 MB`
- [x] **메모리/수명 검토 (CLAUDE.md 필수 항목)**:
  - `combatFeel`의 `tremorNode`: 1슬롯 참조, `afterRender()` 즉시 원복, `clear()`/`dispose()` 시 `null` 해제.
  - `boot.js`의 `battle.combat.isParryRiposte`: `dispose()` 시 `null` 해제.
  - `resource-downloads.js`의 `runPool` abort 리스너: `finally`에서 `removeEventListener` 정리.
  - `effect-world.js`의 `slotViews`: `createEffectWorld` 클로저 소속으로 `dispose()` 시 인스턴스와 함께 GC.
  - `title-screen.js`의 `.v03-title-crest`: `layer` 하위 DOM으로 `dispose()` 시 `layer.remove()`와 함께 해제.
  - 신규 셰이더 프로그램 / WebGL 렌더 타깃 / 텍스처: **0개**.
- [x] **Vite 프로덕션 번들 빌드 dry-run (`vite build`)**: 통과 (`3,974` 모듈, 8.83초, 오류 0; `babylon-game` 6,355.79 kB / gzip 1,378.26 kB, `index` 716.34 kB / gzip 256.28 kB, `v03` 482.72 kB / gzip 175.22 kB).

### 아직 확인 못 한 것 (사용자 실기기·브라우저 검수 필요)
- [ ] **실기기(갤럭시 S20~S23) 60fps·발열·GC 주기**: Node/NullEngine 결과는 실기기 FPS·GPU 체감 승인이 아님.
- [ ] **내장 GPU PC 브라우저 실측**: Intel UHD/Iris Xe·AMD 내장 GPU 노트북에서 `gpuTier` 판별 및 DPR/그림자/60fps 보호 실제 체감.
- [ ] **전투 손맛 화면 체감**: 저스트 가드 시 Ember HP 즉시 회수 + 초록 회복 숫자 + 카메라 킥/롤 + 2.2초 확정 치명 반격 + 피격 적 히트스톱 진동의 실제 타격감.
- [ ] **타이틀 크레스트 · UI 톤 · 프롤로그 화면 시각 검수**: "다크 판타지 + 귀여운 매력" 밸런스가 의도에 맞는지 실제 화면에서 확인.
- [ ] **기존 브랜치(`6058284e`)에 이미 있던 미관련 실패 2건**:
  - `v03-ui-scale.test.js` (`html[data-elena-ending]` `11vh`/`30dvh`, `--mf-item-icon-size` `6vmin`, `boss.text` 1줄 폭 초과)
  - `v03-playthrough.test.js` (`createElenaLimbs` -> `caveFogFallback` -> mock scene의 `getClassName` 누락)

---

## 4. 사용자 검수 체크리스트 (직접 확인 포인트)

- [ ] **로딩 화면**: 6개 단계 문구("초원의 길을 펼치는 중이에요" ~ "어둠 속 마물들이 고개를 들어요")가 의도한 귀여운+다크 판타지 톤인지 확인.
- [ ] **타이틀 화면**: `MOONFOREST` 아래 초승달·다이아몬드 선화 크레스트 비율과 패널·대화창의 깊은 숲빛+금빛 책장식 선이 화면과 잘 어울리는지 확인.
- [ ] **전투(저스트 가드)**: 일부러 한 대 맞은 뒤(주황색 회복 가능 체력 생성) 다음 공격을 저스트 가드했을 때 ① 체력이 즉시 회복되고 초록 숫자가 뜨는지, ② 짧은 정지·카메라 반동·적 떨림이 시원한지, ③ 2.2초 내 반격이 확정 치명타로 꽂히는지 확인.
- [ ] **내장 GPU PC**: 외장 GPU가 꺼진 브라우저나 노트북 내장 GPU 환경에서 60fps 근처로 안정적으로 버티는지 확인.

---

## 5. 다음 AI 인계 백로그 (우선순위)

1. **실기기 성능 기준선 재측정**: 배포 후 S20~S23 `?bench=1` 및 내장 GPU PC 기록 확보 → Babylon 내부 잔여 GC(본 그리기 42~62KB, 물체 고르기 24~32KB) 착수 여부 판단.
2. **번들 경량화 측정**: `ArcherPreview/src/`의 `@babylonjs/core` 배럴 import 잔여 파일 점검 및 Vite 번들 감소량 실측 (`babylon-game` 6.35MB → 감량 여지 확인).
3. **기존 `6058284e` 테스트 2건 정리**: `v03-ui-scale.test.js` (`elena-ending` 뷰포트 단위 나눗셈, `boss.text` 폭) 및 `v03-playthrough.test.js` (`elena-limbs` mock scene 호환).
4. **마케팅 훅 2단계 (사용자 승인 시)**: `?mode=duel` 즉시 보스 결투 모드(타이틀에서 5초 내 알파 늑대/엘레나 결투 진입 + 클리어 타임·노히트·저스트 가드 횟수 결과 카드 공유).

---

## 6. 2차 실시간 플레이테스트 피드백 반영 내역 (2026-12-04 오후)

- [x] **HUD·대화·오디오·UI 폴리싱**: HUD 간격·획득 알림 페이드아웃, 대화 일러스트 오프스크린 디코딩 후 원자 전환(겹침 방지), 상태창·가방 메뉴 음악 유지(옵션창만 정지), 탈것창 말 기본 각도 우측 3/4 정면(`Math.PI * 0.21`) 및 다크 포레스트 스튜디오 배경(`#182221` + 비네트).
- [x] **1장 퀘스트·의뢰·진행 밸런스**: 레벨업 타이밍(`M10` Lv.2 / `M03` Lv.3 / `M04·bear` Lv.4), 대장장이 의뢰 2단계 분리(`S04` 수리 → 쇠조각×2 → `S07` 강화, 5개 언어), 우두머리 늑대(`M06`) 특수 의뢰화(붉은 `*` 마커·붉은 창, 5개 언어), 목책 방어(`W01`) `M11` 이후 해금 및 유다이 표시 후 재시작 복원, 목책 웨이브 홉고블린의 마물의 숲 단서(`clue-armor`) 오발동 차단.
- [x] **NPC·몬스터·이동·전투 개선**: NPC 제자리 걷기 수정(`Idle_02` 폴백·실제 이동 속도 동기화·초기 반경 복귀), 동굴 앞 제프리 합류 가속(`WALK_IN.speed = 2.8`), 사망 시 전투 직전 경계모드 위치 복귀, 전 몬스터 경계모드·시선 추적 보강, 말 평시 달리기·질주 발굽 흙먼지 및 주인공 달리기/질주/구르기 발뒤꿈치 흙먼지(`foot-dust.js`, 실외·동굴 색상 구분).
- [x] **마녀의 동굴·엘레나 보스전**:
  - 동굴 검기 거리 0 소멸(`destruction.js` `chipOnly` 가드) 및 근접 공격 동굴 셸 가로막힘(`scenery-strikes.js`) 수정.
  - 이어하기·사망·재입장 시 엘레나 미등장 버그 수정 + 2페이즈 비탄의 마녀 슬롯 영속화(`v03-elena-phase-v1`).
  - 비탄의 마녀 변신/등장 연출 ~9.4초 확장(팔·다리 솟구침 4.3초 + 3단계 파동 + 4.8초 등장).
  - 비탄의 마녀 팔연 데스레이 8연발 매 발(`.48초`) 플레이어 최신 위치 추격 재조준.
  - 엘레나 대면 컷씬 **B안(2D 일러스트 유지 + 화자 정면이 보이는 3D 오버더숄더 와이드 투샷)** 반영 및 `Elena_Idle` 루프 복원.
- [x] **NPC 고화질 원화 검수본 (미적용 · 승인 대기)**:
  - 11종 중 **10종 완료** (신규 일러스트 7종: `driver`, `farmer`, `herbalist`, `innkeeper`, `joachim`, `vivian`, `youth` + `Sources/` 1250px 원본 고해상도화 3종: `coachman`, `foster-father`, `elena`), 투명 배경 WebP 85% (~1024px) 변환 완료.
  - 비교 검수 HTML: `ArcherPreview/review-portraits-2026-12-04/index.html` (승인 전 `src/v03/portraits/` 미교체).
  - **할머니(`elder`) 1종**: 이미지 모델 5시간 쿼터(HTTP 429) 도달로 쿼터 복구 후 추가 생성 예정.
- [x] **2차 자동 검증**: 변경 관련 단위 테스트 18개 파일 **`156 / 156 PASS`** (실패 0), HTTP 200 확인 완료. (실기기 FPS·시각 체감은 브라우저 직접 검수 대상.)
