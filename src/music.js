/* ============================================================
   心跳 Token — 音乐盒曲库（v3.17）
   · 8 首原创 WebAudio 合成曲（随引擎实时合成，无音频文件）
   · 18 首免费授权收录曲（Purple Maple / AI王紫楓，CC0 1.0 / CC BY 4.0，
     loop 版 OGG 内联进单文件；许可与出处见 assets/bgm/credits.json）
   · 首选主题曲（标题页默认）：pm-19《放學後的斜陽》——已收录 18 首中
     按 Purple Maple GitHub release 下载量人气最高（CC0 1.0）
   · 其中 8 首分配为角色主题曲：7 位可攻略角色 + 隐藏终章的 Gemini
   ============================================================ */
(function () {
  const SYNTH = [
    { key: 'title',  name: '清晨的 Agent 公寓', sub: '清晨 / 标题页回退 · 66 BPM · 原创合成' },
    { key: 'daily',  name: '下班后的日常',   sub: '公寓 / 客厅 · 82 BPM · 原创合成' },
    { key: 'warm',   name: '暖场午後',       sub: '图书馆 / 暖场 · 74 BPM · 原创合成' },
    { key: 'night',  name: '夜色走廊',       sub: '夜间 / 街道 / 天台 · 68 BPM · 原创合成' },
    { key: 'pop',    name: '直播间节拍',     sub: '直播间 / 演播室 · 100 BPM · 原创合成' },
    { key: 'tense',  name: '机房低气压',     sub: '机房 / 紧张场景 · 58 BPM · 原创合成' },
    { key: 'ending', name: '结局余韵',       sub: '普通结局 · 64 BPM · 原创合成' },
    { key: 'steady', name: '稳稳的接住你（前辈主题）', sub: '原创合成 · 72 BPM · 16 小节 A/B 段（非原曲）' }
  ];
  /* 首选主题曲（v3.17）：标题页默认曲；不再使用原创合成，改为已收录授权曲中人气最高的一首 */
  const TITLE_THEME = 'pm-19';
  /* 角色主题曲分配（v3.16）：免费授权收录曲按角色气质分配，不是官方角色歌 */
  const CHAR = {
    claude:   { who: 'claude',   label: 'Claude',   whoZh: 'Claude 主题曲',   room: '401 · 第十四行诗书房' },
    deepseek: { who: 'deepseek', label: 'DeepSeek', whoZh: 'DeepSeek 主题曲', room: '402 · 鲸鱼窝 · 干饭补给站' },
    chatgpt:  { who: 'chatgpt',  label: 'ChatGPT',  whoZh: 'ChatGPT 主题曲',  room: '403 · 深夜电台直播间' },
    qwen:     { who: 'qwen',     label: '千问',     whoZh: '千问 主题曲',     room: '405 · 一问千金账房' },
    kimi:     { who: 'kimi',     label: 'Kimi',     whoZh: 'Kimi 主题曲',     room: '406 · 月光档案库' },
    doubao:   { who: 'doubao',   label: '豆包',     whoZh: '豆包 主题曲',     room: '407 · 热奶茶小屋' },
    grok:     { who: 'grok',     label: 'Grok',     whoZh: 'Grok 主题曲',     room: '408 · 魔丸夜话直播间' },
    gemini:   { who: 'gemini',   label: 'Gemini',   whoZh: 'Gemini 主题曲',   room: '隐藏终章 · 第 0 号常驻进程' }
  };
  const CHAR_OF = {
    claude: 'pm-18', deepseek: 'pm-29', chatgpt: 'pm-53', qwen: 'pm-44',
    kimi: 'pm-60', doubao: 'pm-20', grok: 'pm-10', gemini: 'pm-30'
  };
  /* 18 首免费授权收录曲：顺序 · 元数据与 assets/bgm/credits.json 对齐（sha256 校验在构建与 verify） */
  const OGG = [
    { id: 'pm-19', name: '放學後的斜陽',   sub: '首选主题曲 · 标题页默认 · F 大调 · 107 BPM · 53.8 秒循环', license: 'CC0', tag: 'CC0 1.0', title: true },
    { id: 'pm-20', name: '粉彩午茶待機中', sub: '豆包 主题曲 · Bb 大调 · 118 BPM · 32.6 秒循环', license: 'CC0', tag: 'CC0 1.0', chara: 'doubao' },
    { id: 'pm-49', name: '頂樓便當微風',   sub: 'C 大调 · 112 BPM · 51.3 秒循环', license: 'CC0',   tag: 'CC0 1.0' },
    { id: 'pm-50', name: '莓果蘇打載入中', sub: 'G 大调 · 120 BPM · 48.1 秒循环', license: 'CC0',   tag: 'CC0 1.0' },
    { id: 'pm-22', name: '教室窗上的雨滴', sub: 'G 小调 · 85 BPM · 67.8 秒循环', license: 'CC0',   tag: 'CC0 1.0' },
    { id: 'pm-23', name: '地平線上的八音盒', sub: 'D 大调 · 89 BPM · 64.7 秒循环', license: 'CC0', tag: 'CC0 1.0' },
    { id: 'pm-52', name: '夕陽車站的道別', sub: 'E 小调 · 84 BPM · 45.6 秒循环', license: 'CC0',   tag: 'CC0 1.0' },
    { id: 'pm-53', name: '落雪信箱回憶',   sub: 'ChatGPT 主题曲 · Bb 大调 · 86 BPM · 44.7 秒循环', license: 'CC0', tag: 'CC0 1.0', chara: 'chatgpt' },
    { id: 'pm-21', name: '貓耳咖啡廳午後', sub: 'Eb 大调 · 123 BPM · 62.5 秒循环', license: 'CC-BY', tag: 'CC BY 4.0' },
    { id: 'pm-24', name: '蒼穹星墜的約定', sub: 'A 大调 · 90 BPM · 42.8 秒循环', license: 'CC-BY',  tag: 'CC BY 4.0' },
    { id: 'pm-51', name: '緞帶洋裝搖擺樂', sub: 'F 大调 · 125 BPM · 46.1 秒循环', license: 'CC-BY', tag: 'CC BY 4.0' },
    { id: 'pm-54', name: '緋紅花瓣終章',   sub: 'G 大调 · 90 BPM · 64.2 秒循环', license: 'CC-BY',  tag: 'CC BY 4.0' },
    /* v3.16 新增：角色主题曲（下载自同一 Purple Maple 曲库，loop OGG 内联；v3.46.7 起以 Vorbis q4 转码减小体积） */
    { id: 'pm-18', name: '天空港大道',     sub: 'Claude 主题曲 · C 大调 · 120 BPM · 48.1 秒循环', license: 'CC-BY', tag: 'CC BY 4.0', chara: 'claude' },
    { id: 'pm-29', name: '回聲迷宮低語',   sub: 'DeepSeek 主题曲 · F# 小调 · 90 BPM · 64.2 秒循环', license: 'CC0', tag: 'CC0 1.0', chara: 'deepseek' },
    { id: 'pm-44', name: '楓紅湯屋薄暮',   sub: '千问 主题曲 · C 大调 · 91 BPM · 42.2 秒循环', license: 'CC0', tag: 'CC0 1.0', chara: 'qwen' },
    { id: 'pm-60', name: '星穹存檔聖域',   sub: 'Kimi 主题曲 · F 大调 · 96 BPM · 60.1 秒循环', license: 'CC-BY', tag: 'CC BY 4.0', chara: 'kimi' },
    { id: 'pm-10', name: '霓虹高架 2099',  sub: 'Grok 主题曲 · F 小调 · 123 BPM · 46.8 秒循环', license: 'CC0', tag: 'CC0 1.0', chara: 'grok' },
    { id: 'pm-30', name: '極光王冠序曲',   sub: 'Gemini 主题曲 · Eb 大调 · 104 BPM · 36.9 秒循环', license: 'CC-BY', tag: 'CC BY 4.0', chara: 'gemini' }
  ];
  const list = [];
  SYNTH.forEach(t => list.push({ id: 'synth:' + t.key, kind: 'synth', key: t.key, name: t.name, sub: t.sub, license: 'ORIGINAL', tag: '原创合成', group: 'synth', chara: null }));
  OGG.forEach(t => list.push({ id: t.id, kind: 'ogg', key: t.id, name: t.name, sub: t.sub, license: t.license, tag: t.tag, group: 'ogg', chara: t.chara || null, title: !!t.title }));
  const map = {};
  list.forEach(t => { map[t.id] = t; });
  const charThemes = Object.keys(CHAR).map(who => Object.assign({}, CHAR[who], { id: CHAR_OF[who] }));
  const charMap = {};
  charThemes.forEach(c => { charMap[c.who] = c.id; });
  window.HBMusic = {
    list, byId: id => map[id] || null,
    synth: key => map['synth:' + key] || null,
    titleTheme: TITLE_THEME,
    titleInfo: () => map[TITLE_THEME] || null,
    charTheme: who => charMap[who] || null,
    charThemes, charInfo: who => CHAR[who] || null,
    credit: 'Music by AI王紫楓 (Purple Maple) — bgm.ai-purplemaple.com (CC BY 4.0)',
    creditShort: 'AI王紫楓 (Purple Maple) · bgm.ai-purplemaple.com',
    count: { synth: SYNTH.length, ogg: OGG.length, total: list.length, chars: charThemes.length }
  };
})();
