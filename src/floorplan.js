/* ============================================================
   心跳 Token — Agent 公寓 4 楼走廊（v3.26 · 正常透视镜头）
   第③幕「单独拜访」的场景：镜头站在 404 门口，沿走廊往里看。
   - 画布 1600 × 1000（16:10），一点透视针孔相机：
       sx = cx + f·X / Z        sy = cy − f·(Y − eye) / Z
     墙、门、楼梯、道具全部由同一台相机投影得到，比例天然一致（不拉伸、不扭曲）
   - 过道在画面中央；左墙 401 / 402 / 403 / 405，右墙 406 / 407 / 408；
     尽头是楼梯间（↑ 屋顶 / ↓ 3F），楼梯间两侧墙上是 4F 楼层牌与 409 管理员室墙牌
   - 每扇门 = 一个 <g class="plan-door" data-room>：门套、门扇、房号牌、猫眼、把手、门垫、
     侧挂灯箱；.open 时门扇向房间里收起，门洞透出暖光 + 地面光斑（同一时刻只开一扇）
   - 房间坐标唯一数据源：DOORS（哪面墙、进深）；角色色与徽记取自 HBRooms.ROOMS
   风格锚点见 docs/art-bible.md（v3.26 走廊透视段）
   ============================================================ */
(function () {
  /* 相机与走廊尺寸（米）。X 向右、Y 向上、Z 沿走廊向前；镜头在 X = 0、eye 高度 */
  const V = { W: 1600, H: 1000, cx: 800, cy: 420, f: 1000, eye: 1.45, hw: 1.1, ceil: 2.5, zNear: 0.9, zEnd: 10 };
  const DW = 0.9, DH = 2.05, CASE = 0.07, JAMB = 0.06;
  /* 七扇门：side = 门在哪面墙；z = 门近端进深（米）。左墙四扇、右墙三扇，前后错开 */
  const DOORS = {
    claude:   { no: '401', side: 'left',  z: 3.4 },
    deepseek: { no: '402', side: 'left',  z: 5.1 },
    chatgpt:  { no: '403', side: 'left',  z: 6.8 },
    qwen:     { no: '405', side: 'left',  z: 8.5 },
    kimi:     { no: '406', side: 'right', z: 4.25 },
    doubao:   { no: '407', side: 'right', z: 5.95 },
    grok:     { no: '408', side: 'right', z: 7.65 }
  };
  /* 尽头楼梯间：门洞宽 1.5 m、高 2.2 m；平台后 9 级上行的踏步 */
  const STAIR = { x: 0.75, open: 2.2, land: 0.35, n: 9, rise: 0.17, tread: 0.28 };
  const LAMPS = [2.9, 5.6, 8.3];
  const INK = '#4a3340', WOOD = '#6d473b';

  /* ---------------- 颜色 ---------------- */
  function rgb(c) {
    const m = /^#([0-9a-f]{6})$/i.exec(String(c || ''));
    return m ? [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)] : [255, 111, 150];
  }
  function mix(a, b, t) {
    const A = rgb(a), B = rgb(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  /* 角色代表色 → 门板粉彩（低饱和）、门框深色、门垫浅色；deep 在 rooms.js 里是台词不是颜色，这里自己算 */
  function colors(id) {
    const r = window.HBRooms && window.HBRooms.ROOMS[id];
    const c = (r && r.color) || '#ff6f96';
    return {
      c: c, dc: mix(c, '#3a2230', .45), soft: (r && r.soft) || '#ffe4ec',
      leaf: mix(c, '#fff6ea', .6), leafHi: mix(c, '#ffffff', .82), leafLo: mix(c, '#6d473b', .3),
      logo: (r && r.logo) || ''
    };
  }

  /* ---------------- 投影与图元 ---------------- */
  function P(x, y, z) { const s = V.f / z; return [V.cx + x * s, V.cy - (y - V.eye) * s]; }
  function n1(v) { return String(Math.round(v * 10) / 10); }
  function pts(a) { return a.map(p => n1(p[0]) + ',' + n1(p[1])).join(' '); }
  function poly(a, attr) { return '<polygon points="' + pts(a) + '"' + (attr ? ' ' + attr : '') + '/>'; }
  function seg(a, b, attr) { return '<line x1="' + n1(a[0]) + '" y1="' + n1(a[1]) + '" x2="' + n1(b[0]) + '" y2="' + n1(b[1]) + '" ' + attr + '/>'; }
  /* 墙面（X 固定）/ 地面与顶面（Y 固定）上的矩形 */
  function onX(x, y0, y1, z0, z1) { return [P(x, y0, z0), P(x, y1, z0), P(x, y1, z1), P(x, y0, z1)]; }
  function onY(y, x0, x1, z0, z1) { return [P(x0, y, z0), P(x1, y, z0), P(x1, y, z1), P(x0, y, z1)]; }
  /* 水平面上的圆（吸顶灯、地面光斑）：逐点投影成多边形，近大远小、纵向压扁 */
  function disc(y, x, z, r, attr, n) {
    const a = []; n = n || 30;
    for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; a.push(P(x + Math.cos(t) * r, y, z + Math.sin(t) * r)); }
    return poly(a, attr);
  }
  /* 墙面上的文字：把 w × h 的字盒仿射映射到「左上 o / 右上 u / 左下 v」三点张成的平行四边形
     （小牌匾用；与真透视的误差在亚像素级） */
  function planeText(str, o, u, v, w, h, attr) {
    const a = (u[0] - o[0]) / w, b = (u[1] - o[1]) / w, c = (v[0] - o[0]) / h, d = (v[1] - o[1]) / h;
    return '<text transform="matrix(' + a.toFixed(4) + ' ' + b.toFixed(4) + ' ' + c.toFixed(4) + ' ' + d.toFixed(4) + ' ' + n1(o[0]) + ' ' + n1(o[1]) + ')" x="' + (w / 2) + '" y="' + (h * .78) + '" text-anchor="middle" ' + attr + '>' + str + '</text>';
  }
  function rnd(seed) { let s = seed >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

  /* 门洞（门扇所在的墙面矩形）与楼梯门洞 */
  function doorHole(d) {
    const X = (d.side === 'left' ? -1 : 1) * V.hw;
    return [P(X, 0, d.z), P(X, DH, d.z), P(X, DH, d.z + DW), P(X, 0, d.z + DW)];
  }
  function stairHole() { return [P(-STAIR.x, 0, V.zEnd), P(-STAIR.x, STAIR.open, V.zEnd), P(STAIR.x, STAIR.open, V.zEnd), P(STAIR.x, 0, V.zEnd)]; }

  /* ---------------- 渐变 / 滤镜 / 裁切 ---------------- */
  function defs() {
    let s = '<defs>';
    s += '<linearGradient id="pl-wall-l" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="800" y2="0"><stop offset="0" stop-color="#d6c4ad"/><stop offset=".45" stop-color="#eadcc8"/><stop offset="1" stop-color="#f7efe2"/></linearGradient>';
    s += '<linearGradient id="pl-wall-r" gradientUnits="userSpaceOnUse" x1="1600" y1="0" x2="800" y2="0"><stop offset="0" stop-color="#d6c4ad"/><stop offset=".45" stop-color="#eadcc8"/><stop offset="1" stop-color="#f7efe2"/></linearGradient>';
    s += '<linearGradient id="pl-ceil" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="420"><stop offset="0" stop-color="#ece2d3"/><stop offset="1" stop-color="#fbf7f0"/></linearGradient>';
    s += '<linearGradient id="pl-floor" gradientUnits="userSpaceOnUse" x1="0" y1="1000" x2="0" y2="560"><stop offset="0" stop-color="#b4855a"/><stop offset=".6" stop-color="#cda377"/><stop offset="1" stop-color="#e2c39d"/></linearGradient>';
    s += '<linearGradient id="pl-end" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6dccb"/><stop offset="1" stop-color="#f4ecdf"/></linearGradient>';
    s += '<linearGradient id="pl-win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a996e6"/><stop offset=".55" stop-color="#ffc4ac"/><stop offset="1" stop-color="#ffe9c2"/></linearGradient>';
    s += '<linearGradient id="pl-room" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c8"/><stop offset=".55" stop-color="#ffe4b0"/><stop offset="1" stop-color="#fffaf0"/></linearGradient>';
    s += '<linearGradient id="pl-spill-l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffe6a6" stop-opacity=".9"/><stop offset="1" stop-color="#ffe6a6" stop-opacity="0"/></linearGradient>';
    s += '<linearGradient id="pl-spill-r" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffe6a6" stop-opacity=".9"/><stop offset="1" stop-color="#ffe6a6" stop-opacity="0"/></linearGradient>';
    s += '<linearGradient id="pl-leaf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2230" stop-opacity=".2"/><stop offset=".5" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity=".26"/></linearGradient>';
    s += '<radialGradient id="pl-lamp"><stop offset="0" stop-color="#fff8e2" stop-opacity=".95"/><stop offset=".5" stop-color="#ffe9b0" stop-opacity=".38"/><stop offset="1" stop-color="#ffe9b0" stop-opacity="0"/></radialGradient>';
    s += '<radialGradient id="pl-pool"><stop offset="0" stop-color="#fff1c8" stop-opacity=".46"/><stop offset="1" stop-color="#fff1c8" stop-opacity="0"/></radialGradient>';
    s += '<radialGradient id="pl-vig" cx="50%" cy="46%" r="76%"><stop offset=".58" stop-color="#2a1c3a" stop-opacity="0"/><stop offset="1" stop-color="#2a1c3a" stop-opacity=".36"/></radialGradient>';
    s += '<filter id="pl-blur" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="16"/></filter>';
    s += '<filter id="pl-blur-s" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>';
    Object.keys(DOORS).forEach(id => { s += '<clipPath id="pl-clip-' + id + '">' + poly(doorHole(DOORS[id])) + '</clipPath>'; });
    s += '<clipPath id="pl-clip-stair">' + poly(stairHole()) + '</clipPath>';
    return s + '</defs>';
  }

  /* ---------------- 顶面 / 墙 / 地面 ---------------- */
  function shell() {
    const zN = V.zNear, zE = V.zEnd, hw = V.hw, c = V.ceil;
    let s = '';
    s += poly(onY(c, -hw, hw, zN, zE), 'fill="url(#pl-ceil)"');
    s += poly(onX(-hw, 0, c, zN, zE), 'fill="url(#pl-wall-l)"');
    s += poly(onX(hw, 0, c, zN, zE), 'fill="url(#pl-wall-r)"');
    s += poly(onY(0, -hw, hw, zN, zE), 'fill="url(#pl-floor)"');
    /* 木地板：板缝沿走廊方向汇聚到灭点 + 错缝的端头缝 */
    const r = rnd(20261221), pw = hw * 2 / 20;
    for (let k = 1; k < 20; k++) {
      const x = -hw + k * pw;
      s += seg(P(x, 0, zN), P(x, 0, zE), 'stroke="rgba(92,58,38,.26)" stroke-width="1.2"');
    }
    for (let i = 0; i < 46; i++) {
      const z = zN + .9 + r() * (zE - zN - 1.2), k = Math.floor(r() * 20), x = -hw + k * pw;
      s += seg(P(x, 0, z), P(x + pw, 0, z), 'stroke="rgba(92,58,38,.2)" stroke-width="1"');
    }
    return s;
  }

  /* ---------------- 尽头：端墙 + 楼梯间 ---------------- */
  function endWall() {
    const zE = V.zEnd, hw = V.hw, c = V.ceil, S = STAIR, x = S.x;
    const zS = zE + S.land, zT = zS + S.n * S.tread, zB = zT + .5, yT = S.n * S.rise;
    let s = '';
    s += poly([P(-hw, 0, zE), P(-hw, c, zE), P(hw, c, zE), P(hw, 0, zE)], 'fill="url(#pl-end)"');
    s += '<g clip-path="url(#pl-clip-stair)">';
    /* 楼梯间两侧墙、起步平台 */
    s += poly([P(-x, 0, zE), P(-x, 4.3, zE), P(-x, 4.3, zB), P(-x, 0, zB)], 'fill="#e2d7c5"');
    s += poly([P(x, 0, zE), P(x, 4.3, zE), P(x, 4.3, zB), P(x, 0, zB)], 'fill="#efe6d7"');
    s += poly(onY(0, -x, x, zE, zS), 'fill="#d5be9d"');
    /* 后墙 + 窗（傍晚的天色，给尽头一个光源） */
    s += poly([P(-x, yT, zB), P(x, yT, zB), P(x, 4.3, zB), P(-x, 4.3, zB)], 'fill="#f0e7d9"');
    s += poly([P(-.44, 1.7, zB), P(.44, 1.7, zB), P(.44, 3, zB), P(-.44, 3, zB)], 'fill="url(#pl-win)" stroke="' + WOOD + '" stroke-width="2.4"');
    s += seg(P(0, 1.7, zB), P(0, 3, zB), 'stroke="' + WOOD + '" stroke-width="1.6"');
    s += seg(P(-.44, 2.35, zB), P(.44, 2.35, zB), 'stroke="' + WOOD + '" stroke-width="1.6"');
    /* 上层平台 */
    s += poly(onY(yT, -x, x, zT, zB), 'fill="#d5be9d"');
    /* 踏步：由远及近画（远的先画，近的压住远的），踢面亮、踏面暗、前缘一道高光 */
    for (let i = S.n - 1; i >= 0; i--) {
      const za = zS + i * S.tread, zb = za + S.tread, ya = i * S.rise, yb = ya + S.rise;
      s += poly(onY(yb, -x, x, za, zb), 'fill="#bfa888"');
      s += poly([P(-x, ya, za), P(x, ya, za), P(x, yb, za), P(-x, yb, za)], 'fill="' + (i % 2 ? '#e6dac7' : '#ddcfba') + '"');
      s += seg(P(-x, yb, za), P(x, yb, za), 'stroke="#fff8e8" stroke-width="1.5" opacity=".9"');
    }
    /* 扶手（靠右墙） */
    const rail = [];
    for (let i = 0; i <= S.n; i++) rail.push(P(x - .08, i * S.rise + .92, zS + i * S.tread));
    s += '<polyline points="' + pts(rail) + '" fill="none" stroke="#7a5140" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
    [0, 3, 6, 9].forEach(i => { const zz = zS + i * S.tread; s += seg(P(x - .08, i * S.rise, zz), P(x - .08, i * S.rise + .92, zz), 'stroke="#7a5140" stroke-width="1.8"'); });
    s += '</g>';
    /* 门楣 + 门洞边线 */
    s += poly([P(-x, S.open, zE), P(x, S.open, zE), P(x, c, zE), P(-x, c, zE)], 'fill="#eee5d6"');
    s += poly(stairHole(), 'fill="none" stroke="' + WOOD + '" stroke-width="2.4" stroke-linejoin="round"');
    /* 非常口灯牌（门楣上） */
    const e0 = P(-.2, 2.43, zE), e1 = P(.2, 2.27, zE);
    s += '<rect x="' + n1(e0[0]) + '" y="' + n1(e0[1]) + '" width="' + n1(e1[0] - e0[0]) + '" height="' + n1(e1[1] - e0[1]) + '" rx="2" fill="#3fa66a"/>';
    s += '<circle cx="' + n1((e0[0] + e1[0]) / 2 - 5) + '" cy="' + n1(e0[1] + 5) + '" r="2.2" fill="#fff"/><path d="M' + n1((e0[0] + e1[0]) / 2 - 8) + ' ' + n1(e1[1] - 2) + 'l5-6 4 3 4-4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
    /* 端墙两侧：楼层牌 4F（左）、409 管理员室墙牌（右） */
    const p0 = P(-1.07, 1.74, zE), p1 = P(-.79, 1.5, zE);
    s += poly([p0, P(-.79, 1.74, zE), p1, P(-1.07, 1.5, zE)], 'fill="' + WOOD + '"');
    s += planeText('4F', p0, P(-.79, 1.74, zE), P(-1.07, 1.5, zE), 40, 24, 'font-size="17" font-weight="800" fill="#ffe9c2"');
    const q0 = P(.79, 1.74, zE), q1 = P(1.07, 1.5, zE);
    s += poly([q0, P(1.07, 1.74, zE), q1, P(.79, 1.5, zE)], 'fill="#33285c" stroke="#8b7cf6" stroke-width="1"');
    s += planeText('409', q0, P(1.07, 1.74, zE), P(.79, 1.5, zE), 40, 24, 'font-size="15" font-weight="800" fill="#dcd0ff"');
    return s;
  }

  /* ---------------- 墙面细节：踢脚线 / 顶角线 / 公告栏 / 楼层牌 / 消火器 ---------------- */
  function wallDetails() {
    const zN = V.zNear, zE = V.zEnd, hw = V.hw, c = V.ceil;
    let s = '';
    s += poly(onX(-hw, 0, .09, zN, zE), 'fill="#8a5e44"');
    s += poly(onX(hw, 0, .09, zN, zE), 'fill="#8a5e44"');
    s += poly(onX(-hw, c - .045, c, zN, zE), 'fill="#c7b49b" opacity=".75"');
    s += poly(onX(hw, c - .045, c, zN, zE), 'fill="#c7b49b" opacity=".75"');

    /* 公告栏《四楼安全公约》（左墙近处） */
    const b = { z0: 1.95, z1: 2.85, y0: 1.24, y1: 1.9 };
    const bp = (u, v) => P(-hw, b.y0 + (b.y1 - b.y0) * v, b.z0 + (b.z1 - b.z0) * u);
    const bq = (u0, v0, u1, v1) => [bp(u0, v0), bp(u0, v1), bp(u1, v1), bp(u1, v0)];
    s += poly(bq(0, 0, 1, 1), 'fill="#c9a27e" stroke="#8a5e44" stroke-width="5" stroke-linejoin="round"');
    s += poly(bq(.07, .74, .93, .93), 'fill="#fff6e6"');
    s += planeText('四楼安全公约', bp(.07, .93), bp(.93, .93), bp(.07, .74), 200, 40, 'font-size="22" font-weight="800" fill="' + INK + '"');
    [[.08, .1, .34, .66, '#fffdf6'], [.4, .16, .62, .68, '#ffe9ef'], [.68, .08, .92, .6, '#eaf3ff']].forEach(p => {
      s += poly(bq(p[0], p[1], p[2], p[3]), 'fill="' + p[4] + '" stroke="rgba(74,51,64,.18)" stroke-width="1"');
      for (let k = 1; k <= 3; k++) {
        const v = p[1] + (p[3] - p[1]) * (1 - k * .22), a = bq(p[0] + .03, v, p[2] - .03, v);
        s += seg(a[0], a[3], 'stroke="rgba(74,51,64,.3)" stroke-width="1.2"');
      }
    });

    /* 楼层牌 4F（右墙近处） */
    const f = { z0: 2.2, z1: 2.62, y0: 1.68, y1: 1.95 };
    s += poly(onX(hw, f.y0, f.y1, f.z0, f.z1), 'fill="' + WOOD + '" stroke="#c9a27e" stroke-width="2" stroke-linejoin="round"');
    s += planeText('4F', P(hw, f.y1, f.z1), P(hw, f.y1, f.z0), P(hw, f.y0, f.z1), 84, 54, 'font-size="38" font-weight="800" fill="#ffe9c2"');

    /* 消火器箱（左墙，第一扇门之前） */
    const e = { z0: 2.95, z1: 3.16, y0: .52, y1: 1.02 };
    s += poly(onX(-hw, e.y0, e.y1, e.z0, e.z1), 'fill="#e5484d" stroke="#a82a2f" stroke-width="2" stroke-linejoin="round"');
    const ec = P(-hw, (e.y0 + e.y1) / 2, (e.z0 + e.z1) / 2);
    s += '<circle cx="' + n1(ec[0]) + '" cy="' + n1(ec[1]) + '" r="' + n1(V.f / ((e.z0 + e.z1) / 2) * .055) + '" fill="#fff" opacity=".9"/>';
    s += poly(onX(-hw, 1.08, 1.2, e.z0, e.z1), 'fill="#fff6e6" stroke="#e5484d" stroke-width="1.4"');
    return s;
  }

  /* ---------------- 吸顶灯与地面光斑 ---------------- */
  function lamps() {
    let s = '';
    LAMPS.forEach(z => {
      s += disc(0, 0, z, .95, 'fill="url(#pl-pool)"');
      s += disc(V.ceil, 0, z, .62, 'fill="url(#pl-lamp)"');
      s += disc(V.ceil, 0, z, .2, 'fill="#fffdf4" stroke="#e2d5bf" stroke-width="1.6"');
    });
    return s;
  }

  /* ---------------- 地面道具：鞋架 / 伞桶 / 盆栽（都放在近处、不会挡住任何一扇门） ---------------- */
  function floorProps() {
    let s = '';
    /* 鞋架（右墙近处：X 0.8–1.08，Z 2.55–3.0，高 0.42） */
    const rk = { x0: .8, x1: 1.08, z0: 2.55, z1: 3, h: .42 };
    s += poly(onX(rk.x0, 0, rk.h, rk.z0, rk.z1), 'fill="#b98a6e"');
    s += poly([P(rk.x0, 0, rk.z0), P(rk.x0, rk.h, rk.z0), P(rk.x1, rk.h, rk.z0), P(rk.x1, 0, rk.z0)], 'fill="#a87b60"');
    s += poly(onY(rk.h, rk.x0, rk.x1, rk.z0, rk.z1), 'fill="#cfa27a"');
    [.14, .28].forEach(y => s += seg(P(rk.x0, y, rk.z0), P(rk.x0, y, rk.z1), 'stroke="#7a5140" stroke-width="1.6"'));
    [[.88, 2.68, '#f2f2f2'], [.99, 2.7, '#ff8fb0'], [.87, 2.86, '#8fa9c9']].forEach(p => s += disc(rk.h, p[0], p[1], .06, 'fill="' + p[2] + '" stroke="rgba(74,51,64,.35)" stroke-width="1"', 14));
    /* 伞桶（右墙：X 0.98，Z 3.35） */
    const ux = .98, uz = 3.35, ur = .09, uh = .5, us = V.f / uz;
    const ub = P(ux, 0, uz), ut = P(ux, uh, uz);
    s += '<path d="M' + n1(ub[0] - ur * us) + ' ' + n1(ub[1]) + ' L' + n1(ut[0] - ur * us) + ' ' + n1(ut[1]) + ' L' + n1(ut[0] + ur * us) + ' ' + n1(ut[1]) + ' L' + n1(ub[0] + ur * us) + ' ' + n1(ub[1]) + ' Z" fill="#8fa9c9" stroke="#6f8aa8" stroke-width="1.4"/>';
    s += '<ellipse cx="' + n1(ut[0]) + '" cy="' + n1(ut[1]) + '" rx="' + n1(ur * us) + '" ry="' + n1(ur * us * .32) + '" fill="#6f8aa8"/>';
    s += seg(P(ux - .02, uh, uz), P(ux - .05, uh + .34, uz), 'stroke="#e5484d" stroke-width="3" stroke-linecap="round"');
    /* 盆栽（左墙近处：X −0.95，Z 2.25；细长叶，不挡第一扇门） */
    const px = -.95, pz = 2.25, ps = V.f / pz;
    const pb = P(px, 0, pz), pt = P(px, .3, pz);
    s += '<path d="M' + n1(pt[0] - .13 * ps) + ' ' + n1(pt[1]) + ' L' + n1(pb[0] - .09 * ps) + ' ' + n1(pb[1]) + ' L' + n1(pb[0] + .09 * ps) + ' ' + n1(pb[1]) + ' L' + n1(pt[0] + .13 * ps) + ' ' + n1(pt[1]) + ' Z" fill="#c98f6a" stroke="#8a5e44" stroke-width="1.6"/>';
    s += '<ellipse cx="' + n1(pt[0]) + '" cy="' + n1(pt[1]) + '" rx="' + n1(.13 * ps) + '" ry="' + n1(.13 * ps * .3) + '" fill="#6d473b"/>';
    [[-.09, .52, .05, .2, '#4f8a5e'], [-.03, .62, .055, .26, '#5fa772'], [.04, .58, .05, .23, '#7fbf8e'], [.1, .5, .045, .19, '#4f8a5e'], [-.06, .44, .045, .15, '#7fbf8e'], [.01, .76, .04, .2, '#5fa772']].forEach(l => {
      const q = P(px + l[0], l[1], pz);
      s += '<ellipse cx="' + n1(q[0]) + '" cy="' + n1(q[1]) + '" rx="' + n1(l[2] * ps) + '" ry="' + n1(l[3] * ps) + '" fill="' + l[4] + '"/>';
    });
    return s;
  }

  /* ---------------- 侧挂灯箱（垂直于墙面，正对镜头 → 不变形） ---------------- */
  function signSvg(id, d, col) {
    const sg = d.side === 'left' ? -1 : 1, X = sg * V.hw, zs = d.z - .04, w = .24;
    const a = P(X, 2.48, zs), b = P(X - sg * w, 2.14, zs);
    const x = Math.min(a[0], b[0]), y = a[1], sw = Math.abs(b[0] - a[0]), sh = b[1] - a[1], r = sw * .16;
    const ls = sw * .72, lx = x + (sw - ls) / 2, ly = y + sw * .1;
    let s = '<g class="plan-sign">';
    s += '<rect class="plan-sign-glow" x="' + n1(x - sw * .3) + '" y="' + n1(y - sw * .3) + '" width="' + n1(sw * 1.6) + '" height="' + n1(sh + sw * .6) + '" rx="' + n1(r * 2) + '" fill="' + col.c + '" filter="url(#pl-blur-s)"/>';
    /* 靠墙的固定座 */
    s += '<rect x="' + n1(sg < 0 ? x - sw * .1 : x + sw) + '" y="' + n1(y + sh * .2) + '" width="' + n1(sw * .1) + '" height="' + n1(sh * .6) + '" fill="' + WOOD + '"/>';
    s += '<rect x="' + n1(x) + '" y="' + n1(y) + '" width="' + n1(sw) + '" height="' + n1(sh) + '" rx="' + n1(r) + '" fill="#fffaf0" stroke="' + col.c + '" stroke-width="' + n1(Math.max(1.2, sw * .07)) + '"/>';
    if (col.logo) s += '<svg x="' + n1(lx) + '" y="' + n1(ly) + '" width="' + n1(ls) + '" height="' + n1(ls) + '" viewBox="0 0 64 64" aria-hidden="true">' + col.logo + '</svg>';
    /* 房号：远距离门的灯箱投影很小（405 仅 33px），按 sw 比例算出的字号会缩到 ~10px、
       实际文字宽仅 2px 肉眼不可读。给 12px 下限，并保证灯箱够宽容纳三位房号。 */
    const numSize = Math.max(12, sw * .29);
    if (sw >= 28) s += '<text x="' + n1(x + sw / 2) + '" y="' + n1(y + sh - sw * .13) + '" text-anchor="middle" font-size="' + n1(numSize) + '" font-weight="800" fill="' + col.dc + '">' + d.no + '</text>';
    s += '<rect class="plan-hit" x="' + n1(x - 3) + '" y="' + n1(y - 3) + '" width="' + n1(sw + 6) + '" height="' + n1(sh + 6) + '"/>';
    return s + '</g>';
  }

  /* ---------------- 一扇门 ---------------- */
  function doorSvg(id, d) {
    const col = colors(id), sg = d.side === 'left' ? -1 : 1, X = sg * V.hw, z1 = d.z, z2 = d.z + DW, zc = z1 + DW / 2;
    const Wp = (y, z, dx) => P(X + sg * (dx || 0), y, z);          /* 墙面 / 门洞平面上的点（dx = 往房间里凹进去） */
    const sc = V.f / zc, k = sc / 300;                            /* 线宽随远近缩放 */
    const hole = doorHole(d);
    const caseQ = [Wp(0, z1 - CASE), Wp(DH + CASE, z1 - CASE), Wp(DH + CASE, z2 + CASE), Wp(0, z2 + CASE)];
    let s = '<g class="plan-door side-' + d.side + '" data-room="' + id + '" style="--c:' + col.c + ';--dc:' + col.dc + ';--soft:' + col.soft + '">';
    /* 门套 + 门洞底色 */
    s += poly(caseQ, 'fill="' + WOOD + '"');
    s += poly(hole, 'fill="#3b2a34"');
    /* 开门态：门洞里的房间（暖光）+ 走廊地面上的光斑 + 门洞外溢的光晕 */
    s += '<g class="plan-open">';
    s += poly([P(X, 0, z1 - .08), P(X - sg * .62, 0, z1 - .42), P(X - sg * 1.02, 0, z2 - .1), P(X - sg * .6, 0, z2 + .62), P(X, 0, z2 + .34)], 'fill="url(#pl-spill-' + (sg < 0 ? 'l' : 'r') + ')"');
    s += poly(hole, 'fill="#ffd98a" opacity=".85" filter="url(#pl-blur)"');
    s += poly(hole, 'fill="#fff0c4" opacity=".5" filter="url(#pl-blur-s)"');
    s += '<g clip-path="url(#pl-clip-' + id + ')">';
    s += poly(hole, 'fill="url(#pl-room)"');
    s += poly([Wp(0, z1), Wp(0, z1, 1.4), Wp(0, z2, 1.4), Wp(0, z2)], 'fill="#f0d9b4"');
    s += poly([Wp(0, z2), Wp(DH, z2), Wp(DH, z2, JAMB), Wp(0, z2, JAMB)], 'fill="#a8765a"');
    s += poly([Wp(DH, z1), Wp(DH, z1, JAMB), Wp(DH, z2, JAMB), Wp(DH, z2)], 'fill="#7a5140"');
    s += '</g></g>';
    /* 关门态：门扇 + 两块凹板 + 房号牌 + 猫眼 + 把手 */
    s += '<g class="plan-closed">';
    s += poly(hole, 'fill="' + col.leaf + '"');
    s += poly(hole, 'fill="url(#pl-leaf)"');
    [[1.14, 1.84], [.2, .98]].forEach(p => {
      s += poly([Wp(p[0], z1 + .13), Wp(p[1], z1 + .13), Wp(p[1], z2 - .13), Wp(p[0], z2 - .13)], 'fill="' + col.leafHi + '" stroke="' + col.dc + '" stroke-width="' + n1(1.6 * k) + '" stroke-opacity=".4" stroke-linejoin="round"');
    });
    const pl = { y0: 1.88, y1: 1.99, za: zc - .15, zb: zc + .15 };
    s += poly([Wp(pl.y0, pl.za), Wp(pl.y1, pl.za), Wp(pl.y1, pl.zb), Wp(pl.y0, pl.zb)], 'fill="#fff8ea" stroke="#c9a27e" stroke-width="' + n1(1.2 * k) + '"/>');
    const tl = sg < 0 ? [Wp(pl.y1, pl.za), Wp(pl.y1, pl.zb), Wp(pl.y0, pl.za)] : [Wp(pl.y1, pl.zb), Wp(pl.y1, pl.za), Wp(pl.y0, pl.zb)];
    s += planeText(d.no, tl[0], tl[1], tl[2], 60, 22, 'font-size="16" font-weight="800" fill="' + col.dc + '"');
    const pe = Wp(1.56, zc);
    s += '<circle cx="' + n1(pe[0]) + '" cy="' + n1(pe[1]) + '" r="' + n1(Math.max(1.2, .02 * sc)) + '" fill="#3b2a34"/><circle cx="' + n1(pe[0] - .5 * k) + '" cy="' + n1(pe[1] - .5 * k) + '" r="' + n1(Math.max(.5, .007 * sc)) + '" fill="#fff" opacity=".8"/>';
    const hz = z2 - .1, hp = Wp(1.02, hz), hq = Wp(1.02, hz - .13);
    s += seg(hp, hq, 'stroke="#c9a27e" stroke-width="' + n1(Math.max(1.4, .028 * sc)) + '" stroke-linecap="round"');
    s += '<circle cx="' + n1(hp[0]) + '" cy="' + n1(hp[1]) + '" r="' + n1(Math.max(1.4, .03 * sc)) + '" fill="#e7b56c" stroke="#a9762e" stroke-width="' + n1(Math.max(.6, .008 * sc)) + '"/>';
    s += '</g>';
    /* 门垫（走廊一侧的地面） */
    s += poly([P(X - sg * .05, 0, z1 + .08), P(X - sg * .52, 0, z1 + .08), P(X - sg * .52, 0, z2 - .08), P(X - sg * .05, 0, z2 - .08)], 'fill="' + col.soft + '" stroke="' + col.c + '" stroke-width="' + n1(1.6 * k) + '" stroke-linejoin="round"');
    s += signSvg(id, d, col);
    s += poly(caseQ, 'class="plan-hit"');
    return s + '</g>';
  }

  function background() {
    let s = '<svg class="plan-svg" viewBox="0 0 ' + V.W + ' ' + V.H + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Agent 公寓四楼走廊：过道居中，左墙是 401、402、403、405 的房门，右墙是 406、407、408 的房门，尽头是楼梯间">';
    s += defs();
    s += shell();
    s += endWall();
    s += wallDetails();
    s += lamps();
    s += floorProps();
    /* 由远及近画门：近处的门压在远处的门之上（遮挡关系正确） */
    Object.keys(DOORS).sort((a, b) => DOORS[b].z - DOORS[a].z).forEach(id => { s += doorSvg(id, DOORS[id]); });
    s += '<rect width="' + V.W + '" height="' + V.H + '" fill="url(#pl-vig)" pointer-events="none"/>';
    return s + '</svg>';
  }

  window.HBPlan = { W: V.W, H: V.H, V, DOORS, DOOR_W: DW, DOOR_H: DH, STAIR, project: P, doorHole, background };
})();
