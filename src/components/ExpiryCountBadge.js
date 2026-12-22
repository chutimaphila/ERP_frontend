import React from 'react';
import PropTypes from 'prop-types';
import { Box } from '@material-ui/core';
import { getSoftStyleByAlertLevel } from 'src/utils/expiryDate';

// Same soft colors as the expiry chips in the tables: light background, dark number.
// Looked up at render time, so modules that mock expiryDate can still import this file.
const TONES = { EXPIRED: 'EXPIRED', EXPIRING_SOON: '1_WEEK' };

/** A circle with the row count: light red for expired, light orange for expiring soon. */
function ExpiryCountBadge({ status, count }) {
  return (
    <Box
      component="span"
      aria-label={`${count} รายการ`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 22,
        height: 22,
        padding: '0 6px',
        marginLeft: 12,
        borderRadius: 11,
        boxSizing: 'border-box',
        ...getSoftStyleByAlertLevel(TONES[status]),
        fontSize: 12,
        fontWeight: 700,
        lineHeight: 1
      }}
    >
      {count}
    </Box>
  );
}

ExpiryCountBadge.propTypes = {
  status: PropTypes.oneOf(Object.keys(TONES)).isRequired,
  count: PropTypes.number.isRequired
};

/**
 * Dropdown option content: the label, plus a count badge for the expired and expiring-soon
 * options when counts (by status code) are given.
 */
export function expiryOptionContent(value, text, counts) {
  if (!counts || !TONES[value]) return text;
  return (
    <Box component="span" display="flex" alignItems="center" justifyContent="space-between" width="100%">
      <span>{text}</span>
      <ExpiryCountBadge status={value} count={counts[value] || 0} />
    </Box>
  );
}

/** Row count per expiry status code ({ EXPIRED: 3, EXPIRING_SOON: 1, ... }). */
export function countByStatus(rows, statusOf) {
  return rows.reduce((counts, row) => {
    const code = statusOf(row);
    return { ...counts, [code]: (counts[code] || 0) + 1 };
  }, {});
}

export default ExpiryCountBadge;
