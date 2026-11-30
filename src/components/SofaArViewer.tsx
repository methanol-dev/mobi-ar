import type { ModelViewerElement } from '@google/model-viewer';
import type { DetailedHTMLProps, HTMLAttributes } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Lock,
  MoveDiagonal2,
  QrCode,
  RotateCcw,
  RotateCw,
  Ruler,
  Smartphone,
} from 'lucide-react';
import type { DeviceEnvironment } from '@/utils/deviceEnv';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string;
        alt?: string;
        ar?: boolean;
        'ar-modes'?: string;
        'ar-scale'?: 'auto' | 'fixed';
        'ar-placement'?: 'floor' | 'wall';
        'xr-environment'?: boolean;
        'variant-name'?: string | null;
        'camera-controls'?: boolean;
        'camera-orbit'?: string;
        'camera-target'?: string;
        'touch-action'?: string;
        'auto-rotate'?: boolean;
        'shadow-intensity'?: string;
        'shadow-softness'?: string;
        'environment-image'?: string;
        'interaction-prompt'?: 'auto' | 'none';
        exposure?: string;
        loading?: 'auto' | 'lazy' | 'eager';
        reveal?: 'auto' | 'manual';
      };
    }
  }
}

interface SofaDimensions {
  widthM: string;
  heightM: string;
  depthM: string;
}

interface VariantMeta {
  label: string;
  swatch: string;
}

const VARIANT_META: Record<string, VariantMeta> = {
  Champagne: { label: 'Vàng Kem', swatch: '#ccb799' },
  Navy: { label: 'Xanh Navy', swatch: '#1e3a5f' },
  Gray: { label: 'Xám Ghi', swatch: '#787c82' },
  Black: { label: 'Đen Nhung', swatch: '#20242a' },
  'Pale Pink': { label: 'Hồng Phấn', swatch: '#d99aa1' },
};

const DEFAULT_ORBIT = '32deg 74deg 105%';
const MODEL_URL = '/models/sofa.glb';

interface SofaArViewerProps {
  env: DeviceEnvironment;
  onArCapabilityChange: (canActivate: boolean) => void;
  onOpenQrModal: () => void;
}

export function SofaArViewer({ env, onArCapabilityChange, onOpenQrModal }: SofaArViewerProps) {
  const viewerRef = useRef<ModelViewerElement | null>(null);

  const [moduleReady, setModuleReady] = useState(false);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [progress, setProgress] = useState(0);

  const [autoRotate, setAutoRotate] = useState(true);
  const [arScale, setArScale] = useState<'fixed' | 'auto'>('fixed');
  const [variants, setVariants] = useState<string[]>([]);
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<SofaDimensions | null>(null);

  const [canActivateAR, setCanActivateAR] = useState(false);
  const [arFeedback, setArFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    import('@google/model-viewer')
      .then(() => {
        if (active) setModuleReady(true);
      })
      .catch((error) => {
        console.error('[SofaArViewer] Failed to load @google/model-viewer:', error);
        if (active) {
          setViewerError('Không khởi tạo được trình xem 3D model-viewer trên trình duyệt này.');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const el = viewerRef.current;
    if (!el || !moduleReady) return;

    const handleProgress = (event: Event) => {
      const detail = (event as CustomEvent<{ totalProgress: number }>).detail;
      if (detail && typeof detail.totalProgress === 'number') {
        setProgress(Math.round(detail.totalProgress * 100));
      }
    };

    const handleLoad = () => {
      setModelLoaded(true);
      setProgress(100);
      setViewerError(null);

      const loadedVariants = Array.isArray(el.availableVariants) ? el.availableVariants : [];
      setVariants(loadedVariants);
      setSelectedVariant((prev) => prev ?? loadedVariants[0] ?? null);

      const arSupported = Boolean(el.canActivateAR);
      setCanActivateAR(arSupported);
      onArCapabilityChange(arSupported);

      try {
        const size = el.getDimensions();
        setDimensions({
          widthM: size.x.toFixed(2),
          heightM: size.y.toFixed(2),
          depthM: size.z.toFixed(2),
        });
      } catch {
        // Ignore if dimensions aren't ready yet
      }
    };

    const handleError = () => {
      setViewerError('Không tải được file model sofa (/models/sofa.glb). Hãy kiểm tra kết nối mạng và thử lại.');
    };

    const handleArStatus = (event: Event) => {
      const status = (event as CustomEvent<{ status: string }>).detail?.status;
      if (status === 'failed') {
        setArFeedback(
          env.platform === 'ios'
            ? 'Không mở được AR Quick Look. Hãy chắc chắn bạn đang mở bằng Safari trên iPhone/iPad.'
            : 'Thiết bị chưa hỗ trợ AR hoặc chưa cài Google Play Services for AR trên Chrome.'
        );
      } else if (status === 'session-started' || status === 'object-placed') {
        setArFeedback(null);
      }
    };

    el.addEventListener('progress', handleProgress);
    el.addEventListener('load', handleLoad);
    el.addEventListener('error', handleError);
    el.addEventListener('ar-status', handleArStatus);

    return () => {
      el.removeEventListener('progress', handleProgress);
      el.removeEventListener('load', handleLoad);
      el.removeEventListener('error', handleError);
      el.removeEventListener('ar-status', handleArStatus);
    };
  }, [moduleReady, env.platform, onArCapabilityChange]);

  const handleResetView = () => {
    const el = viewerRef.current;
    if (!el) return;
    el.cameraOrbit = DEFAULT_ORBIT;
    el.cameraTarget = 'auto auto auto';
    el.resetTurntableRotation(0);
  };

  const handleReloadPage = () => {
    window.location.reload();
  };

  return (
    <div className="space-y-3">
      {/* Main 3D / AR Stage */}
      <div className="relative h-[56dvh] min-h-[340px] max-h-[460px] sm:h-[540px] sm:max-h-none lg:h-[580px] rounded-2xl overflow-hidden border border-neutral-800 bg-neutral-900 shadow-2xl">
        <model-viewer
          ref={(node) => {
            viewerRef.current = node as ModelViewerElement | null;
          }}
          src={MODEL_URL}
          alt="Sofa nhung 3D hỗ trợ đặt AR trong phòng"
          ar
          ar-modes="webxr scene-viewer quick-look"
          ar-scale={arScale}
          ar-placement="floor"
          xr-environment
          variant-name={selectedVariant}
          camera-controls
          camera-orbit={DEFAULT_ORBIT}
          touch-action="pan-y"
          auto-rotate={autoRotate || undefined}
          shadow-intensity="1.4"
          shadow-softness="0.8"
          environment-image="neutral"
          exposure="1.0"
          interaction-prompt="auto"
          loading="eager"
          style={{
            width: '100%',
            height: '100%',
            background: 'radial-gradient(circle at 50% 35%, #1c1f26 0%, #0b0d11 100%)',
          }}
        >
          {/* Native AR CTA button shown automatically by model-viewer on supported mobile browsers */}
          <button
            slot="ar-button"
            type="button"
            className="absolute bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 sm:gap-2.5 px-5 sm:px-6 py-3 sm:py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 active:scale-[0.98] text-white font-bold text-xs sm:text-sm shadow-2xl shadow-emerald-500/30 transition-all whitespace-nowrap cursor-pointer"
          >
            <Smartphone className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>Đặt Sofa vào phòng thật (AR)</span>
          </button>
        </model-viewer>

        {/* Top Overlay Bar: Flex layout guarantees dimensions badge & controls never collide */}
        <div className="absolute top-3 inset-x-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
          <div className="min-w-0">
            {dimensions && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-neutral-950/80 backdrop-blur border border-neutral-800 text-[11px] font-medium text-neutral-200 tabular-nums whitespace-nowrap">
                <Ruler className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  {dimensions.widthM}×{dimensions.heightM}×{dimensions.depthM}m
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto">
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              title={autoRotate ? 'Tắt xoay tự động' : 'Bật xoay tự động'}
              aria-label={autoRotate ? 'Tắt xoay tự động' : 'Bật xoay tự động'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium backdrop-blur transition-colors ${
                autoRotate
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-neutral-950/80 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
              }`}
            >
              <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
              <span className="hidden sm:inline">Tự xoay</span>
            </button>

            <button
              type="button"
              onClick={handleResetView}
              title="Đặt lại góc nhìn ban đầu"
              aria-label="Đặt lại góc nhìn ban đầu"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-neutral-950/80 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-300 backdrop-blur transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Góc chuẩn</span>
            </button>

            <button
              type="button"
              onClick={onOpenQrModal}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-950/80 hover:bg-neutral-800 border border-neutral-700 text-xs font-semibold text-white backdrop-blur transition-colors"
            >
              <QrCode className="w-3.5 h-3.5 text-emerald-400" />
              <span>Quét QR</span>
            </button>
          </div>
        </div>

        {/* Desktop / Non-AR Fallback CTA when model-viewer hides slot="ar-button" */}
        {modelLoaded && !canActivateAR && (
          <div className="absolute bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-10 w-[calc(100%-1.5rem)] max-w-md flex justify-center">
            <button
              type="button"
              onClick={onOpenQrModal}
              className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl bg-neutral-900/95 hover:bg-neutral-800 border border-emerald-500/40 text-white text-xs sm:text-sm font-semibold shadow-2xl backdrop-blur transition-all text-center"
            >
              <QrCode className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {env.platform === 'desktop'
                  ? 'Quét mã QR bằng điện thoại để đặt AR'
                  : 'Mở bằng Safari / Chrome (HTTPS) để bật AR'}
              </span>
            </button>
          </div>
        )}

        {/* Loading Overlay */}
        {!modelLoaded && !viewerError && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-neutral-950/85 backdrop-blur-sm p-6 text-center pointer-events-none">
            <div className="w-10 h-10 rounded-full border-2 border-neutral-700 border-t-emerald-400 animate-spin" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">Đang tải mô hình Sofa 3D...</p>
              <p className="text-xs text-neutral-400">{progress > 0 ? `${progress}% (3.14 MB)` : 'Đang khởi tạo'}</p>
            </div>
            <div className="w-52 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-150"
                style={{ width: `${Math.max(progress, 8)}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Overlay */}
        {viewerError && (
          <div
            role="alert"
            className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 p-6 text-center bg-neutral-950/95"
          >
            <AlertTriangle className="w-9 h-9 text-amber-400" />
            <p className="text-sm font-bold text-white">Không tải được mô hình AR</p>
            <p className="text-xs text-neutral-400 max-w-sm">{viewerError}</p>
            <button
              type="button"
              onClick={handleReloadPage}
              className="mt-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
            >
              Tải lại trang
            </button>
          </div>
        )}
      </div>

      {/* AR Failure Notice */}
      {arFeedback && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{arFeedback}</span>
        </div>
      )}

      {/* Control Strip Below Viewer: Color Variants + AR Scale Mode */}
      <div className="bg-neutral-900/80 border border-neutral-800 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
        {/* Built-in KHR_materials_variants from sofa.glb */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
            Màu Sofa (chọn trước khi đặt AR)
          </span>
          {variants.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {variants.map((variant) => {
                const meta = VARIANT_META[variant] ?? { label: variant, swatch: '#71717a' };
                const active = selectedVariant === variant;
                return (
                  <button
                    key={variant}
                    type="button"
                    onClick={() => setSelectedVariant(variant)}
                    className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-500 text-white shadow-sm'
                        : 'bg-neutral-950/60 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                    }`}
                  >
                    <span
                      className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: meta.swatch }}
                    />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-neutral-500">Đang nạp bảng màu từ sofa.glb...</p>
          )}
        </div>

        {/* Scale 1:1 Lock Switch */}
        <div className="space-y-2 sm:text-right shrink-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
            Tỉ lệ khi đặt vào phòng
          </span>
          <div className="grid grid-cols-2 sm:inline-flex rounded-xl bg-neutral-950 p-1 border border-neutral-800">
            <button
              type="button"
              onClick={() => setArScale('fixed')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                arScale === 'fixed' ? 'bg-emerald-600 text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>1:1 Chuẩn mét</span>
            </button>
            <button
              type="button"
              onClick={() => setArScale('auto')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                arScale === 'auto' ? 'bg-emerald-600 text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <MoveDiagonal2 className="w-3.5 h-3.5 shrink-0" />
              <span>Thu phóng tự do</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
