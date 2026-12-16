/* ===== 페이지 편집 내용 적용 =====
   관리자 '페이지 편집'에서 고친 글·사진·항목(추가/삭제/순서)을 화면에 끼워 넣는다.
   - data/pages.js 가 먼저 window.DK_PAGES = { v, p: { '페이지': { t, c, i } }, g: { t, c, i } } 를 정의 (g = 헤더·푸터 공통)
   - 이 파일은 main.js 보다 먼저 실행된다. 원래 HTML 그대로일 때 내용으로 열쇠(해시)를 만들어 맞는 자리에 끼우므로,
     뒤에 오는 스크립트(애니메이션·탭·줄바꿈 정리)는 이미 바뀐 화면에서 평소대로 동작한다.
   - t: 글 한 토막(단위)의 새 내용, c: 항목이 반복되는 묶음의 새 내용 전체, i: 그림 주소 바꿈
   - 열쇠는 '원래 내용'으로 만들기 때문에, 나중에 HTML 원문을 고치면 그 자리의 편집은 자동으로 풀린다(원문이 우선).
   - 주소 뒤에 ?dkedit=1 이 붙으면 편집 화면(assets/dk-edit.js) */
(function () {
  var D = document, W = window;
  var EDIT = /[?&]dkedit=1(&|$)/.test(location.search);
  var path = decodeURIComponent(location.pathname).replace(/^\/+/, '');
  if (!path || /\/$/.test(path)) path += 'index.html';
  var INL = /^(STRONG|B|EM|I|U|MARK|SUP|SUB|SPAN|A|SMALL|BR)$/;
  // 편집 대상에서 빼는 곳: 스크립트가 그리는 목록(실적·게시판), 전체 메뉴(헤더 메뉴를 복사해 만듦), 입력 양식 등
  var SKIP = 'script,style,svg,noscript,select,textarea,input,iframe,video,.allmenu,.pjList[data-cat],#perfBody,.stats,.filter,[data-board],[data-noedit],#dkEditBar,.dkUi';
  var GLOBAL = '#header,#footer';
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function hash(s) {
    var h = 2166136261, i;
    for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + '_' + s.length.toString(36);
  }
  function directText(el) { for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && /\S/.test(c.nodeValue)) return true; return false; }
  // 단위 = 글자가 직접 들어 있고, 안쪽 태그는 굵게·링크 같은 글자 꾸밈뿐인 요소
  function isUnit(el) {
    if (!directText(el)) return false;
    for (var c = el.firstElementChild; c; c = c.nextElementSibling) if (!INL.test(c.tagName)) return false;
    return true;
  }
  function sig(el) {
    var c = typeof el.className === 'string' ? el.className.replace(/\b(on|active|open|cur|sel|show|fix)\b/g, '') : '';
    return el.tagName + '.' + c.trim().split(/\s+/).sort().join('.');
  }
  // 묶음 = 같은 모양의 항목이 둘 이상 들어 있는 요소(목록·표·카드 줄), 또는 본문 바로 아래 구역
  function isContainer(el) {
    var n = el.childElementCount; if (!n) return false;
    if (el.querySelector('script')) return false;                // 스크립트가 든 구역은 통째로 바꾸면 동작이 깨짐
    var t = el.tagName;
    if (/^(UL|OL|TBODY|DL)$/.test(t)) return true;
    if (t === 'MAIN' || (el.parentElement && el.parentElement.tagName === 'MAIN')) return true;
    if (n < 2) return false;
    var m = {}, c = el.firstElementChild, k;
    while (c) { k = sig(c); m[k] = (m[k] || 0) + 1; if (m[k] >= 2) return true; c = c.nextElementSibling; }
    return false;
  }
  function bgUrl(el) {
    var st = el.getAttribute('style'); if (!st || st.indexOf('background') < 0) return '';
    var m = /url\(\s*['"]?([^'")]+)['"]?\s*\)/.exec(st); return m ? m[1] : '';
  }
  // 문서 순서대로 훑어 단위·묶음·그림을 모은다(열쇠 = 내용 해시 + 같은 내용이 몇 번째인지)
  function scan(root) {
    var out = { units: [], conts: [], imgs: [] }, seenU = {}, seenC = {};
    (function walk(el, glob) {
      for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
        if (c.matches(SKIP)) continue;
        var g = glob || c.matches(GLOBAL);
        if (c.tagName === 'IMG' && c.getAttribute('src')) out.imgs.push({ el: c, kind: 'src', key: c.getAttribute('src'), g: g });
        else { var b = bgUrl(c); if (b) out.imgs.push({ el: c, kind: 'bg', key: b, g: g }); }
        if (isUnit(c)) {
          var h = hash(norm(c.innerHTML)); seenU[h] = (seenU[h] || 0) + 1;
          out.units.push({ el: c, key: h + '.' + seenU[h], g: g });
          continue;
        }
        if (isContainer(c)) {
          var hc = hash(norm(c.innerHTML)); seenC[hc] = (seenC[hc] || 0) + 1;
          out.conts.push({ el: c, key: hc + '.' + seenC[hc], g: g });
        }
        walk(c, g);
      }
    })(root, false);
    return out;
  }
  function setImg(o, url) {
    if (o.kind === 'src') { o.el.setAttribute('src', url); o.el.removeAttribute('srcset'); }
    else o.el.setAttribute('style', o.el.getAttribute('style').replace(/url\(\s*['"]?[^'")]+['"]?\s*\)/, 'url(' + url + ')'));
  }
  function has(o) { return !!o && Object.keys(o).some(function (k) { return o[k] && Object.keys(o[k]).length; }); }
  // 편집 내용을 끼워 넣음. S = scan 결과(원래 HTML 기준)
  function apply(P, S) {
    var pg = (P.p || {})[path] || {}, g = P.g || {}, done = [];
    function pick(o, kind) { return ((o.g ? g : pg)[kind]) || {}; }
    S.conts.forEach(function (o) {
      if (!o.el.isConnected) return;
      var v = pick(o, 'c')[o.key]; if (v == null) return;
      o.el.innerHTML = v; o.el.setAttribute('data-dkco', ''); done.push(o.el);
    });
    S.units.forEach(function (o) {
      if (!o.el.isConnected) return;
      var v = pick(o, 't')[o.key]; if (v != null) o.el.innerHTML = v;
    });
    S.imgs.forEach(function (o) {
      if (!o.el.isConnected) return;
      var v = pick(o, 'i')[o.key]; if (v) setImg(o, v);
    });
    return done;
  }

  var P = W.DK_PAGES || {};
  // 내 컴퓨터에서 미리보기 모드로 시험할 때는 이 브라우저에 저장된 편집 내용을 씀(dk-config.js 의 ?dkdemo=1)
  try { if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && localStorage.getItem('dk_local_demo') === '1') P = JSON.parse(localStorage.getItem('dk_demo_pages') || 'null') || P; } catch (e) {}
  if (!EDIT) {
    if (!has((P.p || {})[path]) && !has(P.g)) return;
    try { apply(P, scan(D.body)).forEach(function (el) { el.removeAttribute('data-dkco'); }); } catch (e) { if (W.console) console.warn('dk-pages', e); }
    return;
  }

  // ---------- 편집 화면 ----------
  W.DK_EDIT = true;
  D.documentElement.classList.add('dkedit');
  D.documentElement.setAttribute('data-nolb', '');             // 줄바꿈 정리 스크립트를 끔(편집 중에는 원래 글 그대로)
  var ready = false, data = null;
  try {
    if (sessionStorage.getItem('dk_pages_ready') === path) {    // 바로 앞 단계에서 최신 편집 내용을 받아 둔 경우에만 2단계로
      sessionStorage.removeItem('dk_pages_ready');
      data = JSON.parse(sessionStorage.getItem('dk_pages_cache') || 'null'); ready = !!data;
    }
  } catch (e) {}
  var api = { path: path, phase: ready ? 2 : 1, isUnit: isUnit, isContainer: isContainer, norm: norm, hash: hash, SKIP: SKIP, GLOBAL: GLOBAL, INL: INL, bgUrl: bgUrl, setImg: setImg, has: has };
  if (ready) {
    // 원래 HTML에 열쇠를 찍어 두고(번호 = 화면 요소와 보관용 사본을 서로 찾는 표), 최신 편집 내용을 끼운 뒤 사본을 뜬다
    var S = scan(D.body), n = 0, all = D.body.querySelectorAll('*'), i;
    for (i = 0; i < all.length; i++) all[i].setAttribute('data-dkn', ++n);
    S.units.forEach(function (o) { o.el.setAttribute('data-dkk', o.key); if (o.g) o.el.setAttribute('data-dkg', ''); });
    S.conts.forEach(function (o) { o.el.setAttribute('data-dkc', o.key); if (o.g) o.el.setAttribute('data-dkg', ''); });
    S.imgs.forEach(function (o) { o.el.setAttribute('data-dki', o.key); o.el.setAttribute('data-dkik', o.kind); if (o.g) o.el.setAttribute('data-dkg', ''); });
    api.pris = D.body.cloneNode(true);                         // 원문 사본(되돌리기·비교용)
    data.p = data.p || {}; data.g = data.g || {};
    var done = apply(data, S);
    done.forEach(function (el) { var q = el.querySelectorAll('*'), j; for (j = 0; j < q.length; j++) q[j].setAttribute('data-dkn', ++n); });
    api.shadow = D.body.cloneNode(true);                       // 저장용 사본(스크립트가 화면에 덧붙인 것이 섞이지 않게 여기서만 저장)
    api.nextId = n + 1; api.data = data;
  }
  W.DKP = api;
  // 편집 화면 스크립트는 나머지 스크립트(dk-api 등)가 다 실행된 뒤에 붙임(지도·영상이 늦게 떠도 기다리지 않게 load 가 아니라 DOMContentLoaded)
  function boot() {
    var base = '', m = D.querySelector('script[src*="dk-pages.js"]'); if (m) base = m.getAttribute('src').replace(/dk-pages\.js.*$/, '');
    var s = D.createElement('script'); s.src = base + 'dk-edit.js?v=' + Date.now(); D.body.appendChild(s);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();
