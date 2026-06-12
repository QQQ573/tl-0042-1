import { useEffect, useRef, useState, useCallback } from 'react';
import { SceneManager } from '@/three/SceneManager';
import { PhoneModelBuilder } from '@/three/PhoneModelBuilder';
import { TextureService, type TextureLoadResult, type MarginDetectionResult } from '@/three/TextureService';
import type { MaterialFinish, SceneStats } from '@/three/types';
import { Upload, Sun, Moon, Grid3X3, Eye, EyeOff, RotateCcw, Download, Trash2, CheckCircle2, AlertTriangle, XCircle, Info, Smartphone } from 'lucide-react';
import { clsx } from 'clsx';

export default function PhonePreviewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneManager | null>(null);
  const phoneRef = useRef<PhoneModelBuilder | null>(null);
  const textureSvcRef = useRef<TextureService | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [stats, setStats] = useState<SceneStats>({ polygons: 0, fps: 0, drawCalls: 0 });
  const [finish, setFinish] = useState<MaterialFinish>('matte');
  const [showMarginLines, setShowMarginLines] = useState(false);
  const [textureInfo, setTextureInfo] = useState<TextureLoadResult | null>(null);
  const [marginResult, setMarginResult] = useState<MarginDetectionResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const scene = new SceneManager(containerRef.current, (s) => setStats(s));
    const phone = new PhoneModelBuilder();
    const texSvc = new TextureService();

    sceneRef.current = scene;
    phoneRef.current = phone;
    textureSvcRef.current = texSvc;

    scene.scene.add(phone.group);

    const gridTex = texSvc.createGridGuideTexture();
    phone.setBackTexture(gridTex);

    if (stats.polygons === 0) {
      setTimeout(() => {
        setStats((prev) => ({ ...prev, polygons: phone.getPolygonCount() }));
      }, 500);
    }

    scene.start();

    return () => {
      scene.stop();
      phone.dispose();
      scene.dispose();
    };
  }, []);

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !phoneRef.current || !textureSvcRef.current) return;

    setError(null);
    setAnalyzing(true);
    setMarginResult(null);

    try {
      const result = await textureSvcRef.current.loadFromFile(file);
      const aspectCheck = textureSvcRef.current.validateAspectRatio(result);

      if (!aspectCheck.valid) {
        setError(`图案比例偏差 ${aspectCheck.diffPercent.toFixed(1)}%，建议比例 ${aspectCheck.targetRatio.toFixed(4)}（实际 ${aspectCheck.actualRatio.toFixed(4)}）`);
      }

      phoneRef.current.setBackTexture(result.texture);
      setTextureInfo(result);

      const marginAnalysis = await textureSvcRef.current.analyzeTextureMargins(result.texture, 1.5);
      setMarginResult(marginAnalysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : '上传失败');
    } finally {
      setAnalyzing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, []);

  const handleFinishChange = useCallback((f: MaterialFinish) => {
    setFinish(f);
    phoneRef.current?.setFinish(f);
  }, []);

  const handleToggleMarginLines = useCallback(() => {
    const next = !showMarginLines;
    setShowMarginLines(next);
    phoneRef.current?.showMarginHelpers(next);
  }, [showMarginLines]);

  const handleResetCamera = useCallback(() => {
    sceneRef.current?.resetCamera();
  }, []);

  const handleClearTexture = useCallback(() => {
    if (!phoneRef.current || !textureSvcRef.current) return;
    const gridTex = textureSvcRef.current.createGridGuideTexture();
    phoneRef.current.setBackTexture(gridTex);
    setTextureInfo(null);
    setMarginResult(null);
    setError(null);
  }, []);

  const handleDownloadTemplate = useCallback(() => {
    if (!textureSvcRef.current) return;
    const templateTex = textureSvcRef.current.createGridGuideTexture();
    const canvas = templateTex.image as HTMLCanvasElement;
    const link = document.createElement('a');
    link.download = '手机壳图案模板_参考网格.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    templateTex.dispose();
  }, []);

  return (
    <div className="flex flex-col lg:flex-row w-full h-screen bg-slate-950 text-slate-100 overflow-hidden">
      <div
        ref={containerRef}
        className="flex-1 relative min-h-[50vh] lg:min-h-0 touch-none"
        style={{ cursor: 'grab' }}
      />

      <div className="w-full lg:w-96 h-full bg-slate-900/95 backdrop-blur-sm border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col overflow-y-auto">
        <div className="p-5 border-b border-slate-800">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold">机型预览器</h1>
              <p className="text-xs text-slate-400">Three.js r160 · 60fps 目标</p>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-5 flex-1">
          <section>
            <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-400" />
              上传图案
            </h2>
            <div
              onClick={() => fileInputRef.current?.click()}
              className={clsx(
                'border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all',
                'hover:border-indigo-500 hover:bg-indigo-500/5',
                error ? 'border-red-500/60 bg-red-500/5' : 'border-slate-700'
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              {analyzing ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm text-slate-400">分析图案中...</span>
                </div>
              ) : textureInfo ? (
                <div className="text-left">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                    <span className="text-sm font-medium truncate">{textureInfo.fileName}</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {textureInfo.width} × {textureInfo.height} px · 比例 {textureInfo.aspectRatio.toFixed(4)}
                  </p>
                </div>
              ) : (
                <>
                  <Upload className="w-8 h-8 mx-auto mb-2 text-slate-500" />
                  <p className="text-sm font-medium text-slate-300">点击上传 PNG 图案</p>
                  <p className="text-xs text-slate-500 mt-1">带透明通道 · 建议 2048×4096</p>
                </>
              )}
            </div>
            {error && (
              <div className="mt-2 flex items-start gap-2 text-xs text-amber-400 bg-amber-500/10 p-2 rounded-lg">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            <div className="flex gap-2 mt-3">
              <button
                onClick={handleDownloadTemplate}
                className="flex-1 flex items-center justify-center gap-1.5 text-xs py-2 px-3 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                下载模板
              </button>
              {textureInfo && (
                <button
                  onClick={handleClearTexture}
                  className="flex items-center justify-center gap-1.5 text-xs py-2 px-3 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  清除
                </button>
              )}
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-400" />
              材质高光
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleFinishChange('matte')}
                className={clsx(
                  'flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all',
                  finish === 'matte'
                    ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/30'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                )}
              >
                <Moon className="w-4 h-4" />
                哑光
              </button>
              <button
                onClick={() => handleFinishChange('glossy')}
                className={clsx(
                  'flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all',
                  finish === 'glossy'
                    ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/30'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                )}
              >
                <Sun className="w-4 h-4" />
                亮面
              </button>
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              <Grid3X3 className="w-4 h-4 text-emerald-400" />
              边框验收
            </h2>
            <button
              onClick={handleToggleMarginLines}
              className={clsx(
                'w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all mb-3',
                showMarginLines
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              )}
            >
              {showMarginLines ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              {showMarginLines ? '隐藏验收线框' : '显示验收线框'}
            </button>

            {marginResult ? (
              <div className="space-y-3">
                <div className={clsx(
                  'p-4 rounded-xl border',
                  marginResult.pass
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : 'bg-red-500/10 border-red-500/30'
                )}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-slate-400">对齐评分</span>
                    {marginResult.pass ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-400" />
                    )}
                  </div>
                  <div className="text-3xl font-bold mb-1">{marginResult.alignmentScore}<span className="text-base text-slate-400 font-normal">/100</span></div>
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={clsx(
                        'h-full transition-all rounded-full',
                        marginResult.alignmentScore >= 80 ? 'bg-emerald-400' :
                        marginResult.alignmentScore >= 60 ? 'bg-amber-400' : 'bg-red-400'
                      )}
                      style={{ width: `${marginResult.alignmentScore}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <MarginCard label="顶部" value={marginResult.top} ideal={1.0} unit="mm" />
                  <MarginCard label="底部" value={marginResult.bottom} ideal={1.0} unit="mm" />
                  <MarginCard label="左侧" value={marginResult.left} ideal={1.0} unit="mm" />
                  <MarginCard label="右侧" value={marginResult.right} ideal={1.0} unit="mm" />
                </div>

                <div className="p-3 bg-slate-800/50 rounded-lg text-xs space-y-1.5">
                  <div className="flex justify-between text-slate-400">
                    <span>平均留白</span>
                    <span className="text-slate-200 font-medium">{marginResult.avgMargin.toFixed(2)} mm</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>最大偏差</span>
                    <span className={clsx(
                      'font-medium',
                      marginResult.maxDeviation < 0.8 ? 'text-emerald-400' :
                      marginResult.maxDeviation < 1.5 ? 'text-amber-400' : 'text-red-400'
                    )}>
                      {marginResult.maxDeviation.toFixed(2)} mm
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>验收容差</span>
                    <span className="text-slate-200">±{marginResult.toleranceMm} mm</span>
                  </div>
                </div>

                {marginResult.warnings.length > 0 && (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg space-y-1.5">
                    {marginResult.warnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-1.5 text-xs text-amber-400">
                        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-800">
                <div className="flex items-start gap-2 text-xs text-slate-500">
                  <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-slate-400 mb-1">验收说明</p>
                    <ul className="space-y-0.5 list-disc list-inside">
                      <li>绿线：理想留白 1.0mm</li>
                      <li>黄线：警告区 (+0.5mm)</li>
                      <li>红线：超标区 (+1.5mm)</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-sky-400" />
              视角控制
            </h2>
            <button
              onClick={handleResetCamera}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              重置视角
            </button>
            <p className="text-xs text-slate-500 mt-2 text-center">
              鼠标拖拽旋转 · 滚轮缩放 · 移动端双指操作
            </p>
          </section>
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-900/80">
          <div className="grid grid-cols-3 gap-2 text-center">
            <StatBox label="面数" value={stats.polygons.toLocaleString()} suffix="" accent={stats.polygons < 40000 ? 'emerald' : 'amber'} />
            <StatBox label="FPS" value={String(stats.fps)} suffix="" accent={stats.fps >= 55 ? 'emerald' : stats.fps >= 30 ? 'amber' : 'red'} />
            <StatBox label="DC" value={String(stats.drawCalls)} suffix="" accent="sky" />
          </div>
          <div className="mt-2 text-[10px] text-slate-600 text-center">
            目标: 面数 ≤ 40,000 · FPS ≥ 60 · 1080p 中端本
          </div>
        </div>
      </div>
    </div>
  );
}

function MarginCard({ label, value, ideal, unit }: { label: string; value: number; ideal: number; unit: string }) {
  const diff = value - ideal;
  const status = Math.abs(diff) < 0.5 ? 'ok' : Math.abs(diff) < 1.5 ? 'warn' : 'err';
  return (
    <div className="p-2.5 bg-slate-800/50 rounded-lg">
      <div className="text-[10px] text-slate-500 uppercase tracking-wide mb-1">{label}</div>
      <div className={clsx(
        'text-base font-bold',
        status === 'ok' ? 'text-emerald-400' : status === 'warn' ? 'text-amber-400' : 'text-red-400'
      )}>
        {value.toFixed(2)}<span className="text-xs text-slate-500 font-normal ml-0.5">{unit}</span>
      </div>
      <div className="text-[10px] text-slate-500 mt-0.5">
        {diff >= 0 ? '+' : ''}{diff.toFixed(2)}mm
      </div>
    </div>
  );
}

function StatBox({ label, value, suffix, accent }: { label: string; value: string; suffix: string; accent: 'emerald' | 'amber' | 'red' | 'sky' }) {
  const accentMap = {
    emerald: 'text-emerald-400',
    amber: 'text-amber-400',
    red: 'text-red-400',
    sky: 'text-sky-400',
  };
  return (
    <div className="p-2 bg-slate-800/50 rounded-lg">
      <div className="text-[10px] text-slate-500 uppercase tracking-wide">{label}</div>
      <div className={clsx('text-sm font-bold', accentMap[accent])}>
        {value}{suffix}
      </div>
    </div>
  );
}
