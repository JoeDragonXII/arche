# 太初 · Archē

太初是前端任务的起点。在画布上搭出布局，写下交互意图，再把页面草稿和说明交给目标项目的 AI 实现。需要时再切到精修视图预览动效。

## 下载与使用（Archē v0.1.1）

前往 [GitHub Releases · v0.1.1](https://github.com/JoeDragonXII/arche/releases/tag/v0.1.1) 下载对应版本，全部支持本地离线编辑，无需联网或登录：

| 发行文件 | 适用场景 | 使用方式 |
| --- | --- | --- |
| `Arche_0.1.1_x64-setup.exe` | Windows 10/11 x64 全离线安装，或需要关联 `.arche` 项目文件 | 运行安装程序，包内已内置 Microsoft Edge WebView2 离线安装器。 |
| `Arche_0.1.1_portable.zip` | Windows x64 轻量免安装便携版（需系统已装 WebView2） | 完整解压后双击 `Arche.exe`，保留同目录 `WebView2Loader.dll`。 |
| `Arche.html` | 跨平台单文件网页离线版 | 下载到本机，用现代浏览器直接打开。草稿保存在当前浏览器中，建议用 `Ctrl+S` 导出 JSON 备份。 |

### v0.1.1 更新说明

- 工作台交互与布局：修复 Web / 离线版 `Ctrl+K` 被展厅全局快捷键拦截导致无法聚焦素材搜索的问题；调整 `1181px–1360px` 宽屏下多选对齐工具条落位避免遮挡右侧操作栏；工具栏放大动效与页面指针拖拽排序进一步稳定。
- 组件与视觉打磨：新增独立 `SeatPicker` 选座组件并接入工作台与展厅；共享 WebGL 画布随可见动效按需扩展并修复分数缩放边缘裁切；修复展厅侧栏「设置」按钮对齐、暗色模式设置弹窗分组标题对比度及「风格对比」桌面端左右并排展示；详情弹窗安装命令支持一键复制。
- 无障碍与前端健壮性：补齐自定义开关与滑块的键盘焦点轮廓，完善 `prefers-reduced-motion` 覆盖，清理复制提示定时器和工作台快捷键监听重复绑定。

- **校验与安全提示**：Release 附带 `SHA256SUMS.txt` 覆盖上述三个文件。当前 Windows 安装包与应用尚未进行代码签名，若 Windows SmartScreen 提示未知发布者，请先在下载目录用 PowerShell 运行 `Get-FileHash -Algorithm SHA256` 比对校验值后再运行。
- **桌面版特性**：支持本地 `.arche` 项目文件（`Ctrl+O` 打开、`Ctrl+S` 保存、`Ctrl+Shift+S` 另存为、拖入 `.arche` 或设计 JSON 打开副本），提供原子保存、外部修改冲突提示、关闭前确认、异常退出恢复与单实例启动转发。最近项目与恢复区位于 `%LOCALAPPDATA%\io.github.joedragonxii.arche`，桌面版与网页离线版可通过设计 JSON 互通。
- **源码运行**：首次克隆后在仓库根目录执行 `pnpm install --frozen-lockfile`。运行 `pnpm demo` 生成独立离线版 `output/Arche.html`；双击 [启动设计工作台.cmd](启动设计工作台.cmd) 打开 [本地工作台](http://127.0.0.1:5186/#studio)，或双击 [启动组件展厅.cmd](启动组件展厅.cmd) / 运行 `pnpm dev` 打开 [本地展厅](http://127.0.0.1:5186/)。

## 设计工作台

- 左上角 ＋ 新建项目。左栏「页面」旁的 ＋ 将空白页或模板加入当前项目。双击页面改名，拖动排序，右键复制或删除。
- 默认用「简笔」搭布局。按 F 后按住 Shift 拖出正方形，按 / 搜索组件。点击左栏整页模板会另建项目，拖入画板则作为组合插入。
- 选中容器或多个同级组件，右键「保存为组合」。从「我的组合」拖出的每份副本都可独立编辑。组合库仅保存在当前浏览器与工作台地址下。
- 在底部补充页面目标，选中组件后填写它的用途和交互。需要观察真实组件和动效时切到「精修」。
- 普通容器默认自由摆放。需要自动换行、堆叠时，在「属性」开启「自动排列」。拖入工具栏的控件会随工具栏方向排列。
- 按 M 连续点选，也可按住 Shift 加选或从空白处框选。用顶部工具对齐、等宽、等高、等距分布或拼成自适应容器。手动对齐自动排列中的子项时，对应父容器切为自由布局，撤销可恢复。
- 从左侧拖入独立组件上可自动组合，按 Alt 拖入可独立放置。双击文字修改文案，点「预览」试交互。
- 点左上角项目名填写项目目标。「导出」可选择整个项目或当前页，下载 Markdown、离线 HTML 或可继续编辑的 JSON。Ctrl+S 保存整个项目。
- 项目 JSON 使用 schema 2，单页 JSON 仍为 schema 1。旧稿可以导入。切换离线版和本地网址时用 JSON 转移设计，个人组合库不随文件转移。

### 快速搭建

- 在自由画板或容器里连续点击左栏组件，工作台会优先找空位。拖入时按鼠标落点放置，允许有意重叠。自动排列容器按自身规则追加。
- 选中组件，单击右侧或下方的圆形加号复制一份，拖动可生成多个副本。自由布局默认间距为 16 px，自动排列容器接管实际位置。一次撤销即可收回整批副本。
- 从选区浮动条的「布局与变体」切换形态。多选同级组件后，用「组合排列」拼成横排、竖排或网格。网格默认最多三列，可以在右侧调整为 1 到 12 列，宽度不足时会自动减列。
- 同类按钮、输入框和列表支持多选后统一切换变体。文字、按钮、输入框还可通过右键菜单互相替换，保留图层 ID、位置、尺寸、文案、交互和标注。
- 当前工作台可以读取旧稿。新稿可包含 `flow: "grid"`、`columns`、`variant`，早期严格校验的工作台可能无法打开，请先更新离线版。

### AI 任务包

在「导出」选择范围和交付对象，编辑 AI 指令后点「下载 AI 任务包」。打包在浏览器本地完成。将 ZIP 交给 Agent，先读 `TASK.md`。

- `TASK.md` 保留当前指令，附交付要求、页面索引与验收清单（支持按交付对象生成针对性验收项）。可选择通用、Codex、Gemini 或已有项目，并在导出面板直接切换预览完整 `TASK.md`。
- 左栏页面列表仅在存在连线或标注/必留项时显示紧凑数字角标；画布右下角可按需开启「标注序号」，不影响默认编辑与导出的 PNG。
- 「流程」面板支持「当前页 / 全局」双视图：全局视图以卡片与曲线展示所有跨页关系并轻提示孤立页，单条交互可补充可选说明并同步进入 `interactions.json` 与 `TASK.md`。
- 右键选中项可「居中到画板」；跨页 `Ctrl+C` / `Ctrl+V` 会自动限制在目标画板边界内避免落出画布。
- 新增「列表工作台」「详情分栏」「分步表单」3 套轻量简笔模板，可在左栏模板或「页面 +」菜单直接使用。
- `layout.json` 可导回工作台，包含隐藏图层和标注。分享前请检查内容。
- `interactions.json` 列出可演示的交互和页面 ID。选择当前页时连线为空。
- `preview.html` 可断网运行。`preview.png` 是当前页简笔图，其余页面的图片按页码放在 `pages/` 下，长边最多 2560 像素。

### 流程与交互

- 点击左上角项目名，选择「流程示例」，点「预览」即可演示首页、登录页、管理后台、设置页和新建项目抽屉。示例只模拟界面，登录和保存不请求服务器。
- 选中组件后打开「流程」，拖动紫色圆点到目标页面，也可以点选目标。跳转、返回、打开弹窗或抽屉、关闭浮层使用点击触发。浮层内容取自独立页面。
- 当前页内可设置展开与折叠、加载、成功、失败、还原。每个组件可各绑定一个点击动作和一个悬停动作。移开指针会撤销悬停效果。
- 整个项目的 JSON 在 schema 2 中增加可选的 links。整项目 HTML 支持离线交互，Markdown 包含交互流程。单页导出只保留该页布局和原有组件效果。隐藏图层不进入演示。
- 删除目标后连线一并移除，可撤销。复制页面时会重映射内部交互，个人组合不携带跨项目连线。

在仓库根目录运行 `pnpm demo` 可重新生成独立网页离线版 `output/Arche.html`。

本地服务仅监听本机（`127.0.0.1:5186`），关闭启动窗口可停止服务，已启动时再次双击启动脚本会打开同一地址。

当前开发环境使用 Windows、Node 24 和 pnpm 10.34.5。首次安装执行 `pnpm install --frozen-lockfile`，需要独立示例时再执行 `pnpm setup:examples`。

## 协作

GitHub 公开仓库 [JoeDragonXII/arche](https://github.com/JoeDragonXII/arche)。两个开发分支分别提交 PR 到 `main`。内置组件库为保持既有项目兼容，继续沿用历史包名 `@long/ui`（静态导出目录与命令名仍为 `long-ui` / `long-ui-export`）。

用 `git worktree list` 查看 main、codex/dev 与 gemini/dev 的目录分工。详见 [协作约定](AGENTS.md)。`v0.1.0` 是 Archē 应用的首个正式版本，当前版本为 `v0.1.1`，早期工作台协作快照为 `baseline/studio-0.2.0`。浏览器草稿和离线生成物不在 Git 中，重要设计请保存为 `.arche` 或单独导出 JSON。

## 选组件

按 Ctrl + K 搜索组件名称、用途、来源或技术栈。用顶部风格选择切换预设，点组件名称打开详情。左右对比时两侧共享参数，复制的是主风格的代码。React 示例是 TSX，原生示例是浏览器 ES 模块。预览中的图标、插画和业务内容可以自行替换。

星标、主题和布局保存在当前浏览器的 localStorage。灵感保存在磁盘，展厅按文件读取。详情可用 `#FloatingDock` 等片段定位。

| 组件 | 交互与接入 |
| --- | --- |
| SeatPicker | 选座卡片。请使用下方源码安装命令，0.2.0 发行包不含此组件。 |
| FloatingDock | 传入 items，指定链接或点击回调，横竖方向、放大倍率、间距、圆角和材质可调。由业务方设置 active。 |
| BeamCard | 传入 children，color 与 radius 控制跟随光晕。 |
| SegmentedControl | 选项 value 唯一。React 用 value 和 onChange 受控，原生版内部切换并通知 onChange。 |
| UsageCapsule | 传入数值、单位和上限，空值显示破折号，隐私模式隐藏数字和比例。 |
| StatusBadge | 默认中性状态无指示点，已知状态提供文字和颜色。 |

## 复用内置组件库（`@long/ui` 兼容包）

以下说明面向单独复用 Archē 内置组件包的独立前端项目（沿用历史包名 `@long/ui`）。在**仓库根目录**执行，目标须为已有 `package.json` 的独立 pnpm 项目，命令会安装依赖并刷新包清单与锁文件。以下两条命令只操作仓库内的示例。

```powershell
pnpm use-ui examples/react 0.2.0
pnpm use-ui examples/vanilla 0.2.0 public
```

**本地复用选座组件**　0.2.0 发行包和随仓库锁定的两个示例包含 16 个组件。当前源码另有 SeatPicker。需要选座时在太初仓库根目录按技术栈选择一条命令。

```powershell
pnpm use-ui-source "D:\Dev\Projects\MyReactApp"
pnpm use-ui-source "D:\Dev\Projects\MyNativeApp" public
```

命令构建当前源码并临时打包，沿用包内版本号，使用带 `-source-<内容摘要>` 的独立文件名锁定依赖。保留 vendor 包和锁文件即可复用，不会覆盖历史包。React 19 从 `@long/ui/react` 导入 `SeatPicker` 并加载 `@long/ui/styles.css`。原生 JS 从 `./long-ui/vanilla/index.js` 导入 `createSeatPicker`，按下方 HTML 示例加载 CSS。重新安装 0.2.0 发行包前需移除选座依赖。

升级或回退时将版本号换成 releases 中的目标版本。命令校验 SHA-256，复制压缩包到使用方 vendor 目录，通过相对 file 依赖锁定。请把包、package.json 和 pnpm-lock.yaml 随使用方保存。在独立项目里可用 `pnpm install --frozen-lockfile` 恢复。不要把 pnpm workspace 的某个子包直接交给此工具。

React 19 项目安装自身的 react 和 react-dom。入口如下。

```tsx
import { StatusBadge } from '@long/ui/react'
import '@long/ui/styles.css'

export function Connection() {
  return <StatusBadge state="live" theme="lumina" mode="light" />
}
```

原生项目第三个参数是相对于使用方根目录的静态目录，命令会同步到其 long-ui 子目录。也可在使用方执行 `pnpm exec long-ui-export public` 重新导出。部署时把整个 long-ui 子目录与页面一同保存，使用 HTTP 打开。若有 Service Worker，需要使用方更新缓存版本及资源列表。

```html
<link rel="stylesheet" href="./long-ui/styles.css">
<script type="module">
  import { createStatusBadge } from './long-ui/vanilla/index.js'
  document.body.append(createStatusBadge({state: 'live'}))
</script>
```

使用方可以独立构建和运行，不需要组件库进程。静态包无 React 依赖，桌面 WebView2 接入仍需目标工程验证。

## 收录灵感

把参考交给 Codex，或在项目根目录依次提供英文短名、标题、来源、亮点、标签和可选图片路径。

```powershell
pnpm collect photo-rail "照片导航条" "本地设计稿" "当前图片始终居中" "照片,导航" "D:\Design\rail.png"
```

支持 PNG、JPEG、WebP，链接仅作为来源保存。若同名则拒绝覆盖。正式实现后把对应 JSON 的 component 设置为导出名。灵感素材不会进入安装包，但会随展厅构建，请勿公开敏感信息。

## 开发与验收

- `pnpm build:ui` 编译双入口、拼接样式并生成 `catalog.json`。修改组件包代码后重跑。
- `pnpm build` 进行类型检查并生成 `apps/gallery/dist`。
- `pnpm demo` 生成单文件离线版 `output/Arche.html`。
- `pnpm test:studio` 运行工作台布局、交互、导出与任务包全套自动化回归检查。
- `pnpm test` 在 Chromium 中检查展厅、示例、复制的 TSX、移动布局与工作台回归。缺少浏览器时先执行 `pnpm exec playwright install chromium`。
- `pnpm build:desktop` 与 `pnpm desktop` 构建 Tauri Windows 桌面前端与 NSIS 全离线安装包（需本机 Rust 工具链）；`node scripts/desktop-portable.mjs` 生成轻量便携包与校验清单；`pnpm test:desktop` 运行桌面端 Rust 单测与 WebView2 端到端冒烟验证。
- `pnpm test:versions` 在两个独立示例中切换 0.1.0、0.1.1、0.1.0，最后恢复当前发行版本。测试会改动示例的本地安装和静态导出。
- `pnpm release` 根据 `packages/ui/package.json` 的版本及 `docs/changes` 的同名记录创建本地组件包压缩包和校验文件。禁止覆盖旧包。仅在本地发版。

测试截图在 output/playwright。维护流程见 [AGENTS.md](AGENTS.md) 和 [设计约定](docs/design.md)。

## 开源许可

太初的自有代码采用 [MIT 许可证](LICENSE)。第三方代码和地图数据的来源与许可见 [组件库声明](packages/ui/NOTICES.md)。
