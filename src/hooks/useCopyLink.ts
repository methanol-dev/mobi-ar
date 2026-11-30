import { useCallback, useEffect, useRef, useState } from 'react';

/** Copy a URL to the clipboard and expose a short-lived "copied" flag for button feedback. */
export function useCopyLink(url: string) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard permission can be blocked (e.g. insecure context); the URL stays visible to copy by hand.
    }
  }, [url]);

  return { copied, copy };
}
