import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArButton } from '@/components/ArButton';
import { ProductPanel } from '@/components/ProductPanel';
import { QrShareModal } from '@/components/QrShareModal';
import { SofaArViewer } from '@/components/SofaArViewer';
import type { ArScale, ModelInfo, SofaArViewerHandle } from '@/components/SofaArViewer';
import { SOFA } from '@/data/sofa';
import { detectDeviceEnvironment } from '@/utils/deviceEnv';

const COLOR_PARAM = 'color';

function readColorFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(COLOR_PARAM);
}

export function App() {
  const env = useMemo(() => detectDeviceEnvironment(), []);
  const viewerRef = useRef<SofaArViewerHandle>(null);

  // null until the model has loaded: variants, size and AR capability all come from the GLB / device
  const [model, setModel] = useState<ModelInfo | null>(null);
  const [color, setColor] = useState<string | null>(readColorFromUrl);
  const [arScale, setArScale] = useState<ArScale>('fixed');
  const [arFailed, setArFailed] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const handleModelReady = useCallback((info: ModelInfo) => {
    setModel(info);
    // Keep the colour from the URL only if this model really has it
    setColor((prev) => (prev && info.variants.includes(prev) ? prev : (info.variants[0] ?? null)));
  }, []);

  const handleArStatus = useCallback((failed: boolean) => setArFailed(failed), []);
  const handleActivateAR = useCallback(() => viewerRef.current?.activateAR(), []);
  const handleCloseQrModal = useCallback(() => setQrModalOpen(false), []);

  // The chosen colour lives in the URL so the QR code carries it over to the phone
  const shareUrl = useMemo(() => {
    const url = new URL(env.currentUrl);
    if (color) url.searchParams.set(COLOR_PARAM, color);
    return url.toString();
  }, [env.currentUrl, color]);

  useEffect(() => {
    if (color) window.history.replaceState(null, '', shareUrl);
  }, [color, shareUrl]);

  const canActivateAR = model ? model.canActivateAR : null;

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink font-sans">
      <header className="border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <span className="text-xl font-bold tracking-tight text-ink">Decor 3D</span>
          <span className="text-sm text-muted">Demo AR trên điện thoại</span>
        </div>
      </header>

      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8 ${
          canActivateAR ? 'pb-32 lg:pb-8' : ''
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          <section className="lg:col-span-7" aria-label="Sofa 3D">
            <SofaArViewer
              ref={viewerRef}
              platform={env.platform}
              variantName={color}
              arScale={arScale}
              onModelReady={handleModelReady}
              onArStatus={handleArStatus}
            />
          </section>

          <section className="lg:col-span-5" aria-label="Thông tin sản phẩm">
            <ProductPanel
              env={env}
              variants={model?.variants ?? []}
              color={color}
              onColorChange={setColor}
              dimensions={model?.dimensions ?? null}
              arScale={arScale}
              onArScaleChange={setArScale}
              canActivateAR={canActivateAR}
              arFailed={arFailed}
              onActivateAR={handleActivateAR}
              shareUrl={shareUrl}
              onOpenQrModal={() => setQrModalOpen(true)}
            />
          </section>
        </div>
      </main>

      <footer className="border-t border-line py-5 text-sm text-muted">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p>
            Model 3D: {SOFA.credit},{' '}
            <a href={SOFA.licenseUrl} target="_blank" rel="noreferrer" className="underline hover:text-ink">
              {SOFA.licenseName}
            </a>
          </p>
          <p>Task 03 · AR trên điện thoại · Trịnh Xuân Thống</p>
        </div>
      </footer>

      {/* Phones: keep the one primary action reachable by thumb at all times */}
      {canActivateAR && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-line bg-white/95 backdrop-blur px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <ArButton onClick={handleActivateAR} />
        </div>
      )}

      <QrShareModal open={qrModalOpen} url={shareUrl} onClose={handleCloseQrModal} />
    </div>
  );
}

export default App;
