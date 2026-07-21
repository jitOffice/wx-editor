本项目采用标准的 npm 包管理策略，基于 Vite 5 与 Vue 3 技术栈，通过 package.json 声明运行时与开发期依赖，配合 package-lock.json 锁定版本以保证构建可复现。

1. 使用的系统与工具
- 包管理器：npm（根目录存在 package-lock.json，未使用 pnpm/yarn）。
- 构建与模块系统：Vite 5 + ES Module（type: module），TypeScript 5 作为类型与编译期检查。
- 测试：Vitest 2 + jsdom 环境，测试入口由 vite.config.ts 中的 defineConfig 统一注入。

2. 关键文件与位置
- package.json：集中声明所有依赖、脚本命令与元信息。
- package-lock.json：锁定第三方包精确版本，保证团队与 CI 一致性。
- vite.config.ts：配置插件、路径别名 @/ 以及 Vitest 运行参数。
- tsconfig.json / tsconfig.node.json：约束模块解析为 Bundler、启用 skipLibCheck 等，避免对第三方库源码进行严格类型检查。

3. 架构与约定
- 依赖分层清晰：dependencies 仅包含运行时必需包（vue、pinia、@vitejs/plugin-vue），devDependencies 包含构建、类型、测试相关工具，二者不混用。
- 动态加载外部 SDK：JitWord SDK 以字符串形式通过 import(/* @vite-ignore */ 'jitword-sdk') 动态引入，并配套 FallbackEditorAdapter 降级实现，体现可选依赖加运行时检测的容错模式。
- 路径别名统一：通过 Vite alias 与 tsconfig paths 双重映射 @/* → src/*，避免相对路径散乱。
- 无 vendoring 与私有仓库：未发现 .npmrc、私有 registry 或 vendor 目录，依赖全部来自公共 npm 源。

4. 开发者应遵循的规则
- 新增依赖时区分 dependencies 与 devDependencies，运行时才需要的包不得放入 dev 依赖。
- 优先使用 ^ 语义化版本范围，但提交前必须更新 package-lock.json，禁止手动修改锁文件。
- 需要动态加载的第三方 SDK 应沿用 createJitWordAdapter 的模式：字符串包名加 /* @vite-ignore */ 加 try/catch 降级，避免在静态 import 中硬编码。
- 新增全局类型或测试 API 时同步更新 tsconfig.json 的 types 字段，保持类型安全。
- 不要将构建产物或 node_modules 纳入版本控制；如需复用本地包，应通过 workspace 或私有 registry 而非拷贝到项目内。