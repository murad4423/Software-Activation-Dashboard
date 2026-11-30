import { useEffect, useState } from 'react';

// A tiny hash router: "#/<app key>/device/<fingerprint>" is one device's own page. Anything else is the app's tabs.
// The hash keeps the page on reload, works with the browser's Back button and can be opened in a new tab.

export function parseRoute(hash = window.location.hash) {
  const m = /^#\/([a-z0-9]+)\/device\/([0-9a-f]{16,128})$/i.exec(hash || '');
  return m ? { app: m[1], fp: m[2].toLowerCase() } : { app: null, fp: null };
}

export function deviceHref(appKey, fingerprint) {
  return `#/${appKey}/device/${String(fingerprint).toLowerCase()}`;
}

export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute());
  useEffect(() => {
    const on = () => setRoute(parseRoute());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** Opens a device page: Ctrl/⌘-click or middle-click opens it in a new tab, a plain click in this one. */
export function openDevice(event, appKey, fingerprint) {
  const href = deviceHref(appKey, fingerprint);
  if (event && (event.ctrlKey || event.metaKey || event.button === 1)) {
    window.open(href, '_blank', 'noopener');
    return;
  }
  window.location.hash = href;
}

export function closeDevice() {
  window.location.hash = '';
}
