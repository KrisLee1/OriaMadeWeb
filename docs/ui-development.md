# UI 开发入口

先阅读 [架构](architecture.md) 和 [状态](PROJECT_STATUS.md)，再查阅 [组件目录](ui/components/index.md)。

技术：Next.js、React、TypeScript、Tailwind CSS、OriaTheme、shadcn/ui（Base UI）、Lucide、Motion、react-i18next。版本以 package-lock.json 为准。

公共 UI 放 src/components/ui；产品私有 UI 留在 features。颜色/圆角/阴影使用 OriaTheme Token。使用现有组件优先于新增组件，不引入第二套主题状态。迁移源的专属展示保持作用域隔离。

必须覆盖：键盘焦点、图标控件可访问名称、320px 布局、浅深色、系统模式、减少动态效果。浏览器专属初始化不得在服务器模块求值期间访问 DOM。

验证入口：npm run typecheck、npm run build；关键跨产品流程追加浏览器验证。仅在能力或约束变化时维护文档。

产品头尾归各自布局管理，根布局不添加统一顶栏。关联入口只放在产品页脚，不在顶栏增加系列按钮。OriaTab 顶栏 Logo 使用透明的 assets/logo.svg；带底框的 favicon.svg 仅用于浏览器图标场景。

## 产品导航与语言

无前缀入口通过 `src/i18n/preference.ts` 的 head bootstrap 恢复手动语言偏好，首次按浏览器语言顺序匹配；显式前缀不被重定向。调整语言初始化须验证保存优先级、繁简地区、存储禁用、深链接和无循环。

## 官网布局、导航与场景

公共导航几何统一：顶部 12px、最大宽度 1280px、内层 56px、桌面水平内边距 12px；1100px 及以下左右外距 16px、内边距 10px。保留固定透明/滚动材质形态。只有三个产品官网将 `HomeLink` 文本与产品导航用 14px 垂直分隔线隔开；不加返回图标，品牌首页不增加独立返回入口。移动菜单单独分组；GitHub 仅图标，右侧用 14px 短线隔开页面控件，不显示文字、箭头或 star 数。

根布局的 `@/components/backgrounds/site-background` 按站点选择 Waves / Aurora / Particles / Tunnel DotGrid 点阵。场景随页面滚动、向下淡出，横向独立于正文容器覆盖浏览器两侧；不得改为固定视口，也不能被 hero 的 max-width 或 overflow 裁切。文档子页降低背景强度，Tunnel 首页与下载页使用相同点阵强度。装饰背景以 30fps 绘制，不展示右上角暂停控件；实时 reduced-motion、离屏/隐藏停止、WebGL 静态回退和高对比度共用生命周期。来源与许可见 [迁移说明](MIGRATION.md#react-bits-交互背景2026-11-05)。

品牌卡片使用 `data-product` 区分产品，不可使用 `.oria-theme` 等页面根类。品牌私有样式在 `features/brand/home.css`；Theme 新官网布局在 `features/oria-theme/website.css`，不直接编辑生成的 migrated.css。共享入场使用 `@/components/ui/reveal`，避免同时在同一张卡片叠加 CSS 滚动揭示。Theme 首屏的预览按钮通过原有主题草稿守卫切换真实站点主题。

## 公共导航规则

全站八语言由 `src/i18n/config.ts` 注册。新增或调整文案须同步 `src/i18n/messages/`，插值名必须保持不变。原代码示例与 Token 标识保持原文。公共图标设置按钮不叠加方形边框和下拉箭头。Theme 宽屏导航保持一行，1100px 及以下统一使用紧凑导航，菜单锚定整个顶栏，宽度与左右边缘一致。

## OriaSSH 产品页

正式入口为 `/{locale}/oria-ssh`，顶栏、下载组件和其他演示仍归 `src/features/oria-tunnel/` 管理。首屏的 `AgentWorkbench` 展示命令时间线和对应的桌面状态。下方工作区导览覆盖连接图、Agent 活动与审批、SSH 主机、账户、服务、转发和日志。FeatureTour 在桌面左侧展示原生窗口，右侧卡片网格与窗口等高，窄屏横向选卡。

连接图读写内存样例。L 路径显示在所属服务内，R/D 位于主机的转发组。同一画布在导览卡之间平移和缩放。多用户切换复用主机的凭证菜单。JupyterLab 仅有一条转发路径，演示光标沿虚线连接两端，再操作原生浮卡启停。主机日志按当前主机筛选。状态选择与原生按钮共享转发状态，连线使用上游的启停传播、监听光带和传输粒子。暂停、离屏和系统减少动态效果均在预览内处理。原生资源更新与许可见 [迁移说明](MIGRATION.md#oriassh-20-agent-cli)。

## 共享顶栏与下载

首页、Theme、Tab、Tunnel 共用 `useScrollHeader`，页顶透明融入背景，滚动后显示悬浮材质，不再按方向隐藏。透明度、模糊、饱和度、圆角、边框和阴影使用 OriaTheme Token。品牌文字使用 `BrandName`，统一字重与字距，产品后缀采用主题色；Theme 使用纯图标 `color-swatch-fan.svg`。

弹层由 Positioner 管理：顶栏 60、移动导航 90、Select/Menu 120。公共弹层通过 `.floating-surface` 使用当前主题的浮层色、透明度、模糊与饱和度；减少透明度时使用实色。公共选择弹层必须使用 `site-popup-positioner`，不能低于顶栏。主题与语言菜单在按钮下方展开。菜单、首屏和滚动入场支持减少动态效果；滚动动画同时检查 animation-timeline 与 animation-range。

下载页 `/oria-ssh/download` 提供完整八语言。`release-assets.json` 保存当前正式版的发布文件信息。下载页从清单中展示四个 DMG / EXE 安装包及大小；维护时须使用该版本真实值，不沿用旧版元数据。主按钮使用浏览器系统及可用架构信息；不足时定位相应平台选择区。不能把 macOS UA 中的 Intel 当作实际芯片。仅在用户点击时下载，不在页面加载时自动下载文件。

Tunnel 的「状态演示」及列表分组统一使用公共 Base UI Select，不使用 HTML 原生 select。窗口外框与原生 surface 共同使用 radius-lg，按预览比例缩放，避免外框与内容的圆角不一致。

首页、Theme 与 Tunnel 导航靠左排列，首项为保持当前语言的 Oria 首页；窄屏菜单沿用相同入口顺序。

Tab 的内联 Dawn 壁纸使用 SVG xMidYMid slice 铺满预览，避免宽高比变化产生黑边。新标签场景不展示 Ctrl+T 应用快捷键；Aide 的快捷键提示保持原行为。



下载页按 macOS 和 Windows 并列展示架构选项与安装说明，窄屏使用单列。`#release-notes` 由 `download-copy.ts` 提供八语言更新摘要，并链接正式发布、完整发布归档、快速上手和首页的 Agent CLI 演示。

D 卡片地址行仅保留 Globe 浏览器入口，移除旧列表管理图标与 D 外链图标，底部不重复放置浏览器入口。更新区只展示原生 D 卡片与浏览器弹层，不显示画布背景、窗口边框、底部计数或附加说明；卡片最大宽度为 340px，高度随内容与缩放自动测量。

## OriaTab 产品页与演示

`src/features/oria-tab/page.tsx` 提供常规滚动的产品首页；`shell.tsx` 复用固定滚动材质、公共 GitHub 入口、Base UI 移动菜单与站点设置。原九幕内容保留为服务端功能、外观、隐私、系列与安装介绍；首屏改为六个 Base UI Tabs 演示场景，支持重播、暂停、键盘切换和减少动态效果。旧章节锚点对应各自内容区。

演示继续复用 `website/story/stage.tsx` 的产品组件、原生 Aide 窗口与 `shared/lib/glass` 的 WebGL 渲染，不接入扩展 API、搜索或 AI 请求。对照只读 OriaTab `src/App.tsx`、`src/styles.css`、`src/features/bookmarks.tsx` 和 `src/features/aide.css` 校准页眉、居中搜索、Dock、920×560 书签窗与 760×720 Aide 窗。功能近景复用同一批组件，按接近视口时加载。

每个演示使用 storage:false、脱离 document 的 Runtime，跟随全站预设/自定义主题与明暗；局部预览不保存至站点偏好。仅可见的 Liquid glass 主演示启用原 WebGL；静态近景用同一产品组件和 CSS 材质，离屏卸载。主故事离屏/隐藏暂停，恢复后继续原播放位置。玻璃采集和文档事件必须限定自身作用域；场景初始化等待父级 ref 挂载完成，传入作用域时不能回退 document.body，嵌套设备场景继承父级启停。全站材质由 `components/site/theme-materials.css` 管理，圆角、边框、字体、渐变、纹理、阴影不能用固定值覆盖主题定义。

更新日志与隐私政策使用 `subpage.tsx` 的产品私有阅读布局。更新日志保留版本锚点、时间、原更新内容和完整历史入口；隐私页提供章节目录、原有正文及独立横向滚动表格。网站访问说明位于 `privacy-copy.ts`，与扩展行为分开维护；当前 Cloudflare Workers 说明链接官方隐私政策。

## OriaSSH 远程桌面与文件界面

产品首屏展示正式版下载、Agent 演示入口，以及默认展开 Agent 活动的 2.0 工作区。首屏轮播沿用下方演示的命令和状态回执，依次排查终端错误、配置服务、创建转发和部署笔记本；离屏时挂起，减少动态效果时由访客启动。下方 Agent 区复用 FeatureTour 的选卡、滚动、预览和说明。场景分为配置 OriaSSH（主机、服务、转发、主题）和在服务器上工作（终端排错、远程开发、部署服务、访问内网服务），三步说明跟随命令进度，审批停在桌面请求上。演示下方只出现一次任务说明，进度和审批提示紧随其后。「详情」收纳命令回执、主题色值、示例数据说明和重播入口。「全部演示」按领域列出完整的 23 个任务。Agent 演示在 `NativeWorkspace` 内运行 2.0 桌面组件。每个场景开始时默认展开原生「Agent 活动」面板，访客收起后，本轮后续步骤保持该选择。预览以桌面的最小窗口 760 × 520 为缩放基准。命令脚本、标准输入及示例回执由 `agent-stories.ts` 提供，文件、终端与 VNC 的隔离适配器位于 `scripts/oria-ssh-demo/`。

首页在产品首屏之后展示 `#agent` 的 Agent CLI 功能演示，随后依次展示 `#workspace` 连接图、`#terminal` 智能终端、`#files` 文件传输和 `#vnc` 远程桌面。连接图覆盖主机、服务、转发和主机日志。`file-update.tsx` 展示 SFTP 工作区，`vnc-update.tsx` 展示可操作的查看器。VNC 窗口的地址、窗口按钮、缩放及工作区按钮按原版 VncHeader 布局，文件和终端复用 `FileWorkspaceDemo`、`TerminalDock` 及既有 SVG 图标。查看器保留独立会话标签，胶囊顶栏随指针和键盘焦点显示。四张功能卡依次展示桌面、双向文本剪贴板、上二下一布局的 SFTP 工作区、右侧 SSH 终端。两处工作区共用面板开合过渡，并遵循系统减少动态效果设置。远端区域使用静态壁纸与页面内存示例窗口。首页导航和连接图中已监听的 TigerVNC 示例指向 `#vnc`。`file-demo.tsx` 同时用于独立文件近景与 VNC 查看器的文件面板。Tunnel 顶栏在 1100px 及以下切换为紧凑 GitHub 入口与移动菜单，避免新增导航后长语言控件越界。原始的分层文件图标、路径折叠导航与更多菜单分别位于 `native-file-artwork`、`native-file-path`/`native-file-breadcrumb`、`native-file-options`，保留来源与 GPL-3.0-only 声明。

还原文件区时优先复用上述原版纯展示代码，不用普通 Lucide 文件夹/文件图标替代分层图形。标题行放端点选择、选中数量和传输按钮；路径行保留前进/后退/上级/刷新、折叠面包屑、路径输入、搜索弹层、当前视图与更多菜单；不增加原应用没有的列表表头或底部操作栏。列表行保留大小与修改日期，图标视图使用原版 56px 图形；传输区保留文件/批次图标、方向、大小、状态、分组/排序与批次展开。Base UI 管理弹层，主题值来自 OriaTheme。

拖放卡演示跨主机传输。可以把示例文件拖到另一侧目录，释放后由相同的传输队列展示源、目标与方向。手动拖放和播放模式共用原版 FileArtwork：光标中心显示 32px 的被拖条目图标，多选时在右上角显示数量。播放模式使用 README.md，目标为远端 assets 目录。

所有演示数据独立在 `file-demo-state.ts`，原版八语言界面词按需提取到 `locales/files/`。搜索、多选、目录、编辑和队列操作仅改变浏览器内存。进度是明确标注的静态示例值，不模拟真实传输成功，不接入文件系统/SSH/原生 API。

首屏场景由 `agent-stories.ts` 和八语言 `locales/v2.json` 一起维护。可通过 CLI 完成的功能卡使用 `AgentStoryLink` 播放对应场景。键盘、桌面布局与剪贴板等仅限 GUI 的交互保留手动演示。`workspace-tour.tsx` 将导览卡与原生画布局部定位、端点浮卡及主机日志联动。首页与下载页首屏复用 `tunnel-dot-grid.tsx` 并跟随当前主题。Tunnel 顶栏、首页、下载页和页脚共用 1180px 版心，桌面左右至少留 40px，760px 及以下留 20px。演示章节、下载平台与页脚使用 Reveal 一次入场，减少动态效果时直接显示。演示选择卡、安全说明、安装包、下载资源和页脚卡片共用 `.tunnel-card` 的边框、表面色与圆角。

智能终端与 VNC 在左侧放置功能卡，文件传输在右侧放置功能卡。桌面演示与卡片列等高，窄屏将所选卡片对齐到演示下方。功能卡使用上图下标题的双列网格，奇数张的第一张横跨两列。实景窗口与卡片网格的上下边缘对齐，控件与说明独立排在下方。可见演示区使用原生滚动容器，滚动推进所选项，到首尾后继续滚动页面。窄屏使用横向卡片列表。悬停、键盘聚焦和触屏点选也可选择功能。四组演示均按当前卡片与面板两侧的边缘投射主题色。滚动容器内的 sticky 层为窗口阴影预留绘制空间，外侧负边距抵消这部分空间。减少动态效果时直接更新位置。

## OriaSSH 智能终端

`terminal-update.tsx` 在首页的 `#terminal` 展示独立面板。`terminal-preview.tsx` 与 `native-terminal/` 复用原应用的工作区、标签、命令编辑器、目录选择和命令库。主工作区终端默认靠下，VNC 终端默认靠右。面板尺寸按所在演示窗口计算，示例命令、目录和关键词仅保存在该面板的内存中。下载按钮和平台文件以 `release-assets.json` 的正式发布清单为准。

组合终端面板位于智能终端首张卡片。桌面四行卡片和窗口共用演示高度；窄屏保留横向选卡。组合、拆回与分隔线调整均使用原分组模型和各会话的独立编辑器，操作示范由 `split-walkthrough.tsx` 驱动。手动拖动与自动演示共用会话标签浮层，演示光标在调整宽度时直接定位于分隔线中央。其余六段操作动画由 `native-terminal/walkthrough-steps.ts` 驱动编辑器、目录和保存控件。演示在视区内播放，显示鼠标落点、逐字移动的插入光标和光标附近的按键提示。用户可暂停、重播或直接接管。启用减少动态效果时由用户决定播放。固定命令头按原应用的滚动裁剪方式处理。「复制内容」将三种复制结果分别粘贴到独立文本窗口。VNC 剪贴板按本机平台演示两个方向的复制与粘贴快捷键。

Tunnel 首页与下载页共用一张与正文同宽的页脚卡片。设备连接图标居中叠在点阵 OriaSSH 字标上。下方左列为品牌、产品简介与上游版权许可，右侧分列展示功能、支持和 Oria 系列导航；窄屏按文档顺序换行。
