const { withAndroidManifest } = require('expo/config-plugins');

/**
 * Enforces Android release hardening flags in AndroidManifest.xml:
 * - android:allowBackup="false"  — applied on ALL build profiles
 * - android:usesCleartextTraffic="false" — applied on preview and production ONLY
 *
 * Development builds (EAS_BUILD_PROFILE=development or developmentClient=true)
 * must allow cleartext so the Metro dev server is reachable over Wi-Fi.
 */
module.exports = function withAndroidHardening(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (!app || !app.$) return cfg;

    // allowBackup=false on every build — no data should ever be backed up
    app.$['android:allowBackup'] = 'false';

    // Block cleartext only for non-development builds.
    // EAS sets EAS_BUILD_PROFILE at build time; locally it is unset (undefined),
    // which we treat as a release-equivalent to keep local expo export hardened.
    const profile = process.env.EAS_BUILD_PROFILE;
    const isDev = profile === 'development';
    if (!isDev) {
      app.$['android:usesCleartextTraffic'] = 'false';
    }

    return cfg;
  });
};
