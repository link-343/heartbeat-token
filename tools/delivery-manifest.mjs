/* ============================================================
   心跳 Token — 交付清单生成脚本
   作用：按当前版本重算交付物清单（路径 / 大小 / sha256），写入
         _交接/交付/交付清单.json；并同步 _交接/交付/交付门禁.json
         里的 version.expected。
   运行：node tools/delivery-manifest.mjs
   说明：只写项目目录内文件；不碰 HANDOFF.card.json / _交接 其它文件。
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const version = pkg.version;

/* 纳入清单的交付物：根文件 + 源码 + 测试 + 工具脚本 + 文档（含 docs/art 外观参考图）+ 立绘 + 场景底图 + 授权 BGM + 截图 */
const ROOTS = ['index.html', 'README.md', 'package.json', 'build.js'];
const DIRS = ['src', 'tests', 'tools', 'docs', 'docs/art', 'assets/chars', 'assets/scenes', 'assets/bgm', 'screenshots', 'screenshots/devices'];

const files = [];
function add(rel) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) throw new Error('交付物缺失：' + rel);
  const buf = fs.readFileSync(full);
  files.push({ path: rel.split(path.sep).join('/'), size: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') });
}
ROOTS.forEach(add);
for (const dir of DIRS) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) throw new Error('目录缺失：' + dir);
  for (const name of fs.readdirSync(full).sort()) {
    const p = path.join(full, name);
    if (fs.statSync(p).isFile()) add(path.join(dir, name));
  }
}
files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

const manifestPath = path.join(ROOT, '_交接', '交付', '交付清单.json');
fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
const manifest = { schema_version: 1, version, generated_at: new Date().toISOString(), root: '.', files };
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
const manifestSha = crypto.createHash('sha256').update(fs.readFileSync(manifestPath)).digest('hex');

const gatePath = path.join(ROOT, '_交接', '交付', '交付门禁.json');
if (fs.existsSync(gatePath)) {
  const gate = JSON.parse(fs.readFileSync(gatePath, 'utf8'));
  if (gate.version) gate.version.expected = version;
  fs.writeFileSync(gatePath, JSON.stringify(gate, null, 2) + '\n', 'utf8');
  console.log('已同步交付门禁 version.expected = ' + version);
}

console.log('交付清单：' + files.length + ' 个文件 → _交接/交付/交付清单.json');
console.log('交付清单 sha256 前 12 位：' + manifestSha.slice(0, 12) + '（写入 _交接/当前状态.md 的验证账本）');
