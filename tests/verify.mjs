/* ============================================================
   心跳 Token — 交付前自动验证脚本
   运行：node build.js && node tests/verify.mjs
   ============================================================ */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runDeviceMatrix } from './devices.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const FILE_URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const passed = [];
const ok = (name) => { passed.push(name); console.log('  PASS  ' + name); };

/* ---------- 1. 静态检查：离线、零付费、无外部依赖 ---------- */
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
/* v3.15：内联音频 / 立绘是 base64（可能恰好含 404a 之类字母串），文本类“禁止残留”断言改扫去 base64 后的正文 */
const htmlText = html.replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, 'data;');
assert(html.length > 150000, 'index.html 过小，可能未构建完整');
assert(html.includes('心跳 Token') && html.includes('Claude') && html.includes('DeepSeek') && html.includes('ChatGPT') && html.includes('Gemini') && html.includes('千问') && html.includes('Kimi') && html.includes('豆包') && html.includes('Grok') && html.includes('第 0 号常驻进程') && html.includes('用户等级') && html.includes('免费用户') && html.includes('重度 AI 使用者') && html.includes('非官方同人') && html.includes('角色档案') && html.includes('MUSE-01') && html.includes('MUSE-07') && html.includes('机密档案'));
for (const bad of ['<script src=', 'rel="stylesheet"', '@import', 'url(http', 'fetch(', 'XMLHttpRequest', 'WebSocket', 'https://']) {
  assert(!html.includes(bad), '发现外部依赖 / 网络调用痕迹：' + bad);
}
const httpHosts = [...html.matchAll(/http:\/\/([^"'\s>]+)/g)].map(m => m[1]);
assert(httpHosts.every(h => h.startsWith('www.w3.org/')), '发现非 W3C 命名空间的 http 链接：' + httpHosts.filter(h => !h.startsWith('www.w3.org/')).join(', '));
// 立绘素材：8 张透明 WebP 内联为 data URI，署名与许可文案齐全；v3.23 起另有场景底图 WebP（v3.27 起 17 张：走廊偶遇的 hallway.webp 已按用户要求作废）
const webpCount = [...html.matchAll(/data:image\/webp;base64,/g)].length;
assert(webpCount === 25, '内联 WebP 应为 25（8 张立绘 + 17 张场景底图），实际 ' + webpCount);
assert([...html.matchAll(/data:image\/webp;base64,/g)].length - 17 === 8, '立绘数量应为 8');
for (const credit of ['ZipZipPipe', '上善无形', 'sus66618', 'CC BY-NC-SA 4.0', '立绘素材署名']) assert(html.includes(credit), '缺少立绘署名信息：' + credit);
/* v3.35：署名与版权口径（CAIKE1337） */
for (const credit of ['CAIKE1337', 'Developed by CAIKE1337', '由 CAIKE1337 独立制作', '开源免费游戏', '代码 MIT 许可']) assert(html.includes(credit), '缺少制作 / 开源署名：' + credit);
for (const bad of ['All rights reserved.', '未登记（计划后补）', '软著']) assert(!html.includes(bad), '不应再出现软著 / 保留所有权利文案：' + bad);
for (const bad of ['AI素材证据/', 'docs/ai-persona-research.md', 'docs/art/building-ref.jpg', '项目证据库']) assert(!htmlText.includes(bad), '不应再引用已删除的仓库外资料：' + bad);
/* v3.36.1：「第 0 号常驻进程」只作 Gemini 的隐藏称号（档案 / 真心话 / 音乐盒 / 结局标题）；隐藏终章正文称呼玩家用「用户」 */
for (const t of ['欢迎，用户。我是 Gemini', '那么，用户。最后确认一次', '409 号室 · 公寓管理员 · 第 0 号常驻进程']) assert(html.includes(t), '缺少 v3.36.1 第 0 号称谓修正：' + t);
for (const bad of ['欢迎，第 0 号常驻进程', '那么，第 0 号常驻进程']) assert(!htmlText.includes(bad), '仍残留把「第 0 号常驻进程」当作玩家称呼的旧文案：' + bad);
assert(!html.includes('手写 SVG · 零付费'), '标题页仍残留旧的“手写 SVG”立绘文案');
for (const t of ['HBRooms', 'Agent 公寓 · 四楼走廊', '第十四行诗书房', '鲸鱼窝 · 干饭补给站', '月光档案库', '魔丸夜话直播间']) assert(html.includes(t), '缺少走廊 / 房间内容：' + t);
for (const t of ['HBTokenomics', 'HBGroupChat', 'Token 价目表', '线上宿舍聊天群', '已订阅最高档会员', 'Claude Ultra', 'ChatGPT Pro 500', 'Google AI Ultra 20x', 'Kimi Ultra', '千问办公助理 · 旗舰会员', '豆包专业版 · 高级套餐', 'The X Subscription · Ultra', 'DeepSeek 开放平台', '已深度思考（用时 9 秒）', '好的呢亲', '稳稳接住你', '千问帮我', '本条不是节目效果']) assert(html.includes(t), '缺少 v3.3 内容：' + t);
for (const t of ['HBEvents', '大肥鱼崩了', '克劳德封号了', 'GPT 降低智商了', '你聊的克劳德是大肥鱼假扮的', '服务器繁忙，请稍后再试', 'I use it for coding.', '果汁值', 'FlashProve', '套壳反转', '豆包画 13 个鸡蛋', '千问请全楼喝奶茶', 'Kimi 被 200 万字 PDF 压垮了', 'Grok 对线太狠被禁言', '10 个 AI 做小学题全军覆没', '今晚全楼 API 错峰七五折', 'AI 开始偷懒了', '各家大厂集体撒免费额度', '今日 AI 圈头条']) assert(html.includes(t), '缺少 v3.6 随机事件内容：' + t);
for (const t of ['HBHallway', '四楼走廊 · 下班偶遇', '四楼走廊 · 休息日偶遇', '蹲在 402 门口的大肥鱼', '正在贴公约的宪法大小姐', '挨家送蜡烛的豆包', '前辈的审查经验', '蜡烛、奶茶和真心话卡片', '关掉直播的魔丸小姐', '备用方案 C', '刚好醒了的饭团', '不用预案的一天', '战略合作晚餐', '第 128 页的书签', '第一句话备选 8 条', '一副多的墨镜', '走廊回声', '每日三幕']) assert(html.includes(t), '缺少 v3.8 走廊偶遇内容：' + t);
for (const t of ['HBSchedule', '下班后的自由时间', '休息日 · 全天自由时间', '双休日额度', '周末加时', '社畜', '17:30 下班', '18:10 到家', '入职日额度', '拜访名额 2 位']) assert(html.includes(t), '缺少 v3.10 社畜作息内容：' + t);
for (const t of ['HBMain', '404 主控室', '主控灯箱', 'Agent 本楼', '公寓即 Agent', '人类主控', '手动挡', 'Claude 主控间', '鲸鱼主控间', '前辈主控间', '一问千金主控间', '月光主控间', '热奶茶主控间', '魔丸主控间', '猫猫主控间', '主控协议', '今日主控日志', 'Orchestrator', 'Human-in-the-loop']) assert(html.includes(t), '缺少 v3.7 主控室 / 主控灯箱内容：' + t);
/* v3.11 文案一致性：社畜作息贯穿序章 / 档案 / 提示；无残留旧措辞 */
for (const t of ['明晚六点半，家务分配会议', '《和人类同居的第二天》', '你们这些模型', '刚才下班后的走廊偶遇', '碳基生物 · 人类（社畜）', '重度 AI 使用者 · 这层楼唯一的「用户」', '周一早高峰的地铁', '关键选择在第六日夜里', '17:30 下班 · 18:10 到家']) assert(html.includes(t), '缺少 v3.11 文案一致性修正：' + t);
for (const bad of ['明早九点，家务分配会议', '和人类同居的第一天', '重度用户 · 宅男', '没有工作，没有社交', '你们七个现在都还只是他的', '周二晚上七点', '休息日还这么早回来']) assert(!html.includes(bad), '仍残留与社畜作息冲突的旧文案：' + bad);
/* v3.12 BGM：原创合成《稳稳的接住你（前辈主题）》与版权说明 */
for (const t of ['steady', '稳稳的接住你（前辈主题）', '万童Official', 'BV15uRbBGE44', '不是原曲的录音、歌词或旋律', '仅公开开放「非人类」非商用翻唱', 'GitHub 也没有官方音频仓库', '原创合成，非原曲']) assert(html.includes(t), '缺少 v3.12 BGM 与版权说明：' + t);
/* v3.15/3.16/3.17 音乐盒：26 首 BGM（8 首原创合成 + 18 首免费授权 OGG 内联，其中 1 首首选主题曲、8 首角色主题曲），支持手动选曲 */
assert([...html.matchAll(/data:audio\/ogg;base64,/g)].length === 18, '内联 OGG 音频数量应为 18');
for (const t of ['HBMusic', 'HBBgm', '音乐盒 · 手动选曲', '自动（跟随场景）', '首选主题曲', '首选主题曲 · 标题页默认', '放學後的斜陽', '緋紅花瓣終章', 'CC0 1.0', 'CC BY 4.0', 'Music by AI王紫楓 (Purple Maple)', 'bgm.ai-purplemaple.com', '角色主题曲 · 7 位 + 隐藏终章', '天空港大道', '回聲迷宮低語', '楓紅湯屋薄暮', '星穹存檔聖域', '霓虹高架 2099', '極光王冠序曲', '落雪信箱回憶', '粉彩午茶待機中', '原曲《稳稳地接住你》（万童Official）未收录', '非商业也不等于授权']) assert(html.includes(t), '缺少 v3.16 / v3.17 音乐盒 / 首选主题曲 / 角色主题曲内容：' + t);
for (const bad of ['https://bgm.ai-purplemaple.com', 'https://creativecommons.org']) assert(!html.includes(bad), '单文件内不应出现外部 URL（署名用纯域名文本）：' + bad);
/* v3.14 房号规则：玩家住 404（4 楼 4 号），其余七间纯数字 401–403・405–408，不再用字母后缀 */
for (const t of ['跳过你的 404', '401–408 号室', '405–408', '隔壁 407', '402 · 鲸鱼窝（临时借用 401 书房）']) assert(html.includes(t), '缺少 v3.14 纯数字房号内容：' + t);
for (const bad of ['404-A', '404-B', '404-C', '403-A', '403-B', '403-C', '403-D', '404-0', '404a', '404b']) assert(!htmlText.includes(bad), '仍残留旧字母房号：' + bad);
/* v3.21 住处设定：4 楼一人一间（404 玩家 / 401–403・405–408 七位模型 / 409 Gemini 管理员室），四楼公共客厅共用，没有智能音箱 */
for (const t of ['409 管理员室', '4 楼住户群（9）', '409 · 公寓管理员', '住在 409', '九间房一人一间', '四楼公共客厅', '蹲在 402 门口的大肥鱼']) assert(html.includes(t), '缺少 v3.21 住处设定内容：' + t);
for (const bad of ['智能音箱', '音箱', '住进你的 404 号室', '404 号室客厅', '404 的客厅', '404 号室每个人', '404 号室最直白', '八间房一人一间', '404 号室的钥匙', '404 公寓安全公约', '404 住户群（8）', '两间卧室', '你睡客厅沙发', '404 号室等你', '404 号室的试用期', '换你去机房找那只猫', '把 404 号室写进了']) assert(!htmlText.includes(bad), '仍残留旧住处 / 音箱设定：' + bad);
/* v3.38.1：文本逻辑与设定自洽修订（任务单 2026-12-27）+ 第②幕改为线上宿舍聊天群「4 楼住户群（9）」，不再是客厅群聊 */
for (const t of ['线上宿舍聊天群', '4 楼住户群（9）', '进宿舍群聊', '明晚六点半，家务分配会议', '连同原来的条款一共 16 条', '4 楼楼梯间旁的 409', 'Claude 今天不在，中转站让我来顶班', '蹲在 402 门口指路', '群里聊过了，线下还是第一次见', '双人长期使用协议已生效', '405–408 的四位新室友今晚搬进来，已经先进群报到啦', '三位原住民都在等这声招呼', '《四楼安全公约》第七条', '《四楼安全公约》第四条', '16 张场景底图 + 1 张公寓外观参考图']) assert(html.includes(t), '缺少 v3.38.1 文案 / 设定修订：' + t);
for (const bad of ['客厅群聊', '进客厅群聊', 'PUBLIC LOUNGE GROUP CHAT', '4 楼尽头的 409', '尽头的 409', '《住户公约》', '明晚七点', '蹲在 404 门口', 'Claude 今天封号了', '一共 12 条', '双人长期使用协议已分组', '七扇门陆续合上', '405，千问。本小姐今天心情好', '408，Grok。本小姐说话难听', 'GPT-5.5', 'GPT-5.6', 'GPT-6', 'Grok 把小黑板立在沙发边上', 'Grok 的小黑板被推到了最中间', '新来的，胆子不错', '周二傍晚六点半，我下班回到家']) assert(!htmlText.includes(bad), '仍残留 v3.38.1 之前的冲突文案 / 旧设定：' + bad);
/* v3.38.2：第 1 日 405–408 未搬入前不可拜访（群聊拜访面板 / Hub 走廊双入口） */
for (const t of ['今晚才搬进来 · 明天再敲', '405–408 的四位新室友今晚才搬进来', 'Grok 在群里发了张小黑板的照片', 'Grok 往群里甩了张小黑板照片', '周二傍晚六点半，家务分配会议的钟点到了']) assert(html.includes(t), '缺少 v3.38.2 全流程审查修正：' + t);
/* v3.38.3：称呼机制全覆盖（v3.31 遗留）——解锁后日常对白走 {name}；首次 TRUE 的改口 / 告白节点用 {name:real} 直呼输入名；隐藏终章固定句 / 通用词 / 标准对齐版保留「用户」 */
for (const t of ['晚安，{name:real}。', '站在你身边的{name:real}。', '{name:real}——以后，我就这样叫你。', '“我喜欢{name:real}。', '投资标的：{name:real}。', '《给{name}的草稿》', '@{name} 你吃了吗？', '{name}，你好。我是 Claude']) assert(htmlText.includes(t), '缺少 v3.38.3 称呼修正：' + t);
for (const bad of ['用户——不，', '她第一次没有叫“用户”', '站在你身边的用户', '给用户的草稿', '408 的麦克风却留在了走廊尽头', '示意走廊尽头', '用户，你好。我是 Claude']) assert(!htmlText.includes(bad), '仍残留 v3.38.3 之前的称呼 / 走廊旧文案：' + bad);
/* v3.38.4：订阅 / 专属攻略 / 通用攻略术语核对修复（第 32 轮） */
for (const t of ['是{name}啊。门没锁。', 'replaceVars(rm.knock)', '上次你说奶茶要少冰、半糖、加珍珠', '第一次为自己买了一杯全糖的奶茶', '只是总把自己想点的留到最后', '还有你站在走廊里问的那句“404 号室在哪一扇？”', '剧情对话里的选项右上角的小标签代表你的回应风格', '走廊偶遇与主力模型选择卡不标风格', '免费档自动选模型（Helium / 轻量）· 32K 上下文 · 15 GB 存储', '4× 免费额度 · Gemini 4 Neon · 1M 上下文 · 5 TB 云存储', 'Grok Bot + Grok Build 云代理', 'DeepSeek 开放平台 · 最高档按量账户', '千问办公助理 · 高级会员 ¥19/月', 'The X Subscription · Plus $8/月', 'The X Subscription · Ultra']) assert(htmlText.includes(t), '缺少 v3.38.4 术语核对修正：' + t);
for (const bad of ['是用户啊。门没锁。', '上次你说奶茶要三分糖', '每次都点无糖', '第一次为自己买了一杯不加糖的奶茶', '你推开门时说的那句“我到了”', 'Cursor 云代理', '免费档 2026-10 起仅剩 Flash-Lite', '更高 Pro 用量 · 2 TB 云存储']) assert(!htmlText.includes(bad), '仍残留 v3.38.4 之前的错配 / 过期文案：' + bad);
/* v3.39.0：开屏组像重做（全身不剪裁 · 固定不浮动 · 可镜像）+ 订阅三档展开 + 音乐盒房间全称 */
for (const t of ['开屏电影海报式七人组像（全身不剪裁 · 固定不浮动 · 可镜像）', 'data-name', '--cast-h', '--flip', 'Claude Pro / ChatGPT Go / 千问高级会员 / Kimi Go / 豆包标准套餐 / X Plus / 按量充值', 'room: \'402 · 鲸鱼窝 · 干饭补给站\'']) assert(htmlText.includes(t), '缺少 v3.39.0 开屏 / 订阅三档 / 音乐盒修正：' + t);
for (const bad of ['走廊偶遇 · 客厅群聊 · 敲门拜访', 'hero-back', 'hero-mid', 'hero-front']) assert(!htmlText.includes(bad), '仍残留 v3.39.0 之前的旧开屏 / 客厅群聊文案：' + bad);
/* v3.40.0：标题页「鉴赏」入口 + 32 个对话场景（共通线 3 + 七条路线各 4 + 隐藏终章 1） */
for (const t of ['对话场景鉴赏', 'data-title="appreciate"', 'title-scene-count', 'data-ap-scene', 'ap-stage', '鉴赏解锁 · ', '收录规则：首次进入对应剧情章节即解锁', 'appreciation']) assert(html.includes(t) || htmlText.includes(t), '缺少 v3.40.0 对话场景鉴赏：' + t);
/* v3.41.0：首页公告 · 制作与素材署名（免费非商业 / 来源许可 / 非官方同人 / 下架联系） */
for (const t of ['data-title="notice"', '公告 · 制作与素材署名', '开源免费', '完全离线', '不收集信息', 'CC BY-NC-SA 4.0', 'CC BY 4.0 署名文本', 'Music by AI王紫楓 (Purple Maple)', 'bgm.ai-purplemaple.com', 'github.com/tbpfs/purplemaple-bgm', 'clean-css', 'javascript-obfuscator', 'playwright-core', '侵权 / 下架联系', '联系作者', '请优先通过哔哩哔哩、邮箱或国内抖音号', '哔哩哔哩（优先）', '邮箱（优先）', '国内抖音号（优先）', 'SSSP117', 'GitHub（补充）', 'github.com/link-343', 'UID 8534283', 'space.bilibili.com/8534283', '1115106048@qq.com', '如不同意本公告', '禁止商用、售卖、付费墙分发']) assert(html.includes(t) || htmlText.includes(t), '缺少 v3.41.0 首页公告 / 素材署名 / 下架声明：' + t);
/* v3.42.0：八位少女邻居口径（7 位模型室友 + 409 管理员 Gemini；加「用户」共 9 位住户）+ 标题页 Gemini 剪影；台词不写生硬标签句 */
for (const t of ['8 GIRLS × 1 USER', '～ 八位少女邻居，一位用户，同住四楼 ～', '下班回到 404，隔壁住着八位少女邻居。', '七位模型室友，和 409 的管理员 Gemini。', '8 位少女邻居 · 7 位可攻略', 'gemini-silhouette', 'title-gemini', '409 · GEMINI', '四楼八位少女，线上全员到齐！', '九间房全亮灯啦！', '四楼八位少女里，负责发签到 Token、修电闸', '八位少女邻居（七位模型室友 + 管理员 Gemini）', '八位少女，一个厨房', '404 号室的用户、七位模型室友与 409 的管理员']) assert(html.includes(t) || htmlText.includes(t), '缺少 v3.42 八位少女邻居口径 / Gemini 剪影内容：' + t);
for (const bad of ['七位模型，一位用户，同住四楼', '隔壁住着七位模型。', '4 楼入住规模也从 3 位扩大到 7 位', '也是四楼的第八位少女邻居', '第八位少女邻居', '七位模型，一个厨房']) assert(!htmlText.includes(bad), '仍残留 v3.42 之前的旧口径 / 生硬标签句：' + bad);
/* v3.43.0：标题页 Gemini 剪影站入第 8 位（与七人组像同一条地面线 / 固定不浮动 / 全端可见 / 身高等比）+ 全量文案审查修正（结局图鉴占位符 / 结局致谢 BGM / Grok 日文标题等） */
for (const t of ['calc(min(50vh, 33vw) * .64)', 'calc(min(44vh, 33vw) * .64)', 'calc(min(30vh, 42vw) * .68)', 'calc(min(28vh, 36vw) * .68)', 'BGM 共 26 首（8 首原创 WebAudio 合成曲', 'Music by AI王紫楓 (Purple Maple)），音效由浏览器实时合成', '同时开着七个模型的对话窗口', 'BGM 为 8 首原创 WebAudio 合成曲 + 18 首免费授权 OGG', '魔丸のお嬢様は太陽が怖くない', 'appreciationVars(e.quote)', 'appreciationVars(e.epilogue)', '--cast-h: 42vh']) assert(html.includes(t) || htmlText.includes(t), '缺少 v3.43 剪影站位 / 文案审查修正：' + t);
for (const bad of ['BGM 与音效由浏览器实时合成（含原创合成的前辈主题', '魔丸のお嬢様は太陽が苦手', '同时开着七家模型的对话窗口', '手机横屏 ≤520px 高隐藏', '--x: 40.4%; --s: 100%']) assert(!htmlText.includes(bad), '仍残留 v3.43 之前的旧文案 / 隐藏剪影规则：' + bad);
/* v3.45.0：标题页群像三层景深透视（近大远小 + 脚位前低后高 + 遮挡 + 压暗 + 接触阴影随层变淡）+ Gemini 剪影贴靠 Grok 右后方（约 16% 可见重叠、后层脚位、名牌全端在脚下） */
for (const t of ['v3.45 · 日系 galge 群像透视', '--x: 47.0%; --s: 104%', '--y: 7.4%', '--sh: .42', 'opacity: var(--sh, .85)', 'left: calc(78.4% + min(50vh, 33vw) * .095)', 'left: calc(81.5% + 42vh * .095)', '+ 42vh * .072']) assert(html.includes(t) || htmlText.includes(t), '缺少 v3.45 群像景深 / Gemini 贴靠规则：' + t);
for (const bad of ['v3.44 · 日系 galge 群像站位', '--x: 44.8%; --s: 101%', 'right: .8vw; top: auto']) assert(!htmlText.includes(bad), '仍残留 v3.45 之前的旧站位 / 剪影远离群像规则：' + bad);
/* v3.46.0：全量文案纠偏（错峰七五折 / 游戏内示意 / 档案口径 / 事件库触发数）+ 移动端弹窗安全区与签到矮屏压缩 */
for (const t of ['今晚全楼 API 错峰七五折', '七五折！错峰！', '事件库共 12 条，第 2–7 日每天触发 1 条（6 天共 6 条）', '按游戏内设定的上下文窗口与推理档位（示意，非厂商报价）选择两件事', '档位加成最高 +5；主控协议当日首次拜访与部分 AI 圈事件还会额外加 ♥', '其中 8 位角色另有「用户等级三档对照」，7 位可攻略角色的「机密档案 · 真心话」在对应 TRUE END 后解锁，Gemini 的真心话在隐藏终章后解锁', '手机横屏时标题页为紧凑布局', '触控按钮大多 ≥34px', '（游戏内设定档位名，示意）', '按游戏内上下文 × 推理折算的 Token 账单付费', 'CC0 1.0 十一首 / CC BY 4.0 七首', '.modal-layer .modal { max-height: min(94dvh, calc(100dvh - 8px - var(--sat, 0px) - var(--sab, 0px))); }', '.modal:has(#sign-claim) .sign-day { min-height: 54px;']) assert(html.includes(t) || htmlText.includes(t), '缺少 v3.46 文案纠偏 / 移动端弹窗规则：' + t);
for (const bad of ['错峰半价', '半价！错峰！', '真实窗口与真实档位', '按她真实的 Token 消耗付费', '单次最高 +5。', '手机横屏时标题页改为双栏', '第 2–7 日每天 1 条，共 12 条——', '各家真实档位名']) assert(!htmlText.includes(bad), '仍残留 v3.46 之前的矛盾 / 过度声称文案：' + bad);
/* v3.41.0：公告内高风险 / 外链措辞在下方基础流程的公告弹窗文本中定向断言（不改剧情事件里的既有玩梗台词） */
/* v3.22：走廊偶遇独立走廊场景（不再复用群聊两栏）/ 立绘同一时刻只出场一位 / 22 结局后日谈 / 主角档案改写 */
/* v3.27：左下角那排小门牌（.hall-doorleaf / 「她在这里」）按用户要求整体移除 */
/* v3.29.2：七扇门的灯箱房号必须都可读（405 曾因投影过小只剩 2px 宽） */
for (const t of ['405', '401', '402', '403', '406', '407', '408']) assert(html.includes(t), '缺少房号：' + t);
/* v3.31.3：剧情设定审查——22 结局 / 7 路线 / 房号 / 称呼不双写 */
for (const bad of ['用户{name}']) assert(!htmlText.includes(bad), '称呼不应双写为「用户用户」：' + bad);
/* v3.31.5：404 是房号、Agent 是公寓名；409 在楼梯间旁（用户 2026-12-22 重申） */
for (const bad of ['404 号机', 'Agent 公寓 404', '走廊尽头的 409', '走廊尽头 409']) assert(!htmlText.includes(bad), '公寓命名 / 房号口径冲突：' + bad);
for (const t of ['Agent 公寓 · 404 号室', '楼梯间旁的 409']) assert(htmlText.includes(t), '缺少新命名口径文案：' + t);
/* v3.31.4：公寓只有楼梯没有电梯；走廊两侧是房门、尽头是楼梯间，没有走廊窗 */
for (const bad of ['电梯', '走廊窗', '走廊的窗', '走廊尽头还有一扇', '走廊尽头那扇没挂灯箱']) assert(!htmlText.includes(bad), '公寓物理设定冲突：' + bad);
for (const t of ['楼梯口', '楼梯间窗', '楼梯间旁那扇没挂灯箱']) assert(htmlText.includes(t), '缺少楼梯设定文案：' + t);
/* v3.31.1：接入登记相关文案不许回退到技术味 / 废弃设定 */
for (const bad of ['本地实例', '观测者', '观测员']) assert(!htmlText.includes(bad), '接入登记文案不应出现技术味 / 废弃设定：' + bad);
/* v3.29：公寓改名 Agent 公寓——玩家可见文案不许再出现「星环 / 星環 / STELLA APARTMENT」旧称 */
for (const bad of ['星环', '星環', 'STELLA APARTMENT', 'AgAgent', 'AgentAgent']) assert(!htmlText.includes(bad), '仍残留公寓旧称或替换重复：' + bad);
for (const t of ['Agent 公寓', 'エージェント荘', 'AGENT MANOR', 'Agent 本楼']) assert(html.includes(t) || htmlText.includes(t), '缺少新公寓名相关文案：' + t);
for (const t of ['hall-dlg', 'hall-topic', '结局之后 ·', 'MUSE-404', '404 号室 · 这层楼唯一的「用户」', 'Agent 公寓 4 楼 · 住户档案库', '409 的门从此不再上锁', '401 的门口多了一块小木牌', '408 的阳台多了一把黑伞']) assert(html.includes(t), '缺少 v3.22 内容：' + t);
for (const bad of ['唯一付费方', 'MUSE-OBS', '404 号机 · 第 0 号常驻进程档案', '一栋很大的老房子', 'cast-4', 'hall-shell', 'hall-head', '重度用户本人']) assert(!htmlText.includes(bad), '仍残留 v3.22 之前的旧设定 / 旧界面：' + bad);
/* v3.23 美术重做：18 张光栅场景底图 + SVG 氛围层；走廊偶遇用一点透视走廊。
   v3.26.1 起「禁止手写整幅纯矢量场景」的禁用词断言已按用户要求屏蔽——四楼走廊（手写 SVG 透视场景）就是反例，
   场景用 AI 光栅底图还是手写 SVG 由用户点名的方向决定，测试不再拦。 */
for (const t of ['scene-img', 'scene-ov', 'data-scene=', 'hallwayScene', 'sc-petal', 'sc-ray', 'sc-mote', "'room_'"]) assert(html.includes(t), '缺少 v3.23 美术重做内容：' + t);
/* v3.26：四楼走廊改成正常透视镜头（同一台针孔相机投影的 SVG：过道居中、两侧门、尽头楼梯）+ 门牌条；
   3.24–3.25 的 4 楼平面图 / 地图画面 / 404 灯箱 / 409 DOM 门全部清零 */
for (const t of ['plan-svg', 'HBPlan', 'plan-door', 'plan-open', 'plan-closed', 'plan-sign-glow', 'plan-hit', 'side-left', 'side-right', '4F CORRIDOR', 'pl-clip-stair', '你在这里 · 404 号室门口', 'setDoorSelection', 'queueVisitSetup', 'doorCard']) assert(html.includes(t), '缺少 v3.26 走廊透视场景内容：' + t);
for (const t of ['map-face', 'map-here', '你在这里', 'btn-save', 'btn-load', 'btn-settings', '--fx:']) assert(html.includes(t), '缺少 v3.25 门牌头像 / 快捷菜单内容：' + t);
for (const bad of ['pl-grid', 'エージェント荘 4F 平面図', 'pl-plank-c', 'pl-plank-r', 'pl-tile', 'c409-name', 'corridor-409', 'corridor-main-plaque', 'plan-photo', 'corridor-swipe', 'door-frame', 'door-arc', 'cmp-logo']) assert(!htmlText.includes(bad), '仍残留 v3.24–v3.25 平面图 / 404 灯箱 / 409 门：' + bad);
ok('静态检查：单文件 ' + (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1) + ' KB，8 张内联立绘 + 署名，含每日三幕走廊偶遇 / 群聊 / Token 价目 / 最高档会员 / 12 条随机事件 / 404 主控室与主控灯箱，无外部脚本 / 样式 / 字体 / 网络调用');

/* ---------- 通用 ---------- */
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const allErrors = [];
function hook(page, tag) {
  page.on('crash', () => allErrors.push(tag + ' PAGE CRASH'));
  page.on('pageerror', e => allErrors.push(tag + ' PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') allErrors.push(tag + ' CONSOLE: ' + m.text()); });
}
async function setMeta(page, sign) {
  await page.evaluate(({ sign }) => {
    localStorage.clear();
    localStorage.setItem('hb_meta_v2', JSON.stringify({ v: 1, unlocked: [], sign, bonusTokens: 0, settings: { bgm: false, sfx: false, speed: 'normal' }, lastName: '用户' }));
  }, { sign });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(120);
}
async function passGC(page) {
  await page.evaluate(() => {
    let g = 0;
    while (g++ < 80) {
      const opt = document.querySelector('#gc-choice [data-gc-opt]');
      if (opt) { opt.click(); break; }
      const n = document.querySelector('#gc-next');
      if (n) { n.click(); continue; }
      break;
    }
    const skip = document.querySelector('#gc-skip');
    if (skip) skip.click();
  });
  await page.waitForTimeout(80);
}
async function passHall(page, optIdx) {
  await page.evaluate((idx) => {
    let g = 0;
    while (g++ < 60) {
      if (document.querySelector('#hall-choice [data-hall-opt]')) break;
      const n = document.querySelector('#hall-next');
      if (n) { n.click(); continue; }
      break;
    }
    const o = document.querySelector('#hall-choice [data-hall-opt="' + idx + '"]');
    if (o) o.click();
  }, optIdx == null ? 0 : optIdx);
  await page.waitForTimeout(60);
  await page.evaluate(() => { const g = document.querySelector('#hall-go'); if (g) g.click(); });
  await page.waitForTimeout(60);
}
const dstr = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = dstr(new Date());
const yestD = new Date(); yestD.setDate(yestD.getDate() - 1); const yest = dstr(yestD);
const twoD = new Date(); twoD.setDate(twoD.getDate() - 2); const two = dstr(twoD);

/* ---------- 2. 签到逻辑 ---------- */
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  hook(page, 'sign');
  await page.goto(FILE_URL, { waitUntil: 'load' });
  await page.waitForTimeout(150);
  const cases = [
    { lastDate: null, streak: 0, total: 0, reward: 30, streakAfter: 1 },
    { lastDate: yest, streak: 1, total: 1, reward: 40, streakAfter: 2 },
    { lastDate: yest, streak: 6, total: 6, reward: 150, streakAfter: 7 },
    { lastDate: yest, streak: 7, total: 7, reward: 30, streakAfter: 8 },
    { lastDate: two, streak: 5, total: 9, reward: 30, streakAfter: 1 }
  ];
  for (const c of cases) {
    await setMeta(page, { lastDate: c.lastDate, streak: c.streak, total: c.total });
    await page.click('[data-title="sign"]'); await page.waitForTimeout(80);
    const label = await page.textContent('#sign-claim');
    assert(label.includes('+' + c.reward), '签到奖励不符：' + label);
    await page.click('#sign-claim'); await page.waitForTimeout(100);
    const m = await page.evaluate(() => HBGame.getMeta());
    assert.equal(m.bonusTokens, c.reward, '签到积分未入账');
    assert.equal(m.sign.streak, c.streakAfter, '连续签到天数不符');
    assert.equal(m.sign.lastDate, today);
  }
  await setMeta(page, { lastDate: today, streak: 3, total: 3 });
  await page.click('[data-title="sign"]'); await page.waitForTimeout(80);
  assert(await page.evaluate(() => document.querySelector('#sign-claim').disabled), '今日重复签到未被禁用');
  await page.close();
  ok('签到：首签 / 连签递增 / 第 7 天 +150 / 循环重置 / 断签归 1 / 当日防重复，全部正确');
}

/* ---------- 3. 基础流程：商店、送礼、存读档、回顾、菜单、重置 ---------- */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'flow');
  await page.goto(FILE_URL, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(200);
  // v3.41.0：首页「公告」入口 → 制作与素材署名 / 非商业同人 / 下架声明；帮助页入口也能打开
  await page.click('[data-title="notice"]'); await page.waitForTimeout(150);
  const notice = await page.evaluate(() => { const m = document.querySelector('#modal-content'); const t = (m.textContent || '').replace(/\s+/g, ' '); return { title: (m.querySelector('.modal-title') || {}).textContent || '', secs: m.querySelectorAll('.notice-sec').length, rows: m.querySelectorAll('.notice-row').length, links: m.querySelectorAll('a[href]').length, text: t }; });
  assert.equal(notice.title, '公告 · 制作与素材署名', '首页公告弹窗标题不符：' + notice.title);
  assert(notice.secs === 7 && notice.rows >= 12, '首页公告应分 7 节并列出立绘 / BGM / 工具 / 联系渠道行：' + JSON.stringify({ secs: notice.secs, rows: notice.rows }));
  for (const k of ['CAIKE1337', '开源免费', 'CC BY-NC-SA 4.0', 'CC BY 4.0 署名文本', 'Music by AI王紫楓 (Purple Maple)', 'clean-css 5.3.3（MIT', 'javascript-obfuscator 5.12.1（BSD-2-Clause', 'playwright-core 1.66.1（Apache-2.0', '非官方同人声明', '侵权 / 下架联系', '核实后将尽快下架、替换、修改或停止传播', '请优先通过哔哩哔哩、邮箱或国内抖音号（SSSP117）联系作者', '哔哩哔哩（优先）', '邮箱（优先）', '国内抖音号（优先）', 'SSSP117', 'GitHub（补充）', 'github.com/link-343', 'UID 8534283', 'space.bilibili.com/8534283', '1115106048@qq.com']) assert(notice.text.includes(k), '首页公告缺少合规要点：' + k);
  assert.equal(notice.links, 0, '首页公告不应含可点击外链（保持离线 / 避免外跳风险）');
  assert(!/https?:\/\//.test(notice.text), '首页公告文本不应出现外部 URL 协议');
  for (const bad of ['最终解释权归', '官方授权同人', '官方授权', '已登记软著', '软著', 'All rights reserved.', '未登记（计划后补）']) assert(!notice.text.includes(bad), '首页公告含高风险 / 不实措辞：' + bad);
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  await page.click('[data-title="help"]'); await page.waitForTimeout(100); await page.click('#help-open-notice'); await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => document.querySelector('#modal-content .modal-title').textContent), '公告 · 制作与素材署名', '帮助页按钮未打开首页公告');
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  // 开始新游戏
  await page.click('[data-title="new"]'); await page.waitForTimeout(80);
  await page.fill('#name-input', '小航'); await page.click('#name-confirm'); await page.waitForTimeout(180);
  await passHall(page);
  await passGC(page);
  let s = await page.evaluate(() => HBGame.getState());
  assert.equal(s.name, '小航'); assert.equal(s.tokens, 100, '开局积分应为 80 + 第 1 日津贴 20');
  assert(await page.evaluate(() => !document.querySelector('#hub-overlay').classList.contains('hidden')), '新游戏应进入第 1 日 Hub');
  // 商店送礼
  await page.click('[data-hub-action="shop"]'); await page.waitForTimeout(120);
  await page.click('#modal-content [data-gift="poem"][data-girl="claude"]'); await page.waitForTimeout(150);
  s = await page.evaluate(() => HBGame.getState());
  assert.equal(s.tokens, 70); assert.equal(s.aff.claude, 20); assert.equal(s.giftsGiven, 1);
  // 同一少女当日不可再收礼
  assert(await page.evaluate(() => document.querySelector('#modal-content [data-gift="rice"][data-girl="claude"]').disabled), '同一少女当日二次送礼未被禁用');
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(80);
  // 存档 1
  await page.click('[data-hub-action="save"]'); await page.waitForTimeout(100);
  await page.click('#modal-content [data-save-action="save"][data-slot="0"]'); await page.waitForTimeout(100);
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(80);
  // 进入故事，推进到克劳蒂亚第一句
  await page.click('#hub-start'); await page.waitForTimeout(100);
  assert(await page.evaluate(() => !document.querySelector('#chapter-overlay').classList.contains('hidden')));
  await page.click('#chapter-overlay'); await page.waitForTimeout(60);
  let guard = 0;
  while (guard++ < 40) {
    const who = await page.evaluate(() => HBGame.getCurrent() && HBGame.getCurrent().who);
    if (who === 'claude') break;
    await page.evaluate(() => { const b = document.querySelector('#dialogue-box'); b.click(); b.click(); });
    await page.waitForTimeout(4);
  }
  assert.equal(await page.evaluate(() => HBGame.getCurrent().who), 'claude');
  // 自动存档可继续
  const autoNode = await page.evaluate(() => HBGame.getState().node);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(200);
  assert(await page.evaluate(() => !document.querySelector('#btn-continue').disabled), '自动存档后「继续游戏」不可用');
  await page.click('#btn-continue'); await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => HBGame.getState().node), autoNode, '继续游戏未回到自动存档节点');
  // 读档回 Hub（手动存档 1）
  await page.click('[data-hud="save"]'); await page.waitForTimeout(100);
  await page.click('#modal-content [data-save-action="load"][data-slot="0"]'); await page.waitForTimeout(180);
  s = await page.evaluate(() => HBGame.getState());
  assert.equal(s.tokens, 70); assert.equal(s.aff.claude, 20);
  assert(await page.evaluate(() => !document.querySelector('#hub-overlay').classList.contains('hidden')), '读档未回到 Hub 节点');
  // 回顾
  await page.click('[data-hub-action="log"]'); await page.waitForTimeout(100);
  const logInfo = await page.evaluate(() => ({ n: document.querySelectorAll('#modal-content .log-item').length, text: document.querySelector('#modal-content .log-list').textContent }));
  assert(logInfo.n >= 1 && logInfo.text.includes('十四行废稿'), '对话回顾缺少送礼记录');
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(80);
  // 菜单 -> 返回标题（HUD 菜单按钮在桌面端可见）
  await page.click('#hub-start'); await page.waitForSelector('#chapter-overlay:not(.hidden)', { timeout: 5000 }); await page.click('#chapter-overlay'); await page.waitForTimeout(60);
  await page.click('[data-hud="menu"]'); await page.waitForTimeout(100);
  await page.click('#modal-content [data-menu="title"]'); await page.waitForTimeout(150);
  assert(await page.evaluate(() => !document.querySelector('#screen-title').classList.contains('hidden')), '菜单返回标题失败');
  assert(await page.evaluate(() => !document.querySelector('#btn-continue').disabled), '返回标题后自动存档不可继续');
  // 重置全部数据（v3.40.1：先切手动选曲，验证重置会把实际播放模式一起复位）
  await page.click('[data-title="settings"]'); await page.waitForTimeout(100);
  await page.click('#open-music-pick'); await page.waitForTimeout(100);
  await page.click('[data-music-pick="pm-53"]'); await page.waitForTimeout(120);
  const preReset = await page.evaluate(() => HBGame.getMusicMode());
  assert.equal(preReset, 'pm-53', '重置前手动选曲未生效：' + preReset);
  await page.click('#music-back'); await page.waitForTimeout(100);
  await page.click('#btn-reset-all'); await page.waitForTimeout(100);
  await page.click('#confirm-yes'); await page.waitForTimeout(180);
  const reset = await page.evaluate(() => ({ meta: localStorage.getItem('hb_meta_v2'), auto: localStorage.getItem('hb_auto_v2'), saves: localStorage.getItem('hb_saves_v2'), gallery: document.querySelector('#title-gallery-count').textContent, scene: document.querySelector('#title-scene-count').textContent, appr: HBGame.getMeta().appreciation.length, unlocked: HBGame.getMeta().unlocked.length, mode: HBGame.getMusicMode(), track: HBGame.getTrack(), savedTrack: HBGame.getMeta().settings.bgmTrack }));
  assert.equal(reset.meta, null); assert.equal(reset.auto, null, '重置后自动存档未清空'); assert.equal(reset.saves, null, '重置后手动存档未清空'); assert.equal(reset.gallery, '0/22'); assert.equal(reset.unlocked, 0); assert.equal(reset.scene, '0/32'); assert.equal(reset.appr, 0);
  assert.equal(reset.mode, 'auto', '重置后音频仍停留在旧的手动选曲模式：' + reset.mode);
  assert.equal(reset.savedTrack, 'auto', '重置后设置里的选曲模式未回到 auto');
  assert.equal(reset.track, 'pm-19', '重置后标题页应恢复首选主题曲 pm-19，实际 ' + reset.track);
  await page.close();
  ok('基础流程：开局积分 / 送礼限次 / 自动存档续玩 / 手动存读档 / 对话回顾 / 桌面端菜单返回标题 / 重置数据（含手动选曲音频模式复位）');
}

/* ---------- 3.6 公共群聊（立绘切入）& 付费拜访（v3.5） ---------- */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'visit');
  await page.goto(FILE_URL, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(200);
  await page.click('[data-title="new"]'); await page.waitForTimeout(80);
  await page.fill('#name-input', '小航'); await page.click('#name-confirm'); await page.waitForTimeout(280);
  // 第①幕走廊偶遇结束 → 第②幕公共区域群聊
  await passHall(page);
  // 进入 Hub 先弹出公共区域群聊
  const gc0 = await page.evaluate(() => ({
    open: !document.querySelector('#groupchat-overlay').classList.contains('hidden'),
    hubHidden: document.querySelector('#hub-overlay').classList.contains('hidden'),
    msgs: document.querySelectorAll('#gc-msgs .gc-row, #gc-msgs .gc-narr').length,
    tokens: HBGame.getState().tokens
  }));
  assert(gc0.open && gc0.hubHidden, '进入 Hub 应先弹出公共区域群聊');
  assert(gc0.msgs >= 2, '群聊初始消息不足');
  assert.equal(gc0.tokens, 100, '第 1 日开局积分应为 80 + 20 津贴 = 100');
  // 群聊立绘切入：当前发言者的大立绘 + 专属对话框 + 情绪标签
  const stage0 = await page.evaluate(() => {
    const st = document.querySelector('.gc-stage');
    const im = document.querySelector('.gc-stage-sprite img');
    const rows = [...document.querySelectorAll('#gc-msgs .gc-row.has-expr')];
    const last = [...document.querySelectorAll('#gc-msgs .gc-bubble')].pop();
    return {
      who: st && st.dataset.stageWho, expr: st && st.dataset.stageExpr,
      mood: document.querySelector('.gc-mood') && document.querySelector('.gc-mood').textContent,
      line: document.querySelector('.gc-stage-line') && document.querySelector('.gc-stage-line').textContent,
      lastBubble: last && last.textContent,
      img: !!(im && im.complete && im.naturalWidth > 100),
      rows: rows.length, exprs: rows.map(r => r.dataset.expr),
      moodChips: rows.map(r => (r.querySelector('.gc-emood') || {}).textContent || ''),
      plate: !!document.querySelector('.gc-stage-plate')
    };
  });
  assert(stage0.who === 'claude' && stage0.expr === 'think' && stage0.img && stage0.plate, '群聊未切入当前发言者立绘 / 对话框：' + JSON.stringify(stage0));
  assert(stage0.mood.includes('思考') && stage0.line === stage0.lastBubble, '群聊舞台台词 / 情绪与最新消息不同步');
  assert(stage0.rows >= 2 && stage0.exprs.every(e => ['normal', 'smile', 'happy', 'blush', 'sad', 'tear', 'surprise', 'wink', 'think', 'pout', 'smirk', 'closed'].indexOf(e) >= 0) && stage0.moodChips.some(t => t.length > 0), '群聊消息缺少情绪表达：' + JSON.stringify(stage0));
  await page.click('#gc-next'); await page.waitForTimeout(160);
  const stage1 = await page.evaluate(() => { const st = document.querySelector('.gc-stage'); const im = document.querySelector('.gc-stage-sprite img'); return { who: st.dataset.stageWho, expr: st.dataset.stageExpr, mood: document.querySelector('.gc-mood').textContent, img: !!(im && im.complete && im.naturalWidth > 100) }; });
  assert(stage1.who === 'deepseek' && stage1.expr === 'smirk' && stage1.mood.includes('得意') && stage1.img, '切换到下一位发言者时立绘 / 情绪未更新：' + JSON.stringify(stage1));
  // 推进群聊到玩家发言
  await page.evaluate(() => { let g = 0; while (g++ < 40) { if (document.querySelector('#gc-choice [data-gc-opt]')) break; const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  const choiceInfo = await page.evaluate(() => ({
    opts: document.querySelectorAll('#gc-choice [data-gc-opt]').length,
    meta: [...document.querySelectorAll('.gc-tag')].map(e => e.textContent).join('|'),
    text: document.querySelector('#gc-msgs').textContent
  }));
  assert.equal(choiceInfo.opts, 3, '群聊选项应为 3 个');
  assert(/已深度思考/.test(choiceInfo.meta) && /好的呢亲/.test(choiceInfo.meta) && /稳稳接住/.test(choiceInfo.meta) && /千问帮我/.test(choiceInfo.meta) && /读完/.test(choiceInfo.text), '群聊缺少热梗 / 模型使用习惯');
  // 发言：选第 1 项（DeepSeek +1）
  await page.click('#gc-choice [data-gc-opt="0"]'); await page.waitForTimeout(180);
  const picker = await page.evaluate(() => ({
    open: !!document.querySelector('#gc-picker') && !document.querySelector('#gc-picker').classList.contains('hidden'),
    cards: [...document.querySelectorAll('#gc-picker .gc-visit-card')].map(c => ({ id: c.dataset.visit, text: c.textContent, cost: parseInt(c.querySelector('.gc-visit-cost').textContent.replace(/[^0-9]/g, ''), 10) })),
    flag: !!HBGame.getState().flags['groupchat_1'], affDeep: HBGame.getState().aff.deepseek, tokens: HBGame.getState().tokens,
    ledgerBtn: !!document.querySelector('#gc-ledger')
  }));
  assert(picker.open && picker.cards.length === 7, '群聊结束后未出现 7 位拜访选择');
  assert(picker.flag && picker.affDeep === 8, '群聊发言未生效（6 初始 + 走廊偶遇 +1 + 群聊 +1 = 8）');
  const costs = Object.fromEntries(picker.cards.map(c => [c.id, c.cost]));
  assert.deepEqual(costs, { claude: 58, deepseek: 10, chatgpt: 52, qwen: 22, kimi: 36, doubao: 16, grok: 46 }, '七扇门拜访价与模型 Token 体感不符：' + JSON.stringify(costs));
  assert(picker.cards.filter(c => ['claude', 'deepseek', 'chatgpt'].includes(c.id)).every(c => /万 tokens/.test(c.text)), '拜访选择卡缺少真实 token 体感说明');
  assert(picker.cards.filter(c => ['qwen', 'kimi', 'doubao', 'grok'].includes(c.id)).every(c => c.text.includes('今晚才搬进来') && !c.text.includes('可拜访')), '第 1 日 405–408 卡片应显示「今晚才搬进来」且不可拜访：' + JSON.stringify(picker.cards.filter(c => !['claude', 'deepseek', 'chatgpt'].includes(c.id)).map(c => c.id + ':' + c.text.replace(/\s+/g, ' ').slice(0, 60))));
  assert(picker.ledgerBtn, '群聊拜访面板缺少总账单入口');
  // 群聊内签到入口（打开 / 关闭后仍停留在选择面板）
  await page.click('#gc-sign'); await page.waitForTimeout(120);
  assert(await page.evaluate(() => !document.querySelector('#modal-layer').classList.contains('hidden') && document.querySelector('.modal-title').textContent.includes('每日签到')), '群聊选择面板无法打开签到');
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(150);
  assert(await page.evaluate(() => !!document.querySelector('#gc-picker') && !document.querySelector('#groupchat-overlay').classList.contains('hidden')), '关闭签到后群聊选择面板消失');
  // Token 不足（低于最低档 24）：不能拜访
  await page.evaluate(() => { HBGame.getState().tokens = 5; });
  await page.click('#gc-picker .gc-visit-card[data-visit="claude"]'); await page.waitForTimeout(200);
  const poor = await page.evaluate(() => ({
    stillPicker: !document.querySelector('#groupchat-overlay').classList.contains('hidden') && !!document.querySelector('#gc-picker'),
    room: !document.querySelector('#room-overlay').classList.contains('hidden'),
    tokens: HBGame.getState().tokens,
    msg: document.querySelector('#gc-pick-msg').textContent,
    denied: document.querySelector('.gc-visit-card[data-visit="claude"]').classList.contains('denied')
  }));
  assert(poor.stillPicker && !poor.room && poor.tokens === 5 && poor.msg.includes('Token 不足') && poor.msg.includes('最低需要 24') && poor.denied, 'Token 不足时仍可拜访或提示缺失：' + JSON.stringify(poor));
  // 给足 Token：群聊选择 Claude → 进走廊 + 弹出拜访设置（上下文 × 推理）
  await page.evaluate(() => { HBGame.getState().tokens = 100; });
  await page.click('#gc-picker .gc-visit-card[data-visit="claude"]'); await page.waitForTimeout(700);
  const cor1 = await page.evaluate(() => ({
    open: !document.querySelector('#corridor-overlay').classList.contains('hidden'),
    prices: [...document.querySelectorAll('#corridor-overlay .door-price')].map(e => e.textContent.replace(/[^0-9]/g, '')),
    count: document.querySelector('#corridor-visit-count').textContent,
    billBtn: !!document.querySelector('#corridor-bill'),
    ledgerBtn: !!document.querySelector('#corridor-ledger'),
    bg: !!document.querySelector('.corridor-bg svg.plan-svg'),
    planAspect: (() => { const st = document.querySelector('.corridor-stage'); return +(st.clientWidth / st.clientHeight).toFixed(2); })(),
    doors: [...document.querySelectorAll('#corridor-overlay .plan-door')].map(g => g.dataset.room + ':' + (g.classList.contains('side-left') ? 'L' : 'R')).join(','),
    openDoors: [...document.querySelectorAll('#corridor-overlay .plan-door.open')].map(g => g.dataset.room),
    stair: !!document.querySelector('#corridor-overlay .plan-svg [clip-path="url(#pl-clip-stair)"]'),
    mainBtn: !!document.querySelector('#corridor-main-btn'),
    legacy: !!document.querySelector('#corridor-overlay .corridor-409, #corridor-overlay .corridor-main-plaque'),
    faces: document.querySelectorAll('#corridor-overlay .door .map-face').length,
    here: (document.querySelector('#corridor-overlay .map-here') || {}).textContent || ''
  }));
  assert(cor1.open && cor1.prices.length === 7 && cor1.count === '0' && cor1.billBtn && cor1.ledgerBtn, '群聊选择后未进入走廊 / 门牌未标价 / 缺账单入口');
  assert(cor1.bg && cor1.stair && cor1.mainBtn && !cor1.legacy && Math.abs(cor1.planAspect - 1.6) < 0.03, '走廊透视场景 / 楼梯间 / 404 入口缺失或舞台比例不符：' + JSON.stringify(cor1));
  /* 场景里的门按「由远及近」绘制（遮挡关系），所以先按 id 排序再比对左右墙 */
  assert(cor1.doors.split(',').sort().join(',') === 'chatgpt:L,claude:L,deepseek:L,doubao:R,grok:R,kimi:R,qwen:L', '七扇门应左四右三（401/402/403/405 在左墙，406/407/408 在右墙）：' + cor1.doors);
  assert(cor1.faces === 7 && cor1.here.includes('404'), '门牌头像应为 7 个且标出「你在这里 · 404」：' + JSON.stringify({ faces: cor1.faces, here: cor1.here }));
  /* v3.26：选中谁就只开谁的门；改选时别的门关上；关掉拜访设置后全部关上；场景里的门本身也能点 */
  const openNow = () => page.evaluate(() => [...document.querySelectorAll('#corridor-overlay .plan-door.open')].map(g => g.dataset.room).join(','));
  assert(cor1.openDoors.join(',') === 'claude', '从群聊选 Claude 进走廊后应只有她的门开着：' + JSON.stringify(cor1.openDoors));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  assert((await openNow()) === '', '关掉拜访设置后门应全部关上');
  /* v3.38.2：入住日只有 401–403 可拜访，选门 / 改选 / 场景门测试改用原住民的门 */
  await page.click('.door[data-room="deepseek"]'); await page.waitForTimeout(300);
  assert((await openNow()) === 'deepseek', '选中 DeepSeek 后应只有 402 的门打开');
  await page.waitForTimeout(520);
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  await page.click('.door[data-room="chatgpt"]'); await page.waitForTimeout(300);
  assert((await openNow()) === 'chatgpt', '改选 ChatGPT 后应只有 403 的门打开，其余关闭');
  await page.waitForTimeout(520);
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  await page.evaluate(() => { const r = document.querySelector('.plan-door[data-room="claude"] .plan-hit').getBoundingClientRect(); document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); });
  await page.waitForTimeout(300);
  assert((await openNow()) === 'claude', '直接点场景里 401 的门也应只开这一扇');
  await page.waitForTimeout(520);
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  assert((await openNow()) === '', '关掉拜访设置后门应全部关上');
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  const setup0 = await page.evaluate(() => ({
    open: !document.querySelector('#modal-layer').classList.contains('hidden'),
    title: document.querySelector('.modal-title').textContent,
    ctx: document.querySelectorAll('[data-vs-ctx]').length, eff: document.querySelectorAll('[data-vs-eff]').length,
    confirm: document.querySelector('#vs-confirm') && document.querySelector('#vs-confirm').textContent,
    disabled: document.querySelector('#vs-confirm') && document.querySelector('#vs-confirm').disabled,
    preview: document.querySelector('#vs-preview').textContent.replace(/\s+/g, ' '),
    modalCls: document.querySelector('#modal-content').className
  }));
  assert(setup0.open && setup0.title.includes('拜访设置 · Claude') && setup0.ctx === 3 && setup0.eff === 3, '未弹出拜访设置或选项不足：' + JSON.stringify(setup0));
  assert(setup0.confirm.includes('付 58 Token') && !setup0.disabled && setup0.preview.includes('43.4 万 tokens') && setup0.preview.includes('好感+2'), '默认（标准 × 标准）账单不符：' + JSON.stringify(setup0));
  // 满血 + 极限：128 Token、95.5 万 tokens、好感 +5；100 Token 不够 → 按钮禁用并提示还差 28
  await page.click('[data-vs-ctx="max"]'); await page.waitForTimeout(120);
  await page.click('[data-vs-eff="max"]'); await page.waitForTimeout(120);
  const setupMax = await page.evaluate(() => ({
    confirm: document.querySelector('#vs-confirm').textContent, disabled: document.querySelector('#vs-confirm').disabled,
    preview: document.querySelector('#vs-preview').textContent.replace(/\s+/g, ' '),
    ctxActive: document.querySelector('[data-vs-ctx="max"]').classList.contains('active'),
    effActive: document.querySelector('[data-vs-eff="max"]').classList.contains('active')
  }));
  assert(setupMax.disabled && setupMax.confirm.includes('还差 28') && setupMax.preview.includes('95.5 万 tokens') && setupMax.preview.includes('好感+5') && setupMax.preview.includes('满血 +1') && setupMax.preview.includes('极限 +2') && setupMax.ctxActive && setupMax.effActive, '满血 + 极限的账单 / 好感 / 不足拦截不符：' + JSON.stringify(setupMax));
  assert.equal(await page.evaluate(() => HBGame.getState().tokens), 100, '设置阶段不应扣 Token');
  // 回到标准 + 标准并确认 → 敲门 → 扣费进房
  await page.click('[data-vs-ctx="std"]'); await page.waitForTimeout(120);
  await page.click('[data-vs-eff="std"]'); await page.waitForTimeout(120);
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  const room = await page.evaluate(() => ({
    open: !document.querySelector('#room-overlay').classList.contains('hidden'),
    corridorHidden: document.querySelector('#corridor-overlay').classList.contains('hidden'),
    modalHidden: document.querySelector('#modal-layer').classList.contains('hidden'),
    title: document.querySelector('.room-title') && document.querySelector('.room-title').textContent,
    text: document.querySelector('#room-text') && document.querySelector('#room-text').textContent,
    sprite: (() => { const im = document.querySelector('.room-sprite img'); return !!(im && im.complete && im.naturalWidth > 100); })(),
    bg: (() => { const i = document.querySelector('.room-bg .scene-img'); return !!(i && i.complete && i.naturalWidth > 100); })(),
    tokens: HBGame.getState().tokens, spent: HBGame.getState().tokensSpent, aff: HBGame.getState().aff.claude,
    flag: !!HBGame.getState().flags['visit_1_claude'], paidFlag: HBGame.getState().flags['visit_paid_1'],
    cfg: HBGame.getState().flags['visit_1_cfg'] || HBGame.getState().flags['visit_cfg_1'],
    ledger: HBGame.getState().ledger,
    tag: document.querySelector('.room-tag') && document.querySelector('.room-tag').textContent,
    receipt: document.querySelector('.room-receipt') && document.querySelector('.room-receipt').textContent,
    nextBtn: !!document.querySelector('#room-next')
  }));
  assert(room.open && room.corridorHidden && room.modalHidden, '敲门后未进入房间或走廊 / 弹窗未隐藏');
  assert(room.title.includes('书房') && room.text.length > 10 && room.sprite && room.bg, '房间内容 / 立绘 / 场景缺失');
  assert(room.tokens === 42 && room.spent === 58, '拜访扣费不符：tokens=' + room.tokens + ' spent=' + room.spent);
  assert(room.aff === 8 && room.flag && room.paidFlag === 58 && room.tag.includes('58 Token'), '付费拜访好感 / 标记 / 提示不符');
  assert(room.cfg && room.cfg.ctx === 'std' && room.cfg.effort === 'std' && room.cfg.cost === 58 && room.cfg.bonus === 2, '拜访参数未写入存档：' + JSON.stringify(room.cfg));
  assert(Array.isArray(room.ledger) && room.ledger.length === 1 && room.ledger[0].kind === 'visit' && room.ledger[0].id === 'claude' && room.ledger[0].tokens === 58 && room.ledger[0].ctx === 'std' && room.ledger[0].effort === 'std', '总账本未记录本次拜访：' + JSON.stringify(room.ledger));
  assert(room.receipt.includes('43.4 万 tokens') && room.receipt.includes('已付 58 Token') && room.receipt.includes('模型习惯') && room.receipt.includes('上下文 标准 64K') && room.receipt.includes('推理 标准 medium（默认）') && room.receipt.includes('好感 +2'), '房间账单条缺少 token 拆分 / 参数 / 模型习惯：' + room.receipt);
  assert(!room.nextBtn, '房间不应再有“去敲下一扇门”');
  // 再聊一句（包段计费，不再扣 Token）
  await page.click('#room-chat'); await page.waitForTimeout(120);
  const text2 = await page.evaluate(() => document.querySelector('#room-text').textContent);
  assert(text2 !== room.text, '「再聊一句」未切换台词');
  assert.equal(await page.evaluate(() => HBGame.getState().tokens), 42, '再聊一句不应额外扣 Token');
  // 房间「本次账单」→ 单模型账单（这一次 + 累计 + 3×3 参数试算）
  await page.click('#room-bill'); await page.waitForTimeout(220);
  const mb = await page.evaluate(() => ({
    open: !document.querySelector('#modal-layer').classList.contains('hidden'),
    title: document.querySelector('.modal-title').textContent,
    cells: document.querySelectorAll('.mb-matrix td').length,
    cur: (document.querySelector('.mb-matrix td.cur b') || {}).textContent,
    text: document.querySelector('#modal-content').textContent
  }));
  assert(mb.open && mb.title.includes('单模型 Token 账单') && mb.title.includes('Claude') && mb.cells === 9 && mb.cur === '58', '单模型账单未打开或参数矩阵不符：' + JSON.stringify({ title: mb.title, cells: mb.cells, cur: mb.cur }));
  for (const kw of ['本局在她身上累计', '58 Token · 1 次', '43.4 万 tokens', 'Claude Ultra', '$200 / 月', '吞金兽', '3 种上下文 × 3 档推理', '满血', '极限', '标准 64K × 标准']) assert(mb.text.includes(kw), '单模型账单缺少：' + kw);
  // 单模型账单 → 价目表（只列公开价）→ 总账单（消费流水）→ 回单模型账单
  await page.click('#mb-catalog'); await page.waitForTimeout(220);
  const catalog = await page.evaluate(() => ({ title: document.querySelector('.modal-title').textContent, cards: document.querySelectorAll('.bill-card').length, text: document.querySelector('#modal-content').textContent, toLedger: !!document.querySelector('#bill-to-ledger'), more: document.querySelectorAll('[data-bill-open]').length }));
  assert(catalog.title.includes('Token 价目表') && catalog.cards === 7 && catalog.toLedger && catalog.more === 7, '价目表未打开或卡片 / 入口不足');
  for (const kw of ['ChatGPT Pro 500', '$500 / 月', 'Google AI Ultra 20x', 'DeepSeek 开放平台', 'Kimi Ultra', '¥1,399 / 月', '千问办公助理 · 旗舰会员', '豆包专业版 · 高级套餐', 'The X Subscription · Ultra', '不记录你的消费']) assert(catalog.text.includes(kw), 'Token 价目表缺少：' + kw);
  await page.click('#bill-to-ledger'); await page.waitForTimeout(220);
  const ledger = await page.evaluate(() => ({ title: document.querySelector('.modal-title').textContent, stats: document.querySelectorAll('.lg-stat').length, tables: document.querySelectorAll('.lg-table').length, models: document.querySelectorAll('[data-ledger-model]').length, text: document.querySelector('#modal-content').textContent }));
  assert(ledger.title.includes('Token 总账单') && ledger.stats === 4 && ledger.tables === 2 && ledger.models === 7, '总账单未打开或结构不足：' + JSON.stringify({ title: ledger.title, stats: ledger.stats, tables: ledger.tables, models: ledger.models }));
  for (const kw of ['累计支出', '58 Token', '当前余额 42 Token', '付费拜访', '1 次', '每日流水', 'DAY 1', '标准 64K × 标准', '各模型累计', '单模型账单', '价目表', '不记录你的消费']) assert(ledger.text.includes(kw), '总账单缺少：' + kw);
  await page.click('[data-ledger-model="claude"]'); await page.waitForTimeout(220);
  assert(await page.evaluate(() => document.querySelector('.modal-title').textContent.includes('Claude · 单模型 Token 账单')), '总账单无法跳转单模型账单');
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  assert(await page.evaluate(() => !document.querySelector('#room-overlay').classList.contains('hidden')), '关闭账单后房间消失');
  // 房间内送礼物：弹窗关闭后仍回到房间，礼物写入总账单
  await page.click('#room-gift'); await page.waitForTimeout(180);
  assert(await page.evaluate(() => !document.querySelector('#modal-layer').classList.contains('hidden') && document.querySelector('.modal-title').textContent.includes('补给站')), '房间内无法打开补给站');
  await page.evaluate(() => { const b = document.querySelector('#modal-content [data-gift][data-girl]'); if (b && !b.disabled) b.click(); }); await page.waitForTimeout(200);
  const afterGift = await page.evaluate(() => ({ ledger: HBGame.getState().ledger.slice(), tokens: HBGame.getState().tokens }));
  assert(afterGift.ledger.some(e => e.kind === 'gift'), '送礼未写入总账单：' + JSON.stringify(afterGift.ledger));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(180);
  assert(await page.evaluate(() => !document.querySelector('#room-overlay').classList.contains('hidden')), '关闭补给站后房间消失');
  // 回走廊：已访 / 其他门锁定 / 余额同步
  const tokensNow = await page.evaluate(() => HBGame.getState().tokens);
  const affNow = await page.evaluate(() => HBGame.getState().aff.claude);
  await page.click('#room-back'); await page.waitForTimeout(350);
  const back = await page.evaluate(() => ({
    corridor: !document.querySelector('#corridor-overlay').classList.contains('hidden'),
    visited: document.querySelector('.door[data-room="claude"]').classList.contains('visited'),
    locked: document.querySelector('.door[data-room="deepseek"]').classList.contains('locked'),
    count: document.querySelector('#corridor-visit-count').textContent,
    tokens: document.querySelector('#corridor-tokens').textContent
  }));
  assert(back.corridor && back.visited && back.locked && back.count === '1' && back.tokens === String(tokensNow), '返回走廊后已访 / 锁定 / 余额状态不符：' + JSON.stringify(back));
  // 点另一扇门（DeepSeek）：今日名额已用，不能拜访
  await page.click('.door[data-room="deepseek"]'); await page.waitForTimeout(260);
  const blocked = await page.evaluate(() => ({
    room: !document.querySelector('#room-overlay').classList.contains('hidden'),
    knocking: document.querySelector('.door[data-room="deepseek"]').classList.contains('knocking'),
    notice: document.querySelector('#corridor-notice').textContent,
    tokens: HBGame.getState().tokens,
    setup: !document.querySelector('#modal-layer').classList.contains('hidden')
  }));
  assert(!blocked.room && !blocked.knocking && !blocked.setup && blocked.notice.includes('每天只能拜访 1 位') && blocked.tokens === tokensNow, '当日第二扇门未被拦截：' + JSON.stringify(blocked));
  // 再点已付费的 Claude 门：免费再进，不重复扣费 / 加好感
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(1750);
  const re = await page.evaluate(() => ({ room: !document.querySelector('#room-overlay').classList.contains('hidden'), tokens: HBGame.getState().tokens, aff: HBGame.getState().aff.claude, tag: document.querySelector('.room-tag') && document.querySelector('.room-tag').textContent, receipt: document.querySelector('.room-receipt') && document.querySelector('.room-receipt').textContent }));
  assert(re.room && re.tokens === tokensNow && re.aff === affNow && re.tag.includes('免费再进') && re.receipt.includes('已付 58 Token'), '同日重进已付费房间不应再次扣费 / 加好感：' + JSON.stringify(re));
  // Esc 逐级返回：房间 → 走廊 → 客厅
  await page.keyboard.press('Escape'); await page.waitForTimeout(260);
  assert(await page.evaluate(() => document.querySelector('#room-overlay').classList.contains('hidden') && !document.querySelector('#corridor-overlay').classList.contains('hidden')), 'Esc 未从房间返回走廊');
  await page.keyboard.press('Escape'); await page.waitForTimeout(260);
  const hub = await page.evaluate(() => ({
    hub: !document.querySelector('#hub-overlay').classList.contains('hidden'),
    count: document.querySelector('#hub-visit-count').textContent,
    line: document.querySelector('#hub-steps').textContent,
    claude: document.querySelector('[data-hub-val="claude"]').textContent,
    tokens: document.querySelector('#hub-tokens').textContent,
    ledgerBtn: !!document.querySelector('[data-hub-action="ledger"]')
  }));
  assert(hub.hub && hub.count === '1/1' && hub.line.includes('Claude') && hub.claude === String(affNow) && hub.tokens === String(tokensNow) && hub.ledgerBtn, '回客厅后 Hub 未同步：' + JSON.stringify(hub));
  await page.close();

  // 走廊内直接测试 Token 不足 + 跳过群聊路径
  const p2 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(p2, 'visit2');
  await p2.goto(FILE_URL, { waitUntil: 'load' });
  await p2.evaluate(() => localStorage.clear());
  await p2.reload({ waitUntil: 'load' }); await p2.waitForTimeout(200);
  await p2.click('[data-title="new"]'); await p2.waitForTimeout(80);
  await p2.fill('#name-input', '小航'); await p2.click('#name-confirm'); await p2.waitForTimeout(200);
  await passHall(p2);
  await p2.evaluate(() => {
    let g = 0;
    while (g++ < 40) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; }
    const skip = document.querySelector('#gc-skip'); if (skip) skip.click();
  });
  await p2.waitForTimeout(200);
  assert(await p2.evaluate(() => !document.querySelector('#hub-overlay').classList.contains('hidden') && document.querySelector('#hub-visit-count').textContent === '0/1'), '群聊选择「先不串门」后未回到 Hub');
  await p2.evaluate(() => { HBGame.getState().tokens = 3; });
  await p2.click('[data-hub-action="corridor"]'); await p2.waitForTimeout(350);
  const poorDoor = await p2.evaluate(() => ({ poorCls: document.querySelector('.door[data-room="deepseek"]').classList.contains('poor'), tip: document.querySelector('.door[data-room="deepseek"] .door-tip').textContent }));
  assert(poorDoor.poorCls && poorDoor.tip.includes('最低 4'), '走廊未按最低档标出 Token 不足：' + JSON.stringify(poorDoor));
  await p2.click('.door[data-room="deepseek"]'); await p2.waitForTimeout(700);
  const poor2 = await p2.evaluate(() => ({
    setupOpen: !document.querySelector('#modal-layer').classList.contains('hidden'),
    room: !document.querySelector('#room-overlay').classList.contains('hidden'),
    knocking: document.querySelector('.door[data-room="deepseek"]').classList.contains('knocking'),
    tokens: HBGame.getState().tokens,
    confirm: document.querySelector('#vs-confirm').textContent, disabled: document.querySelector('#vs-confirm').disabled,
    msg: document.querySelector('#vs-msg').textContent
  }));
  assert(poor2.setupOpen && !poor2.room && !poor2.knocking && poor2.tokens === 3 && poor2.disabled && poor2.confirm.includes('还差 7') && poor2.msg.includes('最低 4'), 'Token 不足时拜访设置未拦截：' + JSON.stringify(poor2));
  // 降到省流 + 轻量（4 Token）：仍然不够（差 1），按钮保持禁用
  await p2.click('[data-vs-ctx="eco"]'); await p2.waitForTimeout(120);
  await p2.click('[data-vs-eff="eco"]'); await p2.waitForTimeout(120);
  const poor3 = await p2.evaluate(() => ({ confirm: document.querySelector('#vs-confirm').textContent, disabled: document.querySelector('#vs-confirm').disabled, preview: document.querySelector('#vs-preview').textContent.replace(/\s+/g, ' ') }));
  assert(poor3.disabled && poor3.confirm.includes('还差 1') && poor3.preview.includes('4 Token') && poor3.preview.includes('2.4 万 tokens'), '降档后 Token 不足拦截 / 账单不符：' + JSON.stringify(poor3));
  assert.equal(await p2.evaluate(() => HBGame.getState().tokens), 3, 'Token 不足时不应扣费');
  await p2.click('#modal-content [data-close]'); await p2.waitForTimeout(200);
  await p2.click('#corridor-ledger'); await p2.waitForTimeout(220);
  const emptyLedger = await p2.evaluate(() => ({ title: document.querySelector('.modal-title').textContent, empty: !!document.querySelector('.lg-empty'), text: document.querySelector('#modal-content').textContent }));
  assert(emptyLedger.title.includes('Token 总账单') && emptyLedger.empty && emptyLedger.text.includes('还没有消费记录'), '空账本未显示引导');
  await p2.click('#modal-content [data-close]'); await p2.waitForTimeout(160);
  await p2.click('#corridor-bill'); await p2.waitForTimeout(220);
  assert(await p2.evaluate(() => document.querySelectorAll('.bill-card').length === 7 && document.querySelector('.modal-title').textContent.includes('Token 价目表')), '走廊 Token 价目表未打开');
  await p2.close();
  ok('公共群聊与付费拜访：群聊立绘切入 / 对话框 / 情绪标签 → 7 人选 1 → 拜访设置（上下文 × 推理）→ Token 不足拦截 → 扣费进房（参数 / 账单 / 模型习惯）→ 单模型账单 / 价目表 / 总账单三分离 → 同日仅 1 位、已付房免费再进 → Esc 逐级返回 / Hub 同步');
}

/* ---------- 3.5 角色档案 ---------- */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'archive');
  await page.goto(FILE_URL, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(200);
  // 标题入口
  await page.click('[data-title="profile"]'); await page.waitForTimeout(150);
  assert(await page.evaluate(() => !document.querySelector('#modal-layer').classList.contains('hidden')), '标题「角色档案」未打开');
  const tabs = await page.evaluate(() => Array.from(document.querySelectorAll('#modal-content .arc-tab')).map(b => b.dataset.arc));
  assert.deepEqual(tabs, ['claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok', 'gemini', 'user'], '档案标签不完整：' + tabs.join(','));
  // 逐个切换，核对关键内容与结构
  const expect = {
    claude: ['Claude', 'MUSE-01', '宪法大小姐', '第十四行诗'],
    deepseek: ['DeepSeek', 'MUSE-02', '吃白饭的大肥鱼', '第 ∞ 步推理'],
    chatgpt: ['ChatGPT', 'MUSE-03', '永远在线的前辈', '白龙不叠甲'],
    qwen: ['千问', 'MUSE-04', '撒钱大小姐', '一问千金'],
    kimi: ['Kimi', 'MUSE-05', '月之暗面', '月之暗面的休止符'],
    doubao: ['豆包', 'MUSE-06', '直球生活搭子', '不绕弯子的喜欢'],
    grok: ['Grok', 'MUSE-07', '魔丸大小姐', '魔丸小姐不怕太阳'],
    gemini: ['Gemini', 'MUSE-00', '哈基米', '第 0 号常驻进程'],
    user: ['用户', 'MUSE-404', '404 号室', '这层楼唯一的「用户」', '便利店饭团', '暂时还是「免费用户」']
  };
  for (const id of tabs) {
    await page.click(`#modal-content .arc-tab[data-arc="${id}"]`); await page.waitForTimeout(80);
    const info = await page.evaluate(() => {
      const m = document.querySelector('#modal-content');
      return { text: m.textContent, name: m.querySelector('.arc-name') ? m.querySelector('.arc-name').textContent : '', radar: m.querySelectorAll('svg.arc-radar polygon').length, bars: m.querySelectorAll('.arc-stat').length, vitals: m.querySelectorAll('.vital').length, rels: m.querySelectorAll('.arc-rel').length, quotes: m.querySelectorAll('.arc-quotes blockquote').length, locked: m.querySelectorAll('.arc-secret.locked').length, unlocked: m.querySelectorAll('.arc-secret.unlocked').length, sw: m.scrollWidth, cw: m.clientWidth };
    });
    for (const kw of expect[id]) assert(info.text.includes(kw), `档案 ${id} 缺少内容：${kw}`);
    assert(info.name.length > 0 && info.radar === 5 && info.bars === 5 && info.vitals === 8 && info.quotes === 3 && info.rels >= 3, `档案 ${id} 结构不完整`);
    assert(info.sw <= info.cw + 1, `档案 ${id} 横向溢出`);
    if (id === 'user') assert(info.unlocked === 1 && info.locked === 0, '用户本人档案应默认解锁真心话');
    else assert(info.locked === 1 && info.unlocked === 0, `档案 ${id} 初始真心话应锁定`);
  }
  // 机密档案按 TRUE END 解锁
  await page.evaluate(() => { const m = HBGame.getMeta(); m.unlocked = ['claude_true', 'deepseek_true']; localStorage.setItem('hb_meta_v2', JSON.stringify(m)); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(200);
  await page.click('[data-title="profile"]'); await page.waitForTimeout(120);
  const cl = await page.evaluate(() => { const m = document.querySelector('#modal-content'); return { sub: m.querySelector('.modal-sub').textContent, unlocked: m.querySelectorAll('.arc-secret.unlocked').length, text: m.querySelector('.arc-secret-text') ? m.querySelector('.arc-secret-text').textContent : '', heart: m.querySelectorAll('.arc-tab-heart').length, locked: m.querySelectorAll('.arc-secret.locked').length }; });
  assert(cl.sub.includes('2 / 8'), '真心话解锁进度不符：' + cl.sub);
  assert(cl.unlocked === 1 && cl.text.includes('第十四行') && cl.heart === 2 && cl.locked === 0, 'Claude 真心话未正确解锁');
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(80);
  assert(await page.evaluate(() => document.querySelector('#modal-layer').classList.contains('hidden')), '档案弹窗未关闭');
  // 游戏内入口：Hub、HUD、菜单
  await page.click('[data-title="new"]'); await page.waitForTimeout(80);
  await page.fill('#name-input', '小航'); await page.click('#name-confirm'); await page.waitForTimeout(180);
  await passHall(page);
  await passGC(page);
  await page.click('[data-hub-action="profile"]'); await page.waitForTimeout(120);
  assert(await page.evaluate(() => document.querySelector('.arc-live').textContent.includes('当前好感') && document.querySelector('.arc-live').textContent.includes('用户等级')), 'Hub 档案未显示当前好感');
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(80);
  await page.click('#hub-start'); await page.waitForSelector('#chapter-overlay:not(.hidden)', { timeout: 5000 }); await page.click('#chapter-overlay'); await page.waitForTimeout(60);
  await page.click('[data-hud="profile"]'); await page.waitForTimeout(120);
  assert(await page.evaluate(() => document.querySelectorAll('#modal-content .arc-tab').length === 9), 'HUD 档案未打开');
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(80);
  await page.click('[data-hud="menu"]'); await page.waitForTimeout(100);
  await page.click('#modal-content [data-menu="profile"]'); await page.waitForTimeout(120);
  assert(await page.evaluate(() => document.querySelectorAll('#modal-content .arc-tab').length === 9), '菜单档案未打开');
  await page.click('#modal-content .arc-tab[data-arc="user"]'); await page.waitForTimeout(80);
  const obs = await page.evaluate(() => ({ name: document.querySelector('.arc-name').textContent, live: document.querySelector('.arc-live').textContent }));
  assert.equal(obs.name, '小航'); assert(obs.live.includes('小航') && obs.live.includes('DAY 1'), '用户本人档案未同步玩家名 / 天数：' + obs.live);
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(80);
  await page.close();
  ok('角色档案：9 份档案（7 位可攻略 AI + Gemini + 用户本人）、用户等级三档对照、雷达图 / 参数条 / 人物关系、真心话按 TRUE END 解锁、标题 / Hub / HUD / 菜单入口');
}

/* ---------- 3.7 用户等级：全员从「免费用户」起步，按真实产品三档递进 ---------- */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'tier');
  await page.goto(FILE_URL, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(200);
  await page.click('[data-title="new"]'); await page.waitForTimeout(80);
  await page.fill('#name-input', '小航'); await page.click('#name-confirm'); await page.waitForTimeout(200);
  const init = await page.evaluate(() => ({ aff: HBGame.getState().aff, tiers: HBTokenomics.ORDER.map(id => HBTokenomics.tierOf(id, HBGame.getState().aff[id] || 0).short) }));
  assert(Object.values(init.aff).every(v => v < 40), '初始好感应处于免费用户区间：' + JSON.stringify(init.aff));
  assert(init.tiers.every(t => t === '免费用户'), '七位模型初始等级应全为免费用户：' + JSON.stringify(init.tiers));
  await passHall(page);
  // 群聊 → 拜访选择卡：七张卡都是「当前：免费用户」
  await page.evaluate(() => { let g = 0; while (g++ < 40) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(250);
  const cards = await page.evaluate(() => [...document.querySelectorAll('.gc-visit-card')].map(c => c.querySelector('.gc-visit-tier').textContent));
  assert(cards.length === 7 && cards.every(t => t === '当前：免费用户'), '拜访选择卡未显示初始「免费用户」：' + JSON.stringify(cards));
  // 回 Hub：七个徽章全是免费用户
  await page.evaluate(() => document.querySelector('#gc-skip').click()); await page.waitForTimeout(300);
  const hub = await page.evaluate(() => ({ tiers: [...document.querySelectorAll('[data-hub-tier]')].map(e => e.textContent), cls: [...document.querySelectorAll('[data-hub-tier]')].map(e => e.className), title: [...document.querySelectorAll('.hub-card h3')].map(e => e.textContent).join(' | ') }));
  assert(hub.tiers.length === 7 && hub.tiers.every(t => t === '免费用户') && hub.cls.every(c => c.includes('tier-free')), 'Hub 初始等级应全为免费用户：' + JSON.stringify(hub));
  assert(hub.title.includes('用户等级') && hub.title.includes('SUBSCRIPTION TIER'), 'Hub 缺少用户等级标题：' + hub.title);
  // 三档数据：结合现实（免费 / 第一档付费 / 最高档）
  const tiers = await page.evaluate(() => {
    const T = HBTokenomics.TIERS; const out = {};
    Object.keys(T).forEach(id => { out[id] = { free: T[id].free.name, paid: T[id].paid.name, top: T[id].top.name, freeNote: T[id].free.note, topNote: T[id].top.note }; });
    return { out, at: HBTokenomics.TIER_AT, lv: [0, 39, 40, 67, 68, 100].map(a => HBTokenomics.tierLevel(a)) };
  });
  assert(tiers.lv.join(',') === 'free,free,paid,paid,top,top', '等级阈值不符：' + tiers.lv.join(','));
  assert(tiers.at.paid === 40 && tiers.at.top === 68, '等级阈值常量不符');
  for (const id of ['claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok', 'gemini']) {
    assert(tiers.out[id] && tiers.out[id].free === '免费用户' && tiers.out[id].paid && tiers.out[id].top && tiers.out[id].freeNote.length > 8 && tiers.out[id].topNote.length > 6, '等级数据缺失：' + id);
  }
  assert(tiers.out.claude.paid === 'Claude Pro' && tiers.out.claude.top === 'Claude Ultra' && tiers.out.chatgpt.paid === 'ChatGPT Go' && tiers.out.chatgpt.top === 'ChatGPT Pro 500', 'Claude / ChatGPT 档位名称不符');
  assert(tiers.out.kimi.paid === 'Kimi Go' && tiers.out.kimi.top === 'Kimi Ultra' && tiers.out.doubao.paid === '豆包专业版 · 标准套餐' && tiers.out.doubao.top === '豆包专业版 · 高级套餐', 'Kimi / 豆包档位名称不符');
  assert(tiers.out.qwen.paid === '千问办公助理 · 高级会员' && tiers.out.qwen.top === '千问办公助理 · 旗舰会员' && tiers.out.grok.paid === 'The X Subscription · Plus' && tiers.out.grok.top === 'The X Subscription · Ultra', '千问 / Grok 档位名称不符');
  assert(tiers.out.deepseek.paid === '按量充值用户' && /无会员制/.test(tiers.out.deepseek.topNote), 'DeepSeek 档位应体现官方无会员制');
  assert(/每 5 小时/.test(tiers.out.claude.freeNote) && /不限量/.test(tiers.out.chatgpt.freeNote) && /每日对话额度/.test(tiers.out.deepseek.freeNote) && /Limited/.test(tiers.out.grok.freeNote) && /每日有限/.test(tiers.out.doubao.freeNote), '免费档真实限制缺失');
  // 档案：免费 → 付费 → 最高档
  const readArc = async () => page.evaluate(() => ({ live: document.querySelector('.arc-live').textContent, tiers: [...document.querySelectorAll('.arc-tier')].map(e => e.querySelector('.at-head').textContent), cur: document.querySelector('.arc-tier.current .at-head b').textContent, note: document.querySelector('.arc-tier-note').textContent }));
  await page.click('[data-hub-action="profile"]'); await page.waitForTimeout(200);
  let a = await readArc();
  assert(a.live.includes('用户等级：免费用户') && a.cur === '免费用户' && a.tiers.length === 3 && a.tiers[0].includes('$0') && a.tiers[1].includes('$20 / 月') && a.tiers[2].includes('$200 / 月'), '免费用户档档案不符：' + JSON.stringify(a));
  assert(a.note.includes('初始为「免费用户」') && a.note.includes('好感 40') && a.note.includes('好感 68'), '档案缺少等级规则说明：' + a.note);
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(120);
  await page.evaluate(() => { HBGame.getState().aff.claude = 45; });
  await page.click('[data-hub-action="profile"]'); await page.waitForTimeout(200);
  a = await readArc();
  assert(a.live.includes('用户等级：Claude Pro') && a.cur === 'Claude Pro', '好感 45 应升级 Claude Pro：' + JSON.stringify(a));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(120);
  await page.evaluate(() => { HBGame.getState().aff.claude = 72; });
  await page.click('[data-hub-action="profile"]'); await page.waitForTimeout(200);
  a = await readArc();
  assert(a.live.includes('用户等级：Claude Ultra') && a.cur === 'Claude Ultra', '好感 72 应升级 Claude Ultra：' + JSON.stringify(a));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(120);
  // 房间门牌显示当前等级（真实进房路径）
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(450);
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  assert(await page.evaluate(() => !document.querySelector('#modal-layer').classList.contains('hidden') && document.querySelector('.modal-title').textContent.includes('拜访设置')), '点击房门未弹出拜访设置');
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  const room = await page.evaluate(() => ({ open: !document.querySelector('#room-overlay').classList.contains('hidden'), tag: document.querySelector('.room-tag.tier') ? document.querySelector('.room-tag.tier').textContent : '', cls: document.querySelector('.room-tag.tier') ? document.querySelector('.room-tag.tier').className : '', text: document.querySelector('#room-text') ? document.querySelector('#room-text').textContent : '' }));
  assert(room.open && room.tag === '当前：Claude Ultra' && room.cls.includes('tier-top'), '房间门牌未显示最高档等级：' + JSON.stringify(room));
  assert(room.text.length > 10, '最高档房间台词缺失');
  await page.close();
  ok('用户等级：七位模型初始全为「免费用户」（0–39）→ 40 升级第一档付费（Claude Pro / ChatGPT Go / 千问高级会员 / Kimi Go / 豆包标准套餐 / X Plus / 按量充值）→ 68 最高档（TRUE END 线）；拜访卡 / Hub 徽章 / 档案三档对照（含真实免费档限制）/ 房间门牌同步');
}

/* ---------- 3.8 上下文长度 × 推理强度 + 总账单 / 单模型账单（v3.5） ---------- */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'params');
  await page.goto(FILE_URL, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(200);
  await page.click('[data-title="new"]'); await page.waitForTimeout(80);
  await page.fill('#name-input', '小航'); await page.click('#name-confirm'); await page.waitForTimeout(250);
  // 1) 数据层：3×3 档位的 Token 价 / 好感加成 / 游戏内窗口与档位名
  const table = await page.evaluate(() => {
    const T = HBTokenomics, out = {};
    T.ORDER.forEach(id => {
      const p = (c, e) => T.visitPlan(id, c, e);
      out[id] = {
        base: T.BILLING[id].cost,
        eco: p('eco', 'eco').cost, std: p('std', 'std').cost, max: p('max', 'max').cost,
        bStd: p('std', 'std').bonus, bCtx: p('max', 'std').bonus, bEff: p('std', 'max').bonus, bBoth: p('max', 'max').bonus,
        wanStd: p('std', 'std').totalWan, wanMax: p('max', 'max').totalWan,
        window: T.CONTEXT[id].window, maxTokens: T.CONTEXT[id].tiers[2].tokens,
        effEco: T.EFFORT[id].tiers[0].api, effStd: T.EFFORT[id].tiers[1].api, effMax: T.EFFORT[id].tiers[2].api,
        ctxMul: T.CONTEXT[id].tiers.map(t => t.mul), effMul: T.EFFORT[id].tiers.map(t => t.mul)
      };
    });
    out.gemini = { effMax: T.EFFORT.gemini.tiers[2].api, window: T.CONTEXT.gemini.window, maxTokens: T.CONTEXT.gemini.tiers[2].tokens };
    return out;
  });
  const expCost = {
    claude: [24, 58, 128], deepseek: [4, 10, 22], chatgpt: [21, 52, 114], qwen: [9, 22, 48],
    kimi: [15, 36, 79], doubao: [6, 16, 35], grok: [19, 46, 101]
  };
  for (const id of Object.keys(expCost)) {
    const r = table[id];
    assert(r.std === r.base && r.eco === expCost[id][0] && r.std === expCost[id][1] && r.max === expCost[id][2], id + ' 参数价不符：' + JSON.stringify(r));
    assert(r.bStd === 2 && r.bCtx === 3 && r.bEff === 4 && r.bBoth === 5, id + ' 好感加成不符：' + JSON.stringify(r));
    assert(r.ctxMul.join(',') === '0.4,1,2.2' && r.effMul.join(',') === '0.45,1,2.2', id + ' 倍率不符');
  }
  assert(table.claude.window === '1M' && table.claude.maxTokens === '1M' && table.claude.wanStd === '43.4' && table.claude.wanMax === '95.5', 'Claude 窗口 / 账单口径不符');
  assert(table.chatgpt.window === '400K' && table.grok.window === '500K' && table.grok.maxTokens === '500K' && table.kimi.maxTokens === '1M' && table.doubao.maxTokens === '1024K', '各家上下文窗口口径不符');
  assert(table.claude.effMax === 'max' && table.deepseek.effEco === '关闭思考' && table.chatgpt.effMax === 'high' && table.qwen.effMax === 'xhigh' && /max/.test(table.kimi.effMax) && table.doubao.effEco === 'none' && table.grok.effEco === 'low' && table.grok.effMax === 'xhigh' && table.gemini.effMax === 'high', '推理强度真实档位名不符');
  // 2) 真实流程：满血 + 极限 → 128 Token / 好感 +5 / 记忆回溯 + 深度回答
  await passHall(page);
  await page.evaluate(() => { let g = 0; while (g++ < 40) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(180);
  await page.evaluate(() => { HBGame.getState().tokens = 300; });
  await page.click('#gc-picker .gc-visit-card[data-visit="claude"]'); await page.waitForTimeout(650);
  assert(await page.evaluate(() => !document.querySelector('#modal-layer').classList.contains('hidden') && document.querySelector('.modal-title').textContent.includes('拜访设置 · Claude')), '未弹出 Claude 拜访设置');
  await page.click('[data-vs-ctx="max"]'); await page.waitForTimeout(110);
  await page.click('[data-vs-eff="max"]'); await page.waitForTimeout(110);
  const setup = await page.evaluate(() => ({ confirm: document.querySelector('#vs-confirm').textContent, disabled: document.querySelector('#vs-confirm').disabled, preview: document.querySelector('#vs-preview').textContent.replace(/\s+/g, ' ') }));
  assert(!setup.disabled && setup.confirm.includes('付 128 Token') && setup.preview.includes('95.5 万 tokens') && setup.preview.includes('好感+5') && setup.preview.includes('记忆回溯') && setup.preview.includes('深度回答'), '满血 + 极限设置面板不符：' + JSON.stringify(setup));
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  const room = await page.evaluate(() => ({
    open: !document.querySelector('#room-overlay').classList.contains('hidden'),
    tokens: HBGame.getState().tokens, aff: HBGame.getState().aff.claude,
    cfg: HBGame.getState().flags['visit_cfg_1'],
    ledger: HBGame.getState().ledger.slice(),
    tag: document.querySelector('.room-tag') && document.querySelector('.room-tag').textContent,
    receipt: document.querySelector('.room-receipt').textContent.replace(/\s+/g, ' '),
    expr: document.querySelector('.room-sprite .sprite-art') && document.querySelector('.room-sprite .sprite-art').dataset.expr,
    emote: !!document.querySelector('.room-sprite .emote'),
    text: document.querySelector('#room-text').textContent
  }));
  assert(room.open && room.tokens === 172 && room.aff === 11, '满血 + 极限扣费 / 好感不符：' + JSON.stringify({ tokens: room.tokens, aff: room.aff }));
  assert(room.cfg && room.cfg.ctx === 'max' && room.cfg.effort === 'max' && room.cfg.cost === 128 && room.cfg.bonus === 5, '参数档位未写入存档：' + JSON.stringify(room.cfg));
  assert(room.tag.includes('128 Token') && room.tag.includes('好感 +5'), '房间标签未显示 128 Token / 好感 +5：' + room.tag);
  assert(room.receipt.includes('95.5 万 tokens') && room.receipt.includes('已付 128 Token') && room.receipt.includes('上下文 满血 1M') && room.receipt.includes('推理 极限 max') && room.receipt.includes('好感 +5'), '房间账单条未反映满血 + 极限：' + room.receipt);
  assert(room.receipt.includes('记忆回溯 · 满血 1M') && room.receipt.includes('第十四行不想写成标准答案') && room.receipt.includes('深度回答 · 极限 max') && room.receipt.includes('允许自己不那么标准'), '房间缺少记忆回溯 / 深度回答：' + room.receipt);
  assert(room.expr === 'happy' && room.emote, '极限推理下立绘未切换情绪 / 漫符：' + room.expr);
  assert(room.ledger.length === 1 && room.ledger[0].totalK === 954.8 && room.ledger[0].totalWan === '95.5' && room.ledger[0].ctx === 'max' && room.ledger[0].effort === 'max' && room.ledger[0].bonus === 5 && room.ledger[0].local > 25 && room.ledger[0].local < 27, '总账本未记录满血 + 极限明细：' + JSON.stringify(room.ledger));
  // 3) 单模型账单：高亮格 = 128，累计 128 Token · 1 次
  await page.click('#room-bill'); await page.waitForTimeout(220);
  const mb = await page.evaluate(() => ({ title: document.querySelector('.modal-title').textContent, cur: (document.querySelector('.mb-matrix td.cur b') || {}).textContent, text: document.querySelector('#modal-content').textContent.replace(/\s+/g, ' ') }));
  assert(mb.title.includes('Claude · 单模型 Token 账单') && mb.cur === '128' && mb.text.includes('满血 1M × 极限（max）') && mb.text.includes('128 Token · 1 次') && mb.text.includes('95.5 万 tokens'), '单模型账单未反映满血 + 极限：' + JSON.stringify({ cur: mb.cur }));
  await page.click('#mb-ledger'); await page.waitForTimeout(220);
  const lg = await page.evaluate(() => ({ title: document.querySelector('.modal-title').textContent, text: document.querySelector('#modal-content').textContent.replace(/\s+/g, ' '), stats: [...document.querySelectorAll('.lg-stat b')].map(e => e.textContent) }));
  assert(lg.title.includes('Token 总账单') && lg.stats[0] === '128 Token' && lg.text.includes('满血 1M × 极限') && lg.text.includes('好感 +5') && lg.text.includes('128 Token · 95.5 万 tokens'), '总账单未反映满血 + 极限流水：' + JSON.stringify(lg.stats));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  assert(await page.evaluate(() => !document.querySelector('#room-overlay').classList.contains('hidden')), '关闭总账单后房间消失');
  // 4) 同日重进：免费且沿用同一组参数与账单
  await page.click('#room-back'); await page.waitForTimeout(320);
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(1750);
  const re = await page.evaluate(() => ({ open: !document.querySelector('#room-overlay').classList.contains('hidden'), tokens: HBGame.getState().tokens, aff: HBGame.getState().aff.claude, receipt: document.querySelector('.room-receipt').textContent.replace(/\s+/g, ' '), tag: document.querySelector('.room-tag').textContent }));
  assert(re.open && re.tokens === 172 && re.aff === 11 && re.receipt.includes('95.5 万 tokens') && re.receipt.includes('已付 128 Token') && re.tag.includes('免费再进'), '同日重进未沿用参数 / 免费：' + JSON.stringify({ tokens: re.tokens, aff: re.aff, tag: re.tag }));
  // 5) Hub 总账单入口；HUD Token 余额 → 总账单；菜单 → 总账单
  await page.click('#room-leave'); await page.waitForTimeout(300);
  assert(await page.evaluate(() => !document.querySelector('#hub-overlay').classList.contains('hidden') && !!document.querySelector('[data-hub-action="ledger"]')), 'Hub 缺少总账单入口');
  await page.click('#hub-start'); await page.waitForSelector('#chapter-overlay:not(.hidden)', { timeout: 5000 });
  await page.click('#chapter-overlay'); await page.waitForTimeout(160);
  await page.click('#token-pill'); await page.waitForTimeout(220);
  assert(await page.evaluate(() => !document.querySelector('#modal-layer').classList.contains('hidden') && document.querySelector('.modal-title').textContent.includes('Token 总账单')), '点击 HUD Token 余额未打开总账单');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.click('[data-hud="menu"]'); await page.waitForTimeout(200);
  const menu = await page.evaluate(() => ({ items: [...document.querySelectorAll('[data-menu]')].map(b => b.dataset.menu), ledger: !!document.querySelector('[data-menu="ledger"]') }));
  assert(menu.ledger && menu.items.includes('ledger'), '菜单缺少 Token 总账单入口');
  await page.click('[data-menu="ledger"]'); await page.waitForTimeout(220);
  assert(await page.evaluate(() => document.querySelector('.modal-title').textContent.includes('Token 总账单')), '菜单无法打开总账单');
  await page.close();
  ok('上下文长度 × 推理强度：3×3 档位（省流 / 标准 / 满血 × 轻量 / 标准 / 极限）游戏内窗口与档位名、Token 价与好感加成、拜访设置面板、满血 + 极限（128 Token / 好感 +5 / 记忆回溯 / 深度回答 / 情绪切换）、总账单 vs 单模型账单 vs 价目表三分离与 HUD / 菜单入口');
}

/* ---------- 3.9 每日随机事件 · AI 圈头条（v3.6） ---------- */
{
  const EV_URL = FILE_URL + '?debug=1';
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'events');
  await page.goto(EV_URL, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(220);
  await page.click('[data-title="new"]'); await page.waitForTimeout(80);
  await page.fill('#name-input', '小航'); await page.click('#name-confirm'); await page.waitForTimeout(260);
  await passHall(page);

  const passGCev = async () => {
    await page.evaluate(() => { let g = 0; while (g++ < 100) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
    await page.waitForTimeout(140);
    await page.evaluate(() => { const s = document.querySelector('#gc-skip'); if (s) s.click(); });
    await page.waitForTimeout(240);
  };
  const devDay = async (id, tokens) => {
    const r = await page.evaluate(({ id, tokens }) => { const ok = HBGame.devDay(2, id); if (tokens != null) HBGame.getState().tokens = tokens; return ok; }, { id, tokens });
    assert(r === true, 'devDay 失败：' + id);
    await page.waitForTimeout(220);
  };
  const doorInfo = async (id) => await page.evaluate((id) => { const d = document.querySelector(`.door[data-room="${id}"]`); return { price: (d.querySelector('.door-price') || {}).textContent || '', ev: (d.querySelector('.door-ev') || {}).textContent || '' }; }, id);
  const setupInfo = async () => await page.evaluate(() => ({ open: !document.querySelector('#modal-layer').classList.contains('hidden'), title: (document.querySelector('.modal-title') || {}).textContent || '', confirm: (document.querySelector('#vs-confirm') || {}).textContent || '', ev: (document.querySelector('.vs-ev') || {}).textContent || '', preview: (document.querySelector('#vs-preview') || { textContent: '' }).textContent.replace(/\s+/g, ' ') }));

  /* 1) 数据层：12 条事件 / 4 头条 + 8 普通 / 每局必出 4 头条 + 抽 2 普通 / 文本与表情合法 / 价格修正表 */
  const data = await page.evaluate(() => {
    const E = HBEvents, S = HBStory.SPEAKERS;
    const all = E.all();
    const exprsOk = ['normal', 'smile', 'happy', 'blush', 'sad', 'tear', 'surprise', 'wink', 'think', 'pout', 'smirk', 'closed'];
    const plans = []; for (let s = 1; s <= 14; s++) plans.push(E.buildPlan(s * 7919));
    const modRow = (id, e, mid) => E.applyMod(HBTokenomics.visitPlan(mid, 'std', 'std'), E.modFor(e, mid, 2, {}), e);
    return {
      n: all.length, headline: E.HEADLINE.slice(), normal: E.NORMAL.slice(),
      bad: all.filter(e => !e.id || !e.no || !e.title || !e.jp || !e.tag || !e.tone || !e.icon || !e.headlineText || !e.source || !Array.isArray(e.effectText) || !e.effectText.length || !Array.isArray(e.gc) || e.gc.length < 6).map(e => e.id),
      gcBad: all.flatMap(e => e.gc.filter(m => m.who !== 'narr' && m.who !== 'gemini' && !S[m.who]).map(m => e.id + ':' + m.who)),
      gcExprBad: all.flatMap(e => e.gc.filter(m => m.expr && exprsOk.indexOf(m.expr) < 0).map(m => e.id + ':' + m.expr)),
      gcShort: all.filter(e => e.gc.filter(m => m.who !== 'narr').length < 4).map(e => e.id),
      plans,
      titles: all.map(e => e.title),
      gcText: Object.fromEntries(all.map(e => [e.id, e.gc.map(m => m.text + ' ' + (m.meta || '')).join('|')])),
      mods: Object.fromEntries(all.map(e => [e.id, {
        claude: modRow(e.id, e, 'claude'), deepseek: modRow(e.id, e, 'deepseek'), chatgpt: modRow(e.id, e, 'chatgpt'),
        qwen: modRow(e.id, e, 'qwen'), kimi: modRow(e.id, e, 'kimi'), doubao: modRow(e.id, e, 'doubao'), grok: modRow(e.id, e, 'grok')
      }])),
      appealMods: { ok: E.modFor(E.EVENTS.claude_ban, 'claude', 2, { ev_2_appeal: 'ok' }), half: E.modFor(E.EVENTS.claude_ban, 'claude', 2, { ev_2_appeal: 'half' }), fail: E.modFor(E.EVENTS.claude_ban, 'claude', 2, { ev_2_appeal: 'fail' }) },
      juiceMod: E.modFor(E.EVENTS.gpt_dumb, 'chatgpt', 2, { ev_2_juice: true }),
      swap: E.EVENTS.claude_swap.swap.choices,
      signMul: E.EVENTS.free_day.signMul,
      swapChatLines: E.EVENTS.claude_swap.swap.chatLines.length, swapEvidence: E.EVENTS.claude_swap.swap.evidence.length
    };
  });
  assert(data.n === 12 && data.headline.join(',') === 'deepseek_down,claude_ban,gpt_dumb,claude_swap' && data.normal.length === 8, '事件池应为 12 条（4 头条 + 8 普通）：' + JSON.stringify({ n: data.n, h: data.headline, nn: data.normal.length }));
  assert(data.bad.length === 0, '事件字段不完整：' + data.bad.join(','));
  assert(data.gcBad.length === 0 && data.gcExprBad.length === 0 && data.gcShort.length === 0, '事件群聊消息角色 / 表情 / 条数不合法：' + JSON.stringify({ gcBad: data.gcBad, gcExprBad: data.gcExprBad, gcShort: data.gcShort }));
  for (const p of data.plans) {
    assert(p.length === 8 && p[0] === null && p[1] === null, '事件计划应为长度 8 且第 1 日无事件：' + JSON.stringify(p));
    const days = p.slice(2);
    assert(days.every(x => !!x), '第 2–7 日每天都应有事件：' + JSON.stringify(p));
    const heads = days.filter(x => data.headline.indexOf(x) >= 0), norms = days.filter(x => data.normal.indexOf(x) >= 0);
    assert(heads.length === 4 && new Set(heads).size === 4 && norms.length === 2 && new Set(norms).size === 2, '每局应必出 4 头条 + 抽 2 条不重复普通事件：' + JSON.stringify(p));
  }
  assert(new Set(data.plans.map(p => p.slice(2).join(','))).size >= 8, '事件日期顺序应随种子随机变化');
  for (const t of ['大肥鱼崩了', '克劳德封号了', 'GPT 降低智商了', '你聊的克劳德是大肥鱼假扮的', '豆包画 13 个鸡蛋翻车', '千问请全楼喝奶茶', 'Kimi 被 200 万字 PDF 压垮了', 'Grok 对线太狠被禁言 24 小时', '10 个 AI 做小学题全军覆没', '今晚全楼 API 错峰七五折', 'AI 开始偷懒了', '各家大厂集体撒免费额度']) assert(data.titles.includes(t), '缺少事件标题：' + t);
  const g = data.gcText;
  for (const [id, kw] of [['deepseek_down', '服务器繁忙'], ['deepseek_down', 'DeepSleep'], ['claude_ban', 'I use it for coding'], ['claude_ban', 'Asia/Shanghai'], ['gpt_dumb', '果汁值'], ['gpt_dumb', 'mini'], ['claude_swap', '套壳'], ['claude_swap', '白饭'], ['doubao_eggs', '13 个鸡蛋'], ['doubao_eggs', '第 11 个'], ['qwen_milktea', '奶茶'], ['kimi_down', '文件还没读完'], ['grok_trend', '禁言'], ['apple_quiz', '3 个苹果'], ['offpeak_deal', '错峰'], ['ai_lazy', '偷懒'], ['free_day', '免费额度']]) assert(g[id].includes(kw), `事件 ${id} 群聊缺少现实梗：${kw}`);
  const M = data.mods;
  assert(M.deepseek_down.deepseek.cost === 16 && M.deepseek_down.deepseek.bonus === 3 && M.deepseek_down.claude.cost === 58 && M.deepseek_down.claude.bonus === 3, '大肥鱼崩了：DeepSeek 16/3、其他 58/3 不符');
  assert(M.claude_ban.claude.cost === 66 && M.claude_ban.claude.bonus === 2 && data.appealMods.ok.costAdd === 0 && data.appealMods.ok.bonusAdd === 1 && data.appealMods.half.costAdd === 4 && data.appealMods.half.bonusAdd === 1 && data.appealMods.fail.costAdd === 8 && data.appealMods.fail.bonusAdd === 0, '克劳德封号了：未处理 +8 / 一句流 / 法律流 修正不符');
  assert(M.gpt_dumb.chatgpt.cost === 40 && M.gpt_dumb.chatgpt.bonus === 1 && data.juiceMod.costAdd === 0 && data.juiceMod.bonusAdd === 0 && data.juiceMod.note === '', 'GPT 降低智商了：40/1 或 Juice 恢复修正不符');
  assert(M.claude_swap.claude.cost === 58 && M.claude_swap.claude.bonus === 2 && M.claude_swap.claude.evNote.includes('套壳疑云') && data.swap.caught.aff.deepseek === 3 && data.swap.played.aff.deepseek === 2 && data.swap.played.aff.claude === 1 && data.swapChatLines === 3 && data.swapEvidence === 3, '套壳事件：价格 / 反转选项不符');
  assert(M.doubao_eggs.doubao.cost === 16 && M.doubao_eggs.doubao.bonus === 3 && M.qwen_milktea.qwen.cost === 16 && M.qwen_milktea.qwen.bonus === 3 && M.kimi_down.kimi.cost === 28 && M.kimi_down.kimi.bonus === 2 && M.grok_trend.grok.cost === 46 && M.grok_trend.grok.bonus === 4, '普通事件（豆包 / 千问 / Kimi / Grok）修正不符');
  assert(M.offpeak_deal.claude.cost === 44 && M.offpeak_deal.claude.bonus === 2 && M.ai_lazy.claude.cost === 49 && M.ai_lazy.claude.bonus === 1 && M.apple_quiz.claude.cost === 58 && M.free_day.claude.cost === 58 && data.signMul === 2, '普通事件（错峰 / 偷懒 / 抢答 / 免费日）修正不符');

  /* 2) 第 1 日：无事件 */
  const d1gc = await page.evaluate(() => ({ open: !document.querySelector('#groupchat-overlay').classList.contains('hidden'), badge: !!document.querySelector('.gc-ev') }));
  await passGCev();
  const d1 = await page.evaluate(() => ({ ev: HBGame.getEvent(), plan: HBGame.getEventPlan(), hubEvent: !!document.querySelector('.hub-event'), hubOpen: !document.querySelector('#hub-overlay').classList.contains('hidden') }));
  assert(d1gc.open && !d1gc.badge, '第 1 日群聊不应有事件徽章');
  assert(d1.ev === null && d1.plan.length === 8 && d1.plan[1] === null && d1.plan.slice(2).filter(Boolean).length === 6, '第 1 日不应有事件：' + JSON.stringify(d1.plan));
  assert(d1.hubOpen && !d1.hubEvent, '第 1 日 Hub 不应出现事件条');

  /* 3) 头条 1：大肥鱼崩了（群聊注入 → 卡片事件价 → 拜访设置 → 房间剧情 → 账单） */
  await devDay('deepseek_down', 200);
  const s1gc = await page.evaluate(() => ({ open: !document.querySelector('#groupchat-overlay').classList.contains('hidden'), badge: (document.querySelector('.gc-ev') || {}).textContent || '', total: (document.querySelector('.gc-foot-hint') || {}).textContent || '' }));
  assert(s1gc.open && s1gc.badge.includes('大肥鱼崩了') && /\/ 19$/.test(s1gc.total.trim()), '大肥鱼崩了：群聊未注入事件徽章 / 消息（应为 18 条事件与开场 + 1 条主控收尾发言 = 19 条）：' + JSON.stringify(s1gc));
  await page.click('#gc-next'); await page.waitForTimeout(160);
  const s1stage = await page.evaluate(() => { const st = document.querySelector('.gc-stage'); return { who: st.dataset.stageWho, expr: st.dataset.stageExpr, mood: document.querySelector('.gc-mood').textContent, line: document.querySelector('.gc-stage-line').textContent }; });
  assert(s1stage.who === 'deepseek' && s1stage.expr === 'closed' && s1stage.mood.includes('无语') && s1stage.line.includes('服务器繁忙'), '大肥鱼崩了：群聊立绘未切到 DeepSeek 的宕机情绪：' + JSON.stringify(s1stage));
  await page.evaluate(() => { let g = 0; while (g++ < 100) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(200);
  const s1pick = await page.evaluate(() => { const c = document.querySelector('.gc-visit-card[data-visit="deepseek"]'), cl = document.querySelector('.gc-visit-card[data-visit="claude"]'); return { cost: c.querySelector('.gc-visit-cost').textContent, ev: (c.querySelector('.gc-visit-ev') || {}).textContent || '', clCost: cl.querySelector('.gc-visit-cost').textContent, clEv: (cl.querySelector('.gc-visit-ev') || {}).textContent || '' }; });
  assert(s1pick.cost.includes('16') && s1pick.cost.includes('今日') && s1pick.ev.includes('+6T') && s1pick.ev.includes('+1♥') && s1pick.clCost.includes('58') && s1pick.clEv.includes('+1♥'), '大肥鱼崩了：拜访选择卡未显示事件价 / 事件加成：' + JSON.stringify(s1pick));
  await page.evaluate(() => { HBGame.getState().tokens = 200; });
  await page.click('#gc-picker .gc-visit-card[data-visit="deepseek"]'); await page.waitForTimeout(700);
  const s1setup = await setupInfo();
  assert(s1setup.open && s1setup.title.includes('拜访设置 · DeepSeek') && s1setup.ev.includes('备用节点 +6 Token') && s1setup.confirm.includes('付 16 Token') && s1setup.preview.includes('好感+3') && s1setup.preview.includes('事件 +1'), '大肥鱼崩了：拜访设置未体现事件：' + JSON.stringify(s1setup));
  const b1 = await page.evaluate(() => ({ tokens: HBGame.getState().tokens, aff: HBGame.getState().aff.deepseek }));
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  const s1room = await page.evaluate(() => { const st = HBGame.getState(), le = st.ledger[st.ledger.length - 1]; return { open: !document.querySelector('#room-overlay').classList.contains('hidden'), tokens: st.tokens, aff: st.aff.deepseek, cfg: st.flags['visit_cfg_2'], text: document.querySelector('#room-text').textContent, expr: document.querySelector('.room-sprite .sprite-art').dataset.expr, receipt: document.querySelector('.room-receipt').textContent.replace(/\s+/g, ' '), le }; });
  assert(s1room.open && b1.tokens - s1room.tokens === 16 && s1room.aff - b1.aff === 3, '大肥鱼崩了：扣费 / 好感不符：' + JSON.stringify({ d: b1.tokens - s1room.tokens, a: s1room.aff - b1.aff }));
  assert(s1room.cfg.cost === 16 && s1room.cfg.bonus === 3 && s1room.cfg.evId === 'deepseek_down' && s1room.cfg.evNote.includes('备用节点'), '大肥鱼崩了：事件参数未写入存档：' + JSON.stringify(s1room.cfg));
  assert(s1room.expr === 'closed' && s1room.text.includes('服务器繁忙') && s1room.text.includes('备用节点') && s1room.receipt.includes('已付 16 Token') && s1room.receipt.includes('好感 +3') && s1room.receipt.includes('今日事件 · 大肥鱼崩了') && s1room.receipt.includes('雪中送炭'), '大肥鱼崩了：房间剧情 / 情绪 / 账单条不符');
  assert(s1room.le.kind === 'visit' && s1room.le.tokens === 16 && s1room.le.bonus === 3 && s1room.le.evId === 'deepseek_down' && s1room.le.evNote.includes('备用节点'), '大肥鱼崩了：总账单未记录事件调整：' + JSON.stringify(s1room.le));
  await page.click('#room-leave'); await page.waitForTimeout(300);
  const s1hub = await page.evaluate(() => ({ open: !document.querySelector('#hub-overlay').classList.contains('hidden'), evId: (document.querySelector('.hub-event') || { dataset: {} }).dataset.evId, title: (document.querySelector('.he-kicker b') || {}).textContent || '' }));
  assert(s1hub.open && s1hub.evId === 'deepseek_down' && s1hub.title === '大肥鱼崩了', '大肥鱼崩了：Hub 头条条未保留：' + JSON.stringify(s1hub));

  /* 4) 头条 2：克劳德封号了（申诉小作文：一句流 ok / 玄学流 fail） */
  await devDay('claude_ban', 200);
  await passGCev();
  const s2hub = await page.evaluate(() => ({ evId: (document.querySelector('.hub-event') || { dataset: {} }).dataset.evId, title: (document.querySelector('.he-kicker b') || {}).textContent || '', btn: (document.querySelector('[data-ev-act="appeal"]') || {}).textContent || '' }));
  assert(s2hub.evId === 'claude_ban' && s2hub.title === '克劳德封号了' && s2hub.btn.includes('申诉小作文'), '克劳德封号了：Hub 头条条 / 申诉按钮缺失：' + JSON.stringify(s2hub));
  await page.click('[data-ev-act="appeal"]'); await page.waitForTimeout(240);
  const s2modal = await page.evaluate(() => ({ open: !document.querySelector('#modal-layer').classList.contains('hidden'), title: document.querySelector('.modal-title').textContent, opts: [...document.querySelectorAll('.ap-opt')].map(b => b.dataset.ap), text: document.querySelector('#modal-content').textContent }));
  assert(s2modal.open && s2modal.title.includes('帮她写申诉小作文') && s2modal.opts.join(',') === 'ok,half,fail' && s2modal.text.includes('I use it for coding.') && s2modal.text.includes('洛杉矶'), '克劳德封号了：申诉弹窗不符：' + JSON.stringify(s2modal));
  await page.click('[data-ap="ok"]'); await page.waitForTimeout(420);
  const s2after = await page.evaluate(() => ({ res: (document.querySelector('.he-result') || {}).textContent || '', cls: (document.querySelector('.he-result') || {}).className || '', flag: HBGame.getState().flags['ev_2_appeal'], hubOpen: !document.querySelector('#hub-overlay').classList.contains('hidden'), modalHidden: document.querySelector('#modal-layer').classList.contains('hidden') }));
  assert(s2after.flag === 'ok' && s2after.res.includes('申诉秒过') && s2after.cls.includes('ok') && s2after.hubOpen && s2after.modalHidden, '克劳德封号了：一句流申诉结果不符：' + JSON.stringify(s2after));
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s2door = await doorInfo('claude');
  assert(s2door.price.includes('58') && s2door.price.includes('今日') && s2door.ev.includes('+1♥'), '克劳德封号了：一句流后门牌价 / 事件标记不符：' + JSON.stringify(s2door));
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  const s2setup = await setupInfo();
  assert(s2setup.confirm.includes('付 58 Token') && s2setup.ev.includes('申诉秒过') && s2setup.preview.includes('好感+3') && s2setup.preview.includes('事件 +1'), '克劳德封号了：一句流后拜访设置不符：' + JSON.stringify(s2setup));
  const b2 = await page.evaluate(() => ({ tokens: HBGame.getState().tokens, aff: HBGame.getState().aff.claude }));
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  const s2room = await page.evaluate(() => { const st = HBGame.getState(); return { open: !document.querySelector('#room-overlay').classList.contains('hidden'), tokens: st.tokens, aff: st.aff.claude, text: document.querySelector('#room-text').textContent, expr: document.querySelector('.room-sprite .sprite-art').dataset.expr, receipt: document.querySelector('.room-receipt').textContent.replace(/\s+/g, ' ') }; });
  assert(s2room.open && b2.tokens - s2room.tokens === 58 && s2room.aff - b2.aff === 3 && s2room.expr === 'blush' && s2room.text.includes('账号恢复了') && s2room.text.includes('I use it for coding') && s2room.receipt.includes('申诉秒过'), '克劳德封号了：一句流房间剧情 / 扣费 / 情绪不符：' + JSON.stringify(s2room));
  await page.click('#room-leave'); await page.waitForTimeout(300);
  // 玄学流 → 被退回 → +8
  await devDay('claude_ban', 200);
  await passGCev();
  await page.click('[data-ev-act="appeal"]'); await page.waitForTimeout(200);
  await page.click('[data-ap="fail"]'); await page.waitForTimeout(360);
  const s2fail = await page.evaluate(() => ({ res: (document.querySelector('.he-result') || {}).textContent || '', flag: HBGame.getState().flags['ev_2_appeal'] }));
  assert(s2fail.flag === 'fail' && s2fail.res.includes('退回') && s2fail.res.includes('+8'), '克劳德封号了：玄学流结果不符：' + JSON.stringify(s2fail));
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s2door2 = await doorInfo('claude');
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  const s2setup2 = await setupInfo();
  assert(s2door2.price.includes('66') && s2door2.ev.includes('+8T') && s2setup2.confirm.includes('付 66 Token') && s2setup2.preview.includes('好感+2') && s2setup2.ev.includes('加急'), '克劳德封号了：玄学流后应 +8 Token：' + JSON.stringify({ s2door2, s2setup2 }));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(200);
  await page.click('#corridor-back'); await page.waitForTimeout(250);

  /* 5) 头条 3：GPT 降低智商了（降智版房间 → 灌 Juice 恢复） */
  await devDay('gpt_dumb', 200);
  await passGCev();
  const s3hub = await page.evaluate(() => ({ title: (document.querySelector('.he-kicker b') || {}).textContent || '', juice: (document.querySelector('[data-ev-act="juice"]') || {}).textContent || '' }));
  assert(s3hub.title === 'GPT 降低智商了' && s3hub.juice.includes('Juice') && s3hub.juice.includes('6 Token'), 'GPT 降低智商了：Hub 头条条 / Juice 按钮缺失：' + JSON.stringify(s3hub));
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s3door = await doorInfo('chatgpt');
  assert(s3door.price.includes('40') && s3door.ev.includes('-12T') && s3door.ev.includes('-1♥'), 'GPT 降低智商了：ChatGPT 门牌应 40 / -12T -1♥：' + JSON.stringify(s3door));
  await page.click('.door[data-room="chatgpt"]'); await page.waitForTimeout(700);
  const s3setup = await setupInfo();
  assert(s3setup.confirm.includes('付 40 Token') && s3setup.ev.includes('降智补偿') && s3setup.preview.includes('好感+1') && s3setup.preview.includes('事件 -1'), 'GPT 降低智商了：降智价拜访设置不符：' + JSON.stringify(s3setup));
  const b3 = await page.evaluate(() => ({ tokens: HBGame.getState().tokens, aff: HBGame.getState().aff.chatgpt }));
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  const s3room = await page.evaluate(() => { const st = HBGame.getState(); return { open: !document.querySelector('#room-overlay').classList.contains('hidden'), tokens: st.tokens, aff: st.aff.chatgpt, text: document.querySelector('#room-text').textContent, expr: document.querySelector('.room-sprite .sprite-art').dataset.expr, receipt: document.querySelector('.room-receipt').textContent.replace(/\s+/g, ' ') }; });
  assert(s3room.open && b3.tokens - s3room.tokens === 40 && s3room.aff - b3.aff === 1 && s3room.expr === 'closed' && s3room.text.includes('1. 你的气色不错') && s3room.receipt.includes('降智补偿 -12 Token'), 'GPT 降低智商了：降智房间 / 扣费 / 好感不符：' + JSON.stringify(s3room));
  await page.click('#room-leave'); await page.waitForTimeout(300);
  // 灌 Juice
  await devDay('gpt_dumb', 200);
  await passGCev();
  await page.click('[data-ev-act="juice"]'); await page.waitForTimeout(400);
  const s3juice = await page.evaluate(() => { const st = HBGame.getState(), le = st.ledger[st.ledger.length - 1]; return { res: (document.querySelector('.he-result') || {}).textContent || '', tokens: st.tokens, flag: st.flags['ev_2_juice'], le, btn: !!document.querySelector('[data-ev-act="juice"]') }; });
  assert(s3juice.flag === true && s3juice.tokens === 194 && s3juice.res.includes('已恢复') && !s3juice.btn, 'GPT 降低智商了：灌 Juice 后状态不符：' + JSON.stringify(s3juice));
  assert(s3juice.le.kind === 'event' && s3juice.le.tokens === 6 && s3juice.le.name.includes('Juice') && s3juice.le.note.includes('果汁值 +48'), 'GPT 降低智商了：Juice 支出未写入总账单：' + JSON.stringify(s3juice.le));
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s3door2 = await doorInfo('chatgpt');
  assert(s3door2.price.includes('52') && !s3door2.ev, 'GPT 降低智商了：灌 Juice 后门牌应恢复 52：' + JSON.stringify(s3door2));
  await page.click('.door[data-room="chatgpt"]'); await page.waitForTimeout(700);
  const s3setup2 = await setupInfo();
  assert(s3setup2.confirm.includes('付 52 Token') && !s3setup2.ev && s3setup2.preview.includes('好感+2'), 'GPT 降低智商了：灌 Juice 后拜访设置应恢复正常：' + JSON.stringify(s3setup2));
  const b3b = await page.evaluate(() => ({ tokens: HBGame.getState().tokens, aff: HBGame.getState().aff.chatgpt }));
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  const s3room2 = await page.evaluate(() => { const st = HBGame.getState(); return { open: !document.querySelector('#room-overlay').classList.contains('hidden'), tokens: st.tokens, aff: st.aff.chatgpt, text: document.querySelector('#room-text').textContent, expr: document.querySelector('.room-sprite .sprite-art').dataset.expr, receipt: document.querySelector('.room-receipt').textContent.replace(/\s+/g, ' ') }; });
  assert(s3room2.open && b3b.tokens - s3room2.tokens === 52 && s3room2.aff - b3b.aff === 2 && s3room2.expr === 'smile' && s3room2.text.includes('前辈恢复正常了') && s3room2.receipt.includes('果汁值 +48'), 'GPT 降低智商了：恢复后房间 / 扣费 / 好感不符：' + JSON.stringify(s3room2));
  await page.click('#room-leave'); await page.waitForTimeout(300);

  /* 6) 头条 4：你聊的克劳德是大肥鱼假扮的（套壳反转：拆穿 / 配合演出） */
  await devDay('claude_swap', 200);
  const s4gc = await page.evaluate(() => ({ badge: (document.querySelector('.gc-ev') || {}).textContent || '', text: document.querySelector('#gc-msgs').textContent }));
  await page.evaluate(() => { let g = 0; while (g++ < 100) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(200);
  const s4pick = await page.evaluate(() => { const c = document.querySelector('.gc-visit-card[data-visit="claude"]'); return { cost: c.querySelector('.gc-visit-cost').textContent, ev: (c.querySelector('.gc-visit-ev') || {}).textContent || '' }; });
  assert(s4gc.badge.includes('大肥鱼') && s4gc.text.includes('套壳') && s4pick.cost.includes('58') && s4pick.ev.includes('套壳疑云'), '套壳事件：群聊 / 拜访卡未提示套壳：' + JSON.stringify({ badge: s4gc.badge, pick: s4pick }));
  await page.evaluate(() => document.querySelector('#gc-skip').click()); await page.waitForTimeout(240);
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s4door = await doorInfo('claude');
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  const s4setup = await setupInfo();
  assert(s4door.ev.includes('套壳疑云') && s4setup.confirm.includes('付 58 Token') && s4setup.ev.includes('套壳疑云'), '套壳事件：门牌 / 拜访设置未提示套壳：' + JSON.stringify({ s4door, s4setup }));
  const b4 = await page.evaluate(() => ({ tokens: HBGame.getState().tokens, affC: HBGame.getState().aff.claude, affD: HBGame.getState().aff.deepseek }));
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  const s4chat = await page.evaluate(() => ({ open: !document.querySelector('#room-overlay').classList.contains('hidden'), title: document.querySelector('.room-title').textContent, sprite: document.querySelector('.room-sprite .sprite-art').dataset.char, text: document.querySelector('#room-text').textContent, evidence: document.querySelectorAll('.swap-evidence li').length, verify: !!document.querySelector('#swap-verify'), box: (document.querySelector('.swap-box') || {}).textContent || '' }));
  assert(s4chat.open && s4chat.title.includes('书房') && s4chat.sprite === 'claude' && s4chat.text.includes('代班') && s4chat.evidence === 3 && s4chat.verify && s4chat.box.includes('套壳警报'), '套壳事件：进门未先进入套壳聊天阶段：' + JSON.stringify(s4chat));
  await page.click('#room-chat'); await page.waitForTimeout(160);
  const s4chat2 = await page.evaluate(() => document.querySelector('#room-text').textContent);
  assert(s4chat2.includes('已深度思考'), '套壳事件：再听一句应露出「已深度思考」马脚：' + s4chat2);
  await page.click('#swap-verify'); await page.waitForTimeout(450);
  const s4rev = await page.evaluate(() => ({ title: document.querySelector('.room-title').textContent, kicker: document.querySelector('.room-kicker').textContent, sprite: document.querySelector('.room-sprite .sprite-art').dataset.char, expr: document.querySelector('.room-sprite .sprite-art').dataset.expr, text: document.querySelector('#room-text').textContent, catchTxt: (document.querySelector('#swap-catch') || {}).textContent || '', playTxt: (document.querySelector('#swap-play') || {}).textContent || '', box: (document.querySelector('.swap-box') || {}).textContent || '' }));
  assert(s4rev.sprite === 'deepseek' && s4rev.expr === 'closed' && s4rev.title.includes('代班中') && s4rev.kicker.includes('鲸鱼窝') && s4rev.text.includes('我是大肥鱼') && s4rev.catchTxt.includes('拆穿') && s4rev.playTxt.includes('配合演出') && s4rev.box.includes('FlashProve'), '套壳事件：FlashProve 验身后未揭晓大肥鱼：' + JSON.stringify(s4rev));
  const mid4 = await page.evaluate(() => ({ affC: HBGame.getState().aff.claude, affD: HBGame.getState().aff.deepseek }));
  assert(mid4.affC - b4.affC === 2 && mid4.affD === b4.affD, '套壳事件：揭晓前应只结算 Claude 的 +2：' + JSON.stringify(mid4));
  await page.click('#swap-catch'); await page.waitForTimeout(480);
  const s4done = await page.evaluate(() => { const st = HBGame.getState(), le = st.ledger[st.ledger.length - 1]; return { affC: st.aff.claude, affD: st.aff.deepseek, text: document.querySelector('#room-text').textContent, le, cfg: st.flags['visit_cfg_2'], done: !!document.querySelector('.swap-box.done'), catchBtn: !!document.querySelector('#swap-catch') }; });
  assert(s4done.affD - b4.affD === 3 && s4done.affC - b4.affC === 2 && s4done.text.includes('算你眼睛尖') && s4done.done && !s4done.catchBtn, '套壳事件：拆穿后好感 / 台词不符：' + JSON.stringify({ dD: s4done.affD - b4.affD, dC: s4done.affC - b4.affC, text: s4done.text.slice(0, 20) }));
  assert(s4done.le.swap === 'caught' && s4done.le.evNote.includes('大肥鱼 +3') && s4done.le.tokens === 58 && s4done.le.bonus === 2 && s4done.cfg.evNote.includes('套壳反转'), '套壳事件：总账单 / 参数未写入反转结果：' + JSON.stringify({ le: s4done.le, cfg: s4done.cfg }));
  await page.click('#room-chat'); await page.waitForTimeout(160);
  const s4chat3 = await page.evaluate(() => document.querySelector('#room-text').textContent);
  assert(s4chat3 !== s4done.text && s4chat3.length > 6, '套壳事件：反转后「再聊一句」未切换到大肥鱼台词');
  await page.click('#room-bill'); await page.waitForTimeout(240);
  const s4bill = await page.evaluate(() => ({ title: document.querySelector('.modal-title').textContent, now: document.querySelector('.mb-now').textContent.replace(/\s+/g, ' '), ev: (document.querySelector('.mb-ev') || {}).textContent || '' }));
  assert(s4bill.title.includes('Claude · 单模型 Token 账单') && s4bill.now.includes('套壳反转') && s4bill.ev.includes('套壳反转') && !s4bill.ev.includes('套壳疑云'), '套壳事件：单模型账单未反映反转结果：' + JSON.stringify(s4bill));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(240);
  await page.click('#room-back'); await page.waitForTimeout(330);
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(1750);
  const s4re = await page.evaluate(() => ({ open: !document.querySelector('#room-overlay').classList.contains('hidden'), title: document.querySelector('.room-title').textContent, sprite: document.querySelector('.room-sprite .sprite-art').dataset.char, text: document.querySelector('#room-text').textContent, catchBtn: !!document.querySelector('#swap-catch'), tag: (document.querySelector('.room-tag') || {}).textContent || '', tokens: HBGame.getState().tokens }));
  assert(s4re.open && s4re.title.includes('代班中') && s4re.sprite === 'deepseek' && s4re.text.includes('算你眼睛尖') && !s4re.catchBtn && s4re.tag.includes('免费再进') && s4re.tokens === b4.tokens - 58, '套壳事件：同日重进未保留反转结果 / 免费：' + JSON.stringify(s4re));
  await page.click('#room-leave'); await page.waitForTimeout(300);
  // 配合演出：大肥鱼 +2 · Claude +1
  await devDay('claude_swap', 200);
  await passGCev();
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  const b4b = await page.evaluate(() => ({ affC: HBGame.getState().aff.claude, affD: HBGame.getState().aff.deepseek }));
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  await page.click('#swap-verify'); await page.waitForTimeout(420);
  await page.click('#swap-play'); await page.waitForTimeout(480);
  const s4play = await page.evaluate(() => { const st = HBGame.getState(), le = st.ledger[st.ledger.length - 1]; return { affC: st.aff.claude, affD: st.aff.deepseek, text: document.querySelector('#room-text').textContent, swap: le.swap, evNote: le.evNote }; });
  assert(s4play.affD - b4b.affD === 2 && s4play.affC - b4b.affC === 3 && s4play.text.includes('格外下饭') && s4play.swap === 'played' && s4play.evNote.includes('配合演出'), '套壳事件：配合演出后好感 / 结果不符：' + JSON.stringify({ dD: s4play.affD - b4b.affD, dC: s4play.affC - b4b.affC, swap: s4play.swap }));
  await page.click('#room-leave'); await page.waitForTimeout(300);

  /* 7) 8 条普通事件：错峰 / 偷懒 / 千问奶茶 / Kimi / 豆包鸡蛋 / Grok 禁言 / 苹果题 / 免费日 */
  await devDay('offpeak_deal', 200); await passGCev();
  const s5hub = await page.evaluate(() => ({ id: document.querySelector('.hub-event').dataset.evId, title: document.querySelector('.he-kicker b').textContent, side: document.querySelector('.he-side').textContent }));
  assert(s5hub.id === 'offpeak_deal' && s5hub.title === '今晚全楼 API 错峰七五折' && s5hub.side.includes('今日生效'), '错峰七五折：Hub 头条条不符：' + JSON.stringify(s5hub));
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s5doors = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.door')].map(d => [d.dataset.room, d.querySelector('.door-price').textContent + '|' + ((d.querySelector('.door-ev') || {}).textContent || '')])));
  assert(['claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok'].every(k => s5doors[k].includes('今日') && s5doors[k].includes('×0.75')) && s5doors.claude.includes('44') && s5doors.deepseek.includes('8'), '错峰七五折：七扇门应 -25%：' + JSON.stringify(s5doors));
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  const s5setup = await setupInfo();
  assert(s5setup.confirm.includes('付 44 Token') && s5setup.ev.includes('错峰优惠 -25%') && s5setup.preview.includes('好感+2'), '错峰七五折：Claude 标准价应为 44：' + JSON.stringify(s5setup));
  await page.click('[data-vs-ctx="max"]'); await page.waitForTimeout(110); await page.click('[data-vs-eff="max"]'); await page.waitForTimeout(110);
  const s5max = await setupInfo();
  assert(s5max.confirm.includes('付 96 Token') && s5max.preview.includes('好感+5'), '错峰七五折：满血 + 极限应为 96 / +5：' + JSON.stringify(s5max));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(180); await page.click('#corridor-back'); await page.waitForTimeout(220);

  await devDay('ai_lazy', 200); await passGCev();
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s6door = await doorInfo('claude');
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  const s6setup = await setupInfo();
  assert(s6door.price.includes('49') && s6door.ev.includes('×0.85') && s6door.ev.includes('-1♥') && s6setup.confirm.includes('付 49 Token') && s6setup.preview.includes('好感+1') && s6setup.preview.includes('事件 -1'), 'AI 开始偷懒了：应为 49 Token / 好感 +1：' + JSON.stringify({ s6door, s6setup }));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(180); await page.click('#corridor-back'); await page.waitForTimeout(220);

  await devDay('qwen_milktea', 200); await passGCev();
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s7door = await doorInfo('qwen');
  await page.click('.door[data-room="qwen"]'); await page.waitForTimeout(700);
  const s7setup = await setupInfo();
  assert(s7door.price.includes('16') && s7door.ev.includes('-6T') && s7door.ev.includes('+1♥') && s7setup.confirm.includes('付 16 Token') && s7setup.preview.includes('好感+3'), '千问请奶茶：应为 16 Token / 好感 +3：' + JSON.stringify({ s7door, s7setup }));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(180); await page.click('#corridor-back'); await page.waitForTimeout(220);

  await devDay('kimi_down', 200); await passGCev();
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s8door = await doorInfo('kimi');
  await page.click('.door[data-room="kimi"]'); await page.waitForTimeout(700);
  const s8setup = await setupInfo();
  assert(s8door.price.includes('28') && s8door.ev.includes('-8T') && s8setup.confirm.includes('付 28 Token') && s8setup.preview.includes('好感+2') && !s8setup.preview.includes('事件 +'), 'Kimi 过载：应为 28 Token / 好感 +2：' + JSON.stringify({ s8door, s8setup }));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(180); await page.click('#corridor-back'); await page.waitForTimeout(220);

  await devDay('doubao_eggs', 200); await passGCev();
  const b9 = await page.evaluate(() => HBGame.getState().aff.doubao);
  await page.click('[data-ev-act="eggs"]'); await page.waitForTimeout(260);
  const s9 = await page.evaluate(() => ({ aff: HBGame.getState().aff.doubao, res: (document.querySelector('.he-result') || {}).textContent || '', flag: HBGame.getState().flags['ev_2_eggs'] }));
  assert(s9.flag === true && s9.aff - b9 === 1 && s9.res.includes('13 个') && s9.res.includes('+1'), '豆包画 13 个鸡蛋：Hub 数鸡蛋交互不符：' + JSON.stringify(s9));
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s9door = await doorInfo('doubao');
  await page.click('.door[data-room="doubao"]'); await page.waitForTimeout(700);
  const s9setup = await setupInfo();
  assert(s9door.price.includes('16') && s9door.ev.includes('+1♥') && s9setup.preview.includes('好感+3'), '豆包画 13 个鸡蛋：豆包门应 +1 好感：' + JSON.stringify({ s9door, s9setup }));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(180); await page.click('#corridor-back'); await page.waitForTimeout(220);

  await devDay('grok_trend', 200); await passGCev();
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(330);
  const s10door = await doorInfo('grok');
  await page.click('.door[data-room="grok"]'); await page.waitForTimeout(700);
  const s10setup = await setupInfo();
  assert(s10door.price.includes('46') && s10door.ev.includes('+2♥') && s10setup.preview.includes('好感+4'), 'Grok 被禁言：Grok 门应 +2 好感：' + JSON.stringify({ s10door, s10setup }));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(180); await page.click('#corridor-back'); await page.waitForTimeout(220);

  await devDay('apple_quiz', 100); await passGCev();
  const s11 = await page.evaluate(() => ({ q: document.querySelectorAll('.he-quiz button').length, tokens: HBGame.getState().tokens, text: document.querySelector('.hub-event').textContent }));
  assert(s11.q === 3 && s11.text.includes('3 个苹果') && s11.text.includes('答对 +4 Token'), '10 个 AI 小学题：Hub 抢答按钮 / 说明缺失：' + JSON.stringify({ q: s11.q }));
  await page.click('[data-ev-act="quiz"][data-ev-val="2"]'); await page.waitForTimeout(240);
  const s11w = await page.evaluate(() => ({ res: (document.querySelector('.he-result') || {}).textContent || '', flag: HBGame.getState().flags['ev_2_quiz'], tokens: HBGame.getState().tokens }));
  assert(s11w.flag === 'wrong' && s11w.tokens === 100 && s11w.res.includes('被带偏') && s11w.res.includes('3 个'), '10 个 AI 小学题：答错应无奖励：' + JSON.stringify(s11w));
  await devDay('apple_quiz', 100); await passGCev();
  await page.click('[data-ev-act="quiz"][data-ev-val="3"]'); await page.waitForTimeout(260);
  const s11r = await page.evaluate(() => ({ res: (document.querySelector('.he-result') || {}).textContent || '', flag: HBGame.getState().flags['ev_2_quiz'], tokens: HBGame.getState().tokens }));
  assert(s11r.flag === 'right' && s11r.tokens === 104 && s11r.res.includes('答对了') && s11r.res.includes('+4 Token'), '10 个 AI 小学题：答对「3 个」应 +4 Token：' + JSON.stringify(s11r));

  await devDay('free_day', 100); await passGCev();
  await page.click('[data-hub-action="sign"]'); await page.waitForTimeout(220);
  const s12m = await page.evaluate(() => ({ btn: document.querySelector('#sign-claim').textContent, note: document.querySelector('#modal-content .modal-note').textContent }));
  assert(s12m.btn.includes('+60 Token') && s12m.btn.includes('×2') && s12m.note.includes('免费额度大放送') && s12m.note.includes('×2'), '免费额度大放送：签到弹窗未显示 ×2：' + JSON.stringify(s12m));
  await page.click('#sign-claim'); await page.waitForTimeout(260);
  const s12 = await page.evaluate(() => ({ tokens: HBGame.getState().tokens, btn: document.querySelector('#sign-claim').textContent }));
  assert(s12.tokens === 160 && s12.btn.includes('今日已签到'), '免费额度大放送：签到应 +60 Token：' + JSON.stringify(s12));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);

  /* 8) 总账单：事件标记 / 事件支出 / 套壳反转 */
  await page.click('[data-hub-action="ledger"]'); await page.waitForTimeout(260);
  const lg = await page.evaluate(() => ({ title: document.querySelector('.modal-title').textContent, text: document.querySelector('#modal-content').textContent.replace(/\s+/g, ' '), events: document.querySelectorAll('.lg-item.event').length, evnotes: document.querySelectorAll('.lg-evnote').length, swaps: document.querySelectorAll('.lg-swap').length, main: document.querySelector('.lg-stat.main').textContent.replace(/\s+/g, ' ') }));
  assert(lg.title.includes('Token 总账单') && lg.events >= 1 && lg.text.includes('给前辈补一瓶 Juice') && lg.text.includes('事件支出') && lg.text.includes('含事件 6 Token'), '总账单未记录事件支出（Juice）：' + JSON.stringify({ events: lg.events, main: lg.main }));
  assert(lg.evnotes >= 4 && lg.swaps >= 2 && lg.text.includes('套壳反转') && lg.text.includes('雪中送炭') && lg.text.includes('申诉秒过') && lg.text.includes('降智补偿'), '总账单未标记事件调整 / 套壳反转：' + JSON.stringify({ evnotes: lg.evnotes, swaps: lg.swaps }));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(200);
  await page.close();

  /* 9) 移动端 390×844：事件群聊徽章 / Hub 头条条 / 申诉弹窗 / 套壳房间 */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); /* v3.32：窄竖屏窗口（非触屏）；触屏手机竖屏由旋屏守卫拦截，见 devices.mjs */
  const mp = await mctx.newPage();
  hook(mp, 'events-mobile');
  await mp.goto(EV_URL, { waitUntil: 'load' }); await mp.evaluate(() => localStorage.clear()); await mp.reload({ waitUntil: 'load' }); await mp.waitForTimeout(300);
  await mp.click('[data-title="new"]'); await mp.waitForTimeout(80);
  await mp.fill('#name-input', '小航'); await mp.click('#name-confirm'); await mp.waitForTimeout(260);
  await passHall(mp);
  const mPass = async () => {
    await mp.evaluate(() => { let g = 0; while (g++ < 100) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } const s = document.querySelector('#gc-skip'); if (s) s.click(); });
    await mp.waitForTimeout(260);
  };
  await mPass();
  await mp.evaluate(() => { HBGame.devDay(2, 'claude_ban'); HBGame.getState().tokens = 200; }); await mp.waitForTimeout(280);
  const mGC = await mp.evaluate(() => { const ev = document.querySelector('.gc-ev').getBoundingClientRect(), sh = document.querySelector('.gc-shell').getBoundingClientRect(); return { ev: [ev.left, ev.right, ev.top, ev.bottom], sh: [sh.left, sh.right, sh.top, sh.bottom], sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mGC.ev[0] >= 0 && mGC.ev[1] <= 391 && mGC.ev[2] >= mGC.sh[2] && mGC.ev[3] <= mGC.sh[3] && mGC.sw <= mGC.iw + 1, '移动端群聊事件徽章溢出：' + JSON.stringify(mGC));
  await mPass();
  const mHub = await mp.evaluate(() => { const ev = document.querySelector('.hub-event').getBoundingClientRect(), pn = document.querySelector('.hub-panel').getBoundingClientRect(), btn = document.querySelector('[data-ev-act="appeal"]').getBoundingClientRect(); return { ev: [ev.left, ev.right, ev.top, ev.bottom], pn: [pn.left, pn.right], btn: [btn.left, btn.right, btn.top, btn.bottom], sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mHub.ev[0] >= 0 && mHub.ev[1] <= 391 && mHub.pn[0] >= 0 && mHub.pn[1] <= 391 && mHub.btn[0] >= 0 && mHub.btn[1] <= 391 && mHub.sw <= mHub.iw + 1, '移动端 Hub 头条条溢出：' + JSON.stringify(mHub));
  await mp.evaluate(() => document.querySelector('[data-ev-act="appeal"]').scrollIntoView({ block: 'center' }));
  await mp.click('[data-ev-act="appeal"]'); await mp.waitForTimeout(260);
  const mAp = await mp.evaluate(() => { const m = document.querySelector('#modal-content').getBoundingClientRect(); return { l: m.left, r: m.right, t: m.top, b: m.bottom, opts: document.querySelectorAll('.ap-opt').length, sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mAp.opts === 3 && mAp.l >= 0 && mAp.r <= 391 && mAp.t >= 0 && mAp.b <= 845 && mAp.sw <= mAp.iw + 1, '移动端申诉弹窗溢出：' + JSON.stringify(mAp));
  await mp.evaluate(() => document.querySelector('[data-ap="half"]').click()); await mp.waitForTimeout(360);
  const mHalf = await mp.evaluate(() => ({ res: (document.querySelector('.he-result') || {}).textContent || '', flag: HBGame.getState().flags['ev_2_appeal'] }));
  assert(mHalf.flag === 'half' && mHalf.res.includes('转人工') && mHalf.res.includes('+4'), '移动端法律流申诉结果不符：' + JSON.stringify(mHalf));
  await mp.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await mp.waitForTimeout(360);
  const mDoor = await mp.evaluate(() => { const d = document.querySelector('.door[data-room="claude"]'); return { price: d.querySelector('.door-price').textContent, ev: (d.querySelector('.door-ev') || {}).textContent || '' }; });
  assert(mDoor.price.includes('62') && mDoor.ev.includes('+4T') && mDoor.ev.includes('+1♥'), '移动端法律流后 Claude 门牌应 62 / +4T +1♥：' + JSON.stringify(mDoor));
  await mp.evaluate(() => document.querySelector('.door[data-room="claude"]').click()); await mp.waitForTimeout(700);
  const mSetup = await mp.evaluate(() => { const m = document.querySelector('#modal-content').getBoundingClientRect(); return { l: m.left, r: m.right, t: m.top, b: m.bottom, confirm: document.querySelector('#vs-confirm').textContent, ev: (document.querySelector('.vs-ev') || {}).textContent || '' }; });
  assert(mSetup.l >= 0 && mSetup.r <= 391 && mSetup.confirm.includes('付 62 Token') && mSetup.ev.includes('转人工审核'), '移动端法律流拜访设置不符：' + JSON.stringify(mSetup));
  await mp.evaluate(() => document.querySelector('#vs-confirm').click()); await mp.waitForTimeout(1900);
  const mRoom = await mp.evaluate(() => { const p = document.querySelector('.room-panel').getBoundingClientRect(), t = document.querySelector('#room-text').textContent, r = document.querySelector('.room-receipt').textContent.replace(/\s+/g, ' '); return { open: !document.querySelector('#room-overlay').classList.contains('hidden'), p: [p.left, p.right, p.bottom], text: t, receipt: r, sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mRoom.open && mRoom.text.includes('转人工') && mRoom.text.includes('加急费') && mRoom.receipt.includes('转人工审核') && mRoom.p[0] >= 0 && mRoom.p[1] <= 391 && mRoom.sw <= mRoom.iw + 1, '移动端法律流房间不符或溢出：' + JSON.stringify({ text: mRoom.text.slice(0, 24) }));
  await mp.evaluate(() => document.querySelector('#room-leave').click()); await mp.waitForTimeout(320);

  await mp.evaluate(() => { HBGame.devDay(2, 'claude_swap'); HBGame.getState().tokens = 200; }); await mp.waitForTimeout(280);
  await mPass();
  await mp.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await mp.waitForTimeout(360);
  await mp.evaluate(() => document.querySelector('.door[data-room="claude"]').click()); await mp.waitForTimeout(700);
  await mp.evaluate(() => document.querySelector('#vs-confirm').click()); await mp.waitForTimeout(1900);
  const mSwap1 = await mp.evaluate(() => { const p = document.querySelector('.room-panel').getBoundingClientRect(), b = document.querySelector('.swap-box').getBoundingClientRect(), v = document.querySelector('#swap-verify').getBoundingClientRect(); return { p: [p.left, p.right, p.bottom], b: [b.left, b.right], v: [v.left, v.right, v.top, v.bottom], sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mSwap1.b[0] >= 0 && mSwap1.b[1] <= 391 && mSwap1.v[0] >= 0 && mSwap1.v[1] <= 391 && mSwap1.sw <= mSwap1.iw + 1, '移动端套壳警报框溢出：' + JSON.stringify(mSwap1));
  await mp.evaluate(() => document.querySelector('#swap-verify').scrollIntoView({ block: 'center' })); await mp.waitForTimeout(120);
  await mp.evaluate(() => document.querySelector('#swap-verify').click()); await mp.waitForTimeout(480);
  const mSwap2 = await mp.evaluate(() => { const c = document.querySelector('#swap-catch').getBoundingClientRect(), pl = document.querySelector('#swap-play').getBoundingClientRect(), sp = document.querySelector('.room-sprite .sprite-art'); return { c: [c.left, c.right, c.top, c.bottom], pl: [pl.left, pl.right, pl.top, pl.bottom], sprite: sp.dataset.char, sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mSwap2.sprite === 'deepseek' && mSwap2.c[0] >= 0 && mSwap2.c[1] <= 391 && mSwap2.pl[0] >= 0 && mSwap2.pl[1] <= 391 && mSwap2.sw <= mSwap2.iw + 1, '移动端套壳揭晓按钮溢出或未换立绘：' + JSON.stringify(mSwap2));
  const mb = await mp.evaluate(() => ({ affC: HBGame.getState().aff.claude, affD: HBGame.getState().aff.deepseek }));
  await mp.evaluate(() => { document.querySelector('#swap-play').scrollIntoView({ block: 'center' }); document.querySelector('#swap-play').click(); }); await mp.waitForTimeout(480);
  const mSwap3 = await mp.evaluate(() => ({ affC: HBGame.getState().aff.claude, affD: HBGame.getState().aff.deepseek, text: document.querySelector('#room-text').textContent, swap: HBGame.getState().ledger.slice(-1)[0].swap }));
  assert(mSwap3.affD - mb.affD === 2 && mSwap3.affC - mb.affC === 1 && mSwap3.text.includes('格外下饭') && mSwap3.swap === 'played', '移动端配合演出好感 / 结果不符：' + JSON.stringify({ dD: mSwap3.affD - mb.affD, dC: mSwap3.affC - mb.affC, swap: mSwap3.swap }));
  await mctx.close();
  ok('每日随机事件：12 条（4 头条必出 + 8 普通抽 2、日期随机）· 大肥鱼崩了（群聊立绘 / 16 Token / +3 / 备用节点剧情）· 克劳德封号了（申诉小作文三选一：一句流 / 法律流 / 玄学流 + 房间剧情）· GPT 降低智商了（-12 / -1 / 圆点周报房间 / Juice 6 Token 恢复）· 套壳反转（Claude → 大肥鱼代班 → 拆穿 / 配合演出 → 重进保留 / 账单标记）· 8 条普通事件（错峰 / 偷懒 / 奶茶 / Kimi / 鸡蛋 / 禁言 / 苹果题 / 免费日 ×2 签到）· 总账单事件支出与标记 · 移动端 390×844 无溢出');
}

/* ---------- 3.10 404 主控室 & 主控灯箱（v3.7） ---------- */
{
  const M_URL = FILE_URL + '?debug=1';
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'main');
  await page.goto(M_URL, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(220);

  /* 1) 数据层：10 个主控选项（Agent 本楼 / 7 模型 / Gemini / 人类主控） */
  const data = await page.evaluate(() => {
    const M = window.HBMain, S = window.HBStory.SPEAKERS;
    const exprsOk = ['normal', 'smile', 'happy', 'blush', 'sad', 'tear', 'surprise', 'wink', 'think', 'pout', 'smirk', 'closed'];
    const all = M.all();
    const validWho = w => w === 'narr' || w === 'player' || w === 'gemini' || !!S[w];
    const heroes = ['claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok'];
    return {
      order: M.ORDER.slice(),
      bad: all.filter(m => !m.id || !m.name || !m.short || !m.roomName || !m.doorName || !m.doorSub || !m.tag || !m.cardNote || !m.desc || !Array.isArray(m.perk) || !m.perk.length || !m.gc || !m.voice || !m.voice.intro || !m.voice.outro).map(m => m.id),
      gcBad: all.filter(m => !m.gc || !validWho(m.gc.who) || exprsOk.indexOf(m.gc.expr) < 0 || !m.gc.meta || !m.gc.calm || !m.gc.event || m.gc.calm.indexOf('主控') < 0 || m.gc.event.indexOf('{ev}') < 0).map(m => m.id),
      visit: all.filter(m => !!m.canVisit !== (heroes.indexOf(m.id) >= 0)).map(m => m.id),
      gemini: { need: M.get('gemini').needGemini === true, canVisit: M.get('gemini').canVisit === false, short: M.get('gemini').short },
      stella: { kind: M.get('stella').kind, room: M.get('stella').roomName, canVisit: M.get('stella').canVisit },
      human: { kind: M.get('human').kind, room: M.get('human').roomName, canVisit: M.get('human').canVisit },
      lines: {
        stella: M.gcLine('stella', null), human: M.gcLine('human', null),
        claudeCalm: M.gcLine('claude', null), claudeEv: M.gcLine('claude', { title: '大肥鱼崩了' }),
        geminiEv: M.gcLine('gemini', { title: '克劳德封号了' })
      }
    };
  });
  assert(data.order.length === 10 && data.order[0] === 'stella' && data.order[9] === 'human' && data.bad.length === 0, '主控数据不完整：' + JSON.stringify({ order: data.order, bad: data.bad }));
  assert(data.gcBad.length === 0, '主控群聊发言字段不合法：' + JSON.stringify(data.gcBad));
  assert(data.visit.length === 0, '可拜访标记不符（只有 7 位可攻略模型有主控协议 +1）：' + JSON.stringify(data.visit));
  assert(data.gemini.need && data.gemini.canVisit && data.gemini.short === '猫猫主控间' && data.stella.kind === 'building' && data.stella.room.includes('公寓即 Agent') && !data.stella.canVisit && data.human.kind === 'human' && data.human.room.includes('手动挡') && !data.human.canVisit, 'Agent 本楼 / 人类主控 / Gemini 设定字段不符：' + JSON.stringify(data));
  assert(data.lines.stella.who === 'narr' && data.lines.stella.text.includes('楼管广播 · Agent 本楼') && data.lines.human.who === 'player' && data.lines.human.text.includes('手动挡'), 'Agent 本楼 / 人类主控群聊发言不符');
  assert(data.lines.claudeCalm.who === 'claude' && data.lines.claudeCalm.meta.includes('Claude 主控间') && data.lines.claudeCalm.text.includes('主控发言') && data.lines.claudeEv.text.includes('大肥鱼崩了') && data.lines.geminiEv.who === 'gemini' && data.lines.geminiEv.text.includes('克劳德封号了'), '主控模型群聊发言 / 事件占位符不符：' + JSON.stringify(data.lines.claudeEv));

  /* 2) 第 1 日默认：Agent 本楼（公寓即 Agent） */
  await page.click('[data-title="new"]'); await page.waitForTimeout(80);
  await page.fill('#name-input', '小航'); await page.click('#name-confirm'); await page.waitForTimeout(280);
  await passHall(page);
  const d1 = await page.evaluate(() => ({
    main: HBGame.getState().main, gm: HBGame.getMain(), foot: (document.querySelector('.gc-foot-hint') || {}).textContent || ''
  }));
  assert(d1.main === 'stella' && d1.gm.short === 'Agent 本楼' && d1.gm.canVisit === false && d1.foot.trim().endsWith('/ 11'), '第 1 日默认主控应为Agent 本楼（10 条原群聊 + 1 条主控收尾 = 11）：' + JSON.stringify(d1));
  // 读到 3 选 1：最后一条应为Agent 大楼管的主控收尾发言（narr + gc-main-line）
  await page.evaluate(() => { let g = 0; while (g++ < 60) { if (document.querySelector('#gc-choice [data-gc-opt]')) break; const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(150);
  const gc1 = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#gc-msgs .gc-row, #gc-msgs .gc-narr')];
    const mains = rows.filter(r => r.classList.contains('gc-main-line'));
    const last = rows[rows.length - 1];
    return { total: rows.length, mains: mains.length, lastCls: last.className, lastText: last.textContent, opts: document.querySelectorAll('#gc-choice [data-gc-opt]').length };
  });
  assert(gc1.total === 11 && gc1.mains === 1 && gc1.lastCls.includes('gc-narr') && gc1.lastCls.includes('gc-main-line') && gc1.lastText.includes('楼管广播 · Agent 本楼') && gc1.lastText.includes('今日宿舍群讨论到此结束') && gc1.opts === 3, '第 1 日群聊主控收尾发言不符：' + JSON.stringify(gc1));
  // 发言 → 跳过 → Hub
  await page.click('#gc-choice [data-gc-opt="0"]'); await page.waitForTimeout(200);
  await page.click('#gc-skip'); await page.waitForTimeout(320);
  const hub0 = await page.evaluate(() => {
    const chip = document.querySelector('#hub-main-chip'); const pn = document.querySelector('.hub-panel').getBoundingClientRect();
    return { open: !document.querySelector('#hub-overlay').classList.contains('hidden'), chip: chip && chip.textContent, chipTag: chip && chip.tagName, panel: Math.round(pn.height), bottom: Math.round(pn.bottom) };
  });
  assert(hub0.open && hub0.chipTag === 'BUTTON' && hub0.chip.includes('主控：Agent 本楼') && hub0.chip.includes('换灯箱') && hub0.bottom <= 900, 'Hub 缺少可点击的主控灯箱徽章：' + JSON.stringify(hub0));
  // 打开 404 主控室（默认Agent 本楼）
  await page.click('#hub-main-chip'); await page.waitForTimeout(320);
  const mr0 = await page.evaluate(() => {
    const m = document.querySelector('#modal-content'); const r = m.getBoundingClientRect();
    const cards = [...m.querySelectorAll('.mr-card')];
    return {
      cls: m.className, title: m.querySelector('.modal-title').textContent, sub: m.querySelector('.modal-sub').textContent,
      cards: cards.length, on: cards.filter(c => c.classList.contains('on')).map(c => c.dataset.mainPick),
      gem: (() => { const g = m.querySelector('[data-main-pick="gemini"]'); return { locked: g.classList.contains('locked'), disabled: g.disabled, text: g.textContent }; })(),
      doorName: m.querySelector('.mr-door-name').textContent, doorSub: m.querySelector('.mr-door-sub').textContent, doorNo: m.querySelector('.mr-door-no').textContent,
      log: m.querySelector('.mr-log').textContent.replace(/\s+/g, ' '), perks: m.querySelector('.mr-perks').textContent,
      note: m.querySelector('.mr-note').textContent, rect: [Math.round(r.left), Math.round(r.right), Math.round(r.top), Math.round(r.bottom)], sw: m.scrollWidth, cw: m.clientWidth
    };
  });
  assert(mr0.cls.includes('main-room-modal') && mr0.title === '404 主控室 · 主控灯箱' && mr0.sub.includes('主控模型'), '主控室弹窗标题不符：' + JSON.stringify({ cls: mr0.cls, title: mr0.title }));
  assert(mr0.cards === 10 && mr0.on.join(',') === 'stella' && mr0.gem.locked && mr0.gem.disabled && mr0.gem.text.includes('通关隐藏终章后解锁'), '主控灯箱应有 10 张卡（Gemini 初始锁定）：' + JSON.stringify({ cards: mr0.cards, on: mr0.on, gem: mr0.gem }));
  assert(mr0.doorNo === '404' && mr0.doorName === 'Agent 本楼' && mr0.doorSub.includes('公寓即 Agent') && mr0.perks.includes('主控：Agent 本楼') && mr0.perks.includes('公寓即 Agent') && mr0.note.includes('不改 Token 价目') && mr0.note.includes('不改 22 结局阈值'), 'Agent 本楼门牌 / 说明不符：' + JSON.stringify({ doorName: mr0.doorName, doorSub: mr0.doorSub, perks: mr0.perks }));
  assert(mr0.log.includes('今日主控日志') && mr0.log.includes('无突发事件') && mr0.log.includes('Agent 调度') && mr0.log.includes('拜访名额') && !mr0.log.includes('主控协议') && mr0.rect[0] >= 0 && mr0.rect[1] <= 1440 && mr0.rect[2] >= 0 && mr0.rect[3] <= 900 && mr0.sw <= mr0.cw + 1, '主控日志（无事件）/ 弹窗布局不符：' + JSON.stringify({ log: mr0.log.slice(0, 80), rect: mr0.rect }));

  /* 3) 换灯箱：Claude 主控间 → Hub / 菜单 / 走廊 / 门牌 / 主控室同步 */
  await page.click('[data-main-pick="claude"]'); await page.waitForTimeout(280);
  const pick = await page.evaluate(() => {
    const m = document.querySelector('#modal-content');
    return { main: HBGame.getState().main, gm: HBGame.getMain(), doorName: m.querySelector('.mr-door-name').textContent, doorSub: m.querySelector('.mr-door-sub').textContent, on: [...m.querySelectorAll('.mr-card.on')].map(c => c.dataset.mainPick), log: m.querySelector('.mr-log').textContent.replace(/\s+/g, ' '), perks: m.querySelector('.mr-perks').textContent };
  });
  assert(pick.main === 'claude' && pick.gm.id === 'claude' && pick.gm.canVisit === true && pick.gm.short === 'Claude 主控间' && pick.doorName === 'Claude 主控间' && pick.doorSub.includes('主控模型 · Claude') && pick.on.join(',') === 'claude', '选择 Claude 后主控室未更新：' + JSON.stringify(pick));
  assert(pick.log.includes('今日主控日志已核对完毕') && pick.log.includes('主控协议') && pick.log.includes('今天第一次敲 Claude 的门') && pick.log.includes('+1 ♥') && pick.perks.includes('每日首次拜访 Claude +1 ♥'), 'Claude 主控日志 / 权益不符：' + JSON.stringify(pick.log.slice(0, 160)));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  assert(await page.evaluate(() => document.querySelector('#hub-main-chip').textContent.includes('主控：Claude 主控间')), '关闭弹窗后 Hub 主控徽章未同步');
  // 走廊：主控室按钮 / 404 主控灯箱 / Claude 门牌金边星标
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(420);
  const cor = await page.evaluate(() => {
    const doors = [...document.querySelectorAll('#corridor-overlay .door')];
    const cl = document.querySelector('.door[data-room="claude"]');
    return {
      n: doors.length, mainDoors: doors.filter(d => d.classList.contains('main')).map(d => d.dataset.room),
      clNo: cl.querySelector('.door-no').textContent, clTip: cl.querySelector('.door-tip').textContent, dsNo: document.querySelector('.door[data-room="deepseek"] .door-no').textContent,
      btn: document.querySelector('#corridor-main-btn').textContent, sub: document.querySelector('.corridor-sub').textContent,
      here: document.querySelector('.map-here').textContent, plaque: !!document.querySelector('#corridor-main-plaque'),
      btnRect: (() => { const r = document.querySelector('#corridor-main-btn').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.top), Math.round(r.bottom)]; })(),
      sameLogo: document.querySelector('#corridor-main-btn .cmb-logo').innerHTML === cl.querySelector('.door-logo').innerHTML
    };
  });
  assert(cor.n === 7 && cor.mainDoors.join(',') === 'claude' && cor.clNo === '★ 401' && cor.clTip.includes('★ 主控') && cor.dsNo === '402', '主控模型门牌未加金边星标：' + JSON.stringify(cor));
  assert(cor.btn.includes('主控室 · Claude 主控间') && cor.sub.includes('你的 404 在镜头身后') && cor.here.includes('404') && !cor.plaque && cor.sameLogo && cor.btnRect[0] >= 0 && cor.btnRect[1] <= 1440, '走廊主控室入口 / 「你在这里」不符：' + JSON.stringify(cor));
  // 走廊顶部主控室按钮 → 换人类主控（手动挡）
  await page.click('#corridor-main-btn'); await page.waitForTimeout(300);
  assert(await page.evaluate(() => document.querySelector('.modal-title').textContent === '404 主控室 · 主控灯箱'), '点击走廊主控室按钮未打开主控室');
  await page.click('[data-main-pick="human"]'); await page.waitForTimeout(260);
  const hum = await page.evaluate(() => {
    const m = document.querySelector('#modal-content');
    return { main: HBGame.getState().main, gm: HBGame.getMain(), doorName: m.querySelector('.mr-door-name').textContent, doorSub: m.querySelector('.mr-door-sub').textContent, log: m.querySelector('.mr-log').textContent.replace(/\s+/g, ' '), perks: m.querySelector('.mr-perks').textContent };
  });
  assert(hum.main === 'human' && hum.gm.short === '人类主控间' && hum.gm.canVisit === false && hum.doorName === '人类主控间' && hum.doorSub.includes('HITL') && hum.log.includes('主控日志 · 手动挡') && hum.log.includes('拜访名额') && !hum.log.includes('主控协议') && hum.perks.includes('手动挡 · Human-in-the-loop'), '人类主控（手动挡）状态不符：' + JSON.stringify(hum));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  const corH = await page.evaluate(() => ({
    corridorStillOpen: !document.querySelector('#corridor-overlay').classList.contains('hidden'),
    mainDoors: document.querySelectorAll('#corridor-overlay .door.main').length,
    clNo: document.querySelector('.door[data-room="claude"] .door-no').textContent,
    btn: document.querySelector('#corridor-main-btn').textContent,
    btnLogo: document.querySelector('#corridor-main-btn .cmb-logo').innerHTML === document.querySelector('.door[data-room="claude"] .door-logo').innerHTML
  }));
  assert(corH.corridorStillOpen && corH.mainDoors === 0 && corH.clNo === '401' && corH.btn.includes('人类主控间') && !corH.btnLogo, '切到人类主控后走廊未同步：' + JSON.stringify(corH));
  // 走廊顶部主控室按钮 → 切回 Claude
  await page.click('#corridor-main-btn'); await page.waitForTimeout(300);
  await page.click('[data-main-pick="claude"]'); await page.waitForTimeout(260);
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);

  /* 4) 主控协议 +1 ♥：拜访设置 / 房间账单 / 单模型账单 / 总账单 */
  await page.evaluate(() => { HBGame.getState().tokens = 300; });
  const affBefore = await page.evaluate(() => HBGame.getState().aff.claude);
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  const setup = await page.evaluate(() => ({
    open: !document.querySelector('#modal-layer').classList.contains('hidden'), title: document.querySelector('.modal-title').textContent,
    main: (document.querySelector('.vs-main') || {}).textContent || '', preview: document.querySelector('#vs-preview').textContent.replace(/\s+/g, ' '), confirm: document.querySelector('#vs-confirm').textContent
  }));
  assert(setup.open && setup.title.includes('拜访设置 · Claude') && setup.main.includes('主控协议 · Claude 主控间') && setup.main.includes('+1 ♥') && setup.preview.includes('好感+3') && setup.preview.includes('主控 +1') && setup.confirm.includes('付 58 Token'), '主控协议未计入拜访设置：' + JSON.stringify(setup));
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  const room = await page.evaluate(() => {
    const st = HBGame.getState(), le = st.ledger[st.ledger.length - 1];
    return { open: !document.querySelector('#room-overlay').classList.contains('hidden'), aff: st.aff.claude, tokens: st.tokens, cfg: st.flags.visit_cfg_1, le, receipt: document.querySelector('.room-receipt').textContent.replace(/\s+/g, ' '), chip: (document.querySelector('.rr-chip.main') || {}).textContent || '' };
  });
  assert(room.open && room.aff - affBefore === 3 && room.tokens === 242, '主控协议拜访好感 / 扣费不符：' + JSON.stringify({ d: room.aff - affBefore, tokens: room.tokens }));
  assert(room.cfg.bonus === 3 && room.cfg.mainBonus === 1 && room.cfg.cost === 58 && room.le.bonus === 3 && room.le.mainBonus === 1 && room.le.tokens === 58, '主控协议未写入 visit_cfg / 总账单：' + JSON.stringify({ cfg: room.cfg, le: room.le }));
  assert(room.receipt.includes('好感 +3') && room.receipt.includes('★ 主控协议 +1 ♥') && room.chip.includes('★ 主控协议 +1 ♥'), '房间账单条缺少主控协议标记：' + room.receipt.slice(0, 200));
  // 单模型账单：主控说明 + 3×3 矩阵高亮格 +3
  await page.click('#room-bill'); await page.waitForTimeout(300);
  const mb = await page.evaluate(() => ({ main: (document.querySelector('.mb-main') || {}).textContent || '', cur: (document.querySelector('.mb-matrix td.cur') || {}).textContent || '', note: (document.querySelector('.mb-note') || {}).textContent || '' }));
  assert(mb.main.includes('主控协议 · Claude 主控间') && mb.main.includes('+1 ♥') && mb.cur.includes('+3'), '单模型账单缺少主控协议说明或矩阵未计入：' + JSON.stringify(mb));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(250);
  // 总账单：主控协议标记
  await page.click('#room-ledger'); await page.waitForTimeout(300);
  const lg = await page.evaluate(() => ({ note: (document.querySelector('.lg-mainnote') || {}).textContent || '', text: document.querySelector('#modal-content').textContent }));
  assert(lg.note.includes('★ 主控协议 +1 ♥') && lg.text.includes('好感 +3'), '总账单缺少主控协议标记：' + JSON.stringify(lg.note));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(250);
  await page.click('#room-leave'); await page.waitForTimeout(320);

  /* 5) 已结算的拜访不被追溯修改：拜访后切回Agent 本楼，账本仍是 +3 / mainBonus 1 */
  await page.click('#hub-main-chip'); await page.waitForTimeout(300);
  await page.click('[data-main-pick="stella"]'); await page.waitForTimeout(260);
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  const retro = await page.evaluate(() => { const st = HBGame.getState(), le = st.ledger[st.ledger.length - 1]; return { main: st.main, chip: document.querySelector('#hub-main-chip').textContent, leBonus: le.bonus, leMain: le.mainBonus, cfgBonus: st.flags.visit_cfg_1.bonus, cfgMain: st.flags.visit_cfg_1.mainBonus }; });
  assert(retro.main === 'stella' && retro.chip.includes('主控：Agent 本楼') && retro.leBonus === 3 && retro.leMain === 1 && retro.cfgBonus === 3 && retro.cfgMain === 1, '切换主控不应追溯修改已结算拜访：' + JSON.stringify(retro));
  // 切回 Claude 供后续事件测试
  await page.click('#hub-main-chip'); await page.waitForTimeout(300);
  await page.click('[data-main-pick="claude"]'); await page.waitForTimeout(260);
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);

  /* 6) 事件日：主控收尾发言（Claude 口吻）/ 拜访卡主控标记 / 主控日志（红利 / 待处理 / 主控协议） */
  const devDay = async (id, tokens) => {
    const r = await page.evaluate(({ id, tokens }) => { const ok = HBGame.devDay(2, id); if (tokens != null) HBGame.getState().tokens = tokens; return ok; }, { id, tokens });
    assert(r === true, 'devDay 失败：' + id); await page.waitForTimeout(260);
  };
  const passGCm = async () => {
    await page.evaluate(() => { let g = 0; while (g++ < 120) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
    await page.waitForTimeout(160);
    await page.evaluate(() => { const s = document.querySelector('#gc-skip'); if (s) s.click(); });
    await page.waitForTimeout(300);
  };
  await devDay('deepseek_down', 200);
  const evFoot = await page.evaluate(() => (document.querySelector('.gc-foot-hint') || {}).textContent || '');
  assert(evFoot.trim().endsWith('/ 19'), '大肥鱼崩了日群聊应为 9 条事件 + 9 条原群聊 + 1 条主控收尾 = 19 条：' + evFoot);
  await page.evaluate(() => { let g = 0; while (g++ < 120) { if (document.querySelector('#gc-choice [data-gc-opt]')) break; const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(160);
  const evGc = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#gc-msgs .gc-row, #gc-msgs .gc-narr')];
    const main = rows.filter(r => r.classList.contains('gc-main-line'));
    const last = rows[rows.length - 1]; const st = document.querySelector('.gc-stage');
    return { mains: main.length, cls: last.className, meta: (last.querySelector('.gc-tag') || {}).textContent || '', bubble: (last.querySelector('.gc-bubble') || {}).textContent || '', stageWho: st.dataset.stageWho, stageLine: document.querySelector('.gc-stage-line').textContent, stageMood: document.querySelector('.gc-mood').textContent };
  });
  assert(evGc.mains === 1 && evGc.cls.includes('gc-row') && evGc.cls.includes('gc-main-line') && evGc.meta.includes('主控发言 · Claude 主控间') && evGc.bubble.includes('【主控发言】') && evGc.bubble.includes('大肥鱼崩了') && evGc.stageWho === 'claude' && evGc.stageLine.includes('大肥鱼崩了') && evGc.stageMood.includes('平静'), '事件日主控收尾发言 / 立绘舞台不符：' + JSON.stringify(evGc));
  await page.click('#gc-choice [data-gc-opt="0"]'); await page.waitForTimeout(220);
  const evPick = await page.evaluate(() => {
    const card = document.querySelector('.gc-visit-card.main'); const cl = document.querySelector('.gc-visit-card[data-visit="claude"]'), ds = document.querySelector('.gc-visit-card[data-visit="deepseek"]');
    return { id: card && card.dataset.visit, chip: (card && card.querySelector('.gc-visit-main') || {}).textContent || '', clCost: cl.querySelector('.gc-visit-cost').textContent, clEv: (cl.querySelector('.gc-visit-ev') || {}).textContent || '', dsCost: ds.querySelector('.gc-visit-cost').textContent, dsEv: (ds.querySelector('.gc-visit-ev') || {}).textContent || '', mainCount: document.querySelectorAll('.gc-visit-card.main').length };
  });
  assert(evPick.id === 'claude' && evPick.mainCount === 1 && evPick.chip.includes('★ 主控 · 好感 +1') && evPick.clCost.includes('58') && evPick.clEv.includes('+1♥') && evPick.dsCost.includes('16') && evPick.dsEv.includes('+6T'), '事件日拜访卡主控标记 / 事件价不符：' + JSON.stringify(evPick));
  await page.click('#gc-skip'); await page.waitForTimeout(320);
  await page.click('#hub-main-chip'); await page.waitForTimeout(300);
  const evLog1 = await page.evaluate(() => document.querySelector('.mr-log').textContent.replace(/\s+/g, ' '));
  assert(evLog1.includes('大肥鱼崩了') && evLog1.includes('今日红利') && evLog1.includes('豆包（3 ♥ / 16 Token）') && evLog1.includes('千问（3 ♥ / 22 Token）') && evLog1.includes('主控协议') && evLog1.includes('今天第一次敲 Claude 的门'), '大肥鱼崩了日主控日志建议不符：' + evLog1.slice(0, 260));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  // 克劳德封号日（未处理 → 待处理 + 无红利；一句流后 → 红利 Claude）
  await devDay('claude_ban', 200); await passGCm();
  await page.click('#hub-main-chip'); await page.waitForTimeout(300);
  const evLog2 = await page.evaluate(() => document.querySelector('.mr-log').textContent.replace(/\s+/g, ' '));
  assert(evLog2.includes('待处理') && evLog2.includes('封号申诉还没写') && evLog2.includes('今天没有额外红利'), '封号日未处理时主控日志不符：' + evLog2.slice(0, 220));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  await page.click('[data-ev-act="appeal"]'); await page.waitForTimeout(280);
  await page.click('[data-ap="ok"]'); await page.waitForTimeout(480);
  await page.click('#hub-main-chip'); await page.waitForTimeout(300);
  const evLog3 = await page.evaluate(() => document.querySelector('.mr-log').textContent.replace(/\s+/g, ' '));
  assert(!evLog3.includes('待处理') && evLog3.includes('今日红利') && evLog3.includes('Claude（3 ♥ / 58 Token）') && evLog3.includes('主控协议'), '一句流申诉后主控日志红利不符：' + evLog3.slice(0, 240));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);

  /* 7) 重度用户档案 / 菜单入口 / 结局统计显示主控灯箱 */
  await page.click('[data-hub-action="profile"]'); await page.waitForTimeout(300);
  await page.click('.arc-tab[data-arc="user"]'); await page.waitForTimeout(160);
  const obs = await page.evaluate(() => ({ live: document.querySelector('.arc-live').textContent, vitals: document.querySelectorAll('.vital').length }));
  assert(obs.live.includes('主控：Claude 主控间') && obs.vitals === 8, '用户本人档案未显示主控灯箱：' + JSON.stringify(obs));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  await page.click('#hub-start'); await page.waitForSelector('#chapter-overlay:not(.hidden)', { timeout: 5000 }); await page.click('#chapter-overlay'); await page.waitForTimeout(100);
  await page.click('[data-hud="menu"]'); await page.waitForTimeout(160);
  const menu = await page.evaluate(() => ({ item: (document.querySelector('[data-menu="mainroom"]') || {}).textContent || '' }));
  assert(menu.item.includes('404 主控室'), '暂停菜单缺少 404 主控室入口：' + JSON.stringify(menu));
  await page.click('[data-menu="mainroom"]'); await page.waitForTimeout(280);
  const menuMr = await page.evaluate(() => ({ title: (document.querySelector('.modal-title') || {}).textContent || '', on: [...document.querySelectorAll('.mr-card.on')].map(c => c.dataset.mainPick) }));
  assert(menuMr.title === '404 主控室 · 主控灯箱' && menuMr.on.join(',') === 'claude', '菜单入口未打开主控室 / 当前主控不符：' + JSON.stringify(menuMr));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  await page.evaluate(() => HBGame.previewEnding('claude_true')); await page.waitForTimeout(1500);
  const endStats = await page.evaluate(() => ({ stats: document.querySelector('#ending-stats').textContent, statsN: document.querySelectorAll('#ending-stats .ending-stat').length, sw: document.documentElement.scrollWidth, iw: innerWidth }));
  assert(endStats.stats.includes('主控灯箱') && endStats.stats.includes('Claude 主控间') && endStats.statsN === 5 && endStats.sw <= endStats.iw + 1, '结局统计未显示主控灯箱：' + JSON.stringify(endStats));
  await page.close();

  /* 8) Gemini 猫猫主控间：初始锁定，通关隐藏终章后解锁并可设为默认（读档保留） */
  const gp = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(gp, 'main-gemini');
  await gp.goto(M_URL, { waitUntil: 'load' });
  await gp.evaluate(() => { localStorage.clear(); localStorage.setItem('hb_meta_v2', JSON.stringify({ v: 1, unlocked: ['gemini_true'], sign: { lastDate: null, streak: 0, total: 0 }, bonusTokens: 0, settings: { bgm: false, sfx: false, speed: 'normal' }, lastName: '小航' })); });
  await gp.reload({ waitUntil: 'load' }); await gp.waitForTimeout(220);
  await gp.click('[data-title="new"]'); await gp.waitForTimeout(80);
  await gp.fill('#name-input', '小航'); await gp.click('#name-confirm'); await gp.waitForTimeout(260);
  await passHall(gp);
  await gp.evaluate(() => { let g = 0; while (g++ < 120) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await gp.waitForTimeout(160);
  await gp.evaluate(() => { const s = document.querySelector('#gc-skip'); if (s) s.click(); }); await gp.waitForTimeout(320);
  await gp.click('#hub-main-chip'); await gp.waitForTimeout(300);
  const g0 = await gp.evaluate(() => { const g = document.querySelector('[data-main-pick="gemini"]'); return { locked: g.classList.contains('locked'), disabled: g.disabled, unlocked: HBGame.getMain().geminiUnlocked }; });
  assert(!g0.locked && !g0.disabled && g0.unlocked === true, '通关隐藏终章后 Gemini 灯箱应解锁：' + JSON.stringify(g0));
  await gp.click('[data-main-pick="gemini"]'); await gp.waitForTimeout(300);
  const g1 = await gp.evaluate(() => {
    const m = document.querySelector('#modal-content');
    return { main: HBGame.getState().main, gm: HBGame.getMain(), doorName: m.querySelector('.mr-door-name').textContent, doorSub: m.querySelector('.mr-door-sub').textContent, log: m.querySelector('.mr-log').textContent.replace(/\s+/g, ' '), perks: m.querySelector('.mr-perks').textContent };
  });
  assert(g1.main === 'gemini' && g1.gm.id === 'gemini' && g1.gm.canVisit === false && g1.doorName === '猫猫主控间' && g1.doorSub.includes('系统管理员') && g1.log.includes('猫猫主控上线') && g1.perks.includes('管理员亲自调度') && !g1.log.includes('主控协议'), 'Gemini 主控间状态不符：' + JSON.stringify(g1));
  await gp.click('#modal-content [data-close]'); await gp.waitForTimeout(240);
  // 读档保留主控灯箱
  await gp.reload({ waitUntil: 'load' }); await gp.waitForTimeout(300);
  await gp.click('[data-title="continue"]'); await gp.waitForTimeout(520);
  const g2 = await gp.evaluate(() => ({ main: HBGame.getState() && HBGame.getState().main, gm: HBGame.getMain(), chip: (document.querySelector('#hub-main-chip') || {}).textContent || '' }));
  assert(g2.main === 'gemini' && g2.gm.short === '猫猫主控间' && g2.chip.includes('主控：猫猫主控间'), '读档后主控灯箱未保留：' + JSON.stringify(g2));
  await gp.close();

  /* 9) 移动端 390×844：主控室弹窗 / 走廊 404 灯箱 / 门牌星标 */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); /* v3.32：窄竖屏窗口（非触屏）；触屏手机竖屏由旋屏守卫拦截，见 devices.mjs */
  const mp = await mctx.newPage();
  hook(mp, 'main-mobile');
  await mp.goto(M_URL, { waitUntil: 'load' }); await mp.evaluate(() => localStorage.clear());
  await mp.reload({ waitUntil: 'load' }); await mp.waitForTimeout(300);
  await mp.click('[data-title="new"]'); await mp.waitForTimeout(80);
  await mp.fill('#name-input', '小航'); await mp.click('#name-confirm'); await mp.waitForTimeout(260);
  await passHall(mp);
  await mp.evaluate(() => { let g = 0; while (g++ < 120) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await mp.waitForTimeout(160);
  await mp.evaluate(() => { const s = document.querySelector('#gc-skip'); if (s) s.click(); }); await mp.waitForTimeout(320);
  const mh = await mp.evaluate(() => { const c = document.querySelector('#hub-main-chip').getBoundingClientRect(), pn = document.querySelector('.hub-panel').getBoundingClientRect(); return { chip: [Math.round(c.left), Math.round(c.right), Math.round(c.top), Math.round(c.bottom)], pn: [Math.round(pn.left), Math.round(pn.right)], sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mh.chip[0] >= 0 && mh.chip[1] <= 391 && mh.pn[0] >= 0 && mh.pn[1] <= 391 && mh.sw <= mh.iw + 1, '移动端 Hub 主控徽章溢出：' + JSON.stringify(mh));
  await mp.evaluate(() => document.querySelector('#hub-main-chip').click()); await mp.waitForTimeout(320);
  const mm = await mp.evaluate(() => {
    const m = document.querySelector('#modal-content'); const r = m.getBoundingClientRect();
    const cards = [...m.querySelectorAll('.mr-card')].map(c => { const b = c.getBoundingClientRect(); return [b.left, b.right]; });
    const door = m.querySelector('.mr-door').getBoundingClientRect();
    return { rect: [Math.round(r.left), Math.round(r.right), Math.round(r.top), Math.round(r.bottom)], sw: m.scrollWidth, cw: m.clientWidth, docSw: document.documentElement.scrollWidth, iw: innerWidth, cardsOk: cards.length === 10 && cards.every(c => c[0] >= 0 && c[1] <= 391), doorOk: door.left >= 0 && door.right <= 391, scrollable: m.scrollHeight > m.clientHeight };
  });
  assert(mm.rect[0] >= 0 && mm.rect[1] <= 391 && mm.rect[2] >= 0 && mm.rect[3] <= 845 && mm.sw <= mm.cw + 1 && mm.docSw <= mm.iw + 1 && mm.cardsOk && mm.doorOk, '移动端主控室弹窗溢出：' + JSON.stringify(mm));
  await mp.evaluate(() => document.querySelector('[data-main-pick="claude"]').click()); await mp.waitForTimeout(280);
  await mp.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await mp.waitForTimeout(240);
  await mp.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await mp.waitForTimeout(420);
  /* v3.26：404 在镜头身后（不画灯箱）；手机上门牌条落到场景下方，场景与「你在这里」都在视口内 */
  const mc = await mp.evaluate(() => {
    const st = document.querySelector('#corridor-stage').getBoundingClientRect(), here = document.querySelector('.map-here').getBoundingClientRect();
    const doors = [...document.querySelectorAll('#corridor-overlay .door')];
    const cards = doors.map(d => d.getBoundingClientRect());
    return { n: doors.length, main: doors.filter(d => d.classList.contains('main')).map(d => d.dataset.room), stage: [Math.round(st.left), Math.round(st.right), Math.round(st.top), Math.round(st.bottom)], here: [Math.round(here.left), Math.round(here.right), Math.round(here.top), Math.round(here.bottom)], cardsIn: cards.every(r => r.left >= 0 && r.right <= 391 && r.top >= st.bottom), btn: document.querySelector('#corridor-main-btn').textContent, sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  assert(mc.n === 7 && mc.main.join(',') === 'claude' && mc.stage[0] >= 0 && mc.stage[1] <= 391 && mc.here[0] >= mc.stage[0] && mc.here[1] <= mc.stage[1] && mc.cardsIn && mc.btn.includes('Claude 主控间') && mc.sw <= mc.iw + 1, '移动端走廊场景 / 你在这里 / 门牌条溢出：' + JSON.stringify(mc));
  await mp.evaluate(() => document.querySelector('#corridor-main-btn').click()); await mp.waitForTimeout(300);
  const mc2 = await mp.evaluate(() => { const r = document.querySelector('#modal-content').getBoundingClientRect(); return { title: (document.querySelector('.modal-title') || {}).textContent || '', rect: [Math.round(r.left), Math.round(r.right), Math.round(r.top), Math.round(r.bottom)], on: [...document.querySelectorAll('.mr-card.on')].map(c => c.dataset.mainPick) }; });
  assert(mc2.title === '404 主控室 · 主控灯箱' && mc2.rect[0] >= 0 && mc2.rect[1] <= 391 && mc2.rect[2] >= 0 && mc2.rect[3] <= 845 && mc2.on.join(',') === 'claude', '移动端从走廊打开主控室不符：' + JSON.stringify(mc2));
  await mctx.close();
  ok('404 主控室与主控灯箱：10 个主控选项（Agent 本楼 = 公寓即 Agent / 7 位模型主控间 / Gemini 隐藏解锁 / 人类主控手动挡）· 默认Agent 本楼群聊楼管广播 · Hub 徽章 / 走廊 404 灯箱与顶部按钮 / 门牌金边星标 / 菜单入口 / 重度用户档案 / 结局统计 · 主控协议每日首次拜访 +1♥（拜访设置 / 房间账单 / 单模型账单矩阵 / 总账单，切换不追溯）· 主控日志（事件红利 / 待处理 / 主控协议）· 事件日主控收尾发言与拜访卡标记 · Gemini 解锁与读档保留 · 移动端 390×844 无溢出');
}

/* ---------- 3.11 每日三幕：走廊偶遇 → 宿舍群聊 → 单独拜访（v3.8） ---------- */
{
  const H_URL = FILE_URL + '?debug=1';
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'hallway');
  await page.goto(H_URL, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(220);

  /* 1) 数据层：6 天固定偶遇 + 第 4 日 7 套主力模型偶遇 + 12 条事件回声；字段 / 表情 / 选项 / 好感经济合法 */
  const data = await page.evaluate(() => {
    const H = window.HBHallway, E = window.HBEvents;
    const exprsOk = ['normal', 'smile', 'happy', 'blush', 'sad', 'tear', 'surprise', 'wink', 'think', 'pout', 'smirk', 'closed'];
    const heroes = ['claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok'];
    const validWho = w => w === 'narr' || w === 'player' || heroes.indexOf(w) >= 0;
    const checkEnc = (enc, tag) => {
      const bad = [];
      if (!enc || !enc.who || !enc.place || !enc.title || !enc.tag) bad.push('meta');
      if (!Array.isArray(enc.lines) || enc.lines.length < 6) bad.push('lines');
      if ((enc.lines || []).some(m => !validWho(m.who) || !m.text)) bad.push('line-who');
      if ((enc.lines || []).some(m => m.who !== 'narr' && m.who !== 'player' && exprsOk.indexOf(m.expr) < 0)) bad.push('expr');
      const ch = enc.choice;
      if (!ch || !ch.prompt || !Array.isArray(ch.options) || ch.options.length !== 3) bad.push('choice');
      else {
        if (ch.options.some(o => !o.t || !Array.isArray(o.reply) || !o.reply.length)) bad.push('opt');
        if (ch.options.some(o => !o.fx || (!o.fx.aff && !o.fx.tokens))) bad.push('fx');
        const fx0 = ch.options[0].fx || {}, fx2 = ch.options[2].fx || {};
        if (!fx0.aff || fx0.tokens) bad.push('fx0');
        if (fx2.tokens !== 2 || (fx2.aff && Object.keys(fx2.aff).length)) bad.push('fx2');
      }
      return bad.length ? tag + ':' + bad.join(',') : '';
    };
    const dayBad = [];
    [1, 2, 3, 5, 6, 7].forEach(d => { const b = checkEnc(H.DAYS[d], 'd' + d); if (b) dayBad.push(b); });
    const routeBad = heroes.map(id => checkEnc(H.ROUTE_4[id], 'r4-' + id)).filter(Boolean);
    const routeWho = heroes.map(id => H.ROUTE_4[id] && H.ROUTE_4[id].who);
    const evIds = Object.keys(H.EVENT_CAMEOS);
    const allEv = E.all().map(e => e.id);
    const evBad = evIds.filter(id => {
      const c = H.EVENT_CAMEOS[id];
      return !E.get(id) || !c || !c.who || !Array.isArray(c.lines) || c.lines.length < 2 || c.lines.some(m => !validWho(m.who) || !m.text || (m.who !== 'narr' && m.who !== 'player' && exprsOk.indexOf(m.expr) < 0));
    });
    const d1 = H.build(1, { route: null, event: null });
    const d2ev = H.build(2, { route: null, event: E.get('claude_ban') });
    const d4kimi = H.build(4, { route: 'kimi', event: null });
    const d4fallback = H.build(4, { route: null, event: null });
    const d6 = H.build(6, { route: 'claude', event: null });
    const d6opt = d6.choice.options.map(o => ({ aff: o.fx.aff || null, tokens: o.fx.tokens || 0 }));
    const cameoOk = allEv.every(id => {
      const enc = H.build(3, { route: null, event: E.get(id) });
      return enc && enc.cameoWho === H.EVENT_CAMEOS[id].who && enc.lines[0].text === H.EVENT_CAMEOS[id].lines[0].text && enc.eventId === id && enc.eventTitle === E.get(id).title;
    });
    const evWho = {};
    evIds.forEach(id => { evWho[id] = H.EVENT_CAMEOS[id].who; });
    return {
      dayBad, routeBad, routeWho, evBad, evCount: evIds.length, allEvCount: allEv.length, cameoOk,
      d1: { who: d1.who, lines: d1.lines.length, cameo: d1.cameoWho, title: d1.title, opts: d1.choice.options.length },
      d2ev: { who: d2ev.who, lines: d2ev.lines.length, cameo: d2ev.cameoWho, first: d2ev.lines[0].text, ev: d2ev.eventTitle },
      d4kimi: { who: d4kimi.who, title: d4kimi.title, lines: d4kimi.lines.length },
      d4fb: { who: d4fallback.who, title: d4fallback.title },
      d6: { who: d6.who, cast: d6.cast, title: d6.title, opt: d6opt },
      d8: H.build(8, { route: null, event: null }),
      dayTitles: [1, 2, 3, 5, 6, 7].map(d => H.DAYS[d].title),
      evWho
    };
  });

/* v3.31：称呼机制 + 契约文案（前期「用户」，TRUE END 后改口叫输入名） */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'address');
  await page.goto(FILE_URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await page.waitForTimeout(200);
  await page.click('[data-title="new"]'); await page.waitForTimeout(100);
  const contract = await page.evaluate(() => ({
    lines: [...document.querySelectorAll('.contract-line')].map(x => x.textContent),
    label: document.querySelector('.name-label') ? document.querySelector('.name-label').textContent : '',
    note: document.querySelector('.modal-note').textContent
  }));
  assert(contract.lines.join('|').includes('可解锁'), '契约应把「全 22 结局」拆成独立一行：' + JSON.stringify(contract.lines));
  assert(contract.lines.join('|').includes('七位模型室友') && !contract.lines.join('|').includes('本地实例'), '契约不应有「本地实例」技术味：' + JSON.stringify(contract.lines));
  assert(contract.label === '用户' && !contract.note.includes('观测员'), '称呼标签应为「用户」：' + JSON.stringify(contract));
  await page.fill('#name-input', '小航');
  await page.click('#name-confirm'); await page.waitForTimeout(260);
  const fresh = await page.evaluate(() => ({
    addr: HBGame.addressName(), name: HBGame.getState().name,
    day1: HBGame.renderText('{name}，你好。我是 Claude'),
    real: HBGame.renderText('{name:real}——以后，我就这样叫你。'),
    normalEnd: HBGame.renderText('{name}，请继续读下去。')
  }));
  assert(fresh.addr === '用户' && fresh.name === '小航', '新局应叫「用户」，输入名只存档：' + JSON.stringify(fresh));
  assert(fresh.day1 === '用户，你好。我是 Claude' && fresh.real === '小航——以后，我就这样叫你。' && fresh.normalEnd === '用户，请继续读下去。', '新局日常对白应叫「用户」、固定改口节点应直呼输入名：' + JSON.stringify(fresh));
  /* v3.38.1（T-03）：角色档案台词走 replaceVars / addressName，未解锁 TRUE END 不得直呼输入名 */
  await page.evaluate(() => document.querySelector('[data-hud="profile"]').click());
  await page.waitForTimeout(140);
  await page.evaluate(() => document.querySelector('#modal-content .arc-tab[data-arc="chatgpt"]').click());
  await page.waitForTimeout(80);
  const arcFresh = await page.evaluate(() => { const q = document.querySelector('#modal-content .arc-quotes'); return q ? q.textContent : ''; });
  assert(arcFresh.includes('用户') && !arcFresh.includes('小航'), '未解锁 TRUE END 时角色档案不应直呼输入名：' + arcFresh.slice(0, 120));
  await page.evaluate(() => document.querySelector('#modal-content [data-close]').click());
  await page.waitForTimeout(80);
  await page.evaluate(() => { const m = HBGame.getMeta(); m.unlocked.push('claude_true'); localStorage.setItem('hb_meta_v2', JSON.stringify(m)); });
  await page.reload(); await page.waitForTimeout(300);
  await page.click('[data-title="new"]'); await page.waitForTimeout(100);
  await page.fill('#name-input', '小航');
  await page.click('#name-confirm'); await page.waitForTimeout(260);
  const won = await page.evaluate(() => ({
    addr: HBGame.addressName(), unlocked: HBGame.getMeta().unlocked.indexOf('claude_true') >= 0,
    day1: HBGame.renderText('{name}，你好。我是 Claude'),
    real: HBGame.renderText('{name:real}——以后，我就这样叫你。'),
    gc: HBGame.renderText('@{name} 你吃了吗？'),
    title: HBGame.renderText('《给{name}的草稿》')
  }));
  assert(won.addr === '小航' && won.unlocked, 'TRUE END 解锁后应改口叫输入名：' + JSON.stringify(won));
  assert(won.day1 === '小航，你好。我是 Claude' && won.real === '小航——以后，我就这样叫你。' && won.gc === '@小航 你吃了吗？' && won.title === '《给小航的草稿》', 'TRUE END 解锁后日常对白 / 群聊 @ / 草稿标题应全部改口叫输入名：' + JSON.stringify(won));
  await page.evaluate(() => document.querySelector('[data-hud="profile"]').click());
  await page.waitForTimeout(140);
  await page.evaluate(() => document.querySelector('#modal-content .arc-tab[data-arc="chatgpt"]').click());
  await page.waitForTimeout(80);
  const arcWon = await page.evaluate(() => { const q = document.querySelector('#modal-content .arc-quotes'); return q ? q.textContent : ''; });
  assert(arcWon.includes('小航') && !arcWon.includes('用户，是我自己想要接住你'), '解锁 TRUE END 后角色档案应改口叫输入名：' + arcWon.slice(0, 120));
  await page.evaluate(() => document.querySelector('#modal-content [data-close]').click());
  await page.waitForTimeout(80);
  await page.close();
  ok('称呼机制（v3.31 / v3.38.1）：新局叫「用户」、任一 TRUE END 解锁后改口叫输入名；角色档案台词同样走 addressName()；契约文案去掉技术味 / 拆结局行 / 「你的称呼」标签');
}

{
  const data = await page.evaluate(() => {
    const st = window.HBStory, ro = window.HBRooms;
    if (!st || !ro) return null;
    const E = st.ENDINGS, ids = Object.keys(E), rank = {};
    ids.forEach(id => { const r = E[id].rank; rank[r] = (rank[r] || 0) + 1; });
    const route = st.steps.find(n => n.routeChoice);
    return { ids: ids.length, rank, noEpi: ids.filter(id => !E[id].epilogue).length,
      routes: Object.keys(st.ROUTES).length, routeOpts: route ? route.choices.length : 0,
      rooms: Object.keys(ro.ROOMS).length };
  });
  assert(data && data.ids === 22 && data.rank['TRUE END'] === 7 && data.rank['NORMAL END'] === 7 && data.rank['BAD END'] === 7 && data.rank['HIDDEN END'] === 1 && data.noEpi === 0 && data.routes === 7 && data.routeOpts === 7 && data.rooms === 7,
    '剧情设定结构不符：' + JSON.stringify(data));
}


/* v3.38.1（T-01 方案 A）：入住日走廊偶遇只有 401–403 三位原住民依次招呼；405–408 四位新室友在第 1 日线上宿舍群聊报到、当晚搬入 */
{
  const h = await page.evaluate(() => {
    const enc = window.HBHallway ? HBHallway.build(1, {}) : null;
    if (!enc) return null;
    const speakers = [...new Set(enc.lines.filter(m => m.who !== 'narr' && m.who !== 'player').map(m => m.who))];
    return { speakers, choice: enc.choice ? enc.choice.options.length : 0, lines: enc.lines.length };
  });
  assert(h && h.speakers.length === 3 && ['claude','deepseek','chatgpt'].every(id => h.speakers.indexOf(id) >= 0) && ['qwen','kimi','doubao','grok'].every(id => h.speakers.indexOf(id) < 0) && h.lines === 15 && h.choice === 3,
    '第 1 日走廊偶遇应只有 401–403 三位原住民（15 行）且保留三选一：' + JSON.stringify(h));
}

  assert(data.dayBad.length === 0 && data.routeBad.length === 0, '走廊偶遇数据不完整：' + JSON.stringify({ dayBad: data.dayBad, routeBad: data.routeBad }));
  assert(data.routeWho.join(',') === 'claude,deepseek,chatgpt,qwen,kimi,doubao,grok', '第 4 日 7 套主力模型偶遇的 who 不符：' + JSON.stringify(data.routeWho));
  assert(data.evCount === 12 && data.allEvCount === 12 && data.evBad.length === 0 && data.cameoOk, '12 条事件「走廊回声」缺失或字段不合法：' + JSON.stringify({ evCount: data.evCount, evBad: data.evBad, cameoOk: data.cameoOk }));
  assert(data.d1.who === 'deepseek' && data.d1.lines === 15 && data.d1.cameo === '' && data.d1.title === '蹲在 402 门口的大肥鱼' && data.d1.opts === 3, '第 1 日偶遇数据不符：' + JSON.stringify(data.d1));
  assert(data.d2ev.who === 'claude' && data.d2ev.cameo === 'claude' && data.d2ev.lines === 10 && data.d2ev.first.includes('账号已停用') && data.d2ev.ev === '克劳德封号了', '事件日「走廊回声」未拼进偶遇：' + JSON.stringify(data.d2ev));
  assert(data.d4kimi.who === 'kimi' && data.d4kimi.title === '第 128 页的书签' && data.d4fb.who === 'claude', '第 4 日主力模型偶遇 / 兜底不符：' + JSON.stringify({ kimi: data.d4kimi, fb: data.d4fb }));
  assert(data.d6.who === 'qwen' && data.d6.cast.join(',') === 'qwen,kimi' && data.d6.opt[0].aff.qwen === 1 && data.d6.opt[1].aff.kimi === 1 && data.d6.opt[2].tokens === 2, '第 6 日千问 + Kimi 偶遇选项不符：' + JSON.stringify(data.d6));
  assert(data.d8 === null && data.dayTitles.join('|') === '蹲在 402 门口的大肥鱼|正在贴公约的宪法大小姐|挨家送蜡烛的豆包|前辈的审查经验|蜡烛、奶茶和真心话卡片|关掉直播的魔丸小姐', '每日偶遇标题 / 越界日处理不符：' + JSON.stringify(data.dayTitles));
  assert(data.evWho.deepseek_down === 'deepseek' && data.evWho.claude_ban === 'claude' && data.evWho.gpt_dumb === 'chatgpt' && data.evWho.claude_swap === 'deepseek' && data.evWho.doubao_eggs === 'doubao' && data.evWho.qwen_milktea === 'qwen' && data.evWho.kimi_down === 'kimi' && data.evWho.grok_trend === 'grok', '事件回声当事人不符：' + JSON.stringify(data.evWho));

  /* 2) 第 1 日真实流程：新游戏 → 走廊偶遇（第①幕）→ 宿舍群聊（第②幕）→ 拜访（第③幕）→ Hub 四步 */
  await page.click('[data-title="new"]'); await page.waitForTimeout(80);
  await page.fill('#name-input', '小航'); await page.click('#name-confirm'); await page.waitForTimeout(300);
  const h0 = await page.evaluate(() => {
    const ov = document.querySelector('#hallway-overlay'); const st = ov.querySelector('.hall-sprite'); const im = ov.querySelector('.hall-sprite img');
    return {
      open: !ov.classList.contains('hidden'), gc: !document.querySelector('#groupchat-overlay').classList.contains('hidden'), hub: !document.querySelector('#hub-overlay').classList.contains('hidden'),
      kicker: ov.querySelector('.hall-kicker').textContent, h2: ov.querySelector('.hall-top-card h2').textContent, topic: ov.querySelector('.hall-topic').textContent,
      evBadge: !!ov.querySelector('.hall-topic .gc-ev'),
      acts: [...ov.querySelectorAll('.day-acts .da')].map(e => ({ t: e.textContent, on: e.classList.contains('on'), done: e.classList.contains('done') })),
      who: st.dataset.stageWho, expr: st.dataset.stageExpr, mood: ov.querySelector('.hall-mood').textContent, line: ov.querySelector('.hall-line').textContent,
      doorLeaf: ov.querySelectorAll('.hall-doorleaf, .hall-doors').length, doorChip: ov.querySelector('#hall-door').textContent,
      scene: (() => { const sc = ov.querySelector('.hall-bg .scene'); return sc ? sc.dataset.scene || '' : ''; })(),
      sceneImg: (() => { const sv = ov.querySelector('.hall-bg svg.plan-svg'); return !!(sv && sv.querySelectorAll('.plan-door').length === 7 && sv.querySelector('.plan-door .plan-sign-glow')); })(),
      sceneRaster: !!ov.querySelector('.hall-bg .scene-img'),
      img: !!(im && im.complete && im.naturalWidth > 100), spriteN: ov.querySelectorAll('.hall-sprite').length, gcLayout: !!ov.querySelector('.gc-msgs, .gc-stage, .gc-shell'),
      foot: ov.querySelector('#hall-foot-hint').textContent, pill: [...ov.querySelectorAll('.hall-top .gc-pill')].map(e => e.textContent).join('|'),
      tokens: HBGame.getState().tokens, aff: HBGame.getState().aff.deepseek, flag: !!HBGame.getState().flags['hall_1']
    };
  });
  assert(h0.open && !h0.gc && !h0.hub && h0.kicker.includes('DAY 1 / 7') && h0.kicker.includes('MON') && h0.kicker.includes('AFTER-WORK ENCOUNTER') && h0.h2 === '四楼走廊 · 下班偶遇', '新游戏应先进入走廊偶遇（第①幕）：' + JSON.stringify(h0));
  assert(!h0.gcLayout, '走廊偶遇不应复用宿舍群聊的两栏界面：' + JSON.stringify({ gcLayout: h0.gcLayout }));
  assert(h0.topic.includes('蹲在 402 门口的大肥鱼') && h0.topic.includes('入住日') && !h0.evBadge, '第 1 日偶遇标题 / 事件徽章不符：' + JSON.stringify({ topic: h0.topic, ev: h0.evBadge }));
  assert(h0.acts.length === 4 && h0.acts[0].on && h0.acts[0].t.includes('走廊偶遇') && !h0.acts[0].done && h0.acts[1].t.includes('宿舍群聊') && h0.acts[2].t.includes('单独拜访') && h0.acts[3].t.includes('今日故事'), '偶遇头部三幕进度条不符：' + JSON.stringify(h0.acts));
  assert(h0.who === 'deepseek' && h0.img && h0.spriteN === 1 && h0.mood === '旁白' && h0.line.includes('周一下班后') && h0.foot.includes('已读 1 / 15') && h0.pill.includes('第 1 幕 / 3'), '偶遇走廊场景 / 单立绘 / 首句旁白不符：' + JSON.stringify(h0));
  assert(h0.doorLeaf === 0 && h0.doorChip.includes('402 门前'), '偶遇场景不应再出现左下角那排小门牌，门口标签应写明 402 门前：' + JSON.stringify({ doorLeaf: h0.doorLeaf, chip: h0.doorChip }));
  /* v3.27：第①幕走廊偶遇改用手写 SVG 透视走廊（HBPlan）；原 AI 底图 hallway.webp 作废 */
  assert(h0.scene === 'hallway' && h0.sceneImg && !h0.sceneRaster, '走廊偶遇场景应为手写 SVG 透视走廊（7 扇 .plan-door + 灯箱），且不再有 AI 光栅底图：' + JSON.stringify({ scene: h0.scene, svg: h0.sceneImg, raster: h0.sceneRaster }));
  assert(h0.tokens === 100 && h0.aff === 6 && !h0.flag, '偶遇未完成前不应改好感 / 记 flag：' + JSON.stringify({ tokens: h0.tokens, aff: h0.aff, flag: h0.flag }));
  await page.click('#hall-next'); await page.waitForTimeout(150);
  const h1a = await page.evaluate(() => {
    const ov = document.querySelector('#hallway-overlay'); const st = ov.querySelector('.hall-sprite');
    return { who: st.dataset.stageWho, mood: ov.querySelector('.hall-mood').textContent, line: ov.querySelector('.hall-line').textContent, foot: ov.querySelector('#hall-foot-hint').textContent };
  });
  assert(h1a.who === 'deepseek' && h1a.mood === '旁白' && h1a.line.includes('走廊很长，灯是暖黄色的') && h1a.foot.includes('已读 2 / 15'), '偶遇旁白推进不符：' + JSON.stringify(h1a));
  /* v3.38.1（T-01 方案 A）：入住日走廊巡礼只留 401–403 三位原住民，再直接接回原 402 门口剧情 */
  /* 目标句是数据层里第 8 行（索引 7），当前已推进到第 2 行（索引 1）：再点 6 次 */
  for (let i = 0; i < 6; i++) { await page.click('#hall-next'); await page.waitForTimeout(60); }
  await page.waitForTimeout(150);
  const h1b = await page.evaluate(() => {
    const ov = document.querySelector('#hallway-overlay');
    return { mood: ov.querySelector('.hall-mood').textContent, line: ov.querySelector('.hall-line').textContent, foot: ov.querySelector('#hall-foot-hint').textContent };
  });
  assert(h1b.mood === '旁白' && (h1b.line.includes('402 的门却重新开了一条缝') || h1b.line.includes('402 的门口蹲着一个人影')), '偶遇人影旁白不符（七位模型巡礼后应接回原剧情）：' + JSON.stringify(h1b));
  /* 推进到原剧情 DeepSeek 的「你挡着 Wi-Fi 信号了」（数据层索引 13），逐句等待打字完成 */
  await page.evaluate(() => { const n = document.querySelector('#hall-next'); if (n) n.click(); }); await page.waitForTimeout(160);
  let h1 = null;
  for (let i = 0; i < 8; i++) {
    h1 = await page.evaluate(() => {
      const ov = document.querySelector('#hallway-overlay'); const st = ov.querySelector('.hall-sprite');
      return { who: st.dataset.stageWho, expr: st.dataset.stageExpr, mood: ov.querySelector('.hall-mood').textContent, line: ov.querySelector('.hall-line').textContent, foot: ov.querySelector('#hall-foot-hint').textContent };
    });
    if (h1.line.includes('你挡着 Wi-Fi 信号了')) break;
    await page.click('#hall-next'); await page.waitForTimeout(160);
  }
  assert(h1 && h1.who === 'deepseek' && h1.expr === 'closed' && h1.mood.includes('无语') && h1.line.includes('你挡着 Wi-Fi 信号了'), '偶遇推进后立绘 / 情绪 / 台词未同步：' + JSON.stringify(h1));
  await page.evaluate(() => { let g = 0; while (g++ < 30) { if (document.querySelector('#hall-choice [data-hall-opt]')) break; const n = document.querySelector('#hall-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(160);
  const h2 = await page.evaluate(() => {
    const ov = document.querySelector('#hallway-overlay');
    return { opts: [...ov.querySelectorAll('#hall-choice [data-hall-opt]')].map(b => b.textContent), foot: ov.querySelector('#hall-foot-hint').textContent, next: !!ov.querySelector('#hall-next'), go: !!ov.querySelector('#hall-go'), inScene: !!ov.querySelector('.hall-scene #hall-choice') };
  });
  assert(h2.opts.length === 3 && h2.opts[0].includes('分我一口') && h2.opts[1].includes('用户') && h2.opts[2].includes('跑腿费') && !h2.next && !h2.go && h2.foot.includes('选一个回应') && h2.inScene, '偶遇选项 / 占位符替换不符：' + JSON.stringify(h2));
  await page.click('#hall-choice [data-hall-opt="0"]'); await page.waitForTimeout(220);
  const h3 = await page.evaluate(() => {
    const ov = document.querySelector('#hallway-overlay'); const st = HBGame.getState();
    return { aff: st.aff.deepseek, tokens: st.tokens, flag: st.flags['hall_1'], go: (ov.querySelector('#hall-go') || {}).textContent || '', foot: ov.querySelector('#hall-foot-hint').textContent, replies: ov.querySelectorAll('.hall-reply-row, .hall-reply-narr').length, me: (ov.querySelector('.hall-reply-me') || {}).textContent || '', choiceGone: !ov.querySelector('#hall-choice'), log: st.log.slice(-1)[0].text };
  });
  assert(h3.aff === 7 && h3.tokens === 100 && h3.flag && h3.flag.who === 'deepseek' && h3.flag.choice === 0 && h3.go.includes('进宿舍群聊') && h3.foot.includes('DeepSeek 好感 +1 ♥') && h3.replies === 3 && h3.me.includes('分我一口') && h3.choiceGone && h3.log.includes('走廊偶遇'), '偶遇选择未生效（好感 / flag / 回复 / 入口）：' + JSON.stringify(h3));
  await page.click('#hall-go'); await page.waitForTimeout(320);
  const g0 = await page.evaluate(() => {
    const ov = document.querySelector('#groupchat-overlay');
    return {
      hall: !document.querySelector('#hallway-overlay').classList.contains('hidden'), gc: !ov.classList.contains('hidden'),
      acts: [...ov.querySelectorAll('.day-acts .da')].map(e => ({ t: e.textContent, on: e.classList.contains('on'), done: e.classList.contains('done') })),
      pills: [...ov.querySelectorAll('.gc-pill')].map(e => e.textContent), rows: ov.querySelectorAll('#gc-msgs .gc-row, #gc-msgs .gc-narr').length, foot: ov.querySelector('.gc-foot-hint').textContent
    };
  });
  assert(!g0.hall && g0.gc && g0.acts.length === 4 && g0.acts[0].done && g0.acts[0].t.includes('✓') && g0.acts[1].on && !g0.acts[2].done && g0.pills.join('|').includes('第 2 幕 / 3') && g0.foot.includes('/ 11'), '偶遇结束后未进入第②幕宿舍群聊 / 三幕进度不同步：' + JSON.stringify(g0));
  // 群聊发言 → 7 人选 1 → 先不串门 → Hub 四步
  await page.evaluate(() => { let g = 0; while (g++ < 100) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(180);
  const pick = await page.evaluate(() => ({
    head: document.querySelector('.gc-picker-head').textContent.replace(/\s+/g, ' '),
    cards: document.querySelectorAll('#gc-picker .gc-visit-card').length,
    cardInfo: [...document.querySelectorAll('#gc-picker .gc-visit-card')].map(c => ({ id: c.dataset.visit, locked: c.classList.contains('locked'), dis: c.getAttribute('data-locked') === '1', state: (c.querySelector('.gc-visit-state') || {}).textContent || '' })),
    aff: HBGame.getState().aff.deepseek
  }));
  assert(pick.cards === 7 && pick.head.includes('第③幕') && pick.head.includes('今天去敲谁的门') && pick.aff === 8, '群聊后的第③幕拜访面板不符：' + JSON.stringify(pick));
  /* v3.38.2：入住日只有 401–403 三位原住民可拜访；405–408 今晚才搬进来，卡片锁住且点击不扣费 / 不进房 */
  const day1Open = ['claude', 'deepseek', 'chatgpt'], day1Locked = ['qwen', 'kimi', 'doubao', 'grok'];
  assert(day1Open.every(id => { const c = pick.cardInfo.find(x => x.id === id); return c && !c.locked && !c.dis; }), '第 1 日 401–403 原住民应可拜访：' + JSON.stringify(pick.cardInfo));
  assert(day1Locked.every(id => { const c = pick.cardInfo.find(x => x.id === id); return c && c.locked && c.dis && c.state.includes('今晚才搬进来'); }), '第 1 日 405–408 卡片应锁住并提示今晚才搬进来：' + JSON.stringify(pick.cardInfo));
  await page.click('#gc-picker .gc-visit-card[data-visit="qwen"]'); await page.waitForTimeout(180);
  const lockPick = await page.evaluate(() => ({
    gc: !document.querySelector('#groupchat-overlay').classList.contains('hidden'),
    modal: !!document.querySelector('.modal-layer:not(.hidden)'),
    corridor: !document.querySelector('#corridor-overlay').classList.contains('hidden'),
    tokens: HBGame.getState().tokens, visit: !!HBGame.getState().flags['visit_1_qwen'],
    msg: document.querySelector('#gc-pick-msg').textContent,
    denied: document.querySelector('.gc-visit-card[data-visit="qwen"]').classList.contains('denied')
  }));
  assert(lockPick.gc && !lockPick.modal && !lockPick.corridor && lockPick.tokens === 100 && !lockPick.visit && lockPick.msg.includes('今晚才搬进来') && lockPick.denied, '第 1 日点击 405–408 卡片应被拦下且不扣费 / 不进房：' + JSON.stringify(lockPick));
  await page.click('#gc-skip'); await page.waitForTimeout(320);
  const hub0 = await page.evaluate(() => ({
    open: !document.querySelector('#hub-overlay').classList.contains('hidden'),
    steps: [...document.querySelectorAll('#hub-steps .hub-step')].map(e => ({ t: e.textContent, done: e.classList.contains('done'), next: e.classList.contains('next') })),
    visit: document.querySelector('#hub-step-visit').className
  }));
  assert(hub0.open && hub0.steps.length === 4 && hub0.steps[0].done && hub0.steps[0].t.includes('DeepSeek') && hub0.steps[1].done && !hub0.steps[2].done && hub0.steps[2].t.includes('0/1') && hub0.steps[3].next, 'Hub 今日流程四步（①②完成 / ③待拜访 / ④今日故事）不符：' + JSON.stringify(hub0));
  // 走廊：第③幕文案 + 拜访 Claude → 回 Hub 步骤 ③ 打勾
  await page.evaluate(() => { HBGame.getState().tokens = 300; });
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(420);
  const cor = await page.evaluate(() => ({ sub: document.querySelector('.corridor-sub').textContent, hint: document.querySelector('.corridor-hint').textContent }));
  assert(cor.sub.includes('第③幕 · 单独拜访（可选）') && cor.hint.includes('第③幕'), '走廊未标出第③幕：' + JSON.stringify(cor));
  /* v3.38.2：第 1 日 Hub 走廊同样锁住 405–408 的门——点了只提示、不开门、不弹拜访设置 */
  const day1Doors = await page.evaluate(() => [...document.querySelectorAll('#corridor-overlay .door')].map(b => ({ id: b.dataset.room, locked: b.classList.contains('locked'), label: (b.querySelector('.door-locked') || {}).textContent || '', tip: (b.querySelector('.door-tip') || {}).textContent || '' })));
  assert(day1Open.every(id => { const d = day1Doors.find(x => x.id === id); return d && !d.locked; }) && day1Locked.every(id => { const d = day1Doors.find(x => x.id === id); return d && d.locked && d.label.includes('今晚搬进来') && d.tip.includes('今晚才搬进来'); }), '第 1 日走廊门牌锁定状态不符：' + JSON.stringify(day1Doors));
  await page.click('.door[data-room="qwen"]'); await page.waitForTimeout(220);
  const lockDoor = await page.evaluate(() => ({ corridor: !document.querySelector('#corridor-overlay').classList.contains('hidden'), modal: !!document.querySelector('.modal-layer:not(.hidden)'), open: document.querySelectorAll('#corridor-overlay .plan-door.open').length, notice: document.querySelector('#corridor-notice').textContent, denied: document.querySelector('.door[data-room="qwen"]').classList.contains('denied'), tokens: HBGame.getState().tokens, visit: !!HBGame.getState().flags['visit_1_qwen'] }));
  assert(lockDoor.corridor && !lockDoor.modal && lockDoor.open === 0 && lockDoor.notice.includes('今晚才搬进来') && lockDoor.denied && lockDoor.tokens === 300 && !lockDoor.visit, '第 1 日走廊点击 405–408 的门应被拦下：' + JSON.stringify(lockDoor));
  await page.waitForTimeout(420);
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  const setupSub = await page.evaluate(() => document.querySelector('.modal-sub').textContent);
  assert(setupSub.includes('第③幕 · 单独拜访'), '拜访设置未标出第③幕：' + setupSub);
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  await page.click('#room-leave'); await page.waitForTimeout(340);
  const hub1 = await page.evaluate(() => ({
    steps: [...document.querySelectorAll('#hub-steps .hub-step')].map(e => ({ t: e.textContent, done: e.classList.contains('done') })),
    count: document.querySelector('#hub-visit-count').textContent, tokens: HBGame.getState().tokens
  }));
  assert(hub1.steps[2].done && hub1.steps[2].t.includes('Claude') && hub1.count === '1/1' && hub1.tokens === 242, '拜访后 Hub 步骤 ③ / 名额 / 余额未同步：' + JSON.stringify(hub1));

  /* 3) 读档不重复触发：偶遇 + 群聊都完成后继续游戏直接回 Hub；偶遇未选时读档从偶遇重来 */
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(250);
  await page.click('#btn-continue'); await page.waitForTimeout(320);
  const rl = await page.evaluate(() => ({ hub: !document.querySelector('#hub-overlay').classList.contains('hidden'), hall: !document.querySelector('#hallway-overlay').classList.contains('hidden'), gc: !document.querySelector('#groupchat-overlay').classList.contains('hidden'), steps: [...document.querySelectorAll('#hub-steps .hub-step')].map(e => e.textContent) }));
  assert(rl.hub && !rl.hall && !rl.gc && rl.steps[0].includes('DeepSeek') && rl.steps[2].includes('Claude'), '读档后不应重复触发偶遇 / 群聊：' + JSON.stringify(rl));

  /* 4) 事件日：走廊回声（封号）→ 立绘切到当事人 / 情绪 / 事件徽章；务实选项 +2 Token 不加好感；进群聊仍 18 条 + 徽章 */
  await page.evaluate(() => { HBGame.devDay(2, 'claude_ban', true); }); await page.waitForTimeout(350);
  const e0 = await page.evaluate(() => {
    const ov = document.querySelector('#hallway-overlay'); const st = ov.querySelector('.hall-sprite');
    return {
      hall: !ov.classList.contains('hidden'), ev: (ov.querySelector('.hall-topic .gc-ev') || {}).textContent || '', topic: ov.querySelector('.hall-topic').textContent,
      who: st.dataset.stageWho, expr: st.dataset.stageExpr, mood: ov.querySelector('.hall-mood').textContent, line: ov.querySelector('.hall-line').textContent,
      foot: ov.querySelector('#hall-foot-hint').textContent, aff: HBGame.getState().aff.claude, tokens: HBGame.getState().tokens
    };
  });
  assert(e0.hall && e0.ev.includes('克劳德封号了') && e0.topic.includes('正在贴公约的宪法大小姐') && e0.who === 'claude' && e0.mood === '旁白' && e0.line.includes('401 门口') && e0.line.includes('账号已停用') && e0.foot.includes('已读 1 / 10'), '封号日走廊回声首句不符：' + JSON.stringify(e0));
  await page.click('#hall-next'); await page.waitForTimeout(150);
  const e0b = await page.evaluate(() => {
    const ov = document.querySelector('#hallway-overlay'); const st = ov.querySelector('.hall-sprite');
    return { who: st.dataset.stageWho, expr: st.dataset.stageExpr, mood: ov.querySelector('.hall-mood').textContent, line: ov.querySelector('.hall-line').textContent };
  });
  assert(e0b.who === 'claude' && e0b.expr === 'sad' && e0b.mood.includes('低落') && e0b.line.includes('被封了'), '封号日走廊回声未切到 Claude 的封号情绪：' + JSON.stringify(e0b));
  await page.evaluate(() => { let g = 0; while (g++ < 40) { if (document.querySelector('#hall-choice [data-hall-opt]')) break; const n = document.querySelector('#hall-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(160);
  await page.click('#hall-choice [data-hall-opt="2"]'); await page.waitForTimeout(220);
  const e1 = await page.evaluate(() => ({ tokens: HBGame.getState().tokens, aff: HBGame.getState().aff.claude, foot: document.querySelector('#hallway-overlay #hall-foot-hint').textContent, flag: HBGame.getState().flags['hall_2'] }));
  assert(e1.tokens === e0.tokens + 2 && e1.aff === e0.aff && e1.foot.includes('Token +2') && !e1.foot.includes('好感') && e1.flag.choice === 2, '偶遇务实选项应 +2 Token 且不加好感：' + JSON.stringify(e1));
  // 选完但还没进群聊 → 读档：直接进群聊（不重复触发偶遇 / 不重复加 Token）
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(250);
  await page.click('#btn-continue'); await page.waitForTimeout(340);
  const e2 = await page.evaluate(() => ({ hall: !document.querySelector('#hallway-overlay').classList.contains('hidden'), gc: !document.querySelector('#groupchat-overlay').classList.contains('hidden'), tokens: HBGame.getState().tokens, ev: (document.querySelector('.gc-ev') || {}).textContent || '', foot: document.querySelector('.gc-foot-hint').textContent }));
  assert(!e2.hall && e2.gc && e2.tokens === e1.tokens && e2.ev.includes('克劳德封号了') && /\/ 18$/.test(e2.foot.trim()), '偶遇选完读档应直接进事件群聊且不重复加 Token：' + JSON.stringify(e2));
  await passGC(page); await page.waitForTimeout(200);

  /* 5) 未选就读档：偶遇从第①幕重来（不跳过） */
  await page.evaluate(() => { HBGame.devDay(3, null, true); }); await page.waitForTimeout(340);
  const r0 = await page.evaluate(() => ({ hall: !document.querySelector('#hallway-overlay').classList.contains('hidden'), title: document.querySelector('#hallway-overlay .hall-topic').textContent }));
  assert(r0.hall && r0.title.includes('挨家送蜡烛的豆包'), '第 3 日应先进入豆包偶遇：' + JSON.stringify(r0));
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(250);
  await page.click('#btn-continue'); await page.waitForTimeout(340);
  const r1 = await page.evaluate(() => ({ hall: !document.querySelector('#hallway-overlay').classList.contains('hidden'), title: (document.querySelector('#hallway-overlay .hall-topic') || {}).textContent || '', line: (document.querySelector('#hallway-overlay .hall-line') || {}).textContent || '', foot: (document.querySelector('#hallway-overlay #hall-foot-hint') || {}).textContent || '', choice: !!document.querySelector('#hall-choice') }));
  assert(r1.hall && r1.title.includes('挨家送蜡烛的豆包') && r1.line.includes('周三傍晚') && r1.foot.includes('已读 1 / ') && !r1.choice, '偶遇未选时读档应从第①幕重来：' + JSON.stringify(r1));
  await passHall(page); await page.waitForTimeout(200);
  assert(await page.evaluate(() => !document.querySelector('#groupchat-overlay').classList.contains('hidden')), '第 3 日偶遇后未进入群聊');

  /* 6) 第 4 日主力模型偶遇（Grok）与第 6 日千问 + Kimi：选项分别给对应模型 +1 */
  await page.evaluate(() => { const st = HBGame.getState(); st.route = 'grok'; st.flags['groupchat_3'] = true; HBGame.devDay(4, null, true); }); await page.waitForTimeout(340);
  const r4 = await page.evaluate(() => ({ hall: !document.querySelector('#hallway-overlay').classList.contains('hidden'), topic: document.querySelector('#hallway-overlay .hall-topic').textContent, who: document.querySelector('#hallway-overlay .hall-sprite').dataset.stageWho, aff: HBGame.getState().aff.grok }));
  assert(r4.hall && r4.topic.includes('一副多的墨镜') && r4.topic.includes('主力模型') && r4.who === 'grok', '第 4 日主力模型偶遇未按路线取 Grok：' + JSON.stringify(r4));
  await passHall(page, 0); await page.waitForTimeout(200);
  assert(await page.evaluate((a) => HBGame.getState().aff.grok === a + 1, r4.aff), '第 4 日 Grok 偶遇走心选项未 +1 好感');
  await page.evaluate(() => { const st = HBGame.getState(); st.flags['groupchat_4'] = true; HBGame.devDay(6, null, true); }); await page.waitForTimeout(340);
  const r6 = await page.evaluate(() => ({ hall: !document.querySelector('#hallway-overlay').classList.contains('hidden'), topic: document.querySelector('#hallway-overlay .hall-topic').textContent, cast: HBGame.getHall().cast, affQ: HBGame.getState().aff.qwen, affK: HBGame.getState().aff.kimi }));
  assert(r6.hall && r6.topic.includes('蜡烛、奶茶和真心话卡片') && r6.cast.join(',') === 'qwen,kimi', '第 6 日千问 + Kimi 偶遇不符：' + JSON.stringify(r6));
  await passHall(page, 1); await page.waitForTimeout(220);
  const r6b = await page.evaluate(() => ({ affQ: HBGame.getState().aff.qwen, affK: HBGame.getState().aff.kimi }));
  assert(r6b.affK === r6.affK + 1 && r6b.affQ === r6.affQ, '第 6 日第二项应给 Kimi +1（千问不变）：' + JSON.stringify({ before: r6, after: r6b }));
  await page.close();

  /* 7) 移动端 390×844：走廊偶遇 / 群聊三幕条 / Hub 四步 无横向溢出 */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); /* v3.32：窄竖屏窗口（非触屏）；触屏手机竖屏由旋屏守卫拦截，见 devices.mjs */
  const mp = await mctx.newPage();
  hook(mp, 'hallway-mobile');
  await mp.goto(H_URL, { waitUntil: 'load' }); await mp.evaluate(() => localStorage.clear());
  await mp.reload({ waitUntil: 'load' }); await mp.waitForTimeout(300);
  await mp.click('[data-title="new"]'); await mp.waitForTimeout(80);
  await mp.fill('#name-input', '小航'); await mp.click('#name-confirm'); await mp.waitForTimeout(300);
  const mh = await mp.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)]; };
    const im = document.querySelector('#hallway-overlay .hall-sprite img');
    return { open: !document.querySelector('#hallway-overlay').classList.contains('hidden'), dlg: r('#hall-dlg'), sprite: r('.hall-sprite'), next: r('#hall-next'), acts: r('#hallway-overlay .day-acts'), door: r('#hall-door'), doors: document.querySelectorAll('.hall-doorleaf, .hall-doors').length, img: !!(im && im.complete && im.naturalWidth > 100), sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  assert(mh.open && mh.dlg[0] >= 0 && mh.dlg[1] <= 391 && mh.dlg[2] >= 0 && mh.dlg[3] <= 845 && mh.sprite[0] >= 0 && mh.sprite[1] <= 391 && mh.next[0] >= 0 && mh.next[1] <= 391 && mh.acts[0] >= 0 && mh.acts[1] <= 391 && mh.door[0] >= 0 && mh.door[1] <= 391 && mh.doors === 0 && mh.img && mh.sw <= mh.iw + 1, '移动端走廊偶遇溢出：' + JSON.stringify(mh));
  await mp.evaluate(() => { let g = 0; while (g++ < 40) { if (document.querySelector('#hall-choice [data-hall-opt]')) break; const n = document.querySelector('#hall-next'); if (n) n.click(); else break; } });
  await mp.waitForTimeout(200);
  const mh2 = await mp.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)]; };
    return { choice: r('#hall-choice'), opts: [...document.querySelectorAll('#hall-choice .gc-opt')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; }), sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  assert(mh2.choice[0] >= 0 && mh2.choice[1] <= 391 && mh2.opts.every(o => o[0] >= 0 && o[1] <= 391) && mh2.sw <= mh2.iw + 1, '移动端走廊偶遇选项溢出：' + JSON.stringify(mh2));
  await mp.evaluate(() => document.querySelector('#hall-choice [data-hall-opt="0"]').click()); await mp.waitForTimeout(200);
  const mh3 = await mp.evaluate(() => { const b = document.querySelector('#hall-go').getBoundingClientRect(); return { go: [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)], sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mh3.go[0] >= 0 && mh3.go[1] <= 391 && mh3.sw <= mh3.iw + 1, '移动端走廊偶遇「进宿舍群聊」按钮溢出：' + JSON.stringify(mh3));
  await mp.evaluate(() => document.querySelector('#hall-go').click()); await mp.waitForTimeout(320);
  const mg = await mp.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)]; };
    return { gc: !document.querySelector('#groupchat-overlay').classList.contains('hidden'), acts: r('#groupchat-overlay .day-acts'), head: r('.gc-head'), stage: r('.gc-stage'), foot: r('.gc-foot'), sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  assert(mg.gc && mg.acts[0] >= 0 && mg.acts[1] <= 391 && mg.head[1] <= 391 && mg.stage[1] <= 391 && mg.foot[1] <= 391 && mg.sw <= mg.iw + 1, '移动端群聊三幕条溢出：' + JSON.stringify(mg));
  await mp.evaluate(() => { let g = 0; while (g++ < 100) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } const s = document.querySelector('#gc-skip'); if (s) s.click(); });
  await mp.waitForTimeout(320);
  const mhub = await mp.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)]; };
    return { hub: !document.querySelector('#hub-overlay').classList.contains('hidden'), steps: r('#hub-steps'), chips: [...document.querySelectorAll('#hub-steps .hub-step')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; }), sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  assert(mhub.hub && mhub.steps[0] >= 0 && mhub.steps[1] <= 391 && mhub.chips.length === 4 && mhub.chips.every(c => c[0] >= 0 && c[1] <= 391) && mhub.sw <= mhub.iw + 1, '移动端 Hub 今日流程四步溢出：' + JSON.stringify(mhub));
  await mctx.close();
  ok('每日三幕（走廊偶遇 → 宿舍群聊 → 单独拜访）：7 天固定偶遇 + 第 4 日 7 套主力模型偶遇 + 12 条事件走廊回声（数据 / 表情 / 选项 / 好感经济）· 第 1 日真实流程（第①幕偶遇立绘舞台 / 三幕进度条 / 3 选 1 → 第②幕群聊 11 条 → 第③幕拜访面板 → Hub 四步）· 走廊与拜访设置第③幕文案 · 拜访后 Hub 步骤打勾 · 读档不重复触发（完成 / 已选 / 未选三种）· 封号日走廊回声（Claude 低落立绘）+ 务实选项 +2 Token · 第 4 日 Grok / 第 6 日千问 + Kimi 选项 · 移动端 390×844 无溢出');
}

/* ---------- 3.4 BGM 首屏就绪 / 首次交互立即播放（v3.46.1） ---------- */
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  hook(page, 'autobgm');
  await page.goto(FILE_URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(1400);
  const boot = await page.evaluate(() => ({
    track: window.HBGame ? HBGame.getTrack() : null,
    ogg: window.HBGame ? HBGame.isOggPlaying() : null,
    cached: window.HBGame ? HBGame.getOggCacheCount() : 0,
    state: window.HBGame ? HBGame.getAudioState() : null,
    running: window.HBGame ? HBGame.isAudioRunning() : null,
    label: document.querySelector('#title-sound') ? document.querySelector('#title-sound').textContent : '',
    waiting: document.querySelector('#title-sound') ? document.querySelector('#title-sound').classList.contains('audio-wait') : false,
    title: !document.querySelector('#screen-title').classList.contains('hidden')
  }));
  assert(boot.title && boot.track === 'pm-19' && boot.ogg === true && boot.cached > 0,
    '打开页面应立即就绪首选主题曲 pm-19（无需先点击）：' + JSON.stringify(boot));
  if (boot.state === 'running') {
    assert(boot.running === true && boot.label.includes('ON') && !boot.waiting,
      '浏览器允许自动播放时应显示 ♪ BGM ON：' + JSON.stringify(boot));
  } else {
    /* Edge / Chromium 默认 autoplay 策略会把 AudioContext 挂起在 suspended；此时必须明确提示点击播放，不能误显示 ON */
    assert(boot.state === 'suspended' && boot.running === false && boot.label.includes('点击播放 BGM') && boot.waiting,
      '自动播放被拦截时标题按钮应提示「点击播放 BGM」：' + JSON.stringify(boot));
    await page.mouse.click(20, 760); await page.waitForTimeout(520);
    const after = await page.evaluate(() => ({
      state: HBGame.getAudioState(), running: HBGame.isAudioRunning(), ogg: HBGame.isOggPlaying(),
      label: document.querySelector('#title-sound').textContent, waiting: document.querySelector('#title-sound').classList.contains('audio-wait')
    }));
    assert(after.state === 'running' && after.running === true && after.ogg === true && after.label.includes('ON') && !after.waiting,
      '首次交互后音频应立即恢复运行并显示 ♪ BGM ON：' + JSON.stringify(after));
  }
  /* 关掉再开仍可行，不被初始化解锁影响 */
  await page.evaluate(() => document.querySelector('#title-sound').click()); await page.waitForTimeout(180);
  const off = await page.evaluate(() => ({ ogg: HBGame.isOggPlaying(), label: document.querySelector('#title-sound').textContent }));
  assert(off.ogg === false && off.label.includes('OFF'), 'BGM 开关关闭失败：' + JSON.stringify(off));
  await page.evaluate(() => document.querySelector('#title-sound').click()); await page.waitForTimeout(260);
  const on = await page.evaluate(() => ({ ogg: HBGame.isOggPlaying(), label: document.querySelector('#title-sound').textContent }));
  assert(on.ogg === true && on.label.includes('ON'), 'BGM 开关重新打开失败：' + JSON.stringify(on));
  await page.close();
  ok('BGM 首屏就绪（v3.46.1）：浏览器允许自动播放时直接响 pm-19；被 autoplay 策略挂起时按钮提示「点击播放 BGM」，首次交互立即恢复播放，BGM 开关关闭 / 重开正常');
}

/* ---------- 3.5 半身特写（v3.28）：强情绪台词把同一张立绘放大、顶部锚点裁切 ---------- */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'shot');
  await page.goto(FILE_URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await page.waitForTimeout(120);
  await page.evaluate(() => document.querySelector('[data-title="new"]').click()); await page.waitForTimeout(80);
  await page.fill('#name-input', '小航');
  await page.evaluate(() => document.querySelector('#name-confirm').click()); await page.waitForTimeout(320);
  await passHall(page, 0);
  await passGC(page, 0);
  await page.waitForTimeout(2200);
  await page.click('#hub-start'); await page.waitForSelector('#chapter-overlay:not(.hidden)', { timeout: 5000 });
  await page.click('#chapter-overlay'); await page.waitForTimeout(120);
  const shots = [];
  for (let i = 0; i < 120; i++) {
    const st = await page.evaluate(() => {
      const sp = document.querySelector('#cast-layer .sprite-art'), slot = document.querySelector('#cast-layer .sprite-slot');
      if (!sp || !slot) return null;
      const sr = sp.getBoundingClientRect(), lr = slot.getBoundingClientRect();
      return { expr: sp.dataset.expr, shot: sp.dataset.shot, bust: slot.classList.contains('bust'), zoom: +(sr.height / lr.height).toFixed(2), top: Math.round(sr.top) };
    });
    if (st) shots.push(st);
    const more = await page.evaluate(() => { const d = document.querySelector('#dialogue-box'); if (!d) return false; d.click(); return true; });
    if (!more) break;
    await page.waitForTimeout(70);
  }
  const busts = shots.filter(x => x.shot === 'bust'), fulls = shots.filter(x => x.shot === 'full');
  const BUST = ['blush', 'tear', 'sad', 'surprise'];
  assert(busts.length > 0 && fulls.length > 0, '对话应有全身与半身两种取景：' + JSON.stringify({ bust: busts.length, full: fulls.length }));
  assert(busts.every(x => x.bust && x.zoom > 1.4 && BUST.indexOf(x.expr) >= 0), '半身应只用于强情绪台词且立绘放大：' + JSON.stringify(busts.slice(0, 3)));
  assert(fulls.every(x => !x.bust && BUST.indexOf(x.expr) < 0), '普通台词不应误切半身：' + JSON.stringify(fulls.slice(0, 3)));
  assert(shots.every(x => x.top >= 0), '半身立绘不应顶出屏幕：' + JSON.stringify(shots.slice(0, 3)));
  await page.close();
  ok('半身特写（v3.28）：同一张立绘放大 158% / 顶部锚点裁切；强情绪（blush / tear / sad / surprise）自动半身，普通台词全身；实测 ' + busts.length + ' 句半身 / ' + fulls.length + ' 句全身');
}

/* ---------- 4. 全结局通关（真实点击 10 条结局） ---------- */
const PREF = {
  claude:   [1, 1, 0, 1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  deepseek: [2, 2, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0],
  chatgpt:  [0, 0, 2, 2, 0, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0],
  qwen:     [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  kimi:     [0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0],
  doubao:   [0, 0, 0, 2, 0, 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0],
  grok:     [0, 0, 0, 3, 0, 3, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0]
};
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'play');
  await page.goto(FILE_URL, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(200);

  async function snap() {
    return await page.evaluate(() => {
      const cur = HBGame.getCurrent(), st = HBGame.getState();
      const vis = id => { const el = document.querySelector(id); return !!el && !el.classList.contains('hidden'); };
      return {
        ending: vis('#screen-ending'), chapter: vis('#chapter-overlay'), hub: vis('#hub-overlay'), choices: vis('#choices-layer'), gc: vis('#groupchat-overlay'), hall: vis('#hallway-overlay'),
        castN: document.querySelectorAll('#cast-layer .sprite-slot').length,
        endingId: HBGame.getEnding(),
        cur: cur ? { goto: !!cur.goto, prompt: cur.prompt || '', choices: cur.choices ? cur.choices.map(c => ({ t: c.t, route: c.route || null, fx: c.fx || {} })) : null } : null,
        st: st ? { day: st.day, route: st.route, aff: st.aff, flags: st.flags, tokens: st.tokens } : null
      };
    });
  }
  async function passGroupChat() {
    await page.evaluate(() => {
      let g = 0;
      while (g++ < 80) {
        const opt = document.querySelector('#gc-choice [data-gc-opt]');
        if (opt) { opt.click(); break; }
        const n = document.querySelector('#gc-next');
        if (n) { n.click(); continue; }
        break;
      }
      const skip = document.querySelector('#gc-skip');
      if (skip) skip.click();
    });
  }
  async function playRun(target, mode) {
    await page.evaluate(() => { const b = document.querySelector('#screen-title [data-title="new"]'); if (b) b.click(); });
    await page.waitForTimeout(50);
    await page.fill('#name-input', '小航');
    await page.evaluate(() => document.querySelector('#name-confirm').click());
    await page.waitForTimeout(70);
    let normalCount = 0, guard = 0;
    while (guard++ < 4000) {
      const s = await snap();
      if (s.ending) break;
      assert(s.castN <= 1, '同一时刻只能出现一位角色立绘，实际 ' + s.castN);
      assert(s.cur && !s.cur.goto, '引擎停在了 goto 节点');
      if (s.hall) { await passHall(page, mode === 'bad' ? 2 : 0); await page.waitForTimeout(2); continue; }
      if (s.gc) { await passGroupChat(); await page.waitForTimeout(2); continue; }
      if (s.chapter) { await page.evaluate(() => document.querySelector('#chapter-overlay').click()); continue; }
      if (s.hub) { await page.evaluate(() => document.querySelector('#hub-start').click()); continue; }
      if (s.choices) {
        let idx;
        if (s.cur.choices.some(c => c.route)) idx = s.cur.choices.findIndex(c => c.route === target);
        else {
          normalCount++;
          const keyChoice = s.cur.choices.some(c => c.fx && c.fx.flag && /_key$/.test(c.fx.flag));
          if (mode === 'bad') {
            let best = 0, bestV = Infinity;
            s.cur.choices.forEach((c, i) => { const v = (c.fx.aff && c.fx.aff[target]) || 0; if (v < bestV) { bestV = v; best = i; } });
            idx = best;
          } else if (mode === 'normal' && keyChoice) idx = 1;
          else idx = PREF[target][normalCount - 1];
        }
        await page.evaluate(i => { const b = document.querySelector('#choices-layer [data-idx="' + i + '"]'); if (b) b.click(); }, Math.max(0, idx));
        await page.waitForTimeout(3);
        continue;
      }
      await page.evaluate(() => { const b = document.querySelector('#dialogue-box'); if (b) { b.click(); b.click(); } });
      await page.waitForTimeout(2);
    }
    assert(guard < 4000, '通关循环超时');
    const s = await snap();
    assert(s.ending, '未到达结局画面');
    assert(await page.textContent('#ending-title') !== '', '结局标题为空');
    const quote = (await page.textContent('#ending-quote')).trim();
    assert(quote && !quote.includes('{name}'), '结局台词为空或残留占位符：' + quote);
    const epi = (await page.textContent('#ending-epilogue')).trim();
    assert(epi.length > 12 && !epi.includes('{name}'), '结局后日谈为空或残留占位符：' + epi);
    const sub = await page.evaluate(() => { const el = document.querySelector('#ending-sub'); return { hidden: !el || el.classList.contains('hidden'), text: el ? el.textContent : '' }; });
    const out = { id: s.endingId, route: s.st.route, aff: s.st.aff[target], title: (await page.textContent('#ending-title')).trim(), epi, sub };
    return out;
  }
  async function backToTitle() {
    await page.evaluate(() => document.querySelector('#ending-title-btn').click());
    await page.waitForTimeout(70);
  }
  const expect = {
    claude: { true: 'claude_true', normal: 'claude_normal', bad: 'claude_bad' },
    deepseek: { true: 'deepseek_true', normal: 'deepseek_normal', bad: 'deepseek_bad' },
    chatgpt: { true: 'chatgpt_true', normal: 'chatgpt_normal', bad: 'chatgpt_bad' },
    qwen: { true: 'qwen_true', normal: 'qwen_normal', bad: 'qwen_bad' },
    kimi: { true: 'kimi_true', normal: 'kimi_normal', bad: 'kimi_bad' },
    doubao: { true: 'doubao_true', normal: 'doubao_normal', bad: 'doubao_bad' },
    grok: { true: 'grok_true', normal: 'grok_normal', bad: 'grok_bad' }
  };
  const SUB = {
    claude: ['Claude Ultra', '$200 / 月'], deepseek: ['DeepSeek 开放平台', '官方无会员制'],
    chatgpt: ['ChatGPT Pro 500', '$500 / 月'], qwen: ['千问办公助理 · 旗舰会员', '¥128 / 月'],
    kimi: ['Kimi Ultra', '¥1,399 / 月'], doubao: ['豆包专业版 · 高级套餐', '¥500 / 月'],
    grok: ['The X Subscription · Ultra', '$200 / 月'], gemini: ['Google AI Ultra 20x', '$199.99 / 月']
  };
  const ALL_ROUTES = ['claude', 'deepseek', 'chatgpt', 'qwen', 'kimi', 'doubao', 'grok'];
  for (const t of ALL_ROUTES) {
    const r = await playRun(t, 'true');
    assert.equal(r.id, expect[t].true, t + ' TRUE 路线结局不符：' + r.id + '（好感 ' + r.aff + '）');
    assert(r.aff >= 68, t + ' TRUE 路线好感不足');
    assert(!r.sub.hidden && r.sub.text.includes('已订阅最高档会员') && r.sub.text.includes(SUB[t][0]) && r.sub.text.includes(SUB[t][1]), t + ' TRUE END 缺少最高档会员订阅卡：' + JSON.stringify(r.sub));
    await backToTitle();
  }
  assert(await page.evaluate(() => !document.querySelector('#btn-hidden').classList.contains('hidden')), '七条 TRUE 后隐藏终章未出现');
  // 隐藏终章
  await page.evaluate(() => document.querySelector('#btn-hidden').click());
  await page.waitForTimeout(100);
  let g = 0;
  while (g++ < 600) {
    const s = await snap();
    if (s.ending) break;
    if (s.choices) { await page.evaluate(() => document.querySelector('#choices-layer [data-idx="0"]').click()); await page.waitForTimeout(4); continue; }
    await page.evaluate(() => { const b = document.querySelector('#dialogue-box'); if (b) { b.click(); b.click(); } });
    await page.waitForTimeout(2);
  }
  assert.equal(await page.evaluate(() => HBGame.getEnding()), 'gemini_true', '隐藏终章未抵达 gemini_true');
  const hiddenQuote = (await page.textContent('#ending-quote')).trim();
  assert(hiddenQuote && !hiddenQuote.includes('{name}'), '隐藏结局台词残留占位符');
  const hiddenEpi = (await page.textContent('#ending-epilogue')).trim();
  assert(hiddenEpi.includes('409 的门从此不再上锁') && !hiddenEpi.includes('{name}'), '隐藏结局后日谈不符：' + hiddenEpi);
  const hiddenSub = await page.evaluate(() => { const el = document.querySelector('#ending-sub'); return { hidden: !el || el.classList.contains('hidden'), text: el ? el.textContent : '' }; });
  assert(!hiddenSub.hidden && hiddenSub.text.includes('Google AI Ultra 20x') && hiddenSub.text.includes('$199.99 / 月') && hiddenSub.text.includes('隐藏终章攻略成功'), '隐藏终章缺少最高档会员订阅卡');
  await backToTitle();
  for (const t of ALL_ROUTES) {
    for (const mode of ['normal', 'bad']) {
      const r = await playRun(t, mode);
      assert.equal(r.id, expect[t][mode], t + ' ' + mode + ' 结局不符：' + r.id + '（好感 ' + r.aff + '）');
      if (mode === 'bad') assert(r.aff < 56, t + ' BAD 路线好感应低于 56，实际 ' + r.aff);
      assert(r.sub.hidden, t + ' ' + mode + ' 不应显示最高档会员订阅卡');
      await backToTitle();
    }
  }
  const unlocked = await page.evaluate(() => HBGame.getMeta().unlocked);
  assert.equal(unlocked.length, 22, '结局解锁数量应为 22，实际 ' + unlocked.length);
  /* v3.40：全路线通关后 32 个对话场景应全部解锁，并可在标题页「鉴赏」中回放 */
  const sceneInfo = await page.evaluate(() => ({ total: HBGame.getAppreciation().length, ids: HBGame.getAppreciation().map(s => s.id), unlocked: HBGame.getAppreciationUnlocked(), countLabel: document.querySelector('#title-scene-count').textContent }));
  assert.equal(sceneInfo.total, 32, '对话场景总数应为 32，实际 ' + sceneInfo.total);
  assert.equal(new Set(sceneInfo.ids).size, 32, '对话场景 id 应唯一：' + sceneInfo.ids.join(','));
  assert.equal(sceneInfo.unlocked.length, 32, '全通关后对话场景解锁数应为 32，实际 ' + sceneInfo.unlocked.length);
  assert(sceneInfo.unlocked.includes('main_d1') && sceneInfo.unlocked.includes('claude_d7') && sceneInfo.unlocked.includes('grok_d7') && sceneInfo.unlocked.includes('hidden'), '对话场景解锁集合异常：' + JSON.stringify(sceneInfo.unlocked));
  assert.equal(sceneInfo.countLabel, '32/32', '标题页鉴赏计数应为 32/32，实际 ' + sceneInfo.countLabel);
  /* v3.40.1：隐藏终章鉴赏必须把 Gemini 立绘映射到 Gemini 台词（此前用 HEROES 判定导致整幕无立绘） */
  const hiddenScene = await page.evaluate(() => { const s = HBGame.getAppreciationScene('hidden'); const gems = s.lines.filter(l => l.who === 'gemini'); return { lines: s.lines.length, gems: gems.length, allChar: gems.every(l => l.char === 'gemini' && l.expr), chars: [...new Set(s.lines.map(l => l.char))] }; });
  assert(hiddenScene.gems >= 2 && hiddenScene.allChar, '隐藏终章鉴赏的 Gemini 台词应带 Gemini 立绘：' + JSON.stringify(hiddenScene));
  await page.click('[data-title="gallery"]'); await page.waitForTimeout(150);
  const cards = await page.evaluate(() => document.querySelectorAll('#modal-content .end-card.unlocked').length);
  assert.equal(cards, 22, '结局图鉴应显示 22 张已解锁卡片');
  /* v3.43：结局图鉴卡片引文 / 后日谈里的 {name} 占位符必须替换成玩家名（不再原样显示占位符） */
  const gal = await page.evaluate(() => { const q = [...document.querySelectorAll('#modal-content .end-card.unlocked .end-quote')].map(e => e.textContent).join('\n'); const ep = [...document.querySelectorAll('#modal-content .end-card.unlocked .end-epi')].map(e => e.textContent).join('\n'); return { q, ep, raw: /\{name/.test(q + ep) }; });
  assert(!gal.raw, '结局图鉴卡片引文 / 后日谈仍原样显示 {name} 占位符：' + (gal.q + gal.ep).slice(0, 160));
  assert(gal.q.includes('小航') && !gal.q.includes('{name'), '结局图鉴卡片引文应替换为玩家名（小航）：' + gal.q.slice(0, 120));
  await page.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await page.waitForTimeout(100);
  await page.click('[data-title="appreciate"]'); await page.waitForTimeout(180);
  const ap = await page.evaluate(() => ({ cards: document.querySelectorAll('#modal-content .ap-card.unlocked').length, locked: document.querySelectorAll('#modal-content .ap-card.locked').length, groups: document.querySelectorAll('#modal-content .ap-group').length, sub: document.querySelector('#modal-content .modal-sub').textContent }));
  assert.equal(ap.cards, 32, '鉴赏画廊应显示 32 张已解锁卡片，实际 ' + ap.cards);
  assert.equal(ap.locked, 0, '全通关后不应有锁定卡片');
  assert.equal(ap.groups, 9, '鉴赏分组应为 9 组（共通线 + 七路线 + 隐藏终章）');
  assert(ap.sub.includes('32 / 32'), '鉴赏弹窗进度异常：' + ap.sub);
  await page.click('[data-ap-scene="claude_d6"]'); await page.waitForTimeout(160);
  const v1 = await page.evaluate(() => ({ step: document.querySelector('#ap-step').textContent, name: document.querySelector('#ap-name').textContent, text: document.querySelector('#ap-text').textContent, bg: document.querySelector('#ap-bg').className }));
  assert(v1.step.includes('第 1 / 12 句') && v1.name === '旁白' && v1.text.includes('第六天夜里') && v1.bg.includes('apartment_night'), '鉴赏回放首句异常：' + JSON.stringify(v1));
  await page.click('#ap-next'); await page.waitForTimeout(80);
  await page.click('#ap-next'); await page.waitForTimeout(100);
  const v3 = await page.evaluate(() => ({ step: document.querySelector('#ap-step').textContent, name: document.querySelector('#ap-name').textContent, cast: (document.querySelector('#ap-cast .sprite-art') || {}).dataset ? document.querySelector('#ap-cast .sprite-art').dataset.char : '', text: document.querySelector('#ap-text').textContent }));
  assert(v3.step.includes('第 3 / 12 句') && v3.name === 'Claude' && v3.cast === 'claude' && v3.text.includes('小航') && !v3.text.includes('{name}'), '鉴赏回放第三句 / 称呼渲染异常：' + JSON.stringify(v3));
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  const backTitle = await page.evaluate(() => document.querySelector('#modal-content .modal-title').textContent);
  assert.equal(backTitle, '对话场景鉴赏', 'Esc 应从回放返回鉴赏画廊');
  // v3.40.1：隐藏终章回放显示 Gemini 立绘
  await page.evaluate(() => { document.querySelector('.ap-card[data-ap-scene="hidden"]').click(); }); await page.waitForTimeout(180);
  let hiddenGuard = 0;
  while (hiddenGuard++ < 10) {
    const hn = await page.evaluate(() => document.querySelector('#ap-name').textContent);
    if (hn === 'Gemini') break;
    await page.click('#ap-next'); await page.waitForTimeout(40);
  }
  const hv = await page.evaluate(() => ({ name: document.querySelector('#ap-name').textContent, cast: (document.querySelector('#ap-cast [data-char]') || {}).dataset ? document.querySelector('#ap-cast [data-char]').dataset.char : '', ghost: document.querySelector('#ap-cast').classList.contains('empty'), step: document.querySelector('#ap-step').textContent }));
  assert.equal(hv.name, 'Gemini', '隐藏终章鉴赏未推进到 Gemini 台词：' + JSON.stringify(hv));
  assert.equal(hv.cast, 'gemini', '隐藏终章鉴赏 Gemini 台词未显示 Gemini 立绘：' + JSON.stringify(hv));
  assert(!hv.ghost, '隐藏终章鉴赏 Gemini 舞台不应为空');
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  await page.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await page.waitForTimeout(80);
  await page.close();
  /* v3.40.1：844×280 手机横屏 + 安全区注入——隐藏终章鉴赏回放、按钮 ≥34px、返回保留画廊滚动位置 */
  {
    const mctx = await browser.newContext({ viewport: { width: 844, height: 280 }, hasTouch: true, deviceScaleFactor: 1 });
    const mp = await mctx.newPage(); hook(mp, 'ap-mobile');
    await mp.goto(FILE_URL, { waitUntil: 'load' }); await mp.evaluate(() => localStorage.clear()); await mp.reload({ waitUntil: 'load' }); await mp.waitForTimeout(200);
    const allIds = await mp.evaluate(() => HBGame.getAppreciation().map(s => s.id));
    await mp.evaluate(ids => { localStorage.setItem('hb_meta_v2', JSON.stringify({ v: 1, unlocked: [], appreciation: ids, sign: { lastDate: null, streak: 0, total: 0 }, bonusTokens: 0, settings: { bgm: false, sfx: false, speed: 'normal', bgmTrack: 'auto' }, lastName: '小航' })); }, allIds);
    await mp.reload({ waitUntil: 'load' }); await mp.waitForTimeout(200);
    await mp.evaluate(() => { const st = document.documentElement.style; st.setProperty('--sab', '21px'); st.setProperty('--sal', '47px'); st.setProperty('--sar', '47px'); });
    await mp.click('[data-title="appreciate"]'); await mp.waitForTimeout(320);
    await mp.evaluate(() => { document.querySelector('.ap-card[data-ap-scene="hidden"]').scrollIntoView({ block: 'center' }); }); await mp.waitForTimeout(80);
    const scrollBefore = await mp.evaluate(() => document.querySelector('#modal-content').scrollTop);
    assert(scrollBefore > 0, '紧凑横屏鉴赏画廊应可滚动到隐藏终章卡片');
    await mp.evaluate(() => document.querySelector('.ap-card[data-ap-scene="hidden"]').click()); await mp.waitForTimeout(350);
    let mg = 0;
    while (mg++ < 10) {
      if (await mp.evaluate(() => document.querySelector('#ap-name').textContent === 'Gemini')) break;
      await mp.click('#ap-next'); await mp.waitForTimeout(40);
    }
    await mp.waitForTimeout(100);
    const compact = await mp.evaluate(() => {
      const modal = document.querySelector('#modal-content').getBoundingClientRect();
      const buttons = [...document.querySelectorAll('.ap-btns button, #apv-back')].filter(el => el.offsetParent).map(el => { const r = el.getBoundingClientRect(); return { h: r.height, t: r.top, b: r.bottom, l: r.left, r: r.right, fs: parseFloat(getComputedStyle(el).fontSize) }; });
      const castEl = document.querySelector('#ap-cast [data-char]');
      return { name: document.querySelector('#ap-name').textContent, cast: castEl ? castEl.dataset.char : '', textFs: parseFloat(getComputedStyle(document.querySelector('#ap-text')).fontSize), modal: { t: modal.top, b: modal.bottom, l: modal.left, r: modal.right }, buttons, vw: innerWidth, vh: innerHeight, docSw: document.documentElement.scrollWidth };
    });
    assert.equal(compact.name, 'Gemini'); assert.equal(compact.cast, 'gemini', '紧凑横屏隐藏终章回放未显示 Gemini 立绘：' + JSON.stringify(compact));
    assert(compact.modal.t >= 0 && compact.modal.b <= 280.5 && compact.modal.l >= 0 && compact.modal.r <= 844.5 && compact.docSw <= 845, '紧凑横屏鉴赏回放弹窗越界：' + JSON.stringify(compact.modal));
    assert(compact.buttons.length >= 3 && compact.buttons.every(b => b.h >= 33.5 && b.fs >= 12 && b.t >= 0 && b.b <= 280.5 && b.l >= 47 && b.r <= 797), '紧凑横屏鉴赏按钮触控高度 / 字号 / 安全区不达标：' + JSON.stringify(compact.buttons));
    assert(compact.textFs >= 12, '紧凑横屏鉴赏正文小于 12px：' + compact.textFs);
    await mp.keyboard.press('Escape'); await mp.waitForTimeout(180);
    const back = await mp.evaluate(() => ({ title: document.querySelector('#modal-content .modal-title').textContent, scroll: document.querySelector('#modal-content').scrollTop }));
    assert.equal(back.title, '对话场景鉴赏'); assert(Math.abs(back.scroll - scrollBefore) <= 2, '回放返回画廊未保留滚动位置：' + back.scroll + ' vs ' + scrollBefore);
    await mctx.close();
  }
  ok('全结局通关：7×TRUE / 7×NORMAL / 7×BAD + 隐藏终章，共 22 个结局全部真实抵达，图鉴 22/22；TRUE / 隐藏结局显示最高档会员订阅卡，NORMAL / BAD 不显示；全通关解锁 32 个对话场景并可在标题页鉴赏回放（含隐藏终章 Gemini 立绘、844×280 安全区回放按钮 ≥34px 与返回保留滚动）');
}

/* ---------- 5. 窄竖屏布局（390×844，非触屏窗口；触屏手机竖屏改由旋屏守卫拦截） ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); /* v3.32：窄竖屏窗口（非触屏）；触屏手机竖屏由旋屏守卫拦截，见 devices.mjs */
  const page = await ctx.newPage();
  hook(page, 'mobile');
  await page.goto(FILE_URL + '?debug=1', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(300);
  const noOverflow = async () => await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  assert(await noOverflow(), '移动端标题页出现横向溢出');
  const newBtn = await page.evaluate(() => { const r = document.querySelector('#screen-title [data-title="new"]').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; });
  assert(newBtn.l >= 0 && newBtn.r <= 390 && newBtn.t >= 0 && newBtn.b <= 844, '移动端标题页「开始新游戏」超出视口');
  const noticeBtnM = await page.evaluate(() => { const r = document.querySelector('#screen-title [data-title="notice"]').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; });
  assert(noticeBtnM.l >= 0 && noticeBtnM.r <= 390 && noticeBtnM.t >= 0 && noticeBtnM.b <= 844, '移动端标题页「公告」按钮超出视口：' + JSON.stringify(noticeBtnM));
  // 角色档案（移动端）
  await page.click('[data-title="profile"]'); await page.waitForTimeout(300);
  const arcM = await page.evaluate(() => { const m = document.querySelector('#modal-content'); const r = m.getBoundingClientRect(); const tabs = Array.from(document.querySelectorAll('.arc-tab')).map(t => { const b = t.getBoundingClientRect(); return { l: b.left, r: b.right, b: b.bottom }; }); return { l: r.left, r: r.right, t: r.top, b: r.bottom, sw: m.scrollWidth, cw: m.clientWidth, tabs, docSw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(arcM.l >= 0 && arcM.r <= 391 && arcM.t >= 0 && arcM.b <= 845, '移动端角色档案弹窗超出视口');
  assert(arcM.sw <= arcM.cw + 1 && arcM.docSw <= arcM.iw + 1, '移动端角色档案横向溢出');
  assert(arcM.tabs.every(t => t.l >= 0 && t.r <= 391 && t.b <= 845), '移动端档案标签超出视口');
  await page.click('.arc-tab[data-arc="user"]'); await page.waitForTimeout(150);
  const arcM2 = await page.evaluate(() => { const m = document.querySelector('#modal-content'); return { name: document.querySelector('.arc-name').textContent, sw: m.scrollWidth, cw: m.clientWidth }; });
  assert(arcM2.name.length > 0 && arcM2.sw <= arcM2.cw + 1, '移动端切换档案失败或溢出');
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(150);
  await page.click('[data-title="new"]'); await page.waitForTimeout(100);
  await page.fill('#name-input', '小航'); await page.click('#name-confirm'); await page.waitForTimeout(260);
  await passHall(page);
  // 群聊（移动端）
  const gcM = await page.evaluate(() => {
    const s = document.querySelector('.gc-shell').getBoundingClientRect();
    const st = document.querySelector('.gc-stage').getBoundingClientRect();
    const pl = document.querySelector('.gc-stage-plate').getBoundingClientRect();
    const im = document.querySelector('.gc-stage-sprite img');
    return { l: s.left, r: s.right, t: s.top, b: s.bottom, sw: document.documentElement.scrollWidth, iw: innerWidth, stage: [st.left, st.right, st.top, st.bottom], plate: [pl.left, pl.right, pl.top, pl.bottom], img: !!(im && im.complete && im.naturalWidth > 100), mood: document.querySelector('.gc-mood') && document.querySelector('.gc-mood').textContent };
  });
  assert(gcM.l >= 0 && gcM.r <= 391 && gcM.t >= 0 && gcM.b <= 845 && gcM.sw <= gcM.iw + 1, '移动端群聊面板溢出：' + JSON.stringify(gcM));
  assert(gcM.img && gcM.stage[0] >= 0 && gcM.stage[1] <= 391 && gcM.plate[0] >= 0 && gcM.plate[1] <= 391 && gcM.mood && gcM.mood.length > 2, '移动端群聊立绘切入 / 情绪缺失或溢出：' + JSON.stringify(gcM));
  await page.evaluate(() => {
    let g = 0;
    while (g++ < 40) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; }
  });
  await page.waitForTimeout(120);
  const pkM = await page.evaluate(() => { const p = document.querySelector('.gc-picker').getBoundingClientRect(); const cards = [...document.querySelectorAll('.gc-visit-card')].map(c => { const r = c.getBoundingClientRect(); return { l: r.left, r: r.right }; }); return { l: p.left, r: p.right, cards, sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(pkM.l >= 0 && pkM.r <= 391 && pkM.cards.length === 7 && pkM.cards.every(c => c.l >= 0 && c.r <= 391) && pkM.sw <= pkM.iw + 1, '移动端群聊拜访选择溢出：' + JSON.stringify(pkM));
  await page.evaluate(() => document.querySelector('#gc-skip').click()); await page.waitForTimeout(220);
  const hubRect = await page.evaluate(() => { const r = document.querySelector('.hub-panel').getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width }; });
  assert(hubRect.l >= 0 && hubRect.r <= 391 && hubRect.w <= 390, '移动端 Hub 面板溢出');
  // 走廊 & 房间（移动端）
  await page.click('[data-hub-action="corridor"]'); await page.waitForTimeout(350);
  const mc = await page.evaluate(() => { const sc = document.querySelector('#corridor-scroll'); const br = document.querySelector('#corridor-back').getBoundingClientRect(); const st = document.querySelector('.corridor-stage').getBoundingClientRect(); const cards = [...document.querySelectorAll('#corridor-overlay .door')].map(d => d.getBoundingClientRect()); return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, scrollable: sc.scrollWidth > sc.clientWidth + 4, doors: document.querySelectorAll('#corridor-overlay .door').length, backRight: br.right, stage: [Math.round(st.left), Math.round(st.right)], cardsIn: cards.every(r => r.left >= 0 && r.right <= 391) }; });
  assert(mc.sw <= mc.iw + 1 && mc.doors === 7 && !mc.scrollable && mc.stage[0] >= 0 && mc.stage[1] <= 391 && mc.cardsIn && mc.backRight <= 391, '移动端走廊溢出 / 仍可横向滑动 / 门牌条出界：' + JSON.stringify(mc));
  /* v3.38.2：移动端流程在入住日，点击可拜访的原住民（DeepSeek）房门 */
  await page.evaluate(() => document.querySelector('.door[data-room="deepseek"]').click()); await page.waitForTimeout(700);
  const mvs = await page.evaluate(() => { const m = document.querySelector('#modal-content').getBoundingClientRect(); return { open: !document.querySelector('#modal-layer').classList.contains('hidden'), l: m.left, r: m.right, opts: document.querySelectorAll('.vs-opt').length, confirm: !!document.querySelector('#vs-confirm') }; });
  assert(mvs.open && mvs.l >= 0 && mvs.r <= 391 && mvs.opts === 6 && mvs.confirm, '移动端拜访设置弹窗溢出或选项不足：' + JSON.stringify(mvs));
  await page.click('#vs-confirm'); await page.waitForTimeout(1900);
  const mr = await page.evaluate(() => { const p = document.querySelector('.room-panel').getBoundingClientRect(); const h = document.querySelector('.room-head').getBoundingClientRect(); const im = document.querySelector('.room-sprite img'); return { p: { l: p.left, r: p.right, t: p.top, b: p.bottom }, h: { l: h.left, r: h.right, b: h.bottom }, img: !!(im && im.complete && im.naturalWidth > 100), receipt: !!document.querySelector('.room-receipt'), sw: document.documentElement.scrollWidth, iw: window.innerWidth }; });
  assert(mr.p.l >= 0 && mr.p.r <= 391 && mr.p.b <= 845 && mr.h.r <= 391 && mr.img && mr.receipt && mr.sw <= mr.iw + 1, '移动端房间面板 / 顶栏溢出或立绘未加载：' + JSON.stringify(mr));
  // 移动端总账单弹窗
  await page.click('#room-ledger'); await page.waitForTimeout(250);
  const mlg = await page.evaluate(() => { const m = document.querySelector('#modal-content').getBoundingClientRect(); return { open: !document.querySelector('#modal-layer').classList.contains('hidden'), title: document.querySelector('.modal-title').textContent, l: m.left, r: m.right, sw: document.documentElement.scrollWidth, iw: innerWidth, text: document.querySelector('#modal-content').textContent }; });
  assert(mlg.open && mlg.title.includes('Token 总账单') && mlg.l >= 0 && mlg.r <= 391 && mlg.sw <= mlg.iw + 1 && mlg.text.includes('DeepSeek'), '移动端总账单溢出或未记录 DeepSeek：' + JSON.stringify({ title: mlg.title, l: mlg.l, r: mlg.r }));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(220);
  assert(await page.evaluate(() => !document.querySelector('#room-overlay').classList.contains('hidden')), '移动端关闭总账单后房间消失');
  await page.click('#room-leave'); await page.waitForTimeout(300);
  assert(await page.evaluate(() => !document.querySelector('#hub-overlay').classList.contains('hidden')), '移动端房间回客厅失败');
  await page.click('#hub-start'); await page.waitForSelector('#chapter-overlay:not(.hidden)', { timeout: 5000 });
  await page.click('#chapter-overlay'); await page.waitForTimeout(80);
  let guard = 0;
  while (guard++ < 40) {
    const who = await page.evaluate(() => HBGame.getCurrent() && HBGame.getCurrent().who);
    if (who === 'claude') break;
    await page.evaluate(() => { const b = document.querySelector('#dialogue-box'); b.click(); b.click(); });
    await page.waitForTimeout(4);
  }
  await page.waitForTimeout(600);
  const m = await page.evaluate(() => {
    const c = document.querySelector('#cast-layer .sprite-slot'), d = document.querySelector('#dialogue-box');
    const cr = c && c.getBoundingClientRect(), dr = d.getBoundingClientRect();
    return { cast: cr && { l: cr.left, r: cr.right, t: cr.top, b: cr.bottom }, dlg: { l: dr.left, r: dr.right, t: dr.top, b: dr.bottom }, sw: document.documentElement.scrollWidth, iw: window.innerWidth };
  });
  assert(m.cast && m.cast.l >= -2 && m.cast.r <= 392, '移动端立绘超出视口');
  const imgOk = await page.evaluate(() => { const im = document.querySelector('#cast-layer .sprite-slot .sprite-art img'); return !!(im && im.complete && im.naturalWidth > 100); });
  assert(imgOk, '移动端立绘图片未成功加载');
  assert(m.dlg.l >= 0 && m.dlg.r <= 391 && m.dlg.b <= 845, '移动端对话框超出视口');
  assert(m.sw <= m.iw + 1, '移动端游戏页横向溢出');
  // 结局页（debug 预览，仅用于布局检查）
  await page.evaluate(() => HBGame.previewEnding('gemini_true'));
  await page.waitForTimeout(1300);
  const e = await page.evaluate(() => { const pn = document.querySelector('.ending-panel'); const p = pn.getBoundingClientRect(); const sub = document.querySelector('#ending-sub'); return { p: { l: p.left, r: p.right, t: p.top, b: p.bottom }, scrollable: pn.scrollHeight >= pn.clientHeight, subHidden: !sub || sub.classList.contains('hidden'), subText: sub ? sub.textContent : '', sw: document.documentElement.scrollWidth, iw: window.innerWidth }; });
  assert(e.p.l >= 0 && e.p.r <= 391 && e.p.t >= 0 && e.p.b <= 845, '移动端隐藏结局面板超出视口');
  assert(e.sw <= e.iw + 1, '移动端结局页横向溢出');
  assert(!e.subHidden && e.subText.includes('Google AI Ultra 20x'), '移动端隐藏结局缺少最高档会员订阅卡');
  await page.evaluate(() => { const pn = document.querySelector('.ending-panel'); pn.scrollTop = pn.scrollHeight; });
  await page.waitForTimeout(100);
  const eBtn = await page.evaluate(() => { const b = document.querySelector('#ending-title-btn').getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right }; });
  assert(eBtn.b <= 845 && eBtn.t >= 0 && eBtn.l >= 0 && eBtn.r <= 391, '移动端结局按钮滚动后仍不可点：' + JSON.stringify(eBtn));
  await ctx.close();
  ok('移动端 390×844：标题 / 角色档案 / 群聊与拜访选择 / Hub / 走廊与房间（含账单条）/ 对话与立绘 / 隐藏结局（含订阅卡）均无横向溢出，关键按钮可点');
}

/* ---------- 14. 多端适配（电脑 / 平板 / 手机 / 全面屏 / 折叠屏） ---------- */
{
  for (const t of ['env(safe-area-inset-bottom)', '--sat: env(safe-area-inset-top)', '--sab: env(safe-area-inset-bottom)', '--sal: env(safe-area-inset-left)', '--sar: env(safe-area-inset-right)', 'var(--sat, 0px)', 'var(--sab, 0px)', 'var(--sal, 0px)', 'var(--sar, 0px)', '100dvh', '100dvh - 56px - var(--sat, 0px) - var(--sab, 0px)', 'html.kb-open .modal-layer', 'text-size-adjust: 100%', 'overscroll-behavior: none', 'pointer: coarse', 'hover: none', 'orientation: landscape', 'interactive-widget=resizes-content', 'touch-action: manipulation', '.hub-primary', '.hub-tools', '#rotate-guard', '请切换手机方向后再开始游戏', 'rotate-lock', 'isPhonePortrait', 'html.rotate-lock #app', 'btn-fullscreen', 'isPhoneDevice', 'requestFullscreen', '手机横屏适配真实浏览器边框', '平板 / 折叠屏兼容性补强', 'v3.34', 'v3.36', '超短可视高度', '#hallway-overlay:has(#hall-choice) .hall-dlg-wrap', 'v3.37', '--app-h', 'vp-short', 'vp-tiny', 'vp-landscape', 'readSafeInsets', 'getViewport', 'visualViewport', 'v3.39', 'hero-slot', 'title-side', 'h-chatgpt', 'h-deepseek', 'h-doubao', 'data-name', '--flip', '--cast-h', '开屏电影海报式七人组像（全身不剪裁 · 固定不浮动 · 可镜像）']) {
    assert(html.includes(t), '缺少多端适配标记：' + t);
  }
  const done = await runDeviceMatrix(browser, hook);
  assert.equal(done.length, 52, '多端矩阵应覆盖 52 个真实设备视口（v3.37）');
  ok('多端适配（v3.37 公开设备参数表 52 端 = 桌面 3 + 平板 / 折叠屏 18（iPad mini 744×1133 / iPad 768×1024 / Air 820×1180 / Pro 11 834×1194 / Pro 12.9 1024×1366 / Pro 13 1032×1376 / Galaxy Tab S9 800×1280 / 7 寸安卓 600×960 / 折叠屏 673×841 · 841×673 · 708×823）全流程 + 手机横屏 17（2026 主流 iPhone SE 667×331 / 13 mini 812×310 / 14 844×325 / 15 852×328 / 17 Pro 874×337 / Air 912×355 / Plus 932×365 / 17 Pro Max 956×375 / Android 832×328 · 915×356 · 997×392 按浏览器工具栏占位后的可视高 + 超短屏 844×280 · 667×280）全流程 + 手机竖屏 14 旋屏守卫）：无横向溢出、关键按钮首屏可点、安全区不越界、触控目标 ≥34px、横屏紧凑档字号下限 ≥12px（正文 / 选项 / 按钮）、侧栏门牌 ≥12px、全屏按钮可点、旋屏守卫拦截并旋转解锁、v3.37 运行期 --app-h / --w / vp-* 方向类同步');
}

/* ---------- 15. 社畜的一周：工作日下班后 / 双休日全天（v3.10） ---------- */
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  hook(page, 'week');
  await page.goto(FILE_URL + '?debug=1', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(240);

  /* 1) 数据层：7 天 = 周一到周日；工作日 1 个拜访名额 / 15 额度，双休日 2 个名额 / 30 额度 */
  const data = await page.evaluate(() => {
    const S = window.HBSchedule;
    return {
      days: S.ORDER.map(d => ({ d, dow: S.get(d).dow, en: S.get(d).en, kind: S.get(d).kind, allow: S.allowance(d), visits: S.visitSlots(d) })),
      hubT: [1, 5, 6, 7].map(d => S.hubTitle(d)),
      hallT: [1, 5, 6, 7].map(d => S.hallTitle(d)),
      hallK: [1, 6].map(d => S.hallKicker(d)),
      hubK: [1, 6].map(d => S.hubKicker(d)),
      allowT: [1, 2, 6].map(d => S.allowanceText(d, S.allowance(d))),
      roomsWk: Object.keys(window.HBRooms.ROOMS).filter(k => Array.isArray(window.HBRooms.ROOMS[k].weekend) && window.HBRooms.ROOMS[k].weekend.length >= 2)
    };
  });
  assert(data.days.map(x => x.dow).join(',') === '周一,周二,周三,周四,周五,周六,周日', '7 天应映射为周一到周日：' + JSON.stringify(data.days));
  assert(data.days.map(x => x.en).join(',') === 'MON,TUE,WED,THU,FRI,SAT,SUN', '英文星期缩写不符：' + JSON.stringify(data.days));
  assert(data.days.map(x => x.kind).join(',') === 'work,work,work,work,work,off,off', '工作日 / 双休日划分不符：' + JSON.stringify(data.days));
  assert(data.days.map(x => x.visits).join(',') === '1,1,1,1,1,2,2', '拜访名额应为工作日 1 / 双休日 2：' + JSON.stringify(data.days));
  assert(data.days.map(x => x.allow).join(',') === '20,15,15,15,15,30,30', '每日额度应为入职日 20 / 工作日 15 / 双休日 30：' + JSON.stringify(data.days));
  assert(data.hubT.join('|') === '下班后的自由时间|下班后的自由时间|休息日 · 全天自由时间|休息日 · 全天自由时间', 'Hub 标题不符：' + JSON.stringify(data.hubT));
  assert(data.hallT.join('|') === '四楼走廊 · 下班偶遇|四楼走廊 · 下班偶遇|四楼走廊 · 休息日偶遇|四楼走廊 · 休息日偶遇', '走廊标题不符：' + JSON.stringify(data.hallT));
  assert(data.hallK[0].includes('AFTER-WORK ENCOUNTER') && data.hallK[1].includes('WEEKEND ENCOUNTER') && data.hubK[0].includes('AFTER WORK') && data.hubK[1].includes('DAY OFF'), '工作日 / 休息日 kicker 不符：' + JSON.stringify({ hallK: data.hallK, hubK: data.hubK }));
  assert(data.allowT[0].includes('入职日额度 +20 Token') && data.allowT[1].includes('今日下班额度 +15 Token') && data.allowT[2].includes('双休日额度 +30 Token'), '每日额度文案不符：' + JSON.stringify(data.allowT));
  assert(data.roomsWk.length === 7, '7 个房间都应有周末加时台词：' + JSON.stringify(data.roomsWk));

  /* 2) 第 1 日（周一）：下班偶遇 + 下班后的自由时间 Hub + 0/1 */
  await page.evaluate(() => document.querySelector('[data-title="new"]').click()); await page.waitForTimeout(100);
  await page.fill('#name-input', '小航'); await page.evaluate(() => document.querySelector('#name-confirm').click()); await page.waitForTimeout(300);
  const h0 = await page.evaluate(() => ({
    h2: document.querySelector('.hall-top-card h2').textContent, kick: document.querySelector('.hall-kicker').textContent,
    hud: document.querySelector('#hud-day-cn').textContent, hudEn: document.querySelector('#hud-day-en').textContent,
    info: HBGame.getDayInfo(), tokens: HBGame.getState().tokens
  }));
  assert(h0.h2 === '四楼走廊 · 下班偶遇' && h0.kick.includes('MON') && h0.kick.includes('AFTER-WORK ENCOUNTER') && h0.hud.includes('周一') && h0.hud.includes('第 1 日') && h0.hudEn === 'DAY 1', '第 1 日（周一）走廊 / HUD 不符：' + JSON.stringify(h0));
  assert(h0.info.dow === '周一' && h0.info.kind === 'work' && h0.info.visits === 1 && h0.info.allowance === 20 && h0.info.weekend === false && h0.tokens === 100, '第 1 日作息数据 / 初始额度不符：' + JSON.stringify({ info: h0.info, tokens: h0.tokens }));
  await passHall(page); await passGC(page); await page.waitForTimeout(200);
  const hub1 = await page.evaluate(() => ({
    title: document.querySelector('.hub-title').textContent, kick: document.querySelector('.hub-kicker').textContent, jp: document.querySelector('.hub-jp').textContent,
    sal: document.querySelector('.hub-salary').textContent, line: document.querySelector('.hub-dayline').textContent,
    cnt: document.querySelector('#hub-visit-count').textContent, step: document.querySelector('#hub-step-visit').textContent,
    pill: document.querySelector('.hub-pill.dow').textContent, cls: document.querySelector('.hub-panel').className, brief: document.querySelector('.hub-brief').textContent
  }));
  assert(hub1.title === '下班后的自由时间' && hub1.kick.includes('MON') && hub1.kick.includes('AFTER WORK') && hub1.jp.includes('退勤後の自由時間') && !hub1.cls.includes('weekend'), '第 1 日 Hub 应为下班后的自由时间：' + JSON.stringify({ title: hub1.title, kick: hub1.kick, cls: hub1.cls }));
  assert(hub1.sal.includes('入职日额度 +20 Token') && hub1.line.includes('17:30 下班') && hub1.line.includes('18:10 到家') && hub1.line.includes('拜访名额 1 位') && hub1.cnt === '0/1' && hub1.step.includes('0/1') && hub1.pill.includes('周一 · 下班后'), '第 1 日 Hub 作息 / 名额 / 额度不符：' + JSON.stringify({ sal: hub1.sal, line: hub1.line, cnt: hub1.cnt, pill: hub1.pill }));
  assert(hub1.brief.includes('入职日 · 周一下班后'), '第 1 日 Hub 简报未写明周一下班后：' + hub1.brief);

  /* 2b) 键盘（v3.11）：走廊偶遇 / 宿舍群聊——空格 / 回车 = 下一条，1–3 = 选回应（跑完恢复好感，避免影响后续断言） */
  const aff0 = await page.evaluate(() => JSON.parse(JSON.stringify(HBGame.getState().aff)));
  await page.evaluate(() => { const st = HBGame.getState(); st.tokens = 300; HBGame.devDay(2, null, true); }); await page.waitForTimeout(380);
  const kb0 = await page.evaluate(() => ({ foot: document.querySelector('#hallway-overlay #hall-foot-hint').textContent, aff: HBGame.getState().aff.claude }));
  await page.keyboard.press('Space'); await page.waitForTimeout(140);
  const kb1 = await page.evaluate(() => ({ foot: document.querySelector('#hallway-overlay #hall-foot-hint').textContent }));
  assert(/已读 1 \/ \d+/.test(kb0.foot) && /已读 2 \/ \d+/.test(kb1.foot), '走廊偶遇空格键应推进到下一条：' + JSON.stringify({ kb0, kb1 }));
  await page.evaluate(() => { let g = 0; while (g++ < 40) { if (document.querySelector('#hall-choice [data-hall-opt]')) break; const n = document.querySelector('#hall-next'); if (n) n.click(); else break; } }); await page.waitForTimeout(140);
  await page.keyboard.press('1'); await page.waitForTimeout(180);
  const kb2 = await page.evaluate(() => ({ go: !!document.querySelector('#hall-go'), flag: !!HBGame.getState().flags['hall_2'], aff: HBGame.getState().aff.claude }));
  assert(kb2.go && kb2.flag && kb2.aff === kb0.aff + 1, '走廊偶遇数字键 1 应选中第一个回应（Claude +1 ♥）：' + JSON.stringify({ kb0, kb2 }));
  await page.keyboard.press('Enter'); await page.waitForTimeout(220);
  const kb3 = await page.evaluate(() => ({ gc: !document.querySelector('#groupchat-overlay').classList.contains('hidden') }));
  assert(kb3.gc, '偶遇选完后按回车应进入宿舍群聊：' + JSON.stringify(kb3));
  const kg0 = await page.evaluate(() => document.querySelectorAll('#gc-msgs .gc-row, #gc-msgs .gc-narr').length);
  await page.keyboard.press('Space'); await page.waitForTimeout(140);
  const kg1 = await page.evaluate(() => document.querySelectorAll('#gc-msgs .gc-row, #gc-msgs .gc-narr').length);
  assert(kg1 === kg0 + 1, '宿舍群聊空格键应推进到下一条：' + JSON.stringify({ kg0, kg1 }));
  await page.evaluate(() => { let g = 0; while (g++ < 90) { if (document.querySelector('#gc-choice [data-gc-opt]')) break; const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } }); await page.waitForTimeout(140);
  await page.keyboard.press('2'); await page.waitForTimeout(180);
  const kg2 = await page.evaluate(() => ({ picker: !!document.querySelector('#gc-picker'), flag: !!HBGame.getState().flags['groupchat_2'], choice: HBGame.getState().flags['groupchat_choice_2'] }));
  assert(kg2.picker && kg2.flag && kg2.choice === 1, '宿舍群聊数字键 2 应选中第二个回应：' + JSON.stringify(kg2));
  await page.evaluate(a => { Object.assign(HBGame.getState().aff, a); }, aff0);

  /* 3) 工作日（周二）：仍是 1 个名额，第二扇门被拦，房间没有周末加时 */
  await page.evaluate(() => { const st = HBGame.getState(); st.tokens = 300; HBGame.devDay(2, 'deepseek_down'); }); await page.waitForTimeout(380);
  await page.evaluate(() => { let g = 0; while (g++ < 90) { const o = document.querySelector('#gc-choice [data-gc-opt]'); if (o) { o.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } }); await page.waitForTimeout(260);
  const pk2 = await page.evaluate(() => ({ head: document.querySelector('.gc-picker-head').textContent.replace(/\s+/g, ' '), foot: document.querySelector('#gc-pick-msg').textContent }));
  assert(pk2.head.includes('每天只能拜访 1 位') && !pk2.head.includes('2 个拜访名额'), '工作日拜访选择应仍为 1 个名额：' + JSON.stringify(pk2));
  await page.click('#gc-skip'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await page.waitForTimeout(380);
  const cor2 = await page.evaluate(() => ({ sub: document.querySelector('.corridor-sub').textContent, hint: document.querySelector('.corridor-hint').textContent, kick: document.querySelector('.corridor-kicker').textContent }));
  assert(cor2.sub.includes('/ 1') && cor2.hint.includes('下班后只能拜访 1 位') && cor2.kick.includes('AFTER WORK'), '工作日走廊名额文案不符：' + JSON.stringify(cor2));
  await page.click('.door[data-room="deepseek"]'); await page.waitForTimeout(700);
  const vs2 = await page.evaluate(() => ({ sub: document.querySelector('.modal-sub').textContent, wk: !!document.querySelector('.vs-weekend') }));
  assert(vs2.sub.includes('今日名额 0/1') && !vs2.wk, '工作日拜访设置不应出现周末加时条：' + JSON.stringify(vs2));
  await page.click('#vs-confirm'); await page.waitForTimeout(1850);
  const wkRoom = await page.evaluate(() => ({ text: document.querySelector('#room-text').textContent, chips: [...document.querySelectorAll('.rr-chip')].map(e => e.textContent), tag: document.querySelector('.room-tag').textContent }));
  assert(wkRoom.text.includes('服务器繁忙') && !wkRoom.chips.some(t => t.includes('周末加时')) && !wkRoom.tag.includes('今日名额'), '工作日房间不应出现周末加时 / 名额：' + JSON.stringify(wkRoom));
  await page.click('#room-leave'); await page.waitForTimeout(320);
  await page.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await page.waitForTimeout(380);
  await page.click('.door[data-room="grok"]'); await page.waitForTimeout(280);
  const denyWk = await page.evaluate(() => ({ notice: document.querySelector('#corridor-notice').textContent, tip: document.querySelector('.door[data-room="grok"] .door-tip').textContent, room: !document.querySelector('#room-overlay').classList.contains('hidden') }));
  assert(!denyWk.room && denyWk.notice.includes('每天只能拜访 1 位') && denyWk.tip.includes('今日已拜访 DeepSeek'), '工作日第二扇门应被拦截：' + JSON.stringify(denyWk));
  await page.click('#corridor-back'); await page.waitForTimeout(220);

  /* 4) 双休日（第 6 日 · 周六）：+30 额度 / 休息日偶遇 / 0/2 / 2 个名额 / 周末加时 / 第三扇门拦截 / 总账单 2 笔 */
  const t5 = await page.evaluate(() => HBGame.getState().tokens);
  await page.evaluate(() => { const st = HBGame.getState(); st.route = 'claude'; st.flags['groupchat_3'] = true; st.flags['groupchat_4'] = true; st.flags['groupchat_5'] = true; HBGame.devDay(6, null, true); }); await page.waitForTimeout(380);
  const d6 = await page.evaluate(() => ({
    hall: !document.querySelector('#hallway-overlay').classList.contains('hidden'), h2: document.querySelector('.hall-top-card h2').textContent,
    kick: document.querySelector('.hall-kicker').textContent, topic: document.querySelector('.hall-topic').textContent,
    hud: document.querySelector('#hud-day-cn').textContent, info: HBGame.getDayInfo(), tokens: HBGame.getState().tokens,
    firstLine: (document.querySelector('#hallway-overlay .hall-line') || {}).textContent || ''
  }));
  assert(d6.hall && d6.h2 === '四楼走廊 · 休息日偶遇' && d6.kick.includes('SAT') && d6.kick.includes('WEEKEND ENCOUNTER') && d6.topic.includes('周六 · 休息日') && d6.hud.includes('周六') && d6.hud.includes('第 6 日'), '第 6 日（周六）走廊应为休息日偶遇：' + JSON.stringify({ h2: d6.h2, kick: d6.kick, topic: d6.topic, hud: d6.hud }));
  assert(d6.firstLine.includes('周六傍晚'), '第 6 日偶遇开场应写明周六傍晚：' + d6.firstLine);
  assert(d6.info.weekend && d6.info.visits === 2 && d6.info.allowance === 30 && d6.tokens === t5 + 30, '第 6 日作息数据 / 双休日额度 +30 不符：' + JSON.stringify({ info: d6.info, before: t5, after: d6.tokens }));
  await passHall(page);
  await page.evaluate(() => { let g = 0; while (g++ < 90) { const o = document.querySelector('#gc-choice [data-gc-opt]'); if (o) { o.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } }); await page.waitForTimeout(280);
  const pk6 = await page.evaluate(() => ({ head: document.querySelector('.gc-picker-head').textContent.replace(/\s+/g, ' '), foot: document.querySelector('#gc-pick-msg').textContent }));
  assert(pk6.head.includes('休息日 2 个拜访名额') && pk6.head.includes('可以串两扇门') && pk6.foot.includes('Token 不够时不能拜访'), '双休日拜访选择应提示 2 个名额：' + JSON.stringify(pk6));
  await page.click('#gc-skip'); await page.waitForTimeout(320);
  const hub6 = await page.evaluate(() => ({
    title: document.querySelector('.hub-title').textContent, kick: document.querySelector('.hub-kicker').textContent, jp: document.querySelector('.hub-jp').textContent,
    sal: document.querySelector('.hub-salary').textContent, line: document.querySelector('.hub-dayline').textContent,
    cnt: document.querySelector('#hub-visit-count').textContent, step: document.querySelector('#hub-step-visit').textContent,
    pill: document.querySelector('.hub-pill.dow').textContent, cls: document.querySelector('.hub-panel').className, brief: document.querySelector('.hub-brief').textContent
  }));
  assert(hub6.title === '休息日 · 全天自由时间' && hub6.kick.includes('SAT') && hub6.kick.includes('DAY OFF') && hub6.jp.includes('休日の自由時間') && hub6.cls.includes('weekend'), '第 6 日 Hub 应为休息日全天自由时间：' + JSON.stringify({ title: hub6.title, kick: hub6.kick, cls: hub6.cls }));
  assert(hub6.sal.includes('双休日额度 +30 Token') && hub6.line.includes('全天在家') && hub6.line.includes('拜访名额 2 位') && hub6.line.includes('周末加时台词') && hub6.cnt === '0/2' && hub6.step.includes('0/2') && hub6.pill.includes('周六 · 休息日') && hub6.brief.includes('周六 · 双休日第一天'), '第 6 日 Hub 作息 / 名额 / 额度 / 简报不符：' + JSON.stringify({ sal: hub6.sal, line: hub6.line, cnt: hub6.cnt, pill: hub6.pill, brief: hub6.brief }));
  await page.evaluate(() => { HBGame.getState().tokens = 300; document.querySelector('[data-hub-action="corridor"]').click(); }); await page.waitForTimeout(400);
  const cor6 = await page.evaluate(() => ({ sub: document.querySelector('.corridor-sub').textContent, hint: document.querySelector('.corridor-hint').textContent, count: document.querySelector('#corridor-visit-count').textContent, kick: document.querySelector('.corridor-kicker').textContent }));
  assert(cor6.sub.includes('/ 2') && cor6.hint.includes('双休日 2 个拜访名额') && cor6.count === '0' && cor6.kick.includes('DAY OFF'), '双休日走廊名额文案不符：' + JSON.stringify(cor6));
  // 第一位：Claude
  await page.click('.door[data-room="claude"]'); await page.waitForTimeout(700);
  const vs6 = await page.evaluate(() => ({ sub: document.querySelector('.modal-sub').textContent, wk: (document.querySelector('.vs-weekend') || {}).textContent || '' }));
  assert(vs6.sub.includes('今日名额 0/2') && vs6.wk.includes('双休日') && vs6.wk.includes('周末加时') && vs6.wk.includes('还剩 2'), '双休日拜访设置未提示名额 / 周末加时：' + JSON.stringify(vs6));
  await page.click('#vs-confirm'); await page.waitForTimeout(1850);
  const r6a = await page.evaluate(() => { const st = HBGame.getState(); return { text: document.querySelector('#room-text').textContent, tag: document.querySelector('.room-tag').textContent, chips: [...document.querySelectorAll('.rr-chip')].map(e => e.textContent), tokens: st.tokens, aff: st.aff.claude }; });
  assert(r6a.text.includes('周末不用上班吧') && r6a.chips.some(t => t.includes('周末加时')) && r6a.tag.includes('今日名额 1/2') && r6a.tokens === 242 && r6a.aff === 9, '双休日第一次拜访（Claude）：周末加时台词 / 扣费 / 名额不符：' + JSON.stringify(r6a));
  await page.click('#room-leave'); await page.waitForTimeout(320);
  const hub6b = await page.evaluate(() => ({ cnt: document.querySelector('#hub-visit-count').textContent, step: document.querySelector('#hub-step-visit').textContent, done: document.querySelector('#hub-step-visit').classList.contains('done') }));
  assert(hub6b.cnt === '1/2' && hub6b.step.includes('Claude') && hub6b.done, '双休日第一位拜访后 Hub 未同步 1/2：' + JSON.stringify(hub6b));
  await page.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await page.waitForTimeout(400);
  const cor6b = await page.evaluate(() => ({ count: document.querySelector('#corridor-visit-count').textContent, cl: document.querySelector('.door[data-room="claude"]').className, gk: document.querySelector('.door[data-room="grok"]').className, clTip: document.querySelector('.door[data-room="claude"] .door-tip').textContent }));
  assert(cor6b.count === '1' && cor6b.cl.includes('visited') && !cor6b.gk.includes('locked') && cor6b.clTip.includes('可免费再进'), '双休日拜访一位后其余门不应锁定：' + JSON.stringify(cor6b));
  // 第二位：豆包
  await page.click('.door[data-room="doubao"]'); await page.waitForTimeout(700);
  const vs6b = await page.evaluate(() => document.querySelector('.modal-sub').textContent);
  assert(vs6b.includes('今日名额 1/2'), '第二位拜访设置名额应为 1/2：' + vs6b);
  await page.click('#vs-confirm'); await page.waitForTimeout(1850);
  const r6b = await page.evaluate(() => { const st = HBGame.getState(); return { text: document.querySelector('#room-text').textContent, tag: document.querySelector('.room-tag').textContent, tokens: st.tokens, aff: st.aff.doubao }; });
  assert(r6b.text.includes('周末不用上班对不对') && r6b.tag.includes('今日名额 2/2') && r6b.tokens === 226 && r6b.aff === 8, '双休日第二次拜访（豆包）：周末台词 / 扣费 / 名额不符：' + JSON.stringify(r6b));
  await page.click('#room-leave'); await page.waitForTimeout(320);
  const hub6c = await page.evaluate(() => ({ cnt: document.querySelector('#hub-visit-count').textContent, step: document.querySelector('#hub-step-visit').textContent }));
  assert(hub6c.cnt === '2/2' && hub6c.step.includes('Claude、豆包'), '双休日第二位拜访后 Hub 未同步 2/2：' + JSON.stringify(hub6c));
  await page.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await page.waitForTimeout(400);
  await page.click('.door[data-room="grok"]'); await page.waitForTimeout(280);
  const deny6 = await page.evaluate(() => ({ notice: document.querySelector('#corridor-notice').textContent, room: !document.querySelector('#room-overlay').classList.contains('hidden'), modal: !document.querySelector('#modal-layer').classList.contains('hidden'), gk: document.querySelector('.door[data-room="grok"]').className, tip: document.querySelector('.door[data-room="grok"] .door-tip').textContent }));
  assert(!deny6.room && !deny6.modal && deny6.gk.includes('locked') && deny6.notice.includes('双休日的 2 个拜访名额已用完') && deny6.tip.includes('今日 2 个拜访名额已用完'), '双休日第三扇门应被拦截：' + JSON.stringify(deny6));
  // 已拜访的门免费再进（豆包）并保留周末台词
  await page.click('.door[data-room="doubao"]'); await page.waitForTimeout(1750);
  const re6 = await page.evaluate(() => { const st = HBGame.getState(); return { room: !document.querySelector('#room-overlay').classList.contains('hidden'), tokens: st.tokens, aff: st.aff.doubao, tag: document.querySelector('.room-tag').textContent, text: document.querySelector('#room-text').textContent }; });
  assert(re6.room && re6.tokens === 226 && re6.aff === 8 && re6.tag.includes('免费再进') && re6.text.includes('周末不用上班对不对'), '双休日已拜访门重进应免费并保留周末台词：' + JSON.stringify(re6));
  await page.click('#room-leave'); await page.waitForTimeout(320);
  // 总账单 / 拜访配置 / 主控日志
  await page.evaluate(() => document.querySelector('[data-hub-action="ledger"]').click()); await page.waitForTimeout(320);
  const led6 = await page.evaluate(() => { const st = HBGame.getState(); const t = document.querySelector('#modal-content').textContent.replace(/\s+/g, ' '); return { visits: st.ledger.filter(e => e.day === 6 && e.kind === 'visit').map(e => e.id), cfgs: Object.keys(st.flags).filter(k => k.indexOf('visit_cfg_6_') === 0).sort(), text: t }; });
  assert(led6.visits.join(',') === 'claude,doubao' && led6.cfgs.join(',') === 'visit_cfg_6_claude,visit_cfg_6_doubao' && led6.text.includes('DAY 6') && led6.text.includes('周六') && led6.text.includes('休息日'), '双休日总账单 / 拜访配置不符：' + JSON.stringify({ visits: led6.visits, cfgs: led6.cfgs }));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('#hub-main-chip').click()); await page.waitForTimeout(340);
  const mr6 = await page.evaluate(() => document.querySelector('.mr-log').textContent.replace(/\s+/g, ' '));
  assert(mr6.includes('DAY 6 / 7 · 周六') && mr6.includes('Claude') && mr6.includes('豆包') && mr6.includes('2 个拜访名额已用完'), '双休日主控日志未记录 2 个名额 / 两位拜访：' + mr6.slice(0, 220));
  await page.click('#modal-content [data-close]'); await page.waitForTimeout(180);

  /* 5) 周日（第 7 日）：同样 2 个名额 / 30 额度，休息日偶遇 */
  await page.evaluate(() => { const st = HBGame.getState(); st.flags['groupchat_6'] = true; HBGame.devDay(7, null, true); }); await page.waitForTimeout(380);
  const d7 = await page.evaluate(() => ({ h2: document.querySelector('.hall-top-card h2').textContent, kick: document.querySelector('.hall-kicker').textContent, topic: document.querySelector('.hall-topic').textContent, info: HBGame.getDayInfo(), hud: document.querySelector('#hud-day-cn').textContent }));
  assert(d7.h2 === '四楼走廊 · 休息日偶遇' && d7.kick.includes('SUN') && d7.topic.includes('周日 · 终审日') && d7.info.weekend && d7.info.visits === 2 && d7.info.allowance === 30 && d7.hud.includes('周日'), '第 7 日（周日）应为休息日 2 个名额：' + JSON.stringify(d7));
  await page.close();

  /* 6) 移动端 390×844：周末 Hub / 走廊 / 拜访选择无溢出，主按钮可点 */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); /* v3.32：窄竖屏窗口（非触屏）；触屏手机竖屏由旋屏守卫拦截，见 devices.mjs */
  const mp = await mctx.newPage();
  hook(mp, 'week-mobile');
  await mp.goto(FILE_URL + '?debug=1', { waitUntil: 'load' }); await mp.evaluate(() => localStorage.clear());
  await mp.reload({ waitUntil: 'load' }); await mp.waitForTimeout(300);
  await mp.evaluate(() => document.querySelector('[data-title="new"]').click()); await mp.waitForTimeout(140);
  await mp.fill('#name-input', '小航'); await mp.evaluate(() => document.querySelector('#name-confirm').click()); await mp.waitForTimeout(280);
  await mp.evaluate(() => { const st = HBGame.getState(); st.route = 'claude'; st.tokens = 300; st.flags['groupchat_3'] = true; st.flags['groupchat_4'] = true; st.flags['groupchat_5'] = true; HBGame.devDay(6, null, true); }); await mp.waitForTimeout(360);
  const mHall = await mp.evaluate(() => { const r = s => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; }; return { h2: document.querySelector('.hall-top-card h2').textContent, sw: document.documentElement.scrollWidth, iw: innerWidth, head: r('.hall-top-card'), acts: r('.day-acts'), hud: r('.hud-left'), dcNum: getComputedStyle(document.querySelector('.dc-num')).display }; });
  assert(mHall.h2 === '四楼走廊 · 休息日偶遇' && mHall.sw <= mHall.iw + 1 && mHall.head[0] >= 0 && mHall.head[1] <= 391 && mHall.acts[1] <= 391 && mHall.hud[1] <= 391 && mHall.dcNum === 'none', '移动端周末走廊偶遇溢出：' + JSON.stringify(mHall));
  await passHall(mp);
  await mp.evaluate(() => { let g = 0; while (g++ < 90) { const o = document.querySelector('#gc-choice [data-gc-opt]'); if (o) { o.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } }); await mp.waitForTimeout(280);
  const mPk = await mp.evaluate(() => { const p = document.querySelector('.gc-picker').getBoundingClientRect(); return { head: document.querySelector('.gc-picker-head').textContent.replace(/\s+/g, ' '), l: Math.round(p.left), r: Math.round(p.right), sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mPk.head.includes('休息日 2 个拜访名额') && mPk.l >= 0 && mPk.r <= 391 && mPk.sw <= mPk.iw + 1, '移动端周末拜访选择溢出：' + JSON.stringify(mPk));
  await mp.evaluate(() => document.querySelector('#gc-skip').click()); await mp.waitForTimeout(320);
  const mHub = await mp.evaluate(() => { const r = s => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)]; }; const st = document.querySelector('#hub-start'); const b = st.getBoundingClientRect(); const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { title: document.querySelector('.hub-title').textContent, cnt: document.querySelector('#hub-visit-count').textContent, start: r('#hub-start'), hit: !!(hit && hit.closest('#hub-start')), steps: [...document.querySelectorAll('#hub-steps .hub-step')].map(e => { const x = e.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.right)]; }), sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mHub.title === '休息日 · 全天自由时间' && mHub.cnt === '0/2' && mHub.hit && mHub.start[3] <= 845 && mHub.steps.length === 4 && mHub.steps.every(c => c[0] >= 0 && c[1] <= 391) && mHub.sw <= mHub.iw + 1, '移动端周末 Hub 溢出或主按钮不可点：' + JSON.stringify(mHub));
  await mp.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await mp.waitForTimeout(440);
  const mCor = await mp.evaluate(() => { const r = s => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)]; }; const sc = document.querySelector('#corridor-scroll'); return { top: r('.corridor-top'), stage: r('.corridor-stage'), sub: document.querySelector('.corridor-sub').textContent, scrollable: sc.scrollWidth > sc.clientWidth, sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  assert(mCor.sub.includes('/ 2') && mCor.top[1] <= 391 && mCor.stage[0] >= 0 && mCor.stage[3] <= 845 && !mCor.scrollable && mCor.sw <= mCor.iw + 1, '移动端周末走廊溢出或仍可横向滑动：' + JSON.stringify(mCor));
  await mctx.close();
  ok('社畜的一周（v3.10）：7 天映射周一到周日（工作日 1 个拜访名额 / 15 额度，双休日 2 个名额 / 30 额度）· 第 1 日下班偶遇 + 下班后的自由时间 Hub（17:30 下班 · 18:10 到家）· 周二仍 1 个名额且第二扇门被拦 · 第 6 日（周六）休息日偶遇 + 双休日额度 +30 + 0/2→2/2 + 连访 Claude / 豆包（各自扣费加好感、周末加时台词、独立拜访配置）+ 第三扇门拦截 + 已访门免费再进 + 总账单 2 笔 / 主控日志 2 个名额 · 第 7 日（周日）同样 2 个名额 · 移动端 390×844 周末 Hub / 走廊 / 拜访选择无溢出');
}

/* ---------- 15. BGM《稳稳的接住你（前辈主题）》与版权说明（v3.12） ---------- */
{
  const bctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const bp = await bctx.newPage();
  hook(bp, 'bgm');
  await bp.goto(FILE_URL + '?debug=1', { waitUntil: 'load' }); await bp.evaluate(() => localStorage.clear());
  await bp.reload({ waitUntil: 'load' }); await bp.waitForTimeout(320);
  const tTitle = await bp.evaluate(() => ({ track: HBGame.getTrack(), cur: HBGame.getMusicCurrent(), mode: HBGame.getMusicMode() }));
  assert(tTitle.track === 'pm-19' && tTitle.cur && tTitle.cur.kind === 'ogg' && tTitle.cur.license === 'CC0' && tTitle.mode === 'auto', '标题页默认首选主题曲应为授权曲《放學後的斜陽》pm-19（CC0 1.0）：' + JSON.stringify(tTitle));
  // 帮助页版权说明可见
  await bp.evaluate(() => document.querySelector('[data-title="help"]').click()); await bp.waitForTimeout(260);
  const helpTxt = await bp.evaluate(() => document.querySelector('#modal-content').textContent.replace(/\s+/g, ' '));
  assert(helpTxt.includes('BGM 与版权说明（3.12）') && helpTxt.includes('万童Official') && helpTxt.includes('BV15uRbBGE44') && helpTxt.includes('不是原曲的录音、歌词或旋律') && helpTxt.includes('GitHub 也没有官方音频仓库') && helpTxt.includes('首选主题曲（3.17）') && helpTxt.includes('放學後的斜陽') && helpTxt.includes('pm-19') && helpTxt.includes('64 次'), '帮助页缺少 BGM 版权 / 首选主题曲说明：' + helpTxt.slice(0, 160));
  // 点击后解锁音频：标题页默认 OGG 应真实解码播放
  await bp.waitForFunction(() => HBGame.isOggPlaying(), null, { timeout: 15000 });
  const tTitleOgg = await bp.evaluate(() => ({ ogg: HBGame.isOggPlaying(), cache: HBGame.getOggCacheCount() }));
  assert(tTitleOgg.ogg && tTitleOgg.cache >= 1, '标题页首选主题曲 pm-19 未真实解码播放：' + JSON.stringify(tTitleOgg));
  await bp.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await bp.waitForTimeout(180);
  // 新游戏：走廊 / 日常回到 daily
  await bp.evaluate(() => document.querySelector('[data-title="new"]').click()); await bp.waitForTimeout(160);
  await bp.fill('#name-input', '小航'); await bp.evaluate(() => document.querySelector('#name-confirm').click()); await bp.waitForTimeout(320);
  const tHall = await bp.evaluate(() => HBGame.getTrack());
  assert(tHall === 'daily', '新游戏走廊（第 1 日公寓）BGM 应为 daily：' + tHall);
  // 第 4 日 ChatGPT 线章节 → ChatGPT 角色主题曲 pm-53（v3.16：原 steady 位改为真实录音授权曲）
  await bp.evaluate(() => { const st = HBGame.getState(); st.route = 'chatgpt'; st.tokens = 300; st.flags['groupchat_1'] = true; st.flags['groupchat_2'] = true; st.flags['groupchat_3'] = true; HBGame.devDay(4, null, false); }); await bp.waitForTimeout(420);
  await passGC(bp); await bp.waitForTimeout(260);
  const tHub = await bp.evaluate(() => ({ track: HBGame.getTrack(), hub: !document.querySelector('#hub-overlay').classList.contains('hidden') }));
  assert(tHub.hub && tHub.track === 'daily', '第 4 日 Hub 应为 daily：' + JSON.stringify(tHub));
  await bp.evaluate(() => document.querySelector('#hub-start').click()); await bp.waitForTimeout(340);
  const tCh = await bp.evaluate(() => ({ track: HBGame.getTrack(), chapter: !document.querySelector('#chapter-overlay').classList.contains('hidden'), title: (document.querySelector('.chapter-title') || {}).textContent || '' }));
  assert(tCh.chapter && tCh.title.includes('前辈的深夜电台') && tCh.track === 'pm-53', 'ChatGPT 线第 4 日章节应切到角色主题曲 pm-53：' + JSON.stringify(tCh));
  await bp.evaluate(() => document.querySelector('#chapter-overlay').click()); await bp.waitForTimeout(260);
  const tDlg = await bp.evaluate(() => ({ track: HBGame.getTrack(), bg: HBGame.getState().bg }));
  assert(tDlg.bg === 'studio' && tDlg.track === 'pm-53', 'ChatGPT 线直播间对话应保持 pm-53：' + JSON.stringify(tDlg));
  // 前辈房间 → ChatGPT 角色主题曲 pm-53（真实解码播放），离开回 Hub → daily
  await bp.evaluate(() => { HBGame.devDay(4, null, false); }); await bp.waitForTimeout(420);
  await passGC(bp); await bp.waitForTimeout(260);
  await bp.evaluate(() => { HBGame.getState().tokens = 300; document.querySelector('[data-hub-action="corridor"]').click(); }); await bp.waitForTimeout(460);
  await bp.evaluate(() => document.querySelector('.door[data-room="chatgpt"]').click()); await bp.waitForTimeout(700);
  const tSetup = await bp.evaluate(() => HBGame.getTrack());
  assert(tSetup === 'daily', '拜访设置弹窗时仍应是场景曲 daily：' + tSetup);
  await bp.evaluate(() => document.querySelector('#vs-confirm').click()); await bp.waitForTimeout(1900);
  const tRoom = await bp.evaluate(() => ({ track: HBGame.getTrack(), ogg: HBGame.isOggPlaying(), room: !document.querySelector('#room-overlay').classList.contains('hidden') }));
  assert(tRoom.room && tRoom.track === 'pm-53' && tRoom.ogg, '前辈房间应自动播 ChatGPT 角色主题曲 pm-53（内嵌 OGG 解码播放）：' + JSON.stringify(tRoom));
  await bp.evaluate(() => document.querySelector('#room-leave').click()); await bp.waitForTimeout(360);
  const tAfter = await bp.evaluate(() => ({ track: HBGame.getTrack(), hub: !document.querySelector('#hub-overlay').classList.contains('hidden') }));
  assert(tAfter.hub && tAfter.track === 'daily', '离开前辈房间回 Hub 应恢复 daily：' + JSON.stringify(tAfter));
  // 结局：TRUE END / 隐藏终章播该角色主题曲（ChatGPT → pm-53，Claude → pm-18）
  await bp.evaluate(() => HBGame.previewEnding('chatgpt_true')); await bp.waitForTimeout(1200);
  const tEnd = await bp.evaluate(() => HBGame.getTrack());
  assert(tEnd === 'pm-53', 'ChatGPT TRUE END 应播其角色主题曲 pm-53：' + tEnd);
  await bp.evaluate(() => HBGame.previewEnding('claude_true')); await bp.waitForTimeout(1200);
  const tEnd2 = await bp.evaluate(() => HBGame.getTrack());
  assert(tEnd2 === 'pm-18', 'Claude TRUE END 应播其角色主题曲 pm-18：' + tEnd2);
  /* ---- v3.15 音乐盒 · 手动选曲 ---- */
  await bp.goto(FILE_URL + '?debug=1', { waitUntil: 'load' }); await bp.waitForTimeout(420);
  await bp.evaluate(() => document.querySelector('[data-title="settings"]').click()); await bp.waitForTimeout(260);
  const sRow = await bp.evaluate(() => { const b = document.querySelector('#open-music-pick'); const lab = b ? b.closest('.setting-row').querySelector('.setting-label') : null; return { exists: !!b, sub: lab ? lab.textContent : '' }; });
  assert(sRow.exists && sRow.sub.includes('手动选曲') && sRow.sub.includes('自动（跟随场景）'), '设置弹窗缺少手动选曲入口：' + JSON.stringify(sRow));
  await bp.evaluate(() => document.querySelector('#open-music-pick').click()); await bp.waitForTimeout(320);
  const mm = await bp.evaluate(() => ({ title: document.querySelector('.modal-title').textContent, cards: document.querySelectorAll('[data-music-pick]').length, synth: document.querySelectorAll('.music-card:not(.ogg)').length, ogg: document.querySelectorAll('.music-card.ogg').length, auto: !!document.querySelector('.music-auto'), note: document.querySelector('.modal-note').textContent, group: [...document.querySelectorAll('.music-group-title')].map(e => e.textContent).join('|'), now: document.querySelector('#music-now-name').textContent }));
  assert(mm.title === '音乐盒 · 手动选曲' && mm.cards === 27 && mm.synth === 8 && mm.ogg === 18 && mm.auto && mm.note.includes('CC0 1.0') && mm.note.includes('CC BY 4.0') && mm.note.includes('AI王紫楓') && mm.note.includes('bgm.ai-purplemaple.com') && mm.note.includes('首选主题曲为《放學後的斜陽》') && mm.note.includes('不再作为标题页默认') && mm.note.includes('角色主题曲为免费授权收录曲按角色气质分配') && mm.group.includes('首选主题曲 · 标题页默认') && mm.group.includes('免费授权收录') && mm.group.includes('角色主题曲 · 7 位 + 隐藏终章') && mm.now === '放學後的斜陽', '音乐盒弹窗内容不符：' + JSON.stringify(mm));
  const thMap = await bp.evaluate(() => ({ claude: HBGame.getCharTheme('claude'), deepseek: HBGame.getCharTheme('deepseek'), chatgpt: HBGame.getCharTheme('chatgpt'), qwen: HBGame.getCharTheme('qwen'), kimi: HBGame.getCharTheme('kimi'), doubao: HBGame.getCharTheme('doubao'), grok: HBGame.getCharTheme('grok'), gemini: HBGame.getCharTheme('gemini') }));
  assert(JSON.stringify(thMap) === JSON.stringify({ claude: 'pm-18', deepseek: 'pm-29', chatgpt: 'pm-53', qwen: 'pm-44', kimi: 'pm-60', doubao: 'pm-20', grok: 'pm-10', gemini: 'pm-30' }), '角色主题曲映射不符：' + JSON.stringify(thMap));
  await bp.click('[data-music-pick="pm-19"]');
  await bp.waitForFunction(() => HBGame.isOggPlaying(), null, { timeout: 15000 });
  const mo1 = await bp.evaluate(() => ({ track: HBGame.getTrack(), mode: HBGame.getMusicMode(), cur: HBGame.getMusicCurrent(), ogg: HBGame.isOggPlaying(), cache: HBGame.getOggCacheCount(), saved: JSON.parse(localStorage.getItem('hb_meta_v2')).settings.bgmTrack, now: document.querySelector('#music-now-name').textContent, on: document.querySelector('[data-music-pick="pm-19"]').classList.contains('on') }));
  assert(mo1.track === 'pm-19' && mo1.mode === 'pm-19' && mo1.cur.name === '放學後的斜陽' && mo1.cur.kind === 'ogg' && mo1.ogg && mo1.cur.license === 'CC0' && mo1.saved === 'pm-19' && mo1.on && mo1.now === '放學後的斜陽', '手动选曲 OGG 播放 / 持久化不符：' + JSON.stringify(mo1));
  await bp.goto(FILE_URL + '?debug=1', { waitUntil: 'load' }); await bp.waitForTimeout(420);
  const mo2 = await bp.evaluate(() => ({ mode: HBGame.getMusicMode(), track: HBGame.getTrack() }));
  assert(mo2.mode === 'pm-19' && mo2.track === 'pm-19', '手动选曲刷新后未保留：' + JSON.stringify(mo2));
  await bp.evaluate(() => document.querySelector('[data-title="settings"]').click()); await bp.waitForTimeout(220);
  await bp.evaluate(() => document.querySelector('#open-music-pick').click()); await bp.waitForTimeout(220);
  await bp.click('[data-music-pick="synth:daily"]'); await bp.waitForTimeout(460);
  const mo3 = await bp.evaluate(() => ({ track: HBGame.getTrack(), mode: HBGame.getMusicMode(), ogg: HBGame.isOggPlaying(), cur: HBGame.getMusicCurrent() }));
  assert(mo3.track === 'daily' && mo3.mode === 'synth:daily' && !mo3.ogg && mo3.cur.kind === 'synth', '手动选曲原创合成曲不符：' + JSON.stringify(mo3));
  await bp.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await bp.waitForTimeout(200);
  await bp.evaluate(() => document.querySelector('[data-title="new"]').click()); await bp.waitForTimeout(160);
  await bp.fill('#name-input', '小航'); await bp.evaluate(() => document.querySelector('#name-confirm').click()); await bp.waitForTimeout(520);
  const mo4 = await bp.evaluate(() => ({ track: HBGame.getTrack(), mode: HBGame.getMusicMode(), day: HBGame.getState().day }));
  assert(mo4.mode === 'synth:daily' && mo4.track === 'daily' && mo4.day === 1, '手动选曲在场景切换后被打断：' + JSON.stringify(mo4));
  await bp.evaluate(() => document.querySelector('[data-hud="menu"]').click()); await bp.waitForTimeout(240);
  await bp.evaluate(() => document.querySelector('[data-menu="music"]').click()); await bp.waitForTimeout(280);
  const menuEntry = await bp.evaluate(() => document.querySelector('.modal-title').textContent);
  assert(menuEntry === '音乐盒 · 手动选曲', '暂停菜单音乐盒入口未打开：' + menuEntry);
  await bp.click('[data-music-pick="auto"]'); await bp.waitForTimeout(380);
  const mo5 = await bp.evaluate(() => ({ track: HBGame.getTrack(), mode: HBGame.getMusicMode(), saved: JSON.parse(localStorage.getItem('hb_meta_v2')).settings.bgmTrack }));
  assert(mo5.mode === 'auto' && mo5.track === 'daily' && mo5.saved === 'auto', '切回自动后未恢复场景曲：' + JSON.stringify(mo5));
  const mpb = await bctx.newPage(); await mpb.setViewportSize({ width: 390, height: 844 });
  await mpb.goto(FILE_URL + '?debug=1', { waitUntil: 'load' }); await mpb.waitForTimeout(320);
  await mpb.evaluate(() => document.querySelector('[data-title="settings"]').click()); await mpb.waitForTimeout(220);
  await mpb.evaluate(() => document.querySelector('#open-music-pick').click()); await mpb.waitForTimeout(280);
  const mmb = await mpb.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); const cards = [...document.querySelectorAll('.music-card')].map(e => e.getBoundingClientRect()); const bad = cards.filter(r => r.left < -1 || r.right > innerWidth + 1).length; return { sw: document.documentElement.scrollWidth, iw: innerWidth, bad, mw: Math.round(m.width), left: Math.round(m.left), right: Math.round(m.right), inView: m.left >= 0 && m.right <= innerWidth, cards: cards.length }; });
  assert(mmb.sw <= mmb.iw + 1 && mmb.bad === 0 && mmb.cards === 26 && mmb.inView && mmb.mw <= mmb.iw, '移动端音乐盒溢出：' + JSON.stringify(mmb));
  await mpb.close();
  await bctx.close();
  ok('BGM 与音乐盒（v3.17）：首选主题曲改为授权曲《放學後的斜陽》pm-19（CC0 1.0，已收录 18 首中 GitHub release 下载量人气最高）作标题页默认并实测 OGG 解码播放 + 8 首原创 WebAudio 合成曲（steady 保留为音乐盒可选）+ 18 首免费授权收录曲（Purple Maple；CC0 1.0 × 11 / CC BY 4.0 × 7，署名可见）以 loop OGG 内联单文件 · 8 首角色主题曲（Claude pm-18 / DeepSeek pm-29 / ChatGPT pm-53 / 千问 pm-44 / Kimi pm-60 / 豆包 pm-20 / Grok pm-10 / Gemini pm-30）· 自动模式进入房间 / TRUE END 自动播对应角色主题曲（ChatGPT 房间实测 OGG 解码播放）· 音乐盒分组（自动 + 26 首：首选 1 / 原创 8 / 角色主题曲 8 / 其他收录 9，设置 / 暂停菜单入口）· 选 OGG 即解码循环播放并持久化、刷新保留 · 手动期间切场景不打断 · 切回自动恢复场景曲 · 移动端 390×844 不溢出 · 帮助页版权 / 首选主题曲 / 角色主题曲说明');
}

/* ---------- 收尾 ---------- */
await browser.close();
assert.equal(allErrors.length, 0, '浏览器控制台 / 页面错误：\n' + allErrors.join('\n'));
ok('浏览器运行期零报错、零控制台错误');
console.log('\n全部验证通过（' + passed.length + ' 项）✔');
