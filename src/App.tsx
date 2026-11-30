import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArButton } from '@/components/ArButton';
import { ProductPanel } from '@/components/ProductPanel';
import { QrShareModal } from '@/components/QrShareModal';
import { SofaArViewer } from '@/components/SofaArViewer';
import type { ArScale, ModelInfo, SofaArViewerHandle } from '@/components/SofaArViewer';
import { SOFA } from '@/data/sofa';
import { detectDeviceEnvironment } from '@/utils/deviceEnv';

const COLOR_PARAM = 'color';
const MAX_UPLOAD_MB = 40;
const GLB_MAGIC = 'glTF';

interface CustomModel {
  /** Blob URL: only valid in this tab, on this device. */
  url: string;
  name: string;
}

function readColorFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(COLOR_PARAM);
}

export function App() {
  const env = useMemo(() => detectDeviceEnvironment(), []);
  const viewerRef = useRef<SofaArViewerHandle>(null);
  const objectUrlRef = useRef<string | null>(null);

  // null until the model has loaded: variants, size and AR capability all come from the GLB / device
  const [model, setModel] = useState<ModelInfo | null>(null);
  const [color, setColor] = useState<string | null>(readColorFromUrl);
  const [arScale, setArScale] = useState<ArScale>('fixed');
  const [arFailed, setArFailed] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  // A GLB picked by the user; null means the default sofa
  const [customModel, setCustomModel] = useState<CustomModel | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleModelReady = useCallback((info: ModelInfo) => {
    setModel(info);
    // Keep the colour from the URL only if this model really has it
    setColor((prev) => (prev && info.variants.includes(prev) ? prev : (info.variants[0] ?? null)));
  }, []);

  const handleArStatus = useCallback((failed: boolean) => setArFailed(failed), []);
  const handleActivateAR = useCallback(() => viewerRef.current?.activateAR(), []);
  const handleCloseQrModal = useCallback(() => setQrModalOpen(false), []);

  const releaseObjectUrl = () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
  };

  const handleSelectFile = useCallback(async (file: File) => {
    setUploadError(null);

    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > MAX_UPLOAD_MB) {
      setUploadError(
        `File nặng ${sizeMb.toFixed(0)} MB, vượt giới hạn ${MAX_UPLOAD_MB} MB. File lớn dễ làm treo điện thoại.`
      );
      return;
    }

    // Every binary glTF starts with the ASCII bytes "glTF"; the extension alone proves nothing
    let magic = '';
    try {
      magic = await file.slice(0, 4).text();
    } catch {
      // Falls through to the invalid-file message
    }
    if (magic !== GLB_MAGIC) {
      setUploadError('Đây không phải file GLB hợp lệ. Hãy chọn file có đuôi .glb.');
      return;
    }

    releaseObjectUrl();
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;

    setModel(null);
    setArFailed(false);
    setColor(null);
    // Uploaded models are often not authored in metres, so let the user resize them in AR
    setArScale('auto');
    setCustomModel({ url, name: file.name });
  }, []);

  const handleUseSofa = useCallback(() => {
    releaseObjectUrl();
    setUploadError(null);
    setModel(null);
    setArFailed(false);
    setColor(readColorFromUrl());
    setArScale('fixed');
    setCustomModel(null);
  }, []);

  const isCustom = customModel !== null;

  // The chosen sofa colour lives in the URL so the QR code carries it over to the phone.
  // An uploaded model cannot be shared this way: the URL always points at the sofa.
  const shareUrl = useMemo(() => {
    const url = new URL(env.currentUrl);
    if (color && !isCustom) url.searchParams.set(COLOR_PARAM, color);
    return url.toString();
  }, [env.currentUrl, color, isCustom]);

  useEffect(() => {
    if (color && !isCustom) window.history.replaceState(null, '', shareUrl);
  }, [color, isCustom, shareUrl]);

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
          <section className="lg:col-span-7" aria-label="Mô hình 3D">
            <SofaArViewer
              ref={viewerRef}
              platform={env.platform}
              src={customModel?.url ?? SOFA.modelUrl}
              modelName={customModel?.name ?? SOFA.name}
              isCustom={isCustom}
              variantName={color}
              arScale={arScale}
              onModelReady={handleModelReady}
              onArStatus={handleArStatus}
              onUseDefaultModel={handleUseSofa}
            />
          </section>

          <section className="lg:col-span-5" aria-label="Thông tin sản phẩm">
            <ProductPanel
              env={env}
              customModelName={customModel?.name ?? null}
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
              maxUploadMb={MAX_UPLOAD_MB}
              uploadError={uploadError}
              onSelectFile={handleSelectFile}
              onUseSofa={handleUseSofa}
            />
          </section>
        </div>
      </main>

      <footer className="border-t border-line py-5 text-sm text-muted">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p>
            {/* CC BY attribution for the bundled sofa only; a user-picked file is not covered by it */}
            Sofa mẫu: {SOFA.credit},{' '}
            <a href={SOFA.licenseUrl} target="_blank" rel="noreferrer" className="underline hover:text-ink">
              {SOFA.licenseName}
            </a>
            {isCustom && <span>. Model đang xem là file bạn tự chọn, không thuộc ghi công này.</span>}
          </p>
        </div>
      </footer>

      {/* Phones: keep the one primary action reachable by thumb at all times */}
      {canActivateAR && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-line bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <ArButton onClick={handleActivateAR} />
        </div>
      )}

      <QrShareModal open={qrModalOpen} url={shareUrl} onClose={handleCloseQrModal} />
    </div>
  );
}

export default App;
