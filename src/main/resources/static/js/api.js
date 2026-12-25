/* ============================================================
   数据访问层：真实 API 与 Mock 数据分离
   后端 Java HttpServer，token 以 Authorization: Bearer 传递
   ============================================================ */
(function (global) {
  'use strict';
  var TOKEN_KEY = 'fy_token', USER_KEY = 'fy_user';

  function token() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function user() {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch (e) { return null; }
  }
  function setSession(t, u) {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
  }
  function clearSession() { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); }

  function request(method, path, body, isForm) {
    var headers = {};
    if (token()) headers['Authorization'] = 'Bearer ' + token();
    var opts = { method: method, headers: headers };
    if (body !== undefined && body !== null) {
      if (isForm) { opts.body = body; }
      else { headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    }
    return fetch(path, opts).then(function (r) {
      return r.text().then(function (text) {
        var data = {};
        try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { message: text }; }
        if (!r.ok) {
          var err = new Error(data.message || ('请求失败（' + r.status + '）'));
          err.status = r.status; err.data = data;
          if (r.status === 401) { /* 保留会话，由页面决定跳登录 */ }
          throw err;
        }
        return data;
      });
    });
  }
  function qs(params) {
    var parts = [];
    Object.keys(params || {}).forEach(function (k) {
      var v = params[k];
      if (v !== undefined && v !== null && v !== '') parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }

  var Api = {
    token: token, user: user, setSession: setSession, clearSession: clearSession,
    isLoggedIn: function () { return !!token() && !!user(); },
    isAdmin: function () { var u = user(); return !!(u && u.role === 'admin'); },

    /* 景点 */
    spots: function (p) { return request('GET', '/api/spots' + qs(p)); },
    spot: function (id) { return request('GET', '/api/spots/' + id); },
    createSpot: function (d) { return request('POST', '/api/spots', d); },
    updateSpot: function (id, d) { return request('PUT', '/api/spots/' + id, d); },
    deleteSpot: function (id) { return request('DELETE', '/api/spots/' + id); },
    like: function (id) { return request('POST', '/api/spots/' + id + '/like'); },
    unlike: function (id) { return request('DELETE', '/api/spots/' + id + '/like'); },
    favorite: function (id) { return request('POST', '/api/spots/' + id + '/favorite'); },
    unfavorite: function (id) { return request('DELETE', '/api/spots/' + id + '/favorite'); },
    view: function (id) { return request('POST', '/api/spots/' + id + '/view'); },
    shareSpot: function (id) { return request('POST', '/api/spots/' + id + '/share'); },
    uploadImage: function (id, form) { return request('POST', '/api/spots/' + id + '/image', form, true); },
    recommendations: function () { return request('GET', '/api/recommendations'); },

    /* 评论（服务端分页：{total,page,size,items}，详情页另带 summary） */
    comments: function (spotId, p) { return request('GET', '/api/spots/' + spotId + '/comments' + qs(p)); },
    addComment: function (spotId, d) { return request('POST', '/api/spots/' + spotId + '/comments', d); },
    deleteComment: function (id) { return request('DELETE', '/api/comments/' + id); },
    allComments: function (p) { return request('GET', '/api/comments' + qs(p)); },
    commentReplies: function (id, p) { return request('GET', '/api/comments/' + id + '/replies' + qs(p)); },
    replyComment: function (id, d) {
      return request('POST', '/api/comments/' + id + '/reply',
        typeof d === 'string' ? { content: d } : d);
    },
    likeComment: function (id) { return request('POST', '/api/comments/' + id + '/like'); },
    hideComment: function (id, hidden) {
      return request('PUT', '/api/comments/' + id + '/hidden', { hidden: !!hidden });
    },
    myComments: function (p) {
      var u = user(), q = { userId: u ? u.username : '' };
      Object.keys(p || {}).forEach(function (k) { q[k] = p[k]; });
      return request('GET', '/api/comments' + qs(q));
    },

    /* 用户 */
    register: function (d) { return request('POST', '/api/register', d); },
    login: function (d) {
      return request('POST', '/api/login', d).then(function (r) { setSession(r.token, r.user); return r; });
    },
    logout: function () {
      return request('POST', '/api/logout').catch(function () {}).then(clearSession);
    },
    me: function () { return request('GET', '/api/me'); },
    updateMe: function (d) { return request('PUT', '/api/me', d); },
    changePassword: function (d) { return request('POST', '/api/me/password', d); },
    users: function () { return request('GET', '/api/users'); },
    setUserStatus: function (username, disabled) {
      return request('PUT', '/api/users/' + encodeURIComponent(username) + '/status', { disabled: disabled });
    },
    resetUserPassword: function (username, newPassword) {
      return request('POST', '/api/users/' + encodeURIComponent(username) + '/reset-password',
        { newPassword: newPassword });
    },
    favorites: function () { return request('GET', '/api/favorites'); },
    likes: function () { return request('GET', '/api/likes'); },
    history: function () { return request('GET', '/api/history'); },
    clearHistory: function () { return request('DELETE', '/api/history'); },

    /* 路线 / 文化 / 美食内容 */
    contents: function (kind) { return request('GET', '/api/contents' + qs({ kind: kind })); },
    adminContents: function () { return request('GET', '/api/admin/contents?all=1'); },
    createContent: function (d) { return request('POST', '/api/admin/contents', d); },
    updateContent: function (id, d) { return request('PUT', '/api/admin/contents/' + encodeURIComponent(id), d); },
    deleteContent: function (id) { return request('DELETE', '/api/admin/contents/' + encodeURIComponent(id)); },
    setContentEnabled: function (id, enabled) {
      return request('PUT', '/api/admin/contents/' + encodeURIComponent(id) + '/status', { enabled: !!enabled });
    },

    /* 旅行计划 */
    tripPlans: function () { return request('GET', '/api/trip-plans'); },
    createTripPlan: function (d) { return request('POST', '/api/trip-plans', d); },
    updateTripPlan: function (id, d) { return request('PUT', '/api/trip-plans/' + id, d); },
    deleteTripPlan: function (id) { return request('DELETE', '/api/trip-plans/' + id); },

    /* 统计与系统 */
    stats: function () { return request('GET', '/api/stats'); },
    operations: function () { return request('GET', '/api/admin/operations'); },
    backup: function () { return request('POST', '/api/admin/backup'); },
    reset: function () { return request('POST', '/api/admin/reset'); },
    publicConfig: function () { return request('GET', '/api/config/public'); },
    networkInfo: function () { return request('GET', '/api/network-info'); },
    weather: function () { return request('GET', '/api/weather'); },
    download: function (path, filename) {
      return fetch(path, { headers: token() ? { 'Authorization': 'Bearer ' + token() } : {} })
        .then(function (r) {
          if (!r.ok) return r.text().then(function (t) { throw new Error(t || ('下载失败（' + r.status + '）')); });
          return r.blob();
        }).then(function (blob) {
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob); a.download = filename;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        });
    }
  };

  global.Api = Api;
})(window);
