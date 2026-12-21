# Long UI 维护和跨项目调用

## 使用现有组件

1. 从本项目根目录的 catalog.json 读取当前版本、语义标签、组件参数、来源、示例和入口。确认 releases 中存在对应版本包和校验文件。
2. 按目标项目选 React 19 或原生 ES 模块。优先调整 theme、mode、尺寸和局部 CSS 变量，保留目标项目的业务接口、无障碍语义与视觉约束。
3. 经用户要求接入时，在本库根目录使用 pnpm use-ui <独立项目路径> <版本> [静态资源目录]。命令默认使用独立 pnpm 安装，工作区项目需按其本身的包管理方式保存本地压缩包和相对依赖。保持锁文件和 vendor 包可移植。
4. 验证目标项目的构建、相关回归和实际页面。升级和部署分开处理。未要求时不要修改来源项目。

## 收集与转化

- 先按标签、用途和来源查重。参考图或链接用 README 中的 pnpm collect 收入 inspirations，记录亮点及来源。默认只收录。避免保存私密信息或直接引入授权不明的实现。
- 选中后先判断能否作为已有组件的变体。共享逻辑在 packages/ui/core，React 和原生适配器保持相同的交互语义。不要依赖原业务上下文、路由或外部服务。
- 在 packages/ui/components.json 添加索引条目，在展厅的 demo.tsx 中补充演示、参数和代码生成。新类别同步更新导航。把对应灵感的 component 改为确切导出名。记录第三方来源及必要许可。
- 新增或变更组件时同步更新两个示例与 scripts 下的检查，核对数量预期。运行 pnpm build，再运行 node scripts/check.mjs gallery。查看真实截图，检查浅色、深色、键盘、减少动效、窄屏与状态切换。
- 修复提高补丁版本，兼容新增提高次版本，破坏兼容提高主版本。先改组件包版本并写 docs/changes/<版本>.md，再运行 pnpm release、pnpm test:versions 和 pnpm test。发布产物保留在 releases 内。不要覆盖同版本或手改生成的 catalog.json、dist 及示例导出文件。
