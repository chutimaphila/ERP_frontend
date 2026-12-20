import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useHistory } from 'react-router-dom';
import {
  Box, Card, CardActionArea, CardContent, CircularProgress, Container, Grid, InputAdornment,
  LinearProgress, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import HistoryOutlinedIcon from '@material-ui/icons/HistoryOutlined';
import SearchIcon from '@material-ui/icons/Search';
import Page from 'src/components/Page';
import SectionHeader from 'src/components/SectionHeader';
import { fetchBookingCustomers } from 'src/services/vehicleService';
import { searchInspections } from 'src/services/vehicleInspectionRecordService';
import { listInspectionRounds } from '../inspectionRoundService';
import { factoryCards } from '../historyUtils';
import usePageStyles from '../pageStyles';

const useStyles = makeStyles((theme) => ({
  card: {
    height: '100%',
    borderRadius: 12,
    transition: 'box-shadow .2s, transform .2s',
    '&:hover': { boxShadow: theme.shadows[6], transform: 'translateY(-2px)' }
  },
  action: { height: '100%', alignItems: 'stretch' },
  content: { height: '100%', display: 'flex', flexDirection: 'column' },
  fullName: { flexGrow: 1, margin: theme.spacing(0.5, 0, 2), wordBreak: 'break-word' },
  bar: { height: 8, borderRadius: 4, marginTop: theme.spacing(0.5) },
  counts: { marginTop: theme.spacing(0.75) }
}));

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

/** "ประวัติการตรวจเช็ค" level 1: every factory the user sees, with the latest round's progress. */
function InspectionRecordsView() {
  const classes = useStyles();
  const page = usePageStyles();
  const history = useHistory();
  const [state, setState] = useState({ status: 'loading', cards: [], round: null });
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([fetchBookingCustomers(), listInspectionRounds()])
      .then(async ([customers, rounds]) => {
        const latest = rounds.length ? rounds.reduce((a, b) => (b.id > a.id ? b : a)) : null;
        const entries = latest
          ? await searchInspections({ roundId: latest.id, firstOnly: true, findings: true })
          : [];
        if (active) setState({ status: 'ready', cards: factoryCards(customers, entries), round: latest });
      })
      .catch(() => { if (active) setState({ status: 'error', cards: [], round: null }); });
    return () => { active = false; };
  }, []);

  const shown = useMemo(() => {
    const text = query.trim().toLocaleLowerCase();
    return state.cards.filter((card) => `${card.shortName} ${card.fullName} ${card.code}`.toLocaleLowerCase().includes(text));
  }, [state.cards, query]);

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
          <Grid container spacing={2}>
            <Grid item xs={12} md={5}>
              <TextField
                fullWidth
                variant="outlined"
                size="small"
                placeholder="ค้นหาบริษัทที่วิ่งงาน..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
              />
            </Grid>
          </Grid>
        </Card>
        {state.status === 'loading' && <Box display="flex" justifyContent="center" p={4}><CircularProgress aria-label="กำลังโหลดบริษัท" /></Box>}
        {state.status === 'error' && <Alert severity="error">โหลดข้อมูลบริษัทไม่สำเร็จ กรุณาลองใหม่</Alert>}
        {state.status === 'ready' && shown.length === 0 && <Alert severity="info">ไม่พบบริษัท</Alert>}
        <Grid container spacing={2}>
          {shown.map((card) => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={card.code}>
              <Card className={classes.card}>
                <CardActionArea
                  className={classes.action}
                  onClick={() => history.push(`/app/vehicle-inspection/history/factories/${encodeURIComponent(card.code)}`)}
                >
                  <CardContent className={classes.content}>
                    <Typography variant="h4">{card.shortName}</Typography>
                    <Typography className={classes.fullName} variant="body2">{card.fullName || '-'}</Typography>
                    <SummaryLine summary={card.summary} classes={classes} />
                  </CardContent>
                </CardActionArea>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>
    </Page>
  );
}

export default InspectionRecordsView;
