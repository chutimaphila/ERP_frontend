import React, {
  useCallback, useEffect, useMemo, useRef, useState
} from 'react';
import { useHistory } from 'react-router-dom';
import {
  Box, Container, Snackbar, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import { useNavigationPreview } from 'src/context/NavigationPreviewContext';
import { hasPermission } from 'src/utils/permissions';
import {
  VEHICLE_EXPORT_COLUMNS, exportVehicles, fetchVehicleCustomers, fetchVehicleDocument, fetchVehicleFilters,
  fetchVehicles, withFullCustomerNames
} from 'src/services/vehicleService';
import { evaluateExpiryDate } from 'src/utils/expiryDate';
import { countByStatus } from 'src/components/ExpiryCountBadge';
import useSessionState from 'src/hooks/useSessionState';
import {
  downloadWorkbook, parseCsv, readBlobText, workbookBlob
} from 'src/utils/xlsxExport';
import VehicleHeader from './Header';
import VehicleResults from './Results';
import VehicleExportDialog from './ExportDialog';
import VehicleDeleteDialog from '../VehicleDeleteDialog';

const VEHICLE_EXPORT_PERMISSION = 'vehicle.export';
const INITIAL_LOCAL_FILTERS = {
  vehicleType: '', actStatus: 'ALL', insuranceStatus: 'ALL', taxStatus: 'ALL', sort: 'asc'
};
// Expiry filters run in the browser so each dropdown can count its options (2026-12-22).
const EXPIRY_FIELDS = {
  actStatus: 'ACT_EXP_DATE', insuranceStatus: 'INRC_EXP_DATE', taxStatus: 'TAX_EXP_DATE'
};
const expiryCode = (row, field) => evaluateExpiryDate(row[EXPIRY_FIELDS[field]]).code;
const codeOrder = new Intl.Collator('th', { numeric: true, sensitivity: 'base' });
const INITIAL_FILTERS = { customer: 'ALL', gps: 'ALL' };

const useStyles = makeStyles((theme) => ({
  root: {
    minHeight: '100%',
    paddingTop: theme.spacing(3),
    paddingBottom: theme.spacing(3),
    backgroundColor: theme.palette.background.dark
  },
  alert: { marginTop: theme.spacing(2) }
}));

function safeFilename(disposition) {
  const match = String(disposition || '').match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
  const candidate = match && decodeURIComponent(match[1].replace(/"/g, '').trim());
  return candidate && /^[A-Za-z0-9._-]+\.csv$/i.test(candidate)
    ? candidate.replace(/\.csv$/i, '.xlsx')
    : 'vehicle_information.xlsx';
}

async function downloadXlsx(response, sortDirection, includeVehicleCode) {
  const blob = response && response.data;
  if (!(blob instanceof Blob) || blob.size === 0) {
    throw new Error('Vehicle Export API returned an empty file.');
  }
  const csv = await readBlobText(blob);
  let rows = parseCsv(csv);
  if (rows.length === 0) throw new Error('Vehicle Export API returned no columns.');
  if (sortDirection) {
    const index = rows[0].indexOf('เบอร์รถ');
    if (index < 0) throw new Error('ไม่พบคอลัมน์เบอร์รถสำหรับเรียงลำดับ');
    const [header, ...records] = rows;
    records.sort((a, b) => (sortDirection === 'asc' ? 1 : -1) * codeOrder.compare(a[index], b[index]));
    rows = [header, ...records];
    if (!includeVehicleCode) rows.forEach((row) => row.splice(index, 1));
  }
  const workbook = await workbookBlob(rows, 'ยานพาหนะ');
  downloadWorkbook(workbook, safeFilename(response.headers && response.headers['content-disposition']));
}

function documentErrorMessage(requestError) {
  const status = requestError && requestError.response && requestError.response.status;
  if (status === 401 || status === 403) return 'ไม่มีสิทธิ์ดูเอกสารยานพาหนะ';
  if (status === 404) return 'ไม่พบไฟล์เอกสารในระบบ';
  return 'เปิดเอกสารไม่สำเร็จ กรุณาลองใหม่';
}

function VehicleListView() {
  const classes = useStyles();
  const history = useHistory();
  const { actualUser, profileReady } = useNavigationPreview();
  const canExport = profileReady && hasPermission(
    actualUser && actualUser.permissions,
    VEHICLE_EXPORT_PERMISSION
  );
  const showRegistration = profileReady && ['Admin', 'AdminHR', 'AdminIT'].includes(actualUser?.role);
  const canCreate = showRegistration && actualUser.permissions?.includes('vehicle.create');
  const [records, setRecords] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleting, setDeleting] = useState(null);
  const handleDeleted = (vehicle) => {
    setDeleting(null);
    setRecords((rows) => rows.filter((row) => row.ID !== vehicle.ID));
    setSelectedIds((ids) => ids.filter((id) => id !== vehicle.ID));
  };
  // Kept for this tab so add/edit dialogs (separate routes) return to the same search and filters.
  const [filters, setFilters] = useSessionState('newerp.vehicleList.filters', INITIAL_FILTERS);
  const [filterOptions, setFilterOptions] = useState({ customer: [], gps: [], taxStatus: [] });
  const [keyword, setKeyword] = useSessionState('newerp.vehicleList.keyword', '');
  const [debouncedKeyword, setDebouncedKeyword] = useState(() => keyword.trim());
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useSessionState('newerp.vehicleList.rowsPerPage', 25);
  const [localFilters, setLocalFilters] = useSessionState(
    'newerp.vehicleList.localFilters', INITIAL_LOCAL_FILTERS
  );
  const vehicleTypes = useMemo(() => Array.from(new Set(records.map((row) => row.VH_TYPE)
    .filter(Boolean))).sort(codeOrder.compare), [records]);
  // skip: the expiry filter whose own options are being counted.
  const matchesExcept = useCallback((row, skip) => (
    (!localFilters.vehicleType || row.VH_TYPE === localFilters.vehicleType)
    && Object.keys(EXPIRY_FIELDS).every((field) => field === skip
      || (localFilters[field] || 'ALL') === 'ALL' || expiryCode(row, field) === localFilters[field])
  ), [localFilters]);
  const filtered = useMemo(() => {
    const matches = records.filter((row) => matchesExcept(row, null));
    if (localFilters.sort) {
      matches.sort((a, b) => (localFilters.sort === 'asc' ? 1 : -1)
        * codeOrder.compare(a.VH_CODE || '', b.VH_CODE || '') || a.ID - b.ID);
    }
    return matches;
  }, [records, localFilters, matchesExcept]);
  const statusCounts = useMemo(() => Object.fromEntries(Object.keys(EXPIRY_FIELDS).map((field) => [
    field,
    countByStatus(
      records.filter((row) => matchesExcept(row, field)), (row) => expiryCode(row, field)
    )
  ])), [records, matchesExcept]);
  const total = filtered.length;
  const currentPage = Math.min(page, Math.max(0, Math.ceil(total / rowsPerPage) - 1));
  const vehicles = filtered.slice(currentPage * rowsPerPage, (currentPage + 1) * rowsPerPage);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [filterError, setFilterError] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const showRefreshSuccess = useRef(false);
  const hasLoadedVehicles = useRef(false);
  const [documentLoading, setDocumentLoading] = useState('');
  const [documentError, setDocumentError] = useState('');
  const documentRequestRef = useRef(false);
  const documentUrlsRef = useRef([]);
  const mountedRef = useRef(true);

  useEffect(() => () => {
    mountedRef.current = false;
    documentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const handleOpenDocument = async (vehicle, type) => {
    if (documentRequestRef.current
      || !hasPermission(actualUser && actualUser.permissions, 'vehicle.document.read')) return;
    // Open the tab inside the click; Safari blocks window.open after an await.
    const tab = window.open('', '_blank');
    if (!tab) {
      setDocumentError('เบราว์เซอร์บล็อกการเปิดแท็บใหม่ กรุณาอนุญาตป๊อปอัปแล้วลองอีกครั้ง');
      return;
    }
    tab.opener = null;
    documentRequestRef.current = true;
    setDocumentError('');
    setDocumentLoading(`${vehicle.ID}:${type}`);
    try {
      const blob = await fetchVehicleDocument(vehicle.ID, type);
      if (!mountedRef.current || tab.closed) {
        if (!tab.closed) tab.close();
        return;
      }
      const url = URL.createObjectURL(blob);
      documentUrlsRef.current.push(url);
      tab.location.href = url;
    } catch (requestError) {
      if (!tab.closed) tab.close();
      if (mountedRef.current) setDocumentError(documentErrorMessage(requestError));
    } finally {
      documentRequestRef.current = false;
      if (mountedRef.current) setDocumentLoading('');
    }
  };

  useEffect(() => {
    let active = true;
    // The full names come from the customer master; without them the filter still works with short names.
    Promise.all([fetchVehicleFilters(), fetchVehicleCustomers().catch(() => [])])
      .then(([options, masters]) => {
        const customer = withFullCustomerNames(options.customer, masters);
        if (active) {
          setFilterOptions({
            customer,
            gps: options.gps,
            taxStatus: options.taxStatus
          });
        }
      })
      .catch((requestError) => {
        if (active) setFilterError(requestError.message || 'ไม่สามารถโหลดตัวเลือกตัวกรองได้');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedKeyword(keyword.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    let active = true;
    const isInitialLoad = !hasLoadedVehicles.current;
    setLoading(isInitialLoad);
    setRefreshing(!isInitialLoad);
    setError('');
    const loadPages = async () => {
      const query = {
        keyword: debouncedKeyword,
        customer: filters.customer,
        gps: filters.gps,
        taxStatus: 'ALL',
        limit: 1000
      };
      const first = await fetchVehicles({ ...query, page: 1 });
      const rows = [...first.vehicles];
      for (let next = 2; active && next <= first.pagination.totalPages; next += 1) {
        // Fetch sequentially so cancelled searches stop requesting pages.
        // eslint-disable-next-line no-await-in-loop
        const result = await fetchVehicles({ ...query, page: next });
        rows.push(...result.vehicles);
      }
      const uniqueIds = new Set(rows.map((row) => row.ID));
      if (active && (rows.length !== first.pagination.total || uniqueIds.size !== rows.length)) {
        throw new Error('รายการยานพาหนะเปลี่ยนระหว่างโหลด กรุณาซิงค์ข้อมูลอีกครั้ง');
      }
      return rows;
    };
    setRecords([]);
    loadPages().then((rows) => {
      if (!active) return;
      hasLoadedVehicles.current = true;
      setRecords(rows);
      if (showRefreshSuccess.current) setNotice('โหลดข้อมูลล่าสุดจาก Vehicle Read API แล้ว');
    }).catch((requestError) => {
      if (active) setError(requestError.message || 'ไม่สามารถโหลดข้อมูลยานพาหนะได้');
    }).finally(() => {
      showRefreshSuccess.current = false;
      if (active) {
        setLoading(false);
        setRefreshing(false);
      }
    });
    return () => { active = false; };
  }, [
    debouncedKeyword, filters, reloadKey
  ]);

  const refresh = () => {
    showRefreshSuccess.current = true;
    setReloadKey((value) => value + 1);
  };

  const changeFilter = (name, value) => {
    if (Object.prototype.hasOwnProperty.call(INITIAL_LOCAL_FILTERS, name)) {
      setLocalFilters((current) => ({ ...current, [name]: value }));
    } else {
      setFilters((current) => ({ ...current, [name]: value }));
      setLocalFilters((current) => ({ ...current, vehicleType: '' }));
    }
    setPage(0);
    setSelectedIds([]);
  };

  const changeKeyword = (value) => {
    setKeyword(value);
    setLocalFilters((current) => ({ ...current, vehicleType: '' }));
    setPage(0);
    setSelectedIds([]);
  };

  const clearFilters = () => {
    setKeyword('');
    setDebouncedKeyword('');
    setFilters(INITIAL_FILTERS);
    setLocalFilters(INITIAL_LOCAL_FILTERS);
    setPage(0);
    setSelectedIds([]);
  };

  const toggleVehicle = (id) => {
    if (!vehicles.some((vehicle) => vehicle.ID === id)) return;
    setSelectedIds((current) => (current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id]));
  };

  const toggleCurrentPage = (ids, checked) => {
    const loadedIds = ids.filter((id) => vehicles.some((vehicle) => vehicle.ID === id));
    setSelectedIds((current) => (checked
      ? Array.from(new Set([...current, ...loadedIds]))
      : current.filter((id) => !loadedIds.includes(id))));
  };

  const handleExport = async ({ scope, columns }) => {
    if (!canExport || !actualUser || !actualUser.csrfToken) {
      throw new Error('ไม่พบสิทธิ์ส่งออกหรือ session token ที่ตรวจสอบแล้ว');
    }
    setExporting(true);
    try {
      const useFilteredIds = scope === 'FILTERED' && (localFilters.vehicleType
        || Object.keys(EXPIRY_FIELDS).some((field) => (localFilters[field] || 'ALL') !== 'ALL'));
      const exportIds = useFilteredIds ? filtered.map((row) => row.ID) : selectedIds;
      const exportScope = useFilteredIds ? 'SELECTED' : scope;
      const response = await exportVehicles({
        scope: exportScope,
        ids: exportScope === 'SELECTED' ? exportIds : [],
        columns: VEHICLE_EXPORT_COLUMNS.filter((key) => columns.includes(key)
          || (localFilters.sort && key === 'VH_CODE')),
        filters: {
          keyword: debouncedKeyword, customer: filters.customer, gps: filters.gps, taxStatus: 'ALL'
        },
        csrfToken: actualUser.csrfToken
      });
      await downloadXlsx(response, localFilters.sort, columns.includes('VH_CODE'));
      setExportOpen(false);
      setNotice('ส่งออกรายการยานพาหนะแล้ว');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Page className={classes.root} title="ข้อมูลยานพาหนะ">
      <Container maxWidth={false}>
        <VehicleHeader
          onRefresh={refresh}
          onOpenExport={() => setExportOpen(true)}
          onCreate={() => history.push('/app/master-data/vehicles/new')}
          isRefreshing={loading || refreshing}
          canExport={canExport}
          showRegistration={showRegistration}
          canCreate={canCreate}
        />
        {error && <Box className={classes.alert}><Alert severity="error">{error}</Alert></Box>}
        {filterError && <Box className={classes.alert}><Alert severity="warning">{filterError}</Alert></Box>}
        {documentError && (
          <Box className={classes.alert}>
            <Alert severity="warning" onClose={() => setDocumentError('')}>{documentError}</Alert>
          </Box>
        )}
        <Box mt={3}>
          <VehicleResults
            vehicles={vehicles}
            selectedIds={selectedIds}
            onToggleOne={toggleVehicle}
            onToggleCurrentPage={toggleCurrentPage}
            page={currentPage}
            rowsPerPage={rowsPerPage}
            total={total}
            onPageChange={(event, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(0);
            }}
            filters={{ ...filters, ...localFilters }}
            statusCounts={statusCounts}
            vehicleTypes={vehicleTypes}
            keyword={keyword}
            customers={filterOptions.customer}
            gpsOptions={filterOptions.gps}
            taxStatusOptions={filterOptions.taxStatus}
            selectedCount={selectedIds.length}
            onKeywordChange={changeKeyword}
            onFilterChange={changeFilter}
            onClearFilters={clearFilters}
            isLoading={loading}
            actualUser={actualUser}
            profileReady={profileReady}
            onViewVehicle={(vehicle) => history.push(`/app/master-data/vehicles/${vehicle.ID}`)}
            onEditVehicle={(vehicle) => history.push(`/app/master-data/vehicles/${vehicle.ID}/edit`)}
            onDeleteVehicle={setDeleting}
            documentLoading={documentLoading}
            onOpenDocument={handleOpenDocument}
          />
        </Box>
        {deleting && (
          <VehicleDeleteDialog
            vehicle={deleting}
            csrfToken={actualUser && actualUser.csrfToken}
            onClose={() => setDeleting(null)}
            onDeleted={handleDeleted}
          />
        )}
        <VehicleExportDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          selectedCount={selectedIds.length}
          total={total}
          onExport={handleExport}
          isExporting={exporting}
        />
        <Snackbar open={Boolean(notice)} autoHideDuration={4000} onClose={() => setNotice('')}>
          <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>
        </Snackbar>
      </Container>
    </Page>
  );
}

export default VehicleListView;
