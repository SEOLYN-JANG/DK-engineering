/* ===== 페이지 편집 화면 (주소 뒤 ?dkedit=1) =====
   dk-pages.js 가 편집 화면일 때만 불러온다. 관리자 로그인 상태에서만 동작.
   1단계: 저장소의 최신 편집 내용을 받아 두고 새로 고침 → 2단계: 그 내용이 반영된 화면에서 편집
   - 글자를 누르면 그 자리에서 고침 / 사진에 마우스를 올리면 '사진 바꾸기'
   - 항목(목록의 한 줄·카드·연혁 한 줄 등)을 고르면 위·아래 이동, 복제, 삭제
   - 저장하면 data/pages.js 에 기록되고 1~2분 뒤 사이트에 반영(브라우저 캐시 때문에 최대 10분)
   화면(스크립트가 덧붙인 것이 섞여 있음)이 아니라 보관용 사본(DKP.shadow)을 고쳐서 저장한다. */
(function () {
  var D = document, W = window, P = W.DKP, DK = W.DK;
  if (!P || !DK) return;
  var css = D.createElement('style');
  css.textContent =
    'html.dkedit .ani{opacity:1!important;transform:none!important;translate:none!important}' +
    'html.dkedit [data-dke]{cursor:text}html.dkedit [data-dke]:hover{outline:1px dashed #2a6fe0;outline-offset:3px}' +
    'html.dkedit [data-dke][contenteditable]{outline:2px solid #2a6fe0;outline-offset:3px;background:rgba(42,111,224,.06)}' +
    'html.dkedit .dkItem{outline:2px solid #f59e0b!important;outline-offset:5px}' +
    '#dkEditBar{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 16px;background:#0f2645;color:#fff;font:500 14px/1.4 "Noto Sans KR",sans-serif;box-shadow:0 -6px 24px rgba(0,0,0,.25)}' +
    '#dkEditBar b{font-weight:700}#dkEditBar .sp{flex:1}#dkEditBar .st{color:#bcd6ef;font-size:13px}' +
    '.dkUi button{font:600 13px/1 "Noto Sans KR",sans-serif;padding:9px 14px;border-radius:6px;border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff;cursor:pointer}' +
    '.dkUi button:hover{background:rgba(255,255,255,.12)}.dkUi button.pri{background:#2a6fe0;border-color:#2a6fe0}.dkUi button[disabled]{opacity:.45;cursor:default}' +
    '.dkTool{position:absolute;z-index:2147482000;display:flex;gap:4px;padding:5px;background:#0f2645;border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.3)}' +
    '.dkTool button{padding:7px 9px;border-color:transparent}.dkTool .lbl{color:#bcd6ef;font:500 12px/1 "Noto Sans KR",sans-serif;align-self:center;padding:0 6px}' +
    '.dkImgBtn{position:absolute;z-index:2147481000;padding:5px;background:#0f2645;border-radius:8px}' +
    '#dkOver{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;background:rgba(15,38,69,.86);color:#fff;font:500 17px/1.7 "Noto Sans KR",sans-serif;text-align:center;padding:24px}' +
    '#dkOver a{color:#9cc4ff}#dkToast{position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:2147483500;background:#111;color:#fff;padding:11px 18px;border-radius:8px;font:500 14px/1.5 "Noto Sans KR",sans-serif;max-width:90vw}' +
    'html.dkedit body{padding-bottom:64px}';
  D.head.appendChild(css);
  function over(html) { var o = D.getElementById('dkOver') || D.body.appendChild(Object.assign(D.createElement('div'), { id: 'dkOver', className: 'dkUi' })); o.innerHTML = '<div>' + html + '</div>'; return o; }
  function toast(msg, ms) { var t = D.getElementById('dkToast') || D.body.appendChild(Object.assign(D.createElement('div'), { id: 'dkToast', className: 'dkUi' })); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, ms || 3200); }
  var admin = (/^en\//.test(P.path) ? '../' : '') + 'admin/';

  // ---------- 1단계: 최신 편집 내용 받기 ----------
  if (P.phase === 1) {
    if (!DK.loggedIn()) { over('페이지 편집은 관리자 로그인 후에 쓸 수 있습니다.<br><a href="' + admin + '">관리자 화면에서 로그인하기</a>'); return; }
    over('최신 편집 내용을 불러오는 중…');
    DK.pages.get().then(function (d) {
      try { sessionStorage.setItem('dk_pages_cache', JSON.stringify(d)); sessionStorage.setItem('dk_pages_ready', P.path); } catch (e) {}
      location.reload();
    }, function (e) { over('불러오지 못했습니다: ' + DK.esc(e.message || e) + '<br><a href="' + admin + '">관리자 화면으로</a>'); });
    return;
  }

  // ---------- 2단계: 편집 ----------
  var SH = P.shadow, data = P.data, path = P.path;
  var pg = data.p[path] = data.p[path] || {}, gl = data.g = data.g || {};
  var dirtyU = {}, dirtyC = {}, dirtyI = false, nextId = P.nextId, sel = null, item = null, saving = false;
  function sh(el) { var n = el && el.getAttribute && el.getAttribute('data-dkn'); return n ? SH.querySelector('[data-dkn="' + n + '"]') : null; }
  function lv(el) { var n = el && el.getAttribute('data-dkn'); return n ? D.querySelector('[data-dkn="' + n + '"]') : null; }
  function count() { return Object.keys(dirtyU).length + Object.keys(dirtyC).length + (dirtyI ? 1 : 0); }
  function dirtyMark() { var c = count(); bSave.disabled = !c || saving; st.textContent = c ? '저장하지 않은 수정이 있습니다' : '수정한 내용이 없습니다'; }

  // 화면의 편집 가능한 글 토막 표시(사본에도 있는 요소만: 스크립트가 덧붙인 것은 제외)
  function markEditable(root) {
    (function walk(el) {
      for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
        if (c.matches(P.SKIP)) continue;
        if (c.hasAttribute('data-dkn') && P.isUnit(c)) { c.setAttribute('data-dke', ''); continue; }
        walk(c);
      }
    })(root);
  }
  markEditable(D.body);

  // 글 토막 정리: 글자 꾸밈 태그만 남기고 브라우저가 끼워 넣은 것(div·style·&nbsp;)은 걷어냄
  function cleanUnit(html) {
    var t = D.createElement('div'); t.innerHTML = html;
    (function fix(el) {
      for (var c = el.firstChild; c;) {
        var nx = c.nextSibling;
        if (c.nodeType === 1) {
          fix(c);
          if (!P.INL.test(c.tagName)) {                       // div·p 등은 풀고 줄바꿈으로
            if (c.previousSibling && /^(DIV|P)$/.test(c.tagName)) el.insertBefore(D.createElement('br'), c);
            while (c.firstChild) el.insertBefore(c.firstChild, c);
            el.removeChild(c);
          } else {
            ['contenteditable', 'spellcheck', 'data-dkn', 'data-dke', 'data-dkk', 'data-dkg', 'style'].forEach(function (a) { if (a !== 'style' || c.tagName === 'SPAN' && !c.className) c.removeAttribute(a); });
            if (c.tagName === 'SPAN' && !c.attributes.length) { while (c.firstChild) el.insertBefore(c.firstChild, c); el.removeChild(c); }
          }
        } else if (c.nodeType === 3) c.nodeValue = c.nodeValue.replace(/ /g, ' ');
        c = nx;
      }
    })(t);
    while (t.lastChild && t.lastChild.nodeType === 1 && t.lastChild.tagName === 'BR') t.removeChild(t.lastChild);
    return t.innerHTML;
  }
  function cleanContainer(el) {
    var c = el.cloneNode(true), q = c.querySelectorAll('*'), i;
    for (i = 0; i < q.length; i++) ['data-dkn', 'data-dke', 'data-dkk', 'data-dkc', 'data-dkg', 'data-dki', 'data-dkik', 'data-dkco', 'contenteditable', 'spellcheck'].forEach(function (a) { q[i].removeAttribute(a); });
    return c.innerHTML;
  }
  // 이 요소의 수정이 어느 묶음에 담겨 저장되는지: 이미 통째로 저장 중인 묶음(수정됨·저장됨) 안이면 그 묶음
  function activeCont(s) {
    var top = null, x = s;
    while (x && x !== SH) { if (x.hasAttribute('data-dkc') && (x.hasAttribute('data-dkco') || dirtyC[x.getAttribute('data-dkn')])) top = x; x = x.parentElement; }
    return top;
  }
  function stampedCont(s) { var x = s; while (x && x !== SH) { if (x.hasAttribute('data-dkc')) return x; x = x.parentElement; } return null; }
  function touch(s, structural) {                              // s = 사본 쪽 요소
    var c = activeCont(s);
    if (!c && (structural || !s.hasAttribute('data-dkk'))) c = stampedCont(structural ? s : s.parentElement);
    if (c) dirtyC[c.getAttribute('data-dkn')] = 1; else dirtyU[s.getAttribute('data-dkn')] = 1;
    dirtyMark();
    return true;
  }

  // ---------- 글 고치기 ----------
  function unselect() {
    if (sel) { sel.removeAttribute('contenteditable'); sel.removeAttribute('spellcheck'); sel = null; }
    if (item) { item.classList.remove('dkItem'); item = null; }
    tool.hidden = true;
  }
  function findItem(el) {                                      // 고른 자리에서 가장 가까운 '항목'(같은 모양 형제가 있거나 목록의 한 줄)
    var x = el;
    while (x && x !== D.body) {
      var p = x.parentElement, sx = sh(x), sp = p && sh(p);
      if (sx && sp && !x.matches(P.GLOBAL) && (sp.hasAttribute('data-dkc') || /^(UL|OL|TBODY|DL)$/.test(sp.tagName)) && stampedCont(sp) && !sp.matches('body')) return x;
      x = p;
    }
    return null;
  }
  function pickItem(x) {
    if (item) item.classList.remove('dkItem');
    item = x; if (!x) { tool.hidden = true; return; }
    x.classList.add('dkItem');
    var r = x.getBoundingClientRect();
    tool.hidden = false;
    tool.style.left = Math.max(8, Math.min(W.innerWidth - tool.offsetWidth - 8, r.left)) + W.scrollX + 'px';
    tool.style.top = Math.max(W.scrollY + 4, r.top + W.scrollY - tool.offsetHeight - 10) + 'px';
    lbl.textContent = '선택한 항목';
  }
  D.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('.dkUi')) return;
    if (t.closest('a[href]')) e.preventDefault();              // 편집 중에는 링크로 이동하지 않음
    var u = t.closest('[data-dke]');
    if (u !== sel) {
      unselect();
      if (u) { sel = u; u.setAttribute('contenteditable', 'true'); u.setAttribute('spellcheck', 'false'); u.focus({ preventScroll: true }); }
    }
    var base = u || (t.closest('[data-dkn]'));
    pickItem(base ? findItem(base) : null);
  }, true);
  D.addEventListener('input', function (e) {
    var u = e.target.closest && e.target.closest('[data-dke]'); if (!u) return;
    var s = sh(u); if (!s) return;
    s.innerHTML = cleanUnit(u.innerHTML); touch(s, false);
  }, true);
  D.addEventListener('keydown', function (e) {
    if (!sel) return;
    if (e.key === 'Enter') { e.preventDefault(); D.execCommand('insertLineBreak'); }
    if (e.key === 'Escape') { unselect(); }
  }, true);
  D.addEventListener('paste', function (e) {
    if (!sel) return; e.preventDefault();
    var tx = (e.clipboardData || W.clipboardData).getData('text/plain'); D.execCommand('insertText', false, tx.replace(/\s*\n\s*/g, ' '));
  }, true);

  // ---------- 항목 이동·복제·삭제 ----------
  function renum(root) { var q = [root].concat([].slice.call(root.querySelectorAll('*'))); q.forEach(function (x) { x.setAttribute('data-dkn', nextId++); ['data-dkk', 'data-dkc', 'data-dkg', 'data-dkco', 'data-dke', 'contenteditable', 'spellcheck'].forEach(function (a) { x.removeAttribute(a); }); x.classList.remove('dkItem'); }); }
  function itemOp(op) {
    var x = item, s = x && sh(x); if (!x || !s) return;
    var sp = s.parentElement;
    if (!stampedCont(sp)) { toast('이 부분은 항목 추가·삭제를 지원하지 않습니다'); return; }
    if (op === 'up' || op === 'down') {
      var sib = op === 'up' ? x.previousElementSibling : x.nextElementSibling, ssib = sib && sh(sib);
      if (!sib || !ssib) { toast(op === 'up' ? '맨 위 항목입니다' : '맨 아래 항목입니다'); return; }
      if (op === 'up') { x.parentElement.insertBefore(x, sib); sp.insertBefore(s, ssib); } else { x.parentElement.insertBefore(sib, x); sp.insertBefore(ssib, s); }
      touch(sp, true); pickItem(x);
    } else if (op === 'dup') {
      var sc = s.cloneNode(true); renum(sc); sp.insertBefore(sc, s.nextSibling);
      var lc = sc.cloneNode(true); x.parentElement.insertBefore(lc, x.nextSibling); markEditable(lc.parentElement);
      touch(sp, true); pickItem(lc); toast('바로 아래에 복제했습니다. 내용을 고쳐 주세요.');
    } else if (op === 'del') {
      if (!confirm('선택한 항목을 삭제할까요?\n(저장하기 전에는 새로 고침으로 되돌릴 수 있습니다)')) return;
      unselect(); x.parentElement.removeChild(x); sp.removeChild(s); touch(sp, true);
    } else if (op === 'parent') {
      var up = findItem(x.parentElement); if (up) { unselect(); pickItem(up); } else toast('더 큰 항목이 없습니다');
    }
  }
  var tool = D.createElement('div'); tool.className = 'dkTool dkUi'; tool.hidden = true;
  tool.innerHTML = '<span class="lbl"></span><button data-op="up" title="위로">▲</button><button data-op="down" title="아래로">▼</button><button data-op="dup">복제</button><button data-op="del">삭제</button><button data-op="parent" title="이 항목을 감싼 더 큰 항목 선택">더 크게 선택</button>';
  D.body.appendChild(tool); var lbl = tool.querySelector('.lbl');
  tool.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) itemOp(b.dataset.op); });

  // ---------- 사진 바꾸기 ----------
  var ib = D.createElement('div'); ib.className = 'dkImgBtn dkUi'; ib.hidden = true; ib.innerHTML = '<button>사진 바꾸기</button>'; D.body.appendChild(ib);
  var fi = D.createElement('input'); fi.type = 'file'; fi.accept = 'image/*'; fi.hidden = true; fi.className = 'dkUi'; D.body.appendChild(fi);
  var imgEl = null;
  function isImg(x) { return x && x.hasAttribute && x.hasAttribute('data-dkn') && sh(x) && ((x.tagName === 'IMG' && x.getAttribute('src')) || P.bgUrl(sh(x))); }
  D.addEventListener('mouseover', function (e) {
    var t = e.target; if (t.closest && t.closest('.dkUi')) return;
    var x = t; while (x && x !== D.body && !isImg(x)) x = x.parentElement;
    if (!x || x === D.body || x.matches(P.SKIP) || x.closest(P.SKIP)) return;
    imgEl = x; var r = x.getBoundingClientRect(); if (r.width < 40 || r.height < 30) return;
    ib.hidden = false; ib.style.left = r.left + W.scrollX + 8 + 'px'; ib.style.top = Math.max(r.top, 70) + W.scrollY + 8 + 'px';
  }, true);
  ib.addEventListener('click', function () { fi.click(); });
  function shrink(file) {                                      // 너무 큰 사진은 긴 변 2400px 로 줄여 올림(PNG·GIF·SVG 는 그대로)
    if (!/^image\/(jpeg|webp)$/.test(file.type)) return Promise.resolve(file);
    return new Promise(function (ok) {
      var im = new Image(), u = URL.createObjectURL(file);
      im.onload = function () {
        var k = Math.min(1, 2400 / Math.max(im.width, im.height)); if (k === 1 && file.size < 900 * 1024) { URL.revokeObjectURL(u); ok(file); return; }
        var c = D.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(function (b) { ok(b || file); }, 'image/jpeg', .86);
      };
      im.onerror = function () { URL.revokeObjectURL(u); ok(file); };
      im.src = u;
    });
  }
  function setImage(x, url, preview) {
    var s = sh(x), kind = x.tagName === 'IMG' && x.getAttribute('src') ? 'src' : 'bg';
    P.setImg({ el: x, kind: kind }, preview || url); P.setImg({ el: s, kind: kind }, url);
    var c = activeCont(s);
    if (c) dirtyC[c.getAttribute('data-dkn')] = 1;
    else if (s.hasAttribute('data-dki')) { var m = s.hasAttribute('data-dkg') ? (gl.i = gl.i || {}) : (pg.i = pg.i || {}); m[s.getAttribute('data-dki')] = url; dirtyI = true; }
    else { c = stampedCont(s.parentElement); if (c) dirtyC[c.getAttribute('data-dkn')] = 1; }
    dirtyMark();
  }
  fi.addEventListener('change', function () {
    var file = fi.files[0], x = imgEl; fi.value = ''; if (!file || !x) return;
    toast('사진을 올리는 중…', 60000);
    shrink(file).then(function (b) { return DK.upload(b, (file.name || 'image').replace(/\.\w+$/, '') + (b === file ? (file.name.match(/\.\w+$/) || ['.jpg'])[0] : '.jpg')); })
      .then(function (r) { setImage(x, r.url, r.preview); toast('사진을 바꿨습니다. 저장을 눌러야 반영됩니다.'); }, function (e) { toast('사진을 올리지 못했습니다: ' + (e.message || e), 6000); });
  });

  // ---------- 저장 ----------
  function build() {
    var tops = [], k;
    for (k in dirtyC) {
      var c = SH.querySelector('[data-dkn="' + k + '"]'); if (!c) continue;
      var top = c, x = c.parentElement;
      while (x && x !== SH) { if (x.hasAttribute('data-dkc') && (x.hasAttribute('data-dkco') || dirtyC[x.getAttribute('data-dkn')])) top = x; x = x.parentElement; }
      if (tops.indexOf(top) < 0) tops.push(top);
    }
    tops.forEach(function (top) {
      var o = top.hasAttribute('data-dkg') ? gl : pg; o.c = o.c || {}; o.c[top.getAttribute('data-dkc')] = cleanContainer(top);
      top.setAttribute('data-dkco', '');
      [].forEach.call(top.querySelectorAll('[data-dkk]'), function (u) { var m = (u.hasAttribute('data-dkg') ? gl : pg).t; if (m) delete m[u.getAttribute('data-dkk')]; });
      [].forEach.call(top.querySelectorAll('[data-dkc]'), function (u) { var m = (u.hasAttribute('data-dkg') ? gl : pg).c; if (m) delete m[u.getAttribute('data-dkc')]; });
    });
    for (k in dirtyU) {
      var s = SH.querySelector('[data-dkn="' + k + '"]'); if (!s || !s.hasAttribute('data-dkk') || activeCont(s)) continue;
      var o2 = s.hasAttribute('data-dkg') ? gl : pg, key = s.getAttribute('data-dkk'); o2.t = o2.t || {};
      var orig = P.pris.querySelector('[data-dkn="' + k + '"]'), val = cleanUnit(s.innerHTML);
      if (orig && P.norm(cleanUnit(orig.innerHTML)) === P.norm(val)) delete o2.t[key]; else o2.t[key] = val;
    }
  }
  function save() {
    if (saving || !count()) return;
    unselect(); build(); saving = true; dirtyMark(); st.textContent = '저장하는 중…';
    var mine = JSON.parse(JSON.stringify(pg)), g2 = JSON.parse(JSON.stringify(gl));
    DK.pages.save(function (d) {
      d.p = d.p || {};
      if (P.has(mine)) d.p[path] = mine; else delete d.p[path];
      d.g = g2; return d;
    }, 'pages: ' + path + ' 편집').then(function (d) {
      try { sessionStorage.setItem('dk_pages_cache', JSON.stringify(d)); } catch (e) {}
      dirtyU = {}; dirtyC = {}; dirtyI = false; saving = false; dirtyMark();
      st.textContent = '저장했습니다. 1~2분 뒤 사이트에 반영됩니다(브라우저에 따라 최대 10분).';
      toast('저장했습니다', 4000);
    }, function (e) { saving = false; dirtyMark(); toast('저장하지 못했습니다: ' + (e.message || e), 7000); });
  }
  function revert() {
    if (!confirm('이 페이지에서 지금까지 편집한 내용을 모두 지우고 원래대로 되돌릴까요?\n(헤더·푸터처럼 모든 페이지에 공통인 부분은 그대로 둡니다)')) return;
    st.textContent = '되돌리는 중…';
    DK.pages.save(function (d) { if (d.p) delete d.p[path]; return d; }, 'pages: ' + path + ' 원래대로').then(function () { dirtyU = {}; dirtyC = {}; dirtyI = false; location.reload(); },
      function (e) { toast('되돌리지 못했습니다: ' + (e.message || e), 7000); });
  }
  var bar = D.createElement('div'); bar.id = 'dkEditBar'; bar.className = 'dkUi';
  bar.innerHTML = '<b>페이지 편집</b><span class="st"></span><span class="sp"></span><button data-a="help">사용법</button><button data-a="revert">이 페이지 되돌리기</button><button data-a="exit">편집 끝내기</button><button class="pri" data-a="save" disabled>저장</button>';
  D.body.appendChild(bar);
  var st = bar.querySelector('.st'), bSave = bar.querySelector('[data-a=save]');
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'save') save();
    else if (b.dataset.a === 'revert') revert();
    else if (b.dataset.a === 'exit') { if (!count() || confirm('저장하지 않은 수정이 있습니다. 그래도 나갈까요?')) { dirtyU = {}; dirtyC = {}; dirtyI = false; location.href = location.pathname; } }
    else if (b.dataset.a === 'help') alert('· 글자를 누르면 그 자리에서 고칠 수 있습니다. 줄을 바꾸려면 Enter.\n· 사진에 마우스를 올리면 [사진 바꾸기]가 나옵니다.\n· 목록의 한 줄·카드·연혁 한 줄 같은 항목을 누르면 주황색 테두리와 함께 [▲ ▼ 복제 삭제]가 나옵니다.\n  새 항목은 비슷한 항목을 [복제]한 뒤 내용을 고치면 됩니다.\n· [더 크게 선택]을 누르면 그 항목을 감싼 더 큰 덩어리를 고릅니다.\n· 다 고쳤으면 아래 [저장]. 1~2분 뒤 사이트에 반영됩니다.\n· 잘못 고쳤으면 저장하지 말고 새로 고침(F5), 이미 저장했으면 [이 페이지 되돌리기].\n· 수행실적 목록·회사뉴스·보도자료는 관리자 화면의 해당 메뉴에서 고칩니다.');
  });
  W.addEventListener('beforeunload', function (e) { if (count()) { e.preventDefault(); e.returnValue = ''; } });
  dirtyMark();
  W.DKE = { save: save, build: build, itemOp: itemOp, pickItem: pickItem, findItem: findItem, state: function () { return { pg: pg, gl: gl, dirtyU: dirtyU, dirtyC: dirtyC }; }, setImage: setImage };   // 시험용
})();
