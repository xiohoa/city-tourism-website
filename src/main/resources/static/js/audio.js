/* ============================================================
   背景音乐「湖光漫游」+ 景点讲解（与空间版同版同步）
   - 背景音乐：WebAudio 本地实时合成原创五声音阶环境乐
     （拨弦 + 弦乐垫），非现成歌曲，零网络请求 / 零 CDN。
     点击开屏进入（用户手势）后才启动；手动关过记住偏好。
   - 景点讲解：12 个景点各一份讲解稿 + 预录中文语音
     （static/audio/spot-{id}.mp3，点播才加载）。
     注：「颍」读 yǐng（第三声），录制时 TTS 输入用同音字
     「影」保证读音，页面讲解稿保持原字「颍」。
   - 讲解时背景音乐自动降低，结束/暂停后恢复；
     离开详情或切换景点自动停止上一段（卡片→同景点详情续播）。
   - 当前句高亮按句长加权估算，与录音误差在句内。
   ============================================================ */
(function (global) {
  'use strict';
  var esc = (global.UI && UI.esc) || function (s) { return String(s == null ? '' : s); };
  var icon = (global.UI && UI.icon) || function () { return ''; };

  var NARRATION = {
  "1": {
    "name": "八里河旅游区",
    "sentences": [
      "欢迎来到八里河旅游区，这里是颍上县最开阔的一片湖光。",
      "湖面辽阔，岛屿错落，沿湖慢慢走，风里都是水汽。",
      "你可以沿着湖边栈道散步，看湿地芦苇随风起伏，湖边亭子也是停下来看水的好地方。",
      "这里不适合赶路，适合留出大半天，带家人把节奏放慢。",
      "天气晴好的时候，湖面和天空连成一片，随手一拍都很舒展。",
      "逛累了就在湖边坐一会儿，听听水声，这正是八里河最动人的地方。",
      "出发前记得看好天气，湖边风大，带一件薄外套会更舒服。"
    ]
  },
  "2": {
    "name": "颍州西湖",
    "sentences": [
      "欢迎来到颍州西湖，这是阜阳人心里最温柔的一片湖。",
      "湖岸绿树环绕，亭台水榭点缀其间，环湖步道很适合慢慢散步。",
      "清晨的湖面安静清透，傍晚则最动人，倒影和晚霞一起落进水里。",
      "你可以沿湖走一圈，不必设定终点，走到哪儿，风景就跟到哪儿。",
      "湖边的树荫和长椅，是本地人发呆、聊天、看落日的日常去处。",
      "如果只在阜阳留一个黄昏，把它交给颍州西湖，不会错。",
      "湖边步道平坦好走，带老人和孩子来散步也很合适。"
    ]
  },
  "3": {
    "name": "迪沟生态旅游区",
    "sentences": [
      "欢迎来到迪沟生态旅游区，这里是颍上的一片绿色秘境。",
      "绿意层层叠叠，水杉林笔直挺立，栈道与水面相连，鸟鸣声此起彼伏。",
      "走在林间小路上，空气里都是草木的清香，城市的吵闹一下子远了。",
      "这里的湿地景观保存得很好，适合喜欢自然、想深呼吸的人慢慢逛。",
      "建议放慢脚步，留意水边的倒影和林间的光影，处处都是小惊喜。",
      "迪沟的美不张扬，它安安静静地等你走近。",
      "雨后初晴时来，林间雾气缭绕，是另一番清新的景象。"
    ]
  },
  "4": {
    "name": "尤家花园",
    "sentences": [
      "欢迎来到尤家花园，这里是颍上一处值得细看的园林。",
      "砖墙、庭院与老树相映成趣，门窗上的雕花细节，藏着匠人的手艺。",
      "园子讲究一步一景，青砖小径串起各个院落，转个弯就是另一番天地。",
      "这里适合喜欢园林和老建筑的人，不必匆忙，慢慢看格局与光影。",
      "老树参天，夏日里满园清凉，坐在庭院里，心也跟着静下来。",
      "尤家花园的美，在于岁月沉淀下来的从容。",
      "拍照时不妨留意门窗与砖墙的纹理，细节里全是故事。"
    ]
  },
  "5": {
    "name": "阜阳生态乐园",
    "sentences": [
      "欢迎来到阜阳生态乐园，这里是亲子出游的轻松选择。",
      "大草坪、湖水和摩天轮，构成了这里明快又开阔的画面。",
      "孩子们可以在草坪上尽情放电，大人也能在湖边偷个闲。",
      "园内绿化很好，游乐项目与自然风光搭配，周末氛围尤其热闹。",
      "建议带上野餐垫，在树荫下坐一会儿，看摩天轮慢慢转动。",
      "这里的快乐很简单，就是一家人不赶路地待上半天。",
      "傍晚的湖边最舒服，夕阳落在草坪上，画面格外温柔。"
    ]
  },
  "6": {
    "name": "阜阳文峰塔",
    "sentences": [
      "欢迎来到阜阳文峰塔，它是这座城市最有辨识度的地标。",
      "塔身挺拔，飞檐层层，站在塔下抬头看，自有一种庄重气势。",
      "砖塔的细节值得细看，每一层檐口都凝聚着古人的匠心。",
      "黄昏时分最值得来，塔影与晚霞同框，是阜阳最经典的画面。",
      "塔下广场是本地人散步休闲的地方，老城氛围扑面而来。",
      "来到阜阳，不看一眼文峰塔，总觉得少了点什么。",
      "如果时间允许，等到华灯初上，夜色里的塔又是另一番模样。"
    ]
  },
  "7": {
    "name": "奎星楼",
    "sentences": [
      "欢迎来到奎星楼，它静静立在阜阳市区，守着城市的记忆。",
      "楼体飞檐翘角，砖木结构讲究，近看细节，处处见功夫。",
      "它不张扬，却自带历史感，是老阜阳人熟悉的城市坐标。",
      "楼下街巷烟火气十足，历史建筑与市井生活就这样挨在一起。",
      "建议绕楼慢慢走一圈，从不同角度看它的轮廓与光影。",
      "奎星楼像城市记忆里的一页，值得你停下来读一读。",
      "逛完楼，再去周边街巷尝尝本地小吃，老城味道一并带走。"
    ]
  },
  "8": {
    "name": "清颍公园",
    "sentences": [
      "欢迎来到清颍公园，这里藏着阜阳最真实的慢生活。",
      "荷塘、亭台与树荫步道，是本地人晨练散步的日常舞台。",
      "清晨来，你能看到打太极、练嗓子的人们，烟火气十足。",
      "湖面清风拂过，荷叶层层叠叠，夏天来尤其好看。",
      "这里不需要攻略，随便找条步道走走，累了就在亭子里歇脚。",
      "清颍公园的美不在惊艳，而在它陪伴一座城过日子的样子。",
      "傍晚时分，广场上热闹起来，这正是公园最有生活气的时候。"
    ]
  },
  "9": {
    "name": "管仲老街",
    "sentences": [
      "欢迎来到管仲老街，这里是颍上烟火气最浓的地方。",
      "牌坊之下，老街石板路向前延伸，老宅建筑与小吃摊交错排开。",
      "颍上是管仲故里一带，老街的砖瓦里，藏着两千多年的故事。",
      "在这里逛，节奏刚刚好，边走边吃，边看老宅的门窗与巷子。",
      "傍晚夜市摊位亮起灯，街巷夜景与美食香气一起热闹起来。",
      "想感受阜阳的市井气息，来管仲老街走一趟就够了。",
      "格拉条、卷馍这些本地味道，在老街里都能找到。"
    ]
  },
  "10": {
    "name": "阜阳市博物馆",
    "sentences": [
      "欢迎来到阜阳市博物馆，想了解阜阳从哪里来，先来这里。",
      "馆内展陈脉络清楚，从历史沿革到地方民俗，一步步带你读懂这座城。",
      "老物件和讲解牌相配合，哪怕没有讲解，也能看得津津有味。",
      "这里很适合带孩子来，互动展项让历史变得生动好懂。",
      "建议预留充足时间，从头慢慢看，不要走马观花。",
      "走出博物馆再看阜阳的街道，你会有不一样的眼光。",
      "参观结束后，不妨去周边的老街巷走走，古今对照更有意思。"
    ]
  },
  "11": {
    "name": "阜阳市革命烈士纪念馆",
    "sentences": [
      "欢迎来到阜阳市革命烈士纪念馆，这里是一处庄重安静的纪念空间。",
      "展墙与历史照片，记录着这片土地上先烈们的故事。",
      "群英谱前驻足，一个个名字背后，都是一段值得铭记的人生。",
      "参观的过程令人动容，适合带孩子来了解这段历史。",
      "在这里，请放轻脚步，放慢节奏，用心感受这份庄重。",
      "铭记历史，是为了更好地珍惜今天的安宁生活。",
      "离开前，可以在纪念空间前静默片刻，向先烈致敬。"
    ]
  },
  "12": {
    "name": "临泉千里跃进大别山纪念园",
    "sentences": [
      "欢迎来到临泉千里跃进大别山纪念园，这里纪念着一段光辉的革命历程。",
      "纪念园开阔肃穆，广场与主体建筑相衬，气势庄重。",
      "展陈内容讲述了千里跃进大别山的壮举，值得静下心来细看。",
      "这里是红色教育的好去处，适合研学团队和家庭一起来。",
      "站在广场上远眺，能感受到历史的厚重与先辈的勇气。",
      "这是一次值得专程而来的红色之旅，愿你满载感动而归。",
      "建议提前了解相关历史背景，参观时会更有共鸣。"
    ]
  }
};

  /* ================= 背景音乐 ================= */
  var pref = { on: true, vol: 0.55, muted: false };
  try {
    var saved = JSON.parse(localStorage.getItem('fy_bgm_pref') || 'null');
    if (saved) { pref.on = saved.on !== false; pref.vol = Math.min(1, Math.max(0, Number(saved.vol) || 0.55)); pref.muted = !!saved.muted; }
  } catch (e) { /* 偏好损坏用默认 */ }
  function savePref() { try { localStorage.setItem('fy_bgm_pref', JSON.stringify(pref)); } catch (e) {} }

  var bgm = { ctx: null, master: null, playing: false, started: false, timer: null, padTimer: null, noteIdx: 4, chordIdx: 0 };
  var SCALE = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25]; /* C 五声音阶 */
  var CHORDS = [
    [130.81, 196.00, 261.63, 329.63], /* C  */
    [110.00, 164.81, 261.63, 329.63], /* Am */
    [87.31, 174.61, 220.00, 261.63],  /* F  */
    [98.00, 196.00, 246.94, 293.66]   /* G  */
  ];
  var ducked = false;

  function bgmTargetGain() {
    if (!bgm.playing || pref.muted) return 0;
    return pref.vol * 0.42 * (ducked ? 0.22 : 1);
  }
  function applyGain(fast) {
    if (!bgm.ctx || !bgm.master) return;
    var t = bgm.ctx.currentTime;
    bgm.master.gain.cancelScheduledValues(t);
    bgm.master.gain.setTargetAtTime(bgmTargetGain(), t, fast ? 0.12 : 0.6);
  }
  function pluck(freq, when, vol) {
    var ctx = bgm.ctx;
    [[freq, 'triangle', vol], [freq * 2, 'sine', vol * 0.35]].forEach(function (cfg) {
      var osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = cfg[1]; osc.frequency.value = cfg[0];
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(cfg[2], when + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 2.4);
      osc.connect(g); g.connect(bgm.master);
      osc.start(when); osc.stop(when + 2.6);
    });
  }
  function pad(chord, when, dur) {
    var ctx = bgm.ctx;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900; filter.Q.value = 0.4;
    filter.connect(bgm.master);
    chord.forEach(function (freq) {
      [-4, 4].forEach(function (cents) {
        var osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'sine'; osc.frequency.value = freq; osc.detune.value = cents;
        g.gain.setValueAtTime(0, when);
        g.gain.linearRampToValueAtTime(0.028, when + dur * 0.35);
        g.gain.linearRampToValueAtTime(0, when + dur);
        osc.connect(g); g.connect(filter);
        osc.start(when); osc.stop(when + dur + 0.1);
      });
    });
  }
  function scheduleLoop() {
    if (!bgm.playing) return;
    /* 旋律：五声音阶随机漫步，带休止，像湖边拨弦 */
    var step = function () {
      if (!bgm.playing) return;
      if (Math.random() > 0.22) {
        bgm.noteIdx += [ -2, -1, -1, 0, 1, 1, 2 ][Math.floor(Math.random() * 7)];
        bgm.noteIdx = Math.max(0, Math.min(SCALE.length - 1, bgm.noteIdx));
        pluck(SCALE[bgm.noteIdx], bgm.ctx.currentTime + 0.05, 0.13);
        if (Math.random() > 0.72) pluck(SCALE[Math.max(0, bgm.noteIdx - 2)] / 2, bgm.ctx.currentTime + 0.05, 0.07);
      }
      bgm.timer = setTimeout(step, 1050 + Math.random() * 750);
    };
    var padStep = function () {
      if (!bgm.playing) return;
      pad(CHORDS[bgm.chordIdx % CHORDS.length], bgm.ctx.currentTime + 0.05, 10.5);
      bgm.chordIdx++;
      bgm.padTimer = setTimeout(padStep, 9600);
    };
    step(); padStep();
  }
  function startBgm() {
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) { refreshWidget(); return false; }
    if (!bgm.ctx) {
      bgm.ctx = new AC();
      bgm.master = bgm.ctx.createGain();
      bgm.master.gain.value = 0;
      var comp = bgm.ctx.createDynamicsCompressor();
      bgm.master.connect(comp); comp.connect(bgm.ctx.destination);
    }
    var p = bgm.ctx.resume();
    bgm.playing = true; bgm.started = true;
    clearTimeout(bgm.timer); clearTimeout(bgm.padTimer);
    scheduleLoop(); applyGain(false); refreshWidget();
    if (p && p.catch) p.catch(function () { /* 浏览器仍拦截时状态由 ctx.state 如实反映 */ refreshWidget(); });
    return true;
  }
  function pauseBgm() {
    bgm.playing = false;
    clearTimeout(bgm.timer); clearTimeout(bgm.padTimer);
    applyGain(true); refreshWidget();
  }
  function bgmAudible() { return !!(bgm.playing && bgm.ctx && bgm.ctx.state === 'running' && !pref.muted); }

  /* ---------- 悬浮开关 ---------- */
  var widget = null;
  function buildWidget() {
    if (widget) return;
    widget = document.createElement('div');
    widget.id = 'fy-bgm';
    widget.innerHTML =
      '<div class="bgm-panel" role="group" aria-label="背景音乐设置">' +
        '<h4>湖光漫游 · 背景音乐</h4>' +
        '<p>本地合成的原创五声音阶环境乐，讲解时自动降低音量。</p>' +
        '<div class="bgm-vol">' + icon('volume') +
          '<input type="range" id="fy-bgm-vol" min="0" max="100" step="1" aria-label="背景音乐音量">' +
          '<output id="fy-bgm-vol-out"></output></div>' +
        '<button type="button" class="bgm-mute" id="fy-bgm-mute">静音</button>' +
      '</div>' +
      '<div class="bgm-pill">' +
        '<button type="button" class="bgm-main" id="fy-bgm-main" aria-pressed="false">' +
          icon('music') + '<span id="fy-bgm-label">背景音乐</span>' +
          '<span class="bgm-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
        '</button>' +
        '<button type="button" class="bgm-more" id="fy-bgm-more" aria-label="背景音乐音量设置" aria-expanded="false">' +
          icon('chevD') + '</button>' +
      '</div>';
    document.body.appendChild(widget);
    var vol = widget.querySelector('#fy-bgm-vol');
    vol.value = Math.round(pref.vol * 100);
    vol.addEventListener('input', function () {
      pref.vol = Number(vol.value) / 100; savePref(); applyGain(true); refreshWidget();
    });
    widget.querySelector('#fy-bgm-mute').onclick = function () {
      pref.muted = !pref.muted; savePref(); applyGain(true); refreshWidget();
    };
    widget.querySelector('#fy-bgm-more').onclick = function () {
      var open = widget.classList.toggle('open');
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    widget.querySelector('#fy-bgm-main').onclick = function () {
      if (bgm.playing) { pref.on = false; savePref(); pauseBgm(); }
      else { pref.on = true; savePref(); startBgm(); }
    };
    refreshWidget();
  }
  function refreshWidget() {
    if (!widget) return;
    var label = widget.querySelector('#fy-bgm-label');
    var main = widget.querySelector('#fy-bgm-main');
    var narrating = !!(narr.current && !narr.audio.paused && !narr.audio.ended);
    widget.classList.toggle('playing', bgmAudible());
    widget.classList.toggle('raised', /^#\/spot\//.test(location.hash || ''));
    if (narrating) label.textContent = '讲解中';
    else if (bgmAudible()) label.textContent = '背景音乐 · 播放中';
    else if (bgm.playing && pref.muted) label.textContent = '背景音乐 · 已静音';
    else if (!pref.on) label.textContent = '背景音乐 · 已暂停';
    else label.textContent = '背景音乐 · 点击播放';
    main.setAttribute('aria-pressed', bgm.playing ? 'true' : 'false');
    main.setAttribute('aria-label', bgm.playing ? '暂停背景音乐' : '播放背景音乐');
    var out = widget.querySelector('#fy-bgm-vol-out');
    if (out) out.textContent = Math.round(pref.vol * 100) + '%';
    var mute = widget.querySelector('#fy-bgm-mute');
    if (mute) { mute.classList.toggle('on', pref.muted); mute.textContent = pref.muted ? '已静音 · 点此恢复' : '静音'; }
  }

  /* ================= 景点讲解 ================= */
  var narr = { audio: null, current: null, status: 'idle', pendingSeek: null };
  narr.audio = new Audio();
  narr.audio.preload = 'none';

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function sentenceBounds(id) {
    var sents = (NARRATION[id] || {}).sentences || [];
    var weights = sents.map(function (s) { return s.length + 2; });
    var total = weights.reduce(function (a, b) { return a + b; }, 0) || 1;
    var acc = 0;
    return weights.map(function (w) { var b = [acc / total, (acc + w) / total]; acc += w; return b; });
  }
  function playNarration(id, name) {
    id = Number(id);
    if (!NARRATION[id]) return;
    if (narr.current && narr.current.id === id && narr.status === 'paused') {
      narr.audio.play().catch(function () { narr.status = 'error'; refreshNarration(); });
      return;
    }
    if (narr.current && narr.current.id === id && narr.status === 'playing') {
      narr.audio.pause(); return;
    }
    narr.current = { id: id, name: name || NARRATION[id].name };
    narr.status = 'loading';
    narr.audio.src = '/audio/spot-' + id + '.mp3';
    narr.audio.currentTime = 0;
    narr.audio.play().catch(function () {
      if (narr.current && narr.current.id === id) { narr.status = 'error'; refreshNarration(); }
    });
    refreshNarration();
  }
  function stopNarration() {
    if (!narr.current) return;
    narr.audio.pause();
    narr.audio.removeAttribute('src');
    narr.audio.load();
    narr.current = null; narr.status = 'idle'; narr.pendingSeek = null;
    ducked = false; applyGain(true);
    refreshNarration(); refreshWidget();
  }
  narr.audio.addEventListener('playing', function () {
    narr.status = 'playing'; ducked = true; applyGain(true);
    refreshNarration(); refreshWidget();
  });
  narr.audio.addEventListener('pause', function () {
    if (!narr.current) return;
    if (narr.status !== 'idle') narr.status = narr.audio.ended ? 'ended' : 'paused';
    ducked = false; applyGain(true);
    refreshNarration(); refreshWidget();
  });
  narr.audio.addEventListener('ended', function () {
    narr.status = 'ended'; ducked = false; applyGain(true);
    refreshNarration(); refreshWidget();
  });
  narr.audio.addEventListener('loadedmetadata', function () {
    if (narr.pendingSeek != null && isFinite(narr.audio.duration)) {
      narr.audio.currentTime = narr.pendingSeek * narr.audio.duration;
      narr.pendingSeek = null;
    }
    refreshNarration();
  });
  narr.audio.addEventListener('timeupdate', refreshNarration);
  narr.audio.addEventListener('error', function () {
    if (!narr.current) return;
    narr.status = 'error'; ducked = false; applyGain(true);
    refreshNarration(); refreshWidget();
    if (global.UI && UI.toast) UI.toast('讲解加载失败，请重试', true);
  });

  function seekNarration(id, name, frac) {
    frac = Math.min(0.999, Math.max(0, frac));
    if (narr.current && narr.current.id === Number(id) && isFinite(narr.audio.duration) && narr.audio.duration > 0) {
      narr.audio.currentTime = frac * narr.audio.duration;
      if (narr.audio.paused) narr.audio.play().catch(function () {});
    } else {
      narr.pendingSeek = frac;
      playNarration(id, name);
    }
    refreshNarration();
  }

  /* ---------- 详情页讲解卡 ---------- */
  function cardHtml(spot) {
    var data = NARRATION[spot.id];
    if (!data) return '';
    return '<section class="narr-card" id="fy-narr-card" data-narr-spot="' + spot.id + '" aria-label="景点讲解">' +
      '<div class="narr-head">' +
        '<span class="narr-ico">' + icon('headphones') + '</span>' +
        '<div class="narr-title"><b>听讲解 · ' + esc(spot.name) + '</b>' +
        '<span class="narr-status" data-narr-status>约 45 秒 · 中文语音讲解</span></div>' +
        '<div class="narr-acts">' +
          '<button type="button" class="narr-play" data-narr-toggle>' + icon('play') + '<span>听讲解</span></button>' +
          '<button type="button" class="narr-stop" data-narr-stop disabled>停止</button>' +
          '<button type="button" class="narr-script-btn" data-narr-script-btn aria-expanded="false">讲解稿</button>' +
        '</div>' +
      '</div>' +
      '<div class="narr-progress">' +
        '<input type="range" data-narr-seek min="0" max="1000" step="1" value="0" aria-label="讲解进度">' +
        '<span class="narr-time" data-narr-time>0:00 / 0:00</span>' +
      '</div>' +
      '<div class="narr-script" data-narr-script>' +
        data.sentences.map(function (s, i) {
          return '<span class="sent" data-sent="' + i + '" title="点此从这句开始听">' + esc(s) + '</span>';
        }).join('') +
      '</div>' +
    '</section>';
  }
  function bindDetail(spot) {
    var card = document.getElementById('fy-narr-card');
    if (!card || Number(card.getAttribute('data-narr-spot')) !== Number(spot.id)) return;
    card.querySelector('[data-narr-toggle]').onclick = function () { playNarration(spot.id, spot.name); };
    card.querySelector('[data-narr-stop]').onclick = function () { stopNarration(); };
    var scriptBtn = card.querySelector('[data-narr-script-btn]');
    scriptBtn.onclick = function () {
      var open = card.classList.toggle('script-open');
      scriptBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    var seek = card.querySelector('[data-narr-seek]');
    seek.addEventListener('input', function () { seekNarration(spot.id, spot.name, Number(seek.value) / 1000); });
    Array.prototype.forEach.call(card.querySelectorAll('[data-sent]'), function (el) {
      el.onclick = function () {
        var bounds = sentenceBounds(spot.id);
        var b = bounds[Number(el.getAttribute('data-sent'))];
        if (b) seekNarration(spot.id, spot.name, b[0] + 0.001);
      };
    });
    refreshNarration();
  }
  function refreshNarration() {
    /* 卡片快捷按钮状态（全站同类一并刷新） */
    Array.prototype.forEach.call(document.querySelectorAll('[data-listen]'), function (btn) {
      var on = !!(narr.current && narr.current.id === Number(btn.getAttribute('data-listen')) && narr.status === 'playing');
      btn.classList.toggle('playing', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.title = on ? '暂停讲解' : '听讲解';
    });
    var card = document.getElementById('fy-narr-card');
    if (!card) return;
    var spotId = Number(card.getAttribute('data-narr-spot'));
    var mine = !!(narr.current && narr.current.id === spotId);
    var toggle = card.querySelector('[data-narr-toggle]');
    var stop = card.querySelector('[data-narr-stop]');
    var status = card.querySelector('[data-narr-status]');
    var seek = card.querySelector('[data-narr-seek]');
    var time = card.querySelector('[data-narr-time]');
    var dur = mine && isFinite(narr.audio.duration) ? narr.audio.duration : 0;
    var cur = mine ? narr.audio.currentTime : 0;
    if (mine && narr.status === 'playing') {
      toggle.innerHTML = icon('pause') + '<span>暂停</span>';
      status.textContent = '正在讲解，背景音乐已自动降低';
      card.classList.add('script-open');
    } else if (mine && narr.status === 'loading') {
      toggle.innerHTML = icon('pause') + '<span>加载中…</span>';
      status.textContent = '讲解加载中…';
    } else if (mine && narr.status === 'paused') {
      toggle.innerHTML = icon('play') + '<span>继续</span>';
      status.textContent = '已暂停，点继续接着听';
    } else if (mine && narr.status === 'ended') {
      toggle.innerHTML = icon('play') + '<span>再听一遍</span>';
      status.textContent = '讲解结束';
    } else if (mine && narr.status === 'error') {
      toggle.innerHTML = icon('play') + '<span>重试</span>';
      status.textContent = '讲解加载失败，请重试';
    } else {
      toggle.innerHTML = icon('play') + '<span>听讲解</span>';
      status.textContent = '约 45 秒 · 中文语音讲解';
    }
    stop.disabled = !mine || narr.status === 'idle';
    if (document.activeElement !== seek) seek.value = dur > 0 ? Math.round(cur / dur * 1000) : 0;
    time.textContent = fmt(cur) + ' / ' + fmt(dur);
    /* 当前句高亮（句长加权估算） */
    var bounds = sentenceBounds(spotId);
    var frac = dur > 0 ? cur / dur : -1;
    Array.prototype.forEach.call(card.querySelectorAll('[data-sent]'), function (el, i) {
      var b = bounds[i];
      el.classList.toggle('on', !!(mine && b && frac >= b[0] && frac < b[1] && narr.status !== 'ended'));
    });
  }

  /* ---------- 卡片快捷按钮 ---------- */
  function quickHtml(spot) {
    if (!NARRATION[spot.id]) return '';
    return '<button type="button" class="listen-btn" data-listen="' + spot.id + '" data-listen-name="' + esc(spot.name) +
      '" aria-label="听讲解：' + esc(spot.name) + '" aria-pressed="false" title="听讲解">' + icon('headphones') + '</button>';
  }
  function bindQuick(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('[data-listen]'), function (btn) {
      if (btn.dataset.listenBound) return; btn.dataset.listenBound = '1';
      btn.addEventListener('click', function (e) {
        e.stopPropagation(); e.preventDefault();
        playNarration(Number(btn.getAttribute('data-listen')), btn.getAttribute('data-listen-name'));
      });
    });
    refreshNarration();
  }

  /* ================= 启动与路由联动 ================= */
  function maybeStartFromSplash(e) {
    if (!pref.on || bgm.playing) return;
    var t = e.target;
    if (t && t.closest && t.closest('#splash')) startBgm();
  }
  document.addEventListener('click', maybeStartFromSplash, true);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') && document.getElementById('splash') && pref.on && !bgm.playing) startBgm();
  }, true);
  function closePanel() {
    if (!widget) return;
    widget.classList.remove('open');
    var more = widget.querySelector('#fy-bgm-more');
    if (more) more.setAttribute('aria-expanded', 'false');
  }
  document.addEventListener('click', function (e) {
    if (widget && widget.classList.contains('open') && !widget.contains(e.target)) closePanel();
  });
  global.addEventListener('hashchange', function () {
    /* 离开详情/切换景点自动停止；卡片讲解进同景点详情则续播 */
    if (narr.current && location.hash !== '#/spot/' + narr.current.id) stopNarration();
    closePanel();
    refreshWidget();
  });
  global.addEventListener('beforeunload', function () { stopNarration(); pauseBgm(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildWidget);
  else buildWidget();

  global.FYAudio = {
    cardHtml: cardHtml, bindDetail: bindDetail,
    quickHtml: quickHtml, bindQuick: bindQuick,
    playNarration: playNarration, stopNarration: stopNarration,
    startBgm: startBgm, pauseBgm: pauseBgm,
    narration: NARRATION,
    _state: function () {
      return { bgmPlaying: bgm.playing, bgmAudible: bgmAudible(), pref: pref,
        narrId: narr.current ? narr.current.id : null, narrStatus: narr.status,
        narrTime: narr.audio.currentTime, narrDur: narr.audio.duration, ducked: ducked };
    }
  };
})(window);
