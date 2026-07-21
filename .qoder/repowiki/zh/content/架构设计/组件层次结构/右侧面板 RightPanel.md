# 右侧面板 RightPanel

<cite>
**本文引用的文件**   
- [RightPanel.vue](file://src/components/RightPanel.vue)
- [aiService.ts](file://src/services/aiService.ts)
- [wechatExporter.ts](file://src/services/wechatExporter.ts)
- [articleStore.ts](file://src/stores/articleStore.ts)
- [types.ts](file://src/types.ts)
- [themePresets.ts](file://src/data/themePresets.ts)
- [wechatExporter.test.ts](file://tests/wechatExporter.test.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件与功能区域](#核心组件与功能区域)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：API 与数据模型](#附录api-与数据模型)

## 简介
本技术文档围绕右侧面板组件 RightPanel，系统性梳理其三大功能区域：AI 助手、微信预览与版本历史。重点说明 AI 指令执行流程、与 aiService.ts 的交互模式；解析 wechatExporter.ts 在 HTML 清洗、样式内联与剪贴板写入方面的集成方式；并阐述版本快照的创建、展示与恢复机制。同时给出标签页切换逻辑、状态同步策略、错误处理与用户反馈设计要点。

## 项目结构
右侧面板位于 src/components/RightPanel.vue，通过 Pinia store 管理文章与版本数据，借助 services 层完成 AI 生成与微信导出能力，类型定义集中于 types.ts，主题预设位于 data/themePresets.ts。

```mermaid
graph TB
subgraph "UI"
RP["RightPanel.vue"]
end
subgraph "服务层"
AIS["aiService.ts"]
WEX["wechatExporter.ts"]
end
subgraph "状态层"
ST["articleStore.ts"]
end
subgraph "数据与类型"
TP["themePresets.ts"]
TY["types.ts"]
end
RP --> AIS
RP --> WEX
RP --> ST
ST --> TP
RP -.-> TY
AIS -.-> TY
WEX -.-> TY
```

图表来源
- [RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [wechatExporter.ts:1-147](file://src/services/wechatExporter.ts#L1-L147)
- [articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [types.ts:1-74](file://src/types.ts#L1-L74)

章节来源
- [RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [wechatExporter.ts:1-147](file://src/services/wechatExporter.ts#L1-L147)
- [articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [types.ts:1-74](file://src/types.ts#L1-L74)

## 核心组件与功能区域
- AI 助手：提供多条 AI 指令（润色表达、继续写作、生成标题、生成摘要、生成大纲、排版建议），点击后调用 runAICommand 获取结果，支持一键插入正文并自动创建版本快照。
- 微信预览：基于当前草稿内容与主题，生成兼容微信的 HTML，进行兼容性检查，支持一键复制 HTML 到剪贴板，并提供问题列表与原始 HTML 查看。
- 版本历史：展示当前文章的版本快照列表，包含来源与时间信息，支持后续恢复操作（见“详细组件分析”）。

章节来源
- [RightPanel.vue:56-116](file://src/components/RightPanel.vue#L56-L116)

## 架构总览
右侧面板作为 UI 编排层，组合三个子功能区域，并通过 Pinia 与 services 协作完成业务闭环。

```mermaid
sequenceDiagram
participant U as "用户"
participant RP as "RightPanel.vue"
participant AIS as "aiService.ts"
participant ST as "articleStore.ts"
participant WEX as "wechatExporter.ts"
U->>RP : 点击 AI 指令
RP->>AIS : runAICommand(type, contentHtml)
AIS-->>RP : AIResult
RP->>ST : insertHtml(包装后的HTML)
RP->>ST : createVersion("ai")
U->>RP : 切换到微信预览
RP->>WEX : exportForWechat(contentHtml, theme)
WEX-->>RP : ExportResult(html, issues)
U->>RP : 点击复制
RP->>WEX : copyWechatHtml(html)
WEX-->>RP : 成功/异常
```

图表来源
- [RightPanel.vue:16-36](file://src/components/RightPanel.vue#L16-L36)
- [aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
- [wechatExporter.ts:11-21](file://src/services/wechatExporter.ts#L11-L21)
- [wechatExporter.ts:66-84](file://src/services/wechatExporter.ts#L66-L84)
- [articleStore.ts:104-119](file://src/stores/articleStore.ts#L104-L119)

## 详细组件分析

### 标签页切换与状态同步
- 使用响应式变量 activeTab 控制显示区域，绑定到按钮 class 以高亮当前标签。
- 各区域通过 v-if/v-else-if 条件渲染，避免不必要的 DOM 开销。
- 状态与全局 store 保持同步：
  - 预览区通过 computed 实时计算导出结果，随内容或主题变化自动更新。
  - 版本区直接读取 store 中的 activeVersions 列表。

章节来源
- [RightPanel.vue:9-14](file://src/components/RightPanel.vue#L9-L14)
- [RightPanel.vue:58-62](file://src/components/RightPanel.vue#L58-L62)
- [RightPanel.vue:87-106](file://src/components/RightPanel.vue#L87-L106)
- [RightPanel.vue:108-115](file://src/components/RightPanel.vue#L108-L115)
- [articleStore.ts:59-61](file://src/stores/articleStore.ts#L59-L61)

### AI 助手模块
- 指令清单由 aiCommands 暴露，模板中动态渲染为可点击项。
- 点击触发 handleAICommand：
  - 设置 isGenerating 防止重复提交。
  - 调用 runAICommand 传入当前文章 HTML，返回 AIResult。
  - 将最新结果缓存于 latestAIResult。
- 应用结果 applyAIResult：
  - 将文本按行转换为段落并包裹在卡片结构中，插入到编辑器末尾。
  - 自动创建类型为 ai 的版本快照。

```mermaid
flowchart TD
Start(["点击 AI 指令"]) --> Gen["isGenerating=true<br/>runAICommand(type, html)"]
Gen --> Result{"返回 AIResult?"}
Result --> |是| Show["缓存 latestAIResult<br/>isGenerating=false"]
Result --> |否| End(["结束"])
Show --> Apply["applyAIResult()<br/>insertHtml + createVersion('ai')"]
Apply --> End
```

图表来源
- [RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)
- [aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
- [aiService.ts:12-16](file://src/services/aiService.ts#L12-L16)
- [aiService.ts:30-48](file://src/services/aiService.ts#L30-L48)
- [articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)

章节来源
- [RightPanel.vue:64-85](file://src/components/RightPanel.vue#L64-L85)
- [aiService.ts:3-10](file://src/services/aiService.ts#L3-L10)
- [aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
- [aiService.ts:30-48](file://src/services/aiService.ts#L30-L48)
- [articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)

### 微信预览与导出引擎
- 导出入口 exportForWechat：
  - 对输入 HTML 进行安全清洗 sanitizeHtml。
  - 用外层 section.wx-article 包裹。
  - 根据主题 CSS 将样式内联 inlineThemeStyles。
  - 运行兼容性检查 inspectWechatCompatibility，汇总问题列表。
- 兼容性检查 inspectWechatCompatibility：
  - 检测空正文、过长文章、图片缺少地址、链接协议非 http(s)、未检测到内联样式等风险点。
- 复制剪贴板 copyWechatHtml：
  - 优先尝试 ClipboardItem 写入 text/html 与 text/plain。
  - 回退到 writeText 纯文本。
  - 不支持时抛出错误提示手动复制。
- 样式内联 inlineThemeStyles：
  - 解析简单 CSS 规则，跳过伪类选择器。
  - 遍历匹配节点，合并 style 属性。

```mermaid
sequenceDiagram
participant RP as "RightPanel.vue"
participant WEX as "wechatExporter.ts"
participant CL as "Clipboard API"
RP->>WEX : exportForWecontent(contentHtml, theme)
WEX->>WEX : sanitizeHtml()
WEX->>WEX : inlineThemeStyles()
WEX->>WEX : inspectWechatCompatibility()
WEX-->>RP : {html, issues}
RP->>CL : clipboard.write([ClipboardItem])
alt 支持
CL-->>RP : 成功
else 不支持
CL-->>RP : 抛错
end
```

图表来源
- [wechatExporter.ts:11-21](file://src/services/wechatExporter.ts#L11-L21)
- [wechatExporter.ts:23-28](file://src/services/wechatExporter.ts#L23-L28)
- [wechatExporter.ts:86-100](file://src/services/wechatExporter.ts#L86-L100)
- [wechatExporter.ts:30-64](file://src/services/wechatExporter.ts#L30-L64)
- [wechatExporter.ts:66-84](file://src/services/wechatExporter.ts#L66-L84)
- [RightPanel.vue:28-36](file://src/components/RightPanel.vue#L28-L36)

章节来源
- [wechatExporter.ts:1-147](file://src/services/wechatExporter.ts#L1-147)
- [RightPanel.vue:87-106](file://src/components/RightPanel.vue#L87-L106)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)

### 版本管理系统
- 版本快照：
  - 通过 createVersion 记录 articleId、title、contentHtml、createdAt、source。
  - 持久化至 localStorage，限制保留最近 30 条。
- 展示：
  - 通过 activeVersions 过滤出当前文章的版本列表，展示标题、来源与时间。
- 恢复：
  - 可在后续扩展中通过读取对应版本的 contentHtml 并调用 updateContent 实现恢复。

```mermaid
classDiagram
class ArticleVersion {
+string id
+string articleId
+string title
+string contentHtml
+string createdAt
+string source
}
class ArticleStore {
+createVersion(source)
+activeVersions
+persist()
}
ArticleStore --> ArticleVersion : "创建/维护"
```

图表来源
- [types.ts:15-22](file://src/types.ts#L15-L22)
- [articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)
- [articleStore.ts:63-67](file://src/stores/articleStore.ts#L63-L67)
- [articleStore.ts:59-61](file://src/stores/articleStore.ts#L59-L61)

章节来源
- [articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)
- [articleStore.ts:63-67](file://src/stores/articleStore.ts#L63-L67)
- [RightPanel.vue:108-115](file://src/components/RightPanel.vue#L108-L115)
- [types.ts:15-22](file://src/types.ts#L15-L22)

### 错误处理与用户反馈
- AI 生成：
  - 使用 isGenerating 禁用按钮，避免并发请求。
  - 结果展示区提供“插入正文”操作，便于用户二次确认。
- 复制失败：
  - 捕获异常并更新 copyStatus 向用户反馈具体原因，必要时引导手动复制。
- 导出问题：
  - 通过 issues 列表分级提示（info/warning/error），帮助用户定位风险。

章节来源
- [RightPanel.vue:16-20](file://src/components/RightPanel.vue#L16-L20)
- [RightPanel.vue:28-36](file://src/components/RightPanel.vue#L28-L36)
- [RightPanel.vue:94-99](file://src/components/RightPanel.vue#L94-L99)
- [wechatExporter.ts:66-84](file://src/services/wechatExporter.ts#L66-L84)
- [wechatExporter.ts:30-64](file://src/services/wechatExporter.ts#L30-L64)

## 依赖关系分析
- 组件依赖：
  - RightPanel.vue 依赖 aiService.ts、wechatExporter.ts、articleStore.ts 与 types.ts。
- 服务依赖：
  - aiService.ts 依赖 types.ts 中的 AI 相关类型。
  - wechatExporter.ts 依赖 types.ts 中的导出相关类型。
- 状态依赖：
  - articleStore.ts 依赖 themePresets.ts 获取主题 CSS，依赖 aiService.ts 的 stripHtml 用于同步纯文本。

```mermaid
graph LR
RP["RightPanel.vue"] --> AIS["aiService.ts"]
RP --> WEX["wechatExporter.ts"]
RP --> ST["articleStore.ts"]
ST --> TP["themePresets.ts"]
AIS --> TY["types.ts"]
WEX --> TY
ST --> TY
```

图表来源
- [RightPanel.vue:1-7](file://src/components/RightPanel.vue#L1-L7)
- [aiService.ts:1](file://src/services/aiService.ts#L1)
- [wechatExporter.ts:1](file://src/services/wechatExporter.ts#L1)
- [articleStore.ts:3-5](file://src/stores/articleStore.ts#L3-L5)
- [themePresets.ts:1](file://src/data/themePresets.ts#L1)
- [types.ts:1-74](file://src/types.ts#L1-L74)

章节来源
- [RightPanel.vue:1-7](file://src/components/RightPanel.vue#L1-L7)
- [aiService.ts:1](file://src/services/aiService.ts#L1)
- [wechatExporter.ts:1](file://src/services/wechatExporter.ts#L1)
- [articleStore.ts:3-5](file://src/stores/articleStore.ts#L3-L5)
- [themePresets.ts:1](file://src/data/themePresets.ts#L1)
- [types.ts:1-74](file://src/types.ts#L1-L74)

## 性能考量
- 计算优化：
  - 预览区使用 computed 缓存导出结果，仅在依赖变化时重新计算，减少重复处理。
- 渲染优化：
  - 使用 v-if 条件渲染，避免未激活区域的 DOM 构建。
- 导出处理：
  - 样式内联与兼容性检查在浏览器端执行，注意大文档时的 DOM 遍历成本；可考虑分片或 Web Worker 优化。
- 存储限制：
  - 版本快照仅保留最近 30 条，避免 localStorage 过大影响读写性能。

[本节为通用性能建议，不直接分析具体代码]

## 故障排查指南
- 复制失败：
  - 现象：copyStatus 显示错误或提示手动复制。
  - 排查：确认浏览器是否支持 Clipboard API；若不支持，改用手动复制。
- 导出无内联样式：
  - 现象：issues 提示未检测到内联样式。
  - 排查：确认主题 CSS 是否有效且未被过滤；检查 inlineThemeStyles 是否正确匹配选择器。
- 图片/链接风险：
  - 现象：issues 报告图片缺少地址或链接协议非 http(s)。
  - 排查：在编辑器中补充图片地址与标准链接协议。
- AI 结果未插入：
  - 现象：点击“插入正文”无效。
  - 排查：确认 latestAIResult 存在；检查 insertHtml 与 createVersion 调用顺序。

章节来源
- [RightPanel.vue:28-36](file://src/components/RightPanel.vue#L28-L36)
- [wechatExporter.ts:30-64](file://src/services/wechatExporter.ts#L30-L64)
- [wechatExporter.ts:86-100](file://src/services/wechatExporter.ts#L86-L100)
- [RightPanel.vue:22-26](file://src/components/RightPanel.vue#L22-L26)

## 结论
RightPanel 通过清晰的职责划分与模块化服务，实现了 AI 辅助创作、微信兼容预览与版本管理的完整工作流。其状态同步与错误处理机制保证了良好的用户体验。后续可扩展版本恢复、更丰富的 AI 指令与更完善的兼容性规则，进一步提升公众号内容生产效率。

[本节为总结性内容，不直接分析具体代码]

## 附录：API 与数据模型
- AI 指令与结果
  - AICommand：type、name、description
  - AITaskType：polish | continue | titles | summary | outline | layout
  - AIResult：type、content、createdAt
- 导出相关
  - ExportCheckIssue：level、message
  - ExportResult：html、issues、generatedAt
- 文章与版本
  - ArticleDraft：id、title、summary、contentHtml、plainText、themeId、status、updatedAt、version
  - ArticleVersion：id、articleId、title、contentHtml、createdAt、source
- 主题预设
  - ThemePreset：id、name、description、primaryColor、textColor、backgroundColor、css

章节来源
- [types.ts:1-74](file://src/types.ts#L1-L74)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)