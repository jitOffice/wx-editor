本仓库为纯前端微信公众号编辑器，未引入统一错误框架或全局异常捕获机制。错误处理以“静默降级 + 局部 try/catch + 结构化问题列表”为主，遵循以下约定：

1. 不可恢复的运行时错误直接抛出原生 Error，由调用方决定如何处理
   - `src/services/wechatExporter.ts` 中的 `copyWechatHtml` 在剪贴板 API 不可用时 `throw new Error(...)`，属于唯一一处显式抛错点；上层组件应通过 `.catch` 或 try/catch 捕获并提示用户。

2. 可恢复的环境/数据异常采用空实现兜底（silent fail）
   - `src/stores/articleStore.ts` 中读取 localStorage 的 `readDrafts`、`readVersions` 使用 try/catch 包裹 JSON.parse，失败时返回默认草稿或空数组，保证编辑器始终可用。
   - `src/services/jitwordAdapter.ts` 动态 import 第三方 SDK 失败时 catch 后回退到内置 `FallbackEditorAdapter`，并通过 console.info 记录日志而非中断流程。

3. 导出兼容性检查不抛错，而是返回结构化的 `ExportCheckIssue[]`
   - `inspectWechatCompatibility` 将内容缺失、图片无 src、链接非 https/http、缺少内联样式等归类为 `info | warning | error` 级别的问题，供 UI 层展示给用户自行修正。

4. 类型层面定义问题等级与导出结果契约
   - `src/types.ts` 中 `ExportCheckIssue.level` 限定为 `'info' | 'warning' | 'error'`，`ExportResult` 包含 `issues` 字段，形成统一的“问题报告”数据结构。

5. 测试覆盖对“无 error 级别问题”的断言
   - `tests/wechatExporter.test.ts` 断言 `result.issues.every(issue => issue.level !== 'error')`，确保示例 HTML 不会触发严重兼容性问题。

开发者约定
- 对 I/O 类操作（localStorage、网络、剪贴板）一律用 try/catch 包裹，失败时返回合理默认值或降级实现，避免应用崩溃。
- 需要向用户反馈的可修复问题优先使用 `ExportCheckIssue` 结构返回，而不是抛错。
- 仅在真正不可恢复的情况下才 `throw new Error`，并在调用处明确 .catch 处理。
- 所有静默降级路径需通过 console.info/console.warn 输出日志，便于排查。