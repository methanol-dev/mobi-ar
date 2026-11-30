export type DevicePlatform = 'ios' | 'android' | 'desktop';

export interface DeviceEnvironment {
  platform: DevicePlatform;
  isHttps: boolean;
  isSecureContext: boolean;
  isLocalhost: boolean;
  inAppBrowserName: string | null;
  isIosNonSafari: boolean;
  currentUrl: string;
}

/** Inspect browser protocol, OS platform, and WebView constraints for Mobile WebAR. */
export function detectDeviceEnvironment(): DeviceEnvironment {
  if (typeof window === 'undefined') {
    return {
      platform: 'desktop',
      isHttps: false,
      isSecureContext: false,
      isLocalhost: true,
      inAppBrowserName: null,
      isIosNonSafari: false,
      currentUrl: 'http://localhost:5173',
    };
  }

  const ua = window.navigator.userAgent || '';
  const maxTouchPoints = window.navigator.maxTouchPoints || 0;

  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);

  const platform: DevicePlatform = isIos ? 'ios' : isAndroid ? 'android' : 'desktop';

  let inAppBrowserName: string | null = null;
  if (/Zalo/i.test(ua)) inAppBrowserName = 'Zalo';
  else if (/FBAN|FBAV|Messenger/i.test(ua)) inAppBrowserName = 'Facebook / Messenger';
  else if (/Instagram/i.test(ua)) inAppBrowserName = 'Instagram';
  else if (/Line\//i.test(ua)) inAppBrowserName = 'LINE';
  else if (/TikTok/i.test(ua)) inAppBrowserName = 'TikTok';

  const isIosNonSafari = isIos && /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const host = window.location.hostname;
  const isLocalhost = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';

  return {
    platform,
    isHttps: window.location.protocol === 'https:',
    isSecureContext: window.isSecureContext,
    isLocalhost,
    inAppBrowserName,
    isIosNonSafari,
    currentUrl: window.location.href,
  };
}
