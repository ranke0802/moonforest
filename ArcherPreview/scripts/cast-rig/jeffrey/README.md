# 제프리의 새 머리 (2026-12-24, 사용자 검수 전에는 게임에 넣지 않는다)

생성된 머리(`out-heads/gen/g-1.glb`)를 지금 몸(r3)에 얹는다. 작업 폴더 `/home/claude/jeff`에서 순서대로:
`align.py`(초상화를 머리 정면에 맞춤) → `prep.py 3600`(기울기·크기·자리, 구워진 턱선과 목선의 골 고르기, 면 줄이기) → `cutbody.py`(옛 머리와 목 걷기) → `build.py`(목을 스카프 속까지, 얼굴과 머리의 그림 1024, 뼈 비중) → `parts.py`(스카프 안쪽 면, 스카프 비중 고르기) → `nose.py`(콧날 선 두 개, `src/v03/nose-line.js`용) → `pack.mjs`(KTX2, meshopt).
`see.py`는 화면 없이 보는 그림, `lines.py`는 콧날 선을 넣은 검수용 파일을 만든다. `gh.py`는 읽기.
