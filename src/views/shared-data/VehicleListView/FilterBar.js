import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, InputAdornment, ListSubheader, MenuItem, SvgIcon, TextField, Typography,
  makeStyles
} from '@material-ui/core';
import {
  ArrowUp as SortIcon, ArrowDown, RotateCcw as ResetIcon, Search as SearchIcon
} from 'react-feather';
import { expiryOptionContent } from 'src/components/ExpiryCountBadge';

const EXPIRY_OPTIONS = [
  ['EXPIRED', 'หมดอายุแล้ว'], ['EXPIRING_SOON', 'ใกล้หมดอายุ (≤ 30 วัน)'],
  ['VALID', 'ปกติ'], ['MISSING', 'ไม่มีข้อมูล']
];

// The closed field shows the plain label; count badges appear only in the open list.
const expiryLabel = (selected) => (EXPIRY_OPTIONS.find(([value]) => value === selected) || [null, 'ทั้งหมด'])[1];

const useStyles = makeStyles((theme) => ({
  root: {
    padding: theme.spacing(2),
    // Same layout as the employee and driver registries: full-width search, then the filters.
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    alignItems: 'start',
    rowGap: theme.spacing(2),
    border: 0,
    boxShadow: 'none',
    boxSizing: 'border-box',
  },

  group: {
    minWidth: 0,
    width: '100%',
    border: 0,
    borderRadius: 0,
    boxShadow: 'none',
    background: 'transparent',
  },

  // Search
  searchGroup: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    minWidth: 0,
  },

  filterGroup: {
    minWidth: 0,
    width: '100%',
  },

  query: {
    width: '100%',
    maxWidth: '100%',
  },

  queryGroup: {
    width: '100%',
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
  },

  queryHint: {
    marginTop: theme.spacing(0.75),
    color: theme.palette.text.secondary,
    fontSize: theme.typography.pxToRem(11),
    lineHeight: 1.5,
  },

  // Filters
  filterGrid: {
    display: 'grid',
    // 6 per row from lg, 3 on md, 2 on sm, 1 on xs (matches Grid lg=2 md=4 sm=6 xs=12).
    gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
    columnGap: theme.spacing(2),
    rowGap: theme.spacing(2),
    alignItems: 'start',
    width: '100%',
    minWidth: 0,

    [theme.breakpoints.down('md')]: {
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    },

    [theme.breakpoints.down('sm')]: {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    },

    [theme.breakpoints.down('xs')]: {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },

  filterItem: {
    minWidth: 0,
    width: '100%',
    maxWidth: 'none',
    margin: 0,
    // Room for the floating label, so the gap matches the employee and driver filters.
    paddingTop: theme.spacing(1),
    boxSizing: 'border-box',

    // Long labels stay on one line instead of overlapping the field.
    '& .MuiInputLabel-outlined.MuiInputLabel-shrink': {
      maxWidth: 'calc(133% - 32px)',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    },

    // Force Material-UI controls to fill the grid column
    '& .MuiFormControl-root': {
      width: '100%',
      maxWidth: 'none',
    },

    '& .MuiInputBase-root': {
      width: '100%',
      boxSizing: 'border-box',
    },

    '& .MuiOutlinedInput-root': {
      width: '100%',
    },
  },


  field: {
    display: 'block',
    minWidth: 0,
    width: '100%',
    maxWidth: 'none',
    boxSizing: 'border-box',
  },

  customerSearch: {
    backgroundColor: theme.palette.background.paper,
    paddingTop: theme.spacing(1),
    paddingBottom: theme.spacing(1),
  },

  menuPaper: {
    maxHeight: 340,
  },

  // Summary
  summaryGroup: {
    display: 'flex',
    gridColumn: '1 / -1',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',

    columnGap: theme.spacing(2),
    rowGap: theme.spacing(1),

    width: 'calc(100% + 32px)',
    minWidth: 0,

    marginLeft: -theme.spacing(2),
    marginRight: -theme.spacing(2),
    marginTop: theme.spacing(1.5),

    padding: theme.spacing(1.5, 2),
    boxSizing: 'border-box',

    border: 0,
    borderTop: `1px solid ${theme.palette.divider}`,

    [theme.breakpoints.down('sm')]: {
      width: 'calc(100% + 32px)',
      padding: theme.spacing(1.5, 2),
      rowGap: theme.spacing(1.5),
    },
  },

  summaryActions: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    // Child margins instead of flex gap, which does not render for some users.
    '& > * + *': { marginLeft: theme.spacing(1) },

    [theme.breakpoints.down('sm')]: {
      width: '100%',
      justifyContent: 'flex-end',
    },
  },

  summaryText: {
    margin: 0,
    fontSize: theme.typography.pxToRem(11),
    lineHeight: 1.5,

    [theme.breakpoints.down('sm')]: {
      width: 'auto',
      textAlign: 'right',
    },
  },

  clearButton: {
    flexShrink: 0,
  },

  // Same highlight as the active sort button on the driver list.
  sortButton: {
    flexShrink: 0,
    backgroundColor: '#E3F2FD',
    '&:hover': { backgroundColor: '#BBDEFB' },
  },
}));


function FilterBar({
  keyword, filters, vehicleTypes, customers, gpsOptions, statusCounts,
  total, visibleCount, selectedCount,
  onKeywordChange, onFilterChange, onClear
}) {
  const classes = useStyles();
  const [customerSearch, setCustomerSearch] = useState('');
  const matchingCustomers = useMemo(() => {
    const query = customerSearch.trim().toLowerCase();
    const sorted = [...customers].sort((a, b) => (
      String(a.label || '').localeCompare(String(b.label || ''), 'th', { sensitivity: 'base' })
    ));
    return query
      ? sorted.filter((option) => String(option.label || '').toLowerCase().includes(query))
      : sorted;
  }, [customerSearch, customers]);
  const hasFilters = Boolean(keyword.trim())
    || filters.customer !== 'ALL'
    || filters.gps !== 'ALL'
    || filters.taxStatus !== 'ALL' || Boolean(filters.vehicleType)
    || (filters.sort || 'asc') !== 'asc' || (filters.actStatus || 'ALL') !== 'ALL'
    || (filters.insuranceStatus || 'ALL') !== 'ALL';

  return (
    <Box className={classes.root}>
      <Box
        className={`${classes.group} ${classes.searchGroup}`}
        data-testid="vehicle-search-group"
      >
        <Box className={classes.queryGroup}>
          <TextField
            className={classes.query}
            size="small"
            variant="outlined"
            value={keyword}
            onChange={(event) => onKeywordChange(event.target.value)}
            placeholder="ค้นหายานพาหนะ..."
            inputProps={{
              'aria-label': 'ค้นหายานพาหนะ',
              maxLength: 100,
              'data-testid': 'vehicle-search-field'
            }}
            // Material UI distinguishes inputProps from InputProps by case.
            // eslint-disable-next-line react/jsx-no-duplicate-props
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SvgIcon fontSize="small"><SearchIcon /></SvgIcon>
                </InputAdornment>
              )
            }}
          />
          <Typography className={classes.queryHint} variant="caption">
            ค้นหาจากเบอร์รถ ทะเบียนรถ ผู้ขับรถ หรือเจ้าของรถ
          </Typography>
        </Box>
      </Box>

      <Box className={`${classes.group} ${classes.filterGroup}`} data-testid="vehicle-filter-group">
        <Box className={classes.filterGrid}>
          <Box className={classes.filterItem}>
            <TextField
              select
              size="small"
              variant="outlined"
              label="บริษัทที่วิ่งงาน"
              InputLabelProps={{ shrink: true }}
              className={classes.field}
              value={filters.customer}
              onChange={(event) => onFilterChange('customer', event.target.value)}
              SelectProps={{
                MenuProps: {
                  PaperProps: { className: classes.menuPaper },
                  onExited: () => setCustomerSearch('')
                }
              }}
            >
              <ListSubheader
                className={classes.customerSearch}
                disableSticky
                onClick={(event) => event.stopPropagation()}
              >
                <TextField
                  size="small"
                  fullWidth
                  variant="outlined"
                  placeholder="ค้นหาลูกค้า..."
                  value={customerSearch}
                  onChange={(event) => setCustomerSearch(event.target.value)}
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                  inputProps={{ 'aria-label': 'ค้นหาชื่อลูกค้า' }}
                />
              </ListSubheader>
              <MenuItem value="ALL">ทั้งหมด</MenuItem>
              {matchingCustomers.length ? matchingCustomers.map((option) => (
                <MenuItem key={option.value} value={option.value}>{option.label || '-'}</MenuItem>
              )) : <MenuItem disabled>ไม่พบลูกค้าที่ค้นหา</MenuItem>}
            </TextField>
          </Box>

          <Box className={classes.filterItem}>
            <TextField
              select
              size="small"
              variant="outlined"
              label="ประเภทรถ"
              InputLabelProps={{ shrink: true }}
              className={classes.field}
              value={filters.vehicleType || ''}
              onChange={(event) => onFilterChange('vehicleType', event.target.value)}
              SelectProps={{ displayEmpty: true }}
            >
              <MenuItem value="">ทั้งหมด</MenuItem>
              {vehicleTypes.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
            </TextField>
          </Box>

          <Box className={classes.filterItem}>
            <TextField
              select
              size="small"
              variant="outlined"
              label="GPS"
              InputLabelProps={{ shrink: true }}
              className={classes.field}
              value={filters.gps}
              onChange={(event) => onFilterChange('gps', event.target.value)}
            >
              <MenuItem value="ALL">ทั้งหมด</MenuItem>
              {gpsOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.missing ? 'ไม่มี GPS' : option.label || '-'}
                </MenuItem>
              ))}
            </TextField>
          </Box>

          <Box className={classes.filterItem}>
            <TextField
              select
              size="small"
              variant="outlined"
              label="วันหมดอายุ พ.ร.บ."
              InputLabelProps={{ shrink: true }}
              className={classes.field}
              value={filters.actStatus || 'ALL'}
              onChange={(event) => onFilterChange('actStatus', event.target.value)}
              SelectProps={{ displayEmpty: true, renderValue: expiryLabel }}
            >
              <MenuItem value="ALL">ทั้งหมด</MenuItem>
              {EXPIRY_OPTIONS.map(([value, text]) => (
                <MenuItem key={value} value={value}>
                  {expiryOptionContent(value, text, statusCounts.actStatus)}
                </MenuItem>
              ))}
            </TextField>
          </Box>

          <Box className={classes.filterItem}>
            <TextField
              select
              size="small"
              variant="outlined"
              label="วันหมดอายุประกัน"
              InputLabelProps={{ shrink: true }}
              className={classes.field}
              value={filters.insuranceStatus || 'ALL'}
              onChange={(event) => onFilterChange('insuranceStatus', event.target.value)}
              SelectProps={{ displayEmpty: true, renderValue: expiryLabel }}
            >
              <MenuItem value="ALL">ทั้งหมด</MenuItem>
              {EXPIRY_OPTIONS.map(([value, text]) => (
                <MenuItem key={value} value={value}>
                  {expiryOptionContent(value, text, statusCounts.insuranceStatus)}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          <Box className={classes.filterItem}>
            <TextField
              select
              size="small"
              variant="outlined"
              label="วันหมดอายุป้ายทะเบียนภาษี"
              InputLabelProps={{ shrink: true }}
              className={classes.field}
              value={filters.taxStatus || 'ALL'}
              onChange={(event) => onFilterChange('taxStatus', event.target.value)}
              SelectProps={{ displayEmpty: true, renderValue: expiryLabel }}
            >
              <MenuItem value="ALL">ทั้งหมด</MenuItem>
              {EXPIRY_OPTIONS.map(([value, text]) => (
                <MenuItem key={value} value={value}>
                  {expiryOptionContent(value, text, statusCounts.taxStatus)}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        </Box>
      </Box>

      <Box className={`${classes.group} ${classes.summaryGroup}`} data-testid="vehicle-summary-group">
        <Typography
          variant="caption"
          color="textSecondary"
          className={classes.summaryText}
        >
          เลือกแล้ว
          {' '}
          <strong>{selectedCount}</strong>
          {' '}
          / แสดง
          {' '}
          <strong>{visibleCount}</strong>
          {' '}
          จาก
          {' '}
          <strong>{total}</strong>
          {' '}
          คัน
        </Typography>
        <Box className={classes.summaryActions} data-testid="vehicle-summary-actions">
          <Button
            className={classes.clearButton}
            size="small"
            color="default"
            variant="outlined"
            startIcon={<ResetIcon size={15} />}
            onClick={onClear}
            disabled={!hasFilters}
          >
            ล้างตัวกรอง
          </Button>
          <Button
            className={classes.sortButton}
            size="small"
            color="primary"
            variant="outlined"
            startIcon={filters.sort === 'desc' ? <ArrowDown size={15} /> : <SortIcon size={15} />}
            onClick={() => onFilterChange('sort', filters.sort === 'asc' ? 'desc' : 'asc')}
            aria-label="เรียงข้อมูลตามเบอร์รถ"
            aria-pressed
          >
            เรียงข้อมูลตามเบอร์รถ
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

FilterBar.propTypes = {
  statusCounts: PropTypes.objectOf(PropTypes.object),
  keyword: PropTypes.string.isRequired,
  filters: PropTypes.shape({
    vehicleType: PropTypes.string,
    sort: PropTypes.string,
    actStatus: PropTypes.string,
    insuranceStatus: PropTypes.string,
    customer: PropTypes.string.isRequired,
    gps: PropTypes.string.isRequired,
    taxStatus: PropTypes.string.isRequired
  }).isRequired,
  vehicleTypes: PropTypes.arrayOf(PropTypes.string),
  customers: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.string.isRequired,
    label: PropTypes.string
  })).isRequired,
  gpsOptions: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.string.isRequired,
    label: PropTypes.string,
    missing: PropTypes.bool
  })).isRequired,
  total: PropTypes.number.isRequired,
  visibleCount: PropTypes.number.isRequired,
  selectedCount: PropTypes.number.isRequired,
  onKeywordChange: PropTypes.func.isRequired,
  onFilterChange: PropTypes.func.isRequired,
  onClear: PropTypes.func.isRequired
};

FilterBar.defaultProps = { vehicleTypes: [], statusCounts: {} };

export default FilterBar;
