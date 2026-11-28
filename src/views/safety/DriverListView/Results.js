import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Card,
  Checkbox,
  Divider,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography,
  makeStyles
} from '@material-ui/core';
import { Eye as EyeIcon } from 'react-feather';
import { evaluateLicense, ExpiryBadge } from 'src/utils/expiryDate';
import { buildFullName } from '../../../services/driverService';
import FilterBar from './FilterBar';

const useStyles = makeStyles(() => ({
  root: {},
  tableWrapper: {
    minWidth: 980,
    overflow: 'auto'
  }
}));

const displayDate = (value) => {
  if (value == null || value === '') return '-';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '-' : value;
};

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

  const filteredIds = filteredDrivers.map((d) => d.EMPLOYEE_CODE);
  const selectedFilteredCount = filteredIds.filter((id) => selectedIds.includes(id)).length;

  const selectedAllSome = selectedFilteredCount > 0 && selectedFilteredCount < filteredIds.length;
  const selectedAll = filteredIds.length > 0 && selectedFilteredCount === filteredIds.length;

  const handleToggleAllFiltered = (checked) => {
    if (checked) {
      const merged = Array.from(new Set([...selectedIds, ...filteredIds]));
      onSelectAll(merged);
    } else {
      onSelectAll(selectedIds.filter((id) => !filteredIds.includes(id)));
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
                  onChange={(e) => handleToggleAllFiltered(e.target.checked)}
                />
              </TableCell>
              <TableCell>รหัส / ชื่อ-สกุล</TableCell>
              <TableCell>ทะเบียนรถ</TableCell>
              <TableCell>ใบขับขี่</TableCell>
              <TableCell>วันหมดอายุใบขับขี่</TableCell>
              <TableCell>ตรวจสุขภาพล่าสุด</TableCell>
              <TableCell>ลูกค้า / โรงงาน</TableCell>
              <TableCell>อัปเดตล่าสุด</TableCell>
              <TableCell align="right">จัดการ</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {paginatedDrivers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center">
                  <Box py={4}>
                    <Typography variant="body2" color="textSecondary">
                      ไม่พบข้อมูลพนักงานขับรถตามเงื่อนไขที่เลือก
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : (
              paginatedDrivers.map((driver) => {
                const isSelected = selectedIds.includes(driver.EMPLOYEE_CODE);
                const license = evaluateLicense(driver.DRIVER_LC_EXP);
                const customerName = driver.CUSTOMER_SHORT_NAME
                  || driver.CUSTOMER_FULL_NAME
                  || driver.M_CUSTOMER
                  || '-';
                const vehicles = Array.isArray(driver.vehicles) ? driver.vehicles : [];

                return (
                  <TableRow
                    hover
                    key={driver.CODE}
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
                        รหัส:
                        {' '}
                        {driver.EMPLOYEE_CODE}
                        {driver.POSIT ? ` (${driver.POSIT})` : ''}
                      </Typography>
                    </TableCell>

                    <TableCell>
                      {vehicles.length === 0 ? '-' : vehicles.map((vehicle, index) => (
                        <Typography
                          key={vehicle.VH_CODE || vehicle.VH_REGIS_PLATE || index}
                          variant="body2"
                          component="div"
                        >
                          {[vehicle.VH_REGIS_PLATE, vehicle.VH_REGIS_PROVINCE]
                            .filter(Boolean)
                            .join(' ') || '-'}
                        </Typography>
                      ))}
                    </TableCell>

                    <TableCell>
                      <Typography variant="body2">
                        {driver.DRIVER_LC_NO || '-'}
                      </Typography>
                      <Typography variant="caption" color="textSecondary">
                        ประเภท:
                        {' '}
                        {driver.DRIVER_LC_TYPE || '-'}
                      </Typography>
                    </TableCell>

                    <TableCell>
                      <ExpiryBadge status={license} />
                    </TableCell>

                    <TableCell>{driver.HEALTHCHECKUP_DATE || '-'}</TableCell>

                    <TableCell>{customerName}</TableCell>

                    <TableCell>
                      <Typography variant="caption" color="textSecondary">
                        {displayDate(driver.UDATE)}
                      </Typography>
                    </TableCell>

                    <TableCell align="right">
                      <Tooltip title="ดูรายละเอียดฉบับเต็ม / Export PDF">
                        <IconButton
                          component={RouterLink}
                          to={`/app/safety/drivers/${driver.CODE}`}
                          size="small"
                          disabled={!driver.CODE}
                        >
                          <EyeIcon size={18} />
                        </IconButton>
                      </Tooltip>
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
        onChangeRowsPerPage={(e) => {
          setLimit(parseInt(e.target.value, 10));
          setPage(0);
        }}
        rowsPerPageOptions={[10, 25, 50, 100, 500, 1000]}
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
  onSelectAll: PropTypes.func.isRequired,
  onResetFilters: PropTypes.func.isRequired
};

export default Results;
