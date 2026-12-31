import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import PropTypes from 'prop-types';
import { useHistory } from 'react-router-dom';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import {
  Box, Button, Card, CardActionArea, CardContent, Chip, CircularProgress, Container, Dialog,
  MenuItem,
  DialogActions, DialogContent, DialogTitle, Grid, InputAdornment, LinearProgress, TextField,
  Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import HistoryOutlinedIcon from '@material-ui/icons/HistoryOutlined';
import SearchIcon from '@material-ui/icons/Search';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { fetchBookingCustomers } from 'src/services/vehicleService';
import { searchInspections } from 'src/services/vehicleInspectionRecordService';
import { listInspectionRounds } from '../inspectionRoundService';
import {
  factoryCards, factoryFilter, roundCards, summarize
} from '../historyUtils';
import OutcomeTiles, { OUTCOME_UI } from '../OutcomeTiles';
import SignDocumentDialog from '../SignDocumentDialog';
import { THAI_MONTH_NAMES } from '../vehicleInspectionDateUtils';
import usePageStyles from '../pageStyles';
import HistoryExportDialog from './HistoryExportDialog';

const useStyles = makeStyles((theme) => ({
  bar: { height: 8, borderRadius: 4, marginTop: theme.spacing(0.5) },
  counts: { marginTop: theme.spacing(0.75) },
  round: { marginBottom: theme.spacing(1.5), borderRadius: 12 }
}));

/** Edge colour and chip of a company card, from its latest round. */
const companyStatus = ({ total, pending }) => {
  if (!total) return { ...OUTCOME_UI.all, label: 'ยังไม่มีผลตรวจ' };
  return pending
    ? { ...OUTCOME_UI.pending, label: `รอแก้ไข ${pending} คัน` }
    : { ...OUTCOME_UI.passed, label: 'ผ่านครบ' };
};

/** Progress line of one summary: checked vehicles and how many passed or were fixed. */
export function SummaryLine({ summary, classes }) {
  const done = summary.passed + summary.fixed;
  const percent = summary.total ? Math.round((done * 100) / summary.total) : 0;
  return (
    <>
      <Typography variant="body2" color="textSecondary">
        {summary.total ? `ผ่าน/แก้ไขแล้ว ${done}/${summary.total} คัน (${percent}%)` : 'ยังไม่มีผลตรวจในรอบนี้'}
      </Typography>
      <LinearProgress className={classes.bar} variant="determinate" value={percent} />
      {summary.total > 0 && (
        <Typography variant="caption" color="textSecondary" component="p" className={classes.counts}>
          {`ผ่าน ${summary.passed} · รอแก้ไข ${summary.pending} · แก้ไขแล้ว ${summary.fixed}`}
        </Typography>
      )}
    </>
  );
}

SummaryLine.propTypes = {
  summary: PropTypes.object.isRequired, classes: PropTypes.object.isRequired
};

/**
 * Rounds in which this company has results; picking one opens its vehicles.
 * rounds: listInspectionRounds().
 */
function RoundPickerDialog({
  card, rounds, onClose, classes
}) {
  const history = useHistory();
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');

  useEffect(() => {
    let active = true;
    searchInspections({ ...factoryFilter(card.code), firstOnly: true, findings: true })
      .then((entries) => { if (active) setItems(roundCards(rounds, entries)); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [card.code, rounds]);

  // roundCards is newest first, so the latest round stays on top whatever is filtered
  const years = [...new Set((items || []).map(({ round }) => round.year))];
  const months = [...new Set((items || []).filter(({ round }) => !year || round.year === year)
    .map(({ round }) => round.month))].sort((a, b) => a - b);
  const shown = (items || []).filter(({ round }) => (!year || round.year === year)
    && (!month || round.month === month));
  const field = { fullWidth: true, variant: 'outlined', size: 'small' };

  const open = (id) => history.push(
    `/app/vehicle-inspection/history/factories/${encodeURIComponent(card.code)}/rounds/${id}`
  );

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{`${card.shortName} · เลือกรอบการตรวจ`}</DialogTitle>
      <DialogContent>
        {!items && !failed && (
          <Box display="flex" justifyContent="center" p={2}>
            <CircularProgress aria-label="กำลังโหลดรอบการตรวจ" />
          </Box>
        )}
        {failed && <Alert severity="error">โหลดรอบการตรวจไม่สำเร็จ กรุณาลองใหม่</Alert>}
        {items && items.length === 0 && <Alert severity="info">ยังไม่มีรอบตรวจ</Alert>}
        {items && items.length > 0 && (
          <Grid container spacing={1} className={classes.round}>
            <Grid item xs={6}>
              <TextField
                {...field}
                select
                label="ปี"
                value={year}
                onChange={(event) => { setYear(event.target.value); setMonth(''); }}
              >
                <MenuItem value="">ทุกปี</MenuItem>
                {years.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={6}>
              <TextField
                {...field}
                select
                label="เดือน"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
              >
                <MenuItem value="">ทุกเดือน</MenuItem>
                {months.map((value) => (
                  <MenuItem key={value} value={value}>{THAI_MONTH_NAMES[value - 1]}</MenuItem>
                ))}
              </TextField>
            </Grid>
          </Grid>
        )}
        {items && items.length > 0 && shown.length === 0 && (
          <Alert severity="info">ไม่พบรอบตรวจตามเดือนและปีที่เลือก</Alert>
        )}
        {shown.map(({ round, summary }) => (
          <Card variant="outlined" key={round.id} className={classes.round}>
            <CardActionArea onClick={() => open(round.id)}>
              <CardContent>
                <Typography variant="h6" gutterBottom>{round.title}</Typography>
                <SummaryLine summary={summary} classes={classes} />
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ปิด</Button>
      </DialogActions>
    </Dialog>
  );
}

RoundPickerDialog.propTypes = {
  card: PropTypes.object.isRequired,
  rounds: PropTypes.array.isRequired,
  onClose: PropTypes.func.isRequired,
  classes: PropTypes.object.isRequired
};

/**
 * "ประวัติการตรวจเช็ค": every company the user sees, with the latest round's progress. Exports any
 * round, of one company or all, to Excel or F-MA-008.
 */
function InspectionRecordsView() {
  const classes = useStyles();
  const page = usePageStyles();
  const [state, setState] = useState({
    status: 'loading', cards: [], rounds: [], entries: []
  });
  const [picked, setPicked] = useState(null);
  const [query, setQuery] = useSessionState('inspection-history.query', '');
  const [outcome, setOutcome] = useSessionState('inspection-history.outcome', 'all');
  const [exporting, setExporting] = useState('');
  const [signing, setSigning] = useState(null);

  const isMountedRef = useIsMountedRef();
  const load = useCallback((quiet = false) => {
    Promise.all([fetchBookingCustomers(), listInspectionRounds()])
      .then(async ([customers, rounds]) => {
        const latest = rounds.length ? rounds[rounds.length - 1] : null;
        const entries = latest
          ? await searchInspections({ roundId: latest.id, firstOnly: true, findings: true })
          : [];
        if (!isMountedRef.current) return;
        setState({
          status: 'ready', cards: factoryCards(customers, entries), rounds, round: latest, entries
        });
      })
      .catch(() => {
        // by itself: what is on screen stays
        if (isMountedRef.current && !quiet) {
          setState({
            status: 'error', cards: [], rounds: [], entries: []
          });
        }
      });
  }, [isMountedRef]);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(() => load(true), state.status === 'ready');

  const shown = useMemo(() => {
    const text = query.trim().toLocaleLowerCase();
    return state.cards.filter((card) => (outcome === 'all' || card.summary[outcome] > 0)
      && `${card.shortName} ${card.fullName} ${card.code}`.toLocaleLowerCase().includes(text));
  }, [state.cards, query, outcome]);
  const summary = useMemo(() => summarize(state.entries), [state.entries]);
  const newestRounds = useMemo(() => [...state.rounds].reverse(), [state.rounds]);

  return (
    <Page className={page.root} title="ประวัติการตรวจเช็ค">
      <Container maxWidth="xl" disableGutters>
        <SectionHeader
          eyebrow="VEHICLE INSPECTION / HISTORY"
          title="ประวัติการตรวจเช็ค"
          description={state.round ? `เลือกบริษัทเพื่อดูประวัติ · สรุปจาก${state.round.title}` : 'เลือกบริษัทเพื่อดูประวัติ'}
          icon={<HistoryOutlinedIcon />}
        />
        <Card className={page.filters}>
          <Box className={page.searchRow}>
            <TextField
              fullWidth
              variant="outlined"
              size="small"
              label="ค้นหาบริษัทที่วิ่งงาน"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
            />
            <Box className={page.exports}>
              <Button
                variant="contained"
                color="primary"
                disabled={newestRounds.length === 0}
                onClick={() => setExporting('excel')}
              >
                ส่งออก Excel
              </Button>
              <Button
                variant="outlined"
                color="primary"
                disabled={newestRounds.length === 0}
                onClick={() => setExporting('pdf')}
              >
                <span>
                  {'ส่งออก PDF '}
                  <span className={page.docCode}>F-MA-008</span>
                </span>
              </Button>
            </Box>
          </Box>
        </Card>
        {state.status === 'loading' && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดบริษัท" /></Box>}
        {state.status === 'error' && <Alert severity="error">โหลดข้อมูลบริษัทไม่สำเร็จ กรุณาลองใหม่</Alert>}
        {state.status === 'ready' && (
          <OutcomeTiles
            counts={{ ...summary, all: summary.total }}
            value={outcome}
            onChange={setOutcome}
          />
        )}
        {state.status === 'ready' && shown.length === 0 && <Alert severity="info">ไม่พบบริษัท</Alert>}
        <Grid container spacing={2}>
          {shown.map((card) => {
            const ui = companyStatus(card.summary);
            return (
              <Grid item xs={12} md={6} lg={4} key={card.code}>
                <Card className={page.record} style={{ borderLeftColor: ui.color }}>
                  <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                    <Box>
                      <Typography variant="h5" component="h2">{card.shortName}</Typography>
                      <Typography variant="body2" color="textSecondary">{card.fullName || '-'}</Typography>
                    </Box>
                    <Chip
                      size="small"
                      className={page.recordChip}
                      label={ui.label}
                      style={{ backgroundColor: ui.tint, color: ui.color }}
                    />
                  </Box>
                  <Box className={page.recordBody}>
                    <SummaryLine summary={card.summary} classes={classes} />
                  </Box>
                  <Button fullWidth variant="outlined" onClick={() => setPicked(card)}>
                    ดูประวัติ
                  </Button>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </Container>
      {picked && (
        <RoundPickerDialog
          card={picked}
          rounds={state.rounds}
          onClose={() => setPicked(null)}
          classes={classes}
        />
      )}
      {exporting && (
        <HistoryExportDialog
          kind={exporting}
          rounds={newestRounds}
          onClose={() => setExporting('')}
          onOpenPdf={(document) => { setExporting(''); setSigning(document); }}
        />
      )}
      {signing && (
        <SignDocumentDialog
          type="f008"
          data={signing.data}
          fileName={signing.fileName}
          onClose={() => setSigning(null)}
        />
      )}
    </Page>
  );
}

export default InspectionRecordsView;
