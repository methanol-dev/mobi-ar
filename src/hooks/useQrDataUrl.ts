import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Generate a local data-URL QR image for a URL without calling external services. */
export function useQrDataUrl(url: string, enabled = true, width = 320): string | null {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !url) return;
    let cancelled = false;

    QRCode.toDataURL(url, {
      width,
      margin: 2,
      color: {
        dark: '#09090b',
        light: '#ffffff',
      },
    })
      .then((result) => {
        if (!cancelled) setDataUrl(result);
      })
      .catch((err) => {
        console.error('[useQrDataUrl] Failed to generate QR code:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [url, enabled, width]);

  return dataUrl;
}
