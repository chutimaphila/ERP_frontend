import React from 'react';
import PropTypes from 'prop-types';
import {
  Box, Card, Checkbox, Hidden, IconButton, Table, TableBody, TableCell,
  TableHead, TablePagination, TableRow, Tooltip, Typography, makeStyles
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { Edit2 as EditIcon, Eye as EyeIcon } from 'react-feather';
import { KNOWN_OFFICE_ROLES } from 'src/config/navigation/menuVisibilityPolicy';
import { formatDateToAD } from 'src/utils/dateConverter';
import FilterBar from './FilterBar';

const useStyles = makeStyles((theme) => ({
  root: { overflow: 'hidden', borderRadius: 16 },
  tableWrapper: { width: '100%', overflowX: 'auto', marginTop: theme.spacing(2) },
  table: { minWidth: 1240 },
  header: { backgroundColor: '#F2F8FA', whiteSpace: 'nowrap' },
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
  actions: { whiteSpace: 'nowrap' }
}));

const formatDate = (value, preserveTime = false) => formatDateToAD(value, { preserveTime });

function RegistrationPlate({ vehicle, className }) {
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

function VehicleActions({ actualUser, profileReady }) {
  const isOfficeRole = profileReady && actualUser && KNOWN_OFFICE_ROLES.includes(actualUser.role);
  const canEdit = profileReady && actualUser && actualUser.role === 'Admin';
  return (
    <Box display="flex" justifyContent="flex-end" className="vehicle-actions">
      {canEdit && (
        <Tooltip title="หน้าแก้ไขข้อมูลรถจะพร้อมในระยะถัดไป">
          <span>
            <IconButton size="small" disabled aria-label="แก้ไขข้อมูลรถยังไม่พร้อม">
              <EditIcon size={18} />
            </IconButton>
          </span>
        </Tooltip>
      )}
      {isOfficeRole && (
        <Tooltip title="หน้ารายละเอียดข้อมูลรถจะพร้อมในระยะถัดไป">
          <span>
            <IconButton size="small" disabled aria-label="ดูรายละเอียดรถยังไม่พร้อม">
              <EyeIcon size={18} />
            </IconButton>
          </span>
        </Tooltip>
      )}
    </Box>
  );
}

VehicleActions.propTypes = {
  actualUser: PropTypes.shape({ role: PropTypes.string }),
  profileReady: PropTypes.bool.isRequired
};

function VehicleResults({
  vehicles, selectedIds, onToggleOne, onToggleCurrentPage, page, rowsPerPage,
  total, onPageChange, onRowsPerPageChange, filters, keyword, customers, gpsOptions,
  selectedCount, onKeywordChange, onFilterChange, onClearFilters,
  isLoading, actualUser, profileReady
}) {
  const classes = useStyles();
  const pageIds = vehicles.map((vehicle) => vehicle.ID);
  const selectedPageCount = pageIds.filter((id) => selectedIds.includes(id)).length;
  const selectAll = pageIds.length > 0 && selectedPageCount === pageIds.length;
  const selectSome = selectedPageCount > 0 && !selectAll;
  let emptyMessage = 'ไม่พบข้อมูลในหน้านี้';
  if (isLoading) emptyMessage = 'กำลังโหลดข้อมูลยานพาหนะ…';
  else if (total === 0) emptyMessage = 'ไม่พบข้อมูลยานพาหนะตามเงื่อนไขที่เลือก';

  const renderActions = () => (
    <VehicleActions actualUser={actualUser} profileReady={profileReady} />
  );

  return (
    <Card className={classes.root} elevation={0}>
      <FilterBar
        keyword={keyword}
        filters={filters}
        customers={customers}
        gpsOptions={gpsOptions}
        total={total}
        visibleCount={vehicles.length}
        selectedCount={selectedCount}
        onKeywordChange={onKeywordChange}
        onFilterChange={onFilterChange}
        onClear={onClearFilters}
      />
      <Alert severity="info" icon={false}>
        วันหมดอายุ ACT และประกันไม่มีใน Read API จึงแสดง “-” จนกว่า Backend
        จะเพิ่มข้อมูลทั้งสองรายการ
      </Alert>
      <Hidden smDown>
        <Box className={classes.tableWrapper}>
          <Table className={classes.table}>
            <TableHead>
              <TableRow className={classes.header}>
                <TableCell padding="checkbox">
                  <Checkbox
                    color="primary"
                    checked={selectAll}
                    indeterminate={selectSome}
                    onChange={(event) => onToggleCurrentPage(pageIds, event.target.checked)}
                    inputProps={{ 'aria-label': 'เลือกยานพาหนะในหน้านี้ทั้งหมด' }}
                  />
                </TableCell>
                <TableCell>เบอร์รถ</TableCell>
                <TableCell>ประเภทรถ</TableCell>
                <TableCell>ทะเบียนรถ</TableCell>
                <TableCell>GPS</TableCell>
                <TableCell>บริษัทวิ่งงาน</TableCell>
                <TableCell>เจ้าของรถ</TableCell>
                <TableCell>ผู้ขับรถ</TableCell>
                <TableCell>วันหมดอายุ พ.ร.บ.</TableCell>
                <TableCell>วันหมดอายุประกัน</TableCell>
                <TableCell>อัปเดตล่าสุด</TableCell>
                <TableCell align="right">จัดการ</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {vehicles.length === 0 ? (
                <TableRow><TableCell colSpan={12} align="center"><Box py={4}>{emptyMessage}</Box></TableCell></TableRow>
              ) : vehicles.map((vehicle) => (
                <TableRow hover key={vehicle.ID}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      color="primary"
                      checked={selectedIds.includes(vehicle.ID)}
                      onChange={() => onToggleOne(vehicle.ID)}
                      inputProps={{ 'aria-label': `เลือกยานพาหนะ ${vehicle.VH_CODE || vehicle.ID}` }}
                    />
                  </TableCell>
                  <TableCell>{vehicle.VH_CODE || '-'}</TableCell>
                  <TableCell>{vehicle.VH_TYPE || '-'}</TableCell>
                  <TableCell><RegistrationPlate vehicle={vehicle} /></TableCell>
                  <TableCell>{vehicle.VH_GPS || '-'}</TableCell>
                  <TableCell>{vehicle.CUSTOMER_SHORT_NAME || '-'}</TableCell>
                  <TableCell>{vehicle.OWNER_NAME || '-'}</TableCell>
                  <TableCell>{vehicle.DRIVER_NAME || '-'}</TableCell>
                  <TableCell>-</TableCell>
                  <TableCell>-</TableCell>
                  <TableCell>{formatDate(vehicle.UDATE, true)}</TableCell>
                  <TableCell align="right" className={classes.actions}>{renderActions()}</TableCell>
                </TableRow>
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
                inputProps={{ 'aria-label': 'เลือกยานพาหนะในหน้านี้ทั้งหมด' }}
              />
            </Box>
          </Box>
          {vehicles.length === 0 ? (
            <Box py={4} textAlign="center"><Typography color="textSecondary">{emptyMessage}</Typography></Box>
          ) : vehicles.map((vehicle) => (
            <Card className={classes.mobileCard} key={vehicle.ID}>
              <Box className={classes.mobileHeader}>
                <Checkbox
                  color="primary"
                  checked={selectedIds.includes(vehicle.ID)}
                  onChange={() => onToggleOne(vehicle.ID)}
                  inputProps={{ 'aria-label': `เลือกยานพาหนะ ${vehicle.VH_CODE || vehicle.ID}` }}
                />
                <Box flexGrow={1} minWidth={0}>
                  <Typography variant="subtitle2">{vehicle.VH_CODE || '-'}</Typography>
                  <Typography variant="caption" color="textSecondary">{vehicle.VH_TYPE || '-'}</Typography>
                </Box>
                {renderActions()}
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
                <Typography className={classes.mobileLabel}>วันหมดอายุ พ.ร.บ.</Typography>
                <Typography className={classes.mobileValue}>-</Typography>
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>วันหมดอายุประกัน</Typography>
                <Typography className={classes.mobileValue}>-</Typography>
              </Box>
              <Box className={classes.mobileRow}>
                <Typography className={classes.mobileLabel}>อัปเดตล่าสุด</Typography>
                <Typography className={classes.mobileValue}>
                  {formatDate(vehicle.UDATE, true)}
                </Typography>
              </Box>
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
  selectedCount: PropTypes.number.isRequired,
  onKeywordChange: PropTypes.func.isRequired,
  onFilterChange: PropTypes.func.isRequired,
  onClearFilters: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  actualUser: PropTypes.shape({ role: PropTypes.string }),
  profileReady: PropTypes.bool.isRequired
};

VehicleResults.defaultProps = { isLoading: false, actualUser: null };

export default VehicleResults;
