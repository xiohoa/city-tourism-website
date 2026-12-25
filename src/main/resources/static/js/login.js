/* 登录 / 注册 / 管理员登录（全屏摄影 + 液态玻璃卡） */
(function () {
  'use strict';
  var mode = document.body.getAttribute('data-mode') || 'visitor';
  var params = new URLSearchParams(location.search);
  var next = params.get('next') || '';
  var tab = params.get('tab') === 'register' && mode === 'visitor' ? 'register' : 'login';
  var root = document.getElementById('login-root');
  var esc = UI.esc, icon = UI.icon;

  function field(id, label, type, placeholder, autocomplete) {
    var pwd = type === 'password';
    return '<div class="field" id="f-' + id + '"><label for="' + id + '">' + label + '</label>' +
      (pwd ? '<div class="pwd-wrap">' : '') +
      '<input class="input" id="' + id + '" type="' + type + '" placeholder="' + placeholder + '"' +
      (autocomplete ? ' autocomplete="' + autocomplete + '"' : '') + '>' +
      (pwd ? '<button type="button" data-eye="' + id + '" aria-label="显示密码">' + icon('eye', 'sm') + '</button></div>' : '') +
      '<div class="hint"></div></div>';
  }
  function render() {
    var isAdmin = mode === 'admin';
    root.innerHTML =
      '<main class="login-page"><img class="login-bg" src="/images/login-bg.webp" alt="阜阳湖光风景">' +
      '<div class="login-shade"></div><div class="login-inner">' +
      '<button type="button" class="icon-btn material-thin" data-theme-toggle aria-label="深色模式" ' +
      'style="position:fixed;top:22px;right:22px;z-index:20;color:#fff"></button>' +
      '<section class="login-brand"><a href="/">' + UI.logo() + '</a>' +
      '<h1>' + (isAdmin ? '让每一次出发<br>都被好好守护。' : '每一次出发，<br>都是新的发现。') + '</h1>' +
      '<p>' + (isAdmin ? '登录管理后台，维护景点、评论与平台数据。'
        : '登录颍上，收藏你的阜阳旅行灵感。') + '</p></section>' +
      '<section class="login-card material-regular">' +
      '<h2>' + (isAdmin ? '管理员登录' : tab === 'login' ? '欢迎回来' : '创建账号') + '</h2>' +
      '<p class="sub">' + (isAdmin ? '使用管理员账号进入数据工作台。'
        : tab === 'login' ? '登录后继续你的阜阳之旅。' : '注册后即可收藏景点、发表评价、规划行程。') + '</p>' +
      '<div class="form-err" id="form-err"></div>' +
      (!isAdmin
        ? '<div class="seg"><button type="button" data-tab="login" class="' + (tab === 'login' ? 'on' : '') + '">登录</button>' +
          '<button type="button" data-tab="register" class="' + (tab === 'register' ? 'on' : '') + '">注册</button></div>'
        : '') +
      '<form id="auth-form" novalidate>' +
      (tab === 'register'
        ? field('username', '用户名', 'text', '设置一个用户名', 'username') +
          field('nickname', '昵称', 'text', '旅行中怎么称呼你', 'nickname') +
          field('password', '密码', 'password', '至少 6 位', 'new-password') +
          field('confirm', '确认密码', 'password', '再输入一次密码', 'new-password')
        : field('username', isAdmin ? '管理员账号' : '用户名', 'text', isAdmin ? '请输入管理员账号' : '请输入用户名', 'username') +
          field('password', '密码', 'password', '请输入密码', 'current-password') +
          '<div class="login-row"><label><input type="checkbox" id="remember" checked>记住用户名</label>' +
          (isAdmin ? '<span>演示账号见 README</span>' : '<a href="#" id="forgot" style="color:var(--muted)">忘记密码？</a>') + '</div>') +
      '<button class="btn btn-brand" type="submit" id="submit-btn" style="width:100%">' +
      (isAdmin ? '进入管理后台' : tab === 'login' ? '登录' : '注册并登录') + '</button></form>' +
      '<div class="login-links">' +
      (isAdmin
        ? '<a href="/">返回游客端</a><a href="/login.html">游客登录</a>'
        : '<a href="/">先随便逛逛</a><a href="/admin-login">管理员登录</a><a href="/">返回首页</a>') +
      '</div></section></div></main>';
    bind();
    var tb = document.querySelector('[data-theme-toggle]');
    if (tb && window.FX) { FX.applyTheme(); tb.onclick = function () { FX.toggleTheme(); }; }
  }
  function setErr(msg) {
    var e = document.getElementById('form-err');
    e.textContent = msg || '';
    e.classList.toggle('show', !!msg);
  }
  function fieldErr(id, msg) {
    var f = document.getElementById('f-' + id);
    if (!f) return;
    f.classList.toggle('invalid', !!msg);
    f.querySelector('.hint').textContent = msg || '';
    f.querySelector('.input').classList.toggle('err', !!msg);
  }
  function bind() {
    document.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { tab = b.getAttribute('data-tab'); render(); };
    });
    document.querySelectorAll('[data-eye]').forEach(function (b) {
      b.onclick = function () {
        var input = document.getElementById(b.getAttribute('data-eye'));
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        b.innerHTML = icon(show ? 'eyeOff' : 'eye', 'sm');
      };
    });
    var forgot = document.getElementById('forgot');
    if (forgot) forgot.onclick = function (e) {
      e.preventDefault();
      UI.toast('演示系统暂不支持找回密码，请联系管理员重置');
    };
    var remembered = localStorage.getItem('fy_remember_user') || '';
    var uInput = document.getElementById('username');
    if (remembered && tab === 'login') uInput.value = remembered;
    document.getElementById('auth-form').addEventListener('submit', function (e) {
      e.preventDefault();
      setErr('');
      var username = uInput.value.trim();
      var password = document.getElementById('password').value;
      var ok = true;
      if (!username) { fieldErr('username', '请输入用户名'); ok = false; } else fieldErr('username', '');
      if (!password) { fieldErr('password', '请输入密码'); ok = false; }
      else if (tab === 'register' && password.length < 6) { fieldErr('password', '密码至少 6 位'); ok = false; }
      else fieldErr('password', '');
      var nickname = '';
      if (tab === 'register') {
        nickname = document.getElementById('nickname').value.trim();
        var confirm = document.getElementById('confirm').value;
        if (!nickname) { fieldErr('nickname', '请输入昵称'); ok = false; } else fieldErr('nickname', '');
        if (confirm !== password) { fieldErr('confirm', '两次输入的密码不一致'); ok = false; } else fieldErr('confirm', '');
      }
      if (!ok) return;
      var btn = document.getElementById('submit-btn');
      btn.disabled = true;
      btn.innerHTML = '<span class="spin"></span>处理中…';
      var flow = tab === 'register'
        ? Api.register({ username: username, password: password, nickname: nickname })
            .then(function () { return Api.login({ username: username, password: password }); })
        : Api.login({ username: username, password: password });
      flow.then(function (r) {
        if (mode === 'admin' && (!r.user || r.user.role !== 'admin')) {
          Api.clearSession();
          throw new Error('该账号不是管理员');
        }
        var rem = document.getElementById('remember');
        if (rem && rem.checked) localStorage.setItem('fy_remember_user', username);
        else if (rem) localStorage.removeItem('fy_remember_user');
        UI.toast(tab === 'register' ? '注册成功，欢迎来到阜阳' : '登录成功');
        setTimeout(function () {
          if (mode === 'admin') location.href = '/admin';
          else if (next) location.href = '/' + next;
          else location.href = '/#/profile';
        }, 450);
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = mode === 'admin' ? '进入管理后台' : tab === 'login' ? '登录' : '注册并登录';
        setErr(err.message || '操作失败，请重试');
      });
    });
  }
  render();
})();
