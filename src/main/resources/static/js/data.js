/* ============================================================
   Mock 内容层：旅行路线 / 文化专题 / 美食（与真实 API 分离）
   路线时长为游览建议，不含未经核实的交通距离
   ============================================================ */
(function (global) {
  'use strict';
  global.MockData = {
    categories: ['全部景点', '园林景点', '生态景区', '古桥古塔', '历史古迹', '人文场馆', '红色旅游'],
    regions: ['全部地区', '颍州区', '颍泉区', '颍上县', '临泉县', '阜阳市区', '阜阳市'],
    routes: [
      { id: 'r1', title: '阜阳城市漫步一日游', img: '/images/route-1.webp', days: '1 天', desc: '从古塔到老街，慢慢走完一座城的日常。', spotIds: [6, 7, 8, 10], tags: ['城市漫步', '轻松'] },
      { id: 'r2', title: '颍上湖光园林之旅', img: '/images/route-2.webp', days: '1–2 天', desc: '把时间留给湖面、树影和园林里的风。', spotIds: [1, 3, 4, 9], tags: ['湖光', '园林'] },
      { id: 'r3', title: '阜阳历史文化探索', img: '/images/route-3.webp', days: '1 天', desc: '在古塔、老街与博物馆之间读一座城。', spotIds: [6, 7, 9, 10], tags: ['历史', '人文'] },
      { id: 'r4', title: '亲子自然休闲之旅', img: '/images/route-4.webp', days: '1 天', desc: '草坪、湖水和不赶路的下午。', spotIds: [5, 2, 8], tags: ['亲子', '自然'] },
      { id: 'r5', title: '阜阳特色美食之旅', img: '/images/route-5.webp', days: '半天', desc: '跟着本地人的胃口，逛吃老城街巷。', spotIds: [9, 8, 7], tags: ['美食', '老街'] }
    ],
    culture: [
      { id: 'c1', title: '阜阳剪纸', img: '/images/culture-1.webp', desc: '一把剪刀，一张红纸，剪出颍淮人家的日子。', body: '阜阳剪纸是流传于颍淮大地的民间艺术，题材多取自生活场景与吉祥纹样。线条讲究连绵不断，一幅作品往往一次成型。走进本地非遗展陈，可以近距离看到艺人手中的纸如何变成画。（课程演示文案）' },
      { id: 'c2', title: '花鼓灯', img: '/images/culture-2.webp', desc: '锣鼓一响，脚步就有了自己的节奏。', body: '花鼓灯是淮河流域具有代表性的民间歌舞，舞者持扇、巾，步伐轻快，队形多变。它源于田间地头的庆祝，至今仍在节庆场合里热闹上演。（课程演示文案）' },
      { id: 'c3', title: '颍州文化', img: '/images/culture-3.webp', desc: '湖光与诗意，是这座城的底色。', body: '颍州之名沿用已久，颍河穿城而过，湖泊与园林散落其间。文人墨客曾在此停留，留下关于湖光山色的篇章，也让这座城多了一层书卷气。（课程演示文案）' },
      { id: 'c4', title: '管仲文化', img: '/images/culture-4.webp', desc: '老街的砖瓦里，藏着两千多年的故事。', body: '颍上是管仲故里一带，管仲老街以传统街巷风貌承载着地方记忆。漫步其间，牌坊、老宅与小吃摊交错，是感受阜阳市井气息的好去处。（课程演示文案）' },
      { id: 'c5', title: '地方戏曲', img: '/images/culture-5.webp', desc: '一腔一调，都是乡音。', body: '嗨子戏、淮北梆子等地方剧种在阜阳民间流传，唱腔质朴，故事多来自百姓生活。逢年过节的乡村戏台，至今仍是许多人记忆里的热闹。（课程演示文案）' },
      { id: 'c6', title: '传统民俗', img: '/images/culture-6.webp', desc: '节气、庙会与人间烟火。', body: '从春节庙会到端午龙舟，阜阳的民俗活动带着浓郁的江淮气息。它们不宏大，却真实——是这座城最动人的日常注脚。（课程演示文案）' }
    ],
    food: [
      { id: 'f1', title: '阜阳格拉条', img: '/images/food-1.webp', desc: '粗面配豆芽与芝麻酱，本地人的心头好。', body: '格拉条是阜阳标志性的面食：面条粗壮筋道，拌上豆芽、芝麻酱与辣椒油，香气扑鼻。街边小店里来一碗，是最地道的阜阳味道。（课程演示文案）' },
      { id: 'f2', title: '阜阳卷馍', img: '/images/food-2.webp', desc: '薄皮卷起满满的馅，一口满足。', body: '卷馍用薄面皮卷入豆芽、面筋等馅料，再浇上调味汁，软糯与爽脆交织。早餐摊与夜市上都少不了它的身影。（课程演示文案）' },
      { id: 'f3', title: '枕头馍', img: '/images/food-3.webp', desc: '形似枕头，麦香十足。', body: '枕头馍因形状得名，个头大、层次多，掰开能闻到浓浓的麦香。配一碗咸汤，就是一顿扎实的阜阳早餐。（课程演示文案）' },
      { id: 'f4', title: '太和板面', img: '/images/food-4.webp', desc: '宽面劲道，汤头醇厚。', body: '太和板面以宽厚劲道的面条和醇厚的汤底闻名，配上辣椒与牛肉，热辣过瘾，是皖北面食的代表之一。（课程演示文案）' }
    ],
    heroSlides: [
      { img: '/images/hero-1.webp', spotId: 1, concept: false, place: '八里河旅游区' },
      { img: '/images/hero-2.webp', spotId: 2, concept: false, place: '颍州西湖' },
      { img: '/images/hero-3.webp', spotId: 6, concept: false, place: '颍河两岸 · 阜阳' },
      { img: '/images/hero-4.webp', spotId: 9, concept: false, place: '管仲老街' }
    ]
  };

  /* 后台「路线/文化/美食」编辑的本机覆盖（后端暂无内容 API，
     覆盖保存在本机浏览器 localStorage，游客端同机即时生效） */
  try {
    var overrides = JSON.parse(localStorage.getItem('fy_content_overrides') || '{}');
    ['routes', 'culture', 'food'].forEach(function (kind) {
      (global.MockData[kind] || []).forEach(function (item) {
        var o = overrides[item.id];
        if (o) Object.keys(o).forEach(function (k) { if (k !== 'id') item[k] = o[k]; });
      });
    });
  } catch (e) { /* 覆盖损坏时用内置内容 */ }
})(window);
