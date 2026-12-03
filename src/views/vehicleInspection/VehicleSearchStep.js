import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  ButtonBase,
  Card,
  CardContent,
  CircularProgress,
  Grid,
  TextField,
  Typography,
  makeStyles
} from '@material-ui/core';
import ChevronRightIcon from '@material-ui/icons/ChevronRight';
import SearchIcon from '@material-ui/icons/Search';
import { Alert } from '@material-ui/lab';
import { searchVehicles } from 'src/services/vehicleInspectionService';

const SEARCH_LIMIT = 20;
const DEBOUNCE_MS = 300;

const useStyles = makeStyles((theme) => ({
  card: { marginTop: theme.spacing(2), minWidth: 0 },
  actions: { display: 'flex', justifyContent: 'flex-end', marginTop: theme.spacing(1) },
  row: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    minHeight: 64,
    padding: theme.spacing(1.5),
    textAlign: 'left',
    borderBottom: `1px solid ${theme.palette.divider}`,
    '&:last-child': { borderBottom: 0 },
    '&:hover': { backgroundColor: theme.palette.action.hover }
  },
  rowText: { flex: 1, minWidth: 0, overflowWrap: 'anywhere' },
  primary: { fontWeight: theme.typography.fontWeightMedium, overflowWrap: 'anywhere' },
  secondary: { color: theme.palette.text.secondary, overflowWrap: 'anywhere' },
  status: {
    display: 'flex', alignItems: 'center', gap: theme.spacing(1), minWidth: 0
  },
  alert: { marginTop: theme.spacing(2), '& .MuiAlert-message': { minWidth: 0, overflowWrap: 'anywhere' } },
  button: { minHeight: 44 },
  limitNote: { marginTop: theme.spacing(0.5) }
}));

function getSearchErrorMessage(error) {
  if (error && error.code === 'AUTHENTICATION_REQUIRED') return 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่';
  if (error && error.code === 'ACCESS_FORBIDDEN') return 'บัญชีนี้ไม่มีสิทธิ์ vehicle.read';
  if (error && error.code === 'INVALID_REGISTRATION') return 'กรุณาตรวจสอบคำค้นหา (ไม่เกิน 50 ตัวอักษร)';
  if (error && error.code === 'INVALID_RESPONSE') return 'ระบบส่งผลค้นหาในรูปแบบที่ไม่ถูกต้อง';
  return 'ไม่สามารถค้นหายานพาหนะได้ กรุณาลองอีกครั้ง';
}

function VehicleSearchStep({ onSelectVehicle, selectionLoadingId, selectionError }) {
  const classes = useStyles();
  const [keyword, setKeyword] = useState('');
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [searchState, setSearchState] = useState('initial');
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const requestSequence = useRef(0);
  const activeKeyword = useRef('');
  const timer = useRef(null);

  const runSearch = async (value, page, sequence, append = false) => {
    try {
      if (page === 1) setSearchState('loading');
      else setLoadingMore(true);
      const result = await searchVehicles(value, { page, limit: SEARCH_LIMIT });
      if (requestSequence.current !== sequence) return;
      setRows((currentRows) => (append ? currentRows.concat(result.data) : result.data));
      setPagination(result.pagination);
      setSearchState(result.data.length ? 'success' : 'empty');
      setErrorMessage('');
    } catch (error) {
      if (requestSequence.current !== sequence) return;
      if (page === 1) setRows([]);
      setPagination(null);
      setSearchState('error');
      setErrorMessage(getSearchErrorMessage(error));
    } finally {
      if (requestSequence.current === sequence) setLoadingMore(false);
    }
  };

  const submitSearch = (value = keyword) => {
    const normalized = value.trim();
    window.clearTimeout(timer.current);
    requestSequence.current += 1;
    const sequence = requestSequence.current;
    activeKeyword.current = normalized;
    setErrorMessage('');
    setRows([]);
    setPagination(null);
    if (!normalized) {
      setSearchState('initial');
      return;
    }
    if (Array.from(normalized).length > 50) {
      setSearchState('error');
      setErrorMessage('คำค้นหาต้องมีความยาวไม่เกิน 50 ตัวอักษร');
      return;
    }
    runSearch(normalized, 1, sequence);
  };

  useEffect(() => {
    const normalized = keyword.trim();
    window.clearTimeout(timer.current);
    requestSequence.current += 1;
    setRows([]);
    setPagination(null);
    setLoadingMore(false);
    setErrorMessage('');
    if (!normalized) {
      setSearchState('initial');
      return undefined;
    }
    if (Array.from(normalized).length > 50) {
      setSearchState('error');
      setErrorMessage('คำค้นหาต้องมีความยาวไม่เกิน 50 ตัวอักษร');
      return undefined;
    }
    setSearchState('initial');
    timer.current = window.setTimeout(() => submitSearch(normalized), DEBOUNCE_MS);
    return () => window.clearTimeout(timer.current);
    // Schedule the current input only when its keyword changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword]);

  useEffect(() => () => {
    window.clearTimeout(timer.current);
    requestSequence.current += 1;
  }, []);

  const loadMore = () => {
    if (!pagination || pagination.page >= pagination.totalPages || loadingMore) return;
    runSearch(activeKeyword.current, pagination.page + 1, requestSequence.current, true);
  };

  return (
    <Box>
      <Typography variant="h5" gutterBottom>เลือกยานพาหนะ</Typography>
      <Typography variant="body2" color="textSecondary">
        ค้นหาบางส่วนของทะเบียนรถ แล้วเลือกรายการเพื่อโหลดข้อมูลยานพาหนะ
      </Typography>
      <form onSubmit={(event) => { event.preventDefault(); submitSearch(); }}>
        <Grid container spacing={1} alignItems="flex-start">
          <Grid item xs={12} sm>
            <TextField
              fullWidth
              label="ค้นหาทะเบียนรถ"
              variant="outlined"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              inputProps={{ maxLength: 60, 'aria-label': 'ค้นหาทะเบียนรถ' }}
              helperText="ค้นหาแบบบางส่วนได้ ไม่เกิน 50 ตัวอักษร"
            />
          </Grid>
          <Grid item xs={12} sm="auto">
            <Button className={classes.button} fullWidth type="submit" variant="contained" color="primary" startIcon={<SearchIcon />}>
              ค้นหา
            </Button>
          </Grid>
        </Grid>
      </form>

      {searchState === 'loading' && (
        <Card className={classes.card}>
          <CardContent className={classes.status} role="status">
            <CircularProgress size={20} />
            {' '}
            <Typography>กำลังค้นหาทะเบียนรถ...</Typography>
          </CardContent>
        </Card>
      )}
      {searchState === 'empty' && <Alert className={classes.alert} severity="info">ไม่พบทะเบียนรถที่ตรงกับคำค้นหา</Alert>}
      {searchState === 'error' && <Alert className={classes.alert} severity="error">{errorMessage}</Alert>}
      {selectionError && <Alert className={classes.alert} severity="error">{selectionError}</Alert>}

      {rows.length > 0 && (
        <Card className={classes.card}>
          {rows.map((vehicle) => (
            <ButtonBase
              className={classes.row}
              key={vehicle.vehicleId}
              onClick={() => onSelectVehicle(vehicle)}
              disabled={Boolean(selectionLoadingId)}
              aria-label={`เลือกทะเบียน ${vehicle.registrationPlate}`}
            >
              <Box className={classes.rowText}>
                <Typography className={classes.primary}>{vehicle.registrationPlate}</Typography>
                <Typography className={classes.secondary} variant="body2">
                  {[vehicle.vehicleType, vehicle.customerShortName].filter(Boolean).join(' · ') || 'ข้อมูลประกอบไม่ระบุ'}
                </Typography>
              </Box>
              {selectionLoadingId === vehicle.vehicleId
                ? <CircularProgress size={20} aria-label="กำลังโหลดรายละเอียด" />
                : <ChevronRightIcon color="action" />}
            </ButtonBase>
          ))}
          {pagination && pagination.page < pagination.totalPages && (
            <Box className={classes.actions} p={1.5}>
              <Button className={classes.button} onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? 'กำลังโหลด...' : 'โหลดเพิ่มเติม'}
              </Button>
            </Box>
          )}
          {pagination && (
            <Typography className={classes.limitNote} variant="caption" color="textSecondary" align="right" display="block">
              แสดง
              {' '}
              {rows.length}
              {' '}
              จาก
              {' '}
              {pagination.total}
              {' '}
              รายการ
            </Typography>
          )}
        </Card>
      )}
    </Box>
  );
}

VehicleSearchStep.propTypes = {
  onSelectVehicle: PropTypes.func.isRequired,
  selectionLoadingId: PropTypes.string,
  selectionError: PropTypes.string
};
VehicleSearchStep.defaultProps = { selectionLoadingId: '', selectionError: '' };

export default VehicleSearchStep;
