// CRA's installed development toolchain supplies this transitive proxy middleware.
// eslint-disable-next-line import/no-extraneous-dependencies
const proxy = require('http-proxy-middleware');

const apiPaths = [
  '/api',
  '/account/profile.php',
  '/account/logout.php',
  '/auth/challenge.php',
  '/auth/microsoft-profile-exchange.php',
  '/driver/search.php',
  '/driver/get.php',
  '/driver/export.php',
  '/driver/profile-image.php',
  '/driver/health-check-document.php',
  '/driver-support/driver.php',
  '/driver-support/vehicle.php',
  '/driver-support/vehicles.php',
];

module.exports = (app) => {
  app.use(apiPaths, proxy({
    target: 'http://127.0.0.1:8000',
    changeOrigin: false,
    onProxyReq: (proxyRequest, request) => {
      if (request.headers.origin) {
        proxyRequest.setHeader('Origin', request.headers.origin);
      }
    },
  }));
};
