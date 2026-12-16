공유 이미지 제작·배포 기록 · 2026-12-11

원본 프로젝트: /Users/msyu/study/cat
기존 Sites 소스: /Users/msyu/study/sites/midnight-crinkle-play
별도 worktree/clone 생성 없음.

상태
  CATS 10종 × PACKAGES 11종 = 110개 전부 제작·시각 검수·압축·게임 연결 완료.
  추가 99종은 99회 생성, 재생성 0회. 조합당 최대 2회이며 심각한 결함에만 재생성.
  이름·난이도·점수·단계·최고 기록·츄르는 record-card.mjs가 실제 기록으로 합성.
  catId + packageForStage(game.level + 1)[1]로 선택하고 최신 조합 한 개만 캐시.
  이미지 오류는 실제 고양이와 해당 단계 봉지의 기존 합성으로 대체.

파일
  manifest.json / checklist.md: 110종 제작·검수·런타임 상태
  generation-log.json / attempts/<id>.json: 실제 프롬프트·참조·호출 횟수·결과 해시
  ../combinations/<cat>-<package>.png: 선택된 원본 110종, 빌드 제외
  ../deploy/<cat>-<package>.webp: 배포 110종, 1189×760 near-lossless 40
  deployment-manifest.json: 원본/출력 해시·용량·품질·직접 시각 검수

결과
  원본 208,650,158바이트 → 배포 70,613,560바이트.
  실제 카드 그림 SSIM 최저 0.987442; 하단 기록·바깥 테두리는 110쌍 모두 픽셀 동일.
  npm test 40개, 실제 기록 생성 180개/110조합, 이미지 실패 대체 10종 통과.
  웹 83,407,067바이트, .ait 82,704,601바이트, 압축 해제 83,408,086바이트.
  Sites 버전 25: https://midnight-crinkle-play.yu-lotti.chatgpt.site
  배포 소스 main: 91284754059cfad534b76b4229aefa82378c96b3

검수 화면과 보고서
  /qa/share-art/production/index.html: 전체 구도·신체·포장 시트
  /qa/share-art/all-cards.html: 원본/배포 카드 두 장씩 선택 비교
  /qa/share-art/compression/review.html: 전체 110쌍
  /qa/share-art/compression/report.md: 화질·용량·메모리·검증 범위
  /qa/share-art/end-to-end/: 실제 다운로드·통합·최종 빌드·Sites 증거

도구
  node scripts/prepare-share-art.mjs
  node scripts/share-art-production.mjs status
  node scripts/audit-share-art-production.mjs
  node scripts/compress-share-art.mjs all
  node scripts/verify-share-art-compression.mjs all
  npm test / npm run build / python3 scripts/verify-share-art-build.py

  수치 통과만으로 시각 검수 완료로 처리하지 않는다.
  원본 PNG를 유지하고 검수된 WebP 110종만 배포한다.
  브라우저는 데스크톱 Chromium 기준이다. 네이티브 공유창과 토스 실기기 메모리는 별도 확인 범위다.
