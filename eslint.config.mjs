import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
// NOTE: eslint-config-next (nextVitals) already registers the jsx-a11y
// plugin; re-registering it here throws "Cannot redefine plugin".

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // jsx-a11y (installed for the UI audit): a focused, warn-only subset so
  // accessibility regressions surface in `npm run lint` without masking the
  // pre-existing error baseline (see docs/ui-audit.md §6).
  {
    rules: {
      "jsx-a11y/alt-text": "warn",
      "jsx-a11y/aria-props": "warn",
      "jsx-a11y/aria-proptypes": "warn",
      "jsx-a11y/aria-unsupported-elements": "warn",
      "jsx-a11y/role-has-required-aria-props": "warn",
      "jsx-a11y/role-supports-aria-props": "warn",
      "jsx-a11y/no-autofocus": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated Serwist service worker outputs:
    "public/sw.js",
    "public/swe-worker-*.js",
  ]),
]);

export default eslintConfig;
