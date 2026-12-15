// Mock of firebase/app (vite.mock.config.js). Also answers the admin functions with sample data.
import { adminAnswer } from './data.js';

const realFetch = window.fetch.bind(window);
window.fetch = async (url, opts) => {
  const m = /\/\.netlify\/functions\/([a-z]+)-admin/.exec(String(url));
  if (!m) return realFetch(url, opts);
  const body = JSON.parse(opts?.body || '{}');
  await new Promise((r) => setTimeout(r, 300));
  return new Response(JSON.stringify(adminAnswer(m[1], body)), { status: 200, headers: { 'Content-Type': 'application/json' } });
};

export const initializeApp = () => ({});
