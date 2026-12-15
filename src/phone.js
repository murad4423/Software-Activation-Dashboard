import { useEffect, useState } from 'react';

// Phone layout and the License Admin phone app.

const QUERY = '(max-width: 720px)';

/** True on a phone-sized screen. The PC layout is untouched above 720 px. */
export function useMobile() {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const on = () => setMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return mobile;
}

/**
 * Inside the SmartMed License Admin phone app: the app injects `window.SmartMedAdmin` (a WebMessageListener that only
 * this site's own origin can reach). In a normal browser it does not exist and nothing below is used.
 */
const bridge = () => (typeof window !== 'undefined' ? window.SmartMedAdmin : undefined);
export const inApp = () => !!bridge();

/** Saves a text file (the CSV export). Returns false when not in the app, so the caller uses the browser way. */
export function saveFile(name, mime, text) {
  const b = bridge();
  if (!b) return false;
  b.postMessage(JSON.stringify({ type: 'save', name, mime, text }));
  return true;
}

/** Copies text: through the app when inside it (a WebView may refuse the clipboard API), else the clipboard API. */
export async function copyText(text) {
  const b = bridge();
  if (b) {
    b.postMessage(JSON.stringify({ type: 'copy', text: String(text) }));
    return true;
  }
  try {
    await navigator.clipboard.writeText(String(text));
    return true;
  } catch {
    return false;
  }
}
