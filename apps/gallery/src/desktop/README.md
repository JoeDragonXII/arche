# Archē Desktop UI (`apps/gallery/src/desktop`)

本目录包含 **太初 · Archē Windows x64 桌面应用 v0.1.0** 的共享契约、可挂载前端 UI 组件、独立样式表与品牌图标资产。

## 文件与归属

| 路径 | 说明 |
| --- | --- |
| `contract.ts` | Codex 定义的桌面状态与动作接口（`DesktopState`、`DesktopActions`、`DesktopProps`） |
| `DesktopUI.tsx` | 默认导出的可挂载桌面 UI 组件，接收 `DesktopProps` |
| `desktop.css` | 独立样式表（`.dt-*` 命名空间），与工作台视觉体系一致并兼容窄窗、高 DPI 与减少动效 |
| `ui/BrandIcon.tsx` | 内联矢量品牌图标（`ArcheMark`、`ArcheAppIcon`），避免离线包与 WebView2 外部资源依赖 |
| `ui/FileMenu.tsx` | 方向性抽屉文件菜单（与右键菜单动效一致，支持键盘方向键、Home/End 与 Esc） |
| `ui/WelcomeScreen.tsx` | 欢迎首页（新建空白、打开、示例、模板与导入、最近项目、空状态、失效路径与异常恢复） |
| `ui/SplashScreen.tsx` | 启动过渡页（`state.booting` 为真时展示） |
| `ui/Dialogs.tsx` | 桌面设置（自动恢复开关 + 文档状态 + 跳转工作台设置）、关于 Archē 与快捷键一览 |
| `ui/UnsavedConfirmDialog.tsx` | 可复用三选一未保存确认弹窗（原生壳由宿主处理关闭保护；此组件用于浏览器预览与 UI 回归） |
| `ui/format.ts` | 文件路径格式化、相对时间、文档摘要与诚实保存状态推导（绝不伪造已保存） |
| `assets/icon.ico` | Windows 多尺寸应用图标（含 16/24/32/48 32-bit DIB 与 64/128/256 PNG） |
| `assets/icon.svg`、`mark.svg`、`icon-*.png` | 矢量母版与 16–512px 高 DPI PNG 图标资产 |
| `dev-adapter.ts`、`dev-preview.tsx` | **仅限开发预览与 UI 测试的隔离适配器**，不进入生产打包入口 |

## 挂载方式

在桌面运行时，宿主将 `<DesktopUI state={...} actions={...} />` 直接渲染到工作台 `.st-head` 左侧原 `.st-file` 的位置，保留中间 `SelectionActions` 与右侧 `.st-actions`：

```tsx
import DesktopUI from "../desktop/DesktopUI";
import type { DesktopProps } from "../desktop/contract";

// 在 .st-head 左侧替换原 .st-file
{desktop ? <DesktopUI {...desktop} /> : <div className="st-file">...</div>}
```

- 启动页、欢迎首页、文件抽屉菜单、编辑态异常恢复条、保存失败提示条、拖拽文件遮罩与设置/关于弹窗均通过 `createPortal(..., document.body)` 渲染，避免被 `.st-head` 裁切或占用画布高度。
- `DesktopUI` 不拦截 `Ctrl+N/O/S/Shift+S`，由桌面宿主统一绑定并处理原生三选一未保存关闭/切换保护。
- `DesktopUI` 严格只反映 `state.saving`、`state.dirty`、`state.error` 与 `state.path`，绝不在正式运行中模拟保存成功。

## 浏览器隔离预览与 UI 回归

`apps/gallery/desktop-preview.html` 仅供本地浏览器预览与 Playwright UI 回归验证，不影响 Web 展厅与离线 HTML 构建：

```powershell
# 运行 UI 回归并生成关键状态截图（输出到 output/playwright/desktop-ui/）
node scripts/desktop-ui-check.ts
```
