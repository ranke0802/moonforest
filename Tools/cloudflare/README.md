# MoonForest 0.3 — Cloudflare Pages + R2 + 무쿠키 퍼널 전환 가이드

GitHub Pages(월 100 GB soft limit)의 트래픽 차단 위험을 없애기 위해,
정적 페이지(HTML/JS/CSS)는 **Cloudflare Pages**, 불변 대용량 자산(`assets/content/*`, `assets/bundles/*`, 약 540 MiB)은 **Cloudflare R2(Egress 영구 무료)**로 분리 서빙하는 구성입니다.

> 기존 GitHub Pages 배포는 그대로 동작합니다. `moonforest-asset-base` / `moonforest-funnel` 메타 태그가 없는 빌드에서는 기존 상대 경로와 0-네트워크 무동작을 100% 유지합니다.

## 계정 개설 후 5분 연결 순서

1. **R2 버킷 생성**: Cloudflare 대시보드 → R2 → 버킷 `moonforest-assets` 생성 → Public Access(커스텀 도메인 예: `https://assets.yourdomain.com` 또는 `pub-xxxx.r2.dev`) 활성화 + CORS에서 Pages 도메인 `GET/HEAD` 허용.
2. **분리 빌드 생성** (저장소 루트에서):
   ```bash
   node ArcherPreview/scripts/ci-build-releases.mjs
   node ArcherPreview/scripts/stage-cloudflare-r2.mjs _cf_site \
     --asset-base=https://assets.yourdomain.com/ \
     --funnel-url=https://moonforest-funnel.<account>.workers.dev/event
   ```
3. **R2 불변 에셋 업로드** (동일 해시 파일은 재업로드 불필요, `Cache-Control: public, max-age=31536000, immutable`):
   ```bash
   npx wrangler r2 object put moonforest-assets/assets/... # 또는 rclone sync _cf_site/r2 r2:moonforest-assets
   ```
4. **Cloudflare Pages 배포** (25 MiB 이하 파일만 포함, 스크립트가 자동 검증):
   ```bash
   npx wrangler pages deploy _cf_site/pages --project-name=moonforest
   ```
5. **무쿠키 7단계 퍼널 Worker 배포**:
   ```bash
   cd Tools/cloudflare
   cp wrangler.toml.example wrangler.toml
   # wrangler.toml에 KV 또는 Analytics Engine 바인딩 ID 기입 후:
   npx wrangler deploy
   ```

## 수집되는 7단계 이벤트 (개인정보·쿠키·IP 저장 0)
`page_open` → `js_ready` → `map_ready` → `title_seen` → `play_start` → `first_parry` → `boss_clear`
- 로컬 확인: URL에 `?funnel=log`를 붙이면 콘솔에서 각 단계 도달 시각을 확인할 수 있습니다.
