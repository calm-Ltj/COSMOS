<div align="center">

<img src="public/mark.svg" alt="COSMOS" width="76" />

# COSMOS

### 从一颗星球，走向整个宇宙。

一个在浏览器中运行的交互式三维天文馆。
探索银河与太阳系，观察天体细节，让好奇心成为航线。

**React 19 · TypeScript · Three.js · React Three Fiber · Vite**

[项目展示](#项目展示) · [功能特性](#功能特性) · [快速开始](#快速开始) · [操作指南](#操作指南) · [开发说明](#开发说明)

</div>

![COSMOS 银河系首页](docs/images/cosmos-home.jpg)

## 项目介绍

COSMOS 将实时三维渲染、天体资料与引导式观察结合在同一个全屏空间中。你可以从银河系的旋臂出发，进入太阳系寻找地球，也可以通过图鉴直接抵达星云、恒星与黑洞。

首页用蓝紫色旋臂衬托暖色银心。悬停星名可以预览天体，点选后可以边旋转模型边阅读资料。底部图鉴提供快捷入口，宇宙之旅支持按章跳转。

应用在浏览器端运行，核心探索功能无需后端服务、数据库或 API 密钥。运行所需的天体资料、字体、纹理和音频资源随项目提供。

## 项目展示

### 天体图鉴

25 个独立天体条目，支持中文、英文、类型、编号及参数搜索。按星系、恒星、太阳系与深空筛选，使用展厅取景作为缩略图。

![天体图鉴与搜索](docs/images/cosmos-atlas.jpg)

### 近距离观察

选中天体后可以旋转、缩放，边观察边阅读资料。暂停后切换光照角度，对比月球和水星的环形坑、火星的水手谷或土星环的投影。金星、天王星和海王星可切换增强云纹与近似自然色。太阳提供活动结构与白光光球对照，木星提供大红斑近景与喷流方向演示。

![地球观察与科普资料](docs/images/cosmos-earth.jpg)

### 互动图解

在天体资料中点击「查看互动图解」，可以切换示意图并对照说明。点击右上角「进入三维探索」可返回同一天体。浏览器缺少 WebGL 支持时会自动进入图解页。

![火星互动图解](docs/images/cosmos-diagram.jpg)

### 移动端体验

适配手机纵横屏，提供触屏旋转、双指缩放、可收起的资料抽屉与可滑动的精选天体入口。

<p align="center">
  <img src="docs/images/cosmos-mobile.jpg" alt="手机端银河系探索" width="320" />
</p>

展示图为项目实际运行截图，后续星体及界面更新可能带来视觉差异。

## 功能特性

| 功能 | 说明 |
| --- | --- |
| 三维宇宙探索 | 银河、太阳系、行星、恒星、星云及致密天体 |
| 宇宙之旅 | 十章实时导览，支持暂停、切章和镜头接管 |
| 天体图鉴 | 25 个唯一条目，分类检索与关联跳转 |
| 科普观察 | 天体参数、问题解读、木星风暴与风向演示 |
| 星空氛围 | 星尘漂移、闪烁星光、流星与鼠标视差 |
| 镜头工具 | 缩放、复位、经典／俯视／侧视、纯净视图和全屏 |
| 自适应画质 | 自动选择及性能、均衡、高画质、电影级四档 |
| 可达性 | 键盘快捷键、可见焦点和系统减少动态效果适配 |
| 天体图解 | 独立图解页面，为不支持 WebGL 的环境提供替代入口 |

## 快速开始

### 环境准备

- 推荐 Node.js 22.12+ 或 24，使用 npm 管理依赖。
- 三维探索需要支持 WebGL 2 的浏览器，建议开启硬件加速。

### 安装与启动

克隆仓库并安装依赖。

```bash
git clone https://github.com/calm-Ltj/COSMOS.git
cd COSMOS
npm ci
npm run dev
```

打开终端显示的本地地址，默认通常为 [http://localhost:5173](http://localhost:5173)。端口被占用时，以终端输出为准。

Windows PowerShell 若限制运行 npm 脚本，可使用以下命令。

```powershell
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

依赖已经安装时，直接执行启动命令即可。开发服务支持热更新，在运行服务的终端按 `Ctrl+C` 停止。

### 构建与预览

```bash
npm run build
npm run preview
```

构建会先执行 TypeScript 检查，再将静态站点输出到 `dist/`。预览地址以终端输出为准。发布时上传整个 `dist/`，保留资源目录及 `atlas.html` 等文件。

当前资源路径以站点根目录为基准，适合部署到域名根路径。子目录部署需要同时调整构建配置和代码中的绝对资源路径。

## 操作指南

| 操作 | 方式 |
| --- | --- |
| 旋转视角 | 鼠标拖动、触屏拖动或方向键 |
| 调整光照 | 在行星或月球近景中，点左上角亮面读数，拖动光源滑块或选择「跟随太阳」 |
| 缩放 | 滚轮、双指捏合、`+` / `−` 或界面按钮 |
| 查看天体 | 点选天体标签、图鉴条目或底部影像卡片 |
| 搜索 | 点击搜索按钮或按 `/` |
| 暂停／继续 | 按空格或点击播放按钮 |
| 纯净视图 | 按 `H`，再次按下恢复界面 |
| 重置镜头 | 按 `R` 或点击复位按钮 |
| 关闭／返回 | 按 `Esc` 或点击对应返回按钮 |
| 切换导览章节 | 导览时按左右方向键 |

近景默认采用便于观察地貌的示意光向。暂停后仍能绕行天体或单独转动光源。「跟随太阳」使用站内模拟轨道计算日照方向。亮面百分比按远距离观察球体的相位估算，忽略地形、大气和星环遮挡。

打开网站即可探索星图。在探索设置中可以播放或跳过实时开场。桌面导览支持点击底部章节名称直接跳转。导览过程中拖动会暂停导览并交出镜头控制权，可点击「继续导览」恢复。声音默认关闭，需要主动开启。

## 开发说明

### 技术栈

| 层次 | 技术 |
| --- | --- |
| 界面与状态 | React 19、TypeScript |
| 三维渲染 | Three.js、React Three Fiber、Drei、GLSL |
| 展示层 | CSS、Tailwind CSS、Canvas 2D、Lucide |
| 构建工具 | Vite |
| 验证工具 | Node.js Test Runner、Playwright、Sharp |

### 目录结构

```text
.
├── src/
│   ├── main.tsx          # 应用入口、导航与交互状态
│   ├── Panels.tsx        # 图鉴、详情、设置与说明
│   ├── Observatory.tsx   # 展示层星尘与精选天体影像带
│   ├── observatory.css   # 天文馆视觉主题与响应式布局
│   ├── Scene.tsx         # 三维场景与相机控制
│   ├── Globe.tsx         # 球状天体表面渲染
│   ├── planets.ts        # 地形明暗、大气与行星环
│   ├── stars.ts          # 光球、黑子和日珥
│   ├── Galaxy.tsx        # 星系与背景星空
│   ├── catalog.ts        # 天体资料
│   ├── sim.ts            # 演示状态、偏好与轨道参数
│   └── Atlas.tsx         # 独立天体图解入口
├── public/
│   ├── assets/           # 贴图、星云、音频等资源
│   └── exhibits/         # 天体展厅缩略图
├── docs/images/          # README 展示截图
├── tests/                # 浏览器交互与渲染回归测试
├── tools/exhibits.mjs    # 展厅缩略图更新工具
├── index.html            # 三维探索入口
└── atlas.html            # 天体图解入口
```

### 测试

浏览器测试使用本机 Chrome。`npm test` 运行木星观察相关回归测试。

```bash
npm test
```

验证生产构建的图鉴、图解和观察流程，可在构建后运行完整测试。

```powershell
npm.cmd run build
$env:PRODUCTION = '1'
node --test --test-concurrency=1 tests/atlas.test.mjs tests/desktop.test.mjs tests/explorer.test.mjs tests/jupiter.test.mjs tests/surfaces.test.mjs
```

### 更新图鉴影像

修改天体渲染后，重新构建并更新缩略图。脚本需要本机 Chrome，支持只更新指定天体。

```bash
npm run build
node tools/exhibits.mjs earth saturn
npm run build
```

不传天体 ID 时会更新全部图鉴影像。最后一次构建将新影像复制到发布目录。

## 科学表达与素材说明

COSMOS 用于科普展示。天体位置、尺度、运动速度和部分光照经过调整，不能用于观测定位或科学测量。星系、星云纵深及部分天体现象含艺术重建或示意表达。

- [行星贴图来源及授权](public/assets/planets/sources.md)
- [木星 OPAL 影像说明](public/assets/planets/jupiter-opal.md)
- [星云影像来源与署名](public/assets/nebulae/credits.txt)

银河旋臂与背景尘埃使用生成式美术素材，音效和配乐为生成音频。第三方资源遵循各自的授权条件。

项目代码采用 [MIT License](LICENSE)。第三方贴图、影像、字体及其他素材遵循各自的授权条件，详见上述来源说明。

---

<p align="center">COSMOS · 让每一次仰望，都成为探索的开始。</p>
