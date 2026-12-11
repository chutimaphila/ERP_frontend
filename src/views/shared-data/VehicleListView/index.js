import React, { useEffect, useRef, useState } from 'react';
import {
  Box, Container, Snackbar, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import { useNavigationPreview } from 'src/context/NavigationPreviewContext';
import { hasPermission } from 'src/utils/permissions';
import {
  VEHICLE_EXPORT_COLUMNS, exportVehicles, fetchVehicleFilters, fetchVehicles
} from 'src/services/vehicleService';
import VehicleHeader from './Header';
import VehicleResults from './Results';
import VehicleExportDialog from './ExportDialog';

const VEHICLE_EXPORT_PERMISSION = 'vehicle.export';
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
    ? candidate
    : 'vehicle_information.csv';
}

function downloadCsv(response) {
  const blob = response && response.data;
  if (!(blob instanceof Blob) || blob.size === 0) {
    throw new Error('Vehicle Export API returned an empty file.');
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFilename(response.headers && response.headers['content-disposition']);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function VehicleListView() {
  const classes = useStyles();
  const { actualUser, profileReady } = useNavigationPreview();
  const canExport = profileReady && hasPermission(
    actualUser && actualUser.permissions,
    VEHICLE_EXPORT_PERMISSION
  );
  const [vehicles, setVehicles] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [filterOptions, setFilterOptions] = useState({ customer: [], gps: [] });
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [total, setTotal] = useState(0);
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

  useEffect(() => {
    let active = true;
    fetchVehicleFilters()
      .then((options) => {
        if (active) setFilterOptions({ customer: options.customer, gps: options.gps });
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
    fetchVehicles({
      keyword: debouncedKeyword,
      customer: filters.customer,
      gps: filters.gps,
      page: page + 1,
      limit: rowsPerPage
    }).then((result) => {
      if (!active) return;
      hasLoadedVehicles.current = true;
      setVehicles(result.vehicles);
      setTotal(result.pagination.total);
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
  }, [debouncedKeyword, filters.customer, filters.gps, page, rowsPerPage, reloadKey]);

  const refresh = () => {
    showRefreshSuccess.current = true;
    setReloadKey((value) => value + 1);
  };

  const changeFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(0);
    setSelectedIds([]);
  };

  const changeKeyword = (value) => {
    setKeyword(value);
    setPage(0);
    setSelectedIds([]);
  };

  const clearFilters = () => {
    setKeyword('');
    setDebouncedKeyword('');
    setFilters(INITIAL_FILTERS);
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
      const response = await exportVehicles({
        scope,
        ids: scope === 'SELECTED' ? selectedIds : [],
        columns: columns.filter((column) => VEHICLE_EXPORT_COLUMNS.includes(column)),
        filters: { keyword: debouncedKeyword, ...filters },
        csrfToken: actualUser.csrfToken
      });
      downloadCsv(response);
      setExportOpen(false);
      setNotice('ส่งออกรายการยานพาหนะแล้ว');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Page className={classes.root} title="ทะเบียนข้อมูลยานพาหนะ">
      <Container maxWidth={false}>
        <VehicleHeader
          onRefresh={refresh}
          onOpenExport={() => setExportOpen(true)}
          isRefreshing={loading || refreshing}
          canExport={canExport}
        />
        {error && <Box className={classes.alert}><Alert severity="error">{error}</Alert></Box>}
        {filterError && <Box className={classes.alert}><Alert severity="warning">{filterError}</Alert></Box>}
        <Box mt={3}>
          <VehicleResults
            vehicles={vehicles}
            selectedIds={selectedIds}
            onToggleOne={toggleVehicle}
            onToggleCurrentPage={toggleCurrentPage}
            page={page}
            rowsPerPage={rowsPerPage}
            total={total}
            onPageChange={(event, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(0);
            }}
            filters={filters}
            keyword={keyword}
            customers={filterOptions.customer}
            gpsOptions={filterOptions.gps}
            selectedCount={selectedIds.length}
            onKeywordChange={changeKeyword}
            onFilterChange={changeFilter}
            onClearFilters={clearFilters}
            isLoading={loading}
            actualUser={actualUser}
            profileReady={profileReady}
          />
        </Box>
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
