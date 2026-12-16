// 사이트·관리자 공용 데이터 연결부. DK_API가 있으면 서버 REST, DK_GH가 있으면 GitHub 저장소, 둘 다 없으면 localStorage 미리보기.
(function () {
  var BASE = (window.DK_API || '').replace(/\/$/, '');
  var LS = 'dk_demo_';

  function lsGet(k, def) { try { var v = JSON.parse(localStorage.getItem(LS + k)); return v == null ? def : v; } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function ssSet(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} }
  function token() { return ssGet('dk_token'); }
  function newId() { return String(Date.now()) + Math.floor(Math.random() * 1000); }
  function fail(msg) { return Promise.reject(new Error(msg)); }

  // ---------- 깃허브 저장 모드 (DK_API 없이 DK_GH가 있을 때) ----------
  // 게시글·실적·SEO = 저장소 data/*.json, 사진·첨부 = assets/uploads/. 관리자가 저장하면 GitHub에 커밋되고 1~2분 뒤 사이트에 반영.
  // 방문자는 정적 파일 /data/*.json 을 읽고, 관리자(관리자 키 보유)는 GitHub API로 최신본을 읽고 씀.
  var GH = !BASE && window.DK_GH && window.DK_GH.repo ? window.DK_GH : null;
  var GH_KEY = 'dk_gh_key';
  function ghKey() { try { return localStorage.getItem(GH_KEY) || ''; } catch (e) { return ''; } }
  function ghKeySet(v) { try { if (v) localStorage.setItem(GH_KEY, v); else localStorage.removeItem(GH_KEY); } catch (e) {} }
  function b64enc(str) {
    var b = typeof str === 'string' ? new TextEncoder().encode(str) : str, s = '';
    for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function b64dec(b) {
    var s = atob(String(b).replace(/\s/g, '')), u = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return new TextDecoder().decode(u);
  }
  function ghReq(method, path, body, key) {
    return fetch('https://api.github.com/repos/' + GH.repo + path, {
      method: method, cache: 'no-store',
      headers: { Authorization: 'Bearer ' + (key || ghKey()), Accept: 'application/vnd.github+json' },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (r.status === 401) { ghKeySet(''); var e = new Error('관리자 키가 맞지 않거나 만료되었습니다'); e.auth = true; throw e; }
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) {
        var e = new Error(r.status === 403 ? '관리자 키에 쓰기 권한이 없습니다' : r.status === 404 ? '저장소를 찾지 못했습니다(관리자 키 권한 확인)' : '저장 실패 (' + r.status + ') ' + (j.message || ''));
        e.status = r.status; throw e;
      });
      return r.status === 204 ? null : r.json();
    });
  }
  var BR = (GH && GH.branch) || 'main';
  function ghRead(file) {
    return fetch('https://api.github.com/repos/' + GH.repo + '/contents/' + file + '?ref=' + BR, {
      cache: 'no-store', headers: { Authorization: 'Bearer ' + ghKey(), Accept: 'application/vnd.github+json' }
    }).then(function (r) {
      if (r.status === 404) return { sha: null, data: [] };
      if (r.status === 401) { ghKeySet(''); var e = new Error('관리자 키가 맞지 않거나 만료되었습니다'); e.auth = true; throw e; }
      if (!r.ok) throw new Error('불러오기 실패 (' + r.status + ')');
      return r.json().then(function (j) { return { sha: j.sha, data: JSON.parse(b64dec(j.content) || '[]') }; });
    });
  }
  function ghWrite(file, data, sha, msg) {
    var b = { message: msg, branch: BR, content: b64enc(JSON.stringify(data, null, 1) + '\n') };
    if (sha) b.sha = sha;
    return ghReq('PUT', '/contents/' + file, b);
  }
  // 읽고 → 고치고 → 쓰기. 그사이 다른 사람이 저장해 충돌(409·422)이면 최신본으로 한 번 더.
  function ghEdit(file, fn, msg) {
    function once() { return ghRead(file).then(function (f) { var r = fn(f.data); return ghWrite(file, r.data, f.sha, msg).then(function () { return r.out; }); }); }
    return once().catch(function (e) { if (e.status === 409 || e.status === 422) return once(); throw e; });
  }
  function staticRead(file) { // 방문자용: 배포된 정적 파일 (1분 단위로 캐시 무시)
    return fetch('/' + file + '?v=' + Math.floor(Date.now() / 60000)).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
  }
  function ghCol(col) {
    var file = 'data/' + col + '.json';
    function all() { return ghKey() ? ghRead(file).then(function (f) { return f.data; }) : staticRead(file); }
    return {
      list: function (q) {
        return all().then(function (a) {
          return (a || []).filter(function (x) { return !q || Object.keys(q).every(function (k) { return x[k] === q[k]; }); });
        });
      },
      create: function (d) {
        return ghEdit(file, function (a) {
          d = Object.assign({ id: newId(), created_at: new Date().toISOString() }, d);
          a.unshift(d); return { data: a, out: d };
        }, col + ': 등록 ' + (d.title || ''));
      },
      update: function (id, d) {
        return ghEdit(file, function (a) {
          return { data: a.map(function (x) { return x.id === id ? Object.assign({}, x, d) : x; }), out: null };
        }, col + ': 수정 ' + (d.title || id));
      },
      remove: function (id) {
        return ghEdit(file, function (a) {
          return { data: a.filter(function (x) { return x.id !== id; }), out: null };
        }, col + ': 삭제 ' + id);
      }
    };
  }
  var ghSeo = GH ? {
    list: function () { return ghCol('seo').list(); },
    save: function (page, d) {
      return ghEdit('data/seo.json', function (a) {
        a = a.filter(function (x) { return x.page !== page; }); a.push(Object.assign({ page: page }, d)); return { data: a, out: null };
      }, 'seo: ' + page);
    },
    reset: function (page) {
      return ghEdit('data/seo.json', function (a) { return { data: a.filter(function (x) { return x.page !== page; }), out: null }; }, 'seo: 되돌림 ' + page);
    }
  } : null;

  // ---------- 아이디·비밀번호 로그인 (관리자 키를 비밀번호로 암호화해 data/admin-lock.json에 보관) ----------
  // 키는 브라우저 안에서만 풀림(PBKDF2 31만 회 + AES-GCM). 저장소에는 암호문만 올라감.
  var LOCK_FILE = 'data/admin-lock.json', ITER = 310000;
  function u8b64(u) { return b64enc(u); }
  function b64u8(b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function lockKey(id, pw, salt, iter) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(String(id).trim().toLowerCase() + ':' + pw), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function lockRead() { // 공개 파일이라 키 없이 읽음: GitHub API(바로 반영) → 안 되면 사이트 정적 파일
    return fetch('https://api.github.com/repos/' + GH.repo + '/contents/' + LOCK_FILE + '?ref=' + BR, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { return JSON.parse(b64dec(j.content)); })
      .catch(function () { return fetch('/' + LOCK_FILE + '?v=' + Date.now()).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); });
  }
  function lockOpen(id, pw) {
    return lockRead().then(function (L) {
      if (!L || !L.ct) { var e = new Error('아직 비밀번호가 설정되지 않았습니다. 처음 한 번은 관리자 키로 로그인해 주세요.'); throw e; }
      return lockKey(id, pw, b64u8(L.salt), L.iter || ITER).then(function (k) {
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64u8(L.iv) }, k, b64u8(L.ct));
      }).then(function (buf) { return new TextDecoder().decode(buf); }, function () { var e = new Error('아이디 또는 비밀번호가 맞지 않습니다'); e.auth = true; throw e; });
    });
  }
  function lockSet(id, pw) {
    if (!ghKey()) return fail('관리자 키로 로그인한 상태에서만 설정할 수 있습니다');
    if (!String(id || '').trim()) return fail('아이디를 입력해 주세요');
    if (String(pw || '').length < 8) return fail('비밀번호는 8자 이상으로 정해 주세요');
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    return lockKey(id, pw, salt, ITER).then(function (k) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(ghKey()));
    }).then(function (ct) {
      var L = { v: 1, iter: ITER, salt: u8b64(salt), iv: u8b64(iv), ct: u8b64(new Uint8Array(ct)), updated: new Date().toISOString() };
      return ghRead(LOCK_FILE).then(function (f) { return ghWrite(LOCK_FILE, L, f.sha, 'admin: 로그인 비밀번호 설정'); });
    });
  }
  function ghUpload(file, name) {
    name = name || file.name || 'file';
    if (file.size > 25 * 1024 * 1024) return fail('25MB 이하 파일만 올릴 수 있습니다');
    var d = new Date(), ym = d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2);
    var ext = (name.match(/\.[A-Za-z0-9]{1,5}$/) || [''])[0].toLowerCase();
    var base = name.slice(0, name.length - ext.length).replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    var path = 'assets/uploads/' + ym + '/' + Date.now().toString(36) + (base ? '-' + base : '') + ext;
    return new Promise(function (ok, no) {
      var fr = new FileReader();
      fr.onload = function () { ok(String(fr.result).split(',')[1] || ''); };
      fr.onerror = function () { no(new Error('파일을 읽지 못했습니다')); };
      fr.readAsDataURL(file);
    }).then(function (b64) {
      return ghReq('PUT', '/contents/' + path, { message: 'upload: ' + name, branch: BR, content: b64 });
    }).then(function () {
      // url = 사이트 주소(배포 1~2분 뒤 열림). preview = 지금 이 화면에서 바로 보이는 임시 주소(저장할 때 지워짐)
      return { url: '/' + path, name: name, size: file.size, preview: URL.createObjectURL(file) };
    });
  }

  function req(method, path, body) {
    var h = { 'Content-Type': 'application/json' };
    if (token()) h.Authorization = 'Bearer ' + token();
    return fetch(BASE + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined }).then(function (r) {
      if (r.status === 401) { var e = new Error('로그인이 필요합니다'); e.auth = true; throw e; }
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.error || '서버 오류 (' + r.status + ')'); });
      return r.status === 204 ? null : r.json();
    });
  }

  // ---------- 목록형 데이터 (문의·실적·게시글) ----------
  function demo(col) {
    return {
      list: function (q) {
        return Promise.resolve(lsGet(col, []).filter(function (x) {
          return !q || Object.keys(q).every(function (k) { return x[k] === q[k]; });
        }));
      },
      create: function (d) {
        var a = lsGet(col, []);
        d = Object.assign({ id: newId(), created_at: new Date().toISOString() }, d);
        a.unshift(d); lsSet(col, a);
        return Promise.resolve(d);
      },
      update: function (id, d) {
        lsSet(col, lsGet(col, []).map(function (x) { return x.id === id ? Object.assign({}, x, d) : x; }));
        return Promise.resolve(null);
      },
      remove: function (id) {
        lsSet(col, lsGet(col, []).filter(function (x) { return x.id !== id; }));
        return Promise.resolve(null);
      }
    };
  }
  function rest(col) {
    return {
      list: function (q) { return req('GET', '/api/' + col + (q ? '?' + new URLSearchParams(q) : '')); },
      create: function (d) { return req('POST', '/api/' + col, d); },
      update: function (id, d) { return req('PATCH', '/api/' + col + '/' + encodeURIComponent(id), d); },
      remove: function (id) { return req('DELETE', '/api/' + col + '/' + encodeURIComponent(id)); }
    };
  }
  var mk = BASE ? rest : GH ? ghCol : demo;

  // ---------- 미리보기 모드 계정 (브라우저 저장, 보안용 아님. 서버가 붙으면 서버 계정 사용) ----------
  var DEMO_ID = 'test', DEMO_PW = 'test1234';
  function sha(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('dk:' + s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function accts() {
    var a = lsGet('accounts', null);
    if (a && a.length) return Promise.resolve(a);
    return sha(DEMO_PW).then(function (h) {
      a = [{ id: '1', login_id: DEMO_ID, name: '관리자', pw_hash: h, created_at: new Date().toISOString() }];
      lsSet('accounts', a); return a;
    });
  }
  function pub(x) { return { id: x.id, login_id: x.login_id, name: x.name, created_at: x.created_at, last_login: x.last_login }; }
  var demoAccounts = {
    list: function () { return accts().then(function (a) { return a.map(pub); }); },
    create: function (d) {
      return accts().then(function (a) {
        if (a.some(function (x) { return x.login_id === d.login_id; })) return fail('이미 있는 아이디입니다');
        return sha(d.pw).then(function (h) {
          var x = { id: newId(), login_id: d.login_id, name: d.name, pw_hash: h, created_at: new Date().toISOString() };
          a.push(x); lsSet('accounts', a); return pub(x);
        });
      });
    },
    update: function (id, d) {
      return accts().then(function (a) {
        return (d.pw ? sha(d.pw) : Promise.resolve('')).then(function (h) {
          lsSet('accounts', a.map(function (x) {
            if (x.id !== id) return x;
            x = Object.assign({}, x); if (d.name) x.name = d.name; if (h) x.pw_hash = h; return x;
          }));
          return null;
        });
      });
    },
    remove: function (id) {
      return accts().then(function (a) {
        if (a.length < 2) return fail('계정이 하나뿐이라 삭제할 수 없습니다');
        if (DK.me() && DK.me().id === id) return fail('로그인한 본인 계정은 삭제할 수 없습니다');
        lsSet('accounts', a.filter(function (x) { return x.id !== id; })); return null;
      });
    }
  };

  // ---------- 설정 (알림 메일 등) ----------
  var settings = BASE ? {
    get: function () { return req('GET', '/api/settings'); },
    save: function (d) { return req('PUT', '/api/settings', d); }
  } : {
    get: function () { return Promise.resolve(lsGet('settings', {})); },
    save: function (d) { lsSet('settings', Object.assign(lsGet('settings', {}), d)); return Promise.resolve(null); }
  };

  // ---------- SEO (페이지별 덮어쓰기) ----------
  var seo = BASE ? {
    list: function () { return req('GET', '/api/seo'); },
    save: function (page, d) { return req('PUT', '/api/seo/' + encodeURIComponent(page), d); },
    reset: function (page) { return req('DELETE', '/api/seo/' + encodeURIComponent(page)); }
  } : {
    list: function () { return Promise.resolve(lsGet('seo', [])); },
    save: function (page, d) {
      var a = lsGet('seo', []).filter(function (x) { return x.page !== page; });
      a.push(Object.assign({ page: page }, d)); lsSet('seo', a); return Promise.resolve(null);
    },
    reset: function (page) { lsSet('seo', lsGet('seo', []).filter(function (x) { return x.page !== page; })); return Promise.resolve(null); }
  };

  // ---------- 페이지 편집 내용 (data/pages.js — 사이트가 <script>로 바로 읽는 파일이라 JSON 앞에 변수 이름이 붙음) ----------
  var PAGES_FILE = 'data/pages.js', PAGES_HEAD = 'window.DK_PAGES=';
  function pagesBlank() { return { v: 1, p: {}, g: {} }; }
  function pagesParse(txt) {
    txt = String(txt || '').trim(); if (!txt) return pagesBlank();
    try { var d = JSON.parse(txt.replace(/^window\.DK_PAGES\s*=\s*/, '').replace(/;\s*$/, '')); d.p = d.p || {}; d.g = d.g || {}; return d; } catch (e) { return pagesBlank(); }
  }
  function ghPagesRead() {
    return fetch('https://api.github.com/repos/' + GH.repo + '/contents/' + PAGES_FILE + '?ref=' + BR, {
      cache: 'no-store', headers: { Authorization: 'Bearer ' + ghKey(), Accept: 'application/vnd.github+json' }
    }).then(function (r) {
      if (r.status === 404) return { sha: null, data: pagesBlank() };
      if (r.status === 401) { ghKeySet(''); var e = new Error('관리자 키가 맞지 않거나 만료되었습니다'); e.auth = true; throw e; }
      if (!r.ok) throw new Error('불러오기 실패 (' + r.status + ')');
      return r.json().then(function (j) { return { sha: j.sha, data: pagesParse(b64dec(j.content)) }; });
    });
  }
  function ghPagesSave(fn, msg) {
    function once() {
      return ghPagesRead().then(function (f) {
        var d = fn(f.data) || f.data, b = { message: msg || 'pages: 페이지 편집', branch: BR, content: b64enc(PAGES_HEAD + JSON.stringify(d) + ';\n') };
        if (f.sha) b.sha = f.sha;
        return ghReq('PUT', '/contents/' + PAGES_FILE, b).then(function () { return d; });
      });
    }
    return once().catch(function (e) { if (e.status === 409 || e.status === 422) return once(); throw e; });
  }
  var pages = GH ? {
    get: function () { return ghKey() ? ghPagesRead().then(function (f) { return f.data; }) : fail('관리자 로그인이 필요합니다'); },
    save: function (fn, msg) { return ghKey() ? ghPagesSave(fn, msg) : fail('관리자 로그인이 필요합니다'); }
  } : { // 미리보기 모드: 이 브라우저에만 저장
    get: function () { var d = lsGet('pages', null) || pagesBlank(); d.p = d.p || {}; d.g = d.g || {}; return Promise.resolve(d); },
    save: function (fn) { var d = lsGet('pages', null) || pagesBlank(); d.p = d.p || {}; d.g = d.g || {}; d = fn(d) || d; lsSet('pages', d); return Promise.resolve(d); }
  };

  window.DK = {
    pages: pages,
    demo: !BASE && !GH,
    gh: !!GH,
    setLogin: function (id, pw) { return GH ? lockSet(id, pw) : fail('서버 모드에서는 계정 메뉴를 쓰세요'); },
    inquiries: BASE ? rest('inquiries') : demo('inquiries'), // 문의는 공개 저장소에 두지 않음
    perf: mk('perf'),
    posts: mk('posts'),
    accounts: BASE ? rest('accounts') : GH ? { list: function () { return Promise.resolve([]); }, create: function () { return fail('관리자 키 방식에서는 계정을 따로 만들지 않습니다'); }, update: function () { return fail('관리자 키 방식에서는 계정을 따로 만들지 않습니다'); }, remove: function () { return fail('관리자 키 방식에서는 계정을 따로 만들지 않습니다'); } } : demoAccounts,
    settings: settings,
    seo: GH ? ghSeo : seo,
    login: function (id, pw) {
      if (GH) { // 비밀번호 칸 = 관리자 키(GitHub 토큰). 이 저장소에 쓰기 권한이 있는지 확인
        var k = String(pw || '').trim();
        var viaPw = !/^(github_pat_|ghp_)/.test(k); // 관리자 키가 아니면 아이디·비밀번호로 보고 암호를 풂
        return (viaPw ? lockOpen(id, pw) : Promise.resolve(k)).then(function (key) { k = key; return ghReq('GET', '', null, k); }).then(function (j) {
          if (!j || !j.permissions || !j.permissions.push) { var e = new Error('이 관리자 키에는 쓰기 권한이 없습니다'); throw e; }
          ghKeySet(k);
        });
      }
      if (BASE) {
        return req('POST', '/api/login', { id: id, pw: pw }).then(function (r) {
          ssSet('dk_token', r.token); ssSet('dk_me', JSON.stringify(r.user || { login_id: id, name: id }));
        });
      }
      return accts().then(function (a) {
        return sha(pw).then(function (h) {
          var x = a.filter(function (u) { return u.login_id === id && u.pw_hash === h; })[0];
          if (!x) { var e = new Error('아이디 또는 비밀번호가 맞지 않습니다'); e.auth = true; throw e; }
          x.last_login = new Date().toISOString(); lsSet('accounts', a);
          ssSet('dk_token', 'demo:' + x.id); ssSet('dk_me', JSON.stringify(pub(x)));
        });
      });
    },
    logout: function () {
      if (GH) { ghKeySet(''); return; }
      if (BASE && token()) req('POST', '/api/logout').catch(function () {});
      ssSet('dk_token', null); ssSet('dk_me', null);
    },
    loggedIn: function () { return GH ? !!ghKey() : !!token(); },
    me: function () { if (GH) return ghKey() ? { name: '관리자' } : null; try { return JSON.parse(ssGet('dk_me')) || null; } catch (e) { return null; } },
    esc: function (s) {
      return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
    },
    // 파일 업로드 → { url, name, size }. 서버: POST /api/upload, 미리보기: data URL(브라우저 저장 한도 약 5MB)
    upload: function (file, name) {
      if (GH) return ghUpload(file, name);
      name = name || file.name || 'file';
      if (BASE) {
        var fd = new FormData(); fd.append('file', file, name);
        return fetch(BASE + '/api/upload', { method: 'POST', headers: token() ? { Authorization: 'Bearer ' + token() } : {}, body: fd }).then(function (r) {
          if (r.status === 401) { var e = new Error('로그인이 필요합니다'); e.auth = true; throw e; }
          if (!r.ok) throw new Error('업로드 실패 (' + r.status + ')');
          return r.json();
        }).then(function (j) { return { url: j.url, name: name, size: file.size }; });
      }
      if (file.size > 1.5 * 1024 * 1024) return fail('미리보기 모드에서는 1.5MB 이하 파일만 올릴 수 있습니다 (서버 연결 후 제한 없음)');
      return new Promise(function (ok, no) {
        var fr = new FileReader();
        fr.onload = function () { ok({ url: fr.result, name: name, size: file.size }); };
        fr.onerror = function () { no(new Error('파일을 읽지 못했습니다')); };
        fr.readAsDataURL(file);
      });
    },
    // 게시글 본문 HTML 정리: 허용한 태그·속성만 남김 (붙여넣기·화면 표시 공용)
    clean: function (html) {
      if (!/[<>]/.test(html || '')) return DK.esc(html).replace(/\n/g, '<br>'); // 예전 일반 텍스트 글
      var OK = { P: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1, A: 1, IMG: 1, FIGURE: 1, FIGCAPTION: 1, HR: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1, DIV: 1, SPAN: 1 };
      var ATTR = { A: ['href'], IMG: ['src', 'alt'], TD: ['colspan', 'rowspan'], TH: ['colspan', 'rowspan'] };
      var doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
      (function walk(el) {
        Array.prototype.slice.call(el.childNodes).forEach(function (n) {
          if (n.nodeType === 3) return;
          if (n.nodeType !== 1 || /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|META|LINK|TITLE|HEAD)$/.test(n.tagName)) { n.remove(); return; }
          walk(n);
          if (!OK[n.tagName]) { while (n.firstChild) n.parentNode.insertBefore(n.firstChild, n); n.remove(); return; }
          var keep = ATTR[n.tagName] || [];
          Array.prototype.slice.call(n.attributes).forEach(function (a) { if (keep.indexOf(a.name) < 0) n.removeAttribute(a.name); });
          var u = n.getAttribute('href') || n.getAttribute('src');
          if (u && !/^(https?:|mailto:|tel:|data:image\/|\/|\.\.?\/|#)/i.test(u.trim())) { n.removeAttribute('href'); n.removeAttribute('src'); }
          if (n.tagName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener'); }
        });
      })(doc.body.firstChild);
      return doc.body.firstChild.innerHTML;
    }
  };
})();
