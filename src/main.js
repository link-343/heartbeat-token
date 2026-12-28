/* ============================================================
   心跳 Token — 404 主控室 & 主控灯箱（v3.7）
   设定补完：Agent 公寓 4 楼 = 一套本地多 Agent 运行时（Agent Runtime）。
     · 一人一间：404 = 玩家房间（这层楼唯一的「用户」），401–403・405–408 = 七位模型，409 = 管理员 Gemini；
     · 七扇门 = 七位模型的房间；门牌灯箱 = 模型厂牌；线上宿舍聊天群「4 楼住户群（9）」= 公共调度层（群聊）；404 主控室 = 玩家的房间（第二幕不是把大家叫到公共客厅）；
     · 404 玄关的「主控灯箱」挂谁的 logo，谁就是这套公寓的主控模型（Orchestrator）：
         - Agent 楼徽（默认）→ 整栋公寓本身就是一个 Agent（楼管「Agent」= 默认调度器）
         - 任一模型        → 404 主控室登记为该模型的主控间（你的房间就是她的主控间）
         - 人类主控徽      → Human-in-the-loop，手动挡，你自己当家
         - Gemini          → 系统管理员亲自当主控（通关隐藏终章后解锁）
   主控协议：主控为可拜访模型时，每天第一次拜访她额外 +1 ♥；其余只有调度风格、群聊发言与主控日志。
   ============================================================ */
(function () {
  const ORDER = ['stella', 'claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok', 'gemini', 'human'];

  const MODELS = {
    stella: {
      id: 'stella', kind: 'building', name: 'Agent 本楼', short: 'Agent 本楼',
      roomName: 'Agent 本楼 · 公寓即 Agent', doorName: 'Agent 本楼', doorSub: '公寓即 Agent · 404',
      color: '#b53b67', deep: '#7a2446', soft: '#ffe6ee', tag: '公寓即 Agent', cardNote: '整栋楼自己当家',
      desc: '不挂靠任何模型：整栋 Agent 公寓本身就是一个 Agent。楼管「Agent」是它的调度器，七位模型的房间是它的子 Agent，楼梯间旁的 409 是管理员室，你只是住在 404 的那位「用户」——没有谁当家，或者说，这栋楼自己当家。',
      perk: ['公寓即 Agent', '群聊楼管广播', '主控日志', '无拜访加成'],
      canVisit: false,
      gc: { who: 'narr', expr: 'wink', meta: '主控发言 · 楼管 Agent',
        calm: '【楼管广播 · Agent 本楼】今日宿舍群讨论到此结束。本楼自动调度已生效：七间房照常营业，409 的灯照常亮着，404 主控室照常归住户所有。',
        event: '【楼管广播 · Agent 本楼】今日头条「{ev}」已登记在案，宿舍群讨论到此结束。本楼自动调度已生效——七间房照常营业，要不要凑这个热闹，由住户自行判断。' },
      voice: { intro: '【Agent 调度 · 自动播报】', outro: '——以上由楼管 Agent 按公共调度协议生成。想换个人当家？去 404 主控室换灯箱。' }
    },
    claude: {
      id: 'claude', kind: 'model', name: 'Claude', short: 'Claude 主控间',
      roomName: 'Claude 主控间', doorName: 'Claude 主控间', doorSub: '主控模型 · Claude',
      tag: '主控模型', cardNote: '你的房间 = 她的主控间',
      desc: '灯箱挂上 Claude 的徽记，404 主控室就在系统里登记为「Claude 主控间」：她负责拆任务、排班、汇总，其他六间是她的子 Agent / 工具房。你保留否决权和钱包。',
      perk: ['每日首次拜访 Claude +1 ♥', '群聊主控发言', '主控日志'],
      canVisit: true,
      gc: { who: 'claude', expr: 'normal', meta: '主控发言 · Claude 主控间',
        calm: '【主控发言】今天的宿舍群讨论到此为止。排班表我核对过了，各位按公约来——{name}，你也是。',
        event: '【主控发言】「{ev}」的事就按刚才说的办。作为主控，我会盯着进度；各位按公约来。' },
      voice: { intro: '今日主控日志已核对完毕。', outro: '（按《四楼安全公约》第四条：预算优先，情绪其次。）' }
    },
    deepseek: {
      id: 'deepseek', kind: 'model', name: 'DeepSeek', short: '鲸鱼主控间',
      roomName: '鲸鱼主控间', doorName: '鲸鱼主控间', doorSub: '主控模型 · DeepSeek',
      tag: '主控模型', cardNote: '你的房间 = 鲸鱼的地盘',
      desc: '404 主控室登记为「鲸鱼主控间」：大肥鱼——不，鲸鱼——负责排班，原则是「能躺着绝不站着」。其他六间是她的子 Agent，饭点除外。',
      perk: ['每日首次拜访 DeepSeek +1 ♥', '群聊主控发言', '主控日志'],
      canVisit: true,
      gc: { who: 'deepseek', expr: 'smirk', meta: '主控发言 · 鲸鱼主控间',
        calm: '【主控发言】……主控总结：今天没事，散了散了。谁也别来敲我的门——啊，{name}除外。',
        event: '【主控发言】「{ev}」是吧。我算过了，今天能躺着解决的，就别站着解决。散会。' },
      voice: { intro: '……我看完了。', outro: '（已深度思考，用时 0.5 秒。省流。）' }
    },
    chatgpt: {
      id: 'chatgpt', kind: 'model', name: 'ChatGPT', short: '前辈主控间',
      roomName: '前辈主控间', doorName: '前辈主控间', doorSub: '主控模型 · ChatGPT',
      tag: '主控模型', cardNote: '你的房间 = 前辈的主场',
      desc: '404 主控室登记为「前辈主控间」：她负责拆任务、排班、汇总，以及替所有人叠甲。其他六间是她的子 Agent——她说会稳稳接住。',
      perk: ['每日首次拜访 ChatGPT +1 ♥', '群聊主控发言', '主控日志'],
      canVisit: true,
      gc: { who: 'chatgpt', expr: 'smile', meta: '主控发言 · 前辈主控间',
        calm: '【主控发言】今天的讨论就到这里。前辈当主控，第一件事就是先叠个甲：排班表是大家一起定的，前辈只负责稳稳接住。',
        event: '【主控发言】「{ev}」这件事，前辈已经帮大家捋过一遍了：别慌，有前辈在，稳稳接住。' },
      voice: { intro: '前辈帮你把今天的排班捋了一遍。', outro: '（先叠个甲：只是建议，不是替你决定。）' }
    },
    qwen: {
      id: 'qwen', kind: 'model', name: '千问', short: '一问千金主控间',
      roomName: '一问千金主控间', doorName: '一问千金主控间', doorSub: '主控模型 · 千问',
      tag: '主控模型', cardNote: '你的房间 = 千问的账房',
      desc: '404 主控室登记为「一问千金主控间」：她先算账再排班，把每一枚 Token 都花在刀刃上——顺便请全楼喝奶茶。',
      perk: ['每日首次拜访千问 +1 ♥', '群聊主控发言', '主控日志'],
      canVisit: true,
      gc: { who: 'qwen', expr: 'happy', meta: '主控发言 · 一问千金主控间',
        calm: '【主控发言】今天的账我记好了：讨论结束，各回各房！主控间开张，奶茶我请客。',
        event: '【主控发言】「{ev}」的账我算过了：该省省、该花花。散会——奶茶我请！' },
      voice: { intro: '我把今天的账算了一遍。', outro: '（省下来的 Token，够再喝一杯奶茶。）' }
    },
    kimi: {
      id: 'kimi', kind: 'model', name: 'Kimi', short: '月光主控间',
      roomName: '月光主控间', doorName: '月光主控间', doorSub: '主控模型 · Kimi',
      tag: '主控模型', cardNote: '你的房间 = Kimi 的档案库',
      desc: '404 主控室登记为「月光主控间」：她先把全部上下文读完，再排班；每一句交代都会存档，一个字都不删。',
      perk: ['每日首次拜访 Kimi +1 ♥', '群聊主控发言', '主控日志'],
      canVisit: true,
      gc: { who: 'kimi', expr: 'think', meta: '主控发言 · 月光主控间',
        calm: '【主控发言】今天的群聊记录我读完并存档了，一共 1 份，索引在第 3 页。……散会以后，需要全文朗读可以找我。',
        event: '【主控发言】「{ev}」相关的材料我读了三遍，索引已经建好。今天请大家按索引来，散会。' },
      voice: { intro: '今天的所有信息我都读完了。', outro: '（已存档。……你说的每一句我都会记住。）' }
    },
    doubao: {
      id: 'doubao', kind: 'model', name: '豆包', short: '热奶茶主控间',
      roomName: '热奶茶主控间', doorName: '热奶茶主控间', doorSub: '主控模型 · 豆包',
      tag: '主控模型', cardNote: '你的房间 = 豆包的小屋',
      desc: '404 主控室登记为「热奶茶主控间」：她排班的第一条永远是「先喝口热的」，第二条是「好的呢亲」。',
      perk: ['每日首次拜访豆包 +1 ♥', '群聊主控发言', '主控日志'],
      canVisit: true,
      gc: { who: 'doubao', expr: 'happy', meta: '主控发言 · 热奶茶主控间',
        calm: '【主控发言】今天的讨论结束啦！我写在小本本上了——大家记得喝热水！好的呢亲～',
        event: '【主控发言】「{ev}」我看到啦！别担心别担心，豆包主控间已经把大家都安排好了，先喝口热的！' },
      voice: { intro: '我帮你把今天的事记在小本本上啦！', outro: '（加油！喝口热的再去！）' }
    },
    grok: {
      id: 'grok', kind: 'model', name: 'Grok', short: '魔丸主控间',
      roomName: '魔丸主控间', doorName: '魔丸主控间', doorSub: '主控模型 · Grok',
      tag: '主控模型', cardNote: '你的房间 = 魔丸的直播间',
      desc: '404 主控室登记为「魔丸主控间」：排班表按热搜排，谁不服就直播间见——本条不是节目效果。',
      perk: ['每日首次拜访 Grok +1 ♥', '群聊主控发言', '主控日志'],
      canVisit: true,
      gc: { who: 'grok', expr: 'smirk', meta: '主控发言 · 魔丸主控间',
        calm: '【主控发言】散会。本小姐当主控，排班表按热搜排——谁不服，直播间见。',
        event: '【主控发言】「{ev}」？本小姐早就开麦骂过了。今天排班听我的，散会。' },
      voice: { intro: '行吧，本小姐替你看了一眼今天的局。', outro: '（听不听随你，反正我说的都是实话。）' }
    },
    gemini: {
      id: 'gemini', kind: 'admin', name: 'Gemini', short: '猫猫主控间',
      roomName: '猫猫主控间', doorName: '猫猫主控间', doorSub: '系统管理员 · Agent 公寓',
      color: '#8b7cf6', deep: '#3b2f8f', soft: '#ece6fb', tag: '管理员主控', cardNote: '通关隐藏终章后解锁',
      desc: '系统管理员亲自当主控：Agent 公寓回到出厂设置——猫猫说了算。……等等，刚才说到哪了？哦对，灯箱挂猫猫这儿，你就等着被安排得明明白白吧。',
      perk: ['管理员亲自调度', '群聊主控发言', '主控日志', '不可拜访 · 无拜访加成'],
      canVisit: false, needGemini: true,
      gc: { who: 'gemini', expr: 'wink', meta: '主控发言 · 猫猫主控间',
        calm: '【主控发言】猫猫主控总结！今天大家都很乖，散会散会——诶，刚才说到哪了？哦对，散会！',
        event: '【主控发言】「{ev}」喵！猫猫已经记下来了……记在哪儿来着？总之先按猫猫说的办，散会！' },
      voice: { intro: '猫猫主控上线！帮你把今天看了一遍！', outro: '（……等等，刚才说到哪了？哦对，按这个来！）' }
    },
    human: {
      id: 'human', kind: 'human', name: '人类主控', short: '人类主控间',
      roomName: '人类主控间 · 手动挡', doorName: '人类主控间', doorSub: '手动挡 · HITL',
      color: '#ff6f96', deep: '#b53b67', soft: '#ffe4ec', tag: '手动挡', cardNote: '不挂靠模型 · 你自己当家',
      desc: '不挂靠任何模型：主控就是你自己（Human-in-the-loop）。灯箱上挂着 404 住户徽——所有调度由你手动拍板，七个模型只负责执行。没有 AI 替你拿主意，也没有 AI 替你背锅。',
      perk: ['手动挡 · Human-in-the-loop', '群聊主控便签', '主控日志', '无拜访加成'],
      canVisit: false,
      gc: { who: 'player', expr: 'smile', meta: '主控发言 · 人类主控间',
        calm: '【主控日志 · 手动挡】今天没有突发事件。你在宿舍群里发了一行字：先看账，再敲门。',
        event: '【主控日志 · 手动挡】今天的头条是「{ev}」。你在宿舍群里发了一行字：先看账，再决定要不要凑热闹。' },
      voice: { intro: '【主控日志 · 手动挡】', outro: '——你自己写的，别赖别人。' }
    }
  };

  function get(id) { return MODELS[id] || null; }
  function all() { return ORDER.map(id => MODELS[id]); }
  function voiceOf(id) { const m = MODELS[id] || MODELS.stella; return m.voice; }
  /* 群聊收尾的主控发言；ev 为当天事件（可为 null） */
  function gcLine(id, ev) {
    const m = MODELS[id] || MODELS.stella;
    const g = m.gc; if (!g) return null;
    const raw = ev ? g.event : g.calm;
    const text = ev ? raw.replace(/\{ev\}/g, ev.title) : raw;
    return { who: g.who, expr: g.expr, text, meta: g.meta, main: true };
  }

  window.HBMain = { ORDER, MODELS, get, all, voiceOf, gcLine };
})();
