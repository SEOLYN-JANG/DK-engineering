(function () {
  var header = document.getElementById('header');
  var btnTop = document.querySelector('.btnTop');

  // 헤더: 스크롤 시 흰 배경, 내릴 때 숨기고 올릴 때 표시
  var lastY = 0;
  function onScroll() {
    var y = window.scrollY;
    header.classList.toggle('fix', y > 80);
    header.classList.toggle('hide', y > lastY && y > 400);
    btnTop.classList.toggle('show', y > 600);
    lastY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  btnTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  // 메인 비주얼 슬라이드(페이드)
  var slides = document.querySelectorAll('.visual .slide');
  var cur = 0;
  if (slides.length > 1) setInterval(function () {
    slides[cur].classList.remove('on');
    cur = (cur + 1) % slides.length;
    slides[cur].classList.add('on');
  }, 5000);

  // 스크롤 등장 애니메이션
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  document.querySelectorAll('.ani').forEach(function (el) { io.observe(el); });

  // 전체메뉴: PC 메뉴를 그대로 복사해 구성
  var allmenu = document.querySelector('.allmenu');
  var depth1 = allmenu.querySelector('.depth1');
  var depth2 = allmenu.querySelector('.depth2');
  document.querySelectorAll('.pcNav > ul > li').forEach(function (li, i) {
    var item = document.createElement('li');
    item.innerHTML = '<a>' + li.querySelector('a').textContent + '</a>';
    depth1.appendChild(item);
    var sub = li.querySelector('ul').cloneNode(true);
    depth2.appendChild(sub);
    function act() {
      depth1.querySelectorAll('li').forEach(function (n) { n.classList.remove('act'); });
      depth2.querySelectorAll('ul').forEach(function (n) { n.classList.remove('act'); });
      item.classList.add('act');
      sub.classList.add('act');
    }
    item.addEventListener('mouseenter', act);
    item.addEventListener('click', act);
    if (i === 0) act();
  });
  function toggleMenu(open) {
    allmenu.classList.toggle('open', open);
    allmenu.setAttribute('aria-hidden', !open);
    document.body.style.overflow = open ? 'hidden' : '';
  }
  document.querySelector('.btnMenu').addEventListener('click', function () { toggleMenu(true); });
  allmenu.querySelector('.btnClose').addEventListener('click', function () { toggleMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggleMenu(false); });

  // 연혁: 화면 가운데를 지나는 연도에 맞춰 왼쪽 시기·사진과 가운데 진행선을 바꿈
  var tl = document.querySelector('.hTimeline');
  if (tl) {
    var eras = JSON.parse(tl.getAttribute('data-eras'));
    var hYears = tl.querySelectorAll('.hYear');
    var thumbs = tl.querySelectorAll('.hThumb img');
    var from = tl.querySelector('.hRange .from'), to = tl.querySelector('.hRange .to'), cat = tl.querySelector('.hCat');
    var hBar = tl.querySelector('.hLine .bar');
    var lastEra = -1, WIPE = 360, firstOf = {};
    hYears.forEach(function (y) { var k = +y.getAttribute('data-img'); if (!(k in firstOf)) firstOf[k] = y; });
    function updateHistory() {
      var mid = window.innerHeight * 0.5, act = 0;
      hYears.forEach(function (y, i) { if (y.getBoundingClientRect().top < mid) act = i; });
      hYears.forEach(function (y, i) { y.classList.toggle('on', i === act); });
      var cur = hYears[act], era = +cur.getAttribute('data-era'), img = +cur.getAttribute('data-img');
      // 사진: 해당 사진의 첫 연도가 화면 가운데에 오기 직전 구간(WIPE px) 동안 스크롤만큼 아래에서 위로 덮음
      thumbs.forEach(function (t, i) {
        if (i === 0) { t.style.clipPath = 'inset(0 0 0 0)'; return; }
        var first = firstOf[i];
        var f = first ? Math.min(Math.max((mid - (first.getBoundingClientRect().top - WIPE)) / WIPE, 0), 1) : 0;
        t.style.clipPath = 'inset(' + ((1 - f) * 100).toFixed(2) + '% 0 0 0)';
      });
      if (era !== lastEra) {
        lastEra = era;
        from.textContent = eras[era][0]; to.textContent = eras[era][1]; cat.textContent = eras[era][2];
        tl.querySelector('.hLeft').classList.remove('swap'); void tl.offsetWidth; tl.querySelector('.hLeft').classList.add('swap');
      }
      var r = tl.querySelector('.hRight').getBoundingClientRect();
      var p = Math.min(Math.max((mid - r.top) / r.height, 0), 1);
      hBar.style.height = p * 100 + '%';
    }
    window.addEventListener('scroll', updateHistory, { passive: true });
    window.addEventListener('resize', updateHistory);
    updateHistory();
  }

  // 인증: 왼쪽 고정 사진 패널 + 오른쪽 목록, 화면 가운데 그룹에 맞춰 이름·앵커 변경
  var cf = document.querySelector('.certFlow');
  if (cf) {
    var cBg = cf.querySelector('.cfBg'), cDark = cf.querySelector('.cfDark'), cCenter = cf.querySelector('.cfCenter');
    var cBlock = cf.querySelector('.cfBlock'), cCont = cf.querySelector('.cfContents');
    var lerp = function (a, b, t) { return a + (b - a) * t; };
    var cName = cf.querySelector('.cfName');
    var cNames = JSON.parse(cName.getAttribute('data-names'));
    var cPanels = cf.querySelectorAll('.cfPanel'), cAnch = cf.querySelectorAll('.cfAnchors a');
    var cImg = cBg.querySelector('img'), cAct = 0, cItems = cf.querySelectorAll('.cfEng, .cfTitle, .cfPanel li');
    cItems.forEach(function (el) { el.classList.add('cfRv'); });
    // saltlux처럼 관성 스크롤(Lenis)로 부드럽게
    var lenis = window.Lenis && window.innerWidth > 1024 && matchMedia('(pointer: fine)').matches ? new Lenis({ duration: 1.1 }) : null;
    if (lenis) (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
    cAnch.forEach(function (a) {
      a.addEventListener('click', function (ev) {
        var el = document.querySelector(a.getAttribute('href'));
        if (!el) return; ev.preventDefault();
        var off = -(window.innerHeight - el.offsetHeight) / 2;
        if (lenis) lenis.scrollTo(el, { offset: off, duration: 1.2 }); else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + off, behavior: 'smooth' });
      });
    });
    function setGroup(i) {
      if (i === cAct) return; cAct = i;
      cName.style.opacity = 0;
      setTimeout(function () { cName.textContent = cNames[i]; cName.style.opacity = 1; }, 250);
      cAnch.forEach(function (a, k) { a.classList.toggle('on', k === i); });
    }
    function updateCert() {
      var vw = window.innerWidth, vh = window.innerHeight, mid = vh * 0.5;
      var act = 0;
      cPanels.forEach(function (p, i) { if (p.getBoundingClientRect().top < mid) act = i; });
      setGroup(act);
      // saltlux처럼: 처음엔 넓은 사진 → 스크롤하면 왼쪽(45%)으로 줄어들고 오른쪽(45%)에 내용
      if (vw > 1024) {
        var cr = cf.getBoundingClientRect(), W = cr.width;
        var H = Math.min(vh * 0.7, 640);
        var t = Math.min(Math.max(-cr.top / vh, 0), 1);
        var e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        var w0 = Math.min(vw * 0.8, 1440), x0 = (vw - w0) / 2 - cr.left;
        cBg.style.left = lerp(x0, 0, e) + 'px';
        cBg.style.width = lerp(w0, W * 0.45, e) + 'px';
        cBg.style.height = lerp(vh * 0.8, H, e) + 'px';
        cBg.style.top = lerp(vh * 0.1, (vh - H) / 2, e) + 'px';
        cBg.style.borderRadius = lerp(30, 26, e) + 'px';
        cImg.style.transform = 'scale(' + lerp(1, 1.28, e).toFixed(4) + ')';
        // 넓은 상태에서는 화면 비율과 상관없이 인증서 선반 전체(원본 y 550px 중심)가 가운데 오도록
        var bw = w0, bh = vh * 0.8, sc = Math.max(bw / 1195, bh / 1689);
        var p0 = Math.min(Math.max((550 * sc - bh / 2) / (1689 * sc - bh) * 100, 0), 100);
        cImg.style.objectPosition = '50% ' + lerp(p0, 26, e).toFixed(2) + '%';
        cDark.style.opacity = lerp(.2, .5, e);
        cCenter.style.opacity = Math.max(1 - e * 2.5, 0);
        cBlock.style.opacity = Math.min(Math.max((e - .6) / .4, 0), 1);
        cCont.style.opacity = Math.min(Math.max((e - .7) / .3, 0), 1);
      } else {
        ['left', 'width', 'height', 'top', 'borderRadius'].forEach(function (k) { cBg.style[k] = ''; });
        cDark.style.opacity = cCenter.style.opacity = cBlock.style.opacity = cCont.style.opacity = cImg.style.transform = cImg.style.objectPosition = '';
      }
      // 오른쪽 항목은 화면에 들어오면 하나씩 등장
      var k = 0;
      cItems.forEach(function (el) {
        if (!el.classList.contains('on') && el.getBoundingClientRect().top < vh * 0.88) {
          el.style.transitionDelay = (k++ * 0.08) + 's, ' + ((k - 1) * 0.08) + 's, 0s';
          el.classList.add('on');
        }
      });
    }
    window.addEventListener('scroll', updateCert, { passive: true });
    window.addEventListener('resize', updateCert);
    updateCert();
  }

  // Press: 드래그 스크롤 + 진행 바
  var track = document.querySelector('.press .track');
  var bar = document.querySelector('.press .scrollbar span');
  if (!track) return;
  function updateBar() {
    var max = track.scrollWidth - track.clientWidth;
    var ratio = track.clientWidth / track.scrollWidth;
    bar.style.width = Math.min(ratio, 1) * 100 + '%';
    bar.style.left = (max > 0 ? track.scrollLeft / max : 0) * (100 - ratio * 100) + '%';
  }
  track.addEventListener('scroll', updateBar, { passive: true });
  window.addEventListener('resize', updateBar);
  updateBar();
  var down = false, startX = 0, startLeft = 0, moved = false;
  track.addEventListener('mousedown', function (e) {
    down = true; moved = false; startX = e.pageX; startLeft = track.scrollLeft;
    track.style.scrollSnapType = 'none';
  });
  window.addEventListener('mouseup', function () { down = false; track.style.scrollSnapType = ''; });
  track.addEventListener('mousemove', function (e) {
    if (!down) return;
    if (Math.abs(e.pageX - startX) > 5) moved = true;
    track.scrollLeft = startLeft - (e.pageX - startX);
  });
  track.addEventListener('click', function (e) { if (moved) e.preventDefault(); }, true);
})();

/* Clients: 헤드라인 줄별 등장 + 로고 카드가 덮을수록 헤드라인 흐려짐 */
(function () {
  var g = document.querySelector('.clGroup');
  if (!g) return;
  var head = g.querySelector('.clSticky');
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { g.classList.add('on'); io.disconnect(); } });
  }, { threshold: .35 });
  io.observe(head);
  function dim() {
    var r = g.getBoundingClientRect(), vh = window.innerHeight;
    var p = Math.min(1, Math.max(0, (-r.top - vh * .1) / (vh * .55)));
    head.style.opacity = 1 - p * .94;
    head.style.filter = p ? 'blur(' + (p * 6).toFixed(1) + 'px)' : '';
    head.style.transform = 'scale(' + (1 - p * .06).toFixed(3) + ')';
  }
  window.addEventListener('scroll', dim, { passive: true });
  window.addEventListener('resize', dim);
  dim();
})();

/* 메인 진입 인트로: 0~2.9초 로고·빛 연출 → 히어로와 겹치며 1.5초 페이드아웃 → 4.4초 종료 */
(function () {
  var el = document.querySelector('.fixIntro');
  if (!el) return;
  var root = document.documentElement;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.add('done'); root.classList.remove('introOn', 'introLock'); return; }
  root.classList.add('introOn', 'introLock');
  /* 2.9초부터 히어로 첫 영상을 처음부터 재생하면서 인트로를 1.5초 동안 천천히 걷어냄 */
  setTimeout(function () {
    root.classList.remove('introOn');
    if (window.hvStart) window.hvStart();
    el.classList.add('active');
  }, 2900);
  /* 스크롤 잠금은 인트로가 완전히 사라진 뒤 해제 (페이드 중 스크롤바가 생기면 로고가 옆으로 밀림) */
  setTimeout(function () { el.classList.add('done'); root.classList.remove('introLock'); }, 4400);
})();

/* 메인 히어로 탭 슬라이드: 영상 길이만큼 진행 막대가 차고 다음 탭으로 */
(function () {
  var hv = document.querySelector('.hv');
  if (!hv) return;
  var slides = hv.querySelectorAll('.hvSlide'), tabs = hv.querySelectorAll('.hvTab'), play = hv.querySelector('.hvPlay');
  var cur = 0, paused = false, started = false, raf;
  function vid(i) { return slides[i].querySelector('video'); }
  /* data-end: 영상 뒷부분을 쓰지 않을 때 그 시점에서 멈춤, data-hold: 멈춘 장면을 몇 초 보여준 뒤 다음 슬라이드 */
  var holdT = 0, holdLast = 0;
  function endOf(i) { var e = parseFloat(slides[i].getAttribute('data-end')); var d = vid(i).duration; return e && (!d || e < d) ? e : d; }
  function holdOf(i) { return parseFloat(slides[i].getAttribute('data-hold')) || 0; }
  function tick() {
    var v = vid(cur), lim = endOf(cur), hold = holdOf(cur), now = performance.now();
    var cut = slides[cur].hasAttribute('data-end') && lim && (v.currentTime >= lim || v.ended);
    if (cut && !paused) {
      if (!v.paused) v.pause();
      holdT += holdLast ? (now - holdLast) / 1000 : 0;
      if (holdT >= hold) { holdT = 0; holdLast = 0; go(cur + 1); raf = requestAnimationFrame(tick); return; }
    }
    holdLast = cut && !paused ? now : 0;
    var el = Math.min(v.currentTime, lim || v.currentTime) + holdT; /* 슬라이드가 시작된 뒤 흐른 시간 */
    slides[cur].querySelectorAll('.hvPhoto').forEach(function (p) { if (el >= parseFloat(p.getAttribute('data-at'))) p.classList.add('on'); });
    var p = lim ? Math.min((Math.min(v.currentTime, lim) + holdT) / (lim + hold), 1) : 0;
    if (tabs[cur]) tabs[cur].querySelector('i').style.width = (p * 100) + '%';
    raf = requestAnimationFrame(tick);
  }
  function go(i) {
    var old = vid(cur); old.pause();
    (function (sl) { setTimeout(function () { if (!sl.classList.contains('on')) sl.querySelectorAll('.hvPhoto').forEach(function (p) { p.classList.remove('on'); }); }, 900); })(slides[cur]); /* 슬라이드가 사라진 뒤 사진 레이어 초기화 */
    slides[cur].classList.remove('on', 'tOff'); hv.classList.remove('tOff'); if (tabs[cur]) tabs[cur].classList.remove('on');
    tabs.forEach(function (t) { t.querySelector('i').style.width = '0'; });
    holdT = 0; holdLast = 0;
    var prevTit = (slides[cur].querySelector('h2') || {}).textContent;
    slides[cur].classList.remove('sameTit');
    cur = (i + slides.length) % slides.length;
    slides[cur].classList.toggle('sameTit', (slides[cur].querySelector('h2') || {}).textContent === prevTit);
    slides[cur].querySelectorAll('.hvPhoto').forEach(function (p) { p.classList.remove('on'); }); slides[cur].classList.add('on'); if (tabs[cur]) tabs[cur].classList.add('on');
    var v = vid(cur); v.preload = 'auto';
    try { v.currentTime = 0; } catch (e) {}
    if (!paused) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
    var nx = vid((cur + 1) % slides.length); nx.preload = 'auto';
  }
  slides.forEach(function (s, i) {
    var sv = s.querySelector('video');
    /* 머무는 시간(data-hold)이 있는 슬라이드는 영상이 끝까지 가도 바로 넘기지 않고 tick이 머문 뒤 넘김 */
    sv.addEventListener('ended', function () { if (i === cur && !holdOf(i)) go(cur + 1); });
    var hideAt = parseFloat(s.getAttribute('data-hide-at'));
    /* 영상이 도는 동안 켜지는 사진은 timeupdate로도 켬(화면 갱신이 느린 기기 대비) */
    s.querySelectorAll('.hvPhoto').forEach(function (p) { var at = parseFloat(p.getAttribute('data-at')); sv.addEventListener('timeupdate', function () { if (i === cur && sv.currentTime >= at) p.classList.add('on'); }); });
    /* 영상 자체 자막이 나오는 구간에서는 왼쪽 문구를 숨김 */
    if (hideAt) sv.addEventListener('timeupdate', function () { var off = i === cur && sv.currentTime >= hideAt; s.classList.toggle('tOff', off); hv.classList.toggle('tOff', off); });
    sv.addEventListener('timeupdate', function () { if (s.hasAttribute('data-end')) return; var lim = endOf(i); if (i === cur && !paused && lim && sv.currentTime >= lim - 0.08) go(cur + 1); });
  });
  tabs.forEach(function (t, i) { t.addEventListener('click', function () { if (i !== cur) go(i); }); });
  hv.querySelector('.hvPrev').addEventListener('click', function () { go(cur - 1); });
  hv.querySelector('.hvNext').addEventListener('click', function () { go(cur + 1); });
  play.addEventListener('click', function () {
    paused = !paused;
    play.classList.toggle('paused', paused);
    var en = document.documentElement.lang === 'en'; play.setAttribute('aria-label', paused ? (en ? 'Play' : '재생') : (en ? 'Pause' : '일시정지'));
    var v = vid(cur);
    if (paused) v.pause(); else { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
  });
  window.hvStart = function () {
    if (started) return; started = true;
    var v = vid(cur); try { v.currentTime = 0; } catch (e) {}
    var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
    tick();
  };
  if (!document.querySelector('.fixIntro') || !document.documentElement.classList.contains('introOn')) window.hvStart();
})();

/* 수상실적 타임라인: 스크롤에 따라 가운데 선 채우기 */
(function () {
  var tl = document.querySelector('.awTl'); if (!tl) return;
  var line = tl.querySelector('.awLine');
  function upd() {
    var r = tl.getBoundingClientRect(), mid = window.innerHeight * 0.6;
    line.style.height = Math.max(0, Math.min(r.height, mid - r.top)) + 'px';
  }
  window.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); upd();
})();

/* 분야별 실적: 연도별 나열 + 실적 클릭 시 상세 (window.PERF = [[연월, 공사명, 분야], ...]) */
(function () {
  var list = document.querySelector('.pjList[data-cat]'); if (!list || !window.PERF) return;
  var box = list.querySelector('.pjYears'), en = document.documentElement.lang === 'en';
  var KIND = { design: en ? 'Design & Engineering' : '설계·엔지니어링', nuclear: en ? 'Power & Plant Construction' : '발전·플랜트 시공·정비', plant: en ? 'Electrical, I&C Equipment Fabrication' : '전기·계측·제어 설비 제작' }[list.dataset.cat];
  var L = en ? { ym: 'Date', kind: 'Type', field: 'Field', n: function (k) { return k + (k > 1 ? ' projects' : ' project'); } }
             : { ym: '수행 연월', kind: '구분', field: '분야', n: function (k) { return k + '건'; } };
  var FIELD = { '발전 플랜트': en ? 'Power Plant' : '발전 플랜트', '일반건설': en ? 'General Construction' : '일반건설' };
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  window.yearRender = function () {
    var g = {}, ys = [];
    window.PERF.slice().sort(function (a, b) { return b[0].localeCompare(a[0]); }).forEach(function (p) {
      var y = p[0].slice(0, 4); if (!g[y]) { g[y] = []; ys.push(y); } g[y].push(p);
    });
    /* 최근 2개 연도만 펼치고, 이전 연도는 'N건 보기'를 눌러야 열림 */
    box.innerHTML = ys.map(function (y, yi) {
      var fold = yi >= 2;
      return '<div class="pjGroup' + (fold ? ' fold' : '') + '"><h4 class="pjYear">' + y + '<span>' + L.n(g[y].length) + '</span></h4>' +
        (fold ? '<button type="button" class="pjMore" aria-expanded="false"><b>' + (en ? 'View ' : '') + L.n(g[y].length) + (en ? '' : ' 보기') + '</b><i></i></button><div class="pjFoldBody">' : '') + g[y].map(function (p) {
        return '<details class="pj"><summary><span class="ym">' + esc(p[0]) + '</span><span class="tt">' + esc(p[1]) + '</span><i></i></summary>' +
          (function (ph) { return ph ? '<div class="pjBody hasPics"><div class="pics">' + ph.map(function (u) { u = (document.documentElement.lang === 'en' ? '../' : '') + u; return '<a href="' + u + '" target="_blank" rel="noopener"><img src="' + u + '" alt="" loading="lazy"></a>'; }).join('') + '</div>' : '<div class="pjBody">'; })((window.PJPHOTO || {})[p[1]]) + '<dl><div><dt>' + L.ym + '</dt><dd>' + esc(p[0]) + '</dd></div><div><dt>' + L.kind + '</dt><dd>' + KIND + '</dd></div>' +
          (p[2] ? '<div><dt>' + L.field + '</dt><dd>' + esc(FIELD[p[2]] || p[2]) + '</dd></div>' : '') + '</dl></div></details>';
      }).join('') + (fold ? '</div>' : '') + '</div>';
    }).join('');
  };
  box.addEventListener('click', function (e) {
    var b = e.target.closest('.pjMore'); if (!b) return;
    var grp = b.parentNode, on = grp.classList.toggle('on'), k = grp.querySelectorAll('.pj').length;
    b.setAttribute('aria-expanded', on ? 'true' : 'false');
    b.querySelector('b').textContent = on ? (en ? 'Collapse' : '접기') : (en ? 'View ' : '') + L.n(k) + (en ? '' : ' 보기');
  });
  window.yearRender();
})();

/* R&D 과제 '진행중' 표시: 수행기간(연구기간) 끝날짜가 오늘 이후인 과제에만 자동으로 붙임 (관리자 등록 과제도 dk-site.js가 다시 부름) */
window.dkPjBadges = function () {
  var pjs = document.querySelectorAll('details.pj'); if (!pjs.length) return;
  var en = document.documentElement.lang === 'en', d = new Date(), today = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  pjs.forEach(function (p) {
    var dd = null;
    p.querySelectorAll('dt').forEach(function (dt) { if (/기간|Period|Duration/i.test(dt.textContent) && !dd) dd = dt.nextElementSibling; });
    var m = dd && dd.textContent.match(/(\d{4})\.(\d{2})\.(\d{2})\s*$/); if (!m) return;
    var end = +m[1] * 10000 + +m[2] * 100 + +m[3], tt = p.querySelector('summary .tt'), b = tt && tt.querySelector('.badge.ing');
    if (end >= today && tt && !b) tt.insertAdjacentHTML('afterbegin', '<em class="badge ing">' + (en ? 'Ongoing' : '진행중') + '</em>');
    if (end < today && b) b.remove();
  });
};
window.dkPjBadges();
