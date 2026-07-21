# 侧边栏组件 (SidebarPanel)

<cite>
**本文引用的文件**
- [src/components/SidebarPanel.vue](file://src/components/SidebarPanel.vue)
- [src/stores/articleStore.ts](file://src/stores/articleStore.ts)
- [src/data/themePresets.ts](file://src/data/themePresets.ts)
- [src/data/blockTemplates.ts](file://src/data/blockTemplates.ts)
- [src/types.ts](file://src/types.ts)
- [README.md](file://README.md)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与体验优化建议](#性能与体验优化建议)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：使用示例与扩展指南](#附录使用示例与扩展指南)

## 简介
本文件围绕 SidebarPanel 侧边栏组件，系统化说明其三大能力：草稿管理、主题切换系统与模板库集成。文档从数据流、状态同步、本地持久化、样式覆盖机制到用户交互设计进行全面解析，并提供可操作的扩展方法，帮助读者快速上手并二次开发。

## 项目结构
本项目采用按功能域组织的方式，侧边栏相关代码主要分布在以下位置：
- 组件层：src/components/SidebarPanel.vue
- 状态层：src/stores/articleStore.ts（Pinia）
- 数据源：src/data/themePresets.ts、src/data/blockTemplates.ts
- 类型定义：src/types.ts
- 项目概览与运行说明：README.md

```mermaid
graph TB
subgraph "组件"
SP["SidebarPanel.vue"]
end
subgraph "状态"
AS["articleStore.ts"]
end
subgraph "数据源"
TP["themePresets.ts"]
BT["blockTemplates.ts"]
end
subgraph "类型"
T["types.ts"]
end
SP --> AS
SP --> TP
SP --> BT
AS --> TP
AS --> T
SP --> T
```

图表来源
- [src/components/SidebarPanel.vue:1-62](file://src/components/SidebarPanel.vue#L1-L62)
- [src/stores/articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [src/data/themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [src/data/blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)
- [src/types.ts:1-74](file://src/types.ts#L1-L74)

章节来源
- [README.md:1-59](file://README.md#L1-L59)

## 核心组件
SidebarPanel 是左侧面板，提供三个区域：
- 草稿区：新建、选择、高亮当前草稿
- 主题区：展示预设主题列表，点击切换当前草稿的主题
- 样式块区：展示模板库中的 HTML 片段，点击插入到编辑器内容末尾

该组件通过 Pinia store 驱动 UI 渲染与状态变更，所有数据读写均经过 store 的持久化逻辑。

章节来源
- [src/components/SidebarPanel.vue:1-62](file://src/components/SidebarPanel.vue#L1-L62)

## 架构总览
侧边栏与状态、数据源的交互如下：

```mermaid
sequenceDiagram
participant U as "用户"
participant SP as "SidebarPanel.vue"
participant AS as "articleStore.ts"
participant LS as "localStorage"
participant TP as "themePresets.ts"
participant BT as "blockTemplates.ts"
U->>SP : 点击“新建”
SP->>AS : createDraft()
AS->>LS : 写入草稿列表
AS-->>SP : drafts/activeDraftId 更新
U->>SP : 点击某草稿项
SP->>AS : selectDraft(id)
AS-->>SP : activeDraft 计算属性变化
U->>SP : 点击主题项
SP->>AS : updateTheme(themeId)
AS->>TP : getThemeById(themeId)
AS->>LS : 保存主题ID
AS-->>SP : activeTheme 计算属性变化
U->>SP : 点击样式块
SP->>AS : insertHtml(html)
AS->>LS : 更新 contentHtml/plainText/version/updatedAt
AS-->>SP : activeDraft 变化
```

图表来源
- [src/components/SidebarPanel.vue:10-59](file://src/components/SidebarPanel.vue#L10-L59)
- [src/stores/articleStore.ts:53-138](file://src/stores/articleStore.ts#L53-L138)
- [src/data/themePresets.ts:56-59](file://src/data/themePresets.ts#L56-L59)

## 详细组件分析

### 草稿管理
- 创建草稿
  - 触发：点击“新建”按钮
  - 行为：生成默认标题与内容，设置初始主题，追加至草稿列表头部，并设为当前激活草稿
  - 持久化：写入 localStorage 的草稿键值
- 切换草稿
  - 触发：点击任意草稿项
  - 行为：更新 activeDraftId，从而改变 activeDraft 计算属性
  - 持久化：仅切换不写盘
- 删除草稿
  - 现状：组件未暴露删除入口
  - 建议：在草稿项增加删除按钮，调用 store 新增 deleteDraft(draftId) 并从列表移除后持久化
- 自动保存与版本快照
  - 内容或标题变更时，store 会更新时间戳、版本号并持久化
  - 版本快照独立存储，限制最近若干条，避免无限增长

```mermaid
flowchart TD
Start(["进入侧边栏"]) --> Load["读取本地草稿列表"]
Load --> HasDrafts{"是否存在草稿?"}
HasDrafts --> |否| InitDefault["初始化默认草稿"]
HasDrafts --> |是| RenderList["渲染草稿列表"]
InitDefault --> RenderList
RenderList --> ClickNew{"点击新建?"}
ClickNew --> |是| Create["创建新草稿并置为活跃"]
ClickNew --> |否| ClickItem{"点击某草稿?"}
ClickItem --> |是| Select["切换 activeDraftId"]
ClickItem --> |否| End(["等待交互"])
Create --> Persist["持久化到 localStorage"]
Select --> End
Persist --> End
```

图表来源
- [src/stores/articleStore.ts:33-42](file://src/stores/articleStore.ts#L33-L42)
- [src/stores/articleStore.ts:90-102](file://src/stores/articleStore.ts#L90-L102)
- [src/stores/articleStore.ts:63-67](file://src/stores/articleStore.ts#L63-L67)

章节来源
- [src/components/SidebarPanel.vue:11-27](file://src/components/SidebarPanel.vue#L11-L27)
- [src/stores/articleStore.ts:53-102](file://src/stores/articleStore.ts#L53-L102)

### 主题切换系统
- 预设加载
  - 主题数据来自 themePresets.ts，包含 id、名称、描述、主色、文本色、背景色及 CSS 字符串
  - 提供 getThemeById 工具函数用于根据 ID 获取主题，若不存在则回退到首个主题
- 动态应用
  - 组件将当前草稿的 themeId 与主题列表进行对比，高亮选中项
  - 点击主题项调用 updateTheme(themeId)，store 更新 activeDraft.themeId 并持久化
  - activeTheme 计算属性基于当前草稿的 themeId 返回对应主题对象
- 样式覆盖实现
  - 主题对象内嵌 css 字段，通常由上层渲染器注入 <style> 标签以覆盖默认样式
  - 组件本身只负责选择与传递主题 ID，具体样式生效由编辑器壳层或预览容器处理

```mermaid
classDiagram
class ThemePreset {
+string id
+string name
+string description
+string primaryColor
+string textColor
+string backgroundColor
+string css
}
class ArticleDraft {
+string id
+string title
+string summary
+string contentHtml
+string plainText
+string themeId
+string status
+string updatedAt
+number version
}
class ArticleStore {
+ref drafts
+ref activeDraftId
+computed activeDraft
+computed activeTheme
+updateTheme(themeId)
+persist()
}
ArticleStore --> ThemePreset : "getThemeById()"
ArticleDraft --> ThemePreset : "通过 themeId 引用"
```

图表来源
- [src/types.ts:24-32](file://src/types.ts#L24-L32)
- [src/types.ts:3-13](file://src/types.ts#L3-L13)
- [src/stores/articleStore.ts:53-67](file://src/stores/articleStore.ts#L53-L67)
- [src/data/themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)

章节来源
- [src/components/SidebarPanel.vue:29-45](file://src/components/SidebarPanel.vue#L29-L45)
- [src/stores/articleStore.ts:84-88](file://src/stores/articleStore.ts#L84-L88)
- [src/data/themePresets.ts:56-59](file://src/data/themePresets.ts#L56-L59)

### 模板库集成（样式块）
- 分类管理
  - blockTemplates.ts 中每个模板包含 category 字段，可用于前端分组展示（当前组件未做分组，但数据结构已支持）
- 快速插入
  - 点击模板项调用 insertHtml(block.html)，store 将 HTML 拼接至当前草稿 contentHtml 末尾，并更新 plainText、version、updatedAt 后持久化
- 内容替换
  - 当前实现为追加；如需替换，可在 store 中新增 replaceHtmlAtSelection 等方法，结合编辑器适配器 API 实现精准定位替换

```mermaid
sequenceDiagram
participant U as "用户"
participant SP as "SidebarPanel.vue"
participant AS as "articleStore.ts"
participant LS as "localStorage"
U->>SP : 点击样式块
SP->>AS : insertHtml(html)
AS->>AS : 拼接 contentHtml<br/>更新 plainText/version/updatedAt
AS->>LS : 持久化
AS-->>SP : activeDraft 变化，视图刷新
```

图表来源
- [src/components/SidebarPanel.vue:47-59](file://src/components/SidebarPanel.vue#L47-L59)
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [src/stores/articleStore.ts:69-76](file://src/stores/articleStore.ts#L69-L76)

章节来源
- [src/data/blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)
- [src/components/SidebarPanel.vue:47-59](file://src/components/SidebarPanel.vue#L47-L59)
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)

### 用户交互设计与状态同步
- 交互设计
  - 草稿区：列表项显示标题与更新时间，当前激活项高亮
  - 主题区：每项显示主色圆点、名称与描述，当前激活项高亮
  - 样式块区：每项显示名称与描述，点击即插入
- 状态同步
  - 所有变更通过 Pinia store 的响应式 ref/computed 驱动视图
  - 关键操作（创建、切换主题、插入内容、更新标题）均触发持久化，确保刷新页面后状态一致

章节来源
- [src/components/SidebarPanel.vue:10-59](file://src/components/SidebarPanel.vue#L10-L59)
- [src/stores/articleStore.ts:53-88](file://src/stores/articleStore.ts#L53-L88)

### 数据绑定模式
- 单向数据流：组件通过事件调用 store 方法，store 修改响应式状态，组件自动重渲染
- 计算属性：activeDraft、activeTheme、activeVersions 基于基础状态派生，减少重复计算
- 持久化策略：统一在 persist 中写入 localStorage，并对版本列表做长度限制，防止存储膨胀

章节来源
- [src/stores/articleStore.ts:53-67](file://src/stores/articleStore.ts#L53-L67)

## 依赖关系分析
- 组件依赖
  - SidebarPanel.vue 依赖 articleStore、themePresets、blockTemplates
- Store 依赖
  - articleStore 依赖 themePresets（获取主题）、aiService（HTML 清洗），以及 types 定义
- 外部存储
  - localStorage 作为草稿与版本的持久化介质

```mermaid
graph LR
SP["SidebarPanel.vue"] --> AS["articleStore.ts"]
SP --> TP["themePresets.ts"]
SP --> BT["blockTemplates.ts"]
AS --> TP
AS --> T["types.ts"]
AS --> LS["localStorage"]
```

图表来源
- [src/components/SidebarPanel.vue:1-6](file://src/components/SidebarPanel.vue#L1-L6)
- [src/stores/articleStore.ts:1-6](file://src/stores/articleStore.ts#L1-L6)

章节来源
- [src/components/SidebarPanel.vue:1-6](file://src/components/SidebarPanel.vue#L1-L6)
- [src/stores/articleStore.ts:1-6](file://src/stores/articleStore.ts#L1-L6)

## 性能与体验优化建议
- 列表渲染优化
  - 当草稿数量较大时，考虑虚拟滚动或分页加载，减少 DOM 节点数量
- 主题切换体验
  - 在切换主题前预加载对应 CSS，避免首次应用时的闪烁
- 版本快照控制
  - 保持对版本数组的长度上限（当前已限制最近若干条），避免 localStorage 超限
- 插入模板优化
  - 对于复杂模板，可考虑增量插入或合并相邻节点，减少不必要的重排

[本节为通用建议，不涉及具体文件分析]

## 故障排查指南
- 草稿无法保存
  - 检查浏览器是否禁用 localStorage，或存储空间已满
  - 确认 persist 方法被正确调用（如 createDraft、updateContent、updateTheme 等）
- 主题未生效
  - 确认 activeTheme 计算属性是否正确返回主题对象
  - 检查上层渲染器是否正确注入主题 CSS
- 模板插入无效
  - 确认 insertHtml 是否被调用，且 contentHtml 是否更新
  - 检查编辑器适配器是否监听 contentHtml 变化并同步到可视化编辑器

章节来源
- [src/stores/articleStore.ts:63-76](file://src/stores/articleStore.ts#L63-L76)
- [src/stores/articleStore.ts:84-88](file://src/stores/articleStore.ts#L84-L88)
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)

## 结论
SidebarPanel 通过简洁的三区域布局，将草稿管理、主题切换与模板库集成整合到统一的侧边栏界面。借助 Pinia 的状态管理与 localStorage 的持久化，实现了跨会话的数据一致性。主题与模板均以数据驱动，便于扩展与维护。建议在现有基础上补充删除草稿、模板分类展示与更灵活的插入/替换能力，以提升创作效率。

[本节为总结性内容，不涉及具体文件分析]

## 附录：使用示例与扩展指南

### 添加新主题
- 步骤
  - 在 themePresets.ts 中添加新的主题对象，包含 id、name、description、primaryColor、textColor、backgroundColor、css
  - 在 SidebarPanel 中无需改动，主题会自动出现在列表中
- 注意事项
  - css 字段应覆盖目标容器的样式类，确保在预览/导出环境中生效
  - 保持 id 唯一，避免冲突

章节来源
- [src/data/themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [src/components/SidebarPanel.vue:29-45](file://src/components/SidebarPanel.vue#L29-L45)

### 创建自定义模板
- 步骤
  - 在 blockTemplates.ts 中新增模板对象，包含 id、name、category、description、html
  - 如需分类展示，可在组件中按 category 分组渲染
- 注意事项
  - html 片段需兼容微信环境，避免不支持的标签或属性
  - 建议为常用模板提供清晰的描述，提升可用性

章节来源
- [src/data/blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)
- [src/components/SidebarPanel.vue:47-59](file://src/components/SidebarPanel.vue#L47-L59)

### 扩展草稿管理功能
- 删除草稿
  - 在 SidebarPanel 的草稿项增加删除按钮
  - 在 articleStore 中新增 deleteDraft(draftId) 方法，从 drafts 中移除并持久化
- 批量操作
  - 可增加全选、批量删除、排序等功能，注意在大量数据下优化渲染
- 恢复版本
  - 基于 versions 列表提供恢复能力，将指定版本的 contentHtml 回填到当前草稿

章节来源
- [src/stores/articleStore.ts:104-115](file://src/stores/articleStore.ts#L104-L115)
- [src/stores/articleStore.ts:63-67](file://src/stores/articleStore.ts#L63-L67)

### 与数据源的集成方式
- themePresets
  - 组件直接遍历 themePresets 渲染主题列表
  - store 通过 getThemeById 获取当前主题对象，供上层渲染器注入样式
- blockTemplates
  - 组件直接遍历 blockTemplates 渲染模板列表
  - 点击后调用 store.insertHtml 将模板 HTML 插入到当前草稿内容末尾

章节来源
- [src/components/SidebarPanel.vue:31-44](file://src/components/SidebarPanel.vue#L31-L44)
- [src/components/SidebarPanel.vue:49-58](file://src/components/SidebarPanel.vue#L49-L58)
- [src/stores/articleStore.ts:84-88](file://src/stores/articleStore.ts#L84-L88)
- [src/stores/articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)