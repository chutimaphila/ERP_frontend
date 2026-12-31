import React, {
  useCallback, useEffect, useRef, useState
} from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box, Button, Card, CircularProgress, Grid, LinearProgress, MenuItem, TextField,
  Typography, makeStyles
} from '@material-ui/core';
import { Alert, ToggleButton, ToggleButtonGroup } from '@material-ui/lab';
import TuneOutlinedIcon from '@material-ui/icons/TuneOutlined';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { getPaymentDashboard, paymentRequestErrorMessage } from 'src/services/paymentRequestService';
import { canSetPaymentBudgets, canUsePaymentDashboard } from 'src/utils/permissions';
import { LIST_PATH, money } from 'src/views/paymentRequest/paymentRequestUtils';
import BudgetDialog from './BudgetDialog';
import BudgetMeter from './BudgetMeter';
import Change from './Change';
import DepartmentTable from './DepartmentTable';
import { Legend, MonthChart, TypeBars } from './SpendingCharts';
import { MONTHS, dashboardView } from './paymentDashboardUtils';

const useStyles = makeStyles((theme) => ({
  intro: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: theme.spacing(1),
    '& > *': { marginTop: theme.spacing(1) },
    '& > button': { marginLeft: 'auto' }
  },
  filters: { marginTop: theme.spacing(1) },
  toggle: {
    display: 'flex',
    backgroundColor: theme.palette.background.paper,
    '& button': {
      flex: '1 1 0', height: 40, textTransform: 'none', fontWeight: 600, whiteSpace: 'nowrap', color: theme.palette.text.primary
    },
    '& button.Mui-selected, & button.Mui-selected:hover': {
      color: theme.palette.primary.contrastText, backgroundColor: theme.palette.primary.main
    }
  },
  field: { backgroundColor: theme.palette.background.paper },
  card: { height: '100%', padding: theme.spacing(2.5) },
  amount: { fontSize: 26, fontWeight: 700, lineHeight: 1.4 },
  tableCard: { marginTop: theme.spacing(2) },
  tableHead: { padding: theme.spacing(2.5, 2.5, 2) }
}));

/** The "การเบิกเงิน" tab: payment request spending against budgets and earlier periods. */
function PaymentDashboard() {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const allowed = profileReady && canUsePaymentDashboard(user);
  const [year, setYear] = useSessionState('payment-dashboard.year', () => new Date().getFullYear());
  const [month, setMonth] = useSessionState('payment-dashboard.month', () => new Date().getMonth() + 1);
  const [mode, setMode] = useSessionState('payment-dashboard.mode', 'month');
  const [department, setDepartment] = useSessionState('payment-dashboard.department', '');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');

  const latestLoad = useRef(0);
  const load = useCallback(async () => {
    if (!allowed) return;
    latestLoad.current += 1;
    const mine = latestLoad.current;
    // an answer for the year picked before must not replace the newer one
    const isLatest = () => isMountedRef.current && mine === latestLoad.current;
    setLoading(true);
    setError('');
    try {
      const next = await getPaymentDashboard(year);
      if (isLatest()) setData(next);
    } catch (err) {
      if (isLatest()) setError(paymentRequestErrorMessage(err));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [allowed, isMountedRef, year]);

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(load, !loading);

  const thisYear = data ? Number(data.today.slice(0, 4)) : year;
  const thisMonth = data ? Number(data.today.slice(5, 7)) : 12;
  const firstYear = data ? Math.min(data.firstYear, year) : year;
  const years = [];
  for (let value = thisYear; value >= firstYear; value -= 1) years.push(value);
  // data.year lags behind the chosen year while the next one loads
  const view = data ? dashboardView(data, { month, mode, department }) : null;

  const select = (id, label, value, onChange, options) => (
    <TextField
      select
      fullWidth
      variant="outlined"
      size="small"
      id={`payment-dashboard-${id}`}
      className={classes.field}
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      SelectProps={{ displayEmpty: true }}
      InputLabelProps={{ shrink: true }}
    >
      {options.map(([option, text]) => <MenuItem key={option} value={option}>{text}</MenuItem>)}
    </TextField>
  );
  // both are kept: a month alone would land in the next year after New Year
  const handleMonth = (next) => {
    setYear(year);
    setMonth(next);
  };
  const handleYear = (next) => {
    setYear(next);
    if (next === thisYear && month > thisMonth) setMonth(thisMonth);
  };
  const periodCard = (title, period) => (
    <Card className={classes.card}>
      <Typography variant="h5" color="textSecondary">{title}</Typography>
      <Typography className={classes.amount} color="textPrimary">{`${money(period.now)} บาท`}</Typography>
      <Typography variant="body2" color="textSecondary" gutterBottom>
        <Change text={period.change} />
        {` · ${period.beforeLabel} ${money(period.before)} บาท`}
      </Typography>
      <BudgetMeter use={period.use} />
      {period.use && period.missing > 0 && (
        <Typography variant="body2" color="textSecondary">
          {`ไม่รวม ${period.missing} แผนกที่ยังไม่ได้ตั้งงบ`}
        </Typography>
      )}
    </Card>
  );

  return (
    <>
      {data && (
        <div className={classes.intro}>
          <Typography variant="body2" color="textSecondary">
            นับยอดที่บัญชีจ่ายจริงจากใบเบิกเงินที่เสร็จสิ้นแล้ว ตามวันที่กดเสร็จสิ้น
          </Typography>
          {canSetPaymentBudgets(user) && (
            <Button color="primary" variant="contained" startIcon={<TuneOutlinedIcon />} onClick={() => setEditing(true)}>
              ตั้งงบประมาณ
            </Button>
          )}
        </div>
      )}
      {profileReady && !allowed && (
      <Box mt={2}><Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์ดูแดชบอร์ดการเบิกเงิน</Alert></Box>
      )}
      {error && (
      <Box mt={2}>
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>ลองใหม่</Button>}>{error}</Alert>
      </Box>
      )}
      {notice && <Box mt={2}><Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert></Box>}
      {loading && !data && <Box py={6} textAlign="center"><CircularProgress /></Box>}
      {view && (
      <>
        <Grid container spacing={2} className={classes.filters}>
          <Grid item xs={12} md={5}>
            <ToggleButtonGroup
              exclusive
              value={mode}
              className={classes.toggle}
              aria-label="ช่วงที่เปรียบเทียบ"
              onChange={(event, value) => value && setMode(value)}
            >
              <ToggleButton value="month">เทียบเดือนก่อน</ToggleButton>
              <ToggleButton value="year">เทียบปีที่แล้ว</ToggleButton>
            </ToggleButtonGroup>
          </Grid>
          <Grid item xs={6} md={2}>
            {select('month', 'เดือน', month, handleMonth, MONTHS
              .map((name, index) => [index + 1, name])
              .filter(([value]) => year < thisYear || value <= thisMonth))}
          </Grid>
          <Grid item xs={6} md={2}>
            {select('year', 'ปี', year, handleYear, years.map((value) => [value, String(value)]))}
          </Grid>
          <Grid item xs={12} md={3}>
            {select('department', 'แผนก', department, setDepartment, [['', 'ทุกแผนก']].concat(data.departments.map((name) => [name, name])))}
          </Grid>
        </Grid>
        {loading && <LinearProgress />}
        <Box mt={1}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={5}>{periodCard(`เดือน${MONTHS[month - 1]} ${data.year}`, view.month)}</Grid>
            <Grid item xs={12} sm={6} md={5}>{periodCard(`ปี ${data.year} ถึงเดือน${MONTHS[month - 1]}`, view.year)}</Grid>
            <Grid item xs={12} md={2}>
              <Card className={classes.card}>
                <Typography variant="h5" color="textSecondary">รออนุมัติ</Typography>
                <Typography className={classes.amount} color="textPrimary">{`${view.waiting.count} ใบ`}</Typography>
                <Typography variant="body2" color="textSecondary">{`รวม ${money(view.waiting.total)} บาท`}</Typography>
                <Button color="primary" size="small" component={RouterLink} to={LIST_PATH}>เปิดใบเบิกเงิน</Button>
              </Card>
            </Grid>
            <Grid item xs={12} md={7}>
              <Card className={classes.card}>
                <Typography variant="h4" gutterBottom>ยอดเบิกรายเดือน ปีนี้เทียบปีที่แล้ว</Typography>
                <Legend now={`ปี ${data.year}`} before={`ปี ${data.year - 1}`} />
                <MonthChart year={data.year} month={month} byMonth={view.byMonth} />
              </Card>
            </Grid>
            <Grid item xs={12} md={5}>
              <Card className={classes.card}>
                <Typography variant="h4" gutterBottom>ค่าใช้จ่ายเกี่ยวกับอะไรบ้าง</Typography>
                <Legend now={view.labels.now} before={view.labels.before} />
                <TypeBars types={view.types} labels={view.labels} />
              </Card>
            </Grid>
          </Grid>
        </Box>
        <Card className={classes.tableCard}>
          <div className={classes.tableHead}>
            <Typography variant="h4">แต่ละแผนกเบิกไปเท่าไหร่</Typography>
            <Typography variant="body2" color="textSecondary">กดชื่อแผนกเพื่อดูเฉพาะแผนกนั้นทั้งหน้า</Typography>
          </div>
          <DepartmentTable
            rows={view.departments}
            all={view.all}
            labels={view.labels}
            budgetLabel={mode === 'month' ? 'งบเดือนนี้' : 'งบทั้งปี'}
            selected={department}
            onSelect={setDepartment}
          />
        </Card>
      </>
      )}
      {editing && (
      <BudgetDialog
        initialYear={year}
        years={[thisYear + 1].concat(years)}
        onClose={() => setEditing(false)}
        onSaved={(savedYear) => {
          setEditing(false);
          setNotice(`บันทึกงบประมาณปี ${savedYear} แล้ว`);
          load();
        }}
      />
      )}
    </>
  );
}

export default PaymentDashboard;
