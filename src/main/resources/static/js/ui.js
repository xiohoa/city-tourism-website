/* ============================================================
   共享 UI：文峰塔 SVG Logo / Lucide 风格线性图标 / Toast /
   Modal / 分享 Sheet / 评分 / 景点卡片
   ============================================================ */
(function (global) {
  'use strict';

  /* ---- 原创极简文峰塔单线 Logo ----
     高挑收窄的塔身、层檐飞檐微翘、塔底颍河双曲线、不完整圆环 */
  function logoMark(size) {
    return '<svg viewBox="0 0 48 48" width="' + (size || 38) + '" height="' + (size || 38) + '" fill="none" ' +
      'stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M38.5 9.5A17.5 17.5 0 1 0 41 24" stroke-width="1.5" opacity=".55"/>' +
      '<path d="M24 4.5v3"/>' +
      '<path d="M24 7.5 19.8 12h8.4Z"/>' +
      '<path d="M17.2 15.2c2.2.9 4.5 1.3 6.8 1.3s4.6-.4 6.8-1.3"/>' +
      '<path d="M20 16.4l-.7 4.4h9.4l-.7-4.4"/>' +
      '<path d="M15.8 24c2.7 1.1 5.4 1.6 8.2 1.6s5.5-.5 8.2-1.6"/>' +
      '<path d="M18.9 25.4l-.8 5h11.8l-.8-5"/>' +
      '<path d="M14.2 33.4c3.2 1.3 6.5 1.9 9.8 1.9s6.6-.6 9.8-1.9"/>' +
      '<path d="M17.7 34.9l-.9 4.6h14.4l-.9-4.6"/>' +
      '<path d="M11 43.2c2.8-1.7 5.6-1.7 8.4 0s5.6 1.7 8.4 0 5.6-1.7 8.4 0" stroke-width="1.6"/>' +
      '</svg>';
  }
  function logo(cls, iconOnly) {
    return '<span class="logo ' + (cls || '') + (iconOnly ? ' only-icon' : '') + '">' + logoMark() +
      (iconOnly ? '' : '<span class="lt"><b>颍上</b><span>EXPLORE FUYANG</span></span>') + '</span>';
  }

  /* ---- Lucide 风格线性图标（1.7px 描边） ---- */
  var PATHS = {
    home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 22v-8h6v8"/>',
    compass: '<circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3Z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.4 1-4.5 2.5C10.9 4 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
    bookmark: '<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1Z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
    chevR: '<path d="m9 6 6 6-6 6"/>', chevL: '<path d="m15 6-6 6 6 6"/>', chevD: '<path d="m6 9 6 6 6-6"/>', arrowUp: '<path d="M12 19V5m-7 7 7-7 7 7"/>',
    arrowUR: '<path d="M7 17 17 7M8 7h9v9"/>',
    arrowL: '<path d="M19 12H5m6-7-7 7 7 7"/>', arrowR: '<path d="M5 12h14m-6-7 7 7-7 7"/>',
    play: '<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4Z"/>',
    pause: '<circle cx="12" cy="12" r="10"/><path d="M10 9v6M14 9v6"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    nav: '<path d="m3 11 19-8-8 19-2.5-8.5Z"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>',
    images: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L6 21"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M21.5 20c0-3-1.8-4.8-4.5-5.3"/>',
    message: '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    pencil: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M9.9 4.6A9.5 9.5 0 0 1 12 4c6.5 0 10 8 10 8a13.2 13.2 0 0 1-3.1 3.9M6.6 6.6A13.3 13.3 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="m2 2 20 20"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m8.5 12.5 2.5 2.5 5-5.5"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    tree: '<path d="M12 22v-7"/><path d="M12 15 6.5 9.5A4.6 4.6 0 0 1 9.8 3.6 5.4 5.4 0 0 1 12 2.5a5.4 5.4 0 0 1 2.2 1.1 4.6 4.6 0 0 1 3.3 5.9L12 15Z"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 4 13c0-5 4-9 12-9 2.5 0 4 .5 4 .5S19.5 6 19.5 9c0 7-4 11-8.5 11Z"/><path d="M4 21c4-6 8-9 12-11"/>',
    landmark: '<path d="M3 21h18M5 21v-8M9.5 21v-8M14.5 21v-8M19 21v-8M12 3 3 8h18Z"/>',
    tower: '<path d="M9 21h6M10 21l.8-6h2.4L14 21M8 15h8M9.6 15l.5-4h3.8l.5 4M7.5 11h9M12 3v2.5M10 8.5 12 5.5l2 3"/>',
    museum: '<path d="M3 21h18M4 18h16M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 3 3 8h18Z"/>',
    flag: '<path d="M4 22V4c4-2 8 2 12 0v10c-4 2-8-2-12 0"/>',
    sparkle: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4Z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8Z"/>',
    route: '<circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M9 19h7a4 4 0 0 0 0-8H8a4 4 0 0 1 0-8"/>',
    ticket: '<path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z"/><path d="M13 5v2M13 11v2M13 17v2"/>',
    link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM21 14v.01M14 21v.01M18 18h3v3h-3z"/>',
    upload: '<path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9.5 3v18"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    filter: '<path d="M4 5h16M7 12h10M10 19h4"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3.5 2"/>',
    shield: '<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    download: '<path d="M12 4v12m0 0 4-4m-4 4-4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
    headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="2"/><rect x="17" y="14" width="4" height="7" rx="2"/><path d="M19 21a3 3 0 0 1-3 3h-2"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    volume: '<path d="M11 5 6 9H3v6h3l5 4Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'
  };
  function icon(name, cls) {
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (PATHS[name] || '') + '</svg>';
  }
  var CAT_ICON = { '全部景点': 'sparkle', '园林景点': 'tree', '生态景区': 'leaf', '古桥古塔': 'tower', '历史古迹': 'landmark', '人文场馆': 'museum', '红色旅游': 'flag' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function stars(rating, size) {
    var full = Math.round(rating || 0), out = '<span class="stars" aria-label="评分 ' + (rating || 0) + '">';
    for (var i = 1; i <= 5; i++) {
      out += '<svg viewBox="0 0 24 24" class="' + (i <= full ? 'on' : 'dim') + '"' +
        (size ? ' style="width:' + size + 'px;height:' + size + 'px"' : '') + '><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1Z"/></svg>';
    }
    return out + '</span>';
  }
  var AV_GRADS = [['#2BB7A6', '#3478F6'], ['#14A89A', '#0E8578'], ['#5B8DEF', '#7C6BD9'],
    ['#E8836B', '#D95D7B'], ['#3FA46A', '#14A89A'], ['#E0A458', '#D97757']];
  function avatar(name, url, size) {
    var st = size ? 'width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * .38) + 'px;' : '';
    if (url) return '<span class="avatar" style="' + st + '"><img src="' + esc(url) + '" alt=""></span>';
    var label = String(name || '旅'), h = 0;
    for (var i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) >>> 0;
    var g = AV_GRADS[h % AV_GRADS.length];
    return '<span class="avatar" style="' + st + 'background:linear-gradient(135deg,' + g[0] + ',' + g[1] + ')">' +
      '<span class="avatar-ch">' + esc(label.trim().charAt(0) || '旅') + '</span></span>';
  }
  function spotImg(s) {
    if (s.imageUrl) return s.imageUrl.replace(/\.jpg$/, '.webp');
    if (s.imagePath) return '/api/spots/' + s.id + '/image';
    return '/images/spot-' + s.id + '.webp';
  }
  function regionOf(s) {
    if (s.region) return s.region;
    var a = s.address || '';
    var m = a.match(/(颍州区|颍泉区|颍东区|颍上县|临泉县|阜阳市区|阜阳市)/);
    return m ? m[1] : (a.split(/[·\s]/)[0] || '阜阳');
  }
  function ticketLabel(s) {
    if (s.ticketLabel && s.ticketLabel !== '以景区公告为准') return s.ticketLabel;
    return s.ticketPrice > 0 ? '¥' + Number(s.ticketPrice).toFixed(0) + '起' : '查看票务';
  }

  /* ---- Toast ---- */
  function toast(msg, isErr) {
    var root = document.getElementById('toast-root');
    if (!root) { root = document.createElement('div'); root.id = 'toast-root'; document.body.appendChild(root); }
    var el = document.createElement('div');
    el.className = 'toast' + (isErr ? ' err' : '');
    el.innerHTML = icon(isErr ? 'alert' : 'checkCircle', 'sm') + '<span>' + esc(msg) + '</span>';
    root.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'all .35s var(--ease)'; el.style.opacity = '0'; el.style.transform = 'translateX(20px)';
      setTimeout(function () { el.remove(); }, 360);
    }, 2800);
  }

  /* ---- Modal / 确认框 ---- */
  function modal(html, onMount) {
    var mask = document.createElement('div');
    mask.className = 'modal-mask';
    mask.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(mask);
    function close() { mask.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    document.addEventListener('keydown', onKey);
    if (onMount) onMount(mask.querySelector('.modal'), close);
    return close;
  }
  function confirmBox(title, desc, okText, danger) {
    return new Promise(function (resolve) {
      var close = modal(
        '<div style="text-align:center;padding:6px 0 2px">' +
        '<div style="width:56px;height:56px;border-radius:50%;margin:0 auto 16px;display:flex;align-items:center;justify-content:center;background:' +
        (danger ? '#FDECEC;color:#E5484D' : 'var(--tint);color:var(--brand-deep)') + '">' + icon(danger ? 'trash' : 'alert', 'lg') + '</div>' +
        '<h3 style="font-size:20px;margin-bottom:8px">' + esc(title) + '</h3>' +
        '<p style="color:var(--muted);font-size:14.5px">' + esc(desc) + '</p>' +
        '<div style="display:flex;gap:12px;margin-top:26px">' +
        '<button class="btn btn-ghost" style="flex:1" data-act="cancel">取消</button>' +
        '<button class="btn" style="flex:1;color:#fff;background:' + (danger ? '#E5484D' : 'var(--brand)') + '" data-act="ok">' + esc(okText || '确定') + '</button>' +
        '</div></div>',
        function (box) {
          box.querySelector('[data-act=cancel]').onclick = function () { close(); resolve(false); };
          box.querySelector('[data-act=ok]').onclick = function () { close(); resolve(true); };
        });
    });
  }

  /* ---- 局域网地址 + 本地二维码（02） ----
     调 /api/network-info 取纯 ASCII 局域网 URL；无 IP 时只给文字复制，
     绝不绘制假二维码。二维码由本地库 /lib/qrcode.min.js 生成，
     兼容 qrcodejs（new QRCode(el,{text})）/ node-qrcode（QRCode.toCanvas）/
     qrcode-generator（qrcode(0,'M')）三种全局 API，库缺失则文字降级。 */
  var networkCache = null;
  function isAsciiUrl(u) {
    return typeof u === 'string' && /^https?:\/\/[\x21-\x7E]+$/.test(u);
  }
  function networkInfo() {
    if (networkCache) return networkCache;
    if (!global.Api || !Api.networkInfo) return Promise.resolve(null);
    networkCache = Api.networkInfo().then(function (r) {
      var url = r && (r.url || r.baseUrl || r.lanUrl || r.address ||
        (r.ip ? 'http://' + r.ip + (r.port ? ':' + r.port : '') : ''));
      if (url) url = String(url).replace(/\/$/, '');
      return isAsciiUrl(url) ? url : null;
    }).catch(function () { return null; });
    return networkCache;
  }
  /* path 如 '/#/spot/3'；有局域网地址拼局域网 URL，否则返回当前源文字地址 */
  function shareUrl(path) {
    return networkInfo().then(function (base) {
      return base
        ? { url: base + path, lan: true }
        : { url: location.origin + path, lan: false };
    });
  }
  function qrInto(el, text) {
    el.innerHTML = '';
    try {
      if (typeof global.QRCode === 'function') {
        /* qrcodejs */
        new global.QRCode(el, { text: text, width: 256, height: 256, correctLevel: global.QRCode.CorrectLevel ? global.QRCode.CorrectLevel.M : undefined });
        return true;
      }
      if (global.QRCode && typeof global.QRCode.toCanvas === 'function') {
        var canvas = document.createElement('canvas');
        el.appendChild(canvas);
        global.QRCode.toCanvas(canvas, text, { width: 256, margin: 1 });
        return true;
      }
      if (typeof global.qrcode === 'function') {
        var qr = global.qrcode(0, 'M');
        qr.addData(text); qr.make();
        el.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true });
        var svg = el.querySelector('svg');
        if (svg) { svg.style.width = '100%'; svg.style.height = '100%'; }
        return true;
      }
    } catch (e) { /* 落入文字降级 */ }
    return false;
  }
  /* 二维码区块：有局域网 IP 才出码；旁显文字地址 + 复制 + 同 WiFi 提示 */
  function qrBlockHtml() {
    return '<div class="share-qr-wrap"><div class="qr-box" data-qr-box>' +
      '<span style="color:var(--muted);font-size:13px">正在获取局域网地址…</span></div>' +
      '<div style="flex:1;min-width:200px"><div class="qr-url" data-qr-url>—</div>' +
      '<div class="qr-hint" data-qr-hint></div>' +
      '<button type="button" class="qr-copy" data-qr-copy style="background:rgba(20,168,154,.14);border-color:rgba(20,168,154,.4);color:var(--brand-deep)">' +
      icon('link', 'sm') + '复制地址</button></div></div>';
  }
  function mountQr(root, path) {
    var box = root.querySelector('[data-qr-box]');
    if (!box) return;
    shareUrl(path).then(function (r) {
      var urlEl = root.querySelector('[data-qr-url]');
      var hintEl = root.querySelector('[data-qr-hint]');
      var copyBtn = root.querySelector('[data-qr-copy]');
      if (urlEl) urlEl.textContent = r.url;
      if (copyBtn) copyBtn.onclick = function () {
        copyText(r.url).then(function () { toast('地址已复制'); });
      };
      if (!r.lan) {
        box.style.display = 'none';
        if (hintEl) hintEl.textContent = '未检测到局域网地址，暂不生成二维码；可复制上方地址在手机浏览器打开。';
        return;
      }
      if (qrInto(box, r.url)) {
        if (hintEl) hintEl.textContent = '手机与电脑连接同一 WiFi 后，扫码即可打开。';
      } else {
        box.style.display = 'none';
        if (hintEl) hintEl.textContent = '二维码组件未加载；手机与电脑连接同一 WiFi 后，在手机浏览器输入上方地址即可打开。';
      }
    });
  }

  /* ---- 分享 Sheet（iOS 风格） ---- */
  function shareSheet(spot) {
    var path = '/#/spot/' + spot.id;
    var mask = document.createElement('div'); mask.className = 'sheet-mask';
    var sheet = document.createElement('div'); sheet.className = 'sheet material-regular';
    sheet.innerHTML =
      '<div style="display:flex;gap:14px;align-items:center;margin-bottom:18px">' +
      '<img src="' + esc(spotImg(spot)) + '" alt="" style="width:64px;height:64px;border-radius:16px;object-fit:cover">' +
      '<div style="min-width:0"><div style="font-weight:600;color:var(--ink);font-size:17px">' + esc(spot.name) + '</div>' +
      '<div style="color:var(--muted);font-size:13.5px;display:flex;gap:4px;align-items:center">' + icon('pin', 'sm') + esc(regionOf(spot)) + ' · 阜阳</div></div></div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">' +
      shareBtn('link', '复制链接', 'copy') + shareBtn('qr', '手机扫码', 'qr') + shareBtn('share', '系统分享', 'sys') +
      '</div><div id="share-qr" style="display:none;padding:18px 0 4px">' + qrBlockHtml() + '</div>' +
      '<button class="btn btn-ghost" style="width:100%;margin-top:14px" data-act="cancel">取消</button>';
    document.body.appendChild(mask); document.body.appendChild(sheet);
    if (global.FX) FX.bindGlow(sheet);
    function close() { mask.remove(); sheet.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    mask.onclick = close;
    sheet.querySelector('[data-act=cancel]').onclick = close;
    sheet.querySelector('[data-act=copy]').onclick = function () {
      shareUrl(path).then(function (r) {
        copyText(r.url).then(function () { toast('链接已复制'); close(); });
      });
    };
    sheet.querySelector('[data-act=sys]').onclick = function () {
      shareUrl(path).then(function (r) {
        if (navigator.share) navigator.share({ title: spot.name + ' · 颍上风华', url: r.url }).catch(function () {});
        else copyText(r.url).then(function () { toast('链接已复制'); });
        close();
      });
    };
    sheet.querySelector('[data-act=qr]').onclick = function () {
      var box = sheet.querySelector('#share-qr');
      var show = box.style.display === 'none';
      box.style.display = show ? 'block' : 'none';
      if (show) mountQr(box, path);
    };
    function shareBtn(ic, label, act) {
      return '<button data-act="' + act + '" style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px 6px;border-radius:18px;background:rgba(255,255,255,.75);border:1px solid var(--line);font-size:13.5px;font-weight:500;color:var(--ink)">' +
        icon(ic, 'lg') + label + '</button>';
    }
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    return new Promise(function (res) {
      var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); res();
    });
  }

  global.UI = {
    logo: logo, logoMark: logoMark, icon: icon, CAT_ICON: CAT_ICON, esc: esc, stars: stars,
    avatar: avatar, spotImg: spotImg, regionOf: regionOf, ticketLabel: ticketLabel,
    toast: toast, modal: modal, confirmBox: confirmBox, shareSheet: shareSheet, copyText: copyText,
    networkInfo: networkInfo, shareUrl: shareUrl, qrInto: qrInto, qrBlockHtml: qrBlockHtml, mountQr: mountQr
  };
})(window);
