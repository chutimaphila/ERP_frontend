import { parseToADDate, formatDateToAD } from 'src/utils/dateConverter';
import React from 'react';
import PropTypes from 'prop-types';
import { Box, Typography } from '@material-ui/core';
import Label from 'src/components/Label';

export function evaluateExpiryDate(expDateStr, warnDays = 30) {
  if (!expDateStr || String(expDateStr).trim() === '') {
    return {
      code: 'MISSING',
      alertLevel: 'MISSING',
      dateText: 'ไม่มีข้อมูล',
      subLabel: '',
      label: 'ไม่มีข้อมูล',
      color: 'warning',
      daysLeft: null,
      daysExpired: 0
    };
  }

  const expDate = parseToADDate(expDateStr);
  const displayDateAD = formatDateToAD(expDateStr);

  if (!expDate) {
    return {
      code: 'MISSING',
      alertLevel: 'MISSING',
      dateText: displayDateAD,
      subLabel: '',
      label: displayDateAD,
      color: 'warning',
      daysLeft: null,
      daysExpired: 0
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const diffDays = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));

  // หมดอายุแล้ว -> สีแดง + บอกจำนวนวันที่ผ่านมา
  if (diffDays < 0) {
    const expiredDays = Math.abs(diffDays);
    const subLabel = `หมดอายุแล้ว ${expiredDays} วัน`;
    return {
      code: 'EXPIRED',
      alertLevel: 'EXPIRED',
      dateText: displayDateAD,
      subLabel,
      label: `${subLabel} (${displayDateAD})`,
      color: 'error',
      daysLeft: diffDays,
      daysExpired: expiredDays
    };
  }

  // ใกล้หมดอายุในอีก 1 สัปดาห์ (0 - 7 วัน) -> สีส้ม
  if (diffDays <= 7) {
    const subLabel = diffDays === 0 ? 'หมดอายุวันนี้' : `ใกล้หมดอายุในอีก ${diffDays} วัน`;
    return {
      code: 'EXPIRING_SOON',
      alertLevel: '1_WEEK',
      dateText: displayDateAD,
      subLabel,
      label: `${subLabel} (${displayDateAD})`,
      color: 'warning',
      daysLeft: diffDays,
      daysExpired: 0
    };
  }

  // ใกล้หมดอายุในอีก 30 วัน (8 - 30 วัน) -> สีเหลือง
  if (diffDays <= warnDays) {
    const subLabel = `ใกล้หมดอายุในอีก ${diffDays} วัน`;
    return {
      code: 'EXPIRING_SOON',
      alertLevel: '30_DAYS',
      dateText: displayDateAD,
      subLabel,
      label: `${subLabel} (${displayDateAD})`,
      color: 'warning',
      daysLeft: diffDays,
      daysExpired: 0
    };
  }

  // ปกติ (> 30 วัน) -> สีเขียว
  return {
    code: 'VALID',
    alertLevel: 'NONE',
    dateText: displayDateAD,
    subLabel: '',
    label: displayDateAD,
    color: 'success',
    daysLeft: diffDays,
    daysExpired: 0
  };
}

export function getSoftStyleByAlertLevel(alertLevel) {
  switch (alertLevel) {
    case '30_DAYS':
      return {
        backgroundColor: 'rgba(250, 204, 21, 0.2)',
        color: '#a16207'
      };
    case '1_WEEK':
      return {
        backgroundColor: 'rgba(251, 146, 60, 0.2)',
        color: '#c2410c'
      };
    case 'EXPIRED':
      return {
        backgroundColor: 'rgba(239, 68, 68, 0.16)',
        color: '#b91c1c'
      };
    case 'VALID':
      return {
        backgroundColor: 'rgba(76, 175, 80, 0.16)',
        color: '#2e7d32'
      };
    case 'NEUTRAL':
      return {
        backgroundColor: 'rgba(148, 163, 184, 0.18)',
        backgroundImage: 'none',
        color: '#64748b'
      };
    default:
      return undefined;
  }
}

export function ExpiryBadge({ status }) {
  if (!status) return '-';

  const softStyle = getSoftStyleByAlertLevel(status.alertLevel);

  return (
    <Box display="inline-flex" flexDirection="column" alignItems="flex-start">
      <Label color={status.color} style={softStyle}>
        {status.dateText}
      </Label>
      {status.subLabel && (
        <Typography
          variant="caption"
          style={{
            marginTop: 3,
            fontSize: '0.72rem',
            lineHeight: 1.25,
            color: softStyle ? softStyle.color : undefined,
            fontWeight: 500
          }}
        >
          {status.subLabel}
        </Typography>
      )}
    </Box>
  );
}

ExpiryBadge.propTypes = {
  status: PropTypes.shape({
    alertLevel: PropTypes.string,
    color: PropTypes.string,
    dateText: PropTypes.string,
    subLabel: PropTypes.string
  })
};

ExpiryBadge.defaultProps = {
  status: null
};

export function evaluateLicense(expDateStr) {
  return evaluateExpiryDate(expDateStr, 30);
}

export function evaluateIdCard(expDateStr) {
  return evaluateExpiryDate(expDateStr, 30);
}

export default evaluateExpiryDate;
