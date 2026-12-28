/* ============================================================
   心跳 Token — 场景背景（v3.23 美术重做）
   底图：assets/scenes/*.webp（AI 生成 + 统一调色），由 build.js 内联为 window.HBScenes；
   氛围层（光柱 / 浮尘 / 花瓣 / 星光 / 光斑 / 暗角）由 rooms.js 的 HBScene.render 统一生成。
   渲染接口保持不变：HBBackgrounds.render(id) → 场景 HTML 片段。
   ============================================================ */
(function () {
  const Scene = window.HBScene;
  const RENDER = {
    title: ['title', '心跳 Token · 标题画面'],
    apartment: ['apartment', '四楼公共客厅 · 黄昏'],
    apartment_night: ['apartment_night', '四楼公共客厅 · 停电夜'],
    library: ['library', '月光图书馆'],
    street: ['street', '下班路上的街景'],
    rooftop: ['rooftop', 'Agent 公寓天台'],
    studio: ['studio', '深夜电台直播间'],
    server: ['server', '409 号室 · 机柜'],
    sakura: ['sakura', '樱花道']
  };
  window.HBBackgrounds = {
    render: function (id) {
      const r = RENDER[id] || RENDER.apartment;
      return Scene ? Scene.render(r[0], r[1]) : '';
    },
    ids: Object.keys(RENDER)
  };
})();
