# 右侧面板组件 (RightPanel)

<cite>
**本文引用的文件**   
- [src/components/RightPanel.vue](file://src/components/RightPanel.vue)
- [src/services/aiService.ts](file://src/services/aiService.ts)
- [src/services/wechatExporter.ts](file://src/services/wechatExporter.ts)
- [src/stores/articleStore.ts](file://src/stores/articleStore.ts)
- [src/data/themePresets.ts](file://src/data/themePresets.ts)
- [src/types.ts](file://src/types.ts)
- [tests/wechatExporter.test.ts](file://tests/wechatExporter.test.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件与模块](#核心组件与模块)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与兼容性考量](#性能与兼容性考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：使用示例](#附录使用示例)

## 简介
本文件为 RightPanel 右侧面板组件的完整技术文档。该组件提供三大核心能力：
- AI 助手：基于指令系统对当前文章内容进行润色、续写、标题生成、摘要、大纲与排版建议，并支持一键插入正文。
- 微信预览导出：将文章 HTML 清洗、样式内联并进行微信兼容检查，支持一键复制可直接粘贴到公众号后台的富文本。
- 版本管理：创建、查看版本快照，并与 AI 结果联动自动保存关键节点。

组件通过标签页切换组织功能，状态由 Pinia store 统一管理，异步操作（AI 调用、剪贴板写入）均有明确的状态反馈与错误处理。

## 项目结构
右侧面板位于 src/components/RightPanel.vue，其依赖的服务层与状态层如下：
- 服务层
  - aiService.ts：定义 AI 指令集、执行入口与模拟响应构建。
  - wechatExporter.ts：实现 HTML 清洗、样式内联、兼容性检查与剪贴板复制。
- 状态层
  - articleStore.ts：维护文章草稿、主题、版本历史等全局状态。
- 数据与类型
  - themePresets.ts：内置主题预设及 CSS。
  - types.ts：统一类型定义。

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
TH["themePresets.ts"]
TY["types.ts"]
end
RP --> AIS
RP --> WEX
RP --> ST
ST --> TH
ST --> TY
AIS --> TY
WEX --> TY
```

图表来源
- [src/components/RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [src/services/aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [src/services/wechatExporter.ts:1-147](file://src/services/wechatExporter.ts#L1-L147)
- [src/stores/articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [src/data/themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [src/types.ts:1-74](file://src/types.ts#L1-L74)

章节来源
- [src/components/RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [src/services/aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [src/services/wechatExporter.ts:1-147](file://src/services/wechatExporter.ts#L1-L147)
- [src/stores/articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [src/data/themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [src/types.ts:1-74](file://src/types.ts#L1-L74)

## 核心组件与模块
- 右侧面板 RightPanel
  - 标签页：AI 助手、微信预览、版本。
  - 状态：激活标签、是否正在生成、复制状态、最新 AI 结果。
  - 交互：点击指令触发 AI；应用结果插入正文并创建版本；复制富文本到剪贴板。
- AI 服务 aiService
  - 指令列表：包含类型、名称、描述。
  - 执行流程：提取纯文本、截断长度、构建模拟结果、返回结构化结果。
- 微信导出引擎 wechatExporter
  - 清洗：移除危险标签与属性，仅保留白名单标签与属性。
  - 内联：解析主题 CSS，匹配选择器并将样式合并至元素 style。
  - 检查：空内容、过长、图片无地址、链接协议、缺少内联样式等风险项。
  - 复制：优先使用 ClipboardItem 写入 text/html，回退 writeText，失败抛错。
- 文章状态 articleStore
  - 草稿与版本：持久化到 localStorage，维护 activeDraft、activeTheme、activeVersions。
  - 变更：更新内容、标题、主题、创建版本、插入 HTML。

章节来源
- [src/components/RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [src/services/aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [src/services/wechatExporter.ts:1-147](file://src/services/wechatExporter.ts#L1-L147)
- [src/stores/articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)

## 架构总览
右侧面板作为 UI 编排层，协调 AI 服务与导出引擎，并通过 store 读写文章与版本数据。整体遵循“视图-服务-状态”分层，职责清晰、耦合度低。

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
U->>RP : 点击复制
RP->>WEX : copyWechatHtml(html)
WEX-->>RP : 成功或抛出错误
RP-->>U : 显示复制状态
```

图表来源
- [src/components/RightPanel.vue:16-36](file://src/components/RightPanel.vue#L16-L36)
- [src/services/aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)
- [src/services/wechatExporter.ts:66-84](file://src/services/wechatExporter.ts#L66-L84)

## 详细组件分析

### 标签页与状态管理
- 标签页切换
  - 使用 ref 控制 activeTab，模板中 v-if/v-else-if 渲染对应区块。
- 状态集成
  - 从 articleStore 获取 activeDraft 与 activeTheme，用于导出计算。
  - 导出结果为 computed，随主题与内容变化自动重算。
- 异步处理
  - AI 生成期间设置 isGenerating 禁用按钮，避免重复请求。
  - 复制操作捕获异常并反馈 copyStatus。

章节来源
- [src/components/RightPanel.vue:9-14](file://src/components/RightPanel.vue#L9-L14)
- [src/components/RightPanel.vue:16-20](file://src/components/RightPanel.vue#L16-L20)
- [src/components/RightPanel.vue:28-36](file://src/components/RightPanel.vue#L28-L36)

### AI 助手模块
- 指令系统
  - 指令集合来自 aiCommands，包含类型、名称、说明。
  - 点击指令触发 handleAICommand，传入 type 与当前文章 HTML。
- 响应处理机制
  - runAICommand 内部先 stripHtml 提取纯文本，截取前 800 字符，再根据 type 构建 mock 结果，延迟后返回 AIResult。
  - 组件在收到结果后展示，并提供“插入正文”按钮。
- 文本操作接口
  - applyAIResult 将结果包裹为卡片结构，调用 articleStore.insertHtml 追加到正文末尾，并自动创建一次“ai”来源的版本快照。
  - 辅助函数 textToParagraphs 将换行文本转为段落 HTML，escapeHtml 做基础转义。

```mermaid
flowchart TD
Start(["开始"]) --> Click["点击 AI 指令"]
Click --> Run["runAICommand(type, html)"]
Run --> Strip["stripHtml(html) 并截断"]
Strip --> Build["buildMockResult(type, plainText)"]
Build --> Return["返回 AIResult"]
Return --> Show["展示结果"]
Show --> Apply{"是否插入正文?"}
Apply --> |是| Wrap["textToParagraphs + escapeHtml 包装"]
Wrap --> Insert["insertHtml(结果)"]
Insert --> Version["createVersion('ai')"]
Apply --> |否| End(["结束"])
Version --> End
```

图表来源
- [src/components/RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)
- [src/components/RightPanel.vue:38-53](file://src/components/RightPanel.vue#L38-L53)
- [src/services/aiService.ts:12-28](file://src/services/aiService.ts#L12-L28)
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)

章节来源
- [src/components/RightPanel.vue:64-85](file://src/components/RightPanel.vue#L64-L85)
- [src/services/aiService.ts:3-10](file://src/services/aiService.ts#L3-L10)
- [src/services/aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)

### 微信预览导出模块
- 导出流程
  - exportForWechat(contentHtml, theme) 依次执行：sanitizeHtml -> 包裹 wx-article -> inlineThemeStyles -> inspectWechatCompatibility，返回 ExportResult。
- HTML 清洗
  - sanitizeHtml 使用 template 解析 DOM，递归遍历节点：
    - 移除黑名单标签（如 script、style、iframe、object）。
    - 非白名单标签被展开替换为其子节点。
    - 过滤危险属性（on*、javascript:），仅保留允许的属性集合。
- 样式内联
  - inlineThemeStyles 解析主题 CSS 规则，跳过伪类选择器，对匹配元素合并 style 属性。
  - mergeStyle 规范化并拼接样式字符串。
- 兼容性检查
  - inspectWechatCompatibility 检测空内容、超长、图片缺 src、链接非 http(s)、未内联样式等问题，返回问题数组。
- 复制逻辑
  - copyWechatHtml 优先使用 ClipboardItem 写入 text/html 与 text/plain，回退 writeText，不支持时抛错。

```mermaid
flowchart TD
S(["开始"]) --> Clean["sanitizeHtml(contentHtml)"]
Clean --> Wrap["包裹 <section class='wx-article'>"]
Wrap --> Inline["inlineThemeStyles(html, theme.css)"]
Inline --> Inspect["inspectWechatCompatibility(html)"]
Inspect --> Result["返回 {html, issues, generatedAt}"]
Result --> Copy{"用户点击复制?"}
Copy --> |是| Clipboard["copyWechatHtml(html)"]
Clipboard --> Done(["结束"])
Copy --> |否| Done
```

图表来源
- [src/services/wechatExporter.ts:11-21](file://src/services/wechatExporter.ts#L11-L21)
- [src/services/wechatExporter.ts:23-28](file://src/services/wechatExporter.ts#L23-L28)
- [src/services/wechatExporter.ts:86-100](file://src/services/wechatExporter.ts#L86-L100)
- [src/services/wechatExporter.ts:30-64](file://src/services/wechatExporter.ts#L30-L64)
- [src/services/wechatExporter.ts:66-84](file://src/services/wechatExporter.ts#L66-L84)

章节来源
- [src/components/RightPanel.vue:14](file://src/components/RightPanel.vue#L14)
- [src/components/RightPanel.vue:87-106](file://src/components/RightPanel.vue#L87-L106)
- [src/services/wechatExporter.ts:11-21](file://src/services/wechatExporter.ts#L11-L21)
- [src/services/wechatExporter.ts:23-28](file://src/services/wechatExporter.ts#L23-L28)
- [src/services/wechatExporter.ts:86-100](file://src/services/wechatExporter.ts#L86-L100)
- [src/services/wechatExporter.ts:30-64](file://src/services/wechatExporter.ts#L30-L64)
- [src/services/wechatExporter.ts:66-84](file://src/services/wechatExporter.ts#L66-L84)

### 版本管理模块
- 创建版本
  - 手动：编辑区“保存版本”调用 createVersion('manual')。
  - 自动：AI 结果插入正文后，applyAIResult 调用 createVersion('ai')。
- 查看版本
  - 版本列表按时间倒序展示，包含标题、来源、创建时间。
- 切换与对比
  - 当前版本切换由编辑器主体负责（不在 RightPanel 内），RightPanel 仅展示当前文章的版本快照。
  - 对比功能可在未来扩展：读取两个版本的 contentHtml 进行差异展示。

```mermaid
classDiagram
class ArticleStore {
+drafts
+versions
+activeDraft
+activeTheme
+activeVersions
+createVersion(source)
+insertHtml(html)
}
class RightPanel {
+activeTab
+isGenerating
+copyStatus
+latestAIResult
+handleAICommand()
+applyAIResult()
+copyToWechat()
}
class AIService {
+aiCommands
+runAICommand(type, html)
}
class WeChatExporter {
+exportForWechat(html, theme)
+copyWechatHtml(html)
}
RightPanel --> ArticleStore : "读写状态"
RightPanel --> AIService : "调用AI"
RightPanel --> WeChatExporter : "导出/复制"
```

图表来源
- [src/stores/articleStore.ts:53-137](file://src/stores/articleStore.ts#L53-L137)
- [src/components/RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)
- [src/services/aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
- [src/services/wechatExporter.ts:11-21](file://src/services/wechatExporter.ts#L11-L21)

章节来源
- [src/components/RightPanel.vue:108-116](file://src/components/RightPanel.vue#L108-L116)
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)

## 依赖关系分析
- 组件依赖
  - RightPanel 依赖 aiService、wechatExporter、articleStore。
  - articleStore 依赖 themePresets 与 aiService 的 stripHtml。
- 外部依赖
  - 浏览器 API：document.createElement、navigator.clipboard。
  - Pinia：defineStore、ref、computed。
- 潜在循环依赖
  - 当前无循环依赖。aiService 不依赖 store，store 仅调用 aiService 的纯函数 stripHtml。

```mermaid
graph LR
RP["RightPanel.vue"] --> AIS["aiService.ts"]
RP --> WEX["wechatExporter.ts"]
RP --> ST["articleStore.ts"]
ST --> TH["themePresets.ts"]
ST --> TY["types.ts"]
AIS --> TY
WEX --> TY
```

图表来源
- [src/components/RightPanel.vue:1-6](file://src/components/RightPanel.vue#L1-L6)
- [src/stores/articleStore.ts:1-5](file://src/stores/articleStore.ts#L1-L5)
- [src/services/aiService.ts:1](file://src/services/aiService.ts#L1)
- [src/services/wechatExporter.ts:1](file://src/services/wechatExporter.ts#L1)

章节来源
- [src/components/RightPanel.vue:1-6](file://src/components/RightPanel.vue#L1-L6)
- [src/stores/articleStore.ts:1-5](file://src/stores/articleStore.ts#L1-L5)
- [src/services/aiService.ts:1](file://src/services/aiService.ts#L1)
- [src/services/wechatExporter.ts:1](file://src/services/wechatExporter.ts#L1)

## 性能与兼容性考量
- 性能
  - AI 响应采用短延迟模拟，实际接入后端时应考虑流式输出与取消机制。
  - 导出流程在 computed 中执行，频繁切换主题或内容会触发重新计算，可考虑按需缓存或节流。
  - 大文档清洗与样式内联涉及 DOM 遍历，建议在 Web Worker 中执行以避免阻塞主线程。
- 兼容性
  - 剪贴板写入优先使用 ClipboardItem，旧环境回退 writeText，最终失败抛错提示手动复制。
  - 样式内联忽略伪类选择器，确保目标平台可渲染。
  - 安全检查严格限制标签与属性，降低 XSS 风险。

[本节为通用指导，无需源码引用]

## 故障排查指南
- AI 生成无结果
  - 检查当前文章是否为空，若为空则 AI 会使用默认占位文本。
  - 确认 runAICommand 是否正确接收 type 与 contentHtml。
- 复制失败
  - 浏览器不支持剪贴板写入时会抛错，需提示用户手动复制 HTML。
  - 检查是否在安全上下文（HTTPS 或 localhost）下运行。
- 导出样式丢失
  - 确认主题 CSS 是否有效且未被内联过滤。
  - 检查 inspectWechatCompatibility 的警告信息，尤其是“未检测到内联样式”。
- 版本未创建
  - 确认 createVersion 是否被调用，source 参数是否符合预期。
  - 检查 localStorage 是否可用或被清空。

章节来源
- [src/components/RightPanel.vue:28-36](file://src/components/RightPanel.vue#L28-L36)
- [src/services/wechatExporter.ts:66-84](file://src/services/wechatExporter.ts#L66-L84)
- [src/services/wechatExporter.ts:30-64](file://src/services/wechatExporter.ts#L30-L64)
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)

## 结论
RightPanel 以清晰的标签页组织三大能力，借助服务层与状态层解耦业务逻辑，实现了从创作到发布准备的闭环体验。AI 助手提供即时建议与一键插入，微信导出引擎保障内容与样式的安全与兼容，版本管理记录关键节点便于回溯。后续可扩展方向包括：真实 AI 后端接入、流式输出、Web Worker 加速导出、版本对比与合并、更丰富的导出格式。

[本节为总结性内容，无需源码引用]

## 附录：使用示例

- 调用 AI 服务
  - 在 AI 助手标签页点击任意指令，组件将调用 runAICommand 并展示结果。
  - 点击“插入正文”，会将结果包装为卡片段落并插入文章末尾，同时创建“ai”来源的版本。
  - 参考路径：
    - [src/components/RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)
    - [src/services/aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
    - [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
    - [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)

- 执行导出操作
  - 在微信预览标签页点击“复制”，组件调用 copyWechatHtml 尝试写入剪贴板。
  - 若失败，会在界面显示错误消息，用户可手动复制下方文本框中的 HTML。
  - 参考路径：
    - [src/components/RightPanel.vue:28-36](file://src/components/RightPanel.vue#L28-L36)
    - [src/services/wechatExporter.ts:66-84](file://src/services/wechatExporter.ts#L66-L84)

- 管理版本历史
  - 手动创建：在编辑器主体调用 createVersion('manual')。
  - 自动创建：AI 插入正文后自动创建 createVersion('ai')。
  - 查看版本：在版本标签页浏览当前文章的版本列表。
  - 参考路径：
    - [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)
    - [src/components/RightPanel.vue:108-116](file://src/components/RightPanel.vue#L108-L116)

- 与 AIService 和 WeChatExporter 的交互模式
  - 单向调用：组件只调用服务方法，不直接修改服务内部状态。
  - 返回值驱动：AI 返回 AIResult，导出返回 ExportResult，组件据此更新 UI 与状态。
  - 参考路径：
    - [src/services/aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
    - [src/services/wechatExporter.ts:11-21](file://src/services/wechatExporter.ts#L11-L21)

- 测试验证
  - 导出引擎单元测试覆盖危险标签与属性清理、样式内联、空内容风险检测。
  - 参考路径：
    - [tests/wechatExporter.test.ts:1-30](file://tests/wechatExporter.test.ts#L1-L30)