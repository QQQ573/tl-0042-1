import { PhoneSpec } from './types';

export const IPHONE_15_PRO_SPEC: PhoneSpec = {
  width: 77.6,
  height: 159.9,
  depth: 8.25,
  cornerRadius: 12.0,
  frameThickness: 1.5,
  cameraIsland: {
    x: 0,
    y: -45,
    width: 52,
    height: 52,
    depth: 3.5,
    cornerRadius: 10,
    lenses: [
      { x: -11, y: 11, radius: 7.5, depth: 1.8 },
      { x: 11, y: 11, radius: 7.5, depth: 1.8 },
      { x: 0, y: -11, radius: 7.5, depth: 1.8 },
    ],
  },
  buttons: {
    volumeUp: { x: -39.3, y: 30, width: 1.2, height: 16, depth: 4.5 },
    volumeDown: { x: -39.3, y: 5, width: 1.2, height: 16, depth: 4.5 },
    power: { x: 39.3, y: 18, width: 1.2, height: 30, depth: 4.5 },
  },
  backUVMargin: 1.0,
};

export const SCENE_CONSTANTS = {
  WORLD_SCALE: 0.01,
  CAMERA_DISTANCE: 220,
  CAMERA_FOV: 40,
  NEAR: 0.1,
  FAR: 1000,
  BG_COLOR: 0x0f1115,
  AMBIENT_INTENSITY: 0.35,
  MAIN_LIGHT_INTENSITY: 1.2,
  FILL_LIGHT_INTENSITY: 0.5,
  RIM_LIGHT_INTENSITY: 0.8,
  MAX_POLYGONS: 40000,
  SEGMENTS_BODY: 4,
  SEGMENTS_DETAIL: 16,
} as const;
