# Portfolio · Firebase edition

This branch preserves the original React frontend and its Firebase backend. The [current portfolio](https://github.com/nugentmichael1/portfolio-resume/tree/main) is a static site served by CloudFront.

## Backend maintenance

The two first-generation functions use Node.js 22. The callable function retains the frontend's data format. The billing handler uses the built-in fetch API, validates its destination and avoids logging credentials. The deployed entry points are in `functions/index.js` and `functions/handlers.js`. The older billing and data modules are excluded from deployment by `firebase.json`.

From `functions/`, run the following checks with Node.js 22.

```sh
npm ci --ignore-scripts
node --test test.cjs
npm audit --omit=dev
```

Tests use synthetic data and a mock notification service. Keep the billing webhook in the billing function's runtime configuration only. Never commit its value or a service account key.

The root `storage.rules` allows direct reads of the designated résumé only. Emulator settings are separate. Before redeploying any legacy service, review the runtime, triggers, permissions, environment settings and existing hosting target. Switching branches does not deploy or retire any service.
