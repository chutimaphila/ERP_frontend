'use strict';

const assert = require('assert');
const { findSensitivePublicEnvironmentNames } = require('./verify-production-build');

assert.deepStrictEqual(findSensitivePublicEnvironmentNames({
  REACT_APP_MSAL_CLIENT_ID: 'synthetic-id',
  REACT_APP_MSAL_TENANT_ID: 'synthetic-tenant',
  REACT_APP_AUTH_CSRF_HEADER: 'X-CSRF-Token'
}), []);

[
  'REACT_APP_CLIENT_SECRET',
  'REACT_APP_MSAL_CLIENT_SECRET',
  'REACT_APP_SERVER_SECRET',
  'REACT_APP_API_SECRET',
  'REACT_APP_PRIVATE_KEY',
  'REACT_APP_ACCESS_TOKEN',
  'REACT_APP_PASSWORD',
  'REACT_APP_API_KEY'
].forEach((name) => {
  const raw = { [name]: 'synthetic-secret-value' };
  assert.deepStrictEqual(findSensitivePublicEnvironmentNames(raw), [name]);
});

process.stdout.write('Production build secret-name checks passed (8 synthetic cases).\n');
