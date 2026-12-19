import React, { useEffect, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from './firebase';
import { APPS } from './usg/apps.js';
import LicencePanel from './usg/UsgPanel.jsx';
import { closeDevice, useRoute } from './usg/route.js';
import Overview, { useAllProducts, useLastVisit } from './Overview.jsx';
import { useDialog } from './ui/Dialog.jsx';

// All the products use the same licence system; the switch picks the one shown, and ALL (the start page) shows every
// product at once. The TV app is on the end: same update system, no licence (apps.js -> updatesOnly).
const PRODUCTS = [APPS.smrg, APPS.usg, APPS.xray, APPS.endo, APPS.displayhub, APPS.visionchart, APPS.diagnostic, APPS.central, APPS.monitor, APPS.displayhubtv];
const ALL = 'all';

function readProduct() {
  try {
    const saved = localStorage.getItem('dashboard.product');
    return saved === ALL || APPS[saved] ? saved : ALL;
  } catch {
    return ALL;
  }
}

function readTheme() {
  try { return localStorage.getItem('dashboard.theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
}

export default function Dashboard() {
  const [chosen, setProduct] = useState(readProduct);
  const [openTab, setOpenTab] = useState(null);
  const [theme, setTheme] = useState(readTheme);
  const route = useRoute();
  const dialog = useDialog();
  const since = useLastVisit();
  const all = useAllProducts(PRODUCTS, since);
  // A device page link ("#/<app>/device/<fp>") opens that app, whatever was chosen last.
  const product = route.fp && APPS[route.app] ? route.app : chosen;
  const current = product === ALL ? null : APPS[product];
  const switchRef = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('dashboard.theme', theme); } catch { /* only a convenience */ }
  }, [theme]);

  // Phone: the product row scrolls sideways; keep the chosen one in view.
  useEffect(() => {
    switchRef.current?.querySelector('button.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [product]);

  function choose(key, tab = null) {
    if (route.fp && key !== route.app) closeDevice();
    setOpenTab(tab);
    setProduct(key);
    try {
      localStorage.setItem('dashboard.product', key);
    } catch {
      // only a convenience
    }
  }

  async function leave() {
    if (await dialog.confirm({ title: 'Sign out?', message: 'You will need the email and password to sign in again.', ok: 'Sign out' })) signOut(auth);
  }

  /** What a product button says needs doing: licences ending in 7 days, expired ones and waiting reset requests. */
  function badge(key) {
    const s = all.summary[key];
    if (!s) return 0;
    return s.ending + s.resets;
  }

  return (
    <div className="dashboard">
      {all.feeds}
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">{current ? current.mark : 'SM'}</span>
          <div>
            <h1><span className="hide-sm">SmartMed </span>License Admin</h1>
            <span className="muted small">{current ? `${current.fullName} · licences, activation & updates` : 'All software · licences, activation & updates'}</span>
          </div>
        </div>
        <div className="topbar-right">
          <div className="product-switch" role="tablist" aria-label="Software" ref={switchRef}>
            <button role="tab" title="All software" aria-selected={product === ALL} className={product === ALL ? 'active' : ''} onClick={() => choose(ALL)}>ALL</button>
            {PRODUCTS.map((p) => (
              <button key={p.key} role="tab" title={p.fullName} aria-label={p.fullName} aria-selected={product === p.key} className={product === p.key ? 'active' : ''} onClick={() => choose(p.key)}>
                {p.mark}
                {badge(p.key) > 0 && <span className="switch-badge">{badge(p.key)}</span>}
              </button>
            ))}
          </div>
          <button className="secondary icon-btn" title={theme === 'dark' ? 'Light theme' : 'Dark theme'} aria-label="Switch theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark'
              ? <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor" /><g stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></g></svg>
              : <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z" /></svg>}
          </button>
          <button className="secondary sign-out" onClick={leave}>Sign out</button>
        </div>
      </header>
      {current
        ? <LicencePanel key={`${product}-${openTab || ''}`} app={current} initialTab={openTab} />
        : <Overview products={PRODUCTS} all={all} since={since} onOpen={choose} />}
    </div>
  );
}
