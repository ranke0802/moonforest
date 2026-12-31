# 크로마 어워즈 시즌 2 준비 상태, v3

2026-12-31 갱신. 공식 페이지는 12-29 저장 사본 기준이며, 제출 양식은 로그인해야 열리므로 제출 전에 원문과 양식을 직접 확인한다.

## 마감

**1월 8일(금) 16:45 한국 시간** = 1월 7일 23:45 PT. **1월 6일(수)** 제출을 목표로 한다. 1월 5일부터는 큰 변경을 넣지 않는다.

| 날짜 (PT) | 어디 |
|---|---|
| 1월 7일 23:45 | [FAQ](https://chromaawards.com/faq), [ElevenLabs 글](https://elevenlabs.io/blog/chroma-awards-season-two-announcement)의 "How to enter" |
| **1월 1일** | 같은 ElevenLabs 글 앞부분 한 곳(오기로 보이나 양식에서 재확인 필수) |
| 1월 10일 23:59 | [공식 규정](https://chromaawards.com/terms) 2.1 |

## 분류: Experimental & Open Format을 권한다

[Experimental & Open Format](https://chromaawards.com/prizes/game-experimental-open-format)은 기존 분류에 딱 맞지 않는 게임과 낯선 조작을 받는다. 독일 장검 자세에서 자세로 옮겨 베고 받아치는 조작이 가장 남다른 강점이다. 대안은 [Interactive Narrative (Pickford)](https://chromaawards.com/prizes/game-interactive-narrative-presented-by-pickford)다. 한 작품은 한 분류에만 낼 수 있다.

## 할 일 표 (2026-12-31 기준)

| 상태 | 항목 | 오늘 상태 | 남은 할 일 |
|---|---|---|---|
| 완료 | 참가 자격 | 본인·가족 공무원 없음 확인(12-31 답변 #26) | 제출은 개인 이름으로 진행 |
| 완료 | 새 리카 정합 | 본편·프롤로그 00(`00-hd.webp`, `00.webp`)·공유 그림(`share-0.4.jpg`)·1장 마지막 편지 3D(`home-letter`)·제작기 1차 편집본 모두 새 리카로 일치 | 플레이 영상·썸네일 촬영 시 동일 빌드 사용 |
| 완료 | 음악 출처 & NOTICE | `NOTICE.txt` 2026-12-31 갱신(ElevenLabs 음악 8곡 + 효과음 37개, 스크립트 5개, Codex 초상 문구 제거). `AUDIO_CREDITS.txt`·설정 출처 반영 완료 | `archer` 배포 승인 시 함께 게시 |
| 완료 | 번쩍임 차단 | `elena-domain.js:676` `flashShatterDom()`이 `reducedMotion()`을 확인함. 제출 글도 `and the flashes`로 갱신 | — |
| 완료 | 영어 링크 미리보기 & GitHub README | 영어 우선 OG/미리보기 반영, 루트 `README.md` 0.4 웹 게임 소개 교체(`archer` 링크), Unity 글 `Docs/unity-prototype.md` 분리 | — |
| 진행 중 | 제작기 영상 | 1차 편집본(`MoonForest-making-of-v13-cut1.mp4`, 7:41.9, 영·한 자막 + `.srt`) 완료: PC 녹화 68장면 반영, 폰 화면→PC 화면 교체, 엘레나 변신 31초 보존, 팔꿈치 8,926프레임·성우 안내·Gemini 엔드카드 반영 | 사용자 검수. 필요 시 미촬영 14개 컷 추가 촬영 및 신규 12줄 음성(`vn15.mp3`) 보강 |
| 완료 | 마왕성 작은 드래곤 뿔 | 사용자 승인 후보 A(0.56배·뒤로 12°)·단일 패스 프레넬 림(`LORD_FS`) 반영 및 `v04-hall-king` 통과(#10) | 실기기(S23/아이폰) 육안 확인 |
| 대기 | 추가 효과음 60개·영어 낭독 | 나머지 60개 효과음·프롤로그 영어 낭독은 ElevenLabs 접근 대기(#14) | 연동 또는 음원 제공 시 HTML 비교·반영 및 `NOTICE.txt`·제출 글 숫자 재동기화 |
| 사용자 | 계정·양식·분류·Discord | 제출 사이트(`submit.chromaawards.com`) 미접속 | 가입 후 필수 칸·글자 제한·썸네일 크기·마감 날짜 확인, 분류 결정, Discord 질문(`05-discord-question-en.md`) |
| 사용자 | 외부 시험 | 안내 글 갱신(`04-tester-guide-ko.md`) | `try` 또는 `preview` 주소 확인 후 발송(1/2 저녁까지 피드백 수집) |
| 대기 | 심사 주소(`archer`) 배포 & 고정 | 현재 `try.moonforest.pages.dev`에 최신 0.4 반영 중. `archer` 미푸시 | **1/4**: 사용자 `"배포해"` 승인 후 `archer` 푸시, `moonforest.pages.dev` 확인 후 심사 종료까지 판 고정 |
| 대기 | 플레이 영상 & 썸네일 | 미촬영 | **1/4~5**: 고정된 공개 주소에서 영어 화면으로 촬영(YouTube "공개"), 양식 크기에 맞춘 썸네일 제작 |
| 대기 | 내려받기 링크 & 도구 증빙 | Meshy/Tripo 작업 목록은 `evidence/` 보관. ElevenLabs 기록·유료 플랜 화면 미캡처 | **1/5**: Discord 답변 확인(없으면 영상·썸네일·스크린샷·제출 글 공개 폴더), 도구 기록·플랜 화면 캡처(메일·결제 가림) |
| 대기 | 최종 제출 | — | **1/6(수)**: 새 창·폰에서 링크 확인 후 제출(배급 동의 규정 9.4 끄기 권장), 접수 화면 저장 |

## 함께 노릴 수 있는 상

| 상 | 조건 | 상금 |
|---|---|---|
| [Meshy 올해의 게임](https://chromaawards.com/prizes/game-meshy-game-of-the-year-award) | 게임 부문에 내고 Meshy를 비중 있게 쓰면 자동 대상 | 시상식 항공·숙박, Meshy 1년(3,000달러 상당) |
| [Meshy 도구 상](https://chromaawards.com/prizes/creative-tools-meshy-awards) | 태그와 증빙 | 1등 4,000달러, 11등까지 |
| [ElevenLabs 도구 상](https://chromaawards.com/prizes/creative-tools-elevenlabs-awards) | 태그와 증빙 | 1등 6,000달러, 22등까지 |
| [제작기, 게임 부문](https://chromaawards.com/prizes/behind-the-scenes-behind-the-scenes-game-division) | 제작기 별도 출품 (Discord에서 중복 가능 여부 확인) | 1등 2,000달러 |
