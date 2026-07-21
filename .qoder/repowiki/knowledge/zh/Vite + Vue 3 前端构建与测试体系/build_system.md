本项目采用基于 Vite 5 的现代前端构建方案，围绕 Vue 3 + TypeScript 技术栈组织开发、构建与测试流程。

构建工具链：使用 vite 作为核心构建器与开发服务器，通过 @vitejs/plugin-vue 提供 .vue 单文件组件支持。TypeScript 编译由 vue-tsc 驱动，在 build 脚本中先执行类型检查（--noEmit），再交由 Vite 打包输出静态资源。模块解析采用 moduleResolution: Bundler 模式，配合 paths 别名 @/* → src/*，统一源码引用路径。

开发脚本约定：npm run dev 启动 Vite 开发服务器；npm run build 严格类型检查后执行生产构建；npm run preview 本地预览构建产物；npm run test/test:watch 基于 Vitest 运行单元测试及监听模式。

测试配置：测试框架为 Vitest 2.x，入口由 vite.config.ts 中的 defineConfig 统一注入。测试环境使用 jsdom，全局 API 开启，测试文件匹配 tests/**/*.test.ts。当前仅包含对 services/wechatExporter.ts 的导出逻辑验证用例。

TypeScript 工程结构：双 tsconfig 拆分，tsconfig.json 面向浏览器端源码与测试，tsconfig.node.json 作为 composite reference 专管 Node/Vite 配置文件，实现编译隔离与增量构建。启用 isolatedModules、strict、noUnusedLocals、noFallthroughCasesInSwitch 等严格规则。

依赖管理：通过 package.json 声明运行时依赖（vue、pinia）与开发依赖（vite、vitest、vue-tsc、@types/node 等），使用 package-lock.json 锁定版本。

缺失环节：仓库中未发现 Makefile、Dockerfile、CI/CD 流水线或发布脚本，部署与发布流程尚未在本仓库内定义。