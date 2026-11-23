import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import {
  Box,
  Card,
  Checkbox,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
  makeStyles
} from '@material-ui/core';
import Label from 'src/components/Label';
import FilterBar from './FilterBar';
import { buildFullName } from '../../../services/driverService';

const useStyles = makeStyles(() => ({
  root: {},
  tableWrapper: {
    minWidth: 980,
    overflow: 'auto'
  }
}));

export function evaluateLicense(expDateStr) {
  if (!expDateStr) {
    return { code: 'MISSING', label: 'ไม่มีข้อมูล', color: 'warning' };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expDate = new Date(expDateStr);
  expDate.setHours(0, 0, 0, 0);

  const diffDays = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      code: 'EXPIRED',
      label: `หมดอายุแล้ว (${expDateStr})`,
      color: 'error'
    };
  }
  if (diffDays <= 30) {
    return {
      code: 'EXPIRING_SOON',
      label: `ใกล้หมดอายุ (${expDateStr})`,
      color: 'warning'
    };
  }
  return {
    code: 'VALID',
    label: expDateStr,
    color: 'success'
  };
}

function Results({
  className,
  drivers,
  filteredDrivers,
  factories,
  filters,
  onChangeFilter,
  selectedIds,
  onSelectOne,
  onSelectAll,
  onResetFilters,
  ...rest
}) {
  const classes = useStyles();
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);

  useEffect(() => {
    setPage(0);
  }, [filters, drivers]);

  const paginatedDrivers = filteredDrivers.slice(
    page * limit,
    page * limit + limit
  );

  const filteredIds = filteredDrivers.map(d => d.EMPLOYEE_CODE);
  const selectedFilteredCount = filteredIds.filter(id =>
    selectedIds.includes(id)
  ).length;

  const selectedAllSome =
    selectedFilteredCount > 0 && selectedFilteredCount < filteredIds.length;
  const selectedAll =
    filteredIds.length > 0 && selectedFilteredCount === filteredIds.length;

  const handleToggleAllFiltered = checked => {
    if (checked) {
      const merged = Array.from(new Set([...selectedIds, ...filteredIds]));
      onSelectAll(merged);
    } else {
      onSelectAll(selectedIds.filter(id => !filteredIds.includes(id)));
    }
  };

  return (
    <Card className={clsx(classes.root, className)} {...rest}>
      <FilterBar
        filters={filters}
        factories={factories}
        selectedCount={selectedIds.length}
        filteredCount={filteredDrivers.length}
        onChangeFilter={onChangeFilter}
        onResetFilters={onResetFilters}
      />

      <Divider />

      <Box className={classes.tableWrapper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  color="primary"
                  checked={selectedAll}
                  indeterminate={selectedAllSome}
                  onChange={e => handleToggleAllFiltered(e.target.checked)}
                />
              </TableCell>
              <TableCell>รหัส / ชื่อ-สกุล</TableCell>
              <TableCell>ทะเบียนรถ</TableCell>
              <TableCell>ใบขับขี่</TableCell>
              <TableCell>วันหมดอายุใบขับขี่</TableCell>
              <TableCell>ตรวจสุขภาพล่าสุด</TableCell>
              <TableCell>ลูกค้า / โรงงาน</TableCell>
              <TableCell>อัปเดตล่าสุด</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {paginatedDrivers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Box py={4}>
                    <Typography variant="body2" color="textSecondary">
                      ไม่พบข้อมูลพนักงานขับรถตามเงื่อนไขที่เลือก
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              paginatedDrivers.map(driver => {
                const isSelected = selectedIds.includes(driver.EMPLOYEE_CODE);
                const license = evaluateLicense(driver.DRIVER_LC_EXP);
                const customerName =
                  driver.M_CUSTOMER || driver.FACTORY_NAME || '-';

                return (
                  <TableRow
                    hover
                    key={driver.EMPLOYEE_CODE}
                    selected={isSelected}
                  >
                    <TableCell padding="checkbox">
                      <Checkbox
                        color="primary"
                        checked={isSelected}
                        onChange={() => onSelectOne(driver.EMPLOYEE_CODE)}
                      />
                    </TableCell>

                    <TableCell>
                      <Typography
                        variant="subtitle2"
                        color="textPrimary"
                        noWrap
                      >
                        {driver.FULL_NAME || buildFullName(driver)}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="textSecondary"
                        noWrap
                      >
                        รหัส: {driver.EMPLOYEE_CODE}
                        {driver.POSIT ? ` (${driver.POSIT})` : ''}
                      </Typography>
                    </TableCell>

                    <TableCell>{driver.VH_REGIS_PLATE || '-'}</TableCell>

                    <TableCell>
                      <Typography variant="body2">
                        {driver.DRIVER_LC_NO || '-'}
                      </Typography>
                      <Typography variant="caption" color="textSecondary">
                        ประเภท: {driver.DRIVER_LC_TYPE || '-'}
                      </Typography>
                    </TableCell>

                    <TableCell>
                      <Label color={license.color}>{license.label}</Label>
                    </TableCell>

                    <TableCell>{driver.HEALTHCHECKUP_DATE || '-'}</TableCell>

                    <TableCell>{customerName}</TableCell>

                    <TableCell>
                      <Typography variant="caption" color="textSecondary">
                        {driver.UDATE || '-'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Box>

      <TablePagination
        component="div"
        count={filteredDrivers.length}
        page={page}
        rowsPerPage={limit}
        onChangePage={(_, newPage) => setPage(newPage)}
        onChangeRowsPerPage={e => {
          setLimit(parseInt(e.target.value, 10));
          setPage(0);
        }}
        rowsPerPageOptions={[10, 25, 50, 100]}
        labelRowsPerPage="แสดงแถว:"
      />
    </Card>
  );
}

Results.propTypes = {
  className: PropTypes.string,
  drivers: PropTypes.array.isRequired,
  filteredDrivers: PropTypes.array.isRequired,
  factories: PropTypes.array.isRequired,
  filters: PropTypes.object.isRequired,
  onChangeFilter: PropTypes.func.isRequired,
  selectedIds: PropTypes.array.isRequired,
  onSelectOne: PropTypes.func.isRequired,
  onSelectAll: PropTypes.func.isRequired
};

export default Results;
