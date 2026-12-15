'use strict';

const fs = require('fs');
const path = require('path');

const expected = {
  PUBLIC_URL: '/new-erp',
  REACT_APP_SAFETY_API_URL: 'https://kpattgroup.com',
  REACT_APP_MSAL_REDIRECT_URI: 'https://kpattgroup.com/new-erp',
  REACT_APP_DEV_MSAL_AUTH: 'false',
  REACT_APP_DEV_AUTH_BYPASS: 'false',
  REACT_APP_AUTH_CSRF_HEADER: 'X-CSRF-Token'
};
const requiredNames = Object.keys(expected).concat(['REACT_APP_MSAL_CLIENT_ID', 'REACT_APP_MSAL_TENANT_ID']);
const dotenvPrecedence = ['.env.production.local', '.env.production', '.env.local', '.env'];
const sensitivePublicNamePattern = /SECRET|PASSWORD|PRIVATE.?KEY|ACCESS.?TOKEN|API.?KEY/i;

function findSensitivePublicEnvironmentNames(raw) {
  return Object.keys(raw).filter((name) => sensitivePublicNamePattern.test(name)).sort();
}

function sourceFor(name, processKeys, fileKeys) {
  if (processKeys.has(name)) return 'Process Environment';
  const file = dotenvPrecedence.find((candidate) => fileKeys[candidate].has(name));
  return file || 'unset';
}

function readDotenvKeys(fileName) {
  const fullPath = path.resolve(fileName);
  if (!fs.existsSync(fullPath)) return new Set();
  const lines = fs.readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  const keys = new Set();
  lines.forEach((line) => {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
    if (match) keys.add(match[1]);
  });
  return keys;
}

function readEffectiveProductionEnvironment() {
  const processKeys = new Set(requiredNames.filter((name) => process.env[name] !== undefined));
  const fileKeys = {};
  dotenvPrecedence.forEach((fileName) => { fileKeys[fileName] = readDotenvKeys(fileName); });
  const sources = {};
  requiredNames.forEach((name) => { sources[name] = sourceFor(name, processKeys, fileKeys); });

  process.env.NODE_ENV = 'production';
  const getClientEnvironment = require('react-scripts/config/env');
  const publicUrl = process.env.PUBLIC_URL || '';
  const raw = getClientEnvironment(publicUrl).raw;
  const values = {};
  const errors = [];
  if (findSensitivePublicEnvironmentNames(raw).length > 0) {
    errors.push('secret-like public environment variable names');
  }

  Object.keys(expected).forEach((name) => {
    const value = name === 'REACT_APP_AUTH_CSRF_HEADER'
      ? (raw[name] || 'X-CSRF-Token')
      : raw[name];
    if (name === 'REACT_APP_AUTH_CSRF_HEADER' && !raw[name]) {
      sources[name] = 'application fallback';
    }
    if (typeof value !== 'string' || value !== expected[name]) {
      errors.push(`${name} (${sources[name]})`);
      return;
    }
    values[name] = value;
  });

  ['REACT_APP_MSAL_CLIENT_ID', 'REACT_APP_MSAL_TENANT_ID'].forEach((name) => {
    const value = raw[name];
    if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
      errors.push(`${name} (${sources[name]})`);
      return;
    }
    values[name] = value;
  });
  if (values.REACT_APP_MSAL_CLIENT_ID !== '2519d5ea-d3d5-4755-9773-52b243648735') {
    errors.push('Production Microsoft client ID differs from the approved application.');
  }
  if (values.REACT_APP_MSAL_CLIENT_ID && values.REACT_APP_MSAL_TENANT_ID &&
      values.REACT_APP_MSAL_CLIENT_ID.toLowerCase() === values.REACT_APP_MSAL_TENANT_ID.toLowerCase()) {
    errors.push(`REACT_APP_MSAL_CLIENT_ID and REACT_APP_MSAL_TENANT_ID must be distinct (${sources.REACT_APP_MSAL_CLIENT_ID}, ${sources.REACT_APP_MSAL_TENANT_ID})`);
  }
  if (errors.length > 0) {
    const sourceReport = requiredNames.map((name) => `${name}=${sources[name]}`).join('; ');
    throw new Error(`Effective production configuration failed validation: ${errors.join(', ')}. Sources: ${sourceReport}.`);
  }
  return { values, sources };
}

function verifyCompiledBundle(values, buildDirectory) {
  const jsDirectory = path.join(buildDirectory, 'static', 'js');
  const bundleNames = fs.readdirSync(jsDirectory).filter((name) => name.endsWith('.js'));
  if (!bundleNames.some((name) => /^main\..+\.js$/.test(name))) {
    throw new Error('Compiled application main JavaScript bundle was not found.');
  }
  const bundle = bundleNames.map((name) => fs.readFileSync(path.join(jsDirectory, name), 'utf8')).join('\n');
  const expectedCompiled = {
    PUBLIC_URL: values.PUBLIC_URL,
    REACT_APP_SAFETY_API_URL: `${values.REACT_APP_SAFETY_API_URL}/new-erp`,
    REACT_APP_MSAL_CLIENT_ID: values.REACT_APP_MSAL_CLIENT_ID,
    REACT_APP_MSAL_TENANT_ID: values.REACT_APP_MSAL_TENANT_ID,
    REACT_APP_MSAL_REDIRECT_URI: values.REACT_APP_MSAL_REDIRECT_URI,
    REACT_APP_DEV_MSAL_AUTH: values.REACT_APP_DEV_MSAL_AUTH,
    REACT_APP_DEV_AUTH_BYPASS: values.REACT_APP_DEV_AUTH_BYPASS,
    REACT_APP_AUTH_CSRF_HEADER: values.REACT_APP_AUTH_CSRF_HEADER
  };
  Object.keys(expectedCompiled).forEach((name) => {
    if (!bundle.includes(expectedCompiled[name])) {
      throw new Error(`Compiled bundle does not contain the effective value for ${name}.`);
    }
  });
  return Object.keys(expectedCompiled);
}

function run() {
  const effective = readEffectiveProductionEnvironment();
  const values = effective.values;
  requiredNames.forEach((name) => process.stdout.write(`SOURCE: ${name} <- ${effective.sources[name]}\n`));
  if (process.argv[2] === '--verify-bundle') {
    verifyCompiledBundle(values, path.resolve('build'))
      .forEach((name) => process.stdout.write(`PASS: compiled ${name}\n`));
  } else {
    requiredNames.forEach((name) => process.stdout.write(`PASS: effective ${name}\n`));
  }
}

if (require.main === module) {
  try {
    run();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { readEffectiveProductionEnvironment, verifyCompiledBundle, findSensitivePublicEnvironmentNames };
