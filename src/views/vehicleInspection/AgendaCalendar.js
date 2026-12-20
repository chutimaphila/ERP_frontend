import React, { useState } from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import { useHistory } from 'react-router-dom';
import {
  Box, Button, ButtonBase, Card, CardContent, Chip, Collapse, IconButton, Typography, makeStyles
} from '@material-ui/core';
import BuildOutlinedIcon from '@material-ui/icons/BuildOutlined';
import CheckOutlinedIcon from '@material-ui/icons/CheckOutlined';
import ChevronLeftIcon from '@material-ui/icons/ChevronLeft';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import EventNoteOutlinedIcon from '@material-ui/icons/EventNoteOutlined';
import ExpandMoreIcon from '@material-ui/icons/ExpandMore';
import PlayArrowIcon from '@material-ui/icons/PlayArrow';
import {
  addDays, buildAgendaDays, markersByDate, weekDates
} from './agendaUtils';
import { factoryName } from './planUtils';
import { formatThaiInspectionDate } from './vehicleInspectionDateUtils';

const CORRECTION_COLOR = '#f59e0b';
const PLAN_COLOR = '#0288d1';
const WEEKDAYS = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
const LONG_WEEKDAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];

const useStyles = makeStyles((theme) => ({
  today: { fontWeight: 700, fontSize: 18 },
  week: { marginTop: theme.spacing(1.5), padding: theme.spacing(1, 0.5) },
  weekNav: { display: 'flex', alignItems: 'center' },
  days: { display: 'flex', flex: 1, minWidth: 0 },
  day: {
    flex: '1 1 0',
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: theme.spacing(0.75, 0),
    borderRadius: 12
  },
  daySelected: { backgroundColor: 'rgba(2, 136, 209, 0.08)' },
  dayName: { fontSize: 12, color: theme.palette.text.secondary },
  dayNumber: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 600,
    marginTop: 2
  },
  dayNumberToday: { backgroundColor: theme.palette.primary.main, color: '#fff' },
  markers: {
    display: 'flex', height: 18, marginTop: 2, '& > * + *': { marginLeft: 2 }
  },
  marker: { fontSize: 16 },
  groupTitle: { fontWeight: 700, marginTop: theme.spacing(2.5), marginBottom: theme.spacing(1) },
  overdueTitle: { color: theme.palette.error.main },
  dayCard: { marginTop: theme.spacing(1.5), borderRadius: 12 },
  dayHeader: {
    display: 'flex', alignItems: 'center', width: '100%', textAlign: 'left', padding: theme.spacing(1.5, 2)
  },
  dayHeaderText: { flex: 1, minWidth: 0 },
  expand: { transition: theme.transitions.create('transform') },
  expandOpen: { transform: 'rotate(180deg)' },
  event: {
    display: 'flex',
    alignItems: 'flex-start',
    padding: theme.spacing(1.5),
    marginTop: theme.spacing(1),
    borderRadius: 10,
    minWidth: 0
  },
  correctionEvent: { backgroundColor: '#FFF8E7', borderLeft: `4px solid ${CORRECTION_COLOR}` },
  overdueEvent: { backgroundColor: '#FEF2F2', borderLeft: `4px solid ${theme.palette.error.main}` },
  planEvent: { backgroundColor: '#EEF7FC', borderLeft: `4px solid ${PLAN_COLOR}` },
  eventIcon: { marginRight: theme.spacing(1.25), marginTop: 2, flexShrink: 0 },
  eventBody: { flex: 1, minWidth: 0, overflowWrap: 'anywhere' },
  eventTitle: { fontWeight: 600 },
  eventActions: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    marginTop: theme.spacing(1),
    '& > *': { marginLeft: theme.spacing(1), marginTop: theme.spacing(0.5) }
  },
  ackChip: { color: theme.palette.success.dark, borderColor: theme.palette.success.main }
}));

const weekdayLong = (date) => LONG_WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];

function CorrectionEvent({ item, overdue, canWrite }) {
  const classes = useStyles();
  const history = useHistory();
  return (
    <Box className={clsx(classes.event, overdue ? classes.overdueEvent : classes.correctionEvent)}>
      <BuildOutlinedIcon className={classes.eventIcon} style={{ color: CORRECTION_COLOR }} />
      <Box className={classes.eventBody}>
        <Typography className={classes.eventTitle}>
          {[item.registrationPlate, item.vehicleCode].filter(Boolean).join(' · ')}
        </Typography>
        <Typography variant="body2" color="textSecondary">
          {`${item.customerShortName || item.customerFactory || item.customerCode || 'ไม่ระบุโรงงาน'} · ต้องแก้ ${item.issueCount} ข้อ`}
          {overdue && ` · นัด ${formatThaiInspectionDate(item.date)}`}
        </Typography>
        {canWrite && (
          <Box className={classes.eventActions}>
            <Button
              size="small"
              variant="contained"
              color="primary"
              onClick={() => history.push(`/app/vehicle-inspection/history/${item.id}/correction`)}
            >
              บันทึกรายการแก้ไข
            </Button>
          </Box>
        )}
      </Box>
    </Box>
  );
}

CorrectionEvent.propTypes = {
  item: PropTypes.object.isRequired,
  overdue: PropTypes.bool,
  canWrite: PropTypes.bool.isRequired
};
CorrectionEvent.defaultProps = { overdue: false };

function PlanEvent({
  item, canWrite, canAcknowledge, acknowledging, onAcknowledge
}) {
  const classes = useStyles();
  const history = useHistory();
  return (
    <Box className={clsx(classes.event, classes.planEvent)}>
      <EventNoteOutlinedIcon className={classes.eventIcon} style={{ color: PLAN_COLOR }} />
      <Box className={classes.eventBody}>
        <Typography className={classes.eventTitle}>{item.title}</Typography>
        <Typography variant="body2" color="textSecondary">{`สถานที่: ${item.location}`}</Typography>
        <Typography variant="body2" color="textSecondary">
          {item.factories.map(factoryName).join(', ')}
        </Typography>
        {!item.roundOpen && <Chip size="small" label="รอบยังปิดอยู่" style={{ marginTop: 4 }} />}
        <Box className={classes.eventActions}>
          {canAcknowledge && (item.pending ? (
            <Button
              size="small"
              variant="contained"
              color="primary"
              disabled={acknowledging}
              onClick={() => onAcknowledge(item)}
            >
              รับทราบ
            </Button>
          ) : (
            <Chip size="small" variant="outlined" icon={<CheckOutlinedIcon />} label="รับทราบแล้ว" className={classes.ackChip} />
          ))}
          {canWrite && (
            <Button size="small" onClick={() => history.push(`/app/vehicle-inspection/plans/${item.planId}`)}>
              ดูแผน
            </Button>
          )}
          {canWrite && item.roundOpen && (
            <Button
              size="small"
              variant="contained"
              color="primary"
              startIcon={<PlayArrowIcon />}
              onClick={() => history.push(`/app/vehicle-inspection/rounds/${item.roundId}/inspect?planId=${item.planId}`)}
            >
              เริ่มตรวจเช็ค
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  );
}

PlanEvent.propTypes = {
  item: PropTypes.object.isRequired,
  canWrite: PropTypes.bool.isRequired,
  canAcknowledge: PropTypes.bool.isRequired,
  acknowledging: PropTypes.bool.isRequired,
  onAcknowledge: PropTypes.func.isRequired
};

/**
 * Today's date, a Monday-first week strip with correction (yellow wrench) and plan (blue note)
 * markers, then overdue corrections and every upcoming day; only today starts expanded.
 */
function AgendaCalendar({
  agenda, today, canWrite, canAcknowledge, acknowledgingId, onAcknowledge
}) {
  const classes = useStyles();
  const [weekOf, setWeekOf] = useState(today);
  const [selected, setSelected] = useState(today);
  // per-day open/closed overrides; a day without one is open only when it is today
  const [expanded, setExpanded] = useState({});
  const markers = markersByDate(agenda);
  const { overdue, days } = buildAgendaDays(agenda, today);
  const isOpen = (date) => (date in expanded ? expanded[date] : date === today);

  const pickDay = (date) => {
    setSelected(date);
    setExpanded((current) => ({ ...current, [date]: true }));
    const target = document.getElementById(`agenda-day-${date}`);
    if (target && typeof target.scrollIntoView === 'function') target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <Box>
      <Typography className={classes.today}>
        {`วัน${weekdayLong(today)}ที่ ${formatThaiInspectionDate(today)}`}
      </Typography>

      <Card className={classes.week}>
        <Box className={classes.weekNav}>
          <IconButton size="small" aria-label="สัปดาห์ก่อน" onClick={() => setWeekOf(addDays(weekOf, -7))}>
            <ChevronLeftIcon />
          </IconButton>
          <Box className={classes.days}>
            {weekDates(weekOf).map((date, index) => (
              <ButtonBase
                key={date}
                className={clsx(classes.day, date === selected && classes.daySelected)}
                onClick={() => pickDay(date)}
                aria-label={formatThaiInspectionDate(date)}
              >
                <span className={classes.dayName}>{WEEKDAYS[index]}</span>
                <span className={clsx(classes.dayNumber, date === today && classes.dayNumberToday)}>
                  {Number(date.slice(8))}
                </span>
                <span className={classes.markers}>
                  {markers[date] && markers[date].correction && (
                    <BuildOutlinedIcon className={classes.marker} style={{ color: CORRECTION_COLOR }} aria-label="นัดแก้ไข" />
                  )}
                  {markers[date] && markers[date].plan && (
                    <EventNoteOutlinedIcon className={classes.marker} style={{ color: PLAN_COLOR }} aria-label="แผนตรวจ" />
                  )}
                </span>
              </ButtonBase>
            ))}
          </Box>
          <IconButton size="small" aria-label="สัปดาห์ถัดไป" onClick={() => setWeekOf(addDays(weekOf, 7))}>
            <ChevronRightIcon />
          </IconButton>
        </Box>
      </Card>

      {overdue.length > 0 && (
        <>
          <Typography className={clsx(classes.groupTitle, classes.overdueTitle)}>
            {`นัดแก้ไขเลยกำหนด (${overdue.length} คัน)`}
          </Typography>
          {overdue.map((item) => (
            <CorrectionEvent key={`c-${item.id}`} item={item} overdue canWrite={canWrite} />
          ))}
        </>
      )}

      <Typography className={classes.groupTitle}>นัดหมายที่ใกล้จะถึง</Typography>
      {days.length === 0 && <Typography color="textSecondary">ยังไม่มีนัดหมาย</Typography>}
      {days.map((day) => {
        const open = isOpen(day.date);
        return (
          <Card className={classes.dayCard} key={day.date} id={`agenda-day-${day.date}`}>
            <ButtonBase
              className={classes.dayHeader}
              onClick={() => setExpanded((current) => ({ ...current, [day.date]: !open }))}
              aria-expanded={open}
            >
              <Box className={classes.dayHeaderText}>
                <Typography style={{ fontWeight: 700 }}>
                  {`${weekdayLong(day.date)} ${formatThaiInspectionDate(day.date)}`}
                  {day.date === today && ' (วันนี้)'}
                </Typography>
                <Box display="flex" alignItems="center" mt={0.5}>
                  {day.corrections.length > 0 && (
                    <Box display="flex" alignItems="center" mr={2}>
                      <BuildOutlinedIcon fontSize="small" style={{ color: CORRECTION_COLOR, marginRight: 4 }} />
                      <Typography variant="body2">{`นัดแก้ไข ${day.corrections.length} คัน`}</Typography>
                    </Box>
                  )}
                  {day.appointments.length > 0 && (
                    <Box display="flex" alignItems="center">
                      <EventNoteOutlinedIcon fontSize="small" style={{ color: PLAN_COLOR, marginRight: 4 }} />
                      <Typography variant="body2">{`แผนตรวจ ${day.appointments.length} นัด`}</Typography>
                    </Box>
                  )}
                </Box>
              </Box>
              <ExpandMoreIcon className={clsx(classes.expand, open && classes.expandOpen)} />
            </ButtonBase>
            <Collapse in={open} unmountOnExit>
              <CardContent style={{ paddingTop: 0 }}>
                {day.corrections.map((item) => (
                  <CorrectionEvent key={`c-${item.id}`} item={item} canWrite={canWrite} />
                ))}
                {day.appointments.map((item) => (
                  <PlanEvent
                    key={`p-${item.id}`}
                    item={item}
                    canWrite={canWrite}
                    canAcknowledge={canAcknowledge}
                    acknowledging={acknowledgingId === item.id}
                    onAcknowledge={onAcknowledge}
                  />
                ))}
              </CardContent>
            </Collapse>
          </Card>
        );
      })}
    </Box>
  );
}

AgendaCalendar.propTypes = {
  agenda: PropTypes.shape({
    corrections: PropTypes.array, appointments: PropTypes.array
  }).isRequired,
  today: PropTypes.string.isRequired,
  canWrite: PropTypes.bool.isRequired,
  canAcknowledge: PropTypes.bool.isRequired,
  acknowledgingId: PropTypes.number,
  onAcknowledge: PropTypes.func.isRequired
};
AgendaCalendar.defaultProps = { acknowledgingId: null };

export default AgendaCalendar;
