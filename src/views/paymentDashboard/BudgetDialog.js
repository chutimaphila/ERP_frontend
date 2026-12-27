import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, CircularProgress, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, Grid,
  MenuItem, TextField, Typography, makeStyles, useMediaQuery, useTheme
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import {
  getPaymentDashboard, paymentRequestErrorMessage, savePaymentBudgets
} from 'src/services/paymentRequestService';
import { money } from 'src/views/paymentRequest/paymentRequestUtils';
import {
  MONTHS, NO_BUDGET, beYear, budgetBody, budgetForm, isAmount, isBlank, splitYear, sumOf
} from './paymentDashboardUtils';

const useStyles = makeStyles((theme) => ({
  department: { padding: theme.spacing(1.5, 0), borderTop: '1px solid #D9E4EB' },
  head: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', margin: theme.spacing(0, -0.5), '& > *': { margin: theme.spacing(0.5) }
  },
  name: { flex: '1 1 140px', fontWeight: 600 },
  yearly: { flex: '1 1 180px', maxWidth: 260 },
  number: { '& input': { textAlign: 'right' } },
  months: { padding: theme.spacing(1.5, 0, 0.5) }
}));

/** Yearly and monthly budgets of every department, one year at a time. */
function BudgetDialog({
  initialYear, years, onClose, onSaved
}) {
  const classes = useStyles();
  const csrfToken = useCsrfToken();
  const isMountedRef = useIsMountedRef();
  const fullScreen = useMediaQuery(useTheme().breakpoints.down('xs'));
  const [year, setYear] = useState(initialYear);
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [opened, setOpened] = useState('');
  const [busy, setBusy] = useState(false);
  const yearlyAtFocus = useRef('');
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setForm(null);
    setError('');
    getPaymentDashboard(year).then((data) => {
      if (!current) return;
      setSaved(budgetForm(data));
      setForm(budgetForm(data));
    }).catch((err) => {
      if (current) setError(paymentRequestErrorMessage(err));
    });
    return () => { current = false; };
  }, [year]);

  const change = (department, next) => setForm(form.map((row) => (
    row.department === department ? { ...row, ...next } : row
  )));
  // emptying the yearly budget removes the monthly ones made from it; on leaving the field, so
  // that retyping an amount does not lose them
  const leaveYearly = ({ department, yearly }) => {
    if (isBlank(yearly) && yearly.trim() !== yearlyAtFocus.current.trim()) {
      change(department, NO_BUDGET);
    }
  };
  const changed = form ? form.filter((row, index) => (
    JSON.stringify(budgetBody(row)) !== JSON.stringify(budgetBody(saved[index]))
  )) : [];
  const valid = changed.every(({ yearly, monthly }) => [yearly, ...monthly].every(isAmount));

  const handleSave = async () => {
    setBusy(true);
    setError('');
    try {
      await savePaymentBudgets({ year, budgets: changed.map(budgetBody) }, csrfToken);
      onSaved(year);
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(paymentRequestErrorMessage(err));
      setBusy(false);
    }
  };

  const amountField = (row, label, value, set, props = {}) => (
    <TextField
      fullWidth
      variant="outlined"
      size="small"
      label={label}
      value={value}
      disabled={busy}
      error={!isAmount(value)}
      onChange={(event) => set(event.target.value)}
      className={classes.number}
      inputProps={{ inputMode: 'decimal', maxLength: 20, 'aria-label': `${label} ของ ${row.department}` }}
      {...props}
    />
  );

  return (
    <Dialog open fullWidth maxWidth="md" fullScreen={fullScreen} onClose={busy ? undefined : onClose} aria-labelledby="payment-budget-title">
      <DialogTitle id="payment-budget-title">ตั้งงบประมาณการเบิกเงิน</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="textSecondary">
          ตั้งเฉพาะรายปี เฉพาะรายเดือน หรือทั้งสองแบบก็ได้
          {' '}
          ถ้าไม่ได้ตั้งรายปี ระบบใช้ผลรวมของรายเดือน
          {' '}
          ลบงบทั้งปีหรือใส่ 0 จะล้างงบรายเดือนของแผนกนั้นด้วย
        </Typography>
        <Box my={2} maxWidth={220}>
          <TextField
            select
            fullWidth
            variant="outlined"
            size="small"
            id="payment-budget-year"
            label="ปีงบประมาณ"
            value={year}
            disabled={busy || changed.length > 0}
            helperText={changed.length > 0 ? 'บันทึกก่อนจึงจะเปลี่ยนปีได้' : ''}
            onChange={(event) => setYear(event.target.value)}
          >
            {years.map((value) => <MenuItem key={value} value={value}>{beYear(value)}</MenuItem>)}
          </TextField>
        </Box>
        {!form && !error && <Box py={4} textAlign="center"><CircularProgress /></Box>}
        {form && form.map((row) => {
          const months = sumOf(row.monthly);
          const isOpen = opened === row.department;
          const yearly = sumOf([row.yearly]);
          const tooMuch = yearly > 0 && months > yearly;
          return (
            <div className={classes.department} key={row.department}>
              <div className={classes.head}>
                <Typography className={classes.name}>{row.department}</Typography>
                <div className={classes.yearly}>
                  {amountField(row, 'งบทั้งปี (บาท)', row.yearly, (value) => change(row.department, { yearly: value }), {
                    onFocus: () => { yearlyAtFocus.current = row.yearly; },
                    onBlur: () => leaveYearly(row)
                  })}
                </div>
                <Button
                  color="primary"
                  aria-expanded={isOpen}
                  onClick={() => setOpened(isOpen ? '' : row.department)}
                >
                  {isOpen ? 'ซ่อนรายเดือน' : 'งบรายเดือน'}
                </Button>
                <Button
                  aria-label={`ล้างงบของ ${row.department}`}
                  disabled={busy || [row.yearly, ...row.monthly].every((text) => text.trim() === '')}
                  onClick={() => change(row.department, NO_BUDGET)}
                >
                  ล้างงบ
                </Button>
              </div>
              {(months > 0 || tooMuch) && (
                <Typography variant="body2" color={tooMuch ? 'error' : 'textSecondary'}>
                  {`รวมรายเดือน ${money(months)} บาท${tooMuch ? ' มากกว่างบทั้งปี' : ''}`}
                </Typography>
              )}
              <Collapse in={isOpen} unmountOnExit>
                <div className={classes.months}>
                  <Box mb={1.5}>
                    <Button
                      size="small"
                      variant="outlined"
                      color="primary"
                      disabled={busy || isBlank(row.yearly) || !isAmount(row.yearly)}
                      onClick={() => change(row.department, { monthly: splitYear(row.yearly) })}
                    >
                      หารงบทั้งปีเท่ากัน 12 เดือน
                    </Button>
                  </Box>
                  <Grid container spacing={2}>
                    {MONTHS.map((name, index) => (
                      <Grid item xs={6} sm={4} md={3} key={name}>
                        {amountField(row, name, row.monthly[index], (value) => {
                          const monthly = [...row.monthly];
                          monthly[index] = value;
                          change(row.department, { monthly });
                        })}
                      </Grid>
                    ))}
                  </Grid>
                </div>
              </Collapse>
            </div>
          );
        })}
        {error && <Box mt={2}><Alert severity="error">{error}</Alert></Box>}
        {!valid && <Box mt={2}><Alert severity="warning">งบต้องเป็นตัวเลข ทศนิยมไม่เกิน 2 ตำแหน่ง</Alert></Box>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
        <Button
          color="primary"
          variant="contained"
          disabled={busy || !valid || changed.length === 0}
          onClick={handleSave}
        >
          บันทึกงบประมาณ
        </Button>
      </DialogActions>
    </Dialog>
  );
}

BudgetDialog.propTypes = {
  initialYear: PropTypes.number.isRequired,
  years: PropTypes.arrayOf(PropTypes.number).isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired
};

export default BudgetDialog;
