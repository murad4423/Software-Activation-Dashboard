import { auth } from './firebase';

async function callFunction(name, body) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in.');
  const token = await user.getIdToken();

  let res;
  try {
    res = await fetch(`/.netlify/functions/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body || {}),
  });
  } catch {
    throw new Error('No connection to the server. Check the internet and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new Error(data.message || friendly(res.status));
  }
  return data;
}

// One admin function per desktop app (usg-admin, smrg-admin), see netlify/functions/_shared/handlers.js
export const appAdmin = (app, action, fields) => callFunction(`${app.key}-admin`, { action, ...fields });

/** A server answer without its own message, in words. */
function friendly(status) {
  if (status === 401 || status === 403) return 'Your sign-in has expired or is not allowed. Sign out and sign in again.';
  if (status === 404) return 'The server does not know this action. Reload the page (a newer dashboard may be out).';
  if (status === 429) return 'Too many requests at once. Wait a minute and try again.';
  if (status >= 500) return `The server had a problem (${status}). Try again in a moment.`;
  return `The request failed (${status}).`;
}
