import { AlertTriangle, Check, Copy, Maximize2, Upload } from 'lucide-react';
import { ArButton } from '@/components/ArButton';
import type { ArScale, SofaDimensions } from '@/components/SofaArViewer';
import { getVariantMeta, SOFA } from '@/data/sofa';
import { useCopyLink } from '@/hooks/useCopyLink';
import { useQrDataUrl } from '@/hooks/useQrDataUrl';
import type { DeviceEnvironment } from '@/utils/deviceEnv';

interface ProductPanelProps {
  env: DeviceEnvironment;
  /** File name of the GLB the user picked; null while the default sofa is shown. */
  customModelName: string | null;
  variants: string[];
  color: string | null;
  onColorChange: (variant: string) => void;
  dimensions: SofaDimensions | null;
  arScale: ArScale;
  onArScaleChange: (scale: ArScale) => void;
  /** null while the model is still loading and AR capability is unknown. */
  canActivateAR: boolean | null;
  arFailed: boolean;
  onActivateAR: () => void;
  shareUrl: string;
  onOpenQrModal: () => void;
  maxUploadMb: number;
  uploadError: string | null;
  onSelectFile: (file: File) => void;
  onUseSofa: () => void;
}

function formatMeters(value: number): string {
  return `${value.toFixed(2).replace('.', ',')} m`;
}

/** Furniture-sized objects sit between a few centimetres and a few metres; anything else is likely a unit mismatch. */
function hasOddSize(dimensions: SofaDimensions): boolean {
  const largest = Math.max(dimensions.widthM, dimensions.heightM, dimensions.depthM);
  return largest > 5 || largest < 0.05;
}

export function ProductPanel({
  env,
  customModelName,
  variants,
  color,
  onColorChange,
  dimensions,
  arScale,
  onArScaleChange,
  canActivateAR,
  arFailed,
  onActivateAR,
  shareUrl,
  onOpenQrModal,
  maxUploadMb,
  uploadError,
  onSelectFile,
  onUseSofa,
}: ProductPanelProps) {
  const isCustom = customModelName !== null;
  const thing = isCustom ? 'mô hình' : 'sofa';
  const isDesktop = env.platform === 'desktop';
  const qrDataUrl = useQrDataUrl(shareUrl, isDesktop, 352);
  const { copied, copy } = useCopyLink(shareUrl);
  const browserName = env.platform === 'ios' ? 'Safari' : 'Chrome';

  return (
    <div className="space-y-7">
      {/* Product */}
      <div className="space-y-2">
        <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-ink break-words">
          {customModelName ?? SOFA.name}
        </h1>
        <p className="text-base text-muted leading-relaxed">
          {isCustom
            ? 'Model do bạn chọn. File chỉ nằm trên máy này và sẽ mất khi tải lại trang.'
            : SOFA.tagline}
        </p>
      </div>

      {/* Colour: an uploaded model only gets swatches if the file ships material variants */}
      <div className={`space-y-3 ${isCustom && variants.length === 0 ? 'hidden' : ''}`}>
        <p className="text-base text-ink">
          <span className="text-muted">Màu: </span>
          <span className="font-semibold">{color ? getVariantMeta(color).label : 'đang tải…'}</span>
        </p>
        <div className="flex flex-wrap gap-3" role="group" aria-label={`Chọn màu ${thing}`}>
          {variants.map((variant) => {
            const meta = getVariantMeta(variant);
            const active = color === variant;
            return (
              <button
                key={variant}
                type="button"
                onClick={() => onColorChange(variant)}
                title={meta.label}
                aria-label={`Màu ${meta.label}`}
                aria-pressed={active}
                className={`w-12 h-12 rounded-full p-1 border-2 transition ${
                  active ? 'border-brand' : 'border-transparent hover:border-line'
                }`}
              >
                <span
                  className="block w-full h-full rounded-full border border-black/10"
                  style={{ backgroundColor: meta.swatch }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Real-world size */}
      {dimensions && (
        <dl className="grid grid-cols-3 gap-3">
          {[
            { label: 'Dài', value: dimensions.widthM },
            { label: 'Sâu', value: dimensions.depthM },
            { label: 'Cao', value: dimensions.heightM },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl bg-white border border-line px-4 py-3">
              <dt className="text-sm text-muted">{item.label}</dt>
              <dd className="text-xl font-semibold text-ink tabular-nums">{formatMeters(item.value)}</dd>
            </div>
          ))}
        </dl>
      )}

      {isCustom && dimensions && hasOddSize(dimensions) && (
        <p className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-base text-amber-900 leading-relaxed">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
          <span>
            Kích thước đọc được trông bất thường, có thể model không dựng theo mét. Khi vào AR hãy chụm hai ngón để
            chỉnh lại cỡ.
          </span>
        </p>
      )}

      {/* View in your room */}
      <div className="rounded-3xl bg-white border border-line p-5 lg:p-6 space-y-4">
        <h2 className="text-xl font-semibold text-ink">Xem trong phòng của bạn</h2>

        {canActivateAR === null && <p className="text-base text-muted">Đang kiểm tra thiết bị…</p>}

        {canActivateAR === true && (
          <>
            {/* Floor detection is done by ARKit / ARCore, not by this page: all we can do is coach the user */}
            <div className="space-y-2 text-base text-muted leading-relaxed">
              <p className="text-ink font-medium">Để {thing} bám sàn và không bị trôi:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Bật đủ đèn trong phòng.</li>
                <li>Hướng camera xuống sàn, rê máy chậm qua lại vài giây.</li>
                <li>Sàn bóng hoặc trơn một màu khó nhận hơn: hãy hướng vào chỗ có thảm, vân gạch hoặc chân đồ vật.</li>
              </ul>
            </div>
            {/* On phones the same button also sits in the sticky bar at the bottom of the screen */}
            <div className="hidden lg:block">
              <ArButton onClick={onActivateAR} />
            </div>
          </>
        )}

        {canActivateAR === false && isDesktop && (
          <div className="space-y-4">
            <div className="flex items-start gap-5">
              <button
                type="button"
                onClick={onOpenQrModal}
                title="Phóng to mã QR"
                aria-label="Phóng to mã QR"
                className="shrink-0 p-2 rounded-2xl border border-line bg-white hover:border-brand transition-colors"
              >
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Mã QR mở trang này trên điện thoại" className="w-36 h-36 block" />
                ) : (
                  <div className="w-36 h-36 bg-paper animate-pulse rounded-lg" />
                )}
              </button>
              {isCustom ? (
                <ol className="space-y-2 text-base text-ink leading-snug list-decimal pl-5">
                  <li>Quét mã để mở trang này trên điện thoại.</li>
                  <li>Bấm “Chọn file .glb” và chọn lại file ngay trên điện thoại.</li>
                  <li>Bấm “Xem trong phòng của bạn”.</li>
                </ol>
              ) : (
                <ol className="space-y-2 text-base text-ink leading-snug list-decimal pl-5">
                  <li>Mở camera điện thoại và quét mã này.</li>
                  <li>Bấm “Xem trong phòng của bạn”.</li>
                  <li>Hướng camera xuống sàn.</li>
                </ol>
              )}
            </div>

            {isCustom && (
              <p className="text-base text-muted leading-relaxed">
                Mã QR chỉ mở trang, không mang theo file: model bạn chọn đang nằm trên máy tính này.
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenQrModal}
                className="min-h-[48px] inline-flex items-center gap-2 px-5 rounded-xl bg-brand hover:bg-brand-dark text-white text-base font-semibold transition-colors"
              >
                <Maximize2 className="w-5 h-5" />
                <span>Phóng to mã QR</span>
              </button>
              <button
                type="button"
                onClick={copy}
                className="min-h-[48px] inline-flex items-center gap-2 px-5 rounded-xl border border-line bg-white hover:bg-paper text-ink text-base font-medium transition-colors"
              >
                {copied ? <Check className="w-5 h-5 text-brand" /> : <Copy className="w-5 h-5" />}
                <span>{copied ? 'Đã sao chép' : 'Sao chép link'}</span>
              </button>
            </div>

            {!env.isHttps && (
              <p className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-sm text-amber-900 leading-relaxed">
                <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
                <span>
                  Trang đang chạy HTTP nên điện thoại sẽ không mở được AR. Chạy{' '}
                  <code className="font-mono font-semibold">npm run tunnel</code> rồi mở link HTTPS trên máy tính này.
                </span>
              </p>
            )}
          </div>
        )}

        {canActivateAR === false && !isDesktop && (
          <div className="space-y-4">
            <p className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-base text-amber-900 leading-relaxed">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
              <span>
                {env.inAppBrowserName
                  ? `Trình duyệt bên trong ${env.inAppBrowserName} không mở được AR. Bấm nút ⋯ rồi chọn “Mở bằng ${browserName}”.`
                  : !env.isHttps
                    ? 'Trang đang chạy HTTP. Hãy mở bằng link HTTPS để dùng AR.'
                    : env.platform === 'ios'
                      ? 'Trình duyệt này chưa mở được AR. Hãy mở link bằng Safari.'
                      : isCustom
                        ? 'Với file tự chọn, máy Android cần Chrome mở được AR ngay trong trang (WebXR) và máy này chưa có. Sofa mẫu vẫn có thể xem bằng AR.'
                        : 'Máy này chưa mở được AR. Hãy dùng Chrome và cài Google Play Services for AR.'}
              </span>
            </p>
            <button
              type="button"
              onClick={copy}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 rounded-xl border border-line bg-white hover:bg-paper text-ink text-base font-medium transition-colors"
            >
              {copied ? <Check className="w-5 h-5 text-brand" /> : <Copy className="w-5 h-5" />}
              <span>{copied ? 'Đã sao chép' : 'Sao chép link để mở bằng trình duyệt khác'}</span>
            </button>
          </div>
        )}

        {arFailed && (
          <p role="status" className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-base text-amber-900 leading-relaxed">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
            <span>
              {env.platform === 'ios'
                ? 'Không mở được AR. Hãy chắc chắn bạn đang dùng Safari.'
                : 'Không mở được AR. Máy cần Chrome và Google Play Services for AR.'}
            </span>
          </p>
        )}

        {/* Size in AR */}
        <label className="flex items-center gap-3 pt-1 text-base text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={arScale === 'fixed'}
            onChange={(event) => onArScaleChange(event.target.checked ? 'fixed' : 'auto')}
            className="w-5 h-5 accent-brand"
          />
          <span>Giữ đúng kích thước thật (tỉ lệ 1:1)</span>
        </label>
      </div>

      {/* Secondary action: try your own GLB. The file never leaves this device. */}
      <div className="rounded-3xl bg-white border border-line p-5 lg:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-ink">Thử model của bạn</h2>
          <p className="text-base text-muted leading-relaxed">
            Chọn một file .glb (tối đa {maxUploadMb} MB) để xem 3D và đặt vào phòng. File không được gửi đi đâu cả.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <label className="min-h-[48px] inline-flex items-center gap-2 px-5 rounded-xl border border-line bg-white hover:bg-paper text-ink text-base font-medium transition-colors cursor-pointer focus-within:border-brand">
            <Upload className="w-5 h-5" />
            <span>{isCustom ? 'Chọn file khác' : 'Chọn file .glb'}</span>
            <input
              type="file"
              // Phones often report no MIME type for .glb, so the real check is done on the file's first bytes
              accept=".glb,model/gltf-binary,application/octet-stream"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Reset so picking the same file again still fires a change event
                event.target.value = '';
                if (file) onSelectFile(file);
              }}
            />
          </label>
          {isCustom && (
            <button
              type="button"
              onClick={onUseSofa}
              className="min-h-[48px] inline-flex items-center px-5 rounded-xl border border-line bg-white hover:bg-paper text-ink text-base font-medium transition-colors"
            >
              Quay lại sofa mẫu
            </button>
          )}
        </div>

        {uploadError && (
          <p role="alert" className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-base text-amber-900 leading-relaxed">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
            <span>{uploadError}</span>
          </p>
        )}
      </div>

      {/* Technical details, collapsed by default: for the presenter, not the shopper */}
      <details className="rounded-2xl border border-line bg-white/60 px-5 py-4 text-base text-muted">
        <summary className="cursor-pointer font-medium text-ink">Thông tin kỹ thuật</summary>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt>Giao thức</dt>
          <dd className="text-ink">{env.isHttps ? 'HTTPS' : env.isLocalhost ? 'HTTP (localhost)' : 'HTTP'}</dd>
          <dt>Thiết bị</dt>
          <dd className="text-ink">
            {env.platform === 'ios' ? 'iPhone / iPad' : env.platform === 'android' ? 'Android' : 'Máy tính'}
          </dd>
          <dt>Chế độ AR</dt>
          <dd className="text-ink">
            {env.platform === 'ios'
              ? 'AR Quick Look (USDZ tạo trên máy)'
              : env.platform === 'android'
                ? isCustom
                  ? 'Chỉ WebXR (Scene Viewer không đọc được file tự chọn)'
                  : 'WebXR, dự phòng Scene Viewer'
                : 'Không có, dùng mã QR'}
          </dd>
          <dt>Thư viện</dt>
          <dd className="text-ink">@google/model-viewer</dd>
        </dl>
      </details>
    </div>
  );
}
