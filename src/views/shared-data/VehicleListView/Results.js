import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Card, Checkbox, CircularProgress, Hidden, IconButton, Table, TableBody, TableCell,
  TableHead, TablePagination, TableRow, Tooltip, Typography, makeStyles
} from '@material-ui/core';
import { Edit2 as EditIcon, Eye as EyeIcon } from 'react-feather';
import DescriptionOutlinedIcon from '@material-ui/icons/DescriptionOutlined';
import { evaluateExpiryDate, ExpiryBadge } from 'src/utils/expiryDate';
import { formatDateToAD } from 'src/utils/dateConverter';
import { hasPermission } from 'src/utils/permissions';
import RecordActionMenu, {
  CursorTooltip, isInteractiveClick, menuPosition, recordActionHint, TooltipText
} from 'src/components/RecordActionMenu';
import FilterBar from './FilterBar';

export const VEHICLE_DOCUMENT_COLUMNS = [
  { type: 'registration', label: 'ทะเบียนรถ', title: 'เอกสารทะเบียนรถ' },
  { type: 'insurance', label: 'ประกันภัย', title: 'เอกสารประกันภัย' },
  { type: 'act', label: 'พ.ร.บ.', title: 'เอกสาร พ.ร.บ.' },
  { type: 'tax', label: 'ภาษี', title: 'เอกสารภาษี' }
];

const useStyles = makeStyles((theme) => ({
  root: { overflow: 'hidden', borderRadius: 16 },
  tableWrapper: { width: '100%', overflowX: 'auto' },
  table: {
    width: '100%',
    tableLayout: 'fixed',
    '& .MuiTableCell-root:not(.MuiTableCell-paddingCheckbox)': {
      paddingLeft: theme.spacing(1),
      paddingRight: theme.spacing(1)
    }
  },
  header: {
    backgroundColor: '#F2F8FA',
    '& .MuiTableCell-head': {
      color: theme.palette.primary.main,
      fontWeight: 700,
      paddingTop: theme.spacing(1.5),
      paddingBottom: theme.spacing(1.5)
    }
  },
  primaryText: {
    color: theme.palette.text.primary, fontWeight: 400, lineHeight: 1.4, overflowWrap: 'anywhere'
  },
  secondaryText: {
    color: theme.palette.text.secondary,
    fontSize: 12,
    lineHeight: 1.4,
    marginTop: 3,
    overflowWrap: 'anywhere'
  },
  updatedText: {
    color: theme.palette.text.secondary, fontWeight: 400, fontSize: 12, lineHeight: 1.4
  },
  driverCell: { overflowWrap: 'anywhere' },
  ownerCell: { overflowWrap: 'anywhere' },
  plateCell: { overflowWrap: 'anywhere' },
  expiryCell: { overflowWrap: 'anywhere' },
  updatedCell: { overflowWrap: 'anywhere' },
  plate: {
    width: 136,
    maxWidth: '100%',
    boxSizing: 'border-box',
    border: `2px solid ${theme.palette.text.primary}`,
    borderRadius: 7,
    backgroundColor: '#fff',
    padding: theme.spacing(0.5, 0.75),
    textAlign: 'center'
  },
  plateNumber: { fontWeight: 700, lineHeight: 1.25, overflowWrap: 'anywhere' },
  province: { color: theme.palette.primary.dark, fontSize: 11, lineHeight: 1.25 },
  mobileList: { padding: theme.spacing(1.5) },
  mobileCard: { marginBottom: theme.spacing(1.5) },
  mobileHeader: { display: 'flex', alignItems: 'center', padding: theme.spacing(1) },
  mobileRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: theme.spacing(1, 1.5),
    '&:nth-of-type(even)': { backgroundColor: theme.palette.action.hover }
  },
  mobileLabel: { color: theme.palette.text.secondary, flex: '0 0 42%', paddingRight: theme.spacing(1) },
  mobileValue: { textAlign: 'right', overflowWrap: 'anywhere' },
  actions: { whiteSpace: 'nowrap' },
  clickableRow: { cursor: 'pointer' },
  documentHeaderLine: { display: 'block', whiteSpace: 'nowrap' }
}));

const formatDate = (value, preserveTime = false) => formatDateToAD(value, { preserveTime });

export function PrimarySecondary({ primary, secondary }) {
  const classes = useStyles();
  return (
    <Box>
      <Typography component="div" variant="body2" className={classes.primaryText}>{primary || '-'}</Typography>
      <Typography component="div" className={classes.secondaryText}>{secondary || '-'}</Typography>
    </Box>
  );
}

PrimarySecondary.propTypes = { primary: PropTypes.node, secondary: PropTypes.node };

function UpdatedAt({ value }) {
  const classes = useStyles();
  const formatted = formatDate(value, true);
  const [date, time] = formatted.split(' ');
  return (
    <Box>
      <Typography component="div" className={classes.updatedText}>{date}</Typography>
      {time && <Typography component="div" className={classes.updatedText}>{time}</Typography>}
    </Box>
  );
}

UpdatedAt.propTypes = { value: PropTypes.string };

export function RegistrationPlate({ vehicle, className }) {
  const classes = useStyles();
  return (
    <Box className={`${classes.plate} ${className || ''}`}>
      <Typography className={classes.plateNumber} variant="body2" component="div">
        {vehicle.VH_REGIS_PLATE || '-'}
      </Typography>
      {vehicle.VH_REGIS_PROVINCE && (
        <Typography className={classes.province} variant="caption" component="div">
          {vehicle.VH_REGIS_PROVINCE}
        </Typography>
      )}
    </Box>
  );
}

RegistrationPlate.propTypes = {
  vehicle: PropTypes.shape({
    VH_REGIS_PLATE: PropTypes.string,
    VH_REGIS_PROVINCE: PropTypes.string
  }).isRequired,
  className: PropTypes.string
};

function VehicleActions({
  vehicle, actualUser, profileReady, onView, onEdit
}) {
  const hasAuthenticatedProfile = profileReady && Boolean(actualUser);
  const canEdit = hasAuthenticatedProfile
    && hasPermission(actualUser.permissions, 'vehicle.update');
  return (
    <Box display="flex" justifyContent="flex-end" className="vehicle-actions">
      {canEdit && (
        <Tooltip title={<TooltipText>Edit vehicle</TooltipText>}>
          <IconButton size="small" onClick={() => onEdit(vehicle)} aria-label="Edit vehicle">
            <EditIcon size={24} />
          </IconButton>
        </Tooltip>
      )}
      {hasAuthenticatedProfile && (
        <Tooltip title={<TooltipText>View vehicle details</TooltipText>}>
          <IconButton size="small" onClick={() => onView(vehicle)} aria-label="View vehicle details">
            <EyeIcon size={24} />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
}

VehicleActions.propTypes = {
  actualUser: PropTypes.shape({
    role: PropTypes.string,
    permissions: PropTypes.arrayOf(PropTypes.string)
  }),
  profileReady: PropTypes.bool.isRequired,
  vehicle: PropTypes.object.isRequired,
  onView: PropTypes.func,
  onEdit: PropTypes.func
};
function VehicleResults({
  vehicles, selectedIds, onToggleOne, onToggleCurrentPage, page, rowsPerPage,
  total, onPageChange, onRowsPerPageChange, filters, keyword, customers, gpsOptions,
  vehicleTypes, taxStatusOptions, statusCounts,
  selectedCount, onKeywordChange, onFilterChange, onClearFilters,
  isLoading, actualUser, profileReady, onViewVehicle, onEditVehicle, onDeleteVehicle,
  documentLoading, onOpenDocument
}) {
  const [menu, setMenu] = useState(null);
  const signedIn = profileReady && Boolean(actualUser);
  const canEdit = signedIn && hasPermission(actualUser.permissions, 'vehicle.update');
  const canDelete = signedIn && hasPermission(actualUser.permissions, 'vehicle.delete');
  const rowHint = recordActionHint({ canEdit, canDelete });
  const openMenu = (event, vehicle) => {
    if (!signedIn || isInteractiveClick(event)) return;
    setMenu({ vehicle, position: menuPosition(event) });
  };
  const classes = useStyles();
  const canViewDocuments = profileReady && Boolean(actualUser)
    && hasPermission(actualUser.permissions, 'vehicle.document.read');
  const documentColumns = canViewDocuments ? VEHICLE_DOCUMENT_COLUMNS : [];
  // Document columns get pixel widths so the table scrolls sideways instead of squeezing.
  const columnWidths = canViewDocuments
    ? [['select', '60px'], ['company', '200px'], ['driver', '180px'], ['plate', '230px'],
      ['owner', '240px'], ['tax', '140px'], ['act', '140px'], ['insurance', '140px'],
      ...VEHICLE_DOCUMENT_COLUMNS.map(({ type }) => [`document-${type}`, '100px']),
      ['updated', '110px']]
    : [['select', '4%'], ['company', '14%'], ['driver', '13%'], ['plate', '16%'], ['owner', '16%'],
      ['tax', '10%'], ['act', '10%'], ['insurance', '10%'], ['updated', '7%']];
  const tableMinWidth = canViewDocuments
    ? columnWidths.reduce((sum, [, width]) => sum + parseInt(width, 10), 0)
    : undefined;
  const pageIds = vehicles.map((vehicle) => vehicle.ID);
  const selectedPageCount = pageIds.filter((id) => selectedIds.includes(id)).length;
  const selectAll = pageIds.length > 0 && selectedPageCount === pageIds.length;
  const selectSome = selectedPageCount > 0 && !selectAll;
  let emptyMessage = 'ไม่พบข้อมูลในหน้านี้';
  if (isLoading) emptyMessage = 'กำลังโหลดข้อมูลยานพาหนะ…';
  else if (total === 0) emptyMessage = 'ไม่พบข้อมูลยานพาหนะตามเงื่อนไขที่เลือก';

  const renderDocumentButton = (vehicle, column) => {
    const available = Boolean(vehicle.DOCUMENTS && vehicle.DOCUMENTS[column.type]);
    const title = available ? `ดู${column.title}` : `ไม่มี${column.title}ในระบบ`;
    return (
      <Tooltip title={<TooltipText>{title}</TooltipText>} key={column.type}>
        <span data-row-control>
          <IconButton
            size="small"
            color="primary"
            aria-label={`${title} ${vehicle.VH_CODE || vehicle.ID}`}
            disabled={!available || Boolean(documentLoading)}
            onClick={() => onOpenDocument(vehicle, column.type)}
          >
            {documentLoading === `${vehicle.ID}:${column.type}`
              ? <CircularProgress size={24} />
              : <DescriptionOutlinedIcon />}
          </IconButton>
        </span>
      </Tooltip>
    );
  };

  const renderActions = (vehicle) => (
    <VehicleActions
      vehicle={vehicle}
      actualUser={actualUser}
      profileReady={profileReady}
      onView={onViewVehicle}
      onEdit={onEditVehicle}
    />
  );

  return (
    <Card className={classes.root} elevation={0}>
      <FilterBar
        keyword={keyword}
        filters={filters}
        vehicleTypes={vehicleTypes}
        customers={customers}
        gpsOptions={gpsOptions}
        taxStatusOptions={taxStatusOptions}
        statusCounts={statusCounts}
        total={total}
        visibleCount={vehicles.length}
        selectedCount={selectedCount}
        onKeywordChange={onKeywordChange}
        onFilterChange={onFilterChange}
        onClear={onClearFilters}
      />

      <Hidden smDown>
        <Box className={classes.tableWrapper}>
          <Table className={classes.table} style={{ minWidth: tableMinWidth }}>
            <colgroup>
              {columnWidths.map(([name, width]) => (
                <col key={name} style={{ width }} />
              ))}
            </colgroup>
            <TableHead>
              <TableRow className={classes.header}>
                <TableCell padding="checkbox">
                  <Checkbox
                    color="primary"
                    checked={selectAll}
                    indeterminate={selectSome}
                    onChange={(event) => onToggleCurrentPage(pageIds, event.target.checked)}
                    inputProps={{ 'aria-label': 'Select vehicles on this page' }}
                  />
                </TableCell>
                <TableCell className={classes.vehicleCompanyCell}>
                  เบอร์รถ /
                  <br />
                  บริษัทที่วิ่งงาน
                </TableCell>
                <TableCell className={classes.driverCell}>ชื่อ พขร.</TableCell>
                <TableCell className={classes.plateCell}>ทะเบียนรถ / GPS</TableCell>
                <TableCell className={classes.ownerCell}>เจ้าของ / ประเภทรถ</TableCell>
                <TableCell className={classes.expiryCell}>
                  วันหมดอายุ
                  <br />
                  ป้ายทะเบียนภาษี
                </TableCell>
                <TableCell className={classes.expiryCell}>
                  วันหมดอายุ
                  <br />
                  พ.ร.บ.
                </TableCell>
                <TableCell className={classes.expiryCell}>
                  วันหมดอายุ
                  <br />
                  ประกัน
                </TableCell>
                {documentColumns.map((column) => (
                  <TableCell key={column.type} align="center">
                    <span className={classes.documentHeaderLine}>เอกสาร</span>
                    <span className={classes.documentHeaderLine}>{column.label}</span>
                  </TableCell>
                ))}
                <TableCell className={classes.updatedCell}>อัปเดตล่าสุด</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {vehicles.length === 0 ? (
                <TableRow><TableCell colSpan={columnWidths.length} align="center"><Box py={4}>{emptyMessage}</Box></TableCell></TableRow>
              ) : vehicles.map((vehicle) => (
                <CursorTooltip title={rowHint} key={vehicle.ID}>
                  <TableRow
                    hover
                    className={classes.clickableRow}
                    onClick={(event) => openMenu(event, vehicle)}
                  >
                    <TableCell padding="checkbox">
                      <Checkbox
                        color="primary"
                        checked={selectedIds.includes(vehicle.ID)}
                        onChange={() => onToggleOne(vehicle.ID)}
                        inputProps={{ 'aria-label': `Select vehicle ${vehicle.VH_CODE || vehicle.ID}` }}
                      />
                    </TableCell>
                    <TableCell className={classes.vehicleCompanyCell}>
                      <PrimarySecondary
                        primary={vehicle.VH_CODE}
                        secondary={vehicle.CUSTOMER_SHORT_NAME}
                      />
                    </TableCell>
                    <TableCell className={classes.driverCell}>
                      <Typography className={classes.primaryText}>{vehicle.DRIVER_NAME || '-'}</Typography>
                    </TableCell>
                    <TableCell className={classes.plateCell}>
                      <RegistrationPlate vehicle={vehicle} />
                      <Typography component="div" className={classes.secondaryText}>
                        GPS:
                        {' '}
                        {vehicle.VH_GPS || '-'}
                      </Typography>
                    </TableCell>
                    <TableCell className={classes.ownerCell}>
                      <PrimarySecondary primary={vehicle.OWNER_NAME} secondary={vehicle.VH_TYPE} />
                    </TableCell>
                    <TableCell className={classes.expiryCell}>
                      <ExpiryBadge status={evaluateExpiryDate(vehicle.TAX_EXP_DATE)} />
                    </TableCell>
                    <TableCell className={classes.expiryCell}>
                      <ExpiryBadge status={evaluateExpiryDate(vehicle.ACT_EXP_DATE)} />
                    </TableCell>
                    <TableCell className={classes.expiryCell}>
                      <ExpiryBadge status={evaluateExpiryDate(vehicle.INRC_EXP_DATE)} />
                    </TableCell>
                    {documentColumns.map((column) => (
                      <TableCell key={column.type} align="center">
                        {renderDocumentButton(vehicle, column)}
                      </TableCell>
                    ))}
                    <TableCell className={classes.updatedCell}>
                      <UpdatedAt value={vehicle.UDATE} />
                    </TableCell>
                  </TableRow>
                </CursorTooltip>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Hidden>
      <Hidden mdUp>
        <Box className={classes.mobileList}>
          <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
            <Typography variant="subtitle2">รายการยานพาหนะ</Typography>
            <Box display="flex" alignItems="center">
              <Typography variant="caption" color="textSecondary">เลือกหน้านี้</Typography>
              <Checkbox
                color="primary"
                checked={selectAll}
                indeterminate={selectSome}
                onChange={(event) => onToggleCurrentPage(pageIds, event.target.checked)}
                inputProps={{ 'aria-label': 'Select vehicles on this page' }}
              />
            </Box>
          </Box>
          {vehicles.length === 0 ? (
            <Box py={4} textAlign="center"><Typography color="textSecondary">{emptyMessage}</Typography></Box>
          ) : vehicles.map((vehicle) => (
            <Card
              className={classes.mobileCard}
              key={vehicle.ID}
              onClick={(event) => openMenu(event, vehicle)}
            >
              <Box className={classes.mobileHeader}>
                <Checkbox
                  color="primary"
                  checked={selectedIds.includes(vehicle.ID)}
                  onChange={() => onToggleOne(vehicle.ID)}
                  inputProps={{ 'aria-label': `Select vehicle ${vehicle.VH_CODE || vehicle.ID}` }}
                />
                <Box flexGrow={1} minWidth={0}>
                  <Typography variant="subtitle2">{vehicle.VH_CODE || '-'}</Typography>
                  <Typography variant="caption" color="textSecondary">{vehicle.VH_TYPE || '-'}</Typography>
                </Box>
                {renderActions(vehicle)}
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>ทะเบียนรถ</Typography>
                <RegistrationPlate vehicle={vehicle} />
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>GPS</Typography>
                <Typography className={classes.mobileValue}>{vehicle.VH_GPS || '-'}</Typography>
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>บริษัทวิ่งงาน</Typography>
                <Typography className={classes.mobileValue}>{vehicle.CUSTOMER_SHORT_NAME || '-'}</Typography>
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>เจ้าของรถ</Typography>
                <Typography className={classes.mobileValue}>{vehicle.OWNER_NAME || '-'}</Typography>
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>ผู้ขับรถ</Typography>
                <Typography className={classes.mobileValue}>{vehicle.DRIVER_NAME || '-'}</Typography>
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>
                  วันหมดอายุป้ายทะเบียนภาษี
                </Typography>
                <Typography className={classes.mobileValue}>
                  <ExpiryBadge status={evaluateExpiryDate(vehicle.TAX_EXP_DATE)} />
                </Typography>
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>วันหมดอายุ พ.ร.บ.</Typography>
                <Typography className={classes.mobileValue}>
                  <ExpiryBadge status={evaluateExpiryDate(vehicle.ACT_EXP_DATE)} />
                </Typography>
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>วันหมดอายุประกัน</Typography>
                <Typography className={classes.mobileValue}>
                  <ExpiryBadge status={evaluateExpiryDate(vehicle.INRC_EXP_DATE)} />
                </Typography>
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>อัปเดตล่าสุด</Typography>
                <Typography className={classes.mobileValue}>
                  {formatDate(vehicle.UDATE, true)}
                </Typography>
              </Box>
              {documentColumns.map((column) => (
                <Box className={classes.mobileRow} key={column.type}>
                  <Typography className={classes.mobileLabel}>{column.title}</Typography>
                  {renderDocumentButton(vehicle, column)}
                </Box>
              ))}
            </Card>
          ))}
        </Box>
      </Hidden>
      <TablePagination
        component="div"
        count={total}
        page={page}
        rowsPerPage={rowsPerPage}
        onChangePage={onPageChange}
        onChangeRowsPerPage={onRowsPerPageChange}
        rowsPerPageOptions={[10, 25, 50, 100]}
        labelRowsPerPage="แสดงต่อหน้า"
        labelDisplayedRows={({ from, to, count }) => `${from}–${to} จาก ${count}`}
      />
      <RecordActionMenu
        position={menu && menu.position}
        onClose={() => setMenu(null)}
        onView={() => onViewVehicle(menu.vehicle)}
        onEdit={canEdit ? () => onEditVehicle(menu.vehicle) : undefined}
        onDelete={canDelete ? () => onDeleteVehicle(menu.vehicle) : undefined}
      />
    </Card>
  );
}

VehicleResults.propTypes = {
  vehicles: PropTypes.array.isRequired,
  selectedIds: PropTypes.arrayOf(PropTypes.number).isRequired,
  onToggleOne: PropTypes.func.isRequired,
  onToggleCurrentPage: PropTypes.func.isRequired,
  page: PropTypes.number.isRequired,
  rowsPerPage: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  onPageChange: PropTypes.func.isRequired,
  onRowsPerPageChange: PropTypes.func.isRequired,
  filters: PropTypes.object.isRequired,
  keyword: PropTypes.string.isRequired,
  customers: PropTypes.array.isRequired,
  gpsOptions: PropTypes.array.isRequired,
  vehicleTypes: PropTypes.arrayOf(PropTypes.string),
  taxStatusOptions: PropTypes.array,
  statusCounts: PropTypes.object,
  selectedCount: PropTypes.number.isRequired,
  onKeywordChange: PropTypes.func.isRequired,
  onFilterChange: PropTypes.func.isRequired,
  onClearFilters: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  actualUser: PropTypes.shape({
    role: PropTypes.string,
    permissions: PropTypes.arrayOf(PropTypes.string)
  }),
  profileReady: PropTypes.bool.isRequired,
  onViewVehicle: PropTypes.func,
  onEditVehicle: PropTypes.func,
  onDeleteVehicle: PropTypes.func,
  documentLoading: PropTypes.string,
  onOpenDocument: PropTypes.func
};

VehicleResults.defaultProps = {
  isLoading: false,
  actualUser: null,
  vehicleTypes: [],
  taxStatusOptions: [],
  statusCounts: {},
  onViewVehicle: () => {},
  onEditVehicle: () => {},
  onDeleteVehicle: () => {},
  documentLoading: '',
  onOpenDocument: () => {}
};

export default VehicleResults;
