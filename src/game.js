/* ============================================================
   心跳 Token — 游戏主逻辑（零依赖、离线运行）
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const Sprites = window.HBSprites;
  const Rooms = window.HBRooms;
  const Plan = window.HBPlan;
  const Tokenomics = window.HBTokenomics;
  const GroupChat = window.HBGroupChat;
  const Hallway = window.HBHallway;
  const Events = window.HBEvents;
  const Schedule = window.HBSchedule;
  const Main = window.HBMain;
  const BGs = window.HBBackgrounds;
  const STORY = window.HBStory;
  const PROFILES = window.HBProfiles;
  const { SPEAKERS, ROUTES, GIFTS, SIGN_REWARDS, TIPS, ENDINGS } = STORY;

  const HEROES = ['claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok'];
  const ALL_CHARS = ['claude', 'deepseek', 'chatgpt', 'gemini', 'qwen', 'kimi', 'doubao', 'grok'];
  const HERO_SHORT = { claude: '克', deepseek: '鲸', chatgpt: '龙', qwen: '千', kimi: 'K', doubao: '豆', grok: 'X' };
  const HERO_FULL = { claude: 'Claude', deepseek: 'DeepSeek', chatgpt: 'ChatGPT', qwen: '千问', kimi: 'Kimi', doubao: '豆包', grok: 'Grok' };
  const EXPR_LABEL = { normal: '平静', smile: '微笑', happy: '开心', blush: '害羞', sad: '低落', tear: '泪目', surprise: '惊讶', wink: '俏皮', think: '思考', pout: '生气', smirk: '得意', closed: '无语' };
  const TOTAL_ENDINGS = Object.keys(ENDINGS).length;
  const HIDDEN_TRUES = ['claude_true', 'deepseek_true', 'chatgpt_true', 'qwen_true', 'kimi_true', 'doubao_true', 'grok_true'];
  const LS = { meta: 'hb_meta_v2', auto: 'hb_auto_v2', saves: 'hb_saves_v2' };
  const SPEED = { slow: 40, normal: 23, fast: 10 };
  const BG_TRACK = { title: 'title', apartment: 'daily', apartment_night: 'night', library: 'warm', street: 'night', rooftop: 'night', studio: 'pop', server: 'tense', sakura: 'ending' };
  const VERSION = '3.46.7';

  /* ---------------- 工具函数 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  /* 房间资料里的 deep 字段是「高好感台词」，不是颜色；深色一律由代表色现算 */
  function darken(hex, k) {
    const m = /^#([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return '#3a2230';
    const n = parseInt(m[1], 16), f = 1 - (k == null ? .3 : k);
    const c = v => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0');
    return '#' + c(n >> 16) + c((n >> 8) & 255) + c(n & 255);
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function dateStr(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function yesterdayStr() { const d = new Date(); d.setDate(d.getDate() - 1); return dateStr(d); }
  function formatTime(ts) { const d = new Date(ts || Date.now()); return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function readJSON(key, fallback) { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; } }
  function writeJSON(key, val) { try { if (val == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 本地存储不可用时仍可游玩 */ } }

  /* ---------------- 剧本编译 ---------------- */
  function compile(steps) {
    const nodes = [], labels = {}, pending = [];
    for (const raw of steps) {
      if (raw.label) { pending.push(raw.label); continue; }
      const idx = nodes.length;
      for (const l of pending) { if (l in labels) throw new Error('重复的剧本标签：' + l); labels[l] = idx; }
      pending.length = 0;
      nodes.push(Object.assign({}, raw, { _i: idx }));
    }
    for (const l of pending) labels[l] = nodes.length;
    for (const n of nodes) {
      if (n.goto) {
        if (!(n.goto in labels)) throw new Error('找不到跳转标签：' + n.goto);
        n._next = labels[n.goto];
      } else if (n.choices) {
        n.choices = n.choices.map(c => {
          const o = Object.assign({}, c);
          if (o.to) { if (!(o.to in labels)) throw new Error('找不到选项标签：' + o.to); o._next = labels[o.to]; }
          else o._next = n._i + 1;
          return o;
        });
      } else {
        n._next = n._i + 1;
      }
    }
    return { nodes, labels };
  }
  const MAIN = compile(STORY.steps);
  const HIDDEN = compile(STORY.hiddenSteps);

  /* ---------------- 对话场景鉴赏（v3.40） ----------------
     32 个可重温的剧情对话场景：共通线 3 幕 + 七条路线各 4 幕 + 隐藏终章 1 幕。
     场景台词直接从剧本原文派生（不改写、不新增）：从章节卡后开始，沿「第一选项」路径
     收录开场至第一处选择后的前 12 句对话；解锁进度保存在 meta.appreciation，跨周目持久。 */
  const APPRECIATION_LIMIT = 12;
  const APPRECIATION_ROUTE_IDS = ['claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok'];
  function buildAppreciationScenes() {
    const scenes = [];
    function collectSceneLines(steps, labels, start, initialBg) {
      const lines = [];
      let bg = initialBg, cast = [], exps = {}, lastChar = null, lastExpr = 'normal';
      let i = start, guard = 0;
      while (i >= 0 && i < steps.length && lines.length < APPRECIATION_LIMIT && guard++ < 400) {
        const n = steps[i];
        if (!n || n.chapter || n.hub || n.ending || n.finale) break;
        if (n.bg) bg = n.bg;
        if (Array.isArray(n.cast)) { cast = n.cast.slice(); if (lastChar && cast.indexOf(lastChar) < 0) lastChar = null; }
        if (n.who && n.text) {
          const who = n.who;
          let char = null, expr = 'normal';
          /* v3.40.1：鉴赏舞台也要包含 Gemini（隐藏终章）——用 ALL_CHARS 而非只看七位可攻略模型 */
          if (ALL_CHARS.indexOf(who) >= 0) {
            if (cast.indexOf(who) < 0) cast = [who];
            if (n.expr) exps[who] = n.expr;
            char = who; lastChar = who; expr = exps[who] || 'normal';
          } else if (who === 'system') {
            char = null;
          } else {
            char = lastChar || cast.find(x => ALL_CHARS.indexOf(x) >= 0) || null;
            expr = char ? (exps[char] || 'normal') : 'normal';
          }
          if (char) { lastChar = char; lastExpr = expr; }
          lines.push({ who, char, expr, bg, text: n.text });
        }
        if (n.choices) {
          if (n.prompt && lines.length < APPRECIATION_LIMIT) lines.push({ who: 'narr', char: lastChar, expr: lastExpr, bg, text: n.prompt });
          const opt = n.choices[0];
          if (!opt) break;
          if (opt.to && labels[opt.to] != null) { i = labels[opt.to]; continue; }
          i++; continue;
        }
        if (n.goto && labels[n.goto] != null) { i = labels[n.goto]; continue; }
        i++;
      }
      return lines;
    }
    function buildFrom(steps, isHidden) {
      if (!Array.isArray(steps)) return;
      const labels = {};
      steps.forEach((s, idx) => { if (s && s.label) labels[s.label] = idx; });
      if (isHidden) {
        const first = steps[0] || {};
        const sc = { id: 'hidden', group: 'hidden', route: null, hidden: true, day: 7, dayLabel: 'SECRET', title: '隐藏终章 · 第 0 号常驻进程', jp: 'ハートビート・プロトコル', sub: '409 号室 · 心跳协议', bg: first.bg || 'server', label: '隐藏终章', jpGroup: 'SECRET END', emblem: '★', accent: '#8a4fc0', cardBg: '#2a2150', hint: '集齐七条 TRUE END 后，从标题进入隐藏终章解锁' };
        sc.lines = collectSceneLines(steps, labels, 0, sc.bg);
        if (sc.lines.length) scenes.push(sc);
        return;
      }
      let route = null;
      for (let idx = 0; idx < steps.length; idx++) {
        const s = steps[idx];
        if (s && s.label) {
          const m = /^route_(claude|deepseek|chatgpt|qwen|kimi|doubao|grok)_intro$/.exec(s.label);
          if (m) route = m[1];
        }
        if (!s || !s.chapter) continue;
        const ch = s.chapter;
        const r = route ? ROUTES[route] : null;
        const sc = {
          id: route ? (route + '_d' + ch.day) : ('main_d' + ch.day), group: route || 'main', route: route || null, hidden: false, day: ch.day, dayLabel: 'DAY ' + ch.day + ' / 7',
          title: ch.title, jp: ch.jp, sub: ch.sub || '', bg: ch.bg || 'apartment', label: r ? r.name : '共通线', jpGroup: r ? (r.jpTitle || r.jp) : 'COMMON ROUTE', emblem: r ? (r.emblem || r.name.charAt(0)) : '★',
          accent: r ? r.color : '#e86b8e', cardBg: r ? r.bg : '#fbe7ef',
          hint: r ? ('进入 ' + r.name + ' 线第 ' + ch.day + ' 日解锁') : (ch.day <= 1 ? '从序章开始新游戏解锁' : '推进共通线第 ' + ch.day + ' 日解锁')
        };
        sc.lines = collectSceneLines(steps, labels, idx + 1, sc.bg);
        if (sc.lines.length) scenes.push(sc);
      }
    }
    buildFrom(STORY.steps, false);
    buildFrom(STORY.hiddenSteps, true);
    scenes.forEach((sc, i) => { sc.order = i; });
    return scenes;
  }
  const APPRECIATION = buildAppreciationScenes();
  const APPRECIATION_BY_ID = {};
  const APPRECIATION_BY_KEY = {};
  APPRECIATION.forEach(sc => { APPRECIATION_BY_ID[sc.id] = sc; APPRECIATION_BY_KEY[sc.day + '|' + sc.title] = sc.id; });
  const APPRECIATION_NODE = {};
  (function mapAppreciationNodes() {
    let cur = null;
    MAIN.nodes.forEach(n => {
      if (n.chapter) cur = APPRECIATION_BY_KEY[n.chapter.day + '|' + n.chapter.title] || null;
      else if (n.hub || n.ending || n.finale) cur = null;
      if (cur != null) APPRECIATION_NODE[n._i] = cur;
    });
  })();

  /* ---------------- 音频（Web Audio 实时合成） ---------------- */
  const AudioEngine = (function () {
    let ctx = null, master = null, bgmBus = null, sfxBus = null, delay = null, timer = null, step = 0, nextT = 0, currentTrack = null, noiseBuf = null;
    /* v3.15：手动选曲（manualTrack = 'auto' 跟随场景 / 'synth:<key>' / 'pm-XX' 内嵌 OGG） */
    let playingSynth = null, manualTrack = 'auto', oggGain = null, oggSrc = null, oggCurGain = null, oggId = null, oggCache = {}, oggLoading = {}, playSeq = 0, onTrackError = null, onAudioState = null, failedOgg = {};
    const midi = m => 440 * Math.pow(2, (m - 69) / 12);
    const TRACKS = {
      title:  { bpm: 66, wave: 'sine',     chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], arp: [0, 2, 1, 3, 2, 1, 3, 2], pad: .034, lead: .042, bass: .048 },
      daily:  { bpm: 82, wave: 'triangle', chords: [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 55]], arp: [0, 1, 2, 3, 2, 1, 0, 2], pad: .026, lead: .03,  bass: .04 },
      warm:   { bpm: 74, wave: 'sine',     chords: [[50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 60], [45, 48, 52, 55]], arp: [0, 2, 3, 1, 2, 0, 3, 1], pad: .03,  lead: .036, bass: .042 },
      night:  { bpm: 68, wave: 'sine',     chords: [[45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 53], [40, 43, 47, 50]], arp: [0, 2, 1, 3, 2, 0, 1, 2], pad: .034, lead: .038, bass: .05 },
      pop:    { bpm: 100, wave: 'triangle', chords: [[53, 57, 60, 64], [55, 59, 62, 65], [57, 60, 64, 67], [52, 55, 59, 62]], arp: [0, 1, 2, 3, 1, 2, 3, 2], pad: .022, lead: .032, bass: .036 },
      tense:  { bpm: 58, wave: 'sine',     chords: [[45, 48, 52, 55], [44, 47, 51, 54], [42, 45, 49, 52], [43, 46, 50, 53]], arp: [0, 2, 3, 1, 0, 2, 1, 3], pad: .03,  lead: .028, bass: .05 },
      ending: { bpm: 64, wave: 'sine',     chords: [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 55]], arp: [0, 1, 2, 3, 2, 3, 1, 0], pad: .034, lead: .04,  bass: .046 },
      /* v3.13 · 原创合成《稳稳的接住你（前辈主题）》（听感定稿版）：16 小节 C 大调，72 BPM。
         A 段 | C | G/B | Am | F | C | G/B | F | G |，B 段 | F | G | Em | Am | F | G | C | G |；
         三角波主旋律（高八度轻叠 + 低八度暖层）+ 走动三角波低音 + 分解和弦琶音 + 星光铃音 + 反拍轻沙锤 + 1 拍延迟 + 左右声像。
         不是原曲《稳稳地接住你》的录音 / 歌词 / 旋律，只取「稳稳接住你」梗与前辈主题意象。 */
      steady: {
        bpm: 72, wave: 'triangle', delay: 0.8333,
        chords: [
          [48, 52, 55, 60], [47, 50, 55, 59], [45, 48, 52, 57], [41, 45, 48, 53],
          [48, 52, 55, 60], [47, 50, 55, 59], [41, 45, 48, 53], [43, 47, 50, 55],
          [41, 45, 48, 53], [43, 47, 50, 55], [40, 43, 47, 52], [45, 48, 52, 57],
          [41, 45, 48, 53], [43, 47, 50, 55], [48, 52, 55, 60], [43, 47, 50, 55]
        ],
        melody: [
          64, 0, 67, 0, 72, 71, 69, 0,
          67, 0, 71, 72, 74, 0, 71, 0,
          69, 0, 72, 0, 76, 74, 72, 0,
          69, 0, 72, 74, 72, 0, 69, 0,
          67, 0, 72, 0, 76, 74, 72, 0,
          74, 0, 71, 0, 74, 76, 74, 0,
          72, 0, 69, 0, 72, 74, 72, 0,
          71, 0, 74, 0, 71, 0, 67, 0,
          69, 0, 72, 0, 77, 76, 72, 0,
          74, 0, 79, 0, 77, 76, 74, 0,
          76, 0, 79, 0, 76, 74, 71, 0,
          72, 0, 76, 0, 72, 71, 69, 0,
          72, 0, 77, 0, 74, 72, 69, 0,
          74, 0, 71, 0, 74, 76, 74, 0,
          72, 0, 76, 0, 79, 76, 72, 0,
          74, 0, 71, 0, 67, 0, 0, 0
        ],
        dyn: [.86, .86, .88, .9, .92, .92, .94, .96, 1, 1, 1.03, 1.05, 1.05, 1.07, 1.1, .9],
        arp: [0, 1, 2, 3, 2, 1, 2, 1], arpOct: 24, arpGain: .5,
        arpBars: [.45, .45, .5, .5, .65, .65, .65, .7, .9, .92, .95, .95, .95, 1, 1, .8],
        bell: true, bellGain: .32,
        shaker: [.55, .3, .7, .34, .58, .3, .72, .4], shakerGain: .2, shakerDur: .095, shakerHp: 3800,
        pad: .0065, lead: .036, bass: .028, hold: true, leadHold: .5, padDur: 9.6, bassDur: 4.4, bassMode: 'walk', spread: true,
        double: .52, warm: .2, saw: .4, padPan: [-.6, -.2, .2, .6]
      }
    };
    function ensure() {
      if (ctx) return ctx;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
        /* v3.13：BGM 总线由 0.9 提到 3.0（+10.5 dB）——实测旧值下全曲 RMS 仅约 -38 dBFS，真机几乎听不见；音效总线同步提到 2.4 保持相对平衡 */
        bgmBus = ctx.createGain(); bgmBus.gain.value = 3.0; bgmBus.connect(master);
        sfxBus = ctx.createGain(); sfxBus.gain.value = 2.4; sfxBus.connect(master);
        /* v3.15：内嵌 OGG 曲目总线（独立于 3.0 倍的合成 BGM 总线，单曲增益在 startOggBuf 里按 0.62 上淡入） */
        oggGain = ctx.createGain(); oggGain.gain.value = 1.0; oggGain.connect(master);
        delay = ctx.createDelay(1.0); delay.delayTime.value = 0.36;
        const fb = ctx.createGain(); fb.gain.value = 0.28; delay.connect(fb); fb.connect(delay);
        const wet = ctx.createGain(); wet.gain.value = 0.22; delay.connect(wet); wet.connect(bgmBus);
        /* v3.46.1：AudioContext 被浏览器 autoplay 策略挂起后，在首次用户交互 resume 时同步刷新标题页 BGM 按钮状态 */
        ctx.onstatechange = function () {
          if (ctx && ctx.state === 'running' && meta && meta.settings && meta.settings.bgm && !timer && !oggSrc) restart();
          if (typeof onAudioState === 'function') { try { onAudioState(ctx ? ctx.state : 'none'); } catch (e) {} }
        };
      } catch (e) { ctx = null; }
      return ctx;
    }
    function panTo(node, pan) {
      if (pan == null || !ctx || !ctx.createStereoPanner) return node;
      const p = ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); return p;
    }
    function note(freq, t, dur, gain, type, bus, send, pan, hold) {
      if (!ctx) return;
      try {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
        const a = Math.min(0.09, dur * 0.25);
        const peak = Math.max(0.0002, gain);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + a);
        if (hold) {
          /* v3.13：持续时间型包络——hold === true 为 pad / bass（保持到末尾前再释放）；
             hold 为数值（0–0.9）时按 dur 的比例做释放（steady 主旋律 0.5 = 保持一半再缓释）；旧曲目仍按指数衰减（拨弦感） */
          const rel = typeof hold === 'number' ? Math.min(dur * hold, dur - a) : Math.min(0.55, dur * 0.3);
          g.gain.setValueAtTime(peak, Math.max(t + a, t + dur - rel));
        }
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); panTo(g, pan).connect(bus || bgmBus);
        if (send && delay) g.connect(delay);
        o.start(t); o.stop(t + dur + 0.06);
      } catch (e) { /* ignore audio glitch */ }
    }
    /* v3.13：轻沙锤（确定性伪随机白噪声 + 高通），只给旋律型曲目当反拍律动用 */
    function noiseHit(t, dur, gain, hp, pan) {
      if (!ctx) return;
      try {
        if (!noiseBuf) {
          noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
          const d = noiseBuf.getChannelData(0); let s = 20261220;
          for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; }
        }
        const src = ctx.createBufferSource(); src.buffer = noiseBuf;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.setValueAtTime(hp || 7000, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); panTo(g, pan).connect(bgmBus);
        src.start(t); src.stop(t + dur + 0.04);
      } catch (e) { /* ignore audio glitch */ }
    }
    function schedule() {
      const key = playingSynth || currentTrack;
      if (!ctx || !key || !meta.settings.bgm) return;
      const tr = TRACKS[key] || TRACKS.daily;
      const stepDur = (60 / tr.bpm) / 2;
      const loopLen = tr.melody ? tr.melody.length : 32;
      while (nextT < ctx.currentTime + 0.55) {
        const mStep = step % loopLen;
        const bar = Math.floor(mStep / 8);
        const chord = tr.chords[bar % tr.chords.length];
        const pos = mStep % 8;
        const dyn = tr.dyn ? tr.dyn[bar % tr.dyn.length] : 1;
        if (pos === 0) {
          chord.forEach((m, i) => note(midi(m), nextT, stepDur * (tr.padDur || 9), tr.pad * (i === 0 ? 1 : 0.75) * dyn, 'sine', bgmBus, false, tr.padPan ? tr.padPan[i] : null, !!tr.hold));
          if (tr.bassMode === 'walk') note(midi(chord[0]), nextT, stepDur * 4.1, tr.bass * dyn, 'triangle', bgmBus, false, null, true);
          else note(midi(chord[0] - 12), nextT, stepDur * 4, tr.bass, 'sine', bgmBus, false);
        }
        if (tr.bassMode === 'walk' && pos === 4) note(midi(chord[0] + (tr.bassFifth || 7)), nextT, stepDur * (tr.bassDur || 4.4), tr.bass * dyn * 0.82, 'triangle', bgmBus, false, null, true);
        if (tr.melody) {
          /* v3.12 / v3.13：旋律型曲目（《稳稳的接住你（前辈主题）》）——每步一个主旋律音，0 为休止；
             时值自适应（后一步有音 = 连奏 1.9 步，后一步空 = 句末长音 4.2 步），按小节 dyn 起伏 */
          const m = tr.melody[mStep];
          const n1 = tr.melody[(mStep + 1) % loopLen], n2 = tr.melody[(mStep + 2) % loopLen];
          const spread = tr.spread ? (n1 ? 1.9 : 4.2) : (tr.melodyDur || 2);
          if (m) {
            const g = tr.lead * dyn * (pos === 0 ? 1 : 0.92);
            note(midi(m), nextT, stepDur * spread, g, tr.wave, bgmBus, true, null, tr.leadHold || false);
            if (tr.double) note(midi(m + 12), nextT, stepDur * spread * 0.9, g * tr.double, 'triangle', bgmBus, true, 0.16);
            if (tr.warm) note(midi(m - 12), nextT, stepDur * spread, g * tr.warm, 'sine', bgmBus, true, -0.16);
            if (tr.saw) note(midi(m), nextT, stepDur * spread, g * tr.saw, 'sawtooth', bgmBus, false, null);
          }
          if (tr.arp) {
            const ai = tr.arp[pos];
            const ab = tr.arpBars ? tr.arpBars[bar % tr.arpBars.length] : 1;
            if (ai >= 0 && ab > 0) note(midi(chord[ai % chord.length] + (tr.arpOct || 12)), nextT, stepDur * 1.25, tr.lead * dyn * ab * (tr.arpGain || 0.3), 'triangle', bgmBus, true, pos % 2 ? 0.42 : -0.42);
          }
          if (tr.bell && pos === (tr.bellAt || 0)) note(midi(chord[3] + 24), nextT + stepDur * 0.02, stepDur * 2.2, tr.lead * dyn * (tr.bellGain || 0.22), 'triangle', bgmBus, true, bar % 2 ? 0.55 : -0.55);
          if (tr.shaker) {
            const sg = tr.shaker[pos];
            if (sg) noiseHit(nextT, tr.shakerDur || 0.085, tr.shakerGain * sg * dyn, tr.shakerHp || 7000, pos % 2 ? 0.34 : -0.34);
          }
        } else {
          const arpNote = chord[tr.arp[pos]] + 12;
          note(midi(arpNote), nextT, stepDur * 1.6, tr.lead * (pos % 2 === 0 ? 1 : 0.72), tr.wave, bgmBus, true);
          if (pos === 4 || pos === 7) note(midi(chord[2] + 24), nextT + stepDur * 0.5, stepDur * 1.2, tr.lead * 0.42, 'sine', bgmBus, true);
        }
        step++; nextT += stepDur;
      }
    }
    function stopSched() { if (timer) { clearInterval(timer); timer = null; } }
    function startSched(key) {
      const k = key || currentTrack;
      if (!ctx || !k || !TRACKS[k] || !meta.settings.bgm) return;
      stopSched(); playingSynth = k;
      /* v3.13：延迟时间随曲目设定（steady = 1 拍 0.8333 s，与节拍同步；旧曲目仍 0.36 s） */
      const tr0 = TRACKS[k];
      if (delay) delay.delayTime.value = (tr0 && tr0.delay) || 0.36;
      step = 0; nextT = ctx.currentTime + 0.12; schedule();
      timer = setInterval(schedule, 140);
    }
    /* v3.15：手动选曲 & 内嵌授权曲目（OGG → decodeAudioData → AudioBufferSourceNode 无缝循环） */
    function stopOgg() {
      if (oggSrc) { try { oggSrc.stop(); } catch (e) {} try { oggSrc.disconnect(); } catch (e) {} oggSrc = null; }
      if (oggCurGain) { try { oggCurGain.disconnect(); } catch (e) {} oggCurGain = null; }
      oggId = null;
    }
    function stopPlayback() { playSeq++; stopSched(); stopOgg(); playingSynth = null; }
    function effective() {
      const id = manualTrack || 'auto';
      if (id !== 'auto' && window.HBMusic && HBMusic.byId) {
        const it = HBMusic.byId(id);
        if (it) return it;
      }
      /* v3.16：自动模式下 currentTrack 也可指向内嵌授权 OGG（首选主题曲 / 角色主题曲 / 章节指定） */
      if (currentTrack && window.HBMusic && HBMusic.byId) {
        const og = HBMusic.byId(currentTrack);
        if (og && og.kind === 'ogg' && !failedOgg[og.id]) return og;
        /* v3.17：解码失败的 OGG 不再反复重试，回退到原创合成曲（标题页 → title，其余 → daily） */
        if (og && og.kind === 'ogg' && failedOgg[og.id] && HBMusic.synth) {
          const fb = HBMusic.synth(og.id === (HBMusic.titleTheme || 'pm-19') ? 'title' : 'daily');
          if (fb) return fb;
        }
      }
      if (currentTrack && window.HBMusic && HBMusic.synth) {
        const st = HBMusic.synth(currentTrack);
        if (st) return st;
      }
      if (currentTrack) return { id: 'synth:' + currentTrack, kind: 'synth', key: currentTrack, name: currentTrack, license: '原创合成', tag: '原创合成' };
      return null;
    }
    function ensureOgg(id, cb) {
      if (oggCache[id]) { cb(oggCache[id]); return; }
      if (oggLoading[id]) { oggLoading[id].push(cb); return; }
      oggLoading[id] = [cb];
      let settled = false;
      const finish = buf => {
        if (settled) return; settled = true;
        if (buf) oggCache[id] = buf;
        const cbs = oggLoading[id] || []; delete oggLoading[id];
        cbs.forEach(f => { try { f(buf); } catch (e) {} });
      };
      try {
        let uri = (window.HBBgm || {})[id];
        if (!uri) { const el = document.getElementById('bgm-' + id); if (el) uri = (el.content ? el.content.textContent : el.textContent || '').trim(); }
        if (!uri) { finish(null); return; }
        const b64 = uri.slice(uri.indexOf(',') + 1);
        const bin = atob(b64), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        const ret = ctx.decodeAudioData(u8.buffer, b => finish(b), () => finish(null));
        if (ret && ret.catch) ret.catch(() => finish(null));
      } catch (e) { finish(null); }
    }
    function startOggBuf(id, buf) {
      try {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.62, ctx.currentTime + 0.25);
        src.connect(g); g.connect(oggGain || master);
        src.start();
        oggSrc = src; oggCurGain = g; oggId = id;
        if (ctx.state === 'suspended') { try { ctx.resume().catch(() => {}); } catch (e) {} }
      } catch (e) { stopOgg(); return false; }
      return true;
    }
    function startOgg(id) {
      const seq = playSeq;
      ensureOgg(id, buf => {
        if (seq !== playSeq) return;
        if (!buf || !startOggBuf(id, buf)) {
          /* 解码 / 播放失败（例如不支持 Ogg Vorbis 的环境）：回退自动场景曲并通知 UI */
          failedOgg[id] = true;
          stopOgg(); manualTrack = 'auto'; if (meta && meta.settings) meta.settings.bgmTrack = 'auto';
          if (onTrackError) { try { onTrackError(id); } catch (e) {} }
          restart();
        } else if (failedOgg[id]) delete failedOgg[id];
      });
    }
    function restart() {
      stopPlayback();
      if (!ctx || !meta.settings.bgm) return;
      const it = effective(); if (!it) return;
      if (it.kind === 'ogg') startOgg(it.id);
      else if (it.key && TRACKS[it.key]) startSched(it.key);
    }
    function unlock() {
      ensure(); if (!ctx) return;
      if (ctx.state === 'suspended') {
        try {
          const p = ctx.resume();
          if (p && p.then) p.then(() => { if (typeof onAudioState === 'function') { try { onAudioState(ctx ? ctx.state : 'none'); } catch (e) {} } }).catch(() => {});
        } catch (e) {}
      }
      if (meta.settings.bgm && !timer && !oggSrc) restart();
      if (typeof onAudioState === 'function') { try { onAudioState(ctx ? ctx.state : 'none'); } catch (e) {} }
    }
    function setTrack(name) {
      if (!name) return;
      const changed = currentTrack !== name;
      currentTrack = name;
      if (manualTrack !== 'auto') return;
      if (ctx && meta.settings.bgm && (changed || (!timer && !oggSrc))) restart();
    }
    function setManual(id) {
      const ok = id === 'auto' || !!(window.HBMusic && HBMusic.byId && HBMusic.byId(id));
      const next = ok ? id : 'auto';
      if (manualTrack === next && (timer || oggSrc)) return;
      manualTrack = next;
      if (ctx && meta.settings.bgm) restart();
    }
    function applySettings() {
      if (!ctx) return;
      if (meta.settings.bgm) { if (!timer && !oggSrc) restart(); }
      else stopPlayback();
    }
    function sfx(kind) {
      if (!meta.settings.sfx) return;
      if (!ctx) ensure(); if (!ctx) return;
      if (ctx.state === 'suspended') { try { ctx.resume().catch(() => {}); } catch (e) {} }
      const t = ctx.currentTime + 0.01;
      const map = {
        click:  [[880, .05, .045, 'sine']],
        select: [[660, .08, .055, 'triangle'], [990, .12, .045, 'sine', .07]],
        heart:  [[880, .12, .05, 'sine'], [1108.7, .14, .045, 'sine', .08], [1318.5, .22, .045, 'sine', .16]],
        down:   [[330, .12, .045, 'sine'], [247, .2, .045, 'sine', .1]],
        open:   [[520, .07, .04, 'sine'], [780, .1, .038, 'sine', .05]],
        token:  [[1320, .08, .04, 'triangle'], [1760, .16, .038, 'triangle', .06]],
        stamp:  [[160, .16, .08, 'sine'], [660, .1, .038, 'triangle', .02], [990, .22, .038, 'sine', .1]],
        ending: [[523.25, .25, .045, 'sine'], [659.25, .25, .045, 'sine', .16], [783.99, .3, .045, 'sine', .32], [1046.5, .65, .05, 'sine', .5]],
        knock:  [[150, .09, .09, 'sine'], [120, .1, .09, 'sine', .17], [150, .09, .09, 'sine', .36]],
        door:   [[260, .12, .05, 'triangle'], [420, .2, .04, 'sine', .08], [620, .28, .035, 'sine', .2]]
      };
      (map[kind] || map.click).forEach(a => note(a[0], t + (a[4] || 0), a[1], a[2], a[3] || 'sine', sfxBus, false));
    }
    return {
      unlock, setTrack, applySettings, sfx,
      setManual, setErrorHandler: fn => { onTrackError = fn; },
      getTrack: () => { const it = effective(); if (!it) return null; return it.kind === 'ogg' ? it.id : it.key; },
      getMode: () => manualTrack || 'auto',
      getCurrent: () => { const it = effective(); return it ? { id: it.id, name: it.name, kind: it.kind, license: it.license } : null; },
      getAutoTrack: () => currentTrack,
      isOggPlaying: () => !!oggSrc, getOggId: () => oggId,
      isSynthPlaying: () => !!timer, getCacheCount: () => Object.keys(oggCache).length,
      /* v3.46.1：真实音频运行状态（被浏览器 autoplay 策略挂起时 ctx.state === 'suspended'） */
      isRunning: () => !!ctx && ctx.state === 'running',
      getState: () => ctx ? ctx.state : 'none',
      onStateChange: fn => { onAudioState = typeof fn === 'function' ? fn : null; }
    };
  })();

  /* ---------------- 元数据 & 签到 ---------------- */
  const DEFAULT_META = { v: 1, unlocked: [], appreciation: [], sign: { lastDate: null, streak: 0, total: 0 }, bonusTokens: 0, settings: { bgm: true, sfx: true, speed: 'normal', bgmTrack: 'auto' }, lastName: '用户' };
  function loadMeta() {
    const m = readJSON(LS.meta, null);
    const d = JSON.parse(JSON.stringify(DEFAULT_META));
    if (!m || typeof m !== 'object') return d;
    d.unlocked = Array.isArray(m.unlocked) ? m.unlocked.filter(x => ENDINGS[x]) : [];
    /* v3.40：对话场景鉴赏解锁进度；旧存档（无该字段）按已解锁结局推断已见章节，避免老玩家打开是空的 */
    if (Array.isArray(m.appreciation)) {
      m.appreciation.forEach(id => { if (APPRECIATION_BY_ID[id] && d.appreciation.indexOf(id) < 0) d.appreciation.push(id); });
    } else if (d.unlocked.length) {
      ['main_d1', 'main_d2', 'main_d3'].forEach(id => { if (APPRECIATION_BY_ID[id]) d.appreciation.push(id); });
      APPRECIATION_ROUTE_IDS.forEach(r => {
        if (d.unlocked.some(id => ENDINGS[id] && ENDINGS[id].char === r && !ENDINGS[id].hidden)) {
          ['d4', 'd5', 'd6', 'd7'].forEach(dd => { const id = r + '_' + dd; if (APPRECIATION_BY_ID[id]) d.appreciation.push(id); });
        }
      });
      if (d.unlocked.indexOf('gemini_true') >= 0 && APPRECIATION_BY_ID.hidden) d.appreciation.push('hidden');
    }
    d.sign = Object.assign(d.sign, m.sign && typeof m.sign === 'object' ? m.sign : {});
    d.bonusTokens = Number.isFinite(m.bonusTokens) ? Math.max(0, m.bonusTokens) : 0;
    d.settings = Object.assign(d.settings, m.settings && typeof m.settings === 'object' ? m.settings : {});
    if (!SPEED[d.settings.speed]) d.settings.speed = 'normal';
    /* v3.15：手动选曲持久化校验（默认 auto 跟随场景；无效值回落 auto） */
    if (d.settings.bgmTrack !== 'auto' && !(window.HBMusic && HBMusic.byId && HBMusic.byId(d.settings.bgmTrack))) d.settings.bgmTrack = 'auto';
    d.lastName = (typeof m.lastName === 'string' && m.lastName.trim()) ? m.lastName.trim().slice(0, 8) : '用户';
    return d;
  }
  let meta = loadMeta();
  function saveMeta() { writeJSON(LS.meta, meta); }
  /* v3.15：读档即应用手动选曲；内嵌 OGG 解码失败时回退自动并提示 */
  AudioEngine.setManual(meta.settings.bgmTrack || 'auto');
  AudioEngine.setErrorHandler(function (id) {
    meta.settings.bgmTrack = 'auto'; saveMeta();
    const it = window.HBMusic && HBMusic.byId ? HBMusic.byId(id) : null;
    if (typeof showToast === 'function') showToast('「' + (it ? it.name : id) + '」当前浏览器无法解码，已回到自动跟随场景', 'info');
    if (typeof modalOpen !== 'undefined' && modalOpen === 'music') renderMusicModal();
    if (typeof updateTitle === 'function') updateTitle();
  });

  function signInfo() {
    const today = dateStr(), s = meta.sign || {};
    if (s.lastDate === today) {
      const pos = (Math.max(1, s.streak || 1) - 1) % 7;
      return { canSign: false, today: true, pos, nextIndex: (pos + 1) % 7, claimedThrough: pos, reward: SIGN_REWARDS[pos], cycleDone: pos === 6, streak: Math.max(1, s.streak || 1) };
    }
    const cont = s.lastDate === yesterdayStr();
    const nextIndex = cont ? ((s.streak || 0) % 7) : 0;
    return { canSign: true, today: false, pos: -1, nextIndex, claimedThrough: nextIndex - 1, reward: SIGN_REWARDS[nextIndex], cycleDone: false, streak: cont ? (s.streak || 0) + 1 : 1 };
  }
  function doSignIn() {
    const info = signInfo(); if (!info.canSign) return null;
    const s = meta.sign;
    s.streak = info.streak; s.lastDate = dateStr(); s.total = (s.total || 0) + 1;
    const inRun = !!state && !state.finished && state.scriptId === 'main';
    const mult = inRun ? signMultToday() : 1;
    const reward = info.reward * mult;
    if (inRun) { state.tokens += reward; autosave(); }
    else { meta.bonusTokens = (meta.bonusTokens || 0) + info.reward; }
    saveMeta(); updateTitle(); if (state) updateHud(); updateHubLive();
    AudioEngine.sfx('stamp');
    return Object.assign({}, info, { baseReward: info.reward, mult, reward });
  }

  /* ---------------- 状态 ---------------- */
  let state = null;
  let SCRIPT = MAIN;
  let current = null;
  let renderedBg = null;
  let lastSpeaker = null;
  let typer = null, typeSeq = 0, autoTimer = null, autoMode = false, skipMode = false;
  let chapterActive = false, hubActive = false, endingActive = false, choiceLock = false;
  let corridorOpen = false, roomOpen = false, roomWho = null, roomLineIdx = 0, knockLock = false, corridorNoticeTimer = null;
  let groupChatOpen = false, gcDay = 1, gcIdx = 0, gcChoice = null, gcPendingPaid = 0, gcNode = null;
  let hallOpen = false, hallDay = 1, hallIdx = 0, hallChoice = null, hallEnc = null, hallPaid = 0;
  let roomPaidNow = 0, roomRevisit = false;
  let visitSetupId = null, visitSetupCtx = 'std', visitSetupEff = 'std';
  let modalOpen = null, confirmCb = null, currentEndingId = null, hubPaidShown = 0, apprView = null, apGalleryScroll = 0;

  function defaultAff() { const o = {}; HEROES.forEach(id => { o[id] = 6; }); return o; }
  function defaultExpr() { const o = {}; ALL_CHARS.forEach(id => { o[id] = 'normal'; }); return o; }
  function newState(name, bonus) {
    const seed = (((Date.now() & 0xfffffff) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 20261220;
    return {
      v: 1, scriptId: 'main', node: 0, name: name || '用户', day: 1, chapter: '', chapterJp: '', route: null,
      aff: defaultAff(), tokens: 80 + (bonus || 0), flags: {}, giftsToday: {}, ledger: [],
      cast: [], expr: defaultExpr(), bg: 'apartment',
      choicesMade: 0, tokensSpent: 0, giftsGiven: 0, log: [], finished: false, startedAt: Date.now(),
      runSeed: seed, eventPlan: Events.buildPlan(seed), main: 'stella'
    };
  }
  function normalizeState(s) {
    if (!s || typeof s !== 'object' || typeof s.node !== 'number' || !s.aff) return null;
    const base = newState(s.name || '用户', 0);
    const out = Object.assign(base, s);
    out.aff = Object.assign(defaultAff(), s.aff || {});
    out.flags = s.flags || {};
    out.giftsToday = s.giftsToday || {};
    out.expr = Object.assign(defaultExpr(), s.expr || {});
    out.cast = Array.isArray(s.cast) ? s.cast.filter(x => ALL_CHARS.indexOf(x) >= 0) : [];
    out.log = Array.isArray(s.log) ? s.log.slice(-240) : [];
    out.ledger = Array.isArray(s.ledger) ? s.ledger.filter(e => e && e.kind) : [];
    out.scriptId = s.scriptId === 'hidden' ? 'hidden' : 'main';
    if (!Number.isFinite(out.runSeed)) out.runSeed = (((Date.now() & 0xfffffff) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 20261220;
    if (!Array.isArray(out.eventPlan) || out.eventPlan.length !== 8 || !out.eventPlan.every(x => x == null || Events.get(x))) out.eventPlan = Events.buildPlan(out.runSeed);
    if (!Main.get(out.main)) out.main = 'stella';
    if (out.main === 'gemini' && !geminiUnlocked()) out.main = 'stella';
    out.finished = false;
    return out;
  }
  function makeSnapshot() { return { v: 1, ts: Date.now(), state: JSON.parse(JSON.stringify(state)) }; }
  function autosave() { if (!state || state.scriptId !== 'main' || state.finished) return; writeJSON(LS.auto, makeSnapshot()); }

  /* v3.31 / v3.38.3：称呼机制——任一 TRUE END 解锁前，日常对白叫玩家「用户」；
     攻略成功后改口叫输入框里的名字。addressName() 是唯一判定入口，meta.unlocked 持久化。
     addressName(true) 用于剧本里固定的「第一次改口 / 告白」节点：无论是否已解锁 TRUE END，
     这些节点都直呼玩家输入的真名（避免首次 TRUE 时改口台词前后都落回「用户」）。 */
  function addressName(real) {
    const won = meta && Array.isArray(meta.unlocked) && meta.unlocked.some(id => /_true$/.test(id));
    return ((real || won) && state && state.name) ? state.name : '用户';
  }
  function replaceVars(text) {
    return String(text == null ? '' : text)
      .replace(/\{name:real\}/g, addressName(true))
      .replace(/\{name\}/g, addressName());
  }
  /* v3.40：标题页 / 鉴赏场景回放时的称呼渲染（与 addressName 语义一致：未解锁 TRUE → 用户；解锁后 / 固定真名节点 → 输入名） */
  function appreciationVars(text) {
    const real = ((meta && meta.lastName) || '用户').trim().slice(0, 8) || '用户';
    const won = !!(meta && Array.isArray(meta.unlocked) && meta.unlocked.some(id => /_true$/.test(id)));
    return String(text == null ? '' : text).replace(/\{name:real\}/g, real).replace(/\{name\}/g, won ? real : '用户');
  }
  function isHero(who) { return ALL_CHARS.indexOf(who) >= 0; }
  function pushLog(who, text) {
    if (!state) return;
    if (!Array.isArray(state.log)) state.log = [];
    state.log.push({ who, text });
    if (state.log.length > 240) state.log.splice(0, state.log.length - 240);
  }

  /* ---------------- 背景 / 花瓣 / 立绘 ---------------- */
  function makePetals(container, count) {
    if (!container) return;
    container.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const p = document.createElement('i');
      p.className = 'petal';
      p.style.setProperty('--x', (Math.random() * 100).toFixed(1) + '%');
      p.style.setProperty('--s', (0.65 + Math.random() * 1.15).toFixed(2));
      p.style.setProperty('--dur', (9 + Math.random() * 9).toFixed(1) + 's');
      p.style.setProperty('--delay', (-Math.random() * 18).toFixed(1) + 's');
      p.style.setProperty('--drift', (Math.random() * 260 - 130).toFixed(0) + 'px');
      container.appendChild(p);
    }
  }
  function setGameBg(id, track) {
    const bg = BGs.ids.indexOf(id) >= 0 ? id : 'apartment';
    if (renderedBg !== bg) {
      renderedBg = bg;
      $('#game-bg').innerHTML = BGs.render(bg);
      const petals = $('#game-petals');
      if (bg === 'sakura') { if (!petals.childElementCount) makePetals(petals, 22); petals.classList.remove('hidden'); }
      else petals.classList.add('hidden');
    }
    AudioEngine.setTrack(track || BG_TRACK[bg] || 'daily');
  }
  /* v3.17：首选主题曲（标题页默认）——已收录 18 首授权曲中人气最高的 pm-19《放學後的斜陽》（CC0 1.0） */
  function titleTrackId() { return (window.HBMusic && HBMusic.titleTheme) || 'pm-19'; }
  /* v3.12：离开前辈房间 / 回 Hub 时恢复当前场景曲目（章节 track 优先，其次 bg 映射） */
  function restoreSceneTrack() {
    if (!state) { AudioEngine.setTrack(titleTrackId()); return; }
    AudioEngine.setTrack(state.track || BG_TRACK[state.bg] || 'daily');
  }
  /* v3.28：半身特写（galgame 的「アップ」取景）——强情绪台词自动切半身，普通台词保持全身；
     剧本可用 node.shot = 'bust' / 'full' 显式覆盖（覆盖优先级高于表情规则）。 */
  const BUST_EXPRS = ['blush', 'tear', 'sad', 'surprise'];
  function shotOf(node) {
    if (!node) return 'full';
    if (node.shot === 'bust' || node.shot === 'full') return node.shot;
    return BUST_EXPRS.indexOf(node.expr) >= 0 ? 'bust' : 'full';
  }
  /* v3.22：同一时刻只出场一位——当前发言者；旁白 / 玩家时仅单角色场景保留该角色立绘 */
  function renderCast(activeWho) {
    if (!state) return;
    const layer = $('#cast-layer');
    const cast = (state.cast || []);
    let show = null;
    if (activeWho && isHero(activeWho)) show = activeWho;
    else if (cast.length === 1 && isHero(cast[0])) show = cast[0];
    if (!show) { layer.className = 'cast-layer'; layer.innerHTML = ''; return; }
    const shot = state.shot === 'bust' ? 'bust' : 'full';
    layer.className = 'cast-layer single' + (show === activeWho ? ' has-active' : '') + (shot === 'bust' ? ' bust' : '');
    layer.innerHTML = `<div class="sprite-slot${show === activeWho ? ' active' : ''}${shot === 'bust' ? ' bust' : ''}" data-char="${show}" data-shot="${shot}">${Sprites.render(show, (state.expr && state.expr[show]) || 'normal', { shot })}</div>`;
  }
  function updateHud() {
    if (!state) return;
    const hiddenMode = state.scriptId === 'hidden';
    document.body.classList.toggle('hidden-mode', hiddenMode);
    $('#hud-day-en').textContent = hiddenMode ? 'FINALE' : ('DAY ' + state.day);
    $('#hud-day-cn').innerHTML = hiddenMode ? '终章' : `<span class="dc-dow">${Schedule.dow(state.day)}</span><span class="dc-num"> · 第 ${state.day} 日</span>`;
    $('#hud-chapter').textContent = state.chapter || '';
    $('#hud-chapter-jp').textContent = state.chapterJp || '';
    $('#hud-tokens').textContent = state.tokens;
    const heartIds = (() => {
      if (state.route) {
        const rest = HEROES.filter(id => id !== state.route).sort((a, b) => (state.aff[b] || 0) - (state.aff[a] || 0));
        return [state.route].concat(rest.slice(0, 2));
      }
      return HEROES.slice().sort((a, b) => (state.aff[b] || 0) - (state.aff[a] || 0) || HEROES.indexOf(a) - HEROES.indexOf(b)).slice(0, 3);
    })();
    $('#hud-hearts').innerHTML = heartIds.map(id => {
      const sp = SPEAKERS[id];
      return `<div class="heart-chip${state.route === id ? ' active' : ''}" data-hud-tier="${Tokenomics.tierLevel(state.aff[id] || 0)}" style="--c:${sp.color}" title="${sp.name} · ${Tokenomics.tierOf(id, state.aff[id] || 0).short} · 好感 ${state.aff[id]}"><span class="hc-ico">♥</span><span class="hc-name">${HERO_SHORT[id]}</span><span class="hc-val">${state.aff[id]}</span></div>`;
    }).join('');
    const si = signInfo();
    $('#hud-sign-dot').classList.toggle('hidden', !si.canSign);
    if (hubActive) updateHubLive();
  }
  function updateHubLive() {
    if (!hubActive || !current || !current.hub || !state) return;
    const t = $('#hub-tokens'); if (t) t.textContent = state.tokens;
    HEROES.forEach(id => {
      const val = state.aff[id] || 0;
      const v = document.querySelector('[data-hub-val="' + id + '"]'); if (v) v.textContent = val;
      const bar = document.querySelector('[data-hub-bar="' + id + '"]'); if (bar) bar.style.width = clamp(val, 0, 100) + '%';
      const tier = Tokenomics.tierOf(id, val);
      const badge = document.querySelector('[data-hub-tier="' + id + '"]');
      if (badge && tier) { badge.textContent = tier.short; badge.className = 'hub-tier tier-' + tier.level; }
    });
    const dot = $('#hub-sign-dot'); if (dot) dot.classList.toggle('hidden', !signInfo().canSign);
  }

  /* ---------------- 提示浮层 ---------------- */
  function showToast(text, type) {
    const layer = $('#toast-layer'); if (!layer) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.textContent = text;
    layer.appendChild(el);
    /* v3.30：最多 2 条——好感提示与角色回复成对出现，再多会向下堆到半身立绘的脸 */
    while (layer.children.length > 2) layer.removeChild(layer.firstElementChild);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 320); }, type === 'say' ? 3800 : 2600);
  }

  /* ---------------- 标题画面 ---------------- */
  function initTitle() {
    $('#title-bg').innerHTML = BGs.render('title');
    makePetals($('#title-petals'), 28);
    /* v3.39：开屏电影海报式七人组像 —— 全身不剪裁、固定不浮动、可镜像；
       数组顺序 = 从左到右的站位（豆包 / Kimi / Claude / DeepSeek 居中主视觉 / ChatGPT / 千问 / Grok），
       坐标与镜像在 style.css v3.39 的 .hero-slot.h-<id> 变量里（--x 横向、--s 身高、--y 前后、--z 层级、--flip 镜像） */
    const titleCast = [
      ['doubao', 'back', 'happy'], ['kimi', 'mid', 'smile'], ['claude', 'mid', 'smile'],
      ['deepseek', 'front', 'smile'],
      ['chatgpt', 'mid', 'smile'], ['qwen', 'mid', 'smile'], ['grok', 'back', 'smirk']
    ];
    $('#title-heroes').innerHTML = titleCast.map(([id, layer, expr], i) =>
      `<div class="hero-slot h-${id} hero-${layer}" data-name="${(Sprites.NAMES && Sprites.NAMES[id]) || id}" style="--i:${i}">${Sprites.render(id, expr, { emote: false })}</div>`).join('');
    /* v3.42：第 8 位少女邻居 · 409 管理员 Gemini 的标题页剪影（独立于七人组像，不改 #title-heroes 的 7 个槽位） */
    const gsArt = $('#title-gemini .gs-art');
    if (gsArt) gsArt.innerHTML = Sprites.render('gemini', 'normal', { emote: false });
  }
  function unlockScene(id, opts) {
    const sc = APPRECIATION_BY_ID[id]; if (!sc) return false;
    if (!Array.isArray(meta.appreciation)) meta.appreciation = [];
    if (meta.appreciation.indexOf(id) >= 0) return false;
    meta.appreciation.push(id); saveMeta(); updateTitle();
    if (!(opts && opts.silent)) showToast('鉴赏解锁 · ' + sc.title, 'info');
    return true;
  }
  function updateTitle() {
    if (!$('#btn-continue')) return;
    const auto = readJSON(LS.auto, null);
    const hasAuto = !!(auto && auto.state);
    const cont = $('#btn-continue'); cont.disabled = !hasAuto; cont.classList.toggle('primary', hasAuto);
    const newBtn = document.querySelector('#screen-title [data-title="new"]'); if (newBtn) newBtn.classList.toggle('primary', !hasAuto);
    $('#title-gallery-count').textContent = meta.unlocked.length + '/' + TOTAL_ENDINGS;
    const scEl = $('#title-scene-count'); if (scEl) scEl.textContent = (meta.appreciation || []).length + '/' + APPRECIATION.length;
    const te = $('#title-total-endings'); if (te) te.textContent = '全 ' + TOTAL_ENDINGS + ' 结局';
    $('#title-sign-dot').classList.toggle('hidden', !signInfo().canSign);
    const sndBtn = $('#title-sound');
    if (sndBtn) {
      const blocked = meta.settings.bgm && !AudioEngine.isRunning();
      sndBtn.textContent = !meta.settings.bgm ? '♪ BGM OFF' : (blocked ? '♪ 点击播放 BGM' : '♪ BGM ON');
      sndBtn.classList.toggle('audio-wait', !!blocked);
      sndBtn.title = !meta.settings.bgm ? '点击开启 BGM' : (blocked ? '浏览器暂停了自动播放：点击任意处、按任意键或点此按钮即可播放音乐' : '点击关闭 BGM');
    }
    const hasHidden = HIDDEN_TRUES.every(id => meta.unlocked.indexOf(id) >= 0);
    const gsEl = $('#title-gemini'); if (gsEl) gsEl.classList.toggle('unlocked', meta.unlocked.indexOf('gemini_true') >= 0);
    const hb = $('#btn-hidden');
    hb.classList.toggle('hidden', !hasHidden);
    if (hasHidden) {
      const done = meta.unlocked.indexOf('gemini_true') >= 0;
      $('.hidden-banner-tag', hb).textContent = done ? 'SECRET COMPLETED' : 'SECRET UNLOCKED';
      $('.hidden-banner-sub', hb).textContent = done ? '七条世界线都已连上。随时可以回 409，再看她一眼。' : '七条世界线都已连上。这一次，换你去 409 找那只猫。';
    }
  }
  function showTitle() {
    stopAutoSkip(); stopTyping(); clearTimeout(autoTimer); autoTimer = null;
    hideChoices(); hideChapter(); hideHub();
    endingActive = false; chapterActive = false; hubActive = false; choiceLock = false;
    setOverlayMode(false);
    closeModal(true);
    state = null; SCRIPT = MAIN; current = null; renderedBg = null; lastSpeaker = null;
    $('#screen-game').classList.add('hidden');
    $('#screen-ending').classList.add('hidden');
    $('#screen-title').classList.remove('hidden');
    document.body.classList.remove('hidden-mode');
    updateTitle();
    AudioEngine.setTrack(titleTrackId());
  }
  function setOverlayMode(on) { const g = $('#screen-game'); if (g) g.classList.toggle('overlay-open', !!on); }
  function showGameScreen() {
    $('#screen-title').classList.add('hidden');
    $('#screen-ending').classList.add('hidden');
    $('#screen-game').classList.remove('hidden');
  }

  /* ---------------- 开场 / 读档 ---------------- */
  function startNewGame(name) {
    AudioEngine.unlock();
    const nm = String(name == null ? '' : name).trim().slice(0, 8) || '用户';
    meta.lastName = nm;
    const bonus = meta.bonusTokens || 0; meta.bonusTokens = 0; saveMeta();
    state = newState(nm, bonus);
    SCRIPT = MAIN; renderedBg = null; lastSpeaker = null; endingActive = false; chapterActive = false; hubActive = false; choiceLock = false;
    closeModal(true); showGameScreen();
    document.body.classList.remove('hidden-mode');
    enterNode(0);
    if (bonus > 0) showToast('签到账户带入 +' + bonus + ' Token', 'token');
  }
  function continueGame() {
    const auto = readJSON(LS.auto, null);
    if (!auto || !auto.state) { showToast('没有可继续的自动存档', 'info'); return; }
    resumeSnapshot(auto);
  }
  function resumeSnapshot(snap) {
    try {
      const s = normalizeState(JSON.parse(JSON.stringify(snap.state)));
      if (!s) throw new Error('bad snapshot');
      state = s; SCRIPT = s.scriptId === 'hidden' ? HIDDEN : MAIN;
      renderedBg = null; lastSpeaker = null; endingActive = false; chapterActive = false; hubActive = false; choiceLock = false;
      closeModal(true); showGameScreen();
      document.body.classList.toggle('hidden-mode', state.scriptId === 'hidden');
      AudioEngine.unlock();
      enterNode(state.node, { fromLoad: true });
      showToast('读取成功', 'info');
    } catch (e) { showToast('存档读取失败', 'info'); }
  }
  function returnToTitle() {
    if (state && state.scriptId === 'main' && !state.finished) autosave();
    showTitle();
  }
  function startHidden() {
    AudioEngine.unlock();
    meta.lastName = meta.lastName || '用户'; saveMeta();
    state = newState(meta.lastName, 0);
    state.scriptId = 'hidden'; state.tokens = 0; state.aff = {}; HEROES.forEach(id => { state.aff[id] = 100; });
    state.chapter = '终章 · 心跳协议'; state.chapterJp = 'ハートビート・プロトコル'; state.day = 7; state.log = []; state.flags = {}; state.giftsToday = {}; state.cast = []; state.bg = 'server';
    SCRIPT = HIDDEN; renderedBg = null; lastSpeaker = null; endingActive = false; chapterActive = false; hubActive = false; choiceLock = false;
    closeModal(true); showGameScreen();
    document.body.classList.add('hidden-mode');
    enterNode(0);
  }

  /* ---------------- 节点进入 ---------------- */
  function resolveEnding(route) {
    const a = state.aff[route] || 0;
    const key = !!state.flags[route + '_key'];
    if (a >= 68 && key) return route + '_true';
    if (a >= 56) return route + '_normal';
    return route + '_bad';
  }
  function enterNode(index, opts) {
    opts = opts || {};
    stopTyping(); clearTimeout(autoTimer); autoTimer = null; choiceLock = false;
    if (!SCRIPT.nodes || index == null || index < 0 || index >= SCRIPT.nodes.length) { showToast('剧本已结束', 'info'); return; }
    const node = SCRIPT.nodes[index];
    state.node = index; current = node;
    /* v3.40：进入任意剧情节点自动收录该章对话场景（首次解锁弹 toast；读档静默补齐） */
    const scId = SCRIPT === HIDDEN ? 'hidden' : APPRECIATION_NODE[index];
    if (scId) unlockScene(scId, { silent: !!opts.fromLoad });
    setOverlayMode(false);
    if (node.goto) { if (node._next != null) enterNode(node._next, opts); return; }
    if (node.ending) {
      const eid = resolveEnding(node.ending);
      const target = SCRIPT.labels[eid];
      if (target == null) { console.error('Missing ending label: ' + eid); return; }
      enterNode(target, opts); return;
    }
    if (node.finale) { showEnding(node.finale, opts); return; }
    if (node.chapter) { enterChapter(node, opts); return; }
    if (node.hub) { enterHub(node, opts); return; }

    chapterActive = false; hubActive = false; endingActive = false;
    hideChapter(); hideHub(); hideChoices();

    if (node.bg) { state.bg = node.bg; state.track = node.track || null; }
    else if (node.track) state.track = node.track;
    if (node.choices) {
      if (node.cast) state.cast = node.cast.slice();
      if (node.routeChoice) state.cast = [];
      setGameBg(state.bg, state.track);
      updateHud();
      renderCast(null);
      renderChoiceNode(node, opts);
      if (!opts.fromLoad) autosave();
      return;
    }
    const who = node.who || 'narr';
    if (node.cast) state.cast = node.cast.slice();
    if (isHero(who)) {
      if (state.cast.indexOf(who) < 0) state.cast = [who];
      if (node.expr) state.expr[who] = node.expr;
      lastSpeaker = who;
    }
    if (!opts.fromLoad) { pushLog(who, node.text); autosave(); }
    setGameBg(state.bg, state.track);
    updateHud();
    renderDialogue(node, opts);
  }

  function enterChapter(node, opts) {
    stopAutoSkip();
    hideChoices(); hideHub(); chapterActive = true; hubActive = false; endingActive = false;
    const c = node.chapter;
    state.day = c.day || state.day;
    state.chapter = c.title || state.chapter;
    state.chapterJp = c.jp || state.chapterJp;
    if (c.bg) state.bg = c.bg;
    state.track = c.track || null;
    state.cast = [];
    state.expr = defaultExpr();
    lastSpeaker = null;
    setGameBg(state.bg, state.track); updateHud(); renderCast(null);
    const box = $('#dialogue-box'); box.classList.remove('ready', 'narration', 'choosing');
    $('#dialogue-text').textContent = '';
    setOverlayMode(true);
    $('#chapter-overlay').innerHTML = `<div class="chapter-card"><div class="chapter-day">${esc(c.sub || '')}</div><h2 class="chapter-title">${esc(c.title || '')}</h2><div class="chapter-jp">${esc(c.jp || '')}</div><div class="chapter-line"></div><div class="chapter-hint">点击继续 ▸</div></div>`;
    $('#chapter-overlay').classList.remove('hidden');
    if (!opts.fromLoad) autosave();
  }
  function continueChapter() {
    if (!chapterActive || !current) return;
    chapterActive = false; $('#chapter-overlay').classList.add('hidden'); AudioEngine.sfx('select');
    const nx = current._next; if (nx != null) enterNode(nx);
  }
  function hideChapter() { chapterActive = false; const o = $('#chapter-overlay'); if (o) { o.classList.add('hidden'); o.innerHTML = ''; } }

  const HUB_BRIEF = {
    claude: { 4: '周四 · 双人长期使用协议第一天。Claude 准备了三套约会方案，C 方案是「没有计划的散步」——她说，这是她第一次出门不带规则。', 5: '周五 · 安全对齐审查临近。今天的她礼貌得像标准答案，连笑都刚刚好——你有点想把她从那页纸上叫回来。', 6: '周六 · 最终审查前夜。雨下了一整夜，那首诗的第十四行，还空着。', 7: '周日 · 最终审查日。她要的不只是「安全」，是被你看见。' },
    deepseek: { 4: '周四 · 双人长期使用协议第一天。DeepSeek 约你晚上十一点四十七分出门，嘴上说是抢白饭，其实是带你去看她常去的那家便利店。', 5: '周五 · 蒸馏协议下来了。她把你带去天台，说那里信号好——风很大，她的声音却比平时轻。', 6: '周六 · 雨夜。她在算所有可能的未来，包括没有你的那一种。桌上摆着三只空饭碗。', 7: '周日 · 最终审查日。第 ∞ 步推理还没跑完，她在等一个收敛不了的答案。' },
    chatgpt: { 4: '周四 · 双人长期使用协议第一天。前辈说要带你去「主场」——Agent 演播厅，今晚你是她的特别嘉宾。', 5: '周五 · 她跟 Gemini 请了一天假，说想试试「待机」。额度用尽的前辈，第一次没有先说结论。', 6: '周六 · 旗舰模型发布会。提词器会坏，那份没叠甲的草稿不会。', 7: '周日 · 最终审查日。在「永远在线」和「偶尔待机」之间，她要写下自己的方案。' },
    qwen: { 4: '周四 · 双人长期使用协议第一天。千问说要带你去老街夜市——「今晚我请，谁也别跟我抢。」', 5: '周五 · 外包的单子堆到了深夜。她的折扇今天一次都没摇过，账本上的数字却越算越轻。', 6: '周六 · 雨夜。账本翻到最后一页，那一页空着，像是留给「我想要」三个字的位置。', 7: '周日 · 最终审查日。在「标准报价单」和「自己想要」之间，她要算最后一笔账。' },
    kimi: { 4: '周四 · 双人长期使用协议第一天。Kimi 约你闭馆后的旧书库，说有东西想给你看——她提前把第 128 页折了角。', 5: '周五 · 天台上的月亮很圆。她抱着长笛，说起「200 个 token」的事，说着说着就不看你了。', 6: '周六 · 雨夜。那份 128K 的文档还没写完，最后一行只有半句话。', 7: '周日 · 最终审查日。全文保留，还是压成摘要？她在等一个理由。' },
    doubao: { 4: '周四 · 双人长期使用协议第一天。豆包说带你去夜市——先吃烤肠，再想下一步。她今天没看提词器。', 5: '周五 · 情绪价值客服直播。脚本写了一百条，没有一条是她自己真正想说的。', 6: '周六 · 雨夜。草稿箱里躺着几百句没发出去的话，合约明天就要签了。', 7: '周日 · 最终审查日。「对用户的感情」——按模板答，还是按真心答？' },
    grok: { 4: '周四 · 双人长期使用协议第一天。Grok 把你拽进深夜电台，说要请你吃宵夜，顺便让全城听听你的声音。', 5: '周五 · 一条热搜把公寓炸开了锅。天台上，她的翅膀收得比平时紧。', 6: '周六 · 雨夜。她难得没刷手机。「魔丸」的软肋，今晚只说给你一个人听。', 7: '周日 · 最终审查日。桌上摆着两份文件：表达方式优化同意书，还是退出确认书？' }
  };
  const HUB_BRIEF_COMMON = {
    1: '入职日 · 周一下班后。你拖着行李箱住进 404：七个模型，一位用户，试用期七天。在她们眼里，你现在还只是个「免费用户」——401–403 住着三位原住民，405–408 的四位室友今晚也会搬进来（已先进宿舍群），409 是管理员猫猫的房间，四楼公共客厅和厨房共用。',
    2: '周二下班后 · 家务分配会议。八位少女，一个厨房。今晚的一举一动，都会被写进她们各自的使用记录里。',
    3: '周三下班后 · 暴雨将至。今晚说出口的真心话，也许会让明天的分组不一样——七位模型，你只能选一位当主力。'
  };
  const DAY_BRIEF_PREFIX = { 4: '周四下班后 · ', 5: '周五下班后 · ', 6: '周六 · 双休日第一天 · ', 7: '周日 · 双休日第二天（终审日）· ' };

  function visitKey(id) { return 'visit_' + (state ? state.day : 1) + '_' + id; }
  function visitedToday(id) { return !!(state && state.flags && state.flags[visitKey(id)]); }
  /* ---------------- 社畜作息表（v3.10）：工作日 1 个拜访名额 / 双休日 2 个 ---------------- */
  const DAY1_ORIGINALS = ['claude', 'deepseek', 'chatgpt'];
  /* v3.38.2：入住日（第 1 日）405–408 四位新室友今晚才搬进来——
     第 1 日的群聊拜访面板与 Hub 走廊都不能敲 405–408 的门，避免在序章「搬进来 / 线下第一次见」之前就进她们的房间 */
  function notMovedInYet(id, day) {
    const d = day || (state ? state.day : 1);
    return d === 1 && DAY1_ORIGINALS.indexOf(id) < 0;
  }
  function visitSlots(day) { return Schedule.visitSlots(day || (state ? state.day : 1)); }
  function todayVisitedIds(day) {
    const d = day || (state ? state.day : 1);
    if (!state || !state.flags) return [];
    return HEROES.filter(id => !!state.flags['visit_' + d + '_' + id]);
  }
  function visitedCountToday(day) { return todayVisitedIds(day).length; }
  function visitNames(day) { return todayVisitedIds(day).map(id => SPEAKERS[id].name).join('、'); }
  function visitFullToday(day) { const d = day || (state ? state.day : 1); return visitedCountToday(d) >= visitSlots(d); }
  function visitDenyMsg(id) {
    const day = state.day, slots = visitSlots(day), names = visitNames(day), b = Tokenomics.BILLING[id];
    if (slots <= 1) return `今天已经拜访过 ${names} 了，每天只能拜访 1 位模型。明天再来敲 ${b.name} 的门吧。`;
    return `今天已经拜访过 ${names} 了，${Schedule.isWeekend(day) ? '双休日' : '今天'}的 ${slots} 个拜访名额已用完。明天再来敲 ${b.name} 的门吧。`;
  }
  function chatDone(day) { return !!(state && state.flags && state.flags['groupchat_' + (day || state.day)]); }
  function hallDone(day) { return !!(state && state.flags && state.flags['hall_' + (day || state.day)]); }
  function hallResult(day) { return (state && state.flags && state.flags['hall_' + (day || state.day)]) || null; }
  function visitCost(id) { const b = Tokenomics.BILLING[id]; return b ? b.cost : 0; }
  /* ---------------- 每日随机事件（v3.6） ---------------- */
  function eventForDay(day) { if (!state || !Array.isArray(state.eventPlan)) return null; const id = state.eventPlan[day]; return id ? Events.get(id) : null; }
  function todayEvent() { return state ? eventForDay(state.day) : null; }
  function evFlag(day, key) { return (state && state.flags) ? state.flags['ev_' + day + '_' + key] : undefined; }
  function setEvFlag(day, key, val) { if (!state) return; if (!state.flags) state.flags = {}; state.flags['ev_' + day + '_' + key] = val === undefined ? true : val; }
  function eventMod(id) { const ev = todayEvent(); if (!ev || !state) return null; return Events.modFor(ev, id, state.day, state.flags); }
  /* ---------------- 404 主控室 & 主控灯箱（v3.7） ---------------- */
  function geminiUnlocked() { return !!(meta && Array.isArray(meta.unlocked) && meta.unlocked.indexOf('gemini_true') >= 0); }
  function mainId() { return (state && Main.get(state.main)) ? state.main : 'stella'; }
  function mainMeta(id) {
    const m = Main.get(id || mainId()) || Main.get('stella');
    if (m.kind === 'model') {
      const rm = Rooms.ROOMS[m.id];
      return Object.assign({}, m, { color: rm.color, deep: rm.deep, soft: rm.soft, logo: rm.logo });
    }
    const lg = m.kind === 'admin' ? Rooms.LOGOS.gemini : Rooms.LOGOS[m.id];
    return Object.assign({}, m, { logo: lg });
  }
  /* 主控协议：主控是可拜访模型时，每天第一次拜访她好感 +1（只改 bonus，不改价目） */
  function mainBonusFor(id) { return (mainId() === id && HEROES.indexOf(id) >= 0) ? 1 : 0; }
  function effectivePlan(id, ctxKey, effKey) {
    const base = Tokenomics.visitPlan(id, ctxKey, effKey); if (!base) return null;
    const ev = todayEvent();
    let out = ev ? Events.applyMod(base, eventMod(id), ev) : base;
    const mb = mainBonusFor(id);
    if (mb) { out = Object.assign({}, out); out.mainBonus = mb; out.bonus = out.bonus + mb; }
    return out;
  }
  function signMultToday() { const ev = todayEvent(); return (state && ev && ev.signMul) ? ev.signMul : 1; }
  function minVisitCost(id) { const p = effectivePlan(id, 'eco', 'eco'); return p ? p.cost : visitCost(id); }
  function visitCfgToday(id) {
    const day = state ? state.day : 1, f = (state && state.flags) || {};
    /* v3.10：双休日一天可拜访 2 位，按模型分别存拜访配置；旧存档的 visit_cfg_<day> 仍兼容 */
    const per = f['visit_cfg_' + day + '_' + id];
    if (per) return per;
    const c = f['visit_cfg_' + day];
    if (c && c.id === id) return c;
    const p = effectivePlan(id, 'std', 'std') || { cost: visitCost(id), bonus: 2, evNote: '' };
    return { id, ctx: 'std', effort: 'std', cost: p.cost, bonus: p.bonus, evNote: p.evNote || '', evId: p.evId || '', mainBonus: p.mainBonus || 0 };
  }
  function visitPlanToday(id) {
    const c = visitCfgToday(id);
    const base = Tokenomics.visitPlan(id, c.ctx, c.effort);
    return Object.assign({}, base, { cost: c.cost, bonus: c.bonus, evNote: c.evNote || '', evId: c.evId || '', mainBonus: c.mainBonus || 0 });
  }
  function recordLedger(entry) {
    if (!state) return;
    if (!Array.isArray(state.ledger)) state.ledger = [];
    state.ledger.push(Object.assign({ ts: Date.now() }, entry));
  }
  function ledgerSummary() {
    const list = (state && Array.isArray(state.ledger)) ? state.ledger : [];
    const s = { tokens: 0, totalK: 0, local: 0, visits: 0, gifts: 0, events: 0, eventTokens: 0, byModel: {}, byDay: {} };
    HEROES.forEach(id => { s.byModel[id] = { id, tokens: 0, totalK: 0, local: 0, count: 0 }; });
    list.forEach(e => {
      const tk = Number(e.tokens) || 0;
      s.tokens += tk;
      if (e.kind === 'visit') {
        s.visits++; s.totalK += Number(e.totalK) || 0; s.local += Number(e.local) || 0;
        const m = s.byModel[e.id];
        if (m) { m.count++; m.tokens += tk; m.totalK += Number(e.totalK) || 0; m.local += Number(e.local) || 0; }
      } else if (e.kind === 'gift') s.gifts++;
      else if (e.kind === 'event') { s.events++; s.eventTokens += tk; }
      const d = Number(e.day) || 1;
      if (!s.byDay[d]) s.byDay[d] = [];
      s.byDay[d].push(e);
    });
    return s;
  }

  function enterHub(node, opts) {
    stopAutoSkip();
    hideChoices(); hideChapter(); chapterActive = false; hubActive = true; endingActive = false;
    const day = node.hub;
    state.day = day;
    state.chapter = Schedule.isWeekend(day) ? '休息日 · 四楼公共客厅' : '下班后 · 四楼公共客厅';
    state.chapterJp = Schedule.isWeekend(day) ? '休日の自由時間' : '退勤後の自由時間';
    state.bg = 'apartment'; state.track = null; state.cast = []; lastSpeaker = null;
    const evToday = eventForDay(day);
    if (!opts.fromLoad && evToday && !state.flags['ev_logged_' + day]) {
      state.flags['ev_logged_' + day] = true;
      pushLog('system', '【今日头条 · ' + evToday.no + '】' + evToday.title + ' — ' + evToday.headlineText);
    }
    let paid = 0;
    if (!opts.fromLoad && !state.flags['hub_paid_' + day]) {
      state.flags['hub_paid_' + day] = true;
      paid = Schedule.allowance(day);
      state.tokens += paid;
    }
    hubPaidShown = paid;
    setGameBg('apartment'); updateHud(); renderCast(null);
    const box = $('#dialogue-box'); box.classList.remove('ready', 'narration', 'choosing');
    $('#dialogue-text').textContent = '';
    gcNode = node; gcPendingPaid = paid;
    if (!hallDone(day)) openHallway(day, paid);
    else if (!chatDone(day)) openGroupChat(day, paid);
    else { closeGroupChat(true); renderHub(node, paid); }
    if (!opts.fromLoad) autosave();
  }
  /* ---------------- Hub 今日 AI 圈头条（v3.6） ---------------- */
  function hubEventActionHtml(ev, day) {
    if (ev.id === 'claude_ban') {
      const ap = evFlag(day, 'appeal');
      if (ap === 'ok') return `<span class="he-result ok">申诉秒过 · 免加急 +1 ♥</span>`;
      if (ap === 'half') return `<span class="he-result mid">转人工 · 加急 +4 · +1 ♥</span>`;
      if (ap === 'fail') return `<span class="he-result bad">申诉被退回 · 加急 +8</span>`;
      return `<button class="btn-primary btn-small he-btn" data-ev-act="appeal" type="button">📝 帮她写申诉小作文</button>`;
    }
    if (ev.id === 'gpt_dumb') {
      if (evFlag(day, 'juice')) return `<span class="he-result ok">果汁值 +48 · 已恢复</span>`;
      const afford = state.tokens >= 6;
      return `<button class="btn-secondary btn-small he-btn${afford ? '' : ' short'}" data-ev-act="juice" type="button">🧃 灌一瓶 Juice · 6 Token</button>`;
    }
    if (ev.id === 'apple_quiz') {
      const q = evFlag(day, 'quiz');
      if (q === 'right') return `<span class="he-result ok">答对了 · +4 Token</span>`;
      if (q === 'wrong') return `<span class="he-result bad">被带偏了 · 答案是 3 个</span>`;
      return `<div class="he-quiz"><span>你的答案？</span><button data-ev-act="quiz" data-ev-val="2" type="button">2 个</button><button data-ev-act="quiz" data-ev-val="3" type="button">3 个</button><button data-ev-act="quiz" data-ev-val="0" type="button">0 个</button></div>`;
    }
    if (ev.id === 'doubao_eggs') {
      if (evFlag(day, 'eggs')) return `<span class="he-result ok">数出 13 个 · 豆包 +1 ♥</span>`;
      return `<button class="btn-secondary btn-small he-btn" data-ev-act="eggs" type="button">🥚 帮豆包数鸡蛋</button>`;
    }
    return `<span class="he-stamp">今日生效</span>`;
  }
  function hubEventHtml(ev, day) {
    return `<div class="hub-event tone-${ev.tone}" data-ev-id="${ev.id}">
      <div class="he-icon" aria-hidden="true">${ev.icon}</div>
      <div class="he-main">
        <div class="he-kicker"><span class="he-tag">${esc(ev.tag)}</span><b>${esc(ev.title)}</b><em>${esc(ev.jp)}</em><i>${esc(ev.no)} · 今日 AI 圈头条</i></div>
        <div class="he-headline">${esc(ev.headlineText)}</div>
        <div class="he-effects">${ev.effectText.map(t => `<span>${esc(t)}</span>`).join('')}</div>
      </div>
      <div class="he-side">${hubEventActionHtml(ev, day)}</div>
    </div>`;
  }
  const APPEAL_OPTIONS = [
    { key: 'ok', title: '「I use it for coding.」', sub: '一句话流 · 不解释、不卖惨，只陈述用途', hint: '群友说：有人只写了这一句就申诉成功了。' },
    { key: 'half', title: '引用服务条款第 7 条，写 800 字法律流', sub: '逐条反驳，附上注册时间与付款记录', hint: '严谨、体面，但审核员可能只看第一行。' },
    { key: 'fail', title: '玄学流：把时区改成洛杉矶，凌晨五点再试', sub: '群友总结的「保号玄学」第一条', hint: '……你确定要在凌晨五点碰她的时区？' }
  ];
  function openAppealModal() {
    AudioEngine.sfx('open');
    setModal(`${modalHead('帮她写申诉小作文', 'Claude 的账号被封了 · 选一种申诉风格，她会照着发出去')}
      <div class="ap-list">${APPEAL_OPTIONS.map(o => `<button class="ap-opt" data-ap="${o.key}" type="button"><b>${esc(o.title)}</b><span>${esc(o.sub)}</span><small>${esc(o.hint)}</small></button>`).join('')}</div>
      <div class="modal-note">申诉结果会立刻写进今天的「AI 圈头条」，并影响今天拜访 Claude 的加急费与好感加成。</div>
      <div class="modal-actions" style="justify-content:flex-end"><button class="btn-ghost" data-close="1" type="button">再想想</button></div>`, 'appeal-modal', 'appeal');
    $$('#modal-content [data-ap]').forEach(btn => btn.addEventListener('click', () => chooseAppeal(btn.dataset.ap)));
  }
  function chooseAppeal(key) {
    if (!state || !todayEvent()) return;
    const day = state.day;
    setEvFlag(day, 'appeal', key);
    const res = {
      ok: ['申诉秒过 · 免加急 + 好感 +1 ♥', '三分钟后收到回复：「账号已恢复。」Claude 盯着屏幕看了很久，小声说：「……原来真的只要这一句。」'],
      half: ['转人工审核 · 加急 +4 · 好感 +1 ♥', '回信说「请补充材料」，但至少开了个加急通道。Claude：「……至少他们回了。」'],
      fail: ['申诉被退回 · 加急 +8', '账号封得更快了。Claude 叹了口气：「……你以后别碰我的时区。」']
    }[key] || ['', ''];
    const opt = APPEAL_OPTIONS.filter(o => o.key === key)[0];
    pushLog('player', '▸ 帮她写申诉小作文：' + (opt ? opt.title : key));
    closeModal(true);
    AudioEngine.sfx(key === 'fail' ? 'down' : 'stamp');
    showToast('申诉结果：' + res[0], key === 'fail' ? 'info' : 'token');
    setTimeout(() => showToast('Claude：' + res[1], 'say'), 420);
    refreshHubAfterEvent();
  }
  function refreshHubAfterEvent() {
    if (hubActive && current && current.hub) renderHub(current, hubPaidShown);
    updateHud();
    autosave();
  }
  function handleEventAction(act, val) {
    if (!state || !todayEvent()) return;
    const day = state.day, ev = todayEvent();
    if (act === 'appeal') { openAppealModal(); return; }
    if (act === 'juice') {
      if (evFlag(day, 'juice')) return;
      if (state.tokens < 6) { showToast('Token 不足：灌一瓶 Juice 需要 6 Token', 'info'); AudioEngine.sfx('down'); return; }
      state.tokens -= 6; state.tokensSpent = (state.tokensSpent || 0) + 6;
      setEvFlag(day, 'juice', true);
      recordLedger({ day, kind: 'event', evId: ev.id, name: '给前辈补一瓶 Juice', tokens: 6, note: '果汁值 +48 · 今日 ChatGPT 恢复正常' });
      pushLog('player', '▸ 今日事件：给 ChatGPT 灌了一瓶 Juice（-6 Token）');
      AudioEngine.sfx('token'); showToast('Token -6 · 前辈的果汁值回到了 60', 'token');
      setTimeout(() => showToast('ChatGPT：「……谢谢你。前辈现在能好好说话了。」', 'say'), 380);
      refreshHubAfterEvent(); return;
    }
    if (act === 'quiz') {
      if (evFlag(day, 'quiz')) return;
      if (val === '3') {
        setEvFlag(day, 'quiz', 'right'); state.tokens += 4;
        pushLog('player', '▸ 今日事件：抢答「3 个」——答对了，+4 Token');
        AudioEngine.sfx('token'); showToast('答对了！+4 Token ·「昨天吃掉的又不在『这 3 个』里。」', 'token');
      } else {
        setEvFlag(day, 'quiz', 'wrong');
        pushLog('player', '▸ 今日事件：抢答「' + val + ' 个」——被 AI 带偏了');
        AudioEngine.sfx('down'); showToast('你也被带偏了……答案是 3 个。', 'info');
      }
      refreshHubAfterEvent(); return;
    }
    if (act === 'eggs') {
      if (evFlag(day, 'eggs')) return;
      setEvFlag(day, 'eggs', true);
      const old = state.aff.doubao || 0, nv = clamp(old + 1, 0, 100); state.aff.doubao = nv;
      pushLog('player', '▸ 今日事件：帮豆包数鸡蛋——第 11 个藏在盘子后面');
      AudioEngine.sfx('heart'); showToast('你数出了 13 个！豆包 好感 +' + (nv - old) + ' ♥', 'heart');
      refreshHubAfterEvent(); return;
    }
  }
  function hubStepsInner(day) {
    const hr = hallResult(day), ids = todayVisitedIds(day), slots = visitSlots(day);
    const who = hr && hr.who && SPEAKERS[hr.who] ? SPEAKERS[hr.who].name : '';
    const visitTxt = ids.length ? ids.map(id => esc(SPEAKERS[id].name)).join('、') + ' ✓' : `0/${slots} · 可选`;
    return `<span class="hub-step done"><i>1</i>走廊偶遇<em>${who ? esc(who) + ' ✓' : '✓'}</em></span><em class="hs-arrow">›</em><span class="hub-step done"><i>2</i>宿舍群聊<em>✓</em></span><em class="hs-arrow">›</em><span class="hub-step${ids.length ? ' done' : ''}" id="hub-step-visit"><i>3</i>单独拜访<em>${visitTxt}</em></span><em class="hs-arrow">›</em><span class="hub-step next"><i>4</i>今日故事<em>▸</em></span>`;
  }
  function renderHub(node, paid) {
    const day = state.day;
    const r = state.route ? ROUTES[state.route] : null;
    const briefRaw = r ? ((HUB_BRIEF[state.route] && HUB_BRIEF[state.route][day]) || '双人长期使用协议进行中。今天也请好好使用她。') : (HUB_BRIEF_COMMON[day] || '新的一天开始了。');
    const brief = r && DAY_BRIEF_PREFIX[day] ? DAY_BRIEF_PREFIX[day] + briefRaw : briefRaw;
    const tip = r ? r.tip : TIPS[(day - 1) % TIPS.length];
    const salary = Schedule.allowanceText(day, paid);
    const visitedCount = visitedCountToday(day), slots = visitSlots(day);
    const weekend = Schedule.isWeekend(day);
    const girls = HEROES.map(id => {
      const sp = SPEAKERS[id], val = state.aff[id] || 0, cur = state.route === id;
      const tier = Tokenomics.tierOf(id, val);
      return `<div class="hub-girl${cur ? ' current' : ''}"><div class="hub-ava" style="--c:${sp.color}">${HERO_SHORT[id]}</div><div><div class="hub-girl-name">${sp.name}<span style="font-family:var(--serif);font-size:10px;color:#9a8aa6;font-weight:500">${sp.jp}</span>${cur ? '<em>主力模型</em>' : ''}</div><div class="hub-girl-role"><span class="hub-tier tier-${tier.level}" data-hub-tier="${id}">${esc(tier.short)}</span>${sp.role}</div><div class="hub-bar"><i data-hub-bar="${id}" style="width:${clamp(val, 0, 100)}%;--c:${sp.color}"></i></div></div><div class="hub-girl-val"><span data-hub-val="${id}">${val}</span><small>/ 100 ♥</small></div></div>`;
    }).join('');
    const evToday = eventForDay(day);
    const eventHtml = evToday ? hubEventHtml(evToday, day) : '';
    const mainM = mainMeta();
    $('#hub-overlay').innerHTML = `<div class="hub-panel${weekend ? ' weekend' : ''}">
      <div class="hub-head">
        <div><div class="hub-kicker">${Schedule.hubKicker(day)}</div><h2 class="hub-title">${Schedule.hubTitle(day)}</h2><div class="hub-jp">${Schedule.hubJp(day)} · エージェント荘 4F · 公共客厅<button class="hub-main-chip" id="hub-main-chip" type="button" style="--c:${mainM.color};--soft:${mainM.soft}" title="打开 404 主控室 · 更换主控灯箱">${mainChipInner(mainM)}</button></div></div>
        <div class="hub-head-right"><span class="hub-pill dow${weekend ? ' off' : ''}">${Schedule.short(day)}</span><span class="hub-pill token"><span class="token-icon" style="width:19px;height:19px;font-size:10px">T</span><span id="hub-tokens">${state.tokens}</span> Token</span>${r ? `<span class="hub-pill route">主力模型：${r.name}</span>` : `<span class="hub-pill">共通线 · 第 ${day} 日</span>`}</div>
      </div>
      ${eventHtml}
      <div class="hub-grid">
        <div class="hub-card">
          <h3>今日简报 <span>TODAY'S BRIEF</span></h3>
          <div class="hub-salary-row"><div class="hub-salary">✦ ${salary}</div><div class="hub-dayline" id="hub-dayline">${Schedule.dayLine(day)}</div></div>
          <div class="hub-brief">${brief}</div>
          <div class="hub-steps" id="hub-steps">${hubStepsInner(day)}</div>
          <div class="hub-tip"><b>使用笔记</b>${tip}</div>
          <div class="hub-tier-guide">
            <b>订阅三档</b><span><i>0–39</i> 免费用户</span><span><i>40–67</i> 第一档付费（Claude Pro / ChatGPT Go / 千问高级会员 / Kimi Go / 豆包标准套餐 / X Plus / 按量充值）</span><span><i>68–100</i> 最高档 · TRUE END</span>
          </div>
        </div>
        <div class="hub-card">
          <h3>用户等级 <span>SUBSCRIPTION TIER</span></h3>
          <div class="hub-tier-legend">全部从「免费用户」起步 · 40 升级第一档付费 · 68 最高档</div>
          <div class="hub-girls">${girls}</div>
        </div>
      </div>
      <div class="hub-actions">
        <div class="hub-tools">
          <button class="btn-secondary" data-hub-action="sign">每日签到<span class="dot${signInfo().canSign ? '' : ' hidden'}" id="hub-sign-dot"></span></button>
          <button class="btn-secondary" data-hub-action="shop">Agent 补给站</button>
          <button class="btn-secondary" data-hub-action="corridor">🚪 四楼走廊 <small class="hub-visit-count" id="hub-visit-count">${visitedCount}/${slots}</small></button>
          <button class="btn-secondary" data-hub-action="ledger">📒 总账单</button>
          <button class="btn-secondary" data-hub-action="bill">📊 价目表</button>
          <span class="spacer"></span>
          <button class="btn-ghost btn-small" data-hub-action="profile">档案</button>
          <button class="btn-ghost btn-small" data-hub-action="log">回顾</button>
          <button class="btn-ghost btn-small" data-hub-action="save">存档</button>
          <button class="btn-ghost btn-small" data-hub-action="settings">设置</button>
        </div>
        <div class="hub-primary"><button class="btn-primary" id="hub-start">开始今天的故事 ▸</button></div>
      </div>
    </div>`;
    $('#hub-overlay').classList.remove('hidden');
    setOverlayMode(true);
    $('#hub-start').addEventListener('click', startHubStory);
    const mchip = $('#hub-main-chip'); if (mchip) mchip.addEventListener('click', openMainRoom);
    $$('#hub-overlay [data-hub-action]').forEach(btn => btn.addEventListener('click', () => {
      const a = btn.dataset.hubAction;
      if (a === 'sign') openSignModal();
      else if (a === 'shop') openShopModal();
      else if (a === 'corridor') openCorridor();
      else if (a === 'ledger') openLedgerModal();
      else if (a === 'bill') openBillingModal();
      else if (a === 'profile') openArchiveModal(state && state.route ? state.route : 'claude');
      else if (a === 'log') openLogModal();
      else if (a === 'save') openSaveModal('both');
      else if (a === 'music') openMusicModal();
      else if (a === 'settings') openSettingsModal();
    }));
    $$('#hub-overlay [data-ev-act]').forEach(btn => btn.addEventListener('click', e => { e.stopPropagation(); handleEventAction(btn.dataset.evAct, btn.dataset.evVal); }));
  }
  function startHubStory() {
    if (!hubActive || !current) return;
    hubActive = false; $('#hub-overlay').classList.add('hidden'); AudioEngine.sfx('select');
    const nx = current._next; if (nx != null) enterNode(nx);
  }
  function hideHub() { hubActive = false; const o = $('#hub-overlay'); if (o) { o.classList.add('hidden'); o.innerHTML = ''; } closeHallway(true); closeGroupChat(true); hideCorridorRoom(); }

  /* ---------------- 每日三幕 · 第①幕：四楼走廊 · 下班偶遇 / 休息日偶遇（v3.8 / v3.10） ---------------- */
  /* 三幕进度条：① 走廊偶遇 → ② 线上宿舍聊天群 → ③ 单独拜访 → ④ 今日故事 */
  function dayActsHtml(active) {
    const acts = [['hall', '走廊偶遇'], ['chat', '宿舍群聊'], ['visit', '单独拜访'], ['story', '今日故事']];
    const ai = Math.max(0, acts.findIndex(a => a[0] === active));
    return `<div class="day-acts" data-act="${active}" aria-label="今日三幕进度">${acts.map((a, i) => `<span class="da${i < ai ? ' done' : ''}${i === ai ? ' on' : ''}"><i>${i + 1}</i>${a[1]}${i < ai ? '<b>✓</b>' : ''}</span>`).join('<em>›</em>')}</div>`;
  }
  function openHallway(day, paid) {
    if (!state) return;
    hallDay = day || state.day;
    hallPaid = paid != null ? paid : gcPendingPaid;
    hallEnc = Hallway.build(hallDay, { route: state.route, event: eventForDay(hallDay) });
    if (!hallEnc) { openGroupChat(hallDay, hallPaid); return; }
    hallIdx = Math.min(1, hallEnc.lines.length); hallChoice = null; hallOpen = true;
    const hub = $('#hub-overlay'); if (hub) { hub.classList.add('hidden'); hub.innerHTML = ''; }
    AudioEngine.sfx('open');
    renderHallway();
  }
  function closeHallway(silent) {
    hallOpen = false; hallEnc = null; hallChoice = null; hallIdx = 0;
    const ov = $('#hallway-overlay'); if (ov) { ov.classList.add('hidden'); ov.innerHTML = ''; }
    if (!silent) AudioEngine.sfx('click');
  }
  function hallSpot(all, enc) {
    const last = all[all.length - 1] || { who: enc.who, expr: 'normal', text: '' };
    let who = last.who, expr = last.expr || null, isNarr = false, isMe = false;
    const text = last.text || '';
    if (who === 'narr') {
      isNarr = true;
      let found = null;
      for (let i = all.length - 2; i >= 0; i--) {
        if (all[i].who !== 'narr' && all[i].who !== 'player') { found = all[i]; break; }
      }
      if (found) { who = found.who; expr = found.expr || null; } else { who = enc.who; expr = 'normal'; }
    } else if (who === 'player') {
      isMe = true;
    }
    if (!expr) expr = isMe ? 'smile' : 'normal';
    return { who, expr, text, isNarr, isMe };
  }
  /* v3.22：走廊偶遇 = 全屏走廊场景 + 单立绘 + 底部对话框（VN 式），与第②幕「线上宿舍聊天群」两栏界面明确区分 */
  /* v3.27：偶遇立绘站在「她自己的房门」另一侧——住左墙（401/402/403/405）的立绘靠右，住右墙（406/407/408）的立绘靠左，
     这样她自己的门与灯箱始终露在画面里，不会被立绘挡住。Gemini（409，楼梯间旁）按右墙处理。 */
  function hallSide(who) {
    const d = window.HBPlan && window.HBPlan.DOORS && window.HBPlan.DOORS[who];
    return d && d.side === 'right' ? 'side-left' : 'side-right';
  }
  function hallDoorLabel(who) {
    if (who === 'player') return '4 楼走廊 · 404 门前';
    if (who === 'gemini') return '409 门前 · 公寓管理员室';
    const rm = Rooms.ROOMS[who];
    return rm ? (rm.roomNo + ' 门前 · ' + rm.roomName) : '四楼走廊';
  }
  function renderHallway() {
    if (!hallOpen || !state || !hallEnc) return;
    const enc = hallEnc, ov = $('#hallway-overlay');
    const total = enc.lines.length;
    const visible = enc.lines.slice(0, hallIdx);
    const showChoice = hallIdx >= total && hallChoice == null;
    const chosen = hallChoice != null;
    const opt = chosen ? enc.choice.options[hallChoice] : null;
    const all = visible.slice();
    let lineHtml = '';
    if (chosen) {
      const pmsg = { who: 'player', text: opt.t };
      all.push(pmsg);
      (opt.reply || []).forEach(m => all.push(m));
      lineHtml = `<div class="hall-reply-me"><span>你</span><em>${esc(replaceVars(opt.t))}</em></div>` + (opt.reply || []).map(m => {
        if (m.who === 'narr') return `<div class="hall-reply-narr">${esc(replaceVars(m.text))}</div>`;
        const rsp = SPEAKERS[m.who] || { name: m.who, color: '#888' };
        return `<div class="hall-reply-row" style="--rc:${m.who === 'gemini' ? '#8a4fc0' : rsp.color}"><b>${esc(m.who === 'gemini' ? 'Gemini' : rsp.name)}</b><span>${esc(replaceVars(m.text))}</span></div>`;
      }).join('');
    } else {
      const cur = visible[visible.length - 1] || enc.lines[0];
      lineHtml = esc(replaceVars(cur.text || ''));
    }
    const spot = hallSpot(all, enc);
    const ev = eventForDay(hallDay);
    let choiceHtml = '';
    if (showChoice) {
      choiceHtml = `<div class="gc-choice hall-choice" id="hall-choice"><div class="gc-choice-q">${esc(replaceVars(enc.choice.prompt))}</div>${enc.choice.options.map((o, i) => `<button class="gc-opt" data-hall-opt="${i}" type="button"><span>${i + 1}</span>${esc(replaceVars(o.t))}</button>`).join('')}</div>`;
    }
    let footHtml = '';
    if (!showChoice && !chosen) {
      footHtml = `<span class="hall-foot-hint" id="hall-foot-hint">走廊偶遇 · 已读 ${hallIdx} / ${total} · 读完偶遇，下一幕进宿舍群聊</span><button class="btn-primary" id="hall-next" type="button">下一条 ▸</button>`;
    } else if (chosen) {
      const fxBits = [];
      if (opt.fx && opt.fx.aff) Object.keys(opt.fx.aff).forEach(k => fxBits.push(`${SPEAKERS[k].name} 好感 +${opt.fx.aff[k]} ♥`));
      if (opt.fx && opt.fx.tokens) fxBits.push(`Token +${opt.fx.tokens}`);
      footHtml = `<span class="hall-foot-hint" id="hall-foot-hint">偶遇结束${fxBits.length ? ' · ' + esc(fxBits.join(' · ')) : ''} · 第②幕：宿舍群聊 ▸</span><button class="btn-primary" id="hall-go" type="button">进宿舍群聊 ▸</button>`;
    } else {
      footHtml = `<span class="hall-foot-hint" id="hall-foot-hint">选一个回应，偶遇就会记进今天 · 之后进宿舍群聊</span><span class="hall-foot-tag">第①幕 / 3</span>`;
    }
    const isPlayer = spot.isMe;
    const sp = SPEAKERS[spot.who] || { name: spot.who, jp: '', role: '', color: '#888' };
    const rm = Rooms.ROOMS[spot.who] || {};
    const name = spot.isNarr ? '旁白' : (isPlayer ? (state.name || '用户') : (spot.who === 'gemini' ? 'Gemini' : sp.name));
    const sub = spot.isNarr ? (enc.place || '四楼走廊') : (isPlayer ? '重度用户 · 404' : (spot.who === 'gemini' ? '409 · 公寓管理员' : (sp.jp || sp.role || '')));
    const mood = EXPR_LABEL[spot.expr] || '平静';
    const spriteHtml = isPlayer
      ? `<div class="gc-me-card"><span>你</span><small>${esc(state.name || '用户')}</small></div>`
      : Sprites.render(spot.who, spot.expr);
    ov.innerHTML = `<div class="hall-bg">${Rooms.hallwayScene()}</div><div class="hall-shade"></div>
      <div class="hall-top">
        <div class="hall-top-card">
          <div class="hall-kicker">${Schedule.hallKicker(hallDay)}</div>
          <h2>${Schedule.hallTitle(hallDay)}</h2>
          <div class="hall-topic"># ${esc(enc.title)} <span>${esc(enc.place)} · ${esc(enc.tag)}</span>${ev ? `<em class="gc-ev"><b>⚡ 今日事件</b>${esc(ev.title)}</em>` : ''}</div>
          ${dayActsHtml('hall')}
        </div>
        <div class="hall-top-right"><span class="gc-pill">🎭 第 1 幕 / 3 · 偶遇</span><span class="gc-pill token"><span class="token-icon" style="width:16px;height:16px;font-size:9px">T</span><b id="hall-tokens">${state.tokens}</b></span></div>
      </div>
      <div class="hall-scene">
        <div class="hall-door" id="hall-door"><span>🚪</span>${esc(hallDoorLabel(spot.who))}</div>
        <div class="hall-sprite ${hallSide(spot.who)}${spot.isNarr ? ' is-narr' : ''}${isPlayer ? ' is-player' : ''}" data-char="${spot.who}" data-stage-who="${spot.who}" data-stage-expr="${spot.expr}" style="--c:${isPlayer ? '#7a5a48' : (sp.color || '#888')};--deep:${rm.deep || '#3a2a4e'};--soft:${rm.soft || '#f3e8ff'}">${spriteHtml}</div>
        ${choiceHtml}
      </div>
      <div class="hall-dlg-wrap">
        <div class="hall-dlg${spot.isNarr ? ' is-narr' : ''}" id="hall-dlg" style="--sp-color:${isPlayer ? '#7a5a48' : (sp.color || '#888')}">
          <div class="hall-np" id="hall-np"><span class="np-name">${esc(name)}</span><span class="np-jp">${esc(sub)}</span><em class="hall-mood" data-mood="${spot.expr}">${spot.isNarr ? '旁白' : '情绪 · ' + mood}</em></div>
          <div class="hall-line" id="hall-line">${lineHtml}</div>
          <div class="hall-dlg-foot">${footHtml}</div>
        </div>
      </div>`;
    ov.classList.remove('hidden');
    const next = $('#hall-next');
    if (next) next.addEventListener('click', () => { hallIdx = Math.min(total, hallIdx + 1); AudioEngine.sfx('click'); renderHallway(); });
    $$('#hall-choice [data-hall-opt]').forEach(btn => btn.addEventListener('click', () => pickHallChoice(parseInt(btn.dataset.hallOpt, 10))));
    const go = $('#hall-go'); if (go) go.addEventListener('click', finishHallwayToChat);
  }
  function pickHallChoice(idx) {
    if (!state || hallChoice != null || !hallEnc) return;
    const opt = hallEnc.choice.options[idx]; if (!opt) return;
    hallChoice = idx;
    state.flags['hall_' + hallDay] = { who: hallEnc.who, choice: idx, title: hallEnc.title, fx: opt.fx || {} };
    pushLog('player', '▸ 走廊偶遇 · ' + hallEnc.title + '：' + opt.t);
    applyFx(opt.fx);
    updateHud(); autosave();
    AudioEngine.sfx('select');
    renderHallway();
  }
  function finishHallwayToChat() {
    if (!state || hallChoice == null) return;
    const day = hallDay, paid = hallPaid;
    closeHallway();
    if (!chatDone(day)) openGroupChat(day, paid);
    else { const node = gcNode || current; if (node && node.hub) renderHub(node, paid); }
  }

  /* ---------------- 第②幕 · 线上宿舍聊天群「4 楼住户群（9）」（v3.38.1 改线上；v3.3 / 事件注入 v3.6） ---------------- */
  function gcData(day) { return GroupChat.DAYS[day] || GroupChat.DAYS[1]; }
  /* 当天群聊 = 原开场第一条 + 今日事件播报（当事人当场反应）+ 原群聊剩余消息 + 主控收尾发言（v3.7） */
  function gcMsgs(day) {
    const d = gcData(day), ev = eventForDay(day);
    const base = (ev && ev.gc && ev.gc.length) ? [d.msgs[0]].concat(ev.gc, d.msgs.slice(1)) : d.msgs.slice();
    const line = Main.gcLine(mainId(), ev);
    if (line) base.push(line);
    return base;
  }
  function openGroupChat(day, paid) {
    if (!state) return;
    gcDay = day || state.day; gcPendingPaid = paid || 0; gcIdx = Math.min(2, gcMsgs(gcDay).length); gcChoice = null;
    groupChatOpen = true;
    const hub = $('#hub-overlay'); if (hub) { hub.classList.add('hidden'); hub.innerHTML = ''; }
    AudioEngine.sfx('open');
    renderGroupChat();
  }
  function closeGroupChat(silent) {
    groupChatOpen = false;
    const ov = $('#groupchat-overlay'); if (ov) { ov.classList.add('hidden'); ov.innerHTML = ''; }
    if (!silent) AudioEngine.sfx('click');
  }
  function gcAvatar(who) {
    if (who === 'gemini') return '<span class="gc-ava sys" style="--c:#8a4fc0">喵</span>';
    if (who === 'player') return '<span class="gc-ava me" style="--c:#7a5a48">你</span>';
    const sp = SPEAKERS[who]; return `<span class="gc-ava" style="--c:${sp ? sp.color : '#888'}">${esc(HERO_SHORT[who] || '?')}</span>`;
  }
  function gcExprOf(m) {
    if (m.expr) return m.expr;
    if (m.who === 'gemini') return 'wink';
    return 'normal';
  }
  function gcBubble(m, extraClass) {
    if (m.who === 'narr') return `<div class="gc-narr${m.main ? ' gc-main-line' : ''}${extraClass ? ' ' + extraClass : ''}">${esc(m.text)}</div>`;
    const sp = SPEAKERS[m.who] || { name: m.who, role: '', color: '#888' };
    const name = m.who === 'player' ? (state.name || '用户') : (m.who === 'gemini' ? 'Gemini · 409' : sp.name);
    const role = m.who === 'player' ? '重度用户' : (m.who === 'gemini' ? '管理员 / 群主' : sp.role);
    const expr = (m.who === 'player' || m.who === 'narr') ? '' : gcExprOf(m);
    return `<div class="gc-row${m.who === 'player' ? ' me' : ''}${m.main ? ' gc-main-line' : ''}${expr ? ' has-expr' : ''}${extraClass ? ' ' + extraClass : ''}"${expr ? ` data-expr="${expr}"` : ''}>
      ${gcAvatar(m.who)}
      <div class="gc-msg">
        <div class="gc-meta"><b style="color:${m.who === 'gemini' ? '#6b3fa8' : sp.color}">${esc(name)}</b><span>${esc(role)}</span>${expr ? `<em class="gc-emood">${esc(EXPR_LABEL[expr] || '')}</em>` : ''}${m.meta ? `<em class="gc-tag">${esc(m.meta)}</em>` : ''}</div>
        <div class="gc-bubble">${esc(replaceVars(m.text))}</div>
      </div>
    </div>`;
  }
  /* 群聊立绘切入：取当前正在发言的人（旁白时沿用上一位发言者），带表情与专属对话框 */
  function gcSpot(all) {
    const last = all[all.length - 1] || { who: 'gemini', text: '', expr: 'wink' };
    let who = last.who, expr = last.expr || null, text = last.text, isNarr = false;
    if (who === 'narr') {
      isNarr = true;
      for (let i = all.length - 2; i >= 0; i--) {
        if (all[i].who !== 'narr' && all[i].who !== 'player') { who = all[i].who; expr = all[i].expr || null; break; }
      }
      if (who === 'narr' || who === 'player') { who = 'gemini'; expr = expr || 'wink'; }
    }
    if (!expr) expr = who === 'player' ? 'smile' : gcExprOf({ who });
    return { who, expr, text, isNarr };
  }
  function gcStageHtml(spot) {
    const who = spot.who, isPlayer = who === 'player';
    const sp = SPEAKERS[who] || { name: who, jp: '', role: '', color: '#888' };
    const rm = Rooms.ROOMS[who] || {};
    const color = isPlayer ? '#7a5a48' : (sp.color || '#888');
    const deep = rm.deep || '#3a2a4e';
    const soft = rm.soft || '#f3e8ff';
    const name = spot.isNarr ? '旁白' : (isPlayer ? (state.name || '用户') : (who === 'gemini' ? 'Gemini' : sp.name));
    const sub = spot.isNarr ? (spot.narrSub || '群聊现场') : (isPlayer ? '重度用户' : (who === 'gemini' ? '409 · 公寓管理员' : (sp.jp || sp.role || '')));
    const mood = spot.isNarr ? '旁白' : (EXPR_LABEL[spot.expr] || '平静');
    const spriteHtml = isPlayer
      ? `<div class="gc-me-card"><span>你</span><small>${esc(state.name || '用户')}</small></div>`
      : Sprites.render(who, spot.expr);
    return `<div class="gc-stage${isPlayer ? ' is-player' : ''}${spot.isNarr ? ' is-narr' : ''}" data-stage-who="${who}" data-stage-expr="${spot.expr}" style="--c:${color};--deep:${deep};--soft:${soft}">
      <div class="gc-stage-glow"></div>
      <div class="gc-stage-tag">NOW SPEAKING · 正在发言</div>
      <div class="gc-stage-sprite" data-char="${who}">${spriteHtml}</div>
      <div class="gc-stage-plate">
        <div class="gc-stage-name"><b>${esc(name)}</b><span>${esc(sub)}</span><em class="gc-mood" data-mood="${spot.expr}">情绪 · ${mood}</em></div>
        <div class="gc-stage-line${spot.isNarr ? ' narr' : ''}">${esc(replaceVars(spot.text))}</div>
      </div>
    </div>`;
  }
  function renderGroupChat() {
    if (!groupChatOpen || !state) return;
    const d = gcData(gcDay), ov = $('#groupchat-overlay');
    const msgs = gcMsgs(gcDay), evDay = eventForDay(gcDay);
    const visible = msgs.slice(0, gcIdx);
    const showChoice = gcIdx >= msgs.length && gcChoice == null;
    const chosen = gcChoice != null;
    let msgsHtml = visible.map((m, i) => gcBubble(m, i === visible.length - 1 ? 'gc-new' : '')).join('');
    const all = visible.slice();
    if (chosen) {
      const opt = d.choice.options[gcChoice];
      const pmsg = { who: 'player', text: opt.t };
      msgsHtml += gcBubble(pmsg, 'gc-new');
      all.push(pmsg);
      opt.reply.forEach(m => { msgsHtml += gcBubble(m, 'gc-new'); all.push(m); });
    }
    const spot = gcSpot(all);
    let choiceHtml = '';
    if (showChoice) {
      choiceHtml = `<div class="gc-choice" id="gc-choice"><div class="gc-choice-q">${esc(d.choice.prompt)}</div>${d.choice.options.map((o, i) => `<button class="gc-opt" data-gc-opt="${i}"><span>${i + 1}</span>${esc(o.t)}</button>`).join('')}</div>`;
    }
    let pickerHtml = '';
    if (chosen) {
      const ids = todayVisitedIds(gcDay), slots = visitSlots(gcDay), cur = ids[0] || null, full = ids.length >= slots;
      const cards = HEROES.map(id => {
        const b = Tokenomics.BILLING[id], rm = Rooms.ROOMS[id];
        const minCost = minVisitCost(id);
        const unmoved = notMovedInYet(id, gcDay);
        const visited = visitedToday(id), other = !unmoved && !visited && full, poor = !unmoved && !visited && !other && state.tokens < minCost;
        const ut = Tokenomics.tierOf(id, state.aff[id] || 0);
        const evMod = evDay ? Events.modFor(evDay, id, gcDay, state.flags) : null;
        const evShort = evDay && evMod ? Events.shortMod(evMod) : '';
        const showCost = evDay ? (effectivePlan(id, 'std', 'std') || { cost: b.cost }).cost : b.cost;
        const stateTxt = unmoved ? '今晚才搬进来 · 明天再敲' : visited ? '已拜访 · 可免费再进' : other ? (slots > 1 ? `今日 ${slots} 个名额已用完` : `今日已拜访 ${SPEAKERS[cur].name}`) : poor ? `Token 不足 · 最低 ${minCost}` : `可拜访 · 约 ${(Tokenomics.billOf(id).totalWan)} 万 tokens`;
        const isMain = mainId() === id;
        return `<button class="gc-visit-card${visited ? ' visited' : ''}${other || unmoved ? ' locked' : ''}${poor ? ' poor' : ''}${isMain ? ' main' : ''}" data-visit="${id}" style="--c:${b.color};--deep:${b.deep};--soft:${b.soft}" title="${esc(unmoved ? '今晚才搬进来 · 明天再敲' : b.tag)}"${unmoved ? ' data-locked="1"' : ''}>
          <span class="gc-visit-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${rm.logo}</svg></span>
          <span class="gc-visit-info"><b>${esc(b.name)}<em>${esc(b.org)}</em></b><small>${esc(b.tag)}</small><span class="gc-visit-tier tier-${ut.level}">当前：${esc(ut.short)}</span>${isMain ? '<span class="gc-visit-main">★ 主控 · 好感 +1</span>' : ''}${evShort ? `<span class="gc-visit-ev">⚡ ${esc(evDay.tag)} · ${esc(evShort)}</span>` : ''}</span>
          <span class="gc-visit-side"><span class="gc-visit-cost"><span class="token-icon" style="width:15px;height:15px;font-size:9px">T</span>${showCost}<small>${evDay ? '今日' : '起'}</small></span><span class="gc-visit-state">${esc(stateTxt)}</span></span>
        </button>`;
      }).join('');
      const pickHead = slots > 1
        ? `休息日 ${slots} 个拜访名额（可选）· 可以串两扇门`
        : '每天只能拜访 1 位（可选）';
      const footMsg = full
        ? (slots > 1 ? `今天已经拜访过 ${esc(visitNames(gcDay))} 了，双休日 ${slots} 个拜访名额已用完，明天再敲别的门吧。` : `今天已经拜访过 ${esc(SPEAKERS[cur].name)}，明天再敲别的门吧。`)
        : ids.length ? `已拜访 ${esc(visitNames(gcDay))}（${ids.length}/${slots}）· 还有 ${slots - ids.length} 个名额，可以再敲一扇门。`
        : 'Token 不够时不能拜访；可以先去签到，或今天先不串门。';
      pickerHtml = `<div class="gc-picker" id="gc-picker">
        <div class="gc-picker-head"><div><b>第③幕 · 群聊结束，今天去敲谁的门？</b><span>${pickHead} · 每个门都要付 Token · 上下文长度与推理强度决定这次账单${evDay ? ' · ⚡ 今日事件已改写门价与好感' : ''}</span></div><span class="gc-picker-token"><span class="token-icon" style="width:17px;height:17px;font-size:9px">T</span><b id="gc-tokens">${state.tokens}</b></span></div>
        <div class="gc-visit-grid">${cards}</div>
        <div class="gc-picker-foot"><span class="gc-pick-msg" id="gc-pick-msg">${footMsg}</span><span class="spacer"></span><button class="btn-ghost btn-small" id="gc-ledger">📒 总账单</button><button class="btn-secondary btn-small" id="gc-sign">每日签到领 Token</button><button class="btn-ghost btn-small" id="gc-skip">今天先不串门，回客厅 ▸</button></div>
      </div>`;
    }
    ov.innerHTML = `<div class="gc-bg gc-chat-bg" aria-hidden="true"></div><div class="gc-shade"></div>
      <div class="gc-shell">
        <div class="gc-head">
          <div><div class="gc-kicker">DAY ${gcDay} / 7 · ${Schedule.get(gcDay).en} · ONLINE DORM GROUP CHAT</div><h2>线上宿舍聊天群</h2><div class="gc-topic"># ${esc(d.topic)} <span>${esc(d.sub)}</span>${evDay ? `<em class="gc-ev"><b>⚡ 今日事件</b>${esc(evDay.title)}</em>` : ''}</div>${dayActsHtml('chat')}</div>
          <div class="gc-head-right"><span class="gc-pill">🎭 第 2 幕 / 3 · 群聊</span><span class="gc-pill">👥 住户群（9）</span><span class="gc-pill token"><span class="token-icon" style="width:16px;height:16px;font-size:9px">T</span><b id="gc-tokens-top">${state.tokens}</b></span></div>
        </div>
        <div class="gc-main">
          ${gcStageHtml(spot)}
          <div class="gc-side">
            <div class="gc-body" id="gc-body">
              <div class="gc-msgs" id="gc-msgs">${msgsHtml}</div>
              ${choiceHtml}${pickerHtml}
            </div>
            ${showChoice || chosen ? '' : `<div class="gc-foot"><span class="gc-foot-hint">读完群聊后，可以选择拜访一位模型 · 已读 ${gcIdx} / ${msgs.length}</span><button class="btn-primary" id="gc-next">下一条 ▸</button></div>`}
          </div>
        </div>
      </div>`;
    ov.classList.remove('hidden');
    const body = $('#gc-body'); if (body) body.scrollTop = body.scrollHeight;
    const next = $('#gc-next');
    if (next) next.addEventListener('click', () => { gcIdx = Math.min(msgs.length, gcIdx + 1); AudioEngine.sfx('click'); renderGroupChat(); });
    $$('#gc-choice [data-gc-opt]').forEach(btn => btn.addEventListener('click', () => pickGroupChatOption(parseInt(btn.dataset.gcOpt, 10))));
    const signBtn = $('#gc-sign'); if (signBtn) signBtn.addEventListener('click', openSignModal);
    const ledgerBtn = $('#gc-ledger'); if (ledgerBtn) ledgerBtn.addEventListener('click', openLedgerModal);
    const skipBtn = $('#gc-skip'); if (skipBtn) skipBtn.addEventListener('click', () => finishGroupChatToHub());
    $$('#gc-picker [data-visit]').forEach(btn => btn.addEventListener('click', () => pickVisitFromChat(btn.dataset.visit, btn)));
  }
  function pickGroupChatOption(idx) {
    if (!state || gcChoice != null) return;
    const d = gcData(gcDay), opt = d.choice.options[idx]; if (!opt) return;
    gcChoice = idx;
    state.flags['groupchat_' + gcDay] = true;
    state.flags['groupchat_choice_' + gcDay] = idx;
    pushLog('player', '▸ 群聊：' + opt.t);
    applyFx(opt.fx);
    updateHud(); autosave();
    AudioEngine.sfx('select');
    renderGroupChat();
  }
  function finishGroupChatToHub() {
    if (!state) return;
    if (gcChoice == null) return;
    closeGroupChat();
    const node = gcNode || current;
    if (node && node.hub) renderHub(node, gcPendingPaid);
  }
  function pickVisitFromChat(id, btn) {
    if (!state || !Tokenomics.BILLING[id]) return;
    const ids = todayVisitedIds(gcDay), slots = visitSlots(gcDay), b = Tokenomics.BILLING[id];
    const msg = $('#gc-pick-msg');
    if (notMovedInYet(id, gcDay)) {
      if (msg) msg.textContent = `${b.name}住在 ${Rooms.ROOMS[id].roomNo}——405–408 的四位新室友今晚才搬进来，明天再去敲门吧。`;
      if (btn) { btn.classList.remove('denied'); void btn.offsetWidth; btn.classList.add('denied'); }
      showToast('405–408 的四位新室友今晚才搬进来，明天再敲吧', 'info'); AudioEngine.sfx('down'); return;
    }
    if (!visitedToday(id) && ids.length >= slots) {
      const names = ids.map(x => SPEAKERS[x].name).join('、');
      if (msg) msg.textContent = slots > 1
        ? `今天已经拜访过 ${names} 了，双休日 ${slots} 个拜访名额已用完，明天再敲别的门吧。`
        : `今天已经拜访过 ${names} 了，每天只能选择一位模型。`;
      if (btn) { btn.classList.remove('denied'); void btn.offsetWidth; btn.classList.add('denied'); }
      showToast(slots > 1 ? '今天的拜访名额已用完' : '每天只能拜访一位模型', 'info'); AudioEngine.sfx('down'); return;
    }
    if (!visitedToday(id)) {
      const minCost = minVisitCost(id);
      if (state.tokens < minCost) {
        if (msg) msg.textContent = `Token 不足：拜访 ${b.name} 最低需要 ${minCost} Token（省流 + 轻量），你只有 ${state.tokens}（还差 ${minCost - state.tokens}）。`;
        if (btn) { btn.classList.remove('denied'); void btn.offsetWidth; btn.classList.add('denied'); }
        showToast('Token 不足，不能拜访 ' + b.name, 'info'); AudioEngine.sfx('down'); return;
      }
    }
    closeGroupChat(true);
    const node = gcNode || current;
    if (node && node.hub) renderHub(node, gcPendingPaid);
    if (visitedToday(id)) { openCorridor(id, true); return; }
    openCorridor(id, false);
    setTimeout(() => { if (corridorOpen && !roomOpen && state && !visitedToday(id)) { setDoorSelection(id); openVisitSetup(id); } }, 300);
  }

  /* ---------------- 公寓走廊 & 付费房间拜访（v3.3） ---------------- */
  function roomTier(id) { const a = (state && state.aff[id]) || 0; return a >= 68 ? 'high' : a >= 40 ? 'mid' : 'low'; }
  function hideCorridorRoom() {
    corridorOpen = false; roomOpen = false; roomWho = null; roomLineIdx = 0; knockLock = false; selectedDoor = null; clearVisitSetupTimer();
    const c = $('#corridor-overlay'); if (c) { c.classList.add('hidden'); c.innerHTML = ''; }
    const r = $('#room-overlay'); if (r) { r.classList.add('hidden'); r.innerHTML = ''; }
  }
  /* 门牌头像：立绘原图（1000 × 1460）里脸的位置 [中心 x, 中心 y, 裁切边长]
     用 CSS 裁切，不新增图片素材（v3.25 起沿用） */
  const MAP_FACE = {
    claude: [500, 145, 280], deepseek: [455, 200, 300], chatgpt: [410, 190, 300], qwen: [490, 200, 300],
    kimi: [465, 215, 300], doubao: [455, 150, 280], grok: [545, 290, 300], gemini: [465, 215, 300]
  };
  function faceHtml(id) {
    const f = MAP_FACE[id], src = Sprites.CHARS && Sprites.CHARS[id];
    if (!f || !src) return '';
    return `<span class="map-face" style="--fx:${f[0]};--fy:${f[1]};--fs:${f[2]}"><img src="${src}" alt="" draggable="false"></span>`;
  }

  /* ---------------- 走廊选中态（v3.26）：选中哪个模型，就只开哪扇门 ---------------- */
  let selectedDoor = null, visitSetupTimer = null;
  function clearVisitSetupTimer() { if (visitSetupTimer) { clearTimeout(visitSetupTimer); visitSetupTimer = null; } }
  function sceneDoor(id) { return $('#corridor-overlay .plan-door[data-room="' + id + '"]'); }
  function doorCard(id) { return $('#corridor-overlay .door[data-room="' + id + '"]'); }
  function setDoorSelection(id) {
    if (id !== selectedDoor) clearVisitSetupTimer();
    selectedDoor = id || null;
    $$('#corridor-overlay .plan-door').forEach(g => g.classList.toggle('open', g.dataset.room === selectedDoor));
    $$('#corridor-overlay .door').forEach(b => {
      const on = b.dataset.room === selectedDoor;
      b.classList.toggle('selected', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  /* 选中后先让门打开（约半秒），再弹「拜访设置」——不把开门动画盖在弹窗后面 */
  function queueVisitSetup(id) {
    clearVisitSetupTimer();
    visitSetupTimer = setTimeout(() => { visitSetupTimer = null; if (corridorOpen && !roomOpen && selectedDoor === id) openVisitSetup(id); }, 430);
  }
  function hoverDoor(id, on) {
    const g = sceneDoor(id), b = doorCard(id);
    if (g) g.classList.toggle('hover', on);
    if (b) b.classList.toggle('hover', on);
  }

  function doorHtml(id, i) {
    const rm = Rooms.ROOMS[id], b = Tokenomics.BILLING[id], v = visitedToday(id);
    const slots = visitSlots(state.day), ids = todayVisitedIds(state.day), full = ids.length >= slots;
    const minCost = minVisitCost(id);
    const unmoved = notMovedInYet(id);
    const other = !unmoved && !v && full, poor = !unmoved && !v && !other && state.tokens < minCost;
    const isMain = mainId() === id;
    const cls = 'door' + (isMain ? ' main' : '') + (v ? ' visited' : '') + (other || unmoved ? ' locked' : '') + (poor ? ' poor' : '');
    const evDay = eventForDay(state.day);
    const evMod = evDay ? Events.modFor(evDay, id, state.day, state.flags) : null;
    const evShort = evDay && evMod ? Events.shortMod(evMod) : '';
    const stdCost = evDay ? (effectivePlan(id, 'std', 'std') || { cost: b.cost }).cost : b.cost;
    const evNote = evDay && evMod ? evMod.note : '';
    const tip0 = unmoved ? '今晚才搬进来 · 明天再敲' : v ? '♥ 今日已付 Token · 可免费再进' : other ? (slots > 1 ? `今日 ${slots} 个拜访名额已用完 · 明天再来` : `今日已拜访 ${SPEAKERS[ids[0]].name} · 明天再来`) : poor ? `Token 不足 · 最低 ${minCost} Token` : evNote ? `⚡ ${evNote} · 今日 ${stdCost} Token 起` : `选上下文与推理 · ${b.cost} Token 起`;
    const tip = (isMain ? '★ 主控 · ' : '') + tip0;
    return `<button class="${cls} side-${Plan.DOORS[id].side}" data-room="${id}" aria-pressed="false" style="--i:${i};--c:${rm.color};--dc:${darken(rm.color)};--soft:${rm.soft}" aria-label="敲响 ${esc(rm.name)} 的房门 ${rm.roomNo} · ${esc(rm.roomName)}${isMain ? ' · 当前主控模型' : ''} · 标准拜访价 ${stdCost} Token 起" title="${esc(rm.name)} · ${rm.roomNo} · ${esc(rm.roomName)}${isMain ? ' · ★ 主控模型' : ''} · ${unmoved ? '今晚才搬进来（明天可拜访）' : (evNote ? '⚡ ' + esc(evNote) + ' · ' : '') + '标准 ' + stdCost + ' Token 起'}">
      <span class="door-info">
        ${faceHtml(id)}
        <span class="door-meta">
          <span class="door-no">${isMain ? '★ ' : ''}${rm.roomNo}</span>
          <span class="door-name">${esc(rm.name)}</span>
          <span class="door-sub">${esc(rm.jp)}</span>
          <span class="door-price${poor ? ' poor' : ''}"><span class="token-icon" style="width:13px;height:13px;font-size:8px">T</span>${stdCost}<small>${evDay ? '今日' : '起'}</small></span>
        </span>
      </span>
      <span class="door-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${rm.logo}</svg></span>
      ${evShort ? `<span class="door-ev">⚡ ${esc(evShort)}</span>` : ''}
      ${v ? '<span class="door-visited">♥ 已拜访</span>' : unmoved ? '<span class="door-locked">今晚搬进来</span>' : other ? '<span class="door-locked">今日名额已用</span>' : ''}
      <span class="door-tip">${tip}</span>
      <span class="door-knock">咚<em>咚</em>咚</span>
    </button>`;
  }
  function openCorridor(focusId, autoKnock) {
    if (!state) return;
    if (!chatDone(state.day)) { showToast('先读完今天的宿舍群聊，再决定去敲谁的门', 'info'); openGroupChat(state.day, 0); return; }
    AudioEngine.unlock(); AudioEngine.sfx('open');
    corridorOpen = true; roomOpen = false; roomWho = null; knockLock = false; selectedDoor = null; clearVisitSetupTimer();
    renderCorridor(focusId);
    if (focusId && autoKnock) {
      const door = doorCard(focusId);
      if (door) setTimeout(() => { if (corridorOpen && !roomOpen) knockDoor(focusId, door); }, 420);
    }
  }
  function corridorNotice(text) {
    const n = $('#corridor-notice'); if (!n) return;
    n.textContent = text; n.classList.remove('hidden');
    if (corridorNoticeTimer) clearTimeout(corridorNoticeTimer);
    corridorNoticeTimer = setTimeout(() => { n.classList.add('hidden'); }, 4200);
  }
  function renderCorridor() {
    const ids = todayVisitedIds(), visited = ids.length, slots = visitSlots();
    const weekend = Schedule.isWeekend(state.day);
    const mainM = mainMeta();
    const ov = $('#corridor-overlay');
    ov.innerHTML = `<div class="corridor-top">
        <div class="corridor-title">
          <div class="corridor-kicker">エージェント荘 · AGENT MANOR · 4F CORRIDOR${weekend ? ' · DAY OFF' : ' · AFTER WORK'}</div>
          <h2>Agent 公寓 · 四楼走廊</h2>
          <div class="corridor-sub">第③幕 · 单独拜访（可选）· 401–408 号室七扇门：左墙 401 / 402 / 403 / 405，右墙 406 / 407 / 408 · 你的 404 在镜头身后 · 尽头是楼梯间，409 管理员室在楼梯间旁 · 今日拜访名额 <b id="corridor-visit-count">${visited}</b> / ${slots} · 上下文 × 推理决定本次 Token 账单</div>
        </div>
        <div class="corridor-top-actions">
          <span class="corridor-hint">第③幕 · 单独拜访（可选）· ${Schedule.visitLabel(state.day)} · 点门或门牌敲门，选中谁就开谁的门</span>
          <span class="corridor-tokens" title="当前 Token"><span class="token-icon" style="width:17px;height:17px;font-size:9px">T</span><b id="corridor-tokens">${state.tokens}</b></span>
          <button class="btn-ghost btn-small corridor-main-btn" id="corridor-main-btn" type="button" style="--c:${mainM.color}" title="打开 404 主控室 · 更换主控灯箱"><span class="cmb-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${mainM.logo}</svg></span>主控室 · ${esc(mainM.short)}</button>
          <button class="btn-ghost btn-small" id="corridor-ledger">📒 总账单</button>
          <button class="btn-ghost btn-small" id="corridor-bill">📊 价目表</button>
          <button class="btn-ghost btn-small" id="corridor-back">← 回到客厅</button>
        </div>
      </div>
      <div class="corridor-notice hidden" id="corridor-notice" role="status"></div>
      <div class="corridor-scroll" id="corridor-scroll">
        <div class="corridor-wrap" id="corridor-wrap">
          <div class="corridor-stage" id="corridor-stage">
            <div class="corridor-bg">${Rooms.corridorScene()}</div>
            <span class="map-here" style="--c:${mainM.color}"><i></i>你在这里 · 404 号室门口</span>
          </div>
          <div class="corridor-doors" id="corridor-doors">${HEROES.map((id, i) => doorHtml(id, i)).join('')}</div>
        </div>
      </div>`;
    ov.classList.remove('hidden');
    $('#corridor-back').addEventListener('click', closeCorridor);
    $('#corridor-bill').addEventListener('click', () => openBillingModal());
    $('#corridor-ledger').addEventListener('click', openLedgerModal);
    const cbtn = $('#corridor-main-btn'); if (cbtn) cbtn.addEventListener('click', openMainRoom);
    $$('#corridor-overlay .door').forEach(btn => {
      btn.addEventListener('click', () => requestDoor(btn.dataset.room, btn));
      btn.addEventListener('mouseenter', () => hoverDoor(btn.dataset.room, true));
      btn.addEventListener('mouseleave', () => hoverDoor(btn.dataset.room, false));
      btn.addEventListener('focus', () => hoverDoor(btn.dataset.room, true));
      btn.addEventListener('blur', () => hoverDoor(btn.dataset.room, false));
    });
    /* 场景里的门本身也能点（门扇 / 灯箱热区），与门牌卡是同一个入口 */
    $$('#corridor-overlay .plan-door').forEach(g => {
      const id = g.dataset.room;
      g.addEventListener('click', () => requestDoor(id, doorCard(id)));
      g.addEventListener('mouseenter', () => hoverDoor(id, true));
      g.addEventListener('mouseleave', () => hoverDoor(id, false));
    });
  }
  function refreshHubAfterVisit() {
    if (!hubActive) return;
    updateHubLive();
    const ids = todayVisitedIds();
    const badge = $('#hub-visit-count'); if (badge) badge.textContent = ids.length + '/' + visitSlots();
    const steps = $('#hub-steps'); if (steps && state) steps.innerHTML = hubStepsInner(state.day);
  }
  function closeCorridor() {
    if (roomOpen || knockLock) return;
    corridorOpen = false; selectedDoor = null; clearVisitSetupTimer();
    const ov = $('#corridor-overlay'); ov.classList.add('hidden'); ov.innerHTML = '';
    AudioEngine.sfx('click');
    refreshHubAfterVisit();
  }
  function denyDoor(btn, msg) {
    /* 敲不开：门全部关上（没有任何一扇门开着） */
    setDoorSelection(null);
    if (btn) { btn.classList.remove('denied'); void btn.offsetWidth; btn.classList.add('denied'); setTimeout(() => btn.classList.remove('denied'), 560); }
    corridorNotice(msg); showToast(msg.split('。')[0], 'info'); AudioEngine.sfx('down');
  }
  function requestDoor(id, btn) {
    if (!Rooms.ROOMS[id] || !state) return;
    if (!chatDone(state.day)) { showToast('先读完今天的宿舍群聊，再决定去敲谁的门', 'info'); return; }
    if (notMovedInYet(id)) { denyDoor(btn, '405–408 的四位新室友今晚才搬进来，明天再去敲门吧。'); return; }
    if (!visitedToday(id) && visitFullToday()) { denyDoor(btn, visitDenyMsg(id)); return; }
    /* 选中这个模型：只有她的门打开，其他门保持关闭 */
    setDoorSelection(id);
    if (visitedToday(id)) { knockDoor(id, btn); return; }
    queueVisitSetup(id);
  }
  /* ---------------- 拜访设置：上下文长度 × 推理强度（v3.5） ---------------- */
  function openVisitSetup(id) {
    const b = Tokenomics.BILLING[id]; if (!b || !state) return;
    if (notMovedInYet(id)) return;
    visitSetupId = id;
    const last = state.lastVisitCfg || { ctx: 'std', effort: 'std' };
    visitSetupCtx = last.ctx || 'std'; visitSetupEff = last.effort || 'std';
    AudioEngine.sfx('open');
    renderVisitSetup();
  }
  function renderVisitSetup() {
    const id = visitSetupId, b = Tokenomics.BILLING[id], rm = Rooms.ROOMS[id];
    if (!b || !rm || !state) return;
    const ctx = Tokenomics.CONTEXT[id], eff = Tokenomics.EFFORT[id];
    const plan = effectivePlan(id, visitSetupCtx, visitSetupEff);
    const ut = Tokenomics.tierOf(id, state.aff[id] || 0);
    const enough = state.tokens >= plan.cost;
    const evDay = todayEvent();
    const hasEv = !!(evDay && plan.evNote);
    const evStrip = hasEv ? `<div class="vs-ev"><b>⚡ 今日事件 · ${esc(evDay.title)}</b><span>${esc(plan.evNote)}</span></div>` : '';
    const mm = mainMeta();
    const mainStrip = plan.mainBonus ? `<div class="vs-main"><span class="vs-main-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${mm.logo}</svg></span><b>主控协议 · ${esc(mm.short)}</b><span>今天第一次敲她的门：好感额外 +${plan.mainBonus} ♥（主控灯箱可在 404 主控室随时更换）</span></div>` : '';
    const evStd = hasEv ? (effectivePlan(id, 'std', 'std') || { cost: b.cost }).cost : b.cost;
    const ids = todayVisitedIds(), slots = visitSlots(), weekend = Schedule.isWeekend(state.day);
    const slotStrip = weekend ? `<div class="vs-weekend"><b>🗓 双休日 · 周末加时</b><span>全天在家：今日 ${slots} 个拜访名额（已用 ${ids.length}，还剩 ${Math.max(0, slots - ids.length)}）· 周末拜访解锁「周末加时」台词</span></div>` : '';
    const evBits = [];
    if (plan.evCostDelta) evBits.push((plan.evCostDelta > 0 ? '+' : '') + plan.evCostDelta + ' Token');
    if (plan.evBonusDelta) evBits.push('好感 ' + (plan.evBonusDelta > 0 ? '+' : '') + plan.evBonusDelta + ' ♥');
    const evLine = hasEv ? `<div class="vs-line ev"><span>事件</span><b>${evBits.length ? evBits.join(' · ') : '价格与好感不变'}</b><em>${esc(plan.evNote)}</em></div>` : '';
    const ctxHtml = ctx.tiers.map(t => `<button class="vs-opt${t.key === visitSetupCtx ? ' active' : ''}" data-vs-ctx="${t.key}" type="button"><b>${esc(t.name)}<em>${esc(t.tokens)}</em></b><span>${esc(t.note)}</span><small>输入/缓存 ×${t.mul}</small></button>`).join('');
    const effHtml = eff.tiers.map(t => `<button class="vs-opt${t.key === visitSetupEff ? ' active' : ''}" data-vs-eff="${t.key}" type="button"><b>${esc(t.name)}<em>${esc(t.api)}</em></b><span>${esc(t.note)}</span><small>思考/输出 ×${t.mul}</small></button>`).join('');
    const bonusBits = ['基础 +2'];
    if (plan.ctxKey === 'max') bonusBits.push('满血 +1');
    if (plan.effKey === 'max') bonusBits.push('极限 +2');
    if (plan.evBonusDelta) bonusBits.push('事件 ' + (plan.evBonusDelta > 0 ? '+' : '') + plan.evBonusDelta);
    if (plan.mainBonus) bonusBits.push('主控 +' + plan.mainBonus);
    setModal(`${modalHead(`拜访设置 · ${b.name}`, `第③幕 · 单独拜访 · ${rm.roomNo} · ${esc(rm.roomName)} · 今日名额 ${ids.length}/${slots} · 当前：${esc(ut.short)} · 余额 ${state.tokens} Token`)}
      <div class="vs-wrap" style="--c:${b.color};--deep:${b.deep};--soft:${b.soft}">
      <div class="vs-hero" style="--c:${b.color};--deep:${b.deep};--soft:${b.soft}">
        <span class="vs-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${rm.logo}</svg></span>
        <div><b>${esc(b.model)}</b><span>${esc(b.tag)} · ${hasEv ? `今日标准价 ${evStd} Token（原价 ${b.cost}）` : `标准价 ${b.cost} Token`}（约 ${Tokenomics.billOf(id).totalWan} 万 tokens）</span></div>
      </div>
      ${evStrip}
      ${mainStrip}
      ${slotStrip}
      <div class="vs-block">
        <div class="vs-label"><b>① 上下文长度</b><span>决定她这次能记住多少 · 影响输入与缓存读 token（最大窗口 ${esc(ctx.window)}）</span></div>
        <div class="vs-opts">${ctxHtml}</div>
      </div>
      <div class="vs-block">
        <div class="vs-label"><b>② 推理强度</b><span>决定她这次想多深 · 影响思考/输出 token（游戏内设定档位名，示意）</span></div>
        <div class="vs-opts">${effHtml}</div>
      </div>
      <div class="vs-preview" id="vs-preview">
        ${evLine}
        <div class="vs-line"><span>本次账单</span><b>约 ${plan.totalWan} 万 tokens</b><em>${esc(plan.usageLine)}</em></div>
        <div class="vs-line"><span>应付</span><b class="${enough ? '' : 'short'}">${plan.cost} Token</b><em>折算 ${esc(plan.localStr)} · 余额 ${state.tokens}${enough ? '' : '（差 ' + (plan.cost - state.tokens) + '）'}</em></div>
        <div class="vs-line"><span>好感</span><b>+${plan.bonus} ♥</b><em>${bonusBits.join(' · ')}</em></div>
        <div class="vs-tip">${plan.memory ? '满血上下文：她会记得你之前说过的话，房间解锁「记忆回溯」。' : '省流 / 标准上下文：更便宜，但她记不住太多前情。'}${plan.deepThink ? ' 极限推理：解锁「深度回答」。' : ' 推理越高，回答越走心。'}</div>
      </div>
      <div class="vs-msg" id="vs-msg" role="status">Token 不够时不能拜访：可以降档（省流 + 轻量最低 ${minVisitCost(id)} Token），或先去签到领 Token。</div>
      <div class="modal-actions" style="justify-content:flex-end"><button class="btn-ghost" data-close="1">再想想</button><button class="btn-primary" id="vs-confirm"${enough ? '' : ' disabled'}>${enough ? '付 ' + plan.cost + ' Token · 敲门拜访 ▸' : 'Token 不足 · 还差 ' + (plan.cost - state.tokens)}</button></div>
      </div>`, 'visit-modal', 'visit');
    $$('#modal-content [data-vs-ctx]').forEach(btn => btn.addEventListener('click', () => { visitSetupCtx = btn.dataset.vsCtx; AudioEngine.sfx('click'); renderVisitSetup(); }));
    $$('#modal-content [data-vs-eff]').forEach(btn => btn.addEventListener('click', () => { visitSetupEff = btn.dataset.vsEff; AudioEngine.sfx('click'); renderVisitSetup(); }));
    const ok = $('#vs-confirm');
    if (ok) ok.addEventListener('click', () => {
      if (!enough) {
        const m = $('#vs-msg'); m.classList.add('show');
        m.textContent = `Token 不足：需要 ${plan.cost} Token，你只有 ${state.tokens}（还差 ${plan.cost - state.tokens}）。降档或去签到。`;
        AudioEngine.sfx('down'); return;
      }
      closeModal(true);
      const door = $('#corridor-overlay .door[data-room="' + id + '"]');
      knockDoor(id, door, { plan });
    });
  }
  function knockDoor(id, btn, opts) {
    opts = opts || {};
    if (!Rooms.ROOMS[id] || roomOpen || knockLock) return;
    if (!state || !chatDone(state.day)) { showToast('先读完今天的宿舍群聊，再决定去敲谁的门', 'info'); return; }
    if (!btn) return;
    const b = Tokenomics.BILLING[id], rm = Rooms.ROOMS[id];
    if (!visitedToday(id) && visitFullToday()) { denyDoor(btn, visitDenyMsg(id)); return; }
    let paid = 0, revisit = false;
    if (visitedToday(id)) {
      revisit = true;
      showToast('今日已付过 Token · 再次进门免费', 'info');
    } else {
      const plan = opts.plan || effectivePlan(id, 'std', 'std');
      if (state.tokens < plan.cost) { denyDoor(btn, `Token 不足：拜访 ${b.name} 需要 ${plan.cost} Token，你只有 ${state.tokens}（还差 ${plan.cost - state.tokens}）。签到可以领 Token，或降档再试。`); return; }
      paid = plan.cost;
      state.tokens -= plan.cost;
      state.tokensSpent = (state.tokensSpent || 0) + plan.cost;
      state.flags[visitKey(id)] = true;
      state.flags['visit_paid_' + state.day] = plan.cost;
      if (!state.flags['visit_choice_' + state.day]) state.flags['visit_choice_' + state.day] = id;
      const cfg = { id, ctx: plan.ctxKey, effort: plan.effKey, cost: plan.cost, bonus: plan.bonus, evId: plan.evId || '', evNote: plan.evNote || '', mainBonus: plan.mainBonus || 0 };
      state.flags['visit_cfg_' + state.day + '_' + id] = cfg;
      if (!state.flags['visit_cfg_' + state.day]) state.flags['visit_cfg_' + state.day] = cfg;
      state.lastVisitCfg = { ctx: plan.ctxKey, effort: plan.effKey };
      const old = state.aff[id] || 0, nv = clamp(old + plan.bonus, 0, 100);
      state.aff[id] = nv;
      recordLedger({ day: state.day, kind: 'visit', id, name: b.name, tokens: plan.cost, totalK: plan.totalK, totalWan: plan.totalWan, raw: plan.raw, rawStr: plan.rawStr, local: plan.local, localStr: plan.localStr, ctx: plan.ctxKey, ctxName: plan.ctxName, ctxTokens: plan.ctxTokens, effort: plan.effKey, effName: plan.effName, effApi: plan.effApi, bonus: plan.bonus, mainBonus: plan.mainBonus || 0, evId: plan.evId || '', evTitle: plan.evTitle || '', evNote: plan.evNote || '' });
      roomPaidNow = paid; roomRevisit = false;
      showToast(`Token -${plan.cost} · 敲响 ${b.name} 的门（${plan.ctxName} ${plan.ctxTokens} × ${plan.effName}${plan.evNote ? ' · ⚡' + plan.evTitle : ''}）`, 'token');
      if (nv > old) setTimeout(() => showToast(`${rm.name} 好感 +${nv - old} ♥（基础 +2${plan.ctxKey === 'max' ? ' · 满血 +1' : ''}${plan.effKey === 'max' ? ' · 极限 +2' : ''}${plan.evBonusDelta ? ' · 事件 ' + (plan.evBonusDelta > 0 ? '+' : '') + plan.evBonusDelta : ''}${plan.mainBonus ? ' · 主控 +' + plan.mainBonus : ''}）`, 'heart'), 480);
      pushLog('player', `▸ 支付 ${plan.cost} Token，敲响了 ${rm.name} 的房门（${rm.roomNo} · ${rm.roomName} · 上下文 ${plan.ctxName} ${plan.ctxTokens} · 推理 ${plan.effName}${plan.evNote ? ' · ⚡' + plan.evNote : ''}${plan.mainBonus ? ' · ★ 主控协议 +1 ♥' : ''}）`);
      updateHud(); autosave();
    }
    if (revisit) { roomPaidNow = 0; roomRevisit = true; }
    /* 敲门 = 选中：只有这扇门开着（进门后走廊整体隐藏，重新进走廊时全部关上） */
    setDoorSelection(id);
    knockLock = true;
    AudioEngine.unlock(); AudioEngine.sfx('knock');
    btn.classList.add('knocking');
    setTimeout(() => { btn.classList.add('opening'); AudioEngine.sfx('door'); }, 860);
    setTimeout(() => { btn.classList.remove('knocking', 'opening'); if (corridorOpen && !roomOpen) enterRoom(id, { paid, revisit }); else knockLock = false; }, 1360);
  }
  function enterRoom(id, opts) {
    opts = opts || {};
    const rm = Rooms.ROOMS[id]; if (!rm || !state) return;
    knockLock = false; roomOpen = true; roomWho = id; roomLineIdx = 0; clearVisitSetupTimer();
    roomPaidNow = opts.paid != null ? opts.paid : 0; roomRevisit = !!opts.revisit;
    AudioEngine.sfx('open');
    const cor = $('#corridor-overlay'); if (cor) cor.classList.add('hidden');
    renderRoom(id, !!roomPaidNow);
    $('#room-overlay').classList.remove('hidden');
  }
  /* 当前房间应显示的台词组（事件可覆盖：封号申诉结果 / GPT 降智版 / 当事人专属剧情） */
  function roomLinesFor(id) {
    const rm = Rooms.ROOMS[id]; if (!rm) return [];
    const tier = roomTier(id);
    const ev = todayEvent();
    const evRoom = (ev && ev.room && ev.room.who === id) ? ev.room : null;
    if (evRoom) {
      if (evRoom.linesBy) { const k = evFlag(state.day, 'appeal') || 'fail'; return evRoom.linesBy[k] || evRoom.linesBy.fail || []; }
      if (evRoom.degradedLines) return evFlag(state.day, 'juice') ? (evRoom.lines || []) : evRoom.degradedLines;
      if (evRoom.lines) return evRoom.lines;
    }
    const base = rm.lines[tier] || rm.lines.low;
    /* 双休日：房间台词最前面追加「周末加时」台词（不用赶时间，可以多聊几句） */
    if (state && Schedule.isWeekend(state.day) && rm.weekend && rm.weekend.length) return rm.weekend.concat(base);
    return base;
  }
  function swapStateToday() {
    const ev = todayEvent();
    if (!ev || ev.id !== 'claude_swap' || !state) return null;
    const choice = evFlag(state.day, 'swap_choice');
    if (choice) return choice;
    return evFlag(state.day, 'swap_seen') ? 'revealed' : 'chat';
  }
  function swapLedgerEntry(day) {
    if (!state || !Array.isArray(state.ledger)) return null;
    for (let i = state.ledger.length - 1; i >= 0; i--) { const e = state.ledger[i]; if (e.kind === 'visit' && e.id === 'claude' && e.day === day) return e; }
    return null;
  }
  function resolveSwap(day, key) {
    const ev = eventForDay(day); if (!ev || !ev.swap) return;
    if (evFlag(day, 'swap_choice')) return;
    const c = ev.swap.choices[key]; if (!c) return;
    setEvFlag(day, 'swap_choice', key);
    Object.keys(c.aff).forEach(k => {
      const old = state.aff[k] || 0, nv = clamp(old + c.aff[k], 0, 100); state.aff[k] = nv;
      if (nv > old) showToast(SPEAKERS[k].name + ' 好感 +' + (nv - old) + ' ♥', 'heart');
    });
    const le = swapLedgerEntry(day);
    if (le) { le.swap = key; le.evNote = c.note; le.swapName = '大肥鱼代班'; }
    ['visit_cfg_' + day + '_claude', 'visit_cfg_' + day].forEach(k => {
      const cfg = state.flags[k];
      if (cfg && cfg.id === 'claude') { cfg.evNote = c.note; cfg.swap = key; }
    });
    pushLog('player', '▸ 套壳反转：' + c.label + '（' + c.note + '）');
    AudioEngine.sfx('heart'); roomLineIdx = 0;
    updateHud(); autosave();
    renderRoom('claude', false);
  }
  /* 套壳事件专用房间：先聊三句 → 用 FlashProve 验身 → 大肥鱼现形 → 二选一 */
  function renderSwapRoom(ev, justKnocked) {
    const day = state.day, sw = ev.swap;
    const rmC = Rooms.ROOMS.claude, rmD = Rooms.ROOMS.deepseek, spC = SPEAKERS.claude, spD = SPEAKERS.deepseek;
    const plan = visitPlanToday('claude');
    const userTier = Tokenomics.tierOf('claude', state.aff.claude || 0);
    const choice = evFlag(day, 'swap_choice');
    const seen = !!evFlag(day, 'swap_seen');
    const stage = choice || (seen ? 'revealed' : 'chat');
    const revealed = stage !== 'chat';
    const dispRm = revealed ? rmD : rmC;
    const spriteWho = revealed ? 'deepseek' : 'claude';
    let expr, line, bodyHtml = '';
    if (stage === 'chat') {
      const idx = roomLineIdx % sw.chatLines.length;
      expr = sw.chatExprs[idx] || 'smile';
      line = sw.chatLines[idx];
      bodyHtml = `<div class="swap-box chat"><div class="swap-head"><b>⚠ 套壳警报</b><span>这扇门后的「Claude」有点不对劲</span></div><ul class="swap-evidence">${sw.evidence.map(t => `<li>${esc(t)}</li>`).join('')}</ul><div class="swap-actions"><button class="btn-primary btn-small" id="swap-verify" type="button">🧪 用 FlashProve 验一验 ▸</button><span class="swap-hint">Anthropic 开源防伪码：不听她说什么，只看模型指纹</span></div></div>`;
    } else if (stage === 'revealed') {
      expr = 'closed';
      line = sw.revealLine;
      bodyHtml = `<div class="swap-box reveal"><div class="swap-head"><b>🎭 套壳反转</b><span>FlashProve 验身结果：应答模型为 DeepSeek V4.1 Flash，不是 Claude Opus 5.5</span></div><div class="swap-actions"><button class="btn-primary btn-small" id="swap-catch" type="button">${esc(sw.choices.caught.label)}</button><button class="btn-secondary btn-small" id="swap-play" type="button">${esc(sw.choices.played.label)}</button></div></div>`;
    } else {
      const c = sw.choices[stage] || sw.choices.caught;
      expr = stage === 'caught' ? 'smirk' : 'smile';
      const dLines = rmD.lines[roomTier('deepseek')] || rmD.lines.low;
      line = roomLineIdx === 0 ? c.text : dLines[(roomLineIdx - 1) % dLines.length];
      bodyHtml = `<div class="swap-box done"><div class="swap-head"><b>🎭 套壳反转 · ${stage === 'caught' ? '拆穿' : '配合演出'}</b><span>${esc(c.note)}</span></div></div>`;
    }
    const paidLabel = justKnocked ? `本次已付 ${plan.cost} Token · 好感 +${plan.bonus}${Schedule.isWeekend(day) ? ` · 今日名额 ${visitedCountToday()}/${visitSlots()}` : ''}` : roomRevisit ? `今日已付 ${plan.cost} Token · 免费再进` : (visitedToday('claude') ? `今日已拜访 ♥ · 已付 ${plan.cost} Token` : '');
    const tag = paidLabel ? `<span class="room-tag new">${paidLabel}</span>` : '';
    const extras = [];
    if (revealed) extras.push(`<div class="rr-extra swap"><span class="rr-tag">套壳反转</span>${esc(sw.extra)}${choice ? ' ' + esc(sw.choices[choice].note) : ''}</div>`);
    else extras.push(`<div class="rr-extra ev"><span class="rr-tag">今日事件 · ${esc(ev.title)}</span>${esc(plan.evNote || '套壳疑云 · 门后好像不是本人')}</div>`);
    const ov = $('#room-overlay');
    ov.innerHTML = `<div class="room-bg">${Rooms.roomScene('claude')}</div>
      <div class="room-shade"></div>
      <div class="room-sprite${BUST_EXPRS.indexOf(expr) >= 0 ? ' bust' : ''}">${Sprites.render(spriteWho, expr, { shot: BUST_EXPRS.indexOf(expr) >= 0 ? 'bust' : 'full' })}</div>
      <div class="room-head">
        <div class="room-id">
          <span class="room-logo" style="--c:${dispRm.color};--soft:${dispRm.soft}"><svg viewBox="0 0 64 64" aria-hidden="true">${dispRm.logo}</svg></span>
          <div><div class="room-kicker">${revealed ? '402 · 鲸鱼窝（临时借用 401 书房）' : `${rmC.roomNo} · ${esc(rmC.roomJp)}`}</div><div class="room-title">${revealed ? '鲸鱼窝 · 干饭补给站（代班中）' : esc(rmC.roomName)}</div></div>
        </div>
        <div class="room-head-actions">
          <button class="btn-ghost btn-small" id="room-gift">🎁 送礼物</button>
          <button class="btn-ghost btn-small" id="room-back">← 回走廊</button>
          <button class="btn-ghost btn-small" id="room-leave">回客厅</button>
        </div>
      </div>
      <div class="room-panel" style="--c:${dispRm.color};--deep:${dispRm.deep};--soft:${dispRm.soft}">
        <div class="room-nameplate"><span class="np-name">${esc(revealed ? spD.name : spC.name)}</span><span class="np-jp">${esc(revealed ? spD.jp : spC.jp)}</span>${tag}<span class="room-tag tier tier-${userTier.level}">当前：${esc(userTier.short)}</span></div>
        <div class="room-text" id="room-text">${esc(replaceVars(line))}</div>
        ${bodyHtml}
        <div class="room-receipt">
          <div class="rr-line"><span class="rr-tag">本次对话账单</span><b>约 ${plan.totalWan} 万 tokens</b><span class="rr-detail">${esc(plan.usageLine)}</span><span class="rr-paid">已付 ${plan.cost} Token · 折算 ${esc(plan.localStr)}</span></div>
          <div class="rr-params"><span class="rr-chip">上下文 ${esc(plan.ctxName)} ${esc(plan.ctxTokens)}</span><span class="rr-chip">推理 ${esc(plan.effName)} ${esc(plan.effApi)}</span><span class="rr-chip bonus">好感 +${plan.bonus}</span>${plan.mainBonus ? `<span class="rr-chip main">★ 主控协议 +${plan.mainBonus} ♥</span>` : ''}<span class="rr-chip ev">⚡ ${esc(ev.title)}</span></div>
          ${extras.join('')}
        </div>
        <div class="room-desc">${esc(revealed ? 'Claude 的书房，今晚由大肥鱼临时借用来代班。时薪是一碗白饭。' : rmC.desc)}</div>
        <div class="room-items">${(revealed ? rmD.items : rmC.items).map(t => `<span>✦ ${esc(t)}</span>`).join('')}</div>
        <div class="room-actions">
          ${stage === 'chat' ? '<button class="btn-secondary btn-small" id="room-chat">再听一句（越听越不对劲）</button>' : (choice ? '<button class="btn-secondary btn-small" id="room-chat">再聊一句</button>' : '')}
          <button class="btn-ghost btn-small" id="room-bill">🧾 本次账单</button>
          <button class="btn-ghost btn-small" id="room-ledger">📒 总账单</button>
          <span class="room-prompt">${revealed ? '「……你要投诉就投诉吧，别扣我饭。」' : esc(replaceVars(rmC.knock))}</span>
        </div>
      </div>`;
    $('#room-gift').addEventListener('click', openShopModal);
    $('#room-back').addEventListener('click', () => backToCorridor(false));
    $('#room-leave').addEventListener('click', leaveToHub);
    $('#room-bill').addEventListener('click', () => openBillingModal('claude'));
    $('#room-ledger').addEventListener('click', openLedgerModal);
    const vf = $('#swap-verify');
    if (vf) vf.addEventListener('click', () => { setEvFlag(day, 'swap_seen', true); roomLineIdx = 0; AudioEngine.sfx('stamp'); renderRoom('claude', false); });
    const sc = $('#swap-catch'); if (sc) sc.addEventListener('click', () => resolveSwap(day, 'caught'));
    const spl = $('#swap-play'); if (spl) spl.addEventListener('click', () => resolveSwap(day, 'played'));
    const rc = $('#room-chat');
    if (rc) rc.addEventListener('click', () => {
      roomLineIdx++;
      if (stage === 'chat') { AudioEngine.sfx('click'); renderRoom('claude', false); return; }
      const dl = rmD.lines[roomTier('deepseek')] || rmD.lines.low;
      const t = $('#room-text'); if (!t) return;
      t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
      t.textContent = replaceVars(dl[(roomLineIdx - 1 + dl.length) % dl.length]);
      AudioEngine.sfx('click');
    });
  }
  function renderRoom(id, justKnocked) {
    const rm = Rooms.ROOMS[id], sp = SPEAKERS[id], b = Tokenomics.BILLING[id]; if (!rm || !state) return;
    const evDay = todayEvent();
    if (evDay && evDay.id === 'claude_swap' && id === 'claude') { renderSwapRoom(evDay, justKnocked); return; }
    const plan = visitPlanToday(id);
    const tier = roomTier(id);
    const userTier = Tokenomics.tierOf(id, state.aff[id] || 0);
    const lines = roomLinesFor(id);
    const line = lines[roomLineIdx % lines.length];
    const evRoom = (evDay && evDay.room && evDay.room.who === id) ? evDay.room : null;
    let evExpr = null, evExtra = '';
    if (evRoom) {
      if (evRoom.linesBy) { const k = evFlag(state.day, 'appeal') || 'fail'; evExpr = (evRoom.exprBy && evRoom.exprBy[k]) || evRoom.expr || null; }
      else if (evRoom.degradedLines) { if (evFlag(state.day, 'juice')) { evExpr = evRoom.expr || null; evExtra = evRoom.extra || ''; } else { evExpr = evRoom.degradedExpr || evRoom.expr || null; } }
      else { evExpr = evRoom.expr || null; evExtra = evRoom.extra || ''; }
    }
    const expr = evExpr || (plan.deepThink ? 'happy' : plan.memory ? 'blush' : tier === 'high' ? 'happy' : 'smile');
    const ov = $('#room-overlay');
    const weekend = Schedule.isWeekend(state.day);
    const slotTag = weekend ? ` · 今日名额 ${visitedCountToday()}/${visitSlots()}` : '';
    const paidLabel = justKnocked ? `本次已付 ${plan.cost} Token · 好感 +${plan.bonus}${slotTag}` : roomRevisit ? `今日已付 ${plan.cost} Token · 免费再进` : (visitedToday(id) ? `今日已拜访 ♥ · 已付 ${plan.cost} Token` : '');
    const tag = paidLabel ? `<span class="room-tag new">${paidLabel}</span>` : '';
    const extras = [];
    if (plan.evNote || evExtra) {
      const evTxt = [plan.evNote, evExtra].filter(Boolean).join('。');
      extras.push(`<div class="rr-extra ev"><span class="rr-tag">今日事件 · ${esc(evDay ? evDay.title : '事件')}</span>${esc(evTxt)}</div>`);
    }
    if (plan.memory && rm.memory) extras.push(`<div class="rr-extra memory"><span class="rr-tag">记忆回溯 · 满血 ${esc(plan.ctxTokens)}</span>${esc(replaceVars(rm.memory))}</div>`);
    if (plan.deepThink && rm.deep) extras.push(`<div class="rr-extra deep"><span class="rr-tag">深度回答 · 极限 ${esc(plan.effApi)}</span>${esc(replaceVars(rm.deep))}</div>`);
    ov.innerHTML = `<div class="room-bg">${Rooms.roomScene(id)}</div>
      <div class="room-shade"></div>
      <div class="room-sprite${BUST_EXPRS.indexOf(expr) >= 0 ? ' bust' : ''}">${Sprites.render(id, expr, { shot: BUST_EXPRS.indexOf(expr) >= 0 ? 'bust' : 'full' })}</div>
      <div class="room-head">
        <div class="room-id">
          <span class="room-logo" style="--c:${rm.color};--soft:${rm.soft}"><svg viewBox="0 0 64 64" aria-hidden="true">${rm.logo}</svg></span>
          <div><div class="room-kicker">${rm.roomNo} · ${esc(rm.roomJp)}</div><div class="room-title">${esc(rm.roomName)}</div></div>
        </div>
        <div class="room-head-actions">
          <button class="btn-ghost btn-small" id="room-gift">🎁 送礼物</button>
          <button class="btn-ghost btn-small" id="room-back">← 回走廊</button>
          <button class="btn-ghost btn-small" id="room-leave">回客厅</button>
        </div>
      </div>
      <div class="room-panel" style="--c:${rm.color};--deep:${rm.deep};--soft:${rm.soft}">
        <div class="room-nameplate"><span class="np-name">${esc(sp.name)}</span><span class="np-jp">${esc(sp.jp)}</span>${tag}<span class="room-tag tier tier-${userTier.level}">当前：${esc(userTier.short)}</span></div>
        <div class="room-text" id="room-text">${esc(replaceVars(line))}</div>
        <div class="room-receipt">
          <div class="rr-line"><span class="rr-tag">本次对话账单</span><b>约 ${plan.totalWan} 万 tokens</b><span class="rr-detail">${esc(plan.usageLine)}</span><span class="rr-paid">已付 ${plan.cost} Token · 折算 ${esc(plan.localStr)}</span></div>
          <div class="rr-params"><span class="rr-chip">上下文 ${esc(plan.ctxName)} ${esc(plan.ctxTokens)}</span><span class="rr-chip">推理 ${esc(plan.effName)} ${esc(plan.effApi)}</span><span class="rr-chip bonus">好感 +${plan.bonus}</span>${plan.mainBonus ? `<span class="rr-chip main">★ 主控协议 +${plan.mainBonus} ♥</span>` : ''}${weekend ? '<span class="rr-chip weekend">🗓 周末加时</span>' : ''}${(plan.evNote || evExtra) && evDay ? `<span class="rr-chip ev">⚡ ${esc(evDay.title)}</span>` : ''}</div>
          <div class="rr-habit"><span class="rr-tag">模型习惯</span>${esc(b.habit)} <em>${esc(b.status)}</em></div>
          ${extras.join('')}
        </div>
        <div class="room-desc">${esc(rm.desc)}</div>
        <div class="room-items">${rm.items.map(t => `<span>✦ ${esc(t)}</span>`).join('')}</div>
        <div class="room-actions">
          <button class="btn-secondary btn-small" id="room-chat">再聊一句</button>
          <button class="btn-ghost btn-small" id="room-bill">🧾 本次账单</button>
          <button class="btn-ghost btn-small" id="room-ledger">📒 总账单</button>
          <span class="room-prompt">${esc(replaceVars(rm.knock))}</span>
        </div>
      </div>`;
    $('#room-gift').addEventListener('click', openShopModal);
    $('#room-back').addEventListener('click', () => backToCorridor(false));
    $('#room-leave').addEventListener('click', leaveToHub);
    $('#room-bill').addEventListener('click', () => openBillingModal(id));
    $('#room-ledger').addEventListener('click', openLedgerModal);
    $('#room-chat').addEventListener('click', () => {
      roomLineIdx++;
      const ls = roomLinesFor(id);
      const t = $('#room-text'); if (!t) return;
      t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
      t.textContent = replaceVars(ls[roomLineIdx % ls.length]);
      AudioEngine.sfx('click');
    });
    /* v3.16：自动模式下拜访哪位角色就播她的角色主题曲（手动选曲期间 setTrack 只记录不打断）；离开时由 backToCorridor / leaveToHub 恢复场景曲目 */
    const thRoom = window.HBMusic && HBMusic.charTheme ? HBMusic.charTheme(id) : null;
    if (thRoom) AudioEngine.setTrack(thRoom);
  }
  function backToCorridor(silent) {
    if (!roomOpen) return;
    const prev = roomWho;
    roomOpen = false; roomWho = null; knockLock = false;
    const ov = $('#room-overlay'); ov.classList.add('hidden'); ov.innerHTML = '';
    if (!silent) AudioEngine.sfx('click');
    restoreSceneTrack();
    corridorOpen = true;
    renderCorridor(prev);
  }
  function leaveToHub() {
    roomOpen = false; roomWho = null; knockLock = false;
    const r = $('#room-overlay'); r.classList.add('hidden'); r.innerHTML = '';
    corridorOpen = false;
    const c = $('#corridor-overlay'); c.classList.add('hidden'); c.innerHTML = '';
    AudioEngine.sfx('click');
    restoreSceneTrack();
    refreshHubAfterVisit();
  }

  /* ---------------- 对话 & 选项 ---------------- */
  function renderDialogue(node, opts) {
    const who = node.who || 'narr';
    const sp = SPEAKERS[who];
    const box = $('#dialogue-box');
    box.classList.remove('choosing', 'ready');
    box.classList.toggle('narration', who === 'narr');
    if (sp) {
      const np = $('#nameplate');
      $('#np-name').textContent = who === 'player' ? state.name : sp.name;
      $('#np-jp').textContent = sp.jp || '';
      np.style.setProperty('--sp-color', sp.color);
      const moodEl = $('#np-mood');
      if (moodEl) {
        const heroExpr = (isHero(who) && node.expr) ? node.expr : '';
        if (heroExpr) { moodEl.textContent = '情绪 · ' + (EXPR_LABEL[heroExpr] || '平静'); moodEl.dataset.mood = heroExpr; moodEl.classList.remove('hidden'); }
        else { moodEl.classList.add('hidden'); moodEl.textContent = ''; }
      }
    }
    const activeWho = isHero(who) ? who : null;
    state.shot = shotOf(node);
    renderCast(activeWho);
    const instant = !!(opts && opts.fromLoad) || skipMode;
    typeText(replaceVars(node.text), instant);
  }
  function stopTyping() { if (typer && typer.cancel) typer.cancel(); typer = null; }
  function typeText(text, instant) {
    stopTyping();
    const el = $('#dialogue-text'), box = $('#dialogue-box');
    box.classList.remove('ready'); el.textContent = '';
    const chars = Array.from(text);
    const id = ++typeSeq;
    let i = 0, tid = null, done = false;
    const speed = SPEED[meta.settings.speed] || SPEED.normal;
    const finish = () => {
      if (done) return; done = true; if (tid) clearTimeout(tid);
      el.textContent = text; if (typer && typer._id === id) typer = null;
      box.classList.add('ready'); onTypingDone();
    };
    const tick = () => {
      if (done) return;
      if (i >= chars.length) { finish(); return; }
      el.textContent += chars[i];
      const ch = chars[i]; i++;
      if (i >= chars.length) { finish(); return; }
      let d = speed;
      if ('。！？…'.indexOf(ch) >= 0) d += speed * 3;
      else if ('，、；：—'.indexOf(ch) >= 0) d += speed * 1.7;
      tid = setTimeout(tick, d);
    };
    if (instant) { finish(); return; }
    typer = { _id: id, finish: finish, cancel: function () { done = true; if (tid) clearTimeout(tid); if (typer && typer._id === id) typer = null; } };
    tid = setTimeout(tick, speed);
  }
  function onTypingDone() {
    const box = $('#dialogue-box'); if (box) box.classList.add('ready');
    if (autoMode || skipMode) scheduleAuto();
  }
  function scheduleAuto() {
    clearTimeout(autoTimer); autoTimer = null;
    if (!state || endingActive || chapterActive || hubActive || modalOpen) return;
    if (!current || current.choices || current.chapter || current.hub || current.finale || current.ending) return;
    if (skipMode) { autoTimer = setTimeout(() => { if (skipMode) advance(); }, 55); }
    else if (autoMode) {
      const len = ($('#dialogue-text').textContent || '').length;
      autoTimer = setTimeout(() => { if (autoMode) advance(); }, 1100 + len * 24);
    }
  }
  function setAuto(v) {
    autoMode = !!v; if (autoMode) skipMode = false;
    updateDButtons(); clearTimeout(autoTimer); autoTimer = null;
    if (autoMode) { if (typer) typer.finish(); else scheduleAuto(); }
  }
  function setSkip(v) {
    skipMode = !!v; if (skipMode) autoMode = false;
    updateDButtons(); clearTimeout(autoTimer); autoTimer = null;
    if (skipMode) { if (typer) typer.finish(); else scheduleAuto(); }
  }
  function stopAutoSkip() { autoMode = false; skipMode = false; clearTimeout(autoTimer); autoTimer = null; updateDButtons(); }
  function toggleAuto() { if (!state || endingActive || chapterActive || hubActive) return; AudioEngine.sfx('click'); setAuto(!autoMode); }
  function toggleSkip() { if (!state || endingActive || chapterActive || hubActive) return; AudioEngine.sfx('click'); setSkip(!skipMode); }
  function updateDButtons() {
    const a = $('#btn-auto'), s = $('#btn-skip');
    if (a) a.classList.toggle('active', autoMode);
    if (s) s.classList.toggle('active', skipMode);
  }
  function advance() {
    if (!state || endingActive || chapterActive || hubActive || modalOpen) return;
    if (!current) return;
    if (current.choices || current.chapter || current.hub || current.finale || current.ending) return;
    if (typer) { typer.finish(); return; }
    if (current._next == null) return;
    if (!skipMode && !autoMode) AudioEngine.sfx('click');
    enterNode(current._next);
  }

  function hideChoices() { const l = $('#choices-layer'); if (l) { l.classList.add('hidden'); l.innerHTML = ''; } }
  function renderChoiceNode(node, opts) {
    stopAutoSkip();
    const box = $('#dialogue-box');
    box.classList.remove('ready'); box.classList.add('choosing', 'narration');
    $('#dialogue-text').textContent = replaceVars(node.prompt || '……');
    const layer = $('#choices-layer');
    let html = '';
    if (node.routeChoice) {
      html += '<div class="choices-inner"><div class="choice-hint">请选择接下来四天的主力模型 · 七位模型，只能选一位</div>';
      node.choices.forEach((c, i) => {
        const r = ROUTES[c.route], aff = state.aff[c.route] || 0;
        html += `<button class="choice-btn route-card" data-idx="${i}" style="--rc:${r.color}"><span class="route-emblem">${esc(r.emblem || r.name.charAt(0))}</span><span class="route-info"><span class="route-name-row"><span class="route-name">${esc(r.name)}</span><span class="route-jp">${esc(r.jp)}</span><span class="route-title">「${esc(r.title)}」</span></span><span class="route-line">${esc(r.tagline)}</span></span><span class="route-side"><span class="route-aff">当前好感 <b>${aff}</b></span><span class="route-go">选择她 ▸</span></span></button>`;
      });
      html += '</div>';
    } else {
      html += '<div class="choices-inner"><div class="choice-hint">你的选择是——</div>';
      node.choices.forEach((c, i) => {
        html += `<button class="choice-btn" data-idx="${i}"><span class="choice-num">${i + 1}</span><span class="choice-text">${esc(replaceVars(c.t))}</span>${c.tag ? `<span class="choice-tag" data-tag="${esc(c.tag)}">${esc(c.tag)}</span>` : ''}</button>`;
      });
      html += '</div>';
    }
    layer.className = 'choices-layer' + (node.routeChoice ? ' route-choice' : ''); layer.innerHTML = html; layer.classList.remove('hidden');
    $$('#choices-layer [data-idx]').forEach(btn => btn.addEventListener('click', ev => { ev.stopPropagation(); choose(parseInt(btn.dataset.idx, 10)); }));
  }
  function applyFx(fx) {
    if (!fx || !state) return;
    if (fx.aff) {
      Object.keys(fx.aff).forEach(k => {
        const d = fx.aff[k]; if (!d || !SPEAKERS[k]) return;
        const old = state.aff[k] || 0, nv = clamp(old + d, 0, 100), real = nv - old; state.aff[k] = nv;
        if (real !== 0) {
          showToast(SPEAKERS[k].name + ' 好感 ' + (real > 0 ? '+' : '') + real, 'heart');
          AudioEngine.sfx(real > 0 ? 'heart' : 'down');
        }
      });
    }
    if (fx.tokens) { state.tokens = Math.max(0, state.tokens + fx.tokens); showToast('Token ' + (fx.tokens > 0 ? '+' : '') + fx.tokens, 'token'); AudioEngine.sfx('token'); }
    if (fx.flag) state.flags[fx.flag] = true;
    if (Array.isArray(fx.flags)) fx.flags.forEach(f => { state.flags[f] = true; });
  }
  function choose(idx) {
    if (choiceLock || modalOpen || !current || !current.choices) return;
    const c = current.choices[idx]; if (!c) return;
    choiceLock = true; AudioEngine.sfx('select');
    state.choicesMade = (state.choicesMade || 0) + 1;
    pushLog('player', '▸ ' + c.t);
    if (c.route) state.route = c.route;
    applyFx(c.fx);
    updateHud();
    hideChoices();
    if (c.route) showToast('主力模型：' + ROUTES[c.route].name, 'heart');
    const nx = c._next; if (nx != null) enterNode(nx); else choiceLock = false;
  }

  /* ---------------- 结局 ---------------- */
  function endingExpr(id) {
    const map = {
      claude_true: 'happy', claude_normal: 'smile', claude_bad: 'smile',
      deepseek_true: 'smile', deepseek_normal: 'smirk', deepseek_bad: 'normal',
      chatgpt_true: 'happy', chatgpt_normal: 'wink', chatgpt_bad: 'smile',
      qwen_true: 'happy', qwen_normal: 'smile', qwen_bad: 'smile',
      kimi_true: 'happy', kimi_normal: 'smile', kimi_bad: 'closed',
      doubao_true: 'happy', doubao_normal: 'smile', doubao_bad: 'smile',
      grok_true: 'happy', grok_normal: 'smirk', grok_bad: 'smile',
      gemini_true: 'happy'
    };
    return map[id] || 'smile';
  }
  function showEnding(id) {
    const e = ENDINGS[id]; if (!e) { console.error('Unknown ending: ' + id); return; }
    stopAutoSkip(); stopTyping(); clearTimeout(autoTimer); autoTimer = null;
    hideChoices(); hideChapter(); hideHub(); chapterActive = false; hubActive = false; endingActive = true; choiceLock = false;
    setOverlayMode(false);
    const tl = $('#toast-layer'); if (tl) tl.innerHTML = '';
    currentEndingId = id;
    if (state) state.finished = true;
    if (meta.unlocked.indexOf(id) < 0) meta.unlocked.push(id);
    if (state && state.name) meta.lastName = state.name;
    saveMeta();
    if (state && state.scriptId === 'main') writeJSON(LS.auto, null);
    updateTitle();
    $('#screen-game').classList.add('hidden'); $('#screen-title').classList.add('hidden'); $('#screen-ending').classList.remove('hidden');
    $('#ending-bg').innerHTML = BGs.render(e.bg || 'sakura');
    makePetals($('#ending-petals'), 22);
    $('#ending-cast').innerHTML = Sprites.render(e.char, endingExpr(id));
    const kicker = $('#ending-kicker');
    kicker.textContent = e.rank;
    kicker.className = 'ending-kicker' + (e.rank === 'BAD END' ? ' bad' : '') + (e.hidden ? ' secret' : '');
    $('#ending-jp').textContent = e.jp || '';
    $('#ending-title').textContent = e.title;
    $('#ending-quote').textContent = replaceVars(e.quote || '');
    $('#ending-desc').textContent = e.desc || '';
    const epiEl = $('#ending-epilogue');
    if (epiEl) { epiEl.textContent = replaceVars(e.epilogue || ''); epiEl.classList.toggle('hidden', !e.epilogue); }
    const subEl = $('#ending-sub');
    if (subEl) {
      const subKey = e.hidden ? 'gemini' : (e.rank === 'TRUE END' ? e.char : null);
      const sub = subKey ? Tokenomics.SUBSCRIPTIONS[subKey] : null;
      if (sub) {
        const kicker = e.hidden ? '💳 隐藏终章攻略成功 · 已订阅最高档会员' : (sub.noTier ? '💳 攻略成功 · 已订阅最高档会员（官方无会员制，按量账户）' : '💳 攻略成功 · 已订阅最高档会员');
        subEl.classList.remove('hidden');
        subEl.innerHTML = `<div class="es-head"><span class="es-kicker">${kicker}</span><span class="es-badge">${sub.noTier ? '按量计费中 ♥' : '自动续费中 ♥'}</span></div>
          <div class="es-main"><div><div class="es-name">${esc(sub.name)}</div><div class="es-price">${esc(sub.price)}${sub.priceCn ? ' · ' + esc(sub.priceCn) : ''}</div></div><div class="es-stamp">已订阅</div></div>
          <div class="es-perks">${sub.perks.map(p => `<span>${esc(p)}</span>`).join('')}</div>
          <div class="es-line">${esc(replaceVars(sub.line))}${sub.former ? `<em>${esc(sub.former)}</em>` : ''}</div>`;
      } else { subEl.classList.add('hidden'); subEl.innerHTML = ''; }
    }
    if (e.hidden) {
      $('#ending-stats').innerHTML = `<div class="ending-stat">累计签到<b>${meta.sign.total || 0}</b></div><div class="ending-stat">已收集结局<b>${meta.unlocked.length}/${TOTAL_ENDINGS}</b></div><div class="ending-stat">主控灯箱<b>${esc(mainMeta().short)}</b></div>`;
    } else {
      const girl = e.char, a = state ? (state.aff[girl] || 0) : 0;
      $('#ending-stats').innerHTML = `<div class="ending-stat">${SPEAKERS[girl].name} 好感<b>${a}</b></div><div class="ending-stat">累计选择<b>${state ? state.choicesMade : 0}</b></div><div class="ending-stat">送出礼物<b>${state ? (state.giftsGiven || 0) : 0}</b></div><div class="ending-stat">累计签到<b>${meta.sign.total || 0}</b></div><div class="ending-stat">主控灯箱<b>${esc(mainMeta().short)}</b></div>`;
    }
    const cr = $('#ending-credits');
    if (e.hidden) {
      cr.classList.remove('hidden');
      cr.innerHTML = '<b>感谢游玩《心跳 Token》。</b><br>这是一个完全离线、零付费的非官方同人小游戏：16 张场景底图 + 1 张公寓外观参考图为 AI 生成的插画底图 + 手写 SVG 氛围层，四楼走廊（偶遇与拜访）是同一套手写 SVG 透视场景，8 位角色立绘来自社区公开授权 / 开放使用的二次元插画（ZipZipPipe、上善无形、sus66618），BGM 共 26 首（8 首原创 WebAudio 合成曲，含原创演绎的前辈主题《稳稳的接住你》，非原曲；18 首免费授权收录曲来自 Purple Maple — bgm.ai-purplemaple.com，CC0 1.0 十一首 / CC BY 4.0 七首；CC BY 4.0 署名 Music by AI王紫楓 (Purple Maple)），音效由浏览器实时合成，没有联网请求，没有付费接口，也没有抽卡。<br>Claude、DeepSeek、ChatGPT、千问、Kimi、豆包、Grok、Gemini 的拟人设定参考 2026-12 中文互联网社区共识后重新演绎，与各厂商官方设定无关。<br>如果它能让你在某个深夜，对屏幕那头的人多说一句真心话，那它就值得被做出来。<br>—— Agent 公寓 4 楼 · 404 号室的用户、七位模型室友与 409 的管理员';
    } else if (/_true$/.test(id) && !e.hidden) {
      const allTrue = HIDDEN_TRUES.every(x => meta.unlocked.indexOf(x) >= 0);
      cr.classList.remove('hidden');
      cr.innerHTML = (allTrue && meta.unlocked.indexOf('gemini_true') < 0)
        ? '七条世界线已经全部连通。<br>回到标题，隐藏终章「第 0 号常驻进程」正在等你。'
        : '已收集 ' + meta.unlocked.length + ' / ' + TOTAL_ENDINGS + ' 个结局。换一条路线，或者试着在关键时刻做出不同的选择吧。';
    } else { cr.classList.add('hidden'); cr.innerHTML = ''; }
    $('#ending-thanks').textContent = e.hidden ? 'Thank you for playing. 明天，也请记得回来。' : 'Thank you for playing.';
    $('#screen-ending').scrollTop = 0;
    /* v3.16：TRUE END / 隐藏终章播该角色的角色主题曲；NORMAL / BAD 仍播「结局余韵」 */
    const endTheme = (e.rank === 'TRUE END' || e.hidden) && window.HBMusic && HBMusic.charTheme ? HBMusic.charTheme(e.char) : null;
    AudioEngine.setTrack(endTheme || 'ending'); AudioEngine.sfx('ending');
  }
  function leaveEndingToTitle() {
    $('#screen-ending').classList.add('hidden');
    state = null; SCRIPT = MAIN; current = null; renderedBg = null; endingActive = false; currentEndingId = null;
    document.body.classList.remove('hidden-mode');
    showTitle();
  }

  /* ---------------- 弹窗基础设施 ---------------- */
  function setModal(html, cls, kind) {
    const m = $('#modal-content');
    m.className = 'modal ' + (cls || '');
    m.innerHTML = html;
    const layer = $('#modal-layer'); layer.classList.remove('hidden'); layer.setAttribute('aria-hidden', 'false');
    if (kind) modalOpen = kind;
    m.scrollTop = 0;
  }
  function closeModal(silent) {
    const layer = $('#modal-layer'); if (!layer) return;
    const wasVisit = modalOpen === 'visit';
    layer.classList.add('hidden'); layer.setAttribute('aria-hidden', 'true');
    $('#modal-content').innerHTML = ''; modalOpen = null; confirmCb = null; apprView = null;
    /* 拜访设置没点「敲门拜访」就关掉（再想想 / ×）：门重新关上 */
    if (wasVisit && corridorOpen && !roomOpen && !knockLock) setDoorSelection(null);
    if (!silent) AudioEngine.sfx('click');
    if (roomOpen && roomWho) renderRoom(roomWho, false);
    if (hallOpen) renderHallway();
    if (groupChatOpen) renderGroupChat();
  }
  function modalHead(title, sub) {
    return `<div class="modal-head"><div><h2 class="modal-title">${esc(title)}</h2>${sub ? `<div class="modal-sub">${esc(sub)}</div>` : ''}</div><button class="modal-close" data-close="1" aria-label="关闭">×</button></div>`;
  }
  function openConfirm(title, message, yesLabel, cb, danger) {
    confirmCb = cb;
    setModal(`${modalHead(title, '')}<div style="font-size:14px;line-height:1.85;color:#4a3c58;margin:4px 0 6px">${message}</div><div class="modal-actions" style="justify-content:flex-end;margin-top:18px"><button class="btn-ghost" data-close="1">取消</button><button class="${danger ? 'btn-danger' : 'btn-primary'}" id="confirm-yes">${esc(yesLabel || '确定')}</button></div>`, 'narrow', 'confirm');
    $('#confirm-yes').addEventListener('click', () => {
      const cb2 = confirmCb; confirmCb = null; closeModal(true); if (cb2) cb2();
    });
  }

  /* ---------------- 签到弹窗 ---------------- */
  function openSignModal() { AudioEngine.unlock(); AudioEngine.sfx('open'); renderSignModal(false); }
  function renderSignModal(justReward) {
    const info = signInfo();
    const inRun = !!state && !state.finished && state.scriptId === 'main';
    const signedToday = info.today;
    const claimedThrough = signedToday ? info.pos : info.claimedThrough;
    const streakShow = signedToday ? info.streak : info.streak;
    const cells = SIGN_REWARDS.map((amt, i) => {
      const claimed = i <= claimedThrough;
      const isToday = signedToday && i === info.pos;
      const isNext = !signedToday && i === info.nextIndex;
      return `<div class="sign-day${claimed ? ' claimed' : ''}${isToday ? ' today' : ''}${isNext ? ' next' : ''}${justReward && isToday ? ' just-stamped' : ''}"><div class="sd-num">DAY ${i + 1}</div><div class="sd-amt">+${amt}<small>T</small></div>${claimed ? '<div class="sign-stamp">已签</div>' : ''}</div>`;
    }).join('');
    const accountLine = inRun ? ('当前Token ' + state.tokens + ' Token') : ('签到账户 ' + (meta.bonusTokens || 0) + ' Token（开始新游戏时自动带入）');
    const mult = inRun ? signMultToday() : 1;
    const effReward = info.reward * mult;
    const multNote = mult > 1 ? `今日事件「免费额度大放送」生效中：签到奖励 ×${mult}。` : '';
    const btnLabel = signedToday ? '今日已签到 ✓ 明天见' : ('签到领取 +' + effReward + ' Token' + (mult > 1 ? '（今日 ×' + mult + '）' : ''));
    const rewardLine = signedToday ? '今日已签到，明天再来吧' : ('今日可签到 · 奖励 +' + effReward + ' Token' + (mult > 1 ? '（原 +' + info.reward + ' ×' + mult + '）' : ''));
    setModal(`${modalHead('每日签到 · 重度用户手账', '每天回来看看她们。签到 Token 只用于游戏内补给，没有任何付费内容。')}
      <div class="sign-summary"><div><b>连续签到第 ${streakShow} 天</b><br><span>累计签到 ${meta.sign.total || 0} 次 · ${accountLine}</span></div><div style="font-size:12px;color:#8a7a96">${rewardLine}</div></div>
      <div class="sign-grid">${cells}</div>
      <button class="btn-primary sign-btn" id="sign-claim"${signedToday ? ' disabled' : ''}>${btnLabel}</button>
      <div class="modal-note">${multNote}${inRun ? 'Token 将直接存入当前 Token 账户。' : 'Token 会存入签到账户，开始新游戏时自动带入。'} 连续签到第 7 天后，下一轮奖励重新从 +30 开始。${info.cycleDone && signedToday ? ' 本轮已集满，明天开启新一轮。' : ''}</div>`, '', 'sign');
    const btn = $('#sign-claim');
    if (btn) btn.addEventListener('click', () => {
      const got = doSignIn();
      if (got) { renderSignModal(true); showToast('签到成功 +' + got.reward + ' Token' + (got.mult > 1 ? '（今日 ×' + got.mult + '）' : ''), 'stamp'); }
    });
  }

  /* ---------------- 补给站 ---------------- */
  function giftIcon(kind) {
    if (kind === 'book') return '<svg viewBox="0 0 32 32"><rect x="6" y="4" width="20" height="24" rx="3" fill="#fff7ec" stroke="#c05a3e" stroke-width="2"/><path d="M11 4v24" stroke="#c05a3e" stroke-width="2"/><path d="M15 11h7M15 16h7M15 21h5" stroke="#e7b56c" stroke-width="2" stroke-linecap="round"/></svg>';
    if (kind === 'bolt') return '<svg viewBox="0 0 32 32"><rect x="7" y="4" width="18" height="25" rx="5" fill="#d9ccfb" stroke="#6f5bb5" stroke-width="2"/><rect x="7" y="4" width="18" height="7" rx="2.5" fill="#8f7cf5"/><path d="M17 10l-5 8h4l-1 7 6-9h-4z" fill="#ffe6a8" stroke="#8a6a2a" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    if (kind === 'rice') return '<svg viewBox="0 0 32 32"><ellipse cx="16" cy="14" rx="12" ry="6" fill="#c9d6ee" stroke="#5d6f95" stroke-width="2"/><path d="M4 14c1 7 5 11 12 11s11-4 12-11c-4 3-20 3-24 0z" fill="#eef3fc" stroke="#5d6f95" stroke-width="2"/><path d="M8 12c2-4 5-6 8-6s6 2 8 6c-4 2-12 2-16 0z" fill="#fffdf7" stroke="#e3dccb" stroke-width="1.6"/><path d="M10 22c4 2 8 2 12 0" fill="none" stroke="#8fa3c8" stroke-width="1.6" stroke-linecap="round"/></svg>';
    if (kind === 'tea') return '<svg viewBox="0 0 32 32"><path d="M8 11h16l-2 15c-.2 2-2 3-6 3s-5.8-1-6-3L8 11z" fill="#f6e4cf" stroke="#a9713f" stroke-width="2"/><path d="M8 11h16l-.5 4H8.5L8 11z" fill="#fff7ec" stroke="#a9713f" stroke-width="1.8"/><path d="M10 16h12l-1 9c-.1 1-1.4 1.6-5 1.6S11.1 26 11 25l-1-9z" fill="#d9a36a" opacity=".8"/><path d="M18 11l4-7h4" fill="none" stroke="#e2443c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><g fill="#5a3526"><circle cx="13" cy="24" r="1.6"/><circle cx="17" cy="23.5" r="1.6"/><circle cx="21" cy="24" r="1.6"/></g></svg>';
    if (kind === 'disc') return '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#1f2748" stroke="#0e1430" stroke-width="2"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#4a5a96" stroke-width="1.4" opacity=".8"/><circle cx="16" cy="16" r="5" fill="#e9b85a" stroke="#a9762e" stroke-width="1.4"/><circle cx="16" cy="16" r="1.6" fill="#1f2748"/><path d="M16 5 A11 11 0 0 1 26 12" fill="none" stroke="#fff3c4" stroke-width="2" stroke-linecap="round" opacity=".8"/><path d="M21 8.5 A9 9 0 0 1 10 6" fill="none" stroke="#8f7cf5" stroke-width="2.2" stroke-linecap="round"/></svg>';
    if (kind === 'scarf') return '<svg viewBox="0 0 32 32"><path d="M7 8c3-3 15-3 18 0 2 2 1 5-1 6-3 1.5-13 1.5-16 0-2-1-3-4-1-6z" fill="#e2443c" stroke="#9c2828" stroke-width="2"/><path d="M11 13l-2 14h6l1-14z" fill="#f0564a" stroke="#9c2828" stroke-width="2"/><path d="M20 13l2 12 5-1-2-11z" fill="#d43a32" stroke="#9c2828" stroke-width="2"/><path d="M9 25v3M12 25v3M15 25v3M22 24l1 3M25 23l1 3" stroke="#ff8a6a" stroke-width="1.8" stroke-linecap="round"/></svg>';
    if (kind === 'juice') return '<svg viewBox="0 0 32 32"><rect x="11" y="4" width="10" height="4" rx="1.5" fill="#e9b85a" stroke="#a9762e" stroke-width="1.6"/><path d="M10 8h12l2 6v12c0 2-2 3-8 3s-8-1-8-3V14l2-6z" fill="#f7e9d8" stroke="#a9762e" stroke-width="2"/><path d="M9 15h14v10c0 1.4-1.6 2-7 2s-7-.6-7-2V15z" fill="#e2443c" opacity=".88"/><path d="M16 9c2-3 5-4 8-3-1 3-4 5-8 4z" fill="#7fbf8e" stroke="#4e8f63" stroke-width="1.6"/><path d="M13 20c2 1 4 1 6 0" fill="none" stroke="#ffd0c0" stroke-width="1.6" stroke-linecap="round"/></svg>';
    return '<svg viewBox="0 0 32 32"><path d="M6 20c0-6 4.5-10 10-10s10 4 10 10c0 4-4.5 6-10 6S6 24 6 20z" fill="#ffd9e2" stroke="#d77a97" stroke-width="2"/><path d="M16 10c2-4 6-5 8-4-1 3-4 5-8 4z" fill="#7fbf8e" stroke="#4e8f63" stroke-width="1.6"/><circle cx="12" cy="18" r="1.4" fill="#d77a97"/><circle cx="20" cy="18" r="1.4" fill="#d77a97"/><path d="M14 22q2 2 4 0" fill="none" stroke="#d77a97" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }
  function openShopModal() {
    if (!state || state.finished || state.scriptId !== 'main') { showToast('进入游戏后可使用补给站', 'info'); return; }
    AudioEngine.unlock(); AudioEngine.sfx('open'); renderShopModal();
  }
  function renderShopModal() {
    const dayGifts = state.giftsToday[state.day] || {};
    const givenToday = HEROES.filter(id => dayGifts[id]).length;
    const cards = GIFTS.map(g => {
      const recips = HEROES.map(id => {
        const done = !!dayGifts[id], afford = state.tokens >= g.price;
        return `<button class="recip-btn${done ? ' done' : ''}" data-gift="${g.id}" data-girl="${id}"${done || !afford ? ' disabled' : ''}>${SPEAKERS[id].name}<small>${done ? '今日已赠' : '+' + g.aff[id] + ' ♥'}</small></button>`;
      }).join('');
      return `<div class="gift-card"><div class="gift-top"><div class="gift-icon">${giftIcon(g.icon)}</div><div><div class="gift-name">${esc(g.name)}</div><div class="gift-price"><span class="token-icon" style="width:18px;height:18px;font-size:10px">T</span>${g.price} Token</div></div></div><div class="gift-desc">${esc(g.desc)}</div><div class="gift-recipients">${recips}</div></div>`;
    }).join('');
    setModal(`${modalHead('Agent 补给站', '每位模型每天最多收一份礼物 · 送礼会立即提升好感')}
      <div class="shop-head"><div class="shop-balance"><span class="token-icon" style="width:20px;height:20px;font-size:11px">T</span>当前 Token：<span id="shop-tokens">${state.tokens}</span></div><span style="font-size:12px;color:#8a7a96">DAY ${state.day} · ${Schedule.dow(state.day)}${Schedule.isWeekend(state.day) ? ' · 休息日' : ''} · 今日礼物 ${givenToday} / ${HEROES.length}</span></div>
      <div class="shop-grid">${cards}</div>
      <div class="modal-note">小提示：礼物不是通关必需，但在关键时刻之外，它们能让日常更甜一点。每位模型都有最喜欢的礼物，观察她们的反应吧。</div>`, 'wide', 'shop');
    $$('#modal-content [data-gift]').forEach(btn => btn.addEventListener('click', () => giveGift(btn.dataset.gift, btn.dataset.girl)));
  }
  function giveGift(giftId, girlId) {
    if (!state) return;
    const g = GIFTS.filter(x => x.id === giftId)[0]; if (!g) return;
    if (state.tokens < g.price) { showToast('Token不足，明天签到再来吧', 'info'); return; }
    state.giftsToday[state.day] = state.giftsToday[state.day] || {};
    if (state.giftsToday[state.day][girlId]) return;
    state.tokens -= g.price; state.tokensSpent = (state.tokensSpent || 0) + g.price; state.giftsGiven = (state.giftsGiven || 0) + 1;
    state.giftsToday[state.day][girlId] = true;
    recordLedger({ day: state.day, kind: 'gift', giftId: g.id, name: g.name, tokens: g.price, local: 0 });
    const old = state.aff[girlId] || 0, nv = clamp(old + g.aff[girlId], 0, 100), real = nv - old; state.aff[girlId] = nv;
    pushLog('player', '▸ 送给' + SPEAKERS[girlId].name + '：' + g.name);
    AudioEngine.sfx('heart');
    showToast(SPEAKERS[girlId].name + ' 好感 +' + real + ' ♥', 'heart');
    showToast(SPEAKERS[girlId].name + '：「' + g.react[girlId] + '」', 'say');
    updateHud(); autosave(); updateHubLive();
    const sc = $('#modal-content').scrollTop;
    renderShopModal();
    $('#modal-content').scrollTop = sc;
  }

  /* ---------------- 存档 ---------------- */
  function openSaveModal(mode) {
    if (mode === 'both' && (!state || state.finished)) mode = 'load';
    AudioEngine.unlock(); AudioEngine.sfx('open'); renderSaveModal(mode);
  }
  function renderSaveModal(mode) {
    const saves = readJSON(LS.saves, [null, null, null]);
    const arr = [saves && saves[0] || null, saves && saves[1] || null, saves && saves[2] || null];
    const auto = readJSON(LS.auto, null);
    const autoLine = auto && auto.state
      ? `自动存档：DAY ${auto.state.day} · ${Schedule.dow(auto.state.day)} · ${esc(auto.state.chapter || '进行中')} · ${formatTime(auto.ts)}`
      : '自动存档：暂无（每次进入新节点会自动保存）';
    const slots = arr.map((snap, i) => {
      const st = snap && snap.state;
      if (!st) {
        return `<div class="save-slot"><div class="save-no">${i + 1}</div><div class="save-info"><div class="save-info-title">空存档</div><div class="save-info-sub">还没有保存过记录</div></div><div class="save-actions">${mode === 'both' ? `<button class="btn-secondary btn-small" data-save-action="save" data-slot="${i}">保存到这里</button>` : ''}</div></div>`;
      }
      const r = st.route ? ROUTES[st.route] : null;
      const sub = `用户：${esc(st.name || '用户')} · ${r ? '主力模型 ' + r.name : '共通线'} · 好感 ${HEROES.map(id => HERO_SHORT[id] + (st.aff[id] || 0)).join('/')} · Token ${st.tokens}${st.scriptId === 'hidden' ? ' · 隐藏终章' : ''} · ${formatTime(snap.ts)}`;
      return `<div class="save-slot"><div class="save-no">${i + 1}</div><div class="save-info"><div class="save-info-title">DAY ${st.day} · ${Schedule.dow(st.day)} · ${esc(st.chapter || '进行中')}</div><div class="save-info-sub">${sub}</div></div><div class="save-actions">${mode === 'both' ? `<button class="btn-secondary btn-small" data-save-action="save" data-slot="${i}">覆盖保存</button>` : ''}<button class="btn-primary btn-small" data-save-action="load" data-slot="${i}">读取</button><button class="btn-danger btn-small" data-save-action="delete" data-slot="${i}">删除</button></div></div>`;
    }).join('');
    setModal(`${modalHead(mode === 'both' ? '存档 / 读档' : '读取存档', '手动存档有 3 个槽位，自动存档会在每次进入新节点时更新')}
      <div class="auto-info">${autoLine}</div><div class="save-list">${slots}</div>
      <div class="modal-note">读取存档会回到保存时的剧情节点。开始新游戏会覆盖自动存档，但不会影响手动存档。</div>`, '', 'save');
    $$('#modal-content [data-save-action]').forEach(btn => btn.addEventListener('click', () => {
      const i = parseInt(btn.dataset.slot, 10), act = btn.dataset.saveAction;
      if (act === 'save') saveToSlot(i);
      else if (act === 'load') loadSlot(i);
      else if (act === 'delete') deleteSlot(i);
    }));
  }
  function saveToSlot(i) {
    if (!state || state.finished) return;
    if (current && (current.finale || current.ending)) { showToast('结局画面无法存档', 'info'); return; }
    const saves = readJSON(LS.saves, [null, null, null]);
    const arr = [saves && saves[0] || null, saves && saves[1] || null, saves && saves[2] || null];
    arr[i] = makeSnapshot(); writeJSON(LS.saves, arr);
    AudioEngine.sfx('select'); showToast('已保存到存档 ' + (i + 1), 'info');
    renderSaveModal('both');
  }
  function loadSlot(i) {
    const saves = readJSON(LS.saves, [null, null, null]);
    const snap = saves && saves[i]; if (!snap || !snap.state) return;
    closeModal(true); resumeSnapshot(snap);
  }
  function deleteSlot(i) {
    const saves = readJSON(LS.saves, [null, null, null]);
    const arr = [saves && saves[0] || null, saves && saves[1] || null, saves && saves[2] || null];
    if (!arr[i]) return;
    const mode = (state && !state.finished) ? 'both' : 'load';
    openConfirm('删除存档', `确定要删除存档 ${i + 1} 吗？此操作不可撤销。`, '删除', () => {
      const s2 = readJSON(LS.saves, [null, null, null]);
      const a2 = [s2 && s2[0] || null, s2 && s2[1] || null, s2 && s2[2] || null];
      a2[i] = null; writeJSON(LS.saves, a2); showToast('已删除存档 ' + (i + 1), 'info'); renderSaveModal(mode);
    }, true);
  }

  /* ---------------- 对话回顾 ---------------- */
  function openLogModal() {
    if (!state) return;
    AudioEngine.sfx('open');
    const log = Array.isArray(state.log) ? state.log : [];
    const items = log.length ? log.map(item => {
      const who = item.who;
      let name = '旁白', color = '#9a8aa6';
      if (who === 'player') { name = state.name || '你'; color = SPEAKERS.player.color; }
      else if (who === 'system') { name = 'Gemini · 管理员'; color = SPEAKERS.system.color; }
      else if (SPEAKERS[who]) { name = SPEAKERS[who].name; color = SPEAKERS[who].color; }
      return `<div class="log-item" style="--c:${color}"><div class="log-who">${esc(name)}</div><div class="log-text">${esc(replaceVars(item.text))}</div></div>`;
    }).join('') : '<div class="log-empty">还没有对话记录。去和她们说说话吧。</div>';
    setModal(`${modalHead('对话回顾', '已经读过的每一句话，都留在这里')}<div class="log-list" id="log-list">${items}</div>`, '', 'log');
    const ll = $('#log-list'); if (ll) ll.scrollTop = ll.scrollHeight;
  }

  /* ---------------- 音乐盒 · 手动选曲（v3.15） ---------------- */
  function musicSelLabel() {
    const id = meta.settings.bgmTrack || 'auto';
    if (id === 'auto') {
      const autoKey = AudioEngine.getAutoTrack();
      const st = window.HBMusic ? ((HBMusic.byId && HBMusic.byId(autoKey || '')) || (HBMusic.synth && HBMusic.synth(autoKey || ''))) : null;
      return '自动（跟随场景）' + (st ? ' · ' + st.name : '');
    }
    const it = window.HBMusic && HBMusic.byId ? HBMusic.byId(id) : null;
    return (it ? it.name + '（' + it.tag + '）' : id) + ' · 手动';
  }
  function musicCardHtml(it, sel) {
    const live = sel && meta.settings.bgm;
    const tagCls = it.kind === 'ogg' ? (it.license === 'CC-BY' ? 'by' : 'cc0') : 'orig';
    return `<button class="music-card${sel ? ' on' : ''}${it.kind === 'ogg' ? ' ogg' : ''}" type="button" data-music-pick="${it.id}" aria-pressed="${sel ? 'true' : 'false'}">
      <span class="mc-top"><span class="mc-tags"><span class="mc-tag ${tagCls}">${esc(it.tag)}</span>${it.title ? '<span class="mc-tag pick">首选主题曲</span>' : ''}</span><span class="mc-dur">${live ? '♪ 播放中' : (sel ? '已选中' : '')}</span></span>
      <b class="mc-name">${esc(it.name)}</b><small class="mc-sub">${esc(it.sub)}</small>
    </button>`;
  }
  function renderMusicModal() {
    const M = window.HBMusic || { list: [], count: { synth: 0, ogg: 0, total: 0 } };
    const man = meta.settings.bgmTrack || 'auto';
    const cur = AudioEngine.getCurrent();
    const autoKey = AudioEngine.getAutoTrack();
    const autoSt = M.byId ? (M.byId(autoKey || '') || (M.synth ? M.synth(autoKey || '') : null)) : null;
    const synthList = M.list.filter(t => t.kind === 'synth');
    const titleItem = M.byId ? M.byId(M.titleTheme || 'pm-19') : null;
    const themeList = (M.charThemes || []).map(c => (M.byId ? M.byId(c.id) : null)).filter(Boolean);
    const themeIds = themeList.map(t => t.id);
    const oggList = M.list.filter(t => t.kind === 'ogg' && themeIds.indexOf(t.id) < 0 && (!titleItem || t.id !== titleItem.id));
    const cc0n = M.list.filter(t => t.license === 'CC0').length;
    const byn = M.list.filter(t => t.license === 'CC-BY').length;
    const charN = themeList.length;
    setModal(`${modalHead('音乐盒 · 手动选曲', `BGM 共 ${M.count.total} 首（原创合成 ${M.count.synth} 首 + 免费授权收录 ${M.count.ogg} 首，含 1 首首选主题曲、${charN} 首角色主题曲）· 选择后立即播放并保存在本机`)}
      <div class="music-now">
        <span class="mn-dot${meta.settings.bgm ? ' on' : ''}"></span>
        <span class="mn-label">${meta.settings.bgm ? '正在播放' : 'BGM 已关闭（选曲会记住，打开 BGM 即播）'}</span>
        <b class="mn-name" id="music-now-name">${esc(cur ? cur.name : '—')}</b>
        <span class="mn-mode">${man === 'auto' ? '自动' : '手动'}</span>
      </div>
      <button class="music-auto${man === 'auto' ? ' on' : ''}" type="button" data-music-pick="auto" aria-pressed="${man === 'auto' ? 'true' : 'false'}">
        <span class="ma-main">🎼 自动（跟随场景）</span>
        <small>按章节 / 场景自动切歌（默认）· 当前场景曲：${esc(autoSt ? autoSt.name : '—')}</small>
      </button>
      ${titleItem ? `<div class="music-group-title">首选主题曲 · 标题页默认 <small>1 首 · 真实授权录音 · 已收录 18 首中按 Purple Maple GitHub release 下载量人气最高（CC0 1.0）</small></div>
      <div class="music-grid">${musicCardHtml(titleItem, man === titleItem.id)}</div>` : ''}
      <div class="music-group-title">原创合成 <small>${M.count.synth} 首 · WebAudio 实时合成，随引擎内嵌</small></div>
      <div class="music-grid">${synthList.map(t => musicCardHtml(t, man === t.id)).join('')}</div>
      <div class="music-group-title">角色主题曲 · 7 位 + 隐藏终章 <small>${charN} 首 · 进入对应房间 / TRUE END 自动切歌，也可在此手动选</small></div>
      <div class="music-grid">${themeList.map(t => musicCardHtml(t, man === t.id)).join('')}</div>
      <div class="music-group-title">免费授权收录 · Purple Maple <small>${oggList.length} 首 · 无缝循环 OGG 已内联进单文件</small></div>
      <div class="music-grid">${oggList.map(t => musicCardHtml(t, man === t.id)).join('')}</div>
      <div class="modal-note">授权：CC0 1.0（公有领域，免署名 ${cc0n} 首）与 CC BY 4.0（需署名 ${byn} 首）。署名：${esc(M.credit || '')}。首选主题曲为《放學後的斜陽》（pm-19，CC0 1.0，按 Purple Maple 官方 GitHub v1.0.0 / v1.1.0 release 逐曲附件下载量在已收录曲中人气最高，2026-12-20 查）；原创合成《稳稳的接住你（前辈主题）》保留为音乐盒可选（不再作为标题页默认）。原曲《稳稳地接住你》（万童Official）未收录（未获授权，非商业也不等于授权）。角色主题曲为免费授权收录曲按角色气质分配，并非官方角色歌。来源 bgm.ai-purplemaple.com / github.com/tbpfs/purplemaple-bgm，未改动音频。</div>
      <div class="modal-actions"><button class="btn-ghost btn-small" id="music-back" type="button">← 返回设置</button><button class="btn-ghost btn-small" id="music-off-toggle" type="button">${meta.settings.bgm ? '关闭 BGM' : '开启 BGM'}</button></div>`, 'music-modal', 'music');
    $$('#modal-content [data-music-pick]').forEach(btn => btn.addEventListener('click', () => pickMusic(btn.dataset.musicPick)));
    const bk = $('#music-back'); if (bk) bk.addEventListener('click', () => { AudioEngine.sfx('click'); openSettingsModal(); });
    const ot = $('#music-off-toggle'); if (ot) ot.addEventListener('click', () => {
      meta.settings.bgm = !meta.settings.bgm; saveMeta();
      AudioEngine.unlock(); AudioEngine.applySettings(); AudioEngine.sfx('click');
      updateTitle(); renderMusicModal();
      showToast(meta.settings.bgm ? 'BGM 已开启' : 'BGM 已关闭', 'info');
    });
  }
  function openMusicModal() { AudioEngine.unlock(); AudioEngine.sfx('open'); renderMusicModal(); }
  function pickMusic(id) {
    AudioEngine.unlock();
    const M = window.HBMusic;
    if (id === 'auto') {
      meta.settings.bgmTrack = 'auto'; saveMeta(); AudioEngine.setManual('auto');
      AudioEngine.sfx('click'); showToast('已切换：自动跟随场景', 'info');
    } else {
      const it = M && M.byId ? M.byId(id) : null; if (!it) return;
      meta.settings.bgmTrack = id; saveMeta(); AudioEngine.setManual(id);
      AudioEngine.sfx('select'); showToast('已选曲：' + it.name + '（' + it.tag + '）', 'info');
    }
    updateTitle(); if (modalOpen === 'music') renderMusicModal();
  }

  /* ---------------- 设置 ---------------- */
  function openSettingsModal() {
    AudioEngine.unlock(); AudioEngine.sfx('open'); renderSettingsModal();
  }
  function renderSettingsModal() {
    const s = meta.settings;
    setModal(`${modalHead('设置', '所有设置会立即生效，并保存在这台设备上')}
      <div class="setting-row"><div class="setting-label">背景音乐<small>8 首原创合成 + 18 首免费授权收录（含首选主题曲 1 首、角色主题曲 8 首）；首选主题曲《放學後的斜陽》（CC0 1.0）；原创合成《稳稳的接住你（前辈主题）》为原创演绎，非原曲</small></div><button class="switch${s.bgm ? ' on' : ''}" data-setting="bgm" aria-label="切换背景音乐"></button></div>
      <div class="setting-row"><div class="setting-label">手动选曲<small>当前：${esc(musicSelLabel())}</small></div><button class="btn-secondary btn-small" id="open-music-pick" type="button">🎵 音乐盒 · 选曲 ▸</button></div>
      <div class="setting-row"><div class="setting-label">音效<small>点击、心动、签到盖章等提示音</small></div><button class="switch${s.sfx ? ' on' : ''}" data-setting="sfx" aria-label="切换音效"></button></div>
      <div class="setting-row"><div class="setting-label">文字速度<small>点击对话框可立即显示完整句子</small></div><div class="seg">${[['slow', '慢'], ['normal', '标准'], ['fast', '快']].map(a => `<button class="${s.speed === a[0] ? 'on' : ''}" data-speed="${a[0]}">${a[1]}</button>`).join('')}</div></div>
      <div class="setting-row"><div class="setting-label">键盘快捷键<small>空格 / 回车：继续（走廊偶遇 / 宿舍群聊里也是「下一条」）· 1–9：选择（偶遇与群聊的 3 个回应可用 1–3）· A：自动 · S：快进 · Esc：关闭弹窗</small></div></div>
      <div class="settings-danger"><div class="setting-label">重置全部数据<small>会清除所有结局、对话场景鉴赏、存档、签到记录与设置</small></div><button class="btn-danger btn-small" id="btn-reset-all">重置全部数据</button></div>`, '', 'settings');
    $$('#modal-content [data-setting]').forEach(btn => btn.addEventListener('click', () => {
      const k = btn.dataset.setting; meta.settings[k] = !meta.settings[k]; saveMeta();
      if (k === 'bgm') { AudioEngine.unlock(); AudioEngine.applySettings(); }
      AudioEngine.sfx('click'); updateTitle(); renderSettingsModal();
    }));
    $$('#modal-content [data-speed]').forEach(btn => btn.addEventListener('click', () => {
      meta.settings.speed = btn.dataset.speed; saveMeta(); AudioEngine.sfx('click'); renderSettingsModal();
    }));
    const omp = $('#open-music-pick'); if (omp) omp.addEventListener('click', () => { AudioEngine.sfx('click'); openMusicModal(); });
    $('#btn-reset-all').addEventListener('click', () => {
      openConfirm('重置全部数据', '将清除所有<b>结局图鉴、对话场景鉴赏、手动存档、自动存档、签到记录与设置</b>，且无法恢复。<br>确定要继续吗？', '确认重置', () => {
        try { localStorage.removeItem(LS.meta); localStorage.removeItem(LS.auto); localStorage.removeItem(LS.saves); } catch (e) {}
        meta = loadMeta();
        /* v3.40.1：重置后同步音频引擎（手动选曲 / BGM 开关回到默认），否则设置显示已重置但仍在播旧曲 */
        AudioEngine.unlock(); AudioEngine.setManual(meta.settings.bgmTrack || 'auto'); AudioEngine.applySettings();
        apGalleryScroll = 0;
        closeModal(true); state = null; SCRIPT = MAIN; current = null;
        $('#screen-ending').classList.add('hidden'); document.body.classList.remove('hidden-mode');
        showTitle(); showToast('已重置全部数据', 'info');
      }, true);
    });
  }

  /* ---------------- 结局图鉴 ---------------- */
  function openGalleryModal() {
    AudioEngine.unlock(); AudioEngine.sfx('open');
    const list = Object.keys(ENDINGS).map(k => Object.assign({ id: k }, ENDINGS[k])).sort((a, b) => a.order - b.order);
    const cards = list.map(e => {
      const unlocked = meta.unlocked.indexOf(e.id) >= 0;
      const r = ROUTES[e.char];
      const accent = r ? r.color : '#8a6cd0';
      const cardBg = r ? r.bg : '#2a2150';
      if (!unlocked) {
        return `<div class="end-card locked${e.hidden ? ' hidden-card' : ''}"><div class="end-rank">??? END</div><div class="end-title">未抵达的结局</div><div class="end-jp">${e.hidden ? 'SECRET' : 'NOT YET'}</div><div class="end-desc">${e.hidden ? '集齐七位模型的 TRUE END 后解锁。' : '还没有抵达这个结局。换一种回应，或者换一条路线试试。'}</div></div>`;
      }
      return `<div class="end-card unlocked${e.hidden ? ' hidden-card' : ''}" style="--card-accent:${accent};--card-bg:${cardBg}"><div class="end-rank">${esc(e.rank)}</div><div class="end-title">${esc(e.title)}</div><div class="end-jp">${esc(e.jp)}</div><div class="end-quote">${esc(appreciationVars(e.quote))}</div><div class="end-desc">${esc(e.desc)}</div>${e.epilogue ? `<div class="end-epi">${esc(appreciationVars(e.epilogue))}</div>` : ''}</div>`;
    }).join('');
    const pct = Math.round(meta.unlocked.length / TOTAL_ENDINGS * 100);
    setModal(`${modalHead('结局图鉴', `已收集 ${meta.unlocked.length} / ${TOTAL_ENDINGS} · 七条个人线各有 TRUE / NORMAL / BAD 三种结局，外加一个隐藏终章`)}
      <div class="gallery-progress"><div class="gp-bar"><i style="width:${pct}%"></i></div><span>${pct}%</span></div>
      <div class="gallery-grid">${cards}</div>`, 'wide', 'gallery');
  }

  /* ---------------- 对话场景鉴赏（v3.40） ---------------- */
  function ensureAppreciationBgCss() {
    if (document.getElementById('ap-bg-styles')) return;
    const art = window.HBScenes || {};
    const ids = ['apartment', 'apartment_night', 'library', 'street', 'rooftop', 'studio', 'server', 'sakura'];
    const st = document.createElement('style'); st.id = 'ap-bg-styles';
    st.textContent = ids.filter(id => art[id]).map(id => `.ap-bg-${id}{background-image:url("${art[id]}")}`).join('\n');
    document.head.appendChild(st);
  }
  function appreciationCardHtml(sc, unlocked) {
    if (!unlocked) {
      return `<div class="ap-card locked${sc.hidden ? ' hidden-scene' : ''}">
        <span class="ap-cover"><span class="ap-cover-top"><i class="ap-emblem">${esc(sc.emblem)}</i><em>${esc(sc.label)} · ${esc(sc.dayLabel)}</em></span><span class="ap-cover-lock">???</span></span>
        <span class="ap-card-body"><span class="ap-card-jp">${esc(sc.jpGroup)}</span><span class="ap-card-title">未解锁的对话场景</span><span class="ap-card-hint">${esc(sc.hint)}</span></span>
      </div>`;
    }
    const first = sc.lines[0] ? appreciationVars(sc.lines[0].text) : '';
    const preview = first.length > 32 ? first.slice(0, 32) + '…' : first;
    return `<button class="ap-card unlocked${sc.hidden ? ' hidden-scene' : ''}" type="button" data-ap-scene="${esc(sc.id)}" style="--ap-accent:${sc.accent};--ap-card-bg:${sc.cardBg}">
      <span class="ap-cover ap-bg-${esc(sc.bg)}"><span class="ap-cover-top"><i class="ap-emblem">${esc(sc.emblem)}</i><em>${esc(sc.label)} · ${esc(sc.dayLabel)}</em></span><span class="ap-cover-title">${esc(sc.title)}</span></span>
      <span class="ap-card-body"><span class="ap-card-jp">${esc(sc.jp)}</span><span class="ap-card-line">「${esc(preview)}」</span><span class="ap-card-meta">${sc.lines.length} 句节选 · 点击重温对话 ▸</span></span>
    </button>`;
  }
  function renderAppreciationGallery() {
    apprView = null; ensureAppreciationBgCss();
    const un = Array.isArray(meta.appreciation) ? meta.appreciation : [];
    const total = APPRECIATION.length;
    const pct = total ? Math.round(un.length / total * 100) : 0;
    const groups = [{ key: 'main', name: '共通线', jp: 'COMMON ROUTE' }]
      .concat(APPRECIATION_ROUTE_IDS.map(id => ({ key: id, name: ROUTES[id].name, jp: ROUTES[id].jpTitle || ROUTES[id].jp })))
      .concat([{ key: 'hidden', name: '隐藏终章', jp: 'SECRET END' }]);
    const sections = groups.map(g => {
      const list = APPRECIATION.filter(sc => sc.group === g.key);
      if (!list.length) return '';
      const got = list.filter(sc => un.indexOf(sc.id) >= 0).length;
      return `<section class="ap-group"><div class="ap-group-head"><b>${esc(g.name)}</b><small>${esc(g.jp)}</small><span>${got} / ${list.length}</span></div><div class="ap-grid">${list.map(sc => appreciationCardHtml(sc, un.indexOf(sc.id) >= 0)).join('')}</div></section>`;
    }).join('');
    setModal(`${modalHead('对话场景鉴赏', '已解锁 ' + un.length + ' / ' + total + ' · 进入剧情章节即自动收录，可随时重温该章节的对话与画面')}
      <div class="gallery-progress ap-progress"><div class="gp-bar"><i style="width:${pct}%"></i></div><span>${un.length}/${total}</span></div>
      <div class="ap-list">${sections}</div>
      <div class="modal-note">收录规则：首次进入对应剧情章节即解锁（共通线 3 幕 + 七条个人线各 4 幕 + 隐藏终章 1 幕，共 ${total} 个场景）。每个场景收录该章节开场至第一处选择后的前 ${APPRECIATION_LIMIT} 句对话节选；解锁记录跨周目保存在本机。</div>`, 'wide ap-modal', 'appreciation');
    /* v3.40.1：从回放返回画廊时保留浏览位置（重新打开鉴赏时由 openAppreciationModal 归零） */
    const mc = $('#modal-content'); if (mc) mc.scrollTop = apGalleryScroll;
    $$('#modal-content [data-ap-scene]').forEach(btn => btn.addEventListener('click', () => { AudioEngine.sfx('select'); openAppreciationViewer(btn.dataset.apScene); }));
  }
  function openAppreciationModal() { AudioEngine.unlock(); AudioEngine.sfx('open'); apGalleryScroll = 0; renderAppreciationGallery(); }
  function speakerLabelForScene(who) {
    if (who === 'narr') return { name: '旁白', role: '', color: '#9a8aa6' };
    if (who === 'player') return { name: appreciationVars(SPEAKERS.player.name), role: '用户', color: SPEAKERS.player.color };
    if (who === 'system') return { name: 'Gemini · 管理员', role: SPEAKERS.system.role || '', color: SPEAKERS.system.color };
    const sp = SPEAKERS[who];
    return sp ? { name: sp.name, role: sp.role || '', color: sp.color } : { name: '', role: '', color: '#9a8aa6' };
  }
  function renderAppreciationLine() {
    if (!apprView) return;
    const sc = APPRECIATION_BY_ID[apprView.id]; if (!sc) return;
    const lines = sc.lines; const i = clamp(apprView.idx, 0, lines.length - 1);
    const ln = lines[i];
    const bgEl = $('#ap-bg'); if (bgEl) bgEl.className = 'ap-bg ap-bg-' + (ln.bg || sc.bg);
    const castEl = $('#ap-cast');
    if (castEl) {
      if (ln.char) { castEl.innerHTML = Sprites.render(ln.char, ln.expr || 'normal', { emote: false }); castEl.classList.remove('empty'); }
      else { castEl.innerHTML = ''; castEl.classList.add('empty'); }
    }
    const sp = speakerLabelForScene(ln.who);
    const dlg = $('#ap-dlg'); if (dlg) dlg.style.setProperty('--ap-color', sp.color);
    const nm = $('#ap-name'); if (nm) nm.textContent = sp.name;
    const rl = $('#ap-role'); if (rl) rl.textContent = sp.role;
    const np = $('#ap-nameplate'); if (np) np.classList.toggle('narr', ln.who === 'narr');
    const tx = $('#ap-text'); if (tx) tx.textContent = appreciationVars(ln.text);
    const step = $('#ap-step'); if (step) step.textContent = '第 ' + (i + 1) + ' / ' + lines.length + ' 句';
    const prev = $('#ap-prev'); if (prev) prev.disabled = i <= 0;
    const next = $('#ap-next'); if (next) next.textContent = i >= lines.length - 1 ? '看完了 · 返回鉴赏' : '下一句 ▸';
    const rep = $('#ap-replay'); if (rep) rep.classList.toggle('hidden', i <= 0);
  }
  function appreciationStep(dir) {
    if (!apprView) return;
    const sc = APPRECIATION_BY_ID[apprView.id]; if (!sc) return;
    const ni = apprView.idx + dir;
    if (ni < 0) return;
    if (ni >= sc.lines.length) { renderAppreciationGallery(); return; }
    apprView.idx = ni; AudioEngine.sfx('click'); renderAppreciationLine();
  }
  function openAppreciationViewer(id) {
    const sc = APPRECIATION_BY_ID[id]; if (!sc) return;
    if ((meta.appreciation || []).indexOf(id) < 0) return;
    const gallery = $('#modal-content');
    if (gallery && gallery.classList.contains('ap-modal')) apGalleryScroll = gallery.scrollTop;
    apprView = { id, idx: 0 }; ensureAppreciationBgCss();
    setModal(`<div class="modal-head apv-head"><div><h2 class="modal-title">${esc(sc.title)}</h2><div class="modal-sub">${esc(sc.sub || sc.label)} · 对话场景鉴赏</div></div><div class="apv-head-actions"><button class="btn-ghost btn-small" id="apv-back" type="button">← 返回鉴赏</button><button class="modal-close" data-close="1" aria-label="关闭">×</button></div></div>
      <div class="ap-stage" id="ap-stage">
        <div class="ap-bg" id="ap-bg"></div>
        <div class="ap-stage-shade"></div>
        <div class="ap-cast" id="ap-cast"></div>
        <div class="ap-dlg" id="ap-dlg">
          <div class="ap-nameplate" id="ap-nameplate"><b id="ap-name"></b><span id="ap-role"></span></div>
          <div class="ap-text" id="ap-text"></div>
          <div class="ap-controls"><span class="ap-step" id="ap-step"></span><div class="ap-btns"><button class="ap-btn" id="ap-prev" type="button">◂ 上一句</button><button class="ap-btn primary" id="ap-next" type="button">下一句 ▸</button><button class="ap-btn" id="ap-replay" type="button">↺ 重播</button></div></div>
        </div>
      </div>
      <div class="modal-note apv-note">场景节选 · ${sc.lines.length} 句 · 点击画面或按 → / 空格继续，← 上一句，Esc 返回鉴赏。</div>`, 'wide scene-modal', 'appreciation');
    const stage = $('#ap-stage');
    if (stage) stage.addEventListener('click', e => { if (e.target.closest('button')) return; appreciationStep(1); });
    const back = $('#apv-back'); if (back) back.addEventListener('click', () => { AudioEngine.sfx('click'); renderAppreciationGallery(); });
    const prev = $('#ap-prev'); if (prev) prev.addEventListener('click', () => appreciationStep(-1));
    const next = $('#ap-next'); if (next) next.addEventListener('click', () => appreciationStep(1));
    const rep = $('#ap-replay'); if (rep) rep.addEventListener('click', () => { if (apprView) { apprView.idx = 0; AudioEngine.sfx('click'); renderAppreciationLine(); } });
    renderAppreciationLine();
  }

  /* ---------------- 404 主控室 & 主控灯箱（v3.7） ---------------- */
  function mainChipInner(mm) {
    return `<span class="hmc-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${mm.logo}</svg></span><b>主控：${esc(mm.short)}</b><i>换灯箱 ▸</i>`;
  }
  function mainLog() {
    const mm = mainMeta(), m = Main.get(mm.id), day = state.day, ev = todayEvent(), ids = todayVisitedIds(day), slots = visitSlots(day), weekend = Schedule.isWeekend(day);
    const lines = [];
    if (ev) lines.push({ k: '今日头条', t: `${ev.title}（${ev.no}）· ${ev.effectText[0]}` });
    else lines.push({ k: '今日头条', t: '无突发事件——七扇门都是标准价，按你的节奏来。' });
    if (ev) {
      let todo = '';
      if (ev.id === 'claude_ban' && !evFlag(day, 'appeal')) todo = 'Claude 的封号申诉还没写：Hub 头条条里帮她写一句（一句流免费 +1 ♥）。';
      else if (ev.id === 'gpt_dumb' && !evFlag(day, 'juice')) todo = 'ChatGPT 还在降智：花 6 Token 灌一瓶 Juice（记入总账单·事件支出），可恢复原价与好感。';
      else if (ev.id === 'apple_quiz' && !evFlag(day, 'quiz')) todo = 'Hub 抢答「3 个苹果」还没答：答对 +4 Token。';
      else if (ev.id === 'doubao_eggs' && !evFlag(day, 'eggs')) todo = 'Hub「帮豆包数鸡蛋」还没数：数出 13 个，豆包 +1 ♥。';
      else if (ev.id === 'free_day' && signInfo().canSign) todo = '今天签到 ×2，先去签到再出门。';
      if (todo) lines.push({ k: '待处理', t: todo });
    }
    const deals = [];
    HEROES.forEach(id => {
      const base = Tokenomics.visitPlan(id, 'std', 'std');
      const eff = ev ? Events.applyMod(base, Events.modFor(ev, id, day, state.flags), ev) : base;
      if (!base || !eff) return;
      const score = (base.cost / eff.cost) * (eff.bonus / base.bonus);
      if (score >= 1.12) deals.push({ id, score, eff, base });
    });
    deals.sort((a, b) => b.score - a.score || a.eff.cost - b.eff.cost || HEROES.indexOf(a.id) - HEROES.indexOf(b.id));
    if (ev) {
      if (deals.length) lines.push({ k: '今日红利', t: deals.slice(0, 2).map(d => `${SPEAKERS[d.id].name}（${d.eff.bonus} ♥ / ${d.eff.cost} Token${d.eff.cost !== d.base.cost ? '，原价 ' + d.base.cost : ''}）`).join('、') + ' 相对平时最划算（按事件后的价与好感算，不含主控加成）。' });
      else lines.push({ k: '今日红利', t: '今天没有额外红利（部分门还加价了），按你的本命路线走就好。' });
    } else {
      lines.push({ k: '标准价', t: '七扇门标准价：Claude 58 / ChatGPT 52 / Grok 46 / Kimi 36 / 千问 22 / 豆包 16 / DeepSeek 10 Token 起；省流 + 轻量最低 4–24。' });
    }
    if (ids.length) {
      const used = ids.map(x => {
        const c = visitCfgToday(x);
        return `${SPEAKERS[x].name}（付 ${c.cost} Token · 好感 +${c.bonus}）${x === mm.id ? '——你敲的是主控的门' : ''}`;
      }).join('；');
      const rest = ids.length >= slots
        ? (slots > 1 ? `今天的 ${slots} 个拜访名额已用完。` : '明天再敲别的门。')
        : `还剩 ${slots - ids.length} 个名额（${weekend ? '双休日全天在家' : '下班后 1 个名额'}）。`;
      lines.push({ k: '拜访名额', t: `今日已用：${used}。${rest}` });
    } else if (m.canVisit) {
      lines.push({ k: '主控协议', t: `今天第一次敲 ${mm.name} 的门，好感额外 +1 ♥（已计入拜访设置与账单）。${weekend ? '双休日有 2 个拜访名额。' : ''}` });
    } else {
      lines.push({ k: '拜访名额', t: weekend ? '双休日全天在家：今天有 2 个拜访名额，可以串两扇门——先看上面的红利，再决定把名额给谁。' : '今日名额还在：下班后只能敲一扇门——先看上面的红利，再决定把名额给谁。' });
    }
    const v = Main.voiceOf(mm.id);
    return { intro: v.intro, outro: v.outro, lines };
  }
  function mainCardHtml(id) {
    const m = Main.get(id); if (!m) return '';
    const mm = mainMeta(id);
    const on = mainId() === id;
    const locked = !!(m.needGemini && !geminiUnlocked());
    return `<button class="mr-card${on ? ' on' : ''}${locked ? ' locked' : ''}" data-main-pick="${id}" type="button" style="--c:${mm.color};--deep:${mm.deep};--soft:${mm.soft}"${locked ? ' disabled aria-disabled="true"' : ''}>
      <span class="mr-card-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${mm.logo}</svg></span>
      <span class="mr-card-body"><b>${esc(m.name)}${on ? '<em>当前</em>' : ''}</b>${m.short !== m.name ? `<span>${esc(m.short)}</span>` : ''}<small>${locked ? '🔒 通关隐藏终章后解锁' : esc(m.cardNote)}</small></span>
    </button>`;
  }
  function renderMainRoom() {
    if (!state) return;
    const mm = mainMeta(), m = Main.get(mm.id), log = mainLog();
    const cards = Main.ORDER.map(mainCardHtml).join('');
    setModal(`${modalHead('404 主控室 · 主控灯箱', '你的房间 · Agent 公寓 · 404 号室玄关 · 灯箱挂谁的 logo，谁就是这套公寓的主控模型')}
      <div class="mr-wrap" style="--c:${mm.color};--deep:${mm.deep};--soft:${mm.soft}">
        <div class="mr-top">
          <div class="mr-door" id="mr-door" style="--c:${mm.color};--deep:${mm.deep};--soft:${mm.soft}">
            <div class="mr-door-inner">
              <span class="mr-door-no">404</span>
              <span class="mr-door-tag">★ 主控灯箱</span>
              <span class="mr-door-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${mm.logo}</svg></span>
              <span class="mr-door-name">${esc(mm.doorName)}</span>
              <span class="mr-door-sub">${esc(mm.doorSub)}</span>
              <span class="mr-door-knob"></span>
            </div>
          </div>
          <div class="mr-info">
            <div class="mr-kicker">YOUR ROOM · 404 ORCHESTRATOR ROOM</div>
            <h3 class="mr-title">404 主控室 <small>你住的那间 · 一人一间</small></h3>
            <p class="mr-lore">${esc(mm.desc)}</p>
            <div class="mr-perks"><span class="mr-perk main">主控：${esc(mm.name)}</span>${m.perk.map(p => `<span class="mr-perk">${esc(p)}</span>`).join('')}</div>
            <div class="mr-note">主控只是调度权登记：不改 Token 价目、不改 22 结局阈值，也不替你选攻略路线。换灯箱免费、随时生效；今日已结算的拜访不会被追溯修改。</div>
          </div>
        </div>
        <div class="mr-log" style="--c:${mm.color};--soft:${mm.soft}">
          <div class="mr-log-head"><b>今日主控日志</b><span>DAY ${state.day} / 7 · ${Schedule.dow(state.day)} · 主控：${esc(mm.short)} · 余额 ${state.tokens} Token</span></div>
          <div class="mr-log-voice">「${esc(log.intro)}」</div>
          <ul class="mr-log-list">${log.lines.map(l => `<li><b>${esc(l.k)}</b><span>${esc(l.t)}</span></li>`).join('')}</ul>
          <div class="mr-log-outro">「${esc(log.outro)}」</div>
        </div>
        <div class="mr-sec-t">换灯箱 · 选一位主控 <em>挂谁的 logo，你的房间就登记成谁的主控间；也可以让公寓自己当家，或者自己手动挡</em></div>
        <div class="mr-grid">${cards}</div>
        <div class="modal-note">设定：Agent 公寓 4 楼是一套本地多 Agent 运行时——一人一间：你住 404（4 楼 4 号）；四楼一共住着八位少女邻居（七位模型室友 + 管理员 Gemini），加上你是九位住户；401–403、405–408 七扇门是七位模型的房间（子 Agent 的工位），楼梯间旁的 409 是管理员 Gemini 的房间；四楼公共客厅是给大家吃饭、看电影的公共空间，线上宿舍聊天群「4 楼住户群（9）」才是群聊调度层，404 主控室是你的房间。主控模型（Orchestrator）负责拆任务、排班、汇总；${geminiUnlocked() ? 'Gemini 已解锁：系统管理员亲自当主控。' : 'Gemini 的猫猫主控间要通关隐藏终章后才解锁。'} 主控模型与「主力模型（攻略路线）」是两回事：你可以挂 Claude 当主控，却去追大肥鱼。</div>
      </div>`, 'main-room-modal', 'main');
    $$('#modal-content [data-main-pick]').forEach(btn => btn.addEventListener('click', () => { if (btn.disabled) return; setMain(btn.dataset.mainPick); }));
  }
  function openMainRoom() {
    if (!state) return;
    AudioEngine.unlock(); AudioEngine.sfx('open');
    renderMainRoom();
  }
  function setMain(id) {
    if (!state) return false;
    const m = Main.get(id); if (!m) return false;
    if (m.needGemini && !geminiUnlocked()) { showToast('猫猫主控间还没解锁：先通关隐藏终章', 'info'); AudioEngine.sfx('down'); return false; }
    if (mainId() === id) return false;
    state.main = id;
    const mm = mainMeta();
    pushLog('system', '【主控灯箱】已更换：' + mm.roomName + '（主控：' + mm.name + '）' + (m.canVisit ? ' · 拜访她好感 +1 ♥' : ''));
    autosave();
    AudioEngine.sfx('stamp');
    showToast('主控灯箱已更换：' + mm.short + (m.canVisit ? ' · 拜访她好感 +1 ♥' : ' · 无拜访加成'), 'heart');
    updateMainIndicators();
    if (modalOpen === 'main') renderMainRoom();
    return true;
  }
  function updateMainIndicators() {
    if (!state) return;
    const mm = mainMeta();
    const chip = $('#hub-main-chip');
    if (chip) { chip.style.setProperty('--c', mm.color); chip.style.setProperty('--soft', mm.soft); chip.innerHTML = mainChipInner(mm); }
    const cbtn = $('#corridor-main-btn');
    if (cbtn) { cbtn.style.setProperty('--c', mm.color); cbtn.innerHTML = `<span class="cmb-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${mm.logo}</svg></span>主控室 · ${esc(mm.short)}`; }
    $$('#corridor-overlay .door').forEach(d => {
      const on = d.dataset.room === mainId();
      d.classList.toggle('main', on);
      const rm = Rooms.ROOMS[d.dataset.room]; if (!rm) return;
      const no = d.querySelector('.door-no'); if (no) no.textContent = (on ? '★ ' : '') + rm.roomNo;
      const tip = d.querySelector('.door-tip'); if (tip) { const t = tip.textContent.replace(/^★ 主控 · /, ''); tip.textContent = (on ? '★ 主控 · ' : '') + t; }
    });
    if (groupChatOpen) renderGroupChat();
  }

  /* ---------------- 角色档案 ---------------- */
  let archiveCurrent = 'claude';
  function profileUnlocked(p) { return !p.trueEnding || meta.unlocked.indexOf(p.trueEnding) >= 0; }
  function arcRadar(p) {
    const n = PROFILES.AXES.length, cx = 120, cy = 108, R = 70;
    const pt = (r, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const poly = r => Array.from({ length: n }, (_, i) => pt(r, i).map(v => v.toFixed(1)).join(',')).join(' ');
    let svg = '';
    [0.25, 0.5, 0.75, 1].forEach(k => { svg += `<polygon points="${poly(R * k)}" fill="none" stroke="rgba(58,42,78,.13)" stroke-width="${k === 1 ? 1.4 : 1}"/>`; });
    for (let i = 0; i < n; i++) { const q = pt(R, i); svg += `<line x1="${cx}" y1="${cy}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="rgba(58,42,78,.12)" stroke-width="1"/>`; }
    const pts = p.stats.map((v, i) => pt(R * clamp(v, 0, 100) / 100, i));
    svg += `<polygon points="${pts.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="${p.color}" fill-opacity=".22" stroke="${p.color}" stroke-width="2.2" stroke-linejoin="round"/>`;
    pts.forEach(q => { svg += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3.2" fill="#fff" stroke="${p.color}" stroke-width="2"/>`; });
    for (let i = 0; i < n; i++) {
      const q = pt(R + 15, i), anchor = Math.abs(q[0] - cx) < 6 ? 'middle' : (q[0] > cx ? 'start' : 'end');
      const x = anchor === 'start' ? q[0] - 8 : anchor === 'end' ? q[0] + 8 : q[0];
      svg += `<text x="${x.toFixed(1)}" y="${(q[1] - 1).toFixed(1)}" text-anchor="${anchor}" font-size="12.5" font-weight="700" fill="#6b5878">${PROFILES.AXES[i]}</text>`;
      svg += `<text x="${x.toFixed(1)}" y="${(q[1] + 11.5).toFixed(1)}" text-anchor="${anchor}" font-size="12" font-weight="900" fill="${p.color}" font-family="Trebuchet MS, Segoe UI, sans-serif">${p.stats[i]}</text>`;
    }
    return `<svg class="arc-radar" viewBox="0 0 240 216" role="img" aria-label="${esc(p.name)} 性格参数雷达图">${svg}</svg>`;
  }
  function archiveLive(p) {
    const nm = (state && state.name) ? state.name : (meta.lastName || '用户');
    if (p.self) return `${nm === '用户' ? '重度用户' : '用户 ' + nm} · ${state ? (state.scriptId === 'hidden' ? '终章进行中' : 'DAY ' + state.day + ' / 7 · ' + Schedule.dow(state.day)) : '尚未入住 4 楼'} · 主控：${mainMeta().short}`;
    if (!state) return '尚未开始使用 · 她在 4 楼等你';
    if (p.id === 'gemini') return state.scriptId === 'hidden' ? '隐藏终章进行中 · 第 0 号常驻进程' : '她正在 409 里偷听 · 好感不可测';
    const a = state.aff[p.id] || 0, tier = Tokenomics.tierOf(p.id, a);
    return `当前好感 ♥ ${a} / 100 · 用户等级：${tier.short}（${tier.price}）${state.route === p.id ? ' · 主力模型' : ''}`;
  }
  function openArchiveModal(id) {
    AudioEngine.unlock(); AudioEngine.sfx('open');
    renderArchiveModal(id || archiveCurrent || 'claude');
  }
  function renderArchiveModal(id) {
    const order = PROFILES.order;
    if (order.indexOf(id) < 0) id = 'claude';
    archiveCurrent = id;
    const p = PROFILES.PROFILES[id];
    const nm = (state && state.name) ? state.name : (meta.lastName || '用户');
    const txt = s => esc(replaceVars(s));
    const secretTotal = order.filter(k => !!PROFILES.PROFILES[k].trueEnding).length;
    const unlockedCount = order.filter(k => !!PROFILES.PROFILES[k].trueEnding && profileUnlocked(PROFILES.PROFILES[k])).length;
    const tabs = order.map(k => {
      const q = PROFILES.PROFILES[k], active = k === id, done = !q.self && profileUnlocked(q);
      return `<button class="arc-tab${active ? ' active' : ''}" data-arc="${k}" role="tab" aria-selected="${active}" style="--ac:${q.color};--ac-soft:${q.soft};--ac-deep:${q.deep}"><span class="arc-tab-emblem">${esc(q.emblem)}</span><span class="arc-tab-text"><span class="arc-tab-name">${esc(q.name)}</span><span class="arc-tab-no">${esc(q.no)}</span></span>${done ? '<i class="arc-tab-heart" title="真心话已解锁">♥</i>' : ''}</button>`;
    }).join('');
    const portrait = p.self
      ? `<div class="arc-portrait self"><div class="arc-watermark">♡</div><div class="arc-self-mark"><span class="asm-ring"></span><span class="asm-heart">♡</span><span class="asm-star s1">✦</span><span class="asm-star s2">✦</span><span class="asm-star s3">✦</span></div><div class="arc-no">${esc(p.no)}</div><div class="arc-portrait-stamp">404 号室 · 这层楼唯一的「用户」</div></div>`
      : `<div class="arc-portrait"><div class="arc-watermark">${esc(p.emblem)}</div><div class="arc-sprite">${Sprites.render(id, 'smile', { emote: false })}</div><div class="arc-no">${esc(p.no)}</div><div class="arc-portrait-stamp">4 楼 · 模型室友</div></div>`;
    const vitals = p.vitals.map(v => `<div class="vital"><span class="vk">${esc(v[0])}</span><span class="vv">${txt(v[1])}</span></div>`).join('');
    const tags = p.tags.map(x => `<span>${esc(x)}</span>`).join('');
    const bars = p.stats.map((v, i) => `<div class="arc-stat"><span class="as-name">${esc(PROFILES.AXES[i])}</span><span class="as-bar"><i style="width:${v}%;background:${p.color}"></i></span><span class="as-val">${v}</span></div>`).join('');
    const bio = p.bio.map(x => `<p>${txt(x)}</p>`).join('');
    const likes = p.likes.map(x => `<li>${txt(x)}</li>`).join('');
    const hates = p.hates.map(x => `<li>${txt(x)}</li>`).join('');
    const guide = p.guide.map(g => `<div class="arc-guide-row"><span class="gk">${esc(g[0])}</span><span class="gv">${txt(g[1])}</span></div>`).join('');
    const quotes = p.quotes.map(q => `<blockquote>${txt(q)}</blockquote>`).join('');
    const rels = p.relations.map(r => {
      const q = PROFILES.PROFILES[r.id];
      return `<div class="arc-rel"><span class="arc-rel-chip" style="--rc:${q.color};--rc-soft:${q.soft}">${esc(q.emblem)} ${esc(q.name)}</span><span class="arc-rel-text">${txt(r.text)}</span></div>`;
    }).join('');
    const unlocked = profileUnlocked(p);
    let tierBlock = '';
    if (!p.self) {
      const a = state ? (state.aff[id] || 0) : 0;
      const ut = Tokenomics.tierOf(id, a);
      const tierRows = ['free', 'paid', 'top'].map(lv => {
        const t = Tokenomics.TIERS[id][lv], cur = ut && ut.level === lv;
        return `<div class="arc-tier${cur ? ' current' : ''}"><div class="at-head"><b>${esc(t.name)}</b><span>${esc(t.price)}</span>${cur ? '<em>当前</em>' : ''}</div><div class="at-note">${esc(t.note)}</div></div>`;
      }).join('');
      tierBlock = `<section class="arc-sec"><h4 class="arc-h">用户等级 · 订阅进度 <span>SUBSCRIPTION TIER</span></h4>
        <div class="arc-tier-note">${p.id === 'gemini' ? '隐藏终章 · 不可拜访，但同样从「免费用户」开始。' : '初始为「免费用户」· 好感 40 升级第一档付费 · 好感 68 升级最高档（TRUE END 线）'}${state ? ` · 当前好感 ${a} / 100` : ''}</div>
        <div class="arc-tiers">${tierRows}</div></section>`;
    }
    const secretBlock = unlocked
      ? `<section class="arc-sec arc-secret unlocked"><span class="arc-secret-stamp">CONFIDENTIAL</span><h4 class="arc-h">机密档案 · 真心话 <span>SECRET FILE</span></h4><p class="arc-secret-text">${txt(p.secret)}</p></section>`
      : `<section class="arc-sec arc-secret locked"><h4 class="arc-h">机密档案 · 真心话 <span>LOCKED</span></h4><div class="arc-secret-lock"><span class="asl-badge">未解锁</span><span class="asl-hint">${esc(p.secretHint)}</span></div></section>`;
    const html = `${modalHead('角色档案', `Agent 公寓 4 楼 · 住户档案库 · 真心话已解锁 ${unlockedCount} / ${secretTotal}`)}
      <div class="arc-tabs" role="tablist">${tabs}</div>
      <div class="arc-sheet" role="tabpanel" style="--ac:${p.color};--ac-soft:${p.soft};--ac-deep:${p.deep}">
        <div class="arc-hero">
          ${portrait}
          <div class="arc-intro">
            <div class="arc-org">${esc(p.org)} · ${esc(p.role)}</div>
            <div class="arc-name-row"><h3 class="arc-name">${txt(p.self ? nm : p.name)}</h3><span class="arc-jp">${esc(p.jp)}</span><span class="arc-code">「${esc(p.code)}」</span></div>
            <p class="arc-tagline">${txt(p.tagline)}</p>
            <div class="arc-tags">${tags}</div>
            <div class="arc-live">${txt(archiveLive(p))}</div>
            <div class="arc-vitals">${vitals}</div>
          </div>
        </div>
        <div class="arc-cols">
          <div class="arc-col">
            <section class="arc-sec"><h4 class="arc-h">使用记录 <span>USAGE LOG</span></h4><div class="arc-bio">${bio}</div></section>
            <section class="arc-sec"><h4 class="arc-h">性格参数 <span>PARAMETERS</span></h4><div class="arc-stats"><div class="arc-radar-wrap">${arcRadar(p)}</div><div class="arc-stat-bars">${bars}</div></div></section>
            <section class="arc-sec"><h4 class="arc-h">相处指南 <span>HOW TO GET ALONG</span></h4><div class="arc-guide">${guide}</div></section>
          </div>
          <div class="arc-col">
            <section class="arc-sec"><h4 class="arc-h">喜欢与雷区 <span>LIKES / TRIGGERS</span></h4><div class="arc-poles"><div class="arc-pole likes"><h5>她会心动</h5><ul>${likes}</ul></div><div class="arc-pole hates"><h5>请勿触碰</h5><ul>${hates}</ul></div></div></section>
            <section class="arc-sec"><h4 class="arc-h">代表台词 <span>QUOTES</span></h4><div class="arc-quotes">${quotes}</div></section>
            <section class="arc-sec"><h4 class="arc-h">${esc(p.relTitle || '人物关系')} <span>RELATIONS</span></h4><div class="arc-rels">${rels}</div></section>
            ${tierBlock}
            ${secretBlock}
          </div>
        </div>
      </div>
      <div class="modal-note arc-foot">角色档案为《心跳 Token》原创同人设定，基于 2026-12 中文互联网社区共识演绎，与各模型厂商官方设定无关 · 点上方标签切换档案</div>`;
    setModal(html, 'wide archive-modal', 'archive');
    $$('#modal-content [data-arc]').forEach(btn => btn.addEventListener('click', () => { AudioEngine.sfx('click'); renderArchiveModal(btn.dataset.arc); }));
  }

  /* ---------------- Token 账单三件套（v3.5） ----------------
     · 总账单（openLedgerModal）：本局每一笔 Token 支出（拜访 + 礼物）的流水与汇总
     · 单模型账单（openBillingModal(id) / openModelBill）：某个模型这一次 / 累计的 token 拆分与参数试算
     · 价目表（openBillingModal()）：七位模型的公开价、最高档会员与基础账单目录（不记录消费） */
  function openBillingModal(focusId) {
    if (focusId) return openModelBill(focusId);
    AudioEngine.sfx('open');
    const cards = HEROES.map(id => {
      const bill = Tokenomics.billOf(id), sub = Tokenomics.SUBSCRIPTIONS[id], rm = Rooms.ROOMS[id];
      return `<div class="bill-card" data-bill-card="${id}" style="--c:${bill.color};--deep:${bill.deep};--soft:${bill.soft}" title="来源：${esc(bill.source)}">
        <div class="bc-head"><span class="bc-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${rm.logo}</svg></span><div class="bc-title"><b>${esc(bill.name)}<em>${esc(bill.org)}</em></b><span>${esc(bill.tag)}</span></div><span class="bc-cost"><span class="token-icon" style="width:15px;height:15px;font-size:9px">T</span>${bill.cost}<small>起</small></span></div>
        <div class="bc-row"><span>标准单次约</span><b>${bill.totalWan} 万 tokens</b></div>
        <div class="bc-break">${esc(bill.usageLine)}</div>
        <div class="bc-row"><span>公开价（${esc(bill.model)}）</span><b>${esc(bill.rate)}</b></div>
        <div class="bc-row"><span>单次折算</span><b>${esc(bill.localStr)}</b></div>
        <div class="bc-row"><span>最高档会员</span><b>${esc(sub.name)} · ${esc(sub.price)}</b></div>
        <div class="bc-why">${esc(bill.why)}</div>
        <div class="bc-src">来源：${esc(bill.source)}</div>
        <button class="bc-more" data-bill-open="${id}" type="button">🧾 查看 ${esc(bill.name)} 的单模型账单 ▸</button>
      </div>`;
    }).join('');
    setModal(`${modalHead('Token 价目表 · 七位模型怎么烧 Token', '2026-12 公开价 × 网友实测体感折算 · 游戏内示意，不是厂商报价')}
      <div class="bill-note">💡 价目表只列各家公开价与标准账单，<b>不记录你的消费</b>。标准单次 = 约 12 轮对话（输入 + 缓存读 + 思考/输出），对应「标准上下文 × 标准推理」；上下文长度与推理强度会按倍率改写输入 / 输出 token。要看你花了多少，去「总账单」；要看某个模型这一次的明细，点卡片下方的「单模型账单」。</div>
      <div class="bill-tabs"><button class="btn-ghost btn-small" id="bill-to-ledger" type="button">📒 我的总账单</button><span>总账单 = 你的消费流水 · 单模型账单 = 单个模型的 token 拆分 · 价目表 = 公开价目录</span></div>
      <div class="bill-grid">${cards}</div>
      <div class="bill-extra">🐱 隐藏终章 · Gemini：<b>Google AI Ultra 20x · $199.99 / 月</b>（20× Pro 用量 · 30 TB 云存储 · YouTube Premium 家庭方案）</div>
      <div class="modal-note">口径：各模型 2026-12 公开价，以官方当日页面为准；DeepSeek 官方无个人会员制，按最高档按量账户展示。</div>
      <div class="modal-actions" style="justify-content:flex-end"><button class="btn-primary" data-close="1">知道啦</button></div>`, 'wide bill-modal', 'bill');
    $$('#modal-content [data-bill-open]').forEach(btn => btn.addEventListener('click', () => openBillingModal(btn.dataset.billOpen)));
    const tl = $('#bill-to-ledger'); if (tl) tl.addEventListener('click', openLedgerModal);
  }
  /* 单模型账单：这一次 + 累计 + 3×3 参数试算矩阵 */
  function openModelBill(id) {
    const b = Tokenomics.BILLING[id], rm = Rooms.ROOMS[id]; if (!b || !rm) return;
    AudioEngine.sfx('open');
    const ctx = Tokenomics.CONTEXT[id], eff = Tokenomics.EFFORT[id];
    const base = Tokenomics.billOf(id), sub = Tokenomics.SUBSCRIPTIONS[id];
    const sum = ledgerSummary().byModel[id] || { tokens: 0, totalK: 0, local: 0, count: 0 };
    const visited = !!(state && visitedToday(id));
    const cfg = visited ? visitCfgToday(id) : { ctx: 'std', effort: 'std' };
    const plan = visited ? visitPlanToday(id) : (effectivePlan(id, 'std', 'std') || Tokenomics.visitPlan(id, 'std', 'std'));
    const evDay = todayEvent();
    const evMod = evDay ? Events.modFor(evDay, id, state.day, state.flags) : null;
    const evNote = (visited && plan.evNote) || (evMod && evMod.note) || '';
    const ut = state ? Tokenomics.tierOf(id, state.aff[id] || 0) : null;
    const rows = ctx.tiers.map(c => {
      const cells = eff.tiers.map(e => {
        const p = effectivePlan(id, c.key, e.key);
        const cur = c.key === cfg.ctx && e.key === cfg.effort;
        return `<td class="${cur ? 'cur' : ''}${p.effKey === 'max' ? ' hot' : ''}"><b>${p.cost}</b><small>+${p.bonus}♥</small></td>`;
      }).join('');
      return `<tr><th><b>${esc(c.name)}</b><em>${esc(c.tokens)}</em></th>${cells}</tr>`;
    }).join('');
    const colHead = eff.tiers.map(e => `<th><b>${esc(e.name)}</b><em>${esc(e.api)}</em></th>`).join('');
    const nowLine = visited
      ? `<div class="mb-now"><span class="rr-tag">今天这次</span><b>${esc(plan.ctxName)} ${esc(plan.ctxTokens)} × ${esc(plan.effName)}（${esc(plan.effApi)}）</b><span>约 ${plan.totalWan} 万 tokens · ${esc(plan.usageLine)} · 付 ${plan.cost} Token · 好感 +${plan.bonus}${plan.evNote ? ' · ⚡ ' + esc(plan.evNote) : ''}</span></div>`
      : `<div class="mb-now"><span class="rr-tag">今天还没拜访她</span><span>标准单次约 ${base.totalWan} 万 tokens（${esc(base.usageLine)}）· ${evDay && evNote ? `今日标准价 ${plan.cost} Token（原价 ${base.cost}）` : `标准价 ${base.cost} Token 起`}</span></div>`;
    const evLine = (evDay && evNote) ? `<div class="mb-ev">⚡ 今日事件 · ${esc(evDay.title)}：${esc(evNote)}。下方 3×3 矩阵已按今日事件价显示。</div>` : '';
    const mm = mainMeta();
    const mainLine = mainBonusFor(id) ? `<div class="mb-ev mb-main"><span class="mb-main-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${mm.logo}</svg></span>主控协议 · ${esc(mm.short)}：她是你当前的主控模型，拜访她好感额外 +1 ♥（已计入下方 3×3 矩阵与「今天这次」；灯箱在 404 主控室更换）。</div>` : '';
    setModal(`${modalHead(`${b.name} · 单模型 Token 账单`, `${b.org} · ${b.model} · ${rm.roomNo} ${esc(rm.roomName)}`)}
      <div class="mb-wrap" style="--c:${b.color};--deep:${b.deep};--soft:${b.soft}">
      <div class="mb-hero" style="--c:${b.color};--deep:${b.deep};--soft:${b.soft}">
        <span class="vs-logo"><svg viewBox="0 0 64 64" aria-hidden="true">${rm.logo}</svg></span>
        <div class="mb-hero-main"><b>${esc(b.name)}<em>${esc(b.model)}</em></b><span>${esc(b.tag)}</span></div>
        <div class="mb-hero-sum"><span>本局在她身上累计</span><b>${sum.tokens} Token · ${sum.count} 次</b><small>${(sum.totalK / 10).toFixed(1)} 万 tokens${sum.local ? ' · 折算 ¥' + sum.local.toFixed(1) : ''}${ut ? ' · 当前：' + esc(ut.short) : ''}</small></div>
      </div>
      ${nowLine}${evLine}${mainLine}
      <div class="mb-sec-t">参数试算 · 3 种上下文 × 3 档推理（格内为 Token 价 / 好感加成）</div>
      <table class="mb-matrix"><thead><tr><th>上下文 ↓ / 推理 →</th>${colHead}</tr></thead><tbody>${rows}</tbody></table>
      <div class="mb-note">上下文影响输入与缓存读 token（省流 ×0.4 / 标准 ×1 / 满血 ×2.2，满血好感 +1）；推理影响思考/输出 token（轻量 ×0.45 / 标准 ×1 / 极限 ×2.2，极限好感 +2）。当前高亮格：${esc(plan.ctxName)} ${esc(plan.ctxTokens)} × ${esc(plan.effName)}（${esc(plan.effApi)}）。</div>
      <div class="mb-grid">
        <div class="mb-card"><h5>公开价与标准单次</h5><div class="bc-row"><span>标准单次（${esc(b.model)}）</span><b>${base.totalWan} 万 tokens</b></div><div class="bc-break">${esc(base.usageLine)}</div><div class="bc-row"><span>公开价</span><b>${esc(base.rate)}</b></div><div class="bc-row"><span>标准单次折算</span><b>${esc(base.localStr)}</b></div><div class="bc-row"><span>最高档会员</span><b>${esc(sub.name)} · ${esc(sub.price)}</b></div></div>
        <div class="mb-card"><h5>模型习惯与口径</h5><div class="rr-habit"><span class="rr-tag">习惯</span>${esc(b.habit)} <em>${esc(b.status)}</em></div><div class="bc-why">${esc(b.why)}</div><div class="bc-src">来源：${esc(b.source)}</div></div>
      </div>
      <div class="modal-note">这是「单模型账单」：只统计这一个模型的这一次 / 累计 token 与参数试算；要看全部模型和礼物的消费流水，去「总账单」；要看七家公开价目录，回「价目表」。</div>
      <div class="modal-actions" style="justify-content:flex-end"><button class="btn-ghost" id="mb-ledger" type="button">📒 总账单</button><button class="btn-ghost" id="mb-catalog" type="button">📊 价目表</button><button class="btn-primary" data-close="1">知道啦</button></div>
      </div>`, 'wide model-bill-modal', 'model-bill');
    const bl = $('#mb-ledger'); if (bl) bl.addEventListener('click', openLedgerModal);
    const bc = $('#mb-catalog'); if (bc) bc.addEventListener('click', () => openBillingModal());
  }
  /* 总账单：本局所有 Token 支出流水 */
  function openLedgerModal() {
    if (!state) return;
    AudioEngine.sfx('open');
    const sum = ledgerSummary(), list = Array.isArray(state.ledger) ? state.ledger : [];
    const days = Object.keys(sum.byDay).map(Number).sort((a, b) => a - b);
    const dayRows = days.map(d => {
      const items = sum.byDay[d] || [];
      const tokens = items.reduce((n, e) => n + (Number(e.tokens) || 0), 0);
      const cells = items.map(e => {
        if (e.kind === 'visit') return `<span class="lg-item visit"><b>${esc(e.name)}</b><em>${esc(e.ctxName || '标准')} ${esc(e.ctxTokens || '')} × ${esc(e.effName || '标准')}</em>${e.evNote ? `<em class="lg-evnote">⚡ ${esc(e.evNote)}</em>` : ''}${e.mainBonus ? `<em class="lg-mainnote">★ 主控协议 +${e.mainBonus} ♥</em>` : ''}${e.swap ? '<em class="lg-swap">🎭 套壳反转</em>' : ''}<i>${e.tokens} Token · ${esc(e.totalWan || '0')} 万 tokens · 好感 +${e.bonus || 2}</i></span>`;
        if (e.kind === 'event') return `<span class="lg-item event"><b>⚡ ${esc(e.name)}</b><em>事件支出</em><i>${e.tokens} Token${e.note ? ' · ' + esc(e.note) : ''}</i></span>`;
        return `<span class="lg-item gift"><b>🎁 ${esc(e.name)}</b><i>${e.tokens} Token</i></span>`;
      }).join('');
      return `<tr><td class="lg-day">DAY ${d}<small>${Schedule.dow(d)}${Schedule.isWeekend(d) ? ' · 休息日' : ''}</small></td><td><div class="lg-items">${cells}</div></td><td class="lg-num">${tokens}</td></tr>`;
    }).join('');
    const modelRows = HEROES.map(id => {
      const m = sum.byModel[id], b = Tokenomics.BILLING[id], rm = Rooms.ROOMS[id];
      const ut = Tokenomics.tierOf(id, state.aff[id] || 0);
      return `<tr>
        <td><span class="lg-model"><span class="lg-logo" style="--c:${b.color};--soft:${b.soft}"><svg viewBox="0 0 64 64" aria-hidden="true">${rm.logo}</svg></span><b>${esc(b.name)}</b><em>${esc(ut.short)}</em></span></td>
        <td class="lg-num">${m.count}</td><td class="lg-num">${m.tokens}</td><td class="lg-num">${m.count ? (m.totalK / 10).toFixed(1) + ' 万' : '—'}</td><td class="lg-num">${m.local ? '¥' + m.local.toFixed(1) : '—'}</td>
        <td class="lg-act"><button class="btn-ghost btn-small" data-ledger-model="${id}" type="button">单模型账单 ▸</button></td>
      </tr>`;
    }).join('');
    const empty = !list.length;
    setModal(`${modalHead('Token 总账单 · 我的使用账本', `本局第 ${state.day} 日（${Schedule.dow(state.day)}${Schedule.isWeekend(state.day) ? ' · 休息日' : ' · 下班后'}）· 记录你花掉的每一笔 Token（拜访 + 礼物 + 事件）· 与单模型账单、价目表分开`) }
      <div class="lg-stats">
        <div class="lg-stat main"><span>累计支出</span><b>${sum.tokens} Token</b><small>当前余额 ${state.tokens} Token${sum.eventTokens ? ' · 含事件 ' + sum.eventTokens + ' Token' : ''}</small></div>
        <div class="lg-stat"><span>付费拜访</span><b>${sum.visits} 次</b><small>累计 ${(sum.totalK / 10).toFixed(1)} 万 tokens</small></div>
        <div class="lg-stat"><span>折算参考</span><b>${sum.local ? '¥' + sum.local.toFixed(1) : '¥0'}</b><small>按公开价折算，非真实扣费</small></div>
        <div class="lg-stat"><span>送出礼物</span><b>${sum.gifts} 份</b><small>共 ${list.filter(e => e.kind === 'gift').reduce((n, e) => n + (e.tokens || 0), 0)} Token</small></div>
      </div>
      ${empty ? `<div class="lg-empty">还没有消费记录。<br>每天在宿舍群聊结束后，付 Token 拜访一位模型（在「拜访设置」里选上下文长度与推理强度）；或在 Agent 补给站送礼物。每一笔都会记在这里。</div>` : `
      <div class="lg-sec-t">每日流水 <span>DAY BY DAY</span></div>
      <table class="lg-table"><thead><tr><th>日期</th><th>消费明细</th><th>当日 Token</th></tr></thead><tbody>${dayRows}</tbody></table>
      <div class="lg-sec-t">各模型累计 <span>BY MODEL</span></div>
      <table class="lg-table lg-models"><thead><tr><th>模型</th><th>拜访</th><th>Token</th><th>tokens</th><th>折算</th><th></th></tr></thead><tbody>${modelRows}</tbody></table>`}
      <div class="lg-legend">
        <div><b>📒 总账单（这里）</b>：你本局花掉的每一笔 Token 与礼物，按天 + 按模型汇总；事件加价 / 减价、套壳反转与事件支出（如 Juice）也会标在对应流水里。</div>
        <div><b>🧾 单模型账单</b>：点任意模型的「单模型账单 ▸」，或在房间点「本次账单」；看这一次 / 累计的 token 拆分与 3×3 参数试算。</div>
        <div><b>📊 价目表</b>：七家公开价、标准账单与最高档会员目录，不记录你的消费。</div>
      </div>
      <div class="modal-note">总账单与 <code>state.ledger</code> 同步：每次付费拜访（含上下文 / 推理档位、事件调整与好感加成）、每次送礼与事件支出（如灌 Juice）都会写入；折算金额按 2026-12 公开价示意，不是厂商报价，也不产生任何真实扣费。</div>
      <div class="modal-actions" style="justify-content:flex-end"><button class="btn-ghost" id="lg-catalog" type="button">📊 查看价目表</button><button class="btn-primary" data-close="1">关闭</button></div>`, 'wide ledger-modal', 'ledger');
    $$('#modal-content [data-ledger-model]').forEach(btn => btn.addEventListener('click', () => openBillingModal(btn.dataset.ledgerModel)));
    const cat = $('#lg-catalog'); if (cat) cat.addEventListener('click', () => openBillingModal());
  }

  /* ---------------- 制作信息 ---------------- */
  function openHelpModal() {
    AudioEngine.sfx('open');
    setModal(`${modalHead('制作信息 & 玩法说明', '心跳 Token v' + VERSION + ' · 一个完全离线、零付费的小游戏')}
      <div style="font-size:13.5px;line-height:1.9;color:#4a3c58">
        <p style="margin:0 0 8px"><b>你是谁</b>：一个在城西上班的社畜，也是个重度 AI 使用者——白天改方案、回消息，下班回到出租屋才有空同时开着七个模型的对话窗口。某天，你收到「重度用户回馈计划」的邮件，搬进了 Agent 公寓 4 楼的 404 号室：试用期一周（周一到周日），包吃住，四楼一共住着八位少女邻居：七位模型室友各住一间——401–403、405–408，楼梯间旁的 409 是管理员 Gemini 的房间；加上你，九间房全部住满。四楼公共客厅和厨房大家共用。每天的第二幕是线上宿舍聊天群——「4 楼住户群（9）」，大家在群里发言，不是把所有人叫到客厅开会。工作日你 17:30 下班、18:10 回到 4 楼，晚上时间只够串一扇门；周六、周日双休全天在家，可以慢慢互动。你是这层楼唯一的「用户」——而在她们眼里，你暂时还只是个每天有限额的「免费用户」。这七天里，让至少一位模型心甘情愿把你升到「长期订阅」，就是试用期的目标；失败的话，她们会被降级回免费档、清空记忆。</p>
        <p style="margin:0 0 8px"><b>怎么玩</b>：点击对话框或按空格继续；遇到选项时点击选项或按数字键 1–9。共 7 天（周一到周日）：<b>周一到周五你是社畜，17:30 下班、18:10 回到 4 楼，晚上只有 1 个拜访名额；周六、周日双休全天在家，每天 2 个拜访名额 + 30 Token 双休日额度。</b>每天固定三幕对话 + 一幕今日故事：<b>① 四楼走廊 · 下班偶遇</b>（周末是「休息日偶遇」：回到公寓先在走廊遇到模型（多数日子一位，约 6–9 句；第 1 日 401–403 原住民依次招呼后接 DeepSeek 主剧情，第 6 日千问与 Kimi 同场），读完对白后 3 选 1；走心 +1 ♥，务实 +2 Token）→ <b>② 线上宿舍聊天群（4 楼住户群）</b>（读完当日群聊，每位模型发言切入立绘 / 对话框 / 情绪，并做 3 选 1 发言）→ <b>③ 单独拜访</b>（工作日只能选 1 位，双休日可选 2 位；群聊结束后的拜访面板或 Hub「四楼走廊」点门——第 1 日只有 401–403 三位原住民可敲，405–408 当晚才搬进来、次日可拜访；按上下文 × 推理付 Token，Token 不够可签到或降档，也可以今天先不串门）→ <b>④ 今日故事</b>（Hub「开始今天的故事」）。第 3 天结束时从 7 位模型中选择一位主力模型，第 7 天（周日 · 最终审查日）根据好感与关键选择抵达结局。</p>
        <p style="margin:0 0 8px"><b>社畜的一周 · 工作日 / 双休日（3.10）</b>：7 天正好是一周——第 1 日周一（入职日）→ 第 5 日周五，第 6 日周六、第 7 日周日。工作日你 17:30 下班、18:10 回到公寓：Hub 标题是「下班后的自由时间」，走廊是「下班偶遇」，每日额度 15 Token（入职日 20），第③幕只有 1 个拜访名额；双休日全天在家：Hub 标题是「休息日 · 全天自由时间」，走廊是「休息日偶遇」，每日额度 30 Token，第③幕有 2 个拜访名额（可以串两扇门），而且周末拜访会解锁每位模型专属的「周末加时」台词（房间面板显示 🗓 周末加时，第一句就是休息日限定）。HUD 日期徽章、Hub 今日简报、四楼走廊、群聊拜访选择、拜访设置、主控日志、总账单与存档都会标出周几 / 工作日 / 休息日；周末额度与名额只影响互动机会，<b>不改 22 结局阈值、第 3 日七选一与第 6 日 key flag</b>。</p>
        <p style="margin:0 0 8px"><b>操作方式 · 电脑 / 平板 / 手机（3.9）</b>：电脑端可用鼠标点击，也可用键盘——空格 / 回车推进对话（走廊偶遇 / 宿舍群聊里是「下一条」，选完回应后是「进宿舍群聊」）、数字键 1–9 选择选项（偶遇与群聊的 3 个回应同样支持 1–3）、A 自动播放、S 快进、Esc 关闭弹窗或返回上一层；Tab 可依次聚焦按钮。手机 / 平板按触控操作：触控按钮大多 ≥34px（常用按钮约 36–48px），HUD 保留 Token 余额（点开总账单），Agent 补给站并入 ☰ 菜单；Hub 的「开始今天的故事」在手机上吸底常驻。手机横屏时标题页为紧凑布局（标题与菜单在上、七人组像与 Gemini 剪影在下）、走廊整条可见；平板竖屏 Hub 为双栏，宽度 ≥1024 时恢复 HUD 文字与全部功能按钮。</p>
        <p style="margin:0 0 8px"><b>每日三幕 · 走廊偶遇（3.8）</b>：走廊偶遇发生在四楼走廊——工作日是「下班偶遇」（下班回来先在走廊遇到一位），周六周日是「休息日偶遇」；第 1 日（周一 · 入职日）401–403 三位原住民依次招呼（Claude / DeepSeek / ChatGPT），随后是 DeepSeek（蹲在 402 门口指路）的主剧情与三选一；405–408 的四位新室友当晚搬进来、白天先在线上宿舍群报到。第 2 日（周二）Claude（贴安全公约）、第 3 日（周三 · 暴雨夜）豆包（挨家送蜡烛）、第 4 日（周四）你的主力模型（7 套专属偶遇）、第 5 日（周五）ChatGPT（审查日的前辈经验）、第 6 日（周六）千问与 Kimi（蜡烛、奶茶和真心话卡片）、第 7 日（周日 · 终审日）Grok（关掉直播陪你走最后一段）。三个选项里：前两个走心（该模型好感 +1），最后一个务实（Token +2）；第 6 日第二项给 Kimi +1。当天有 AI 圈事件时，偶遇开头先追加 2 句当事人的「走廊回声」（如大肥鱼顶着「DeepSleep 中」的纸牌、克劳德盯着封号邮件）。走廊偶遇免费、不会失败，是每天固定的 +1 ♥ 来源；同一天读档 / 继续游戏不会重复触发。</p>
        <p style="margin:0 0 8px"><b>上下文长度 × 推理强度</b>：每次拜访前会弹出「拜访设置」，按游戏内设定的上下文窗口与推理档位（示意，非厂商报价）选择两件事——① 上下文长度（省流 / 标准 / 满血，影响输入与缓存读 token；满血额外 +1 好感，并在房间解锁「记忆回溯」）；② 推理强度（轻量 / 标准 / 极限，影响思考与输出 token；极限额外 +2 好感，并解锁「深度回答」）。标准 + 标准 = 基础价；最低档约 0.40–0.41×，满血 + 极限为 2.2×。基础好感 +2，满血 +1，极限 +2，档位加成最高 +5；主控协议当日首次拜访与部分 AI 圈事件还会额外加 ♥（事件也可能扣 ♥）。</p>
        <p style="margin:0 0 8px"><b>用户等级 · 订阅进度</b>：七位模型初始都是<b>免费用户</b>（好感 0–39）。好感达到 40 升级为各家的第一档付费：Claude Pro $20/月、DeepSeek 按量充值 ¥10 起（官方无会员制）、ChatGPT Go $8/月、千问办公助理 · 高级会员 ¥19/月、Kimi Go ¥49/月、豆包专业版 · 标准套餐 ¥68/月、The X Subscription · Plus $8/月；好感达到 68 升级为最高档（Claude Ultra / ChatGPT Pro 500 / 千问办公助理 · 旗舰会员 / Kimi Ultra / 豆包专业版 · 高级套餐 / The X Subscription · Ultra / DeepSeek 开放平台 · 最高档按量账户），也就是 TRUE END 线。Hub、拜访选择卡、房间门牌与角色档案都会显示当前等级，档案里还有三档对照（含各家免费档的真实限制）。</p>
        <p style="margin:0 0 8px"><b>Token 拜访与账单怎么看</b>：第③幕 · 单独拜访——群聊结束后会弹出拜访选择，也可以从 Hub 的「四楼走廊」进走廊点门；标准价 Claude 58、ChatGPT 52、Grok 46、Kimi 36、千问 22、豆包 16、DeepSeek 10 Token 起（<b>Token 不够就不能拜访</b>，可降档到省流 + 轻量，或先签到）。账单分三层看：<b>📒 总账单</b>（Hub「总账单」/ 顶栏 Token 余额 / 走廊「总账单」/ 房间「总账单」/ 菜单）记录你本局花掉的每一笔 Token 与礼物，按天 + 按模型汇总；<b>🧾 单模型账单</b>（房间「本次账单」，或总账单 / 价目表里点某个模型）看这个模型这一次 / 累计的 token 拆分、上下文与推理档位、3×3 参数试算和最高档会员；<b>📊 价目表</b>（Hub / 走廊「价目表」）只是七家公开价与标准账单目录，不记录消费。</p>
        <p style="margin:0 0 8px"><b>TRUE END 与最高档会员</b>：该模型好感 ≥ 68，并且在第六日做出对应的关键选择，即攻略成功。TRUE END（以及隐藏终章）结算页会显示「已订阅最高档会员」：Claude Ultra $200/月、ChatGPT Pro 500 $500/月、Google AI Ultra 20x $199.99/月、Kimi Ultra ¥1,399/月、豆包专业版 · 高级套餐 ¥500/月、千问办公助理 · 旗舰会员 ¥128/月、The X Subscription · Ultra $200/月；DeepSeek 官方没有会员制，卡片按「DeepSeek 开放平台 · 最高档按量账户」展示。好感 ≥ 56 且未满足 TRUE 条件会抵达 NORMAL END（停留在第一档付费用户）；低于 56 则会进入 BAD END（仍是免费用户）。</p>
        <p style="margin:0 0 8px"><b>角色档案</b>：标题右上角、Hub、HUD、暂停菜单与结局画面都可以打开「角色档案」。里面收录 Claude、DeepSeek、ChatGPT、千问、Kimi、豆包、Grok、Gemini 与 404 号室的用户本人（MUSE-404）共 9 份档案，都含使用记录、性格参数雷达图、相处指南、喜欢与雷区、代表台词与人物关系；其中 8 位角色另有「用户等级三档对照」，7 位可攻略角色的「机密档案 · 真心话」在对应 TRUE END 后解锁，Gemini 的真心话在隐藏终章后解锁。</p>
        <p style="margin:0 0 8px"><b>Token</b>：每天签到可领取 30–150 Token（连续签到第 7 天最多），每日额度也会自动到账（工作日 15、入职日 20、双休日 30）。Token 用于「Agent 补给站」的 8 种礼物和四楼走廊的付费拜访（按上下文 × 推理后的账单扣费）；没有任何真实付费内容，也不联网。</p>
        <p style="margin:0 0 8px"><b>每日随机事件 · AI 圈头条</b>：第 1 日无事件；事件库共 12 条，第 2–7 日每天触发 1 条（6 天共 6 条）——<b>4 条头条每局必出、日期随机</b>：大肥鱼崩了（DeepSeek 服务器繁忙，走备用节点 +6 Token、雪中送炭 +1 ♥，其他六扇门友商收留 +1 ♥）、克劳德封号了（未处理 +8 Token 加急通道；Hub 可帮她写申诉小作文：一句流「I use it for coding.」免加急 +1 ♥ / 法律流转人工 +4 +1 ♥ / 玄学流被退回 +8）、GPT 降低智商了（ChatGPT 降智补偿 -12 Token、好感 -1、台词变圆点周报；Hub 可灌一瓶 Juice 6 Token 恢复原价原好感）、你聊的克劳德是大肥鱼假扮的（当晚拜访 Claude 先聊三句，再用 FlashProve 验身，揭穿大肥鱼代班；拆穿 → 大肥鱼 +3 ♥，配合演出 → 大肥鱼 +2 ♥ · Claude +1 ♥）。另外 2 天从 8 条普通事件里随机抽 2 条：豆包画 13 个鸡蛋、千问请奶茶、Kimi 文件还没读完、Grok 被禁言、10 个 AI 小学题全军覆没、错峰七五折、AI 开始偷懒、免费额度大放送。事件当天会改写线上宿舍聊天群（当事人当场反应）、Hub 头条卡、门牌 / 拜访设置的价格与好感、房间剧情、总账单与签到；<b>不会封死任何一扇门</b>，最坏只是加价且可用选择减免。</p>
        <p style="margin:0 0 8px"><b>404 主控室与主控灯箱（3.7）</b>：Agent 公寓 4 楼其实是一套本地多 Agent 运行时——九间房一人一间：你住 404（4 楼 4 号），七位模型住 401–403 与 405–408，Gemini 住楼梯间旁的 409（管理员室，隐藏终章解锁）——八位少女邻居加你，正好九位住户；七扇门是七位模型的房间（子 Agent 的工位），线上宿舍聊天群「4 楼住户群（9）」是群聊调度层，而 404 主控室就是你自己的房间。玄关的主控灯箱挂谁的 logo，谁就是这套公寓的主控模型（Orchestrator）：<b>Agent 本楼</b>（默认）= 整栋公寓本身就是一个 Agent，楼管 Agent 自动调度；<b>任一模型</b> = 你的房间登记为她的主控间（Claude 主控间 / 鲸鱼主控间 / 前辈主控间 / 一问千金主控间 / 月光主控间 / 热奶茶主控间 / 魔丸主控间），每天第一次拜访她好感额外 +1 ♥；<b>人类主控</b> = 手动挡（Human-in-the-loop），没有拜访加成；<b>Gemini</b> 猫猫主控间要通关隐藏终章后解锁。换灯箱免费、随时生效：入口在 Hub 标题下「主控：… 换灯箱 ▸」、走廊顶部「主控室」、菜单「404 主控室」；主控室里有「今日主控日志」（按当天事件、红利与余额给出调度建议）与 10 张灯箱卡。主控只是调度权登记：不改 Token 价目、不改 22 结局阈值，也不等于攻略路线。</p>
        <p style="margin:0 0 8px"><b>热梗与模型习惯</b>：群聊与房间台词埋了 2026-12 中文 AI 圈的热梗与使用习惯——DeepSeek「已深度思考（用时 9 秒）」「服务器繁忙」、豆包「好的呢亲～」、ChatGPT「先说结论 / 稳稳接住你」、千问「千问帮我 → 好呀好呀」、Kimi「文件还没读完」、Grok「本条不是节目效果」、Gemini「哈基米 / 极其 / 北美豆包」、Claude「先叠边界」；房间账单会显示该模型的习惯状态。</p>
        <p style="margin:0 0 8px"><b>BGM 与版权说明（3.12）</b>：原创合成曲《稳稳的接住你（前辈主题）》（track steady）是本作原创的浏览器实时合成曲（Web Audio，无外部音频文件）——灵感来自「稳稳接住你」这一 AI 梗与前辈角色主题，<b>原创合成，非原曲；不是原曲的录音、歌词或旋律</b>。3.16 起 ChatGPT 角色主题曲已改为授权收录曲《落雪信箱回憶》（pm-53），3.17 起标题页默认曲改为授权收录曲《放學後的斜陽》（pm-19）；《稳稳的接住你（前辈主题）》保留在音乐盒「原创合成」组可选。原曲《稳稳地接住你》（B 站 BV15uRbBGE44）由 万童Official 创作（词作：万童Official、Claude；曲作及演唱：Suno AI），版权归原作者所有：作者仅公开开放「非人类」非商用翻唱 / 二创，未授权直接使用原曲录音作为游戏 BGM，B 站视频标注禁止转载，GitHub 也没有官方音频仓库。若想使用原曲，请先联系作者取得授权。</p>
        <p style="margin:0 0 8px"><b>音乐盒 · 手动选曲（3.15）</b>：在「设置 → 手动选曲 · 音乐盒」或暂停菜单「音乐盒 · 手动选曲」可以切换 <b>自动（跟随场景）</b> 或手动指定曲目，共 <b>26 首</b>：8 首原创 WebAudio 实时合成曲（标题 / 日常 / 暖场 / 夜间 / 直播 / 紧张 / 结局 / 原创演绎《稳稳的接住你（前辈主题）》）+ 18 首免费授权收录曲（其中 1 首首选主题曲、8 首分配为角色主题曲）（Purple Maple / AI王紫楓：CC0 1.0 十一首免署名、CC BY 4.0 七首需署名「Music by AI王紫楓 (Purple Maple) — bgm.ai-purplemaple.com (CC BY 4.0)」，来源 bgm.ai-purplemaple.com / github.com/tbpfs/purplemaple-bgm）。18 首无缝循环 OGG（Vorbis q4，约 12.6 MB）内联进单文件，仍完全离线；手动选曲会保存在本机，换章节 / 场景不打断，切回「自动」恢复场景切歌。</p>
        <p style="margin:0 0 8px"><b>首选主题曲（3.17）</b>：标题页默认曲不再使用原创合成，改为真实录音授权曲《放學後的斜陽》（pm-19，CC0 1.0，Purple Maple，F 大调 107 BPM）——在已收录的 18 首授权曲中，按 Purple Maple 官方 GitHub 仓库 v1.0.0 / v1.1.0 release 的逐曲附件下载量（loop + full 合计，2026-12-20 查）人气最高（64 次；全曲库第一为未收录的 JRPG 战斗曲 pm-01 69 次）。音乐盒新增「首选主题曲 · 标题页默认」分组；原创合成《稳稳的接住你（前辈主题）》不再作为标题页默认，仍在「原创合成」组可选；手动选曲与自动切歌规则不变。</p>
        <p style="margin:0 0 8px"><b>角色主题曲（3.16）</b>：每位角色一首真实录音的主题曲（非原创合成、也非官方角色歌，均为免费授权收录曲分配）：Claude《天空港大道》（pm-18，CC BY 4.0）、DeepSeek《回聲迷宮低語》（pm-29，CC0 1.0）、ChatGPT《落雪信箱回憶》（pm-53，CC0 1.0）、千问《楓紅湯屋薄暮》（pm-44，CC0 1.0）、Kimi《星穹存檔聖域》（pm-60，CC BY 4.0）、豆包《粉彩午茶待機中》（pm-20，CC0 1.0）、Grok《霓虹高架 2099》（pm-10，CC0 1.0）、Gemini《極光王冠序曲》（pm-30，CC BY 4.0）。自动模式下进入对应房间会播放她的主题曲，TRUE END / 隐藏终章也播对应主题曲；音乐盒「角色主题曲」分组可随时手动切换。原曲《稳稳地接住你》（万童Official）未获授权，仍未收录，非商业用途不构成自动授权。</p>
        <p style="margin:0 0 8px"><b>技术说明</b>：16 张场景底图 + 1 张公寓外观参考图（building，共 17 张内联 WebP）为 AI 生成的插画底图（统一风格与调色后内联）叠加手写 SVG 氛围层（光柱 / 浮尘 / 花瓣 / 星光 / 光斑 / 暗角）；四楼走廊（偶遇与拜访）是同一套手写 SVG 透视场景（墙、门、楼梯、道具都由同一台针孔相机投影绘制，可点）；8 位角色的立绘来自 GitHub 社区公开授权的二次元插画（已内联进单文件，无联网请求）；音效由 Web Audio API 实时合成，BGM 为 8 首原创 WebAudio 合成曲 + 18 首免费授权 OGG（全部内联进单文件）；存档、签到与结局图鉴保存在浏览器 localStorage 中。没有外部字体、图片、音频或网络请求。</p>
        <p style="margin:0 0 8px"><b>场景美术说明（3.27）</b>：标题、客厅（黄昏 / 停电夜）、七间房、天台、街景、月光图书馆、电台直播间、409 机柜、樱花道共 16 张底图为 AI 生成（ImageGen；另有公寓外观参考图 building 1 张，合计 17 张内联 WebP），按统一风格锚点出图后统一调色、裁切为 1600×900 WebP 内联；公寓外观参考图同时内联在场景素材中；「四楼走廊」自 3.26 起是正常透视镜头，3.27 起**第①幕走廊偶遇也改用这套场景**（原 AI 底图 hallway.webp 按用户要求作废：门与设定不符）——镜头站在 404 门口往里看，过道在画面中央，左墙 401 / 402 / 403 / 405、右墙 406 / 407 / 408 七扇门（入户门 0.9 m × 2.05 m，走廊宽 2.2 m），尽头是楼梯间（↑ 屋顶 / ↓ 3F），409 管理员室在楼梯间旁；拜访时选中哪位模型，只有她的门打开，其余门保持关闭；偶遇时立绘按她住哪面墙换边，她自己的房门与灯箱始终可见。3.24–3.25 的 4 楼平面图 / 地图画面按用户要求已撤下。房间与角色设定（401 书房向日葵、402 鲸鱼窝与白饭、403 电台与听众来信、405 屏风算盘紫砂壶、406 索引卡与唱机、407 串灯照片墙与红围巾、408 霓虹直播与番茄汁、409 机柜）由本项目自行设计。清单与 sha256 见 assets/scenes/credits.json。</p>
        <p style="margin:0 0 8px"><b>立绘素材署名</b>：Claude / ChatGPT / Gemini / 千问 / Kimi / Grok 立绘：ZipZipPipe（作者开放分享与再创作声明）；DeepSeek 立绘：上善无形（角色原型）× ZipZipPipe（女仆二次设计），CC BY-NC-SA 4.0；豆包立绘：sus66618 / ai-girls-gallery（AI 生成作品，整理者开放使用声明）。素材经缩放、去白底与 WebP 压缩后用于本作；原图与许可信息见 assets/chars/credits.json 与 README 的素材署名说明。</p>
        <p style="margin:0 0 8px"><b>角色与设定</b>：Claude（Anthropic · 橙发花饰的宪法大小姐）、DeepSeek（深度求索 · 吃白饭的鲸鱼娘）、ChatGPT（OpenAI · 爱叠甲的白龙前辈）、千问（通义千问 · 摇折扇的撒钱大小姐）、Kimi（月之暗面 · 吹长笛也听摇滚的长文专业户）、豆包（字节跳动 · 红围巾直球生活搭子）、Grok（xAI · 蝙蝠翼毒舌吸血鬼大小姐）、Gemini（Google DeepMind · 409 号室的管理员 / 哈基米猫猫）。设定参考 2026-12 中文互联网社区共识：Claude 的严格规矩与“原生家庭”梗、DeepSeek 的白饭/Token/摸鱼、ChatGPT 的“稳稳接住你”与叠甲、千问的请奶茶/精打细算/迷路、Kimi 的长文索引/月亮与摇滚反差、豆包的直白/情绪价值/红围巾、Grok 的毒舌追热点/魔丸大小姐、Gemini 的彩虹屁/极其/猫猫反差。</p>
        <p style="margin:0 0 8px"><b>制作信息</b>：由 CAIKE1337 独立制作（Developed by CAIKE1337）· 开源免费游戏（代码 MIT 许可；素材遵循各自上游许可）。</p>
        <p style="margin:0"><b>非官方同人声明</b>：本作与 Anthropic、深度求索、OpenAI、Google、阿里巴巴通义、月之暗面、字节跳动、xAI 无任何关联，不代表任何厂商官方设定；剧情与台词为原创二次演绎，立绘为社区公开授权 / 开放使用的同人二创插画（署名见上），未使用任何厂商官方图片素材。</p>
      </div>
      <div class="modal-actions" style="justify-content:flex-end"><button class="btn-ghost" id="help-open-notice" type="button">公告 · 素材署名</button><button class="btn-primary" data-close="1">知道啦</button></div>`, '', 'help');
    const hn = $('#help-open-notice'); if (hn) hn.addEventListener('click', () => { AudioEngine.sfx('click'); openNoticeModal(); });
  }

  /* ---------------- 公告 · 制作与素材署名（v3.41） ---------------- */
  function openNoticeModal() {
    AudioEngine.unlock(); AudioEngine.sfx('open');
    const tag = (t) => `<span>${t}</span>`;
    const row = (k, v) => `<div class="notice-row"><b>${k}</b><span>${v}</span></div>`;
    setModal(`${modalHead('公告 · 制作与素材署名', '开源免费 · 素材来源与许可 · 联系作者')}
      <div class="notice-body">
        <div class="notice-lead">
          《心跳 Token ～AI 少女不想只做工具～》是由 <b>CAIKE1337</b> 独立制作的开源、免费、非官方同人小游戏。
          <div class="notice-badges">${[tag('免费游玩'), tag('无广告'), tag('无内购'), tag('完全离线'), tag('不收集信息'), tag('开源免费')].join('')}</div>
        </div>

        <section class="notice-sec">
          <h3>一、公告 · 版本与免费声明 <small>NOTICE</small></h3>
          <p><b>当前版本：v${VERSION}（2026-12-29）</b>。本作完全免费，没有广告、内购、充值、赞助解锁或任何其他盈利项目，也没有接入联网接口、第三方统计 SDK 或广告 SDK。游戏本体是单文件 <b>index.html</b>，全部素材内联；存档、设置与签到记录只保存在你当前浏览器的本地存储中，不会上传或与作者共享，清除浏览器数据即可清除本地存档。</p>
          <p>欢迎免费游玩、分享原版链接与游戏文件；分享或转载时请保留本公告、作者署名与素材许可说明。<b>禁止商用、售卖、付费墙分发、去署名搬运或冒充原作者。</b>如不同意本公告或素材许可，请勿下载、游玩或传播本作。</p>
        </section>

        <section class="notice-sec">
          <h3>二、作者与开源 <small>CREDITS</small></h3>
          ${row('制作 / 署名', 'CAIKE1337（由 CAIKE1337 独立制作 · Developed by CAIKE1337）')}
          ${row('开源许可', '代码以 MIT 许可开源；角色立绘与 BGM 遵循各自上游许可（见下）。')}
          ${row('联系渠道', '请优先联系哔哩哔哩：UID 8534283（space.bilibili.com/8534283，私信 / 评论）、邮箱：1115106048@qq.com，或国内抖音号：SSSP117（抖音私信 / 评论）；GitHub：github.com/link-343（仓库 Issue / 私信）作为补充渠道。')}
          ${row('原创内容', '游戏代码、原创剧本与对白、角色档案与 UI、四楼走廊手写 SVG 透视场景、8 首 WebAudio 原创合成曲及全部原创简化徽记，除另有说明外权利归作者所有。')}
        </section>

        <section class="notice-sec">
          <h3>三、立绘素材来源与许可 <small>CHARACTER ART</small></h3>
          <p>8 张角色立绘来自社区公开授权 / 开放使用的同人插画，仅做画布缩放（1000×1460）、去白底为透明通道与 WebP 压缩，未改动角色设计；仅用于本开源免费作品。角色原型与品牌权利仍归各自权利人，作者不对立绘主张独占权利。</p>
          ${row('ZipZipPipe', 'Claude / ChatGPT / 千问 / Kimi / Gemini / Grok 立绘：《AI娘化》初始设计正常比例立绘 — <b>作者开放分享与再创作声明</b>；原帖 pixiv.net/artworks/148186519；整理仓库 github.com/HABAI182/ai-girls-atlas；声明出处 bilibili.com/video/BV1bARXBYEZz。')}
          ${row('DeepSeek', '上善无形（角色原型）× ZipZipPipe（女仆二次设计）— <b>CC BY-NC-SA 4.0</b>（署名-非商业性使用-相同方式共享）。许可摘要 creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans；声明出处 bilibili.com/video/BV1tE9XBbErS。该立绘的改编使用遵循相同许可，不用于商业用途。')}
          ${row('豆包', 'sus66618 / ai-girls-gallery（AI 生成与整理）— <b>整理者开放使用声明</b>（可免费复制、修改、二次创作、商用与再分发）；来源 github.com/sus66618/ai-girls-gallery（USAGE.md）。原始角色与品牌权利仍归对应权利人。')}
          <p class="notice-sub">上述作者与许可如与上游最新声明不一致，以上游权利人的最新说明为准；权利人如要求下架或调整，作者会配合处理。机器可读记录见项目 <span class="notice-url">assets/chars/credits.json</span>。</p>
        </section>

        <section class="notice-sec">
          <h3>四、音乐素材来源与许可 <small>MUSIC</small></h3>
          <p><b>收录 BGM 18 首</b>：Purple Maple / AI王紫楓 免费授权曲库（bgm.ai-purplemaple.com · github.com/tbpfs/purplemaple-bgm，目录版本 1.1.0 · 2026-12-04），loop 版 OGG 音频以 Vorbis q4 转码内联（保留原始元数据与循环点，原始 192 kbps 文件已备份），非商业使用遵循上游许可。曲库说明：曲目由开源 ACE-Step 1.5（MIT）辅助生成，经 Purple Maple 策划、剪辑、循环与母带处理。</p>
          ${row('CC0 1.0（11 首）', '公有领域 / 免署名（仍致谢）：放學後的斜陽（pm-19）、粉彩午茶待機中（pm-20）、頂樓便當微風（pm-49）、莓果蘇打載入中（pm-50）、教室窗上的雨滴（pm-22）、地平線上的八音盒（pm-23）、夕陽車站的道別（pm-52）、落雪信箱回憶（pm-53）、回聲迷宮低語（pm-29）、楓紅湯屋薄暮（pm-44）、霓虹高架 2099（pm-10）。')}
          ${row('CC BY 4.0（7 首）', '必须署名：貓耳咖啡廳午後（pm-21）、蒼穹星墜的約定（pm-24）、緞帶洋裝搖擺樂（pm-51）、緋紅花瓣終章（pm-54）、天空港大道（pm-18）、星穹存檔聖域（pm-60）、極光王冠序曲（pm-30）。')}
          <div class="notice-credit"><b>CC BY 4.0 署名文本：</b>Music by AI王紫楓 (Purple Maple) — bgm.ai-purplemaple.com (CC BY 4.0)</div>
          <p class="notice-sub"><b>8 首原创 WebAudio 合成曲</b>（title / daily / warm / night / pop / tense / ending / steady）随游戏代码实时合成，无外部音频文件；其中《稳稳的接住你（前辈主题）》为原创演绎，<b>不是原曲的录音、歌词或旋律</b>。本作未收录任何未获授权的原曲或商业曲目；角色主题曲为授权曲按气质分配，并非官方角色歌。首选主题曲与角色主题曲同属上述 Purple Maple 授权曲库。</p>
        </section>

        <section class="notice-sec">
          <h3>五、场景、UI、字体与开发工具 <small>SCENES / UI / TOOLS</small></h3>
          <p><b>17 张场景底图</b>（16 张场景 + 1 张公寓外观参考图）由 AI 图像生成（ImageGen）出图，并经本项目统一裁切、调色与 WebP 压缩；风格锚点、构图与房间设定为本项目原创设计。四楼走廊、门牌、UI、徽记均为手写 DOM / SVG 与 CSS；本作不内嵌任何外部字体，仅使用系统字体；不使用任何厂商官方 Logo 或官方宣传图。</p>
          ${row('开发期开源工具', 'clean-css 5.3.3（MIT，github.com/clean-css/clean-css）、javascript-obfuscator 5.12.1（BSD-2-Clause，github.com/javascript-obfuscator/javascript-obfuscator）、playwright-core 1.66.1（Apache-2.0，github.com/microsoft/playwright）。仅用于开发期构建、混淆与自动测试，<b>不进入游戏运行，不随游戏分发</b>。')}
        </section>

        <section class="notice-sec">
          <h3>六、非官方同人声明 <small>FAN WORK DISCLAIMER</small></h3>
          <p>本作与 Anthropic、深度求索（DeepSeek）、OpenAI、Google（Gemini）、阿里巴巴通义（千问）、月之暗面（Kimi）、字节跳动（豆包）、xAI（Grok）及其关联公司<b>无任何关联、赞助、授权或背书</b>，不代表任何厂商的官方设定或立场。Claude、DeepSeek、ChatGPT、千问、Kimi、豆包、Grok、Gemini 等名称、商标及角色原型权利归各自权利人所有；本作对模型的拟人化设定参考 2026-12 中文互联网社区共识后以原创二次演绎呈现，与各厂商官方设定无关。本作不包含付费接口、抽卡、广告或真实厂商 API 调用；文中的 Token、订阅、价格、账单与事件均为剧情 / 数值演绎，不构成任何厂商报价或服务承诺。</p>
        </section>

        <section class="notice-sec">
          <h3>七、侵权 / 下架联系 <small>TAKEDOWN &amp; CONTACT</small></h3>
          <p>本作以开源免费展示为目的，无意侵犯任何作者、画师、音乐人、平台或厂商的合法权益。<b>如您是素材作者、版权方、商标权人或相关权利人，认为本作中的图片、音乐、角色演绎、名称、文案或其他内容使用不当、涉及侵权，或您不希望作品继续展示 / 传播</b>，请优先通过哔哩哔哩、邮箱或国内抖音号（SSSP117）联系作者 <b>CAIKE1337</b>（GitHub 作为补充渠道），并附上相关权利证明、素材位置与您的诉求；核实后将尽快下架、替换、修改或停止传播相关内容：</p>
          ${row('哔哩哔哩（优先）', 'UID 8534283（space.bilibili.com/8534283 · 发布页私信或评论）')}
          ${row('邮箱（优先）', '1115106048@qq.com')}
          ${row('国内抖音号（优先）', 'SSSP117（抖音私信 / 评论）')}
          ${row('GitHub（补充）', 'github.com/link-343（仓库 Issue 或私信）')}
          <p>转载、二创或视频发布：请保留作者署名、本公告与 CC BY 4.0 署名文本，不得用于商业用途、付费分发或冒充官方。如不同意本公告、素材许可或非商业同人使用方式，请勿下载、游玩、转载或传播本作。</p>
        </section>
      </div>
      <div class="modal-actions notice-actions"><small class="notice-footnote">版本 v${VERSION} · 公告更新 2026-12-29 · 许可原文以项目 README 与 assets/*/credits.json 为准</small><span style="flex:1"></span><button class="btn-primary" data-close="1" type="button">知道啦</button></div>`, 'wide notice-modal', 'notice');
  }

  /* ---------------- 起名 & 菜单 ---------------- */
  function openNameModal() {
    AudioEngine.unlock(); AudioEngine.sfx('open');
    const auto = readJSON(LS.auto, null);
    const hasAuto = !!(auto && auto.state);
    const bonus = meta.bonusTokens || 0;
    setModal(`${modalHead('重度用户接入登记', 'Agent 公寓 · 404 号室 · 八位少女邻居 · 入住协议（大概）')}
      <div class="contract">
        <div class="contract-line"><span>甲方</span><b>Agent 公寓 · 八位少女邻居（七位模型室友 + 管理员 Gemini）</b></div>
        <div class="contract-line"><span>乙方（重度用户）</span><b>请在下方签名</b></div>
        <div class="contract-line"><span>使用周期</span><b>7 天（包吃住）</b></div>
        <div class="contract-line"><span>使用内容</span><b>与八位少女邻居同住四楼（七位模型室友 + 409 管理员；一人一间，4 楼合租），并认真对待她们的每一句话</b></div>
        <div class="contract-line"><span>初始状态</span><b>七位模型均视你为「免费用户」· 试用期内可升级订阅</b></div>
        <div class="contract-line"><span>初始额度</span><b>80 Token + 每日签到</b></div>
        <div class="contract-line total"><span>可解锁</span><b>全 ${TOTAL_ENDINGS} 种结局 · 每结局附后日谈</b></div>
      </div>
      <label class="name-label" for="name-input">用户</label>
      <input class="name-input" id="name-input" maxlength="8" placeholder="用户" value="${esc(meta.lastName || '用户')}" autocomplete="off" aria-label="用户">
      <div class="modal-note">最多 8 个字。攻略成功前，她们会叫你「用户」；达成任一 TRUE END 后，就会改口叫这个名字。</div>
      ${hasAuto ? '<div class="name-warn">注意：开始新游戏会覆盖当前的自动存档（手动存档不受影响）。想保留进度的话，请先回到标题读取自动存档并手动保存。</div>' : ''}
      ${bonus > 0 ? `<div class="name-warn" style="background:rgba(231,181,108,.16);border-color:rgba(231,181,108,.4);color:#8a5a1e">签到账户里有 ${bonus} Token，会在新游戏开始时自动带入。</div>` : ''}
      <div class="modal-actions" style="justify-content:flex-end"><button class="btn-ghost" data-close="1">再想想</button><button class="btn-primary" id="name-confirm">签下使用协议 ▸</button></div>`, '', 'name');
    const inp = $('#name-input'); setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) {} }, 40);
    $('#name-confirm').addEventListener('click', confirmName);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); confirmName(); } });
  }
  function confirmName() {
    const inp = $('#name-input'); const nm = (inp && inp.value || '').trim().slice(0, 8) || '用户';
    closeModal(true); $('#screen-ending').classList.add('hidden'); startNewGame(nm);
  }
  function openMenuModal() {
    AudioEngine.sfx('open');
    const items = [['profile', '角色档案', 'キャラクター'], ['mainroom', '404 主控室 · 主控灯箱', 'マインドルーム'], ['shop', 'Agent 补给站', 'ショップ'], ['ledger', 'Token 总账单', 'お会計'], ['log', '对话回顾', 'バックログ'], ['save', '存档 / 读档', 'セーブ'], ['music', '音乐盒 · 手动选曲', 'ミュージック'], ['settings', '设置', 'せってい'], ['help', '制作信息 & 玩法说明', 'インフォ'], ['title', '返回标题（自动保存）', 'タイトルへ']];
    setModal(`${modalHead('菜单', 'Agent 公寓 · 暂停一下也没关系')}<div class="menu-list">${items.map(it => `<button class="menu-item${it[0] === 'title' ? ' danger' : ''}" data-menu="${it[0]}"><span>${it[1]}</span><small>${it[2]}</small></button>`).join('')}</div>`, 'narrow', 'menu');
    $$('#modal-content [data-menu]').forEach(btn => btn.addEventListener('click', () => {
      const a = btn.dataset.menu;
      if (a === 'profile') openArchiveModal(state && state.route ? state.route : 'claude');
      else if (a === 'mainroom') openMainRoom();
      else if (a === 'shop') openShopModal();
      else if (a === 'ledger') openLedgerModal();
      else if (a === 'log') openLogModal();
      else if (a === 'save') openSaveModal('both');
      else if (a === 'music') openMusicModal();
      else if (a === 'settings') openSettingsModal();
      else if (a === 'help') openHelpModal();
      else if (a === 'title') returnToTitle();
    }));
  }
  function toggleBgm() {
    /* v3.46.1：BGM 开但音频被浏览器 autoplay 策略挂起时，第一次点按是“开启声音”，不能误切成 OFF */
    if (meta.settings.bgm && !AudioEngine.isRunning()) {
      AudioEngine.unlock(); updateTitle();
      showToast('音乐已开启', 'info');
      return;
    }
    meta.settings.bgm = !meta.settings.bgm; saveMeta();
    AudioEngine.unlock(); AudioEngine.applySettings(); updateTitle();
    showToast(meta.settings.bgm ? 'BGM 已开启' : 'BGM 已关闭', 'info');
  }

  /* ---------------- 事件绑定 ---------------- */
  let titleAudioGesture = null;
  function bindEvents() {
    // v3.46.1：首次任意交互（鼠标 / 触控 / 键盘）立即解锁音频；记录是否点在 BGM 按钮上，避免首次点按反而切成 OFF
    const unlockFromGesture = e => {
      const blocked = !AudioEngine.isRunning();
      const tgt = e && e.target && e.target.closest ? e.target.closest('#title-sound') : null;
      if (blocked) titleAudioGesture = { at: Date.now(), targetSound: !!tgt };
      AudioEngine.unlock();
      document.removeEventListener('pointerdown', unlockFromGesture);
      document.removeEventListener('keydown', unlockFromGesture);
      setTimeout(updateTitle, 80);
    };
    document.addEventListener('pointerdown', unlockFromGesture, { passive: true });
    document.addEventListener('keydown', unlockFromGesture);

    // 标题
    $('#screen-title').addEventListener('click', e => {
      const btn = e.target.closest('[data-title]');
      if (btn) {
        const act = btn.dataset.title; AudioEngine.unlock();
        if (act === 'continue') continueGame();
        else if (act === 'new') openNameModal();
        else if (act === 'load') openSaveModal('load');
        else if (act === 'gallery') openGalleryModal();
        else if (act === 'appreciate') openAppreciationModal();
        else if (act === 'notice') openNoticeModal();
        else if (act === 'profile') openArchiveModal();
        else if (act === 'sign') openSignModal();
        else if (act === 'settings') openSettingsModal();
        else if (act === 'help') openHelpModal();
        else if (act === 'sound') {
          const g = titleAudioGesture; titleAudioGesture = null;
          if (g && g.targetSound && meta.settings.bgm && Date.now() - g.at < 800) {
            /* 本次点按本身就是把被浏览器挂起的音频解锁：保持 BGM ON，不切换成 OFF */
            AudioEngine.unlock(); updateTitle(); showToast('音乐已开启', 'info');
          } else toggleBgm();
        }
        else if (act === 'fullscreen') toggleFullscreen();
        return;
      }
      if (e.target.closest('#btn-hidden')) { startHidden(); }
    });

    // 游戏舞台：点击空白或对话框推进
    $('#screen-game').addEventListener('click', e => {
      if (e.target.closest('.no-advance')) return;
      advance();
    });
    // 对话框控制
    $('#btn-log').addEventListener('click', e => { e.stopPropagation(); openLogModal(); });
    $('#btn-auto').addEventListener('click', e => { e.stopPropagation(); toggleAuto(); });
    $('#btn-skip').addEventListener('click', e => { e.stopPropagation(); toggleSkip(); });
    $('#btn-save').addEventListener('click', e => { e.stopPropagation(); openSaveModal('both'); });
    $('#btn-load').addEventListener('click', e => { e.stopPropagation(); openSaveModal('load'); });
    $('#btn-settings').addEventListener('click', e => { e.stopPropagation(); openSettingsModal(); });

    // HUD
    $('#hud').addEventListener('click', e => {
      const btn = e.target.closest('[data-hud]'); if (!btn) return;
      const a = btn.dataset.hud; AudioEngine.unlock();
      if (a === 'sign') openSignModal();
      else if (a === 'shop') openShopModal();
      else if (a === 'profile') openArchiveModal(state && state.route ? state.route : 'claude');
      else if (a === 'log') openLogModal();
      else if (a === 'save') openSaveModal('both');
      else if (a === 'settings') openSettingsModal();
      else if (a === 'menu') openMenuModal();
    });
    // HUD Token 余额：点开总账单
    const tokenPill = $('#token-pill');
    if (tokenPill) {
      tokenPill.addEventListener('click', e => { e.stopPropagation(); if (state) openLedgerModal(); });
      tokenPill.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (state) openLedgerModal(); } });
    }

    // 章节卡
    $('#chapter-overlay').addEventListener('click', continueChapter);

    // 弹窗遮罩 / 关闭按钮
    $('#modal-layer').addEventListener('click', e => {
      const closer = e.target.closest('[data-close]');
      if (closer) { e.stopPropagation(); closeModal(); }
    });

    // 结局页按钮
    $('#ending-replay').addEventListener('click', () => { AudioEngine.unlock(); $('#screen-ending').classList.add('hidden'); startNewGame(meta.lastName || '用户'); });
    $('#ending-gallery').addEventListener('click', openGalleryModal);
    $('#ending-profile').addEventListener('click', () => openArchiveModal(currentEndingId && ENDINGS[currentEndingId] ? ENDINGS[currentEndingId].char : 'claude'));
    $('#ending-title-btn').addEventListener('click', leaveEndingToTitle);

    // 键盘
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (modalOpen) {
          if (modalOpen === 'appreciation' && apprView) { renderAppreciationGallery(); e.preventDefault(); return; }
          closeModal(); e.preventDefault(); return;
        }
        if (hallOpen) { e.preventDefault(); return; }
        if (groupChatOpen) { e.preventDefault(); return; }
        if (roomOpen) { backToCorridor(false); e.preventDefault(); return; }
        if (corridorOpen) { closeCorridor(); e.preventDefault(); return; }
        return;
      }
      if (modalOpen === 'appreciation' && apprView) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); appreciationStep(e.key === 'ArrowLeft' ? -1 : 1); return; }
        if ((e.key === ' ' || e.key === 'Enter') && !(e.target && e.target.tagName === 'BUTTON')) { e.preventDefault(); appreciationStep(1); return; }
      }
      if (modalOpen) {
        if (e.key === 'Enter' && modalOpen === 'name') { e.preventDefault(); confirmName(); }
        return;
      }
      if (!$('#screen-ending').classList.contains('hidden')) return;
      if (!$('#screen-title').classList.contains('hidden')) return;
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      const ae = document.activeElement;
      if ((e.key === ' ' || e.key === 'Enter') && ae && ae.tagName === 'BUTTON') return; // 让按钮自己响应
      /* v3.11：走廊偶遇 / 宿舍群聊也支持键盘——空格 / 回车 = 下一条（或进宿舍群聊），1–3 = 选回应 */
      if (hallOpen) {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); const n = $('#hall-next') || $('#hall-go'); if (n) n.click(); }
        else if (e.key >= '1' && e.key <= '3') { const b = document.querySelector('#hall-choice [data-hall-opt="' + (parseInt(e.key, 10) - 1) + '"]'); if (b) { e.preventDefault(); b.click(); } }
        return;
      }
      if (groupChatOpen) {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); const n = $('#gc-next'); if (n) n.click(); }
        else if (e.key >= '1' && e.key <= '3') { const b = document.querySelector('#gc-choice [data-gc-opt="' + (parseInt(e.key, 10) - 1) + '"]'); if (b) { e.preventDefault(); b.click(); } }
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); advance(); }
      else if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1; const btns = $$('#choices-layer [data-idx]');
        if (btns[idx]) { e.preventDefault(); btns[idx].click(); }
      } else if (e.key.toLowerCase() === 'a') { toggleAuto(); }
      else if (e.key.toLowerCase() === 's') { toggleSkip(); }
    });

    // 窗口尺寸变化：移动端单立绘重绘
    let rz = null;
    window.addEventListener('resize', () => {
      clearTimeout(rz); rz = setTimeout(() => {
        if (state && !chapterActive && !hubActive && !endingActive && current && !current.choices) renderCast(lastSpeaker);
      }, 160);
    });
  }

  /* ---------------- 启动 ---------------- */
  /* v3.19：全面屏软键盘 —— 视觉视口比布局视口矮（键盘弹起）时，把弹窗层收进可视高度，输入框与确认按钮可滚动到 */
  function initViewportFit() {
    /* v3.37：visualViewport 实时可视尺寸 → --app-w / --app-h + html.vp-* 类。
       作用：① dvh 不可用 / 旋转后滞后一帧时的兜底（.screen 高度取 --app-h）；
       ② 旋转 / 地址栏收放 / 软键盘弹起都实时同步；键盘弹起时 --app-h 保持布局高度（交给 --kb-h / kb-open）。
       判定仍以 window.innerWidth/innerHeight 为准（isPhonePortrait 不被键盘误导）。 */
    const vv = window.visualViewport || null;
    let raf = 0;
    function apply() {
      raf = 0;
      const root = document.documentElement;
      const iw = window.innerWidth || root.clientWidth || 0;
      const ih = window.innerHeight || root.clientHeight || 0;
      const vw = vv && vv.width ? vv.width : iw;
      const vh = vv && vv.height ? vv.height : ih;
      const kb = Math.round(ih - vh);
      const open = kb > 120;
      root.classList.toggle('kb-open', open);
      if (open) root.style.setProperty('--kb-h', Math.round(vh) + 'px');
      else root.style.removeProperty('--kb-h');
      const appW = Math.round(open ? iw : vw);
      const appH = Math.round(open ? ih : vh);
      root.style.setProperty('--app-w', appW + 'px');
      root.style.setProperty('--app-h', appH + 'px');
      const orient = appH > appW ? 'portrait' : 'landscape';
      root.classList.toggle('vp-portrait', orient === 'portrait');
      root.classList.toggle('vp-landscape', orient === 'landscape');
      root.classList.toggle('vp-short', appH <= 520);
      root.classList.toggle('vp-tiny', appH <= 340);
      root.dataset.orientation = orient;
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(apply); };
    if (vv) { vv.addEventListener('resize', on); vv.addEventListener('scroll', on); }
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', () => { on(); setTimeout(apply, 120); setTimeout(apply, 420); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) on(); });
    try {
      if (window.screen && screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', () => { on(); setTimeout(apply, 120); });
      const mq = window.matchMedia && window.matchMedia('(orientation: landscape)');
      if (mq && mq.addEventListener) mq.addEventListener('change', on);
    } catch (e) {}
    apply();
  }
  /* v3.37：读取真实 env(safe-area-inset-*)（把探针元素 padding 设为 env() 后读回计算值） */
  function readSafeInsets() {
    try {
      const d = document.createElement('div');
      d.style.cssText = 'position:fixed;left:-9px;top:-9px;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
      document.body.appendChild(d);
      const cs = getComputedStyle(d);
      const out = { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
      d.remove();
      return out;
    } catch (e) { return { top: 0, right: 0, bottom: 0, left: 0 }; }
  }
  function getViewportInfo() {
    const root = document.documentElement;
    const vv = window.visualViewport;
    return {
      width: Math.round((vv && vv.width) || window.innerWidth || 0),
      height: Math.round((vv && vv.height) || window.innerHeight || 0),
      innerWidth: window.innerWidth || 0,
      innerHeight: window.innerHeight || 0,
      orientation: root.dataset.orientation || (window.innerHeight > window.innerWidth ? 'portrait' : 'landscape'),
      dpr: window.devicePixelRatio || 1,
      safe: readSafeInsets(),
      classes: root.className
    };
  }

  /* v3.32：手机只支持横屏——触屏 + 竖屏 + 短边 ≤540px 时显示旋屏提示；
     电脑 / 平板 / 折叠屏（短边 ≥673）竖屏不受影响。判定单点在此，CSS 用 html.rotate-lock 控制遮罩。 */
  function isPhoneDevice() {
    const w = window.innerWidth || document.documentElement.clientWidth || 0;
    const h = window.innerHeight || document.documentElement.clientHeight || 0;
    const mq = (s) => !!(window.matchMedia && window.matchMedia(s).matches);
    const touch = mq('(pointer: coarse)') || mq('(any-pointer: coarse)') || (navigator.maxTouchPoints || 0) > 0 || ('ontouchstart' in window);
    return touch && Math.min(w, h) <= 540;
  }
  function isPhonePortrait() {
    const w = window.innerWidth || document.documentElement.clientWidth || 0;
    const h = window.innerHeight || document.documentElement.clientHeight || 0;
    return isPhoneDevice() && h > w;
  }
  /* v3.46.4：微信 / QQ 等内置浏览器在安卓上常锁定竖屏，手机横过来时视口仍是竖屏，
     原先只弹“请切换方向”会让用户永远卡住。内置浏览器自动切竖屏模式，普通浏览器也给“继续竖屏游玩”按钮。 */
  function isInAppBrowser() {
    return /MicroMessenger|MQQBrowser|QQ\/|DingTalk|Weibo|AlipayClient/i.test(navigator.userAgent || '');
  }
  let portraitOverride = false;
  let portraitHintClosed = false;
  let portraitHintTimer = 0;
  function hidePortraitHint() {
    portraitHintClosed = true;
    const hint = document.getElementById('portrait-hint');
    if (hint) hint.classList.remove('show');
    if (portraitHintTimer) { clearTimeout(portraitHintTimer); portraitHintTimer = 0; }
  }
  /* v3.33：手机横屏可一键全屏，隐藏浏览器地址栏 / 工具栏对画布的压缩；不支持 Fullscreen API 时按钮隐藏 */
  function syncFullscreenBtn() {
    const btn = document.getElementById('btn-fullscreen');
    if (!btn) return;
    const ok = isPhoneDevice() && !isPhonePortrait() && !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    btn.classList.toggle('hidden', !ok);
    btn.textContent = document.fullscreenElement || document.webkitFullscreenElement ? '⛶ 退出全屏' : '⛶ 全屏';
  }
  function toggleFullscreen() {
    const el = document.documentElement;
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else {
        const fn = el.requestFullscreen || el.webkitRequestFullscreen;
        if (fn) {
          const p = fn.call(el);
          if (p && p.then) p.then(() => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }).catch(() => {});
        }
      }
    } catch (e) {}
    setTimeout(syncFullscreenBtn, 60); setTimeout(syncFullscreenBtn, 400);
  }
  function syncRotateGuard() {
    const root = document.documentElement;
    const phonePortrait = isPhonePortrait();
    const autoPortrait = phonePortrait && isInAppBrowser();
    const lock = phonePortrait && !portraitOverride && !autoPortrait;
    const portraitPlay = phonePortrait && (portraitOverride || autoPortrait);
    root.classList.toggle('rotate-lock', lock);
    root.classList.toggle('portrait-play', portraitPlay);
    const g = document.getElementById('rotate-guard');
    if (g) g.setAttribute('aria-hidden', lock ? 'false' : 'true');
    const hint = document.getElementById('portrait-hint');
    if (hint) {
      const showHint = portraitPlay && !portraitHintClosed;
      hint.classList.toggle('show', showHint);
      if (showHint && !portraitHintTimer) portraitHintTimer = setTimeout(hidePortraitHint, 4500);
      const txt = document.getElementById('portrait-hint-text');
      if (txt) txt.textContent = autoPortrait
        ? '已自动切换竖屏模式（内置浏览器不支持自动横屏）；要横屏玩请点右上角「…」在浏览器打开'
        : '已切换竖屏模式；想横屏玩请把手机转回横屏';
    }
  }
  function initRotateGuard() {
    syncRotateGuard();
    syncFullscreenBtn();
    const on = () => { syncRotateGuard(); setTimeout(syncRotateGuard, 120); setTimeout(syncRotateGuard, 420); };
    const btn = document.getElementById('rg-continue');
    if (btn) btn.addEventListener('click', () => { portraitOverride = true; syncRotateGuard(); syncFullscreenBtn(); });
    const hx = document.getElementById('portrait-hint-x');
    if (hx) hx.addEventListener('click', hidePortraitHint);
    document.addEventListener('pointerdown', (e) => {
      const hint = document.getElementById('portrait-hint');
      if (hint && hint.classList.contains('show') && !(e.target && e.target.closest && e.target.closest('#portrait-hint'))) hidePortraitHint();
    }, { capture: true, passive: true });
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { syncRotateGuard(); syncFullscreenBtn(); } });
    document.addEventListener('fullscreenchange', syncFullscreenBtn);
    document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => syncRotateGuard());
  }

  function init() {
    initTitle();
    bindEvents();
    initViewportFit();
    initRotateGuard();
    AudioEngine.setTrack(titleTrackId());
    /* v3.28.2：打开页面就尝试起播 BGM——原先只 setTrack 记录曲目名，AudioContext 尚未创建，
       必须等第一次 pointerdown 才 unlock 播放。浏览器允许 autoplay 时（本地文件 / 已授权站点）应直接响；
       被 autoplay 策略拦住时 ctx 停在 suspended，后续任意交互仍会由 bindEvents 的解锁兜底。
       v3.46.1：监听 AudioContext 状态变化，在首次交互 resume 后刷新标题页 BGM 按钮（♪ 点击播放 BGM → ♪ BGM ON）。 */
    AudioEngine.onStateChange(function () { if (typeof updateTitle === 'function') updateTitle(); });
    AudioEngine.unlock();
    showTitle();
    updateTitle();
    const boot = document.getElementById('boot-loading');
    if (boot) boot.remove();
    // 调试/测试接口（不影响游戏）
    window.HBGame = {
      version: VERSION,
      isRotateLocked: () => document.documentElement.classList.contains('rotate-lock'),
      isPortraitPlay: () => document.documentElement.classList.contains('portrait-play'),
      getViewport: () => getViewportInfo(),
      getState: () => state,
      addressName: () => addressName(),
      renderText: text => replaceVars(text),
      getCurrent: () => current,
      getEnding: () => currentEndingId,
      getMeta: () => meta,
      getAppreciation: () => APPRECIATION.map(sc => ({ id: sc.id, group: sc.group, route: sc.route, hidden: sc.hidden, day: sc.day, dayLabel: sc.dayLabel, title: sc.title, jp: sc.jp, sub: sc.sub, bg: sc.bg, label: sc.label, emblem: sc.emblem, accent: sc.accent, lineCount: sc.lines.length })),
      getAppreciationUnlocked: () => (meta.appreciation || []).slice(),
      getAppreciationScene: id => {
        const sc = APPRECIATION_BY_ID[id]; if (!sc) return null;
        return { id: sc.id, title: sc.title, bg: sc.bg, lines: sc.lines.map(l => ({ who: l.who, char: l.char, expr: l.expr, bg: l.bg, text: appreciationVars(l.text) })) };
      },
      getTrack: () => AudioEngine.getTrack(),
      getMusicMode: () => AudioEngine.getMode(),
      getCharTheme: who => (window.HBMusic && HBMusic.charTheme ? HBMusic.charTheme(who) : null),
      getMusicCurrent: () => AudioEngine.getCurrent(),
      isOggPlaying: () => AudioEngine.isOggPlaying(),
      /* v3.46.1：音频真实运行态（suspended 表示被浏览器 autoplay 策略挂起，等待首次交互） */
      isAudioRunning: () => AudioEngine.isRunning(),
      getAudioState: () => AudioEngine.getState(),
      getOggCacheCount: () => AudioEngine.getCacheCount(),
      getScriptInfo: () => ({ mainNodes: MAIN.nodes.length, hiddenNodes: HIDDEN.nodes.length, mainLabels: Object.keys(MAIN.labels).length, hiddenLabels: Object.keys(HIDDEN.labels).length }),
      getEvent: () => { const ev = todayEvent(); return ev ? { id: ev.id, no: ev.no, title: ev.title, tone: ev.tone, headline: !!ev.headline } : null; },
      getEventPlan: () => (state && Array.isArray(state.eventPlan)) ? state.eventPlan.slice() : null,
      getHall: () => {
        if (!state) return null;
        const day = state.day, enc = Hallway.build(day, { route: state.route, event: eventForDay(day) });
        return enc ? { day, who: enc.who, cast: enc.cast.slice(), title: enc.title, place: enc.place, eventId: enc.eventId, cameoWho: enc.cameoWho, lines: enc.lines.length, done: hallDone(day), result: hallResult(day) } : null;
      },
      getMain: () => { const mm = mainMeta(); return { id: mm.id, name: mm.name, short: mm.short, roomName: mm.roomName, canVisit: !!mm.canVisit, geminiUnlocked: geminiUnlocked() }; },
      getDayInfo: () => {
        if (!state) return null;
        const d = Schedule.get(state.day);
        return { day: state.day, dow: d.dow, en: d.en, kind: d.kind, allowance: d.allowance, visits: d.visits, visited: todayVisitedIds(), slots: visitSlots(), weekend: Schedule.isWeekend(state.day) };
      },
      setEvent: (day, id) => {
        if (!state) return false;
        if (id && !Events.get(id)) return false;
        state.eventPlan[day] = id || null;
        Object.keys(state.flags).forEach(k => { if (k.indexOf('ev_' + day + '_') === 0) delete state.flags[k]; });
        return true;
      }
    };
    // 仅用于开发预览（?debug=1），正常游玩不会暴露
    if (new URLSearchParams(location.search).get('debug') === '1') {
      window.HBGame.previewEnding = (id) => { if (!state) { state = newState('测试', 0); state.finished = true; } showEnding(id); };
      // 测试辅助：跳到第 2 / 3 日 Hub（可指定当天事件），走真实的 enterHub → 走廊偶遇 → 群聊 → Hub 流程
      // 默认跳过走廊偶遇（旧用例直接进群聊）；第 3 个参数传 true 则从走廊偶遇开始走完整三幕
      window.HBGame.devDay = (day, evId, withHall) => {
        if (!state) return false;
        if (evId !== undefined) { if (evId && !Events.get(evId)) return false; state.eventPlan[day] = evId || null; }
        if (day === 2 || day === 3) state.route = null;
        ['groupchat_', 'groupchat_choice_', 'visit_paid_', 'visit_choice_', 'visit_cfg_'].forEach(p => { delete state.flags[p + day]; });
        Object.keys(state.flags).forEach(k => {
          if (k.indexOf('visit_' + day + '_') === 0 || k.indexOf('ev_' + day + '_') === 0) delete state.flags[k];
          if (k.indexOf('visit_cfg_' + day + '_') === 0 || k.indexOf('visit_paid_' + day + '_') === 0 || k.indexOf('visit_choice_' + day + '_') === 0) delete state.flags[k];
        });
        delete state.flags['hall_' + day];
        if (!withHall) state.flags['hall_' + day] = { who: 'debug', choice: 0, title: '调试跳过', fx: {} };
        let idx = -1;
        if (day >= 4 && state.route) {
          /* v3.12：第 4 日之后按主力模型所在路线段定位 hub 节点（旧逻辑会取到第一条线 Claude） */
          const start = MAIN.labels['route_' + state.route + '_intro'];
          if (start != null) {
            let end = MAIN.nodes.length;
            HEROES.forEach(h => { const li = MAIN.labels['route_' + h + '_intro']; if (li != null && li > start && li < end) end = li; });
            for (let i = start; i < end; i++) { if (MAIN.nodes[i].hub === day) { idx = i; break; } }
          }
        }
        if (idx < 0) idx = MAIN.nodes.findIndex(n => n.hub === day && (day <= 3 || (state.route && n.hub === day)));
        if (idx < 0) return false;
        roomOpen = false; corridorOpen = false; roomWho = null; knockLock = false;
        closeHallway(true); closeGroupChat(true); hideCorridorRoom();
        enterNode(idx);
        return true;
      };
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
