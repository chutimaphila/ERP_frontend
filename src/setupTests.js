/* global afterEach */
// List pages keep their filters in sessionStorage; tests must not inherit another test's filters.
afterEach(() => window.sessionStorage.clear());
