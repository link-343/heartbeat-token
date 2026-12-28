import { chromium } from 'playwright-core';
import path from 'path';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const url = 'file:///' + path.resolve('index.html').replace(/\\/g, '/');
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const errors = [];
function hook(p) {
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
}
async function passGC(p) {
  await p.evaluate(() => {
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
  await p.waitForTimeout(120);
}
async function newGame(p) {
  await p.evaluate(() => document.querySelector('[data-title="new"]').click()); await p.waitForTimeout(80);
  await p.fill('#name-input', '小航'); await p.evaluate(() => document.querySelector('#name-confirm').click()); await p.waitForTimeout(400);
}
async function hallToChoice(p) {
  await p.evaluate(() => { let g = 0; while (g++ < 30) { if (document.querySelector('#hall-choice [data-hall-opt]')) break; const n = document.querySelector('#hall-next'); if (n) n.click(); else break; } });
  await p.waitForTimeout(300);
}
async function passHall(p, opt) {
  await hallToChoice(p);
  await p.evaluate((i) => { const o = document.querySelector('#hall-choice [data-hall-opt="' + i + '"]'); if (o) o.click(); }, opt == null ? 0 : opt);
  await p.waitForTimeout(150);
  await p.evaluate(() => { const g = document.querySelector('#hall-go'); if (g) g.click(); });
  await p.waitForTimeout(180);
}
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
hook(page);
await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(600);
await page.screenshot({ path: 'screenshots/01-title.png' });
// v3.41 homepage notice / credits / takedown declaration
await page.evaluate(() => document.querySelector('[data-title="notice"]').click()); await page.waitForTimeout(450);
await page.screenshot({ path: 'screenshots/67-notice.png' });
await page.keyboard.press('Escape'); await page.waitForTimeout(160);
// character archive
await page.evaluate(() => document.querySelector('[data-title="profile"]').click()); await page.waitForTimeout(500);
await page.screenshot({ path: 'screenshots/10-archive.png' });
await page.evaluate(() => { const sec = document.querySelector('.arc-tiers'); if (sec) sec.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(350);
await page.screenshot({ path: 'screenshots/28-archive-tiers.png' });
await page.evaluate(() => { const m = document.querySelector('#modal-content'); if (m) m.scrollTop = 0; }); await page.waitForTimeout(200);
await page.evaluate(() => document.querySelector('.arc-tab[data-arc="user"]').click()); await page.waitForTimeout(450);
await page.screenshot({ path: 'screenshots/11-archive-observer.png' });
await page.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await page.waitForTimeout(120);
// new game -> 走廊偶遇（第①幕）-> public group chat -> visit picker -> hub -> shop
await newGame(page);
await hallToChoice(page);
await page.screenshot({ path: 'screenshots/49-hallway-day1.png' });
await passHall(page);
await page.evaluate(() => { document.querySelector('#gc-next').click(); }); await page.waitForTimeout(120);
await page.evaluate(() => { document.querySelector('#gc-next').click(); }); await page.waitForTimeout(550);
await page.screenshot({ path: 'screenshots/23-groupchat.png' });
await page.evaluate(() => { let g = 0; while (g++ < 40) { if (document.querySelector('#gc-choice [data-gc-opt]')) break; const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
await page.evaluate(() => document.querySelector('#gc-choice [data-gc-opt="0"]').click()); await page.waitForTimeout(2750);
await page.evaluate(() => { const b = document.querySelector('#gc-body'); if (b) b.scrollTop = b.scrollHeight; }); await page.waitForTimeout(150);
await page.screenshot({ path: 'screenshots/24-visit-picker.png' });
await page.evaluate(() => document.querySelector('#gc-skip').click()); await page.waitForTimeout(350);
await page.screenshot({ path: 'screenshots/03-hub.png' });
await page.evaluate(() => document.querySelector('[data-hub-action="shop"]').click()); await page.waitForTimeout(250);
await page.screenshot({ path: 'screenshots/09-shop.png' });
await page.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await page.waitForTimeout(100);
await page.evaluate(() => document.querySelector('#hub-start').click()); await page.waitForTimeout(120);
await page.evaluate(() => document.querySelector('#chapter-overlay').click()); await page.waitForTimeout(80);
let guard = 0;
while (guard++ < 40) { const who = await page.evaluate(() => HBGame.getCurrent() && HBGame.getCurrent().who); if (who === 'claude') break; await page.evaluate(() => { const b = document.querySelector('#dialogue-box'); b.click(); b.click(); }); await page.waitForTimeout(4); }
await page.waitForTimeout(3000);
await page.screenshot({ path: 'screenshots/04-dialogue.png' });
// to first choice
guard = 0; while (guard++ < 80) { if (await page.evaluate(() => !document.querySelector('#choices-layer').classList.contains('hidden'))) break; await page.evaluate(() => { const b = document.querySelector('#dialogue-box'); b.click(); b.click(); }); await page.waitForTimeout(3); }
await page.waitForTimeout(500);
await page.screenshot({ path: 'screenshots/05-choice.png' });
await page.evaluate(() => document.querySelector('#choices-layer [data-idx="0"]').click());
await page.waitForTimeout(3000);
// finish Claude TRUE
const PREF = [1, 1, 0, 1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; let n = 0, g = 0, routeShot = false;
while (g++ < 4000) {
  const s = await page.evaluate(() => { const cur = HBGame.getCurrent(); const vis = id => { const el = document.querySelector(id); return el && !el.classList.contains('hidden'); }; return { ending: !document.querySelector('#screen-ending').classList.contains('hidden'), chapter: vis('#chapter-overlay'), hub: vis('#hub-overlay'), hall: vis('#hallway-overlay'), gc: vis('#groupchat-overlay'), choices: vis('#choices-layer'), cur: cur ? { choices: cur.choices ? cur.choices.map(c => ({ route: c.route || null })) : null } : null }; });
  if (s.ending) break;
  if (s.hall) { await passHall(page); continue; }
  if (s.gc) { await passGC(page); continue; }
  if (s.chapter) { await page.evaluate(() => document.querySelector('#chapter-overlay').click()); continue; }
  if (s.hub) { await page.evaluate(() => document.querySelector('#hub-start').click()); continue; }
  if (s.choices) {
    let idx;
    if (s.cur.choices.some(c => c.route)) {
      if (!routeShot) { await page.waitForTimeout(2800); await page.screenshot({ path: 'screenshots/13-route-choice.png' }); routeShot = true; }
      idx = s.cur.choices.findIndex(c => c.route === 'claude');
    } else idx = PREF[n++];
    await page.evaluate(i => document.querySelector('#choices-layer [data-idx="' + i + '"]').click(), idx); await page.waitForTimeout(3); continue;
  }
  await page.evaluate(() => { const b = document.querySelector('#dialogue-box'); if (b) { b.click(); b.click(); } }); await page.waitForTimeout(2);
}
await page.waitForTimeout(1900);
await page.screenshot({ path: 'screenshots/06-ending.png' });
await page.close();
// newcomers 4-cast scene
const p3 = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
hook(p3);
await p3.goto(url); await p3.evaluate(() => localStorage.clear()); await p3.reload(); await p3.waitForTimeout(300);
await newGame(p3); await passHall(p3); await passGC(p3);
await p3.evaluate(() => document.querySelector('#hub-start').click()); await p3.waitForTimeout(100);
await p3.evaluate(() => document.querySelector('#chapter-overlay').click()); await p3.waitForTimeout(80);
let g3 = 0;
while (g3++ < 300) {
  const s = await p3.evaluate(() => { const cur = HBGame.getCurrent(); const vis = id => { const el = document.querySelector(id); return el && !el.classList.contains('hidden'); }; return { hub: vis('#hub-overlay'), gc: vis('#groupchat-overlay'), chapter: vis('#chapter-overlay'), choices: vis('#choices-layer'), who: cur && cur.who, cast: HBGame.getState().cast }; });
  if (s.gc) { await passGC(p3); continue; }
  if (s.chapter) { await p3.evaluate(() => document.querySelector('#chapter-overlay').click()); continue; }
  if (s.hub) { await p3.evaluate(() => document.querySelector('#hub-start').click()); continue; }
  if (s.choices) { await p3.evaluate(() => document.querySelector('#choices-layer [data-idx="0"]').click()); await p3.waitForTimeout(3); continue; }
  if (s.who === 'qwen' && s.cast && s.cast.length === 4) break;
  await p3.evaluate(() => { const b = document.querySelector('#dialogue-box'); if (b) { b.click(); b.click(); } }); await p3.waitForTimeout(2);
}
await p3.waitForTimeout(3000);
await p3.screenshot({ path: 'screenshots/14-newcomers.png' });
await p3.close();
// Gemini hidden ending preview (debug only)
const p2 = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
hook(p2);
await p2.goto(url + '?debug=1'); await p2.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('hb_meta_v2', JSON.stringify({ v: 1, unlocked: ['claude_true','claude_normal','claude_bad','deepseek_true','deepseek_normal','deepseek_bad','chatgpt_true','chatgpt_normal','chatgpt_bad','qwen_true','qwen_normal','qwen_bad','kimi_true','kimi_normal','kimi_bad','doubao_true','doubao_normal','doubao_bad','grok_true','grok_normal','grok_bad','gemini_true'], sign: { lastDate: null, streak: 0, total: 7 }, bonusTokens: 0, settings: { bgm: false, sfx: false, speed: 'normal' }, lastName: '小航' }));
}); await p2.reload(); await p2.waitForTimeout(300);
await p2.evaluate(() => HBGame.previewEnding('gemini_true')); await p2.waitForTimeout(1700);
await p2.screenshot({ path: 'screenshots/08-hidden-ending.png' });
await p2.evaluate(() => document.querySelector('#ending-profile').click()); await p2.waitForTimeout(500);
await p2.evaluate(() => { document.querySelector('#modal-content').scrollTop = 560; }); await p2.waitForTimeout(250);
await p2.screenshot({ path: 'screenshots/12-archive-gemini.png' });
await p2.evaluate(() => { document.querySelector('#modal-content').scrollTop = 0; document.querySelector('.arc-tab[data-arc="qwen"]').click(); }); await p2.waitForTimeout(450);
await p2.screenshot({ path: 'screenshots/15-archive-qwen.png' });
await p2.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await p2.waitForTimeout(120);
await p2.evaluate(() => document.querySelector('#ending-title-btn').click()); await p2.waitForTimeout(250);
await p2.evaluate(() => document.querySelector('[data-title="gallery"]').click()); await p2.waitForTimeout(350);
await p2.screenshot({ path: 'screenshots/16-gallery.png' });
await p2.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await p2.waitForTimeout(120);
await p2.evaluate(() => { HBGame.getMeta().lastName = '小航'; document.querySelector('[data-title="appreciate"]').click(); }); await p2.waitForTimeout(350);
await p2.screenshot({ path: 'screenshots/65-appreciation.png' });
await p2.evaluate(() => document.querySelector('[data-ap-scene="claude_d6"]').click()); await p2.waitForTimeout(250);
await p2.evaluate(() => { document.querySelector('#ap-next').click(); document.querySelector('#ap-next').click(); }); await p2.waitForTimeout(300);
await p2.screenshot({ path: 'screenshots/66-appreciation-view.png' });
await p2.close();
// corridor & rooms (Claude 付费拜访 + 账单弹窗)
const pc = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
hook(pc);
await pc.goto(url); await pc.evaluate(() => localStorage.clear()); await pc.reload(); await pc.waitForTimeout(300);
await newGame(pc); await passHall(pc); await passGC(pc); await pc.waitForTimeout(2750);
await pc.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await pc.waitForTimeout(700);
/* v3.26：选中 Claude → 只有 401 的门开着（门扇收起、门洞暖光、地面光斑、灯箱发光），其余六扇保持关闭 */
await pc.evaluate(() => document.querySelector('.door[data-room="claude"]').click()); await pc.waitForTimeout(360);
await pc.screenshot({ path: 'screenshots/18-corridor.png' });
await pc.waitForTimeout(420);
await pc.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await pc.waitForTimeout(260);
await pc.evaluate(() => { HBGame.getState().tokens = 300; document.querySelector('.door[data-room="claude"]').click(); }); await pc.waitForTimeout(720);
await pc.evaluate(() => document.querySelector('[data-vs-ctx="max"]').click()); await pc.waitForTimeout(160);
await pc.evaluate(() => document.querySelector('[data-vs-eff="max"]').click()); await pc.waitForTimeout(350);
await pc.screenshot({ path: 'screenshots/29-visit-setup.png' });
await pc.evaluate(() => document.querySelector('#vs-confirm').click()); await pc.waitForTimeout(2200);
await pc.screenshot({ path: 'screenshots/19-room-claude.png' });
await pc.waitForTimeout(2900);
await pc.evaluate(() => document.querySelector('#room-bill').click()); await pc.waitForTimeout(450);
await pc.screenshot({ path: 'screenshots/31-model-bill.png' });
await pc.evaluate(() => document.querySelector('#mb-ledger').click()); await pc.waitForTimeout(450);
await pc.screenshot({ path: 'screenshots/30-ledger.png' });
await pc.evaluate(() => document.querySelector('#lg-catalog').click()); await pc.waitForTimeout(450);
await pc.screenshot({ path: 'screenshots/25-token-bill.png' });
await pc.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await pc.waitForTimeout(150);
await pc.close();
// 独立页面拜访 Grok（v3.38.2：入住日 405–408 不可拜访，改从第 2 日取景——Grok 已可拜访）
const pg = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
hook(pg);
await pg.goto(url + '?debug=1'); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForTimeout(300);
await newGame(pg); await passHall(pg); await passGC(pg); await pg.waitForTimeout(250);
await pg.evaluate(() => HBGame.devDay(2, null)); await pg.waitForTimeout(350);
await passGC(pg); await pg.waitForTimeout(350);
await pg.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await pg.waitForTimeout(650);
await pg.evaluate(() => document.querySelector('.door[data-room="grok"]').click()); await pg.waitForTimeout(720);
await pg.evaluate(() => document.querySelector('#vs-confirm').click()); await pg.waitForTimeout(2200);
await pg.screenshot({ path: 'screenshots/20-room-grok.png' });
await pg.close();
// 窄竖屏窗口（390×844，非触屏；v3.32 起手机竖屏由旋屏守卫拦截，手机页面见 screenshots/devices）
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const mp = await mctx.newPage();
hook(mp);
await mp.goto(url); await mp.evaluate(() => localStorage.clear()); await mp.reload(); await mp.waitForTimeout(500);
await mp.screenshot({ path: 'screenshots/02-title-mobile.png' });
await mp.evaluate(() => document.querySelector('[data-title="profile"]').click()); await mp.waitForTimeout(450);
await mp.screenshot({ path: 'screenshots/17-archive-mobile.png' });
await mp.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await mp.waitForTimeout(150);
await newGame(mp);
await hallToChoice(mp);
await mp.screenshot({ path: 'screenshots/52-hallway-mobile.png' });
await passHall(mp);
await mp.evaluate(() => { document.querySelector('#gc-next').click(); }); await mp.waitForTimeout(120);
await mp.evaluate(() => { document.querySelector('#gc-next').click(); }); await mp.waitForTimeout(550);
await mp.screenshot({ path: 'screenshots/26-groupchat-mobile.png' });
await mp.evaluate(() => { let g = 0; while (g++ < 40) { if (document.querySelector('#gc-choice [data-gc-opt]')) break; const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
await mp.evaluate(() => document.querySelector('#gc-choice [data-gc-opt="0"]').click()); await mp.waitForTimeout(2750);
await mp.evaluate(() => { const b = document.querySelector('#gc-body'); if (b) b.scrollTop = b.scrollHeight; }); await mp.waitForTimeout(150);
await mp.screenshot({ path: 'screenshots/27-visit-picker-mobile.png' });
await mp.evaluate(() => document.querySelector('#gc-skip').click()); await mp.waitForTimeout(300);
await mp.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await mp.waitForTimeout(650);
await mp.screenshot({ path: 'screenshots/21-corridor-mobile.png' });
/* v3.38.2：入住日 405–408 不可拜访，移动端房间截图改用 402 DeepSeek（鲸鱼窝） */
await mp.evaluate(() => document.querySelector('.door[data-room="deepseek"]').click()); await mp.waitForTimeout(720);
await mp.evaluate(() => document.querySelector('#vs-confirm').click()); await mp.waitForTimeout(2200);
await mp.screenshot({ path: 'screenshots/22-room-mobile.png' });
await mp.evaluate(() => document.querySelector('#room-ledger').click()); await mp.waitForTimeout(450);
await mp.screenshot({ path: 'screenshots/32-ledger-mobile.png' });
await mp.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await mp.waitForTimeout(220);
await mp.evaluate(() => document.querySelector('#room-leave').click()); await mp.waitForTimeout(300);
await mp.evaluate(() => document.querySelector('#hub-start').click()); await mp.waitForTimeout(100);
await mp.evaluate(() => document.querySelector('#chapter-overlay').click()); await mp.waitForTimeout(80);
let gg = 0; while (gg++ < 40) { const who = await mp.evaluate(() => HBGame.getCurrent() && HBGame.getCurrent().who); if (who === 'claude') break; await mp.evaluate(() => { const b = document.querySelector('#dialogue-box'); b.click(); b.click(); }); await mp.waitForTimeout(4); }
await mp.waitForTimeout(3000);
await mp.screenshot({ path: 'screenshots/07-dialogue-mobile.png' });
// 每日随机事件（v3.6）：群聊播报 / Hub 头条条 / 申诉小作文 / 套壳反转 / GPT 降智房间
const pe = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
hook(pe);
await pe.goto(url + '?debug=1'); await pe.evaluate(() => localStorage.clear()); await pe.reload(); await pe.waitForTimeout(300);
await newGame(pe); await passHall(pe); await passGC(pe); await pe.waitForTimeout(2750);
// 事件日走廊偶遇（封号回声：进入即截，Claude 低落立绘 + 事件徽章）
await pe.evaluate(() => { HBGame.devDay(2, 'claude_ban', true); }); await pe.waitForTimeout(950);
await pe.screenshot({ path: 'screenshots/50-hallway-event.png' });
await pe.evaluate(() => { HBGame.devDay(2, 'deepseek_down'); HBGame.getState().tokens = 200; }); await pe.waitForTimeout(400);
await pe.evaluate(() => document.querySelector('#gc-next').click()); await pe.waitForTimeout(650);
await pe.screenshot({ path: 'screenshots/34-event-groupchat.png' });
await passGC(pe); await pe.waitForTimeout(2800);
await pe.evaluate(() => { HBGame.devDay(2, 'claude_ban'); HBGame.getState().tokens = 200; }); await pe.waitForTimeout(350);
await passGC(pe); await pe.waitForTimeout(2800);
await pe.screenshot({ path: 'screenshots/33-event-hub.png' });
await pe.evaluate(() => document.querySelector('[data-ev-act="appeal"]').click()); await pe.waitForTimeout(500);
await pe.screenshot({ path: 'screenshots/35-event-appeal.png' });
await pe.evaluate(() => document.querySelector('[data-ap="ok"]').click()); await pe.waitForTimeout(2900);
await pe.evaluate(() => { HBGame.devDay(2, 'gpt_dumb'); HBGame.getState().tokens = 200; }); await pe.waitForTimeout(300);
await passGC(pe); await pe.waitForTimeout(2800);
await pe.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await pe.waitForTimeout(650);
await pe.evaluate(() => document.querySelector('.door[data-room="chatgpt"]').click()); await pe.waitForTimeout(720);
await pe.evaluate(() => document.querySelector('#vs-confirm').click()); await pe.waitForTimeout(2200);
await pe.screenshot({ path: 'screenshots/38-event-room-dumb.png' });
await pe.evaluate(() => document.querySelector('#room-leave').click()); await pe.waitForTimeout(350);
await pe.evaluate(() => { HBGame.devDay(2, 'claude_swap'); HBGame.getState().tokens = 200; }); await pe.waitForTimeout(300);
await passGC(pe); await pe.waitForTimeout(2800);
await pe.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await pe.waitForTimeout(650);
await pe.evaluate(() => document.querySelector('.door[data-room="claude"]').click()); await pe.waitForTimeout(720);
await pe.evaluate(() => document.querySelector('#vs-confirm').click()); await pe.waitForTimeout(2200);
await pe.screenshot({ path: 'screenshots/36-event-swap-chat.png' });
await pe.evaluate(() => document.querySelector('#swap-verify').click()); await pe.waitForTimeout(2900);
await pe.screenshot({ path: 'screenshots/37-event-swap-reveal.png' });
await pe.close();
// 窄竖屏 · 事件 Hub（非触屏窗口）
const mectx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const me = await mectx.newPage();
hook(me);
await me.goto(url + '?debug=1'); await me.evaluate(() => localStorage.clear()); await me.reload(); await me.waitForTimeout(400);
await newGame(me); await passHall(me); await passGC(me); await me.waitForTimeout(400);
await me.evaluate(() => { HBGame.devDay(2, 'claude_ban'); HBGame.getState().tokens = 200; }); await me.waitForTimeout(300);
await me.evaluate(() => { let g = 0; while (g++ < 100) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } const s = document.querySelector('#gc-skip'); if (s) s.click(); });
await me.waitForTimeout(2850);
await me.evaluate(() => { document.querySelector('#hub-overlay').scrollTop = 0; });
await me.screenshot({ path: 'screenshots/39-event-hub-mobile.png' });
await mectx.close();
// 404 主控室 & 主控灯箱（v3.7）
const pm = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
hook(pm);
await pm.goto(url + '?debug=1'); await pm.evaluate(() => localStorage.clear()); await pm.reload(); await pm.waitForTimeout(300);
await newGame(pm); await passHall(pm); await passGC(pm); await pm.waitForTimeout(2800);
await pm.evaluate(() => document.querySelector('#hub-main-chip').click()); await pm.waitForTimeout(450);
await pm.screenshot({ path: 'screenshots/40-main-room.png' });
await pm.evaluate(() => document.querySelector('[data-main-pick="claude"]').click()); await pm.waitForTimeout(2850);
await pm.screenshot({ path: 'screenshots/41-main-room-claude.png' });
await pm.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await pm.waitForTimeout(250);
await pm.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click()); await pm.waitForTimeout(700);
await pm.hover('.door[data-room="claude"]'); await pm.waitForTimeout(350);
await pm.screenshot({ path: 'screenshots/42-corridor-main.png' });
await pm.evaluate(() => { HBGame.getState().tokens = 300; document.querySelector('.door[data-room="claude"]').click(); }); await pm.waitForTimeout(720);
await pm.screenshot({ path: 'screenshots/43-visit-setup-main.png' });
await pm.evaluate(() => document.querySelector('#vs-confirm').click()); await pm.waitForTimeout(2200);
await pm.waitForTimeout(2900);
await pm.evaluate(() => document.querySelector('#room-bill').click()); await pm.waitForTimeout(450);
await pm.screenshot({ path: 'screenshots/44-model-bill-main.png' });
await pm.evaluate(() => document.querySelector('#modal-content [data-close]').click()); await pm.waitForTimeout(250);
await pm.evaluate(() => document.querySelector('#room-leave').click()); await pm.waitForTimeout(350);
// 第 4 日主力模型偶遇（Claude 主控间 + 主力模型 Claude）
await pm.evaluate(() => { const st = HBGame.getState(); st.route = 'claude'; HBGame.devDay(4, null, true); }); await pm.waitForTimeout(380);
await hallToChoice(pm);
await pm.waitForTimeout(250);
await pm.screenshot({ path: 'screenshots/51-hallway-route.png' });
// 事件日：群聊主控收尾发言 / 拜访卡主控标记 / 主控日志（红利 + 待处理 + 主控协议）
await pm.evaluate(() => { HBGame.devDay(2, 'deepseek_down'); HBGame.getState().tokens = 200; }); await pm.waitForTimeout(350);
await pm.evaluate(() => { let g = 0; while (g++ < 120) { if (document.querySelector('#gc-choice [data-gc-opt]')) break; const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
await pm.waitForTimeout(250);
await pm.evaluate(() => { const b = document.querySelector('#gc-body'); b.scrollTop = b.scrollHeight; }); await pm.waitForTimeout(180);
await pm.screenshot({ path: 'screenshots/47-groupchat-main.png' });
await pm.evaluate(() => document.querySelector('#gc-choice [data-gc-opt="0"]').click()); await pm.waitForTimeout(2800);
await pm.evaluate(() => { const b = document.querySelector('#gc-body'); b.scrollTop = b.scrollHeight; }); await pm.waitForTimeout(180);
await pm.screenshot({ path: 'screenshots/48-visit-picker-main.png' });
await pm.evaluate(() => document.querySelector('#gc-skip').click()); await pm.waitForTimeout(350);
await pm.evaluate(() => document.querySelector('#hub-main-chip').click()); await pm.waitForTimeout(450);
await pm.screenshot({ path: 'screenshots/46-main-room-event.png' });
await pm.close();
// 窄竖屏 · 主控室（非触屏窗口）
const mmctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const mmp = await mmctx.newPage();
hook(mmp);
await mmp.goto(url); await mmp.evaluate(() => localStorage.clear()); await mmp.reload(); await mmp.waitForTimeout(400);
await newGame(mmp);
await passHall(mmp);
await mmp.evaluate(() => { let g = 0; while (g++ < 120) { const opt = document.querySelector('#gc-choice [data-gc-opt]'); if (opt) { opt.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
await mmp.waitForTimeout(160);
await mmp.evaluate(() => { const s = document.querySelector('#gc-skip'); if (s) s.click(); }); await mmp.waitForTimeout(2800);
await mmp.evaluate(() => document.querySelector('#hub-main-chip').click()); await mmp.waitForTimeout(500);
await mmp.screenshot({ path: 'screenshots/45-main-room-mobile.png' });
await mmctx.close();
// 社畜的一周（v3.10）：双休日 Hub（0/2 名额）/ 双休日走廊 / 周末加时房间
const pw = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
hook(pw);
await pw.goto(url + '?debug=1'); await pw.evaluate(() => localStorage.clear()); await pw.reload(); await pw.waitForTimeout(300);
await newGame(pw);
await pw.evaluate(() => { const st = HBGame.getState(); st.route = 'claude'; st.flags['groupchat_3'] = true; st.flags['groupchat_4'] = true; st.flags['groupchat_5'] = true; HBGame.devDay(6, null, true); }); await pw.waitForTimeout(420);
await passHall(pw);
await pw.evaluate(() => { let g = 0; while (g++ < 90) { const o = document.querySelector('#gc-choice [data-gc-opt]'); if (o) { o.click(); break; } const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } }); await pw.waitForTimeout(280);
await pw.evaluate(() => document.querySelector('#gc-skip').click()); await pw.waitForTimeout(420);
await pw.screenshot({ path: 'screenshots/53-weekend-hub.png' });
await pw.evaluate(() => { HBGame.getState().tokens = 300; document.querySelector('[data-hub-action="corridor"]').click(); }); await pw.waitForTimeout(680);
await pw.screenshot({ path: 'screenshots/54-weekend-corridor.png' });
await pw.evaluate(() => document.querySelector('.door[data-room="claude"]').click()); await pw.waitForTimeout(720);
await pw.evaluate(() => document.querySelector('#vs-confirm').click()); await pw.waitForTimeout(2200);
await pw.screenshot({ path: 'screenshots/55-weekend-room.png' });
await pw.close();
// BGM 与版权说明（v3.12）：帮助页里的《稳稳的接住你（前辈主题）》说明
const pb = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
hook(pb);
await pb.goto(url + '?debug=1'); await pb.evaluate(() => localStorage.clear()); await pb.reload(); await pb.waitForTimeout(320);
await pb.evaluate(() => document.querySelector('[data-title="help"]').click()); await pb.waitForTimeout(420);
await pb.evaluate(() => {
  const ps = [...document.querySelectorAll('#modal-content p')];
  const target = ps.find(el => el.textContent.includes('BGM 与版权说明'));
  if (target) target.scrollIntoView({ block: 'center' });
});
await pb.waitForTimeout(360);
await pb.screenshot({ path: 'screenshots/56-bgm-credits.png' });
await pb.close();
// 音乐盒 · 手动选曲（v3.16）：设置 → 音乐盒，滚到「角色主题曲」分组并选中 ChatGPT 主题曲《落雪信箱回憶》（pm-53，CC0 1.0）
const pmb = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
hook(pmb);
await pmb.goto(url + '?debug=1'); await pmb.evaluate(() => localStorage.clear()); await pmb.reload(); await pmb.waitForTimeout(320);
await pmb.evaluate(() => document.querySelector('[data-title="settings"]').click()); await pmb.waitForTimeout(260);
await pmb.evaluate(() => document.querySelector('#open-music-pick').click()); await pmb.waitForTimeout(320);
await pmb.evaluate(() => { const t = [...document.querySelectorAll('.music-group-title')].find(e => e.textContent.includes('角色主题曲')); if (t) t.scrollIntoView({ block: 'start' }); });
await pmb.waitForTimeout(200);
await pmb.evaluate(() => document.querySelector('[data-music-pick="pm-53"]').click());
await pmb.waitForFunction(() => HBGame.isOggPlaying(), null, { timeout: 15000 }).catch(() => {});
await pmb.waitForTimeout(650);
await pmb.screenshot({ path: 'screenshots/57-music-box.png' });
await pmb.close();
console.log('shots done, errors', errors);
await browser.close();
