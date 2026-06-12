export type MaterialFinish = 'matte' | 'glossy';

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

export interface MarginAccuracy {
  top: number;
  bottom: number;
  left: number;
  right: number;
  unit: 'mm' | 'px' | 'percent';
  tolerance: number;
  pass: boolean;
}

export interface SceneStats {
  polygons: number;
  fps: number;
  drawCalls: number;
}
