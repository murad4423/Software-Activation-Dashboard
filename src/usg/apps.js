import { createContext, useContext } from 'react';

// The desktop apps the dashboard manages (SmartMed Opti Report = key "smrg", kept for URLs and collections). They all use the same licence system (netlify/functions/_shared), each with its
// own Firestore collections (<key>Devices, <key>Events, ...), admin function (<key>-admin) and public /<key>/activate page.
export const APPS = {
  smrg: {
    key: 'smrg',
    mark: 'OPTI',
    name: 'SmartMed Opti Report',
    fullName: 'SmartMed Opti Report',
    resetFlag: '--smrg-dev-license-reset',
    licenceFileExtension: 'smrglicense',
  },
  usg: {
    key: 'usg',
    mark: 'USG',
    name: 'USG Reporting',
    fullName: 'USG Reporting',
    resetFlag: '--usg-dev-license-reset',
    licenceFileExtension: 'usglicense',
  },
  xray: {
    key: 'xray',
    mark: 'XRAY',
    name: 'SmartMed X-ray Report',
    fullName: 'SmartMed X-ray Report',
    resetFlag: '--xray-dev-license-reset',
    licenceFileExtension: 'xraylicense',
  },
  displayhub: {
    key: 'displayhub',
    mark: 'HUB',
    name: 'SmartMed Display Hub',
    fullName: 'SmartMed Display Hub',
    resetFlag: '--displayhub-dev-license-reset',
    licenceFileExtension: 'dhublicense',
  },
  // The Android TV eye-chart app. Licensed exactly like the desktop apps, but a TV: offline activation is the
  // licence file (phone -> USB stick -> TV), because a code this long cannot be typed with a remote.
  visionchart: {
    key: 'visionchart',
    mark: 'VISION',
    name: 'SmartMed Vision Chart',
    fullName: 'SmartMed Vision Chart (Android TV)',
    resetFlag: '(developer reset in the TV app)',
    licenceFileExtension: 'vclicense',
    unit: 'TV',
  },
  // The LAN diagnostic-center system: one licence per center, on the server PC. Besides the end date it has a number
  // of PCs (seats) and add-on modules, each with its own end date (Modules box in a center's row).
  diagnostic: {
    key: 'diagnostic',
    mark: 'DIAG',
    name: 'SmartMed Diagnostic',
    fullName: 'SmartMed Diagnostic (diagnostic center server)',
    resetFlag: '(developer reset on the server)',
    licenceFileExtension: 'diaglicense',
    unit: 'server',
    modules: [
      { key: 'COMMISSION', name: 'Commission' },
      { key: 'HR', name: 'HR & Salary' },
      { key: 'SMS', name: 'SMS' },
      { key: 'ACCOUNTS', name: 'Accounts & Assets' },
    ],
  },
  // The central image / worklist server for big centers: one licence per center, on the server PC, with a number of
  // client PCs (seats). No add-on modules yet (the empty list shows the PCs box only).
  central: {
    key: 'central',
    mark: 'CENT',
    name: 'SmartMed Central',
    fullName: 'SmartMed Central (image and worklist server)',
    resetFlag: '(developer reset on the server)',
    licenceFileExtension: 'centrallicense',
    unit: 'server',
    modules: [],
  },
  // SmartMed Room Monitor: ESP32 room sensors (temperature, humidity, power) with alarms. One licence per site, on the
  // monitor PC; "seats" = how many room devices it may have. No add-on modules yet.
  monitor: {
    key: 'monitor',
    mark: 'MON',
    name: 'SmartMed Room Monitor',
    fullName: 'SmartMed Room Monitor (room sensors and alarms)',
    resetFlag: '(developer reset on the monitor PC)',
    licenceFileExtension: 'monitorlicense',
    unit: 'server',
    seatsLabel: 'Devices',
    seatsHint: 'Room devices allowed',
    modules: [],
  },
  // Endoscopy: live video, pictures, recordings and reports. One licence per PC, like USG and X-ray.
  endo: {
    key: 'endo',
    mark: 'ENDO',
    name: 'SmartMed Endo Report',
    fullName: 'SmartMed Endo Report (endoscopy)',
    resetFlag: '--endo-dev-license-reset',
    licenceFileExtension: 'endolicense',
  },
  // The Android TV app. It is not licensed and never activates — the Hub drives it on the hospital LAN — so this
  // panel shows only Updates and the list of TVs. Its records are created by the TVs' own update checks.
  displayhubtv: {
    key: 'displayhubtv',
    mark: 'TV',
    name: 'SmartMed Display Hub TV',
    fullName: 'SmartMed Display Hub TV (Android TV app)',
    updatesOnly: true,
  },
};

/** The app the current panel shows (set by LicencePanel). */
export const AppContext = createContext(APPS.usg);
export const useApp = () => useContext(AppContext);
