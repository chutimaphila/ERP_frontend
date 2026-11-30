import { GA_MEASUREMENT_ID, IS_PRODUCTION } from 'src/config';

function track(...args) {
  if (!IS_PRODUCTION || !GA_MEASUREMENT_ID) {
    return;
  }

  if (!window.gtag) {
    return;
  }

  window.gtag(...args);
}

function pageview(props) {
  track('config', GA_MEASUREMENT_ID, props);
}

function event(type, props) {
  track('event', type, props);
}

export default {
  pageview,
  event
};
