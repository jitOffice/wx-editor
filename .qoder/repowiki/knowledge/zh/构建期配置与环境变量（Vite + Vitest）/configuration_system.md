本仓库未实现运行时应用级配置系统，所有“配置”集中在构建期，由 Vite 与 Vitest 管理：

- **构建配置**：`vite.config.ts` 通过 `defineConfig` 声明插件、路径别名（`@` → `./src`）以及 Vitest 测试环境（jsdom、全局 API、匹配 `tests/**/*.test.ts`）。
- **脚本入口**：`package.json` 的 `scripts` 提供 `dev`/`build`/`preview`/`test` 等命令，作为开发/生产切换的唯一入口。
- **环境变量约定**：`.gitignore` 显式忽略 `.env`、`.env.*`，但保留 `.env.example`，遵循 Vite 客户端环境变量注入约定（以 `VITE_` 前缀），类型声明位于 `src/env.d.ts`（引用 `vite/client`）。
- **运行时状态**：应用启动仅挂载 Vue 实例并注入 Pinia（`src/main.ts`），不加载任何外部配置文件或环境变量到运行时代码中；业务常量集中在 `src/data/blockTemplates.ts`、`src/data/themePresets.ts` 等 TS 文件中。

因此该仓库不存在独立的运行时配置中心、Feature Flag 或配置热更新机制，开发者应通过修改 `vite.config.ts`、`package.json` 脚本以及 `src/data/*.ts` 中的常量来调整行为。