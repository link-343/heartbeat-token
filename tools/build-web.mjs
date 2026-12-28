/* 生成可公开发布的混淆网页版：dist/index.html
   输入：index.html（先运行 node build.js）
   处理：合并 14 段代码脚本 → 去掉调试 / 测试接口 → 追加防右键 / 快捷键脚本 →
         javascript-obfuscator 混淆（标识符改名 + RC4 字符串数组）→ 替换原代码脚本；
         CSS（style.css + skin.css 两个 <style> 块）用 clean-css 压缩；去掉 HTML 注释。
         图片与音频数据脚本（HBArt / HBScenes / HBBgm）保持原样。
   注意：浏览器端代码无法做到绝对不可读，本构建只提高阅读与抄录门槛。 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const JavaScriptObfuscator = require('javascript-obfuscator');
const CleanCSS = require('clean-css');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcHtml = path.join(root, 'index.html');
const outDir = path.join(root, 'dist');
const outHtml = path.join(outDir, 'index.html');

if (!fs.existsSync(srcHtml)) throw new Error('缺少 index.html，请先运行 node build.js');
let html = fs.readFileSync(srcHtml, 'utf8');

/* 1. 取出所有内联脚本：前 3 段是素材数据（HBArt / HBScenes / HBBgm），其余 14 段是代码 */
const scriptRe = /<script>([\s\S]*?)<\/script>/g;
const scripts = [];
let m;
while ((m = scriptRe.exec(html))) scripts.push({ full: m[0], code: m[1] });
if (scripts.length !== 17) throw new Error('index.html 内联脚本数量异常：' + scripts.length + '（应为 17）');
if (!scripts[0].code.startsWith('window.HBArt=') || !scripts[1].code.startsWith('window.HBScenes=') || !scripts[2].code.startsWith('window.HBBgm=')) throw new Error('前三段脚本不是素材数据（HBArt / HBScenes / HBBgm）');

/* 2. 去掉 game.js 末尾的调试 / 测试接口（HBGame 与 ?debug=1 分支） */
const codeParts = scripts.slice(3).map(s => s.code);
let gameCode = codeParts[codeParts.length - 1];
const dbgStart = gameCode.indexOf('\n    // 调试/测试接口（不影响游戏）');
const dbgEnd = gameCode.indexOf('\n  }\n  if (document.readyState === \'loading\')');
if (dbgStart < 0 || dbgEnd < 0 || dbgEnd <= dbgStart) throw new Error('未找到 game.js 调试接口片段，拒绝生成发布版');
gameCode = gameCode.slice(0, dbgStart) + gameCode.slice(dbgEnd);
codeParts[codeParts.length - 1] = gameCode;
if (gameCode.includes('HBGame')) throw new Error('发布版仍残留 HBGame 调试接口');

/* 3. 合并代码 + 防右键 / 常见查看源码快捷键（仅提高门槛，不是安全边界） */
const guard = `
;(function () {
  try {
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); }, { capture: true });
    document.addEventListener('keydown', function (e) {
      var k = String(e.key || '').toLowerCase();
      var blocked = e.key === 'F12'
        || (e.ctrlKey && e.shiftKey && (k === 'i' || k === 'j' || k === 'c'))
        || (e.ctrlKey && (k === 'u' || k === 's'));
      if (blocked) { e.preventDefault(); e.stopPropagation(); }
    }, { capture: true });
  } catch (err) {}
})();`;
const combined = codeParts.join('\n;\n') + guard;

/* 4. 混淆（合并成一个脚本，避免多脚本顶层解码函数重名覆盖） */
const t0 = Date.now();
const obfuscated = JavaScriptObfuscator.obfuscate(combined, {
  compact: true,
  controlFlowFlattening: false,
  deadCodeInjection: false,
  debugProtection: false,
  disableConsoleOutput: false,
  identifierNamesGenerator: 'hexadecimal',
  renameGlobals: false,
  renameProperties: false,
  selfDefending: false,
  simplify: true,
  splitStrings: false,
  stringArray: true,
  stringArrayEncoding: ['rc4'],
  stringArrayThreshold: 1,
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayWrappersCount: 1,
  stringArrayWrappersType: 'variable',
  stringArrayIndexShift: true,
  unicodeEscapeSequence: false,
  target: 'browser',
  sourceMap: false,
  seed: 20261220
}).getObfuscatedCode();
try { new Function(obfuscated); } catch (e) { throw new Error('混淆后语法校验失败：' + e.message); }
if (obfuscated.includes('HBGame')) throw new Error('混淆后仍残留 HBGame');

/* 5. 替换：保留前 3 段素材脚本，14 段代码脚本替换为 1 段混淆脚本 */
let idx = 0;
html = html.replace(scriptRe, (full) => {
  idx++;
  if (idx <= 3) return full;
  if (idx === 4) return '<script>' + obfuscated + '</script>';
  return '';
});

/* 6. 压缩 CSS（style.css + skin.css 两个 <style> 块）、去掉 HTML 注释 */
const styleRe = /<style>([\s\S]*?)<\/style>/g;
let styleCount = 0;
html = html.replace(styleRe, (full, css) => {
  styleCount++;
  const out = new CleanCSS({ level: 1 }).minify(css);
  if (out.errors && out.errors.length) throw new Error('CSS 压缩失败（块 ' + styleCount + '）：' + out.errors.join('; '));
  return '<style>' + out.styles + '</style>';
});
if (styleCount !== 2) throw new Error('index.html <style> 块数量异常：' + styleCount + '（应为 2：style.css + skin.css）');
html = html.replace(/<!--[\s\S]*?-->/g, '');

/* 7. 自检：发布版不应出现可读源码特征 */
const leaks = ['window.HBGame', 'HBGame', 'const VERSION', 'function renderRoom', 'function startNewGame', '调试/测试接口', 'Source map', 'sourceMappingURL'];
for (const bad of leaks) if (html.includes(bad)) throw new Error('发布版残留源码特征：' + bad);

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outHtml, html, 'utf8');
console.log('built dist/index.html', (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1) + ' KB',
  '（代码混淆 ' + (Date.now() - t0) + ' ms；原 ' + (Buffer.byteLength(fs.readFileSync(srcHtml), 'utf8') / 1024).toFixed(1) + ' KB）');
