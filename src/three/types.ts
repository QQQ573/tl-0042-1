export type MaterialFinish = 'matte' | 'glossy';

export interface TextureTransform {
  offsetX: number;
  offsetY: number;
  scale: number;
  rotation: number;
}

export interface DesignSnapshot {
  id: string;
  name: string;
  createdAt: number;
  textureDataUrl: string;
  textureFileName: string;
  textureWidth: number;
  textureHeight: number;
  transform: TextureTransform;
  finish: MaterialFinish;
  marginResult?: MarginDetectionResult;
  thumbnailDataUrl?: string;
}

export interface PhoneSpec {
  width: number;
  height: number;
  depth: number;
  cornerRadius: number;
  frameThickness: number;
  cameraIsland: {
    x: number;
    y: number;
    width: number;
    height: number;
    depth: number;
    cornerRadius: number;
    lenses: { x: number; y: number; radius: number; depth: number }[];
  };
  buttons: {
    volumeUp: { x: number; y: number; width: number; height: number; depth: number };
    volumeDown: { x: number; y: number; width: number; height: number; depth: number };
    power: { x: number; y: number; width: number; height: number; depth: number };
  };
  backUVMargin: number;
}

export interface MarginDetectionResult {
  top: number;
  bottom: number;
  left: number;
  right: number;
  topPx: number;
  bottomPx: number;
  leftPx: number;
  rightPx: number;
  avgMargin: number;
  maxDeviation: number;
  alignmentScore: number;
  warnings: string[];
  pass: boolean;
  toleranceMm: number;
}

export interface CompareDiffItem {
  key: string;
  label: string;
  valueA: number | string;
  valueB: number | string;
  winner: 'A' | 'B' | 'tie';
  unit?: string;
  category: 'margin' | 'alignment' | 'scale' | 'position' | 'rotation';
  betterIsHigher?: boolean;
}

export interface SceneStats {
  polygons: number;
  fps: number;
  drawCalls: number;
}

export const DEFAULT_TRANSFORM: TextureTransform = {
  offsetX: 0,
  offsetY: 0,
  scale: 1.0,
  rotation: 0,
};

export const TRANSFORM_LIMITS = {
  offsetX: { min: -3, max: 3, step: 0.1, unit: 'mm' },
  offsetY: { min: -3, max: 3, step: 0.1, unit: 'mm' },
  scale: { min: 0.85, max: 1.15, step: 0.01, unit: '%' },
  rotation: { min: -12, max: 12, step: 0.5, unit: '°' },
} as const;
