本仓库采用「单文件全局 CSS + 运行时注入主题 CSS」的轻量前端样式方案，未引入 Tailwind、CSS Modules、SCSS 或任何 UI 组件库，所有视觉风格集中在一个全局样式文件中，并通过数据驱动的 themePresets 在运行时动态切换。

1. 系统/方法
- 全局 CSS：src/styles.css 作为唯一样式入口，使用 :root 定义全局颜色与字体，配合 BEM 风格的类名（如 .app-shell、.workspace、.panel、.editor-canvas）组织布局与组件外观。
- 主题系统：通过 src/data/themePresets.ts 中的 ThemePreset 对象数组声明多套主题，每套主题包含 primaryColor/textColor/backgroundColor 以及一段针对 .wx-article 及其子元素的 CSS 片段；应用侧根据当前 activeDraft.themeId 将对应 css 字符串注入页面实现换肤。
- 无构建期样式预处理：项目未配置 SCSS/Less/Tailwind，Vite 直接编译原生 CSS，样式以全局方式生效。

2. 关键文件与包
- src/styles.css：全局 reset、三栏布局（grid）、面板/按钮/编辑器画布/微信文章块等基础样式。
- src/data/themePresets.ts：内置“简洁商务 / 知识教程 / 品牌营销”三套主题，提供 getThemeById 查询函数。
- src/types.ts：ThemePreset、BlockTemplate、ExportCheckIssue 等类型定义，约束主题与导出结果的字段结构。
- src/App.vue：组合 SidebarPanel / EditorShell / RightPanel 三栏布局，承载状态展示（字数、保存状态）。
- package.json：仅依赖 Vite + Vue 3 + Pinia，无样式相关第三方包。

3. 架构与约定
- 布局约定：根容器 .app-shell 下用 .workspace 做 280px | minmax(520px,1fr) | 380px 的三栏 grid，左侧 SidebarPanel、中间 EditorShell、右侧 RightPanel，固定高度 calc(100vh - 108px)。
- 组件样式命名：统一使用语义化 class（如 .draft-item、.theme-item、.command-item、.version-item、.ai-result、.phone-preview），避免 scoped 隔离，便于主题 CSS 直接覆盖 .wx-article 内部元素。
- 主题覆盖策略：主题 CSS 只针对 .wx-article 及其子节点（h1/h2/p/.wx-card/.wx-quote/.wx-divider）进行覆盖，不触碰编辑器外壳布局，保证换肤不影响整体界面。
- 响应式策略：body 设置 min-width: 1280px 强制桌面端宽度，未提供移动端适配；编辑器画布 .editor-canvas 使用 overflow-y:auto 纵向滚动。

4. 开发者应遵循的规则
- 新增全局样式时优先写入 src/styles.css，保持 BEM 风格类名，避免在组件内写 <style scoped> 破坏主题覆盖能力。
- 新增主题需在 themePresets.ts 中追加 ThemePreset 条目，确保 css 片段仅作用于 .wx-article 及其子元素，并同步更新 types.ts 的 ThemePreset 接口。
- 不要在组件内硬编码颜色值，尽量复用 styles.css 中已定义的色板（#2563eb、#1f2937、#eef2f7 等），以保持设计一致性。
- 如需扩展微信文章块样式，应在主题 CSS 中为对应 .wx-* 类添加规则，而非修改全局样式，以保证主题可切换性。