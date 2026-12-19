// The desktop apps this one site serves. They all use the same licensing system (licensing.js, releases.js,
// handlers.js), but each has its own Firestore collections, URLs, GitHub repository, issuer and code prefix — so
// nothing of one works for another: a licence signed for SMRG never verifies in the USG app and the other way round.
//
//   USG Reporting                    /usg/api/*,  /usg/activate,  collections usg*
//   SMRG (Smart Medical Report Gen.) /smrg/api/*, /smrg/activate, collections smrg*
//   SmartMed X-ray Report            /xray/api/*, /xray/activate, collections xray*
//   SmartMed Display Hub             /displayhub/api/*, /displayhub/activate, collections displayhub*
//   SmartMed Endo Report             /endo/api/*, /endo/activate, collections endo*
//   SmartMed Display Hub TV          /displayhubtv/api/*  (UPDATES ONLY — no licence, see its entry below)
//
// Every product has its OWN key pair, so nothing of one works for another. (X-ray was built from the USG app and
// shared USG's keys up to version 1.0.7; from 1.0.8 it has its own, made 2026-10-10 — XRAY-License-Keys.)
//
// The USG values below are exactly what the USG app was built against — do not change them.

export const PRODUCTS = {
  usg: {
    id: 'usg',
    name: 'USG Reporting',
    // Licence token "iss" claim and the typed activation code's prefix (also part of what the code's signature covers).
    issuer: 'usg-license',
    codePrefix: 'USG1',
    // Firestore: usgDevices, usgEvents, usgConfig, usgResetRequests, usgDeletedDevices.
    collectionPrefix: 'usg',
    // Rate-limit counter keys (all products share the usgRateLimits collection). Empty = USG's keys as before.
    rateLimitPrefix: '',
    licenceKeyEnv: 'USG_LICENSE_PRIVATE_KEY',
    licenceKeyHelp: 'Put the full text of license-private-key.pem (USG-License-Keys folder) into USG_LICENSE_PRIVATE_KEY, then redeploy.',
    /** Same as LicenseToken.PublicKeySpki in the USG app: the licence private key must belong to it. */
    licencePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEitG5I1SHusf8B5On58jF45CY5EMVPZAq1dRww3qg3WSJivyCc5/TrIp7J4iETiWXlZyc/yg2beQtVFFsJszQEg==',
    /** Same as UpdateSignature.PublicKeySpki in the USG app. */
    updatePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAErcZN7PxFoA8+U+tSb98Ff9EPIc+RuJULYu0gBvDRDeGDnAXTlW+IvGGz60CNiWUm0i1eF0GRR782f8VLPUOIqQ==',
    updateMessagePrefix: 'USGUPD1',
    updateManifestFormat: 'usg-update-1',
    // The update package attached to each GitHub release (with "<name>.sig" next to it).
    packageExtension: '.zip',
    signTool: 'tools/sign-update.mjs',
    github: { ownerEnv: 'USG_GITHUB_OWNER', repoEnv: 'USG_GITHUB_REPO', tokenEnv: 'USG_GITHUB_TOKEN' },
    userAgent: 'usg-update-server',
  },

  smrg: {
    id: 'smrg',
    name: 'SmartMed Opti Report',
    issuer: 'smrg-license',
    codePrefix: 'SMRG1',
    collectionPrefix: 'smrg',
    rateLimitPrefix: 'smrg:',
    licenceKeyEnv: 'SMRG_LICENSE_PRIVATE_KEY',
    licenceKeyHelp: 'Put the full text of license-private-key.pem (SMRG-License-Keys folder) into SMRG_LICENSE_PRIVATE_KEY, then redeploy.',
    /** Same as LicenseToken.PublicKeySpki in the SMRG app. */
    licencePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEAjKj9syL8Ts6tEncfGbo/gW8J1fZuBrIXaVFVK6J7S/LLnOHMJ0Ubp5vPzaxrrtrSngXwst2NQPWlYbjoLx/vg==',
    /** Same as UpdateSignature.PublicKeySpki in the SMRG app. */
    updatePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEJtRs9O5UiycpklcZCTGKCPIJGkILDrASHYnRBRqp1qhW4eq1i4/iX6aVC6oZk0XDMu16S5noJKVDGNeHU6/zTQ==',
    updateMessagePrefix: 'SMRGUPD1',
    updateManifestFormat: 'smrg-update-1',
    // SMRG updates by running its installer (SMRG_Setup_v<version>.exe + .exe.sig).
    packageExtension: '.exe',
    signTool: 'scripts/sign-update.mjs',
    github: { ownerEnv: 'GITHUB_REPO_OWNER', repoEnv: 'GITHUB_REPO_NAME', tokenEnv: 'GITHUB_TOKEN' },
    userAgent: 'smrg-update-server',
  },
  xray: {
    id: 'xray',
    name: 'SmartMed X-ray Report',
    issuer: 'xray-license',
    codePrefix: 'XRAY1',
    // Firestore: xrayDevices, xrayEvents, xrayConfig, xrayResetRequests, xrayDeletedDevices.
    collectionPrefix: 'xray',
    rateLimitPrefix: 'xray:',
    licenceKeyEnv: 'XRAY_LICENSE_PRIVATE_KEY',
    licenceKeyHelp: 'Put the full text of license-private-key.pem (XRAY-License-Keys folder) into XRAY_LICENSE_PRIVATE_KEY, then redeploy.',
    /** Same as LicenseToken.PublicKeySpki in the X-ray app (1.0.8 and newer). */
    licencePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEzkbvJGqwCTo5RVxuDMf06sZjqEmQpRLvweFcJ+Rh+U5atvZc/eAKlHgOJcMnr59Iro4kr2oC7n2Cd2zhPyTzcA==',
    /** Same as UpdateSignature.PublicKeySpki in the X-ray app (1.0.8 and newer). */
    updatePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEizMyG2u9DU67+apErJO49/u7NNLUw7T3dmcBjYVmDkCJUmr50VCsaswTCmJZUwBPzESvQ7Fy4et1qaCCcqdJog==',
    updateMessagePrefix: 'XRAYUPD1',
    updateManifestFormat: 'xray-update-1',
    // SmartMed-XRay-Report-<version>.zip + .zip.sig on each release.
    packageExtension: '.zip',
    signTool: 'tools/sign-update.mjs',
    github: { ownerEnv: 'XRAY_GITHUB_OWNER', repoEnv: 'XRAY_GITHUB_REPO', tokenEnv: 'XRAY_GITHUB_TOKEN' },
    userAgent: 'xray-update-server',
  },
  displayhub: {
    id: 'displayhub',
    name: 'SmartMed Display Hub',
    issuer: 'displayhub-license',
    codePrefix: 'DHUB1',
    // Firestore: displayhubDevices, displayhubEvents, displayhubConfig, displayhubResetRequests, displayhubDeletedDevices.
    collectionPrefix: 'displayhub',
    rateLimitPrefix: 'displayhub:',
    licenceKeyEnv: 'DISPLAYHUB_LICENSE_PRIVATE_KEY',
    licenceKeyHelp: 'Put the full text of license-private-key.pem (DISPLAYHUB-License-Keys folder) into DISPLAYHUB_LICENSE_PRIVATE_KEY, then redeploy.',
    /** Same as LicenseToken.PublicKeySpki in the Display Hub (keys made 2026-10-20 — DISPLAYHUB-License-Keys). */
    licencePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEtikv1GahWaXd208x1+WQ1gTB3aONfM9DTg9ctA3Hn6MtrZ1M5UNg2iPzd5Av5mUAGpFQRYzGIb07fd5drwB7xg==',
    /** Same as UpdateSignature.PublicKeySpki in the Display Hub. */
    updatePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEHNVVygOLL/5xt2eJm7ZXy5esbgz1Bxj7MM/wUuFXhpGuYH/9535QN44eIQySXVe0G6Cb6GOU1YXW7l4M6l4pEw==',
    updateMessagePrefix: 'DHUBUPD1',
    updateManifestFormat: 'displayhub-update-1',
    // SmartMed-Display-Hub-<version>.zip + .zip.sig on each release.
    packageExtension: '.zip',
    signTool: 'tools/sign-update.mjs',
    github: { ownerEnv: 'DISPLAYHUB_GITHUB_OWNER', repoEnv: 'DISPLAYHUB_GITHUB_REPO', tokenEnv: 'DISPLAYHUB_GITHUB_TOKEN' },
    userAgent: 'displayhub-update-server',
  },
  displayhubtv: {
    id: 'displayhubtv',
    name: 'SmartMed Display Hub TV',
    /**
     * UPDATES ONLY. The TV app is not licensed and never activates: it is an Android TV box screen that the Hub
     * drives on the hospital LAN. So this product has no licence key, no activation, trial, offline activation or
     * reset, and the admin function refuses every licence action for it. Its device records exist for one reason:
     * the dashboard needs a row per TV so one of them can be marked "Test TV". The record is created by the first
     * update check (updateHandler), not by an activation.
     */
    updatesOnly: true,
    // Firestore: displayhubtvDevices, displayhubtvEvents, displayhubtvConfig.
    collectionPrefix: 'displayhubtv',
    rateLimitPrefix: 'displayhubtv:',
    /** Same as UpdateSignature.PUBLIC_KEY_SPKI in the TV app (keys made 2026-11-12 — DISPLAYHUBTV-License-Keys). */
    updatePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEQyLZ18ejY6Yf2i3Gq90UrksrxKUjprzLjsLSkvdYGYJQMmoV5+eXHgvtyF4wLQqevJ9mprBTEbgMTPOyqcAPVw==',
    updateMessagePrefix: 'DHUBTVUPD1',
    updateManifestFormat: 'displayhubtv-update-1',
    // SmartMedDisplayHubTV-<version>.apk + .apk.sig on each release.
    packageExtension: '.apk',
    signTool: 'tools/sign-update.mjs',
    github: { ownerEnv: 'DISPLAYHUBTV_GITHUB_OWNER', repoEnv: 'DISPLAYHUBTV_GITHUB_REPO', tokenEnv: 'DISPLAYHUBTV_GITHUB_TOKEN' },
    userAgent: 'displayhubtv-update-server',
  },
  visionchart: {
    id: 'visionchart',
    name: 'SmartMed Vision Chart',
    /**
     * The Android TV eye-chart app. Unlike the Display Hub TV app it IS licensed: it works on its own (no Hub), so
     * it activates exactly like the desktop apps — new TV -> trial, renew / suspend in the dashboard, sync every
     * 12 h, offline activation through the /visionchart/activate phone page (licence file, imported from USB).
     * Contract: docs/LICENSE_AND_UPDATES.md in the Vision Chart repository.
     */
    issuer: 'visionchart-license',
    codePrefix: 'VCHART1',
    // Firestore: visionchartDevices, visionchartEvents, visionchartConfig, visionchartResetRequests, visionchartDeletedDevices.
    collectionPrefix: 'visionchart',
    rateLimitPrefix: 'visionchart:',
    licenceKeyEnv: 'VISIONCHART_LICENSE_PRIVATE_KEY',
    licenceKeyHelp: 'Put the full text of license-private-key.pem (VISIONCHART-License-Keys folder) into VISIONCHART_LICENSE_PRIVATE_KEY, then redeploy.',
    /** Same as LicenceToken.PUBLIC_KEY_SPKI in the Vision Chart app (keys made 2026-11-23 — VISIONCHART-License-Keys). */
    licencePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEpi1mvmMlo2WTei+E4IfvDGsD3fnCbgOteJalPzwTh8jTqWNcDv19WaqmBAdCmsEDD87ApU+K0kwABKq+LNKomQ==',
    /** Same as UpdateSignature.PUBLIC_KEY_SPKI in the Vision Chart app. */
    updatePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAErN2p45QAFNtYUwHQl8tAOy1bf6K7bM2ME9gfGTrkrDY5eZrMVz0cUgq8O4rssa6aP9ZIvY6jzn3j8Vj+kAiP6Q==',
    updateMessagePrefix: 'VCHARTUPD1',
    updateManifestFormat: 'visionchart-update-1',
    // SmartMedVisionChart-<version>.apk + .apk.sig on each release.
    packageExtension: '.apk',
    signTool: 'tools/sign-update.mjs',
    github: { ownerEnv: 'VISIONCHART_GITHUB_OWNER', repoEnv: 'VISIONCHART_GITHUB_REPO', tokenEnv: 'VISIONCHART_GITHUB_TOKEN' },
    userAgent: 'visionchart-update-server',
  },
  diagnostic: {
    id: 'diagnostic',
    name: 'SmartMed Diagnostic',
    /**
     * The LAN diagnostic-center system. The licence belongs to the SERVER PC (one per center) and carries two more
     * claims than the other apps: "seats" (how many PCs may be signed in at once) and "mods" (the add-on modules the
     * center bought, each with its own end date; 0 = lifetime). CORE is part of the base licence and is not listed.
     * Offline, a module can also be given with a short signed add-on code (addonPrefix). Contract:
     * docs/LICENSE_SERVER_API.md in the SmartMed Diagnostic repository.
     */
    issuer: 'diagnostic-license',
    codePrefix: 'DIAG1',
    // Firestore: diagnosticDevices, diagnosticEvents, diagnosticConfig, diagnosticResetRequests, diagnosticDeletedDevices.
    collectionPrefix: 'diagnostic',
    rateLimitPrefix: 'diagnostic:',
    licenceKeyEnv: 'DIAGNOSTIC_LICENSE_PRIVATE_KEY',
    licenceKeyHelp: 'Put the full text of license-private-key.pem (Related File\\Licence Key\\DIAGNOSTIC-License-Keys) into DIAGNOSTIC_LICENSE_PRIVATE_KEY, then redeploy.',
    /** Same as LicenseKeys.LicencePublicKeySpki in the SmartMed Diagnostic server (keys made 2026-11-27 — DIAGNOSTIC-License-Keys). */
    licencePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEMp2B/NXWDEMix5wG2hkPa3cU7wOTLRl7zdnMmeUWqyf4GuTbDy6aWbvVH3k7MVWBl4k6AvRbU5dGPD8sQ6HXrg==',
    /** Same as LicenseKeys.UpdatePublicKeySpki in the SmartMed Diagnostic server. */
    updatePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE3hadjxDqQauy9+nOMN7xs0h4jWR4Z4zpr7AFpZ7ipHOUrozI69o2wHVppD82nJxh+BrAl5R4iXcyzEGthvhSGQ==',
    updateMessagePrefix: 'DIAGUPD1',
    updateManifestFormat: 'diagnostic-update-1',
    // SmartMedDiagnostic-Server-<version>.zip + .zip.sig on each release.
    packageExtension: '.zip',
    signTool: 'tools/sign-update.mjs',
    github: { ownerEnv: 'DIAGNOSTIC_GITHUB_OWNER', repoEnv: 'DIAGNOSTIC_GITHUB_REPO', tokenEnv: 'DIAGNOSTIC_GITHUB_TOKEN' },
    userAgent: 'diagnostic-update-server',
    /** Sellable add-on modules and their one-byte number inside an add-on code. Never renumber. */
    modules: { COMMISSION: 1, HR: 2, SMS: 3, ACCOUNTS: 4 },
    addonPrefix: 'DIAGM1',
    /** PCs a new (trial) center may use at once; changed per center in the dashboard. */
    defaultSeats: 2,
  },
  central: {
    id: 'central',
    name: 'SmartMed Central',
    /**
     * The central image / worklist server for big centers (many machines, many reporting PCs). The licence belongs to
     * the SERVER PC (one per center). "seats" = how many Sono / X-Ray client PCs may use it at once. No add-on modules
     * yet (modules is empty: it only switches on the seats claim and the PCs box). Contract: same as SmartMed
     * Diagnostic (docs/LICENSE_SERVER_API.md there), under /central/api/.
     */
    issuer: 'central-license',
    codePrefix: 'CENTRAL1',
    // Firestore: centralDevices, centralEvents, centralConfig, centralResetRequests, centralDeletedDevices.
    collectionPrefix: 'central',
    rateLimitPrefix: 'central:',
    licenceKeyEnv: 'CENTRAL_LICENSE_PRIVATE_KEY',
    licenceKeyHelp: 'Put the full text of license-private-key.pem (Related File\Licence Key\CENTRAL-License-Keys) into CENTRAL_LICENSE_PRIVATE_KEY, then redeploy.',
    /** Same as LicenseKeys.LicencePublicKeySpki in the SmartMed Central server (keys made 2026-12-06 — CENTRAL-License-Keys). */
    licencePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEOid/rIT3RQgDz2C+VZgTxuitYAt00e385ZWt2ZjnqS/ClG2wqacWVhgUrIylznxQcnidLhzuuD6tFPd43BuJGg==',
    /** Same as LicenseKeys.UpdatePublicKeySpki in the SmartMed Central server. */
    updatePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEQWaB04+Xtsbbml8jIztbCPe4dDpf2KSQlBP9hlQk18S8r7qG/m69VEWhte5Nu+Sjol7XvBeXJ4mm6xY6obxVjg==',
    updateMessagePrefix: 'CENTUPD1',
    updateManifestFormat: 'central-update-1',
    // SmartMedCentral-Setup-<version>.exe + .sig on each release (the installer is the upgrade).
    packageExtension: '.exe',
    signTool: 'tools/sign-update.mjs',
    github: { ownerEnv: 'CENTRAL_GITHUB_OWNER', repoEnv: 'CENTRAL_GITHUB_REPO', tokenEnv: 'CENTRAL_GITHUB_TOKEN' },
    userAgent: 'central-update-server',
    modules: {},
    addonPrefix: 'CENTM1',
    /** Client PCs a new (trial) center may use at once; changed per center in the dashboard. */
    defaultSeats: 5,
  },
  monitor: {
    id: 'monitor',
    name: 'SmartMed Room Monitor',
    /**
     * ESP32 room monitoring (temperature, humidity, voltage/current, machines) with alarms. The licence belongs to the
     * monitor PC (one per site). "seats" = how many room devices (ESP32 nodes) it may have. No add-on modules yet.
     * Monitoring and alarms never stop because of the licence; without one only setting changes are refused.
     * Contract: same as SmartMed Central, under /monitor/api/.
     */
    issuer: 'monitor-license',
    codePrefix: 'MONITOR1',
    // Firestore: monitorDevices, monitorEvents, monitorConfig, monitorResetRequests, monitorDeletedDevices.
    collectionPrefix: 'monitor',
    rateLimitPrefix: 'monitor:',
    licenceKeyEnv: 'MONITOR_LICENSE_PRIVATE_KEY',
    licenceKeyHelp: 'Put the full text of license-private-key.pem (Related File\\Licence Key\\MONITOR-License-Keys) into MONITOR_LICENSE_PRIVATE_KEY, then redeploy.',
    /** Same as LicenseKeys.LicencePublicKeySpki in the Room Monitor server (keys made 2026-12-14 — MONITOR-License-Keys). */
    licencePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEwbfxcZqDvSu/dG0GiS7kN/uGzCa6da5PkfPXsdM61OTKtkKMprZUIANy/ztAa+JC9v2ZjLQSxH/w6Bg/M69N9A==',
    /** Same as LicenseKeys.UpdatePublicKeySpki in the Room Monitor server. */
    updatePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEXB1apwsnLa6cNA0M5/y8IYUyFkP1hWLDrwOlCT/U1N7uD8SnQn7PBYboBgvWxlVEga+IkWmbI/gyGGdxf9JD+A==',
    updateMessagePrefix: 'MONUPD1',
    updateManifestFormat: 'monitor-update-1',
    // SmartMedMonitor-Setup-<version>.exe + .sig on each release (the installer is the upgrade).
    packageExtension: '.exe',
    signTool: 'tools/sign-update.mjs',
    github: { ownerEnv: 'MONITOR_GITHUB_OWNER', repoEnv: 'MONITOR_GITHUB_REPO', tokenEnv: 'MONITOR_GITHUB_TOKEN' },
    userAgent: 'monitor-update-server',
    modules: {},
    addonPrefix: 'MONM1',
    /** Room devices a new (trial) site may have; changed per site in the dashboard. */
    defaultSeats: 5,
  },
  endo: {
    id: 'endo',
    name: 'SmartMed Endo Report',
    /** Endoscopy: live video, pictures, recordings and reports on one Windows PC. Licensed like USG Reporting: no seats, no modules. */
    issuer: 'endo-license',
    codePrefix: 'ENDO1',
    // Firestore: endoDevices, endoEvents, endoConfig, endoResetRequests, endoDeletedDevices.
    collectionPrefix: 'endo',
    rateLimitPrefix: 'endo:',
    licenceKeyEnv: 'ENDO_LICENSE_PRIVATE_KEY',
    licenceKeyHelp: 'Put the full text of license-private-key.pem (Related File\\Licence Key\\ENDO-License-Keys) into ENDO_LICENSE_PRIVATE_KEY, then redeploy.',
    /** Same as LicenseToken.PublicKeySpki in SmartMed Endo Report (keys made 2026-12-20 — ENDO-License-Keys). */
    licencePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEsKtXnHMhK8g+x7J76xz3nOR14CS2+I/0LOmgug2U1qga4AfdeGssCB9ol2ai0LWwwelg1sTOK/KXSba2y2S1SA==',
    /** For the online update, which the program does not have yet (0.1.x). */
    updatePublicKey:
      'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEE2Ib/sY9S6y+dD0BD2EU7WY2JvHB1TFlUHR8EGn0n1ZsyPsn3cXnLb39+lMTTDUJklfI1OfkUGWhGGDuoL1NfQ==',
    updateMessagePrefix: 'ENDOUPD1',
    updateManifestFormat: 'endo-update-1',
    packageExtension: '.exe',
    signTool: 'tools/sign-update.mjs',
    github: { ownerEnv: 'ENDO_GITHUB_OWNER', repoEnv: 'ENDO_GITHUB_REPO', tokenEnv: 'ENDO_GITHUB_TOKEN' },
    userAgent: 'endo-update-server',
  },
};

/** Firestore collection of a product, e.g. collection(PRODUCTS.smrg, 'Devices') -> "smrgDevices". */
export const collectionName = (product, name) => `${product.collectionPrefix}${name}`;
