import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { appAdmin } from '../api';
import { AppContext, useApp } from './apps.js';
import { EVENT_TEXT, daysLeft, endInput, endOfDay, fmtDate, fmtEnd, pcDisplayId, toDate, units, usgStatus } from './usgFormat.js';
import { useDialog } from '../ui/Dialog.jsx';
import Skeleton from '../ui/Skeleton.jsx';

const unitsOf = units;
import { closeDevice, deviceHref, openDevice, useRoute } from './route.js';
import { copyText, saveFile, useMobile } from '../phone.js';

// Licences, updates and settings of one desktop app (USG or SMRG, see apps.js). Reads Firestore directly (admin-only
// rules), changes everything through the app's <key>-admin function. Collections: <key>Devices, <key>ResetRequests,
// <key>Events, <key>Config.

/** A live collection. A null path means "this app does not have that collection" and yields an empty list. */
function useCollection(path, ...constraints) {
  const [rows, setRows] = useState(null);
  // A bigger page (Activity "Load older events") is a new query: the caller passes its size in the key.
  const key = constraints.length && typeof constraints[constraints.length - 1] === 'string' ? `${path}|${constraints.pop()}` : path;
  useEffect(() => {
    if (!path) {
      setRows([]);
      return undefined;
    }
    const q = query(collection(db, path), ...constraints);
    return onSnapshot(q, (snap) => setRows(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setRows([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return rows;
}

function useDoc(path, id) {
  const [data, setData] = useState(undefined);
  useEffect(() => onSnapshot(doc(db, path, id), (snap) => setData(snap.exists() ? snap.data() : null), () => setData(null)), [path, id]);
  return data;
}

function StatusBadge({ status }) {
  return <span className={`status status-${status.tone}`}>{status.label}</span>;
}

function CopyChip({ value, label }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="muted">—</span>;
  return (
    <button type="button" className="idchip" title={`Copy ${value}`} onClick={async (e) => {
      e.stopPropagation();
      if (await copyText(value)) { setCopied(true); setTimeout(() => setCopied(false), 1500); }
    }}>
      <code>{label || value}</code>
      <span className="idchip-copy">{copied ? 'copied ✓' : 'copy'}</span>
    </button>
  );
}

function exportCsv(rows, app) {
  const columns = [
    ['hospitalId', (d) => d.hospitalId],
    ['hospitalName', (d) => d.hospitalName],
    ['phone', (d) => d.hospital?.phone],
    ['email', (d) => d.hospital?.email],
    ['contactPerson', (d) => d.hospital?.contactPerson],
    ['address', (d) => d.hospital?.address],
    ['city', (d) => d.hospital?.city],
    ['status', (d) => usgStatus(d).label],
    ['plan', (d) => d.plan],
    ['endAt', (d) => toDate(d.endAt)?.toISOString()],
    ['trialStartAt', (d) => toDate(d.trialStartAt)?.toISOString()],
    ['pcId', (d) => pcDisplayId(d.fingerprint)],
    ['fingerprint', (d) => d.fingerprint],
    ['machineName', (d) => d.machineName],
    ['appVersion', (d) => d.appVersion],
    ['lastSyncAt', (d) => toDate(d.lastSyncAt)?.toISOString()],
    ['note', (d) => d.note],
  ];
  const escape = (v) => (v === undefined || v === null ? '' : `"${String(v).replace(/"/g, '""')}"`);
  const csv = [columns.map((c) => c[0]).join(','), ...rows.map((r) => columns.map((c) => escape(c[1](r))).join(','))].join('\n');
  const name = `${app.key}-devices-${new Date().toISOString().slice(0, 10)}.csv`;
  if (saveFile(name, 'text/csv', '\ufeff' + csv)) return; // the phone app saves it to Downloads
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

// ----- SmartMed Diagnostic: PCs (seats) and add-on modules of one center -----

function ModulesBox({ device, run, busy, setInfo }) {
  const app = useApp();
  const dialog = useDialog();
  const [seats, setSeats] = useState(String(device.maxSeats || ''));
  const [ends, setEnds] = useState({});
  const [codes, setCodes] = useState({});
  useEffect(() => setSeats(String(device.maxSeats || '')), [device.maxSeats]);
  const mods = device.modules || {};
  const later = (msg) => setInfo(`${msg} The server picks it up at its next sync (every 12 hours when online), or give the add-on code.`);
  // what one "seat" is for this product: client PCs (Diagnostic, Central) or room devices (Room Monitor)
  const seatsName = app.seatsLabel || 'PCs';
  const seatsHint = app.seatsHint || 'PCs signed in at once';

  return (
    <div className="usg-action-group">
      <span className="field-label">{seatsName} and add-on modules</span>
      <div className="card-actions">
        <span className="small">{seatsHint}</span>
        <input className="usg-narrow" type="number" min="1" max="500" value={seats} onChange={(e) => setSeats(e.target.value)} />
        <button className="secondary" disabled={!!busy || !(Number(seats) >= 1) || Number(seats) === device.maxSeats} onClick={() => run('seats', 'setSeats', { seats: Number(seats) }, () => later(`${seatsName} set to ${seats}.`))}>Save {seatsName}</button>
      </div>
      <table className="usg-table small stack-table">
        <thead><tr><th>Module</th><th>Status</th><th>Set end</th><th /></tr></thead>
        <tbody>
          {app.modules.map((m) => {
            const cur = mods[m.key];
            const end = toDate(cur?.endAt);
            const state = !cur ? 'not given' : cur.suspended ? 'suspended' : end ? (end < new Date() ? `ended ${fmtEnd(end)}` : `until ${fmtEnd(end)}`) : 'lifetime';
            return (
              <tr key={m.key}>
                <td data-label="Module"><strong>{m.name}</strong></td>
                <td data-label="Status">{state}</td>
                <td data-label="Set end">
                  <input className="usg-mid" type="date" value={ends[m.key] ?? (end ? endInput(end) : '')} onChange={(e) => setEnds({ ...ends, [m.key]: e.target.value })} />
                  <button className="secondary" disabled={!!busy || !ends[m.key]} onClick={() => run(`mod-${m.key}`, 'setModule', { module: m.key, endDate: endOfDay(ends[m.key]) }, () => later(`${m.name} until ${ends[m.key]}.`))}>Save date</button>
                  <button className="secondary" disabled={!!busy} onClick={async () => (await dialog.confirm({ title: `Give ${m.name} for life?`, message: 'The module never ends for this center.', ok: 'Give for life' })) && run(`mod-${m.key}`, 'setModule', { module: m.key, lifetime: true }, () => later(`${m.name} for life.`))}>Lifetime</button>
                </td>
                <td>
                  {cur && (
                    <>
                      <button className="warn-outline" disabled={!!busy} onClick={() => run(`susp-${m.key}`, 'suspendModule', { module: m.key, suspended: !cur.suspended }, () => later(cur.suspended ? `${m.name} unsuspended.` : `${m.name} suspended (data stays, read-only).`))}>{cur.suspended ? 'Unsuspend' : 'Suspend'}</button>
                      <button className="secondary" disabled={!!busy} onClick={() => run(`code-${m.key}`, 'addonCode', { module: m.key }, (r) => setCodes({ ...codes, [m.key]: r.code }))}>Add-on code</button>
                      <button className="danger" disabled={!!busy} onClick={async () => (await dialog.confirm({ title: `Remove ${m.name}?`, message: 'The module is taken away from this center. Its data stays on the server, read-only.', ok: 'Remove', tone: 'danger' })) && run(`rm-${m.key}`, 'removeModule', { module: m.key }, () => later(`${m.name} removed.`))}>Remove</button>
                      {codes[m.key] && <CopyChip value={codes[m.key]} />}
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <span className="muted small">A module bought by a center without internet: send the add-on code; they paste it in Settings → Licence. A removed or expired module keeps its data read-only.</span>
    </div>
  );
}

// ----- one device: actions + history -----

function DeviceActions({ device, section }) {
  const app = useApp();
  const dialog = useDialog();
  const { one } = units(app);
  const fp = device.fingerprint;
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [months, setMonths] = useState('');
  const [amount, setAmount] = useState('');
  const [payNote, setPayNote] = useState('');
  const [endDate, setEndDate] = useState(() => endInput(device.endAt));
  const [note, setNote] = useState(device.note || '');
  const [licenceCode, setLicence] = useState(null);
  const lifetime = device.plan === 'lifetime';
  const events = useCollection(`${app.key}Events`, where('fingerprint', '==', fp), limit(100));

  // Keep the inputs in step with the live record (e.g. after a renewal changed the end date).
  const endIso = endInput(device.endAt);
  useEffect(() => setEndDate(endIso), [endIso]);
  useEffect(() => setNote(device.note || ''), [device.note]);

  async function run(name, action, fields, done) {
    setBusy(name);
    setError('');
    setInfo('');
    try {
      const result = await appAdmin(app, action, { fingerprint: fp, ...fields });
      if (done) done(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  async function renew(n) {
    const label = n === 12 ? '1 year' : `${n} month${n > 1 ? 's' : ''}`;
    if (!(await dialog.confirm({
      title: `Renew for ${label}?`,
      message: <>{device.hospitalName || `This ${one}`} · now ends {fmtEnd(device.endAt)}{amount ? <><br />Amount: {amount}</> : null}{payNote ? <><br />Note: {payNote}</> : null}</>,
      ok: `Renew ${label}`,
    }))) return;
    run(`renew${n}`, 'renew', { months: n, amount, note: payNote }, (r) => {
      setInfo(`Renewed until ${fmtEnd(r.endAt)}. The PC picks it up at its next sync (within 12 hours when online, or "Check for renewal").`);
      setMonths('');
      setAmount('');
      setPayNote('');
    });
  }

  const sortedEvents = useMemo(
    () => (events || []).slice().sort((a, b) => (toDate(b.at)?.getTime() || 0) - (toDate(a.at)?.getTime() || 0)),
    [events]
  );

  const licence = section === 'licence';
  const history = section === 'history';
  return (
    <div className="usg-actions">
      {error && <div className="error">{error}</div>}
      {info && <div className="usg-info">{info}</div>}

      {licence && !lifetime && (
      <div className="usg-action-group">
        <span className="field-label">Renew subscription</span>
        <div className="card-actions">
          <button disabled={!!busy} onClick={() => renew(1)}>{busy === 'renew1' ? 'Working…' : '+1 month'}</button>
          <button disabled={!!busy} onClick={() => renew(12)}>{busy === 'renew12' ? 'Working…' : '+1 year'}</button>
          <input className="usg-narrow" type="number" min="1" max="60" placeholder="months" value={months} onChange={(e) => setMonths(e.target.value)} />
          <button className="secondary" disabled={!!busy || !(Number(months) >= 1)} onClick={() => renew(Number(months))}>+ months</button>
          <input className="usg-mid" placeholder="amount (optional)" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <input className="usg-wide" placeholder="payment note, e.g. bKash TrxID (optional)" value={payNote} onChange={(e) => setPayNote(e.target.value)} />
        </div>
        <span className="muted small">Adds calendar months from the current end date (or from today if it has already ended). 12 months = yearly plan.</span>
      </div>
      )}

      {licence && <div className="usg-action-group">
        <span className="field-label">Lifetime licence</span>
        <div className="card-actions">
          {lifetime ? (
            <>
              <span className="status status-success">Lifetime — activated, never ends</span>
              <button className="warn-outline" disabled={!!busy} onClick={async () => {
                const d = await dialog.prompt({
                  title: 'End the lifetime licence?',
                  message: 'It becomes a normal paid licence that ends on the date you pick.',
                  label: 'Licence ends on', input: 'date', required: true, ok: 'End lifetime', tone: 'warn',
                });
                if (!d) return;
                run('end', 'setEnd', { endDate: endOfDay(d) }, () => setInfo(`Lifetime ended. The licence now ends on ${fmtEnd(endOfDay(d))}.`));
              }}>End lifetime…</button>
            </>
          ) : (
            <button disabled={!!busy} onClick={async () => {
              const from = device.status === 'trial' ? ' It is on a trial now.' : '';
              if (!(await dialog.confirm({
                title: 'Give a lifetime licence?',
                message: `${device.hospitalName || `This ${one}`} never needs renewal again.${from} The amount and payment note above are saved with it.`,
                ok: 'Make lifetime',
              }))) return;
              run('lifetime', 'lifetime', { amount, note: payNote }, () => {
                setInfo('Lifetime licence given. The PC picks it up at its next sync (within 12 hours when online, or "Check licence now").');
                setAmount('');
                setPayNote('');
              });
            }}>{busy === 'lifetime' ? 'Working…' : 'Make lifetime'}</button>
          )}
        </div>
        <span className="muted small">{lifetime
          ? 'No months or dates to manage: this licence is activated for good.'
          : 'Works from a trial or a paid licence. It never ends and needs nothing more from you.'}</span>
      </div>}

      {licence && <div className="usg-action-row">
        {!lifetime && (
        <div className="usg-action-group">
          <span className="field-label">Set exact end date</span>
          <div className="card-actions">
            <input className="usg-mid" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            <button className="secondary" disabled={!!busy || !endDate || endDate === endIso} onClick={async () => {
              if (await dialog.confirm({ title: 'Change the end date?', message: `The licence will end on ${fmtEnd(endOfDay(endDate))} (end of that day). Now: ${fmtEnd(device.endAt)}.`, ok: 'Save date' })) {
                run('end', 'setEnd', { endDate: endOfDay(endDate) }, () => setInfo('End date saved.'));
              }
            }}>Save date</button>
          </div>
        </div>
        )}

        <div className="usg-action-group">
          <span className="field-label">Access</span>
          <div className="card-actions">
            {device.status === 'suspended' ? (
              <button disabled={!!busy} onClick={() => run('unsuspend', 'unsuspend', {}, () => setInfo('Suspension lifted.'))}>Lift suspension</button>
            ) : (
              <button className="warn-outline" disabled={!!busy} onClick={async () => {
                const reason = await dialog.prompt({
                  title: `Suspend this ${one}?`,
                  message: `${device.hospitalName || `This ${one}`} locks at its next sync. You can lift it any time.`,
                  label: 'Reason (optional, only you see it)', input: 'text', ok: 'Suspend', tone: 'warn',
                });
                if (reason !== null) run('suspend', 'suspend', { reason }, () => setInfo(`Suspended. The ${one} locks at its next sync.`));
              }}>Suspend</button>
            )}
            <label className="usg-check">
              <input type="checkbox" checked={device.testDevice === true} disabled={!!busy} onChange={(e) => run('test', 'setTestDevice', { value: e.target.checked })} />
              Test {one} (gets new versions first)
            </label>
          </div>
        </div>
      </div>}

      {section === 'modules' && app.modules && <ModulesBox device={device} run={run} busy={busy} setInfo={setInfo} />}

      {licence && <div className="usg-action-group">
        <span className="field-label">Licence for this {one} (to read out on the phone)</span>
        <div className="card-actions">
          <button className="secondary" disabled={!!busy} onClick={() => run('licence', 'licence', {}, (r) => setLicence(r))}>
            {busy === 'licence' ? 'Working…' : 'Show activation code'}
          </button>
          {licenceCode && <CopyChip value={licenceCode.code} />}
          {licenceCode && <CopyChip value={licenceCode.token} label="licence token" />}
        </div>
      </div>}

      {history && <div className="usg-action-group">
        <span className="field-label">Note (only you see this)</span>
        <div className="card-actions">
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="secondary" disabled={!!busy || note === (device.note || '')} onClick={() => run('note', 'setNote', { note }, () => setInfo('Note saved.'))}>Save note</button>
        </div>
      </div>}

      {history && <div className="usg-action-group">
        <span className="field-label">History</span>
        {sortedEvents.length === 0 ? <span className="muted small">No events yet.</span> : (
          <ul className="usg-history">
            {sortedEvents.map((e) => (
              <li key={e.id}>
                <span className="muted small">{fmtDate(e.at, true)}</span> {EVENT_TEXT[e.type] || e.type}
                {e.type === 'renewed' && ` · ${e.months} month(s) → ${fmtEnd(e.to)}`}
                {e.amount ? ` · ${e.amount}` : ''}
                {e.note ? ` · ${e.note}` : ''}
                {e.reason ? ` · ${e.reason}` : ''}
                {e.rule ? ` · ${e.rule}` : ''}
                {e.via ? ` · ${e.via}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>}

      {licence && <div className="usg-action-group usg-danger-zone">
        <span className="field-label danger-label">Danger zone · reset this {one}</span>
        <div className="card-actions">
          <button className="danger" disabled={!!busy} onClick={async () => {
            if (await dialog.confirm({
              title: `Forget this ${one}?`,
              message: <>{device.hospitalName || pcDisplayId(fp)}<br /><br />Its next activation starts a NEW free trial. A copy of the record is kept in {app.key}DeletedDevices. This cannot be undone here.</>,
              ok: `Forget ${one}`, tone: 'danger',
            })) run('delete', 'deleteDevice');
          }}>Reset (forget {one})</button>
          <span className="muted small">Only for a {one} that should start over (e.g. testing). Normally use Suspend.</span>
        </div>
      </div>}
    </div>
  );
}

// ----- one device: its own update rule -----

const RULE_TEXT = {
  default: 'Default — the version "Released to all" (Test PC: newest)',
  latest: 'Latest — always the newest release',
  none: 'No updates — never offered an update',
  versions: 'Only these versions',
};

export function ruleLabel(policy) {
  const p = policy || { mode: 'default' };
  if (p.mode === 'versions') return `Only ${(p.versions || []).join(', ')}`;
  return { default: 'Default', latest: 'Latest', none: 'No updates' }[p.mode] || 'Default';
}

function UpdateRuleBox({ device }) {
  const app = useApp();
  const current = device.updatePolicy || { mode: 'default', versions: [] };
  const [mode, setMode] = useState(current.mode || 'default');
  const [picked, setPicked] = useState(() => new Set(current.versions || []));
  const [releases, setReleases] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const unit = app.updatesOnly ? 'TV' : app.unit || 'PC';
  const key = JSON.stringify(current);

  useEffect(() => {
    setMode(current.mode || 'default');
    setPicked(new Set(current.versions || []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    let live = true;
    appAdmin(app, 'releases', { fresh: false })
      .then((r) => live && setReleases((r.releases || []).filter((x) => x.manifest)))
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [app]);

  function toggle(v) {
    const next = new Set(picked);
    if (next.has(v)) next.delete(v); else next.add(v);
    setPicked(next);
  }

  async function save() {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await appAdmin(app, 'setUpdatePolicy', { fingerprint: device.fingerprint, mode, versions: [...picked] });
      setInfo(`Saved: ${ruleLabel({ mode, versions: [...picked] })}. The ${unit} uses it at its next update check (within 6 hours, or "Check for update").`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const changed = mode !== (current.mode || 'default') ||
    (mode === 'versions' && JSON.stringify([...picked].sort()) !== JSON.stringify([...(current.versions || [])].sort()));

  return (
    <div className="usg-action-group">
      <span className="field-label">Updates for this {unit}</span>
      {error && <div className="error">{error}</div>}
      {info && <div className="usg-info">{info}</div>}
      <div className="card-actions">
        <select value={mode} onChange={(e) => setMode(e.target.value)} disabled={busy}>
          {Object.entries(RULE_TEXT).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
        <button disabled={busy || !changed || (mode === 'versions' && picked.size === 0)} onClick={save}>{busy ? 'Saving…' : 'Save rule'}</button>
        <span className="muted small">Now: <strong>{ruleLabel(current)}</strong> · installed {device.appVersion || '—'}</span>
      </div>
      {mode === 'versions' && (
        <div className="usg-version-picks">
          {releases === null && <span className="muted small">Loading versions…</span>}
          {releases && releases.length === 0 && <span className="muted small">No signed releases on GitHub.</span>}
          {releases && releases.map((r) => (
            <label key={r.id} className="usg-check">
              <input type="checkbox" checked={picked.has(r.version)} onChange={() => toggle(r.version)} disabled={busy} />
              {r.version}{r.prerelease ? ' (pre-release)' : ''}
            </label>
          ))}
        </div>
      )}
      <span className="muted small">
        Change it any time. "Only these versions" offers the highest chosen version newer than the installed one.
        Android cannot go back to an older version than the one installed. Latest and chosen versions are offered even while updates are paused.
      </span>
    </div>
  );
}

// ----- one device: its own page ("#/<app>/device/<fp>") -----

function DeviceDetails({ d, tv }) {
  if (tv) {
    return (
      <div className="detail-panel">
        <div className="detail-col">
          <div className="detail-item"><span className="field-label">Model</span>{d.model}</div>
          <div className="detail-item"><span className="field-label">Android</span>{d.androidVersion || '—'}</div>
        </div>
        <div className="detail-col">
          <div className="detail-item"><span className="field-label">Version</span>{d.appVersion || '—'}{d.versionCode ? ` (${d.versionCode})` : ''}</div>
          <div className="detail-item"><span className="field-label">Last update check</span>{fmtDate(d.lastUpdateCheckAt, true)}</div>
        </div>
        <div className="detail-col">
          <div className="detail-item"><span className="field-label">Fingerprint</span><code className="wrap">{d.fingerprint}</code></div>
        </div>
      </div>
    );
  }
  return (
    <div className="detail-panel">
      <div className="detail-col">
        <div className="detail-item"><span className="field-label">Email</span>{d.hospital?.email || '—'}</div>
        <div className="detail-item"><span className="field-label">Phone</span>{d.hospital?.phone || '—'}</div>
        <div className="detail-item"><span className="field-label">Address</span>{d.hospital?.address || '—'}</div>
        <div className="detail-item"><span className="field-label">City</span>{d.hospital?.city || '—'}</div>
      </div>
      <div className="detail-col">
        <div className="detail-item"><span className="field-label">Fingerprint</span><code className="wrap">{d.fingerprint}</code></div>
        <div className="detail-item"><span className="field-label">Activated</span>{d.activatedVia || '—'} · {fmtDate(d.createdAt, true)}</div>
        <div className="detail-item"><span className="field-label">Trial</span>{fmtDate(d.trialStartAt)} → {fmtEnd(d.trialEndAt)}</div>
        <div className="detail-item"><span className="field-label">Plan</span>{d.plan || '—'}{d.paidSince ? ` · paid since ${fmtDate(d.paidSince)}` : ''}</div>
      </div>
      <div className="detail-col">
        <div className="detail-item"><span className="field-label">Licence ends</span>{d.plan === 'lifetime' ? 'Never (lifetime)' : <>{fmtEnd(d.endAt)} ({daysLeft(d.endAt)} days)</>}</div>
        <div className="detail-item"><span className="field-label">Version</span>{d.appVersion || '—'}</div>
        <div className="detail-item"><span className="field-label">Last sync</span>{fmtDate(d.lastSyncAt, true)}</div>
        <div className="detail-item"><span className="field-label">Last update check</span>{fmtDate(d.lastUpdateCheckAt, true)}</div>
        {d.status === 'suspended' && <div className="detail-item"><span className="field-label">Suspended because</span>{d.suspendReason || '—'}</div>}
      </div>
    </div>
  );
}

function DevicePage({ devices, fp }) {
  const app = useApp();
  const { one: unit, list } = units(app);
  const back = app.updatesOnly ? 'All TVs' : `All ${list.toLowerCase()}`;
  const [section, setSection] = useState(app.updatesOnly ? 'updates' : 'licence');
  if (devices === null) return <main><Skeleton rows={6} /></main>;
  const d = devices.find((x) => (x.fingerprint || x.id || '').toLowerCase() === fp);
  return (
    <main>
      <div className="device-page-head">
        <button className="secondary" onClick={closeDevice}>← {back}</button>
      </div>
      {!d ? (
        <p className="muted empty-state">This {unit} is not in the list (it may have been reset).</p>
      ) : (
        <>
          <div className="section-head">
            <div>
              <h2>{d.hospitalName || d.model || unit} {!app.updatesOnly && <StatusBadge status={usgStatus(d)} />}</h2>
              {!app.updatesOnly && <p className="device-ends">{d.plan === 'lifetime' ? 'Lifetime licence' : <>Ends {fmtEnd(d.endAt)} · {(() => { const n = daysLeft(d.endAt); return n === null ? '—' : n < 0 ? `${-n} days ago` : `${n} days left`; })()}</>} · version {d.appVersion || '—'}</p>}
              <p className="muted">
                {d.hospitalId ? `#${d.hospitalId} · ` : ''}{unit} <CopyChip value={d.fingerprint} label={pcDisplayId(d.fingerprint)} />
                {d.machineName ? ` · ${d.machineName}` : ''}{d.testDevice ? ` · test ${unit}` : ''}
              </p>
            </div>
          </div>
          <nav className="subtabs" aria-label="Sections">
            {[
              !app.updatesOnly && ['licence', 'Licence'],
              ['details', 'Details'],
              ['updates', 'Updates'],
              app.modules && !app.updatesOnly && ['modules', app.modules.length ? `${app.seatsLabel || 'PCs'} & modules` : app.seatsLabel || 'PCs'],
              !app.updatesOnly && ['history', 'Notes & history'],
            ].filter(Boolean).map(([k, t]) => (
              <button key={k} className={section === k ? 'active' : ''} onClick={() => setSection(k)}>{t}</button>
            ))}
          </nav>
          <div className="card device-page-card">
            {section === 'details' && <DeviceDetails d={d} tv={!!app.updatesOnly} />}
            {section === 'updates' && <UpdateRuleBox key={`rule-${d.id}`} device={d} />}
            {!app.updatesOnly && ['licence', 'modules', 'history'].includes(section) && <DeviceActions key={`${d.id}-${section}`} device={d} section={section} />}
          </div>
        </>
      )}
    </main>
  );
}

// ----- tabs -----

function DeviceCard({ d, app }) {
  const lifetime = d.plan === 'lifetime';
  return (
    <a className="pc-card" href={deviceHref(app.key, d.fingerprint)}>
      <div className="pc-card-top">
        <strong className="pc-card-name">{d.hospitalName || '—'}</strong>
        <StatusBadge status={d._status} />
      </div>
      <div className="muted small">#{d.hospitalId} · {d.hospital?.city || d.hospital?.address || 'no address'}</div>
      <div className="pc-card-grid">
        <div><span className="field-label">Contact</span>{d.hospital?.contactPerson || '—'}<div className="muted small">{d.hospital?.phone || ''}</div></div>
        <div><span className="field-label">{units(app).one}</span><code>{pcDisplayId(d.fingerprint)}</code><div className="muted small">{d.machineName || ''}{d.testDevice ? ` · test ${units(app).one}` : ''}</div></div>
        <div><span className="field-label">Ends</span>{lifetime ? 'Never (lifetime)' : fmtEnd(d.endAt)}</div>
        <div><span className="field-label">Version</span>{d.appVersion || '—'}{d.updatePolicy && d.updatePolicy.mode !== 'default' && <div className="muted small">update: {ruleLabel(d.updatePolicy)}</div>}</div>
        <div className="pc-card-wide"><span className="field-label">Last online</span>{fmtDate(d.lastSyncAt || d.lastSeenAt, true)}</div>
      </div>
      {d.note && <div className="pc-card-note small">{d.note}</div>}
    </a>
  );
}

function DevicesTab({ devices }) {
  const app = useApp();
  const mobile = useMobile();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortKey, setSortKey] = useState('endAt');
  const enriched = useMemo(() => (devices || []).map((d) => ({ ...d, _status: usgStatus(d) })), [devices]);

  const stats = useMemo(() => {
    const s = { total: enriched.length, trial: 0, paid: 0, ending: 0, expired: 0 };
    for (const d of enriched) {
      const k = d._status.key;
      if (k === 'trial-active' || k === 'trial-ending') s.trial += 1;
      if (k === 'paid-active' || k === 'paid-ending' || k === 'paid-lifetime') s.paid += 1;
      if (k.endsWith('-ending')) s.ending += 1;
      if (k.endsWith('-expired') || k === 'suspended') s.expired += 1;
    }
    return s;
  }, [enriched]);

  const filtered = useMemo(() => {
    let rows = enriched;
    const s = search.trim().toLowerCase();
    if (s) {
      rows = rows.filter((d) =>
        [d.hospitalName, d.hospital?.phone, d.hospital?.email, d.hospital?.contactPerson, d.hospital?.address, d.hospital?.city, d.fingerprint, pcDisplayId(d.fingerprint), d.machineName, String(d.hospitalId), d.note]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(s))
      );
    }
    if (statusFilter !== 'all') rows = rows.filter((d) => d._status.key.includes(statusFilter));
    const time = (v) => toDate(v)?.getTime() ?? 0;
    return [...rows].sort((a, b) => {
      if (sortKey === 'hospitalName') return (a.hospitalName || '').localeCompare(b.hospitalName || '');
      if (sortKey === 'endAt') return time(a.endAt) - time(b.endAt);
      return time(b[sortKey]) - time(a[sortKey]);
    });
  }, [enriched, search, statusFilter, sortKey]);

  const u = units(app);
  if (devices === null) return <Skeleton rows={6} />;

  return (
    <div>
      <div className="section-head">
        <div>
          <h2>{app.name}: {u.list}</h2>
          <p className="muted">One row per {u.one}. Renewals and suspensions reach the {u.one} at its next sync (every 12 hours when online).</p>
        </div>
        <button className="secondary" onClick={() => exportCsv(filtered, app)} disabled={filtered.length === 0}>Export CSV</button>
      </div>

      <div className="stat-grid">
        <div className="stat-card"><span className="stat-label">Total {u.many}</span><span className="stat-value">{stats.total}</span></div>
        <div className="stat-card stat-info"><span className="stat-label">On trial</span><span className="stat-value">{stats.trial}</span></div>
        <div className="stat-card stat-success"><span className="stat-label">Paid &amp; active</span><span className="stat-value">{stats.paid}</span></div>
        <div className="stat-card stat-warning"><span className="stat-label">Ending ≤ 7 days</span><span className="stat-value">{stats.ending}</span></div>
        <div className="stat-card stat-danger"><span className="stat-label">Expired / suspended</span><span className="stat-value">{stats.expired}</span></div>
      </div>

      <div className="toolbar">
        <input className="search-input" type="search" placeholder="Search hospital, phone, email, PC ID, hospital ID, note…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="trial-">Trial</option>
          <option value="paid-">Paid</option>
          <option value="-lifetime">Lifetime</option>
          <option value="-ending">Ending soon</option>
          <option value="-expired">Expired</option>
          <option value="suspended">Suspended</option>
        </select>
        <select value={sortKey} onChange={(e) => setSortKey(e.target.value)}>
          <option value="endAt">Sort: ends first</option>
          <option value="createdAt">Sort: newest</option>
          <option value="lastSyncAt">Sort: last seen online</option>
          <option value="hospitalName">Sort: hospital name</option>
        </select>
      </div>

      <p className="muted result-count">{filtered.length} of {enriched.length} shown</p>

      {mobile ? (
        <div className="card-list">
          {filtered.map((d) => <DeviceCard key={d.id} d={d} app={app} />)}
          {filtered.length === 0 && <p className="muted empty-state">{enriched.length === 0 ? `No ${u.one} has activated ${app.name} yet.` : `No ${u.many} match your filters.`}</p>}
        </div>
      ) : (
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th></th>
              <th>Hospital</th>
              <th>Contact</th>
              <th>{u.one}</th>
              <th>Status</th>
              <th>Ends</th>
              <th>Version</th>
              <th>Last online</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((d) => {
              return (
                <React.Fragment key={d.id}>
                  <tr className="table-row-clickable" title={`Open this ${u.one}'s page (Ctrl-click or middle-click: new tab)`}
                    onClick={(e) => openDevice(e, app.key, d.fingerprint)}
                    onAuxClick={(e) => { if (e.button === 1) openDevice(e, app.key, d.fingerprint); }}>
                    <td className="expand-cell"><span className="chevron">›</span></td>
                    <td>
                      <div className="institution-cell">
                        <strong>{d.hospitalName || '—'}</strong>
                        <span className="muted small">#{d.hospitalId} · {d.hospital?.city || d.hospital?.address || 'no address'}</span>
                      </div>
                    </td>
                    <td>
                      <div className="contact-cell">
                        <span>{d.hospital?.contactPerson || '—'}</span>
                        <span className="muted small">{d.hospital?.phone || '—'}</span>
                      </div>
                    </td>
                    <td>
                      <div className="contact-cell">
                        <CopyChip value={d.fingerprint} label={pcDisplayId(d.fingerprint)} />
                        <span className="muted small">{d.machineName || ''}{d.testDevice ? ` · test ${u.one}` : ''}</span>
                      </div>
                    </td>
                    <td><StatusBadge status={d._status} /></td>
                    <td className="small">{d.plan === 'lifetime' ? 'Never (lifetime)' : fmtEnd(d.endAt)}</td>
                    <td className="small">{d.appVersion || '—'}
                      {d.updatePolicy && d.updatePolicy.mode !== 'default' && <div className="muted small">update: {ruleLabel(d.updatePolicy)}</div>}</td>
                    <td className="small">{fmtDate(d.lastSyncAt || d.lastSeenAt, true)}</td>
                  </tr>
                </React.Fragment>
              );
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="empty-state">{enriched.length === 0 ? `No ${u.one} has activated ${app.name} yet.` : `No ${u.many} match your filters.`}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
}

function ResetTab({ requests }) {
  const app = useApp();
  const dialog = useDialog();
  const { one } = units(app);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const pending = (requests || []).filter((r) => r.status === 'pending');
  const decided = (requests || []).filter((r) => r.status !== 'pending').slice(0, 20);

  async function decide(id, action) {
    setBusyId(id);
    setError('');
    try {
      await appAdmin(app, action, { requestId: id });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="section-head">
        <div>
          <h2>Developer reset requests</h2>
          <p className="muted">Sent by the hidden <code>{app.resetFlag}</code> flag. Approving forgets the PC, so its next activation starts a new trial. Approve only PCs you recognise.</p>
        </div>
        <span className="count-pill">{pending.length} pending</span>
      </div>
      {error && <div className="error">{error}</div>}
      {requests === null && <Skeleton rows={3} />}
      {requests && pending.length === 0 && <p className="muted empty-state">No pending requests.</p>}
      <div className="card-list">
        {pending.map((r) => (
          <div className="card" key={r.id}>
            <div className="card-row">
              <strong>{r.hospitalName || (r.knownDevice ? '(no name)' : 'Unknown PC (not registered)')}</strong>
              <span className="badge">{r.machineName || 'PC'}</span>
            </div>
            <div className="card-grid">
              <div><span className="field-label">PC ID</span><CopyChip value={r.fingerprint} label={pcDisplayId(r.fingerprint)} /></div>
              <div><span className="field-label">Requested</span>{fmtDate(r.createdAt, true)}</div>
              <div><span className="field-label">App version</span>{r.appVersion || '—'}</div>
              <div><span className="field-label">IP</span>{r.ip || '—'}</div>
            </div>
            <div className="card-actions">
              <button className="danger" disabled={busyId === r.id} onClick={async () => (await dialog.confirm({ title: 'Approve the reset?', message: <>{r.hospitalName || pcDisplayId(r.fingerprint)}<br /><br />The {one} is forgotten: its next activation starts a NEW free trial. Approve only a {one} you recognise.</>, ok: 'Approve reset', tone: 'danger' })) && decide(r.id, 'approveReset')}>
                {busyId === r.id ? 'Working…' : 'Approve reset'}
              </button>
              <button className="secondary" disabled={busyId === r.id} onClick={() => decide(r.id, 'dismissReset')}>Dismiss</button>
            </div>
          </div>
        ))}
      </div>
      {decided.length > 0 && (
        <>
          <h3 className="usg-subhead">Recently decided</h3>
          <ul className="usg-history">
            {decided.map((r) => (
              <li key={r.id}>{fmtDate(r.decidedAt, true)} · {r.status} · {r.hospitalName || pcDisplayId(r.fingerprint)}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function UpdatesTab({ devices }) {
  const app = useApp();
  const dialog = useDialog();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  // The TV app has no licence and no hospitals: the same screen, with "TV" wherever it says "PC".
  const unit = app.updatesOnly ? 'TV' : app.unit || 'PC';
  const units = `${unit}s`;

  async function load(fresh) {
    setError('');
    setBusy('load');
    try {
      setData(await appAdmin(app, 'releases', { fresh }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  useEffect(() => { load(false); }, []);

  async function act(name, action, fields, ask) {
    if (ask && !(await dialog.confirm(ask))) return;
    setBusy(name);
    setError('');
    try {
      await appAdmin(app, action, fields);
      await load(true);
    } catch (e) {
      setError(e.message);
      setBusy('');
    }
  }

  const versions = useMemo(() => {
    const counts = {};
    for (const d of devices || []) counts[d.appVersion || 'unknown'] = (counts[d.appVersion || 'unknown'] || 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [devices]);
  const testPcs = (devices || []).filter((d) => d.testDevice);
  const bare = (v) => String(v || '').replace(/^v/i, '');
  const onVersion = (v) => (devices || []).filter((d) => bare(d.appVersion) === bare(v)).length;
  const ruled = (devices || []).filter((d) => d.updatePolicy && d.updatePolicy.mode !== 'default');

  const config = data?.config || {};
  const released = config.releasedVersion || null;

  return (
    <div>
      <div className="section-head">
        <div>
          <h2>Updates ({app.name})</h2>
          <p className="muted">
            Releases come from GitHub {data ? <code>{data.repo}</code> : ''}. Customers get ONLY the version you release here; test {units} get the newest signed release (pre-releases too).
          </p>
        </div>
        <button className="secondary" disabled={!!busy} onClick={() => load(true)}>{busy === 'load' ? 'Loading…' : 'Refresh from GitHub'}</button>
      </div>
      {error && <div className="error">{error}</div>}

      <div className="stat-grid usg-stat-3">
        <div className="stat-card stat-success"><span className="stat-label">Released to all</span><span className="stat-value">{released || 'none'}</span></div>
        <div className={`stat-card ${config.paused ? 'stat-danger' : 'stat-info'}`}>
          <span className="stat-label">Update delivery</span>
          <span className="stat-value">{config.paused ? 'Paused' : 'On'}</span>
        </div>
        <div className="stat-card"><span className="stat-label">Test {units}</span><span className="stat-value">{testPcs.length}</span></div>
      </div>

      <div className="card-actions">
        {config.paused ? (
          <button disabled={!!busy} onClick={() => act('pause', 'setPaused', { paused: false })}>Resume updates</button>
        ) : (
          <button className="warn-outline" disabled={!!busy} onClick={() => act('pause', 'setPaused', { paused: true }, { title: 'Pause all updates?', message: `No customer ${unit} is offered an update until you resume. Test ${units} still are.`, ok: 'Pause updates', tone: 'warn' })}>Pause all updates</button>
        )}
        {released && <button className="secondary" disabled={!!busy} onClick={() => act('withdraw', 'setReleased', { version: '' }, { title: `Withdraw ${released}?`, message: 'Customers are not offered any update until you release one again. Nothing already installed changes.', ok: 'Withdraw', tone: 'warn' })}>Withdraw released version</button>}
      </div>

      <h3 className="usg-subhead">Releases on GitHub</h3>
      {!data && !error && <Skeleton rows={4} />}
      {data && (
        <div className="table-wrap stack-wrap">
          <table className="table stack-table">
            <thead>
              <tr><th>Version</th><th>Published</th><th>Package</th><th>Signature</th><th></th></tr>
            </thead>
            <tbody>
              {data.releases.map((r) => {
                const isReleased = released && r.version.replace(/^v/i, '') === String(released).replace(/^v/i, '');
                return (
                  <tr key={r.id}>
                    <td className="stack-title"><strong>{r.version}</strong>{r.prerelease && <span className="badge usg-badge-gap">pre-release</span>}<div className="muted small">{r.name}</div>
                      <div className="small rel-count">{onVersion(r.version)} {onVersion(r.version) === 1 ? unit : units} on it</div>
                      {r.notes && (
                        <details className="rel-notes">
                          <summary>Release notes</summary>
                          <pre>{r.notes}</pre>
                        </details>
                      )}</td>
                    <td className="small" data-label="Published">{fmtDate(r.publishedAt, true)}</td>
                    <td className="small wrap" data-label="Package">{r.zip ? `${r.zip.name} (${(r.zip.size / 1048576).toFixed(1)} MB)` : '—'}</td>
                    <td data-label="Signature">{r.manifest ? <span className="status status-success">Signed ✓</span> : <span className="status status-danger" title={r.problem}>Not usable</span>}
                      {!r.manifest && <div className="muted small">{r.problem}</div>}</td>
                    <td className="stack-action">
                      {isReleased ? <span className="status status-success">Live for all</span> : (
                        <button disabled={!!busy || !r.manifest || r.prerelease} onClick={() => act(`rel-${r.id}`, 'setReleased', { version: r.version }, {
                          title: `Release ${r.version} to all?`,
                          message: <>Every customer {unit} is offered {r.version} at its next update check (about 6 hours).<br /><br />Now released: {released || 'none'} · {onVersion(r.version)} {units} already run {r.version} · test {units}: {testPcs.length}.</>,
                          ok: `Release ${r.version}`,
                        })}>
                          {busy === `rel-${r.id}` ? 'Working…' : 'Release to all'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {data.releases.length === 0 && <tr><td colSpan={5} className="empty-state">No releases on GitHub yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <div className="usg-two-col">
        <div>
          <h3 className="usg-subhead">Versions in use</h3>
          <ul className="usg-history">{versions.map(([v, n]) => <li key={v}><strong>{v}</strong> · {n} {unit}{n > 1 ? 's' : ''}</li>)}</ul>
        </div>
        <div>
          <h3 className="usg-subhead">Test {units}</h3>
          {testPcs.length === 0 ? (
            <p className="muted small">None. Mark a {unit} as "Test {unit}" on its page ({app.updatesOnly ? 'TVs' : unitsOf(app).list} tab).</p>
          ) : (
            <ul className="usg-history">{testPcs.map((d) => <li key={d.id}>{d.hospitalName || d.model || 'TV'} · {pcDisplayId(d.fingerprint)} · {d.appVersion || '—'}</li>)}</ul>
          )}
        </div>
      </div>

      <h3 className="usg-subhead">{units} with their own update rule</h3>
      {ruled.length === 0 ? (
        <p className="muted small">None: every {unit} follows "Released to all". Open a {unit}'s page to give it its own rule (Latest, No updates, or only chosen versions).</p>
      ) : (
        <ul className="usg-history">
          {ruled.map((d) => (
            <li key={d.id}>
              <a href={deviceHref(app.key, d.fingerprint)}>{d.hospitalName || d.model || unit} · {pcDisplayId(d.fingerprint)}</a>
              {' · '}<strong>{ruleLabel(d.updatePolicy)}</strong> · installed {d.appVersion || '—'}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// TVs — the whole "Hospitals / PCs" tab of an updates-only app. A TV has no hospital, no licence and no end date:
// a row is created by the TV's first online update check, and the only things to do with it are "Test TV", a note
// and forgetting it. Forgetting is safe: the next check creates the row again, only without the Test TV flag.
// ---------------------------------------------------------------------------------------------------------------

function TvsTab({ devices }) {
  const app = useApp();
  const dialog = useDialog();
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function act(name, action, fields, ask) {
    if (ask && !(await dialog.confirm(ask))) return;
    setBusy(name);
    setError('');
    try {
      await appAdmin(app, action, fields);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    const list = (devices || []).filter((d) =>
      !s || [d.model, d.appVersion, d.androidVersion, d.note, d.fingerprint, pcDisplayId(d.fingerprint)]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(s))
    );
    return [...list].sort((a, b) => (toDate(b.lastUpdateCheckAt)?.getTime() ?? 0) - (toDate(a.lastUpdateCheckAt)?.getTime() ?? 0));
  }, [devices, search]);

  const testCount = (devices || []).filter((d) => d.testDevice).length;

  return (
    <div>
      <div className="section-head">
        <div>
          <h2>{app.name}: TVs</h2>
          <p className="muted">
            One row per TV, created by that TV's first online update check (every ~6 hours). A TV with no internet
            never appears here and is updated from the Hub over the LAN instead.
          </p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}

      <div className="stat-grid usg-stat-3">
        <div className="stat-card stat-info"><span className="stat-label">TVs checking in</span><span className="stat-value">{(devices || []).length}</span></div>
        <div className="stat-card"><span className="stat-label">Test TVs</span><span className="stat-value">{testCount}</span></div>
        <div className="stat-card"><span className="stat-label">Seen in the last 24 h</span>
          <span className="stat-value">
            {(devices || []).filter((d) => (toDate(d.lastUpdateCheckAt)?.getTime() ?? 0) > Date.now() - 86400000).length}
          </span>
        </div>
      </div>

      <div className="toolbar">
        <input className="search-input" type="search" placeholder="Search model, version, TV id, note…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <span className="muted small">{rows.length} of {(devices || []).length} shown</span>
      </div>

      <div className="table-wrap stack-wrap">
        <table className="table stack-table">
          <thead>
            <tr><th>TV</th><th>Model</th><th>Version</th><th>Android</th><th>Last check</th><th>Note</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id}>
                <td className="stack-title"><CopyChip value={pcDisplayId(d.fingerprint)} label={pcDisplayId(d.fingerprint)} />{d.testDevice && <div><span className="badge">Test TV</span></div>}</td>
                <td className="small" data-label="Model">{d.model || '—'}
                  {d.updatePolicy && d.updatePolicy.mode !== 'default' && <div className="muted small">update: {ruleLabel(d.updatePolicy)}</div>}</td>
                <td className="small" data-label="Version"><strong>{d.appVersion || '—'}</strong>{d.versionCode ? <span className="muted"> ({d.versionCode})</span> : null}</td>
                <td className="small" data-label="Android">{d.androidVersion || '—'}</td>
                <td className="small" data-label="Last check">{fmtDate(d.lastUpdateCheckAt, true)}</td>
                <td className="small" data-label="Note">{d.note || '—'}</td>
                <td className="stack-action">
                  <div className="card-actions">
                    <button disabled={!!busy} onClick={(e) => openDevice(e, app.key, d.fingerprint)}>Open</button>
                    <button
                      className="secondary"
                      disabled={!!busy}
                      onClick={() => act(`test-${d.id}`, 'setTestDevice', { fingerprint: d.fingerprint, value: !d.testDevice },
                        d.testDevice ? null : { title: 'Make this a Test TV?', message: 'It is offered the newest signed release, pre-releases included, before every other TV.', ok: 'Make Test TV' })}
                    >
                      {busy === `test-${d.id}` ? 'Working…' : d.testDevice ? 'Stop testing' : 'Make Test TV'}
                    </button>
                    <button
                      className="secondary"
                      disabled={!!busy}
                      onClick={async () => {
                        const note = await dialog.prompt({ title: 'Note for this TV', label: 'Which ward, which room', input: 'text', value: d.note || '', ok: 'Save note' });
                        if (note !== null) act(`note-${d.id}`, 'setNote', { fingerprint: d.fingerprint, note });
                      }}
                    >
                      Note
                    </button>
                    <button
                      className="danger"
                      disabled={!!busy}
                      onClick={() => act(`del-${d.id}`, 'deleteDevice', { fingerprint: d.fingerprint },
                        { title: 'Forget this TV?', message: 'Its next update check creates the row again, without the Test TV flag. Nothing on the TV changes.', ok: 'Forget TV', tone: 'danger' })}
                    >
                      Forget
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="empty-state">
                No TV has checked for an online update yet. A TV on 1.6.1 or older has no online updater — install 1.7.0 on it first.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const ACTIVITY_PAGE = 300;

function ActivityTab() {
  const app = useApp();
  const [max, setMax] = useState(ACTIVITY_PAGE);
  const events = useCollection(`${app.key}Events`, orderBy('at', 'desc'), limit(max), String(max));
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const types = useMemo(() => [...new Set((events || []).map((e) => e.type))].sort(), [events]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const f = from ? new Date(`${from}T00:00:00`).getTime() : null;
    const t = to ? new Date(`${to}T23:59:59`).getTime() : null;
    return (events || []).filter((e) => {
      if (type !== 'all' && e.type !== type) return false;
      const at = toDate(e.at)?.getTime() ?? 0;
      if (f !== null && at < f) return false;
      if (t !== null && at > t) return false;
      if (!q) return true;
      return [e.hospitalName, e.fingerprint && pcDisplayId(e.fingerprint), e.note, e.reason, e.version, e.amount, e.by, EVENT_TEXT[e.type]]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
    });
  }, [events, search, type, from, to]);
  const filtering = search || type !== 'all' || from || to;

  return (
    <div>
      <div className="section-head">
        <div>
          <h2>Activity</h2>
          <p className="muted">Activations, renewals, suspensions, resets and update releases, newest first.</p>
        </div>
      </div>
      <div className="toolbar">
        <input className="search-input" type="search" placeholder="Search hospital, PC ID, note, version…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">All events</option>
          {types.map((t) => <option key={t} value={t}>{EVENT_TEXT[t] || t}</option>)}
        </select>
        <label className="date-filter"><span className="muted small">From</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="date-filter"><span className="muted small">To</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {filtering && <button className="secondary" onClick={() => { setSearch(''); setType('all'); setFrom(''); setTo(''); }}>Clear</button>}
      </div>
      {events === null ? <Skeleton rows={6} /> : (
        <>
          <p className="muted result-count">{shown.length} of {events.length} loaded event{events.length === 1 ? '' : 's'} shown</p>
          <div className="table-wrap stack-wrap">
            <table className="table stack-table">
              <thead><tr><th>When</th><th>Event</th><th>Hospital / PC</th><th>Details</th></tr></thead>
              <tbody>
                {shown.map((e) => (
                  <tr key={e.id}>
                    <td className="small stack-when">{fmtDate(e.at, true)}</td>
                    <td className="stack-title"><strong>{EVENT_TEXT[e.type] || e.type}</strong></td>
                    <td className="small" data-label="Hospital / PC">{e.hospitalName || ''}{e.fingerprint ? ` ${pcDisplayId(e.fingerprint)}` : ''}</td>
                    <td className="small" data-label="Details">
                      {[e.months && `${e.months} month(s)`, e.to && `→ ${fmtEnd(e.to)}`, e.rule, e.amount, e.note, e.reason, e.version, e.via, e.trialDays && `${e.trialDays}-day trial`, e.by]
                        .filter(Boolean).join(' · ')}
                    </td>
                  </tr>
                ))}
                {shown.length === 0 && <tr><td colSpan={4} className="empty-state">{events.length === 0 ? 'Nothing yet.' : 'No event matches.'}</td></tr>}
              </tbody>
            </table>
          </div>
          {events.length >= max && (
            <div className="load-more"><button className="secondary" onClick={() => setMax(max + ACTIVITY_PAGE)}>Load older events</button></div>
          )}
        </>
      )}
    </div>
  );
}

function SettingsTab() {
  const app = useApp();
  const settings = useDoc(`${app.key}Config`, 'settings');
  const [trialDays, setTrialDays] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const current = settings?.trialDays || 30;

  useEffect(() => { if (settings !== undefined) setTrialDays(String(current)); }, [settings, current]);

  async function save() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await appAdmin(app, 'saveSettings', { trialDays: Number(trialDays) });
      setMessage(`Saved. New ${units(app).many} get this trial length; existing trials are not changed.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="section-head">
        <div>
          <h2>Settings ({app.name})</h2>
          <p className="muted">These apply to the {app.name} app only. The other app's settings are not affected.</p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      {message && <div className="usg-info">{message}</div>}
      <div className="card">
        <span className="field-label">Free trial for a new {units(app).one} (days)</span>
        <div className="card-actions">
          <input className="usg-narrow" type="number" min="1" max="365" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
          <button disabled={busy || !trialDays || Number(trialDays) === current} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
          <span className="muted small">Currently {current} days.</span>
        </div>
      </div>
    </div>
  );
}

function PanelBody({ initialTab }) {
  const app = useApp();
  // An updates-only app (the TV) has no licences, no trials and no reset requests, so it opens on Updates and
  // shows only those two tabs. Nothing licence-related is rendered for it at all.
  const [tab, setTab] = useState(initialTab || (app.updatesOnly ? 'updates' : 'devices'));
  const devices = useCollection(`${app.key}Devices`, orderBy('createdAt', 'desc'));
  const resets = useCollection(app.updatesOnly ? null : `${app.key}ResetRequests`, orderBy('createdAt', 'desc'), limit(100));
  const pendingResets = (resets || []).filter((r) => r.status === 'pending').length;
  const route = useRoute();
  const tabsRef = useRef(null);
  // Phone: the tab row scrolls sideways; keep the chosen tab in view.
  useEffect(() => {
    tabsRef.current?.querySelector('button.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tab]);

  // One device's own page.
  if (route.fp && route.app === app.key) return <DevicePage devices={devices} fp={route.fp} />;

  if (app.updatesOnly) {
    return (
      <>
        <nav className="tabs" ref={tabsRef}>
          <button className={tab === 'updates' ? 'active' : ''} onClick={() => setTab('updates')}>Updates</button>
          <button className={tab === 'tvs' ? 'active' : ''} onClick={() => setTab('tvs')}>TVs</button>
        </nav>
        <main>
          {tab === 'updates' && <UpdatesTab devices={devices} />}
          {tab === 'tvs' && <TvsTab devices={devices} />}
        </main>
      </>
    );
  }

  return (
    <>
      <nav className="tabs" ref={tabsRef}>
        <button className={tab === 'devices' ? 'active' : ''} onClick={() => setTab('devices')}>{units(app).list}</button>
        <button className={tab === 'resets' ? 'active' : ''} onClick={() => setTab('resets')}>
          Reset requests{pendingResets > 0 && <span className="tab-badge">{pendingResets}</span>}
        </button>
        <button className={tab === 'updates' ? 'active' : ''} onClick={() => setTab('updates')}>Updates</button>
        <button className={tab === 'activity' ? 'active' : ''} onClick={() => setTab('activity')}>Activity</button>
        <button className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>Settings</button>
      </nav>
      <main>
        {tab === 'devices' && <DevicesTab devices={devices} />}
        {tab === 'resets' && <ResetTab requests={resets} />}
        {tab === 'updates' && <UpdatesTab devices={devices} />}
        {tab === 'activity' && <ActivityTab />}
        {tab === 'settings' && <SettingsTab />}
      </main>
    </>
  );
}

export default function LicencePanel({ app, initialTab }) {
  return (
    <AppContext.Provider value={app}>
      <PanelBody initialTab={initialTab} />
    </AppContext.Provider>
  );
}
