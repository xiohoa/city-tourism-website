/* ============================================================
   定稿轮 · 动效与全局体验（05 动效 10 项 / A 命令面板 / B 时间感知 /
   D 深色模式 / E 首次引导）
   铁律：只动 transform/opacity；滚动走 rAF；鼠标 lerp；
   路由离开销毁监听/rAF/Observer；pointer:fine 才启用鼠标类动效；
   prefers-reduced-motion 全降级；页面 hidden 暂停 rAF。
   ============================================================ */
(function (global) {
  'use strict';
  var fine = global.matchMedia && matchMedia('(pointer:fine)').matches;
  var reduced = global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* ================= D 深色模式：跟随系统 + 手动 + 记忆 ================= */
  var THEME_KEY = 'fy_theme'; /* 'light' | 'dark' | '' 跟随系统 */
  function systemDark() {
    return global.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function applyTheme() {
    var pref = '';
    try { pref = localStorage.getItem(THEME_KEY) || ''; } catch (e) {}
    var dark = pref ? pref === 'dark' : systemDark();
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme-pref', pref || 'system');
    if (document.body) document.body.classList.toggle('dark-admin', dark);
    $all('[data-theme-toggle]').forEach(function (b) {
      b.innerHTML = global.UI ? UI.icon(dark ? 'sun' : 'moon') : (dark ? '☀' : '☾');
      b.setAttribute('aria-label', dark ? '切换浅色模式' : '切换深色模式');
      b.title = dark ? '浅色模式' : '深色模式';
    });
    return dark;
  }
  function toggleTheme() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    try { localStorage.setItem(THEME_KEY, dark ? 'light' : 'dark'); } catch (e) {}
    applyTheme();
    if (global.UI) UI.toast(dark ? '已切换浅色模式' : '已切换深色模式');
  }
  if (global.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', applyTheme);
  }

  /* ================= B 时间感知首屏 ================= */
  /* 时间感知只保留极淡色调（key），标题/标签/副文案全天稳定 */
  function daypart(date) {
    var h = (date || new Date()).getHours();
    var key = (h >= 5 && h < 9) ? 'dawn' : (h >= 9 && h < 17) ? 'day' : (h >= 17 && h < 19) ? 'dusk' : 'night';
    return { key: key, tag: '安徽 · 阜阳', title: '湖光塔影里，<br>慢看一座城。',
      sub: '沿着颍河出发，在湖光、古塔与老街之间，慢慢走，慢慢看。' };
  }

  /* ================= 05-5 景深交错入场 ================= */
  var revealObs = null;
  function reveal(root) {
    var els = $all('.reveal:not(.in)', root);
    if (reduced || !('IntersectionObserver' in global)) {
      els.forEach(function (el) { el.classList.add('in', 'no-anim'); });
      return;
    }
    if (revealObs) revealObs.disconnect();
    revealObs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          revealObs.unobserve(e.target);
          /* 入场结束移除 filter，避免长期合成层 */
          setTimeout(function () { e.target.style.filter = 'none'; }, 760);
        }
      });
    }, { threshold: .1, rootMargin: '0px 0px -4% 0px' });
    els.forEach(function (el, i) {
      var rect = el.getBoundingClientRect();
      if (rect.top < global.innerHeight * .92) {
        /* 首屏直接可见，不等滚动 */
        el.classList.add('in');
        el.style.filter = 'none';
        return;
      }
      var isHead = el.classList.contains('sec-head');
      el.style.transitionDelay = (isHead ? 0 : (i % 4) * 70) + 'ms'; /* 同排 60–80ms，标题提前 */
      revealObs.observe(el);
    });
    if (global.Router) Router.onLeave(function () {
      if (revealObs) { revealObs.disconnect(); revealObs = null; }
    });
  }

  /* ================= 05-1 玻璃高光跟随 ================= */
  function bindGlow(root) {
    if (!fine || reduced) return;
    $all('.nav,.hero-card,.searchbar,.user-menu,.cmdk,.glass,.glass-light', root).forEach(function (el) {
      if (el.__glowBound) return;
      el.__glowBound = true;
      var raf = 0, tx = 50, ty = 50, cx = 50, cy = 50;
      function step() {
        cx = lerp(cx, tx, .18); cy = lerp(cy, ty, .18);
        el.style.setProperty('--mx', cx + '%');
        el.style.setProperty('--my', cy + '%');
        if (Math.abs(tx - cx) > .4 || Math.abs(ty - cy) > .4) raf = requestAnimationFrame(step);
        else raf = 0;
      }
      el.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        var r = el.getBoundingClientRect();
        tx = (e.clientX - r.left) / r.width * 100;
        ty = (e.clientY - r.top) / r.height * 100;
        el.classList.add('glow-on');
        if (!raf && !document.hidden) raf = requestAnimationFrame(step);
      });
      el.addEventListener('pointerleave', function () {
        el.classList.remove('glow-on'); /* CSS transition .3s 淡出 */
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      });
    });
  }

  /* ================= 05-3 磁吸 ================= */
  function bindMagnetic(root) {
    if (!fine || reduced) return;
    $all('.magnetic', root).forEach(function (el) {
      if (el.__magBound) return;
      el.__magBound = true;
      var raf = 0, tx = 0, ty = 0, cx = 0, cy = 0;
      function step() {
        cx = lerp(cx, tx, .22); cy = lerp(cy, ty, .22);
        el.style.transform = 'translate(' + cx.toFixed(2) + 'px,' + cy.toFixed(2) + 'px)';
        if (Math.abs(tx - cx) > .1 || Math.abs(ty - cy) > .1) raf = requestAnimationFrame(step);
        else raf = 0;
      }
      function kick() { if (!raf && !document.hidden) raf = requestAnimationFrame(step); }
      el.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        if (Math.abs(dx) > r.width / 2 + 40 || Math.abs(dy) > r.height / 2 + 40) return;
        el.classList.add('mag-on');
        tx = clamp(dx * .28, -6, 6); ty = clamp(dy * .28, -6, 6);
        kick();
      });
      el.addEventListener('pointerleave', function () {
        el.classList.remove('mag-on'); /* 回弹 cubic-bezier(.34,1.56,.64,1) */
        tx = 0; ty = 0; cx = 0; cy = 0;
        el.style.transform = '';
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      });
    });
  }

  /* ================= 05-4 Bento 3D 倾斜 ================= */
  function bindTilt(root) {
    if (!fine || reduced) return;
    $all('.bento-card', root).forEach(function (el) {
      if (el.__tiltBound) return;
      el.__tiltBound = true;
      if (!$('.bento-shine', el)) {
        var shine = document.createElement('span');
        shine.className = 'bento-shine';
        el.appendChild(shine);
      }
      var raf = 0, trx = 0, try_ = 0, crx = 0, cry = 0;
      function step() {
        crx = lerp(crx, trx, .14); cry = lerp(cry, try_, .14);
        el.style.transform = 'perspective(1100px) rotateX(' + crx.toFixed(2) + 'deg) rotateY(' + cry.toFixed(2) + 'deg)';
        var img = el.querySelector(':scope > img');
        if (img) img.style.transform = 'translateZ(14px) scale(1.045)';
        if (Math.abs(trx - crx) > .05 || Math.abs(try_ - cry) > .05) raf = requestAnimationFrame(step);
        else raf = 0;
      }
      el.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - .5;
        var py = (e.clientY - r.top) / r.height - .5;
        try_ = clamp(px * 8, -4, 4);
        trx = clamp(-py * 8, -4, 4);
        el.classList.add('tilting');
        if (!raf && !document.hidden) raf = requestAnimationFrame(step);
      });
      el.addEventListener('pointerleave', function () {
        el.classList.remove('tilting');
        trx = 0; try_ = 0;
        if (!raf && !document.hidden) raf = requestAnimationFrame(step);
        setTimeout(function () {
          if (!el.classList.contains('tilting')) {
            el.style.transform = '';
            var img = el.querySelector(':scope > img');
            if (img) img.style.transform = '';
          }
        }, 520);
      });
    });
  }

  /* ================= 05-6 涟漪 ================= */
  document.addEventListener('pointerdown', function (e) {
    if (reduced) return;
    var host = e.target.closest ? e.target.closest('.btn,.cat-item,.chip-row button,.profile-tabs button') : null;
    if (!host || host.disabled) return;
    host.classList.add('ripple-host');
    var r = host.getBoundingClientRect();
    var d = Math.max(r.width, r.height) * 2.1;
    var span = document.createElement('span');
    span.className = 'ripple';
    span.style.width = span.style.height = d + 'px';
    span.style.left = (e.clientX - r.left - d / 2) + 'px';
    span.style.top = (e.clientY - r.top - d / 2) + 'px';
    host.appendChild(span);
    setTimeout(function () { span.remove(); }, 620); /* 600ms 后移除 DOM */
  }, { passive: true });

  /* ================= 05-2/7 Hero 双层视差 + 滚动深度 ================= */
  function bindHero(hero) {
    if (!hero || hero.__fxBound) return;
    hero.__fxBound = true;
    var slides = $('.hero-slides', hero);
    var inner = $('.hero-inner', hero);
    var glow = $('.hero-glow', hero);
    var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, alive = true;
    function frame() {
      raf = 0;
      if (!alive || document.hidden) return;
      cx = lerp(cx, tx, .08); cy = lerp(cy, ty, .08); /* lerp .06–.1 */
      var sy = global.scrollY || 0;
      var hh = hero.offsetHeight || global.innerHeight;
      var p = clamp(sy / hh, 0, 1);
      if (!reduced) {
        if (slides) slides.style.transform =
          'translate3d(' + (-cx * 8).toFixed(2) + 'px,' + (-cy * 8 + p * hh * .16).toFixed(2) + 'px,0) scale(' + (1.03 - p * .03).toFixed(4) + ')';
        if (inner) {
          inner.style.transform = 'translate3d(' + (cx * 4).toFixed(2) + 'px,' + (cy * 4 - p * 90).toFixed(2) + 'px,0)';
          inner.style.opacity = String(1 - p * .92);
        }
        if (glow) glow.style.transform = 'translate3d(0,' + (p * hh * .25).toFixed(1) + 'px,0)'; /* 光晕 .2–.3 倍速 */
        hero.style.opacity = String(1 - p * .18);
      }
      if (Math.abs(tx - cx) > .002 || Math.abs(ty - cy) > .002) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && alive && !document.hidden) raf = requestAnimationFrame(frame); }
    function onMove(e) {
      if (!fine || reduced || e.pointerType === 'touch') return;
      tx = (e.clientX / global.innerWidth - .5) * 2;
      ty = (e.clientY / global.innerHeight - .5) * 2;
      kick();
    }
    function onLeave() { tx = 0; ty = 0; kick(); } /* 离屏回中 */
    function onScroll() { kick(); }                /* rAF 节流，不劫持滚动 */
    function onVis() { if (!document.hidden) kick(); }
    hero.addEventListener('pointermove', onMove, { passive: true });
    hero.addEventListener('pointerleave', onLeave);
    global.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    kick();
    if (global.Router) Router.onLeave(function () {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      global.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVis);
    });
  }

  /* ================= 05-8 回顶（600ms 平滑） ================= */
  function scrollTopSmooth() {
    if (reduced) { global.scrollTo(0, 0); return; }
    var start = global.scrollY, t0 = performance.now(), dur = 600;
    function step(now) {
      var p = clamp((now - t0) / dur, 0, 1);
      var e = 1 - Math.pow(1 - p, 3);
      global.scrollTo(0, Math.round(start * (1 - e)));
      if (p < 1 && !document.hidden) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ================= 05-9 数字滚动 count-up（真数据） ================= */
  function countUp(root) {
    $all('[data-count]', root).forEach(function (el) {
      if (el.__counted) return;
      el.__counted = true;
      var target = parseFloat(el.getAttribute('data-count')) || 0;
      var dec = (el.getAttribute('data-count').split('.')[1] || '').length;
      if (reduced) { el.textContent = target.toFixed(dec); return; }
      var done = false;
      function run() {
        if (done) return; done = true;
        var t0 = performance.now(), dur = 1000;
        function step(now) {
          var p = clamp((now - t0) / dur, 0, 1);
          var e = 1 - Math.pow(1 - p, 3);
          el.textContent = (target * e).toFixed(dec);
          if (p < 1) requestAnimationFrame(step);
          else el.textContent = target.toFixed(dec);
        }
        requestAnimationFrame(step);
      }
      if ('IntersectionObserver' in global) {
        var io = new IntersectionObserver(function (es) {
          if (es[0].isIntersecting) { io.disconnect(); run(); }
        }, { threshold: .4 });
        io.observe(el);
        if (global.Router) Router.onLeave(function () { io.disconnect(); });
      } else run();
    });
  }

  /* ================= 05-10 卡 → 详情 FLIP（可打断） ================= */
  var flipEl = null, flipTimer = 0;
  function flipToDetail(card, hash) {
    var img = card ? card.querySelector('img') : null;
    if (reduced || !img || !global.Router) { if (hash) Router.navigate(hash); return; }
    if (flipEl) { flipEl.remove(); flipEl = null; clearTimeout(flipTimer); }
    var r = img.getBoundingClientRect();
    flipEl = document.createElement('div');
    flipEl.className = 'flip-ghost';
    flipEl.innerHTML = '<img alt="">';
    flipEl.firstChild.src = img.currentSrc || img.src;
    flipEl.style.left = r.left + 'px'; flipEl.style.top = r.top + 'px';
    flipEl.style.width = r.width + 'px'; flipEl.style.height = r.height + 'px';
    document.body.appendChild(flipEl);
    var vw = global.innerWidth;
    var tw = Math.min(vw * .92, 1320), th = Math.min(global.innerHeight * .62, 560);
    flipEl.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: 'translate(' + ((vw - tw) / 2 - r.left) + 'px,' + (120 - r.top) + 'px) scale(' + (tw / r.width) + ',' + (th / r.height) + ')', opacity: .25 }
    ], { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' });
    Router.navigate(hash);
    flipTimer = setTimeout(function () {
      if (flipEl) { flipEl.remove(); flipEl = null; }
    }, 380);
    /* 打断：任意点击/按键立即移除 */
    function interrupt() {
      if (flipEl) { flipEl.remove(); flipEl = null; }
      clearTimeout(flipTimer);
      document.removeEventListener('pointerdown', interrupt, true);
      document.removeEventListener('keydown', interrupt, true);
    }
    document.addEventListener('pointerdown', interrupt, true);
    document.addEventListener('keydown', interrupt, true);
    setTimeout(function () {
      document.removeEventListener('pointerdown', interrupt, true);
      document.removeEventListener('keydown', interrupt, true);
    }, 420);
  }

  /* ================= A 命令面板 ⌘K / Ctrl+K ================= */
  var RECENT_KEY = 'fy_cmdk_recent';
  var cmdkOpen = false;
  function recentSearches() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch (e) { return []; }
  }
  function pushRecent(label) {
    var list = recentSearches().filter(function (x) { return x !== label; });
    list.unshift(label);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6))); } catch (e) {}
  }
  function openCmdk(getData) {
    if (cmdkOpen) return;
    cmdkOpen = true;
    var esc = global.UI ? UI.esc : function (s) { return String(s || ''); };
    var icon = global.UI ? UI.icon : function () { return ''; };
    var mask = document.createElement('div');
    mask.className = 'cmdk-mask';
    mask.innerHTML =
      '<div class="cmdk material-thick" role="dialog" aria-modal="true" aria-label="快速搜索">' +
      '<div class="cmdk-input">' + icon('search') +
      '<input id="cmdk-q" placeholder="搜索景点、路线、文化、美食或页面…" autocomplete="off">' +
      '<kbd>ESC</kbd></div><div class="cmdk-list" id="cmdk-list"></div></div>';
    document.body.appendChild(mask);
    bindGlow(mask);
    var input = $('#cmdk-q', mask), listEl = $('#cmdk-list', mask);
    var items = [], sel = 0, data = { spots: [] };
    function close() {
      cmdkOpen = false;
      mask.remove();
      document.removeEventListener('keydown', onKey, true);
    }
    function go(hash, label) {
      if (label) pushRecent(label);
      close();
      if (hash.indexOf('#') === 0 && global.Router) Router.navigate(hash);
      else location.href = hash;
    }
    function build(q) {
      q = (q || '').trim();
      var out = [];
      var pages = [
        ['首页', '#/', 'home'], ['探索景点', '#/explore', 'compass'], ['旅行攻略', '#/routes', 'route'],
        ['阜阳文化', '#/culture', 'landmark'], ['特色美食', '#/food', 'sparkle'],
        ['游客评价', '#/reviews', 'message'], ['个人中心', '#/profile', 'user'],
        ['我的收藏', '#/profile/favorites', 'bookmark'], ['旅行计划', '#/profile/plans', 'calendar'],
        ['管理后台', '/admin', 'grid']
      ];
      function hit(text) { return !q || text.indexOf(q) >= 0; }
      if (!q) {
        var rec = recentSearches();
        if (rec.length) out.push({ group: '最近搜索', items: rec.map(function (r) {
          return { label: r, sub: '再次搜索', icon: 'history', act: function () { input.value = r; render(); } };
        }) });
      }
      var spotItems = (data.spots || []).filter(function (s) {
        return hit(s.name) || hit(s.type || '') || hit(global.UI ? UI.regionOf(s) : '');
      }).slice(0, 8).map(function (s) {
        return { label: s.name, sub: (global.UI ? UI.regionOf(s) : '') + ' · ' + (s.type || '') +
          (s.ratingCount ? ' · ★ ' + Number(s.averageRating).toFixed(1) : ''),
          img: global.UI ? UI.spotImg(s) : '', hash: '#/spot/' + s.id };
      });
      if (spotItems.length) out.push({ group: '景点', items: spotItems });
      if (global.MockData) {
        var routeItems = MockData.routes.filter(function (r) { return hit(r.title); }).map(function (r) {
          return { label: r.title, sub: r.days + ' · ' + r.spotIds.length + ' 个景点', img: r.img, hash: '#/route/' + r.id };
        });
        if (routeItems.length) out.push({ group: '旅行路线', items: routeItems });
        var culItems = MockData.culture.filter(function (c) { return hit(c.title); }).map(function (c) {
          return { label: c.title, sub: '阜阳文化', img: c.img, hash: '#/culture/' + c.id };
        });
        if (culItems.length) out.push({ group: '文化', items: culItems });
        var foodItems = MockData.food.filter(function (c) { return hit(c.title); }).map(function (c) {
          return { label: c.title, sub: '特色美食', img: c.img, hash: '#/food/' + c.id };
        });
        if (foodItems.length) out.push({ group: '美食', items: foodItems });
      }
      var pageItems = pages.filter(function (p) { return hit(p[0]); }).map(function (p) {
        return { label: p[0], sub: '页面', icon: p[2], hash: p[1] };
      });
      if (pageItems.length) out.push({ group: '页面', items: pageItems });
      return out;
    }
    function render() {
      var groups = build(input.value);
      items = [];
      groups.forEach(function (g) { g.items.forEach(function (it) { items.push(it); }); });
      sel = clamp(sel, 0, Math.max(0, items.length - 1));
      if (!items.length) {
        listEl.innerHTML = '<div class="cmdk-empty">没有找到「' + esc(input.value) + '」，换个词试试。</div>';
        return;
      }
      var idx = -1;
      listEl.innerHTML = groups.map(function (g) {
        return '<div class="cmdk-group">' + esc(g.group) + '</div>' + g.items.map(function (it) {
          idx++;
          return '<button type="button" class="cmdk-item' + (idx === sel ? ' sel' : '') + '" data-i="' + idx + '">' +
            (it.img ? '<img src="' + esc(it.img) + '" alt="">'
              : '<span class="ci-ic">' + icon(it.icon || 'search') + '</span>') +
            '<span style="flex:1;min-width:0"><b>' + esc(it.label) + '</b><span>' + esc(it.sub || '') + '</span></span>' +
            icon('arrowUR', 'sm') + '</button>';
        }).join('');
      }).join('');
      $all('.cmdk-item', listEl).forEach(function (b) {
        b.addEventListener('pointerenter', function () {
          sel = Number(b.getAttribute('data-i'));
          $all('.cmdk-item', listEl).forEach(function (x, i) { x.classList.toggle('sel', i === sel); });
        });
        b.onclick = function () { pick(Number(b.getAttribute('data-i'))); };
      });
      var selEl = $('.cmdk-item.sel', listEl);
      if (selEl) selEl.scrollIntoView({ block: 'nearest' });
    }
    function pick(i) {
      var it = items[i];
      if (!it) return;
      if (it.act) { it.act(); return; }
      go(it.hash, it.label);
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(sel); }
    }
    document.addEventListener('keydown', onKey, true);
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    input.addEventListener('input', function () { sel = 0; render(); });
    render();
    setTimeout(function () { input.focus(); }, 30);
    if (getData) {
      Promise.resolve(getData()).then(function (d) { data = d || data; if (cmdkOpen) render(); })
        .catch(function () {});
    }
  }
  function bindCmdkShortcut(getData) {
    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        openCmdk(getData);
      }
    });
  }

  /* ================= E 首次引导气泡 ================= */
  var GUIDE_KEY = 'fy_guide_done';
  function maybeGuide(steps, tries) {
    try { if (localStorage.getItem(GUIDE_KEY)) return; } catch (e) { return; }
    /* 开屏未进入前不弹引导，避免遮挡开屏 */
    if (document.getElementById('splash') && (tries || 0) < 40) {
      setTimeout(function () { maybeGuide(steps, (tries || 0) + 1); }, 900);
      return;
    }
    if (global.innerWidth < 560) steps = steps.filter(function (s) { return s.mobile !== false; });
    steps = steps.filter(function (s) { return document.querySelector(s.target); });
    if (!steps.length) return;
    var i = 0, bubble = null, ring = null;
    function cleanup() {
      if (bubble) bubble.remove();
      if (ring) ring.remove();
      bubble = ring = null;
      global.removeEventListener('resize', place);
    }
    function finish() {
      try { localStorage.setItem(GUIDE_KEY, '1'); } catch (e) {}
      cleanup();
    }
    function place() {
      if (!bubble) return;
      var t = document.querySelector(steps[i].target);
      if (!t) { finish(); return; }
      var r = t.getBoundingClientRect();
      ring.style.left = (r.left - 6) + 'px'; ring.style.top = (r.top - 6) + 'px';
      ring.style.width = (r.width + 12) + 'px'; ring.style.height = (r.height + 12) + 'px';
      var bw = Math.min(300, global.innerWidth - 32);
      var left = clamp(r.left + r.width / 2 - bw / 2, 16, global.innerWidth - bw - 16);
      var top = r.bottom + 18;
      if (top + 190 > global.innerHeight) top = Math.max(16, r.top - 206);
      bubble.style.left = left + 'px'; bubble.style.top = top + 'px';
    }
    function show() {
      cleanup();
      ring = document.createElement('div'); ring.className = 'guide-ring';
      bubble = document.createElement('div');
      bubble.className = 'guide-bubble material-thick';
      bubble.setAttribute('role', 'dialog');
      bubble.innerHTML =
        '<h3>' + steps[i].title + '</h3><p>' + steps[i].text + '</p>' +
        '<div class="guide-acts"><span class="guide-dots">' +
        steps.map(function (_, j) { return '<i class="' + (j === i ? 'on' : '') + '"></i>'; }).join('') +
        '</span><button class="btn btn-ghost sm" data-g="skip">跳过</button>' +
        '<button class="btn btn-brand sm" data-g="next">' + (i === steps.length - 1 ? '开始探索' : '下一步') + '</button></div>';
      document.body.appendChild(ring);
      document.body.appendChild(bubble);
      bubble.querySelector('[data-g=skip]').onclick = finish;
      bubble.querySelector('[data-g=next]').onclick = function () {
        i++;
        if (i >= steps.length) finish(); else show();
      };
      global.addEventListener('resize', place);
      place();
    }
    setTimeout(show, 900);
    if (global.Router) Router.onLeave(cleanup);
  }

  /* 页面级统一挂载（每次渲染后调用） */
  function mount(root) {
    root = root || document;
    reveal(root);
    bindGlow(root);
    bindMagnetic(root);
    bindTilt(root);
    countUp(root);
    applyTheme();
    if (global.lucide && lucide.createIcons) {
      try { lucide.createIcons(); } catch (e) { /* lucide 缺失/异常时保留内置图标 */ }
    }
  }

  global.FX = {
    fine: fine, reduced: reduced,
    applyTheme: applyTheme, toggleTheme: toggleTheme,
    daypart: daypart, reveal: reveal, bindGlow: bindGlow,
    bindMagnetic: bindMagnetic, bindTilt: bindTilt, bindHero: bindHero,
    scrollTopSmooth: scrollTopSmooth, countUp: countUp,
    flipToDetail: flipToDetail, openCmdk: openCmdk,
    bindCmdkShortcut: bindCmdkShortcut, maybeGuide: maybeGuide, mount: mount
  };
  applyTheme();
})(window);
