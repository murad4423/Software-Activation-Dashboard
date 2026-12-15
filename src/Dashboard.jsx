import React, { useEffect, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from './firebase';
import { APPS } from './usg/apps.js';
import LicencePanel from './usg/UsgPanel.jsx';
import { closeDevice, useRoute } from './usg/route.js';

// All the desktop apps (SMRG, USG Reporting, X-ray and the Display Hub) use the same licence system; the switch picks
// the one shown. The TV app is on the end: same update system, no licence (apps.js -> updatesOnly).
const PRODUCTS = [APPS.smrg, APPS.usg, APPS.xray, APPS.displayhub, APPS.visionchart, APPS.diagnostic, APPS.central, APPS.monitor, APPS.displayhubtv];

function readProduct() {
  try {
    const saved = localStorage.getItem('dashboard.product');
    return APPS[saved] ? saved : 'smrg';
  } catch {
    return 'smrg';
  }
}

export default function Dashboard() {
  const [chosen, setProduct] = useState(readProduct);
  const route = useRoute();
  // A device page link ("#/<app>/device/<fp>") opens that app, whatever was chosen last.
  const product = route.fp && APPS[route.app] ? route.app : chosen;
  const current = APPS[product];
  const switchRef = useRef(null);

  // Phone: the product row scrolls sideways; keep the chosen one in view.
  useEffect(() => {
    switchRef.current?.querySelector('button.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [product]);

  function choose(key) {
    if (route.fp) closeDevice();
    setProduct(key);
    try {
      localStorage.setItem('dashboard.product', key);
    } catch {
      // only a convenience
    }
  }

  return (
    <div className="dashboard">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">{current.mark}</span>
          <div>
            <h1>License Admin</h1>
            <span className="muted small">{current.fullName} · licensing, activation &amp; updates</span>
          </div>
        </div>
        <div className="topbar-right">
          <div className="product-switch" role="tablist" aria-label="Software" ref={switchRef}>
            {PRODUCTS.map((p) => (
              <button key={p.key} role="tab" title={p.fullName} aria-selected={product === p.key} className={product === p.key ? 'active' : ''} onClick={() => choose(p.key)}>
                {p.mark}
              </button>
            ))}
          </div>
          <button className="secondary sign-out" onClick={() => window.confirm('Sign out of the License Admin?') && signOut(auth)}>
            Sign out
          </button>
        </div>
      </header>
      <LicencePanel key={product} app={current} />
    </div>
  );
}
