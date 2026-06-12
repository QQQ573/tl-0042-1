# 手机壳图案 3D 预览器 · 机型验收工具

> 解决定制壳店铺 80% 退货原因：**"图案贴上去和手机边框对不齐"**
>
> 基于 Three.js r160 + TypeScript 的浏览器端实时预览系统。

---

## ✨ 功能特性

| 功能 | 说明 |
|------|------|
| 📱 **简化机身模型** | 含摄像头凸起、3 颗镜头、侧边按键（音量±/电源），总面数 **< 2 万** |
| 🖱️ **视角控制** | 鼠标拖拽旋转 · 滚轮缩放 · 阻尼平滑；**移动端双指**捏合缩放 + 旋转 |
| 🖼️ **PNG 图案贴合** | 用户上传 PNG（支持透明通道）→ 实时映射到背面 UV |
| 🌗 **材质切换** | 哑光（磨砂）/ 亮面（高光）使用 MeshPhysicalMaterial 物理渲染 |
| 🎯 **边框验收** | 3 级容差线框（理想/警告/超标）+ AI 自动检测四边留白误差 |
| 📊 **实时监控** | 面数、FPS、DrawCall 三围指标面板 |
| 🐳 **Docker 部署** | Nginx + gzip/brotli 双级压缩，静态资源 1 年缓存 |

---

## 🚀 快速开始

### 本地开发

```bash
npm install
npm run dev
# 打开 http://localhost:5173
```

### 生产构建

```bash
npm run build
npm run preview
```

### Docker 部署

```bash
docker compose up -d --build
# 访问 http://localhost:8080
```

Nginx 已配置：
- **gzip level 9** + brotli 静态压缩（覆盖 JS/CSS/WASM/字体/图片）
- 静态资源 `Cache-Control: immutable, max-age=31536000`（1 年）
- HTML `no-cache` 保证版本更新即时生效
- SPA fallback 路由回退到 index.html
- `/healthz` 健康检查端点

---

## 📁 项目结构

```
tl-0042-1/
├── src/
│   ├── three/                          # Three.js 核心模块
│   │   ├── types.ts                    # 类型定义（材质/规格/验收）
│   │   ├── constants.ts                # 机型参数 + 场景常量
│   │   ├── SceneManager.ts             # 场景/相机/灯光/控制器
│   │   ├── PhoneModelBuilder.ts        # 机身几何体 + UV + 材质
│   │   └── TextureService.ts           # 纹理加载 + 留白检测算法
│   ├── components/
│   │   └── PhonePreviewer.tsx          # 主组件（3D 画布 + UI 面板）
│   ├── pages/Home.tsx
│   ├── App.tsx
│   └── main.tsx
├── Dockerfile                          # 多阶段构建
├── nginx.conf                          # gzip + 缓存策略
├── docker-compose.yml                  # 一键部署
└── vite.config.ts
```

---

## 🏗️ 场景层级结构

```
Scene
├── 🎬 Camera (PerspectiveCamera, FOV=40°)
│   └── OrbitControls (阻尼: 0.08, 距离 100~500)
│
├── 💡 Lighting System
│   ├── AmbientLight           (0xffffff, 0.35)        环境光
│   ├── DirectionalLight#1     (0xffffff, 1.2, +X+Y+Z) 主光 + 阴影
│   ├── DirectionalLight#2     (0x88aaff, 0.5, -X+Y+Z) 冷填充光
│   ├── DirectionalLight#3     (0xffeecc, 0.8, -Y-Z)   暖色轮廓光
│   └── DirectionalLight#4     (0xffffff, 0.4, +Y)     顶光
│
└── 📱 PhoneModel (Group)
    ├── PhoneBody              RoundedBox (77.6×159.9×8.25, r=12)     ~1,200 面
    ├── PhoneFrame             RoundedBox 钛金属中框                    ~1,000 面
    ├── PhoneBack              独立背板 · UV 重映射 · 可贴图           ~1,200 面
    ├── PhoneScreen            屏幕 RoundedBox + clearcoat              ~800 面
    │
    ├── CameraIsland           摄像头凸起 (52×52×3.5)                   ~600 面
    │   ├── CameraLensRing_0   Torus 金属装饰圈 ×3                      ~900 面
    │   ├── CameraLens_0       Cylinder 玻璃透镜 ×3  (IOR=1.5, 透射)     ~720 面
    │   ├── CameraLensRing_1
    │   ├── CameraLens_1
    │   ├── CameraLensRing_2
    │   └── CameraLens_2
    │
    ├── VolumeUpButton         RoundedBox 侧边按键                       ~150 面
    ├── VolumeDownButton                                                        ~150 面
    ├── PowerButton                                                             ~150 面
    │
    └── MarginHelpers (Group, 默认隐藏) 验收辅助线
        ├── MarginLine_ideal    绿色 LineBasic  1.0mm 理想留白
        ├── MarginLine_warn     黄色 LineBasic  1.5mm 警告区
        └── MarginLine_error    红色 LineBasic  2.5mm 超标线
```

### 📐 面数预算（目标 ≤ 40,000）

| 部件 | 预估面数 | 实际 |
|------|---------|------|
| 机身主体 | 1,200 | ✅ |
| 中框 + 屏幕 | 1,800 | ✅ |
| 背板（可贴图） | 1,200 | ✅ |
| 摄像岛总成（3 镜头） | 2,220 | ✅ |
| 侧键 ×3 | 450 | ✅ |
| 验收辅助线 | ~300 (线段) | ✅ |
| **合计** | **~7,170** | **约 7k** |

> 预留 **32k** 余量，可扩展多机型切换或导入外部 GLTF 模型。

---

## 🎯 贴图验收标准

### 1. 文件规范

| 项 | 要求 |
|----|------|
| 格式 | **PNG-24/32**（必须带 Alpha 透明通道） |
| 推荐尺寸 | **2048 × 4096 px** (宽×高 = 1:2.0603) |
| 最小尺寸 | 1024 × 2048 px |
| 颜色空间 | sRGB |
| DPI | 300（印刷） / 72（仅预览） |
| 文件大小 | ≤ 10 MB |

### 2. 比例校验

目标比例：**width / height = 77.6 / 159.9 ≈ 0.4853**

允许偏差：**< ±2%**（即 0.4756 ~ 0.4950）

> 系统自动检测，超差会在上传后黄色警告提示。

### 3. 四边留白（核心验收项）

**理想值：1.0 mm**（iPhone 15 Pro 基准，具体机型见 `constants.ts`）

| 等级 | 留白范围 | 颜色标识 | 说明 |
|------|---------|---------|------|
| ✅ 理想 | 0.8 ~ 1.2 mm | 🟢 绿色实线 | 通过 |
| ⚠️ 警告 | 0.5 ~ 1.5 mm | 🟡 黄色实线 | 勉强可用，建议调整 |
| ❌ 超标 | < 0.5mm 或 > 1.5mm | 🔴 红色虚线 | 贴到边框或图案过小，不合格 |

### 4. 居中误差

| 指标 | 公式 | 容差 |
|------|------|------|
| 垂直居中 | \| 顶留白 - 底留白 \| | ≤ 1.0 mm |
| 水平居中 | \| 左留白 - 右留白 \| | ≤ 1.0 mm |
| 最大偏差 | max(四边各自与 1.0mm 的差值) | ≤ **1.5 mm** |

### 5. 综合评分

$$
\text{Score} = \frac{S_{\text{偏差}} + S_{\text{居中}} + S_{\text{尺寸}}}{3}
$$

- **偏差分**：100 - (最大偏差/1.5mm) × 50
- **居中分**：100 - (居中误差/3.0mm) × 40
- **尺寸分**：四边都 ≥ 0.8mm 得 100，否则 50

| 评分 | 等级 | 结论 |
|------|------|------|
| ≥ 80 | 🟢 A | 直接通过，可量产 |
| 60 ~ 79 | 🟡 B | 微调后通过 |
| < 60 | 🔴 C | 不合格，返工 |

### 6. 验收可视化使用

1. 上传 PNG 图案
2. 点击 **"显示验收线框"** → 场景中叠加 3 色边框线
3. 对照面板四边留白数值 + 警告列表
4. 评分 ≥ 70 且 `pass: true` 方可生产

---

## 🎨 材质参数对照

### 哑光（Matte / 磨砂 TPU）

```
roughness:     0.88
metalness:     0.05
clearcoat:     0.0
reflectivity:  0.15
```

### 亮面（Glossy / 光面 PC）

```
roughness:     0.18
metalness:     0.10
clearcoat:     1.0    ← 清漆层
clearcoatRoughness: 0.08
reflectivity:  0.70
```

---

## 📱 移动端降级策略

| 交互 | 桌面端 | 移动端 |
|------|--------|--------|
| 旋转 | 鼠标左键拖拽 | **单指**滑动 |
| 缩放 | 滚轮 | **双指**捏合（Pinch-to-Zoom） |
| 平移 | 右键拖拽 | 双指上下滑动 |
| 画布 | `touch-none` 禁用浏览器手势 | OrbitControls.touches 配置 |

> 当双指检测激活时，自定义 fallback 接管缩放计算，防止 iOS Safari 橡皮筋干扰。

---

## ⚡ 性能目标

| 指标 | 目标值 | 测试环境 |
|------|--------|----------|
| FPS | **≥ 60** | 1080p / Core i5-1240P / MX550 |
| 面数 | **≤ 40,000** | 当前 ~7k，余量充足 |
| DrawCall | ≤ 20 | 当前 ~14（镜头多是主因） |
| 首屏加载 | ≤ 2s (gzip) | Vite + rollup tree-shake |
| 内存占用 | ≤ 256 MB | WebGL 纹理 + 几何体 |

### 性能优化点

1. `setPixelRatio(min(dpr, 2))` — 避免 4K 屏过度采样
2. `PCFSoftShadowMap` 单光源阴影，其他烘焙
3. `RoundedBoxGeometry` 低分段 (segments=4)
4. 透明 PNG 使用 sRGB + 16x 各向异性过滤
5. ACES Filmic 色调映射替代默认线性

---

## 🔧 扩展机型

在 [src/three/constants.ts](src/three/constants.ts) 中新增 `PhoneSpec`：

```typescript
export const PIXEL_9_PRO: PhoneSpec = {
  width: 76.5,
  height: 162.9,
  depth: 8.9,
  cornerRadius: 14,
  frameThickness: 1.2,
  cameraIsland: { /* ... */ },
  buttons: { /* ... */ },
  backUVMargin: 1.2,
};
```

传给 `new PhoneModelBuilder(PIXEL_9_PRO)` 即可。

---

## 🐳 Docker Compose 服务

```yaml
services:
  phone-previewer:
    image: phone-case-previewer:latest
    ports:
      - "8080:80"
    healthcheck:
      test: wget -q --spider http://localhost/healthz
      interval: 30s
    deploy:
      resources:
        limits:   { cpus: '2.0', memory: 512M }
        reservations: { cpus: '0.5', memory: 128M }
```

---

## 📜 License

MIT
