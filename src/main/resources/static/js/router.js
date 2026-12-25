/* ============================================================
   统一 Hash 路由模块（全站唯一路由机制）
   职责：路由表解析 / 参数 / 渲染调度 / 离开清理（代际令牌）/
         权限守卫 / 前进后退 / 标题 / 导航激活 / 滚动处理 / 404
   后台为独立页面 /admin、/admin-login，不经此路由拦截。
   ============================================================ */
(function (global) {
  'use strict';

  var routes = [];          // {pattern:'spot/:id', title, auth, handler}
  var generation = 0;       // 每次路由切换递增，旧异步回调据此失效
  var cleanups = [];        // 当前页注册的清理函数（定时器/Observer/监听）
  var current = null;       // {hash, path, seg, params}
  var scrollMemory = {};    // hash -> scrollY（前进/后退恢复）
  var pendingScroll = 'top';// 'top' | 'restore' | 'keep'
  var started = false;

  function parse(hash) {
    var h = hash || '#/';
    if (h === '#' || h === '') h = '#/';
    var body = h.replace(/^#\/?/, '');
    var q = body.indexOf('?');
    var path = q >= 0 ? body.slice(0, q) : body;
    var params = new URLSearchParams(q >= 0 ? body.slice(q + 1) : '');
    var seg = path.split('/').filter(Boolean).map(function (s) {
      try { return decodeURIComponent(s); } catch (e) { return s; }
    });
    return { hash: h, path: seg.join('/'), seg: seg, params: params };
  }

  function match(seg) {
    for (var i = 0; i < routes.length; i++) {
      var parts = routes[i].pattern.split('/').filter(Boolean);
      if (parts.length !== seg.length) continue;
      var args = {}, ok = true;
      for (var j = 0; j < parts.length; j++) {
        if (parts[j].charAt(0) === ':') args[parts[j].slice(1)] = seg[j];
        else if (parts[j] !== seg[j]) { ok = false; break; }
      }
      if (ok) return { route: routes[i], args: args };
    }
    return null;
  }

  var Router = {
    /** 注册路由：pattern 如 ''（首页）、'explore'、'spot/:id'；opts {title, auth:'user'|'admin'} */
    add: function (pattern, handler, opts) {
      opts = opts || {};
      routes.push({ pattern: pattern, handler: handler, title: opts.title || '', auth: opts.auth || '' });
      return Router;
    },
    current: function () { return current; },
    generation: function () { return generation; },
    /** 异步回调守卫：await 后先问一句还是不是当前页 */
    isCurrent: function (gen) { return gen === generation; },
    /** 当前页登记清理函数，离开时统一执行 */
    onLeave: function (fn) { if (typeof fn === 'function') cleanups.push(fn); },
    /** 程序化导航；同路由重复访问也会重新渲染（首页则回顶部） */
    navigate: function (hash, opts) {
      opts = opts || {};
      if (location.hash === hash) {
        if (opts.rerender === false) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
        pendingScroll = 'top';
        dispatch();
      } else {
        pendingScroll = opts.scroll || 'top';
        location.hash = hash;
      }
    },
    start: function () {
      if (started) return;
      started = true;
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

      /* 统一拦截站内 hash 链接：保证同路由点击有行为、跨页回顶部；
         独立页面（/admin、/login.html 等）不拦截，正常整页跳转。 */
      document.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('a[href^="#/"]') : null;
        if (!a) return;
        var hash = a.getAttribute('href');
        e.preventDefault();
        if (hash === (location.hash || '#/')) {
          /* 已在该页：回顶部（首页点首页 = 回 Hero 首屏） */
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        pendingScroll = 'top';
        location.hash = hash;
      });

      window.addEventListener('hashchange', function () {
        /* 非链接点击触发（前进/后退/手输）时恢复该页滚动位置 */
        if (pendingScroll !== 'top') pendingScroll = 'restore';
        dispatch();
        pendingScroll = 'restore';
      });
      dispatch();
      pendingScroll = 'restore';
    }
  };

  function dispatch() {
    /* 离开旧页：保存滚动、执行清理、作废旧异步 */
    if (current) scrollMemory[current.hash] = window.scrollY;
    generation++;
    var fns = cleanups; cleanups = [];
    fns.forEach(function (fn) { try { fn(); } catch (e) { /* 清理失败不阻断导航 */ } });
    document.body.classList.remove('no-scroll');
    document.querySelectorAll('.user-menu,.sheet-mask,.sheet').forEach(function (el) { el.remove(); });

    var parsed = parse(location.hash);
    current = parsed;
    document.body.dataset.page = (parsed.seg && parsed.seg[0]) || 'home';
    var m = match(parsed.seg);

    if (!m) {
      document.title = '页面不存在 · 颍上风华';
      if (Router.notFound) Router.notFound(parsed);
      applyScroll(parsed);
      return;
    }
    /* 权限守卫（前端体验层；真实权限由后端 API 校验） */
    if (m.route.auth === 'user' && global.Api && !Api.isLoggedIn()) {
      location.href = '/login.html?next=' + encodeURIComponent(parsed.hash);
      return;
    }
    if (m.route.auth === 'admin' && global.Api && !Api.isAdmin()) {
      location.href = '/admin-login';
      return;
    }
    document.title = (m.route.title ? m.route.title + ' · ' : '') + '颍上风华 · 阜阳文旅';
    try {
      m.route.handler(m.args, parsed.params, generation);
    } catch (err) {
      if (Router.onError) Router.onError(err, parsed);
      else throw err;
    }
    applyScroll(parsed);
  }

  function applyScroll(parsed) {
    if (pendingScroll === 'keep') return;
    if (pendingScroll === 'restore' && scrollMemory[parsed.hash] != null) {
      window.scrollTo({ top: scrollMemory[parsed.hash], behavior: 'instant' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  global.Router = Router;
})(window);
