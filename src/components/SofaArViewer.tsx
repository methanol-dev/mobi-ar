import type { ModelViewerElement } from '@google/model-viewer';
import type { DetailedHTMLProps, HTMLAttributes } from 'react';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AlertTriangle, Pause, Play, RotateCcw } from 'lucide-react';
import { getVariantMeta, STAGE_BACKGROUND } from '@/data/sofa';
import type { DevicePlatform } from '@/utils/deviceEnv';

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
        'touch-action'?: string;
        'auto-rotate'?: boolean;
        'shadow-intensity'?: string;
        'shadow-softness'?: string;
        'environment-image'?: string;
        'interaction-prompt'?: 'auto' | 'none';
        exposure?: string;
        loading?: 'auto' | 'lazy' | 'eager';
      };
    }
  }
}

export type ArScale = 'fixed' | 'auto';

export interface SofaDimensions {
  widthM: number;
  heightM: number;
  depthM: number;
}

export interface ModelInfo {
  variants: string[];
  canActivateAR: boolean;
  dimensions: SofaDimensions | null;
}

export interface SofaArViewerHandle {
  /** Must be called from a user gesture (click / tap). */
  activateAR: () => void;
}

interface SofaArViewerProps {
  platform: DevicePlatform;
  /** Model URL: the bundled sofa, or a blob URL of a GLB the user picked. */
  src: string;
  modelName: string;
  /** True when `src` is a user-picked file rather than the bundled sofa. */
  isCustom: boolean;
  variantName: string | null;
  arScale: ArScale;
  /** Both callbacks must be stable references: they are dependencies of the listener effect. */
  onModelReady: (info: ModelInfo) => void;
  onArStatus: (failed: boolean) => void;
  onUseDefaultModel: () => void;
}

const DEFAULT_ORBIT = '32deg 74deg 105%';

type QuickLookViewerElement = ModelViewerElement & {
  prepareUSDZ?: () => Promise<string>;
};

const wrappedUsdzViewers = new WeakSet<ModelViewerElement>();

export const SofaArViewer = forwardRef<SofaArViewerHandle, SofaArViewerProps>(function SofaArViewer(
  { platform, src, modelName, isCustom, variantName, arScale, onModelReady, onArStatus, onUseDefaultModel },
  ref
) {
  const viewerRef = useRef<ModelViewerElement | null>(null);

  const [moduleReady, setModuleReady] = useState(false);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [progress, setProgress] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);

  useImperativeHandle(ref, () => ({
    activateAR: () => {
      void viewerRef.current?.activateAR();
    },
  }));

  // Load the web component lazily so it ships as its own chunk
  useEffect(() => {
    let active = true;
    import('@google/model-viewer')
      .then(() => {
        if (active) setModuleReady(true);
      })
      .catch((error) => {
        console.error('[SofaArViewer] Failed to load @google/model-viewer:', error);
        if (active) setViewerError('Trình duyệt này không mở được trình xem 3D.');
      });

    return () => {
      active = false;
    };
  }, []);

  // A new model starts from a clean loading state
  useEffect(() => {
    setModelLoaded(false);
    setProgress(0);
    setViewerError(null);
  }, [src]);

  useEffect(() => {
    const el = viewerRef.current;
    if (!el || !moduleReady) return;

    const quickLookEl = el as QuickLookViewerElement;
    if (!wrappedUsdzViewers.has(el) && typeof quickLookEl.prepareUSDZ === 'function') {
      const basePrepareUSDZ = quickLookEl.prepareUSDZ.bind(quickLookEl);
      wrappedUsdzViewers.add(el);
      quickLookEl.prepareUSDZ = async () => {
        const rawUrl = await basePrepareUSDZ();
        if (!rawUrl) return rawUrl;
        try {
          const { patchUsdzBlobUrl } = await import('@/utils/quickLookUsdz');
          return await patchUsdzBlobUrl(rawUrl, quickLookEl.model);
        } catch (error) {
          console.warn('[SofaArViewer] USDZ Quick Look patch failed, falling back:', error);
          return rawUrl;
        }
      };
    }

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

      let dimensions: SofaDimensions | null = null;
      try {
        const size = el.getDimensions();
        dimensions = { widthM: size.x, heightM: size.y, depthM: size.z };
      } catch {
        // Dimensions are optional; the page still works without them
      }

      onModelReady({
        variants: Array.isArray(el.availableVariants) ? el.availableVariants : [],
        canActivateAR: Boolean(el.canActivateAR),
        dimensions,
      });
    };

    const handleError = () => {
      setViewerError(
        isCustom
          ? 'Không đọc được file này. File có thể bị hỏng hoặc dùng tính năng mà trình xem chưa hỗ trợ.'
          : 'Không tải được mô hình sofa. Hãy kiểm tra kết nối mạng rồi thử lại.'
      );
    };

    const handleArStatus = (event: Event) => {
      const status = (event as CustomEvent<{ status: string }>).detail?.status;
      if (status === 'failed') onArStatus(true);
      else if (status === 'session-started' || status === 'object-placed') onArStatus(false);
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
  }, [moduleReady, isCustom, onModelReady, onArStatus]);

  const handleResetView = () => {
    const el = viewerRef.current;
    if (!el) return;
    el.cameraOrbit = DEFAULT_ORBIT;
    el.cameraTarget = 'auto auto auto';
    el.resetTurntableRotation(0);
  };

  const stageTone = variantName ? getVariantMeta(variantName).stage : 'light';

  const iconButtonClass =
    'w-12 h-12 inline-flex items-center justify-center rounded-full bg-white/90 hover:bg-white border border-line text-ink shadow-sm backdrop-blur transition-colors';

  return (
    <div className="relative h-[52dvh] min-h-[320px] max-h-[480px] lg:h-[640px] lg:max-h-none rounded-3xl overflow-hidden border border-line bg-white">
      <model-viewer
        ref={(node) => {
          viewerRef.current = node as ModelViewerElement | null;
        }}
        src={src}
        alt={`${modelName} dạng 3D, có thể xoay và đặt vào phòng bằng AR`}
        ar
        // Scene Viewer is a separate app that downloads the model itself, so it cannot open a blob URL
        ar-modes={isCustom ? 'webxr quick-look' : 'webxr scene-viewer quick-look'}
        ar-scale={arScale}
        ar-placement="floor"
        xr-environment
        variant-name={variantName}
        camera-controls
        camera-orbit={DEFAULT_ORBIT}
        touch-action="pan-y"
        auto-rotate={autoRotate || undefined}
        shadow-intensity="1.2"
        shadow-softness="0.9"
        environment-image="neutral"
        exposure="1.0"
        interaction-prompt="none"
        loading="eager"
        style={{
          width: '100%',
          height: '100%',
          background: STAGE_BACKGROUND[stageTone],
        }}
      >
        {/* Empty slot hides model-viewer's default AR icon; AR is started via activateAR() from the page's own button */}
        <span slot="ar-button" hidden />
      </model-viewer>

      {/* View controls */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          title={autoRotate ? 'Dừng xoay' : 'Tự xoay'}
          aria-label={autoRotate ? 'Dừng xoay tự động' : 'Bật xoay tự động'}
          className={iconButtonClass}
        >
          {autoRotate ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
        </button>
        <button
          type="button"
          onClick={handleResetView}
          title="Về góc nhìn ban đầu"
          aria-label="Về góc nhìn ban đầu"
          className={iconButtonClass}
        >
          <RotateCcw className="w-5 h-5" />
        </button>
      </div>

      {/* Interaction hint */}
      {modelLoaded && (
        <p
          className={`absolute bottom-4 inset-x-0 z-10 text-center text-sm pointer-events-none ${
            stageTone === 'dark' ? 'text-white/80' : 'text-muted'
          }`}
        >
          {platform === 'desktop' ? 'Kéo để xoay · Lăn chuột để phóng to' : 'Vuốt để xoay · Chụm hai ngón để phóng to'}
        </p>
      )}

      {/* Loading overlay */}
      {!modelLoaded && !viewerError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-white/90 p-6 text-center pointer-events-none">
          <p className="text-base font-semibold text-ink">Đang tải {isCustom ? 'mô hình' : 'sofa'} 3D{progress > 0 ? ` · ${progress}%` : '…'}</p>
          <div className="w-56 h-2 rounded-full bg-line overflow-hidden">
            <div
              className="h-full bg-brand transition-all duration-150"
              style={{ width: `${Math.max(progress, 6)}%` }}
            />
          </div>
        </div>
      )}

      {/* Error overlay */}
      {viewerError && (
        <div
          role="alert"
          className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 p-6 text-center bg-white"
        >
          <AlertTriangle className="w-10 h-10 text-amber-600" />
          <p className="text-lg font-semibold text-ink">Không mở được {isCustom ? 'mô hình' : 'sofa'} 3D</p>
          <p className="text-base text-muted max-w-sm">{viewerError}</p>
          <button
            type="button"
            onClick={isCustom ? onUseDefaultModel : () => window.location.reload()}
            className="mt-2 min-h-[48px] px-6 rounded-xl bg-brand hover:bg-brand-dark text-white text-base font-semibold transition-colors"
          >
            {isCustom ? 'Quay lại sofa mẫu' : 'Tải lại trang'}
          </button>
        </div>
      )}
    </div>
  );
});
