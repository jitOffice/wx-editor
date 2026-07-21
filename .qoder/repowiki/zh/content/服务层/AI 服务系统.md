# AI 服务系统

<cite>
**本文引用的文件**   
- [aiService.ts](file://src/services/aiService.ts)
- [types.ts](file://src/types.ts)
- [RightPanel.vue](file://src/components/RightPanel.vue)
- [articleStore.ts](file://src/stores/articleStore.ts)
- [jitwordAdapter.ts](file://src/services/jitwordAdapter.ts)
- [wechatExporter.ts](file://src/services/wechatExporter.ts)
- [README.md](file://README.md)
- [package.json](file://package.json)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本仓库是一个面向微信公众号创作的编辑器 MVP，围绕“AI 写作辅助 + 公众号兼容导出 + 本地草稿与版本管理”形成闭环。AI 指令系统提供润色、续写、标题生成、摘要提取、大纲生成、排版建议等任务类型；AIService 层负责文本预处理、异步请求处理（当前为模拟响应）以及结果组装；UI 层通过右侧面板触发指令并展示结果，支持一键插入正文并创建版本快照。

## 项目结构
- src/components：工作台 Vue 组件（编辑区外壳、右侧面板）
- src/services：JitWord 适配层、AI 服务、微信导出引擎
- src/stores：Pinia 状态管理（草稿、主题、版本）
- src/data：主题预设与样式块配置
- tests：导出引擎测试用例

```mermaid
graph TB
subgraph "前端界面"
EditorShell["EditorShell.vue"]
RightPanel["RightPanel.vue"]
end
subgraph "状态与数据"
ArticleStore["stores/articleStore.ts"]
Types["types.ts"]
end
subgraph "服务层"
AIService["services/aiService.ts"]
JitWord["services/jitwordAdapter.ts"]
Exporter["services/wechatExporter.ts"]
end
EditorShell --> JitWord
EditorShell --> ArticleStore
RightPanel --> AIService
RightPanel --> Exporter
RightPanel --> ArticleStore
ArticleStore --> AIService
Exporter --> Types
AIService --> Types
```

图表来源
- [RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [jitwordAdapter.ts:1-294](file://src/services/jitwordAdapter.ts#L1-L294)
- [wechatExporter.ts:1-147](file://src/services/wechatExporter.ts#L1-L147)
- [types.ts:1-74](file://src/types.ts#L1-L74)

章节来源
- [README.md:1-59](file://README.md#L1-L59)
- [package.json:1-28](file://package.json#L1-L28)

## 核心组件
- AI 指令定义与执行入口
  - 指令清单：包含任务类型、名称与描述，供 UI 渲染与调用。
  - 文本清洗：去除 HTML 标签并规范化空白，便于后续处理。
  - 异步执行：统一封装异步流程，返回标准化结果对象。
- 类型体系
  - AITaskType：限定支持的 AI 任务类型集合。
  - AICommand：指令元信息（类型、名称、描述）。
  - AIResult：AI 返回的统一数据结构（类型、内容、时间戳）。
- 集成点
  - 右侧面板：遍历指令列表，点击后调用执行入口，展示结果并提供插入正文能力。
  - 文章存储：在插入 AI 结果时追加到正文并创建版本快照。

章节来源
- [aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [types.ts:42-54](file://src/types.ts#L42-L54)
- [RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [articleStore.ts:104-119](file://src/stores/articleStore.ts#L104-L119)

## 架构总览
AI 服务系统采用“指令驱动 + 服务抽象 + 视图解耦”的轻量架构：
- 指令层：集中声明可用任务类型与说明，作为 UI 与后端对接的契约。
- 服务层：屏蔽具体实现细节（当前为模拟），对外暴露统一的执行接口。
- 视图层：仅关心“选择指令 -> 等待结果 -> 应用结果”，不感知后端差异。

```mermaid
sequenceDiagram
participant UI as "RightPanel.vue"
participant Store as "articleStore.ts"
participant Service as "aiService.ts"
participant Adapter as "jitwordAdapter.ts"
participant Exporter as "wechatExporter.ts"
UI->>UI : 用户点击某条 AI 指令
UI->>Service : runAICommand(type, contentHtml)
Service->>Service : stripHtml(html)
Service->>Service : buildMockResult(type, plainText)
Service-->>UI : 返回 AIResult
UI->>Store : insertHtml(格式化后的结果)
Store->>Store : createVersion('ai')
UI->>Exporter : exportForWechat(contentHtml, theme)
Exporter-->>UI : 返回可复制的 HTML 与检查问题
```

图表来源
- [RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)
- [aiService.ts:18-48](file://src/services/aiService.ts#L18-L48)
- [articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [wechatExporter.ts:11-21](file://src/services/wechatExporter.ts#L11-L21)

## 详细组件分析

### AI 指令系统与类型定义
- 任务类型
  - 润色表达：优化语气、逻辑和可读性。
  - 继续写作：根据上下文补充下一段内容。
  - 生成标题：生成多个适合公众号传播的标题。
  - 生成摘要：提炼文章摘要和核心价值。
  - 生成大纲：生成结构化文章大纲。
  - 排版建议：推荐适合当前内容的排版结构。
- 指令元数据
  - type：对应 AITaskType，用于路由到不同处理分支。
  - name：显示名。
  - description：简短说明，用于 UI 提示。
- 结果模型
  - type：任务类型。
  - content：文本化结果，由 UI 转换为段落或卡片插入正文。
  - createdAt：生成时间戳。

```mermaid
classDiagram
class AICommand {
+type : AITaskType
+name : string
+description : string
}
class AIResult {
+type : AITaskType
+content : string
+createdAt : string
}
class AITaskType {
<<enum>>
"polish | continue | titles | summary | outline | layout"
}
AICommand --> AITaskType : "使用"
AIResult --> AITaskType : "使用"
```

图表来源
- [types.ts:42-54](file://src/types.ts#L42-L54)
- [aiService.ts:3-10](file://src/services/aiService.ts#L3-L10)

章节来源
- [types.ts:42-54](file://src/types.ts#L42-L54)
- [aiService.ts:3-10](file://src/services/aiService.ts#L3-L10)

### AIService 实现逻辑
- 文本处理工具函数
  - 去 HTML 标签：将富文本转为纯文本，并压缩空白字符，便于后续处理与截断。
- 异步请求处理
  - 统一入口：接收任务类型与原始 HTML，内部先做文本清洗与长度裁剪，再构建结果并延迟返回，模拟网络耗时。
  - 返回结构：遵循 AIResult 约定，确保上层稳定消费。
- 模拟响应生成
  - 基于任务类型分支构造示例文案，覆盖全部六种任务类型。
  - 当输入为空时，给出引导文案，提升用户体验。

```mermaid
flowchart TD
Start(["进入 runAICommand"]) --> Clean["stripHtml 清理 HTML"]
Clean --> Clip["截取前 N 字符"]
Clip --> Build["buildMockResult 按类型生成内容"]
Build --> Delay["模拟异步延迟"]
Delay --> Return["返回 AIResult"]
```

图表来源
- [aiService.ts:12-28](file://src/services/aiService.ts#L12-L28)
- [aiService.ts:30-48](file://src/services/aiService.ts#L30-L48)

章节来源
- [aiService.ts:12-28](file://src/services/aiService.ts#L12-L28)
- [aiService.ts:30-48](file://src/services/aiService.ts#L30-L48)

### 视图集成与结果应用
- 指令渲染与触发
  - 从 aiCommands 动态渲染按钮，禁用态防止重复触发。
  - 点击后调用 runAICommand，设置加载态并保存最新结果。
- 结果应用
  - 将 AI 结果文本按行拆分为段落，包裹在卡片结构中插入正文。
  - 插入后自动创建“ai”来源的版本快照，便于回溯。
- 预览与导出
  - 右侧面板同时提供微信兼容预览与一键复制功能，复用导出引擎。

```mermaid
sequenceDiagram
participant UI as "RightPanel.vue"
participant Service as "aiService.ts"
participant Store as "articleStore.ts"
UI->>Service : runAICommand(type, contentHtml)
Service-->>UI : AIResult
UI->>UI : 将 content 转段落并包装为卡片
UI->>Store : insertHtml(cardHTML)
Store->>Store : createVersion('ai')
```

图表来源
- [RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)
- [articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)

章节来源
- [RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)
- [articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)

### 编辑器适配层（JitWord）
- 目标
  - 隔离第三方 SDK 初始化、全局变量、API 差异与失败兜底逻辑。
  - 对外暴露统一 EditorAdapter 接口，使 AI、草稿、导出模块无需改动。
- 关键能力
  - 动态加载脚本与样式，支持多候选全局变量名。
  - 若 SDK 不可用，回退到基础 contenteditable 编辑器。
  - 统一 getHTML/setHTML/insertHTML/destroy 行为。
- 与 AI 的关系
  - AI 结果通过 store.insertHtml 写入，最终经由适配器更新到编辑器实例。

```mermaid
classDiagram
class EditorAdapter {
+mount(target, initialHtml, onChange) Promise~void~
+getHTML() string
+setHTML(html) void
+insertHTML(html) void
+destroy() void
}
class LocalJitWordAdapter {
-instance
-fallback
-target
-onChange
+mount(...)
+getHTML()
+setHTML(html)
+insertHTML(html)
+destroy()
}
class FallbackEditorAdapter {
-target
-onChange
+mount(...)
+getHTML()
+setHTML(html)
+insertHTML(html)
+destroy()
}
EditorAdapter <|.. LocalJitWordAdapter
EditorAdapter <|.. FallbackEditorAdapter
```

图表来源
- [jitwordAdapter.ts:50-101](file://src/services/jitwordAdapter.ts#L50-L101)
- [jitwordAdapter.ts:103-220](file://src/services/jitwordAdapter.ts#L103-L220)
- [types.ts:67-73](file://src/types.ts#L67-L73)

章节来源
- [jitwordAdapter.ts:1-294](file://src/services/jitwordAdapter.ts#L1-L294)
- [types.ts:67-73](file://src/types.ts#L67-L73)

### 微信导出与兼容性检查
- 导出流程
  - 清洗 HTML：移除危险标签与属性，保留白名单元素。
  - 内联主题样式：解析主题 CSS 规则并合并到元素 style 中。
  - 兼容性检查：检测空内容、过长文本、图片链接、外链协议、是否内联样式等问题。
- 复制能力
  - 优先使用 ClipboardItem 写入 text/html，降级到 writeText，最后抛出错误提示手动复制。

```mermaid
flowchart TD
Input["输入 contentHtml 与主题"] --> Sanitize["sanitizeHtml 清洗"]
Sanitize --> Inline["inlineThemeStyles 内联样式"]
Inline --> Inspect["inspectWechatCompatibility 检查问题"]
Inspect --> Output["返回 {html, issues, generatedAt}"]
```

图表来源
- [wechatExporter.ts:11-21](file://src/services/wechatExporter.ts#L11-L21)
- [wechatExporter.ts:23-28](file://src/services/wechatExporter.ts#L23-L28)
- [wechatExporter.ts:86-100](file://src/services/wechatExporter.ts#L86-L100)
- [wechatExporter.ts:30-64](file://src/services/wechatExporter.ts#L30-L64)

章节来源
- [wechatExporter.ts:11-21](file://src/services/wechatExporter.ts#L11-L21)
- [wechatExporter.ts:23-28](file://src/services/wechatExporter.ts#L23-L28)
- [wechatExporter.ts:86-100](file://src/services/wechatExporter.ts#L86-L100)
- [wechatExporter.ts:30-64](file://src/services/wechatExporter.ts#L30-L64)

## 依赖关系分析
- 组件与服务
  - RightPanel.vue 依赖 aiService.ts 与 wechatExporter.ts，并通过 articleStore.ts 读写内容与版本。
  - EditorShell.vue 通过 jitwordAdapter.ts 挂载编辑器，并将变更同步至 articleStore.ts。
- 类型与数据
  - types.ts 为全仓共享的类型契约，贯穿 AI、导出、编辑器适配层。
- 外部依赖
  - Vue 3、Pinia 用于组件与状态管理；Vitest 用于测试。

```mermaid
graph LR
RightPanel["RightPanel.vue"] --> AIService["aiService.ts"]
RightPanel --> Exporter["wechatExporter.ts"]
RightPanel --> Store["articleStore.ts"]
EditorShell["EditorShell.vue"] --> Adapter["jitwordAdapter.ts"]
EditorShell --> Store
Store --> AIService
Exporter --> Types["types.ts"]
AIService --> Types
```

图表来源
- [RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [wechatExporter.ts:1-147](file://src/services/wechatExporter.ts#L1-L147)
- [articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [jitwordAdapter.ts:1-294](file://src/services/jitwordAdapter.ts#L1-L294)
- [types.ts:1-74](file://src/types.ts#L1-L74)

章节来源
- [package.json:1-28](file://package.json#L1-L28)

## 性能考量
- 文本预处理
  - 对长文进行裁剪后再送入 AI，降低传输与处理成本。
- 异步与并发
  - 当前为单任务串行，避免重复触发；如需并行，可在上层增加队列与取消令牌。
- DOM 操作
  - 批量插入时使用模板节点减少重排；避免频繁 setHTML 导致光标跳动。
- 导出优化
  - 内联样式仅在导出阶段执行，避免每次编辑都计算；必要时可缓存结果。
- 资源加载
  - 编辑器 SDK 按需加载且幂等，避免重复注入；失败快速回退，保障可用性。

[本节为通用指导，不涉及具体文件分析]

## 故障排查指南
- AI 结果为空或未生效
  - 确认编辑器已正确挂载并获取到 contentHtml。
  - 检查 runAICommand 是否被调用及返回结构是否符合 AIResult。
- 插入正文无效
  - 确认 store.insertHtml 是否成功追加，并查看版本快照是否新增。
- 复制失败
  - 浏览器剪贴板 API 受限或权限不足，需降级提示手动复制。
- 编辑器回退
  - 若 JitWord SDK 未加载或初始化失败，将回退到基础编辑器，不影响基本功能。

章节来源
- [RightPanel.vue:28-36](file://src/components/RightPanel.vue#L28-L36)
- [jitwordAdapter.ts:115-126](file://src/services/jitwordAdapter.ts#L115-L126)
- [wechatExporter.ts:66-84](file://src/services/wechatExporter.ts#L66-L84)

## 结论
该 AI 服务系统以清晰的类型契约与分层设计实现了“指令驱动”的 AI 能力接入。当前采用模拟响应，便于快速验证与迭代；通过适配器与导出引擎的解耦，后续替换真实后端与扩展新任务类型成本低。建议在保持现有接口稳定的前提下，逐步引入真实 AI 后端、缓存策略与错误重试机制，以提升稳定性与性能。

[本节为总结性内容，不涉及具体文件分析]

## 附录

### 如何扩展新的 AI 任务类型
- 在类型定义中新增任务枚举值。
- 在指令清单中添加对应条目（type、name、description）。
- 在服务层的模拟结果生成处添加分支逻辑。
- 在视图中无需修改，即可自动渲染新指令并支持运行。

章节来源
- [types.ts:42-42](file://src/types.ts#L42-L42)
- [aiService.ts:3-10](file://src/services/aiService.ts#L3-L10)
- [aiService.ts:30-48](file://src/services/aiService.ts#L30-L48)

### 如何集成真实的 AI 后端服务
- 替换 runAICommand 的实现：
  - 将 buildMockResult 替换为 HTTP 请求（如 fetch/axios），携带 type 与文本片段。
  - 统一处理超时、重试与错误码，映射为 AIResult。
- 可选增强：
  - 增加进度回调与流式输出（SSE/WebSocket）。
  - 增加请求去抖与取消机制，避免重复提交。
- 保持上层不变：
  - 视图层仍调用 runAICommand，无需感知后端差异。

章节来源
- [aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
- [RightPanel.vue:16-20](file://src/components/RightPanel.vue#L16-L20)

### 自定义 AI 指令开发要点
- 指令元数据
  - 明确 type 唯一标识，name 与 description 用于 UI 展示。
- 文本处理
  - 合理裁剪与清洗输入，避免过长文本影响性能与质量。
- 结果格式
  - 严格遵循 AIResult 结构，便于统一渲染与版本管理。
- 错误处理
  - 对异常进行捕获与降级，保证主流程不被中断。

章节来源
- [types.ts:44-54](file://src/types.ts#L44-L54)
- [aiService.ts:12-28](file://src/services/aiService.ts#L12-L28)
- [RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)