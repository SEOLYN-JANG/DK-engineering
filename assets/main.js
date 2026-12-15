/* ===== 줄바꿈 정리 =====
   글이 어색한 자리에서 끊기지 않게 한다. (style.css 의 lb-s·lb-c·lb-n 과 한 쌍)
   ① 문단은 문장(lb-s) 단위로 묶어, 다음 문장의 첫 어절만 윗줄 끝에 걸리지 않게
   ② 짧은 문장은 쉼표 구(lb-c) 단위로 줄이 바뀌게, 긴 문장은 쉼표 뒤 두 어절을 붙여(lb-n) 쉼표 뒤 한 어절만 걸리지 않게
   ③ 마지막 두 어절, 앞말에 딸린 말(사훈 아래·교체 등·할 수), 뒷말에 딸린 말(및·전·각), 숫자 단위(고리 1호기)는 붙여서 갈라지지 않게
   <br> 이나 줄 단위 요소로 나눈 글은 그 사이 토막마다 따로 처리한다. 나중에 화면에 추가되는 목록(실적·소식)도 같은 규칙으로 처리한다. */
(function () {
  var D = document;
  if (!D.body || !window.MutationObserver) return;
  var SKIP = 'script,style,svg,button,select,textarea,input,pre,code,#header,.allmenu,[data-nolb],lb-s,lb-c,lb-n';
  var INL = /^(STRONG|B|EM|I|U|MARK|SUP|SUB|SPAN|A|SMALL)$/;
  var ABBR = /(?:^|[ (\/])(?:Co|Ltd|Inc|Corp|No|Mr|Ms|Dr|St|vs|etc|[A-Za-z])$/;
  var BOUND = /([,.!?][”"’')\]]*|[ \t\n\r][\/|·])([ \t\n\r]+)/g;     // 쉼표·마침표 뒤, 또는 띄어 쓴 구분 기호( / · | ) 뒤. 공백은 일반 공백만(&nbsp; 로 묶어 둔 곳은 나누지 않음)
  var WORD = /[^ \t\n\r]+/g;
  // 앞말에 붙는 말 / 뒷말에 붙는 말 / 숫자로 시작하는 단위·번호 / 짧은 괄호
  var TAILB = /^(아래|등|등의|등을|등이|등에|등으로|수|것|것을|것이|것입니다|뿐|때|중|뒤|후|위해|위한|위하여|통해|통한|대한|대해|따라|따른|의해|의한|관한|물론|있는|없는|있도록|있습니다|있으며|없이|외|이상|이하|이|가|을|를|은|는|의|에|로|와|과|도)$/;
  var HEADB = /^(및|또는|혹은|그리고|또한|더|각|각종|총|약|제|본|전|매|첫|-|–|&|and|or|of|the|a|an|in|on|at|for|to|by|with|from)$/i;
  var UNIT = /^\(?\d[\d·~,.:\-]*[가-힣A-Za-z%㎡]{0,3}(\([^()]*)?\)?$/;
  var PAREN = /^\([^()]{1,8}\)$/;
  var INWORD = /.[·(\/㈜&~:\-–]/;                      // 한 어절 안에 가운뎃점·괄호·빗금 등이 있으면 그 자리에서 갈라질 수 있어 통째로 묶음
  var CLAUSE = /(하고|되고|있고|이고|받고|으며|하며|되며|이며|하여|되어|통해|위해|로서|면서|해서|지만|는데|으나|하되)$/;   // 절이 끝나는 쉼표(…관리하고, …수행하며,)
  var BARE = /^[가-힣]{1,3}[가-힣]$/, JOSA = /([을를이가은는에로와과도만며고여해다의면]|에서|로서|면서|해서)$/;
  var LIM = 70, MAXRUN = window.innerWidth < 700 ? 12 : 18;   // 한 묶음의 최대 글자 수(좁은 화면은 짧게)
  function mk(tag, kids) { var e = D.createElement(tag); kids.forEach(function (k) { e.appendChild(k); }); return e; }
  function tx(s) { return D.createTextNode(s); }
  function isEnd(v, i) {
    if (v.charAt(i) !== '.') return true;
    var pre = v.slice(0, i);
    return !(/\d$/.test(pre) || ABBR.test(pre));
  }
  function wc(s) { var m = s.match(WORD); return m ? m.length : 0; }
  function dp(s) { return (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length; }
  function text(nodes) { return nodes.map(function (n) { return n.textContent; }).join(''); }
  function bare(w) { return w.replace(/[,.)”"’']+$/, ''); }
  // 글 한 토막에서 붙여야 할 어절들을 lb-n 으로 묶어 노드 목록으로 돌려줌(바뀐 게 없으면 null)
  function glue(v, head, tail, cap) {
    var w = v.match(WORD); if (!w || (w.length < 2 && !INWORD.test(w[0]))) return null;
    var n = w.length, J = [], i, any = false, out = [], run = [w[0]], len = w[0].length;
    for (i = 0; i < n - 1; i++) {
      var b = bare(w[i + 1]);
      J[i] = TAILB.test(b) || UNIT.test(b) || PAREN.test(b) || HEADB.test(w[i]);
    }
    // 따옴표로 묶은 두세 어절(“신뢰받는 기업”)은 갈라지지 않게
    for (i = 0; i < n - 1; i++) {
      if (!/^[“"‘]/.test(w[i]) || /[”"’]/.test(w[i].slice(1))) continue;
      for (var q = i + 1; q <= i + 2 && q < n; q++) if (/[”"’]/.test(w[q])) { for (var r = i; r < q; r++) J[r] = true; break; }
    }
    if (head) J[0] = true;
    if (tail) J[n - 2] = true;
    // 조사 없이 뒷말을 꾸미는 짧은 말(기술 지원·설치 시공·일반건설 분야)은 묶음이 너무 길어지지 않는 선에서 뒷말에 붙임
    for (i = n - 2; i >= 0; i--) {                    // 뒷말(중심어) 쪽부터 묶어야 '설계 / 용역'처럼 끝말이 떨어지지 않음
      if (J[i] || !BARE.test(w[i]) || JOSA.test(w[i])) continue;
      var a = i, z = i + 1, L = 0, k;
      while (a > 0 && J[a - 1]) a--;
      while (z < n - 1 && J[z]) z++;
      for (k = a; k <= z; k++) L += w[k].length + 1;
      if (L - 1 <= cap) J[i] = true;
    }
    function flush() { if (run.length > 1 || INWORD.test(run[0])) { out.push(mk('lb-n', [tx(run.join(' '))])); any = true; } else out.push(tx(run[0])); }
    for (i = 1; i < n; i++) {
      if (J[i - 1] && len + 1 + w[i].length <= cap) { run.push(w[i]); len += 1 + w[i].length; }
      else { flush(); out.push(tx(' ')); run = [w[i]]; len = w[i].length; }
    }
    flush();
    if (!any) return null;
    if (/^[ \t\n\r]/.test(v)) out.unshift(tx(' '));
    if (/[ \t\n\r]$/.test(v)) out.push(tx(' '));
    return out;
  }
  function one(el) {
    if (el.hasAttribute('data-lb')) return;
    var kids = el.childNodes, i, c, hasText = false, bar = [];
    // PC 전용으로 손으로 넣은 줄바꿈(br.pcbr)은 없애고 아래 규칙에 맡김
    for (i = kids.length - 1; i >= 0; i--) if (kids[i].nodeType === 1 && kids[i].tagName === 'BR' && /(^| )pcbr( |$)/.test(kids[i].className)) el.removeChild(kids[i]);
    // bar: 글을 끊는 경계가 되는 자식(<br>, 줄 단위 요소, 그림 등)
    for (i = 0; i < kids.length; i++) {
      c = kids[i];
      if (c.nodeType === 3) { if (/[^ \t\n\r]/.test(c.nodeValue)) hasText = true; }
      else if (c.nodeType === 1) bar[i] = c.tagName === 'BR' || !INL.test(c.tagName) || !!c.querySelector('br,img,svg');
    }
    if (!hasText || el.closest(SKIP)) return;
    if (wc(el.textContent) < 3 && !INWORD.test(el.textContent)) return;
    var cs = getComputedStyle(el);
    if (!/^(block|list-item|table-cell|inline-block)$/.test(cs.display)) return;
    if (/nowrap|pre/.test(cs.whiteSpace) || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none') || cs.textOverflow === 'ellipsis') return;
    for (i = 0; i < kids.length; i++) if (kids[i].nodeType === 1 && !bar[i] && getComputedStyle(kids[i]).display !== 'inline') bar[i] = true;
    el.setAttribute('data-lb', '1');
    var fs = parseFloat(cs.fontSize) || 16, cap = el.clientWidth ? Math.max(4, Math.min(MAXRUN, Math.floor(el.clientWidth * .8 / fs))) : MAXRUN;

    // 문장 → 구 로 나눔 (괄호 안의 쉼표·마침표, 'Co.,' 같은 약어 뒤에서는 나누지 않음. <br> 은 문장 경계로 봄)
    var out = [], S = [], P = [], depth = 0, sep = false;
    function flushP(cl) { if (P.length) { S.push({ p: P, cl: !!cl }); P = []; } }
    function flushS() { flushP(); if (S.length) { out.push({ s: S }); S = []; } }
    for (i = 0; i < kids.length; i++) {
      c = kids[i];
      if (c.nodeType === 1) {
        if (bar[i]) { flushS(); out.push({ ws: c }); depth = 0; }
        else { P.push(c); depth += dp(c.textContent); sep = depth <= 0 && /,[ \t\n\r]*$/.test(c.textContent); }
        continue;
      }
      if (c.nodeType !== 3) continue;
      var v = c.nodeValue, last = 0, m; BOUND.lastIndex = 0;
      // 굵은 글씨 등 안쪽 요소가 쉼표로 끝났으면 그 뒤에서도 구를 나눔
      if (sep && /^[ \t\n\r]+[^ \t\n\r]/.test(v)) { flushP(false); S.push({ ws: tx(' ') }); v = v.replace(/^[ \t\n\r]+/, ''); }
      sep = false;
      while ((m = BOUND.exec(v))) {
        var ch = m[1].charAt(0), kind = (ch === ',' || !/[.!?]/.test(ch)) ? 'c' : (isEnd(v, m.index) ? 's' : '');
        if (!kind || depth + dp(v.slice(0, m.index + m[1].length)) > 0 || (kind === 'c' && /\.$/.test(v.slice(0, m.index)))) continue;
        P.push(tx(v.slice(last, m.index + m[1].length)));
        if (kind === 'c') { flushP(CLAUSE.test(v.slice(0, m.index))); S.push({ ws: tx(m[2]) }); } else { flushS(); out.push({ ws: tx(m[2]) }); }
        last = BOUND.lastIndex;
      }
      if (last < v.length) P.push(tx(v.slice(last)));
      depth += dp(v);
    }
    flushS();
    var sents = out.filter(function (o) { return o.s; }), changed = sents.length > 1;
    sents.forEach(function (o) {
      var ph = o.s.filter(function (x) { return x.p; });
      var all = ph.map(function (x) { return text(x.p); }).join(' '), words = wc(all);
      o.short = ph.length > 1 && all.length <= LIM;
      o.cl = !o.short && ph.some(function (x, k) { return x.cl && k < ph.length - 1; });   // 긴 문장: 절 쉼표에서만 줄 단위로 나눔
      if (o.short || o.cl) changed = true;
      ph.forEach(function (x, k) {
        var pw = wc(text(x.p)), res = [];
        x.p.forEach(function (nd, j) {
          if (nd.nodeType !== 3) { res.push(nd); return; }
          var head = !o.short && k > 0 && !ph[k - 1].cl && j === 0 && pw >= 3;
          var tail = k === ph.length - 1 && j === x.p.length - 1 && words >= 4;
          var g = glue(nd.nodeValue, head, tail, cap);
          if (g) { changed = true; g.forEach(function (q) { res.push(q); }); } else res.push(nd);
        });
        x.p = res;
      });
    });
    if (!changed) return;
    var frag = D.createDocumentFragment();
    out.forEach(function (o) {
      if (o.ws) { frag.appendChild(o.ws); return; }
      var parts = [], unit = [], uw = 0;
      o.s.forEach(function (x) {
        if (x.ws) { if ((o.cl || o.short) && unit.length) unit.push(x.ws); else parts.push(x.ws); }
        else if (o.short) {            // 한두 어절짜리 구(원자력, 화력, …)는 혼자 한 줄이 되지 않게 뒤 구와 합쳐 세 어절 이상일 때 끊음
          x.p.forEach(function (n) { unit.push(n); }); uw += wc(text(x.p));
          if (uw >= 3) { parts.push(mk('lb-c', unit)); unit = []; uw = 0; }
        }
        else if (o.cl) { x.p.forEach(function (n) { unit.push(n); }); if (x.cl) { parts.push(mk('lb-c', unit)); unit = []; } }
        else x.p.forEach(function (n) { parts.push(n); });
      });
      if (unit.length) parts.push(mk('lb-c', unit));
      if (sents.length > 1) frag.appendChild(mk('lb-s', parts)); else parts.forEach(function (n) { frag.appendChild(n); });
    });
    while (el.firstChild) el.removeChild(el.firstChild);
    el.appendChild(frag);
  }
  function run(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.closest && root.closest(SKIP)) return;
    var list = root.querySelectorAll('*'), i;
    one(root);
    for (i = 0; i < list.length; i++) one(list[i]);
  }
  // 붙여 둔 어절이 칸보다 넓으면(좁은 칸의 긴 영문 등) 풀어 줌
  function guard() {
    var ns = D.getElementsByTagName('lb-n'), i, off = [], w = [];
    for (i = 0; i < ns.length; i++) if (ns[i].className) ns[i].className = '';
    for (i = 0; i < ns.length; i++) { var b = ns[i].closest('[data-lb]'); w.push(b ? b.clientWidth : 0); off.push(ns[i].offsetWidth); }
    for (i = 0; i < ns.length; i++) if (w[i] && off[i] > w[i] * .8) ns[i].className = 'off';
  }
  var gt; function later() { clearTimeout(gt); gt = setTimeout(guard, 250); }
  run(D.body); guard();
  window.addEventListener('load', guard);
  window.addEventListener('resize', later);
  D.addEventListener('click', later);
  var pend = [], pt;
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      var t = m.target;
      if (t.nodeType === 1 && t.hasAttribute('data-lb') && !t.querySelector('lb-s,lb-c,lb-n')) { t.removeAttribute('data-lb'); pend.push(t); }
      for (var i = 0; i < m.addedNodes.length; i++) {
        var n = m.addedNodes[i];
        if (n.nodeType === 1 && !/^LB-/.test(n.tagName) && !(n.parentElement && n.parentElement.closest('[data-lb]'))) pend.push(n);
      }
    });
    if (!pend.length) return;
    clearTimeout(pt);
    pt = setTimeout(function () { var a = pend; pend = []; a.forEach(function (n) { if (n.isConnected) run(n); }); guard(); }, 40);
  }).observe(D.body, { childList: true, subtree: true });
})();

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
