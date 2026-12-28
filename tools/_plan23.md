
---

## 23. 按 galgame 规范重做界面：地图画面 + 头像标记 + ADV 文本框（3.25）

- **用户要求**：「日系对话恋爱向游戏，你学一下，上 GitHub 查一下再做好嘛」——先查开源 galgame / 视觉小说项目，再按可核验的数值改。
- **调研来源（GitHub 实证）**：Ren'Py `gui/game/gui.rpy`（textbox_height 185/720、name_xpos 240、choice_button_width 790/1280、quick_button 样式）与 `gui/game/screens.rpy`（quick_menu 贴底居中、choice vbox `xalign 0.5 / ypos 270`）；WebGAL `packages/webgal/src/Stage/TextBox/textbox.module.scss`（贴底文本框、上沿名字、左侧小头像）与 `Core/gameScripts/choose/choose.module.scss`（选项居中竖排、min-width 50%、半透明白底 + hover 描边）；ADV 版式规范（vndev.wiki）；养成 / 日程类 galgame 的地图画面惯例（地图 + 角色头像标记 + 行动次数）。
- **地图画面**：`src/floorplan.js` 去掉 1 m 网格、比例尺、指北针、图例、图签框；`src/game.js` `doorHtml` 加 `.map-face`（`MAP_FACE` 表 + CSS `calc()` 从立绘裁切，零新增素材），徽记改角标，404 加「你在这里」；标题改「Agent 公寓 · 四楼地图」、提示改「点头像敲门」。
- **ADV 文本框 / 快捷菜单**：桌面 `.dialogue-box` 宽 `min(1240px, 100%)`、高 204px（≈23% 视口）、正文 `clamp(18px, 1.6vw, 23px)`；`.dialogue-controls` 由 3 键补到 6 键（回顾 / AUTO / SKIP / 存档 / 读档 / 设置）；手机端 6 键单行、触控 34px。
- **选项**：半透明 + 细描边，hover 上浮 + 高光扫过。
- **测试 / 版本**：verify 静态断言 v3.25 必需词与 `pl-grid` 禁用词、运行时断言头像 7 枚 + 「你在这里」；devices 快捷按钮改统计可见按钮并要求 6 键；版本 3.25.0。
- **未改动**：22 结局阈值、第 3 日七选一、第 6 日 key flag、数值、价格、玩法、剧本与台词、角色立绘与署名、BGM 与音效、房号规则。
