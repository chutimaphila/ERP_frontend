import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CircularProgress, Container, Grid, IconButton, InputAdornment,
  LinearProgress, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography, makeStyles
} from '@material-ui/core';
import ExpandMoreIcon from '@material-ui/icons/ExpandMore';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import SearchIcon from '@material-ui/icons/Search';
import { Alert } from '@material-ui/lab';
import useSessionState from 'src/hooks/useSessionState';
import DateField from 'src/components/DateField';
import Page from 'src/components/Page';
import HeaderActions from 'src/components/shared/HeaderActions';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useArrangeStatus from 'src/hooks/useArrangeStatus';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { canReadArrangeStatus } from 'src/utils/permissions';
import { downloadSheetExcel } from 'src/utils/tripSheetExport';
import { bangkokToday, thaiDateTime } from '../TripManagementView/tripRows';
import { shiftDate } from '../TripManagementView/dayGrid';
import {
  COPIED_NOTE, HEAD, STATUSES, arrangeSheet, arrangedAtText, countText, filterFactories,
  nextRoundText, roundLabel, sortFactories, statusChip, waitingText
} from './arrangeRows';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  controls: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: theme.spacing(2),
    padding: theme.spacing(1.5),
    '& > *': { margin: theme.spacing(0.5) }
  },
  tiles: { marginTop: theme.spacing(1) },
  tile: { height: '100%', padding: theme.spacing(2) },
  number: { fontSize: 26, fontWeight: 700, lineHeight: 1.4 },
  bar: {
    height: 6, borderRadius: 3, margin: theme.spacing(0.5, 0), backgroundColor: '#E2E8F0', '& > div': { backgroundColor: '#15803D' }
  },
  sheet: { marginTop: theme.spacing(2) },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    padding: theme.spacing(1.5),
    '& > *': { margin: theme.spacing(0.5) }
  },
  select: { minWidth: 220 },
  table: {
    minWidth: 860,
    '& th': { fontWeight: 600, whiteSpace: 'nowrap' },
    '& td': { padding: theme.spacing(1, 2) }
  },
  factory: { fontWeight: 600, whiteSpace: 'nowrap' },
  // the same width as the arrow, so the names line up
  noArrow: { display: 'inline-block', width: 30 },
  clickable: { cursor: 'pointer' },
  round: { backgroundColor: '#F8FAFC', '& td:first-child': { paddingLeft: theme.spacing(8) } },
  chip: {
    display: 'inline-block', padding: '2px 10px', borderRadius: 6, fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap'
  },
  center: { padding: theme.spacing(4), textAlign: 'center' },
  note: { padding: theme.spacing(1.5, 2) }
}));

/**
 * "สถานะจัดรถ" (OPERATION CONTROL, 2026-12-29): which factories have their vehicles arranged for
 * a day, read from the booking system (docs/arrange-status-api.md in the Backend). Read only.
 */
function ArrangeStatusView({ module }) {
  const classes = useStyles();
  const { user, profileReady } = useNavigationProfile();
  const canRead = profileReady && canReadArrangeStatus(user);
  const today = bangkokToday();
  const tomorrow = shiftDate(today, 1);
  const [date, setDate] = useSessionState('arrange-status.date', today);
  const [search, setSearch] = useSessionState('arrange-status.search', '');
  const [status, setStatus] = useSessionState('arrange-status.status', '');
  const [open, setOpen] = useState([]); // factories whose rounds are shown
  const [foldOpen, setFoldOpen] = useState(false);
  const [exportError, setExportError] = useState('');
  const {
    data, loading, error, reload
  } = useArrangeStatus(canRead, date);

  const summary = data ? data.summary : null;
  const tiles = STATUSES.filter(({ id, count }) => (
    id !== 'arranged' && (id !== 'unknown' || (summary && summary[count] > 0))
  ));
  const rows = data ? sortFactories(filterFactories(data.factories, { search, status })) : [];
  const listed = rows.filter((row) => row.status !== 'not_started');
  const folded = rows.filter((row) => row.status === 'not_started');
  // someone who looks for these factories should not have to unfold them too
  const showFolded = foldOpen || status === 'not_started' || search.trim() !== '';

  const toggle = (factory) => setOpen((current) => (
    current.includes(factory) ? current.filter((id) => id !== factory) : current.concat(factory)
  ));
  const exportExcel = async () => {
    setExportError('');
    try {
      await downloadSheetExcel(arrangeSheet(data, rows));
    } catch (err) {
      setExportError('ส่งออก Excel ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    }
  };

  const dayButton = (label, value) => (
    <Button
      variant={date === value ? 'contained' : 'outlined'}
      color="primary"
      aria-pressed={date === value}
      onClick={() => setDate(value)}
    >
      {label}
    </Button>
  );
  const cells = (row, copied) => {
    const chip = statusChip(row);
    return (
      <>
        <TableCell><span className={classes.chip} style={chip.tone}>{chip.text}</span></TableCell>
        <TableCell align="right">{countText(row.vans)}</TableCell>
        <TableCell align="right">{waitingText(row)}</TableCell>
        <TableCell>{nextRoundText(row.nextWaitingRound)}</TableCell>
        <TableCell>{arrangedAtText(row.lastArrangedAt, copied)}</TableCell>
      </>
    );
  };
  const factoryRows = (row) => {
    const expandable = row.rounds.length > 0;
    const expanded = expandable && open.includes(row.factory);
    return (
      <React.Fragment key={row.factory}>
        <TableRow
          hover
          className={expandable ? classes.clickable : undefined}
          onClick={expandable ? () => toggle(row.factory) : undefined}
        >
          <TableCell className={classes.factory}>
            {expandable ? (
              // the click reaches the row, which toggles
              <IconButton size="small" aria-expanded={expanded} aria-label={`รายรอบของ ${row.name}`}>
                {expanded ? <ExpandMoreIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
              </IconButton>
            ) : <span className={classes.noArrow} />}
            {row.name}
          </TableCell>
          {cells(row, row.timesCopied)}
        </TableRow>
        {expanded && row.rounds.map((round) => (
          <TableRow key={`${round.time}|${round.direction}`} className={classes.round}>
            <TableCell>
              {roundLabel(round)}
              {round.passed && (
                <Typography component="span" variant="body2" color="textSecondary"> · ออกแล้ว</Typography>
              )}
            </TableCell>
            {cells(round, row.timesCopied)}
          </TableRow>
        ))}
      </React.Fragment>
    );
  };

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={module.title}
          description={`ดูว่าโรงงานไหนจัดรถครบแล้วหรือยังค้างจัด${data && data.asOf ? ` · ข้อมูล ณ ${thaiDateTime(data.asOf)} น.` : ''}`}
          action={canRead && (
            <HeaderActions
              onReload={reload}
              loading={loading}
              onExcel={exportExcel}
              exportDisabled={rows.length === 0}
            />
          )}
        />
        {canRead && (
          <Card className={classes.controls}>
            {dayButton('วันนี้', today)}
            {dayButton('พรุ่งนี้', tomorrow)}
            <DateField
              label="วันที่"
              variant="outlined"
              size="small"
              value={date}
              onChange={(event) => { if (event.target.value) setDate(event.target.value); }}
              InputLabelProps={{ shrink: true }}
            />
          </Card>
        )}

        {profileReady && !canRead && (
          <Box mt={2}>
            <Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์ใช้งานเมนูนี้</Alert>
          </Box>
        )}
        {(error || exportError) && <Box mt={2}><Alert severity="error">{error || exportError}</Alert></Box>}
        {canRead && !data && loading && <Box mt={4} textAlign="center"><CircularProgress aria-label="กำลังโหลด" /></Box>}

        {canRead && data && data.factories.length === 0 && (
          <Box mt={2}>
            <Alert severity="info">
              ยังไม่มีโรงงานที่คุณรับผิดชอบในระบบจองรถ
              {' '}
              ถ้าควรมี ให้แจ้งผู้ดูแลกำหนดที่เมนูจัดการสิทธิ์พนักงาน
            </Alert>
          </Box>
        )}
        {canRead && data && data.factories.length > 0 && (
          <>
            <Grid container spacing={2} className={classes.tiles}>
              <Grid item xs={12} sm={6} md={4} lg>
                <Card className={classes.tile}>
                  <Typography variant="body2" color="textSecondary">จัดครบ / โรงงานทั้งหมด</Typography>
                  <Typography className={classes.number}>{`${summary.arranged} / ${summary.factories} โรง`}</Typography>
                  <LinearProgress
                    className={classes.bar}
                    variant="determinate"
                    aria-label="จัดครบ"
                    value={summary.factories ? (100 * summary.arranged) / summary.factories : 0}
                  />
                  <Typography variant="body2" color="textSecondary">
                    {`${date === today ? 'วันนี้' : ''}ต้องจัด ${summary.mustArrange} โรง`}
                  </Typography>
                </Card>
              </Grid>
              {tiles.map(({
                id, tile, count, tone
              }) => (
                <Grid item xs={6} sm={3} md={4} lg key={id}>
                  <Card className={classes.tile}>
                    <Typography variant="body2" color="textSecondary">{tile}</Typography>
                    <Typography className={classes.number} style={{ color: tone.color }}>
                      {summary[count]}
                    </Typography>
                    <Typography variant="body2" style={{ color: tone.color }}>โรงงาน</Typography>
                  </Card>
                </Grid>
              ))}
            </Grid>

            <Card className={classes.sheet}>
              <div className={classes.filters}>
                <TextField
                  variant="outlined"
                  size="small"
                  placeholder="ค้นหาโรงงาน..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  InputProps={{
                    inputProps: { 'aria-label': 'ค้นหาโรงงาน' },
                    startAdornment: (
                      <InputAdornment position="start"><SearchIcon fontSize="small" color="action" /></InputAdornment>
                    )
                  }}
                />
                <TextField
                  select
                  id="arrange-status-filter"
                  label="สถานะ"
                  variant="outlined"
                  size="small"
                  className={classes.select}
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  SelectProps={{ displayEmpty: true }}
                  InputLabelProps={{ shrink: true }}
                >
                  <MenuItem value="">ทั้งหมด</MenuItem>
                  {STATUSES.map(({ id, label }) => (
                    <MenuItem key={id} value={id}>{label}</MenuItem>
                  ))}
                </TextField>
              </div>
              <TableContainer>
                <Table size="small" className={classes.table}>
                  <TableHead>
                    <TableRow>
                      {HEAD.map((text, index) => (
                        <TableCell key={text} align={index === 2 || index === 3 ? 'right' : 'left'}>{text}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {listed.map(factoryRows)}
                    {folded.length > 0 && (
                      <TableRow className={classes.round}>
                        <TableCell colSpan={HEAD.length} style={{ paddingLeft: 16 }}>
                          <Button
                            size="small"
                            aria-expanded={showFolded}
                            startIcon={showFolded ? <ExpandMoreIcon /> : <ChevronRightIcon />}
                            onClick={() => setFoldOpen(!foldOpen)}
                          >
                            {`ยังไม่มีข้อมูลในระบบจองรถ ${folded.length} โรง${showFolded ? '' : ' (กดเพื่อดูรายชื่อ)'}`}
                          </Button>
                        </TableCell>
                      </TableRow>
                    )}
                    {showFolded && folded.map(factoryRows)}
                  </TableBody>
                </Table>
              </TableContainer>
              {rows.length === 0 && (
                <Typography className={classes.center} color="textSecondary">ไม่พบโรงงานที่ค้นหา</Typography>
              )}
              {rows.some((row) => row.timesCopied) && (
                <Typography className={classes.note} variant="body2" color="textSecondary">{COPIED_NOTE}</Typography>
              )}
            </Card>
          </>
        )}
      </Container>
    </Page>
  );
}

ArrangeStatusView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default ArrangeStatusView;
