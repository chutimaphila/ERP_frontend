import React, {
  useEffect, useMemo, useRef, useState
} from 'react';
import { createPortal } from 'react-dom';
import PropTypes from 'prop-types';
import {
  Box, Button, ButtonBase, ButtonGroup, Card, CircularProgress, Grid, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Typography, makeStyles
} from '@material-ui/core';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import ExpandMoreIcon from '@material-ui/icons/ExpandMore';
import { Alert } from '@material-ui/lab';
import HeaderActions from 'src/components/shared/HeaderActions';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useSessionState from 'src/hooks/useSessionState';
import {
  fetchCompareCompanies, fetchCompareCycles, fetchTripCompare, submitTripCompare,
  tripCompareErrorMessage
} from 'src/services/tripCompareService';
import { downloadSheetExcel } from 'src/utils/tripSheetExport';
import { bangkokToday } from '../TripManagementView/tripRows';
import FilterBar from '../TripSummaryView/FilterBar';
import { monthPeriod } from '../TripSummaryView/summaryTables';
import {
  COLUMNS, LESS, MORE, compareSheet, compareTable, periodError, removedNote, slashDay, toneOf,
  vehicleRows, waitingNote
} from './compareTable';
import RoundsDialog from './RoundsDialog';
import SubmitDialog from './SubmitDialog';

const LINE = '1px solid #CBD5E1';
const HEAD_HEIGHT = 36;
// exact widths (fixed table layout): each frozen column starts where the one before it ends.
// Multiples of 4 are whole pixels at 125% / 150% display scaling, so nothing shows between them.
const NUMBER_WIDTH = 44;
const ROUTE_WIDTH = 152;
const COUNT_WIDTH = 60;
const SINGLE_WIDTH = 96; // one column per day: the date must fit over it
/** A column that stays while the days scroll; its header and bottom cells stay on top. */
const frozen = (left) => ({
  position: 'sticky', left, zIndex: 1, 'thead &&, tr:last-child &&': { zIndex: 3 }
});

const useStyles = makeStyles((theme) => ({
  sheet: { marginTop: theme.spacing(2) },
  tile: { height: '100%', padding: theme.spacing(2) },
  tileNumber: { fontSize: 26, fontWeight: 700, lineHeight: 1.4 },
  bar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    padding: theme.spacing(1.5),
    '& > *': { margin: theme.spacing(0.5) }
  },
  sentDay: { '&&': { backgroundColor: '#DCFCE7', color: '#14532D' } },
  send: { marginLeft: 'auto !important' },
  legend: { ...theme.typography.body2, display: 'inline-flex', alignItems: 'center' },
  swatch: {
    width: 14, height: 14, borderRadius: 3, marginRight: theme.spacing(0.75)
  },
  // the headers and the total row stay in view on a long list
  scroll: { [theme.breakpoints.up('md')]: { maxHeight: 'calc(100vh - 140px)' } },
  table: {
    tableLayout: 'fixed',
    borderCollapse: 'separate', // sticky cells lose their borders when collapsed
    '& th, & td': {
      padding: theme.spacing(0.75, 0.5),
      textAlign: 'center',
      whiteSpace: 'nowrap',
      backgroundColor: '#FFFFFF'
    },
    '& thead th': {
      position: 'sticky',
      top: 0,
      zIndex: 2,
      height: HEAD_HEIGHT,
      padding: theme.spacing(0, 0.5),
      fontWeight: 600,
      lineHeight: 1.3,
      backgroundColor: '#F1F5F9'
    },
    '& thead tr:last-child th': {
      top: HEAD_HEIGHT, fontSize: 12, fontWeight: 500, color: '#475569'
    },
    '& tbody tr:hover td': { backgroundColor: '#E8F2F7' },
    '& tbody tr:last-child td': {
      position: 'sticky', bottom: 0, zIndex: 2, fontWeight: 700, backgroundColor: '#F1F5F9', borderTop: LINE
    }
  },
  shaded: { '&&': { backgroundColor: '#F8FAFC' } },
  quiet: { '&&': { color: '#64748B' } },
  dayStart: { borderLeft: LINE },
  number: { [theme.breakpoints.up('sm')]: frozen(0) },
  // on a phone only the name stays, the number scrolls away
  route: {
    ...frozen(0),
    '&&': { textAlign: 'left', whiteSpace: 'normal', overflowWrap: 'anywhere' },
    [theme.breakpoints.up('sm')]: { left: NUMBER_WIDTH }
  },
  // the period's totals come first and stay on a wide screen
  total0: { [theme.breakpoints.up('lg')]: frozen(NUMBER_WIDTH + ROUTE_WIDTH) },
  total1: { [theme.breakpoints.up('lg')]: frozen(NUMBER_WIDTH + ROUTE_WIDTH + COUNT_WIDTH) },
  totalEnd: { borderRight: '2px solid #94A3B8' },
  total2: { [theme.breakpoints.up('lg')]: frozen(NUMBER_WIDTH + ROUTE_WIDTH + 2 * COUNT_WIDTH) },
  single: { '& thead tr:first-child th': { whiteSpace: 'normal', fontSize: 13 } },
  // a route opens its vehicles, a vehicle opens its rounds
  open: { cursor: 'pointer' },
  name: {
    display: 'inline-flex',
    alignItems: 'flex-start',
    textAlign: 'left',
    '& svg': { marginLeft: -4, fontSize: 18 }
  },
  vehicle: { '& > td': { backgroundColor: '#F0F7FA' } },
  small: { display: 'block', fontSize: 12, color: '#64748B' },
  removed: { display: 'block', fontSize: 12, color: LESS.color },
  center: { padding: theme.spacing(4), textAlign: 'center' },
  note: { padding: theme.spacing(1.5, 2) }
}));

/**
 * "ตารางเทียบจำนวนเที่ยว" (2026-12-29): per route and day, the rounds of the booking system's plan
 * next to the rounds that ran. A route opens its vehicles, a vehicle its rounds. As a tab of
 * "สรุปเที่ยววิ่ง" Operation (canSubmit) sends days to Account, which locks them. Numbers are never
 * changed here, only at their source (user decision 2027-01-01); sentOnly = Account's own menu:
 * the same table, only with the days that were sent.
 */
function ComparePanel({
  company, onCompany: setCompany, canSubmit, sentOnly, period, onPeriodMode, onMonth,
  onCycle, actionSlot
}) {
  const classes = useStyles();
  const today = bangkokToday();
  const [companies, setCompanies] = useState(null);
  const [opened, setOpened] = useState([]);
  const [shownRounds, setShownRounds] = useState(null);
  const [by, setBy] = useSessionState('trip-compare.by', 'shift');
  const [onlyDifferent, setOnlyDifferent] = useSessionState('trip-compare.onlyDifferent', false);
  // one of COLUMNS, or null = all three
  const [onlyColumn, setOnlyColumn] = useSessionState('trip-compare.onlyColumn', null);
  const columns = onlyColumn === null ? COLUMNS.map((text, index) => index) : [onlyColumn];
  const countWidth = onlyColumn === null ? COUNT_WIDTH : SINGLE_WIDTH;
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState('');
  const csrfToken = useCsrfToken();
  const [reloads, setReloads] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // shared with "ตารางเที่ยววิ่ง": a billing cycle, or a month (also when cycles can't be read)
  const [billing, setBilling] = useState(null);
  const known = billing && billing.company === company ? billing : null;
  const cyclesFailed = Boolean(known) && !known.cycle;
  const cycleMode = period.mode === 'cycle' && !cyclesFailed;
  const cycle = known
    && (known.cycles.find(({ start }) => start === period.cycleStart) || known.cycle);
  const dates = cycleMode
    ? cycle && { from: cycle.start, to: cycle.end } : monthPeriod(period.month);
  const from = dates ? dates.from : '';
  const lastDay = dates ? dates.to : '';
  const to = lastDay < today ? lastDay : today; // no scans after today
  const pending = Boolean(company) && cycleMode && !known;
  const invalid = company && !pending ? periodError(from, to, today) : '';
  const noCompanies = sentOnly ? 'Operation ยังไม่ได้ส่งยอดเที่ยวมา' : 'บัญชีนี้ยังไม่มีโรงงานที่ดูแล';

  useEffect(() => {
    if (companies) return undefined;
    let current = true;
    setError('');
    fetchCompareCompanies(sentOnly).then((list) => {
      if (!current) return;
      setCompanies(list);
      if (list.length === 1) setCompany(list[0]);
    }).catch((err) => { if (current) setError(tripCompareErrorMessage(err)); });
    return () => { current = false; };
  }, [companies, reloads]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!company) return undefined;
    let current = true;
    fetchCompareCycles(company)
      .then((answer) => { if (current) setBilling({ company, ...answer }); })
      .catch(() => { if (current) setBilling({ company, cycles: [], cycle: null }); });
    return () => { current = false; };
  }, [company, reloads]);

  useEffect(() => {
    // never show the numbers of another factory or period under the new filters
    setData(null);
    if (!company || invalid || pending) {
      setLoading(pending);
      return undefined;
    }
    let current = true;
    setError('');
    setLoading(true);
    fetchTripCompare({
      company, from, to, by, sentOnly
    }).then((answer) => { if (current) setData(answer); })
      .catch((err) => { if (current) setError(tripCompareErrorMessage(err)); })
      .then(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [company, from, to, by, sentOnly, invalid, pending, reloads]);

  // the first day sent decides how the whole billing cycle is counted
  const fixedBy = data && data.fixedBy;
  useEffect(() => {
    if (fixedBy && fixedBy !== by && !sentOnly) setBy(fixedBy);
  }, [fixedBy, by, sentOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setDone(''); }, [company, from, to]);

  // by itself: the table stays until the new numbers arrive
  const shown = useRef(null);
  shown.current = data;
  useAutoRefresh(() => {
    const before = data;
    fetchTripCompare({
      company, from, to, by, sentOnly
    }).then((answer) => {
      if (shown.current !== before) return; // other filters or a reload meanwhile
      setError('');
      setData(answer);
    }).catch((err) => { if (shown.current === before) setError(tripCompareErrorMessage(err)); });
  }, Boolean(data) && !loading);
  useEffect(() => () => { shown.current = undefined; }, []);

  const sentDays = useMemo(
    () => new Map(((data && data.submissions) || []).map((row) => [row.day, row])), [data]
  );
  const table = useMemo(() => (data ? compareTable(data) : null), [data]);
  const hasRows = Boolean(table && table.rows.length);

  const exportExcel = async () => {
    setError('');
    try {
      await downloadSheetExcel(compareSheet(data, table));
    } catch (err) {
      setError('ส่งออก Excel ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    }
  };

  const shownRows = hasRows
    ? table.rows.filter((row) => !onlyDifferent || row.missing + row.extra > 0) : [];
  // the total comes first on screen: it is the answer, the days are the detail
  const totalFirst = (cells) => cells.slice(-1).concat(cells.slice(0, -1));
  const toggle = (route) => setOpened((current) => (
    current.includes(route) ? current.filter((item) => item !== route) : current.concat(route)
  ));
  // day null = the whole period
  const openRounds = (row, vehicle, day) => setShownRounds({
    title: `${vehicle.busNo} · ${row.name}`,
    rounds: vehicle.rounds.filter((round) => day === null || round.day === day)
  });
  // what "ส่งยอด" covers: days that are over, not sent yet and without a round left to scan
  const unsent = table && canSubmit && data.submissionsAvailable
    ? table.days.map((day, index) => ({ day, cell: table.total[index] }))
      .filter(({ day }) => day < today && !sentDays.has(day)) : [];
  const waitingDays = (data && data.waitingDays) || {};
  const sendable = unsent.filter(({ day }) => !waitingDays[day]);
  const sendLabel = () => {
    if (sendable.length > 0) return `ส่งยอดให้บัญชี (${sendable.length} วัน)`;
    return unsent.length > 0 ? `ยังส่งไม่ได้ (รอสแกน ${unsent.length} วัน)` : 'ไม่มีวันที่ต้องส่ง';
  };
  const send = async () => {
    try {
      await submitTripCompare({
        company,
        by,
        days: sendable.map(({ day }) => ({ day, version: data.versions[day] || '' }))
      }, csrfToken);
    } catch (err) {
      return tripCompareErrorMessage(err);
    }
    setSubmitting(false);
    setDone(`ส่งยอด ${sendable.length} วันให้บัญชีแล้ว`);
    setReloads((count) => count + 1);
    return '';
  };
  // class of a count cell: group 0 = the totals, then one group per day;
  // position = its place among the columns shown
  const cellClass = (group, position) => [
    position === 0 && classes.dayStart,
    group === 0 && classes[`total${position}`],
    group === 0 && position === columns.length - 1 && classes.totalEnd,
    group > 0 && group % 2 === 0 && classes.shaded
  ].filter(Boolean).join(' ');
  const numbers = (cells, onOpen) => totalFirst(cells).map(({
    planned, ran, diff
  }, group) => {
    const tone = toneOf(diff);
    const noRounds = planned === 0 && ran === 0;
    const open = onOpen && !noRounds;
    return columns.map((column, position) => (
      <TableCell
        // eslint-disable-next-line react/no-array-index-key
        key={`${group}|${column}`}
        className={`${cellClass(group, position)}${noRounds || (column === 2 && !tone) ? ` ${classes.quiet}` : ''}${open ? ` ${classes.open}` : ''}`}
        onClick={open ? () => onOpen(group === 0 ? null : table.days[group - 1]) : undefined}
        style={column === 2 && tone ? { ...tone, fontWeight: 700 } : undefined}
      >
        {noRounds ? '–' : [planned, ran, diff][column]}
      </TableCell>
    ));
  });
  const tile = (label, value, note, color) => (
    <Grid item xs={6} md={3}>
      <Card className={classes.tile}>
        <Typography variant="body2" color="textSecondary">{label}</Typography>
        <Typography className={classes.tileNumber} style={{ color }}>{value}</Typography>
        <Typography variant="body2" color="textSecondary">{note}</Typography>
      </Card>
    </Grid>
  );
  const legend = (tone, text) => (
    <span className={classes.legend}>
      <span className={classes.swatch} style={{ backgroundColor: tone.background }} />
      {text}
    </span>
  );
  const countColumns = table
    ? ['total'].concat(table.days).flatMap((day) => columns.map((column) => `${day}|${column}`)) : [];
  const sumCell = table && table.total[table.total.length - 1];
  const choosePeriodMode = (next) => {
    if (next === 'cycle' && cyclesFailed) {
      setBilling(null);
      setReloads((count) => count + 1);
    }
    onPeriodMode(next);
  };
  const alert = (severity, text) => <Box mt={2}><Alert severity={severity}>{text}</Alert></Box>;
  const isEmpty = !loading && (!company || (table && !hasRows));
  const emptyText = () => {
    if (company) return sentOnly ? 'Operation ยังไม่ได้ส่งยอดในช่วงวันที่เลือก' : 'ไม่มีเที่ยววิ่งในช่วงวันที่เลือก';
    return companies && companies.length === 0 ? noCompanies : 'เลือกโรงงานเพื่อดูตาราง';
  };

  return (
    <>
      {actionSlot && createPortal(
        <HeaderActions
          onReload={() => setReloads((count) => count + 1)}
          loading={loading}
          onExcel={exportExcel}
          exportDisabled={!hasRows}
        />, actionSlot
      )}
      <FilterBar
        companies={companies || []}
        company={company || ''}
        onCompany={setCompany}
        cycleMode={cycleMode}
        onPeriodMode={choosePeriodMode}
        cycles={known ? known.cycles : []}
        cycleStart={cycle ? cycle.start : null}
        onCycle={onCycle}
        month={period.month}
        onMonth={onMonth}
        by={by}
        onBy={sentOnly ? null : setBy}
        countDisabled={Boolean(fixedBy)}
        busy={loading}
        note={!sentOnly && by === 'shift' ? 'วันกะ: รอบออกก่อน 12:00 นับเป็นของวันก่อนหน้า' : null}
      />
      {period.mode === 'cycle' && cyclesFailed
        && alert('info', 'อ่านรอบบิลไม่ได้ตอนนี้ แสดงเป็นรายเดือนไปก่อน (กด "รอบบิล" เพื่อลองใหม่)')}
      {cycleMode && cycle && !known.available
        && alert('warning', 'อ่านวันตัดรอบของโรงนี้ไม่ได้ตอนนี้ แสดงเป็นเดือนปฏิทิน อาจไม่ตรงรอบบิลจริง')}
      {(invalid || error) && alert(invalid ? 'warning' : 'error', invalid || error)}
      {done && alert('success', done)}
      {canSubmit && data && data.submissionsAvailable === false
        && alert('warning', 'ตอนนี้ส่งยอดให้บัญชีไม่ได้ และดูไม่ได้ว่าวันไหนส่งไปแล้ว กรุณาแจ้งผู้ดูแลระบบ')}
      {data && data.waiting > 0 && alert('info', waitingNote(data.waiting))}
      {loading && <Box p={4} textAlign="center"><CircularProgress aria-label="กำลังโหลด" /></Box>}
      {isEmpty && !error && (
        <Card className={classes.sheet}>
          <Typography className={classes.center} color="textSecondary">{emptyText()}</Typography>
        </Card>
      )}
      {hasRows && (
      <>
        <Box mt={2}>
          <Grid container spacing={2}>
            {tile('วางบิล (ตามแผน)', sumCell.planned.toLocaleString('en-US'), 'เที่ยว')}
            {tile('พขร. (วิ่งจริง)', sumCell.ran.toLocaleString('en-US'), 'เที่ยว')}
            {tile(
              'ผลลัพธ์รวม',
              sumCell.diff.toLocaleString('en-US'),
              `ขาด ${table.missing} · เกิน ${table.extra} เที่ยว`,
              (toneOf(sumCell.diff) || {}).color
            )}
            {tile(
              'สายที่ไม่ตรง',
              `${table.mismatched} / ${table.rows.length}`,
              table.mismatched === 0 ? 'ตรงกันทุกสาย ทุกวัน' : 'สาย',
              table.mismatched === 0 ? '#15803D' : MORE.color
            )}
          </Grid>
        </Box>
        <Card className={classes.sheet}>
          <div className={classes.bar}>
            <ButtonGroup size="small" color="primary" aria-label="แสดงยอด">
              {[[null, 'ทุกยอด']].concat(COLUMNS.map((text, index) => [index, text])).map(([value, text]) => (
                <Button
                  key={text}
                  variant={onlyColumn === value ? 'contained' : 'outlined'}
                  aria-pressed={onlyColumn === value}
                  onClick={() => setOnlyColumn(value)}
                >
                  {text}
                </Button>
              ))}
            </ButtonGroup>
            <ButtonGroup size="small" color="primary" aria-label="แสดงสาย">
              {[
                [false, `ทุกสาย (${table.rows.length})`],
                [true, `เฉพาะสายที่ไม่ตรง (${table.mismatched})`]
              ].map(([value, text]) => (
                <Button
                  key={text}
                  variant={onlyDifferent === value ? 'contained' : 'outlined'}
                  aria-pressed={onlyDifferent === value}
                  onClick={() => setOnlyDifferent(value)}
                >
                  {text}
                </Button>
              ))}
            </ButtonGroup>
            {columns.includes(2) && legend(MORE, 'ขาด: มีในแผนแต่ไม่ได้วิ่งหรือไม่ได้สแกน')}
            {columns.includes(2) && legend(LESS, 'เกิน: วิ่งแล้ว แต่เที่ยววิ่งถูกถอดออกจากแผนแล้ว')}
            {sentDays.size > 0 && legend({ background: '#86EFAC' }, `ส่งบัญชีแล้ว ${sentDays.size} จาก ${table.days.length} วัน`)}
            {canSubmit && data.submissionsAvailable && (
              <Button
                className={classes.send}
                variant="contained"
                color="primary"
                disabled={loading || sendable.length === 0}
                onClick={() => setSubmitting(true)}
              >
                {sendLabel()}
              </Button>
            )}
          </div>
          {canSubmit && (
            <Box px={2} pb={2}>
              <Alert severity="info">
                <b>
                  หมายเหตุ: ไม่สามารถแก้ไขยอดตัวเลขในหน้านี้ได้
                  {' '}
                  หากยอดไม่ถูกต้อง ให้แก้ไขที่ต้นทางก่อนส่งยอดให้บัญชี
                </b>
                <div>
                  • ยอด พขร. ขาด เพราะ พขร. วิ่งจริงแต่ลืมยืนยันเที่ยว:
                  {' '}
                  ยืนยันเที่ยวแทนได้ที่แท็บ “คนขับยืนยันเที่ยว”
                </div>
                <div>• ยอดวางบิลไม่ถูกต้อง: แก้ไขจำนวนรอบที่เมนู “ระบบจองรถ”</div>
                <div>แก้ไขแล้วกด “โหลดใหม่” เพื่อตรวจยอดล่าสุดก่อนส่ง</div>
              </Alert>
            </Box>
          )}
          <TableContainer className={classes.scroll}>
            <Table size="small" className={`${classes.table} ${onlyColumn === null ? '' : classes.single}`} style={{ width: NUMBER_WIDTH + ROUTE_WIDTH + countColumns.length * countWidth }}>
              <colgroup>
                <col style={{ width: NUMBER_WIDTH }} />
                <col style={{ width: ROUTE_WIDTH }} />
                {countColumns.map((key) => <col key={key} style={{ width: countWidth }} />)}
              </colgroup>
              <TableHead>
                <TableRow>
                  <TableCell rowSpan={2} className={classes.number}>No.</TableCell>
                  <TableCell rowSpan={2} className={classes.route}>สายรถ</TableCell>
                  {['รวมทั้งช่วง'].concat(table.dayLabels).map((label, group) => {
                    const sent = group > 0 && sentDays.get(table.days[group - 1]);
                    return (
                      <TableCell
                        key={label}
                        colSpan={columns.length}
                        className={`${classes.dayStart} ${group === 0 ? `${classes.total0} ${classes.totalEnd}` : ''} ${sent ? classes.sentDay : ''}`}
                        title={sent ? `ส่งโดย ${sent.submittedBy} เมื่อ ${slashDay(sent.submittedAt.slice(0, 10))} ${sent.submittedAt.slice(11, 16)}` : undefined}
                      >
                        {label}
                        {sent && ' '}
                        {sent && <span style={{ whiteSpace: 'nowrap' }}>· ส่งแล้ว</span>}
                      </TableCell>
                    );
                  })}
                </TableRow>
                <TableRow>
                  {['total'].concat(table.days).map((day, group) => (
                    columns.map((column, position) => (
                      <TableCell key={`${day}|${column}`} className={cellClass(group, position)}>
                        {COLUMNS[column]}
                      </TableCell>
                    ))
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {shownRows.map((row) => {
                  const open = opened.includes(row.route);
                  return (
                    <React.Fragment key={row.route || ''}>
                      <TableRow>
                        {/* the same number as in the Excel file, also when filtered */}
                        <TableCell className={classes.number}>
                          {table.rows.indexOf(row) + 1}
                        </TableCell>
                        <TableCell className={classes.route}>
                          <ButtonBase
                            className={classes.name}
                            aria-expanded={open}
                            title="ดูแยกตามเบอร์รถ"
                            onClick={() => toggle(row.route)}
                          >
                            {open ? <ExpandMoreIcon /> : <ChevronRightIcon />}
                            {row.name}
                          </ButtonBase>
                        </TableCell>
                        {numbers(row.cells, () => toggle(row.route))}
                      </TableRow>
                      {open && vehicleRows(data, table.days, row.route).map((vehicle) => (
                        <TableRow key={vehicle.busNo} className={classes.vehicle}>
                          <TableCell className={classes.number} />
                          <TableCell className={classes.route}>
                            <ButtonBase
                              className={classes.name}
                              title="ดูรายรอบ"
                              onClick={() => openRounds(row, vehicle, null)}
                            >
                              <span>
                                <b>{vehicle.busNo}</b>
                                {[vehicle.plate, vehicle.drivers.join(', ')].filter(Boolean).map((text) => (
                                  <span key={text} className={classes.small}>{text}</span>
                                ))}
                                {removedNote(vehicle.rounds) && (
                                  <span className={classes.removed}>
                                    {removedNote(vehicle.rounds)}
                                  </span>
                                )}
                              </span>
                            </ButtonBase>
                          </TableCell>
                          {numbers(vehicle.cells, (day) => openRounds(row, vehicle, day))}
                        </TableRow>
                      ))}
                    </React.Fragment>
                  );
                })}
                <TableRow>
                  <TableCell className={classes.number} />
                  <TableCell className={classes.route}>รวมทุกสาย</TableCell>
                  {numbers(table.total)}
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
          <Typography className={classes.note} variant="body2" color="textSecondary">
            ผลลัพธ์ = วางบิล − พขร. (วางบิลรวมรอบที่ OP ตัดเที่ยว , พขร. รวมรอบที่ OP ยืนยันแทน ,
            {' '}
            “–” = ไม่มีเที่ยวในวันนั้น , ผลลัพธ์ติดลบ = พขร. ยืนยันเที่ยวเกินแผน)
            <br />
            กดที่ตัวเลขเพื่อดูแยกตามเบอร์รถ แล้วกดที่ตัวเลขของรถเพื่อดูรายรอบ
          </Typography>
        </Card>
      </>
      )}
      {shownRounds && data && (
        <RoundsDialog {...shownRounds} onClose={() => setShownRounds(null)} />
      )}
      {submitting && data && (
        <SubmitDialog
          company={company}
          days={sendable}
          waiting={unsent.filter(({ day }) => waitingDays[day]).map(({ day }) => day)}
          onSend={send}
          onClose={() => setSubmitting(false)}
        />
      )}
    </>
  );
}

ComparePanel.propTypes = {
  company: PropTypes.string,
  onCompany: PropTypes.func.isRequired,
  canSubmit: PropTypes.bool,
  sentOnly: PropTypes.bool,
  // cycleStart = first day of the chosen billing cycle; null = the one KPN DRIVER picks
  period: PropTypes.shape({
    mode: PropTypes.oneOf(['cycle', 'month']).isRequired,
    month: PropTypes.string,
    cycleStart: PropTypes.string
  }).isRequired,
  onPeriodMode: PropTypes.func.isRequired,
  onMonth: PropTypes.func.isRequired,
  onCycle: PropTypes.func.isRequired,
  // the element in the page header that gets the buttons
  actionSlot: PropTypes.object
};

ComparePanel.defaultProps = {
  company: null, canSubmit: false, sentOnly: false, actionSlot: null
};

export default ComparePanel;
