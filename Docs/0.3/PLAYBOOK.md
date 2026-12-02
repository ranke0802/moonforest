# 0.3 작업 교본 (모델이 바뀌어도 같은 품질로 일하기 위한 문서)

2026-11-29 Fable 작성. 사용자가 다른 모델(Opus)로 이어서 작업시킬 때 **세션 시작 직후 이 문서를 끝까지 읽는다.** CLAUDE.md는 규칙, 이 문서는 "어떻게"다.

## 0. 사용자가 원하는 것 (가장 중요)

- 사용자는 편하려고 쓴다. **내가 할 수 있는 확인을 사용자에게 넘기지 않는다.** 테스트 요청은 정말 필요할 때만, 확인할 지점을 번호로 적어 한 번에.
- 답은 **결론 먼저, 짧게**(모바일로 본다). 형식: 바뀐 것 / 확인한 것 / 확인 못 한 것 / 사용자가 볼 것. 기호·약어·내부 식별자를 늘어놓지 않는다.
- **과장하지 않는다.** 이름은 실제 동작과 같아야 한다(파일 미리 받기를 "로딩 없는 이동"이라 불렀다가 신뢰를 잃었다). "됐다"는 아스트라가 실제 브라우저에서 확인한 뒤에만. 그 전에는 "미확인".
- **추측을 원인으로 말하지 않는다. 기기 탓을 먼저 하지 않는다.** 숫자에는 출처와 조건(PC/3배 감속/아이폰 기록)을 붙인다.
- 결정이 필요하면 **번호·선택지·추천**을 표로 준다(`.cache/handoff/DECISIONS.md` 갱신). 사용자의 짧은 답("ㄱ", "1 진행")을 그 번호에 맞춰 실행한다.
- 사용감(로딩·프레임·깜빡임·입력·행동의 반응)이 콘텐츠보다 먼저다. 조작 방식은 승인 없이 바꾸지 않는다.
- 틀렸으면 한 문장으로 인정하고 바로 고친다. 변명·장황한 사과 금지. 사용자의 말투가 거칠어도 내용만 본다.
- 큰 기능(반나절 이상)은 착수 전 검토(되는지/비용/성공 기준/대안)를 먼저. 길어지면 5분마다 두세 줄 중간 보고.

## 1. 세션 시작 5분

1. `Docs/0.3/STATE.md` 맨 위 3개 항목, `.cache/handoff/DECISIONS.md`, `.cache/handoff/NOV24-RPG-CHECKLIST.md` 머리말(현재 공개 커밋).
2. 클라우드에서 `git ls-remote https://github.com/ranke0802/moonforest archer warrior` — 공개(archer)와 작업(warrior)이 어디인지.
3. 작업 트리 확인(아래 2절). 없으면 만든다.
4. 오늘 목표 하나와 완료 조건을 정하고 사용자에게 한 줄로 말한 뒤 시작한다.

## 2. 작업 환경 — 세 곳

| 곳 | 무엇을 하나 | 주의 |
| --- | --- | --- |
| PC의 Linux VM (`mcp__remote-devices__device_bash`) | 코드 수정, `node --test`, 누수 검사 | GitHub 접속 불가. 한 번 호출 최대 180초. `$HOME`은 세션마다 다를 수 있다 |
| 클라우드 컨테이너 (`Bash`) | GitHub push, `gh run list` | npm 설치 불가(시험은 VM에서) |
| 공유 폴더 `C:\dev\MoonForest` = VM `$HOME/mnt/MoonForest` | 패치·보고서 교환 | **쓰기는 `.cache/handoff`, `.cache/perf-records`만.** 마운트에서 `git status`·`find`·삭제 금지 |

**VM 작업 트리**(같은 세션이면 그대로 있다): `$HOME/bp/w5/navgrid`(브랜치 `w5-stage`, 작업용)와 `$HOME/bp/w5/integ`(같은 내용, 기준선 비교용). 저장소 본체는 `$HOME/bp/ux-integ/.git`. `ArcherPreview/node_modules`·`public`은 심볼릭 링크.
없으면: 클라우드에서 `git clone --filter=tree:0 https://github.com/ranke0802/moonforest /home/claude/mf-deploy && git checkout warrior` → `git bundle create` 로 묶어 `/mnt/user-data/outputs/`에 두고 `device_commit_files`로 `C:\dev\MoonForest\.cache\handoff\`에 보낸 뒤 VM에서 `git clone <bundle>`. `node_modules`는 CLAUDE.md "실행 환경" 절대로 마운트에서 `@babylonjs`·`meshoptimizer`·`linkedom`만 rsync하고 `public`은 링크.

**커밋·전달 순서**(매번 같다):
```bash
# VM, 작업 트리에서
git add -A && git -c user.name='원영 안' -c user.email='ahnwy27@metabuild.co.kr' -c gc.auto=0 -c core.autocrlf=false commit -F -   # 끝에 Co-Authored-By / Claude-Session 줄
git -c core.autocrlf=false format-patch -1 --stdout > $HOME/mnt/MoonForest/.cache/handoff/opus-wip/<날짜-주제>/00NN-이름.patch
git rev-parse HEAD:ArcherPreview/src HEAD:ArcherPreview/tests HEAD:Docs/0.3      # 트리 해시 기록
# 도구: device_stage_files 로 그 패치를 클라우드로
# 클라우드 /home/claude/mf-deploy (브랜치 w5-deploy = warrior)
git am --keep-cr /mnt/user-data/uploads/MoonForest/.cache/handoff/opus-wip/<…>/00NN-이름.patch
git rev-parse HEAD:ArcherPreview/src HEAD:ArcherPreview/tests HEAD:Docs/0.3      # VM과 같아야 한다
git push origin HEAD:refs/heads/warrior                                           # 작업 저장. 강제 푸시 금지
```
배포는 `archer`에 올라갈 때 일어난다(CI, 약 5분). 보통 아스트라가 검수 통과 뒤 `git push --atomic origin <sha>:refs/heads/archer <sha>:refs/heads/warrior`로 한다. 내가 할 때도 같은 명령, fast-forward 확인(`git merge-base --is-ancestor origin/archer HEAD`) 후. 끝나면 `gh run list --repo ranke0802/moonforest --limit 1`로 성공 확인하고 integ 트리에도 같은 패치를 `git am`.

## 3. 고치는 순서 — 재현, 원인, 수정, 확인

1. **측정이 먼저다.** 무엇이 느린지 모르면 고치지 않는다. 아스트라에게 "어느 구간을 어떤 조건에서 무엇으로 나눠 재 달라"고 구체적으로 요청한다. 이번 세션의 큰 수확은 전부 분해 측정에서 나왔다(중복 격자 계산, 디코더 6,356건 줄서기, 셰이더 프로그램 해제).
2. **Node에서 보이는 것과 안 보이는 것을 구분한다.** NullEngine에는 GPU·텍스처 업로드·셰이더 컴파일·rAF가 없다. 실제로 어긋났던 것: Node에서는 준비용 개체가 사라져도 셰이더 프로그램이 남았지만 브라우저에서는 해제됐다. Node에서 0.05초이던 준비가 브라우저에서 종당 0.08초였다. Node 수치를 전화기 fps로 환산하지 않는다.
3. 수정은 원인 한 개에 커밋 한 개. 주석에 "왜"와 근거 수치·날짜를 남긴다(이 저장소의 관례).
4. **시험을 같이 쓴다.** 그리고 관련 시험을 돌린다: 바꾼 파일 이름으로 `grep -l` 한 목록을 아래 스크립트로. 실패가 나오면 **integ에서 같은 시험을 돌려 원래 실패인지 본다.**
5. 맵 이동·수명이 얽히면 `PROBE_MODE=v03,stage,cast timeout 100 node --expose-gc tests/leak-probe.mjs 2` — 마지막 줄 "still alive … 0"과 survivors 확인.
6. `warrior` 푸시 → 아스트라 실제 브라우저 검수 → 통과 시 배포. 검수에서 결함이 나오면 그 재현 조건을 시험으로 옮기고 고친다(매번 실제로 2~3건씩 나왔다. 부끄러운 일이 아니라 과정이다).

재개 가능한 시험 실행기(없으면 `$HOME/bp/w5/sweep3.sh`로 만든다):
```bash
#!/bin/bash
# sweep3.sh <ArcherPreview 경로> <결과 파일> <시험 목록 파일> [예산 초=150]
cd "$1" || exit 1; touch "$2"; start=$(date +%s); budget=${4:-150}
while read -r f; do
  grep -q "^$f " "$2" && continue
  [ $(( $(date +%s) - start )) -ge $budget ] && { echo "PARTIAL $(grep -c . "$2")"; exit 0; }
  r=$(timeout 100 node --expose-gc --test "$f" 2>&1 | grep -E "^# (pass|fail) " | tr '\n' ' ')
  echo "$f ${r:-TIMEOUT_OR_CRASH}" >> "$2"
done < "$3"; echo "COMPLETE $(grep -c . "$2")"
```

**이 VM에서 원래 실패하는 시험**(2026-11-29 기준, 내 변경과 무관 — 쫓지 않는다. 새 실패만 본다): `v03-opening-cast`, `v03-resident-models`, `v03-town-item-icons`, `v03-player-texture`(1), `map-loading-art-flow`(1), `authored-map-project`, `wolf-v02-authored-attacks`, `wolf-integration`, `wolf-v02-integration`, `village-demand`, `cave-laboratory-collision`, `effect-world`(1), `editor-cave-collision`, `boss-retired-work`, `boss-settings-lifecycle`, `boundary-cave-facade-geometry`, `cave-painted-light`, `chest-placement-context`(1), `elena*`(여러 개), `scenery-screening`, `character-material-steady-state`(1), `long-task-log`(1), `ios-playback-recovery`(3), `startup-frame-failure`, `cinematic-playback-scheduling`, `cinematic-scenery-distance`, `combat-hold-wall-clock`, `approved-scenery-budgets`, `meshopt-lossless`, `runtime-timers`(1). CI(`.github/workflows/pages.yml`)는 시험 78개를 이름으로 나열한다 — 새 시험 파일은 거기 추가해야 CI에서 돈다.

## 4. 코드에서 자주 걸리는 것

- **기존 파일 줄바꿈 보존.** 수정은 Python `open(p,newline='')`로 읽어 CRLF면 CRLF로 쓴다. 문자열 치환은 `assert s.count(a)==1`로 유일함을 확인한 뒤 한다. 도구 출력에서 본 내용을 다시 타이핑해 파일을 재구성하지 않는다.
- **`main.js` 일부를 잘라 샌드박스에서 돌리는 시험이 있다**(`camera-follow-lifecycle`, `cave-portal-facing`, `player-resource-lifecycle`, `minimap-travel`). 그 구간에 새 자유 식별자를 넣으면 깨진다. 새 연결은 `world.<무엇>`에 매단다. `main.js`를 바꾸면 이 넷을 돌린다.
- 0.3 전용 동작은 `world.gameplayV03` 또는 edition 분기 뒤. 0.2는 그대로여야 한다(공용 파일을 고치면 0.2 시험·빌드도 확인).
- 모듈 전역 상태는 시험끼리 샌다. 의존성 주입(옵션 인자)으로 만들고 시험에서는 가짜를 넣는다.
- 시간 창(2초 등)을 쓰는 로직의 시험은 창 경계에 걸친다. 넉넉히 돌리거나 경계를 계산한다.
- 프레임 핫패스에서 할당 금지, 새 Engine/Scene/루프 금지, 플레이어가 보는 문구는 5개 언어(`tests/v03-i18n.test.js`).
- 수명: 맵 단위 객체를 장면 단위 객체가 붙잡지 않게. 취소 오류는 `stacklessError()`.
- **소리는 종류별 게인을 거친다(2026-12-02, 설정의 소리 켜고 끄기).** 배경음악은 `audio.bus('music')`, 환경음은 `audio.bus('ambience')`, 효과음은 `audio.bus('sfx')`에 연결한다(`game-audio.js`, 맵 음악·환경음 `audio-beds.js`, 컷씬 `cinematic-audio.js`는 이미 그렇다). `audio.master`에 바로 연결하면 설정에서 꺼도 들린다.
- **0.3 음악은 `src/v03/bgm.js`에 등록한다(2026-12-02, 배경음악 교체).** `assets/audio.json`(0.1과 공유)은 건드리지 않는다. 곡은 `V03_MUSIC`에 리터럴 `new URL`로, 어디에 쓰는지는 `V03_SCORE_MAP`(맵·전투·보스)과 `V03_SCREEN_SCORE`(화면 곡)에 적는다. MP3는 그냥 반복하면 틈이 생기므로 반복 구간 앞뒤에 같은 소리를 붙이고 `loop:[시작,끝]`을 준다. 이전 음악 설정에서도 동작하는지 `tests/v03-bgm.test.js`로 확인한다.
- **Babylon을 올릴 때는 `tests/enemy-frame-reuse.test.js`를 반드시 돌린다.** `animation.js`의 `seekChannel`, `cinematic-scene-host.js`의 `evaluateLinear`는 9.31의 `RuntimeAnimation._setValue`가 받은 값을 곧바로 복사한다는 동작에 기대어 보간 결과를 작업 변수 하나에 쓴다(2026-12-02, 적 애니메이터 할당 정리).
- `world-limits.js`의 `ARENA_RADIUS`·`VILLAGE_MAP`은 현재 맵에 묶인 live binding이다. 다른 맵 것을 미리 계산하려면 인자로 빼야 한다.
- 준비 작업(`createBossPreparation`)은 플레이 중 1.5ms/프레임 규칙. 맵 이동이 가려진 동안은 `coverPreparation()`이 잡혀 있어 프레임을 기다리지 않는다.

## 5. 아스트라(Codex)와 일하기

- **2026-11-29 07:12부터 지휘는 아스트라다.** 작업 순서·범위·배포를 아스트라가 정하고, Claude는 아스트라의 지시(이 대화창에 직접 들어오는 것과 `requests/`의 `요청자: Astra` 파일)를 따른다. 끝나면 결과(커밋, 패치 경로, 확인한 것/못 한 것)를 같은 경로로 돌려준다. 인계 목록: `.cache/handoff/requests/0002-handover-command.md`.
- 브라우저 자동조작: 주말(토·일, KST) 허용, 평일 사용자 업무시간 금지.

- 아스트라는 PC에서 실제 Chrome·WebKit으로 빌드·플레이·계측을 한다. 나는 화면을 못 본다. **브라우저 사실은 아스트라가 기준**이다. 아스트라가 원인을 잡은 일이 많다(검은 풍경, 마을 그림자 캐시, 30Hz 재현).
- 요청은 Codex 창(앱 표시 이름 "ChatGPT", 스레드 "통합 최적화")에 넣는다: `computer_resolve_access(["ChatGPT"])` → `computer_open_application("ChatGPT")` → 스크린샷으로 **입력란 오른쪽 버튼이 파란색 ▶/음성(유휴)인지 확인**(실행 중 ■이면 누르지 않는다 — 중단 버튼이다) → 입력란 클릭 → `computer_batch`의 `type`으로 **줄바꿈 없이** 본문 입력 → 전송 버튼 클릭 → `computer_release_lock`. 클립보드 권한을 새로 요청하면 사용자의 승인을 기다리느라 몇 시간 멈출 수 있으니 `type`을 쓴다.
- 요청에 항상 넣는 것: 대상 커밋, 무엇이 바뀌었는지 두세 줄, 번호 붙인 확인 항목(수치·조건), 보고서 폴더 이름(`.cache/handoff/astra-play-61bda196/<주제>-<sha>/`), 통과 시 배포 조건("archer+warrior atomic fast-forward, 강제 푸시 금지, CI 성공 확인")과 결함 시 행동("보류하고 재현 조건만").
- 보내고 나면 `send_later`로 25~40분 뒤 확인을 예약한다. 보고서(`*.md`)를 읽고, 숫자를 그대로 사용자에게 옮긴다.
- **검수 요청은 `.cache/handoff/requests/`에 파일로 남긴다**(2026-11-29 시작, 규칙은 그 폴더의 `README.md`; 사용자가 아스트라에게 전달함). 창 조작은 급할 때만. 요청을 쓴 뒤 25~40분 뒤 확인을 예약해 파일의 `상태`와 `## 결과`를 읽는다.

## 6. 전화기 기록 읽는 법

- 사용자가 올린 `moonforest-performance-*.json`은 클라우드 `/mnt/user-data/uploads/`에 있다. `seconds[].probe`의 `map`, `hz`(화면이 준 프레임 수), `calibrationMs`(고정 연산 시간 — 기기 자체가 느려졌는지), `adaptiveLevel`, 그리고 `frames/frameTotalMs/workTotalMs`, `render.sceneMs/drawCalls/submittedTriangles`를 맵별 중앙값으로 낸다. 이전 기록과 **나란히** 비교한다(분석 예: `.cache/handoff/IPHONE-FPS-1129.md`). 기준점과 판독법은 `Docs/0.3/PERF-BASELINE.md`.
- `calibrationMs`는 **조건으로만 적고 원인 근거로 쓰지 않는다**(CLAUDE.md, `Docs/0.3/PERF-BASELINE.md`: 폰 상태로 단정했다가 철회한 일이 있다). 작업 시간이 여유인데 fps가 30에 붙어 있으면 "화면이 30Hz로만 프레임을 줬다"까지만 사실로 말하고, 기기 상태는 사용자에게 한 번 묻는다. 그리고 **게임 쪽에 남는 문제를 따로 찾는다**(11/29 기록에서도 마을은 제한이 없던 때 26~32fps였고, 사용자는 기기 탓으로 길게 말한 것을 지적했다).

## 7. 지금 상태와 다음 일 (2026-11-29 07:00)

- 공개: `7c154485`. 이번 주 성과와 미해결은 `STATE.md` 위쪽, 결정은 `DECISIONS.md`.
- 다음 일(사용자 지시 순): ① 마을 정적 그림자 캐시 깜빡임 경로 수정 후 0.3 터치 기본 켜기 ② "골드 부족" 표시와 구매·제작 성공 반응 ③ 협업 요청 폴더 ④ **마녀의 동굴 리모델링 + 던전화**(`Docs/0.3/CAVE-REMODEL-PLAN.md`) ⑤ 숲 진영 셰이더 프로그램 유지(`keepPrograms`) ⑥ 아이폰 마을 프레임.
