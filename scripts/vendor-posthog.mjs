// Copies the posthog-js browser bundle installed by npm into vendor/ so GitHub Pages
// (which serves this repo's files as-is, with no build step) can load it from the site itself.
// Run after changing the posthog-js version: npm install && npm run vendor
// then paste the printed integrity value into LIB_SRI in analytics.js.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { version } = require('posthog-js/package.json');
const src = require.resolve('posthog-js/dist/array.no-external.js');
mkdirSync('vendor/posthog', { recursive: true });
copyFileSync(src, 'vendor/posthog/array.no-external.js');
const sri = 'sha384-' + createHash('sha384').update(readFileSync(src)).digest('base64');
console.log(`posthog-js ${version} -> vendor/posthog/array.no-external.js\nLIB_SRI: ${sri}`);
