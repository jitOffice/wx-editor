# AI 助手功能模块

<cite>
**本文引用的文件**
- [src/services/aiService.ts](file://src/services/aiService.ts)
- [src/types.ts](file://src/types.ts)
- [src/components/RightPanel.vue](file://src/components/RightPanel.vue)
- [src/stores/articleStore.ts](file://src/stores/articleStore.ts)
- [src/services/wechatExporter.ts](file://src/services/wechatExporter.ts)
- [src/components/EditorShell.vue](file://src/components/EditorShell.vue)
- [README.md](file://README.md)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与可扩展性](#性能与可扩展性)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：扩展指南与示例](#附录扩展指南与示例)

## 简介
本模块为微信公众号编辑器中的“AI 助手”能力，提供指令配置、异步执行、结果缓存与应用到编辑器的完整链路。当前实现包含模拟的 AI 服务（可替换为真实后端），支持润色、续写、标题生成、摘要提取、大纲生成、排版建议等任务类型，并通过状态管理与版本快照机制保障用户体验与可回溯性。

## 项目结构
AI 助手相关代码主要分布在以下位置：
- 类型定义与指令枚举：src/types.ts
- AI 服务与指令清单：src/services/aiService.ts
- 右侧面板交互与状态管理：src/components/RightPanel.vue
- 文章草稿与版本存储：src/stores/articleStore.ts
- 微信导出与兼容性检查（辅助）：src/services/wechatExporter.ts
- 编辑器适配层（承载 HTML 插入与同步）：src/components/EditorShell.vue

```mermaid
graph TB
subgraph "UI 层"
RP["RightPanel.vue<br/>AI 指令按钮/结果展示"]
ES["EditorShell.vue<br/>编辑器容器"]
end
subgraph "业务逻辑"
AP["articleStore.ts<br/>草稿/版本/插入HTML"]
end
subgraph "服务层"
AIS["aiService.ts<br/>aiCommands/runAICommand/stripHtml"]
WX["wechatExporter.ts<br/>导出/兼容检查(辅助)"]
end
subgraph "类型"
T["types.ts<br/>AITaskType/AICommand/AIResult"]
end
RP --> AIS
RP --> AP
RP --> WX
AIS --> T
AP --> T
ES --> AP
```

图表来源
- [src/components/RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [src/stores/articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [src/services/aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [src/services/wechatExporter.ts:1-147](file://src/services/wechatExporter.ts#L1-L147)
- [src/types.ts:1-74](file://src/types.ts#L1-L74)

章节来源
- [README.md:1-59](file://README.md#L1-L59)

## 核心组件
- aiCommands 配置结构：集中声明可用的 AI 指令及其元信息，供 UI 渲染与调用。
- runAICommand 执行流程：将当前编辑器内容转为纯文本并裁剪，交由构建器生成结果，返回统一格式。
- AITaskType 类型定义：限定支持的指令类型集合，确保类型安全。
- handleAICommand 异步处理：在 UI 侧发起请求、维护 isGenerating 状态、缓存 latestAIResult。
- applyAIResult 应用结果：将最新 AI 结果包装为 HTML 段落后插入编辑器，并自动创建版本快照。

章节来源
- [src/services/aiService.ts:3-10](file://src/services/aiService.ts#L3-L10)
- [src/services/aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
- [src/types.ts:42-54](file://src/types.ts#L42-L54)
- [src/components/RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)

## 架构总览
下图展示了从用户点击指令到结果落盘的完整时序。

```mermaid
sequenceDiagram
participant U as "用户"
participant RP as "RightPanel.vue"
participant AIS as "aiService.ts"
participant ST as "articleStore.ts"
participant ES as "EditorShell.vue"
U->>RP : 点击某条 AI 指令
RP->>RP : isGenerating=true
RP->>AIS : runAICommand(type, contentHtml)
AIS-->>RP : AIResult{type,content,createdAt}
RP->>RP : latestAIResult=AIResult; isGenerating=false
U->>RP : 点击“插入正文”
RP->>ST : insertHtml(包装后的HTML)
ST->>ST : createVersion('ai')
ST-->>ES : 触发内容更新
ES->>ES : setHTML(新内容)
```

图表来源
- [src/components/RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)
- [src/services/aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)
- [src/components/EditorShell.vue:35-44](file://src/components/EditorShell.vue#L35-L44)

## 详细组件分析

### 指令系统与类型定义
- AITaskType：限定任务类型为字符串字面量联合，包括 polish、continue、titles、summary、outline、layout。
- AICommand：每条指令包含 type、name、description，用于 UI 渲染与提示。
- AIResult：返回体包含 type、content、createdAt，便于追踪与展示。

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
<<union>>
"polish | continue | titles | summary | outline | layout"
}
AICommand --> AITaskType : "使用"
AIResult --> AITaskType : "使用"
```

图表来源
- [src/types.ts:42-54](file://src/types.ts#L42-L54)

章节来源
- [src/types.ts:42-54](file://src/types.ts#L42-L54)
- [src/services/aiService.ts:3-10](file://src/services/aiService.ts#L3-L10)

### AI 服务与执行流程
- stripHtml：将 HTML 转换为纯文本，去除多余空白，作为 AI 输入上下文。
- runAICommand：接收任务类型与当前编辑器 HTML，先转纯文本并裁剪长度，再调用内部构建器生成结果，最后返回统一结构。
- buildMockResult：根据任务类型返回不同格式的文本建议，便于演示与后续替换为真实服务。

```mermaid
flowchart TD
Start(["进入 runAICommand"]) --> Strip["stripHtml(html) 获取纯文本"]
Strip --> Clip["截取前 N 字符作为上下文"]
Clip --> Build["buildMockResult(type, plainText) 生成内容"]
Build --> Return["返回 AIResult{type,content,createdAt}"]
```

图表来源
- [src/services/aiService.ts:12-28](file://src/services/aiService.ts#L12-L28)
- [src/services/aiService.ts:30-48](file://src/services/aiService.ts#L30-L48)

章节来源
- [src/services/aiService.ts:12-28](file://src/services/aiService.ts#L12-L28)
- [src/services/aiService.ts:30-48](file://src/services/aiService.ts#L30-L48)

### 右侧面板：异步处理与状态管理
- handleAICommand：设置 isGenerating=true，调用 runAICommand 并将结果写入 latestAIResult，完成后恢复 isGenerating=false。
- applyAIResult：若存在最新结果，将其包装为带标题和段落的 HTML 块，调用 store.insertHtml 插入，并创建 source='ai' 的版本快照。
- textToParagraphs/escapeHtml：将换行文本拆分为 <p> 段落并对特殊字符进行转义，避免 XSS 风险。

```mermaid
sequenceDiagram
participant RP as "RightPanel.vue"
participant AIS as "aiService.ts"
participant ST as "articleStore.ts"
RP->>RP : isGenerating=true
RP->>AIS : runAICommand(type, contentHtml)
AIS-->>RP : AIResult
RP->>RP : latestAIResult=AIResult; isGenerating=false
RP->>ST : insertHtml(包装HTML)
ST->>ST : createVersion('ai')
```

图表来源
- [src/components/RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)
- [src/components/RightPanel.vue:38-53](file://src/components/RightPanel.vue#L38-L53)
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)

章节来源
- [src/components/RightPanel.vue:16-26](file://src/components/RightPanel.vue#L16-L26)
- [src/components/RightPanel.vue:38-53](file://src/components/RightPanel.vue#L38-L53)

### 编辑器与版本系统
- EditorShell：负责挂载编辑器适配器、双向同步内容与外部变更，避免循环更新。
- articleStore：维护草稿与版本列表；insertHtml 追加 HTML 并递增版本号；createVersion 记录一次快照，source 可为 manual 或 ai。

```mermaid
flowchart TD
Insert["applyAIResult 调用 insertHtml"] --> Update["updateContent 拼接新HTML"]
Update --> Version["version += 1"]
Update --> Persist["持久化到 localStorage"]
Insert --> CreateVer["createVersion('ai') 记录快照"]
CreateVer --> Persist
```

图表来源
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)
- [src/components/EditorShell.vue:35-44](file://src/components/EditorShell.vue#L35-L44)

章节来源
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)
- [src/components/EditorShell.vue:35-44](file://src/components/EditorShell.vue#L35-L44)

### 各任务类型的处理逻辑与响应格式
- 润色表达：返回优化方向与建议文本，适合直接阅读并在确认后插入。
- 继续写作：基于上文续写一段内容，可直接插入正文。
- 生成标题：返回多条标题候选，通常用于选择后手动插入。
- 生成摘要：提炼核心观点，适合插入到文章开头或元数据区。
- 生成大纲：结构化大纲，可作为章节骨架插入。
- 排版建议：给出段落、卡片、分割线等排版策略，便于参考。

说明：以上均为文本型响应，由 applyAIResult 统一包装为 HTML 段落后插入编辑器。

章节来源
- [src/services/aiService.ts:30-48](file://src/services/aiService.ts#L30-L48)
- [src/components/RightPanel.vue:22-26](file://src/components/RightPanel.vue#L22-L26)

## 依赖关系分析
- RightPanel.vue 依赖 aiService.ts 提供的 aiCommands 与 runAICommand，依赖 articleStore.ts 的 insertHtml 与 createVersion。
- aiService.ts 依赖 types.ts 的类型定义。
- articleStore.ts 依赖 aiService.ts 的 stripHtml 以计算纯文本。
- EditorShell.vue 通过 articleStore 的响应式更新驱动编辑器内容同步。

```mermaid
graph LR
RP["RightPanel.vue"] --> AIS["aiService.ts"]
RP --> ST["articleStore.ts"]
AIS --> T["types.ts"]
ST --> T
ES["EditorShell.vue"] --> ST
```

图表来源
- [src/components/RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [src/services/aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [src/stores/articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [src/components/EditorShell.vue:1-71](file://src/components/EditorShell.vue#L1-L71)
- [src/types.ts:1-74](file://src/types.ts#L1-L74)

章节来源
- [src/components/RightPanel.vue:1-118](file://src/components/RightPanel.vue#L1-L118)
- [src/services/aiService.ts:1-49](file://src/services/aiService.ts#L1-L49)
- [src/stores/articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [src/components/EditorShell.vue:1-71](file://src/components/EditorShell.vue#L1-L71)
- [src/types.ts:1-74](file://src/types.ts#L1-L74)

## 性能与可扩展性
- 文本裁剪：runAICommand 对纯文本进行长度裁剪，降低传输与处理成本，提升响应速度。
- 防抖与节流：当前未实现并发保护之外的节流，isGenerating 仅防止重复点击，建议在高频场景增加队列或取消机制。
- 结果缓存：latestAIResult 仅在组件内缓存，刷新页面会丢失，如需跨会话保留可在 store 中持久化。
- 可扩展点：
  - 新增任务类型：在 types.ts 的 AITaskType 中添加字面量，在 aiService.ts 的 aiCommands 与 buildMockResult 中补充对应分支。
  - 接入真实 AI 服务：替换 runAICommand 的实现，保持返回结构与类型一致即可无缝集成。
  - 自定义插入策略：在 applyAIResult 中按任务类型差异化包装 HTML，例如标题类直接插入 h2/h3，摘要类插入特定区块。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 复制失败：copyWechatHtml 在不支持剪贴板 API 时会抛出错误，UI 会显示错误消息。请确认浏览器权限与环境。
- 无结果插入：applyAIResult 在无 latestAIResult 时直接返回，需先执行一次 AI 指令。
- 编辑器不同步：EditorShell 通过 isApplyingExternalChange 标志避免循环更新，如出现异常，检查是否误设该标志。
- 版本缺失：createVersion 会在插入 AI 结果后自动创建，若未生效，检查 store 的 persist 与 localStorage 可用性。

章节来源
- [src/services/wechatExporter.ts:66-84](file://src/services/wechatExporter.ts#L66-L84)
- [src/components/RightPanel.vue:22-26](file://src/components/RightPanel.vue#L22-L26)
- [src/components/EditorShell.vue:15-18](file://src/components/EditorShell.vue#L15-L18)
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)

## 结论
AI 助手模块以清晰的类型约束与分层设计实现了从指令配置、异步执行、结果缓存到应用插入的完整闭环。当前采用模拟服务便于快速验证，同时保留了替换为真实服务的接口一致性。结合版本快照与编辑器适配层，保证了用户体验与可回溯性。

[本节为总结，不直接分析具体文件]

## 附录：扩展指南与示例

### 如何扩展新的 AI 指令
- 在类型定义中新增任务字面量。
- 在指令清单中注册新指令的 name 与 description。
- 在执行构建器中为新类型添加分支逻辑，返回合适的文本内容。
- 在 UI 中无需额外改动，按钮会自动渲染并可被调用。

章节来源
- [src/types.ts:42-42](file://src/types.ts#L42-L42)
- [src/services/aiService.ts:3-10](file://src/services/aiService.ts#L3-L10)
- [src/services/aiService.ts:30-48](file://src/services/aiService.ts#L30-L48)

### 自定义 AI 响应处理
- 在 applyAIResult 中根据 latestAIResult.type 判断，对不同任务类型生成不同的 HTML 结构（例如标题用 h2，摘要用 blockquote）。
- 可引入更丰富的样式块或卡片模板，提升可读性与公众号兼容性。

章节来源
- [src/components/RightPanel.vue:22-26](file://src/components/RightPanel.vue#L22-L26)

### 集成真实 AI 服务
- 替换 runAICommand 的实现，将本地构建逻辑改为网络请求，保持返回结构不变。
- 可增加超时、重试、取消与进度反馈，提升健壮性。
- 如需携带更多上下文（如主题、语言、风格），可在参数中扩展。

章节来源
- [src/services/aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)

### 与 AIService 的交互模式与错误处理
- 交互模式：UI 调用 runAICommand 并等待 Promise 完成，期间通过 isGenerating 控制按钮禁用与加载态。
- 错误处理：当前 runAICommand 未显式抛错，建议在真实服务中捕获网络错误并向上抛出，UI 层可据此提示用户。

章节来源
- [src/components/RightPanel.vue:16-20](file://src/components/RightPanel.vue#L16-L20)
- [src/services/aiService.ts:18-28](file://src/services/aiService.ts#L18-L28)