type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

/**
 * Check whether the browser document is currently in fullscreen mode (Standard + WebKit/Safari)
 */
export function isBrowserFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

/**
 * Toggle browser fullscreen mode cleanly across Chrome / Edge / Firefox / Safari / Android browsers
 */
export function toggleBrowserFullscreen(): void {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDoc;
  const root = document.documentElement as FullscreenEl;

  try {
    if (!isBrowserFullscreen()) {
      const p = root.requestFullscreen?.() ?? root.webkitRequestFullscreen?.();
      if (p && typeof (p as Promise<void>).catch === 'function') {
        (p as Promise<void>).catch(() => {});
      }
    } else {
      const p = doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.();
      if (p && typeof (p as Promise<void>).catch === 'function') {
        (p as Promise<void>).catch(() => {});
      }
    }
  } catch {
    // Gracefully ignore if browser environment restricts fullscreen API
  }
}

/**
 * Subscribe to fullscreenenter / fullscreenexit (including ESC key exits)
 */
export function subscribeFullscreenChange(callback: (isFs: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = () => callback(isBrowserFullscreen());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
  };
}
