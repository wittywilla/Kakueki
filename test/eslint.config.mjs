// Only looks for real mistakes, never style. GitHub runs it (.github/workflows/ci.yml); Kakueki itself needs nothing installed.
import { createRequire } from 'node:module';
const globals = createRequire(process.argv[1])('globals');
export default [{ files: ['**/*.js', '**/*.mjs'], linterOptions: { reportUnusedDisableDirectives: 'off' }, languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.browser, ...globals.node, ...globals.serviceworker } }, rules: { 'no-undef': 'error', 'no-const-assign': 'error', 'no-dupe-keys': 'error' } }];
