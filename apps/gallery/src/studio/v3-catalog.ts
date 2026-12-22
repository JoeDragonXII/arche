import { blank, layer } from "./catalog";
import type { Board, Layer } from "./schema";

export type V3CategoryId = "basic" | "nav" | "content" | "page" | "overlay";

export type V3WireId =
  | "frame"
  | "text"
  | "button"
  | "input"
  | "divider"
  | "navbar"
  | "sidebar"
  | "tabs"
  | "toolbar"
  | "card"
  | "list"
  | "stats"
  | "table"
  | "homePage"
  | "adminPage"
  | "settingsPage"
  | "loginPage"
  | "confirm"
  | "drawer"
  | "toast";

export type V3CatalogItem = {
  id: V3WireId;
  name: string;
  category: V3CategoryId;
  tags: string;
  hint: string;
  isPage?: boolean;
  /** Existing studio Asset name when directly mapped */
  legacyAsset?: string;
  build?: () => Layer[];
  page?: () => Board;
};

const SKETCH_STROKE = "#d4d8e8";
const SKETCH_BG = "#ffffff";
const SKETCH_SOFT = "#f5f6fb";
const SKETCH_INK = "#202331";
const SKETCH_MUTED = "#6f748a";
const SKETCH_ACCENT = "#6854e6";

function group(
  name: string,
  w: number,
  h: number,
  patch: Partial<Layer>,
  buildChildren: (parentId: string) => Layer[],
): Layer[] {
  const root = layer("frame", {
    name,
    w,
    h,
    fill: SKETCH_BG,
    stroke: SKETCH_STROKE,
    border: 1,
    radius: 16,
    clip: true,
    ...patch,
  });
  return [root, ...buildChildren(root.id)];
}

function buildDivider(): Layer[] {
  return [
    layer("frame", {
      name: "分割线",
      w: 360,
      h: 12,
      fill: "transparent",
      border: 0,
      radius: 0,
      divider: true,
      note: "区域分隔线，横向或纵向随容器方向自适应。",
    }),
  ];
}

function buildSidebar(): Layer[] {
  return group(
    "侧边导航",
    220,
    560,
    {
      flow: "auto",
      gap: 10,
      radius: 18,
      note: "导航栏：拉宽时可转为顶部导航，窄形态保持纵向侧栏。",
    },
    (p) => [
      layer("text", {
        parent: p,
        name: "品牌标题",
        x: 18,
        y: 20,
        w: 184,
        h: 36,
        text: "太初 · Archē",
        font: 18,
        weight: 700,
        ink: SKETCH_INK,
      }),
      layer("button", {
        parent: p,
        name: "首页入口",
        x: 16,
        y: 72,
        w: 188,
        h: 42,
        text: "首页概览",
        icon: "home",
        align: "left",
        fill: "#f1edff",
        ink: SKETCH_ACCENT,
        font: 15,
        weight: 600,
        radius: 10,
      }),
      layer("button", {
        parent: p,
        name: "项目入口",
        x: 16,
        y: 124,
        w: 188,
        h: 42,
        text: "全部项目",
        icon: "grid",
        align: "left",
        fill: "transparent",
        ink: SKETCH_INK,
        font: 15,
        weight: 500,
        radius: 10,
      }),
      layer("button", {
        parent: p,
        name: "设置入口",
        x: 16,
        y: 176,
        w: 188,
        h: 42,
        text: "系统设置",
        icon: "settings",
        align: "left",
        fill: "transparent",
        ink: SKETCH_INK,
        font: 15,
        weight: 500,
        radius: 10,
      }),
    ],
  );
}

function buildTabs(): Layer[] {
  return [
    layer("SegmentedControl", {
      name: "标签栏",
      w: 360,
      h: 48,
      props: {
        options: ["概览", "数据", "成员", "设置"],
        active: 0,
        compact: false,
      },
      note: "顶部分类切换标签，窄屏可自动纵向堆叠。",
    }),
  ];
}

function buildCard(): Layer[] {
  return group(
    "信息卡片",
    360,
    240,
    {
      radius: 18,
      note: "信息卡片：宽形态图文并排，窄形态图文上下排列。",
    },
    (p) => [
      layer("media", {
        parent: p,
        name: "卡片封面",
        x: 16,
        y: 16,
        w: 328,
        h: 116,
        text: "图片 / 封面占位",
        radius: 12,
      }),
      layer("text", {
        parent: p,
        name: "卡片标题",
        x: 18,
        y: 146,
        w: 324,
        h: 28,
        text: "模块标题",
        font: 18,
        weight: 600,
        ink: SKETCH_INK,
      }),
      layer("text", {
        parent: p,
        name: "卡片说明",
        x: 18,
        y: 180,
        w: 324,
        h: 42,
        text: "补充该卡片展示的业务数据或点击跳转说明。",
        font: 14,
        weight: 400,
        ink: SKETCH_MUTED,
      }),
    ],
  );
}

function buildStats(): Layer[] {
  return group(
    "统计模块",
    760,
    148,
    {
      flow: "auto",
      gap: 16,
      fill: "transparent",
      border: 0,
      radius: 0,
      clip: false,
      note: "核心指标统计卡组：宽屏多列并排，窄屏单列堆叠。",
    },
    (p) => {
      const items = [
        ["今日访问", "12,480", "+18.4%"],
        ["活跃用户", "3,296", "+6.2%"],
        ["转化率", "24.8%", "+2.1%"],
      ];
      return items.flatMap(([label, val, delta], i) => {
        const card = layer("frame", {
          parent: p,
          name: label,
          x: i * 258,
          y: 0,
          w: 242,
          h: 148,
          fill: SKETCH_BG,
          stroke: SKETCH_STROKE,
          border: 1,
          radius: 16,
          clip: true,
        });
        return [
          card,
          layer("text", {
            parent: card.id,
            name: label + "标签",
            x: 20,
            y: 20,
            w: 202,
            h: 24,
            text: label,
            font: 14,
            weight: 500,
            ink: SKETCH_MUTED,
          }),
          layer("text", {
            parent: card.id,
            name: label + "数值",
            x: 20,
            y: 54,
            w: 202,
            h: 40,
            text: val,
            font: 28,
            weight: 700,
            ink: SKETCH_INK,
          }),
          layer("text", {
            parent: card.id,
            name: label + "变化",
            x: 20,
            y: 102,
            w: 202,
            h: 24,
            text: "较昨日 " + delta,
            font: 13,
            weight: 600,
            ink: SKETCH_ACCENT,
          }),
        ];
      });
    },
  );
}

function buildTable(): Layer[] {
  return group(
    "数据表格",
    760,
    300,
    {
      radius: 16,
      note: "结构化列表表格，含表头、筛选栏与数据行，支持分页与行操作。",
    },
    (p) => [
      layer("frame", {
        parent: p,
        name: "表头栏",
        x: 0,
        y: 0,
        w: 760,
        h: 48,
        fill: SKETCH_SOFT,
        stroke: SKETCH_STROKE,
        border: 1,
        radius: 0,
      }),
      layer("text", {
        parent: p,
        name: "表头列",
        x: 20,
        y: 12,
        w: 720,
        h: 24,
        text: "名称                 状态                 负责人                 更新时间                 操作",
        font: 14,
        weight: 600,
        ink: SKETCH_MUTED,
      }),
      layer("list", {
        parent: p,
        name: "表格行",
        x: 16,
        y: 62,
        w: 728,
        h: 222,
        border: 0,
        fill: "transparent",
        props: {
          options: [
            "太初官网改版 · 进行中 · 2 分钟前",
            "管理后台权限 · 待评审 · 1 小时前",
            "移动端适配稿 · 已完成 · 昨天",
            "设计规范同步 · 进行中 · 3 天前",
          ],
        },
      }),
    ],
  );
}

function buildDrawer(): Layer[] {
  return group(
    "侧边抽屉",
    400,
    640,
    {
      radius: 18,
      note: "右侧滑出抽屉，用于详情查看或表单编辑，不中断当前列表上下文。",
    },
    (p) => [
      layer("text", {
        parent: p,
        name: "抽屉标题",
        x: 24,
        y: 24,
        w: 280,
        h: 32,
        text: "详情编辑",
        font: 20,
        weight: 700,
        ink: SKETCH_INK,
      }),
      layer("button", {
        parent: p,
        name: "关闭抽屉",
        x: 344,
        y: 22,
        w: 36,
        h: 36,
        text: "",
        icon: "x",
        fill: SKETCH_SOFT,
        ink: SKETCH_INK,
        radius: 10,
      }),
      layer("input", {
        parent: p,
        name: "名称输入",
        x: 24,
        y: 84,
        w: 352,
        h: 46,
        text: "请输入名称…",
      }),
      layer("input", {
        parent: p,
        name: "说明输入",
        x: 24,
        y: 148,
        w: 352,
        h: 96,
        text: "补充描述或备注…",
      }),
      layer("button", {
        parent: p,
        name: "取消按钮",
        x: 172,
        y: 572,
        w: 96,
        h: 44,
        text: "取消",
        fill: SKETCH_SOFT,
        ink: SKETCH_INK,
        font: 15,
        radius: 10,
      }),
      layer("button", {
        parent: p,
        name: "保存按钮",
        x: 280,
        y: 572,
        w: 96,
        h: 44,
        text: "保存",
        fill: SKETCH_ACCENT,
        ink: "#ffffff",
        font: 15,
        radius: 10,
      }),
    ],
  );
}

function buildToast(): Layer[] {
  return group(
    "提示框",
    320,
    60,
    {
      radius: 14,
      fill: "#1f2333",
      stroke: "#34394f",
      border: 1,
      note: "轻量操作反馈提示，3 秒后自动消失。",
    },
    (p) => [
      layer("text", {
        parent: p,
        name: "提示文案",
        x: 20,
        y: 17,
        w: 220,
        h: 26,
        text: "已保存到本地草稿",
        font: 15,
        weight: 500,
        ink: "#ffffff",
      }),
      layer("button", {
        parent: p,
        name: "撤销操作",
        x: 246,
        y: 13,
        w: 60,
        h: 34,
        text: "撤销",
        fill: "#ffffff1f",
        ink: "#c9bdff",
        font: 13,
        radius: 8,
      }),
    ],
  );
}

function pageBoard(
  title: string,
  brief: string,
  layers: Layer[],
  width = 1440,
  height = 900,
): Board {
  return {
    ...blank(),
    title,
    brief,
    width,
    height,
    background: "#f8f9fd",
    layers,
  };
}

function offsetLayers(list: Layer[], dx: number, dy: number): Layer[] {
  return list.map((n) =>
    n.parent == null ? { ...n, x: n.x + dx, y: n.y + dy } : n,
  );
}

function buildHomePage(): Board {
  const nav = layer("frame", {
    name: "顶部导航",
    x: 48,
    y: 28,
    w: 1344,
    h: 64,
    fill: SKETCH_BG,
    stroke: SKETCH_STROKE,
    border: 1,
    radius: 16,
    flow: "row",
    gap: 16,
  });
  const hero = group(
    "首屏介绍",
    1344,
    340,
    { x: 48, y: 116, radius: 22, note: "主标题、核心价值说明与主次行动按钮。" },
    (p) => [
      layer("text", {
        parent: p,
        name: "主标题",
        x: 56,
        y: 68,
        w: 640,
        h: 56,
        text: "一两分钟搭好产品页面骨架",
        font: 40,
        weight: 700,
        ink: SKETCH_INK,
      }),
      layer("text", {
        parent: p,
        name: "副标题",
        x: 56,
        y: 138,
        w: 600,
        h: 54,
        text: "先用简笔组件快速布局并写清交互意图，再直接交给 AI 实现完整前端页面。",
        font: 18,
        weight: 400,
        ink: SKETCH_MUTED,
      }),
      layer("button", {
        parent: p,
        name: "主行动按钮",
        x: 56,
        y: 222,
        w: 156,
        h: 50,
        text: "开始搭建",
        fill: SKETCH_ACCENT,
        ink: "#ffffff",
        radius: 12,
        font: 16,
      }),
      layer("button", {
        parent: p,
        name: "次行动按钮",
        x: 228,
        y: 222,
        w: 140,
        h: 50,
        text: "查看示例",
        fill: SKETCH_SOFT,
        ink: SKETCH_INK,
        radius: 12,
        font: 16,
      }),
      layer("media", {
        parent: p,
        name: "首屏主视觉",
        x: 780,
        y: 36,
        w: 512,
        h: 268,
        text: "产品界面预览区",
        radius: 16,
      }),
    ],
  );
  const cards = [0, 1, 2].flatMap((i) =>
    offsetLayers(buildCard(), 48 + i * 456, 488).map((n) =>
      n.parent == null ? { ...n, w: 432, h: 256 } : n,
    ),
  );
  return pageBoard(
    "首页",
    "产品落地首页：顶部导航 + 首屏核心卖点与主视觉 + 三列特性卡片。",
    [
      nav,
      layer("text", {
        parent: nav.id,
        name: "站点名",
        x: 24,
        y: 18,
        w: 160,
        h: 28,
        text: "太初 · Archē",
        font: 18,
        weight: 700,
      }),
      layer("button", {
        parent: nav.id,
        name: "立即体验",
        x: 1180,
        y: 12,
        w: 132,
        h: 40,
        text: "立即体验",
        fill: SKETCH_ACCENT,
        ink: "#ffffff",
        radius: 10,
        font: 15,
      }),
      ...hero,
      ...cards,
    ],
  );
}

function buildAdminPage(): Board {
  const sidebar = offsetLayers(buildSidebar(), 24, 24).map((n) =>
    n.parent == null ? { ...n, h: 852 } : n,
  );
  const header = group(
    "页面顶栏",
    1148,
    68,
    { x: 268, y: 24, radius: 16 },
    (p) => [
      layer("text", {
        parent: p,
        name: "当前页标题",
        x: 24,
        y: 20,
        w: 220,
        h: 28,
        text: "数据概览",
        font: 20,
        weight: 700,
      }),
      layer("input", {
        parent: p,
        name: "搜索框",
        x: 700,
        y: 12,
        w: 280,
        h: 44,
        text: "搜索项目或成员…",
      }),
      layer("button", {
        parent: p,
        name: "新建按钮",
        x: 996,
        y: 12,
        w: 128,
        h: 44,
        text: "新建项目",
        icon: "plus",
        fill: SKETCH_ACCENT,
        ink: "#ffffff",
        radius: 10,
        font: 15,
      }),
    ],
  );
  const stats = offsetLayers(buildStats(), 268, 116);
  const table = offsetLayers(buildTable(), 268, 288).map((n) =>
    n.parent == null ? { ...n, w: 1148, h: 588 } : n,
  );
  return pageBoard(
    "管理后台",
    "经典后台布局：左侧导航栏 + 顶栏搜索与新建操作 + 关键统计指标 + 主数据表格。",
    [...sidebar, ...header, ...stats, ...table],
  );
}

function buildSettingsPage(): Board {
  const sidebar = offsetLayers(buildSidebar(), 24, 24).map((n) =>
    n.parent == null ? { ...n, h: 852 } : n,
  );
  const panel = group(
    "设置表单",
    860,
    720,
    { x: 300, y: 76, radius: 20, note: "分组配置表单，宽屏双列、窄屏单列排布。" },
    (p) => [
      layer("text", {
        parent: p,
        name: "设置标题",
        x: 32,
        y: 28,
        w: 300,
        h: 34,
        text: "基础设置",
        font: 24,
        weight: 700,
      }),
      layer("input", {
        parent: p,
        name: "工作空间名称",
        x: 32,
        y: 92,
        w: 380,
        h: 48,
        text: "工作空间名称",
      }),
      layer("input", {
        parent: p,
        name: "通知邮箱",
        x: 444,
        y: 92,
        w: 380,
        h: 48,
        text: "通知邮箱",
      }),
      layer("SegmentedControl", {
        parent: p,
        name: "外观模式",
        x: 32,
        y: 172,
        w: 320,
        h: 46,
        props: { options: ["浅色", "深色", "跟随系统"], active: 0 },
      }),
      layer("list", {
        parent: p,
        name: "偏好开关项",
        x: 32,
        y: 248,
        w: 792,
        h: 240,
        props: {
          options: [
            "开启自动保存本地草稿",
            "显示画布点阵网格与智能参考线",
            "导出 Markdown 时附带组件技术说明",
          ],
        },
      }),
      layer("button", {
        parent: p,
        name: "保存设置",
        x: 688,
        y: 644,
        w: 136,
        h: 46,
        text: "保存更改",
        fill: SKETCH_ACCENT,
        ink: "#ffffff",
        radius: 12,
        font: 15,
      }),
    ],
  );
  return pageBoard(
    "设置页",
    "左侧导航 + 主配置表单区，包含基础信息输入、主题切换、开关列表与底部保存按钮。",
    [...sidebar, ...panel],
  );
}

function buildLoginPage(): Board {
  const card = group(
    "登录卡片",
    440,
    460,
    { x: 500, y: 220, radius: 22, note: "居中登录表单卡片，支持账号密码与快捷登录。" },
    (p) => [
      layer("text", {
        parent: p,
        name: "欢迎标题",
        x: 40,
        y: 44,
        w: 360,
        h: 38,
        text: "登录太初工作台",
        font: 26,
        weight: 700,
        align: "center",
      }),
      layer("text", {
        parent: p,
        name: "登录副标题",
        x: 40,
        y: 90,
        w: 360,
        h: 24,
        text: "输入账号信息以继续编辑你的产品草图",
        font: 14,
        ink: SKETCH_MUTED,
        align: "center",
      }),
      layer("input", {
        parent: p,
        name: "邮箱或手机号",
        x: 40,
        y: 148,
        w: 360,
        h: 48,
        text: "邮箱 / 手机号",
      }),
      layer("input", {
        parent: p,
        name: "密码输入",
        x: 40,
        y: 214,
        w: 360,
        h: 48,
        text: "请输入密码",
      }),
      layer("button", {
        parent: p,
        name: "登录按钮",
        x: 40,
        y: 292,
        w: 360,
        h: 50,
        text: "立即登录",
        fill: SKETCH_ACCENT,
        ink: "#ffffff",
        radius: 12,
        font: 16,
      }),
      layer("text", {
        parent: p,
        name: "注册提示",
        x: 40,
        y: 368,
        w: 360,
        h: 24,
        text: "还没有账号？立即注册",
        font: 14,
        ink: SKETCH_ACCENT,
        align: "center",
      }),
    ],
  );
  return pageBoard(
    "登录页",
    "极简居中登录页：标题说明 + 账号密码输入框 + 主登录按钮 + 注册引导。",
    card,
  );
}

export const v3Categories: { id: V3CategoryId; label: string }[] = [
  { id: "basic", label: "基础" },
  { id: "nav", label: "导航" },
  { id: "content", label: "内容" },
  { id: "page", label: "页面" },
  { id: "overlay", label: "浮层" },
];

export const v3Items: V3CatalogItem[] = [
  // 基础
  { id: "frame", name: "容器", category: "basic", tags: "容器 box frame 区块 卡片", hint: "自由或自动排列容器", legacyAsset: "frame" },
  { id: "text", name: "文字", category: "basic", tags: "文字 标题 段落 text copy", hint: "标题或正文说明", legacyAsset: "text" },
  { id: "button", name: "按钮", category: "basic", tags: "按钮 button cta 操作", hint: "主操作或次级按钮", legacyAsset: "button" },
  { id: "input", name: "输入框", category: "basic", tags: "输入框 搜索 表单 input field", hint: "文本或搜索输入", legacyAsset: "input" },
  { id: "divider", name: "分割线", category: "basic", tags: "分割线 divider 线 分隔", hint: "横向或纵向区域分隔", build: buildDivider },

  // 导航
  { id: "navbar", name: "顶栏", category: "nav", tags: "顶栏 顶部导航 navbar header", hint: "宽形态顶栏，拉窄可转侧栏", legacyAsset: "navbar" },
  { id: "sidebar", name: "侧栏", category: "nav", tags: "侧栏 侧边导航 sidebar menu", hint: "纵向侧边导航菜单", build: buildSidebar },
  { id: "tabs", name: "标签栏", category: "nav", tags: "标签栏 分段 tabs segmented", hint: "多视图切换标签", build: buildTabs },
  { id: "toolbar", name: "工具栏", category: "nav", tags: "工具栏 toolbar 操作栏", hint: "随宽高自动切换横纵排列", legacyAsset: "toolbar" },

  // 内容
  { id: "card", name: "卡片", category: "content", tags: "卡片 信息卡 图文 card", hint: "图文并排或上下排列卡片", build: buildCard },
  { id: "list", name: "列表", category: "content", tags: "列表 list 选项 条目", hint: "结构化条目列表", legacyAsset: "list" },
  { id: "stats", name: "统计模块", category: "content", tags: "统计 指标 kpi 数据 stats", hint: "多列核心指标卡片组", build: buildStats },
  { id: "table", name: "表格", category: "content", tags: "表格 数据表 table grid", hint: "含表头与行数据的列表表格", build: buildTable },

  // 页面
  { id: "homePage", name: "首页", category: "page", tags: "首页 落地页 home landing", hint: "顶栏 + 首屏 + 三列卡片", isPage: true, page: buildHomePage },
  { id: "adminPage", name: "管理后台", category: "page", tags: "管理后台 dashboard admin 控制台", hint: "侧栏 + 指标 + 数据表格", isPage: true, page: buildAdminPage },
  { id: "settingsPage", name: "设置页", category: "page", tags: "设置 配置 表单 settings", hint: "侧栏 + 分组配置表单", isPage: true, page: buildSettingsPage },
  { id: "loginPage", name: "登录页", category: "page", tags: "登录 注册 认证 login auth", hint: "居中登录表单卡片", isPage: true, page: buildLoginPage },

  // 浮层
  { id: "confirm", name: "弹窗", category: "overlay", tags: "弹窗 对话框 modal dialog confirm", hint: "居中确认或表单弹窗", legacyAsset: "confirm" },
  { id: "drawer", name: "抽屉", category: "overlay", tags: "抽屉 侧滑 drawer sheet", hint: "右侧滑出详情或编辑抽屉", build: buildDrawer },
  { id: "toast", name: "提示框", category: "overlay", tags: "提示 通知 轻提示 toast snackbar", hint: "轻量状态反馈条", build: buildToast },
];

export const v3ById = new Map<V3WireId, V3CatalogItem>(
  v3Items.map((item) => [item.id, item]),
);

export const v3PageTemplates = v3Items.filter((item) => item.isPage && item.page);

export function searchV3Items(query: string): V3CatalogItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return v3Items;
  return v3Items.filter(
    (item) =>
      item.name.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q) ||
      item.tags.toLowerCase().includes(q) ||
      item.hint.toLowerCase().includes(q),
  );
}
