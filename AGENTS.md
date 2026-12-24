# 太初 · Archē 维护和跨项目调用

## 产品方向

- 首要目标是让用户用一两分钟搭好页面布局，交给 AI 理解和实现。默认简笔视图，优先保证拖放、尺寸调整、多选对齐、层级、页面和组件说明、导出。
- 精修是可选的第二步。切换视图时保留同一份布局、组件关系和标注。控制界面文字量，保持自由布局和可选自动排列，不引入图片上传流程。

## Codex 与 Gemini 协作

- 开始前查看 git worktree list、git status -sb、git log -5 --oneline。主目录 Arche 的 main 供集成和演示。Codex 使用同级 Arche-worktrees/codex 的 codex/dev，Gemini 使用 Arche-worktrees/gemini 的 gemini/dev。通过分支识别工作区，不在另一方的目录编辑。
- 工作区干净时先执行 git merge --ff-only main 同步。分叉时先核对双方改动，再在自己的分支合并 main。保留未提交工作，不强制重置、清理或覆盖。并行任务先约定文件范围，涉及 schema、布局算法、导出格式时标明兼容性影响。
- 按任务提交，明确暂存本次文件，检查 git diff --cached 后提交。交接包含分支、提交号、验证结果与未决项。集成方检查 git diff main...分支，在干净的 main 上合并验证通过的分支。第二个分支应先同步最新 main 并复测。
- 工作台改动在各自目录运行 pnpm build 和 pnpm test:studio，界面改动查看实渲染。集成后在原目录执行 pnpm demo 更新桌面离线版。演示使用 5186，独立预览可执行 pnpm exec vite preview apps/gallery --host 127.0.0.1 --strictPort --port 5187（Gemini 用 5188）。
- 本地工作树共用 GitHub 公开仓库 JoeDragonXII/arche。开工先 git fetch origin，在各自分支同步 origin/main。经授权推送自己的分支，向 main 提交 PR，经检查和评审后合并，保留各分支提交历史。合并后更新本地主目录并同步其他空闲工作树。不要强制推送或上传草稿、密钥、私有素材。提交第三方代码或素材时保留许可证和署名。

## 独立开发与可选协作

- Codex 和 AGY（Antigravity）可分别直接在各自工作树开发、测试和启动本地服务，不要求 Orca 登记、审批、另一 Agent、强制 PR 或额外工具。先确认当前路径和分支，所有修改只落在当前工作树。
- AGY 可选使用项目内入口 `pwsh -File scripts/start-agy.ps1` 启动交互会话。入口按当前工作树解析 Git 公共目录，只在本次调用传递最小的 `--add-dir`，不会改全局设置。需要一次性打印验证时可使用 `-Print -Prompt "..."`。
- 只有明确协作时才约定任务分工、共享文件归属、冲突协调、临时工作树、交叉审查、验证交接和安全同步。共享 `packages/ui/core`、schema、布局算法或导出格式前先说明兼容性影响。
- 不固定模型职责，不自动合并或推送，不增加全局钩子。保留未提交改动，按需提交并记录验证结果和回退方式。

## 使用现有组件

1. 从本项目根目录的 catalog.json 读取当前版本、语义标签、组件参数、来源、示例和入口。确认 releases 中存在对应版本包和校验文件。
2. 按目标项目选 React 19 或原生 ES 模块。优先调整 theme、mode、尺寸和局部 CSS 变量，保留目标项目的业务接口、无障碍语义与视觉约束。
3. 经用户要求接入时，在本库根目录使用 pnpm use-ui <独立项目路径> <版本> [静态资源目录]。命令默认使用独立 pnpm 安装，工作区项目需按其本身的包管理方式保存本地压缩包和相对依赖。保持锁文件和 vendor 包可移植。
4. 验证目标项目的构建、相关回归和实际页面。升级和部署分开处理。未要求时不要修改来源项目。

## 收集与转化

- 先按标签、用途和来源查重。参考图或链接用 README 中的 pnpm collect 收入 inspirations，记录亮点及来源。默认只收录。避免保存私密信息或直接引入授权不明的实现。
- 选中后先判断能否作为已有组件的变体。共享逻辑在 packages/ui/core，React 和原生适配器保持相同的交互语义。不要依赖原业务上下文、路由或外部服务。
- 在 packages/ui/components.json 添加索引条目，在展厅的 demo.tsx 中补充演示、参数和代码生成。新类别同步更新导航。把对应灵感的 component 改为确切导出名。记录第三方来源及必要许可。
- 新增或变更组件时同步更新两个示例与 scripts 下的检查，核对数量预期。运行 pnpm build，再运行 node scripts/check.ts gallery。查看真实截图，检查浅色、深色、键盘、减少动效、窄屏与状态切换。
- 修复提高补丁版本，兼容新增提高次版本，破坏兼容提高主版本。先改组件包版本并写 docs/changes/<版本>.md，再运行 pnpm release、pnpm test:versions 和 pnpm test。发布产物保留在 releases 内。不要覆盖同版本或手改生成的 catalog.json、dist 及示例导出文件。
