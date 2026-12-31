/* global afterEach */
import { forgetSessionState } from 'src/hooks/useSessionState';

// Tests must not inherit another test's filters or session marks.
afterEach(() => {
  forgetSessionState();
  window.sessionStorage.clear();
});
