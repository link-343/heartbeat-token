/* 把 src/ 下的样式、立绘素材、背景、剧本、逻辑内联成单文件 index.html */
const fs = require('fs');
const path = require('path');
const root = __dirname;
const read = f => fs.readFileSync(path.join(root, 'src', f), 'utf8');
const pkgVersion = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
function prefixBackdrop(css) {
  return css.replace(/(?<!-webkit-)backdrop-filter:\s*([^;}]+);/g, '-webkit-backdrop-filter: $1; backdrop-filter: $1;');
}

/* 二次元立绘素材（assets/chars/*.webp）→ 内联为 data URI */
const ART_IDS = ['claude', 'deepseek', 'chatgpt', 'gemini', 'qwen', 'kimi', 'doubao', 'grok'];
const artMap = {};
for (const id of ART_IDS) {
  const file = path.join(root, 'assets', 'chars', id + '.webp');
  if (!fs.existsSync(file)) throw new Error('缺少立绘素材：assets/chars/' + id + '.webp（先运行 node tools/prep-art.mjs）');
  artMap[id] = 'data:image/webp;base64,' + fs.readFileSync(file).toString('base64');
}
const artJs = 'window.HBArt=' + JSON.stringify(artMap) + ';';

/* v3.23 / v3.24 场景背景（assets/scenes/*.webp，AI 生成后统一调色为 1600x900；building 为公寓外观参考缩略图）→ 内联为 data URI */
/* v3.27：hallway（走廊偶遇的 AI 底图）已按用户要求作废——第①幕改用手写 SVG 透视走廊（src/floorplan.js） */
const SCENE_IDS = ['apartment', 'apartment_night', 'title', 'street', 'rooftop', 'library', 'studio', 'server', 'sakura', 'building',
  'room_claude', 'room_deepseek', 'room_chatgpt', 'room_qwen', 'room_kimi', 'room_doubao', 'room_grok'];
const sceneDir = path.join(root, 'assets', 'scenes');
const sceneMap = {};
for (const id of SCENE_IDS) {
  const file = path.join(sceneDir, id + '.webp');
  if (!fs.existsSync(file)) throw new Error('缺少场景底图：assets/scenes/' + id + '.webp（先运行 python tools/prep-scenes.py）');
  sceneMap[id] = 'data:image/webp;base64,' + fs.readFileSync(file).toString('base64');
}
const sceneJs = 'window.HBScenes=' + JSON.stringify(sceneMap) + ';';

/* v3.15/3.16 免费授权 BGM（assets/bgm/*.ogg，loop 版原始 OGG）→ 按 pm-XX 编号内联为 data URI */
const bgmDir = path.join(root, 'assets', 'bgm');
const bgmMap = {};
if (fs.existsSync(bgmDir)) {
  const creditsFile = path.join(bgmDir, 'credits.json');
  const credits = fs.existsSync(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, 'utf8')) : { tracks: [] };
  const files = fs.readdirSync(bgmDir).sort().filter(f => /\.ogg$/i.test(f));
  for (const f of files) {
    const m = f.match(/^(pm-\d+)-/);
    if (!m) throw new Error('BGM 文件名缺少 pm-XX 前缀：' + f);
    const buf = fs.readFileSync(path.join(bgmDir, f));
    /* 校验与 assets/bgm/credits.json 的 sha256 一致（防止素材被误改 / 截断） */
    const rec = (credits.tracks || []).find(t => t.id === m[1]);
    if (!rec) throw new Error('credits.json 缺少曲目：' + m[1]);
    const got = require('crypto').createHash('sha256').update(buf).digest('hex');
    if (rec.sha256 !== got) throw new Error('BGM 校验失败（sha256 不符）：' + f);
    bgmMap[m[1]] = 'data:audio/ogg;base64,' + buf.toString('base64');
  }
  /* v3.16：目录、credits.json 与内联数量三方一致（角色主题曲新增后为 18 首，不再写死 12） */
  const listed = (credits.tracks || []).length;
  if (Object.keys(bgmMap).length !== listed || files.length !== listed) throw new Error('assets/bgm OGG 数量（' + Object.keys(bgmMap).length + '）与 credits.json（' + listed + '）不一致');
}
if (Object.keys(bgmMap).length !== 18) throw new Error('assets/bgm 应有 18 首 OGG，实际 ' + Object.keys(bgmMap).length);
const bgmIds = Object.keys(bgmMap);
const bgmJs = 'window.HBBgm={};' + JSON.stringify(bgmIds) + '.forEach(function(id){Object.defineProperty(window.HBBgm,id,{enumerable:true,get:function(){var t=document.getElementById("bgm-"+id);if(!t)return undefined;return t.content?t.content.textContent:t.textContent;}});});';
const bgmData = bgmIds.map(id => '<template id="bgm-' + id + '" data-bgm="' + id + '">' + bgmMap[id] + '</template>').join('\n');

let html = read('template.html');
const map = {
  '/*__STYLE__*/': prefixBackdrop(read('style.css')),
  '/*__SKIN__*/': prefixBackdrop(read('skin.css')),
  '/*__ART__*/': artJs,
  '/*__SCENES__*/': sceneJs,
  '/*__BGM__*/': bgmJs,
  '<!--__BGM_DATA__-->': bgmData,
  '/*__MUSIC__*/': read('music.js'),
  '/*__ROOMS__*/': read('rooms.js'),
  '/*__FLOORPLAN__*/': read('floorplan.js'),
  '/*__TOKENOMICS__*/': read('tokenomics.js'),
  '/*__GROUPCHAT__*/': read('groupchat.js'),
  '/*__HALLWAY__*/': read('hallway.js'),
  '/*__EVENTS__*/': read('events.js'),
  '/*__SCHEDULE__*/': read('schedule.js'),
  '/*__MAIN__*/': read('main.js'),
  '/*__SPRITES__*/': read('sprites.js'),
  '/*__BACKGROUNDS__*/': read('backgrounds.js'),
  '/*__PROFILES__*/': read('profiles.js'),
  '/*__STORY__*/': read('story.js'),
  '/*__GAME__*/': read('game.js')
};
for (const [key, val] of Object.entries(map)) {
  if (!html.includes(key)) throw new Error('模板缺少占位符：' + key);
  html = html.replace(key, () => val);
}
html = html.replace(/__VERSION__/g, pkgVersion);
if (html.includes('__VERSION__')) throw new Error('模板仍有未替换的版本占位符');
const out = path.join(root, 'index.html');
fs.writeFileSync(out, html, 'utf8');
console.log('built index.html', (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1) + ' KB');
