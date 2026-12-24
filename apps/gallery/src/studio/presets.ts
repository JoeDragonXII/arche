import {buildAdminPage,buildDetailPage,buildListPage,buildLoginPage,buildSettingsPage,buildWizardPage} from './templates'
import { blank, effectDefaults, example, layer, titleOf, uid } from "./catalog";
import {
  absolute,
  bounds,
  clamp,
  find,
  frameAt,
  isLocked,
  round,
} from "./tree";
import { reflow } from "./flow";
import type { Board, Item, Layer, XY } from "./schema";

type Block = Layer[];
type Style = Partial<Layer>;
const purple = "#6549e7",
  ink = "#202139",
  muted = "#717488",
  soft = "#f1efff";
const light = { ink: purple, fill: soft };
const plain = { ink, fill: "transparent" };
const outline = { ink, fill: "#ffffff", border: 1, stroke: "#dbddea" };
function label(
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  font: number,
  style: Style = {},
) {
  return layer("text", { name: text, text, x, y, w, h, font, ink, ...style });
}
function button(
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  style: Style = {},
) {
  return layer("button", {
    name: text,
    text,
    x,
    y,
    w,
    h,
    font: 16,
    radius: 10,
    fill: purple,
    ...style,
  });
}
function icon(
  name: string,
  key: Layer["icon"],
  x: number,
  y: number,
  size = 44,
  style: Style = {},
) {
  return button("", x, y, size, size, {
    ...plain,
    name,
    icon: key,
    font: 18,
    ...style,
  });
}
// The first layer is the root. Children keep their local coordinates when nested.
function block(
  name: string,
  w: number,
  h: number,
  children: (Layer | Block)[],
  style: Style = {},
): Block {
  const root = layer("frame", { name, w, h, ...style });
  const layers = [
    root,
    ...children.flat().map((n) => (n.parent ? n : { ...n, parent: root.id })),
  ];
  return root.flow ? reflow({ ...blank(), layers }).layers : layers;
}
function at(group: Block, x: number, y: number): Block {
  return [{ ...group[0], x, y }, ...group.slice(1)];
}
function page(
  title: string,
  brief: string,
  background: string,
  ...groups: Block[]
): Board {
  return { ...blank(), title, brief, background, layers: groups.flat() };
}
function nav() {
  return block(
    "顶部导航",
    1248,
    84,
    [
      icon("品牌图标", "sparkles", 22, 20, 44, {
        fill: purple,
        ink: "#ffffff",
        font: 22,
        radius: 14,
      }),
      label("品牌", 78, 18, 84, 48, 24, { weight: 700, align: "center" }),
      ...["首页", "产品", "资源", "关于"].map((t, i) =>
        button(
          t,
          420 + i * 102,
          20,
          92,
          44,
          i ? plain : { ...light, spacerBefore: true },
        ),
      ),
      button("登录", 1014, 20, 80, 44, { ...plain, spacerBefore: true }),
      button("主操作", 1106, 20, 120, 44),
    ],
    { radius: 18, flow: "auto" },
  );
}
const coverStyle: Style = {
  flow: "auto",
  layout: "hero",
  border: 0,
  fill: "#191835",
  effects: {
    AuroraBackground: {
      ...effectDefaults.AuroraBackground,
      palette: "iris",
      intensity: 0.46,
    },
  },
};
function hero() {
  return block(
    "首屏横幅",
    1248,
    454,
    [
      label("ORBIT    /    STUDIO", 64, 82, 490, 28, 17, {
        slot: "eyebrow",
        weight: 600,
        ink: "#c7c6ff",
      }),
      label("让灵感动起来", 60, 128, 700, 100, 72, {
        slot: "headline",
        ink: "#ffffff",
        weight: 700,
      }),
      label("自由组合组件与动效，实时预览你的设计。", 64, 240, 686, 48, 23, {
        slot: "subhead",
        ink: "#e9e7ff",
        weight: 400,
      }),
      button("开始创作", 64, 322, 172, 56, {
        slot: "start",
        ink: "#251e54",
        fill: "#ffffff",
        font: 19,
        icon: "arrow",
      }),
      button("查看演示", 254, 322, 172, 56, {
        slot: "demo",
        fill: "#433785",
        font: 19,
        icon: "play",
      }),
      layer("StatusOrb", {
        slot: "visual",
        x: 840,
        y: 68,
        w: 318,
        h: 318,
        mode: "dark",
      }),
    ],
    { ...coverStyle, radius: 30 },
  );
}
function features() {
  const data = [
    ["组件", "模块自由拼搭", "grid"],
    ["动效", "实时调整参数", "sparkles"],
    ["交付", "一键导出样稿", "share"],
  ] as const;
  return block(
    "功能三栏",
    1248,
    184,
    data.map(([title, sub, key], i) =>
      at(
        block(
          title,
          400,
          184,
          [
            icon(title, key, 26, 26, 50, {
              ...light,
              font: 22,
              radius: 14,
            }),
            label(title, 26, 86, 340, 40, 26),
            label(sub, 26, 132, 334, 28, 17, {
              ink: muted,
              weight: 400,
            }),
          ],
          { radius: 20 },
        ),
        i * 424,
        0,
      ),
    ),
    { fill: "transparent", border: 0 },
  );
}
function actionBar() {
  return block(
    "操作工具栏",
    682,
    76,
    [
      label("项目", 24, 16, 56, 44, 21, { align: "center" }),
      icon("搜索", "search", 288, 16, 44, { spacerBefore: true }),
      icon("筛选", "filter", 338, 16, 44, { toggle: true }),
      button("导出", 398, 16, 108, 44, { ...outline, icon: "download" }),
      button("新建项目", 518, 16, 144, 44, { icon: "plus" }),
    ],
    { radius: 16, flow: "auto" },
  );
}
function formatBar() {
  return block(
    "编辑工具栏",
    392,
    64,
    [
      icon("撤销", "undo", 10, 10),
      icon("重做", "redo", 56, 10),
      layer("frame", {
        name: "分隔线",
        divider: true,
        x: 110,
        y: 18,
        w: 1,
        h: 28,
        radius: 0,
        border: 0,
        fill: "#dedfea",
      }),
      icon("粗体", "bold", 122, 10, 44, { toggle: true }),
      icon("斜体", "italic", 168, 10, 44, { toggle: true }),
      icon("下划线", "underline", 214, 10, 44, { toggle: true }),
      button("完成", 298, 10, 84, 44, { icon: "check" }),
    ],
    { radius: 15, flow: "auto" },
  );
}
function mobileBar() {
  return block(
    "移动底栏",
    390,
    78,
    ["home", "grid", "plus", "heart", "user"].map((k, i) =>
      icon(
        ["首页", "发现", "创建", "喜欢", "我的"][i],
        k as Layer["icon"],
        19 + i * 75,
        13,
        52,
        i === 2
          ? { fill: purple, ink: "#ffffff", radius: 18, font: 23 }
          : { ink: i ? muted : purple, toggle: i === 3 },
      ),
    ),
    { radius: 24, flow: "auto" },
  );
}
function pagination() {
  return block(
    "分页栏",
    268,
    56,
    [
      icon("上一页", "left", 6, 8, 40),
      ...["1", "2", "3"].map((t, i) =>
        button(t, 48 + i * 44, 8, 40, 40, i ? plain : light),
      ),
      icon("下一页", "right", 220, 8, 40),
    ],
    { radius: 14, flow: "auto" },
  );
}
function callToAction() {
  return block(
    "行动横幅",
    860,
    136,
    [
      label("准备好开始了吗？", 36, 29, 524, 76, 32, {
        slot: "question",
        ink: "#ffffff",
      }),
      button("立即开始", 648, 40, 170, 56, {
        ...light,
        slot: "action",
        icon: "arrow",
      }),
    ],
    {
      fill: "#252342",
      flow: "auto",
      layout: "cta",
      border: 0,
      effects: { BeamCard: { ...effectDefaults.BeamCard } },
    },
  );
}
function profile() {
  return block(
    "用户卡片",
    380,
    226,
    [
      icon("头像", "user", 26, 26, 66, {
        ...light,
        slot: "avatar",
        radius: 33,
        font: 28,
      }),
      label("林一", 110, 28, 226, 34, 23, { slot: "userName" }),
      label("产品设计师", 110, 65, 220, 24, 16, {
        slot: "role",
        ink: muted,
        weight: 400,
      }),
      button("关注", 26, 144, 208, 54, { slot: "follow", icon: "plus" }),
      button("分享", 246, 144, 108, 54, {
        ...outline,
        slot: "share",
        icon: "share",
      }),
    ],
    { flow: "auto", layout: "profile" },
  );
}
function confirm() {
  return block(
    "确认弹窗",
    440,
    238,
    [
      label("删除项目？", 28, 26, 300, 44, 24, { slot: "prompt" }),
      icon("关闭", "x", 370, 26, 44, { slot: "close" }),
      label("删除后无法恢复。", 28, 83, 370, 36, 17, {
        slot: "detail",
        weight: 400,
        ink: muted,
      }),
      button("取消", 178, 164, 110, 46, { ...outline, slot: "cancel" }),
      button("删除", 300, 164, 110, 46, {
        slot: "accept",
        fill: "#cf3852",
        icon: "trash",
      }),
    ],
    { flow: "auto", layout: "confirm" },
  );
}
function status() {
  return block(
    "任务进度",
    480,
    238,
    [
      layer("StatusOrb", {
        slot: "indicator",
        x: 24,
        y: 26,
        w: 70,
        h: 70,
        mode: "dark",
      }),
      label("同步中", 110, 36, 234, 44, 24, { slot: "state", ink: "#ffffff" }),
      icon("设置", "settings", 404, 36, 44, {
        slot: "settings",
        ink: "#cecafa",
      }),
      layer("QuantumProgress", {
        slot: "progress",
        x: 24,
        y: 124,
        w: 432,
        h: 84,
        radius: 14,
      }),
    ],
    { fill: "#181829", border: 0, flow: "auto", layout: "status" },
  );
}
// Both bars use the same editable controls as the library tiles.
function studioHome() {
  const [tools, ...actions] = actionBar();
  const [bar, ...icons] = formatBar();
  const art = block(
    "主视觉",
    844,
    480,
    [
      label("ORBIT    /    STUDIO", 54, 76, 360, 24, 14, {
        slot: "eyebrow",
        ink: "#c7c6ff",
      }),
      label("让灵感动起来", 50, 141, 468, 86, 54, {
        slot: "headline",
        ink: "#ffffff",
        weight: 700,
      }),
      button("开始创作", 54, 318, 142, 52, {
        slot: "start",
        icon: "arrow",
        ink: "#241c53",
        fill: "#ffffff",
      }),
      button("查看演示", 210, 318, 142, 52, {
        slot: "demo",
        icon: "play",
        fill: "#423784",
      }),
      layer("StatusOrb", {
        slot: "visual",
        x: 522,
        y: 111,
        w: 258,
        h: 258,
        mode: "dark",
      }),
    ],
    { ...coverStyle, radius: 24 },
  );
  const board = page(
    "创作首页",
    "顶部放项目操作，左侧放编辑按钮，工具栏随形状切换排列方向。",
    "#f3f4fb",
    [{ ...tools, x: 48, y: 46, w: 984 }, ...actions],
    [{ ...bar, x: 48, y: 148, w: 114, h: 480 }, ...icons],
    at(art, 188, 148),
  );
  return reflow({ ...board, width: 1080, height: 675 });
}
function dashboard() {
  const card = layer("MapCard", {
    name: "节点地图",
    x: 0,
    y: 0,
    w: 744,
    h: 626,
    radius: 24,
    mode: "dark",
  });
  card.props.projection = "globe";
  const chart = layer("MetricCard", {
    name: "请求趋势",
    x: 0,
    y: 0,
    w: 480,
    h: 264,
    text: "请求数",
  });
  chart.props.unit = "次";
  return page(
    "数据首页",
    "查看全球节点、请求趋势和同步进度。",
    "#f0f2f9",
    at(nav(), 96, 54),
    at([card], 96, 180),
    at([chart], 864, 180),
    at(status(), 864, 468),
    [
      button("查看报告", 864, 732, 480, 74, {
        icon: "arrow",
        font: 20,
        radius: 18,
      }),
    ],
  );
}

type Section = "首页" | "工具栏" | "按钮" | "模块";
function preset(
  section: Section,
  title: string,
  tags: string,
  make: () => Block,
) {
  return {
    section,
    title,
    tags,
    make,
    page: undefined as undefined | (() => Board),
  };
}
function home(title: string, build: () => Board) {
  return {
    ...preset("首页", title, "home page landing 首页 模板", () => {
      const d = build();
      return block(title, d.width, d.height, d.layers, {
        fill: d.background,
        radius: 0,
        border: 0,
      });
    }),
    page: build,
  };
}
function action(title: string, text: string, style: Style = {}, w = 148) {
  return preset("按钮", title, "button " + text, () => [
    button(text, 0, 0, w, 52, { name: title, ...style }),
  ]);
}
const wrapStyle: Style = { flow: "auto", layout: "wrap", gap: 12, radius: 16 };
function navGroup(side: boolean) {
  return block(
    side ? "侧边导航" : "标签栏",
    side ? 204 : 416,
    side ? 520 : 64,
    ["首页", "项目", "成员", "设置"].map((name, i) =>
      button(name, 0, 0, side ? 164 : 92, 44, i ? plain : light),
    ),
    { flow: "auto", gap: 8 },
  );
}
function form(login = false) {
  const fields = login ? ["邮箱", "密码"] : ["姓名", "昵称", "邮箱", "手机"];
  return block(
    login ? "登录" : "表单",
    login ? 352 : 684,
    login ? 240 : 212,
    [
      ...fields.map((name) => layer("input", { name, text: name, w: 320 })),
      button(login ? "登录" : "保存", 0, 0, 320, 48),
    ],
    wrapStyle,
  );
}
function statistics() {
  return block(
    "统计模块",
    900,
    176,
    ["浏览量", "访问人数", "订单"].map((text, i) =>
      block(
        text,
        274,
        140,
        [
          label(text, 0, 0, 220, 28, 16, { ink: muted }),
          label(["3,512", "1,320", "162"][i], 0, 0, 220, 48, 32),
        ],
        { ...wrapStyle, flow: "column" },
      ),
    ),
    { ...wrapStyle, border: 0, fill: "transparent" },
  );
}
function table() {
  return block(
    "表格",
    900,
    304,
    [
      ["项目", "负责人", "状态"],
      ["首页", "林然", "已完成"],
      ["详情", "陈宁", "进行中"],
      ["设置", "周凡", "待开始"],
    ].map((cells, i) =>
      block(
        i ? "数据行" : "表头",
        856,
        56,
        cells.map((text) =>
          label(text, 0, 0, 248, 28, 16, { weight: i ? 400 : 600 }),
        ),
        {
          flow: "row",
          gap: 12,
          border: 0,
          radius: 8,
          fill: i ? "#ffffff" : soft,
        },
      ),
    ),
    { ...wrapStyle, flow: "column" },
  );
}
export const presets = {
  divider: preset("模块", "分割线", "divider line 分隔线", () =>
    block("分割线", 256, 1, [], {
      divider: true,
      radius: 0,
      border: 0,
      fill: "#c8cde0",
    }),
  ),
  sidebar: preset("工具栏", "侧边导航", "sidebar 侧栏 菜单", () =>
    navGroup(true),
  ),
  tabs: preset("工具栏", "标签栏", "tabs 导航", () => navGroup(false)),
  actions: preset("按钮", "按钮组", "actions button", () =>
    block(
      "按钮组",
      320,
      80,
      [button("取消", 0, 0, 132, 44, outline), button("确认", 0, 0, 132, 44)],
      { ...wrapStyle, border: 0, fill: "transparent" },
    ),
  ),
  table: preset("模块", "表格", "table 数据", table),
  statCard: preset("模块", "统计卡片", "metric number 数据", () =>
    block("统计卡片", 250, 140, [
      label("访问人数", 0, 0, 210, 28, 16, {ink:muted,widthMode:"fill"}),
      label("1,320", 0, 0, 210, 48, 32, {widthMode:"fill"}),
    ], {...wrapStyle,flow:"column",variant:"metric",gap:4,padding:12}),
  ),
  stats: preset("模块", "统计模块", "stats 数据 卡片", statistics),
  form: preset("模块", "表单", "form 输入", () => form()),
  info: preset("模块", "信息卡片", "card 图文", () =>
    block(
      "信息卡片",
      456,
      180,
      [
        layer("media", { w: 180, h: 144 }),
        label("内容标题", 0, 0, 204, 48, 22),
      ],
      wrapStyle,
    ),
  ),
  drawer: preset("模块", "抽屉", "drawer 侧滑", () =>
    block(
      "抽屉",
      400,
      600,
      [
        label("编辑资料", 0, 0, 320, 56, 24),
        ...["昵称", "邮箱", "签名"].map((text) =>
          layer("input", { name: text, text }),
        ),
        button("完成", 0, 0, 320, 48),
      ],
      { ...wrapStyle, flow: "column" },
    ),
  ),
  toast: preset("模块", "提示框", "toast 消息", () =>
    block(
      "提示框",
      244,
      68,
      [
        icon("完成", "check", 0, 0, 32, light),
        label("操作成功", 0, 0, 128, 32, 16),
      ],
      { flow: "auto", gap: 12 },
    ),
  ),
  admin: home("管理后台",buildAdminPage),
  listBoard: home("列表工作台",buildListPage),
  detailSplit: home("详情分栏",buildDetailPage),
  stepWizard: home("分步表单",buildWizardPage),
  settings: home("设置页",buildSettingsPage),
  login: home("登录页",buildLoginPage),
  studio: home("创作首页", studioHome),
  landing: home("产品首页", () =>
    page(
      "产品首页",
      "顶部导航、主视觉与三项功能入口。",
      "#f3f4fb",
      at(nav(), 96, 42),
      at(hero(), 96, 156),
      at(features(), 96, 640),
    ),
  ),
  dashboard: home("数据首页", dashboard),
  twin: home("双卡片首页", example),
  toolbar: preset("工具栏", "空白工具栏", "toolbar 空白 横排 竖排 容器", () =>
    block("空白工具栏", 504, 76, [], { radius: 16, flow: "auto" }),
  ),
  navbar: preset("工具栏", "顶部导航", "toolbar navbar header 菜单", nav),
  operations: preset(
    "工具栏",
    "操作工具栏",
    "toolbar 搜索 筛选 导出 新建",
    actionBar,
  ),
  formatting: preset(
    "工具栏",
    "编辑工具栏",
    "toolbar 格式 加粗 斜体 撤销",
    formatBar,
  ),
  mobile: preset("工具栏", "移动底栏", "toolbar mobile 导航 标签", mobileBar),
  pages: preset("工具栏", "分页栏", "toolbar pagination 翻页", pagination),
  primary: action("主按钮", "立即开始"),
  secondary: action("次按钮", "稍后处理", light),
  outlined: action("描边按钮", "取消", outline),
  round: action("胶囊按钮", "下一步", { radius: 26, icon: "arrow", fill: ink }),
  create: action("新增按钮", "新建", { icon: "plus" }),
  download: action("下载按钮", "下载", { ...outline, icon: "download" }),
  danger: action("危险按钮", "删除", { icon: "trash", fill: "#ce3a51" }),
  link: action("文字按钮", "查看详情", {
    ...plain,
    icon: "arrow",
    ink: purple,
  }),
  like: action(
    "收藏按钮",
    "",
    { ...outline, icon: "heart", radius: 26, toggle: true, font: 20 },
    52,
  ),
  gear: action("设置按钮", "", { ...light, icon: "settings", font: 20 }, 52),
  banner: preset("模块", "首屏横幅", "hero 首页 banner", hero),
  benefits: preset("模块", "功能三栏", "features 首页 特性", features),
  cta: preset("模块", "行动横幅", "cta 首页 行动 引导", callToAction),
  account: preset("模块", "用户卡片", "profile 头像 关注", profile),
  confirm: preset("模块", "确认弹窗", "dialog modal 删除", confirm),
  task: preset("模块", "任务进度", "状态 量子 加载 progress", status),
};
export type Preset = keyof typeof presets;
export type SavedAsset = `saved:${string}`;
export const isSaved = (key: string): key is SavedAsset =>
  key.startsWith("saved:");
export type Asset = Item | Preset | SavedAsset;
export const presetKeys = Object.keys(presets) as Preset[];
export const isPreset = (key: string): key is Preset =>
  Object.hasOwn(presets, key);
export const assetName = (key: Asset) =>
  isSaved(key) ? "我的组合" : isPreset(key) ? presets[key].title : titleOf(key);

// Preserve the original controls on narrow boards. Tighten the gaps first,
// then try a column if there is room for it and the row still overflows.
function fitContainer(source: Block, width: number, height: number): Block {
  const [top, ...items] = source;
  if (!top.flow || (top.w <= width && top.h <= height)) return source;
  const fit = (w: number, h: number) =>
    reflow({ ...blank(), layers: [{ ...top, w, h }, ...items] }).layers;
  const row = fit(Math.min(width, top.w), Math.min(height, top.h));
  if (top.layout || row[0].w <= width || height <= width) return row;
  const column = fit(Math.min(width, top.h), Math.min(height, top.w));
  return column[0].w <= width && column[0].h <= height ? column : row;
}

export function insertPreset(
  doc: Board,
  key: Preset,
  selected?: Layer,
  point?: XY,
  rootOnly = false,
) {
  const preset = presets[key];
  const focus = selected && !isLocked(doc, selected) ? selected : undefined;
  const bar = focus?.flow ? focus : find(doc, focus?.parent);
  const acceptsClick = preset.section !== "工具栏" && preset.section !== "首页";
  const empty =
    focus?.kind === "frame" &&
    !focus.flow &&
    !focus.divider &&
    !doc.layers.some((n) => n.parent === focus.id);
  const parent = rootOnly
    ? undefined
    : point
      ? frameAt(doc, point)
      : acceptsClick && bar?.flow
        ? bar
        : empty
          ? focus
          : undefined;
  const area = parent ? absolute(doc, parent) : bounds(doc, []);
  const source = parent?.flow
    ? preset.make()
    : fitContainer(preset.make(), area.w, area.h);
  const top = source[0];
  // A toolbar grows around inserted controls, even if it currently looks narrow.
  const scale =
    parent?.flow || top.flow ? 1 : Math.min(1, area.w / top.w, area.h / top.h);
  const w = round(top.w * scale),
    h = round(top.h * scale);
  const slots = doc.layers.filter(
    (n) => n.parent === (parent?.id ?? null) && !n.hidden,
  );
  let x = point ? point.x - area.x - w / 2 : (area.w - w) / 2;
  let y = point
    ? point.y - area.y - h / 2
    : preset.section === "工具栏"
      ? key === "mobile"
        ? area.h - h - 24
        : 24
      : (area.h - h) / 2;
  if (!point && !parent?.flow) {
    const free = (a: number, b: number) =>
      a >= 0 &&
      b >= 0 &&
      a + w <= area.w &&
      b + h <= area.h &&
      !slots.some(
        (n) => n.x < a + w && n.y < b + h && n.x + n.w > a && n.y + n.h > b,
      );
    if (!free(x, y)) {
      // Prefer the nearest free space on the same row for repeated clicks.
      const nearby = slots.slice().reverse();
      const candidates = [
        ...nearby.flatMap((n) => [
          [n.x + n.w + 16, y],
          [n.x - w - 16, y],
        ]),
        ...nearby.flatMap((n) => [
          [x, n.y + n.h + 16],
          [x, n.y - h - 16],
        ]),
        [24, y],
        [x, 24],
        [24, 24],
        ...nearby.flatMap((n) => [
          [n.x + n.w + 16, n.y],
          [n.x, n.y + n.h + 16],
          [24, n.y + n.h + 16],
        ]),
      ];
      const available = candidates.find(([a, b]) => free(a, b));
      if (available) [x, y] = available;
    }
  }
  const ids = new Map(source.map((n) => [n.id, uid()]));
  const layers = source.map((n) => ({
    ...n,
    id: ids.get(n.id)!,
    parent: n.parent ? ids.get(n.parent)! : (parent?.id ?? null),
    x: round(n === top ? clamp(x, 0, Math.max(0, area.w - w)) : n.x * scale),
    y: round(n === top ? clamp(y, 0, Math.max(0, area.h - h)) : n.y * scale),
    w: Math.max(1, round(n.w * scale)),
    h: Math.max(1, round(n.h * scale)),
    font: Math.max(6, round(n.font * scale)),
    radius: round(n.radius * scale),
  }));
  return { layers, id: layers[0].id };
}
