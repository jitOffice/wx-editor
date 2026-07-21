本仓库未引入任何专用日志框架或统一的日志子系统。代码中的“日志”行为表现为两种零散模式：

1. **调试输出**：仅在 `src/services/jitwordAdapter.ts` 中使用 `console.info` 打印 SDK 检测状态，属于开发期临时诊断信息，未封装、无级别控制。
2. **导出兼容性检查结果**：`src/services/wechatExporter.ts` 通过 `inspectWechatCompatibility` 收集一组 `ExportCheckIssue`（定义于 `src/types.ts`），每个 issue 带有 `level: 'info' | 'warning' | 'error'` 字段和中文消息文本，最终随 `ExportResult` 返回给 UI 展示。这本质上是业务校验结果的数据结构，并非面向持久化/聚合的日志记录。

此外，`.gitignore` 中忽略 `*-debug.log*` 文件只是 npm/yarn/lerna 默认产物，不代表项目自身产生日志。`package-lock.json` 中出现的 `debug` 包来自第三方依赖，本项目并未直接引用。

综上，该项目不存在统一的 logging_system，开发者应遵循以下约定：
- 如需新增运行时诊断，优先复用 `ExportCheckIssue` 风格的结构化对象并通过返回值/事件上报，而非随意调用 `console.*`。
- 当前阶段无需引入额外日志库；若后续需要跨模块追踪，建议集中到 `src/services/` 下新建 logger 模块并定义统一的 level 与 sink。