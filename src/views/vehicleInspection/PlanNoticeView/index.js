import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Button, Card, CardContent, Chip, CircularProgress, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import NotificationsActiveOutlinedIcon from '@material-ui/icons/NotificationsActiveOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { acknowledgeNotice, getNotices } from 'src/services/vehicleInspectionRecordService';
import { createRoundTitle } from '../inspectionRoundService';
import { formatThaiInspectionDate, formatThaiInspectionDateTime } from '../vehicleInspectionDateUtils';
import useInspectionSession from '../useInspectionSession';
import { PLAN_NOTICE_CHANGED_EVENT } from '../PlanNoticeBadge';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(3) },
  card: { marginBottom: theme.spacing(2) },
  chip: { marginRight: theme.spacing(1), marginTop: theme.spacing(1) },
  action: { marginTop: theme.spacing(2) }
}));

const factoryName = (factory) => factory.shortName || factory.fullName || factory.code || 'ไม่ระบุโรงงาน';

function PlanNoticeView() {
  const classes = useStyles();
  const { csrfToken } = useInspectionSession();
  const [notices, setNotices] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setNotices(await getNotices());
    } catch (error) {
      setLoadError(error.status === 403
        ? 'บัญชีนี้ไม่มีสิทธิ์รับทราบแผนตรวจรถ' : 'โหลดแผนตรวจรถไม่สำเร็จ กรุณาลองใหม่');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const acknowledge = async (appointment) => {
    setBusyId(appointment.id);
    setActionError('');
    try {
      await acknowledgeNotice(appointment.id, csrfToken);
      window.dispatchEvent(new Event(PLAN_NOTICE_CHANGED_EVENT));
      await load();
    } catch (error) {
      setActionError('รับทราบไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Page className={classes.root} title="แผนตรวจรถ">
      <Box px={{ xs: 2, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="NOTIFICATIONS / VEHICLE INSPECTION PLAN"
          title="แผนตรวจรถ"
          description="นัดตรวจรถของโรงงานที่คุณดูแล ในรอบการตรวจที่ยังเปิดอยู่ กดรับทราบเพื่อยืนยันกับฝ่ายซ่อมบำรุง"
          icon={<NotificationsActiveOutlinedIcon />}
        />
        {loadError && <Alert severity="error" role="alert">{loadError}</Alert>}
        {actionError && <Alert className={classes.card} severity="error" role="alert">{actionError}</Alert>}
        {!notices && !loadError && (
          <Box display="flex" justifyContent="center" p={4}>
            <CircularProgress aria-label="กำลังโหลดแผนตรวจรถ" />
          </Box>
        )}
        {notices && notices.appointments.length === 0 && (
          <Typography color="textSecondary">ยังไม่มีนัดตรวจรถของโรงงานที่คุณดูแล</Typography>
        )}
        {notices && notices.appointments.map((appointment) => (
          <Card className={classes.card} key={appointment.id}>
            <CardContent>
              <Typography variant="body2" color="textSecondary">
                {createRoundTitle(appointment.year, appointment.roundNumber, appointment.month)}
              </Typography>
              <Typography variant="h5">
                {formatThaiInspectionDate(appointment.date)}
                {' · '}
                {appointment.location}
              </Typography>
              {appointment.planChanged && (
                <Typography variant="body2" color="error">แผนมีการแก้ไข กรุณาตรวจสอบและรับทราบอีกครั้ง</Typography>
              )}
              <Box>
                {appointment.factories.map((factory) => (
                  <Chip
                    className={classes.chip}
                    key={factory.customerId}
                    color={factory.acknowledgedBy ? 'primary' : 'default'}
                    variant={factory.acknowledgedBy ? 'default' : 'outlined'}
                    label={factory.acknowledgedBy
                      ? `${factoryName(factory)} · รับทราบแล้วโดย ${factory.acknowledgedBy} (${formatThaiInspectionDateTime(factory.acknowledgedAt)})`
                      : `${factoryName(factory)} · ยังไม่รับทราบ`}
                  />
                ))}
              </Box>
              {appointment.pending && (
                <Button
                  className={classes.action}
                  color="primary"
                  variant="contained"
                  disabled={busyId !== null}
                  onClick={() => acknowledge(appointment)}
                >
                  {busyId === appointment.id ? 'กำลังบันทึก…' : 'รับทราบ'}
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </Box>
    </Page>
  );
}

export default PlanNoticeView;
