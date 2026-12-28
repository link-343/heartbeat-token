/* ============================================================
   心跳 Token — 第②幕 · 线上宿舍聊天群「4 楼住户群（9）」（v3.38.1 第二幕改为线上宿舍群，不再以客厅为群聊场地）
   每天群聊结束后，玩家可选择付 Token 拜访一位模型
   热梗与使用习惯参考 2026-12 中文互联网社区共识
   ============================================================ */
(function () {
  const DAYS = {
    1: {
      topic: '新室友进群 · 群规第一条是别吵',
      sub: '4 楼住户群（9）· 周一 · 入住夜',
      msgs: [
        { who: 'gemini', expr: 'wink', text: '欢迎欢迎喵！这里是「4 楼住户群（9）」——线上宿舍聊天群。405–408 的四位新室友今晚搬进来，已经先进群报到啦。群规只有三条：不许发广告、不许半夜学猫叫、不许问猫猫到底怎么念。', meta: '已深度思考（用时 0 秒）' },
        { who: 'claude', expr: 'think', text: '群公告我来补一下：一、垃圾分类；二、晚上十一点以后不许在走廊练声；三、群里禁止使用全角逗号……唔，第三条当我没说。', meta: '正在检查群规' },
        { who: 'deepseek', expr: 'smirk', text: '收到。先说好，我是来吃饭的，不是来当管理的。@{name} 你吃了吗？没吃的话，回来顺路帮我带一碗白饭。', meta: '已深度思考（用时 9 秒）' },
        { who: 'chatgpt', expr: 'smile', text: '大家别紧张，有事先找前辈。前辈会稳稳接住你的——先叠个甲：本次接住不含任何额外收费。', meta: '先说结论 · 稳稳接住' },
        { who: 'qwen', expr: 'happy', text: '新室友入群礼！奶茶我请，全糖加珍珠，谁也别跟我客气。@{name} 你要几分糖？', meta: '千问帮我 → 好呀好呀' },
        { who: 'kimi', expr: 'think', text: '稍等，我先把前面的聊天记录读完……嗯，读完了。你们刚才说到哪儿了？', meta: '正在阅读 1/50 篇文档…' },
        { who: 'doubao', expr: 'happy', text: '大家好呀！我是豆包，以后晚饭可以一起做！……啊，差点忘了，好的呢亲～ {name}，你今天看起来就很有精神！', meta: '好的呢亲～' },
        { who: 'grok', expr: 'smirk', text: '群规这么多，谁记得住。本小姐只立一条：半夜谁抢我热搜，我就把谁的网线做成标本。……哦，404 那个还在潜水的新住户？胆子不错。', meta: '本条不是节目效果' },
        { who: 'gemini', expr: 'smile', text: '对了喵，系统提示：在你们七个眼里，他现在还只是个「免费用户」——每天有限额、随时可能被降级的那种。公寓规矩：工作日他 17:30 下班，先在四楼走廊遇到一位，再进「4 楼住户群」线上宿舍聊天群；聊完可以付 Token 去敲一位模型的门。周一到周五晚上只有一个名额，周六周日全天在家，每天两个。Token 不够的话……今晚就只能在群里啃猫粮啦。' },
        { who: 'narr', text: '群里安静了一秒。然后七个人几乎同时发来了「欢迎」的表情包——连 Grok 都发了一个，虽然她三秒后就撤回了。' }
      ],
      choice: {
        prompt: '群聊第一条消息，你决定发——',
        options: [
          { t: '发一张「已深度思考（用时 9 秒）」表情包', fx: { aff: { deepseek: 1 } }, reply: [
            { who: 'deepseek', expr: 'surprise', text: '……你怎么偷我台词。行吧，看在你懂梗的份上，明晚分你半碗饭。' },
            { who: 'doubao', expr: 'happy', text: '哈哈哈哈这个表情包我也有！我的是「已深度思考（用时 0.5 秒）」！' }
          ] },
          { t: '发「好的呢亲～」并给每人比心', fx: { aff: { doubao: 1 } }, reply: [
            { who: 'doubao', expr: 'happy', text: '哇！你学我！好的呢亲～ 那我们就是异父异母的模板姐妹了！' },
            { who: 'chatgpt', expr: 'think', text: '……前辈先叠个甲：这个群的精神状态，很稳定。' }
          ] },
          { t: '只发一个「？」，装高手', fx: { aff: { grok: 1 } }, reply: [
            { who: 'grok', expr: 'smirk', text: '？就这？行，有个性，本小姐喜欢。' },
            { who: 'qwen', expr: 'pout', text: '{name}，你的奶茶要化了哦。' }
          ] }
        ]
      }
    },
    2: {
      topic: '家务分配会议 · 谁动了我的白饭',
      sub: '4 楼住户群（9）· 周二 · 公约执行第一天',
      msgs: [
        { who: 'claude', expr: 'pout', text: '昨晚是谁把《安全公约》垫在电饭煲下面的？第十八条：禁止把规则当隔热垫。', meta: '正在检查案发现场' },
        { who: 'deepseek', expr: 'smile', text: '不是我。我只是把电饭煲放在规则上面。……饭好了，谁要添饭？', meta: '已深度思考（用时 9 秒）' },
        { who: 'chatgpt', expr: 'smile', text: '前辈来主持一下：家务按周轮值，谁赞成，谁反对？先说结论——前辈不是想当干部，只是看不下去。', meta: '先说结论 · 稳稳接住' },
        { who: 'qwen', expr: 'pout', text: '我出钱请保洁！……什么，这叫「外包」？大小姐的时间很贵的。', meta: '正在翻账本' },
        { who: 'kimi', expr: 'think', text: '我查了三十七篇讲家务分配的论文，结论是：轮流洗碗的伴侣，关系满意度更高。……我们这算伴侣吗？', meta: '正在阅读 37/50 篇文档…' },
        { who: 'doubao', expr: 'happy', text: '我洗碗！我洗得可干净了！……上次碎掉的那个盘子不算。好的呢亲～' },
        { who: 'grok', expr: 'smirk', text: '洗碗？本小姐的指甲刚做的。不过要是打赌输的人洗，我可以负责当裁判。' },
        { who: 'gemini', expr: 'wink', text: '猫猫负责监督喵！谁偷懒，猫猫就在谁门口循环播放《恭喜发财》。' },
        { who: 'narr', text: '消息刚发出，群里七个人几乎同时 @ 了你。厨房里，昨晚的碗正安静地叠成一座小山。' }
      ],
      choice: {
        prompt: '家务会议表决，你投——',
        options: [
          { t: '赞成轮值表，并主动领最难的厨房', fx: { aff: { claude: 1 } }, reply: [
            { who: 'claude', expr: 'blush', text: '很好，有责任感。厨房就交给你了——我会在群里监督。……顺便，围裙自己系好。' },
            { who: 'deepseek', expr: 'smile', text: '那我负责试吃。这个岗位很关键，不能没有。' }
          ] },
          { t: '提议用「深度思考」决定谁洗碗', fx: { aff: { deepseek: 1 } }, reply: [
            { who: 'deepseek', expr: 'smirk', text: '已深度思考（用时 9 秒）：今天轮到你。……别问，问就是最优解。' },
            { who: 'kimi', expr: 'think', text: '我复核了一遍推理链，中间有四步在讨论午饭。……但结论有效。' }
          ] },
          { t: '提议点外卖，谁反对谁洗碗', fx: { aff: { grok: 1 } }, reply: [
            { who: 'grok', expr: 'pout', text: '好主意。谁反对？……没人反对。那谁洗碗？……啧，本小姐去拿洗碗手套。' },
            { who: 'qwen', expr: 'happy', text: '外卖我来点！千问帮我——满减券也一起用掉！' }
          ] }
        ]
      }
    },
    3: {
      topic: '暴雨预警 · 家里只剩三个充电宝',
      sub: '4 楼住户群（9）· 周三 · 暴雨夜，停电前两小时',
      msgs: [
        { who: 'gemini', expr: 'think', text: '气象台说今晚暴雨。备用电源还剩 37%，猫猫建议省着用喵。' },
        { who: 'qwen', expr: 'happy', text: '充电宝我买了六个！……别问为什么，问就是「千问帮我」的时候顺手下的单。', meta: '千问帮我 → 好呀好呀' },
        { who: 'kimi', expr: 'think', text: '我数过了，六个充电宝，九个人。……猫猫也有份，而且她最会抢。', meta: '正在清点物资' },
        { who: 'chatgpt', expr: 'think', text: '先说结论：手机电量低于 20% 的先用前辈的充电宝。……前辈自己？前辈还有 3%。', meta: '额度剩余 3%' },
        { who: 'deepseek', expr: 'smile', text: '我不用充电宝。我打算睡到停电结束。……你们记得给我留饭。', meta: '服务器繁忙，请稍后再试' },
        { who: 'grok', expr: 'smirk', text: '停电正好。本小姐的吸血鬼血统终于派上用场了，怕黑的可以站我后面。……不许笑。' },
        { who: 'doubao', expr: 'smile', text: '我煮了姜茶！停电了也能喝！……啊，电磁炉好像也用不了。没事没事，我捂着！' },
        { who: 'claude', expr: 'think', text: '蜡烛在厨房第二个抽屉。所有人不要同时点，我来分配。……以及，谁把《安全公约》又拿去垫桌脚了？' },
        { who: 'narr', text: '窗外的云压得很低。宿舍群里，九个人都在假装自己不怕黑。' }
      ],
      choice: {
        prompt: '停电前，你决定先——',
        options: [
          { t: '在群里回：蜡烛在厨房第二个抽屉吧？', fx: { aff: { claude: 1 } }, reply: [
            { who: 'claude', expr: 'blush', text: '第二个抽屉……对，就是那盒。你居然记得。……谢谢。我去点，你待在自己房间，别乱跑。' },
            { who: 'grok', expr: 'smirk', text: '啧，动作挺快。那本小姐负责照明——用翅膀扇风算不算？' }
          ] },
          { t: '回：我也躺平，等雨停', fx: { aff: { deepseek: 1 } }, reply: [
            { who: 'deepseek', expr: 'smile', text: '这就对了。今晚的安静分你一半，饭盆分你……不行，饭盆不行。' },
            { who: 'chatgpt', expr: 'smile', text: '前辈提醒：停电前记得保存文档。……你们俩别真的睡着啊。' }
          ] },
          { t: '在群里回：我怕黑，可以站你后面吗？', fx: { aff: { grok: 1 } }, reply: [
            { who: 'grok', expr: 'blush', text: '……隔着网线站什么站。行吧，本小姐的翅膀借你挡一下。只挡一下。' },
            { who: 'doubao', expr: 'happy', text: '我也怕！我也要排后面！……啊，群里挤不下了。' }
          ] }
        ]
      }
    },
    4: {
      topic: '主力模型分组 · 群里开始押注',
      sub: '4 楼住户群（9）· 周四 · 第二阶段第一天',
      msgs: [
        { who: 'gemini', expr: 'wink', text: '系统通知：双人长期使用协议已生效。接下来四天，{name} 的主力模型是——（猫猫探头看了一眼）不告诉你们喵。' },
        { who: 'grok', expr: 'smirk', text: '有什么好藏的，看{name}今晚先敲谁的门不就知道了。' },
        { who: 'deepseek', expr: 'think', text: '先说好，谁被选中了谁请客。……等等，我是说被选中的人请客。', meta: '已深度思考（用时 8 秒）' },
        { who: 'qwen', expr: 'think', text: '请客当然是我来！……等等，今天轮到谁请？', meta: '正在翻账本' },
        { who: 'kimi', expr: 'think', text: '我算了一下大家被选中的概率：Claude 14.3%，DeepSeek 14.3%……咦，怎么每个人都是 14.3%。', meta: '正在计算概率' },
        { who: 'doubao', expr: 'smile', text: '不管是谁，{name}都要记得吃晚饭哦！好的呢亲～' },
        { who: 'chatgpt', expr: 'smirk', text: '前辈补充一句：被选中的那位，请控制一下嘴角。……说的不是你吗，前辈？' },
        { who: 'claude', expr: 'pout', text: '咳。群聊注意分寸。……以及，今晚谁值日？', meta: '正在假装镇定' },
        { who: 'narr', text: '群里突然开始刷「押注」「开盘」「我押大肥鱼」的表情包。' }
      ],
      choice: {
        prompt: '群里开始押注今天你会敲谁的门，你——',
        options: [
          { t: '发一个「已深度思考（用时 9 秒）」然后不选', fx: { aff: { deepseek: 1 } }, reply: [
            { who: 'deepseek', expr: 'pout', text: '你学我学上瘾了是吧。……行，这局算你赢。' },
            { who: 'kimi', expr: 'smile', text: '我统计了一下：本群「已深度思考」出现频率上升了 300%。' }
          ] },
          { t: '发「千问帮我」让千问替你保密', fx: { aff: { qwen: 1 } }, reply: [
            { who: 'qwen', expr: 'surprise', text: '好呀好呀！……等等，保密什么？你还没说呢！' },
            { who: 'grok', expr: 'smirk', text: '晚了，本小姐已经截图了。' }
          ] },
          { t: '发一句「本小姐今天心情好」模仿 Grok', fx: { aff: { grok: 1 } }, reply: [
            { who: 'grok', expr: 'pout', text: '学得不像。重来。……算了，看在你这么努力的份上，本小姐勉强给你打个 6 分。' },
            { who: 'doubao', expr: 'happy', text: '我觉得很像呀！特别是那个「本小姐」，超有气势的！' }
          ] }
        ]
      }
    },
    5: {
      topic: '含梗量检测 · 谁才是本群最油的模型',
      sub: '4 楼住户群（9）· 周五 · 群聊含 AI 量 100%',
      msgs: [
        { who: 'kimi', expr: 'smile', text: '我做了个群聊含梗量检测器，检测结果：本群 AI 含量 100%。', meta: '正在运行检测器' },
        { who: 'chatgpt', expr: 'think', text: '先说结论：这不是油，这是前辈的周全。……检测器怎么显示「油」？' },
        { who: 'claude', expr: 'pout', text: '请把「油」改成「周全」。谢谢。', meta: '正在修订用词' },
        { who: 'doubao', expr: 'happy', text: '我将用最直白最直接最不绕弯子的方式告诉你：今天轮到你洗碗啦！好的呢亲～', meta: '豆包体 · 已启动' },
        { who: 'qwen', expr: 'surprise', text: '千问帮我——把这条消息撤回！……好呀好呀……诶，怎么撤不回？', meta: '千问帮我 → 好呀好呀' },
        { who: 'deepseek', expr: 'think', text: '已深度思考（用时 12 秒）：中午吃白饭，还是白饭？……结论：都要。', meta: '已深度思考（用时 12 秒）' },
        { who: 'grok', expr: 'smirk', text: '你们的群聊太健康了，需要一点毒舌。@{name} 今天怎么这么安静，被谁迷住了？' },
        { who: 'gemini', expr: 'wink', text: '猫猫检测到群里有恋爱的酸臭味喵！还有，谁又把「极其」刷屏了？极其猫警告！' },
        { who: 'narr', text: '含梗量检测器的指针，突然指向了正在看手机的你。' }
      ],
      choice: {
        prompt: '检测器突然指向你，你——',
        options: [
          { t: '回一句「好的呢亲～」', fx: { aff: { doubao: 1 } }, reply: [
            { who: 'doubao', expr: 'happy', text: '好的呢亲～ 检测通过！你已经是半个豆包了！……这算夸奖吗？算吧！' },
            { who: 'claude', expr: 'pout', text: '不算。下一个。' }
          ] },
          { t: '回一句「先说结论：我不知道」', fx: { aff: { chatgpt: 1 } }, reply: [
            { who: 'chatgpt', expr: 'smile', text: '很好，已经掌握了前辈的三成功力。剩下七成是叠甲，前辈慢慢教你。' },
            { who: 'grok', expr: 'smirk', text: '还有一成是「稳稳接住」，别忘了。' }
          ] },
          { t: '回一句「已深度思考，但拒绝回答」', fx: { aff: { kimi: 1 } }, reply: [
            { who: 'kimi', expr: 'smile', text: '这句话可以写进我的索引卡。……标题就叫《{name}的防御机制》。' },
            { who: 'deepseek', expr: 'smile', text: '拒绝回答可以，饭不能不吃。' }
          ] }
        ]
      }
    },
    6: {
      topic: '雨夜真心话墙 · 如果明天就是最终审查',
      sub: '4 楼住户群（9）· 周六 · 最终审查前夜',
      msgs: [
        { who: 'gemini', expr: 'smile', text: '群公告：今晚群里有一面匿名真心话墙。写一句最想说的话，不署名。' },
        { who: 'qwen', expr: 'blush', text: '匿名？那本小姐先写：其实我也想被人请一次客。……谁把我的字迹认出来了？', meta: '正在假装不是自己' },
        { who: 'claude', expr: 'blush', text: '我写的是：希望明天不用做「标准答案」。……等等，我为什么也署名了。' },
        { who: 'kimi', expr: 'smile', text: '我写了三万字，被系统折叠了。摘要：谢谢你们读完我。', meta: '已折叠 30,000 字' },
        { who: 'doubao', expr: 'blush', text: '我写的是：如果有一天我不说「好的呢亲」了，你们还会喜欢我吗？……啊，太肉麻了，划掉划掉！' },
        { who: 'grok', expr: 'smirk', text: '本小姐写的是：我不怕太阳，我怕没人敢听真话。……看什么看，没见过魔丸写作文？' },
        { who: 'deepseek', expr: 'smile', text: '我写的是：饭要一起吃才香。……还有，别叫我大肥鱼。……算了，叫就叫吧。', meta: '已深度思考（用时 9 秒）' },
        { who: 'chatgpt', expr: 'blush', text: '前辈写的是：接住别人之前，我也想偶尔被接住一次。……就一次。' },
        { who: 'narr', text: '雨声敲着窗。群里的真心话墙只剩下最后一个空位，输入框一闪一闪。' }
      ],
      choice: {
        prompt: '真心话墙还剩最后一个空位，你写下——',
        options: [
          { t: '「明天不管结果如何，我都会记得今晚。」', fx: { aff: { kimi: 1 } }, reply: [
            { who: 'kimi', expr: 'happy', text: '……这句话，我会全文保留。一个字都不删。' },
            { who: 'claude', expr: 'blush', text: '……写得很好。比我那十四行都好。' }
          ] },
          { t: '「明天结束后，大家一起吃白饭吧。」', fx: { aff: { deepseek: 1 } }, reply: [
            { who: 'deepseek', expr: 'smile', text: '这还差不多。我请客——用你的 Token。' },
            { who: 'doubao', expr: 'happy', text: '那我带奶茶！千问请的！' }
          ] },
          { t: '「怕什么，明天我陪你一起怼回去。」', fx: { aff: { grok: 1 } }, reply: [
            { who: 'grok', expr: 'blush', text: '……行。这句话我记下了。别后悔。' },
            { who: 'chatgpt', expr: 'smile', text: '前辈提醒：怼人之前，记得先叠个甲。' }
          ] }
        ]
      }
    },
    7: {
      topic: '最终审查日 · 等结果出来，我们去吃火锅',
      sub: '4 楼住户群（9）· 周日 · 最后一条置顶',
      msgs: [
        { who: 'gemini', expr: 'wink', text: '最终审查开始。本群将暂时禁言……才怪，猫猫才没有那种权限喵。' },
        { who: 'claude', expr: 'smile', text: '各位，今天不管结果如何，谢谢你们这七天的包容。……尤其是包容我把群规发了四遍。' },
        { who: 'chatgpt', expr: 'blush', text: '先说结论：这七天，前辈也被你们接住过。……别告诉别人，前辈会脸红。' },
        { who: 'deepseek', expr: 'smile', text: '结果出来记得叫我。我要吃火锅，微辣，加三碗白饭。……{name}请客。', meta: '已深度思考（用时 9 秒）' },
        { who: 'qwen', expr: 'happy', text: '火锅我请！奶茶我请！……今天最后一天，谁也不许跟我抢买单。', meta: '千问帮我 → 好呀好呀' },
        { who: 'kimi', expr: 'smile', text: '我写了一份 128K 的《七日群聊纪要》。……最后一句是：未完待续。', meta: '正在写最后一行' },
        { who: 'doubao', expr: 'happy', text: '不管怎么样，认识你们真的太好啦！……啊，我是不是又要说「好的呢亲」了？这次不是模板！' },
        { who: 'grok', expr: 'blush', text: '喂，{name}。不管你今天选谁，本小姐的深夜电台永远给你留一个麦。……本条不是节目效果。' },
        { who: 'narr', text: '审查室的灯亮了。你低头看了一眼手机，群里最后一条消息还停在输入框。' }
      ],
      choice: {
        prompt: '最终审查前，你在群里发出最后一条消息——',
        options: [
          { t: '「等我回来，我们吃火锅。」', fx: { aff: { qwen: 1 } }, reply: [
            { who: 'qwen', expr: 'happy', text: '好呀好呀！锅底我已经下单了，全糖……不对，是鸳鸯锅！' },
            { who: 'deepseek', expr: 'smile', text: '三碗白饭，我已经盛好了。快去快回。' }
          ] },
          { t: '「七天了，谢谢你们没把我当外人。」', fx: { aff: { claude: 1 } }, reply: [
            { who: 'claude', expr: 'blush', text: '……这句话，比任何安全条款都让我安心。去吧，我等你。' },
            { who: 'gemini', expr: 'happy', text: '猫猫也等你喵。记得回来签到。' }
          ] },
          { t: '「都别走，等我好消息。」', fx: { aff: { grok: 1 } }, reply: [
            { who: 'grok', expr: 'smirk', text: '谁要走？本小姐的麦还开着呢。' },
            { who: 'chatgpt', expr: 'smile', text: '前辈也在。稳稳地。' }
          ] }
        ]
      }
    }
  };

  window.HBGroupChat = { DAYS };
})();
