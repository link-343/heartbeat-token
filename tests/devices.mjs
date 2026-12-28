/* ============================================================
   心跳 Token — 多端适配测试（电脑 / 平板 / 手机 / 全面屏 / 折叠屏）
   可单独运行：node build.js && node tests/devices.mjs
   也被 tests/verify.mjs 第 14 项调用：runDeviceMatrix(browser, hook)
   覆盖：1920×1080 / 1440×900 / 1366×768 桌面
         平板 1366×1024 / 1180×820 / 1024×768 / 1024×700（Safari 工具栏占位）/ 1024×1366 / 834×1194 / 820×1180 / 768×1024 / 600×960（7 寸安卓）
         折叠屏 673×841（竖屏）/ 841×673（横屏）
         手机横屏 932×376 / 844×340 / 844×280 / 800×304 / 667×300 / 667×280（v3.33：按地址栏 / 工具栏占位后的真实可视高度；v3.36 新增超短屏 280 全流程）
         手机竖屏 430×932 / 393×852 / 390×844 / 375×667 / 360×800 / 320×568（v3.32：断言旋屏提示拦截 + 旋转到横屏后解锁并可开始游戏）
   v3.19：带 safe 的设备注入 --sat/--sab/--sal/--sar 模拟刘海 / 灵动岛 / 手势条 / 横屏左右安全区，
          并断言关键元素落在安全区矩形内
   ============================================================ */
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEVICES } from './device-data.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const FILE_URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');

/* v3.37：真实设备参数表移到 ./device-data.mjs（公开 CSS 视口 / 安全区数据） */
export { DEVICES };

/* v3.32：手机竖屏（触屏 + 竖屏 + 短边 ≤540）只显示旋屏提示，旋转到横屏后解锁并可开始游戏 */
async function runRotateGuard(browser, dev, hook) {
  const T = (m) => dev.id + '（' + dev.w + '×' + dev.h + '）' + m;
  const ctx = await browser.newContext({ viewport: { width: dev.w, height: dev.h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  hook(page, 'dev-' + dev.id);
  await page.goto(FILE_URL + '?debug=1', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(320);
  const g = await page.evaluate(() => {
    const el = document.querySelector('#rotate-guard');
    const cs = el ? getComputedStyle(el) : null;
    const r = el ? el.getBoundingClientRect() : null;
    const app = document.querySelector('#app');
    const btn = document.querySelector('#screen-title [data-title="new"]');
    const b = btn ? btn.getBoundingClientRect() : null;
    const top = b ? document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) : null;
    return {
      lock: document.documentElement.classList.contains('rotate-lock'),
      display: cs && cs.display, vis: cs && cs.visibility,
      rect: r && { l: r.left, r: r.right, t: r.top, b: r.bottom },
      text: (el ? el.textContent : '').replace(/\s+/g, ' '),
      appVis: app ? getComputedStyle(app).visibility : null,
      topClosest: top ? (top.closest('#rotate-guard') ? 'guard' : top.closest('#screen-title') ? 'title' : top.tagName) : 'none',
      noX: document.documentElement.scrollWidth <= innerWidth + 1,
      api: window.HBGame && typeof window.HBGame.isRotateLocked === 'function' ? window.HBGame.isRotateLocked() : null,
      vpPortrait: document.documentElement.classList.contains('vp-portrait'),
      vpHeight: window.HBGame && HBGame.getViewport ? HBGame.getViewport().height : 0,
      appH: getComputedStyle(document.documentElement).getPropertyValue('--app-h').trim()
    };
  });
  assert(g.lock && g.api === true && g.display === 'flex' && g.vis !== 'hidden' && g.vpPortrait && g.vpHeight === dev.h && g.appH === dev.h + 'px', T('手机竖屏应显示旋屏提示并锁定 / v3.37 视口变量异常：' + JSON.stringify(g)));
  assert(g.text.includes('请切换手机方向后再开始游戏') && g.rect && g.rect.l >= -1 && g.rect.r <= dev.w + 1 && g.rect.t >= -1 && g.rect.b <= dev.h + 1 && g.noX, T('旋屏提示文案 / 尺寸异常：' + JSON.stringify(g.rect)));
  assert(g.appVis === 'hidden' && g.topClosest === 'guard', T('手机竖屏时游戏不应可操作（标题按钮被旋屏提示拦截）：' + JSON.stringify({ appVis: g.appVis, top: g.topClosest })));
  /* 旋转到横屏（宽高互换）→ 旋屏提示消失、标题可点、可进入起名弹窗 */
  await page.setViewportSize({ width: dev.h, height: dev.w });
  await page.waitForTimeout(360);
  const g2 = await page.evaluate(() => {
    const el = document.querySelector('#rotate-guard');
    const cs = el ? getComputedStyle(el) : null;
    const app = document.querySelector('#app');
    const btn = document.querySelector('#screen-title [data-title="new"]');
    const b = btn ? btn.getBoundingClientRect() : null;
    const top = b ? document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) : null;
    return {
      lock: document.documentElement.classList.contains('rotate-lock'),
      display: cs && cs.display, appVis: app ? getComputedStyle(app).visibility : null,
      topClosest: top ? (top.closest('#screen-title [data-title="new"]') ? 'new' : top.closest('#rotate-guard') ? 'guard' : top.tagName) : 'none',
      api: window.HBGame && typeof window.HBGame.isRotateLocked === 'function' ? window.HBGame.isRotateLocked() : null
    };
  });
  assert(!g2.lock && g2.api === false && g2.display === 'none' && g2.appVis !== 'hidden' && g2.topClosest === 'new', T('旋转到横屏后应解锁并露出标题页：' + JSON.stringify(g2)));
  await page.evaluate(() => document.querySelector('#screen-title [data-title="new"]').click());
  await page.waitForSelector('#name-input', { state: 'visible', timeout: 5000 });
  const modal = await page.evaluate(() => { const m = document.querySelector('#modal-content').getBoundingClientRect(); return { l: m.left, r: m.right, t: m.top, b: m.bottom, noX: document.documentElement.scrollWidth <= innerWidth + 1 }; });
  assert(modal.l >= 0 && modal.r <= dev.h + 1 && modal.t >= 0 && modal.b <= dev.w + 1 && modal.noX, T('旋转到横屏后起名弹窗溢出：' + JSON.stringify(modal)));
  await ctx.close();
  return dev.id;
}

async function runOne(browser, dev, hook) {
  /* v3.32：竖屏手机不再跑全流程，只验证旋屏提示与旋转解锁（横屏手机由 landscape 设备跑全流程） */
  if (dev.touch && dev.h > dev.w && Math.min(dev.w, dev.h) <= 540) return runRotateGuard(browser, dev, hook);
  const T = (m) => dev.id + '（' + dev.w + '×' + dev.h + '）' + m;
  const ctx = await browser.newContext({ viewport: { width: dev.w, height: dev.h }, deviceScaleFactor: 1, isMobile: dev.touch, hasTouch: dev.touch });
  const page = await ctx.newPage();
  hook(page, 'dev-' + dev.id);
  await page.goto(FILE_URL + '?debug=1', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(320);
  const SAFE = dev.safe || { t: 0, b: 0, l: 0, r: 0 };
  const inSafe = (r, pad = 1) => !!r && r.l >= SAFE.l - pad && r.r <= dev.w - SAFE.r + pad && r.t >= SAFE.t - pad && r.b <= dev.h - SAFE.b + pad;
  if (dev.safe) {
    await page.evaluate((s) => {
      const st = document.documentElement.style;
      st.setProperty('--sat', s.t + 'px'); st.setProperty('--sab', s.b + 'px');
      st.setProperty('--sal', s.l + 'px'); st.setProperty('--sar', s.r + 'px');
    }, dev.safe);
    await page.waitForTimeout(90);
  }
  await page.evaluate(() => {
    window.__T = {
      rect(sel) { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; },
      hit(sel) {
        const e = document.querySelector(sel); if (!e) return false;
        const b = e.getBoundingClientRect(); if (b.width <= 0 || b.height <= 0) return false;
        const x = b.left + b.width / 2, y = b.top + b.height / 2;
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
        const top = document.elementFromPoint(x, y);
        return !!top && (top === e || e.contains(top) || top.contains(e));
      },
      font(sel) { const e = document.querySelector(sel); return e ? parseFloat(getComputedStyle(e).fontSize) : 0; },
      smallTargets() {
        const out = [];
        document.querySelectorAll('button, [role="button"], input, a').forEach(el => {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') return;
          if (el.closest('.hidden')) return;
          const b = el.getBoundingClientRect();
          if (b.width <= 0 || b.height <= 0) return;
          if (b.right < 0 || b.left > innerWidth || b.bottom < 0 || b.top > innerHeight) return;
          if (Math.min(b.width, b.height) < 33.5) {
            out.push({ cls: String(el.className || el.id || el.tagName).slice(0, 36), txt: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 10), w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 });
          }
        });
        return out;
      }
    };
  });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  /* 等入场 / 过渡动画结束再量尺寸：hubIn 从 scale(.985) 起，量早了会把 34px 的触控目标量成 33.5px（偶发失败） */
  const settle = async (max = 1400) => {
    await page.evaluate(async (max) => {
      const t0 = performance.now();
      while (performance.now() - t0 < max) {
        const running = document.getAnimations().filter(a => {
          if (a.playState !== 'running') return false;
          const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
          return !t || t.iterations !== Infinity;
        });
        if (!running.length) break;
        await new Promise(r => setTimeout(r, 40));
      }
    }, max);
  };
  const scanTargets = async (state) => {
    if (!dev.touch) return;
    await settle();
    const small = await ev(() => window.__T.smallTargets());
    assert.equal(small.length, 0, T('触控目标过小（<34px）@' + state + '：' + JSON.stringify(small)));
  };
  const inV = (r) => r && r.l >= -1 && r.r <= dev.w + 1 && r.t >= -1 && r.b <= dev.h + 1;
  const waitVis = (sel, timeout = 9000) => page.waitForSelector(sel, { state: 'visible', timeout });

  /* ---- 1) 标题页 ---- */
  const title = await ev(() => {
    const btns = [...document.querySelectorAll('#screen-title .menu-btn')].map(b => { const x = b.getBoundingClientRect(); return { l: x.left, r: x.right, t: x.top, b: x.bottom }; });
    const pillEls = [...document.querySelectorAll('#screen-title .pill-btn')].filter(b => getComputedStyle(b).display !== 'none' && !b.closest('.hidden'));
    const tcs = pillEls.map(b => { const x = b.getBoundingClientRect(); return { l: x.left, r: x.right, t: x.top, b: x.bottom }; });
    const vp = (window.HBGame && HBGame.getViewport) ? HBGame.getViewport() : null;
    const appH = getComputedStyle(document.documentElement).getPropertyValue('--app-h').trim();
    /* v3.39：立绘透明画布的内容内缩（左 / 右 / 上 / 下，占画布比例），用于判断「可见内容是否出画」 */
    const INSET = { claude: [0.119, 0.095, 0.009, 0], deepseek: [0.117, 0.093, 0.018, 0.002], chatgpt: [0.117, 0.099, 0.007, 0.008], qwen: [0.142, 0.13, 0.028, 0.012], kimi: [0.155, 0.089, 0.031, 0], doubao: [0.225, 0.194, 0, 0.012], grok: [0.103, 0.092, 0.027, 0.045] };
    const cast = [...document.querySelectorAll('#title-heroes .hero-slot')].map(e => {
      const art = e.querySelector('.sprite-art'); const sb = e.getBoundingClientRect(); const b = art ? art.getBoundingClientRect() : sb;
      const cs = getComputedStyle(e); const id = art ? art.dataset.char : '';
      const ins = INSET[id] || [0.1, 0.1, 0.02, 0.02];
      const mask = (cs.maskImage && cs.maskImage !== 'none') ? cs.maskImage : (cs.webkitMaskImage || 'none');
      return {
        id, name: e.dataset.name || '', z: cs.zIndex, anim: cs.animationName, mask, ovf: cs.overflow,
        w: Math.round(b.width), h: Math.round(b.height), slotH: Math.round(sb.height), cx: Math.round(b.left + b.width / 2), top: Math.round(b.top),
        cl: Math.round(b.left + ins[0] * b.width), cr: Math.round(b.right - ins[1] * b.width),
        ct: Math.round(b.top + ins[2] * b.height), cb: Math.round(b.bottom - ins[3] * b.height),
        iw: innerWidth, ih: innerHeight
      };
    });
    /* v3.42：标题页第 8 位少女邻居 · Gemini 剪影（独立于 7 个 hero-slot）；v3.43：全端可见、站最右地面线、固定不浮动、身高等比 */
    const gsEl = document.querySelector('#title-gemini');
    const gsArtEl = gsEl ? gsEl.querySelector('.sprite-art[data-char="gemini"]') : null;
    const gsImg = gsEl ? gsEl.querySelector('.sprite-img') : null;
    const gsCs = gsEl ? getComputedStyle(gsEl) : null;
    const gsImgCs = gsImg ? getComputedStyle(gsImg) : null;
    const gsB = gsEl ? gsEl.getBoundingClientRect() : null;
    const gsTagEl = gsEl ? gsEl.querySelector('.gs-tag') : null;
    const gsTagB = gsTagEl ? gsTagEl.getBoundingClientRect() : null;
    const R2 = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
    const heroesB = R2('#title-heroes');
    const gs = { present: !!gsEl, art: !!gsArtEl, disp: gsCs ? gsCs.display : 'missing', pe: gsCs ? gsCs.pointerEvents : '', anim: gsCs ? gsCs.animationName : '', imgAnim: gsImgCs ? gsImgCs.animationName : '', op: gsCs ? parseFloat(gsCs.opacity) : 0, r: gsB ? { l: gsB.left, r: gsB.right, t: gsB.top, b: gsB.bottom, w: gsB.width, h: gsB.height } : null, tag: gsTagB ? { l: gsTagB.left, r: gsTagB.right, t: gsTagB.top, b: gsTagB.bottom, w: gsTagB.width, h: gsTagB.height } : null };
    return { noX: document.documentElement.scrollWidth <= innerWidth + 1, btns, tcs, newHit: window.__T.hit('#screen-title [data-title="new"]'), profileHit: window.__T.hit('[data-title="profile"]'), apprHit: window.__T.hit('#screen-title [data-title="appreciate"]'), noticeHit: window.__T.hit('#screen-title [data-title="notice"]'), fsHit: window.__T.hit('#btn-fullscreen'), vp, appH, vpLand: document.documentElement.classList.contains('vp-landscape'), vpPortrait: document.documentElement.classList.contains('vp-portrait'), cast, gs, heroesB, copyR: R2('#screen-title .title-copy'), sideR: R2('#screen-title .title-side') };
  });
  const phoneLand = dev.touch && dev.w > dev.h && Math.min(dev.w, dev.h) <= 540;
  assert(title.noX, T('标题页横向溢出'));
  assert(title.btns.length === 4 && title.btns.every(inV) && title.btns.every(inSafe), T('标题页 4 个主菜单按钮应免滚动全部落在视口（含安全区）内：' + JSON.stringify(title.btns)));
  assert(title.tcs.length === (phoneLand ? 8 : 7) && title.tcs.every(inV) && title.tcs.every(inSafe), T('标题页顶部 / 底部 pill 按钮（含公告）超出视口或安全区：' + JSON.stringify(title.tcs)));
  assert(title.newHit && title.profileHit && title.apprHit && title.noticeHit && (!phoneLand || title.fsHit), T('标题页按钮被遮挡不可点（公告 / 鉴赏 / 手机横屏全屏按钮应可见可点）：' + JSON.stringify({ newHit: title.newHit, profileHit: title.profileHit, apprHit: title.apprHit, noticeHit: title.noticeHit, fsHit: title.fsHit })));
  assert(title.cast.length === 7 && new Set(title.cast.map(c => c.id)).size === 7 && title.cast.every(c => c.id && c.w > 24 && c.h > 24), T('开屏七人组像异常（应 7 位不同模型且尺寸有效）：' + JSON.stringify(title.cast)));
  /* v3.39：全身不剪裁（立绘高度 = 槽位高度、无遮罩渐隐、槽位不裁切）+ 固定不浮动（animation: none） */
  assert(title.cast.every(c => c.anim === 'none' && c.mask === 'none' && c.ovf === 'visible' && Math.abs(c.h - c.slotH) <= 1), T('v3.39 开屏组像应固定不浮动且不剪裁：' + JSON.stringify(title.cast.map(c => ({ id: c.id, anim: c.anim, mask: c.mask, ovf: c.ovf, h: c.h, slotH: c.slotH })))));
  assert(title.cast.every(c => c.cl >= -1 && c.cr <= c.iw + 1 && c.ct >= -1 && c.cb <= c.ih + 1), T('v3.39 开屏组像可见内容不应出画：' + JSON.stringify(title.cast.map(c => ({ id: c.id, l: c.cl, r: c.cr, t: c.ct, b: c.cb, iw: c.iw, ih: c.ih })))));
  /* v3.44：日系 galge 群像站位——左→右顺序、中心 C 位最大最前、前层 > 次层 > 外侧翼 */
  const byId = Object.fromEntries(title.cast.map(c => [c.id, c]));
  const order = ['doubao', 'kimi', 'claude', 'deepseek', 'chatgpt', 'qwen', 'grok'];
  assert(order.every((id, i) => i === 0 || byId[id].cx > byId[order[i - 1]].cx), T('v3.44 开屏群像应保持左→右站位顺序：' + JSON.stringify(order.map(id => [id, byId[id].cx]))));
  const maxZ = Math.max(...title.cast.map(c => Number(c.z) || 0));
  assert(Number(byId.deepseek.z) === maxZ && Number(byId.deepseek.z) > Number(byId.chatgpt.z) && Number(byId.chatgpt.z) > Number(byId.claude.z) && Number(byId.claude.z) > Number(byId.kimi.z) && Number(byId.kimi.z) >= Number(byId.doubao.z) && Number(byId.grok.z) <= Number(byId.kimi.z), T('v3.44 群像层级应为 中心 > 前层 > 次层 > 外侧：' + JSON.stringify(title.cast.map(c => [c.id, c.z]))));
  assert(byId.deepseek.h >= byId.chatgpt.h && byId.chatgpt.h > byId.claude.h && byId.claude.h > byId.qwen.h && byId.claude.h > byId.doubao.h && byId.chatgpt.h > byId.grok.h, T('v3.44 群像身高应为中心 > 前层 > 后层：' + JSON.stringify(title.cast.map(c => [c.id, c.h]))));
  /* v3.45：群像三层景深——后层脚位抬高（前低后高），前层贴地，后排压到前层之后 */
  assert(byId.doubao.cb < byId.deepseek.cb - 5 && byId.kimi.cb < byId.deepseek.cb - 3 && byId.qwen.cb < byId.deepseek.cb - 3 && byId.grok.cb < byId.deepseek.cb - 5, T('v3.45 群像后层脚位应高于前层（前低后高透视）：' + JSON.stringify(title.cast.map(c => [c.id, c.cb])) + ' deepseek=' + byId.deepseek.cb));
  assert(byId.doubao.cb < byId.kimi.cb - 2 && byId.grok.cb < byId.qwen.cb - 2, T('v3.45 最外侧后层脚位应高于中层（三层景深）：' + JSON.stringify(title.cast.map(c => [c.id, c.cb]))));
  /* v3.43 / v3.45：Gemini 剪影全端可见（不再在手机横屏隐藏）· 站在 Grok 右后方同一地面平面（后层脚位略高）· 贴靠 Grok（可见轮廓重叠 ≥8% 身宽）· 固定不浮动 · 身高等比 64%–68% · 不压文案 / 侧栏卡 */
  assert(title.gs.present && title.gs.art && title.gs.disp !== 'none' && title.gs.pe === 'none' && title.gs.anim === 'none' && title.gs.imgAnim === 'none' && title.gs.op >= 0.85 && title.gs.r.w > 20 && title.gs.r.h > 20 && title.gs.r.l >= -1 && title.gs.r.r <= dev.w + 1 && title.gs.r.t >= -1 && title.gs.r.b <= dev.h + 1, T('v3.43 标题页 Gemini 剪影异常（全端应可见、含 Gemini 立绘、固定不浮动、pointer-events:none 且在视口内）：' + JSON.stringify(title.gs)) + ' dev=' + JSON.stringify({ w: dev.w, h: dev.h }));
  assert(title.gs.tag && title.gs.tag.w > 20 && title.gs.tag.h > 8 && title.gs.tag.l >= -1 && title.gs.tag.r <= dev.w + 1 && title.gs.tag.t >= -1 && title.gs.tag.b <= dev.h + 1, T('v3.43 Gemini 剪影名牌「409 · GEMINI」应完整落在视口内：' + JSON.stringify(title.gs.tag) + ' dev=' + JSON.stringify({ w: dev.w, h: dev.h })));
  const gsGroundTol = title.heroesB.h * 0.05;
  assert(Math.abs(title.gs.r.b - byId.grok.cb) <= gsGroundTol + 6, T('v3.45 Gemini 剪影应与 Grok 在同一地面平面（后层脚位略高）：' + JSON.stringify({ gsB: title.gs.r.b, grokCb: byId.grok.cb, tol: gsGroundTol })));
  assert(byId.grok.cr - title.gs.r.l >= title.gs.r.w * 0.08 && title.gs.r.l > byId.grok.cx, T('v3.45 Gemini 剪影应贴靠 Grok 右后方（可见轮廓重叠，不再远隔）：' + JSON.stringify({ gsL: title.gs.r.l, gsW: title.gs.r.w, grokCr: byId.grok.cr, grokCx: byId.grok.cx })));
  const gsRatio = title.gs.r.h / title.heroesB.h;
  assert(gsRatio >= 0.55 && gsRatio <= 0.78, T('v3.43 Gemini 剪影体积应与七人组像成比例（约 64%–68%）：' + gsRatio.toFixed(3)));
  const hitRect = (a, b) => !!(a && b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1);
  assert(!hitRect(title.gs.r, title.copyR) && !hitRect(title.gs.r, title.sideR), T('v3.43 Gemini 剪影不应压住标题文案 / 侧栏卡：' + JSON.stringify({ gs: title.gs.r, copy: title.copyR, side: title.sideR })));
  assert(title.vp && title.vp.orientation === (dev.h >= dev.w ? 'portrait' : 'landscape') && title.vp.height === dev.h && title.appH === dev.h + 'px' && (dev.w > dev.h ? title.vpLand : title.vpPortrait), T('v3.37 运行期视口变量 / 方向类异常：' + JSON.stringify({ vp: title.vp, appH: title.appH, land: title.vpLand, port: title.vpPortrait })));
  await scanTargets('title');

  /* ---- 2) 起名弹窗 ---- */
  await page.evaluate(() => document.querySelector('[data-title="new"]').click());
  await waitVis('#name-input');
  await page.waitForTimeout(120);
  const nm = await ev(() => {
    const m = document.querySelector('#modal-content').getBoundingClientRect();
    const inp = document.querySelector('#name-input');
    return { modal: { l: m.left, r: m.right, t: m.top, b: m.bottom }, font: parseFloat(getComputedStyle(inp).fontSize), confirmHit: window.__T.hit('#name-confirm'), noX: document.documentElement.scrollWidth <= innerWidth + 1 };
  });
  assert(inV(nm.modal) && inSafe(nm.modal) && nm.noX, T('起名弹窗超出视口 / 安全区或横向溢出：' + JSON.stringify(nm.modal)));
  assert(nm.font >= 16, T('起名输入框字号应 ≥16px（避免 iOS 聚焦时放大页面）：' + nm.font));
  if (phoneLand) { const fC = await ev(() => window.__T.font('.contract-line')); assert(fC >= 10.5, T('v3.37 横屏紧凑档契约条款字号过小：' + fC)); }
  await page.evaluate(() => { const b = document.querySelector('#name-confirm'); if (b) b.scrollIntoView({ block: 'nearest' }); });
  await page.waitForTimeout(100);
  assert(await ev(() => window.__T.hit('#name-confirm')), T('起名弹窗「签下使用协议」不可点'));
  await scanTargets('name-modal');
  await page.fill('#name-input', '小航');
  await page.evaluate(() => document.querySelector('#name-confirm').click());
  await waitVis('#hallway-overlay');
  await page.waitForTimeout(180);

  /* ---- 3) 第①幕 · 走廊偶遇 ---- */
  await ev(() => { let g = 0; while (g++ < 30) { if (document.querySelector('#hall-choice [data-hall-opt]')) break; const n = document.querySelector('#hall-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(220);
  const hall = await ev(() => {
    const wrap = document.querySelector('.hall-dlg-wrap');
    return {
      shellHidden: !wrap || getComputedStyle(wrap).display === 'none',
      shell: window.__T.rect('.hall-dlg'),
      opts: [0, 1, 2].map(i => window.__T.rect('#hall-choice [data-hall-opt="' + i + '"]')),
      optHit: window.__T.hit('#hall-choice [data-hall-opt="0"]'),
      noX: document.documentElement.scrollWidth <= innerWidth + 1
    };
  });
  /* v3.36：≤330 高横屏选项出现时对话框让位（题目已在选项面板内），对话框隐藏时只要求选项全见可点 */
  assert(((hall.shellHidden && hall.shell && hall.shell.w === 0) || (inV(hall.shell) && inSafe(hall.shell))) && hall.noX, T('走廊偶遇外壳超出视口 / 安全区或横向溢出：' + JSON.stringify({ shellHidden: hall.shellHidden, shell: hall.shell })));
  assert(hall.opts.length === 3 && hall.opts.every(inV) && hall.opts.every(inSafe) && hall.optHit, T('走廊偶遇 3 个选项超出视口 / 安全区或不可点：' + JSON.stringify(hall.opts)));
  if (dev.touch) assert(hall.opts.every(o => o.h >= 42), T('走廊偶遇选项触控高度应 ≥42px：' + JSON.stringify(hall.opts.map(o => Math.round(o.h)))));
  if (phoneLand) { const fOpt = await ev(() => window.__T.font('#hall-choice .gc-opt')); const fLine = hall.shellHidden ? 99 : await ev(() => window.__T.font('.hall-line')); assert(fOpt >= 12 && fLine >= 12, T('v3.37 横屏紧凑档字号过小：偶遇选项 ' + fOpt + ' / 台词 ' + fLine)); }
  await scanTargets('hallway');
  await page.evaluate(() => document.querySelector('#hall-choice [data-hall-opt="0"]').click());
  await page.waitForTimeout(160);
  const go = await ev(() => ({ hit: window.__T.hit('#hall-go'), r: window.__T.rect('#hall-go') }));
  assert(go.hit && inV(go.r) && inSafe(go.r), T('「进宿舍群聊」按钮超出视口 / 安全区或不可点：' + JSON.stringify(go.r)));
  await page.evaluate(() => document.querySelector('#hall-go').click());
  await waitVis('#groupchat-overlay');
  await page.waitForTimeout(180);

  /* ---- 4) 第②幕 · 线上宿舍聊天群 + 拜访选择 ---- */
  await ev(() => { let g = 0; while (g++ < 60) { if (document.querySelector('#gc-choice [data-gc-opt]')) break; const n = document.querySelector('#gc-next'); if (n) n.click(); else break; } });
  await page.waitForTimeout(180);
  const gc = await ev(() => ({
    open: !document.querySelector('#groupchat-overlay').classList.contains('hidden'),
    shell: window.__T.rect('.gc-shell'), head: window.__T.rect('.gc-head'), stage: window.__T.rect('.gc-stage'), foot: window.__T.rect('.gc-foot'),
    optHit: window.__T.hit('#gc-choice [data-gc-opt="0"]'),
    noX: document.documentElement.scrollWidth <= innerWidth + 1
  }));
  assert(gc.open && inV(gc.shell) && inSafe(gc.shell) && inSafe(gc.head) && inSafe(gc.stage) && (!gc.foot || inSafe(gc.foot)) && gc.optHit && gc.noX, T('群聊面板溢出 / 越出安全区或选项不可点：' + JSON.stringify({ shell: gc.shell, optHit: gc.optHit })));
  await scanTargets('groupchat');
  if (phoneLand) { const fG = await ev(() => window.__T.font('#gc-choice .gc-opt')); assert(fG >= 12, T('v3.37 横屏紧凑档群聊选项字号过小：' + fG)); }
  await page.evaluate(() => document.querySelector('#gc-choice [data-gc-opt="0"]').click());
  await waitVis('.gc-picker');
  await page.evaluate(() => { const b = document.querySelector('#gc-body'); if (b) b.scrollTop = b.scrollHeight; });
  await page.waitForTimeout(160);
  const pk = await ev(() => {
    const cards = [...document.querySelectorAll('.gc-visit-card')].map(c => { const b = c.getBoundingClientRect(); return { l: b.left, r: b.right }; });
    return { picker: window.__T.rect('.gc-picker'), cards, skip: window.__T.rect('#gc-skip'), skipHit: window.__T.hit('#gc-skip'), noX: document.documentElement.scrollWidth <= innerWidth + 1 };
  });
  assert(pk.picker.l >= SAFE.l - 1 && pk.picker.r <= dev.w - SAFE.r + 1 && pk.cards.length === 7 && pk.cards.every(c => c.l >= SAFE.l - 1 && c.r <= dev.w - SAFE.r + 1) && pk.noX, T('群聊拜访选择面板溢出 / 越出安全区：' + JSON.stringify({ picker: pk.picker, n: pk.cards.length })));
  assert(pk.skipHit && inV(pk.skip) && inSafe(pk.skip), T('「今天先不串门」按钮不可点、超出视口或安全区：' + JSON.stringify(pk.skip)));
  await page.evaluate(() => document.querySelector('#gc-skip').click());
  await waitVis('#hub-overlay');
  await page.waitForTimeout(180);
  await settle();

  /* ---- 5) Hub：主按钮首屏吸底可点 ---- */
  const hub = await ev(() => {
    const o = document.querySelector('#hub-overlay');
    o.scrollTop = 0;
    const g = document.querySelector('.hub-grid');
    return {
      open: !o.classList.contains('hidden'),
      panel: window.__T.rect('.hub-panel'),
      start: window.__T.rect('#hub-start'),
      startHit: window.__T.hit('#hub-start'),
      cols: getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean).length,
      noX: document.documentElement.scrollWidth <= innerWidth + 1
    };
  });
  assert(hub.open && hub.panel.l >= SAFE.l - 1 && hub.panel.r <= dev.w - SAFE.r + 1 && hub.panel.t >= SAFE.t - 1 && hub.noX, T('Hub 面板横向溢出或越出安全区：' + JSON.stringify(hub.panel)));
  assert(hub.startHit && inV(hub.start) && inSafe(hub.start), T('Hub「开始今天的故事」应在首屏可见、可点且在安全区内：' + JSON.stringify(hub.start)));
  if (phoneLand) { const fH = await ev(() => window.__T.font('.hub-brief')); assert(fH >= 12, T('v3.37 横屏紧凑档 Hub 简报字号过小：' + fH)); }
  if (dev.kind === 'tablet' || dev.kind === 'fold' || ['tablet-768', 'tablet-820', 'tablet-834', 'tablet-600', 'fold-673', 'fold-841-landscape', 'tablet-1024x700'].includes(dev.id)) assert(hub.cols === 2, T('平板 / 折叠屏 Hub 应为双栏：' + hub.cols));
  await scanTargets('hub');
  await page.evaluate(() => document.querySelector('[data-hub-action="corridor"]').click());
  await waitVis('#corridor-overlay');
  await page.waitForTimeout(320);

  /* ---- 6) 第③幕 · 四楼走廊（v3.26：透视镜头场景 + 门牌条，不再横向滚动） ---- */
  const cor = await ev(() => {
    const sc = document.querySelector('#corridor-scroll');
    sc.scrollTop = 0;
    const st = document.querySelector('.corridor-stage').getBoundingClientRect();
    const cards = [...document.querySelectorAll('#corridor-overlay .door')].map(d => d.getBoundingClientRect());
    return {
      open: !document.querySelector('#corridor-overlay').classList.contains('hidden'),
      doors: document.querySelectorAll('#corridor-overlay .door').length,
      sceneDoors: document.querySelectorAll('#corridor-overlay .plan-door').length,
      back: window.__T.rect('#corridor-back'), backHit: window.__T.hit('#corridor-back'),
      stage: { l: st.left, r: st.right, t: st.top, b: st.bottom },
      sc: { sw: sc.scrollWidth, cw: sc.clientWidth },
      d: innerWidth, h: innerHeight,
      noX: document.documentElement.scrollWidth <= innerWidth + 1,
      overlay: cards.every(r => r.left >= st.left - 1 && r.right <= st.right + 1 && r.bottom <= st.bottom + 1),
      below: cards.every(r => r.top >= st.bottom - 1),
      side: cards.every(r => r.left >= st.right - 1 && r.right <= innerWidth + 1) && cards.every(r => r.top >= sc.getBoundingClientRect().top - 1 && r.bottom <= sc.getBoundingClientRect().bottom + 1),
      cardsIn: cards.every(r => r.left >= 0 && r.right <= innerWidth + 1)
    };
  });
  assert(cor.open && cor.doors === 7 && cor.sceneDoors === 7 && cor.backHit && inV(cor.back) && inSafe(cor.back) && cor.noX, T('走廊门牌 / 场景门 / 返回按钮异常或越出安全区：' + JSON.stringify({ doors: cor.doors, sceneDoors: cor.sceneDoors, back: cor.back })));
  assert(cor.sc.sw <= cor.sc.cw + 4, T('走廊不应再横向滚动：' + JSON.stringify(cor.sc)));
  assert(cor.stage.l >= SAFE.l - 1 && cor.stage.r <= cor.d - SAFE.r + 1 && cor.stage.t >= SAFE.t - 1 && cor.stage.b <= cor.h - SAFE.b + 1, T('走廊默认停在首屏时舞台未完整落在视口 / 安全区内：' + JSON.stringify(cor.stage)));
  assert((cor.overlay || cor.below || cor.side) && cor.cardsIn, T('门牌条既没叠在场景底部、不在场景下方也不在右侧栏，或横向出界：' + JSON.stringify({ overlay: cor.overlay, below: cor.below, side: cor.side, cardsIn: cor.cardsIn })));
  await scanTargets('corridor');
  if (phoneLand) { const fD = await ev(() => window.__T.font('.corridor-wrap .door-name')); assert(fD >= 11.5, T('v3.37 横屏紧凑档走廊门牌字号过小：' + fD)); }
  /* 窄屏门牌条在场景下方、可能超出首屏：走廊内部纵向滚动到 DeepSeek 门牌再点（v3.38.2：入住日 405–408 未搬入、不可拜访，用 402 原住民） */
  await page.evaluate(() => document.querySelector('.door[data-room="deepseek"]').scrollIntoView({ block: 'nearest' }));
  await page.waitForTimeout(120);
  assert(await ev(() => window.__T.hit('.door[data-room="deepseek"]')), T('DeepSeek 门牌不可点（被遮挡）'));
  await page.evaluate(() => document.querySelector('.door[data-room="deepseek"]').click());
  await page.waitForTimeout(260);
  const openDoors = await ev(() => [...document.querySelectorAll('#corridor-overlay .plan-door.open')].map(g => g.dataset.room).join(','));
  assert(openDoors === 'deepseek', T('选中 DeepSeek 后应只有他的门打开：' + openDoors));
  await waitVis('#modal-layer');
  await page.waitForTimeout(180);

  /* ---- 7) 拜访设置弹窗 ---- */
  const vs = await ev(() => {
    const m = document.querySelector('#modal-content'); const r = m.getBoundingClientRect();
    return { open: !document.querySelector('#modal-layer').classList.contains('hidden'), modal: { l: r.left, r: r.right, t: r.top, b: r.bottom }, opts: document.querySelectorAll('.vs-opt').length, sw: m.scrollWidth, cw: m.clientWidth, noX: document.documentElement.scrollWidth <= innerWidth + 1 };
  });
  assert(vs.open && inV(vs.modal) && inSafe(vs.modal) && vs.opts === 6 && vs.sw <= vs.cw + 1 && vs.noX, T('拜访设置弹窗溢出 / 越出安全区或选项缺失：' + JSON.stringify({ modal: vs.modal, opts: vs.opts })));
  await scanTargets('visit-setup');
  if (phoneLand) { const fV = await ev(() => window.__T.font('.modal.visit-modal .vs-opt b')); const fL = await ev(() => window.__T.font('.modal.visit-modal .vs-line')); assert(fV >= 12 && fL >= 10.5, T('v3.37 横屏紧凑档拜访设置字号过小：档位 ' + fV + ' / 账单 ' + fL)); }
  await page.evaluate(() => { const b = document.querySelector('#vs-confirm'); if (b) b.scrollIntoView({ block: 'nearest' }); });
  await page.waitForTimeout(120);
  assert(await ev(() => window.__T.hit('#vs-confirm')), T('拜访设置「确认」不可点'));
  await page.evaluate(() => document.querySelector('#vs-confirm').click());
  await waitVis('#room-overlay');
  await page.waitForTimeout(700);

  /* ---- 8) 房间拜访 ---- */
  const room = await ev(() => {
    const im = document.querySelector('.room-sprite img');
    const rb = s => { const e = document.querySelector(s); if (!e) return null; const x = e.getBoundingClientRect(); return { l: x.left, r: x.right, t: x.top, b: x.bottom }; };
    return { open: !document.querySelector('#room-overlay').classList.contains('hidden'), panel: window.__T.rect('.room-panel'), head: window.__T.rect('.room-head'), id: rb('.room-id'), act: rb('.room-head-actions'), leave: window.__T.rect('#room-leave'), leaveHit: window.__T.hit('#room-leave'), img: !!(im && im.complete && im.naturalWidth > 100), noX: document.documentElement.scrollWidth <= innerWidth + 1 };
  });
  assert(room.open && room.panel.l >= SAFE.l - 1 && room.panel.r <= dev.w - SAFE.r + 1 && room.panel.b <= dev.h - SAFE.b + 1 && room.panel.t >= SAFE.t - 1 && room.id && inSafe(room.id) && room.act && inSafe(room.act) && room.leaveHit && inV(room.leave) && inSafe(room.leave) && room.img && room.noX, T('房间面板 / 顶栏溢出、越出安全区或「回客厅」不可点：' + JSON.stringify({ panel: room.panel, id: room.id, act: room.act, leave: room.leave })));
  await scanTargets('room');

  /* ---- 9) 今日故事 · 对话页（HUD / Token 余额 / 对话框） ---- */
  await page.evaluate(() => document.querySelector('#room-leave').click());
  await waitVis('#hub-overlay');
  await page.waitForTimeout(160);
  await page.evaluate(() => document.querySelector('#hub-start').click());
  await waitVis('#chapter-overlay');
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
  await page.waitForTimeout(650);
  const dlg = await ev(() => {
    const tp = document.querySelector('#token-pill');
    const tpVis = !!tp && getComputedStyle(tp).display !== 'none' && tp.getBoundingClientRect().width > 0;
    const btns = [...document.querySelectorAll('.hud-btn')].filter(b => getComputedStyle(b).display !== 'none').map(b => { const x = b.getBoundingClientRect(); return { l: x.left, r: x.right, t: x.top, b: x.bottom, txt: b.textContent.trim().slice(0, 3) }; });
    const db = [...document.querySelectorAll('.d-btn')].filter(b => getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().width > 0).map(b => { const x = b.getBoundingClientRect(); return { l: x.left, r: x.right, t: x.top, b: x.bottom, h: x.height, txt: b.textContent.trim() }; });
    const box = document.querySelector('#dialogue-box').getBoundingClientRect();
    const im = document.querySelector('#cast-layer .sprite-slot .sprite-art img');
    return {
      hud: window.__T.rect('#hud'), tp: window.__T.rect('#token-pill'), tpVis, tpHit: window.__T.hit('#token-pill'),
      leftBox: window.__T.rect('.hud-left'), actionsBox: window.__T.rect('.hud-actions'),
      btns, db, box: { l: box.left, r: box.right, t: box.top, b: box.bottom },
      img: !!(im && im.complete && im.naturalWidth > 100),
      noX: document.documentElement.scrollWidth <= innerWidth + 1,
      shopDisp: getComputedStyle(document.querySelector('.hud-btn[data-hud="shop"]')).display,
      optionalDisp: [...document.querySelectorAll('.hud-optional')].map(b => getComputedStyle(b).display)
    };
  });
  assert(dlg.noX && dlg.box.l >= SAFE.l - 1 && dlg.box.r <= dev.w - SAFE.r + 1 && dlg.box.b <= dev.h - SAFE.b + 1 && dlg.img, T('对话页溢出、对话框越界 / 越出安全区或立绘未加载：' + JSON.stringify(dlg.box)));
  assert(dlg.hud.l >= -1 && dlg.hud.r <= dev.w + 1, T('HUD 超出视口'));
  assert(dlg.leftBox && inSafe(dlg.leftBox) && dlg.actionsBox && inSafe(dlg.actionsBox), T('HUD 左侧 / 按钮组越出安全区：' + JSON.stringify({ left: dlg.leftBox, act: dlg.actionsBox })));
  assert(dlg.tpVis && dlg.tpHit && dlg.tp.l >= SAFE.l && dlg.tp.r <= dev.w - SAFE.r && dlg.tp.t >= SAFE.t && dlg.tp.b <= dev.h, T('HUD Token 余额应在多端可见、可点且在安全区内：' + JSON.stringify(dlg.tp)));
  assert(dlg.btns.length >= 2 && dlg.btns.every(b => b.l >= SAFE.l && b.r <= dev.w - SAFE.r && b.t >= SAFE.t && b.b <= dev.h - SAFE.b), T('HUD 按钮超出视口或安全区：' + JSON.stringify(dlg.btns)));
  assert(dlg.db.length === 6 && dlg.db.every(b => b.l >= dlg.box.l && b.r <= dlg.box.r && b.b <= dlg.box.b + 1 && b.t >= dlg.box.t), T('对话框控制按钮超出对话框：' + JSON.stringify(dlg.db)));
  if (dev.touch) assert(dlg.db.every(b => b.h >= 34), T('对话框控制按钮触控高度应 ≥34px：' + JSON.stringify(dlg.db.map(b => Math.round(b.h)))));
  if (phoneLand) { const fT = await ev(() => window.__T.font('.dialogue-text')); const fB = await ev(() => window.__T.font('.d-btn')); assert(fT >= 12.5 && fB >= 11, T('v3.37 横屏紧凑档对话字号过小：正文 ' + fT + ' / 快捷按钮 ' + fB)); }
  if (dev.kind === 'phone') assert(dlg.shopDisp === 'none', T('手机 HUD 应把补给站并入 ☰ 菜单'));
  if (['tablet-1024', 'tablet-1024-portrait', 'tablet-1180-landscape', 'tablet-1366-landscape'].includes(dev.id)) assert(dlg.btns.length === 7 && dlg.optionalDisp.every(d => d !== 'none'), T('1024+ 平板应显示全部 HUD 按钮与文字：' + JSON.stringify({ n: dlg.btns.length, optionalDisp: dlg.optionalDisp })));
  await scanTargets('dialogue');

  /* ---- 手机：☰ 菜单含「Agent 补给站」入口 ---- */
  if (dev.kind === 'phone') {
    await page.evaluate(() => document.querySelector('[data-hud="menu"]').click());
    await page.waitForTimeout(220);
    const menu = await ev(() => ({ items: [...document.querySelectorAll('[data-menu]')].map(b => b.dataset.menu), shopHit: window.__T.hit('[data-menu="shop"]') }));
    assert(menu.items.includes('shop') && menu.shopHit, T('手机菜单应含「Agent 补给站」入口且可点：' + JSON.stringify(menu)));
    await scanTargets('menu');
    await page.evaluate(() => document.querySelector('[data-menu="shop"]').click());
    await page.waitForTimeout(240);
    const shop = await ev(() => ({ open: !document.querySelector('#modal-layer').classList.contains('hidden'), title: (document.querySelector('.modal-title') || {}).textContent || '' }));
    assert(shop.open && shop.title.includes('Agent 补给站'), T('手机菜单无法打开Agent 补给站：' + JSON.stringify(shop)));
    await page.evaluate(() => document.querySelector('#modal-content [data-close]').click());
    await page.waitForTimeout(200);
  }

  /* ---- 电脑端键盘操作 ---- */
  if (dev.id === 'desktop-1440') {
    const t0 = await ev(() => ({ text: HBGame.getCurrent() && HBGame.getCurrent().text }));
    await page.keyboard.press('Space'); await page.waitForTimeout(260);
    await page.keyboard.press('Space'); await page.waitForTimeout(360);
    const t1 = await ev(() => ({ text: HBGame.getCurrent() && HBGame.getCurrent().text }));
    assert(t1.text !== t0.text, T('空格键应推进对话'));
    await page.keyboard.press('a'); await page.waitForTimeout(100);
    assert(await ev(() => document.querySelector('#btn-auto').classList.contains('active')), T('A 键应开启 AUTO'));
    await page.keyboard.press('a'); await page.waitForTimeout(100);
    await page.evaluate(() => document.querySelector('[data-hud="menu"]').click());
    await page.waitForTimeout(220);
    await page.keyboard.press('Escape'); await page.waitForTimeout(220);
    assert(await ev(() => document.querySelector('#modal-layer').classList.contains('hidden')), T('Esc 应关闭弹窗'));
    let focus = null;
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab'); await page.waitForTimeout(70);
      focus = await ev(() => { const a = document.activeElement; return a ? { tag: a.tagName, role: a.getAttribute('role'), cls: String(a.className || '').slice(0, 24) } : null; });
      if (focus && (focus.tag === 'BUTTON' || focus.tag === 'INPUT' || focus.role === 'button')) break;
    }
    assert(focus && (focus.tag === 'BUTTON' || focus.tag === 'INPUT' || focus.role === 'button'), T('Tab 应聚焦可交互控件：' + JSON.stringify(focus)));
  }

  /* ---- 结局页 ---- */
  await page.evaluate(() => HBGame.previewEnding('gemini_true'));
  await waitVis('.ending-panel');
  await page.waitForTimeout(1250);
  const end = await ev(() => {
    const p = document.querySelector('.ending-panel');
    const r = p.getBoundingClientRect();
    p.scrollTop = p.scrollHeight;
    return {
      panel: { l: r.left, r: r.right, t: r.top, b: r.bottom },
      btn: window.__T.rect('#ending-title-btn'), btnHit: window.__T.hit('#ending-title-btn'),
      noX: document.documentElement.scrollWidth <= innerWidth + 1,
      sub: !document.querySelector('#ending-sub').classList.contains('hidden')
    };
  });
  assert(end.panel.l >= SAFE.l - 1 && end.panel.r <= dev.w - SAFE.r + 1 && end.panel.t >= SAFE.t - 1 && end.panel.b <= dev.h - SAFE.b + 1 && end.noX && end.sub, T('结局面板超出视口 / 安全区或横向溢出：' + JSON.stringify(end.panel)));
  assert(end.btnHit && inV(end.btn) && inSafe(end.btn), T('结局页「回到标题」滚动后仍不可点或越出安全区：' + JSON.stringify(end.btn)));
  await scanTargets('ending');

  await ctx.close();
  return dev.id;
}

export async function runDeviceMatrix(browser, hook) {
  const only = process.env.DEV_FILTER ? process.env.DEV_FILTER.split(',').map(x => x.trim()).filter(Boolean) : null;
  const done = [];
  for (const dev of DEVICES) {
    if (only && !only.includes(dev.id)) continue;
    done.push(await runOne(browser, dev, hook));
  }
  return done;
}

/* 单独运行 */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const errors = [];
  const hook = (p, tag) => {
    p.on('pageerror', e => errors.push(tag + ' PAGEERROR: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(tag + ' CONSOLE: ' + m.text()); });
  };
  try {
    const done = await runDeviceMatrix(browser, hook);
    assert.equal(errors.length, 0, '浏览器控制台 / 页面错误：\n' + errors.join('\n'));
    console.log('多端适配测试通过（' + done.length + ' 端）：' + done.join(' / '));
  } finally {
    await browser.close();
  }
}
