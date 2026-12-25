/* ============================================================
   管理后台：浅色 SaaS 工作台
   数据概览 / 景点 / 评论 / 用户 / 图片 / 轮播推荐 / 攻略 /
   评分 / 备份 / 设置
   ============================================================ */
(function () {
  'use strict';
  var esc = UI.esc, icon = UI.icon;
  var root = document.getElementById('admin-root');
  var state = { spots: [], page: 'dashboard', collapsed: false };

  /* 后台守卫：以服务端 /api/me 会话为准，不只看 localStorage 角色 */
  if (!Api.token()) {
    location.replace('/admin-login?next=' + encodeURIComponent('/admin'));
    return;
  }
  var bootReady = Api.me().then(function (r) {
    if (r.user) Api.setSession(null, r.user);
    if (!r.user || r.user.role !== 'admin') {
      root.innerHTML = '<main class="admin-denied"><div class="empty">' + icon('shield') +
        '<h3>权限不足</h3><p>当前账号不是管理员，无法进入管理后台。</p>' +
        '<div style="display:flex;gap:12px;justify-content:center;margin-top:24px;flex-wrap:wrap">' +
        '<a class="btn btn-brand sm" href="/">返回游客官网</a>' +
        '<button class="btn btn-ghost sm" id="switch-account">切换管理员账号</button></div></div></main>';
      document.getElementById('switch-account').onclick = function () {
        Api.logout().then(function () { location.href = '/admin-login'; });
      };
      return false;
    }
    return true;
  }).catch(function (e) {
    if (e.status === 401) Api.clearSession();
    location.replace('/admin-login?next=' + encodeURIComponent('/admin'));
    return false;
  });
  var MENUS = [
    ['工作台', [['dashboard', 'grid', '数据概览']]],
    ['内容管理', [
      ['spots', 'images', '景点管理'], ['categories', 'list', '分类管理'],
      ['recommend', 'sparkle', '首页推荐'], ['carousel', 'play', '轮播图片'],
      ['routes', 'route', '旅行攻略'], ['culture', 'landmark', '文化与美食']
    ]],
    ['用户运营', [
      ['users', 'users', '用户管理'], ['comments', 'message', '评论管理'],
      ['engagement', 'heart', '点赞收藏'], ['ratings', 'star', '评分统计']
    ]],
    ['系统管理', [
      ['images', 'images', '图片资源库'], ['backup', 'database', '数据备份'],
      ['settings', 'settings', '系统设置']
    ]]
  ];
  var TITLES = {
    dashboard: '数据概览', spots: '景点管理', categories: '分类管理', recommend: '首页推荐',
    carousel: '轮播图片', routes: '旅行攻略', culture: '文化与美食', users: '用户管理',
    comments: '评论管理', engagement: '点赞收藏', ratings: '评分统计',
    images: '图片资源库', backup: '数据备份', settings: '系统设置'
  };
  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function loadSpots() {
    return Api.spots({ page: 1, size: 100, sort: 'recommended' }).then(function (r) {
      state.spots = r.items || []; return state.spots;
    });
  }
  function shell() {
    var u = Api.user();
    root.innerHTML =
      '<div class="admin-shell">' +
      '<aside class="sidebar" id="sidebar">' +
      '<div class="sb-logo">' + UI.logoMark(36) +
      '<span class="lt"><b>颍上</b><span>EXPLORE FUYANG</span></span></div>' +
      '<nav class="sb-nav">' + MENUS.map(function (g) {
        return '<div class="sb-group">' + g[0] + '</div>' + g[1].map(function (m) {
          return '<div class="sb-item' + (state.page === m[0] ? ' on' : '') + '" data-page="' + m[0] + '">' +
            icon(m[1]) + '<span>' + m[2] + '</span></div>';
        }).join('');
      }).join('') + '</nav>' +
      '<div class="sb-foot">' +
      '<a class="sb-item" href="/">' + icon('compass') + '<span>返回官网</span></a>' +
      '<div class="sb-user">' + UI.avatar(u.nickname || u.username, u.avatar, 40) +
      '<div style="flex:1;min-width:0"><b>' + esc(u.nickname || u.username) + '</b><span>管理员</span></div>' +
      '<button class="icon-btn" id="sb-logout" aria-label="退出登录" style="width:38px;height:38px">' + icon('logout', 'sm') + '</button></div>' +
      '</div></aside>' +
      '<div class="admin-main"><header class="topbar">' +
      '<button class="icon-btn" id="collapse-btn" aria-label="折叠菜单">' + icon('panel') + '</button>' +
      '<div><div class="crumb2">颍上风华 · 管理后台</div><h1 id="page-title">' + TITLES[state.page] + '</h1></div>' +
      '<div class="tb-search">' + icon('search', 'sm') + '<input id="global-search" placeholder="搜索景点、用户、评论…"></div>' +
      '<button class="icon-btn" id="theme-btn" aria-label="深色模式">' + icon('moon') + '</button>' +
      '<button class="icon-btn" id="bell-btn" aria-label="通知">' + icon('bell') + '</button>' +
      UI.avatar(u.nickname || u.username, u.avatar, 42) +
      '</header><main class="admin-content" id="admin-content"></main></div></div>';
    $all('[data-page]').forEach(function (el) {
      el.onclick = function () {
        state.page = el.getAttribute('data-page');
        $('#sidebar').classList.remove('open');
        shell(); renderPage();
      };
    });
    $('#sb-logout').onclick = function () {
      Api.logout().then(function () { location.href = '/admin-login'; });
    };
    $('#collapse-btn').onclick = function () {
      if (window.innerWidth <= 860) $('#sidebar').classList.toggle('open');
      else { state.collapsed = !state.collapsed; $('#sidebar').classList.toggle('collapsed', state.collapsed); }
    };
    var themeBtn = $('#theme-btn');
    themeBtn.setAttribute('data-theme-toggle', '');
    if (window.FX) FX.applyTheme();
    themeBtn.onclick = function () { if (window.FX) FX.toggleTheme(); };
    $('#bell-btn').onclick = function () { UI.toast('暂无新的系统通知'); };
    $('#global-search').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && this.value.trim()) {
        state.page = 'spots'; state.spotKeyword = this.value.trim();
        shell(); renderPage();
      }
    });
  }
  function head(title, desc, actions) {
    return '<div class="page-head"><div><h2>' + title + '</h2><p>' + desc + '</p></div>' +
      '<div style="display:flex;gap:11px;flex-wrap:wrap">' + (actions || '') + '</div></div>';
  }
  var chartInstances = [];
  function trackChart(chart) { if (chart) chartInstances.push(chart); return chart; }
  function disposeCharts() {
    chartInstances.forEach(function (ch) { try { ch.dispose(); } catch (e) {} });
    chartInstances = [];
  }
  function echartsReady() { return typeof window.echarts !== 'undefined' && !!window.echarts.init; }
  function renderPage() {
    disposeCharts();
    var c = $('#admin-content');
    c.innerHTML = '<div class="skel" style="height:340px"></div>';
    var fn = {
      dashboard: pageDashboard, spots: pageSpots, categories: pageCategories,
      recommend: function () { pageToggleList('recommended', '首页推荐', '控制哪些景点出现在首页精选与推荐位。'); },
      carousel: function () { pageToggleList('carousel', '轮播图片', '控制首页首屏轮播与推荐卡片的景点。'); },
      routes: pageRoutes, culture: pageCulture, users: pageUsers, comments: pageComments,
      engagement: pageEngagement, ratings: pageRatings, images: pageImages,
      backup: pageBackup, settings: pageSettings
    }[state.page];
    Promise.resolve(fn(c)).catch(function (e) {
      c.innerHTML = '<div class="empty">' + icon('alert') + '<h3>加载失败</h3><p>' + esc(e.message) + '</p></div>';
    });
  }

  /* ---------- 图表（原生 SVG，无第三方依赖） ---------- */
  function sparkline(data, color) {
    var max = Math.max.apply(null, data), min = Math.min.apply(null, data);
    var pts = data.map(function (v, i) {
      return (i * 76 / (data.length - 1)).toFixed(1) + ',' + (30 - (v - min) / Math.max(1, max - min) * 24).toFixed(1);
    }).join(' ');
    return '<svg class="spark" width="76" height="34" viewBox="0 0 76 34"><polyline points="' + pts +
      '" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function areaChart(data, labels) {
    var W = 720, H = 250, P = 34;
    var max = Math.max.apply(null, data) * 1.15;
    var pts = data.map(function (v, i) {
      return [P + i * (W - P * 2) / (data.length - 1), H - 30 - v / max * (H - 66)];
    });
    var line = pts.map(function (p, i) {
      if (i === 0) return 'M' + p[0].toFixed(1) + ',' + p[1].toFixed(1);
      var prev = pts[i - 1], cx = (prev[0] + p[0]) / 2;
      return 'C' + cx.toFixed(1) + ',' + prev[1].toFixed(1) + ' ' + cx.toFixed(1) + ',' + p[1].toFixed(1) +
        ' ' + p[0].toFixed(1) + ',' + p[1].toFixed(1);
    }).join(' ');
    var grid = [0, .25, .5, .75, 1].map(function (f) {
      var y = H - 30 - f * (H - 66);
      return '<line x1="' + P + '" y1="' + y + '" x2="' + (W - P) + '" y2="' + y + '" stroke="#EDF2F6"/>' +
        '<text x="' + (P - 8) + '" y="' + (y + 4) + '" font-size="11" fill="#9DB0BE" text-anchor="end">' + Math.round(max * f) + '</text>';
    }).join('');
    var xlabels = labels.map(function (l, i) {
      if (data.length > 10 && i % 5 !== 0) return '';
      return '<text x="' + pts[i][0] + '" y="' + (H - 8) + '" font-size="11" fill="#9DB0BE" text-anchor="middle">' + l + '</text>';
    }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto" role="img" aria-label="浏览量趋势图">' +
      '<defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#14A89A" stop-opacity=".28"/><stop offset="1" stop-color="#14A89A" stop-opacity="0"/></linearGradient></defs>' +
      grid + '<path d="' + line + ' L' + pts[pts.length - 1][0] + ',' + (H - 30) + ' L' + P + ',' + (H - 30) + ' Z" fill="url(#ag)"/>' +
      '<path d="' + line + '" fill="none" stroke="#14A89A" stroke-width="2.6" stroke-linecap="round"/>' +
      pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.6" fill="#fff" stroke="#14A89A" stroke-width="2.4"/>'; }).join('') +
      xlabels + '</svg>';
  }
  var CAT_COLORS = ['#14A89A', '#3478F6', '#FFB547', '#8B7CF0', '#FF7A90', '#5FB878'];
  function donut(dist, total) {
    var cats = Object.keys(dist), R = 74, C = 2 * Math.PI * R, offset = 0;
    var segs = cats.map(function (cat, i) {
      var frac = total ? dist[cat] / total : 0;
      var seg = '<circle cx="100" cy="100" r="' + R + '" fill="none" stroke="' + CAT_COLORS[i % 6] +
        '" stroke-width="24" stroke-dasharray="' + Math.max(0, frac * C - 3) + ' ' + C +
        '" stroke-dashoffset="' + (-offset * C) + '" transform="rotate(-90 100 100)" stroke-linecap="round"/>';
      offset += frac;
      return seg;
    }).join('');
    return '<div style="display:flex;gap:26px;align-items:center;flex-wrap:wrap">' +
      '<svg width="200" height="200" viewBox="0 0 200 200" style="flex:none">' + segs +
      '<text x="100" y="96" text-anchor="middle" font-size="34" font-weight="650" fill="#10202D">' + total + '</text>' +
      '<text x="100" y="120" text-anchor="middle" font-size="12.5" fill="#778593">景点总数</text></svg>' +
      '<div class="legend" style="flex:1;min-width:150px;margin:0">' + cats.map(function (cat, i) {
        return '<div><i style="background:' + CAT_COLORS[i % 6] + '"></i>' + esc(cat) + '<b>' + dist[cat] + '</b></div>';
      }).join('') + '</div></div>';
  }
  /* ---------- 数据概览 ---------- */
  function pageDashboard(c) {
    return Promise.all([loadSpots(), Api.stats(),
      Api.allComments({ page: 1, size: 5, sort: 'new' }),
      Api.operations().catch(function () { return { items: [] }; })]).then(function (r) {
      var st = r[1], comments = r[2].items || [], ops = (r[3].items || []).slice(0, 6);
      var today = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
      var top = (st.topSpots || st.hotTop5 || []).slice(0, 5);
      var dist = st.categoryDistribution || st.byCategory || {};
      /* 历史趋势只用后端真数据；无历史字段时明确「暂无历史数据」，不绘制演示曲线 */
      var trend = st.trend || st.viewsTrend || st.history || st.dailyViews || null;
      var trendDays = [], trendVals = [];
      if (Array.isArray(trend)) {
        trend.forEach(function (t) {
          if (t && typeof t === 'object') {
            trendDays.push(String(t.date || t.day || '').slice(5));
            trendVals.push(Number(t.views != null ? t.views : (t.value || 0)));
          }
        });
      }
      var hasTrend = trendVals.length >= 2;
      c.innerHTML =
        head('欢迎回来，管理员', '今天是 ' + today + '，这里是阜阳文旅平台的运营概况（含演示种子数据）。',
          '<a class="btn btn-ghost sm" href="/">' + icon('eye', 'sm') + '返回官网</a>' +
          '<button class="btn btn-brand sm" id="dash-add">' + icon('plus', 'sm') + '新增景点</button>') +
        '<div class="stat-grid">' +
        statCard('images', '景点总数', st.spotCount, '六大分类在营') +
        statCard('users', '注册用户', st.userCount, '含管理员账号') +
        statCard('eye', '累计浏览', st.totalViews, '全部景点浏览之和') +
        statCard('message', '游客评价', st.commentCount, '平均 ' + Number(st.averageRating || 0).toFixed(1) + ' 分') +
        statCard('heart', '累计点赞', st.totalLikes, '全部景点点赞之和') +
        statCard('bookmark', '累计收藏', st.totalFavorites, '全部景点收藏之和') +
        statCard('share', '累计转发', st.totalShares, '全部景点转发之和') +
        statCard('message', '评价回复', st.replyCount,
          '评论获赞 ' + Number(st.commentLikeTotal || 0).toLocaleString() + ' 次') +
        '</div>' +
        '<div class="dash-grid">' +
         '<section class="card card-pad"><div class="card-head"><div><h3>互动趋势</h3><p>' +
        (hasTrend ? '近 6 个月评论与浏览足迹（演示种子数据）' : '暂无历史数据，积累记录后自动生成') + '</p></div></div>' +
        (hasTrend
          ? '<div id="trend-chart" style="height:260px"></div>'
          : '<div class="empty" style="padding:52px 20px">' + icon('chart') +
            '<h3>暂无历史数据</h3><p>当前累计浏览 ' + Number(st.totalViews || 0).toLocaleString() +
            ' 次；后端提供按日统计后，这里会显示真实趋势图。</p></div>') +
        '</section>' +
        '<section class="card card-pad"><div class="card-head"><div><h3>景点分类分布</h3><p>六大分类占比（真实数据）</p></div></div>' +
        '<div id="cat-chart"></div></section></div>' +
        '<section class="card card-pad" style="margin-top:22px"><div class="card-head"><div><h3>评分分布</h3>' +
        '<p>全部 ' + st.commentCount + ' 条评价的星级构成，点击柱子查看该星级评价</p></div></div>' +
        '<div id="rating-chart" style="height:240px"></div></section>' +
        '<div class="dash-grid2">' +
        '<section class="card card-pad"><div class="card-head"><h3>热门景点 TOP 5</h3>' +
        '<button class="more-link" data-goto="spots" style="font-size:14px">全部景点 ' + icon('arrowUR', 'sm') + '</button></div>' +
        (top.length ? top.map(function (s, i) {
          var full = state.spots.find(function (x) { return x.id === s.id; }) || s;
          return '<div class="rank-row"><span class="rk' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</span>' +
            '<img src="' + esc(UI.spotImg(full)) + '" alt="">' +
            '<div><b>' + esc(s.name) + '</b><span>' + esc(s.type || full.type || '') + '</span></div>' +
            '<div class="nums">浏览 ' + (s.viewCount || 0) + '<br>点赞 ' + (s.likeCount || 0) + ' · 收藏 ' + (s.favoriteCount || 0) + '</div></div>';
        }).join('') : '<p style="color:var(--muted)">暂无景点数据</p>') + '</section>' +
        '<section class="card card-pad"><div class="card-head"><h3>最新游客评价</h3>' +
        '<button class="more-link" data-goto="comments" style="font-size:14px">全部评价 ' + icon('arrowUR', 'sm') + '</button></div>' +
        (comments.length ? comments.map(function (cm) {
          return '<div class="mini-comment">' + UI.avatar(cm.nickname, '', 40) + '<div style="flex:1;min-width:0">' +
            '<b>' + esc(cm.nickname) + '</b> <span>· ' + esc(cm.spotName || '') + '</span> ' + UI.stars(cm.rating) +
            (cm.hidden ? ' <span class="tag" style="background:#F1F5F9;color:var(--muted)">已隐藏</span>' : '') +
            '<p>' + esc(cm.content) + '</p><span>' + esc(cm.createdAt || '') +
            ' · 点赞 ' + (cm.likeCount || 0) + ' · 回复 ' + (cm.replyCount || 0) + '</span></div></div>';
        }).join('') : '<p style="color:var(--muted)">暂无评价</p>') + '</section></div>' +
        '<section class="card card-pad" style="margin-top:22px"><div class="card-head"><h3>最近操作记录</h3></div>' +
        (ops.length ? '<div class="op-timeline">' + ops.map(function (o) {
          return '<div class="op-item"><b>' + esc(o.action || '') + '</b> ' + esc(o.target || o.detail || '') +
            '<span>' + esc(o.username || '') + ' · ' + esc(o.createdAt || '') + '</span></div>';
        }).join('') + '</div>' : '<p style="color:var(--muted)">暂无操作记录，新增或修改景点后会出现在这里。</p>') +
        '</section>';
      function statCard(ic, label, num, note) {
        return '<section class="card stat-card2"><div class="sc-ic">' + icon(ic) + '</div>' +
          '<div class="label">' + label + '</div>' +
          '<div class="num" data-count="' + Number(num || 0) + '">0</div>' +
          '<div class="trend">' + note + '</div></section>';
      }
      if (window.FX) FX.countUp(c);
      /* 分类分布：ECharts 本地图表，缺失时 SVG 降级 */
      var catBox = $('#cat-chart');
      if (catBox && echartsReady()) {
        catBox.style.height = '260px';
        var chart = trackChart(echarts.init(catBox));
        chart.setOption({
          tooltip: { trigger: 'item' },
          legend: { bottom: 0, textStyle: { color: '#778593' } },
          color: CAT_COLORS,
          series: [{
            type: 'pie', radius: ['46%', '72%'], center: ['50%', '44%'],
            itemStyle: { borderColor: '#fff', borderWidth: 3, borderRadius: 8 },
            label: { formatter: '{b} {c}' },
            data: Object.keys(dist).map(function (k) { return { name: k, value: dist[k] }; })
          }]
        });
      } else if (catBox) {
        catBox.innerHTML = donut(dist, st.spotCount || state.spots.length);
      }
      if (hasTrend) {
        var trendBox = $('#trend-chart');
        if (trendBox && echartsReady()) {
          var tc = trackChart(echarts.init(trendBox));
          tc.setOption({
            tooltip: { trigger: 'axis' },
            grid: { left: 44, right: 18, top: 26, bottom: 34 },
            xAxis: { type: 'category', data: trendDays, boundaryGap: false },
            yAxis: { type: 'value' },
            series: [{
              type: 'line', smooth: true, data: trendVals, symbolSize: 7,
              lineStyle: { color: '#14A89A', width: 3 }, itemStyle: { color: '#14A89A' },
              areaStyle: { color: 'rgba(20,168,154,.16)' }
            }]
          });
        } else if (trendBox) {
          trendBox.innerHTML = areaChart(trendVals, trendDays);
        }
      }
      var rBox = $('#rating-chart');
      if (rBox && echartsReady()) {
        var rd = st.ratingDistribution || {};
        var rc = trackChart(echarts.init(rBox));
        rc.setOption({
          tooltip: { trigger: 'item', formatter: '{b}：{c} 条（{d}%）' },
          grid: { left: 44, right: 18, top: 26, bottom: 34 },
          xAxis: { type: 'category', data: ['5 星', '4 星', '3 星', '2 星', '1 星'] },
          yAxis: { type: 'value' },
          series: [{ type: 'bar', barWidth: '46%',
            data: [5, 4, 3, 2, 1].map(function (n) { return rd[String(n)] || 0; }),
            itemStyle: { color: '#14A89A', borderRadius: [8, 8, 0, 0] },
            label: { show: true, position: 'top' } }]
        });
        rc.on('click', function (params) {
          state.commentRating = String(5 - params.dataIndex);
          state.page = 'comments'; shell(); renderPage();
        });
      }
      $('#dash-add').onclick = function () { openSpotDrawer(null); };
      $all('[data-goto]').forEach(function (b) {
        b.onclick = function () { state.page = b.getAttribute('data-goto'); shell(); renderPage(); };
      });
    });
  }

  /* ---------- 景点管理 ---------- */
  var FEATURE_LABEL = {
    '园林景点': '园林风格', '红色旅游': '历史事件', '古桥古塔': '建造年代',
    '历史古迹': '文化特色', '人文场馆': '展陈特色', '生态景区': '生态特色'
  };
  function pageSpots(c) {
    var f = { keyword: state.spotKeyword || '', type: '', region: '', openStatus: '', page: 1, size: 10 };
    state.spotKeyword = '';
    var selected = new Set();
    c.innerHTML =
      head('景点管理', '管理所有景点、开放信息与推荐内容。',
        '<button class="btn btn-ghost sm" id="sp-refresh">' + icon('refresh', 'sm') + '刷新</button>' +
        '<button class="btn btn-ghost sm" id="sp-batch" disabled style="color:var(--danger)">' + icon('trash', 'sm') + '批量删除</button>' +
        '<button class="btn btn-brand sm" id="sp-add">' + icon('plus', 'sm') + '新增景点</button>') +
      '<div class="toolbar">' +
      '<div class="t-search">' + icon('search', 'sm') + '<input id="sp-keyword" placeholder="搜索景点名称" value="' + esc(f.keyword) + '"></div>' +
      '<select id="sp-type"><option value="">全部分类</option>' + MockData.categories.slice(1).map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select>' +
      '<select id="sp-region"><option value="">全部地区</option>' + MockData.regions.slice(1).map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select>' +
      '<select id="sp-status"><option value="">开放状态</option>' + ['正常开放', '暂时关闭', '信息待确认'].map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select>' +
      '</div><div id="sp-table"><div class="skel" style="height:420px"></div></div>';
    $('#sp-add').onclick = function () { openSpotDrawer(null); };
    $('#sp-refresh').onclick = function () { draw(); UI.toast('已刷新'); };
    $('#sp-batch').onclick = function () {
      UI.confirmBox('批量删除 ' + selected.size + ' 个景点？', '删除后不可恢复，请谨慎操作。', '确认删除', true).then(function (ok) {
        if (!ok) return;
        Promise.all(Array.from(selected).map(function (id) { return Api.deleteSpot(id); }))
          .then(function () { UI.toast('已批量删除'); selected.clear(); draw(); })
          .catch(function (e) { UI.toast(e.message, true); });
      });
    };
    var deb;
    $('#sp-keyword').addEventListener('input', function (e) {
      clearTimeout(deb);
      deb = setTimeout(function () { f.keyword = e.target.value.trim(); f.page = 1; draw(); }, 400);
    });
    $('#sp-type').onchange = function (e) { f.type = e.target.value; f.page = 1; draw(); };
    $('#sp-region').onchange = function (e) { f.region = e.target.value; f.page = 1; draw(); };
    $('#sp-status').onchange = function (e) { f.openStatus = e.target.value; f.page = 1; draw(); };
    function draw() {
      return Api.spots({ keyword: f.keyword, type: f.type, region: f.region, openStatus: f.openStatus, page: 1, size: 100 })
        .then(function (r) {
          var list = r.items || [];
          state.spots = list;
          var pages = Math.max(1, Math.ceil(list.length / f.size));
          if (f.page > pages) f.page = pages;
          var items = list.slice((f.page - 1) * f.size, f.page * f.size);
          var box = $('#sp-table'); if (!box) return;
          box.innerHTML =
            '<div class="card table-wrap"><table class="data"><thead><tr>' +
            '<th><input type="checkbox" class="check" id="check-all" aria-label="全选"></th>' +
            '<th>编号</th><th>景点</th><th>分类</th><th>地区</th><th>门票</th><th>评分</th><th>开放状态</th><th>首页推荐</th><th>更新时间</th><th>操作</th>' +
            '</tr></thead><tbody>' +
            (items.length ? items.map(function (s) {
              var stCls = s.openStatus === '正常开放' ? '' : s.openStatus === '暂时关闭' ? ' closed' : ' pending';
              return '<tr><td><input type="checkbox" class="check row-check" data-id="' + s.id + '"' + (selected.has(s.id) ? ' checked' : '') + '></td>' +
                '<td>' + s.id + '</td>' +
                '<td><div style="display:flex;gap:13px;align-items:center"><img class="thumb" src="' + esc(UI.spotImg(s)) + '" alt="">' +
                '<div><b class="name">' + esc(s.name) + '</b><div style="font-size:12.5px;color:var(--muted)">浏览 ' + (s.viewCount || 0) + ' · 点赞 ' + (s.likeCount || 0) + '</div></div></div></td>' +
                '<td><span class="tag">' + esc(s.type) + '</span></td>' +
                '<td>' + esc(UI.regionOf(s)) + '</td>' +
                '<td>' + esc(UI.ticketLabel(s)) + '</td>' +
                '<td>' + (s.ratingCount ? '<span style="color:var(--star);font-weight:700">★</span> ' + Number(s.averageRating).toFixed(1) : '<span style="color:var(--muted)">暂无</span>') + '</td>' +
                '<td><span class="status-dot' + stCls + '"><i></i>' + esc(s.openStatus || '信息待确认') + '</span></td>' +
                '<td><button class="switch' + (s.recommended ? ' on' : '') + '" data-rec="' + s.id + '" aria-label="首页推荐开关"></button></td>' +
                '<td style="color:var(--muted);font-size:13px">' + esc((s.updatedAt || '').slice(0, 10) || '—') + '</td>' +
                '<td><div class="row-acts">' +
                '<button data-view="' + s.id + '" title="查看详情">' + icon('eye', 'sm') + '</button>' +
                '<button data-edit="' + s.id + '" title="编辑">' + icon('pencil', 'sm') + '</button>' +
                '<button data-del="' + s.id + '" class="danger" title="删除">' + icon('trash', 'sm') + '</button>' +
                '</div></td></tr>';
            }).join('')
              : '<tr><td colspan="11"><div class="empty">' + icon('compass') + '<h3>暂无景点</h3><p>调整筛选条件，或新增一个景点。</p></div></td></tr>') +
            '</tbody></table></div>' +
            '<div class="table-foot"><span>共 ' + list.length + ' 条记录</span>' +
            '<div style="display:flex;gap:14px;align-items:center"><label>每页 ' +
            '<select id="sp-size" style="height:40px;border:1px solid var(--line);border-radius:11px;padding:0 10px;background:#fff">' +
            [10, 20, 50].map(function (n) { return '<option' + (n === f.size ? ' selected' : '') + '>' + n + '</option>'; }).join('') +
            '</select> 条</label><div class="pager2">' +
            '<button data-p="' + (f.page - 1) + '"' + (f.page === 1 ? ' disabled' : '') + '>' + icon('chevL', 'sm') + '</button>' +
            Array.from({ length: pages }, function (_, i) {
              return '<button data-p="' + (i + 1) + '" class="' + (i + 1 === f.page ? 'on' : '') + '">' + (i + 1) + '</button>';
            }).join('') +
            '<button data-p="' + (f.page + 1) + '"' + (f.page === pages ? ' disabled' : '') + '>' + icon('chevR', 'sm') + '</button>' +
            '</div></div></div>';
          var batchBtn = $('#sp-batch');
          function syncBatch() {
            batchBtn.disabled = selected.size === 0;
            batchBtn.style.opacity = selected.size ? '1' : '.5';
          }
          syncBatch();
          $('#check-all').onchange = function () {
            items.forEach(function (s) { if (this.checked) selected.add(s.id); else selected.delete(s.id); }, this);
            draw();
          };
          $all('.row-check', box).forEach(function (cb) {
            cb.onchange = function () {
              var id = Number(cb.getAttribute('data-id'));
              if (cb.checked) selected.add(id); else selected.delete(id);
              syncBatch();
            };
          });
          $all('[data-rec]', box).forEach(function (sw) {
            sw.onclick = function () {
              var s = list.find(function (x) { return x.id === Number(sw.getAttribute('data-rec')); });
              Api.updateSpot(s.id, { recommended: !s.recommended }).then(function () {
                s.recommended = !s.recommended;
                sw.classList.toggle('on', s.recommended);
                UI.toast(s.recommended ? '已设为首页推荐' : '已取消首页推荐');
              }).catch(function (e) { UI.toast(e.message, true); });
            };
          });
          $all('[data-view]', box).forEach(function (b) {
            b.onclick = function () { window.open('/#/spot/' + b.getAttribute('data-view'), '_blank'); };
          });
          $all('[data-edit]', box).forEach(function (b) {
            b.onclick = function () {
              openSpotDrawer(list.find(function (x) { return x.id === Number(b.getAttribute('data-edit')); }), draw);
            };
          });
          $all('[data-del]', box).forEach(function (b) {
            b.onclick = function () {
              var s = list.find(function (x) { return x.id === Number(b.getAttribute('data-del')); });
              UI.confirmBox('确定删除「' + s.name + '」？', '删除后不可恢复，请谨慎操作。', '确认删除', true).then(function (ok) {
                if (ok) Api.deleteSpot(s.id).then(function () { UI.toast('景点已删除'); draw(); })
                  .catch(function (e) { UI.toast(e.message, true); });
              });
            };
          });
          $('#sp-size').onchange = function (e) { f.size = Number(e.target.value); f.page = 1; draw(); };
          $all('[data-p]', box).forEach(function (b) {
            b.onclick = function () { f.page = Number(b.getAttribute('data-p')); draw(); };
          });
        });
    }
    return draw();
  }

  /* 新增 / 编辑 Drawer */
  function openSpotDrawer(spot, afterSave) {
    var isEdit = !!spot;
    var imgFile = null, imgRemoved = false;
    var mask = document.createElement('div'); mask.className = 'drawer-mask';
    var drawer = document.createElement('div'); drawer.className = 'drawer';
    var type = spot ? spot.type : '园林景点';
    drawer.innerHTML =
      '<div class="drawer-head"><h3>' + (isEdit ? '编辑景点' : '新增景点') + '</h3>' +
      '<button class="icon-btn" id="dr-close" aria-label="关闭">' + icon('x') + '</button></div>' +
      '<div class="drawer-body"><form id="spot-form" novalidate>' +
      '<div class="form-sec">基础信息</div><div class="form-grid">' +
      fld('id', '景点编号', 'number', spot ? spot.id : '', isEdit ? 'readonly' : 'placeholder="请输入景点编号"') +
      fld('name', '景点名称', 'text', spot ? spot.name : '', 'maxlength="80" placeholder="请输入景点名称"') +
      '<div class="field"><label>所属分类</label><select class="input" id="dr-type">' +
      MockData.categories.slice(1).map(function (t) {
        return '<option' + (t === type ? ' selected' : '') + '>' + t + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>所在地区</label><select class="input" id="dr-region">' +
      MockData.regions.slice(1).map(function (t) {
        return '<option' + (spot && UI.regionOf(spot) === t ? ' selected' : '') + '>' + t + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field full"><label>详细地址</label><input class="input" id="dr-address" maxlength="150" value="' +
      esc(spot ? spot.address : '') + '" placeholder="请输入详细地址"></div></div>' +
      '<div class="form-sec">开放信息</div><div class="form-grid">' +
      '<div class="field"><label>门票价格（元，0 = 以景区公告为准）</label>' +
      '<input class="input" id="dr-ticket" type="number" min="0" step="0.01" value="' + (spot ? spot.ticketPrice : 0) + '"></div>' +
      '<div class="field"><label>开放状态</label><select class="input" id="dr-status">' +
      ['正常开放', '暂时关闭', '信息待确认'].map(function (t) {
        return '<option' + (spot && spot.openStatus === t ? ' selected' : '') + '>' + t + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field full"><label>开放时间</label><input class="input" id="dr-open" maxlength="100" value="' +
      esc(spot ? spot.openTime : '以景区公告为准') + '"></div></div>' +
      '<div class="form-sec">景点内容</div><div class="form-grid">' +
      '<div class="field"><label id="dr-feature-label">' + FEATURE_LABEL[type] + '</label>' +
      '<input class="input" id="dr-feature" maxlength="100" value="' + esc(spot ? (spot.feature || '') : '') + '" placeholder="根据分类填写"></div>' +
      '<div class="field"><label>景点标签（逗号分隔）</label>' +
      '<input class="input" id="dr-tags" maxlength="200" value="' + esc(spot ? (spot.tags || '') : '') + '" placeholder="自然风光,湖泊,休闲"></div>' +
      '<div class="field full"><label>景点详细介绍</label>' +
      '<textarea class="input" id="dr-desc" rows="4" maxlength="2000" placeholder="介绍这个景点……">' +
      esc(spot ? (spot.description || '') : '') + '</textarea></div></div>' +
      '<div class="form-sec">图片资源</div><div id="dr-img-zone"></div>' +
      '<div class="form-sec">推荐设置</div>' +
      toggleRow('dr-recommended', '首页推荐', '出现在首页精选与推荐位', spot && spot.recommended) +
      toggleRow('dr-carousel', '轮播展示', '出现在首页首屏轮播', spot && spot.carousel) +
      '<div class="field" style="margin-top:16px"><label>推荐排序（数字越小越靠前）</label>' +
      '<input class="input" id="dr-sort" type="number" min="0" value="' + (spot ? (spot.sortOrder || 0) : 0) + '"></div>' +
      '<div class="form-sec">地图坐标（须核实后填写，留空为未录入）</div><div class="form-grid">' +
      '<div class="field"><label>经度 longitude</label><input class="input" id="dr-lng" type="number" step="any" value="' + (spot && spot.longitude ? spot.longitude : '') + '" placeholder="如 115.xxxxxx"></div>' +
      '<div class="field"><label>纬度 latitude</label><input class="input" id="dr-lat" type="number" step="any" value="' + (spot && spot.latitude ? spot.latitude : '') + '" placeholder="如 32.xxxxxx"></div></div>' +
      '</form></div>' +
      '<div class="drawer-foot"><button class="btn btn-ghost" style="flex:1" id="dr-cancel">取消</button>' +
      '<button class="btn btn-brand" style="flex:1" id="dr-save">保存景点</button></div>';
    document.body.appendChild(mask); document.body.appendChild(drawer);
    function fld(id, label, type2, value, extra) {
      return '<div class="field" id="fld-' + id + '"><label>' + label + '</label>' +
        '<input class="input" id="dr-' + id + '" type="' + type2 + '" value="' + esc(value) + '" ' + (extra || '') + '>' +
        '<div class="hint"></div></div>';
    }
    function toggleRow(id, title, desc, on) {
      return '<div class="toggle-row"><div><b>' + title + '</b><span>' + desc + '</span></div>' +
        '<button type="button" class="switch' + (on ? ' on' : '') + '" id="' + id + '" aria-label="' + title + '"></button></div>';
    }
    function close() { mask.remove(); drawer.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    mask.onclick = close;
    document.addEventListener('keydown', onKey);
    drawer.querySelector('#dr-close').onclick = close;
    drawer.querySelector('#dr-cancel').onclick = close;
    ['dr-recommended', 'dr-carousel'].forEach(function (id) {
      drawer.querySelector('#' + id).onclick = function () { this.classList.toggle('on'); };
    });
    drawer.querySelector('#dr-type').onchange = function () {
      drawer.querySelector('#dr-feature-label').textContent = FEATURE_LABEL[this.value] || '特色信息';
    };
    function paintImgZone(src) {
      var zone = drawer.querySelector('#dr-img-zone');
      if (src) {
        zone.innerHTML = '<div class="upload-preview"><img src="' + esc(src) + '" alt="景点图片预览">' +
          '<div class="up-acts"><button type="button" class="btn btn-white sm" id="img-change">更换图片</button>' +
          '<button type="button" class="btn sm" id="img-remove" style="background:rgba(190,40,50,.92);color:#fff">删除</button></div></div>' +
          '<input type="file" id="img-file" accept="image/*" hidden>';
      } else {
        zone.innerHTML = '<div class="upload-zone" id="img-drop">' + icon('upload') +
          '<div style="font-weight:600;color:var(--ink)">点击上传或拖拽图片到此处</div>' +
          '<div style="font-size:13px;margin-top:5px">支持 JPG、PNG，不超过 5MB</div></div>' +
          '<input type="file" id="img-file" accept="image/*" hidden>';
      }
      var fileInput = zone.querySelector('#img-file');
      function pick() { fileInput.click(); }
      var drop = zone.querySelector('#img-drop');
      if (drop) {
        drop.onclick = pick;
        drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('drag'); };
        drop.ondragleave = function () { drop.classList.remove('drag'); };
        drop.ondrop = function (e) {
          e.preventDefault(); drop.classList.remove('drag');
          if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
        };
      }
      var change = zone.querySelector('#img-change');
      if (change) change.onclick = pick;
      var remove = zone.querySelector('#img-remove');
      if (remove) remove.onclick = function () { imgFile = null; imgRemoved = true; paintImgZone(''); };
      fileInput.onchange = function () { if (this.files[0]) setFile(this.files[0]); };
      function setFile(file) {
        if (file.size > 5 * 1024 * 1024) { UI.toast('图片超过 5MB', true); return; }
        imgFile = file; imgRemoved = false;
        paintImgZone(URL.createObjectURL(file));
      }
    }
    paintImgZone(spot ? UI.spotImg(spot) : '');
    drawer.querySelector('#dr-save').onclick = function () {
      var btn = this;
      var id = Number(drawer.querySelector('#dr-id').value);
      var name = drawer.querySelector('#dr-name').value.trim();
      var valid = true;
      function err(fid, msg) {
        var f = drawer.querySelector('#fld-' + fid);
        if (f) { f.classList.toggle('invalid', !!msg); f.querySelector('.hint').textContent = msg || ''; }
        if (msg) valid = false;
      }
      err('id', !isEdit && (!id || id <= 0) ? '编号必须为正整数'
        : !isEdit && state.spots.some(function (s) { return s.id === id; }) ? '编号已存在，请更换' : '');
      err('name', name ? '' : '景点名称不能为空');
      if (!valid) return;
      var data = {
        id: id, name: name, type: drawer.querySelector('#dr-type').value,
        region: drawer.querySelector('#dr-region').value,
        address: drawer.querySelector('#dr-address').value.trim(),
        ticketPrice: Number(drawer.querySelector('#dr-ticket').value || 0),
        openStatus: drawer.querySelector('#dr-status').value,
        openTime: drawer.querySelector('#dr-open').value.trim() || '以景区公告为准',
        feature: drawer.querySelector('#dr-feature').value.trim(),
        tags: drawer.querySelector('#dr-tags').value.trim(),
        description: drawer.querySelector('#dr-desc').value.trim(),
        recommended: drawer.querySelector('#dr-recommended').classList.contains('on'),
        carousel: drawer.querySelector('#dr-carousel').classList.contains('on'),
        sortOrder: Number(drawer.querySelector('#dr-sort').value || 0),
        longitude: Number(drawer.querySelector('#dr-lng').value || 0),
        latitude: Number(drawer.querySelector('#dr-lat').value || 0)
      };
      btn.disabled = true; btn.textContent = '保存中…';
      var flow = isEdit ? Api.updateSpot(spot.id, data) : Api.createSpot(data);
      flow.then(function () {
        if (imgFile) {
          var form = new FormData();
          form.append('file', imgFile);
          return Api.uploadImage(id, form);
        }
      }).then(function () {
        UI.toast(isEdit ? '景点已更新' : '景点已新增');
        close();
        if (afterSave) afterSave(); else renderPage();
      }).catch(function (e) {
        btn.disabled = false; btn.textContent = '保存景点';
        UI.toast(e.message, true);
      });
    };
  }

  /* ---------- 分类 / 推荐 / 轮播 / 攻略 / 文化 ---------- */
  function pageCategories(c) {
    return loadSpots().then(function () {
      var cats = MockData.categories.slice(1);
      c.innerHTML = head('分类管理', '六大景点分类与数量分布。') +
        '<div class="stat-grid" style="grid-template-columns:repeat(3,1fr)">' + cats.map(function (cat, i) {
          var n = state.spots.filter(function (s) { return s.type === cat; }).length;
          return '<section class="card stat-card2"><div class="sc-ic" style="background:' + CAT_COLORS[i] + '1F;color:' + CAT_COLORS[i] + '">' +
            icon(UI.CAT_ICON[cat]) + '</div><div class="label">' + cat + '</div>' +
            '<div class="num">' + n + '</div><div class="trend" style="color:var(--muted)">特色字段：' + FEATURE_LABEL[cat] + '</div></section>';
        }).join('') + '</div>';
    });
  }
  function pageToggleList(field, title, desc) {
    var c = $('#admin-content');
    return loadSpots().then(function () {
      c.innerHTML = head(title, desc) +
        '<section class="card card-pad">' + state.spots.map(function (s) {
          return '<div class="rank-row"><img src="' + esc(UI.spotImg(s)) + '" alt="">' +
            '<div><b>' + esc(s.name) + '</b><span>' + esc(UI.regionOf(s)) + ' · ' + esc(s.type) + ' · 排序 ' + (s.sortOrder || 0) + '</span></div>' +
            '<div style="margin-left:auto"><button class="switch' + (s[field] ? ' on' : '') + '" data-toggle="' + s.id + '" aria-label="' + title + '开关"></button></div></div>';
        }).join('') + '</section>';
      $all('[data-toggle]', c).forEach(function (sw) {
        sw.onclick = function () {
          var s = state.spots.find(function (x) { return x.id === Number(sw.getAttribute('data-toggle')); });
          var patch = {}; patch[field] = !s[field];
          Api.updateSpot(s.id, patch).then(function () {
            s[field] = !s[field]; sw.classList.toggle('on', s[field]);
            UI.toast('已更新');
          }).catch(function (e) { UI.toast(e.message, true); });
        };
      });
    });
  }
  function contentOverrides() {
    try { return JSON.parse(localStorage.getItem('fy_content_overrides') || '{}'); }
    catch (e) { return {}; }
  }
  function saveContentOverride(item, patch) {
    var all = contentOverrides();
    all[item.id] = Object.assign({}, all[item.id] || {}, patch);
    localStorage.setItem('fy_content_overrides', JSON.stringify(all));
    Object.assign(item, patch);
  }
  function editContent(item, kind, after) {
    var isRoute = kind === 'routes';
    var close = UI.modal(
      '<h3 style="font-size:20px;margin-bottom:6px">编辑' + (isRoute ? '路线' : kind === 'culture' ? '文化专题' : '美食专题') + '</h3>' +
      '<p style="color:var(--muted);font-size:13.5px;margin-bottom:20px">保存后通过内容接口同步到游客端。</p>' +
      '<div class="field"><label>标题</label><input class="input" id="ce-title" value="' + esc(item.title) + '"></div>' +
      '<div class="field"><label>简介</label><textarea class="input" id="ce-desc" rows="2">' + esc(item.desc || '') + '</textarea></div>' +
      (isRoute
        ? '<div class="field"><label>推荐时长</label><input class="input" id="ce-days" value="' + esc(item.days || '') + '"></div>' +
          '<div class="field"><label>标签（逗号分隔）</label><input class="input" id="ce-tags" value="' + esc((item.tags || []).join('，')) + '"></div>'
        : '<div class="field"><label>正文</label><textarea class="input" id="ce-body" rows="6">' + esc(item.body || '') + '</textarea></div>') +
      '<div style="display:flex;gap:12px"><button class="btn btn-ghost" style="flex:1" id="ce-cancel">取消</button>' +
      '<button class="btn btn-ghost" id="ce-reset" style="color:var(--danger)">恢复默认</button>' +
      '<button class="btn btn-brand" style="flex:1" id="ce-save">保存</button></div>',
      function (box) {
        box.querySelector('#ce-cancel').onclick = close;
        box.querySelector('#ce-reset').onclick = function () {
          var all = contentOverrides();
          delete all[item.id];
          localStorage.setItem('fy_content_overrides', JSON.stringify(all));
          UI.toast('已恢复默认，刷新页面后生效');
          close(); if (after) after();
        };
        box.querySelector('#ce-save').onclick = function () {
          var patch = {
            title: box.querySelector('#ce-title').value.trim(),
            desc: box.querySelector('#ce-desc').value.trim()
          };
          if (!patch.title) { UI.toast('请填写标题', true); return; }
          if (isRoute) {
            patch.days = box.querySelector('#ce-days').value.trim();
            patch.tags = box.querySelector('#ce-tags').value.split(/[,，]/)
              .map(function (t) { return t.trim(); }).filter(Boolean);
          } else {
            patch.body = box.querySelector('#ce-body').value.trim();
          }
          var kindMap = { routes: 'route', culture: 'culture', food: 'food' };
          var payload = Object.assign({}, patch, {
            kind: kindMap[kind], img: item.img,
            spotIds: item.spotIds || [], tags: patch.tags || item.tags || [],
            body: patch.body != null ? patch.body : (item.body || '')
          });
          Api.updateContent(item.id, payload).then(function () {
            Object.assign(item, patch);
            var all = contentOverrides(); delete all[item.id];
            localStorage.setItem('fy_content_overrides', JSON.stringify(all));
            UI.toast('已保存并同步到游客端');
            close(); if (after) after();
          }).catch(function () {
            saveContentOverride(item, patch);
            UI.toast('接口保存失败，已暂存本机浏览器', true);
            close(); if (after) after();
          });
        };
      });
  }
  function contentCard(x, kind) {
    return '<section class="card img-card"><div class="im"><img src="' + x.img + '" alt="" loading="lazy"></div>' +
      '<div class="im-body"><b>' + esc(x.title) + '</b>' +
      '<span>' + esc(kind === 'routes' ? x.days + ' · ' + x.spotIds.length + ' 个景点' : x.desc) + '</span>' +
      (kind === 'routes' ? '<p style="font-size:13.5px;color:var(--muted);margin-top:7px">' + esc(x.desc) + '</p>' : '') +
      '<button class="btn btn-ghost sm" style="margin-top:13px" data-edit-content="' + kind + ':' + x.id + '">' +
      icon('pencil', 'sm') + '编辑</button></div></section>';
  }
  function bindContentEdit(c, rerender) {
    $all('[data-edit-content]', c).forEach(function (b) {
      b.onclick = function () {
        var parts = b.getAttribute('data-edit-content').split(':');
        var item = (MockData[parts[0]] || []).find(function (x) { return x.id === parts[1]; });
        if (item) editContent(item, parts[0], rerender);
      };
    });
  }
  function loadAdminContents() {
    if (!Api.adminContents) return Promise.resolve();
    return Api.adminContents().then(function (r) {
      var items = (r && r.items) || [];
      if (!items.length) return;
      var byKind = { route: [], culture: [], food: [] };
      items.forEach(function (it) {
        if (!byKind[it.kind]) return;
        byKind[it.kind].push({
          id: it.id, title: it.title, desc: it.desc || it.subtitle || '',
          body: it.body || '', img: it.img || it.image || '',
          days: it.days || '', tags: it.tags || [], spotIds: it.spotIds || [],
          enabled: it.enabled !== false
        });
      });
      if (byKind.route.length) MockData.routes = byKind.route;
      if (byKind.culture.length) MockData.culture = byKind.culture;
      if (byKind.food.length) MockData.food = byKind.food;
    }).catch(function () { /* 内置内容兜底 */ });
  }
  function pageRoutes(c) {
    return loadAdminContents().then(function () {
    c.innerHTML = head('旅行攻略', '首页与路线页展示的推荐路线，可编辑标题、简介、时长与标签。') +
      '<div class="img-grid" style="grid-template-columns:repeat(3,1fr)">' +
      MockData.routes.map(function (r) { return contentCard(r, 'routes'); }).join('') + '</div>';
    bindContentEdit(c, function () { pageRoutes(c); });
    });
  }
  function pageCulture(c) {
    return loadAdminContents().then(function () {
    c.innerHTML = head('文化与美食', '文化专题与特色美食内容，可编辑标题、简介与正文。') +
      '<h3 style="font-size:18px;margin:6px 0 16px">阜阳文化</h3><div class="img-grid">' +
      MockData.culture.map(function (x) { return contentCard(x, 'culture'); }).join('') + '</div>' +
      '<h3 style="font-size:18px;margin:30px 0 16px">特色美食</h3><div class="img-grid">' +
      MockData.food.map(function (x) { return contentCard(x, 'food'); }).join('') + '</div>';
    bindContentEdit(c, function () { pageCulture(c); });
    });
  }

  /* ---------- 评论管理（服务端分页 + 搜索 + 星级/景点/排序筛选） ---------- */
  function pageComments(c) {
    var f = {
      keyword: '', rating: state.commentRating || '', spotId: '', sort: 'new',
      page: 1, size: 10, total: 0
    };
    state.commentRating = '';
    c.innerHTML = head('评论管理', '查看与管理全部游客评价（含隐藏状态）。') +
      '<div class="stat-grid" id="cm-stats"></div>' +
      '<div class="toolbar"><div class="t-search">' + icon('search', 'sm') +
      '<input id="cm-keyword" placeholder="搜索评价内容、昵称或景点名"></div>' +
      '<select id="cm-spot" aria-label="按景点筛选"><option value="">全部景点</option></select>' +
      '<select id="cm-rating" aria-label="按星级筛选"><option value="">全部评分</option>' +
      [5, 4, 3, 2, 1].map(function (n) {
        return '<option value="' + n + '"' + (f.rating === String(n) ? ' selected' : '') + '>' + n + ' 星</option>';
      }).join('') +
      '</select>' +
      '<select id="cm-sort" aria-label="排序">' +
      [['new', '最新'], ['hot', '热门'], ['high', '评分最高'], ['low', '评分最低']].map(function (o) {
        return '<option value="' + o[0] + '"' + (f.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') +
      '</select></div><div id="cm-list"><div class="skel" style="height:320px"></div></div>';
    loadSpots().then(function () {
      var sel = $('#cm-spot');
      if (sel) sel.innerHTML = '<option value="">全部景点</option>' + state.spots.map(function (sp) {
        return '<option value="' + sp.id + '">' + esc(sp.name) + '（' + (sp.ratingCount || 0) + '）</option>';
      }).join('');
    }).catch(function () {});
    var deb;
    $('#cm-keyword').addEventListener('input', function (e) {
      clearTimeout(deb);
      deb = setTimeout(function () { f.keyword = e.target.value.trim(); f.page = 1; draw(); }, 400);
    });
    $('#cm-rating').onchange = function (e) { f.rating = e.target.value; f.page = 1; draw(); };
    $('#cm-spot').onchange = function (e) { f.spotId = e.target.value; f.page = 1; draw(); };
    $('#cm-sort').onchange = function (e) { f.sort = e.target.value; f.page = 1; draw(); };
    function draw() {
      return Promise.all([
        Api.stats().catch(function () { return {}; }),
        Api.allComments({
          page: f.page, size: f.size, sort: f.sort,
          spotId: f.spotId || undefined, star: f.rating || undefined,
          keyword: f.keyword || undefined
        })
      ]).then(function (r) {
        var st = r[0] || {}, list = r[1].items || [];
        f.total = r[1].total != null ? r[1].total : list.length;
        if (r[1].page) f.page = r[1].page;
        var pages = Math.max(1, Math.ceil(f.total / f.size));
        if (!list.length && f.total > 0 && f.page > pages) { f.page = pages; return draw(); }
        var rd = st.ratingDistribution || {};
        $('#cm-stats').innerHTML =
          [['message', '评价总数', Number(st.commentCount || 0).toLocaleString()],
           ['star', '综合评分', Number(st.averageRating || 0).toFixed(1)],
           ['sparkle', '五星好评', Number(rd['5'] || 0).toLocaleString()],
           ['heart', '回复 / 评论获赞',
             Number(st.replyCount || 0).toLocaleString() + ' / ' + Number(st.commentLikeTotal || 0).toLocaleString()]
          ].map(function (x) {
            return '<section class="card stat-card2"><div class="sc-ic">' + icon(x[0]) + '</div>' +
              '<div class="label">' + x[1] + '</div><div class="num">' + x[2] + '</div></section>';
          }).join('');
        $('#cm-list').innerHTML = (list.length ? list.map(function (cm) {
          return '<article class="card comment-admin">' + UI.avatar(cm.nickname, '', 46) +
            '<div style="flex:1;min-width:0"><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">' +
            '<b style="color:var(--ink)">' + esc(cm.nickname) + '</b>' +
            '<a href="/#/spot/' + cm.spotId + '" target="_blank" style="color:var(--brand-deep);font-weight:600;font-size:14px">' + esc(cm.spotName || '') + '</a>' +
            UI.stars(cm.rating) +
            (cm.hidden ? '<span class="tag" style="background:#F1F5F9;color:var(--muted)">已隐藏</span>' : '') + '</div>' +
            '<p style="margin-top:7px;line-height:1.7' + (cm.hidden ? ';opacity:.55' : '') + '">' + esc(cm.content) + '</p>' +
            (cm.imageUrl ? '<img class="cm-photo" src="' + esc(cm.imageUrl) + '" alt="评价配图" loading="lazy">' : '') +
            '<div style="font-size:12.5px;color:var(--faint);margin-top:8px">' + esc(cm.createdAt || '') + ' · 评论 #' + cm.commentId +
            ' · 点赞 ' + (cm.likeCount || 0) + ' · 回复 ' + (cm.replyCount || 0) +
            (cm.hidden ? ' · <b>已隐藏（游客端不可见）</b>' : '') + '</div></div>' +
            '<div style="display:flex;gap:8px;flex:none">' +
            '<button class="icon-btn" data-hide-comment="' + cm.commentId + '" data-hidden="' + (cm.hidden ? '1' : '') +
            '" title="' + (cm.hidden ? '恢复显示' : '隐藏评论') + '" style="background:var(--tint);color:var(--brand-deep)">' +
            icon(cm.hidden ? 'eye' : 'eyeOff', 'sm') + '</button>' +
            '<button class="icon-btn" data-del-comment="' + cm.commentId + '" title="删除评论" style="color:var(--danger);background:#FDECEC">' + icon('trash', 'sm') + '</button></div></article>';
        }).join('')
          : '<div class="card"><div class="empty">' + icon('message') + '<h3>暂无评论</h3><p>调整筛选条件试试。</p></div></div>') +
          '<div class="table-foot"><span>共 ' + f.total + ' 条评价 · 第 ' + f.page + ' / ' + pages + ' 页</span>' +
          '<div class="pager2">' +
          '<button data-cm-p="' + (f.page - 1) + '"' + (f.page <= 1 ? ' disabled' : '') + ' aria-label="上一页">' + icon('chevL', 'sm') + '</button>' +
          pagerNums(f.page, pages).map(function (n) {
            return n === '…'
              ? '<button disabled>…</button>'
              : '<button data-cm-p="' + n + '" class="' + (n === f.page ? 'on' : '') + '">' + n + '</button>';
          }).join('') +
          '<button data-cm-p="' + (f.page + 1) + '"' + (f.page >= pages ? ' disabled' : '') + ' aria-label="下一页">' + icon('chevR', 'sm') + '</button>' +
          '</div></div>';
        $all('[data-cm-p]').forEach(function (b) {
          b.onclick = function () {
            var p = Number(b.getAttribute('data-cm-p'));
            if (p >= 1 && p <= pages && p !== f.page) { f.page = p; draw(); }
          };
        });
        $all('[data-hide-comment]').forEach(function (b) {
          b.onclick = function () {
            var hidden = !b.getAttribute('data-hidden');
            Api.hideComment(b.getAttribute('data-hide-comment'), hidden)
              .then(function () { UI.toast(hidden ? '评论已隐藏，游客端不可见' : '评论已恢复显示'); draw(); })
              .catch(function (e) { UI.toast('隐藏失败：' + e.message, true); });
          };
        });
        $all('[data-del-comment]').forEach(function (b) {
          b.onclick = function () {
            UI.confirmBox('删除这条评论？', '删除后不可恢复，其回复也会一并删除。', '确认删除', true).then(function (ok) {
              if (ok) Api.deleteComment(b.getAttribute('data-del-comment'))
                .then(function () { UI.toast('评论已删除'); draw(); })
                .catch(function (e) { UI.toast(e.message, true); });
            });
          };
        });
      });
    }
    function pagerNums(cur, pages) {
      if (pages <= 7) return Array.from({ length: pages }, function (_, i) { return i + 1; });
      var nums = [1];
      if (cur > 3) nums.push('…');
      for (var n = Math.max(2, cur - 1); n <= Math.min(pages - 1, cur + 1); n++) nums.push(n);
      if (cur < pages - 2) nums.push('…');
      nums.push(pages);
      return nums;
    }
    return draw();
  }
  /* ---------- 用户管理 ---------- */
  function pageUsers(c) {
    var keyword = '';
    c.innerHTML = head('用户管理', '注册游客与管理员账号（不展示密码）。') +
      '<div class="toolbar"><div class="t-search">' + icon('search', 'sm') +
      '<input id="us-keyword" placeholder="按用户名或昵称搜索"></div></div>' +
      '<div id="us-table"><div class="skel" style="height:360px"></div></div>';
    var deb;
    $('#us-keyword').addEventListener('input', function (e) {
      clearTimeout(deb);
      deb = setTimeout(function () { keyword = e.target.value.trim(); draw(); }, 400);
    });
    function draw() {
      return Api.users().then(function (r) {
        var users = (r.items || []).filter(function (u) {
          return !keyword || u.username.indexOf(keyword) >= 0 || (u.nickname || '').indexOf(keyword) >= 0;
        });
        $('#us-table').innerHTML =
          '<div class="card table-wrap"><table class="data" style="min-width:860px"><thead><tr>' +
          '<th>用户</th><th>用户名</th><th>角色</th><th>注册时间</th><th>收藏</th><th>评价</th><th>账号状态</th><th>操作</th>' +
          '</tr></thead><tbody>' + users.map(function (u) {
            var cc = u.commentCount != null ? u.commentCount : 0;
            return '<tr><td><div style="display:flex;gap:12px;align-items:center">' + UI.avatar(u.nickname || u.username, u.avatar, 42) +
              '<b class="name">' + esc(u.nickname || u.username) + '</b></div></td>' +
              '<td>' + esc(u.username) + '</td>' +
              '<td><span class="tag"' + (u.role === 'admin' ? ' style="background:#FFF3D9;color:#B97E10"' : '') + '>' +
              (u.role === 'admin' ? '管理员' : '游客') + '</span></td>' +
              '<td style="color:var(--muted)">' + esc((u.createdAt || '').slice(0, 10) || '—') + '</td>' +
              '<td>' + (u.favorites || []).length + '</td><td>' + cc + '</td>' +
              '<td><span class="status-dot' + (u.disabled ? ' closed' : '') + '"><i></i>' + (u.disabled ? '已停用' : '正常') + '</span></td>' +
              '<td><div class="row-acts">' +
              '<button data-user-comments="' + esc(u.username) + '" title="查看评价">' + icon('message', 'sm') + '</button>' +
              (u.role !== 'admin'
                ? '<button data-user-toggle="' + esc(u.username) + '" data-disabled="' + (u.disabled ? '1' : '') + '" title="' + (u.disabled ? '启用账号' : '停用账号') + '">' + icon(u.disabled ? 'checkCircle' : 'shield', 'sm') + '</button>' +
                  '<button data-user-reset="' + esc(u.username) + '" title="重置密码">' + icon('refresh', 'sm') + '</button>'
                : '') +
              '</div></td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<div class="table-foot"><span>共 ' + users.length + ' 个用户</span></div>';
        $all('[data-user-comments]').forEach(function (b) {
          b.onclick = function () {
            var name = b.getAttribute('data-user-comments');
            UI.modal('<h3 style="font-size:20px;margin-bottom:16px">' + esc(name) + ' 的评价</h3>' +
              '<div id="user-comments-body"><div class="skel" style="height:160px"></div></div>');
            Api.allComments({ userId: name, page: 1, size: 50, sort: 'new' }).then(function (r) {
              var mine = r.items || [], body = document.getElementById('user-comments-body');
              if (!body) return;
              body.innerHTML =
                '<p style="color:var(--muted);font-size:13.5px;margin-bottom:10px">共 ' +
                (r.total != null ? r.total : mine.length) + ' 条（含回复）</p>' +
                (mine.length ? mine.map(function (cm) {
                  return '<div class="mini-comment"><div style="flex:1"><b>' + esc(cm.spotName || '') + '</b> ' +
                    (cm.parentId ? '<span class="tag">回复</span>' : UI.stars(cm.rating)) +
                    (cm.hidden ? ' <span class="tag" style="background:#F1F5F9;color:var(--muted)">已隐藏</span>' : '') +
                    '<p>' + esc(cm.content) + '</p><span>' + esc(cm.createdAt || '') +
                    ' · 点赞 ' + (cm.likeCount || 0) + ' · 回复 ' + (cm.replyCount || 0) + '</span></div></div>';
                }).join('') : '<p style="color:var(--muted)">该用户还没有发表评价。</p>');
            }).catch(function (e) {
              var body = document.getElementById('user-comments-body');
              if (body) body.innerHTML = '<p style="color:var(--muted)">加载失败：' + esc(e.message) + '</p>';
            });
          };
        });
        $all('[data-user-reset]').forEach(function (b) {
          b.onclick = function () {
            var name = b.getAttribute('data-user-reset');
            var close = UI.modal(
              '<h3 style="font-size:20px;margin-bottom:8px">重置「' + esc(name) + '」的密码</h3>' +
              '<p style="color:var(--muted);font-size:14.5px;line-height:1.75;margin-bottom:20px">' +
              '设定新密码后旧密码立即失效，该用户需重新登录。请把新密码告知用户。</p>' +
              '<div class="field"><label>新密码（至少 6 位）</label>' +
              '<div style="display:flex;gap:10px"><input class="input" id="reset-pwd" style="flex:1" autocomplete="off">' +
              '<button class="btn btn-ghost sm" id="reset-gen" style="height:52px">随机生成</button></div></div>' +
              '<div style="display:flex;gap:12px"><button class="btn btn-ghost" style="flex:1" id="reset-cancel">取消</button>' +
              '<button class="btn btn-brand" style="flex:1" id="reset-ok">确认重置</button></div>',
              function (box) {
                var input = box.querySelector('#reset-pwd');
                function gen() {
                  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
                  var out = '';
                  for (var i = 0; i < 10; i++) out += chars[Math.floor(Math.random() * chars.length)];
                  input.value = out;
                }
                gen();
                box.querySelector('#reset-gen').onclick = gen;
                box.querySelector('#reset-cancel').onclick = close;
                box.querySelector('#reset-ok').onclick = function () {
                  var pwd = input.value.trim();
                  if (pwd.length < 6) { UI.toast('新密码至少 6 位', true); return; }
                  this.disabled = true;
                  Api.resetUserPassword(name, pwd).then(function () {
                    UI.toast('密码已重置，请把新密码告知「' + name + '」');
                    close();
                  }).catch(function (e) { UI.toast('重置失败：' + e.message, true); });
                };
              });
          };
        });
        $all('[data-user-toggle]').forEach(function (b) {
          b.onclick = function () {
            var name = b.getAttribute('data-user-toggle');
            var disabling = !b.getAttribute('data-disabled');
            UI.confirmBox((disabling ? '停用' : '启用') + '账号「' + name + '」？',
              disabling ? '停用后该用户将无法登录。' : '启用后该用户可正常登录。',
              disabling ? '停用' : '启用', disabling).then(function (ok) {
              if (ok) Api.setUserStatus(name, disabling)
                .then(function () { UI.toast(disabling ? '账号已停用' : '账号已启用'); draw(); })
                .catch(function (e) { UI.toast(e.message, true); });
            });
          };
        });
      });
    }
    return draw();
  }

  /* ---------- 点赞收藏 / 评分统计 ---------- */
  function pageEngagement(c) {
    return Promise.all([loadSpots(), Api.stats()]).then(function (r) {
      var st = r[1];
      var sorted = state.spots.slice().sort(function (a, b) {
        return (b.likeCount + b.favoriteCount) - (a.likeCount + a.favoriteCount);
      });
      c.innerHTML = head('点赞收藏', '游客互动数据概览。') +
        '<div class="stat-grid">' +
        [['heart', '点赞总数', st.likeTotal != null ? st.likeTotal : st.totalLikes],
         ['bookmark', '收藏总数', st.favoriteTotal != null ? st.favoriteTotal : st.totalFavorites],
         ['share', '转发总数', st.totalShares],
         ['eye', '浏览总数', st.totalViews]].map(function (x) {
          return '<section class="card stat-card2"><div class="sc-ic">' + icon(x[0]) + '</div>' +
            '<div class="label">' + x[1] + '</div><div class="num">' + Number(x[2] || 0).toLocaleString() + '</div></section>';
        }).join('') + '</div>' +
        '<section class="card card-pad" style="margin-bottom:22px"><div class="card-head"><h3>各景点互动量</h3></div>' +
        '<div id="engage-chart"></div></section>' +
        '<section class="card card-pad"><div class="card-head"><h3>互动排行</h3></div>' +
        sorted.map(function (s, i) {
          return '<div class="rank-row"><span class="rk' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</span>' +
            '<img src="' + esc(UI.spotImg(s)) + '" alt=""><div><b>' + esc(s.name) + '</b><span>' + esc(s.type) + '</span></div>' +
            '<div class="nums">点赞 ' + (s.likeCount || 0) + ' · 收藏 ' + (s.favoriteCount || 0) +
            '<br>转发 ' + (s.shareCount || 0) + ' · 浏览 ' + (s.viewCount || 0) + '</div></div>';
        }).join('') + '</section>';
      var box = document.getElementById('engage-chart');
      if (box && echartsReady()) {
        box.style.height = '300px';
        var chart = trackChart(echarts.init(box));
        chart.setOption({
          tooltip: { trigger: 'axis' },
          legend: { data: ['点赞', '收藏', '浏览'], bottom: 0, textStyle: { color: '#778593' } },
          grid: { left: 44, right: 18, top: 26, bottom: 52 },
          xAxis: { type: 'category', data: sorted.map(function (x) { return x.name; }),
            axisLabel: { interval: 0, rotate: 28, color: '#778593' } },
          yAxis: { type: 'value' },
          series: [
            { name: '点赞', type: 'bar', data: sorted.map(function (x) { return x.likeCount || 0; }),
              itemStyle: { color: '#FF5364', borderRadius: [5, 5, 0, 0] } },
            { name: '收藏', type: 'bar', data: sorted.map(function (x) { return x.favoriteCount || 0; }),
              itemStyle: { color: '#14A89A', borderRadius: [5, 5, 0, 0] } },
            { name: '浏览', type: 'line', smooth: true, data: sorted.map(function (x) { return x.viewCount || 0; }),
              lineStyle: { color: '#3478F6', width: 2.5 }, itemStyle: { color: '#3478F6' } }
          ]
        });
      } else if (box) {
        box.innerHTML = '<p style="color:var(--muted);font-size:14px">图表组件未加载，下方排行表为完整真实数据。</p>';
      }
    });
  }
  function pageRatings(c) {
    return loadSpots().then(function () {
      var sorted = state.spots.slice().sort(function (a, b) {
        return (b.averageRating - a.averageRating) || (b.ratingCount - a.ratingCount);
      });
      return Promise.all(sorted.map(function (sp) {
        return Api.allComments({ page: 1, size: 1, spotId: sp.id, sort: 'high' })
          .then(function (r) { return (r.items || [])[0] || null; })
          .catch(function () { return null; });
      })).then(function (bests) {
      c.innerHTML = head('评分统计', '按平均评分降序，评分人数相同时按评价数排序。') +
        '<section class="card card-pad">' + sorted.map(function (s, i) {
          var best = bests[i];
          return '<div class="rank-row"><span class="rk' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</span>' +
            '<img src="' + esc(UI.spotImg(s)) + '" alt="">' +
            '<div style="flex:1;min-width:180px"><b>' + esc(s.name) + '</b>' +
            '<span>' + (best ? '“' + esc(best.content.slice(0, 42)) + (best.content.length > 42 ? '…' : '') + '”' : '暂无评价') + '</span>' +
            '<div style="height:8px;border-radius:8px;background:#EDF2F6;margin-top:9px;overflow:hidden;max-width:420px">' +
            '<i style="display:block;height:100%;width:' + (s.averageRating / 5 * 100) + '%;background:linear-gradient(90deg,#14A89A,#2BB7A6);border-radius:8px"></i></div></div>' +
            '<div class="nums"><span style="font-size:24px;font-weight:700;color:#E79A17">' +
            (s.ratingCount ? Number(s.averageRating).toFixed(1) : '—') + '</span><br>' + (s.ratingCount || 0) + ' 人评分</div></div>';
        }).join('') + '</section>';
      });
    });
  }

  /* ---------- 图片资源库 ---------- */
  function pageImages(c) {
    var keyword = '';
    c.innerHTML = head('图片资源库', '景点封面图片管理，上传后同步到游客端。',
      '<button class="btn btn-brand sm" id="img-upload-btn">' + icon('upload', 'sm') + '上传新图片</button>') +
      '<div class="toolbar"><div class="t-search">' + icon('search', 'sm') +
      '<input id="img-keyword" placeholder="按景点名称搜索"></div></div>' +
      '<div id="img-grid"><div class="skel" style="height:360px"></div></div>';
    $('#img-upload-btn').onclick = function () { uploadDialog(); };
    var deb;
    $('#img-keyword').addEventListener('input', function (e) {
      clearTimeout(deb);
      deb = setTimeout(function () { keyword = e.target.value.trim(); draw(); }, 400);
    });
    function uploadDialog(presetId) {
      loadSpots().then(function () {
        var file = null;
        var close = UI.modal(
          '<h3 style="font-size:20px;margin-bottom:20px">上传图片</h3>' +
          '<div class="field"><label>选择景点</label><select class="input" id="up-spot">' +
          state.spots.map(function (s) {
            return '<option value="' + s.id + '"' + (s.id === presetId ? ' selected' : '') + '>' + esc(s.name) + '</option>';
          }).join('') + '</select></div>' +
          '<div id="up-zone"></div>' +
          '<div style="display:flex;gap:12px;margin-top:22px"><button class="btn btn-ghost" style="flex:1" id="up-cancel">取消</button>' +
          '<button class="btn btn-brand" style="flex:1" id="up-save">上传并设为封面</button></div>',
          function (box) {
            var zone = box.querySelector('#up-zone');
            function paint(src) {
              zone.innerHTML = src
                ? '<div class="upload-preview"><img src="' + esc(src) + '" alt="预览"></div>'
                : '<div class="upload-zone" id="up-drop">' + icon('upload') +
                  '<div style="font-weight:600;color:var(--ink)">点击选择或拖拽图片</div>' +
                  '<div style="font-size:13px;margin-top:5px">JPG、PNG，不超过 5MB</div></div>';
              var drop = zone.querySelector('#up-drop');
              if (drop) {
                drop.onclick = function () { box.querySelector('#up-file').click(); };
                drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('drag'); };
                drop.ondragleave = function () { drop.classList.remove('drag'); };
                drop.ondrop = function (e) {
                  e.preventDefault();
                  if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
                };
              }
            }
            function setFile(f) {
              if (f.size > 5 * 1024 * 1024) { UI.toast('图片超过 5MB', true); return; }
              file = f; paint(URL.createObjectURL(f));
            }
            zone.insertAdjacentHTML('afterend', '<input type="file" id="up-file" accept="image/*" hidden>');
            box.querySelector('#up-file').onchange = function () { if (this.files[0]) setFile(this.files[0]); };
            paint('');
            box.querySelector('#up-cancel').onclick = close;
            box.querySelector('#up-save').onclick = function () {
              if (!file) { UI.toast('请先选择图片', true); return; }
              var form = new FormData(); form.append('file', file);
              var id = box.querySelector('#up-spot').value;
              this.disabled = true; this.textContent = '上传中…';
              Api.uploadImage(id, form).then(function () {
                UI.toast('图片已上传'); close(); draw();
              }).catch(function (e) { UI.toast(e.message, true); });
            };
          });
      });
    }
    function draw() {
      return loadSpots().then(function () {
        var list = state.spots.filter(function (s) { return !keyword || s.name.indexOf(keyword) >= 0; });
        $('#img-grid').innerHTML = list.length
          ? '<div class="img-grid">' + list.map(function (s) {
            var uploaded = !!(s.imagePath || (s.imageUrl && s.imageUrl.indexOf('/api/') === 0));
            return '<section class="card img-card"><div class="im"><img src="' + esc(UI.spotImg(s)) + '" alt="' + esc(s.name) + '" loading="lazy">' +
              (uploaded ? '<span class="tag glass-tag cover-badge">已上传封面</span>' : '<span class="tag glass-tag cover-badge">内置图片</span>') +
              '<div class="im-acts">' +
              '<button class="glass" data-img-view="' + s.id + '" title="查看大图">' + icon('eye', 'sm') + '</button>' +
              '<button class="glass" data-img-replace="' + s.id + '" title="更换图片">' + icon('upload', 'sm') + '</button>' +
              '</div></div><div class="im-body"><b>' + esc(s.name) + '</b>' +
              '<span>' + esc(uploaded ? (s.imagePath || 'uploaded') : 'spot-' + s.id + '.webp') + ' · ' + esc(s.type) + '</span></div></section>';
          }).join('') + '</div>'
          : '<div class="card"><div class="empty">' + icon('images') + '<h3>没有匹配的图片</h3></div></div>';
        $all('[data-img-view]').forEach(function (b) {
          b.onclick = function () {
            var s = state.spots.find(function (x) { return x.id === Number(b.getAttribute('data-img-view')); });
            UI.modal('<h3 style="font-size:19px;margin-bottom:16px">' + esc(s.name) + '</h3>' +
              '<img src="' + esc(UI.spotImg(s)) + '" style="width:100%;border-radius:18px" alt="">');
          };
        });
        $all('[data-img-replace]').forEach(function (b) {
          b.onclick = function () { uploadDialog(Number(b.getAttribute('data-img-replace'))); };
        });
      });
    }
    return draw();
  }

  /* ---------- 备份 / 设置 ---------- */
  function pageBackup(c) {
    c.innerHTML = head('数据备份', '备份当前全部数据，或恢复为系统默认演示数据。') +
      '<div class="dash-grid2">' +
      '<section class="card card-pad"><div class="sc-ic" style="width:48px;height:48px;border-radius:15px;background:var(--tint);color:var(--brand-deep);display:flex;align-items:center;justify-content:center;margin-bottom:18px">' + icon('database', 'lg') + '</div>' +
      '<h3 style="font-size:19px;margin-bottom:8px">备份数据</h3>' +
      '<p style="color:var(--muted);font-size:14.5px;line-height:1.75">将景点、评论、用户、旅行计划与操作记录复制到服务器 data/backup 目录。</p>' +
      '<div style="display:flex;gap:12px;margin-top:22px;flex-wrap:wrap"><button class="btn btn-brand" id="bk-btn">' + icon('download', 'sm') + '立即备份</button>' +
      '<button class="btn btn-ghost" id="bk-dl">' + icon('download', 'sm') + '下载备份包 ZIP</button></div></section>' +
      '<section class="card card-pad"><div style="width:48px;height:48px;border-radius:15px;background:#FFF3D9;color:#B97E10;display:flex;align-items:center;justify-content:center;margin-bottom:18px">' + icon('refresh', 'lg') + '</div>' +
      '<h3 style="font-size:19px;margin-bottom:8px">恢复默认数据</h3>' +
      '<p style="color:var(--muted);font-size:14.5px;line-height:1.75">重置为内置 12 个景点与演示评论，当前修改将被覆盖，请先备份。</p>' +
      '<button class="btn btn-ghost" id="rs-btn" style="margin-top:22px;color:var(--danger)">' + icon('refresh', 'sm') + '恢复默认数据</button></section></div>' +
      '<section class="card card-pad" style="margin-top:22px"><div class="card-head"><h3>CSV 导出</h3></div>' +
      '<p style="color:var(--muted);font-size:14px;margin-bottom:18px">由后端接口实时生成，用户导出仅含公开信息，不含密码。</p>' +
      '<div style="display:flex;gap:12px;flex-wrap:wrap">' +
      '<button class="btn btn-ghost" data-export="spots">' + icon('download', 'sm') + '景点 CSV</button>' +
      '<button class="btn btn-ghost" data-export="users">' + icon('download', 'sm') + '用户 CSV</button>' +
      '<button class="btn btn-ghost" data-export="comments">' + icon('download', 'sm') + '评价 CSV</button></div></section>' +
      '<section class="card card-pad" style="margin-top:22px"><div class="card-head"><h3>数据文件</h3></div>' +
      [['景点数据', 'data/spots.json'], ['评论数据', 'data/comments.json'], ['用户数据', 'data/users.json'],
       ['旅行计划', 'data/trip-plans.json'], ['操作记录', 'data/operations.json'], ['上传图片', 'data/images/']]
        .map(function (x) { return '<div class="kv"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') +
      '</section>';
    $('#bk-btn').onclick = function () {
      this.disabled = true;
      Api.backup().then(function (r) { UI.toast(r.message || '数据已备份'); })
        .catch(function (e) { UI.toast(e.message, true); })
        .then(function () { var b = $('#bk-btn'); if (b) b.disabled = false; });
    };
    $('#bk-dl').onclick = function () {
      Api.download('/api/admin/backup/download', 'fuyang-backup.zip')
        .then(function () { UI.toast('备份包已开始下载'); })
        .catch(function (e) { UI.toast(e.message, true); });
    };
    $all('[data-export]').forEach(function (b) {
      b.onclick = function () {
        var kind = b.getAttribute('data-export');
        Api.download('/api/admin/export/' + kind + '.csv', kind + '.csv')
          .then(function () { UI.toast('CSV 已开始下载'); })
          .catch(function (e) { UI.toast(e.message, true); });
      };
    });
    $('#rs-btn').onclick = function () {
      UI.confirmBox('恢复默认数据？', '当前景点、评论与用户修改将被覆盖，建议先备份。', '确认恢复', true).then(function (ok) {
        if (ok) Api.reset().then(function () { UI.toast('已恢复默认数据'); renderPage(); })
          .catch(function (e) { UI.toast(e.message, true); });
      });
    };
    return Promise.resolve();
  }
  function pageSettings(c) {
    var u = Api.user();
    var tab = 'profile';
    function draw() {
      c.innerHTML = head('系统设置', '管理员资料、外观与系统信息。') +
        '<div class="settings-grid"><section class="card settings-nav">' +
        [['profile', 'user', '基本资料'], ['admin', 'shield', '管理员信息'], ['appearance', 'sun', '外观设置'],
         ['data', 'database', '数据管理'], ['about', 'sparkle', '关于系统']].map(function (t) {
          return '<button data-set="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + icon(t[1], 'sm') + t[2] + '</button>';
        }).join('') + '</section><section class="card card-pad" id="set-body"></section></div>';
      $all('[data-set]').forEach(function (b) {
        b.onclick = function () { tab = b.getAttribute('data-set'); draw(); };
      });
      var body = $('#set-body');
      if (tab === 'profile') {
        body.innerHTML = '<h3 style="font-size:19px;margin-bottom:22px">基本资料</h3>' +
          '<div style="display:flex;gap:16px;align-items:center;margin-bottom:24px">' + UI.avatar(u.nickname || u.username, u.avatar, 64) +
          '<div><b style="color:var(--ink)">' + esc(u.nickname || u.username) + '</b>' +
          '<div style="color:var(--muted);font-size:13.5px">' + esc(u.username) + '</div></div></div>' +
          '<div class="field"><label>昵称</label><input class="input" id="adm-nickname" value="' + esc(u.nickname || '') + '"></div>' +
          '<div class="field"><label>个人签名</label><input class="input" id="adm-signature" value="' + esc(u.signature || '') + '"></div>' +
          '<button class="btn btn-brand" id="adm-save">保存资料</button>';
        $('#adm-save').onclick = function () {
          Api.updateMe({ nickname: $('#adm-nickname').value.trim(), signature: $('#adm-signature').value.trim() })
            .then(function (r) { if (r.user) Api.setSession(null, r.user); UI.toast('资料已保存'); shell(); renderPage(); })
            .catch(function (e) { UI.toast(e.message, true); });
        };
      } else if (tab === 'admin') {
        body.innerHTML = '<h3 style="font-size:19px;margin-bottom:10px">管理员信息</h3>' +
          '<div class="kv"><span>管理员账号</span><b>' + esc(u.username) + '</b></div>' +
          '<div class="kv"><span>角色</span><b>管理员</b></div>' +
          '<div class="kv"><span>注册时间</span><b>' + esc((u.createdAt || '').slice(0, 10) || '—') + '</b></div>' +
          '<h3 style="font-size:17px;margin:28px 0 18px">修改密码</h3>' +
          '<div class="field"><label>当前密码</label><input class="input" id="adm-old" type="password"></div>' +
          '<div class="field"><label>新密码（至少 6 位）</label><input class="input" id="adm-new" type="password"></div>' +
          '<button class="btn btn-ink" id="adm-pwd">修改密码</button>';
        $('#adm-pwd').onclick = function () {
          Api.changePassword({ oldPassword: $('#adm-old').value, newPassword: $('#adm-new').value })
            .then(function () { UI.toast('密码已修改'); })
            .catch(function (e) { UI.toast(e.message, true); });
        };
      } else if (tab === 'appearance') {
        body.innerHTML = '<h3 style="font-size:19px;margin-bottom:10px">外观设置</h3>' +
          '<div class="toggle-row"><div><b>深色模式</b><span>与游客端同步，手动选择会被记住；未选择时跟随系统</span></div>' +
          '<button class="switch' + (document.documentElement.getAttribute('data-theme') === 'dark' ? ' on' : '') + '" id="adm-theme"></button></div>' +
          '<div class="toggle-row"><div><b>侧边栏折叠</b><span>收起侧边栏以获得更宽的工作区</span></div>' +
          '<button class="switch' + (state.collapsed ? ' on' : '') + '" id="adm-collapse"></button></div>';
        $('#adm-theme').onclick = function () {
          if (window.FX) FX.toggleTheme();
          this.classList.toggle('on', document.documentElement.getAttribute('data-theme') === 'dark');
        };
        $('#adm-collapse').onclick = function () {
          state.collapsed = !state.collapsed;
          $('#sidebar').classList.toggle('collapsed', state.collapsed);
          this.classList.toggle('on', state.collapsed);
        };
      } else if (tab === 'data') {
        body.innerHTML = '<h3 style="font-size:19px;margin-bottom:10px">数据管理</h3>' +
          '<div class="kv"><span>数据目录</span><b>data/</b></div>' +
          '<div class="kv"><span>数据格式</span><b>JSON（UTF-8）</b></div>' +
          '<div style="display:flex;gap:12px;margin-top:24px;flex-wrap:wrap">' +
          '<button class="btn btn-brand" id="set-backup">' + icon('download', 'sm') + '备份数据</button>' +
          '<button class="btn btn-ghost" id="set-reset" style="color:var(--danger)">' + icon('refresh', 'sm') + '恢复默认数据</button></div>';
        $('#set-backup').onclick = function () {
          Api.backup().then(function (r) { UI.toast(r.message || '数据已备份'); })
            .catch(function (e) { UI.toast(e.message, true); });
        };
        $('#set-reset').onclick = function () {
          UI.confirmBox('恢复默认数据？', '当前修改将被覆盖，建议先备份。', '确认恢复', true).then(function (ok) {
            if (ok) Api.reset().then(function () { UI.toast('已恢复默认数据'); })
              .catch(function (e) { UI.toast(e.message, true); });
          });
        };
      } else {
        body.innerHTML = '<h3 style="font-size:19px;margin-bottom:10px">关于系统</h3>' +
          [['项目名称', '颍上风华 · 阜阳文旅管理系统'], ['版本', 'v2.0.0 · Liquid Glass'],
           ['开发语言', 'Java 17'], ['项目类型', 'Maven · 纯 Java'],
           ['后端服务', 'Java 内置 HttpServer · 端口 8080'],
           ['界面技术', 'HTML5 + CSS3 + JavaScript'],
           ['文件存储', 'JSON + 本地图片'], ['运行状态', '正常运行']]
            .map(function (x) { return '<div class="kv"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('');
      }
    }
    draw();
    return Promise.resolve();
  }

  bootReady.then(function (ok) { if (ok) { shell(); renderPage(); } });
})();
