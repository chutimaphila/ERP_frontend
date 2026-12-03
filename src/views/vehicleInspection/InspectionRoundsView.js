import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import AddIcon from '@material-ui/icons/Add';
import { Alert } from '@material-ui/lab';
import { RotateCcw as ResetIcon } from 'react-feather';
import Page from 'src/components/Page';
import Label from 'src/components/Label';
import { getSoftStyleByAlertLevel } from 'src/utils/expiryDate';
import {
  createInspectionRound, createRoundTitle, filterInspectionRounds, getBuddhistYear,
  getInspectionMonth, listInspectionRounds
} from './inspectionRoundService';
import { THAI_MONTH_NAMES } from './vehicleInspectionDateUtils';

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    boxSizing: 'border-box',
    minHeight: '100%',
    minWidth: 0,
    padding: theme.spacing(3, 0),
    [theme.breakpoints.down('xs')]: { paddingTop: theme.spacing(2) }
  },
  pageHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(2),
    flexWrap: 'wrap',
    marginBottom: theme.spacing(2)
  },
  headerText: { minWidth: 0, flex: '1 1 260px' },
  breadcrumb: { color: theme.palette.primary.main, fontWeight: theme.typography.fontWeightMedium },
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    width: '100%',
    padding: theme.spacing(2),
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.spacing(1.5),
    boxShadow: theme.shadows[1]
  },
  filter: {
    minWidth: 190,
    marginLeft: theme.spacing(2),
    [theme.breakpoints.down('sm')]: {
      marginLeft: 0,
      marginTop: theme.spacing(1.5),
      width: '100%'
    }
  },
  firstFilter: { marginLeft: 0 },
  filterSpacer: { flexGrow: 1, [theme.breakpoints.down('sm')]: { display: 'none' } },
  filterSummaryGroup: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    marginLeft: theme.spacing(2),
    [theme.breakpoints.down('sm')]: { marginLeft: 'auto', marginTop: theme.spacing(1.5) }
  },
  resultCount: {
    margin: 0,
    color: theme.palette.primary.dark,
    fontSize: theme.typography.pxToRem(11),
    lineHeight: 1.4,
    textAlign: 'right'
  },
  resetButton: {
    marginLeft: theme.spacing(1.5),
    flexShrink: 0,
    [theme.breakpoints.down('sm')]: {
      marginLeft: 'auto',
      marginTop: theme.spacing(1.5)
    }
  },
  createButton: { minHeight: 48, marginLeft: 'auto', flexShrink: 0 },
  previewAlert: { margin: theme.spacing(2, 0), borderRadius: theme.spacing(1) },
  yearHeading: {
    display: 'flex', alignItems: 'center', gap: theme.spacing(2), margin: theme.spacing(2, 0, 1.5)
  },
  yearDivider: { flex: 1 },
  roundCard: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    border: `1px solid ${theme.palette.divider}`,
    borderTopWidth: 4,
    borderRadius: theme.spacing(1.5),
    boxShadow: theme.shadows[1],
    overflow: 'hidden'
  },
  openCard: { borderTopColor: theme.palette.success.main },
  closedCard: { borderTopColor: theme.palette.grey[400] },
  pendingCard: { borderTopColor: theme.palette.warning.main },
  roundContent: {
    display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0, padding: theme.spacing(2.5)
  },
  cardTop: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing(1)
  },
  roundNumber: {
    color: theme.palette.text.secondary,
    backgroundColor: theme.palette.action.hover,
    borderRadius: 6,
    padding: theme.spacing(0.5, 1)
  },
  filterActions: { minHeight: 44, flexShrink: 0 },
  roundTitle: { overflowWrap: 'anywhere', marginTop: theme.spacing(1.5) },
  roundFooter: {
    marginTop: 'auto',
    padding: theme.spacing(1.25, 1.5),
    borderRadius: theme.spacing(1),
    minHeight: 44
  },
  action: { minHeight: 44 },
  remarks: { overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' },
  roundNumberGroup: { display: 'flex', flexDirection: 'row', justifyContent: 'space-between' },
  roundNumberOption: {
    margin: 0, minWidth: 48, minHeight: 44, justifyContent: 'center'
  },
  dialogLabel: { marginTop: theme.spacing(1), marginBottom: theme.spacing(0.5) }
}));

function InspectionRoundsView({ onSelectRound }) {
  const classes = useStyles();
  const currentYear = getBuddhistYear();
  const [rounds, setRounds] = useState([]);
  const [yearFilter, setYearFilter] = useState(String(currentYear));
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roundFilter, setRoundFilter] = useState('ALL');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [roundNumber, setRoundNumber] = useState('1');
  const [month, setMonth] = useState(String(getInspectionMonth()));
  const [creationYear, setCreationYear] = useState(String(currentYear));
  const [remarks, setRemarks] = useState('');
  const [formError, setFormError] = useState('');

  const refreshRounds = async () => setRounds(await listInspectionRounds());
  useEffect(() => {
    let active = true;
    listInspectionRounds().then((items) => { if (active) setRounds(items); });
    return () => { active = false; };
  }, []);

  const years = useMemo(() => Array.from(new Set([
    currentYear + 1,
    currentYear,
    currentYear - 1,
    currentYear - 2,
    ...rounds.map((round) => round.year)
  ])).sort((first, second) => second - first), [currentYear, rounds]);
  const visibleRounds = useMemo(() => filterInspectionRounds(rounds, {
    year: yearFilter === 'ALL' ? null : Number(yearFilter),
    status: statusFilter,
    roundNumber: roundFilter === 'ALL' ? null : Number(roundFilter)
  }), [rounds, yearFilter, statusFilter, roundFilter]);
  const yearGroups = useMemo(() => {
    const groups = visibleRounds.reduce((result, round) => ({
      ...result,
      [round.year]: [...(result[round.year] || []), round]
    }), {});
    return Object.keys(groups)
      .map((year) => ({ year: Number(year), rounds: groups[year] }))
      .sort((first, second) => second.year - first.year);
  }, [visibleRounds]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setFormError('');
    try {
      await createInspectionRound({
        year: Number(creationYear), roundNumber: Number(roundNumber), month: Number(month), remarks
      });
      await refreshRounds();
      setYearFilter(creationYear);
      setDialogOpen(false);
      setRemarks('');
    } catch (error) {
      setFormError(error.code === 'DUPLICATE_ROUND'
        ? 'มีรอบตรวจหมายเลขนี้ในปีที่เลือกแล้ว กรุณาเลือกหมายเลขรอบหรือปีอื่น'
        : 'กรุณาตรวจสอบหมายเลขรอบ เดือน และปี พ.ศ.');
    }
  };

  const openCreateDialog = () => {
    const selectedYear = yearFilter === 'ALL' ? String(currentYear) : yearFilter;
    const availableRound = [1, 2, 3, 4].find((number) => !rounds.some((round) => (
      round.year === Number(selectedYear) && round.roundNumber === number
    )));
    setRoundNumber(String(availableRound || 1));
    setCreationYear(selectedYear);
    setMonth(String(getInspectionMonth()));
    setRemarks('');
    setFormError('');
    setDialogOpen(true);
  };

  const hasActiveFilters = yearFilter !== 'ALL' || statusFilter !== 'ALL' || roundFilter !== 'ALL';

  const resetFilters = () => {
    setYearFilter('ALL');
    setStatusFilter('ALL');
    setRoundFilter('ALL');
  };

  return (
    <Page className={classes.root} title="รอบการตรวจ">
      <Box px={{ xs: 2, sm: 3 }}>
        <Box className={classes.pageHeader}>
          <Box className={classes.headerText}>
            <Typography className={classes.breadcrumb} variant="caption" display="block">
              MAINTENANCE&nbsp; / &nbsp;ตรวจเช็คยานพาหนะ
            </Typography>
            <Typography variant="h3" color="textPrimary">รอบการตรวจ</Typography>
            <Typography color="textSecondary" variant="body2">
              จัดการรอบการตรวจเช็คสภาพรถและมาตรฐานความปลอดภัยประจำเดือน
            </Typography>
          </Box>
          <Button
            className={classes.createButton}
            color="primary"
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openCreateDialog}
          >
            สร้างรอบการตรวจ
          </Button>
        </Box>
        <Box className={classes.toolbar} mb={2}>
          <TextField
            select
            label="ปี พ.ศ."
            variant="outlined"
            size="small"
            className={`${classes.filter} ${classes.firstFilter}`}
            value={yearFilter}
            onChange={(event) => setYearFilter(event.target.value)}
            inputProps={{ 'aria-label': 'กรองตามปี พ.ศ.' }}
          >
            <MenuItem value="ALL">ทุกปี</MenuItem>
            {years.map((year) => <MenuItem value={String(year)} key={year}>{year}</MenuItem>)}
          </TextField>
          <TextField
            select
            label="รอบการตรวจ"
            variant="outlined"
            size="small"
            className={classes.filter}
            value={roundFilter}
            onChange={(event) => setRoundFilter(event.target.value)}
            inputProps={{ 'aria-label': 'กรองตามหมายเลขรอบการตรวจ' }}
          >
            <MenuItem value="ALL">ทุกรอบ</MenuItem>
            {[1, 2, 3, 4].map((number) => (
              <MenuItem value={String(number)} key={number}>
                รอบที่
                {' '}
                {number}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="สถานะ"
            variant="outlined"
            size="small"
            className={classes.filter}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            inputProps={{ 'aria-label': 'กรองตามสถานะรอบตรวจ' }}
          >
            <MenuItem value="ALL">ทุกสถานะ</MenuItem>
            <MenuItem value="open">กำลังตรวจเช็ค</MenuItem>
            <MenuItem value="closed">ปิด</MenuItem>
            <MenuItem value="pending_correction">รอการแก้ไข</MenuItem>
          </TextField>
          <Box className={classes.filterSpacer} />
          <Box className={classes.filterSummaryGroup}>
            <Typography className={classes.resultCount} variant="caption">
              แสดง
              {' '}
              {visibleRounds.length}
              {' '}
              / ทั้งหมด
              {' '}
              {rounds.length}
              {' '}
              รอบ
            </Typography>
            <Button
              className={classes.resetButton}
              color="default"
              size="small"
              variant="outlined"
              startIcon={<ResetIcon size={15} />}
              onClick={resetFilters}
              disabled={!hasActiveFilters}
            >
              ล้างตัวกรอง
            </Button>
          </Box>
        </Box>

        <Alert className={classes.previewAlert} severity="warning">
          <strong>Development preview:</strong>
          {' '}
          รายการรอบตรวจเป็นข้อมูลจำลองในหน่วยความจำ ไม่ได้บันทึกลงฐานข้อมูล
        </Alert>
        {yearGroups.length === 0 ? (
          <Card><CardContent><Typography color="textSecondary">ไม่พบรอบการตรวจตามตัวกรองที่เลือก</Typography></CardContent></Card>
        ) : yearGroups.map((group) => (
          <Box key={group.year}>
            <Box className={classes.yearHeading}>
              <Typography variant="h5">
                ปี
                {group.year}
              </Typography>
              <Divider className={classes.yearDivider} />
            </Box>
            <Grid container spacing={2}>
              {group.rounds.map((round) => {
                const statusPresentation = {
                  open: {
                    label: 'กำลังตรวจเช็ค', card: classes.openCard, color: 'success', alertLevel: 'VALID'
                  },
                  closed: {
                    label: 'ปิดรอบการตรวจแล้ว', card: classes.closedCard, color: 'secondary', alertLevel: 'NEUTRAL'
                  },
                  pending_correction: {
                    label: 'รอการแก้ไข', card: classes.pendingCard, color: 'warning', alertLevel: '1_WEEK'
                  }
                }[round.status] || {
                  label: 'ไม่ระบุสถานะ', card: classes.closedCard, color: 'secondary', alertLevel: 'NEUTRAL'
                };
                return (
                  <Grid item xs={12} sm={6} lg={4} key={round.id}>
                    <Card className={`${classes.roundCard} ${statusPresentation.card}`}>
                      <CardContent className={classes.roundContent}>
                        <Box className={classes.cardTop}>
                          <Typography className={classes.roundNumber} variant="caption">
                            รอบที่
                            {' '}
                            {round.roundNumber}
                          </Typography>
                          <Label
                            color={statusPresentation.color}
                            style={getSoftStyleByAlertLevel(statusPresentation.alertLevel)}
                          >
                            {statusPresentation.label}
                          </Label>
                        </Box>
                        <Typography className={classes.roundTitle} variant="h5" gutterBottom>
                          {round.title}
                        </Typography>
                        {round.remarks && (
                          <Typography className={classes.remarks} variant="body2" color="textSecondary">
                            {round.remarks}
                          </Typography>
                        )}
                        <Button
                          className={`${classes.roundFooter} ${classes.filterActions}`}
                          color="primary"
                          variant="contained"
                          fullWidth
                          onClick={() => onSelectRound(round)}
                          aria-label={`เข้าสู่รอบการตรวจ ${round.title}`}
                        >
                          เข้าสู่รอบการตรวจ&nbsp; →
                        </Button>
                      </CardContent>
                    </Card>
                  </Grid>
                );
              })}
            </Grid>
          </Box>
        ))}
      </Box>
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm">
        <form onSubmit={handleCreate}>
          <DialogTitle>สร้างรอบการตรวจ</DialogTitle>
          <DialogContent>
            <Typography className={classes.dialogLabel} variant="body2">หมายเลขรอบตรวจ *</Typography>
            <FormControl component="fieldset" fullWidth>
              <RadioGroup row className={classes.roundNumberGroup} value={roundNumber} onChange={(event) => setRoundNumber(event.target.value)} aria-label="หมายเลขรอบตรวจ">
                {[1, 2, 3, 4].map((number) => (
                  <FormControlLabel className={classes.roundNumberOption} key={number} value={String(number)} control={<Radio color="primary" />} label={String(number)} />
                ))}
              </RadioGroup>
            </FormControl>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField select fullWidth margin="normal" label="เดือน" value={month} onChange={(event) => setMonth(event.target.value)}>
                  {THAI_MONTH_NAMES.map((name, index) => (
                    <MenuItem key={name} value={String(index + 1)}>{name}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField select fullWidth margin="normal" label="ปี พ.ศ." value={creationYear} onChange={(event) => setCreationYear(event.target.value)}>
                  {years.map((year) => <MenuItem value={String(year)} key={year}>{year}</MenuItem>)}
                </TextField>
              </Grid>
            </Grid>
            <TextField
              fullWidth
              margin="normal"
              label="ชื่อรอบตรวจ"
              value={createRoundTitle(Number(creationYear), Number(roundNumber), Number(month))}
              InputProps={{ readOnly: true }}
            />
            <TextField fullWidth multiline rows={2} margin="normal" label="หมายเหตุ (ไม่บังคับ)" value={remarks} onChange={(event) => setRemarks(event.target.value)} />
            {formError && <Typography color="error" role="alert">{formError}</Typography>}
          </DialogContent>
          <DialogActions>
            <Button className={classes.action} onClick={() => setDialogOpen(false)}>ยกเลิก</Button>
            <Button className={classes.action} type="submit" color="primary" variant="contained" disabled={!creationYear || !month || !roundNumber}>สร้างรอบการตรวจ</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Page>
  );
}

InspectionRoundsView.propTypes = { onSelectRound: PropTypes.func.isRequired };

export default InspectionRoundsView;
