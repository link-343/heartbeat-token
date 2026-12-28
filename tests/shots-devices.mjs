/* ============================================================
   心跳 Token — 多端适配截图（电脑 / 平板 / 手机 / 全面屏 / 折叠屏）
   运行：node build.js && node tests/shots-devices.mjs
   输出：screenshots/devices/（20 张）；不覆盖 screenshots/ 下的正式截图
   v3.32：手机竖屏只拍旋屏守卫；手机页面改拍横屏（标题 / 偶遇 / Hub / 对话 / 走廊侧栏 / 结局 / 音乐盒）
   ============================================================ */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const url = 'file:///' + path.resolve('index.html').replace(/\\/g, '/');
const OUT = path.resolve('screenshots/devices');
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
function hook(p, tag) {
  p.on('pageerror', e => errors.push(tag + ': ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push(tag + ' console: ' + m.text()); });
}
const waitVis = (p, sel) => p.waitForSelector(sel, { state: 'visible', timeout: 9000 });
async function hallToChoice(p) {
  await waitVis(p, '#hallway-overlay');
  await p.evaluate(() => { let g = 0; while (g++ < 30) { if (document.querySelector('#hall-choice [data-hall-opt]')) break; const n = document.querySelector('#hall-next'); if (n) n.click(); else break; } });
  await p.waitForTimeout(260);
}
async function passHall(p) {
  await hallToChoice(p);
  await p.evaluate(() => document.querySelector('#hall-choice [data-hall-opt="0"]').click());
  await p.waitForTimeout(150);
  await p.evaluate(() => document.querySelector('#hall-go').click());
  await waitVis(p, '#groupchat-overlay');
}
async function passGC(p) {
  await p.evaluate(() => { let g = 0; while (g++ < 80) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await waitVis(p, '.gc-picker');
  await p.waitForTimeout(150);
  await p.evaluate(() => { const b = document.querySelector('#gc-body'); if (b) b.scrollTop = b.scrollHeight; });
  await p.evaluate(() => document.querySelector('#gc-skip').click());
  await waitVis(p, '#hub-overlay');
  await p.waitForTimeout(200);
  await p.waitForFunction(() => !document.querySelector('#toast-layer .toast'), null, { timeout: 6000 }).catch(() => {});
  await p.waitForTimeout(120);
}
async function boot(browser, w, h, touch, tag, safe) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch });
  const page = await ctx.newPage();
  hook(page, tag);
  await page.goto(url + '?debug=1');
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await page.waitForTimeout(420);
  if (safe) {
    await page.evaluate((s) => {
      const st = document.documentElement.style;
      st.setProperty('--sat', s.t + 'px'); st.setProperty('--sab', s.b + 'px');
      st.setProperty('--sal', s.l + 'px'); st.setProperty('--sar', s.r + 'px');
    }, safe);
    await page.waitForTimeout(90);
  }
  return { ctx, page };
}
async function newGame(page) {
  await page.evaluate(() => document.querySelector('[data-title="new"]').click());
  await waitVis(page, '#name-input');
  await page.fill('#name-input', '小航');
  await page.evaluate(() => document.querySelector('#name-confirm').click());
  await waitVis(page, '#hallway-overlay');
  await page.waitForTimeout(200);
}
async function toDialogue(page) {
  await page.evaluate(() => document.querySelector('#hub-start').click());
  await waitVis(page, '#chapter-overlay');
  await page.waitForTimeout(80);
  await page.evaluate(() => document.querySelector('#chapter-overlay').click());
  await page.waitForTimeout(120);
  let g = 0;
  while (g++ < 40) {
    const who = await page.evaluate(() => HBGame.getCurrent() && HBGame.getCurrent().who);
    if (who === 'claude') break;
    await page.evaluate(() => { const b = document.querySelector('#dialogue-box'); b.click(); b.click(); });
    await page.waitForTimeout(4);
  }
  await page.waitForTimeout(2800);
}

const browser = await chromium.launch({ executablePath: EDGE, headless: true });

/* 桌面 1920×1080：标题 / Hub */
{
  const { ctx, page } = await boot(browser, 1920, 1080, false, 'desk1920');
  await page.screenshot({ path: path.join(OUT, '01-desktop-1920-title.png') });
  await newGame(page); await passHall(page); await passGC(page);
  await page.screenshot({ path: path.join(OUT, '02-desktop-1920-hub.png') });
  await ctx.close();
}
/* 平板 768×1024：标题 / Hub 双栏 */
{
  const { ctx, page } = await boot(browser, 768, 1024, true, 'tab768');
  await page.screenshot({ path: path.join(OUT, '03-tablet-768-title.png') });
  await newGame(page); await passHall(page); await passGC(page);
  await page.screenshot({ path: path.join(OUT, '04-tablet-768-hub.png') });
  await ctx.close();
}
/* 平板 1024×768：对话页（全部 HUD 按钮 + 文字） */
{
  const { ctx, page } = await boot(browser, 1024, 768, true, 'tab1024');
  await newGame(page); await passHall(page); await passGC(page);
  await toDialogue(page);
  await page.screenshot({ path: path.join(OUT, '05-tablet-1024-dialogue.png') });
  await ctx.close();
}
/* 手机竖屏 390×844：旋屏守卫（v3.32：手机只支持横屏） */
{
  const { ctx, page } = await boot(browser, 390, 844, true, 'ph390guard');
  await page.screenshot({ path: path.join(OUT, '06-phone-390x844-rotate-guard.png') });
  await ctx.close();
}
/* 全面屏手机竖屏 393×852（灵动岛 safe 59/34）：旋屏守卫避让安全区 */
{
  const { ctx, page } = await boot(browser, 393, 852, true, 'ph393guard', { t: 59, b: 34, l: 0, r: 0 });
  await page.screenshot({ path: path.join(OUT, '07-phone-393x852-rotate-guard-notch.png') });
  await ctx.close();
}
/* 手机横屏 844×340（浏览器工具栏占位后；刘海左右 safe 47 / 手势条 21）：标题 -> 偶遇 -> Hub -> 对话 */
{
  const safe = { t: 0, b: 21, l: 47, r: 47 };
  const { ctx, page } = await boot(browser, 844, 340, true, 'ph844l', safe);
  await page.screenshot({ path: path.join(OUT, '08-phone-844x340-title.png') });
  await newGame(page);
  await hallToChoice(page);
  await page.screenshot({ path: path.join(OUT, '09-phone-844x340-hallway.png') });
  await page.evaluate(() => document.querySelector('#hall-choice [data-hall-opt="0"]').click());
  await page.waitForTimeout(150);
  await page.evaluate(() => document.querySelector('#hall-go').click());
  await waitVis(page, '#groupchat-overlay');
  await passGC(page);
  await page.screenshot({ path: path.join(OUT, '10-phone-844x340-hub.png') });
  await toDialogue(page);
  await page.screenshot({ path: path.join(OUT, '11-phone-844x340-dialogue.png') });
  await page.evaluate(() => HBGame.previewEnding('gemini_true'));
  await waitVis(page, '.ending-panel');
  await page.waitForTimeout(1300);
  await page.screenshot({ path: path.join(OUT, '12-phone-844x340-ending.png') });
  await ctx.close();
}
/* 手机横屏 844×340：音乐盒 · 手动选曲（设置 → 音乐盒） */
{
  const { ctx, page } = await boot(browser, 844, 340, true, 'ph844lmusic', { t: 0, b: 21, l: 47, r: 47 });
  await page.evaluate(() => document.querySelector('[data-title="settings"]').click());
  await waitVis(page, '#open-music-pick');
  await page.evaluate(() => document.querySelector('#open-music-pick').click());
  await waitVis(page, '.music-grid');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '13-phone-844x340-music.png') });
  await ctx.close();
}
/* 小屏安卓横屏 800×304（Chrome 工具栏占位后；挖孔左右 safe 36 / 手势条 16）：Hub 底栏不盖内容 */
{
  const { ctx, page } = await boot(browser, 800, 304, true, 'ph800l', { t: 0, b: 16, l: 36, r: 36 });
  await newGame(page); await passHall(page); await passGC(page);
  await page.screenshot({ path: path.join(OUT, '14-phone-800x304-hub.png') });
  await ctx.close();
}
/* 全面屏横屏 932×376（浏览器工具栏占位后；刘海左右 safe 59 / 手势条 21）：走廊舞台 + 七扇门牌侧栏 */
{
  const { ctx, page } = await boot(browser, 932, 376, true, 'ph932l', { t: 0, b: 21, l: 59, r: 59 });
  await newGame(page); await passHall(page); await passGC(page);
  await page.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click());
  await waitVis(page, '#corridor-overlay');
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(OUT, '15-phone-932x376-corridor.png') });
  await ctx.close();
}
/* 全面屏横屏 932×376：标题双栏 + 全屏按钮 */
{
  const { ctx, page } = await boot(browser, 932, 376, true, 'ph932lt', { t: 0, b: 21, l: 59, r: 59 });
  await page.screenshot({ path: path.join(OUT, '16-phone-932x376-title.png') });
  await ctx.close();
}
/* 手机横屏 667×300（Safari 工具栏占位后）：走廊偶遇（三选项全见、不压对话框、立绘右栏） */
{
  const { ctx, page } = await boot(browser, 667, 300, true, 'ph667l');
  await newGame(page);
  await hallToChoice(page);
  await page.screenshot({ path: path.join(OUT, '17-phone-667x300-hallway.png') });
  await ctx.close();
}
/* 平板 820×1180（iPad Air 竖屏 safe 24/20）：Hub 双栏 */
{
  const { ctx, page } = await boot(browser, 820, 1180, true, 'tab820', { t: 24, b: 20, l: 0, r: 0 });
  await newGame(page); await passHall(page); await passGC(page);
  await page.screenshot({ path: path.join(OUT, '18-tablet-820x1180-hub.png') });
  await ctx.close();
}
/* 平板 1024×1366 竖屏（iPad Pro 12.9）：对话页（全部 HUD 按钮与文字） */
{
  const { ctx, page } = await boot(browser, 1024, 1366, true, 'tab1024p');
  await newGame(page); await passHall(page); await passGC(page);
  await toDialogue(page);
  await page.screenshot({ path: path.join(OUT, '19-tablet-1024x1366-dialogue.png') });
  await ctx.close();
}
/* 折叠屏展开 673×841：Hub（竖屏不触发旋屏守卫） */
{
  const { ctx, page } = await boot(browser, 673, 841, true, 'fold673');
  await newGame(page); await passHall(page); await passGC(page);
  await page.screenshot({ path: path.join(OUT, '20-fold-673x841-hub.png') });
  await ctx.close();
}

console.log('device shots done (20), errors', errors);
await browser.close();
if (errors.length) process.exit(1);
