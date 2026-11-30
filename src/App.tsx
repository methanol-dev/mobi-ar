import { useMemo, useState } from 'react';
import { AlertTriangle, QrCode, ShieldAlert, ShieldCheck, Smartphone } from 'lucide-react';
import { MobileGuideCard } from '@/components/MobileGuideCard';
import { QrShareModal } from '@/components/QrShareModal';
import { SofaArViewer } from '@/components/SofaArViewer';
import { detectDeviceEnvironment } from '@/utils/deviceEnv';

export function App() {
  const env = useMemo(() => detectDeviceEnvironment(), []);
  // null = model not loaded yet, so AR capability is still unknown
  const [canActivateAR, setCanActivateAR] = useState<boolean | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-neutral-950 text-neutral-100 font-sans">
      {/* Compact Header */}
      <header className="sticky top-0 z-30 border-b border-neutral-800/80 bg-neutral-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 shrink-0">
              <Smartphone className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Task 03 · Mobile AR
                </span>
              </div>
              <h1 className="text-sm sm:text-base font-bold text-white truncate">
                AR Đặt Sofa Vào Phòng
                <span className="hidden sm:inline"> Thật (model-viewer)</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium ${
                env.isHttps
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                  : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
              }`}
            >
              {env.isHttps ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
              <span>{env.isHttps ? 'HTTPS Sẵn sàng AR' : 'Chưa bật HTTPS'}</span>
            </span>

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-semibold text-white transition-colors"
            >
              <QrCode className="w-4 h-4 text-emerald-400" />
              <span>Quét QR</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contextual Mobile Browser Alerts (In-App WebView / iOS non-Safari) */}
      {(env.inAppBrowserName || env.isIosNonSafari) && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              {env.inAppBrowserName ? (
                <p>
                  Bạn đang mở trong trình duyệt nội bộ của <strong>{env.inAppBrowserName}</strong>. Hãy bấm nút menu{' '}
                  <strong>(...)</strong> và chọn{' '}
                  <strong>{env.platform === 'ios' ? 'Mở bằng Safari' : 'Mở bằng Chrome'}</strong> để kích hoạt Camera AR.
                </p>
              ) : (
                <p>
                  Trên iPhone/iPad, hãy mở link này bằng <strong>Safari</strong> để Apple AR Quick Look chuyển đổi và đặt sofa ổn định nhất.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-3.5 sm:px-6 lg:px-8 py-3.5 sm:py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          <section className="lg:col-span-8" aria-label="Trình xem và đặt sofa 3D AR">
            <SofaArViewer
              env={env}
              onArCapabilityChange={setCanActivateAR}
              onOpenQrModal={() => setQrModalOpen(true)}
            />
          </section>

          <aside className="lg:col-span-4" aria-label="Mã QR và hướng dẫn AR trên điện thoại">
            <MobileGuideCard
              env={env}
              canActivateAR={canActivateAR}
              onOpenQrModal={() => setQrModalOpen(true)}
            />
          </aside>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-neutral-800/80 bg-neutral-950 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-xs text-neutral-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p>
            <span className="font-semibold text-neutral-300">Task 03: AR trên điện thoại</span> · 3D Decor Nội thất · Công nghệ{' '}
            <code className="text-emerald-400">@google/model-viewer</code> · Model 3D: GlamVelvetSofa © 2021 Wayfair,{' '}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-neutral-200"
            >
              CC BY 4.0
            </a>
          </p>
          <p>
            Phụ trách: <span className="text-neutral-200 font-medium">Trịnh Xuân Thống</span> · Deadline{' '}
            <span className="text-neutral-200">11/12/2026</span>
          </p>
        </div>
      </footer>

      <QrShareModal
        open={qrModalOpen}
        url={env.currentUrl}
        isHttps={env.isHttps}
        onClose={() => setQrModalOpen(false)}
      />
    </div>
  );
}

export default App;
