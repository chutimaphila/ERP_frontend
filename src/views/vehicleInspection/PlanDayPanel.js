import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Card, CardContent, Chip, Collapse, IconButton, LinearProgress, Typography, makeStyles
} from '@material-ui/core';
import ExpandMoreIcon from '@material-ui/icons/ExpandMore';
import { getPlan } from 'src/services/vehicleInspectionRecordService';
import { factoryName } from './planUtils';
import { formatThaiInspectionDate, getBangkokDateString } from './vehicleInspectionDateUtils';

const useStyles = makeStyles((theme) => ({
  card: { marginBottom: theme.spacing(2), borderLeft: `6px solid ${theme.palette.primary.main}` },
  chip: { marginLeft: theme.spacing(1) },
  factory: { padding: theme.spacing(1.5, 0), borderTop: `1px solid ${theme.palette.divider}` },
  bar: { flex: 1, height: 8, borderRadius: 4 },
  barDone: { backgroundColor: theme.palette.success.main },
  count: { marginLeft: theme.spacing(1.5), whiteSpace: 'nowrap' },
  passed: { color: theme.palette.success.dark, marginRight: theme.spacing(2) },
  failed: { color: theme.palette.error.main },
  expandIcon: { transition: theme.transitions.create('transform') },
  expandIconOpen: { transform: 'rotate(180deg)' }
}));

const percent = (done, total) => (total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0);

/** "YYYY-MM-DD" one day before the given one (calendar math in UTC, so no time-zone drift). */
export function previousDate(date) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}

/** Appointments of today, or of yesterday when today has none. */
export function pickPlanDay(appointments, today) {
  const todays = appointments.filter((item) => item.date === today);
  if (todays.length > 0) return { label: 'วันนี้', appointments: todays };
  const yesterday = previousDate(today);
  const yesterdays = appointments.filter((item) => item.date === yesterday);
  return yesterdays.length > 0 ? { label: 'เมื่อวาน', appointments: yesterdays } : null;
}

/** Read-only day card on the inspect page: factories with X/Y progress and pass/fail counts. */
function PlanDayPanel({ planId }) {
  const classes = useStyles();
  const [plan, setPlan] = useState(null);
  const [open, setOpen] = useState({});

  useEffect(() => {
    let active = true;
    // the card only helps; a failed load just leaves the search step as it was
    getPlan(planId).then((data) => { if (active) setPlan(data); }).catch(() => {});
    return () => { active = false; };
  }, [planId]);

  if (!plan) return null;
  const day = pickPlanDay(plan.appointments || [], getBangkokDateString());
  if (!day) return null;
  const progressByCode = Object.fromEntries((plan.progress || []).map((row) => [row.code, row]));

  return day.appointments.map((appointment) => {
    const expanded = Boolean(open[appointment.id]);
    return (
      <Card className={classes.card} key={appointment.id} data-testid={`plan-day-${appointment.id}`}>
        <CardContent>
          <Box display="flex" alignItems="center" justifyContent="space-between">
            <Box minWidth={0}>
              <Typography variant="h5">
                {formatThaiInspectionDate(appointment.date)}
                <Chip className={classes.chip} size="small" color="primary" label={day.label} />
              </Typography>
              <Typography variant="body1">{`สถานที่: ${appointment.location}`}</Typography>
              {!expanded && (
                <Typography variant="body2" color="textSecondary">
                  {`${appointment.factories.length} โรงงาน · กดลูกศรเพื่อดูรายละเอียด`}
                </Typography>
              )}
            </Box>
            <IconButton
              size="small"
              onClick={() => setOpen((cur) => ({ ...cur, [appointment.id]: !expanded }))}
              aria-expanded={expanded}
              aria-label={expanded ? 'ย่อรายละเอียด' : 'ขยายรายละเอียด'}
            >
              <ExpandMoreIcon className={`${classes.expandIcon} ${expanded ? classes.expandIconOpen : ''}`} />
            </IconButton>
          </Box>
          <Collapse in={expanded}>
            <Box mt={1}>
              {appointment.factories.map((factory) => {
                const progress = progressByCode[factory.code] || {};
                const inspected = progress.inspectedVehicles || 0;
                const failed = progress.pendingCorrectionVehicles || 0;
                const done = percent(inspected, progress.expectedVehicles || 0);
                return (
                  <Box className={classes.factory} key={factory.code}>
                    <Typography variant="subtitle1"><strong>{factoryName(factory)}</strong></Typography>
                    <Box display="flex" alignItems="center" mt={1}>
                      <LinearProgress
                        variant="determinate"
                        value={done}
                        className={classes.bar}
                        classes={done === 100 ? { bar: classes.barDone } : {}}
                        aria-label={`ความคืบหน้า ${factoryName(factory)}`}
                      />
                      <Typography variant="caption" color="textSecondary" className={classes.count}>
                        {`ตรวจแล้ว ${inspected}/${progress.expectedVehicles || 0} คัน (${done}%)`}
                      </Typography>
                    </Box>
                    <Box display="flex" mt={0.5}>
                      <Typography variant="body2" className={classes.passed}>{`ผ่าน ${inspected - failed} คัน`}</Typography>
                      <Typography variant="body2" className={classes.failed}>{`ไม่ผ่าน ${failed} คัน`}</Typography>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Collapse>
        </CardContent>
      </Card>
    );
  });
}

PlanDayPanel.propTypes = { planId: PropTypes.number.isRequired };

export default PlanDayPanel;
