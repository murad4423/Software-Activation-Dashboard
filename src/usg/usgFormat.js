// Small helpers shared by the USG dashboard pages.

/** "A1B2-C3D4-E5F6-0718": the short PC id the desktop app shows (HardwareFingerprint.DisplayId). */
export function pcDisplayId(fingerprint) {
  if (!fingerprint) return '—';
  return (fingerprint.slice(0, 16).match(/.{1,4}/g) || []).join('-').toUpperCase();
}

export function toDate(ts) {
  if (!ts) return null;
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtDate(ts, withTime = false) {
  const d = toDate(ts);
  if (!d) return '—';
  return d.toLocaleString(undefined, withTime
    ? { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { year: 'numeric', month: 'short', day: 'numeric' });
}

/**
 * A licence end date. Old records end at 23:59:59 UTC (shown as that UTC date, not the next morning in Bangladesh);
 * new ones end at 23:59:59 local time (endOfDay below). Date only — the hour of an end date means nothing to a user.
 */
export function fmtEnd(ts) {
  const d = toDate(ts);
  if (!d) return '—';
  const utcEnd = d.getUTCHours() === 23 && d.getUTCMinutes() === 59;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', ...(utcEnd ? { timeZone: 'UTC' } : {}) });
}

/** "2027-04-14" (a date input) -> the end of that day on this device, as an ISO string the server reads. */
export function endOfDay(yyyyMmDd) {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59).toISOString();
}

/** The value for a date input from a stored end date (the same day fmtEnd shows). */
export function endInput(ts) {
  const d = toDate(ts);
  if (!d) return '';
  if (d.getUTCHours() === 23 && d.getUTCMinutes() === 59) return d.toISOString().slice(0, 10);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** What one licensed thing is called: "PC", "server", "TV"; plural; and the list tab's name. */
export function units(app) {
  const one = app.updatesOnly ? 'TV' : app.unit || 'PC';
  const many = `${one}s`;
  const owner = one === 'server' ? 'Centers' : 'Hospitals';
  return { one, many, list: `${owner} / ${many}` };
}

export function daysLeft(ts) {
  const d = toDate(ts);
  return d ? Math.ceil((d.getTime() - Date.now()) / 86400000) : null;
}

/** One status for a USG device record: what the PC will show after its next sync. */
export function usgStatus(d) {
  if (d.status === 'suspended') return { key: 'suspended', label: 'Suspended', tone: 'danger' };
  if (d.status === 'active' && d.plan === 'lifetime') return { key: 'paid-lifetime', label: 'Lifetime', tone: 'success' };
  const left = daysLeft(d.endAt);
  const paid = d.status === 'active';
  const name = paid ? (d.plan === 'yearly' ? 'Yearly' : 'Monthly') : 'Trial';
  if (left === null) return { key: 'unknown', label: 'Unknown', tone: 'muted' };
  if (left <= 0) return { key: paid ? 'paid-expired' : 'trial-expired', label: `${name} expired`, tone: 'danger' };
  if (left <= 7) return { key: paid ? 'paid-ending' : 'trial-ending', label: `${name} · ${left}d left`, tone: 'warning' };
  return { key: paid ? 'paid-active' : 'trial-active', label: `${name} · ${left}d left`, tone: paid ? 'success' : 'info' };
}

export const EVENT_TEXT = {
  'trial-started': 'Trial started',
  reactivated: 'Activated again (same PC)',
  renewed: 'Renewed',
  lifetime: 'Lifetime licence given',
  'update-policy': 'Update rule changed',
  'end-date-set': 'End date changed',
  suspended: 'Suspended',
  unsuspended: 'Suspension lifted',
  'seats-set': 'PCs changed',
  'module-set': 'Module given / extended',
  'module-suspended': 'Module suspended',
  'module-unsuspended': 'Module unsuspended',
  'module-removed': 'Module removed',
  'device-reset': 'PC reset (forgotten)',
  'reset-requested': 'Developer reset requested',
  'test-pc-on': 'Marked as test PC',
  'test-pc-off': 'Test PC flag removed',
  'settings-changed': 'Settings changed',
  'update-released': 'Update released to all',
  'update-unreleased': 'Update withdrawn',
  'updates-paused': 'Updates paused',
  'updates-resumed': 'Updates resumed',
  'update-download': 'Update downloaded',
};
