// 서버 주소. 비워 두면 미리보기 모드(이 브라우저 localStorage에만 저장).
// 서버를 붙이면 예: window.DK_API = 'https://api.dkenc.kr';  (API 규격: admin/API.md)
window.DK_API = '';

// 서버가 없을 때: GitHub 저장소에 바로 저장(관리자 키 = 이 저장소 Contents 쓰기 권한 fine-grained 토큰)
window.DK_GH = { repo: 'SEOLYN-JANG/DK-engineering', branch: 'main' };

// 내 컴퓨터(localhost)에서 시험할 때: 주소에 ?dkdemo=1 을 한 번 붙이면 저장소에 쓰지 않고 이 브라우저에만 저장하는 미리보기 모드, ?dkdemo=0 이면 해제
(function () {
  if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  try {
    var m = /[?&]dkdemo=([01])/.exec(location.search);
    if (m) localStorage.setItem('dk_local_demo', m[1]);
    if (localStorage.getItem('dk_local_demo') === '1') window.DK_GH = null;
  } catch (e) {}
})();
