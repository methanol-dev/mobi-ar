import { Check, Copy, QrCode, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { useQrDataUrl } from '@/hooks/useQrDataUrl';

interface QrShareModalProps {
  open: boolean;
  url: string;
  isHttps: boolean;
  onClose: () => void;
}

export function QrShareModal({ open, url, isHttps, onClose }: QrShareModalProps) {
  const qrDataUrl = useQrDataUrl(url, open, 400);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission is blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cửa sổ QR"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mb-1">
            <QrCode className="w-5 h-5" />
          </div>
          <h3 id="qr-modal-title" className="text-base font-bold text-white">
            Quét mã QR mở trên Điện thoại
          </h3>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Dùng Camera iPhone (mở bằng Safari) hoặc Camera/Google Lens trên Android (mở bằng Chrome).
          </p>
        </div>

        <div className="flex justify-center">
          <div className="p-3 bg-white rounded-2xl shadow-inner">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Mã QR mở trang AR Sofa" className="w-52 h-52 block rounded-lg" />
            ) : (
              <div className="w-52 h-52 bg-neutral-100 animate-pulse rounded-lg" />
            )}
          </div>
        </div>

        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] border ${
            isHttps
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
          }`}
        >
          {isHttps ? (
            <>
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>Link đang chạy HTTPS — iPhone & Android bật Camera AR bình thường.</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Link hiện tại chưa phải HTTPS. Hãy dùng link Cloudflare Tunnel để test AR trên điện thoại.</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={url}
            aria-label="Đường dẫn trang WebAR"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-neutral-950 border border-neutral-800 text-[11px] font-mono text-neutral-300 select-all"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Đã chép' : 'Chép'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
