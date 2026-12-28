import React, {
  useCallback, useEffect, useMemo, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, CircularProgress, Container, MenuItem, Table, TableBody, TableCell,
  TableContainer, TableHead, TablePagination, TableRow, TextField, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import Label from 'src/components/Label';
import Page from 'src/components/Page';
import ModulePageHeader from 'src/components/shared/ModulePageHeader';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  deletePayee, listPayees, payeeErrorMessage, savePayee
} from 'src/services/paymentRequestService';
import { canReadPayees, canWritePayees } from 'src/utils/permissions';
import { dateText } from 'src/views/paymentRequest/paymentRequestUtils';
import { PayeeDeleteDialog, PayeeFormDialog, PayeeHistoryDialog } from './PayeeDialogs';

const FILTERS = {
  all: { label: 'ทั้งหมด', match: () => true },
  missing: { label: 'ยังไม่มีข้อมูล', match: ({ account }) => !account },
  changed: { label: 'เจ้าของรถเปลี่ยน', match: ({ account }) => Boolean(account && account.ownerChanged) },
  saved: { label: 'มีข้อมูลแล้ว', match: ({ account }) => Boolean(account) }
};
const FORM = 'form';
const DELETE = 'delete';
const HISTORY = 'history';

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    padding: theme.spacing(3),
    backgroundColor: theme.palette.background.dark,
    [theme.breakpoints.down('xs')]: { padding: theme.spacing(2) }
  },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    marginTop: theme.spacing(2),
    padding: theme.spacing(2, 2, 1),
    // flex gap does not render in this app; use child margins
    '& > *': { margin: theme.spacing(0, 2, 1, 0) }
  },
  search: { flex: '1 1 260px', maxWidth: 420 },
  filter: { minWidth: 210 },
  card: { marginTop: theme.spacing(2) },
  table: {
    minWidth: 980,
    '& th': { backgroundColor: '#F4F7F9', color: theme.palette.primary.main, fontWeight: 600 }
  },
  small: { display: 'block', color: theme.palette.text.secondary, fontSize: 12 },
  actions: { whiteSpace: 'nowrap', '& > * + *': { marginLeft: theme.spacing(1) } },
  empty: { padding: theme.spacing(5, 2), textAlign: 'center' }
}));

const digits = (value) => value.replace(/[\s-]/g, '');

export function matchesSearch(vehicle, search) {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  const { account } = vehicle;
  const text = [vehicle.code, vehicle.plate, vehicle.province, vehicle.ownerName]
    .concat(account ? [account.bankName, account.accountName] : []).join(' ').toLowerCase();
  return text.includes(query)
    || Boolean(account && digits(query) && digits(account.accountNumber).includes(digits(query)));
}

/** "ข้อมูลผู้รับเงิน": the account paid for each vehicle. Vehicles are read only here. */
function PayeeView({ module }) {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const allowed = profileReady && canReadPayees(user);
  const canWrite = allowed && canWritePayees(user) && csrfToken !== null;

  const [vehicles, setVehicles] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [dialog, setDialog] = useState(null); // { kind, vehicle }
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');

  const load = useCallback(async () => {
    if (!allowed) return;
    setError('');
    try {
      const rows = await listPayees();
      if (isMountedRef.current) setVehicles(rows);
    } catch (err) {
      if (isMountedRef.current) setError(payeeErrorMessage(err));
    }
  }, [allowed, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => (vehicles || []).filter((vehicle) => (
    FILTERS[filter].match(vehicle) && matchesSearch(vehicle, search)
  )), [filter, search, vehicles]);
  // saving can empty the last page of a filtered list
  const shownPage = Math.min(page, Math.max(0, Math.ceil(shown.length / pageSize) - 1));

  const open = (kind, vehicle) => {
    setDialogError('');
    setNotice('');
    setDialog({ kind, vehicle });
  };
  const run = async (work, message) => {
    setBusy(true);
    setDialogError('');
    try {
      await work();
      if (!isMountedRef.current) return;
      setDialog(null);
      setNotice(message);
      load();
    } catch (err) {
      if (isMountedRef.current) setDialogError(payeeErrorMessage(err));
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };
  const close = () => setDialog(null);

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth="xl" disableGutters>
        <ModulePageHeader
          icon={module.icon}
          sectionTitle={module.sectionTitle}
          title={`${module.title} (เจ้าของรถ)`}
          description="บัญชีธนาคารที่ใช้จ่ายเงินให้เจ้าของรถแต่ละคัน รถและชื่อเจ้าของมาจากข้อมูลยานพาหนะ ถ้าไม่ถูกต้องให้แจ้งแผนก HR & GA แก้ไข"
        />
        {profileReady && !allowed && (
          <Box mt={2}><Alert severity="warning">บัญชีนี้ไม่มีสิทธิ์ดูข้อมูลผู้รับเงิน</Alert></Box>
        )}
        {error && (
          <Box mt={2}>
            <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>ลองใหม่</Button>}>
              {error}
            </Alert>
          </Box>
        )}
        {notice && <Box mt={2}><Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert></Box>}
        {allowed && !vehicles && !error && <Box py={6} textAlign="center"><CircularProgress /></Box>}
        {vehicles && (
          <>
            <Card className={classes.filters}>
              <TextField
                className={classes.search}
                variant="outlined"
                size="small"
                id="payee-search"
                label="ค้นหา"
                placeholder="ทะเบียน เบอร์รถ เจ้าของรถ ชื่อหรือเลขบัญชี"
                InputLabelProps={{ shrink: true }}
                value={search}
                onChange={(event) => { setSearch(event.target.value); setPage(0); }}
              />
              <TextField
                select
                className={classes.filter}
                variant="outlined"
                size="small"
                id="payee-filter"
                label="ข้อมูลบัญชี"
                value={filter}
                onChange={(event) => { setFilter(event.target.value); setPage(0); }}
              >
                {Object.keys(FILTERS).map((id) => (
                  <MenuItem key={id} value={id}>
                    {`${FILTERS[id].label} (${vehicles.filter(FILTERS[id].match).length})`}
                  </MenuItem>
                ))}
              </TextField>
            </Card>
            <Card className={classes.card}>
              {shown.length === 0 ? (
                <Typography className={classes.empty} color="textSecondary">ไม่พบรถที่ตรงกับการค้นหา</Typography>
              ) : (
                <>
                  <TableContainer>
                    <Table size="small" className={classes.table}>
                      <TableHead>
                        <TableRow>
                          <TableCell>ทะเบียนรถ</TableCell>
                          <TableCell>เจ้าของรถ</TableCell>
                          <TableCell>ธนาคาร</TableCell>
                          <TableCell>ชื่อบัญชี</TableCell>
                          <TableCell>เลขที่บัญชี</TableCell>
                          <TableCell>แก้ไขล่าสุด</TableCell>
                          <TableCell />
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {shown.slice(shownPage * pageSize, (shownPage + 1) * pageSize)
                          .map((vehicle) => {
                            const { account } = vehicle;
                            return (
                              <TableRow key={vehicle.vehicleId}>
                                <TableCell>
                                  {[vehicle.plate, vehicle.province].filter(Boolean).join(' ') || '-'}
                                  <span className={classes.small}>
                                    {[vehicle.code, vehicle.type].filter(Boolean).join(' · ') || '-'}
                                  </span>
                                </TableCell>
                                <TableCell>
                                  {vehicle.ownerName || '-'}
                                  {account && account.ownerChanged && (
                                    <span className={classes.small}>
                                      <Label color="warning">เจ้าของเปลี่ยน ตรวจบัญชี</Label>
                                    </span>
                                  )}
                                </TableCell>
                                {account ? (
                                  <>
                                    <TableCell>{account.bankName}</TableCell>
                                    <TableCell>{account.accountName}</TableCell>
                                    <TableCell>{account.accountNumber}</TableCell>
                                    <TableCell>
                                      {dateText(account.updatedAt)}
                                      <span className={classes.small}>{account.updatedByName}</span>
                                    </TableCell>
                                  </>
                                ) : (
                                  <TableCell colSpan={4}>
                                    <Typography variant="body2" color="textSecondary">ยังไม่มีข้อมูล</Typography>
                                  </TableCell>
                                )}
                                <TableCell className={classes.actions} align="right">
                                  {canWrite && (
                                    <Button size="small" variant="outlined" color="primary" onClick={() => open(FORM, vehicle)}>
                                      {account ? 'แก้ไข' : 'เพิ่ม'}
                                    </Button>
                                  )}
                                  {canWrite && account && (
                                    <Button size="small" variant="outlined" color="secondary" onClick={() => open(DELETE, vehicle)}>ลบ</Button>
                                  )}
                                  <Button size="small" onClick={() => open(HISTORY, vehicle)}>ประวัติ</Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  <TablePagination
                    component="div"
                    count={shown.length}
                    page={shownPage}
                    rowsPerPage={pageSize}
                    rowsPerPageOptions={[25, 50, 100]}
                    labelRowsPerPage="แถวต่อหน้า"
                    onChangePage={(event, next) => setPage(next)}
                    onChangeRowsPerPage={(event) => {
                      setPageSize(Number(event.target.value));
                      setPage(0);
                    }}
                  />
                </>
              )}
            </Card>
          </>
        )}
      </Container>
      {dialog && dialog.kind === FORM && (
        <PayeeFormDialog
          vehicle={dialog.vehicle}
          busy={busy}
          error={dialogError}
          onClose={close}
          onSubmit={(body) => run(() => savePayee(body, csrfToken), 'บันทึกข้อมูลผู้รับเงินแล้ว')}
        />
      )}
      {dialog && dialog.kind === DELETE && (
        <PayeeDeleteDialog
          vehicle={dialog.vehicle}
          busy={busy}
          error={dialogError}
          onClose={close}
          onConfirm={() => run(() => deletePayee(dialog.vehicle.vehicleId, csrfToken), 'ลบข้อมูลผู้รับเงินแล้ว')}
        />
      )}
      {dialog && dialog.kind === HISTORY && (
        <PayeeHistoryDialog vehicle={dialog.vehicle} onClose={close} />
      )}
    </Page>
  );
}

PayeeView.propTypes = {
  module: PropTypes.shape({
    icon: PropTypes.elementType.isRequired,
    sectionTitle: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired
  }).isRequired
};

export default PayeeView;
