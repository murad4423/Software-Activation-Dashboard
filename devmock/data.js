// Sample data for the mock dashboard: long names and codes on purpose, every status.
const day = 86400000;
const ts = (offsetDays) => { const d = new Date(Date.now() + offsetDays * day); return { toDate: () => d }; };
const fp = (n) => (n.toString(16).padStart(4, '0') + 'a1b2c3d4e5f60718293a4b5c6d7e8f90').slice(0, 64);

const hospitals = [
  ['Popular Diagnostic Centre Ltd. (Dhanmondi Branch, Road 2)', 'active', 'yearly', 120, 'Md. Abdur Rahman Chowdhury', '01712-345678', 'Dhaka'],
  ['Square Hospital', 'trial', null, 5, 'Dr. Nusrat Jahan', '01811-222333', 'Dhaka'],
  ['Ibn Sina Medical College Hospital, Kallyanpur', 'active', 'monthly', 3, 'Rafiq', '01911-000111', 'Dhaka'],
  ['Labaid Specialized Hospital', 'suspended', 'monthly', -10, 'Kamal Hossain', '01611-998877', 'Chattogram'],
  ['City Eye Care', 'active', 'lifetime', null, '', '', ''],
  ['Rangpur Community Medical', 'trial', null, -3, 'Shirin', '01511-121212', 'Rangpur'],
];

function devices(key) {
  if (key === 'displayhubtv') {
    return [1, 2, 3].map((i) => ({
      id: `tv${i}`, fingerprint: fp(900 + i), model: i === 1 ? 'Xiaomi Mi TV Stick 4K (MDZ-27-AA)' : 'X96Q', androidVersion: '10',
      appVersion: '1.9.0', versionCode: 33, lastUpdateCheckAt: ts(-i / 3), testDevice: i === 2, note: i === 1 ? 'OPD waiting room, 2nd floor' : '',
      createdAt: ts(-30),
    }));
  }
  return hospitals.map(([name, status, plan, ends, contact, phone, city], i) => ({
    id: `d${i}`, fingerprint: fp(i + 1), hospitalId: 1000 + i, hospitalName: name, status, plan,
    hospital: { contactPerson: contact, phone, email: i === 0 ? 'it.department@populardiagnostic.example.com' : '', address: 'House 16, Road 2, Dhanmondi R/A', city },
    endAt: ends === null ? null : ts(ends), trialStartAt: ts(-20), trialEndAt: ts(10), createdAt: ts(i === 1 ? -1 : -40 + i), lastSyncAt: ts(-i * 0.4),
    lastUpdateCheckAt: ts(-1), appVersion: ['2.1.2', '2.1.0', '2.1.2', '1.9.8', '2.1.2', '2.0.5'][i], machineName: `RECEPTION-PC-${i + 1}`,
    testDevice: i === 2, note: i === 0 ? 'Paid by bKash, TrxID 9AB7CD12EF' : '', activatedVia: 'online',
    updatePolicy: i === 1 ? { mode: 'versions', versions: ['2.1.0'] } : undefined,
    maxSeats: 5, modules: key === 'diagnostic' && i === 0 ? { COMMISSION: { endAt: ts(200) }, HR: { suspended: true } } : undefined,
  }));
}

export function rows(path) {
  const m = /^([a-z]+?)(Devices|ResetRequests|Events|Config)$/.exec(path);
  if (!m) return [];
  const [, key, kind] = m;
  if (kind === 'Devices') return devices(key);
  if (kind === 'ResetRequests') {
    return [
      { id: 'r1', status: 'pending', hospitalName: 'Square Hospital', knownDevice: true, machineName: 'XRAY-ROOM-PC', fingerprint: fp(2), createdAt: ts(-0.2), appVersion: '2.1.0', ip: '103.112.54.201' },
      { id: 'r2', status: 'approved', hospitalName: 'Old test PC', fingerprint: fp(77), decidedAt: ts(-3) },
    ];
  }
  if (kind === 'Events') {
    return Array.from({ length: 12 }, (_, i) => ({
      id: `e${i}`, at: ts(-i * 0.7), fingerprint: fp(i % 6 + 1), hospitalName: hospitals[i % 6][0],
      type: ['renewed', 'trial-started', 'suspended', 'update-released', 'module-set', 'lifetime'][i % 6],
      months: i % 6 === 0 ? 12 : undefined, to: i % 6 === 0 ? ts(300) : undefined, amount: i % 6 === 0 ? '12000' : undefined,
      note: i % 6 === 0 ? 'bKash TrxID 9AB7CD12EF' : undefined, version: i % 6 === 3 ? '2.1.2' : undefined,
    }));
  }
  if (kind === 'Config') return [{ id: 'settings', trialDays: 30 }];
  return [];
}

export function adminAnswer(key, body) {
  if (body.action === 'releases') {
    return {
      success: true, repo: `murad4423/SmartMed-${key}-releases`,
      config: { releasedVersion: '2.1.2', paused: false },
      releases: ['2.1.3', '2.1.2', '2.1.0'].map((v, i) => ({
        id: `rel${i}`, version: v, name: `SmartMed ${key} ${v}`, prerelease: i === 0, publishedAt: ts(-i * 9),
        zip: { name: `SmartMed-${key}-${v}.zip`, size: 104857600 + i * 1000000 }, notes: `Version ${v}\n\n- Faster report list on big centers\n- Worklist names match exactly\n- A long line to see wrapping: the printer settings dialog keeps the paper size per machine and per report type.`, manifest: i !== 2 ? { ok: true } : null,
        problem: i === 2 ? 'No .sig file in this release' : undefined,
      })),
    };
  }
  if (body.action === 'licence') return { success: true, code: 'SMRG1-7KQ2-9XWD-44PL-ZR8M-1JHC-0TNV-5FAB-Q3XE', token: 'eyJhbGciOi...very.long.token' };
  if (body.action === 'renew') return { success: true, endAt: new Date(Date.now() + 365 * 86400000).toISOString() };
  return { success: true };
}
