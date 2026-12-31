import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Button, Card, CardContent, CircularProgress, Grid, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import CheckCircleOutlineIcon from '@material-ui/icons/CheckCircleOutline';
import EditOutlinedIcon from '@material-ui/icons/EditOutlined';
import HourglassEmptyIcon from '@material-ui/icons/HourglassEmpty';
import NotificationsActiveOutlinedIcon from '@material-ui/icons/NotificationsActiveOutlined';
import PlaceOutlinedIcon from '@material-ui/icons/PlaceOutlined';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { acknowledgeNotice, getNotices } from 'src/services/vehicleInspectionRecordService';
import { createRoundTitle } from '../inspectionRoundService';
import { formatThaiInspectionDate, formatThaiInspectionDateTime } from '../vehicleInspectionDateUtils';
import useInspectionSession from '../useInspectionSession';
import { PLAN_NOTICE_CHANGED_EVENT } from '../PlanNoticeBadge';
import usePageStyles from '../pageStyles';

// colour of each acknowledgement state, same palette as the history page
const STATES = {
  pending: {
    label: 'รอรับทราบ', color: '#ef6c00', tint: '#fff3e0', icon: HourglassEmptyIcon
  },
  changed: {
    label: 'แผนมีการแก้ไข', color: '#c62828', tint: '#ffebee', icon: EditOutlinedIcon
  },
  done: {
    label: 'รับทราบแล้ว', color: '#2e7d32', tint: '#e8f5e9', icon: CheckCircleOutlineIcon
  }
};

const useStyles = makeStyles((theme) => ({
  header: { marginBottom: theme.spacing(2) },
  tile: {
    padding: theme.spacing(1.25, 1.5),
    borderRadius: 12,
    backgroundColor: theme.palette.background.paper,
    boxShadow: '0 1px 2px rgba(16, 24, 40, 0.08)'
  },
  tileTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  tileCount: { fontSize: 24, fontWeight: 700, lineHeight: 1.1 },
  tileLabel: { fontSize: 12, fontWeight: 600, marginTop: theme.spacing(0.5) },
  list: { marginTop: theme.spacing(2) },
  card: { marginBottom: theme.spacing(1.5), borderRadius: 12, borderLeft: '5px solid' },
  head: { display: 'flex', alignItems: 'flex-start' },
  calendar: {
    flex: '0 0 auto',
    width: 64,
    marginRight: theme.spacing(2),
    borderRadius: 10,
    overflow: 'hidden',
    textAlign: 'center',
    border: `1px solid ${theme.palette.divider}`
  },
  calendarMonth: {
    fontSize: 12, fontWeight: 600, color: '#fff', padding: theme.spacing(0.25, 0)
  },
  calendarDay: { fontSize: 26, fontWeight: 700, lineHeight: 1.4 },
  info: { flex: '1 1 auto', minWidth: 0 },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: theme.spacing(0.25, 1),
    marginTop: theme.spacing(0.75),
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 600,
    '& svg': { fontSize: 16, marginRight: theme.spacing(0.5) }
  },
  place: {
    display: 'flex',
    alignItems: 'center',
    marginTop: theme.spacing(0.5),
    color: theme.palette.text.secondary,
    '& svg': { fontSize: 18, marginRight: theme.spacing(0.5) }
  },
  factories: { marginTop: theme.spacing(1.5), borderTop: `1px solid ${theme.palette.divider}` },
  factory: {
    display: 'flex', alignItems: 'flex-start', paddingTop: theme.spacing(1)
  },
  dot: {
    flex: '0 0 auto', width: 10, height: 10, borderRadius: '50%', marginTop: 6, marginRight: theme.spacing(1)
  },
  action: { marginTop: theme.spacing(2) }
}));

const factoryName = (factory) => factory.shortName || factory.fullName || factory.code || 'ไม่ระบุบริษัท';
const stateOf = (appointment) => {
  if (!appointment.pending) return 'done';
  return appointment.planChanged ? 'changed' : 'pending';
};
const monthShort = (date) => new Date(`${date}T00:00:00`)
  .toLocaleDateString('th-TH-u-ca-gregory', { month: 'short' });

function PlanNoticeView() {
  const classes = useStyles();
  const pageClasses = usePageStyles();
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
  useAutoRefresh(load, busyId === null);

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

  const appointments = notices ? notices.appointments : [];
  const pendingCount = appointments.filter((appointment) => appointment.pending).length;
  const tiles = [
    ['pending', pendingCount],
    ['done', appointments.length - pendingCount]
  ];

  return (
    <Page className={pageClasses.root} title="แผนตรวจรถ">
      <SectionHeader
        className={classes.header}
        eyebrow="NOTIFICATIONS / VEHICLE INSPECTION PLAN"
        title="แผนตรวจรถ"
        description="นัดตรวจรถของบริษัทที่คุณดูแล ในรอบการตรวจที่ยังเปิดอยู่ กดรับทราบเพื่อยืนยันกับฝ่ายซ่อมบำรุง"
        icon={<NotificationsActiveOutlinedIcon />}
      />
      {loadError && <Alert severity="error" role="alert">{loadError}</Alert>}
      {actionError && <Box mb={2}><Alert severity="error" role="alert">{actionError}</Alert></Box>}
      {!notices && !loadError && (
        <Box display="flex" justifyContent="center" p={4}>
          <CircularProgress aria-label="กำลังโหลดแผนตรวจรถ" />
        </Box>
      )}
      {notices && (
        <Grid container spacing={1}>
          {tiles.map(([key, count]) => {
            const ui = STATES[key];
            const Icon = ui.icon;
            return (
              <Grid item xs={6} sm={3} key={key}>
                <Box className={classes.tile}>
                  <Box className={classes.tileTop}>
                    <span className={classes.tileCount} style={{ color: ui.color }}>{count}</span>
                    <Icon style={{ color: ui.color }} />
                  </Box>
                  <Typography className={classes.tileLabel} style={{ color: ui.color }}>
                    {ui.label}
                  </Typography>
                </Box>
              </Grid>
            );
          })}
        </Grid>
      )}
      {notices && appointments.length === 0 && (
        <Box mt={2}>
          <Typography color="textSecondary">ยังไม่มีนัดตรวจรถของบริษัทที่คุณดูแล</Typography>
        </Box>
      )}
      <Box className={classes.list}>
        {appointments.map((appointment) => {
          const ui = STATES[stateOf(appointment)];
          const Icon = ui.icon;
          const { date } = appointment;
          const round = createRoundTitle(
            appointment.year, appointment.roundNumber, appointment.month
          );
          const badgeStyle = { backgroundColor: ui.tint, color: ui.color };
          return (
            <Card
              className={classes.card}
              style={{ borderLeftColor: ui.color }}
              key={appointment.id}
            >
              <CardContent>
                <Box className={classes.head}>
                  <Box className={classes.calendar}>
                    <Box className={classes.calendarMonth} style={{ backgroundColor: ui.color }}>
                      {monthShort(appointment.date)}
                    </Box>
                    <Box className={classes.calendarDay}>{Number(date.slice(8, 10))}</Box>
                  </Box>
                  <Box className={classes.info}>
                    <Typography variant="body2" color="textSecondary">
                      {round}
                    </Typography>
                    <Typography variant="h5">{formatThaiInspectionDate(appointment.date)}</Typography>
                    <Box className={classes.place}>
                      <PlaceOutlinedIcon />
                      <Typography variant="body2">{appointment.location}</Typography>
                    </Box>
                    <span className={classes.badge} style={badgeStyle}>
                      <Icon />
                      {ui.label}
                    </span>
                  </Box>
                </Box>
                {appointment.planChanged && appointment.pending && (
                  <Typography variant="body2" color="error" style={{ marginTop: 8 }}>
                    แผนมีการแก้ไข กรุณาตรวจสอบและรับทราบอีกครั้ง
                  </Typography>
                )}
                <Box className={classes.factories}>
                  {appointment.factories.map((factory) => {
                    const done = Boolean(factory.acknowledgedBy);
                    return (
                      <Box className={classes.factory} key={factory.customerId}>
                        <span
                          className={classes.dot}
                          style={{ backgroundColor: (done ? STATES.done : STATES.pending).color }}
                        />
                        <Box>
                          <Typography variant="body2" style={{ fontWeight: 600 }}>
                            {`${factoryName(factory)} · ${done ? 'รับทราบแล้ว' : 'ยังไม่รับทราบ'}`}
                          </Typography>
                          {done && (
                            <Typography variant="caption" color="textSecondary">
                              {`รับทราบแล้วโดย ${factory.acknowledgedBy} (${formatThaiInspectionDateTime(factory.acknowledgedAt)})`}
                            </Typography>
                          )}
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
                {appointment.pending && (
                  <Button
                    className={classes.action}
                    color="primary"
                    variant="contained"
                    fullWidth
                    disabled={busyId !== null}
                    onClick={() => acknowledge(appointment)}
                  >
                    {busyId === appointment.id ? 'กำลังบันทึก…' : 'รับทราบ'}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </Box>
    </Page>
  );
}

export default PlanNoticeView;
