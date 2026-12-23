import type {DesignDocument} from './document'
import type {Link} from './interactions'
import { blank, layer } from "./catalog";
import type { Board, Layer } from "./schema";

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

function buildCard(title:string,detail:string): Layer[] {
  return group(
    "信息卡片",
    360,
    240,
    {
      radius: 18,
      note: "展示功能名称与简要说明。",
    },
    (p) => [
      layer("media", {
        parent: p,
        name: "卡片封面",
        x: 16,
        y: 16,
        w: 400,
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
        text: title,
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
        text: detail,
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
      note: "按时间展示项目名称、状态和更新时间。",
    },
    (p) => [
      layer("frame", {
        parent: p,
        name: "表头栏",
        x: 0,
        y: 0,
        w: 1148,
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
        text: "项目动态",
        font: 14,
        weight: 600,
        ink: SKETCH_MUTED,
      }),
      layer("list", {
        parent: p,
        name: "表格行",
        x: 16,
        y: 62,
        w: 1116,
        h: 502,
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
        text: "新建项目",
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
        text: "快速搭建产品原型",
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
        text: "拼好页面，连接交互，交给 AI。",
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
  const cards = [
    ["搭建页面","拖入组件，调整尺寸与排列。"],
    ["连接交互","从组件拉线，定义点击后的去向。"],
    ["交付原型","导出离线演示和开发说明。"],
  ].flatMap(([title,detail],i) =>
    offsetLayers(buildCard(title,detail), 48 + i * 456, 488).map((n) =>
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
        name: "立即体验", spacerBefore:true,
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

export function buildAdminPage(): Board {
  const sidebar = offsetLayers(buildSidebar(), 24, 24).map((n) =>
    n.parent == null ? { ...n, h: 852, flow: undefined } :
    n.name==="项目入口"?{...n,fill:"#f1edff",ink:SKETCH_ACCENT}:
    n.name==="首页入口"?{...n,fill:"transparent",ink:SKETCH_INK}:n,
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
  const stats = offsetLayers(buildStats(), 268, 116).map(n =>
    n.parent == null ? {...n,w:1148} : n.kind==='frame' ? {...n,w:360} : n);
  const table = offsetLayers(buildTable(), 268, 288).map((n) =>
    n.parent == null ? { ...n, w: 1148, h: 588 } : n,
  );
  return pageBoard(
    "管理后台",
    "经典后台布局：左侧导航栏 + 顶栏搜索与新建操作 + 关键统计指标 + 主数据表格。",
    [...sidebar, ...header, ...stats, ...table],
  );
}

export function buildSettingsPage(): Board {
  const sidebar = offsetLayers(buildSidebar(), 24, 24).map((n) =>
    n.parent == null ? { ...n, h: 852, flow: undefined } :
    n.name==='设置入口'?{...n,fill:'#f1edff',ink:SKETCH_ACCENT}:
    n.name==='首页入口'?{...n,fill:'transparent' as const,ink:SKETCH_INK}:n,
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

export function buildLoginPage(): Board {
  const card = group(
    "登录卡片",
    440,
    460,
    { x: 500, y: 220, radius: 22, note: "原型只演示登录后的页面跳转。" },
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
        name: "返回首页",
        x: 40,
        y: 368,
        w: 360,
        h: 24,
        text: "返回首页",
        font: 14,
        ink: SKETCH_ACCENT,
        align: "center",
      }),
    ],
  );
  return pageBoard(
    "登录页",
    "居中显示登录表单，可返回首页。",
    card,
  );
}

// The example uses exactly the same page factories and links as user projects.
export function workflowExample(id:string):DesignDocument {
 const boards={
  home:buildHomePage(),login:buildLoginPage(),admin:buildAdminPage(),settings:buildSettingsPage(),
  drawer:pageBoard('新建项目','保存或取消后关闭抽屉。',buildDrawer(),400,640)
 }
 type Key=keyof typeof boards
 function bind(page:Key,name:string,action:Link['action'],target?:Key):Link{
  const layer=boards[page].layers.find(n=>n.name===name)!
  return {page,layer:layer.id,trigger:'click',action,target:action==='success'?layer.id:target}
 }
 const links=[
  bind('home','立即体验','jump','login'),bind('home','主行动按钮','jump','login'),
  bind('home','次行动按钮','jump','admin'),bind('login','登录按钮','jump','admin'),
  bind('login','返回首页','jump','home'),bind('admin','设置入口','jump','settings'),
  bind('admin','新建按钮','drawer','drawer'),bind('admin','首页入口','jump','home'),
  bind('settings','首页入口','jump','home'),bind('settings','项目入口','jump','admin'),
  bind('settings','保存设置','success'),bind('drawer','取消按钮','close'),
  bind('drawer','保存按钮','close'),bind('drawer','关闭抽屉','close')
 ]
 return {schema:2,id,title:'工作台原型',brief:'从首页进入后台，在侧栏切换设置，使用抽屉新建项目。',activePageId:'home',
  pages:Object.entries(boards).map(([id,board])=>({id,board})),links}
}

export function buildListPage(): Board {
 const header=group('顶部标题栏',1312,68,{x:64,y:40,radius:14,note:'页面标题与主操作入口。'},p=>[
  layer('text',{parent:p,name:'页面标题',x:24,y:16,w:240,h:36,text:'项目列表',font:24,weight:700,ink:SKETCH_INK}),
  layer('text',{parent:p,name:'统计说明',x:272,y:22,w:180,h:24,text:'共 24 条记录',font:14,ink:SKETCH_MUTED}),
  layer('button',{parent:p,name:'新建条目',x:1168,y:14,w:120,h:40,text:'新建项目',icon:'plus',fill:SKETCH_ACCENT,ink:'#ffffff',radius:10,font:14,required:true})
 ])
 const toolbar=group('搜索与筛选栏',1312,64,{x:64,y:124,radius:14,note:'关键字搜索、状态筛选与导出操作。'},p=>[
  layer('input',{parent:p,name:'搜索框',x:16,y:12,w:360,h:40,text:'搜索名称或负责人…',fill:SKETCH_SOFT,stroke:SKETCH_STROKE,border:1,radius:10,font:14,ink:SKETCH_MUTED}),
  layer('button',{parent:p,name:'状态筛选',x:392,y:12,w:116,h:40,text:'全部状态',icon:'filter',fill:SKETCH_BG,stroke:SKETCH_STROKE,border:1,radius:10,font:14,ink:SKETCH_INK}),
  layer('button',{parent:p,name:'时间筛选',x:520,y:12,w:116,h:40,text:'近 30 天',fill:SKETCH_BG,stroke:SKETCH_STROKE,border:1,radius:10,font:14,ink:SKETCH_INK}),
  layer('button',{parent:p,name:'重置筛选',x:1192,y:12,w:104,h:40,text:'重置',fill:'transparent',ink:SKETCH_MUTED,radius:10,font:14})
 ])
 const table=group('数据列表区',1312,540,{x:64,y:204,radius:16,note:'支持空状态、加载态与点击行进入详情页。',required:true},p=>[
  layer('text',{parent:p,name:'列表表头',x:24,y:18,w:1264,h:28,text:'名称 / 状态 / 负责人 / 更新时间',font:13,weight:600,ink:SKETCH_MUTED}),
  layer('list',{parent:p,name:'条目列表',x:20,y:52,w:1272,h:468,fill:SKETCH_BG,radius:10,font:14,ink:SKETCH_INK,
   props:{options:['官网改版 · 进行中 · 林舟 · 2 分钟前','设计规范同步 · 待评审 · 许安 · 1 小时前','移动端适配 · 已完成 · 陈默 · 昨天','权限中心重构 · 进行中 · 周宁 · 3 天前']}})
 ])
 const pager=group('底部分页栏',1312,56,{x:64,y:760,radius:14,note:'翻页与每页条数切换。'},p=>[
  layer('text',{parent:p,name:'页码说明',x:24,y:16,w:200,h:24,text:'第 1 / 4 页',font:13,ink:SKETCH_MUTED}),
  layer('button',{parent:p,name:'上一页',x:1084,y:10,w:96,h:36,text:'上一页',fill:SKETCH_SOFT,ink:SKETCH_INK,radius:9,font:13}),
  layer('button',{parent:p,name:'下一页',x:1192,y:10,w:96,h:36,text:'下一页',fill:SKETCH_ACCENT,ink:'#ffffff',radius:9,font:13})
 ])
 return {...blank(),title:'列表工作台',brief:'搜索筛选栏 + 数据列表（含空状态/加载态）+ 底部分页条，适合后台管理与内容检索页。',background:'#f8f9fd',layers:[...header,...toolbar,...table,...pager]}
}

export function buildDetailPage(): Board {
 const bar=group('详情顶栏',1312,68,{x:64,y:40,radius:14,note:'返回列表入口与当前对象的主次操作。'},p=>[
  layer('button',{parent:p,name:'返回列表',x:16,y:14,w:96,h:40,text:'返回',icon:'left',fill:SKETCH_SOFT,ink:SKETCH_INK,radius:10,font:14}),
  layer('text',{parent:p,name:'对象标题',x:128,y:16,w:520,h:36,text:'太初官网改版方案',font:22,weight:700,ink:SKETCH_INK}),
  layer('button',{parent:p,name:'编辑按钮',x:1060,y:14,w:104,h:40,text:'编辑',fill:SKETCH_BG,stroke:SKETCH_STROKE,border:1,radius:10,font:14,ink:SKETCH_INK}),
  layer('button',{parent:p,name:'分享按钮',x:1176,y:14,w:116,h:40,text:'分享',icon:'share',fill:SKETCH_ACCENT,ink:'#ffffff',radius:10,font:14,required:true})
 ])
 const main=group('主内容区',864,688,{x:64,y:128,radius:16,note:'核心展示内容、封面图占位与正文说明；窄屏自动铺满。',required:true},p=>[
  layer('media',{parent:p,name:'封面图占位',x:28,y:28,w:808,h:320,text:'封面 / 演示图区域',radius:12,fill:SKETCH_SOFT,stroke:SKETCH_STROKE,border:1,font:15,ink:SKETCH_MUTED}),
  layer('text',{parent:p,name:'内容小节标题',x:28,y:372,w:320,h:30,text:'方案概述与目标',font:18,weight:700,ink:SKETCH_INK}),
  layer('text',{parent:p,name:'正文占位',x:28,y:414,w:808,h:112,text:'在此补充核心业务背景、页面信息架构及交互约束说明，保持段落清晰易读。',font:15,ink:SKETCH_MUTED}),
  layer('list',{parent:p,name:'关联记录',x:28,y:538,w:808,h:124,fill:SKETCH_BG,radius:10,font:14,ink:SKETCH_INK,
   props:{options:['原型稿 v0.0.8 · 已提交评审','交互走查清单 · 3 项待确认']}})
 ])
 const side=group('右侧信息栏',424,688,{x:952,y:128,radius:16,note:'状态属性、负责人信息与最近动态；窄屏堆叠至主内容下方。'},p=>[
  layer('text',{parent:p,name:'属性标题',x:24,y:24,w:160,h:28,text:'基本信息',font:16,weight:700,ink:SKETCH_INK}),
  layer('list',{parent:p,name:'属性明细',x:24,y:64,w:376,h:216,fill:SKETCH_BG,radius:10,font:14,ink:SKETCH_INK,
   props:{options:['状态 · 进行中','负责人 · 林舟','优先级 · 高','更新时间 · 2026-12-23']}}),
  layer('text',{parent:p,name:'动态标题',x:24,y:308,w:160,h:28,text:'最近动态',font:16,weight:700,ink:SKETCH_INK}),
  layer('list',{parent:p,name:'动态时间线',x:24,y:348,w:376,h:308,fill:SKETCH_BG,radius:10,font:14,ink:SKETCH_INK,
   props:{options:['林舟 更新了页面标注 · 10 分钟前','许安 评论：建议合并筛选入口 · 1 小时前','陈默 完成了窄屏验收 · 昨天']}})
 ])
 return {...blank(),title:'详情分栏',brief:'左主内容 + 右侧属性与动态栏，适合工单、文档、方案或资源详情页。',background:'#f8f9fd',layers:[...bar,...main,...side]}
}

export function buildWizardPage(): Board {
 const card=group('分步向导卡片',760,640,{x:340,y:130,radius:20,note:'居中向导卡片：步骤条 + 当前步表单 + 上/下一步操作栏。',required:true},p=>[
  layer('text',{parent:p,name:'向导标题',x:44,y:36,w:420,h:36,text:'创建新项目',font:24,weight:700,ink:SKETCH_INK}),
  layer('text',{parent:p,name:'步骤指示',x:44,y:86,w:672,h:36,text:'① 基本信息   ———   ② 成员与权限   ———   ③ 确认创建',font:14,weight:600,ink:SKETCH_ACCENT,align:'center'}),
  layer('text',{parent:p,name:'名称标签',x:44,y:152,w:240,h:24,text:'项目名称',font:14,weight:600,ink:SKETCH_INK}),
  layer('input',{parent:p,name:'项目名称输入',x:44,y:184,w:672,h:48,text:'例如：客户端工作台改版',fill:SKETCH_SOFT,stroke:SKETCH_STROKE,border:1,radius:12,font:15,ink:SKETCH_MUTED}),
  layer('text',{parent:p,name:'标识标签',x:44,y:258,w:240,h:24,text:'项目简称',font:14,weight:600,ink:SKETCH_INK}),
  layer('input',{parent:p,name:'项目简称输入',x:44,y:290,w:672,h:48,text:'例如：arche-web',fill:SKETCH_SOFT,stroke:SKETCH_STROKE,border:1,radius:12,font:15,ink:SKETCH_MUTED}),
  layer('text',{parent:p,name:'描述标签',x:44,y:364,w:240,h:24,text:'目标说明（可选）',font:14,weight:600,ink:SKETCH_INK}),
  layer('input',{parent:p,name:'目标说明输入',x:44,y:396,w:672,h:108,text:'简述交付目标与关键约束…',fill:SKETCH_SOFT,stroke:SKETCH_STROKE,border:1,radius:12,font:15,ink:SKETCH_MUTED}),
  layer('button',{parent:p,name:'上一步按钮',x:44,y:552,w:120,h:46,text:'取消',fill:SKETCH_SOFT,ink:SKETCH_INK,radius:12,font:15}),
  layer('button',{parent:p,name:'下一步按钮',x:572,y:552,w:144,h:46,text:'下一步',icon:'arrow',fill:SKETCH_ACCENT,ink:'#ffffff',radius:12,font:15,required:true})
 ])
 return {...blank(),title:'分步表单',brief:'居中分步向导表单，校验当前步必填项后允许进入下一步，支持保存草稿与返回修改。',background:'#f8f9fd',layers:card}
}
