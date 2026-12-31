import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CardContent, Container, Grid, MenuItem, Table, TableBody, TableCell, TableHead,
  TablePagination, TableRow, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import Page from 'src/components/Page';
import useDriverPermissionFreshness from 'src/auth/useDriverPermissionFreshness';
import useSessionState from 'src/hooks/useSessionState';
import { describeSaveError, useActionFeedback } from 'src/components/ActionFeedback';
import { fetchArchive, restoreArchived } from 'src/services/archiveService';
import { fetchVehicleCustomers } from 'src/services/vehicleService';
import { canReadArchive, canReadResignReason, canRestoreArchive } from 'src/utils/permissions';
import { formatDateToAD } from 'src/utils/dateConverter';

const DRIVER_POSITIONS = ['Driver', 'Driver Subcontract', 'Driver Addon', 'Driver Standy'];
const isDriver = (row) => DRIVER_POSITIONS.includes(String(row.POSIT || '').trim());
const fullName = (row) => [row.TITLE_NAME, row.FNAME, row.LNAME].map((part) => String(part || '').trim())
  .filter(Boolean).join(' ') || '-';
const plate = (row) => [row.VH_REGIS_PLATE, row.VH_REGIS_PROVINCE].filter(Boolean).join(' ') || '-';

const CONFIG = {
  employees: {
    title: 'พนักงานที่ลาออก',
    eyebrow: 'HR & GA / RESIGNED EMPLOYEES',
    searchLabel: 'ค้นหาจากรหัส ชื่อ หรือตำแหน่ง',
    key: (row) => row.CODE,
    label: (row) => `${fullName(row)} (${row.EMPLOYEE_CODE || '-'})`,
    text: (row) => [row.EMPLOYEE_CODE, fullName(row), row.POSIT, row.DEPT, row.M_CUSTOMER, row.REASON].join(' '),
    restoredMessage: 'กู้คืนพนักงานกลับเข้ารายการแล้ว'
  },
  vehicles: {
    title: 'ยานพาหนะที่ลบแล้ว',
    eyebrow: 'HR & GA / DELETED VEHICLES',
    searchLabel: 'ค้นหาจากเบอร์รถ ทะเบียน คนขับ หรือบริษัท',
    key: (row) => String(row.ID),
    label: (row) => `${row.VH_CODE || '-'} ทะเบียน ${plate(row)}`,
    text: (row) => [row.VH_CODE, plate(row), row.VH_TYPE, row.DRIVER_CODE, row.DRIVER_NAME, row.M_CUSTOMER].join(' '),
    restoredMessage: 'กู้คืนรถกลับเข้ารายการแล้ว'
  }
};

const RESTORE_ERRORS = {
  404: 'ไม่พบข้อมูลนี้ในประวัติแล้ว อาจถูกกู้คืนโดยผู้ใช้อื่น',
  409: 'กู้คืนไม่ได้: มีข้อมูลนี้ (หรือรหัส ทะเบียน RFID เดียวกัน) อยู่ในรายการปัจจุบันแล้ว',
  503: 'ฐานข้อมูลยังไม่เปิดสิทธิ์การกู้คืน หรือไม่พร้อมใช้งาน กรุณาแจ้งผู้ดูแลระบบ'
};

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    minHeight: '100%',
    paddingTop: theme.spacing(3),
    paddingBottom: theme.spacing(3)
  },
  eyebrow: { letterSpacing: 2, fontWeight: 600 },
  tableHead: { '& th': { color: theme.palette.primary.main, fontWeight: 700 } }
}));

export default function ArchiveView({ kind }) {
  const classes = useStyles();
  const config = CONFIG[kind];
  const { user, profileReady, refreshPermissions } = useDriverPermissionFreshness();
  const { confirm, notify } = useActionFeedback();
  const allowed = profileReady && canReadArchive(user);
  const mayRestore = allowed && canRestoreArchive(user);
  const showReason = kind === 'employees' && allowed && canReadResignReason(user);
  const [rows, setRows] = useState([]);
  // M_CUSTOMER code -> short name; on failure the column falls back to the code.
  const [customerNames, setCustomerNames] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restoring, setRestoring] = useState('');
  const [filters, setFilters] = useSessionState(`newerp.archive.${kind}`, { query: '', type: 'ALL' });
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useSessionState('newerp.archive.rowsPerPage', 25);

  /** quiet = by itself: the table stays on screen */
  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    setError('');
    try {
      const [archived, customers] = await Promise.all([
        fetchArchive(kind),
        fetchVehicleCustomers().catch(() => [])
      ]);
      setCustomerNames(Object.fromEntries(customers
        .map((item) => [item.CODE, item.SHORT_NAME || item.CODE])));
      setRows(archived);
    } catch (loadError) {
      setError(describeSaveError(loadError, { 404: 'ไม่พบบริการข้อมูลประวัติ' }));
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);
  useAutoRefresh(() => load({ quiet: true }), allowed && !loading && !restoring);

  const customerOf = useCallback((row) => (row.M_CUSTOMER
    ? customerNames[row.M_CUSTOMER] || row.M_CUSTOMER : '-'), [customerNames]);
  const filtered = useMemo(() => {
    const query = filters.query.trim().toLowerCase();
    return rows.filter((row) => (!query
      || `${config.text(row)} ${customerOf(row)}`.toLowerCase().includes(query))
      && (kind !== 'employees' || filters.type === 'ALL' || (filters.type === 'DRIVER') === isDriver(row)));
  }, [rows, filters, config, kind, customerOf]);
  const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / rowsPerPage) - 1));
  const visible = filtered.slice(currentPage * rowsPerPage, (currentPage + 1) * rowsPerPage);

  const restore = async (row) => {
    if (restoring) return;
    if (!(await confirm({
      title: 'ยืนยันการกู้คืน',
      message: `กู้คืน ${config.label(row)} กลับเข้ารายการปัจจุบันใช่ไหม`,
      confirmLabel: 'กู้คืน'
    }))) return;
    setRestoring(config.key(row));
    try {
      const profile = await refreshPermissions();
      if (!profile || !canRestoreArchive(profile)) throw new Error('บัญชีนี้ไม่มีสิทธิ์กู้คืนข้อมูล');
      await restoreArchived(kind, kind === 'vehicles' ? row.ID : row.CODE, profile.csrfToken);
      setRows((list) => list.filter((item) => config.key(item) !== config.key(row)));
      notify({ success: true, title: 'กู้คืนสำเร็จ', message: config.restoredMessage });
    } catch (restoreError) {
      notify({ success: false, title: 'กู้คืนไม่สำเร็จ', message: describeSaveError(restoreError, RESTORE_ERRORS) });
    } finally {
      setRestoring('');
    }
  };

  const setFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(0);
  };

  const columns = kind === 'employees'
    ? ['รหัส / ชื่อ', 'ประเภท', 'ตำแหน่ง / แผนก', 'บริษัทที่วิ่งงาน', 'วันที่ลาออก',
      ...(showReason ? ['เหตุผล'] : [])]
    : ['เบอร์รถ', 'ทะเบียน', 'ประเภทรถ', 'คนขับ', 'บริษัทที่วิ่งงาน', 'วันที่ลบ'];
  const cells = (row) => (kind === 'employees' ? [
    <>
      <Typography variant="body2">{fullName(row)}</Typography>
      <Typography variant="caption" color="textSecondary">{row.EMPLOYEE_CODE || '-'}</Typography>
    </>,
    isDriver(row) ? 'พนักงานขับรถ' : 'พนักงานบริษัท',
    [row.POSIT, row.DEPT].filter(Boolean).join(' / ') || '-',
    customerOf(row),
    formatDateToAD(row.DDATE || row.RESIGN, { preserveTime: Boolean(row.DDATE) }),
    ...(showReason ? [row.REASON || '-'] : [])
  ] : [
    row.VH_CODE || '-',
    plate(row),
    row.VH_TYPE || '-',
    [row.DRIVER_CODE, row.DRIVER_NAME].filter(Boolean).join(' ') || '-',
    customerOf(row),
    formatDateToAD(row.DDATE, { preserveTime: true })
  ]);

  let body;
  if (!profileReady) body = <Typography color="textSecondary">กำลังตรวจสอบสิทธิ์…</Typography>;
  else if (!allowed) body = <Alert severity="error">บัญชีนี้ไม่มีสิทธิ์ดูข้อมูลประวัติ</Alert>;
  else if (error) {
    const retry = <Button color="inherit" size="small" onClick={load}>ลองใหม่</Button>;
    body = <Alert severity="error" action={retry}>{error}</Alert>;
  } else if (loading) body = <Typography color="textSecondary">กำลังโหลดข้อมูล…</Typography>;
  else {
    body = (
      <Card>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item xs={12} md={kind === 'employees' ? 9 : 12}>
              <TextField
                fullWidth
                size="small"
                variant="outlined"
                label={config.searchLabel}
                value={filters.query}
                onChange={(event) => setFilter('query', event.target.value)}
              />
            </Grid>
            {kind === 'employees' && (
              <Grid item xs={12} md={3}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  variant="outlined"
                  label="ประเภทพนักงาน"
                  value={filters.type}
                  onChange={(event) => setFilter('type', event.target.value)}
                >
                  <MenuItem value="ALL">ทั้งหมด</MenuItem>
                  <MenuItem value="DRIVER">พนักงานขับรถ</MenuItem>
                  <MenuItem value="EMPLOYEE">พนักงานบริษัท</MenuItem>
                </TextField>
              </Grid>
            )}
          </Grid>
          <Box mt={2} overflow="auto">
            <Table size="small">
              <TableHead className={classes.tableHead}>
                <TableRow>
                  {columns.map((column) => <TableCell key={column}>{column}</TableCell>)}
                  {mayRestore && <TableCell align="right">จัดการ</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={columns.length + 1} align="center">
                      {rows.length ? 'ไม่พบข้อมูลที่ตรงกับการค้นหา' : 'ยังไม่มีข้อมูลในประวัติ'}
                    </TableCell>
                  </TableRow>
                )}
                {visible.map((row) => (
                  <TableRow key={config.key(row)} hover>
                    {cells(row).map((cell, index) => (
                      <TableCell key={columns[index]}>{cell}</TableCell>
                    ))}
                    {mayRestore && (
                      <TableCell align="right">
                        <Button
                          size="small"
                          variant="outlined"
                          color="primary"
                          disabled={Boolean(restoring)}
                          onClick={() => restore(row)}
                        >
                          {restoring === config.key(row) ? 'กำลังกู้คืน…' : 'กู้คืน'}
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <TablePagination
            component="div"
            count={filtered.length}
            page={currentPage}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[25, 50, 100]}
            labelRowsPerPage="แสดงแถว:"
            onChangePage={(event, next) => setPage(next)}
            onChangeRowsPerPage={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(0);
            }}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Page className={classes.root} title={config.title}>
      <Container maxWidth={false}>
        <Box mb={3}>
          <Typography variant="overline" color="primary" className={classes.eyebrow}>
            {config.eyebrow}
          </Typography>
          <Typography variant="h3">{config.title}</Typography>
        </Box>
        {body}
      </Container>
    </Page>
  );
}

ArchiveView.propTypes = { kind: PropTypes.oneOf(['employees', 'vehicles']).isRequired };
