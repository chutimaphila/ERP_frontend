import React from 'react';
import PropTypes from 'prop-types';
import DriverListView from './DriverListView';

// /new opens the registration dialog over the registry list.
export default function DriverCreateView({ registry }) {
  return <DriverListView registry={registry} creating />;
}

DriverCreateView.propTypes = { registry: PropTypes.oneOf(['driver', 'employee']) };
DriverCreateView.defaultProps = { registry: 'driver' };
