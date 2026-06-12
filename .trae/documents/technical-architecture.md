## 1. Architecture Design

```mermaid
graph TD
    A["Browser Client"] --> B["React 18 UI Layer"]
    B --> C["Three.js r160 Render Layer"]
    C --> D["WebGL 2.0 Context"]
    B --> E["State Management (Zustand)"]
    E --> F["Scene State"]
    E --> G["Material State"]
    E --> H["Texture State"]
    B --> I["Custom Hooks"]
    I --> J["useOrbitControls"]
    I --> K["useTouchControls"]
    I --> L["usePerformanceMonitor"]
    C --> M["Phone Model Builder"]
    C --> N["Texture Mapper"]
    C --> O["Material Manager"]
    P["Static Assets"] --> Q["Nginx + gzip"]
    Q --> A
```

**架构分层说明：**
- **UI 层**：React 18 + TypeScript，负责控制面板、上传组件、验收工具的渲染
- **渲染层**：Three.js r160，负责 3D 场景、模型、材质、光照的渲染
- **状态层**：Zustand，管理场景状态、材质参数、纹理数据
- **控制层**：自定义 Hooks，封装交互逻辑、性能监控
- **服务层**：Nginx + Docker，提供静态资源托管与 gzip 压缩

## 2. Technology Description

**核心技术栈：**
- 前端框架：React 18 + TypeScript 5
- 构建工具：Vite 5
- 3D 引擎：Three.js r160
- 状态管理：Zustand 4
- 样式方案：Tailwind CSS 3
- 图标库：Lucide React
- 部署方案：Docker Compose + Nginx

**关键依赖版本：**
```json
{
  "three": "0.160.0",
  "@types/three": "0.160.0",
  "react": "^18.2.0",
  "typescript": "^5.3.0",
  "vite": "^5.0.0",
  "zustand": "^4.4.0",
  "tailwindcss": "^3.4.0"
}
```

**项目目录结构：**
```
src/
├── components/
│   ├── ViewerCanvas.tsx      # 3D 画布主组件
│   ├── TopToolbar.tsx        # 顶部工具栏
│   ├── UploadPanel.tsx       # 图案上传面板
│   ├── InspectionBar.tsx     # 底部验收栏
│   ├── MaterialSwitch.tsx    # 材质切换组件
│   └── StatsOverlay.tsx      # 性能统计覆盖层
├── hooks/
│   ├── useThreeScene.ts      # Three.js 场景初始化 Hook
│   ├── useOrbitControls.ts   # 轨道控制器 Hook
│   ├── useTouchControls.ts   # 触控控制 Hook
│   └── usePerformance.ts     # 性能监控 Hook
├── store/
│   └── useViewerStore.ts     # Zustand 状态管理
├── three/
│   ├── PhoneModel.ts         # 手机模型生成器
│   ├── TextureMapper.ts      # UV 纹理映射器
│   ├── MaterialManager.ts    # 材质管理器
│   └── constants.ts          # Three.js 常量配置
├── utils/
│   ├── borderInspection.ts   # 边框检测算法
│   └── uvCalculator.ts       # UV 坐标计算器
├── types/
│   └── index.ts              # TypeScript 类型定义
├── App.tsx
├── main.tsx
└── index.css
```

## 3. 核心模块设计

### 3.1 手机模型生成器 (PhoneModel.ts)

**设计原则**：程序化生成，无需外部模型文件，面数严格控制在 12,000 以内

**模型组件分解：**
```
PhoneGroup (Group)
├── PhoneBody (Mesh)
│   ├── Geometry: RoundedBoxGeometry (8,000 tris)
│   │   ├── 尺寸: 152 x 74 x 7.8 mm (iPhone 14 Pro 比例)
│   │   ├── 圆角半径: 4.5 mm
│   │   ├── 细分: 宽度 64, 高度 128, 深度 8
│   ├── Material: MeshPhysicalMaterial (背面)
│   └── Material: MeshStandardMaterial (边框)
├── CameraModule (Group) ~ 2,500 tris
│   ├── MainCameraLens (CylinderGeometry)
│   ├── CameraRing (TorusGeometry)
│   └── Flash (BoxGeometry)
├── SideButtons (Group) ~ 1,000 tris
│   ├── PowerButton (RoundedBox)
│   ├── VolumeUp (RoundedBox)
│   └── VolumeDown (RoundedBox)
└── BackDecalArea (PlaneGeometry) ~ 500 tris
    └── UV 映射区域: 140 x 66 mm (图案贴合区域)
```

**性能优化：**
- 使用 `RoundedBoxGeometry` 替代高面数圆角模型
- 所有几何体共享顶点缓存
- 背面裁切 (backside: false)
- 禁用不必要的顶点属性（如顶点颜色）

### 3.2 UV 纹理映射器 (TextureMapper.ts)

**核心算法：**
```typescript
interface UVMapResult {
  offsetX: number;      // X 偏移 (-1 ~ 1)
  offsetY: number;      // Y 偏移 (-1 ~ 1)
  scale: number;        // 缩放比例
  rotation: number;     // 旋转角度
  borderMargins: {      // 四边留白 (mm)
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
}

class TextureMapper {
  // 根据图案尺寸自动计算最佳贴合参数
  calculateFit(aspectRatio: number): UVMapResult;
  
  // 将 2D 像素坐标转换为 3D UV 坐标
  pixelToUV(pixelX: number, pixelY: number, imgWidth: number, imgHeight: number): [number, number];
  
  // 检测边框留白误差
  inspectBorderMargins(texture: Texture): BorderInspectionResult;
}
```

**UV 展开策略：**
- 背面平面 UV：直接映射，无扭曲
- 侧边 UV：按角度展开，确保图案边缘过渡自然
- 摄像头区域：UV 裁剪，避免图案拉伸

### 3.3 材质管理器 (MaterialManager.ts)

**材质预设：**
```typescript
enum MaterialType {
  MATTE = 'matte',      // 哑光
  GLOSSY = 'glossy',    // 亮面
}

interface MaterialPreset {
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  envMapIntensity: number;
}

const MATERIAL_PRESETS: Record<MaterialType, MaterialPreset> = {
  matte: {
    roughness: 0.85,
    metalness: 0.1,
    clearcoat: 0.0,
    clearcoatRoughness: 1.0,
    envMapIntensity: 0.3,
  },
  glossy: {
    roughness: 0.15,
    metalness: 0.3,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    envMapIntensity: 0.8,
  },
};
```

**材质切换动画：**
- 使用 `gsap` 或自定义插值器在 300ms 内平滑过渡所有参数
- 避免材质重建，复用同一材质实例修改参数

### 3.4 边框检测算法 (borderInspection.ts)

**验收标准：**
```typescript
interface BorderInspectionResult {
  margins: {
    top: number;      // mm
    bottom: number;   // mm
    left: number;     // mm
    right: number;    // mm
  };
  tolerance: number;  // 允许误差 ±0.5mm
  isPass: boolean;
  warnings: string[];
  heatmapData: Uint8ClampedArray;  // 用于可视化
}

// 验收等级
enum InspectionLevel {
  PASS = 'pass',       // 绿色，误差 < 0.3mm
  WARNING = 'warning', // 黄色，误差 0.3-0.5mm
  FAIL = 'fail',       // 红色，误差 > 0.5mm
}
```

**检测算法：**
1. 将纹理转换为 Alpha 通道灰度图
2. 使用 Canny 边缘检测算法提取图案边缘
3. 计算边缘到 UV 边界的最小距离
4. 转换为物理尺寸（mm）并与公差比较
5. 生成热力图数据用于可视化

## 4. 性能优化方案

### 4.1 渲染优化

**面数控制：**
- 总场景面数 ≤ 40,000 tris
- 手机主体：~8,000 tris
- 摄像头模组：~2,500 tris
- 按键：~1,000 tris
- 装饰平面：~500 tris
- 预留：~28,000 tris（后期扩展）

**Draw Call 优化：**
- 使用 `InstancedMesh` 渲染重复元素（按键）
- 合并几何体，减少材质切换
- 目标 Draw Call ≤ 8

**WebGL 优化：**
- 启用 `antialias: false` + FXAA 后处理（性能更好）
- 使用 `powerPreference: 'high-performance'`
- 启用 `preserveDrawingBuffer: false`
- 禁用 `logarithmicDepthBuffer`

### 4.2 交互优化

**OrbitControls 配置：**
```typescript
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 2.5;
controls.maxDistance = 12;
controls.minPolarAngle = Math.PI / 6;    // 30°
controls.maxPolarAngle = Math.PI * 5 / 6; // 150°
controls.zoomSpeed = 0.8;
controls.rotateSpeed = 0.6;
```

**移动端触控降级：**
- 检测 `ontouchstart` 是否存在
- 单指：旋转（与桌面一致）
- 双指：旋转 + 缩放
- 禁用滚轮事件，避免页面滚动冲突
- 增加触控目标区域至 48x48px

### 4.3 内存优化

**纹理管理：**
- 最大纹理尺寸：2048x2048（自动缩放超过此尺寸的上传图）
- 使用 `RGBFormat` 替代 `RGBAFormat`（如无 Alpha 需求）
- 纹理压缩： Basis Universal（可选，视浏览器支持）
- 上传新纹理前主动 dispose 旧纹理

**资源释放：**
```typescript
function disposeScene(scene: THREE.Scene): void {
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      if (Array.isArray(object.material)) {
        object.material.forEach(m => m.dispose());
      } else {
        object.material.dispose();
      }
    }
  });
}
```

### 4.4 性能监控

**Stats 面板：**
- 实时 FPS 显示
- 内存使用（JS Heap + GPU Memory）
- Draw Call 计数
- 三角形面数统计

**自适应降级：**
- 检测帧率持续 < 30fps 超过 2 秒
- 自动降低渲染分辨率（0.8x）
- 禁用后处理效果
- 降低阴影质量

## 5. Docker 部署方案

### 5.1 docker-compose.yml

```yaml
version: '3.8'

services:
  web:
    image: nginx:alpine
    ports:
      - "8080:80"
    volumes:
      - ./dist:/usr/share/nginx/html:ro
      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro
    environment:
      - NGINX_HOST=localhost
      - NGINX_PORT=80
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost/"]
      interval: 30s
      timeout: 3s
      retries: 3
```

### 5.2 Nginx 配置 (nginx.conf)

```nginx
server {
    listen 80;
    server_name localhost;
    root /usr/share/nginx/html;
    index index.html;

    # gzip 压缩配置
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_comp_level 6;
    gzip_types
        text/plain
        text/css
        text/xml
        text/javascript
        application/javascript
        application/xml
        application/json
        application/manifest+json
        image/svg+xml
        image/x-icon
        application/wasm;

    # 静态资源缓存
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff2?|ttf|eot)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    # HTML 不缓存
    location ~* \.html$ {
        expires -1;
        add_header Cache-Control "no-store, no-cache, must-revalidate";
    }

    # SPA 路由支持
    location / {
        try_files $uri $uri/ /index.html;
    }

    # 安全头
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
}
```

### 5.3 Dockerfile（可选，用于 CI/CD）

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

## 6. TypeScript 类型定义

```typescript
// src/types/index.ts

export interface PhoneDimensions {
  width: number;      // mm
  height: number;     // mm
  thickness: number;  // mm
  cornerRadius: number;
}

export interface CameraSpec {
  position: [number, number, number];
  diameter: number;
  bulge: number;  // 凸起高度
}

export interface TextureUpload {
  id: string;
  file: File;
  previewUrl: string;
  width: number;
  height: number;
}

export interface MaterialState {
  type: 'matte' | 'glossy';
  roughness: number;
  metalness: number;
  clearcoat: number;
}

export interface SceneState {
  isLoaded: boolean;
  autoRotate: boolean;
  showWireframe: boolean;
  showGrid: boolean;
  showUVBorder: boolean;
}

export interface BorderInspection {
  isPass: boolean;
  margins: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  tolerance: number;
  level: 'pass' | 'warning' | 'fail';
}

export interface PerformanceStats {
  fps: number;
  triangles: number;
  drawCalls: number;
  memory: {
    jsHeap: number;
    gpuMemory: number;
  };
}
```

## 7. 构建与部署流程

**开发环境：**
```bash
npm install
npm run dev      # 启动 Vite 开发服务器
npm run typecheck  # TypeScript 类型检查
npm run lint     # ESLint 检查
```

**生产构建：**
```bash
npm run build    # 构建到 dist/ 目录
npm run preview  # 预览构建结果
```

**Docker 部署：**
```bash
npm run build
docker-compose up -d
```

**验收标准：**
- 构建产物大小：JS ≤ 500KB gzip，CSS ≤ 50KB gzip
- 首屏加载时间：≤ 2s（4G 网络）
- 交互响应延迟：≤ 16ms（60fps）
- 内存占用：≤ 200MB（稳定运行）
