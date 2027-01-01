import React, {
  useState, useEffect, useCallback, useMemo, useRef
} from 'react';
import PropTypes from 'prop-types';
import {
  Box, Container, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import useAutoRefresh from 'src/hooks/useAutoRefresh';
import DriverWriteDialog from 'src/components/DriverWriteDialog';
import { useHistory } from 'react-router-dom';
import Page from 'src/components/Page';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import useSessionState from 'src/hooks/useSessionState';
import useDriverPermissionFreshness from 'src/auth/useDriverPermissionFreshness';
import {
  canExportDriverInformation, canReadSensitiveDriverInformation
} from 'src/utils/permissions';
import { sanitizeDriverExportColumnKeys } from 'src/utils/driverExportPolicy';
import { exportDriversToExcel } from 'src/utils/exportDriverExcel';
import { evaluateIdCard, evaluateLicense } from 'src/utils/expiryDate';
import { countByStatus } from 'src/components/ExpiryCountBadge';
import ExportReportModal, {
  DRIVER_EXPORT_COLUMNS,
  DRIVER_EXPORT_PROFILE_COLUMNS
} from '../../../components/ExportReportModal';
import {
  fetchDrivers as fetchDriversApi,
  getDriverByCode,
  getDriverEmployeeDocument,
  getDriverHealthCheckDocument,
  getDriverProfileImage
} from '../../../services/driverService';
import DriverHistoryDocumentDialog from '../DriverDetailView/DriverHistoryDocumentDialog';
import Header from './Header';
import REGISTRIES from './registries';
import Results from './Results';
import {
  DRIVER_DOCUMENT_COLUMNS,
  buildCustomerOptions,
  isCompleteDriverDataset,
  matchesDriverKeyword,
  sortDriversByEmployeeCode,
  sortDriversByVehicleNumber
} from './driverRegistryUtils';

function sortDriverList(list, key, direction) {
  return key === 'employee'
    ? sortDriversByEmployeeCode(list, direction)
    : sortDriversByVehicleNumber(list, direction);
}

const useStyles = makeStyles((theme) => ({
  root: {
    backgroundColor: theme.palette.background.dark,
    minHeight: '100%',
    paddingTop: theme.spacing(3),
    paddingBottom: theme.spacing(3)
  },
  alertBox: {
    marginTop: theme.spacing(2)
  }
}));

function documentErrorMessage(error) {
  const statusCode = error.response ? error.response.status : error.status;
  if (statusCode === 401 || statusCode === 403) return 'ไม่มีสิทธิ์เข้าถึงเอกสารนี้';
  if (statusCode === 503) return 'บริการเอกสารยังไม่พร้อมใช้งาน';
  if (statusCode === 404) return 'ไม่พบหรือไม่สามารถเรียกเอกสารได้';
  return 'ไม่สามารถเชื่อมต่อบริการเอกสารได้';
}

const INITIAL_FILTERS = {
  query: '',
  factory: 'ALL',
  department: 'ALL',
  posit: 'ALL',
  licenseStatus: 'ALL',
  idCardStatus: 'ALL',
  healthDocument: 'ALL',
  criminalDocument: 'ALL'
};

// 'HAS' / 'NONE' filter on whether a document file reference exists.
const matchesDocument = (choice, reference) => choice === 'ALL'
  || (choice === 'HAS') === Boolean(String(reference || '').trim());

// Distinct non-blank values of one field, sorted, for the employee filter menus.
const distinctValues = (list, field) => Array.from(new Set(list
  .map((item) => String(item[field] || '').trim())
  .filter(Boolean))).sort((left, right) => left.localeCompare(right, 'th'));

function DriverListView({ registry: registryId, creating }) {
  const registry = REGISTRIES[registryId];
  const isEmployee = registryId === 'employee';
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();
  const {
    user, profileReady, refreshPermissions, getCurrentProfile, getProfileRevision
  } = useDriverPermissionFreshness();
  const history = useHistory();
  const showRegistration = profileReady && ['Admin', 'AdminHR', 'AdminIT'].includes(user?.role);
  const canCreate = showRegistration && user.permissions?.includes(`${registryId}.create`);
  const canExport = profileReady && canExportDriverInformation(user);
  const canReadSensitive = profileReady && canReadSensitiveDriverInformation(user);
  // Same rules as the detail page: edit needs sensitive read plus <registry>.update.
  const canEditRecord = canReadSensitive && Boolean(user.permissions?.includes(`${registryId}.update`));
  const canDeleteRecord = profileReady && Boolean(user?.permissions?.includes(`${registryId}.delete`));
  const [resigning, setResigning] = useState(null);

  const [drivers, setDrivers] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  // Kept for this tab so add/edit dialogs (separate routes) return to the same search and filters.
  const [filters, setFilters] = useSessionState(`newerp.${registryId}List.filters`, INITIAL_FILTERS);
  const [isSyncing, setIsSyncing] = useState(false);
  const [datasetComplete, setDatasetComplete] = useState(false);
  // null means the default view: employee code for driver.sensitive.read holders
  // (Admin, AdminHR, AdminIT), vehicle number for everyone else. Reset returns to it.
  const [sortChoice, setSortChoice] = useSessionState(`newerp.${registryId}List.sort`, null);
  // Company employees have no vehicles, so they always sort by employee code.
  const sortKey = sortChoice ? sortChoice.key
    : ((isEmployee || canReadSensitive) && 'employee') || 'vehicle';
  const sortDirection = sortChoice ? sortChoice.direction : 'asc';
  const handleSort = (key) => setSortChoice(sortKey === key
    ? { key, direction: sortDirection === 'asc' ? 'desc' : 'asc' }
    : { key, direction: 'asc' });
  const [errorMessage, setErrorMessage] = useState('');
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const syncInProgressRef = useRef(false);
  const [documentLoading, setDocumentLoading] = useState('');
  const [documentError, setDocumentError] = useState('');
  const [historyDocument, setHistoryDocument] = useState(null);
  const documentRequestRef = useRef('');
  const documentUrlsRef = useRef([]);
  const photoUrlRef = useRef('');

  const closeHistoryDocument = useCallback(() => {
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    photoUrlRef.current = '';
    setHistoryDocument(null);
  }, []);

  // Drop any open sensitive document as soon as access is lost.
  useEffect(() => {
    if (canReadSensitive) return;
    closeHistoryDocument();
  }, [canReadSensitive, closeHistoryDocument]);

  // Tabs may still show these blobs, so they are released only when the registry unmounts.
  useEffect(() => () => {
    documentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
  }, []);

  // Runs `load` after a fresh sensitive-permission check; one request at a time.
  const runDocumentRequest = async (key, load) => {
    if (documentRequestRef.current) return;
    documentRequestRef.current = key;
    setDocumentLoading(key);
    setDocumentError('');
    try {
      const freshProfile = await refreshPermissions();
      if (!freshProfile || !canReadSensitiveDriverInformation(freshProfile)) {
        throw Object.assign(new Error('forbidden'), { status: 403 });
      }
      const revision = getProfileRevision();
      await load(() => isMountedRef.current
        && getProfileRevision() === revision
        && canReadSensitiveDriverInformation(getCurrentProfile()));
    } catch (error) {
      if (isMountedRef.current) setDocumentError(documentErrorMessage(error));
    } finally {
      documentRequestRef.current = '';
      if (isMountedRef.current) setDocumentLoading('');
    }
  };

  const handleOpenDocument = async (driver, type) => {
    if (documentRequestRef.current) return;
    // Open the tab inside the click; Safari blocks window.open after an await.
    const tab = window.open('', '_blank');
    if (!tab) {
      setDocumentError('เบราว์เซอร์บล็อกการเปิดแท็บใหม่ กรุณาอนุญาตป๊อปอัปแล้วลองอีกครั้ง');
      return;
    }
    tab.opener = null;
    let opened = false;
    await runDocumentRequest(`${driver.CODE}:${type}`, async (stillAllowed) => {
      const { field } = DRIVER_DOCUMENT_COLUMNS.find((column) => column.type === type);
      const blob = type === 'health'
        ? await getDriverHealthCheckDocument(driver[field], registryId)
        : await getDriverEmployeeDocument(driver[field], type, registryId);
      if (!stillAllowed() || tab.closed) return;
      const url = URL.createObjectURL(blob);
      documentUrlsRef.current.push(url);
      tab.location.href = url;
      opened = true;
    });
    if (!opened && !tab.closed) tab.close();
  };

  const handleOpenHistory = (driver) => runDocumentRequest(
    `${driver.CODE}:history`,
    async (stillAllowed) => {
      const detail = await getDriverByCode(driver.CODE, registryId);
      let photoUrl = '';
      if (detail.PROFILEIMAGE_NAME) {
        try {
          photoUrl = URL.createObjectURL(
            await getDriverProfileImage(detail.PROFILEIMAGE_NAME, registryId)
          );
        } catch {
          photoUrl = '';
        }
      }
      if (!stillAllowed()) {
        if (photoUrl) URL.revokeObjectURL(photoUrl);
        return;
      }
      closeHistoryDocument();
      photoUrlRef.current = photoUrl;
      setHistoryDocument({ driver: detail, photoUrl });
    }
  );

  const loadDrivers = useCallback(async () => {
    if (!isMountedRef.current || syncInProgressRef.current) return;
    syncInProgressRef.current = true;
    setIsSyncing(true);
    setErrorMessage('');

    try {
      const result = await fetchDriversApi({
        keyword: '',
        page: 1,
        limit: 1000,
        includeDocumentReferences: true,
        registry: registryId
      });
      let list = [];
      if (Array.isArray(result)) {
        list = result;
      } else if (Array.isArray(result?.drivers)) {
        list = result.drivers;
      }

      if (isMountedRef.current) {
        setDrivers(list);
        setDatasetComplete(isCompleteDriverDataset(result, list));
        setSelectedIds((previous) => previous.filter(
          (employeeCode) => list.some((driver) => driver.EMPLOYEE_CODE === employeeCode)
        ));
      }
    } catch (err) {
      if (isMountedRef.current) {
        setErrorMessage(err.message || registry.loadError);
      }
    } finally {
      syncInProgressRef.current = false;
      if (isMountedRef.current) {
        setIsSyncing(false);
      }
    }
  }, [isMountedRef, registryId, registry]);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);
  useAutoRefresh(loadDrivers, !isSyncing);

  useEffect(() => {
    if (!canExport) setExportModalOpen(false);
  }, [canExport]);

  const handleChangeFilter = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setSortChoice(null);
  };

  const customers = useMemo(() => buildCustomerOptions(drivers), [drivers]);
  const departments = useMemo(() => distinctValues(drivers, 'DEPT'), [drivers]);
  const positions = useMemo(() => distinctValues(drivers, 'POSIT'), [drivers]);

  // Each check by filter name, so a status dropdown can count its options under the other filters.
  const driverChecks = useMemo(() => {
    const q = filters.query.toLowerCase().trim();
    return {
      base: (driver) => matchesDriverKeyword(driver, q)
        && (filters.factory === 'ALL' || driver.M_CUSTOMER === filters.factory)
        && (filters.department === 'ALL' || String(driver.DEPT || '').trim() === filters.department)
        && (filters.posit === 'ALL' || driver.POSIT?.trim() === filters.posit)
        // Document references arrive only with driver.sensitive.read.
        && (!canReadSensitive || (matchesDocument(filters.healthDocument, driver.HEALTHCHECKUP_NAME)
          && matchesDocument(filters.criminalDocument, driver.CRIMINALRECORD_NAME))),
      licenseStatus: (driver) => filters.licenseStatus === 'ALL'
        || evaluateLicense(driver.DRIVER_LC_EXP).code === filters.licenseStatus,
      // ID card dates arrive only with driver.sensitive.read.
      idCardStatus: (driver) => !canReadSensitive || filters.idCardStatus === 'ALL'
        || evaluateIdCard(driver.IDCARD_EXP).code === filters.idCardStatus
    };
  }, [filters, canReadSensitive]);
  const matchesExcept = useCallback((driver, skip) => Object.entries(driverChecks)
    .every(([name, check]) => name === skip || check(driver)), [driverChecks]);

  const filteredDrivers = useMemo(() => {
    if (!Array.isArray(drivers)) return [];
    const matches = drivers.filter((driver) => matchesExcept(driver, null));
    return sortDriverList(matches, sortKey, sortDirection);
  }, [drivers, matchesExcept, sortKey, sortDirection]);

  const statusCounts = useMemo(() => {
    const rows = Array.isArray(drivers) ? drivers : [];
    return {
      licenseStatus: countByStatus(rows.filter((driver) => matchesExcept(driver, 'licenseStatus')),
        (driver) => evaluateLicense(driver.DRIVER_LC_EXP).code),
      idCardStatus: countByStatus(rows.filter((driver) => matchesExcept(driver, 'idCardStatus')),
        (driver) => evaluateIdCard(driver.IDCARD_EXP).code)
    };
  }, [drivers, matchesExcept]);

  const handleSelectOne = (empCode) => {
    setSelectedIds((prev) => (prev.includes(empCode)
      ? prev.filter((id) => id !== empCode)
      : [...prev, empCode]));
  };

  const handleOpenExport = async () => {
    const freshProfile = await refreshPermissions();
    if (!freshProfile || !canExportDriverInformation(freshProfile)) {
      setExportModalOpen(false);
      return;
    }
    setExportModalOpen(true);
  };

  const handleConfirmExport = async ({ scope, columns }) => {
    const initialProfile = await refreshPermissions();
    if (!initialProfile || !canExportDriverInformation(initialProfile)) {
      setExportModalOpen(false);
      throw new Error('You do not have permission to export Driver Information.');
    }
    const initialCanReadSensitive = canReadSensitiveDriverInformation(initialProfile);
    const permittedColumns = sanitizeDriverExportColumnKeys(
      columns,
      DRIVER_EXPORT_COLUMNS,
      initialCanReadSensitive
    );
    if (permittedColumns.length === 0) throw new Error('Select at least one permitted column.');
    let targetDrivers = filteredDrivers;

    if (scope === 'SELECTED') {
      const selected = drivers.filter((d) => selectedIds.includes(d.EMPLOYEE_CODE));
      targetDrivers = sortDriverList(selected, sortKey, sortDirection);
    } else if (scope === 'ALL') {
      targetDrivers = filteredDrivers;
    }

    let finalExportDrivers = targetDrivers;
    if (permittedColumns.some((column) => DRIVER_EXPORT_PROFILE_COLUMNS.includes(column))) {
      const startingRevision = getProfileRevision();
      const result = await fetchDriversApi({
        keyword: '',
        page: 1,
        limit: 1000,
        includeExportDetails: true,
        registry: registryId
      });
      let exportDrivers = [];
      if (Array.isArray(result)) {
        exportDrivers = result;
      } else if (Array.isArray(result?.drivers)) {
        exportDrivers = result.drivers;
      }
      const exportDriversByEmployeeCode = new Map(
        exportDrivers.map((driver) => [driver.EMPLOYEE_CODE, driver])
      );
      finalExportDrivers = targetDrivers.map((driver) => {
        const exportDetails = exportDriversByEmployeeCode.get(driver.EMPLOYEE_CODE);
        if (!exportDetails) {
          throw new Error('ไม่สามารถดึงข้อมูลรายละเอียดสำหรับสร้างรายงานได้ กรุณาลองใหม่');
        }
        const combined = { ...driver, ...exportDetails };
        DRIVER_EXPORT_PROFILE_COLUMNS.forEach((field) => {
          if (!Object.prototype.hasOwnProperty.call(exportDetails, field)) combined[field] = null;
        });
        return combined;
      });
      const latestProfile = getCurrentProfile();
      if (getProfileRevision() !== startingRevision || !latestProfile
        || !canExportDriverInformation(latestProfile)) {
        finalExportDrivers = [];
        setExportModalOpen(false);
        throw new Error('Permissions changed while preparing the export. Please review and restart.');
      }
    }

    const finalProfile = await refreshPermissions();
    if (!finalProfile || !canExportDriverInformation(finalProfile)) {
      finalExportDrivers = [];
      setExportModalOpen(false);
      throw new Error('Your current export permission could not be verified.');
    }
    const finalCanReadSensitive = canReadSensitiveDriverInformation(finalProfile);
    const latestProfile = getCurrentProfile();
    if (!latestProfile || !canExportDriverInformation(latestProfile)) {
      finalExportDrivers = [];
      setExportModalOpen(false);
      throw new Error('Your current export permission could not be verified.');
    }
    const latestCanReadSensitive = canReadSensitiveDriverInformation(latestProfile);
    if (initialCanReadSensitive && (!finalCanReadSensitive || !latestCanReadSensitive)
      && permittedColumns.some((column) => DRIVER_EXPORT_PROFILE_COLUMNS.includes(column))) {
      finalExportDrivers = [];
      throw new Error('Sensitive access changed while preparing the export. Review columns and restart.');
    }
    const finalColumns = sanitizeDriverExportColumnKeys(
      permittedColumns,
      DRIVER_EXPORT_COLUMNS,
      finalCanReadSensitive && latestCanReadSensitive
    );
    await exportDriversToExcel(finalExportDrivers, finalColumns, {
      canReadSensitive: finalCanReadSensitive && latestCanReadSensitive
    });
  };

  return (
    <Page className={classes.root} title={registry.title}>
      <Container maxWidth={false}>
        <Header
          title={registry.title}
          eyebrow={registry.eyebrow}
          description={registry.description}
          onRefresh={loadDrivers}
          onOpenExport={handleOpenExport}
          isSyncing={isSyncing}
          showRegistration={showRegistration}
          onCreate={canCreate ? () => history.push(`${registry.basePath}/new`) : undefined}
          createLabel={registry.createLabel}
          showExport={canExport}
        />

        {errorMessage && (
          <Box className={classes.alertBox}>
            <Alert severity="error">{errorMessage}</Alert>
          </Box>
        )}

        {documentError && (
          <Box className={classes.alertBox}>
            <Alert severity="warning" onClose={() => setDocumentError('')}>{documentError}</Alert>
          </Box>
        )}

        {!datasetComplete && filters.query.trim() && (
          <Box className={classes.alertBox}>
            <Alert severity="info">
              ผลการค้นหาครอบคลุมเฉพาะข้อมูลที่โหลดแล้ว เนื่องจาก API
              ยังไม่ได้ยืนยันว่าข้อมูลครบทั้งหมด
            </Alert>
          </Box>
        )}

        <Box mt={3}>
          {isSyncing && drivers.length === 0 ? (
            <Typography variant="body2" color="textSecondary">
              {registry.loadingText}
            </Typography>
          ) : (
            <Results
              registry={registryId}
              departments={departments}
              positions={positions}
              drivers={drivers}
              filteredDrivers={filteredDrivers}
              factories={customers}
              filters={filters}
              statusCounts={statusCounts}
              onChangeFilter={handleChangeFilter}
              onResetFilters={handleResetFilters}
              sortKey={sortKey}
              sortDirection={sortDirection}
              canSort={datasetComplete}
              onSort={handleSort}
              selectedIds={selectedIds}
              onSelectOne={handleSelectOne}
              onSelectAll={setSelectedIds}
              canReadSensitive={canReadSensitive}
              documentLoading={documentLoading}
              onOpenDocument={handleOpenDocument}
              onOpenHistory={handleOpenHistory}
              canEdit={canEditRecord}
              canDelete={canDeleteRecord}
              onView={(record) => history.push(`${registry.basePath}/${encodeURIComponent(record.CODE)}`)}
              onEdit={(record) => history.push(`${registry.basePath}/${encodeURIComponent(record.CODE)}/edit`)}
              onDelete={setResigning}
              refreshPermissions={refreshPermissions}
              onRfidSaved={(code, rfid) => setDrivers((list) => list.map((item) => (
                item.CODE === code ? { ...item, RFID: rfid } : item
              )))}
            />
          )}
        </Box>

        {creating && canCreate && (
          <DriverWriteDialog
            action="create"
            registry={registryId}
            refreshPermissions={refreshPermissions}
            onClose={() => history.push(registry.basePath)}
            onSaved={() => history.replace(registry.basePath)}
          />
        )}

        {resigning && (
          <DriverWriteDialog
            key={resigning.CODE}
            action="resign"
            registry={registryId}
            driver={resigning}
            refreshPermissions={refreshPermissions}
            onClose={() => setResigning(null)}
            onSaved={() => {
              const { CODE: code, EMPLOYEE_CODE: employeeCode } = resigning;
              setResigning(null);
              setDrivers((list) => list.filter((item) => item.CODE !== code));
              setSelectedIds((ids) => ids.filter((id) => id !== employeeCode));
            }}
          />
        )}

        {canExport && (
        <ExportReportModal
          open={exportModalOpen}
          selectedCount={selectedIds.length}
          filteredCount={filteredDrivers.length}
          onClose={() => setExportModalOpen(false)}
          onConfirmExport={handleConfirmExport}
          canReadSensitive={canReadSensitive}
          title={registry.exportTitle}
          employeeRegistry={isEmployee}
        />
        )}

        {canReadSensitive && (
          <DriverHistoryDocumentDialog
            open={Boolean(historyDocument)}
            driver={historyDocument ? historyDocument.driver : null}
            photoUrl={historyDocument ? historyDocument.photoUrl : ''}
            onClose={closeHistoryDocument}
          />
        )}
      </Container>
    </Page>
  );
}

DriverListView.propTypes = {
  registry: PropTypes.oneOf(['driver', 'employee']),
  creating: PropTypes.bool
};

DriverListView.defaultProps = { registry: 'driver', creating: false };

export default DriverListView;
