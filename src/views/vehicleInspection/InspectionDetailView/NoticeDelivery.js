import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CardContent, Chip, Typography
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { resendCorrectionNotice } from 'src/services/vehicleInspectionRecordService';
import { formatThaiInspectionDateTime } from '../vehicleInspectionDateUtils';

export const DELIVERY_LABELS = {
  SENT: { label: 'ส่งถึง Driver Support แล้ว', color: '#2e7d32' },
  FAILED: { label: 'ส่งไม่สำเร็จ', color: '#c62828' },
  PENDING: { label: 'ยังส่งไม่เสร็จ', color: '#ef6c00' },
  NO_DRIVER: { label: 'ไม่ได้ส่ง: รถไม่มี พขร. ประจำ', color: '#616161' },
  DISABLED: { label: 'ไม่ได้ส่ง: ยังไม่เปิดเชื่อมต่อ Driver Support', color: '#616161' }
};
const EVENT_LABELS = {
  CORRECTION_REQUIRED: 'แจ้งรายการแก้ไข',
  CORRECTION_DONE: 'แจ้งแก้ไขเรียบร้อย'
};
const RESENDABLE = ['PENDING', 'FAILED', 'DISABLED'];
// API datetimes are Bangkok local time without an offset
const bangkok = (value) => formatThaiInspectionDateTime(`${value.replace(' ', 'T')}+07:00`);

/** Driver Support messages raised by this entry, with "send again" for writers. */
export default function NoticeDelivery({
  className, notices, canWrite, csrfToken
}) {
  const [rows, setRows] = useState(notices);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  if (!rows.length) return null;

  const resend = async (notice) => {
    setBusyId(notice.id);
    setError('');
    try {
      const result = await resendCorrectionNotice(notice.id, csrfToken);
      setRows((current) => current.map((row) => (row.id === notice.id ? {
        ...row,
        deliveryStatus: result.deliveryStatus,
        deliveryError: result.deliveryError,
        // Bangkok wall clock, the same shape the API returns
        deliveredAt: result.deliveryStatus === 'SENT'
          ? new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ') : row.deliveredAt
      } : row)));
      if (result.deliveryStatus !== 'SENT') setError('ส่งไม่สำเร็จ กรุณาลองใหม่ภายหลัง');
    } catch (requestError) {
      setError('ส่งไม่สำเร็จ กรุณาลองใหม่ภายหลัง');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className={className}>
      <CardContent>
        <Typography variant="h5" gutterBottom>แจ้งเตือน พขร. (Driver Support)</Typography>
        {error && <Box mb={1}><Alert severity="error" role="alert">{error}</Alert></Box>}
        {rows.map((notice) => {
          const ui = DELIVERY_LABELS[notice.deliveryStatus] || DELIVERY_LABELS.PENDING;
          return (
            <Box key={notice.id} display="flex" alignItems="center" flexWrap="wrap" py={1} data-testid="notice-delivery">
              <Box flex="1 1 240px" minWidth={0}>
                <Typography variant="body2" style={{ fontWeight: 600 }}>
                  {`${EVENT_LABELS[notice.event] || notice.event}${notice.driverName ? ` ถึง ${notice.driverName}` : ''}`}
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  {notice.deliveredAt ? `ส่งเมื่อ ${bangkok(notice.deliveredAt)}` : `สร้างเมื่อ ${bangkok(notice.createdAt)}`}
                  {notice.deliveryStatus === 'FAILED' && notice.deliveryError ? ` · ${notice.deliveryError}` : ''}
                </Typography>
              </Box>
              <Chip size="small" label={ui.label} style={{ color: '#fff', backgroundColor: ui.color, marginRight: 8 }} />
              {canWrite && RESENDABLE.includes(notice.deliveryStatus) && (
                <Button size="small" variant="outlined" color="primary" disabled={busyId !== null} onClick={() => resend(notice)}>
                  {busyId === notice.id ? 'กำลังส่ง…' : 'ส่งอีกครั้ง'}
                </Button>
              )}
            </Box>
          );
        })}
      </CardContent>
    </Card>
  );
}

NoticeDelivery.propTypes = {
  className: PropTypes.string,
  notices: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.number.isRequired,
    event: PropTypes.string.isRequired,
    driverName: PropTypes.string,
    deliveryStatus: PropTypes.string.isRequired,
    deliveryError: PropTypes.string,
    deliveredAt: PropTypes.string,
    createdAt: PropTypes.string.isRequired
  })).isRequired,
  canWrite: PropTypes.bool.isRequired,
  csrfToken: PropTypes.string
};
NoticeDelivery.defaultProps = { className: undefined, csrfToken: '' };
