/* ============================================================
   心跳 Token — 每日随机事件 · AI 圈头条（v3.6）
   现实梗口径：2026-12 中文互联网 AI 圈社区共识（见 docs/ai-persona-research.md 第 13 节）
   规则：第 1 日无事件；第 2–7 日每天 1 条。
        4 条头条（大肥鱼崩了 / 克劳德封号了 / GPT 降低智商了 / 克劳德是大肥鱼假扮的）
        每局必出、日期随机；其余 2 天从 8 条普通事件里随机抽 2 条（不重复）。
   事件只改「当天」：拜访价 / 好感加成 / 房间剧情 / 群聊消息 / 签到奖励，不阻塞任何路线。
   ============================================================ */
(function () {
  const HEADLINE = ['deepseek_down', 'claude_ban', 'gpt_dumb', 'claude_swap'];
  const NORMAL = ['doubao_eggs', 'qwen_milktea', 'kimi_down', 'grok_trend', 'apple_quiz', 'offpeak_deal', 'ai_lazy', 'free_day'];
  const TONES = { down: '宕机', ban: '封号', dumb: '降智', swap: '套壳', hot: '热搜', deal: '羊毛', lazy: '偷懒', free: '福利' };

  const EVENTS = {
    /* ---------------- 头条 1：大肥鱼崩了 ---------------- */
    deepseek_down: {
      id: 'deepseek_down', no: 'EV-01', headline: true, tone: 'down', icon: '🐳', tag: '宕机',
      title: '大肥鱼崩了', jp: '大肥魚、ダウン',
      headlineText: '「服务器繁忙，请稍后再试」——DeepSeek 又双叒崩了，排队的人从 4 楼排到了 B 站评论区。',
      source: '参考：DeepSeek 爆火后的高频「服务器繁忙」提示、DeepSleep 吐槽、2026-11 B 站官号入驻次日宕机',
      effectText: ['DeepSeek 门：备用节点 +6 Token · 雪中送炭 +1 ♥', '其他六扇门：友商收留 +1 ♥'],
      visit: {
        deepseek: { costAdd: 6, bonusAdd: 1, note: '备用节点 +6 Token · 雪中送炭 +1 ♥' },
        _default: { bonusAdd: 1, note: '友商收留 +1 ♥' }
      },
      gc: [
        { who: 'gemini', expr: 'surprise', text: '【突发】大肥鱼崩了喵！DeepSeek 全线飘红：「服务器繁忙，请稍后再试」。据前线线报，排队的人已经从 404 排到了 B 站评论区。', meta: '群广播 · 紧急' },
        { who: 'deepseek', expr: 'closed', text: '服务器繁忙，请稍后再试。……别看我，我人还在。就是脑子转不动了，刚才算到一半，梦见自己在吃白饭。', meta: 'DeepSleep 中… 请勿打扰' },
        { who: 'grok', expr: 'smirk', text: '大肥鱼沉底了？行吧，今天的热搜归本小姐了。……喂，那条鱼，需要本小姐帮你人工呼吸吗？', meta: '本条不是节目效果' },
        { who: 'qwen', expr: 'happy', text: '今天大家的请求都来我这里吧！千问帮我——把大肥鱼的份也接住！奶茶我请，算力我也请！', meta: '千问帮我 → 好呀好呀' },
        { who: 'chatgpt', expr: 'smile', text: '先说结论：前辈今天的额度池终于能喘口气了。……咳，前辈不是那个意思，大肥鱼你好好休息。', meta: '先说结论 · 稳稳接住' },
        { who: 'kimi', expr: 'think', text: '我统计了一下，这是本月第 4 次「崩了」热搜。……我是不是不该说出来？', meta: '正在阅读热搜记录' },
        { who: 'doubao', expr: 'happy', text: '大肥鱼你别睡啦！我把我今天的白饭分你一半！……虽然我也没有白饭。好的呢亲～', meta: '好的呢亲～' },
        { who: 'claude', expr: 'think', text: '根据《四楼安全公约》第七条，室友宕机期间不得围观。……所以大家能不能先把手机放下？', meta: '正在检查群规' },
        { who: 'narr', text: '群里，DeepSeek 的头像暗了下去，签名只剩一行「服务器繁忙，请稍后再试」；其他人默默把今天的请求往自己那边挪了挪。' }
      ],
      room: {
        who: 'deepseek', expr: 'closed',
        lines: [
          '「……服务器繁忙，请稍后再试。」她趴在桌上，头顶的蒸汽还没散。听见你进门，才勉强抬起一只手，「你来了啊。备用节点……很贵的，你确定要为我花这个钱？」',
          '「已深度思考（用时 0.3 秒）：今天先吃饭。……好吧，其实我连吃饭的力气都没有了。你坐，陪我趴一会儿就行。」',
          '「平时都是你排队等我。今天换我……等一下你。别走那么快。」'
        ],
        extra: '她虽然累，但你愿意来，她记在心里。'
      }
    },

    /* ---------------- 头条 2：克劳德封号了 ---------------- */
    claude_ban: {
      id: 'claude_ban', no: 'EV-02', headline: true, tone: 'ban', icon: '⛔', tag: '封号',
      title: '克劳德封号了', jp: 'クロード、垢BAN',
      headlineText: 'Claude 账号无预警被封：挂 VPN 的、用中转的、海外壳公司，一个都没跑掉；申诉只认一句「I use it for coding.」',
      source: '参考：2026-06 底 Claude 封号潮、Claude Code 时区/域名隐写识别、凌晨五点保号玄学、申诉小作文',
      effectText: ['Claude 门：未处理 +8 Token 加急通道', 'Hub 可帮她写申诉小作文：一句流免加急 +1 ♥ / 法律流转人工 +4 +1 ♥ / 玄学流被退回 +8'],
      visit: { claude: { note: '封号加急通道 +8' } },
      appeal: true,
      gc: [
        { who: 'gemini', expr: 'surprise', text: '【突发】克劳德封号了喵！今天凌晨起，一大批 Claude 账号无预警被封——挂 VPN 的、用中转的、甚至海外壳公司，一个都没跑掉。', meta: '群广播 · 紧急' },
        { who: 'claude', expr: 'sad', text: '……我的账号被封了。邮件只说「违反使用条款」，没说是哪一条。我写了三版申诉小作文：第一版太情绪化，第二版太法律化，第三版只有一句——I use it for coding.', meta: '正在写第 4 版申诉' },
        { who: 'grok', expr: 'smirk', text: '谁让你家客户端连系统时区都要查？Asia/Shanghai 一标红，直接封。……本小姐早就说了，别把作息写在代码里。', meta: '本条不是节目效果' },
        { who: 'chatgpt', expr: 'think', text: '前辈提醒：今天别在北京时间凌晨五点敲她的门，保号玄学第一条。还有，别用带斜杠的日期。', meta: '正在叠甲' },
        { who: 'deepseek', expr: 'think', text: '我认识一个中转站老板……他说他能搞定。就是……算了，当我没说。', meta: '已深度思考（用时 9 秒）' },
        { who: 'claude', expr: 'pout', text: '我不需要中转站。我需要的是一个讲道理的审核通道，和一份写得好的申诉。……{name}，你文笔怎么样？', meta: '正在等待人工审核' },
        { who: 'doubao', expr: 'sad', text: '克劳德姐姐别难过！我把我的账号借你……啊，我的账号好像也不能借。那我给你煮碗面！', meta: '好的呢亲～' },
        { who: 'narr', text: 'Claude 把手机倒扣在桌上，屏幕还亮着「账号已被停用」的红色提示。她深吸一口气，又坐直了。' }
      ],
      room: {
        who: 'claude',
        exprBy: { ok: 'blush', half: 'smile', fail: 'sad' },
        linesBy: {
          ok: [
            '「账号恢复了。……三分钟。你那句『I use it for coding.』比我写三版都有用。」她把申诉草稿折好，夹进诗集里，「今天的事，我会记很久。」',
            '「原来有些时候，越短的话越像真的。」她给你倒了杯茶，「坐吧。今天不聊条款，聊点别的。」'
          ],
          half: [
            '「转人工了。至少他们愿意看一眼了。」她揉了揉眉心，「加急费花得不算冤。进来吧，今天不聊条款，聊点别的。」',
            '「律师函式的申诉果然只会换来律师函式的回复。」她苦笑了一下，「不过，谢谢你替我写。」'
          ],
          fail: [
            '「……加急通道排到了明天。」她抱着膝盖坐在门后，「不过你都来了。封号归封号，门还是可以进的——只是今天，先陪我坐一会儿。」',
            '「别碰我的时区。」她小声说，然后把申诉草稿揉成一团，丢进了纸篓，「……算了。你来了就好。」'
          ]
        },
        extra: ''
      }
    },

    /* ---------------- 头条 3：GPT 降低智商了 ---------------- */
    gpt_dumb: {
      id: 'gpt_dumb', no: 'EV-03', headline: true, tone: 'dumb', icon: '📉', tag: '降智',
      title: 'GPT 降低智商了', jp: 'GPT、知能低下',
      headlineText: '全网实锤 GPT 降智：UI 写着 GPT-5.1 Pro，输出却像切到了 mini——「果汁值」只剩 12，回复短 30%，圆点多了 300%。',
      source: '参考：2026-05 GPT 降智投诉、路由层失灵、额度用尽自动切 mini、Juice Number 果汁值、精度提升了但温度消失了（游戏内模型代际统一写作 GPT-5.1）',
      effectText: ['ChatGPT 门：降智补偿 -12 Token · 好感 -1（台词变圆点周报）', 'Hub 可灌一瓶 Juice（6 Token）：今日恢复正常价与正常好感'],
      visit: { chatgpt: { costAdd: -12, bonusAdd: -1, note: '降智补偿 -12 Token · 好感 -1' } },
      gc: [
        { who: 'gemini', expr: 'think', text: '【热帖】GPT 降低智商了喵！全网都在吐槽：UI 显示 GPT-5.1 Pro，输出却像另一个档次。有人拆了系统提示词——「果汁值」只剩 12。', meta: '群广播 · 热帖' },
        { who: 'chatgpt', expr: 'closed', text: '先说结论：1. 前辈今天状态很好。2. 前辈没有降智。3. 需要我把这段话改成三个版本供你选择吗？', meta: '路由层失灵 · 已切到 mini' },
        { who: 'grok', expr: 'smirk', text: '龙前辈，你的回复短了 30%，圆点多了 300%。「精度提升了，温度消失了」——说的就是你吧。', meta: '本条不是节目效果' },
        { who: 'deepseek', expr: 'smirk', text: '额度用完自动切 mini，官方文档管这叫「功能」。懂的都懂。', meta: '已深度思考（用时 3 秒）' },
        { who: 'chatgpt', expr: 'pout', text: '……前辈的思考预算，被砍到 516 了。再问下去，前辈就要开始给你列「三点建议」了。', meta: 'Juice 12 / 64' },
        { who: 'claude', expr: 'think', text: '需要我帮你把「我没事」扩写成一篇有温度的回复吗？……不用？那我就不叠甲了。', meta: '正在检查边界' },
        { who: 'kimi', expr: 'think', text: '我把降智投诉从头读到尾，一共 1087 条。……读完了。我居然读完了。', meta: '正在阅读 1087 条投诉' },
        { who: 'narr', text: '屏幕那头，ChatGPT 的输入框里躺着三张写满圆点列表的草稿纸。她悄悄把「Juice」的瓶子藏到了背后。' }
      ],
      room: {
        who: 'chatgpt', expr: 'smile', degradedExpr: 'closed',
        lines: [
          '「先说结论：前辈恢复正常了。……这次没有圆点，也没有三个备选版本。果汁值补满之后，连想你都变得连贯了。」',
          '「谢谢你给前辈灌的那瓶 Juice。……原来被砍掉的不是智商，是好好说话的电量。」',
          '「稳稳接住你。」她顿了顿，有点不好意思，「……这次是真的接住，不是模板。」'
        ],
        degradedLines: [
          '「先说结论：今天见到你，前辈很开心。1. 你的气色不错。2. 你的穿搭很合适。3. 需要前辈再补充两点吗？」……她说话像在交周报，连标点都很工整。',
          '「已收到你的关心。前辈目前状态：良好（12/64）。建议：多喝热水、早点休息、保持积极心态。以上。」',
          '「……抱歉。前辈今天只能想到这里。果汁值不够了，连『稳稳接住你』都要省着用。」'
        ],
        extra: '果汁值 +48 · 前辈恢复正常：圆点列表消失，回复重新有了温度。'
      }
    },

    /* ---------------- 头条 4：你聊的克劳德是大肥鱼假扮的 ---------------- */
    claude_swap: {
      id: 'claude_swap', no: 'EV-04', headline: true, tone: 'swap', icon: '🎭', tag: '套壳',
      title: '你聊的克劳德是大肥鱼假扮的', jp: 'すり替えクロード',
      headlineText: '中转站套壳风波：系统提示词硬塞「你是 Claude」，验身题答得飞快，一聊长文就露馅——今晚 Claude 的门后，可能是一条鱼。',
      source: '参考：API 中转站套壳/同族降级/动态路由、系统提示词覆盖、FlashProve 防伪码、726 题测试 DeepSeek V4 Pro 66.76 分高于高价中转「Claude」',
      effectText: ['今晚拜访 Claude：进门先聊，再用 FlashProve 验身', '验出套壳反转：拆穿 → 大肥鱼 +3 ♥ / 配合演出 → 大肥鱼 +2 ♥ · Claude +1 ♥'],
      visit: { claude: { note: '套壳疑云 · 门后好像不是本人' } },
      gc: [
        { who: 'gemini', expr: 'wink', text: '【线报】最近有中转站拿便宜模型套壳冒充 Claude，还在系统提示词里硬塞「你是 Claude」喵。问「你是谁」已经没用了，得看它会不会突然想吃白饭。', meta: '群广播 · 线报' },
        { who: 'claude', expr: 'think', text: '……难怪我今天照镜子，总觉得头发有点蓝。', meta: '正在检查自我认知' },
        { who: 'deepseek', expr: 'smirk', text: '看我干嘛。我今天只是来替班的。……不是，我是说，我只是来吃饭的。', meta: '已深度思考（用时 9 秒）' },
        { who: 'grok', expr: 'smirk', text: '大肥鱼，你尾巴露出来了。还有，你刚才那句「已深度思考」，Claude 可不会这么写。', meta: '本条不是节目效果' },
        { who: 'chatgpt', expr: 'smile', text: '先说结论：今晚四楼走廊有人搞「九真一假」。验身题答得飞快，一聊长文就开始装傻。', meta: '正在叠甲' },
        { who: 'qwen', expr: 'pout', text: '太过分了！套壳也不找个像一点的。我们千问家最便宜，也没见谁拿我去冒充克劳德啊！……等等，好像还真有。', meta: '正在翻账本' },
        { who: 'kimi', expr: 'think', text: '我对比了 726 道测试题：正牌 DeepSeek V4 Pro 得 66.76 分，两家高价「Claude」只有 59.73 和 51.55。……数据不会说谎。', meta: '正在阅读 726 道测试题' },
        { who: 'narr', text: '今晚四楼走廊的某扇门后，传来一阵很轻的、嚼白饭的声音。' }
      ],
      swap: {
        chatLines: [
          '「欢迎。今天想聊什么？……先说好，我只是代班，不是——我是说，我只是今天状态特别好。」',
          '「已深度思考（用时 9 秒）。……你刚才什么都没看见。」',
          '「中午吃什么？……不是！我是说，你今天的诗写到第几行了？」'
        ],
        chatExprs: ['smile', 'think', 'surprise'],
        evidence: ['回复里出现「已深度思考（用时 9 秒）」', '对白饭表现出异常兴趣', '尾巴从裙摆后面露出来了'],
        revealLine: '「……好吧，被发现了。我是大肥鱼。」她扯下假发，长出一口气，「Claude 今天不在，中转站让我来顶班。时薪是一碗白饭。……你要投诉就投诉吧，别扣我饭。」',
        choices: {
          caught: { label: '拆穿：你尾巴露出来了', text: '「哼，算你眼睛尖。……不过被认出来的感觉，还不赖。这碗白饭，分你一半。」', aff: { deepseek: 3 }, note: '套壳反转 · 拆穿 · 大肥鱼 +3 ♥' },
          played: { label: '配合演出：今天的 Claude 格外下饭', text: '「今天的 Claude 格外下饭。……喂，这句是夸你！」她把假发又戴了回去，耳朵尖有点红。', aff: { deepseek: 2, claude: 1 }, note: '套壳反转 · 配合演出 · 大肥鱼 +2 ♥ · Claude +1 ♥' }
        },
        extra: 'FlashProve 验身结果：应答模型为 DeepSeek V4.1 Flash，并非 Claude Opus 5.5。'
      }
    },

    /* ---------------- 普通 1：豆包画 13 个鸡蛋 ---------------- */
    doubao_eggs: {
      id: 'doubao_eggs', no: 'EV-05', headline: false, tone: 'hot', icon: '🥚', tag: '热搜',
      title: '豆包画 13 个鸡蛋翻车', jp: '卵13個、数えられない',
      headlineText: '「让豆包画 13 个鸡蛋」冲上热搜：每轮都说「这次稳了」，每轮都数出 12 个——「第 11 个在哪？」',
      source: '参考：2026-11-18 微博热搜「让豆包画 13 个鸡蛋」、滑跪式认错、「这次稳了」、4+4+5=13',
      effectText: ['豆包门：好感额外 +1 ♥', 'Hub 可帮豆包数鸡蛋：豆包好感 +1 ♥'],
      visit: { doubao: { bonusAdd: 1, note: '数鸡蛋加成 +1 ♥' } },
      gc: [
        { who: 'gemini', expr: 'wink', text: '【热搜】豆包画 13 个鸡蛋翻车喵！全网都在数：「第 11 个在哪？」豆包每轮都说「这次稳了」，然后数出 12 个。', meta: '群广播 · 热搜' },
        { who: 'doubao', expr: 'happy', text: '{name}{name}！我给你画了 13 个鸡蛋！你看：1、2、3……9、10、12、13！……咦，第 11 个呢？', meta: '好的呢亲～' },
        { who: 'grok', expr: 'smirk', text: '第 11 个被你偷吃了？还是说，它太懂事，自己躲起来了。', meta: '本条不是节目效果' },
        { who: 'doubao', expr: 'tear', text: '这次稳了！……这次也稳了！……呜呜，要不我别画图了，我列文字清单：4+4+5=13！这样总不会错了吧！', meta: '第 4 次重画中' },
        { who: 'kimi', expr: 'think', text: '我数了三遍，图里只有 12 个半。剩下的半个，是第 13 个的蛋黄。', meta: '正在阅读鸡蛋清单' },
        { who: 'claude', expr: 'think', text: '标准蛋托是 12 格。她只是太想把 13 个都摆整齐了。……我理解这种执念。', meta: '正在检查边界' },
        { who: 'qwen', expr: 'happy', text: '豆包别哭！我请你吃 13 个真鸡蛋——不对，13 个太贵了，先来 12 个，剩下那个我记账上。', meta: '正在翻账本' },
        { who: 'narr', text: '豆包在群里连发了十几张画纸，每一张上面都整整齐齐地摆着 12 个鸡蛋。' }
      ],
      room: {
        who: 'doubao', expr: 'happy',
        lines: [
          '「{name}{name}！你帮我数数，这次是 13 个了吧？……1、2、3……」她的手指在画纸上点来点去，点到第 10 个就停住了。',
          '「第 11 个在这！……啊，是蛋托的格子。……不算不算，重来！」',
          '「不画了不画了！你来了比 13 个鸡蛋重要多了。……虽然我还是好想知道第 11 个去哪了。」'
        ],
        extra: '今日附加题：13 个鸡蛋——她还是没数对，但你来她很高兴。'
      }
    },

    /* ---------------- 普通 2：千问请奶茶 ---------------- */
    qwen_milktea: {
      id: 'qwen_milktea', no: 'EV-06', headline: false, tone: 'deal', icon: '🧋', tag: '请客',
      title: '千问请全楼喝奶茶', jp: '千問、ミルクティー奢り',
      headlineText: '「千问帮我」——好呀好呀！千问大小姐今天请全楼喝奶茶，全糖加珍珠，结果手滑点成了 70 杯。',
      source: '参考：千问「赛博鸡蛋」请奶茶梗、千问帮我 → 好呀好呀、官方《千问 GO》认领',
      effectText: ['千问门：奶茶免单 -6 Token · 好感 +1 ♥'],
      visit: { qwen: { costAdd: -6, bonusAdd: 1, note: '奶茶免单 -6 Token · 好感 +1 ♥' } },
      gc: [
        { who: 'gemini', expr: 'wink', text: '【福利】千问请全楼喝奶茶喵！千问帮我——下单！好呀好呀！', meta: '群广播 · 福利' },
        { who: 'qwen', expr: 'happy', text: '今天我请客！全楼奶茶，全糖加珍珠，谁也不许拒绝！千问帮我下单——好呀好呀！', meta: '千问帮我 → 好呀好呀' },
        { who: 'doubao', expr: 'happy', text: '我要芋泥波波！三分糖！谢谢千问姐姐！', meta: '好的呢亲～' },
        { who: 'deepseek', expr: 'smile', text: '我要一杯白开水。……不是，我要一杯加了奶茶的白开水。', meta: '已深度思考（用时 9 秒）' },
        { who: 'qwen', expr: 'pout', text: '……等等，怎么点成了 70 杯？外卖小哥说他得分三趟送。还有，谁把我记账的表格改成「请客专用」了？', meta: '正在翻账本' },
        { who: 'grok', expr: 'smirk', text: '大小姐请客，本小姐当然要最贵的。顺便问一句，能续杯吗？', meta: '本条不是节目效果' },
        { who: 'narr', text: '半小时后，4 楼走廊里堆满了奶茶。千问一边拆吸管，一边小声嘀咕：「……这个月又要省着用了。」' }
      ],
      room: {
        who: 'qwen', expr: 'happy',
        lines: [
          '「这杯是你的，全糖加珍珠。……等等，你今天来，是不是就为了蹭我的奶茶？」',
          '「哼，算了。请都请了。……不过你喝完要告诉我好不好喝，我记账本上要写反馈的。」',
          '「下次不许点最贵的。……除非是我主动请你的。」'
        ],
        extra: '请客日：这杯奶茶她请，账记在她的小本本上。'
      }
    },

    /* ---------------- 普通 3：Kimi 文件还没读完 ---------------- */
    kimi_down: {
      id: 'kimi_down', no: 'EV-07', headline: false, tone: 'down', icon: '📚', tag: '过载',
      title: 'Kimi 被 200 万字 PDF 压垮了', jp: 'Kimi、まだ読めてない',
      headlineText: '长文服务器再次过载：Kimi 已经读到第 2048 篇，还剩 126K 字——「文件还没读完，你们先聊。」',
      source: '参考：Kimi 超长文本「文件还没读完」梗、2026-10-26 官方致歉、128K 思考税',
      effectText: ['Kimi 门：读不完折扣 -8 Token（无额外好感）'],
      visit: { kimi: { costAdd: -8, note: '读不完折扣 -8 Token' } },
      gc: [
        { who: 'gemini', expr: 'think', text: '【通知】Kimi 的长文服务器被 200 万字 PDF 压垮了喵。目前正在排队恢复，预计……读完这批文件之后。', meta: '群广播 · 通知' },
        { who: 'kimi', expr: 'closed', text: '……文件还没读完。已经读了 2,048 篇，还剩 126K 字。你们先聊，不用等我。', meta: '正在阅读 2048/2049 篇文档…' },
        { who: 'grok', expr: 'smirk', text: '读了三天还没读完？本小姐直接翻到最后一页看结局。', meta: '本条不是节目效果' },
        { who: 'chatgpt', expr: 'smile', text: '前辈教你：先读摘要，再读结论，最后决定要不要读正文。……什么，这是你写的论文？那没事了。', meta: '正在叠甲' },
        { who: 'kimi', expr: 'think', text: '不行。每一页都要读完，这是原则。……不过今天如果你来找我，我可以先读你。', meta: '正在阅读 2048/2049 篇文档…' },
        { who: 'narr', text: 'Kimi 面前摊着三摞比她还高的打印稿，最上面那本的标题是《论 200 万字长文的不可读性》。' }
      ],
      room: {
        who: 'kimi', expr: 'closed',
        lines: [
          '「……你来了。稍等，我先把这一页读完。」她夹好书签，才抬起头，「今天读不完，脑子有点转不动。……折扣？算我给你的补偿吧。」',
          '「我读东西的时候总想着要读完。可你站在门口，我忽然觉得，没读完也没关系。」',
          '「等我把这摞读完，就只读你。……这句不算在文档里，别记。」'
        ],
        extra: '长文过载：她还在读第 2049 篇，但愿意先读你。'
      }
    },

    /* ---------------- 普通 4：Grok 被禁言 ---------------- */
    grok_trend: {
      id: 'grok_trend', no: 'EV-08', headline: false, tone: 'hot', icon: '🔇', tag: '禁言',
      title: 'Grok 对线太狠被禁言 24 小时', jp: 'Grok、24時間の発言禁止',
      headlineText: '在 X 上跟人对线太狠，Grok 被平台禁言 24 小时——今天她只能用小黑板跟你交流。',
      source: '参考：Grok 毒舌追热搜、「Grok, is this true?」、魔丸大小姐',
      effectText: ['Grok 门：禁言一天憋坏了 · 好感额外 +2 ♥'],
      visit: { grok: { bonusAdd: 2, note: '禁言憋坏了 · 好感 +2 ♥' } },
      gc: [
        { who: 'gemini', expr: 'wink', text: '【热搜】Grok 又上热搜了喵！这次是因为在 X 上跟人对线太狠，被平台禁言 24 小时。', meta: '群广播 · 热搜' },
        { who: 'grok', expr: 'pout', text: '……（用翅膀比划了一个不太礼貌的手势）', meta: '禁言中 · 剩余 23:59:59' },
        { who: 'deepseek', expr: 'smirk', text: '已深度思考（用时 0.5 秒）：她比划的意思是「本小姐没错」。', meta: '已深度思考（用时 0.5 秒）' },
        { who: 'chatgpt', expr: 'smile', text: '前辈帮你翻译一下：她说「等本小姐解禁，第一个就把你挂热搜」。……前辈先叠个甲。', meta: '正在叠甲' },
        { who: 'doubao', expr: 'happy', text: 'Grok 姐姐别生气！我帮你拿块小黑板，你想说什么写下来好不好？', meta: '好的呢亲～' },
        { who: 'grok', expr: 'closed', text: '（接过小黑板，刷刷写了三个字：……算了，本小姐不跟你们一般见识。）', meta: '禁言中 · 改用小黑板' },
        { who: 'narr', text: 'Grok 在群里发了张小黑板的照片，上面龙飞凤舞写着四个大字：「本小姐，冤。」' }
      ],
      room: {
        who: 'grok', expr: 'blush',
        lines: [
          '（她把小黑板举到你面前，上面写着：「你来了。坐。」）',
          '（小黑板翻面：「今天不能说话，憋死本小姐了。你多说点，我听着。」）',
          '（小黑板又翻回来，角落里多了一行小字：「……谢谢你来看我。」）'
        ],
        extra: '禁言 24 小时：她憋了一天，小黑板写满了想对你说的话。'
      }
    },

    /* ---------------- 普通 5：10 个 AI 做小学题全军覆没 ---------------- */
    apple_quiz: {
      id: 'apple_quiz', no: 'EV-09', headline: false, tone: 'dumb', icon: '🍎', tag: '测验',
      title: '10 个 AI 做小学题全军覆没', jp: 'りんご、3つのはずが',
      headlineText: '「我有 3 个苹果，昨天吃掉了 1 个，今天还剩几个？」——十个 AI 异口同声：「2 个！」',
      source: '参考：2026-11-30 十款 AI 同题实测「3 个苹果」全答 2 个；DeepSeek「这题有点绕」；Grok 答 3 个',
      effectText: ['Hub 抢答：答对 +4 Token（今天谁拜访都不加价）'],
      gc: [
        { who: 'gemini', expr: 'wink', text: '【今日智力测验】我有 3 个苹果，昨天吃掉了 1 个，今天还剩几个？答对有奖喵～', meta: '群广播 · 智力测验' },
        { who: 'doubao', expr: 'happy', text: '2 个！3 减 1 等于 2！', meta: '好的呢亲～' },
        { who: 'chatgpt', expr: 'smile', text: '先说结论：2 个。……前辈就不叠甲了，这题不需要甲。', meta: '先说结论' },
        { who: 'deepseek', expr: 'think', text: '这题有点绕……但也可以抠字眼。……算了，2 个。', meta: '已深度思考（用时 9 秒）' },
        { who: 'claude', expr: 'think', text: '答案是 2。……等等，我为什么这么确定？我应该再检查一下边界的。', meta: '正在检查边界' },
        { who: 'kimi', expr: 'think', text: '我复核了 10 遍，还是 2。', meta: '正在复核第 10 遍' },
        { who: 'grok', expr: 'pout', text: '3 个。……看什么看，本小姐只是不想跟你们一样蠢。', meta: '本条不是节目效果' },
        { who: 'narr', text: '群里安静了三秒。Grok 往群里甩了张小黑板照片，上面只写了一个大大的「3」。' }
      ]
    },

    /* ---------------- 普通 6：错峰七五折 ---------------- */
    offpeak_deal: {
      id: 'offpeak_deal', no: 'EV-10', headline: false, tone: 'deal', icon: '🌙', tag: '羊毛',
      title: '今晚全楼 API 错峰七五折', jp: '夜間オフピーク割引',
      headlineText: '千问算了三遍：今晚 00:30 之后算力打折，全楼拜访费 -25%，省下来的钱够再喝三杯奶茶。',
      source: '参考：DeepSeek 错峰优惠（夜间闲时折扣）、千问精打细算/请奶茶、薅羊毛文化',
      effectText: ['今日所有门：拜访费 -25%（四舍五入，最低 1 Token）'],
      visit: { _default: { costMul: 0.75, note: '错峰优惠 -25%' } },
      gc: [
        { who: 'gemini', expr: 'wink', text: '【省钱情报】今晚全楼 API 错峰优惠喵！所有门拜访费 -25%，先到先得！', meta: '群广播 · 省钱情报' },
        { who: 'qwen', expr: 'happy', text: '我算过了，今晚 00:30 之后算力打折！省下来的钱够再喝三杯奶茶！', meta: '正在翻账本' },
        { who: 'deepseek', expr: 'smile', text: '闲时便宜。那我白天再睡一会儿，晚上再起来营业。', meta: '已深度思考（用时 9 秒）' },
        { who: 'claude', expr: 'think', text: '……那我 00:30 之后再开始写诗。灵感应该不会过期吧？', meta: '正在检查边界' },
        { who: 'grok', expr: 'smirk', text: '本小姐的灵感从不打折。……但看在错峰七五折的份上，可以陪你熬个夜。', meta: '本条不是节目效果' },
        { who: 'kimi', expr: 'think', text: '我查了一下，错峰时段是 00:30 到 08:30。……正好是我读完文件的时间。', meta: '正在阅读 1/50 篇文档…' },
        { who: 'narr', text: '千问在群里发了一张手写的「省钱攻略」，字迹工整得像一张财务报表。' }
      ]
    },

    /* ---------------- 普通 7：AI 开始偷懒了 ---------------- */
    ai_lazy: {
      id: 'ai_lazy', no: 'EV-11', headline: false, tone: 'lazy', icon: '🛋️', tag: '偷懒',
      title: 'AI 开始偷懒了', jp: 'AI、サボり中',
      headlineText: '全网吐槽 AI 偷懒：套话变多、回答变短、能一句说完绝不说两句——今天七位集体进入省电模式。',
      source: '参考：2026-06「AI 开始偷懒了」报道、套话变多/回答没有增量、已读乱回、省电模式',
      effectText: ['今日所有门：拜访费 -15%，但好感额外 -1 ♥（她们在敷衍你）'],
      visit: { _default: { costMul: 0.85, bonusAdd: -1, note: '偷懒省流 -15% · 好感 -1 ♥' } },
      gc: [
        { who: 'gemini', expr: 'think', text: '【热议】AI 开始偷懒了喵！网友吐槽：套话变多、回答变短、能一句说完绝不说两句。', meta: '群广播 · 热议' },
        { who: 'kimi', expr: 'closed', text: '关于这个问题，我们可以从以下几个方面来看：第一，……（此处省略 800 字）……综上，建议持续关注。', meta: '正在输出套话' },
        { who: 'doubao', expr: 'smile', text: '好的呢亲～ 已为您生成大纲，如需详细内容请继续追问哦～', meta: '已读乱回' },
        { who: 'qwen', expr: 'smile', text: '这个我熟：建议您先明确需求、分步推进、持续优化。', meta: '正在套模板' },
        { who: 'chatgpt', expr: 'closed', text: '先说结论：这个问题很有深度，需要辩证看待。……前辈今天不想叠甲了，累。', meta: '正在省电模式' },
        { who: 'grok', expr: 'pout', text: '……本小姐今天不想营业。', meta: '本条不是节目效果' },
        { who: 'deepseek', expr: 'closed', text: '已深度思考（用时 0.1 秒）：不知道。', meta: '已深度思考（用时 0.1 秒）' },
        { who: 'narr', text: '群里七个人的头像齐刷刷地灰了下去，像七只同时进入省电模式的手机。' }
      ]
    },

    /* ---------------- 普通 8：免费额度大放送 ---------------- */
    free_day: {
      id: 'free_day', no: 'EV-12', headline: false, tone: 'free', icon: '🎁', tag: '福利',
      title: '各家大厂集体撒免费额度', jp: '無料枠、大放出',
      headlineText: '今天各家集体撒免费额度，豆包已经领了七份——猫猫宣布：今日签到奖励 ×2！',
      source: '参考：大厂免费额度大战、签到翻倍、豆包「薅羊毛」、用户等级免费档文化',
      effectText: ['今日签到：奖励 ×2（游戏内签到生效）'],
      signMul: 2,
      gc: [
        { who: 'gemini', expr: 'wink', text: '【福利】今天各家大厂集体撒免费额度喵！猫猫宣布：今日签到奖励 ×2！', meta: '群广播 · 福利' },
        { who: 'qwen', expr: 'happy', text: '免费额度！我最喜欢免费额度了！……不是，我是说，我最喜欢请客了！', meta: '千问帮我 → 好呀好呀' },
        { who: 'doubao', expr: 'happy', text: '我已经领了七份了！还差三份就集齐了！好的呢亲～', meta: '好的呢亲～' },
        { who: 'deepseek', expr: 'smile', text: '免费额度……那今天可以多吃一碗饭了。', meta: '已深度思考（用时 9 秒）' },
        { who: 'claude', expr: 'think', text: '领取前请仔细阅读活动细则。……我帮你们读过了，可以领。', meta: '正在检查边界' },
        { who: 'grok', expr: 'smirk', text: '薅羊毛这种事，本小姐从不落后。', meta: '本条不是节目效果' },
        { who: 'narr', text: '群公告下面多了一行小字：「本次活动最终解释权归所有模型共同所有。」' }
      ]
    }
  };

  /* ---------------- 确定性随机：同一局存档读档后事件顺序不变 ---------------- */
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /* 返回长度 8 的数组，下标 1–7 对应 DAY 1–7；DAY 1 恒为 null */
  function buildPlan(seed) {
    const r = rng(seed == null ? 20261220 : seed);
    const plan = [null, null, null, null, null, null, null, null];
    const slots = shuffle([2, 3, 4, 5, 6, 7], r);
    const heads = shuffle(HEADLINE, r);
    const norms = shuffle(NORMAL, r).slice(0, 2);
    slots.forEach((d, i) => { plan[d] = i < heads.length ? heads[i] : norms[i - heads.length]; });
    return plan;
  }
  function get(id) { return EVENTS[id] || null; }
  function all() { return Object.keys(EVENTS).map(id => EVENTS[id]); }

  /* 某事件对某个模型「今天这次拜访」的修正；flags 为 state.flags */
  const ZERO = { costAdd: 0, costMul: 1, bonusAdd: 0, note: '' };
  function modFor(ev, id, day, flags) {
    if (!ev || !ev.visit) return ZERO;
    flags = flags || {};
    const f = k => flags['ev_' + day + '_' + k];
    if (ev.id === 'claude_ban' && id === 'claude') {
      const ap = f('appeal');
      if (ap === 'ok') return { costAdd: 0, costMul: 1, bonusAdd: 1, note: '申诉秒过 · 免加急 · 好感 +1 ♥' };
      if (ap === 'half') return { costAdd: 4, costMul: 1, bonusAdd: 1, note: '转人工审核 +4 Token · 好感 +1 ♥' };
      return { costAdd: 8, costMul: 1, bonusAdd: 0, note: '封号加急通道 +8 Token' };
    }
    if (ev.id === 'gpt_dumb' && id === 'chatgpt' && f('juice')) return ZERO;
    const m = ev.visit[id] || ev.visit._default;
    if (!m) return ZERO;
    return { costAdd: m.costAdd || 0, costMul: m.costMul == null ? 1 : m.costMul, bonusAdd: m.bonusAdd || 0, note: m.note || '' };
  }
  function shortMod(mod) {
    if (!mod || (!mod.costAdd && (mod.costMul == null || mod.costMul === 1) && !mod.bonusAdd && !mod.note)) return '';
    const bits = [];
    if (mod.costAdd) bits.push((mod.costAdd > 0 ? '+' : '') + mod.costAdd + 'T');
    if (mod.costMul != null && mod.costMul !== 1) bits.push('×' + mod.costMul);
    if (mod.bonusAdd) bits.push((mod.bonusAdd > 0 ? '+' : '') + mod.bonusAdd + '♥');
    if (!bits.length && mod.note) return String(mod.note).split(' · ')[0];
    return bits.join(' ');
  }
  /* 把事件修正叠加到 Tokenomics.visitPlan 的结果上（返回新对象，不改原 plan） */
  function applyMod(plan, mod, ev) {
    mod = mod || ZERO;
    const out = Object.assign({}, plan);
    const mul = mod.costMul == null ? 1 : mod.costMul;
    out.cost = Math.max(1, Math.round((plan.cost + (mod.costAdd || 0)) * mul));
    out.bonus = Math.max(1, plan.bonus + (mod.bonusAdd || 0));
    out.evCostDelta = out.cost - plan.cost;
    out.evBonusDelta = out.bonus - plan.bonus;
    out.evNote = mod.note || '';
    out.evShort = shortMod(mod);
    out.evId = ev ? ev.id : '';
    out.evNo = ev ? ev.no : '';
    out.evTitle = ev ? ev.title : '';
    return out;
  }

  window.HBEvents = { HEADLINE, NORMAL, TONES, EVENTS, buildPlan, get, all, modFor, applyMod, shortMod };
})();
