import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PhoneSpec, MaterialFinish } from './types';
import { SCENE_CONSTANTS, IPHONE_15_PRO_SPEC } from './constants';

export class PhoneModelBuilder {
  private spec: PhoneSpec;
  public group: THREE.Group;
  public bodyMesh!: THREE.Mesh;
  public frameMesh!: THREE.Mesh;
  public backMesh!: THREE.Mesh;
  public cameraIslandMesh!: THREE.Mesh;
  public lensMeshes: THREE.Mesh[] = [];
  public buttonMeshes: { volumeUp: THREE.Mesh; volumeDown: THREE.Mesh; power: THREE.Mesh } | null = null;
  public screenMesh!: THREE.Mesh;
  public backMaterial!: THREE.MeshPhysicalMaterial;
  public frameMaterial!: THREE.MeshPhysicalMaterial;
  public bodyMaterial!: THREE.MeshPhysicalMaterial;
  public cameraMaterial!: THREE.MeshPhysicalMaterial;
  public screenMaterial!: THREE.MeshPhysicalMaterial;
  public lensMaterial!: THREE.MeshPhysicalMaterial;
  public backTexture: THREE.Texture | null = null;
  public marginHelperLines: THREE.Line[] = [];
  public marginHelperGroup: THREE.Group;

  constructor(spec: PhoneSpec = IPHONE_15_PRO_SPEC) {
    this.spec = spec;
    this.group = new THREE.Group();
    this.group.name = 'PhoneModel';
    this.marginHelperGroup = new THREE.Group();
    this.marginHelperGroup.name = 'MarginHelpers';
    this.marginHelperGroup.visible = false;
    this.buildMaterials();
    this.buildGeometry();
  }

  private buildMaterials(): void {
    this.backMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xf5f5f7,
      metalness: 0.1,
      roughness: 0.85,
      clearcoat: 0.0,
      clearcoatRoughness: 1.0,
      reflectivity: 0.2,
      sheen: 0.0,
      side: THREE.FrontSide,
    });

    this.frameMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x8a8a8d,
      metalness: 0.95,
      roughness: 0.35,
      clearcoat: 0.3,
      clearcoatRoughness: 0.4,
    });

    this.bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x2c2c2e,
      metalness: 0.5,
      roughness: 0.6,
    });

    this.cameraMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x1c1c1e,
      metalness: 0.8,
      roughness: 0.25,
      clearcoat: 0.6,
      clearcoatRoughness: 0.3,
    });

    this.screenMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x0a0a0c,
      metalness: 0.0,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.98,
    });

    this.lensMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x1a1a1f,
      metalness: 0.2,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      ior: 1.5,
      transmission: 0.3,
      thickness: 0.5,
    });
  }

  private buildGeometry(): void {
    const { width, height, depth, cornerRadius, frameThickness, cameraIsland, buttons } = this.spec;
    const S = SCENE_CONSTANTS.SEGMENTS_BODY;
    const SD = SCENE_CONSTANTS.SEGMENTS_DETAIL;

    const bodyGeo = new RoundedBoxGeometry(width, height, depth, S, cornerRadius);
    this.bodyMesh = new THREE.Mesh(bodyGeo, this.bodyMaterial);
    this.bodyMesh.name = 'PhoneBody';
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;
    this.group.add(this.bodyMesh);

    const frameDepth = depth * 0.3;
    const frameGeo = new RoundedBoxGeometry(
      width + frameThickness * 2,
      height + frameThickness * 2,
      frameDepth,
      S,
      cornerRadius + frameThickness * 0.8
    );
    this.frameMesh = new THREE.Mesh(frameGeo, this.frameMaterial);
    this.frameMesh.name = 'PhoneFrame';
    this.frameMesh.position.z = depth * 0.35;
    this.frameMesh.castShadow = true;
    this.group.add(this.frameMesh);

    const backGeo = this.createBackGeometry(width, height, depth, cornerRadius);
    this.backMesh = new THREE.Mesh(backGeo, this.backMaterial);
    this.backMesh.name = 'PhoneBack';
    this.backMesh.position.z = -depth * 0.501;
    this.backMesh.castShadow = true;
    this.backMesh.receiveShadow = true;
    this.group.add(this.backMesh);

    const screenGeo = new RoundedBoxGeometry(
      width - frameThickness * 2 - 0.5,
      height - frameThickness * 2 - 0.5,
      0.8,
      S,
      Math.max(cornerRadius - frameThickness - 1, 2)
    );
    this.screenMesh = new THREE.Mesh(screenGeo, this.screenMaterial);
    this.screenMesh.name = 'PhoneScreen';
    this.screenMesh.position.z = depth * 0.5 + 0.01;
    this.screenMesh.castShadow = false;
    this.group.add(this.screenMesh);

    this.buildCameraIsland(cameraIsland, SD);
    this.buildButtons(buttons);
    this.group.add(this.marginHelperGroup);
  }

  private createBackGeometry(
    width: number,
    height: number,
    depth: number,
    cornerRadius: number
  ): THREE.BufferGeometry {
    const geo = new RoundedBoxGeometry(width, height, 0.3, 4, cornerRadius * 0.98);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const margin = this.spec.backUVMargin;

    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (z < -0.1) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const u = (x + width / 2 - margin) / (width - margin * 2);
        const v = (y + height / 2 - margin) / (height - margin * 2);
        uv.setXY(i, THREE.MathUtils.clamp(u, 0, 1), THREE.MathUtils.clamp(v, 0, 1));
      }
    }
    uv.needsUpdate = true;
    return geo;
  }

  private buildCameraIsland(
    island: PhoneSpec['cameraIsland'],
    segments: number
  ): void {
    const { depth } = this.spec;

    const islandGeo = new RoundedBoxGeometry(
      island.width,
      island.height,
      island.depth,
      3,
      island.cornerRadius
    );
    this.cameraIslandMesh = new THREE.Mesh(islandGeo, this.cameraMaterial);
    this.cameraIslandMesh.name = 'CameraIsland';
    this.cameraIslandMesh.position.set(
      island.x,
      island.y,
      -depth * 0.5 - island.depth * 0.5
    );
    this.cameraIslandMesh.castShadow = true;
    this.cameraIslandMesh.receiveShadow = true;
    this.group.add(this.cameraIslandMesh);

    for (let i = 0; i < island.lenses.length; i++) {
      const lens = island.lenses[i];
      const lensRingGeo = new THREE.TorusGeometry(lens.radius, 1.2, 6, segments);
      const lensRingMat = new THREE.MeshPhysicalMaterial({
        color: 0x3a3a3c,
        metalness: 0.9,
        roughness: 0.2,
      });
      const lensRing = new THREE.Mesh(lensRingGeo, lensRingMat);
      lensRing.rotation.x = Math.PI / 2;
      lensRing.position.set(
        island.x + lens.x,
        island.y + lens.y,
        -depth * 0.5 - island.depth - 0.05
      );
      this.group.add(lensRing);

      const lensGeo = new THREE.CylinderGeometry(lens.radius - 1, lens.radius - 1, lens.depth, segments);
      const lensMesh = new THREE.Mesh(lensGeo, this.lensMaterial);
      lensMesh.rotation.x = Math.PI / 2;
      lensMesh.position.set(
        island.x + lens.x,
        island.y + lens.y,
        -depth * 0.5 - island.depth - lens.depth * 0.5 - 0.1
      );
      lensMesh.name = `CameraLens_${i}`;
      lensMesh.castShadow = true;
      this.lensMeshes.push(lensMesh);
      this.group.add(lensMesh);
    }
  }

  private buildButtons(buttons: PhoneSpec['buttons']): void {
    const createButton = (spec: { width: number; height: number; depth: number }, name: string): THREE.Mesh => {
      const geo = new RoundedBoxGeometry(spec.width, spec.height, spec.depth, 2, Math.min(spec.width, spec.height) * 0.4);
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0x9a9a9d,
        metalness: 0.92,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name;
      mesh.castShadow = true;
      return mesh;
    };

    const volUp = createButton(buttons.volumeUp, 'VolumeUpButton');
    volUp.position.set(buttons.volumeUp.x, buttons.volumeUp.y, 0);
    this.group.add(volUp);

    const volDown = createButton(buttons.volumeDown, 'VolumeDownButton');
    volDown.position.set(buttons.volumeDown.x, buttons.volumeDown.y, 0);
    this.group.add(volDown);

    const power = createButton(buttons.power, 'PowerButton');
    power.position.set(buttons.power.x, buttons.power.y, 0);
    this.group.add(power);

    this.buttonMeshes = { volumeUp: volUp, volumeDown: volDown, power };
  }

  public setFinish(finish: MaterialFinish): void {
    if (finish === 'matte') {
      this.backMaterial.roughness = 0.88;
      this.backMaterial.clearcoat = 0.0;
      this.backMaterial.clearcoatRoughness = 1.0;
      this.backMaterial.reflectivity = 0.15;
      this.backMaterial.metalness = 0.05;
    } else {
      this.backMaterial.roughness = 0.18;
      this.backMaterial.clearcoat = 1.0;
      this.backMaterial.clearcoatRoughness = 0.08;
      this.backMaterial.reflectivity = 0.7;
      this.backMaterial.metalness = 0.1;
    }
    this.backMaterial.needsUpdate = true;
  }

  public setBackTexture(texture: THREE.Texture | null): void {
    if (this.backTexture) {
      this.backTexture.dispose();
    }
    this.backTexture = texture;

    if (texture) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 16;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      this.backMaterial.map = texture;
    } else {
      this.backMaterial.map = null;
    }
    this.backMaterial.needsUpdate = true;
  }

  public setBodyColor(color: number): void {
    this.backMaterial.color.setHex(color);
  }

  public setFrameColor(color: number): void {
    this.frameMaterial.color.setHex(color);
  }

  public showMarginHelpers(show: boolean): void {
    this.marginHelperGroup.visible = show;
    if (show && this.marginHelperLines.length === 0) {
      this.buildMarginHelperLines();
    }
  }

  private buildMarginHelperLines(): void {
    const { width, height, depth, backUVMargin } = this.spec;
    const toleranceLevels = [
      { margin: backUVMargin, color: 0x00ff88, label: 'ideal' },
      { margin: backUVMargin + 0.5, color: 0xffcc00, label: 'warn' },
      { margin: backUVMargin + 1.5, color: 0xff4444, label: 'error' },
    ];

    for (const level of toleranceLevels) {
      const m = level.margin;
      const points: THREE.Vector3[] = [];
      const hw = width / 2 - m;
      const hh = height / 2 - m;
      const r = this.spec.cornerRadius - m * 0.8;
      const arcSteps = 8;

      const addCornerArc = (cx: number, cy: number, startAng: number) => {
        for (let i = 0; i <= arcSteps; i++) {
          const ang = startAng + (Math.PI / 2) * (i / arcSteps);
          points.push(
            new THREE.Vector3(
              cx + Math.cos(ang) * r,
              cy + Math.sin(ang) * r,
              -depth * 0.5 - 0.2
            )
          );
        }
      };

      points.push(new THREE.Vector3(-hw + r, -hh, -depth * 0.5 - 0.2));
      points.push(new THREE.Vector3(hw - r, -hh, -depth * 0.5 - 0.2));
      addCornerArc(hw - r, -hh + r, -Math.PI / 2);
      points.push(new THREE.Vector3(hw, hh - r, -depth * 0.5 - 0.2));
      addCornerArc(hw - r, hh - r, 0);
      points.push(new THREE.Vector3(-hw + r, hh, -depth * 0.5 - 0.2));
      addCornerArc(-hw + r, hh - r, Math.PI / 2);
      points.push(new THREE.Vector3(-hw, -hh + r, -depth * 0.5 - 0.2));
      addCornerArc(-hw + r, -hh + r, Math.PI);
      points.push(points[0]);

      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const mat = new THREE.LineBasicMaterial({
        color: level.color,
        transparent: true,
        opacity: 0.9,
        linewidth: 2,
      });
      const line = new THREE.Line(geo, mat);
      line.name = `MarginLine_${level.label}`;
      this.marginHelperLines.push(line);
      this.marginHelperGroup.add(line);
    }
  }

  public getPolygonCount(): number {
    let count = 0;
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry) {
        const pos = obj.geometry.attributes.position;
        if (pos) count += pos.count / 3;
      }
    });
    return Math.round(count);
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });
    if (this.backTexture) this.backTexture.dispose();
  }
}
