/* ============================================================
   06 Three.js 点云塔（仅 Hero）
   程序化多层飞檐粒子坐标（文峰塔意象）/ 白与淡青 / 呼吸 /
   30–60 秒自转 / 鼠标避让弹性归位 / 容器层拖拽慢转 /
   Canvas pointer-events:none 不挡按钮 / 离开 dispose 释放 WebGL /
   WebGL 或 three.min.js 加载失败 → 静态 SVG 线稿降级 /
   DPR ≤ 1.5 / <30fps 粒子减半 / hidden 暂停 / reduced-motion 静态
   禁：彩色连线、星空、网格。
   ============================================================ */
(function (global) {
  'use strict';
  var reduced = global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = global.matchMedia && matchMedia('(pointer:fine)').matches;

  /* 静态 SVG 线稿降级（与 Logo 同源的塔形语言） */
  function svgFallback(vivid, align, sunset) {
    var lines = '';
    var tiers = [
      [150, 52, 46], [138, 108, 62], [126, 168, 78], [114, 232, 94], [102, 300, 110]
    ];
    tiers.forEach(function (t) {
      var cx = 200, y = t[1], half = t[2];
      lines += '<path d="M' + (cx - half) + ' ' + y + ' Q' + cx + ' ' + (y + 16) + ' ' + (cx + half) + ' ' + y + '"/>';
      lines += '<path d="M' + (cx - half * .62) + ' ' + (y + 4) + ' L' + (cx - half * .55) + ' ' + (y + 46) +
        ' M' + (cx + half * .62) + ' ' + (y + 4) + ' L' + (cx + half * .55) + ' ' + (y + 46) + '"/>';
    });
    return '<svg class="tower-svg" viewBox="0 0 400 470"' + (align ? ' preserveAspectRatio="none"' : '') +
      ' fill="none" stroke="' + (sunset ? 'rgba(255,214,140,.98)' : vivid ? 'rgba(120,255,238,.98)' : 'rgba(230,248,244,.85)') + '" ' +
      'stroke-width="' + (vivid ? '3.4' : '2') + '" stroke-linecap="round" aria-hidden="true" ' +
      'style="filter:drop-shadow(0 0 6px ' + (sunset ? 'rgba(255,180,84,.9)' : 'rgba(45,230,210,.85)') + ')">' +
      '<path d="M200 8v26M178 44h44M200 34l-22 14h44Z"/>' + lines +
      '<path d="M92 392h216M70 424c34-18 68 18 102 0s68 18 102 0 40 14 56 4"/>' +
      '<circle cx="200" cy="215" r="178" stroke="rgba(190,232,222,.35)" stroke-dasharray="2 9"/></svg>';
  }

  /* 程序化塔体粒子：塔身收分 + 五层飞檐（檐口外挑、檐角微翘）+ 塔刹 + 基座水纹 */
  function buildPoints(count, vivid, sunset) {
    var pts = new Float32Array(count * 3);
    var cols = new Float32Array(count * 3);
    /* sunset：落日天空适配——金白檐口/塔刹、深青塔身，亮天空上对比明显 */
    var white = sunset ? [1.0, 0.94, 0.78] : vivid ? [1.0, 1.0, 1.0] : [0.96, 0.99, 1.0],
        cyan = sunset ? [1.0, 0.72, 0.30] : vivid ? [0.22, 0.98, 0.92] : [0.62, 0.90, 0.86],
        deep = sunset ? [0.0, 0.52, 0.62] : vivid ? [0.02, 0.78, 0.88] : [0.45, 0.78, 0.82];
    var tiers = 5;
    function rnd(a, b) { return a + Math.random() * (b - a); }
    for (var i = 0; i < count; i++) {
      var r = Math.random(), x, y, z, c;
      if (r < 0.10) {
        /* 塔刹 */
        var t = Math.random();
        y = 2.55 + t * 0.85;
        var rad = 0.10 * (1 - t * 0.75);
        var a = Math.random() * Math.PI * 2;
        x = Math.cos(a) * rad; z = Math.sin(a) * rad;
        c = white;
      } else if (r < 0.88) {
        var tier = Math.floor(Math.random() * tiers);       /* 0 顶层 → 4 底层 */
        var tierY = 2.45 - tier * 0.92;                      /* 每层檐口高度 */
        var bodyHalf = 0.34 + tier * 0.13;                   /* 塔身半宽（向下放宽） */
        var eaveHalf = bodyHalf + 0.42;                      /* 飞檐外挑 */
        var kind = Math.random();
        if (kind < 0.52) {
          /* 飞檐面：方形檐面 + 边缘上翘 */
          var ex = rnd(-1, 1), ez = rnd(-1, 1);
          var edge = Math.max(Math.abs(ex), Math.abs(ez));
          x = ex * eaveHalf; z = ez * eaveHalf;
          y = tierY + Math.pow(edge, 3) * 0.16 + rnd(-0.015, 0.015);
          c = edge > 0.86 ? white : cyan;
        } else if (kind < 0.82) {
          /* 塔身墙面（四面） */
          var face = Math.floor(Math.random() * 4);
          var u = rnd(-1, 1), v = Math.random();
          y = tierY - 0.06 - v * 0.78;
          var half = bodyHalf + v * 0.035;
          if (face === 0) { x = u * half; z = half; }
          else if (face === 1) { x = u * half; z = -half; }
          else if (face === 2) { x = half; z = u * half; }
          else { x = -half; z = u * half; }
          c = Math.random() < 0.3 ? white : deep;
        } else {
          /* 檐下斗拱圈 */
          var a2 = Math.random() * Math.PI * 2;
          var rr = bodyHalf + rnd(0.02, 0.16);
          x = Math.cos(a2) * rr; z = Math.sin(a2) * rr;
          y = tierY - rnd(0.02, 0.12);
          c = cyan;
        }
      } else {
        /* 基座 + 颍河水纹双环 */
        var ring = Math.random();
        var a3 = Math.random() * Math.PI * 2;
        var rad3 = ring < 0.5 ? rnd(0.85, 1.05) : rnd(1.25, 1.5);
        x = Math.cos(a3) * rad3; z = Math.sin(a3) * rad3 * 0.92;
        y = -2.28 + Math.sin(a3 * 3) * 0.045 + rnd(-0.02, 0.02);
        c = ring < 0.5 ? cyan : deep;
      }
      pts[i * 3] = x; pts[i * 3 + 1] = y; pts[i * 3 + 2] = z;
      var jitter = rnd(0.86, 1);
      cols[i * 3] = c[0] * jitter; cols[i * 3 + 1] = c[1] * jitter; cols[i * 3 + 2] = c[2] * jitter;
    }
    return { positions: pts, colors: cols };
  }

  function mount(container, opts) {
    if (!container) return null;
    var isMobile = global.innerWidth < 768;
    /* density/opacity 可调：叠在摄影上时降密度降亮度，避免像噪点 */
    var density = (opts && opts.density) || 1;
    var baseOpacity = (opts && opts.opacity) || 0.92;
    var targetCount = Math.round((isMobile ? 1500 : 4200) * density);

    function fallback(reason) {
      container.innerHTML = svgFallback(opts && opts.vivid, opts && opts.align, opts && opts.sunset) +
        '<span class="tower-hint">文峰塔 · 线稿</span>';
      container.setAttribute('data-tower', 'svg-fallback');
      if (global.console) console.info('[tower] SVG 降级：' + reason);
      return { dispose: function () {}, mode: 'svg' };
    }

    if (typeof global.THREE === 'undefined') return fallback('three.min.js 未加载');
    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    var gl = null;
    try {
      gl = canvas.getContext('webgl2') || canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl');
    } catch (e) { gl = null; }
    if (!gl) return fallback('WebGL 不可用');

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
    } catch (e) { return fallback('WebGLRenderer 创建失败'); }
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.5)); /* DPR ≤ 1.5 */
    container.appendChild(canvas);
    var hint = document.createElement('span');
    hint.className = 'tower-hint';
    hint.textContent = fine ? '拖动旋转 · 文峰塔' : '文峰塔';
    container.appendChild(hint);
    container.setAttribute('data-tower', 'webgl');

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
    camera.position.set(0, 0.35, 9.4);
    camera.lookAt(0, 0.1, 0);

    var data = buildPoints(targetCount, opts && opts.vivid, opts && opts.sunset);
    var base = data.positions.slice();
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    var mat = new THREE.PointsMaterial({
      size: (opts && opts.sunset) ? (isMobile ? 0.058 : 0.052) : (opts && opts.vivid) ? (isMobile ? 0.052 : 0.046) : (isMobile ? 0.042 : 0.034), vertexColors: true, transparent: true,
      opacity: baseOpacity, depthWrite: false, blending: (opts && opts.sunset) ? THREE.NormalBlending : THREE.AdditiveBlending, sizeAttenuation: true
    });
    var points = new THREE.Points(geo, mat);
    var group = new THREE.Group();
    group.add(points);
    group.rotation.y = -0.5;
    var alignFit = !!(opts && opts.align);
    if (alignFit) { group.position.y = -0.60; }
    scene.add(group);

    function resize() {
      var w = container.clientWidth || 400, h = container.clientHeight || 470;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    global.addEventListener('resize', resize);

    var alive = true, raf = 0, start = performance.now();
    var rotY = -0.5, velY = 0, dragging = false, lastX = 0;
    var mouse = { x: 99, y: 99, active: false };
    var offsets = new Float32Array(targetCount * 3);
    var vel = new Float32Array(targetCount * 3);
    var frames = 0, fpsStart = performance.now(), halved = false;

    /* 拖拽在容器层处理，Canvas 本身 pointer-events:none，不挡按钮 */
    function onDown(e) {
      if (e.target.closest && e.target.closest('button,a')) return;
      dragging = true; lastX = e.clientX; velY = 0;
    }
    function onMoveDrag(e) {
      if (!dragging) return;
      var dx = e.clientX - lastX;
      lastX = e.clientX;
      rotY += dx * 0.006;
      velY = dx * 0.006;
    }
    function onUp() { dragging = false; }
    function onMove(e) {
      if (!fine || e.pointerType === 'touch') return;
      var r = container.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      mouse.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
      mouse.active = mouse.x > -1.4 && mouse.x < 1.4 && mouse.y > -1.4 && mouse.y < 1.4;
    }
    container.addEventListener('pointerdown', onDown);
    global.addEventListener('pointermove', onMoveDrag, { passive: true });
    global.addEventListener('pointerup', onUp);
    global.addEventListener('pointermove', onMove, { passive: true });

    function renderFrame(now) {
      var t = (now - start) / 1000;
      /* 呼吸：整体微缩放 + 透明度 */
      var breathe = reduced ? 0 : Math.sin(t * (Math.PI * 2 / 6));
      if (alignFit) {
        /* 与实景塔同高同宽：x 收窄、y 拉伸，粒子包围盒填满对齐容器 */
        group.scale.set(0.60 * (1 + breathe * 0.008), 1.14 * (1 + breathe * 0.008), 0.60);
      } else {
        group.scale.setScalar(1 + breathe * 0.012);
      }
      mat.opacity = baseOpacity - 0.04 + breathe * 0.05;
      if (alignFit && !dragging) {
        /* 对齐模式只做小角度摆动描摹，不整圈旋转以免与实景塔错位 */
        rotY += ((reduced ? 0 : Math.sin(t * 0.16) * 0.20) - rotY) * 0.03 + velY;
        velY *= 0.94;
      } else if (!dragging && !reduced) {
        rotY += (Math.PI * 2 / 45) / 60 + velY;   /* 约 45 秒自转一圈 */
        velY *= 0.94;
      }
      group.rotation.y = rotY;
      group.rotation.x = reduced ? 0.04 : 0.04 + Math.sin(t * 0.22) * 0.02;

      /* 鼠标避让 + 弹性归位（仅桌面、非 reduced） */
      var pos = geo.attributes.position.array;
      var needUpdate = false;
      if (fine && !reduced && mouse.active) {
        var mx = mouse.x * 2.1, my = mouse.y * 2.5;
        var cos = Math.cos(-rotY), sin = Math.sin(-rotY);
        var lx = mx * cos, lz = mx * sin;   /* 近似变换到塔体局部坐标 */
        for (var i = 0; i < targetCount; i++) {
          var j = i * 3;
          var dx = base[j] - lx, dy = base[j + 1] - my, dz = base[j + 2] - lz;
          var d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < 0.55) {
            var f = (0.55 - d2) * 0.055;
            var inv = 1 / Math.max(0.18, Math.sqrt(d2));
            vel[j] += dx * inv * f; vel[j + 1] += dy * inv * f; vel[j + 2] += dz * inv * f;
          }
        }
        needUpdate = true;
      }
      for (var k = 0; k < targetCount * 3; k++) {
        if (vel[k] !== 0 || offsets[k] !== 0) {
          vel[k] += -offsets[k] * 0.045;   /* 弹簧 */
          vel[k] *= 0.86;                  /* 阻尼 */
          offsets[k] += vel[k];
          if (Math.abs(offsets[k]) < 0.0004 && Math.abs(vel[k]) < 0.0004) {
            offsets[k] = 0; vel[k] = 0;
          }
          pos[k] = base[k] + offsets[k];
          needUpdate = true;
        }
      }
      if (needUpdate) geo.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);
    }

    function loop(now) {
      raf = 0;
      if (!alive || document.hidden) return;
      renderFrame(now);
      /* <30fps 粒子减半（只做一次） */
      frames++;
      if (!halved && now - fpsStart > 2400) {
        var fps = frames * 1000 / (now - fpsStart);
        if (fps < 30) {
          halved = true;
          geo.setDrawRange(0, Math.floor(targetCount / 2));
          if (global.console) console.info('[tower] fps=' + fps.toFixed(1) + '，粒子减半');
        }
        frames = 0; fpsStart = now;
      }
      if (!reduced) raf = requestAnimationFrame(loop);
    }
    function onVis() {
      if (!document.hidden && alive && !reduced && !raf) {
        fpsStart = performance.now(); frames = 0;
        raf = requestAnimationFrame(loop);
      }
    }
    document.addEventListener('visibilitychange', onVis);
    if (reduced) {
      renderFrame(performance.now());   /* 静态一帧 */
    } else {
      raf = requestAnimationFrame(loop);
    }

    function dispose() {
      if (!alive) return;
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      global.removeEventListener('resize', resize);
      global.removeEventListener('pointermove', onMoveDrag);
      global.removeEventListener('pointerup', onUp);
      global.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerdown', onDown);
      geo.dispose(); mat.dispose();
      renderer.dispose();
      if (renderer.forceContextLoss) renderer.forceContextLoss();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }
    if (global.Router && !(opts && opts.keepOnRoute)) Router.onLeave(dispose);
    return { dispose: dispose, mode: 'webgl', count: targetCount };
  }

  global.Tower = { mount: mount, svgFallback: svgFallback };
})(window);
