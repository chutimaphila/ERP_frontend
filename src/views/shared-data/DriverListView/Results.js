import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import clsx from 'clsx';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Card,
  Checkbox,
  CircularProgress,
  Divider,
  Hidden,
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
import CreditCardOutlinedIcon from '@material-ui/icons/CreditCardOutlined';
import DriveEtaOutlinedIcon from '@material-ui/icons/DriveEtaOutlined';
import GavelOutlinedIcon from '@material-ui/icons/GavelOutlined';
import LocalHospitalOutlinedIcon from '@material-ui/icons/LocalHospitalOutlined';
import { Download as DownloadIcon, Eye as EyeIcon } from 'react-feather';
import { evaluateLicense, ExpiryBadge } from 'src/utils/expiryDate';
import { formatDateToAD } from 'src/utils/dateConverter';
import { buildFullName } from '../../../services/driverService';
import FilterBar from './FilterBar';
import { DRIVER_DOCUMENT_COLUMNS } from './driverRegistryUtils';

const DOCUMENT_ICONS = {
  history: <DownloadIcon size={18} />,
  idcard: <CreditCardOutlinedIcon fontSize="small" />,
  drivinglicense: <DriveEtaOutlinedIcon fontSize="small" />,
  health: <LocalHospitalOutlinedIcon fontSize="small" />,
  criminalrecord: <GavelOutlinedIcon fontSize="small" />
};

const vehicleKeys = new WeakMap();
let nextVehicleKey = 0;

function getVehicleKey(vehicle) {
  if (!vehicleKeys.has(vehicle)) {
    nextVehicleKey += 1;
    vehicleKeys.set(vehicle, `vehicle-${nextVehicleKey}`);
  }
  return vehicleKeys.get(vehicle);
}

const useStyles = makeStyles((theme) => ({
  root: {},
  tableWrapper: {
    minWidth: 980,
    overflow: 'auto'
  },
  mobileList: {
    padding: theme.spacing(1.5)
  },
  mobileDriverCard: {
    marginBottom: theme.spacing(1.5)
  },
  mobileDriverHeader: {
    display: 'flex',
    alignItems: 'center',
    padding: theme.spacing(1.5)
  },
  mobileDetailRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: theme.spacing(1, 1.5),
    '&:nth-of-type(even)': {
      backgroundColor: theme.palette.action.hover
    }
  },
  mobileDetailLabel: {
    color: theme.palette.text.secondary,
    flex: '0 0 40%',
    paddingRight: theme.spacing(1)
  },
  mobileDetailValue: {
    textAlign: 'right',
    overflowWrap: 'anywhere'
  },
  vehicleItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    minHeight: 50,
    '&:not(:last-child)': {
      marginBottom: theme.spacing(0.5)
    }
  },
  vehicleCode: {
    textAlign: 'left',
    overflowWrap: 'anywhere'
  },
  vehicleCodeColumn: {
    width: 90,
    minWidth: 90
  },
  registrationPlateColumn: {
    width: 150,
    minWidth: 150
  },
  registrationPlate: {
    width: 136,
    maxWidth: '100%',
    boxSizing: 'border-box',
    border: `2px solid ${theme.palette.text.primary}`,
    borderRadius: 7,
    backgroundColor: '#fff',
    padding: theme.spacing(0.5, 0.75),
    textAlign: 'center',
    boxShadow: 'none'
  },
  registrationPlateText: {
    color: theme.palette.text.primary,
    fontWeight: 600,
    lineHeight: 1.25,
    overflowWrap: 'anywhere'
  },
  registrationProvince: {
    color: theme.palette.primary.dark,
    fontSize: 11,
    lineHeight: 1.25,
    overflowWrap: 'anywhere'
  },
  documentHeaderLine: {
    display: 'block',
    whiteSpace: 'nowrap'
  },
  mobileVehicleList: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%'
  },
  mobileVehicleItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    '&:not(:last-child)': {
      marginBottom: theme.spacing(1)
    },
    [theme.breakpoints.down('xs')]: {
      flexDirection: 'column',
      alignItems: 'flex-end'
    }
  },
  mobileVehicleCode: {
    textAlign: 'left',
    overflowWrap: 'anywhere',
    paddingRight: theme.spacing(1),
    [theme.breakpoints.down('xs')]: {
      width: '100%',
      textAlign: 'right',
      paddingRight: 0,
      marginBottom: theme.spacing(0.25)
    }
  }
}));

const displayDate = (value) => formatDateToAD(value, { preserveTime: true });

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
  sortDirection,
  canSortByVehicle,
  onToggleVehicleSort,
  canReadSensitive,
  documentLoading,
  onOpenDocument,
  onOpenHistory,
  ...rest
}) {
  const classes = useStyles();
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const renderRegistrationPlate = (vehicle) => (
    <Box className={classes.registrationPlate}>
      <Typography className={classes.registrationPlateText} variant="body2" component="div">
        {vehicle.VH_REGIS_PLATE || '-'}
        {' '}
      </Typography>
      {vehicle.VH_REGIS_PROVINCE && (
        <Typography className={classes.registrationProvince} variant="caption" component="div">
          {vehicle.VH_REGIS_PROVINCE}
        </Typography>
      )}
    </Box>
  );
  const renderVehicleValues = (vehicles, renderValue) => (
    vehicles.length === 0 ? '-' : vehicles.map((vehicle) => (
      <Box className={classes.vehicleItem} key={getVehicleKey(vehicle)}>
        {renderValue(vehicle)}
      </Box>
    ))
  );

  const renderDocumentButton = (driver, column) => {
    const isHistory = column.type === 'history';
    const unavailable = !isHistory && !String(driver[column.field] || '').trim();
    let title = isHistory ? `ออก${column.title}` : `ดู${column.title}`;
    if (unavailable) title = `ไม่มี${column.title}ในระบบ`;
    let icon = DOCUMENT_ICONS[column.type];
    if (documentLoading === `${driver.CODE}:${column.type}`) icon = <CircularProgress size={18} />;
    return (
      <Tooltip title={title} key={column.type}>
        <span>
          <IconButton
            size="small"
            color="primary"
            aria-label={`${title} ${driver.EMPLOYEE_CODE}`}
            disabled={!driver.CODE || unavailable || Boolean(documentLoading)}
            onClick={() => (isHistory
              ? onOpenHistory(driver)
              : onOpenDocument(driver, column.type))}
          >
            {icon}
          </IconButton>
        </span>
      </Tooltip>
    );
  };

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
        sortDirection={sortDirection}
        canSortByVehicle={canSortByVehicle}
        onToggleVehicleSort={onToggleVehicleSort}
      />

      <Divider />

      <Hidden smDown>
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
                <TableCell>รหัส / ชื่อพขร.</TableCell>
                <TableCell className={classes.vehicleCodeColumn}>เบอร์รถ</TableCell>
                <TableCell className={classes.registrationPlateColumn}>ทะเบียนรถ</TableCell>
                <TableCell>ใบขับขี่</TableCell>
                <TableCell>วันหมดอายุใบขับขี่</TableCell>
                <TableCell>ตรวจสุขภาพล่าสุด</TableCell>
                <TableCell>บริษัทวิ่งงาน</TableCell>
                <TableCell>อัปเดตล่าสุด</TableCell>
                {canReadSensitive && DRIVER_DOCUMENT_COLUMNS.map((column) => (
                  <TableCell align="center" key={column.type}>
                    {/* Two unbreakable lines so narrow columns never split a word. */}
                    <span className={classes.documentHeaderLine}>เอกสาร</span>
                    <span className={classes.documentHeaderLine}>
                      {column.label.replace(/^เอกสาร/, '')}
                    </span>
                  </TableCell>
                ))}
                <TableCell align="right">จัดการ</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {paginatedDrivers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={canReadSensitive ? 15 : 10} align="center">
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

                      <TableCell className={classes.vehicleCodeColumn}>
                        {renderVehicleValues(vehicles, (vehicle) => (
                          <Typography
                            className={classes.vehicleCode}
                            variant="body2"
                            component="div"
                          >
                            {vehicle.VH_CODE || '-'}
                          </Typography>
                        ))}
                      </TableCell>

                      <TableCell className={classes.registrationPlateColumn}>
                        {renderVehicleValues(vehicles, renderRegistrationPlate)}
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

                      <TableCell>{displayDate(driver.HEALTHCHECKUP_DATE)}</TableCell>

                      <TableCell>{customerName}</TableCell>

                      <TableCell>
                        <Typography variant="caption" color="textSecondary">
                          {displayDate(driver.UDATE)}
                        </Typography>
                      </TableCell>

                      {canReadSensitive && DRIVER_DOCUMENT_COLUMNS.map((column) => (
                        <TableCell align="center" key={column.type}>
                          {renderDocumentButton(driver, column)}
                        </TableCell>
                      ))}

                      <TableCell align="right">
                        <Tooltip title="ดูรายละเอียดฉบับเต็ม / Export PDF">
                          <IconButton
                            component={RouterLink}
                            to={`/app/master-data/drivers/${driver.CODE}`}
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
      </Hidden>

      <Hidden mdUp>
        <Box className={classes.mobileList}>
          <Box display="flex" justifyContent="space-between" alignItems="center" px={1} mb={1}>
            <Typography variant="subtitle2">รายการพนักงานขับรถ</Typography>
            <Box display="flex" alignItems="center">
              <Typography variant="caption" color="textSecondary">เลือกทั้งหมด</Typography>
              <Checkbox
                color="primary"
                checked={selectedAll}
                indeterminate={selectedAllSome}
                onChange={(event) => handleToggleAllFiltered(event.target.checked)}
                inputProps={{ 'aria-label': 'เลือกพนักงานทั้งหมดที่กรองอยู่' }}
              />
            </Box>
          </Box>
          {paginatedDrivers.length === 0 ? (
            <Box py={4} textAlign="center">
              <Typography variant="body2" color="textSecondary">
                ไม่พบข้อมูลพนักงานขับรถตามเงื่อนไขที่เลือก
              </Typography>
            </Box>
          ) : paginatedDrivers.map((driver) => {
            const isSelected = selectedIds.includes(driver.EMPLOYEE_CODE);
            const license = evaluateLicense(driver.DRIVER_LC_EXP);
            const customerName = driver.CUSTOMER_SHORT_NAME
              || driver.CUSTOMER_FULL_NAME
              || driver.M_CUSTOMER
              || '-';
            const vehicles = Array.isArray(driver.vehicles) ? driver.vehicles : [];
            const vehicleDetails = vehicles.length === 0 ? '-' : (
              <Box className={classes.mobileVehicleList}>
                {vehicles.map((vehicle) => (
                  <Box className={classes.mobileVehicleItem} key={getVehicleKey(vehicle)}>
                    <Typography className={classes.mobileVehicleCode} variant="caption">
                      {vehicle.VH_CODE || '-'}
                    </Typography>
                    {renderRegistrationPlate(vehicle)}
                  </Box>
                ))}
              </Box>
            );
            const detailRows = [
              ['เบอร์รถ / ทะเบียนรถ', vehicleDetails],
              [
                'ใบขับขี่',
                [driver.DRIVER_LC_NO, driver.DRIVER_LC_TYPE].filter(Boolean).join(' / ') || '-'
              ],
              ['วันหมดอายุใบขับขี่', <ExpiryBadge status={license} />],
              ['ตรวจสุขภาพล่าสุด', displayDate(driver.HEALTHCHECKUP_DATE)],
              ['ลูกค้า / โรงงาน', customerName],
              ['อัปเดตล่าสุด', displayDate(driver.UDATE)],
              ...(canReadSensitive ? DRIVER_DOCUMENT_COLUMNS.map((column) => [
                column.label,
                renderDocumentButton(driver, column)
              ]) : [])
            ];

            return (
              <Card className={classes.mobileDriverCard} key={driver.CODE}>
                <Box className={classes.mobileDriverHeader}>
                  <Checkbox
                    color="primary"
                    checked={isSelected}
                    onChange={() => onSelectOne(driver.EMPLOYEE_CODE)}
                    inputProps={{
                      'aria-label': `เลือกพนักงาน ${driver.EMPLOYEE_CODE}`
                    }}
                  />
                  <Box flexGrow={1} minWidth={0}>
                    <Typography variant="subtitle2">
                      {driver.FULL_NAME || buildFullName(driver)}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      รหัส:
                      {' '}
                      {driver.EMPLOYEE_CODE}
                      {driver.POSIT ? ` (${driver.POSIT})` : ''}
                    </Typography>
                  </Box>
                  <Tooltip title="ดูรายละเอียดฉบับเต็ม / Export PDF">
                    <IconButton
                      component={RouterLink}
                      to={`/app/master-data/drivers/${driver.CODE}`}
                      size="small"
                      disabled={!driver.CODE}
                      aria-label={`ดูรายละเอียดพนักงาน ${driver.EMPLOYEE_CODE}`}
                    >
                      <EyeIcon size={18} />
                    </IconButton>
                  </Tooltip>
                </Box>
                <Divider />
                {detailRows.map(([label, value]) => (
                  <Box className={classes.mobileDetailRow} key={label}>
                    <Typography className={classes.mobileDetailLabel} variant="caption">
                      {label}
                    </Typography>
                    <Typography
                      className={classes.mobileDetailValue}
                      variant="body2"
                      component="div"
                    >
                      {value}
                    </Typography>
                  </Box>
                ))}
              </Card>
            );
          })}
        </Box>
      </Hidden>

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
  onResetFilters: PropTypes.func.isRequired,
  sortDirection: PropTypes.oneOf([null, 'asc', 'desc']),
  canSortByVehicle: PropTypes.bool,
  onToggleVehicleSort: PropTypes.func,
  canReadSensitive: PropTypes.bool,
  documentLoading: PropTypes.string,
  onOpenDocument: PropTypes.func,
  onOpenHistory: PropTypes.func
};

export default Results;
