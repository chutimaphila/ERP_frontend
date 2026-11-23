import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Box, Container, Typography, makeStyles } from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import Page from 'src/components/Page';
import useIsMountedRef from 'src/hooks/useIsMountedRef';
import { exportDriversToExcel } from 'src/utils/exportDriverExcel';
import { evaluateLicense } from 'src/utils/expiryDate';
import ExportReportModal from '../../../components/ExportReportModal';
import { fetchDrivers as fetchDriversApi } from '../../../services/driverService';
import Header from './Header';
import Results from './Results';

const useStyles = makeStyles(theme => ({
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
  const [errorMessage, setErrorMessage] = useState('');
  const [exportModal, setExportModal] = useState({
    open: false,
    fileType: 'EXCEL'
  });

  const loadDrivers = useCallback(async () => {
    if (!isMountedRef.current) return;
    setIsSyncing(true);
    setErrorMessage('');

    try {
      const result = await fetchDriversApi({
        keyword: '',
        page: 1,
        limit: 1000
      });
      const list = Array.isArray(result)
        ? result
        : Array.isArray(result?.drivers)
        ? result.drivers
        : [];

      if (isMountedRef.current) {
        setDrivers(list);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setErrorMessage(
          err.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ API ข้อมูลพนักงานขับรถ'
        );
        setDrivers([]);
      }
    } finally {
      if (isMountedRef.current) {
        setIsSyncing(false);
      }
    }
  }, [isMountedRef]);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);

  const handleChangeFilter = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const factories = useMemo(() => {
    if (!Array.isArray(drivers)) return [];
    return Array.from(
      new Set(
        drivers
          .map(d => d.M_CUSTOMER || d.FACTORY_NAME)
          .filter(val => val && val !== '-')
      )
    );
  }, [drivers]);

  const filteredDrivers = useMemo(() => {
    if (!Array.isArray(drivers)) return [];
    const q = filters.query.toLowerCase().trim();

    return drivers.filter(driver => {
      const customerName = driver.M_CUSTOMER || driver.FACTORY_NAME || '';
      const matchesQuery =
        !q ||
        driver.EMPLOYEE_CODE?.toLowerCase().includes(q) ||
        driver.FULL_NAME?.toLowerCase().includes(q) ||
        driver.DRIVER_LC_NO?.toLowerCase().includes(q) ||
        driver.VH_REGIS_PLATE?.toLowerCase().includes(q) ||
        customerName.toLowerCase().includes(q);

      const matchesFactory =
        filters.factory === 'ALL' || customerName === filters.factory;

      const matchesPosit =
        filters.posit === 'ALL' || driver.POSIT?.trim() === filters.posit;

      const license = evaluateLicense(driver.DRIVER_LC_EXP);
      const matchesLicense =
        filters.licenseStatus === 'ALL' ||
        license.code === filters.licenseStatus;

      return matchesQuery && matchesFactory && matchesPosit && matchesLicense;
    });
  }, [drivers, filters]);

  const handleSelectOne = empCode => {
    setSelectedIds(prev =>
      prev.includes(empCode)
        ? prev.filter(id => id !== empCode)
        : [...prev, empCode]
    );
  };

  const handleConfirmExport = ({ fileType, scope, columns }) => {
    let targetDrivers = filteredDrivers;

    if (scope === 'SELECTED') {
      targetDrivers = drivers.filter(d =>
        selectedIds.includes(d.EMPLOYEE_CODE)
      );
    } else if (scope === 'ALL') {
      targetDrivers = filteredDrivers;
    }

    if (fileType === 'EXCEL') {
      exportDriversToExcel(targetDrivers, columns);
    } else {
      console.log('Batch PDF Export:', {
        fileType,
        scope,
        columns,
        employeeCodes: targetDrivers.map(d => d.EMPLOYEE_CODE),
        filtersApplied: filters,
        rows: targetDrivers
      });
    }

    setExportModal(prev => ({ ...prev, open: false }));
  };

  return (
    <Page className={classes.root} title="ข้อมูลพนักงานขับรถ">
      <Container maxWidth={false}>
        <Header
          onRefresh={loadDrivers}
          onOpenExport={fileType => setExportModal({ open: true, fileType })}
          isSyncing={isSyncing}
        />

        {errorMessage && (
          <Box className={classes.alertBox}>
            <Alert severity="error">{errorMessage}</Alert>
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
              factories={factories}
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
          open={exportModal.open}
          fileType={exportModal.fileType}
          selectedCount={selectedIds.length}
          filteredCount={filteredDrivers.length}
          totalCount={drivers.length}
          onClose={() => setExportModal(prev => ({ ...prev, open: false }))}
          onConfirmExport={handleConfirmExport}
        />
      </Container>
    </Page>
  );
}

export default DriverListView;
