# 侧边栏面板 SidebarPanel

<cite>
**本文引用的文件**   
- [SidebarPanel.vue](file://src/components/SidebarPanel.vue)
- [articleStore.ts](file://src/stores/articleStore.ts)
- [themePresets.ts](file://src/data/themePresets.ts)
- [blockTemplates.ts](file://src/data/blockTemplates.ts)
- [types.ts](file://src/types.ts)
- [styles.css](file://src/styles.css)
- [EditorShell.vue](file://src/components/EditorShell.vue)
- [App.vue](file://src/App.vue)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件与职责](#核心组件与职责)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与可维护性](#性能与可维护性)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：接口与事件规范](#附录接口与事件规范)

## 简介
本技术文档聚焦于左侧面板组件 SidebarPanel，围绕其三大功能模块展开：草稿管理、主题切换、内容模板库。文档将深入解析组件的状态管理机制、用户交互逻辑、与主题预设数据 themePresets.ts 的集成方式（含主题渲染与切换算法）、内容块模板系统 blockTemplates.ts 的实现（分类、预览与插入机制），并给出组件 Props 接口定义与事件通信规范，同时补充界面设计模式与可访问性建议。

## 项目结构
本项目采用基于功能的分层组织方式：
- 组件层：SidebarPanel.vue、EditorShell.vue、RightPanel.vue
- 状态层：stores/articleStore.ts（Pinia）
- 数据层：data/themePresets.ts、data/blockTemplates.ts
- 类型层：types.ts
- 样式层：styles.css
- 应用入口：App.vue

```mermaid
graph TB
App["App.vue"] --> Sidebar["SidebarPanel.vue"]
App --> Editor["EditorShell.vue"]
Sidebar --> Store["articleStore.ts"]
Sidebar --> Themes["themePresets.ts"]
Sidebar --> Blocks["blockTemplates.ts"]
Editor --> Store
Store --> Types["types.ts"]
Styles["styles.css"] -.-> Sidebar
Styles -.-> Editor
```

图表来源
- [App.vue:1-32](file://src/App.vue#L1-L32)
- [SidebarPanel.vue:1-62](file://src/components/SidebarPanel.vue#L1-L62)
- [EditorShell.vue:1-71](file://src/components/EditorShell.vue#L1-L71)
- [articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)
- [types.ts:1-74](file://src/types.ts#L1-L74)
- [styles.css:1-368](file://src/styles.css#L1-L368)

章节来源
- [App.vue:1-32](file://src/App.vue#L1-L32)
- [SidebarPanel.vue:1-62](file://src/components/SidebarPanel.vue#L1-L62)
- [EditorShell.vue:1-71](file://src/components/EditorShell.vue#L1-L71)
- [articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)
- [types.ts:1-74](file://src/types.ts#L1-L74)
- [styles.css:1-368](file://src/styles.css#L1-L368)

## 核心组件与职责
- SidebarPanel.vue：左侧面板，提供“草稿”“主题”“样式块”三个分区；通过 Pinia store 驱动 UI 状态与持久化。
- articleStore.ts：全局文章状态与操作（创建/选择草稿、更新标题/内容/主题、插入 HTML、版本记录、自动保存）。
- themePresets.ts：主题预设集合与按 ID 获取主题的函数。
- blockTemplates.ts：内容块模板集合，包含名称、分类、描述与 HTML 片段。
- types.ts：ArticleDraft、ArticleVersion、ThemePreset、BlockTemplate 等类型定义。
- styles.css：全局样式与面板、按钮、卡片、引用、分割线等基础样式。
- EditorShell.vue：编辑器容器，负责与编辑器适配层对接，双向同步内容。
- App.vue：页面布局编排，组合三个面板。

章节来源
- [SidebarPanel.vue:1-62](file://src/components/SidebarPanel.vue#L1-L62)
- [articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)
- [types.ts:1-74](file://src/types.ts#L1-L74)
- [styles.css:1-368](file://src/styles.css#L1-L368)
- [EditorShell.vue:1-71](file://src/components/EditorShell.vue#L1-L71)
- [App.vue:1-32](file://src/App.vue#L1-L32)

## 架构总览
SidebarPanel 作为纯展示与触发层，不直接持有业务状态，而是通过 useArticleStore 读写共享状态。主题与模板为静态数据源，由 store 计算派生当前主题，并在编辑器中生效。

```mermaid
sequenceDiagram
participant U as "用户"
participant SP as "SidebarPanel.vue"
participant ST as "articleStore.ts"
participant TH as "themePresets.ts"
participant BL as "blockTemplates.ts"
participant ED as "EditorShell.vue"
U->>SP : 点击“新建草稿”
SP->>ST : createDraft()
ST-->>SP : drafts 列表更新
U->>SP : 点击某主题
SP->>ST : updateTheme(themeId)
ST->>TH : getThemeById(themeId)
ST-->>ED : activeTheme 变化影响渲染
U->>SP : 点击某样式块
SP->>ST : insertHtml(block.html)
ST->>ST : updateContent(拼接HTML)
ST-->>ED : contentHtml 变化编辑器同步
```

图表来源
- [SidebarPanel.vue:1-62](file://src/components/SidebarPanel.vue#L1-L62)
- [articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)
- [EditorShell.vue:1-71](file://src/components/EditorShell.vue#L1-L71)

## 详细组件分析

### 草稿管理模块
- 功能要点
  - 列出所有草稿，高亮当前激活草稿。
  - 支持新建草稿并自动选中。
  - 点击草稿项切换 activeDraftId。
- 状态与交互
  - 读取 articleStore.drafts 与 articleStore.activeDraftId。
  - 调用 articleStore.createDraft 与 articleStore.selectDraft。
- 持久化
  - 新建与切换后，store 内部会触发 persist，写入 localStorage。
- 关键路径参考
  - 列表渲染与选中态绑定：[SidebarPanel.vue:16-27](file://src/components/SidebarPanel.vue#L16-L27)
  - 新建草稿：[SidebarPanel.vue:14](file://src/components/SidebarPanel.vue#L14)
  - 选择草稿：[SidebarPanel.vue:22](file://src/components/SidebarPanel.vue#L22)
  - 草稿创建与持久化：[articleStore.ts:90-98](file://src/stores/articleStore.ts#L90-L98)、[articleStore.ts:63-67](file://src/stores/articleStore.ts#L63-L67)

```mermaid
flowchart TD
Start(["进入草稿区"]) --> List["渲染草稿列表<br/>显示标题与更新时间"]
List --> ClickNew{"点击“新建”？"}
ClickNew --> |是| Create["调用 createDraft()<br/>生成默认草稿并选中"]
Create --> Persist["persist() 写入本地存储"]
ClickNew --> |否| ClickItem{"点击某草稿项？"}
ClickItem --> |是| Select["selectDraft(id)<br/>更新 activeDraftId"]
Select --> End(["完成"])
ClickItem --> |否| End
Persist --> End
```

图表来源
- [SidebarPanel.vue:11-27](file://src/components/SidebarPanel.vue#L11-L27)
- [articleStore.ts:90-98](file://src/stores/articleStore.ts#L90-L98)
- [articleStore.ts:63-67](file://src/stores/articleStore.ts#L63-L67)

章节来源
- [SidebarPanel.vue:11-27](file://src/components/SidebarPanel.vue#L11-L27)
- [articleStore.ts:90-98](file://src/stores/articleStore.ts#L90-L98)
- [articleStore.ts:63-67](file://src/stores/articleStore.ts#L63-L67)

### 主题切换模块
- 功能要点
  - 渲染主题预设列表，显示主色圆点、名称与描述。
  - 根据当前草稿的 themeId 标记激活项。
  - 点击切换主题，更新 activeDraft.themeId 并持久化。
- 与主题预设数据的集成
  - 数据来源：themePresets.ts 导出数组与 getThemeById 工具函数。
  - 当前主题计算：activeTheme = getThemeById(activeDraft.themeId)。
  - 主题 CSS 注入：由上层编辑器或运行时根据 activeTheme.css 动态注入（本仓库未在此处实现注入逻辑，但提供了数据与计算）。
- 关键路径参考
  - 主题列表渲染与点击：[SidebarPanel.vue:29-45](file://src/components/SidebarPanel.vue#L29-L45)
  - 主题数据与查找函数：[themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
  - 当前主题计算：[articleStore.ts:60](file://src/stores/articleStore.ts#L60)
  - 更新主题：[articleStore.ts:84-88](file://src/stores/articleStore.ts#L84-L88)

```mermaid
sequenceDiagram
participant U as "用户"
participant SP as "SidebarPanel.vue"
participant ST as "articleStore.ts"
participant TH as "themePresets.ts"
U->>SP : 点击主题项
SP->>ST : updateTheme(themeId)
ST->>TH : getThemeById(themeId)
ST-->>SP : activeTheme 响应式更新
Note over ST,SP : 后续由编辑器/渲染层消费 activeTheme.css 进行主题渲染
```

图表来源
- [SidebarPanel.vue:29-45](file://src/components/SidebarPanel.vue#L29-L45)
- [articleStore.ts:60](file://src/stores/articleStore.ts#L60)
- [articleStore.ts:84-88](file://src/stores/articleStore.ts#L84-L88)
- [themePresets.ts:56-59](file://src/data/themePresets.ts#L56-L59)

章节来源
- [SidebarPanel.vue:29-45](file://src/components/SidebarPanel.vue#L29-L45)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [articleStore.ts:60](file://src/stores/articleStore.ts#L60)
- [articleStore.ts:84-88](file://src/stores/articleStore.ts#L84-L88)

### 内容模板库（样式块）模块
- 功能要点
  - 渲染 blockTemplates 列表，展示名称与描述。
  - 点击后将对应 HTML 片段插入到当前文章末尾。
- 模板分类与预览
  - 分类字段 category 可用于前端筛选与分组（当前未实现筛选 UI，数据结构已具备）。
  - 预览可通过在编辑器中插入后即时查看效果。
- 插入机制
  - 调用 articleStore.insertHtml(block.html)，内部拼接至 contentHtml 并触发持久化与编辑器同步。
- 关键路径参考
  - 模板列表渲染与点击：[SidebarPanel.vue:47-59](file://src/components/SidebarPanel.vue#L47-L59)
  - 模板数据：[blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)
  - 插入逻辑：[articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)

```mermaid
flowchart TD
A["点击样式块"] --> B["获取 block.html"]
B --> C["insertHtml(html)"]
C --> D["updateContent(原内容 + html)"]
D --> E["persist() 写入本地存储"]
E --> F["EditorShell 监听 contentHtml 变化并同步"]
```

图表来源
- [SidebarPanel.vue:47-59](file://src/components/SidebarPanel.vue#L47-L59)
- [blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)
- [articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [EditorShell.vue:35-44](file://src/components/EditorShell.vue#L35-L44)

章节来源
- [SidebarPanel.vue:47-59](file://src/components/SidebarPanel.vue#L47-L59)
- [blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)
- [articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [EditorShell.vue:35-44](file://src/components/EditorShell.vue#L35-L44)

### 组件 Props 接口与事件通信规范
- Props 接口
  - 当前 SidebarPanel.vue 使用 <script setup> 且未声明 props，属于无外部输入参数的纯子组件。
  - 如需扩展，建议新增可选 props，如：
    - draftList?: ArticleDraft[]
    - activeDraftId?: string
    - onNewDraft?(): void
    - onSelectDraft?(id: string): void
    - onUpdateTheme?(themeId: string): void
    - onInsertBlock?(html: string): void
- 事件通信规范
  - 当前组件通过 Pinia store 进行状态读写，不向外派发自定义事件。
  - 若需要解耦，可将 store 方法暴露为事件回调，供父级订阅。

章节来源
- [SidebarPanel.vue:1-62](file://src/components/SidebarPanel.vue#L1-L62)
- [types.ts:1-74](file://src/types.ts#L1-L74)

### 用户界面设计模式与可访问性考虑
- 设计模式
  - 分区面板：每个 section 代表一个功能域，统一标题行与间距。
  - 列表项按钮：draft-item、theme-item、block-item 保持一致的视觉层级与交互反馈。
  - 激活态：通过 .active 类高亮当前选中项。
- 可访问性建议
  - 语义化标签：section、h2、button 已正确使用。
  - 键盘可达：所有交互元素均为 button，天然支持键盘操作。
  - 焦点可见：建议为 .active 增加 outline 样式以强化焦点提示。
  - 颜色对比：主题色与背景需满足 WCAG 对比度要求。
  - 屏幕阅读器：为图标或装饰性元素添加 aria-hidden，为重要信息提供 aria-label。

章节来源
- [styles.css:77-178](file://src/styles.css#L77-L178)
- [SidebarPanel.vue:10-60](file://src/components/SidebarPanel.vue#L10-L60)

## 依赖关系分析
- 组件依赖
  - SidebarPanel.vue 依赖 articleStore、themePresets、blockTemplates。
  - EditorShell.vue 依赖 articleStore 与编辑器适配层。
  - App.vue 组合三者形成三栏布局。
- 状态耦合
  - SidebarPanel 与 EditorShell 通过 articleStore 的响应式属性松耦合协作。
- 外部依赖
  - Pinia 用于状态管理，localStorage 用于持久化。

```mermaid
classDiagram
class SidebarPanel {
+渲染草稿列表
+渲染主题列表
+渲染样式块列表
+调用 store 方法
}
class ArticleStore {
+drafts
+activeDraftId
+activeDraft
+activeTheme
+createDraft()
+selectDraft(id)
+updateTheme(themeId)
+insertHtml(html)
+persist()
}
class ThemePresets {
+themePresets
+getThemeById(id)
}
class BlockTemplates {
+blockTemplates
}
SidebarPanel --> ArticleStore : "读写状态"
SidebarPanel --> ThemePresets : "读取主题数据"
SidebarPanel --> BlockTemplates : "读取模板数据"
```

图表来源
- [SidebarPanel.vue:1-62](file://src/components/SidebarPanel.vue#L1-L62)
- [articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)

章节来源
- [SidebarPanel.vue:1-62](file://src/components/SidebarPanel.vue#L1-L62)
- [articleStore.ts:1-138](file://src/stores/articleStore.ts#L1-L138)
- [themePresets.ts:1-59](file://src/data/themePresets.ts#L1-L59)
- [blockTemplates.ts:1-40](file://src/data/blockTemplates.ts#L1-L40)

## 性能与可维护性
- 性能
  - 列表渲染使用 v-for，数据量较小，性能开销可忽略。
  - 主题与模板为静态数据，无需重复计算。
  - 插入 HTML 时仅做字符串拼接，避免复杂 DOM 操作。
- 可维护性
  - 状态集中管理，便于追踪与调试。
  - 类型定义完善，利于重构与扩展。
  - 建议未来对 blockTemplates 增加分类筛选与搜索能力，提升可用性。

## 故障排查指南
- 草稿无法保存
  - 检查 localStorage 是否可用或被禁用。
  - 确认 articleStore.persist 是否被调用。
- 主题切换无效
  - 确认 activeDraft.themeId 是否更新。
  - 确认上层编辑器是否正确消费 activeTheme.css。
- 插入模板无效
  - 检查 insertHtml 是否被调用。
  - 检查编辑器是否监听 contentHtml 变化并同步。

章节来源
- [articleStore.ts:63-67](file://src/stores/articleStore.ts#L63-L67)
- [articleStore.ts:84-88](file://src/stores/articleStore.ts#L84-L88)
- [articleStore.ts:117-119](file://src/stores/articleStore.ts#L117-L119)
- [EditorShell.vue:35-44](file://src/components/EditorShell.vue#L35-L44)

## 结论
SidebarPanel 以简洁的视图与清晰的交互，配合 articleStore 的集中状态管理，实现了草稿管理、主题切换与内容模板插入的核心流程。主题与模板数据通过类型约束与工具函数保证一致性，整体架构清晰、可扩展性强。建议在后续迭代中增强模板分类筛选、主题预览与可访问性细节，以提升用户体验与可维护性。

## 附录：接口与事件规范
- 类型定义
  - ArticleDraft、ArticleVersion、ThemePreset、BlockTemplate 等见 types.ts。
- 组件 Props
  - 当前无 props；如需扩展，建议遵循上述“Props 接口与事件通信规范”。
- 事件通信
  - 当前通过 Pinia 共享状态；如需解耦，可对外暴露回调事件。

章节来源
- [types.ts:1-74](file://src/types.ts#L1-L74)
- [SidebarPanel.vue:1-62](file://src/components/SidebarPanel.vue#L1-L62)