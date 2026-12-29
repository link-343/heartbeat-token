# 心跳 Token ～AI 少女不想只做工具～

一款**开源免费**的 AI 模型拟人 · 日系对话恋爱小游戏。完全离线、无广告、无内购、零付费，单文件即可游玩。

## 立即游玩

- **在线试玩（推荐，v3.46.7）**：<https://link-343.github.io/heartbeat-token/?v=3.46.7>
- **本地游玩**：下载仓库根目录 `index.html`，双击用浏览器打开即可。
- **Releases**：<https://github.com/link-343/heartbeat-token/releases/latest>（单文件版 / 网页发布包）

手机与电脑均可游玩：

- 手机横屏布局最佳；普通手机浏览器竖屏时会显示旋屏提示，可点「继续竖屏游玩」直接玩。
- 微信 / QQ 等内置浏览器在竖屏下会自动进入竖屏游玩模式，无需跳转外部浏览器。
- 标题页页脚会显示当前版本号（如 `v3.46.7`）。

## 游戏内容

- **8 位少女邻居**：Claude、DeepSeek、ChatGPT、千问、Kimi、豆包、Grok，以及 409 管理员 Gemini。
- **7 条路线 + 隐藏终章**：7 个日夜的试用期，回合制对话与选择。
- **22 个结局 · 32 幕鉴赏 · 26 首 BGM**（8 首 WebAudio 实时合成 + 18 首免费授权收录曲）。
- 自动存档 / 手动存档、对话回顾、角色档案、音乐盒、每日签到、结局图鉴。

## 体积与性能（v3.46.7）

- 单文件 `index.html` 约 **21.7 MB**（v3.46.6 为 33.8 MB，减少约 35.9%）。
- 18 首授权 BGM 由上游 192 kbps 转码为 **Vorbis q4**（约 12.6 MB，保留原始元数据与循环点；各曲许可、字节数与 SHA256 见 `assets/bgm/credits.json`）。
- BGM 数据改存于 `template` 文本节点，仅在曲目播放时读取与解码；首屏不再解析约 30 MB 的 JS 字符串（标题曲仍在首屏预解码，首次点击即可播放）。
- 本机无头 Edge 基线对比：标题页就绪约 **360 ms → 230 ms**，JS 堆约 **73 MB → 13 MB**（本地基准，非真机跑分）。

## 项目结构

```
index.html      单文件可玩游戏（由 build.js 构建）
src/            游戏源码（剧情、界面、样式、音乐、立绘、场景、模板等）
assets/         立绘 / 场景 / BGM 与署名元数据
tests/          自动化验证与多端截图脚本
tools/          发布版构建与交付清单脚本
build.js        构建脚本：合并 src 与 assets 生成 index.html
package.json    依赖与脚本
LICENSE         开源许可（MIT）
```

## 本地开发与构建

环境：Node.js 22（Windows / macOS / Linux 均可）。

```bash
npm install
node build.js            # 生成 index.html
npm run verify:web       # 构建混淆发布版并跑发布版验证
npm run verify           # 完整 19 项验证（需要本机 Edge 与 Playwright）
```

> `tests/` 中部分浏览器测试默认使用 Windows Edge 路径，其他系统可自行调整 `executablePath`。

## 许可

- **代码**：以 [MIT License](LICENSE) 开源。
- **第三方素材**：角色立绘与 BGM 遵循各自上游许可，署名与许可信息见 `assets/chars/credits.json`、`assets/scenes/credits.json`、`assets/bgm/credits.json` 与 `assets/bgm/LICENSES-AUDIO.md`；游戏内「公告」弹窗也列出了完整署名。
- 本作与 Anthropic、深度求索、OpenAI、阿里巴巴通义、月之暗面、字节跳动、xAI、Google 无任何关联。

## 反馈

欢迎在 GitHub 提交 Issue 或 Pull Request；也可通过游戏内「公告」查看作者联系方式。
