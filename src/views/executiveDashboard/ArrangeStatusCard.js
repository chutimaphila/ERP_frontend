import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Card, CardActionArea, Typography, makeStyles
} from '@material-ui/core';
import useArrangeStatus from 'src/hooks/useArrangeStatus';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { canReadArrangeStatus } from 'src/utils/permissions';

const useStyles = makeStyles((theme) => ({
  card: { maxWidth: 360, margin: theme.spacing(2, 0) },
  area: { padding: theme.spacing(2, 2.5) },
  number: { fontSize: 26, fontWeight: 700, lineHeight: 1.4 }
}));

/** "สถานะจัดรถวันนี้": today's factories; opens the page. On the executive dashboard and
 * the notification page everyone lands on; hidden from people without the right. */
function ArrangeStatusCard() {
  const classes = useStyles();
  const { user, profileReady } = useNavigationProfile();
  const canRead = profileReady && canReadArrangeStatus(user);
  const { data, error } = useArrangeStatus(canRead);
  if (!canRead) return null;

  return (
    <Card className={classes.card}>
      <CardActionArea className={classes.area} component={RouterLink} to="/app/operation-control/arrange-status">
        <Typography variant="h5" color="textSecondary">สถานะจัดรถวันนี้</Typography>
        {data && (
          <>
            <Typography className={classes.number} color="textPrimary">
              {`${data.summary.arranged} / ${data.summary.factories} โรง`}
            </Typography>
            <Typography variant="body2" color="textSecondary">{`วันนี้ต้องจัด ${data.summary.mustArrange} โรง`}</Typography>
          </>
        )}
        {error && <Typography variant="body2" color="error">{error}</Typography>}
        {!data && !error && <Typography variant="body2" color="textSecondary">กำลังโหลด...</Typography>}
      </CardActionArea>
    </Card>
  );
}

export default ArrangeStatusCard;
