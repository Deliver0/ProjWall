# 贡献指南

欢迎报告问题、改进可访问性和提交小范围修复。大功能请先开 Issue 讨论，避免重复工作。

1. Fork 仓库并创建分支，执行 `npm ci`。
2. `npm run dev` 启动；修改前先了解相关状态与持久化逻辑。
3. 执行 `npm test` 与 `npm run build`。交互变化还需安装 Playwright Chromium 后执行 `npm run test:e2e`。
4. PR 说明触发问题、修复后行为及验证结果；视觉改动附匿名截图。

保持项目轻量和浏览器本地运行，不默认新增后端、遥测或外部字体请求。框选和拖动预览不应每帧写持久状态；整组移动应只生成一步撤销。归档快照不得因为打开流程图而复活为活动任务。

不要提交个人看板、浏览器数据、密钥、本机绝对路径、构建产物、Node 运行时或真实用户截图。测试使用合成数据。提交贡献即表示同意按本项目 MIT 许可证提供代码。

Windows 打包使用 `npm run package:windows`。普通 CI 不应依赖本机 Chrome 路径；可通过 PLAYWRIGHT_CHROMIUM 指定测试浏览器，否则使用 Playwright 自动发现的 Chromium。
