import React, { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from './firebase';
import { daysLeft, fmtDate, fmtEnd, pcDisplayId, toDate, units, usgStatus } from './usg/usgFormat.js';
import { deviceHref } from './usg/route.js';
import Skeleton from './ui/Skeleton.jsx';

// The whole business on one page: every product's licences at a glance, what needs doing (licences ending soon,
// expired ones, reset requests waiting) and what is new since the last visit — instead of opening nine products.

const LAST_VISIT = 'dashboard.lastVisit';

/** When the dashboard was opened before this time (kept per browser). Read once per page load. */
export function useLastVisit() {
  const [since] = useState(() => {
    try { return Number(localStorage.getItem(LAST_VISIT)) || Date.now() - 7 * 86400000; } catch { return Date.now() - 7 * 86400000; }
  });
  useEffect(() => {
    const t = setTimeout(() => { try { localStorage.setItem(LAST_VISIT, String(Date.now())); } catch { /* only a convenience */ } }, 15000);
    return () => clearTimeout(t);
  }, []);
  return since;
}

function useLive(path) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (!path) { setRows([]); return undefined; }
    return onSnapshot(query(collection(db, path)), (snap) => setRows(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setRows([]));
  }, [path]);
  return rows;
}

function ProductFeed({ app, onData }) {
  const devices = useLive(`${app.key}Devices`);
  const resets = useLive(app.updatesOnly ? null : `${app.key}ResetRequests`);
  useEffect(() => { onData(app.key, devices, resets); }, [app.key, devices, resets, onData]);
  return null;
}

/** Live counts for every product: feeds the overview and the badges on the product buttons. */
export function useAllProducts(products, since) {
  const [raw, setRaw] = useState({});
  const onData = useMemo(() => (key, devices, resets) => setRaw((r) => ({ ...r, [key]: { devices, resets } })), []);
  const feeds = products.map((p) => <ProductFeed key={p.key} app={p} onData={onData} />);
  const summary = useMemo(() => {
    const out = {};
    for (const p of products) {
      const r = raw[p.key];
      if (!r || r.devices === null || r.devices === undefined) { out[p.key] = null; continue; }
      const s = { total: 0, trial: 0, paid: 0, ending: 0, expired: 0, resets: 0, fresh: 0 };
      for (const d of r.devices) {
        s.total += 1;
        if ((toDate(d.createdAt)?.getTime() ?? 0) > since) s.fresh += 1;
        if (p.updatesOnly) continue;
        const k = usgStatus(d).key;
        if (k.startsWith('trial-') && !k.endsWith('expired')) s.trial += 1;
        if (k === 'paid-active' || k === 'paid-ending' || k === 'paid-lifetime') s.paid += 1;
        if (k.endsWith('-ending')) s.ending += 1;
        if (k.endsWith('-expired') || k === 'suspended') s.expired += 1;
      }
      s.resets = (r.resets || []).filter((x) => x.status === 'pending').length;
      out[p.key] = s;
    }
    return out;
  }, [raw, products, since]);
  return { feeds, summary, raw };
}

export default function Overview({ products, all, since, onOpen }) {
  const { summary, raw } = all;
  const loading = products.some((p) => summary[p.key] === null || summary[p.key] === undefined);
  const [horizon, setHorizon] = useState(30);

  const attention = useMemo(() => {
    const rows = [];
    for (const p of products) {
      if (p.updatesOnly) continue;
      for (const d of raw[p.key]?.devices || []) {
        if (d.plan === 'lifetime') continue;
        const left = daysLeft(d.endAt);
        if (d.status === 'suspended') continue;
        if (left !== null && left <= horizon && left > -30) rows.push({ p, d, left });
      }
    }
    return rows.sort((a, b) => a.left - b.left);
  }, [products, raw, horizon]);

  const resets = useMemo(() => products.flatMap((p) => (raw[p.key]?.resets || []).filter((r) => r.status === 'pending').map((r) => ({ p, r }))), [products, raw]);
  const fresh = useMemo(() => products.flatMap((p) => (raw[p.key]?.devices || [])
    .filter((d) => (toDate(d.createdAt)?.getTime() ?? 0) > since)
    .map((d) => ({ p, d })))
    .sort((a, b) => (toDate(b.d.createdAt)?.getTime() ?? 0) - (toDate(a.d.createdAt)?.getTime() ?? 0)), [products, raw, since]);

  const totals = Object.values(summary).filter(Boolean).reduce((t, s) => ({
    total: t.total + s.total, ending: t.ending + s.ending, expired: t.expired + s.expired, resets: t.resets + s.resets, paid: t.paid + s.paid,
  }), { total: 0, ending: 0, expired: 0, resets: 0, paid: 0 });

  return (
    <main className="overview">
      <div className="section-head">
        <div>
          <h2>All software</h2>
          <p className="muted">Every product at a glance. New since your last visit ({fmtDate(since, true)}) is marked.</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card"><span className="stat-label">Installations</span><span className="stat-value">{totals.total}</span></div>
        <div className="stat-card stat-success"><span className="stat-label">Paid &amp; active</span><span className="stat-value">{totals.paid}</span></div>
        <div className="stat-card stat-warning"><span className="stat-label">Ending ≤ 7 days</span><span className="stat-value">{totals.ending}</span></div>
        <div className="stat-card stat-danger"><span className="stat-label">Expired / suspended</span><span className="stat-value">{totals.expired}</span></div>
        <div className={`stat-card ${totals.resets ? 'stat-danger' : ''}`}><span className="stat-label">Reset requests</span><span className="stat-value">{totals.resets}</span></div>
      </div>

      <h3 className="usg-subhead">Products</h3>
      <div className="product-grid">
        {products.map((p) => {
          const s = summary[p.key];
          const u = units(p);
          return (
            <button key={p.key} className="product-card" onClick={() => onOpen(p.key)}>
              <div className="product-card-head">
                <span className="brand-mark small-mark">{p.mark}</span>
                <div>
                  <strong>{p.name}</strong>
                  <div className="muted small">{s ? `${s.total} ${s.total === 1 ? u.one : u.many}` : 'Loading…'}</div>
                </div>
              </div>
              {s && !p.updatesOnly && (
                <div className="product-card-chips">
                  {s.ending > 0 && <span className="status status-warning">{s.ending} ending</span>}
                  {s.expired > 0 && <span className="status status-danger">{s.expired} expired</span>}
                  {s.resets > 0 && <span className="status status-danger">{s.resets} reset</span>}
                  {s.trial > 0 && <span className="status status-info">{s.trial} trial</span>}
                  {s.fresh > 0 && <span className="status status-success">{s.fresh} new</span>}
                  {!s.ending && !s.expired && !s.resets && !s.trial && !s.fresh && <span className="status status-muted">All quiet</span>}
                </div>
              )}
              {s && p.updatesOnly && <div className="product-card-chips">{s.fresh > 0 ? <span className="status status-success">{s.fresh} new</span> : <span className="status status-muted">Updates only</span>}</div>}
            </button>
          );
        })}
      </div>

      <div className="section-head attention-head">
        <h3 className="usg-subhead">Licences ending soon</h3>
        <select value={horizon} onChange={(e) => setHorizon(Number(e.target.value))} aria-label="How far ahead">
          <option value={7}>Next 7 days</option>
          <option value={14}>Next 14 days</option>
          <option value={30}>Next 30 days</option>
          <option value={60}>Next 60 days</option>
        </select>
      </div>
      {loading ? <Skeleton rows={4} /> : attention.length === 0 ? <p className="muted empty-state">Nothing ends in the next {horizon} days.</p> : (
        <div className="card-list">
          {attention.map(({ p, d, left }) => (
            <a key={`${p.key}-${d.id}`} className="attn-row" href={deviceHref(p.key, d.fingerprint)} onClick={() => onOpen(p.key)}>
              <span className="mark-chip">{p.mark}</span>
              <div className="attn-main">
                <strong>{d.hospitalName || pcDisplayId(d.fingerprint)}</strong>
                <span className="muted small">{d.hospital?.phone || d.hospital?.contactPerson || units(p).one} · ends {fmtEnd(d.endAt)}</span>
              </div>
              <span className={`status ${left < 0 ? 'status-danger' : left <= 7 ? 'status-warning' : 'status-info'}`}>
                {left < 0 ? `ended ${-left}d ago` : left === 0 ? 'ends today' : `${left}d left`}
              </span>
            </a>
          ))}
        </div>
      )}

      {resets.length > 0 && (
        <>
          <h3 className="usg-subhead">Reset requests waiting</h3>
          <div className="card-list">
            {resets.map(({ p, r }) => (
              <button key={`${p.key}-${r.id}`} className="attn-row" onClick={() => onOpen(p.key, 'resets')}>
                <span className="mark-chip">{p.mark}</span>
                <div className="attn-main">
                  <strong>{r.hospitalName || (r.knownDevice ? '(no name)' : 'Unknown PC')}</strong>
                  <span className="muted small">{r.machineName || pcDisplayId(r.fingerprint)} · {fmtDate(r.createdAt, true)}</span>
                </div>
                <span className="status status-danger">Decide</span>
              </button>
            ))}
          </div>
        </>
      )}

      <h3 className="usg-subhead">New since your last visit</h3>
      {loading ? <Skeleton rows={2} /> : fresh.length === 0 ? <p className="muted empty-state">No new activations.</p> : (
        <div className="card-list">
          {fresh.slice(0, 30).map(({ p, d }) => (
            <a key={`${p.key}-${d.id}`} className="attn-row" href={deviceHref(p.key, d.fingerprint)} onClick={() => onOpen(p.key)}>
              <span className="mark-chip">{p.mark}</span>
              <div className="attn-main">
                <strong>{d.hospitalName || d.model || pcDisplayId(d.fingerprint)}</strong>
                <span className="muted small">{p.updatesOnly ? 'first update check' : 'activated'} {fmtDate(d.createdAt, true)}</span>
              </div>
              {!p.updatesOnly && <span className={`status status-${usgStatus(d).tone}`}>{usgStatus(d).label}</span>}
            </a>
          ))}
        </div>
      )}
    </main>
  );
}
