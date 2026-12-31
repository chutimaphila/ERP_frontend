import React, {
  useCallback, useEffect, useMemo, useRef, useState
} from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, Card, Checkbox, CircularProgress, Container, IconButton,
  Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow,
  Tooltip, Typography, makeStyles,
  useMediaQuery, useTheme
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import useSessionState from 'src/hooks/useSessionState';
import { useActionFeedback } from 'src/components/ActionFeedback';
import Label from 'src/components/Label';
import Page from 'src/components/Page';
import RecordActionMenu, {
  CursorTooltip, isInteractiveClick, menuPosition, TooltipText
} from 'src/components/RecordActionMenu';
import useCsrfToken from 'src/hooks/useCsrfToken';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  deletePayee, listPayees, payeeErrorMessage, savePayee, uploadPayeeDocument
} from 'src/services/paymentRequestService';
import {
  canReadPayeeDocuments, canReadPayees, canWritePayeeDocuments, canWritePayees
} from 'src/utils/permissions';
import Header from 'src/views/shared-data/DriverListView/Header';
import { PrimarySecondary, RegistrationPlate } from 'src/views/shared-data/VehicleListView/Results';
import { dateTimeText } from 'src/views/paymentRequest/paymentRequestUtils';
import FilterBar from './FilterBar';
import PayeeExportDialog from './PayeeExportDialog';
import {
  companyText, PayeeDeleteDialog, PayeeFormDialog, PayeeHistoryDialog
} from './PayeeDialogs';
import { DOCUMENT_COLUMNS, KINDS } from './payeeDocuments';
import { DEFAULT_FILTERS, matchesFilters, sortForReview } from './payeeFilters';
import useDocumentTab from './useDocumentTab';

const FORM = 'form';
const DELETE = 'delete';
const HISTORY = 'history';

const updatedText = ({ updatedAt }) => (updatedAt ? dateTimeText(updatedAt) : '-');

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    paddingTop: theme.spacing(3),
    paddingBottom: theme.spacing(3),
    backgroundColor: theme.palette.background.dark
  },
  card: { marginTop: theme.spacing(3), overflow: 'hidden', borderRadius: 16 },
  table: { minWidth: 1130 },
  headerLine: { display: 'block', whiteSpace: 'nowrap' },
  header: {
    backgroundColor: '#F2F8FA',
    '& th': { color: theme.palette.primary.main, fontWeight: 700 }
  },
  clickable: { cursor: 'pointer' },
  changed: { backgroundColor: '#FFF3C4' },
  warning: {
    marginTop: theme.spacing(0.5),
    '& > button': { margin: theme.spacing(0.5, 1, 0, 0), backgroundColor: '#fff' }
  },
  mobileList: {
    padding: theme.spacing(1.5), '& > * + *': { marginTop: theme.spacing(1.5) }
  },
  mobileRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: theme.spacing(1, 1.5),
    '&:nth-of-type(even)': { backgroundColor: theme.palette.action.hover }
  },
  mobileLabel: { flex: '0 0 40%', paddingRight: theme.spacing(1), color: theme.palette.text.secondary },
  mobileValue: { textAlign: 'right', overflowWrap: 'anywhere' },
  empty: { padding: theme.spacing(5, 2), textAlign: 'center' }
}));

/** "ข้อมูลผู้รับเงิน": the account paid for each vehicle. Vehicles are read only here. */
function PayeeView({ module }) {
  const classes = useStyles();
  const compact = useMediaQuery(useTheme().breakpoints.down('sm'));
  const isMountedRef = useIsMountedRef();
  const { confirm, notify } = useActionFeedback();
  const { user, profileReady } = useNavigationProfile();
  const csrfToken = useCsrfToken();
  const { openDocument } = useDocumentTab();
  const uploadedRef = useRef(new WeakSet());
  const allowed = profileReady && canReadPayees(user);
  const canWrite = allowed && canWritePayees(user) && csrfToken !== null;
  const canOpenDocuments = allowed && canReadPayeeDocuments(user);
  const canAttach = canOpenDocuments && canWritePayeeDocuments(user) && csrfToken !== null;

  const [vehicles, setVehicles] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filters, setFilters] = useSessionState('payees.filters', DEFAULT_FILTERS);
  const [selectedIds, setSelectedIds] = useState([]);
  const [descending, setDescending] = useSessionState('payees.descending', false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useSessionState('payees.pageSize', 25);
  const [menu, setMenu] = useState(null); // { vehicle, position }
  const [dialog, setDialog] = useState(null); // { kind, vehicle }
  const [exporting, setExporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');

  const load = useCallback(async () => {
    if (!allowed) return;
    setError('');
    setLoading(true);
    try {
      const rows = await listPayees();
      if (isMountedRef.current) setVehicles(rows);
    } catch (err) {
      if (isMountedRef.current) setError(payeeErrorMessage(err));
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [allowed, isMountedRef]);

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(load, !loading && !busy);

  const shown = useMemo(() => sortForReview(
    (vehicles || []).filter((vehicle) => matchesFilters(vehicle, filters)), descending
  ), [descending, filters, vehicles]);
  // saving can empty the last page of a filtered list
  const shownPage = Math.min(page, Math.max(0, Math.ceil(shown.length / pageSize) - 1));
  const rows = shown.slice(shownPage * pageSize, (shownPage + 1) * pageSize);

  // Like the vehicle list: picks stay while filters change, and the header box covers this page.
  const selected = useMemo(() => sortForReview(
    (vehicles || []).filter(({ vehicleId }) => selectedIds.includes(vehicleId)), descending
  ), [descending, selectedIds, vehicles]);
  const pageIds = rows.map(({ vehicleId }) => vehicleId);
  const pickedOnPage = pageIds.filter((id) => selectedIds.includes(id)).length;
  const toggle = (ids, checked) => setSelectedIds((current) => (
    current.filter((id) => !ids.includes(id)).concat(checked ? ids : [])
  ));

  const open = (kind, vehicle) => {
    setDialogError('');
    setDialog({ kind, vehicle });
  };
  const close = () => setDialog(null);
  const run = async (work, message) => {
    setBusy(true);
    setDialogError('');
    try {
      await work();
      notify({ success: true, message });
      if (!isMountedRef.current) return;
      close();
      load();
    } catch (err) {
      if (!isMountedRef.current) return;
      // confirming from the row has no dialog to show the reason in
      if (dialog) setDialogError(payeeErrorMessage(err));
      else notify({ success: false, message: payeeErrorMessage(err) });
    } finally {
      if (isMountedRef.current) setBusy(false);
    }
  };
  const saveSeen = (vehicle, body) => savePayee({
    ...body,
    vehicleId: vehicle.vehicleId,
    seen: {
      ownerName: vehicle.ownerName,
      updatedAt: vehicle.account ? vehicle.account.updatedAt : null
    }
  }, csrfToken);
  // Files first: a retry after a failed save sends only what is still missing.
  const saveWithFiles = async (vehicle, body, files) => {
    const waiting = Object.keys(files).filter((kind) => !uploadedRef.current.has(files[kind]));
    try {
      for (let index = 0; index < waiting.length; index += 1) {
        const kind = waiting[index];
        // eslint-disable-next-line no-await-in-loop
        await uploadPayeeDocument({
          vehicleId: vehicle.vehicleId, kind, file: files[kind]
        }, csrfToken);
        uploadedRef.current.add(files[kind]);
      }
      if (canWrite) await saveSeen(vehicle, body);
    } catch (err) {
      if (waiting.length) load(); // some files may be in already
      throw err;
    }
  };
  const save = async (body, files) => {
    const stored = dialog.vehicle.documentKinds || [];
    const attached = Object.keys(files)
      .map((kind) => `${KINDS[kind]}${stored.includes(kind) ? ' (แทนไฟล์เดิม)' : ''}`).join(' และ');
    if (!canWrite) {
      if (await confirm({ title: 'ยืนยันการแนบเอกสาร', message: `แนบ${attached} ใช่ไหม` })) {
        await run(() => saveWithFiles(dialog.vehicle, body, files), 'แนบเอกสารแล้ว');
      }
      return;
    }
    const adding = !dialog.vehicle.account;
    if (await confirm({
      title: adding ? 'ยืนยันการเพิ่มข้อมูล' : 'ยืนยันการแก้ไขข้อมูล',
      message: `บันทึกบัญชี ${body.bankName} ${body.accountNumber} ชื่อ ${body.accountName}${attached ? ` พร้อมแนบ${attached}` : ''} ใช่ไหม`
    })) {
      await run(() => saveWithFiles(dialog.vehicle, body, files), 'บันทึกข้อมูลผู้รับเงินแล้ว');
    }
  };
  // Saving the same account again ties it to the new owner, which clears the yellow row.
  const keepAccount = async (vehicle) => {
    const {
      bankName, accountName, accountNumber, branchCode, savedOwnerName
    } = vehicle.account;
    if (await confirm({
      title: 'ยืนยันใช้บัญชีเดิม',
      message: `เจ้าของรถเปลี่ยนจาก ${savedOwnerName || '-'} เป็น ${vehicle.ownerName || '-'} ใช้บัญชี ${bankName} ${accountNumber} ชื่อ ${accountName} ต่อใช่ไหม`
    })) {
      await run(() => saveSeen(vehicle, {
        bankName, accountName, accountNumber, branchCode
      }), 'ยืนยันใช้บัญชีเดิมแล้ว');
    }
  };

  const openMenu = (event, vehicle) => {
    if (!isInteractiveClick(event)) setMenu({ vehicle, position: menuPosition(event) });
  };
  // The row menu also opens from the keyboard, just under the row.
  const rowProps = (vehicle) => ({
    className: `${classes.clickable} ${vehicle.account && vehicle.account.ownerChanged ? classes.changed : ''}`,
    tabIndex: 0,
    onClick: (event) => openMenu(event, vehicle),
    onKeyDown: (event) => {
      if (event.key !== 'Enter' || isInteractiveClick(event)) return;
      const { bottom, left } = event.currentTarget.getBoundingClientRect();
      setMenu({ vehicle, position: { top: bottom, left: left + 16 } });
    }
  });
  // Who may attach but not change accounts (AdminIT) gets the same form with the account locked.
  const editLabel = ({ account }) => {
    if (!canWrite) return 'แนบเอกสาร';
    return account ? 'แก้ไข' : 'เพิ่มบัญชี';
  };
  const rowHint = ({ account }) => {
    const look = 'คลิกเพื่อดูประวัติ';
    if (!canWrite) return `${look}${canAttach ? '/แนบเอกสาร' : ''}`;
    return `${look}${account ? '/แก้ไข/ลบ' : '/เพิ่มบัญชี'}`;
  };

  const renderPlate = (vehicle) => (
    <RegistrationPlate
      vehicle={{ VH_REGIS_PLATE: vehicle.plate, VH_REGIS_PROVINCE: vehicle.province }}
    />
  );
  const renderOwner = (vehicle) => (
    <>
      <PrimarySecondary primary={vehicle.ownerName} secondary={vehicle.type} />
      {vehicle.account && vehicle.account.ownerChanged && (
        <Box className={classes.warning}>
          <Label color="warning">เจ้าของเปลี่ยน ตรวจบัญชี</Label>
          <Typography variant="caption" component="div">{`เดิม: ${vehicle.account.savedOwnerName || '-'}`}</Typography>
          {canWrite && (
            <>
              <Button size="small" variant="outlined" color="primary" disabled={busy} onClick={() => keepAccount(vehicle)}>
                ใช้บัญชีเดิม
              </Button>
              <Button size="small" variant="outlined" color="primary" disabled={busy} onClick={() => open(FORM, vehicle)}>
                แก้ไขบัญชี
              </Button>
            </>
          )}
        </Box>
      )}
    </>
  );
  const renderPageCheckbox = () => (
    <Checkbox
      color="primary"
      checked={rows.length > 0 && pickedOnPage === rows.length}
      indeterminate={pickedOnPage > 0 && pickedOnPage < rows.length}
      onChange={(event) => toggle(pageIds, event.target.checked)}
      inputProps={{ 'aria-label': 'เลือกรถทั้งหมดในหน้านี้' }}
    />
  );
  const renderCheckbox = (vehicle) => (
    <Checkbox
      color="primary"
      checked={selectedIds.includes(vehicle.vehicleId)}
      onChange={(event) => toggle([vehicle.vehicleId], event.target.checked)}
      inputProps={{ 'aria-label': `เลือกรถ ${vehicle.plate || vehicle.code || vehicle.vehicleId}` }}
    />
  );
  // Like the driver list: opens in a new tab, and greyed out when there is no file.
  const renderDocument = (vehicle, { kind, title, Icon }) => {
    const saved = (vehicle.documentKinds || []).includes(kind);
    const hint = saved ? `ดู${title}` : `ไม่มี${title}ในระบบ`;
    return (
      <Tooltip title={<TooltipText>{hint}</TooltipText>}>
        <span data-row-control>
          <IconButton
            size="small"
            color="primary"
            aria-label={`${hint} ${vehicle.plate || vehicle.code || vehicle.vehicleId}`}
            disabled={!saved}
            onClick={() => openDocument(vehicle.vehicleId, kind)}
          >
            <Icon />
          </IconButton>
        </span>
      </Tooltip>
    );
  };
  const renderNoAccount = (vehicle) => (canWrite ? (
    <Button size="small" variant="outlined" color="primary" onClick={() => open(FORM, vehicle)}>เพิ่มบัญชี</Button>
  ) : <Typography variant="body2" color="textSecondary">ยังไม่มีข้อมูล</Typography>);

  const renderTable = () => (
    <TableContainer>
      <Table className={classes.table}>
        <TableHead>
          <TableRow className={classes.header}>
            <TableCell padding="checkbox">{renderPageCheckbox()}</TableCell>
            <TableCell>
              เบอร์รถ /
              <br />
              บริษัทที่วิ่งงาน
            </TableCell>
            <TableCell>ทะเบียนรถ</TableCell>
            <TableCell>GPS</TableCell>
            <TableCell>เจ้าของ / ประเภทรถ</TableCell>
            <TableCell>ธนาคาร</TableCell>
            <TableCell>ชื่อบัญชี</TableCell>
            <TableCell>เลขบัญชี</TableCell>
            <TableCell>รหัสสาขา</TableCell>
            {canOpenDocuments && DOCUMENT_COLUMNS.map(({ kind, label }) => (
              <TableCell align="center" key={kind}>
                <span className={classes.headerLine}>เอกสาร</span>
                <span className={classes.headerLine}>{label}</span>
              </TableCell>
            ))}
            <TableCell>อัปเดตล่าสุด</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((vehicle) => (
            <CursorTooltip title={rowHint(vehicle)} key={vehicle.vehicleId}>
              <TableRow hover {...rowProps(vehicle)}>
                <TableCell padding="checkbox">{renderCheckbox(vehicle)}</TableCell>
                <TableCell>
                  <PrimarySecondary primary={vehicle.code} secondary={companyText(vehicle)} />
                </TableCell>
                <TableCell>{renderPlate(vehicle)}</TableCell>
                <TableCell>{vehicle.gps || '-'}</TableCell>
                <TableCell>{renderOwner(vehicle)}</TableCell>
                {vehicle.account ? (
                  <>
                    <TableCell>{vehicle.account.bankName}</TableCell>
                    <TableCell>{vehicle.account.accountName}</TableCell>
                    <TableCell>{vehicle.account.accountNumber}</TableCell>
                    <TableCell>{vehicle.account.branchCode || '-'}</TableCell>
                  </>
                ) : <TableCell colSpan={4}>{renderNoAccount(vehicle)}</TableCell>}
                {canOpenDocuments && DOCUMENT_COLUMNS.map((column) => (
                  <TableCell align="center" key={column.kind}>{renderDocument(vehicle, column)}</TableCell>
                ))}
                <TableCell>
                  <Typography variant="caption" color="textSecondary">{updatedText(vehicle)}</Typography>
                </TableCell>
              </TableRow>
            </CursorTooltip>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
  const renderCards = () => (
    <Box className={classes.mobileList}>
      <Box display="flex" alignItems="center" justifyContent="flex-end" px={1}>
        <Typography variant="caption" color="textSecondary">เลือกหน้านี้</Typography>
        {renderPageCheckbox()}
      </Box>
      {rows.map((vehicle) => (
        <Card key={vehicle.vehicleId} {...rowProps(vehicle)}>
          {[
            ['เลือก', renderCheckbox(vehicle)],
            ['เบอร์รถ / บริษัทที่วิ่งงาน', <PrimarySecondary primary={vehicle.code} secondary={companyText(vehicle)} />],
            ['ทะเบียนรถ', renderPlate(vehicle)],
            ['GPS', vehicle.gps || '-'],
            ['เจ้าของ / ประเภทรถ', renderOwner(vehicle)],
            ...(vehicle.account ? [
              ['ธนาคาร', vehicle.account.bankName],
              ['ชื่อบัญชี', vehicle.account.accountName],
              ['เลขบัญชี', vehicle.account.accountNumber],
              ['รหัสสาขา', vehicle.account.branchCode || '-']
            ] : [['บัญชีธนาคาร', renderNoAccount(vehicle)]]),
            ...(canOpenDocuments ? DOCUMENT_COLUMNS.map((column) => [
              column.title, renderDocument(vehicle, column)
            ]) : []),
            ['อัปเดตล่าสุด', updatedText(vehicle)]
          ].map(([label, value]) => (
            <Box className={classes.mobileRow} key={label}>
              <Typography className={classes.mobileLabel} variant="caption">{label}</Typography>
              <Typography className={classes.mobileValue} variant="body2" component="div">{value}</Typography>
            </Box>
          ))}
        </Card>
      ))}
    </Box>
  );

  return (
    <Page className={classes.root} title={module.title}>
      <Container maxWidth={false}>
        <Header
          icon={module.icon}
          eyebrow={`${module.sectionTitle} / PAYEE INFORMATION`}
          title={`${module.title} (เจ้าของรถประจำ)`}
          description="บัญชีธนาคารที่ใช้จ่ายเงินให้เจ้าของรถแต่ละคัน รถและชื่อเจ้าของมาจากข้อมูลยานพาหนะ ถ้าไม่ถูกต้องให้แจ้งแผนก HR & GA แก้ไข"
          onRefresh={load}
          isSyncing={loading}
          showExport={Boolean(vehicles)}
          onOpenExport={() => setExporting(true)}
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
        {allowed && !vehicles && !error && <Box py={6} textAlign="center"><CircularProgress /></Box>}
        {vehicles && (
          <Card className={classes.card} elevation={0}>
            <FilterBar
              vehicles={vehicles}
              filters={filters}
              selectedCount={selected.length}
              visibleCount={rows.length}
              total={shown.length}
              descending={descending}
              onChange={(name, value) => {
                setFilters((current) => ({ ...current, [name]: value }));
                setPage(0);
              }}
              onReset={() => { setFilters(DEFAULT_FILTERS); setPage(0); }}
              onSort={() => { setDescending(!descending); setPage(0); }}
            />
            {rows.length === 0 && (
              <Typography className={classes.empty} color="textSecondary">ไม่พบรถที่ตรงกับการค้นหา</Typography>
            )}
            {rows.length > 0 && (compact ? renderCards() : renderTable())}
            <TablePagination
              component="div"
              count={shown.length}
              page={shownPage}
              rowsPerPage={pageSize}
              rowsPerPageOptions={[10, 25, 50, 100]}
              labelRowsPerPage="แสดงแถว:"
              onChangePage={(event, next) => setPage(next)}
              onChangeRowsPerPage={(event) => {
                setPageSize(Number(event.target.value));
                setPage(0);
              }}
            />
          </Card>
        )}
      </Container>
      <PayeeExportDialog
        open={exporting}
        selected={selected}
        filtered={shown}
        onClose={() => setExporting(false)}
      />
      <RecordActionMenu
        position={menu && menu.position}
        onClose={() => setMenu(null)}
        viewLabel="ดูประวัติ"
        onView={() => open(HISTORY, menu.vehicle)}
        editLabel={menu ? editLabel(menu.vehicle) : undefined}
        onEdit={canWrite || canAttach ? () => open(FORM, menu.vehicle) : undefined}
        onDelete={canWrite && menu && menu.vehicle.account
          ? () => open(DELETE, menu.vehicle) : undefined}
      />
      {dialog && dialog.kind === FORM && (
        <PayeeFormDialog
          vehicle={dialog.vehicle}
          canWrite={canWrite}
          canAttach={canAttach}
          busy={busy}
          error={dialogError}
          onClose={close}
          onSubmit={save}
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
