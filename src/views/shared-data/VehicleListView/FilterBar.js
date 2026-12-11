import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Box, Button, InputAdornment, ListSubheader, MenuItem, SvgIcon, TextField, Typography,
  Tooltip, makeStyles
} from '@material-ui/core';
import { ArrowUp as SortIcon, RotateCcw as ResetIcon, Search as SearchIcon } from 'react-feather';

const useStyles = makeStyles((theme) => ({
  root: {
    padding: theme.spacing(2),
    display: 'grid',
    gridTemplateColumns: 'minmax(260px, 0.9fr) minmax(0, 2.1fr)',
    alignItems: 'start',
    columnGap: theme.spacing(3),
    rowGap: theme.spacing(2),
    border: 0,
    boxShadow: 'none',
    boxSizing: 'border-box',

    [theme.breakpoints.down('lg')]: {
      gridTemplateColumns: 'minmax(220px, 0.8fr) minmax(0, 2fr)',
      columnGap: theme.spacing(2),
    },

    [theme.breakpoints.down('sm')]: {
      gridTemplateColumns: 'minmax(0, 1fr)',
      rowGap: theme.spacing(2),
    },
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
    maxWidth: 360,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',

    [theme.breakpoints.down('sm')]: {
      maxWidth: 'none',
    },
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
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    columnGap: theme.spacing(2),
    rowGap: theme.spacing(2.5),
    alignItems: 'start',
    width: '100%',
    minWidth: 0,

    [theme.breakpoints.down('md')]: {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      columnGap: theme.spacing(2),
      rowGap: theme.spacing(2),
    },

    [theme.breakpoints.down('sm')]: {
      gridTemplateColumns: 'minmax(0, 1fr)',
      columnGap: 0,
      rowGap: theme.spacing(2),
    },
  },

  filterItem: {
    minWidth: 0,
    width: '100%',
    maxWidth: 'none',
    margin: 0,
    paddingTop: theme.spacing(1),
    boxSizing: 'border-box',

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
    gap: theme.spacing(1.5),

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

  sortButton: {
    flexShrink: 0,
  },
}));


function FilterBar({
  keyword, filters, customers, gpsOptions, total, visibleCount, selectedCount,
  onKeywordChange, onFilterChange, onClear
}) {
  const classes = useStyles();
  const [customerSearch, setCustomerSearch] = useState('');
  const matchingCustomers = useMemo(() => {
    const query = customerSearch.trim().toLowerCase();
    return query
      ? customers.filter((option) => String(option.label || '').toLowerCase().includes(query))
      : customers;
  }, [customerSearch, customers]);
  const hasFilters = Boolean(keyword.trim())
    || filters.customer !== 'ALL'
    || filters.gps !== 'ALL';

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
              label="ลูกค้า / โรงงาน"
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
              <MenuItem value="ALL">ทุกลูกค้า</MenuItem>
              {matchingCustomers.length ? matchingCustomers.map((option) => (
                <MenuItem key={option.value} value={option.value}>{option.label || '-'}</MenuItem>
              )) : <MenuItem disabled>ไม่พบลูกค้าที่ค้นหา</MenuItem>}
            </TextField>
          </Box>

          <Box className={classes.filterItem}>
            <Tooltip title="Vehicle Read API ยังไม่มีตัวกรองประเภทรถ">
              <span className={classes.field}>
                <TextField
                  select
                  disabled
                  fullWidth
                  size="small"
                  variant="outlined"
                  label="ประเภทรถ"
                  InputLabelProps={{ shrink: true }}
                  value=""
                >
                  <MenuItem value="">ทุกประเภท</MenuItem>
                </TextField>
              </span>
            </Tooltip>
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
              <MenuItem value="ALL">ทุกสถานะ</MenuItem>
              {gpsOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.missing ? 'ไม่มี GPS' : option.label || '-'}
                </MenuItem>
              ))}
            </TextField>
          </Box>

          <Box className={classes.filterItem}>
            <Tooltip title="Vehicle Read API ยังไม่มีตัวกรองวันหมดอายุ พ.ร.บ. (ACT_EXP_DATE)">
              <span className={classes.field}>
                <TextField
                  select
                  disabled
                  fullWidth
                  size="small"
                  variant="outlined"
                  label="วันหมดอายุ พ.ร.บ."
                  InputLabelProps={{ shrink: true }}
                  value=""
                >
                  <MenuItem value="">ทุกช่วงเวลา</MenuItem>
                </TextField>
              </span>
            </Tooltip>
          </Box>

          <Box className={classes.filterItem}>
            <Tooltip title="Vehicle Read API ยังไม่มีตัวกรองวันหมดอายุประกัน (INRC_EXP_DATE)">
              <span className={classes.field}>
                <TextField
                  select
                  disabled
                  fullWidth
                  size="small"
                  variant="outlined"
                  label="วันหมดอายุประกัน"
                  InputLabelProps={{ shrink: true }}
                  value=""
                >
                  <MenuItem value="">ทุกช่วงเวลา</MenuItem>
                </TextField>
              </span>
            </Tooltip>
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
          <Tooltip title="Vehicle Read API เรียงตาม ID และยังไม่รองรับการเรียงตาม VH_CODE">
            <span>
              <Button
                className={classes.sortButton}
                size="small"
                color="default"
                variant="outlined"
                startIcon={<SortIcon size={15} />}
                disabled
                aria-label="เรียงตามเบอร์รถยังไม่รองรับ"
              >
                เรียงตามเบอร์รถ
              </Button>
            </span>
          </Tooltip>
        </Box>
      </Box>
    </Box>
  );
}

FilterBar.propTypes = {
  keyword: PropTypes.string.isRequired,
  filters: PropTypes.shape({
    customer: PropTypes.string.isRequired,
    gps: PropTypes.string.isRequired
  }).isRequired,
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

export default FilterBar;
