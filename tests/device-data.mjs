/* ============================================================
   心跳 Token — 真实设备参数表（v3.37 数据驱动多端适配）
   来源（2026-12 公开资料汇总）：
     · 1440px.com/safe-area：iPhone / iPad 竖屏与横屏 safe-area-inset 表（CSS px）
     · docs.modaal.dev/articles/screen-design-constraints：iPhone SE→17 Pro Max / Air / Duo、iPad 尺寸与 0/20/l/r 横屏安全区
     · webmobilefirst.com（iOS 26 Safari 浮动地址栏实测）：iPhone 17 Pro 402×874 横屏可视高 ≈337px
     · Chrome for Developers「Chrome on Android edge-to-edge」（Chrome 135+ 底部手势条 / chin）
     · 公开设备表（Panescope / Chrome DevTools）：Android 360×800、384×832、412×915、448×997；
       iPad mini 744×1133、iPad 820×1180、Pro 11 834×1210、Pro 12.9 1024×1366、Pro 13 1032×1376；
       Galaxy Tab S9 800×1280；Z Fold 6 369×906 / 708×823、Z Fold 7 412×960 / 750×832
   口径：
     · 竖屏手机（触屏 + 竖屏 + 短边 ≤540）按 v3.32 规则只跑旋屏守卫（请切换手机方向后再开始游戏）
     · 横屏手机可视高 = 竖屏宽 − 浏览器 chrome 占位（iOS Face ID 65px ≈ 地址栏 44 + 手势条 21；
       iPhone SE 44px；Android Chrome 56px 地址栏），左右安全区 = 竖屏 top（刘海 / 灵动岛），底部手势条 16-21px
     · 平板 / 折叠屏竖屏与横屏都跑全流程（安全区 24/20 或 0/0）
   ============================================================ */

const iphone = (id, w, h, ins, extra = {}) => ({ id, w, h, touch: true, kind: 'phone', safe: { t: ins[0], b: ins[1], l: 0, r: 0 }, ...extra });
const phoneLand = (id, w, h, side, bottom) => ({ id, w, h, touch: true, kind: 'landscape', safe: { t: 0, b: bottom, l: side, r: side } });
const tablet = (id, w, h, safe) => ({ id, w, h, touch: true, kind: 'tablet', safe });
const tabSafe = { t: 24, b: 20, l: 0, r: 0 };
const androidTabSafe = { t: 24, b: 16, l: 0, r: 0 };

export const DEVICES = [
  /* ---- 桌面（3） ---- */
  { id: 'desktop-1920', w: 1920, h: 1080, touch: false, kind: 'desktop' },
  { id: 'desktop-1440', w: 1440, h: 900, touch: false, kind: 'desktop' },
  { id: 'desktop-1366', w: 1366, h: 768, touch: false, kind: 'desktop' },

  /* ---- 平板横屏 / 竖屏（iPad 全系 + Galaxy Tab S9 + 7 寸安卓） ---- */
  { id: 'tablet-1366-landscape', w: 1366, h: 1024, touch: true, kind: 'tablet' },
  { id: 'tablet-1180-landscape', w: 1180, h: 820, touch: true, kind: 'tablet' },
  { id: 'tablet-1024', w: 1024, h: 768, touch: true, kind: 'tablet' },
  { id: 'tablet-1024x700', w: 1024, h: 700, touch: true, kind: 'tablet', safe: { t: 24, b: 20, l: 0, r: 0 } },
  { id: 'tablet-1024-portrait', w: 1024, h: 1366, touch: true, kind: 'tablet' },
  { id: 'tablet-834', w: 834, h: 1194, touch: true, kind: 'tablet', safe: tabSafe },
  { id: 'tablet-820', w: 820, h: 1180, touch: true, kind: 'tablet', safe: tabSafe },
  { id: 'tablet-768', w: 768, h: 1024, touch: true, kind: 'tablet' },
  { id: 'tablet-600', w: 600, h: 960, touch: true, kind: 'tablet', safe: tabSafe },
  tablet('tablet-744', 744, 1133, tabSafe),                /* iPad mini (A17 Pro) */
  tablet('tablet-744-landscape', 1133, 744, { t: 0, b: 20, l: 0, r: 0 }),
  tablet('tablet-1032', 1032, 1376, tabSafe),              /* iPad Pro 13 (M4/M5) */
  tablet('tablet-1032-landscape', 1376, 1032, { t: 0, b: 20, l: 0, r: 0 }),
  tablet('tablet-tab-s9', 800, 1280, androidTabSafe),      /* Galaxy Tab S9 */
  tablet('tablet-tab-s9-landscape', 1280, 800, { t: 0, b: 16, l: 0, r: 0 }),

  /* ---- 折叠屏（竖屏 / 横屏 / 展开内屏 / 外屏竖屏守卫） ---- */
  { id: 'fold-673', w: 673, h: 841, touch: true, kind: 'phone' },
  { id: 'fold-841-landscape', w: 841, h: 673, touch: true, kind: 'tablet', safe: { t: 24, b: 20, l: 0, r: 0 } },
  { id: 'fold-708x823', w: 708, h: 823, touch: true, kind: 'tablet', safe: { t: 24, b: 20, l: 0, r: 0 } },
  { id: 'fold-369', w: 369, h: 906, touch: true, kind: 'phone' }, /* Z Fold 6 外屏竖屏 → 旋屏守卫 */

  /* ---- 手机横屏：真实浏览器工具栏占位后的可视高度（全流程） ---- */
  { id: 'phone-932-landscape', w: 932, h: 376, touch: true, kind: 'landscape', safe: { t: 0, b: 21, l: 59, r: 59 } },
  { id: 'phone-844-landscape', w: 844, h: 340, touch: true, kind: 'landscape', safe: { t: 0, b: 21, l: 47, r: 47 } },
  { id: 'phone-844x280', w: 844, h: 280, touch: true, kind: 'landscape', safe: { t: 0, b: 21, l: 47, r: 47 } },
  { id: 'phone-800-landscape', w: 800, h: 304, touch: true, kind: 'landscape', safe: { t: 0, b: 16, l: 36, r: 36 } },
  { id: 'phone-667-landscape', w: 667, h: 300, touch: true, kind: 'landscape' },
  { id: 'phone-667x280', w: 667, h: 280, touch: true, kind: 'landscape' },
  /* 2026 主流机型（按公开参数推导横屏可视高：竖屏宽 − 浏览器 chrome） */
  phoneLand('phone-15-landscape', 852, 328, 59, 21),        /* iPhone 15/16 393×852 → 可视 328 */
  phoneLand('phone-14-landscape', 844, 325, 47, 21),        /* iPhone 14/13 390×844 → 325 */
  phoneLand('phone-13mini-landscape', 812, 310, 44, 21),    /* iPhone 13 mini 375×812 → 310 */
  phoneLand('phone-se-landscape', 667, 331, 0, 0),          /* iPhone SE 3 375×667 → 331 */
  phoneLand('phone-17pro-landscape', 874, 337, 62, 21),     /* 16 Pro/17 402×874 → 337 */
  phoneLand('phone-air-landscape', 912, 355, 68, 21),       /* iPhone Air 420×912 → 355 */
  phoneLand('phone-plus-landscape', 932, 365, 59, 21),      /* 15/16 Plus 430×932 → 365 */
  phoneLand('phone-17promax-landscape', 956, 375, 62, 21),  /* 17 Pro Max 440×956 → 375 */
  phoneLand('phone-android-384-landscape', 832, 328, 0, 16),/* Galaxy S24 Ultra 384×832 → 328 */
  phoneLand('phone-android-412-landscape', 915, 356, 0, 16),/* Pixel 412×915 → 356 */
  phoneLand('phone-android-448-landscape', 997, 392, 0, 16),/* Pixel Pro XL 448×997 → 392 */

  /* ---- 手机竖屏（只跑旋屏守卫 + 旋转解锁，覆盖 2026 主流机型安全区） ---- */
  iphone('phone-430', 430, 932, [59, 34]),                  /* 15/16 Plus / 15 Pro Max */
  iphone('phone-393', 393, 852, [59, 34]),                  /* iPhone 15 / 16 */
  iphone('phone-390', 390, 844, [47, 34]),                  /* iPhone 14 / 13 */
  iphone('phone-375', 375, 667, [20, 0]),                   /* iPhone SE 3 */
  iphone('phone-360', 360, 800, [24, 16]),                  /* Android 360×800 */
  iphone('phone-320', 320, 568, [20, 0]),                   /* 小屏旧机 */
  iphone('phone-17pro', 402, 874, [62, 34]),                /* 16 Pro / 17 */
  iphone('phone-17promax', 440, 956, [62, 34]),             /* 17 Pro Max */
  iphone('phone-air', 420, 912, [68, 34]),                  /* iPhone Air */
  iphone('phone-13mini', 375, 812, [44, 34]),               /* iPhone 13 mini */
  iphone('phone-384', 384, 832, [24, 16]),                  /* Galaxy S24 Ultra */
  iphone('phone-412', 412, 915, [24, 16]),                  /* Pixel 9/10 */
  iphone('phone-448', 448, 997, [24, 16])                   /* Pixel Pro XL */
];

export default DEVICES;
