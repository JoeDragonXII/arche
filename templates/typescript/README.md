# 旅行足迹

使用 TypeScript 和 Vite。示例数据和交互在 `src/main.ts`。在本目录运行 `pnpm dev` 开发，运行 `pnpm build` 检查类型并构建到 dist。

`@long/ui` 的安装包在 vendor，随项目保存这个目录、package.json 和 pnpm-lock.yaml。新环境运行 `pnpm install --frozen-lockfile` 恢复。组件目录和用法在 `node_modules/@long/ui/dist/catalog.json`，开发和构建期间无需启动组件库。

更新时，在 UI-Library 根目录运行 `pnpm use-ui "<本项目目录>" <版本号>`。回到此目录执行 `pnpm build` 并检查实际页面。
