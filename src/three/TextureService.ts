import * as THREE from 'three';
import { PhoneSpec } from './types';
import { IPHONE_15_PRO_SPEC } from './constants';

export interface TextureLoadResult {
  texture: THREE.Texture;
  width: number;
  height: number;
  aspectRatio: number;
  fileName: string;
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

export class TextureService {
  private spec: PhoneSpec;
  private loader: THREE.TextureLoader;

  constructor(spec: PhoneSpec = IPHONE_15_PRO_SPEC) {
    this.spec = spec;
    this.loader = new THREE.TextureLoader();
  }

  public async loadFromFile(file: File): Promise<TextureLoadResult> {
    return new Promise((resolve, reject) => {
      if (!file.type.includes('png') && !file.type.includes('image')) {
        reject(new Error('请上传 PNG 或图片文件'));
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        this.loader.load(
          dataUrl,
          (texture) => {
            const img = texture.image as HTMLImageElement;
            resolve({
              texture,
              width: img.naturalWidth,
              height: img.naturalHeight,
              aspectRatio: img.naturalWidth / img.naturalHeight,
              fileName: file.name,
            });
          },
          undefined,
          (err) => reject(new Error(`纹理加载失败: ${err instanceof Error ? err.message : String(err)}`))
        );
      };
      reader.onerror = () => reject(new Error('文件读取失败'));
      reader.readAsDataURL(file);
    });
  }

  public async loadFromUrl(url: string): Promise<TextureLoadResult> {
    return new Promise((resolve, reject) => {
      this.loader.load(
        url,
        (texture) => {
          const img = texture.image as HTMLImageElement;
          resolve({
            texture,
            width: img.naturalWidth,
            height: img.naturalHeight,
            aspectRatio: img.naturalWidth / img.naturalHeight,
            fileName: url.split('/').pop() || 'texture.png',
          });
        },
        undefined,
        (err) => reject(new Error(`纹理加载失败: ${err instanceof Error ? err.message : String(err)}`))
      );
    });
  }

  public createCanvasTexture(
    width: number,
    height: number,
    drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  ): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    drawFn(ctx, width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  public createGridGuideTexture(): THREE.Texture {
    return this.createCanvasTexture(2048, 4096, (ctx, w, h) => {
      ctx.fillStyle = '#f5f5f7';
      ctx.fillRect(0, 0, w, h);

      const idealMargin = (this.spec.backUVMargin / this.spec.width) * w;

      ctx.strokeStyle = '#00ff88';
      ctx.lineWidth = 4;
      ctx.strokeRect(idealMargin, (this.spec.backUVMargin / this.spec.height) * h, w - idealMargin * 2, h - (this.spec.backUVMargin / this.spec.height) * h * 2);

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
      ctx.lineWidth = 1;
      const gridSize = w / 20;
      for (let x = 0; x <= w; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(255, 68, 68, 0.3)';
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      const tol = ((this.spec.backUVMargin + 1.5) / this.spec.width) * w;
      ctx.strokeRect(tol, (this.spec.backUVMargin + 1.5) / this.spec.height * h, w - tol * 2, h - (this.spec.backUVMargin + 1.5) / this.spec.height * h * 2);
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.font = 'bold 48px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('图案预览参考网格 (1mm=绿线)', w / 2, 100);
    });
  }

  public detectMargins(
    imageData: ImageData,
    toleranceMm: number = 1.5
  ): MarginDetectionResult {
    const { width: imgW, height: imgH, data } = imageData;
    const alphaThreshold = 25;

    const isTransparent = (x: number, y: number): boolean => {
      if (x < 0 || x >= imgW || y < 0 || y >= imgH) return true;
      const idx = (y * imgW + x) * 4 + 3;
      return data[idx] < alphaThreshold;
    };

    const sampleStepX = Math.max(1, Math.floor(imgW / 400));
    const sampleStepY = Math.max(1, Math.floor(imgH / 800));

    let topEdge = imgH;
    for (let y = 0; y < imgH; y += sampleStepY) {
      let hasOpaque = false;
      for (let x = 0; x < imgW; x += sampleStepX) {
        if (!isTransparent(x, y)) {
          hasOpaque = true;
          break;
        }
      }
      if (hasOpaque) {
        topEdge = y;
        break;
      }
    }

    let bottomEdge = 0;
    for (let y = imgH - 1; y >= 0; y -= sampleStepY) {
      let hasOpaque = false;
      for (let x = 0; x < imgW; x += sampleStepX) {
        if (!isTransparent(x, y)) {
          hasOpaque = true;
          break;
        }
      }
      if (hasOpaque) {
        bottomEdge = y;
        break;
      }
    }

    let leftEdge = imgW;
    for (let x = 0; x < imgW; x += sampleStepX) {
      let hasOpaque = false;
      for (let y = 0; y < imgH; y += sampleStepY) {
        if (!isTransparent(x, y)) {
          hasOpaque = true;
          break;
        }
      }
      if (hasOpaque) {
        leftEdge = x;
        break;
      }
    }

    let rightEdge = 0;
    for (let x = imgW - 1; x >= 0; x -= sampleStepX) {
      let hasOpaque = false;
      for (let y = 0; y < imgH; y += sampleStepY) {
        if (!isTransparent(x, y)) {
          hasOpaque = true;
          break;
        }
      }
      if (hasOpaque) {
        rightEdge = x;
        break;
      }
    }

    const mmPerPxX = this.spec.width / imgW;
    const mmPerPxY = this.spec.height / imgH;
    const idealMarginPx = this.spec.backUVMargin / ((mmPerPxX + mmPerPxY) / 2);

    const topPx = topEdge;
    const bottomPx = imgH - bottomEdge - 1;
    const leftPx = leftEdge;
    const rightPx = imgW - rightEdge - 1;

    const top = topPx * mmPerPxY;
    const bottom = bottomPx * mmPerPxY;
    const left = leftPx * mmPerPxX;
    const right = rightPx * mmPerPxX;

    const margins = [top, bottom, left, right];
    const avgMargin = margins.reduce((a, b) => a + b, 0) / 4;
    const deviations = margins.map((m) => Math.abs(m - this.spec.backUVMargin));
    const maxDeviation = Math.max(...deviations);

    const verticalDiff = Math.abs(top - bottom);
    const horizontalDiff = Math.abs(left - right);
    const centeringError = Math.max(verticalDiff, horizontalDiff);

    const warnings: string[] = [];
    if (maxDeviation > toleranceMm) {
      warnings.push(`留白偏差超过容差 ${toleranceMm}mm: 最大偏差 ${maxDeviation.toFixed(2)}mm`);
    }
    if (centeringError > toleranceMm * 1.5) {
      warnings.push(`图案居中误差过大: ${centeringError.toFixed(2)}mm`);
    }
    if (top < this.spec.backUVMargin * 0.5) {
      warnings.push('顶部留白偏小，可能贴到边框');
    }
    if (bottom < this.spec.backUVMargin * 0.5) {
      warnings.push('底部留白偏小，可能贴到边框');
    }
    if (left < this.spec.backUVMargin * 0.5) {
      warnings.push('左侧留白偏小，可能贴到边框');
    }
    if (right < this.spec.backUVMargin * 0.5) {
      warnings.push('右侧留白偏小，可能贴到边框');
    }

    const deviationScore = Math.max(0, 100 - (maxDeviation / toleranceMm) * 50);
    const centeringScore = Math.max(0, 100 - (centeringError / (toleranceMm * 2)) * 40);
    const marginSizeScore = margins.every((m) => m >= this.spec.backUVMargin * 0.8) ? 100 : 50;
    const alignmentScore = Math.round((deviationScore + centeringScore + marginSizeScore) / 3);

    const pass = maxDeviation <= toleranceMm && alignmentScore >= 70;

    return {
      top,
      bottom,
      left,
      right,
      topPx,
      bottomPx,
      leftPx,
      rightPx,
      avgMargin,
      maxDeviation,
      alignmentScore,
      warnings,
      pass,
      toleranceMm,
    };
  }

  public async analyzeTextureMargins(
    texture: THREE.Texture,
    toleranceMm: number = 1.5
  ): Promise<MarginDetectionResult> {
    const img = texture.image as HTMLImageElement;
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return this.detectMargins(imageData, toleranceMm);
  }

  public validateAspectRatio(textureResult: TextureLoadResult): {
    valid: boolean;
    targetRatio: number;
    actualRatio: number;
    diffPercent: number;
  } {
    const targetRatio = this.spec.width / this.spec.height;
    const actualRatio = textureResult.aspectRatio;
    const diffPercent = Math.abs((actualRatio - targetRatio) / targetRatio) * 100;
    return {
      valid: diffPercent < 2,
      targetRatio,
      actualRatio,
      diffPercent,
    };
  }
}
