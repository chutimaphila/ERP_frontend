import React from 'react';
import PropTypes from 'prop-types';
import { Box } from '@material-ui/core';

const TONES = { EXPIRED: '#D32F2F', EXPIRING_SOON: '#F57C00' };

/** A filled circle with the row count: red for expired, orange for expiring soon. */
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
        background: TONES[status],
        color: '#FFFFFF',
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
