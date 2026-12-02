# site-66666612

极简静态个人主页与 L0 浏览器离线隐私脱敏 / 字数与排版清洗台（托管于 Cloudflare Pages，绑定 `66666612.xyz`）。

## 特性
- **零构建依赖**：纯原生 `index.html` + `style.css` + `cleaner.js` + `app.js`，Cloudflare Pages 无需 Build 命令，直接发布根目录。
- **100% 离线零外发**：无任何外部 CDN、无字体请求、无统计跟踪脚本，断网状态下所有脱敏与字数统计功能完整运行。
- **本地验证**：
  ```bash
  node --test tests/cleaner.test.mjs
  ```
