const { withAndroidManifest } = require('expo/config-plugins');

/**
 * Enforces Android release hardening flags in AndroidManifest.xml:
 * - android:allowBackup="false"
 * - android:usesCleartextTraffic="false"
 */
module.exports = function withAndroidHardening(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app && app.$) {
      app.$['android:allowBackup'] = 'false';
      app.$['android:usesCleartextTraffic'] = 'false';
    }
    return cfg;
  });
};
