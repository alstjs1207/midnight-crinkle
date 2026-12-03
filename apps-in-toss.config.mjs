import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'midnight-crinkle',
  webBundleDir: 'dist',
  permissions: [],
  navigationBar: { withTitle: false },
  webView: { bounces: false, overScrollMode: 'never', pullToRefreshEnabled: false },
});
