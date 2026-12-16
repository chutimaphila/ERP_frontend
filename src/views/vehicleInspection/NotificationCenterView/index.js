import React, { useEffect, useState } from 'react';
import { useHistory } from 'react-router-dom';
import {
  Box, Card, CardActionArea, CardContent, Chip, Typography, makeStyles
} from '@material-ui/core';
import NotificationsNoneOutlinedIcon from '@material-ui/icons/NotificationsNoneOutlined';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import { canAcknowledgeVehicleInspection, canReceiveVehicleRegistration } from 'src/utils/permissions';
import { loadPlanNoticeCount, loadRegistrationNoticeCount } from '../PlanNoticeBadge';

const useStyles = makeStyles((theme) => ({
  root: { minHeight: '100%', paddingTop: theme.spacing(3), paddingBottom: theme.spacing(3) },
  header: { marginBottom: theme.spacing(3) },
  card: { marginBottom: theme.spacing(1.5) }
}));

// One inbox per notification kind; each shows only to users holding its permission.
// shortcut: no inbox for Account documents (correction/expense) yet; add one once agreed.
export const NOTIFICATION_INBOXES = [
  {
    id: 'plan',
    title: 'แผนตรวจรถ',
    description: 'นัดตรวจรถของโรงงานที่คุณรับผิดชอบ กดรับทราบเพื่อยืนยันกับ Maintenance',
    path: '/app/notifications/vehicle-inspection-plan',
    allowed: canAcknowledgeVehicleInspection,
    load: loadPlanNoticeCount,
    unit: 'นัดที่ยังไม่รับทราบ'
  },
  {
    id: 'registration',
    title: 'รถร่วมใหม่รอบันทึก',
    description: 'รถร่วมที่ Maintenance รับเข้าทำงานแล้ว รอกรอกเข้าระบบข้อมูลรถ',
    path: '/app/notifications/vehicle-registrations',
    allowed: canReceiveVehicleRegistration,
    load: loadRegistrationNoticeCount,
    unit: 'คันที่รอบันทึก'
  }
];

/** /app/notifications: every signed-in role lands here and sees only its own inboxes. */
function NotificationCenterView() {
  const classes = useStyles();
  const history = useHistory();
  const user = useCurrentAppUser();
  const inboxes = NOTIFICATION_INBOXES.filter((inbox) => inbox.allowed(user));
  const [counts, setCounts] = useState({});
  const inboxKey = inboxes.map((inbox) => inbox.id).join();

  useEffect(() => {
    let active = true;
    NOTIFICATION_INBOXES.filter((inbox) => inboxKey.split(',').includes(inbox.id)).forEach((inbox) => {
      // a failed count shows "—"; the inbox page reports the error itself
      inbox.load()
        .then((count) => active && setCounts((prev) => ({ ...prev, [inbox.id]: count })))
        .catch(() => active && setCounts((prev) => ({ ...prev, [inbox.id]: null })));
    });
    return () => { active = false; };
  }, [inboxKey]);

  const countLabel = (inbox) => {
    if (!(inbox.id in counts)) return 'กำลังโหลด…';
    return counts[inbox.id] === null ? '—' : `${counts[inbox.id]} ${inbox.unit}`;
  };

  return (
    <Page className={classes.root} title="ศูนย์การแจ้งเตือน">
      <Box px={{ xs: 1, sm: 3 }}>
        <SectionHeader
          className={classes.header}
          eyebrow="NOTIFICATIONS"
          title="ศูนย์การแจ้งเตือน"
          description="เรื่องที่รอคุณดำเนินการจากระบบต่าง ๆ"
          icon={<NotificationsNoneOutlinedIcon />}
        />
        {inboxes.length === 0 && (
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
