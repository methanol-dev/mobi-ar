import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Maximize2,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
} from 'lucide-react';
import { useQrDataUrl } from '@/hooks/useQrDataUrl';
import type { DeviceEnvironment } from '@/utils/deviceEnv';

interface MobileGuideCardProps {
  env: DeviceEnvironment;
  /** null while the model is still loading and AR capability is unknown. */
  canActivateAR: boolean | null;
  onOpenQrModal: () => void;
}

export function MobileGuideCard({ env, canActivateAR, onOpenQrModal }: MobileGuideCardProps) {
  const qrDataUrl = useQrDataUrl(env.currentUrl, true, 240);
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(env.currentUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard rejection
    }
  };

  const isMobile = env.platform !== 'desktop';

  return (
    <div className="flex flex-col gap-4">
      {/* QR Code & Share Card (shown second on phones since user is already on mobile) */}
      <div className={`bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-4 ${isMobile ? 'order-2' : 'order-1'}`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
            <QrCode className="w-4 h-4" /> Mở nhanh trên điện thoại
          </h3>
          <button
            type="button"
            onClick={onOpenQrModal}
            className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-white transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" /> Phóng to
          </button>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onOpenQrModal}
            title="Bấm để phóng to mã QR"
            className="shrink-0 p-2 bg-white rounded-xl hover:scale-[1.03] transition-transform"
          >
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR truy cập nhanh" className="w-24 h-24 block rounded" />
            ) : (
              <div className="w-24 h-24 bg-neutral-100 animate-pulse rounded" />
            )}
          </button>

          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs text-neutral-300 leading-relaxed">
              Quét mã bằng camera điện thoại để đặt sofa trực tiếp vào phòng thật.
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-xs font-medium text-white transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Đã sao chép link' : 'Sao chép link'}</span>
              </button>
            </div>
          </div>
        </div>

        <p className="text-[11px] font-mono text-neutral-400 truncate px-2.5 py-1.5 bg-neutral-950 border border-neutral-800/80 rounded-lg">
          {env.currentUrl}
        </p>

        {!env.isHttps && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Đang chạy HTTP — Điện thoại cần HTTPS</span>
            </div>
            <p className="text-[11px] text-amber-200/80 leading-relaxed">
              Mở thêm 1 terminal tại thư mục gốc và chạy lệnh bên dưới để lấy link HTTPS công khai:
            </p>
            <code className="block px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-[11px] font-mono text-emerald-400 select-all">
              npm run tunnel
            </code>
          </div>
        )}
      </div>

      {/* Device & Platform Compatibility Card */}
      <div className={`bg-neutral-900/80 border border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-3.5 ${isMobile ? 'order-1' : 'order-2'}`}>
        <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-2">
          <Smartphone className="w-4 h-4" /> Trạng thái & Thiết bị hỗ trợ
        </h3>

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800">
            <span className="text-neutral-400 block mb-0.5">Giao thức</span>
            <span className={`font-semibold flex items-center gap-1 ${env.isHttps ? 'text-emerald-400' : 'text-amber-400'}`}>
              {env.isHttps ? <ShieldCheck className="w-3.5 h-3.5" /> : <Terminal className="w-3.5 h-3.5" />}
              {env.isHttps ? 'HTTPS Bảo mật' : env.isLocalhost ? 'HTTP Localhost' : 'HTTP LAN'}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-neutral-950/70 border border-neutral-800">
            <span className="text-neutral-400 block mb-0.5">Chế độ hiện tại</span>
            <span className={`font-semibold flex items-center gap-1 ${canActivateAR ? 'text-emerald-400' : 'text-neutral-200'}`}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              {canActivateAR
                ? 'Sẵn sàng mở AR'
                : env.platform === 'desktop'
                  ? 'Desktop (Quét QR)'
                  : canActivateAR === null
                    ? 'Đang kiểm tra AR'
                    : 'Không hỗ trợ AR'}
            </span>
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          <div
            className={`p-3 rounded-xl border ${
              env.platform === 'ios'
                ? 'bg-sky-500/10 border-sky-500/30'
                : 'bg-neutral-800/40 border-neutral-800'
            }`}
          >
            <div className="font-bold text-white mb-1 flex items-center justify-between">
              <span>iPhone / iPad (iOS)</span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-neutral-800 text-sky-300">
                AR Quick Look
              </span>
            </div>
            <p className="text-[11px] text-neutral-400 leading-relaxed">
              Mở bằng <strong className="text-neutral-200">Safari</strong>. Bấm nút AR,{' '}
              <code className="text-sky-300">model-viewer</code> tự chuyển đổi <code className="text-sky-300">sofa.glb</code> sang{' '}
              <code className="text-sky-300">USDZ</code> ngay trên máy.
            </p>
          </div>

          <div
            className={`p-3 rounded-xl border ${
              env.platform === 'android'
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : 'bg-neutral-800/40 border-neutral-800'
            }`}
          >
            <div className="font-bold text-white mb-1 flex items-center justify-between">
              <span>Android</span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-neutral-800 text-emerald-300">
                WebXR / Scene Viewer
              </span>
            </div>
            <p className="text-[11px] text-neutral-400 leading-relaxed">
              Mở bằng <strong className="text-neutral-200">Chrome</strong> (có{' '}
              <strong className="text-neutral-200">Google Play Services for AR</strong>). Hỗ trợ quét mặt sàn và đặt sofa 3D trực tiếp.
            </p>
          </div>
        </div>

        <p className="text-[11px] text-neutral-400 leading-relaxed pt-1 border-t border-neutral-800/80">
          Mẹo: Nếu gửi link qua Zalo hoặc Messenger, hãy chọn{' '}
          <strong className="text-neutral-200">Mở bằng trình duyệt (Safari / Chrome)</strong> để không bị WebView chặn Camera AR.
        </p>
      </div>
    </div>
  );
}
