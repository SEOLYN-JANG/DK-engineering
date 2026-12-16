// 관리자에서 등록한 실적·소식·보도자료를 페이지에 붙이고, 문의 폼을 서버로 보낸다. (dk-api.js 다음에 로드)
(function () {
  if (!window.DK) return;
  var esc = DK.esc;
  function byDesc(k) { return function (a, b) { return String(b[k] || '').localeCompare(String(a[k] || '')); }; }
  function quiet() {}

  // 화면 문구 (영문판은 <html lang="en">)
  var T = document.documentElement.lang === 'en' ? {
    total: 'Total', count: '', search: 'Search title or content', searchAria: 'Search posts', searchBtn: 'Search',
    notice: 'Notice', file: 'File', files: 'Attachments', noResult: 'No results found.', noPost: 'No posts yet.',
    prevPage: 'Previous page', nextPage: 'Next page', original: 'View original', next: 'Next', prev: 'Previous',
    none: function (l) { return 'No ' + l.toLowerCase() + ' post.'; }, list: 'List',
    sent: 'Your inquiry has been received. We will reply soon.',
    fail: 'We could not submit your inquiry. Please contact dk@dkenc.kr or +82-51-722-0855.'
  } : {
    total: '전체', count: '건', search: '제목·내용 검색', searchAria: '게시글 검색', searchBtn: '검색',
    notice: '공지', file: '첨부', files: '첨부파일', noResult: '검색 결과가 없습니다.', noPost: '등록된 게시물이 없습니다.',
    prevPage: '이전 페이지', nextPage: '다음 페이지', original: '원문 보기', next: '다음글', prev: '이전글',
    none: function (l) { return l + '이 없습니다.'; }, list: '목록',
    sent: '문의가 접수되었습니다. 빠르게 답변드리겠습니다.',
    fail: '일시적인 오류로 접수하지 못했습니다. dk@dkenc.kr 또는 051-722-0855로 문의해 주세요.'
  };

  // ---------- 관리자 SEO 수정값 (모든 페이지) ----------
  var page = location.pathname.split('/').pop() || 'index.html';
  DK.seo.list().then(function (a) {
    var o = (a || []).filter(function (x) { return x.page === page; })[0] || {};
    var site = (a || []).filter(function (x) { return x.page === '_site'; })[0] || {};
    if (site.favicon) document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]').forEach(function (l) { l.href = site.favicon; l.removeAttribute('type'); });
    meta('property', 'og:site_name', site.site_name);
    meta('property', 'og:image', o.og_image || site.og_image);
    function meta(attr, key, val) {
      if (!val) return;
      var m = document.head.querySelector('meta[' + attr + '="' + key + '"]');
      if (!m) { m = document.createElement('meta'); m.setAttribute(attr, key); document.head.appendChild(m); }
      m.setAttribute('content', val);
    }
    if (o.title) document.title = o.title;
    meta('name', 'description', o.description);
    meta('property', 'og:title', o.title);
    meta('property', 'og:description', o.description);
  }, quiet);

  // ---------- 분야별 실적 카드 (perf-*.html) ----------
  var grid = document.querySelector('.pdGrid[data-cat]');
  if (grid) {
    DK.perf.list({ cat: grid.dataset.cat }).then(function (a) {
      a = (a || []).filter(function (x) { return !x.base; });   // 기존 실적(base)은 카드로 다시 넣지 않음
      if (!a.length) return;
      a.sort(byDesc('ym'));
      grid.insertAdjacentHTML('afterbegin', a.map(function (x) {
        return '<li><div class="top"><em></em></div><p>' + esc(x.title) + '</p></li>';
      }).join(''));
      grid.querySelectorAll('em').forEach(function (e, i) { e.textContent = (i < 9 ? '0' : '') + (i + 1); });
      var n = document.querySelector('.perfIntro .title p b');
      if (n) n.textContent = grid.children.length;
    }, quiet);
  }

  // ---------- 분야별 실적 연도별 목록 (perf-*.html) — 관리자에서 추가한 실적 합치기 ----------
  var yl = document.querySelector('.pjList[data-cat]');
  if (yl && window.PERF && window.yearRender) {
    DK.perf.list({ cat: yl.dataset.cat }).then(function (a) {
      if (!a || !a.length) return;
      // 실적 전체가 data/perf.json 에 있음(기존 실적 포함). 페이지에 박힌 목록은 불러오기 전 잠깐 보이는 사본일 뿐이라 통째로 바꿈
      PERF.length = 0;
      a.forEach(function (x) { if (x.ym && x.title) PERF.push([x.ym, x.title, x.field || '']); });
      window.yearRender();
      var n = document.querySelector('.perfIntro .title p b');
      if (n) n.textContent = PERF.length;
    }, quiet);
  }

  // ---------- 전체 실적 목록 (performance.html) ----------
  if (window.PERF && window.perfRender) {
    DK.perf.list().then(function (a) {
      a = (a || []).filter(function (x) { return (x.cat === 'design' || x.cat === 'nuclear') && x.ym && x.title; });
      if (!a.length) return;
      PERF.length = 0;   // data/perf.json 이 실적 전체(기존 포함) → 페이지에 박힌 사본을 통째로 바꿈
      a.forEach(function (x) {
        PERF.push([x.cat === 'design' ? '설계·엔지니어링' : '발전·플랜트 시공·정비', x.field || '발전 플랜트', x.ym, x.title]);
      });
      PERF.sort(function (p, q) { return q[2].localeCompare(p[2]); });
      window.perfRender();
      // 위쪽 집계 숫자(설계·공사 × 발전 플랜트·일반건설)와 소개 문구의 건수도 실제 건수로
      var tiles = document.querySelectorAll('.stats > div > b');
      if (tiles.length === 4) {
        var cnt = [0, 0, 0, 0];
        PERF.forEach(function (p) { cnt[(p[0].indexOf('설계') === 0 ? 0 : 2) + (p[1] === '일반건설' ? 1 : 0)]++; });
        tiles.forEach(function (b, i) { b.textContent = cnt[i]; });
      }
      document.querySelectorAll('.coTitle p').forEach(function (p) {
        if (/실적 \d+건/.test(p.textContent)) p.textContent = p.textContent.replace(/실적 \d+건/, '실적 ' + PERF.length + '건');
        else if (/^All \d+ /.test(p.textContent)) p.textContent = p.textContent.replace(/^All \d+ /, 'All ' + PERF.length + ' ');
      });
    }, quiet);
  }

  // ---------- 전기·계측·제어 설비 제작 사진 (perf-plant.html) — 같은 이름의 묶음에 붙이고, 없으면 맨 위에 새 묶음 ----------
  var mfg = document.querySelector('.mfgWrap');
  if (mfg) {
    DK.perf.list({ cat: 'plant' }).then(function (a) {
      (a || []).slice().reverse().forEach(function (x) {
        if (!x.img) return;
        var grp = null, name = String(x.group || '').trim();
        mfg.querySelectorAll('.mfgGrp').forEach(function (g) { var h = g.querySelector('h4'); if (h && h.textContent.trim() === name) grp = g; });
        if (!grp) {
          mfg.insertAdjacentHTML('afterbegin', '<section class="mfgGrp c4"><h4>' + esc(name) + '</h4><ul></ul></section>');
          grp = mfg.firstElementChild;
        }
        grp.querySelector('ul').insertAdjacentHTML('afterbegin', '<li><figure><img src="' + esc(x.img) + '" alt="' + esc(x.title) + '" loading="lazy"></figure><p>' + esc(x.title) + '</p></li>');
      });
    }, quiet);
  }

  // ---------- 원자력·에너지 기술개발 과제 (rnd.html) — 시작 연도 묶음에 연월 순서대로 끼움 ----------
  var rl = document.querySelector('.pjList:not([data-cat])');
  if (rl && document.querySelector('details.pj')) {
    DK.perf.list({ cat: 'rnd' }).then(function (a) {
      if (!a || !a.length) return;
      var en = document.documentElement.lang === 'en';
      a.forEach(function (x) {
        var st = String(x.start || ''), ym = st.slice(0, 7), y = st.slice(0, 4);
        if (!/^\d{4}\.\d{2}/.test(ym) || !x.title) return;
        var grp = null, after = null;
        rl.querySelectorAll('.pjGroup').forEach(function (g) {
          var gy = (g.querySelector('.pjYear') || {}).firstChild; gy = gy ? String(gy.textContent).trim() : '';
          if (gy === y) grp = g; else if (gy > y) after = g;
        });
        if (!grp) {
          var html = '<div class="pjGroup"><h4 class="pjYear">' + y + '<span></span></h4></div>';
          if (after) after.insertAdjacentHTML('afterend', html); else rl.insertAdjacentHTML('afterbegin', html);
          grp = after ? after.nextElementSibling : rl.firstElementChild;
        }
        var item = '<details class="pj"><summary><span class="ym">' + esc(ym) + '</span><span class="tt">' + esc(x.title) + '</span><i></i></summary><div class="pjBody"><dl>' +
          '<div><dt>' + (en ? 'Period' : '수행기간') + '</dt><dd>' + esc(st) + ' ~ ' + esc(x.end || '') + '</dd></div>' +
          (x.agency ? '<div><dt>' + (en ? 'Agency' : '전담기관') + '</dt><dd>' + esc(x.agency) + '</dd></div>' : '') + '</dl></div></details>';
        var before = null;
        grp.querySelectorAll('details.pj').forEach(function (p) { var s2 = p.querySelector('.ym'); if (!before && s2 && s2.textContent < ym) before = p; });
        if (before) before.insertAdjacentHTML('beforebegin', item); else grp.insertAdjacentHTML('beforeend', item);
        var n = grp.querySelectorAll('details.pj').length, sp = grp.querySelector('.pjYear span');
        if (sp) sp.textContent = en ? n + (n > 1 ? ' projects' : ' project') : n + '건';
      });
      if (window.dkPjBadges) window.dkPjBadges();
    }, quiet);
  }

  // ---------- 소식 / 보도자료 게시판 (news.html, press.html) ----------
  var board = document.querySelector('.boardTable[data-board]');
  if (board) {
    var GAL = board.dataset.board === 'news'; // 회사뉴스는 행사 사진 위주라 갤러리형
    var PER = GAL ? 9 : 10, all = [], view = [], pageNo = 1, pageCount = 1;
    var body = board.querySelector('tbody');
    board.insertAdjacentHTML('beforebegin', '<div class="bbsTop"><span class="bbsCount">' + T.total + ' <b>0</b>' + T.count + '</span><form class="bbsSearch" role="search"><input type="search" placeholder="' + T.search + '" aria-label="' + T.searchAria + '"><button>' + T.searchBtn + '</button></form></div>');
    board.insertAdjacentHTML('afterend', '<div class="bbsPager" hidden></div><div class="postView" hidden></div>');
    var top = board.previousElementSibling, pager = board.nextElementSibling, pv = pager.nextElementSibling, gal = null;
    if (GAL) { board.hidden = true; board.insertAdjacentHTML('afterend', '<ul class="bbsGallery"></ul>'); gal = board.nextElementSibling; }
    function thumb(h) { var d = document.createElement('div'); d.innerHTML = DK.clean(h || ''); var i = d.querySelector('img'); return i ? i.getAttribute('src') : ''; }
    var input = top.querySelector('input');
    function text(h) { var d = document.createElement('div'); d.innerHTML = DK.clean(h || ''); return d.textContent; }
    function size(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round((n || 0) / 1024)) + 'KB'; }

    function list() {
      var q = input.value.trim().toLowerCase();
      view = all.filter(function (x) { return !q || (x.title + ' ' + text(x.body)).toLowerCase().indexOf(q) >= 0; });
      top.querySelector('b').textContent = view.length;
      var pages = pageCount = Math.max(1, Math.ceil(view.length / PER));
      pageNo = Math.min(pageNo, pages);
      var rows = view.slice((pageNo - 1) * PER, pageNo * PER);
      var left = view.filter(function (x) { return !x.pinned; }).length, nos = {};
      view.forEach(function (x) { if (!x.pinned) nos[x.id] = left--; }); // 공지 제외 최신글이 가장 큰 번호
      if (GAL) gal.innerHTML = rows.length ? rows.map(function (x) {
        var t = thumb(x.body);
        return '<li><a href="?id=' + encodeURIComponent(x.id) + '" data-id="' + DK.esc(x.id) + '"><div class="th' + (t ? '' : ' noimg') + '">' + (t ? '<img src="' + DK.esc(t) + '" alt="" loading="lazy">' : '') + '</div><strong>' + DK.esc(x.title) + '</strong><span>' + DK.esc(x.date) + '</span></a></li>';
      }).join('') : '<li class="empty">' + (q ? T.noResult : T.noPost) + '</li>';
      else body.innerHTML = rows.length ? rows.map(function (x) {
        var no = x.pinned ? '<span class="pin">' + T.notice + '</span>' : nos[x.id];
        var clip = x.files && x.files.length ? '<i class="clip" title="' + T.files + '">' + T.file + '</i>' : '';
        return '<tr class="bRow' + (x.pinned ? ' pinned' : '') + '"><td class="no">' + no + '</td><td class="tit"><a href="?id=' + encodeURIComponent(x.id) + '" data-id="' + DK.esc(x.id) + '">' + DK.esc(x.title) + '</a>' + clip + '</td><td>' + DK.esc(x.author) + '</td><td class="date">' + DK.esc(x.date) + '</td></tr>';
      }).join('') : '<tr><td colspan="4" class="empty">' + (q ? T.noResult : T.noPost) + '</td></tr>';
      pager.hidden = pages < 2;
      var h = '<button data-p="' + (pageNo - 1) + '"' + (pageNo < 2 ? ' disabled' : '') + ' aria-label="' + T.prevPage + '">‹</button>';
      for (var p = 1; p <= pages; p++) h += '<button data-p="' + p + '"' + (p === pageNo ? ' class="on" aria-current="page"' : '') + '>' + p + '</button>';
      pager.innerHTML = h + '<button data-p="' + (pageNo + 1) + '"' + (pageNo >= pages ? ' disabled' : '') + ' aria-label="' + T.nextPage + '">›</button>';
    }

    function show(id) {
      var seq = all.slice().sort(function (x, y) { return String(y.date || '').localeCompare(String(x.date || '')) || String(y.created_at || '').localeCompare(String(x.created_at || '')); });
      var i = -1;
      seq.forEach(function (x, k) { if (x.id === id) i = k; });
      var on = i >= 0;
      board.hidden = GAL || on; top.hidden = on; if (gal) gal.hidden = on; pv.hidden = !on; pager.hidden = on || pageCount < 2;
      if (!on) return;
      var x = seq[i], prev = seq[i + 1], next = seq[i - 1];
      var files = (x.files || []).map(function (f) {
        return '<li><a href="' + DK.esc(f.url) + '" download="' + DK.esc(f.name) + '">' + DK.esc(f.name) + '</a><em>' + size(f.size) + '</em></li>';
      }).join('');
      function nav(lbl, y) {
        return '<li><span>' + lbl + '</span>' + (y ? '<a href="?id=' + encodeURIComponent(y.id) + '" data-id="' + DK.esc(y.id) + '">' + DK.esc(y.title) + '</a><em>' + DK.esc(y.date) + '</em>' : '<span class="none">' + T.none(lbl) + '</span>') + '</li>';
      }
      pv.innerHTML = '<div class="pvHead"><h3>' + DK.esc(x.title) + '</h3><div class="meta"><span>' + DK.esc(x.author) + '</span><span>' + DK.esc(x.date) + '</span></div></div>' +
        '<div class="pvBody">' + DK.clean(x.body) + '</div>' +
        (x.link ? '<p class="pvLink"><a href="' + DK.esc(x.link) + '" target="_blank" rel="noopener">' + T.original + '</a></p>' : '') +
        (files ? '<div class="pvFiles"><strong>' + T.files + '</strong><ul>' + files + '</ul></div>' : '') +
        '<ul class="pvNav">' + nav(T.next, next) + nav(T.prev, prev) + '</ul>' +
        '<div class="pvBtns"><a href="' + location.pathname.split('/').pop() + '" class="btnList">' + T.list + '</a></div>';
      document.title = x.title + ' | ' + document.title.split(' | ').slice(-1)[0];
    }

    function route() {
      var id = new URLSearchParams(location.search).get('id');
      show(id || '');
      if (id) { var t = document.querySelector('.subCon'); if (t) window.scrollTo(0, t.getBoundingClientRect().top + scrollY - 120); }
    }
    function go(id) { history.pushState(null, '', id ? '?id=' + encodeURIComponent(id) : location.pathname); route(); }

    DK.posts.list({ board: board.dataset.board }).then(function (a) {
      all = (a || []).slice().sort(function (x, y) {
        return (y.pinned ? 1 : 0) - (x.pinned ? 1 : 0) || String(y.date || '').localeCompare(String(x.date || '')) || String(y.created_at || '').localeCompare(String(x.created_at || ''));
      });
      list(); route();
    }, quiet);

    top.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); pageNo = 1; list(); });
    input.addEventListener('search', function () { pageNo = 1; list(); });
    pager.addEventListener('click', function (e) { var b = e.target.closest('button[data-p]'); if (!b || b.disabled) return; pageNo = +b.dataset.p; list(); (gal || board).scrollIntoView({ block: 'start' }); });
    document.addEventListener('click', function (e) {
      var a = e.target.closest('.boardTable a[data-id], .bbsGallery a[data-id], .postView a[data-id], .postView .btnList');
      if (!a) return;
      e.preventDefault(); go(a.dataset.id || '');
    });
    window.addEventListener('popstate', route);
  }

  // ---------- 고객 문의 폼 (inquiry.html) ----------
  var form = document.querySelector('.inqForm');
  if (form) {
    form.addEventListener('submit', function (e) {
      if (e.defaultPrevented) return; // 자동등록방지 실패
      function v(ko, en) { var el = form.elements[ko] || form.elements[en]; return el ? el.value.trim() : ''; } // 영문판은 필드 이름이 영어
      var d = {
        company: v('업체명', 'Company'),
        name: v('담당자명', 'Name'),
        email: v('E-mail', 'E-mail'),
        title: v('제목', 'Subject'),
        content: v('문의내용', 'Message'),
        status: 0
      };
      if (DK.demo || DK.gh) { if (DK.demo) DK.inquiries.create(d); return; } // 미리보기: 기록만 남기고 기존 메일 전송 그대로
      e.preventDefault();
      var btn = form.querySelector('.sendBtn'); btn.disabled = true;
      DK.inquiries.create(d).then(function () {
        alert(T.sent);
        form.reset();
        var re = document.getElementById('capRe'); if (re) re.click();
      }, function () {
        alert(T.fail);
      }).then(function () { btn.disabled = false; });
    });
  }
})();
