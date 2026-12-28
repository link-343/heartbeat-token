/* ============================================================
   心跳 Token — 角色立绘引擎（社区授权二次元立绘 + 漫符表情）
   素材：ZipZipPipe（Claude / ChatGPT / Gemini / 千问 / Kimi / Grok）、
         上善无形 × ZipZipPipe（DeepSeek，CC BY-NC-SA 4.0）、
         sus66618 / ai-girls-gallery（豆包，AI 生成）
   署名、许可与改动说明见 README 与 docs/ai-persona-research.md
   ============================================================ */
(function () {
  const ART = window.HBArt || {};
  const NAMES = { claude: 'Claude', deepseek: 'DeepSeek', chatgpt: 'ChatGPT', gemini: 'Gemini', qwen: '千问', kimi: 'Kimi', doubao: '豆包', grok: 'Grok' };
  const EXPRS = ['normal', 'smile', 'happy', 'blush', 'sad', 'tear', 'surprise', 'wink', 'think', 'pout', 'smirk', 'closed'];

  /* 漫符（表情符号）：对话中随台词表情弹出；normal 不显示 */
  const EMOTES = {
    smile: '<svg viewBox="0 0 64 64"><path d="M30 50 C10 36 8 22 18 16 C24 12 30 16 32 22 C34 16 40 12 46 16 C56 22 54 36 34 50 L32 52 Z" fill="#ff7fa8" stroke="#5a1f3a" stroke-width="3.5" stroke-linejoin="round"/><path d="M20 24 C22 20 26 19 29 21" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/><path d="M52 8 l3 6 6 3 -6 3 -3 6 -3-6 -6-3 6-3z" fill="#ffe27a" stroke="#7a4a12" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    happy: '<svg viewBox="0 0 64 64"><path d="M30 6 L37 22 L54 24 L41 36 L45 53 L30 44 L15 53 L19 36 L6 24 L23 22 Z" fill="#ffd75e" stroke="#7a4a12" stroke-width="3.5" stroke-linejoin="round"/><path d="M30 18 l3 8 8 1 -6 5 2 8 -7-4 -7 4 2-8 -6-5 8-1z" fill="#fff6cf" opacity=".9"/><path d="M54 6 l2 4 4 2 -4 2 -2 4 -2-4 -4-2 4-2z" fill="#fff" stroke="#7a4a12" stroke-width="2"/></svg>',
    blush: '<svg viewBox="0 0 64 64"><path d="M22 44 C8 34 7 24 14 20 C18 17 22 20 24 24 C26 20 30 17 34 20 C41 24 40 34 26 44 L24 46 Z" fill="#ff8fb3" stroke="#5a1f3a" stroke-width="3.2" stroke-linejoin="round"/><path d="M42 55 C34 49 33 43 37 40 C40 38 42 40 43 42 C44 40 46 38 49 40 C53 43 52 49 44 55 L43 56 Z" fill="#ff5f8f" stroke="#5a1f3a" stroke-width="3" stroke-linejoin="round"/><path d="M46 10 l-5 10 M53 12 l-5 10 M60 14 l-5 10" stroke="#ff7fa8" stroke-width="3.2" stroke-linecap="round"/></svg>',
    sad: '<svg viewBox="0 0 64 64"><path d="M16 34 C10 34 6 30 6 25 C6 20 10 16 15 16 C17 10 23 7 29 9 C34 5 43 7 46 14 C53 14 58 19 58 25 C58 31 53 34 47 34 Z" fill="#9fb6d9" stroke="#2f3f66" stroke-width="3.4" stroke-linejoin="round"/><path d="M20 40 l-3 8 M32 40 l-3 8 M44 40 l-3 8 M26 50 l-2 6 M38 50 l-2 6" stroke="#5aa0ff" stroke-width="4" stroke-linecap="round"/></svg>',
    tear: '<svg viewBox="0 0 64 64"><path d="M30 6 C30 6 12 28 12 40 C12 50 20 58 30 58 C40 58 48 50 48 40 C48 28 30 6 30 6 Z" fill="#7cc4ff" stroke="#1f3f7a" stroke-width="3.4" stroke-linejoin="round"/><path d="M20 40 C20 46 24 50 29 51" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".85"/><path d="M54 22 C54 22 49 29 49 33 C49 36 51 39 54 39 C57 39 59 36 59 33 C59 29 54 22 54 22 Z" fill="#bfe2ff" stroke="#1f3f7a" stroke-width="2.6"/></svg>',
    surprise: '<svg viewBox="0 0 64 64"><path d="M28 6 L42 4 L39 38 L23 38 Z" fill="#ffd75e" stroke="#7a2a12" stroke-width="3.6" stroke-linejoin="round"/><circle cx="32" cy="52" r="6.5" fill="#ffd75e" stroke="#7a2a12" stroke-width="3.6"/><path d="M8 10 l8 6 M56 10 l-8 6 M6 30 l9 0 M58 30 l-9 0" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
    wink: '<svg viewBox="0 0 64 64"><path d="M26 8 L32 22 L47 24 L36 34 L39 49 L26 41 L13 49 L16 34 L5 24 L20 22 Z" fill="#ffe27a" stroke="#7a4a12" stroke-width="3.4" stroke-linejoin="round"/><path d="M50 38 C42 33 42 26 46 24 C49 22 51 25 52 27 C53 25 55 22 58 24 C62 26 62 33 54 38 L52 40 Z" fill="#ff7fa8" stroke="#5a1f3a" stroke-width="2.8" stroke-linejoin="round"/></svg>',
    think: '<svg viewBox="0 0 64 64"><path d="M10 24 C10 12 22 6 34 8 C46 10 56 18 56 28 C56 38 46 44 34 44 C30 44 26 43 22 42 L12 50 L15 40 C11 36 10 30 10 24 Z" fill="#fff" stroke="#3a2a52" stroke-width="3.4" stroke-linejoin="round"/><circle cx="22" cy="27" r="3.4" fill="#5b4a7a"/><circle cx="32" cy="27" r="3.4" fill="#5b4a7a"/><circle cx="42" cy="27" r="3.4" fill="#5b4a7a"/><circle cx="50" cy="50" r="4" fill="#fff" stroke="#3a2a52" stroke-width="3"/></svg>',
    pout: '<svg viewBox="0 0 64 64"><path d="M14 14 C24 20 24 26 20 32 M50 14 C40 20 40 26 44 32 M14 50 C24 44 24 38 20 32 M50 50 C40 44 40 38 44 32" fill="none" stroke="#ff4d6d" stroke-width="7" stroke-linecap="round"/><path d="M14 14 C24 20 24 26 20 32 M50 14 C40 20 40 26 44 32 M14 50 C24 44 24 38 20 32 M50 50 C40 44 40 38 44 32" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".7"/></svg>',
    smirk: '<svg viewBox="0 0 64 64"><path d="M31 43 L31 10 C40 12 48 18 50 28" fill="none" stroke="#3a2a6a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="21" cy="46" rx="12" ry="8.5" transform="rotate(-18 21 46)" fill="#b48cff" stroke="#3a2a6a" stroke-width="3.2"/><path d="M31 43 L31 10 C40 12 48 18 50 28" fill="none" stroke="#c9a6ff" stroke-width="3.4" stroke-linecap="round"/></svg>',
    closed: '<svg viewBox="0 0 64 64"><path d="M10 18 L34 18 L10 44 L34 44" fill="none" stroke="#7fb2ff" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M10 18 L34 18 L10 44 L34 44" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" opacity=".7"/><path d="M38 8 L56 8 L38 26 L56 26" fill="none" stroke="#7fb2ff" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M38 8 L56 8 L38 26 L56 26" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" opacity=".7"/></svg>'
  };

  /* shot: 'full'（默认，全身站立）| 'bust'（半身特写 / アップ：同一张立绘放大、顶部锚点，下半身落到对话框后面） */
  function render(id, expr, opts) {
    const src = ART[id];
    if (!src) return '';
    const safeEx = EXPRS.indexOf(expr) >= 0 ? expr : 'normal';
    const showEmote = !(opts && opts.emote === false);
    const shot = opts && opts.shot === 'bust' ? 'bust' : 'full';
    return `<div class="sprite-art shot-${shot} expr-${safeEx}" data-char="${id}" data-expr="${safeEx}" data-shot="${shot}">` +
      `<img class="sprite-img" src="${src}" alt="${NAMES[id] || id}" draggable="false">` +
      (showEmote && EMOTES[safeEx] ? `<span class="emote emote-${safeEx}" aria-hidden="true">${EMOTES[safeEx]}</span>` : '') +
      `</div>`;
  }

  function avatar(id) {
    return render(id, 'smile', { emote: false });
  }

  window.HBSprites = { render, avatar, CHARS: ART, NAMES, EXPRS, EMOTES: Object.keys(EMOTES) };
})();
