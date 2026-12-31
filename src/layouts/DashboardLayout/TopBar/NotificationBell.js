import React, { useEffect, useState } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  Badge, Box, IconButton, Tooltip, Typography
} from '@material-ui/core';
import NotificationsActiveOutlinedIcon from '@material-ui/icons/NotificationsActiveOutlined';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import { getAgenda, listRegistrations } from 'src/services/vehicleInspectionRecordService';
import {
  canAcknowledgeVehicleInspection, canApproveVehicleRegistration, canReceiveVehicleRegistration,
  canWriteVehicleInspection
} from 'src/utils/permissions';
import { countAlerts, describeAlerts } from 'src/views/vehicleInspection/agendaUtils';
import { PLAN_NOTICE_CHANGED_EVENT } from 'src/views/vehicleInspection/PlanNoticeBadge';
import { registrationAlerts } from 'src/views/vehicleInspection/registrationNotices';
import useInspectionSession from 'src/views/vehicleInspection/useInspectionSession';
import { getBangkokDateString } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';

// Holds the session's CSRF token once the login popup has shown: a new login gets a new token,
// so the popup shows once per login and not on every refresh.
const LOGIN_POPUP_KEY = 'erp.loginAlertsShownFor';

/** Short two-note chime via Web Audio; browsers block it until the user has touched the page. */
function playChime() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const context = new AudioContext();
    [880, 1175].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + index * 0.15;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.3);
    });
    if (context.state === 'suspended') context.resume().catch(() => {});
    setTimeout(() => context.close().catch(() => {}), 1000);
  } catch (error) {
    // no sound is fine; the popup still shows
  }
}

/** Counts what the user should act on; null when a load failed (the bell then shows no number). */
async function loadAlerts(user, today) {
  const parts = [];
  let total = 0;
  if (canWriteVehicleInspection(user) || canAcknowledgeVehicleInspection(user)) {
    const acknowledges = canAcknowledgeVehicleInspection(user);
    const counts = countAlerts(await getAgenda(), today, { acknowledges });
    total += counts.total;
    parts.push(...describeAlerts(counts));
  }
  const roles = {
    approves: canApproveVehicleRegistration(user),
    receives: canReceiveVehicleRegistration(user),
    inspects: canWriteVehicleInspection(user)
  };
  if (roles.approves || roles.receives || roles.inspects) {
    const registrations = registrationAlerts(await listRegistrations(), today, roles);
    total += registrations.total;
    parts.push(...registrations.parts);
  }
  return { total, parts };
}

/** TopBar bell: today's/tomorrow's/overdue count; the first load after login pops a summary. */
function NotificationBell() {
  const history = useHistory();
  const { pathname } = useLocation();
  const { enqueueSnackbar } = useSnackbar();
  const user = useCurrentAppUser();
  const { csrfToken } = useInspectionSession();
  const [total, setTotal] = useState(0);
  const [refresh, setRefresh] = useState(0);
  useAutoRefresh(() => setRefresh((value) => value + 1));
  const permissionKey = user && Array.isArray(user.permissions) ? user.permissions.join() : '';

  useEffect(() => {
    const bump = () => setRefresh((value) => value + 1);
    window.addEventListener(PLAN_NOTICE_CHANGED_EVENT, bump);
    return () => window.removeEventListener(PLAN_NOTICE_CHANGED_EVENT, bump);
  }, []);

  useEffect(() => {
    if (!permissionKey) return undefined;
    let active = true;
    loadAlerts(user, getBangkokDateString())
      .then((alerts) => {
        if (!active) return;
        setTotal(alerts.total);
        const loginMark = csrfToken || 'session';
        if (alerts.parts.length > 0 && sessionStorage.getItem(LOGIN_POPUP_KEY) !== loginMark) {
          sessionStorage.setItem(LOGIN_POPUP_KEY, loginMark);
          enqueueSnackbar((
            <Box>
              <Typography variant="subtitle2">การแจ้งเตือนของคุณ</Typography>
              {alerts.parts.map((part) => <Typography variant="body2" key={part}>{`• ${part}`}</Typography>)}
            </Box>
          ), {
            variant: 'info',
            autoHideDuration: 5000,
            anchorOrigin: { vertical: 'top', horizontal: 'center' }
          });
          playChime();
        }
      })
      .catch(() => active && setTotal(0));
    return () => { active = false; };
    // user is read through permissionKey; pathname/refresh reload the count
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissionKey, pathname, refresh, csrfToken, enqueueSnackbar]);

  return (
    <Tooltip title="การแจ้งเตือนของฉัน">
      <IconButton
        color="primary"
        aria-label={total ? `การแจ้งเตือน ${total} รายการ` : 'การแจ้งเตือน'}
        onClick={() => history.push('/app/notifications')}
      >
        <Badge variant="dot" invisible={!total} color="error">
          <NotificationsActiveOutlinedIcon />
        </Badge>
      </IconButton>
    </Tooltip>
  );
}

export default NotificationBell;
