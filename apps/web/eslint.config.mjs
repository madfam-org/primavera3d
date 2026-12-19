import { nextJsConfig } from '@repo/eslint-config/next-js';

/** @type {import("eslint").Linter.Config} */
export default [
  // Vendored, unedited copies of another repository's source (each directory
  // carries a SOURCE.json with its origin and file hashes, asserted by a test).
  // They follow their origin's lint rules, not this app's.
  { ignores: ['lib/vendor/**'] },
  ...nextJsConfig,
];
