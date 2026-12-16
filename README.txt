한밤에 몰래 뜯냥

실행
  이 폴더에서 npm start
  http://127.0.0.1:8766 열기
  별도 npm install은 필요하지 않습니다. Node.js와 Python 3을 사용합니다.
  이미 8766 서버가 실행 중이면 그 주소에서 새로고침하세요.

조작
  시작 → 고양이 10마리 중 선택 → 작전 개시
  모든 고양이: 귀 쫑긋 → 짧게 톡톡, 앞발 기지개 → 길게 꾹, 실눈 → 손 떼기
  30번째 봉지부터 고개를 돌리면 시선 반대쪽으로 봉지 밀어 숨기기
  SPACE: 누르기 / 놓기, 숨기기는 SPACE + ←/→
  바스락 경고가 보이면 손을 떼서 진정시키기. 성격별 소음 민감도는 유지됩니다.
  ESC 또는 Ⅱ: 일시정지, ESC 또는 계속하기: 재개
  선택 화면의 행동 보기: 캐릭터별 8초 행동 미리보기
  효과음: 오른쪽 아래 ♪ ON/OFF (새로고침 후에도 설정 유지)

검증
  npm test
  npm run qa:reachability — 최신 규칙으로 90,000회 연속 플레이 측정
  후반 단계 도달 조건과 결과: qa/reachability/report.md
  게임 규칙·입력·상태 전이는 game-core.mjs에서 관리합니다.
  브라우저 QA 결과는 QA.txt, 캐릭터 확인 이미지는 qa/characters.jpg에 있습니다.

파일
  index.html       게임 UI
  style.css        픽셀 UI, 버튼 및 화면 전환 모션
  game.js          렌더링, 캐릭터별 애니메이션, 입력, 합성 효과음
  game-core.mjs    게임 상태, 점수, 위험도, 타이머, 봉지 스프링
  sprites/        실행 시 불러오는 무손실 WebP 배경·스프라이트
  assets.js        원본 이미지 자료 보관
  fonts/          로컬 한글 픽셀 글꼴 Galmuri11 및 SIL OFL 1.1

봉지는 그려진 봉지 안쪽을 절취선을 따라 드러내고 손끝에서 원래 포장 띠가 휘어지도록 렌더링합니다.
플레이 중에는 10마리 모두 네 가지 동작의 2×2 cues 시트를 사용합니다.
치즈는 기존 애니메이션을 사용합니다. 다른 아홉 마리는 cats/의 캐릭터별 3×2 도트 시트를 사용합니다. 윗줄은 수면·경계·발각 자세, 아랫줄은 소품이 포함된 세 가지 전용 행동입니다.

앱인토스 배포 파일
  npm ci
  npm test
  npm run build
  프로젝트 루트의 midnight-crinkle.ait를 토스 콘솔에서 테스트용으로 업로드합니다.
  앱 ID는 midnight-crinkle입니다. dist/에는 WebView에서 실행되는 웹 파일이 생성됩니다.

공유 그림 110종
  종료 시 고양이와 도달 단계에 맞는 전용 그림을 선택하고 실제 기록으로 PNG를 만든다.
  선택 조합만 불러오며 이미지 오류 시 해당 고양이·단계 봉지의 기존 합성으로 대체한다.
  전체 검증과 용량: qa/share-art/compression/report.md
  배포: https://midnight-crinkle-play.yu-lotti.chatgpt.site

웹 저장·공유·오디오 검수
  qa/web-media/report.md
  공유창 미지원·실패 시 기록 복사, 복사 권한 거절 시 직접 선택 가능.
  다운로드한 파일이 보이지 않으면 결과 화면의 이미지 열어 저장 사용.
