/* ============================================================
   颍上风华 · 游客端 SPA
   首页 / 探索 / 详情 / 路线 / 文化 / 个人中心（hash 路由）
   ============================================================ */
(function () {
  'use strict';
  var esc = UI.esc, icon = UI.icon;
  var app = document.getElementById('app');
  var state = { spots: [], favIds: new Set(), likeIds: new Set(), heroTimer: null, revealObs: null };

  /* ---------- 工具 ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function go(hash) { Router.navigate(hash); }
  function spotById(id) { return state.spots.find(function (s) { return s.id === Number(id); }); }
  function ratingText(s) { return s.ratingCount > 0 ? Number(s.averageRating).toFixed(1) : '暂无评分'; }
  function cDate(c) { return esc(String((c && c.createdAt) || '').slice(0, 10)); }
  /* 评论点赞按钮（真接口切换，详情/回复/评价卡共用） */
  function commentLikeBtn(c) {
    return '<button type="button" class="c-like' + (c.likedByMe ? ' on' : '') +
      '" data-comment-like="' + c.commentId + '" aria-pressed="' + (c.likedByMe ? 'true' : 'false') +
      '" aria-label="点赞这条评价">' + icon('heart', 'sm') +
      '<span data-like-n>' + (c.likeCount || 0) + '</span></button>';
  }
  function bindCommentLikes(root) {
    $all('[data-comment-like]', root).forEach(function (b) {
      if (b.dataset.bound) return; b.dataset.bound = '1';
      b.onclick = function (e) {
        e.stopPropagation();
        if (!requireLogin()) return;
        if (b.disabled) return; b.disabled = true;
        Api.likeComment(b.getAttribute('data-comment-like')).then(function (r) {
          var liked = !!(r && r.liked);
          b.classList.toggle('on', liked);
          b.setAttribute('aria-pressed', liked ? 'true' : 'false');
          var n = b.querySelector('[data-like-n]');
          if (n && r && r.likeCount != null) n.textContent = r.likeCount;
        }).catch(function (err) { UI.toast(err.message, true); })
          .then(function () { b.disabled = false; });
      };
    });
    $all('[data-cimg]', root).forEach(function (b) {
      if (b.dataset.bound) return; b.dataset.bound = '1';
      b.onclick = function (e) { e.stopPropagation(); openLightbox([b.getAttribute('data-cimg')], 0); };
    });
  }
  function requireLogin(next) {
    if (Api.isLoggedIn()) return true;
    UI.toast('请先登录', true);
    location.href = '/login.html?next=' + encodeURIComponent(next || location.hash || '#/');
    return false;
  }
  function observeReveals() {
    if (window.FX) FX.mount(document);
  }

  /* 文化/美食横滚：自动无缝慢滚 + 手动拖动/滑动，悬停/触摸暂停，松手恢复 */
  function initMarquees(scope) {
    var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    $all('.hscroll', scope || document).forEach(function (el) {
      if (el.dataset.marquee || el.children.length < 2) return;
      el.dataset.marquee = '1';
      el.classList.add('marquee');
      var originals = Array.prototype.slice.call(el.children);
      originals.forEach(function (card) {
        var clone = card.cloneNode(true);
        clone.classList.remove('reveal'); clone.classList.add('in');
        clone.setAttribute('aria-hidden', 'true');
        clone.dataset.clone = '1';
        el.appendChild(clone);
      });
      var half = 0;
      function measure() {
        var first = el.children[0], cloneFirst = el.children[originals.length];
        half = cloneFirst && first ? cloneFirst.offsetLeft - first.offsetLeft : el.scrollWidth / 2;
      }
      measure();
      var paused = false, resumeAt = 0, raf = 0, last = performance.now(), pos = 0, inView = true;
      var speed = (window.innerWidth < 640 ? 36 : 48); /* px/s 慢速，肉眼可见 */
      if ('IntersectionObserver' in window) {
        var mio = new IntersectionObserver(function (es) { inView = es[0].isIntersecting; last = performance.now(); }, { rootMargin: '80px' });
        mio.observe(el);
        Router.onLeave(function () { mio.disconnect(); });
      }
      var ioCheckAt = 0;
      function loop(now) {
        raf = requestAnimationFrame(loop);
        var dt = Math.min(250, now - last); last = now;
        /* IO 自愈：回调丢失/初始误判时按实际位置纠正，避免行进视口却永不滚动 */
        if (!inView && now - ioCheckAt > 500) {
          ioCheckAt = now;
          var r = el.getBoundingClientRect();
          if (r.bottom > -80 && r.top < window.innerHeight + 80) inView = true;
        }
        if (paused || dragging) pos = el.scrollLeft; /* 原生滑动/拖动期间同步位移，松手不跳 */
        if (reduced || paused || document.hidden || now < resumeAt || !half || !inView) return;
        if (!el.isConnected) return;
        /* 浮点位移自维护，避免 scrollLeft 小数累加被取整吞掉导致不动 */
        pos += speed * dt / 1000;
        if (pos >= half) pos -= half;
        el.scrollLeft = pos;
      }
      if (!reduced) raf = requestAnimationFrame(loop);
      function hold(ms) { resumeAt = performance.now() + (ms || 900); }
      var focusTimer = 0;
      el.addEventListener('focusin', function () {
        paused = true; clearTimeout(focusTimer);
        focusTimer = setTimeout(function () { paused = false; }, 3000); /* 焦点暂停兜底恢复 */
      });
      el.addEventListener('focusout', function () { paused = false; clearTimeout(focusTimer); hold(350); });
      el.addEventListener('touchstart', function () { paused = true; }, { passive: true });
      function touchDone() { paused = false; pos = el.scrollLeft; hold(900); }
      el.addEventListener('touchend', touchDone, { passive: true });
      el.addEventListener('touchcancel', touchDone, { passive: true }); /* 滚动手势取消不再永久暂停 */
      el.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) hold(900); /* 仅横向滚轮暂停，竖向翻页不误伤 */
      }, { passive: true });
      /* 鼠标拖动（触摸走原生滑动） */
      var dragging = false, startX = 0, startScroll = 0, moved = 0;
      el.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse') return;
        dragging = true; moved = 0; startX = e.clientX; startScroll = el.scrollLeft;
        paused = true; el.classList.add('dragging');
      });
      window.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var dx = e.clientX - startX;
        if (Math.abs(dx) > moved) moved = Math.abs(dx);
        el.scrollLeft = startScroll - dx;
        if (half && el.scrollLeft >= half) { el.scrollLeft -= half; startScroll -= half; }
        if (half && el.scrollLeft < 0) { el.scrollLeft += half; startScroll += half; }
      }, { passive: true });
      function dragDone() {
        if (!dragging) return;
        dragging = false; paused = false; pos = el.scrollLeft; el.classList.remove('dragging'); hold(900);
      }
      window.addEventListener('pointerup', dragDone);
      window.addEventListener('pointercancel', dragDone);
      /* 拖动后抑制误点；克隆卡片点击进详情 */
      el.addEventListener('click', function (e) {
        if (moved > 6) { e.preventDefault(); e.stopPropagation(); moved = 0; return; }
        var card = e.target.closest ? e.target.closest('[data-article]') : null;
        if (card && card.dataset.clone) go('#/article/' + card.getAttribute('data-article'));
      }, true);
      window.addEventListener('resize', measure);
      Router.onLeave(function () {
        if (raf) cancelAnimationFrame(raf);
        window.removeEventListener('resize', measure);
      });
    });
  }
  /* 页脚二维码懒挂载（进入视口才调 /api/network-info） */
  function mountFooterQr() {
    var el = document.querySelector('[data-footer-qr]');
    if (!el || el.__mounted) return;
    el.__mounted = true;
    function go() { UI.mountQr(el, '/'); }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); go(); }
      }, { rootMargin: '240px' });
      io.observe(el);
      Router.onLeave(function () { io.disconnect(); });
    } else go();
  }
  function loadUserSets() {
    if (!Api.isLoggedIn()) { state.favIds = new Set(); state.likeIds = new Set(); return Promise.resolve(); }
    return Promise.all([
      Api.favorites().catch(function () { return { items: [] }; }),
      Api.likes().catch(function () { return { items: [] }; })
    ]).then(function (r) {
      state.favIds = new Set((r[0].items || []).map(function (s) { return s.id; }));
      state.likeIds = new Set((r[1].items || []).map(function (s) { return s.id; }));
    });
  }
  function loadSpots() {
    return Api.spots({ page: 1, size: 100 }).then(function (r) { state.spots = r.items || []; return state.spots; });
  }

  /* ---------- 导航 ---------- */
  function navHtml(active, solid) {
    var u = Api.user();
    var links = [['#/', '首页', 'home'], ['#/explore', '探索景点', 'explore'], ['#/routes', '旅行攻略', 'routes'],
      ['#/culture', '阜阳文化', 'culture'], ['#/reviews', '游客评价', 'reviews']];
    return '<header class="nav glass' + (solid ? ' solid' : '') + '" id="topnav">' +
      '<a href="#/" aria-label="颍上风华首页">' + UI.logo() + '</a>' +
      '<nav class="links">' + links.map(function (l) {
        return '<a href="' + l[0] + '" class="' + (active === l[2] ? 'on' : '') + '">' + l[1] + '</a>';
      }).join('') + '</nav>' +
      '<div class="acts">' +
      '<button class="cmdk-btn" id="nav-cmdk" aria-label="快速搜索（Ctrl+K）" data-guide="search">' +
      icon('search', 'sm') + '<span class="cmdk-label">搜索</span><kbd>Ctrl K</kbd></button>' +
      '<button class="icon-btn magnetic" id="nav-theme" data-theme-toggle aria-label="深色模式"></button>' +
      '<a class="fav-link" href="#/profile/favorites" aria-label="我的收藏" data-guide="fav">' + icon('bookmark', 'sm') + '<span>我的收藏</span></a>' +
      (u
        ? '<button type="button" class="nav-user" id="nav-avatar" aria-haspopup="menu" aria-expanded="false" title="' + esc(u.nickname || u.username) + '">' +
          UI.avatar(u.nickname || u.username, u.avatar) +
          '<span class="nu-name">' + esc(u.nickname || u.username) + '</span>' + icon('chevD', 'sm') + '</button>'
        : '<a class="btn btn-white login-btn magnetic" href="/login.html" data-guide="login">' + icon('user', 'sm') + '登录</a>') +
      '</div></header>' +
      '<nav class="tabbar glass-light" aria-label="移动端导航">' +
      [['#/', 'home', '首页', 'home'], ['#/explore', 'compass', '探索', 'explore'],
       ['#/profile/favorites', 'bookmark', '收藏', 'fav'], ['#/profile', 'user', '我的', 'profile']].map(function (t) {
        return '<a href="' + t[0] + '" class="' + (active === t[3] ? 'on' : '') + '">' + icon(t[1]) + t[2] + '</a>';
      }).join('') + '</nav>';
  }
  function closeUserMenu() {
    var m = document.querySelector('.user-menu');
    if (m) m.remove();
    var av = $('#nav-avatar');
    if (av) av.setAttribute('aria-expanded', 'false');
  }
  function bindNav(solidAlways) {
    var nav = $('#topnav');
    function onScroll() {
      if (!nav || !document.body.contains(nav)) return;
      if (solidAlways || window.scrollY > window.innerHeight * .72) nav.classList.add('solid');
      else nav.classList.remove('solid');
      var bt = document.getElementById('back-top');
      if (bt) bt.classList.toggle('show', window.scrollY > 600);
    }
    var scrollRaf = 0;
    function onScrollRaf() {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(function () { scrollRaf = 0; onScroll(); });
    }
    window.addEventListener('scroll', onScrollRaf, { passive: true });
    onScroll();
    Router.onLeave(function () {
      window.removeEventListener('scroll', onScrollRaf);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      closeUserMenu();
    });
    var sb = $('#nav-cmdk');
    if (sb) sb.onclick = function () {
      if (window.FX) FX.openCmdk(function () {
        return loadSpots().then(function () { return { spots: state.spots }; });
      });
    };
    var tb = $('#nav-theme');
    if (tb && window.FX) { FX.applyTheme(); tb.onclick = function () { FX.toggleTheme(); }; }
    mountFooterQr();
    if (window.FX) FX.mount(document);
    var av = $('#nav-avatar');
    if (av) av.onclick = function (e) {
      e.stopPropagation();
      if (document.querySelector('.user-menu')) { closeUserMenu(); return; }
      var u = Api.user(); if (!u) return;
      var menu = document.createElement('div');
      menu.className = 'user-menu material-thick';
      menu.setAttribute('role', 'menu');
      menu.innerHTML =
        '<div class="um-head">' + UI.avatar(u.nickname || u.username, u.avatar, 48) +
        '<div style="min-width:0"><b>' + esc(u.nickname || u.username) + '</b>' +
        '<div class="um-sub">' + esc(u.username) + ' · ' + (u.role === 'admin' ? '管理员' : '旅行者') + '</div></div></div>' +
        '<a role="menuitem" href="#/profile">' + icon('user', 'sm') + '个人中心</a>' +
        '<a role="menuitem" href="#/favorites">' + icon('bookmark', 'sm') + '我的收藏</a>' +
        '<a role="menuitem" href="#/likes">' + icon('heart', 'sm') + '我的点赞</a>' +
        '<a role="menuitem" href="#/my-reviews">' + icon('message', 'sm') + '我的评价</a>' +
        '<a role="menuitem" href="#/history">' + icon('clock', 'sm') + '浏览足迹</a>' +
        '<a role="menuitem" href="#/plans">' + icon('route', 'sm') + '旅行计划</a>' +
        '<div class="um-sep"></div>' +
        '<a role="menuitem" href="#/settings">' + icon('settings', 'sm') + '账号设置</a>' +
        (u.role === 'admin' ? '<a role="menuitem" href="/admin" data-guide="admin">' + icon('grid', 'sm') + '进入管理后台</a>' : '') +
        '<div class="um-sep"></div>' +
        '<button type="button" role="menuitem" id="um-logout">' + icon('logout', 'sm') + '退出登录</button>';
      document.body.appendChild(menu);
      var r = av.getBoundingClientRect();
      if (window.innerWidth <= 640) {
        menu.classList.add('sheet-menu');
      } else {
        menu.style.top = (r.bottom + 12) + 'px';
        menu.style.right = Math.max(12, window.innerWidth - r.right) + 'px';
      }
      av.setAttribute('aria-expanded', 'true');
      var first = menu.querySelector('a,button'); if (first) first.focus();
      menu.querySelector('#um-logout').onclick = function () {
        closeUserMenu();
        Api.logout().then(function () {
          state.favIds = new Set(); state.likeIds = new Set();
          UI.toast('已退出登录');
          if ((location.hash || '').indexOf('#/profile') === 0) go('#/');
          else Router.navigate(location.hash || '#/');
        });
      };
      function onDoc(ev) {
        if (!menu.contains(ev.target) && !av.contains(ev.target)) cleanup();
      }
      function onKey(ev) {
        if (ev.key === 'Escape') { cleanup(); av.focus(); }
      }
      function cleanup() {
        closeUserMenu();
        document.removeEventListener('click', onDoc, true);
        document.removeEventListener('keydown', onKey);
      }
      document.addEventListener('click', onDoc, true);
      document.addEventListener('keydown', onKey);
      Router.onLeave(cleanup);
    };
  }
  function footerHtml() {
    return '<footer class="site">' +
      '<svg class="footer-deco" viewBox="0 0 1440 150" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
      '<path d="M0 52c120-30 240 30 360 0s240 30 360 0 240 30 360 0 240 30 360 0"/>' +
      '<path d="M0 92c120-30 240 30 360 0s240 30 360 0 240 30 360 0 240 30 360 0"/>' +
      '<path d="M0 130c120-26 240 26 360 0s240 26 360 0 240 26 360 0 240 26 360 0"/></svg>' +
      '<div class="wrap" style="position:relative;z-index:1"><div class="footer-grid">' +
      '<div><a href="#/">' + UI.logo() + '</a>' +
      '<p style="font-size:14.5px;margin-top:18px;max-width:320px;line-height:1.8">沿着颍河出发，在湖光、古塔与老街之间，寻找属于你的慢旅行。</p>' +
      '<button class="qr-copy magnetic" data-back-top style="margin-top:20px">' + icon('arrowUp', 'sm') + '回到顶部</button></div>' +
      '<div><h4>探索阜阳</h4><a href="#/explore">全部景点</a><a href="#/routes">旅行攻略</a><a href="#/culture">文化专题</a><a href="#/food">特色美食</a><a href="#/reviews">游客评价</a></div>' +
      '<div><h4>我的旅行</h4><a href="#/profile">个人中心</a><a href="#/profile/favorites">我的收藏</a><a href="#/profile/plans">旅行计划</a><a href="/login.html">登录 / 注册</a><a href="/admin">管理后台</a></div>' +
      '<div><h4>手机访问</h4><div class="footer-qr" data-footer-qr>' +
      '<div class="qr-box" data-qr-box><span style="color:var(--muted);font-size:12px;text-align:center">局域网二维码</span></div>' +
      '<div style="min-width:0"><div class="qr-url" data-qr-url>正在获取局域网地址…</div>' +
      '<div class="qr-hint" data-qr-hint>手机与电脑连接同一 WiFi 后扫码打开。</div>' +
      '<button type="button" class="qr-copy" data-qr-copy>' + icon('link', 'sm') + '复制地址</button></div></div></div>' +
      '</div><div class="footer-bottom"><span>© 2025 颍上风华 · 阜阳文旅</span><span>安徽 · 阜阳 · EXPLORE FUYANG</span></div>' +
      '</div></footer>';
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-back-top]')) {
      if (window.FX) FX.scrollTopSmooth();
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  /* ---------- 景点卡片 ---------- */
  function favBtn(s) {
    var on = state.favIds.has(s.id);
    return '<button class="fav-btn' + (on ? ' on' : '') + '" data-fav="' + s.id + '" aria-label="收藏' + esc(s.name) + '">' + icon('bookmark') + '</button>';
  }
  function spotCard(s) {
    return '<article class="spot-card reveal" data-spot="' + s.id + '">' +
      '<div class="sc-img"><img src="' + esc(UI.spotImg(s)) + '" alt="' + esc(s.name) + '" loading="lazy">' +
      '<span class="tag glass-tag sc-tag">' + esc(s.type) + '</span>' + favBtn(s) +
      (window.FYAudio ? FYAudio.quickHtml(s) : '') + '</div>' +
      '<div class="sc-body"><div class="sc-row"><h3>' + esc(s.name) + '</h3>' +
      '<span class="sc-rate">' + (s.ratingCount > 0
        ? '<svg viewBox="0 0 24 24"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1Z"/></svg>' + ratingText(s)
        : '<span style="color:var(--muted);font-weight:500">暂无评分</span>') + '</span></div>' +
      '<div class="sc-loc">' + icon('pin', 'sm') + esc(UI.regionOf(s)) + ' · ' + esc(s.type) + '</div>' +
      '<div class="sc-desc">' + esc(s.description || '') + '</div>' +
      '<div class="sc-foot"><b>' + esc(UI.ticketLabel(s)) + '</b>' +
      '<span>' + icon('heart') + (s.likeCount || 0) + '</span>' +
      '<span>' + icon('message') + (s.ratingCount || 0) + '</span>' +
      '<span>' + icon('eye') + (s.viewCount || 0) + '</span></div></div></article>';
  }
  function bindCards(root) {
    bindCommentLikes(root);
    $all('[data-spot]', root).forEach(function (el) {
      if (el.dataset.spotBound) return; el.dataset.spotBound = '1';
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-fav],[data-listen]')) return;
        var hash = '#/spot/' + el.getAttribute('data-spot');
        if (window.FX && el.querySelector('img')) FX.flipToDetail(el, hash);
        else go(hash);
      });
    });
    $all('[data-del-comment]', root).forEach(function (btn) {
      if (btn.dataset.bound) return; btn.dataset.bound = '1';
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        UI.confirmBox('删除这条评价？', '删除后不可恢复。', '删除', true).then(function (ok) {
          if (ok) Api.deleteComment(btn.getAttribute('data-del-comment'))
            .then(function () { UI.toast('评价已删除'); Router.navigate(location.hash); })
            .catch(function (err) { UI.toast(err.message, true); });
        });
      });
    });
    if (window.FYAudio) FYAudio.bindQuick(root);
    $all('[data-fav]', root).forEach(function (btn) {
      if (btn.dataset.bound) return; btn.dataset.bound = '1';
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleFav(Number(btn.getAttribute('data-fav')), btn);
      });
    });
  }
  function toggleFav(id, btn) {
    if (!requireLogin()) return Promise.resolve(null);
    var on = state.favIds.has(id);
    var p = on ? Api.unfavorite(id) : Api.favorite(id);
    return p.then(function (r) {
      if (on) { state.favIds.delete(id); UI.toast('已取消收藏'); }
      else { state.favIds.add(id); UI.toast('已加入我的收藏'); }
      $all('[data-fav="' + id + '"]').forEach(function (b) { b.classList.toggle('on', !on); });
      var s = spotById(id);
      if (s) {
        s.favoriteCount = (r && r.item && r.item.favoriteCount != null)
          ? r.item.favoriteCount
          : Math.max(0, (s.favoriteCount || 0) + (on ? -1 : 1));
        $all('[data-fav-n="' + id + '"]').forEach(function (n) { n.textContent = s.favoriteCount; });
      }
      return !on;
    }).catch(function (err) { UI.toast(err.message, true); return null; });
  }
  function toggleLike(id, btn, countEl) {
    if (!requireLogin()) return;
    var on = state.likeIds.has(id);
    (on ? Api.unlike(id) : Api.like(id)).then(function (r) {
      if (on) state.likeIds.delete(id); else state.likeIds.add(id);
      if (btn) btn.classList.toggle('on', !on);
      var s = spotById(id);
      if (r.item && s) { s.likeCount = r.item.likeCount; }
      else if (s) s.likeCount = Math.max(0, (s.likeCount || 0) + (on ? -1 : 1));
      if (countEl && s) countEl.textContent = s.likeCount;
    }).catch(function (err) { UI.toast(err.message, true); });
  }

  /* ============================================================
     首页
     ============================================================ */
  function viewHome() {
    var slides = MockData.heroSlides;
    var dp = window.FX ? FX.daypart() : { key: 'day', tag: '安徽 · 阜阳', title: '湖光塔影里，<br>慢看一座城。', sub: '沿着颍河出发，在湖光、古塔与老街之间，寻找属于你的慢旅行。' };
    app.innerHTML = navHtml('home', false) +
      '<section class="hero" data-daypart="' + dp.key + '"><div class="hero-slides">' +
      slides.map(function (sl, i) {
        return '<img src="' + sl.img + '" alt="阜阳旅行摄影" class="' + (i === 0 ? 'on' : '') + '"' + (i > 0 ? ' loading="lazy"' : '') + '>';
      }).join('') + '</div><div class="hero-shade"></div><div class="hero-tint"></div><div class="hero-glow"></div>' +
      '<div class="tower-wrap" id="tower-wrap" aria-label="文峰塔点云，可拖动旋转"></div>' +
      '<div class="hero-inner"><div class="hero-anim">' +
      '<span class="hero-tag material-ultra-thin">' + icon('pin', 'sm') + esc(dp.tag) + '</span>' +
      '<h1>' + dp.title + '</h1>' +
      '<div class="en">DISCOVER FUYANG, AT YOUR OWN PACE.</div>' +
      '<p class="sub">' + esc(dp.sub) + '</p>' +
      '<div class="hero-cta"><button class="btn btn-white magnetic" id="cta-explore">开始探索 ' + icon('arrowUR', 'sm') + '</button>' +
      '<button class="btn btn-glass magnetic" id="cta-gallery">' + icon('play', 'sm') + '浏览风景</button></div>' +
      '</div></div>' +
      '<div class="hero-card material-thin" id="hero-card"></div>' +
      '<div class="hero-ctrl"><div class="idx"><b id="hero-idx">01</b><div class="track"><i id="hero-track"></i></div><span>0' + slides.length + '</span></div>' +
      '<div class="scroll-hint">SCROLL TO EXPLORE</div>' +
      '<div class="arrows"><button class="material-thin magnetic" id="hero-prev" aria-label="上一张">' + icon('chevL') + '</button>' +
      '<button class="material-thin magnetic" id="hero-pause" aria-label="暂停轮播">' + icon('pause') + '</button>' +
      '<button class="material-thin magnetic" id="hero-next" aria-label="下一张">' + icon('chevR') + '</button></div></div>' +
      '<div class="hero-weather" id="hero-weather"></div>' +
      '<div class="hero-place" id="hero-place">' + icon('pin', 'sm') + '<span>当前摄影地点</span><b>' + esc(slides[0].place || '') + '</b></div>' +
      '<span class="concept-note" id="concept-note" style="display:none">图片为概念示意</span>' +
      '</section>' +
      '<div class="wrap search-wrap" id="search-anchor"></div>' +
      '<main id="home-main"><div class="wrap" style="padding:70px 0"><div class="skel" style="height:320px"></div></div></main>' +
      footerHtml();
    bindNav(false);
    if (window.Tower) Tower.mount($('#tower-wrap'), { density: 0.68, opacity: 0.86 });
    if (window.FX) {
      FX.bindHero($('.hero'));
      FX.mount(document);
      FX.maybeGuide([
        { target: '[data-guide="search"]', title: '快速搜索', text: '点这里或按 Ctrl+K，景点、路线、文化、美食都能直达。' },
        { target: '[data-guide="fav"]', title: '我的收藏', text: '在景点卡片上点书签，喜欢的地方会收进这里。' },
        { target: '#nav-avatar, .login-btn', title: '个人中心与后台', text: '登录后点头像进个人中心；管理员还能从菜单进入管理后台。', mobile: false }
      ]);
    }
    $('#cta-explore').onclick = function () { $('#featured').scrollIntoView({ behavior: 'smooth' }); };
    $('#cta-gallery').onclick = function () { openLightbox(slides.map(function (s) { return s.img; }), heroIdx); };
    renderSearchBar($('#search-anchor'));
    startHero();
    Api.weather().then(function (w) {
      var el = $('#hero-weather');
      if (el && w && w.success && w.temp !== undefined && w.temp !== null) {
        el.style.display = 'flex';
        el.innerHTML = icon('sun', 'sm') + '<span>阜阳 ' + esc(String(w.temp)) + '°C' + (w.text ? ' · ' + esc(w.text) : '') + '</span>';
      }
    }).catch(function () {});
    Promise.all([loadSpots(), loadUserSets()]).then(function () {
      renderHeroCard();
      renderHomeMain();
    }).catch(function (e) { UI.toast('景点加载失败：' + e.message, true); });
  }

  var heroIdx = 0, heroPaused = false, heroStart = 0;
  function startHero() {
    heroIdx = 0;
    heroPaused = !!(window.FX && FX.reduced);
    if (state.heroTimer) cancelAnimationFrame(state.heroTimer);
    heroStart = performance.now();
    var pauseBtn = $('#hero-pause');
    if (pauseBtn && heroPaused) pauseBtn.innerHTML = icon('play');
    function tick(now) {
      var track = $('#hero-track');
      if (!track) return;
      if (!heroPaused && !document.hidden) {
        var p = Math.min(1, (now - heroStart) / 7000);
        track.style.width = (p * 100) + '%';
        if (p >= 1) { setHero(heroIdx + 1); }
      }
      state.heroTimer = requestAnimationFrame(tick);
    }
    state.heroTimer = requestAnimationFrame(tick);
    Router.onLeave(function () {
      if (state.heroTimer) { cancelAnimationFrame(state.heroTimer); state.heroTimer = null; }
    });
    $('#hero-prev').onclick = function () { setHero(heroIdx - 1); };
    $('#hero-next').onclick = function () { setHero(heroIdx + 1); };
    $('#hero-pause').onclick = function () {
      heroPaused = !heroPaused;
      this.innerHTML = icon(heroPaused ? 'play' : 'pause');
      if (!heroPaused) heroStart = performance.now() - parseFloat($('#hero-track').style.width || 0) / 100 * 7000;
    };
  }
  function setHero(i) {
    var slides = MockData.heroSlides;
    heroIdx = (i + slides.length) % slides.length;
    heroStart = performance.now();
    $all('.hero-slides img').forEach(function (img, j) { img.classList.toggle('on', j === heroIdx); });
    var idx = $('#hero-idx'); if (idx) idx.textContent = '0' + (heroIdx + 1);
    var note = $('#concept-note'); if (note) note.style.display = slides[heroIdx].concept ? '' : 'none';
    var place = $('#hero-place b'); if (place) place.textContent = slides[heroIdx].place || '';
    renderHeroCard();
  }
  var NEXT_CYCLE = [1, 2, 9, 6]; /* 八里河→颍州西湖→管仲老街→文峰塔 */
  function renderHeroCard() {
    var card = $('#hero-card'); if (!card) return;
    var curId = MockData.heroSlides[heroIdx].spotId;
    var pos = NEXT_CYCLE.indexOf(curId); if (pos < 0) pos = heroIdx % 4;
    var nextPos = (pos + 1) % NEXT_CYCLE.length;
    var s = spotById(NEXT_CYCLE[nextPos]) || state.spots[0];
    if (!s) return;
    card.innerHTML =
      '<div class="hc-top"><span>下一站推荐<span class="hc-en">NEXT DESTINATION</span></span><span class="hc-num">0' + (nextPos + 1) + ' / 04</span></div>' +
      '<div class="hc-img" id="hc-img" title="切换为该地背景"><img src="' + esc(UI.spotImg(s)) + '" alt="' + esc(s.name) + '">' + favBtn(s) + '</div>' +
      '<div class="hc-body"><div><h3 class="hc-name" id="hc-name">' + esc(s.name) + '</h3>' +
      '<div class="hc-meta">' + icon('pin', 'sm') + esc(UI.regionOf(s)) + '</div>' +
      '<div class="hc-meta">' + UI.stars(s.averageRating) + '<span>' + ratingText(s) +
      (s.ratingCount ? '（' + s.ratingCount + ' 条评价）' : '') + '</span></div></div>' +
      '<span class="hc-arrow" id="hc-arrow">' + icon('arrowUR') + '</span></div>';
    card.onclick = null;
    var img = $('#hc-img');
    if (img) img.onclick = function (e) {
      if (e.target.closest('[data-fav]')) return;
      var idx = MockData.heroSlides.findIndex(function (sl) { return sl.spotId === s.id; });
      if (idx >= 0) setHero(idx);
    };
    var goDetail = function () { go('#/spot/' + s.id); };
    var nm = $('#hc-name'); if (nm) nm.onclick = goDetail;
    var ar = $('#hc-arrow'); if (ar) ar.onclick = goDetail;
    bindCards(card);
  }

  /* 跨区悬浮搜索 */
  function renderSearchBar(root) {
    root.innerHTML =
      '<form class="searchbar glass-light" id="searchbar">' +
      '<div class="seg-item">' + icon('pin') + '<div style="flex:1;min-width:0"><label>目的地</label>' +
      '<input id="sb-keyword" placeholder="想去哪里？" autocomplete="off"></div></div>' +
      '<div class="divider"></div>' +
      '<div class="seg-item">' + icon('compass') + '<div style="flex:1;min-width:0"><label>景点类型</label>' +
      '<select id="sb-type"><option value="">全部类型</option>' +
      MockData.categories.slice(1).map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="divider"></div>' +
      '<div class="seg-item">' + icon('map') + '<div style="flex:1;min-width:0"><label>所在地区</label>' +
      '<select id="sb-region"><option value="">全部地区</option>' +
      MockData.regions.slice(1).map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></div></div>' +
      '<button class="btn btn-brand go" type="submit">' + icon('search') + '搜索</button></form>' +
      '<div id="suggest-root"></div>';
    var input = $('#sb-keyword'), selIdx = -1, items = [];
    function history() { try { return JSON.parse(localStorage.getItem('fy_search_history') || '[]'); } catch (e) { return []; } }
    function showSuggest() {
      var kw = input.value.trim();
      var matched = state.spots.filter(function (s) {
        return !kw || s.name.indexOf(kw) >= 0 || UI.regionOf(s).indexOf(kw) >= 0 || s.type.indexOf(kw) >= 0;
      }).slice(0, 5);
      items = matched; selIdx = -1;
      var hist = history();
      $('#suggest-root').innerHTML =
        '<div class="suggest glass-light">' +
        (hist.length ? '<h4>搜索历史</h4><div class="chips">' +
          hist.map(function (h) { return '<button type="button" data-hist="' + esc(h) + '">' + esc(h) + '</button>'; }).join('') +
          '<button type="button" id="hist-clear" style="color:var(--muted)">清除历史</button></div>' : '') +
        '<h4>热门目的地</h4><div class="chips">' +
        ['八里河', '颍州西湖', '文峰塔', '管仲老街', '尤家花园'].map(function (h) {
          return '<button type="button" data-hist="' + h + '">' + h + '</button>';
        }).join('') + '</div>' +
        (matched.length ? '<h4>景点建议</h4>' + matched.map(function (s, i) {
          return '<button type="button" class="s-item" data-sug="' + s.id + '" data-i="' + i + '">' +
            '<img src="' + esc(UI.spotImg(s)) + '" alt=""><span><b>' + esc(s.name) + '</b>' +
            '<span>' + esc(UI.regionOf(s)) + ' · ' + esc(s.type) + '</span></span></button>';
        }).join('') : '<p style="color:var(--muted)">没有匹配的景点，换个关键词试试。</p>') +
        '</div>';
      $all('[data-hist]').forEach(function (b) {
        b.onclick = function () { input.value = b.getAttribute('data-hist'); submitSearch(); };
      });
      var clr = $('#hist-clear');
      if (clr) clr.onclick = function () { localStorage.removeItem('fy_search_history'); showSuggest(); };
      $all('[data-sug]').forEach(function (b) {
        b.onclick = function () { go('#/spot/' + b.getAttribute('data-sug')); };
      });
    }
    function hideSuggest() { var r = $('#suggest-root'); if (r) r.innerHTML = ''; }
    function submitSearch() {
      var kw = input.value.trim();
      if (kw) {
        var h = history().filter(function (x) { return x !== kw; });
        h.unshift(kw); localStorage.setItem('fy_search_history', JSON.stringify(h.slice(0, 6)));
      }
      var q = new URLSearchParams();
      if (kw) q.set('keyword', kw);
      if ($('#sb-type').value) q.set('type', $('#sb-type').value);
      if ($('#sb-region').value) q.set('region', $('#sb-region').value);
      go('#/explore' + (q.toString() ? '?' + q.toString() : ''));
    }
    input.addEventListener('focus', showSuggest);
    input.addEventListener('input', showSuggest);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        selIdx = e.key === 'ArrowDown' ? Math.min(items.length - 1, selIdx + 1) : Math.max(-1, selIdx - 1);
        $all('.s-item').forEach(function (el, i) { el.classList.toggle('sel', i === selIdx); });
        if (selIdx >= 0 && items[selIdx]) input.value = items[selIdx].name;
      } else if (e.key === 'Escape') hideSuggest();
    });
    function onDocClick(e) { if (!root.contains(e.target)) hideSuggest(); }
    document.addEventListener('click', onDocClick);
    Router.onLeave(function () { document.removeEventListener('click', onDocClick); });
    $('#searchbar').addEventListener('submit', function (e) { e.preventDefault(); submitSearch(); });
  }

  function cultureDeco() {
    return '<svg class="culture-deco" viewBox="0 0 340 300" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">' +
      '<path d="M170 18v22M150 52h40M142 52l28-14 28 14M146 78h48M138 78l32-16 32 16M150 108h40M140 108l30-18 30 18M154 140h32M144 140l26-18 26 18M158 174h24M150 174l20-18 20 18M162 210h16M156 210l14-18 14 18"/>' +
      '<path d="M60 248c36-16 72 16 108 0s72 16 112 0M40 272c40-18 80 18 120 0s80 18 140 0"/>' +
      '<circle cx="282" cy="70" r="34" stroke-dasharray="3 7"/><circle cx="58" cy="120" r="22" stroke-dasharray="3 6"/></svg>';
  }
  function renderHomeMain() {
    var main = $('#home-main'); if (!main) return;
    var byId = {}; state.spots.forEach(function (s) { byId[s.id] = s; });
    var bentoIds = [1, 2, 9, 6, 4];
    var bentoCls = ['b-7 b-tall', 'b-5 b-half', 'b-5 b-half', 'b-5 b-half', 'b-7 b-half'];
    var bentoTags = ['自然风光', '湖光山色', '城市漫步', '历史建筑', '园林庭院'];
    main.innerHTML =
      /* 分类 */
      '<section class="wrap" style="padding-top:56px"><div class="cat-row" id="home-cats">' +
      MockData.categories.map(function (c, i) {
        return '<button class="cat-item' + (i === 0 ? ' on' : '') + '" data-cat="' + c + '">' +
          icon(UI.CAT_ICON[c]) + c + '</button>';
      }).join('') + '</div><div class="home-stats" id="home-stats"></div></section>' +
      /* Bento 精选 */
      '<section class="sec band band-featured" id="featured"><div class="wrap">' +
      '<div class="sec-head reveal"><div><div class="eyebrow">Curated Destinations</div>' +
      '<h2>值得出发的目的地</h2><p>从湖畔到老街，发现阜阳不同的风景。</p></div>' +
      '<a class="more-link" href="#/explore">查看全部 ' + icon('arrowUR', 'sm') + '</a></div>' +
      '<div class="bento">' + bentoIds.map(function (id, i) {
        var s = byId[id]; if (!s) return '';
        return '<article class="bento-card reveal ' + bentoCls[i] + '" data-spot="' + s.id + '">' +
          '<img src="' + esc(UI.spotImg(s)) + '" alt="' + esc(s.name) + '" loading="lazy"><div class="shade"></div>' +
          '<span class="tag glass-tag bc-tag">' + bentoTags[i] + '</span>' + favBtn(s) +
          '<div class="bc-info"><h3>' + esc(s.name) + '</h3>' +
          '<div class="bc-meta">' + icon('pin', 'sm') + esc(UI.regionOf(s)) + ' · ' + ratingText(s) + '</div>' +
          (i === 0 ? '<div class="bc-desc">' + esc(s.description || '') + '</div>' : '') + '</div>' +
          '<span class="bc-arrow">' + icon('arrowUR') + '</span></article>';
      }).join('') + '</div></div></section>' +
      /* 全部景点 */
      '<section class="sec band band-explore"><div class="wrap">' +
      '<div class="sec-head reveal"><div><div class="eyebrow">Explore Fuyang</div>' +
      '<h2>更多值得一去的地方</h2><p>精选之外，还有这些阜阳日常。</p></div>' +
      '<a class="more-link" href="#/explore">全部 ' + state.spots.length + ' 个景点 ' + icon('arrowUR', 'sm') + '</a></div>' +
      '<div class="spot-grid" id="home-spots">' + state.spots.filter(function (x) { return bentoIds.indexOf(x.id) < 0; }).slice(0, 8).map(spotCard).join('') + '</div>' +
      '<div style="text-align:center;margin-top:48px"><a class="btn btn-ghost" href="#/explore">查看全部景点 ' + icon('arrowR', 'sm') + '</a></div></div></section>' +
      /* 路线 */
      '<section class="sec band band-routes"><div class="wrap">' +
      '<div class="sec-head reveal"><div><div class="eyebrow">Travel Routes</div>' +
      '<h2>不知道去哪？跟着路线出发。</h2><p>五条为你排好的慢旅行路线，时长为游览建议。</p></div>' +
      '<a class="more-link" href="#/routes">全部路线 ' + icon('arrowUR', 'sm') + '</a></div>' +
      '<div class="route-row">' + MockData.routes.map(function (r, i) {
        return '<article class="route-card reveal' + (i === 0 ? ' wide' : '') + '" data-route="' + r.id + '">' +
          '<img src="' + r.img + '" alt="' + esc(r.title) + '" loading="lazy"><div class="shade"></div>' +
          '<div class="rc-info"><h3>' + esc(r.title) + '</h3><p>' + esc(r.desc) + '</p>' +
          '<div class="rc-meta"><span class="tag glass-tag">' + icon('calendar', 'sm') + r.days + '</span>' +
          '<span class="tag glass-tag">' + icon('pin', 'sm') + r.spotIds.length + ' 个景点</span>' +
          r.tags.map(function (t) { return '<span class="tag glass-tag">' + t + '</span>'; }).join('') +
          '</div></div></article>';
      }).join('') + '</div></div></section>' +
      /* 文化与美食 */
      '<section class="sec band band-culture" style="position:relative;overflow:hidden">' + cultureDeco() +
      '<svg class="band-deco" viewBox="0 0 1440 120" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M0 70c140-34 280 34 420 0s280 34 420 0 280 34 420 0 140 20 180 6"/></svg>' +
      '<div class="wrap" style="position:relative">' +
      '<div class="sec-head reveal"><div><div class="eyebrow">Culture &amp; Flavor</div>' +
      '<h2 style="font-family:var(--serif)">一座城，不止风景。</h2>' +
      '<p>走进阜阳的街巷与日常，感受颍淮文化的独特魅力。</p></div>' +
      '<a class="more-link" href="#/culture">文化专题 ' + icon('arrowUR', 'sm') + '</a></div>' +
      '<div class="hscroll">' +
      MockData.culture.concat(MockData.food).map(function (c) {
        return '<article class="culture-card reveal" data-article="' + c.id + '">' +
          '<img src="' + c.img + '" alt="' + esc(c.title) + '" loading="lazy"><div class="shade"></div>' +
          '<div class="cc-info"><h3>' + esc(c.title) + '</h3><p>' + esc(c.desc) + '</p></div>' +
          '<span class="cc-arrow glass">' + icon('arrowUR') + '</span></article>';
      }).join('') + '</div></div></section>' +
      /* 评价 */
      '<section class="sec band band-reviews" id="home-reviews"><div class="wrap">' +
      '<div class="sec-head reveal"><div><div class="eyebrow">Traveler Reviews</div>' +
      '<h2>精选游客评价</h2><p>他们眼中的阜阳。</p></div>' +
      '<a class="more-link" href="#/reviews">全部评价 ' + icon('arrowUR', 'sm') + '</a></div>' +
      '<div class="review-grid" id="review-grid"><div class="skel" style="height:210px"></div><div class="skel" style="height:210px"></div><div class="skel" style="height:210px"></div></div></div></section>' +
      /* Footer 前区 */
      '<section class="wrap" style="padding-bottom:6px"><div class="footer-cta reveal">' +
      '<img src="/images/footer-wide.webp" alt="阜阳风景" loading="lazy"><div class="shade"></div>' +
      '<div class="fc-in"><h2>下一站，阜阳。</h2><p>湖光、古塔与老街，都在等你慢慢走。</p>' +
      '<a class="btn btn-white" href="#/explore">开始探索 ' + icon('arrowUR', 'sm') + '</a></div></div></section>';
    var hs = $('#home-stats');
    if (hs) {
      var views = state.spots.reduce(function (a, x) { return a + (x.viewCount || 0); }, 0);
      var favs = state.spots.reduce(function (a, x) { return a + (x.favoriteCount || 0); }, 0);
      var rated = state.spots.filter(function (x) { return x.ratingCount > 0; });
      var avg = rated.length ? rated.reduce(function (a, x) { return a + x.averageRating; }, 0) / rated.length : 0;
      hs.innerHTML =
        [[state.spots.length, '精选景点'], [views, '累计浏览'], [favs, '游客收藏'], [avg.toFixed(1), '平均评分']]
          .map(function (x) {
            return '<div class="hs material-regular reveal"><b data-count="' + x[0] + '">0</b><span>' + x[1] + '</span></div>';
          }).join('');
    }
    bindCards(main);
    initMarquees(main);
    $all('[data-route]', main).forEach(function (el) {
      el.onclick = function () { go('#/route/' + el.getAttribute('data-route')); };
    });
    $all('[data-article]', main).forEach(function (el) {
      el.onclick = function () { go('#/article/' + el.getAttribute('data-article')); };
    });
    $all('#home-cats .cat-item').forEach(function (btn) {
      btn.onclick = function () {
        var c = btn.getAttribute('data-cat');
        go('#/explore' + (c === '全部景点' ? '' : '?type=' + encodeURIComponent(c)));
      };
    });
    Api.allComments({ page: 1, size: 6, sort: 'hot' }).then(function (r) {
      var list = r.items || [];
      var grid = $('#review-grid'); if (!grid) return;
      grid.innerHTML = list.length ? list.map(function (c) { return reviewCard(c, false); }).join('')
        : '<div class="empty" style="grid-column:1/-1">' + icon('message') + '<h3>暂无评价</h3><p>去景点详情留下第一条评价吧。</p></div>';
      bindCards(grid); observeReveals();
    }).catch(function () {});
    observeReveals();
  }
  function reviewCard(c, mine) {
    var s = spotById(c.spotId);
    var isReply = !!c.parentId;
    return '<article class="review-card reveal"><div class="rc-head">' + UI.avatar(c.nickname) +
      '<div><b>' + esc(c.nickname) + '</b><span>' + cDate(c) + '</span></div>' +
      '<span style="margin-left:auto">' + (isReply
        ? '<span class="c-tag">回复</span>' : UI.stars(c.rating)) + '</span></div>' +
      '<p>' + esc(c.content) + '</p>' +
      (c.imageUrl ? '<button type="button" class="rc-photo" data-cimg="' + esc(c.imageUrl) +
        '" aria-label="查看评价配图"><img src="' + esc(c.imageUrl) + '" alt="评价配图" loading="lazy"></button>' : '') +
      '<div class="rc-foot">' +
      (s ? '<span class="rc-spot" data-spot="' + c.spotId + '"><img src="' + esc(UI.spotImg(s)) + '" alt="">' +
        esc(c.spotName || s.name) + ' →</span>' : '<span class="rc-spot">' + esc(c.spotName || '') + '</span>') +
      '<span class="rc-acts">' + commentLikeBtn(c) +
      '<span class="rc-reply-n">' + icon('message', 'sm') + (c.replyCount || 0) + '</span>' +
      (mine ? '<button type="button" class="rc-del" data-del-comment="' + c.commentId + '">' + icon('trash', 'sm') + '删除</button>' : '') +
      '</span></div></article>';
  }
  /* ============================================================
     探索 / 搜索结果
     ============================================================ */
  /* SVG 离线艺术地图：12 景点大致方位（示意，非精确坐标），
     发光圆点 + 悬停玻璃卡 + 点击详情 + 与列表/筛选联动 */
  var MAP_POS = {
    1: [640, 470], 2: [300, 250], 3: [520, 330], 4: [455, 205], 5: [610, 255],
    6: [415, 285], 7: [385, 335], 8: [470, 300], 9: [655, 410], 10: [360, 215],
    11: [185, 380], 12: [565, 160]
  };
  function initMapPanel(items) {
    var panel = $('#map-panel'); if (!panel) return;
    var shown = {};
    items.forEach(function (s) { shown[s.id] = s; });
    var all = state.spots.length ? state.spots : items;
    var dots = all.map(function (s) {
      var pos = MAP_POS[s.id] || [120 + (s.id * 53) % 640, 120 + (s.id * 37) % 360];
      var dim = shown[s.id] ? '' : ' dim';
      return '<g class="map-dot' + dim + '" data-map-dot="' + s.id + '" tabindex="0" role="button" aria-label="' + esc(s.name) + '">' +
        '<circle class="halo" cx="' + pos[0] + '" cy="' + pos[1] + '" r="9"/>' +
        '<circle class="core" cx="' + pos[0] + '" cy="' + pos[1] + '" r="7"/>' +
        '<text x="' + (pos[0] + 13) + '" y="' + (pos[1] + 5) + '">' + esc(s.name) + '</text></g>';
    }).join('');
    panel.innerHTML =
      '<div class="svg-map" id="svg-map">' +
      '<svg viewBox="0 0 880 600" role="img" aria-label="阜阳景点示意地图">' +
      '<defs><linearGradient id="mapLand" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#EAF5F0"/><stop offset=".58" stop-color="#E1EEF6"/><stop offset="1" stop-color="#EAF4EC"/></linearGradient></defs>' +
      '<rect width="880" height="600" fill="url(#mapLand)"/>' +
      /* 颍河水系（艺术化曲线） */
      '<path d="M-20 470 C180 420 300 360 430 330 S700 250 900 180" fill="none" stroke="#9CCFE8" stroke-width="26" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M-20 470 C180 420 300 360 430 330 S700 250 900 180" fill="none" stroke="#6FB6DC" stroke-width="3" opacity=".7"/>' +
      '<path d="M250 620 C330 500 380 420 430 330" fill="none" stroke="#9CCFE8" stroke-width="15" stroke-linecap="round" opacity=".45"/>' +
      '<path d="M640 620 C620 520 640 470 700 400" fill="none" stroke="#9CCFE8" stroke-width="13" stroke-linecap="round" opacity=".4"/>' +
      /* 湖面 */
      '<ellipse cx="300" cy="262" rx="86" ry="40" fill="#A9D8EE" opacity=".65"/>' +
      '<ellipse cx="648" cy="478" rx="104" ry="46" fill="#A9D8EE" opacity=".6"/>' +
      '<ellipse cx="188" cy="392" rx="58" ry="28" fill="#B7DFEF" opacity=".55"/>' +
      /* 等高/路网装饰线（透明 4–6%） */
      '<g fill="none" stroke="#3E7C8C" stroke-width="1.4" opacity=".06">' +
      '<path d="M0 120 C240 90 520 140 880 80"/><path d="M0 220 C260 190 560 240 880 180"/>' +
      '<path d="M120 0 C160 220 140 420 200 600"/><path d="M560 0 C540 200 600 420 560 600"/></g>' +
      '<text x="452" y="318" font-size="15" fill="#4E8FB4" font-weight="600" letter-spacing="6">颍 河</text>' +
      '<text x="262" y="268" font-size="13" fill="#4E8FB4" letter-spacing="3">颍州西湖</text>' +
      '<text x="606" y="484" font-size="13" fill="#4E8FB4" letter-spacing="3">八里河</text>' +
      '<g transform="translate(816,54)"><circle r="25" fill="rgba(255,255,255,.66)" stroke="rgba(62,124,140,.35)"/>' +
      '<path d="M0 -16 L6 6 L0 1 L-6 6 Z" fill="#0E8578"/><text y="-31" text-anchor="middle" font-size="13" font-weight="700" fill="#33586B">北</text></g>' +
      dots + '</svg>' +
      '<div class="map-tip material-thick" id="map-tip"></div>' +
      '<div class="map-note">' + icon('map', 'sm') +
      '<span>离线示意地图：圆点为景点大致方位，不代表精确坐标；当前筛选命中 <b>' + items.length + '</b> 个景点，未命中的已淡化。</span>' +
      '<a href="https://uri.amap.com/search?keyword=' + encodeURIComponent('阜阳 景点') + '" target="_blank" rel="noopener">在高德地图打开 →</a></div></div>';
    var tip = $('#map-tip', panel), wrap = $('#svg-map', panel);
    function showTip(s, dot) {
      var wr = wrap.getBoundingClientRect(), dr = dot.getBoundingClientRect();
      tip.innerHTML = '<img src="' + esc(UI.spotImg(s)) + '" alt="">' +
        '<b>' + esc(s.name) + '</b><span>' + esc(UI.regionOf(s)) + ' · ' + esc(s.type || '') +
        (s.ratingCount ? ' · ★ ' + Number(s.averageRating).toFixed(1) + '（' + s.ratingCount + ' 条评价）' : ' · 暂无评分') +
        '</span><span>点击查看详情</span>';
      tip.style.left = Math.max(116, Math.min(wr.width - 116, dr.left - wr.left + dr.width / 2)) + 'px';
      tip.style.top = (dr.top - wr.top) + 'px';
      tip.classList.add('show');
    }
    $all('[data-map-dot]', panel).forEach(function (dot) {
      var s = spotById(dot.getAttribute('data-map-dot')) || shown[dot.getAttribute('data-map-dot')];
      if (!s) return;
      var card = document.querySelector('.spot-card[data-spot="' + s.id + '"]');
      dot.addEventListener('pointerenter', function () {
        showTip(s, dot); dot.classList.add('hl');
        if (card) card.classList.add('hl');
      });
      dot.addEventListener('pointerleave', function () {
        tip.classList.remove('show'); dot.classList.remove('hl');
        if (card) card.classList.remove('hl');
      });
      dot.addEventListener('focus', function () { showTip(s, dot); });
      dot.addEventListener('blur', function () { tip.classList.remove('show'); });
      dot.addEventListener('click', function () { go('#/spot/' + s.id); });
      dot.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go('#/spot/' + s.id); }
      });
      if (card) {
        card.addEventListener('mouseenter', function () { dot.classList.add('hl'); });
        card.addEventListener('mouseleave', function () { dot.classList.remove('hl'); });
      }
    });
  }
  function viewExplore(params) {
    var f = {
      keyword: params.get('keyword') || '', type: params.get('type') || '',
      region: params.get('region') || '', openStatus: params.get('openStatus') || '',
      ticket: params.get('ticket') || '', rating: params.get('rating') || '',
      sort: params.get('sort') || 'recommended', page: Number(params.get('page') || 1),
      view: params.get('view') || 'grid'
    };
    app.innerHTML = navHtml('explore', true) +
      '<main class="wrap page-top"><div class="eyebrow">Explore Fuyang</div>' +
      '<h1>探索阜阳</h1><div class="en">FIND YOUR NEXT DESTINATION.</div>' +
      '<div class="cat-row" id="ex-cats" style="margin-top:30px">' +
      MockData.categories.map(function (c) {
        var on = (c === '全部景点' && !f.type) || c === f.type;
        return '<button class="cat-item' + (on ? ' on' : '') + '" data-cat="' + c + '">' + icon(UI.CAT_ICON[c]) + c + '</button>';
      }).join('') + '</div>' +
      '<div class="filter-bar">' +
      '<div class="f-search">' + icon('search', 'sm') + '<input id="f-keyword" placeholder="搜索景点名称" value="' + esc(f.keyword) + '"></div>' +
      '<select id="f-region"><option value="">所在地区</option>' + MockData.regions.slice(1).map(function (r) {
        return '<option' + (r === f.region ? ' selected' : '') + '>' + r + '</option>';
      }).join('') + '</select>' +
      '<select id="f-status"><option value="">开放状态</option>' + ['正常开放', '暂时关闭', '信息待确认'].map(function (r) {
        return '<option' + (r === f.openStatus ? ' selected' : '') + '>' + r + '</option>';
      }).join('') + '</select>' +
      '<select id="f-ticket"><option value="">门票筛选</option>' +
      '<option value="known"' + (f.ticket === 'known' ? ' selected' : '') + '>已公布票价</option>' +
      '<option value="unknown"' + (f.ticket === 'unknown' ? ' selected' : '') + '>以景区公告为准</option></select>' +
      '<select id="f-rating"><option value="">评分筛选</option>' +
      [4.5, 4.0, 3.5].map(function (r) {
        return '<option value="' + r + '"' + (String(r) === f.rating ? ' selected' : '') + '>' + r + ' 分以上</option>';
      }).join('') + '</select>' +
      '<div class="spacer"></div>' +
      '<select id="f-sort">' +
      [['recommended', '综合推荐'], ['rating', '评分最高'], ['views', '浏览最多'], ['favorites', '收藏最多'], ['newest', '最新添加']].map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === f.sort ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select>' +
      '<div class="view-toggle"><button id="v-grid" class="' + (f.view === 'grid' ? 'on' : '') + '" aria-label="网格视图">' + icon('grid', 'sm') + '</button>' +
      '<button id="v-list" class="' + (f.view === 'list' ? 'on' : '') + '" aria-label="列表视图">' + icon('list', 'sm') + '</button>' +
      '<button id="v-map" class="' + (f.view === 'map' ? 'on' : '') + '" aria-label="地图探索">' + icon('map', 'sm') + '</button></div>' +
      '</div>' +
      '<div id="ex-result"><div class="spot-grid">' +
      '<div class="skel" style="aspect-ratio:4/3.6"></div>'.repeat(8) + '</div></div>' +
      '<div id="ex-pager"></div></main>' + footerHtml();
    bindNav(true);
    function apply(patch) {
      Object.assign(f, patch);
      var q = new URLSearchParams();
      Object.keys(f).forEach(function (k) {
        if (f[k] !== '' && !(k === 'page' && f[k] === 1) && !(k === 'view' && f[k] === 'grid') && !(k === 'sort' && f[k] === 'recommended')) q.set(k, f[k]);
      });
      go('#/explore' + (q.toString() ? '?' + q.toString() : ''));
    }
    function bindFilterTags(box) {
      $all('[data-clear-filter]', box).forEach(function (b) {
        b.onclick = function () {
          var patch = { page: 1 };
          patch[b.getAttribute('data-clear-filter')] = '';
          apply(patch);
        };
      });
      var allBtn = box.querySelector('[data-clear-all]');
      if (allBtn) allBtn.onclick = function () { go('#/explore' + (f.view !== 'grid' ? '?view=' + f.view : '')); };
    }
    $all('#ex-cats .cat-item').forEach(function (b) {
      b.onclick = function () {
        var c = b.getAttribute('data-cat');
        apply({ type: c === '全部景点' ? '' : c, page: 1 });
      };
    });
    var deb;
    $('#f-keyword').addEventListener('input', function (e) {
      clearTimeout(deb);
      deb = setTimeout(function () { apply({ keyword: e.target.value.trim(), page: 1 }); }, 500);
    });
    $('#f-region').onchange = function (e) { apply({ region: e.target.value, page: 1 }); };
    $('#f-status').onchange = function (e) { apply({ openStatus: e.target.value, page: 1 }); };
    $('#f-ticket').onchange = function (e) { apply({ ticket: e.target.value, page: 1 }); };
    $('#f-rating').onchange = function (e) { apply({ rating: e.target.value, page: 1 }); };
    $('#f-sort').onchange = function (e) { apply({ sort: e.target.value, page: 1 }); };
    $('#v-grid').onclick = function () { apply({ view: 'grid' }); };
    $('#v-list').onclick = function () { apply({ view: 'list' }); };
    $('#v-map').onclick = function () { apply({ view: 'map' }); };

    Promise.all([loadSpots(), loadUserSets()]).then(function () {
      return Api.spots({ keyword: f.keyword, type: f.type, region: f.region, openStatus: f.openStatus, sort: f.sort, page: 1, size: 100 });
    }).then(function (r) {
      var list = r.items || [];
      if (f.ticket === 'known') list = list.filter(function (s) { return s.ticketPrice > 0; });
      if (f.ticket === 'unknown') list = list.filter(function (s) { return !(s.ticketPrice > 0); });
      if (f.rating) list = list.filter(function (s) { return s.averageRating >= Number(f.rating); });
      var size = 12, total = list.length, pages = Math.max(1, Math.ceil(total / size));
      if (f.page > pages) f.page = pages;
      var pageItems = list.slice((f.page - 1) * size, f.page * size);
      var box = $('#ex-result'); if (!box) return;
      var activeTags = [];
      if (f.keyword) activeTags.push(['keyword', '关键词：' + f.keyword]);
      if (f.type) activeTags.push(['type', f.type]);
      if (f.region) activeTags.push(['region', f.region]);
      if (f.openStatus) activeTags.push(['openStatus', f.openStatus]);
      if (f.ticket) activeTags.push(['ticket', f.ticket === 'known' ? '已公布票价' : '以景区公告为准']);
      if (f.rating) activeTags.push(['rating', f.rating + ' 分以上']);
      var countHtml = '<p style="color:var(--muted);margin:8px 0 14px">共找到 <b style="color:var(--ink)">' + total + '</b> 个景点</p>' +
        (activeTags.length
          ? '<div class="active-filters"><span style="color:var(--muted);font-size:13.5px">已选筛选</span>' +
            activeTags.map(function (t) {
              return '<span class="af-tag">' + esc(t[1]) +
                '<button type="button" data-clear-filter="' + t[0] + '" aria-label="移除筛选 ' + esc(t[1]) + '">' + icon('x', 'sm') + '</button></span>';
            }).join('') +
            '<button type="button" class="af-clear" data-clear-all>清空全部</button></div>'
          : '');
      if (f.view === 'map' && pageItems.length) {
        box.innerHTML = countHtml + '<div class="map-layout"><div class="spot-list">' +
          pageItems.map(spotCard).join('') + '</div>' +
          '<div class="map-panel" id="map-panel"></div></div>';
        bindCards(box); observeReveals(); initMapPanel(pageItems); bindFilterTags(box);
      } else {
        box.innerHTML = countHtml +
          (pageItems.length
            ? '<div class="' + (f.view === 'list' ? 'spot-list' : 'spot-grid') + '">' + pageItems.map(spotCard).join('') + '</div>'
            : '<div class="empty">' + icon('compass') + '<h3>暂无符合条件的景点</h3><p>试试调整筛选条件，或者看看推荐目的地。</p>' +
              '<button class="btn btn-brand sm" style="margin-top:22px" onclick="location.hash=\'#/explore\'">重置筛选</button></div>');
        bindCards(box); observeReveals(); bindFilterTags(box);
      }
      var pager = $('#ex-pager');
      if (pager && pages > 1) {
        var html = '<div class="pager"><button data-p="' + (f.page - 1) + '"' + (f.page === 1 ? ' disabled' : '') + '>' + icon('chevL', 'sm') + '</button>';
        for (var i = 1; i <= pages; i++) html += '<button data-p="' + i + '" class="' + (i === f.page ? 'on' : '') + '">' + i + '</button>';
        html += '<button data-p="' + (f.page + 1) + '"' + (f.page === pages ? ' disabled' : '') + '>' + icon('chevR', 'sm') + '</button></div>';
        pager.innerHTML = html;
        $all('[data-p]', pager).forEach(function (b) {
          b.onclick = function () { apply({ page: Number(b.getAttribute('data-p')) }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
        });
      }
    }).catch(function (e) { UI.toast(e.message, true); });
  }

  /* ============================================================
     景点详情
     ============================================================ */
  function galleryImages(s) {
    var pool = [UI.spotImg(s), '/images/hero-' + ((s.id % 4) + 1) + '.webp',
      '/images/route-' + ((s.id % 5) + 1) + '.webp', '/images/hero-' + (((s.id + 1) % 4) + 1) + '.webp',
      '/images/spot-' + ((s.id % 12) + 1) + '.webp'];
    return pool.filter(function (v, i) { return pool.indexOf(v) === i; });
  }
  function openLightbox(imgs, idx) {
    var i = idx || 0;
    var lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.innerHTML =
      '<div class="lb-top"><span id="lb-count"></span>' +
      '<button class="icon-btn glass" id="lb-close" aria-label="关闭">' + icon('x') + '</button></div>' +
      '<div class="lb-stage"><button class="lb-nav glass" id="lb-prev" style="left:26px" aria-label="上一张">' + icon('chevL') + '</button>' +
      '<img id="lb-img" alt="景点照片">' +
      '<button class="lb-nav glass" id="lb-next" style="right:26px" aria-label="下一张">' + icon('chevR') + '</button></div>' +
      '<div class="lb-thumbs">' + imgs.map(function (src, j) {
        return '<img src="' + esc(src) + '" data-t="' + j + '" alt="">';
      }).join('') + '</div>';
    document.body.appendChild(lb);
    function show(j) {
      i = (j + imgs.length) % imgs.length;
      var img = lb.querySelector('#lb-img');
      img.src = imgs[i]; img.classList.remove('zoom');
      lb.querySelector('#lb-count').textContent = (i + 1) + ' / ' + imgs.length;
      $all('[data-t]', lb).forEach(function (t, k) { t.classList.toggle('on', k === i); });
    }
    lb.querySelector('#lb-close').onclick = close;
    lb.querySelector('#lb-prev').onclick = function () { show(i - 1); };
    lb.querySelector('#lb-next').onclick = function () { show(i + 1); };
    lb.querySelector('#lb-img').onclick = function () { this.classList.toggle('zoom'); };
    $all('[data-t]', lb).forEach(function (t) { t.onclick = function () { show(Number(t.getAttribute('data-t'))); }; });
    function onKey(e) {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(i - 1);
      if (e.key === 'ArrowRight') show(i + 1);
    }
    function close() { lb.remove(); document.removeEventListener('keydown', onKey); }
    document.addEventListener('keydown', onKey);
    show(i);
  }

  function viewSpot(id) {
    app.innerHTML = navHtml('explore', true) +
      '<main class="wrap"><div class="crumb" style="padding-top:132px"><div class="skel" style="height:20px;width:300px"></div></div>' +
      '<div class="skel" style="height:520px;margin-top:30px;border-radius:28px"></div></main>' + footerHtml();
    bindNav(true);
    Promise.all([loadSpots(), loadUserSets()]).then(function () {
      return Api.spot(id);
    }).then(function (r) {
      var s = r.item;
      if (!s) throw new Error('景点不存在');
      var local = spotById(s.id); if (local) Object.assign(local, s);
      Api.view(s.id).catch(function () {});
      renderSpot(s);
    }).catch(function (e) {
      app.innerHTML = navHtml('explore', true) +
        '<main class="wrap page-top"><div class="empty">' + icon('compass') +
        '<h3>景点不存在</h3><p>' + esc(e.message) + '</p>' +
        '<a class="btn btn-brand sm" style="margin-top:22px" href="#/explore">去探索景点</a></div></main>' + footerHtml();
      bindNav(true);
    });
  }
  function renderSpot(s) {
    var imgs = galleryImages(s);
    var liked = state.likeIds.has(s.id), faved = state.favIds.has(s.id);
    var related = state.spots.filter(function (x) { return x.type === s.type && x.id !== s.id; }).slice(0, 4);
    if (related.length < 4) related = related.concat(state.spots.filter(function (x) {
      return x.id !== s.id && related.indexOf(x) < 0;
    })).slice(0, 4);
    app.innerHTML = navHtml('explore', true) +
      '<main class="wrap detail-enter">' +
      '<nav class="crumb"><a href="#/">首页</a>' + icon('chevR', 'sm') + '<a href="#/explore">探索景点</a>' +
      icon('chevR', 'sm') + '<b>' + esc(s.name) + '</b></nav>' +
      '<div class="detail-head"><div><h1>' + esc(s.name) + '</h1>' +
      '<div class="detail-meta">' +
      '<span>' + UI.stars(s.averageRating) + ' <b style="color:var(--ink)">' + ratingText(s) + '</b>' +
      (s.ratingCount ? ' · ' + s.ratingCount + ' 条评价' : '') + '</span>' +
      '<span>' + icon('pin') + esc(UI.regionOf(s)) + '</span>' +
      '<span>' + icon('clock') + esc(s.openStatus || '信息待确认') + '</span>' +
      '<span>' + icon('eye') + (s.viewCount || 0) + ' 次浏览</span></div></div>' +
      '<div class="detail-acts">' +
      '<button id="d-share">' + icon('share', 'sm') + '分享 <span class="d-count" id="d-share-n">' + (s.shareCount || 0) + '</span></button>' +
      '<button id="d-fav" class="' + (faved ? 'on' : '') + '">' + icon('bookmark', 'sm') +
      '<span id="d-fav-label">' + (faved ? '已收藏' : '收藏') + '</span> <span class="d-count" data-fav-n="' + s.id + '">' + (s.favoriteCount || 0) + '</span></button>' +
      '<button id="d-like" class="' + (liked ? 'on' : '') + '">' + icon('heart', 'sm') + '<span id="d-like-n">' + (s.likeCount || 0) + '</span></button>' +
      '</div></div>' +
      (window.FYAudio ? FYAudio.cardHtml(s) : '') +
      '<div class="gallery"><div class="g-main" data-g="0"><img src="' + esc(imgs[0]) + '" alt="' + esc(s.name) + '">' +
      '<button class="btn btn-white sm g-all" id="g-all">' + icon('images', 'sm') + '查看全部照片</button></div>' +
      '<div class="g-side">' + imgs.slice(1, 5).map(function (src, i) {
        return '<div class="g-cell" data-g="' + (i + 1) + '"><img src="' + esc(src) + '" alt="" loading="lazy"></div>';
      }).join('') + '</div></div>' +
      '<div class="detail-cols"><div>' +
      '<h2>景点概览</h2><p class="lead">' + esc(s.description || '景点介绍待补充。') + '</p>' +
      '<div style="display:flex;gap:9px;flex-wrap:wrap;margin-top:20px">' +
      '<span class="tag">' + esc(s.type) + '</span>' +
      (s.tags || '').split(/[,，]/).filter(Boolean).map(function (t) {
        return '<span class="tag">' + esc(t.trim()) + '</span>';
      }).join('') + '</div>' +
      '<h2>游玩亮点</h2><div class="highlight-grid">' +
      highlight('sparkle', s.featureLabel || '特色信息', s.feature || '以景区公告为准') +
      highlight('tree', '适合这样逛', '放慢脚步，留出半天时间慢慢看，不必赶路。') +
      highlight('camera', '拍照建议', '清晨与傍晚光线最柔和，湖面与建筑层次最分明。') +
      highlight('clock', '推荐时长', '建议预留 2–3 小时（游览建议，以现场为准）。') +
      '</div>' +
      '<h2>交通指南</h2><p class="lead" style="font-size:15.5px">地址：' + esc(s.address || '待确认') +
      '。建议出发前通过地图应用确认实时路线与公共交通信息。</p>' +
      '<div id="comments-anchor"></div>' +
      '<h2>相关推荐</h2><div class="spot-grid" style="grid-template-columns:repeat(2,1fr)">' +
      related.map(spotCard).join('') + '</div>' +
      '</div>' +
      '<aside><div class="sticky-card">' +
      '<h3 style="font-size:21px;margin-bottom:6px">' + esc(s.name) + '</h3>' +
      '<div style="color:var(--muted);font-size:14px;display:flex;gap:5px;align-items:center;margin-bottom:12px">' +
      icon('pin', 'sm') + esc(s.address || UI.regionOf(s)) + '</div>' +
      '<div class="row"><span>开放时间</span><b>' + esc(s.openTime || '以景区公告为准') + '</b></div>' +
      '<div class="row"><span>门票信息</span><b>' + esc(UI.ticketLabel(s)) + '</b></div>' +
      '<div class="row"><span>开放状态</span><b>' + esc(s.openStatus || '信息待确认') + '</b></div>' +
      '<div class="row"><span>推荐游玩时长</span><b>2–3 小时</b></div>' +
      '<div class="row" style="border:0"><span>' + esc(s.featureLabel || '特色') + '</span><b>' + esc(s.feature || '—') + '</b></div>' +
      '<button class="btn btn-brand" style="width:100%;margin-top:18px" id="d-nav">' + icon('nav', 'sm') + '导航前往</button>' +
      '<button class="btn btn-ghost" style="width:100%;margin-top:11px" id="d-plan">' + icon('route', 'sm') + '加入旅行计划</button>' +
      '</div></aside></div></main>' +
      '<div class="detail-bar glass-light"><button class="btn btn-ghost" id="m-fav">' + icon('bookmark', 'sm') +
      '<span id="m-fav-label">' + (faved ? '已收藏' : '收藏') + '</span> <span data-fav-n="' + s.id + '">' + (s.favoriteCount || 0) + '</span></button>' +
      '<button class="btn btn-brand" id="m-nav">' + icon('nav', 'sm') + '导航前往</button></div>' +
      footerHtml();
    bindNav(true);
    function highlight(ic, t, d) {
      return '<div class="highlight"><span>' + icon(ic === 'camera' ? 'images' : ic) + '</span><b>' + esc(t) + '</b><p>' + esc(d) + '</p></div>';
    }
    $all('[data-g]').forEach(function (el) {
      el.onclick = function (e) {
        if (e.target.closest('#g-all')) return;
        openLightbox(imgs, Number(el.getAttribute('data-g')));
      };
    });
    $('#g-all').onclick = function () { openLightbox(imgs, 0); };
    var sharing = false;
    $('#d-share').onclick = function () {
      UI.shareSheet(s);
      if (sharing) return; sharing = true;
      Api.shareSpot(s.id).then(function (r) {
        var item = (r && r.item) || r || {};
        if (item.shareCount != null) {
          s.shareCount = item.shareCount;
          var local = spotById(s.id); if (local) local.shareCount = item.shareCount;
          var n = $('#d-share-n'); if (n) n.textContent = item.shareCount;
        }
      }).catch(function (err) { UI.toast('转发计数失败：' + err.message, true); })
        .then(function () { sharing = false; });
    };
    function syncFavBtn() {
      var on = state.favIds.has(s.id);
      var b = $('#d-fav'); if (b) b.classList.toggle('on', on);
      var l = $('#d-fav-label'); if (l) l.textContent = on ? '已收藏' : '收藏';
      var ml = $('#m-fav-label'); if (ml) ml.textContent = on ? '已收藏' : '收藏';
    }
    $('#d-fav').onclick = function () { toggleFav(s.id, this).then(syncFavBtn); };
    $('#m-fav').onclick = function () { $('#d-fav').click(); };
    $('#d-like').onclick = function () { toggleLike(s.id, this, $('#d-like-n')); };
    function navTo() {
      window.open('https://uri.amap.com/search?keyword=' + encodeURIComponent('阜阳' + s.name), '_blank');
    }
    $('#d-nav').onclick = navTo; $('#m-nav').onclick = navTo;
    $('#d-plan').onclick = function () { addToPlan(s); };
    bindCards(app);
    if (window.FYAudio) FYAudio.bindDetail(s);
    renderComments(s);
    observeReveals();
    window.scrollTo(0, 0);
  }
  function addToPlan(s) {
    if (!requireLogin()) return;
    Api.tripPlans().then(function (r) {
      var plans = r.items || [];
      var close = UI.modal(
        '<h3 style="font-size:21px;margin-bottom:6px">加入旅行计划</h3>' +
        '<p style="color:var(--muted);font-size:14px;margin-bottom:20px">把「' + esc(s.name) + '」放进你的行程里。</p>' +
        (plans.length ? plans.map(function (p) {
          return '<button class="s-item" data-plan="' + p.id + '" style="display:flex;width:100%;align-items:center;gap:12px;padding:14px;border:1px solid var(--line);border-radius:16px;margin-bottom:10px;text-align:left;background:#fff">' +
            icon('route') + '<span><b style="color:var(--ink)">' + esc(p.name) + '</b>' +
            '<span style="display:block;font-size:13px;color:var(--muted)">' + esc(p.date || '未定日期') + ' · ' + (p.spotIds || []).length + ' 个景点</span></span></button>';
        }).join('') : '<p style="color:var(--muted);margin-bottom:16px">还没有旅行计划，先创建一个吧。</p>') +
        '<button class="btn btn-brand" style="width:100%" id="plan-new">' + icon('plus', 'sm') + '新建计划并加入</button>',
        function (box) {
          $all('[data-plan]', box).forEach(function (b) {
            b.onclick = function () {
              var p = plans.find(function (x) { return x.id === Number(b.getAttribute('data-plan')); });
              var ids = (p.spotIds || []).slice();
              if (ids.indexOf(s.id) < 0) ids.push(s.id);
              Api.updateTripPlan(p.id, { spotIds: ids }).then(function () {
                UI.toast('已加入「' + p.name + '」'); close();
              }).catch(function (e) { UI.toast(e.message, true); });
            };
          });
          box.querySelector('#plan-new').onclick = function () {
            Api.createTripPlan({ name: '我的阜阳之旅', spotIds: [s.id] }).then(function () {
              UI.toast('已创建计划并加入'); close();
            }).catch(function (e) { UI.toast(e.message, true); });
          };
        });
    }).catch(function (e) { UI.toast(e.message, true); });
  }
  /* 详情页评价区（仿美团）：评分汇总 + 分布筛选 + 标签计数 + 热门/最新 +
     服务端分页加载更多 + 真点赞 + 楼中楼回复 */
  function renderComments(s) {
    var anchor = $('#comments-anchor'); if (!anchor) return;
    var PAGE_SIZE = 10;
    var filter = 'all', sort = 'hot', page = 0, total = 0, loaded = 0;
    var summary = null, loading = false;
    var replyState = {}; /* commentId -> {page,total,loaded,loading,opened,target,targetName} */
    anchor.innerHTML =
      '<h2>游客评价</h2>' +
      '<div id="c-summary"><div class="skel" style="height:150px"></div></div>' +
      '<div class="mt-cmt-bar">' +
      '<div class="chip-row mt-tags" id="c-filter">' +
      [['all', '全部'], ['good', '好评'], ['mid', '中评'], ['bad', '差评'], ['image', '带图']].map(function (o) {
        return '<button type="button" data-f="' + o[0] + '" class="' + (o[0] === 'all' ? 'on' : '') + '">' +
          o[1] + ' <span data-tag-n="' + o[0] + '"></span></button>';
      }).join('') + '</div>' +
      '<div class="mt-cmt-tools">' +
      '<div class="seg mt-sort" id="c-sort" role="tablist" aria-label="评价排序">' +
      [['hot', '热门'], ['new', '最新']].map(function (o) {
        return '<button type="button" data-sort="' + o[0] + '" class="' + (o[0] === 'hot' ? 'on' : '') + '">' + o[1] + '</button>';
      }).join('') + '</div>' +
      '<button class="btn btn-brand sm" id="c-write">' + icon('pencil', 'sm') + '发表评价</button>' +
      '</div></div>' +
      '<div id="c-list"><div class="skel" style="height:180px"></div></div>' +
      '<div class="mt-more-wrap"><span id="c-shown" class="mt-shown"></span>' +
      '<button type="button" class="btn btn-ghost sm" id="c-more" style="display:none">加载更多评价</button></div>';

    function paintSummary() {
      var box = $('#c-summary'); if (!box || !summary) return;
      var dist = summary.dist || {};
      var sumTotal = summary.total != null ? summary.total : total;
      var avg = Number(summary.average || 0);
      box.innerHTML =
        '<div class="rating-summary mt-summary"><div class="mt-score">' +
        '<div class="big">' + (sumTotal ? avg.toFixed(1) : '—') + '</div>' +
        '<div style="margin:10px 0 6px">' + UI.stars(avg, 19) + '</div>' +
        '<div class="mt-score-sub">' + sumTotal + ' 条评价' +
        (summary.replyTotal ? ' · ' + summary.replyTotal + ' 条回复' : '') + '</div></div>' +
        '<div class="mt-dist">' + [5, 4, 3, 2, 1].map(function (n) {
          var cnt = Number(dist[n] != null ? dist[n] : (dist[String(n)] || 0));
          var pct = sumTotal ? Math.round(cnt / sumTotal * 100) : 0;
          return '<button type="button" class="dist-row dist-btn' + (filter === 'star' + n ? ' on' : '') +
            '" data-star="' + n + '" title="只看 ' + n + ' 星评价">' +
            '<span class="mt-dist-label">' + n + ' 星</span>' +
            '<span class="bar"><i style="width:' + pct + '%"></i></span>' +
            '<span class="mt-dist-n">' + cnt + ' 条 · ' + pct + '%</span></button>';
        }).join('') + '</div></div>';
      $all('.dist-btn', box).forEach(function (b) {
        b.onclick = function () {
          var f = 'star' + b.getAttribute('data-star');
          setFilter(filter === f ? 'all' : f);
        };
      });
      var counts = {
        all: sumTotal, good: summary.good, mid: summary.mid,
        bad: summary.bad, image: summary.imageCount
      };
      Object.keys(counts).forEach(function (k) {
        var n = anchor.querySelector('[data-tag-n="' + k + '"]');
        if (n) n.textContent = counts[k] != null ? counts[k] : '';
      });
    }
    function syncTools() {
      $all('#c-filter button', anchor).forEach(function (x) {
        x.classList.toggle('on', x.getAttribute('data-f') === filter);
      });
      $all('#c-sort button', anchor).forEach(function (x) {
        x.classList.toggle('on', x.getAttribute('data-sort') === sort);
      });
      $all('.dist-btn', anchor).forEach(function (x) {
        x.classList.toggle('on', filter === 'star' + x.getAttribute('data-star'));
      });
    }
    function setFilter(f) {
      if (loading || f === filter) { syncTools(); return; }
      filter = f; syncTools(); load(true);
    }
    $all('#c-filter button', anchor).forEach(function (b) {
      b.onclick = function () { setFilter(b.getAttribute('data-f')); };
    });
    $all('#c-sort button', anchor).forEach(function (b) {
      b.onclick = function () {
        var v = b.getAttribute('data-sort');
        if (loading || v === sort) return;
        sort = v; syncTools(); load(true);
      };
    });

    function own(c) { var me = Api.user(); return !!(me && c.username && c.username === me.username); }
    function commentHtml(c) {
      return '<article class="comment-item mt-comment" data-comment="' + c.commentId + '">' +
        UI.avatar(c.nickname, '', 44) +
        '<div class="c-main"><div class="c-head"><b>' + esc(c.nickname || '游客') + '</b>' +
        (own(c) ? '<span class="c-tag">我的评价</span>' : '') + '</div>' +
        '<div class="c-sub">' + UI.stars(c.rating) +
        '<span class="c-rate-n">' + Number(c.rating || 0).toFixed(1) + '</span>' +
        '<span class="c-date">' + cDate(c) + '</span></div>' +
        '<p>' + esc(c.content) + '</p>' +
        (c.imageUrl ? '<button type="button" class="c-photo" data-cimg="' + esc(c.imageUrl) +
          '" aria-label="查看评价配图"><img src="' + esc(c.imageUrl) + '" alt="评价配图" loading="lazy"></button>' : '') +
        '<div class="c-acts">' + commentLikeBtn(c) +
        '<button type="button" class="c-reply-toggle" data-reply-toggle="' + c.commentId + '" aria-expanded="false">' +
        icon('message', 'sm') + '回复 <span data-reply-n>' + (c.replyCount || 0) + '</span></button>' +
        (own(c) ? '<button type="button" class="c-del" data-cdel="' + c.commentId + '">' +
          icon('trash', 'sm') + '删除</button>' : '') +
        '</div>' +
        '<div class="c-replies" id="replies-' + c.commentId + '" hidden>' +
        '<div class="reply-list"></div>' +
        '<button type="button" class="reply-more" data-reply-more="' + c.commentId + '" style="display:none">查看更多回复</button>' +
        '<div class="reply-form">' +
        '<textarea class="input reply-input" rows="2" maxlength="300" placeholder="写下你的回复…" aria-label="回复内容"></textarea>' +
        '<button type="button" class="btn btn-brand sm reply-send" data-reply-send="' + c.commentId + '">发表回复</button>' +
        '</div></div></div></article>';
    }
    function replyHtml(r) {
      return '<div class="reply-item" data-reply="' + r.commentId + '">' +
        UI.avatar(r.nickname, '', 32) +
        '<div class="reply-main"><div class="reply-head"><b>' + esc(r.nickname || '游客') + '</b>' +
        (r.replyTo ? '<span class="reply-to">回复 <b>@' + esc(r.replyTo) + '</b></span>' : '') +
        '<span class="c-date">' + cDate(r) + '</span></div>' +
        '<p>' + esc(r.content) + '</p>' +
        '<div class="c-acts">' + commentLikeBtn(r) +
        '<button type="button" class="c-reply-to" data-reply-to="' + r.commentId +
        '" data-reply-name="' + esc(r.nickname || '游客') + '">' + icon('message', 'sm') + '回复</button>' +
        (own(r) ? '<button type="button" class="c-del" data-rdel="' + r.commentId + '">' +
          icon('trash', 'sm') + '删除</button>' : '') +
        '</div></div></div>';
    }
    function bindCommentEls(root) {
      bindCommentLikes(root);
      $all('[data-cdel]', root).forEach(function (b) {
        if (b.dataset.bound) return; b.dataset.bound = '1';
        b.onclick = function () {
          UI.confirmBox('删除这条评价？', '删除后不可恢复，其回复也会一并删除。', '删除', true).then(function (ok) {
            if (!ok) return;
            Api.deleteComment(b.getAttribute('data-cdel')).then(function () {
              UI.toast('评价已删除'); load(true);
            }).catch(function (e) { UI.toast(e.message, true); });
          });
        };
      });
      $all('[data-reply-toggle]', root).forEach(function (b) {
        if (b.dataset.bound) return; b.dataset.bound = '1';
        b.onclick = function () { toggleReplies(Number(b.getAttribute('data-reply-toggle')), b); };
      });
    }
    function replyBox(id) { return anchor.querySelector('#replies-' + id); }
    function toggleReplies(id, btn) {
      var box = replyBox(id); if (!box) return;
      var st = replyState[id] || (replyState[id] =
        { page: 0, total: 0, loaded: 0, loading: false, opened: false, target: id, targetName: '' });
      st.opened = !st.opened;
      box.hidden = !st.opened;
      btn.classList.toggle('on', st.opened);
      btn.setAttribute('aria-expanded', st.opened ? 'true' : 'false');
      if (st.opened && st.page === 0) loadReplies(id, true);
      if (st.opened) {
        var ta = box.querySelector('.reply-input');
        if (ta && window.innerWidth > 768) ta.focus({ preventScroll: true });
      }
    }
    function bindReplyEls(id, root) {
      bindCommentLikes(root);
      $all('[data-reply-to]', root).forEach(function (b) {
        if (b.dataset.bound) return; b.dataset.bound = '1';
        b.onclick = function () {
          var st = replyState[id]; if (!st) return;
          st.target = Number(b.getAttribute('data-reply-to'));
          st.targetName = b.getAttribute('data-reply-name') || '';
          var box = replyBox(id), ta = box && box.querySelector('.reply-input');
          if (ta) {
            ta.placeholder = '回复 @' + st.targetName + '…';
            ta.focus();
          }
        };
      });
      $all('[data-rdel]', root).forEach(function (b) {
        if (b.dataset.bound) return; b.dataset.bound = '1';
        b.onclick = function () {
          UI.confirmBox('删除这条回复？', '删除后不可恢复。', '删除', true).then(function (ok) {
            if (!ok) return;
            Api.deleteComment(b.getAttribute('data-rdel')).then(function () {
              UI.toast('回复已删除');
              var item = b.closest('.reply-item'); if (item) item.remove();
              var st = replyState[id];
              if (st) { st.total = Math.max(0, st.total - 1); st.loaded = Math.max(0, st.loaded - 1); }
              bumpReplyCount(id, -1); syncReplyMore(id);
            }).catch(function (e) { UI.toast(e.message, true); });
          });
        };
      });
    }
    function syncReplyMore(id) {
      var box = replyBox(id), st = replyState[id];
      if (!box || !st) return;
      var more = box.querySelector('[data-reply-more]');
      if (more) {
        more.style.display = st.loaded < st.total ? '' : 'none';
        more.textContent = '查看更多回复（已显示 ' + st.loaded + ' / ' + st.total + '）';
        more.disabled = !!st.loading;
      }
    }
    function bumpReplyCount(id, delta) {
      var art = anchor.querySelector('[data-comment="' + id + '"]');
      var n = art && art.querySelector('[data-reply-n]');
      if (n) n.textContent = Math.max(0, Number(n.textContent || 0) + delta);
      if (summary && summary.replyTotal != null) {
        summary.replyTotal = Math.max(0, summary.replyTotal + delta);
        paintSummary();
      }
    }
    function loadReplies(id, reset) {
      var box = replyBox(id), st = replyState[id];
      if (!box || !st || st.loading) return;
      st.loading = true; syncReplyMore(id);
      var list = box.querySelector('.reply-list');
      if (reset) { st.page = 0; st.loaded = 0; list.innerHTML = '<div class="reply-loading">回复加载中…</div>'; }
      Api.commentReplies(id, { page: st.page + 1, size: PAGE_SIZE }).then(function (r) {
        var items = r.items || [];
        st.total = r.total != null ? r.total : items.length;
        st.page = r.page || st.page + 1;
        if (reset) list.innerHTML = '';
        if (items.length) {
          list.insertAdjacentHTML('beforeend', items.map(replyHtml).join(''));
          st.loaded += items.length;
          bindReplyEls(id, list);
        } else if (reset) {
          list.innerHTML = '<div class="reply-empty">还没有回复，来聊聊吧。</div>';
        }
      }).catch(function (e) {
        if (reset) list.innerHTML = '<div class="reply-empty">回复加载失败：' + esc(e.message) + '</div>';
        else UI.toast(e.message, true);
      }).then(function () { st.loading = false; syncReplyMore(id); });
    }
    /* 回复区事件委托：加载更多 / 发表（元素随分页追加，用委托避免重复绑定） */
    var listEl = $('#c-list', anchor);
    listEl.addEventListener('click', function (e) {
      var more = e.target.closest('[data-reply-more]');
      if (more) { loadReplies(Number(more.getAttribute('data-reply-more')), false); return; }
      var send = e.target.closest('[data-reply-send]');
      if (!send) return;
      var id = Number(send.getAttribute('data-reply-send'));
      var box = replyBox(id), st = replyState[id];
      var ta = box && box.querySelector('.reply-input');
      if (!ta || !st) return;
      if (!requireLogin()) return;
      var content = ta.value.trim();
      if (!content) { UI.toast('请写下你的回复', true); ta.focus(); return; }
      send.disabled = true; send.textContent = '发表中…';
      Api.replyComment(st.target || id, { content: content }).then(function (r) {
        UI.toast('回复发表成功');
        ta.value = ''; ta.placeholder = '写下你的回复…';
        st.target = id; st.targetName = '';
        var item = (r && r.item) || (r && r.commentId ? r : null);
        var list = box.querySelector('.reply-list');
        var empty = list.querySelector('.reply-empty'); if (empty) empty.remove();
        if (item && item.commentId) {
          list.insertAdjacentHTML('beforeend', replyHtml(item));
          bindReplyEls(id, list);
          st.total += 1; st.loaded += 1;
          if (st.page === 0) st.page = 1;
          syncReplyMore(id);
        } else {
          loadReplies(id, true);
        }
        bumpReplyCount(id, 1);
      }).catch(function (err) { UI.toast(err.message, true); })
        .then(function () { send.disabled = false; send.textContent = '发表回复'; });
    });

    function syncMore() {
      var more = $('#c-more', anchor), shown = $('#c-shown', anchor);
      if (shown) shown.textContent = total ? '已显示 ' + loaded + ' / ' + total + ' 条' : '';
      if (more) {
        more.style.display = loaded < total ? '' : 'none';
        more.disabled = loading;
        more.textContent = loading ? '加载中…' : '加载更多评价';
      }
    }
    function load(reset) {
      if (loading) return;
      loading = true;
      if (reset) { page = 0; loaded = 0; total = 0; replyState = {}; }
      syncMore();
      Api.comments(s.id, { page: page + 1, size: PAGE_SIZE, filter: filter, sort: sort })
        .then(function (r) {
          var items = r.items || [];
          total = r.total != null ? r.total : items.length;
          page = r.page || page + 1;
          if (r.summary) { summary = r.summary; paintSummary(); }
          if (reset) listEl.innerHTML = '';
          if (items.length) {
            listEl.insertAdjacentHTML('beforeend', items.map(commentHtml).join(''));
            loaded += items.length;
            bindCommentEls(listEl);
          } else if (reset) {
            listEl.innerHTML = '<div class="empty">' + icon('message') + '<h3>暂无评价</h3><p>' +
              (filter === 'all' ? '快来发表第一条评价吧。' : '这个筛选下还没有评价，换个标签看看。') + '</p></div>';
          }
          syncTools();
        }).catch(function (e) {
          if (reset && !summary) {
            anchor.innerHTML = '<h2>游客评价</h2><p style="color:var(--muted)">评价加载失败：' + esc(e.message) + '</p>';
          } else UI.toast('评价加载失败：' + e.message, true);
        }).then(function () { loading = false; syncMore(); });
    }
    $('#c-more', anchor).onclick = function () { load(false); };
    load(true);

    $('#c-write').onclick = function () {
      if (!requireLogin()) return;
      var rating = 5;
      var close = UI.modal(
        '<h3 style="font-size:21px;margin-bottom:4px">发表评价</h3>' +
        '<p style="color:var(--muted);font-size:14px;margin-bottom:20px">' + esc(s.name) + '</p>' +
        '<div class="star-pick" id="star-pick">' + [1, 2, 3, 4, 5].map(function (n) {
          return '<button data-n="' + n + '" class="on" aria-label="' + n + ' 星"><svg viewBox="0 0 24 24"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1Z"/></svg></button>';
        }).join('') + '</div>' +
        '<div class="field" style="margin-top:20px"><textarea class="input" id="c-text" rows="4" maxlength="500" placeholder="分享你的游览感受……"></textarea>' +
        '<div style="text-align:right;font-size:12.5px;color:var(--faint);margin-top:6px"><span id="c-count">0</span> / 500</div></div>' +
        '<div style="display:flex;gap:12px"><button class="btn btn-ghost" style="flex:1" id="c-cancel">取消</button>' +
        '<button class="btn btn-brand" style="flex:1" id="c-submit">提交评价</button></div>',
        function (box) {
          $all('#star-pick button', box).forEach(function (b) {
            b.onclick = function () {
              rating = Number(b.getAttribute('data-n'));
              $all('#star-pick button', box).forEach(function (x, i) { x.classList.toggle('on', i < rating); });
            };
          });
          var ta = box.querySelector('#c-text');
          ta.oninput = function () { box.querySelector('#c-count').textContent = ta.value.length; };
          box.querySelector('#c-cancel').onclick = close;
          box.querySelector('#c-submit').onclick = function () {
            var content = ta.value.trim();
            if (!content) { UI.toast('请写下你的感受', true); return; }
            this.disabled = true; this.textContent = '提交中…';
            Api.addComment(s.id, { content: content, rating: rating }).then(function () {
              UI.toast('评价发表成功'); close();
              filter = 'all'; sort = 'new'; syncTools(); load(true);
            }).catch(function (e) { UI.toast(e.message, true); });
          };
        });
    };
  }
  /* ============================================================
     路线 / 文化 / 评价总览
     ============================================================ */
  function viewRoutes() {
    app.innerHTML = navHtml('routes', true) +
      '<main class="wrap page-top"><div class="eyebrow">Travel Routes</div><h1>旅行攻略</h1>' +
      '<div class="en">不知道去哪？跟着路线出发。</div>' +
      '<div class="route-row" style="margin-top:44px">' + MockData.routes.map(function (r, i) {
        return '<article class="route-card reveal' + (i === 0 ? ' wide' : '') + '" data-route="' + r.id + '">' +
          '<img src="' + r.img + '" alt="' + esc(r.title) + '" loading="lazy"><div class="shade"></div>' +
          '<div class="rc-info"><h3>' + esc(r.title) + '</h3><p>' + esc(r.desc) + '</p>' +
          '<div class="rc-meta"><span class="tag glass-tag">' + icon('calendar', 'sm') + r.days + '</span>' +
          '<span class="tag glass-tag">' + icon('pin', 'sm') + r.spotIds.length + ' 个景点</span></div></div></article>';
      }).join('') + '</div></main>' + footerHtml();
    bindNav(true);
    $all('[data-route]').forEach(function (el) { el.onclick = function () { go('#/route/' + el.getAttribute('data-route')); }; });
    observeReveals(); window.scrollTo(0, 0);
  }
  function favRouteIds() {
    var u = Api.user();
    if (!u) return [];
    try {
      var raw = localStorage.getItem('fy_fav_routes_' + u.username);
      if (raw === null) {
        var seedFav = { xiaoli: ['r1', 'r2'], azhe: ['r3'], momo: ['r2', 'r5'], jianing: ['r3'], haoran: ['r2'] };
        var seeded = seedFav[u.username] || [];
        localStorage.setItem('fy_fav_routes_' + u.username, JSON.stringify(seeded));
        return seeded;
      }
      return JSON.parse(raw || '[]');
    }
    catch (e) { return []; }
  }
  function toggleFavRoute(id) {
    var u = Api.user();
    if (!u) return false;
    var list = favRouteIds();
    var on = list.indexOf(id) >= 0;
    list = on ? list.filter(function (x) { return x !== id; }) : list.concat([id]);
    localStorage.setItem('fy_fav_routes_' + u.username, JSON.stringify(list));
    return !on;
  }
  function viewRoute(id) {
    var r = MockData.routes.find(function (x) { return x.id === id; });
    if (!r) return view404();
    app.innerHTML = navHtml('routes', true) + '<main class="wrap"><div class="skel" style="height:460px;margin-top:118px;border-radius:36px"></div></main>' + footerHtml();
    bindNav(true);
    Promise.all([loadSpots(), loadUserSets()]).then(function () {
      var spots = r.spotIds.map(spotById).filter(Boolean);
      app.innerHTML = navHtml('routes', true) +
        '<main class="wrap"><section class="route-hero"><img src="' + r.img + '" alt="' + esc(r.title) + '"><div class="shade"></div>' +
        '<div class="rh-in"><div class="eyebrow" style="color:#8FE3D6">Travel Route</div>' +
        '<h1 style="margin-top:10px">' + esc(r.title) + '</h1><p style="color:rgba(255,255,255,.9);margin-top:12px;max-width:560px">' + esc(r.desc) + '</p>' +
        '<div style="display:flex;gap:9px;margin-top:20px;flex-wrap:wrap">' +
        '<span class="tag glass-tag">' + icon('calendar', 'sm') + '推荐 ' + r.days + '</span>' +
        '<span class="tag glass-tag">' + icon('pin', 'sm') + spots.length + ' 个景点</span>' +
        r.tags.map(function (t) { return '<span class="tag glass-tag">' + t + '</span>'; }).join('') + '</div></div></section>' +
        '<section class="sec" style="padding-top:64px"><div class="sec-head"><div><h2>行程安排</h2>' +
        '<p>游览时长为建议，出发前请确认各景点开放信息。</p></div>' +
        '<div style="display:flex;gap:11px;flex-wrap:wrap">' +
        '<button class="btn btn-ghost" id="route-fav">' + icon('bookmark', 'sm') +
        (favRouteIds().indexOf(r.id) >= 0 ? '已收藏路线' : '收藏路线') + '</button>' +
        '<button class="btn btn-brand" id="route-plan">' + icon('route', 'sm') + '加入我的旅行计划</button></div></div>' +
        '<div class="timeline">' + spots.map(function (s, i) {
          return '<div class="tl-item"><div class="tl-card" data-spot="' + s.id + '">' +
            '<img src="' + esc(UI.spotImg(s)) + '" alt="' + esc(s.name) + '" loading="lazy">' +
            '<div style="flex:1;min-width:0"><div style="font-size:12.5px;color:var(--brand-deep);font-weight:700;letter-spacing:.14em">STOP 0' + (i + 1) + '</div>' +
            '<h3 style="font-size:21px;margin:5px 0">' + esc(s.name) + '</h3>' +
            '<div style="color:var(--muted);font-size:14px;display:flex;gap:14px;flex-wrap:wrap">' +
            '<span>' + icon('pin', 'sm') + ' ' + esc(UI.regionOf(s)) + '</span><span>' + ratingText(s) + '</span>' +
            '<span>' + esc(UI.ticketLabel(s)) + '</span></div>' +
            '<p style="color:var(--muted);font-size:14.5px;margin-top:8px">' + esc(s.description || '') + '</p></div>' +
            '<span class="icon-btn" style="background:var(--tint);color:var(--brand-deep)">' + icon('arrowUR') + '</span></div></div>';
        }).join('') + '</div></section></main>' + footerHtml();
      bindNav(true); bindCards(app); observeReveals(); window.scrollTo(0, 0);
      $('#route-fav').onclick = function () {
        if (!requireLogin()) return;
        var on = toggleFavRoute(r.id);
        this.innerHTML = icon('bookmark', 'sm') + (on ? '已收藏路线' : '收藏路线');
        UI.toast(on ? '路线已收藏' : '已取消收藏路线');
      };
      $('#route-plan').onclick = function () {
        if (!requireLogin()) return;
        Api.createTripPlan({ name: r.title, note: r.desc, spotIds: r.spotIds }).then(function () {
          UI.toast('已加入我的旅行计划');
        }).catch(function (e) { UI.toast(e.message, true); });
      };
    });
  }
  function viewCulture(anchor) {
    app.innerHTML = navHtml('culture', true) +
      '<main class="wrap page-top"><div class="eyebrow">Culture &amp; Flavor</div>' +
      '<h1 style="font-family:var(--serif)">一座城，不止风景。</h1>' +
      '<div class="en">走进阜阳的街巷与日常，感受颍淮文化的独特魅力。</div>' +
      '</main>' +
      '<section class="band band-culture"><div class="wrap" style="padding-top:20px;padding-bottom:8px">' +
      '<h2 style="font-family:var(--serif);font-size:32px;margin:36px 0 24px">阜阳文化</h2><div class="hscroll">' +
      MockData.culture.map(articleCard).join('') + '</div></div></section>' +
      '<section class="band band-food" id="food-anchor"><div class="wrap" style="padding-bottom:72px">' +
      '<h2 style="font-family:var(--serif);font-size:32px;margin:36px 0 24px">特色美食</h2><div class="hscroll">' +
      MockData.food.map(articleCard).join('') + '</div></div></section>' + footerHtml();
    bindNav(true);
    $all('[data-article]').forEach(function (el) { el.onclick = function () { go('#/article/' + el.getAttribute('data-article')); }; });
    initMarquees(app);
    observeReveals();
    if (anchor === 'food') { var fa = $('#food-anchor'); if (fa) setTimeout(function () { fa.scrollIntoView(); }, 60); }
    function articleCard(c) {
      return '<article class="culture-card reveal" data-article="' + c.id + '">' +
        '<img src="' + c.img + '" alt="' + esc(c.title) + '" loading="lazy"><div class="shade"></div>' +
        '<div class="cc-info"><h3>' + esc(c.title) + '</h3><p>' + esc(c.desc) + '</p></div>' +
        '<span class="cc-arrow glass">' + icon('arrowUR') + '</span></article>';
    }
  }
  function viewArticle(id) {
    var c = MockData.culture.concat(MockData.food).find(function (x) { return x.id === id; });
    if (!c) return view404();
    var others = MockData.culture.concat(MockData.food).filter(function (x) { return x.id !== id; }).slice(0, 4);
    app.innerHTML = navHtml('culture', true) +
      '<main class="wrap"><section class="article-hero"><img src="' + c.img + '" alt="' + esc(c.title) + '"><div class="shade"></div>' +
      '<div class="ah-in"><div class="eyebrow" style="color:#8FE3D6">' +
      (c.id.charAt(0) === 'f' ? 'Fuyang Flavor' : 'Fuyang Culture') + '</div>' +
      '<h1 style="margin-top:10px">' + esc(c.title) + '</h1>' +
      '<p style="color:rgba(255,255,255,.9);margin-top:12px">' + esc(c.desc) + '</p></div></section>' +
      '<article class="article-body"><p>' + esc(c.body) + '</p>' +
      '<p>旅行不只是抵达景点，更是走进一座城市的生活。放慢脚步，在街巷与市井之间，你会遇见阜阳最真实的样子。</p></article>' +
      '<section class="sec" style="padding-top:40px"><div class="sec-head"><div><h2>继续探索</h2></div></div>' +
      '<div class="hscroll">' + others.map(function (o) {
        return '<article class="culture-card reveal" data-article="' + o.id + '">' +
          '<img src="' + o.img + '" alt="' + esc(o.title) + '" loading="lazy"><div class="shade"></div>' +
          '<div class="cc-info"><h3>' + esc(o.title) + '</h3><p>' + esc(o.desc) + '</p></div>' +
          '<span class="cc-arrow glass">' + icon('arrowUR') + '</span></article>';
      }).join('') + '</div></section></main>' + footerHtml();
    bindNav(true);
    $all('[data-article]').forEach(function (el) { el.onclick = function () { go('#/article/' + el.getAttribute('data-article')); }; });
    initMarquees(app);
    observeReveals(); window.scrollTo(0, 0);
  }
  function viewReviews() {
    var PAGE_SIZE = 12;
    app.innerHTML = navHtml('reviews', true) +
      '<main class="wrap page-top"><div class="eyebrow">Traveler Reviews</div><h1>游客评价</h1>' +
      '<div class="en">他们眼中的阜阳。</div>' +
      '<div class="review-tools">' +
      '<select id="rv-spot" aria-label="按景点筛选"><option value="">全部景点</option></select>' +
      '<div class="rv-search">' + icon('search', 'sm') +
      '<input id="rv-keyword" placeholder="搜索评价内容或昵称" aria-label="搜索评价"></div>' +
      '<div class="chip-row" id="rv-sort" style="margin:0">' +
      [['hot', '热门'], ['new', '最新'], ['high', '评分最高'], ['low', '评分最低']].map(function (o, i) {
        return '<button data-sort="' + o[0] + '" class="' + (i === 0 ? 'on' : '') + '">' + o[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="chip-row" id="rv-star" style="margin:0">' +
      [['', '全部星级'], ['5', '5星'], ['4', '4星'], ['3', '3星'], ['2', '2星'], ['1', '1星']].map(function (o, i) {
        return '<button data-star="' + o[0] + '" class="' + (i === 0 ? 'on' : '') + '">' + o[1] + '</button>';
      }).join('') + '</div>' +
      '<span id="rv-count" style="color:var(--muted);font-size:14px"></span></div>' +
      '<div class="review-grid" id="all-reviews" style="margin-top:30px">' +
      '<div class="skel" style="height:210px"></div>'.repeat(6) + '</div>' +
      '<div class="mt-more-wrap"><span id="rv-shown" class="mt-shown"></span>' +
      '<button type="button" class="btn btn-ghost" id="rv-more" style="display:none">加载更多评价</button></div>' +
      '</main>' + footerHtml();
    bindNav(true);
    var sort = 'hot', spotId = '', starF = '', keyword = '';
    var page = 0, total = 0, loaded = 0, loading = false;
    var grid = $('#all-reviews');
    function syncMore() {
      var more = $('#rv-more'), shown = $('#rv-shown'), cnt = $('#rv-count');
      if (cnt) cnt.textContent = '共 ' + total + ' 条评价';
      if (shown) shown.textContent = total ? '已显示 ' + loaded + ' / ' + total + ' 条' : '';
      if (more) {
        more.style.display = loaded < total ? '' : 'none';
        more.disabled = loading;
        more.textContent = loading ? '加载中…' : '加载更多评价';
      }
    }
    function load(reset) {
      if (loading || !grid) return;
      loading = true;
      if (reset) { page = 0; loaded = 0; total = 0; }
      syncMore();
      Api.allComments({
        page: page + 1, size: PAGE_SIZE, sort: sort,
        spotId: spotId || undefined, star: starF || undefined,
        keyword: keyword || undefined
      }).then(function (r) {
        var items = r.items || [];
        total = r.total != null ? r.total : items.length;
        page = r.page || page + 1;
        if (reset) grid.innerHTML = '';
        if (items.length) {
          grid.insertAdjacentHTML('beforeend', items.map(function (c) { return reviewCard(c, false); }).join(''));
          loaded += items.length;
          bindCards(grid); observeReveals();
        } else if (reset) {
          grid.innerHTML = '<div class="empty" style="grid-column:1/-1">' + icon('message') +
            '<h3>暂无评价</h3><p>这个筛选下还没有评价，去详情页留下第一条吧。</p></div>';
        }
      }).catch(function (e) {
        if (reset) grid.innerHTML = '<div class="empty" style="grid-column:1/-1">' + icon('message') +
          '<h3>评价加载失败</h3><p>' + esc(e.message) + '</p></div>';
        else UI.toast(e.message, true);
      }).then(function () { loading = false; syncMore(); });
    }
    $('#rv-more').onclick = function () { load(false); };
    var deb;
    $('#rv-keyword').addEventListener('input', function (e) {
      clearTimeout(deb);
      deb = setTimeout(function () { keyword = e.target.value.trim(); load(true); }, 400);
    });
    $all('#rv-sort button').forEach(function (b) {
      b.onclick = function () {
        sort = b.getAttribute('data-sort');
        $all('#rv-sort button').forEach(function (x) { x.classList.toggle('on', x === b); });
        load(true);
      };
    });
    $all('#rv-star button').forEach(function (b) {
      b.onclick = function () {
        starF = b.getAttribute('data-star');
        $all('#rv-star button').forEach(function (x) { x.classList.toggle('on', x === b); });
        load(true);
      };
    });
    Promise.all([loadSpots(), loadUserSets()]).then(function () {
      var sel = $('#rv-spot');
      if (sel) {
        sel.innerHTML = '<option value="">全部景点</option>' + state.spots.map(function (sp) {
          return '<option value="' + sp.id + '">' + esc(sp.name) + '（' + (sp.ratingCount || 0) + '）</option>';
        }).join('');
        sel.onchange = function () { spotId = sel.value; load(true); };
      }
      load(true);
    }).catch(function (e) { UI.toast(e.message, true); load(true); });
    window.scrollTo(0, 0);
  }
  /* ============================================================
     个人中心
     ============================================================ */
  var PROFILE_TABS = [
    ['favorites', '我的收藏'], ['likes', '我的点赞'], ['comments', '我的评价'],
    ['history', '浏览足迹'], ['plans', '旅行计划'], ['settings', '账号设置']
  ];
  function viewProfile(tab) {
    if (!Api.isLoggedIn()) { location.href = '/login.html?next=' + encodeURIComponent('#/profile'); return; }
    tab = tab || 'favorites';
    var u = Api.user();
    app.innerHTML = navHtml('profile', true) +
      '<main class="wrap"><section class="profile-cover"><img src="/images/profile-cover.webp" alt="旅行封面"><div class="shade"></div>' +
      '<div class="profile-head">' + UI.avatar(u.nickname || u.username, u.avatar) +
      '<div style="flex:1;min-width:220px"><h1>' + esc(u.nickname || u.username) + '</h1>' +
      '<p>' + esc(u.signature || '每一次出发，都是新的发现。') + '</p>' +
      '<p class="profile-meta">' + esc(u.username) + (u.createdAt ? ' · ' + esc(String(u.createdAt).slice(0, 10)) + ' 加入' : '') + '</p></div>' +
      '<a class="btn btn-glass" href="#/profile/settings">' + icon('pencil', 'sm') + '编辑资料</a></div></section>' +
      '<div class="stat-row" id="profile-stats">' +
      '<div class="stat-card"><b>—</b><span>收藏景点</span></div><div class="stat-card"><b>—</b><span>点赞景点</span></div>' +
      '<div class="stat-card"><b>—</b><span>发表评价</span></div><div class="stat-card"><b>—</b><span>浏览记录</span></div></div>' +
      '<div class="profile-tabs">' + PROFILE_TABS.map(function (t) {
        return '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '<section id="profile-body" style="padding:26px 0 30px"><div class="skel" style="height:280px"></div></section>' +
      '</main>' + footerHtml();
    bindNav(true);
    $all('[data-tab]').forEach(function (b) {
      b.onclick = function () { go('#/profile/' + b.getAttribute('data-tab')); };
    });
    Promise.all([loadSpots(), loadUserSets(),
      Api.favorites().catch(function () { return { items: [] }; }),
      Api.likes().catch(function () { return { items: [] }; }),
      Api.myComments({ page: 1, size: 50, sort: 'new' }).catch(function () { return { items: [], total: 0 }; }),
      Api.history().catch(function () { return { items: [] }; }),
      Api.tripPlans().catch(function () { return { items: [] }; })
    ]).then(function (r) {
      var favs = r[2].items || [], likes = r[3].items || [], comments = r[4].items || [], hist = r[5].items || [], plans = (r[6] && r[6].items) || [];
      var commentTotal = r[4].total != null ? r[4].total : comments.length;
      var stats = $('#profile-stats');
      if (stats) stats.innerHTML =
        [[favs.length, '收藏景点'], [likes.length, '点赞景点'], [commentTotal, '发表评价'], [hist.length, '浏览记录'], [plans.length, '旅行计划']]
          .map(function (x) { return '<div class="stat-card"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('');
      var body = $('#profile-body'); if (!body) return;
      if (tab === 'favorites') {
        var favRoutes = MockData.routes.filter(function (r) { return favRouteIds().indexOf(r.id) >= 0; });
        body.innerHTML =
          '<h2 style="font-size:23px;margin-bottom:20px">收藏的景点</h2>' +
          spotGridOrEmpty(favs, '还没有收藏的景点', '在景点卡片上点书签，把喜欢的地方收进来。') +
          '<h2 style="font-size:23px;margin:44px 0 20px">收藏的路线</h2>' +
          (favRoutes.length
            ? '<div class="route-row">' + favRoutes.map(function (r) {
                return '<article class="route-card reveal" data-route="' + r.id + '">' +
                  '<img src="' + r.img + '" alt="' + esc(r.title) + '" loading="lazy"><div class="shade"></div>' +
                  '<div class="rc-info"><h3>' + esc(r.title) + '</h3><p>' + esc(r.desc) + '</p>' +
                  '<div class="rc-meta"><span class="tag glass-tag">' + icon('calendar', 'sm') + r.days + '</span>' +
                  '<span class="tag glass-tag">' + icon('pin', 'sm') + r.spotIds.length + ' 个景点</span></div></div></article>';
              }).join('') + '</div>'
            : emptyHtml('还没有收藏的路线', '在路线详情页点「收藏路线」，行程灵感就收在这里。'));
        $all('[data-route]', body).forEach(function (el) {
          el.onclick = function () { go('#/route/' + el.getAttribute('data-route')); };
        });
      }
      else if (tab === 'likes') body.innerHTML = spotGridOrEmpty(likes, '还没有点赞的景点', '看到喜欢的风景，就点个赞吧。');
      else if (tab === 'comments') body.innerHTML = comments.length
        ? '<div class="review-grid">' + comments.map(function (c) { return reviewCard(c, true); }).join('') + '</div>'
        : emptyHtml('还没有发表评价', '去景点详情分享你的游览感受。');
      else if (tab === 'history') {
        if (hist.length) {
          var groups = {}, order = [];
          hist.slice().sort(function (a, b) {
            return String(b.viewedAt || '').localeCompare(String(a.viewedAt || ''));
          }).forEach(function (h) {
            var day = String(h.viewedAt || '').slice(0, 10) || '更早';
            if (!groups[day]) { groups[day] = []; order.push(day); }
            groups[day].push(h);
          });
          var todayStr = new Date().toISOString().slice(0, 10);
          body.innerHTML =
            '<div style="display:flex;justify-content:flex-end;margin-bottom:16px"><button class="btn btn-ghost sm" id="hist-clear">' + icon('trash', 'sm') + '清空记录</button></div>' +
            order.map(function (day) {
              return '<section class="hist-group"><h3>' + icon('calendar', 'sm') +
                (day === todayStr ? '今天' : esc(day)) +
                '<span>' + groups[day].length + ' 个景点</span></h3>' +
                '<div class="timeline">' + groups[day].map(function (h) {
                  var s = h.spot || spotById(h.spotId) || { id: h.spotId, name: h.name || h.spotName, imageUrl: h.imageUrl || h.image };
                  return '<div class="tl-item"><div class="tl-card" data-spot="' + s.id + '">' +
                    '<img src="' + esc(UI.spotImg(s)) + '" alt="' + esc(s.name) + '" loading="lazy">' +
                    '<div style="flex:1"><h3 style="font-size:20px">' + esc(s.name) + '</h3>' +
                    '<div style="color:var(--muted);font-size:14px;margin-top:5px">' + icon('clock', 'sm') + ' ' + esc(h.viewedAt || '') + '</div></div>' +
                    icon('chevR') + '</div></div>';
                }).join('') + '</div></section>';
            }).join('');
        } else {
          body.innerHTML = emptyHtml('暂无浏览足迹', '你看过的景点会出现在这里。');
        }
        var clr = $('#hist-clear');
        if (clr) clr.onclick = function () {
          UI.confirmBox('清空浏览记录？', '清空后不可恢复。', '清空', true).then(function (ok) {
            if (ok) Api.clearHistory().then(function () { UI.toast('已清空'); render(); });
          });
        };
      }
      else if (tab === 'plans') renderPlans(body);
      else if (tab === 'settings') renderSettings(body);
      bindCards(body); observeReveals();
    }).catch(function (e) { UI.toast(e.message, true); });
    window.scrollTo(0, 0);
    function spotGridOrEmpty(list, t, d) {
      return list.length ? '<div class="spot-grid">' + list.map(spotCard).join('') + '</div>' : emptyHtml(t, d);
    }
    function emptyHtml(t, d) {
      return '<div class="empty">' + icon('compass') + '<h3>' + t + '</h3><p>' + d + '</p>' +
        '<a class="btn btn-brand sm" style="margin-top:22px" href="#/explore">去探索景点</a></div>';
    }
  }
  function renderPlans(body) {
    body.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:22px;flex-wrap:wrap;gap:12px">' +
      '<h2 style="font-size:25px">我的旅行计划</h2>' +
      '<button class="btn btn-brand sm" id="plan-create">' + icon('plus', 'sm') + '创建计划</button></div>' +
      '<div id="plan-list"><div class="skel" style="height:220px"></div></div>';
    $('#plan-create').onclick = function () { planEditor(null); };
    Api.tripPlans().then(function (r) {
      var plans = r.items || [];
      var list = $('#plan-list'); if (!list) return;
      list.innerHTML = plans.length ? plans.map(function (p) {
        var spots = (p.spots && p.spots.length ? p.spots : (p.spotIds || []).map(spotById).filter(Boolean));
        return '<article class="plan-card"><div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap">' +
          '<div><h3 style="font-size:22px">' + esc(p.name) + '</h3>' +
          '<div style="color:var(--muted);font-size:14px;margin-top:6px;display:flex;gap:16px;flex-wrap:wrap">' +
          '<span>' + icon('calendar', 'sm') + ' ' + esc(p.date || '未定日期') + '</span>' +
          '<span>' + icon('pin', 'sm') + ' ' + spots.length + ' 个景点</span></div>' +
          (p.note ? '<p style="color:var(--muted);margin-top:8px;font-size:14.5px">' + esc(p.note) + '</p>' : '') + '</div>' +
          '<div style="display:flex;gap:9px;align-items:flex-start">' +
          '<button class="btn btn-ghost sm" data-edit-plan="' + p.id + '">' + icon('pencil', 'sm') + '编辑</button>' +
          '<button class="btn btn-ghost sm" data-del-plan="' + p.id + '" style="color:var(--danger)">' + icon('trash', 'sm') + '删除</button></div></div>' +
          '<div class="plan-spots">' + spots.map(function (s, i) {
            return '<div class="plan-spot"><img src="' + esc(UI.spotImg(s)) + '" alt="">' +
              '<div><b>' + esc(s.name) + '</b><div style="font-size:13px;color:var(--muted)">' + esc(UI.regionOf(s)) + ' · ' + esc(s.type) + '</div></div>' +
              '<div class="ops">' +
              '<button data-move="' + p.id + ':' + i + ':-1" aria-label="上移">' + icon('chevL', 'sm') + '</button>' +
              '<button data-move="' + p.id + ':' + i + ':1" aria-label="下移">' + icon('chevR', 'sm') + '</button>' +
              '<button data-remove="' + p.id + ':' + s.id + '" aria-label="移除">' + icon('x', 'sm') + '</button></div></div>';
          }).join('') + '</div></article>';
      }).join('')
        : '<div class="empty">' + icon('route') + '<h3>还没有旅行计划</h3><p>创建你的第一份阜阳行程吧。</p></div>';
      $all('[data-edit-plan]', list).forEach(function (b) {
        b.onclick = function () {
          planEditor(plans.find(function (p) { return p.id === Number(b.getAttribute('data-edit-plan')); }));
        };
      });
      $all('[data-del-plan]', list).forEach(function (b) {
        b.onclick = function () {
          UI.confirmBox('删除这个计划？', '删除后不可恢复。', '删除', true).then(function (ok) {
            if (ok) Api.deleteTripPlan(b.getAttribute('data-del-plan')).then(function () { UI.toast('计划已删除'); render(); });
          });
        };
      });
      $all('[data-move]', list).forEach(function (b) {
        b.onclick = function () {
          var parts = b.getAttribute('data-move').split(':').map(Number);
          var p = plans.find(function (x) { return x.id === parts[0]; });
          var ids = (p.spotIds || []).slice();
          var j = parts[1] + parts[2];
          if (j < 0 || j >= ids.length) return;
          var t = ids[parts[1]]; ids[parts[1]] = ids[j]; ids[j] = t;
          Api.updateTripPlan(p.id, { spotIds: ids }).then(render);
        };
      });
      $all('[data-remove]', list).forEach(function (b) {
        b.onclick = function () {
          var parts = b.getAttribute('data-remove').split(':').map(Number);
          var p = plans.find(function (x) { return x.id === parts[0]; });
          Api.updateTripPlan(p.id, { spotIds: (p.spotIds || []).filter(function (id) { return id !== parts[1]; }) })
            .then(function () { UI.toast('已移除'); render(); });
        };
      });
    }).catch(function (e) { UI.toast(e.message, true); });
  }
  function planEditor(plan) {
    var selected = new Set(plan ? (plan.spotIds || []) : []);
    var close = UI.modal(
      '<h3 style="font-size:21px;margin-bottom:20px">' + (plan ? '编辑旅行计划' : '创建旅行计划') + '</h3>' +
      '<div class="field"><label>计划名称</label><input class="input" id="pe-name" value="' + esc(plan ? plan.name : '') + '" placeholder="例如：周末阜阳慢游"></div>' +
      '<div class="field"><label>出行日期</label><input class="input" id="pe-date" type="date" value="' + esc(plan ? (plan.date || '') : '') + '"></div>' +
      '<div class="field"><label>旅行备注</label><textarea class="input" id="pe-note" rows="2" placeholder="想提醒自己的事……">' + esc(plan ? (plan.note || '') : '') + '</textarea></div>' +
      '<div class="field"><label>选择景点</label><div id="pe-spots" style="display:grid;grid-template-columns:1fr 1fr;gap:9px;max-height:240px;overflow:auto">' +
      state.spots.map(function (s) {
        return '<button type="button" data-pe="' + s.id + '" style="display:flex;gap:10px;align-items:center;padding:8px;border-radius:14px;border:1px solid var(--line);background:#fff;text-align:left">' +
          '<img src="' + esc(UI.spotImg(s)) + '" style="width:48px;height:36px;border-radius:9px;object-fit:cover" alt="">' +
          '<span style="font-size:14px;font-weight:500;color:var(--ink)">' + esc(s.name) + '</span></button>';
      }).join('') + '</div></div>' +
      '<div style="display:flex;gap:12px"><button class="btn btn-ghost" style="flex:1" id="pe-cancel">取消</button>' +
      '<button class="btn btn-brand" style="flex:1" id="pe-save">保存计划</button></div>',
      function (box) {
        function paint() {
          $all('[data-pe]', box).forEach(function (b) {
            var on = selected.has(Number(b.getAttribute('data-pe')));
            b.style.borderColor = on ? 'var(--brand)' : 'var(--line)';
            b.style.background = on ? 'var(--tint)' : '#fff';
          });
        }
        paint();
        $all('[data-pe]', box).forEach(function (b) {
          b.onclick = function () {
            var id = Number(b.getAttribute('data-pe'));
            if (selected.has(id)) selected.delete(id); else selected.add(id);
            paint();
          };
        });
        box.querySelector('#pe-cancel').onclick = close;
        box.querySelector('#pe-save').onclick = function () {
          var name = box.querySelector('#pe-name').value.trim();
          if (!name) { UI.toast('请填写计划名称', true); return; }
          var data = {
            name: name, date: box.querySelector('#pe-date').value,
            note: box.querySelector('#pe-note').value.trim(),
            spotIds: Array.from(selected)
          };
          var p = plan ? Api.updateTripPlan(plan.id, data) : Api.createTripPlan(data);
          p.then(function () { UI.toast('计划已保存'); close(); render(); })
            .catch(function (e) { UI.toast(e.message, true); });
        };
      });
  }
  function renderSettings(body) {
    var u = Api.user();
    body.innerHTML =
      '<div class="settings-card"><h2 style="font-size:24px;margin-bottom:24px">账号设置</h2>' +
      '<div style="display:flex;gap:18px;align-items:center;margin-bottom:26px">' + UI.avatar(u.nickname || u.username, u.avatar, 72) +
      '<div><b style="color:var(--ink);font-size:18px">' + esc(u.nickname || u.username) + '</b>' +
      '<div style="color:var(--muted);font-size:14px">' + esc(u.username) + ' · ' + (u.role === 'admin' ? '管理员' : '旅行者') + '</div>' +
      '<label class="btn btn-ghost sm" style="margin-top:10px;cursor:pointer">更换头像<input type="file" id="set-avatar" accept="image/*" hidden></label></div></div>' +
      '<div class="field"><label>昵称</label><input class="input" id="set-nickname" value="' + esc(u.nickname || '') + '"></div>' +
      '<div class="field"><label>个人签名</label><input class="input" id="set-signature" maxlength="200" value="' + esc(u.signature || '') + '" placeholder="每一次出发，都是新的发现。"></div>' +
      '<button class="btn btn-brand" id="set-save">保存资料</button>' +
      '<hr style="border:0;border-top:1px solid var(--line);margin:34px 0">' +
      '<h3 style="font-size:18px;margin-bottom:18px">修改密码</h3>' +
      '<div class="field"><label>当前密码</label><input class="input" id="set-old" type="password"></div>' +
      '<div class="field"><label>新密码（至少 6 位）</label><input class="input" id="set-new" type="password"></div>' +
      '<button class="btn btn-ink" id="set-pwd">修改密码</button>' +
      '<hr style="border:0;border-top:1px solid var(--line);margin:34px 0">' +
      '<button class="btn btn-ghost" id="set-logout" style="color:var(--danger)">' + icon('logout', 'sm') + '退出登录</button></div>';
    var avatarData = u.avatar || '';
    $('#set-avatar').onchange = function (e) {
      var file = e.target.files[0]; if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { avatarData = reader.result; UI.toast('头像已选择，保存后生效'); };
      reader.readAsDataURL(file);
    };
    $('#set-save').onclick = function () {
      Api.updateMe({
        nickname: $('#set-nickname').value.trim(),
        signature: $('#set-signature').value.trim(),
        avatar: avatarData
      }).then(function (r) {
        if (r.user) Api.setSession(null, r.user);
        UI.toast('资料已保存'); render();
      }).catch(function (e) { UI.toast(e.message, true); });
    };
    $('#set-pwd').onclick = function () {
      Api.changePassword({ oldPassword: $('#set-old').value, newPassword: $('#set-new').value })
        .then(function () { UI.toast('密码已修改'); $('#set-old').value = ''; $('#set-new').value = ''; })
        .catch(function (e) { UI.toast(e.message, true); });
    };
    $('#set-logout').onclick = function () {
      Api.logout().then(function () { UI.toast('已退出登录'); go('#/'); });
    };
  }

  function view404() {
    app.innerHTML = navHtml('', true) +
      '<main class="wrap page-top"><div class="empty">' + icon('compass') +
      '<h3 style="font-size:30px">404 · 这一站还没到</h3><p>你找的页面不存在，或者已经换了个地方。</p>' +
      '<a class="btn btn-brand" style="margin-top:26px" href="#/">回到首页</a></div></main>' + footerHtml();
    bindNav(true);
  }

  /* ---------- 路由（统一 Router 模块） ---------- */
  function render() { Router.navigate(location.hash || '#/'); }

  Router.notFound = view404;
  Router.onError = function (err) {
    app.innerHTML = navHtml('', true) +
      '<main class="wrap page-top"><div class="empty">' + icon('alert') +
      '<h3>页面加载失败</h3><p>' + esc(err && err.message ? err.message : '请稍后重试') + '</p>' +
      '<a class="btn btn-brand sm" style="margin-top:22px" href="#/">回到首页</a></div></main>' + footerHtml();
    bindNav(true);
  };
  Router
    .add('', function () { viewHome(); }, { title: '湖光塔影里，慢看一座城' })
    .add('explore', function (a, params) { viewExplore(params); }, { title: '探索景点' })
    .add('search', function (a, params) { viewExplore(params); }, { title: '搜索' })
    .add('spot/:id', function (a) { viewSpot(a.id); }, { title: '景点详情' })
    .add('routes', function () { viewRoutes(); }, { title: '旅行攻略' })
    .add('route/:id', function (a) { viewRoute(a.id); }, { title: '路线详情' })
    .add('culture', function () { viewCulture(); }, { title: '阜阳文化' })
    .add('culture/:id', function (a) { viewArticle(a.id); }, { title: '文化详情' })
    .add('food', function () { viewCulture('food'); }, { title: '阜阳美食' })
    .add('food/:id', function (a) { viewArticle(a.id); }, { title: '美食详情' })
    .add('article/:id', function (a) { viewArticle(a.id); }, { title: '文化专题' })
    .add('reviews', function () { viewReviews(); }, { title: '游客评价' })
    .add('login', function () { location.href = '/login.html'; })
    .add('register', function () { location.href = '/login.html?tab=register'; })
    .add('profile', function () { viewProfile(); }, { title: '个人中心', auth: 'user' })
    .add('profile/:tab', function (a) { viewProfile(a.tab); }, { title: '个人中心', auth: 'user' })
    .add('favorites', function () { viewProfile('favorites'); }, { title: '我的收藏', auth: 'user' })
    .add('likes', function () { viewProfile('likes'); }, { title: '我的点赞', auth: 'user' })
    .add('my-reviews', function () { viewProfile('comments'); }, { title: '我的评价', auth: 'user' })
    .add('history', function () { viewProfile('history'); }, { title: '浏览足迹', auth: 'user' })
    .add('plans', function () { viewProfile('plans'); }, { title: '旅行计划', auth: 'user' })
    .add('settings', function () { viewProfile('settings'); }, { title: '账号设置', auth: 'user' });

  /* 回到顶部（液态玻璃，滚动 >600 显示） */
  var backTop = document.createElement('button');
  backTop.id = 'back-top'; backTop.className = 'material-regular magnetic';
  backTop.setAttribute('aria-label', '回到顶部');
  backTop.innerHTML = icon('arrowUp');
  backTop.onclick = function () {
    if (window.FX) FX.scrollTopSmooth();
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  if (window.FX) {
    FX.bindCmdkShortcut(function () {
      return loadSpots().then(function () { return { spots: state.spots }; });
    });
  }
  document.body.appendChild(backTop);
  window.addEventListener('scroll', function () {
    backTop.classList.toggle('show', window.scrollY > 600);
  }, { passive: true });

  /* 会话恢复：以服务端 /api/me 为准，失效则清本地缓存 */
  /* 路线/文化/美食：优先后端内容 API，失败用内置 Mock（离线可用） */
  function loadContents() {
    if (!Api.contents) return Promise.resolve();
    var timeout = new Promise(function (res) { setTimeout(res, 1800); });
    var fetchAll = Api.contents().then(function (r) {
      var items = (r && r.items) || [];
      if (!items.length) return;
      var byKind = { route: [], culture: [], food: [] };
      items.forEach(function (it) {
        if (!byKind[it.kind]) return;
        byKind[it.kind].push({
          id: it.id, title: it.title, desc: it.desc || it.subtitle || '',
          body: it.body || '', img: it.img || it.image || '',
          days: it.days || '', tags: it.tags || [], spotIds: it.spotIds || []
        });
      });
      if (byKind.route.length) MockData.routes = byKind.route;
      if (byKind.culture.length) MockData.culture = byKind.culture;
      if (byKind.food.length) MockData.food = byKind.food;
    }).catch(function () { /* 内置内容兜底 */ });
    return Promise.race([fetchAll, timeout]);
  }
  function boot() {
    var session = Api.token()
      ? Api.me().then(function (r) {
          if (r.user) Api.setSession(null, r.user);
        }).catch(function (e) {
          if (e.status === 401) Api.clearSession();
        })
      : Promise.resolve();
    Promise.all([session, loadContents()]).then(function () { Router.start(); });
  }

  /* 开屏展示页：仅首页首次（同会话刷新不重复），深链接/后台/登录不拦截 */
  function maybeSplash() {
    var hash = location.hash || '';
    var isHome = hash === '' || hash === '#' || hash === '#/';
    var forced = /[?&]splash=1/.test(location.search);
    if (!isHome && !forced) return;
    try {
      if (!forced && sessionStorage.getItem('fy_splash_seen')) return;
    } catch (e) { /* sessionStorage 不可用则照常展示一次 */ }
    var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var el = document.createElement('div');
    el.id = 'splash';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '颍上风华开屏，点击进入首页');
    el.innerHTML =
      '<img class="splash-bg" src="/images/hero-2.webp" alt="">' +
      '<div class="splash-shade"></div>' +
      '<div class="splash-tower" id="splash-tower" aria-hidden="true"></div>' +
      '<button type="button" class="splash-skip" id="splash-skip">跳过</button>' +
      '<div class="splash-in">' +
      '<div class="splash-brand">颍上 · Explore Fuyang</div>' +
      '<h1>湖光塔影里，<br>慢看一座城。</h1>' +
      '<p class="splash-sub">湖光、古塔与老街之间，寻找属于你的慢旅行。</p>' +
      '<button type="button" class="splash-enter" id="splash-enter">点击进入 ' + icon('arrowUR', 'sm') + '</button>' +
      '<div class="splash-hint">CLICK TO ENTER</div></div>';
    document.body.appendChild(el);
    document.body.classList.add('splash-lock');
    /* 开屏定版（用户认可）：颍州西湖落日湖景 + 中央天空区粒子塔 + 标题点击进入。
       粒子塔放大加密加亮，落日适配配色（深青塔身 + 金白檐口辉光），塔形清晰。 */
    var towerEl = el.querySelector('#splash-tower');
    var tower = null;
    if (window.Tower) { try { tower = Tower.mount(towerEl, { keepOnRoute: true, density: 2.4, opacity: 1, vivid: true, sunset: true }); } catch (e) { tower = null; } }
    var done = false;
    function enter() {
      if (done) return; done = true;
      try { sessionStorage.setItem('fy_splash_seen', '1'); } catch (e) {}
      document.removeEventListener('keydown', onKey, true);
      el.classList.add('leaving');
      document.body.classList.remove('splash-lock');
      setTimeout(function () {
        if (tower && tower.dispose) tower.dispose();
        if (el.parentNode) el.parentNode.removeChild(el);
      }, reduced ? 220 : 760);
    }
    function onKey(e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation(); enter();
      }
    }
    el.addEventListener('click', enter);
    document.addEventListener('keydown', onKey, true);
    var enterBtn = el.querySelector('#splash-enter');
    if (enterBtn) enterBtn.focus({ preventScroll: true });
  }
  maybeSplash();
  boot();
})();
