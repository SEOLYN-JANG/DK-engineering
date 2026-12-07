// 서버 주소. 비워 두면 미리보기 모드(이 브라우저 localStorage에만 저장).
// 서버를 붙이면 예: window.DK_API = 'https://api.dkenc.kr';  (API 규격: admin/API.md)
window.DK_API = '';

// 서버가 없을 때: GitHub 저장소에 바로 저장(관리자 키 = 이 저장소 Contents 쓰기 권한 fine-grained 토큰)
window.DK_GH = { repo: 'SEOLYN-JANG/DK-engineering', branch: 'main' };
