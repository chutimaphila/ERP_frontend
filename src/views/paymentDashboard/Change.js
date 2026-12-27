import React from 'react';
import PropTypes from 'prop-types';

// up is green and down is red (user decision 2026-12-27); the arrow says it without colour too
const COLORS = { '▲': '#1B7F3B', '▼': '#B3261E' };

/** A text from changeOf(), coloured by its arrow. */
function Change({ text }) {
  return <span style={{ color: COLORS[text[0]], whiteSpace: 'nowrap' }}>{text}</span>;
}

Change.propTypes = { text: PropTypes.string.isRequired };

export default Change;
