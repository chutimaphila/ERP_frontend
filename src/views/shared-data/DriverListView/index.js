import React, {
  useState, useEffect, useCallback, useMemo, useRef
} from 'react';
import {
  Box, Container, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import { exportDriversToExcel } from 'src/utils/exportDriverExcel';
import { evaluateLicense } from 'src/utils/expiryDate';
import { wait } from 'src/utils/wait';
import ExportReportModal, {
  DRIVER_EXPORT_PROFILE_COLUMNS
} from '../../../components/ExportReportModal';
import { fetchDrivers as fetchDriversApi } from '../../../services/driverService';
import Header from './Header';
import Results from './Results';
import {
  buildCustomerOptions, isCompleteDriverDataset, matchesDriverKeyword
} from './driverRegistryUtils';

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

const INITIAL_FILTERS = {
  query: '',
  factory: 'ALL',
  posit: 'ALL',
  licenseStatus: 'ALL'
};

function DriverListView() {
  const classes = useStyles();
  const isMountedRef = useIsMountedRef();

  const [drivers, setDrivers] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [isSyncing, setIsSyncing] = useState(false);
  const [datasetComplete, setDatasetComplete] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const syncInProgressRef = useRef(false);

  const loadDrivers = useCallback(async (showProgress = false) => {
    if (!isMountedRef.current || syncInProgressRef.current) return;
    syncInProgressRef.current = true;
    const startedAt = Date.now();
    setIsSyncing(true);
    setErrorMessage('');

    try {
      const result = await fetchDriversApi({
        keyword: '',
        page: 1,
        limit: 1000
      });
      let list = [];
      if (Array.isArray(result)) {
        list = result;
      } else if (Array.isArray(result?.drivers)) {
        list = result.drivers;
      }

      if (showProgress) {
        await wait(Math.max(0, 3000 - (Date.now() - startedAt)));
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
        setErrorMessage(
          err.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ API ข้อมูลพนักงานขับรถ'
        );
      }
    } finally {
      syncInProgressRef.current = false;
      if (isMountedRef.current) {
        setIsSyncing(false);
      }
    }
  }, [isMountedRef]);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);

  const handleChangeFilter = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const customers = useMemo(() => buildCustomerOptions(drivers), [drivers]);

  const filteredDrivers = useMemo(() => {
    if (!Array.isArray(drivers)) return [];
    const q = filters.query.toLowerCase().trim();

    return drivers.filter((driver) => {
      const matchesQuery = matchesDriverKeyword(driver, q);

      const matchesFactory = filters.factory === 'ALL' || driver.M_CUSTOMER === filters.factory;

      const matchesPosit = filters.posit === 'ALL' || driver.POSIT?.trim() === filters.posit;

      const license = evaluateLicense(driver.DRIVER_LC_EXP);
      const matchesLicense = filters.licenseStatus === 'ALL'
        || license.code === filters.licenseStatus;

      return matchesQuery && matchesFactory && matchesPosit && matchesLicense;
    });
  }, [drivers, filters]);

  const handleSelectOne = (empCode) => {
    setSelectedIds((prev) => (prev.includes(empCode)
      ? prev.filter((id) => id !== empCode)
      : [...prev, empCode]));
  };

  const handleConfirmExport = async ({ scope, columns }) => {
    let targetDrivers = filteredDrivers;

    if (scope === 'SELECTED') {
      targetDrivers = drivers.filter((d) => selectedIds.includes(d.EMPLOYEE_CODE));
    } else if (scope === 'ALL') {
      targetDrivers = filteredDrivers;
    }

    if (columns.some((column) => DRIVER_EXPORT_PROFILE_COLUMNS.includes(column))) {
      const result = await fetchDriversApi({
        keyword: '',
        page: 1,
        limit: 1000,
        includeExportDetails: true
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
      targetDrivers = targetDrivers.map((driver) => {
        const exportDetails = exportDriversByEmployeeCode.get(driver.EMPLOYEE_CODE);
        if (!exportDetails) {
          throw new Error('ไม่สามารถดึงข้อมูลรายละเอียดสำหรับสร้างรายงานได้ กรุณาลองใหม่');
        }
        return { ...driver, ...exportDetails };
      });
    }

    exportDriversToExcel(targetDrivers, columns);
  };

  return (
    <Page className={classes.root} title="ข้อมูลพนักงานขับรถ">
      <Container maxWidth={false}>
        <Header
          onRefresh={() => loadDrivers(true)}
          onOpenExport={() => setExportModalOpen(true)}
          isSyncing={isSyncing}
        />

        {errorMessage && (
          <Box className={classes.alertBox}>
            <Alert severity="error">{errorMessage}</Alert>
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
              กำลังดึงข้อมูลพนักงานขับรถจากฐานข้อมูล...
            </Typography>
          ) : (
            <Results
              drivers={drivers}
              filteredDrivers={filteredDrivers}
              factories={customers}
              filters={filters}
              onChangeFilter={handleChangeFilter}
              onResetFilters={handleResetFilters}
              selectedIds={selectedIds}
              onSelectOne={handleSelectOne}
              onSelectAll={setSelectedIds}
            />
          )}
        </Box>

        <ExportReportModal
          open={exportModalOpen}
          selectedCount={selectedIds.length}
          filteredCount={filteredDrivers.length}
          onClose={() => setExportModalOpen(false)}
          onConfirmExport={handleConfirmExport}
        />
      </Container>
    </Page>
  );
}

export default DriverListView;
