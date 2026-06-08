# 星途 · 天地玄黄

受《光·遇》《Journey》等作品启发的沉浸式宇宙漫游页。在无尽星海中漂流，触碰四团雾光，阅读不同年龄段的文学感怀。

![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.172-black?logo=threedotjs)
![License](https://img.shields.io/badge/License-MIT-blue)

## 在线预览

构建后可通过任意静态托管部署 `dist/` 目录，或使用：

```bash
npm run dev
```

本地默认地址：<http://localhost:5173>

## 项目简介

这不是传统意义的「网站」，而是一片可自由漫游的星海：

- **无限宇宙** — 星场、星云、雾粒随相机循环平铺，无固定边界
- **雾状光团** — 天地玄黄四境，以体积噪声雾壳呈现，非块状粒子
- **四境异色** — 黄（暖金）、玄（靛紫）、地（青碧）、天（素银），各有独立配色与尺度
- **北斗星脉** — 背景北斗七星流光线条，四境之间以星脉相连
- **诗意内容** — 少年 / 青年 / 中年 / 暮年四篇写死的文学短文（后续可扩展自定义文章）

## 操作方式

| 操作 | 说明 |
|------|------|
| **拖拽** | 在星海中平移漫游 |
| **滚轮** | 向前 / 向后漂行 |
| **悬停雾光** | 显示境界名称与年龄段 |
| **点击雾光** | 镜头推近，雾散文现 |
| **归于星海** | 点击顶部按钮返回漫游 |
| **Esc** | 快捷键返回 |

## 四境一览

| 光团 | 品阶 | 色调 | 年龄 | 尺度 |
|------|------|------|------|------|
| 黄 | 初境 | 暖金晨曦 | 少年 · 十五岁 | 最小 |
| 玄 | 化境 | 幽玄靛紫 | 青年 · 二十五岁 | 较小 |
| 地 | 悟境 | 苍翠青碧 | 中年 · 四十五岁 | 较大 |
| 天 | 天境 | 素银天光 | 暮年 · 七十岁 | 最大 |

## 快速开始

### 环境要求

- Node.js 18+
- npm 9+

### 安装与运行

```bash
git clone https://github.com/wowonwall/pushStar.git
cd pushStar
npm install
npm run dev
```

### 生产构建

```bash
npm run build
npm run preview
```

构建产物输出至 `dist/`。

## 技术栈

- **[Vite](https://vitejs.dev/)** — 开发与构建
- **[Three.js](https://threejs.org/)** — WebGL 场景、自定义 Shader
- **[GSAP](https://greensock.com/gsap/)** — 镜头过渡动画
- **UnrealBloomPass** — 柔和光晕后处理

## 项目结构

```
pushStar/
├── index.html              # 入口页面
├── src/
│   ├── main.js             # UI 与场景桥接
│   ├── style.css           # 极简文字层样式
│   ├── data/
│   │   └── sections.js     # 四境内容、坐标、配色
│   └── cosmos/
│       ├── SceneManager.js       # 场景、相机、交互、漫游
│       ├── MistOrb.js            # 雾状光团（体积噪声）
│       ├── StarField.js          # 多层星场
│       ├── InfiniteSpace.js      # 无限平铺星云
│       ├── BeidouConstellation.js# 北斗七星线条
│       ├── ConstellationLinks.js # 四境星脉连接
│       └── FogParticles.js       # 漂浮雾粒
├── package.json
└── vite.config.js
```

## 自定义内容

文章与光团配置集中在 `src/data/sections.js`：

```js
{
  id: 'huang',
  title: '黄',
  subtitle: '少年 · 十五岁',
  tier: 1,
  scale: 0.75,
  position: [-180, -50, -420],  // 世界坐标，需漫游抵达
  color: [0.95, 0.72, 0.38],    // 外晕色
  accent: [0.85, 0.55, 0.25],   // 边晕色
  inner: [1.0, 0.9, 0.65],      // 核心色
  content: `...`,               // HTML 正文
}
```

后续接入自定义文章时，只需替换或动态加载此数据源。

## 视觉参考

- Sky: Children of the Light — 空灵、柔和、留白
- Journey — 无声叙事、光即语言
- Interstellar — 宇宙尺度与孤独感

刻意避免：赛博朋克、仪表盘 UI、商店式 HUD、高饱和霓虹。

## 许可证

MIT

## 致谢

灵感来自《光·遇》《Journey》及东方「天地玄黄」意象。
