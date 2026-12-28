#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 assets/scenes/raw/*.png（AI 生成的原图）统一处理成游戏用的 1600x900 WebP。

用法：python tools/prep-scenes.py [--quality 82]
产出：
  assets/scenes/<id>.webp        游戏内联用的场景底图
  assets/scenes/credits.json     每张图的来源、提示词、sha256（与 assets/chars/credits.json 同构）
  assets/scenes/_sheet_*.jpg     人工目检用的联系表（不入库、不内联）
"""
import hashlib
import json
import os
import sys
from PIL import Image, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'assets', 'scenes', 'raw')
OUT = os.path.join(ROOT, 'assets', 'scenes')

# 原始文件名 → 游戏内场景 id
MAP = {
    '客厅黄昏.png': 'apartment',
    'living-night.png': 'apartment_night',
    'title-night.png': 'title',
    'street-evening.png': 'street',
    'rooftop-night.png': 'rooftop',
    'library-moon.png': 'library',
    'studio-radio.png': 'studio',
    'server-409.png': 'server',
    'sakura-avenue.png': 'sakura',
    'hallway-sharehouse.png': 'hallway',
    'building-ref.png': 'building',
    'room-claude.png': 'room_claude',
    'room-deepseek.png': 'room_deepseek',
    'room-chatgpt.png': 'room_chatgpt',
    'room-qwen.png': 'room_qwen',
    'room-kimi.png': 'room_kimi',
    'room-doubao.png': 'room_doubao',
    'room-grok.png': 'room_grok',
}

# 统一调色：略提饱和 + 轻微暖粉偏移，让 18 张图在同一套色温里（立绘是平光暖色）
SAT = 1.08
CONTRAST = 1.02
W, H = 1600, 900
# 个别场景不是 16:9：building 是 4 楼平面图图签里的外观缩略图
SIZES = {'building': (480, 274)}
# 原图不在 assets/scenes/raw 的场景（外观参考图放在 docs/art/）
SRC_OVERRIDE = {'building-ref.png': os.path.join(ROOT, 'docs', 'art', 'building-ref.jpg')}


def grade(im):
    im = ImageEnhance.Color(im).enhance(SAT)
    im = ImageEnhance.Contrast(im).enhance(CONTRAST)
    return im


def main():
    q = 82
    if '--quality' in sys.argv:
        q = int(sys.argv[sys.argv.index('--quality') + 1])
    os.makedirs(OUT, exist_ok=True)
    credits = {'note': '场景背景为 AI 生成（ImageGen），由本项目统一风格锚点后处理为 1600x900 WebP；角色立绘见 assets/chars/credits.json', 'scenes': []}
    thumbs = []
    for src, sid in MAP.items():
        p = SRC_OVERRIDE.get(src) or os.path.join(RAW, src)
        if not os.path.exists(p):
            print('MISSING RAW', src)
            continue
        im = Image.open(p).convert('RGB')
        # 先裁成目标宽高比（防止模型给出别的比例），再缩放
        tw, th = SIZES.get(sid, (W, H))
        w, h = im.size
        if w / h > tw / th:
            nw = int(h * tw / th)
            im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
        elif w / h < tw / th:
            nh = int(w * th / tw)
            im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
        im = grade(im.resize((tw, th), Image.LANCZOS))
        out = os.path.join(OUT, sid + '.webp')
        im.save(out, 'WEBP', quality=q, method=6)
        data = open(out, 'rb').read()
        credits['scenes'].append({
            'id': sid,
            'file': 'assets/scenes/' + sid + '.webp',
            'source_raw': (SRC_OVERRIDE.get(src) or os.path.join('assets', 'scenes', 'raw', src)).replace('\\', '/'),
            'generator': 'AI image generation (ImageGen)',
            'bytes': len(data),
            'sha256': hashlib.sha256(data).hexdigest(),
        })
        thumbs.append((sid, im.resize((640, int(640 * th / tw)), Image.LANCZOS)))
        print('%-18s %7d KB' % (sid, len(data) // 1024))
    with open(os.path.join(OUT, 'credits.json'), 'w', encoding='utf-8') as f:
        json.dump(credits, f, ensure_ascii=False, indent=2)
    # 联系表：每张 3x2
    per = 6
    for i in range(0, len(thumbs), per):
        chunk = thumbs[i:i + per]
        cols = 3
        rows = (len(chunk) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * 640, rows * 360), (20, 16, 28))
        for k, (sid, t) in enumerate(chunk):
            sheet.paste(t, ((k % cols) * 640, (k // cols) * 360 + (360 - t.size[1]) // 2))
        sp = os.path.join(OUT, '_sheet_%d.jpg' % (i // per + 1))
        sheet.save(sp, 'JPEG', quality=86)
        print('sheet', sp, [s for s, _ in chunk])
    print('total KB', sum(s['bytes'] for s in credits['scenes']) // 1024)


if __name__ == '__main__':
    main()
