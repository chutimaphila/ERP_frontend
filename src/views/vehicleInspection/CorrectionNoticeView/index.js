import React, { useCallback, useEffect, useState } from 'react';
import { useHistory } from 'react-router-dom';
import {
  Box, Button, Card, CardContent, CircularProgress, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { acknowledgeCorrectionNotice, getCorrectionNotices } from 'src/services/vehicleInspectionRecordService';
import { PLAN_NOTICE_CHANGED_EVENT } from '../PlanNoticeBadge';
import { formatThaiInspectionDateTime } from '../vehicleInspectionDateUtils';
import useInspectionSession from '../useInspectionSession';
import usePageStyles from '../pageStyles';

const EVENTS = {
  CORRECTION_REQUIRED: { label: 'รอแก้ไข', color: '#c62828', tint: '#ffebee' },
  CORRECTION_DONE: { label: 'แก้ไขเรียบร้อย', color: '#2e7d32', tint: '#e8f5e9' }
};
const DRIVER_SUPPORT = {
  SENT: 'ส่งถึง พขร. แล้ว',
  FAILED: 'ส่งถึง พขร. ไม่สำเร็จ',
  PENDING: 'กำลังส่งถึง พขร.',
  NO_DRIVER: 'ไม่ได้ส่งถึง พขร. (รถไม่มี พขร. ประจำ)',
  DISABLED: 'ยังไม่ได้ส่งถึง พขร.'
};
const bangkok = (value) => formatThaiInspectionDateTime(`${value.replace(' ', 'T')}+07:00`);

const useStyles = makeStyles((theme) => ({
  header: { marginBottom: theme.spacing(2) },
  card: { marginBottom: theme.spacing(1.5), borderRadius: 12, borderLeft: '5px solid' },
  head: {
    display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap'
  },
  badge: {
    display: 'inline-block',
    padding: theme.spacing(0.25, 1),
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 600,
    marginLeft: theme.spacing(1)
  },
  body: { margin: theme.spacing(1, 0, 0), paddingLeft: theme.spacing(2.5) },
  meta: { marginTop: theme.spacing(1), color: theme.palette.text.secondary },
  actions: { marginTop: theme.spacing(1.5), display: 'flex', flexWrap: 'wrap' },
  action: { marginRight: theme.spacing(1), marginTop: theme.spacing(0.5) }
}));

/** OP inbox: correction notices of the user's factories (sent to the driver too). */
function CorrectionNoticeView() {
  const classes = useStyles();
  const pageClasses = usePageStyles();
  const history = useHistory();
  const { csrfToken } = useInspectionSession();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setData(await getCorrectionNotices());
    } catch (error) {
      setLoadError(error.status === 403
        ? 'บัญชีนี้ไม่มีสิทธิ์ดูแจ้งเตือนรายการแก้ไขรถ' : 'โหลดแจ้งเตือนรายการแก้ไขรถไม่สำเร็จ กรุณาลองใหม่');
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, busyId === null);

  const acknowledge = async (notice) => {
    setBusyId(notice.id);
    setActionError('');
    try {
      await acknowledgeCorrectionNotice(notice.id, csrfToken);
      window.dispatchEvent(new Event(PLAN_NOTICE_CHANGED_EVENT));
      await load();
    } catch (error) {
      setActionError('รับทราบไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setBusyId(null);
    }
  };

  const notices = data ? data.notices : [];
  return (
    <Page className={pageClasses.root} title="รายการแก้ไขรถ">
      <SectionHeader
        className={classes.header}
        eyebrow="NOTIFICATIONS / VEHICLE CORRECTIONS"
        title="รายการแก้ไขรถ"
        description="ผลตรวจรถของบริษัทที่คุณดูแลที่ต้องแก้ไข และรถที่แก้ไขเรียบร้อยแล้ว ระบบแจ้ง พขร. ประจำรถผ่าน Driver Support ด้วย"
        icon={<BuildOutlinedIcon />}
      />
      {loadError && <Alert severity="error" role="alert">{loadError}</Alert>}
      {actionError && <Box mb={2}><Alert severity="error" role="alert">{actionError}</Alert></Box>}
      {!data && !loadError && (
        <Box display="flex" justifyContent="center" p={4}>
          <CircularProgress aria-label="กำลังโหลดแจ้งเตือนรายการแก้ไขรถ" />
        </Box>
      )}
      {data && notices.length === 0 && (
        <Typography color="textSecondary">ยังไม่มีแจ้งเตือนรายการแก้ไขรถของบริษัทที่คุณดูแล</Typography>
      )}
      {notices.map((notice) => {
        const ui = EVENTS[notice.event] || EVENTS.CORRECTION_REQUIRED;
        const pending = !notice.acknowledgedAt;
        return (
          <Card
            className={classes.card}
            style={{ borderLeftColor: ui.color }}
            key={notice.id}
            data-testid="correction-notice"
          >
            <CardContent>
              <Box className={classes.head}>
                <Typography variant="h5">
                  {[notice.registrationPlate, notice.vehicleCode, notice.customerShortName]
                    .filter(Boolean).join(' · ')}
                  <span
                    className={classes.badge}
                    style={{ backgroundColor: ui.tint, color: ui.color }}
                  >
                    {ui.label}
                  </span>
                </Typography>
                <Typography variant="caption" color="textSecondary">{bangkok(notice.createdAt)}</Typography>
              </Box>
              {notice.roundLabel && (
                <Typography variant="body2" color="textSecondary">{notice.roundLabel}</Typography>
              )}
              <ul className={classes.body}>
                {notice.body.map((line, index) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <li key={index}><Typography variant="body2">{line}</Typography></li>
                ))}
              </ul>
              <Typography variant="caption" component="p" className={classes.meta}>
                {[
                  notice.inspector && `ผู้ตรวจ ${notice.inspector}`,
                  notice.driverName && `พขร. ${notice.driverName}`,
                  DRIVER_SUPPORT[notice.deliveryStatus]
                ].filter(Boolean).join(' · ')}
              </Typography>
              {!pending && (
                <Typography variant="caption" component="p" color="textSecondary">
                  {`รับทราบแล้วโดย ${notice.acknowledgedBy} (${bangkok(notice.acknowledgedAt)})`}
                </Typography>
              )}
              <Box className={classes.actions}>
                {pending && (
                  <Button
                    className={classes.action}
                    color="primary"
                    variant="contained"
                    disabled={busyId !== null}
                    onClick={() => acknowledge(notice)}
                  >
                    {busyId === notice.id ? 'กำลังบันทึก…' : 'รับทราบ'}
                  </Button>
                )}
                <Button
                  className={classes.action}
                  variant="outlined"
                  onClick={() => history.push(`/app/vehicle-inspection/history/${notice.inspectionId}`)}
                >
                  ดูผลตรวจ
                </Button>
              </Box>
            </CardContent>
          </Card>
        );
      })}
    </Page>
  );
}

export default CorrectionNoticeView;
