import { Check, Copy, X } from 'lucide-react';
import { useEffect } from 'react';
import { useCopyLink } from '@/hooks/useCopyLink';
import { useQrDataUrl } from '@/hooks/useQrDataUrl';

interface QrShareModalProps {
  open: boolean;
  url: string;
  onClose: () => void;
}

/** Large QR code, sized so a room of people can scan it from a projector. */
export function QrShareModal({ open, url, onClose }: QrShareModalProps) {
  const qrDataUrl = useQrDataUrl(url, open, 720);
  const { copied, copy } = useCopyLink(url);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl bg-white p-6 sm:p-8 shadow-2xl space-y-5 text-center"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 w-12 h-12 inline-flex items-center justify-center rounded-full text-muted hover:text-ink hover:bg-paper transition-colors"
        >
          <X className="w-6 h-6" />
        </button>

        <h2 id="qr-modal-title" className="text-2xl font-bold text-ink px-10">
          Quét để xem sofa trong phòng
        </h2>

        <div className="flex justify-center">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Mã QR mở trang này trên điện thoại"
              className="w-[min(72vw,22rem)] h-[min(72vw,22rem)] block"
            />
          ) : (
            <div className="w-[min(72vw,22rem)] h-[min(72vw,22rem)] bg-paper animate-pulse rounded-2xl" />
          )}
        </div>

        <p className="text-base text-muted leading-relaxed">
          iPhone mở bằng Safari. Android mở bằng Chrome.
        </p>

        <button
          type="button"
          onClick={copy}
          className="min-h-[48px] inline-flex items-center gap-2 px-5 rounded-xl border border-line bg-white hover:bg-paper text-ink text-base font-medium transition-colors"
        >
          {copied ? <Check className="w-5 h-5 text-brand" /> : <Copy className="w-5 h-5" />}
          <span>{copied ? 'Đã sao chép' : 'Sao chép link'}</span>
        </button>
      </div>
    </div>
  );
}
