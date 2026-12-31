import React, { useCallback, useEffect, useState } from 'react';
import { useHistory } from 'react-router-dom';
import {
  Box, Card, CardActionArea, CardContent, Chip, CircularProgress, Typography, makeStyles
} from '@material-ui/core';
import Alert from '@material-ui/lab/Alert';
import NotificationsNoneOutlinedIcon from '@material-ui/icons/NotificationsNoneOutlined';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import {
  canAcknowledgeVehicleInspection, canApproveVehicleRegistration, canReceiveVehicleRegistration,
  canWriteVehicleInspection
} from 'src/utils/permissions';
import { acknowledgeNotice, getAgenda, listRegistrations } from 'src/services/vehicleInspectionRecordService';
import ArrangeStatusCard from 'src/views/executiveDashboard/ArrangeStatusCard';
import AgendaCalendar from '../AgendaCalendar';
import {
  PLAN_NOTICE_CHANGED_EVENT, loadApprovalCount, loadCorrectionNoticeCount, loadPlanNoticeCount,
  loadRegistrationNoticeCount
} from '../PlanNoticeBadge';
import { recentlyReceived } from '../registrationNotices';
import useInspectionSession from '../useInspectionSession';
import { formatThaiInspectionDateTime, getBangkokDateString } from '../vehicleInspectionDateUtils';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(3) },
  card: { marginBottom: theme.spacing(1.5) },
  calendar: { marginBottom: theme.spacing(3) }
}));

// One inbox per notification kind; each shows only to users holding its permission.
// shortcut: no inbox for Account documents (correction/expense) yet; add one once agreed.
export const NOTIFICATION_INBOXES = [
  {
    id: 'plan',
    title: 'แผนตรวจรถ',
    description: 'นัดตรวจรถของบริษัทที่คุณรับผิดชอบ กดรับทราบเพื่อยืนยันกับ Maintenance',
    path: '/app/notifications/vehicle-inspection-plan',
    allowed: canAcknowledgeVehicleInspection,
    load: loadPlanNoticeCount,
    unit: 'นัดที่ยังไม่รับทราบ'
  },
  {
    id: 'correction',
    title: 'รายการแก้ไขรถ',
    description: 'รถของบริษัทที่คุณรับผิดชอบที่ตรวจไม่ผ่านหรือแก้ไขเรียบร้อยแล้ว กดรับทราบ',
    path: '/app/notifications/vehicle-corrections',
    allowed: canAcknowledgeVehicleInspection,
    load: loadCorrectionNoticeCount,
    unit: 'รายการที่ยังไม่รับทราบ'
  },
  {
    id: 'approval',
    title: 'รถร่วมใหม่รอหัวหน้ายืนยัน',
    description: 'รถร่วมใหม่ที่ตรวจผ่านครบ 32 ข้อ ยืนยันเพื่อส่งให้ AdminHR บันทึกเข้าระบบ',
    path: '/app/vehicle-inspection/registrations',
    allowed: canApproveVehicleRegistration,
    load: loadApprovalCount,
    unit: 'คันที่รอยืนยัน'
  },
  {
    id: 'registration',
    title: 'รถเข้าใหม่รอบันทึก',
    description: 'รถร่วมใหม่ที่ผ่านการตรวจและหัวหน้า Maintenance ยืนยันแล้ว กรอกเข้าระบบข้อมูลรถแล้วกดยืนยัน',
    path: '/app/notifications/vehicle-registrations',
    allowed: canReceiveVehicleRegistration,
    load: loadRegistrationNoticeCount,
    unit: 'คันที่รอบันทึก'
  }
];

/**
 * /app/notifications ("การแจ้งเตือนของฉัน"): every signed-in role lands here.
 * Maintenance/AdminIT and
 * Operation get the appointment calendar on top; every role sees its own inboxes below.
 */
function NotificationCenterView() {
  const classes = useStyles();
  const history = useHistory();
  const user = useCurrentAppUser();
  const inboxes = NOTIFICATION_INBOXES.filter((inbox) => inbox.allowed(user));
  const [counts, setCounts] = useState({});
  const inboxKey = inboxes.map((inbox) => inbox.id).join();
  const { csrfToken } = useInspectionSession();
  const canWrite = canWriteVehicleInspection(user);
  const canAcknowledge = canAcknowledgeVehicleInspection(user);
  const showCalendar = canWrite || canAcknowledge;
  const [agenda, setAgenda] = useState(null);
  const [agendaError, setAgendaError] = useState('');
  const [acknowledgingId, setAcknowledgingId] = useState(null);
  const [received, setReceived] = useState([]);
  const [round, setRound] = useState(0);
  useAutoRefresh(() => setRound((value) => value + 1), acknowledgingId === null);

  useEffect(() => {
    if (!canWrite) return undefined;
    let active = true;
    // a failed load only hides the card
    listRegistrations()
      .then((rows) => active && setReceived(recentlyReceived(rows, getBangkokDateString())))
      .catch(() => active && setReceived([]));
    return () => { active = false; };
  }, [canWrite, round]);

  const loadAgenda = useCallback(async () => {
    setAgendaError('');
    try {
      setAgenda(await getAgenda());
    } catch (error) {
      setAgendaError('โหลดนัดหมายไม่สำเร็จ กรุณาลองใหม่');
    }
  }, []);

  useEffect(() => {
    if (showCalendar) loadAgenda();
  }, [showCalendar, loadAgenda, round]);

  const acknowledge = async (appointment) => {
    setAcknowledgingId(appointment.id);
    setAgendaError('');
    try {
      await acknowledgeNotice(appointment.id, csrfToken);
      window.dispatchEvent(new Event(PLAN_NOTICE_CHANGED_EVENT));
      await loadAgenda();
    } catch (error) {
      setAgendaError('รับทราบไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setAcknowledgingId(null);
    }
  };

  useEffect(() => {
    let active = true;
    NOTIFICATION_INBOXES.filter((inbox) => inboxKey.split(',').includes(inbox.id)).forEach((inbox) => {
      // a failed count shows "—"; the inbox page reports the error itself
      inbox.load()
        .then((count) => active && setCounts((prev) => ({ ...prev, [inbox.id]: count })))
        .catch(() => active && setCounts((prev) => ({ ...prev, [inbox.id]: null })));
    });
    return () => { active = false; };
  }, [inboxKey, round]);

  const countLabel = (inbox) => {
    if (!(inbox.id in counts)) return 'กำลังโหลด…';
    return counts[inbox.id] === null ? '—' : `${counts[inbox.id]} ${inbox.unit}`;
  };

  return (
    <Page className={classes.root} title="การแจ้งเตือนของฉัน">
      <Box px={{ xs: 1, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="NOTIFICATIONS"
          title="การแจ้งเตือนของฉัน"
          description="นัดหมายและเรื่องที่รอคุณดำเนินการ"
          icon={<NotificationsNoneOutlinedIcon />}
        />
        <ArrangeStatusCard />
        {showCalendar && (
          <Box className={classes.calendar}>
            {agendaError && <Box mb={1.5}><Alert severity="error" role="alert">{agendaError}</Alert></Box>}
            {!agenda && !agendaError && (
              <Box display="flex" justifyContent="center" p={3}><CircularProgress aria-label="กำลังโหลดนัดหมาย" /></Box>
            )}
            {agenda && (
              <AgendaCalendar
                agenda={agenda}
                today={getBangkokDateString()}
                canWrite={canWrite}
                canAcknowledge={canAcknowledge}
                acknowledgingId={acknowledgingId}
                onAcknowledge={acknowledge}
              />
            )}
          </Box>
        )}
        {received.length > 0 && (
          <Card className={classes.card}>
            <CardContent>
              <Typography variant="h6">รถร่วมใหม่ยืนยันแล้ว</Typography>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                AdminHR บันทึกเข้าระบบข้อมูลรถแล้วใน 7 วันที่ผ่านมา
              </Typography>
              {received.map((row) => (
                <Box key={row.id} mt={1}>
                  <Chip
                    size="small"
                    color="primary"
                    label={row.registrationPlate}
                    onClick={() => history.push(`/app/vehicle-inspection/registrations/${row.id}`)}
                    clickable
                  />
                  <Typography variant="caption" color="textSecondary" component="span">
                    {` ยืนยันโดย ${row.hrReceivedBy || '-'} · ${formatThaiInspectionDateTime(row.hrReceivedAt)}`}
                  </Typography>
                </Box>
              ))}
            </CardContent>
          </Card>
        )}
        {inboxes.length === 0 && !showCalendar && (
          <Typography color="textSecondary">ยังไม่มีการแจ้งเตือนสำหรับบัญชีของคุณ</Typography>
        )}
        {inboxes.map((inbox) => (
          <Card className={classes.card} key={inbox.id}>
            <CardActionArea onClick={() => history.push(inbox.path)}>
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap">
                  <Typography variant="h6">{inbox.title}</Typography>
                  <Chip
                    size="small"
                    color={counts[inbox.id] ? 'secondary' : 'default'}
                    label={countLabel(inbox)}
                  />
                </Box>
                <Typography variant="body2" color="textSecondary">{inbox.description}</Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Box>
    </Page>
  );
}

export default NotificationCenterView;
