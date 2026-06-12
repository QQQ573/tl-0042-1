import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import type { DesignSnapshot, TextureTransform, MaterialFinish } from '@/three/types';
import { DEFAULT_TRANSFORM } from '@/three/types';

export interface SharedDesignPayload {
  version: 1;
  snapshots: DesignSnapshot[];
  mode: 'single' | 'compare';
  readOnly: boolean;
}

export function generateSnapshotId(): string {
  return 'snap_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function createSnapshot(
  name: string,
  textureDataUrl: string,
  textureFileName: string,
  textureWidth: number,
  textureHeight: number,
  transform: TextureTransform,
  finish: MaterialFinish,
  options: { thumbnailDataUrl?: string } = {}
): DesignSnapshot {
  return {
    id: generateSnapshotId(),
    name,
    createdAt: Date.now(),
    textureDataUrl,
    textureFileName,
    textureWidth,
    textureHeight,
    transform: { ...transform },
    finish,
    thumbnailDataUrl: options.thumbnailDataUrl,
  };
}

export function snapshotToSharePayload(
  snapshot: DesignSnapshot,
  mode: 'single' | 'compare' = 'single',
  readOnly: boolean = false
): SharedDesignPayload {
  return {
    version: 1,
    snapshots: [snapshot],
    mode,
    readOnly,
  };
}

export function twoSnapshotsToComparePayload(
  a: DesignSnapshot,
  b: DesignSnapshot,
  readOnly: boolean = true
): SharedDesignPayload {
  return {
    version: 1,
    snapshots: [a, b],
    mode: 'compare',
    readOnly,
  };
}

export function encodeShareHash(payload: SharedDesignPayload): string {
  const json = JSON.stringify(payload);
  return compressToEncodedURIComponent(json);
}

export function decodeShareHash(hash: string): SharedDesignPayload | null {
  try {
    const clean = hash.startsWith('#') ? hash.slice(1) : hash;
    if (!clean || clean.length < 5) return null;
    const json = decompressFromEncodedURIComponent(clean);
    if (!json) return null;
    const parsed = JSON.parse(json) as SharedDesignPayload;
    if (parsed.version !== 1 || !Array.isArray(parsed.snapshots)) {
      return null;
    }
    for (const snap of parsed.snapshots) {
      if (!snap.transform) snap.transform = { ...DEFAULT_TRANSFORM };
      if (!snap.finish) snap.finish = 'matte';
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getShareUrl(snapshot: DesignSnapshot): string {
  const payload = snapshotToSharePayload(snapshot, 'single', true);
  const hash = encodeShareHash(payload);
  const base = window.location.origin + window.location.pathname;
  return `${base}#${hash}`;
}

export function getCompareUrl(a: DesignSnapshot, b: DesignSnapshot): string {
  const payload = twoSnapshotsToComparePayload(a, b, true);
  const hash = encodeShareHash(payload);
  const base = window.location.origin + window.location.pathname;
  return `${base}#${hash}`;
}

export function copyToClipboard(text: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => resolve(true))
        .catch(() => resolve(fallbackCopy(text)));
    } else {
      resolve(fallbackCopy(text));
    }
  });
}

function fallbackCopy(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const success = document.execCommand('copy');
    document.body.removeChild(ta);
    return success;
  } catch {
    return false;
  }
}

export function generateThumbnail(
  textureDataUrl: string,
  size: number = 256
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, size, size);
      const scale = Math.min(size / img.width, size / img.height) * 0.85;
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (size - dw) / 2;
      const dy = (size - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
      resolve(canvas.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => reject(new Error('缩略图生成失败'));
    img.src = textureDataUrl;
  });
}

export function validateTransform(t: TextureTransform): TextureTransform {
  return {
    offsetX: Math.max(-3, Math.min(3, t.offsetX)),
    offsetY: Math.max(-3, Math.min(3, t.offsetY)),
    scale: Math.max(0.85, Math.min(1.15, t.scale)),
    rotation: Math.max(-12, Math.min(12, t.rotation)),
  };
}
