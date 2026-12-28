/* ============================================================
   心跳 Token — 发布版（dist/index.html）自动验证
   运行：npm run verify:web（= node build.js && node tools/build-web.mjs && node tests/verify-web.mjs）
   检查：混淆 / 去调试接口 / 去注释 / 素材数量 / 防右键与快捷键 / 真实开局到 Hub / 音乐盒 / 帮助页 / 移动端
   ============================================================ */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const DIST = path.join(ROOT, 'dist', 'index.html');
const FILE_URL = 'file:///' + DIST.replace(/\\/g, '/');
const passed = [];
const ok = (name) => { passed.push(name); console.log('  PASS  ' + name); };

/* ---------- 1. 静态检查 ---------- */
assert(fs.existsSync(DIST), '缺少 dist/index.html，请先运行 npm run build:web');
const html = fs.readFileSync(DIST, 'utf8');
assert(Buffer.byteLength(html, 'utf8') > 20 * 1024 * 1024, 'dist/index.html 过小，可能未构建完整');
assert((html.match(/<script>/g) || []).length === 4, '发布版应只有 4 段内联脚本（立绘 / 场景 / 音频 / 混淆代码）');
assert((html.match(/data:image\/webp;base64,/g) || []).length === 25, '内联 WebP 应为 25（8 张立绘 + 17 张场景底图；走廊偶遇的 hallway.webp 自 v3.27 起作废）');
assert((html.match(/data:audio\/ogg;base64,/g) || []).length === 18, '内联 OGG 数量应为 18');
assert(!html.includes('<!--'), '发布版不应保留 HTML 注释');
assert((html.match(/<style>/g) || []).length === 2, '发布版应有 2 个 <style> 块（style.css + skin.css）');
for (const bad of ['HBGame', 'const VERSION', 'function renderRoom', 'function startNewGame', '调试/测试接口', 'sourceMappingURL', '<script src=', 'https://']) {
  assert(!html.includes(bad), '发布版残留可读源码 / 外部依赖特征：' + bad);
}
/* 剧本与曲库中文串不应以明文出现（应被混淆进字符串数组） */
for (const plain of ['稳稳的接住你（前辈主题）', '落雪信箱回憶', '四楼走廊 · 下班偶遇', '心跳 Token — 游戏主逻辑']) {
  assert(!html.includes(plain), '发布版仍出现明文剧本 / 源码串：' + plain);
}
ok('静态检查：dist/index.html ' + (Buffer.byteLength(html, 'utf8') / 1024 / 1024).toFixed(1) + ' MB，4 段脚本（立绘 8 / 场景 17 / OGG 18 / 混淆代码 1），2 个样式块，无注释、无调试接口、无明文剧本串、无外部请求');

/* ---------- 2. 运行期检查（桌面 1440×900） ---------- */
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const allErrors = [];
function hook(page, tag) {
  page.on('crash', () => allErrors.push(tag + ' PAGE CRASH'));
  page.on('pageerror', e => allErrors.push(tag + ' PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') allErrors.push(tag + ' CONSOLE: ' + m.text()); });
}
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
hook(page, 'dist');
await page.goto(FILE_URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(600);
const boot = await page.evaluate(() => ({
  titleVisible: !document.querySelector('#screen-title').classList.contains('hidden'),
  hbgame: typeof window.HBGame,
  titleTheme: window.HBMusic && window.HBMusic.titleTheme,
  musicTotal: window.HBMusic && window.HBMusic.count && window.HBMusic.count.total,
  bgmData: !!(window.HBBgm && window.HBBgm['pm-19']),
  noticeEntrance: !!document.querySelector('#screen-title [data-title="notice"]'),
  titleLead: (document.querySelector('.title-lead') || {}).textContent || '',
  geminiSilhouette: !!document.querySelector('#title-gemini .sprite-art[data-char="gemini"]'),
  geminiTag: (document.querySelector('#title-gemini .gs-tag') || {}).textContent || ''
}));
assert(boot.titleVisible && boot.hbgame === 'undefined' && boot.titleTheme === 'pm-19' && boot.musicTotal === 26 && boot.bgmData && boot.noticeEntrance && boot.titleLead.includes('八位少女邻居') && boot.titleLead.includes('409 的管理员 Gemini') && boot.geminiSilhouette && boot.geminiTag.includes('GEMINI'), '发布版启动状态不符：' + JSON.stringify(boot));
ok('启动：标题页可见 · 八位少女邻居文案 + Gemini 剪影 · HBGame 未暴露（undefined）· HBMusic 26 首 / 首选主题曲 pm-19 · 内嵌音频数据可读 · 首页公告入口存在');
await page.evaluate(() => document.querySelector('[data-title="notice"]').click()); await page.waitForTimeout(260);
const noticeDist = await page.evaluate(() => { const m = document.querySelector('#modal-content'); return { title: (m.querySelector('.modal-title') || {}).textContent || '', text: (m.textContent || '').replace(/\s+/g, ' '), links: m.querySelectorAll('a[href]').length }; });
assert(noticeDist.title === '公告 · 制作与素材署名' && noticeDist.text.includes('CAIKE1337') && noticeDist.text.includes('CC BY-NC-SA 4.0') && noticeDist.text.includes('侵权 / 下架联系') && noticeDist.text.includes('非官方同人声明') && noticeDist.text.includes('请优先通过哔哩哔哩、邮箱或国内抖音号（SSSP117）联系作者') && noticeDist.text.includes('哔哩哔哩（优先）') && noticeDist.text.includes('邮箱（优先）') && noticeDist.text.includes('国内抖音号（优先）') && noticeDist.text.includes('SSSP117') && noticeDist.text.includes('GitHub（补充）') && noticeDist.text.includes('github.com/link-343') && noticeDist.text.includes('UID 8534283') && noticeDist.text.includes('1115106048@qq.com') && noticeDist.links === 0 && !/https?:\/\//.test(noticeDist.text), '发布版首页公告内容 / 离线外链不符：' + JSON.stringify({ title: noticeDist.title, links: noticeDist.links, len: noticeDist.text.length }));
await page.evaluate(() => document.querySelector('#modal-content .modal-actions [data-close]').click()); await page.waitForTimeout(180);

const guard = await page.evaluate(() => {
  const fire = (type, opts) => { const e = new (type === 'contextmenu' ? MouseEvent : KeyboardEvent)(type, Object.assign({ bubbles: true, cancelable: true }, opts)); document.body.dispatchEvent(e); return e.defaultPrevented; };
  return {
    ctx: fire('contextmenu'),
    f12: fire('keydown', { key: 'F12' }),
    cu: fire('keydown', { key: 'u', ctrlKey: true }),
    csi: fire('keydown', { key: 'I', ctrlKey: true, shiftKey: true }),
    plainS: fire('keydown', { key: 's' })
  };
});
assert(guard.ctx && guard.f12 && guard.cu && guard.csi && !guard.plainS, '防右键 / 快捷键拦截不符（不能误伤游戏内 S 键）：' + JSON.stringify(guard));
ok('防查看源码：右键 / F12 / Ctrl+U / Ctrl+Shift+I 被拦截，游戏内 S 键不误伤');

/* 真实开局：起名 → 走廊偶遇 → 线上宿舍聊天群 → Hub */
await page.evaluate(() => document.querySelector('[data-title="new"]').click()); await page.waitForTimeout(220);
await page.fill('#name-input', '网页测试'); await page.evaluate(() => document.querySelector('#name-confirm').click()); await page.waitForTimeout(650);
const hall = await page.evaluate(() => ({ open: !document.querySelector('#hallway-overlay').classList.contains('hidden'), text: (document.querySelector('#hallway-overlay').textContent || '').replace(/\s+/g, ' ') }));
assert(hall.open && hall.text.includes('四楼走廊') && hall.text.includes('大肥鱼'), '混淆版走廊偶遇未正常渲染：' + hall.text.slice(0, 120));
await page.evaluate(() => {
  let g = 0;
  while (g++ < 60) {
    if (document.querySelector('#hall-choice [data-hall-opt]')) break;
    const n = document.querySelector('#hall-next'); if (n) { n.click(); continue; } break;
  }
  const o = document.querySelector('#hall-choice [data-hall-opt="0"]'); if (o) o.click();
});
await page.waitForTimeout(120);
await page.evaluate(() => { const g = document.querySelector('#hall-go'); if (g) g.click(); }); await page.waitForTimeout(320);
const gc = await page.evaluate(() => ({ open: !document.querySelector('#groupchat-overlay').classList.contains('hidden'), rows: document.querySelectorAll('.gc-row').length }));
assert(gc.open && gc.rows >= 1, '混淆版线上宿舍聊天群未正常渲染：' + JSON.stringify(gc));
await page.evaluate(() => {
  let g = 0;
  while (g++ < 90) {
    const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; }
    const n = document.querySelector('#gc-next'); if (n) { n.click(); continue; } break;
  }
  const skip = document.querySelector('#gc-skip'); if (skip) skip.click();
});
await page.waitForTimeout(420);
const hub = await page.evaluate(() => ({ open: !document.querySelector('#hub-overlay').classList.contains('hidden'), title: (document.querySelector('.hub-title') || {}).textContent || '', steps: document.querySelectorAll('#hub-steps .hub-step').length }));
assert(hub.open && hub.steps === 4, '混淆版 Hub 未正常渲染：' + JSON.stringify(hub));
ok('真实开局：起名 → 走廊偶遇（大肥鱼）→ 线上宿舍聊天群（' + gc.rows + ' 条）→ Hub（四步卡片）全流程正常');

/* 音乐盒：27 选项 / 四组 / 选曲持久化 */
await page.evaluate(() => document.querySelector('[data-hud="settings"]').click()); await page.waitForTimeout(240);
await page.evaluate(() => document.querySelector('#open-music-pick').click()); await page.waitForTimeout(320);
const mm = await page.evaluate(() => ({
  title: (document.querySelector('.modal-title') || {}).textContent || '',
  cards: document.querySelectorAll('[data-music-pick]').length,
  groups: document.querySelectorAll('.music-group-title').length,
  now: (document.querySelector('#music-now-name') || {}).textContent || ''
}));
assert(mm.title === '音乐盒 · 手动选曲' && mm.cards === 27 && mm.groups === 4, '混淆版音乐盒不符：' + JSON.stringify(mm));
await page.click('[data-music-pick="pm-53"]'); await page.waitForTimeout(500);
const picked = await page.evaluate(() => JSON.parse(localStorage.getItem('hb_meta_v2')).settings.bgmTrack);
assert(picked === 'pm-53', '混淆版选曲未持久化：' + picked);
await page.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await page.waitForTimeout(180);
await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(500);
const afterReload = await page.evaluate(() => ({ saved: JSON.parse(localStorage.getItem('hb_meta_v2')).settings.bgmTrack, title: !document.querySelector('#screen-title').classList.contains('hidden') }));
assert(afterReload.saved === 'pm-53' && afterReload.title, '混淆版刷新后选曲未保留：' + JSON.stringify(afterReload));
ok('音乐盒：27 选项 / 四组 / 手动选 pm-53 持久化 / 刷新后保留');

/* 帮助页（版本与 3.17 首选主题曲段） */
await page.evaluate(() => document.querySelector('[data-title="help"]').click()); await page.waitForTimeout(260);
const help = await page.evaluate(() => (document.querySelector('#modal-content').textContent || '').replace(/\s+/g, ' '));
assert(help.includes('心跳 Token v3.46.6') && help.includes('首选主题曲（3.17）') && help.includes('BGM 与版权说明（3.12）') && help.includes('万童Official'), '混淆版帮助页文案缺失：' + help.slice(0, 160));
ok('帮助页：版本 v3.46.6 / BGM 版权段 / 首选主题曲（3.17）段正常显示');
await ctx.close();

/* ---------- 3. 手机横屏优先（v3.32：竖屏旋屏守卫；旋转到横屏后标题可点无溢出） ---------- */
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const mp = await mctx.newPage();
hook(mp, 'dist-mobile');
await mp.goto(FILE_URL, { waitUntil: 'load', timeout: 60000 }); await mp.waitForTimeout(600);
const mobPortrait = await mp.evaluate(() => ({
  sw: document.documentElement.scrollWidth, iw: innerWidth,
  lock: document.documentElement.classList.contains('rotate-lock'),
  guard: getComputedStyle(document.querySelector('#rotate-guard')).display,
  guardText: (document.querySelector('#rotate-guard').textContent || '').replace(/\s+/g, ' '),
  appVis: getComputedStyle(document.querySelector('#app')).visibility
}));
assert(mobPortrait.lock && mobPortrait.guard === 'flex' && mobPortrait.guardText.includes('请切换手机方向后再开始游戏') && mobPortrait.appVis === 'hidden' && mobPortrait.sw <= mobPortrait.iw + 1, '混淆版手机竖屏应显示旋屏守卫并拦截：' + JSON.stringify(mobPortrait));
await mp.setViewportSize({ width: 844, height: 390 }); await mp.waitForTimeout(360);
const mob = await mp.evaluate(() => ({
  sw: document.documentElement.scrollWidth, iw: innerWidth,
  lock: document.documentElement.classList.contains('rotate-lock'),
  guard: getComputedStyle(document.querySelector('#rotate-guard')).display,
  title: !document.querySelector('#screen-title').classList.contains('hidden') && getComputedStyle(document.querySelector('#screen-title')).visibility !== 'hidden',
  btns: [...document.querySelectorAll('.title-menu .menu-btn')].every(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
}));
assert(!mob.lock && mob.guard === 'none' && mob.title && mob.btns && mob.sw <= mob.iw + 1, '混淆版旋转到横屏后标题异常 / 溢出：' + JSON.stringify(mob));
await mctx.close();

await browser.close();
assert.equal(allErrors.length, 0, '浏览器控制台 / 页面错误：\n' + allErrors.join('\n'));
ok('手机竖屏旋屏守卫（提示可见 / 游戏不可操作）· 旋转到横屏后标题可见可点无横向溢出 · 运行期零报错 / 零控制台错误');
console.log('\n发布版验证通过（' + passed.length + ' 项）✔');
