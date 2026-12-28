/* ============================================================
   心跳 Token — 立绘素材预处理脚本
   来源：GitHub HABAI182/ai-girls-atlas（逐文件署名与许可见 CREDITS）
   处理：下载原图 → 缩放到统一画布 → 去白底 → 导出带透明通道的 WebP
   运行：node tools/prep-art.mjs
   ============================================================ */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const SRC_DIR = path.join(ROOT, '.tmp_assets', 'src');
const OUT_DIR = path.join(ROOT, 'assets', 'chars');
const ATLAS_BASE = 'https://raw.githubusercontent.com/HABAI182/ai-girls-atlas/main/';
const GALLERY_BASE = 'https://raw.githubusercontent.com/sus66618/ai-girls-gallery/main/';

const CANVAS_W = 1000;
const CANVAS_H = 1460;
const WEBP_QUALITY = 0.86;

export const ART_SOURCES = [
  {
    id: 'claude', file: 'claude.jpg', remote: 'assets/zipzippipe/claude/normal-zipzippipe-pixiv-148186519-p02.jpg',
    title: 'Claude 初始设计正常比例立绘', creator: 'ZipZipPipe', license: '作者开放分享与再创作声明（author_sharing_statement）',
    licenseUrl: 'https://www.bilibili.com/video/BV1bARXBYEZz/', sourceUrl: 'https://www.pixiv.net/artworks/148186519'
  },
  {
    id: 'deepseek', file: 'deepseek.jpg', remote: 'assets/zipzippipe/deepseek/normal-zipzippipe-pixiv-148186519-p00.jpg',
    title: 'DeepSeek 鲸鱼娘女仆装立绘', creator: '上善无形（角色原型）、ZipZipPipe（女仆二次设计）', license: 'CC BY-NC-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans', sourceUrl: 'https://www.pixiv.net/artworks/148186519'
  },
  {
    id: 'chatgpt', file: 'chatgpt.jpg', remote: 'assets/zipzippipe/gpt/normal-zipzippipe-pixiv-148186519-p03.jpg',
    title: 'ChatGPT 白龙娘初始设计正常比例立绘', creator: 'ZipZipPipe', license: '作者开放分享与再创作声明（author_sharing_statement）',
    licenseUrl: 'https://www.bilibili.com/video/BV1bARXBYEZz/', sourceUrl: 'https://www.pixiv.net/artworks/148186519'
  },
  {
    id: 'gemini', file: 'gemini.jpg', remote: 'assets/zipzippipe/gemini/normal-zipzippipe-pixiv-148186519-p04.jpg',
    title: 'Gemini 猫娘初始设计正常比例立绘', creator: 'ZipZipPipe', license: '作者开放分享与再创作声明（author_sharing_statement）',
    licenseUrl: 'https://www.bilibili.com/video/BV1bARXBYEZz/', sourceUrl: 'https://www.pixiv.net/artworks/148186519'
  },
  {
    id: 'grok', file: 'grok.jpg', remote: 'assets/zipzippipe/grok/normal-zipzippipe-pixiv-148186519-p07.jpg',
    title: 'Grok 吸血鬼大小姐初始设计正常比例立绘', creator: 'ZipZipPipe', license: '作者开放分享与再创作声明（author_sharing_statement）',
    licenseUrl: 'https://www.bilibili.com/video/BV1bARXBYEZz/', sourceUrl: 'https://www.pixiv.net/artworks/148186519'
  },
  {
    id: 'qwen', file: 'qwen.jpg', remote: 'assets/zipzippipe/qwen/normal-zipzippipe-pixiv-148186519-p12.jpg',
    title: '千问 初始设计正常比例立绘', creator: 'ZipZipPipe', license: '作者开放分享与再创作声明（author_sharing_statement）',
    licenseUrl: 'https://www.bilibili.com/video/BV1bARXBYEZz/', sourceUrl: 'https://www.pixiv.net/artworks/148186519'
  },
  {
    id: 'kimi', file: 'kimi.jpg', remote: 'assets/zipzippipe/kimi/normal-zipzippipe-pixiv-148186519-p05.jpg',
    title: 'Kimi 初始设计正常比例立绘', creator: 'ZipZipPipe', license: '作者开放分享与再创作声明（author_sharing_statement）',
    licenseUrl: 'https://www.bilibili.com/video/BV1bARXBYEZz/', sourceUrl: 'https://www.pixiv.net/artworks/148186519'
  },
  {
    id: 'doubao', file: 'doubao_gallery.png', base: GALLERY_BASE,
    remote: '%E7%AB%8B%E7%BB%98/%E8%B1%86%E5%8C%85%EF%BC%88Seed%EF%BC%89/file_00000000bc5882098522def9461d9b7c.png',
    title: '豆包 红围巾生活搭子立绘（AI 生成）', creator: 'sus66618 / ai-girls-gallery（AI 生成与整理；角色原型：豆包官方头像 + 社区红围巾二创）', license: '整理者开放使用声明（可免费复制、修改、二次创作、商用与再分发）',
    licenseUrl: 'https://github.com/sus66618/ai-girls-gallery/blob/main/USAGE.md', sourceUrl: 'https://github.com/sus66618/ai-girls-gallery'
  }
];

async function ensureSource(s) {
  fs.mkdirSync(SRC_DIR, { recursive: true });
  const dst = path.join(SRC_DIR, s.file);
  if (fs.existsSync(dst) && fs.statSync(dst).size > 50000) return dst;
  const url = (s.base || ATLAS_BASE) + s.remote;
  console.log('  downloading', s.id, url);
  let lastErr;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 240000);
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 50000) throw new Error('too small: ' + buf.length);
      fs.writeFileSync(dst, buf);
      return dst;
    } catch (e) { lastErr = e; console.log('  retry', attempt, e.message); }
  }
  throw lastErr;
}

/* 在浏览器里做：逐级减半缩放 → 白底泛洪填充 → 边缘去白 → WebP 导出 */
async function processInPage(page, dataUrl) {
  return page.evaluate(async ({ dataUrl, W, H, q }) => {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();

    // 逐级减半，避免大比例缩小产生锯齿
    let cw = img.naturalWidth, ch = img.naturalHeight;
    let src = img;
    while (ch > H * 2) {
      const half = document.createElement('canvas');
      half.width = Math.round(cw / 2); half.height = Math.round(ch / 2);
      const hctx = half.getContext('2d');
      hctx.imageSmoothingEnabled = true; hctx.imageSmoothingQuality = 'high';
      hctx.drawImage(src, 0, 0, half.width, half.height);
      src = half; cw = half.width; ch = half.height;
    }

    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const scale = H / ch;
    const dw = Math.round(cw * scale);
    const ox = Math.round((W - dw) / 2);
    ctx.drawImage(src, ox, 0, dw, H);

    const id = ctx.getImageData(0, 0, W, H);
    const d = id.data;
    const N = W * H;
    const bg = new Uint8Array(N);           // 1 = 已判定为背景
    const queue = new Int32Array(N);
    let qh = 0, qt = 0;

    const isWhiteish = (p) => {
      const i = p * 4, r = d[i], g = d[i + 1], b = d[i + 2];
      const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
      return mn >= 240 && (mx - mn) <= 14;
    };
    const push = (p) => { if (!bg[p] && isWhiteish(p)) { bg[p] = 1; queue[qt++] = p; } };

    // 从四条边开始泛洪
    for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
    for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (qh < qt) {
      const p = queue[qh++];
      const x = p % W, y = (p / W) | 0;
      if (x > 0) push(p - 1);
      if (x < W - 1) push(p + 1);
      if (y > 0) push(p - W);
      if (y < H - 1) push(p + W);
    }
    for (let p = 0; p < N; p++) if (bg[p]) d[p * 4 + 3] = 0;

    // 边缘去白：紧邻背景的浅色像素按“白底混合”估算透明度并反解颜色
    const ring = [];
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const p = y * W + x;
        if (bg[p]) continue;
        if (bg[p - 1] || bg[p + 1] || bg[p - W] || bg[p + W]) {
          const i = p * 4, mn = Math.min(d[i], d[i + 1], d[i + 2]);
          if (mn > 190) ring.push(p);
        }
      }
    }
    for (const p of ring) {
      const i = p * 4;
      const mn = Math.min(d[i], d[i + 1], d[i + 2]);
      const a = Math.max(0, Math.min(1, (255 - mn) / 60));
      if (a <= 0.02) { d[i + 3] = 0; continue; }
      d[i] = Math.max(0, Math.min(255, Math.round((d[i] - (1 - a) * 255) / a)));
      d[i + 1] = Math.max(0, Math.min(255, Math.round((d[i + 1] - (1 - a) * 255) / a)));
      d[i + 2] = Math.max(0, Math.min(255, Math.round((d[i + 2] - (1 - a) * 255) / a)));
      d[i + 3] = Math.round(a * 255);
    }
    ctx.putImageData(id, 0, 0);

    // 统计不透明区域包围盒
    let x0 = W, y0 = H, x1 = 0, y1 = 0, opaque = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (d[(y * W + x) * 4 + 3] > 16) { opaque++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    const out = canvas.toDataURL('image/webp', q);
    return { out, bbox: [x0, y0, x1, y1], opaque, bgCount: qt };
  }, { dataUrl, W: CANVAS_W, H: CANVAS_H, q: WEBP_QUALITY });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage();
  const report = [];
  for (const s of ART_SOURCES) {
    const file = await ensureSource(s);
    const buf = fs.readFileSync(file);
    const mime = s.file.endsWith('.png') ? 'image/png' : 'image/jpeg';
    const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
    const r = await processInPage(page, dataUrl);
    if (!r.out.startsWith('data:image/webp;base64,')) throw new Error('WebP 导出失败：' + s.id + ' → ' + r.out.slice(0, 30));
    const webp = Buffer.from(r.out.split(',')[1], 'base64');
    const outFile = path.join(OUT_DIR, s.id + '.webp');
    fs.writeFileSync(outFile, webp);
    report.push({ id: s.id, bytes: webp.length, bbox: r.bbox, opaquePct: +(r.opaque / (CANVAS_W * CANVAS_H) * 100).toFixed(1), bgPct: +(r.bgCount / (CANVAS_W * CANVAS_H) * 100).toFixed(1) });
    console.log(' ', s.id.padEnd(9), (webp.length / 1024).toFixed(0).padStart(4) + ' KB', 'bbox', r.bbox.join(','), 'opaque', report[report.length - 1].opaquePct + '%', 'bg', report[report.length - 1].bgPct + '%');
  }
  fs.writeFileSync(path.join(OUT_DIR, 'credits.json'), JSON.stringify({
    canvas: [CANVAS_W, CANVAS_H], quality: WEBP_QUALITY, retrieved: '2026-12-20',
    modifications: '缩放至 1000×1460 画布、去白底为透明通道、边缘去白、转为 WebP（有损 86%）',
    assets: ART_SOURCES.map(s => ({ id: s.id, title: s.title, creator: s.creator, license: s.license, licenseUrl: s.licenseUrl, sourceUrl: s.sourceUrl, atlasPath: s.remote, atlasRepo: 'https://github.com/HABAI182/ai-girls-atlas' }))
  }, null, 2));
  await browser.close();
  const total = report.reduce((a, b) => a + b.bytes, 0);
  console.log('done, total', (total / 1024).toFixed(0), 'KB');
}

main().catch(e => { console.error(e); process.exit(1); });
