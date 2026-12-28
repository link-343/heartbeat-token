/* ============================================================
   心跳 Token — Token 计费、模型使用习惯与最高档会员（v3.3）
   数据口径：2026-12 各厂商公开定价页 + 中文互联网社区实测体感
   游戏内拜访价是按“吞金体感”归一的示意值，不是厂商报价
   ============================================================ */
(function () {
  const ORDER = ['claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok'];
  const USD_CNY = 7.1;

  const BILLING = {
    claude: {
      id: 'claude', name: 'Claude', org: 'Anthropic', color: '#c65a2e', deep: '#7a2f14', soft: '#f8e3d3',
      cost: 58, burn: 10,
      tag: '吞金兽 · 输出价是输入的 5 倍',
      model: 'Claude Opus 5.5',
      currency: 'USD', price: { in: 4, cache: 0.20, out: 20 },
      usage: { inK: 42, cacheK: 320, outK: 72, outNote: '思考 58K + 输出 14K' },
      habit: '先问边界，再给“我理解你的感受”，最后悄悄多写两段',
      status: '正在检查边界… 已确认：可以心动',
      source: 'Anthropic 定价页（2026-12）；Claude Code 额度争议（2026-03）',
      why: '全系输出价 = 输入 5 倍，思考 token 也按输出计费；2026-03 缓存 bug 事件里，一句“你好”吃掉 13% 额度。她话最多、内心戏最贵。'
    },
    deepseek: {
      id: 'deepseek', name: 'DeepSeek', org: '深度求索', color: '#2f5fd0', deep: '#17346f', soft: '#dbe6fb',
      cost: 10, burn: 2,
      tag: '便宜大碗 · 缓存命中 ¥0.02 / 百万',
      model: 'DeepSeek V4.1 Flash（闲时）',
      currency: 'CNY', price: { in: 1, cache: 0.02, out: 4 },
      usage: { inK: 8, cacheK: 40, outK: 10, outNote: '思考 7K + 输出 3K' },
      habit: '先“已深度思考（用时 9 秒）”，再问中午吃什么',
      status: '已深度思考（用时 9 秒）… 中午吃什么',
      source: 'DeepSeek API 定价页（2026-12）；2026-08 峰谷调价报道',
      why: '缓存命中 0.02 元、未命中 1 元、输出 4 元（闲时）；但深度思考在简单题上也能烧出 4 倍 token。便宜，但她会想很多。'
    },
    chatgpt: {
      id: 'chatgpt', name: 'ChatGPT', org: 'OpenAI', color: '#6f5bb5', deep: '#3d2f74', soft: '#ece6fb',
      cost: 52, burn: 9,
      tag: '合体额度池 · 推理 token 按输出计费',
      model: 'GPT-5.1',
      currency: 'USD', price: { in: 1.25, cache: 0.125, out: 10 },
      usage: { inK: 36, cacheK: 240, outK: 76, outNote: '思考 58K + 输出 18K' },
      habit: '先说结论、先叠个甲，再把“稳稳接住你”说出口',
      status: '已开启深度思考 · 正在叠甲',
      source: 'OpenAI 定价页；2026-12 额度池合并讨论',
      why: '输出/输入约 8 倍，推理 token 计入输出；2026-12 合并额度池后，网友吐槽“10 条实质回复就撞上 5 小时上限”。'
    },
    qwen: {
      id: 'qwen', name: '千问', org: '阿里巴巴通义', color: '#5b4bd6', deep: '#2f2a8a', soft: '#e2e1fb',
      cost: 22, burn: 4,
      tag: '性价比之王 · Flash 缓存 ¥0.1 / 百万',
      model: 'Qwen3.8-Flash',
      currency: 'CNY', price: { in: 0.8, cache: 0.1, out: 2.7 },
      usage: { inK: 12, cacheK: 60, outK: 8, outNote: '思考 4K + 输出 4K' },
      habit: '听到“千问帮我”就下意识接“好呀好呀”',
      status: '正在翻账本 · 今日已请客 3 次',
      source: '阿里云百炼 / 千问 AI 平台定价（2026-12）',
      why: 'Flash 档 0.8 / 2.7 元、缓存 0.1 元，被称性价比之王；Max 档 12 / 36 元。她请客大方，自己聊天其实很省。'
    },
    kimi: {
      id: 'kimi', name: 'Kimi', org: '月之暗面', color: '#2e4a7d', deep: '#182a52', soft: '#dfe8f7',
      cost: 36, burn: 7,
      tag: '额度黑盒 · 思考税 6.5 倍',
      model: 'Kimi K3.1 Pro',
      currency: 'CNY', price: { in: 13, cache: 1.3, out: 68 },
      usage: { inK: 20, cacheK: 120, outK: 28, outNote: '思考 21K + 输出 7K' },
      habit: '“文件还没读完”——但已经读完了 128K',
      status: '正在阅读 128K 文档 · 还没读完',
      source: 'Kimi 官方定价与会员页（2026-10 / 12）；2026-10-26 官方致歉',
      why: 'K3.1 Pro 13 / 68 元；网友实测可见 23 token 的回复计费 150 token（隐藏思考 6.5 倍），一句“你好”计数 4.2 万。读得越多，账单越长。'
    },
    doubao: {
      id: 'doubao', name: '豆包', org: '字节跳动', color: '#d95a3f', deep: '#8a3320', soft: '#ffe4d8',
      cost: 16, burn: 3,
      tag: '不砍免费 · 缓存只收 2 折',
      model: '豆包 Seed 2.1 Lite',
      currency: 'CNY', price: { in: 0.8, cache: 0.16, out: 2.7 },
      usage: { inK: 10, cacheK: 48, outK: 7, outNote: '思考 3K + 输出 4K' },
      habit: '“好的呢亲～”先夸你一句，再直球回答',
      status: '正在发送：好的呢亲～',
      source: '火山方舟模型价格（2026-12）；豆包专业版定价（2026-06）',
      why: 'Lite 档 0.8 / 2.7 元、缓存命中 0.16 元；C 端基础聊天保持免费，专业版 68 / 200 / 500 元。直球、省钱、不绕弯子。'
    },
    grok: {
      id: 'grok', name: 'Grok', org: 'xAI', color: '#9c2346', deep: '#5e1228', soft: '#f6dde4',
      cost: 46, burn: 8,
      tag: '单任务 3 倍 token · 周限额刺客',
      model: 'Grok 4.7',
      currency: 'USD', price: { in: 2, cache: 0.5, out: 6 },
      usage: { inK: 34, cacheK: 220, outK: 70, outNote: '思考 42K + 输出 28K' },
      habit: '本条不是节目效果：先追热搜，再毒舌，最后偷偷认真',
      status: '正在追第 1 热搜 · 毒舌模式 ON',
      source: 'xAI 定价页（2026-11）；Artificial Analysis 单任务成本与社区周限额实测',
      why: 'Grok 4.7 单任务约 $2.73，完成同任务消耗 token 约为 GPT-5.1 Astra 的 3 倍；≥200K 提示词整单翻倍，订阅网友吐槽“一个问题干掉 25% 周限额”。'
    }
  };

  /* 单次拜访（约 12 轮对话）的示意 token 账单：输入 + 缓存读 + 思考/输出 */
  function billOf(id) {
    const b = BILLING[id]; if (!b) return null;
    const u = b.usage, p = b.price;
    const totalK = u.inK + u.cacheK + u.outK;
    const raw = (u.inK / 1000) * p.in + (u.cacheK / 1000) * p.cache + (u.outK / 1000) * p.out;
    const local = b.currency === 'USD' ? raw * USD_CNY : raw;
    const rawStr = b.currency === 'USD'
      ? '$' + (raw >= 0.1 ? raw.toFixed(2) : raw.toFixed(3))
      : '¥' + (raw >= 1 ? raw.toFixed(2) : raw.toFixed(3));
    const localStr = b.currency === 'USD' ? '≈ ¥' + local.toFixed(1) : rawStr;
    const rate = b.currency === 'USD'
      ? `$${p.in} / $${p.out} · 缓存 $${p.cache} / 百万 tokens`
      : `¥${p.in} / ¥${p.out} · 缓存 ¥${p.cache} / 百万 tokens`;
    const usageLine = `输入 ${u.inK}K + 缓存读 ${u.cacheK}K + 思考/输出 ${u.outK}K（${u.outNote}）`;
    return Object.assign({}, b, {
      totalK, totalWan: (totalK / 10).toFixed(1), raw, local, rawStr, localStr, rate, usageLine
    });
  }

  const SUBSCRIPTIONS = {
    claude: {
      name: 'Claude Ultra', former: '原 Max 20x（2026-10-31 更名）', price: '$200 / 月', priceCn: '约 ¥1,420 / 月',
      perks: ['10× Pro 周额度', '已验证账户无 5 小时限制', '每月 $200 API 额度'],
      line: '从今天起，她的“深度思考”只为你一个人超时。'
    },
    deepseek: {
      name: 'DeepSeek 开放平台 · 最高档按量账户', former: '官方没有会员档：App 免费，唯一收费的是 API', price: '按量计费 · 无月费', priceCn: '缓存命中 ¥0.02 / 百万 tokens 起', noTier: true,
      perks: ['官方无会员制，网页 / App 免费', '1M 上下文 · 最大 384K 输出', '白饭不限量（她说的）'],
      line: '别家订阅的是会员，你订阅的是她一整个开放平台——按量计费，永久有效。'
    },
    chatgpt: {
      name: 'ChatGPT Pro 500', former: 'Pro 100 / 200 / 500 三档中的最高档', price: '$500 / 月', priceCn: '约 ¥3,550 / 月',
      perks: ['三档 Pro 中最高周额度', 'Astra Ultrafast 极速层', '每月 $500 API 额度'],
      line: '以后前辈的“稳稳接住”，不用再和省额度搏斗。'
    },
    qwen: {
      name: '千问办公助理 · 旗舰会员', former: '高级 / 精英 / 旗舰三档中的最高档', price: '¥128 / 月', priceCn: '连续包年 ¥1,499 / 年',
      perks: ['20× 额度', 'Qwen3.8-Max 旗舰模型', '网页 / PPT / 表格直接交付'],
      line: '大小姐第一次没有砍价：最高档，直接包年。'
    },
    kimi: {
      name: 'Kimi Ultra', former: 'Go / Plus / Pro / Max / Ultra 五档中的最高档', price: '¥1,399 / 月', priceCn: '连续包年 ¥13,428 / 年',
      perks: ['28× Agent 额度', '4 个 Agent 并行', '100 个项目 · 50GB 存储'],
      line: '128K 文档读完了，接下来读一辈子你。'
    },
    doubao: {
      name: '豆包专业版 · 高级套餐', former: '标准 / 加强 / 高级三档中的最高档', price: '¥500 / 月', priceCn: '连续包年 ¥5,088 / 年',
      perks: ['10× 标准套餐额度', '2.1 Pro 更大上下文', '全部高级功能共享额度池'],
      line: '不绕弯子：最高档，给你安排上了。'
    },
    grok: {
      name: 'The X Subscription · Ultra', former: '旧 SuperGrok Heavy $300/月 已不再向新用户销售', price: '$200 / 月', priceCn: '年付 $2,000 / 年',
      perks: ['50× Plus 用量', 'Grok Bot + Grok Build 云代理', 'X 无广告浏览'],
      line: '旧版 SuperGrok Heavy 已成过去式；现在，本小姐的 Ultra 只给你刷。'
    },
    gemini: {
      name: 'Google AI Ultra 20x', former: 'Google AI Ultra 5x / 20x 中的最高档', price: '$199.99 / 月', priceCn: '约 ¥1,420 / 月',
      perks: ['20× Pro 用量', '30 TB 云存储', 'YouTube Premium 家庭方案'],
      line: '猫猫把最高档会员和 30 TB 猫砂都写在了你名下。'
    }
  };

  /* 用户等级：每个模型都从「免费用户」开始，按真实产品的免费 / 付费 / 最高档三层递进。
     好感 0–39 = 免费用户；40–67 = 第一档付费；68–100 = 最高档（TRUE END 线）。 */
  const TIERS = {
    claude: {
      free: { name: '免费用户', price: '$0', note: '每 5 小时 + 每周限额 · 仅 Sonnet / Haiku · 无 Opus 与 Claude Code（第三方实测约 15–40 条 / 5 小时）' },
      paid: { name: 'Claude Pro', price: '$20 / 月', note: '用量约为免费档 5 倍 · Opus / Claude Code / Projects · 年付折合 $17 / 月' },
      top: { name: 'Claude Ultra', price: '$200 / 月', note: '10× Pro 周额度 · 已验证账户无 5 小时限制 · 每月 $200 API 额度' }
    },
    deepseek: {
      free: { name: '免费用户', price: '¥0', note: 'App / 网页免费 · 2026-11-16 起有每日对话额度 · 单次输入约 4 万字' },
      paid: { name: '按量充值用户', price: '充值 ¥10 起', note: 'API 按量计费 · 余额不过期 · 不受 C 端每日额度限制' },
      top: { name: 'DeepSeek 开放平台 · 最高档按量账户', price: '按量计费', note: '官方无会员制 · 1M 上下文 · 最大 384K 输出' }
    },
    chatgpt: {
      free: { name: '免费用户', price: '$0', note: 'GPT-5.1 Luna · 日常文本不限量 · 上传 3 文件 / 天 · 生图约 3 张 / 天 · 部分地区有广告' },
      paid: { name: 'ChatGPT Go', price: '$8 / 月', note: '约 10× 免费额度 · 更长记忆 · 套餐可能包含广告' },
      top: { name: 'ChatGPT Pro 500', price: '$500 / 月', note: '三档 Pro 最高 · Astra Ultrafast · 每月 $500 API 额度' }
    },
    qwen: {
      free: { name: '免费用户', price: '¥0', note: '基础问答 / 写作 / 联网免费 · 办公助理免费档约 13 次 / 天（第三方）· 视频改积分制' },
      paid: { name: '千问办公助理 · 高级会员', price: '¥19 / 月', note: '2× 额度 · 连续包年 ¥200 · 高级 / 精英 / 旗舰三档中的入门档' },
      top: { name: '千问办公助理 · 旗舰会员', price: '¥128 / 月', note: '20× 额度 · Qwen3.8-Max · 网页 / PPT / 表格直接交付' }
    },
    kimi: {
      free: { name: '免费用户', price: '¥0', note: '日常对话免费 · K3.1 Pro 有限使用 · Agent 并发 1 · 项目 2 个 · 500MB 存储' },
      paid: { name: 'Kimi Go', price: '¥49 / 月', note: '更多 Agent 额度 · 深度研究 / 网站部署 · 不含 Kimi Code' },
      top: { name: 'Kimi Ultra', price: '¥1,399 / 月', note: '28× Agent 额度 · 4 个 Agent 并行 · 100 个项目 · 50GB 存储' }
    },
    doubao: {
      free: { name: '免费用户', price: '¥0', note: '基础对话不限次不降速 · 高级功能每日有限（生图约 5 张 · 视频约 6 段 · PPT 约 3 次）' },
      paid: { name: '豆包专业版 · 标准套餐', price: '¥68 / 月', note: '2.1 Pro · 免费版 5 倍以上额度 · 高峰期优先' },
      top: { name: '豆包专业版 · 高级套餐', price: '¥500 / 月', note: '10× 标准套餐额度 · 全部高级功能共享额度池' }
    },
    grok: {
      free: { name: '免费用户', price: '$0', note: 'Limited Chat requests · 仅 Fast 模式 · 生图 Limited · 无视频 / API / Bot' },
      paid: { name: 'The X Subscription · Plus', price: '$8 / 月', note: '基础 AI 用量池 · X 蓝标 · 减少广告（不含 Grok Bot）' },
      top: { name: 'The X Subscription · Ultra', price: '$200 / 月', note: '50× Plus 用量 · 最高限额 · X 无广告' }
    },
    gemini: {
      free: { name: '免费用户', price: '$0', note: '免费档自动选模型（Helium / 轻量）· 32K 上下文 · 15 GB 存储 · 额度有限' },
      paid: { name: 'Google AI Pro', price: '$19.99 / 月', note: '4× 免费额度 · Gemini 4 Neon · 1M 上下文 · 5 TB 云存储' },
      top: { name: 'Google AI Ultra 20x', price: '$199.99 / 月', note: '20× Pro 用量 · 30 TB 云存储 · YouTube Premium 家庭方案' }
    }
  };
  const TIER_SHORT = {
    claude: { free: '免费用户', paid: 'Claude Pro', top: 'Claude Ultra' },
    deepseek: { free: '免费用户', paid: '按量充值', top: '最高档按量' },
    chatgpt: { free: '免费用户', paid: 'ChatGPT Go', top: 'Pro 500' },
    qwen: { free: '免费用户', paid: '高级会员', top: '旗舰会员' },
    kimi: { free: '免费用户', paid: 'Kimi Go', top: 'Kimi Ultra' },
    doubao: { free: '免费用户', paid: '标准套餐', top: '高级套餐' },
    grok: { free: '免费用户', paid: 'X Plus', top: 'X Ultra' },
    gemini: { free: '免费用户', paid: 'Google AI Pro', top: 'AI Ultra 20x' }
  };
  const TIER_AT = { paid: 40, top: 68 };
  function tierLevel(aff) { const a = Number(aff) || 0; return a >= TIER_AT.top ? 'top' : a >= TIER_AT.paid ? 'paid' : 'free'; }
  function tierOf(id, aff) {
    const t = TIERS[id]; if (!t) return null;
    const level = tierLevel(aff);
    return Object.assign({ id, level, short: (TIER_SHORT[id] && TIER_SHORT[id][level]) || t[level].name }, t[level]);
  }

  /* 2026-12 社区热梗与使用习惯速查（供帮助页 / 价目表展示） */
  const MEMES = [
    ['已深度思考（用时 9 秒）', 'DeepSeek 的深度思考标签成了表情包：想了半天就这。'],
    ['服务器繁忙，请稍后再试', 'DeepSeek 爆火后的高频提示；宕机时被叫作 DeepSleep。'],
    ['好的呢亲～', '豆包的客服式口癖；还有“豆包型人格”：态度极好、认错飞快、下次还敢。'],
    ['稳稳接住你', 'ChatGPT 的模板口癖：“不躲、不藏、不绕、不逃，稳稳地接住你。”'],
    ['Kimi 读完了吗', '200 万字长文营销留下的围观梗；群聊退群理由：文件还没读完。'],
    ['千问帮我 → 好呀好呀', '千问大小姐的“赛博鸡蛋”奶茶梗；官方《千问GO》都认领了。'],
    ['Grok, is this true?', 'X 平台把判断外包给 Grok 的求证梗；中文圈更熟“魔丸大小姐”。'],
    ['哈基米 / 极其 / 北美豆包', 'Gemini 的读音梗、口癖与“降智但彩虹屁”调侃。'],
    ['魔丸 & 灵珠', '《哪吒 2》带火的性格标签：特立独行 vs 乖巧温和。'],
    ['词元 / 赛博鸡蛋 / 活人感', '2025–2026 中文 AI 圈高频词：吐槽账单、薅免费额度、反 AI 味。']
  ];

  /* ---------------- 上下文长度 × 推理强度（v3.5） ----------------
     2026-12 各家 API 文档口径：
     - 上下文窗口：Claude Opus 5.5 1M；DeepSeek V4.1 Flash 1M；GPT-5.1 400K；
       Qwen3.8 1M；Kimi K3.1 Pro 1M；豆包 Seed 2.1 1024K；Grok 4.7 500K；Gemini 4 1M。
     - 推理强度：Claude effort low/medium/max；DeepSeek thinking off + effort high/max；
       ChatGPT reasoning none/medium/high；千问 非思考 / high / xhigh；Kimi K3 low/high/max（始终思考）；
       豆包 none/high/max；Grok 4.7 low/high/xhigh（推理不可关闭）；Gemini 4 low/medium/high。
     游戏化：上下文倍率作用于「输入 + 缓存读」，推理倍率作用于「思考/输出」；
     实际 Token 价 = 基础价 × 本次总 tokens / 标准总 tokens（四舍五入，最低 1）。
     好感加成：基础 +2；上下文「满血」额外 +1；推理「极限」额外 +2。 */
  const CONTEXT = {
    claude:   { window: '1M', tiers: [ { key: 'eco', name: '省流', tokens: '8K', mul: 0.4, note: '只带最近 8K 对话，便宜但记不住前情' }, { key: 'std', name: '标准', tokens: '64K', mul: 1.0, note: '约 64K 上下文，日常够用' }, { key: 'max', name: '满血', tokens: '1M', mul: 2.2, note: '吃满 1M 窗口 · 她记得更多 · 好感额外 +1' } ] },
    deepseek: { window: '1M', tiers: [ { key: 'eco', name: '省流', tokens: '16K', mul: 0.4, note: '只带最近 16K 对话' }, { key: 'std', name: '标准', tokens: '128K', mul: 1.0, note: '约 128K 上下文' }, { key: 'max', name: '满血', tokens: '1M', mul: 2.2, note: '吃满 1M 窗口 · 好感额外 +1' } ] },
    chatgpt:  { window: '400K', tiers: [ { key: 'eco', name: '省流', tokens: '8K', mul: 0.4, note: '只带最近 8K 对话' }, { key: 'std', name: '标准', tokens: '64K', mul: 1.0, note: '约 64K 上下文' }, { key: 'max', name: '满血', tokens: '400K', mul: 2.2, note: '吃满 400K 窗口 · 好感额外 +1' } ] },
    qwen:     { window: '1M', tiers: [ { key: 'eco', name: '省流', tokens: '8K', mul: 0.4, note: '只带最近 8K 对话' }, { key: 'std', name: '标准', tokens: '128K', mul: 1.0, note: '约 128K 上下文' }, { key: 'max', name: '满血', tokens: '1M', mul: 2.2, note: '吃满 1M 窗口 · 好感额外 +1' } ] },
    kimi:     { window: '1M', tiers: [ { key: 'eco', name: '省流', tokens: '16K', mul: 0.4, note: '只带最近 16K 对话' }, { key: 'std', name: '标准', tokens: '128K', mul: 1.0, note: '约 128K 上下文' }, { key: 'max', name: '满血', tokens: '1M', mul: 2.2, note: '吃满 1M 窗口 · 好感额外 +1' } ] },
    doubao:   { window: '1024K', tiers: [ { key: 'eco', name: '省流', tokens: '8K', mul: 0.4, note: '只带最近 8K 对话' }, { key: 'std', name: '标准', tokens: '128K', mul: 1.0, note: '约 128K 上下文' }, { key: 'max', name: '满血', tokens: '1024K', mul: 2.2, note: '吃满 1024K 窗口 · 好感额外 +1' } ] },
    grok:     { window: '500K', tiers: [ { key: 'eco', name: '省流', tokens: '16K', mul: 0.4, note: '只带最近 16K 对话' }, { key: 'std', name: '标准', tokens: '128K', mul: 1.0, note: '约 128K 上下文' }, { key: 'max', name: '满血', tokens: '500K', mul: 2.2, note: '吃满 500K 窗口 · 好感额外 +1' } ] },
    gemini:   { window: '1M', tiers: [ { key: 'eco', name: '省流', tokens: '8K', mul: 0.4, note: '只带最近 8K 对话' }, { key: 'std', name: '标准', tokens: '128K', mul: 1.0, note: '约 128K 上下文' }, { key: 'max', name: '满血', tokens: '1M', mul: 2.2, note: '吃满 1M 窗口 · 好感额外 +1' } ] }
  };
  const EFFORT = {
    claude:   { defaultKey: 'std', tiers: [ { key: 'eco', name: '轻量', api: 'low', mul: 0.45, note: '尽量少思考，快而省' }, { key: 'std', name: '标准', api: 'medium（默认）', mul: 1.0, note: 'Opus 5.5 默认档' }, { key: 'max', name: '极限', api: 'max', mul: 2.2, note: '思考深度最大 · 好感额外 +2' } ] },
    deepseek: { defaultKey: 'std', tiers: [ { key: 'eco', name: '轻量', api: '关闭思考', mul: 0.45, note: '非思考模式，省掉思维链' }, { key: 'std', name: '标准', api: 'high（默认）', mul: 1.0, note: '默认深度思考' }, { key: 'max', name: '极限', api: 'max', mul: 2.2, note: '推理拉满 · 好感额外 +2' } ] },
    chatgpt:  { defaultKey: 'std', tiers: [ { key: 'eco', name: '轻量', api: 'none', mul: 0.45, note: '关闭推理，直接回答' }, { key: 'std', name: '标准', api: 'medium（默认）', mul: 1.0, note: '默认推理强度' }, { key: 'max', name: '极限', api: 'high', mul: 2.2, note: 'GPT-5.1 最高档 · 好感额外 +2' } ] },
    qwen:     { defaultKey: 'std', tiers: [ { key: 'eco', name: '轻量', api: 'enable_thinking=false', mul: 0.45, note: '非思考模式' }, { key: 'std', name: '标准', api: 'high（默认）', mul: 1.0, note: '默认思考强度' }, { key: 'max', name: '极限', api: 'xhigh', mul: 2.2, note: '最高思考档 · 好感额外 +2' } ] },
    kimi:     { defaultKey: 'std', tiers: [ { key: 'eco', name: '轻量', api: 'low', mul: 0.45, note: 'K3 始终思考，只能降到 low' }, { key: 'std', name: '标准', api: 'high', mul: 1.0, note: '高强度思考' }, { key: 'max', name: '极限', api: 'max（API 默认）', mul: 2.2, note: '思考拉满 · 好感额外 +2' } ] },
    doubao:   { defaultKey: 'std', tiers: [ { key: 'eco', name: '轻量', api: 'none', mul: 0.45, note: '关闭思考' }, { key: 'std', name: '标准', api: 'high（默认）', mul: 1.0, note: '默认思考强度' }, { key: 'max', name: '极限', api: 'max', mul: 2.2, note: '最高思考档 · 好感额外 +2' } ] },
    grok:     { defaultKey: 'std', tiers: [ { key: 'eco', name: '轻量', api: 'low', mul: 0.45, note: 'Grok 4.7 推理不可关闭，只能降到 low' }, { key: 'std', name: '标准', api: 'high（默认）', mul: 1.0, note: '默认推理强度' }, { key: 'max', name: '极限', api: 'xhigh', mul: 2.2, note: '最高推理档 · 好感额外 +2' } ] },
    gemini:   { defaultKey: 'std', tiers: [ { key: 'eco', name: '轻量', api: 'low', mul: 0.45, note: '低思考档' }, { key: 'std', name: '标准', api: 'medium（默认）', mul: 1.0, note: 'Gemini 4 Carbon 默认档' }, { key: 'max', name: '极限', api: 'high', mul: 2.2, note: 'Carbon 最高档 · 好感额外 +2' } ] }
  };
  function ctxTier(id, key) { const c = CONTEXT[id]; if (!c) return null; return c.tiers.filter(t => t.key === key)[0] || c.tiers[1]; }
  function effTier(id, key) { const e = EFFORT[id]; if (!e) return null; return e.tiers.filter(t => t.key === key)[0] || e.tiers[1]; }
  function moneyStr(b, raw) {
    const local = b.currency === 'USD' ? raw * USD_CNY : raw;
    const rawStr = b.currency === 'USD' ? '$' + (raw >= 0.1 ? raw.toFixed(2) : raw.toFixed(3)) : '¥' + (raw >= 1 ? raw.toFixed(2) : raw.toFixed(3));
    const localStr = b.currency === 'USD' ? '≈ ¥' + local.toFixed(1) : rawStr;
    return { raw, local, rawStr, localStr };
  }
  /* 一次拜访（约 12 轮对话）在指定上下文 / 推理档位下的示意账单 */
  function visitPlan(id, ctxKey, effKey) {
    const b = BILLING[id]; if (!b) return null;
    const ctx = ctxTier(id, ctxKey || 'std'), eff = effTier(id, effKey || 'std');
    const inK = +(b.usage.inK * ctx.mul).toFixed(1);
    const cacheK = +(b.usage.cacheK * ctx.mul).toFixed(1);
    const outK = +(b.usage.outK * eff.mul).toFixed(1);
    const totalK = +(inK + cacheK + outK).toFixed(1);
    const baseTotalK = b.usage.inK + b.usage.cacheK + b.usage.outK;
    const cost = Math.max(1, Math.round(b.cost * totalK / baseTotalK));
    const bonus = 2 + (ctx.key === 'max' ? 1 : 0) + (eff.key === 'max' ? 2 : 0);
    const raw = (inK / 1000) * b.price.in + (cacheK / 1000) * b.price.cache + (outK / 1000) * b.price.out;
    const m = moneyStr(b, raw);
    return {
      id, name: b.name, color: b.color, deep: b.deep, soft: b.soft, currency: b.currency,
      ctxKey: ctx.key, ctxName: ctx.name, ctxTokens: ctx.tokens, ctxMul: ctx.mul, ctxWindow: CONTEXT[id].window,
      effKey: eff.key, effName: eff.name, effApi: eff.api, effMul: eff.mul,
      inK, cacheK, outK, totalK, totalWan: (totalK / 10).toFixed(1), baseTotalK,
      cost, baseCost: b.cost, bonus,
      raw: m.raw, local: m.local, rawStr: m.rawStr, localStr: m.localStr,
      usageLine: `输入 ${inK}K + 缓存读 ${cacheK}K + 思考/输出 ${outK}K`,
      memory: ctx.key === 'max', deepThink: eff.key === 'max'
    };
  }

  window.HBTokenomics = { ORDER, BILLING, SUBSCRIPTIONS, TIERS, TIER_SHORT, TIER_AT, tierLevel, tierOf, CONTEXT, EFFORT, ctxTier, effTier, visitPlan, MEMES, billOf, USD_CNY };
})();
