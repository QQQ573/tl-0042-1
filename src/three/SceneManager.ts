import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SCENE_CONSTANTS } from './constants';
import type { SceneStats } from './types';

export class SceneManager {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: THREE.WebGLRenderer;
  public controls: OrbitControls;
  public container: HTMLElement;

  private clock: THREE.Clock;
  private animationId: number | null = null;
  private frameCount = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private stats: SceneStats = { polygons: 0, fps: 60, drawCalls: 0 };
  private onStatsUpdate?: (stats: SceneStats) => void;
  private renderCallbacks: Array<(dt: number) => void> = [];

  constructor(container: HTMLElement, onStatsUpdate?: (stats: SceneStats) => void) {
    this.container = container;
    this.onStatsUpdate = onStatsUpdate;
    this.clock = new THREE.Clock();

    this.scene = this.createScene();
    this.camera = this.createCamera();
    this.renderer = this.createRenderer();
    this.controls = this.createControls();

    this.setupLighting();
    this.setupResize();
    this.initTouchFallback();
  }

  private createScene(): THREE.Scene {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(SCENE_CONSTANTS.BG_COLOR);
    return scene;
  }

  private createCamera(): THREE.PerspectiveCamera {
    const aspect = this.container.clientWidth / this.container.clientHeight;
    const camera = new THREE.PerspectiveCamera(
      SCENE_CONSTANTS.CAMERA_FOV,
      aspect,
      SCENE_CONSTANTS.NEAR,
      SCENE_CONSTANTS.FAR
    );
    camera.position.set(
      SCENE_CONSTANTS.CAMERA_DISTANCE * 0.7,
      SCENE_CONSTANTS.CAMERA_DISTANCE * 0.5,
      SCENE_CONSTANTS.CAMERA_DISTANCE
    );
    return camera;
  }

  private createRenderer(): THREE.WebGLRenderer {
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(renderer.domElement);
    return renderer;
  }

  private createControls(): OrbitControls {
    const controls = new OrbitControls(this.camera, this.renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 100;
    controls.maxDistance = 500;
    controls.maxPolarAngle = Math.PI * 0.95;
    controls.minPolarAngle = Math.PI * 0.05;
    controls.target.set(0, 0, 0);

    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    return controls;
  }

  private setupLighting(): void {
    const ambient = new THREE.AmbientLight(0xffffff, SCENE_CONSTANTS.AMBIENT_INTENSITY);
    this.scene.add(ambient);

    const mainLight = new THREE.DirectionalLight(0xffffff, SCENE_CONSTANTS.MAIN_LIGHT_INTENSITY);
    mainLight.position.set(150, 200, 180);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.set(2048, 2048);
    mainLight.shadow.camera.near = 0.5;
    mainLight.shadow.camera.far = 600;
    mainLight.shadow.camera.left = -200;
    mainLight.shadow.camera.right = 200;
    mainLight.shadow.camera.top = 200;
    mainLight.shadow.camera.bottom = -200;
    mainLight.shadow.bias = -0.0005;
    this.scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(0x88aaff, SCENE_CONSTANTS.FILL_LIGHT_INTENSITY);
    fillLight.position.set(-150, 80, 100);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffeecc, SCENE_CONSTANTS.RIM_LIGHT_INTENSITY);
    rimLight.position.set(0, -100, -180);
    this.scene.add(rimLight);

    const topLight = new THREE.DirectionalLight(0xffffff, 0.4);
    topLight.position.set(0, 250, 0);
    this.scene.add(topLight);
  }

  private initTouchFallback(): void {
    const canvas = this.renderer.domElement;
    let touchStartDist = 0;
    let touchStartZoom = 0;
    let pinchActive = false;

    const getDistance = (t1: Touch, t2: Touch): number => {
      const dx = t1.clientX - t2.clientX;
      const dy = t1.clientY - t2.clientY;
      return Math.sqrt(dx * dx + dy * dy);
    };

    canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          pinchActive = true;
          touchStartDist = getDistance(e.touches[0], e.touches[1]);
          touchStartZoom = this.camera.position.length();
          e.preventDefault();
        }
      },
      { passive: false }
    );

    canvas.addEventListener(
      'touchmove',
      (e) => {
        if (pinchActive && e.touches.length === 2) {
          const currentDist = getDistance(e.touches[0], e.touches[1]);
          const scale = touchStartDist / currentDist;
          const targetDist = THREE.MathUtils.clamp(
            touchStartZoom * scale,
            100,
            500
          );
          const dir = this.camera.position.clone().normalize();
          this.camera.position.copy(dir.multiplyScalar(targetDist));
          e.preventDefault();
        }
      },
      { passive: false }
    );

    canvas.addEventListener('touchend', () => {
      pinchActive = false;
    });
  }

  private setupResize(): void {
    const onResize = () => {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
  }

  public addRenderCallback(cb: (dt: number) => void): void {
    this.renderCallbacks.push(cb);
  }

  public removeRenderCallback(cb: (dt: number) => void): void {
    this.renderCallbacks = this.renderCallbacks.filter((c) => c !== cb);
  }

  private updateStats(): void {
    let polygons = 0;
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry) {
        const pos = obj.geometry.attributes.position;
        if (pos) {
          polygons += pos.count / 3;
        }
      }
    });
    this.stats.polygons = Math.round(polygons);
    this.stats.drawCalls = this.renderer.info.render.calls;
    this.stats.fps = this.currentFps;

    if (this.onStatsUpdate) {
      this.onStatsUpdate({ ...this.stats });
    }
  }

  public start(): void {
    if (this.animationId !== null) return;

    const animate = () => {
      this.animationId = requestAnimationFrame(animate);
      const dt = this.clock.getDelta();

      this.frameCount++;
      this.fpsTimer += dt;
      if (this.fpsTimer >= 0.5) {
        this.currentFps = Math.round(this.frameCount / this.fpsTimer);
        this.frameCount = 0;
        this.fpsTimer = 0;
        this.updateStats();
      }

      this.controls.update();

      for (const cb of this.renderCallbacks) {
        cb(dt);
      }

      this.renderer.render(this.scene, this.camera);
    };

    animate();
  }

  public stop(): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  public resetCamera(): void {
    this.camera.position.set(
      SCENE_CONSTANTS.CAMERA_DISTANCE * 0.7,
      SCENE_CONSTANTS.CAMERA_DISTANCE * 0.5,
      SCENE_CONSTANTS.CAMERA_DISTANCE
    );
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  public dispose(): void {
    this.stop();
    window.removeEventListener('resize', () => {});
    this.controls.dispose();
    this.renderer.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
