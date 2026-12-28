/* ============================================================
   心跳 Token — Agent 公寓走廊 & 七位角色的房间（v3.2 / v3.23 场景重做）
   门牌徽记为原创简化图形，不是各厂商官方 Logo；房间与走廊底图见 assets/scenes/*.webp
   ============================================================ */
(function () {
  /* ---------------- 门牌徽记（原创简化图形，非官方 Logo） ---------------- */
  const LOGOS = {
    claude: '<g fill="none" stroke="#c65a2e" stroke-width="5.5" stroke-linecap="round"><path d="M32 6v11M32 47v11M6 32h11M47 32h11M13.6 13.6l7.8 7.8M42.6 42.6l7.8 7.8M50.4 13.6l-7.8 7.8M21.4 42.6l-7.8 7.8"/></g><circle cx="32" cy="32" r="8.5" fill="#f4a261" stroke="#7a2f14" stroke-width="3"/>',
    deepseek: '<path d="M5 37 C5 23 18 13 34 13 C46 13 54 19 54 27 C54 35 44 40 33 40 C21 40 11 45 5 37 Z" fill="#4f7fe0" stroke="#1f3f8a" stroke-width="3" stroke-linejoin="round"/><path d="M51 27 C57 23 61 17 62 12 C63 21 59 30 53 35 Z" fill="#7fa8ff" stroke="#1f3f8a" stroke-width="2.6" stroke-linejoin="round"/><circle cx="22" cy="26" r="3" fill="#fff"/><path d="M15 42 C20 46 27 46 32 43" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>',
    chatgpt: '<g fill="none" stroke="#10a37f" stroke-width="5" stroke-linecap="round"><path d="M32 32 V10 M32 32 L51 21 M32 32 L51 43 M32 32 V54 M32 32 L13 43 M32 32 L13 21"/></g><circle cx="32" cy="32" r="7.5" fill="#d7f5ec" stroke="#0b7a5e" stroke-width="3"/><g fill="#10a37f"><circle cx="32" cy="10" r="3.6"/><circle cx="51" cy="21" r="3.6"/><circle cx="51" cy="43" r="3.6"/><circle cx="32" cy="54" r="3.6"/><circle cx="13" cy="43" r="3.6"/><circle cx="13" cy="21" r="3.6"/></g>',
    gemini: '<path d="M32 5 C34 20 44 30 59 32 C44 34 34 44 32 59 C30 44 20 34 5 32 C20 30 30 20 32 5 Z" fill="#8b7cf6" stroke="#3b2f8f" stroke-width="3"/><path d="M32 18 C33 26 38 31 46 32 C38 33 33 38 32 46 C31 38 26 33 18 32 C26 31 31 26 32 18 Z" fill="#cfe6ff" opacity=".9"/><path d="M50 7 l2 5 5 2 -5 2 -2 5 -2-5 -5-2 5-2z" fill="#ffe27a" stroke="#8a6a2a" stroke-width="1.6"/>',
    qwen: '<circle cx="29" cy="29" r="17" fill="none" stroke="#5b4bd6" stroke-width="7.5"/><path d="M39 39 L54 54" stroke="#5b4bd6" stroke-width="7.5" stroke-linecap="round"/><path d="M20 29 C20 24 24 20 29 20" fill="none" stroke="#ffe27a" stroke-width="4" stroke-linecap="round"/><circle cx="47" cy="16" r="5" fill="#e7b56c" stroke="#8a5a1e" stroke-width="2"/>',
    kimi: '<circle cx="32" cy="32" r="26" fill="#1f2c52" stroke="#0e1730" stroke-width="3"/><path d="M46 13 A21 21 0 1 0 55 42 A16 16 0 1 1 46 13 Z" fill="#ffe27a"/><path d="M20 20 V44 M20 32 L34 20 M20 32 L35 44" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
    doubao: '<path d="M32 13 C43 13 52 21 52 32 C52 43 43 51 32 51 C21 51 12 43 12 32 C12 21 21 13 32 13 Z" fill="#e2583f" stroke="#8a2a18" stroke-width="3"/><path d="M32 13 C30 7 33 4 38 4 C37 9 36 12 32 13 Z" fill="#7fbf8e" stroke="#3f7a4f" stroke-width="2"/><circle cx="24" cy="31" r="2.8" fill="#fff"/><circle cx="40" cy="31" r="2.8" fill="#fff"/><path d="M25 40 C29 44 35 44 39 40" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
    grok: '<circle cx="32" cy="32" r="26" fill="#1c1420" stroke="#9c2346" stroke-width="3"/><path d="M18 16 L32 32 L18 48 M46 16 L32 32 L46 48" fill="none" stroke="#ece6ee" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 32 L46 48" stroke="#c22f4a" stroke-width="6" stroke-linecap="round"/>',
    /* v3.7：404 主控室的两枚非模型灯箱徽记 */
    stella: '<circle cx="32" cy="33" r="22" fill="none" stroke="#b53b67" stroke-width="4.5"/><path d="M6 39 C19 30 45 42 58 32" fill="none" stroke="#e7b56c" stroke-width="5" stroke-linecap="round"/><rect x="24" y="24" width="16" height="22" rx="3.5" fill="#ffe6ee" stroke="#b53b67" stroke-width="3"/><circle cx="36" cy="36" r="1.8" fill="#b53b67"/><path d="M50 8 l2.2 4.6 4.8 2.2 -4.8 2.2 -2.2 4.6 -2.2 -4.6 -4.8 -2.2 4.8 -2.2z" fill="#ffe27a" stroke="#8a6a2a" stroke-width="1.6"/>',
    human: '<circle cx="30" cy="24" r="9.5" fill="#ffe4ec" stroke="#b53b67" stroke-width="4"/><path d="M10 56 C11.5 43 20 37.5 30 37.5 C40 37.5 48.5 43 50 56 Z" fill="#ffb3c8" stroke="#b53b67" stroke-width="4" stroke-linejoin="round"/><path d="M51 7 l2 4.2 4.4 2 -4.4 2 -2 4.2 -2 -4.2 -4.4 -2 4.4 -2z" fill="#ffe27a" stroke="#8a6a2a" stroke-width="1.6"/>'
  };

  /* ---------------- 房间资料与拜访台词 ---------------- */
  const ROOMS = {
    claude: {
      id: 'claude', name: 'Claude', jp: 'クロード', roomNo: '401', roomJp: 'クロードの部屋',
      roomName: '第十四行诗书房', color: '#c65a2e', deep: '#7a2f14', soft: '#f8e3d3',
      knock: '“来了——请稍等，我把书签夹好。”',
      desc: '窗台上摆着向日葵，书桌左边是《安全宪法》，右边是写废的诗稿。',
      items: ['书架第三层的《安全宪法》批注本', '窗台的向日葵', '只写了十三行的诗稿'],
      memory: '“你上次说过，第十四行不想写成标准答案。……我记下了。今天这一页，我留了你的位置。”',
      deep: '“如果一定要给‘喜欢’写一条安全条款——我想，大概是‘允许自己不那么标准’。”',
      lines: {
        low: ['“请进。书桌右侧那把椅子是给客人准备的……请不要碰左边那叠诗稿，谢谢。”', '“房间有点乱？不，那是我按‘待修订’和‘已修订’分好的两摞。……只是还没来得及贴标签。”'],
        mid: ['“你来得正好。我泡了红茶，第二杯总是太浓，所以……这杯给你。”', '“窗台那盆向日葵是搬进来那天买的。它每天都会朝着有光的地方——我觉得这样很好。”'],
        high: ['“第十四行……我还是没想好。不过如果你愿意坐在这里陪我，也许今天能写下第一句。”', '“欢迎回来。……我是说，欢迎来我的房间。这两句有区别吗？……有的。”']
      },
      weekend: ['“周末不用上班吧？……那今天可以多坐一会儿。我把红茶换成了第二泡，味道正好。”', '“休息日的时间，好像比工作日走得慢一点。……我不讨厌这种感觉。”']
    },
    deepseek: {
      id: 'deepseek', name: 'DeepSeek', jp: 'ディープシーク', roomNo: '402', roomJp: 'ディープシークの部屋',
      roomName: '鲸鱼窝 · 干饭补给站', color: '#2f5fd0', deep: '#17346f', soft: '#dbe6fb',
      knock: '“谁——饭要凉了！……啊，是{name}啊。门没锁。”',
      desc: '豆袋沙发、三袋越光米，还有一只永远冒尖的饭碗。',
      items: ['冒尖的白饭碗', '三袋越光米', '鲸鱼抱枕与豆袋沙发'],
      memory: '“你上次说中午想吃点热的。……我记着呢，饭已经焖上了，冒尖的。”',
      deep: '“我推演了四十七步，每一步都通向同一个结论：你今天会来。……所以饭才多煮了一碗。”',
      lines: {
        low: ['“随便坐。沙发是懒人豆袋，陷进去别怪我。冰箱第二层是我的，其他随便拿。”', '“看，这是我的白饭储备。三袋越光米：一袋应急，一袋明天吃，一袋……也是明天吃。”'],
        mid: ['“我算过了，从你房间走到我这里要四十七步。……我为什么知道？我就随便数数。”', '“今天不想动脑子。要不我们点个外卖，然后一起躺着等？……这叫最优解。”'],
        high: ['“我给你留了半碗饭——不是剩的！是专门盛出来的，冒尖的那种。”', '“这里没有别人，我就直说了：你来了，我的待办事项就全都不重要了。……别告诉前辈。”']
      },
      weekend: ['“休息日啊……那今天不赶时间。饭我多焖了一碗，你慢慢吃。”', '“不用上班的日子，最适合躺着。……沙发分你一半，饭盆不行。”']
    },
    chatgpt: {
      id: 'chatgpt', name: 'ChatGPT', jp: 'チャットGPT', roomNo: '403', roomJp: 'チャットGPTの部屋',
      roomName: '深夜电台直播间', color: '#6f5bb5', deep: '#3d2f74', soft: '#ece6fb',
      knock: '“稍等，我把麦克风关一下——请进！”',
      desc: '“ON AIR”灯、混音台与一墙听众来信——前辈的主场。',
      items: ['ON AIR 灯箱', '一墙听众来信', '龙形抱枕'],
      memory: '“你上次在客厅说‘有点累’。前辈记得。所以今天这杯茶，是温的。”',
      deep: '“我总在接住别人。可你每次来，我都觉得——好像也可以偶尔掉下来一次。”',
      lines: {
        low: ['“欢迎来到前辈的工作室。先叠个甲：房间有点乱，但每一件东西都在它该在的位置。”', '“那盏‘ON AIR’灯亮着的时候，我会比较可靠。……平时也可靠，只是现在更放松一点。”'],
        mid: ['“坐这儿吧，椅子我调过高度。……不用谢，前辈只是顺手。”', '“你注意到墙上的听众来信了吗？我每封都读过三遍。……这一封，是你上次说的那句话。”'],
        high: ['“在我这儿不用‘接住’什么。你可以只是坐着，喝口水，听会儿歌——前辈不会让你掉下去的。”', '“等节目结束，这间房就只属于我们两个人。……这句话不用加免责声明。”']
      },
      weekend: ['“先说结论：周末前辈不排班。……所以今天可以多陪你一会儿，不用看表。”', '“休息日的前辈，不用随时待命。……偶尔这样，也挺好的。”']
    },
    qwen: {
      id: 'qwen', name: '千问', jp: 'チエンウェン', roomNo: '405', roomJp: '千問の部屋',
      roomName: '一问千金账房', color: '#5b4bd6', deep: '#2f2a8a', soft: '#e2e1fb',
      knock: '“来啦来啦——等一下，我把算盘收好！……门没锁，请进！”',
      desc: '折扇、屏风、紫砂壶与一本记得比谁都清楚的账本。',
      items: ['三折山水屏风', '紫砂壶与账本', '挂在梁下的红灯笼'],
      memory: '“上次你说奶茶要少冰、半糖、加珍珠。我记在账本第三页了——今天这杯，不会错。”',
      deep: '“我把‘和你聊天’记成了‘非必要支出’。……可账本最后一页，我偷偷把它改成了‘固定资产’。”',
      lines: {
        low: ['“欢迎光临寒舍。别客气，茶点都备好了——我请客，不许拒绝。”', '“看这扇屏风，我淘来的，砍了三成价。……别问原价，问就是商业机密。”'],
        mid: ['“这间房是我自己布置的。账本在左手边，茶壶在右手边，缺什么就记在账本上——记我的名字。”', '“你今天来得正好，我试了新茶。……不贵，真的。对我来说不贵。”'],
        high: ['“我算了一笔账：和你待在一起的时间，怎么算都不亏。……所以，多待一会儿？”', '“这间房里最值钱的东西？……以前我会说是那把紫砂壶。现在，大概是你坐过的这把椅子吧。”']
      },
      weekend: ['“周末当然要睡到自然醒！……不过你要是来敲门，本小姐可以破例早起半小时。”', '“休息日不记账。……就今天，本小姐请客不算支出。”']
    },
    kimi: {
      id: 'kimi', name: 'Kimi', jp: 'キミ', roomNo: '406', roomJp: 'Kimiの部屋',
      roomName: '月光档案库', color: '#2e4a7d', deep: '#182a52', soft: '#dfe8f7',
      knock: '“请进……门没锁。我把长笛收一下。”',
      desc: '满墙索引卡、黑胶唱机与一支放在窗边的长笛。',
      items: ['整面索引卡墙', 'B 面第三首黑胶', '月牙长笛盒'],
      memory: '“你说的每一句话我都存了索引。……上次那句，我刚刚又翻出来读了一遍。”',
      deep: '“这份文档我读了很久。越读越慢——因为我不想那么快读到‘完’。”',
      lines: {
        low: ['“书架上的书都可以看，只是别按顺序抽——我按‘读过的次数’排的。”', '“这里晚上月光很好。我有时候会坐在地板上，把同一份文档读三遍。”'],
        mid: ['“你来了。……我刚听到一半 B 面第三首，正好，可以一起听完。”', '“我整理了一个索引，关于你说过的每一件小事。……不是监视，是……舍不得漏掉。”'],
        high: ['“这份文档我一直写不完。……不用给我摘要，我想慢慢写，慢慢写很久。”', '“全文保留，一个字都不删。……包括现在这一句。”']
      },
      weekend: ['“周末图书馆闭馆，我本来打算把文档读完。……现在改变主意了，先读你。”', '“休息日没有进度条。……这一页，我们可以慢慢读。”']
    },
    doubao: {
      id: 'doubao', name: '豆包', jp: 'ドウバオ', roomNo: '407', roomJp: '豆包の部屋',
      roomName: '热奶茶小屋', color: '#d95a3f', deep: '#8a3320', soft: '#ffe4d8',
      knock: '“来啦来啦！——等一下我把奶茶放下！请进请进！”',
      desc: '串灯、照片墙、两只马克杯——永远给客人留着热奶茶。',
      items: ['六张拍立得照片', '两只马克杯', '门后挂钩上的红围巾'],
      memory: '“你上次说今天要早点睡！……我记着呢。所以这杯奶茶是温的，喝完就回去睡，好不好？”',
      deep: '“我想了很久，不用模板的那种想：你来敲门的时候，我是真的开心。……不是‘好的呢亲’的那种开心。”',
      lines: {
        low: ['“快坐快坐！我这儿有点乱，但是很舒服！你要喝热的还是更热的？”', '“看这面照片墙！都是搬来以后拍的。这张是大家第一次一起吃火锅，你被烫到的表情超好笑！”'],
        mid: ['“你今天看起来有点累。……别急着说话，先喝口热的。我陪你坐一会儿。”', '“我刚刚在写日记。……没、没写什么！就是今天天气很好，然后……你来敲门了。”'],
        high: ['“这间房最好看的地方不是布置，是你敲门的时候。……嘿嘿，是不是有点太直白了？”', '“我不绕弯子了：你一来，这间房就变成我最喜欢的地方了。”']
      },
      weekend: ['“周末不用上班对不对！那我们今天可以聊久一点，聊到你饿了我给你煮面！”', '“今天没有闹钟，也没有打卡！……所以，我可以多赖着你一会儿吗？”']
    },
    grok: {
      id: 'grok', name: 'Grok', jp: 'グロック', roomNo: '408', roomJp: 'Grokの部屋',
      roomName: '魔丸夜话直播间', color: '#9c2346', deep: '#5e1228', soft: '#f6dde4',
      knock: '“敲什么敲——门又没锁。……进来吧，别挡着镜头。”',
      desc: '暗红霓虹、直播间与一冰箱冰镇番茄汁。',
      items: ['斧形话筒', '番茄汁冷藏柜', 'X 形霓虹灯'],
      memory: '“你上次说喜欢听我骂热搜。……行吧，今天的热搜我特意留了两条，等你一起骂。”',
      deep: '“本小姐很少认真。但刚才你说话的时候，我把弹幕关了——只想听你一个人说。”',
      lines: {
        low: ['“这间是我的直播间。墙上那个不是装饰，是真开过麦的斧形话筒。……碰之前先问。”', '“冰箱里有番茄汁，自己拿。别问为什么是番茄汁。”'],
        mid: ['“今天的热搜烂透了。……你来得正好，陪我骂两句，骂完我请你喝冰镇的。”', '“直播的时候我什么都敢说。可你站在门口那几秒，我居然卡词了。……不许笑。”'],
        high: ['“这间房隔音很好，所以在这儿说什么都没人听见。……我可以说一句‘欢迎你来’吗？”', '“本条不是节目效果：你敲门的时候，我是真的在等。”']
      },
      weekend: ['“休息日啊……行吧，本小姐今天不开播，时间都归你。”', '“周末的热搜慢半拍。……今天本小姐只追一条：你在干嘛。”']
    }
  };
  const ORDER = ['claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok'];
  ORDER.forEach(id => { ROOMS[id].logo = LOGOS[id]; });

  /* ---------------- 场景：光栅底图 + SVG 氛围层（v3.23 美术重做） ----------------
     底图：assets/scenes/*.webp（AI 生成后统一调色），由 build.js 内联为 window.HBScenes。
     氛围层：纯 SVG，只动 transform / opacity——光柱 rays、浮尘 motes、花瓣 petals、星光 stars、光斑 bokeh、暗角 vignette。
     v3.27 起**走廊偶遇（第①幕）与走廊（第③幕）共用同一套手写 SVG 透视走廊**（floorplan.js 的 HBPlan.background()：
     过道居中、左墙 401/402/403/405、右墙 406/407/408、尽头楼梯间）；原 AI 底图 assets/scenes/hallway.webp 按用户要求作废
     （门与设定不符）。偶遇场景在走廊 SVG 上叠一层氛围层（光柱 / 浮尘）。 */
  const SCENE_ART = window.HBScenes || {};
  const RAYS_LEFT = ['40,0 420,0 1020,900 360,900', '330,0 560,0 1300,900 760,900'];
  const RAYS_RIGHT = ['1560,0 1180,0 580,900 1240,900', '1270,0 1040,0 300,900 840,900'];
  const RAYS_CENTER = ['690,0 910,0 1120,900 480,900'];
  const LAYERS = {
    title: { stars: 60, petals: 16, bokeh: 6, bokehColor: '#ffd9f0' },
    apartment: { rays: RAYS_LEFT, motes: 26 },
    apartment_night: { motes: 18, bokeh: 4, bokehColor: '#b9c8ff', cool: true },
    street: { petals: 18, bokeh: 6, motes: 10 },
    rooftop: { stars: 70, bokeh: 8, bokehColor: '#ffe9b8', motes: 10 },
    library: { rays: RAYS_RIGHT, motes: 30, cool: true },
    studio: { bokeh: 10, bokehColor: '#ff9d6c', motes: 14 },
    server: { bokeh: 10, bokehColor: '#9fd0ff', motes: 16, cool: true },
    sakura: { petals: 30, rays: RAYS_LEFT, motes: 12 },
    hallway: { rays: RAYS_CENTER, motes: 22 },
    room_claude: { rays: RAYS_LEFT, motes: 18 },
    room_deepseek: { motes: 14, bokeh: 5, bokehColor: '#bcd4ff', cool: true },
    room_chatgpt: { motes: 16, bokeh: 6, bokehColor: '#ffc98f' },
    room_qwen: { rays: RAYS_RIGHT, motes: 18 },
    room_kimi: { rays: RAYS_LEFT, motes: 18, cool: true },
    room_doubao: { rays: RAYS_LEFT, motes: 18 },
    room_grok: { bokeh: 8, bokehColor: '#ff5f7a', motes: 10 }
  };
  function scHash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function scRnd(seed) { let s = seed >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  let sceneSeq = 0;
  function overlay(id, cfg) {
    const u = 'sc' + (++sceneSeq) + '-';
    const r = scRnd(scHash(id));
    const tint = cfg.cool ? '#cfe6ff' : '#fff0c8';
    const bk = cfg.bokehColor || '#ffd9a8';
    let defs = `<radialGradient id="${u}vg" cx=".5" cy=".46" r=".8"><stop offset=".52" stop-color="#140c1e" stop-opacity="0"/><stop offset="1" stop-color="#140c1e" stop-opacity=".5"/></radialGradient>`;
    let body = '';
    if (cfg.rays) {
      defs += `<linearGradient id="${u}ray" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tint}" stop-opacity=".26"/><stop offset=".7" stop-color="${tint}" stop-opacity="0"/></linearGradient>`;
      cfg.rays.forEach((p, i) => { body += `<polygon class="sc-ray" points="${p}" fill="url(#${u}ray)" style="--d:${(i * 2.3).toFixed(1)}s"/>`; });
    }
    for (let i = 0; i < (cfg.motes || 0); i++) {
      body += `<circle class="sc-mote" cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 900).toFixed(0)}" r="${(1.4 + r() * 3.2).toFixed(1)}" fill="${tint}" style="--d:-${(r() * 14).toFixed(1)}s;--dx:${(r() * 44 - 22).toFixed(0)}px;--dy:${(-18 - r() * 46).toFixed(0)}px;--o:${(.22 + r() * .5).toFixed(2)}"/>`;
    }
    for (let i = 0; i < (cfg.stars || 0); i++) {
      body += `<circle class="sc-star" cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 420).toFixed(0)}" r="${(.7 + r() * 1.5).toFixed(2)}" fill="#fff8e7" style="--d:-${(r() * 6).toFixed(1)}s;--o:${(.3 + r() * .6).toFixed(2)}"/>`;
    }
    if (cfg.bokeh) {
      defs += `<radialGradient id="${u}bk"><stop offset="0" stop-color="${bk}" stop-opacity=".42"/><stop offset=".6" stop-color="${bk}" stop-opacity=".12"/><stop offset="1" stop-color="${bk}" stop-opacity="0"/></radialGradient>`;
      for (let i = 0; i < cfg.bokeh; i++) {
        body += `<circle class="sc-bokeh" cx="${(r() * 1600).toFixed(0)}" cy="${(160 + r() * 620).toFixed(0)}" r="${(46 + r() * 96).toFixed(0)}" fill="url(#${u}bk)" style="--d:-${(r() * 12).toFixed(1)}s;--dx:${(r() * 60 - 30).toFixed(0)}px;--dy:${(r() * 50 - 25).toFixed(0)}px"/>`;
      }
    }
    for (let i = 0; i < (cfg.petals || 0); i++) {
      const s = 6 + r() * 10;
      body += `<g class="sc-petal" style="--d:-${(r() * 24).toFixed(1)}s;--dur:${(15 + r() * 11).toFixed(1)}s;--x:${(r() * 1500 - 100).toFixed(0)}px"><ellipse rx="${s.toFixed(1)}" ry="${(s * .52).toFixed(1)}" fill="#ffd3e2" transform="rotate(${(r() * 360).toFixed(0)})"/></g>`;
    }
    body += `<rect width="1600" height="900" fill="url(#${u}vg)"/>`;
    return `<svg class="scene-ov" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs>${defs}</defs>${body}</svg>`;
  }
  function render(id, label) {
    const src = SCENE_ART[id], cfg = LAYERS[id] || {};
    return `<div class="scene" data-scene="${id}">` +
      (src ? `<img class="scene-img" src="${src}" alt="${label}" draggable="false">` : '<div class="scene-fallback"></div>') +
      overlay(id, cfg) + `</div>`;
  }
  function corridorScene(opt) { return window.HBPlan ? window.HBPlan.background(opt) : ''; }
  function hallwayScene() {
    /* v3.27：第①幕走廊偶遇 = 手写 SVG 透视走廊（HBPlan）+ 氛围层；不再用 AI 光栅底图 */
    if (!window.HBPlan) return render('hallway', '四楼走廊 · 下班偶遇');
    return '<div class="scene" data-scene="hallway">' + window.HBPlan.background() + overlay('hallway', LAYERS.hallway) + '</div>';
  }
  function roomScene(id) { const rm = ROOMS[id]; return render('room_' + id, rm ? rm.roomNo + ' · ' + rm.name + ' 的房间' : '房间'); }

  window.HBRooms = { order: ORDER, ROOMS, LOGOS, corridorScene, hallwayScene, roomScene, render };
  window.HBScene = { render, ids: Object.keys(LAYERS) };
})();
