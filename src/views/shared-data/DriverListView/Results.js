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
import CropFreeIcon from '@material-ui/icons/CropFree';
import CreditCardOutlinedIcon from '@material-ui/icons/CreditCardOutlined';
import DriveEtaOutlinedIcon from '@material-ui/icons/DriveEtaOutlined';
import FingerprintOutlinedIcon from '@material-ui/icons/FingerprintOutlined';
import GavelOutlinedIcon from '@material-ui/icons/GavelOutlined';
import LocalHospitalOutlinedIcon from '@material-ui/icons/LocalHospitalOutlined';
import { Download as DownloadIcon, Eye as EyeIcon } from 'react-feather';
import { ExpiryBadge } from 'src/utils/expiryDate';
import { formatDateToAD } from 'src/utils/dateConverter';
import RecordActionMenu, {
  CursorTooltip, isInteractiveClick, menuPosition, recordActionHint, TooltipText
} from 'src/components/RecordActionMenu';
import { buildFullName } from '../../../services/driverService';
import DriverPhoto from './DriverPhoto';
import DriverQrDialog from './DriverQrDialog';
import DriverRfidDialog from './DriverRfidDialog';
import FilterBar from './FilterBar';
import { DRIVER_DOCUMENT_COLUMNS, getExpiringDriverDocuments } from './driverRegistryUtils';
import REGISTRIES from './registries';

const DOCUMENT_ICONS = {
  history: <DownloadIcon size={24} />,
  idcard: <CreditCardOutlinedIcon />,
  drivinglicense: <DriveEtaOutlinedIcon />,
  health: <LocalHospitalOutlinedIcon />,
  criminalrecord: <GavelOutlinedIcon />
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
  // Columns keep their natural width; the table scrolls sideways instead of squeezing.
  tableWrapper: {
    overflowX: 'auto'
  },
  tableHead: {
    '& th': { color: theme.palette.primary.main, fontWeight: 700 }
  },
  table: {
    minWidth: 1280
  },
  sensitiveTable: {
    minWidth: 1880
  },
  photo: {
    width: 48,
    height: 48
  },
  expiryItem: {
    '&:not(:last-child)': {
      marginBottom: theme.spacing(1)
    }
  },
  expiryOk: {
    color: theme.palette.success.main,
    fontWeight: 500
  },
  nowrap: {
    whiteSpace: 'nowrap'
  },
  mobileList: {
    padding: theme.spacing(1.5)
  },
  clickableRow: { cursor: 'pointer' },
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
  registry,
  departments,
  positions,
  drivers,
  filteredDrivers,
  factories,
  filters,
  statusCounts,
  onChangeFilter,
  selectedIds,
  onSelectOne,
  onSelectAll,
  onResetFilters,
  sortKey,
  sortDirection,
  canSort,
  onSort,
  canReadSensitive,
  documentLoading,
  onOpenDocument,
  onOpenHistory,
  canEdit,
  canDelete,
  onView,
  onEdit,
  onDelete,
  refreshPermissions,
  onRfidSaved,
  ...rest
}) {
  const classes = useStyles();
  const [menu, setMenu] = useState(null);
  const rowHint = recordActionHint({ canEdit, canDelete });
  const openMenu = (event, driver) => {
    if (!driver.CODE || isInteractiveClick(event)) return;
    setMenu({ driver, position: menuPosition(event) });
  };
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [qrCode, setQrCode] = useState(null);
  const [rfidDriver, setRfidDriver] = useState(null);
  const config = REGISTRIES[registry] || REGISTRIES.driver;
  const isEmployee = config.id === 'employee';
  const detailPath = (driver) => `${config.basePath}/${driver.CODE}`;
  // Employees have no vehicle or customer, so they show department, position and start date.
  let emptyColSpan = isEmployee ? 8 : 10;
  if (canReadSensitive) emptyColSpan += 7;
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

  const renderExpiringDocuments = (driver) => {
    const documents = getExpiringDriverDocuments(driver);
    if (documents.length === 0) {
      return <Typography variant="body2" className={classes.expiryOk}>ปกติ</Typography>;
    }
    return documents.map(({ label, status }) => (
      <Box className={classes.expiryItem} key={label}>
        <Typography variant="caption" color="textSecondary" component="div">{label}</Typography>
        <ExpiryBadge status={status} />
      </Box>
    ));
  };

  const renderQrButton = (driver) => (
    <Tooltip title={<TooltipText>QR Code รหัสพนักงาน</TooltipText>}>
      <IconButton
        size="small"
        color="primary"
        aria-label={`QR Code รหัสพนักงาน ${driver.EMPLOYEE_CODE}`}
        onClick={() => setQrCode(driver.EMPLOYEE_CODE)}
      >
        <CropFreeIcon />
      </IconButton>
    </Tooltip>
  );

  const renderRfid = (driver) => {
    const rfid = String(driver.RFID || '').trim();
    const emptyHint = canEdit ? 'เพิ่ม RFID' : 'ไม่มี RFID ในระบบ';
    return (
      <Tooltip title={<TooltipText>{rfid ? `RFID ${rfid}` : emptyHint}</TooltipText>}>
        <span data-row-control>
          <IconButton
            size="small"
            color="primary"
            aria-label={rfid ? `RFID ${rfid}` : `${canEdit ? 'เพิ่ม' : 'ไม่มี'} RFID ${driver.EMPLOYEE_CODE}`}
            disabled={!rfid && !canEdit}
            onClick={() => setRfidDriver(driver)}
          >
            <FingerprintOutlinedIcon />
          </IconButton>
        </span>
      </Tooltip>
    );
  };

  const renderDocumentButton = (driver, column) => {
    const isHistory = column.type === 'history';
    const unavailable = !isHistory && !String(driver[column.field] || '').trim();
    let title = isHistory ? `ออก${column.title}` : `ดู${column.title}`;
    if (unavailable) title = `ไม่มี${column.title}ในระบบ`;
    let icon = DOCUMENT_ICONS[column.type];
    if (documentLoading === `${driver.CODE}:${column.type}`) icon = <CircularProgress size={24} />;
    return (
      <Tooltip title={<TooltipText>{title}</TooltipText>} key={column.type}>
        <span data-row-control>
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
        registry={config.id}
        departments={departments}
        positions={positions}
        filters={filters}
        statusCounts={statusCounts}
        factories={factories}
        selectedCount={selectedIds.length}
        filteredCount={filteredDrivers.length}
        onChangeFilter={onChangeFilter}
        onResetFilters={onResetFilters}
        sortKey={sortKey}
        sortDirection={sortDirection}
        canSort={canSort}
        onSort={onSort}
        canReadSensitive={canReadSensitive}
      />

      <Divider />

      <Hidden smDown>
        <Box className={classes.tableWrapper}>
          <Table className={canReadSensitive ? classes.sensitiveTable : classes.table}>
            <TableHead className={classes.tableHead}>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    color="primary"
                    checked={selectedAll}
                    indeterminate={selectedAllSome}
                    onChange={(e) => handleToggleAllFiltered(e.target.checked)}
                  />
                </TableCell>
                <TableCell>รูป</TableCell>
                <TableCell>{config.nameHeader}</TableCell>
                {canReadSensitive && <TableCell align="center">QRCode</TableCell>}
                {canReadSensitive && <TableCell align="center">RFID</TableCell>}
                {isEmployee ? (
                  <>
                    <TableCell>แผนก</TableCell>
                    <TableCell>ตำแหน่ง</TableCell>
                    <TableCell>เบอร์ติดต่อ</TableCell>
                    <TableCell>วันที่เริ่มงาน</TableCell>
                  </>
                ) : (
                  <>
                    <TableCell className={classes.vehicleCodeColumn}>เบอร์รถ</TableCell>
                    <TableCell className={classes.registrationPlateColumn}>ทะเบียนรถ</TableCell>
                    <TableCell>บริษัทวิ่งงาน</TableCell>
                    <TableCell>เบอร์ติดต่อ</TableCell>
                    <TableCell>เอกสารใกล้หมดอายุ</TableCell>
                    <TableCell>ตรวจสุขภาพล่าสุด</TableCell>
                  </>
                )}
                {canReadSensitive && DRIVER_DOCUMENT_COLUMNS.map((column) => (
                  <TableCell align="center" key={column.type}>
                    {/* Two unbreakable lines so narrow columns never split a word. */}
                    <span className={classes.documentHeaderLine}>เอกสาร</span>
                    <span className={classes.documentHeaderLine}>
                      {column.label.replace(/^เอกสาร/, '')}
                    </span>
                  </TableCell>
                ))}
                <TableCell>อัปเดตล่าสุด</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {paginatedDrivers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={emptyColSpan} align="center">
                    <Box py={4}>
                      <Typography variant="body2" color="textSecondary">
                        {config.emptyText}
                      </Typography>
                    </Box>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedDrivers.map((driver) => {
                  const isSelected = selectedIds.includes(driver.EMPLOYEE_CODE);
                  const fullName = driver.FULL_NAME || buildFullName(driver);
                  const customerName = driver.CUSTOMER_SHORT_NAME
                  || driver.CUSTOMER_FULL_NAME
                  || driver.M_CUSTOMER
                  || '-';
                  const vehicles = Array.isArray(driver.vehicles) ? driver.vehicles : [];

                  return (
                    <CursorTooltip title={rowHint} key={driver.CODE}>
                      <TableRow
                        hover
                        selected={isSelected}
                        className={classes.clickableRow}
                        onClick={(event) => openMenu(event, driver)}
                      >
                        <TableCell padding="checkbox">
                          <Checkbox
                            color="primary"
                            checked={isSelected}
                            onChange={() => onSelectOne(driver.EMPLOYEE_CODE)}
                          />
                        </TableCell>

                        <TableCell>
                          <DriverPhoto
                            className={classes.photo}
                            reference={driver.PROFILEIMAGE_NAME}
                            registry={config.id}
                            name={fullName}
                          />
                        </TableCell>

                        <TableCell>
                          <Typography
                            variant="subtitle2"
                            color="textPrimary"
                            noWrap
                          >
                            {fullName}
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

                        {canReadSensitive && (
                        <TableCell align="center">{renderQrButton(driver)}</TableCell>
                        )}
                        {canReadSensitive && <TableCell align="center">{renderRfid(driver)}</TableCell>}

                        {isEmployee ? (
                          <>
                            <TableCell>{driver.DEPT || '-'}</TableCell>
                            <TableCell>{driver.POSIT || '-'}</TableCell>
                            <TableCell className={classes.nowrap}>{driver.TEL || '-'}</TableCell>
                            <TableCell className={classes.nowrap}>
                              {displayDate(driver.REGISTOR)}
                            </TableCell>
                          </>
                        ) : (
                          <>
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

                            <TableCell>{customerName}</TableCell>

                            <TableCell className={classes.nowrap}>{driver.TEL || '-'}</TableCell>

                            <TableCell>{renderExpiringDocuments(driver)}</TableCell>

                            <TableCell>{displayDate(driver.HEALTHCHECKUP_DATE)}</TableCell>
                          </>
                        )}

                        {canReadSensitive && DRIVER_DOCUMENT_COLUMNS.map((column) => (
                          <TableCell align="center" key={column.type}>
                            {renderDocumentButton(driver, column)}
                          </TableCell>
                        ))}

                        <TableCell>
                          <Typography variant="caption" color="textSecondary">
                            {displayDate(driver.UDATE)}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    </CursorTooltip>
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
            <Typography variant="subtitle2">{config.listLabel}</Typography>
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
                {config.emptyText}
              </Typography>
            </Box>
          ) : paginatedDrivers.map((driver) => {
            const isSelected = selectedIds.includes(driver.EMPLOYEE_CODE);
            const fullName = driver.FULL_NAME || buildFullName(driver);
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
              ...(canReadSensitive ? [
                ['QRCode', renderQrButton(driver)],
                ['RFID', renderRfid(driver)]
              ] : []),
              ...(isEmployee ? [
                ['แผนก', driver.DEPT || '-'],
                ['ตำแหน่ง', driver.POSIT || '-'],
                ['เบอร์ติดต่อ', driver.TEL || '-'],
                ['วันที่เริ่มงาน', displayDate(driver.REGISTOR)]
              ] : [
                ['เบอร์รถ / ทะเบียนรถ', vehicleDetails],
                ['บริษัทวิ่งงาน', customerName],
                ['เบอร์ติดต่อ', driver.TEL || '-'],
                ['เอกสารใกล้หมดอายุ', renderExpiringDocuments(driver)],
                ['ตรวจสุขภาพล่าสุด', displayDate(driver.HEALTHCHECKUP_DATE)]
              ]),
              ...(canReadSensitive ? DRIVER_DOCUMENT_COLUMNS.map((column) => [
                column.label,
                renderDocumentButton(driver, column)
              ]) : []),
              ['อัปเดตล่าสุด', displayDate(driver.UDATE)]
            ];

            return (
              <Card
                className={classes.mobileDriverCard}
                key={driver.CODE}
                onClick={(event) => openMenu(event, driver)}
              >
                <Box className={classes.mobileDriverHeader}>
                  <Checkbox
                    color="primary"
                    checked={isSelected}
                    onChange={() => onSelectOne(driver.EMPLOYEE_CODE)}
                    inputProps={{
                      'aria-label': `เลือกพนักงาน ${driver.EMPLOYEE_CODE}`
                    }}
                  />
                  <Box mr={1.5}>
                    <DriverPhoto
                      className={classes.photo}
                      reference={driver.PROFILEIMAGE_NAME}
                      registry={config.id}
                      name={fullName}
                    />
                  </Box>
                  <Box flexGrow={1} minWidth={0}>
                    <Typography variant="subtitle2">
                      {fullName}
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      รหัส:
                      {' '}
                      {driver.EMPLOYEE_CODE}
                      {driver.POSIT ? ` (${driver.POSIT})` : ''}
                    </Typography>
                  </Box>
                  <Tooltip title={<TooltipText>ดูรายละเอียดฉบับเต็ม / Export PDF</TooltipText>}>
                    <IconButton
                      component={RouterLink}
                      to={detailPath(driver)}
                      size="small"
                      disabled={!driver.CODE}
                      aria-label={`ดูรายละเอียดพนักงาน ${driver.EMPLOYEE_CODE}`}
                    >
                      <EyeIcon size={24} />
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

      {canReadSensitive && <DriverQrDialog code={qrCode} onClose={() => setQrCode(null)} />}
      {canReadSensitive && (
        <DriverRfidDialog
          driver={rfidDriver}
          registry={config.id}
          canEdit={canEdit}
          refreshPermissions={refreshPermissions}
          onClose={() => setRfidDriver(null)}
          onSaved={(code, rfid) => {
            setRfidDriver(null);
            onRfidSaved(code, rfid);
          }}
        />
      )}
      <RecordActionMenu
        position={menu && menu.position}
        onClose={() => setMenu(null)}
        onView={() => onView(menu.driver)}
        onEdit={canEdit ? () => onEdit(menu.driver) : undefined}
        onDelete={canDelete ? () => onDelete(menu.driver) : undefined}
      />
    </Card>
  );
}

Results.propTypes = {
  className: PropTypes.string,
  registry: PropTypes.oneOf(['driver', 'employee']),
  departments: PropTypes.arrayOf(PropTypes.string),
  positions: PropTypes.arrayOf(PropTypes.string),
  drivers: PropTypes.array.isRequired,
  filteredDrivers: PropTypes.array.isRequired,
  factories: PropTypes.array.isRequired,
  filters: PropTypes.object.isRequired,
  statusCounts: PropTypes.object,
  onChangeFilter: PropTypes.func.isRequired,
  selectedIds: PropTypes.array.isRequired,
  onSelectOne: PropTypes.func.isRequired,
  onSelectAll: PropTypes.func.isRequired,
  onResetFilters: PropTypes.func.isRequired,
  sortKey: PropTypes.oneOf(['employee', 'vehicle']),
  sortDirection: PropTypes.oneOf(['asc', 'desc']),
  canSort: PropTypes.bool,
  onSort: PropTypes.func,
  canReadSensitive: PropTypes.bool,
  documentLoading: PropTypes.string,
  onOpenDocument: PropTypes.func,
  onOpenHistory: PropTypes.func,
  canEdit: PropTypes.bool,
  canDelete: PropTypes.bool,
  onView: PropTypes.func,
  onEdit: PropTypes.func,
  onDelete: PropTypes.func,
  refreshPermissions: PropTypes.func,
  onRfidSaved: PropTypes.func
};

export default Results;
