// Android 11+ paket görünürlüğü: JARVIS'in açabileceği uygulamalar ve
// alarm/zamanlayıcı/kamera intent'leri için <queries> bildirimi ekler.
const { withAndroidManifest } = require('expo/config-plugins');

const PACKAGES = [
  'com.whatsapp',
  'com.google.android.youtube',
  'com.spotify.music',
  'com.google.android.apps.maps',
  'com.android.chrome',
  'com.google.android.gm',
  'com.instagram.android',
  'org.telegram.messenger',
];
const ACTIONS = ['android.intent.action.SET_ALARM', 'android.intent.action.SET_TIMER', 'android.media.action.STILL_IMAGE_CAMERA'];

module.exports = function withAndroidQueries(config) {
  return withAndroidManifest(config, (c) => {
    const manifest = c.modResults.manifest;
    manifest.queries = manifest.queries || [{}];
    const q = manifest.queries[0];
    q.package = [...(q.package || []), ...PACKAGES.map((p) => ({ $: { 'android:name': p } }))];
    q.intent = [...(q.intent || []), ...ACTIONS.map((a) => ({ action: [{ $: { 'android:name': a } }] }))];
    return c;
  });
};
