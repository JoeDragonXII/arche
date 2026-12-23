# 太初工作台压力复测

对比基线为 `b96dbd4`。在 Windows 的独立 Playwright 上下文内打开本地离线文件，关闭网络，不使用个人草稿。除另行注明外，浏览器为 Chromium Headless Shell 149.0.7827.55。耗时是单机单轮观测，不能作为其他设备的性能保证。

## 实测

| 场景 | 基线 | 优化后 |
|---|---:|---:|
| 100 层自动布局，导入 | 渲染进程崩溃 | 通过 |
| 100 页 × 500 图层，导入至渲染 | 1,964 ms | 1,471 ms |
| 同项目，移动当前页全部图层 P50 / P95 | 116 / 118 ms | 33 / 35 ms |
| 同项目，首尾页切换 P50 / P95 | 233 / 267 ms | 100 / 117 ms |
| 同项目，重载 | 1,554 ms | 883 ms |
| 同项目，打开导出面板、下载 JSON 并核验 | 1,416 ms | 1,943 ms |
| 5 页 × 500 图层，AI 任务包 | 9,306 ms | 698 ms |
| 20 页 × 500 图层，AI 任务包 | 36,350 ms（上一轮） | 1,891 ms |

- 每页为合成按钮，多页项目每页有 10 条连线。移动 20 次，切页 10 次，每次计时包括自动化操作和等待两帧。JSON 核验覆盖页面数量、连线数量、图层数量与顺序、标识、父子引用、文字及普通布局的横坐标。100 页 JSON 端到端核验本次耗时增加，不能把任务包的提速推广到所有导出。
- 135 页 × 500 图层用合法尾部空格补到 25 MiB，成功保存、重载并核验。10 次移动中位 33 ms，10 次切换中位 117 ms。超过限制 1 字节和单页 501 层的导入均被拒绝，原设计核验通过。
- 单页 500 层，连续 3,600 次全选移动耗时约 130 秒。每 300 次等待自动保存并通过 CDP 触发垃圾回收，12 次 JavaScript 堆读数约 13–14 MiB，重载核验通过。此项在图层面板扁平化之前运行，未展开图层面板。不能排除数小时运行、GPU 或浏览器进程级泄漏。
- 精简 Chromium 在 500 层自动布局和自由布局下均通过导入、重载、导出层级核对和展开图层面板。完整版 Chromium 149 和 Edge 159 的无头模式也通过 500 层自动布局。第 24 层以后的渲染节点按树顺序平铺，保留设计数据、位置、透明度和矩形裁剪。极深节点上的圆角裁剪、叠加透明和父级特效可能与原生嵌套有细微差异。
- 注入画布挂载异常后，仍可导出备份并重试。页面进程已经崩溃或系统强行结束时，React 错误边界无法执行。
- 任务包计时覆盖下载、解压和结构检查。脚本核对 PNG 数量、布局页数与预览 HTML，另用工作台回归检查 PNG 尺寸和离线交互。

## 复现命令

从仓库根目录运行，使用 Node 24、pnpm 和 Playwright Chromium。测试脚本以非零退出码报告失败。浏览器通道可通过环境变量 FULL_PROBE 或 EDGE_PROBE 切换。

```powershell
pnpm build
pnpm test:studio
pnpm test:stress
pnpm demo
node scripts/stress.mjs offline deep 1 500
node scripts/stress.mjs offline free 1 500
node scripts/stress.mjs offline recovery 1 10
node scripts/stress.mjs offline limits 1 500
node scripts/stress.mjs offline normal 100 500 20
node scripts/stress.mjs offline zip 5 500
node scripts/stress.mjs offline zip 20 500
node scripts/stress.mjs offline soak 1 500 3600
$env:PAD_25='1'
try { node scripts/stress.mjs offline normal 135 500 10 } finally { Remove-Item Env:PAD_25 }
```
