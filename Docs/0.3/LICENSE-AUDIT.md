# MoonForest 0.3 — 상업 출시 전 자산 · 라이선스 전수 감사 (2026-12-07)

저장소의 `ArcherPreview/package.json`, `ArcherPreview/public/*NOTICE*/*CREDITS*/*LICENSES*`, `Docs/0.3/ASSETS.md`, `Sources/source-inputs.json`(3,760개 항목)을 기준으로 상용 공개 전 확인해야 할 법적·라이선스 항목을 정리한 감사표입니다.

> 본 문서는 엔지니어링 점검표이며 법률 자문이 아닙니다. 실제 유료화·스토어 출시 전 최종 약관 원문을 직접 대조하세요.

---

## 1. 카테고리별 현황 요약

| 분류 | 주요 자산 / 패키지 | 확인된 라이선스 / 출처 | 상업 이용 가능 여부 | 출시 전 필수 조치 |
|---|---|---|---|---|
| **3D 엔진 · 로더** | `@babylonjs/core` 9.31.0, `@babylonjs/loaders` 9.31.0 | Apache License 2.0 (`THIRD_PARTY_LICENSES.txt`) | ✅ 가능 | `THIRD_PARTY_LICENSES.txt` 배포 유지 (완료) + 설정/크레딧 링크 연결 |
| **압축 · 디코더** | Basis Universal / KTX2 (`KTX2_NOTICES.txt`), `meshoptimizer` 1.3.0 (`meshoptimizer-NOTICE.txt`) | Apache 2.0 / MIT | ✅ 가능 | 고지 파일 배포 유지 (완료) |
| **UI 글꼴** | Galmuri 픽셀 글꼴 (`ArcherPreview/src/v03/fonts/`) | SIL OFL 1.1 (`LICENSE.txt` 포함 배포 확인됨) | ✅ 가능 (글꼴 파일 단독 판매 금지) | 크레딧에 SIL OFL 표기 유지 |
| **모션 데이터** | CMU Graphics Lab MoCap (`NOTICE.txt`), Mixamo (Adobe) | CMU (상업 제품 내장 허용 · 데이터 재판매 금지, CC0 아님) / Mixamo (상업 게임 내장 허용) | ✅ 가능 (고지 필수) | `NOTICE.txt` CMU NSF EIA-0196217 고지 유지 |
| **기존 오디오 (51키 + 승마)** | Scott Buckley `'The Summoning'` (`AUDIO_CREDITS.txt`), Freesound 승마 음원 (`horse-audio-r1/AUDIO_CREDITS.txt`) | **CC-BY 4.0** (Scott Buckley) / Freesound 원음별 라이선스 | ⚠️ **조건부 가능 (저작자 표기 필수)** | ① 게임 내 크레딧/설정에서 `audio-credits.html`·`AUDIO_CREDITS.txt` 접근 가능하게 연결 ② Freesound 4곡(`188221`, `385947`, `538697`, `175356`) 개별 CC0/CC-BY 확인·기재 |
| **0.3 신규 BGM 8곡** | `src/v03/bgm.js` 등록 8곡 (맵 4·전투·엘레나 2·프롤로그) | 저장소에 생성 출처·약관 기록 부재 | ⚠️ **확인 필요** | 생성 도구(예: Suno/Udio/직접 작곡 등) 및 생성 시점의 **유료 상업 플랜 여부** 확인·기록 |
| **향후 추가 오디오 (예정)** | **ElevenLabs**로 생성 예정인 신규 SFX·환경음 | **ElevenLabs 이용약관** | ⚠️ **플랜 확인 필수** | **반드시 유료 플랜(Starter 이상)에서 생성**(Free 플랜은 비상업 전용). 생성 후 기존 원본과 동일 RMS 비교 검수 → 승인 시 연결 + 출처 기록 |
| **AI 생성 3D 모델** | Tripo / Meshy 3D 모델 (주인공·몬스터·NPC·소품, `ASSETS.md`) | Tripo / Meshy 플랜별 라이선스 | ⚠️ **생성 시점 플랜 확인 필요** | 무료 플랜 생성분(CC-BY 4.0 등)과 유료 플랜 생성분(상업 소유권) 구분, 결제 영수증/생성 이력 보관 |
| **초상 · 프롤로그 · UI 원화** | `src/v03/portraits/`, `src/v03/prologue/`, `src/v03/art/` | 사용자 제작 / AI 생성 원화 | ⚠️ **확인 필요** | 생성 도구 약관 확인 + `Sources/source-inputs.json` 미등록 원본(`2026-11-26-ride-v1`, 초상 원본 PNG 등) 등록 완료 |

---

## 2. 소프트 런칭 전 필수 체크리스트 (우선순위 순)

1. **[P0 · CC-BY 의무]** 타이틀 또는 설정 화면 하단에 **"크레딧 · 라이선스"** 버튼/링크를 두어 `AUDIO_CREDITS.txt`, `horse-audio-r1/AUDIO_CREDITS.txt`, `THIRD_PARTY_LICENSES.txt`, `NOTICE.txt`를 플레이어가 직접 열람할 수 있게 연결한다.
2. **[P0 · 생성 플랜 확인]** Tripo·Meshy 3D 모델과 0.3 신규 BGM 8곡이 **상업 이용이 허용되는 유료 플랜(또는 권리 보유 음원)**에서 생성되었는지 계정 이력을 확인하고, 결과를 이 문서 하단에 날짜와 함께 기록한다.
3. **[P1 · Freesound 4종 확인]** `horse-audio-r1/AUDIO_CREDITS.txt`의 4개 링크(`188221`, `385947`, `538697`, `175356`)가 CC0인지 CC-BY인지 확인해 라이선스 줄을 보강한다.
4. **[P1 · ElevenLabs 규칙]** 향후 ElevenLabs로 효과음·환경음을 추가 생성할 때:
   - 유료 상업 플랜 계정으로 생성
   - `Sources/audio/elevenlabs-<날짜>/`에 원본 WAV 보존 및 `Sources/source-inputs.json` 등록
   - 기존 원본 51키와 같은 RMS 음량에서 HTML 비교 검수 후 승인본만 게임 연결
5. **[P2 · 미등록 원본 정리]** `Docs/0.3/ASSETS.md`에 미등록으로 표시된 `Sources/ui/moonforest-hud/2026-11-26-ride-v1/` 및 초상 원본 PNG를 `Sources/source-inputs.json`에 등록한다.

---

## 3. 감사 이력 기록란

- `2026-12-07`: 1차 전수 스캔 완료 (`package.json`, `public/*CREDITS*/*NOTICE*/*LICENSES*`, `source-inputs.json` 3,760항목 확인). 사용자 측 유료 플랜·Freesound 개별 라이선스 최종 확인 대기.

### 확인 기록
- 2026-12-23: ElevenLabs 계정은 **유료 플랜**이다(사용자 확인). 0.4의 효과음 16개(`src/v03/audio/sfx`, `sfx-extra.js` `v04_*`와 `v03_alarm_bell`)는 2026-12-22에 이 계정으로 만들었고 2026-12-23에 사용자가 승인했다.
- 2026-12-24: 엘레나 변신 효과음 6개(`v04_turn_heave/tear/slap/bone/rise/choir`, `src/v03/audio/sfx/turn-*.mp3`)를 같은 계정으로 만들었고(7클립, 모두 18.0초) 사용자가 같은 날 승인해 연결했다.
